// Plan, kalender og FAQ-livssyklus for SOMI-agenten (fase 1a av SI Core-matrisen).
// Alle endringer går via forhåndsvisning + bekreftelseskode (confirm_token), versjonskontroll
// på updatedAt og audit via collection-hooks. Ingenting slettes: «slett» betyr arkivering som
// kan gjenopprettes.
import { createPending, takePending } from './pending'
import { PanelError, type StaffContext } from './server'

export const planningToolNames = new Set([
  'project_plan_get',
  'task_manage',
  'calendar_entry_update',
  'calendar_entry_archive',
  'faq_manage',
])

const TASK_STATUS = ['planned', 'in_progress', 'waiting', 'done', 'archived'] as const
const TASK_MODULE = ['content', 'marketing', 'seo', 'operations'] as const
const CAL_STATUS = ['planned', 'done', 'cancelled'] as const
const FAQ_STATUS = ['draft', 'approved', 'archived'] as const
const FAQ_CATEGORY = [
  'clinic',
  'booking',
  'treatments',
  'aftercare',
  'marketing',
  'internal',
] as const

const ID = /^[a-f\d]{24}$/i
const unsafe = /<\s*script|javascript:/i

function text(v: unknown, field: string, max: number, required = false) {
  if (typeof v !== 'string' || v.length > max || unsafe.test(v) || (required && !v.trim()))
    throw new PanelError(`Ugyldig eller manglende felt: ${field}`)
  return v.trim()
}
function oneOf<T extends string>(v: unknown, field: string, allowed: readonly T[]): T {
  if (typeof v !== 'string' || !allowed.includes(v as T))
    throw new PanelError(`${field} må være en av: ${allowed.join(', ')}`)
  return v as T
}
export function isoWithZone(v: unknown, field: string) {
  if (typeof v !== 'string' || !/(Z|[+-]\d{2}:\d{2})$/.test(v) || Number.isNaN(Date.parse(v)))
    throw new PanelError(
      `${field}: oppgi tidspunkt med tidssone, for eksempel 2026-12-21T10:00:00+01:00.`,
    )
  return new Date(v).toISOString()
}
function asObject(raw: unknown) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw))
    throw new PanelError('changes må være et objekt.')
  if (!Object.keys(raw).length) throw new PanelError('Ingen endringer oppgitt.')
  return raw as Record<string, unknown>
}

export function validateTaskChanges(raw: unknown) {
  const out: Record<string, unknown> = {}
  for (const [k, v] of Object.entries(asObject(raw))) {
    if (k === 'title') out.title = text(v, k, 200, true)
    else if (k === 'details') out.details = text(v, k, 2000)
    else if (k === 'status') out.status = oneOf(v, k, TASK_STATUS)
    else if (k === 'module') out.module = oneOf(v, k, TASK_MODULE)
    else if (k === 'dueAt') out.dueAt = v === null ? null : isoWithZone(v, k)
    else throw new PanelError(`Feltet «${k}» kan ikke endres her.`)
  }
  return out
}
export function validateCalendarChanges(raw: unknown) {
  const out: Record<string, unknown> = {}
  for (const [k, v] of Object.entries(asObject(raw))) {
    if (k === 'title') out.title = text(v, k, 200, true)
    else if (k === 'details') out.details = text(v, k, 2000)
    else if (k === 'status') out.status = oneOf(v, k, CAL_STATUS)
    else if (k === 'starts_at') out.startsAt = isoWithZone(v, k)
    else throw new PanelError(`Feltet «${k}» kan ikke endres her.`)
  }
  return out
}
export function validateFaqChanges(raw: unknown) {
  const out: Record<string, unknown> = {}
  for (const [k, v] of Object.entries(asObject(raw))) {
    if (k === 'question') out.question = text(v, k, 300, true)
    else if (k === 'answer') out.answer = text(v, k, 6000, true)
    else if (k === 'category') out.category = oneOf(v, k, FAQ_CATEGORY)
    else if (k === 'sourceUrl') out.sourceUrl = text(v, k, 300)
    else if (k === 'status') out.status = oneOf(v, k, FAQ_STATUS)
    else throw new PanelError(`Feltet «${k}» kan ikke endres her.`)
  }
  return out
}

type Collection = 'somi-tasks' | 'somi-calendar' | 'somi-faq'
type Plan = {
  collection: Collection
  id?: string
  data: Record<string, unknown>
  beforeUpdatedAt?: string
  summary: string
  preview: unknown
}

