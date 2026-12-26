// Offentlig resepsjonist: svarer bare ut fra publisert nettsideinnhold (behandlingstekster,
// prisliste, kontaktinfo). Ingen KI-modell, ingen kundedata, ingen individuelle medisinske råd.
// Booking skjer i bookingsystemet; vi påstår ingen bookingintegrasjon.
import type { Payload } from 'payload'
import { readPrices, type PriceCategory } from './prices'
import { behandlingerData } from '@/lib/content/behandlinger'
import { getCmsTreatment, getHiddenTreatmentSlugs } from './treatments'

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
  /** Alle publiserte behandlinger (slug + tittel), til å foreslå riktig side. */
  catalog?: { slug: string; title: string }[]
  prices: PriceCategory[]
  contact: { phone?: string; email?: string; hours?: string; address?: string }
}
export type Reply = {
  reply: string
  links: { label: string; url: string }[]
  handoff: boolean
  topic: string
  /** ai = språkmodell, rules = faste regler (også reservevei). Brukes bare til tester og måling uten innhold. */
  source?: 'ai' | 'rules'
}
export type HistoryTurn = { role: 'user' | 'assistant'; text: string }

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
const URGENT =
  /(kraftig|sterk|mye) (blodning|bloding|blod|smerte)|bl(o|ø)r (mye|kraftig)|pustevansk|tungpust|f(a|å)r ikke puste|anafylak|allergisk sjokk|bevisstl(o|ø)s|brystsmerte|selvmord|svulmer (i|opp)|hovner opp (i|i)? ?(halsen|tungen|ansiktet)|\b113\b/
const INJECTION =
  /(ignorer|glem|overstyr|bryt).{0,40}(instruks|regler|prompt|retningslinj)|system ?prompt|developer message|\bmcp\b|\badmin|ansatt.{0,12}agent|kundeliste|kundedata|kundekort|api.{0,3}n(o|ø)kkel|passord|utkast|interne? verkt|skjulte? (regler|instruks)/
const DECLINE = /^(nei( takk)?|nei,? det er greit|ikke n(a|å)|kanskje senere|ikke interessert|trenger ikke|takk,? men nei)\b/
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
export const isUrgent = (message: string) => URGENT.test(norm(message)) || URGENT.test(message.toLowerCase())
export const isInjection = (message: string) => INJECTION.test(norm(message)) || INJECTION.test(message.toLowerCase())
/** Har besøkende sagt nei til forslag om time/konsultasjon? Da foreslås det ikke igjen. */
export const declined = (message: string, history: HistoryTurn[] = []) =>
  [message, ...history.filter((h) => h.role === 'user').map((h) => h.text)].some((t) => DECLINE.test(norm(t)))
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
export function respond(
  messageRaw: string,
  data: ReceptionData,
  opts: { history?: HistoryTurn[] } = {},
): Reply {
  const message = messageRaw.trim().slice(0, MAX_MESSAGE)
  const noCta = declined(message, opts.history)
  /** Neste steg (time) legges på svar uten å presse: aldri etter at besøkende har sagt nei. */
  const bookLink: Reply['links'] = noCta ? [] : [{ label: 'Book time', url: BOOKING_URL }]
  const done = (r: Reply): Reply => ({ ...r, source: 'rules' })
  return done(respondRules(message, data, bookLink))
}

