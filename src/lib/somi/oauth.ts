import crypto from 'node:crypto'
import type { Payload } from 'payload'
import type { MongooseAdapter } from '@payloadcms/db-mongodb'
import { can } from './access'
import { PanelError, type StaffContext } from './server'
import { recordAgentConnection } from './onboarding'

export const oauthScope = 'somi:panel'
export const pendingCookie = 'somi-oauth-pending'
export const oauthOrigin = () =>
  new URL(process.env.PAYLOAD_URL || 'https://somiklinikken.no').origin
export const oauthResource = () => `${oauthOrigin()}/api/somi/mcp`
const random = () => crypto.randomBytes(32).toString('base64url')
const hash = (value: string) => crypto.createHash('sha256').update(value).digest('hex')
export const enabled = () => process.env.SOMI_EXTERNAL_AGENT_ENABLED === 'true'

export function clientKind(client: string): 'ChatGPT' | 'Claude' | null {
  if (
    client === 'https://chatgpt.com/oauth/client.json' ||
    /^https:\/\/chatgpt\.com\/oauth\/[A-Za-z0-9_-]{1,128}\/client\.json$/.test(client)
  )
    return 'ChatGPT'
  if (client === 'https://claude.ai/oauth/mcp-oauth-client-metadata') return 'Claude'
  return null
}
export function validRedirect(client: string, redirect: string) {
  const kind = clientKind(client)
  if (kind === 'Claude') return redirect === 'https://claude.ai/api/mcp/auth_callback'
  if (kind !== 'ChatGPT') return false
  const match = client.match(/^https:\/\/chatgpt\.com\/oauth\/([A-Za-z0-9_-]+)\/client\.json$/)
  if (match) return redirect === `https://chatgpt.com/connector/oauth/${match[1]}`
  return (
    redirect === 'https://chatgpt.com/connector_platform_oauth_redirect' ||
    /^https:\/\/chatgpt\.com\/connector\/oauth\/[A-Za-z0-9_-]{1,128}$/.test(redirect)
  )
}
export type PendingGrant = {
  clientId: string
  redirectUri: string
  challenge: string
  state: string
  nonce: string
  expiresAt: number
}
export function authorizeRequest(query: URLSearchParams): PendingGrant {
  const clientId = query.get('client_id') || '',
    redirectUri = query.get('redirect_uri') || ''
  const challenge = query.get('code_challenge') || '',
    state = query.get('state') || ''
  if (
    !validRedirect(clientId, redirectUri) ||
    query.get('response_type') !== 'code' ||
    query.get('code_challenge_method') !== 'S256' ||
    !/^[A-Za-z0-9_-]{43}$/.test(challenge) ||
    !state ||
    state.length > 2048 ||
    (query.has('scope') && query.get('scope') !== oauthScope) ||
    (query.has('resource') && query.get('resource') !== oauthResource())
  ) {
    throw new PanelError('Ugyldig SOMI-tilkobling. Start på nytt fra ChatGPT eller Claude.')
  }
  return {
    clientId,
    redirectUri,
    challenge,
    state,
    nonce: random(),
    expiresAt: Date.now() + 30 * 60_000,
  }
}
function signature(value: string) {
  if (!process.env.PAYLOAD_SECRET) throw new PanelError('Tilkobling er ikke konfigurert.', 503)
  return crypto
    .createHmac('sha256', process.env.PAYLOAD_SECRET)
    .update(`somi-oauth:${value}`)
    .digest('base64url')
}
export function sealPending(pending: PendingGrant) {
  const value = Buffer.from(JSON.stringify(pending)).toString('base64url')
  return `${value}.${signature(value)}`
}
export function openPending(cookie: string | undefined): PendingGrant | null {
  if (!cookie || cookie.length > 6000) return null
  const [value, sig, extra] = cookie.split('.')
  if (!value || !sig || extra || !/^[A-Za-z0-9_-]{43}$/.test(sig)) return null
  if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(signature(value)))) return null
  try {
    const pending: PendingGrant = JSON.parse(Buffer.from(value, 'base64url').toString())
    if (pending.expiresAt <= Date.now() || !validRedirect(pending.clientId, pending.redirectUri))
      return null
    return pending
  } catch {
    return null
  }
}
export function authMetadata() {
  const base = oauthOrigin()
  return {
    issuer: base,
    authorization_endpoint: `${base}/api/somi/authorize`,
    token_endpoint: `${base}/api/somi/token`,
    revocation_endpoint: `${base}/api/somi/revoke`,
    response_types_supported: ['code'],
    grant_types_supported: ['authorization_code', 'refresh_token'],
    code_challenge_methods_supported: ['S256'],
    scopes_supported: [oauthScope],
    token_endpoint_auth_methods_supported: ['none'],
    authorization_response_iss_parameter_supported: true,
    client_id_metadata_document_supported: true,
  }
}
export const resourceMetadata = () => ({
  resource: oauthResource(),
  authorization_servers: [oauthOrigin()],
  scopes_supported: [oauthScope],
  bearer_methods_supported: ['header'],
})

