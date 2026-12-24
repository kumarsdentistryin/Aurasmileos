import { NextRequest, NextResponse } from 'next/server'
import { requireAuthAndRole } from '@/lib/api-helpers'
import prisma from '@/lib/prisma'
import { Prisma } from '@/lib/generated/prisma/client'
import { clinicIdWhere } from '@/lib/tenant-queries'
import { translateError } from '@/lib/i18n/api-messages'

/**
 * ADMIN anonymize. Clears identity fields and keeps the row so invoices
 * still point at a patient. The Prisma audit wrapper records the write.
 */
export async function POST(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { error, hospitalId, user } = await requireAuthAndRole(['ADMIN'])
  if (error || !hospitalId || !user) {
    return error || NextResponse.json({ error: await translateError('Unauthorized') }, { status: 401 })
  }

  const { id } = await params
  const existing = await prisma.patient.findFirst({
    where: clinicIdWhere(id, hospitalId),
    select: { id: true },
  })
  if (!existing) {
    return NextResponse.json({ error: await translateError('Patient not found') }, { status: 404 })
  }

  const patient = await prisma.patient.update({
    where: { id: existing.id },
    data: {
      firstName: 'Erased',
      lastName: 'Patient',
      phone: `erased-${existing.id.slice(0, 12)}`,
      alternatePhone: null,
      email: null,
      address: null,
      city: null,
      state: null,
      pincode: null,
      aadharNumber: null,
      occupation: null,
      referredBy: null,
      emergencyContactName: null,
      emergencyContactPhone: null,
      emergencyContactRelation: null,
      dateOfBirth: null,
      age: null,
      aiSummary: Prisma.DbNull,
      aiSummaryAt: null,
      isActive: false,
    },
  })

  return NextResponse.json({ success: true, patientId: patient.patientId })
}
