'use client'

import { useState, useEffect, useCallback } from 'react'
import { useTranslations } from 'next-intl'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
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
} from '@/components/ui/dialog'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip'
import { Checkbox } from '@/components/ui/checkbox'
import { useToast } from '@/hooks/use-toast'
import { useClinicFormatters } from '@/components/i18n/clinic-locale-provider'
import { Loader2 } from 'lucide-react'
import {
  FDI_QUADRANTS,
  hasDentalChartChanges,
  isAnteriorTooth,
  type DentalChartFormSnapshot,
} from '@/lib/dental-chart-constants'

interface DentalChartEntry {
  id: string
  toothNumber: number
  toothNotation: string
  condition: string
  severity: string
  mesial: boolean
  distal: boolean
  occlusal: boolean
  buccal: boolean
  lingual: boolean
  notes?: string
  diagnosedDate: string
  resolvedDate?: string
}

interface DentalChartProps {
  patientId: string
}

// Condition/severity display labels live in the `clinical.chart.condition` /
// `.severity` catalogues, resolved by value; only the value and swatch colour
// stay in code so the stored enum values remain English.
const TOOTH_CONDITIONS = [
  { value: 'HEALTHY', color: 'bg-green-500' },
  { value: 'CARIES', color: 'bg-red-500' },
  { value: 'FILLED', color: 'bg-blue-500' },
  { value: 'CROWN', color: 'bg-yellow-500' },
  { value: 'BRIDGE', color: 'bg-orange-500' },
  { value: 'IMPLANT', color: 'bg-purple-500' },
  { value: 'ROOT_CANAL', color: 'bg-pink-500' },
  { value: 'EXTRACTION', color: 'bg-gray-700' },
  { value: 'MISSING', color: 'bg-gray-400' },
  { value: 'FRACTURED', color: 'bg-amber-600' },
  { value: 'SENSITIVE', color: 'bg-cyan-500' },
  { value: 'MOBILITY', color: 'bg-indigo-500' },
  { value: 'ABSCESS', color: 'bg-rose-700' },
  { value: 'PERIODONTAL', color: 'bg-teal-600' },
]

const SEVERITY_VALUES = ['MILD', 'MODERATE', 'SEVERE']

// FDI notation tooth positions (facing patient: molars at edges, incisors at midline)
const UPPER_RIGHT = FDI_QUADRANTS.upperRight
const UPPER_LEFT = FDI_QUADRANTS.upperLeft
const LOWER_LEFT = FDI_QUADRANTS.lowerLeft
const LOWER_RIGHT = FDI_QUADRANTS.lowerRight

const PEDO_UPPER_RIGHT = FDI_QUADRANTS.pedoUpperRight
const PEDO_UPPER_LEFT = FDI_QUADRANTS.pedoUpperLeft
const PEDO_LOWER_LEFT = FDI_QUADRANTS.pedoLowerLeft
const PEDO_LOWER_RIGHT = FDI_QUADRANTS.pedoLowerRight

// Tooth-type keys into the `clinical.chart.toothName` catalogue, by FDI number.
const TOOTH_NAME_KEYS: Record<number, string> = {
  // Upper right
  18: 'thirdMolar',
  17: 'secondMolar',
  16: 'firstMolar',
  15: 'secondPremolar',
  14: 'firstPremolar',
  13: 'canine',
  12: 'lateralIncisor',
  11: 'centralIncisor',
  // Upper left
  21: 'centralIncisor',
  22: 'lateralIncisor',
  23: 'canine',
  24: 'firstPremolar',
  25: 'secondPremolar',
  26: 'firstMolar',
  27: 'secondMolar',
  28: 'thirdMolar',
  // Lower left
  31: 'centralIncisor',
  32: 'lateralIncisor',
  33: 'canine',
  34: 'firstPremolar',
  35: 'secondPremolar',
  36: 'firstMolar',
  37: 'secondMolar',
  38: 'thirdMolar',
  // Lower right
  41: 'centralIncisor',
  42: 'lateralIncisor',
  43: 'canine',
  44: 'firstPremolar',
  45: 'secondPremolar',
  46: 'firstMolar',
  47: 'secondMolar',
  48: 'thirdMolar',
}

function getConditionColor(condition: string): string {
  const found = TOOTH_CONDITIONS.find((c) => c.value === condition)
  return found?.color || 'bg-gray-300'
}

