/**
 * Canonical AuraSmileOS subscription pricing.
 *
 * This module is deliberately dependency-free so public pages, client
 * components and tests can import pricing without pulling Prisma or any
 * server-only code into their bundle. Server subscription state lives in
 * lib/subscription.ts and re-exports these definitions.
 */

export type SubscriptionPlanId = 'TRIAL' | 'STARTER' | 'GROWTH' | 'PRO'
export type BillingCycle = 'MONTHLY' | 'ANNUAL'
export type SubscriptionStatus = 'TRIALING' | 'ACTIVE' | 'PAST_DUE' | 'CANCELLED' | 'EXPIRED'

export interface PlanDefinition {
  id: 'STARTER'
  name: string
  monthlyInr: number
  annualInr: number
  chairsLimit: number // -1 = unlimited (no extra per-chair fee)
  smsCreditsMonthly: number
  description: string
}

export const EXTRA_CHAIR_MONTHLY_INR = 0
export const GST_RATE_PERCENT = 0
export const TRIAL_DAYS = 14

export const SUBSCRIPTION_PLANS: Record<'STARTER', PlanDefinition> = {
  STARTER: {
    id: 'STARTER',
    name: 'AuraSmile OS',
    monthlyInr: 499,
    annualInr: 4999,
    chairsLimit: -1,
    smsCreditsMonthly: 50,
    description:
      'Unlimited chairs (no extra per-chair fee) · Appointments, queue, patients, FDI chart, treatments, Rx, lab, inventory, sterilization, billing & click-to-WhatsApp recalls',
  },
}
