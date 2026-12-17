import { NextRequest, NextResponse } from 'next/server'
import { requireAuthAndRole } from '@/lib/api-helpers'
import prisma from '@/lib/prisma'
import { clinicIdWhere } from '@/lib/tenant-queries'
import { translateError } from '@/lib/i18n/api-messages'

/** ADMIN download of one patient's clinic-scoped record (DPDP access). */
export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { error, hospitalId, user } = await requireAuthAndRole(['ADMIN'])
  if (error || !hospitalId || !user) {
    return (
      error || NextResponse.json({ error: await translateError('Unauthorized') }, { status: 401 })
    )
  }

  const { id } = await params
  const patient = await prisma.patient.findFirst({
    where: clinicIdWhere(id, hospitalId),
    include: {
      medicalHistory: true,
      appointments: { orderBy: { scheduledDate: 'desc' } },
      treatments: { orderBy: { createdAt: 'desc' } },
      treatmentPlans: { include: { items: true }, orderBy: { createdAt: 'desc' } },
      invoices: { include: { items: true, payments: true }, orderBy: { createdAt: 'desc' } },
      prescriptions: { include: { medications: true }, orderBy: { createdAt: 'desc' } },
      documents: {
        select: {
          id: true,
          fileName: true,
          originalName: true,
          fileType: true,
          fileSize: true,
          documentType: true,
          description: true,
          createdAt: true,
        },
        orderBy: { createdAt: 'desc' },
      },
      dentalChart: true,
      labOrders: { orderBy: { createdAt: 'desc' } },
      memberships: true,
      paymentPlans: { include: { schedules: true } },
    },
  })

  if (!patient) {
    return NextResponse.json({ error: await translateError('Patient not found') }, { status: 404 })
  }

  const body = JSON.stringify(
    {
      exportedAt: new Date().toISOString(),
      counts: {
        appointments: patient.appointments.length,
        treatments: patient.treatments.length,
        treatmentPlans: patient.treatmentPlans.length,
        invoices: patient.invoices.length,
        prescriptions: patient.prescriptions.length,
        documents: patient.documents.length,
      },
      notes: [
        'Document entries are metadata only; uploaded files/X-rays are not embedded in this JSON.',
      ],
      patient,
    },
    null,
    2
  )
  return new NextResponse(body, {
    headers: {
      'Content-Type': 'application/json',
      'Content-Disposition': `attachment; filename="aurasmileos-patient-${patient.patientId}.json"`,
    },
  })
}
