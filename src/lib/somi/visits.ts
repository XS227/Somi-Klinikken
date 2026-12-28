import type { Payload } from 'payload'
import type {} from '@payloadcms/db-mongodb'
import { clinicEvent } from '../felles/besok/visits.mjs'

type Counts = { _id: string; day: string; source: string; entry: string; previous: string; page: string; action: string; n: number; expires: Date }
const dayInOslo = (now: Date) => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Oslo' }).format(now)
const store = (payload: Payload) => {
  const db = payload.db.connection.db
  if (!db) throw new Error('Lokal statistikk er utilgjengelig')
  return db.collection<Counts>('somi_visit_totals')
}

export async function countVisit(payload: Payload, value: Record<string, unknown>, now = new Date()) {
  if (!clinicEvent(value) || value.source === 'test') return false
  const { source, entry, previous, page, action } = value as Record<string, string>
  const day = dayInOslo(now)
  const totals = store(payload)
  await totals.createIndex({ expires: 1 }, { expireAfterSeconds: 0 })
  const _id = [day, source, entry, previous, page, action].join('|')
  await totals.updateOne({ _id }, {
    $inc: { n: 1 },
    $setOnInsert: { day, source, entry, previous, page, action, expires: new Date(now.getTime() + 30 * 86400000) },
  }, { upsert: true })
  return true
}

const pages: Record<string,string> = { home:'Forside', booking:'Booking', contact:'Kontakt', price:'Priser', other:'Øvrige sider' }
const labels: Record<string,string> = {
  start:'Starter', view:'Visninger', visible10:'Synlig i 10 s', visible30:'Synlig i 30 s', video:'Video startet',
  booking_click:'Bookingklikk', contact_click:'Kontaktklikk', phone_click:'Telefonklikk', email_click:'E-postklikk',
}

export async function visitReport(payload: Payload, now = new Date()) {
  const day = dayInOslo(now)
  const totals = store(payload)
  const data = await totals.find({ day }).toArray()
  const bySource = new Map<string, Record<string,number>>()
  const paths = new Map<string,number>()
  for (const row of data) {
    if (!clinicEvent({source:row.source,campaign:'',entry:row.entry,previous:row.previous,page:row.page,action:row.action}) || row.source==='test') continue
    const key = row.source + ' · ' + pages[row.entry]
    const counts = bySource.get(key) || {}
    const label = labels[row.action]
    counts[label] = (counts[label] || 0) + row.n
    bySource.set(key, counts)
    if (row.action === 'view' && row.previous) {
      const flow = pages[row.previous] + ' → ' + pages[row.page]
      paths.set(flow,(paths.get(flow) || 0) + row.n)
    }
  }
  return { day, groups: [...bySource].map(([key, counts])=>({key, counts})), navigation:[...paths] }
}
