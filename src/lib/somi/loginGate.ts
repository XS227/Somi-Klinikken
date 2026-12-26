import { normalizePhone } from './phone'

/**
 * Hvem slipper inn i panelet via Vipps: nummeret må stå på den private listen
 * SOMI_VIPPS_STAFF_PHONES (tom liste = ingen), og en eventuell konto må være aktiv.
 * Å registrere en medarbeider i panelet/SOMI gir altså ikke adgang alene.
 */
export function staffPhones(env: string | undefined = process.env.SOMI_VIPPS_STAFF_PHONES) {
  return (env || '')
    .split(',')
    .map((p) => normalizePhone(p.trim()))
    .filter((p) => /^\+[1-9]\d{7,14}$/.test(p))
}
type Candidate = { active?: boolean | null } | null | undefined
export function loginAllowed(opts: {
  phone: string
  existing: Candidate // funnet via Vipps-identitet
  preRegistered: Candidate // funnet via verifisert telefonnummer, uten Vipps-kobling
  listed?: string[]
}): boolean {
  const { phone, existing, preRegistered, listed = staffPhones() } = opts
  if (!phone || !listed.includes(phone)) return false
  return (existing ?? preRegistered)?.active !== false
}
