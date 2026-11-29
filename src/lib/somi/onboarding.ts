import crypto from 'node:crypto'
import type { Payload } from 'payload'
import type { MongooseAdapter } from '@payloadcms/db-mongodb'
import type { User } from '@/payload-types'
import { can } from './access'
import { PanelError } from './errors'

export function welcomeMessage(user: Pick<User, 'name'>) {
  const name = user.name?.trim().split(/\s+/)[0] || 'deg'
  return `Hei ${name}, så hyggelig at du fikk koblet til SOMI! 😊 Khabat hilser også.\n\nJeg kan hjelpe deg med priser, tjenester, kategorier, tekster, blogg og bilder – og holde oversikt i den felles arbeidslisten og kalenderen som du og Khabat bruker i SOMI-panelet.\n\nVi starter med avgrensede tilganger, og Khabat kan utvide ansvaret mitt etter hvert. SEO-innstillinger, utvikling og integrasjoner går via SETAEI for godkjenning. Endringer i innholdet viser jeg deg før du sier ja til lagring.\n\nHva vil du begynne med?`
}

const users = (payload: Payload) => (payload.db as unknown as MongooseAdapter).collections.users

/** Kun etter en vellykket kodeutveksling. En token-refresh er ingen ny tilkobling. */
export async function recordAgentConnection(
  payload: Payload,
  user: User,
  client: 'ChatGPT' | 'Claude',
) {
  const now = new Date()
  await users(payload).findOneAndUpdate({ _id: user.id }, [
    {
      $set: {
        somiConnection: {
          $mergeObjects: [
            { $ifNull: ['$somiConnection', {}] },
            {
              firstConnectedAt: { $ifNull: ['$somiConnection.firstConnectedAt', now] },
              lastConnectedAt: now,
              client,
              welcomeId: { $ifNull: ['$somiConnection.welcomeId', crypto.randomUUID()] },
            },
          ],
        },
      },
    },
  ])
}

export function onboardingFor(user: User) {
  const c = user.somiConnection
  if (
    !can(user, 'panel') ||
    user.role === 'owner' ||
    !c?.firstConnectedAt ||
    !c.welcomeId ||
    c.welcomeShownAt
  )
    return null
  return {
    showWelcome: true,
    welcomeId: c.welcomeId,
    message: welcomeMessage(user),
    next: 'Vis velkomsten til medarbeideren først. Deretter kall acknowledge_welcome med welcome_id. Det markerer bare velkomsten som vist og oppretter ingen avtaler eller nye tilganger.',
  }
}

export async function acknowledgeWelcome(payload: Payload, user: User, welcomeId: unknown) {
  if (!can(user, 'panel')) throw new PanelError('Ingen aktiv medarbeidertilgang.', 403)
  if (typeof welcomeId !== 'string' || !/^[a-f\d-]{36}$/i.test(welcomeId))
    throw new PanelError('Ugyldig velkomst-ID.')
  const record = await users(payload)
    .findOneAndUpdate(
      {
        _id: user.id,
        'somiConnection.welcomeId': welcomeId,
        'somiConnection.welcomeShownAt': null,
      },
      { $set: { 'somiConnection.welcomeShownAt': new Date() } },
      { new: true },
    )
    .lean()
  if (record) return { acknowledged: true }
  const current = await users(payload)
    .findOne({ _id: user.id, 'somiConnection.welcomeId': welcomeId })
    .select('somiConnection')
    .lean()
  if (current) return { acknowledged: true, repeated: true }
  throw new PanelError('Velkomsten tilhører ikke den innloggede medarbeideren.', 403)
}
