import { describe, expect, it } from 'vitest'
import { callLifecycleTool, missingForPublish, nextStatus } from '@/lib/somi/lifecycle'
import { callAssetTool, isPrivateAddress, parseImageUrl, sniffImage } from '@/lib/somi/assets'
import { isScheduled, visiblePostsWhere } from '@/lib/somi/schedule'
import { cmsOnlyToPage, treatmentStatus } from '@/lib/somi/treatments'
import { agentTools } from '@/lib/somi/agent'
import { fakeCtx } from '../helpers/fakePayload'

const confirm = async (fn: any, ctx: any, name: string, args: any) => {
  const prev = await fn(ctx, name, args)
  expect(prev.confirm_token).toMatch(/^[a-f0-9]{24}$/)
  return { prev, done: await fn(ctx, name, { confirm_token: prev.confirm_token }) }
}

describe('behandlingens statusovergangene', () => {
  it('tillater bare gyldige overganger', () => {
    expect(nextStatus('draft', 'publish')).toBe('published')
    expect(nextStatus('published', 'publish')).toBeNull()
    expect(nextStatus('published', 'unpublish')).toBe('draft')
    expect(nextStatus('draft', 'unpublish')).toBeNull()
    expect(nextStatus('published', 'archive')).toBe('archived')
    expect(nextStatus('archived', 'archive')).toBeNull()
    expect(nextStatus('archived', 'restore')).toBe('draft')
    expect(nextStatus('draft', 'restore')).toBeNull()
  })
  it('manglende status regnes som publisert (eksisterende sider er uendret)', () => {
    expect(treatmentStatus({})).toBe('published')
    expect(treatmentStatus({ status: 'draft' })).toBe('draft')
    expect(treatmentStatus({ status: 'noe-rart' })).toBe('published')
  })
  it('krever kjerneinnhold før en ny side publiseres', () => {
    expect(missingForPublish({ title: 'A' })).toEqual(['ingress', 'hva er behandlingen', 'hvem passer den for'])
    expect(missingForPublish({ title: 'A', heroDesc: 'b', hvaSer: 'c', hvemPasser: 'd' })).toEqual([])
  })
  it('CMS-only side får trygge standardverdier', () => {
    const p = cmsOnlyToPage({ title: 'T', heroDesc: 'H' })
    expect(p.steps).toEqual([])
    expect(p.faq).toEqual([])
    expect(p.hvaSer).toBe('')
  })
})

describe('behandlingens livssyklus-flyt', () => {
  it('oppretter utkast med forhåndsvisning, og avviser dobbel adresse', async () => {
    const { ctx, db } = fakeCtx()
    const { done } = await confirm(callLifecycleTool, ctx, 'treatment_create', {
      changes: { title: 'Ny Behandling Æ', heroDesc: 'Ingress' },
    })
    expect((done as any).status).toBe('draft')
    const doc = Object.values(db['behandlinger'])[0]
    expect(doc.status).toBe('draft')
    expect(doc.slug).toBe('ny-behandling-ae')
    await expect(
      callLifecycleTool(ctx, 'treatment_create', { changes: { title: 'Ny Behandling Æ' } }),
    ).rejects.toThrow(/finnes allerede/)
  })
  it('avviser tittel som kolliderer med kodens sider', async () => {
    const { ctx } = fakeCtx()
    await expect(
      callLifecycleTool(ctx, 'treatment_create', { changes: { title: 'PRX-T33' } }),
    ).rejects.toThrow(/finnes allerede/)
  })
  it('redaktør kan ikke endre synlighet på indeksert kodeside', async () => {
    const { ctx } = fakeCtx()
    await expect(
      callLifecycleTool(ctx, 'treatment_status', { slug: 'prx-t33', action: 'unpublish' }),
    ).rejects.toThrow(/SETAEI/)
  })
  it('administrator kan avpublisere kodeside, og det logges', async () => {
    const { ctx, db } = fakeCtx({}, 'owner')
    const { done } = await confirm(callLifecycleTool, ctx, 'treatment_status', { slug: 'prx-t33', action: 'unpublish' })
    expect((done as any).status).toBe('draft')
    expect(Object.values(db['behandlinger'])[0].status).toBe('draft')
    expect(Object.values(db['somi-content-changes'])).toHaveLength(1)
  })
  it('publisering av ny side krever innhold, og oppretter oppgave for faglig gjennomgang', async () => {
    const { ctx, db } = fakeCtx({
      behandlinger: {
        ['a'.repeat(24)]: { id: 'a'.repeat(24), slug: 'tom', title: 'Tom', status: 'draft', updatedAt: 'v1' },
        ['c'.repeat(24)]: {
          id: 'c'.repeat(24), slug: 'full', title: 'Full', status: 'draft', updatedAt: 'v1',
          heroDesc: 'h', hvaSer: 'a', hvemPasser: 'b',
        },
      },
    })
    await expect(
      callLifecycleTool(ctx, 'treatment_status', { slug: 'tom', action: 'publish' }),
    ).rejects.toThrow(/Fyll ut/)
    const { done } = await confirm(callLifecycleTool, ctx, 'treatment_status', { slug: 'full', action: 'publish' })
    expect((done as any).status).toBe('published')
    expect((done as any).review_task_id).toBeTruthy()
    expect(Object.values(db['somi-tasks'])[0].title).toMatch(/Faglig gjennomgang/)
  })
  it('avviser lagring når siden er endret etter forhåndsvisningen', async () => {
    const id = 'c'.repeat(24)
    const { ctx, db } = fakeCtx({
      behandlinger: { [id]: { id, slug: 'full', title: 'Full', status: 'published', updatedAt: 'v1' } },
    })
    const prev: any = await callLifecycleTool(ctx, 'treatment_status', { slug: 'full', action: 'archive' })
    db['behandlinger'][id].updatedAt = 'endret'
    await expect(
      callLifecycleTool(ctx, 'treatment_status', { confirm_token: prev.confirm_token }),
    ).rejects.toThrow(/endret/)
  })
})

