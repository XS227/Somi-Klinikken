import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Payload } from 'payload'
import { bodyToHtml, renderEmail } from '@/lib/newsletter/render'
import { processQueue } from '@/lib/newsletter/server'

const { sendMail } = vi.hoisted(() => ({ sendMail: vi.fn() }))
vi.mock('nodemailer', () => ({ default: { createTransport: () => ({ sendMail }) } }))
vi.mock('@payload-config', () => ({ default: {} }))

const sender = { name: 'SOMI Klinikken', address: 'Langgata 31, 4306 Sandnes' }

describe('newsletter render', () => {
  it('escapes HTML and blocks javascript: urls', () => {
    const h = bodyToHtml('<script>alert(1)</script> [x](javascript:alert(1))')
    expect(h).not.toContain('<script>')
    expect(h).toContain('href="#"')
  })
  it('renders headings, lists, bold, buttons', () => {
    const h = bodyToHtml('# Hei\n\n- a\n- b\n\n**fet** tekst\n\n[[knapp: Book | https://somiklinikken.no/booking]]')
    expect(h).toContain('<h2')
    expect(h.match(/<li/g)).toHaveLength(2)
    expect(h).toContain('<strong>fet</strong>')
    expect(h).toContain('href="https://somiklinikken.no/booking"')
  })
  it('always includes unsubscribe link and sender identity', () => {
    const r = renderEmail({ subject: 'S', body: 'x', unsubscribeUrl: 'https://x/u?t=1', sender })
    expect(r.html).toContain('https://x/u?t=1')
    expect(r.html).toContain('Langgata 31')
    expect(r.text).toContain('Meld deg av: https://x/u?t=1')
  })
})

/** Minnebasert kø med samme regler som Mongo for låsen: unik _id, og upsert som feiler når låsen er tatt. */
function fakeQueue(lock?: { _id: string; owner: string; until: Date }) {
  const state = {
    lock,
    campaign: { id: 'c1', status: 'sending', subject: 'Hei', body: 'Tekst', template: 'somi' },
    deliveries: ['a', 'b'].map((x) => ({ id: x, campaign: 'c1', email: `${x}@example.com`, status: 'queued', attempts: 0 })),
  }
  const tick = () => new Promise((r) => setTimeout(r, 1))
  const locks = {
    updateOne: async (f: { until?: { $lt: Date }; owner?: string }, u: { $set: object }, o?: { upsert: boolean }) => {
      const hit = state.lock && (f.owner ? state.lock.owner === f.owner : state.lock.until < f.until!.$lt)
      if (!hit && state.lock && o?.upsert) throw Object.assign(new Error('E11000'), { code: 11000 })
      if (hit || o?.upsert) state.lock = { _id: 'queue', ...state.lock, ...u.$set } as typeof state.lock
      return { matchedCount: hit ? 1 : 0 }
    },
    deleteOne: async (f: { owner: string }) => { if (state.lock?.owner === f.owner) state.lock = undefined },
  }
  const payload = {
    db: { connection: { db: { collection: () => locks } } },
    find: async ({ collection, where }: { collection: string; where: { status?: { equals: string } } }) => {
      await tick()
      if (collection === 'newsletter-campaigns') return { docs: where.status?.equals === 'sending' && state.campaign.status === 'sending' ? [state.campaign] : [] }
      if (collection === 'newsletter-subscribers') return { docs: [{ status: 'subscribed', unsubscribeToken: 'x' }] }
      return { docs: state.deliveries.filter((d) => d.status === 'queued') }
    },
    update: async ({ collection, id, data }: { collection: string; id: string; data: object }) => {
      await tick()
      Object.assign(collection === 'newsletter-campaigns' ? state.campaign : state.deliveries.find((d) => d.id === id)!, data)
    },
    count: async () => ({ totalDocs: state.deliveries.filter((d) => d.status === 'queued').length }),
  }
  return { state, payload: payload as unknown as Payload }
}

describe('newsletter queue', () => {
  const on = () => {
    vi.stubEnv('NEWSLETTER_SENDING_ENABLED', 'true')
    vi.stubEnv('NEWSLETTER_SMTP_HOST', 'smtp.example.com')
    vi.stubEnv('NEWSLETTER_FROM', 'news@example.com')
  }
  afterEach(() => { vi.unstubAllEnvs(); sendMail.mockReset() })
  it('sends each recipient once when two runs overlap', async () => {
    on()
    const { payload, state } = fakeQueue()
    const runs = await Promise.all([processQueue(payload), processQueue(payload)])
    expect(sendMail.mock.calls.map(([m]) => m.to)).toEqual(['a@example.com', 'b@example.com'])
    expect(runs.filter((r) => r.skipped)).toHaveLength(1)
    expect(state.campaign.status).toBe('sent')
    expect(state.lock).toBeUndefined()
  })
  it('respects a live lock and takes over an expired one', async () => {
    on()
    const live = fakeQueue({ _id: 'queue', owner: 'other', until: new Date(Date.now() + 60_000) })
    expect((await processQueue(live.payload)).sent).toBe(0)
    expect(live.state.lock?.owner).toBe('other')
    const old = fakeQueue({ _id: 'queue', owner: 'other', until: new Date(Date.now() - 1) })
    expect((await processQueue(old.payload)).sent).toBe(2)
  })
})
