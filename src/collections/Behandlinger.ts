import { technicalAccess, technicalAdmin, protectTechnicalContent } from '@/lib/somi/governance'
import type { CollectionAfterChangeHook, CollectionConfig, Field } from 'payload'
import { revalidatePath } from 'next/cache'

// Behandlingssidene på /behandlinger/[slug]. Tekstene redigeres her eller via SOMI (KI) med
// forhåndsvisning og angremulighet. Bilder, video, før/etter-seksjoner og spesialbokser styres
// fortsatt i koden (src/app/(frontend)/behandlinger/[slug]/page.tsx), og endres via ønske til utvikler.

const textList = (name: string, label: string, description?: string): Field => ({
  name,
  type: 'array',
  label,
  admin: {
    description,
    initCollapsed: true,
    components: { RowLabel: '@/components/somi/RowLabel#TextRowLabel' },
  },
  labels: { singular: 'Punkt', plural: 'Punkter' },
  fields: [{ name: 'text', type: 'textarea', required: true, label: 'Tekst' }],
})

const revalidate: CollectionAfterChangeHook = ({ doc, previousDoc }) => {
  try {
    revalidatePath('/behandlinger')
    if (doc?.slug) revalidatePath(`/behandlinger/${doc.slug}`)
    if (previousDoc?.slug && previousDoc.slug !== doc?.slug)
      revalidatePath(`/behandlinger/${previousDoc.slug}`)
    revalidatePath('/sitemap.xml')
  } catch {
    // Utenfor Next (f.eks. skript) finnes ingen cache å tømme.
  }
  return doc
}

export const Behandlinger: CollectionConfig = {
  slug: 'behandlinger',
  labels: { singular: 'Behandling', plural: 'Behandlinger' },
  admin: {
    useAsTitle: 'title',
    defaultColumns: ['title', 'slug', 'updatedAt'],
    group: 'Innhold',
    description:
      'Tekstene på behandlingssidene. Tomme felt bruker standardteksten fra nettsiden. Tidligere versjoner finnes under «Versjoner».',
    preview: (doc) => (doc?.slug ? `/behandlinger/${doc.slug}` : null),
  },
  versions: { maxPerDoc: 50 },
  access: {
    read: () => true,
  },
  hooks: { beforeValidate: [protectTechnicalContent], afterChange: [revalidate] },
  fields: [
    {
      name: 'status',
      type: 'select',
      label: 'Synlighet',
      defaultValue: 'published',
      index: true,
      options: [
        { value: 'published', label: 'Publisert' },
        { value: 'draft', label: 'Utkast (ikke offentlig)' },
        { value: 'archived', label: 'Arkivert (ikke offentlig, kan gjenopprettes)' },
      ],
      admin: {
        position: 'sidebar',
        description:
          'Eksisterende, indekserte behandlingssider endrer synlighet bare SETAEI. Nye sider starter som utkast.',
      },
    },
    {
      type: 'tabs',
      tabs: [
        {
          label: 'Innhold',
          fields: [
            { name: 'title', type: 'text', required: true, label: 'Behandlingsnavn (overskrift)' },
            {
              name: 'excerpt',
              type: 'textarea',
              label: 'Kort beskrivelse i oversikten over behandlinger',
            },
            { name: 'tagline', type: 'text', label: 'Undertittel' },
            { name: 'heroDesc', type: 'textarea', label: 'Ingress øverst på siden' },
            {
              name: 'introPoints',
              type: 'array',
              label: 'Hovedpunkter under ingressen',
              labels: { singular: 'Hovedpunkt', plural: 'Hovedpunkter' },
              admin: {
                initCollapsed: true,
                components: { RowLabel: '@/components/somi/RowLabel#TextRowLabel' },
              },
              fields: [
                { name: 'title', type: 'text', required: true, label: 'Tittel' },
                { name: 'description', type: 'textarea', required: true, label: 'Tekst' },
              ],
            },
            { name: 'hvaSer', type: 'textarea', label: 'Hva er behandlingen?' },
            textList('effektMot', 'Effektiv mot'),
            { name: 'hvemPasser', type: 'textarea', label: 'Hvem passer behandlingen for?' },
            textList('fordeler', 'Fordeler'),
            textList('steps', 'Slik foregår behandlingen (steg)'),
            textList('foer', 'Før behandlingen'),
            { name: 'under', type: 'textarea', label: 'Under behandlingen' },
            textList('etter', 'Etter behandlingen'),
            {
              name: 'faq',
              type: 'array',
              label: 'Vanlige spørsmål',
              labels: { singular: 'Spørsmål', plural: 'Spørsmål' },
              admin: {
                initCollapsed: true,
                components: { RowLabel: '@/components/somi/RowLabel#TextRowLabel' },
              },
              fields: [
                { name: 'q', type: 'text', required: true, label: 'Spørsmål' },
                { name: 'a', type: 'textarea', required: true, label: 'Svar' },
              ],
            },
            { name: 'ctaText', type: 'textarea', label: 'Tekst i bestillingsboksen nederst' },
            {
              name: 'featuredImage',
              type: 'upload',
              relationTo: 'media',
              label: 'Forsidebilde (brukes ikke på siden ennå)',
            },
            {
              name: 'content',
              type: 'richText',
              label: 'Ekstra innhold (brukes ikke på siden ennå)',
            },
          ],
        },
        {
          label: 'SEO & Synlighet',
          fields: [
            {
              name: 'slug',
              access: { update: technicalAccess.update },
              type: 'text',
              required: true,
              unique: true,
              index: true,
              label: 'URL-slug',
              admin: { description: 'Endres ikke uten avtale med utvikler (lenker og Google).' },
            },
            {
              name: 'meta',
              access: technicalAccess,
              admin: technicalAdmin,
              type: 'group',
              label: 'SEO-metadata',
              fields: [
                { name: 'title', type: 'text', label: 'SEO-tittel' },
                { name: 'description', type: 'textarea', label: 'Meta-beskrivelse' },
              ],
            },
          ],
        },
      ],
    },
  ],
  timestamps: true,
}
