import Link from 'next/link'
import { Suspense } from 'react'
import type { Metadata } from 'next'
import { pageMetadata, webPage, breadcrumbs, ORIGIN } from '@/lib/seo'
import { JsonLd } from '@/components/seo/JsonLd'
import { PAGE_SEO } from '@/content/seo'
import type { ReactNode } from 'react'

import type { Project } from '@/lib/schema'
import {
  archiveProjects,
  flagshipProjects,
  supportingProjects,
  getAllCategories,
  getAllTechnologies,
  CATEGORY_LABELS,
  getCaseStudySlugs,
  getProject,
  projects,
  hasProjectPage,
} from '@/lib/content'
import {
  ButtonLink,
  Container,
  EmptyState,
  Meta,
  Pill,
  Section,
  SectionHeading,
  cx,
} from '@/components/primitives'
import { ProjectCard } from '@/components/sections/ProjectCard'
import { WorkMap } from '@/components/sections/WorkMap'
import { WorkIndex, type IndexItem } from '@/components/interactive/WorkIndex'
import { hasFeaturedImage } from '@/components/sections/FeaturedImage'
import { PIPELINES } from '@/components/sections/ProjectVisual'

/* ==========================================================================
   WORK INDEX

   The filters here are the deliberate replacement for the spec's §20
   force-directed "technology graph". They answer the only question that graph
   could actually answer — "show me everything that uses Shopify" — as links,
   at zero runtime cost, with no canvas, no physics and no keyboard trap.

   State lives entirely in the URL (?tech=React&category=ecommerce), which is
   the point: a filtered view is linkable, shareable, crawlable and
   reproducible. A useState filter would have looked identical and lost all
   four properties. The command palette already deep-links to /work?tech=<name>,
   so that parameter name is load-bearing — do not rename it.
   ========================================================================== */

export const metadata: Metadata = pageMetadata({ ...PAGE_SEO.work, path: '/work' })

type WorkView = 'list' | 'map'
type WorkSearchParams = { tech?: string; category?: string; view?: string }

/** Builds a /work URL from filter state. Empty values drop out of the query
    entirely, so the unfiltered URL is a clean `/work` rather than
    `/work?tech=&category=` — one canonical URL per view. */
function filterHref({ tech, category }: WorkSearchParams): string {
  const params = new URLSearchParams()
  if (tech) params.set('tech', tech)
  if (category) params.set('category', category)
  const query = params.toString()
  return query ? `/work?${query}` : '/work'
}

/** A filter chip. A link, never a button: the target is a real addressable
    URL. Selecting the active chip clears that one dimension and preserves the
    other, so the two filters compose without needing a reset first. */
function FilterLink({
  href,
  active,
  children,
}: {
  href: string
  active: boolean
  children: ReactNode
}) {
  return (
    <Link
      href={href}
      {...(active ? { 'aria-current': 'true' as const } : {})}
      className="inline-flex rounded-full transition-opacity duration-[var(--duration-micro)] ease-[var(--ease-micro)] hover:opacity-75"
    >
      <Pill active={active}>
        {children}
        {/* aria-current on a link is announced inconsistently, so the state
            and the consequence of activating it are also stated in text. */}
        {active ? <span className="sr-only"> (active filter — select to clear)</span> : null}
      </Pill>
    </Link>
  )
}

/** One tier of the listing. Renders nothing when the active filter empties it:
    a heading over an empty grid is noise, and the page-level empty state
    already covers "nothing matched at all". */
function Tier({
  id,
  title,
  lead,
  projects,
  band = false,
  size = 'md',
  leadCard = false,
  columns = 2,
}: {
  id: string
  title: string
  lead?: string
  projects: Project[]
  band?: boolean
  size?: 'lg' | 'md' | 'sm'
  leadCard?: boolean
  columns?: 2 | 3
}) {
  if (projects.length === 0) return null

  return (
    <Section band={band} aria-labelledby={id}>
      <Container>
        <SectionHeading id={id} title={title} lead={lead} className="mb-8 md:mb-10" />
        <div
          className={cx(
            'grid gap-4',
            columns === 3 ? 'sm:grid-cols-2 md:grid-cols-3' : 'md:grid-cols-2',
          )}
        >
          {projects.map((project, i) => (
            <ProjectCard
              key={project.slug}
              project={project}
              /* The double-width lead card comes from position in the filtered
                 data, not from a hardcoded slot, so a filter can never leave a
                 hole in the grid. */
              size={leadCard && i === 0 && projects.length > 1 ? 'lg' : size}
            />
          ))}
        </div>
      </Container>
    </Section>
  )
}

/* --- The request-dependent half of the page -------------------------------
   Split out and wrapped in Suspense by the default export: reading
   searchParams is request-time data, and with cacheComponents enabled that
   has to sit under a boundary so the static shell (h1, intro) can still
   prerender.
   -------------------------------------------------------------------------- */

