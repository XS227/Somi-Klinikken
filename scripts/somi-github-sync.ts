import 'dotenv/config'
import { execFileSync } from 'child_process'
import { getPayload } from 'payload'
import config from '../src/payload.config'

// Kjøres av systemd-timeren somi-github-sync (som serverbrukeren med egen gh-innlogging).
// Panelet har aldri en GitHub-nøkkel: det lagrer bare ønsket, og dette skriptet oppretter oppgaven.
const REPO = process.env.SOMI_GITHUB_REPO || 'XS227/Somi-Klinikken'
const LABEL = 'somi-ønske'
const gh = (args: string[]) => execFileSync('gh', args, { encoding: 'utf8', timeout: 30000 }).trim()
const scrub = (s: string) =>
  s
    .replace(/[\w.+-]+@[\w-]+\.[\w.-]+/g, '[e-post fjernet]')
    .replace(/(?:\+47[\s-]?)?\d(?:[\s-]?\d){7,}/g, '[telefon fjernet]')

const payload = await getPayload({ config })
let labelReady = false
let exitCode = 0
try {
  const waiting = await payload.find({
    collection: 'somi-change-requests',
    where: { status: { equals: 'venter' } },
    limit: 20,
    overrideAccess: true,
    depth: 0,
  })
  for (const r of waiting.docs) {
    try {
      if (!labelReady) {
        gh([
          'label',
          'create',
          LABEL,
          '-R',
          REPO,
          '--color',
          'a8425f',
          '--description',
          'Ønske fra SOMI Klinikken via SOMI-panelet',
          '--force',
        ])
        labelReady = true
      }
      const body = [
        '**SETAEI-godkjenning: VENTER. Ikke utfør SEO, utvikling eller integrasjonsendringer uten eksplisitt godkjenning fra SETAEI/Khabat.**',
        scrub(String(r.description || '')),
        '',
        r.page ? `**Gjelder:** ${scrub(String(r.page))}` : '',
        `**Meldt av:** ${r.requestedByName || 'SOMI-panelet'} (${new Date(String(r.createdAt)).toLocaleString('nb-NO', { timeZone: 'Europe/Oslo' })})`,
        '',
        '_Opprettet automatisk fra SOMI-panelet. Lukk oppgaven når den er ferdig, så ser klinikken det i panelet._',
      ]
        .filter((l) => l !== '')
        .join('\n')
      const out = gh([
        'issue',
        'create',
        '-R',
        REPO,
        '--title',
        `[SOMI-ønske] ${scrub(String(r.title))}`,
        '--body',
        body,
        '--label',
        LABEL,
      ])
      const m = out.match(/https:\/\/github\.com\/[\w.-]+\/[\w.-]+\/issues\/(\d+)/)
      if (!m) throw new Error('Ukjent svar fra gh')
      await payload.update({
        collection: 'somi-change-requests',
        id: r.id,
        overrideAccess: true,
        data: {
          status: 'sendt',
          githubNumber: Number(m[1]),
          githubUrl: m[0],
          syncError: null,
        } as never,
      })
      console.log('opprettet', m[0])
    } catch (e) {
      await payload.update({
        collection: 'somi-change-requests',
        id: r.id,
        overrideAccess: true,
        data: { syncError: String((e as Error).message).slice(0, 300) } as never,
      })
      console.error('feil', r.id, (e as Error).message)
    }
  }
  const sent = await payload.find({
    collection: 'somi-change-requests',
    where: { status: { equals: 'sendt' } },
    limit: 50,
    overrideAccess: true,
    depth: 0,
  })
  for (const r of sent.docs) {
    if (!r.githubNumber) continue
    try {
      const state = JSON.parse(
        gh(['issue', 'view', String(r.githubNumber), '-R', REPO, '--json', 'state']),
      ).state
      if (state === 'CLOSED' && r.approval === 'approved')
        await payload.update({
          collection: 'somi-change-requests',
          id: r.id,
          overrideAccess: true,
          data: { status: 'ferdig' } as never,
        })
    } catch (e) {
      console.error('status', r.githubNumber, (e as Error).message)
    }
  }
} catch (e) {
  exitCode = 1
  console.error('SOMI-synk kunne ikke fullføres:', e instanceof Error ? e.name : 'Ukjent feil')
} finally {
  await payload.destroy()
  process.exit(exitCode)
}
