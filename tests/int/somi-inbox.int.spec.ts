import { describe, expect, it } from 'vitest'
import { callInboxTool, deliveredFor } from '@/lib/somi/inbox'
import { agentTools, toolsFor } from '@/lib/somi/agent'
import { fakeCtx as baseCtx } from '../helpers/fakePayload'

const ME = 'a'.repeat(24)
const fakeCtx = (seed: any = {}, role = 'editor') => {
  const r = baseCtx(seed, role)
  ;(r.ctx.user as any).id = ME
  return r
}

const U2 = 'f'.repeat(24)
const U3 = '1'.repeat(24)
const users = {
  [ME]: { id: ME, name: 'Katarina', role: 'editor', active: true, email: 'k@example.com' },
  [U2]: { id: U2, name: 'Mia', role: 'staff', active: true, email: 'm@example.com' },
  [U3]: { id: U3, name: 'Venter', role: 'pending', active: true },
  [`${U3}x`]: { id: `${U3}x`, name: 'Slutta', role: 'staff', active: false },
}
const confirm = async (ctx: any, name: string, args: any) => {
  const prev: any = await callInboxTool(ctx, name, args)
  expect(prev.confirm_token).toMatch(/^[a-f0-9]{24}$/)
  return {
    prev,
    done: (await callInboxTool(ctx, name, { confirm_token: prev.confirm_token })) as any,
  }
}
const future = () => new Date(Date.now() + 86400000).toISOString()

describe('interne varsler', () => {
  it('mottakerlisten har bare aktive, godkjente medarbeidere og ingen e-post', async () => {
    const { ctx } = fakeCtx({ users })
    const list: any[] = (await callInboxTool(ctx, 'list_notification_recipients', {})) as any
    expect(list.map((u) => u.name).sort()).toEqual(['Katarina', 'Mia'])
    expect(JSON.stringify(list)).not.toContain('@')
  })
  it('sender med forhåndsvisning, og bare til aktive mottakere', async () => {
    const { ctx, db } = fakeCtx({ users })
    await expect(
      callInboxTool(ctx, 'notification_send', { recipient_ids: [U3], title: 'Hei' }),
    ).rejects.toThrow(/Ukjent eller inaktiv/)
    await expect(
      callInboxTool(ctx, 'notification_send', { recipient_ids: [], title: 'Hei' }),
    ).rejects.toThrow(/mottakere/)
    const { prev } = await confirm(ctx, 'notification_send', {
      recipient_ids: [U2],
      title: 'Møte i morgen',
      body: 'Kl 10',
    })
    expect(prev.preview.to).toEqual(['Mia'])
    const doc = Object.values(db['somi-notifications'])[0]
    expect(doc.recipient).toBe(U2)
    expect(doc.sender).toBe(ME)
  })
  it('planlagte varsler vises først når tidspunktet er nådd, og kan avbrytes av avsender', async () => {
    const { ctx, db } = fakeCtx({ users })
    await confirm(ctx, 'notification_send', {
      recipient_ids: [ME],
      title: 'Senere',
      send_at: future(),
    })
    await confirm(ctx, 'notification_send', { recipient_ids: [ME], title: 'Nå' })
    const mine: any[] = (await callInboxTool(ctx, 'notification_list', {})) as any
    expect(mine.map((n) => n.title)).toEqual(['Nå'])
    const sent: any[] = (await callInboxTool(ctx, 'notification_list', { sent: true })) as any
    expect(sent).toHaveLength(2)
    const later = sent.find((n) => n.title === 'Senere')
    const { done } = await confirm(ctx, 'notification_cancel', { id: later.id })
    expect(done.cancelled).toBe(true)
    expect(db['somi-notifications'][later.id].status).toBe('cancelled')
    await expect(callInboxTool(ctx, 'notification_cancel', { id: later.id })).rejects.toThrow(
      /allerede/,
    )
  })
  it('kan ikke avbryte eller lese andres varsler', async () => {
    const { ctx, db } = fakeCtx({ users })
    await confirm(ctx, 'notification_send', { recipient_ids: [U2], title: 'Til Mia' })
    const id = Object.keys(db['somi-notifications'])[0]
    const other = { ...ctx, user: { ...ctx.user, id: U2 } } as typeof ctx
    await expect(callInboxTool(other, 'notification_cancel', { id })).rejects.toThrow(
      /selv har planlagt/,
    )
    expect((await callInboxTool(ctx, 'notification_list', {})) as any[]).toHaveLength(0)
    await expect(callInboxTool(ctx, 'notification_mark_read', { id })).rejects.toThrow(/Fant ikke/)
    expect(((await callInboxTool(other, 'notification_mark_read', { id })) as any).read).toBe(true)
  })
  it('filteret for leverte varsler ekskluderer avbrutte og fremtidige', () => {
    const w = JSON.stringify(deliveredFor(ME, new Date('2026-12-18T00:00:00Z')))
    expect(w).toContain('cancelled')
    expect(w).toContain('2026-12-18T00:00:00.000Z')
  })
})

