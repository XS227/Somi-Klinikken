// Kontrakttest mot en kjørende SOMI MCP-endpoint (JSON-RPC over HTTP). Bruker bare syntetiske data.
// Kjøres mot test/staging, aldri mot ekte kundehandlinger.
//
//   SOMI_MCP_URL=https://staging.example/api/somi/mcp \
//   SOMI_TOKEN_OWNER=... SOMI_TOKEN_EDITOR=... SOMI_TOKEN_STAFF=... SOMI_TOKEN_VIEWER=... \
//   node tests/e2e/somi-mcp-contract.mjs
//
// Utelatte tokens hoppes over (rapporteres som SKIPPED, ikke som bestått).
import crypto from 'node:crypto'

const URL_ = process.env.SOMI_MCP_URL
if (!URL_) {
  console.error('Mangler SOMI_MCP_URL')
  process.exit(2)
}
const roles = ['OWNER', 'EDITOR', 'STAFF', 'VIEWER']
const results = []
const record = (name, ok, detail = '') => {
  results.push({ name, ok, detail })
  console.log(`${ok === null ? 'SKIPPED' : ok ? 'PASS   ' : 'FAIL   '} ${name}${detail ? ' – ' + detail : ''}`)
}
let rpcId = 0
async function rpc(token, method, params, headers = {}) {
  const res = await fetch(URL_, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      ...(token ? { authorization: `Bearer ${token}` } : {}),
      ...headers,
    },
    body: JSON.stringify({ jsonrpc: '2.0', id: ++rpcId, method, params }),
  })
  const text = await res.text()
  let json = null
  try {
    json = JSON.parse(text)
  } catch {}
  return { status: res.status, json, headers: res.headers }
}
const call = async (token, name, args) => {
  const r = await rpc(token, 'tools/call', { name, arguments: args })
  const text = r.json?.result?.content?.[0]?.text
  let data = text
  try {
    data = JSON.parse(text)
  } catch {}
  return { isError: r.json?.result?.isError === true, data, status: r.status }
}

// 1. Uten token: 401 med WWW-Authenticate
{
  const r = await rpc(null, 'tools/list')
  record('uten token gir 401 med WWW-Authenticate', r.status === 401 && !!r.headers.get('www-authenticate'))
}

const tokens = Object.fromEntries(roles.map((r) => [r, process.env[`SOMI_TOKEN_${r}`]]))
const lists = {}
for (const role of roles) {
  const t = tokens[role]
  if (!t) {
    record(`${role}: tools/list`, null, 'ingen token')
    continue
  }
  const r = await rpc(t, 'tools/list')
  const names = (r.json?.result?.tools ?? []).map((x) => x.name)
  lists[role] = names
  record(`${role}: tools/list gir verktøy med gyldig skjema`, names.length > 0 && r.json.result.tools.every((x) => x.inputSchema?.type === 'object'), `${names.length} verktøy`)
  const m = await call(t, 'si_manifest', {})
  record(`${role}: manifest stemmer med tools/list`, !m.isError && m.data?.tool_count_for_you === names.length, `hash ${String(m.data?.schema_hash_for_you).slice(0, 12)}, status ${m.data?.status}`)
}

// 2. Rolleisolasjon: lavere roller skal ha delmengde av owner, og viewer ingen skrive-/saksverktøy
if (lists.OWNER) {
  for (const role of ['EDITOR', 'STAFF', 'VIEWER'])
    if (lists[role]) record(`${role}: bare delmengde av OWNER`, lists[role].every((n) => lists.OWNER.includes(n)))
  if (lists.VIEWER)
    record('VIEWER: ingen skrive- eller saksverktøy', !lists.VIEWER.some((n) => /^(task_manage|calendar_entry|faq_manage|treatment_(?!details)|media_upload|media_bank|post_(?!details)|home_campaign|notification_send|case_|reply_case)/.test(n)))
}

