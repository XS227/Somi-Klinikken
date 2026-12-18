import type { Payload } from 'payload'

/** Felter SOMI (KI) og redaktører kan endre på en behandlingsside. */
export const TREATMENT_TEXT_FIELDS = {
  title: { label: 'Overskrift', max: 120 },
  excerpt: { label: 'Kort beskrivelse i oversikten', max: 300 },
  tagline: { label: 'Undertittel', max: 200 },
  heroDesc: { label: 'Ingress øverst', max: 800 },
  hvaSer: { label: 'Hva er behandlingen?', max: 2500 },
  hvemPasser: { label: 'Hvem passer den for?', max: 2500 },
  under: { label: 'Under behandlingen', max: 2500 },
  ctaText: { label: 'Tekst i bestillingsboksen', max: 600 },
  metaTitle: { label: 'SEO-tittel (Google)', max: 70 },
  metaDescription: { label: 'Meta-beskrivelse (Google)', max: 170 },
} as const
export const TREATMENT_LIST_FIELDS = {
  effektMot: { label: 'Effektiv mot', max: 300 },
  fordeler: { label: 'Fordeler', max: 400 },
  steps: { label: 'Slik foregår behandlingen', max: 500 },
  foer: { label: 'Før behandlingen', max: 500 },
  etter: { label: 'Etter behandlingen', max: 500 },
} as const
export const TREATMENT_FAQ_MAX = { q: 200, a: 1500, items: 20 }
export const TREATMENT_INTRO_MAX = { title: 120, description: 600, items: 8 }

export type TextField = keyof typeof TREATMENT_TEXT_FIELDS
export type ListField = keyof typeof TREATMENT_LIST_FIELDS

/** Redigerbar visning av en behandling (det SOMI viser og endrer). */
export type TreatmentEditable = {
  [K in TextField]?: string
} & {
  [K in ListField]?: string[]
} & {
  faq?: { q: string; a: string }[]
  introPoints?: { title: string; description: string }[]
}

type CmsDoc = Record<string, unknown> & {
  id: string | number
  slug: string
  meta?: { title?: string | null; description?: string | null } | null
}

const list = (v: unknown): string[] | undefined =>
  Array.isArray(v) && v.length
    ? v
        .map((x) => (typeof x === 'string' ? x : (x as { text?: string })?.text))
        .filter((x): x is string => typeof x === 'string' && x.trim() !== '')
    : undefined
const str = (v: unknown) => (typeof v === 'string' && v.trim() ? v : undefined)

export function toEditable(doc: CmsDoc): TreatmentEditable {
  const out: TreatmentEditable = {}
  for (const k of Object.keys(TREATMENT_TEXT_FIELDS) as TextField[]) {
    const v =
      k === 'metaTitle' ? doc.meta?.title : k === 'metaDescription' ? doc.meta?.description : doc[k]
    const s = str(v)
    if (s !== undefined) out[k] = s
  }
  for (const k of Object.keys(TREATMENT_LIST_FIELDS) as ListField[]) {
    const l = list(doc[k])
    if (l) out[k] = l
  }
  const faq = Array.isArray(doc.faq)
    ? (doc.faq as { q?: string; a?: string }[])
        .filter((f) => f?.q && f?.a)
        .map((f) => ({ q: f.q!, a: f.a! }))
    : []
  if (faq.length) out.faq = faq
  const intro = Array.isArray(doc.introPoints)
    ? (doc.introPoints as { title?: string; description?: string }[])
        .filter((f) => f?.title && f?.description)
        .map((f) => ({ title: f.title!, description: f.description! }))
    : []
  if (intro.length) out.introPoints = intro
  return out
}

