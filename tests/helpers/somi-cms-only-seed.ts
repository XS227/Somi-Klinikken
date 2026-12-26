import 'dotenv/config'
import { getPayload } from 'payload'
import config from '@/payload.config'

if (process.env.SOMI_DATABASE_TESTS !== 'true') throw new Error('Kun for isolert testdatabase.')
const payload = await getPayload({ config })
try {
  const mk = (slug: string, status: string, title: string) =>
    payload.create({
      collection: 'behandlinger',
      data: {
        slug,
        title,
        status,
        heroDesc: 'Ingress for test.',
        hvaSer: 'Hva det er.',
        hvemPasser: 'Alle.',
      } as never,
    })
  await mk('test-cms-publisert', 'published', 'Test CMS publisert')
  await mk('test-cms-utkast', 'draft', 'Test CMS utkast')
  await mk('test-cms-arkivert', 'archived', 'Test CMS arkivert')
  console.log('seeded')
} finally {
  await payload.destroy()
}
