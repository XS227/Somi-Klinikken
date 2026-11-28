import crypto from 'node:crypto'
import { describe, expect, it, vi } from 'vitest'
import {
  authorizeRequest,
  clientKind,
  openPending,
  sealPending,
  validRedirect,
} from '@/lib/somi/oauth'

describe('SOMI OAuth request boundary', () => {
  it('binds verified clients to their own callback and rejects lookalike hosts', () => {
    expect(clientKind('https://chatgpt.com.attacker.example/oauth/client.json')).toBeNull()
    expect(
      validRedirect(
        'https://claude.ai/oauth/mcp-oauth-client-metadata',
        'https://chatgpt.com/connector_platform_oauth_redirect',
      ),
    ).toBe(false)
    expect(
      validRedirect(
        'https://chatgpt.com/oauth/abc/client.json',
        'https://chatgpt.com/connector/oauth/def',
      ),
    ).toBe(false)
    expect(
      validRedirect(
        'https://chatgpt.com/oauth/abc/client.json',
        'https://chatgpt.com/connector/oauth/abc',
      ),
    ).toBe(true)
  })
  it('requires S256, the exact resource and a bounded state', () => {
    const query = new URLSearchParams({
      client_id: 'https://chatgpt.com/oauth/client.json',
      redirect_uri: 'https://chatgpt.com/connector_platform_oauth_redirect',
      response_type: 'code',
      code_challenge_method: 'S256',
      code_challenge: 'a'.repeat(43),
      state: 'state',
    })
    expect(authorizeRequest(query).clientId).toContain('chatgpt.com')
    query.set('code_challenge_method', 'plain')
    expect(() => authorizeRequest(query)).toThrow('Ugyldig')
    query.set('code_challenge_method', 'S256')
    query.set('resource', 'https://other.example/api')
    expect(() => authorizeRequest(query)).toThrow('Ugyldig')
  })
  it('rejects altered or expired consent cookies', () => {
    vi.stubEnv('PAYLOAD_SECRET', 'unit-test-only-secret')
    const pending = {
      clientId: 'https://claude.ai/oauth/mcp-oauth-client-metadata',
      redirectUri: 'https://claude.ai/api/mcp/auth_callback',
      challenge: 'a'.repeat(43),
      state: 'test',
      nonce: crypto.randomUUID(),
      expiresAt: Date.now() + 10000,
    }
    const sealed = sealPending(pending)
    expect(openPending(sealed)).toEqual(pending)
    expect(openPending(sealed.slice(0, -1) + (sealed.endsWith('a') ? 'b' : 'a'))).toBeNull()
    expect(openPending(sealPending({ ...pending, expiresAt: Date.now() - 1 }))).toBeNull()
    vi.unstubAllEnvs()
  })
})
