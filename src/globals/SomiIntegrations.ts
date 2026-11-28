import type { GlobalConfig } from 'payload'
import { allowed } from '@/lib/somi/access'

export const SomiIntegrations: GlobalConfig = {
  slug: 'somi-integrations',
  label: 'Tilkoblinger',
  admin: {
    group: 'SOMI-panelet',
    description: 'Oppsett og ansvar. Nøkler og passord settes kun som miljøvariabler på serveren.',
  },
  access: { read: allowed('settings'), update: allowed('settings') },
  fields: [
    {
      name: 'bookingUrl',
      type: 'text',
      label: 'Lenke til bookingsystem',
      validate: (value: unknown) =>
        !value ||
        (typeof value === 'string' && /^https:\/\/[^\s]+$/.test(value)) ||
        'Bruk en HTTPS-adresse',
    },
    {
      name: 'integrationNotes',
      type: 'textarea',
      label: 'Oppfølgingspunkter (ingen nøkler eller kundeopplysninger)',
    },
    { name: 'bookingProvider', type: 'text', label: 'Booking-leverandør' },
    { name: 'googleProperty', type: 'text', label: 'Search Console-eiendom (referanse)' },
    { name: 'analyticsProperty', type: 'text', label: 'GA4-eiendom (referanse)' },
    { name: 'instagramAccount', type: 'text', label: 'Instagram-brukernavn' },
  ],
}
