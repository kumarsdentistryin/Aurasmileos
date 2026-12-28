'use client'

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { CalendarPlus, MessageCircle, RefreshCw } from 'lucide-react'
import { useClinicFormatters } from '@/components/i18n/clinic-locale-provider'
import { useSession } from '@/lib/auth-client'
import { MONEY_ROLES } from '@/lib/roles'
import { useToast } from '@/hooks/use-toast'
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
  complaintWithoutTooth,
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

const LANE_ORDER: LaneId[] = ['arriving', 'waiting', 'inChair', 'checkout']

const LANE_META: Record<
  LaneId,
  { title: string; empty: string; dot: string }
> = {
  arriving: {
    title: 'Arriving',
    empty: 'No one due',
    dot: 'bg-slate-400',
  },
  waiting: {
    title: 'Waiting',
    empty: 'Room clear',
    dot: 'bg-amber-500',
  },
  inChair: {
    title: 'In chair',
    empty: 'Chair free',
    dot: 'bg-teal-700',
  },
  checkout: {
    title: 'Checkout',
    empty: 'Nothing to bill',
    dot: 'bg-emerald-600',
  },
}

function complaintLabel(appointment: Appointment) {
  const fallback = appointment.appointmentType.replace(/_/g, ' ').toLowerCase()
  return complaintWithoutTooth(appointment.chiefComplaint, fallback || 'Visit')
}