/** Gjør redigerbare felter om til Payload-data. */
export function toCmsData(e: TreatmentEditable, currentMeta?: CmsDoc['meta']) {
  const data: Record<string, unknown> = {}
  for (const k of Object.keys(TREATMENT_TEXT_FIELDS) as TextField[]) {
    if (!(k in e) || k === 'metaTitle' || k === 'metaDescription') continue
    data[k] = e[k] ?? null
  }
  if ('metaTitle' in e || 'metaDescription' in e)
    data.meta = {
      title: 'metaTitle' in e ? (e.metaTitle ?? null) : (currentMeta?.title ?? null),
      description:
        'metaDescription' in e ? (e.metaDescription ?? null) : (currentMeta?.description ?? null),
    }
  for (const k of Object.keys(TREATMENT_LIST_FIELDS) as ListField[])
    if (k in e) data[k] = (e[k] || []).map((text) => ({ text }))
  if ('faq' in e) data.faq = e.faq || []
  if ('introPoints' in e) data.introPoints = e.introPoints || []
  return data
}

/** Henter CMS-versjonen av en behandling for nettsiden. Feil gir null (siden bruker da standardtekst). */
export async function getCmsTreatment(payload: Payload, slug: string) {
  try {
    const found = await payload.find({
      collection: 'behandlinger',
      where: { slug: { equals: slug } },
      limit: 1,
      depth: 0,
      overrideAccess: true,
    })
    const doc = found.docs[0] as unknown as CmsDoc | undefined
    return doc ? toEditable(doc) : null
  } catch {
    return null
  }
}

export async function getCmsExcerpts(payload: Payload): Promise<Record<string, string>> {
  try {
    const found = await payload.find({
      collection: 'behandlinger',
      limit: 100,
      depth: 0,
      overrideAccess: true,
      select: { slug: true, excerpt: true },
    })
    const out: Record<string, string> = {}
    for (const d of found.docs as unknown as { slug?: string; excerpt?: string }[])
      if (d.slug && d.excerpt?.trim()) out[d.slug] = d.excerpt
    return out
  } catch {
    return {}
  }
}

/** Validerer en endringsforespørsel fra SOMI/agent. Kaster Error med norsk melding ved feil. */
export function validateChanges(raw: unknown): TreatmentEditable {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw))
    throw new Error('changes må være et objekt.')
  const input = raw as Record<string, unknown>
  const out: TreatmentEditable = {}
  const allowed = new Set([
    ...Object.keys(TREATMENT_TEXT_FIELDS),
    ...Object.keys(TREATMENT_LIST_FIELDS),
    'faq',
    'introPoints',
  ])
  for (const key of Object.keys(input))
    if (!allowed.has(key))
      throw new Error(
        `Feltet «${key}» kan ikke endres av SOMI. Bilder, oppsett og nye seksjoner sendes som ønske til utvikleren (request_change).`,
      )
  const clean = (v: unknown, max: number, label: string) => {
    if (typeof v !== 'string') throw new Error(`${label} må være tekst.`)
    const s = v.replace(/\r\n/g, '\n').trim()
    if (!s) throw new Error(`${label} kan ikke være tom.`)
    if (s.length > max) throw new Error(`${label} kan være maks ${max} tegn.`)
    if (/<\s*script|javascript:/i.test(s)) throw new Error(`${label} inneholder ugyldig kode.`)
    return s
  }
  for (const [k, def] of Object.entries(TREATMENT_TEXT_FIELDS) as [
    TextField,
    { label: string; max: number },
  ][])
    if (k in input) out[k] = clean(input[k], def.max, def.label)
  for (const [k, def] of Object.entries(TREATMENT_LIST_FIELDS) as [
    ListField,
    { label: string; max: number },
  ][])
    if (k in input) {
      const v = input[k]
      if (!Array.isArray(v) || v.length > 20)
        throw new Error(`${def.label} må være en liste med maks 20 punkter.`)
      out[k] = v.map((x) => clean(x, def.max, def.label))
    }
  if ('faq' in input) {
    const v = input.faq
    if (!Array.isArray(v) || v.length > TREATMENT_FAQ_MAX.items)
      throw new Error(
        `Vanlige spørsmål må være en liste med maks ${TREATMENT_FAQ_MAX.items} spørsmål.`,
      )
    out.faq = v.map((f) => ({
      q: clean((f as { q?: unknown })?.q, TREATMENT_FAQ_MAX.q, 'Spørsmål'),
      a: clean((f as { a?: unknown })?.a, TREATMENT_FAQ_MAX.a, 'Svar'),
    }))
  }
  if ('introPoints' in input) {
    const v = input.introPoints
    if (!Array.isArray(v) || v.length > TREATMENT_INTRO_MAX.items)
      throw new Error(
        `Hovedpunkter må være en liste med maks ${TREATMENT_INTRO_MAX.items} punkter.`,
      )
    out.introPoints = v.map((f) => ({
      title: clean((f as { title?: unknown })?.title, TREATMENT_INTRO_MAX.title, 'Punkttittel'),
      description: clean(
        (f as { description?: unknown })?.description,
        TREATMENT_INTRO_MAX.description,
        'Punkttekst',
      ),
    }))
  }
  if (!Object.keys(out).length) throw new Error('Ingen endringer oppgitt.')
  return out
}

