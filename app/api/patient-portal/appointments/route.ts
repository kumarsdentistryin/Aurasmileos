import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { requirePatientAuth } from '@/lib/patient-auth'
import { logger } from '@/lib/logger'
import { translateError } from '@/lib/i18n/api-messages'
import { DEFAULT_CLINIC_TIMEZONE, isClinicSlotInPast } from '@/lib/clinic-date'

const VALID_APPT_TYPES = new Set([
  'CONSULTATION',
  'PROCEDURE',
  'FOLLOW_UP',
  'EMERGENCY',
  'CHECK_UP',
])

function toMinutes(hhmm: string): number {
  const [hh, mm] = hhmm.split(':').map(Number)
  return (hh || 0) * 60 + (mm || 0)
}

/**
 * GET: List patient's appointments (past + upcoming).
 */
export async function GET(req: NextRequest) {
  const { error, patient } = await requirePatientAuth(req)
  if (error) return error

  try {
    const { searchParams } = new URL(req.url)
    const filter = searchParams.get('filter') || 'upcoming' // upcoming | past | all
    const page = parseInt(searchParams.get('page') || '1')
    const limit = parseInt(searchParams.get('limit') || '10')
    const skip = (page - 1) * limit

    const today = new Date()
    today.setHours(0, 0, 0, 0)

    const where: Record<string, unknown> = {
      patientId: patient!.id,
      hospitalId: patient!.hospitalId,
    }

    if (filter === 'upcoming') {
      where.scheduledDate = { gte: today }
      where.status = { in: ['SCHEDULED', 'CONFIRMED'] }
    } else if (filter === 'past') {
      where.OR = [
        { scheduledDate: { lt: today } },
        { status: { in: ['COMPLETED', 'CANCELLED', 'NO_SHOW'] } },
      ]
    }

    const [appointments, total] = await Promise.all([
      prisma.appointment.findMany({
        where: where as any,
        include: {
          doctor: {
            select: {
              firstName: true,
              lastName: true,
              specialization: true,
            },
          },
        },
        orderBy: { scheduledDate: filter === 'upcoming' ? 'asc' : 'desc' },
        skip,
        take: limit,
      }),
      prisma.appointment.count({ where: where as any }),
    ])

    return NextResponse.json({
      appointments,
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    })
  } catch (err: unknown) {
    logger.error({ err }, 'Patient appointments error:')
    return NextResponse.json(
      { error: await translateError('Failed to load appointments') },
      { status: 500 }
    )
  }
}

/**
 * POST: Patient requests a new appointment.
 * Body: { doctorId, date, time, type, chiefComplaint }
 */
export async function POST(req: NextRequest) {
  const { error, patient } = await requirePatientAuth(req)
  if (error) return error

  try {
    const body = await req.json()
    const { doctorId, date, time, type, chiefComplaint } = body as {
      doctorId: string
      date: string
      time: string
      type?: string
      chiefComplaint?: string
    }

    if (!doctorId || !date || !time) {
      return NextResponse.json(
        { error: await translateError('Doctor, date, and time are required') },
        { status: 400 }
      )
    }

    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}$/.test(time)) {
      return NextResponse.json(
        { error: await translateError('Invalid date or time format') },
        { status: 400 }
      )
    }

    if (type && !VALID_APPT_TYPES.has(type)) {
      return NextResponse.json(
        { error: await translateError('Invalid appointment type') },
        { status: 400 }
      )
    }

    const hospital = await prisma.hospital.findUnique({
      where: { id: patient!.hospitalId },
      select: { timezone: true, patientPortalEnabled: true, isActive: true },
    })
    if (!hospital || !hospital.isActive || !hospital.patientPortalEnabled) {
      return NextResponse.json(
        { error: await translateError('Online booking is not enabled') },
        { status: 403 }
      )
    }

    const timeZone = hospital.timezone || DEFAULT_CLINIC_TIMEZONE
    if (isClinicSlotInPast(date, time, timeZone)) {
      return NextResponse.json(
        { error: await translateError('Cannot book a time slot in the past') },
        { status: 400 }
      )
    }

    const dateObj = new Date(`${date}T00:00:00.000Z`)
    if (Number.isNaN(dateObj.getTime())) {
      return NextResponse.json({ error: await translateError('Invalid date') }, { status: 400 })
    }

    // Verify active doctor/owner-doctor belongs to hospital
    const doctor = await prisma.staff.findFirst({
      where: {
        id: doctorId,
        hospitalId: patient!.hospitalId,
        isActive: true,
        user: { role: { in: ['DOCTOR', 'ADMIN'] }, isActive: true },
      },
    })

    if (!doctor) {
      return NextResponse.json({ error: await translateError('Doctor not found') }, { status: 404 })
    }

    const txResult = await prisma
      .$transaction(
        async (tx) => {
          const reqStart = toMinutes(time)
          const reqEnd = reqStart + 30

          const dayBookings = await tx.appointment.findMany({
            where: {
              hospitalId: patient!.hospitalId,
              doctorId,
              scheduledDate: dateObj,
              status: { notIn: ['CANCELLED', 'NO_SHOW', 'RESCHEDULED'] },
            },
            select: { scheduledTime: true, duration: true },
          })

          for (const b of dayBookings) {
            const bStart = toMinutes(b.scheduledTime)
            const bEnd = bStart + (b.duration || 30)
            if (reqStart < bEnd && bStart < reqEnd) {
              throw new Error('SLOT_CONFLICT')
            }
          }

          const existingAppts = await tx.appointment.findMany({
            where: { hospitalId: patient!.hospitalId },
            select: { appointmentNo: true },
          })
          let maxNum = 0
          for (const a of existingAppts) {
            const n = parseInt(a.appointmentNo.replace(/\D/g, ''), 10)
            if (Number.isFinite(n) && n > maxNum) maxNum = n
          }
          const appointmentNo = `APT${String(maxNum + 1).padStart(5, '0')}`

          return tx.appointment.create({
            data: {
              hospitalId: patient!.hospitalId,
              appointmentNo,
              patientId: patient!.id,
              doctorId,
              scheduledDate: dateObj,
              scheduledTime: time,
              appointmentType: (type as any) || 'CONSULTATION',
              status: 'SCHEDULED',
              chiefComplaint: chiefComplaint ? String(chiefComplaint).slice(0, 1000) : null,
            },
            include: {
              doctor: {
                select: { firstName: true, lastName: true, specialization: true },
              },
            },
          })
        },
        { isolationLevel: 'Serializable' }
      )
      .catch((err: any) => {
        if (err?.message === 'SLOT_CONFLICT') return null
        throw err
      })

    if (!txResult) {
      return NextResponse.json(
        { error: await translateError('This time slot is already booked') },
        { status: 409 }
      )
    }

    return NextResponse.json({ success: true, appointment: txResult }, { status: 201 })
  } catch (err: unknown) {
    logger.error({ err }, 'Patient book appointment error:')
    return NextResponse.json(
      { error: await translateError('Failed to book appointment') },
      { status: 500 }
    )
  }
}
