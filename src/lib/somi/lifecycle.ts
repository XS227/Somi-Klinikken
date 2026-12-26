// Behandlingens livssyklus: opprett utkast, publiser, avpubliser, arkiver, gjenopprett.
// Eksisterende (indekserte) sider endrer synlighet bare SETAEI/owner. Nye sider kan redaktører
// styre. Etter publisering opprettes en oppgave for faglig gjennomgang av riktig ansatt.
import { behandlingerData } from '@/lib/content/behandlinger'
import { assertEditorialFields, makeSlug } from './governance'
import { createPending, takePending } from './pending'
import { PanelError, requireCapability, type StaffContext } from './server'
import { toCmsData, treatmentStatus, validateChanges, type TreatmentStatus } from './treatments'

export const lifecycleToolNames = new Set(['treatment_create', 'treatment_status'])

type Action = 'publish' | 'unpublish' | 'archive' | 'restore'
const ACTIONS: Action[] = ['publish', 'unpublish', 'archive', 'restore']
const BASE = 'https://somiklinikken.no'

/** Gyldige overganger. Ugyldig kombinasjon gir null. */
export function nextStatus(from: TreatmentStatus, action: Action): TreatmentStatus | null {
  if (action === 'publish') return from === 'published' ? null : 'published'
  if (action === 'unpublish') return from === 'published' ? 'draft' : null
  if (action === 'archive') return from === 'archived' ? null : 'archived'
  return from === 'archived' ? 'draft' : null // restore
}

/** Ny side kan ikke publiseres uten innhold som siden faktisk viser. */
export function missingForPublish(doc: Record<string, unknown>): string[] {
  const need: [string, string][] = [
    ['title', 'overskrift'],
    ['heroDesc', 'ingress'],
    ['hvaSer', 'hva er behandlingen'],
    ['hvemPasser', 'hvem passer den for'],
  ]
  return need
    .filter(([k]) => typeof doc[k] !== 'string' || !(doc[k] as string).trim())
    .map(([, label]) => label)
}

async function verifyUrl(url: string, expectOk: boolean): Promise<boolean | null> {
  if (process.env.VITEST) return null
  try {
    const res = await fetch(url, {
      redirect: 'manual',
      signal: AbortSignal.timeout(8000),
      headers: { 'user-agent': 'SOMI-agent-verify' },
    })
    return expectOk ? res.status === 200 : res.status === 404
  } catch {
    return null
  }
}

const str = (v: unknown, max: number) => {
  if (typeof v !== 'string' || !v.trim() || v.length > max) throw new PanelError('Ugyldig felt.')
  return v.trim()
}

async function findDoc(ctx: StaffContext, slug: string) {
  const found = await ctx.payload.find({
    collection: 'behandlinger',
    where: { slug: { equals: slug } },
    limit: 1,
    depth: 0,
    overrideAccess: true,
  })
  return found.docs[0] as unknown as
    | (Record<string, unknown> & { id: string; slug: string; title: string; updatedAt: string })
    | undefined
}

