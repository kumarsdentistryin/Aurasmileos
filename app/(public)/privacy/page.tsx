import type { Metadata } from 'next'
import { PublicShell } from '@/components/public/public-shell'

export const metadata: Metadata = {
  title: 'Privacy Policy | AuraSmile OS',
  description: 'Privacy Policy and DPDP Act data handling practices for AuraSmile OS.',
}

export default function PrivacyPage() {
  return (
    <PublicShell title="Privacy Policy" lastUpdated="17/12/2026">
      <div className="rounded-md border border-amber-300 bg-amber-50 p-4 text-amber-900">
        <strong>Legal Review Notice:</strong> Draft privacy policy. Owner must insert registered legal entity, Data Protection / Grievance Officer contact, and complete legal review before launch.
      </div>
      <section className="space-y-2">
        <h2 className="text-lg font-semibold text-slate-900">1. Data We Process</h2>
        <p>
          AuraSmile OS processes clinic profile details, staff accounts, and patient clinical/billing records entered by your clinic. Patient records are scoped to your clinic&apos;s tenant identifier.
        </p>
      </section>
      <section className="space-y-2">
        <h2 className="text-lg font-semibold text-slate-900">2. Patient Rights &amp; Exports</h2>
        <p>
          Clinics can export individual patient records as JSON or anonymize PII in accordance with applicable Indian data protection requirements, while preserving statutory GST invoice records.
        </p>
      </section>
    </PublicShell>
  )
}
