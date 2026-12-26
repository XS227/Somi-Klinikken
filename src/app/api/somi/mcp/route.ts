import { agentInstructions, callTool, toolsFor } from '@/lib/somi/agent'
import { checkOrigin, errorResponse, PanelError, privateJSON, readBody } from '@/lib/somi/server'
import { getPayload } from 'payload'
import config from '@payload-config'
import { enabled, oauthOrigin, oauthStaff } from '@/lib/somi/oauth'
import { ADAPTER_VERSION } from '@/lib/somi/manifest'

export const dynamic = 'force-dynamic'
async function mcpStaff(req: Request) {
  if (!enabled()) throw new PanelError('Ekstern SOMI-tilkobling er ikke aktivert.', 503)
  return oauthStaff(await getPayload({ config }), req.headers.get('authorization') || '')
}
function failure(error: unknown) {
  const response = errorResponse(error)
  if (error instanceof PanelError && error.status === 401)
    response.headers.set(
      'WWW-Authenticate',
      `Bearer resource_metadata="${oauthOrigin()}/.well-known/oauth-protected-resource/api/somi/mcp", scope="somi:panel"`,
    )
  return response
}
export async function GET(req: Request) {
  try {
    await mcpStaff(req)
    return new Response(null, {
      status: 405,
      headers: { Allow: 'POST', 'Cache-Control': 'no-store' },
    })
  } catch (e) {
    return failure(e)
  }
}
export async function POST(req: Request) {
  try {
    // Autentisering først: uten token skal klienten få 401 + WWW-Authenticate for å starte OAuth.
    const ctx = await mcpStaff(req)
    checkOrigin(req)
    const body = await readBody(req)
    const id = body.id
    if (
      body.jsonrpc !== '2.0' ||
      typeof body.method !== 'string' ||
      (id !== undefined && typeof id !== 'string' && typeof id !== 'number')
    )
      return privateJSON(
        { jsonrpc: '2.0', id: null, error: { code: -32600, message: 'Invalid request' } },
        400,
      )
    if (id === undefined && body.method.startsWith('notifications/'))
      return new Response(null, { status: 202, headers: { 'Cache-Control': 'no-store' } })
    const result = (value: unknown) =>
      privateJSON({ jsonrpc: '2.0', id: id ?? null, result: value })
    if (body.method === 'initialize')
      return result({
        protocolVersion: '2025-03-26',
        capabilities: { tools: {} },
        serverInfo: { name: 'somi', version: ADAPTER_VERSION, title: 'SOMI · SOMI Klinikken' },
        instructions: agentInstructions,
      })
    if (body.method === 'ping') return result({})
    if (body.method === 'tools/list') return result({ tools: toolsFor(ctx.user) })
    if (body.method === 'tools/call') {
      const params = body.params as { name?: unknown; arguments?: unknown } | undefined
      if (
        typeof params?.name !== 'string' ||
        (params.arguments !== undefined &&
          (!params.arguments ||
            typeof params.arguments !== 'object' ||
            Array.isArray(params.arguments)))
      )
        throw new PanelError('Invalid tool arguments')
      try {
        const data = await callTool(
          ctx,
          params.name,
          params.arguments as Record<string, unknown> | undefined,
        )
        return result({ content: [{ type: 'text', text: JSON.stringify(data) }], isError: false })
      } catch (e) {
        if (e instanceof PanelError)
          return result({ content: [{ type: 'text', text: e.message }], isError: true })
        throw e
      }
    }
    return privateJSON({
      jsonrpc: '2.0',
      id: id ?? null,
      error: { code: -32601, message: 'Method not found' },
    })
  } catch (e) {
    return failure(e)
  }
}
