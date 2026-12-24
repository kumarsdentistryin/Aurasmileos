'use client'

import { useState, useMemo } from 'react'
import { useTranslations } from 'next-intl'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Loader2, Activity, ArrowLeft, Shield, CheckCircle2, Sparkles } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { PasswordInput } from '@/components/ui/password-input'
import { Label } from '@/components/ui/label'
import { useToast } from '@/hooks/use-toast'

type SignupFormData = {
  hospitalName: string
  adminName: string
  email: string
  phone: string
  password: string
  confirmPassword: string
}

export default function SignupPage() {
  const t = useTranslations('auth.signup')
  const router = useRouter()
  const { toast } = useToast()
  const [isLoading, setIsLoading] = useState(false)

  const signupSchema = useMemo(
    () =>
      z
        .object({
          hospitalName: z.string().min(2, t('vHospitalName')),
          adminName: z.string().min(2, t('vAdminName')),
          email: z.string().email(t('vEmail')),
          phone: z.string().min(10, t('vPhone')),
          password: z.string().min(8, t('vPassword')),
          confirmPassword: z.string(),
        })
        .refine((data) => data.password === data.confirmPassword, {
          message: t('vPasswordMatch'),
          path: ['confirmPassword'],
        }),
    [t]
  )

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<SignupFormData>({
    resolver: zodResolver(signupSchema),
  })

  const onSubmit = async (data: SignupFormData) => {
    setIsLoading(true)

    try {
      const response = await fetch('/api/public/signup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          hospitalName: data.hospitalName,
          adminName: data.adminName,
          email: data.email,
          phone: data.phone,
          password: data.password,
        }),
      })

      const result = await response.json()

      if (!response.ok) {
        toast({
          variant: 'destructive',
          title: t('signupFailed'),
          description: result.error || t('somethingWrong'),
        })
        return
      }

      toast({
        title: t('accountCreated'),
        description: result.emailSent
          ? t('checkEmail')
          : 'Your clinic is ready — sign in to complete setup.',
      })

      router.push(
        result.emailSent
          ? `/verify-email?email=${encodeURIComponent(data.email)}`
          : '/login'
      )
    } catch {
      toast({
        variant: 'destructive',
        title: t('errorTitle'),
        description: t('somethingWrong'),
      })
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div className="min-h-screen flex bg-white">
      {/* ── Left brand panel ── */}
      <div className="hidden lg:flex lg:w-115 xl:w-125 shrink-0 flex-col border-r border-slate-200 bg-slate-50 p-10">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-teal-800 text-white">
            <Activity className="h-4 w-4" />
          </div>
          <div>
            <p className="text-sm font-semibold text-slate-950 leading-tight">AuraSmile OS</p>
            <p className="text-xs text-slate-500">
              Dental clinic software for India
            </p>
          </div>
        </div>

        <div className="my-auto space-y-6 py-6">
          <div>
            <span className="inline-block text-[10px] font-mono uppercase tracking-[0.12em] text-teal-700 bg-teal-50 border border-teal-200 px-2 py-0.5 rounded-sm mb-3">
              14-DAY FREE TRIAL · NO CARD REQUIRED
            </span>
            <h2 className="text-2xl font-semibold text-slate-900 leading-snug">
              Launch your digital clinic
              <br />
              in under 2 minutes.
            </h2>
            <p className="mt-3 text-[13px] text-slate-500 leading-relaxed">
              Pre-configured with Indian GST invoicing, UPI QR collections, FDI dental charting, and WhatsApp patient reminders.
            </p>
          </div>

          <div className="space-y-3 border-t border-border pt-6">
            {[
              { icon: CheckCircle2, text: 'Zero setup fees · Cancel anytime' },
              { icon: Sparkles, text: 'AI clinical assistant & voice notes included' },
              { icon: Shield, text: 'Encrypted cloud backup in India region' },
            ].map(({ icon: Icon, text }) => (
              <div key={text} className="flex items-center gap-3">
                <div className="flex h-6 w-6 items-center justify-center rounded bg-teal-50 text-teal-600">
                  <Icon className="h-3.5 w-3.5" />
                </div>
                <p className="text-[12px] text-slate-600">{text}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="mt-8 pt-6 border-t border-border">
          <p className="text-[10px] font-mono text-slate-400">
            © 2026 AuraSmile OS · Built for Indian Dental Practices
          </p>
        </div>
      </div>

      {/* ── Right form panel ── */}
      <main className="flex-1 flex items-center justify-center p-8 overflow-y-auto">
        <div className="w-full max-w-105">
          <div className="flex items-center gap-2 mb-6 lg:hidden">
            <div className="flex h-7 w-7 items-center justify-center rounded bg-teal-600 text-white">
              <Activity className="h-3.5 w-3.5" />
            </div>
            <span className="text-[13px] font-semibold text-slate-900">AuraSmile OS</span>
          </div>

          <div className="mb-6">
            <h1 className="text-[22px] font-semibold text-slate-900">{t('title')}</h1>
            <p className="text-[13px] text-slate-500 mt-1">{t('subtitle')}</p>
          </div>

          <form method="post" onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div className="space-y-1.5">
                <Label htmlFor="hospitalName" className="text-[12px] font-medium text-slate-700">
                  {t('hospitalNameLabel')}
                </Label>
                <Input
                  id="hospitalName"
                  placeholder={t('hospitalNamePlaceholder')}
                  className="h-10 rounded-lg border-slate-200 bg-white text-sm focus-visible:ring-teal-500"
                  {...register('hospitalName')}
                  disabled={isLoading}
                />
                {errors.hospitalName && (
                  <p className="text-[11px] text-red-500">{errors.hospitalName.message}</p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="adminName" className="text-[12px] font-medium text-slate-700">
                  {t('yourNameLabel')}
                </Label>
                <Input
                  id="adminName"
                  placeholder={t('yourNamePlaceholder')}
                  className="h-10 rounded-lg border-slate-200 bg-white text-sm focus-visible:ring-teal-500"
                  {...register('adminName')}
                  disabled={isLoading}
                />
                {errors.adminName && (
                  <p className="text-[11px] text-red-500">{errors.adminName.message}</p>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div className="space-y-1.5">
                <Label htmlFor="email" className="text-[12px] font-medium text-slate-700">
                  {t('emailLabel')}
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
                  <p className="text-[11px] text-red-500">{errors.email.message}</p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="phone" className="text-[12px] font-medium text-slate-700">
                  {t('phoneLabel')}
                </Label>
                <Input
                  id="phone"
                  type="tel"
                  placeholder="9876543210"
                  className="h-10 rounded-lg border-slate-200 bg-white text-sm focus-visible:ring-teal-500"
                  {...register('phone')}
                  disabled={isLoading}
                />
                {errors.phone && (
                  <p className="text-[11px] text-red-500">{errors.phone.message}</p>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div className="space-y-1.5">
                <Label htmlFor="password" className="text-[12px] font-medium text-slate-700">
                  {t('passwordLabel')}
                </Label>
                <PasswordInput
                  id="password"
                  placeholder={t('passwordPlaceholder')}
                  autoComplete="new-password"
                  className="h-10 rounded-lg border-slate-200 bg-white text-sm focus-visible:ring-teal-500"
                  {...register('password')}
                  disabled={isLoading}
                />
                {errors.password && (
                  <p className="text-[11px] text-red-500">{errors.password.message}</p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="confirmPassword" className="text-[12px] font-medium text-slate-700">
                  {t('confirmPasswordLabel')}
                </Label>
                <PasswordInput
                  id="confirmPassword"
                  placeholder={t('confirmPasswordPlaceholder')}
                  autoComplete="new-password"
                  className="h-10 rounded-lg border-slate-200 bg-white text-sm focus-visible:ring-teal-500"
                  {...register('confirmPassword')}
                  disabled={isLoading}
                />
                {errors.confirmPassword && (
                  <p className="text-[11px] text-red-500">{errors.confirmPassword.message}</p>
                )}
              </div>
            </div>

            <Button
              type="submit"
              className="mt-2 h-10 w-full rounded-lg bg-slate-950 text-sm font-medium text-white hover:bg-teal-800"
              disabled={isLoading}
            >
              {isLoading && <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" />}
              {t('createAccount')}
            </Button>
          </form>

          <div className="mt-5 text-center">
            <Link
              href="/login"
              className="text-[12px] text-teal-700 hover:text-teal-800 font-medium inline-flex items-center gap-1"
            >
              <ArrowLeft className="h-3 w-3" />
              {t('haveAccount')}
            </Link>
          </div>

          <p className="mt-4 text-center text-[11px] text-slate-600">
            By signing up, you agree to our{' '}
            <Link href="/terms" className="underline hover:text-slate-900">
              Terms of Service
            </Link>{' '}
            and{' '}
            <Link href="/privacy" className="underline hover:text-slate-900">
              Privacy Policy
            </Link>
            .
          </p>
        </div>
      </main>
    </div>
  )
}
