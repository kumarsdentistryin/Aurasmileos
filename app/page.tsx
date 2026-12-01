import Link from 'next/link'
import {
  Activity,
  ArrowRight,
  ArrowUpRight,
  Building2,
  CalendarCheck,
  Check,
  CreditCard,
  FlaskConical,
  MessageSquare,
  ShieldCheck,
  Sparkles,
  Stethoscope,
  Star,
  Clock,
  Send,
  Zap,
  Video,
  Bot,
  FileCheck2,
  Users,
} from 'lucide-react'
import { getServerSession } from '@/lib/auth'
import { redirect } from 'next/navigation'
import {
  AnimatedShinyText,
  BorderBeam,
  DotPattern,
} from '@/components/ui/enterprise-primitives'
import {
  BlurFade,
  LenisSmoothScroll,
} from '@/components/ui/motion-primitives'

const LIVE_QUEUE_PREVIEW = [
  {
    chair: 'CHAIR 01',
    patient: 'Rajesh Sharma',
    procedure: 'Deep Caries · #16 RCT',
    doctor: 'Dr. Prem Kumar, MDS',
    status: 'IN CHAIR',
    fee: '₹8,500',
  },
  {
    chair: 'CHAIR 02',
    patient: 'Priya Sundaram',
    procedure: 'Upper Anterior Composite #21',
    doctor: 'Dr. Ananya Iyer, BDS',
    status: 'WAITING',
    fee: '₹2,500',
  },
  {
    chair: 'CHAIR 03',
    patient: 'Sunita Devi',
    procedure: 'Implant Review · #46',
    doctor: 'Dr. Priya Sharma, MDS',
    status: 'CHECKOUT · UPI',
    fee: '₹1,800',
  },
]

