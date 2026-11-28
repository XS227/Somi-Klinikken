import crypto from 'crypto'
import { behandlingerData } from '@/lib/content/behandlinger'
import { PanelError, requireCapability, type StaffContext } from './server'
import {
  TREATMENT_LIST_FIELDS,
  TREATMENT_TEXT_FIELDS,
  toCmsData,
  toEditable,
  validateChanges,
  type TreatmentEditable,
} from './treatments'

const TTL_MS = 30 * 60 * 1000
const hash = (t: string) => crypto.createHash('sha256').update(t).digest('hex')
const who = (ctx: StaffContext) => ctx.user.name || ctx.user.email || String(ctx.user.id)
const LABELS: Record<string, string> = {
  ...Object.fromEntries(Object.entries(TREATMENT_TEXT_FIELDS).map(([k, v]) => [k, v.label])),
  ...Object.fromEntries(Object.entries(TREATMENT_LIST_FIELDS).map(([k, v]) => [k, v.label])),
  faq: 'Vanlige spørsmål',
  introPoints: 'Hovedpunkter',
}

function str(args: Record<string, unknown>, key: string, max: number, optional = false) {
  const v = args[key]
  if (optional && (v === undefined || v === null || v === '')) return ''
  if (typeof v !== 'string' || !v.trim() || v.length > max)
    throw new PanelError(`Ugyldig eller manglende felt: ${key}`)
  return v.trim()
}
// Fjerner e-post og telefonnummer, så kundedata ikke havner hos utvikleren (GitHub).
const scrub = (s: string) =>
  s
    .replace(/[\w.+-]+@[\w-]+\.[\w.-]+/g, '[e-post fjernet]')
    .replace(/(?:\+47[\s-]?)?\d(?:[\s-]?\d){7,}/g, '[telefon fjernet]')

async function createPending(ctx: StaffContext, kind: string, payload: unknown) {
  const token = crypto.randomBytes(12).toString('hex')
  // Rydd opp i utløpte bekreftelser.
  await ctx.payload.delete({
    collection: 'somi-pending-actions',
    where: { expiresAt: { less_than: new Date().toISOString() } },
    overrideAccess: true,
  })
  await ctx.payload.create({
    collection: 'somi-pending-actions',
    overrideAccess: true,
    data: {
      tokenHash: hash(token),
      actor: String(ctx.user.id),
      kind,
      payload: payload as Record<string, unknown>,
      expiresAt: new Date(Date.now() + TTL_MS).toISOString(),
    },
  })
  return token
}

async function takePending(ctx: StaffContext, kind: string, token: string) {
  if (!/^[a-f0-9]{24}$/.test(token)) throw new PanelError('Ugyldig bekreftelseskode.')
  const found = await ctx.payload.find({
    collection: 'somi-pending-actions',
    where: { tokenHash: { equals: hash(token) } },
    limit: 1,
    overrideAccess: true,
  })
  const p = found.docs[0] as unknown as
    | { id: string; actor: string; kind: string; payload: unknown; expiresAt: string }
    | undefined
  if (!p || p.actor !== String(ctx.user.id) || p.kind !== kind)
    throw new PanelError('Fant ingen ventende forhåndsvisning. Lag en ny forhåndsvisning.')
  await ctx.payload.delete({ collection: 'somi-pending-actions', id: p.id, overrideAccess: true })
  if (Date.parse(p.expiresAt) < Date.now())
    throw new PanelError('Forhåndsvisningen er utløpt (30 min). Lag en ny.')
  return p.payload
}

async function findTreatment(ctx: StaffContext, slug: string) {
  const found = await ctx.payload.find({
    collection: 'behandlinger',
    where: { slug: { equals: slug } },
    limit: 1,
    depth: 0,
    overrideAccess: true,
  })
  return found.docs[0] as unknown as
    | (Record<string, unknown> & { id: string; slug: string; title: string; meta?: { title?: string; description?: string } })
    | undefined
}

function pick(e: TreatmentEditable, keys: string[]) {
  const out: Record<string, unknown> = {}
  for (const k of keys) out[k] = (e as Record<string, unknown>)[k] ?? null
  return out
}

export const contentToolNames = new Set([
  'list_treatments',
  'treatment_details',
  'treatment_update',
  'content_changes',
  'undo_content_change',
  'request_change',
  'list_change_requests',
])

