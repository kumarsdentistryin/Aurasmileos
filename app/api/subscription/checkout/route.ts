import { NextRequest, NextResponse } from 'next/server'
import { requireAuthAndRole } from '@/lib/api-helpers'
import {
  GST_RATE_PERCENT,
  SUBSCRIPTION_PLANS,
  type BillingCycle,
  type SubscriptionPlanId,
} from '@/lib/subscription'

export async function POST(req: NextRequest) {
  const { error, hospitalId } = await requireAuthAndRole(['ADMIN'])
  if (error || !hospitalId) {
    return error || NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  let body: { plan?: SubscriptionPlanId; billingCycle?: BillingCycle }
  try {
    body = await req.json()
  } catch {
    return NextResponse.json({ error: 'Invalid request body' }, { status: 400 })
  }

  const planId = body.plan
  const billingCycle: BillingCycle = body.billingCycle === 'ANNUAL' ? 'ANNUAL' : 'MONTHLY'

  if (!planId || planId === 'TRIAL' || !(planId in SUBSCRIPTION_PLANS)) {
    return NextResponse.json({ error: 'Invalid subscription plan' }, { status: 400 })
  }

  const keyId = process.env.RAZORPAY_KEY_ID
  const keySecret = process.env.RAZORPAY_KEY_SECRET
  if (!keyId || !keySecret) {
    console.error('[Subscription Checkout] Payment gateway credentials are not configured')
    return NextResponse.json(
      { error: 'Something went wrong, please try again' },
      { status: 503 }
    )
  }

  const plan = SUBSCRIPTION_PLANS[planId as 'STARTER']
  const baseInr = billingCycle === 'ANNUAL' ? plan.annualInr : plan.monthlyInr
  // Owner is not currently GST-registered; GST_RATE_PERCENT is 0 until registered.
  const gstInr = Math.round((baseInr * GST_RATE_PERCENT) / 100)
  const totalInr = baseInr + gstInr

  // Create a Razorpay order/subscription intent in test/live mode
  try {
    const auth = Buffer.from(`${keyId}:${keySecret}`).toString('base64')
    const res = await fetch('https://api.razorpay.com/v1/orders', {
      method: 'POST',
      headers: {
        Authorization: `Basic ${auth}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        amount: totalInr * 100,
        currency: 'INR',
        receipt: `sub_${hospitalId.slice(0, 8)}_${Date.now()}`,
        notes: {
          hospitalId,
          plan: planId,
          billingCycle,
        },
      }),
    })

    if (!res.ok) {
      const errText = await res.text()
      console.error('[Subscription Checkout] Razorpay error:', errText)
      return NextResponse.json(
        { error: 'Something went wrong, please try again' },
        { status: 502 }
      )
    }

    const order = await res.json()
    return NextResponse.json({
      orderId: order.id,
      amountPaise: order.amount,
      currency: order.currency,
      keyId,
      plan: planId,
      billingCycle,
      baseInr,
      gstInr,
      totalInr,
    })
  } catch (err) {
    console.error('[Subscription Checkout] Request failed:', err)
    return NextResponse.json(
      { error: 'Something went wrong, please try again' },
      { status: 502 }
    )
  }
}
