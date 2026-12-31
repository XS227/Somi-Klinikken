import { describe, expect, it } from 'vitest'
import { seoTitle } from '../../src/lib/seoTitle'

describe('seoTitle', () => {
  it('beholder hele klinikknavnet når det er plass', () => {
    expect(seoTitle('Hudpleie om vinteren')).toBe('Hudpleie om vinteren | SOMI Klinikken Sandnes')
  })
  it('forkorter bare endelsen på lange titler', () => {
    const t = 'Mat, hormoner og hud – hvordan henger PCOS og akne sammen?'
    expect(seoTitle(t)).toBe(`${t} | SOMI`)
    expect(seoTitle(t).length).toBeLessThanOrEqual(65)
  })
})
