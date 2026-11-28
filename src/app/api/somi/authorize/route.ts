import { cookies } from 'next/headers'
import { NextResponse } from 'next/server'
import {
  authorizeRequest,
  enabled,
  issueCode,
  oauthOrigin,
  openPending,
  pendingCookie,
  sealPending,
} from '@/lib/somi/oauth'
import {
  checkOrigin,
  errorResponse,
  PanelError,
  privateJSON,
  readBody,
  staffContext,
} from '@/lib/somi/server'

export const dynamic = 'force-dynamic'
export async function GET(req: Request) {
  try {
    if (!enabled())
      throw new PanelError('Ekstern SOMI-tilkobling er ikke aktivert på serveren.', 503)
    const pending = authorizeRequest(new URL(req.url).searchParams)
    const response = NextResponse.redirect(new URL('/admin/somi-connect', oauthOrigin()))
    response.headers.set('Cache-Control', 'no-store')
    response.headers.set('Referrer-Policy', 'no-referrer')
    response.cookies.set(pendingCookie, sealPending(pending), {
      httpOnly: true,
      secure: oauthOrigin().startsWith('https:'),
      sameSite: 'lax',
      path: '/',
      maxAge: 1800,
    })
    return response
  } catch (e) {
    return errorResponse(e)
  }
}
export async function POST(req: Request) {
  try {
    checkOrigin(req)
    if (!enabled()) throw new PanelError('Tilkobling er ikke aktivert.', 503)
    const ctx = await staffContext(req.headers)
    const pending = openPending((await cookies()).get(pendingCookie)?.value)
    const body = await readBody(req)
    if (
      !pending ||
      body.nonce !== pending.nonce ||
      !['approve', 'deny'].includes(String(body.action))
    )
      throw new PanelError('Tilkoblingen har utløpt eller er ugyldig.')
    const redirect = new URL(pending.redirectUri)
    redirect.searchParams.set('state', pending.state)
    redirect.searchParams.set('iss', oauthOrigin())
    if (body.action === 'approve') redirect.searchParams.set('code', await issueCode(ctx, pending))
    else redirect.searchParams.set('error', 'access_denied')
    const response = privateJSON({ redirect: redirect.toString() })
    ;(await cookies()).delete(pendingCookie)
    return response
  } catch (e) {
    return errorResponse(e)
  }
}
