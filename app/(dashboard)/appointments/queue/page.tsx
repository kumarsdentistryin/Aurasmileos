'use client'

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { CalendarPlus, MessageCircle, RefreshCw } from 'lucide-react'
import { useClinicFormatters } from '@/components/i18n/clinic-locale-provider'
import { Button } from '@/components/ui/button'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  formatTime,
  getDoctorName,
  getPatientName,
} from '@/lib/appointment-utils'
import {
  buildArrivalWhatsAppMessage,
  buildVisitWhatsAppMessage,
  extractToothFromComplaint,
  suggestFeeInrForAppointmentType,
} from '@/lib/floor-board'
import {
  buildWhatsAppLink,
  buildWhatsAppReviewBoosterMessage,
} from '@/lib/whatsapp-utils'
import { cn } from '@/lib/utils'

interface Appointment {
  id: string
  appointmentNo: string
  scheduledDate: string
  scheduledTime: string
  duration: number
  chairNumber: number | null
  appointmentType: string
  status: string
  priority: string
  chiefComplaint: string | null
  checkedInAt: string | null
  waitTime: number | null
  patient: {
    id: string
    patientId: string
    firstName: string
    lastName: string
    phone: string
  }
  doctor: {
    id: string
    firstName: string
    lastName: string
    specialization: string | null
  }
}

interface Doctor {
  id: string
  firstName: string
  lastName: string
  specialization: string | null
}

type LaneId = 'arriving' | 'waiting' | 'inChair' | 'checkout'

const LANE_META: Record<
  LaneId,
  { title: string; empty: string; accent: string }
> = {
  arriving: {
    title: 'Arriving',
    empty: 'No one due yet',
    accent: 'border-t-slate-400',
  },
  waiting: {
    title: 'Waiting',
    empty: 'Waiting room clear',
    accent: 'border-t-amber-500',
  },
  inChair: {
    title: 'In chair',
    empty: 'No chair busy',
    accent: 'border-t-teal-600',
  },
  checkout: {
    title: 'Checkout',
    empty: 'No bills pending',
    accent: 'border-t-emerald-600',
  },
}

