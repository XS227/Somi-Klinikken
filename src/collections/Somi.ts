import crypto from 'node:crypto'
import type { CollectionConfig, Field } from 'payload'
import { allowed, type Capability } from '@/lib/somi/access'
import { auditChange, auditDelete } from '@/lib/somi/audit'

const choices = (values: string[]) => values.map((value) => ({ label: value, value }))
const sourceFields: Field[] = [
  {
    name: 'createdBy',
    type: 'relationship',
    relationTo: 'users',
    admin: { readOnly: true },
    access: { create: () => false, update: () => false },
  },
  {
    name: 'requestKey',
    type: 'text',
    unique: true,
    required: true,
    admin: { hidden: true },
    access: { create: () => false, update: () => false },
  },
]
function internal(
  slug: string,
  label: string,
  fields: Field[],
  write: Capability,
  read: Capability = write,
): CollectionConfig {
  return {
    slug,
    labels: { singular: label, plural: label },
    admin: {
      group: 'SOMI-panelet',
      useAsTitle: 'name' in fields[0] ? fields[0].name : undefined,
      description:
        'Intern arbeidsflate. Ikke registrer helseopplysninger eller pasientjournal her.',
    },
    access: {
      read: allowed(read),
      create: allowed(write),
      update: allowed(write),
      delete: allowed('settings'),
    },
    hooks: { afterChange: [auditChange], afterDelete: [auditDelete] },
    fields,
  }
}

export const SomiCustomers = internal(
  'somi-customers',
  'Kunder',
  [
    { name: 'name', type: 'text', required: true, label: 'Navn', index: true },
    { name: 'email', type: 'email', index: true },
    { name: 'phone', type: 'text', label: 'Telefon', index: true },
    {
      name: 'status',
      type: 'select',
      defaultValue: 'active',
      options: choices(['active', 'archived']),
    },
    {
      name: 'marketingConsent',
      label: 'Markedsføringssamtykke dokumentert',
      type: 'checkbox',
      defaultValue: false,
      admin: {
        description:
          'Dette melder ikke kunden på nyhetsbrev. Bruk abonnentmodulen for påmelding og avmelding.',
      },
    },
  ],
  'customers',
)

export const SomiNotes = internal(
  'somi-notes',
  'Kundenotater',
  [
    { name: 'note', type: 'textarea', required: true, maxLength: 2000, label: 'Internt notat' },
    {
      name: 'customer',
      type: 'relationship',
      relationTo: 'somi-customers',
      required: true,
      index: true,
    },
    {
      name: 'kind',
      type: 'select',
      defaultValue: 'note',
      options: choices(['note', 'task', 'reply']),
    },
    ...sourceFields,
  ],
  'customers',
)

export const SomiCases = internal(
  'somi-cases',
  'Henvendelser',
  [
    { name: 'title', type: 'text', label: 'Emne', required: true },
    {
      name: 'customer',
      type: 'relationship',
      relationTo: 'somi-customers',
      required: true,
      index: true,
    },
    {
      name: 'status',
      type: 'select',
      defaultValue: 'new',
      options: choices(['new', 'in_progress', 'waiting', 'resolved']),
      index: true,
    },
    {
      name: 'channel',
      type: 'select',
      options: choices(['phone', 'email', 'website', 'instagram', 'other']),
    },
    { name: 'assignedTo', type: 'relationship', relationTo: 'users' },
    { name: 'dueAt', type: 'date', label: 'Oppfølgingsfrist' },
  ],
  'customers',
)

export const SomiTasks = internal(
  'somi-tasks',
  'Arbeidsliste',
  [
    { name: 'title', type: 'text', required: true, label: 'Oppgave' },
    { name: 'details', type: 'textarea', maxLength: 2000, label: 'Beskrivelse' },
    {
      name: 'status',
      type: 'select',
      defaultValue: 'planned',
      options: choices(['planned', 'in_progress', 'waiting', 'done', 'archived']),
      index: true,
    },
    { name: 'dueAt', type: 'date', label: 'Frist' },
    { name: 'assignedTo', type: 'relationship', relationTo: 'users' },
    {
      name: 'module',
      type: 'select',
      options: choices(['content', 'marketing', 'seo', 'operations']),
    },
  ],
  'calendar',
  'panel',
)

export const SomiCalendar = internal(
  'somi-calendar',
  'Kalender og møter',
  [
    { name: 'title', type: 'text', required: true, label: 'Tittel' },
    {
      name: 'startsAt',
      type: 'date',
      required: true,
      label: 'Tidspunkt',
      index: true,
      admin: { date: { pickerAppearance: 'dayAndTime' } },
    },
    {
      name: 'kind',
      type: 'select',
      defaultValue: 'meeting',
      options: choices(['meeting', 'task', 'milestone', 'follow_up']),
    },
    { name: 'details', type: 'textarea', maxLength: 2000 },
    {
      name: 'status',
      type: 'select',
      defaultValue: 'planned',
      options: choices(['planned', 'done', 'cancelled']),
    },
    ...sourceFields,
  ],
  'calendar',
  'panel',
)

