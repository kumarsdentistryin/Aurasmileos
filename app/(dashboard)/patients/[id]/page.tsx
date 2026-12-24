'use client'

import { useState, useEffect, useCallback, use } from 'react'
import { useTranslations } from 'next-intl'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { useClinicFormatters, useClinicLocale } from '@/components/i18n/clinic-locale-provider'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { useToast } from '@/hooks/use-toast'
import { useConfirmDialog } from '@/components/ui/confirm-dialog'
import { useSession } from '@/lib/auth-client'
import {
  ArrowLeft,
  Calendar,
  Phone,
  Mail,
  MapPin,
  Edit,
  FileText,
  Upload,
  Download,
  Trash2,
  MoreHorizontal,
  User,
  Stethoscope,
  CreditCard,
  FolderOpen,
  Heart,
  AlertCircle,
  FileImage,
  FileScan,
  FileCheck,
  Loader2,
  Eye,
  History,
  Pill,
  MessageSquare,
  TestTube,
  Smile,
  Shield,
  Pen,
} from 'lucide-react'
import { DentalChart } from '@/components/dental-chart'
import { BlurFade } from '@/components/magicui/blur-fade'
import { MagicCard } from '@/components/magicui/magic-card'
import { Patient360 } from '@/components/ai/patient-360'
import { PatientFormSubmissions } from '@/components/forms/patient-form-submissions'
import { PatientInsurance } from '@/components/insurance/patient-insurance'
import { ImageViewer } from '@/components/imaging/image-viewer'
import { ImageAnnotator, type Annotation } from '@/components/imaging/image-annotator'
import { ImageCompare } from '@/components/imaging/image-compare'
import { uploadUrl } from '@/lib/storage/keys'
import { buildPostOpWhatsAppMessage, buildVisitWhatsAppMessage } from '@/lib/floor-board'
import { buildWhatsAppLink, buildWhatsAppReviewBoosterMessage } from '@/lib/whatsapp-utils'
import { allergySummary } from '@/lib/medical-history'
import { computeAgeFromDob } from '@/lib/patient-validation'

interface Patient {
  id: string
  patientId: string
  firstName: string
  lastName: string
  email: string
  phone: string
  alternatePhone?: string
  dateOfBirth?: string | null
  age?: number | null
  gender: string
  bloodGroup?: string
  address?: string
  city?: string
  state?: string
  pincode?: string
  occupation?: string
  emergencyContactName?: string
  emergencyContactPhone?: string
  emergencyContactRelation?: string
  medicalHistory?: {
    hasAllergies?: boolean
    drugAllergies?: string | null
    foodAllergies?: string | null
    materialAllergies?: string | null
    hasDiabetes?: boolean
    hasHypertension?: boolean
    hasHeartDisease?: boolean
    hasBleedingDisorder?: boolean
    hasAsthma?: boolean
    hasThyroid?: boolean
    hasEpilepsy?: boolean
    isPregnant?: boolean
    otherConditions?: string | null
    currentMedications?: string | null
    previousDentalWork?: string | null
    additionalNotes?: string | null
  } | null
  appointments: any[]
  treatments: any[]
  invoices: any[]
  documents: Document[]
  _count: {
    appointments: number
    treatments: number
    invoices: number
    documents: number
  }
}

interface Document {
  id: string
  fileName: string
  originalName: string
  fileType: string
  fileSize: number
  filePath: string
  documentType: string
  description?: string
  annotations?: Annotation[]
  annotatedBy?: string
  annotatedAt?: string
  createdAt: string
  treatment?: {
    procedure: {
      name: string
    }
  }
}

interface TimelineEvent {
  id: string
  type: 'appointment' | 'treatment' | 'payment' | 'document' | 'prescription' | 'lab_order'
  date: string
  title: string
  description?: string
  status?: string
  metadata?: Record<string, any>
}

const DOCUMENT_TYPES = [
  { value: 'XRAY', label: 'X-Ray', icon: FileScan },
  { value: 'CT_SCAN', label: 'CT Scan', icon: FileScan },
  { value: 'PHOTO', label: 'Photo', icon: FileImage },
  { value: 'CONSENT_FORM', label: 'Consent Form', icon: FileCheck },
  { value: 'PRESCRIPTION', label: 'Prescription', icon: FileText },
  { value: 'LAB_REPORT', label: 'Lab Report', icon: FileText },
  { value: 'INSURANCE', label: 'Insurance', icon: FileText },
  { value: 'ID_PROOF', label: 'ID Proof', icon: FileText },
  { value: 'OTHER', label: 'Other', icon: FolderOpen },
]

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return bytes + ' B'
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB'
  return (bytes / (1024 * 1024)).toFixed(1) + ' MB'
}

function getDocumentTypeIcon(type: string) {
  const docType = DOCUMENT_TYPES.find((d) => d.value === type)
  return docType?.icon || FileText
}

