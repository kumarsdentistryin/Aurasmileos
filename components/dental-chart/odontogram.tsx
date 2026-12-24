'use client'

import { useState, useCallback } from 'react'
import { motion, AnimatePresence } from 'motion/react'
import { useTranslations } from 'next-intl'
import { X, Info } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'

// ─── FDI Golden Invariants ────────────────────────────────────────────────────
// Permanent: Q1 (18-11), Q2 (21-28), Q3 (31-38), Q4 (41-48)
// Deciduous:  Q5 (55-51), Q6 (61-65), Q7 (71-75), Q8 (81-85)

const PERMANENT_UPPER_RIGHT = [18, 17, 16, 15, 14, 13, 12, 11]
const PERMANENT_UPPER_LEFT  = [21, 22, 23, 24, 25, 26, 27, 28]
const PERMANENT_LOWER_LEFT  = [31, 32, 33, 34, 35, 36, 37, 38]
const PERMANENT_LOWER_RIGHT = [48, 47, 46, 45, 44, 43, 42, 41]

const DECIDUOUS_UPPER_RIGHT = [55, 54, 53, 52, 51]
const DECIDUOUS_UPPER_LEFT  = [61, 62, 63, 64, 65]
const DECIDUOUS_LOWER_LEFT  = [71, 72, 73, 74, 75]
const DECIDUOUS_LOWER_RIGHT = [85, 84, 83, 82, 81]

// Anterior = Incisal (I) edge, not Occlusal (O)
const ANTERIOR_TEETH = new Set([
  11,12,13, 21,22,23, 31,32,33, 41,42,43,
  51,52,53, 61,62,63, 71,72,73, 81,82,83,
])

function getSurfaces(toothNum: number): string[] {
  const isAnterior = ANTERIOR_TEETH.has(toothNum)
  return ['M', 'D', isAnterior ? 'I' : 'O', 'B', 'L']
}

// ─── Condition palette (matches prisma/schema.prisma ToothCondition enum) ───
export const CONDITIONS = [
  { value: 'HEALTHY',     label: 'Sound',       color: '#94A3B8', bg: '#FAF9F5' },
  { value: 'CARIES',      label: 'Caries',      color: '#B91C1C', bg: '#FEE2E2' },
  { value: 'FILLED',      label: 'Filled',      color: '#3B6998', bg: '#DBEAFE' },
  { value: 'CROWN',       label: 'Crown',       color: '#B45309', bg: '#FEF3C7' },
  { value: 'ROOT_CANAL',  label: 'RCT',         color: '#166534', bg: '#DCFCE7' },
  { value: 'MISSING',     label: 'Missing',     color: '#64748B', bg: '#F8FAFC' },
  { value: 'IMPLANT',     label: 'Implant',     color: '#5B4B8A', bg: '#EDE9FE' },
  { value: 'FRACTURED',   label: 'Fractured',   color: '#C2410C', bg: '#FFF7ED' },
  { value: 'EXTRACTION',  label: 'Extraction',  color: '#9F1239', bg: '#FFF1F2' },
  { value: 'BRIDGE',      label: 'Bridge',      color: '#854D0E', bg: '#FEF9C3' },
  { value: 'SENSITIVE',   label: 'Sensitive',   color: '#0369A1', bg: '#E0F2FE' },
  { value: 'MOBILITY',    label: 'Mobility',    color: '#7C2D12', bg: '#FFEDD5' },
  { value: 'ABSCESS',     label: 'Abscess',     color: '#991B1B', bg: '#FEE2E2' },
  { value: 'PERIODONTAL', label: 'Periodontal', color: '#0F766E', bg: '#CCFBF1' },
] as const

export type ConditionValue = (typeof CONDITIONS)[number]['value']

export interface ToothEntry {
  toothNumber: number
  condition: ConditionValue
  surfaces: string[]
  notes?: string
}

interface OdontogramProps {
  entries?: ToothEntry[]
  mode?: 'adult' | 'pedo' | 'both'
  readOnly?: boolean
  onToothClick?: (toothNum: number, existing?: ToothEntry) => void
}

