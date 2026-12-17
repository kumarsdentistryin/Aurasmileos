import { describe, expect, it } from 'vitest'
import { subscriptionAccess } from '@/lib/subscription-access'

const base = { currentPeriodEnd: null, dunningGraceUntil: null }
describe('subscription access', () => {
  it('expires trial after 14-day end date and becomes read-only', () => {
    const access = subscriptionAccess(
      { ...base, status: 'TRIALING', trialEndsAt: '2026-12-01T00:00:00.000Z' },
      new Date('2026-12-17T00:00:00.000Z')
    )
    expect(access.status).toBe('EXPIRED')
    expect(access.canWrite).toBe(false)
    expect(access.readOnly).toBe(true)
  })
  it('keeps active trial writable', () => {
    expect(
      subscriptionAccess(
        { ...base, status: 'TRIALING', trialEndsAt: '2026-12-31T00:00:00.000Z' },
        new Date('2026-12-17T00:00:00.000Z')
      ).canWrite
    ).toBe(true)
  })
})
