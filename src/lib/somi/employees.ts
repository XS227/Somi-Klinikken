import crypto from 'node:crypto'
import { can, roleLabels, roles, type Capability, type Role } from './access'
import { createPending, takePending } from './pending'
import { isNorwegianMobile, maskPhone, normalizePhone } from './phone'
import { PanelError, type StaffContext } from './server'
import type { User } from '@/payload-types'

export const employeeToolNames = new Set([
  'list_employees',
  'employee_details',
  'employee_create',
  'employee_update',
  'employee_set_active',
])

// Administrator-rollen gis og fjernes bare i panelet, aldri via KI: en feil her kan låse ute eller
// gi full tilgang. Agenten kan bare sette rollene under.
export const agentAssignableRoles = roles.filter((r) => r !== 'owner') as Exclude<Role, 'owner'>[]
const capabilities: Capability[] = [
  'panel',
  'content',
  'marketing',
  'calendar',
  'customers',
  'settings',
]
const capabilityLabels: Record<Capability, string> = {
  panel: 'Bruke SOMI-panelet',
  content: 'Endre tekster, priser og blogg',
  marketing: 'Nyhetsbrev og kundeklubb',
  calendar: 'Felles kalender og arbeidsliste',
  customers: 'Kundekort og notater',
  settings: 'Medarbeidere, oppsett og godkjenning (kun administrator)',
}

const id24 = /^[a-f\d]{24}$/i
const who = (u: Pick<User, 'name' | 'email' | 'id'>) => u.name || u.email || String(u.id)
function userId(args: Record<string, unknown>) {
  const v = args.user_id
  if (typeof v !== 'string' || !id24.test(v))
    throw new PanelError('Velg en gyldig eksakt user_id fra list_employees.')
  return v
}
function cleanName(v: unknown, required = false) {
  if (v === undefined || v === null || v === '') {
    if (required) throw new PanelError('Navn mangler.')
    return ''
  }
  if (typeof v !== 'string' || v.trim().length < 2 || v.length > 100 || /[<>]/.test(v))
    throw new PanelError('Ugyldig navn.')
  return v.trim()
}
function assignableRole(v: unknown): Exclude<Role, 'owner'> {
  if (v === 'owner')
    throw new PanelError(
      'Administrator-rollen kan ikke gis eller fjernes via SOMI. Gjør det i panelet under Medarbeidere.',
      403,
    )
  if (typeof v !== 'string' || !agentAssignableRoles.includes(v as never))
    throw new PanelError(`Ugyldig rolle. Velg en av: ${agentAssignableRoles.join(', ')}.`)
  return v as Exclude<Role, 'owner'>
}
function flag(v: unknown, key: string) {
  if (typeof v !== 'boolean') throw new PanelError(`${key} må være true eller false.`)
  return v
}

const summary = (u: User) => ({
  id: String(u.id),
  name: u.name || null,
  email: u.email,
  role: u.role,
  roleLabel: roleLabels[u.role as Role] ?? u.role,
  active: u.active !== false,
  customerAccess: u.customerAccess === true,
  hasVippsLogin: Boolean(u.vippsSub),
})
const snapshot = (u: User) => ({
  name: u.name || null,
  role: u.role,
  active: u.active !== false,
  customerAccess: u.customerAccess === true,
})

async function load(ctx: StaffContext, id: string) {
  try {
    return (await ctx.payload.findByID({
      collection: 'users',
      id,
      depth: 0,
      user: ctx.user,
      overrideAccess: false,
    })) as User
  } catch {
    throw new PanelError('Fant ingen medarbeider med den user_id-en.', 404)
  }
}
function assertManageable(ctx: StaffContext, target: User) {
  if (String(target.id) === String(ctx.user.id))
    throw new PanelError(
      'Du kan ikke endre din egen rolle, tilgang eller aktiv-status. Be en annen administrator, eller gjør det i panelet.',
      403,
    )
  if (target.role === 'owner')
    throw new PanelError('Administrator-kontoer endres bare i panelet, ikke via SOMI.', 403)
}
// Fjerner ventende forhåndsvisninger som ble laget med tidligere rettigheter.
async function dropPending(ctx: StaffContext, id: string) {
  await ctx.payload.delete({
    collection: 'somi-pending-actions',
    where: { actor: { equals: id } },
    overrideAccess: true,
  })
}

