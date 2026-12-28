import { getPayload } from 'payload'
import config from '@payload-config'
import { readBody, checkOrigin, errorResponse } from '@/lib/somi/server'
import { countVisit } from '@/lib/somi/visits'
import { clinicEvent } from '@/lib/felles/besok/visits.mjs'
import { makeRateLimiter } from '@/lib/somi/receptionist'

const allow = makeRateLimiter(1200, 60_000)
export async function POST(req: Request) {
  try {
    if (!req.headers.get('origin') || (req.headers.get('sec-fetch-site') ?? 'same-origin') !== 'same-origin')
      return new Response(null, {status:403})
    checkOrigin(req)
    if (!allow('visits')) return new Response(null, {status:429})
    if (Number(req.headers.get('content-length')) > 384) return new Response(null, {status:413})
    const data = await readBody(req)
    if (!clinicEvent(data)) return new Response(null, {status:400})
    if (data.source !== 'test') await countVisit(await getPayload({ config }),data)
    return new Response(null,{status:204, headers:{'Cache-Control':'no-store'}})
  } catch (error) {
    return errorResponse(error)
  }
}
