/* ==========================================================================
   BUILD LIVE SHOTS — what sits under each hero card

   The hero drum shows each featured project's artwork; the visitor's cursor
   melts it away to show the real, live site underneath. These are those
   undersides: the top of each live desktop capture, cover-fitted to the
   card's 16:10.

   SATCHEL uses the public satchel.online site (captures/devices), never
   captures/raw/crm-desktop.png.

   Run: node scripts/build-live-shots.mjs
   ========================================================================== */
import sharp from 'sharp'

const SOURCES = {
  virtuoso: 'captures/raw/virtuoso-desktop.png',
  zyvren: 'captures/raw/zyvren-desktop.png',
  'allure-dental': 'captures/raw/allure-dental-desktop.png',
  crm: 'captures/devices/crm-laptop.png',
}

for (const [slug, src] of Object.entries(SOURCES)) {
  await sharp(src)
    .resize(1600, 1000, { fit: 'cover', position: 'top' })
    .webp({ quality: 74 })
    .toFile(`public/shots/${slug}-live.webp`)
  console.log(slug)
}
