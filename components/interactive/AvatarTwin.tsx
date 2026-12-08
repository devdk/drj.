'use client'

import { useEffect, useRef, useState, type ReactNode } from 'react'
import { cx } from '@/components/primitives'
import type { ParticleTwin } from '@/components/fx/particleTwin'

/* ==========================================================================
   AVATAR TWIN — the second screen: who builds it, and what is on offer

   A dark band. As it scrolls into view a swarm of light, scattered across
   its whole width, gathers into a digital double of Dheeraj, sampled from
   his real headshot (components/fx/particleTwin.ts): the face first, then
   the shoulders. When the likeness has formed, the real photo settles in
   faintly underneath it, so the end state is clearly him.

   The figure is centred and the words are written beneath his face, one
   letter after another, across his shoulders, with the line under them
   and the way in last.

   The figure is decoration (the photo is on About and in the structured
   data); the text carries everything. Without WebGL or on data-saver the
   plain portrait fades in instead. Under reduced motion nothing waits.
   ========================================================================== */

export type Segment = { text: string; em?: boolean }

/** A line of the heading, written letter by letter. Words never break. */
function Written({ line, start }: { line: Segment[]; start: number }) {
  let n = 0
  return (
    <span className="block">
      {line.map((seg, s) => {
        const words = seg.text.split(/(\s+)/)
        const body = words.map((w, wi) => {
          if (/^\s+$/.test(w)) {
            n += 1
            return <span key={wi}> </span>
          }
          return (
            <span key={wi} className="inline-block whitespace-nowrap">
              {Array.from(w).map((ch, ci) => {
                const i = n++
                return (
                  <span key={ci} className="twin-char" style={{ '--c': `${start + i * 34}ms` } as React.CSSProperties}>
                    {ch}
                  </span>
                )
              })}
            </span>
          )
        })
        return seg.em ? (
          <em key={s} className="serif-em">
            {body}
          </em>
        ) : (
          <span key={s}>{body}</span>
        )
      })}
    </span>
  )
}

const plain = (line: Segment[]) => line.map((s) => s.text).join('')

export function AvatarTwin({
  lines,
  body,
  cta,
}: {
  lines: Segment[][]
  body: ReactNode
  cta: ReactNode
}) {
  const sectionRef = useRef<HTMLElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [live, setLive] = useState(false)
  const [webgl, setWebgl] = useState(false)
  const [formed, setFormed] = useState(false)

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
        if (on && entry!.intersectionRatio >= 0.4 && !seen) {
          seen = true
          setLive(true)
          twin?.play()
        }
      },
      { threshold: [0, 0.4] },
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
            host: section,
            onReady: () => {
              if (cancelled) return
              setWebgl(true)
              if (seen) twin?.play()
            },
            onFormed: () => {
              if (!cancelled) setFormed(true)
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

  /* Each line starts writing as the face is gathering; the next follows on. */
  const starts = lines.reduce<number[]>((acc, line, i) => {
    acc.push(i === 0 ? 3000 : acc[i - 1]! + plain(lines[i - 1]!).length * 34 + 250)
    return acc
  }, [])
  const lastLine = lines[lines.length - 1]!
  const written = starts[starts.length - 1]! + plain(lastLine).length * 34

  return (
    <section
      ref={sectionRef}
      id="chapter-twin"
      aria-labelledby="twin-heading"
      data-live={live || undefined}
      data-formed={formed || undefined}
      className="twin relative isolate overflow-x-clip pb-12 pt-6 sm:pb-14"
    >
      {/* The figure, centred. Its box sets the layout; the canvas inside runs
          the full width of the section, so the swarm has room to start in. */}
      <div aria-hidden="true" className="twin-figure relative mx-auto">
        <picture
          className={cx(
            'twin-photo absolute inset-0 transition-opacity duration-[2400ms] ease-[var(--ease-cinematic)]',
            webgl && !formed && 'opacity-0',
            webgl && formed && 'opacity-35',
          )}
        >
          <source srcSet="/about/portrait.avif" type="image/avif" />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/about/portrait.webp" alt="" loading="lazy" decoding="async" className="size-full object-cover" />
        </picture>
        <canvas ref={canvasRef} className="absolute inset-y-0 left-1/2 h-full w-screen -translate-x-1/2" />
      </div>

      {/* The words, written beneath his face across the shoulders. */}
      <div className="twin-copy relative z-10 mx-auto max-w-[44rem] px-[var(--spacing-gutter)] text-center">
        <h2 id="twin-heading" className="twin-heading font-medium text-ink">
          <span className="sr-only">{lines.map(plain).join(' ')}</span>
          <span aria-hidden="true">
            {lines.map((line, i) => (
              <Written key={i} line={line} start={starts[i]!} />
            ))}
          </span>
        </h2>
        <div className="twin-line mx-auto mt-5 max-w-[32rem]" style={{ '--d': `${written + 300}ms` } as React.CSSProperties}>
          {body}
        </div>
        <div className="twin-line mt-8 flex justify-center" style={{ '--d': `${written + 800}ms` } as React.CSSProperties}>
          {cta}
        </div>
      </div>
    </section>
  )
}
