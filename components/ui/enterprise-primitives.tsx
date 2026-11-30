'use client'

import React, { useEffect, useId, useRef, useState } from 'react'
import { cn } from '@/lib/utils'

/**
 * AnimatedShinyText — Shimmering announcement/badge text (adapted from MagicUI)
 */
export function AnimatedShinyText({
  children,
  className,
  shimmerWidth = 120,
}: {
  children: React.ReactNode
  className?: string
  shimmerWidth?: number
}) {
  return (
    <span
      style={{ '--shiny-width': `${shimmerWidth}px` } as React.CSSProperties}
      className={cn(
        'inline-block text-slate-600/80 animate-shiny-text bg-size-[var(--shiny-width)_100%] bg-clip-text bg-position-[0_0] bg-no-repeat bg-linear-to-r from-transparent via-teal-700 via-50% to-transparent',
        className
      )}
    >
      {children}
    </span>
  )
}

/**
 * BorderBeam — Pure CSS animated light beam along a card's perimeter
 */
export function BorderBeam({
  className,
  size = 180,
  duration = 9,
  delay = 0,
  colorFrom = '#0d9488',
  colorTo = '#0284c7',
  borderWidth = 1.5,
}: {
  className?: string
  size?: number
  duration?: number
  delay?: number
  colorFrom?: string
  colorTo?: string
  borderWidth?: number
}) {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 rounded-[inherit] border border-transparent [mask-clip:padding-box,border-box] mask-intersect mask-[linear-gradient(transparent,transparent),linear-gradient(#000,#000)]"
      style={{ borderWidth: `${borderWidth}px` }}
    >
      <div
        className={cn(
          'absolute aspect-square animate-border-beam bg-linear-to-l from-(--color-from) via-(--color-to) to-transparent',
          className
        )}
        style={
          {
            width: `${size}px`,
            offsetPath: `rect(0 auto auto 0 round ${size}px)`,
            offsetDistance: '0%',
            animationDelay: `${delay}s`,
            '--duration': `${duration}s`,
            '--color-from': colorFrom,
            '--color-to': colorTo,
          } as React.CSSProperties
        }
      />
    </div>
  )
}

/**
 * DotPattern — Crisp architectural dot-matrix backdrop
 */
export function DotPattern({
  width = 20,
  height = 20,
  cr = 1,
  className,
}: {
  width?: number
  height?: number
  cr?: number
  className?: string
}) {
  const id = useId()
  return (
    <svg
      aria-hidden="true"
      className={cn(
        'pointer-events-none absolute inset-0 h-full w-full fill-slate-300/60',
        className
      )}
    >
      <defs>
        <pattern
          id={id}
          width={width}
          height={height}
          patternUnits="userSpaceOnUse"
          patternContentUnits="userSpaceOnUse"
        >
          <circle cx={width / 2} cy={height / 2} r={cr} />
        </pattern>
      </defs>
      <rect width="100%" height="100%" strokeWidth={0} fill={`url(#${id})`} />
    </svg>
  )
}

/**
 * SpotlightCard — Enterprise card with subtle mouse-tracking radial spotlight
 */
export function SpotlightCard({
  children,
  className,
  spotlightColor = 'rgba(13, 148, 136, 0.07)',
}: {
  children: React.ReactNode
  className?: string
  spotlightColor?: string
}) {
  const divRef = useRef<HTMLDivElement>(null)
  const [position, setPosition] = useState({ x: 0, y: 0 })
  const [opacity, setOpacity] = useState(0)

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!divRef.current) return
    const rect = divRef.current.getBoundingClientRect()
    setPosition({ x: e.clientX - rect.left, y: e.clientY - rect.top })
  }

  return (
    <div
      ref={divRef}
      onMouseMove={handleMouseMove}
      onMouseEnter={() => setOpacity(1)}
      onMouseLeave={() => setOpacity(0)}
      className={cn(
        'relative overflow-hidden rounded-xl border border-slate-200/80 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.03)] transition-all duration-200 hover:border-slate-300/90 hover:shadow-[0_8px_24px_rgba(15,23,42,0.06)]',
        className
      )}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -inset-px transition-opacity duration-300"
        style={{
          opacity,
          background: `radial-gradient(500px circle at ${position.x}px ${position.y}px, ${spotlightColor}, transparent 45%)`,
        }}
      />
      <div className="relative z-10 h-full">{children}</div>
    </div>
  )
}

/**
 * NumberTicker — Smooth numeric count-up for enterprise KPIs
 */
export function NumberTicker({
  value,
  duration = 700,
  formatter,
  className,
}: {
  value: number
  duration?: number
  formatter?: (val: number) => string
  className?: string
}) {
  const [display, setDisplay] = useState(value)
  const prevRef = useRef(0)

  useEffect(() => {
    const start = prevRef.current
    const diff = value - start
    if (diff === 0) {
      setDisplay(value)
      return
    }
    const startTime = performance.now()
    let rafId = 0

    const tick = (now: number) => {
      const elapsed = now - startTime
      const progress = Math.min(elapsed / duration, 1)
      // Ease out cubic
      const eased = 1 - Math.pow(1 - progress, 3)
      const current = start + diff * eased
      setDisplay(progress === 1 ? value : Math.round(current))
      if (progress < 1) {
        rafId = requestAnimationFrame(tick)
      } else {
        prevRef.current = value
      }
    }

    rafId = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(rafId)
  }, [value, duration])

  return (
    <span className={cn('tabular-nums', className)}>
      {formatter ? formatter(display) : display.toLocaleString('en-IN')}
    </span>
  )
}
