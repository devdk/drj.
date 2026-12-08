import { ButtonLink } from '@/components/primitives'
import { AvatarTwin } from '@/components/interactive/AvatarTwin'

/* ==========================================================================
   TWIN — the second screen of the home page

   After the hero has shown the work, the person who built it introduces
   himself and says what he offers now: making a business AI-native.
   ========================================================================== */

export function Twin() {
  return (
    <AvatarTwin
      lines={[
        [{ text: 'Hi, I’m Dheeraj.' }],
        [{ text: 'Let’s make your business ' }, { text: 'AI-native', em: true }, { text: '.' }],
      ]}
      body={
        <p className="text-body-lg text-ink-2">
          Software that answers, sorts and follows up on its own, built around how you already work.
        </p>
      }
      cta={
        <ButtonLink href="/#chapter-contact" variant="primary" size="lg">
          Start a project
        </ButtonLink>
      }
    />
  )
}
