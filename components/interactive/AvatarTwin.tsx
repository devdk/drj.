'use client'

import Link from 'next/link'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { cx } from '@/components/primitives'
import type { ParticleTwin } from '@/components/fx/particleTwin'

/* ==========================================================================
   AVATAR TWIN — the second screen: who builds it, and what is on offer

   A dark screen. As it scrolls into view a digital double of Dheeraj, made
   of light sampled from his real headshot, forms out of the dark
   (components/fx/particleTwin.ts), and the lines beside it arrive in step:
   the greeting as the face appears, the offer as it settles, the proof and
   the way in last. The pointer parts the particles near it.

   The figure is decoration (the photo is on the About page and in the
   structured data); the text carries everything. Without WebGL, on
   data-saver, or before the effect loads, the plain portrait fades in
   instead. Under reduced motion nothing waits: the text is there, the
   figure is formed and still.
   ========================================================================== */

export function AvatarTwin({ children, cta }: { children: ReactNode; cta: ReactNode }) {
  const sectionRef = useRef<HTMLElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [live, setLive] = useState(false)
  const [webgl, setWebgl] = useState(false)

  useEffect(() => {
    const section = sectionRef.current
    const canvas = canvasRef.current
    if (!section || !canvas) return
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const conn = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection
    let twin: ParticleTwin | null = null
    let cancelled = false
    let seen = false

    const io = new IntersectionObserver(
      ([entry]) => {
        const on = Boolean(entry?.isIntersecting)
        twin?.setVisible(on)
        if (on && entry!.intersectionRatio >= 0.35 && !seen) {
          seen = true
          setLive(true)
          twin?.play()
        }
      },
      { threshold: [0, 0.35] },
    )
    io.observe(section)

    if (!conn?.saveData) {
      const ok = (() => {
        try {
          const c = document.createElement('canvas')
          return Boolean(c.getContext('webgl2') || c.getContext('webgl'))
        } catch {
          return false
        }
      })()
      if (ok) {
        void import('@/components/fx/particleTwin').then(({ createParticleTwin }) => {
          if (cancelled) return
          twin = createParticleTwin(canvas, {
            src: '/about/portrait.webp',
            reducedMotion,
            onReady: () => {
              if (cancelled) return
              setWebgl(true)
              if (seen) twin?.play()
            },
          })
        })
      }
    }

    return () => {
      cancelled = true
      io.disconnect()
      twin?.destroy()
    }
  }, [])

  return (
    <section
      ref={sectionRef}
      id="chapter-twin"
      aria-labelledby="twin-heading"
      data-live={live || undefined}
      className="twin relative isolate flex min-h-[100svh] flex-col justify-end overflow-hidden py-16 lg:py-0"
    >
      {/* The figure: right of centre on a desktop, taller than the screen,
          its shoulders running under the text; on a phone, above it. */}
      <div
        aria-hidden="true"
        className="twin-figure relative mx-auto aspect-[4/5] w-full max-w-[26rem] lg:absolute lg:-bottom-[6svh] lg:top-0 lg:left-[max(34%,calc(50%-14rem))] lg:mx-0 lg:aspect-auto lg:w-[calc(106svh*0.8)] lg:max-w-none"
      >
        {/* Fallback / first paint: the plain portrait, fading in. */}
        <picture className={cx('twin-photo absolute inset-0 transition-opacity duration-700', webgl && 'opacity-0')}>
          <source srcSet="/about/portrait.avif" type="image/avif" />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/about/portrait.webp" alt="" loading="lazy" decoding="async" className="size-full object-contain object-bottom" />
        </picture>
        <canvas ref={canvasRef} className="absolute inset-0 size-full" />
      </div>

      <div className="relative z-10 mx-auto w-full max-w-[var(--container-content)] px-[var(--spacing-gutter)] lg:pb-[12svh]">
        <div className="max-w-[40rem]">
          {children}
          <div className="twin-line mt-10 flex flex-wrap items-center gap-x-6 gap-y-4" style={{ '--d': '3000ms' } as React.CSSProperties}>
            {cta}
            <Link href="/lab" className="group inline-flex items-center gap-2 text-[0.9375rem] text-ink-2 transition-colors hover:text-ink">
              How language models work, in the Lab
              <span aria-hidden="true" className="transition-transform duration-[var(--duration-micro)] group-hover:translate-x-0.5">
                &rarr;
              </span>
            </Link>
          </div>
        </div>
      </div>
    </section>
  )
}
