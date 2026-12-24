import crypto from 'crypto'
import { prisma } from '@/lib/prisma'
import { cached, forget } from '@/lib/ttl-cache'

import { effectiveSubscriptionStatus } from '@/lib/subscription-access'

import {
  SUBSCRIPTION_PLANS,
  type BillingCycle,
  type SubscriptionPlanId,
  type SubscriptionStatus,
} from '@/lib/subscription-plans'

export {
  EXTRA_CHAIR_MONTHLY_INR,
  GST_RATE_PERCENT,
  SUBSCRIPTION_PLANS,
  TRIAL_DAYS,
  type BillingCycle,
  type PlanDefinition,
  type SubscriptionPlanId,
  type SubscriptionStatus,
} from '@/lib/subscription-plans'

export interface ClinicSubscriptionState {
  plan: SubscriptionPlanId
  billingCycle: BillingCycle
  status: SubscriptionStatus
  chairsLimit: number
  smsCredits: number
  trialEndsAt: string | null
  currentPeriodEnd: string | null
  dunningGraceUntil: string | null
  cancelAtPeriodEnd?: boolean
  cancelledAt?: string | null
  razorpaySubscriptionId: string | null
  lastPaymentId: string | null
  lastInvoiceNumber: string | null
  lastAmountInr: number | null
  processedWebhookEvents: string[]
}

const DEFAULT_SUBSCRIPTION: ClinicSubscriptionState = {
  plan: 'TRIAL',
  billingCycle: 'MONTHLY',
  status: 'TRIALING',
  chairsLimit: -1,
  smsCredits: 50,
  trialEndsAt: null,
  currentPeriodEnd: null,
  dunningGraceUntil: null,
  cancelAtPeriodEnd: false,
  cancelledAt: null,
  razorpaySubscriptionId: null,
  lastPaymentId: null,
  lastInvoiceNumber: null,
  lastAmountInr: null,
  processedWebhookEvents: [],
}

export const SUBSCRIPTION_SETTING_CATEGORY = 'subscription'
export const SUBSCRIPTION_SETTING_KEY = `${SUBSCRIPTION_SETTING_CATEGORY}.state`

export const subscriptionCacheKey = (hospitalId: string) => `sub:${hospitalId}`

export async function getClinicSubscription(hospitalId: string): Promise<ClinicSubscriptionState> {
  return cached(subscriptionCacheKey(hospitalId), 60_000, async () => {
    const row = await prisma.setting.findUnique({
      where: {
        hospitalId_key: {
          hospitalId,
          key: SUBSCRIPTION_SETTING_KEY,
        },
      },
    })

    if (!row?.value) {
      return { ...DEFAULT_SUBSCRIPTION }
    }

    try {
      const parsed = JSON.parse(row.value) as Partial<ClinicSubscriptionState>
      const merged = {
        ...DEFAULT_SUBSCRIPTION,
        ...parsed,
        processedWebhookEvents: Array.isArray(parsed.processedWebhookEvents)
          ? parsed.processedWebhookEvents
          : [],
      }
      return { ...merged, status: effectiveSubscriptionStatus(merged) }
    } catch {
      return { ...DEFAULT_SUBSCRIPTION }
    }
  })
}

export async function saveClinicSubscription(
  hospitalId: string,
  state: ClinicSubscriptionState
): Promise<ClinicSubscriptionState> {
  await prisma.setting.upsert({
    where: { hospitalId_key: { hospitalId, key: SUBSCRIPTION_SETTING_KEY } },
    update: {
      value: JSON.stringify(state),
      category: SUBSCRIPTION_SETTING_CATEGORY,
      type: 'json',
    },
    create: {
      hospitalId,
      key: SUBSCRIPTION_SETTING_KEY,
      value: JSON.stringify(state),
      category: SUBSCRIPTION_SETTING_CATEGORY,
      type: 'json',
      description: 'Server-controlled clinic subscription and entitlements',
    },
  })
  forget(subscriptionCacheKey(hospitalId))
  return state
}

