import crypto from 'crypto'
import { prisma } from '@/lib/prisma'

export type SubscriptionPlanId = 'TRIAL' | 'STARTER' | 'GROWTH' | 'PRO'
export type BillingCycle = 'MONTHLY' | 'ANNUAL'
export type SubscriptionStatus = 'TRIALING' | 'ACTIVE' | 'PAST_DUE' | 'CANCELLED' | 'EXPIRED'

export interface PlanDefinition {
  id: Exclude<SubscriptionPlanId, 'TRIAL'>
  name: string
  monthlyInr: number
  annualInr: number // 10x monthly
  chairsLimit: number // -1 = unlimited
  smsCreditsMonthly: number
  description: string
}

export const EXTRA_CHAIR_MONTHLY_INR = 199
export const GST_RATE_PERCENT = 18
export const TRIAL_DAYS = 14

export const SUBSCRIPTION_PLANS: Record<Exclude<SubscriptionPlanId, 'TRIAL'>, PlanDefinition> = {
  STARTER: {
    id: 'STARTER',
    name: 'Starter',
    monthlyInr: 499,
    annualInr: 4990,
    chairsLimit: 1,
    smsCreditsMonthly: 50,
    description: '1 chair · Appointments, patients, dental chart, treatments, Rx, GST billing & recalls',
  },
  GROWTH: {
    id: 'GROWTH',
    name: 'Growth',
    monthlyInr: 999,
    annualInr: 9990,
    chairsLimit: 3,
    smsCreditsMonthly: 500,
    description: 'Up to 3 chairs · Everything in Starter + Lab, Inventory, Sterilization, Portal & Reports',
  },
  PRO: {
    id: 'PRO',
    name: 'Pro',
    monthlyInr: 1999,
    annualInr: 19990,
    chairsLimit: -1,
    smsCreditsMonthly: 2000,
    description: 'Unlimited chairs (fair use) · Multi-branch, advanced roles/audit, integrations & priority support',
  },
}

export interface ClinicSubscriptionState {
  plan: SubscriptionPlanId
  billingCycle: BillingCycle
  status: SubscriptionStatus
  chairsLimit: number
  smsCredits: number
  trialEndsAt: string | null
  currentPeriodEnd: string | null
  dunningGraceUntil: string | null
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
  chairsLimit: 1,
  smsCredits: 50,
  trialEndsAt: null,
  currentPeriodEnd: null,
  dunningGraceUntil: null,
  razorpaySubscriptionId: null,
  lastPaymentId: null,
  lastInvoiceNumber: null,
  lastAmountInr: null,
  processedWebhookEvents: [],
}

const SETTING_CATEGORY = 'subscription'
const SETTING_KEY = 'state'

export async function getClinicSubscription(hospitalId: string): Promise<ClinicSubscriptionState> {
  const row = await prisma.setting.findUnique({
    where: {
      hospitalId_key: {
        hospitalId,
        key: `${SETTING_CATEGORY}.${SETTING_KEY}`,
      },
    },
  })

  if (!row?.value) {
    return { ...DEFAULT_SUBSCRIPTION }
  }

  try {
    const parsed = JSON.parse(row.value) as Partial<ClinicSubscriptionState>
    return {
      ...DEFAULT_SUBSCRIPTION,
      ...parsed,
      processedWebhookEvents: Array.isArray(parsed.processedWebhookEvents)
        ? parsed.processedWebhookEvents
        : [],
    }
  } catch {
    return { ...DEFAULT_SUBSCRIPTION }
  }
}

export async function saveClinicSubscription(
  hospitalId: string,
  state: ClinicSubscriptionState
): Promise<ClinicSubscriptionState> {
  const key = `${SETTING_CATEGORY}.${SETTING_KEY}`
  await prisma.setting.upsert({
    where: { hospitalId_key: { hospitalId, key } },
    update: {
      value: JSON.stringify(state),
      category: SETTING_CATEGORY,
      type: 'json',
    },
    create: {
      hospitalId,
      key,
      value: JSON.stringify(state),
      category: SETTING_CATEGORY,
      type: 'json',
      description: 'Server-controlled clinic subscription and entitlements',
    },
  })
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

export async function applySubscriptionWebhookEvent(params: {
  hospitalId: string
  eventId: string
  event: string
  plan?: Exclude<SubscriptionPlanId, 'TRIAL'>
  billingCycle?: BillingCycle
  razorpaySubscriptionId?: string
  paymentId?: string
  amountPaise?: number
}): Promise<{ applied: boolean; duplicate: boolean; state: ClinicSubscriptionState }> {
  const current = await getClinicSubscription(params.hospitalId)

  if (current.processedWebhookEvents.includes(params.eventId)) {
    return { applied: false, duplicate: true, state: current }
  }

  const next: ClinicSubscriptionState = {
    ...current,
    processedWebhookEvents: [...current.processedWebhookEvents.slice(-49), params.eventId],
  }

  const now = new Date()

  if (params.event === 'subscription.activated' || params.event === 'subscription.charged') {
    const planId = params.plan && SUBSCRIPTION_PLANS[params.plan] ? params.plan : 'STARTER'
    const planDef = SUBSCRIPTION_PLANS[planId]
    const cycle = params.billingCycle || current.billingCycle || 'MONTHLY'
    const periodDays = cycle === 'ANNUAL' ? 365 : 30
    const periodEnd = new Date(now.getTime() + periodDays * 24 * 60 * 60 * 1000)

    next.plan = planId
    next.billingCycle = cycle
    next.status = 'ACTIVE'
    next.chairsLimit = planDef.chairsLimit
    next.smsCredits = planDef.smsCreditsMonthly
    next.currentPeriodEnd = periodEnd.toISOString()
    next.dunningGraceUntil = null
    if (params.razorpaySubscriptionId) next.razorpaySubscriptionId = params.razorpaySubscriptionId
    if (params.paymentId) next.lastPaymentId = params.paymentId
    if (params.amountPaise) next.lastAmountInr = Math.round(params.amountPaise / 100)
    next.lastInvoiceNumber =
      next.lastInvoiceNumber || `SUB-${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${params.eventId.slice(-6).toUpperCase()}`
  } else if (params.event === 'subscription.halted' || params.event === 'payment.failed') {
    // Graceful dunning: keep clinic access to patient records during 7-day grace window
    next.status = 'PAST_DUE'
    if (!next.dunningGraceUntil) {
      next.dunningGraceUntil = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000).toISOString()
    }
  } else if (params.event === 'subscription.cancelled') {
    next.status = 'CANCELLED'
  }

  await saveClinicSubscription(params.hospitalId, next)
  return { applied: true, duplicate: false, state: next }
}