// ─── Single tooth button ─────────────────────────────────────────────────────
function ToothButton({
  num,
  entry,
  onClick,
  readOnly,
  isUpper,
}: {
  num: number
  entry?: ToothEntry
  onClick: (n: number) => void
  readOnly: boolean
  isUpper: boolean
}) {
  const condition = entry?.condition ?? 'HEALTHY'
  const cond = CONDITIONS.find((c) => c.value === condition) ?? CONDITIONS[0]
  const isMissing = condition === 'MISSING' || condition === 'EXTRACTION'
  const hasSurfaces = (entry?.surfaces?.length ?? 0) > 0

  return (
    <motion.button
      type="button"
      whileHover={readOnly ? {} : { scale: 1.08, y: -2 }}
      whileTap={readOnly ? {} : { scale: 0.93 }}
      transition={{ duration: 0.12, ease: 'easeOut' }}
      onClick={() => !readOnly && onClick(num)}
      disabled={readOnly}
      aria-label={`Tooth ${num}${entry ? ` – ${cond.label}` : ''}`}
      className={cn(
        'relative flex flex-col items-center justify-between',
        'w-9 rounded-md border transition-colors duration-150',
        isUpper ? 'h-14 pt-1 pb-0.5' : 'h-14 pt-0.5 pb-1',
        isMissing
          ? 'border-dashed border-slate-300 opacity-40'
          : 'border-border hover:border-primary/60 hover:shadow-sm',
        readOnly ? 'cursor-default' : 'cursor-pointer',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1'
      )}
      style={{ backgroundColor: cond.bg }}
    >
      {/* Root */}
      <div
        className={cn(
          'w-5 rounded-sm',
          isUpper ? 'order-last h-3' : 'order-first h-3'
        )}
        style={{ backgroundColor: isMissing ? 'transparent' : cond.color + '55' }}
      />

      {/* Crown body */}
      <div
        className="relative flex h-7 w-7 items-center justify-center rounded-sm shadow-inner"
        style={{ backgroundColor: isMissing ? 'transparent' : cond.color + 'CC' }}
      >
        {/* Crown shine */}
        {!isMissing && (
          <div className="absolute left-0.5 top-0.5 h-2 w-2 rounded-sm bg-white/30" />
        )}
        <span className="relative font-mono text-[10px] font-bold text-white drop-shadow">
          {num}
        </span>
      </div>

      {/* Surface dot indicator */}
      {hasSurfaces && (
        <span className="absolute -right-1 -top-1 h-2.5 w-2.5 rounded-full border border-white bg-amber-400 shadow-sm" />
      )}
    </motion.button>
  )
}

// ─── Quadrant row ────────────────────────────────────────────────────────────
function QuadrantRow({
  teeth,
  entries,
  onClick,
  readOnly,
  isUpper,
}: {
  teeth: number[]
  entries: Map<number, ToothEntry>
  onClick: (n: number) => void
  readOnly: boolean
  isUpper: boolean
}) {
  return (
    <div className="flex items-end gap-0.5">
      {teeth.map((num) => (
        <ToothButton
          key={num}
          num={num}
          entry={entries.get(num)}
          onClick={onClick}
          readOnly={readOnly}
          isUpper={isUpper}
        />
      ))}
    </div>
  )
}

