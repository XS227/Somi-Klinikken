import { normalizePhone } from './phone'

/**
 * Hvem slipper inn via Vipps. Tidligere en hardkodet telefonliste; nå:
 *  1. en registrert, aktiv medarbeider (kjent Vipps-identitet, eller opprettet i panelet/SOMI
 *     med dette verifiserte nummeret og ennå uten Vipps-kobling), eller
 *  2. et nødnummer (SOMI_BOOTSTRAP_PHONES, ellers de to opprinnelige) slik at ingen låses ute og
 *     første administrator kan komme inn i en tom database.
 * Ukjente numre avvises uten å lage noen konto. Deaktiverte kontoer avvises før token utstedes.
 */
const DEFAULT_BOOTSTRAP = ['+4741227175', '+4745219525']
export function bootstrapPhones(env: string | undefined = process.env.SOMI_BOOTSTRAP_PHONES) {
  const list = env
    ? env
        .split(',')
        .map((p) => normalizePhone(p.trim()))
        .filter(Boolean)
    : DEFAULT_BOOTSTRAP
  return list
}
type Candidate = { active?: boolean | null } | null | undefined
export function loginAllowed(opts: {
  phone: string
  existing: Candidate // funnet via Vipps-identitet
  preRegistered: Candidate // funnet via verifisert telefonnummer, uten Vipps-kobling
  bootstrap?: string[]
}): boolean {
  const { phone, existing, preRegistered, bootstrap = bootstrapPhones() } = opts
  if (existing) return existing.active !== false
  if (preRegistered) return preRegistered.active !== false
  return Boolean(phone) && bootstrap.includes(phone)
}
