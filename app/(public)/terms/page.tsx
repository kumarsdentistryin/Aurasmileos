import type { Metadata } from 'next'
import { PublicShell } from '@/components/public/public-shell'

export const metadata: Metadata = {
  title: 'Terms of Service | AuraSmile OS',
  description: 'Terms of Service for AuraSmile OS dental clinic management software.',
}

export default function TermsPage() {
  return (
    <PublicShell title="Terms of Service" lastUpdated="17/12/2026">
      <div className="rounded-md border border-amber-300 bg-amber-50 p-4 text-amber-900">
        <strong>Legal Review Notice:</strong> Draft SaaS terms. Clinic/company owner must insert registered legal entity name, registered address, GSTIN, and complete legal review before commercial launch.
      </div>
      <section className="space-y-2">
        <h2 className="text-lg font-semibold text-slate-900">1. Service &amp; Eligibility</h2>
        <p>
          AuraSmile OS provides cloud dental clinic management software for dental practices in India. You are responsible for maintaining the confidentiality of your clinic credentials and ensuring authorised staff access.
        </p>
      </section>
      <section className="space-y-2">
        <h2 className="text-lg font-semibold text-slate-900">2. Subscriptions &amp; Trial</h2>
        <p>
          New clinics receive a 14-day free trial with no card required. AuraSmile OS offers one flat plan at ₹499/month or ₹4,999/year per clinic in INR, with no extra per-chair charges. We are not currently GST-registered, so no GST is charged on subscription invoices.
        </p>
      </section>
      <section className="space-y-2">
        <h2 className="text-lg font-semibold text-slate-900">3. Clinic Data &amp; Cancellation</h2>
        <p>
          Your clinic retains ownership of all patient and billing records entered into the platform. Upon cancellation, you may export your clinic data in JSON/CSV format.
        </p>
      </section>
    </PublicShell>
  )
}
