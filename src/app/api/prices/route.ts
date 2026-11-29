import { getPayload } from 'payload'
import config from '@/payload.config'
import { readPrices } from '@/lib/somi/prices'
export const dynamic = 'force-dynamic'
export async function GET() {
  try {
    return Response.json(await readPrices(await getPayload({ config })), {
      headers: { 'Cache-Control': 'no-store' },
    })
  } catch {
    return Response.json({ error: 'Kunne ikke hente priser.' }, { status: 503 })
  }
}
