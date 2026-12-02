'use client'

import { useEffect } from 'react'

/* ==========================================================================
   SCROLL TILT — the page bends while it moves

   While the page scrolls, every section on it tips back in 3D around the
   middle of the screen, by an angle that follows scroll speed, and eases
   flat again when scrolling stops. A fast flick bends the page further than
   a slow read, and a still page is always flat, so text is only ever at an
   angle while nobody is reading it.

   How:
     - Scroll speed becomes `--scroll-tilt` (degrees) and `--scroll-scale` on
       <html>.
     - Each section on screen gets `--tilt-origin`: the screen's midline in
       the section's own coordinates, so all of them hinge on the same line
       and the page bends as one surface rather than as separate cards.
     - The transform applies only while `html.is-tilting` is set (theme.css).
       When the page settles the class comes off and the sections are left
       with no transform at all, so nothing about layout, stacking or sticky
       positioning differs from a page without the effect.

   One scroll listener; the frame loop runs only while there is motion.
   Under reduced motion it never starts.
   ========================================================================== */

const MAX_DEG = 12
/* Degrees per pixel-per-millisecond of scroll speed. */
const GAIN = 3.4

export function ScrollTilt() {
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const root = document.documentElement
    const main = document.getElementById('main')
    if (!main) return

    let lastY = window.scrollY
    let lastT = performance.now()
    let current = 0
    let raf = 0
    let tilting = false

    const sections = () => Array.from(main.children) as HTMLElement[]

    function setOrigins() {
      const mid = window.innerHeight / 2
      for (const el of sections()) {
        const r = el.getBoundingClientRect()
        /* Only sections that are on screen, or nearly, need an origin. */
        if (r.bottom < -200 || r.top > window.innerHeight + 200) continue
        el.style.setProperty('--tilt-origin', `${Math.round(mid - r.top)}px`)
      }
    }

    function stop() {
      tilting = false
      current = 0
      root.classList.remove('is-tilting')
      root.style.removeProperty('--scroll-tilt')
      root.style.removeProperty('--scroll-scale')
      for (const el of sections()) el.style.removeProperty('--tilt-origin')
    }

    const tick = () => {
      raf = 0
      const now = performance.now()
      const dt = Math.max(1, now - lastT)
      const y = window.scrollY
      const speed = (y - lastY) / dt
      lastY = y
      lastT = now
      const target = Math.max(-MAX_DEG, Math.min(MAX_DEG, speed * GAIN))
      /* Rise quickly, settle slowly, so the bend is felt but not jittery. */
      const k = Math.abs(target) > Math.abs(current) ? 0.25 : 0.085
      current += (target - current) * k

      if (Math.abs(current) < 0.02 && Math.abs(target) < 0.02) {
        stop()
        return
      }
      if (!tilting) {
        tilting = true
        root.classList.add('is-tilting')
      }
      setOrigins()
      root.style.setProperty('--scroll-tilt', `${current.toFixed(3)}deg`)
      root.style.setProperty('--scroll-scale', (1 - Math.abs(current) * 0.0045).toFixed(4))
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
      stop()
    }
  }, [])

  return null
}
