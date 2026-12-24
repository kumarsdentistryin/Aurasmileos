import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { logger } from '@/lib/logger'
import { translateError } from '@/lib/i18n/api-messages'

/**
 * GET: Public slot availability by hospital slug.
 * Query params: doctorId, date, duration (optional, default 30)
 */
export async function GET(req: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  try {
    const { slug } = await params
    const { searchParams } = new URL(req.url)
    const doctorId = searchParams.get('doctorId')
    const date = searchParams.get('date')
    const duration = parseInt(searchParams.get('duration') || '30')

    if (!doctorId || !date) {
      return NextResponse.json(
        { error: await translateError('doctorId and date are required') },
        { status: 400 }
      )
    }

    const hospital = await prisma.hospital.findUnique({
      where: { slug },
      select: { id: true, workingHours: true, patientPortalEnabled: true },
    })

    if (!hospital) {
      return NextResponse.json({ error: await translateError('Clinic not found') }, { status: 404 })
    }

    if (!hospital.patientPortalEnabled) {
      return NextResponse.json(
        { error: await translateError('Online booking is not enabled') },
        { status: 403 }
      )
    }

    const hospitalId = hospital.id

    // Parse working hours
    let workingHours = { start: '09:00', end: '21:00', lunchStart: '13:00', lunchEnd: '14:00' }
    if (hospital.workingHours) {
      try {
        workingHours = JSON.parse(hospital.workingHours)
      } catch {
        /* use defaults */
      }
    }

    const dateObj = new Date(date)

    // Check holiday
    const holiday = await prisma.holiday.findFirst({
      where: { hospitalId, date: dateObj },
    })
    if (holiday) {
      return NextResponse.json({
        available: false,
        reason: `Holiday: ${holiday.name}`,
        slots: [],
      })
    }

    // Verify doctor
    const doctor = await prisma.staff.findFirst({
      where: { id: doctorId, hospitalId },
    })
    if (!doctor) {
      return NextResponse.json({ error: await translateError('Doctor not found') }, { status: 404 })
    }

    // Doctor's shift
    const dayOfWeek = dateObj.getUTCDay()
    const [totalDoctorShifts, doctorShift] = await Promise.all([
      prisma.staffShift.count({ where: { staffId: doctorId } }),
      prisma.staffShift.findUnique({
        where: { staffId_dayOfWeek: { staffId: doctorId, dayOfWeek } },
      }),
    ])
    if (totalDoctorShifts > 0 && (!doctorShift || !doctorShift.isActive)) {
      return NextResponse.json({ slots: [] })
    }

    // Existing appointments
    const existingAppointments = await prisma.appointment.findMany({
      where: {
        hospitalId,
        doctorId,
        scheduledDate: dateObj,
        status: { notIn: ['CANCELLED', 'NO_SHOW', 'RESCHEDULED'] },
      },
      select: { scheduledTime: true, duration: true },
    })

    // Generate slots
    const slots: { time: string; available: boolean }[] = []

    const dayNames = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday']
    const dayKey = dayNames[dateObj.getDay()]
    const whRecord = workingHours as Record<string, any>
    const dayHours =
      whRecord && typeof whRecord[dayKey] === 'object' ? whRecord[dayKey] : null

    if (
      dayHours &&
      (dayHours.isOpen === false ||
        dayHours.closed === true ||
        (!dayHours.open && !dayHours.close && !dayHours.start && !dayHours.end))
    ) {
      return NextResponse.json({ slots: [] })
    }

    const whStart =
      typeof dayHours?.open === 'string'
        ? dayHours.open
        : typeof dayHours?.start === 'string'
          ? dayHours.start
          : typeof workingHours?.start === 'string'
            ? workingHours.start
            : '09:00'
    const whEnd =
      typeof dayHours?.close === 'string'
        ? dayHours.close
        : typeof dayHours?.end === 'string'
          ? dayHours.end
          : typeof workingHours?.end === 'string'
            ? workingHours.end
            : '18:00'
    const whLunchStart =
      typeof dayHours?.lunchStart === 'string'
        ? dayHours.lunchStart
        : typeof workingHours?.lunchStart === 'string'
          ? workingHours.lunchStart
          : '13:00'
    const whLunchEnd =
      typeof dayHours?.lunchEnd === 'string'
        ? dayHours.lunchEnd
        : typeof workingHours?.lunchEnd === 'string'
          ? workingHours.lunchEnd
          : '14:00'

    const startHour = parseInt(doctorShift?.startTime?.split(':')[0] || whStart.split(':')[0])
    const startMin = parseInt(doctorShift?.startTime?.split(':')[1] || whStart.split(':')[1])
    const endHour = parseInt(doctorShift?.endTime?.split(':')[0] || whEnd.split(':')[0])
    const endMin = parseInt(doctorShift?.endTime?.split(':')[1] || whEnd.split(':')[1])
    const lunchStartHour = parseInt(whLunchStart.split(':')[0])
    const lunchStartMin = parseInt(whLunchStart.split(':')[1])
    const lunchEndHour = parseInt(whLunchEnd.split(':')[0])
    const lunchEndMin = parseInt(whLunchEnd.split(':')[1])

    let h = startHour
    let m = startMin

    while (h < endHour || (h === endHour && m < endMin)) {
      const timeStr = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`

      const isLunch =
        (h > lunchStartHour || (h === lunchStartHour && m >= lunchStartMin)) &&
        (h < lunchEndHour || (h === lunchEndHour && m < lunchEndMin))

      const isBooked = existingAppointments.some((apt) => {
        const [ah, am] = apt.scheduledTime.split(':').map(Number)
        const aptStart = ah * 60 + am
        const aptEnd = aptStart + apt.duration
        const slotStart = h * 60 + m
        const slotEnd = slotStart + duration
        return slotStart < aptEnd && slotEnd > aptStart
      })

      const now = new Date()
      const isToday = dateObj.toDateString() === now.toDateString()
      const isPast =
        isToday && (h < now.getHours() || (h === now.getHours() && m <= now.getMinutes()))

      slots.push({ time: timeStr, available: !isLunch && !isBooked && !isPast })

      m += 30
      if (m >= 60) {
        h += 1
        m = 0
      }
    }

    return NextResponse.json({ available: true, date, doctorId, slots })
  } catch (err: unknown) {
    logger.error({ err }, 'Public slots error:')
    return NextResponse.json(
      { error: await translateError('Failed to fetch slots') },
      { status: 500 }
    )
  }
}
