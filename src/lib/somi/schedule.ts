import type { Where } from 'payload'

/** Innlegg som er synlige i lister, forside og sitemap: publisert og ikke planlagt frem i tid. */
export function visiblePostsWhere(now: Date = new Date()): Where {
  return {
    and: [
      { published: { not_equals: false } },
      {
        or: [
          { publishedDate: { exists: false } },
          { publishedDate: { less_than_equal: now.toISOString() } },
        ],
      },
    ],
  }
}

/** Planlagt = publisert med publiseringstidspunkt frem i tid. */
export const isScheduled = (
  post: { published?: boolean | null; publishedDate?: string | null },
  now = Date.now(),
) => post.published !== false && !!post.publishedDate && Date.parse(post.publishedDate) > now
