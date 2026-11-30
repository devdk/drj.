'use client'

import { useEffect, useRef, useState } from 'react'
import type { DeviceStage, StageSlide } from '@/components/three/deviceStage'

/* ==========================================================================
   HERO 3D — the device stage, loaded only when it can be shown well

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
}: {
  slides: StageSlide[]
  active: number
  onReady: () => void
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const stageRef = useRef<DeviceStage | null>(null)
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
      import('@/components/three/deviceStage').then(({ createDeviceStage }) => {
        if (cancelled) return
        const stage = createDeviceStage(canvas, {
          slides,
          initial: activeRef.current,
          reducedMotion,
          onReady: () => {
            if (cancelled) return
            setReady(true)
            onReady()
          },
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
          const r = canvas.getBoundingClientRect()
          const vh = window.innerHeight || 1
          /* 0 while the stage sits in its first-screen position, rising to
             1 as it scrolls up and out. */
          stage.setScroll((vh * 0.55 - r.top) / (vh * 0.9))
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
