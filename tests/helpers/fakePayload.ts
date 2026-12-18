import type { StaffContext } from '@/lib/somi/server'

// Minnebasert Payload-erstatning for forhåndsvisning → bekreftelse → lagring (ingen database).
export function fakeCtx(
  seed: Record<string, Record<string, Record<string, unknown>>> = {},
  role = 'editor',
) {
  const db: Record<string, Record<string, Record<string, unknown>>> = structuredClone(seed)
  let n = 0
  const col = (c: string) => (db[c] ??= {})
  const matches = (d: Record<string, unknown>, where?: Record<string, any>) =>
    Object.entries(where ?? {}).every(([k, cond]) => {
      if (k === 'and' || k === 'or') return true
      if (cond && typeof cond === 'object' && 'equals' in cond) return d[k] === cond.equals
      return true
    })
  const payload = {
    async find({ collection, where }: { collection: string; where?: Record<string, any> }) {
      const docs = Object.values(col(collection)).filter((d) => matches(d, where))
      return { docs, totalDocs: docs.length }
    },
    async findByID({ collection, id }: { collection: string; id: string }) {
      const d = col(collection)[id]
      if (!d) throw new Error('not found')
      return d
    },
    async create({ collection, data }: { collection: string; data: Record<string, unknown> }) {
      const id = String(++n).padStart(24, 'b')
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
    user: { id: 'u1', role, name: 'Test' },
  } as unknown as StaffContext
  return { ctx, db }
}
