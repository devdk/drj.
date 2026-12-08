import Link from 'next/link'
import { ButtonLink } from '@/components/primitives'
import { AvatarTwin } from '@/components/interactive/AvatarTwin'

/* ==========================================================================
   TWIN — the second screen of the home page

   After the hero has shown the work, the person who built it introduces
   himself and says what he offers now: making a business AI-native. The
   claim is held to the site's rule (every screen an exhibit, not an
   assertion), so it is followed at once by the three AI and automation
   builds that are already on the site, each linked to its case study.
   ========================================================================== */

const PROOF = [
  { href: '/work/studio', label: 'an AI voiceover video pipeline' },
  { href: '/work/leadhouse', label: 'a lead engine on the UK company register' },
  { href: '/work/ads-analyser', label: 'a tool that collects and sorts competitors’ ads' },
]

export function Twin() {
  return (
    <AvatarTwin
      cta={
        <ButtonLink href="/#chapter-contact" variant="primary" size="lg">
          Start a project
        </ButtonLink>
      }
    >
      <h2 id="twin-heading" className="twin-heading font-medium text-ink">
        <span className="twin-line block" style={{ '--d': '500ms' } as React.CSSProperties}>
          Hi, I&rsquo;m Dheeraj.
        </span>
        <span className="twin-line block" style={{ '--d': '1400ms' } as React.CSSProperties}>
          Let&rsquo;s make your business <em className="serif-em">AI-native</em>.
        </span>
      </h2>
      <p className="twin-line text-body-lg mt-6 max-w-[34rem] text-ink-2" style={{ '--d': '2300ms' } as React.CSSProperties}>
        Software that answers, sorts and follows up on its own, built around how you already work.
      </p>
      <p className="twin-line mt-6 max-w-[34rem] text-[0.9375rem] leading-relaxed text-ink-3" style={{ '--d': '2700ms' } as React.CSSProperties}>
        Already built:{' '}
        {PROOF.map((item, i) => (
          <span key={item.href}>
            <Link href={item.href} className="text-ink-2 underline decoration-hairline-strong underline-offset-4 transition-colors hover:text-ink">
              {item.label}
            </Link>
            {i < PROOF.length - 2 ? ', ' : i === PROOF.length - 2 ? ' and ' : '.'}
          </span>
        ))}
      </p>
    </AvatarTwin>
  )
}
