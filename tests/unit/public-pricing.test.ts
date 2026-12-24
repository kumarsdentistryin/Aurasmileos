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

  it('matches single flat ₹499/mo, ₹4,999/yr, no GST, no extra chair pricing', () => {
    expect(Object.keys(SUBSCRIPTION_PLANS)).toEqual(['STARTER'])
    expect(SUBSCRIPTION_PLANS.STARTER.name).toBe('AuraSmile OS')
    expect(SUBSCRIPTION_PLANS.STARTER.monthlyInr).toBe(499)
    expect(SUBSCRIPTION_PLANS.STARTER.annualInr).toBe(4999)
    expect(SUBSCRIPTION_PLANS.STARTER.chairsLimit).toBe(-1)
    expect(SUBSCRIPTION_PLANS.STARTER.smsCreditsMonthly).toBe(50)

    expect(EXTRA_CHAIR_MONTHLY_INR).toBe(0)
    expect(GST_RATE_PERCENT).toBe(0)
    expect(TRIAL_DAYS).toBe(14)
  })
})

describe('Pricing copy consistency', () => {
  it('does not hardcode old multi-tier prices, extra chair fees, or legacy plan names', () => {
    for (const file of [
      'app/page.tsx',
      'app/(public)/faq/page.tsx',
      'app/(public)/terms/page.tsx',
      'components/billing/subscription-panel.tsx',
      'app/(dashboard)/settings/billing/page.tsx',
    ]) {
      const source = fs.readFileSync(path.join(process.cwd(), file), 'utf8')
      expect(source).not.toContain('4,990')
      expect(source).not.toContain('999/mo')
      expect(source).not.toContain('1,999')
      expect(source).not.toContain('199/mo')
      expect(source).not.toContain('18% GST')
      expect(source).not.toContain('SELF_HOSTED')
    }
  })
})
