import { describe, expect, it } from 'vitest'
import { toCmsData, toEditable, validateChanges } from '@/lib/somi/treatments'
import { behandlingerData } from '@/lib/content/behandlinger'

describe('SOMI innholdsendringer', () => {
  it('godtar tekst- og listefelter og trimmer', () => {
    const c = validateChanges({ heroDesc: '  Ny ingress  ', fordeler: ['A', ' B '], faq: [{ q: 'Q?', a: 'A.' }] })
    expect(c).toEqual({ heroDesc: 'Ny ingress', fordeler: ['A', 'B'], faq: [{ q: 'Q?', a: 'A.' }] })
  })
  it('avviser ukjente felt, tomme verdier, kode og for lang tekst', () => {
    expect(() => validateChanges({ images: ['x'] })).toThrow(/request_change/)
    expect(() => validateChanges({ title: '   ' })).toThrow(/tom/)
    expect(() => validateChanges({ hvaSer: '<script>alert(1)</script>' })).toThrow(/ugyldig/)
    expect(() => validateChanges({ metaTitle: 'x'.repeat(71) })).toThrow(/maks 70/)
    expect(() => validateChanges({})).toThrow(/Ingen endringer/)
  })
  it('rundtur CMS-data → redigerbar visning gir samme tekst som koden', () => {
    const d = behandlingerData['laser-tattoo-removal']
    const data = toCmsData({ title: d.title, heroDesc: d.heroDesc, steps: d.steps, faq: d.faq, metaTitle: 'T' })
    const back = toEditable({ id: 1, slug: 'laser-tattoo-removal', ...data } as never)
    expect(back.title).toBe(d.title)
    expect(back.steps).toEqual(d.steps)
    expect(back.faq).toEqual(d.faq)
    expect(back.metaTitle).toBe('T')
  })
  it('meta beholder eksisterende felt ved delvis endring', () => {
    expect(toCmsData({ metaTitle: 'Ny' }, { title: 'Gml', description: 'Beskr' }).meta).toEqual({ title: 'Ny', description: 'Beskr' })
  })
})
