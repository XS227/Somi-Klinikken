import crypto from 'node:crypto'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { getPayload, type Payload } from 'payload'
import config from '@/payload.config'
import { callTool } from '@/lib/somi/agent'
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
    const token = await exchangeToken(payload, body)
    await expect(exchangeToken(payload, body)).rejects.toThrow('invalid_grant')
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
})
