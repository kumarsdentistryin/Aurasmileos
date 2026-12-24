const LANES = [
  {
    title: 'Arriving',
    dot: 'bg-slate-400',
    count: 1,
    visits: [
      {
        time: '11:30',
        patient: 'Aarav Patel',
        meta: 'Chair 2 · Dr. Mehta',
        tooth: '#84',
        detail: 'Child check-up',
        fee: '₹800',
        action: 'Check in',
      },
    ],
  },
  {
    title: 'Waiting',
    dot: 'bg-amber-500',
    count: 2,
    visits: [
      {
        time: '10:30',
        patient: 'Priya Sundaram',
        meta: 'Chair 1 · Dr. Nair',
        tooth: '#21',
        detail: 'Composite',
        fee: '₹2,500',
        action: 'Start',
      },
      {
        time: '10:45',
        patient: 'Kavya Reddy',
        meta: 'Chair 1 · Dr. Nair',
        tooth: '#36',
        detail: 'Scaling',
        fee: '₹1,200',
        action: 'Start',
      },
    ],
  },
  {
    title: 'In chair',
    dot: 'bg-teal-700',
    count: 1,
    visits: [
      {
        time: '10:00',
        patient: 'Rajesh Sharma',
        meta: 'Chair 2 · Dr. Mehta',
        tooth: '#16',
        detail: 'RCT start',
        fee: '₹8,500',
        action: 'Bill',
      },
    ],
  },
  {
    title: 'Checkout',
    dot: 'bg-emerald-600',
    count: 1,
    visits: [
      {
        time: '09:00',
        patient: 'Sunita Devi',
        meta: 'Chair 3 · Dr. Mehta',
        tooth: '#46',
        detail: 'Implant review',
        fee: '₹1,800',
        action: 'WhatsApp',
      },
    ],
  },
] as const

function VisitCard({
  time,
  patient,
  meta,
  tooth,
  detail,
  fee,
  action,
}: (typeof LANES)[number]['visits'][number]) {
  return (
    <article className="border-b border-slate-200/80 bg-white px-3 py-3 last:border-b-0">
      <div className="flex items-start gap-3">
        <time className="w-12 shrink-0 pt-0.5 font-mono text-[12px] tabular-nums text-slate-500">
          {time}
        </time>
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="text-[14px] font-medium leading-5 text-slate-900">
                {patient}
              </p>
              <p className="mt-0.5 truncate text-[12px] leading-4 text-slate-500">{meta}</p>
            </div>
            <p className="shrink-0 font-mono text-[13px] tabular-nums text-teal-800">{fee}</p>
          </div>
          <p className="mt-2 line-clamp-2 text-[13px] leading-5 text-slate-600">
            <span className="mr-1.5 font-mono text-[12px] font-medium text-teal-800">{tooth}</span>
            {detail}
          </p>
          <div className="mt-3">
            <span className="inline-flex h-8 items-center rounded-md bg-slate-900 px-3 text-[12px] font-medium text-white">
              {action}
            </span>
          </div>
        </div>
      </div>
    </article>
  )
}

/** Marketing preview of the real Today patient queue. */
export function HomeFloorPreview() {
  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-[0_8px_30px_rgba(15,23,42,0.06)]">
      <header className="border-b border-slate-200/80 bg-white px-4 py-4 sm:px-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <p className="text-[28px] font-medium tracking-tight text-slate-900">Today</p>
              <p className="text-[13px] text-slate-500">Sample clinic · Illustrative data (3 chairs)</p>
            </div>
            <p className="mt-1 text-[13px] text-slate-500">
              5 patients today
              <span className="mx-1.5 text-slate-300">·</span>
              1 in chair
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="hidden items-center gap-3 rounded-md border border-slate-200 bg-slate-50 px-3 py-1.5 text-[12px] text-slate-600 sm:flex">
              {LANES.map((lane) => (
                <span key={lane.title} className="inline-flex items-center gap-1.5">
                  <span className={`h-1.5 w-1.5 rounded-full ${lane.dot}`} />
                  <span className="font-mono tabular-nums text-slate-800">{lane.count}</span>
                  <span className="text-slate-400">{lane.title}</span>
                </span>
              ))}
            </div>
            <span className="inline-flex h-9 items-center rounded-md bg-slate-900 px-3 text-[13px] font-medium text-white">
              Book
            </span>
          </div>
        </div>
      </header>

      <div className="bg-[#F4F6F8] p-4 sm:p-5">
        <div className="grid grid-cols-1 gap-3 min-[520px]:grid-cols-2 lg:grid-cols-4 lg:items-stretch">
          {LANES.map((lane) => (
            <section
              key={lane.title}
              className="flex min-h-100 flex-col overflow-hidden rounded-xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)]"
            >
              <header className="flex items-center justify-between border-b border-slate-200/80 px-3 py-2.5">
                <div className="flex items-center gap-2">
                  <span className={`h-2 w-2 rounded-full ${lane.dot}`} aria-hidden />
                  <h3 className="text-[13px] font-medium text-slate-900">{lane.title}</h3>
                </div>
                <span className="rounded-md bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] tabular-nums text-slate-600">
                  {lane.count}
                </span>
              </header>
              <div className="flex-1">
                {lane.visits.map((visit) => (
                  <VisitCard key={visit.patient} {...visit} />
                ))}
              </div>
            </section>
          ))}
        </div>
      </div>
    </div>
  )
}
