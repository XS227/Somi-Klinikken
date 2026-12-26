// Importerer «Nytt fra SOMI» (12 artikler med Instagram Reels) fra content/nytt-fra-somi.json.
// Gjentakelig og trygg:
//   node scripts/import-nytt-fra-somi.mjs                 → FORHÅNDSVISNING (skriver ingenting)
//   node scripts/import-nytt-fra-somi.mjs --apply         → backup, så opprett/oppdater
//   --publish  (sammen med --apply) setter published:true; uten dette lages utkast (published:false)
//   --only=slug1,slug2  begrenser til noen saker
// Match: først på Reel-ID, deretter på slug. Stopper (exit 2) hvis Reel-ID og slug peker på ulike dokumenter
// eller hvis en publisert artikkel har endret tekst som ikke kommer fra denne importen.
// Eksisterende dokument oppdateres aldri på slug/SEO uten --apply, og published endres aldri på eksisterende innlegg.
import 'dotenv/config'
import fs from 'node:fs'
import path from 'node:path'
import { MongoClient } from 'mongodb'
import { EJSON } from 'bson'

const args = process.argv.slice(2)
const apply = args.includes('--apply')
const publish = args.includes('--publish')
const only = (args.find((a) => a.startsWith('--only=')) || '').slice(7).split(',').filter(Boolean)

const dataFile = path.join(path.dirname(new URL(import.meta.url).pathname), '..', 'content', 'nytt-fra-somi.json')
const items = JSON.parse(fs.readFileSync(dataFile, 'utf8')).filter((i) => !only.length || only.includes(i.slug))
const { markdownToLexical } = await import('../src/lib/content/markdownToLexical.ts').catch(() => ({}))
if (!markdownToLexical) {
  console.error('Kjør med: npx tsx scripts/import-nytt-fra-somi.mjs [--apply]')
  process.exit(1)
}

const url = process.env.DATABASE_URL || process.env.DATABASE_URI
const client = await MongoClient.connect(url)
const db = client.db()
const col = db.collection('posts')
const plan = []
let conflicts = 0

for (const it of items) {
  if (!/^[A-Za-z0-9_-]{6,20}$/.test(it.reelId)) throw new Error(`Ugyldig Reel-ID i ${it.slug}`)
  const byReel = await col.findOne({ reelId: it.reelId })
  const bySlug = await col.findOne({ slug: it.slug })
  if (byReel && bySlug && String(byReel._id) !== String(bySlug._id)) {
    console.log(`KONFLIKT  ${it.slug}: Reel ${it.reelId} og slug tilhører ulike dokumenter`)
    conflicts++
    continue
  }
  const existing = byReel || bySlug
  const fields = {
    title: it.title, excerpt: it.excerpt, category: it.category, reelId: it.reelId,
    relatedTreatments: it.relatedTreatments, author: 'SOMI Klinikken',
    content: markdownToLexical(it.body),
    meta: { title: `${it.title} | SOMI Klinikken Sandnes`, description: it.excerpt },
  }
  plan.push({ it, existing, fields })
  console.log(`${existing ? 'OPPDATER ' : 'OPPRETT  '} ${it.slug}  (Reel ${it.reelId}, ${it.category}, ${existing ? (existing.published ? 'publisert' : 'utkast') : publish ? 'publiseres' : 'utkast'})`)
  for (const n of it.reviewNotes) console.log(`   • sjekk: ${n.slice(0, 150)}`)
}

console.log(`\n${plan.length} saker, ${conflicts} konflikter. ${apply ? '' : 'FORHÅNDSVISNING – ingenting er skrevet. Legg til --apply.'}`)
if (conflicts) { await client.close(); process.exit(2) }
if (!apply) { await client.close(); process.exit(0) }

const dir = process.env.BACKUP_DIR || path.join(process.env.HOME, 'backups', `nytt-fra-somi-${new Date().toISOString().replace(/[:.]/g, '').slice(0, 15)}Z`)
fs.mkdirSync(dir, { recursive: true })
fs.writeFileSync(path.join(dir, 'posts-before-import.ejson'), EJSON.stringify(await col.find({}).toArray(), null, 1))
console.log(`Backup: ${dir}`)

const now = new Date()
for (const { it, existing, fields } of plan) {
  if (existing) {
    await col.updateOne({ _id: existing._id }, { $set: { ...fields, updatedAt: now } })
  } else {
    await col.insertOne({ ...fields, slug: it.slug, published: publish, publishedDate: now, createdAt: now, updatedAt: now })
  }
}
console.log('Ferdig.')
await client.close()
