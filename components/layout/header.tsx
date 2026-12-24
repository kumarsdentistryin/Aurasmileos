'use client'

import { useEffect, useState } from 'react'
import dynamic from 'next/dynamic'
import { useTranslations } from 'next-intl'
import { Menu, CalendarPlus } from 'lucide-react'
import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { GlobalSearch } from './global-search'
import { useSidebar } from './sidebar-context'

const UserMenu = dynamic(() => import('./user-menu').then((m) => m.UserMenu), {
  ssr: false,
  loading: () => <div className="h-8 w-8 rounded-full bg-slate-100 animate-pulse" />,
})

const NotificationTray = dynamic(
  () => import('./notification-tray').then((m) => m.NotificationTray),
  {
    ssr: false,
    loading: () => <div className="h-8 w-8 rounded bg-slate-100 animate-pulse" />,
  }
)

interface HeaderProps {
  user: {
    name: string
    email: string
    role: string
  }
}

export function Header({ user }: HeaderProps) {
  const t = useTranslations('layout')
  const { setMobileOpen } = useSidebar()

  return (
    <header className="sticky top-0 z-40 flex h-14 items-center gap-3 border-b border-slate-200/70 bg-white/85 backdrop-blur-md px-3 sm:px-4 md:px-6">
      {/* Mobile hamburger */}
      <Button
        variant="ghost"
        size="icon"
        className="h-10 w-10 shrink-0 text-slate-600 hover:text-slate-900 md:hidden"
        onClick={() => setMobileOpen(true)}
      >
        <Menu className="h-4 w-4" />
        <span className="sr-only">{t('toggleMenu')}</span>
      </Button>

      {/* Global Search — takes remaining space */}
      <div className="flex-1 max-w-xl">
        <GlobalSearch />
      </div>

      {/* Right cluster */}
      <div className="ml-auto flex shrink-0 items-center gap-1.5 sm:gap-2.5">
        {/* Quiet 12-hour IST clock for the clinic desk */}
        <div className="mr-1 hidden items-center border-r border-slate-200/70 pr-3 lg:flex">
          <ClockDisplay />
        </div>

        {['ADMIN', 'DOCTOR', 'NURSE', 'DENTAL_ASSISTANT', 'HYGIENIST', 'RECEPTIONIST'].includes(
          user.role
        ) && (
          <Button asChild size="sm" variant="outline" className="hidden sm:inline-flex h-8 gap-1.5 text-xs">
            <Link href="/appointments/new">
              <CalendarPlus className="h-3.5 w-3.5 text-teal-700" />
              New appointment
            </Link>
          </Button>
        )}

        <NotificationTray />
        <UserMenu user={user} />
      </div>
    </header>
  )
}

function ClockDisplay() {
  const [time, setTime] = useState<string | null>(null)

  useEffect(() => {
    let timeoutId: number
    const updateTime = () => {
      setTime(
        new Date().toLocaleTimeString('en-IN', {
          hour: 'numeric',
          minute: '2-digit',
          hour12: true,
          timeZone: 'Asia/Kolkata',
        })
      )

      const now = new Date()
      const delay = 60_000 - (now.getSeconds() * 1000 + now.getMilliseconds())
      timeoutId = window.setTimeout(updateTime, delay)
    }

    timeoutId = window.setTimeout(updateTime, 0)
    return () => window.clearTimeout(timeoutId)
  }, [])

  return (
    <span className="text-xs tabular-nums text-slate-600" suppressHydrationWarning>
      {time ?? '—'}
    </span>
  )
}
