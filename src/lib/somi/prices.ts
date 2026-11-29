import fallback from '../../../public/data/treatments.json'
import type { Payload } from 'payload'

export type PriceCategory = {
  id: string
  title: string
  desc?: string
  items: {
    id: string
    name: string
    short?: string
    duration?: string
    price?: string
    tags?: string[]
  }[]
}

export async function readPrices(payload: Payload) {
  const doc = await payload.findGlobal({ slug: 'price-list', depth: 0 })
  // Et eksplisitt tomt katalogvalg skal også publiseres; null betyr ennå ikke migrert.
  if (!doc.initialized || !Array.isArray(doc.categories))
    return { categories: fallback.categories as PriceCategory[], updatedAt: doc.updatedAt || null }
  return {
    categories: doc.categories.map((c) => ({
      id: c.key,
      title: c.title,
      desc: c.desc || '',
      items: (c.items || []).map((i) => ({
        id: i.key,
        name: i.name,
        short: i.short || '',
        duration: i.duration || '',
        price: i.price || '',
      })),
    })),
    updatedAt: doc.updatedAt || null,
  }
}

export function validatePrices(raw: unknown): PriceCategory[] {
  if (!Array.isArray(raw) || raw.length > 80)
    throw new Error('categories må være en liste med maks 80 kategorier.')
  const text = (v: unknown, max: number, required = false) => {
    if ((v === undefined || v === null) && !required) return ''
    if (
      typeof v !== 'string' ||
      v.length > max ||
      (required && !v.trim()) ||
      /<\s*script|javascript:/i.test(v)
    )
      throw new Error('Ugyldig tekst i prislisten.')
    return v.trim()
  }
  const seen = new Set<string>()
  return raw.map((c) => {
    const id = text(c?.id, 100, true)
    if (!/^[a-z0-9-]+$/.test(id) || seen.has(id))
      throw new Error('Kategori-ID må være unik og bruke små bokstaver, tall og bindestrek.')
    seen.add(id)
    if (!Array.isArray(c.items) || c.items.length > 200)
      throw new Error('Hver kategori trenger en tjenesteliste (maks 200).')
    const ids = new Set<string>()
    return {
      id,
      title: text(c.title, 120, true),
      desc: text(c.desc, 1500),
      items: c.items.map((i: Record<string, unknown>) => {
        const key = text(i?.id, 100, true)
        if (!/^[a-z0-9-]+$/.test(key) || ids.has(key))
          throw new Error('Tjeneste-ID må være gyldig og unik i kategorien.')
        ids.add(key)
        return {
          id: key,
          name: text(i.name, 200, true),
          short: text(i.short, 1500),
          duration: text(i.duration, 100),
          price: text(i.price, 100),
        }
      }),
    }
  })
}

export const pricesToCms = (categories: PriceCategory[]) =>
  categories.map(({ id, items, ...c }) => ({
    ...c,
    key: id,
    items: items.map(({ id, ...i }) => ({ ...i, key: id })),
  }))
