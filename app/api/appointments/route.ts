import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { requireAuthAndRole, CLINIC_DESK_ROLES } from '@/lib/api-helpers'
import { toDateColumn } from '@/lib/date-column'
import { createRoom } from '@/lib/services/video.service'
import { logger } from '@/lib/logger'
import { translateError } from '@/lib/i18n/api-messages'
import { isClinicSlotInPast } from '@/lib/clinic-date'
import type { Prisma } from '@/lib/generated/prisma/client'

// Generate unique appointment number for the hospital
async function generateAppointmentNo(
  tx: Prisma.TransactionClient,
  hospitalId: string
): Promise<string> {
  const today = new Date()
  const prefix = `APT${today.getFullYear()}${String(today.getMonth() + 1).padStart(2, '0')}${String(today.getDate()).padStart(2, '0')}`

  const lastAppointment = await tx.appointment.findFirst({
    where: {
      hospitalId,
      appointmentNo: {
        startsWith: prefix,
      },
    },
    orderBy: {
      appointmentNo: 'desc',
    },
  })

  if (lastAppointment) {
    const lastNumber = parseInt(lastAppointment.appointmentNo.slice(-4))
    return `${prefix}${String(lastNumber + 1).padStart(4, '0')}`
  }

  return `${prefix}0001`
}

class AppointmentConflictError extends Error {}

function timeToMinutes(time: string): number {
  const [hours, minutes] = time.split(':').map(Number)
  return hours * 60 + minutes
}

function hasPrismaErrorCode(error: unknown, code: string): boolean {
  return typeof error === 'object' && error !== null && 'code' in error && error.code === code
}

async function retrySerializationConflict<T>(operation: () => Promise<T>): Promise<T> {
  try {
    return await operation()
  } catch (error) {
    if (!hasPrismaErrorCode(error, 'P2034')) throw error
    return operation()
  }
}

// GET - List appointments with filters
export async function GET(request: NextRequest) {
  const { error, hospitalId } = await requireAuthAndRole()

  if (error || !hospitalId) {
    return (
      error || NextResponse.json({ error: await translateError('Unauthorized') }, { status: 401 })
    )
  }

  try {
    const { searchParams } = new URL(request.url)
    const page = parseInt(searchParams.get('page') || '1')
    const limit = Math.min(100, Math.max(1, parseInt(searchParams.get('limit') || '10') || 10))
    const search = searchParams.get('search') || ''
    const status = searchParams.get('status') || ''
    const date = searchParams.get('date') || ''
    const doctorId = searchParams.get('doctorId') || ''
    const patientId = searchParams.get('patientId') || ''
    const type = searchParams.get('type') || ''
    const view = searchParams.get('view') || 'list' // list, day, week, month

    const skip = (page - 1) * limit

    // Build where clause - always include hospitalId
    const where: any = { hospitalId }

    if (search) {
      where.OR = [
        { appointmentNo: { contains: search } },
        { patient: { firstName: { contains: search } } },
        { patient: { lastName: { contains: search } } },
        { patient: { phone: { contains: search } } },
      ]
    }

    if (status) {
      where.status = status
    }

    if (date) {
      const dateObj = new Date(date)
      where.scheduledDate = dateObj
    }

    if (doctorId) {
      where.doctorId = doctorId
    }

    if (patientId) {
      where.patientId = patientId
    }

    if (type) {
      where.appointmentType = type
    }

    // For calendar views, get date range
    if (view === 'day' && date) {
      const dayStart = new Date(date)
      dayStart.setHours(0, 0, 0, 0)
      const dayEnd = new Date(date)
      dayEnd.setHours(23, 59, 59, 999)
      where.scheduledDate = {
        gte: dayStart,
        lte: dayEnd,
      }
    } else if (view === 'week' && date) {
      const weekStart = new Date(date)
      weekStart.setDate(weekStart.getDate() - weekStart.getDay())
      weekStart.setHours(0, 0, 0, 0)
      const weekEnd = new Date(weekStart)
      weekEnd.setDate(weekEnd.getDate() + 6)
      weekEnd.setHours(23, 59, 59, 999)
      where.scheduledDate = {
        gte: weekStart,
        lte: weekEnd,
      }
    } else if (view === 'month' && date) {
      const monthStart = new Date(date)
      monthStart.setDate(1)
      monthStart.setHours(0, 0, 0, 0)
      const monthEnd = new Date(monthStart)
      monthEnd.setMonth(monthEnd.getMonth() + 1)
      monthEnd.setDate(0)
      monthEnd.setHours(23, 59, 59, 999)
      where.scheduledDate = {
        gte: monthStart,
        lte: monthEnd,
      }
    }

    const [appointments, total] = await Promise.all([
      prisma.appointment.findMany({
        where,
        include: {
          patient: {
            select: {
              id: true,
              patientId: true,
              firstName: true,
              lastName: true,
              phone: true,
              email: true,
            },
          },
          doctor: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              specialization: true,
            },
          },
        },
        orderBy: [{ scheduledDate: 'asc' }, { scheduledTime: 'asc' }],
        skip: view === 'list' ? skip : undefined,
        take: Math.min(100, view === 'list' ? limit : 100),
      }),
      prisma.appointment.count({ where }),
    ])

    return NextResponse.json({
      appointments,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    })
  } catch (error) {
    logger.error({ err: error }, 'Error fetching appointments:')
    return NextResponse.json(
      { error: await translateError('Failed to fetch appointments') },
      { status: 500 }
    )
  }
}

