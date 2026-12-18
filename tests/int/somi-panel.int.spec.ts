import { describe, expect, it, vi } from 'vitest'
import { can, type Role } from '@/lib/somi/access'
import { modulesFor } from '@/lib/somi/modules'
import { callTool, toolsFor } from '@/lib/somi/agent'
import { checkOrigin, readBody, type StaffContext } from '@/lib/somi/server'
import { SomiCalendar, SomiNotes } from '@/collections/Somi'
import { bootstrapPhones, loginAllowed } from '@/lib/somi/loginGate'

const identity = (role: Role, extra = {}) => ({
  id: '507f1f77bcf86cd799439011',
  role,
  active: true,
  ...extra,
})
function context(role: Role, extra = {}) {
  const payload = {
    find: vi.fn().mockResolvedValue({ docs: [], totalDocs: 0 }),
    count: vi.fn().mockResolvedValue({ totalDocs: 0 }),
    findByID: vi.fn().mockResolvedValue({ id: '507f191e810c19729de860ea', name: 'Test' }),
    create: vi.fn().mockResolvedValue({ id: 'saved-id' }),
  }
  return { payload, user: identity(role, extra) } as unknown as StaffContext
}

describe('SOMI role boundaries', () => {
  it('denies pending, inactive and legacy identities across all capabilities', () => {
    for (const user of [null, {}, identity('pending'), identity('owner', { active: false })]) {
      for (const capability of [
        'panel',
        'settings',
        'customers',
        'content',
        'marketing',
        'calendar',
      ] as const)
        expect(can(user, capability)).toBe(false)
      expect(modulesFor(user)).toEqual([])
    }
  })
  it('keeps customer access separate from editorial rights', () => {
    expect(can(identity('editor'), 'content')).toBe(true)
    expect(can(identity('editor'), 'customers')).toBe(false)
    expect(can(identity('staff', { customerAccess: true }), 'customers')).toBe(true)
    expect(can(identity('staff', { customerAccess: true }), 'marketing')).toBe(false)
    expect(can(identity('viewer', { customerAccess: true }), 'customers')).toBe(false)
  })
  it('filters both navigation and the executable tool catalogue', () => {
    const ctx = context('staff')
    expect(modulesFor(ctx.user).some((m) => m.id === 'settings' || m.id === 'customers')).toBe(
      false,
    )
    expect(toolsFor(ctx.user).some((t) => t.name === 'find_customer')).toBe(false)
  })
  it('offers employee tools to the administrator only', async () => {
    const names = [
      'list_employees',
      'employee_details',
      'employee_create',
      'employee_update',
      'employee_set_active',
    ]
    for (const role of ['editor', 'staff', 'viewer'] as const)
      expect(toolsFor(identity(role) as never).some((t) => names.includes(t.name))).toBe(false)
    expect(names.every((n) => toolsFor(identity('owner') as never).some((t) => t.name === n))).toBe(
      true,
    )
    const ctx = context('editor')
    for (const n of names)
      await expect(
        callTool(ctx, n, { user_id: '507f191e810c19729de860ea', confirm_token: 'x' }),
      ).rejects.toMatchObject({ status: 403 })
    expect(ctx.payload.create).not.toHaveBeenCalled()
  })
  it('rejects direct unauthorized customer reads and writes before touching the database', async () => {
    const ctx = context('editor')
    await expect(
      callTool(ctx, 'get_customer', { customer_id: '507f191e810c19729de860ea' }),
    ).rejects.toMatchObject({ status: 403 })
    await expect(
      callTool(ctx, 'add_customer_note', { customer_id: '507f191e810c19729de860ea', note: 'test' }),
    ).rejects.toMatchObject({ status: 403 })
    expect(ctx.payload.findByID).not.toHaveBeenCalled()
    expect(ctx.payload.create).not.toHaveBeenCalled()
  })
})

describe('Vipps login gate', () => {
  const none = { existing: null, preRegistered: null, bootstrap: ['+4741227175'] }
  it('lets registered active employees in, by Vipps identity or verified phone', () => {
    expect(loginAllowed({ ...none, phone: '+4790000000', existing: { active: true } })).toBe(true)
    expect(loginAllowed({ ...none, phone: '+4790000000', preRegistered: { active: true } })).toBe(
      true,
    )
    expect(loginAllowed({ ...none, phone: '', existing: { active: null } })).toBe(true)
  })
  it('refuses deactivated employees before any token is issued', () => {
    expect(loginAllowed({ ...none, phone: '+4741227175', existing: { active: false } })).toBe(false)
    expect(loginAllowed({ ...none, phone: '+4790000000', preRegistered: { active: false } })).toBe(
      false,
    )
  })
  it('refuses unknown numbers and keeps the bootstrap numbers working', () => {
    expect(loginAllowed({ ...none, phone: '+4790000000' })).toBe(false)
    expect(loginAllowed({ ...none, phone: '' })).toBe(false)
    expect(loginAllowed({ ...none, phone: '+4741227175' })).toBe(true)
  })
  it('reads bootstrap numbers from the environment and normalises them', () => {
    expect(bootstrapPhones('41227175, +47 45 21 95 25')).toEqual(['+4741227175', '+4745219525'])
    expect(bootstrapPhones(undefined)).toContain('+4741227175')
  })
})

