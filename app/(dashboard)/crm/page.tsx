'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { Crown, Gift, Share2, TrendingUp, AlertTriangle, ArrowRight, MessageCircle, Download, CalendarPlus } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { useToast } from '@/hooks/use-toast'
import { useClinicFormatters } from '@/components/i18n/clinic-locale-provider'

interface DashboardData {
  memberships: { active: number; total: number; revenue: number }
  referrals: { total: number; converted: number; rewarded: number; conversionRate: string }
  loyalty: { pointsInCirculation: number }
  retention: { totalActive: number; recentVisitors: number; rate: string; atRisk: number }
}

interface RecallItem {
  id: string
  patientId: string
  patientCode: string
  name: string
  firstName: string
  phone: string
  category: 'OVERDUE_FOLLOWUP' | 'INCOMPLETE_PLAN' | 'SIX_MONTH_RECALL'
  reason: string
  referenceDate: string | null
  suggestedMessage: string
}

interface RecallResponse {
  clinicName: string
  months: number
  summary: {
    overdueFollowUps: number
    incompletePlans: number
    sixMonthRecalls: number
    total: number
  }
  items: RecallItem[]
}

export default function CRMDashboardPage() {
  const [data, setData] = useState<DashboardData | null>(null)
  const [recall, setRecall] = useState<RecallResponse | null>(null)
  const [recallFilter, setRecallFilter] = useState<'ALL' | RecallItem['category']>('ALL')
  const [loading, setLoading] = useState(true)
  const [recallLoading, setRecallLoading] = useState(true)
  const { toast } = useToast()
  const t = useTranslations('crm.dashboard')
  const { formatCurrency, formatNumber } = useClinicFormatters()

  useEffect(() => {
    async function fetchDashboard() {
      try {
        const dashRes = await fetch('/api/crm/dashboard')
        if (!dashRes.ok) throw new Error('Failed to fetch')
        setData(await dashRes.json())
      } catch {
        toast({ title: t('loadError'), variant: 'destructive' })
      } finally {
        setLoading(false)
      }
      setRecallLoading(true)
      try {
        const recallRes = await fetch('/api/crm/recall?months=6')
        if (recallRes.ok) setRecall(await recallRes.json())
      } finally {
        setRecallLoading(false)
      }
    }
    fetchDashboard()
  }, [t, toast])

  const normalizeWhatsAppPhone = (rawPhone: string) => {
    const digits = rawPhone.replace(/\D/g, '')
    return digits.length === 10 ? `91${digits}` : digits
  }

  const sendWhatsAppRecall = (item: RecallItem) => {
    if (!item.phone) {
      toast({ title: 'No phone number available for this patient', variant: 'destructive' })
      return
    }
    const waPhone = normalizeWhatsAppPhone(item.phone)
    const url = `https://wa.me/${waPhone}?text=${encodeURIComponent(item.suggestedMessage)}`
    window.open(url, '_blank', 'noopener,noreferrer')
  }

  const exportRecallCsv = () => {
    if (!recall?.items.length) return
    const escapeCsv = (v: string) => `"${v.replace(/"/g, '""')}"`
    const header = ['Patient ID', 'Name', 'Phone', 'Category', 'Reason', 'Suggested WhatsApp Message']
    const rows = recall.items.map((item) => [
      item.patientCode,
      item.name,
      item.phone,
      item.category,
      item.reason,
      item.suggestedMessage,
    ])
    const csv = [header, ...rows].map((r) => r.map(escapeCsv).join(',')).join('\n')
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
    const link = document.createElement('a')
    link.href = URL.createObjectURL(blob)
    link.download = `aurasmile-recall-list-${new Date().toISOString().slice(0, 10)}.csv`
    link.click()
    URL.revokeObjectURL(link.href)
  }

  const filteredRecallItems =
    recall?.items.filter((item) => recallFilter === 'ALL' || item.category === recallFilter) || []

  if (loading) {
    return (
      <div className="page-container space-y-6">
        <h1 className="text-3xl font-bold">{t('title')}</h1>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <Card key={i}>
              <CardContent className="pt-6">
                <Skeleton className="h-20 w-full" />
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    )
  }

  return (
    <div className="page-container space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold">{t('title')}</h1>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">{t('stats.activeMemberships')}</CardTitle>
            <Crown className="h-4 w-4 text-amber-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{data?.memberships.active || 0}</div>
            <p className="text-xs text-muted-foreground">
              {t('stats.revenue', { amount: formatCurrency(data?.memberships.revenue || 0) })}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">{t('stats.referralConversion')}</CardTitle>
            <Share2 className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{data?.referrals.conversionRate || 0}%</div>
            <p className="text-xs text-muted-foreground">
              {t('stats.referralsConverted', {
                converted: data?.referrals.converted || 0,
                total: data?.referrals.total || 0,
              })}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">{t('stats.loyaltyPoints')}</CardTitle>
            <Gift className="h-4 w-4 text-purple-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {formatNumber(data?.loyalty.pointsInCirculation || 0)}
            </div>
            <p className="text-xs text-muted-foreground">{t('stats.pointsInCirculation')}</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">{t('stats.patientRetention')}</CardTitle>
            <TrendingUp className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{data?.retention.rate || 0}%</div>
            <p className="text-xs text-muted-foreground">
              {t('stats.visitedLast6Months', { count: data?.retention.recentVisitors || 0 })}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Quick Actions */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Crown className="h-5 w-5 text-amber-500" />
              {t('cards.memberships')}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <p className="text-sm text-muted-foreground">
              {t('cards.membershipsCount', {
                active: data?.memberships.active || 0,
                total: data?.memberships.total || 0,
              })}
            </p>
            <Link href="/crm/memberships">
              <Button variant="outline" className="w-full">
                {t('cards.managePlans')} <ArrowRight className="ml-2 h-4 w-4" />
              </Button>
            </Link>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Gift className="h-5 w-5 text-purple-500" />
              {t('cards.loyaltyProgram')}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <p className="text-sm text-muted-foreground">
              {t('cards.pointsInCirculation', {
                points: formatNumber(data?.loyalty.pointsInCirculation || 0),
              })}
            </p>
            <Link href="/crm/loyalty">
              <Button variant="outline" className="w-full">
                {t('cards.viewTransactions')} <ArrowRight className="ml-2 h-4 w-4" />
              </Button>
            </Link>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Share2 className="h-5 w-5 text-blue-500" />
              {t('cards.referrals')}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <p className="text-sm text-muted-foreground">
              {t('cards.referralsSummary', {
                total: data?.referrals.total || 0,
                rate: data?.referrals.conversionRate || 0,
              })}
            </p>
            <Link href="/crm/referrals">
              <Button variant="outline" className="w-full">
                {t('cards.trackReferrals')} <ArrowRight className="ml-2 h-4 w-4" />
              </Button>
            </Link>
          </CardContent>
        </Card>
      </div>

      {/* At Risk Patients Alert */}
      {(data?.retention.atRisk || 0) > 0 && (
        <Card className="border-amber-200 bg-amber-50">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-amber-700">
              <AlertTriangle className="h-5 w-5" />
              {t('atRisk.title')}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-amber-700">
              {t('atRisk.description', { count: data?.retention.atRisk || 0 })}
            </p>
            <Link href="/crm/segments">
              <Button
                variant="outline"
                className="mt-3 border-amber-300 text-amber-700 hover:bg-amber-100"
              >
                {t('atRisk.viewSegments')} <ArrowRight className="ml-2 h-4 w-4" />
              </Button>
              </Link>
            </CardContent>
          </Card>
        )}

      {/* WhatsApp Recall Queue (Clinic-Owned Patient Data) */}
      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="flex items-center gap-2 text-lg">
              <MessageCircle className="h-5 w-5 text-emerald-600" />
              WhatsApp Patient Recall Queue
            </CardTitle>
            <p className="mt-1 text-xs text-muted-foreground">
              Send 1-click recall messages directly from your clinic WhatsApp (₹0 API fee · all patient data stays yours).
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={exportRecallCsv}
              disabled={!recall?.items.length}
            >
              <Download className="mr-1.5 h-3.5 w-3.5" />
              Export CSV
            </Button>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {[
              { key: 'ALL' as const, label: `All (${recall?.summary.total || 0})` },
              {
                key: 'OVERDUE_FOLLOWUP' as const,
                label: `Overdue Follow-Ups (${recall?.summary.overdueFollowUps || 0})`,
              },
              {
                key: 'INCOMPLETE_PLAN' as const,
                label: `Pending Plans (${recall?.summary.incompletePlans || 0})`,
              },
              {
                key: 'SIX_MONTH_RECALL' as const,
                label: `6-Month Recall (${recall?.summary.sixMonthRecalls || 0})`,
              },
            ].map((tab) => (
              <Button
                key={tab.key}
                variant={recallFilter === tab.key ? 'default' : 'outline'}
                size="sm"
                onClick={() => setRecallFilter(tab.key)}
              >
                {tab.label}
              </Button>
            ))}
          </div>

          {recallLoading ? (
            <p className="text-sm text-muted-foreground">Loading recalls…</p>
          ) : filteredRecallItems.length === 0 ? (
            <div className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">
              No patients due for recall in this category right now.
            </div>
          ) : (
            <div className="divide-y rounded-lg border">
              {filteredRecallItems.slice(0, 25).map((item) => (
                <div
                  key={item.id}
                  className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link
                        href={`/patients/${item.patientId}`}
                        className="font-semibold text-sm hover:underline"
                      >
                        {item.name}
                      </Link>
                      <span className="font-mono text-xs text-muted-foreground">
                        {item.patientCode}
                      </span>
                      <Badge
                        variant="outline"
                        className={
                          item.category === 'OVERDUE_FOLLOWUP'
                            ? 'border-red-200 bg-red-50 text-red-700'
                            : item.category === 'INCOMPLETE_PLAN'
                              ? 'border-amber-200 bg-amber-50 text-amber-800'
                              : 'border-teal-200 bg-teal-50 text-teal-700'
                        }
                      >
                        {item.category === 'OVERDUE_FOLLOWUP'
                          ? 'Overdue Follow-Up'
                          : item.category === 'INCOMPLETE_PLAN'
                            ? 'Pending Plan'
                            : '6-Month Recall'}
                      </Badge>
                    </div>
                    <p className="text-xs text-muted-foreground">{item.reason}</p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <Button
                      size="sm"
                      className="bg-emerald-600 text-white hover:bg-emerald-700"
                      onClick={() => sendWhatsAppRecall(item)}
                      disabled={!item.phone}
                    >
                      <MessageCircle className="mr-1.5 h-3.5 w-3.5" />
                      WhatsApp Recall
                    </Button>
                    <Link href={`/appointments/new?patientId=${item.patientId}`}>
                      <Button variant="outline" size="sm">
                        <CalendarPlus className="mr-1.5 h-3.5 w-3.5" />
                        Book Today
                      </Button>
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
