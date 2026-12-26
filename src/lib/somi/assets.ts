// Bilder (opplasting fra https-lenke, mediebank) og planlagt blogg-publisering.
import crypto from 'crypto'
import dns from 'dns'
import https from 'https'
import net from 'net'
import { createPending, takePending } from './pending'
import { isScheduled } from './schedule'
import { PanelError, requireCapability, type StaffContext } from './server'

export const assetToolNames = new Set([
  'media_upload',
  'media_photo_link',
  'media_bank',
  'post_schedule',
])

const MAX_BYTES = 8 * 1024 * 1024
const USAGE = ['general', 'before-after', 'event', 'blog'] as const
const ID = /^[a-f\d]{24}$/i

export function isPrivateAddress(ip: string): boolean {
  if (net.isIPv4(ip)) {
    const [a, b] = ip.split('.').map(Number)
    return (
      a === 0 ||
      a === 10 ||
      a === 127 ||
      (a === 100 && b >= 64 && b <= 127) ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      a >= 224
    )
  }
  const v = ip.toLowerCase()
  if (v.startsWith('::ffff:')) return isPrivateAddress(v.slice(7))
  return (
    v === '::1' ||
    v === '::' ||
    v.startsWith('fc') ||
    v.startsWith('fd') ||
    v.startsWith('fe8') ||
    v.startsWith('fe9') ||
    v.startsWith('fea') ||
    v.startsWith('feb')
  )
}

/** Gjenkjenner bildetype fra første bytes, ikke fra det serveren oppgir. */
export function sniffImage(buf: Uint8Array): { mime: string; ext: string } | null {
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff)
    return { mime: 'image/jpeg', ext: 'jpg' }
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47)
    return { mime: 'image/png', ext: 'png' }
  if (
    buf[0] === 0x52 &&
    buf[1] === 0x49 &&
    buf[2] === 0x46 &&
    buf[3] === 0x46 &&
    buf[8] === 0x57 &&
    buf[9] === 0x45 &&
    buf[10] === 0x42 &&
    buf[11] === 0x50
  )
    return { mime: 'image/webp', ext: 'webp' }
  return null
}

export function parseImageUrl(raw: unknown): URL {
  if (typeof raw !== 'string' || raw.length > 2000)
    throw new PanelError('Oppgi en https-lenke til bildet.')
  let u: URL
  try {
    u = new URL(raw)
  } catch {
    throw new PanelError('Ugyldig lenke.')
  }
  if (u.protocol !== 'https:' || u.username || u.password || (u.port && u.port !== '443'))
    throw new PanelError('Bare vanlige https-lenker (port 443, uten innlogging) kan hentes.')
  if (net.isIP(u.hostname) || u.hostname === 'localhost' || !u.hostname.includes('.'))
    throw new PanelError('Lenken må bruke et offentlig domenenavn.')
  return u
}

/** Henter bildet med adressekontroll ved selve tilkoblingen (hindrer lokale nettverk og DNS-triks). */
export function fetchImage(url: URL): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const req = https.get(
      url,
      {
        timeout: 10000,
        headers: { 'user-agent': 'SOMI-media-import', accept: 'image/jpeg,image/png,image/webp' },
        lookup: (host, opts, cb) =>
          dns.lookup(host, { ...opts, all: true }, (err, addrs) => {
            if (err) return (cb as any)(err)
            const list = addrs as dns.LookupAddress[]
            if (!list.length || list.some((a) => isPrivateAddress(a.address)))
              return (cb as any)(new Error('Adressen er ikke tillatt.'))
            if ((opts as { all?: boolean }).all) return (cb as any)(null, list)
            return (cb as any)(null, list[0].address, list[0].family)
          }),
      },
      (res) => {
        if (res.statusCode !== 200) {
          res.resume()
          return reject(
            new PanelError(
              `Kunne ikke hente bildet (status ${res.statusCode}). Omdirigeringer følges ikke.`,
            ),
          )
        }
        const chunks: Buffer[] = []
        let size = 0
        res.on('data', (c: Buffer) => {
          size += c.length
          if (size > MAX_BYTES) {
            req.destroy()
            reject(new PanelError('Bildet er større enn 8 MB.'))
          } else chunks.push(c)
        })
        res.on('end', () => resolve(Buffer.concat(chunks)))
        res.on('error', reject)
      },
    )
    req.on('timeout', () => req.destroy(new Error('Tidsavbrudd')))
    req.on('error', (e) =>
      reject(e instanceof PanelError ? e : new PanelError('Kunne ikke hente bildet.')),
    )
  })
}

