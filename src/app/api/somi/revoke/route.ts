import { getPayload } from 'payload'
import config from '@payload-config'
import { revokeMine, revokeToken } from '@/lib/somi/oauth'
import { checkOrigin, errorResponse, privateJSON, staffContext } from '@/lib/somi/server'
import { tokenBody } from '@/lib/somi/oauth-http'

export async function POST(req: Request) {
  try {
    const body = await tokenBody(req)
    if (body.action === 'revoke_mine') {
      checkOrigin(req)
      await revokeMine(await staffContext(req.headers))
    } else await revokeToken(await getPayload({ config }), body.token || '')
    return privateJSON({})
  } catch (e) {
    return errorResponse(e)
  }
}
