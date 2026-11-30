'use client'

import { useState, useEffect, use } from 'react'
import { useTranslations } from 'next-intl'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { useToast } from '@/hooks/use-toast'
import VideoRoom from '@/components/video/video-room'
import { ArrowLeft, Video, User, Phone, XCircle, Loader2, MessageCircle, CheckCircle2 } from 'lucide-react'
import { useClinicFormatters } from '@/components/i18n/clinic-locale-provider'

interface Consultation {
  id: string
  roomUrl: string
  roomName: string
  status: string
  scheduledAt: string
  startedAt: string | null
  endedAt: string | null
  doctorConfirmedAt: string | null
  patientConfirmedAt: string | null
  duration: number | null
  notes: string | null
  patient: {
    id: string
    patientId: string
    firstName: string
    lastName: string
    phone: string
    email: string | null
    dateOfBirth: string | null
    gender: string | null
    medicalHistory: {
      hasAllergies: boolean
      drugAllergies: string | null
      hasDiabetes: boolean
      hasHypertension: boolean
      hasHeartDisease: boolean
    } | null
  }
  doctor: {
    id: string
    firstName: string
    lastName: string
    specialization: string | null
    phone: string
  }
  appointment: {
    id: string
    appointmentNo: string
    scheduledDate: string
    scheduledTime: string
    appointmentType: string
    chiefComplaint: string | null
  } | null
}

