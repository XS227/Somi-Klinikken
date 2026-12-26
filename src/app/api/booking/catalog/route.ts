import { getPayload } from 'payload'
import config from '@/payload.config'
import { readPrices } from '@/lib/somi/prices'
import { buildCatalog } from '@/lib/booking/catalog'

export const dynamic = 'force-dynamic'

// Offentlig: samme behandlinger og priser som /priser (prislisten i panelet).
export async function GET() {
  try {
    const { categories, updatedAt } = await readPrices(await getPayload({ config }))
    return Response.json({ categories: buildCatalog(categories), updatedAt }, { headers: { 'Cache-Control': 'no-store' } })
  } catch {
    return Response.json({ error: 'Kunne ikke hente behandlinger.' }, { status: 503 })
  }
}
