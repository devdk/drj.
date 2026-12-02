'use client'

import { useEffect } from 'react'

/* ==========================================================================
   SCROLL TILT — media leans back while the page is moving

   Scroll speed becomes one CSS variable on <html>, `--scroll-tilt`, in
   degrees: it rises while the page scrolls, faster for a faster scroll, and
   eases back to zero when it stops. Images, cards and the websites wall opt
   in with `data-scroll-tilt` and rotate on it in 3D (styles/theme.css).
   Text never opts in, so nothing anyone is reading moves under them.

   One listener, one variable, and the loop runs only while there is motion
   to show. Under reduced motion it never starts, so the variable stays 0.
   ========================================================================== */

const MAX_DEG = 7
/* Degrees per pixel-per-millisecond of scroll speed. */
const GAIN = 2.4

export function ScrollTilt() {
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const root = document.documentElement
    let lastY = window.scrollY
    let lastT = performance.now()
    let target = 0
    let current = 0
    let raf = 0

    const tick = () => {
      raf = 0
      const now = performance.now()
      const dt = Math.max(1, now - lastT)
      const y = window.scrollY
      const speed = (y - lastY) / dt
      lastY = y
      lastT = now
      target = Math.max(-MAX_DEG, Math.min(MAX_DEG, speed * GAIN))
      /* Rise quickly, settle slowly, so the lean is felt but not jittery. */
      const k = Math.abs(target) > Math.abs(current) ? 0.22 : 0.08
      current += (target - current) * k
      if (Math.abs(current) < 0.01 && Math.abs(target) < 0.01) {
        current = 0
        root.style.setProperty('--scroll-tilt', '0deg')
        return
      }
      root.style.setProperty('--scroll-tilt', `${current.toFixed(3)}deg`)
      raf = requestAnimationFrame(tick)
    }

    const onScroll = () => {
      if (!raf) {
        lastT = performance.now() - 16
        raf = requestAnimationFrame(tick)
      }
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      window.removeEventListener('scroll', onScroll)
      if (raf) cancelAnimationFrame(raf)
      root.style.removeProperty('--scroll-tilt')
    }
  }, [])

  return null
}
