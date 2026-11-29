import { describe, expect, it } from 'vitest'
import { refreshSeoActions } from '../../src/lib/somi/seo'

describe('SEO recommendations', () => {
  const actions = [
    { title: 'Prioriter hudpleie i Sandnes', why: '136 visninger', type: 'SEO', status: 'Anbefalt' },
    { title: 'Styrk siden om permanent makeup', why: '60 ganger', type: 'SEO', status: 'Anbefalt' },
    { title: 'Google Maps', why: 'Avventer tilgang', type: 'Lokal SEO', status: 'Avventer' },
  ]
  it('uses the current focus rows and distinguishes zero from missing data', () => {
    const result = refreshSeoActions({ actions, focus: [
      { order: 1, name: 'Hudpleie', query: 'hudpleie sandnes', page: '/', position: 17.89, clicks: 0, impressions: 98, dataState: 'available' },
      { order: 2, name: 'PMU', query: 'permanent sminke', page: '/', position: null, clicks: null, impressions: 147, dataState: 'partial' },
    ] })
    expect(result[0].why).toContain('98 visninger, 0 klikk, snittposisjon 17,89')
    expect(result[1].why).toContain('147 visninger, klikk: mangler data')
    expect(result[2]).toEqual(actions[2])
    expect(refreshSeoActions({ actions, focus: [] })[0].why).toContain('visninger: mangler data')
  })
})
