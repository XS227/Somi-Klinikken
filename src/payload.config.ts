import { PriceList } from './globals/PriceList'
import { mongooseAdapter } from '@payloadcms/db-mongodb'
import { lexicalEditor } from '@payloadcms/richtext-lexical'
import path from 'path'
import { buildConfig, type CollectionConfig } from 'payload'
import { nb } from '@payloadcms/translations/languages/nb'
import { fileURLToPath } from 'url'
import sharp from 'sharp'

import { Users } from './collections/Users'
import { Media } from './collections/Media'
import { Pages } from './collections/Pages'
import { Posts } from './collections/Posts'
import { Behandlinger } from './collections/Behandlinger'
import { NewsletterSubscribers } from './collections/NewsletterSubscribers'
import { NewsletterCampaigns } from './collections/NewsletterCampaigns'
import { NewsletterDeliveries } from './collections/NewsletterDeliveries'
import { Header } from './globals/Header'
import { Footer } from './globals/Footer'
import { SiteSettings } from './globals/SiteSettings'
import { Homepage } from './globals/Homepage'
import { somiCollections } from './collections/Somi'
import { SomiIntegrations } from './globals/SomiIntegrations'
import { allowed } from './lib/somi/access'
import { auditChange, auditDelete } from './lib/somi/audit'
import { SomiOAuth } from './collections/SomiOAuth'
import {
  SomiChangeRequests,
  SomiContentChanges,
  SomiPendingActions,
} from './collections/SomiContent'

const filename = fileURLToPath(import.meta.url)
const dirname = path.dirname(filename)

export default buildConfig({
  serverURL: process.env.PAYLOAD_URL || 'https://somiklinikken.no',
  admin: {
    user: Users.slug,
    theme: 'light',
    dateFormat: "d. MMM yyyy 'kl.' HH:mm",
    avatar: 'default',
    importMap: {
      baseDir: path.resolve(dirname),
    },
    components: {
      graphics: {
        Icon: '@/components/somi/PanelIdentity#PanelIcon',
        Logo: '@/components/somi/PanelIdentity#PanelLogo',
      },
      beforeLogin: ['@/components/VippsLoginButton#VippsLoginButton'],
      Nav: '@/components/somi/PanelNav#PanelNav',
      views: {
        somiHelp: {
          Component: '@/components/somi/SomiHelp#SomiHelp',
          path: '/somi-help',
        },
        dashboard: { Component: '@/components/somi/PanelDashboard#PanelDashboard' },
        somiSeo: {
          Component: '@/components/somi/SeoView#SeoView',
          path: '/seo',
        },
        somiConnect: {
          Component: '@/components/somi/AgentConsent#AgentConsent',
          path: '/somi-connect',
        },
      },
    },
    meta: {
      titleSuffix: '· SOMI-panelet',
      icons: { icon: '/img/brand/somi-klinikken-logo-horizontal.png' },
    },
  },
  collections: (
    [
      Users,
      ...[Media, Pages, Posts, Behandlinger].map((collection) => ({
        ...collection,
        access: {
          ...collection.access,
          create: allowed('content'),
          update: allowed('content'),
          delete: allowed('content'),
        },
        hooks: {
          ...collection.hooks,
          afterChange: [...(collection.hooks?.afterChange || []), auditChange],
          afterDelete: [...(collection.hooks?.afterDelete || []), auditDelete],
        },
      })),
      ...[NewsletterSubscribers, NewsletterCampaigns, NewsletterDeliveries].map((collection) => ({
        ...collection,
        access: {
          read: allowed('marketing'),
          create: allowed('marketing'),
          update: allowed('marketing'),
          delete: allowed('marketing'),
        },
      })),
      ...somiCollections,
      SomiOAuth,
      SomiContentChanges,
      SomiPendingActions,
      SomiChangeRequests,
    ] as CollectionConfig[]
  ).map((c) => ({ ...c, admin: { ...c.admin, hideAPIURL: true } })),
  globals: [
    ...[Header, Footer, SiteSettings, Homepage].map((global) => ({
      ...global,
      access: {
        ...global.access,
        update: allowed(global.slug === 'site-settings' ? 'settings' : 'content'),
      },
    })),
    SomiIntegrations,
    PriceList,
  ],
  i18n: {
    supportedLanguages: { nb },
    fallbackLanguage: 'nb',
  },
  editor: lexicalEditor(),
  secret: process.env.PAYLOAD_SECRET || '',
  typescript: {
    outputFile: path.resolve(dirname, 'payload-types.ts'),
  },
  db: mongooseAdapter({
    url: process.env.DATABASE_URL || '',
    ensureIndexes: true,
  }),
  sharp,
  plugins: [],
})
