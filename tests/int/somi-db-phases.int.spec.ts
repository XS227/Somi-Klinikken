import crypto from 'node:crypto'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { getPayload, type Payload } from 'payload'
import config from '@/payload.config'
import { callTool } from '@/lib/somi/agent'
import { lexicalBody } from '@/lib/somi/editorial'
import { visiblePostsWhere } from '@/lib/somi/schedule'
import { deliveredFor } from '@/lib/somi/inbox'
import { getCmsOnlyTreatments, getHiddenTreatmentSlugs } from '@/lib/somi/treatments'
import { loadReceptionData, respond } from '@/lib/somi/receptionist'
import type { User } from '@/payload-types'

// Kjøres bare mot en isolert, disponibel MongoDB (aldri produksjon).
describe.skipIf(process.env.SOMI_DATABASE_TESTS !== 'true')('SOMI faser mot ekte database', () => {
  let payload: Payload
  let owner: User, editor: User, staff: User, viewer: User
  const sfx = crypto.randomUUID().slice(0, 8)
  const run = async (user: User, name: string, args: Record<string, unknown> = {}) =>
    (await callTool({ payload, user }, name, args)) as any
  // preview → bekreft
  const confirm = async (user: User, name: string, args: Record<string, unknown>) => {
    const prev = await run(user, name, args)
    expect(prev.confirm_token, JSON.stringify(prev)).toBeTruthy()
    return { prev, done: await run(user, name, { confirm_token: prev.confirm_token }) }
  }
  const mkUser = (role: string, extra: Record<string, unknown> = {}) =>
    payload.create({
      collection: 'users',
      data: {
        email: `${role}-${sfx}@example.test`,
        password: crypto.randomUUID(),
        name: `Test ${role}`,
        role,
        active: true,
        ...extra,
      } as never,
    }) as Promise<User>

  beforeAll(async () => {
    payload = await getPayload({ config })
    owner = await mkUser('owner')
    editor = await mkUser('editor', { customerAccess: true })
    staff = await mkUser('staff', { customerAccess: false })
    viewer = await mkUser('viewer')
  }, 90000)
  afterAll(async () => {
    if (payload) await payload.destroy()
  })

  it('plan: oppgave, kalender og FAQ med forhåndsvisning, arkivering og rollekontroll', async () => {
    const title = `DB-oppgave ${sfx}`
    const { done } = await confirm(editor, 'task_manage', { action: 'create', changes: { title } })
    expect(done.saved).toBe(true)
    let plan = await run(editor, 'project_plan_get')
    const task = plan.tasks.find((t: any) => t.title === title)
    expect(task).toBeTruthy()
    await confirm(editor, 'task_manage', {
      action: 'update',
      id: task.id,
      changes: { status: 'in_progress' },
    })
    await confirm(editor, 'task_manage', { action: 'archive', id: task.id })
    plan = await run(editor, 'project_plan_get')
    expect(plan.tasks.find((t: any) => t.id === task.id)).toBeUndefined()
    plan = await run(editor, 'project_plan_get', { include_archived: true })
    expect(plan.tasks.find((t: any) => t.id === task.id)?.status).toBe('archived')
    await confirm(editor, 'task_manage', { action: 'restore', id: task.id })

    const cal = await run(editor, 'add_calendar_entry', {
      title: `DB-møte ${sfx}`,
      starts_at: '2099-01-01T10:00:00+01:00',
      request_id: crypto.randomUUID(),
    })
    await confirm(editor, 'calendar_entry_update', {
      id: cal.id,
      changes: { title: `DB-møte endret ${sfx}` },
    })
    await confirm(editor, 'calendar_entry_archive', { id: cal.id })
    expect((await payload.findByID({ collection: 'somi-calendar', id: cal.id })).status).toBe(
      'cancelled',
    )
    await confirm(editor, 'calendar_entry_archive', { id: cal.id, restore: true })
    expect((await payload.findByID({ collection: 'somi-calendar', id: cal.id })).status).toBe(
      'planned',
    )

    const faq = await confirm(editor, 'faq_manage', {
      action: 'create',
      changes: { question: `Spørsmål ${sfx}?`, answer: 'Svar.' },
    })
    expect((await payload.findByID({ collection: 'somi-faq', id: faq.done.id })).status).toBe(
      'draft',
    )
    const list = await run(editor, 'faq_manage', { action: 'list' })
    expect(list.some((f: any) => f.id === faq.done.id)).toBe(true)

    await expect(
      run(viewer, 'task_manage', { action: 'create', changes: { title: 'x' } }),
    ).rejects.toThrow()
  })

  it('behandlingens livssyklus: utkast, publisering, avpublisering, arkivering og eierregel', async () => {
    const title = `DB Behandling ${sfx}`
    const { done } = await confirm(editor, 'treatment_create', { changes: { title } })
    const slug = done.slug as string
    expect(slug).toMatch(/^db-behandling-/)
    let doc = await payload.findByID({ collection: 'behandlinger', id: done.id })
    expect(doc.status).toBe('draft')
    expect((await getHiddenTreatmentSlugs(payload)).has(slug)).toBe(true)
    // mangler kjerneinnhold
    await expect(run(editor, 'treatment_status', { slug, action: 'publish' })).rejects.toThrow(
      /Fyll ut/,
    )
    await confirm(editor, 'treatment_update', {
      slug,
      changes: { heroDesc: 'Ingress.', hvaSer: 'Hva det er.', hvemPasser: 'Alle.' },
    })
    const pub = await confirm(editor, 'treatment_status', { slug, action: 'publish' })
    expect(pub.done.status).toBe('published')
    expect(pub.done.review_task_id).toBeTruthy()
    expect((await getHiddenTreatmentSlugs(payload)).has(slug)).toBe(false)
    expect((await getCmsOnlyTreatments(payload, ['prx-t33'])).some((t) => t.slug === slug)).toBe(
      true,
    )
    await confirm(editor, 'treatment_status', { slug, action: 'unpublish' })
    expect((await getHiddenTreatmentSlugs(payload)).has(slug)).toBe(true)
    await confirm(editor, 'treatment_status', { slug, action: 'archive' })
    await confirm(editor, 'treatment_status', { slug, action: 'restore' })
    doc = await payload.findByID({ collection: 'behandlinger', id: done.id })
    expect(doc.status).toBe('draft')

    // eksisterende indeksert side: bare owner
    await expect(
      run(editor, 'treatment_status', { slug: 'prx-t33', action: 'unpublish' }),
    ).rejects.toThrow(/SETAEI/)
    await confirm(owner, 'treatment_status', { slug: 'prx-t33', action: 'unpublish' })
    expect((await getHiddenTreatmentSlugs(payload)).has('prx-t33')).toBe(true)
    await confirm(owner, 'treatment_status', { slug: 'prx-t33', action: 'publish' })
    expect((await getHiddenTreatmentSlugs(payload)).has('prx-t33')).toBe(false)
  })

  it('innboks og varsler: levering, ulest, planlegging og avbrutt, med ekte spørringer', async () => {
    const past = new Date(Date.now() - 60000).toISOString()
    await confirm(editor, 'notification_send', {
      recipient_ids: [String(staff.id)],
      title: `Nå ${sfx}`,
    })
    const later = await confirm(editor, 'notification_send', {
      recipient_ids: [String(staff.id)],
      title: `Senere ${sfx}`,
      send_at: new Date(Date.now() + 86400000).toISOString(),
    })
    const mine = await run(staff, 'notification_list')
    expect(mine.map((n: any) => n.title)).toEqual([`Nå ${sfx}`])
    const inbox = await run(staff, 'team_inbox')
    expect(inbox.unreadNotifications.map((n: any) => n.title)).toContain(`Nå ${sfx}`)
    await run(staff, 'notification_mark_read', { id: mine[0].id })
    expect(
      (await run(staff, 'team_inbox')).unreadNotifications.map((n: any) => n.title),
    ).not.toContain(`Nå ${sfx}`)
    const sent = await run(editor, 'notification_list', { sent: true })
    const laterId = sent.find((n: any) => n.title === `Senere ${sfx}`).id
    await confirm(editor, 'notification_cancel', { id: laterId })
    expect((await payload.findByID({ collection: 'somi-notifications', id: laterId })).status).toBe(
      'cancelled',
    )
    // samme filter direkte mot databasen
    const direct = await payload.find({
      collection: 'somi-notifications',
      where: deliveredFor(String(staff.id), new Date(Date.now() + 2 * 86400000)),
      overrideAccess: true,
    })
    expect(direct.docs.some((n) => n.title === `Senere ${sfx}`)).toBe(false)
    expect(past).toBeTruthy()
    expect(later.done.ids).toHaveLength(1)
    // andre brukere ser ikke varselet
    expect((await run(owner, 'notification_list')).some((n: any) => n.title === `Nå ${sfx}`)).toBe(
      false,
    )
  })

  it('saker: kundetilgang kreves, endring og svarutkast lagres internt', async () => {
    const customer = await payload.create({
      collection: 'somi-customers',
      user: owner,
      overrideAccess: false,
      data: { name: `Testkunde ${sfx}` },
    })
    const kase = await payload.create({
      collection: 'somi-cases',
      user: owner,
      overrideAccess: false,
      data: { title: `Sak ${sfx}`, customer: customer.id } as never,
    })
    expect((await run(editor, 'case_list')).some((c: any) => c.id === kase.id)).toBe(true)
    await confirm(editor, 'case_update', {
      id: kase.id,
      changes: { status: 'in_progress', assignedTo: String(editor.id) },
    })
    const reply = await confirm(editor, 'reply_case', {
      id: kase.id,
      body: 'Utkast til svar',
      kind: 'reply_draft',
    })
    expect(reply.done.sentToCustomer).toBe(false)
    const thread = await run(editor, 'read_case', { id: kase.id })
    expect(thread.thread).toHaveLength(1)
    expect(thread.case.status).toBe('in_progress')
    await expect(run(staff, 'case_list')).rejects.toThrow()
    await expect(run(viewer, 'reply_case', { id: kase.id, body: 'x' })).rejects.toThrow()
  })

  it('mediebank og planlagt blogg: arkivering og synlighetsfilter i ekte database', async () => {
    const png = Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
      'base64',
    )
    const media = await payload.create({
      collection: 'media',
      overrideAccess: true,
      data: { alt: `DB-bilde ${sfx}` } as never,
      file: { data: png, mimetype: 'image/png', name: `db-${sfx}.png`, size: png.length },
    })
    try {
      await confirm(editor, 'media_bank', { action: 'archive', id: media.id })
      expect((await run(editor, 'list_media')).some((m: any) => m.id === media.id)).toBe(false)
      expect(
        (await run(editor, 'media_bank', { action: 'list', include_archived: true })).some(
          (m: any) => m.id === media.id,
        ),
      ).toBe(true)
      await confirm(editor, 'media_bank', { action: 'restore', id: media.id })
      await expect(
        run(editor, 'media_bank', {
          action: 'update',
          id: media.id,
          changes: { showInResults: true },
        }),
      ).rejects.toThrow(/bruksrett/)
    } finally {
      await payload.delete({ collection: 'media', id: media.id, overrideAccess: true })
    }

    const mk = (slug: string, extra: Record<string, unknown>) =>
      payload.create({
        collection: 'posts',
        overrideAccess: true,
        data: {
          title: slug,
          slug,
          content: lexicalBody('Tekst') as never,
          published: true,
          ...extra,
        } as never,
      })
    const old = await mk(`db-gammel-${sfx}`, { publishedDate: '2020-01-01T00:00:00.000Z' })
    const noDate = await mk(`db-udatert-${sfx}`, {})
    const draft = await mk(`db-utkast-${sfx}`, { published: false })
    // Eldre innlegg i produksjon har publishedDate lagret som tekst, og skal fortsatt vises.
    const text = await mk(`db-tekstdato-${sfx}`, {})
    await (payload.db as any).collections.posts.collection.updateOne(
      { slug: text.slug },
      { $set: { publishedDate: '2026-08-01T08:00:00.000Z' } },
    )
    const sched = await mk(`db-planlagt-${sfx}`, { published: false })
    const when = new Date(Date.now() + 3600_000).toISOString()
    await confirm(editor, 'post_schedule', { post_id: String(sched.id), publish_at: when })
    const visible = (
      await payload.find({
        collection: 'posts',
        where: await visiblePostsWhere(payload),
        limit: 200,
        overrideAccess: true,
      })
    ).docs.map((p) => p.slug)
    expect(visible).toContain(old.slug)
    expect(visible).toContain(noDate.slug)
    expect(visible).toContain(text.slug)
    expect(visible).not.toContain(draft.slug)
    expect(visible).not.toContain(sched.slug) // planlagt i fremtiden
    const later = (
      await payload.find({
        collection: 'posts',
        where: await visiblePostsWhere(payload, new Date(Date.now() + 2 * 3600_000)),
        limit: 200,
        overrideAccess: true,
      })
    ).docs.map((p) => p.slug)
    expect(later).toContain(sched.slug) // synlig etter tidspunktet
    await confirm(editor, 'post_schedule', { post_id: String(sched.id), cancel: true })
    expect((await payload.findByID({ collection: 'posts', id: sched.id })).published).toBe(false)
  })

  it('priskategorier: rename, reorder og remove med forhåndsvisning, ekte global og gjenoppretting', async () => {
    const seed = {
      title: `Test ${sfx}`,
      desc: 'a',
      items: [{ id: 'x', name: 'Tjeneste X', price: '100 kr' }],
    }
    const idA = `a-${sfx}`
    const idB = `b-${sfx}`
    await confirm(editor, 'price_update', { category_id: idA, category: seed })
    await confirm(editor, 'price_update', {
      category_id: idB,
      category: { ...seed, title: `B ${sfx}`, items: [] },
    })
    const cats = async () => (await run(editor, 'price_catalog')).categories.map((c: any) => c.id)

    const r = await confirm(editor, 'price_category_manage', {
      action: 'rename',
      category_id: idA,
      title: `Nytt navn ${sfx}`,
    })
    expect(r.prev.preview.summary).toMatch(/endret/)
    const afterRename = (await run(editor, 'price_catalog')).categories.find(
      (c: any) => c.id === idA,
    )
    expect(afterRename.title).toBe(`Nytt navn ${sfx}`)
    expect(afterRename.items).toHaveLength(1) // tjenester urørt

    const order = await cats()
    const rev = [...order].reverse()
    await confirm(editor, 'price_category_manage', { action: 'reorder', order: rev })
    expect(await cats()).toEqual(rev)
    await expect(
      run(editor, 'price_category_manage', { action: 'reorder', order: order.slice(1) }),
    ).rejects.toThrow(/order/)

    // remove: kategori med tjenester krever eksplisitt flagg
    await expect(
      run(editor, 'price_category_manage', { action: 'remove', category_id: idA }),
    ).rejects.toThrow(/remove_services_too/)
    const rm = await confirm(editor, 'price_category_manage', {
      action: 'remove',
      category_id: idA,
      remove_services_too: true,
    })
    expect(rm.prev.preview.removed.services).toEqual(['Tjeneste X'])
    expect(await cats()).not.toContain(idA)
    await confirm(editor, 'price_category_manage', { action: 'remove', category_id: idB })

    // utdatert bekreftelse og rolle
    const stale = await run(editor, 'price_category_manage', {
      action: 'rename',
      category_id: idB,
      title: 'x',
    }).catch((e) => e)
    expect(stale).toBeInstanceOf(Error) // idB er borte
    await expect(
      run(viewer, 'price_category_manage', { action: 'reorder', order: [] }),
    ).rejects.toThrow()
    expect(owner.id).toBeTruthy()
  })

  it('forsidetekster, SEO-lesing, manifest og resepsjonist mot ekte data', async () => {
    const before = await run(editor, 'home_campaign', {})
    expect(before.fields.heroTitle).toBeTruthy()
    const text = `Ny hero ${sfx}`
    await confirm(editor, 'home_campaign', { action: 'update', changes: { heroTitle: text } })
    expect((await run(editor, 'home_campaign', {})).fields.heroTitle.value).toBe(text)
    await expect(
      run(editor, 'home_campaign', { action: 'update', changes: { googleAnalyticsId: 'G-1' } }),
    ).rejects.toThrow(/SETAEI/)
    await expect(run(viewer, 'home_campaign', {})).rejects.toThrow()

    const seo = await run(staff, 'seo_search_terms', {})
    expect(typeof seo.available).toBe('boolean')

    const m = await run(staff, 'si_manifest')
    expect(m.status).toBe('unverified')
    expect(m.tool_count_for_you).toBeLessThan(m.tool_count_server)
    expect(m.tools_for_you).not.toContain('case_list')

    const data = await loadReceptionData(payload, 'prx-t33')
    expect(data.treatment?.slug).toBe('prx-t33')
    expect(Array.isArray(data.prices)).toBe(true) // innholdet avhenger av om prislisten er initialisert i denne databasen
    const r = respond('Hvordan foregår behandlingen?', data)
    expect(r.handoff).toBe(false)
    // ikke-publisert behandling gir ingen kontekst
    await confirm(owner, 'treatment_status', { slug: 'prx-t33', action: 'unpublish' })
    expect(
      (await loadReceptionData(payload, 'prx-t33')).treatment,
    ).toBeUndefined()
    await confirm(owner, 'treatment_status', { slug: 'prx-t33', action: 'publish' })
  })
})
