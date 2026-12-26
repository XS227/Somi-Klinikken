import React from 'react'
import { getPayload } from 'payload'
import config from '@payload-config'
import { readPrices, type PriceCategory } from '@/lib/somi/prices'

const sections = {
  'permanent-makeup': {
    id: 'microblading',
    heading: 'Microblading i Sandnes',
    intro: 'Med microblading tegner vi fine hårstrå i brynene. Powder brows gir mer skygge, som når du fyller inn brynene med pudder. På konsultasjonen i Langgata 31 ser vi på formen og fargen du ønsker, og hvilken teknikk som passer til brynene dine.',
    choices: [
      ['microblading', 'ny-microblading'],
      ['microblading', 'ny-microblading-shading'],
      ['konsultasjon', 'microblading-powderbrows-konsultasjon'],
    ],
  },
  'harfjerning-voks-elektrolyse': {
    id: 'brasiliansk-voksing',
    heading: 'Brasiliansk voksing i Sandnes',
    intro: 'Ved brasiliansk voksing fjerner vi hår i intimområdet med voks. Før vi starter, avtaler vi hvilke områder du ønsker behandlet. Velg «Brasiliansk» under voksing i timebestillingen. Hvis du også ønsker armhuler eller legger, velger du en kombinasjon slik at vi setter av riktig tid.',
    choices: [
      ['harfjerning-voksing', 'brasiliansk'],
      ['harfjerning-voksing', 'brasiliansk-pluss-armhuler'],
      ['harfjerning-voksing', 'brasiliansk-pluss-armhuler-pluss-legger'],
    ],
  },
} as const

export function localPriceRows(slug: keyof typeof sections, categories: PriceCategory[]) {
  return sections[slug].choices.flatMap(([category, item]) => {
    const row = categories.find(c => c.id === category)?.items.find(i => i.id === item)
    return row?.price ? [row] : []
  })
}

export async function LocalTreatmentInfo({ slug }: { slug: string }) {
  if (slug !== 'permanent-makeup' && slug !== 'harfjerning-voks-elektrolyse') return null
  const info = sections[slug]
  let rows: ReturnType<typeof localPriceRows> = []
  try {
    const { categories } = await readPrices(await getPayload({ config }))
    rows = localPriceRows(slug, categories)
  } catch {
    // Keep navigation to the full price list available if the CMS is temporarily offline.
  }

  return (
    <section id={info.id} aria-labelledby={info.id + '-heading'} style={{ scrollMarginTop: 98, marginBottom: 48 }}>
      <h2 className="h2" id={info.id + '-heading'}>{info.heading}</h2>
      <p style={{ fontSize: 17, marginTop: 16 }}>{info.intro}</p>
      {rows.length > 0 && (
        <dl style={{ margin: '24px 0', borderTop: '1px solid #dedbd8' }}>
          {rows.map(row => (
            <div key={row.id} style={{ display: 'flex', gap: 12, alignItems: 'baseline', justifyContent: 'space-between', borderBottom: '1px solid #dedbd8', paddingBlock: 15 }}>
              <dt style={{ minWidth: 0, overflowWrap: 'anywhere' }}>{row.name}
                {row.duration && <span style={{ display: 'block', fontSize: 14, marginTop: 4, color: '#625b57' }}>{row.duration}</span>}
              </dt>
              <dd style={{ margin: 0, fontWeight: 600, whiteSpace: 'nowrap' }}>{row.price}</dd>
            </div>
          ))}
        </dl>
      )}
      <div className="cta-row" style={{ marginTop: 20 }}>
        <a href="/booking" className="btn btn--booking">Bestill time</a>
        <a href="/priser" style={{ textDecoration: 'underline' }}>Hele prislisten</a>
      </div>
    </section>
  )
}