export default async function HomePage() {
  let session = null
  try {
    session = await getServerSession()
  } catch {
    session = null
  }
  if (session?.user) {
    redirect('/appointments/queue')
  }

  return (
    <LenisSmoothScroll>
    <div className="min-h-screen bg-white text-slate-950 antialiased selection:bg-teal-100 selection:text-teal-900">
      {/* Structural Grid Top Navigation */}
      <header className="sticky top-0 z-40 border-b border-slate-200/70 bg-white/85 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between border-x border-slate-200/70 px-4 sm:px-6 lg:px-8">
          <Link href="/" className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-md bg-teal-600 text-white shadow-xs">
              <Activity className="h-5 w-5" />
            </div>
            <div className="leading-none">
              <span className="block text-sm font-bold tracking-tight text-slate-950">
                AuraSmile OS
              </span>
              <span className="mt-1 block ui-eyebrow">
                Pan-India Clinical Cloud
              </span>
            </div>
          </Link>

          <nav className="hidden items-center gap-8 text-xs font-semibold uppercase tracking-wider text-slate-600 md:flex">
            <a href="#features" className="transition-colors hover:text-slate-950">
              Features
            </a>
            <a href="#followups" className="transition-colors hover:text-slate-950">
              WhatsApp Follow-Ups
            </a>
            <a href="#pricing" className="transition-colors hover:text-slate-950">
              Pricing (₹499/mo)
            </a>
          </nav>

          <div className="flex items-center gap-2.5">
            <Link
              href="/login"
              prefetch={true}
              className="rounded-md px-3.5 py-2 text-xs font-semibold uppercase tracking-wider text-slate-700 transition-colors hover:bg-slate-100"
            >
              Sign in
            </Link>
            <Link
              href="/signup"
              prefetch={true}
              className="inline-flex items-center gap-1.5 rounded-md bg-slate-950 px-4 py-2 text-xs font-semibold uppercase tracking-wider text-white transition-colors hover:bg-teal-700"
            >
              Start Free Trial
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative overflow-hidden border-b border-slate-200 bg-white">
        <DotPattern className="mask-[radial-gradient(ellipse_at_top,white,transparent_75%)] opacity-70" />
        <div className="relative z-10 mx-auto grid max-w-7xl grid-cols-1 border-x border-slate-200 lg:grid-cols-12">
          {/* Left: Editorial Headline & Pan-India Trust Strip */}
          <div className="flex flex-col justify-between p-8 sm:p-12 lg:col-span-7 lg:border-r lg:border-slate-200 lg:p-14">
            <BlurFade delay={0.05} inView={false}>
              <div className="inline-flex items-center gap-2 rounded-full border border-teal-200/80 bg-teal-50/60 px-3.5 py-1.5 font-mono text-[11px] font-semibold uppercase tracking-wider text-teal-800 shadow-[0_1px_2px_rgba(13,148,136,0.06)]">
                <ShieldCheck className="h-3.5 w-3.5 text-teal-600" />
                <AnimatedShinyText>
                  AuraSmile OS 4.0 · Pan-India Enterprise Clinical Cloud
                </AnimatedShinyText>
              </div>

              <h1 className="mt-7 text-4xl font-bold tracking-tight text-slate-950 sm:text-5xl lg:text-[3.5rem] lg:leading-[1.06]">
                Everything your clinic needs.{' '}
                <span className="text-teal-600">All features. Just ₹499/mo.</span>
              </h1>

              <p className="mt-6 max-w-xl text-base leading-relaxed text-slate-600 sm:text-lg">
                Stop paying ₹2,500/month for clunky, outdated software. AuraSmile OS gives you
                interactive FDI charting, automated WhatsApp post-op care, GMB 5-star review collection,
                GST invoices, and UPI checkout at a fraction of the cost.
              </p>

              <div className="mt-9 flex flex-wrap items-center gap-3">
                <Link
                  href="/signup"
                  prefetch={true}
                  className="inline-flex items-center gap-2 rounded-md bg-teal-600 px-6 py-3.5 text-sm font-semibold text-white transition-all hover:bg-teal-700 active:scale-[0.98] shadow-xs"
                >
                  Start 14-Day Free Trial
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  href="/login"
                  prefetch={true}
                  className="inline-flex items-center gap-2 rounded-md border border-slate-300 bg-white px-6 py-3.5 text-sm font-semibold text-slate-800 transition-all hover:bg-slate-50 active:scale-[0.98]"
                >
                  Live Interactive Demo
                  <ArrowUpRight className="h-4 w-4 text-slate-400" />
                </Link>
              </div>
            </BlurFade>

            <div className="mt-12 grid grid-cols-2 gap-4 border-t border-slate-200 pt-8 sm:grid-cols-4">
              {[
                ['₹499 / MO', 'Flat All-Inclusive'],
                ['GMB REVIEWS', 'Automated 5-Star Push'],
                ['WHATSAPP', 'Post-Op Care Messages'],
                ['GST + UPI', 'CGST/SGST & Instant QR'],
              ].map(([k, v]) => (
                <div key={k}>
                  <div className="font-mono text-xs font-bold tracking-wider text-slate-950">
                    {k}
                  </div>
                  <div className="mt-0.5 text-xs text-slate-500">{v}</div>
                </div>
              ))}
            </div>
          </div>

          {/* Right: Live Operatory Floor Preview */}
          <div className="flex flex-col justify-center bg-slate-50/70 p-6 sm:p-10 lg:col-span-5">
            <div className="relative overflow-hidden rounded-xl border border-slate-200/90 bg-white p-5 shadow-[0_16px_40px_rgba(15,23,42,0.08)]">
              <BorderBeam size={200} duration={10} colorFrom="#0d9488" colorTo="#0284c7" />
              <div className="flex items-center justify-between border-b border-slate-100 pb-3.5">
                <div className="flex items-center gap-2.5">
                  <div className="flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-rose-400/80" />
                    <span className="h-2.5 w-2.5 rounded-full bg-amber-400/80" />
                    <span className="h-2.5 w-2.5 rounded-full bg-emerald-400/80" />
                  </div>
                  <span className="h-3.5 w-px bg-slate-200" />
                  <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
                  <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-slate-700">
                    Operatory Floor · Indiranagar
                  </span>
                </div>
                <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-600">
                  3 / 3 CHAIRS
                </span>
              </div>

              <div className="mt-4 space-y-2.5">
                {LIVE_QUEUE_PREVIEW.map((slot) => (
                  <div
                    key={slot.chair}
                    className="group rounded-lg border border-slate-200/80 bg-slate-50/40 p-3.5 transition-all duration-150 hover:border-teal-300 hover:bg-white hover:shadow-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[10px] font-bold tracking-wider text-slate-500">
                        {slot.chair}
                      </span>
                      <span
                        className={`rounded-sm px-2 py-0.5 font-mono text-[10px] font-bold ${
                          slot.status === 'IN CHAIR'
                            ? 'bg-teal-50 text-teal-700'
                            : slot.status === 'WAITING'
                              ? 'bg-amber-50 text-amber-800'
                              : 'bg-emerald-50 text-emerald-700'
                        }`}
                      >
                        {slot.status}
                      </span>
                    </div>
                    <div className="mt-2 flex items-baseline justify-between gap-2">
                      <p className="text-sm font-bold text-slate-950">{slot.patient}</p>
                      <span className="font-mono text-xs font-bold text-slate-900">
                        {slot.fee}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-slate-600">{slot.procedure}</p>
                    <p className="mt-2 border-t border-slate-100 pt-2 text-[11px] font-medium text-slate-500">
                      {slot.doctor}
                    </p>
                  </div>
                ))}
              </div>

              <div className="mt-4 flex items-center justify-between rounded-lg bg-slate-950 px-4 py-3 text-xs text-white">
                <span className="font-medium text-slate-300">Today&apos;s Floor Collection</span>
                <span className="font-mono text-sm font-bold text-teal-400 tabular-nums">
                  ₹28,500 · UPI + Card
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Killer Feature 01: Automated WhatsApp Follow-Ups & GMB 5-Star Reviews */}
      <section id="followups" className="border-b border-slate-200 bg-white">
        <div className="mx-auto max-w-7xl border-x border-slate-200">
          <div className="border-b border-slate-200 px-6 py-12 sm:px-10 lg:px-14">
            <span className="ui-section-accent">
              01 / Growth &amp; Patient Delight
            </span>
            <h2 className="mt-2 text-3xl font-bold tracking-tight text-slate-950 sm:text-4xl">
              Turn every checkout into 5-star Google Reviews &amp; repeat visits.
            </h2>
            <p className="mt-3 max-w-2xl text-sm text-slate-600">
              The real differentiator: AuraSmile handles patient communication while you focus on dentistry.
            </p>
          </div>

          <div className="grid grid-cols-1 divide-y divide-slate-200 lg:grid-cols-2 lg:divide-x lg:divide-y-0">
            {/* CareLoop Left Card */}
            <div className="p-8 sm:p-12">
              <div className="flex h-10 w-10 items-center justify-center rounded-md bg-teal-50 text-teal-700 border border-teal-200">
                <Send className="h-5 w-5" />
              </div>
              <h3 className="mt-5 text-xl font-bold text-slate-950">
                Automated Post-Treatment Care Schedules
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                Procedure finished? The patient automatically receives clinical aftercare instructions directly on WhatsApp:
              </p>
              
              <div className="mt-5 rounded-lg border border-teal-200 bg-teal-50/40 p-4 font-sans text-xs text-slate-800">
                <div className="flex items-center gap-2 mb-2">
                  <span className="font-bold text-teal-900">AuraSmile WhatsApp Bot</span>
                  <span className="text-[10px] text-teal-700 font-mono">8:00 PM · Post-Op</span>
                </div>
                <p className="italic">
                  &ldquo;Hi Rajesh, Dr. Prem here. Mild sensitivity is normal for 48 hrs following your RCT on #16.
                  Avoid hard foods on the right side. Tap below to view your digital prescription or ping our clinic hotline.&rdquo;
                </p>
              </div>
            </div>

            {/* GMB Right Card */}
            <div className="p-8 sm:p-12 bg-slate-50/30">
              <div className="flex h-10 w-10 items-center justify-center rounded-md bg-amber-50 text-amber-700 border border-amber-200">
                <Star className="h-5 w-5" />
              </div>
              <h3 className="mt-5 text-xl font-bold text-slate-950">
                Google My Business (GMB) 5-Star Booster
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                High-volume clinics rank #1 on Google Maps. AuraSmile automatically requests verified patient reviews after successful appointments:
              </p>

              <div className="mt-5 space-y-2.5">
                {[
                  '1-tap direct Google Maps review link sent on WhatsApp',
                  'Filters unhappy feedback privately to the clinic manager',
                  'Generates 15–30 organic 5-star reviews every month on autopilot',
                ].map((item) => (
                  <div key={item} className="flex items-start gap-2.5 text-xs text-slate-700">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                    <span>{item}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Bento Grid: Clinical Features */}
      <section id="features" className="border-b border-slate-200 bg-white">
        <div className="mx-auto max-w-7xl border-x border-slate-200">
          <div className="border-b border-slate-200 px-6 py-12 sm:px-10 lg:px-14">
            <span className="ui-section-accent">
              02 / Complete Clinical Arsenal
            </span>
            <h2 className="mt-2 text-3xl font-bold tracking-tight text-slate-950 sm:text-4xl">
              High-speed operatory software. Zero unnecessary bloat.
            </h2>
          </div>

          <div className="grid grid-cols-1 gap-4 bg-slate-50/50 p-6 sm:p-10 md:grid-cols-6">
            <div className="group relative overflow-hidden rounded-xl border border-slate-200/80 bg-white p-7 shadow-[0_1px_2px_rgba(15,23,42,0.03)] transition-all hover:border-teal-300/80 hover:shadow-md md:col-span-4">
              <div className="flex items-center justify-between">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-teal-200 bg-teal-50 text-teal-700">
                  <Stethoscope className="h-5 w-5" />
                </div>
                <span className="rounded-full bg-teal-50 px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-teal-700">
                  FDI 32-Tooth Matrix
                </span>
              </div>
              <h3 className="mt-5 text-xl font-bold text-slate-950">
                Interactive FDI Dental Charting &amp; Endo Matrices
              </h3>
              <p className="mt-2 max-w-xl text-sm leading-relaxed text-slate-600">
                Adult &amp; pediatric dental charts with tactile tooth-zone selection, working length logs,
                multi-visit root canal tracking, and one-click treatment plans.
              </p>
              {/* Mini Tooth Chart Preview */}
              <div className="mt-6 flex flex-wrap items-center gap-1.5 rounded-lg border border-slate-200/80 bg-slate-50/70 p-3">
                {[
                  { num: '16', state: 'rct', label: 'RCT' },
                  { num: '15', state: 'ok' },
                  { num: '14', state: 'ok' },
                  { num: '13', state: 'ok' },
                  { num: '12', state: 'ok' },
                  { num: '11', state: 'ok' },
                  { num: '21', state: 'comp', label: 'Comp' },
                  { num: '22', state: 'ok' },
                  { num: '26', state: 'crown', label: 'Crown' },
                ].map((tooth) => (
                  <div
                    key={tooth.num}
                    className={`flex flex-col items-center rounded-md border px-2.5 py-1.5 font-mono text-[11px] font-bold transition-transform group-hover:scale-[1.02] ${
                      tooth.state === 'rct'
                        ? 'border-rose-200 bg-rose-50 text-rose-700'
                        : tooth.state === 'comp'
                          ? 'border-sky-200 bg-sky-50 text-sky-700'
                          : tooth.state === 'crown'
                            ? 'border-amber-200 bg-amber-50 text-amber-800'
                            : 'border-slate-200 bg-white text-slate-600'
                    }`}
                  >
                    <span>#{tooth.num}</span>
                    {tooth.label && (
                      <span className="mt-0.5 text-[9px] uppercase tracking-wider opacity-80">
                        {tooth.label}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            </div>

            <div className="group flex flex-col justify-between rounded-xl border border-slate-200/80 bg-white p-7 shadow-[0_1px_2px_rgba(15,23,42,0.03)] transition-all hover:border-teal-300/80 hover:shadow-md md:col-span-2">
              <div>
                <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-800">
                  <CreditCard className="h-5 w-5" />
                </div>
                <h3 className="mt-5 text-lg font-bold text-slate-950">
                  GST Billing &amp; Instant UPI QR
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">
                  B2B/B2C GST compliance, itemized dental procedures, and instant dynamic UPI QR on clinic tablets.
                </p>
              </div>
              <div className="mt-5 flex items-center justify-between rounded-lg border border-emerald-200/80 bg-emerald-50/50 px-3 py-2.5 font-mono text-xs">
                <span className="font-semibold text-slate-700">INV-1042 · UPI</span>
                <span className="rounded bg-emerald-600 px-1.5 py-0.5 text-[10px] font-bold text-white">
                  PAID ₹4,500
                </span>
              </div>
            </div>

            <div className="group flex flex-col justify-between rounded-xl border border-slate-200/80 bg-white p-7 shadow-[0_1px_2px_rgba(15,23,42,0.03)] transition-all hover:border-teal-300/80 hover:shadow-md md:col-span-2">
              <div>
                <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-800">
                  <CalendarCheck className="h-5 w-5" />
                </div>
                <h3 className="mt-5 text-lg font-bold text-slate-950">
                  Multi-Chair Operatory Board
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">
                  Live color-coded chair status, doctor availability rosters, and automated arrival queues.
                </p>
              </div>
              <div className="mt-5 grid grid-cols-3 gap-1.5 font-mono text-[10px] font-semibold">
                <span className="rounded bg-teal-50 px-2 py-1 text-center text-teal-700 border border-teal-200">C1 Active</span>
                <span className="rounded bg-amber-50 px-2 py-1 text-center text-amber-800 border border-amber-200">C2 Next</span>
                <span className="rounded bg-slate-100 px-2 py-1 text-center text-slate-600">C3 Ready</span>
              </div>
            </div>

            <div className="group flex flex-col justify-between rounded-xl border border-slate-200/80 bg-white p-7 shadow-[0_1px_2px_rgba(15,23,42,0.03)] transition-all hover:border-teal-300/80 hover:shadow-md md:col-span-2">
              <div>
                <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-800">
                  <FlaskConical className="h-5 w-5" />
                </div>
                <h3 className="mt-5 text-lg font-bold text-slate-950">
                  Crown, Aligner &amp; Lab Tracker
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">
                  Track prosthetic work orders: Impression Taken → Sent to Lab → In Clinic → Seated.
                </p>
              </div>
              <div className="mt-5 flex items-center gap-1 font-mono text-[10px] font-semibold">
                <span className="rounded bg-teal-600 px-2 py-1 text-white">Impression</span>
                <span className="text-slate-300">→</span>
                <span className="rounded bg-teal-50 px-2 py-1 text-teal-800 border border-teal-200">In Lab</span>
                <span className="text-slate-300">→</span>
                <span className="rounded bg-slate-100 px-2 py-1 text-slate-500">Seated</span>
              </div>
            </div>

            <div className="group rounded-xl border border-slate-200/80 bg-white p-7 shadow-[0_1px_2px_rgba(15,23,42,0.03)] transition-all hover:border-teal-300/80 hover:shadow-md md:col-span-2">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-800">
                <Zap className="h-5 w-5" />
              </div>
              <h3 className="mt-5 text-lg font-bold text-slate-950">
                Instant Migration from Practo &amp; Excel
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                Import your existing patient history, contacts, and balances in under 2 minutes.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 03 / Complete Enterprise Platform (All Built Modules) */}
      <section className="border-b border-slate-200 bg-white">
        <div className="mx-auto max-w-7xl border-x border-slate-200">
          <div className="border-b border-slate-200 px-6 py-12 sm:px-10 lg:px-14">
            <span className="ui-section-accent">
              03 / Complete Enterprise Platform
            </span>
            <h2 className="mt-2 text-3xl font-bold tracking-tight text-slate-950 sm:text-4xl">
              Every department of your clinic, unified in one OS.
            </h2>
            <p className="mt-3 max-w-2xl text-sm text-slate-600">
              Unlike basic appointment tools that force you to buy 5 separate subscriptions, AuraSmile OS includes every clinical, financial, AI, and compliance module out of the box.
            </p>
          </div>

          <div className="grid grid-cols-1 divide-y divide-slate-200 md:grid-cols-2 lg:grid-cols-4 lg:divide-x lg:divide-y-0">
            {[
              {
                icon: Bot,
                badge: 'AI COPILOT',
                title: 'AI Clinical & Voice Assistant',
                items: [
                  'Hands-free voice commands & chat',
                  'Daily morning clinic briefing',
                  'No-show risk & cashflow forecasting',
                  'AI inventory & claim analysis',
                ],
              },
              {
                icon: Video,
                badge: 'PATIENT GROWTH',
                title: 'Portal, Tele-Dentistry & CRM',
                items: [
                  '24/7 Patient Self-Service Portal',
                  'Built-in HD Video Consultations',
                  'Loyalty, Memberships & Referrals',
                  '6-Month Scaling & Recall Autopilot',
                ],
              },
              {
                icon: FileCheck2,
                badge: 'FINANCE & CLAIMS',
                title: 'Billing, Insurance & EMI',
                items: [
                  'GST Invoices & Instant UPI QR',
                  'Insurance Claims & Pre-Auth tracking',
                  'Patient EMI & Payment Plans',
                  'Visiting Specialist Commission Splits',
                ],
              },
              {
                icon: Users,
                badge: 'OPERATIONS',
                title: 'Sterilization, Staff & Compliance',
                items: [
                  'Autoclave & Instrument Cycle Logs',
                  'Digital Consent Forms & PDF Sign',
                  'Staff Attendance, Shifts & Leaves',
                  'Tamper-evident Clinical Audit Trail',
                ],
              },
            ].map((pillar) => {
              const Icon = pillar.icon
              return (
                <BlurFade key={pillar.title} className="p-7 sm:p-8 flex flex-col justify-between bg-white hover:bg-slate-50/50 transition-colors">
                  <div>
                    <div className="flex items-center justify-between">
                      <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-teal-200/80 bg-teal-50/70 text-teal-700">
                        <Icon className="h-5 w-5" />
                      </div>
                      <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        {pillar.badge}
                      </span>
                    </div>
                    <h3 className="mt-5 text-base font-bold text-slate-950">
                      {pillar.title}
                    </h3>
                    <ul className="mt-4 space-y-2.5">
                      {pillar.items.map((item) => (
                        <li key={item} className="flex items-start gap-2 text-xs text-slate-600">
                          <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-teal-600" />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </BlurFade>
              )
            })}
          </div>
        </div>
      </section>

      {/* Disruptive Single Plan Pricing */}
      <section id="pricing" className="border-b border-slate-200 bg-white">
        <div className="mx-auto max-w-7xl border-x border-slate-200">
          <div className="border-b border-slate-200 px-6 py-12 sm:px-10 lg:px-14">
            <span className="ui-section-accent">
              04 / The Fair Pricing Revolution
            </span>
            <h2 className="mt-2 text-3xl font-bold tracking-tight text-slate-950 sm:text-4xl">
              One simple plan. Everything unlocked.
            </h2>
            <p className="mt-2 text-sm text-slate-600">
              No hidden fees. No &ldquo;pay extra per doctor&rdquo;. No tiered lockouts.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 divide-y divide-slate-200 lg:divide-y-0 lg:divide-x">
            {/* Left 7 cols: The Plan */}
            <div className="relative p-8 sm:p-12 lg:col-span-7 bg-linear-to-br from-teal-50/40 via-white to-white">
              <BorderBeam size={260} duration={12} colorFrom="#0d9488" colorTo="#0284c7" />
              <div className="flex items-center gap-2">
                <span className="font-mono text-xs font-bold uppercase tracking-wider text-teal-800 bg-teal-100 px-2 py-0.5 rounded-xs">
                  ALL-INCLUSIVE CLINIC PASS
                </span>
                <span className="text-xs text-slate-500 font-mono">14-DAY RISK-FREE TRIAL</span>
              </div>

              <div className="mt-6 flex items-baseline gap-2">
                <span className="font-mono text-5xl font-extrabold tracking-tight text-slate-950 tabular-nums">
                  ₹499
                </span>
                <span className="text-base font-medium text-slate-500">/ month</span>
                <span className="ml-3 text-xs font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-xs">
                  or ₹4,999/year (Save 20%)
                </span>
              </div>

              <p className="mt-4 text-sm text-slate-600">
                Less than the fee of a single scaling procedure. Unlocks the entire operating system for your clinic.
              </p>

              <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                {[
                  'Unlimited Operatory Chairs',
                  'Unlimited Doctors & Staff',
                  'FDI Dental Odontogram & Charts',
                  'GST Invoicing with Instant UPI QR',
                  'Automated WhatsApp Post-Op Care',
                  'Google My Business Review Booster',
                  'Prosthetic Lab & Aligner Tracker',
                  'Inventory & Expiry Management',
                  'Patient Medical History & Digital Rx',
                  '1-Click Practo/Excel Data Migration',
                ].map((item) => (
                  <div key={item} className="flex items-center gap-2.5 text-xs text-slate-800 font-medium">
                    <Check className="h-4 w-4 shrink-0 text-teal-600" />
                    <span>{item}</span>
                  </div>
                ))}
              </div>

              <div className="mt-10">
                <Link
                  href="/signup"
                  prefetch={true}
                  className="inline-flex w-full sm:w-auto items-center justify-center gap-2 rounded-md bg-teal-600 px-8 py-3.5 text-sm font-bold text-white transition-colors hover:bg-teal-700 shadow-xs"
                >
                  Start Your 14-Day Free Trial
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <p className="mt-2 text-[11px] text-slate-400 font-mono">
                  No credit card required · Instant setup in 2 minutes
                </p>
              </div>
            </div>

            {/* Right 5 cols: Comparison with Legacy Software */}
            <div className="p-8 sm:p-12 lg:col-span-5 bg-white flex flex-col justify-between">
              <div>
                <h3 className="ui-section-label">
                  Why Doctors Are Switching
                </h3>

                <div className="mt-6 space-y-5">
                  <div className="border-b border-slate-100 pb-4">
                    <div className="flex justify-between text-xs font-bold">
                      <span className="text-slate-400">Legacy Dental Software</span>
                      <span className="text-red-600">₹1,500 – ₹3,000 / mo</span>
                    </div>
                    <p className="mt-1 text-xs text-slate-500">
                      Hidden fees for extra chairs, clunky desktop installations, extra charges for SMS.
                    </p>
                  </div>

                  <div className="border-b border-slate-100 pb-4">
                    <div className="flex justify-between text-xs font-bold">
                      <span className="text-teal-700 font-bold">AuraSmile OS</span>
                      <span className="text-teal-700 font-mono text-sm">₹499 / mo</span>
                    </div>
                    <p className="mt-1 text-xs text-slate-600">
                      Cloud-based, modern 1px-grid UI, automated WhatsApp aftercare, GMB reviews included.
                    </p>
                  </div>

                  <div className="rounded-md border border-slate-200 bg-slate-50 p-4">
                    <p className="text-xs font-semibold text-slate-800">
                      &ldquo;We replaced our desktop setup across 3 chairs. Patients love receiving the digital prescription and aftercare note on WhatsApp before they even reach home.&rdquo;
                    </p>
                    <p className="mt-2 text-[10px] font-mono text-slate-500">
                      — Dr. Priya S., Indiranagar Clinic
                    </p>
                  </div>
                </div>
              </div>

              <div className="mt-8 border-t border-slate-100 pt-4">
                <Link
                  href="/login"
                  prefetch={true}
                  className="text-xs font-semibold text-teal-700 hover:text-teal-800 flex items-center gap-1"
                >
                  Want to see the operatory screen live? Open Demo →
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Premium Dark Footer */}
      <footer className="relative overflow-hidden border-t border-slate-200 bg-slate-950 text-white">
        <DotPattern className="opacity-10 fill-slate-600 mask-[radial-gradient(ellipse_at_bottom_right,white,transparent_70%)]" />
        <div className="relative z-10 mx-auto max-w-7xl border-x border-white/5">
          {/* Top footer grid */}
          <div className="grid grid-cols-1 gap-10 px-6 py-14 sm:px-10 md:grid-cols-4">
            {/* Brand col */}
            <div className="md:col-span-1">
              <div className="flex items-center gap-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-teal-500 text-slate-950 shadow-sm">
                  <Activity className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-sm font-bold tracking-tight">AuraSmile OS</p>
                  <p className="font-mono text-[10px] uppercase tracking-widest text-teal-400">Pan-India Clinical Cloud</p>
                </div>
              </div>
              <p className="mt-5 text-sm leading-relaxed text-slate-400">
                The only dental clinic OS built for India — with GST billing, UPI payments, FDI charting, and WhatsApp patient care.
              </p>
              <div className="mt-5 flex items-center gap-3">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white/8 px-2.5 py-1 font-mono text-[10px] font-semibold uppercase tracking-wider text-emerald-400 ring-1 ring-inset ring-white/10">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
                  Live · v4.0
                </span>
                <span className="font-mono text-[10px] uppercase tracking-wider text-slate-500">Made in India 🇮🇳</span>
              </div>
            </div>

            {/* Product col */}
            <div>
              <p className="font-mono text-[11px] font-semibold uppercase tracking-widest text-slate-500">Product</p>
              <ul className="mt-4 space-y-2.5 text-sm text-slate-400">
                {[
                  { label: 'Clinical Dashboard', href: '/login' },
                  { label: 'FDI Tooth Charting', href: '/login' },
                  { label: 'WhatsApp Follow-Ups', href: '#followups' },
                  { label: 'UPI & GST Billing', href: '/login' },
                  { label: 'Operatory Queue Board', href: '/login' },
                  { label: 'Google Review Automation', href: '#followups' },
                ].map(({ label, href }) => (
                  <li key={label}>
                    <Link href={href} prefetch={false} className="transition-colors hover:text-white">
                      {label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>

            {/* Clinic tools col */}
            <div>
              <p className="font-mono text-[11px] font-semibold uppercase tracking-widest text-slate-500">Clinical Tools</p>
              <ul className="mt-4 space-y-2.5 text-sm text-slate-400">
                {[
                  { label: 'Patient Records & EMR', href: '/login' },
                  { label: 'Lab Order Tracking', href: '/login' },
                  { label: 'Sterilization Logs', href: '/login' },
                  { label: 'Inventory Management', href: '/login' },
                  { label: 'Staff & Payroll', href: '/login' },
                  { label: 'Multi-Branch Support', href: '/login' },
                ].map(({ label, href }) => (
                  <li key={label}>
                    <Link href={href} prefetch={false} className="transition-colors hover:text-white">
                      {label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>

            {/* CTA col */}
            <div>
              <p className="font-mono text-[11px] font-semibold uppercase tracking-widest text-slate-500">Get Started</p>
              <div className="mt-4 space-y-3">
                <Link
                  href="/signup"
                  prefetch={true}
                  className="flex items-center justify-center gap-2 rounded-lg bg-teal-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-teal-500"
                >
                  Start 14-Day Free Trial
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  href="/login"
                  prefetch={true}
                  className="flex items-center justify-center gap-2 rounded-lg border border-white/15 bg-white/5 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-white/10"
                >
                  Open Live Demo
                  <ArrowUpRight className="h-4 w-4" />
                </Link>
                <p className="text-center font-mono text-[10px] text-slate-500">No credit card · Setup in 2 mins</p>
              </div>

              <div className="mt-6 rounded-xl border border-white/8 bg-white/4 p-4">
                <p className="font-mono text-[10px] font-semibold uppercase tracking-widest text-slate-500">Support</p>
                <p className="mt-2 text-xs font-medium text-slate-300">support@aurasmile.in</p>
                <p className="text-xs text-slate-500">Mon–Sat · 9 AM – 7 PM IST</p>
              </div>
            </div>
          </div>

          {/* Bottom bar */}
          <div className="flex flex-col items-center justify-between gap-4 border-t border-white/8 px-6 py-5 sm:flex-row sm:px-10">
            <p className="font-mono text-[11px] text-slate-500">
              © 2026 AuraSmile OS · All rights reserved · GST-compliant dental SaaS for India
            </p>
            <div className="flex items-center gap-6 font-mono text-[11px] uppercase tracking-wider text-slate-500">
              <a href="#" className="transition-colors hover:text-slate-300">Privacy Policy</a>
              <a href="#" className="transition-colors hover:text-slate-300">Terms</a>
              <a href="#" className="transition-colors hover:text-slate-300">HIPAA</a>
            </div>
          </div>
        </div>
      </footer>
    </div>
    </LenisSmoothScroll>
  )
}
