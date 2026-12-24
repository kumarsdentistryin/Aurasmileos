'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { usePathname } from 'next/navigation'
import { PanelLeftClose, PanelLeft, Activity } from 'lucide-react'
import { cn } from '@/lib/utils'
import { getNavigationForRole, isNavItemActive } from '@/config/nav'
import { Button } from '@/components/ui/button'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip'
import { useSidebar } from './sidebar-context'

interface SidebarProps {
  role: string
  hospitalName?: string
  hospitalLogo?: string | null
  plan?: string
}

export function Sidebar({ role, hospitalName, hospitalLogo }: SidebarProps) {
  const t = useTranslations('layout')
  const tNav = useTranslations('nav')
  const pathname = usePathname()
  const [pending, setPending] = useState<{ href: string; from: string } | null>(null)
  const navigation = getNavigationForRole(role)
  const { isCollapsed, toggleSidebar } = useSidebar()

  // Optimistic active highlight cleared automatically as soon as pathname changes (no effect needed).
  const activePath = pending && pending.from === pathname ? pending.href : pathname

  return (
    <TooltipProvider delayDuration={0}>
      <div
        className={cn(
          'flex h-full flex-col border-r border-slate-200 bg-white transition-[width] duration-150 ease-out motion-reduce:transition-none',
          isCollapsed ? 'w-16' : 'w-60'
        )}
      >
        <div
          className={cn(
            'flex h-14 items-center border-b border-slate-200',
            isCollapsed ? 'justify-center px-2' : 'justify-between gap-2 px-4'
          )}
        >
          <Link
            href="/appointments/queue"
            aria-label={hospitalName || t('defaultClinic')}
            className={cn('flex min-w-0 items-center gap-2.5', isCollapsed && 'justify-center')}
          >
            {hospitalLogo ? (
              <img
                src={hospitalLogo}
                alt={hospitalName || 'Logo'}
                className="h-7 w-7 shrink-0 rounded object-cover"
              />
            ) : (
              <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded bg-teal-800 text-xs font-medium text-white">
                {hospitalName ? hospitalName.charAt(0) : <Activity className="h-4 w-4" />}
              </div>
            )}
            {!isCollapsed && (
              <div className="flex min-w-0 flex-col">
                <span className="truncate text-sm font-medium leading-tight text-slate-950">
                  {hospitalName || t('defaultClinic')}
                </span>
                <span className="truncate text-xs text-slate-500">AuraSmile OS</span>
              </div>
            )}
          </Link>

          {!isCollapsed && (
            <Button
              variant="ghost"
              size="icon"
              className="h-9 w-9 shrink-0 text-slate-500 hover:text-slate-900"
              onClick={toggleSidebar}
            >
              <PanelLeftClose className="h-4 w-4" />
              <span className="sr-only">{t('collapseSidebar')}</span>
            </Button>
          )}
        </div>

        {isCollapsed && (
          <div className="flex justify-center border-b border-slate-200 py-2">
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-9 w-9 text-slate-500 hover:text-slate-900"
                  onClick={toggleSidebar}
                >
                  <PanelLeft className="h-4 w-4" />
                  <span className="sr-only">{t('expandSidebar')}</span>
                </Button>
              </TooltipTrigger>
              <TooltipContent side="right">{t('expandSidebar')}</TooltipContent>
            </Tooltip>
          </div>
        )}

        <nav
          aria-label="Main navigation"
          className={cn(
            'flex min-h-0 flex-1 flex-col overflow-y-auto py-4',
            isCollapsed ? 'gap-1 px-2' : 'gap-6 px-3'
          )}
        >
            {navigation.map((section) => (
              <div key={section.title}>
                {!isCollapsed && (
                  <p className="mb-2 px-2.5 text-xs text-slate-500">{tNav(section.title)}</p>
                )}
                <div className="flex flex-col gap-0.5">
                  {section.items.map((item) => {
                    const isActive = isNavItemActive(activePath, item.href)
                    const Icon = item.icon

                    if (isCollapsed) {
                      return (
                        <Tooltip key={item.href}>
                          <TooltipTrigger asChild>
                            <Link
                              href={item.href}
                              prefetch={true}
                              onClick={() => setPending({ href: item.href, from: pathname })}
                              aria-label={tNav(item.title)}
                              className={cn(
                                'flex h-10 w-full items-center justify-center rounded-md transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-teal-700',
                                isActive
                                  ? 'bg-teal-50 text-teal-900'
                                  : 'text-slate-500 hover:bg-slate-50 hover:text-slate-800'
                              )}
                              aria-current={isActive ? 'page' : undefined}
                            >
                              <Icon className="h-4 w-4" aria-hidden="true" />
                            </Link>
                          </TooltipTrigger>
                          <TooltipContent side="right">{tNav(item.title)}</TooltipContent>
                        </Tooltip>
                      )
                    }

                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        prefetch={true}
                        onClick={() => setPending({ href: item.href, from: pathname })}
                        className={cn(
                          'relative flex min-h-9 items-center gap-2.5 rounded-md px-2.5 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-teal-700',
                          isActive
                            ? 'bg-teal-50 font-medium text-teal-950'
                            : 'text-slate-600 hover:bg-slate-50 hover:text-slate-950'
                        )}
                        aria-current={isActive ? 'page' : undefined}
                      >
                        {isActive && (
                          <span className="absolute bottom-1.5 left-0 top-1.5 w-0.5 rounded-r bg-teal-800" />
                        )}
                        <Icon
                          className={cn(
                            'h-4 w-4 shrink-0',
                            isActive ? 'text-teal-800' : 'text-slate-400'
                          )}
                          aria-hidden="true"
                        />
                        <span className="truncate">{tNav(item.title)}</span>
                      </Link>
                    )
                  })}
                </div>
              </div>
            ))}
          </nav>
      </div>
    </TooltipProvider>
  )
}
