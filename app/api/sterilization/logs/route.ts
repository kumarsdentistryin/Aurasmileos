import { NextResponse } from 'next/server'
import { requireAuthAndRole } from '@/lib/api-helpers'
import { prisma } from '@/lib/prisma'
import { translateError } from '@/lib/i18n/api-messages'

/**
 * GET /api/sterilization/logs
 * List sterilization logs with filters
 */
export async function GET(req: Request) {
  const { error, hospitalId } = await requireAuthAndRole([
    'ADMIN',
    'DOCTOR',
    'NURSE',
    'DENTAL_ASSISTANT',
    'HYGIENIST',
    'LAB_TECH',
  ])
  if (error) return error

  const { searchParams } = new URL(req.url)
  const instrumentId = searchParams.get('instrumentId')
  const result = searchParams.get('result')
  const method = searchParams.get('method')
  const limit = Number(searchParams.get('limit') || '50')

  const where: Record<string, unknown> = { hospitalId: hospitalId! }
  if (instrumentId) where.instrumentId = instrumentId
  if (result) where.result = result
  if (method) where.method = method

  const logs = await prisma.sterilizationLog.findMany({
    where,
    include: {
      instrument: { select: { id: true, name: true, category: true, serialNumber: true } },
    },
    orderBy: { startedAt: 'desc' },
    take: limit,
  })

  return NextResponse.json({
    logs: logs.map((l) => ({
      ...l,
      temperature: l.temperature?.toNumber() ?? null,
      pressure: l.pressure?.toNumber() ?? null,
    })),
  })
}

/**
 * POST /api/sterilization/logs
 * Record a sterilization cycle. Auto-updates instrument status and cycle count.
 */
export async function POST(req: Request) {
  const { error, hospitalId, user } = await requireAuthAndRole([
    'ADMIN',
    'DOCTOR',
    'NURSE',
    'DENTAL_ASSISTANT',
    'HYGIENIST',
    'LAB_TECH',
  ])
  if (error) return error

  const body = await req.json()
  const {
    instrumentId,
    method,
    machineId,
    temperature,
    pressure,
    duration,
    result,
    biologicalIndicator,
    chemicalIndicator,
    notes,
    startedAt,
    completedAt,
  } = body

  if (!instrumentId || !method || !startedAt || !result) {
    return NextResponse.json(
      { error: await translateError('instrumentId, method, startedAt, and result are required') },
      { status: 400 }
    )
  }

  if (!['PASS', 'FAIL', 'PENDING'].includes(result)) {
    return NextResponse.json(
      { error: await translateError('Invalid sterilization result') },
      { status: 400 }
    )
  }

  const bioBool =
    typeof biologicalIndicator === 'boolean' ? biologicalIndicator : undefined
  const chemBool =
    typeof chemicalIndicator === 'boolean' ? chemicalIndicator : undefined

  // A failed biological or chemical indicator always fails the cycle so
  // unsterilized instruments can never be flipped to AVAILABLE.
  const logResult =
    bioBool === false ||
    chemBool === false ||
    biologicalIndicator === 'FAIL' ||
    chemicalIndicator === 'FAIL'
      ? 'FAIL'
      : result

  // Verify instrument, compute cycle number, and update atomically in a transaction
  const txResult = await prisma.$transaction(async (tx) => {
    const instrument = await tx.instrument.findFirst({
      where: { id: instrumentId, hospitalId: hospitalId! },
    })
    if (!instrument) {
      return { notFound: true as const }
    }

    const cycleNumber = instrument.sterilizationCycleCount + 1
    const createdLog = await tx.sterilizationLog.create({
      data: {
        hospitalId: hospitalId!,
        instrumentId,
        cycleNumber,
        method,
        machineId: machineId || null,
        temperature: temperature ? Number(temperature) : null,
        pressure: pressure ? Number(pressure) : null,
        duration: duration ? Number(duration) : null,
        operatorId: user!.id,
        result: logResult,
        biologicalIndicator: bioBool ?? false,
        chemicalIndicator: chemBool ?? false,
        notes: notes || null,
        startedAt: new Date(startedAt),
        completedAt: completedAt ? new Date(completedAt) : null,
      },
    })

    await tx.instrument.update({
      where: { id: instrumentId },
      data: {
        sterilizationCycleCount: cycleNumber,
        lastSterilizedAt: completedAt ? new Date(completedAt) : new Date(startedAt),
        status: logResult === 'PASS' ? 'AVAILABLE' : 'MAINTENANCE',
      },
    })

    return { notFound: false as const, log: createdLog }
  })

  if (txResult.notFound) {
    return NextResponse.json(
      { error: await translateError('Instrument not found') },
      { status: 404 }
    )
  }

  return NextResponse.json({ log: txResult.log }, { status: 201 })
}
