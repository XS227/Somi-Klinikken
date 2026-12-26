import { describe, expect, it } from 'vitest'
import {
  callPlanningTool,
  validateCalendarChanges,
  validateFaqChanges,
  validateTaskChanges,
} from '@/lib/somi/planning'
import { agentTools } from '@/lib/somi/agent'
import type { StaffContext } from '@/lib/somi/server'

// Enkel minnebasert Payload-erstatning: nok til forhåndsvisning → bekreftelse → lagring.
function fakeCtx(seed: Record<string, Record<string, Record<string, unknown>>>) {
  const db: Record<string, Record<string, Record<string, unknown>>> = structuredClone(seed)
  let n = 0
  const col = (c: string) => (db[c] ??= {})
  const payload = {
    async find({ collection, where }: { collection: string; where?: Record<string, any> }) {
      let docs = Object.values(col(collection))
      const hash = where?.tokenHash?.equals
      if (hash) docs = docs.filter((d) => d.tokenHash === hash)
      return { docs, totalDocs: docs.length }
    },
    async findByID({ collection, id }: { collection: string; id: string }) {
      const d = col(collection)[id]
      if (!d) throw new Error('not found')
      return d
    },
    async create({ collection, data }: { collection: string; data: Record<string, unknown> }) {
      const id = String(++n).padStart(24, 'a')
      col(collection)[id] = { id, updatedAt: new Date(1e12 + n).toISOString(), ...data }
      return col(collection)[id]
    },
    async update({
      collection,
      id,
      data,
    }: {
      collection: string
      id: string
      data: Record<string, unknown>
    }) {
      Object.assign(col(collection)[id], data, { updatedAt: new Date(2e12 + ++n).toISOString() })
      return col(collection)[id]
    },
    async delete({ collection, id }: { collection: string; id?: string }) {
      if (id) delete col(collection)[id]
      return {}
    },
  }
  const ctx = {
    payload,
    user: { id: 'u1', role: 'editor', name: 'Katarina' },
  } as unknown as StaffContext
  return { ctx, db }
}
const ID1 = 'a'.repeat(24)

describe('SOMI plan-validering', () => {
  it('godtar gyldige oppgave-, kalender- og FAQ-endringer', () => {
    expect(
      validateTaskChanges({ title: ' Ring ', status: 'done', dueAt: '2026-12-21T10:00:00+01:00' }),
    ).toMatchObject({
      title: 'Ring',
      status: 'done',
    })
    expect(
      validateCalendarChanges({ starts_at: '2026-12-21T10:00:00Z', status: 'cancelled' }),
    ).toMatchObject({
      status: 'cancelled',
    })
    expect(validateFaqChanges({ question: 'Q?', answer: 'A.', status: 'draft' })).toMatchObject({
      status: 'draft',
    })
  })
  it('avviser ukjente felt, tomme verdier, kode og tid uten tidssone', () => {
    expect(() => validateTaskChanges({ assignedTo: 'x' })).toThrow(/kan ikke endres/)
    expect(() => validateTaskChanges({})).toThrow(/Ingen endringer/)
    expect(() => validateTaskChanges({ title: '<script>x</script>' })).toThrow(/Ugyldig/)
    expect(() => validateTaskChanges({ status: 'deleted' })).toThrow(/må være en av/)
    expect(() => validateCalendarChanges({ starts_at: '2026-12-21 10:00' })).toThrow(/tidssone/)
    expect(() => validateFaqChanges({ answer: '   ' })).toThrow(/Ugyldig/)
  })
})

describe('SOMI plan-flyt', () => {
  const seed = {
    'somi-calendar': { [ID1]: { id: ID1, title: 'Møte', status: 'planned', updatedAt: 'v1' } },
    'somi-tasks': {},
    'somi-faq': {},
  }
  it('arkivering krever forhåndsvisning og bekreftelse, og sletter ikke', async () => {
    const { ctx, db } = fakeCtx(seed)
    const prev: any = await callPlanningTool(ctx, 'calendar_entry_archive', { id: ID1 })
    expect(prev.confirm_token).toMatch(/^[a-f0-9]{24}$/)
    expect(db['somi-calendar'][ID1].status).toBe('planned')
    const done: any = await callPlanningTool(ctx, 'calendar_entry_archive', {
      confirm_token: prev.confirm_token,
    })
    expect(done.saved).toBe(true)
    expect(db['somi-calendar'][ID1]).toBeDefined()
    expect(db['somi-calendar'][ID1].status).toBe('cancelled')
  })
  it('bekreftelseskoden kan ikke brukes to ganger', async () => {
    const { ctx } = fakeCtx(seed)
    const prev: any = await callPlanningTool(ctx, 'calendar_entry_archive', { id: ID1 })
    await callPlanningTool(ctx, 'calendar_entry_archive', { confirm_token: prev.confirm_token })
    await expect(
      callPlanningTool(ctx, 'calendar_entry_archive', { confirm_token: prev.confirm_token }),
    ).rejects.toThrow(/ventende forhåndsvisning/)
  })
  it('avviser lagring hvis oppføringen er endret siden forhåndsvisningen', async () => {
    const { ctx, db } = fakeCtx(seed)
    const prev: any = await callPlanningTool(ctx, 'calendar_entry_update', {
      id: ID1,
      changes: { title: 'Nytt' },
    })
    db['somi-calendar'][ID1].updatedAt = 'endret-av-andre'
    await expect(
      callPlanningTool(ctx, 'calendar_entry_update', { confirm_token: prev.confirm_token }),
    ).rejects.toThrow(/endret av noen andre/)
  })
  it('nye FAQ og oppgaver får trygge standardverdier', async () => {
    const { ctx, db } = fakeCtx(seed)
    const f: any = await callPlanningTool(ctx, 'faq_manage', {
      action: 'create',
      changes: { question: 'Q?', answer: 'A.' },
    })
    await callPlanningTool(ctx, 'faq_manage', { confirm_token: f.confirm_token })
    expect(Object.values(db['somi-faq'])[0].status).toBe('draft')
    const t: any = await callPlanningTool(ctx, 'task_manage', {
      action: 'create',
      changes: { title: 'Ny' },
    })
    await callPlanningTool(ctx, 'task_manage', { confirm_token: t.confirm_token })
    expect(Object.values(db['somi-tasks'])[0].status).toBe('planned')
  })
  it('en annen bruker kan ikke bruke andres bekreftelseskode', async () => {
    const a = fakeCtx(seed)
    const prev: any = await callPlanningTool(a.ctx, 'calendar_entry_archive', { id: ID1 })
    const other = { ...a.ctx, user: { ...a.ctx.user, id: 'u2' } } as StaffContext
    await expect(
      callPlanningTool(other, 'calendar_entry_archive', { confirm_token: prev.confirm_token }),
    ).rejects.toThrow(/ventende forhåndsvisning/)
  })
})

describe('SOMI verktøykatalog', () => {
  it('nye verktøy er registrert med riktig rolle og skrivemerking', () => {
    const by = Object.fromEntries(agentTools.map((t) => [t.name, t]))
    for (const n of [
      'project_plan_get',
      'task_manage',
      'calendar_entry_update',
      'calendar_entry_archive',
      'faq_manage',
    ])
      expect(by[n], n).toBeDefined()
    expect(by.project_plan_get.write).toBeFalsy()
    expect(by.task_manage.write).toBe(true)
    expect(by.faq_manage.capability).toBe('content')
    expect(new Set(agentTools.map((t) => t.name)).size).toBe(agentTools.length)
  })
})
