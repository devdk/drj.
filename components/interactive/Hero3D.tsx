'use client'

import { useEffect, useRef, useState } from 'react'
import type { CylinderStage, CylinderSlide } from '@/components/three/cylinderStage'

/* ==========================================================================
   HERO 3D — the cylinder carousel, loaded only when it can be shown well

   The server-rendered deck of project images underneath is the poster: it is
   what a crawler, a no-JS visitor, a phone in data-saver mode or a browser
   without WebGL sees, and what everyone sees for the first second. three.js
   (and the scene) arrive as a separate chunk after the page is interactive,
   so they cost nothing on first load; when the first screens are drawn the
   canvas fades in over the poster and `onReady` tells the hero to retire it.
   ========================================================================== */

function webglAvailable(): boolean {
  try {
    const c = document.createElement('canvas')
    return Boolean(c.getContext('webgl2') || c.getContext('webgl'))
  } catch {
    return false
  }
}

export function Hero3D({
  slides,
  active,
  onReady,
  onSelect,
  onOpen,
}: {
  slides: CylinderSlide[]
  active: number
  onReady: () => void
  /** The visitor turned the drum to a card (drag or side-card click). */
  onSelect: (index: number) => void
  /** The visitor clicked the card in front. */
  onOpen: (index: number) => void
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const stageRef = useRef<CylinderStage | null>(null)
  /* Latest callbacks, read at call time, so the stage (created once) never
     holds a stale closure over the hero's state. */
  const handlers = useRef({ onSelect, onOpen })
  handlers.current = { onSelect, onOpen }
  const [ready, setReady] = useState(false)
  const activeRef = useRef(active)
  activeRef.current = active

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const conn = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection
    if (conn?.saveData || !webglAvailable()) return

    let cancelled = false
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    let io: IntersectionObserver | undefined
    let onScroll: (() => void) | undefined
    let onVisibility: (() => void) | undefined

    /* After the page is idle, so the 3D never competes with first paint. */
    const start = () =>
      import('@/components/three/cylinderStage').then(({ createCylinderStage }) => {
        if (cancelled) return
        const stage = createCylinderStage(canvas, {
          slides,
          initial: activeRef.current,
          reducedMotion,
          onReady: () => {
            if (cancelled) return
            setReady(true)
            onReady()
          },
          wideShare: 0.46,
          demo: window.matchMedia('(hover: hover) and (pointer: fine)').matches,
          onSettle: (i) => handlers.current.onSelect(i),
          onOpen: (i) => handlers.current.onOpen(i),
        })
        stageRef.current = stage

        let onScreen = true
        io = new IntersectionObserver(([e]) => {
          onScreen = Boolean(e?.isIntersecting)
          stage.setVisible(onScreen && document.visibilityState === 'visible')
        })
        io.observe(canvas)
        onVisibility = () => stage.setVisible(onScreen && document.visibilityState === 'visible')
        document.addEventListener('visibilitychange', onVisibility)

        onScroll = () => {
          /* 0 while the hero fills the screen, rising to 1 as it scrolls
             up and out. Measured from the hero section, not the canvas:
             the canvas's own position depends on the layout (on a desktop
             it starts at the very top of the section). */
          const section = canvas.closest('section') ?? canvas
          const r = section.getBoundingClientRect()
          const vh = window.innerHeight || 1
          stage.setScroll(-r.top / (vh * 0.9))
        }
        window.addEventListener('scroll', onScroll, { passive: true })
        onScroll()
      })

    const hasIdle = 'requestIdleCallback' in window
    const handle = hasIdle
      ? window.requestIdleCallback(() => void start(), { timeout: 1500 })
      : window.setTimeout(() => void start(), 600)

    return () => {
      cancelled = true
      if (hasIdle) window.cancelIdleCallback(handle)
      else window.clearTimeout(handle)
      io?.disconnect()
      if (onScroll) window.removeEventListener('scroll', onScroll)
      if (onVisibility) document.removeEventListener('visibilitychange', onVisibility)
      stageRef.current?.destroy()
      stageRef.current = null
    }
    // The slide list is fixed for the life of the page.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    stageRef.current?.setSlide(active)
  }, [active])

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="absolute inset-0 h-full w-full transition-opacity duration-700 ease-[var(--ease-cinematic)]"
      style={{ opacity: ready ? 1 : 0 }}
    />
  )
}