export async function callLifecycleTool(
  ctx: StaffContext,
  name: string,
  args: Record<string, unknown>,
) {
  requireCapability(ctx, 'content')
  const { payload, user } = ctx
  const owner = user.role === 'owner'
  const token = typeof args.confirm_token === 'string' ? args.confirm_token.trim() : ''
  const actor = user.name || user.email || String(user.id)

  if (name === 'treatment_create') {
    if (token) {
      const p = (await takePending(ctx, name, token)) as {
        slug: string
        data: Record<string, unknown>
      }
      if (behandlingerData[p.slug] || (await findDoc(ctx, p.slug)))
        throw new PanelError('Adressen er allerede i bruk. Lag en ny forhåndsvisning.')
      const doc = await payload.create({
        collection: 'behandlinger',
        user,
        overrideAccess: false,
        data: { ...p.data, slug: p.slug, status: 'draft' } as never,
      })
      return {
        saved: true,
        id: doc.id,
        status: 'draft',
        slug: p.slug,
        note: 'Opprettet som utkast. Siden er ikke offentlig før den publiseres med treatment_status. Bilder og video legges inn av utvikleren (request_change).',
      }
    }
    const changes = validateChanges(args.changes)
    assertEditorialFields(user, Object.keys(changes))
    if (!changes.title) throw new PanelError('En ny behandling trenger title.')
    const slug = makeSlug(changes.title)
    if (!slug) throw new PanelError('Kunne ikke lage en adresse av tittelen.')
    if (behandlingerData[slug] || (await findDoc(ctx, slug)))
      throw new PanelError(`Adressen /behandlinger/${slug} finnes allerede. Velg en annen tittel.`)
    const confirm_token = await createPending(ctx, name, { slug, data: toCmsData(changes) })
    return {
      preview: {
        title: changes.title,
        url: `${BASE}/behandlinger/${slug}`,
        fields: Object.keys(changes),
      },
      confirm_token,
      expires_in_minutes: 30,
      next: 'Vis tittel, adresse og innhold. Adressen kan ikke endres senere uten SETAEI-godkjenning. Lagre først etter tydelig ja: kall treatment_create med bare confirm_token. Siden lagres som utkast.',
    }
  }

  if (name === 'treatment_status') {
    if (token) {
      const p = (await takePending(ctx, name, token)) as {
        slug: string
        action: Action
        from: TreatmentStatus
        to: TreatmentStatus
        docId: string | null
        beforeUpdatedAt: string | null
      }
      const doc = await findDoc(ctx, p.slug)
      if ((doc ? String(doc.updatedAt) : null) !== p.beforeUpdatedAt)
        throw new PanelError(
          'Behandlingen er endret siden forhåndsvisningen. Lag en ny forhåndsvisning.',
        )
      let id = doc?.id
      if (doc)
        await payload.update({
          collection: 'behandlinger',
          id: doc.id,
          user,
          overrideAccess: false,
          data: { status: p.to } as never,
        })
      else {
        // Eksisterende kodeside uten CMS-dokument: opprett et minimalt dokument for synlighet.
        const base = behandlingerData[p.slug]
        const created = await payload.create({
          collection: 'behandlinger',
          user,
          overrideAccess: false,
          data: { title: base.title, slug: p.slug, status: p.to } as never,
        })
        id = created.id
      }
      await payload.create({
        collection: 'somi-content-changes',
        overrideAccess: true,
        data: {
          summary: `${p.slug}: synlighet ${p.from} → ${p.to}`,
          resource: 'behandlinger-status',
          docId: String(id),
          slug: p.slug,
          fields: ['status'],
          before: { status: p.from },
          after: { status: p.to },
          actor: String(user.id),
          actorName: actor,
          status: 'applied',
        },
      })
      let reviewTask: string | null = null
      if (p.to === 'published') {
        const task = await payload.create({
          collection: 'somi-tasks',
          user,
          overrideAccess: false,
          data: {
            title: `Faglig gjennomgang: ${doc?.title ?? behandlingerData[p.slug]?.title ?? p.slug}`,
            details:
              'Siden er publisert. Riktig ansatt godkjenner medisinske påstander og behandlingstekster. Hvis noe må rettes, endre med treatment_update eller avpubliser med treatment_status.',
            status: 'planned',
            module: 'content',
          } as never,
        })
        reviewTask = String(task.id)
      }
      const url = `${BASE}/behandlinger/${p.slug}`
      const verified = await verifyUrl(url, p.to === 'published')
      return {
        saved: true,
        status: p.to,
        url,
        verified,
        review_task_id: reviewTask,
        note:
          verified === null
            ? 'Lagret. Kunne ikke kontrollere den offentlige adressen akkurat nå; sjekk den manuelt.'
            : verified
              ? 'Lagret og kontrollert mot den offentlige adressen.'
              : 'Lagret, men den offentlige adressen svarte ikke som forventet ennå. Siden kan bruke noen minutter på å oppdateres (cache).',
      }
    }
    const slug = str(args.slug, 80)
    const action = args.action as Action
    if (!ACTIONS.includes(action))
      throw new PanelError(`action må være en av: ${ACTIONS.join(', ')}`)
    const isCode = Boolean(behandlingerData[slug])
    const doc = await findDoc(ctx, slug)
    if (!doc && !isCode) throw new PanelError('Fant ikke behandlingen. Bruk list_treatments.')
    if (isCode && !owner)
      throw new PanelError(
        'Denne siden er allerede indeksert i Google. Endring av synlighet forvaltes av SETAEI: bruk request_change.',
        403,
      )
    const from = doc ? treatmentStatus(doc) : 'published'
    const to = nextStatus(from, action)
    if (!to) throw new PanelError(`Kan ikke utføre «${action}» når behandlingen er «${from}».`)
    if (action === 'publish' && !isCode) {
      const missing = missingForPublish(doc ?? {})
      if (missing.length)
        throw new PanelError(`Fyll ut før publisering: ${missing.join(', ')} (treatment_update).`)
    }
    const confirm_token = await createPending(ctx, name, {
      slug,
      action,
      from,
      to,
      docId: doc ? String(doc.id) : null,
      beforeUpdatedAt: doc ? String(doc.updatedAt) : null,
    })
    return {
      preview: {
        treatment: doc?.title ?? behandlingerData[slug]?.title ?? slug,
        url: `${BASE}/behandlinger/${slug}`,
        from,
        to,
        effect:
          to === 'published'
            ? 'Siden blir offentlig og kommer i oversikt og sitemap. En oppgave for faglig gjennomgang opprettes.'
            : 'Siden blir borte for besøkende (404) og fjernes fra oversikt og sitemap. Kan gjenopprettes.',
      },
      confirm_token,
      expires_in_minutes: 30,
      next: 'Vis forhåndsvisningen. Lagre først etter tydelig ja: kall treatment_status med bare confirm_token.',
    }
  }

  throw new PanelError('Ukjent SOMI-verktøy.')
}
