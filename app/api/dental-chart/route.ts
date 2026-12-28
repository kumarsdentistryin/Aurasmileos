import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { requireAuthAndRole } from '@/lib/api-helpers'
import { logger } from '@/lib/logger'
import { translateError } from '@/lib/i18n/api-messages'
import {
  ALL_FDI_TOOTH_NUMBERS,
  VALID_SEVERITIES,
  VALID_TOOTH_CONDITIONS,
  isAnteriorTooth,
} from '@/lib/dental-chart-constants'

// GET - Get dental chart entries for a patient
export async function GET(request: NextRequest) {
  const { error, hospitalId } = await requireAuthAndRole([
    'ADMIN',
    'DOCTOR',
    'NURSE',
    'DENTAL_ASSISTANT',
    'HYGIENIST',
    'RECEPTIONIST',
  ])

  if (error || !hospitalId) {
    return (
      error || NextResponse.json({ error: await translateError('Unauthorized') }, { status: 401 })
    )
  }

  try {
    const { searchParams } = new URL(request.url)
    const patientId = searchParams.get('patientId')
    const toothNumber = searchParams.get('toothNumber')
    const condition = searchParams.get('condition')
    const isActive = searchParams.get('isActive')

    if (!patientId) {
      return NextResponse.json(
        { error: await translateError('Patient ID is required') },
        { status: 400 }
      )
    }

    // Verify patient belongs to this hospital
    const patient = await prisma.patient.findFirst({
      where: { id: patientId, hospitalId },
    })

    if (!patient) {
      return NextResponse.json(
        { error: await translateError('Patient not found') },
        { status: 404 }
      )
    }

    // Build where clause
    const where: any = {
      patientId,
      hospitalId,
    }

    if (toothNumber) {
      where.toothNumber = parseInt(toothNumber)
    }

    if (condition) {
      where.condition = condition
    }

    // Filter by resolved status if provided
    if (isActive !== null && isActive !== '') {
      if (isActive === 'true') {
        // Active = not resolved (no resolvedDate)
        where.resolvedDate = null
      } else {
        // Inactive = resolved (has resolvedDate)
        where.resolvedDate = { not: null }
      }
    }

    const entries = await prisma.dentalChartEntry.findMany({
      where,
      include: {
        patient: {
          select: {
            id: true,
            patientId: true,
            firstName: true,
            lastName: true,
          },
        },
      },
      orderBy: [{ toothNumber: 'asc' }, { diagnosedDate: 'desc' }],
    })

    // Group entries by tooth number for easier consumption
    const chartData: Record<number, any[]> = {}
    entries.forEach((entry) => {
      if (!chartData[entry.toothNumber]) {
        chartData[entry.toothNumber] = []
      }
      chartData[entry.toothNumber].push(entry)
    })

    return NextResponse.json({
      entries,
      chartData,
      patientId,
    })
  } catch (error) {
    logger.error({ err: error }, 'Error fetching dental chart:')
    return NextResponse.json(
      { error: await translateError('Failed to fetch dental chart') },
      { status: 500 }
    )
  }
}

