import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { prisma } from '@/lib/prisma'
import { logger } from '@/lib/logger'
import { checkRateLimit, getClientIp } from '@/lib/rate-limit'
import { otpMatches } from '@/lib/patient-auth'
import { translateError } from '@/lib/i18n/api-messages'
import { DEFAULT_CLINIC_TIMEZONE, isClinicSlotInPast } from '@/lib/clinic-date'
import { normalizeIndianPhone } from '@/lib/patient-validation'
import { getDoctorName } from '@/lib/appointment-utils'

const bookSchema = z.object({
  phone: z
    .string()
    .min(10)
    .max(20)
    .regex(/^[+\d][\d\s-]{8,19}$/, 'Invalid phone number'),
  doctorId: z.string().min(1).max(64),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be YYYY-MM-DD'),
  time: z.string().regex(/^\d{2}:\d{2}$/, 'Time must be HH:MM'),
  type: z.enum(['CONSULTATION', 'PROCEDURE', 'FOLLOW_UP', 'EMERGENCY', 'CHECK_UP']).optional(),
  chiefComplaint: z.string().max(1000).optional(),
  /** Code sent to the patient's phone (see /api/patient-portal/auth/send-otp). */
  otp: z.string().regex(/^\d{6}$/, 'A 6-digit verification code is required'),
})

/**
 * POST: Public booking endpoint.
 * The patient must first prove they hold the phone number: a verified OTP for
 * that phone at this clinic is required. A phone number alone is not enough.
 */
