import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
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
  const orderEntity = payload?.payload?.order?.entity
  const notes = subEntity?.notes || orderEntity?.notes || paymentEntity?.notes || {}

  const hospitalId: string | undefined = notes.hospitalId
  if (!hospitalId) {
    return NextResponse.json({ error: 'Missing hospitalId in webhook notes' }, { status: 400 })
  }

  const hospitalExists = await prisma.hospital.findUnique({
    where: { id: hospitalId },
    select: { id: true },
  })
  if (!hospitalExists) {
    return NextResponse.json({ error: 'Unknown clinic' }, { status: 404 })
  }

  const entityId = paymentEntity?.id || orderEntity?.id || subEntity?.id
  const eventId: string | null =
    req.headers.get('x-razorpay-event-id') || (entityId ? `${event}:${entityId}` : null)
  if (!eventId) {
    return NextResponse.json({ error: 'Missing event identifier' }, { status: 400 })
  }

  const result = await applySubscriptionWebhookEvent({
    hospitalId,
    eventId,
    event,
    plan: notes.plan as Exclude<SubscriptionPlanId, 'TRIAL'> | undefined,
    billingCycle: notes.billingCycle as BillingCycle | undefined,
    razorpaySubscriptionId: subEntity?.id,
    paymentId: paymentEntity?.id,
    amountPaise: paymentEntity?.amount ?? orderEntity?.amount_paid ?? orderEntity?.amount,
    currency: paymentEntity?.currency ?? orderEntity?.currency,
  })

  if (result.rejected) {
    return NextResponse.json({ error: result.rejected }, { status: 400 })
  }

  return NextResponse.json({
    ok: true,
    duplicate: result.duplicate,
    status: result.state.status,
    plan: result.state.plan,
  })
}