export default function DoctorVideoPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params)
  const t = useTranslations('video.room')
  const { formatDateTime, formatTime } = useClinicFormatters()
  const router = useRouter()
  const { toast } = useToast()
  const [consultation, setConsultation] = useState<Consultation | null>(null)
  const [loading, setLoading] = useState(true)
  const [actionLoading, setActionLoading] = useState(false)
  const [inCall, setInCall] = useState(false)
  const [closingNotes, setClosingNotes] = useState('')
  const [tokenData, setTokenData] = useState<{
    token: string | null
    provider: 'daily' | 'jitsi'
    participantName: string
    isDoctor: boolean
  } | null>(null)

  useEffect(() => {
    fetchConsultation()
  }, [id])

  const fetchConsultation = async () => {
    try {
      setLoading(true)
      const res = await fetch(`/api/video/consultations/${id}`)
      if (!res.ok) throw new Error('Failed to fetch consultation')
      const data = await res.json()
      setConsultation(data)
    } catch {
      toast({ variant: 'destructive', title: t('loadFailed') })
    } finally {
      setLoading(false)
    }
  }

  const handleAction = async (action: string) => {
    try {
      setActionLoading(true)
      const res = await fetch(`/api/video/consultations/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action }),
      })
      if (!res.ok) {
        const data = await res.json()
        throw new Error(data.error || t('actionFailed'))
      }
      await fetchConsultation()
      toast({
        title:
          action === 'start' ? t('started') : action === 'cancel' ? t('cancelled') : t('updated'),
      })
    } catch (err: any) {
      toast({ variant: 'destructive', title: err.message })
    } finally {
      setActionLoading(false)
    }
  }

  const joinCall = async () => {
    try {
      setActionLoading(true)
      // Get token
      const tokenRes = await fetch(`/api/video/token?consultationId=${id}`)
      if (!tokenRes.ok) throw new Error(t('tokenFailed'))
      const data = await tokenRes.json()
      setTokenData(data)

      // Start consultation if still scheduled
      if (consultation?.status === 'SCHEDULED') {
        await handleAction('start')
      }

      setInCall(true)
    } catch (err: any) {
      toast({ variant: 'destructive', title: err.message })
    } finally {
      setActionLoading(false)
    }
  }

  const normalizeWhatsAppPhone = (rawPhone: string) => {
    const digits = rawPhone.replace(/\D/g, '')
    if (digits.length === 10) return `91${digits}`
    return digits
  }

  const startWhatsAppConsult = async () => {
    if (!consultation?.patient.phone) {
      toast({
        variant: 'destructive',
        title: 'Patient phone number not available',
      })
      return
    }
    const waPhone = normalizeWhatsAppPhone(consultation.patient.phone)
    const msg = `Hello ${consultation.patient.firstName}, Dr. ${consultation.doctor.firstName} ${consultation.doctor.lastName} is ready for your dental video consultation now. Please accept our WhatsApp video call.`
    const url = `https://wa.me/${waPhone}?text=${encodeURIComponent(msg)}`
    window.open(url, '_blank', 'noopener,noreferrer')

    if (consultation.status === 'SCHEDULED') {
      await handleAction('start')
    }
  }

  const handleEndCall = async (notes: string, forceClose = false) => {
    try {
      setActionLoading(true)
      const res = await fetch(`/api/video/consultations/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'doctor_confirm', notes, forceClose }),
      })
      if (!res.ok) throw new Error('Failed to update consultation')
      const updated = await res.json()
      setInCall(false)
      await fetchConsultation()
      if (updated.status === 'COMPLETED') {
        toast({ title: t('endedSaved') })
      } else {
        toast({
          title: 'Doctor sign-off recorded',
          description: 'Waiting for patient confirmation to close the consultation ticket.',
        })
      }
    } catch (err: any) {
      toast({ variant: 'destructive', title: err.message })
    } finally {
      setActionLoading(false)
    }
  }

  const sendPatientSignOffWhatsApp = () => {
    if (!consultation?.patient.phone) return
    const waPhone = normalizeWhatsAppPhone(consultation.patient.phone)
    const portalUrl = `${window.location.origin}/portal/video/${consultation.id}`
    const msg = `Hello ${consultation.patient.firstName}, Dr. ${consultation.doctor.firstName} ${consultation.doctor.lastName} has completed your video consultation. Please confirm & close your consultation ticket here: ${portalUrl}`
    window.open(`https://wa.me/${waPhone}?text=${encodeURIComponent(msg)}`, '_blank', 'noopener,noreferrer')
  }

  const statusBadge = (status: string) => {
    const label = t.has(`status.${status}`) ? t(`status.${status}`) : status
    switch (status) {
      case 'SCHEDULED':
        return <Badge className="bg-blue-100 text-blue-700 hover:bg-blue-100">{label}</Badge>
      case 'IN_PROGRESS':
        return (
          <Badge className="bg-green-100 text-green-700 hover:bg-green-100 animate-pulse">
            {label}
          </Badge>
        )
      case 'COMPLETED':
        return <Badge className="bg-muted text-muted-foreground hover:bg-muted">{label}</Badge>
      case 'CANCELLED':
        return <Badge className="bg-red-100 text-red-700 hover:bg-red-100">{label}</Badge>
      case 'NO_SHOW':
        return <Badge className="bg-orange-100 text-orange-700 hover:bg-orange-100">{label}</Badge>
      default:
        return <Badge variant="outline">{label}</Badge>
    }
  }

  if (loading) {
    return (
      <div className="page-container space-y-6">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-125 w-full" />
      </div>
    )
  }

  if (!consultation) {
    return (
      <div className="text-center py-12">
        <p className="text-muted-foreground">{t('notFound')}</p>
        <Link href="/appointments">
          <Button variant="outline" className="mt-4">
            {t('backToAppointments')}
          </Button>
        </Link>
      </div>
    )
  }

  // In-call view
  if (inCall && tokenData) {
    return (
      <div className="h-[calc(100vh-120px)]">
        <VideoRoom
          roomUrl={consultation.roomUrl}
          roomName={consultation.roomName}
          token={tokenData.token}
          provider={tokenData.provider}
          participantName={tokenData.participantName || t('defaultDoctor')}
          isDoctor={tokenData.isDoctor}
          consultationId={consultation.id}
          patient={consultation.patient}
          appointment={
            consultation.appointment
              ? {
                  appointmentNo: consultation.appointment.appointmentNo,
                  chiefComplaint: consultation.appointment.chiefComplaint || undefined,
                }
              : undefined
          }
          onEnd={handleEndCall}
        />
      </div>
    )
  }

  // Pre-call / post-call view
  return (
    <div className="page-container space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
        <div className="flex items-center gap-3 flex-1 min-w-0">
          <Button variant="ghost" size="sm" onClick={() => router.back()} className="shrink-0">
            <ArrowLeft className="h-4 w-4 mr-1.5" />
            {t('back')}
          </Button>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-xl sm:text-2xl font-bold truncate">{t('title')}</h1>
              {statusBadge(consultation.status)}
            </div>
            <p className="text-xs sm:text-sm text-muted-foreground">
              {formatDateTime(consultation.scheduledAt)}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {(consultation.status === 'SCHEDULED' || consultation.status === 'IN_PROGRESS') && (
            <>
              <Button
                onClick={startWhatsAppConsult}
                disabled={actionLoading || !consultation.patient.phone}
                className="bg-emerald-600 text-white hover:bg-emerald-700"
              >
                <MessageCircle className="h-4 w-4 mr-2" />
                WhatsApp Video Consult
              </Button>
              <Button variant="outline" onClick={joinCall} disabled={actionLoading}>
                {actionLoading ? (
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                ) : (
                  <Video className="h-4 w-4 mr-2" />
                )}
                {consultation.status === 'IN_PROGRESS' ? t('rejoinCall') : t('startCall')}
              </Button>
            </>
          )}
          {consultation.status === 'IN_PROGRESS' && (
            <>
              {!consultation.doctorConfirmedAt && (
                <Button
                  variant="outline"
                  onClick={() => handleEndCall(consultation.notes || '', false)}
                  disabled={actionLoading}
                >
                  <CheckCircle2 className="h-4 w-4 mr-2 text-emerald-600" />
                  Doctor Sign-Off
                </Button>
              )}
              {consultation.patient.phone && !consultation.patientConfirmedAt && (
                <Button
                  variant="outline"
                  onClick={sendPatientSignOffWhatsApp}
                  disabled={actionLoading}
                >
                  <MessageCircle className="h-4 w-4 mr-2 text-emerald-600" />
                  Request Patient Sign-Off
                </Button>
              )}
              <Button
                variant="ghost"
                onClick={() => {
                  if (
                    window.confirm(
                      'Close this consultation ticket without waiting for patient confirmation?'
                    )
                  ) {
                    void handleEndCall(consultation.notes || '', true)
                  }
                }}
                disabled={actionLoading}
                className="text-slate-600"
              >
                Force Close
              </Button>
            </>
          )}
          {consultation.status === 'SCHEDULED' && (
            <>
              <Button
                variant="outline"
                onClick={() => handleAction('no_show')}
                disabled={actionLoading}
              >
                {t('noShow')}
              </Button>
              <Button
                variant="destructive"
                onClick={() => handleAction('cancel')}
                disabled={actionLoading}
              >
                <XCircle className="h-4 w-4 mr-2" />
                {t('cancel')}
              </Button>
            </>
          )}
        </div>
      </div>

      {consultation.status === 'IN_PROGRESS' && (
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-amber-200 bg-amber-50/70 px-5 py-3.5 text-xs">
          <div>
            <p className="font-semibold text-slate-900">
              Mutual Consultation Closure Required
            </p>
            <p className="mt-0.5 text-slate-600">
              Ticket closes as Completed once both Doctor and Patient confirm, or via explicit Force Close.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge
              variant="outline"
              className={
                consultation.doctorConfirmedAt
                  ? 'border-emerald-300 bg-emerald-50 text-emerald-700'
                  : 'border-amber-300 bg-white text-amber-800'
              }
            >
              Doctor: {consultation.doctorConfirmedAt ? 'Signed Off' : 'Pending'}
            </Badge>
            <Badge
              variant="outline"
              className={
                consultation.patientConfirmedAt
                  ? 'border-emerald-300 bg-emerald-50 text-emerald-700'
                  : 'border-amber-300 bg-white text-amber-800'
              }
            >
              Patient: {consultation.patientConfirmedAt ? 'Confirmed' : 'Awaiting Sign-Off'}
            </Badge>
          </div>
        </div>
      )}

      <div className="grid gap-6 md:grid-cols-2">
        {/* Patient Card */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <User className="h-4 w-4" />
              {t('patientInfo')}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div>
              <div className="font-medium">
                {consultation.patient.firstName} {consultation.patient.lastName}
              </div>
              <div className="text-sm text-muted-foreground">{consultation.patient.patientId}</div>
            </div>
            {consultation.patient.phone && (
              <div className="flex items-center gap-2 text-sm">
                <Phone className="h-3 w-3 text-muted-foreground" />
                {consultation.patient.phone}
              </div>
            )}
            {consultation.patient.gender && (
              <div className="text-sm text-muted-foreground capitalize">
                {consultation.patient.gender.toLowerCase()}
              </div>
            )}
            {consultation.patient.medicalHistory && (
              <div className="pt-2 border-t space-y-1">
                <p className="text-xs font-medium text-muted-foreground uppercase">
                  {t('medicalAlerts')}
                </p>
                {consultation.patient.medicalHistory.hasAllergies && (
                  <p className="text-xs text-red-600">
                    {t('allergies', {
                      value: consultation.patient.medicalHistory.drugAllergies || t('allergiesYes'),
                    })}
                  </p>
                )}
                {consultation.patient.medicalHistory.hasDiabetes && (
                  <p className="text-xs text-orange-600">{t('diabetes')}</p>
                )}
                {consultation.patient.medicalHistory.hasHypertension && (
                  <p className="text-xs text-orange-600">{t('hypertension')}</p>
                )}
                {consultation.patient.medicalHistory.hasHeartDisease && (
                  <p className="text-xs text-red-600">{t('heartDisease')}</p>
                )}
              </div>
            )}
            <Link href={`/patients/${consultation.patient.id}`}>
              <Button variant="link" className="px-0 h-auto text-sm">
                {t('viewFullProfile')}
              </Button>
            </Link>
          </CardContent>
        </Card>

        {/* Consultation Details Card */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Video className="h-4 w-4" />
              {t('consultationDetails')}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <p className="text-muted-foreground">{t('scheduled')}</p>
                <p className="font-medium">{formatDateTime(consultation.scheduledAt)}</p>
              </div>
              <div>
                <p className="text-muted-foreground">{t('doctor')}</p>
                <p className="font-medium">
                  {t('doctorPrefix', {
                    name: `${consultation.doctor.firstName} ${consultation.doctor.lastName}`,
                  })}
                </p>
              </div>
              {consultation.startedAt && (
                <div>
                  <p className="text-muted-foreground">{t('startedAt')}</p>
                  <p className="font-medium">{formatTime(consultation.startedAt)}</p>
                </div>
              )}
              {consultation.endedAt && (
                <div>
                  <p className="text-muted-foreground">{t('endedAt')}</p>
                  <p className="font-medium">{formatTime(consultation.endedAt)}</p>
                </div>
              )}
              {consultation.duration != null && (
                <div>
                  <p className="text-muted-foreground">{t('duration')}</p>
                  <p className="font-medium">{t('durationMin', { min: consultation.duration })}</p>
                </div>
              )}
            </div>
            {consultation.appointment && (
              <div className="pt-2 border-t">
                <p className="text-muted-foreground">{t('linkedAppointment')}</p>
                <Link
                  href={`/appointments/${consultation.appointment.id}`}
                  className="text-blue-600 hover:underline"
                >
                  {consultation.appointment.appointmentNo}
                </Link>
                {consultation.appointment.chiefComplaint && (
                  <p className="mt-1">
                    {t('complaint', { complaint: consultation.appointment.chiefComplaint })}
                  </p>
                )}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Notes */}
      {consultation.notes && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">{t('consultationNotes')}</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm whitespace-pre-wrap">{consultation.notes}</p>
          </CardContent>
        </Card>
      )}
    </div>
  )
}
