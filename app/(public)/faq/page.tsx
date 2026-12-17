import type { Metadata } from 'next'
import { PublicShell } from '@/components/public/public-shell'
import {
  SUBSCRIPTION_PLANS,
  EXTRA_CHAIR_MONTHLY_INR,
  GST_RATE_PERCENT,
  TRIAL_DAYS,
} from '@/lib/subscription-plans'

export const metadata: Metadata = {
  title: 'Frequently Asked Questions | AuraSmile OS',
  description: 'Pricing, GST, trial, data export, and feature FAQs for AuraSmile OS.',
}

export default function FaqPage() {
  const starter = SUBSCRIPTION_PLANS.STARTER
  const growth = SUBSCRIPTION_PLANS.GROWTH
  const pro = SUBSCRIPTION_PLANS.PRO

  const faqs = [
    {
      q: 'What are the plans and prices?',
      a: `Starter is ₹${starter.monthlyInr}/month (₹${starter.annualInr}/year, 1 chair, ${starter.smsCreditsMonthly} SMS/mo). Growth is ₹${growth.monthlyInr}/month (₹${growth.annualInr}/year, up to ${growth.chairsLimit} chairs, ${growth.smsCreditsMonthly} SMS/mo, includes Lab, Inventory, Sterilization, Portal & Reports). Pro is ₹${pro.monthlyInr}/month (₹${pro.annualInr}/year, unlimited chairs within fair use, ${pro.smsCreditsMonthly} SMS/mo). Annual plans give 12 months for the price of 10. All prices exclude ${GST_RATE_PERCENT}% GST.`,
    },
    {
      q: 'What do extra chairs and SMS/WhatsApp add-ons cost?',
      a: `Extra chairs above your plan limit are ₹${EXTRA_CHAIR_MONTHLY_INR}/month + ${GST_RATE_PERCENT}% GST per chair. Manual click-to-WhatsApp messages open in your clinic's own WhatsApp, so AuraSmileOS charges no per-message fee for them. Only if you later enable an SMS or WhatsApp Business API provider would that provider's charges apply at actuals.`,
    },
    {
      q: 'How does the free trial work?',
      a: `Every new clinic gets a ${TRIAL_DAYS}-day free trial with no card required. When the trial ends, you can choose a paid plan in Settings → Billing or export your clinic data.`,
    },
    {
      q: 'Can I cancel and export my data?',
      a: 'Yes. You can cancel anytime from Settings → Billing and export your clinic data in JSON/CSV format.',
    },
  ]

  return (
    <PublicShell title="Frequently Asked Questions" lastUpdated="17/12/2026">
      <div className="space-y-4">
        {faqs.map((item) => (
          <div key={item.q} className="rounded-lg border bg-white p-5">
            <h2 className="font-semibold text-slate-900">{item.q}</h2>
            <p className="mt-2 text-slate-600">{item.a}</p>
          </div>
        ))}
      </div>
    </PublicShell>
  )
}
