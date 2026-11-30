'use client'

import { type LucideIcon } from 'lucide-react'
import { cn } from '@/lib/utils'
import { NumberTicker } from '@/components/magicui/number-ticker'
import { BlurFade } from '@/components/magicui/blur-fade'
import { MagicCard } from '@/components/magicui/magic-card'

interface StatCardProps {
  title: string
  value: number
  prefix?: string
  suffix?: string
  decimalPlaces?: number
  change?: number          // e.g. +12.5 or -3.2 (percent)
  changeLabel?: string
  icon: LucideIcon
  iconColor?: string
  delay?: number
  className?: string
}

export function StatCard({
  title,
  value,
  prefix = '',
  suffix = '',
  decimalPlaces = 0,
  change,
  changeLabel,
  icon: Icon,
  iconColor = 'text-primary',
  delay = 0,
  className,
}: StatCardProps) {
  const isPositive = (change ?? 0) >= 0
  const changeColor = isPositive ? 'text-emerald-600' : 'text-red-500'
  const changeBg    = isPositive ? 'bg-emerald-50'    : 'bg-red-50'

  return (
    <BlurFade delay={delay} inView>
      <MagicCard
        className={cn('rounded-xl border border-border bg-card shadow-sm', className)}
        gradientFrom="#0F4C81"
        gradientTo="#134E5E"
        gradientColor="#0F4C8115"
        gradientOpacity={0.5}
      >
        <div className="p-5">
          {/* Header */}
          <div className="mb-3 flex items-center justify-between">
            <p className="text-sm font-medium text-muted-foreground">{title}</p>
            <div className={cn('rounded-lg bg-primary/8 p-2', iconColor)}>
              <Icon className="h-4 w-4" />
            </div>
          </div>

          {/* Value */}
          <div className="mb-2 font-mono text-2xl font-bold tracking-tight text-foreground">
            {prefix && <span>{prefix}</span>}
            <NumberTicker
              value={value}
              decimalPlaces={decimalPlaces}
              delay={delay + 0.1}
              className="text-2xl font-bold"
            />
            {suffix && <span className="ml-0.5 text-lg text-muted-foreground">{suffix}</span>}
          </div>

          {/* Change badge */}
          {change !== undefined && (
            <div className={cn('inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-medium', changeBg, changeColor)}>
              <span>{isPositive ? '↑' : '↓'}</span>
              <span>
                {Math.abs(change).toFixed(1)}%{changeLabel ? ` ${changeLabel}` : ''}
              </span>
            </div>
          )}
        </div>
      </MagicCard>
    </BlurFade>
  )
}