export async function callContentTool(ctx: StaffContext, name: string, args: Record<string, unknown>) {
  const { payload } = ctx

  if (name === 'list_treatments') {
    const found = await payload.find({
      collection: 'behandlinger',
      limit: 100,
      depth: 0,
      overrideAccess: true,
      select: { slug: true, title: true, updatedAt: true },
      sort: 'title',
    })
    return {
      treatments: found.docs.map((d) => ({
        slug: d.slug,
        title: d.title,
        url: `https://somiklinikken.no/behandlinger/${d.slug}`,
        updatedAt: d.updatedAt,
      })),
      note: 'Profhilo og vippeløft har egne sider som foreløpig endres via ønske til utvikler.',
    }
  }

  if (name === 'treatment_details') {
    const slug = str(args, 'slug', 80)
    const doc = await findTreatment(ctx, slug)
    if (!doc) throw new PanelError('Fant ikke behandlingen. Bruk list_treatments for riktig slug.')
    return {
      slug,
      url: `https://somiklinikken.no/behandlinger/${slug}`,
      editableFields: LABELS,
      current: toEditable(doc as never),
      notEditableHere:
        'Bilder, video, før/etter-bilder, priser og oppsett endres av utvikler. Bruk request_change.',
    }
  }

  if (name === 'treatment_update') {
    requireCapability(ctx, 'content')
    const token = str(args, 'confirm_token', 40, true)
    if (token) {
      const p = (await takePending(ctx, 'treatment_update', token)) as {
        docId: string
        slug: string
        changes: TreatmentEditable
        fields: string[]
        beforeUpdatedAt: string
      }
      const doc = await findTreatment(ctx, p.slug)
      if (!doc || String(doc.id) !== p.docId) throw new PanelError('Behandlingen finnes ikke lenger.')
      if (String(doc.updatedAt) !== p.beforeUpdatedAt)
        throw new PanelError('Siden er endret av noen andre siden forhåndsvisningen. Lag en ny forhåndsvisning.')
      const before = pick(toEditable(doc as never), p.fields)
      await payload.update({
        collection: 'behandlinger',
        id: doc.id,
        user: ctx.user,
        overrideAccess: false,
        data: toCmsData(p.changes, doc.meta),
      })
      const change = await payload.create({
        collection: 'somi-content-changes',
        overrideAccess: true,
        data: {
          summary: `${doc.title}: ${p.fields.map((f) => LABELS[f] || f).join(', ')}`,
          resource: 'behandlinger',
          docId: String(doc.id),
          slug: p.slug,
          fields: p.fields,
          before,
          after: pick(p.changes, p.fields),
          actor: String(ctx.user.id),
          actorName: who(ctx),
          status: 'applied',
        },
      })
      return {
        saved: true,
        change_id: change.id,
        url: `https://somiklinikken.no/behandlinger/${p.slug}`,
        note: 'Lagret og publisert. Siden oppdateres innen kort tid. Endringen kan angres med undo_content_change.',
      }
    }
    const slug = str(args, 'slug', 80)
    let changes: TreatmentEditable
    try {
      changes = validateChanges(args.changes)
    } catch (e) {
      throw new PanelError((e as Error).message)
    }
    const doc = await findTreatment(ctx, slug)
    if (!doc) throw new PanelError('Fant ikke behandlingen. Bruk list_treatments for riktig slug.')
    const fields = Object.keys(changes)
    const current = toEditable(doc as never)
    const preview = fields.map((f) => ({
      field: f,
      label: LABELS[f] || f,
      before: (current as Record<string, unknown>)[f] ?? null,
      after: (changes as Record<string, unknown>)[f],
    }))
    const confirm_token = await createPending(ctx, 'treatment_update', {
      docId: String(doc.id),
      slug,
      changes,
      fields,
      beforeUpdatedAt: String(doc.updatedAt),
    })
    return {
      preview,
      treatment: doc.title,
      url: `https://somiklinikken.no/behandlinger/${slug}`,
      confirm_token,
      expires_in_minutes: 30,
      next:
        'Vis endringen (før → etter) for medarbeideren. Lagre først når hen sier ja: kall treatment_update med bare confirm_token.',
    }
  }

  if (name === 'content_changes') {
    requireCapability(ctx, 'content')
    const found = await payload.find({
      collection: 'somi-content-changes',
      sort: '-createdAt',
      limit: 15,
      depth: 0,
      overrideAccess: true,
    })
    return found.docs.map((c) => ({
      change_id: c.id,
      summary: c.summary,
      status: c.status,
      by: c.actorName,
      at: c.createdAt,
      slug: c.slug,
    }))
  }

  if (name === 'undo_content_change') {
    requireCapability(ctx, 'content')
    const token = str(args, 'confirm_token', 40, true)
    const changeId = token
      ? String(((await takePending(ctx, 'undo_content_change', token)) as { changeId: string }).changeId)
      : str(args, 'change_id', 40)
    const change = (await payload
      .findByID({ collection: 'somi-content-changes', id: changeId, overrideAccess: true, depth: 0 })
      .catch(() => null)) as null | {
      id: string
      docId: string
      slug: string
      summary: string
      fields: string[]
      before: Record<string, unknown>
      after: Record<string, unknown>
      status: string
    }
    if (!change) throw new PanelError('Fant ikke endringen. Bruk content_changes.')
    if (change.status === 'undone') throw new PanelError('Endringen er allerede angret.')
    const doc = await findTreatment(ctx, change.slug)
    if (!doc) throw new PanelError('Behandlingen finnes ikke lenger.')
    const current = pick(toEditable(doc as never), change.fields)
    const changedSince = change.fields.filter(
      (f) => JSON.stringify(current[f] ?? null) !== JSON.stringify(change.after[f] ?? null),
    )
    if (!token) {
      const confirm_token = await createPending(ctx, 'undo_content_change', { changeId: change.id })
      return {
        summary: change.summary,
        restore: change.fields.map((f) => ({ label: LABELS[f] || f, now: current[f], restoreTo: change.before[f] })),
        warning: changedSince.length
          ? `Feltene ${changedSince.map((f) => LABELS[f] || f).join(', ')} er endret igjen etterpå. Angring overskriver også den senere endringen.`
          : undefined,
        confirm_token,
        next: 'Vis hva som gjenopprettes. Angre først når medarbeideren sier ja: kall undo_content_change med bare confirm_token.',
      }
    }
    const restore: TreatmentEditable = {}
    for (const f of change.fields) {
      const v = change.before[f]
      ;(restore as Record<string, unknown>)[f] = v === null ? (Array.isArray(change.after[f]) ? [] : undefined) : v
    }
    await payload.update({
      collection: 'behandlinger',
      id: doc.id,
      user: ctx.user,
      overrideAccess: false,
      data: toCmsData(restore, doc.meta),
    })
    await payload.update({
      collection: 'somi-content-changes',
      id: change.id,
      overrideAccess: true,
      data: { status: 'undone', undoneAt: new Date().toISOString(), undoneByName: who(ctx) },
    })
    return { undone: true, summary: change.summary, url: `https://somiklinikken.no/behandlinger/${change.slug}` }
  }

  if (name === 'request_change') {
    const token = str(args, 'confirm_token', 40, true)
    if (token) {
      const p = (await takePending(ctx, 'request_change', token)) as {
        title: string
        description: string
        page: string
      }
      const doc = await payload.create({
        collection: 'somi-change-requests',
        user: ctx.user,
        overrideAccess: false,
        data: { title: p.title, description: p.description, page: p.page || undefined },
      })
      return {
        sent: true,
        request_id: doc.id,
        note: 'Ønsket er registrert og blir en oppgave hos utvikleren innen få minutter. Status vises med list_change_requests.',
      }
    }
    const title = scrub(str(args, 'title', 120))
    const description = scrub(str(args, 'description', 4000))
    const page = scrub(str(args, 'page', 300, true))
    const confirm_token = await createPending(ctx, 'request_change', { title, description, page })
    return {
      preview: { title, description, page: page || null },
      confirm_token,
      next: 'Vis ønsket for medarbeideren. Send først når hen sier ja: kall request_change med bare confirm_token.',
    }
  }

  if (name === 'list_change_requests') {
    const found = await payload.find({
      collection: 'somi-change-requests',
      user: ctx.user,
      overrideAccess: false,
      sort: '-createdAt',
      limit: 15,
      depth: 0,
    })
    const label: Record<string, string> = {
      venter: 'Venter på oversending',
      sendt: 'Hos utvikler',
      ferdig: 'Ferdig',
      feil: 'Feil ved oversending',
    }
    return found.docs.map((r) => ({
      title: r.title,
      status: label[String(r.status)] || r.status,
      task: r.githubNumber ? `#${r.githubNumber}` : null,
      at: r.createdAt,
    }))
  }

  throw new PanelError('Ukjent SOMI-verktøy.')
}

export const knownTreatmentSlugs = () => Object.keys(behandlingerData)
