import { getPayload } from 'payload'
import config from '@payload-config'
import { checkOrigin, errorResponse, privateJSON, readBody } from '@/lib/somi/server'
import { PanelError } from '@/lib/somi/errors'
import { loadReceptionData, makeRateLimiter, parseRequest, respond } from '@/lib/somi/receptionist'

export const dynamic = 'force-dynamic'
// Offentlig, uten innlogging. Ingen meldinger lagres eller logges.
const allow = makeRateLimiter(20, 60_000)
const allowHour = makeRateLimiter(100, 3_600_000)

export async function POST(req: Request) {
  try {
    checkOrigin(req)
    const ip =
      req.headers.get('x-real-ip') ||
      req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
      'unknown'
    if (!allow(ip) || !allowHour(ip))
      return privateJSON({ error: 'For mange spørsmål akkurat nå. Prøv igjen om litt.' }, 429)
    let parsed
    try {
      parsed = parseRequest(await readBody(req))
    } catch (e) {
      if (e instanceof PanelError) throw e
      throw new PanelError((e as Error).message)
    }
    const payload = await getPayload({ config })
    const data = await loadReceptionData(payload, parsed.context)
    return privateJSON(respond(parsed.message, data))
  } catch (error) {
    return errorResponse(error)
  }
}