// ─── Main Odontogram ─────────────────────────────────────────────────────────
export function Odontogram({
  entries = [],
  mode = 'adult',
  readOnly = false,
  onToothClick,
}: OdontogramProps) {
  const entryMap = new Map(entries.map((e) => [e.toothNumber, e]))

  const handleClick = useCallback(
    (num: number) => {
      onToothClick?.(num, entryMap.get(num))
    },
    [entryMap, onToothClick]
  )

  const showAdult = mode === 'adult' || mode === 'both'
  const showPedo  = mode === 'pedo'  || mode === 'both'

  // Counts derived from active dentition (32 permanent, 20 primary) rather than recorded rows.
  const totalTeeth = mode === 'pedo' ? 20 : mode === 'both' ? 52 : 32
  const validRange = (n: number) =>
    mode === 'pedo' ? n >= 51 && n <= 85 : mode === 'both' ? true : n >= 11 && n <= 48
  const scoped = entries.filter((e) => validRange(e.toothNumber))
  const uniqueByTooth = new Map<number, string>()
  for (const e of scoped) uniqueByTooth.set(e.toothNumber, e.condition)
  const conditions = Array.from(uniqueByTooth.values())
  const missing  = conditions.filter((c) => c === 'MISSING' || c === 'EXTRACTION').length
  const present  = Math.max(0, totalTeeth - missing)
  const caries   = conditions.filter((c) => c === 'CARIES').length
  const treated  = conditions.filter((c) => ['FILLED', 'COMPOSITE', 'AMALGAM', 'CROWN', 'ROOT_CANAL', 'BRIDGE', 'IMPLANT'].includes(c)).length

  return (
    <div className="space-y-4">
      {/* Chart canvas */}
      <div className="relative overflow-x-auto rounded-xl border border-border bg-linear-to-b from-pink-50/60 to-pink-100/40 p-5">
        {/* Quadrant labels */}
        <span className="absolute left-3 top-3 ui-eyebrow text-[9px]">Q1</span>
        <span className="absolute right-3 top-3 ui-eyebrow text-[9px]">Q2</span>
        <span className="absolute bottom-3 left-3 ui-eyebrow text-[9px]">Q4</span>
        <span className="absolute bottom-3 right-3 ui-eyebrow text-[9px]">Q3</span>

        {showAdult && (
          <>
            {/* Upper arch */}
            <p className="mb-2 text-center ui-eyebrow text-[9px] text-muted-foreground">
              Upper Jaw
            </p>
            <div className="flex justify-center gap-2">
              <QuadrantRow teeth={PERMANENT_UPPER_RIGHT} entries={entryMap} onClick={handleClick} readOnly={readOnly} isUpper />
              <div className="w-3 self-stretch border-r border-dashed border-slate-300" />
              <QuadrantRow teeth={PERMANENT_UPPER_LEFT} entries={entryMap} onClick={handleClick} readOnly={readOnly} isUpper />
            </div>

            {/* Midline */}
            <div className="relative my-3 border-t-2 border-dashed border-border">
              <span className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 bg-pink-50 px-2 ui-eyebrow text-[9px] text-muted-foreground">
                Midline
              </span>
            </div>

            {/* Lower arch */}
            <div className="flex justify-center gap-2">
              <QuadrantRow teeth={PERMANENT_LOWER_RIGHT} entries={entryMap} onClick={handleClick} readOnly={readOnly} isUpper={false} />
              <div className="w-3 self-stretch border-r border-dashed border-slate-300" />
              <QuadrantRow teeth={PERMANENT_LOWER_LEFT} entries={entryMap} onClick={handleClick} readOnly={readOnly} isUpper={false} />
            </div>
            <p className="mt-2 text-center ui-eyebrow text-[9px] text-muted-foreground">
              Lower Jaw
            </p>
          </>
        )}

        {showPedo && (
          <div className={cn(showAdult && 'mt-6 border-t border-dashed border-border pt-4')}>
            {showAdult && (
              <p className="mb-2 text-center ui-eyebrow text-[9px] text-muted-foreground">
                Deciduous / Pedo
              </p>
            )}
            <div className="flex justify-center gap-2">
              <QuadrantRow teeth={DECIDUOUS_UPPER_RIGHT} entries={entryMap} onClick={handleClick} readOnly={readOnly} isUpper />
              <div className="w-3 self-stretch border-r border-dashed border-slate-300" />
              <QuadrantRow teeth={DECIDUOUS_UPPER_LEFT} entries={entryMap} onClick={handleClick} readOnly={readOnly} isUpper />
            </div>
            <div className="relative my-3 border-t-2 border-dashed border-border">
              <span className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 bg-pink-50 px-2 ui-eyebrow text-[9px] text-muted-foreground">
                Midline
              </span>
            </div>
            <div className="flex justify-center gap-2">
              <QuadrantRow teeth={DECIDUOUS_LOWER_RIGHT} entries={entryMap} onClick={handleClick} readOnly={readOnly} isUpper={false} />
              <div className="w-3 self-stretch border-r border-dashed border-slate-300" />
              <QuadrantRow teeth={DECIDUOUS_LOWER_LEFT} entries={entryMap} onClick={handleClick} readOnly={readOnly} isUpper={false} />
            </div>
          </div>
        )}
      </div>

      {/* Legend */}
      <div className="flex flex-wrap gap-2">
        {CONDITIONS.map((c) => (
          <div key={c.value} className="flex items-center gap-1.5">
            <span
              className="h-3 w-3 shrink-0 rounded-sm border"
              style={{ backgroundColor: c.color, borderColor: c.color + '80' }}
            />
            <span className="text-xs text-muted-foreground">{c.label}</span>
          </div>
        ))}
      </div>

      {/* Summary strip */}
      <div className="grid grid-cols-4 gap-3">
        {[
          { label: 'Present',  val: present, color: 'text-emerald-600', bg: 'bg-emerald-50' },
          { label: 'Caries',   val: caries,  color: 'text-red-600',     bg: 'bg-red-50'     },
          { label: 'Treated',  val: treated, color: 'text-blue-600',    bg: 'bg-blue-50'    },
          { label: 'Missing',  val: missing, color: 'text-slate-500',   bg: 'bg-slate-50'   },
        ].map(({ label, val, color, bg }) => (
          <div key={label} className={cn('rounded-lg border border-border p-3 text-center', bg)}>
            <div className={cn('font-mono text-2xl font-bold', color)}>{val}</div>
            <div className="text-xs text-muted-foreground">{label}</div>
          </div>
        ))}
      </div>
    </div>
  )
}

