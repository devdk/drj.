import type { Metadata } from 'next'
import { pageMetadata, webPage, breadcrumbs, PERSON_ID } from '@/lib/seo'
import { JsonLd } from '@/components/seo/JsonLd'
import { PAGE_SEO } from '@/content/seo'
import { site } from '@/lib/site.config'
import { ParticleName } from '@/components/interactive/ParticleName'
import { LiquidReveal } from '@/components/interactive/LiquidReveal'
import { isPlaceholder } from '@/lib/schema'
import {
  ButtonLink,
  Container,
  Meta,
  Section,
  Surface,
  cx,
} from '@/components/primitives'

export const metadata: Metadata = pageMetadata({ ...PAGE_SEO.about, path: '/about', type: 'profile' })

/* ==========================================================================
   ABOUT  (spec §30)

   The brief was specific about what to avoid: "I'm a passionate developer".
   So this is a story in four beats plus a timeline, and every beat is a
   concrete claim rather than a disposition.

   Placeholders render muted rather than hidden — an empty section would be
   invisible in review, whereas a visibly unfilled one gets written.
   ========================================================================== */

export default function AboutPage() {
  return (
    <>
      <JsonLd graph={[webPage('ProfilePage', '/about', PAGE_SEO.about, { mainEntity: { '@id': PERSON_ID } }), breadcrumbs([{ name: 'Home', path: '/' }, { name: 'About', path: '/about' }])]} />
      {/* The opening is a screen. The whole section is the surface of the
          liquid reveal: the portrait sits under all of it, and the pointer
          clears it wherever it goes. The type is laid over it like a poster,
          the name across the middle and the rest in the corners, so nothing
          is boxed and nothing sits beside the photo in a column. */}
      <section
        aria-labelledby="about-name"
        className="about-screen relative isolate flex min-h-[100svh] flex-col overflow-hidden pb-10 pt-28 sm:pb-14 sm:pt-32"
      >
        <LiquidReveal
          webp="/about/portrait-wide.webp"
          avif="/about/portrait-wide.avif"
          alt="Dheeraj Kumar, in glasses and a dark printed sweatshirt"
          className="-z-10"
        />
        {/* Fades the screen into the page below, so the section has no edge. */}
        <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 -z-10 h-48 bg-gradient-to-b from-transparent to-canvas" />

        <Container className="flex items-start justify-between gap-6">
          <Meta>About</Meta>
          <p className="hidden max-w-[16rem] text-right text-[0.8125rem] leading-relaxed text-ink-3 [@media(hover:hover)]:block">
            The screen clears wherever you <em className="serif-em text-ink-2">move</em>.
          </p>
        </Container>

        <Container className="my-auto py-10">
          <div id="about-name">
            <ParticleName text="DHEERAJ" heading="Dheeraj Kumar, full stack developer in Gurugram" size="poster" />
          </div>
        </Container>

        <Container className="flex flex-wrap items-end justify-between gap-x-12 gap-y-8">
          <p className="text-body-lg max-w-md text-ink">{site.about.intro}</p>
          <div className="flex flex-wrap gap-3">
            <ButtonLink href="/work">See the work</ButtonLink>
            <ButtonLink href="/#cv" variant="ghost">
              CV and experience
            </ButtonLink>
          </div>
        </Container>
      </section>

      <Section band aria-labelledby="story-heading">
        <Container>
          <h2 id="story-heading" className="sr-only">
            Background
          </h2>
          <div data-reveal-group className="border-b border-hairline-strong">
            {site.about.sections.map((section) => (
              <div
                key={section.heading}
                data-reveal
                className="grid gap-x-12 gap-y-4 border-t border-hairline-strong py-10 sm:py-12 md:grid-cols-[minmax(0,0.8fr)_minmax(0,1.5fr)]"
              >
                <h3 className="serif-em text-[clamp(1.875rem,1.4rem+1.6vw,2.75rem)] leading-[1.05] text-ink">
                  {section.heading}
                </h3>
                <p
                  className={cx(
                    'max-w-2xl text-[1.0625rem] leading-relaxed',
                    isPlaceholder(section.body) ? 'text-ink-3' : 'text-ink-2',
                  )}
                >
                  {section.body}
                </p>
              </div>
            ))}
          </div>
        </Container>
      </Section>

      <Section aria-labelledby="timeline-heading">
        <Container>
          <h2 id="timeline-heading" className="text-h2 mb-12 font-medium text-ink">
            Timeline
          </h2>

          <ol data-reveal-group className="relative">
            {/* The rail. Decorative, so it is hidden from assistive tech —
                the ordered list already conveys sequence. */}
            <span
              aria-hidden="true"
              className="absolute bottom-2 left-[5.5rem] top-2 hidden w-px bg-hairline sm:block"
            />

            {site.about.timeline.map((entry, i) => (
              <li
                key={`${entry.year}-${i}`}
                data-reveal
                className="relative flex flex-col gap-2 py-5 sm:flex-row sm:gap-10"
              >
                <Meta className="sm:w-20 sm:shrink-0 sm:text-right">{entry.year}</Meta>
                <span
                  aria-hidden="true"
                  className="absolute left-[5.5rem] top-[1.9rem] hidden size-2 -translate-x-1/2 rounded-full bg-accent sm:block"
                />
                <p
                  className={cx(
                    'text-[1rem] sm:pl-10',
                    isPlaceholder(entry.event) ? 'text-ink-3' : 'text-ink-2',
                  )}
                >
                  {entry.event}
                </p>
              </li>
            ))}
          </ol>
        </Container>
      </Section>
    </>
  )
}
