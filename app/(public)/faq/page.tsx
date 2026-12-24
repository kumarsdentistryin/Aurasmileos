import type { Metadata } from 'next'
import { PublicShell } from '@/components/public/public-shell'
import { SUBSCRIPTION_PLANS, TRIAL_DAYS } from '@/lib/subscription-plans'

export const metadata: Metadata = {
  title: 'Frequently Asked Questions | AuraSmile OS',
  description: 'Pricing, trial, data export, and feature FAQs for AuraSmile OS.',
}

export default function FaqPage() {
  const plan = SUBSCRIPTION_PLANS.STARTER

  const faqs = [
    {
      q: 'What is the plan and price?',
      a: `One simple flat plan: ₹${plan.monthlyInr}/month or ₹${plan.annualInr.toLocaleString('en-IN')}/year (save ₹${plan.monthlyInr * 12 - plan.annualInr}/year vs monthly) per clinic. It includes unlimited chairs within fair use, ${plan.smsCreditsMonthly} SMS credits/month, and all modules (appointments, queue, FDI chart, treatments, Rx, lab, inventory, sterilization, billing & recalls). No GST is currently charged because we are not GST-registered.`,
    },
    {
      q: 'Are there extra fees per chair or for WhatsApp messages?',
      a: 'No. There are zero extra per-chair charges. Manual click-to-WhatsApp messages open in your clinic\'s own WhatsApp, so AuraSmile OS charges no per-message fee for them. Only if you later enable an external SMS or WhatsApp Business API provider would that provider\'s charges apply at actuals.',
    },
    {
      q: 'How does the free trial work?',
      a: `Every new clinic gets a ${TRIAL_DAYS}-day free trial with no card required. When the trial ends, you can subscribe in Settings → Billing or export your clinic data.`,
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
