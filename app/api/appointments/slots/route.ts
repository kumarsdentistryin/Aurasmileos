import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { requireAuthAndRole } from '@/lib/api-helpers'
import { logger } from '@/lib/logger'
import { translateError } from '@/lib/i18n/api-messages'
import { isClinicSlotInPast } from '@/lib/clinic-date'

// GET - Get available time slots for a doctor on a specific date
export async function GET(request: NextRequest) {
  const { error, hospitalId } = await requireAuthAndRole()

  if (error || !hospitalId) {
    return (
      error || NextResponse.json({ error: await translateError('Unauthorized') }, { status: 401 })
    )
  }

  try {
    const { searchParams } = new URL(request.url)
    const doctorId = searchParams.get('doctorId')
    const date = searchParams.get('date')
    const duration = parseInt(searchParams.get('duration') || '30')

    if (!doctorId || !date) {
      return NextResponse.json(
        { error: await translateError('Doctor ID and date are required') },
        { status: 400 }
      )
    }

    // Get hospital working hours (default 9 AM to 9 PM)
    const hospital = await prisma.hospital.findUnique({
      where: { id: hospitalId },
      select: { workingHours: true },
    })

    // Check if it's a holiday for this hospital
    const dateObj = new Date(date)
    const dayNames = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday']
    const dayKey = dayNames[dateObj.getDay()]

    const defaultWorkingHours = {
      start: '09:00',
      end: '21:00',
      lunchStart: '13:00',
      lunchEnd: '14:00',
    }
    let workingHours = { ...defaultWorkingHours }

    if (hospital?.workingHours) {
      try {
        const parsed = JSON.parse(hospital.workingHours)
        if (parsed && typeof parsed === 'object') {
          const dayHours = parsed[dayKey]
          const isClosed =
            dayHours &&
            (dayHours.closed === true ||
              dayHours.isOpen === false ||
              (!dayHours.open && !dayHours.close))
          if (isClosed) {
            return NextResponse.json({
              available: false,
              reason: 'Clinic closed on this day',
              slots: [],
            })
          }
          workingHours = {
            start: dayHours?.open || parsed.start || defaultWorkingHours.start,
            end: dayHours?.close || parsed.end || defaultWorkingHours.end,
            lunchStart: parsed.lunchStart || defaultWorkingHours.lunchStart,
            lunchEnd: parsed.lunchEnd || defaultWorkingHours.lunchEnd,
          }
        }
      } catch {
        // Use defaults
      }
    }

    const holiday = await prisma.holiday.findFirst({
      where: {
        hospitalId,
        date: dateObj,
      },
    })

    if (holiday) {
      return NextResponse.json({
        available: false,
        reason: `Holiday: ${holiday.name}`,
        slots: [],
      })
    }

    // Verify doctor belongs to this hospital
    const doctor = await prisma.staff.findFirst({
      where: { id: doctorId, hospitalId },
    })

    if (!doctor) {
      return NextResponse.json({ error: await translateError('Doctor not found') }, { status: 404 })
    }

    // Fetch clinic timezone once before generating slots (avoids N+1 per slot).
    const [clinicHospital, totalDoctorShifts, doctorShift] = await Promise.all([
      prisma.hospital.findUnique({
        where: { id: hospitalId },
        select: { timezone: true },
      }),
      prisma.staffShift.count({
        where: { staffId: doctorId },
      }),
      prisma.staffShift.findUnique({
        where: {
          staffId_dayOfWeek: {
            staffId: doctorId,
            dayOfWeek: dateObj.getUTCDay(),
          },
        },
      }),
    ])
    const clinicTimezone = clinicHospital?.timezone || 'Asia/Kolkata'

    // If this doctor has explicit shifts configured (e.g. a visiting specialist),
    // treat missing or inactive days as unavailable instead of falling back to clinic hours.
    if (totalDoctorShifts > 0 && (!doctorShift || !doctorShift.isActive)) {
      return NextResponse.json({
        date,
        doctorId,
        slots: [],
        available: false,
        reason: 'Doctor is not available on this day',
      })
    }

    // Get existing appointments for the doctor on this date
    const existingAppointments = await prisma.appointment.findMany({
      where: {
        hospitalId,
        doctorId,
        scheduledDate: dateObj,
        status: {
          notIn: ['CANCELLED', 'NO_SHOW', 'RESCHEDULED'],
        },
      },
      select: {
        scheduledTime: true,
        duration: true,
      },
    })

    // Generate all possible slots
    const slots: { time: string; available: boolean }[] = []

    const startHour = parseInt(
      doctorShift?.startTime?.split(':')[0] || workingHours.start.split(':')[0]
    )
    const startMin = parseInt(
      doctorShift?.startTime?.split(':')[1] || workingHours.start.split(':')[1]
    )
    const endHour = parseInt(doctorShift?.endTime?.split(':')[0] || workingHours.end.split(':')[0])
    const endMin = parseInt(doctorShift?.endTime?.split(':')[1] || workingHours.end.split(':')[1])

    const lunchStartHour = parseInt(workingHours.lunchStart.split(':')[0])
    const lunchStartMin = parseInt(workingHours.lunchStart.split(':')[1])
    const lunchEndHour = parseInt(workingHours.lunchEnd.split(':')[0])
    const lunchEndMin = parseInt(workingHours.lunchEnd.split(':')[1])

    // Generate slots in 30-minute intervals
    let currentHour = startHour
    let currentMin = startMin

    while (currentHour < endHour || (currentHour === endHour && currentMin < endMin)) {
      const timeStr = `${String(currentHour).padStart(2, '0')}:${String(currentMin).padStart(2, '0')}`

      // Check if slot is during lunch break
      const isLunchTime =
        (currentHour > lunchStartHour ||
          (currentHour === lunchStartHour && currentMin >= lunchStartMin)) &&
        (currentHour < lunchEndHour || (currentHour === lunchEndHour && currentMin < lunchEndMin))

      // Check if slot overlaps with existing appointments
      const isBooked = existingAppointments.some((apt) => {
        const aptStartParts = apt.scheduledTime.split(':').map(Number)
        const aptStartMins = aptStartParts[0] * 60 + aptStartParts[1]
        const aptEndMins = aptStartMins + apt.duration

        const slotStartMins = currentHour * 60 + currentMin
        const slotEndMins = slotStartMins + duration

        // Check for overlap
        return slotStartMins < aptEndMins && slotEndMins > aptStartMins
      })

      // Check if slot is in the past in the clinic's timezone
      const isPast = isClinicSlotInPast(date, timeStr, clinicTimezone)

      slots.push({
        time: timeStr,
        available: !isLunchTime && !isBooked && !isPast,
      })

      // Increment by 30 minutes
      currentMin += 30
      if (currentMin >= 60) {
        currentHour += 1
        currentMin = 0
      }
    }

    return NextResponse.json({
      available: true,
      date,
      doctorId,
      slots,
      workingHours: doctorShift
        ? {
            start: doctorShift.startTime,
            end: doctorShift.endTime,
          }
        : workingHours,
    })
  } catch (error) {
    logger.error({ err: error }, 'Error fetching time slots:')
    return NextResponse.json(
      { error: await translateError('Failed to fetch time slots') },
      { status: 500 }
    )
  }
}
