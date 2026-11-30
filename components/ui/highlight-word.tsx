/* ==========================================================================
   HIGHLIGHT WORD — the word in a heading that carries the claim

   Set in the serif italic (`.serif-em`, styles/theme.css), the site's single
   emphasis device. It is plain text, so it wraps, selects and reads like the
   rest of the heading; nothing here is decoration a screen reader must skip.
   ========================================================================== */

export function HighlightWord({ children }: { children: string }) {
  return <em className="serif-em">{children}</em>
}
