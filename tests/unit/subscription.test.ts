import { describe, it, expect, vi, beforeEach } from 'vitest'
import crypto from 'crypto'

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

import {
  applySubscriptionWebhookEvent,
  verifyRazorpayWebhookSignature,
} from '@/lib/subscription'

describe('Subscription & Webhook Safety', () => {
  beforeEach(() => {
    store.clear()
  })

  it('verifies Razorpay webhook HMAC-SHA256 signatures and fails closed when secret is missing', () => {
    const body = JSON.stringify({ event: 'subscription.activated' })
    const secret = 'test_webhook_secret'
    const validSig = crypto.createHmac('sha256', secret).update(body).digest('hex')

    expect(verifyRazorpayWebhookSignature(body, validSig, secret)).toBe(true)
    expect(verifyRazorpayWebhookSignature(body, 'bad_sig', secret)).toBe(false)
    expect(verifyRazorpayWebhookSignature(body, validSig, undefined)).toBe(false)
  })

  it('applies subscription.activated idempotently on the single unlimited-chair plan and handles payment.failed dunning', async () => {
    const first = await applySubscriptionWebhookEvent({
      hospitalId: 'hosp_1',
      eventId: 'evt_1',
      event: 'subscription.activated',
      plan: 'STARTER',
      billingCycle: 'ANNUAL',
      paymentId: 'pay_1',
      amountPaise: 499900,
    })

    expect(first.applied).toBe(true)
    expect(first.duplicate).toBe(false)
    expect(first.state.plan).toBe('STARTER')
    expect(first.state.chairsLimit).toBe(-1)
    expect(first.state.status).toBe('ACTIVE')

    const dup = await applySubscriptionWebhookEvent({
      hospitalId: 'hosp_1',
      eventId: 'evt_1',
      event: 'subscription.activated',
      plan: 'STARTER',
    })
    expect(dup.applied).toBe(false)
    expect(dup.duplicate).toBe(true)
    expect(dup.state.plan).toBe('STARTER')

    const failed = await applySubscriptionWebhookEvent({
      hospitalId: 'hosp_1',
      eventId: 'evt_2',
      event: 'payment.failed',
    })
    expect(failed.state.status).toBe('PAST_DUE')
    expect(failed.state.dunningGraceUntil).toBeTruthy()
  })
})
