import { NextResponse } from 'next/server'
import { requireAuthAndRole } from '@/lib/api-helpers'
import { getClinicSubscription, saveClinicSubscription } from '@/lib/subscription'

export async function POST() {
  const { error, hospitalId } = await requireAuthAndRole(['ADMIN'])
  if (error || !hospitalId) {
    return error || NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const current = await getClinicSubscription(hospitalId)
  if (current.trialEndsAt || current.status === 'ACTIVE') {
    return NextResponse.json(
      { error: 'Trial has already been used or an active subscription exists' },
      { status: 400 }
    )
  }

  const trialEndsAt = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString()
  const updated = await saveClinicSubscription(hospitalId, {
    ...current,
    plan: 'TRIAL',
    status: 'TRIALING',
    chairsLimit: 3,
    smsCredits: 100,
    trialEndsAt,
  })

  return NextResponse.json({ subscription: updated })
}
