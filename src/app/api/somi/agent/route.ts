import { callTool, toolsFor, agentInstructions } from '@/lib/somi/agent'
import {
  staffContext,
  checkOrigin,
  readBody,
  privateJSON,
  errorResponse,
  PanelError,
} from '@/lib/somi/server'

export const dynamic = 'force-dynamic'
export async function GET(req: Request) {
  try {
    const ctx = await staffContext(req.headers)
    return privateJSON({ name: 'SOMI', instructions: agentInstructions, tools: toolsFor(ctx.user) })
  } catch (e) {
    return errorResponse(e)
  }
}
export async function POST(req: Request) {
  try {
    checkOrigin(req)
    const ctx = await staffContext(req.headers)
    const body = await readBody(req)
    if (
      typeof body.tool !== 'string' ||
      (body.arguments !== undefined &&
        (!body.arguments || typeof body.arguments !== 'object' || Array.isArray(body.arguments)))
    )
      throw new PanelError('Velg et verktøy og gyldige argumenter.')
    return privateJSON({
      result: await callTool(ctx, body.tool, body.arguments as Record<string, unknown> | undefined),
    })
  } catch (e) {
    return errorResponse(e)
  }
}
