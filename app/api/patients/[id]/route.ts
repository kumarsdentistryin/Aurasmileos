import { NextRequest, NextResponse } from 'next/server'
import { requireAuthAndRole } from '@/lib/api-helpers'
import prisma from '@/lib/prisma'
import { Prisma } from '@/lib/generated/prisma/client'
import { logger } from '@/lib/logger'
import { translateError } from '@/lib/i18n/api-messages'
import { clinicIdWhere } from '@/lib/tenant-queries'
import { CLINIC_DESK_ROLES } from '@/lib/api-helpers'
import { computeAgeFromDob, normalizeIndianPhone } from '@/lib/patient-validation'
import { medicalHistorySchema } from '@/lib/medical-history'

// GET /api/patients/[id] - Get a specific patient with all details
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { error, hospitalId } = await requireAuthAndRole()

  if (error || !hospitalId) {
    return (
      error || NextResponse.json({ error: await translateError('Unauthorized') }, { status: 401 })
    )
  }

  try {
    const { id } = await params

    const patient = await prisma.patient.findFirst({
      where: clinicIdWhere(id, hospitalId),
      include: {
        medicalHistory: true,
        appointments: {
          take: 10,
          orderBy: { scheduledDate: 'desc' },
          include: {
            doctor: {
              select: {
                firstName: true,
                lastName: true,
              },
            },
          },
        },
        treatments: {
          take: 10,
          orderBy: { createdAt: 'desc' },
          include: {
            procedure: {
              select: {
                name: true,
                category: true,
              },
            },
            doctor: {
              select: {
                firstName: true,
                lastName: true,
              },
            },
          },
        },
        invoices: {
          take: 10,
          orderBy: { createdAt: 'desc' },
          include: {
            payments: true,
          },
        },
        documents: {
          where: { isArchived: false },
          orderBy: { createdAt: 'desc' },
          take: 20,
        },
        dentalChart: true,
        _count: {
          select: {
            appointments: true,
            treatments: true,
            invoices: true,
            documents: true,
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

    return NextResponse.json({
      success: true,
      patient,
    })
  } catch (error: any) {
    logger.error({ err: error }, 'Error fetching patient:')
    return NextResponse.json(
      { error: await translateError(error.message || 'Failed to fetch patient') },
      { status: 500 }
    )
  }
}

// PUT /api/patients/[id] - Update a patient
export async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { error, hospitalId } = await requireAuthAndRole([...CLINIC_DESK_ROLES])

  if (error || !hospitalId) {
    return (
      error || NextResponse.json({ error: await translateError('Unauthorized') }, { status: 401 })
    )
  }

  try {
    const { id } = await params
    const body = await req.json()

    // Check if patient exists and belongs to this hospital
    const existingPatient = await prisma.patient.findFirst({
      where: { id, hospitalId },
    })

    if (!existingPatient) {
      return NextResponse.json(
        { error: await translateError('Patient not found') },
        { status: 404 }
      )
    }

    const {
      firstName,
      lastName,
      email,
      phone,
      alternatePhone,
      dateOfBirth,
      age,
      gender,
      bloodGroup,
      address,
      city,
      state,
      pincode,
      occupation,
      emergencyContactName,
      emergencyContactPhone,
      emergencyContactRelation,
      medicalHistory,
    } = body

    let normalizedPhone = phone
    if (phone !== undefined) {
      normalizedPhone = normalizeIndianPhone(String(phone))
      if (!normalizedPhone) {
        return NextResponse.json(
          { error: 'Please enter a valid 10-digit Indian mobile number' },
          { status: 400 }
        )
      }
    }

    const effectiveDob = dateOfBirth !== undefined ? dateOfBirth : existingPatient.dateOfBirth
    let derivedAge =
      age !== undefined ? (age === '' || age === null ? null : Number(age)) : existingPatient.age
    if (effectiveDob) {
      const dobAge = computeAgeFromDob(effectiveDob)
      if (dobAge === null) {
        return NextResponse.json(
          { error: 'Date of birth cannot be in the future' },
          { status: 400 }
        )
      }
      derivedAge = dobAge
    }

    let parsedMedicalHistory
    if (medicalHistory !== undefined && medicalHistory !== null) {
      const parsed = medicalHistorySchema.safeParse(medicalHistory)
      if (!parsed.success) {
        return NextResponse.json(
          {
            error: parsed.error.issues[0]?.message || 'Please check the medical history details',
            details: parsed.error.flatten(),
          },
          { status: 400 }
        )
      }
      parsedMedicalHistory = parsed.data
    }

    const patient = await prisma.$transaction(async (tx) => {
      const updated = await tx.patient.update({
        where: { id },
        data: {
          firstName,
          lastName,
          email: email || null,
          phone: normalizedPhone,
          alternatePhone: alternatePhone || null,
          dateOfBirth:
            dateOfBirth === undefined ? undefined : dateOfBirth ? new Date(dateOfBirth) : null,
          age: derivedAge,
          gender: gender === undefined ? undefined : gender || null,
          bloodGroup: bloodGroup === undefined ? undefined : bloodGroup || null,
          address,
          city,
          state,
          pincode,
          occupation,
          emergencyContactName,
          emergencyContactPhone,
          emergencyContactRelation,
          aiSummary: Prisma.JsonNull,
          aiSummaryAt: null,
        },
      })

      if (parsedMedicalHistory) {
        await tx.medicalHistory.upsert({
          where: { patientId: id },
          create: { patientId: id, ...parsedMedicalHistory },
          update: parsedMedicalHistory,
        })
      }

      return tx.patient.findUniqueOrThrow({
        where: { id: updated.id },
        include: { medicalHistory: true },
      })
    })

    return NextResponse.json({
      success: true,
      patient,
    })
  } catch (error: any) {
    logger.error({ err: error }, 'Error fetching patient:')
    return NextResponse.json(
      { error: await translateError(error.message || 'Failed to fetch patient') },
      { status: 500 }
    )
  }
}

// PUT /api/patients/[id] - Update a patient
export async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { error, hospitalId } = await requireAuthAndRole([...CLINIC_DESK_ROLES])

  if (error || !hospitalId) {
    return (
      error || NextResponse.json({ error: await translateError('Unauthorized') }, { status: 401 })
    )
  }

  try {
    const { id } = await params
    const body = await req.json()

    // Check if patient exists and belongs to this hospital
    const existingPatient = await prisma.patient.findFirst({
      where: { id, hospitalId },
    })

    if (!existingPatient) {
      return NextResponse.json(
        { error: await translateError('Patient not found') },
        { status: 404 }
      )
    }

    const {
      firstName,
      lastName,
      email,
      phone,
      alternatePhone,
      dateOfBirth,
      gender,
      bloodGroup,
      address,
      city,
      state,
      pincode,
      occupation,
      emergencyContactName,
      emergencyContactPhone,
      emergencyContactRelation,
    } = body

    const patient = await prisma.patient.update({
      where: { id },
      data: {
        firstName,
        lastName,
        email,
        phone,
        alternatePhone,
        dateOfBirth: dateOfBirth ? new Date(dateOfBirth) : undefined,
        gender,
        bloodGroup,
        address,
        city,
        state,
        pincode,
        occupation,
        emergencyContactName,
        emergencyContactPhone,
        emergencyContactRelation,
        // Clear cached AI summary so it regenerates on next view
        aiSummary: Prisma.JsonNull,
        aiSummaryAt: null,
      },
    })

    return NextResponse.json({
      success: true,
      patient,
    })
  } catch (error: any) {
    logger.error({ err: error }, 'Error updating patient:')
    return NextResponse.json(
      { error: await translateError(error.message || 'Failed to update patient') },
      { status: 500 }
    )
  }
}

// DELETE /api/patients/[id] - Soft delete a patient
export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  // Deactivating a patient cancels visits and closes the record: front desk and
  // doctors only, never lab/accounts roles.
  const { error, hospitalId } = await requireAuthAndRole(['ADMIN', 'RECEPTIONIST'])

  if (error || !hospitalId) {
    return (
      error || NextResponse.json({ error: await translateError('Unauthorized') }, { status: 401 })
    )
  }

  try {
    const { id } = await params

    const patient = await prisma.patient.findFirst({
      where: { id, hospitalId },
    })

    if (!patient) {
      return NextResponse.json(
        { error: await translateError('Patient not found') },
        { status: 404 }
      )
    }

    // Cancel any pending/scheduled appointments for this patient
    await prisma.appointment.updateMany({
      where: {
        patientId: id,
        hospitalId,
        status: { in: ['SCHEDULED', 'CONFIRMED'] },
      },
      data: {
        status: 'CANCELLED',
        notes: 'Auto-cancelled: Patient deactivated',
      },
    })

    // Soft delete
    await prisma.patient.update({
      where: { id },
      data: { isActive: false },
    })

    return NextResponse.json({
      success: true,
      message: 'Patient deactivated successfully',
    })
  } catch (error: any) {
    logger.error({ err: error }, 'Error deleting patient:')
    return NextResponse.json(
      { error: await translateError(error.message || 'Failed to delete patient') },
      { status: 500 }
    )
  }
}