/** List or Map. Two real links, not a button with state — the same rule the
    filters follow, so a view is shareable, bookmarkable and crawlable. */
function ViewToggle({ view, tech, category }: { view: WorkView } & WorkSearchParams) {
  const base = (next: WorkView) => {
    const params = new URLSearchParams()
    if (tech) params.set('tech', tech)
    if (category) params.set('category', category)
    if (next === 'map') params.set('view', 'map')
    const query = params.toString()
    return query ? `/work?${query}` : '/work'
  }

  return (
    <div className="flex items-center gap-1 rounded-full border border-hairline p-1">
      {(['list', 'map'] as const).map((option) => (
        <Link
          key={option}
          href={base(option)}
          {...(view === option ? { 'aria-current': 'true' as const } : {})}
          className={cx(
            'rounded-full px-3.5 py-1.5 font-mono text-[0.6875rem] uppercase tracking-[0.08em] transition-colors duration-[var(--duration-micro)]',
            view === option
              ? 'bg-accent text-[var(--color-accent-ink)]'
              : 'text-ink-3 hover:text-ink',
          )}
        >
          {option === 'list' ? 'List' : 'Map'}
          {view === option ? <span className="sr-only"> (current view)</span> : null}
        </Link>
      ))}
    </div>
  )
}

async function FilteredWork({ searchParams }: { searchParams: Promise<WorkSearchParams> }) {
  const { tech, category, view: rawView } = await searchParams
  const view: WorkView = rawView === 'map' ? 'map' : 'list'

  const technologies = getAllTechnologies()
  const categories = getAllCategories()

  /* An unrecognised value is honoured rather than silently dropped. The URL
     said "filter by this", so the page filters by it and shows an honest empty
     state; ignoring the parameter would render a full listing that contradicts
     its own URL. */
  const activeTech = tech?.trim() ? tech.trim() : undefined
  const activeCategory = category?.trim() ? category.trim() : undefined
  const hasFilter = Boolean(activeTech || activeCategory)

  function matches(project: Project): boolean {
    if (activeTech && !project.stack.some((item) => item.name === activeTech)) return false
    if (activeCategory && project.category !== activeCategory) return false
    return true
  }

  /* The filter applies across all three tiers; tiering is presentation, not a
     second filter. */
  const flagship = flagshipProjects.filter(matches)
  const supporting = supportingProjects.filter(matches)
  const archive = archiveProjects.filter(matches)
  const total = flagship.length + supporting.length + archive.length
  const matchingSlugs = [...flagship, ...supporting, ...archive].map((p) => p.slug)

  /* A known category gets its published label; an arbitrary query value is
     echoed back verbatim rather than mapped to something we never claimed.
     The check is against CATEGORY_LABELS rather than the derived list, so a
     real-but-currently-unused category still reads properly. */
  const isKnownCategory = (value: string): value is Project['category'] =>
    Object.hasOwn(CATEGORY_LABELS, value)
  const activeLabels = [
    activeTech,
    activeCategory && isKnownCategory(activeCategory)
      ? CATEGORY_LABELS[activeCategory]
      : activeCategory,
  ].filter((value): value is string => Boolean(value))

  return (
    <>
      <Section band aria-labelledby="filters-heading">
        <Container>
          <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
            <h2 id="filters-heading">
              <Meta>Filter</Meta>
            </h2>
            {/* The filters apply to BOTH views, which is the point of making
                the map a view rather than a page: "show me the Shopify work,
                as a map" is one URL. */}
            <ViewToggle view={view} tech={activeTech} category={activeCategory} />
          </div>

          <div className="flex flex-col gap-7">
            <div>
              <h3 className="mb-3">
                <Meta>Technology</Meta>
              </h3>
              <ul className="flex flex-wrap gap-2">
                {technologies.map(({ name, count }) => {
                  const active = name === activeTech
                  return (
                    <li key={name}>
                      <FilterLink
                        href={filterHref({
                          tech: active ? undefined : name,
                          category: activeCategory,
                        })}
                        active={active}
                      >
                        {name}
                        <span className="ml-2 text-ink-3">{count}</span>
                      </FilterLink>
                    </li>
                  )
                })}
              </ul>
            </div>

            <div>
              <h3 className="mb-3">
                <Meta>Category</Meta>
              </h3>
              <ul className="flex flex-wrap gap-2">
                {categories.map(({ value, count }) => {
                  const active = value === activeCategory
                  return (
                    <li key={value}>
                      <FilterLink
                        href={filterHref({
                          tech: activeTech,
                          category: active ? undefined : value,
                        })}
                        active={active}
                      >
                        {CATEGORY_LABELS[value]}
                        <span className="ml-2 text-ink-3">{count}</span>
                      </FilterLink>
                    </li>
                  )
                })}
              </ul>
            </div>
          </div>

          {/* Polite live region so a filtered navigation announces its result
              instead of silently swapping the grid underneath. */}
          <div
            aria-live="polite"
            className="mt-9 flex flex-wrap items-center gap-4 border-t border-hairline pt-6"
          >
            <Meta as="p">
              {total} project{total === 1 ? '' : 's'}
              {activeLabels.length > 0 ? ` · ${activeLabels.join(' · ')}` : ' · unfiltered'}
            </Meta>
            {hasFilter ? (
              <ButtonLink href="/work" variant="ghost" size="sm">
                Clear filters
              </ButtonLink>
            ) : null}
          </div>

          {total === 0 ? (
            <div className="mt-8">
              <EmptyState>
                Nothing matches {activeLabels.join(' and ') || 'this filter'}. The filters are
                generated from what has actually shipped, so a combination with no work behind it
                returns nothing rather than the nearest thing.{' '}
                <Link
                  href="/work"
                  className="text-accent underline decoration-1 underline-offset-[3px] transition-opacity duration-[var(--duration-micro)] hover:opacity-75"
                >
                  Clear the filters
                </Link>{' '}
                to see everything.
              </EmptyState>
            </div>
          ) : null}
        </Container>
      </Section>

      {view === 'map' ? (
        <Section aria-labelledby="map-heading">
          <Container>
            <SectionHeading
              id="map-heading"
              title="How the work connects"
              lead="Clients, employers, technologies and failures. Click any node to follow it."
              className="mb-8 md:mb-10"
            />
            <WorkMap projects={matchingSlugs} />
          </Container>
        </Section>
      ) : (
        <>
      <Tier
        id="tier-flagship"
        title="Full case studies"
        lead="Context, architecture, the decisions and what I would change."
        projects={flagship}
        leadCard
      />
      <Tier
        id="tier-supporting"
        title="Shorter write-ups"
        projects={supporting}
        band
      />
      <Tier
        id="tier-archive"
        title="Earlier work"
        projects={archive}
        size="sm"
        columns={3}
      />
        </>
      )}
    </>
  )
}



