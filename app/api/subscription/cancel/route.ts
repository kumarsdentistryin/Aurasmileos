import { NextResponse } from 'next/server'
import { requireAuthAndRole } from '@/lib/api-helpers'
import { getClinicSubscription, saveClinicSubscription } from '@/lib/subscription'

export async function POST() {
  const { error, hospitalId } = await requireAuthAndRole(['ADMIN'])
  if (error || !hospitalId) {
    return error || NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const current = await getClinicSubscription(hospitalId)
  const now = new Date()
  const hasPaidPeriodLeft =
    current.status === 'ACTIVE' &&
    current.currentPeriodEnd &&
    new Date(current.currentPeriodEnd) > now

  const updated = await saveClinicSubscription(hospitalId, {
    ...current,
    cancelAtPeriodEnd: Boolean(hasPaidPeriodLeft),
    cancelledAt: now.toISOString(),
    // Preserve paid access through the end of the current billing period.
    status: hasPaidPeriodLeft ? 'ACTIVE' : 'CANCELLED',
  })

  return NextResponse.json({
    subscription: updated,
    exportUrl: '/api/settings/backup',
  })
}
