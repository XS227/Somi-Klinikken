// Fase 3: SEO-lesing og forsidetekster. SEO-innstillinger (metadata, URL-er, redirects) endres ikke her;
// de går via request_change og SETAEI-godkjenning. Ingen utsendelse av kampanjer, nyhetsbrev eller annonser.
import { createPending, takePending } from './pending'
import { loadSeo } from './seo'
import { PanelError, requireCapability, type StaffContext } from './server'

export const siteToolNames = new Set(['seo_search_terms', 'home_campaign'])

const FIELDS = {
  heroTagline: { label: 'Hero – kicker', max: 120 },
  heroTitle: { label: 'Hero – overskrift', max: 160 },
  heroSubtitle: { label: 'Hero – undertekst', max: 500 },
  behandlingerSeksjonTittel: { label: 'Behandlinger-seksjon – tittel', max: 120 },
  teamSeksjonTittel: { label: 'Team-seksjon – tittel', max: 120 },
} as const
type Field = keyof typeof FIELDS

export function validateHomeChanges(raw: unknown): Partial<Record<Field, string>> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw))
    throw new PanelError('changes må være et objekt.')
  const out: Partial<Record<Field, string>> = {}
  for (const [k, v] of Object.entries(raw)) {
    const def = FIELDS[k as Field]
    if (!def)
      throw new PanelError(
        `Feltet «${k}» kan ikke endres her. Sporing, kampanjebannere og oppsett endres av SETAEI (request_change).`,
      )
    if (
      typeof v !== 'string' ||
      !v.trim() ||
      v.length > def.max ||
      /<\s*script|javascript:/i.test(v)
    )
      throw new PanelError(`${def.label}: tekst på 1–${def.max} tegn uten kode.`)
    out[k as Field] = v.trim()
  }
  if (!Object.keys(out).length) throw new PanelError('Ingen endringer oppgitt.')
  return out
}

export async function callSiteTool(ctx: StaffContext, name: string, args: Record<string, unknown>) {
  const { payload, user } = ctx

  if (name === 'seo_search_terms') {
    const limit = Math.min(Math.max(Number(args.limit) || 25, 1), 50)
    const r = await loadSeo()
    if (!r.ok) return { available: false, reason: r.reason }
    const d = r.data
    return {
      available: true,
      source: 'Google Search Console',
      period: d.period,
      latestDay: d.latestDay,
      dataAgeMinutes: r.ageMinutes,
      keywords: d.keywords.slice(0, limit),
      pages: d.pages.slice(0, limit),
      rankingMovers: {
        up: (d.rankingMovers?.up || []).slice(0, 10),
        down: (d.rankingMovers?.down || []).slice(0, 10),
      },
      note: 'Bare lesing. SEO-metadata, URL-er og redirects endres av SETAEI: bruk request_change. Bruk tallene til å foreslå innhold og bloggtemaer, ikke til å love resultater.',
    }
  }

  if (name === 'home_campaign') {
    requireCapability(ctx, 'content')
    const token = typeof args.confirm_token === 'string' ? args.confirm_token.trim() : ''
    const read = async () =>
      (await payload.findGlobal({ slug: 'homepage', depth: 0 })) as unknown as Record<
        string,
        unknown
      >
    if (!token && args.action !== 'update') {
      const doc = await read()
      return {
        fields: Object.fromEntries(
          (Object.keys(FIELDS) as Field[]).map((k) => [
            k,
            { label: FIELDS[k].label, max: FIELDS[k].max, value: doc[k] ?? null },
          ]),
        ),
        version: doc.updatedAt ?? null,
        note: 'Gjelder tekstene på forsiden. Kampanjebannere og sporing styres i kode/innstillinger av SETAEI. Dette sender ingenting til kunder.',
      }
    }
    if (token) {
      const p = (await takePending(ctx, name, token)) as {
        changes: Partial<Record<Field, string>>
        beforeUpdatedAt: string | null
        before: Record<string, unknown>
      }
      const cur = await read()
      if ((cur.updatedAt ?? null) !== p.beforeUpdatedAt)
        throw new PanelError(
          'Forsiden er endret siden forhåndsvisningen. Lag en ny forhåndsvisning.',
        )
      await payload.updateGlobal({
        slug: 'homepage',
        data: p.changes as never,
        user,
        overrideAccess: false,
        depth: 0,
      })
      await payload.create({
        collection: 'somi-content-changes',
        overrideAccess: true,
        data: {
          summary: `Forsiden: ${Object.keys(p.changes)
            .map((k) => FIELDS[k as Field].label)
            .join(', ')}`,
          resource: 'homepage',
          docId: 'homepage',
          fields: Object.keys(p.changes),
          before: p.before,
          after: p.changes,
          actor: String(user.id),
          actorName: user.name || user.email || String(user.id),
          status: 'applied',
        },
      })
      return {
        saved: true,
        url: 'https://somiklinikken.no/',
        note: 'Lagret og publisert på forsiden. Tidligere tekst står i endringsloggen (content_changes) og kan settes tilbake med home_campaign.',
      }
    }
    const changes = validateHomeChanges(args.changes)
    const cur = await read()
    const before = Object.fromEntries(Object.keys(changes).map((k) => [k, cur[k] ?? null]))
    const confirm_token = await createPending(ctx, name, {
      changes,
      beforeUpdatedAt: cur.updatedAt ?? null,
      before,
    })
    return {
      preview: Object.keys(changes).map((k) => ({
        field: FIELDS[k as Field].label,
        before: before[k],
        after: changes[k as Field],
      })),
      confirm_token,
      expires_in_minutes: 30,
      next: 'Vis før → etter. Overskriften på forsiden er også synlig i Google, så vær nøye. Lagre først etter tydelig ja: kall home_campaign med bare confirm_token.',
    }
  }

  throw new PanelError('Ukjent SOMI-verktøy.')
}
