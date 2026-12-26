import { getProvider } from '@/lib/booking/provider'

export const dynamic = 'force-dynamic'

// Offentlig. Uten Hano-kobling: connected=false og ingen tider (vi finner ikke på ledighet).
export async function GET(req: Request) {
  const u = new URL(req.url)
  const service = u.searchParams.get('service') || ''
  const month = u.searchParams.get('month') || ''
  if (!/^[a-z0-9-]+\/[a-z0-9-]+$/.test(service) || !/^\d{4}-(0[1-9]|1[0-2])$/.test(month))
    return Response.json({ error: 'Ugyldig forespørsel.' }, { status: 400 })
  const provider = getProvider()
  if (!provider) return Response.json({ connected: false, slots: [] }, { headers: { 'Cache-Control': 'no-store' } })
  try {
    return Response.json({ connected: true, slots: await provider.availability(service, month) }, { headers: { 'Cache-Control': 'no-store' } })
  } catch {
    return Response.json({ connected: false, slots: [], error: 'Timesystemet svarer ikke.' }, { status: 502 })
  }
}
