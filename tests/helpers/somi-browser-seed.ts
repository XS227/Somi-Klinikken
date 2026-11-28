import 'dotenv/config'
import { getPayload } from 'payload'
import config from '@/payload.config'

if (process.env.SOMI_DATABASE_TESTS !== 'true') throw new Error('Kun for isolert testdatabase.')
const payload = await getPayload({ config })
try {
  for (const role of ['owner', 'editor', 'staff'] as const) {
    const email = `somi-browser-${role}@example.test`
    const found = await payload.find({
      collection: 'users',
      where: { email: { equals: email } },
      limit: 1,
    })
    if (!found.docs.length)
      await payload.create({
        collection: 'users',
        data: {
          email,
          password: 'SomiBrowserTestOnly-2026',
          name: `Test ${role}`,
          role,
          active: true,
          customerAccess: false,
        },
      })
  }
  await payload.create({
    collection: 'somi-faq',
    data: {
      question: 'Hvordan bestiller jeg time?',
      answer: 'Bruk klinikkens eksisterende bookingside.',
      status: 'approved',
      category: 'booking',
    },
  })
  await payload.create({
    collection: 'somi-tasks',
    data: { title: 'Gå gjennom nytt behandlingsinnhold', module: 'content', status: 'planned' },
  })
} finally {
  await payload.destroy()
}