export async function callEmployeeTool(
  ctx: StaffContext,
  name: string,
  args: Record<string, unknown>,
) {
  const { payload, user } = ctx
  const auth = { user, overrideAccess: false as const, depth: 0 }

  if (name === 'list_employees') {
    const found = await payload.find({ ...auth, collection: 'users', limit: 200, sort: 'name' })
    return {
      employees: (found.docs as User[]).map(summary),
      total: found.totalDocs,
      note: 'Telefonnummer vises ikke i listen. Bruk employee_details for én medarbeider.',
    }
  }

  if (name === 'employee_details') {
    const target = await load(ctx, userId(args))
    return {
      ...summary(target),
      phone: maskPhone(target.phone),
      permissions: capabilities.map((c) => ({
        capability: c,
        label: capabilityLabels[c],
        allowed: can(target, c),
      })),
      connection: {
        firstConnectedAt: target.somiConnection?.firstConnectedAt ?? null,
        lastConnectedAt: target.somiConnection?.lastConnectedAt ?? null,
        client: target.somiConnection?.client ?? null,
      },
    }
  }

  if (name === 'employee_create') {
    if (args.confirm_token) {
      const p = (await takePending(ctx, name, String(args.confirm_token))) as {
        name: string
        email: string
        phone: string
        role: Exclude<Role, 'owner'>
        customerAccess: boolean
      }
      // Re-sjekk duplikater: noen kan ha opprettet kontoen mens forhåndsvisningen lå.
      const dup = await payload.find({
        collection: 'users',
        where: { or: [{ phone: { equals: p.phone } }, { email: { equals: p.email } }] },
        limit: 1,
        depth: 0,
        overrideAccess: true,
      })
      if (dup.docs.length)
        throw new PanelError('Medarbeideren finnes allerede. Lag ny forhåndsvisning.', 409)
      const created = (await payload.create({
        ...auth,
        collection: 'users',
        data: {
          name: p.name,
          email: p.email,
          phone: p.phone,
          role: p.role,
          active: true,
          customerAccess: p.role === 'viewer' ? false : p.customerAccess,
          // Ubrukelig passord: innlogging skjer bare med Vipps.
          password: crypto.randomBytes(32).toString('base64url'),
        },
      })) as User
      return {
        saved: true,
        employee: summary(created),
        note: 'Kontoen er opprettet. Personen logger inn med Vipps på somiklinikken.no/admin; telefonnummeret kobles til kontoen ved første innlogging. Nummeret må også stå på SETAEIs innloggingsliste, ellers avvises Vipps-innloggingen.',
      }
    }
    const nm = cleanName(args.name, true)
    const phone = normalizePhone(typeof args.phone === 'string' ? args.phone : '')
    if (!isNorwegianMobile(phone))
      throw new PanelError(
        'Oppgi et norsk mobilnummer (8 siffer, eller +47…). Det brukes til Vipps-innlogging.',
      )
    const role = assignableRole(args.role)
    const customerAccess =
      args.customer_access === undefined ? false : flag(args.customer_access, 'customer_access')
    if (customerAccess && role === 'viewer')
      throw new PanelError(
        'Lesetilgang kan ikke ha kundedata. Velg en annen rolle eller fjern customer_access.',
      )
    const email =
      typeof args.email === 'string' && args.email.trim()
        ? args.email.trim().toLowerCase()
        : `ansatt-${crypto.randomBytes(6).toString('hex')}@vipps.user`
    if (!/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(email) || email.length > 200)
      throw new PanelError('Ugyldig e-postadresse.')
    const dup = await payload.find({
      collection: 'users',
      where: { or: [{ phone: { equals: phone } }, { email: { equals: email } }] },
      limit: 1,
      depth: 0,
      overrideAccess: true,
    })
    if (dup.docs.length)
      throw new PanelError(
        'En medarbeider med samme telefonnummer eller e-post finnes allerede.',
        409,
      )
    const confirm_token = await createPending(ctx, name, {
      name: nm,
      email,
      phone,
      role,
      customerAccess,
    })
    return {
      preview: {
        name: nm,
        email: email.endsWith('@vipps.user') ? '(settes ved første Vipps-innlogging)' : email,
        phone: maskPhone(phone),
        role,
        roleLabel: roleLabels[role],
        customerAccess,
        permissions: capabilities.map((c) => ({
          label: capabilityLabels[c],
          allowed: can({ role, active: true, customerAccess }, c),
        })),
      },
      confirm_token,
      next: 'Vis forhåndsvisningen og be om tydelig ja. Opprett først etter ja, med kun confirm_token. Opprett aldri administrator via SOMI.',
    }
  }

  if (name === 'employee_update') {
    if (args.confirm_token) {
      const p = (await takePending(ctx, name, String(args.confirm_token))) as {
        id: string
        before: ReturnType<typeof snapshot>
        data: Record<string, unknown>
      }
      const target = await load(ctx, p.id)
      assertManageable(ctx, target)
      if (JSON.stringify(snapshot(target)) !== JSON.stringify(p.before))
        throw new PanelError('Medarbeideren er endret siden forhåndsvisningen. Lag en ny.', 409)
      const updated = (await payload.update({
        ...auth,
        collection: 'users',
        id: p.id,
        data: p.data,
      })) as User
      if (p.data.role || p.data.customerAccess === false) await dropPending(ctx, p.id)
      return {
        saved: true,
        employee: summary(updated),
        note: 'Endringen gjelder umiddelbart, også for eksisterende ChatGPT/Claude-tilkoblinger.',
      }
    }
    const target = await load(ctx, userId(args))
    assertManageable(ctx, target)
    const raw = args.changes
    if (!raw || typeof raw !== 'object' || Array.isArray(raw))
      throw new PanelError('changes må være et objekt med name, role og/eller customer_access.')
    const data: Record<string, unknown> = {}
    for (const [k, v] of Object.entries(raw)) {
      if (k === 'name') data.name = cleanName(v, true)
      else if (k === 'role') data.role = assignableRole(v)
      else if (k === 'customer_access') data.customerAccess = flag(v, 'customer_access')
      else
        throw new PanelError(
          'Bare name, role og customer_access kan endres. Aktivering bruker employee_set_active.',
        )
    }
    if (!Object.keys(data).length) throw new PanelError('Ingen endringer oppgitt.')
    const nextRole = (data.role as Role | undefined) ?? (target.role as Role)
    const nextCustomer =
      (data.customerAccess as boolean | undefined) ?? target.customerAccess === true
    if (nextRole === 'viewer' && nextCustomer)
      throw new PanelError('Lesetilgang kan ikke ha kundedata.')
    const before = snapshot(target)
    const after = { ...before, ...data }
    if (JSON.stringify(before) === JSON.stringify(after))
      throw new PanelError('Ingen forskjell fra dagens verdier.')
    const confirm_token = await createPending(ctx, name, { id: String(target.id), before, data })
    const nextIdentity = { role: nextRole, active: before.active, customerAccess: nextCustomer }
    return {
      preview: {
        employee: who(target),
        before: { ...before, roleLabel: roleLabels[before.role as Role] },
        after: { ...after, roleLabel: roleLabels[nextRole] },
        permissionsAfter: capabilities.map((c) => ({
          label: capabilityLabels[c],
          before: can(target, c),
          after: can(nextIdentity, c),
        })),
      },
      confirm_token,
      next: 'Vis før → etter, og si tydelig fra om tilganger som fjernes. Lagre først etter ja, med kun confirm_token.',
    }
  }

  if (name === 'employee_set_active') {
    if (args.confirm_token) {
      const p = (await takePending(ctx, name, String(args.confirm_token))) as {
        id: string
        before: ReturnType<typeof snapshot>
        active: boolean
      }
      const target = await load(ctx, p.id)
      assertManageable(ctx, target)
      if (JSON.stringify(snapshot(target)) !== JSON.stringify(p.before))
        throw new PanelError('Medarbeideren er endret siden forhåndsvisningen. Lag en ny.', 409)
      const updated = (await payload.update({
        ...auth,
        collection: 'users',
        id: p.id,
        data: { active: p.active },
      })) as User
      if (!p.active) await dropPending(ctx, p.id)
      return {
        saved: true,
        employee: summary(updated),
        note: p.active
          ? 'Kontoen er aktivert. Tidligere ChatGPT/Claude-tilkoblinger er stengt for godt; personen må koble til på nytt.'
          : 'Kontoen er deaktivert og alle SOMI-tilkoblinger er stengt umiddelbart og permanent.',
      }
    }
    const target = await load(ctx, userId(args))
    assertManageable(ctx, target)
    const active = flag(args.active, 'active')
    if ((target.active !== false) === active)
      throw new PanelError(
        active ? 'Medarbeideren er allerede aktiv.' : 'Medarbeideren er allerede deaktivert.',
      )
    const confirm_token = await createPending(ctx, name, {
      id: String(target.id),
      before: snapshot(target),
      active,
    })
    return {
      preview: {
        employee: who(target),
        roleLabel: roleLabels[target.role as Role],
        from: !active,
        to: active,
      },
      confirm_token,
      next: active
        ? 'Be om tydelig ja. Opplys at personen må koble til ChatGPT/Claude på nytt.'
        : 'Opplys at deaktivering umiddelbart og permanent stenger alle SOMI-tilkoblinger, og at personen mister panelet. Utfør først etter tydelig ja, med kun confirm_token.',
    }
  }

  throw new PanelError('Ukjent SOMI-verktøy.')
}
