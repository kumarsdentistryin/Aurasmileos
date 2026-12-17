'use client'

import { useEffect, useState } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { useToast } from '@/hooks/use-toast'
import { CreditCard, Download, AlertTriangle, CheckCircle2 } from 'lucide-react'

interface PlanOption {
  id: 'STARTER' | 'GROWTH' | 'PRO'
  name: string
  monthlyInr: number
  annualInr: number
  chairsLimit: number
  smsCreditsMonthly: number
  description: string
}

interface SubscriptionState {
  plan: 'TRIAL' | 'STARTER' | 'GROWTH' | 'PRO'
  billingCycle: 'MONTHLY' | 'ANNUAL'
  status: 'TRIALING' | 'ACTIVE' | 'PAST_DUE' | 'CANCELLED' | 'EXPIRED'
  chairsLimit: number
  smsCredits: number
  trialEndsAt: string | null
  currentPeriodEnd: string | null
  dunningGraceUntil: string | null
  lastInvoiceNumber: string | null
}

export function SubscriptionPanel() {
  const { toast } = useToast()
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [cycle, setCycle] = useState<'MONTHLY' | 'ANNUAL'>('MONTHLY')
  const [sub, setSub] = useState<SubscriptionState | null>(null)
  const [plans, setPlans] = useState<PlanOption[]>([])

  const load = async () => {
    try {
      const res = await fetch('/api/subscription')
      if (!res.ok) return
      const data = await res.json()
      setSub(data.subscription)
      setPlans(data.plans || [])
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load()
  }, [])

  const trialDaysLeft = sub?.trialEndsAt
    ? Math.max(
        0,
        Math.ceil((new Date(sub.trialEndsAt).getTime() - Date.now()) / (1000 * 60 * 60 * 24))
      )
    : null

  const handleStartTrial = async () => {
    setBusy(true)
    try {
      const res = await fetch('/api/subscription/trial', { method: 'POST' })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Could not start trial')
      setSub(data.subscription)
      toast({ title: '14-day free trial started' })
    } catch (err: any) {
      toast({ variant: 'destructive', title: 'Error', description: err.message })
    } finally {
      setBusy(false)
    }
  }

  const handleSubscribe = async (planId: 'STARTER' | 'GROWTH' | 'PRO') => {
    setBusy(true)
    try {
      const res = await fetch('/api/subscription/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ plan: planId, billingCycle: cycle }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Something went wrong, please try again')
      toast({
        title: 'Payment order created',
        description: `Order ${data.orderId} (₹${data.totalInr} incl. 18% GST). Complete payment to activate the plan; if the payment window does not open, contact support before paying again.`,
      })
    } catch (err: any) {
      toast({ variant: 'destructive', title: 'Checkout failed', description: err.message })
    } finally {
      setBusy(false)
    }
  }

  const handleCancel = async () => {
    setBusy(true)
    try {
      const res = await fetch('/api/subscription/cancel', { method: 'POST' })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Could not cancel subscription')
      setSub(data.subscription)
      toast({
        title: 'Subscription cancelled',
        description: 'You can export your clinic data anytime below.',
      })
    } catch (err: any) {
      toast({ variant: 'destructive', title: 'Error', description: err.message })
    } finally {
      setBusy(false)
    }
  }

  if (loading || !sub) {
    return null
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <CardTitle className="flex items-center gap-2">
              <CreditCard className="h-5 w-5" />
              Subscription &amp; Entitlements
            </CardTitle>
            <CardDescription>Plan limits and prices. Prices exclude 18% GST.</CardDescription>
          </div>
          <Badge variant={sub.status === 'ACTIVE' ? 'default' : 'secondary'}>
            {sub.plan === 'TRIAL' ? 'Free Trial' : sub.plan} ·{' '}
            {sub.status === 'TRIALING' ? 'Trial active' : sub.status}
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {sub.status === 'TRIALING' && trialDaysLeft !== null && (
          <div className="rounded-md border border-blue-200 bg-blue-50 p-3 text-sm text-blue-900">
            Free trial active: <strong>{trialDaysLeft}</strong> day(s) remaining
            {sub.trialEndsAt && (
              <>
                {' '}
                · ends{' '}
                {new Date(sub.trialEndsAt).toLocaleDateString('en-IN', {
                  day: 'numeric',
                  month: 'long',
                  year: 'numeric',
                })}
              </>
            )}
            .
          </div>
        )}

        {sub.status === 'PAST_DUE' && (
          <div className="flex items-start gap-2 rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <div>
              <strong>Payment past due.</strong> Your clinic retains full read/write access to
              patient records during the grace period. Please renew to avoid interruption.
            </div>
          </div>
        )}

        {/* Read-only entitlements */}
        <div className="grid grid-cols-1 gap-3 rounded-lg border bg-muted/30 p-4 sm:grid-cols-4">
          <div>
            <div className="text-xs text-muted-foreground">Current Plan</div>
            <div className="text-base font-semibold">
              {sub.plan === 'TRIAL' ? 'Free Trial' : sub.plan}
            </div>
          </div>
          <div>
            <div className="text-xs text-muted-foreground">Chairs Included</div>
            <div className="text-base font-semibold">
              {sub.chairsLimit === -1 ? 'Unlimited' : sub.chairsLimit}
            </div>
          </div>
          <div>
            <div className="text-xs text-muted-foreground">
              {sub.status === 'TRIALING' ? 'Trial Ends' : 'Current Period Ends'}
            </div>
            <div className="text-base font-semibold">
              {(sub.status === 'TRIALING' ? sub.trialEndsAt : sub.currentPeriodEnd)
                ? new Date(
                    (sub.status === 'TRIALING' ? sub.trialEndsAt : sub.currentPeriodEnd) as string
                  ).toLocaleDateString('en-IN')
                : sub.status === 'TRIALING'
                  ? 'Date not set'
                  : '—'}
            </div>
          </div>
          <div>
            <div className="text-xs text-muted-foreground">Monthly SMS Credits</div>
            <div className="text-base font-semibold">{sub.smsCredits}</div>
          </div>
        </div>

        {/* Billing cycle toggle */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Button
              type="button"
              size="sm"
              variant={cycle === 'MONTHLY' ? 'default' : 'outline'}
              onClick={() => setCycle('MONTHLY')}
            >
              Monthly
            </Button>
            <Button
              type="button"
              size="sm"
              variant={cycle === 'ANNUAL' ? 'default' : 'outline'}
              onClick={() => setCycle('ANNUAL')}
            >
              Annual (10× monthly · 2 months free)
            </Button>
          </div>
          {!sub.trialEndsAt && sub.status !== 'ACTIVE' && sub.status !== 'TRIALING' && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={busy}
              onClick={handleStartTrial}
            >
              Start 14-Day Free Trial
            </Button>
          )}
        </div>

        {/* Plan cards */}
        <div className="grid grid-cols-1 gap-3 md:grid-cols-1 max-w-md">
          {plans.filter((p) => p.id === 'STARTER').map((p) => {
            const price = cycle === 'ANNUAL' ? p.annualInr : p.monthlyInr
            const isCurrent = sub.plan === p.id && sub.status === 'ACTIVE'
            return (
              <div key={p.id} className="flex flex-col justify-between rounded-lg border p-4">
                <div>
                  <div className="flex items-center justify-between">
                    <h4 className="font-semibold">{p.name}</h4>
                    {isCurrent && <CheckCircle2 className="h-4 w-4 text-emerald-600" />}
                  </div>
                  <div className="mt-1 text-2xl font-bold">
                    ₹{price.toLocaleString('en-IN')}
                    <span className="text-xs font-normal text-muted-foreground">
                      /{cycle === 'ANNUAL' ? 'yr' : 'mo'} + 18% GST
                    </span>
                  </div>
                  <p className="mt-2 text-xs text-muted-foreground">{p.description}</p>
                </div>
                <Button
                  type="button"
                  size="sm"
                  className="mt-4 w-full"
                  disabled={busy}
                  variant={isCurrent ? 'outline' : 'default'}
                  onClick={() => handleSubscribe(p.id)}
                >
                  {isCurrent ? 'Renew Plan' : `Upgrade to ${p.name}`}
                </Button>
              </div>
            )
          })}
        </div>

        {/* Invoice, Cancel & Data Export */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-3">
          <div className="flex flex-wrap gap-2">
            {sub.lastInvoiceNumber ? (
              <a href="/api/subscription/invoice" target="_blank" rel="noreferrer">
                <Button type="button" variant="outline" size="sm">
                  <Download className="mr-2 h-4 w-4" />
                  Download GST Invoice
                </Button>
              </a>
            ) : (
              <span className="self-center text-xs text-muted-foreground">
                GST invoice appears after your first paid subscription.
              </span>
            )}
            <a href="/api/settings/backup" target="_blank" rel="noreferrer">
              <Button type="button" variant="outline" size="sm">
                <Download className="mr-2 h-4 w-4" />
                Export Clinic Data
              </Button>
            </a>
          </div>
          {['TRIALING', 'ACTIVE', 'PAST_DUE'].includes(sub.status) && (
            <Button
              type="button"
              variant="destructive"
              size="sm"
              disabled={busy}
              onClick={handleCancel}
            >
              {sub.status === 'TRIALING' ? 'Cancel Trial' : 'Cancel Subscription'}
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  )
}
