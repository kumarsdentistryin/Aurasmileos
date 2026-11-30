'use client'

import { Sidebar } from './sidebar'
import { MobileSidebar } from './mobile-sidebar'
import { Header } from './header'
import { SidebarProvider } from './sidebar-context'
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
  return (
    <AIProvider>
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
            <Breadcrumb className="border-b border-slate-200/70 bg-white/95 px-4 py-2 text-[13px] sm:px-6" />
            <main className="flex-1 overflow-y-auto overflow-x-hidden bg-[#F8FAFC] flex flex-col pb-8">
              {children}
            </main>
          </div>
        </div>
      </SidebarProvider>
      <CommandBar />
      <ChatWidget />
      <KeyboardShortcutHelp />
    </AIProvider>
  )
}
