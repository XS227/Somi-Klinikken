// Datalag for bestillingssiden. Behandlinger og priser kommer fra SOMI sin prisliste (/api/booking/catalog),
// ledige tider fra timesystemet via /api/booking/slots (Hano, når koblingen er på plass).
export async function catalog() {
  const r = await fetch('/api/booking/catalog', { cache: 'no-store' })
  if (!r.ok) throw new Error('catalog')
  const { categories } = await r.json()
  return categories
}
export async function available({ service, month }) {
  const r = await fetch('/api/booking/slots?service=' + encodeURIComponent(service) + '&month=' + month, { cache: 'no-store' })
  if (!r.ok) throw new Error('slots')
  const body = await r.json()
  return { connected: body.connected === true, slots: body.slots || [] }
}
export async function me() {
  // Innlogging og Min side er skjult mens SOMI Circle bygges ferdig.
  return { loggedIn: false }
}
