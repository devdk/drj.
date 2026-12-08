import { site } from '@/lib/site.config'
import { Container, Section } from '@/components/primitives'
import { CapabilityBands, type Band } from '@/components/interactive/CapabilityBands'
import { PIPELINES } from '@/components/sections/ProjectVisual'

/* ==========================================================================
   WHAT I BUILD

   An index of the four kinds of work, set as huge type, one ruled row each,
   rather than a grid of cards: the hero above is a scene, and a grid of
   tiles under it would drop the page back into template. The row in play
   fills its own name with the real screens of that work and opens to say
   what you get and who it was built for (components/interactive/
   CapabilityBands.tsx). The SEO add-on closes the list.

   The screens are the same real captures the rest of the site uses
   (scripts/build-capabilities.mjs). Automation has no interface, so it
   shows its two real pipelines, in the words the case studies use.
   ========================================================================== */

const STRIPS: Record<string, { key: string; label: string }> = {
  Websites: { key: 'websites', label: 'Allure Dental, Swann Bookkeeping, Mariforce and Mirasphere Digital websites on desktop and phone' },
  'Online stores': { key: 'stores', label: 'Zyvren, Chefs and Homes and Women Wellness First Shopify stores on desktop and phone' },
  'Web applications': { key: 'apps', label: 'SATCHEL and Virtuoso on desktop and phone' },
}

export function Capabilities() {
  const bands: Band[] = [
    ...site.capabilities.map((c) => {
      const strip = STRIPS[c.title]
      return {
        title: c.title,
        description: c.description,
        proof: c.proof,
        tech: [...c.tech],
        ...(strip ? { strip: strip.key, stripLabel: strip.label } : { pipelines: [PIPELINES.leadhouse!, PIPELINES['ads-analyser']!] }),
      }
    }),
    ...site.addons.map((a) => ({
      title: a.title,
      description: a.description,
      proof: a.proof,
      tech: [],
      addon: { label: a.label, includes: [...a.includes] },
    })),
  ]

  return (
    <Section id="chapter-craft" aria-labelledby="capabilities-heading" className="overflow-x-clip">
      <Container>
        <div className="mb-10 flex flex-wrap items-end justify-between gap-6 md:mb-14">
          <h2 id="capabilities-heading" className="text-h2 max-w-2xl font-medium text-ink">
            What I <em className="serif-em">build</em>
          </h2>
          <p className="max-w-sm text-[0.9375rem] leading-relaxed text-ink-2">
            Four kinds of work, and SEO on top of any of them. If yours is none of these, it
            is probably still worth a conversation.
          </p>
        </div>

        <CapabilityBands bands={bands} />
      </Container>
    </Section>
  )
}
