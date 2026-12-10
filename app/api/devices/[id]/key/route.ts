import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { requireAuthAndRole } from '@/lib/api-helpers'
import { generateDeviceKey, hashDeviceKey } from '@/lib/device-keys'
import { logger } from '@/lib/logger'
import { translateError } from '@/lib/i18n/api-messages'

/**
 * PUT /api/devices/[id]/key — issue a new ingestion key for a device.
 * ADMIN only. The key is returned once and only its hash is stored.
 */
export async function PUT(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { error, hospitalId } = await requireAuthAndRole(['ADMIN'])
  if (error || !hospitalId) {
    return (
      error || NextResponse.json({ error: await translateError('Unauthorized') }, { status: 401 })
    )
  }

  try {
    const { id } = await params

    const device = await prisma.device.findFirst({ where: { id, hospitalId } })
    if (!device) {
      return NextResponse.json({ error: await translateError('Device not found') }, { status: 404 })
    }

    const apiKey = generateDeviceKey()
    const metadata =
      device.metadata && typeof device.metadata === 'object'
        ? (device.metadata as Record<string, unknown>)
        : {}

    await prisma.device.update({
      where: { id: device.id },
      data: { metadata: { ...metadata, apiKeyHash: hashDeviceKey(apiKey) } as never },
    })

    return NextResponse.json({
      success: true,
      apiKey,
      message: 'Store this key on the device now. It is not shown again.',
    })
  } catch (err) {
    logger.error({ err }, 'Device key rotation error:')
    return NextResponse.json(
      { error: await translateError('Failed to issue device key') },
      { status: 500 }
    )
  }
}