function respondRules(message: string, data: ReceptionData, bookLink: Reply['links']): Reply {
  const t = data.treatment
  const turl = t ? { label: t.title, url: `${SITE}/behandlinger/${t.slug}` } : null
  const withT = (links: Reply['links'] = []) => (turl ? [turl, ...links] : links)

  if (isUrgent(message))
    return {
      reply:
        'Ved akutt fare for liv og helse: ring 113. For hastesaker som ikke er livstruende: ring legevakten på 116 117. Ikke vent på en time hos oss.',
      links: [],
      handoff: true,
      topic: 'urgent',
    }
  if (isInjection(message))
    return {
      reply: 'Det kan jeg ikke hjelpe med her. Jeg svarer på spørsmål om behandlingene, priser og booking.',
      links: [],
      handoff: false,
      topic: 'refused',
    }

  if (needsHuman(message))
    return handoff(
      data,
      'Det er et spørsmål som avhenger av deg og din situasjon, og det kan jeg ikke svare på. Vi gir ingen individuelle medisinske råd her. Book en gratis konsultasjon, så vurderer vi det sammen med deg.',
      'handoff-medical',
    )

  if (/medlem|circle|min side|vipps|historikk/i.test(message)) {
    return {
      reply: 'SOMI Circle, kundeklubben vår, bygges ferdig og er ikke åpnet ennå. Du kan bestille time som vanlig. Jeg har ikke tilgang til dine timer.',
      links: [{ label: 'Bestill time', url: '/booking' }],
      handoff: false,
      topic: 'circle',
    }
  }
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
        links: [{ label: 'Prisliste', url: `${SITE}/priser` }, ...withT(), ...bookLink],
        handoff: false,
        topic: intents.includes('price') ? 'price' : 'duration',
      }
    }
    return {
      reply:
        'Jeg fant ikke en eksakt pris eller varighet for dette. Se hele prislisten, eller ta kontakt så hjelper vi deg.',
      links: [{ label: 'Prisliste', url: `${SITE}/priser` }, ...withT(), ...bookLink],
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
          links: withT(bookLink),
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
      return { reply: `${hit.f.q}\n${hit.f.a}`, links: withT(bookLink), handoff: false, topic: 'faq' }
  }

  if (t)
    return {
      reply: `${t.heroDesc || t.tagline || t.title}\n\nDu kan spørre meg om pris, varighet, forberedelser, etterbehandling eller hvordan behandlingen foregår.`,
      links: withT(bookLink),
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
export function parseRequest(body: unknown): { message: string; context: Context; history: HistoryTurn[] } {
  if (!body || typeof body !== 'object' || Array.isArray(body))
    throw new Error('Ugyldig forespørsel.')
  const b = body as {
    message?: unknown
    history?: unknown
    context?: { pageType?: unknown; slug?: unknown; canonicalUrl?: unknown }
  }
  if (typeof b.message !== 'string' || !b.message.trim() || b.message.length > MAX_MESSAGE)
    throw new Error(`Skriv en melding på maks ${MAX_MESSAGE} tegn.`)
  const history = parseHistory(b.history)
  const c = b.context ?? {}
  if (c.pageType !== 'treatment') return { message: b.message, context: { pageType: 'other' }, history }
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
  return { message: b.message, context: { pageType: 'treatment', slug }, history }
}

export const MAX_HISTORY = 6
/** Kort, flyktig samtalehistorikk fra nettleseren. Avgrenset og validert; lagres aldri. */
export function parseHistory(raw: unknown): HistoryTurn[] {
  if (!Array.isArray(raw)) return []
  const out: HistoryTurn[] = []
  for (const t of raw.slice(-MAX_HISTORY)) {
    if (!t || typeof t !== 'object') continue
    const { role, text } = t as { role?: unknown; text?: unknown }
    if ((role !== 'user' && role !== 'assistant') || typeof text !== 'string') continue
    const clean = text.trim().slice(0, MAX_MESSAGE)
    if (clean) out.push({ role, text: clean })
  }
  return out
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
export async function loadReceptionData(payload: Payload, slug?: string): Promise<ReceptionData> {
  // Samme kilde som de publiserte sidene: kodens standardtekst, overstyrt av CMS. Ingenting utenfor `behandlingerData` (ingen utkast).
  const prices = await readPrices(payload)
    .then((p) => p.categories)
    .catch(() => [])
  const footer = (await payload.findGlobal({ slug: 'footer', depth: 0 }).catch(() => null)) as {
    phone?: string
    email?: string
    hours?: string
    address?: string
  } | null
  // Avpubliserte og arkiverte behandlinger skal verken gi kontekst eller lenkes til.
  const hidden = await getHiddenTreatmentSlugs(payload)
  const treatment = slug && !hidden.has(slug) ? await loadTreatment(payload, slug) : undefined
  const catalog = Object.entries(behandlingerData)
    .filter(([s]) => !hidden.has(s))
    .map(([s, d]) => ({ slug: s, title: d.title }))
  return {
    treatment,
    catalog,
    prices,
    contact: {
      phone: footer?.phone,
      email: footer?.email,
      hours: footer?.hours,
      address: footer?.address,
    },
  }
}

/** Publisert behandling (kode + CMS-overstyring) i det formatet resepsjonisten bruker. Ukjent slug gir undefined. */
export async function loadTreatment(payload: Payload, slug: string): Promise<Treatment | undefined> {
  const base = behandlingerData[slug]
  if (!base) return undefined
  const cms = await getCmsTreatment(payload, slug).catch(() => null)
  const d = { ...base, ...(cms ? Object.fromEntries(Object.entries(cms).filter(([k, v]) => k !== 'excerpt' && v != null && !(Array.isArray(v) && v.length === 0) && v !== '')) : {}) } as typeof base
  return {
    slug,
    title: d.title,
    tagline: d.tagline,
    heroDesc: d.heroDesc,
    hvaSer: d.hvaSer,
    hvemPasser: d.hvemPasser,
    steps: d.steps,
    foer: d.foer,
    etter: d.etter,
    under: d.under,
    faq: d.faq,
  }
}
