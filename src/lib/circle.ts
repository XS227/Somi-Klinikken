import { createHash, randomBytes } from 'node:crypto'
import { cookies } from 'next/headers'
import { getPayload } from 'payload'
import config from '@payload-config'
import type {} from '@payloadcms/db-mongodb'

export const customerCookie = '__Host-somi-customer'
export const sessionOptions = {
  httpOnly: true,
  secure: true,
  sameSite: 'lax',
  path: '/',
  maxAge: 3600,
} as const
const hash = (s: string) => createHash('sha256').update(s).digest('hex')

type Choices = { member: boolean; sms: boolean; email: string }
type Session = { _id: string; account: string; phone: string; expires: Date }
type Member = Choices & {
  _id: string
  phone: string
  updated: Date
  changes: { at: Date; member: boolean; sms: boolean; email: boolean; version: string }[]
}

// Separate from Payload users and clinical data. No public CRUD endpoints.
async function store() {
  const payload = await getPayload({ config })
  const db = payload.db.connection.db
  if (!db) throw new Error('Kundedatabasen er utilgjengelig')
  return {
    sessions: db.collection<Session>('circle_sessions'),
    members: db.collection<Member>('circle_members'),
  }
}

export async function createCustomerSession(sub: string, phone: string) {
  const { sessions } = await store()
  await sessions.createIndex({ expires: 1 }, { expireAfterSeconds: 0 })
  const token = randomBytes(32).toString('hex')
  const account = hash(JSON.stringify([process.env.VIPPS_ENV, process.env.VIPPS_CLIENT_ID, sub]))
  await sessions.insertOne({
    _id: hash(token),
    account,
    phone,
    expires: new Date(Date.now() + sessionOptions.maxAge * 1000),
  })
  return token
}

async function session() {
  const token = (await cookies()).get(customerCookie)?.value
  if (!token) return null
  const { sessions } = await store()
  return sessions.findOne({ _id: hash(token), expires: { $gt: new Date() } })
}

export async function preferences() {
  const current = await session()
  if (!current) return null
  const { members } = await store()
  const row = await members.findOne({ _id: current.account }, { projection: { changes: 0 } })
  return {
    formKey: hash('circle-save:' + current._id),
    member: !!row?.member,
    sms: !!row?.sms && row.phone === current.phone,
    phone: current.phone,
    email: row?.email || '',
  }
}

export function choices(form: FormData, phone: string): Choices | null {
  const member = form.get('member') === 'on'
  const sms = member && form.get('sms') === 'on'
  const wantsEmail = member && form.get('news') === 'on'
  const email = wantsEmail ? String(form.get('email') || '').trim() : ''
  if (wantsEmail && (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) || email.length > 254)) return null
  if (sms && !/^\+[1-9]\d{7,14}$/.test(phone)) return null
  return { member, sms, email }
}

export async function savePreferences(form: FormData) {
  const current = await session()
  if (!current || form.get('formKey') !== hash('circle-save:' + current._id)) return 'expired'
  const values = choices(form, current.phone)
  if (!values) return 'invalid'
  const { members } = await store()
  const now = new Date()
  const event = {
    at: now,
    version: 'circle-v1',
    member: values.member,
    sms: values.sms,
    email: !!values.email,
  }
  await members.updateOne(
    { _id: current.account },
    {
      $set: { ...values, phone: values.sms ? current.phone : '', updated: now },
      $push: { changes: event },
    },
    { upsert: true },
  )
  return 'saved'
}

export async function logoutCustomer() {
  const jar = await cookies()
  const token = jar.get(customerCookie)?.value
  if (token) await (await store()).sessions.deleteOne({ _id: hash(token) })
  jar.set(customerCookie, '', { ...sessionOptions, maxAge: 0 })
}
