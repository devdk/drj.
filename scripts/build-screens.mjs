/* ==========================================================================
   BUILD THE 3D HERO'S SCREEN TEXTURES

     node scripts/build-screens.mjs

   The hero's laptop and phone show real screens of each featured project.
   Input, per slug (first file found wins):
     laptop:  captures/devices/<slug>-laptop.png, else captures/raw/<slug>-desktop.png
     phone:   captures/devices/<slug>-phone.png,  else captures/raw/<slug>-mobile.png
   Output:
     public/models/screens/<slug>-laptop.webp   1600×1000 (16:10)
     public/models/screens/<slug>-phone.webp     600×1300 (≈ iPhone)

   Where the screens came from:
     virtuoso  laptop = capture of app.virtuoso.live; phone = the app's feed,
               taken from Virtuoso's own feature artwork
     crm       both = the public SATCHEL site (satchel.online), rendered from
               its build — never the CRM itself, which sits behind sign-in
     zyvren, allure-dental   captures of the live sites
   ========================================================================== */
import sharp from 'sharp'
import { existsSync, mkdirSync } from 'node:fs'

const SLUGS = ['virtuoso', 'crm', 'zyvren', 'allure-dental']
const OUT = 'public/models/screens'
mkdirSync(OUT, { recursive: true })

const pick = (...paths) => paths.find((p) => existsSync(p))

for (const slug of SLUGS) {
  const laptop = pick(`captures/devices/${slug}-laptop.png`, `captures/raw/${slug}-desktop.png`)
  const phone = pick(`captures/devices/${slug}-phone.png`, `captures/raw/${slug}-mobile.png`)
  if (!laptop || !phone) {
    console.log(`– ${slug}: missing ${laptop ? 'phone' : 'laptop'} source`)
    continue
  }
  await sharp(laptop).resize(1600, 1000, { fit: 'cover', position: 'top' }).webp({ quality: 80 }).toFile(`${OUT}/${slug}-laptop.webp`)
  await sharp(phone).resize(600, 1300, { fit: 'cover', position: 'top' }).webp({ quality: 80 }).toFile(`${OUT}/${slug}-phone.webp`)
  console.log(`✓ ${slug}`)
}
