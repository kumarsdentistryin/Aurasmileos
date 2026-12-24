import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { requireAuthAndRole } from '@/lib/api-helpers'
import { logger } from '@/lib/logger'
import { translateError } from '@/lib/i18n/api-messages'
import { dateColumnRange, toDateColumn } from '@/lib/date-column'
const DEMO_SLOTS: Array<{
  time: string
  status: 'COMPLETED' | 'IN_PROGRESS' | 'CHECKED_IN' | 'CONFIRMED'
  type: 'FOLLOW_UP' | 'PROCEDURE' | 'CONSULTATION' | 'CHECK_UP'
  chair: number
  complaint: string
  patient: {
    patientId: string
    firstName: string
    lastName: string
    phone: string
    gender: 'MALE' | 'FEMALE'
    age: number
  }
}> = [
  {
    time: '09:00',
    status: 'COMPLETED',
    type: 'FOLLOW_UP',
    chair: 1,
    complaint: 'Review implant #46',
    patient: {
      patientId: 'PAT-DEMO-0001',
      firstName: 'Meera',
      lastName: 'Iyer',
      phone: '9876501001',
      gender: 'FEMALE',
      age: 42,
    },
  },
  {
    time: '10:00',
    status: 'IN_PROGRESS',
    type: 'PROCEDURE',
    chair: 1,
    complaint: 'Deep caries #16 — RCT start',
    patient: {
      patientId: 'PAT-DEMO-0002',
      firstName: 'Arjun',
      lastName: 'Nair',
      phone: '9876501002',
      gender: 'MALE',
      age: 34,
    },
  },
  {
    time: '10:30',
    status: 'CHECKED_IN',
    type: 'CONSULTATION',
    chair: 2,
    complaint: 'Upper anterior composite #21',
    patient: {
      patientId: 'PAT-DEMO-0003',
      firstName: 'Kavya',
      lastName: 'Reddy',
      phone: '9876501003',
      gender: 'FEMALE',
      age: 29,
    },
  },
  {
    time: '11:30',
    status: 'CONFIRMED',
    type: 'CHECK_UP',
    chair: 1,
    complaint: 'Child check-up #84',
    patient: {
      patientId: 'PAT-DEMO-0004',
      firstName: 'Rohan',
      lastName: 'Pillai',
      phone: '9876501004',
      gender: 'MALE',
      age: 8,
    },
  },
]

/**
 * Seeds a busy morning book for demos when Today is empty.
 * Upserts named demo patients so the floor never collapses to one repeated name.
 */
export async function POST() {
  if (process.env.NODE_ENV === 'production' && process.env.ENABLE_DEMO_SEED !== 'true') {
    return NextResponse.json(
      { error: await translateError('Sample data seeding is disabled in production') },
      { status: 403 }
    )
  }

  const { error, hospitalId, user } = await requireAuthAndRole(['ADMIN', 'DOCTOR', 'RECEPTIONIST'])

  if (error || !hospitalId) {
    return (
      error || NextResponse.json({ error: await translateError('Unauthorized') }, { status: 401 })
    )
  }

  try {
    const now = new Date()
    const { start: todayStart, end: todayEnd } = dateColumnRange(now)
    const scheduledDate = toDateColumn(now)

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
        message: 'Today already has visits',
        count: existing,
      })
    }

    const doctors = await prisma.staff.findMany({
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
    })

    if (doctors.length === 0) {
      return NextResponse.json(
        {
          error: await translateError(
            'Add at least one doctor before loading sample patients'
          ),
        },
        { status: 400 }
      )
    }

    const patients = []
    for (const slot of DEMO_SLOTS) {
      const p = slot.patient
      patients.push(
        await prisma.patient.upsert({
          where: {
            hospitalId_patientId: { hospitalId, patientId: p.patientId },
          },
          update: {
            firstName: p.firstName,
            lastName: p.lastName,
            phone: p.phone,
            isActive: true,
          },
          create: {
            hospitalId,
            patientId: p.patientId,
            firstName: p.firstName,
            lastName: p.lastName,
            phone: p.phone,
            gender: p.gender,
            age: p.age,
            city: 'Chennai',
            state: 'Tamil Nadu',
          },
          select: { id: true },
        })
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
      const patient = patients[i]
      const doctor = doctors[i % doctors.length]
      seq += 1
      const appointmentNo = `${prefix}${String(seq).padStart(4, '0')}`

      const apt = await prisma.appointment.create({
        data: {
          hospitalId,
          appointmentNo,
          patientId: patient.id,
          doctorId: doctor.id,
          scheduledDate,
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
    const detail = err instanceof Error ? err.message : 'Failed to load sample patients'
    return NextResponse.json({ error: detail }, { status: 500 })
  }
}
