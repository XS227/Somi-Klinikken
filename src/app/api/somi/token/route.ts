import { getPayload } from 'payload'
import config from '@payload-config'
import { enabled, exchangeToken } from '@/lib/somi/oauth'
import { PanelError, privateJSON } from '@/lib/somi/server'

import { tokenBody } from '@/lib/somi/oauth-http'

export const dynamic = 'force-dynamic'
export async function POST(req: Request) {
  try {
    if (!enabled()) return privateJSON({ error: 'temporarily_unavailable' }, 503)
    const body = await tokenBody(req)
    return privateJSON(await exchangeToken(await getPayload({ config }), body))
  } catch (e) {
    return privateJSON(
      { error: e instanceof PanelError ? e.message : 'server_error' },
      e instanceof PanelError ? e.status : 500,
    )
  }
}