export default function QueueManagementPage() {
  const router = useRouter()
  const t = useTranslations('appointments.queue')
  const fmt = useClinicFormatters()
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [clinicName, setClinicName] = useState('Clinic')

  const [lanes, setLanes] = useState<Record<LaneId, Appointment[]>>({
    arriving: [],
    waiting: [],
    inChair: [],
    checkout: [],
  })

  const [doctors, setDoctors] = useState<Doctor[]>([])
  const [selectedDoctor, setSelectedDoctor] = useState('all')

  const fetchQueue = useCallback(async () => {
    try {
      const params = new URLSearchParams()
      if (selectedDoctor && selectedDoctor !== 'all') {
        params.append('doctorId', selectedDoctor)
      }

      const response = await fetch(`/api/appointments/today?${params}`)
      if (response.ok) {
        const data = await response.json()
        const queue = data.queue || {}
        setLanes({
          arriving: queue.upcoming || [],
          waiting: queue.waiting || [],
          inChair: queue.inProgress || [],
          checkout: queue.completed || [],
        })
      }
    } catch (error) {
      console.error('Error fetching queue:', error)
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }, [selectedDoctor])

  useEffect(() => {
    fetch('/api/settings/clinic')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        const name = d?.data?.name || d?.clinic?.name || d?.name
        if (name) setClinicName(name)
      })
      .catch(() => {})
  }, [])

  useEffect(() => {
    fetch('/api/staff/doctors')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.doctors) setDoctors(d.doctors)
      })
      .catch(() => {})
  }, [])

  useEffect(() => {
    fetchQueue()
    const interval = setInterval(fetchQueue, 30000)
    return () => clearInterval(interval)
  }, [fetchQueue])

  const runAction = async (id: string, action: () => Promise<void>) => {
    setBusyId(id)
    try {
      await action()
      await fetchQueue()
    } finally {
      setBusyId(null)
    }
  }

  const handleCheckIn = (id: string) =>
    runAction(id, async () => {
      await fetch(`/api/appointments/${id}/check-in`, { method: 'POST' })
    })

  const handleStart = (id: string) =>
    runAction(id, async () => {
      await fetch(`/api/appointments/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'IN_PROGRESS' }),
      })
    })

  const handleCheckout = (id: string) =>
    runAction(id, async () => {
      await fetch(`/api/appointments/${id}/check-out`, { method: 'POST' })
    })

  const openWhatsApp = (appointment: Appointment, kind: 'arrive' | 'visit' | 'review') => {
    const patientName = getPatientName(appointment.patient)
    const doctorName = getDoctorName(appointment.doctor)
    let message = ''
    switch (kind) {
      case 'arrive':
        message = buildArrivalWhatsAppMessage({
          clinicName,
          patientName,
          timeLabel: formatTime(appointment.scheduledTime),
          doctorName,
        })
        break
      case 'visit':
        message = buildVisitWhatsAppMessage({
          clinicName,
          patientName,
          complaint: appointment.chiefComplaint,
        })
        break
      case 'review':
        message = buildWhatsAppReviewBoosterMessage({
          clinicName,
          doctorName,
          patientName,
        })
        break
      default: {
        const _exhaustive: never = kind
        return _exhaustive
      }
    }
    window.open(buildWhatsAppLink(appointment.patient.phone, message), '_blank', 'noopener,noreferrer')
  }

  const totalOnFloor =
    lanes.arriving.length +
    lanes.waiting.length +
    lanes.inChair.length +
    lanes.checkout.length

  const today = fmt.formatDate(new Date(), {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  })

  const FloorCard = ({
    appointment,
    lane,
  }: {
    appointment: Appointment
    lane: LaneId
  }) => {
    const fee = suggestFeeInrForAppointmentType(appointment.appointmentType)
    const tooth = extractToothFromComplaint(appointment.chiefComplaint)
    const busy = busyId === appointment.id

    let primaryLabel = 'Open'
    let onPrimary: (() => void) | null = () =>
      router.push(`/patients/${appointment.patient.id}`)

    if (lane === 'arriving') {
      primaryLabel = 'Check in'
      onPrimary = () => handleCheckIn(appointment.id)
    } else if (lane === 'waiting') {
      primaryLabel = 'Start'
      onPrimary = () => handleStart(appointment.id)
    } else if (lane === 'inChair') {
      primaryLabel = 'Bill'
      onPrimary = () =>
        router.push(`/billing/invoices/new?patientId=${appointment.patient.id}`)
    } else if (lane === 'checkout') {
      primaryLabel = 'WhatsApp'
      onPrimary = () => openWhatsApp(appointment, 'visit')
    }

    return (
      <article
        className={cn(
          'rounded-lg border bg-background p-3.5',
          'transition-colors duration-150 hover:border-foreground/20'
        )}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="truncate font-medium text-foreground">
              {getPatientName(appointment.patient)}
            </p>
            <p className="mt-0.5 text-xs text-muted-foreground">
              {formatTime(appointment.scheduledTime)}
              {appointment.chairNumber ? ` · Chair ${appointment.chairNumber}` : ''}
              {` · ${getDoctorName(appointment.doctor)}`}
            </p>
          </div>
          {fee != null && (
            <p className="shrink-0 font-mono text-sm tabular-nums text-teal-700">
              ₹{fee.toLocaleString('en-IN')}
            </p>
          )}
        </div>

        <p className="mt-2 line-clamp-2 text-sm text-muted-foreground">
          {tooth ? <span className="mr-1.5 font-mono text-teal-700">{tooth}</span> : null}
          {(appointment.chiefComplaint ||
            appointment.appointmentType.replace(/_/g, ' ').toLowerCase()
          ).replace(/#\s*\d{1,2}\b\s*[—-]?\s*/g, '') || 'Visit'}
        </p>

        <div className="mt-3 flex flex-wrap items-center gap-2">
          <Button size="sm" className="h-8" disabled={busy} onClick={onPrimary || undefined}>
            {primaryLabel}
          </Button>

          {lane === 'inChair' && (
            <Button
              size="sm"
              variant="outline"
              className="h-8"
              disabled={busy}
              onClick={() => handleCheckout(appointment.id)}
            >
              Done
            </Button>
          )}

          {lane === 'arriving' && (
            <Button
              size="sm"
              variant="ghost"
              className="h-8 px-2 text-muted-foreground"
              onClick={() => openWhatsApp(appointment, 'arrive')}
            >
              <MessageCircle className="h-3.5 w-3.5" />
            </Button>
          )}

          {lane === 'checkout' && (
            <>
              <Button
                size="sm"
                variant="outline"
                className="h-8"
                onClick={() =>
                  router.push(`/billing/invoices/new?patientId=${appointment.patient.id}`)
                }
              >
                Bill
              </Button>
              <Button
                size="sm"
                variant="ghost"
                className="h-8 px-2 text-muted-foreground"
                onClick={() => openWhatsApp(appointment, 'review')}
              >
                Review
              </Button>
            </>
          )}

          <Button
            size="sm"
            variant="ghost"
            className="h-8 px-2 text-muted-foreground"
            onClick={() => router.push(`/patients/${appointment.patient.id}`)}
          >
            Chart
          </Button>
        </div>
      </article>
    )
  }

  return (
    <div className="page-container space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-medium uppercase tracking-[0.14em] text-muted-foreground">
            Floor
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight sm:text-3xl">Today</h1>
          <p className="mt-1 text-sm text-muted-foreground">{today}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Select value={selectedDoctor} onValueChange={setSelectedDoctor}>
            <SelectTrigger className="w-44">
              <SelectValue placeholder={t('allDoctors')} />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">{t('allDoctors')}</SelectItem>
              {doctors.map((doctor) => (
                <SelectItem key={doctor.id} value={doctor.id}>
                  Dr. {doctor.firstName} {doctor.lastName}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              setRefreshing(true)
              fetchQueue()
            }}
            disabled={refreshing}
          >
            <RefreshCw className={cn('h-4 w-4', refreshing && 'animate-spin')} />
          </Button>
          <Button asChild size="sm">
            <Link href="/appointments/new">
              <CalendarPlus className="mr-1.5 h-4 w-4" />
              Book
            </Link>
          </Button>
        </div>
      </div>

      {loading ? (
        <div className="flex h-48 items-center justify-center text-sm text-muted-foreground">
          Loading the floor…
        </div>
      ) : totalOnFloor === 0 ? (
        <div className="rounded-xl border border-dashed bg-muted/20 px-6 py-16 text-center">
          <p className="text-lg font-medium">Morning book is clear</p>
          <p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground">
            Put the first visit on the board — time, chair, complaint — and the floor will fill
            itself.
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
            <Button asChild>
              <Link href="/appointments/new">Book this morning</Link>
            </Button>
            <Button
              variant="outline"
              disabled={refreshing}
              onClick={async () => {
                setRefreshing(true)
                try {
                  const res = await fetch('/api/appointments/demo-morning', { method: 'POST' })
                  if (res.ok) await fetchQueue()
                } finally {
                  setRefreshing(false)
                }
              }}
            >
              Fill sample morning
            </Button>
          </div>
        </div>
      ) : (
        <div className="grid gap-4 lg:grid-cols-4">
          {(Object.keys(LANE_META) as LaneId[]).map((laneId) => {
            const meta = LANE_META[laneId]
            const items = lanes[laneId]
            return (
              <section
                key={laneId}
                className={cn(
                  'rounded-xl border border-t-2 bg-muted/30',
                  meta.accent
                )}
              >
                <header className="flex items-baseline justify-between px-3.5 py-3">
                  <h2 className="text-sm font-semibold">{meta.title}</h2>
                  <span className="font-mono text-xs tabular-nums text-muted-foreground">
                    {items.length}
                  </span>
                </header>
                <div className="space-y-2.5 px-2.5 pb-3">
                  {items.length === 0 ? (
                    <p className="px-1 py-8 text-center text-xs text-muted-foreground">
                      {meta.empty}
                    </p>
                  ) : (
                    items.map((apt) => (
                      <FloorCard key={apt.id} appointment={apt} lane={laneId} />
                    ))
                  )}
                </div>
              </section>
            )
          })}
        </div>
      )}
    </div>
  )
}
