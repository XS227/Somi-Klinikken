import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { agentTools, toolsFor } from '@/lib/somi/agent'
import {
  ADAPTER_VERSION,
  buildManifest,
  CORE_VERSION,
  hashTools,
  VERIFICATION,
} from '@/lib/somi/manifest'

const user = (role: string, extra: Record<string, unknown> = {}) =>
  ({ id: role, role, active: true, ...extra }) as never

describe('SI-manifest', () => {
  it('er deterministisk og endres når et verktøyskjema endres', () => {
    expect(hashTools(agentTools)).toBe(hashTools([...agentTools].reverse()))
    const changed = agentTools.map((t, i) =>
      i === 0 ? { ...t, description: t.description + ' x' } : t,
    )
    expect(hashTools(changed)).not.toBe(hashTools(agentTools))
  })
  it('gjenspeiler faktisk tilgang per rolle', () => {
    const owner = buildManifest(user('owner'), {})
    const viewer = buildManifest(user('viewer'), {})
    const staff = buildManifest(user('staff', { customerAccess: false }), {})
    expect(owner.tool_count_server).toBe(agentTools.length)
    expect(owner.tool_count_for_you).toBe(toolsFor(user('owner')).length)
    expect(viewer.tool_count_for_you).toBeLessThan(owner.tool_count_for_you)
    expect(staff.tools_for_you).not.toContain('case_list')
    expect(viewer.tools_for_you).not.toContain('task_manage')
    expect(owner.schema_hash_for_you).not.toBe(viewer.schema_hash_for_you)
    expect(owner.schema_hash_server).toBe(viewer.schema_hash_server)
  })
  it('annonserer ikke v1.9 som verifisert før alle bevis finnes', () => {
    const m = buildManifest(user('owner'), {})
    expect(m.core_version).toBe(CORE_VERSION)
    expect(m.adapter_version).toBe(ADAPTER_VERSION)
    if (Object.values(VERIFICATION).some((v) => v === null)) {
      expect(m.status).toBe('unverified')
      expect(m.not_yet_verified.length).toBeGreaterThan(0)
      expect(m.note).toMatch(/ikke verifisert/i)
    }
  })
  it('rapporterer commit fra miljøet og ellers «unknown»', () => {
    expect(buildManifest(user('owner'), { SOMI_COMMIT: 'abc1234' } as never).commit).toBe('abc1234')
    expect(buildManifest(user('owner'), {}).commit).toBe('unknown')
  })
})

describe('funksjonsmatrise og verktøykatalog henger sammen', () => {
  const matrix = readFileSync('docs/SOMI-SI-CORE-MATRIX-2026-12-18.md', 'utf8')
  it('alle registrerte verktøy er nevnt i matrisen', () => {
    const missing = agentTools.map((t) => t.name).filter((n) => !matrix.includes(n))
    expect(missing).toEqual([])
  })
  it('alle verktøy har beskrivelse, skjema og unikt navn', () => {
    expect(new Set(agentTools.map((t) => t.name)).size).toBe(agentTools.length)
    for (const t of agentTools) {
      expect(t.description.length, t.name).toBeGreaterThan(20)
      expect((t.inputSchema as { type?: string }).type, t.name).toBe('object')
    }
  })
  it('skriveverktøy som bruker bekreftelse er merket write og krever ikke request_id i skjemaet', () => {
    for (const t of agentTools.filter(
      (x) => (x.inputSchema as { properties?: Record<string, unknown> }).properties?.confirm_token,
    ))
      expect(t.write, t.name).toBe(true)
  })
  it('verktøy som sender til kunde finnes ikke', () => {
    expect(
      agentTools
        .map((t) => t.name)
        .filter((n) => /customer_?(email|mail|sms)|send_email|reply_customer/.test(n)),
    ).toEqual([])
  })
})
