'use client'

import { useCallback, useEffect, useState } from 'react'
import { useTranslations } from 'next-intl'
import { Button } from '@/components/ui/button'
import {
  Users,
  Calendar,
  Receipt,
  TrendingUp,
  AlertCircle,
  ArrowUpRight,
  Package,
  RefreshCw,
  CheckCircle2,
  Stethoscope,
  Clock3,
} from 'lucide-react'
import Link from 'next/link'
import {
  LineChart,
  Line,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from 'recharts'
import { InsightsPanel } from '@/components/ai/insights-panel'
import { CHART_COLORS } from '@/lib/chart-theme'
import { useClinicFormatters } from '@/components/i18n/clinic-locale-provider'
import { formatTime } from '@/lib/appointment-utils'
import { cn } from '@/lib/utils'
import { SpotlightCard, DotPattern, NumberTicker, BorderBeam } from '@/components/ui/enterprise-primitives'
import { BlurFade } from '@/components/magicui/blur-fade'
import { MagicCard } from '@/components/magicui/magic-card'

interface DashboardStats {
  overview: {
    totalPatients: number
    newPatientsThisMonth: number
    patientGrowth: number
    todayAppointments: number
    thisMonthAppointments: number
    appointmentGrowth: number
    pendingAppointments: number
    pendingAppointmentsToday: number
    completedAppointmentsToday: number
    thisMonthRevenue: number
    todayRevenue: number
    revenueGrowth: number
    pendingPayments: number
    totalRevenue: number
  }
  charts: {
    last7DaysRevenue: Array<{ date: string; revenue: number }>
    last6MonthsRevenue: Array<{ month: string; revenue: number }>
    appointmentsByStatus: Array<{ status: string; count: number }>
    topProcedures: Array<{ name: string; count: number; revenue: number }>
  }
  recentActivity: {
    upcomingAppointments: Array<{
      id: string
      patientName: string
      doctorName: string
      date: string
      time: string
      type: string
      status: string
    }>
    todayAppointments: Array<{
      id: string
      patientName: string
      doctorName: string
      time: string
      type: string
      status: string
    }>
    lowStockItems: Array<{
      id: string
      name: string
      currentStock: number
      minimumStock: number
      unit: string
    }>
  }
}

function KpiTile({
  label,
  value,
  rawValue,
  sub,
  icon: Icon,
  delay = 0,
  change,
  accent = false,
}: {
  label: string
  value: string
  rawValue?: number
  sub?: string
  icon: React.ElementType
  delay?: number
  change?: number
  accent?: boolean
}) {
  const isPositive = (change ?? 0) >= 0
  return (
    <BlurFade delay={delay} inView>
      <MagicCard
        className="group flex min-h-[8.5rem] flex-col justify-between rounded-xl border border-border bg-card shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition-shadow duration-200 hover:shadow-[0_4px_16px_rgba(15,23,42,0.08)]"
        gradientFrom="#0F4C81"
        gradientTo="#0d9488"
        gradientColor="#0F4C8110"
        gradientOpacity={0.6}
      >
        <div className="flex h-full flex-col justify-between gap-3 p-5">
          <div className="flex items-center justify-between gap-3">
            <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-slate-500">{label}</span>
            <div className={cn(
              "flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ring-1 ring-inset transition-colors",
              accent
                ? "bg-teal-50 text-teal-700 ring-teal-200/60 group-hover:bg-teal-100 group-hover:ring-teal-300/60"
                : "bg-slate-50 text-slate-600 ring-slate-200/80 group-hover:bg-primary/10 group-hover:text-primary group-hover:ring-primary/20"
            )}>
              <Icon className="h-4 w-4" aria-hidden="true" />
            </div>
          </div>
          <div>
            <p className="font-mono text-[1.6rem] font-bold leading-none tracking-tight text-slate-950 tabular-nums">
              {rawValue !== undefined ? (
                <NumberTicker
                  value={rawValue}
                  formatter={(n) => {
                    // Replace the numeric part inside value string with animated number
                    const rounded = Math.round(n)
                    if (value.startsWith('₹')) {
                      return `₹${rounded.toLocaleString('en-IN')}`
                    }
                    return rounded.toLocaleString('en-IN')
                  }}
                />
              ) : value}
            </p>
            <div className="mt-2 flex items-center gap-2">
              {sub && <p className="text-xs font-medium text-slate-500">{sub}</p>}
              {change !== undefined && (
                <span className={cn(
                  'inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 text-[10px] font-bold tracking-wide',
                  isPositive ? 'bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-200/60' : 'bg-red-50 text-red-600 ring-1 ring-inset ring-red-200/60'
                )}>
                  {isPositive ? '↑' : '↓'} {Math.abs(change).toFixed(1)}%
                </span>
              )}
            </div>
          </div>
        </div>
      </MagicCard>
    </BlurFade>
  )
}

function StatusChip({ status, label }: { status: string; label?: string }) {
  const map: Record<string, string> = {
    CONFIRMED: 'bg-blue-50 text-blue-800 border-blue-200',
    SCHEDULED: 'bg-slate-100 text-slate-700 border-slate-200',
    CHECKED_IN: 'bg-sky-50 text-sky-800 border-sky-200',
    IN_PROGRESS: 'bg-amber-50 text-amber-800 border-amber-200',
    COMPLETED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    CANCELLED: 'bg-rose-50 text-rose-700 border-rose-200',
    PENDING: 'bg-amber-50 text-amber-700 border-amber-200',
    NO_SHOW: 'bg-slate-100 text-slate-500 border-slate-200',
  }
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full border px-2.5 py-1 text-xs font-medium',
        map[status] || 'bg-slate-100 text-slate-500 border-slate-200'
      )}
    >
      {label || status.replace('_', ' ')}
    </span>
  )
}

