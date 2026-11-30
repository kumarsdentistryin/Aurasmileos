'use client'

import { motion } from 'motion/react'
import { cn } from '@/lib/utils'

interface QuickChipProps {
  label: string
  active?: boolean
  onClick?: () => void
  icon?: React.ReactNode
  color?: 'default' | 'green' | 'red' | 'amber' | 'blue' | 'purple'
  size?: 'sm' | 'md'
  disabled?: boolean
  className?: string
}

const colorMap = {
  default: {
    base:   'border-border bg-background text-foreground hover:border-primary/50 hover:bg-primary/5',
    active: 'border-primary bg-primary text-primary-foreground',
  },
  green: {
    base:   'border-emerald-200 bg-emerald-50 text-emerald-700 hover:border-emerald-400',
    active: 'border-emerald-600 bg-emerald-600 text-white',
  },
  red: {
    base:   'border-red-200 bg-red-50 text-red-700 hover:border-red-400',
    active: 'border-red-600 bg-red-600 text-white',
  },
  amber: {
    base:   'border-amber-200 bg-amber-50 text-amber-700 hover:border-amber-400',
    active: 'border-amber-600 bg-amber-600 text-white',
  },
  blue: {
    base:   'border-blue-200 bg-blue-50 text-blue-700 hover:border-blue-400',
    active: 'border-blue-600 bg-blue-600 text-white',
  },
  purple: {
    base:   'border-purple-200 bg-purple-50 text-purple-700 hover:border-purple-400',
    active: 'border-purple-600 bg-purple-600 text-white',
  },
}

export function QuickChip({
  label,
  active = false,
  onClick,
  icon,
  color = 'default',
  size = 'md',
  disabled = false,
  className,
}: QuickChipProps) {
  const colors = colorMap[color]

  return (
    <motion.button
      whileTap={{ scale: 0.94 }}
      transition={{ duration: 0.1 }}
      onClick={onClick}
      disabled={disabled}
      className={cn(
        'inline-flex items-center gap-1.5 rounded-md border font-medium',
        'transition-all duration-150 select-none',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1',
        size === 'sm' ? 'min-h-[28px] px-2 py-1 text-xs'
                      : 'min-h-[32px] px-3 py-1.5 text-sm',
        active ? colors.active : colors.base,
        disabled && 'pointer-events-none opacity-50',
        className
      )}
    >
      {icon && <span className="flex-shrink-0">{icon}</span>}
      {label}
    </motion.button>
  )
}

// ─── QuickChipGroup ───────────────────────────────────────────────────────────
interface QuickChipGroupProps {
  options: Array<{ value: string; label: string; icon?: React.ReactNode; color?: QuickChipProps['color'] }>
  value: string | string[]
  onChange: (value: string | string[]) => void
  multi?: boolean
  className?: string
}

export function QuickChipGroup({
  options,
  value,
  onChange,
  multi = false,
  className,
}: QuickChipGroupProps) {
  const selected = Array.isArray(value) ? value : [value]

  const toggle = (v: string) => {
    if (multi) {
      const next = selected.includes(v)
        ? selected.filter((s) => s !== v)
        : [...selected, v]
      onChange(next)
    } else {
      onChange(selected.includes(v) ? '' : v)
    }
  }

  return (
    <div className={cn('flex flex-wrap gap-2', className)}>
      {options.map((opt) => (
        <QuickChip
          key={opt.value}
          label={opt.label}
          icon={opt.icon}
          color={opt.color}
          active={selected.includes(opt.value)}
          onClick={() => toggle(opt.value)}
        />
      ))}
    </div>
  )
}
