import { revalidatePath } from 'next/cache'
import path from 'path'
import { fileURLToPath } from 'url'
import type { CollectionConfig } from 'payload'

const filename = fileURLToPath(import.meta.url)
const dirname = path.dirname(filename)

export const Media: CollectionConfig = {
  slug: 'media',
  access: {
    read: () => true,
  },
  hooks: {
    beforeChange: [
      ({ data, originalDoc }) => {
        if (
          (data.showInResults ?? originalDoc?.showInResults) &&
          !(data.rightsConfirmed ?? originalDoc?.rightsConfirmed)
        )
          throw new Error(
            'Bekreft bruksrett og eventuelt samtykke før publisering i resultatgalleriet.',
          )
        return data
      },
    ],
    afterChange: [
      ({ doc }) => {
        try {
          revalidatePath('/resultater')
        } catch {}
        return doc
      },
    ],
  },
  fields: [
    {
      name: 'usage',
      type: 'select',
      label: 'Bruksområde',
      options: [
        { value: 'general', label: 'Generelt' },
        { value: 'before-after', label: 'Før og etter' },
        { value: 'event', label: 'Arrangement' },
        { value: 'blog', label: 'Blogg' },
      ],
      defaultValue: 'general',
    },
    {
      name: 'sourceDriveUrl',
      type: 'text',
      label: 'Opprinnelig Drive-lenke (valgfritt)',
      admin: { description: 'Kun en referanse. Ingen automatisk synkronisering eller opplasting.' },
      access: { read: ({ req }) => Boolean(req.user) },
    },
    {
      name: 'archived',
      type: 'checkbox',
      label: 'Arkivert (skjules i SOMI-lister, kan gjenopprettes)',
      defaultValue: false,
    },
    {
      name: 'rightsConfirmed',
      type: 'checkbox',
      label: 'Jeg bekrefter bruksrett og eventuelt samtykke til publisering',
      defaultValue: false,
    },
    {
      name: 'showInResults',
      type: 'checkbox',
      label: 'Publiser i resultatgalleriet',
      defaultValue: false,
    },
    { name: 'resultLabel', type: 'text', label: 'Bildetekst i resultatgalleriet' },
    {
      name: 'resultCategory',
      type: 'text',
      label: 'Kategori i resultatgalleriet (for eksempel microblading)',
    },
    {
      name: 'alt',
      type: 'text',
      required: true,
      label: 'Alt-tekst (for tilgjengelighet og SEO)',
    },
  ],
  upload: {
    staticDir: path.resolve(process.cwd(), 'public/media'),
  },
}
