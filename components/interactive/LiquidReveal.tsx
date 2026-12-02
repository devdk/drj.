'use client'

import { useEffect, useRef, useState } from 'react'
import { cx } from '@/components/primitives'

/* ==========================================================================
   LIQUID REVEAL — the About page's opening is a screen

   A full-bleed layer behind the section it sits in. The whole section is the
   surface: anywhere the pointer moves, a liquid trail pours the portrait
   through, with the faint scanlines and colour split of a display at the
   edges (components/fx/liquidReveal.ts). Untouched, only a ghost of the
   photo shows. On a touch screen the trail wanders on its own.

   It listens on its parent, so the text and buttons laid over it stay
   fully clickable and the trail still follows the pointer across them.

   No WebGL, data-saver or reduced motion: the photo is shown, dimmed and
   still, so the page reads the same without the effect.
   ========================================================================== */

export function LiquidReveal({
  webp,
  avif,
  alt,
  className,
}: {
  webp: string
  avif: string
  alt: string
  className?: string
}) {
  const wrapRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [live, setLive] = useState(false)

  useEffect(() => {
    const wrap = wrapRef.current
    const canvas = canvasRef.current
    const surface = wrap?.parentElement
    if (!wrap || !canvas || !surface) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const conn = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection
    if (conn?.saveData) return

    let stage: { destroy: () => void } | null = null
    let cancelled = false
    const hover = window.matchMedia('(hover: hover) and (pointer: fine)').matches

    const start = () =>
      import('@/components/fx/liquidReveal').then(({ createLiquidReveal }) => {
        if (cancelled) return
        try {
          stage = createLiquidReveal(canvas, { src: webp, target: surface, hover, focusX: 0.5, ghost: 0.16, maxDpr: 1.25 })
        } catch {
          stage = null
        }
        if (stage) setLive(true)
      })

    const hasIdle = 'requestIdleCallback' in window
    const handle = hasIdle
      ? window.requestIdleCallback(() => void start(), { timeout: 1500 })
      : window.setTimeout(() => void start(), 600)

    return () => {
      cancelled = true
      if (hasIdle) window.cancelIdleCallback(handle)
      else window.clearTimeout(handle)
      stage?.destroy()
    }
  }, [webp])

  return (
    <div ref={wrapRef} role="img" aria-label={alt} className={cx('pointer-events-none absolute inset-0 overflow-hidden', className)}>
      {/* The still photo: the fallback, and what shows before the effect. */}
      <picture
        aria-hidden="true"
        className={cx('absolute inset-0 transition-opacity duration-700', live ? 'opacity-0' : 'opacity-40')}
      >
        <source srcSet={avif} type="image/avif" />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={webp} alt="" width={1920} height={1080} decoding="async" className="size-full object-cover" />
      </picture>
      <canvas ref={canvasRef} aria-hidden="true" className="absolute inset-0 size-full" />
    </div>
  )
}