interface ToothProps {
  number: number
  entries: DentalChartEntry[]
  onClick: (toothNumber: number) => void
  isUpper: boolean
}

function Tooth({ number, entries, onClick, isUpper }: ToothProps) {
  const t = useTranslations('clinical.chart')
  const activeEntry = entries.find((e) => !e.resolvedDate)
  const condition = activeEntry?.condition || 'HEALTHY'
  const isMissing = condition === 'MISSING' || condition === 'EXTRACTION'

  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>
          <button
            type="button"
            onClick={() => onClick(number)}
            className={`relative w-10 h-14 rounded-md border transition-all duration-150 active:scale-95 hover:scale-105 hover:border-teal-500 hover:shadow-md focus:outline-hidden focus:ring-2 focus:ring-teal-500/50 cursor-pointer ${
              isMissing ? 'opacity-35 border-dashed border-slate-300' : 'border-border'
            }`}
          >
            {/* Tooth body */}
            <div
              className={`absolute inset-1 rounded-sm ${getConditionColor(condition)} transition-colors shadow-inner`}
            >
              {/* Crown area indicator with glossy 3D curve */}
              {!isMissing && (
                <div
                  className={`absolute ${isUpper ? 'bottom-0.5' : 'top-0.5'} left-0.5 right-0.5 h-2.5 rounded-xs bg-white/40`}
                />
              )}
            </div>
            {/* Tooth number */}
            <span className="absolute inset-0 flex items-center justify-center font-mono text-[11px] font-bold text-white drop-shadow-md tracking-tight">
              {number}
            </span>
            {/* Surface indicators */}
            {activeEntry &&
              (activeEntry.mesial ||
                activeEntry.distal ||
                activeEntry.occlusal ||
                activeEntry.buccal ||
                activeEntry.lingual) && (
                <div className="absolute -top-1 -right-1 w-3 h-3 bg-amber-400 rounded-full border border-white shadow-xs animate-pulse" />
              )}
          </button>
        </TooltipTrigger>
        <TooltipContent>
          <div className="text-sm">
            <p className="font-semibold">
              {number} - {TOOTH_NAME_KEYS[number] ? t(`toothName.${TOOTH_NAME_KEYS[number]}`) : `FDI ${number}`}
            </p>
            <p className={`${isMissing ? 'text-muted-foreground' : ''}`}>
              {t.has(`condition.${condition}`) ? t(`condition.${condition}`) : condition}
              {activeEntry?.severity &&
                activeEntry.severity !== 'MILD' &&
                ` (${t.has(`severity.${activeEntry.severity}`) ? t(`severity.${activeEntry.severity}`) : activeEntry.severity})`}
            </p>
            {activeEntry?.notes && (
              <p className="text-muted-foreground text-xs mt-1">{activeEntry.notes}</p>
            )}
          </div>
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  )
}