export type TreatmentStatus = 'published' | 'draft' | 'archived'
export const treatmentStatus = (doc: Record<string, unknown>): TreatmentStatus =>
  doc.status === 'draft' || doc.status === 'archived' ? doc.status : 'published'

/** Hele CMS-dokumentet med synlighet. Feil gir null (siden bruker da standardtekst). */
export async function getCmsTreatmentDoc(payload: Payload, slug: string) {
  try {
    const found = await payload.find({
      collection: 'behandlinger',
      where: { slug: { equals: slug } },
      limit: 1,
      depth: 0,
      overrideAccess: true,
    })
    const doc = found.docs[0] as unknown as CmsDoc | undefined
    return doc
      ? { id: String(doc.id), status: treatmentStatus(doc), editable: toEditable(doc) }
      : null
  } catch {
    return null
  }
}

/** Slugs som ikke skal vises offentlig (utkast og arkivert). */
export async function getHiddenTreatmentSlugs(payload: Payload): Promise<Set<string>> {
  try {
    const found = await payload.find({
      collection: 'behandlinger',
      where: { status: { in: ['draft', 'archived'] } },
      limit: 200,
      depth: 0,
      overrideAccess: true,
      select: { slug: true },
    })
    return new Set((found.docs as unknown as { slug?: string }[]).map((d) => d.slug || ''))
  } catch {
    return new Set()
  }
}

/** Publiserte behandlinger som bare finnes i CMS (ikke i kodens standardtekster). */
export async function getCmsOnlyTreatments(payload: Payload, codeSlugs: string[]) {
  try {
    const found = await payload.find({
      collection: 'behandlinger',
      where: {
        and: [{ status: { equals: 'published' } }, { slug: { not_in: codeSlugs } }],
      },
      limit: 100,
      depth: 0,
      overrideAccess: true,
    })
    return (found.docs as unknown as CmsDoc[]).map((d) => ({
      slug: d.slug,
      editable: toEditable(d),
    }))
  } catch {
    return []
  }
}

/** Bygger sidedata for en behandling som bare finnes i CMS. Manglende deler får trygge standardverdier. */
export function cmsOnlyToPage(e: TreatmentEditable) {
  return {
    title: e.title ?? '',
    tagline: e.tagline ?? '',
    heroDesc: e.heroDesc ?? '',
    introPoints: e.introPoints,
    hvaSer: e.hvaSer ?? '',
    effektMot: e.effektMot,
    hvemPasser: e.hvemPasser ?? '',
    fordeler: e.fordeler,
    steps: e.steps ?? [],
    foer: e.foer ?? [],
    under: e.under ?? '',
    etter: e.etter ?? [],
    faq: e.faq ?? [],
    ctaText: e.ctaText,
    metaTitle: e.metaTitle,
    metaDescription: e.metaDescription,
  }
}
