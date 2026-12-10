import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { prisma } from '@/lib/prisma'
import { requireAuthAndRole } from '@/lib/api-helpers'
import { logger } from '@/lib/logger'
import { translateError } from '@/lib/i18n/api-messages'
import { checkRateLimit, getClientIp } from '@/lib/rate-limit'
import { hashDeviceKey, storedDeviceKeyHash } from '@/lib/device-keys'
import { bearerToken, secretsMatch } from '@/lib/secure-compare'

const ingestSchema = z.object({
  deviceId: z.string().min(1).max(64),
  data: z.record(z.string(), z.unknown()),
  eventType: z.enum(['READING', 'ALERT', 'STATUS_CHANGE', 'ERROR']).optional(),
})

const MAX_DATA_BYTES = 8_000
const WINDOW_MS = 60_000

/**
 * POST /api/devices/data — Receive sensor data from a device.
 *
 * A device authenticates with its own key (`x-device-key`, or a Bearer token
 * from a device). See PUT /api/devices/[id]/key to issue one. Without a
 * matching key the request is rejected before any row is written.
 */
export async function POST(request: NextRequest) {
  try {
    const rate = await checkRateLimit(`device-ingest-ip:${getClientIp(request)}`, 120, WINDOW_MS)
    if (!rate.allowed) {
      return NextResponse.json(
        { error: await translateError('Too many requests. Try again later.') },
        { status: 429 }
      )
    }

    let raw: unknown
    try {
      raw = await request.json()
    } catch {
      return NextResponse.json({ error: await translateError('Invalid JSON') }, { status: 400 })
    }

    const parsed = ingestSchema.safeParse(raw)
    if (!parsed.success) {
      return NextResponse.json(
        { error: await translateError('deviceId and data are required'), details: parsed.error.flatten() },
        { status: 400 }
      )
    }
    const { deviceId, data, eventType } = parsed.data

    if (JSON.stringify(data).length > MAX_DATA_BYTES) {
      return NextResponse.json(
        { error: await translateError('Device payload is too large') },
        { status: 400 }
      )
    }

    const device = await prisma.device.findUnique({ where: { id: deviceId } })
    if (!device) {
      return NextResponse.json({ error: await translateError('Device not found') }, { status: 404 })
    }

    const provided =
      request.headers.get('x-device-key') || bearerToken(request.headers.get('authorization'))
    const expectedHash = storedDeviceKeyHash(device.metadata)
    const providedHash = provided ? hashDeviceKey(provided) : null

    if (!expectedHash || !providedHash || !secretsMatch(expectedHash, providedHash)) {
      logger.warn({ deviceId }, 'Device ingestion rejected: missing or invalid device key')
      return NextResponse.json({ error: await translateError('Unauthorized') }, { status: 401 })
    }

    const perDevice = await checkRateLimit(`device-ingest:${deviceId}`, 60, WINDOW_MS)
    if (!perDevice.allowed) {
      return NextResponse.json(
        { error: await translateError('Too many requests. Try again later.') },
        { status: 429 }
      )
    }

    const log = await prisma.deviceDataLog.create({
      data: {
        deviceId,
        data: data as never,
        eventType: eventType || 'READING',
      },
    })

    await prisma.device.update({
      where: { id: deviceId },
      data: {
        lastPingAt: new Date(),
        status: eventType === 'ERROR' ? 'ERROR' : 'ONLINE',
      },
    })

    return NextResponse.json({ id: log.id, recorded: true }, { status: 201 })
  } catch (err) {
    logger.error({ err }, 'Device data ingestion error:')
    return NextResponse.json(
      { error: await translateError('Failed to record device data') },
      { status: 500 }
    )
  }
}

/**
 * GET /api/devices/data — Retrieve data logs for a device
 */
export async function GET(request: NextRequest) {
  try {
    const { error, hospitalId } = await requireAuthAndRole(['ADMIN', 'DOCTOR'])
    if (error) return error

    const { searchParams } = new URL(request.url)
    const deviceId = searchParams.get('deviceId')
    const limit = parseInt(searchParams.get('limit') || '50')
    const eventType = searchParams.get('eventType')

    if (!deviceId) {
      return NextResponse.json(
        { error: await translateError('deviceId is required') },
        { status: 400 }
      )
    }

    // Verify device belongs to this hospital
    const device = await prisma.device.findFirst({
      where: { id: deviceId, hospitalId: hospitalId! },
    })
    if (!device) {
      return NextResponse.json({ error: await translateError('Device not found') }, { status: 404 })
    }

    const where: Record<string, unknown> = { deviceId }
    if (eventType) where.eventType = eventType

    const logs = await prisma.deviceDataLog.findMany({
      where,
      orderBy: { timestamp: 'desc' },
      take: Math.min(Number.isFinite(limit) ? limit : 50, 200),
    })

    return NextResponse.json({ logs, total: logs.length })
  } catch (err) {
    logger.error({ err }, 'Device data fetch error:')
    return NextResponse.json(
      { error: await translateError('Failed to fetch device data') },
      { status: 500 }
    )
  }
}