describe('bilder og planlagt blogg', () => {
  it('blokkerer lokale og private adresser', () => {
    for (const ip of ['127.0.0.1', '10.0.0.5', '192.168.1.2', '172.16.0.1', '169.254.169.254', '100.64.0.1', '::1', 'fd00::1', '::ffff:10.0.0.1'])
      expect(isPrivateAddress(ip), ip).toBe(true)
    for (const ip of ['8.8.8.8', '93.184.216.34', '2606:4700::1111']) expect(isPrivateAddress(ip), ip).toBe(false)
  })
  it('godtar bare https med domenenavn', () => {
    expect(parseImageUrl('https://example.com/a.jpg').hostname).toBe('example.com')
    for (const bad of ['http://example.com/a.jpg', 'https://127.0.0.1/a.jpg', 'https://localhost/a', 'https://user:pw@example.com/a', 'https://example.com:8443/a', 'ftp://x.com/a', 42])
      expect(() => parseImageUrl(bad as never), String(bad)).toThrow()
  })
  it('gjenkjenner bildetype fra innholdet', () => {
    expect(sniffImage(Uint8Array.from([0xff, 0xd8, 0xff, 0xe0]))?.mime).toBe('image/jpeg')
    expect(sniffImage(Uint8Array.from([0x89, 0x50, 0x4e, 0x47]))?.mime).toBe('image/png')
    expect(sniffImage(Uint8Array.from([0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50]))?.mime).toBe('image/webp')
    expect(sniffImage(Uint8Array.from([0x3c, 0x73, 0x76, 0x67]))).toBeNull()
  })
  it('opplasting krever bekreftet bruksrett før noe hentes', async () => {
    const { ctx } = fakeCtx()
    await expect(
      callAssetTool(ctx, 'media_upload', { image_url: 'https://example.com/a.jpg', alt: 'x' }),
    ).rejects.toThrow(/bruksrett/)
  })
  it('mediebank arkiverer uten å slette, og viser ikke i resultatgalleri uten rettigheter', async () => {
    const id = 'd'.repeat(24)
    const { ctx, db } = fakeCtx({ media: { [id]: { id, alt: 'x', rightsConfirmed: false, updatedAt: 'v1' } } })
    await expect(
      callAssetTool(ctx, 'media_bank', { action: 'update', id, changes: { showInResults: true } }),
    ).rejects.toThrow(/bruksrett/)
    const { done } = await confirm(callAssetTool, ctx, 'media_bank', { action: 'archive', id })
    expect((done as any).saved).toBe(true)
    expect(db['media'][id].archived).toBe(true)
  })
  it('blogg planlegges frem i tid og kan avbrytes', async () => {
    const id = 'e'.repeat(24)
    const { ctx, db } = fakeCtx({ posts: { [id]: { id, title: 'P', slug: 'p', published: false, updatedAt: 'v1' } } })
    await expect(callAssetTool(ctx, 'post_schedule', { post_id: id, publish_at: '2020-01-01T10:00:00Z' })).rejects.toThrow(/frem i tid/)
    await expect(callAssetTool(ctx, 'post_schedule', { post_id: id, publish_at: '2999-01-01T10:00' })).rejects.toThrow(/tidssone/)
    await confirm(callAssetTool, ctx, 'post_schedule', { post_id: id, publish_at: '2999-01-01T10:00:00Z' })
    expect(db['posts'][id].published).toBe(true)
    expect(isScheduled(db['posts'][id] as never)).toBe(true)
    await confirm(callAssetTool, ctx, 'post_schedule', { post_id: id, cancel: true })
    expect(db['posts'][id].published).toBe(false)
  })
  it('synlig-filter skjuler bare innlegg som er planlagt frem i tid', async () => {
    const found = { docs: [{ id: 'planlagt' }] }
    const payload = { find: async () => found } as any
    expect(JSON.stringify(await visiblePostsWhere(payload))).toContain('planlagt')
    found.docs = []
    expect(await visiblePostsWhere(payload)).toEqual({ published: { not_equals: false } })
    expect(isScheduled({ published: true, publishedDate: '2999-01-01T00:00:00Z' })).toBe(true)
    expect(isScheduled({ published: true, publishedDate: '2000-01-01T00:00:00Z' })).toBe(false)
    expect(isScheduled({ published: false, publishedDate: '2999-01-01T00:00:00Z' })).toBe(false)
  })
})

describe('verktøykatalog fase 1b', () => {
  it('nye verktøy er registrert og skriveverktøy er merket', () => {
    const by = Object.fromEntries(agentTools.map((t) => [t.name, t]))
    for (const n of ['treatment_create', 'treatment_status', 'media_upload', 'media_photo_link', 'media_bank', 'post_schedule'])
      expect(by[n], n).toBeDefined()
    expect(by.media_photo_link.write).toBeFalsy()
    expect(by.treatment_status.write).toBe(true)
    expect(new Set(agentTools.map((t) => t.name)).size).toBe(agentTools.length)
  })
})
