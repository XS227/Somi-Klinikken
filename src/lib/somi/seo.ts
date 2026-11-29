import { readFile, stat } from 'fs/promises'

// Snapshot written every 30 min by setaei-somi-seo-publish.timer (Google Search Console API).
// Only SOMI's own data is in this file.
const SEO_PATH = process.env.SOMI_SEO_DATA_PATH || '/var/www/somi-seo-command/data/latest.json'

export type SeoKeyword = {
  query: string
  clicks: number
  impressions: number
  position: number | null
  ctr?: number | null
  group?: string
}
export type SeoFocus = {
  order: number
  name: string
  query: string
  page: string
  position: number | null
  clicks: number | null
  impressions: number | null
  dataState: string
}
export type SeoMover = {
  item: string
  pos_now: number
  pos_prev: number
  delta: number
  impr_now: number
  clicks_now: number
}
export type SeoAction = { title: string; why: string; type: string; status: string; url?: string }
export type SeoSnapshot = {
  generatedAt: string
  lastSync: string
  latestDay: string
  period: { from: string; to: string }
  metrics: { clicks: number; impressions: number; ctr: number; position: number }
  comparison: {
    priorPeriod: { from: string; to: string }
    clicksChangePct: number | null
    impressionsChangePct: number | null
    ctrChangePoints: number | null
    positionChange: number | null
  }
  daily: { date: string; clicks: number; impressions: number; position: number }[]
  keywords: SeoKeyword[]
  focus: SeoFocus[]
  rankingMovers: { up: SeoMover[]; down: SeoMover[] }
  pages: { url: string; clicks: number; impressions: number; position: number }[]
  actions: SeoAction[]
  bands: Record<string, number>
  disclaimer: string
}

export type SeoResult =
  | { ok: true; data: SeoSnapshot; ageMinutes: number }
  | { ok: false; reason: string }

/** Keep numeric recommendations tied to the same snapshot as the focus table. */
export function refreshSeoActions(data: Pick<SeoSnapshot, 'actions' | 'focus'>): SeoAction[] {
  const format = (n: number) => n.toLocaleString('nb-NO', { maximumFractionDigits: 2 })
  return (data.actions || []).map((action) => {
    const query = action.title === 'Prioriter hudpleie i Sandnes'
      ? 'hudpleie sandnes'
      : action.title === 'Styrk siden om permanent makeup'
        ? 'permanent sminke'
        : null
    if (!query) return action
    const row = (data.focus || []).find((f) => f.query.trim().toLowerCase() === query)
    const impressions = row?.impressions
    const clicks = row?.clicks
    const position = row?.position
    const parts = [
      impressions == null ? 'visninger: mangler data' : format(impressions) + ' visninger',
      clicks == null ? 'klikk: mangler data' : format(clicks) + ' klikk',
      position == null ? 'posisjon: mangler data' : 'snittposisjon ' + format(position),
    ]
    return { ...action, why: '«' + query + '»: ' + parts.join(', ') + ' i perioden.' }
  })
}

export async function loadSeo(): Promise<SeoResult> {
  try {
    const [raw, info] = await Promise.all([readFile(SEO_PATH, 'utf8'), stat(SEO_PATH)])
    const data = JSON.parse(raw) as SeoSnapshot
    if (!data?.metrics || !Array.isArray(data.keywords)) return { ok: false, reason: 'Ugyldig SEO-fil.' }
    // Merge pages that differ only by protocol/www.
    const pages = new Map<string, SeoSnapshot['pages'][number]>()
    for (const p of data.pages || []) {
      const path = p.url.replace(/^https?:\/\/(www\.)?somiklinikken\.no/, '') || '/'
      const prev = pages.get(path)
      if (!prev) pages.set(path, { ...p, url: path })
      else {
        const impressions = prev.impressions + p.impressions
        pages.set(path, {
          url: path,
          clicks: prev.clicks + p.clicks,
          impressions,
          position: impressions
            ? (prev.position * prev.impressions + p.position * p.impressions) / impressions
            : prev.position,
        })
      }
    }
    data.pages = [...pages.values()].sort((a, b) => b.clicks - a.clicks || b.impressions - a.impressions)
    data.actions = refreshSeoActions(data)
    return { ok: true, data, ageMinutes: Math.round((Date.now() - info.mtimeMs) / 60000) }
  } catch (err) {
    const code = (err as NodeJS.ErrnoException)?.code
    return {
      ok: false,
      reason:
        code === 'ENOENT'
          ? 'Fant ikke SEO-data på serveren.'
          : code === 'EACCES'
            ? 'Panelet mangler lesetilgang til SEO-data.'
            : 'Kunne ikke lese SEO-data.',
    }
  }
}

/** Compact summary for the SOMI agent and the dashboard integration card. */
export async function seoSummary() {
  const r = await loadSeo()
  if (!r.ok) return { available: false, reason: r.reason }
  const d = r.data
  return {
    available: true,
    source: 'Google Search Console',
    period: d.period,
    latestDay: d.latestDay,
    lastSync: d.lastSync,
    metrics: d.metrics,
    comparison: d.comparison,
    topKeywords: d.keywords.slice(0, 10).map(({ query, clicks, impressions, position }) => ({
      query,
      clicks,
      impressions,
      position,
    })),
    focus: d.focus.map(({ name, query, page, position, clicks, impressions }) => ({
      name,
      query,
      page,
      position,
      clicks,
      impressions,
    })),
    recommendations: d.actions,
    note: d.disclaimer,
  }
}
