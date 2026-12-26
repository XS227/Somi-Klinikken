import type { PriceCategory } from '@/lib/somi/prices'

export type BookableService = { id: string; name: string; minutes: number; price: string }
export type BookableCategory = { id: string; title: string; services: BookableService[] }

/** "1 t 45 min" → 105, "30 min" → 30, "3 t" → 180. Ukjent → 0. */
export function parseMinutes(duration: string | undefined): number {
  if (!duration) return 0
  const h = /(\d+)\s*t/.exec(duration)
  const m = /(\d+)\s*min/.exec(duration)
  return (h ? Number(h[1]) * 60 : 0) + (m ? Number(m[1]) : 0)
}

// Oppfølgingstimer som er inkludert i en annen behandling bestilles ikke selvstendig.
const INCLUDED = /\b(inkl\.?|inkludert)\b/i

export function buildCatalog(categories: PriceCategory[]): BookableCategory[] {
  return categories
    .map((c) => ({
      id: c.id,
      title: c.title,
      services: c.items
        .filter((i) => i.name && !INCLUDED.test(i.name))
        .map((i) => ({
          id: `${c.id}/${i.id}`,
          name: i.name,
          minutes: parseMinutes(i.duration),
          price: i.price || '',
        })),
    }))
    .filter((c) => c.services.length > 0)
}