export async function POST(req: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  try {
    const { slug } = await params

    let raw: unknown
    try {
      raw = await req.json()
    } catch {
      return NextResponse.json({ error: await translateError('Invalid JSON') }, { status: 400 })
    }

    const parsed = bookSchema.safeParse(raw)
    if (!parsed.success) {
      return NextResponse.json(
        { error: await translateError('Phone, verification code, doctor, date, and time are required'), details: parsed.error.flatten() },
        { status: 400 }
      )
    }
    const { phone: rawPhone, doctorId, date, time, type, chiefComplaint, otp } = parsed.data
    const phone = normalizeIndianPhone(rawPhone) ?? rawPhone.replace(/[\s-]/g, '')

    // Unauthenticated endpoint: throttle per IP (and per phone).
    const WINDOW = 10 * 60 * 1000
    const [byIp, byPhone] = await Promise.all([
      checkRateLimit(`public-book-ip:${getClientIp(req)}`, 20, WINDOW),
      checkRateLimit(`public-book:${slug}:${phone}`, 10, WINDOW),
    ])
    if (!byIp.allowed || !byPhone.allowed) {
      return NextResponse.json(
        { error: await translateError('Too many booking attempts. Please try again later.') },
        { status: 429 }
      )
    }

    const dateObj = new Date(`${date}T00:00:00.000Z`)
    if (Number.isNaN(dateObj.getTime())) {
      return NextResponse.json({ error: await translateError('Invalid date') }, { status: 400 })
    }

    const hospital = await prisma.hospital.findUnique({
      where: { slug },
      select: { id: true, patientPortalEnabled: true, isActive: true, timezone: true },
    })

    if (!hospital || !hospital.isActive) {
      return NextResponse.json({ error: await translateError('Clinic not found') }, { status: 404 })
    }

    if (!hospital.patientPortalEnabled) {
      return NextResponse.json(
        { error: await translateError('Online booking is not enabled') },
        { status: 403 }
      )
    }

    // Enforce past-date and past-slot checks in the clinic's own timezone (not UTC).
    if (isClinicSlotInPast(date, time, hospital.timezone || DEFAULT_CLINIC_TIMEZONE)) {
      return NextResponse.json(
        { error: await translateError('Cannot book a time slot in the past') },
        { status: 400 }
      )
    }

    // The OTP is checked against the phone and clinic it was sent to, and is
    // consumed so the same code cannot book twice.
    const otpRecord = await prisma.patientOTP.findFirst({
      where: {
        hospitalId: hospital.id,
        phone,
        verified: false,
        expiresAt: { gt: new Date() },
      },
      orderBy: { createdAt: 'desc' },
    })

    if (!otpRecord || otpRecord.attempts >= 3) {
      return NextResponse.json(
        { error: await translateError('Verification code expired. Please request a new one.') },
        { status: 400 }
      )
    }

    if (!otpMatches(otp, otpRecord.otp, hospital.id, phone)) {
      await prisma.patientOTP.update({
        where: { id: otpRecord.id },
        data: { attempts: { increment: 1 } },
      })
      return NextResponse.json(
        { error: await translateError('Invalid verification code') },
        { status: 400 }
      )
    }

    // Find patient by phone
    const patient = await prisma.patient.findFirst({
      where: { hospitalId: hospital.id, phone, isActive: true },
      select: { id: true, firstName: true, lastName: true },
    })

    if (!patient) {
      return NextResponse.json(
        {
          error: await translateError(
            'No patient account found with this phone number. Please contact the clinic.'
          ),
        },
        { status: 404 }
      )
    }

    // Verify active doctor
    const doctor = await prisma.staff.findFirst({
      where: { id: doctorId, hospitalId: hospital.id, isActive: true },
      select: { id: true, firstName: true, lastName: true },
    })

    if (!doctor) {
      return NextResponse.json({ error: await translateError('Doctor not found') }, { status: 404 })
    }

    const toMinutes = (hhmm: string) => {
      const [hh, mm] = hhmm.split(':').map(Number)
      return (hh || 0) * 60 + (mm || 0)
    }

    const txResult = await prisma
      .$transaction(
        async (tx) => {
          const reqStart = toMinutes(time)
          const reqEnd = reqStart + 30

          const dayBookings = await tx.appointment.findMany({
            where: {
              hospitalId: hospital.id,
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

          // Atomically claim the OTP so concurrent requests cannot reuse it.
          const claimedOtp = await tx.patientOTP.updateMany({
            where: { id: otpRecord.id, verified: false },
            data: { verified: true },
          })
          if (claimedOtp.count !== 1) {
            throw new Error('OTP_ALREADY_USED')
          }

          const existingAppts = await tx.appointment.findMany({
            where: { hospitalId: hospital.id },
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
              hospitalId: hospital.id,
              appointmentNo,
              patientId: patient.id,
              doctorId,
              scheduledDate: dateObj,
              scheduledTime: time,
              appointmentType: type || 'CONSULTATION',
              status: 'SCHEDULED',
              chiefComplaint: chiefComplaint || null,
            },
          })
        },
        { isolationLevel: 'Serializable' }
      )
      .catch((err: any) => {
        if (err?.message === 'SLOT_CONFLICT') return 'SLOT_CONFLICT' as const
        if (err?.message === 'OTP_ALREADY_USED') return 'OTP_ALREADY_USED' as const
        throw err
      })

    if (txResult === 'SLOT_CONFLICT') {
      return NextResponse.json(
        { error: await translateError('This time slot is already booked') },
        { status: 409 }
      )
    }
    if (txResult === 'OTP_ALREADY_USED') {
      return NextResponse.json(
        { error: await translateError('Verification code expired. Please request a new one.') },
        { status: 400 }
      )
    }

    const appointment = txResult

    return NextResponse.json(
      {
        success: true,
        appointment: {
          appointmentNo: appointment.appointmentNo,
          date: appointment.scheduledDate,
          time: appointment.scheduledTime,
          doctor: getDoctorName(doctor),
        },
      },
      { status: 201 }
    )
  } catch (err: unknown) {
    logger.error({ err }, 'Public booking error:')
    return NextResponse.json(
      { error: await translateError('Failed to book appointment') },
      { status: 500 }
    )
  }
}
