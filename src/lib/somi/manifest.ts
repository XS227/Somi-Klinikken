// Versjonsmanifest for SI Core-kontrakten. Skal beskrive hva som faktisk kjører og faktisk er
// verifisert, ikke hva som er planlagt. «v1.9» annonseres først når VERIFICATION er fylt ut.
import crypto from 'crypto'
import { agentTools, toolsFor } from './agent'
import type { StaffContext } from './server'

export const CORE_VERSION = '1.9'
export const ADAPTER = 'somi'
export const ADAPTER_VERSION = '1.1.0'

/**
 * Fylles ut med dato, commit og klient når testen faktisk er gjennomført (se docs/SOMI-E2E-CHECKLIST.md).
 * null = ikke kjørt.
 */
export const VERIFICATION: Record<
  'e2e_chatgpt' | 'e2e_claude' | 'mongodb_integration' | 'browser_widget',
  { date: string; commit: string; result: 'pass' } | null
> = {
  e2e_chatgpt: null,
  e2e_claude: null,
  // Kjørt 26.12.2026 på sammenslått kode: databasetester mot isolert MongoDB-replica set og produksjonsbygg.
  mongodb_integration: { date: '2026-12-26', commit: '24d60a9', result: 'pass' },
  // Automatisert Chromium-test (13 sjekker) med resepsjonisten slått på lokalt. Ikke ekte Z Fold eller skjermleser.
  browser_widget: { date: '2026-12-26', commit: '24d60a9', result: 'pass' },
}

type ToolLike = { name: string; description?: string; inputSchema?: unknown }

export function hashTools(tools: ToolLike[]): string {
  const canon = [...tools]
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((t) => ({
      name: t.name,
      description: t.description ?? '',
      inputSchema: t.inputSchema ?? null,
    }))
  return crypto.createHash('sha256').update(JSON.stringify(canon)).digest('hex')
}

export function buildManifest(
  user: StaffContext['user'],
  env: Record<string, string | undefined> = process.env,
) {
  const visible = toolsFor(user)
  const missing = Object.entries(VERIFICATION)
    .filter(([, v]) => v === null)
    .map(([k]) => k)
  return {
    core_version: CORE_VERSION,
    adapter: ADAPTER,
    adapter_version: ADAPTER_VERSION,
    commit: env.SOMI_COMMIT || env.GIT_COMMIT || 'unknown',
    status: missing.length ? 'unverified' : 'verified',
    verification: VERIFICATION,
    not_yet_verified: missing,
    tool_count_server: agentTools.length,
    tool_count_for_you: visible.length,
    schema_hash_server: hashTools(agentTools),
    schema_hash_for_you: hashTools(visible),
    capabilities: [...new Set(agentTools.map((t) => t.capability))].sort(),
    tools_for_you: visible.map((t) => t.name).sort(),
    note: missing.length
      ? 'SI Core v1.9 er ikke verifisert. Ikke omtal SOMI som v1.9-godkjent før not_yet_verified er tom.'
      : 'Verifisert.',
  }
}