// Native atomic consume prevents two clients from exchanging the same code/refresh token.
function tokenStore(payload: Payload) {
  return (payload.db as unknown as MongooseAdapter).collections['somi-oauth']
}
export async function issueCode(ctx: StaffContext, pending: PendingGrant) {
  const code = crypto
    .createHmac('sha256', process.env.PAYLOAD_SECRET!)
    .update(`code:${pending.nonce}:${ctx.user.id}`)
    .digest('base64url')
  // Deterministic hash makes a consent nonce single-use even with simultaneous approve requests.
  try {
    await ctx.payload.create({
      collection: 'somi-oauth',
      overrideAccess: true,
      data: {
        tokenHash: hash(code),
        kind: 'code',
        userId: String(ctx.user.id),
        clientId: pending.clientId,
        sessionId: hash(pending.nonce),
        expiresAt: new Date(Date.now() + 600_000).toISOString(),
        challenge: pending.challenge,
        redirectUri: pending.redirectUri,
      },
    })
  } catch (e) {
    // A second approve (double click, retry) hits the unique tokenHash: answer clearly, not 500.
    const duplicate =
      /duplicate|E11000|unique|value must be unique/i.test(String((e as Error)?.message)) ||
      (e as { code?: number })?.code === 11000
    if (duplicate)
      throw new PanelError('Tilkoblingen er allerede godkjent. Gå tilbake til ChatGPT eller Claude.', 409)
    throw e
  }
  return code
}
type Grant = {
  userId: string
  clientId: string
  sessionId: string
  challenge?: string
  redirectUri?: string
}
async function freshUser(payload: Payload, id: string) {
  const user = await payload.findByID({
    collection: 'users',
    id,
    overrideAccess: true,
    depth: 0,
    disableErrors: true,
  })
  if (!user || !can(user, 'panel')) throw new PanelError('invalid_grant', 400)
  return user
}
async function createTokens(payload: Payload, grant: Grant) {
  const access = `somi_at_${random()}`,
    refresh = `somi_rt_${random()}`
  const common = { userId: grant.userId, clientId: grant.clientId, sessionId: grant.sessionId }
  await payload.create({
    collection: 'somi-oauth',
    overrideAccess: true,
    data: {
      ...common,
      kind: 'access',
      tokenHash: hash(access),
      expiresAt: new Date(Date.now() + 3600_000).toISOString(),
    },
  })
  await payload.create({
    collection: 'somi-oauth',
    overrideAccess: true,
    data: {
      ...common,
      kind: 'refresh',
      tokenHash: hash(refresh),
      expiresAt: new Date(Date.now() + 30 * 86400_000).toISOString(),
    },
  })
  return {
    access_token: access,
    refresh_token: refresh,
    token_type: 'Bearer',
    expires_in: 3600,
    scope: oauthScope,
  }
}
export async function exchangeToken(payload: Payload, body: Record<string, string>) {
  const isCode = body.grant_type === 'authorization_code'
  if (!isCode && body.grant_type !== 'refresh_token') throw new PanelError('unsupported_grant_type')
  if (body.resource && body.resource !== oauthResource()) throw new PanelError('invalid_target')
  if (body.scope && body.scope !== oauthScope) throw new PanelError('invalid_scope')
  const secret = isCode ? body.code : body.refresh_token
  if (!secret || secret.length > 256) throw new PanelError('invalid_grant')
  const store = tokenStore(payload)
  const filter = {
    tokenHash: hash(secret),
    kind: isCode ? 'code' : 'refresh',
    expiresAt: { $gt: new Date() },
    consumed: { $ne: true },
    revoked: { $ne: true },
  }
  const grant = (await store.findOne(filter).lean()) as unknown as Grant | null
  if (!grant) {
    // RFC 6749 §4.1.2: a reused authorization code, like a reused refresh token,
    // revokes everything already issued from it.
    const replay = (await store
      .findOne({ tokenHash: hash(secret), kind: isCode ? 'code' : 'refresh', consumed: true })
      .lean()) as unknown as Grant | null
    if (replay && (!body.client_id || body.client_id === replay.clientId))
      await store.updateMany({ sessionId: replay.sessionId }, { $set: { revoked: true } })
    throw new PanelError('invalid_grant')
  }
  if (
    (body.client_id && body.client_id !== grant.clientId) ||
    (isCode && body.redirect_uri && body.redirect_uri !== grant.redirectUri)
  )
    throw new PanelError('invalid_grant')
  if (
    isCode &&
    (!/^[A-Za-z0-9._~-]{43,128}$/.test(body.code_verifier || '') ||
      crypto.createHash('sha256').update(body.code_verifier).digest('base64url') !==
        grant.challenge)
  )
    throw new PanelError('invalid_grant')
  const user = await freshUser(payload, grant.userId)
  const consumed = await store.findOneAndUpdate(filter, { $set: { consumed: true } }).lean()
  if (!consumed) throw new PanelError('invalid_grant')
  const tokens = await createTokens(payload, grant)
  // Expired rows are useless; drop those older than a week so the collection does not grow forever.
  void store
    .deleteMany({ expiresAt: { $lt: new Date(Date.now() - 7 * 86400_000) } })
    .catch(() => undefined)
  if (isCode) {
    const client = clientKind(grant.clientId)
    if (client) await recordAgentConnection(payload, user, client)
  }
  return tokens
}
export async function oauthStaff(payload: Payload, authorization: string): Promise<StaffContext> {
  const token = authorization.match(/^Bearer (somi_at_[A-Za-z0-9_-]{43})$/)?.[1]
  if (!token) throw new PanelError('invalid_token', 401)
  const grant = (await tokenStore(payload)
    .findOne({
      tokenHash: hash(token),
      kind: 'access',
      expiresAt: { $gt: new Date() },
      revoked: { $ne: true },
    })
    .lean()) as unknown as Grant | null
  if (!grant) throw new PanelError('invalid_token', 401)
  try {
    return { payload, user: await freshUser(payload, grant.userId) }
  } catch {
    throw new PanelError('invalid_token', 401)
  }
}
export async function revokeToken(payload: Payload, token: string) {
  if (!token || token.length > 256) return
  const store = tokenStore(payload)
  const grant = (await store.findOne({ tokenHash: hash(token) }).lean()) as unknown as Grant | null
  if (grant) await store.updateMany({ sessionId: grant.sessionId }, { $set: { revoked: true } })
}
export async function revokeMine(ctx: StaffContext) {
  await tokenStore(ctx.payload).updateMany(
    { userId: String(ctx.user.id) },
    { $set: { revoked: true } },
  )
}
