import type { Metadata } from 'next'
import { PublicShell } from '@/components/public/public-shell'

export const metadata: Metadata = {
  title: 'About | AuraSmile OS',
  description: 'About AuraSmile OS dental practice management software for 1–3 chair clinics in India.',
}

export default function AboutPage() {
  return (
    <PublicShell title="About AuraSmile OS" lastUpdated="17/12/2026">
      <section className="space-y-2">
        <p>
          AuraSmile OS is built for 1–3 chair dental clinics in India, bringing together appointments, FDI dental charting, digital prescriptions, GST-compliant invoicing, lab orders, inventory, and sterilization logs in one workspace.
        </p>
        <p className="text-xs text-slate-500">
          Legal entity name, CIN/GSTIN, and registered office address: [Owner to complete before launch].
        </p>
      </section>
    </PublicShell>
  )
}
