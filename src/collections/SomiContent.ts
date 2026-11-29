import type { CollectionConfig } from 'payload'
import { allowed, can, ownerField } from '@/lib/somi/access'

const nobody = () => false

/** Endringslogg for innhold endret via SOMI (KI). Brukes til «angre». Skrives bare av serveren. */
export const SomiContentChanges: CollectionConfig = {
  slug: 'somi-content-changes',
  labels: { singular: 'Innholdsendring', plural: 'Innholdsendringer (SOMI)' },
  admin: {
    group: 'SOMI-panelet',
    useAsTitle: 'summary',
    defaultColumns: ['summary', 'status', 'actorName', 'createdAt'],
    description:
      'Endringer gjort av SOMI. Behandlingsendringer kan angres via SOMI. Øvrig innhold gjenopprettes under Versjoner.',
  },
  access: { read: allowed('content'), create: nobody, update: nobody, delete: nobody },
  fields: [
    { name: 'summary', type: 'text', required: true, label: 'Endring' },
    { name: 'resource', type: 'text', required: true, label: 'Samling' },
    { name: 'docId', type: 'text', required: true, index: true },
    { name: 'slug', type: 'text', label: 'Side' },
    { name: 'fields', type: 'json', label: 'Endrede felt' },
    { name: 'before', type: 'json', label: 'Før' },
    { name: 'after', type: 'json', label: 'Etter' },
    { name: 'actor', type: 'text', required: true, admin: { hidden: true } },
    { name: 'actorName', type: 'text', label: 'Utført av' },
    {
      name: 'status',
      type: 'select',
      required: true,
      defaultValue: 'applied',
      options: [
        { value: 'applied', label: 'Lagret' },
        { value: 'undone', label: 'Angret' },
      ],
    },
    { name: 'undoneAt', type: 'date' },
    { name: 'undoneByName', type: 'text', label: 'Angret av' },
  ],
  timestamps: true,
}

/** Ventende bekreftelser (forhåndsvisning → «ja»). Aldri lesbar via API. */
export const SomiPendingActions: CollectionConfig = {
  slug: 'somi-pending-actions',
  admin: { hidden: true },
  access: { read: nobody, create: nobody, update: nobody, delete: nobody },
  fields: [
    { name: 'tokenHash', type: 'text', required: true, unique: true, index: true },
    { name: 'actor', type: 'text', required: true },
    { name: 'kind', type: 'text', required: true },
    { name: 'payload', type: 'json', required: true },
    { name: 'expiresAt', type: 'date', required: true, index: true },
  ],
  timestamps: true,
}

/** Ønsker til utvikleren. Synkroniseres til GitHub av en servertimer, så panelet har aldri en GitHub-nøkkel. */
export const SomiChangeRequests: CollectionConfig = {
  slug: 'somi-change-requests',
  labels: { singular: 'Ønske til utvikler', plural: 'Ønsker til utvikler' },
  admin: {
    group: 'SOMI-panelet',
    useAsTitle: 'title',
    defaultColumns: ['title', 'approval', 'status', 'requestedByName', 'createdAt'],
    description:
      'SEO, utvikling og integrasjoner venter på SETAEI-godkjenning. Oversending til utvikleren betyr ikke at arbeidet er godkjent eller utført.',
  },
  access: {
    read: ({ req }) =>
      can(req.user, 'settings')
        ? true
        : can(req.user, 'panel')
          ? { requestedBy: { equals: String(req.user!.id) } }
          : false,
    create: allowed('panel'),
    update: allowed('settings'),
    delete: allowed('settings'),
  },
  hooks: {
    beforeChange: [
      ({ data, operation, req, originalDoc }) => {
        if (operation === 'create') {
          if (req.user) {
            data.requestedBy = String(req.user.id)
            data.requestedByName = req.user.name || req.user.email
          }
          data.approval = 'awaiting'
          data.approvedBy = null
          data.approvedAt = null
          data.status = 'venter'
          data.githubNumber = null
          data.githubUrl = null
        }
        if (
          operation === 'update' &&
          data.approval !== undefined &&
          data.approval !== originalDoc?.approval
        ) {
          if (!can(req.user, 'settings'))
            throw new Error('Bare SETAEI kan godkjenne utviklerønsker.')
          data.approvedBy = String(req.user!.id)
          data.approvedAt = new Date().toISOString()
        }
        return data
      },
    ],
  },
  fields: [
    {
      name: 'approval',
      type: 'select',
      label: 'SETAEI-godkjenning',
      defaultValue: 'awaiting',
      access: { create: ownerField, update: ownerField },
      options: [
        { value: 'awaiting', label: 'Venter på SETAEI' },
        { value: 'approved', label: 'Godkjent av SETAEI' },
        { value: 'rejected', label: 'Avvist av SETAEI' },
      ],
    },
    {
      name: 'approvedBy',
      type: 'text',
      access: { create: ownerField, update: ownerField },
      admin: { readOnly: true },
      label: 'Behandlet av',
    },
    {
      name: 'approvedAt',
      type: 'date',
      access: { create: ownerField, update: ownerField },
      admin: { readOnly: true },
      label: 'Behandlet tidspunkt',
    },
    { name: 'title', type: 'text', required: true, maxLength: 120, label: 'Kort tittel' },
    {
      name: 'description',
      type: 'textarea',
      required: true,
      maxLength: 4000,
      label: 'Hva ønsker du?',
      admin: { description: 'Ikke skriv kundeopplysninger eller helseopplysninger her.' },
    },
    { name: 'page', type: 'text', maxLength: 300, label: 'Gjelder side (valgfritt)' },
    {
      name: 'status',
      type: 'select',
      defaultValue: 'venter',
      options: [
        { value: 'venter', label: 'Venter på oversending' },
        { value: 'sendt', label: 'Sendt til utvikler' },
        { value: 'ferdig', label: 'Ferdig' },
        { value: 'feil', label: 'Feil ved oversending' },
      ],
      admin: { readOnly: true },
    },
    { name: 'githubNumber', type: 'number', admin: { readOnly: true }, label: 'Oppgave-nr.' },
    { name: 'githubUrl', type: 'text', admin: { readOnly: true, hidden: true } },
    { name: 'requestedBy', type: 'text', admin: { hidden: true } },
    { name: 'requestedByName', type: 'text', admin: { readOnly: true }, label: 'Meldt av' },
    { name: 'syncError', type: 'text', admin: { hidden: true } },
  ],
  timestamps: true,
}