export function DentalChart({ patientId }: DentalChartProps) {
  const { toast } = useToast()
  const t = useTranslations('clinical.chart')
  const { formatDate } = useClinicFormatters()
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [dentitionMode, setDentitionMode] = useState<'adult' | 'pedo'>('adult')
  const [chartData, setChartData] = useState<Record<number, DentalChartEntry[]>>({})
  const [selectedTooth, setSelectedTooth] = useState<number | null>(null)
  const [dialogOpen, setDialogOpen] = useState(false)

  // Form state for new entry
  const [formCondition, setFormCondition] = useState('HEALTHY')
  const [formSeverity, setFormSeverity] = useState('MILD')
  const [formNotes, setFormNotes] = useState('')
  const [formSurfaces, setFormSurfaces] = useState({
    mesial: false,
    distal: false,
    occlusal: false,
    buccal: false,
    lingual: false,
  })
  const [initialFormState, setInitialFormState] = useState<DentalChartFormSnapshot | null>(null)

  const fetchChartData = useCallback(async () => {
    try {
      setLoading(true)
      const response = await fetch(`/api/dental-chart?patientId=${patientId}&isActive=true`)
      if (!response.ok) throw new Error('Failed to fetch dental chart')

      const data = await response.json()
      setChartData(data.chartData || {})
    } catch (error) {
      console.error('Error fetching dental chart:', error)
      toast({
        variant: 'destructive',
        title: t('toast.error'),
        description: t('toast.loadError'),
      })
    } finally {
      setLoading(false)
    }
  }, [patientId, toast, t])

  useEffect(() => {
    fetchChartData()
  }, [fetchChartData])

  const handleToothClick = (toothNumber: number) => {
    setSelectedTooth(toothNumber)
    const entries = chartData[toothNumber] || []
    const activeEntry = entries.find((e) => !e.resolvedDate)

    if (activeEntry) {
      const snapshot: DentalChartFormSnapshot = {
        condition: activeEntry.condition,
        severity: activeEntry.severity,
        notes: activeEntry.notes || '',
        mesial: activeEntry.mesial,
        distal: activeEntry.distal,
        occlusal: activeEntry.occlusal,
        buccal: activeEntry.buccal,
        lingual: activeEntry.lingual,
      }
      setFormCondition(snapshot.condition)
      setFormSeverity(snapshot.severity)
      setFormNotes(snapshot.notes)
      setFormSurfaces({
        mesial: snapshot.mesial,
        distal: snapshot.distal,
        occlusal: snapshot.occlusal,
        buccal: snapshot.buccal,
        lingual: snapshot.lingual,
      })
      setInitialFormState(snapshot)
    } else {
      const snapshot: DentalChartFormSnapshot = {
        condition: 'HEALTHY',
        severity: 'MILD',
        notes: '',
        mesial: false,
        distal: false,
        occlusal: false,
        buccal: false,
        lingual: false,
      }
      setFormCondition(snapshot.condition)
      setFormSeverity(snapshot.severity)
      setFormNotes(snapshot.notes)
      setFormSurfaces({
        mesial: false,
        distal: false,
        occlusal: false,
        buccal: false,
        lingual: false,
      })
      setInitialFormState(snapshot)
    }

    setDialogOpen(true)
  }

  const handleSaveEntry = async () => {
    if (!selectedTooth) return

    if (
      initialFormState &&
      !hasDentalChartChanges(initialFormState, {
        condition: formCondition,
        severity: formSeverity,
        notes: formNotes,
        ...formSurfaces,
      })
    ) {
      setDialogOpen(false)
      return
    }

    try {
      setSaving(true)

      const response = await fetch('/api/dental-chart', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          patientId,
          toothNumber: selectedTooth,
          condition: formCondition,
          severity: formSeverity,
          notes: formNotes || undefined,
          ...formSurfaces,
        }),
      })

      if (!response.ok) {
        const error = await response.json()
        throw new Error(error.error || t('toast.saveError'))
      }

      toast({
        title: t('toast.successTitle'),
        description: t('toast.toothUpdated', { number: selectedTooth }),
      })

      setDialogOpen(false)
      fetchChartData()
    } catch (error: any) {
      toast({
        variant: 'destructive',
        title: t('toast.error'),
        description: error.message || t('toast.saveError'),
      })
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return (
      <Card>
        <CardHeader>
          <Skeleton className="h-6 w-48" />
          <Skeleton className="h-4 w-64" />
        </CardHeader>
        <CardContent>
          <Skeleton className="h-75 w-full" />
        </CardContent>
      </Card>
    )
  }

  return (
    <Card>
      <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <CardTitle>{t('title')}</CardTitle>
          <CardDescription>{t('description')}</CardDescription>
        </div>
        <div className="flex items-center gap-1 rounded-lg border p-1 bg-muted/40 self-start">
          <Button
            type="button"
            size="sm"
            variant={dentitionMode === 'adult' ? 'default' : 'ghost'}
            className="h-7 px-2.5 text-xs"
            onClick={() => setDentitionMode('adult')}
          >
            Permanent (11–48)
          </Button>
          <Button
            type="button"
            size="sm"
            variant={dentitionMode === 'pedo' ? 'default' : 'ghost'}
            className="h-7 px-2.5 text-xs"
            onClick={() => setDentitionMode('pedo')}
          >
            Paediatric (51–85)
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        {/* Legend */}
        <div className="mb-6 flex flex-wrap gap-2">
          {TOOTH_CONDITIONS.map((condition) => (
            <div key={condition.value} className="flex items-center gap-1 text-xs">
              <div className={`w-3 h-3 rounded ${condition.color}`} />
              <span>{t.has(`condition.${condition.value}`) ? t(`condition.${condition.value}`) : condition.value}</span>
            </div>
          ))}
        </div>

        {/* Dental Chart Grid */}
        <div className="relative bg-linear-to-b from-pink-50 to-pink-100 dark:from-pink-950/20 dark:to-pink-900/20 rounded-xl p-6">
          {/* Upper jaw label */}
          <div className="text-center mb-2 text-sm font-medium text-muted-foreground">
            {t('upperJaw')}
          </div>

          {/* Upper teeth row */}
          <div className="flex justify-center gap-1 mb-4">
            <div className="flex gap-1">
              {(dentitionMode === 'adult' ? UPPER_RIGHT : PEDO_UPPER_RIGHT).map((num) => (
                <Tooth
                  key={num}
                  number={num}
                  entries={chartData[num] || []}
                  onClick={handleToothClick}
                  isUpper={true}
                />
              ))}
            </div>
            <div className="w-4" /> {/* Center gap */}
            <div className="flex gap-1">
              {(dentitionMode === 'adult' ? UPPER_LEFT : PEDO_UPPER_LEFT).map((num) => (
                <Tooth
                  key={num}
                  number={num}
                  entries={chartData[num] || []}
                  onClick={handleToothClick}
                  isUpper={true}
                />
              ))}
            </div>
          </div>

          {/* Divider */}
          <div className="border-t-2 border-dashed border-border my-4 relative">
            <span className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 bg-pink-100 dark:bg-pink-900/20 px-2 text-xs text-muted-foreground">
              {t('midline')}
            </span>
          </div>

          {/* Lower teeth row */}
          <div className="flex justify-center gap-1 mt-4">
            <div className="flex gap-1">
              {(dentitionMode === 'adult' ? LOWER_RIGHT : PEDO_LOWER_RIGHT).map((num) => (
                <Tooth
                  key={num}
                  number={num}
                  entries={chartData[num] || []}
                  onClick={handleToothClick}
                  isUpper={false}
                />
              ))}
            </div>
            <div className="w-4" /> {/* Center gap */}
            <div className="flex gap-1">
              {(dentitionMode === 'adult' ? LOWER_LEFT : PEDO_LOWER_LEFT).map((num) => (
                <Tooth
                  key={num}
                  number={num}
                  entries={chartData[num] || []}
                  onClick={handleToothClick}
                  isUpper={false}
                />
              ))}
            </div>
          </div>

          {/* Lower jaw label */}
          <div className="text-center mt-2 text-sm font-medium text-muted-foreground">
            {t('lowerJaw')}
          </div>

          {/* Quadrant labels */}
          <div className="absolute top-2 left-2 text-xs text-muted-foreground">{t('q1')}</div>
          <div className="absolute top-2 right-2 text-xs text-muted-foreground">{t('q2')}</div>
          <div className="absolute bottom-2 left-2 text-xs text-muted-foreground">{t('q4')}</div>
          <div className="absolute bottom-2 right-2 text-xs text-muted-foreground">{t('q3')}</div>
        </div>

        {/* Summary section */}
        <div className="mt-6 grid grid-cols-2 md:grid-cols-4 gap-4">
          <Card className="bg-green-50 dark:bg-green-950/20">
            <CardContent className="pt-4">
              <div className="text-2xl font-bold text-green-600">
                {32 -
                  Object.values(chartData)
                    .flat()
                    .filter(
                      (e) =>
                        !e.resolvedDate &&
                        (e.condition === 'MISSING' || e.condition === 'EXTRACTION')
                    ).length}
              </div>
              <div className="text-sm text-muted-foreground">{t('summary.present')}</div>
            </CardContent>
          </Card>
          <Card className="bg-red-50 dark:bg-red-950/20">
            <CardContent className="pt-4">
              <div className="text-2xl font-bold text-red-600">
                {
                  Object.values(chartData)
                    .flat()
                    .filter((e) => !e.resolvedDate && e.condition === 'CARIES').length
                }
              </div>
              <div className="text-sm text-muted-foreground">{t('summary.caries')}</div>
            </CardContent>
          </Card>
          <Card className="bg-blue-50 dark:bg-blue-950/20">
            <CardContent className="pt-4">
              <div className="text-2xl font-bold text-blue-600">
                {
                  Object.values(chartData)
                    .flat()
                    .filter((e) => !e.resolvedDate && e.condition === 'FILLED').length
                }
              </div>
              <div className="text-sm text-muted-foreground">{t('summary.filled')}</div>
            </CardContent>
          </Card>
          <Card className="bg-muted/50">
            <CardContent className="pt-4">
              <div className="text-2xl font-bold text-muted-foreground">
                {
                  Object.values(chartData)
                    .flat()
                    .filter(
                      (e) =>
                        !e.resolvedDate &&
                        (e.condition === 'MISSING' || e.condition === 'EXTRACTION')
                    ).length
                }
              </div>
              <div className="text-sm text-muted-foreground">{t('summary.missing')}</div>
            </CardContent>
          </Card>
        </div>

        {/* Tooth Detail Dialog */}
        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>
                {t('dialog.title', {
                  number: selectedTooth ?? '',
                  name: selectedTooth ? t(`toothName.${TOOTH_NAME_KEYS[selectedTooth]}`) : '',
                })}
              </DialogTitle>
              <DialogDescription>{t('dialog.description')}</DialogDescription>
            </DialogHeader>

            <div className="space-y-4 py-4">
              {/* Condition */}
              <div className="space-y-2">
                <Label>{t('dialog.conditionLabel')}</Label>
                <Select value={formCondition} onValueChange={setFormCondition}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {TOOTH_CONDITIONS.map((condition) => (
                      <SelectItem key={condition.value} value={condition.value}>
                        <div className="flex items-center gap-2">
                          <div className={`w-3 h-3 rounded ${condition.color}`} />
                          {t(`condition.${condition.value}`)}
                        </div>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* Severity */}
              <div className="space-y-2">
                <Label>{t('dialog.severityLabel')}</Label>
                <Select value={formSeverity} onValueChange={setFormSeverity}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {SEVERITY_VALUES.map((level) => (
                      <SelectItem key={level} value={level}>
                        {t(`severity.${level}`)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* Surfaces affected */}
              <div className="space-y-2">
                <Label>{t('dialog.surfacesLabel')}</Label>
                <div className="flex flex-wrap gap-4">
                  {Object.entries(formSurfaces)
                    .filter(
                      ([surface]) =>
                        surface !== 'occlusal' || !selectedTooth || !isAnteriorTooth(selectedTooth)
                    )
                    .map(([surface, checked]) => (
                      <div key={surface} className="flex items-center gap-2">
                      <Checkbox
                        id={surface}
                        checked={checked}
                        onCheckedChange={(value) =>
                          setFormSurfaces((prev) => ({ ...prev, [surface]: !!value }))
                        }
                      />
                      <label htmlFor={surface} className="text-sm">
                        {t(`surfaces.${surface}`)}
                      </label>
                    </div>
                  ))}
                </div>
              </div>

              {/* Notes */}
              <div className="space-y-2">
                <Label>{t('dialog.notesLabel')}</Label>
                <Textarea
                  placeholder={t('dialog.notesPlaceholder')}
                  value={formNotes}
                  onChange={(e) => setFormNotes(e.target.value)}
                />
              </div>

              {/* History */}
              {selectedTooth && chartData[selectedTooth]?.length > 0 && (
                <div className="space-y-2">
                  <Label>{t('dialog.historyLabel')}</Label>
                  <div className="max-h-32 overflow-y-auto space-y-2">
                    {chartData[selectedTooth].map((entry) => (
                      <div
                        key={entry.id}
                        className={`text-sm p-2 rounded ${entry.resolvedDate ? 'bg-muted' : 'bg-blue-50 dark:bg-blue-950/20'}`}
                      >
                        <div className="flex justify-between">
                          <Badge variant={entry.resolvedDate ? 'outline' : 'default'}>
                            {t.has(`condition.${entry.condition}`)
                              ? t(`condition.${entry.condition}`)
                              : entry.condition}
                          </Badge>
                          <span className="text-xs text-muted-foreground">
                            {formatDate(entry.diagnosedDate)}
                          </span>
                        </div>
                        {entry.notes && (
                          <p className="text-xs text-muted-foreground mt-1">{entry.notes}</p>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>
                {t('dialog.cancel')}
              </Button>
              <Button type="button" onClick={handleSaveEntry} disabled={saving}>
                {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                {t('dialog.save')}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </CardContent>
    </Card>
  )
}
