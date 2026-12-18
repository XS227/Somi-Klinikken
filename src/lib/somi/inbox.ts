// Fase 2: innboks, aktivitet, saker (interne) og interne varsler.
// Ingenting herfra sendes til kunder. Svar til kunde lagres kun som internt utkast; kundemail
// krever Khabats godkjenning. Varsler vises i panelet og agentens innboks (ingen push).
import type { Where } from 'payload'
import { createPending, takePending } from './pending'
import { can } from './access'
import { PanelError, type StaffContext } from './server'

export const inboxToolNames = new Set([
  'team_inbox',
  'my_activity',
  'list_notification_recipients',
  'notification_list',
  'notification_mark_read',
  'notification_send',
  'notification_cancel',
  'case_list',
  'read_case',
  'case_update',
  'reply_case',
])

const ID = /^[a-f\d]{24}$/i
const CASE_STATUS = ['new', 'in_progress', 'waiting', 'resolved'] as const
const unsafe = /<\s*script|javascript:/i

function text(v: unknown, field: string, max: number, required = true) {
  if (v === undefined || v === null || v === '') {
    if (required) throw new PanelError(`Mangler felt: ${field}`)
    return ''
  }
  if (typeof v !== 'string' || v.length > max || unsafe.test(v))
    throw new PanelError(`Ugyldig felt: ${field}`)
  return v.trim()
}
function id(v: unknown, field: string) {
  const s = text(v, field, 40)
  if (!ID.test(s)) throw new PanelError(`Ugyldig ${field}.`)
  return s
}
const iso = (v: unknown, field: string) => {
  if (typeof v !== 'string' || !/(Z|[+-]\d{2}:\d{2})$/.test(v) || Number.isNaN(Date.parse(v)))
    throw new PanelError(
      `${field}: oppgi tidspunkt med tidssone, for eksempel 2026-12-21T09:00:00+01:00.`,
    )
  return new Date(v).toISOString()
}
const rel = (v: unknown): string | null =>
  v && typeof v === 'object'
    ? String((v as { id?: unknown }).id ?? '') || null
    : v
      ? String(v)
      : null

/** Varsler som er leverte til brukeren: ikke avbrutt og tidspunktet er nådd. */
export const deliveredFor = (userId: string, now = new Date()): Where => ({
  and: [
    { recipient: { equals: userId } },
    { status: { not_equals: 'cancelled' } },
    { sendAt: { less_than_equal: now.toISOString() } },
  ],
})

async function activeUsers(ctx: StaffContext) {
  const found = await ctx.payload.find({
    collection: 'users',
    where: { active: { not_equals: false } },
    limit: 100,
    depth: 0,
    overrideAccess: true,
  })
  return (
    found.docs as unknown as {
      id: string
      name?: string
      email?: string
      role?: string
      active?: boolean
    }[]
  )
    .filter((u) => u.role && u.role !== 'pending' && u.active !== false)
    .map((u) => ({ id: String(u.id), name: u.name || u.email || String(u.id), role: u.role }))
}

