'use client'

import Link from 'next/link'
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { Container, cx } from '@/components/primitives'
import { Tilt } from './Tilt'
import { Hero3D } from './Hero3D'
import type { CylinderSlide } from '@/components/three/cylinderStage'
import { useRouter } from 'next/navigation'

/* ==========================================================================
   HERO SHOWCASE — the headline and the work as one object

   "I build the [CRM] your business runs on."

   The framed word changes, and the stage shows the real project behind it.
   The previous hero had a sentence AND a picture; this has a sentence that
   is the caption of the picture. Every word in the frame is a project on
   the page, and the frame is what moves the stage.

   ── THREE DETAILS THAT ARE THE WHOLE POINT ────────────────────────────────

   1. The word is set in the serif italic (the site's one emphasis device),
      and its slot resizes to each word — measured, not guessed. Width is measured
      once the webfont has loaded, because measuring the fallback font
      produces a slot that is wrong by a few pixels on every word, which is
      the kind of wrong people feel without being able to name. This took
      over from the selection-box chip: one highlight treatment per word,
      never two.

   2. The tabs ARE the pause control. WCAG 2.2.2 requires that anything that
      moves on its own for more than five seconds can be paused. A separate
      pause button would be correct and ugly; here the tabs carry a progress
      line, hovering the TABS pauses it, and choosing a tab stops the cycle
      for good. The control is the content. Hovering the stage does not
      pause: the stage fills most of the first screen, so a resting pointer
      would otherwise stop the deck for nearly every desktop visitor.

   3. It never runs where it should not: not under reduced motion, not while
      the hero is off-screen. The cycle is driven by the CSS progress
      animation's own `animationend`, so pausing the animation pauses the
      cycle with it — there is no second timer to drift out of sync.
   ========================================================================== */

export type HeroItem = {
  /** The word in the frame: "CRM", "store". */
  word: string
  slug: string
  title: string
  /** "Shopify store · 2026" */
  meta: string
  href?: string
  /** Server-rendered screenshot or scope diagram. */
  visual: ReactNode
}

type Mode = 'idle' | 'auto' | 'stopped'

/* "platform, store, website, CRM" → "platforms, stores, websites and CRMs":
   the stable sentence the moving headline stands for, written as a person
   would say it. */
const plural = (word: string) => `${word}s`
const listOf = (words: string[]) =>
  words.length < 2 ? words.join('') : `${words.slice(0, -1).join(', ')} and ${words[words.length - 1]}`

const HOLD_MS = 5200

