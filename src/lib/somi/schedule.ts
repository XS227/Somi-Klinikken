import type { Payload, Where } from 'payload'

/**
 * Innlegg som er synlige i lister, forside og sitemap: publisert og ikke planlagt frem i tid.
 * Planlagte hentes først og utelates på id. Et «eldre enn nå»-filter ville også skjult gamle innlegg
 * der publishedDate er lagret som tekst i databasen.
 */
export async function visiblePostsWhere(payload: Payload, now: Date = new Date()): Promise<Where> {
  const scheduled = await payload.find({
    collection: 'posts',
    where: { publishedDate: { greater_than: now.toISOString() } },
    limit: 500,
    depth: 0,
    overrideAccess: true,
  })
  const published: Where = { published: { not_equals: false } }
  const ids = scheduled.docs.map((d) => d.id)
  return ids.length ? { and: [published, { id: { not_in: ids } }] } : published
}

/** Planlagt = publisert med publiseringstidspunkt frem i tid. */
export const isScheduled = (
  post: { published?: boolean | null; publishedDate?: string | null },
  now = Date.now(),
) => post.published !== false && !!post.publishedDate && Date.parse(post.publishedDate) > now
