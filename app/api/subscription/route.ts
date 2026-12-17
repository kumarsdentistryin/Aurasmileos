import { NextResponse } from 'next/server'
import { requireAuthAndRole } from '@/lib/api-helpers'
import { getClinicSubscription, SUBSCRIPTION_PLANS } from '@/lib/subscription'

export async function GET() {
  const { error, hospitalId } = await requireAuthAndRole()
  if (error || !hospitalId) {
    return error || NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const subscription = await getClinicSubscription(hospitalId)
  return NextResponse.json({
    subscription: {
      plan: subscription.plan,
      billingCycle: subscription.billingCycle,
      status: subscription.status,
      chairsLimit: subscription.chairsLimit,
      smsCredits: subscription.smsCredits,
      trialEndsAt: subscription.trialEndsAt,
      currentPeriodEnd: subscription.currentPeriodEnd,
      dunningGraceUntil: subscription.dunningGraceUntil,
      razorpaySubscriptionId: subscription.razorpaySubscriptionId,
      lastInvoiceNumber: subscription.lastInvoiceNumber,
      lastAmountInr: subscription.lastAmountInr,
    },
    plans: Object.values(SUBSCRIPTION_PLANS),
  })
}
