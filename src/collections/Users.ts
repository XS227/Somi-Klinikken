import { APIError, type CollectionConfig } from 'payload'
import { allowed, can, ownerField, roles, roleLabels } from '@/lib/somi/access'
import { auditChange, auditDelete } from '@/lib/somi/audit'

export const Users: CollectionConfig = {
  slug: 'users',
  admin: {
    useAsTitle: 'email',
    group: 'SOMI-panelet',
  },
  access: {
    admin: ({ req }) => can(req.user, 'panel'),
    create: allowed('settings'),
    read: ({ req }) =>
      can(req.user, 'settings')
        ? true
        : can(req.user, 'panel')
          ? { id: { equals: req.user!.id } }
          : false,
    update: allowed('settings'),
    delete: ({ req, id }) => can(req.user, 'settings') && String(req.user?.id) !== String(id),
  },
  hooks: {
    // Innlogging skjer bare med Vipps (/api/vipps/callback utsteder token direkte).
    // Passordinnlogging via Payloads login-endepunkt avvises alltid.
    beforeOperation: [
      ({ operation, args }) => {
        if (operation === 'forgotPassword' || operation === 'resetPassword')
          throw new APIError('Innlogging skjer kun med Vipps.', 403)
        return args
      },
    ],
    beforeLogin: [
      () => {
        // Kun i CI med engangsdatabase (nettlesertest med syntetiske brukere). Aldri satt i produksjon.
        if (
          process.env.SOMI_DATABASE_TESTS === 'true' &&
          process.env.SOMI_TEST_PASSWORD_LOGIN === 'true'
        )
          return
        throw new APIError('Innlogging skjer kun med Vipps.', 403)
      },
    ],
    beforeDelete: [
      ({ id, req }) => {
        if (req.user && String(req.user.id) === String(id))
          throw new Error('Du kan ikke slette din egen medarbeiderkonto.')
      },
    ],
    beforeChange: [
      ({ data, req, originalDoc }) => {
        if (
          req.user &&
          String(req.user.id) === String(originalDoc?.id) &&
          originalDoc?.role === 'owner' &&
          ((data.role && data.role !== 'owner') || data.active === false)
        ) {
          throw new Error('En administrator kan ikke fjerne sin egen tilgang.')
        }
        return data
      },
    ],
    afterChange: [
      auditChange,
      async ({ doc, req }) => {
        if (doc.active === false)
          await req.payload.update({
            collection: 'somi-oauth',
            where: { userId: { equals: String(doc.id) } },
            data: { revoked: true },
            overrideAccess: true,
            req,
          })
        return doc
      },
    ],
    afterDelete: [auditDelete],
  },
  auth: {
    useSessions: false, // Vipps callback issues stateless JWTs — no server-side session needed
    tokenExpiration: 7200,
  },
  fields: [
    {
      name: 'somiConnection',
      type: 'group',
      label: 'Personlig SOMI-tilkobling',
      access: { create: () => false, update: () => false },
      admin: {
        readOnly: true,
        description:
          'Registreres automatisk etter vellykket tilkobling. Endrer ingen roller eller tilganger.',
      },
      fields: [
        { name: 'firstConnectedAt', type: 'date', label: 'Første vellykkede tilkobling' },
        { name: 'lastConnectedAt', type: 'date', label: 'Siste nye tilkobling' },
        { name: 'client', type: 'text', label: 'Tilkoblet fra' },
        { name: 'welcomeId', type: 'text', admin: { hidden: true } },
        { name: 'welcomeShownAt', type: 'date', label: 'Velkomst vist' },
      ],
    },
    { name: 'name', type: 'text', label: 'Visningsnavn' },
    {
      name: 'role',
      type: 'select',
      required: true,
      defaultValue: 'pending',
      options: roles.map((value) => ({ value, label: roleLabels[value] })),
      access: { create: ownerField, update: ownerField },
    },
    {
      name: 'active',
      type: 'checkbox',
      defaultValue: true,
      label: 'Aktiv medarbeider',
      access: { create: ownerField, update: ownerField },
    },
    {
      name: 'customerAccess',
      type: 'checkbox',
      defaultValue: false,
      label: 'Tilgang til kundedata',
      access: { create: ownerField, update: ownerField },
    },
    {
      name: 'vippsSub',
      type: 'text',
      unique: true,
      admin: { readOnly: true },
    },
    {
      name: 'phone',
      type: 'text',
      admin: { readOnly: true },
    },
  ],
}
