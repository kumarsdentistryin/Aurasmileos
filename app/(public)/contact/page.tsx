import type { Metadata } from 'next'
import { PublicShell } from '@/components/public/public-shell'

export const metadata: Metadata = {
  title: 'Contact Us | AuraSmile OS',
  description: 'Support hours and contact details for AuraSmile OS.',
}

export default function ContactPage() {
  return (
    <PublicShell title="Contact Us" lastUpdated="17/12/2026">
      <section className="space-y-2">
        <h2 className="text-lg font-semibold text-slate-900">Support Channels</h2>
        <p>Support hours: Monday–Saturday, 9:30 AM – 6:30 PM IST (excluding public holidays).</p>
        <ul className="list-disc pl-5 space-y-1">
          <li>Email: <code>support@aurasmileos.example</code> (replace with your production support email)</li>
          <li>Phone / WhatsApp: <code>+91-XXXXXXXXXX</code> (replace with your production support number)</li>
          <li>Registered Entity &amp; Address: <em>[Owner to complete before launch]</em></li>
        </ul>
      </section>
    </PublicShell>
  )
}
