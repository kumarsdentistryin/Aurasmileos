'use client'

import { useState, Suspense } from 'react'
import { signIn, oidcEnabled, signInWithOidc } from '@/lib/auth-client'
import { useTranslations } from 'next-intl'
import { useRouter, useSearchParams } from 'next/navigation'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Activity, Loader2, Shield, Users, Calendar, ArrowRight, CheckCircle2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useToast } from '@/hooks/use-toast'
import { DotPattern } from '@/components/ui/enterprise-primitives'

const loginSchema = z.object({
  email: z.string().email('Please enter a valid email address'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
})

type LoginFormData = z.infer<typeof loginSchema>

function LoginForm() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const { toast } = useToast()
  const t = useTranslations('auth.login')
  const tCommon = useTranslations('common')
  const [isLoading, setIsLoading] = useState(false)
  const callbackUrl = searchParams.get('callbackUrl') || '/dashboard'

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors },
  } = useForm<LoginFormData>({
    resolver: zodResolver(loginSchema),
  })

  const onSubmit = async (data: LoginFormData) => {
    setIsLoading(true)
    try {
      const { error } = await signIn.email({
        email: data.email,
        password: data.password,
      })
      if (error) {
        toast({
          variant: 'destructive',
          title: t('loginFailed'),
          description: t('invalidCredentials'),
        })
      } else {
        router.push(callbackUrl)
        router.refresh()
      }
    } catch {
      toast({
        variant: 'destructive',
        title: t('errorTitle'),
        description: tCommon('states.error'),
      })
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div className="min-h-screen flex bg-[#F8FAFC] font-sans">
      {/* ── Left Clinical Swiss brand panel ── */}
      <div className="relative hidden lg:flex lg:w-[460px] xl:w-[520px] flex-shrink-0 flex-col justify-between overflow-hidden border-r border-slate-200 bg-slate-50 p-10 text-slate-950">
        <DotPattern className="opacity-45 fill-slate-300/70 mask-[radial-gradient(ellipse_at_top_left,white,transparent_80%)]" />

        {/* Logo */}
        <div className="relative z-10 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-teal-600 text-white shadow-xs">
              <Activity className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-bold tracking-tight text-slate-950 leading-tight">
                AuraSmile OS
              </p>
              <p className="text-[10px] font-mono text-teal-700 uppercase tracking-widest">
                Pan-India Clinical Cloud
              </p>
            </div>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 font-mono text-[10px] font-semibold uppercase tracking-wider text-emerald-700">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
            v4.0 Live
          </span>
        </div>

        {/* Center Value Props */}
        <div className="relative z-10 my-auto space-y-7 py-8">
          <div>
            <h2 className="text-3xl font-bold tracking-tight text-slate-950 leading-[1.15]">
              Dental practice management built for India.
            </h2>
            <p className="mt-3 text-sm text-slate-600 leading-relaxed">
              GST-compliant billing, UPI-first payments, FDI dental charting, and automated WhatsApp patient care in one structured clinical suite.
            </p>
          </div>

          {/* Stats strip */}
          <div className="grid grid-cols-3 gap-px overflow-hidden rounded-xl border border-slate-200 bg-slate-200 shadow-2xs">
            {[
              { n: '500+', label: 'Clinics' },
              { n: '50K+', label: 'Patients' },
              { n: '99.9%', label: 'Uptime' },
            ].map(({ n, label }) => (
              <div key={label} className="bg-white px-4 py-3.5 text-center">
                <p className="font-mono text-lg font-bold text-teal-700 tabular-nums">{n}</p>
                <p className="mt-0.5 font-mono text-[10px] uppercase tracking-wider text-slate-500">
                  {label}
                </p>
              </div>
            ))}
          </div>

          {/* Feature list */}
          <div className="space-y-3">
            {[
              { icon: Shield, text: 'HIPAA-grade data security with full audit logs' },
              { icon: Users, text: 'Multi-doctor, multi-branch clinic support' },
              { icon: Calendar, text: 'Smart chair scheduling with WhatsApp Follow-Ups' },
            ].map(({ icon: Icon, text }) => (
              <div key={text} className="flex items-center gap-3">
                <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-teal-200 bg-teal-50 text-teal-700">
                  <Icon className="h-3.5 w-3.5" />
                </div>
                <p className="text-[13px] font-medium text-slate-700">{text}</p>
              </div>
            ))}
          </div>

          {/* Clinical Trust Card */}
          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs">
            <p className="text-xs leading-relaxed text-slate-600">
              &ldquo;Switched our 3-chair Indiranagar practice from legacy desktop software to AuraSmile OS. UPI checkout and WhatsApp post-op care cut front-desk calls by 60%.&rdquo;
            </p>
            <div className="mt-3 flex items-center gap-2 text-[11px] font-medium text-slate-500">
              <CheckCircle2 className="h-3.5 w-3.5 text-teal-600" />
              <span>Dr. Prem Kumar, MDS · Bengaluru</span>
            </div>
          </div>
        </div>

        {/* Bottom bar */}
        <div className="relative z-10 border-t border-slate-200 pt-5">
          <p className="font-mono text-[10px] text-slate-500">
            © 2026 AuraSmile OS · Built for Indian Dentistry
          </p>
        </div>
      </div>

      {/* ── Right form panel ── */}
      <div className="flex flex-1 items-center justify-center bg-white p-6 sm:p-10">
        <div className="w-full max-w-100">
          {/* Mobile logo */}
          <div className="mb-8 flex items-center gap-2.5 lg:hidden">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-teal-600 text-white">
              <Activity className="h-4 w-4" />
            </div>
            <span className="text-sm font-bold tracking-tight text-slate-950">AuraSmile OS</span>
          </div>

          {/* Heading */}
          <div className="mb-7">
            <h1 className="text-2xl font-bold tracking-tight text-slate-950">{t('heading')}</h1>
            <p className="mt-1.5 text-sm text-slate-500">{t('subheading')}</p>
          </div>

          {/* Form */}
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="email" className="text-xs font-semibold text-slate-700">
                {t('email')}
              </Label>
              <Input
                id="email"
                type="email"
                placeholder={t('emailPlaceholder')}
                className="h-10 rounded-lg border-slate-200 bg-white text-sm focus-visible:ring-teal-500"
                {...register('email')}
                disabled={isLoading}
              />
              {errors.email && (
                <p role="alert" className="text-xs text-destructive">{errors.email.message}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <Label htmlFor="password" className="text-xs font-semibold text-slate-700">
                  {t('password')}
                </Label>
                <a href="/forgot-password" className="text-xs font-medium text-teal-600 hover:text-teal-700">
                  {t('forgotPassword')}
                </a>
              </div>
              <Input
                id="password"
                type="password"
                placeholder={t('passwordPlaceholder')}
                className="h-10 rounded-lg border-slate-200 bg-white text-sm focus-visible:ring-teal-500"
                {...register('password')}
                disabled={isLoading}
              />
              {errors.password && (
                <p role="alert" className="text-xs text-destructive">{errors.password.message}</p>
              )}
            </div>

            <Button
              type="submit"
              className="mt-2 h-10 w-full rounded-lg bg-slate-950 text-sm font-semibold text-white hover:bg-teal-700 shadow-xs"
              disabled={isLoading}
            >
              {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {t('submit')}
              {!isLoading && <ArrowRight className="ml-2 h-4 w-4" />}
            </Button>
          </form>

          {oidcEnabled && (
            <div className="mt-3">
              <Button
                type="button"
                variant="outline"
                className="h-10 w-full rounded-lg border-slate-200 text-sm font-medium"
                disabled={isLoading}
                onClick={() => signInWithOidc(callbackUrl)}
              >
                {t('ssoButton')}
              </Button>
            </div>
          )}

          {/* Sign up link */}
          <div className="mt-6 text-center">
            <p className="text-xs text-slate-500">
              {t('noAccount')}{' '}
              <a href="/signup" className="font-semibold text-teal-600 hover:text-teal-700">
                {t('signUp')}
              </a>
            </p>
          </div>

          {/* Demo credentials with 1-click fill (dev/demo only) */}
          {process.env.NODE_ENV !== 'production' && (
            <div className="mt-7 rounded-xl border border-slate-200/80 bg-slate-50/80 p-4">
              <div className="flex items-center justify-between">
                <p className="font-mono text-[10px] font-semibold uppercase tracking-widest text-slate-500">
                  Demo Clinic Access
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setValue('email', 'admin@demo-dental.com', { shouldValidate: true })
                    setValue('password', 'Admin@123', { shouldValidate: true })
                  }}
                  className="rounded-md bg-white px-2.5 py-1 text-[11px] font-semibold text-teal-700 ring-1 ring-inset ring-slate-200 transition-colors hover:bg-teal-50 hover:ring-teal-300"
                >
                  1-Click Fill
                </button>
              </div>
              <div className="mt-2.5 space-y-0.5 font-mono text-xs text-slate-600">
                <p>admin@demo-dental.com</p>
                <p>Admin@123</p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

export default function LoginPage() {
  const t = useTranslations('auth.login')
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-white">
          <div className="flex flex-col items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded bg-teal-600 text-white">
              <Activity className="h-5 w-5" />
            </div>
            <p className="text-[12px] font-mono text-slate-400">Loading AuraSmile OS...</p>
          </div>
        </div>
      }
    >
      <LoginForm />
    </Suspense>
  )
}
