/* ==========================================================================
   BUILD PORTRAIT — the photo under the About page's liquid reveal

   Crops the source photo (captures/raw/portrait-source.jpg, kept out of the
   repo) to a head-and-shoulders 4:5 portrait, scales it up, and grades it
   for the dark page: a little less saturated and more contrasty, with the busy
   background falling off into the page colour around the face.

   Run: node scripts/build-portrait.mjs
   ========================================================================== */
import sharp from 'sharp'
import { mkdirSync } from 'node:fs'

const SRC = 'captures/raw/portrait-source.jpg'
/* In the 720×1280 source: head and shoulders, the face a third of the way
   down. */
const CROP = { left: 200, top: 145, width: 320, height: 400 }
const W = 1200
const H = 1500
/* Where the face sits in the crop, as fractions, for the light fall-off. */
const FACE = { x: 0.51, y: 0.3 }

const vignette = Buffer.from(`
<svg width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <radialGradient id="v" cx="${FACE.x}" cy="${FACE.y + 0.12}" r="0.72" fx="${FACE.x}" fy="${FACE.y}">
      <stop offset="0.28" stop-color="#08090a" stop-opacity="0"/>
      <stop offset="0.75" stop-color="#08090a" stop-opacity="0.62"/>
      <stop offset="1" stop-color="#08090a" stop-opacity="0.9"/>
    </radialGradient>
  </defs>
  <rect width="100%" height="100%" fill="url(#v)"/>
</svg>`)

mkdirSync('public/about', { recursive: true })

const graded = await sharp(SRC)
  .extract(CROP)
  .resize(W, H, { kernel: 'lanczos3' })
  .modulate({ brightness: 0.96, saturation: 0.8 })
  .linear(1.06, -6) // a touch more contrast
  .sharpen({ sigma: 1.1, m1: 0.6, m2: 1.4 })
  .composite([{ input: vignette }])
  .toBuffer()

await sharp(graded).webp({ quality: 80 }).toFile('public/about/portrait.webp')
await sharp(graded).avif({ quality: 55 }).toFile('public/about/portrait.avif')
console.log('portrait', W, 'x', H)

/* --- The wide version, for the full-screen reveal on About -----------------
   The same photo as a 16:9 "screen": a wider crop, centred, on the page's own
   dark, with every edge feathered into it so there is no frame anywhere. */
const WIDE = { w: 1920, h: 1080 }
const WCROP = { left: 150, top: 120, width: 420, height: 440 }
const wideH = WIDE.h
const wideW = Math.round((WCROP.width / WCROP.height) * wideH) // 960

const feather = Buffer.from(`
<svg width="${wideW}" height="${wideH}" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <radialGradient id="f" cx="0.5" cy="0.4" r="0.5">
      <stop offset="0.42" stop-color="#fff" stop-opacity="1"/>
      <stop offset="0.75" stop-color="#fff" stop-opacity="0.4"/>
      <stop offset="0.98" stop-color="#fff" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="100%" height="100%" fill="url(#f)"/>
</svg>`)

const wideCut = await sharp(SRC)
  .extract(WCROP)
  .resize(wideW, wideH, { kernel: 'lanczos3' })
  .modulate({ brightness: 0.94, saturation: 0.8 })
  .linear(1.06, -6)
  .sharpen({ sigma: 1.1, m1: 0.6, m2: 1.4 })
  /* Darken the room behind him towards the page colour first, so the
     feathered oval melts into the page instead of showing as a lit disc. */
  .composite([{ input: Buffer.from(`
<svg width="${wideW}" height="${wideH}" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <radialGradient id="d" cx="0.5" cy="0.34" r="0.55">
      <stop offset="0.22" stop-color="#08090a" stop-opacity="0"/>
      <stop offset="0.6" stop-color="#08090a" stop-opacity="0.72"/>
      <stop offset="1" stop-color="#08090a" stop-opacity="0.95"/>
    </radialGradient>
  </defs>
  <rect width="100%" height="100%" fill="url(#d)"/>
</svg>`) }])
  .png()
  .toBuffer()
  .then((b) => sharp(b).ensureAlpha().composite([{ input: feather, blend: 'dest-in' }]).png().toBuffer())

const wide = await sharp({ create: { width: WIDE.w, height: WIDE.h, channels: 3, background: '#08090a' } })
  .composite([{ input: wideCut, left: Math.round((WIDE.w - wideW) / 2), top: 0 }])
  .png()
  .toBuffer()

await sharp(wide).webp({ quality: 78 }).toFile('public/about/portrait-wide.webp')
await sharp(wide).avif({ quality: 52 }).toFile('public/about/portrait-wide.avif')
console.log('portrait-wide', WIDE.w, 'x', WIDE.h)
