import 'dotenv/config'
import { getPayload } from 'payload'
import config from '../src/payload.config'
import { behandlingerData, customMetaTitles } from '../src/lib/content/behandlinger'
import { toCmsData } from '../src/lib/somi/treatments'

// Engangs-import: kopierer dagens standardtekster inn i CMS, så de kan redigeres i panelet og av SOMI.
// Eksisterende CMS-dokumenter overskrives aldri.
const payload = await getPayload({ config })
let created = 0
for (const [slug, d] of Object.entries(behandlingerData)) {
  const exists = await payload.find({ collection: 'behandlinger', where: { slug: { equals: slug } }, limit: 1, overrideAccess: true })
  if (exists.docs.length) { console.log('finnes', slug); continue }
  const meta = customMetaTitles[slug]
  await payload.create({
    collection: 'behandlinger',
    overrideAccess: true,
    context: { somiSeed: true },
    data: {
      slug,
      ...toCmsData({
        title: d.title,
        tagline: d.tagline,
        heroDesc: d.heroDesc,
        hvaSer: d.hvaSer,
        hvemPasser: d.hvemPasser,
        under: d.under,
        ...(d.ctaText ? { ctaText: d.ctaText } : {}),
        ...(meta ? { metaTitle: meta.title, metaDescription: meta.description } : {}),
        ...(d.effektMot ? { effektMot: d.effektMot } : {}),
        ...(d.fordeler ? { fordeler: d.fordeler } : {}),
        steps: d.steps,
        foer: d.foer,
        etter: d.etter,
        faq: d.faq,
        ...(d.introPoints ? { introPoints: d.introPoints } : {}),
      }),
    } as never,
  })
  created++
  console.log('opprettet', slug)
}
console.log(`Ferdig: ${created} nye behandlinger.`)
process.exit(0)
