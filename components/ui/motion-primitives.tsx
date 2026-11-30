'use client'

import React, { useEffect } from 'react'
import { motion, type Variants } from 'motion/react'
import Lenis from 'lenis'
import { cn } from '@/lib/utils'

/**
 * LenisSmoothScroll — Inertial weighted smooth scrolling for marketing/editorial pages.
 * Automatically respects prefers-reduced-motion.
 */
export function LenisSmoothScroll({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    if (typeof window === 'undefined') return
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (prefersReduced) return

    const lenis = new Lenis({
      duration: 1.15,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      smoothWheel: true,
    })

    let rafId = 0
    function raf(time: number) {
      lenis.raf(time)
      rafId = requestAnimationFrame(raf)
    }
    rafId = requestAnimationFrame(raf)

    return () => {
      cancelAnimationFrame(rafId)
      lenis.destroy()
    }
  }, [])

  return <>{children}</>
}

/**
 * BlurFade — Scroll-triggered entrance with subtle blur & spring-like ease (adapted from MagicUI)
 */
export function BlurFade({
  children,
  className,
  delay = 0,
  duration = 0.45,
  yOffset = 10,
  blur = '6px',
  inView = true,
}: {
  children: React.ReactNode
  className?: string
  delay?: number
  duration?: number
  yOffset?: number
  blur?: string
  inView?: boolean
}) {
  const variants: Variants = {
    hidden: {
      y: yOffset,
      opacity: 0,
      filter: `blur(${blur})`,
    },
    visible: {
      y: 0,
      opacity: 1,
      filter: 'blur(0px)',
    },
  }

  return (
    <motion.div
      initial="hidden"
      animate={inView ? undefined : 'visible'}
      whileInView={inView ? 'visible' : undefined}
      viewport={{ once: true, margin: '-40px' }}
      variants={variants}
      transition={{
        delay,
        duration,
        ease: [0.22, 1, 0.36, 1],
      }}
      className={cn(className)}
    >
      {children}
    </motion.div>
  )
}