describe('innboks og aktivitet', () => {
  it('team_inbox samler uleste varsler, egne oppgaver og saker som trenger oppfølging', async () => {
    const past = '2020-01-01T00:00:00.000Z'
    const { ctx } = fakeCtx({
      'somi-notifications': {
        a: { id: 'a', title: 'Uleste', recipient: ME, status: 'scheduled', sendAt: past },
        b: {
          id: 'b',
          title: 'Lest',
          recipient: ME,
          status: 'scheduled',
          sendAt: past,
          readAt: past,
        },
        c: { id: 'c', title: 'Annen', recipient: U2, status: 'scheduled', sendAt: past },
      },
      'somi-tasks': {
        t1: { id: 't1', title: 'Min', status: 'planned', assignedTo: ME },
        t2: { id: 't2', title: 'Annens', status: 'planned', assignedTo: U2 },
        t3: { id: 't3', title: 'Ferdig', status: 'done', assignedTo: ME },
      },
      'somi-cases': {
        c1: { id: 'c1', title: 'Ny', status: 'new' },
        c2: { id: 'c2', title: 'Løst', status: 'resolved' },
        c3: { id: 'c3', title: 'Til Mia', status: 'new', assignedTo: U2 },
      },
    })
    const inbox: any = await callInboxTool(ctx, 'team_inbox', {})
    expect(inbox.unreadNotifications.map((n: any) => n.title)).toEqual(['Uleste'])
    expect(inbox.myTasks.map((t: any) => t.title)).toEqual(['Min'])
    expect(inbox.casesNeedingAttention.map((c: any) => c.title)).toEqual(['Ny'])
  })
  it('my_activity viser bare egne handlinger og ikke notatinnhold', async () => {
    const { ctx } = fakeCtx({
      'somi-content-changes': {
        x: { id: 'x', summary: 'Min', actor: ME, status: 'applied' },
        y: { id: 'y', summary: 'Annens', actor: U2, status: 'applied' },
      },
      'somi-notes': { n: { id: 'n', note: 'HEMMELIG', kind: 'note', createdBy: ME } },
    })
    const a: any = await callInboxTool(ctx, 'my_activity', {})
    expect(a.contentChanges.map((c: any) => c.summary)).toEqual(['Min'])
    expect(JSON.stringify(a)).not.toContain('HEMMELIG')
  })
})

describe('saker (interne)', () => {
  const seed = () => ({
    users,
    'somi-cases': {
      c1: {
        id: 'c1'.padEnd(24, '0'),
        title: 'Spørsmål',
        status: 'new',
        updatedAt: 'v1',
        customer: 'k'.repeat(24),
      },
    },
  })
  const CID = 'c1'.padEnd(24, '0')
  const fix = () => {
    const s: any = seed()
    s['somi-cases'] = { [CID]: { ...s['somi-cases'].c1 } }
    return fakeCtx(s)
  }
  it('endrer sak med forhåndsvisning og avviser ukjente felt/ansvarlige', async () => {
    const { ctx, db } = fix()
    await expect(
      callInboxTool(ctx, 'case_update', { id: CID, changes: { customer: 'x' } }),
    ).rejects.toThrow(/kan ikke endres/)
    await expect(
      callInboxTool(ctx, 'case_update', { id: CID, changes: { status: 'closed' } }),
    ).rejects.toThrow(/må være en av/)
    await expect(
      callInboxTool(ctx, 'case_update', { id: CID, changes: { assignedTo: U3 } }),
    ).rejects.toThrow(/Ukjent eller inaktiv/)
    await confirm(ctx, 'case_update', {
      id: CID,
      changes: { status: 'in_progress', assignedTo: U2 },
    })
    expect(db['somi-cases'][CID].status).toBe('in_progress')
    expect(db['somi-cases'][CID].assignedTo).toBe(U2)
  })
  it('avviser lagring når saken er endret siden forhåndsvisningen', async () => {
    const { ctx, db } = fix()
    const prev: any = await callInboxTool(ctx, 'case_update', {
      id: CID,
      changes: { status: 'waiting' },
    })
    db['somi-cases'][CID].updatedAt = 'endret'
    await expect(
      callInboxTool(ctx, 'case_update', { confirm_token: prev.confirm_token }),
    ).rejects.toThrow(/endret/)
  })
  it('reply_case lagrer bare internt og sender aldri til kunden', async () => {
    const { ctx, db } = fix()
    const { done } = await confirm(ctx, 'reply_case', {
      id: CID,
      body: 'Hei, her er svaret',
      kind: 'reply_draft',
    })
    expect(done.sentToCustomer).toBe(false)
    const msg = Object.values(db['somi-case-messages'])[0]
    expect(msg.kind).toBe('reply_draft')
    expect(msg.author).toBe(ME)
    const thread: any = await callInboxTool(ctx, 'read_case', { id: CID })
    expect(thread.thread).toHaveLength(1)
    expect(thread.note).toMatch(/Ingen kundekorrespondanse/)
  })
  it('det finnes ingen verktøy som sender til kunde', () => {
    const names = agentTools.map((t) => t.name)
    expect(names).not.toContain('reply_customer')
    expect(names).not.toContain('send_email')
  })
})

describe('tilgang og katalog', () => {
  it('sakverktøy krever kundetilgang, varselverktøy kalender, innboks alle aktive', () => {
    const cap = Object.fromEntries(agentTools.map((t) => [t.name, t.capability]))
    for (const n of ['case_list', 'read_case', 'case_update', 'reply_case'])
      expect(cap[n], n).toBe('customers')
    for (const n of ['notification_send', 'notification_cancel']) expect(cap[n], n).toBe('calendar')
    for (const n of ['team_inbox', 'my_activity', 'notification_list', 'notification_mark_read'])
      expect(cap[n], n).toBe('panel')
  })
  it('medarbeider uten kundetilgang ser ikke sakverktøy', () => {
    const staff = { id: 's', role: 'staff', active: true, customerAccess: false } as never
    const names = toolsFor(staff).map((t) => t.name)
    expect(names).toContain('team_inbox')
    expect(names).toContain('notification_send')
    expect(names).not.toContain('case_list')
    expect(names).not.toContain('reply_case')
    const viewer = { id: 'v', role: 'viewer', active: true } as never
    expect(toolsFor(viewer).map((t) => t.name)).not.toContain('notification_send')
  })
})