describe('SOMI agent integrity', () => {
  it('only searches approved FAQ entries and enforces user access in Local API', async () => {
    const ctx = context('staff')
    await callTool(ctx, 'faq_search', { query: 'booking' })
    expect(ctx.payload.find).toHaveBeenCalledWith(
      expect.objectContaining({
        overrideAccess: false,
        user: ctx.user,
        where: expect.objectContaining({ status: { equals: 'approved' } }),
      }),
    )
  })
  it('requires exact customer IDs and timezone-aware calendar dates', async () => {
    const ctx = context('owner')
    await expect(callTool(ctx, 'get_customer', { customer_id: 'Katarina' })).rejects.toThrow(
      'eksakt kunde-ID',
    )
    await expect(
      callTool(ctx, 'add_calendar_entry', {
        title: 'Møte',
        starts_at: '2026-12-01T10:00:00',
        request_id: '12345678-1234-4234-8234-123456789012',
      }),
    ).rejects.toThrow('tidssone')
    expect(ctx.payload.create).not.toHaveBeenCalled()
  })
  it('returns an existing request without writing a duplicate', async () => {
    const ctx = context('owner')
    vi.mocked(ctx.payload.find).mockResolvedValueOnce({ docs: [{ id: 'already-saved' }] } as never)
    await expect(
      callTool(ctx, 'add_customer_note', {
        customer_id: '507f191e810c19729de860ea',
        note: 'Ring tilbake',
        request_id: '12345678-1234-4234-8234-123456789012',
      }),
    ).resolves.toMatchObject({ id: 'already-saved', repeated: true })
    expect(ctx.payload.create).not.toHaveBeenCalled()
  })
  it('handles simultaneous duplicate attempts through the unique request key', async () => {
    const ctx = context('owner')
    vi.mocked(ctx.payload.find)
      .mockResolvedValueOnce({ docs: [] } as never)
      .mockResolvedValueOnce({ docs: [{ id: 'other-request' }] } as never)
    vi.mocked(ctx.payload.create).mockRejectedValueOnce(new Error('duplicate index'))
    await expect(
      callTool(ctx, 'add_customer_note', {
        customer_id: '507f191e810c19729de860ea',
        note: 'Ring tilbake',
        request_id: '12345678-1234-4234-8234-123456789012',
      }),
    ).resolves.toMatchObject({ id: 'other-request', repeated: true })
  })
  it('overwrites forged authors and request keys on native creates', async () => {
    for (const config of [SomiCalendar, SomiNotes]) {
      const hook = config.hooks!.beforeValidate![0]
      const data = await hook({
        data: { createdBy: 'forged', requestKey: 'forged' },
        operation: 'create',
        req: { user: { id: 'real-employee' }, context: {} },
      } as never)
      expect(data.createdBy).toBe('real-employee')
      expect(data.requestKey).not.toBe('forged')
    }
  })
})

describe('SOMI request boundary', () => {
  it('rejects cross-origin writes even with the custom panel header', () => {
    expect(() =>
      checkOrigin(
        new Request('https://somiklinikken.no/api/somi/agent', {
          headers: { Origin: 'https://attacker.example', 'X-Somi-Panel': '1' },
        }),
      ),
    ).toThrow('opprinnelse')
    expect(() => checkOrigin(new Request('https://somiklinikken.no/api/somi/agent'))).toThrow(
      'forespørselsbekreftelse',
    )
  })
  it('accepts same-origin requests and explicit server bearer requests', () => {
    expect(() =>
      checkOrigin(
        new Request('https://somiklinikken.no/api/somi/agent', {
          headers: { Origin: 'https://somiklinikken.no' },
        }),
      ),
    ).not.toThrow()
    expect(() =>
      checkOrigin(
        new Request('https://somiklinikken.no/api/somi/mcp', {
          headers: { Authorization: 'Bearer test' },
        }),
      ),
    ).not.toThrow()
  })
  it('limits actual streamed bytes and rejects malformed JSON', async () => {
    await expect(
      readBody(
        new Request('http://localhost', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ x: 'x'.repeat(17000) }),
        }),
      ),
    ).rejects.toMatchObject({ status: 413 })
    await expect(
      readBody(
        new Request('http://localhost', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: '[',
        }),
      ),
    ).rejects.toThrow('JSON')
  })
})