export function verifyRazorpayWebhookSignature(
  rawBody: string,
  signature: string | null,
  secret: string | undefined
): boolean {
  if (!secret || !signature) return false
  const expected = crypto.createHmac('sha256', secret).update(rawBody).digest('hex')
  const sigBuf = Buffer.from(signature, 'utf8')
  const expBuf = Buffer.from(expected, 'utf8')
  if (sigBuf.length !== expBuf.length) return false
  return crypto.timingSafeEqual(sigBuf, expBuf)
}

function subscriptionInvoiceNo(now: Date, eventId: string): string {
  // CGST Rule 46 limits invoice serial numbers to 16 chars (e.g. AS2627-A1B2C3D4).
  const fyStart = now.getMonth() >= 3 ? now.getFullYear() : now.getFullYear() - 1
  const fy = `${String(fyStart).slice(-2)}${String(fyStart + 1).slice(-2)}`
  const hash = crypto.createHash('sha256').update(eventId).digest('hex').slice(0, 8).toUpperCase()
  return `AS${fy}-${hash}`
}

export async function applySubscriptionWebhookEvent(params: {
  hospitalId: string
  eventId: string
  event: string
  plan?: Exclude<SubscriptionPlanId, 'TRIAL'>
  billingCycle?: BillingCycle
  razorpaySubscriptionId?: string
  paymentId?: string
  amountPaise?: number
  currency?: string
}): Promise<{ applied: boolean; duplicate: boolean; rejected?: string; state: ClinicSubscriptionState }> {
  const current = await getClinicSubscription(params.hospitalId)

  if (current.processedWebhookEvents.includes(params.eventId)) {
    return { applied: false, duplicate: true, state: current }
  }

  const next: ClinicSubscriptionState = {
    ...current,
    processedWebhookEvents: [...current.processedWebhookEvents.slice(-499), params.eventId],
  }

  const now = new Date()

  if (
    params.event === 'subscription.activated' ||
    params.event === 'subscription.charged' ||
    params.event === 'order.paid' ||
    params.event === 'payment.captured'
  ) {
    if (params.currency && params.currency !== 'INR') {
      return { applied: false, duplicate: false, rejected: 'Invalid currency', state: current }
    }
    // Single flat plan: map any legacy plan identifier onto STARTER.
    const planId: 'STARTER' = 'STARTER'
    const planDef = SUBSCRIPTION_PLANS[planId]
    const cycle = params.billingCycle || current.billingCycle || 'MONTHLY'
    const baseInr = cycle === 'ANNUAL' ? planDef.annualInr : planDef.monthlyInr
    if (params.amountPaise !== undefined && params.amountPaise < baseInr * 100) {
      return { applied: false, duplicate: false, rejected: 'Amount below plan price', state: current }
    }
    const periodDays = cycle === 'ANNUAL' ? 365 : 30
    const periodEnd = new Date(now.getTime() + periodDays * 24 * 60 * 60 * 1000)

    next.plan = planId
    next.billingCycle = cycle
    next.status = 'ACTIVE'
    next.chairsLimit = planDef.chairsLimit
    next.smsCredits = planDef.smsCreditsMonthly
    next.currentPeriodEnd = periodEnd.toISOString()
    next.dunningGraceUntil = null
    next.cancelAtPeriodEnd = false
    next.cancelledAt = null
    if (params.razorpaySubscriptionId) next.razorpaySubscriptionId = params.razorpaySubscriptionId
    if (params.paymentId) next.lastPaymentId = params.paymentId
    if (params.amountPaise) next.lastAmountInr = Math.round(params.amountPaise / 100)
    next.lastInvoiceNumber = subscriptionInvoiceNo(now, params.eventId)
  } else if (params.event === 'subscription.halted' || params.event === 'payment.failed') {
    // Graceful dunning: keep clinic access to patient records during 7-day grace window
    next.status = 'PAST_DUE'
    if (!next.dunningGraceUntil) {
      next.dunningGraceUntil = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000).toISOString()
    }
  } else if (params.event === 'subscription.cancelled') {
    next.status = 'CANCELLED'
    next.cancelledAt = now.toISOString()
  }

  await saveClinicSubscription(params.hospitalId, next)
  return { applied: true, duplicate: false, state: next }
}