/* The index at the top of the page: every project with a page, newest work
   first, named the way people say it ("SATCHEL", not "SATCHEL — Practice
   CRM"). */
function indexItems(): IndexItem[] {
  return projects
    .filter(hasProjectPage)
    .sort((a, b) => b.year - a.year || a.order - b.order)
    .map((p) => ({
      slug: p.slug,
      name: p.title.split(' — ')[0]!,
      kind: CATEGORY_LABELS[p.category],
      year: p.year,
      href: `/work/${p.slug}`,
      image: hasFeaturedImage(p.slug),
      steps: PIPELINES[p.slug],
    }))
}

export default function WorkPage({ searchParams }: { searchParams: Promise<WorkSearchParams> }) {
  return (
    <>
      <JsonLd graph={[
          webPage('CollectionPage', '/work', PAGE_SEO.work, {
            mainEntity: {
              '@type': 'ItemList',
              itemListElement: getCaseStudySlugs().map((slug, i) => ({
                '@type': 'ListItem',
                position: i + 1,
                url: `${ORIGIN}/work/${slug}`,
                name: getProject(slug)?.title,
              })),
            },
          }),
          breadcrumbs([{ name: 'Home', path: '/' }, { name: 'Work', path: '/work' }]),
        ]} />
<section aria-labelledby="work-heading" className="relative pb-16 pt-32 sm:pb-24 sm:pt-40">
        <Container>
          <div data-hero-fade style={{ '--hero-index': 0 } as React.CSSProperties} className="grid gap-x-12 gap-y-6 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)] lg:items-end">
            <h1 id="work-heading" className="text-h2 max-w-2xl font-medium text-ink">
              Every project, and the <em className="serif-em">reasoning</em> behind each one.
            </h1>
            <p className="max-w-md text-[1rem] leading-relaxed text-ink-2">
              Websites, stores, applications and tools. Pick one by name, or filter below by the
              kind of work or by technology; every filtered view is a link you can share.
            </p>
          </div>
          <div data-hero-fade style={{ '--hero-index': 1 } as React.CSSProperties} className="mt-12 border-t border-hairline-strong pt-10 sm:mt-16">
            <WorkIndex items={indexItems()} />
          </div>
        </Container>
      </section>

      <Suspense
        fallback={
          <Section band>
            <Container>
              <Meta as="p">Loading projects…</Meta>
            </Container>
          </Section>
        }
      >
        <FilteredWork searchParams={searchParams} />
      </Suspense>
    </>
  )
}