export const SomiFAQ = internal(
  'somi-faq',
  'Kunnskapsbase og FAQ',
  [
    { name: 'question', type: 'text', required: true, label: 'Spørsmål', index: true },
    { name: 'answer', type: 'textarea', required: true, maxLength: 6000, label: 'Svar' },
    {
      name: 'category',
      type: 'select',
      options: choices(['clinic', 'booking', 'treatments', 'aftercare', 'marketing', 'internal']),
    },
    {
      name: 'status',
      type: 'select',
      defaultValue: 'draft',
      required: true,
      options: choices(['draft', 'approved', 'archived']),
      index: true,
    },
    { name: 'sourceUrl', type: 'text', label: 'Kilde / referanse' },
  ],
  'content',
  'panel',
)

// Author and idempotency key are assigned on the server, including native CMS creates.
for (const collection of [SomiNotes, SomiCalendar]) {
  collection.hooks!.beforeValidate = [
    ({ data, operation, req, originalDoc }) => {
      if (!data) return data
      data.createdBy = operation === 'create' ? req.user?.id : originalDoc?.createdBy
      data.requestKey =
        operation === 'create'
          ? typeof req.context.somiRequestKey === 'string'
            ? req.context.somiRequestKey
            : crypto.randomUUID()
          : originalDoc?.requestKey
      return data
    },
  ]
  // An activity log is append-only; administrators may delete for retention requests.
  if (collection.slug === 'somi-notes') collection.access!.update = () => false
}

export const SomiCaseMessages = internal(
  'somi-case-messages',
  'Saksmeldinger',
  [
    {
      name: 'case',
      type: 'relationship',
      relationTo: 'somi-cases',
      required: true,
      index: true,
    },
    { name: 'body', type: 'textarea', required: true, maxLength: 2000, label: 'Melding' },
    {
      name: 'kind',
      type: 'select',
      defaultValue: 'internal',
      options: choices(['internal', 'reply_draft']),
      admin: {
        description:
          'Interne notater og svarutkast. Ingenting herfra sendes til kunden automatisk. Kundemail krever Khabats godkjenning.',
      },
    },
    {
      name: 'author',
      type: 'relationship',
      relationTo: 'users',
      admin: { readOnly: true },
    },
  ],
  'customers',
)

export const SomiNotifications = internal(
  'somi-notifications',
  'Interne varsler',
  [
    { name: 'title', type: 'text', required: true, maxLength: 120, label: 'Tittel' },
    { name: 'body', type: 'textarea', maxLength: 1000, label: 'Tekst' },
    {
      name: 'recipient',
      type: 'relationship',
      relationTo: 'users',
      required: true,
      index: true,
    },
    { name: 'sender', type: 'relationship', relationTo: 'users', admin: { readOnly: true } },
    {
      name: 'sendAt',
      type: 'date',
      required: true,
      index: true,
      label: 'Vises fra',
      admin: { date: { pickerAppearance: 'dayAndTime' } },
    },
    { name: 'readAt', type: 'date', label: 'Lest' },
    {
      name: 'status',
      type: 'select',
      defaultValue: 'scheduled',
      options: choices(['scheduled', 'cancelled']),
      admin: {
        description:
          'Varsler vises i SOMI-panelet og i agentens innboks. Push til telefon krever eget SETAEI-godkjent oppsett.',
      },
    },
  ],
  'calendar',
  'panel',
)

export const SomiAudit: CollectionConfig = {
  slug: 'somi-audit',
  labels: { singular: 'Endringslogg', plural: 'Endringslogg' },
  admin: {
    group: 'SOMI-panelet',
    defaultColumns: ['createdAt', 'actor', 'action', 'resource', 'resourceId'],
  },
  access: {
    read: allowed('settings'),
    create: () => false,
    update: () => false,
    delete: () => false,
  },
  fields: [
    { name: 'actor', type: 'text', required: true },
    { name: 'action', type: 'text', required: true },
    { name: 'resource', type: 'text', required: true },
    { name: 'resourceId', type: 'text', required: true },
  ],
}

export const somiCollections = [
  SomiCustomers,
  SomiNotes,
  SomiCases,
  SomiTasks,
  SomiCalendar,
  SomiFAQ,
  SomiCaseMessages,
  SomiNotifications,
  SomiAudit,
]
