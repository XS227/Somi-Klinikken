import type { StaffContext } from '@/lib/somi/server'

// Minnebasert Payload-erstatning for forhåndsvisning → bekreftelse → lagring (ingen database).
export function fakeCtx(
  seed: Record<string, Record<string, Record<string, unknown>>> = {},
  role = 'editor',
) {
  const db: Record<string, Record<string, Record<string, unknown>>> = structuredClone(seed)
  let n = 0
  const col = (c: string) => (db[c] ??= {})
  const cmp = (v: any, cond: any): boolean => {
    if (cond === null || typeof cond !== 'object') return v === cond
    return Object.entries(cond).every(([op, x]: [string, any]) => {
      const val = v && typeof v === 'object' && 'id' in v ? v.id : v
      if (op === 'equals') return val === x
      if (op === 'not_equals') return val !== x
      if (op === 'in') return (x as unknown[]).includes(val)
      if (op === 'not_in') return !(x as unknown[]).includes(val)
      if (op === 'exists') return (val !== undefined && val !== null) === x
      if (op === 'less_than_equal') return val !== undefined && String(val) <= String(x)
      if (op === 'greater_than_equal') return val !== undefined && String(val) >= String(x)
      if (op === 'greater_than') return val !== undefined && String(val) > String(x)
      return true
    })
  }
  const matches = (d: Record<string, unknown>, where?: Record<string, any>): boolean =>
    Object.entries(where ?? {}).every(([k, cond]) => {
      if (k === 'and') return (cond as any[]).every((w) => matches(d, w))
      if (k === 'or') return (cond as any[]).some((w) => matches(d, w))
      return cmp(d[k], cond)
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
    async findGlobal({ slug }: { slug: string }) {
      return col('__globals')[slug] ?? { id: slug }
    },
    async updateGlobal({ slug, data }: { slug: string; data: Record<string, unknown> }) {
      col('__globals')[slug] = {
        ...(col('__globals')[slug] ?? {}),
        ...data,
        updatedAt: new Date(3e12 + ++n).toISOString(),
      }
      return col('__globals')[slug]
    },
    async delete({ collection, id }: { collection: string; id?: string }) {
      if (id) delete col(collection)[id]
      return {}
    },
  }
  const ctx = {
    payload,
    user: { id: 'u1', role, name: 'Test', customerAccess: true },
  } as unknown as StaffContext
  return { ctx, db }
}
