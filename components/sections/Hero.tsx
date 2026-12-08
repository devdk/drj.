import { site } from '@/lib/site.config'
import { getProject, hasProjectPage, CATEGORY_LABELS } from '@/lib/content'
import { ButtonLink, StatusDot } from '@/components/primitives'
import { MagneticCta } from '@/components/interactive/MagneticCta'
import { HeroShowcase, type HeroItem } from '@/components/interactive/HeroShowcase'
import { ProjectVisual } from '@/components/sections/ProjectVisual'

/* ==========================================================================
   HERO — chapter 01

   "I build the [CRM] your business runs on."

   ── WHAT WAS CUT, AND WHY ─────────────────────────────────────────────────

   The name, role and location line: the nav carries the name, the CV carries
   the rest, and a hero that opens with a byline is a hero that opens with the
   least interesting fact about the work.

   The fifteen-word rotating sentence ("I've built everything from X to Y")
   is now seven. It argued range by listing it; this argues range by SHOWING
   it — four kinds of software, each a real project on the stage — and leaves
   the sentence to make one promise: what you get runs your business.

   ── WHY THESE FOUR, IN THIS ORDER ─────────────────────────────────────────

   Each is a different kind of thing a buyer might need, and each is real and
   on this page. The order alternates surfaces — a light app, a dark
   storefront, a light site, a dark platform — so every change of word is
   also a visible change on the stage, rather than one screenshot fading into
   a near-identical one. (Virtuoso moved last when its diagram became a real
   screenshot: two dark frames in a row read as one.)

   It opens on Virtuoso, the live platform anyone can open, and closes on
   the CRM, which is not publicly launched yet: the first frame a visitor
   sees is the one they can go and use.
   ========================================================================== */

/* `label` is what the tab shows — the product's own name where it has one,
   because "SATCHEL" is the thing that was built and "Fordham Finance Group"
   is who it was built for, and a tab has room for one of them. */
/* Each project's colour, from its brand: it tints the light behind the 3D
   cylinder while that project's card is in front. */
const ACCENT: Record<string, string> = {
  virtuoso: '#8b5cf6',
  zyvren: '#e9dcc4',
  'allure-dental': '#3b82f6',
  crm: '#e5132b',
}

const SEQUENCE: { word: string; slug: string; label: string }[] = [
  { word: 'platform', slug: 'virtuoso', label: 'Virtuoso' },
  { word: 'store', slug: 'zyvren', label: 'Zyvren' },
  { word: 'website', slug: 'allure-dental', label: 'Allure Dental' },
  { word: 'CRM', slug: 'crm', label: 'SATCHEL' },
]

export function Hero() {
  const items: HeroItem[] = SEQUENCE.flatMap(({ word, slug, label }, i) => {
    const project = getProject(slug)
    if (!project) return []
    return [
      {
        word,
        slug,
        title: label,
        meta: `${CATEGORY_LABELS[project.category]} · ${project.year}`,
        ...(hasProjectPage(project) ? { href: `/work/${slug}` } : {}),
        visual: (
          <ProjectVisual
            project={project}
            /* The first frame is the largest thing above the fold, so it is
               the one image that must not be lazy. */
            priority={i === 0}
            stage
            sizes="(min-width: 1280px) 1180px, 100vw"
          />
        ),
      },
    ]
  })

  return (
    <HeroShowcase
      items={items}
      stageSlides={items.map((it) => ({
        slug: it.slug,
        accent: ACCENT[it.slug] ?? '#00e2e4',
        image: `/shots/${it.slug}-card.webp`,
        live: `/shots/${it.slug}-live.webp`,
      }))}
      pill={
        <span className="inline-flex items-center gap-2.5 text-[0.875rem] text-ink-2">
          <StatusDot />
          {site.availability}
        </span>
      }
      /* One action. The index above it is the way into the work, and the
         nav carries "Start a project" too, so a second button here was a
         repeat. */
      actions={
        <MagneticCta>
          <ButtonLink href="/#chapter-contact" variant="primary" size="lg" data-cursor="START">
            Start a project
          </ButtonLink>
        </MagneticCta>
      }
    />
  )
}
