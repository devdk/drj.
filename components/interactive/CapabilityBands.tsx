'use client'

import { useEffect, useId, useRef, useState } from 'react'
import { cx } from '@/components/primitives'

/* ==========================================================================
   CAPABILITY BANDS — "What I build", as an index, not a grid of cards

   Each kind of work is one full-width ruled row with its name set huge. The
   row in play (pointed at, focused, or tapped) does two things:

     1. Its name turns to the serif italic and fills with the real screens of
        that work, scrolling through the letters (background-clip: text).
     2. It opens, showing what you get, who it was built for, and a wide strip
        of those screens running off the edge of the page.

   Automation has no screens to show, so its row draws its two real
   pipelines instead, lighting one step after another. The SEO add-on closes
   the list as a fifth, quieter row.

   One row is always open (the first, to start). Rows are disclosure buttons
   (aria-expanded + a labelled region); the motion stops under reduced
   motion and the screens simply sit still.
   ========================================================================== */

export type Band = {
  title: string
  description: string
  proof: string
  tech: string[]
  /** Filmstrip key: /shots/cap-<key>.webp|avif. None for automation. */
  strip?: string
  stripLabel?: string
  /** Real pipelines, for work with no interface. */
  pipelines?: string[][]
  /** A smaller, trailing row (the add-on). */
  addon?: { label: string; includes: string[] }
}

export function CapabilityBands({ bands }: { bands: Band[] }) {
  const [open, setOpen] = useState(0)
  const hoverTimer = useRef<number | undefined>(undefined)
  const [fine, setFine] = useState(false)
  const base = useId()

  useEffect(() => {
    setFine(window.matchMedia('(hover: hover) and (pointer: fine)').matches)
    return () => window.clearTimeout(hoverTimer.current)
  }, [])

  /* On a mouse, pointing at a row opens it after a short pause, so sweeping
     the pointer across the list does not flick every row open in turn. */
  function intend(i: number) {
    if (!fine) return
    window.clearTimeout(hoverTimer.current)
    hoverTimer.current = window.setTimeout(() => setOpen(i), 140)
  }

  return (
    <div className="cap-bands border-b border-hairline-strong" onPointerLeave={() => window.clearTimeout(hoverTimer.current)}>
      {bands.map((band, i) => {
        const isOpen = open === i
        const buttonId = `${base}-b${i}`
        const panelId = `${base}-p${i}`
        return (
          <div
            key={band.title}
            data-open={isOpen || undefined}
            data-reveal
            className="cap-band relative border-t border-hairline-strong"
            onPointerEnter={() => intend(i)}
          >
            <h3>
              <button
                type="button"
                id={buttonId}
                aria-expanded={isOpen}
                aria-controls={panelId}
                onClick={() => setOpen(i)}
                className="group flex w-full items-baseline justify-between gap-6 py-5 text-left sm:py-6"
              >
                <span
                  className={cx(
                    'cap-title block min-w-0 font-medium leading-[0.95] tracking-[-0.045em]',
                    band.addon ? 'cap-title-sm' : '',
                    isOpen ? 'serif-em is-open' : 'text-ink-2 group-hover:text-ink',
                  )}
                  style={band.strip ? ({ '--strip': `url(/shots/cap-${band.strip}.webp)` } as React.CSSProperties) : undefined}
                >
                  {band.addon ? (
                    <span className="mr-[0.25em] font-sans not-italic text-accent" aria-hidden="true">
                      +
                    </span>
                  ) : null}
                  {band.title}
                </span>
                <span className="hidden shrink-0 text-right text-[0.8125rem] text-ink-3 md:block">
                  {band.addon ? band.addon.label : band.tech.join(' · ')}
                </span>
              </button>
            </h3>

            <div
              id={panelId}
              role="region"
              aria-labelledby={buttonId}
              inert={!isOpen}
              className="cap-panel grid"
            >
              <div className="min-h-0 [overflow-x:visible] [overflow-y:clip]">
                <div className="grid gap-x-12 gap-y-8 pb-10 lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)] lg:pb-12">
                  <div>
                    <p className="text-[1.0625rem] leading-relaxed text-ink">{band.description}</p>
                    <p className="mt-6 text-[0.8125rem] text-ink-3">Built for</p>
                    <p className="mt-1 text-[0.9375rem] text-ink-2">{band.proof}</p>
                  </div>

                  {band.strip ? (
                    <div className="cap-strip-wrap relative h-[clamp(12rem,20vw,19rem)] overflow-hidden">
                      <div className="cap-strip flex h-full w-max">
                        {[0, 1].map((copy) => (
                          <picture key={copy} className="block h-full shrink-0">
                            <source srcSet={`/shots/cap-${band.strip}.avif`} type="image/avif" />
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={`/shots/cap-${band.strip}.webp`}
                              alt={copy === 0 ? band.stripLabel ?? '' : ''}
                              aria-hidden={copy === 1 || undefined}
                              loading="lazy"
                              decoding="async"
                              className="block h-full w-auto max-w-none pr-4"
                            />
                          </picture>
                        ))}
                      </div>
                      <div aria-hidden="true" className="pointer-events-none absolute inset-y-0 left-0 w-16 bg-gradient-to-r from-canvas to-transparent" />
                    </div>
                  ) : band.pipelines ? (
                    <div aria-hidden="true" className="flex flex-col justify-center gap-6">
                      {band.pipelines.map((steps, row) => (
                        <ol key={row} className="cap-pipe flex flex-wrap items-center gap-x-2.5 gap-y-3" style={{ '--row': row } as React.CSSProperties}>
                          {steps.map((step, s) => (
                            <li key={step} className="flex items-center gap-2.5" style={{ '--s': s, '--n': steps.length } as React.CSSProperties}>
                              <span className="cap-step whitespace-nowrap rounded-full border border-hairline-strong px-3.5 py-2 text-[clamp(0.875rem,0.78rem+0.3vw,1rem)] leading-none text-ink-2">
                                {step}
                              </span>
                              {s < steps.length - 1 ? (
                                <svg viewBox="0 0 24 12" className="cap-arrow h-3 w-6 text-ink-3" fill="none" stroke="currentColor" strokeWidth="1.4">
                                  <path d="M1 6h20M16 1l5 5-5 5" strokeLinecap="round" strokeLinejoin="round" />
                                </svg>
                              ) : null}
                            </li>
                          ))}
                        </ol>
                      ))}
                    </div>
                  ) : band.addon ? (
                    <ul className="grid gap-x-10 gap-y-3 self-center sm:grid-cols-2">
                      {band.addon.includes.map((item) => (
                        <li key={item} className="flex items-baseline gap-3 border-t border-hairline pt-3 text-[0.9375rem] text-ink">
                          <span aria-hidden="true" className="text-accent">+</span>
                          {item}
                        </li>
                      ))}
                    </ul>
                  ) : null}
                </div>
              </div>
            </div>
          </div>
        )
      })}
    </div>
  )
}
