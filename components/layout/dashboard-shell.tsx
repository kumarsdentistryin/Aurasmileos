'use client'

import { Suspense } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import {
  Users,
  CalendarCheck,
  CalendarPlus,
  Receipt,
  ClipboardList,
  FlaskConical,
  ShieldCheck,
  BarChart3,
} from 'lucide-react'
import { isNavItemActive } from '@/config/nav'
import { Sidebar } from './sidebar'
import { MobileSidebar } from './mobile-sidebar'
import { Header } from './header'
import { SidebarProvider } from './sidebar-context'
import { NavigationProgress } from './navigation-progress'
import { ApiSpeedCache } from './api-speed-cache'
import { AIProvider } from '@/components/ai/ai-provider'
import { CommandBar } from '@/components/ai/command-bar'
import { ChatWidget } from '@/components/ai/chat-widget'
import { Breadcrumb } from '@/components/ui/breadcrumb'
import { KeyboardShortcutHelp } from '@/components/layout/keyboard-shortcut-help'

interface DashboardShellProps {
  children: React.ReactNode
  user: {
    name: string
    email: string
    role: string
  }
  hospital?: {
    name: string
    plan: string
    logo?: string | null
  }
}

export function DashboardShell({ children, user, hospital }: DashboardShellProps) {
  const pathname = usePathname()
  const mobileNav =
    user.role === 'LAB_TECH'
      ? [
          { href: '/lab', label: 'Lab', icon: FlaskConical },
          { href: '/appointments/queue', label: 'Today', icon: CalendarCheck },
          { href: '/patients', label: 'Patients', icon: Users },
        ]
      : user.role === 'ACCOUNTANT'
        ? [
            { href: '/billing', label: 'Billing', icon: Receipt },
            { href: '/reports', label: 'Reports', icon: BarChart3 },
            { href: '/patients', label: 'Patients', icon: Users },
            { href: '/appointments/queue', label: 'Today', icon: CalendarCheck },
          ]
        : ['NURSE', 'DENTAL_ASSISTANT', 'HYGIENIST'].includes(user.role)
          ? [
              { href: '/appointments/queue', label: 'Today', icon: CalendarCheck },
              { href: '/appointments', label: 'Book', icon: CalendarPlus },
              { href: '/patients', label: 'Patients', icon: Users },
              { href: '/sterilization', label: 'Sterile', icon: ShieldCheck },
            ]
          : user.role === 'DOCTOR'
            ? [
                { href: '/appointments/queue', label: 'Today', icon: CalendarCheck },
                { href: '/appointments', label: 'Book', icon: CalendarPlus },
                { href: '/patients', label: 'Patients', icon: Users },
                { href: '/prescriptions', label: 'Rx', icon: ClipboardList },
              ]
            : [
                { href: '/appointments/queue', label: 'Today', icon: CalendarCheck },
                { href: '/appointments', label: 'Book', icon: CalendarPlus },
                { href: '/patients', label: 'Patients', icon: Users },
                { href: '/billing', label: 'Billing', icon: Receipt },
              ]

  const hideFloatingChat = pathname.startsWith('/appointments/queue')
  const isTodayFloor = pathname.startsWith('/appointments/queue')

  return (
    <AIProvider>
      <ApiSpeedCache />
      <Suspense fallback={null}>
        <NavigationProgress />
      </Suspense>
      <SidebarProvider>
        <div className="fixed inset-0 flex overflow-hidden bg-[#F8FAFC]">
          {/* Sidebar - hidden on mobile */}
          <aside className="hidden md:flex h-full shrink-0">
            <Sidebar
              role={user.role}
              hospitalName={hospital?.name}
              hospitalLogo={hospital?.logo}
              plan={hospital?.plan}
            />
          </aside>

          {/* Mobile sidebar overlay */}
          <MobileSidebar
            role={user.role}
            hospitalName={hospital?.name}
            hospitalLogo={hospital?.logo}
            plan={hospital?.plan}
          />

          {/* Main content */}
          <div className="flex flex-1 flex-col overflow-hidden min-w-0">
            <Header user={user} />
            {!isTodayFloor && (
              <Breadcrumb className="border-b border-slate-200/70 bg-white/95 px-4 py-2 text-[13px] sm:px-6" />
            )}
            <main
              className={
                isTodayFloor
                  ? 'flex min-h-0 flex-1 flex-col overflow-hidden bg-[#F4F6F8] pb-16 md:pb-0'
                  : 'flex min-h-0 flex-1 flex-col overflow-y-auto overflow-x-hidden bg-[#F8FAFC] pb-16 md:pb-0'
              }
            >
              {children}
            </main>

            {/* Mobile bottom quick-navigation bar */}
            <nav
              aria-label="Mobile quick navigation"
              className="fixed inset-x-0 bottom-0 z-30 flex h-16 items-center justify-around border-t border-slate-200/80 bg-white/95 backdrop-blur-md px-2 md:hidden"
            >
              {mobileNav.map(({ href, label, icon: Icon }) => {
                const active = isNavItemActive(pathname, href)
                return (
                  <Link
                    key={href}
                    href={href}
                    className={`flex min-w-14 flex-col items-center justify-center gap-1 rounded-lg px-2 py-1.5 text-[11px] font-medium transition-colors ${
                      active ? 'bg-teal-50 text-teal-800' : 'text-slate-500 hover:text-slate-900'
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                    <span>{label}</span>
                  </Link>
                )
              })}
            </nav>
          </div>
        </div>
      </SidebarProvider>
      <CommandBar />
      {!hideFloatingChat && <ChatWidget />}
      <KeyboardShortcutHelp />
    </AIProvider>
  )
}
