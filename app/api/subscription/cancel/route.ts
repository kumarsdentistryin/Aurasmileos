import { NextResponse } from 'next/server'
import { requireAuthAndRole } from '@/lib/api-helpers'
import { getClinicSubscription, saveClinicSubscription } from '@/lib/subscription'

export async function POST() {
  const { error, hospitalId } = await requireAuthAndRole(['ADMIN'])
  if (error || !hospitalId) {
    return error || NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const current = await getClinicSubscription(hospitalId)
  const updated = await saveClinicSubscription(hospitalId, {
    ...current,
    status: 'CANCELLED',
  })

  return NextResponse.json({
    subscription: updated,
    exportUrl: '/api/settings/backup',
  })
}
