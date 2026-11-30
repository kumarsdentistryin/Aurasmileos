import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { requirePatientAuth } from '@/lib/patient-auth'
import { deleteRoom, getRoomToken, getVideoProvider } from '@/lib/services/video.service'
import { translateError } from '@/lib/i18n/api-messages'

/**
 * GET /api/patient-portal/video/[id]
 * Get video consultation details and join token for a patient.
 */
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { error, patient } = await requirePatientAuth(req)
  if (error) return error

  const { id } = await params

  const consultation = await prisma.videoConsultation.findFirst({
    where: {
      id,
      patientId: patient!.id,
      hospitalId: patient!.hospitalId,
    },
    include: {
      doctor: { select: { firstName: true, lastName: true, specialization: true } },
      appointment: {
        select: {
          appointmentNo: true,
          scheduledDate: true,
          scheduledTime: true,
          chiefComplaint: true,
        },
      },
    },
  })

  if (!consultation) {
    return NextResponse.json(
      { error: await translateError('Consultation not found') },
      { status: 404 }
    )
  }

  const provider = getVideoProvider()
  const participantName = `${patient!.firstName} ${patient!.lastName}`

  let token: string | null = null
  if (provider === 'daily') {
    token = await getRoomToken(consultation.roomName, participantName, false)
  }

  return NextResponse.json({
    consultation,
    token,
    roomUrl: consultation.roomUrl,
    roomName: consultation.roomName,
    provider,
    participantName,
  })
}

/**
 * POST /api/patient-portal/video/[id]
 * Patient confirms consultation is complete. Ticket closes as COMPLETED only once
 * both doctor and patient have confirmed.
 */
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { error, patient } = await requirePatientAuth(req)
  if (error) return error

  const { id } = await params
  const consultation = await prisma.videoConsultation.findFirst({
    where: {
      id,
      patientId: patient!.id,
      hospitalId: patient!.hospitalId,
    },
  })

  if (!consultation) {
    return NextResponse.json(
      { error: await translateError('Consultation not found') },
      { status: 404 }
    )
  }

  if (consultation.status !== 'IN_PROGRESS') {
    return NextResponse.json(
      { error: await translateError('Consultation is not currently in progress') },
      { status: 400 }
    )
  }

  const now = new Date()
  const data: Record<string, unknown> = {
    patientConfirmedAt: consultation.patientConfirmedAt || now,
  }

  if (consultation.doctorConfirmedAt) {
    const startedAt = consultation.startedAt || now
    const duration = Math.max(1, Math.round((now.getTime() - startedAt.getTime()) / 60000))
    data.status = 'COMPLETED'
    data.endedAt = now
    data.duration = duration

    if (consultation.appointmentId) {
      await prisma.appointment.update({
        where: { id: consultation.appointmentId },
        data: { status: 'COMPLETED', checkedOutAt: now },
      })
    }

    await deleteRoom(consultation.roomName)
  }

  const updated = await prisma.videoConsultation.update({
    where: { id },
    data,
  })

  return NextResponse.json({
    consultation: updated,
    completed: updated.status === 'COMPLETED',
  })
}
