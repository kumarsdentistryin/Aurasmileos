import type { Metadata } from 'next'
import { PublicShell } from '@/components/public/public-shell'

export const metadata: Metadata = {
  title: 'Refund & Cancellation Policy | AuraSmile OS',
  description: 'Subscription cancellation and refund policy for AuraSmile OS.',
}

export default function RefundPolicyPage() {
  return (
    <PublicShell title="Refund & Cancellation Policy" lastUpdated="17/12/2026">
      <div className="rounded-md border border-amber-300 bg-amber-50 p-4 text-amber-900">
        <strong>Legal Review Notice:</strong> Owner must confirm final refund terms and support contact details before launch.
      </div>
      <section className="space-y-2">
        <h2 className="text-lg font-semibold text-slate-900">1. Free Trial</h2>
        <p>
          Every new clinic starts with a 14-day free trial without requiring a credit card. No charges are made during the trial.
        </p>
      </section>
      <section className="space-y-2">
        <h2 className="text-lg font-semibold text-slate-900">2. Cancellation &amp; Data Export</h2>
        <p>
          You may cancel your subscription at any time from Settings → Billing. Access continues until the end of the current paid billing period, and you can export your clinic data before or after cancellation.
        </p>
      </section>
      <section className="space-y-2">
        <h2 className="text-lg font-semibold text-slate-900">3. Refunds</h2>
        <p>
          Monthly subscriptions are non-refundable once the billing cycle starts. For annual plans or duplicate charges, contact support within 7 days of billing for review.
        </p>
      </section>
    </PublicShell>
  )
}
