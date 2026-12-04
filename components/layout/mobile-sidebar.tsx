'use client'

import { useEffect } from 'react'
import { useTranslations } from 'next-intl'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { X } from 'lucide-react'
import { cn } from '@/lib/utils'
import { getNavigationForRole, isNavItemActive } from '@/config/nav'
import { Button } from '@/components/ui/button'
import { ScrollArea } from '@/components/ui/scroll-area'
import { useSidebar } from './sidebar-context'

interface MobileSidebarProps {
  role: string
  hospitalName?: string
  hospitalLogo?: string | null
  plan?: string
}

export function MobileSidebar({ role, hospitalName, hospitalLogo }: MobileSidebarProps) {
  const t = useTranslations('layout')
  const tNav = useTranslations('nav')
  const pathname = usePathname()
  const navigation = getNavigationForRole(role)
  const { mobileOpen, setMobileOpen } = useSidebar()

  useEffect(() => {
    setMobileOpen(false)
  }, [pathname, setMobileOpen])

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileOpen(false)
    }
    if (mobileOpen) window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [mobileOpen, setMobileOpen])

  if (!mobileOpen) return null

  return (
    <div className="fixed inset-0 z-50 md:hidden">
      <div className="fixed inset-0 bg-slate-950/30" onClick={() => setMobileOpen(false)} />

      <div className="fixed inset-y-0 left-0 w-[min(288px,80vw)] border-r border-slate-200 bg-white shadow-xl">
        <div className="flex h-14 items-center justify-between border-b border-slate-200 px-4">
          <Link
            href="/appointments/queue"
            className="flex min-w-0 items-center gap-3"
            onClick={() => setMobileOpen(false)}
          >
            {hospitalLogo ? (
              <img
                src={hospitalLogo}
                alt={hospitalName || 'Logo'}
                className="h-8 w-8 rounded object-cover"
              />
            ) : (
              <div className="flex h-8 w-8 items-center justify-center rounded bg-teal-800 text-sm font-medium text-white">
                {hospitalName?.charAt(0) || 'A'}
              </div>
            )}
            <span className="truncate text-sm font-medium text-slate-950">
              {hospitalName || t('defaultClinic')}
            </span>
          </Link>
          <Button
            variant="ghost"
            size="icon"
            className="h-10 w-10"
            aria-label="Close navigation menu"
            onClick={() => setMobileOpen(false)}
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </Button>
        </div>

        <ScrollArea className="h-[calc(100vh-3.5rem)] flex-1">
          <nav className="flex flex-col gap-6 p-3">
            {navigation.map((section) => (
              <div key={section.title}>
                <p className="mb-2 px-2.5 text-xs text-slate-500">{tNav(section.title)}</p>
                <div className="flex flex-col gap-0.5">
                  {section.items.map((item) => {
                    const isActive = isNavItemActive(pathname, item.href)
                    const Icon = item.icon
                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        className={cn(
                          'flex min-h-10 items-center gap-2.5 rounded-md px-2.5 text-sm transition-colors',
                          isActive
                            ? 'bg-teal-50 font-medium text-teal-950'
                            : 'text-slate-600 hover:bg-slate-50 hover:text-slate-950'
                        )}
                        aria-current={isActive ? 'page' : undefined}
                      >
                        <Icon
                          className={cn(
                            'h-4 w-4 shrink-0',
                            isActive ? 'text-teal-800' : 'text-slate-400'
                          )}
                        />
                        <span className="truncate">{tNav(item.title)}</span>
                      </Link>
                    )
                  })}
                </div>
              </div>
            ))}
          </nav>
        </ScrollArea>
      </div>
    </div>
  )
}
