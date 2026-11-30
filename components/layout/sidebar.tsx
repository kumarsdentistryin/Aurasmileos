'use client'

import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { usePathname } from 'next/navigation'
import { PanelLeftClose, PanelLeft, Activity } from 'lucide-react'
import { cn } from '@/lib/utils'
import { getNavigationForRole } from '@/config/nav'
import { Button } from '@/components/ui/button'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip'
import { useSidebar } from './sidebar-context'

interface SidebarProps {
  role: string
  hospitalName?: string
  hospitalLogo?: string | null
  plan?: string
}

export function Sidebar({ role, hospitalName, hospitalLogo, plan }: SidebarProps) {
  const t = useTranslations('layout')
  const tNav = useTranslations('nav')
  const tPlan = useTranslations('settings.subscription.planBadge')
  const pathname = usePathname()
  const navigation = getNavigationForRole(role)
  const { isCollapsed, toggleSidebar } = useSidebar()

  return (
    <TooltipProvider delayDuration={0}>
      <div
        className={cn(
          'flex h-full flex-col border-r border-slate-200/70 bg-white transition-[width] duration-150 ease-out motion-reduce:transition-none',
          isCollapsed ? 'w-16' : 'w-64'
        )}
      >
        {/* Logo zone */}
        <div
          className={cn(
            'flex h-14 items-center border-b border-slate-200/70',
            isCollapsed ? 'justify-center px-2' : 'justify-between px-4'
          )}
        >
          <Link
            href="/dashboard"
            className={cn(
              'flex items-center gap-2.5 transition-colors duration-150',
              isCollapsed && 'justify-center'
            )}
          >
            {hospitalLogo ? (
              <img
                src={hospitalLogo}
                alt={hospitalName || 'Logo'}
                className="h-7 w-7 shrink-0 rounded object-cover"
              />
            ) : (
              <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded bg-primary text-primary-foreground font-semibold text-xs">
                {hospitalName ? hospitalName.charAt(0) : <Activity className="h-4 w-4" />}
              </div>
            )}
            {!isCollapsed && (
              <div className="flex flex-col min-w-0">
                <span className="text-[13px] font-semibold leading-tight truncate max-w-32.5 text-slate-900">
                  {hospitalName || t('defaultClinic')}
                </span>
                {plan && (
                  <span
                    className={cn(
                      'text-[9px] font-mono leading-tight tracking-widest uppercase',
                      plan === 'FREE' ? 'text-slate-400' : 'text-primary'
                    )}
                  >
                    {tPlan.has(plan) ? tPlan(plan) : plan}
                  </span>
                )}
              </div>
            )}
          </Link>

          {!isCollapsed && (
            <Button
              variant="ghost"
              size="icon"
              className="h-11 w-11 shrink-0 text-slate-500 hover:text-slate-900"
              onClick={toggleSidebar}
            >
              <PanelLeftClose className="h-4 w-4" />
              <span className="sr-only">{t('collapseSidebar')}</span>
            </Button>
          )}
        </div>

        {/* Toggle when collapsed */}
        {isCollapsed && (
          <div className="flex justify-center py-2 border-b border-border">
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-11 w-11 text-slate-500 hover:text-slate-900"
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

        {/* Navigation */}
        <ScrollArea className="flex-1 min-h-0">
          <nav
            aria-label="Main navigation"
            className={cn('flex flex-col py-3 pb-6', isCollapsed ? 'gap-1 px-2' : 'gap-0.5 px-3')}
          >
            {navigation.map((section, sectionIndex) => (
              <div key={section.title} className={sectionIndex > 0 ? 'mt-6' : ''}>
                {/* Section labels group navigation by clinic task. */}
                {!isCollapsed && (
                  <div className="flex items-center gap-2 px-3 mb-1.5">
                    <span className="text-xs font-semibold tracking-wide text-slate-500">
                      {tNav(section.title)}
                    </span>
                    <div className="flex-1 h-px bg-slate-100" />
                  </div>
                )}
                <div className="flex flex-col gap-0.5">
                  {section.items.map((item) => {
                    const isActive =
                      pathname === item.href ||
                      (item.href !== '/dashboard' && pathname.startsWith(item.href))
                    const Icon = item.icon

                    if (isCollapsed) {
                      return (
                        <Tooltip key={item.href}>
                          <TooltipTrigger asChild>
                            <Link
                              href={item.href}
                              prefetch={true}
                              className={cn(
                                'flex h-11 w-full items-center justify-center rounded-md transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary',
                                isActive
                                  ? 'bg-accent text-accent-foreground'
                                  : 'text-slate-500 hover:bg-slate-50 hover:text-slate-800'
                              )}
                              aria-current={isActive ? 'page' : undefined}
                            >
                              <Icon className="h-4 w-4" />
                            </Link>
                          </TooltipTrigger>
                          <TooltipContent side="right" className="flex items-center gap-2">
                            {tNav(item.title)}
                            {item.badge && (
                              <span className="rounded bg-primary px-1.5 py-0.5 text-xs text-primary-foreground">
                                {item.badge}
                              </span>
                            )}
                          </TooltipContent>
                        </Tooltip>
                      )
                    }

                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        prefetch={true}
                        className={cn(
                          'group relative flex min-h-11 items-center gap-3 rounded-md px-3 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary',
                          isActive
                            ? 'bg-accent text-accent-foreground font-medium'
                            : 'text-slate-500 hover:bg-slate-50 hover:text-slate-800'
                        )}
                        aria-current={isActive ? 'page' : undefined}
                      >
                        {/* Active left accent bar */}
                        {isActive && (
                          <span className="absolute bottom-2 left-0 top-2 w-0.5 rounded-r bg-primary" />
                        )}
                        <Icon
                          className={cn('h-4 w-4 shrink-0', isActive ? 'text-primary' : '')}
                          aria-hidden="true"
                        />
                        <span className="truncate">{tNav(item.title)}</span>
                        {item.badge && (
                          <span className="ml-auto rounded bg-primary px-1.5 py-0.5 text-xs text-primary-foreground leading-none">
                            {item.badge}
                          </span>
                        )}
                      </Link>
                    )
                  })}
                </div>
              </div>
            ))}
          </nav>
        </ScrollArea>

        {/* Footer */}
        <div
          className={cn(
            'z-10 shrink-0 border-t border-border bg-white py-3',
            isCollapsed ? 'px-2 text-center' : 'px-4'
          )}
        >
          <p className="text-xs text-slate-500">{isCollapsed ? 'v4' : 'AuraSmile OS · v4.0.0'}</p>
        </div>
      </div>
    </TooltipProvider>
  )
}
