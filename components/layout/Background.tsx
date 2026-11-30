/* ==========================================================================
   BACKGROUND

   The spec proposed six layers (gradient, grid, noise, ambient glow,
   interactive accent glow, technical lines). We ship THREE, because the same
   document demands excellent Core Web Vitals and six stacked composited
   layers is not free.

   All three are static, server-rendered, and cost nothing at runtime:
     1. deep radial gradient
     2. technical grid, masked so it fades rather than tiling to the edge
     3. noise, as an inline SVG turbulence tile (no network request)

   The interactive cursor glow is a separate single element in Cursor.tsx,
   translated on pointermove. No particle system.
   ========================================================================== */

export function Background() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
    >
      {/* No coloured glows and no grid: the page is dark paper with a grain,
          and colour arrives only with the work itself (project screens, the
          hero light in the project's own colour). Glow-on-black with a
          technical grid is the default look of a generated landing page,
          which is exactly what this site must not resemble. */}

      {/* 3 — noise. Inline SVG data URI: no request, no layout cost.
             Kept very low opacity; it exists to kill gradient banding. */}
      <div
        className="absolute inset-0 opacity-[0.035] mix-blend-overlay"
        style={{
          backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='140' height='140'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='140' height='140' filter='url(%23n)'/%3E%3C/svg%3E")`,
        }}
      />
    </div>
  )
}
