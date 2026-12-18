// Offentlig resepsjonist: svarer bare ut fra publisert nettsideinnhold (behandlingstekster,
// prisliste, kontaktinfo). Ingen KI-modell, ingen kundedata, ingen individuelle medisinske råd.
// Booking skjer i bookingsystemet; vi påstår ingen bookingintegrasjon.
import type { Payload } from 'payload'
import { behandlingerData } from '@/lib/content/behandlinger'
import { readPrices, type PriceCategory } from './prices'
import { getCmsTreatmentDoc } from './treatments'

export const BOOKING_URL = 'https://somi.bestille.no/OnCust2/#!/'
const SITE = 'https://somiklinikken.no'

export type Context = { pageType: 'treatment' | 'other'; slug?: string }
export type Treatment = {
  slug: string
  title: string
  tagline?: string
  heroDesc?: string
  hvaSer?: string
  hvemPasser?: string
  steps?: string[]
  foer?: string[]
  etter?: string[]
  under?: string
  faq?: { q: string; a: string }[]
}
export type ReceptionData = {
  treatment?: Treatment
  prices: PriceCategory[]
  contact: { phone?: string; email?: string; hours?: string; address?: string }
}
export type Reply = {
  reply: string
  links: { label: string; url: string }[]
  handoff: boolean
  topic: string
}

const MAX_MESSAGE = 500
const norm = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9æøå\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()

const MEDICAL =
  /allergi|gravid|ammer|blodfortynn|medisin|diagnos|sykdom|kreft|diabet|eksem|psoriasis|infeksjon|betenn|bivirkning|risiko|farlig|symptom|utslett|foflekk|føflekk|jeg har |min hud|mitt |passer (det|den) for meg|trygt for meg|anbefal(er)? du|bor jeg|bør jeg/
const INTENTS: [string, RegExp][] = [
  ['booking', /book|bestill|ledig(e)? time|timeavtale|reserver|avtale en time|time hos/],
  ['price', /pris|koster|kostnad|hva koster|betale|\bkr\b/],
  ['duration', /hvor lenge|varighet|tid tar|tar det|minutter|timer\b|hvor lang tid/],
  ['prep', /forbered|for behandling|for timen|for du kommer|unnga for|for behandlingen/],
  ['aftercare', /etter behandling|etterpa|etterbehandling|ta vare|stell|heling|etter timen/],
  ['process', /hvordan foregar|hvordan gar|hva skjer|slik foregar|prosess|steg|gjennomf/],
  ['who', /hvem passer|passer den for|passer behandlingen|for hvem/],
  ['what', /hva er|forklar|hva innebar|hva gjor|om behandlingen|fortell/],
  ['contact', /telefon|ring |e-?post|apningstid|adresse|hvor ligger|kontakt|snakke med|treffe/],
]

export function intentsOf(message: string): string[] {
  const n = norm(message)
  return INTENTS.filter(([, re]) => re.test(n)).map(([k]) => k)
}
export const needsHuman = (message: string) =>
  MEDICAL.test(norm(message)) || MEDICAL.test(message.toLowerCase())

const STOP = new Set([
  'behandling',
  'sandnes',
  'hos',
  'med',
  'for',
  'og',
  'av',
  'til',
  'den',
  'det',
  'som',
  'hva',
  'koster',
  'pris',
  'hvor',
  'lenge',
  'tar',
])
const tokens = (s: string) =>
  norm(s)
    .split(' ')
    .filter((t) => t.length >= 4 && !STOP.has(t))

export function matchPrices(cats: PriceCategory[], text: string, limit = 6) {
  const want = new Set(tokens(text))
  if (!want.size) return []
  return cats
    .flatMap((c) => c.items.map((i) => ({ cat: c.title, ...i })))
    .map((i) => ({
      i,
      score: tokens(`${i.name} ${i.short ?? ''}`).filter((t) => want.has(t)).length,
    }))
    .filter((x) => x.score > 0 && (x.i.price || x.i.duration))
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((x) => x.i)
}

const bullets = (xs: string[] | undefined, max = 6) =>
  (xs ?? [])
    .slice(0, max)
    .map((x) => `• ${x}`)
    .join('\n')
