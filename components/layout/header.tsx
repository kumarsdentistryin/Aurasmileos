'use client'

import { useEffect, useState } from 'react'
import dynamic from 'next/dynamic'
import { useTranslations } from 'next-intl'
import { Menu } from 'lucide-react'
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
        {/* Live status & IST clock */}
        <div className="hidden lg:flex items-center gap-2 mr-1 border-r border-slate-200/70 pr-3">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50/90 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-emerald-700 ring-1 ring-inset ring-emerald-600/20">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
            Live
          </span>
          <span className="text-[10px] font-mono text-slate-400 uppercase tracking-wider">IST</span>
          <ClockDisplay />
        </div>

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
          hour: '2-digit',
          minute: '2-digit',
          hour12: false,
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

  return <span className="text-[11px] font-mono text-slate-500">{time ?? '--:--'}</span>
}
