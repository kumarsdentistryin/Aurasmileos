import React, { useCallback, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Check,
  X,
  ShieldCheck,
  Activity,
} from 'lucide-react';
import { PublicShell } from '../components/Public/PublicShell';
import { Odontogram } from '../components/Odontogram/Odontogram';
import { ToothId, ToothState } from '../domain/types';
import {
  MARKETING_COMPARISON,
  MARKETING_SPECIALTIES,
  MARKETING_TRUST,
  MARKETING_TRUST_BADGES,
  PRICING_TIERS,
} from './marketingCopy';

/**
 * Honest capability highlights — these describe what the product does, not
 * invented adoption numbers. We are early; we do not fake customer counts or
 * ratings. Reframe to real metrics (clinics live, charts saved) once we have them.
 */
const CAPABILITY_HIGHLIGHTS = [
  { value: 'FDI 2-digit', label: 'Native odontogram', detail: 'Adult 32-tooth + Pedo deciduous' },
  { value: 'Role-scoped', label: 'Clinical workspaces', detail: 'Each team member sees the work they are assigned' },
  { value: 'Chairside', label: 'Continuity tools', detail: 'Recoverable drafts with visible save status' },
  { value: 'UPI · GST', label: 'Integer-paise billing', detail: 'No floating-point money bugs' },
];

const SEED_CHART: Record<number, ToothState> = {
  16: {
    toothId: 16,
    condition: 'CARIES',
    affectedSurfaces: ['O'],
    lastUpdated: '2026-09-18',
  },
  26: {
    toothId: 26,
    condition: 'COMPOSITE',
    affectedSurfaces: ['O'],
    lastUpdated: '2026-09-18',
  },
  46: {
    toothId: 46,
    condition: 'RCT',
    affectedSurfaces: [],
    lastUpdated: '2026-09-18',
  },
};

/**
 * AuraSmile OS marketing home — elevated design with rich hero visual,
 * animated stats, doctor testimonials, interactive live preview, and pricing tier cards.
 */
