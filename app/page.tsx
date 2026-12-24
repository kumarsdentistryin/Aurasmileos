import type { Metadata } from 'next'
import Link from 'next/link'

export const metadata: Metadata = {
  title: 'AuraSmile OS — Dental Clinic Software for 1–3 Chair Clinics in India',
  description:
    'Queue, FDI dental chart, digital Rx, clinic billing, and WhatsApp recalls for Indian dental clinics. Flat ₹499/mo or ₹4,999/yr (no extra chair fees, no GST charged). 14-day free trial, no card required.',
}
import {
  Activity,
  ArrowRight,
  ArrowUpRight,
  Bot,
  CalendarCheck,
  Check,
  CreditCard,
  FileCheck2,
  FlaskConical,
  MessageCircle,
  ShieldCheck,
  Star,
  Stethoscope,
  Users,
  Video,
  Zap,
} from 'lucide-react'
import { getServerSession } from '@/lib/auth'
import { redirect } from 'next/navigation'
import { HomeFloorPreview } from '@/components/marketing/home-floor-preview'
import { SUBSCRIPTION_PLANS } from '@/lib/subscription-plans'

const VISIT_FLOW = [
  {
    step: '01',
    title: 'Walk-In & Queue',
    body: 'Check patients in as they arrive. Live chair status moves from Arriving → Waiting → In Chair → Checkout.',
  },
  {
    step: '02',
    title: 'FDI Chart & Rx',
    body: 'Open the 32-tooth FDI matrix, log RCT working lengths or treatment plans, and print/send digital prescriptions.',
  },
  {
    step: '03',
    title: 'GST Bill & UPI QR',
    body: 'Raise itemized CGST/SGST invoices in rupees and collect instantly via dynamic UPI QR, card, cash, or EMI.',
  },
  {
    step: '04',
    title: 'WhatsApp & Reviews',
    body: 'Send post-op care, 6-month scaling recalls, and Google Maps review links straight from your clinic WhatsApp.',
  },
] as const

const PLATFORM_PILLARS = [
  {
    icon: Stethoscope,
    badge: 'CLINICAL & LAB',
    title: 'Chairside Charting & Lab',
    items: [
      '32-tooth adult & pediatric FDI chart',
      'Multi-visit RCT & treatment plans',
      'Digital Rx & drug catalog',
      'Crown, aligner & lab order tracker',
    ],
  },
  {
    icon: CreditCard,
    badge: 'BILLING & UPI',
    title: 'GST, UPI & Payment Plans',
    items: [
      'CGST/SGST compliant rupee invoices',
      'Instant dynamic UPI QR at checkout',
      'Patient EMI & installment tracking',
      'Insurance claims & pre-auth tracking',
    ],
  },
  {
    icon: Users,
    badge: 'OPERATIONS & STAFF',
    title: 'Sterilization, Stock & Team',
    items: [
      'Autoclave & instrument cycle logs',
      'Low-stock inventory & expiry alerts',
      'Doctor shifts, attendance & leaves',
      'Role-based access & clinical audit log',
    ],
  },
  {
    icon: Bot,
    badge: 'AI & PATIENT PORTAL',
    title: 'AI Assistant (Beta) & Patient Portal',
    items: [
      'Morning clinic briefing & AI assistant',
      'Patient self-service portal & booking',
      '1-click WhatsApp video consults',
      'CSV patient import from Practo & Excel',
    ],
  },
] as const

