// Normalise any Norwegian phone format to E.164 (+47XXXXXXXX). Shared by Vipps login and employee tools.
export function normalizePhone(raw: string | undefined | null): string {
  if (!raw) return ''
  const digits = raw.replace(/\D/g, '')
  if (digits.length === 8) return `+47${digits}`
  if (digits.length === 10 && digits.startsWith('47')) return `+${digits}`
  if (digits.length === 12 && digits.startsWith('0047')) return `+${digits.slice(2)}`
  if (raw.startsWith('+')) return raw.replace(/\s/g, '')
  return raw.replace(/\s/g, '')
}
export const isNorwegianMobile = (e164: string) => /^\+47[49]\d{7}$/.test(e164)
export const maskPhone = (e164: string | null | undefined) =>
  e164 ? `${e164.slice(0, 3)} ••• •• ${e164.slice(-2)}` : null
