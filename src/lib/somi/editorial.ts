import { createPending, takePending } from './pending'
import { makeSlug } from './governance'
import { readPrices, validatePrices, pricesToCms, type PriceCategory } from './prices'
import { PanelError, requireCapability, type StaffContext } from './server'

export const editorialToolNames = new Set([
  'price_catalog',
  'price_update',
  'price_category_manage',
  'list_posts',
  'post_details',
  'post_update',
  'list_media',
])
const text = (v: unknown, max: number, required = false) => {
  if (v === undefined && !required) return ''
  if (
    typeof v !== 'string' ||
    v.length > max ||
    (required && !v.trim()) ||
    /<\s*script|javascript:/i.test(v)
  )
    throw new PanelError('Ugyldig tekstfelt.')
  return v.trim()
}
type PostChanges = {
  title?: string
  excerpt?: string
  body?: string
  category?: string
  featuredImage?: string
  published?: boolean
}
export function validatePost(raw: unknown): PostChanges {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw))
    throw new PanelError('changes må være et objekt.')
  const out: Record<string, unknown> = {}
  for (const [k, v] of Object.entries(raw)) {
    if (!['title', 'excerpt', 'body', 'category', 'featuredImage', 'published'].includes(k))
      throw new PanelError('SEO, URL og oppsett krever SETAEI-godkjenning via request_change.')
    if (k === 'published') {
      if (typeof v !== 'boolean') throw new PanelError('published må være true eller false.')
      out[k] = v
    } else if (k === 'featuredImage') {
      if (typeof v !== 'string' || !/^[a-f\d]{24}$/.test(v))
        throw new PanelError('Velg eksakt bilde-ID fra list_media.')
      out[k] = v
    } else
      out[k] = text(
        v,
        k === 'body' ? 10000 : k === 'excerpt' ? 600 : 200,
        k === 'title' || k === 'body',
      )
  }
  if (!Object.keys(out).length) throw new PanelError('Ingen endringer oppgitt.')
  return out as PostChanges
}
// Kun ren tekst inn via KI; eksisterende riktekst bevares når body ikke endres.
export const lexicalBody = (body: string) => ({
  root: {
    type: 'root',
    version: 1,
    direction: 'ltr' as const,
    format: '' as const,
    indent: 0,
    children: body.split(/\n\s*\n/).map((p) => ({
      type: 'paragraph',
      version: 1,
      direction: 'ltr',
      format: '',
      indent: 0,
      children: [
        { type: 'text', version: 1, text: p, format: 0, detail: 0, mode: 'normal', style: '' },
      ],
      textFormat: 0,
      textStyle: '',
    })),
  },
})
const who = (ctx: StaffContext) => ctx.user.name || ctx.user.email || String(ctx.user.id)
const plain = (v: unknown): string => {
  if (!v || typeof v !== 'object') return ''
  const n = v as { text?: string; root?: unknown; children?: unknown[] }
  return n.text ?? (n.root ? plain(n.root) : (n.children || []).map(plain).join('\n'))
}

