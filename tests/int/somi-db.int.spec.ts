import crypto from 'node:crypto'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { getPayload, type Payload } from 'payload'
import config from '@/payload.config'
import { callTool } from '@/lib/somi/agent'
import { recordAgentConnection } from '@/lib/somi/onboarding'
import {
  exchangeToken,
  issueCode,
  oauthStaff,
  revokeToken,
  type PendingGrant,
} from '@/lib/somi/oauth'
import type { User } from '@/payload-types'

// Use only an isolated disposable MongoDB replica set, never a production URL.
describe.skipIf(process.env.SOMI_DATABASE_TESTS !== 'true')('SOMI database integration', () => {
  let payload: Payload, owner: User, editor: User, customer: string
  beforeAll(async () => {
    payload = await getPayload({ config })
    const suffix = crypto.randomUUID()
    owner = await payload.create({
      collection: 'users',
      data: {
        email: `owner-${suffix}@example.test`,
        password: crypto.randomUUID(),
        role: 'owner',
        active: true,
      },
    })
    editor = await payload.create({
      collection: 'users',
      data: {
        email: `editor-${suffix}@example.test`,
        password: crypto.randomUUID(),
        role: 'editor',
        active: true,
        customerAccess: false,
      },
    })
    customer = (
      await payload.create({
        collection: 'somi-customers',
        user: owner,
        overrideAccess: false,
        data: { name: 'SOMI testkunde' },
      })
    ).id
  }, 60000)
  afterAll(async () => {
    if (payload) await payload.destroy()
  })
  it('enforces collection and field access outside the agent interface', async () => {
    await expect(
      payload.find({ collection: 'somi-customers', user: editor, overrideAccess: false }),
    ).rejects.toThrow()
    await expect(
      payload.update({
        collection: 'users',
        id: editor.id,
        user: editor,
        overrideAccess: false,
        data: { role: 'owner' },
      }),
    ).rejects.toThrow()
  })
  it('welcomes a new connection once, keeps owner status private, and ignores failed exchanges and refreshes', async () => {
    const kat = await payload.create({
      collection: 'users',
      data: {
        email: `welcome-${crypto.randomUUID()}@example.test`,
        password: crypto.randomUUID(),
        name: 'Katarina',
        role: 'editor',
        active: true,
      },
    })
    const verifier = crypto.randomBytes(48).toString('base64url')
    const pending: PendingGrant = {
      clientId: 'https://chatgpt.com/oauth/client.json',
      redirectUri: 'https://chatgpt.com/connector_platform_oauth_redirect',
      challenge: crypto.createHash('sha256').update(verifier).digest('base64url'),
      state: 'welcome-test',
      nonce: crypto.randomUUID(),
      expiresAt: Date.now() + 60000,
    }
    const code = await issueCode({ payload, user: kat }, pending)
    await expect(
      exchangeToken(payload, {
        grant_type: 'authorization_code',
        code,
        code_verifier: 'x'.repeat(43),
      }),
    ).rejects.toThrow('invalid_grant')
    expect(
      (await payload.findByID({ collection: 'users', id: kat.id })).somiConnection
        ?.firstConnectedAt,
    ).toBeFalsy()
    const tokens = await exchangeToken(payload, {
      grant_type: 'authorization_code',
      code,
      code_verifier: verifier,
    })
    const connected = await payload.findByID({ collection: 'users', id: kat.id })
    expect(connected.somiConnection?.firstConnectedAt).toBeTruthy()
    const before = connected.somiConnection!
    const overview = (await callTool({ payload, user: connected }, 'panel_overview')) as {
      onboarding: { message: string; welcomeId: string }
      connections?: unknown
    }
    expect(overview.onboarding.message).toContain('Hei Katarina')
    expect(overview.onboarding.message).toContain('Khabat hilser')
    expect(overview.onboarding.message).toContain('godkjenning')
    expect(overview.connections).toBeUndefined()
    const admin = (await callTool({ payload, user: owner }, 'panel_overview')) as {
      connections: { userId: string }[]
    }
    expect(admin.connections.some((c) => c.userId === kat.id)).toBe(true)
    await expect(
      callTool({ payload, user: editor }, 'acknowledge_welcome', {
        welcome_id: overview.onboarding.welcomeId,
      }),
    ).rejects.toMatchObject({ status: 403 })
    await callTool({ payload, user: connected }, 'acknowledge_welcome', {
      welcome_id: overview.onboarding.welcomeId,
    })
    expect(
      await callTool({ payload, user: connected }, 'acknowledge_welcome', {
        welcome_id: overview.onboarding.welcomeId,
      }),
    ).toMatchObject({ repeated: true })
    await exchangeToken(payload, {
      grant_type: 'refresh_token',
      refresh_token: tokens.refresh_token,
    })
    const refreshed = await payload.findByID({ collection: 'users', id: kat.id })
    expect(refreshed.somiConnection?.lastConnectedAt).toBe(before.lastConnectedAt)
    expect(
      ((await callTool({ payload, user: refreshed }, 'panel_overview')) as { onboarding: unknown })
        .onboarding,
    ).toBeNull()
    await recordAgentConnection(payload, refreshed, 'ChatGPT')
    const reconnected = await payload.findByID({ collection: 'users', id: kat.id })
    expect(reconnected.somiConnection?.firstConnectedAt).toBe(before.firstConnectedAt)
    expect(reconnected.somiConnection?.welcomeId).toBe(before.welcomeId)
    expect(reconnected.somiConnection?.welcomeShownAt).toBe(
      refreshed.somiConnection?.welcomeShownAt,
    )
    expect(reconnected.role).toBe('editor')
    await payload.update({
      collection: 'users',
      id: kat.id,
      user: owner,
      overrideAccess: false,
      data: { somiConnection: { firstConnectedAt: '2000-01-01T00:00:00Z' } },
    })
    expect(
      (await payload.findByID({ collection: 'users', id: kat.id })).somiConnection
        ?.firstConnectedAt,
    ).toBe(before.firstConnectedAt)
  })
  it('shares internal calendar entries between the owner and editor with attributed authors', async () => {
    const result = (await callTool({ payload, user: editor }, 'add_calendar_entry', {
      title: 'Felles testmøte',
      starts_at: '2030-01-01T10:00:00+01:00',
      request_id: crypto.randomUUID(),
    })) as { id: string }
    for (const user of [owner, editor]) {
      const calendar = (await callTool({ payload, user }, 'list_calendar')) as { id: string }[]
      expect(calendar.some((c) => c.id === result.id)).toBe(true)
    }
    expect(
      (await payload.findByID({ collection: 'somi-calendar', id: result.id, depth: 0 })).createdBy,
    ).toBe(editor.id)
  })
  it('allows editorial text while blocking SEO and URL edits through the agent and direct API', async () => {
    const doc = await payload.create({
      collection: 'behandlinger',
      user: owner,
      overrideAccess: false,
      data: {
        title: 'Testbehandling',
        slug: 'test-governance',
        heroDesc: 'Original',
        meta: { title: 'SETAEI SEO' },
      },
    })
    const attempt = async (data: Record<string, unknown>) => {
      try {
        await payload.update({
          collection: 'behandlinger',
          id: doc.id,
          user: editor,
          overrideAccess: false,
          data,
        })
      } catch {}
    }
    await attempt({ meta: { title: 'Uautorisert SEO' } })
    await attempt({ slug: 'ny-url' })
    const after = await payload.findByID({ collection: 'behandlinger', id: doc.id })
    expect(after.meta?.title).toBe('SETAEI SEO')
    expect(after.slug).toBe('test-governance')
    const preview = (await callTool({ payload, user: editor }, 'treatment_update', {
      slug: doc.slug,
      changes: { heroDesc: 'Ny tekst' },
    })) as { confirm_token: string }
    expect((await payload.findByID({ collection: 'behandlinger', id: doc.id })).heroDesc).toBe(
      'Original',
    )
    await callTool({ payload, user: editor }, 'treatment_update', {
      confirm_token: preview.confirm_token,
    })
    expect((await payload.findByID({ collection: 'behandlinger', id: doc.id })).heroDesc).toBe(
      'Ny tekst',
    )
    await expect(
      callTool({ payload, user: editor }, 'treatment_update', {
        slug: doc.slug,
        changes: { metaTitle: 'Nei' },
      }),
    ).rejects.toThrow(/SETAEI/)
    // A preview made as owner cannot be confirmed after the same identity loses its owner role.
    const seoPreview = (await callTool({ payload, user: owner }, 'treatment_update', {
      slug: doc.slug,
      changes: { metaTitle: 'Forhåndsvist SEO' },
    })) as { confirm_token: string }
    await expect(
      callTool({ payload, user: { ...owner, role: 'editor' } }, 'treatment_update', {
        confirm_token: seoPreview.confirm_token,
      }),
    ).rejects.toThrow(/SETAEI/)
  })
  it('keeps developer submission separate from SETAEI approval, including forged fields', async () => {
    const request = await payload.create({
      collection: 'somi-change-requests',
      user: editor,
      overrideAccess: false,
      data: { title: 'Instagram', description: 'Koble til klinikkens konto', approval: 'approved' },
    })
    expect(request.approval).toBe('awaiting')
    await expect(
      payload.update({
        collection: 'somi-change-requests',
        id: request.id,
        user: editor,
        overrideAccess: false,
        data: { approval: 'approved' },
      }),
    ).rejects.toThrow()
    const approved = await payload.update({
      collection: 'somi-change-requests',
      id: request.id,
      user: owner,
      overrideAccess: false,
      data: { approval: 'approved' },
    })
    expect(approved.approval).toBe('approved')
    expect(approved.approvedBy).toBe(owner.id)
    const synced = await payload.update({
      collection: 'somi-change-requests',
      id: request.id,
      overrideAccess: true,
      data: { status: 'sendt' },
    })
    expect(synced.approval).toBe('approved')
    expect(synced.approvedBy).toBe(owner.id)
  })
  it('previews price edits without publishing and detects stale confirmations', async () => {
    const ctx = { payload, user: editor }
    const category = {
      title: 'Testkategori',
      items: [{ id: 'test', name: 'Testtjeneste', price: '500 kr' }],
    }
    const preview = (await callTool(ctx, 'price_update', {
      category_id: 'testkategori',
      category,
    })) as { confirm_token: string }
    const before = (await callTool(ctx, 'price_catalog')) as { categories: { id: string }[] }
    expect(before.categories.some((c) => c.id === 'testkategori')).toBe(false)
    const saved = await callTool(ctx, 'price_update', { confirm_token: preview.confirm_token })
    expect(saved).toMatchObject({ saved: true })
    const after = (await callTool(ctx, 'price_catalog')) as { categories: { id: string }[] }
    expect(after.categories.some((c) => c.id === 'testkategori')).toBe(true)
    const stale = (await callTool(ctx, 'price_update', {
      category_id: 'testkategori',
      category,
    })) as { confirm_token: string }
    await payload.updateGlobal({
      slug: 'price-list',
      user: editor,
      overrideAccess: false,
      data: { categories: [] },
    })
    await expect(
      callTool(ctx, 'price_update', { confirm_token: stale.confirm_token }),
    ).rejects.toThrow(/endret/)
  })
  it('creates blog drafts after confirmation, protects SEO and checks gallery publishing rights', async () => {
    const ctx = { payload, user: editor }
    const preview = (await callTool(ctx, 'post_update', {
      changes: {
        title: 'Arrangement i klinikken',
        body: 'Velkommen til informasjonsdag.',
        category: 'Arrangement',
      },
    })) as { confirm_token: string }
    const saved = await callTool(ctx, 'post_update', { confirm_token: preview.confirm_token })
    expect(saved).toMatchObject({ saved: true, published: false })
    const doc = (
      await payload.find({
        collection: 'posts',
        where: { slug: { equals: 'arrangement-i-klinikken' } },
      })
    ).docs[0]
    expect(doc.category).toBe('Arrangement')
    await expect(
      callTool(ctx, 'post_update', { post_id: doc.id, changes: { meta: { title: 'Nei' } } }),
    ).rejects.toThrow(/SETAEI/)
    try {
      await payload.update({
        collection: 'posts',
        id: doc.id,
        user: editor,
        overrideAccess: false,
        data: { meta: { title: 'Nei' } },
      })
    } catch {}
    expect((await payload.findByID({ collection: 'posts', id: doc.id })).meta?.title).not.toBe(
      'Nei',
    )
    const { Media } = await import('@/collections/Media')
    const hook = Media.hooks!.beforeChange![0]
    expect(() =>
      hook({ data: { showInResults: true, rightsConfirmed: false }, originalDoc: {} } as never),
    ).toThrow(/bruksrett/)
  })
  it('stores one attributed note for simultaneous duplicate requests', async () => {
    const request_id = crypto.randomUUID(),
      ctx = { payload, user: owner }
    const args = { customer_id: customer, note: 'Administrativ testoppfølging', request_id }
    const result = await Promise.all([
      callTool(ctx, 'add_customer_note', args),
      callTool(ctx, 'add_customer_note', args),
    ])
    expect(result[0]).toMatchObject({ saved: true })
    expect(result[1]).toMatchObject({ saved: true })
    const notes = await payload.find({
      collection: 'somi-notes',
      where: { customer: { equals: customer } },
      depth: 0,
    })
    expect(notes.docs).toHaveLength(1)
    expect(notes.docs[0].createdBy).toBe(owner.id)
    expect(
      await payload.count({
        collection: 'somi-audit',
        where: { resourceId: { equals: notes.docs[0].id } },
      }),
    ).toMatchObject({ totalDocs: 1 })
  })
  it('rejects forged native author and request fields', async () => {
    const note = await payload.create({
      collection: 'somi-notes',
      user: owner,
      overrideAccess: false,
      depth: 0,
      data: { customer, note: 'Test', requestKey: 'forged', createdBy: editor.id },
    })
    expect(note.createdBy).toBe(owner.id)
    expect(note.requestKey).not.toBe('forged')
  })
  it('exchanges codes once, rotates refresh tokens and revokes a complete session', async () => {
    const verifier = crypto.randomBytes(48).toString('base64url')
    const pending: PendingGrant = {
      clientId: 'https://chatgpt.com/oauth/client.json',
      redirectUri: 'https://chatgpt.com/connector_platform_oauth_redirect',
      challenge: crypto.createHash('sha256').update(verifier).digest('base64url'),
      state: 'test',
      nonce: crypto.randomUUID(),
      expiresAt: Date.now() + 60000,
    }
    const code = await issueCode({ payload, user: owner }, pending)
    const body = {
      grant_type: 'authorization_code',
      code,
      code_verifier: verifier,
      client_id: pending.clientId,
    }
    await expect(
      exchangeToken(payload, { ...body, code_verifier: 'x'.repeat(43) }),
    ).rejects.toThrow('invalid_grant')
    await expect(
      exchangeToken(payload, {
        ...body,
        client_id: 'https://claude.ai/oauth/mcp-oauth-client-metadata',
      }),
    ).rejects.toThrow('invalid_grant')
    const replayed = await exchangeToken(payload, body)
    await expect(exchangeToken(payload, body)).rejects.toThrow('invalid_grant')
    // A reused code revokes what it issued (RFC 6749 §4.1.2).
    await expect(oauthStaff(payload, `Bearer ${replayed.access_token}`)).rejects.toMatchObject({
      status: 401,
    })
    const fresh = await issueCode(
      { payload, user: owner },
      { ...pending, nonce: crypto.randomUUID() },
    )
    const token = await exchangeToken(payload, { ...body, code: fresh })
    expect((await oauthStaff(payload, `Bearer ${token.access_token}`)).user.id).toBe(owner.id)
    const next = await exchangeToken(payload, {
      grant_type: 'refresh_token',
      refresh_token: token.refresh_token,
      client_id: pending.clientId,
    })
    await expect(
      exchangeToken(payload, { grant_type: 'refresh_token', refresh_token: token.refresh_token }),
    ).rejects.toThrow('invalid_grant')
    await expect(oauthStaff(payload, `Bearer ${next.access_token}`)).rejects.toMatchObject({
      status: 401,
    })
    await revokeToken(payload, next.refresh_token)
    await expect(oauthStaff(payload, `Bearer ${token.access_token}`)).rejects.toMatchObject({
      status: 401,
    })
    await expect(oauthStaff(payload, `Bearer ${next.access_token}`)).rejects.toMatchObject({
      status: 401,
    })
  })
  it('permanently revokes sessions when a staff account is deactivated', async () => {
    const verifier = crypto.randomBytes(48).toString('base64url')
    const pending: PendingGrant = {
      clientId: 'https://claude.ai/oauth/mcp-oauth-client-metadata',
      redirectUri: 'https://claude.ai/api/mcp/auth_callback',
      challenge: crypto.createHash('sha256').update(verifier).digest('base64url'),
      state: 'test',
      nonce: crypto.randomUUID(),
      expiresAt: Date.now() + 60000,
    }
    const code = await issueCode({ payload, user: editor }, pending)
    const tokens = await exchangeToken(payload, {
      grant_type: 'authorization_code',
      code,
      code_verifier: verifier,
    })
    await payload.update({
      collection: 'users',
      id: editor.id,
      user: owner,
      overrideAccess: false,
      data: { active: false },
    })
    await payload.update({
      collection: 'users',
      id: editor.id,
      user: owner,
      overrideAccess: false,
      data: { active: true },
    })
    await expect(oauthStaff(payload, `Bearer ${tokens.access_token}`)).rejects.toMatchObject({
      status: 401,
    })
  })
  it('manages employees only as administrator, with preview, confirmation and guards', async () => {
    const ctx = { payload, user: owner }
    const suffix = crypto.randomUUID().slice(0, 8)
    const phone = `4${String(Math.floor(Math.random() * 1e7)).padStart(7, '0')}`
    // Editor cannot touch the tools at all.
    await expect(callTool({ payload, user: editor }, 'list_employees', {})).rejects.toMatchObject({
      status: 403,
    })
    // List never exposes phone numbers.
    const list = (await callTool(ctx, 'list_employees', {})) as {
      employees: Record<string, unknown>[]
    }
    expect(list.employees.some((e) => e.id === String(owner.id))).toBe(true)
    expect(JSON.stringify(list)).not.toMatch(/\+47\d{8}/)
    // Administrator can never be assigned via the agent.
    await expect(
      callTool(ctx, 'employee_create', { name: 'Ny Eier', phone, role: 'owner' }),
    ).rejects.toMatchObject({ status: 403 })
    await expect(
      callTool(ctx, 'employee_create', { name: 'Feil Nummer', phone: '123', role: 'staff' }),
    ).rejects.toThrow()
    // Preview creates nothing.
    const preview = (await callTool(ctx, 'employee_create', {
      name: `Test Ansatt ${suffix}`,
      phone,
      role: 'staff',
      customer_access: true,
    })) as { confirm_token: string; preview: { phone: string } }
    expect(preview.preview.phone).toMatch(/•/)
    expect(
      (
        await payload.find({
          collection: 'users',
          where: { phone: { equals: `+47${phone}` } },
          overrideAccess: true,
        })
      ).totalDocs,
    ).toBe(0)
    const made = (await callTool(ctx, 'employee_create', {
      confirm_token: preview.confirm_token,
    })) as {
      employee: { id: string; role: string; customerAccess: boolean }
    }
    expect(made.employee).toMatchObject({ role: 'staff', customerAccess: true })
    // Token is single use; duplicate phone refused.
    await expect(
      callTool(ctx, 'employee_create', { confirm_token: preview.confirm_token }),
    ).rejects.toThrow()
    await expect(
      callTool(ctx, 'employee_create', { name: 'Dobbel', phone, role: 'staff' }),
    ).rejects.toMatchObject({ status: 409 })
    const id = made.employee.id
    // Details show real permissions.
    const details = (await callTool(ctx, 'employee_details', { user_id: id })) as {
      permissions: { capability: string; allowed: boolean }[]
    }
    expect(details.permissions.find((p) => p.capability === 'customers')?.allowed).toBe(true)
    expect(details.permissions.find((p) => p.capability === 'settings')?.allowed).toBe(false)
    // Update: preview shows before/after; stale confirmation is rejected.
    const up = (await callTool(ctx, 'employee_update', {
      user_id: id,
      changes: { role: 'viewer', customer_access: false },
    })) as { confirm_token: string; preview: { before: { role: string }; after: { role: string } } }
    expect(up.preview.before.role).toBe('staff')
    expect(up.preview.after.role).toBe('viewer')
    await payload.update({
      collection: 'users',
      id,
      data: { name: 'Endret imens' },
      overrideAccess: true,
    })
    await expect(
      callTool(ctx, 'employee_update', { confirm_token: up.confirm_token }),
    ).rejects.toMatchObject({ status: 409 })
    const up2 = (await callTool(ctx, 'employee_update', {
      user_id: id,
      changes: { role: 'viewer', customer_access: false },
    })) as { confirm_token: string }
    await callTool(ctx, 'employee_update', { confirm_token: up2.confirm_token })
    expect((await payload.findByID({ collection: 'users', id, overrideAccess: true })).role).toBe(
      'viewer',
    )
    await expect(
      callTool(ctx, 'employee_update', { user_id: id, changes: { role: 'owner' } }),
    ).rejects.toMatchObject({ status: 403 })
    await expect(
      callTool(ctx, 'employee_update', { user_id: id, changes: { active: false } }),
    ).rejects.toThrow()
    // Guards: not self, not another administrator.
    await expect(
      callTool(ctx, 'employee_update', { user_id: String(owner.id), changes: { role: 'staff' } }),
    ).rejects.toMatchObject({ status: 403 })
    await expect(
      callTool(ctx, 'employee_set_active', { user_id: String(owner.id), active: false }),
    ).rejects.toMatchObject({ status: 403 })
    // Deactivate revokes tokens; reactivation does not revive them.
    const off = (await callTool(ctx, 'employee_set_active', { user_id: id, active: false })) as {
      confirm_token: string
    }
    await callTool(ctx, 'employee_set_active', { confirm_token: off.confirm_token })
    expect((await payload.findByID({ collection: 'users', id, overrideAccess: true })).active).toBe(
      false,
    )
    await expect(
      callTool(ctx, 'employee_set_active', { user_id: id, active: false }),
    ).rejects.toThrow()
    // Another administrator's confirm_token is not usable by someone else.
    const tok = (await callTool(ctx, 'employee_set_active', { user_id: id, active: true })) as {
      confirm_token: string
    }
    await expect(
      callTool({ payload, user: editor }, 'employee_set_active', {
        confirm_token: tok.confirm_token,
      }),
    ).rejects.toMatchObject({ status: 403 })
    await payload.delete({ collection: 'users', id, overrideAccess: true })
  })
})
