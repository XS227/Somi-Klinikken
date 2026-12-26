// @vitest-environment node
import { describe, it, vi, expect, afterEach } from 'vitest'
import { NextRequest } from 'next/server'
import { GET as start } from '@/app/api/vipps/start/route'
import { GET as callback } from '@/app/api/vipps/callback/route'
import {
  customerCookie,
  preferences,
  savePreferences,
  logoutCustomer,
  createCustomerSession,
} from '@/lib/circle'
import { respond } from '@/lib/somi/receptionist'

const fake = vi.hoisted(() => ({
  jar: new Map<string, string>(),
  sessions: new Map<string, any>(),
  members: new Map<string, any>(),
}))
vi.mock('next/headers', () => ({
  cookies: async () => ({
    get: (k: string) => ({ value: fake.jar.get(k) }),
    set: (k: string, v: string) => fake.jar.set(k, v),
  }),
}))
vi.mock('@payload-config', () => ({ default: {} }))
vi.mock('payload', () => ({
  getPayload: async () => ({
    db: {
      connection: {
        db: {
          collection: (name: string) => {
            const rows = name === 'circle_sessions' ? fake.sessions : fake.members
            return {
              createIndex: async () => {},
              insertOne: async (row: any) => rows.set(row._id, row),
              findOne: async (q: any) => {
                const row = rows.get(q._id)
                return !row || (q.expires && row.expires <= q.expires.$gt) ? null : row
              },
              updateOne: async (q: any, u: any) =>
                rows.set(q._id, {
                  ...u.$set,
                  changes: [...(rows.get(q._id)?.changes || []), u.$push.changes],
                }),
              deleteOne: async (q: any) => rows.delete(q._id),
            }
          },
        },
      },
    },
  }),
}))
const phone = '+12025550123'
afterEach(() => {
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
  fake.jar.clear()
  fake.members.clear()
  fake.sessions.clear()
})
describe('SOMI Circle', () => {
  it('uses the existing Vipps callback and never creates a staff token', async () => {
    vi.stubEnv('VIPPS_CLIENT_ID', 'local-test')
    vi.stubEnv('VIPPS_REDIRECT_URI', 'https://somiklinikken.no/api/vipps/callback')
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        if (url.includes('well-known'))
          return Response.json({
            authorization_endpoint: 'https://example.org/authorize',
            token_endpoint: 'https://example.org/token',
            userinfo_endpoint: 'https://example.org/userinfo',
          })
        if (url.endsWith('/token')) return Response.json({ access_token: 'test' })
        return Response.json({ sub: 'member', phone_number: phone })
      }),
    )
    const res = await start(new Request('https://somiklinikken.no/api/vipps/start?for=customer'))
    const auth = new URL(res.headers.get('location')!)
    const state = auth.searchParams.get('state')!
    expect(auth.searchParams.get('redirect_uri')).toBe(process.env.VIPPS_REDIRECT_URI)
    const req = new NextRequest(process.env.VIPPS_REDIRECT_URI + '?code=x&state=' + state)
    for (const c of res.cookies.getAll()) req.cookies.set(c.name, c.value)
    const bad = new NextRequest(req.url)
    bad.cookies.set('vipps_csrf', 'wrong')
    bad.cookies.set('vipps_pkce', 'wrong')
    expect((await callback(bad)).status).toBe(400)
    const done = await callback(req)
    expect(new URL(done.headers.get('location')!).pathname).toBe('/min-side')
    expect(done.cookies.has('payload-token')).toBe(false)
    expect(done.cookies.get(customerCookie)).toMatchObject({ secure: true, httpOnly: true, path: '/' })
  })
  it('separates accounts, channels and withdrawal, expires and revokes sessions', async () => {
    const a = await createCustomerSession('A', phone)
    const b = await createCustomerSession('B', phone)
    const form = new FormData()
    form.set('member', 'on')
    form.set('news', 'on')
    expect(await savePreferences(form)).toBe('expired')
    fake.jar.set(customerCookie, a)
    form.set('formKey', (await preferences())!.formKey)
    expect(await savePreferences(form)).toBe('invalid')
    form.set('email', 'member@example.org')
    expect(await savePreferences(form)).toBe('saved')
    expect(await preferences()).toMatchObject({ member: true, sms: false, email: 'member@example.org' })
    fake.jar.set(customerCookie, b)
    expect(await savePreferences(form)).toBe('expired')
    expect(await preferences()).toMatchObject({ member: false, email: '' })
    fake.jar.set(customerCookie, a)
    form.delete('news')
    form.set('sms', 'on')
    await savePreferences(form)
    expect(await preferences()).toMatchObject({ sms: true, email: '' })
    form.delete('member')
    await savePreferences(form)
    expect(await preferences()).toMatchObject({ member: false, sms: false, email: '' })
    await logoutCustomer()
    fake.jar.set(customerCookie, a)
    expect(await preferences()).toBeNull()
    fake.jar.set(customerCookie, b)
    for (const session of fake.sessions.values()) session.expires = new Date(0)
    expect(await preferences()).toBeNull()
  })
  it('routes public questions without account access', () => {
    const data = { prices: [], contact: {} }
    expect(respond('Hvordan blir jeg medlem?', data).topic).toBe('circle')
    expect(respond('Bestill time', data).topic).toBe('booking')
  })
})
