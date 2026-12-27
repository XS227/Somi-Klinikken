import type { MetadataRoute } from 'next'
import { getPayload } from 'payload'
import config from '@payload-config'
import { behandlingerData } from '@/lib/content/behandlinger'
import { getCmsOnlyTreatments, getHiddenTreatmentSlugs } from '@/lib/somi/treatments'
import { visiblePostsWhere } from '@/lib/somi/schedule'

// Oppdateres hver time slik at nye/publiserte innlegg kommer med uten ny deploy.
export const revalidate = 3600

const BASE_URL = 'https://somiklinikken.no'

const STATIC_ROUTES = [
  '',
  '/om',
  '/behandlinger',
  '/priser',
  '/booking',
  '/resultater',
  '/gavekort',
  '/team',
  '/blogg',
  '/personvern',
]

const BEHANDLING_SLUGS = [
  'prx-t33',
  'biorepeel-cl3',
  'permanent-makeup',
  'laser-harfjerning',
  'laser-tattoo-removal',
  'fjerning-permanent-makeup',
  'injeksjonsbehandlinger',
  'profhilo',
  'medisinsk-hudpleie',
  'klassisk-hudpleie',
  'harfjerning-voks-elektrolyse',
  'gratis-konsultasjon',
  'vippeloft-sandnes',
]

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const staticEntries: MetadataRoute.Sitemap = STATIC_ROUTES.map((route) => ({
    url: `${BASE_URL}${route || '/'}`,
    changeFrequency: route === '' ? 'weekly' : 'monthly',
    priority: route === '' ? 1 : 0.7,
  }))

  let behandlingSlugs = [...BEHANDLING_SLUGS]

  let pageEntries: MetadataRoute.Sitemap = []
  let postEntries: MetadataRoute.Sitemap = []

  try {
    const payload = await getPayload({ config })

    // Utkast/arkiverte behandlinger ut, publiserte CMS-only behandlinger inn.
    const hidden = await getHiddenTreatmentSlugs(payload)
    const cmsOnly = await getCmsOnlyTreatments(payload, Object.keys(behandlingerData))
    behandlingSlugs = [
      ...BEHANDLING_SLUGS.filter((s) => !hidden.has(s)),
      ...cmsOnly.map((t) => t.slug).filter((s) => !BEHANDLING_SLUGS.includes(s)),
    ]

    const [pagesResult, postsResult] = await Promise.all([
      payload.find({ collection: 'pages', limit: 200, depth: 0 }),
      payload.find({ collection: 'posts', where: await visiblePostsWhere(payload), limit: 200, depth: 0 }),
    ])

    // 'home' er duplikat av forsiden, og resten av de statiske rutene har egne
    // page.tsx-filer (med egen metadata) som vinner over [slug]-catch-all'en.
    const reservedSlugs = new Set(['home', ...STATIC_ROUTES.filter(Boolean).map((r) => r.slice(1))])

    pageEntries = pagesResult.docs
      .filter((page) => typeof page.slug === 'string' && page.slug.length > 0 && !reservedSlugs.has(page.slug) && !page.slug.endsWith('-demo'))
      .map((page) => ({
        url: `${BASE_URL}/${page.slug}`,
        lastModified: page.updatedAt ? new Date(page.updatedAt) : undefined,
        changeFrequency: 'monthly',
        priority: 0.6,
      }))

    postEntries = postsResult.docs
      .filter((post) => typeof post.slug === 'string' && post.slug.length > 0)
      .map((post) => ({
        url: `${BASE_URL}/blogg/${post.slug}`,
        lastModified: post.updatedAt ? new Date(post.updatedAt) : undefined,
        changeFrequency: 'monthly',
        priority: 0.6,
      }))
  } catch {
    // Payload utilgjengelig ved build – gå videre med statiske ruter
  }

  const behandlingEntries: MetadataRoute.Sitemap = behandlingSlugs.map((slug) => ({
    url: `${BASE_URL}/behandlinger/${slug}`,
    changeFrequency: 'monthly',
    priority: 0.8,
  }))

  return [...staticEntries, ...behandlingEntries, ...pageEntries, ...postEntries]
}
