import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { requireAuthAndRole, CLINIC_DESK_ROLES } from '@/lib/api-helpers'
import { logger } from '@/lib/logger'
import { translateError } from '@/lib/i18n/api-messages'

// POST - Check in patient for appointment
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { error, hospitalId } = await requireAuthAndRole([...CLINIC_DESK_ROLES])

  if (error || !hospitalId) {
    return (
      error || NextResponse.json({ error: await translateError('Unauthorized') }, { status: 401 })
    )
  }

  try {
    const { id } = await params

    const appointment = await prisma.appointment.findFirst({
      where: { id, hospitalId },
    })

    if (!appointment) {
      return NextResponse.json(
        { error: await translateError('Appointment not found') },
        { status: 404 }
      )
    }

    // Date guard: prevent checking in future-day appointments without explicit override
    const body = await request.json().catch(() => ({}))
    const allowEarlyCheckIn = Boolean(body?.overrideDateGuard)
    const tz = 'Asia/Kolkata'
    const todayKey = new Intl.DateTimeFormat('en-CA', { timeZone: tz }).format(new Date())
    const apptKey = new Intl.DateTimeFormat('en-CA', { timeZone: tz }).format(
      new Date(appointment.scheduledDate)
    )
    if (apptKey > todayKey && !allowEarlyCheckIn) {
      return NextResponse.json(
        {
          error: await translateError(
            'Cannot check in a future-dated appointment without explicit override'
          ),
          code: 'FUTURE_APPOINTMENT_CHECKIN',
        },
        { status: 400 }
      )
    }

    // Validate appointment status for check-in
    if (!['SCHEDULED', 'CONFIRMED'].includes(appointment.status)) {
      return NextResponse.json(
        {
          error: await translateError('Cannot check in appointment with status: {status}', {
            status: appointment.status,
          }),
        },
        { status: 400 }
      )
    }

    const checkedInAt = new Date()

    // Waiting-room wait time starts at 0 on check-in and finalizes when the
    // patient enters the chair (IN_PROGRESS) or checks out (COMPLETED).
    const waitTime = 0

    const updatedAppointment = await prisma.appointment.update({
      where: { id },
      data: {
        status: 'CHECKED_IN',
        checkedInAt,
        waitTime,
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

    return NextResponse.json(updatedAppointment)
  } catch (error) {
    logger.error({ err: error }, 'Error checking in appointment:')
    return NextResponse.json({ error: await translateError('Failed to check in') }, { status: 500 })
  }
}