export async function callEditorialTool(
  ctx: StaffContext,
  name: string,
  args: Record<string, unknown>,
) {
  const { payload, user } = ctx
  const auth = { user, overrideAccess: false as const, depth: 0 }
  requireCapability(ctx, 'content')
  if (name === 'list_media') {
    const docs = await payload.find({
      ...auth,
      collection: 'media',
      where: { archived: { not_equals: true } },
      limit: 30,
      sort: '-createdAt',
    })
    return docs.docs.map(({ id, alt, url, usage, rightsConfirmed }) => ({
      id,
      alt,
      url,
      usage,
      rightsConfirmed,
    }))
  }
  if (name === 'price_catalog') {
    const p = await readPrices(payload)
    return { ...p, note: 'Gjelder nettsiden. Bookingpriser endres separat i bookingsystemet.' }
  }
  if (name === 'price_update') {
    if (args.confirm_token) {
      const p = (await takePending(ctx, name, text(args.confirm_token, 40, true))) as {
        before: PriceCategory[]
        after: PriceCategory[]
      }
      const current = await readPrices(payload)
      if (JSON.stringify(current.categories) !== JSON.stringify(p.before))
        throw new PanelError('Prislisten er endret. Lag ny forhåndsvisning.')
      await payload.updateGlobal({
        ...auth,
        slug: 'price-list',
        data: { categories: pricesToCms(p.after) },
      })
      await payload.create({
        collection: 'somi-content-changes',
        overrideAccess: true,
        data: {
          summary: 'Priser, tjenester eller kategorier oppdatert',
          resource: 'price-list',
          docId: 'price-list',
          before: { categories: p.before },
          after: { categories: p.after },
          fields: ['categories'],
          actor: String(user.id),
          actorName: who(ctx),
          status: 'applied',
        },
      })
      return {
        saved: true,
        url: 'https://somiklinikken.no/priser',
        note: 'Publisert på nettsiden. Bookingprisene er ikke endret. Angre via Versjoner i prislisten.',
      }
    }
    const id = text(args.category_id, 100, true)
    const p = await readPrices(payload)
    const before = p.categories.find((c) => c.id === id) || null
    const raw = args.category
    if (!raw || typeof raw !== 'object' || Array.isArray(raw))
      throw new PanelError(
        'Oppgi hele kategorien med title, desc og items. Eksisterende tjenester som skal beholdes må tas med.',
      )
    const category = validatePrices([{ ...raw, id }])[0]
    const after = before
      ? p.categories.map((c) => (c.id === id ? category : c))
      : [...p.categories, category]
    const confirm_token = await createPending(ctx, name, { before: p.categories, after })
    return {
      preview: { before, after: category },
      confirm_token,
      next: 'Vis alle pris- og tjenesteendringer, også slettinger. Lagre først etter medarbeiderens tydelige ja med bare confirm_token. Påvirker ikke bookingsystemet.',
    }
  }
  if (name === 'price_category_manage') {
    if (args.confirm_token) {
      const p = (await takePending(ctx, name, text(args.confirm_token, 40, true))) as {
        before: PriceCategory[]
        after: PriceCategory[]
        summary: string
      }
      const current = await readPrices(payload)
      if (JSON.stringify(current.categories) !== JSON.stringify(p.before))
        throw new PanelError('Prislisten er endret. Lag ny forhåndsvisning.')
      await payload.updateGlobal({
        ...auth,
        slug: 'price-list',
        data: { categories: pricesToCms(p.after) },
      })
      await payload.create({
        collection: 'somi-content-changes',
        overrideAccess: true,
        data: {
          summary: p.summary,
          resource: 'price-list',
          docId: 'price-list',
          before: { categories: p.before },
          after: { categories: p.after },
          fields: ['categories'],
          actor: String(user.id),
          actorName: who(ctx),
          status: 'applied',
        },
      })
      return {
        saved: true,
        url: 'https://somiklinikken.no/priser',
        note: 'Publisert på nettsiden. Bookingsystemet er ikke endret. Kan gjenopprettes via Versjoner i prislisten.',
      }
    }
    const action = text(args.action, 20, true)
    const p = await readPrices(payload)
    const cats = p.categories
    let after: PriceCategory[]
    let summary: string
    let removed: { category: string; services: string[] } | undefined
    if (action === 'reorder') {
      const order = Array.isArray(args.order) ? args.order.map((v) => text(v, 100, true)) : []
      if (
        order.length !== cats.length ||
        new Set(order).size !== order.length ||
        !cats.every((c) => order.includes(c.id))
      )
        throw new PanelError(
          'order må inneholde alle eksisterende kategori-ID-er nøyaktig én gang.',
        )
      after = order.map((id) => cats.find((c) => c.id === id)!)
      summary = 'Rekkefølge på priskategorier endret'
    } else if (action === 'rename' || action === 'remove') {
      const id = text(args.category_id, 100, true)
      const target = cats.find((c) => c.id === id)
      if (!target) throw new PanelError('Fant ikke kategorien. Bruk price_catalog for eksakt ID.')
      if (action === 'rename') {
        const title = args.title === undefined ? target.title : text(args.title, 120, true)
        const desc = args.desc === undefined ? target.desc : text(args.desc, 600)
        if (title === target.title && desc === target.desc) throw new PanelError('Ingen endring.')
        after = cats.map((c) => (c.id === id ? { ...c, title, desc } : c))
        summary = `Priskategori «${target.title}» endret (tittel/beskrivelse)`
      } else {
        if (args.remove_services_too !== true && target.items.length)
          throw new PanelError(
            `Kategorien har ${target.items.length} tjenester som også forsvinner fra nettsiden. Be medarbeideren bekrefte, og kall på nytt med remove_services_too: true.`,
          )
        after = cats.filter((c) => c.id !== id)
        removed = { category: target.title, services: target.items.map((i) => i.name) }
        summary = `Priskategori «${target.title}» fjernet fra nettsiden`
      }
    } else throw new PanelError('action må være rename, reorder eller remove.')
    const confirm_token = await createPending(ctx, name, { before: cats, after, summary })
    return {
      preview: { action, summary, removed, categoriesAfter: after.map((c) => c.title) },
      confirm_token,
      next: 'Vis forhåndsvisningen, også fjernede tjenester. Lagre bare etter tydelig ja med bare confirm_token. Påvirker ikke bookingsystemet. Kan gjenopprettes via Versjoner i prislisten.',
    }
  }
  if (name === 'list_posts') {
    const found = await payload.find({
      ...auth,
      collection: 'posts',
      sort: '-updatedAt',
      limit: 30,
    })
    return found.docs.map(({ id, title, slug, published, category }) => ({
      id,
      title,
      slug,
      published,
      category,
    }))
  }
  if (name === 'post_details') {
    const doc = await payload.findByID({
      ...auth,
      collection: 'posts',
      id: text(args.post_id, 40, true),
    })
    return {
      id: doc.id,
      title: doc.title,
      excerpt: doc.excerpt,
      body: plain(doc.content),
      category: doc.category,
      featuredImage: doc.featuredImage,
      published: doc.published,
      updatedAt: doc.updatedAt,
      note: 'body er en ren tekstvisning. Endring av body erstatter riktekst og formatering. SEO-metadata og eksisterende URL forvaltes av SETAEI.',
    }
  }
  if (name === 'post_update') {
    if (args.confirm_token) {
      const p = (await takePending(ctx, name, text(args.confirm_token, 40, true))) as {
        id: string
        changes: PostChanges
        beforeUpdatedAt: string
        before: Record<string, unknown>
      }
      const changes = validatePost(p.changes)
      if (p.id) {
        const current = await payload.findByID({ ...auth, collection: 'posts', id: p.id })
        if (current.updatedAt !== p.beforeUpdatedAt)
          throw new PanelError('Innlegget er endret. Lag ny forhåndsvisning.')
      }
      if (changes.featuredImage) {
        const media = await payload.findByID({
          ...auth,
          collection: 'media',
          id: changes.featuredImage,
        })
        if (!media.rightsConfirmed)
          throw new PanelError('Bekreft bruksrett/samtykke på bildet i mediebiblioteket først.')
      }
      const { body, ...fields } = changes
      const data = { ...fields, ...(body !== undefined ? { content: lexicalBody(body) } : {}) }
      const doc = p.id
        ? await payload.update({ ...auth, collection: 'posts', id: p.id, data })
        : await payload.create({
            ...auth,
            collection: 'posts',
            data: {
              ...data,
              title: changes.title!,
              content: lexicalBody(body!),
              slug: makeSlug(changes.title!),
              published: changes.published ?? false,
            },
          })
      await payload.create({
        collection: 'somi-content-changes',
        overrideAccess: true,
        data: {
          summary: `${doc.title}: blogginnhold`,
          resource: 'posts',
          docId: String(doc.id),
          slug: doc.slug,
          fields: Object.keys(changes),
          before: p.before,
          after: changes,
          actor: String(user.id),
          actorName: who(ctx),
          status: 'applied',
        },
      })
      return {
        saved: true,
        published: doc.published,
        url: `https://somiklinikken.no/blogg/${doc.slug}`,
        note: 'Lagret. Tidligere versjoner finnes i bloggmodulen.',
      }
    }
    const changes = validatePost(args.changes)
    const id = text(args.post_id, 40)
    const doc = id ? await payload.findByID({ ...auth, collection: 'posts', id }) : null
    if (!doc && (!changes.title || !changes.body))
      throw new PanelError('Et nytt innlegg trenger title og body.')
    const before = doc
      ? {
          title: doc.title,
          excerpt: doc.excerpt,
          body: plain(doc.content),
          category: doc.category,
          featuredImage: doc.featuredImage,
          published: doc.published,
        }
      : {}
    const confirm_token = await createPending(ctx, name, {
      id,
      changes,
      beforeUpdatedAt: doc?.updatedAt || '',
      before,
    })
    return {
      preview: { before, after: changes },
      confirm_token,
      warning:
        changes.body !== undefined && doc
          ? 'Hele brødteksten erstattes som ren tekst; gammel formatering fjernes.'
          : undefined,
      next: 'Vis innhold og om det skal publiseres. Lagre bare etter tydelig ja med bare confirm_token. Nye innlegg er utkast med mindre publisering uttrykkelig velges.',
    }
  }
  throw new PanelError('Ukjent innholdsverktøy.')
}
