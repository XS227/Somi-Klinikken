import type { GlobalConfig } from 'payload'
import { allowed } from '@/lib/somi/access'
import fallback from '../../public/data/treatments.json'

export const PriceList: GlobalConfig = {
  slug: 'price-list',
  label: 'Priser, tjenester og kategorier',
  admin: {
    group: 'Innhold',
    description: 'Publiseres på /priser. Endrer ikke prisene i det eksterne bookingsystemet.',
  },
  access: { read: () => true, update: allowed('content') },
  versions: { max: 50 },
  hooks: {
    beforeChange: [
      ({ data }) => {
        if (Array.isArray(data.categories)) data.initialized = true
        return data
      },
    ],
  },
  fields: [
    {
      name: 'categories',
      type: 'array',
      label: 'Kategorier',
      defaultValue: fallback.categories.map((c) => ({
        key: c.id,
        title: c.title,
        desc: c.desc,
        items: c.items.map((i) => ({
          key: i.id,
          name: i.name,
          short: 'short' in i ? i.short : '',
          duration: i.duration,
          price: i.price,
        })),
      })),
      fields: [
        {
          name: 'key',
          type: 'text',
          required: true,
          label: 'Kategori-ID (behold ved navneendring)',
        },
        { name: 'title', type: 'text', required: true, label: 'Kategorinavn' },
        { name: 'desc', type: 'textarea', label: 'Beskrivelse' },
        {
          name: 'items',
          type: 'array',
          label: 'Tjenester',
          fields: [
            {
              name: 'key',
              type: 'text',
              required: true,
              label: 'Tjeneste-ID (behold ved navneendring)',
            },
            { name: 'name', type: 'text', required: true, label: 'Tjeneste' },
            { name: 'short', type: 'textarea', label: 'Kort beskrivelse' },
            { name: 'duration', type: 'text', label: 'Varighet' },
            { name: 'price', type: 'text', label: 'Pris (for eksempel 1 200 kr)' },
          ],
        },
      ],
    },
    { name: 'initialized', type: 'checkbox', defaultValue: false, admin: { hidden: true } },
  ],
}