// POST - Create new dental chart entry
export async function POST(request: NextRequest) {
  const { error, hospitalId, session } = await requireAuthAndRole()

  if (error || !hospitalId) {
    return (
      error || NextResponse.json({ error: await translateError('Unauthorized') }, { status: 401 })
    )
  }

  try {
    // Check if user has permission
    if (!['ADMIN', 'DOCTOR'].includes(session?.user?.role || '')) {
      return NextResponse.json(
        { error: await translateError("You don't have permission to update dental charts") },
        { status: 403 }
      )
    }

    const body = await request.json()
    const {
      patientId,
      toothNumber: rawToothNumber,
      condition,
      severity,
      mesial,
      distal,
      occlusal,
      buccal,
      lingual,
      surfaces,
      notes,
      toothNotation,
    } = body

    const toothNumber = Number(rawToothNumber)

    // Validate required fields
    if (!patientId || !rawToothNumber || !condition) {
      return NextResponse.json(
        { error: await translateError('Patient ID, tooth number, and condition are required') },
        { status: 400 }
      )
    }

    // Validate tooth number (Adult 11-48 + Paediatric 51-85 FDI notation)
    if (!Number.isInteger(toothNumber) || !ALL_FDI_TOOTH_NUMBERS.includes(toothNumber)) {
      return NextResponse.json(
        {
          error: await translateError(
            'Invalid tooth number. Use FDI notation (11-48 permanent or 51-85 deciduous)'
          ),
        },
        { status: 400 }
      )
    }

    if (!VALID_TOOTH_CONDITIONS.includes(condition)) {
      return NextResponse.json(
        { error: await translateError('Invalid tooth condition') },
        { status: 400 }
      )
    }

    const resolvedSeverity = severity || 'MILD'
    if (!VALID_SEVERITIES.includes(resolvedSeverity)) {
      return NextResponse.json(
        { error: await translateError('Invalid severity level') },
        { status: 400 }
      )
    }

    const surfaceCodes: string[] = Array.isArray(surfaces)
      ? surfaces.map((s) => String(s).trim().toUpperCase()).filter(Boolean)
      : typeof surfaces === 'string'
        ? surfaces
            .split(',')
            .map((s) => s.trim().toUpperCase())
            .filter(Boolean)
        : []

    if ((occlusal === true || surfaceCodes.includes('O')) && isAnteriorTooth(toothNumber)) {
      return NextResponse.json(
        {
          error: await translateError(
            'Occlusal surface is not valid on anterior teeth; use Incisal (I)'
          ),
        },
        { status: 400 }
      )
    }

    const isMesial = Boolean(mesial || surfaceCodes.includes('M'))
    const isDistal = Boolean(distal || surfaceCodes.includes('D'))
    const isOcclusal = Boolean(occlusal || surfaceCodes.includes('O') || surfaceCodes.includes('I'))
    const isBuccal = Boolean(buccal || surfaceCodes.includes('B') || surfaceCodes.includes('F'))
    const isLingual = Boolean(lingual || surfaceCodes.includes('L') || surfaceCodes.includes('P'))

    // Check if patient exists and belongs to this hospital
    const patient = await prisma.patient.findFirst({
      where: { id: patientId, hospitalId },
    })
    if (!patient) {
      return NextResponse.json(
        { error: await translateError('Patient not found') },
        { status: 404 }
      )
    }

    // Resolve contradictory prior active states on the same tooth
    if (['HEALTHY', 'MISSING', 'EXTRACTION', 'IMPLANT'].includes(condition)) {
      await prisma.dentalChartEntry.updateMany({
        where: {
          patientId,
          hospitalId,
          toothNumber,
          resolvedDate: null,
        },
        data: {
          resolvedDate: new Date(),
        },
      })
    } else if (['FILLED', 'CROWN', 'ROOT_CANAL'].includes(condition)) {
      await prisma.dentalChartEntry.updateMany({
        where: {
          patientId,
          hospitalId,
          toothNumber,
          resolvedDate: null,
          condition: { in: ['CARIES', 'FRACTURED', 'SENSITIVE'] },
        },
        data: {
          resolvedDate: new Date(),
        },
      })
    }

    // Create new entry
    const entry = await prisma.dentalChartEntry.create({
      data: {
        hospitalId,
        patientId,
        toothNumber,
        toothNotation: toothNotation || String(toothNumber),
        condition,
        severity: resolvedSeverity,
        mesial: isMesial,
        distal: isDistal,
        occlusal: isOcclusal,
        buccal: isBuccal,
        lingual: isLingual,
        notes: notes || null,
        diagnosedDate: new Date(),
      },
      include: {
        patient: {
          select: {
            id: true,
            patientId: true,
            firstName: true,
            lastName: true,
          },
        },
      },
    })

    return NextResponse.json(entry, { status: 201 })
  } catch (error) {
    logger.error({ err: error }, 'Error creating dental chart entry:')
    return NextResponse.json(
      { error: await translateError('Failed to create dental chart entry') },
      { status: 500 }
    )
  }
}
