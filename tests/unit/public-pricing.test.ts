import { describe, it, expect } from 'vitest'
import fs from 'fs'
import path from 'path'
import {
  SUBSCRIPTION_PLANS,
  EXTRA_CHAIR_MONTHLY_INR,
  GST_RATE_PERCENT,
  TRIAL_DAYS,
} from '@/lib/subscription-plans'

describe('Public Legal Pages & Single-Source Pricing', () => {
  it('exposes all 6 legal/info routes in proxy.ts publicRoutes', () => {
    const proxySrc = fs.readFileSync(path.join(process.cwd(), 'proxy.ts'), 'utf8')
    for (const route of ['/terms', '/privacy', '/refund-policy', '/contact', '/about', '/faq']) {
      expect(proxySrc).toContain(`'${route}'`)
    }
  })

  it('matches exact Starter/Growth/Pro pricing and annual 10x formula', () => {
    expect(SUBSCRIPTION_PLANS.STARTER.monthlyInr).toBe(499)
    expect(SUBSCRIPTION_PLANS.STARTER.annualInr).toBe(4990)
    expect(SUBSCRIPTION_PLANS.STARTER.chairsLimit).toBe(1)
    expect(SUBSCRIPTION_PLANS.STARTER.smsCreditsMonthly).toBe(50)

    expect(SUBSCRIPTION_PLANS.GROWTH.monthlyInr).toBe(999)
    expect(SUBSCRIPTION_PLANS.GROWTH.annualInr).toBe(9990)
    expect(SUBSCRIPTION_PLANS.GROWTH.chairsLimit).toBe(3)

    expect(SUBSCRIPTION_PLANS.PRO.monthlyInr).toBe(1999)
    expect(SUBSCRIPTION_PLANS.PRO.annualInr).toBe(19990)
    expect(SUBSCRIPTION_PLANS.PRO.chairsLimit).toBe(-1)

    expect(EXTRA_CHAIR_MONTHLY_INR).toBe(199)
    expect(GST_RATE_PERCENT).toBe(18)
    expect(TRIAL_DAYS).toBe(14)
  })
})

describe('Pricing copy consistency', () => {
  it('does not hardcode the old annual price or legacy plan name in key screens', () => {
    for (const file of ['app/page.tsx', 'app/(dashboard)/settings/billing/page.tsx']) {
      const source = fs.readFileSync(path.join(process.cwd(), file), 'utf8')
      expect(source).not.toContain('4,999')
      expect(source).not.toContain('SELF_HOSTED')
    }
  })
})
