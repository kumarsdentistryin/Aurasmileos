import { NextResponse } from 'next/server'
import { startOfDay, endOfDay } from 'date-fns'
import { prisma } from '@/lib/prisma'
import { requireAuthAndRole } from '@/lib/api-helpers'
import { logger } from '@/lib/logger'
import { translateError } from '@/lib/i18n/api-messages'
const DEMO_SLOTS: Array<{
  time: string
  status: 'COMPLETED' | 'IN_PROGRESS' | 'CHECKED_IN' | 'CONFIRMED'
  type: 'FOLLOW_UP' | 'PROCEDURE' | 'CONSULTATION' | 'CHECK_UP'
  chair: number
  complaint: string
}> = [
  {
    time: '09:00',
    status: 'COMPLETED',
    type: 'FOLLOW_UP',
    chair: 1,
    complaint: 'Review implant #46',
  },
  {
    time: '10:00',
    status: 'IN_PROGRESS',
    type: 'PROCEDURE',
    chair: 1,
    complaint: 'Deep caries #16 — RCT start',
  },
  {
    time: '10:30',
    status: 'CHECKED_IN',
    type: 'CONSULTATION',
    chair: 2,
    complaint: 'Upper anterior composite #21',
  },
  {
    time: '11:30',
    status: 'CONFIRMED',
    type: 'CHECK_UP',
    chair: 1,
    complaint: 'Child check-up #84',
  },
]

/**
 * Seeds a busy morning book for demos when Today is empty.
 * Uses existing patients + bookable doctors — never invents demo credentials.
 */
export async function POST() {
  const { error, hospitalId, user } = await requireAuthAndRole(['ADMIN', 'DOCTOR', 'RECEPTIONIST'])

  if (error || !hospitalId) {
    return (
      error || NextResponse.json({ error: await translateError('Unauthorized') }, { status: 401 })
    )
  }

  try {
    const now = new Date()
    const todayStart = startOfDay(now)
    const todayEnd = endOfDay(now)

    const existing = await prisma.appointment.count({
      where: {
        hospitalId,
        scheduledDate: { gte: todayStart, lte: todayEnd },
        status: { notIn: ['CANCELLED'] },
      },
    })

    if (existing > 0) {
      return NextResponse.json({
        ok: true,
        seeded: false,
        message: 'Morning already has visits',
        count: existing,
      })
    }

    const [patients, doctors] = await Promise.all([
      prisma.patient.findMany({
        where: { hospitalId, isActive: true },
        orderBy: { createdAt: 'asc' },
        take: 8,
        select: { id: true },
      }),
      prisma.staff.findMany({
        where: {
          hospitalId,
          isActive: true,
          user: {
            role: { in: ['DOCTOR', 'ADMIN'] },
            isActive: true,
          },
        },
        orderBy: { createdAt: 'asc' },
        take: 4,
        select: { id: true },
      }),
    ])

    if (patients.length === 0 || doctors.length === 0) {
      return NextResponse.json(
        {
          error: await translateError(
            'Add at least one patient and one doctor before filling the morning book'
          ),
        },
        { status: 400 }
      )
    }

    const prefix = `APT${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}`
    const last = await prisma.appointment.findFirst({
      where: { hospitalId, appointmentNo: { startsWith: prefix } },
      orderBy: { appointmentNo: 'desc' },
      select: { appointmentNo: true },
    })
    let seq = last ? parseInt(last.appointmentNo.slice(-4), 10) || 0 : 0
    const created: string[] = []

    for (let i = 0; i < DEMO_SLOTS.length; i++) {
      const slot = DEMO_SLOTS[i]
      const patient = patients[i % patients.length]
      const doctor = doctors[i % doctors.length]
      seq += 1
      const appointmentNo = `${prefix}${String(seq).padStart(4, '0')}`

      const apt = await prisma.appointment.create({
        data: {
          hospitalId,
          appointmentNo,
          patientId: patient.id,
          doctorId: doctor.id,
          scheduledDate: todayStart,
          scheduledTime: slot.time,
          duration: 30,
          chairNumber: slot.chair,
          appointmentType: slot.type,
          status: slot.status,
          chiefComplaint: slot.complaint,
          checkedInAt:
            slot.status === 'CHECKED_IN' ||
            slot.status === 'IN_PROGRESS' ||
            slot.status === 'COMPLETED'
              ? now
              : null,
          checkedOutAt: slot.status === 'COMPLETED' ? now : null,
          notes: `Demo morning seed by ${user?.email || 'desk'}`,
        },
      })
      created.push(apt.id)
    }

    return NextResponse.json({
      ok: true,
      seeded: true,
      count: created.length,
      ids: created,
    })
  } catch (err) {
    logger.error({ err }, 'demo-morning seed failed')
    const detail = err instanceof Error ? err.message : 'Failed to seed morning book'
    return NextResponse.json({ error: detail }, { status: 500 })
  }
}
