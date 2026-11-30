'use client'

import Link from 'next/link'
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { cx } from '@/components/primitives'

/* ==========================================================================
   WORK INDEX — every project as one line of type

   The opening of /work. Twelve project names set large and run together like
   a printed index, each a link to its page. On a desktop, hovering a name
   dims the rest and brings up that project's real screenshot beside the
   pointer; on touch it is simply a list of links, which is all it needs to
   be. The preview is decoration (aria-hidden): the name is the link and
   carries the meaning on its own.

   Images are not requested until the pointer first enters the list, so the
   index costs nothing for a visitor who scrolls straight past it.
   ========================================================================== */

export type IndexItem = {
  slug: string
  name: string
  kind: string
  year: number
  href: string
  /** A real screenshot exists at /shots/<slug>-card.webp. */
  image: boolean
  /** The pipeline, for software with no interface to show. */
  steps?: string[]
}

export function WorkIndex({ items }: { items: IndexItem[] }) {
  const [hovered, setHovered] = useState<string | null>(null)
  const [armed, setArmed] = useState(false)
  const [enabled, setEnabled] = useState(false)
  const previewRef = useRef<HTMLDivElement>(null)
  const target = useRef({ x: 0, y: 0 })
  const pos = useRef({ x: 0, y: 0 })

  useEffect(() => {
    const fine = window.matchMedia('(hover: hover) and (pointer: fine)').matches
    setEnabled(fine)
    if (!fine) return
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    let raf = 0
    const tick = () => {
      /* Eased follow: the card trails the pointer slightly, so it feels held
         rather than glued. Instant under reduced motion. */
      const k = reduce ? 1 : 0.16
      pos.current.x += (target.current.x - pos.current.x) * k
      pos.current.y += (target.current.y - pos.current.y) * k
      const el = previewRef.current
      if (el) el.style.transform = `translate3d(${pos.current.x}px, ${pos.current.y}px, 0)`
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [])

  function onMove(event: React.PointerEvent) {
    /* Above and to the right of the pointer, so it never covers the name
       being pointed at; below it when there is no room above. */
    const w = 360
    const h = 225
    const x = Math.min(event.clientX + 24, window.innerWidth - w - 16)
    const above = event.clientY - h - 40
    const y = above >= 16 ? above : event.clientY + 48
    target.current = { x, y }
    if (!hovered) pos.current = { x, y }
  }

  return (
    <div
      onPointerEnter={() => setArmed(true)}
      onPointerMove={enabled ? onMove : undefined}
      onPointerLeave={() => setHovered(null)}
    >
      <ul
        data-hovering={hovered ? '' : undefined}
        className="work-index text-[clamp(2rem,1.1rem+3.4vw,4.25rem)] font-medium leading-[1.12] tracking-[-0.035em] text-ink"
      >
        {items.map((item, i) => (
          <li key={item.slug} className="inline">
            <Link
              href={item.href}
              data-active={hovered === item.slug ? '' : undefined}
              onPointerEnter={() => setHovered(item.slug)}
              onFocus={() => setHovered(item.slug)}
              onBlur={() => setHovered(null)}
              className="work-index-link rounded-sm transition-opacity duration-300 ease-[var(--ease-ui)] focus-visible:outline-offset-4"
            >
              {item.name}
              <sup className="ml-1.5 whitespace-nowrap align-super text-[0.8125rem] font-normal tracking-normal text-ink-3">
                {item.kind}, {item.year}
              </sup>
            </Link>
            {i < items.length - 1 ? (
              <span aria-hidden="true" className="serif-em mx-[0.35em] text-ink-3">
                /
              </span>
            ) : null}
          </li>
        ))}
      </ul>

      {/* Portalled to <body>: the hero's entrance animation leaves a transform
          on an ancestor, which would turn `position: fixed` into "fixed to
          that ancestor" and put the card in the wrong place. */}
      {enabled && armed ? createPortal(
        <div
          ref={previewRef}
          aria-hidden="true"
          className="pointer-events-none fixed left-0 top-0 z-[400] w-[360px]"
        >
          {items.map((item) => (
            <div
              key={item.slug}
              className={cx(
                'absolute inset-x-0 top-0 aspect-[16/10] overflow-hidden rounded-[var(--radius-md)] border border-hairline-strong bg-canvas shadow-[0_40px_90px_-30px_rgb(0_0_0/0.9)] transition-[opacity,transform] duration-300 ease-[var(--ease-ui)]',
                hovered === item.slug ? 'scale-100 opacity-100' : 'scale-95 opacity-0',
              )}
            >
              {item.image ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={`/shots/${item.slug}-card.webp`} alt="" className="size-full object-cover" decoding="async" />
              ) : item.steps ? (
                <ol className="flex h-full flex-wrap content-center items-center gap-2 p-6 text-[0.8125rem]">
                  {item.steps.map((step, s) => (
                    <li
                      key={step}
                      className={cx(
                        'rounded-full border px-3 py-1.5 leading-none',
                        s === item.steps!.length - 1 ? 'border-accent bg-accent text-accent-ink' : 'border-hairline-strong text-ink-2',
                      )}
                    >
                      {step}
                    </li>
                  ))}
                </ol>
              ) : null}
            </div>
          ))}
        </div>,
        document.body,
      ) : null}
    </div>
  )
}
