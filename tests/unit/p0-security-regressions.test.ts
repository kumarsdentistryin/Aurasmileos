import { describe, expect, it, vi, beforeEach } from 'vitest'
import { rolesForPath } from '@/lib/roles'
import { effectiveSubscriptionStatus, subscriptionAccess } from '@/lib/subscription-access'

const store = new Map<string, string>()
vi.mock('@/lib/prisma', () => ({
  prisma: {
    setting: {
      findUnique: vi.fn(async ({ where }: any) => {
        const key = `${where.hospitalId_key.hospitalId}:${where.hospitalId_key.key}`
        const value = store.get(key)
        return value ? { value } : null
      }),
      upsert: vi.fn(async ({ where, create, update }: any) => {
        const key = `${where.hospitalId_key.hospitalId}:${where.hospitalId_key.key}`
        const val = store.has(key) ? update.value : create.value
        store.set(key, val)
        return { value: val }
      }),
    },
  },
}))

import { applySubscriptionWebhookEvent, SUBSCRIPTION_SETTING_KEY } from '@/lib/subscription'

describe('P0 Security & Billing Regressions', () => {
  beforeEach(() => {
    store.clear()
  })

  it('uses longest-prefix role gating matching nav items', () => {
    expect(rolesForPath('/treatments')).toContain('NURSE')
    expect(rolesForPath('/treatments')).toContain('DENTAL_ASSISTANT')
    expect(rolesForPath('/treatments')).toContain('HYGIENIST')
    expect(rolesForPath('/lab')).toContain('DENTAL_ASSISTANT')
    expect(rolesForPath('/reports/audit-log')).toEqual(['ADMIN'])
    expect(rolesForPath('/reports')).toContain('DOCTOR')
    expect(rolesForPath('/prescriptions')).toEqual(['ADMIN', 'DOCTOR'])
    expect(rolesForPath('/devices')).toEqual(['ADMIN'])
  })

  it('keeps paid access until period end when cancelAtPeriodEnd is set', () => {
    const activeCancel = {
      status: 'ACTIVE' as const,
      trialEndsAt: null,
      currentPeriodEnd: '2027-01-15T00:00:00.000Z',
      dunningGraceUntil: null,
      cancelAtPeriodEnd: true,
    }
    expect(effectiveSubscriptionStatus(activeCancel, new Date('2026-12-23T00:00:00.000Z'))).toBe(
      'ACTIVE'
    )
    expect(subscriptionAccess(activeCancel, new Date('2026-12-23T00:00:00.000Z')).canWrite).toBe(
      true
    )
    expect(effectiveSubscriptionStatus(activeCancel, new Date('2027-01-20T00:00:00.000Z'))).toBe(
      'CANCELLED'
    )
    expect(subscriptionAccess(activeCancel, new Date('2027-01-20T00:00:00.000Z')).readOnly).toBe(
      true
    )
  })

  it('accepts order.paid, rejects underpayment/wrong currency, and produces unique <=16-char invoice numbers', async () => {
    expect(SUBSCRIPTION_SETTING_KEY).toBe('subscription.state')

    const badCurrency = await applySubscriptionWebhookEvent({
      hospitalId: 'h1',
      eventId: 'evt_usd',
      event: 'order.paid',
      plan: 'STARTER',
      billingCycle: 'MONTHLY',
      amountPaise: 49900,
      currency: 'USD',
    })
    expect(badCurrency.applied).toBe(false)
    expect(badCurrency.rejected).toBe('Invalid currency')

    const underpaid = await applySubscriptionWebhookEvent({
      hospitalId: 'h1',
      eventId: 'evt_low',
      event: 'order.paid',
      plan: 'STARTER',
      billingCycle: 'MONTHLY',
      amountPaise: 100,
      currency: 'INR',
    })
    expect(underpaid.applied).toBe(false)
    expect(underpaid.rejected).toBe('Amount below plan price')

    const first = await applySubscriptionWebhookEvent({
      hospitalId: 'h1',
      eventId: 'evt_ok_1',
      event: 'order.paid',
      plan: 'STARTER',
      billingCycle: 'MONTHLY',
      paymentId: 'pay_1',
      amountPaise: 49900,
      currency: 'INR',
    })
    const second = await applySubscriptionWebhookEvent({
      hospitalId: 'h1',
      eventId: 'evt_ok_2',
      event: 'order.paid',
      plan: 'STARTER',
      billingCycle: 'ANNUAL',
      paymentId: 'pay_2',
      amountPaise: 499900,
      currency: 'INR',
    })
    expect(first.applied).toBe(true)
    expect(second.applied).toBe(true)
    expect(first.state.lastInvoiceNumber).toBeTruthy()
    expect(first.state.lastInvoiceNumber!.length).toBeLessThanOrEqual(16)
    expect(second.state.lastInvoiceNumber).not.toBe(first.state.lastInvoiceNumber)
  })
})