// POST - Create new appointment
export async function POST(request: NextRequest) {
  const { error, hospitalId } = await requireAuthAndRole([...CLINIC_DESK_ROLES])

  if (error || !hospitalId) {
    return (
      error || NextResponse.json({ error: await translateError('Unauthorized') }, { status: 401 })
    )
  }

  try {
    const body = await request.json()
    const {
      patientId,
      doctorId,
      scheduledDate,
      scheduledTime,
      duration = 30,
      chairNumber,
      appointmentType = 'CONSULTATION',
      priority = 'NORMAL',
      chiefComplaint,
      notes,
      isVirtual = false,
    } = body

    // Validate required fields
    if (!patientId || !doctorId || !scheduledDate || !scheduledTime) {
      return NextResponse.json(
        { error: await translateError('Patient, doctor, date, and time are required') },
        { status: 400 }
      )
    }

    // Validate time format (HH:MM)
    const timeRegex = /^([01]\d|2[0-3]):([0-5]\d)$/
    if (!timeRegex.test(scheduledTime)) {
      return NextResponse.json(
        { error: await translateError('Invalid time format. Use HH:MM (24-hour format)') },
        { status: 400 }
      )
    }

    // Validate duration (between 5 and 480 minutes / 8 hours max)
    if (!Number.isInteger(duration) || duration < 5 || duration > 480) {
      return NextResponse.json(
        { error: await translateError('Duration must be between 5 and 480 minutes') },
        { status: 400 }
      )
    }

    if (chairNumber != null && !Number.isInteger(chairNumber)) {
      return NextResponse.json(
        { error: await translateError('Chair number must be a whole number') },
        { status: 400 }
      )
    }

    // Validate scheduled date is not in the past
    const scheduledDateObj = new Date(scheduledDate)
    if (Number.isNaN(scheduledDateObj.getTime())) {
      return NextResponse.json(
        { error: await translateError('Invalid appointment date') },
        { status: 400 }
      )
    }

    const clinicHospital = await prisma.hospital.findUnique({
      where: { id: hospitalId },
      select: { timezone: true },
    })
    const scheduledYmd =
      typeof scheduledDate === 'string' && /^\d{4}-\d{2}-\d{2}/.test(scheduledDate)
        ? scheduledDate.slice(0, 10)
        : scheduledDateObj.toISOString().slice(0, 10)

    if (
      isClinicSlotInPast(
        scheduledYmd,
        scheduledTime,
        clinicHospital?.timezone || 'Asia/Kolkata'
      )
    ) {
      return NextResponse.json(
        { error: await translateError('Cannot schedule appointments in the past') },
        { status: 400 }
      )
    }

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

    // Check if doctor exists and belongs to this hospital
    const doctor = await prisma.staff.findFirst({
      where: {
        id: doctorId,
        hospitalId,
        isActive: true,
        user: { isActive: true, role: { in: ['DOCTOR', 'ADMIN'] } },
      },
    })
    if (!doctor) {
      return NextResponse.json({ error: await translateError('Doctor not found') }, { status: 404 })
    }

    const appointmentDate = toDateColumn(scheduledDateObj)
    const appointment = await retrySerializationConflict(() =>
      prisma.$transaction(
        async (tx) => {
          const existingAppointments = await tx.appointment.findMany({
            where: {
              hospitalId,
              scheduledDate: appointmentDate,
              OR: [{ doctorId }, ...(chairNumber != null ? [{ chairNumber }] : [])],
              status: {
                notIn: ['CANCELLED', 'NO_SHOW', 'RESCHEDULED'],
              },
            },
            select: {
              doctorId: true,
              chairNumber: true,
              scheduledTime: true,
              duration: true,
            },
          })

          const requestedStart = timeToMinutes(scheduledTime)
          const requestedEnd = requestedStart + duration
          const hasConflict = existingAppointments.some((existing) => {
            const sameDoctor = existing.doctorId === doctorId
            const sameChair = chairNumber != null && existing.chairNumber === chairNumber
            if (!sameDoctor && !sameChair) return false

            const existingStart = timeToMinutes(existing.scheduledTime)
            const existingEnd = existingStart + existing.duration
            return requestedStart < existingEnd && existingStart < requestedEnd
          })

          if (hasConflict) {
            throw new AppointmentConflictError()
          }

          const appointmentNo = await generateAppointmentNo(tx, hospitalId)

          return tx.appointment.create({
            data: {
              appointmentNo,
              patientId,
              doctorId,
              hospitalId,
              scheduledDate: appointmentDate,
              scheduledTime,
              duration,
              chairNumber,
              appointmentType,
              priority,
              chiefComplaint,
              notes,
              isVirtual: !!isVirtual,
              status: 'SCHEDULED',
            },
            include: {
              patient: {
                select: {
                  id: true,
                  patientId: true,
                  firstName: true,
                  lastName: true,
                  phone: true,
                },
              },
              doctor: {
                select: {
                  id: true,
                  firstName: true,
                  lastName: true,
                },
              },
            },
          })
        },
        { isolationLevel: 'Serializable' }
      )
    )

    // Auto-create video consultation for virtual appointments
    if (isVirtual) {
      try {
        const tempId = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
        const room = await createRoom(tempId)

        // Combine date + time into a scheduledAt DateTime
        const [hours, minutes] = scheduledTime.split(':').map(Number)
        const scheduledAt = new Date(scheduledDate)
        scheduledAt.setHours(hours, minutes, 0, 0)

        const consultation = await prisma.videoConsultation.create({
          data: {
            hospitalId,
            appointmentId: appointment.id,
            patientId,
            doctorId,
            roomUrl: room.roomUrl,
            roomName: room.roomName,
            scheduledAt,
          },
        })

        await prisma.appointment.update({
          where: { id: appointment.id },
          data: { videoConsultationId: consultation.id },
        })
      } catch (videoErr) {
        logger.error({ err: videoErr }, 'Failed to create video consultation:')
        // Appointment is still created — video setup can be retried
      }
    }

    return NextResponse.json(appointment, { status: 201 })
  } catch (error) {
    if (error instanceof AppointmentConflictError) {
      return NextResponse.json(
        { error: await translateError('The doctor or chair is already booked during this time') },
        { status: 409 }
      )
    }

    if (hasPrismaErrorCode(error, 'P2034') || hasPrismaErrorCode(error, 'P2002')) {
      return NextResponse.json(
        {
          error: await translateError(
            'Appointment availability changed while booking. Please choose another time.'
          ),
        },
        { status: 409 }
      )
    }

    logger.error({ err: error }, 'Error creating appointment:')
    return NextResponse.json(
      { error: await translateError('Failed to create appointment') },
      { status: 500 }
    )
  }
}