function str(args: Record<string, unknown>, key: string, max: number) {
  const v = args[key]
  if (v === undefined || v === null || v === '') return ''
  if (typeof v !== 'string' || v.length > max) throw new PanelError(`Ugyldig felt: ${key}`)
  return v.trim()
}
function docId(args: Record<string, unknown>) {
  const id = str(args, 'id', 40)
  if (!ID.test(id)) throw new PanelError('Oppgi eksakt id (24 tegn) fra project_plan_get.')
  return id
}

async function load(ctx: StaffContext, collection: Collection, id: string) {
  const doc = await ctx.payload
    .findByID({ collection, id, user: ctx.user, overrideAccess: false, depth: 0 })
    .catch(() => null)
  if (!doc) throw new PanelError('Fant ikke oppføringen. Bruk project_plan_get for riktig id.')
  return doc as unknown as Record<string, unknown> & { id: string; updatedAt: string }
}

function diff(before: Record<string, unknown>, after: Record<string, unknown>) {
  return Object.keys(after).map((field) => ({
    field,
    before: before[field] ?? null,
    after: after[field] ?? null,
  }))
}

// Felles flyt: uten confirm_token lages en forhåndsvisning, med token lagres den.
async function managed(
  ctx: StaffContext,
  kind: string,
  args: Record<string, unknown>,
  plan: () => Promise<Plan>,
) {
  const token = str(args, 'confirm_token', 40)
  if (!token) {
    const p = await plan()
    const confirm_token = await createPending(ctx, kind, p)
    return {
      preview: p.preview,
      confirm_token,
      expires_in_minutes: 30,
      next: `Vis forhåndsvisningen for medarbeideren. Lagre først når hen sier ja: kall ${kind} med bare confirm_token.`,
    }
  }
  const p = (await takePending(ctx, kind, token)) as Plan
  const { payload, user } = ctx
  const auth = { user, overrideAccess: false as const, depth: 0 }
  if (p.id) {
    const cur = await load(ctx, p.collection, p.id)
    if (String(cur.updatedAt) !== p.beforeUpdatedAt)
      throw new PanelError(
        'Oppføringen er endret av noen andre siden forhåndsvisningen. Lag en ny forhåndsvisning.',
      )
    await payload.update({ ...auth, collection: p.collection, id: p.id, data: p.data as never })
    return { saved: true, id: p.id, summary: p.summary }
  }
  const created = await payload.create({
    ...auth,
    collection: p.collection,
    data: p.data as never,
  })
  return { saved: true, id: created.id, summary: p.summary }
}

const names = async (ctx: StaffContext, ids: unknown[]) => {
  const uniq = [...new Set(ids.filter((i): i is string => typeof i === 'string'))]
  if (!uniq.length) return {} as Record<string, string>
  const found = await ctx.payload.find({
    collection: 'users',
    where: { id: { in: uniq } },
    limit: uniq.length,
    depth: 0,
    overrideAccess: true,
  })
  return Object.fromEntries(
    found.docs.map((u) => [String(u.id), String(u.name || u.email || u.id)]),
  )
}

