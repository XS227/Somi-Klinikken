// Generate the site icon directly from the O in the approved SOMI wordmark.
import sharp from 'sharp'
const size = 704
const raw = { width: size, height: size, channels: 4 }
const pixels = await sharp('public/img/brand/somi-warm-grey.webp')
  .extract({ left: 736, top: 34, width: size, height: size })
  .ensureAlpha().raw().toBuffer()
// Recover edge coverage from the red-green difference between the warm
// grey background (#e7e5e1) and the pink ink (#dbb1b2). Ignore codec noise.
for (let i = 0; i < pixels.length; i += 4) {
  const diff = pixels[i] - pixels[i + 1]
  pixels[i] = 219
  pixels[i + 1] = 177
  pixels[i + 2] = 178
  pixels[i + 3] = diff <= 6 ? 0 : diff >= 38 ? 255 : Math.round((diff - 2) * 255 / 40)
}
await sharp(pixels, { raw }).resize(256).png({ palette: true, colours: 64, dither: 0 })
  .toFile('public/img/brand/somi-o.png')
