import type { Metadata } from 'next'
import { pageMetadata, webPage, breadcrumbs } from '@/lib/seo'
import { JsonLd } from '@/components/seo/JsonLd'
import { PAGE_SEO } from '@/content/seo'
import { site } from '@/lib/site.config'
import { isPlaceholder } from '@/lib/schema'
import { BuildWithMe } from '@/components/sections/BuildWithMe'

export const metadata: Metadata = pageMetadata({ ...PAGE_SEO.contact, path: '/contact' })

/* ==========================================================================
   CONTACT  (spec §31)

   The brief was right that "feel free to contact me" is a wasted ending.
   The qualifier does the real work, so this page is a strong statement plus
   the qualifier, and then the direct routes for people who would rather just
   email.
   ========================================================================== */

export default function ContactPage() {
  const emailReady = !isPlaceholder(site.email)

  return (
    <>
      <JsonLd graph={[webPage('ContactPage', '/contact', PAGE_SEO.contact), breadcrumbs([{ name: 'Home', path: '/' }, { name: 'Contact', path: '/contact' }])]} />
      {/* The qualifier is the page's opening, with its own question as the
          h1. There used to be a separate hero above it ("Every project starts
          with a conversation"), which stacked two big headlines saying one
          thing. The direct routes sit in the same column, for anyone who
          would rather just write. */}
      <BuildWithMe
        asPage
        aside={
          <div className="mt-10 border-t border-hairline pt-8">
            <h2 className="text-[0.9375rem] font-medium text-ink">Or write directly</h2>
            <ul className="mt-4 space-y-2.5 text-[0.9375rem]">
              <li>
                {emailReady ? (
                  <a href={`mailto:${site.email}`} className="text-accent underline decoration-1 underline-offset-4">
                    {site.email}
                  </a>
                ) : (
                  <span className="text-ink-3">{site.email}</span>
                )}
              </li>
              {(
                [
                  ['LinkedIn', site.links.linkedin],
                  ['GitHub', site.links.github],
                ] as const
              ).map(([label, href]) =>
                isPlaceholder(href) ? null : (
                  <li key={label}>
                    <a
                      href={href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-ink-2 underline decoration-hairline-strong decoration-1 underline-offset-4 transition-colors hover:text-ink"
                    >
                      {label}
                    </a>
                  </li>
                ),
              )}
            </ul>
          </div>
        }
      />
    </>
  )
}
