import { NextRequest, NextResponse } from 'next/server'
import { requireAuthAndRole } from '@/lib/api-helpers'
import prisma from '@/lib/prisma'
import { clinicIdWhere } from '@/lib/tenant-queries'
import { translateError } from '@/lib/i18n/api-messages'

/** ADMIN download of one patient's clinic-scoped record (DPDP access). */
export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { error, hospitalId, user } = await requireAuthAndRole(['ADMIN'])
  if (error || !hospitalId || !user) {
    return error || NextResponse.json({ error: await translateError('Unauthorized') }, { status: 401 })
  }

  const { id } = await params
  const patient = await prisma.patient.findFirst({
    where: clinicIdWhere(id, hospitalId),
    include: {
      appointments: { take: 100, orderBy: { scheduledDate: 'desc' } },
      treatments: { take: 100, orderBy: { createdAt: 'desc' } },
      invoices: { take: 100, orderBy: { createdAt: 'desc' } },
      prescriptions: { take: 100, orderBy: { createdAt: 'desc' } },
    },
  })

  if (!patient) {
    return NextResponse.json({ error: await translateError('Patient not found') }, { status: 404 })
  }

  return NextResponse.json({ exportedAt: new Date().toISOString(), patient })
}