export async function callPlanningTool(
  ctx: StaffContext,
  name: string,
  args: Record<string, unknown>,
) {
  const { payload, user } = ctx
  const auth = { user, overrideAccess: false as const, depth: 0 }

  if (name === 'project_plan_get') {
    const includeArchived = args.include_archived === true
    const [tasks, cal] = await Promise.all([
      payload.find({
        ...auth,
        collection: 'somi-tasks',
        where: includeArchived ? {} : { status: { not_equals: 'archived' } },
        sort: 'dueAt',
        limit: 50,
      }),
      payload.find({
        ...auth,
        collection: 'somi-calendar',
        where: {
          and: [
            { startsAt: { greater_than: new Date(Date.now() - 30 * 86400000).toISOString() } },
            ...(includeArchived ? [] : [{ status: { not_equals: 'cancelled' } }]),
          ],
        },
        sort: 'startsAt',
        limit: 50,
      }),
    ])
    const who = await names(
      ctx,
      tasks.docs.map((t) => (typeof t.assignedTo === 'object' ? t.assignedTo?.id : t.assignedTo)),
    )
    return {
      tasks: tasks.docs.map((t) => {
        const a = typeof t.assignedTo === 'object' ? t.assignedTo?.id : t.assignedTo
        return {
          id: t.id,
          title: t.title,
          details: t.details,
          status: t.status,
          module: t.module,
          dueAt: t.dueAt,
          assignedTo: a ? who[String(a)] || null : null,
          version: t.updatedAt,
        }
      }),
      calendar: cal.docs.map((c) => ({
        id: c.id,
        title: c.title,
        startsAt: c.startsAt,
        kind: c.kind,
        status: c.status,
        details: c.details,
        version: c.updatedAt,
      })),
      note: 'Bruk id herfra i task_manage, calendar_entry_update og calendar_entry_archive. Booking ligger i bookingsystemet.',
    }
  }

  if (name === 'task_manage') {
    // Ved bekreftelse sendes bare confirm_token; handlingen ligger da i den lagrede forhåndsvisningen.
    const confirming = Boolean(str(args, 'confirm_token', 40))
    const action = confirming
      ? 'update'
      : oneOf(args.action, 'action', ['create', 'update', 'archive', 'restore'] as const)
    return managed(ctx, name, args, async () => {
      if (action === 'create') {
        const data = validateTaskChanges(args.changes)
        if (!data.title) throw new PanelError('En ny oppgave trenger title.')
        if (!data.status) data.status = 'planned'
        return {
          collection: 'somi-tasks',
          data,
          summary: `Ny oppgave: ${String(data.title)}`,
          preview: { action, after: data },
        }
      }
      const id = docId(args)
      const cur = await load(ctx, 'somi-tasks', id)
      const data =
        action === 'update'
          ? validateTaskChanges(args.changes)
          : { status: action === 'archive' ? 'archived' : 'planned' }
      return {
        collection: 'somi-tasks',
        id,
        data,
        beforeUpdatedAt: String(cur.updatedAt),
        summary: `${action === 'archive' ? 'Arkiverer' : action === 'restore' ? 'Gjenoppretter' : 'Endrer'} oppgave: ${String(cur.title)}`,
        preview: { action, task: cur.title, changes: diff(cur, data) },
      }
    })
  }

  if (name === 'calendar_entry_update' || name === 'calendar_entry_archive') {
    return managed(ctx, name, args, async () => {
      const id = docId(args)
      const cur = await load(ctx, 'somi-calendar', id)
      const data =
        name === 'calendar_entry_update'
          ? validateCalendarChanges(args.changes)
          : { status: args.restore === true ? 'planned' : 'cancelled' }
      return {
        collection: 'somi-calendar',
        id,
        data,
        beforeUpdatedAt: String(cur.updatedAt),
        summary: `${name === 'calendar_entry_archive' ? (args.restore === true ? 'Gjenoppretter' : 'Avlyser') : 'Endrer'} oppføring: ${String(cur.title)}`,
        preview: { entry: cur.title, changes: diff(cur, data) },
      }
    })
  }

  if (name === 'faq_manage') {
    const confirming = Boolean(str(args, 'confirm_token', 40))
    const action = confirming
      ? 'update'
      : oneOf(args.action, 'action', ['list', 'create', 'update', 'archive', 'restore'] as const)
    if (action === 'list') {
      const found = await payload.find({
        ...auth,
        collection: 'somi-faq',
        where: args.include_archived === true ? {} : { status: { not_equals: 'archived' } },
        sort: 'question',
        limit: 100,
      })
      return found.docs.map((f) => ({
        id: f.id,
        question: f.question,
        answer: f.answer,
        category: f.category,
        status: f.status,
        version: f.updatedAt,
      }))
    }
    return managed(ctx, name, args, async () => {
      if (action === 'create') {
        const data = validateFaqChanges(args.changes)
        if (!data.question || !data.answer)
          throw new PanelError('Nytt FAQ trenger question og answer.')
        if (!data.status) data.status = 'draft'
        return {
          collection: 'somi-faq',
          data,
          summary: `Nytt FAQ: ${String(data.question)}`,
          preview: {
            action,
            after: data,
            note: 'Medisinsk innhold godkjennes faglig av riktig ansatt etter publisering. Nye FAQ starter som utkast.',
          },
        }
      }
      const id = docId(args)
      const cur = await load(ctx, 'somi-faq', id)
      const data =
        action === 'update'
          ? validateFaqChanges(args.changes)
          : { status: action === 'archive' ? 'archived' : 'draft' }
      return {
        collection: 'somi-faq',
        id,
        data,
        beforeUpdatedAt: String(cur.updatedAt),
        summary: `${action === 'archive' ? 'Arkiverer' : action === 'restore' ? 'Gjenoppretter' : 'Endrer'} FAQ: ${String(cur.question)}`,
        preview: { action, faq: cur.question, changes: diff(cur, data) },
      }
    })
  }

  throw new PanelError('Ukjent SOMI-verktøy.')
}