const contactLines = (c: ReceptionData['contact']) =>
  [
    c.phone && `Telefon: ${c.phone}`,
    c.email && `E-post: ${c.email}`,
    c.hours && `Åpningstider: ${c.hours}`,
    c.address && `Adresse: ${c.address}`,
  ]
    .filter(Boolean)
    .join('\n')

const handoff = (data: ReceptionData, lead: string, topic: string): Reply => ({
  reply: [lead, contactLines(data.contact)].filter(Boolean).join('\n\n'),
  links: [
    { label: 'Gratis konsultasjon', url: `${SITE}/behandlinger/gratis-konsultasjon` },
    { label: 'Book time', url: BOOKING_URL },
  ],
  handoff: true,
  topic,
})

/** Svarer ut fra publiserte data. Ren funksjon: ingen nettverk eller database. */
export function respond(messageRaw: string, data: ReceptionData): Reply {
  const message = messageRaw.trim().slice(0, MAX_MESSAGE)
  const t = data.treatment
  const turl = t ? { label: t.title, url: `${SITE}/behandlinger/${t.slug}` } : null
  const withT = (links: Reply['links'] = []) => (turl ? [turl, ...links] : links)

  if (needsHuman(message))
    return handoff(
      data,
      'Det er et spørsmål som avhenger av deg og din situasjon, og det kan jeg ikke svare på. Vi gir ingen individuelle medisinske råd her. Book en gratis konsultasjon, så vurderer vi det sammen med deg.',
      'handoff-medical',
    )

  const intents = intentsOf(message)

  if (intents.includes('booking'))
    return {
      reply:
        'Du bestiller time i bookingsystemet vårt. Jeg kan ikke booke for deg eller se ledige tider herfra, men lenken tar deg dit.',
      links: [{ label: 'Book time', url: BOOKING_URL }, ...withT()],
      handoff: false,
      topic: 'booking',
    }

  if (intents.includes('price') || intents.includes('duration')) {
    const found = matchPrices(data.prices, t ? `${t.title} ${message}` : message)
    if (found.length) {
      const wantPrice = intents.includes('price')
      const lines = found.map((i) => {
        const bits = [
          wantPrice && i.price,
          intents.includes('duration') && i.duration && `varighet ${i.duration}`,
        ]
        return `• ${i.name}: ${bits.filter(Boolean).join(', ') || [i.price, i.duration].filter(Boolean).join(', ')}`
      })
      return {
        reply: `Slik står det i prislisten vår:\n${lines.join('\n')}\n\nEndelig pris og tid bekreftes ved booking eller i konsultasjon.`,
        links: [{ label: 'Prisliste', url: `${SITE}/priser` }, ...withT()],
        handoff: false,
        topic: intents.includes('price') ? 'price' : 'duration',
      }
    }
    return {
      reply:
        'Jeg fant ikke en eksakt pris eller varighet for dette. Se hele prislisten, eller ta kontakt så hjelper vi deg.',
      links: [{ label: 'Prisliste', url: `${SITE}/priser` }, ...withT()],
      handoff: false,
      topic: 'price-not-found',
    }
  }

  if (intents.includes('contact')) {
    const lines = contactLines(data.contact)
    return lines
      ? {
          reply: lines,
          links: [{ label: 'Book time', url: BOOKING_URL }],
          handoff: false,
          topic: 'contact',
        }
      : handoff(
          data,
          'Ta kontakt via bookingsiden eller nettsiden, så hjelper vi deg videre.',
          'contact',
        )
  }

  if (t) {
    const sections: [string, string, string | undefined][] = [
      ['prep', 'Før behandlingen', bullets(t.foer)],
      ['aftercare', 'Etter behandlingen', bullets(t.etter)],
      ['process', 'Slik foregår behandlingen', bullets(t.steps)],
      ['who', 'Hvem passer den for?', t.hvemPasser],
      ['what', `Om ${t.title}`, t.hvaSer || t.heroDesc],
    ]
    for (const [intent, heading, body] of sections)
      if (intents.includes(intent) && body?.trim())
        return {
          reply: `${heading}:\n${body.trim()}\n\nDette er generell informasjon fra nettsiden vår, ikke individuell rådgivning.`,
          links: withT(),
          handoff: false,
          topic: intent,
        }
    // Vanlige spørsmål på siden
    const words = new Set(tokens(message))
    const hit = (t.faq ?? [])
      .map((f) => ({ f, score: tokens(f.q).filter((w) => words.has(w)).length }))
      .filter((x) => x.score >= 1)
      .sort((a, b) => b.score - a.score)[0]
    if (hit)
      return { reply: `${hit.f.q}\n${hit.f.a}`, links: withT(), handoff: false, topic: 'faq' }
  }

  if (t)
    return {
      reply: `${t.heroDesc || t.tagline || t.title}\n\nDu kan spørre meg om pris, varighet, forberedelser, etterbehandling eller hvordan behandlingen foregår.`,
      links: withT(),
      handoff: false,
      topic: 'overview',
    }
  return handoff(
    data,
    'Jeg kan svare på pris, varighet, forberedelser og hvordan behandlingene foregår. Åpne en behandlingsside og spør derfra, eller ta kontakt.',
    'unknown',
  )
}

