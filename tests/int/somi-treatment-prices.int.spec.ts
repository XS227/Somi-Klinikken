// @vitest-environment node
import { describe, expect, it, vi } from 'vitest'
import { localPriceRows } from '@/components/LocalTreatmentInfo'

vi.mock('@payload-config', () => ({ default: {} }))
vi.mock('payload', () => ({ getPayload: vi.fn() }))

describe('Local treatment price selections', () => {
  it('does not mix laser with waxing, even for identical service IDs', () => {
    const offer = { id: 'brasiliansk', name: 'Brasiliansk', duration: '30 min', price: '690 kr' }
    const categories = [
      { id: 'laser-permanent-harfjerning', title: 'Laser', items: [{ ...offer, price: '1 800 kr' }] },
      { id: 'harfjerning-voksing', title: 'Voksing', items: [offer] },
    ]
    expect(localPriceRows('harfjerning-voks-elektrolyse', categories)).toEqual([offer])
    expect(localPriceRows('harfjerning-voks-elektrolyse', categories.slice(0, 1))).toEqual([])
  })

  it('uses current rates and omits missing services', () => {
    const offer = { id: 'ny-microblading', name: 'Ny microblading', price: '6 500 kr' }
    expect(localPriceRows('permanent-makeup', [{ id: 'microblading', title: 'Bryn', items: [offer] }])).toEqual([offer])
    expect(localPriceRows('permanent-makeup', [])).toEqual([])
  })
})
