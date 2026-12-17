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
    description:
      '1 chair · Appointments, patients, dental chart, treatments, Rx, GST billing & recalls',
  },
  GROWTH: {
    id: 'GROWTH',
    name: 'Growth',
    monthlyInr: 999,
    annualInr: 9990,
    chairsLimit: 3,
    smsCreditsMonthly: 500,
    description:
      'Up to 3 chairs · Everything in Starter + Lab, Inventory, Sterilization, Portal & Reports',
  },
  PRO: {
    id: 'PRO',
    name: 'Pro',
    monthlyInr: 1999,
    annualInr: 19990,
    chairsLimit: -1,
    smsCreditsMonthly: 2000,
    description:
      'Unlimited chairs (fair use) · Multi-branch, advanced roles/audit, integrations & priority support',
  },
}
