import { site } from '@/lib/site.config'
import { Container, Section, cx } from '@/components/primitives'

/* ==========================================================================
   WHAT I BUILD

   Four cards. Three of them show the real work behind the claim: a strip of
   the actual sites and screens, desktop and phone, panning slowly across the
   card (built from the raw captures by scripts/build-capabilities.mjs, one
   image per card). They replaced drawn "skeleton" interfaces, grey bars
   standing in for a website, which said less than the screenshots the site
   already had and looked like every generated landing page.

   Automation has no interface to photograph, so its card draws the two real
   pipelines instead, step by step, in the words the case studies use.
   ========================================================================== */

/* --- The filmstrip -------------------------------------------------------- */

const STRIPS: Record<string, { key: string; label: string }> = {
  Websites: { key: 'websites', label: 'Allure Dental, Swann Bookkeeping, Mariforce and Mirasphere Digital websites on desktop and phone' },
  'Online stores': { key: 'stores', label: 'Zyvren, Chefs and Homes and Women Wellness First Shopify stores on desktop and phone' },
  'Web applications': { key: 'apps', label: 'SATCHEL and Virtuoso on desktop and phone' },
}

function Filmstrip({ strip }: { strip: { key: string; label: string } }) {
  /* The strip is drawn twice, end to end, and the pair slides left by one
     strip's width, so the loop has no seam. Paused under reduced motion
     (theme.css) and on hover, so a visitor can actually look at a screen. */
  const img = (hidden: boolean) => (
    <picture className="block h-full shrink-0">
      <source srcSet={`/shots/cap-${strip.key}.avif`} type="image/avif" />
      <img
        src={`/shots/cap-${strip.key}.webp`}
        alt={hidden ? '' : strip.label}
        aria-hidden={hidden || undefined}
        height={208}
        loading="lazy"
        decoding="async"
        className="block h-full w-auto max-w-none pr-3"
      />
    </picture>
  )
  return (
    <div data-scroll-tilt className="relative h-52 overflow-hidden border-b border-hairline bg-canvas py-5">
      <div className="cap-strip flex h-full w-max">
        {img(false)}
        {img(true)}
      </div>
      {/* Edges fade into the card so the strip enters and leaves softly. */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-y-0 left-0 w-10 bg-gradient-to-r from-canvas to-transparent" />
      <div aria-hidden="true" className="pointer-events-none absolute inset-y-0 right-0 w-10 bg-gradient-to-l from-canvas to-transparent" />
    </div>
  )
}

/* --- Automation: the two real pipelines ---------------------------------- */

const PIPELINES = [
  ['Companies House', 'Accounts due', 'Verified', 'Leads'],
  ['Meta Ad Library', 'Live competitor ads', 'Hooks, offers, gaps'],
]

function AutomationArt() {
  return (
    <div aria-hidden="true" className="flex h-52 flex-col justify-center gap-5 border-b border-hairline bg-canvas px-6 sm:px-7">
      {PIPELINES.map((steps, row) => (
        <ol key={row} className="flex flex-wrap items-center gap-x-2 gap-y-2 text-[0.8125rem]">
          {steps.map((step, i) => {
            const last = i === steps.length - 1
            return (
              <li key={step} className="flex items-center gap-2">
                <span
                  className={cx(
                    'rounded-full border px-3 py-1.5 leading-none transition-colors duration-500',
                    last
                      ? 'border-accent text-ink group-hover:bg-accent group-hover:text-accent-ink'
                      : 'border-hairline-strong text-ink-2',
                  )}
                  style={{ transitionDelay: last ? `${row * 120}ms` : undefined }}
                >
                  {step}
                </span>
                {last ? null : (
                  <svg viewBox="0 0 16 16" className="size-3.5 text-ink-3" fill="none" stroke="currentColor" strokeWidth="1.5">
                    <path d="M3 8h10M9 4l4 4-4 4" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                )}
              </li>
            )
          })}
        </ol>
      ))}
    </div>
  )
}

export function Capabilities() {
  return (
    <Section id="chapter-craft" aria-labelledby="capabilities-heading">
      <Container>
        <div className="mb-12 flex flex-wrap items-end justify-between gap-6 md:mb-16">
          <h2 id="capabilities-heading" className="text-h2 max-w-2xl font-medium text-ink">
            What I build
          </h2>
          <p className="max-w-sm text-[0.9375rem] leading-relaxed text-ink-2">
            Four kinds of work, and SEO on top of any of them. If yours is none of these, it
            is probably still worth a conversation.
          </p>
        </div>

        <div data-reveal-group className="grid gap-4 md:grid-cols-2">
          {site.capabilities.map((capability) => {
            const strip = STRIPS[capability.title]
            return (
              <article
                key={capability.title}
                data-reveal
                className="surface-2 group overflow-hidden rounded-[var(--radius-lg)] transition-[border-color] duration-300 ease-[var(--ease-ui)] hover:border-hairline-strong"
              >
                {strip ? <Filmstrip strip={strip} /> : <AutomationArt />}
                <div className="p-6 sm:p-7">
                  <h3 className="text-[1.375rem] font-medium tracking-[-0.01em] text-ink">
                    {capability.title}
                  </h3>
                  <p className="mt-2.5 max-w-md text-[0.9375rem] leading-relaxed text-ink-2">
                    {capability.description}
                  </p>
                  <p className="mt-5 text-[0.8125rem] text-ink-3">{capability.proof}</p>
                </div>
              </article>
            )
          })}
        </div>

        {/* ── Add-ons ─────────────────────────────────────────────────
            Sold on top of a build rather than as one, so it sits under the
            four kinds of work instead of beside them. */}
        {site.addons.map((addon) => (
          <article
            key={addon.title}
            data-reveal
            className="mt-4 grid gap-8 overflow-hidden rounded-[var(--radius-lg)] border border-hairline-strong p-6 sm:p-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,0.9fr)] lg:items-center lg:gap-12"
          >
            <div>
              <p className="text-[0.875rem] text-accent">{addon.label}</p>
              <h3 className="mt-2 text-[1.625rem] font-medium leading-tight tracking-[-0.015em] text-ink">
                {addon.title}
              </h3>
              <p className="mt-4 max-w-md text-[0.9375rem] leading-relaxed text-ink-2">
                {addon.description}
              </p>
              <p className="mt-5 text-[0.8125rem] text-ink-3">{addon.proof}</p>
            </div>

            <ul className="space-y-3">
              {addon.includes.map((item) => (
                <li key={item} className="flex items-start gap-3 text-[0.9375rem] leading-snug text-ink">
                  <svg viewBox="0 0 16 16" fill="none" aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-accent-bright">
                    <path d="M3 8.5 6.5 12 13 4.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                  {item}
                </li>
              ))}
            </ul>

          </article>
        ))}
      </Container>
    </Section>
  )
}