export default function QueueManagementPage() {
  const router = useRouter()
  const t = useTranslations('appointments.queue')
  const fmt = useClinicFormatters()
  const { toast } = useToast()
  const { data: session } = useSession()
  const role = (session?.user as { role?: string } | undefined)?.role
  const canBill = !!role && (MONEY_ROLES as readonly string[]).includes(role)
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [openVisit, setOpenVisit] = useState<{
    appointment: Appointment
    lane: LaneId
  } | null>(null)
  const [billAmount, setBillAmount] = useState('')
  const [billing, setBilling] = useState(false)
  // Actions are saved on the server or not at all: say so, and let the user retry.
  const [syncError, setSyncError] = useState<string | null>(null)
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
      setSyncError(null)
      await fetchQueue()
    } catch (error) {
      console.error('Queue action failed:', error)
      setSyncError(
        'The clinic server could not be reached. Nothing was saved. Check the connection and try again.'
      )
    } finally {
      setBusyId(null)
    }
  }

  const handleCheckIn = (id: string) =>
    runAction(id, async () => {
      const res = await fetch(`/api/appointments/${id}/check-in`, { method: 'POST' })
      if (!res.ok) throw new Error('check-in failed')
    })

  const handleStart = (id: string) =>
    runAction(id, async () => {
        const res = await fetch(`/api/appointments/${id}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ status: 'IN_PROGRESS' }),
        })
        if (!res.ok) throw new Error('start failed')
    })

  const handleCheckout = (id: string) =>
    runAction(id, async () => {
      const res = await fetch(`/api/appointments/${id}/check-out`, { method: 'POST' })
      if (!res.ok) throw new Error('checkout failed')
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

  const VisitRow = ({
    appointment,
    lane,
  }: {
    appointment: Appointment
    lane: LaneId
  }) => {
    const fee = suggestFeeInrForAppointmentType(appointment.appointmentType)
    const tooth = extractToothFromComplaint(appointment.chiefComplaint)
    const busy = busyId === appointment.id
    const waitMins =
      lane === 'waiting' && appointment.waitTime != null ? appointment.waitTime : null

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
      if (canBill) {
        primaryLabel = 'Bill'
        onPrimary = () => {
          const suggested = suggestFeeInrForAppointmentType(appointment.appointmentType)
          setBillAmount(suggested != null ? String(suggested) : '')
          setOpenVisit({ appointment, lane })
        }
      } else {
        primaryLabel = 'Done'
        onPrimary = () => handleCheckout(appointment.id)
      }
    } else if (lane === 'checkout') {
      primaryLabel = 'WhatsApp'
      onPrimary = () => openWhatsApp(appointment, 'visit')
    }

    return (
      <article className="group border-b border-slate-200/80 bg-white px-3 py-3 last:border-b-0 hover:bg-slate-50/80">
        <div className="flex items-start gap-3">
          <time className="w-12 shrink-0 pt-0.5 font-mono text-[12px] tabular-nums text-slate-500">
            {formatTime(appointment.scheduledTime).replace(' ', '')}
          </time>
          <div className="min-w-0 flex-1">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <button
                  type="button"
                  className="truncate text-left text-[14px] font-medium leading-5 text-slate-900 hover:text-teal-800"
                  onClick={() => {
                    const suggested = suggestFeeInrForAppointmentType(appointment.appointmentType)
                    setBillAmount(suggested != null ? String(suggested) : '')
                    setOpenVisit({ appointment, lane })
                  }}
                >
                  {getPatientName(appointment.patient)}
                </button>
                <p className="mt-0.5 truncate text-[12px] leading-4 text-slate-500">
                  {appointment.chairNumber ? `Chair ${appointment.chairNumber}` : 'No chair'}
                  {' · '}
                  {getDoctorName(appointment.doctor)}
                  {waitMins != null ? ` · ${waitMins}m wait` : ''}
                </p>
              </div>
              {fee != null && (
                <p className="shrink-0 font-mono text-[13px] tabular-nums text-teal-800">
                  ₹{fee.toLocaleString('en-IN')}
                </p>
              )}
            </div>

            <p className="mt-2 line-clamp-2 text-[13px] leading-5 text-slate-600">
              {tooth ? (
                <span className="mr-1.5 font-mono text-[12px] font-medium text-teal-800">
                  {tooth}
                </span>
              ) : null}
              {complaintLabel(appointment)}
            </p>

            <div className="mt-3 flex flex-wrap items-center gap-1.5">
              <Button
                size="sm"
                className="h-8 rounded-md bg-slate-900 px-3 text-[12px] font-medium text-white hover:bg-slate-800"
                disabled={busy}
                onClick={onPrimary || undefined}
              >
                {primaryLabel}
              </Button>

              {lane === 'inChair' && canBill && (
                <Button
                  size="sm"
                  variant="outline"
                  className="h-8 rounded-md border-slate-200 px-2.5 text-[12px]"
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
                  className="h-8 w-8 px-0 text-slate-500"
                  aria-label="Message arrival"
                  onClick={() => openWhatsApp(appointment, 'arrive')}
                >
                  <MessageCircle className="h-3.5 w-3.5" />
                </Button>
              )}

              {lane === 'checkout' && (
                <>
                  {canBill && (
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-8 rounded-md border-slate-200 px-2.5 text-[12px]"
                      onClick={() =>
                        router.push(
                          `/billing/invoices/new?patientId=${appointment.patient.id}`
                        )
                      }
                    >
                      Bill
                    </Button>
                  )}
                  <Button
                    size="sm"
                    variant="ghost"
                    className="h-8 px-2 text-[12px] text-slate-500"
                    onClick={() => openWhatsApp(appointment, 'review')}
                  >
                    Review
                  </Button>
                </>
              )}

              <Button
                size="sm"
                variant="ghost"
                className="h-8 px-2 text-[12px] text-slate-500"
                onClick={() => router.push(`/patients/${appointment.patient.id}`)}
              >
                Chart
              </Button>
            </div>
          </div>
        </div>
      </article>
    )
  }

  return (
    <div className="flex h-full min-h-0 flex-1 flex-col">
      <header className="shrink-0 border-b border-slate-200/80 bg-white px-4 py-4 sm:px-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="min-w-0">
            <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <h1 className="text-[28px] font-medium tracking-tight text-slate-900">Today</h1>
              <p className="text-[13px] text-slate-500">{today}</p>
            </div>
            <p className="mt-1 truncate text-[13px] text-slate-500">
              {clinicName}
              <span className="mx-1.5 text-slate-300">·</span>
              {totalOnFloor} {totalOnFloor === 1 ? 'patient' : 'patients'} today
              <span className="mx-1.5 text-slate-300">·</span>
              {lanes.inChair.length} in chair
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="hidden items-center gap-3 rounded-md border border-slate-200 bg-slate-50 px-3 py-1.5 text-[12px] text-slate-600 sm:flex">
              {LANE_ORDER.map((id) => (
                <span key={id} className="inline-flex items-center gap-1.5">
                  <span className={cn('h-1.5 w-1.5 rounded-full', LANE_META[id].dot)} />
                  <span className="font-mono tabular-nums text-slate-800">
                    {lanes[id].length}
                  </span>
                  <span className="text-slate-400">{LANE_META[id].title}</span>
                </span>
              ))}
            </div>

            <Select value={selectedDoctor} onValueChange={setSelectedDoctor}>
              <SelectTrigger className="h-9 w-40 border-slate-200 bg-white text-[13px]">
                <SelectValue placeholder={t('allDoctors')} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{t('allDoctors')}</SelectItem>
                {doctors.map((doctor) => (
                  <SelectItem key={doctor.id} value={doctor.id}>
                    {getDoctorName(doctor)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Button
              variant="outline"
              size="sm"
              className="h-9 w-9 border-slate-200 px-0"
              aria-label="Refresh queue"
              onClick={() => {
                setRefreshing(true)
                fetchQueue()
              }}
              disabled={refreshing}
            >
              <RefreshCw className={cn('h-4 w-4', refreshing && 'animate-spin')} />
            </Button>

            <Button asChild size="sm" className="h-9 bg-slate-900 px-3 text-[13px] hover:bg-slate-800">
              <Link href="/appointments/new">
                <CalendarPlus className="mr-1.5 h-3.5 w-3.5" />
                Book
              </Link>
            </Button>
          </div>
        </div>
      </header>

      <div className="min-h-0 flex-1 overflow-auto bg-[#F4F6F8] p-4 sm:p-5">
        {loading ? (
          <div className="flex h-48 items-center justify-center text-[13px] text-slate-500">
            Loading today{"'"}s patients…
          </div>
        ) : totalOnFloor === 0 ? (
          <div className="mx-auto flex max-w-lg flex-col items-center rounded-xl border border-dashed border-slate-300 bg-white px-6 py-16 text-center">
            <p className="text-[17px] font-medium text-slate-900">No patients booked today</p>
            <p className="mt-2 text-[13px] leading-5 text-slate-500">
              Add the first appointment — time, chair, and reason — and the queue will fill here.
            </p>
            <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
              <Button asChild className="h-9 bg-slate-900 hover:bg-slate-800">
                <Link href="/appointments/new">Book appointment</Link>
              </Button>
              <Button
                variant="outline"
                className="h-9 border-slate-200"
                disabled={refreshing}
                onClick={async () => {
                  setRefreshing(true)
                  try {
                    const res = await fetch('/api/appointments/demo-morning', {
                      method: 'POST',
                    })
                    if (res.ok) {
                      await fetchQueue()
                    } else {
                      const errData = await res.json().catch(() => ({}))
                      toast({
                        variant: 'destructive',
                        title: 'Could not load sample patients',
                        description:
                          errData.error || 'Sample seeding is disabled on this environment.',
                      })
                    }
                  } catch {
                    toast({
                      variant: 'destructive',
                      title: 'Could not load sample patients',
                      description: 'Please check your connection and try again.',
                    })
                  } finally {
                    setRefreshing(false)
                  }
                }}
              >
                Load sample patients
              </Button>
            </div>
          </div>
        ) : (
          <div className="pb-2">
            {syncError && (
              <div
                role="alert"
                className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-[13px] text-red-900"
              >
                <span>{syncError}</span>
                <Button
                  size="sm"
                  variant="outline"
                  className="h-8"
                  onClick={() => {
                    setSyncError(null)
                    fetchQueue()
                  }}
                >
                  Retry
                </Button>
              </div>
            )}
            <div className="grid grid-cols-1 items-start gap-3 md:grid-cols-2 xl:grid-cols-4">
              {LANE_ORDER.map((laneId) => {
                const meta = LANE_META[laneId]
                const items = lanes[laneId]
                return (
                  <section
                    key={laneId}
                    className="overflow-hidden rounded-xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)]"
                  >
                    <header className="flex items-center justify-between border-b border-slate-200/80 px-3 py-2.5">
                      <div className="flex items-center gap-2">
                        <span className={cn('h-2 w-2 rounded-full', meta.dot)} aria-hidden />
                        <h2 className="text-[13px] font-medium text-slate-900">{meta.title}</h2>
                      </div>
                      <span className="rounded-md bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] tabular-nums text-slate-600">
                        {items.length}
                      </span>
                    </header>

                    {items.length === 0 ? (
                      <p className="px-3 py-5 text-center text-[12px] text-slate-400">
                        {meta.empty}
                      </p>
                    ) : (
                      items.map((apt) => (
                        <VisitRow key={apt.id} appointment={apt} lane={laneId} />
                      ))
                    )}
                  </section>
                )
              })}
            </div>
          </div>
        )}
      </div>

      {openVisit && (
        <div className="shrink-0 border-t border-slate-200 bg-white px-4 py-3 sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[13px] font-medium text-slate-900">
                {getPatientName(openVisit.appointment.patient)}
                <span className="ml-2 font-normal text-slate-500">
                  {complaintLabel(openVisit.appointment)}
                </span>
              </p>
              <p className="text-[12px] text-slate-500">
                Chart and prescribe on the patient record. Actions here are saved on the clinic server.
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                <Link
                  href={`/patients/${openVisit.appointment.patient.id}`}
                  className="inline-flex h-8 items-center rounded-md border border-slate-200 px-2.5 text-[13px] text-slate-800 hover:bg-slate-50"
                >
                  Open patient record
                </Link>
                {openVisit.lane === 'arriving' && (
                  <Button
                    size="sm"
                    className="h-8"
                    onClick={() => handleCheckIn(openVisit.appointment.id)}
                  >
                    Check in
                  </Button>
                )}
                {openVisit.lane === 'waiting' && (
                  <Button
                    size="sm"
                    className="h-8"
                    onClick={() => handleStart(openVisit.appointment.id)}
                  >
                    Start
                  </Button>
                )}
                {openVisit.lane === 'inChair' && (
                  <Button
                    size="sm"
                    className="h-8"
                    onClick={() => handleCheckout(openVisit.appointment.id)}
                  >
                    Done
                  </Button>
                )}
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button asChild size="sm" variant="outline" className="h-8">
                <Link href={`/patients/${openVisit.appointment.patient.id}`}>Chart</Link>
              </Button>
              <Button asChild size="sm" variant="outline" className="h-8">
                <Link href={`/prescriptions/new?patientId=${openVisit.appointment.patient.id}`}>
                  Rx
                </Link>
              </Button>
              {canBill && (
                <>
                  <input
                    inputMode="decimal"
                    aria-label="Bill amount"
                    value={billAmount}
                    onChange={(e) => setBillAmount(e.target.value)}
                    placeholder="Amount"
                    className="h-8 w-24 rounded-md border border-slate-200 px-2 text-[13px]"
                  />
                  <Button
                    size="sm"
                    variant="outline"
                    className="h-8"
                    disabled={billing || !billAmount}
                    onClick={async () => {
                      const amount = Number(billAmount)
                      if (!amount || amount <= 0) return
                      setBilling(true)
                      try {
                        const res = await fetch('/api/invoices', {
                          method: 'POST',
                          headers: { 'Content-Type': 'application/json' },
                          body: JSON.stringify({
                            patientId: openVisit.appointment.patient.id,
                            status: 'PENDING',
                            items: [
                              {
                                description: complaintLabel(openVisit.appointment),
                                quantity: 1,
                                unitPrice: amount,
                              },
                            ],
                          }),
                        })
                        const data = await res.json().catch(() => ({}))
                        if (res.ok && data.id) {
                          router.push(`/billing/invoices/${data.id}`)
                        } else {
                          toast({
                            variant: 'destructive',
                            title: 'Could not create bill',
                            description: data.error || 'Please try again from Billing → New Invoice.',
                          })
                        }
                      } catch {
                        toast({
                          variant: 'destructive',
                          title: 'Could not create bill',
                          description: 'Please check your connection and try again.',
                        })
                      } finally {
                        setBilling(false)
                      }
                    }}
                  >
                    {billing ? 'Billing…' : 'Create bill'}
                  </Button>
                </>
              )}
              <Button
                size="sm"
                className="h-8 bg-slate-900 hover:bg-slate-800"
                onClick={() => openWhatsApp(openVisit.appointment, 'visit')}
              >
                WhatsApp
              </Button>
              <Button size="sm" variant="ghost" className="h-8" onClick={() => setOpenVisit(null)}>
                Close
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