export const SellHomePage: React.FC = () => {
  const [chart, setChart] = useState<Record<number, ToothState>>(SEED_CHART);

  const handleUpdateTooth = useCallback((toothId: ToothId, next: ToothState) => {
    setChart((prev) => ({ ...prev, [toothId]: next }));
  }, []);

  const handleReset = useCallback(() => {
    setChart(SEED_CHART);
  }, []);

  return (
    <PublicShell>
      {/* Hero Section */}
      <section className="relative overflow-hidden pt-8 pb-16 sm:pt-14 sm:pb-24">
        {/* Glow backdrop */}
        <div
          className="pointer-events-none absolute -top-24 left-1/2 h-[500px] w-[900px] -translate-x-1/2 opacity-30 blur-3xl"
          style={{
            background:
              'radial-gradient(ellipse at center, rgba(13,115,119,0.35) 0%, rgba(20,184,166,0.15) 40%, transparent 70%)',
          }}
        />

        <div className="mx-auto max-w-6xl px-5">
          <div className="grid items-center gap-10 lg:grid-cols-12 lg:gap-8">
            {/* Left copy */}
            <div className="lg:col-span-7">
              <div className="inline-flex items-center gap-2 rounded-full border border-teal-200/80 bg-teal-50/90 px-3 py-1 text-xs font-semibold text-teal-900 shadow-2xs">
                <span className="flex h-2 w-2 rounded-full bg-teal-500 animate-pulse" />
                <span>AuraSmile OS 2.0 · Designed for Indian Multi-Specialty Clinics</span>
              </div>

              <h1 className="font-display mt-5 text-[2.2rem] font-extrabold leading-[1.08] tracking-[-0.035em] text-slate-900 sm:text-5xl lg:text-[3.25rem]">
                The Sovereign Dental Operating System for{' '}
                <span className="bg-gradient-to-r from-teal-700 via-teal-800 to-slate-900 bg-clip-text text-transparent">
                  Modern Clinics
                </span>
              </h1>

              <p className="mt-4 max-w-xl text-base leading-relaxed text-slate-600 sm:text-lg">
                Front desk seats the patient. Doctors treat only their assigned chair. Clinical case history,
                interactive FDI charting, Rx, digital consent, and UPI/GST billing on one unified workstation.
              </p>

              <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
                <Link
                  to="/signup"
                  className="tactile-btn inline-flex items-center justify-center gap-2 rounded-xl bg-[var(--color-brand)] px-6 py-3.5 text-sm font-bold text-white shadow-md shadow-teal-900/15 hover:bg-[var(--color-brand-hover)] active:scale-[0.97]"
                >
                  Create clinic (14-day free pilot)
                  <ArrowRight className="h-4 w-4" strokeWidth={2.5} />
                </Link>
                <Link
                  to="/app?demo=1&tab=operatory"
                  className="tactile-btn inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300/80 bg-white px-5 py-3.5 text-sm font-semibold text-slate-700 shadow-2xs hover:bg-slate-50 active:scale-[0.97]"
                >
                  <Activity className="h-4 w-4 text-teal-600" />
                  Explore workstation demo
                </Link>
              </div>

              {/* Honest early-stage framing — no invented ratings or endorsements */}
              <div className="mt-8 flex flex-wrap items-center gap-3 pt-4 border-t border-slate-200/80">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-teal-200 bg-teal-50 px-3 py-1 text-[11px] font-semibold text-teal-900">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  New · built with practising Indian dentists
                </span>
                <span className="text-[11px] leading-relaxed text-slate-500">
                  Try the full workstation in your browser — no sign-up, no card.
                </span>
              </div>
            </div>

            {/* Right hero visual mockup */}
            <div className="lg:col-span-5">
              <div className="relative mx-auto w-full max-w-md rounded-2xl border border-slate-200/90 bg-white/95 p-5 shadow-2xl backdrop-blur-md">
                {/* Window header */}
                <div className="flex items-center justify-between border-b border-slate-100 pb-3 mb-4">
                  <div className="flex items-center gap-2">
                    <span className="h-2.5 w-2.5 rounded-full bg-emerald-500 animate-pulse" />
                    <span className="font-mono text-xs font-bold text-slate-800">Operatory 1 · Preview</span>
                  </div>
                  <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-[10px] font-bold text-slate-600 border border-slate-200">
                    Sample UI
                  </span>
                </div>

                {/* Patient card */}
                <div className="rounded-xl border border-teal-100 bg-teal-50/50 p-3.5 mb-3.5">
                  <div className="flex items-center justify-between">
                    <div>
                      <h4 className="text-xs font-bold text-slate-900">Rajesh Sharma (48M)</h4>
                      <p className="font-mono text-[10px] text-slate-500">MRN: AS-2026-084 · Chair 1</p>
                    </div>
                    <span className="rounded-full bg-rose-50 border border-rose-200 px-2 py-0.5 text-[10px] font-bold text-rose-700">
                      Severe Molar Pain #16
                    </span>
                  </div>
                </div>

                {/* Micro Odontogram preview card */}
                <div className="space-y-2 rounded-xl border border-slate-100 bg-slate-50/70 p-3.5">
                  <div className="flex items-center justify-between text-[11px] font-semibold text-slate-700">
                    <span>FDI Tooth #16 · Maxillary Right First Molar</span>
                    <span className="font-mono text-[10px] text-teal-700">RCT In-Progress</span>
                  </div>
                  <div className="h-1.5 w-full bg-slate-200 rounded-full overflow-hidden">
                    <div className="h-full bg-teal-600 rounded-full w-3/4" />
                  </div>
                  <div className="grid grid-cols-3 gap-2 pt-2 text-[10px] font-mono">
                    <div className="rounded border border-slate-200/80 bg-white p-1.5 text-center">
                      <span className="block text-slate-400">Canals</span>
                      <span className="font-bold text-slate-800">MB1, MB2, DB, P</span>
                    </div>
                    <div className="rounded border border-slate-200/80 bg-white p-1.5 text-center">
                      <span className="block text-slate-400">Working L.</span>
                      <span className="font-bold text-slate-800">21.5 mm</span>
                    </div>
                    <div className="rounded border border-slate-200/80 bg-white p-1.5 text-center">
                      <span className="block text-slate-400">Estimate</span>
                      <span className="font-bold text-teal-800">₹8,500</span>
                    </div>
                  </div>
                </div>

                {/* Handoff pills */}
                <div className="mt-4 flex items-center justify-between pt-3 border-t border-slate-100 text-[11px]">
                  <span className="font-medium text-slate-500">Verified Protocol</span>
                  <div className="flex items-center gap-1.5 text-emerald-700 font-semibold">
                    <ShieldCheck className="h-3.5 w-3.5" />
                    <span>FDI-ready · clinic billing controls</span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Trust badges */}
          <ul className="mt-12 flex flex-wrap items-center justify-center gap-2.5">
            {MARKETING_TRUST_BADGES.map((badge) => (
              <li
                key={badge}
                className="rounded-lg border border-slate-200/90 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-2xs"
              >
                {badge}
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Capability highlights — what the product does (not invented adoption stats) */}
      <section className="border-y border-slate-200 bg-white">
        <div className="mx-auto max-w-6xl px-5 py-10">
          <div className="grid grid-cols-2 gap-6 md:grid-cols-4">
            {CAPABILITY_HIGHLIGHTS.map((item) => (
              <div key={item.label} className="text-center sm:text-left">
                <div className="font-display text-2xl font-extrabold text-teal-800 sm:text-3xl">
                  {item.value}
                </div>
                <div className="mt-0.5 text-xs font-bold text-slate-800">{item.label}</div>
                <div className="text-[11px] text-slate-500">{item.detail}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Interactive Odontogram Live Preview */}
      <section className="border-b border-slate-200 bg-[var(--color-canvas-deep)]">
        <div className="mx-auto max-w-6xl px-5 py-14 sm:py-16">
          <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[var(--color-brand)]">
                Chairside Live Preview
              </p>
              <h2 className="font-display mt-1 text-xl font-extrabold tracking-tight text-slate-900 sm:text-2xl">
                Tap any tooth surface. Chart without signing in.
              </h2>
            </div>
            <p className="max-w-md text-xs leading-relaxed text-slate-500">
              The exact SVG odontogram your doctors use at chairside — supporting adult 32-tooth and Pedo deciduous
              charts with multi-surface caries, fillings, and RCT tracking.
            </p>
          </div>
          <div className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-md">
            <Odontogram
              dentalChart={chart}
              onUpdateToothState={handleUpdateTooth}
              onResetChart={handleReset}
            />
          </div>
        </div>
      </section>

      {/* Specialties */}
      <section className="mx-auto max-w-6xl px-5 py-16 sm:py-20">
        <div className="text-center max-w-2xl mx-auto mb-12">
          <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[var(--color-brand)]">
            Multi-Specialty Depth
          </p>
          <h2 className="font-display mt-2 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
            Custom Workflows for Every Specialty On Your Floor
          </h2>
          <p className="mt-2.5 text-sm text-slate-600">
            Endodontists, Orthodontists, Oral Surgeons, and Pedodontists have entirely different chairside needs.
            AuraSmile OS tailors templates to the doctor&apos;s exact degree.
          </p>
        </div>

        <div className="grid gap-5 sm:grid-cols-2">
          {MARKETING_SPECIALTIES.map(({ icon: Icon, title, subtitle, body }) => (
            <div
              key={title}
              className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm transition-shadow hover:shadow-md"
            >
              <div className="flex items-start gap-3.5">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-teal-100 bg-teal-50 text-[var(--color-brand)]">
                  <Icon className="h-5 w-5" strokeWidth={1.75} />
                </span>
                <div className="min-w-0">
                  <h3 className="text-base font-bold text-slate-900">{title}</h3>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-teal-800">
                    {subtitle}
                  </p>
                  <p className="mt-2.5 text-xs leading-relaxed text-slate-600">{body}</p>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* What the pilot includes — real product promises, not invented quotes */}
      <section className="border-y border-slate-200 bg-slate-50/70">
        <div className="mx-auto max-w-6xl px-5 py-16 sm:py-20">
          <div className="text-center max-w-2xl mx-auto mb-12">
            <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[var(--color-brand)]">
              What your pilot includes
            </p>
            <h2 className="font-display mt-2 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
              Set up your clinic floor in an afternoon
            </h2>
            <p className="mt-2.5 text-sm text-slate-600">
              A 14-day writable pilot on your own clinic — no card, no setup fee. Here is what you
              get from day one.
            </p>
          </div>

          <div className="grid gap-6 md:grid-cols-3">
            {MARKETING_TRUST.map((line) => (
              <div
                key={line}
                className="flex items-start gap-3 rounded-2xl border border-slate-200/90 bg-white p-6 shadow-sm"
              >
                <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-[var(--color-brand)]" strokeWidth={1.75} />
                <p className="text-[13px] leading-relaxed text-slate-700">{line}</p>
              </div>
            ))}
          </div>

          <p className="mt-8 text-center text-[12px] text-slate-500">
            Early access — we are onboarding our first clinics now and build directly on their
            feedback.
          </p>
        </div>
      </section>

      {/* Comparison Table */}
      <section className="border-b border-slate-200 bg-white">
        <div className="mx-auto max-w-6xl px-5 py-16 sm:py-20">
          <div className="text-center max-w-2xl mx-auto mb-10">
            <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[var(--color-brand)]">
              Why Clinics Switch
            </p>
            <h2 className="font-display mt-2 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
              Paper Files & Generic Software Were Never Built for FDI Chairs
            </h2>
          </div>

          <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
            <table className="w-full min-w-[36rem] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50">
                  {MARKETING_COMPARISON.headers.map((h, i) => (
                    <th
                      key={h}
                      className={`px-4 py-3.5 font-bold ${
                        i === 3 ? 'text-teal-900 bg-teal-50/50' : 'text-slate-800'
                      }`}
                    >
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {MARKETING_COMPARISON.rows.map((row) => (
                  <tr key={row[0]} className="border-b border-slate-100 last:border-0 hover:bg-slate-50/50">
                    {row.map((cell, i) => (
                      <td
                        key={`${row[0]}-${i}`}
                        className={`px-4 py-3 ${
                          i === 0
                            ? 'font-semibold text-slate-800'
                            : i === 3
                            ? 'font-semibold text-teal-800 bg-teal-50/30'
                            : 'text-slate-600'
                        }`}
                      >
                        {i > 0 && i < 3 ? (
                          <span className="inline-flex items-center gap-1.5 text-slate-400">
                            <X className="h-3.5 w-3.5 text-slate-300" strokeWidth={2} />
                            {cell}
                          </span>
                        ) : i === 3 ? (
                          <span className="inline-flex items-center gap-1.5 text-teal-800">
                            <Check
                              className="h-3.5 w-3.5 text-teal-600"
                              strokeWidth={2.5}
                            />
                            {cell}
                          </span>
                        ) : (
                          cell
                        )}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* Pricing Cards Preview */}
      <section className="border-b border-slate-200 bg-slate-50/50">
        <div className="mx-auto max-w-6xl px-5 py-16 sm:py-20">
          <div className="text-center max-w-2xl mx-auto mb-12">
            <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[var(--color-brand)]">
              Transparent Pricing
            </p>
            <h2 className="font-display mt-2 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
              All Operatory Chairs Included. No Per-Doctor Surcharges.
            </h2>
            <p className="mt-2 text-xs text-slate-500">
              Start with a 14-day free pilot on your live clinic floor. No credit card required.
            </p>
          </div>

          <div className="grid gap-6 md:grid-cols-2 max-w-4xl mx-auto">
            {PRICING_TIERS.slice(0, 2).map((tier) => (
              <div
                key={tier.id}
                className={`relative flex flex-col justify-between rounded-2xl border p-7 shadow-sm bg-white ${
                  tier.id === 'growth'
                    ? 'border-teal-500 ring-2 ring-teal-500/20 shadow-md'
                    : 'border-slate-200'
                }`}
              >
                {tier.id === 'growth' && (
                  <span className="absolute -top-3 right-6 rounded-full bg-teal-700 px-3 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">
                    Most Popular
                  </span>
                )}
                <div>
                  <h3 className="font-display text-lg font-bold text-slate-900">{tier.name}</h3>
                  <p className="mt-1 text-xs text-slate-500">{tier.tagline}</p>
                  <div className="mt-4 flex items-baseline gap-1">
                    <span className="text-3xl font-extrabold text-slate-900">
                      {tier.priceAnnualInr != null ? `₹${tier.priceAnnualInr.toLocaleString('en-IN')}` : 'Custom'}
                    </span>
                    <span className="text-xs text-slate-500">{tier.periodAnnual}</span>
                  </div>

                  <ul className="mt-6 space-y-2.5 border-t border-slate-100 pt-5">
                    {tier.points.slice(0, 6).map((pt) => (
                      <li key={pt} className="flex items-start gap-2 text-xs text-slate-600">
                        <Check className="h-3.5 w-3.5 text-teal-600 shrink-0 mt-0.5" />
                        <span>{pt}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="mt-8 pt-4">
                  <Link
                    to="/signup"
                    className={`tactile-btn block w-full rounded-xl py-3 text-center text-xs font-bold transition-all ${
                      tier.id === 'growth'
                        ? 'bg-[var(--color-brand)] text-white hover:bg-[var(--color-brand-hover)] shadow-xs'
                        : 'border border-slate-200 bg-white text-slate-800 hover:bg-slate-50'
                    }`}
                  >
                    Start 14-day free pilot
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Close CTA */}
      <section className="bg-[var(--color-canvas)] pb-24 sm:pb-0">
        <div className="mx-auto flex max-w-6xl flex-col gap-6 px-5 py-14 sm:flex-row sm:items-center sm:justify-between sm:py-16">
          <div className="max-w-md">
            <h2 className="font-display text-xl font-extrabold tracking-tight text-slate-900 sm:text-2xl">
              Equip your clinic this week
            </h2>
            <p className="mt-2 text-xs leading-relaxed text-slate-600">
              14-day live pilot on your own floor. No setup fees, no consultant seat limits, and permanent data ownership.
            </p>
          </div>
          <div className="flex flex-col gap-3 sm:flex-row">
            <Link
              to="/signup"
              className="tactile-btn inline-flex items-center justify-center gap-2 rounded-xl bg-[var(--color-brand)] px-6 py-3.5 text-sm font-bold text-white hover:bg-[var(--color-brand-hover)] active:scale-[0.97]"
            >
              Create clinic
              <ArrowRight className="h-4 w-4" strokeWidth={2.5} />
            </Link>
            <Link
              to="/pricing"
              className="tactile-btn inline-flex items-center justify-center rounded-xl border border-slate-200 bg-white px-5 py-3.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 active:scale-[0.97]"
            >
              View detailed pricing
            </Link>
          </div>
        </div>
      </section>

      {/* Sticky mobile CTA */}
      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-200 bg-white/95 p-3 backdrop-blur-md sm:hidden">
        <div className="mx-auto flex max-w-6xl gap-2">
          <Link
            to="/signup"
            className="tactile-btn flex-1 inline-flex items-center justify-center rounded-lg bg-[var(--color-brand)] py-3 text-xs font-bold text-white active:scale-[0.97]"
          >
            Create clinic
          </Link>
          <Link
            to="/app?demo=1&tab=operatory"
            className="tactile-btn flex-1 inline-flex items-center justify-center rounded-lg border border-slate-200 bg-white py-3 text-xs font-semibold text-slate-700 active:scale-[0.97]"
          >
            View demo
          </Link>
        </div>
      </div>
    </PublicShell>
  );
};
