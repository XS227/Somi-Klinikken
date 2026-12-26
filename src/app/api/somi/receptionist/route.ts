import { getPayload } from 'payload'
import config from '@payload-config'
import { checkOrigin, errorResponse, privateJSON, readBody } from '@/lib/somi/server'
import { PanelError } from '@/lib/somi/errors'
import { loadReceptionData, makeRateLimiter, parseRequest } from '@/lib/somi/receptionist'
import { answer, frontConfig } from '@/lib/somi/front-agent'

export const dynamic = 'force-dynamic'
// Offentlig, uten innlogging. Ingen meldinger lagres eller logges.
const allow = makeRateLimiter(20, 60_000)
const allowHour = makeRateLimiter(100, 3_600_000)

export async function POST(req: Request) {
  try {
    // Av som standard. Slås på med SOMI_FRONT_RECEPTIONIST_ENABLED=true etter godkjenning.
    if (!frontConfig().enabled) return privateJSON({ error: 'Resepsjonisten er ikke åpnet ennå.' }, 404)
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
    const data = await loadReceptionData(payload, parsed.context.slug)
    const r = await answer(parsed.message, parsed.history, data)
    return privateJSON({ reply: r.reply, links: r.links, handoff: r.handoff, topic: r.topic })
  } catch (error) {
    return errorResponse(error)
  }
}