export default function DashboardPage() {
  const t = useTranslations('dashboard')
  const tStatus = useTranslations('appointments.status')
  const { formatCurrency: fmtCurrency, formatNumber, formatDate } = useClinicFormatters()
  const [stats, setStats] = useState<DashboardStats | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const requestDashboardStats = useCallback(async () => {
    const response = await fetch('/api/dashboard/stats')
    if (!response.ok) throw new Error(t('failedSubtitle'))
    const data = await response.json()
    return data.data as DashboardStats
  }, [t])

  const fetchDashboardStats = useCallback(async () => {
    try {
      setLoading(true)
      setError(null)
      setStats(await requestDashboardStats())
    } catch (err) {
      console.error('Error fetching dashboard stats:', err)
      setError(err instanceof Error ? err.message : t('genericError'))
    } finally {
      setLoading(false)
    }
  }, [requestDashboardStats, t])

  useEffect(() => {
    let active = true
    const loadDashboardStats = async () => {
      try {
        const data = await requestDashboardStats()
        if (active) setStats(data)
      } catch (err) {
        console.error('Error fetching dashboard stats:', err)
        if (active) setError(err instanceof Error ? err.message : t('genericError'))
      } finally {
        if (active) setLoading(false)
      }
    }

    void loadDashboardStats()
    return () => {
      active = false
    }
  }, [requestDashboardStats, t])

  const formatCurrency = (amount: number) => fmtCurrency(amount, { maximumFractionDigits: 0 })

  if (loading) {
    return (
      <div className="page-container space-y-6" aria-busy="true">
        <div className="h-52 animate-pulse rounded-2xl bg-slate-200" />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="h-32 animate-pulse rounded-xl border border-slate-200 bg-white"
            />
          ))}
        </div>
        <div className="h-80 animate-pulse rounded-xl border border-slate-200 bg-white" />
      </div>
    )
  }

  if (error || !stats) {
    return (
      <div className="page-container">
        <div
          role="alert"
          className="flex flex-col gap-4 rounded-lg border border-red-200 bg-red-50 p-4 sm:flex-row sm:items-center"
        >
          <AlertCircle className="h-5 w-5 shrink-0 text-red-600" aria-hidden="true" />
          <div className="min-w-0">
            <p className="text-sm font-semibold text-red-800">{t('failedSubtitle')}</p>
            <p className="mt-1 wrap-break-word text-sm text-red-700">{error}</p>
          </div>
          <Button
            variant="outline"
            className="min-h-11 w-full gap-2 border-red-300 bg-white text-sm text-red-800 hover:bg-red-100 sm:ml-auto sm:w-auto"
            onClick={fetchDashboardStats}
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            {t('retry')}
          </Button>
        </div>
      </div>
    )
  }

  const { overview, charts, recentActivity } = stats
  const todayAppointmentIds = new Set(
    recentActivity.todayAppointments.map((appointment) => appointment.id)
  )
  const upcomingAppointments = recentActivity.upcomingAppointments.filter(
    (appointment) => !todayAppointmentIds.has(appointment.id)
  )
  const today = new Date().toLocaleDateString('en-IN', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'Asia/Kolkata',
  })

  return (
    <div className="min-h-full bg-[#F8FAFC]">
      <div className="page-container space-y-6">
        <BlurFade delay={0.02} inView={false}>
        <section className="relative overflow-hidden rounded-xl border border-slate-200/80 bg-white shadow-[0_1px_3px_rgba(15,23,42,0.04)]">
          <BorderBeam colorFrom="#0F4C81" colorTo="#134E5E" size={200} duration={12} />
          <DotPattern className="mask-[radial-gradient(ellipse_at_right,white,transparent_70%)] opacity-50" />
          <div className="relative z-10 grid gap-6 p-6 sm:p-7 lg:grid-cols-[minmax(0,1fr)_minmax(290px,0.68fr)] lg:items-center">
            <div>
              <div className="flex max-w-xl items-center justify-between gap-3">
                <p className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-3 py-1 font-mono text-[11px] font-semibold uppercase tracking-wider text-slate-600">
                  <Calendar className="h-3.5 w-3.5 text-teal-600" aria-hidden="true" />
                  {today}
                </p>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={t('refresh')}
                  className="h-9 w-9 text-slate-400 hover:bg-slate-100 hover:text-slate-900"
                  onClick={fetchDashboardStats}
                >
                  <RefreshCw className="h-4 w-4" aria-hidden="true" />
                </Button>
              </div>
              <h1 className="mt-4 text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl">
                {t('todayHeadline')}
              </h1>
              <p className="mt-1.5 max-w-xl text-sm leading-relaxed text-slate-500">
                {t('welcomeSubtitle')}
              </p>
              <div className="mt-5 flex flex-wrap gap-2.5">
                <Link href="/appointments/queue">
                  <Button className="min-h-10 gap-2 bg-slate-950 px-4 text-xs font-semibold uppercase tracking-wider text-white hover:bg-teal-700 shadow-xs">
                    {t('openTodayQueue')}
                    <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Button>
                </Link>
                <Link href="/appointments/new">
                  <Button
                    variant="outline"
                    className="min-h-10 gap-2 border-slate-200 bg-white px-4 text-xs font-semibold uppercase tracking-wider text-slate-700 hover:bg-slate-50 hover:text-slate-950"
                  >
                    <Calendar className="h-3.5 w-3.5 text-teal-600" aria-hidden="true" />
                    {t('bookAppointment')}
                  </Button>
                </Link>
                <Link
                  href="/patients/new"
                  className="inline-flex min-h-10 items-center gap-2 rounded-md border border-transparent px-3 text-xs font-semibold uppercase tracking-wider text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                >
                  <Users className="h-3.5 w-3.5" aria-hidden="true" />
                  {t('addPatient')}
                </Link>
              </div>
            </div>

            <div className="rounded-xl border border-slate-200/90 bg-slate-50/80 p-5 backdrop-blur-xs">
              <div className="flex items-center justify-between gap-3">
                <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-slate-500">
                  {t('todayAppointments')}
                </p>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-teal-50 px-2 py-0.5 font-mono text-[10px] font-semibold text-teal-700 ring-1 ring-inset ring-teal-600/20">
                  <span className="h-1.5 w-1.5 rounded-full bg-teal-500 animate-pulse" />
                  OPERATORY
                </span>
              </div>
              <p className="mt-3 font-mono text-4xl font-bold leading-none tracking-tight text-slate-950 tabular-nums">
                <NumberTicker value={overview.todayAppointments} />
              </p>
              <p className="mt-3 text-xs font-medium text-slate-500">
                {t('completedPending', {
                  completed: formatNumber(overview.completedAppointmentsToday),
                  pending: formatNumber(overview.pendingAppointmentsToday),
                })}
              </p>
              <div className="mt-4 border-t border-slate-200/80 pt-4">
                <p className="text-[10px] font-semibold uppercase tracking-[0.06em] text-slate-400">Today&apos;s Collection</p>
                <p className="mt-1 font-mono text-xl font-bold tracking-tight text-slate-800 tabular-nums">
                  <NumberTicker value={overview.todayRevenue} formatter={(n) => `₹${Math.round(n).toLocaleString('en-IN')}`} />
                </p>
              </div>
            </div>
          </div>
        </section>
        </BlurFade>

        <BlurFade delay={0.2} inView>
        <section
          aria-labelledby="today-schedule-title"
          className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm"
        >
          <div className="flex flex-col gap-3 border-b border-slate-200 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="flex items-center gap-2">
                <h2 id="today-schedule-title" className="ui-section-label">
                  {t('todayScheduleTitle')}
                </h2>
                <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600">
                  {formatNumber(overview.todayAppointments)}
                </span>
              </div>
              <p className="mt-1 text-sm text-slate-500">{t('todayScheduleSubtitle')}</p>
            </div>
          </div>

          {recentActivity.todayAppointments.length > 0 ? (
            <div className="divide-y divide-slate-100">
              {recentActivity.todayAppointments.map((appointment) => (
                <Link
                  key={appointment.id}
                  href={`/appointments/${appointment.id}`}
                  className="group flex flex-col gap-3 px-5 py-4 transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex min-w-0 items-center gap-4">
                    <div className="flex w-20 shrink-0 flex-col items-center gap-1 rounded-lg bg-slate-50 px-2 py-2 text-slate-700 group-hover:bg-primary/5 group-hover:text-primary">
                      <Clock3 className="h-3.5 w-3.5" aria-hidden="true" />
                      <time className="font-mono text-xs font-semibold tabular-nums">
                        {formatTime(appointment.time)}
                      </time>
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-slate-900">
                        {appointment.patientName}
                      </p>
                      <p className="mt-1 truncate text-sm text-slate-500">
                        {appointment.doctorName}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 pl-24 sm:pl-0">
                    <StatusChip
                      status={appointment.status}
                      label={
                        tStatus.has(appointment.status)
                          ? tStatus(appointment.status)
                          : appointment.status.replace('_', ' ')
                      }
                    />
                    <ArrowUpRight
                      className="h-4 w-4 text-slate-400 transition-colors group-hover:text-primary"
                      aria-hidden="true"
                    />
                  </div>
                </Link>
              ))}
            </div>
          ) : (
            <div className="flex flex-col items-center px-5 py-10 text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 text-primary">
                <Calendar className="h-5 w-5" aria-hidden="true" />
              </div>
              <h3 className="mt-4 text-sm font-semibold text-slate-900">
                {t('noTodayAppointments')}
              </h3>
              <p className="mt-1 max-w-md text-sm text-slate-500">{t('noTodayAppointmentsBody')}</p>
              <Link href="/appointments/new" className="mt-4">
                <Button className="min-h-11 gap-2 px-4">
                  <Calendar className="h-4 w-4" aria-hidden="true" />
                  {t('bookAppointment')}
                </Button>
              </Link>
            </div>
          )}
        </section>
        </BlurFade>

        <BlurFade delay={0.25} inView>
        <section aria-labelledby="practice-snapshot-title">
          <div className="mb-3">
            <h2 id="practice-snapshot-title" className="ui-section-label">
              {t('practiceSnapshot')}
            </h2>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <KpiTile
              label={t('totalPatients')}
              value={formatNumber(overview.totalPatients)}
              rawValue={overview.totalPatients}
              icon={Users}
              delay={0}
            />
            <KpiTile
              label={t('newPatientsThisMonth')}
              value={formatNumber(overview.newPatientsThisMonth)}
              rawValue={overview.newPatientsThisMonth}
              icon={Stethoscope}
              change={overview.patientGrowth}
              delay={0.05}
            />
            <KpiTile
              label={t('thisMonthRevenue')}
              value={formatCurrency(overview.thisMonthRevenue)}
              rawValue={overview.thisMonthRevenue}
              sub={t('revenueToday', { amount: formatCurrency(overview.todayRevenue) })}
              icon={TrendingUp}
              change={overview.revenueGrowth}
              delay={0.1}
              accent
            />
            <KpiTile
              label={t('pendingPayments')}
              value={formatCurrency(overview.pendingPayments)}
              rawValue={overview.pendingPayments}
              sub={t('outstandingReceivables')}
              icon={Receipt}
              delay={0.15}
            />
          </div>
        </section>
        </BlurFade>

        <BlurFade delay={0.3} inView>
        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
          <InsightsPanel />
        </section>
        </BlurFade>

        <BlurFade delay={0.35} inView>
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-5 lg:gap-5">
          <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm lg:col-span-3">
            <div className="border-b border-slate-200 px-5 py-4">
              <h2 className="ui-section-label">{t('revenueOverview')}</h2>
              <p className="mt-1 text-sm text-slate-500">{t('last7Days')}</p>
            </div>
            <div className="p-4 sm:p-5">
              {charts.last7DaysRevenue.length > 0 ? (
                <ResponsiveContainer width="100%" height={220}>
                  <LineChart data={charts.last7DaysRevenue}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis
                      dataKey="date"
                      tick={{ fontSize: 12, fill: '#64748b' }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      tick={{ fontSize: 12, fill: '#64748b' }}
                      axisLine={false}
                      tickLine={false}
                      tickFormatter={(v) => `₹${(v / 1000).toFixed(0)}k`}
                    />
                    <Tooltip
                      formatter={(v) => [v != null ? formatCurrency(Number(v)) : '', t('revenue')]}
                      contentStyle={{
                        fontSize: 13,
                        border: '1px solid #e2e8f0',
                        borderRadius: 10,
                        boxShadow: '0 8px 24px rgb(15 23 42 / 0.08)',
                      }}
                    />
                    <Line
                      type="monotone"
                      dataKey="revenue"
                      stroke="#0F4C81"
                      strokeWidth={2.5}
                      dot={{ r: 3, fill: '#0F4C81', strokeWidth: 0 }}
                      activeDot={{ r: 4 }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              ) : (
                <div className="flex h-55 items-center justify-center rounded-lg bg-slate-50 text-sm text-slate-500">
                  {t('noRevenueData')}
                </div>
              )}
            </div>
          </section>

          <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm lg:col-span-2">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <div>
                <h2 className="ui-section-label">
                  {t('upcomingAppointments')}
                </h2>
                <p className="mt-1 text-sm text-slate-500">{t('next5')}</p>
              </div>
              <Link href="/appointments">
                <Button
                  variant="ghost"
                  className="min-h-11 gap-1 px-3 text-sm text-primary hover:bg-primary/5 hover:text-primary"
                >
                  {t('viewAllAppointments')}
                  <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                </Button>
              </Link>
            </div>
            <div className="divide-y divide-slate-100">
              {upcomingAppointments.length > 0 ? (
                upcomingAppointments.map((appointment) => (
                  <Link
                    key={appointment.id}
                    href={`/appointments/${appointment.id}`}
                    className="flex items-start gap-3 px-5 py-4 transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary"
                  >
                    <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                      <Stethoscope className="h-4 w-4" aria-hidden="true" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-slate-900">
                        {appointment.patientName}
                      </p>
                      <p className="mt-1 truncate text-sm text-slate-500">
                        {appointment.doctorName}
                      </p>
                      <div className="mt-2 flex flex-wrap items-center gap-2">
                        <span className="text-xs tabular-nums text-slate-600">
                          {formatDate(appointment.date)} · {formatTime(appointment.time)}
                        </span>
                        <StatusChip
                          status={appointment.status}
                          label={
                            tStatus.has(appointment.status)
                              ? tStatus(appointment.status)
                              : appointment.status.replace('_', ' ')
                          }
                        />
                      </div>
                    </div>
                  </Link>
                ))
              ) : (
                <div className="px-5 py-10 text-center text-sm text-slate-500">
                  {t('noUpcoming')}
                </div>
              )}
            </div>
          </section>
        </div>
        </BlurFade>

        <BlurFade delay={0.4} inView>
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3 lg:gap-5">
          <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
            <div className="border-b border-slate-200 px-5 py-4">
              <h2 className="ui-section-label">
                {t('appointmentsByStatus')}
              </h2>
              <p className="mt-1 text-sm text-slate-500">{t('thisMonthDistribution')}</p>
            </div>
            <div className="p-5">
              {charts.appointmentsByStatus.length > 0 ? (
                <ResponsiveContainer width="100%" height={190}>
                  <PieChart>
                    <Pie
                      data={charts.appointmentsByStatus}
                      cx="50%"
                      cy="50%"
                      innerRadius={50}
                      outerRadius={70}
                      paddingAngle={2}
                      dataKey="count"
                      nameKey="status"
                    >
                      {charts.appointmentsByStatus.map((_, index) => (
                        <Cell
                          key={`cell-${index}`}
                          fill={CHART_COLORS[index % CHART_COLORS.length]}
                        />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={{
                        fontSize: 13,
                        border: '1px solid #e2e8f0',
                        borderRadius: 10,
                        boxShadow: '0 8px 24px rgb(15 23 42 / 0.08)',
                      }}
                    />
                    <Legend
                      wrapperStyle={{ fontSize: 12 }}
                      formatter={(value) =>
                        tStatus.has(String(value))
                          ? tStatus(String(value))
                          : String(value).replace('_', ' ')
                      }
                    />
                  </PieChart>
                </ResponsiveContainer>
              ) : (
                <div className="flex h-45 items-center justify-center rounded-lg bg-slate-50 text-sm text-slate-500">
                  {t('noAppointmentData')}
                </div>
              )}
            </div>
          </section>

          <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
            <div className="border-b border-slate-200 px-5 py-4">
              <h2 className="ui-section-label">{t('topProcedures')}</h2>
              <p className="mt-1 text-sm text-slate-500">{t('mostCommon')}</p>
            </div>
            <div className="p-5">
              {charts.topProcedures.length > 0 ? (
                <ResponsiveContainer width="100%" height={190}>
                  <BarChart data={charts.topProcedures} layout="vertical">
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
                    <XAxis
                      type="number"
                      tick={{ fontSize: 12, fill: '#64748b' }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      type="category"
                      dataKey="name"
                      width={100}
                      tick={{ fontSize: 12, fill: '#475569' }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      contentStyle={{
                        fontSize: 13,
                        border: '1px solid #e2e8f0',
                        borderRadius: 10,
                        boxShadow: '0 8px 24px rgb(15 23 42 / 0.08)',
                      }}
                    />
                    <Bar dataKey="count" fill="#0F4C81" radius={[0, 5, 5, 0]} barSize={14} />
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <div className="flex h-45 items-center justify-center rounded-lg bg-slate-50 text-sm text-slate-500">
                  {t('noProcedureData')}
                </div>
              )}
            </div>
          </section>

          <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <div>
                <h2 className="ui-section-label">{t('lowStockAlerts')}</h2>
                <p className="mt-1 text-sm text-slate-500">{t('belowMinimum')}</p>
              </div>
              {recentActivity.lowStockItems.length > 0 && (
                <span className="rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-xs font-medium text-amber-800">
                  {recentActivity.lowStockItems.length} {t('items')}
                </span>
              )}
            </div>
            <div className="divide-y divide-slate-100">
              {recentActivity.lowStockItems.length > 0 ? (
                recentActivity.lowStockItems.map((item) => (
                  <div key={item.id} className="flex items-center justify-between gap-4 px-5 py-4">
                    <div>
                      <p className="text-sm font-medium text-slate-800">{item.name}</p>
                      <p className="mt-1 text-xs text-slate-500">
                        {t('minStock', { min: item.minimumStock, unit: item.unit })}
                      </p>
                    </div>
                    <span className="text-sm font-semibold tabular-nums text-rose-700">
                      {item.currentStock} {item.unit}
                    </span>
                  </div>
                ))
              ) : (
                <div className="flex flex-col items-center gap-2 px-5 py-10 text-center">
                  <CheckCircle2 className="h-5 w-5 text-emerald-600" aria-hidden="true" />
                  <p className="text-sm text-slate-600">{t('allInStock')}</p>
                </div>
              )}
            </div>
            <div className="border-t border-slate-200 p-4">
              <Link href="/inventory">
                <Button
                  variant="outline"
                  className="min-h-11 w-full border-slate-300 text-sm text-slate-700"
                >
                  <Package className="mr-2 h-4 w-4" aria-hidden="true" />
                  {t('viewInventory')}
                </Button>
              </Link>
            </div>
          </section>
        </div>
        </BlurFade>
      </div>
    </div>
  )
}