// ─── Tooth detail panel (inline, no Dialog dependency) ───────────────────────
export function ToothDetailPanel({
  toothNum,
  entry,
  onSave,
  onClose,
}: {
  toothNum: number
  entry?: ToothEntry
  onSave: (data: Omit<ToothEntry, 'toothNumber'>) => void
  onClose: () => void
}) {
  const surfaces = getSurfaces(toothNum)
  const [condition, setCondition] = useState<ConditionValue>(entry?.condition ?? 'CARIES')
  const [selectedSurfaces, setSelectedSurfaces] = useState<string[]>(entry?.surfaces ?? [])
  const [notes, setNotes] = useState(entry?.notes ?? '')

  const toggleSurface = (s: string) =>
    setSelectedSurfaces((prev) =>
      prev.includes(s) ? prev.filter((x) => x !== s) : [...prev, s]
    )

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0, y: 8, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 4, scale: 0.98 }}
        transition={{ duration: 0.15, ease: 'easeOut' }}
        className="rounded-xl border border-border bg-card p-5 shadow-lg"
      >
        <div className="mb-4 flex items-start justify-between">
          <div>
            <p className="ui-section-accent text-xs">FDI {toothNum}</p>
            <h3 className="text-base font-semibold text-foreground">Tooth Condition</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Condition selector */}
        <div className="mb-4">
          <p className="mb-2 text-xs font-medium text-muted-foreground uppercase tracking-wide">Condition</p>
          <div className="flex flex-wrap gap-2">
            {CONDITIONS.map((c) => (
              <button
                type="button"
                key={c.value}
                onClick={() => setCondition(c.value as ConditionValue)}
                className={cn(
                  'flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-sm transition-all duration-150',
                  condition === c.value
                    ? 'border-transparent font-medium text-white shadow-sm'
                    : 'border-border bg-background text-muted-foreground hover:border-primary/40'
                )}
                style={
                  condition === c.value
                    ? { backgroundColor: c.color }
                    : {}
                }
              >
                <span
                  className="h-2.5 w-2.5 rounded-sm shrink-0"
                  style={{ backgroundColor: c.color }}
                />
                {c.label}
              </button>
            ))}
          </div>
        </div>

        {/* Surface selector */}
        <div className="mb-4">
          <p className="mb-2 text-xs font-medium text-muted-foreground uppercase tracking-wide">
            Surfaces Affected
          </p>
          <div className="flex gap-2">
            {surfaces.map((s) => (
              <button
                type="button"
                key={s}
                onClick={() => toggleSurface(s)}
                className={cn(
                  'h-9 w-9 rounded-md border font-mono text-sm font-semibold transition-all duration-150',
                  selectedSurfaces.includes(s)
                    ? 'border-transparent bg-primary text-primary-foreground shadow-sm'
                    : 'border-border bg-background text-muted-foreground hover:border-primary/50'
                )}
              >
                {s}
              </button>
            ))}
          </div>
          <p className="mt-1 text-[10px] text-muted-foreground">
            M=Mesial · D=Distal · {ANTERIOR_TEETH.has(toothNum) ? 'I=Incisal' : 'O=Occlusal'} · B=Buccal · L=Lingual
          </p>
        </div>

        {/* Notes */}
        <div className="mb-5">
          <p className="mb-1.5 text-xs font-medium text-muted-foreground uppercase tracking-wide">
            Clinical Notes
          </p>
          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            rows={2}
            placeholder="Optional notes..."
            className="w-full resize-none rounded-md border border-border bg-background px-3 py-2 text-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />
        </div>

        <div className="flex gap-2">
          <Button
            onClick={() =>
              onSave({ condition, surfaces: selectedSurfaces, notes: notes || undefined })
            }
            className="flex-1"
          >
            Save
          </Button>
          <Button variant="outline" onClick={onClose} className="flex-1">
            Cancel
          </Button>
        </div>
      </motion.div>
    </AnimatePresence>
  )
}
