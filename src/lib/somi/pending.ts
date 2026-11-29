import crypto from 'crypto'
import { PanelError, type StaffContext } from './server'
const TTL_MS = 30 * 60 * 1000
const hash = (t: string) => crypto.createHash('sha256').update(t).digest('hex')
export async function createPending(ctx: StaffContext, kind: string, payload: unknown) {
  const token = crypto.randomBytes(12).toString('hex')
  // Rydd opp i utløpte bekreftelser.
  await ctx.payload.delete({
    collection: 'somi-pending-actions',
    where: { expiresAt: { less_than: new Date().toISOString() } },
    overrideAccess: true,
  })
  await ctx.payload.create({
    collection: 'somi-pending-actions',
    overrideAccess: true,
    data: {
      tokenHash: hash(token),
      actor: String(ctx.user.id),
      kind,
      payload: payload as Record<string, unknown>,
      expiresAt: new Date(Date.now() + TTL_MS).toISOString(),
    },
  })
  return token
}

export async function takePending(ctx: StaffContext, kind: string, token: string) {
  if (!/^[a-f0-9]{24}$/.test(token)) throw new PanelError('Ugyldig bekreftelseskode.')
  const found = await ctx.payload.find({
    collection: 'somi-pending-actions',
    where: { tokenHash: { equals: hash(token) } },
    limit: 1,
    overrideAccess: true,
  })
  const p = found.docs[0] as unknown as
    | { id: string; actor: string; kind: string; payload: unknown; expiresAt: string }
    | undefined
  if (!p || p.actor !== String(ctx.user.id) || p.kind !== kind)
    throw new PanelError('Fant ingen ventende forhåndsvisning. Lag en ny forhåndsvisning.')
  await ctx.payload.delete({ collection: 'somi-pending-actions', id: p.id, overrideAccess: true })
  if (Date.parse(p.expiresAt) < Date.now())
    throw new PanelError('Forhåndsvisningen er utløpt (30 min). Lag en ny.')
  return p.payload
}
