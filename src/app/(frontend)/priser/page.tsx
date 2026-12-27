import { getPayload } from 'payload'
import config from '@payload-config'
import { readPrices, type PriceCategory } from '@/lib/somi/prices'
import PriserListe from './PriserListe'

// Prisene hentes på serveren ved hver visning, så de ligger i sidekoden og en endring i panelet vises med en gang.
export const dynamic = 'force-dynamic'

export default async function PriserPage() {
  let categories: PriceCategory[] | null = null
  try {
    categories = (await readPrices(await getPayload({ config }))).categories
  } catch {
    // Listen viser telefonnummeret i stedet
  }
  return <PriserListe categories={categories} />
}
