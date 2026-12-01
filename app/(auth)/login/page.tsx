'use client'

import { useState, Suspense } from 'react'
import { signIn, oidcEnabled, signInWithOidc } from '@/lib/auth-client'
import { useTranslations } from 'next-intl'
import { useRouter, useSearchParams } from 'next/navigation'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Activity, Loader2, ArrowRight } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useToast } from '@/hooks/use-toast'

const SAMPLE_MORNING = [
  { time: '08:40', name: 'Sunita Devi', tooth: '#46', state: 'Done' },
  { time: '09:30', name: 'Rajesh Sharma', tooth: '#16', state: 'In chair' },
  { time: '09:50', name: 'Priya Sundaram', tooth: '#21', state: 'Waiting' },
  { time: '11:00', name: 'Aarav Patel', tooth: '#84', state: 'Arriving' },
] as const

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
  const callbackUrl = searchParams.get('callbackUrl') || '/appointments/queue'

  const {
    register,
    handleSubmit,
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
      <div className="hidden lg:flex lg:w-[480px] xl:w-[520px] shrink-0 flex-col justify-between border-r border-slate-200 bg-slate-50 p-8 text-slate-950">
        <div className="flex items-center gap-3">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-teal-800 text-white">
            <Activity className="h-4 w-4" aria-hidden="true" />
          </div>
          <div>
            <p className="text-sm font-medium leading-tight text-slate-950">AuraSmile OS</p>
            <p className="text-xs text-slate-500">Three chairs, one desk</p>
          </div>
        </div>

        <div className="py-8">
          <h2 className="max-w-sm text-3xl font-semibold leading-tight text-slate-950">
            Three chairs. One morning book.
          </h2>
          <p className="mt-3 max-w-sm text-sm leading-relaxed text-slate-600">
            Who is arriving, who is in the chair, and what is still to bill
          </p>

              <div className="mt-8 overflow-hidden rounded-xl border border-slate-200 bg-white">
            <div className="flex items-baseline justify-between border-b border-slate-200 px-4 py-3">
              <p className="text-sm font-medium text-slate-950">Tuesday morning</p>
              <p className="text-xs text-slate-500">Preview</p>
            </div>
            <ul>
              {SAMPLE_MORNING.map((visit) => {
                const inChair = visit.state === 'In chair'
                return (
                  <li
                    key={visit.time}
                    className="grid grid-cols-[56px_1fr_auto] items-center gap-3 border-b border-slate-100 px-4 py-3 last:border-b-0"
                  >
                    <span className="font-mono text-xs tabular-nums text-slate-500">{visit.time}</span>
                    <span className="min-w-0">
                      <span className="block truncate text-sm text-slate-950">{visit.name}</span>
                      <span className={inChair ? 'font-mono text-xs text-teal-800' : 'font-mono text-xs text-slate-500'}>
                        {visit.tooth}
                      </span>
                    </span>
                    <span className={inChair ? 'text-xs font-medium text-teal-800' : 'text-xs text-slate-500'}>
                      {visit.state}
                    </span>
                  </li>
                )
              })}
            </ul>
          </div>
        </div>

        <p className="border-t border-slate-200 pt-4 text-xs text-slate-500">
          AuraSmile OS · Indian dentistry
        </p>
      </div>

      {/* ── Right form panel ── */}
      <div className="flex flex-1 items-center justify-center bg-white p-6 sm:p-10">
        <div className="w-full max-w-100">
          {/* Mobile logo */}
          <div className="mb-8 flex items-center gap-2.5 lg:hidden">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-teal-600 text-white">
              <Activity className="h-4 w-4" />
            </div>
            <span className="text-sm font-medium text-slate-950">AuraSmile OS</span>
          </div>

          {/* Heading */}
          <div className="mb-7">
            <h1 className="text-2xl font-semibold text-slate-950">{t('heading')}</h1>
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
              className="mt-2 h-10 w-full rounded-lg bg-slate-950 text-sm font-medium text-white hover:bg-teal-800"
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
