import { projectImageAlt } from '@/lib/seo'
import type { Project } from '@/lib/schema'
import { cx } from '@/components/primitives'
import { FeaturedImage } from './FeaturedImage'

/* ==========================================================================
   PROJECT VISUAL — one way to draw a project, used everywhere it is drawn

   A real screenshot where one exists; a scope diagram on a colour panel
   where the software has no public interface to photograph. Virtuoso used
   to be a diagram; it now shows its real, public events page, because a
   live product photographed beats any drawing of one. Shared by the
   hero and Selected work, so a project looks the same wherever it appears
   on the page — the hero is a preview of the cards below, and a preview that
   disagreed with what it previews would undo the point of having one.

   See the comment above DIAGRAMS for why a diagram and not a mock-up.
   ========================================================================== */

/* --- Scope diagrams ------------------------------------------------------- */

/* For software with no public interface: what goes in, what comes out, in the
   words the case study uses. Drawn as a row of steps on the page's own dark,
   not on a bright colour panel, so it sits with the screenshots around it. */
export const PIPELINES: Record<string, string[]> = {
  leadhouse: ['Companies House register', 'Accounts due', 'Verified', 'Leads'],
  'ads-analyser': ['Meta Ad Library', 'Live competitor ads', 'Hooks, offers, gaps'],
  studio: ['Script', 'Voiceover', 'Lip-synced presenter', 'Branded video'],
}

export function Pipeline({ steps, large = false }: { steps: string[]; large?: boolean }) {
  return (
    <div aria-hidden="true" className={cx('flex h-full w-full items-center bg-canvas', large ? 'p-8 sm:p-12' : 'p-5 sm:p-6')}>
      <ol className={cx('flex flex-wrap items-center gap-x-2 gap-y-2.5', large ? 'text-[1rem]' : 'text-[0.8125rem]')}>
        {steps.map((step, i) => {
          const last = i === steps.length - 1
          return (
            <li key={step} className="flex items-center gap-2">
              <span
                className={cx(
                  'rounded-full border leading-none',
                  large ? 'px-4 py-2.5' : 'px-3 py-1.5',
                  last ? 'border-accent bg-accent text-accent-ink' : 'border-hairline-strong text-ink-2',
                )}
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
    </div>
  )
}

export function ProjectVisual({
  project,
  priority = false,
  sizes,
  stage = false,
}: {
  project: Project
  priority?: boolean
  sizes: string
  /* The hero stage is cut by the fold, so a diagram centred in it would put
     its content below the fold and show an empty slab of colour. On the
     stage it sits at the top, where it is seen. */
  stage?: boolean
}) {
  const steps = PIPELINES[project.slug]
  if (steps) return <Pipeline steps={steps} large={stage} />
  return (
    <FeaturedImage
      slug={project.slug}
      alt={projectImageAlt(project)}
      priority={priority}
      sizes={sizes}
      className="h-full w-full [&_img]:h-full [&_img]:w-full [&_img]:object-cover"
    />
  )
}

