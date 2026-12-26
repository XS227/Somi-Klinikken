import { preferences } from '@/lib/circle'

export const dynamic = 'force-dynamic'

const mask = (p: string) => (p.length > 7 ? p.slice(0, 4) + ' ••• ' + p.slice(-2) : '')

// Kun for innlogget kunde (Vipps-økt). Returnerer aldri fullt telefonnummer.
export async function GET() {
  try {
    const me = await preferences()
    if (!me) return Response.json({ loggedIn: false }, { headers: { 'Cache-Control': 'private, no-store' } })
    return Response.json({ loggedIn: true, phone: mask(me.phone), member: me.member }, { headers: { 'Cache-Control': 'private, no-store' } })
  } catch {
    return Response.json({ loggedIn: false }, { headers: { 'Cache-Control': 'private, no-store' } })
  }
}
