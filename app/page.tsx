import Link from 'next/link'
import { Activity, ArrowRight } from 'lucide-react'
import { getServerSession } from '@/lib/auth'
import { redirect } from 'next/navigation'

const TODAY_PREVIEW = [
  {
    lane: 'Arriving',
    time: '11:30',
    name: 'Aarav Patel',
    detail: '#84 · Child check-up',
    fee: '₹800',
    action: 'Check in',
  },
  {
    lane: 'Waiting',
    time: '10:30',
    name: 'Priya Sundaram',
    detail: '#21 · Anterior composite',
    fee: '₹2,500',
    action: 'Start',
  },
  {
    lane: 'In chair',
    time: '10:00',
    name: 'Rajesh Sharma',
    detail: '#16 · RCT start',
    fee: '₹8,500',
    action: 'Bill',
  },
  {
    lane: 'Checkout',
    time: '09:00',
    name: 'Sunita Devi',
    detail: '#46 · Implant review',
    fee: '₹1,800',
    action: 'WhatsApp',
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
    redirect('/appointments/queue')
  }

  return (
    <div className="min-h-screen bg-[#F7F8FA] text-slate-950 antialiased">
      <header className="border-b border-slate-200/80 bg-[#F7F8FA]/90 backdrop-blur-sm">
        <div className="mx-auto flex h-14 max-w-5xl items-center justify-between px-5 sm:px-8">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-md bg-teal-800 text-white">
              <Activity className="h-4 w-4" aria-hidden="true" />
            </div>
            <span className="text-sm font-semibold tracking-tight">AuraSmile OS</span>
          </Link>
          <div className="flex items-center gap-2">
            <Link
              href="/login"
              className="rounded-md px-3 py-2 text-sm font-medium text-slate-700 transition-colors duration-150 hover:bg-white"
            >
              Sign in
            </Link>
            <Link
              href="/signup"
              className="rounded-md bg-teal-800 px-3.5 py-2 text-sm font-medium text-white transition-colors duration-150 hover:bg-teal-900"
            >
              Start trial
            </Link>
          </div>
        </div>
      </header>

      <main>
        <section className="mx-auto grid max-w-5xl gap-12 px-5 py-16 sm:px-8 lg:grid-cols-[1.05fr_0.95fr] lg:items-center lg:py-24">
          <div>
            <p className="text-xs font-medium uppercase tracking-[0.16em] text-teal-800">
              AuraSmile OS
            </p>
            <h1 className="mt-4 text-4xl font-semibold tracking-tight text-slate-950 sm:text-5xl sm:leading-[1.1]">
              The morning book for a 1–3 chair clinic.
            </h1>
            <p className="mt-5 max-w-md text-base leading-relaxed text-slate-600">
              Arriving, waiting, in chair, checkout — then Rx, bill, and WhatsApp without leaving
              the visit.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link
                href="/signup"
                className="inline-flex items-center gap-2 rounded-md bg-teal-800 px-5 py-2.5 text-sm font-medium text-white transition-colors duration-150 hover:bg-teal-900"
              >
                Start free trial
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/login"
                className="inline-flex items-center rounded-md border border-slate-300 bg-white px-5 py-2.5 text-sm font-medium text-slate-800 transition-colors duration-150 hover:bg-slate-50"
              >
                Sign in
              </Link>
            </div>
            <p className="mt-6 text-xs text-slate-500">FDI charting · GST invoices · UPI · WhatsApp care</p>
          </div>

          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-[0_12px_40px_rgba(15,23,42,0.06)]">
            <div className="flex items-baseline justify-between border-b border-slate-100 px-5 py-4">
              <div>
                <p className="text-xs font-medium uppercase tracking-[0.14em] text-slate-500">
                  Floor
                </p>
                <p className="mt-0.5 text-sm font-semibold text-slate-950">Today</p>
              </div>
              <p className="text-xs text-slate-500">Product preview</p>
            </div>
            <ul className="divide-y divide-slate-100">
              {TODAY_PREVIEW.map((row) => (
                <li key={row.name} className="flex items-start justify-between gap-3 px-5 py-3.5">
                  <div className="min-w-0">
                    <p className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
                      {row.lane} · {row.time}
                    </p>
                    <p className="mt-0.5 truncate text-sm font-medium text-slate-950">{row.name}</p>
                    <p className="mt-0.5 text-xs text-slate-500">
                      <span className="font-mono text-teal-800">
                        {row.detail.split(' · ')[0]}
                      </span>
                      {' · '}
                      {row.detail.split(' · ').slice(1).join(' · ')}
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="font-mono text-sm tabular-nums text-teal-800">{row.fee}</p>
                    <p className="mt-1 text-[11px] font-medium text-slate-500">{row.action}</p>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className="border-t border-slate-200 bg-white">
          <div className="mx-auto flex max-w-5xl flex-col gap-6 px-5 py-12 sm:flex-row sm:items-center sm:justify-between sm:px-8">
            <div>
              <h2 className="text-lg font-semibold text-slate-950">Built for the Indian desk</h2>
              <p className="mt-1 max-w-lg text-sm text-slate-600">
                Clinical English on screen. Namaste on WhatsApp. Rupees, GST, and UPI where money
                happens.
              </p>
            </div>
            <p className="font-mono text-sm text-slate-700">₹499 / month · all features</p>
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-200 bg-[#F7F8FA]">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-5 py-6 text-xs text-slate-500 sm:px-8">
          <span>AuraSmile OS</span>
          <Link href="/login" className="hover:text-slate-800">
            Sign in
          </Link>
        </div>
      </footer>
    </div>
  )
}