export function HeroShowcase({
  items,
  pill,
  actions,
  stageSlides,
}: {
  items: HeroItem[]
  pill: ReactNode
  actions: ReactNode
  /** The 3D cylinder's cards per item, in the same order. Absent = deck only. */
  stageSlides?: CylinderSlide[]
}) {
  const n = items.length
  const router = useRouter()
  const [active, setActive] = useState(0)
  /* `idle` on the server and on first paint: nothing animates until the
     client has checked the motion preference. Starting in `auto` would let
     the global reduced-motion rule shorten the progress animation to 0.01ms
     and spin the cycle before the preference could be read. */
  const [mode, setMode] = useState<Mode>('idle')
  const [hovering, setHovering] = useState(false)
  const [visible, setVisible] = useState(true)
  const [cycle, setCycle] = useState(0)
  /* True once the 3D stage has drawn its first frame; the image deck then
     steps back and the devices take the stage. */
  const [stage3d, setStage3d] = useState(false)
  /* The card that just left the front. It is dealt off the top of the deck
     (forward and down, fading) instead of jumping to the back, then settles
     into the back slot while invisible. */
  const [leaving, setLeaving] = useState<number | null>(null)
  const leaveTimer = useRef<number | undefined>(undefined)

  const sectionRef = useRef<HTMLElement>(null)
  const measureRefs = useRef<(HTMLSpanElement | null)[]>([])
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([])
  const [widths, setWidths] = useState<number[] | null>(null)

  /* ── Motion preference and visibility ─────────────────────────────────── */
  useEffect(() => {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    setMode(reduce ? 'stopped' : 'auto')

    const el = sectionRef.current
    if (!el || typeof IntersectionObserver === 'undefined') return
    const io = new IntersectionObserver(([entry]) => setVisible(Boolean(entry?.isIntersecting)), {
      threshold: 0.15,
    })
    io.observe(el)
    return () => io.disconnect()
  }, [])

  /* ── Measure every word, in the real font ─────────────────────────────── */
  const measure = useCallback(() => {
    const next = measureRefs.current.map((node) => node?.getBoundingClientRect().width ?? 0)
    if (next.every((w) => w > 0)) setWidths(next)
  }, [])

  useLayoutEffect(() => {
    measure()
    let cancelled = false
    document.fonts?.ready.then(() => {
      if (!cancelled) measure()
    })
    const ro = new ResizeObserver(measure)
    if (sectionRef.current) ro.observe(sectionRef.current)
    return () => {
      cancelled = true
      ro.disconnect()
    }
  }, [measure])

  /* ── Navigation ───────────────────────────────────────────────────────── */
  const markLeaving = useCallback((i: number) => {
    setLeaving(i)
    window.clearTimeout(leaveTimer.current)
    leaveTimer.current = window.setTimeout(() => setLeaving(null), 950)
  }, [])

  useEffect(() => () => window.clearTimeout(leaveTimer.current), [])

  const advance = useCallback(() => {
    markLeaving(active)
    setActive((active + 1) % n)
    setCycle((c) => c + 1)
  }, [active, n, markLeaving])

  function choose(i: number, focus = false) {
    if (i !== active) markLeaving(active)
    setActive(i)
    setMode('stopped')
    if (focus) tabRefs.current[i]?.focus()
  }

  function onTabKey(event: React.KeyboardEvent) {
    let next: number | null = null
    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') next = (active + 1) % n
    if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') next = (active - 1 + n) % n
    if (event.key === 'Home') next = 0
    if (event.key === 'End') next = n - 1
    if (next === null) return
    event.preventDefault()
    choose(next, true)
  }

  /* ── The spotlight follows the pointer across the whole hero ──────────── */
  function onPointerMove(event: React.PointerEvent<HTMLElement>) {
    const el = sectionRef.current
    if (!el) return
    const rect = el.getBoundingClientRect()
    el.style.setProperty('--px', `${event.clientX - rect.left}px`)
    el.style.setProperty('--py', `${event.clientY - rect.top}px`)
  }

  const running = mode === 'auto' && !hovering && visible
  const current = items[active]!

  return (
    <section
      ref={sectionRef}
      id="chapter-identity"
      onPointerMove={onPointerMove}
      className="hero-section relative isolate flex min-h-[100svh] flex-col overflow-hidden lg:h-[100svh] lg:min-h-[40rem]"
      /* The light and glass of the drum take the colour of the project in
         front (a registered property, so it fades between them). */
      style={stageSlides?.[active] ? ({ '--stage-accent': stageSlides[active]!.accent } as React.CSSProperties) : undefined}
    >
      {/* ── The scene ──────────────────────────────────────────────────────
          One centred stage, read top to bottom: the sentence, the drum, the
          projects. The drum stands on a dark, glossy floor and is reflected
          in it, so it has a place to be rather than floating. On the card in
          front, the cursor melts the artwork away to show the real live site
          underneath: the pitch on top, the proof beneath it, and the
          reflection shows the same. Nothing else is in the scene. */}

      <Container className="relative z-20 pt-28 text-center sm:pt-32">
        <div data-hero-fade style={{ '--hero-index': 0 } as React.CSSProperties} className="mb-5 flex justify-center">
          {pill}
        </div>

        {/* One stable sentence for assistive tech; the moving version is
            presentation only, so a screen reader is never read a headline
            that changes underneath it. */}
        <h1 className="sr-only">
          I build the {listOf(items.map((it) => plural(it.word)))} businesses run on.
        </h1>

        <p aria-hidden="true" className="hero-sentence mx-auto font-medium text-ink">
          <span data-hero-line className="block overflow-hidden pb-[0.08em] pt-[0.1em]" style={{ '--hero-index': 0 } as React.CSSProperties}>
            <span className="block">
              I build the{' '}
              <span className="hero-word relative inline-grid text-left align-baseline">
                {/* Every word in the same grid cell: the cell is as wide as
                    the longest, so the sentence never reflows as it changes. */}
                {items.map((it, i) => (
                  <span
                    key={it.word}
                    className={cx(
                      'col-start-1 row-start-1 overflow-hidden whitespace-nowrap pb-[0.08em]',
                    )}
                  >
                    {/* Letter by letter: each letter rises in after the one
                        before it, and falls away the same way. */}
                    <em className="serif-em">
                      {Array.from(it.word).map((ch, c) => (
                        <span
                          key={c}
                          className={cx(
                            'inline-block transition-[transform,opacity] duration-[650ms] ease-[var(--ease-cinematic)]',
                            i === active ? 'translate-y-0 opacity-100' : 'translate-y-[0.45em] opacity-0',
                          )}
                          style={{ transitionDelay: `${i === active ? 120 + c * 38 : c * 18}ms` }}
                        >
                          {ch}
                        </span>
                      ))}
                    </em>
                  </span>
                ))}
              </span>
            </span>
          </span>
          <span data-hero-line className="block overflow-hidden pb-[0.1em]" style={{ '--hero-index': 1 } as React.CSSProperties}>
            <span className="block">your business runs on.</span>
          </span>
        </p>
      </Container>

      {/* ── The stage ─────────────────────────────────────────────────────
          Full width. In flow on a phone; on a desktop it fills the middle of
          the screen, its top running up behind the sentence. */}
      <div
        data-hero-fade
        style={{ '--hero-index': 2 } as React.CSSProperties}
        className="hero-stage-wrap relative z-10 mt-2 lg:-mt-[7svh] lg:min-h-0 lg:flex-1"
      >
        <div aria-hidden="true" className="hero-stage-light pointer-events-none absolute inset-x-[22%] inset-y-[10%] rounded-full opacity-50 blur-3xl" />
        <div
          id="hero-stage"
          role="tabpanel"
          aria-labelledby={`hero-tab-${current.slug}`}
          className="relative aspect-[6/5] w-full [perspective:2200px] sm:aspect-[16/9] lg:absolute lg:inset-0 lg:aspect-auto"
        >
          {stageSlides ? (
            <Hero3D
              slides={stageSlides}
              active={active}
              onReady={() => setStage3d(true)}
              onSelect={(i) => choose(i)}
              onOpen={(i) => {
                const href = items[i]?.href
                if (href) router.push(href)
              }}
            />
          ) : null}

          {/* Touch only: on a mouse the drum demonstrates its reveal by
              itself, and the cursor's own label (LIVE / DRAG) does the rest. */}
          {stage3d ? (
            <p aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-1 z-10 text-center text-[0.8125rem] text-ink-3 [@media(hover:hover)]:hidden">
              <span className="serif-em text-[1.05em] text-ink-2">drag</span> to spin
            </p>
          ) : null}

          {/* The deck: the server-rendered poster for no-JS, no-WebGL and
              the first second, sized and placed like the drum's front card
              so the hand-over is a cross-fade, not a jump. */}
          <div
            className="absolute left-1/2 top-1/2 aspect-[16/10] w-[88%] -translate-x-1/2 -translate-y-1/2 transition-opacity duration-700 sm:w-[60%] lg:w-[min(40%,calc(58%*1.6))]"
            style={stage3d ? { opacity: 0, pointerEvents: 'none' } : undefined}
            aria-hidden={stage3d || undefined}
            inert={stage3d || undefined}
          >
            {items.map((it, i) => {
              const depth = (i - active + n) % n
              const front = depth === 0
              return (
                <div
                  key={it.slug}
                  data-depth={depth}
                  data-leaving={leaving === i && !front ? '' : undefined}
                  aria-hidden={!front}
                  inert={!front}
                  className="hero-card absolute inset-0"
                >
                  <Tilt className="h-full rounded-[var(--radius-lg)]">
                    <Link
                      href={it.href ?? '/#chapter-work'}
                      aria-label={`${it.title} — ${it.meta}. Read the case study`}
                      className="block h-full overflow-hidden rounded-[var(--radius-lg)] bg-canvas-2 shadow-[0_50px_140px_-40px_rgb(0_0_0/0.95)]"
                    >
                      {it.visual}
                    </Link>
                  </Tilt>
                </div>
              )
            })}
          </div>
        </div>
      </div>

      {/* ── The projects, and what to do next ────────────────────────────── */}
      <Container className="relative z-20 pb-8 pt-4 lg:pb-9">
        <div
          data-hero-fade
          style={{ '--hero-index': 3 } as React.CSSProperties}
          className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between"
        >
          <div
            role="tablist"
            aria-label="Featured projects"
            onKeyDown={onTabKey}
            onPointerEnter={() => setHovering(true)}
            onPointerLeave={() => setHovering(false)}
            className="grid grid-cols-2 gap-x-6 sm:grid-cols-4 lg:w-[34rem]"
          >
            {items.map((it, i) => {
              const selected = i === active
              return (
                <button
                  key={it.slug}
                  ref={(node) => {
                    tabRefs.current[i] = node
                  }}
                  type="button"
                  role="tab"
                  id={`hero-tab-${it.slug}`}
                  aria-selected={selected}
                  aria-controls="hero-stage"
                  tabIndex={selected ? 0 : -1}
                  onClick={() => choose(i)}
                  className="group relative py-3 text-left"
                >
                  <span className={cx('block text-[0.75rem] capitalize transition-colors duration-300', selected ? 'text-ink-2' : 'text-ink-3')}>
                    {it.word}
                  </span>
                  <span
                    className={cx(
                      'mt-0.5 block truncate text-[0.9375rem] font-medium transition-colors duration-300',
                      selected ? 'text-ink' : 'text-ink-3 group-hover:text-ink-2',
                    )}
                  >
                    {it.title}
                  </span>
                  <span aria-hidden="true" className="absolute inset-x-0 bottom-0 h-px overflow-hidden bg-hairline-strong">
                    {selected ? (
                      mode === 'auto' ? (
                        <span
                          key={cycle}
                          onAnimationEnd={advance}
                          className="hero-progress block h-full bg-ink"
                          style={
                            {
                              '--hold': `${HOLD_MS}ms`,
                              animationPlayState: running ? 'running' : 'paused',
                            } as React.CSSProperties
                          }
                        />
                      ) : (
                        <span className="block h-full bg-ink" />
                      )
                    ) : null}
                  </span>
                </button>
              )
            })}
          </div>

          <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
            <Link
              href={current.href ?? '/#chapter-work'}
              className="group inline-flex items-center gap-2 text-[0.9375rem] text-ink-2 transition-colors hover:text-ink"
            >
              {current.title} case study
              <span aria-hidden="true" className="transition-transform duration-[var(--duration-micro)] group-hover:translate-x-0.5">
                &rarr;
              </span>
            </Link>
            {actions}
          </div>
        </div>

      </Container>
    </section>
  )
}