export default function PatientDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const resolvedParams = use(params)
  const router = useRouter()
  const { toast } = useToast()
  const t = useTranslations('patients.detail')
  const tGender = useTranslations('patients.gender')
  const tCommon = useTranslations('common')
  const fmt = useClinicFormatters()
  const { clinicName, userName } = useClinicLocale()
  const formatBloodGroup = (bg?: string | null) =>
    bg ? bg.replace('_POSITIVE', '+').replace('_NEGATIVE', '-') : t('na')
  const docTypeLabel = (type: string) => (t.has(`docTypes.${type}`) ? t(`docTypes.${type}`) : type)
  const { data: session } = useSession()
  const isAdmin = (session?.user as { role?: string } | undefined)?.role === 'ADMIN'
  const { confirm, ConfirmDialogComponent } = useConfirmDialog()
  const [patient, setPatient] = useState<Patient | null>(null)
  const [loading, setLoading] = useState(true)
  const [activeTab, setActiveTab] = useState('overview')

  // Document upload state
  const [uploadDialogOpen, setUploadDialogOpen] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [uploadFile, setUploadFile] = useState<File | null>(null)
  const [uploadType, setUploadType] = useState('')
  const [uploadDescription, setUploadDescription] = useState('')

  // Document view state
  const [viewDocument, setViewDocument] = useState<Document | null>(null)
  const [viewerIndex, setViewerIndex] = useState(0)

  // Annotation state
  const [annotateDocument, setAnnotateDocument] = useState<Document | null>(null)

  // Compare state
  const [compareMode, setCompareMode] = useState(false)
  const [compareSelection, setCompareSelection] = useState<Document[]>([])
  const [compareOpen, setCompareOpen] = useState(false)

  // Timeline state
  const [timelineEvents, setTimelineEvents] = useState<TimelineEvent[]>([])
  const [timelineLoading, setTimelineLoading] = useState(false)
  const [timelineFilter, setTimelineFilter] = useState<string>('all')

  const fetchPatient = useCallback(async () => {
    try {
      setLoading(true)
      const response = await fetch(`/api/patients/${resolvedParams.id}`)

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({ error: t('unknownError') }))
        throw new Error(errorData.error || t('fetchErrorStatus', { status: response.status }))
      }

      const data = await response.json()
      setPatient(data.patient)
    } catch (error: any) {
      console.error('Error fetching patient:', error)
      toast({
        variant: 'destructive',
        title: t('error'),
        description: error.message || t('loadFailed'),
      })
    } finally {
      setLoading(false)
    }
  }, [resolvedParams.id, toast, t])

  useEffect(() => {
    fetchPatient()
  }, [fetchPatient])

  const fetchTimeline = useCallback(async () => {
    try {
      setTimelineLoading(true)
      const typeParam = timelineFilter !== 'all' ? `?type=${timelineFilter}` : ''
      const response = await fetch(`/api/patients/${resolvedParams.id}/timeline${typeParam}`)
      if (!response.ok) throw new Error('Failed to fetch timeline')

      const data = await response.json()
      setTimelineEvents(data.events)
    } catch (error) {
      console.error('Error fetching timeline:', error)
    } finally {
      setTimelineLoading(false)
    }
  }, [resolvedParams.id, timelineFilter])

  useEffect(() => {
    if (activeTab === 'timeline') {
      fetchTimeline()
    }
  }, [activeTab, fetchTimeline])

  // The patients list's "Medical history" opens this page at #medical-history,
  // but that card only exists once the patient has loaded.
  useEffect(() => {
    if (patient && window.location.hash === '#medical-history') {
      document.getElementById('medical-history')?.scrollIntoView({ block: 'start' })
    }
  }, [patient])

  const handleUploadDocument = async () => {
    if (!uploadFile || !uploadType) {
      toast({
        variant: 'destructive',
        title: t('error'),
        description: t('selectFileType'),
      })
      return
    }

    try {
      setUploading(true)

      const formData = new FormData()
      formData.append('file', uploadFile)
      formData.append('documentType', uploadType)
      if (uploadDescription) {
        formData.append('description', uploadDescription)
      }

      const response = await fetch(`/api/patients/${resolvedParams.id}/documents`, {
        method: 'POST',
        body: formData,
      })

      if (!response.ok) {
        const error = await response.json()
        throw new Error(error.error || t('uploadFailed'))
      }

      toast({
        title: t('success'),
        description: t('uploadSuccess'),
      })

      setUploadDialogOpen(false)
      setUploadFile(null)
      setUploadType('')
      setUploadDescription('')
      fetchPatient()
    } catch (error: any) {
      toast({
        variant: 'destructive',
        title: t('error'),
        description: error.message || t('uploadFailed'),
      })
    } finally {
      setUploading(false)
    }
  }

  const handleDownloadDocument = async (doc: Document) => {
    try {
      const response = await fetch(
        `/api/patients/${resolvedParams.id}/documents/${doc.id}?download=true`
      )
      if (!response.ok) throw new Error(t('downloadFailed'))

      const blob = await response.blob()
      const url = window.URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = doc.originalName
      document.body.appendChild(a)
      a.click()
      window.URL.revokeObjectURL(url)
      document.body.removeChild(a)
    } catch (error) {
      toast({
        variant: 'destructive',
        title: t('error'),
        description: t('downloadFailed'),
      })
    }
  }

  const handleDeleteDocument = async (docId: string) => {
    const ok = await confirm({
      title: t('deleteConfirmTitle'),
      description: t('deleteConfirmDesc'),
      confirmLabel: t('delete'),
    })
    if (!ok) return

    try {
      const response = await fetch(`/api/patients/${resolvedParams.id}/documents/${docId}`, {
        method: 'DELETE',
      })

      if (!response.ok) throw new Error(t('deleteFailed'))

      toast({
        title: t('success'),
        description: t('deleteSuccess'),
      })
      fetchPatient()
    } catch (error) {
      toast({
        variant: 'destructive',
        title: t('error'),
        description: t('deleteFailed'),
      })
    }
  }

  // Save annotations for a document
  const handleSaveAnnotations = async (docId: string, annotations: Annotation[]) => {
    const response = await fetch(
      `/api/patients/${resolvedParams.id}/documents/${docId}/annotations`,
      {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ annotations }),
      }
    )
    if (!response.ok) {
      const err = await response.json().catch(() => ({}))
      throw new Error(err.error || t('saveAnnotationsFailed'))
    }
    toast({ title: t('annotationsSaved') })
    fetchPatient()
  }

  // Get image documents only
  const imageDocuments = patient?.documents.filter((d) => d.fileType.startsWith('image/')) || []

  // Get image list for viewer navigation
  const viewerImages = imageDocuments.map((d) => ({
    src: uploadUrl(d.filePath),
    title: d.originalName,
    subtitle: docTypeLabel(d.documentType),
  }))

  // Handle compare selection
  const handleToggleCompare = (doc: Document) => {
    setCompareSelection((prev) => {
      const exists = prev.find((d) => d.id === doc.id)
      if (exists) return prev.filter((d) => d.id !== doc.id)
      if (prev.length >= 2) return [prev[1], doc]
      return [...prev, doc]
    })
  }

  if (loading) {
    return (
      <div className="page-container space-y-6">
        <div className="flex items-center gap-4">
          <Skeleton className="h-10 w-10" />
          <div className="space-y-2">
            <Skeleton className="h-6 w-48" />
            <Skeleton className="h-4 w-32" />
          </div>
        </div>
        <Skeleton className="h-100 w-full" />
      </div>
    )
  }

  if (!patient) {
    return (
      <div className="flex flex-col items-center justify-center h-100 gap-4">
        <AlertCircle className="h-12 w-12 text-muted-foreground" />
        <p className="text-muted-foreground">{t('notFound')}</p>
        <Button onClick={() => router.push('/patients')}>{t('backToPatients')}</Button>
      </div>
    )
  }

  return (
    <div className="page-container space-y-6">
      {allergySummary(patient.medicalHistory) && (
        <div
          role="alert"
          className="rounded-lg border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-900"
        >
          <strong>Allergy warning:</strong> {allergySummary(patient.medicalHistory)}
        </div>
      )}
      {/* Header */}
      <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
        <div className="flex items-start gap-4">
          <Button variant="ghost" size="icon" onClick={() => router.push('/patients')}>
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <BlurFade delay={0} inView>
            <Avatar className="h-16 w-16">
              <AvatarFallback className="text-lg">
                {patient.firstName[0]}
                {patient.lastName[0]}
              </AvatarFallback>
            </Avatar>
            <div>
              <h1 className="text-2xl font-bold">
                {patient.firstName} {patient.lastName}
              </h1>
              <p className="text-muted-foreground">{t('patientId', { id: patient.patientId })}</p>
              <div className="flex items-center gap-2 mt-2">
                {patient.gender && (
                  <Badge variant="outline">
                    {tGender.has(patient.gender) ? tGender(patient.gender) : patient.gender}
                  </Badge>
                )}
                {(patient.dateOfBirth ? computeAgeFromDob(patient.dateOfBirth) : patient.age) !=
                  null && (
                  <Badge variant="outline">
                    {patient.dateOfBirth ? computeAgeFromDob(patient.dateOfBirth) : patient.age}{' '}
                    years
                  </Badge>
                )}
                {patient.bloodGroup && (
                  <Badge variant="secondary">{formatBloodGroup(patient.bloodGroup)}</Badge>
                )}
              </div>
            </div>
          </BlurFade>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            className="text-xs h-9 gap-1.5"
            onClick={() => setActiveTab('dental-chart')}
          >
            <Smile className="h-4 w-4 text-teal-700" />
            Open chart
          </Button>
          <Button asChild variant="outline" className="text-xs h-9 gap-1.5">
            <Link href={`/prescriptions/new?patientId=${patient.id}`}>
              <Pill className="h-4 w-4 text-teal-700" />
              Write Rx
            </Link>
          </Button>
          <Button asChild className="bg-teal-700 hover:bg-teal-800 text-white text-xs h-9 gap-1.5">
            <Link href={`/billing/invoices/new?patientId=${patient.id}`}>
              <CreditCard className="h-4 w-4" />
              Bill &amp; UPI
            </Link>
          </Button>
          {patient.phone && (
            <>
              <a
                href={buildWhatsAppLink(
                  patient.phone,
                  buildVisitWhatsAppMessage({
                    clinicName: clinicName || 'our clinic',
                    patientName: `${patient.firstName} ${patient.lastName}`,
                  })
                )}
                target="_blank"
                rel="noopener noreferrer"
              >
                <Button variant="outline" className="text-xs h-9 gap-1.5">
                  <MessageSquare className="h-4 w-4 text-emerald-700" />
                  Thank you
                </Button>
              </a>
              <a
                href={buildWhatsAppLink(
                  patient.phone,
                  buildWhatsAppReviewBoosterMessage({
                    clinicName: clinicName || 'our clinic',
                    doctorName: userName || 'our doctor',
                    patientName: `${patient.firstName} ${patient.lastName}`,
                  })
                )}
                target="_blank"
                rel="noopener noreferrer"
              >
                <Button variant="ghost" className="text-xs h-9 gap-1.5 text-muted-foreground">
                  <MessageSquare className="h-4 w-4" />
                  Ask review
                </Button>
              </a>
            </>
          )}
          {isAdmin && (
            <>
              <Button asChild variant="ghost" className="text-xs h-9 text-muted-foreground">
                <a href={`/api/patients/${patient.id}/export`} download>
                  <Download className="h-3.5 w-3.5 mr-1.5" />
                  Export JSON
                </a>
              </Button>
              <Button
                variant="ghost"
                className="text-xs h-9 text-red-700"
                onClick={async () => {
                  const ok = await confirm({
                    title: 'Erase this patient?',
                    description:
                      'Name, phone, email, address, and Aadhaar are removed. Invoices stay attached to this record.',
                    confirmLabel: 'Erase',
                  })
                  if (!ok) return
                  const res = await fetch(`/api/patients/${patient.id}/anonymize`, {
                    method: 'POST',
                  })
                  const body = await res.json().catch(() => ({}))
                  if (!res.ok) {
                    toast({
                      title: 'Could not erase patient',
                      description: body.error || 'Try again',
                      variant: 'destructive',
                    })
                    return
                  }
                  toast({ title: 'Patient record erased' })
                  window.location.reload()
                }}
              >
                Erase record
              </Button>
            </>
          )}
          <Button asChild variant="ghost" className="text-xs h-9 text-muted-foreground">
            <Link href={`/appointments/new?patientId=${patient.id}`}>
              <Calendar className="h-3.5 w-3.5 mr-1.5" />
              {t('bookAppointment')}
            </Link>
          </Button>
          <Link href={`/patients/${patient.id}/edit`}>
            <Button variant="ghost" className="text-xs h-9 text-muted-foreground">
              <Edit className="h-3.5 w-3.5 mr-1.5" />
              {t('edit')}
            </Button>
          </Link>
        </div>
      </div>

      {/* Tabs */}
      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="flex w-full justify-start gap-1 overflow-x-auto">
          <TabsTrigger value="overview" className="shrink-0 gap-1.5 px-3">
            <User className="h-4 w-4" />
            <span>{t('tabs.overview')}</span>
          </TabsTrigger>
          <TabsTrigger value="dental-chart" className="shrink-0 gap-1.5 px-3">
            <Smile className="h-4 w-4" />
            <span>{t('tabs.dentalChart')}</span>
          </TabsTrigger>
          <TabsTrigger value="timeline" className="shrink-0 gap-1.5 px-3">
            <History className="h-4 w-4" />
            <span>{t('tabs.timeline')}</span>
          </TabsTrigger>
          <TabsTrigger value="documents" className="shrink-0 gap-1.5 px-3">
            <FolderOpen className="h-4 w-4" />
            <span>{t('tabs.documents')}</span>
            <Badge variant="secondary" className="ml-1">
              {patient._count.documents}
            </Badge>
          </TabsTrigger>
          <TabsTrigger value="appointments" className="shrink-0 gap-1.5 px-3">
            <Calendar className="h-4 w-4" />
            <span>{t('tabs.appointments')}</span>
          </TabsTrigger>
          <TabsTrigger value="treatments" className="shrink-0 gap-1.5 px-3">
            <Stethoscope className="h-4 w-4" />
            <span>{t('tabs.treatments')}</span>
          </TabsTrigger>
          <TabsTrigger value="billing" className="shrink-0 gap-1.5 px-3">
            <CreditCard className="h-4 w-4" />
            <span>{t('tabs.billing')}</span>
          </TabsTrigger>
          <TabsTrigger value="forms" className="shrink-0 gap-1.5 px-3">
            <FileCheck className="h-4 w-4" />
            <span>{t('tabs.forms')}</span>
          </TabsTrigger>
          <TabsTrigger value="insurance" className="shrink-0 gap-1.5 px-3">
            <Shield className="h-4 w-4" />
            <span>{t('tabs.insurance')}</span>
          </TabsTrigger>
        </TabsList>

        {/* Overview Tab */}
        <TabsContent value="overview" className="space-y-6">
          <Patient360 patientId={patient.id} />
          <div className="grid gap-6 md:grid-cols-2">
            {/* Contact Information */}
            <Card>
              <CardHeader>
                <CardTitle>{t('contactInfo')}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center gap-3">
                  <Phone className="h-4 w-4 text-muted-foreground" />
                  <div>
                    <p className="text-sm text-muted-foreground">{t('phone')}</p>
                    <p>{patient.phone}</p>
                    {patient.alternatePhone && (
                      <p className="text-sm text-muted-foreground">{patient.alternatePhone}</p>
                    )}
                  </div>
                </div>
                {patient.email && (
                  <div className="flex items-center gap-3">
                    <Mail className="h-4 w-4 text-muted-foreground" />
                    <div>
                      <p className="text-sm text-muted-foreground">{t('email')}</p>
                      <p>{patient.email}</p>
                    </div>
                  </div>
                )}
                {patient.address && (
                  <div className="flex items-center gap-3">
                    <MapPin className="h-4 w-4 text-muted-foreground" />
                    <div>
                      <p className="text-sm text-muted-foreground">{t('address')}</p>
                      <p>{patient.address}</p>
                      <p className="text-sm text-muted-foreground">
                        {[patient.city, patient.state, patient.pincode].filter(Boolean).join(', ')}
                      </p>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Personal Details */}
            <Card>
              <CardHeader>
                <CardTitle>{t('personalDetails')}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <p className="text-sm text-muted-foreground">{t('dateOfBirth')}</p>
                    <p>
                      {fmt.formatDate(patient.dateOfBirth, {
                        day: 'numeric',
                        month: 'long',
                        year: 'numeric',
                      })}
                    </p>
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground">{t('gender')}</p>
                    <p>
                      {patient.gender
                        ? tGender.has(patient.gender)
                          ? tGender(patient.gender)
                          : patient.gender
                        : t('na')}
                    </p>
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground">{t('bloodGroup')}</p>
                    <p>{formatBloodGroup(patient.bloodGroup)}</p>
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground">{t('occupation')}</p>
                    <p>{patient.occupation || t('na')}</p>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Emergency Contact */}
            <Card>
              <CardHeader>
                <CardTitle>{t('emergencyContact')}</CardTitle>
              </CardHeader>
              <CardContent>
                {patient.emergencyContactName ? (
                  <div className="space-y-2">
                    <div>
                      <p className="text-sm text-muted-foreground">{t('name')}</p>
                      <p>{patient.emergencyContactName}</p>
                    </div>
                    <div>
                      <p className="text-sm text-muted-foreground">{t('phone')}</p>
                      <p>{patient.emergencyContactPhone}</p>
                    </div>
                    <div>
                      <p className="text-sm text-muted-foreground">{t('relation')}</p>
                      <p>{patient.emergencyContactRelation}</p>
                    </div>
                  </div>
                ) : (
                  <p className="text-muted-foreground">{t('noEmergencyContact')}</p>
                )}
              </CardContent>
            </Card>

            {/* Medical History Summary (the patients list's "Medical history" links here) */}
            <Card id="medical-history" className="scroll-mt-4">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Heart className="h-4 w-4" />
                  {t('medicalHistory')}
                </CardTitle>
              </CardHeader>
              <CardContent>
                {patient.medicalHistory ? (
                  <div className="space-y-3">
                    {allergySummary(patient.medicalHistory) && (
                      <div>
                        <p className="text-sm text-muted-foreground">{t('allergies')}</p>
                        <Badge variant="destructive" className="mt-1">
                          {allergySummary(patient.medicalHistory)}
                        </Badge>
                      </div>
                    )}
                    {(() => {
                      const conditions = [
                        patient.medicalHistory.hasDiabetes && 'Diabetes',
                        patient.medicalHistory.hasHypertension && 'High blood pressure',
                        patient.medicalHistory.hasHeartDisease && 'Heart disease',
                        patient.medicalHistory.hasBleedingDisorder && 'Bleeding disorder',
                        patient.medicalHistory.hasAsthma && 'Asthma',
                        patient.medicalHistory.hasThyroid && 'Thyroid disorder',
                        patient.medicalHistory.hasEpilepsy && 'Epilepsy / seizures',
                        patient.medicalHistory.isPregnant && 'Pregnant',
                        patient.medicalHistory.otherConditions,
                      ].filter(Boolean) as string[]
                      return conditions.length ? (
                        <div>
                          <p className="text-sm text-muted-foreground">{t('chronicConditions')}</p>
                          <div className="mt-1 flex flex-wrap gap-1">
                            {conditions.map((condition) => (
                              <Badge key={condition} variant="secondary">
                                {condition}
                              </Badge>
                            ))}
                          </div>
                        </div>
                      ) : null
                    })()}
                    {patient.medicalHistory.currentMedications && (
                      <div>
                        <p className="text-sm text-muted-foreground">{t('currentMedications')}</p>
                        <p className="text-sm">{patient.medicalHistory.currentMedications}</p>
                      </div>
                    )}
                    {patient.medicalHistory.previousDentalWork && (
                      <div>
                        <p className="text-sm text-muted-foreground">Previous dental work</p>
                        <p className="text-sm">{patient.medicalHistory.previousDentalWork}</p>
                      </div>
                    )}
                    {patient.medicalHistory.additionalNotes && (
                      <div>
                        <p className="text-sm text-muted-foreground">Medical notes</p>
                        <p className="text-sm">{patient.medicalHistory.additionalNotes}</p>
                      </div>
                    )}
                    <Button asChild variant="outline" size="sm">
                      <Link href={`/patients/${patient.id}/edit`}>Edit medical history</Link>
                    </Button>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <p className="text-muted-foreground">{t('noMedicalHistory')}</p>
                    <Button asChild variant="outline" size="sm">
                      <Link href={`/patients/${patient.id}/edit`}>Add medical history</Link>
                    </Button>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* Dental Chart Tab */}
        <TabsContent value="dental-chart" className="space-y-6">
          <DentalChart patientId={patient.id} />
        </TabsContent>

        {/* Timeline Tab */}
        <TabsContent value="timeline" className="space-y-6">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle>{t('timelineTitle')}</CardTitle>
                <CardDescription>{t('timelineDesc')}</CardDescription>
              </div>
              <Select value={timelineFilter} onValueChange={setTimelineFilter}>
                <SelectTrigger className="w-45">
                  <SelectValue placeholder={t('filterByType')} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">{t('filter.all')}</SelectItem>
                  <SelectItem value="appointment">{t('filter.appointment')}</SelectItem>
                  <SelectItem value="treatment">{t('filter.treatment')}</SelectItem>
                  <SelectItem value="payment">{t('filter.payment')}</SelectItem>
                  <SelectItem value="document">{t('filter.document')}</SelectItem>
                  <SelectItem value="prescription">{t('filter.prescription')}</SelectItem>
                  <SelectItem value="lab_order">{t('filter.labOrder')}</SelectItem>
                </SelectContent>
              </Select>
            </CardHeader>
            <CardContent>
              {timelineLoading ? (
                <div className="space-y-4">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <div key={i} className="flex gap-4">
                      <Skeleton className="h-10 w-10 rounded-full" />
                      <div className="flex-1 space-y-2">
                        <Skeleton className="h-4 w-48" />
                        <Skeleton className="h-3 w-32" />
                      </div>
                    </div>
                  ))}
                </div>
              ) : timelineEvents.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-50">
                  <History className="h-12 w-12 text-muted-foreground mb-4" />
                  <p className="text-muted-foreground">{t('noEvents')}</p>
                </div>
              ) : (
                <div className="relative">
                  {/* Timeline line */}
                  <div className="absolute left-5 top-0 bottom-0 w-px bg-border" />

                  <div className="space-y-6">
                    {timelineEvents.map((event, index) => {
                      const getEventIcon = () => {
                        switch (event.type) {
                          case 'appointment':
                            return <Calendar className="h-4 w-4" />
                          case 'treatment':
                            return <Stethoscope className="h-4 w-4" />
                          case 'payment':
                            return <CreditCard className="h-4 w-4" />
                          case 'document':
                            return <FileText className="h-4 w-4" />
                          case 'prescription':
                            return <Pill className="h-4 w-4" />
                          case 'lab_order':
                            return <TestTube className="h-4 w-4" />
                          default:
                            return <User className="h-4 w-4" />
                        }
                      }

                      const getEventColor = () => {
                        switch (event.type) {
                          case 'appointment':
                            return 'bg-blue-100 text-blue-600 border-blue-200'
                          case 'treatment':
                            return 'bg-green-100 text-green-600 border-green-200'
                          case 'payment':
                            return 'bg-yellow-100 text-yellow-600 border-yellow-200'
                          case 'document':
                            return 'bg-purple-100 text-purple-600 border-purple-200'
                          case 'prescription':
                            return 'bg-orange-100 text-orange-600 border-orange-200'
                          case 'lab_order':
                            return 'bg-pink-100 text-pink-600 border-pink-200'
                          default:
                            return 'bg-muted text-muted-foreground border-border'
                        }
                      }

                      return (
                        <div key={event.id} className="relative flex gap-4 pl-1">
                          {/* Timeline dot */}
                          <div
                            className={`relative z-10 flex h-10 w-10 items-center justify-center rounded-full border-2 ${getEventColor()}`}
                          >
                            {getEventIcon()}
                          </div>

                          {/* Event content */}
                          <div className="flex-1 pb-6">
                            <div className="flex items-start justify-between">
                              <div>
                                <p className="font-medium">{event.title}</p>
                                {event.description && (
                                  <p className="text-sm text-muted-foreground">
                                    {event.description}
                                  </p>
                                )}
                              </div>
                              <div className="text-right">
                                <p className="text-sm text-muted-foreground">
                                  {fmt.formatDate(event.date, {
                                    day: 'numeric',
                                    month: 'long',
                                    year: 'numeric',
                                  })}
                                </p>
                                <p className="text-xs text-muted-foreground">
                                  {fmt.formatTime(event.date)}
                                </p>
                              </div>
                            </div>

                            {event.status && (
                              <Badge
                                variant={
                                  event.status === 'COMPLETED' || event.status === 'PAID'
                                    ? 'default'
                                    : event.status === 'CANCELLED'
                                      ? 'destructive'
                                      : 'secondary'
                                }
                                className="mt-2"
                              >
                                {event.status}
                              </Badge>
                            )}

                            {/* Additional metadata display */}
                            {event.metadata && Object.keys(event.metadata).length > 0 && (
                              <div className="mt-2 flex flex-wrap gap-2">
                                {event.metadata.toothNumbers && (
                                  <span className="text-xs bg-muted px-2 py-1 rounded">
                                    {t('teeth', { teeth: event.metadata.toothNumbers })}
                                  </span>
                                )}
                                {event.metadata.cost && (
                                  <span className="text-xs bg-muted px-2 py-1 rounded">
                                    {fmt.formatCurrency(Number(event.metadata.cost))}
                                  </span>
                                )}
                                {event.metadata.amount && (
                                  <span className="text-xs bg-muted px-2 py-1 rounded">
                                    {fmt.formatCurrency(Number(event.metadata.amount))}
                                  </span>
                                )}
                              </div>
                            )}
                          </div>
                        </div>
                      )
                    })}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Documents Tab */}
        <TabsContent value="documents" className="space-y-6">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle>{t('documentsTitle')}</CardTitle>
                <CardDescription>{t('documentsDesc')}</CardDescription>
              </div>
              <div className="flex items-center gap-2">
                {imageDocuments.length >= 2 && (
                  <Button
                    variant={compareMode ? 'default' : 'outline'}
                    size="sm"
                    onClick={() => {
                      setCompareMode((m) => !m)
                      setCompareSelection([])
                    }}
                  >
                    {compareMode ? t('cancelCompare') : t('compare')}
                  </Button>
                )}
                {compareMode && compareSelection.length === 2 && (
                  <Button size="sm" onClick={() => setCompareOpen(true)}>
                    {t('compareSelected')}
                  </Button>
                )}
                <Dialog open={uploadDialogOpen} onOpenChange={setUploadDialogOpen}>
                  <DialogTrigger asChild>
                    <Button>
                      <Upload className="h-4 w-4 mr-2" />
                      {t('uploadDocument')}
                    </Button>
                  </DialogTrigger>
                  <DialogContent>
                    <DialogHeader>
                      <DialogTitle>{t('uploadDocument')}</DialogTitle>
                      <DialogDescription>{t('uploadDialogDesc')}</DialogDescription>
                    </DialogHeader>
                    <div className="space-y-4 py-4">
                      <div className="space-y-2">
                        <Label htmlFor="file">{t('file')}</Label>
                        <Input
                          id="file"
                          type="file"
                          accept=".jpg,.jpeg,.png,.gif,.webp,.pdf,.doc,.docx"
                          onChange={(e) => setUploadFile(e.target.files?.[0] || null)}
                        />
                        <p className="text-xs text-muted-foreground">{t('supportedFormats')}</p>
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="type">{t('documentType')}</Label>
                        <Select value={uploadType} onValueChange={setUploadType}>
                          <SelectTrigger>
                            <SelectValue placeholder={t('selectType')} />
                          </SelectTrigger>
                          <SelectContent>
                            {DOCUMENT_TYPES.map((type) => (
                              <SelectItem key={type.value} value={type.value}>
                                {docTypeLabel(type.value)}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="description">{t('descriptionOptional')}</Label>
                        <Textarea
                          id="description"
                          placeholder={t('descriptionPlaceholder')}
                          value={uploadDescription}
                          onChange={(e) => setUploadDescription(e.target.value)}
                        />
                      </div>
                    </div>
                    <DialogFooter>
                      <Button variant="outline" onClick={() => setUploadDialogOpen(false)}>
                        {tCommon('actions.cancel')}
                      </Button>
                      <Button onClick={handleUploadDocument} disabled={uploading}>
                        {uploading && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                        {t('upload')}
                      </Button>
                    </DialogFooter>
                  </DialogContent>
                </Dialog>
              </div>
            </CardHeader>
            <CardContent>
              {patient.documents.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-50 text-center">
                  <FolderOpen className="h-12 w-12 text-muted-foreground mb-4" />
                  <p className="text-muted-foreground">{t('noDocuments')}</p>
                  <p className="text-sm text-muted-foreground">{t('noDocumentsHint')}</p>
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      {compareMode && <TableHead className="w-10" />}
                      <TableHead>{t('colDocument')}</TableHead>
                      <TableHead>{t('colType')}</TableHead>
                      <TableHead>{t('colSize')}</TableHead>
                      <TableHead>{t('colDate')}</TableHead>
                      <TableHead className="text-right">{t('colActions')}</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {patient.documents.map((doc) => {
                      const IconComponent = getDocumentTypeIcon(doc.documentType)
                      const isImage = doc.fileType.startsWith('image/')
                      const isSelected = compareSelection.some((d) => d.id === doc.id)
                      return (
                        <TableRow key={doc.id} className={isSelected ? 'bg-blue-50' : ''}>
                          {compareMode && (
                            <TableCell>
                              {isImage && (
                                <input
                                  type="checkbox"
                                  checked={isSelected}
                                  onChange={() => handleToggleCompare(doc)}
                                  className="h-4 w-4"
                                />
                              )}
                            </TableCell>
                          )}
                          <TableCell>
                            <div className="flex items-center gap-3">
                              {isImage ? (
                                <div
                                  className="flex h-10 w-10 items-center justify-center rounded bg-muted overflow-hidden cursor-pointer"
                                  onClick={() => {
                                    const idx = imageDocuments.findIndex((d) => d.id === doc.id)
                                    setViewerIndex(idx >= 0 ? idx : 0)
                                    setViewDocument(doc)
                                  }}
                                >
                                  <img
                                    src={uploadUrl(doc.filePath)}
                                    alt=""
                                    className="h-10 w-10 object-cover"
                                  />
                                </div>
                              ) : (
                                <div className="flex h-10 w-10 items-center justify-center rounded bg-muted">
                                  <IconComponent className="h-5 w-5 text-muted-foreground" />
                                </div>
                              )}
                              <div>
                                <p className="font-medium">{doc.originalName}</p>
                                {doc.description && (
                                  <p className="text-sm text-muted-foreground">{doc.description}</p>
                                )}
                                {doc.annotations &&
                                  (doc.annotations as Annotation[]).length > 0 && (
                                    <Badge variant="secondary" className="text-xs mt-0.5">
                                      {t('annotations', {
                                        count: (doc.annotations as Annotation[]).length,
                                      })}
                                    </Badge>
                                  )}
                              </div>
                            </div>
                          </TableCell>
                          <TableCell>
                            <Badge variant="outline">{docTypeLabel(doc.documentType)}</Badge>
                          </TableCell>
                          <TableCell>{formatFileSize(doc.fileSize)}</TableCell>
                          <TableCell>{fmt.formatDate(doc.createdAt)}</TableCell>
                          <TableCell className="text-right">
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <Button variant="ghost" size="icon">
                                  <MoreHorizontal className="h-4 w-4" />
                                </Button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="end">
                                {isImage && (
                                  <>
                                    <DropdownMenuItem
                                      onClick={() => {
                                        const idx = imageDocuments.findIndex((d) => d.id === doc.id)
                                        setViewerIndex(idx >= 0 ? idx : 0)
                                        setViewDocument(doc)
                                      }}
                                    >
                                      <Eye className="h-4 w-4 mr-2" />
                                      {t('view')}
                                    </DropdownMenuItem>
                                    <DropdownMenuItem onClick={() => setAnnotateDocument(doc)}>
                                      <Pen className="h-4 w-4 mr-2" />
                                      {t('annotate')}
                                    </DropdownMenuItem>
                                  </>
                                )}
                                <DropdownMenuItem onClick={() => handleDownloadDocument(doc)}>
                                  <Download className="h-4 w-4 mr-2" />
                                  {t('download')}
                                </DropdownMenuItem>
                                <DropdownMenuSeparator />
                                <DropdownMenuItem
                                  className="text-destructive"
                                  onClick={() => handleDeleteDocument(doc.id)}
                                >
                                  <Trash2 className="h-4 w-4 mr-2" />
                                  {t('delete')}
                                </DropdownMenuItem>
                              </DropdownMenuContent>
                            </DropdownMenu>
                          </TableCell>
                        </TableRow>
                      )
                    })}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>

          {/* Image Viewer */}
          {viewDocument && (
            <ImageViewer
              open={!!viewDocument}
              onOpenChange={(open) => {
                if (!open) setViewDocument(null)
              }}
              src={uploadUrl(viewDocument.filePath)}
              title={viewDocument.originalName}
              subtitle={viewDocument.description || docTypeLabel(viewDocument.documentType)}
              images={viewerImages}
              currentIndex={viewerIndex}
              onIndexChange={(idx) => {
                setViewerIndex(idx)
                setViewDocument(imageDocuments[idx])
              }}
              onDownload={() => handleDownloadDocument(viewDocument)}
              onAnnotate={() => {
                setViewDocument(null)
                setAnnotateDocument(viewDocument)
              }}
              onCompare={
                imageDocuments.length >= 2
                  ? () => {
                      setViewDocument(null)
                      setCompareMode(true)
                    }
                  : undefined
              }
            />
          )}

          {/* Image Annotator */}
          {annotateDocument && (
            <ImageAnnotator
              open={!!annotateDocument}
              onOpenChange={(open) => {
                if (!open) setAnnotateDocument(null)
              }}
              src={uploadUrl(annotateDocument.filePath)}
              title={annotateDocument.originalName}
              annotations={(annotateDocument.annotations as Annotation[]) || []}
              onSave={(anns) => handleSaveAnnotations(annotateDocument.id, anns)}
            />
          )}

          {/* Image Compare */}
          {compareSelection.length === 2 && (
            <ImageCompare
              open={compareOpen}
              onOpenChange={setCompareOpen}
              before={{
                src: uploadUrl(compareSelection[0].filePath),
                title: compareSelection[0].originalName,
                date: fmt.formatDate(compareSelection[0].createdAt),
              }}
              after={{
                src: uploadUrl(compareSelection[1].filePath),
                title: compareSelection[1].originalName,
                date: fmt.formatDate(compareSelection[1].createdAt),
              }}
            />
          )}
        </TabsContent>

        {/* Appointments Tab */}
        <TabsContent value="appointments" className="space-y-6">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle>{t('appointmentsTitle')}</CardTitle>
                <CardDescription>{t('appointmentsDesc')}</CardDescription>
              </div>
              <Button asChild>
                <Link href={`/appointments/new?patientId=${patient.id}`}>
                  <Calendar className="h-4 w-4 mr-2" />
                  {t('newAppointment')}
                </Link>
              </Button>
            </CardHeader>
            <CardContent>
              {patient.appointments.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-50">
                  <Calendar className="h-12 w-12 text-muted-foreground mb-4" />
                  <p className="text-muted-foreground">{t('noAppointments')}</p>
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>{t('colDateTime')}</TableHead>
                      <TableHead>{t('colType')}</TableHead>
                      <TableHead>{t('colDoctor')}</TableHead>
                      <TableHead>{t('colStatus')}</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {patient.appointments.map((apt: any) => {
                      const aptTypeLabel = String(apt.appointmentType || '')
                        .toLowerCase()
                        .replaceAll('_', ' ')
                        .replace(/\b\w/g, (c) => c.toUpperCase())
                      const aptStatusLabel = String(apt.status || '')
                        .toLowerCase()
                        .replaceAll('_', ' ')
                        .replace(/\b\w/g, (c) => c.toUpperCase())
                      return (
                      <TableRow key={apt.id}>
                        <TableCell>
                          <div>
                            <p className="font-medium tabular-nums">{fmt.formatDate(apt.scheduledDate)}</p>
                            <p className="text-sm text-muted-foreground tabular-nums">
                              {apt.scheduledTime || fmt.formatTime(apt.scheduledDate)}
                            </p>
                          </div>
                        </TableCell>
                        <TableCell>{aptTypeLabel}</TableCell>
                        <TableCell>
                          {apt.doctor
                            ? t('doctorName', {
                                name: `${apt.doctor.firstName} ${apt.doctor.lastName}`,
                              })
                            : t('notAssigned')}
                        </TableCell>
                        <TableCell>
                          <Badge
                            variant={
                              apt.status === 'COMPLETED'
                                ? 'default'
                                : apt.status === 'CANCELLED'
                                  ? 'destructive'
                                  : 'secondary'
                            }
                          >
                            {aptStatusLabel}
                          </Badge>
                        </TableCell>
                      </TableRow>
                      )
                    })}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Treatments Tab */}
        <TabsContent value="treatments" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>{t('treatmentHistory')}</CardTitle>
              <CardDescription>{t('treatmentHistoryDesc')}</CardDescription>
            </CardHeader>
            <CardContent>
              {patient.treatments.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-50">
                  <Stethoscope className="h-12 w-12 text-muted-foreground mb-4" />
                  <p className="text-muted-foreground">{t('noTreatments')}</p>
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>{t('colDate')}</TableHead>
                      <TableHead>{t('colProcedure')}</TableHead>
                      <TableHead>{t('colCategory')}</TableHead>
                      <TableHead>{t('colDoctor')}</TableHead>
                      <TableHead>{t('colStatus')}</TableHead>
                      <TableHead className="text-right">CareLoop WhatsApp</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {patient.treatments.map((treatment) => (
                      <TableRow key={treatment.id}>
                        <TableCell>{fmt.formatDate(treatment.createdAt)}</TableCell>
                        <TableCell className="font-medium">{treatment.procedure.name}</TableCell>
                        <TableCell>
                          <Badge variant="outline">{treatment.procedure.category}</Badge>
                        </TableCell>
                        <TableCell>
                          {treatment.doctor
                            ? t('doctorName', {
                                name: `${treatment.doctor.firstName} ${treatment.doctor.lastName}`,
                              })
                            : t('na')}
                        </TableCell>
                        <TableCell>
                          <Badge
                            variant={
                              treatment.status === 'COMPLETED'
                                ? 'default'
                                : treatment.status === 'CANCELLED'
                                  ? 'destructive'
                                  : 'secondary'
                            }
                          >
                            {treatment.status}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right">
                          {patient.phone ? (
                            <a
                              href={buildWhatsAppLink(
                                patient.phone,
                                buildPostOpWhatsAppMessage({
                                  clinicName: 'our clinic',
                                  patientName: `${patient.firstName} ${patient.lastName}`,
                                  procedureName: treatment.procedure.name,
                                  doctorName: treatment.doctor
                                    ? `Dr. ${treatment.doctor.firstName} ${treatment.doctor.lastName}`.replace(
                                        /^Dr\.\s+Dr\.\s+/i,
                                        'Dr. '
                                      )
                                    : null,
                                })
                              )}
                              target="_blank"
                              rel="noopener noreferrer"
                            >
                              <Button
                                variant="ghost"
                                size="sm"
                                className="h-7 text-xs text-emerald-700 hover:text-emerald-800 hover:bg-emerald-50 gap-1 font-medium"
                              >
                                <MessageSquare className="h-3.5 w-3.5 text-emerald-600" />
                                Post-op
                              </Button>
                            </a>
                          ) : (
                            <span className="text-xs text-slate-400">No phone</span>
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Billing Tab */}
        <TabsContent value="billing" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>{t('billingHistory')}</CardTitle>
              <CardDescription>{t('billingHistoryDesc')}</CardDescription>
            </CardHeader>
            <CardContent>
              {patient.invoices.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-50">
                  <CreditCard className="h-12 w-12 text-muted-foreground mb-4" />
                  <p className="text-muted-foreground">{t('noInvoices')}</p>
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>{t('colInvoice')}</TableHead>
                      <TableHead>{t('colDate')}</TableHead>
                      <TableHead>{t('colAmount')}</TableHead>
                      <TableHead>{t('colPaid')}</TableHead>
                      <TableHead>{t('colStatus')}</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {patient.invoices.map((invoice: any) => {
                      const totalPaid =
                        invoice.paidAmount != null
                          ? Number(invoice.paidAmount)
                          : (invoice.payments || [])
                              .filter((p: any) => p.status === 'COMPLETED')
                              .reduce((sum: number, p: any) => sum + Number(p.amount), 0)
                      const statusLabel = String(invoice.status || '')
                        .toLowerCase()
                        .replaceAll('_', ' ')
                        .replace(/\b\w/g, (c) => c.toUpperCase())
                      return (
                        <TableRow key={invoice.id}>
                          <TableCell className="font-medium tabular-nums">
                            {invoice.invoiceNo || invoice.invoiceNumber || '—'}
                          </TableCell>
                          <TableCell className="tabular-nums">
                            {fmt.formatDate(invoice.createdAt)}
                          </TableCell>
                          <TableCell className="tabular-nums">
                            {fmt.formatCurrency(invoice.totalAmount)}
                          </TableCell>
                          <TableCell className="tabular-nums">
                            {fmt.formatCurrency(totalPaid)}
                          </TableCell>
                          <TableCell>
                            <Badge
                              variant={
                                invoice.status === 'PAID'
                                  ? 'default'
                                  : invoice.status === 'CANCELLED'
                                    ? 'destructive'
                                    : 'secondary'
                              }
                            >
                              {statusLabel}
                            </Badge>
                          </TableCell>
                        </TableRow>
                      )
                    })}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Forms Tab */}
        <TabsContent value="forms" className="space-y-6">
          <PatientFormSubmissions patientId={patient.id} />
        </TabsContent>

        {/* Insurance Tab */}
        <TabsContent value="insurance" className="space-y-6">
          <PatientInsurance patientId={patient.id} />
        </TabsContent>
      </Tabs>
      {ConfirmDialogComponent}
    </div>
  )
}