const text = (v: unknown, field: string, max: number, required = true) => {
  if (v === undefined || v === null || v === '') {
    if (required) throw new PanelError(`Mangler felt: ${field}`)
    return ''
  }
  if (typeof v !== 'string' || v.length > max || /<\s*script|javascript:/i.test(v))
    throw new PanelError(`Ugyldig felt: ${field}`)
  return v.trim()
}
const mediaId = (args: Record<string, unknown>) => {
  const id = text(args.id, 'id', 40)
  if (!ID.test(id)) throw new PanelError('Oppgi eksakt bilde-ID fra list_media.')
  return id
}

export async function callAssetTool(
  ctx: StaffContext,
  name: string,
  args: Record<string, unknown>,
) {
  requireCapability(ctx, 'content')
  const { payload, user } = ctx
  const auth = { user, overrideAccess: false as const, depth: 0 }
  const token = typeof args.confirm_token === 'string' ? args.confirm_token.trim() : ''

  if (name === 'media_photo_link')
    return {
      url: 'https://somiklinikken.no/admin/collections/media/create',
      note: 'Last opp originalen selv når du er innlogget. Husk å bekrefte bruksrett og eventuelt samtykke på bildet. Bruk media_upload hvis bildet allerede ligger på en https-adresse.',
    }

  if (name === 'media_upload') {
    if (token) {
      const p = (await takePending(ctx, name, token)) as {
        url: string
        sha256: string
        alt: string
        usage: string
        ext: string
        mime: string
      }
      const data = await fetchImage(parseImageUrl(p.url))
      if (crypto.createHash('sha256').update(data).digest('hex') !== p.sha256)
        throw new PanelError(
          'Bildet på lenken er endret siden forhåndsvisningen. Lag en ny forhåndsvisning.',
        )
      const doc = await payload.create({
        collection: 'media',
        user,
        overrideAccess: false,
        data: { alt: p.alt, usage: p.usage, rightsConfirmed: true } as never,
        file: {
          data,
          mimetype: p.mime,
          name: `somi-${p.sha256.slice(0, 12)}.${p.ext}`,
          size: data.length,
        },
      })
      return {
        saved: true,
        id: doc.id,
        url: doc.url,
        note: 'Lastet opp. Bruk id til blogg (post_update featuredImage) eller mediebanken.',
      }
    }
    if (args.rights_confirmed !== true)
      throw new PanelError(
        'Bekreft først at SOMI har bruksrett og eventuelt samtykke til bildet (rights_confirmed: true).',
      )
    const url = parseImageUrl(args.image_url)
    const data = await fetchImage(url)
    const kind = sniffImage(data)
    if (!kind) throw new PanelError('Bare JPEG, PNG og WebP støttes.')
    const alt = text(args.alt, 'alt', 200)
    const usage = text(args.usage ?? 'general', 'usage', 20)
    if (!(USAGE as readonly string[]).includes(usage))
      throw new PanelError(`usage må være en av: ${USAGE.join(', ')}`)
    const sha256 = crypto.createHash('sha256').update(data).digest('hex')
    const confirm_token = await createPending(ctx, name, {
      url: url.toString(),
      sha256,
      alt,
      usage,
      ext: kind.ext,
      mime: kind.mime,
    })
    return {
      preview: {
        host: url.hostname,
        type: kind.mime,
        kb: Math.round(data.length / 1024),
        alt,
        usage,
        rights: 'bekreftet av medarbeider',
      },
      confirm_token,
      expires_in_minutes: 30,
      next: 'Vis bildeinfo og at bruksrett er bekreftet. Last opp først etter tydelig ja: kall media_upload med bare confirm_token.',
    }
  }

  if (name === 'media_bank') {
    const action = confirmAction(args, token)
    if (action === 'list') {
      const found = await payload.find({
        ...auth,
        collection: 'media',
        where: args.include_archived === true ? {} : { archived: { not_equals: true } },
        sort: '-createdAt',
        limit: 50,
      })
      return found.docs.map((m) => ({
        id: m.id,
        alt: m.alt,
        url: m.url,
        usage: m.usage,
        rightsConfirmed: m.rightsConfirmed,
        showInResults: m.showInResults,
        archived: m.archived === true,
        version: m.updatedAt,
      }))
    }
    if (token) {
      const p = (await takePending(ctx, name, token)) as {
        id: string
        data: Record<string, unknown>
        beforeUpdatedAt: string
      }
      const cur = await payload.findByID({ ...auth, collection: 'media', id: p.id })
      if (String(cur.updatedAt) !== p.beforeUpdatedAt)
        throw new PanelError('Bildet er endret siden forhåndsvisningen. Lag en ny forhåndsvisning.')
      await payload.update({ ...auth, collection: 'media', id: p.id, data: p.data as never })
      return { saved: true, id: p.id }
    }
    const id = mediaId(args)
    const cur = await payload.findByID({ ...auth, collection: 'media', id })
    let data: Record<string, unknown>
    if (action === 'archive' || action === 'restore') data = { archived: action === 'archive' }
    else {
      const c = args.changes
      if (!c || typeof c !== 'object' || Array.isArray(c) || !Object.keys(c).length)
        throw new PanelError('Oppgi changes.')
      data = {}
      for (const [k, v] of Object.entries(c)) {
        if (k === 'alt') data.alt = text(v, k, 200)
        else if (k === 'usage') {
          if (!(USAGE as readonly string[]).includes(String(v)))
            throw new PanelError('Ugyldig usage.')
          data.usage = v
        } else if (k === 'resultLabel' || k === 'resultCategory') data[k] = text(v, k, 120, false)
        else if (k === 'showInResults') {
          if (typeof v !== 'boolean')
            throw new PanelError('showInResults må være true eller false.')
          if (v && cur.rightsConfirmed !== true)
            throw new PanelError(
              'Bekreft bruksrett/samtykke på bildet før det vises i resultatgalleriet.',
            )
          data.showInResults = v
        } else throw new PanelError(`Feltet «${k}» kan ikke endres her.`)
      }
    }
    const confirm_token = await createPending(ctx, name, {
      id,
      data,
      beforeUpdatedAt: String(cur.updatedAt),
    })
    return {
      preview: {
        image: cur.alt,
        changes: Object.entries(data).map(([field, after]) => ({
          field,
          before: (cur as unknown as Record<string, unknown>)[field] ?? null,
          after,
        })),
      },
      confirm_token,
      expires_in_minutes: 30,
      next: 'Vis før → etter. Lagre først etter tydelig ja: kall media_bank med bare confirm_token. Arkivering sletter ikke bildet.',
    }
  }

  if (name === 'post_schedule') {
    if (token) {
      const p = (await takePending(ctx, name, token)) as {
        id: string
        data: Record<string, unknown>
        beforeUpdatedAt: string
      }
      const cur = await payload.findByID({ ...auth, collection: 'posts', id: p.id })
      if (String(cur.updatedAt) !== p.beforeUpdatedAt)
        throw new PanelError(
          'Innlegget er endret siden forhåndsvisningen. Lag en ny forhåndsvisning.',
        )
      await payload.update({ ...auth, collection: 'posts', id: p.id, data: p.data as never })
      return {
        saved: true,
        id: p.id,
        url: `https://somiklinikken.no/blogg/${cur.slug}`,
        note: 'Lagret. Planlagte innlegg vises på nettsiden når tidspunktet er nådd (siden oppdateres innen noen minutter).',
      }
    }
    const id = text(args.post_id, 'post_id', 40)
    if (!ID.test(id)) throw new PanelError('Oppgi eksakt innleggs-ID fra list_posts.')
    const cur = await payload.findByID({ ...auth, collection: 'posts', id })
    let data: Record<string, unknown>
    let effect: string
    if (args.cancel === true) {
      data = { published: false }
      effect = 'Planleggingen avbrytes og innlegget blir utkast (ikke i oversikt).'
    } else {
      const at = args.publish_at
      if (
        typeof at !== 'string' ||
        !/(Z|[+-]\d{2}:\d{2})$/.test(at) ||
        Number.isNaN(Date.parse(at))
      )
        throw new PanelError('publish_at må ha tidssone, for eksempel 2026-12-21T09:00:00+01:00.')
      if (Date.parse(at) <= Date.now() + 60000)
        throw new PanelError('publish_at må ligge frem i tid.')
      data = { published: true, publishedDate: new Date(at).toISOString() }
      effect = `Innlegget publiseres automatisk ${new Date(at).toISOString()}.`
    }
    const confirm_token = await createPending(ctx, name, {
      id,
      data,
      beforeUpdatedAt: String(cur.updatedAt),
    })
    return {
      preview: {
        post: cur.title,
        was: isScheduled(cur) ? 'planlagt' : cur.published === false ? 'utkast' : 'publisert',
        effect,
      },
      confirm_token,
      expires_in_minutes: 30,
      next: 'Vis forhåndsvisningen. Lagre først etter tydelig ja: kall post_schedule med bare confirm_token.',
    }
  }

  throw new PanelError('Ukjent SOMI-verktøy.')
}

function confirmAction(args: Record<string, unknown>, token: string) {
  if (token) return 'confirm'
  const a = args.action
  if (a !== 'list' && a !== 'update' && a !== 'archive' && a !== 'restore')
    throw new PanelError('action må være en av: list, update, archive, restore')
  return a
}
