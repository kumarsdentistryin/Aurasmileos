import { NextRequest, NextResponse } from 'next/server'
import { requireAuthAndRole } from '@/lib/api-helpers'
import { prisma } from '@/lib/prisma'
import { logger } from '@/lib/logger'
import { translateError } from '@/lib/i18n/api-messages'
import {
  findAllergyConflicts,
  validateMedicationRows,
  type MedicationRow,
} from '@/lib/prescriptions/safety'
import { computeRxQuantity } from '@/lib/patient-validation'

// GET — list prescriptions
export async function GET(request: NextRequest) {
  const { error, hospitalId } = await requireAuthAndRole()
  if (error || !hospitalId) {
    return (
      error || NextResponse.json({ error: await translateError('Unauthorized') }, { status: 401 })
    )
  }

  try {
    const sp = request.nextUrl.searchParams
    const search = sp.get('search') || ''
    const patientId = sp.get('patientId') || ''
    const doctorId = sp.get('doctorId') || ''
    const page = parseInt(sp.get('page') || '1')
    const limit = parseInt(sp.get('limit') || '20')
    const skip = (page - 1) * limit

    const where: any = { hospitalId }

    if (search) {
      where.OR = [
        { prescriptionNo: { contains: search } },
        {
          patient: {
            OR: [
              { firstName: { contains: search } },
              { lastName: { contains: search } },
              { patientId: { contains: search } },
            ],
          },
        },
      ]
    }

    if (patientId) where.patientId = patientId
    if (doctorId) where.doctorId = doctorId

    const [prescriptions, total] = await Promise.all([
      prisma.prescription.findMany({
        where,
        include: {
          patient: {
            select: {
              id: true,
              patientId: true,
              firstName: true,
              lastName: true,
              phone: true,
              dateOfBirth: true,
            },
          },
          doctor: { select: { id: true, firstName: true, lastName: true } },
          medications: {
            include: { medication: { select: { id: true, name: true, genericName: true } } },
          },
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      prisma.prescription.count({ where }),
    ])

    return NextResponse.json({
      success: true,
      data: prescriptions,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) },
    })
  } catch (err: any) {
    logger.error({ err }, 'Error fetching prescriptions:')
    return NextResponse.json(
      { error: await translateError(err.message || 'Failed to fetch prescriptions') },
      { status: 500 }
    )
  }
}

// POST — create prescription
export async function POST(request: NextRequest) {
  const { error, hospitalId, session } = await requireAuthAndRole(['ADMIN', 'DOCTOR'])
  if (error || !hospitalId) {
    return (
      error || NextResponse.json({ error: await translateError('Unauthorized') }, { status: 401 })
    )
  }

  try {
    const body = await request.json()
    const { patientId, diagnosis, notes, validUntil, medications, overrideReason } = body as {
      patientId?: string
      diagnosis?: string
      notes?: string
      validUntil?: string | null
      medications?: MedicationRow[]
      overrideReason?: string
      supersedesId?: string
    }

    if (!patientId || !Array.isArray(medications) || medications.length === 0) {
      return NextResponse.json(
        { error: await translateError('Patient and at least one medication are required') },
        { status: 400 }
      )
    }

    // Every row must be complete. An incomplete row is reported back, never
    // dropped: a prescription that silently loses a drug is unsafe.
    const problems = validateMedicationRows(medications)
    if (problems.length > 0) {
      return NextResponse.json(
        {
          error: await translateError('Some medication rows are incomplete or invalid'),
          code: 'INVALID_MEDICATIONS',
          details: { medications: problems },
        },
        { status: 400 }
      )
    }

    // Verify patient and load the allergies the warning depends on
    const patient = await prisma.patient.findFirst({
      where: { id: patientId, hospitalId },
      include: {
        medicalHistory: {
          select: {
            hasAllergies: true,
            drugAllergies: true,
            foodAllergies: true,
            materialAllergies: true,
          },
        },
      },
    })
    if (!patient) {
      return NextResponse.json(
        { error: await translateError('Patient not found') },
        { status: 404 }
      )
    }

    // A medication id from the body must be one of this clinic's medications.
    const medicationIds = [
      ...new Set(
        medications
          .map((row) => row.medicationId)
          .filter((value): value is string => typeof value === 'string' && value.length > 0)
      ),
    ]
    const knownMedications = medicationIds.length
      ? await prisma.medication.findMany({
          where: { id: { in: medicationIds }, hospitalId },
          select: { id: true, name: true, genericName: true, contraindications: true },
        })
      : []
    if (knownMedications.length !== medicationIds.length) {
      return NextResponse.json(
        { error: await translateError('One or more medications were not found for this clinic') },
        { status: 400 }
      )
    }

    const allergies = patient.medicalHistory
    const conflicts = findAllergyConflicts(medications, allergies, knownMedications)
    const reason = typeof overrideReason === 'string' ? overrideReason.trim() : ''

    if (conflicts.length > 0 && !reason) {
      return NextResponse.json(
        {
          error: await translateError(
            'The prescription clashes with a recorded allergy or contraindication'
          ),
          code: 'ALLERGY_CONFLICT',
          details: { conflicts },
        },
        { status: 400 }
      )
    }

    // Get doctor's staff record
    const staff = await prisma.staff.findFirst({ where: { userId: session!.user!.id, hospitalId } })
    if (!staff) {
      return NextResponse.json(
        { error: await translateError('Doctor staff record not found') },
        { status: 400 }
      )
    }

    const supersedesId =
      typeof body.supersedesId === 'string' && body.supersedesId.trim()
        ? body.supersedesId.trim()
        : null

    // Generate monotonic prescription number & create prescription atomically
    const year = new Date().getFullYear()
    const counterKey = `rx.sequence.${year}`

    const prescription = await prisma.$transaction(async (tx) => {
      const [lastRx, counterSetting] = await Promise.all([
        tx.prescription.findFirst({
          where: { hospitalId, prescriptionNo: { startsWith: `RX${year}` } },
          orderBy: { prescriptionNo: 'desc' },
          select: { prescriptionNo: true },
        }),
        tx.setting.findUnique({
          where: { hospitalId_key: { hospitalId, key: counterKey } },
          select: { value: true },
        }),
      ])

      const lastRxNum = lastRx ? parseInt(lastRx.prescriptionNo.slice(-4), 10) || 0 : 0
      const storedNum = counterSetting ? parseInt(counterSetting.value, 10) || 0 : 0
      const nextNum = Math.max(lastRxNum, storedNum) + 1
      const prescriptionNo = `RX${year}${nextNum.toString().padStart(4, '0')}`

      await tx.setting.upsert({
        where: { hospitalId_key: { hospitalId, key: counterKey } },
        create: {
          hospitalId,
          key: counterKey,
          value: String(nextNum),
          category: 'PRESCRIPTIONS',
        },
        update: { value: String(nextNum) },
      })

      let supersedingNote: string | null = null
      if (supersedesId) {
        const prior = await tx.prescription.findFirst({
          where: { id: supersedesId, hospitalId },
          select: { id: true, prescriptionNo: true, notes: true },
        })
        if (prior) {
          supersedingNote = `[Supersedes ${prior.prescriptionNo}]`
          const updatedPriorNotes = prior.notes
            ? `${prior.notes}\n[SUPERSEDED by ${prescriptionNo}]`
            : `[SUPERSEDED by ${prescriptionNo}]`
          await tx.prescription.update({
            where: { id: prior.id },
            data: { notes: updatedPriorNotes },
          })
          await tx.auditLog.create({
            data: {
              hospitalId,
              userId: session!.user!.id,
              action: 'UPDATE',
              entityType: 'Prescription',
              entityId: prior.id,
              description: `Prescription ${prior.prescriptionNo} superseded by ${prescriptionNo}`,
            },
          })
        }
      }

      const combinedNotes = [supersedingNote, notes].filter(Boolean).join('\n') || null

      return tx.prescription.create({
        data: {
          hospitalId,
          prescriptionNo,
          patientId,
          doctorId: staff.id,
          diagnosis: diagnosis || null,
          notes: combinedNotes,
          validUntil: validUntil ? new Date(validUntil) : null,
          medications: {
            // The rows were validated above, so these values are present.
            create: medications.map((row) => ({
              medicationId: row.medicationId || null,
              medicationName: (row.medicationName || '').trim(),
              dosage: (row.dosage || '').trim(),
              frequency: (row.frequency || '').trim(),
              duration: (row.duration || '').trim(),
              route: (row.route || 'Oral').trim(),
              timing: row.timing || null,
              quantity: row.quantity ?? computeRxQuantity(row.frequency || '', row.duration || '') ?? null,
              instructions: row.instructions || null,
            })),
          },
        },
        include: {
          patient: { select: { patientId: true, firstName: true, lastName: true } },
          doctor: { select: { firstName: true, lastName: true } },
          medications: true,
        },
      })
    })

    // An override is a clinical decision: keep who made it, when, and why.
    if (conflicts.length > 0 && reason) {
      await prisma.auditLog
        .create({
          data: {
            hospitalId,
            userId: session!.user!.id,
            action: 'PRESCRIPTION_OVERRIDE',
            entityType: 'Prescription',
            entityId: prescription.id,
            newValues: JSON.stringify({ reason, conflicts }),
            source: 'web',
          },
        })
        .catch((auditError) => {
          // The prescription is already saved; log the failed audit separately.
          logger.error({ err: auditError }, 'Failed to audit prescription override')
        })
    }

    return NextResponse.json(
      { success: true, data: prescription, warnings: conflicts },
      { status: 201 }
    )
  } catch (err: any) {
    logger.error({ err }, 'Error creating prescription:')
    return NextResponse.json(
      { error: await translateError(err.message || 'Failed to create prescription') },
      { status: 500 }
    )
  }
}