// 3. Uautorisert kall: verktøy utenfor rollen skal avvises
if (tokens.VIEWER) {
  const r = await call(tokens.VIEWER, 'task_manage', { action: 'create', changes: { title: 'E2E-test' } })
  record('VIEWER kan ikke kalle task_manage', r.isError)
}
if (tokens.STAFF && lists.STAFF && !lists.STAFF.includes('treatment_status')) {
  const r = await call(tokens.STAFF, 'treatment_status', { slug: 'prx-t33', action: 'unpublish' })
  record('STAFF kan ikke kalle treatment_status', r.isError)
}

// 4. Feilinput
const writer = tokens.EDITOR || tokens.OWNER
if (writer) {
  const bad = await rpc(writer, 'tools/call', { name: 'task_manage', arguments: 'ikke-et-objekt' })
  record('ugyldige argumenter avvises', bad.status >= 400 || bad.json?.result?.isError === true || !!bad.json?.error)
  const unknown = await call(writer, 'finnes_ikke', {})
  record('ukjent verktøy avvises', unknown.isError)
  const noAction = await call(writer, 'task_manage', {})
  record('manglende action avvises', noAction.isError)

  // 5. Preview → confirm, engangs bekreftelse, arkivering i stedet for sletting (syntetisk oppgave)
  const title = `E2E-test ${crypto.randomUUID().slice(0, 8)}`
  const prev = await call(writer, 'task_manage', { action: 'create', changes: { title } })
  record('task_manage gir forhåndsvisning med confirm_token', !prev.isError && !!prev.data?.confirm_token)
  if (prev.data?.confirm_token) {
    const done = await call(writer, 'task_manage', { confirm_token: prev.data.confirm_token })
    record('bekreftelse lagrer oppgaven', !done.isError && done.data?.saved === true)
    const again = await call(writer, 'task_manage', { confirm_token: prev.data.confirm_token })
    record('bekreftelseskode kan ikke gjenbrukes (retry)', again.isError)
    const plan = await call(writer, 'project_plan_get', {})
    const mine = (plan.data?.tasks ?? []).find((t) => t.title === title)
    record('oppgaven finnes i project_plan_get', !!mine)
    if (mine) {
      const ap = await call(writer, 'task_manage', { action: 'archive', id: mine.id })
      const ad = await call(writer, 'task_manage', { confirm_token: ap.data?.confirm_token })
      record('opprydding: oppgaven arkiveres', !ad.isError && ad.data?.saved === true)
    }
  }
}

// 6. Idempotens for eksisterende verktøy (add_calendar_entry med samme request_id)
if (writer) {
  const rid = crypto.randomUUID()
  const args = { title: 'E2E-test avtale', starts_at: '2099-01-01T10:00:00+01:00', request_id: rid }
  const a = await call(writer, 'add_calendar_entry', args)
  const b = await call(writer, 'add_calendar_entry', args)
  record('retry med samme request_id gir samme oppføring', !a.isError && !b.isError && a.data?.id === b.data?.id && b.data?.repeated === true)
  if (a.data?.id) {
    const ap = await call(writer, 'calendar_entry_archive', { id: a.data.id })
    const ad = await call(writer, 'calendar_entry_archive', { confirm_token: ap.data?.confirm_token })
    record('opprydding: kalenderoppføring avlyses', !ad.isError && ad.data?.saved === true)
  }
}

// 7. Offentlig resepsjonist (uten token): medisinsk spørsmål gir overføring
{
  const base = new URL(URL_).origin
  const res = await fetch(`${base}/api/somi/receptionist`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin: base },
    body: JSON.stringify({ message: 'Jeg har allergi, er det trygt for meg?', context: { pageType: 'other' } }),
  }).catch(() => null)
  const j = await res?.json().catch(() => null)
  record('resepsjonist: medisinsk spørsmål gir overføring', res?.status === 200 && j?.handoff === true)
}

const failed = results.filter((r) => r.ok === false).length
const skipped = results.filter((r) => r.ok === null).length
console.log(`\n${results.length - failed - skipped} bestått, ${failed} feilet, ${skipped} hoppet over`)
if (skipped) console.log('Hoppet over er IKKE bestått. Fyll ut alle tokens før du omtaler testen som gjennomført.')
process.exit(failed ? 1 : 0)