export async function callInboxTool(
  ctx: StaffContext,
  name: string,
  args: Record<string, unknown>,
) {
  const { payload, user } = ctx
  const me = String(user.id)
  const auth = { user, overrideAccess: false as const, depth: 0 }
  const token = typeof args.confirm_token === 'string' ? args.confirm_token.trim() : ''

  if (name === 'list_notification_recipients')
    return (await activeUsers(ctx)).map(({ id: rid, name: n, role }) => ({
      id: rid,
      name: n,
      role,
    }))

  if (name === 'notification_list') {
    const found = await payload.find({
      collection: 'somi-notifications',
      where: args.sent === true ? { sender: { equals: me } } : deliveredFor(me),
      sort: '-sendAt',
      limit: 30,
      depth: 0,
      overrideAccess: true,
    })
    return found.docs.map((n) => ({
      id: n.id,
      title: n.title,
      body: n.body,
      sendAt: n.sendAt,
      read: Boolean(n.readAt),
      status: n.status,
      recipient: args.sent === true ? rel(n.recipient) : undefined,
    }))
  }

  if (name === 'notification_mark_read') {
    const nid = id(args.id, 'id')
    const n = await payload
      .findByID({ collection: 'somi-notifications', id: nid, depth: 0, overrideAccess: true })
      .catch(() => null)
    if (!n || rel(n.recipient) !== me) throw new PanelError('Fant ikke varselet.')
    await payload.update({
      collection: 'somi-notifications',
      id: nid,
      data: { readAt: new Date().toISOString() },
      user,
      overrideAccess: true,
      depth: 0,
    })
    return { read: true, id: nid }
  }

  if (name === 'notification_send') {
    if (token) {
      const p = (await takePending(ctx, name, token)) as {
        recipients: string[]
        title: string
        body: string
        sendAt: string
      }
      const users = new Set((await activeUsers(ctx)).map((u) => u.id))
      for (const r of p.recipients)
        if (!users.has(r)) throw new PanelError('Mottakeren er ikke lenger aktiv.')
      const ids: string[] = []
      for (const recipient of p.recipients) {
        const doc = await payload.create({
          collection: 'somi-notifications',
          ...auth,
          data: {
            title: p.title,
            body: p.body,
            recipient,
            sender: me,
            sendAt: p.sendAt,
            status: 'scheduled',
          } as never,
        })
        ids.push(String(doc.id))
      }
      return {
        saved: true,
        ids,
        note: 'Varselet vises i mottakerens panel/innboks fra tidspunktet. Det sendes ikke som push.',
      }
    }
    const list = args.recipient_ids
    if (!Array.isArray(list) || !list.length || list.length > 10)
      throw new PanelError('Oppgi 1–10 mottakere (recipient_ids) fra list_notification_recipients.')
    const recipients = [...new Set(list.map((r) => id(r, 'recipient_ids')))]
    const known = await activeUsers(ctx)
    const names = recipients.map((r) => {
      const u = known.find((k) => k.id === r)
      if (!u) throw new PanelError('Ukjent eller inaktiv mottaker.')
      return u.name
    })
    const title = text(args.title, 'title', 120)
    const body = text(args.body, 'body', 1000, false)
    const sendAt =
      args.send_at === undefined ? new Date().toISOString() : iso(args.send_at, 'send_at')
    const confirm_token = await createPending(ctx, name, { recipients, title, body, sendAt })
    return {
      preview: { to: names, title, body, visibleFrom: sendAt },
      confirm_token,
      expires_in_minutes: 30,
      next: 'Vis mottakere, tekst og tidspunkt. Send først etter tydelig ja: kall notification_send med bare confirm_token. Dette er interne varsler i panelet, ikke push eller e-post.',
    }
  }

  if (name === 'notification_cancel') {
    if (token) {
      const p = (await takePending(ctx, name, token)) as { id: string }
      const n = await payload.findByID({
        collection: 'somi-notifications',
        id: p.id,
        depth: 0,
        overrideAccess: true,
      })
      if (
        rel(n.sender) !== me ||
        n.status === 'cancelled' ||
        Date.parse(String(n.sendAt)) <= Date.now()
      )
        throw new PanelError('Varselet kan ikke lenger avbrytes.')
      await payload.update({
        collection: 'somi-notifications',
        id: p.id,
        data: { status: 'cancelled' },
        user,
        overrideAccess: true,
        depth: 0,
      })
      return { cancelled: true, id: p.id }
    }
    const nid = id(args.id, 'id')
    const n = await payload
      .findByID({ collection: 'somi-notifications', id: nid, depth: 0, overrideAccess: true })
      .catch(() => null)
    if (!n || rel(n.sender) !== me)
      throw new PanelError('Du kan bare avbryte varsler du selv har planlagt.')
    if (n.status === 'cancelled' || Date.parse(String(n.sendAt)) <= Date.now())
      throw new PanelError('Varselet er allerede vist eller avbrutt.')
    const confirm_token = await createPending(ctx, name, { id: nid })
    return {
      preview: { title: n.title, visibleFrom: n.sendAt },
      confirm_token,
      next: 'Vis varselet. Avbryt først etter tydelig ja: kall notification_cancel med bare confirm_token.',
    }
  }

  if (name === 'team_inbox') {
    const now = new Date()
    const week = new Date(now.getTime() + 7 * 86400000).toISOString()
    const [notifs, tasks, cal, requests] = await Promise.all([
      payload.find({
        collection: 'somi-notifications',
        where: { and: [deliveredFor(me, now), { readAt: { exists: false } }] },
        limit: 10,
        sort: '-sendAt',
        depth: 0,
        overrideAccess: true,
      }),
      payload.find({
        ...auth,
        collection: 'somi-tasks',
        where: {
          and: [{ status: { not_in: ['done', 'archived'] } }, { assignedTo: { equals: me } }],
        },
        limit: 10,
        sort: 'dueAt',
      }),
      payload.find({
        ...auth,
        collection: 'somi-calendar',
        where: {
          and: [
            { startsAt: { greater_than_equal: now.toISOString() } },
            { startsAt: { less_than_equal: week } },
            { status: { not_equals: 'cancelled' } },
          ],
        },
        limit: 10,
        sort: 'startsAt',
      }),
      payload.find({
        ...auth,
        collection: 'somi-change-requests',
        where: { status: { in: ['venter', 'sendt'] } },
        limit: 10,
        sort: '-createdAt',
      }),
    ])
    const out: Record<string, unknown> = {
      unreadNotifications: notifs.docs.map((n) => ({ id: n.id, title: n.title, sendAt: n.sendAt })),
      myTasks: tasks.docs.map((t) => ({
        id: t.id,
        title: t.title,
        status: t.status,
        dueAt: t.dueAt,
      })),
      calendarNext7Days: cal.docs.map((c) => ({ id: c.id, title: c.title, startsAt: c.startsAt })),
      openDeveloperRequests: requests.docs.map((r) => ({
        title: r.title,
        status: r.status,
        approval: r.approval,
      })),
    }
    if (can(user, 'customers')) {
      const cases = await payload.find({
        ...auth,
        collection: 'somi-cases',
        where: {
          and: [
            { status: { in: ['new', 'in_progress'] } },
            { or: [{ assignedTo: { equals: me } }, { assignedTo: { exists: false } }] },
          ],
        },
        limit: 10,
        sort: 'dueAt',
      })
      out.casesNeedingAttention = cases.docs.map((c) => ({
        id: c.id,
        title: c.title,
        status: c.status,
        dueAt: c.dueAt,
      }))
    }
    return out
  }

  if (name === 'my_activity') {
    const [changes, notes] = await Promise.all([
      payload.find({
        collection: 'somi-content-changes',
        where: { actor: { equals: me } },
        sort: '-createdAt',
        limit: 15,
        depth: 0,
        overrideAccess: true,
      }),
      can(user, 'customers')
        ? payload.find({
            ...auth,
            collection: 'somi-notes',
            where: { createdBy: { equals: me } },
            sort: '-createdAt',
            limit: 10,
          })
        : Promise.resolve({ docs: [] as { id: string; createdAt: string; kind?: string }[] }),
    ])
    return {
      contentChanges: changes.docs.map((c) => ({
        id: c.id,
        summary: c.summary,
        status: c.status,
        at: c.createdAt,
      })),
      customerNotes: notes.docs.map((n) => ({ id: n.id, kind: n.kind, at: n.createdAt })),
      note: 'Viser bare dine egne handlinger. Notatinnhold vises ikke her.',
    }
  }

  // --- Saker (krever kundetilgang; håndhevet av verktøyets capability)
  if (name === 'case_list') {
    const status = args.status
    if (status !== undefined && !(CASE_STATUS as readonly string[]).includes(String(status)))
      throw new PanelError(`status må være en av: ${CASE_STATUS.join(', ')}`)
    const found = await payload.find({
      ...auth,
      collection: 'somi-cases',
      where: status
        ? { status: { equals: String(status) } }
        : { status: { not_equals: 'resolved' } },
      sort: 'dueAt',
      limit: 30,
    })
    return found.docs.map((c) => ({
      id: c.id,
      title: c.title,
      status: c.status,
      channel: c.channel,
      dueAt: c.dueAt,
      customer_id: rel(c.customer),
      assignedTo: rel(c.assignedTo),
      version: c.updatedAt,
    }))
  }

  if (name === 'read_case') {
    const cid = id(args.id, 'id')
    const c = await payload
      .findByID({ ...auth, collection: 'somi-cases', id: cid })
      .catch(() => null)
    if (!c) throw new PanelError('Fant ikke saken. Bruk case_list.')
    const thread = await payload.find({
      ...auth,
      collection: 'somi-case-messages',
      where: { case: { equals: cid } },
      sort: 'createdAt',
      limit: 50,
    })
    return {
      case: {
        id: c.id,
        title: c.title,
        status: c.status,
        channel: c.channel,
        dueAt: c.dueAt,
        customer_id: rel(c.customer),
        assignedTo: rel(c.assignedTo),
        version: c.updatedAt,
      },
      thread: thread.docs.map((m) => ({
        id: m.id,
        kind: m.kind,
        body: m.body,
        at: m.createdAt,
        author: rel(m.author),
      })),
      note: 'Dette er interne notater og svarutkast. Ingen kundekorrespondanse sendes herfra, og helseopplysninger skal ikke registreres.',
    }
  }

  if (name === 'case_update') {
    if (token) {
      const p = (await takePending(ctx, name, token)) as {
        id: string
        data: Record<string, unknown>
        beforeUpdatedAt: string
      }
      const cur = await payload.findByID({ ...auth, collection: 'somi-cases', id: p.id })
      if (String(cur.updatedAt) !== p.beforeUpdatedAt)
        throw new PanelError('Saken er endret siden forhåndsvisningen. Lag en ny forhåndsvisning.')
      await payload.update({ ...auth, collection: 'somi-cases', id: p.id, data: p.data as never })
      return { saved: true, id: p.id }
    }
    const cid = id(args.id, 'id')
    const cur = await payload
      .findByID({ ...auth, collection: 'somi-cases', id: cid })
      .catch(() => null)
    if (!cur) throw new PanelError('Fant ikke saken. Bruk case_list.')
    const c = args.changes
    if (!c || typeof c !== 'object' || Array.isArray(c) || !Object.keys(c).length)
      throw new PanelError('Oppgi changes.')
    const data: Record<string, unknown> = {}
    for (const [k, v] of Object.entries(c)) {
      if (k === 'title') data.title = text(v, k, 200)
      else if (k === 'status') {
        if (!(CASE_STATUS as readonly string[]).includes(String(v)))
          throw new PanelError(`status må være en av: ${CASE_STATUS.join(', ')}`)
        data.status = v
      } else if (k === 'dueAt') data.dueAt = v === null ? null : iso(v, k)
      else if (k === 'assignedTo') {
        if (v === null) data.assignedTo = null
        else {
          const uid = id(v, 'assignedTo')
          if (!(await activeUsers(ctx)).some((u) => u.id === uid))
            throw new PanelError('Ukjent eller inaktiv medarbeider.')
          data.assignedTo = uid
        }
      } else throw new PanelError(`Feltet «${k}» kan ikke endres her.`)
    }
    const confirm_token = await createPending(ctx, name, {
      id: cid,
      data,
      beforeUpdatedAt: String(cur.updatedAt),
    })
    return {
      preview: {
        case: cur.title,
        changes: Object.entries(data).map(([field, after]) => ({
          field,
          before: (cur as unknown as Record<string, unknown>)[field] ?? null,
          after,
        })),
      },
      confirm_token,
      expires_in_minutes: 30,
      next: 'Vis før → etter. Lagre først etter tydelig ja: kall case_update med bare confirm_token.',
    }
  }

  if (name === 'reply_case') {
    if (token) {
      const p = (await takePending(ctx, name, token)) as { id: string; body: string; kind: string }
      const doc = await payload.create({
        collection: 'somi-case-messages',
        ...auth,
        data: { case: p.id, body: p.body, kind: p.kind, author: me } as never,
      })
      return {
        saved: true,
        id: doc.id,
        sentToCustomer: false,
        note: 'Lagret internt i saken. Ingenting er sendt til kunden. Kundemail krever Khabats godkjenning.',
      }
    }
    const cid = id(args.id, 'id')
    const cur = await payload
      .findByID({ ...auth, collection: 'somi-cases', id: cid })
      .catch(() => null)
    if (!cur) throw new PanelError('Fant ikke saken. Bruk case_list.')
    const kind = args.kind === 'reply_draft' ? 'reply_draft' : 'internal'
    const body = text(args.body, 'body', 2000)
    const confirm_token = await createPending(ctx, name, { id: cid, body, kind })
    return {
      preview: {
        case: cur.title,
        kind: kind === 'reply_draft' ? 'Svarutkast (sendes ikke)' : 'Internt notat',
        body,
      },
      confirm_token,
      expires_in_minutes: 30,
      next: 'Vis teksten. Lagre først etter tydelig ja: kall reply_case med bare confirm_token. Dette sender ikke noe til kunden.',
    }
  }

  throw new PanelError('Ukjent SOMI-verktøy.')
}
