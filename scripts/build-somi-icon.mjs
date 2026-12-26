// Generate the site icon directly from the O in the approved SOMI wordmark.
import sharp from 'sharp'
const size = 704
const raw = { width: size, height: size, channels: 4 }
const pixels = await sharp('public/img/brand/somi-warm-grey.webp')
  .extract({ left: 736, top: 34, width: size, height: size })
  .ensureAlpha().raw().toBuffer()
// Recover coverage from the green channel (229 background, 177 ink).
// Unlike chroma, luminance retains full resolution in the WebP source.
for (let i = 0; i < pixels.length; i += 4) {
  const diff = 229 - pixels[i + 1]
  pixels[i] = 219
  pixels[i + 1] = 177
  pixels[i + 2] = 178
  pixels[i + 3] = diff <= 5 ? 0 : diff >= 47 ? 255 : Math.round((diff - 5) * 255 / 42)
}
await sharp(pixels, { raw }).resize(256).blur(0.65).png({ palette: true, colours: 64, dither: 0 })
  .toFile('public/img/brand/somi-o.png')
