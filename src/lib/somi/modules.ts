import { can, type Capability, type StaffIdentity } from './access'

export type PanelModule = {
  id: string
  label: string
  description: string
  capability: Capability
  links: { label: string; href: string }[]
}
export const modules: PanelModule[] = [
  {
    id: 'agent',
    label: 'SOMI-agenten',
    description: 'Oversikt, søk og oppfølging med dine tilganger.',
    capability: 'panel',
    links: [
      { label: 'Åpne SOMI', href: '/admin#somi-agent' },
      { label: 'ChatGPT / Claude', href: '/admin/somi-connect' },
      { label: 'Endringer gjort av SOMI', href: '/admin/collections/somi-content-changes' },
      { label: 'Ønsker til utvikler', href: '/admin/collections/somi-change-requests' },
    ],
  },
  {
    id: 'customers',
    label: 'Kunder og oppfølging',
    description: 'Kundekort, henvendelser og interne aktivitetsnotater.',
    capability: 'customers',
    links: [
      { label: 'Kunderegister', href: '/admin/collections/somi-customers' },
      { label: 'Henvendelser', href: '/admin/collections/somi-cases' },
      { label: 'Kundenotater', href: '/admin/collections/somi-notes' },
      { label: 'Saksmeldinger og svarutkast', href: '/admin/collections/somi-case-messages' },
    ],
  },
  {
    id: 'content',
    label: 'Innhold og bilder',
    description: 'Behandlinger, sider, artikler, bilder og kunnskapsbase.',
    capability: 'content',
    links: [
      { label: 'Behandlinger', href: '/admin/collections/behandlinger' },
      { label: 'Sider', href: '/admin/collections/pages' },
      { label: 'Blogg og arrangementer', href: '/admin/collections/posts' },
      { label: 'Priser, tjenester og kategorier', href: '/admin/globals/price-list' },
      { label: 'Bilder og varsler – kom i gang', href: '/admin/somi-help' },
      { label: 'Mediebibliotek', href: '/admin/collections/media' },
      { label: 'FAQ', href: '/admin/collections/somi-faq' },
      { label: 'Forside', href: '/admin/globals/homepage' },
    ],
  },
  {
    id: 'marketing',
    label: 'Nyhetsbrev og kundeklubb',
    description: 'Eksisterende nyhetsbrev med abonnenter, samtykke og godkjent utsendelse.',
    capability: 'marketing',
    links: [
      { label: 'Nyhetsbrev', href: '/kampanje/nyhetsbrev' },
      { label: 'Abonnenter', href: '/admin/collections/newsletter-subscribers' },
      { label: 'Utsendelser', href: '/admin/collections/newsletter-campaigns' },
    ],
  },
  {
    id: 'seo',
    label: 'Synlighet og innholdsforslag',
    description:
      'Les statistikk og få innholdsforslag. SEO-innstillinger og tekniske endringer forvaltes av SETAEI.',
    capability: 'panel',
    links: [
      { label: 'Synlighet i Google', href: '/admin/seo' },
      { label: 'SEO-plan (intern side)', href: '/seo' },
    ],
  },
  {
    id: 'calendar',
    label: 'Plan og kalender',
    description:
      'Felles arbeidsliste, møter og frister. Booking håndteres fortsatt i bookingsystemet.',
    capability: 'panel',
    links: [
      { label: 'Arbeidsliste', href: '/admin/collections/somi-tasks' },
      { label: 'Kalender og møter', href: '/admin/collections/somi-calendar' },
      { label: 'Kunnskapsbase', href: '/admin/collections/somi-faq' },
      { label: 'Interne varsler', href: '/admin/collections/somi-notifications' },
    ],
  },
  {
    id: 'developer',
    label: 'Utvikler og godkjenning',
    description:
      'SEO, utvikling og integrasjoner sendes til SETAEI. Ingen endringer utføres før SETAEI har godkjent.',
    capability: 'panel',
    links: [
      { label: 'Ønsker og SETAEI-godkjenning', href: '/admin/collections/somi-change-requests' },
      { label: 'Hjelp med Instagram, Google og Drive', href: '/admin/somi-help' },
    ],
  },
  {
    id: 'tripletex',
    label: 'Tripletex',
    description: 'Kontroller regnskapskoblingen og hent månedstall. Kun lesing.',
    capability: 'settings',
    links: [{ label: 'Åpne Tripletex', href: '/api/somi/tripletex' }],
  },
  {
    id: 'settings',
    label: 'Medarbeidere og oppsett',
    description: 'Personlige roller, kundetilgang, tilkoblinger og endringslogg.',
    capability: 'settings',
    links: [
      { label: 'Medarbeidere', href: '/admin/collections/users' },
      { label: 'Tilkoblinger', href: '/admin/globals/somi-integrations' },
      { label: 'Endringslogg', href: '/admin/collections/somi-audit' },
      { label: 'Nettsted', href: '/admin/globals/site-settings' },
    ],
  },
]
export const modulesFor = (user: StaffIdentity | null | undefined) =>
  modules.filter((m) => can(user, m.capability))
