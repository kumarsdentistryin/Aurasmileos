import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { requireAuthAndRole, checkPatientLimit, CLINIC_DESK_ROLES } from '@/lib/api-helpers'
import { logger } from '@/lib/logger'
import { translateError } from '@/lib/i18n/api-messages'
import { computeAgeFromDob, normalizeIndianPhone } from '@/lib/patient-validation'
import { patientSearchWhere } from '@/lib/patient-search'
import { medicalHistorySchema } from '@/lib/medical-history'

// Generate unique patient ID for the hospital
async function generatePatientId(hospitalId: string): Promise<string> {
  const today = new Date()
  const prefix = `PAT${today.getFullYear()}`

  const lastPatient = await prisma.patient.findFirst({
    where: {
      hospitalId,
      patientId: {
        startsWith: prefix,
      },
    },
    orderBy: {
      patientId: 'desc',
    },
  })

  if (lastPatient) {
    const lastNumber = parseInt(lastPatient.patientId.slice(-5))
    return `${prefix}${String(lastNumber + 1).padStart(5, '0')}`
  }

  return `${prefix}00001`
}

// GET - List patients
export async function GET(request: NextRequest) {
  const { error, hospitalId } = await requireAuthAndRole()

  if (error || !hospitalId) {
    return (
      error || NextResponse.json({ error: await translateError('Unauthorized') }, { status: 401 })
    )
  }

  try {
    const { searchParams } = new URL(request.url)
    const page = Math.max(1, parseInt(searchParams.get('page') || '1') || 1)
    const limit = Math.min(100, Math.max(1, parseInt(searchParams.get('limit') || '10') || 10))
    const search = searchParams.get('search') || ''
    const all = searchParams.get('all') === 'true'

    const skip = (page - 1) * limit

    const where: any = {
      hospitalId,
      isActive: true,
    }

    if (search) Object.assign(where, patientSearchWhere(search))

    const [patients, total] = await Promise.all([
      prisma.patient.findMany({
        where,
        select: {
          id: true,
          patientId: true,
          firstName: true,
          lastName: true,
          phone: true,
          email: true,
          gender: true,
          dateOfBirth: true,
          age: true,
          bloodGroup: true,
          city: true,
          // The prescription screen warns on allergies from this list.
          medicalHistory: {
            select: {
              hasAllergies: true,
              drugAllergies: true,
              foodAllergies: true,
              materialAllergies: true,
            },
          },
        },
        orderBy: { createdAt: 'desc' },
        skip: all ? undefined : skip,
        take: all ? 200 : limit,
      }),
      prisma.patient.count({ where }),
    ])

    return NextResponse.json({
      patients: patients.map((patient) => ({
        ...patient,
        // DOB is the source of truth; stored age is only an estimate when
        // DOB is unknown, so it cannot go stale on a birthday.
        age: patient.dateOfBirth ? computeAgeFromDob(patient.dateOfBirth) : patient.age,
      })),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    })
  } catch (error) {
    logger.error({ err: error }, 'Error fetching patients:')
    return NextResponse.json(
      { error: await translateError('Failed to fetch patients') },
      { status: 500 }
    )
  }
}

// POST - Create new patient
export async function POST(request: NextRequest) {
  const { error, hospitalId } = await requireAuthAndRole([...CLINIC_DESK_ROLES])

  if (error || !hospitalId) {
    return (
      error || NextResponse.json({ error: await translateError('Unauthorized') }, { status: 401 })
    )
  }

  try {
    // Check patient limit
    const patientLimit = await checkPatientLimit(hospitalId)
    if (!patientLimit.allowed) {
      return NextResponse.json(
        {
          error: await translateError('Patient limit reached'),
          message: `Your plan allows up to ${patientLimit.max} patients. Please upgrade to add more.`,
          current: patientLimit.current,
          max: patientLimit.max,
        },
        { status: 403 }
      )
    }

    const body = await request.json()
    const {
      firstName,
      lastName,
      dateOfBirth,
      age,
      gender,
      bloodGroup,
      phone,
      alternatePhone,
      email,
      address,
      city,
      state,
      pincode,
      aadharNumber,
      occupation,
      referredBy,
      emergencyContactName,
      emergencyContactPhone,
      emergencyContactRelation,
      medicalHistory,
    } = body

    // Validate required fields
    if (!firstName || !lastName || !phone) {
      return NextResponse.json(
        { error: await translateError('First name, last name, and phone are required') },
        { status: 400 }
      )
    }

    const normalizedPhone = normalizeIndianPhone(String(phone))
    if (!normalizedPhone) {
      return NextResponse.json(
        { error: await translateError('Please enter a valid 10-digit Indian mobile number') },
        { status: 400 }
      )
    }

    let derivedAge: number | null =
      age !== undefined && age !== null && age !== '' && Number.isFinite(Number(age))
        ? Number(age)
        : null
    if (dateOfBirth) {
      const dobAge = computeAgeFromDob(dateOfBirth)
      if (dobAge === null) {
        return NextResponse.json(
          { error: await translateError('Date of birth cannot be in the future') },
          { status: 400 }
        )
      }
      derivedAge = dobAge
    }

    // Check for duplicate phone within this hospital (allow family members when confirmed)
    const existingPatient = await prisma.patient.findFirst({
      where: { hospitalId, phone: normalizedPhone },
      select: { id: true, patientId: true, firstName: true, lastName: true, phone: true },
    })
    if (existingPatient && !body.allowDuplicatePhone) {
      return NextResponse.json(
        {
          error: await translateError('A patient with this phone number already exists'),
          code: 'DUPLICATE_PHONE',
          existingPatient,
        },
        { status: 409 }
      )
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

    const clinic = state
      ? null
      : await prisma.hospital.findUnique({ where: { id: hospitalId }, select: { state: true } })
    const patientState = state || clinic?.state || null

    // Generate patient ID for this hospital
    const patientId = await generatePatientId(hospitalId)

    // Create patient with medical history
    const patient = await prisma.patient.create({
      data: {
        patientId,
        firstName,
        lastName,
        dateOfBirth: dateOfBirth ? new Date(dateOfBirth) : null,
        age: derivedAge,
        gender: gender || null,
        bloodGroup: bloodGroup || null,
        phone: normalizedPhone,
        alternatePhone,
        email,
        address,
        city,
        state: patientState,
        pincode,
        aadharNumber,
        occupation,
        referredBy,
        emergencyContactName,
        emergencyContactPhone,
        emergencyContactRelation,
        hospitalId,
        medicalHistory: parsedMedicalHistory
          ? {
              create: parsedMedicalHistory,
            }
          : undefined,
      },
      include: {
        medicalHistory: true,
      },
    })

    return NextResponse.json(patient, { status: 201 })
  } catch (error) {
    logger.error({ err: error }, 'Error creating patient:')
    return NextResponse.json(
      { error: await translateError('Failed to create patient') },
      { status: 500 }
    )
  }
}
