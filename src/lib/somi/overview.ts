import { seoSummary } from './seo'
import type { StaffContext } from './server'
import { can } from './access'
import { modulesFor } from './modules'

export async function panelOverview({ payload, user }: StaffContext) {
  const auth = { user, overrideAccess: false as const, depth: 0 }
  const [tasks, calendar, treatments, customers] = await Promise.all([
    payload.find({
      ...auth,
      collection: 'somi-tasks',
      where: { status: { not_equals: 'done' } },
      limit: 6,
      sort: 'dueAt',
    }),
    payload.find({
      ...auth,
      collection: 'somi-calendar',
      where: {
        and: [
          { startsAt: { greater_than_equal: new Date().toISOString() } },
          { status: { not_equals: 'cancelled' } },
        ],
      },
      limit: 6,
      sort: 'startsAt',
    }),
    payload.count({ ...auth, collection: 'behandlinger' }),
    can(user, 'customers') ? payload.count({ ...auth, collection: 'somi-customers' }) : null,
  ])
  const seo = await seoSummary()
  return {
    name: 'SOMI-panelet',
    identity: { id: user.id, name: user.name || user.email, role: user.role },
    permissions: {
      editContent: can(user, 'content'),
      editPricesServicesCategories: can(user, 'content'),
      editBlog: can(user, 'content'),
      editSeoAndIntegrations: can(user, 'settings'),
      technicalApproval: 'SETAEI / Khabat',
      policy:
        'SEO, utvikling og integrasjoner krever SETAEI-godkjenning. Innhold og priser bekreftes av redaktøren.',
      help: '/admin/somi-help',
    },
    counts: {
      tasks: tasks.totalDocs,
      calendar: calendar.totalDocs,
      treatments: treatments.totalDocs,
      customers: customers?.totalDocs ?? null,
    },
    tasks: tasks.docs.map(({ id, title, status, dueAt }) => ({ id, title, status, dueAt })),
    calendar: calendar.docs.map(({ id, title, startsAt, kind }) => ({ id, title, startsAt, kind })),
    modules: modulesFor(user),
    integrations: [
      {
        id: 'cms',
        label: 'Innhold og media',
        status: 'available',
        detail: 'Payload CMS i samme system',
      },
      {
        id: 'newsletter',
        label: 'Nyhetsbrev',
        status:
          process.env.NEWSLETTER_SMTP_HOST && process.env.NEWSLETTER_FROM
            ? 'configured'
            : 'needs_setup',
        detail:
          process.env.NEWSLETTER_SENDING_ENABLED === 'true'
            ? 'Utsendelse aktivert; krever godkjent brev'
            : 'Utsendelse er slått av',
      },
      {
        id: 'vipps',
        label: 'Vipps-innlogging',
        status:
          process.env.VIPPS_CLIENT_ID &&
          process.env.VIPPS_CLIENT_SECRET &&
          process.env.VIPPS_REDIRECT_URI &&
          process.env.VIPPS_SUBSCRIPTION_KEY &&
          process.env.VIPPS_MSN
            ? 'configured'
            : 'needs_setup',
        detail: 'Personlig innlogging og separat medarbeidergodkjenning',
      },
      {
        id: 'booking',
        label: 'Booking',
        status: 'external',
        detail: 'Eksisterende booking. Ingen avtaler synkroniseres til panelet ennå.',
      },
      {
        id: 'search-console',
        label: 'Google Search Console',
        status: seo.available ? 'configured' : 'needs_setup',
        detail: seo.available
          ? `Tilkoblet. Data til og med ${seo.latestDay}. Se SEO og Google.`
          : String(seo.reason || 'Ikke tilgjengelig'),
      },
      {
        id: 'analytics',
        label: 'Google Analytics 4',
        status: process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID ? 'configured' : 'needs_setup',
        detail: process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID
          ? 'Måling er aktiv på nettsiden. Rapporter vises i Google Analytics.'
          : 'Målings-ID mangler.',
      },
      {
        id: 'business-profile',
        label: 'Google Bedriftsprofil',
        status: 'needs_setup',
        detail: 'Google-tilgangen må fornyes før statistikk kan hentes automatisk.',
      },
      {
        id: 'instagram',
        label: 'Instagram',
        status: 'needs_setup',
        detail: 'Ikke koblet til.',
      },
      {
        id: 'agent',
        label: 'SOMI i ChatGPT / Claude',
        status: process.env.SOMI_EXTERNAL_AGENT_ENABLED === 'true' ? 'configured' : 'needs_setup',
        detail:
          process.env.SOMI_EXTERNAL_AGENT_ENABLED === 'true'
            ? 'Personlig tilkobling med samtykke og medarbeiderens rettigheter'
            : 'Klar i kode. Administrator må aktivere og teste tilkoblingen på serveren.',
      },
    ],
  }
}
