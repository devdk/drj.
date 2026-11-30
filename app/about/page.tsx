import type { Metadata } from 'next'
import { pageMetadata, webPage, breadcrumbs, PERSON_ID } from '@/lib/seo'
import { JsonLd } from '@/components/seo/JsonLd'
import { PAGE_SEO } from '@/content/seo'
import { site } from '@/lib/site.config'
import { ParticleName } from '@/components/interactive/ParticleName'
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
      <Section className="pt-32 sm:pt-40">
        <Container>
          <Meta className="mb-6 block">About</Meta>

          {/* The particle name lives here, not on the home page.

              It was the hero for a while, and it was well built — but a hero's
              job is to say what someone does and how wide their range goes,
              and a name does neither. On a page that is explicitly about the
              person, the name IS the subject, so the effect finally sits
              where its content matches its prominence.

              A real <h1> is inside it; the canvas is aria-hidden decoration. */}
          <ParticleName text="DHEERAJ" heading="Dheeraj Kumar, full stack developer in Gurugram" />

          <p className="text-body-lg mt-6 max-w-2xl text-ink-2">{site.about.intro}</p>

          <div className="mt-10 flex flex-wrap gap-3">
            <ButtonLink href="/work">See the work</ButtonLink>
            <ButtonLink href="/#cv" variant="ghost">
              CV and experience
            </ButtonLink>
          </div>
        </Container>
      </Section>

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