// ---------- Forespørsel, rate limit og datalasting ----------
export function parseRequest(body: unknown): { message: string; context: Context } {
  if (!body || typeof body !== 'object' || Array.isArray(body))
    throw new Error('Ugyldig forespørsel.')
  const b = body as {
    message?: unknown
    context?: { pageType?: unknown; slug?: unknown; canonicalUrl?: unknown }
  }
  if (typeof b.message !== 'string' || !b.message.trim() || b.message.length > MAX_MESSAGE)
    throw new Error(`Skriv en melding på maks ${MAX_MESSAGE} tegn.`)
  const c = b.context ?? {}
  if (c.pageType !== 'treatment') return { message: b.message, context: { pageType: 'other' } }
  const slug = typeof c.slug === 'string' ? c.slug : ''
  if (!/^[a-z0-9-]{1,80}$/.test(slug)) throw new Error('Ugyldig behandling.')
  if (c.canonicalUrl !== undefined) {
    let u: URL
    try {
      u = new URL(String(c.canonicalUrl))
    } catch {
      throw new Error('Ugyldig adresse.')
    }
    const host = u.hostname.replace(/^www\./, '')
    if (host !== 'somiklinikken.no' || u.pathname.replace(/\/$/, '') !== `/behandlinger/${slug}`)
      throw new Error('Adressen stemmer ikke med behandlingen.')
  }
  return { message: b.message, context: { pageType: 'treatment', slug } }
}

export function makeRateLimiter(max: number, windowMs: number, now: () => number = Date.now) {
  const hits = new Map<string, { n: number; reset: number }>()
  return (key: string): boolean => {
    const t = now()
    if (hits.size > 5000) for (const [k, v] of hits) if (v.reset < t) hits.delete(k)
    const h = hits.get(key)
    if (!h || h.reset < t) {
      hits.set(key, { n: 1, reset: t + windowMs })
      return true
    }
    h.n += 1
    return h.n <= max
  }
}

/** Slår opp publisert innhold. Utkast/arkiverte behandlinger gir ingen behandlingskontekst. */
export async function loadReceptionData(payload: Payload, ctx: Context): Promise<ReceptionData> {
  let treatment: Treatment | undefined
  if (ctx.pageType === 'treatment' && ctx.slug) {
    const base = behandlingerData[ctx.slug]
    const cms = await getCmsTreatmentDoc(payload, ctx.slug)
    if (!(cms && cms.status !== 'published')) {
      const merged = { ...(base ?? {}), ...(cms?.editable ?? {}) } as Partial<Treatment>
      if (merged.title) treatment = { ...merged, slug: ctx.slug, title: merged.title }
    }
  }
  const prices = await readPrices(payload)
    .then((p) => p.categories)
    .catch(() => [])
  const footer = (await payload.findGlobal({ slug: 'footer', depth: 0 }).catch(() => null)) as {
    phone?: string
    email?: string
    hours?: string
    address?: string
  } | null
  return {
    treatment,
    prices,
    contact: {
      phone: footer?.phone,
      email: footer?.email,
      hours: footer?.hours,
      address: footer?.address,
    },
  }
}
