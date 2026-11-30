"use client"

import { useEffect } from "react"

export function LenisProvider() {
  useEffect(() => {
    // Skip for users who prefer reduced motion
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return

    let lenis: any
    let rafId: number

    async function init() {
      const { default: Lenis } = await import("lenis")
      lenis = new Lenis({
        duration: 1.1,
        easing: (t: number) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
        smoothWheel: true,
        // Disable on touch devices — native scroll is better on tablets/mobiles
        touchMultiplier: 0,
      })

      function raf(time: number) {
        lenis.raf(time)
        rafId = requestAnimationFrame(raf)
      }
      rafId = requestAnimationFrame(raf)
    }

    init()

    return () => {
      cancelAnimationFrame(rafId)
      lenis?.destroy()
    }
  }, [])

  return null
}
