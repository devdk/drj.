import type { Metadata } from 'next'
import Link from 'next/link'
import { Container, Meta, Section, Surface } from '@/components/primitives'
import { RETRIEVAL_STATS, CONFIDENCE_FLOOR } from '@/lib/retrieval'
import { GRAPH_STATS } from '@/lib/graph'
import { decisions, incidents } from '@/lib/content'
import { PageHero } from '@/components/sections/PageHero'

/* ==========================================================================
   /dev — the engineering door

   ── WHY A ROUTE AND NOT A TOGGLE ──────────────────────────────────────────

   The brief was "a small dev mode button". The obvious reading is a switch
   that re-skins or reorders the site, and that is the one thing it must not
   be: a toggle held in client state produces a URL that does not reproduce
   what the visitor saw. Share it and the recipient gets a different page.
   Cache it and the wrong version is served. Crawl it and only one of the two
   exists. We rejected exactly this for the audience router months ago and the
   reasoning has not changed.

   A route costs nothing, is linkable, and a person who wants the machinery
   can send it to a colleague.

   ── WHY NOTHING WAS DELETED TO BUILD THIS ─────────────────────────────────

   The landing page is now aimed at people hiring a developer, and /thinking
   and /about answer questions none of them ask. They left the navigation —
   they did not leave the site. Those pages are what the Ask section quotes
   and what a third of the knowledge graph's nodes point at, so deleting them
   would have made the answerer measurably worse at its job on a page where
   the answerer is still doing that job.

   Hiding something from a buyer and removing it from an engineer are
   different operations, and the site only needed the first.
   ========================================================================== */

export const metadata: Metadata = {
  title: 'Dev',
  description:
    'The engineering behind this site: the retrieval engine, the knowledge graph, the decision log and the failure archive.',
  /* Not a page to rank. It exists for people who go looking. */
  robots: { index: false, follow: true },
  alternates: { canonical: '/dev' },
}

type Door = {
  href: string
  label: string
  blurb: string
  /** One measured fact, so the card says something true rather than teasing. */
  stat: string
}

const DOORS: Door[] = [
  {
    href: '/thinking',
    label: 'Decisions and failures',
    blurb:
      'Every technical decision on this site with the alternatives it beat and what it cost, and the incidents written as reports — symptom, impact, cause, the investigation including the steps that went nowhere.',
    stat: `${decisions.length} decisions · ${incidents.length} incidents`,
  },
  {
    href: '/lab',
    label: 'The instruments',
    blurb:
      'A byte-pair tokeniser trained on this site’s own prose, the corpus projected to two dimensions by power iteration, and sampling you can steer. Built to be read, not to impress.',
    stat: 'Three instruments, no dependencies',
  },
  {
    href: '/work?view=map',
    label: 'The knowledge graph',
    blurb:
      'Projects, clients, employers, technologies, decisions and incidents as one graph, solved at build time from validated content so it cannot go stale. Edges are typed declared or computed — there is deliberately no value for inferred.',
    stat: `${GRAPH_STATS.nodes} nodes · ${GRAPH_STATS.edges} edges`,
  },
  {
    href: '/about',
    label: 'Background',
    blurb:
      'The timeline, the longer version of how the work got here, and the parts of it that are not a project page.',
    stat: 'Written in the first person',
  },
]

export default function DevPage() {
  return (
    <>
      <PageHero
        eyebrow="Dev"
        headingId="dev-heading"
        before="How this site"
        highlight="works"
        width="md"
        lead="The front of this site is written for people hiring a developer. This is everything underneath it, which is written for people who want to check."
        flush
      />
      <Section className="pt-14 sm:pt-16">
        <Container>
          <div className="grid gap-4 md:grid-cols-2">
            {DOORS.map((door) => (
              <Surface key={door.href} level={2} className="flex flex-col p-6">
                <Meta className="mb-4 block">{door.stat}</Meta>
                <h2 className="text-[1.25rem] font-medium text-ink">
                  <Link
                    href={door.href}
                    className="underline decoration-hairline-strong underline-offset-4 transition-colors duration-[var(--duration-micro)] hover:decoration-current"
                  >
                    {door.label}
                  </Link>
                </h2>
                <p className="mt-3 text-[0.9375rem] leading-relaxed text-ink-2">
                  {door.blurb}
                </p>
              </Surface>
            ))}
          </div>
        </Container>
      </Section>

      {/* The answerer gets its own block rather than a fifth card, because it
          is the one thing on the landing page whose mechanism a sceptic will
          want to verify — and the claim it makes there is falsifiable here. */}
      <Section band aria-labelledby="answerer-heading">
        <Container>
          <h2 id="answerer-heading" className="text-h2 font-medium text-ink">
            The answerer
          </h2>
          <p className="text-body-lg mt-5 max-w-2xl text-ink-2">
            The box on the home page runs no model. It scores this site&rsquo;s own
            sentences with BM25 and quotes the best ones, which is why it can refuse.
          </p>

          <dl className="mt-10 grid gap-x-10 gap-y-6 sm:grid-cols-2 lg:grid-cols-4">
            {[
              ['Passages indexed', String(RETRIEVAL_STATS.chunks)],
              ['Confidence floor', CONFIDENCE_FLOOR.toFixed(2)],
              ['Scoring', 'BM25, k1 1.5, b 0.75'],
              ['Model', 'None'],
            ].map(([term, value]) => (
              <div key={term}>
                <dt>
                  <Meta>{term}</Meta>
                </dt>
                <dd className="mt-2 font-mono text-[1.0625rem] tabular-nums text-ink">
                  {value}
                </dd>
              </div>
            ))}
          </dl>

          <p className="mt-10 max-w-2xl text-[0.9375rem] leading-relaxed text-ink-2">
            Clearing the floor is not enough on its own. A question also has to match
            on terms distinctive enough to pin a topic, and a single matched word has
            to account for at least a third of what was asked — a rule added after
            &ldquo;who won the 2019 world cup?&rdquo; matched the word{' '}
            <span className="font-mono text-[0.875rem]">world</span> in a project
            write-up and answered confidently. Both gates exist because a wrong answer
            is worse than a refusal here by a wide margin.
          </p>
        </Container>
      </Section>
    </>
  )
}
