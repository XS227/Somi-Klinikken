import 'dotenv/config'
import { getPayload } from 'payload'
import config from '../src/payload.config'

// Server-side recovery command. Promotes only an existing identity; never creates a password.
const email = process.argv[2]?.trim().toLowerCase()
if (!email || !email.includes('@'))
  throw new Error('Bruk: npm run somi:grant-owner -- eksisterende@epost.no')
const payload = await getPayload({ config })
try {
  const found = await payload.find({
    collection: 'users',
    where: { email: { equals: email } },
    limit: 2,
    overrideAccess: true,
  })
  if (found.docs.length !== 1)
    throw new Error('Fant ikke én eksakt eksisterende bruker. Ingen endring utført.')
  const user = found.docs[0]
  await payload.update({
    collection: 'users',
    id: user.id,
    overrideAccess: true,
    data: { role: 'owner', active: true, customerAccess: true },
  })
  await payload.create({
    collection: 'somi-audit',
    overrideAccess: true,
    data: {
      actor: 'server:grant-owner',
      action: 'grant-owner',
      resource: 'users',
      resourceId: user.id,
    },
  })
  console.log(`Administrator aktivert for bruker-ID ${user.id}. Logg inn på nytt i SOMI-panelet.`)
} finally {
  await payload.destroy()
}
