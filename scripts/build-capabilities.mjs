/* ==========================================================================
   BUILD CAPABILITIES — the filmstrips on the "What I build" cards

   Each card shows the real sites and screens behind its claim, as one strip
   of desktop and phone screenshots that pans slowly across the card. One
   image per card (not five), with rounded corners and gaps baked in, so the
   card costs a single request and the CSS only has to translate it.

   Sources are the same raw captures the featured images use. The CRM's
   screens are the public satchel.online site (captures/devices), never
   captures/raw/crm-desktop.png.

   Run: node scripts/build-capabilities.mjs
   ========================================================================== */
import sharp from 'sharp'
import { mkdirSync } from 'node:fs'

const H = 416 // 2x the 208px band
const GAP = 24
const RADIUS = 14

const STRIPS = {
  websites: [
    'captures/raw/allure-dental-desktop.png',
    'captures/raw/allure-dental-mobile.png',
    'captures/raw/swann-bookkeeping-desktop.png',
    'captures/raw/mariforce-desktop.png',
    'captures/raw/swann-bookkeeping-mobile.png',
    'captures/raw/mirasphere-site-desktop.png',
  ],
  stores: [
    'captures/raw/zyvren-desktop.png',
    'captures/raw/zyvren-mobile.png',
    'captures/raw/chefs-and-homes-desktop.png',
    'captures/raw/women-wellness-first-desktop.png',
    'captures/raw/chefs-and-homes-mobile.png',
    'captures/raw/women-wellness-first-mobile.png',
  ],
  apps: [
    'captures/devices/crm-laptop.png',
    'captures/devices/crm-phone.png',
    'captures/raw/virtuoso-desktop.png',
    'captures/devices/virtuoso-phone.png',
  ],
}

const rounded = (w, h) =>
  Buffer.from(`<svg width="${w}" height="${h}"><rect width="${w}" height="${h}" rx="${RADIUS}" ry="${RADIUS}"/></svg>`)

mkdirSync('public/shots', { recursive: true })

for (const [key, files] of Object.entries(STRIPS)) {
  const tiles = []
  for (const file of files) {
    const meta = await sharp(file).metadata()
    const phone = meta.height > meta.width
    const h = phone ? H : Math.round(H * 0.86)
    const w = phone ? Math.round(H * 0.462) : Math.round(h * 1.6)
    const buf = await sharp(file)
      .resize(w, h, { fit: 'cover', position: 'top' })
      .composite([{ input: rounded(w, h), blend: 'dest-in' }])
      .png()
      .toBuffer()
    tiles.push({ buf, w, h })
  }
  const width = tiles.reduce((a, t) => a + t.w + GAP, 0)
  let x = 0
  const composite = tiles.map((t) => {
    const c = { input: t.buf, left: x, top: Math.round((H - t.h) / 2) }
    x += t.w + GAP
    return c
  })
  const strip = sharp({ create: { width, height: H, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } }).composite(composite)
  const png = await strip.png().toBuffer()
  await sharp(png).webp({ quality: 72, alphaQuality: 90 }).toFile(`public/shots/cap-${key}.webp`)
  await sharp(png).avif({ quality: 52 }).toFile(`public/shots/cap-${key}.avif`)
  console.log(key, width, 'x', H)
}
