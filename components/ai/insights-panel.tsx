'use client'

import { useEffect } from 'react'
import { useTranslations } from 'next-intl'
import {
  Sparkles,
  Package,
  Settings,
  Stethoscope,
  TrendingUp,
  UserRound,
  Users,
  type LucideIcon,
} from 'lucide-react'
import { useAI, type Insight } from './ai-provider'
import { cn } from '@/lib/utils'

const SEVERITY_STYLES: Record<string, string> = {
  INFO: 'bg-blue-50 border-blue-200 text-blue-800',
  WARNING: 'bg-amber-50 border-amber-200 text-amber-800',
  CRITICAL: 'bg-red-50 border-red-200 text-red-800',
}

const SEVERITY_BADGE: Record<string, string> = {
  INFO: 'bg-blue-100 text-blue-700',
  WARNING: 'bg-amber-100 text-amber-700',
  CRITICAL: 'bg-red-100 text-red-700',
}

const CATEGORY_ICONS: Record<string, LucideIcon> = {
  REVENUE: TrendingUp,
  CLINICAL: Stethoscope,
  OPERATIONAL: Settings,
  PATIENT: UserRound,
  STAFFING: Users,
  INVENTORY: Package,
}

function InsightCard({ insight, onDismiss }: { insight: Insight; onDismiss: () => void }) {
  const t = useTranslations('ai.insights')
  const CategoryIcon = CATEGORY_ICONS[insight.category] || Sparkles
  return (
    <div
      className={cn(
        'rounded-lg border p-3',
        SEVERITY_STYLES[insight.severity] || SEVERITY_STYLES.INFO
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex min-w-0 flex-1 items-start gap-3">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-white/70">
            <CategoryIcon className="h-4 w-4" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h4 className="text-sm font-semibold truncate">{insight.title}</h4>
              <span
                className={cn(
                  'text-xs rounded-full px-2 py-0.5',
                  SEVERITY_BADGE[insight.severity] || SEVERITY_BADGE.INFO
                )}
              >
                {t.has(`severity.${insight.severity}`)
                  ? t(`severity.${insight.severity}`)
                  : insight.severity}
              </span>
            </div>
            <p className="text-xs mt-0.5 leading-relaxed">{insight.description}</p>
          </div>
        </div>
        <button
          onClick={onDismiss}
          className="text-muted-foreground hover:text-foreground transition-colors shrink-0"
          aria-label={t('dismiss')}
        >
          <svg
            width="14"
            height="14"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
          >
            <path d="M18 6 6 18M6 6l12 12" />
          </svg>
        </button>
      </div>
    </div>
  )
}

/**
 * InsightsPanel — renders on the dashboard to show AI-generated insights.
 * Pass `maxItems` to limit how many are shown.
 */
export function InsightsPanel({ maxItems = 4 }: { maxItems?: number }) {
  const t = useTranslations('ai.insights')
  const {
    insights,
    insightsLoading,
    insightsError,
    loadInsights,
    dismissInsight,
    generateInsights,
  } = useAI()

  useEffect(() => {
    loadInsights()
  }, [loadInsights])

  const visible = insights.slice(0, maxItems)

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <Sparkles className="h-4 w-4" aria-hidden="true" />
          </span>
          <div>
            <h3 className="text-sm font-semibold text-slate-900">{t('title')}</h3>
            <p className="mt-0.5 text-xs text-slate-500">{t('description')}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={generateInsights}
          disabled={insightsLoading}
          className="inline-flex min-h-10 items-center justify-center gap-2 rounded-md border border-slate-200 bg-white px-3 text-sm font-medium text-slate-700 transition-colors hover:border-primary/30 hover:bg-primary/5 hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:cursor-not-allowed disabled:opacity-60"
        >
          <Sparkles
            className={cn('h-4 w-4', insightsLoading && 'animate-pulse')}
            aria-hidden="true"
          />
          {insightsLoading ? t('loading') : insights.length === 0 ? t('generate') : t('refresh')}
        </button>
      </div>

      {insightsLoading && (
        <div className="flex items-center gap-3 rounded-lg bg-slate-50 px-4 py-3 text-sm text-slate-600">
          <div className="h-4 w-4 animate-spin rounded-full border-2 border-slate-300 border-t-primary" />
          <span>{t('loading')}</span>
        </div>
      )}

      {!insightsLoading && insightsError && (
        <div
          role="alert"
          className="flex items-start justify-between gap-4 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3"
        >
          <p className="text-sm leading-5 text-rose-800">
            {t(insightsError === 'load' ? 'loadError' : 'generateError')}
          </p>
          <button
            type="button"
            onClick={insightsError === 'load' ? loadInsights : generateInsights}
            className="shrink-0 rounded px-2 py-1 text-sm font-medium text-rose-800 hover:bg-rose-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-700"
          >
            {t('retry')}
          </button>
        </div>
      )}

      {!insightsLoading && !insightsError && visible.length === 0 && (
        <div className="flex items-start gap-3 rounded-lg bg-slate-50 px-4 py-3">
          <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
          <p className="text-sm leading-5 text-slate-600">{t('empty')}</p>
        </div>
      )}

      {visible.map((insight) => (
        <InsightCard
          key={insight.id}
          insight={insight}
          onDismiss={() => dismissInsight(insight.id)}
        />
      ))}

      {/* More link */}
      {insights.length > maxItems && (
        <p className="text-xs text-muted-foreground">
          {insights.length - maxItems > 1
            ? t('morePlural', { count: insights.length - maxItems })
            : t('more', { count: insights.length - maxItems })}
        </p>
      )}
    </div>
  )
}
