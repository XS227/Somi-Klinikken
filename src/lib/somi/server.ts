import { getPayload, type Payload } from 'payload'
import config from '@payload-config'
import { can, type Capability } from './access'
import type { User } from '@/payload-types'

export type StaffContext = { payload: Payload; user: User }
export class PanelError extends Error {
  constructor(
    message: string,
    public status = 400,
  ) {
    super(message)
  }
}
export async function staffContext(headers: Headers): Promise<StaffContext> {
  const payload = await getPayload({ config })
  const { user } = await payload.auth({ headers })
  if (!user) throw new PanelError('Logg inn i SOMI-panelet.', 401)
  if (!can(user, 'panel')) throw new PanelError('Du mangler aktiv medarbeidertilgang.', 403)
  return { payload, user }
}
export function requireCapability(ctx: StaffContext, capability: Capability) {
  if (!can(ctx.user, capability))
    throw new PanelError('Rollen din har ikke tilgang til denne handlingen.', 403)
}
export function checkOrigin(req: Request) {
  const origin = req.headers.get('origin')
  const configured = new URL(process.env.PAYLOAD_URL || 'https://somiklinikken.no').origin
  if (origin && origin !== new URL(req.url).origin && origin !== configured)
    throw new PanelError('Ugyldig opprinnelse.', 403)
  if (
    !origin &&
    !/^Bearer\s+\S+$/i.test(req.headers.get('authorization') || '') &&
    req.headers.get('x-somi-panel') !== '1'
  ) {
    throw new PanelError('Mangler forespørselsbekreftelse.', 403)
  }
}
export async function readBody(req: Request): Promise<Record<string, unknown>> {
  if (!req.headers.get('content-type')?.startsWith('application/json'))
    throw new PanelError('Bruk application/json.', 415)
  const reader = req.body?.getReader()
  if (!reader) throw new PanelError('Mangler forespørsel.')
  let raw = '',
    bytes = 0
  const decoder = new TextDecoder()
  while (true) {
    const { done, value } = await reader.read()
    if (done) break
    bytes += value.byteLength
    if (bytes > 16384) {
      await reader.cancel()
      throw new PanelError('Forespørselen er for stor.', 413)
    }
    raw += decoder.decode(value, { stream: true })
  }
  raw += decoder.decode()
  try {
    const value: unknown = JSON.parse(raw)
    if (value && typeof value === 'object' && !Array.isArray(value))
      return value as Record<string, unknown>
  } catch {
    /* handled below */
  }
  throw new PanelError('Ugyldig JSON.')
}
export const privateJSON = (data: unknown, status = 200) =>
  Response.json(data, {
    status,
    headers: {
      'Cache-Control': 'no-store',
      'X-Robots-Tag': 'noindex, nofollow',
      Vary: 'Cookie, Authorization',
    },
  })
export function errorResponse(error: unknown) {
  if (error instanceof PanelError) return privateJSON({ error: error.message }, error.status)
  console.error(
    '[SOMI-panelet] Handlingen kunne ikke fullføres',
    error instanceof Error ? error.name : 'UnknownError',
  )
  return privateJSON({ error: 'Handlingen kunne ikke fullføres. Prøv igjen senere.' }, 500)
}