export default async function HomePage() {
  let session = null
  try {
    session = await getServerSession()
  } catch {
    session = null
  }
  if (session?.user) {
    redirect('/dashboard')
  }

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-950 antialiased selection:bg-teal-100 selection:text-teal-900">
      {/* Sticky Top Navigation */}
      <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-md bg-teal-700 text-white">
              <Activity className="h-4 w-4" aria-hidden="true" />
            </div>
            <div className="leading-tight">
              <p className="text-sm font-bold tracking-tight text-slate-950">AuraSmile OS</p>
              <p className="text-[11px] text-slate-500">Dental clinic software for India</p>
            </div>
          </Link>

          <nav className="hidden items-center gap-7 text-xs font-semibold uppercase tracking-wider text-slate-600 md:flex">
            <a href="#flow" className="transition-colors hover:text-slate-950">
              Clinic Flow
            </a>
            <a href="#growth" className="transition-colors hover:text-slate-950">
              WhatsApp &amp; Recalls
            </a>
            <a href="#modules" className="transition-colors hover:text-slate-950">
              All Modules
            </a>
            <a href="#pricing" className="transition-colors hover:text-slate-950">
              Pricing
            </a>
          </nav>

          <div className="flex items-center gap-2">
            <Link
              href="/login"
              className="rounded-md px-3 py-2 text-xs font-semibold uppercase tracking-wider text-slate-700 transition-colors hover:bg-slate-100"
            >
              Sign in
            </Link>
            <Link
              href="/signup"
              className="inline-flex items-center gap-1.5 rounded-md bg-slate-950 px-3.5 py-2 text-xs font-semibold uppercase tracking-wider text-white transition-colors hover:bg-teal-700"
            >
              Start 14-Day Free Trial
              <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </header>

      <main>
        {/* Hero + Live 4-Lane Operatory Queue */}
        <section className="border-b border-slate-200 bg-white">
          <div className="mx-auto max-w-6xl px-4 pb-12 pt-10 sm:px-6 sm:pt-14 lg:px-8">
            <div className="max-w-3xl">
              <div className="inline-flex items-center gap-2 rounded-full border border-teal-200 bg-teal-50/70 px-3 py-1 font-mono text-[11px] font-semibold uppercase tracking-wider text-teal-800">
                <ShieldCheck className="h-3.5 w-3.5 text-teal-700" />
                Built for 1–3 Chair Indian Dental Clinics
              </div>

              <h1 className="mt-5 text-pretty text-3xl font-bold leading-[1.12] tracking-tight text-slate-950 sm:text-5xl">
                Your queue, dental chart, GST bills, and WhatsApp recalls —{' '}
                <span className="text-teal-700">on one screen.</span>
              </h1>

              <p className="mt-4 max-w-2xl text-base leading-relaxed text-slate-600 sm:text-lg">
                Stop paying ₹2,500/month for clunky desktop software. Manage walk-in queues,
                32-tooth FDI charting, digital Rx, GST + UPI billing, and Google reviews from any
                phone, tablet, or laptop — desk, chart, bill, and WhatsApp from ₹499/mo.
              </p>

              <div className="mt-7 flex flex-wrap items-center gap-3">
                <Link
                  href="/signup"
                  className="inline-flex h-11 items-center gap-2 rounded-md bg-teal-700 px-5 text-sm font-semibold text-white transition-colors hover:bg-teal-800"
                >
                  Start 14-Day Free Trial
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
                <Link
                  href="/login"
                  className="inline-flex h-11 items-center rounded-md border border-slate-300 bg-white px-5 text-sm font-semibold text-slate-800 transition-colors hover:bg-slate-50"
                >
                  Clinic Sign In
                </Link>
              </div>
            </div>

            <div className="mt-10">
              <HomeFloorPreview />
            </div>

            {/* 4-Item Trust Strip */}
            <div className="mt-6 grid grid-cols-2 gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4 sm:grid-cols-4">
              {[
                { label: '32-Tooth FDI Chart', sub: 'Adult & pediatric matrices' },
                { label: 'CGST/SGST + UPI QR', sub: 'Instant rupee checkout' },
                { label: '₹0 WhatsApp Recall', sub: 'Uses your clinic WhatsApp' },
                { label: 'CSV & JSON Export', sub: 'Export patient directory anytime' },
              ].map((item) => (
                <div key={item.label} className="px-2">
                  <p className="font-mono text-[11px] font-bold uppercase tracking-wider text-slate-900">
                    {item.label}
                  </p>
                  <p className="mt-0.5 text-xs text-slate-600">{item.sub}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Section 01: End-to-End Visit Flow */}
        <section id="flow" className="border-b border-slate-200 bg-[#F8FAFC] py-14 sm:py-16">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
            <p className="font-mono text-xs font-bold uppercase tracking-wider text-teal-700">
              01 / How a Visit Moves
            </p>
            <h2 className="mt-2 text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl">
              From reception check-in to WhatsApp follow-up without switching apps.
            </h2>

            <ol className="mt-9 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {VISIT_FLOW.map((item) => (
                <li
                  key={item.step}
                  className="rounded-xl border border-slate-200 bg-white p-6 shadow-2xs"
                >
                  <p className="font-mono text-xs font-bold text-teal-700 tabular-nums">
                    STEP {item.step}
                  </p>
                  <h3 className="mt-2 text-base font-bold text-slate-950">{item.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600">{item.body}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* Section 02: WhatsApp Recall, GMB Reviews & Tele-Dentistry */}
        <section id="growth" className="border-b border-slate-200 bg-white py-14 sm:py-16">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
            <p className="font-mono text-xs font-bold uppercase tracking-wider text-teal-700">
              02 / Patient Growth &amp; Retention
            </p>
            <h2 className="mt-2 text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl">
              Pays for itself with just one extra patient a month.
            </h2>
            <p className="mt-2 max-w-2xl text-sm text-slate-600">
              Your patient data stays 100% yours. Send recalls and review links straight from your
              clinic WhatsApp with zero per-message markup.
            </p>

            <div className="mt-9 grid gap-6 lg:grid-cols-3">
              {/* WhatsApp Recall Queue */}
              <div className="rounded-xl border border-slate-200 bg-slate-50/50 p-6">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-emerald-200 bg-emerald-50 text-emerald-700">
                  <MessageCircle className="h-5 w-5" />
                </div>
                <h3 className="mt-4 text-lg font-bold text-slate-950">
                  WhatsApp Recall Queue (₹0 Fee)
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">
                  Automatically surfaces overdue treatment follow-ups, pending plans, and 6-month
                  scaling recalls — send in 1 click from your clinic WhatsApp or export CSV.
                </p>
                <div className="mt-4 rounded-lg border border-emerald-200 bg-white p-3 text-xs text-slate-700">
                  <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-emerald-700">
                    WhatsApp Preview · 6-Month Recall
                  </p>
                  <p className="mt-1 italic text-slate-600">
                    &ldquo;Hello Rajesh, warm greetings from SmileCare! It has been 6 months since
                    your last visit — reply to book a quick scaling &amp; checkup slot.&rdquo;
                  </p>
                </div>
              </div>

              {/* Google Reviews */}
              <div className="rounded-xl border border-slate-200 bg-slate-50/50 p-6">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-amber-200 bg-amber-50 text-amber-700">
                  <Star className="h-5 w-5" />
                </div>
                <h3 className="mt-4 text-lg font-bold text-slate-950">
                  Google Review Link Sharing
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">
                  Captures feedback after visits, routes unhappy scores privately to the clinic
                  owner, and sends happy patients your direct Google My Business review link.
                </p>
              </div>

              {/* WhatsApp Video Consults */}
              <div className="rounded-xl border border-slate-200 bg-slate-50/50 p-6">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-teal-200 bg-teal-50 text-teal-700">
                  <Video className="h-5 w-5" />
                </div>
                <h3 className="mt-4 text-lg font-bold text-slate-950">
                  1-Click WhatsApp Video Consults
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">
                  Start online follow-up consults via WhatsApp or in-app video, with mutual doctor +
                  patient sign-off before closing the consultation ticket.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Section 03: Complete Backend Modules */}
        <section id="modules" className="border-b border-slate-200 bg-[#F8FAFC] py-14 sm:py-16">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
            <p className="font-mono text-xs font-bold uppercase tracking-wider text-teal-700">
              03 / Complete Clinic Software
            </p>
            <h2 className="mt-2 text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl">
              Every department included out of the box.
            </h2>

            <div className="mt-9 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {PLATFORM_PILLARS.map(({ icon: Icon, badge, title, items }) => (
                <div
                  key={badge}
                  className="rounded-xl border border-slate-200 bg-white p-6 shadow-2xs"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-teal-700">
                      <Icon className="h-4 w-4" />
                    </div>
                    <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-slate-600">
                      {badge}
                    </span>
                  </div>
                  <h3 className="mt-4 text-base font-bold text-slate-950">{title}</h3>
                  <ul className="mt-3 space-y-2">
                    {items.map((item) => (
                      <li key={item} className="flex items-start gap-2 text-xs text-slate-600">
                        <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-teal-600" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>

            {/* Live Clinical & Billing Visual Strip */}
            <div className="mt-6 grid gap-5 lg:grid-cols-2">
              <div className="rounded-xl border border-slate-200 bg-white p-5">
                <div className="flex items-center justify-between">
                  <p className="font-mono text-[11px] font-bold uppercase tracking-wider text-slate-700">
                    FDI 32-Tooth Chart Preview
                  </p>
                  <span className="font-mono text-[10px] text-teal-700">Adult / Pediatric</span>
                </div>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {[
                    { n: '16', tag: 'RCT', cls: 'border-rose-200 bg-rose-50 text-rose-700' },
                    { n: '15', cls: 'border-slate-200 bg-slate-50 text-slate-600' },
                    { n: '14', cls: 'border-slate-200 bg-slate-50 text-slate-600' },
                    { n: '11', cls: 'border-slate-200 bg-slate-50 text-slate-600' },
                    { n: '21', tag: 'Comp', cls: 'border-sky-200 bg-sky-50 text-sky-700' },
                    { n: '26', tag: 'Crown', cls: 'border-amber-200 bg-amber-50 text-amber-800' },
                    {
                      n: '46',
                      tag: 'Implant',
                      cls: 'border-purple-200 bg-purple-50 text-purple-700',
                    },
                  ].map((t) => (
                    <div
                      key={t.n}
                      className={`flex flex-col items-center rounded-md border px-2.5 py-1.5 font-mono text-[11px] font-bold ${t.cls}`}
                    >
                      <span>#{t.n}</span>
                      {t.tag && <span className="text-[9px] font-medium">{t.tag}</span>}
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5">
                <div className="flex items-center justify-between">
                  <p className="font-mono text-[11px] font-bold uppercase tracking-wider text-slate-700">
                    GST Invoice &amp; Dynamic UPI QR
                  </p>
                  <span className="rounded bg-emerald-700 px-2 py-0.5 font-mono text-[10px] font-bold text-white">
                    PAID ₹4,500
                  </span>
                </div>
                <div className="mt-3 flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 font-mono text-xs text-slate-700">
                  <span>INV-2026-1042 · #16 RCT + X-Ray</span>
                  <span className="text-teal-800 font-semibold">CGST + SGST · UPI</span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Section 04: Transparent Indian Pricing */}
        <section id="pricing" className="border-b border-slate-200 bg-white py-14 sm:py-16">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
            <div className="grid overflow-hidden rounded-2xl border border-slate-200 lg:grid-cols-12">
              <div className="bg-slate-950 p-8 text-white sm:p-10 lg:col-span-7">
                <p className="font-mono text-xs font-bold uppercase tracking-wider text-teal-400">
                  04 / Simple Clinic Pricing
                </p>
                <div className="mt-4 flex items-baseline gap-2">
                  <span className="font-mono text-4xl font-bold tracking-tight tabular-nums sm:text-5xl">
                    ₹{SUBSCRIPTION_PLANS.STARTER.monthlyInr}
                  </span>
                  <span className="text-sm text-slate-400">/ month · flat per clinic</span>
                </div>
                <p className="mt-2 font-mono text-sm text-teal-300">
                  or ₹{SUBSCRIPTION_PLANS.STARTER.annualInr.toLocaleString('en-IN')} / year · save
                  ₹
                  {(
                    SUBSCRIPTION_PLANS.STARTER.monthlyInr * 12 -
                    SUBSCRIPTION_PLANS.STARTER.annualInr
                  ).toLocaleString('en-IN')}{' '}
                  vs monthly
                </p>
                <p className="mt-3 max-w-lg text-sm leading-relaxed text-slate-300">
                  One simple plan with no extra per-chair fees and no GST charged (not currently
                  GST-registered). Includes {SUBSCRIPTION_PLANS.STARTER.smsCreditsMonthly} SMS
                  credits a month, lab, inventory and sterilization. WhatsApp from the desk opens
                  in your own WhatsApp at ₹0 from AuraSmile OS.
                </p>

                <div className="mt-6 grid gap-2.5 sm:grid-cols-2">
                  {[
                    'Unlimited patients & appointments',
                    'Unlimited chairs · zero extra chair fees',
                    'Clinic invoicing & UPI QR support',
                    'Click-to-WhatsApp recalls & CSV export',
                    'Lab, inventory & sterilization included',
                    '14-day free trial · no card needed',
                  ].map((feat) => (
                    <div key={feat} className="flex items-center gap-2 text-xs text-slate-200">
                      <Check className="h-4 w-4 shrink-0 text-teal-400" />
                      <span>{feat}</span>
                    </div>
                  ))}
                </div>

                <div className="mt-8 flex flex-wrap items-center gap-3">
                  <Link
                    href="/signup"
                    className="inline-flex h-11 items-center gap-2 rounded-md bg-teal-700 px-6 text-sm font-semibold text-white transition-colors hover:bg-teal-800"
                  >
                    Start 14-Day Free Trial
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                  <span className="font-mono text-[11px] text-slate-400">
                    Setup takes 2 minutes
                  </span>
                </div>
              </div>

              <div className="flex flex-col justify-between bg-slate-50 p-8 sm:p-10 lg:col-span-5">
                <div>
                  <h3 className="font-mono text-xs font-bold uppercase tracking-wider text-slate-500">
                    Why Indian Clinics Switch
                  </h3>
                  <div className="mt-5 space-y-4">
                    <div className="rounded-lg border border-slate-200 bg-white p-4">
                      <div className="flex items-center justify-between text-xs font-bold">
                        <span className="text-slate-500">Legacy Desktop / Cloud Tools</span>
                        <span className="text-rose-600">₹1,500 – ₹3,000/mo</span>
                      </div>
                      <p className="mt-1.5 text-xs text-slate-500">
                        Extra fees per chair, SMS packs, and clunky desktop-only screens.
                      </p>
                    </div>
                    <div className="rounded-lg border border-teal-200 bg-teal-50/50 p-4">
                      <div className="flex items-center justify-between text-xs font-bold">
                        <span className="text-teal-800">AuraSmile OS</span>
                        <span className="font-mono tabular-nums text-teal-800">
                          ₹{SUBSCRIPTION_PLANS.STARTER.monthlyInr}/mo flat
                        </span>
                      </div>
                      <p className="mt-1.5 text-xs text-slate-700">
                        Queue, FDI chart, digital Rx, invoicing/UPI, click-to-WhatsApp recalls, lab,
                        inventory &amp; sterilization — all included with no per-chair fee and no
                        GST charged.
                      </p>
                    </div>
                  </div>
                </div>

                <div className="mt-6 border-t border-slate-200 pt-4">
                  <p className="text-xs text-slate-600">
                    Already using Practo or Excel? Import your patient list via CSV.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Section 05: Clinic FAQ */}
        <section id="faq" className="border-b border-slate-200 bg-[#F8FAFC] py-14 sm:py-16">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
            <p className="font-mono text-xs font-bold uppercase tracking-wider text-teal-700">
              05 / Common Questions
            </p>
            <h2 className="mt-2 text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl">
              Everything clinic owners ask before switching.
            </h2>

            <div className="mt-9 grid gap-5 sm:grid-cols-2">
              {[
                {
                  q: 'Are there extra fees per chair, doctor, or WhatsApp message?',
                  a: 'No. AuraSmile OS is one flat plan at ₹499/month or ₹4,999/year per clinic with zero extra per-chair fees. We are not currently GST-registered, so no GST is charged on your subscription. Manual WhatsApp messages open in your clinic\'s own WhatsApp, so AuraSmile OS charges no per-message fee for them.',
                },
                {
                  q: 'Is my patient data safe and can I export it anytime?',
                  a: 'Yes. Your clinic data is isolated per clinic in PostgreSQL. You can export your patient directory and recall lists to CSV/JSON whenever you want.',
                },
                {
                  q: 'Can I bring my existing patients from Practo or Excel?',
                  a: 'Yes. Use the built-in CSV data importer under Settings to upload your patient list, phone numbers, and history in under 2 minutes.',
                },
                {
                  q: 'Does it work on phones and tablets at the chair?',
                  a: 'Yes. AuraSmile OS runs in any browser on mobile, tablet, or laptop with a dedicated mobile quick-navigation bar for Home, Queue, Patients, and Booking.',
                },
              ].map((item) => (
                <div key={item.q} className="rounded-xl border border-slate-200 bg-white p-6">
                  <h3 className="text-sm font-bold text-slate-950">{item.q}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600">{item.a}</p>
                </div>
              ))}
            </div>
          </div>
        </section>
      </main>

      {/* Built with Dentists Note (no invented testimonials) */}
      <section className="border-t border-slate-200 bg-slate-50 py-10">
        <div className="mx-auto max-w-4xl px-4 text-center sm:px-6 lg:px-8">
          <p className="font-mono text-xs font-semibold uppercase tracking-wider text-teal-800">
            Built for Indian Dental Practices
          </p>
          <p className="mt-2 text-sm text-slate-600">
            Designed around real 1–3 chair clinic workflows: fast check-in, FDI charting, digital
            prescriptions, GST invoicing, and CSV/JSON data export anytime.
          </p>
        </div>
      </section>

      {/* Clean Footer */}
      <footer className="bg-slate-950 text-white">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 py-8 text-xs text-slate-400 sm:flex-row sm:px-6 lg:px-8">
          <div className="flex items-center gap-2.5 font-semibold text-white">
            <Activity className="h-4 w-4 text-teal-400" />
            AuraSmile OS · Dental Clinic Software for India
          </div>
          <div className="flex flex-wrap items-center gap-6 font-mono text-[11px] uppercase tracking-wider">
            <a href="#flow" className="hover:text-white">
              Clinic Flow
            </a>
            <a href="#modules" className="hover:text-white">
              Modules
            </a>
            <a href="#pricing" className="hover:text-white">
              Pricing
            </a>
            <Link href="/portal/login" className="hover:text-white">
              Patient Portal
            </Link>
            <Link href="/terms" className="hover:text-white">
              Terms
            </Link>
            <Link href="/privacy" className="hover:text-white">
              Privacy
            </Link>
            <Link href="/refund-policy" className="hover:text-white">
              Refund Policy
            </Link>
            <Link href="/faq" className="hover:text-white">
              FAQ
            </Link>
            <Link href="/about" className="hover:text-white">
              About
            </Link>
            <Link href="/contact" className="hover:text-white">
              Contact
            </Link>
            <Link href="/login" className="font-bold text-teal-400 hover:text-teal-300">
              Clinic Sign In
            </Link>
          </div>
        </div>
      </footer>
    </div>
  )
}
