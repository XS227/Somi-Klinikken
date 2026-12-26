import { describe, expect, it } from 'vitest'
import { markdownToLexical, safeUrl } from '@/lib/content/markdownToLexical'
import { isValidReelId, reelEmbedUrl } from '@/lib/content/instagram'
import data from '../../content/nytt-fra-somi.json'

describe('Reel-ID', () => {
  it('godtar ID-er med bindestrek og understrek og bevarer store bokstaver', () => {
    for (const id of ['DKMJh9bMrC_', 'DTgHwYbjE-x', 'DXL-F7tjIJ7']) expect(isValidReelId(id)).toBe(true)
    expect(reelEmbedUrl('DKMJh9bMrC_')).toBe('https://www.instagram.com/reel/DKMJh9bMrC_/embed')
  })
  it('avviser URL-er, mellomrom og tegn som kan bryte ut av adressen', () => {
    for (const id of ['', 'abc', 'x/y/z/q/r/s', 'DKM?utm=1', 'a b c d e f', '../../etc', 'https://x.no']) expect(isValidReelId(id)).toBe(false)
  })
})

describe('markdownToLexical', () => {
  it('lager overskrifter, lister, lenker og fet/kursiv', () => {
    const doc = markdownToLexical('### Tittel\n\nEn **fet** og *kursiv* [lenke](https://somiklinikken.no/blogg/x).\n\n- [A](/behandlinger/a)\n- B') as { root: { children: Array<{ type: string; tag?: string; children: unknown[] }> } }
    expect(doc.root.children.map((c) => c.type)).toEqual(['heading', 'paragraph', 'list'])
    expect(doc.root.children[0].tag).toBe('h3')
    expect(JSON.stringify(doc)).toContain('"url":"https://somiklinikken.no/blogg/x"')
    expect(JSON.stringify(doc)).toContain('"format":1')
  })
  it('fjerner farlige lenker', () => {
    expect(safeUrl('javascript:alert(1)')).toBeNull()
    expect(JSON.stringify(markdownToLexical('[x](javascript:alert(1))'))).not.toContain('javascript')
  })
})

describe('datasett nytt-fra-somi.json', () => {
  it('har 12 saker med unike slugger og Reel-ID-er, og ingen Instagram-lenke eller teknisk tekst i brødteksten', () => {
    expect(data).toHaveLength(12)
    expect(new Set(data.map((d) => d.slug)).size).toBe(12)
    expect(new Set(data.map((d) => d.reelId)).size).toBe(12)
    for (const d of data) {
      expect(isValidReelId(d.reelId)).toBe(true)
      expect(d.slug).toMatch(/^[a-z0-9-]+$/)
      expect(d.title && d.excerpt && d.body).toBeTruthy()
      expect(d.body).not.toMatch(/instagram\.com\/reel|GitHub|#\d{3}\b|- \[ \]/)
    }
  })
})
