import { NextRequest, NextResponse } from 'next/server'
import {
  applySubscriptionWebhookEvent,
  verifyRazorpayWebhookSignature,
  type BillingCycle,
  type SubscriptionPlanId,
} from '@/lib/subscription'

export async function POST(req: NextRequest) {
  const rawBody = await req.text()
  const signature = req.headers.get('x-razorpay-signature')
  const secret = process.env.RAZORPAY_WEBHOOK_SECRET

  if (!verifyRazorpayWebhookSignature(rawBody, signature, secret)) {
    return NextResponse.json({ error: 'Invalid webhook signature' }, { status: 401 })
  }

  let payload: any
  try {
    payload = JSON.parse(rawBody)
  } catch {
    return NextResponse.json({ error: 'Invalid JSON payload' }, { status: 400 })
  }

  const event: string = payload?.event || ''
  const subEntity = payload?.payload?.subscription?.entity
  const paymentEntity = payload?.payload?.payment?.entity
  const notes = subEntity?.notes || paymentEntity?.notes || {}

  const hospitalId: string | undefined = notes.hospitalId
  if (!hospitalId) {
    return NextResponse.json({ error: 'Missing hospitalId in webhook notes' }, { status: 400 })
  }

  const eventId: string =
    req.headers.get('x-razorpay-event-id') ||
    `${event}:${paymentEntity?.id || subEntity?.id || 'unknown'}`

  const result = await applySubscriptionWebhookEvent({
    hospitalId,
    eventId,
    event,
    plan: notes.plan as Exclude<SubscriptionPlanId, 'TRIAL'> | undefined,
    billingCycle: notes.billingCycle as BillingCycle | undefined,
    razorpaySubscriptionId: subEntity?.id,
    paymentId: paymentEntity?.id,
    amountPaise: paymentEntity?.amount,
  })

  return NextResponse.json({
    ok: true,
    duplicate: result.duplicate,
    status: result.state.status,
    plan: result.state.plan,
  })
}
