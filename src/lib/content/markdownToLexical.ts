// Liten, forutsigbar markdown → Lexical-konverterer for blogginnhold (overskrifter, avsnitt,
// punktlister, **fet**, *kursiv* og [lenker](url)). Brukes av importen av «Nytt fra SOMI».

type TextNode = { type: 'text'; text: string; version: 1; format: number; style: ''; mode: 'normal'; detail: 0 }
type LinkNode = {
  type: 'link'
  version: 3
  fields: { url: string; newTab: boolean; linkType: 'custom' }
  children: TextNode[]
  direction: 'ltr'
  format: ''
  indent: 0
}
type Inline = TextNode | LinkNode

const text = (value: string, format = 0): TextNode => ({
  type: 'text', text: value, version: 1, format, style: '', mode: 'normal', detail: 0,
})

/** format-bit: 1 = fet, 2 = kursiv (Lexical). */
function emphasis(value: string, base = 0): TextNode[] {
  const out: TextNode[] = []
  const re = /(\*\*[^*]+\*\*|\*[^*]+\*)/g
  let last = 0
  for (const m of value.matchAll(re)) {
    if (m.index > last) out.push(text(value.slice(last, m.index), base))
    const tok = m[0]
    out.push(tok.startsWith('**') ? text(tok.slice(2, -2), base | 1) : text(tok.slice(1, -1), base | 2))
    last = m.index + tok.length
  }
  if (last < value.length) out.push(text(value.slice(last), base))
  return out.length ? out : [text('')]
}

export function safeUrl(url: string): string | null {
  try {
    if (url.startsWith('/')) return url
    const u = new URL(url)
    return u.protocol === 'https:' || u.protocol === 'http:' ? u.toString() : null
  } catch {
    return null
  }
}

export function inline(value: string): Inline[] {
  const out: Inline[] = []
  const re = /\[([^\]]+)\]\(([^)\s]+)\)/g
  let last = 0
  for (const m of value.matchAll(re)) {
    if (m.index > last) out.push(...emphasis(value.slice(last, m.index)))
    const url = safeUrl(m[2])
    if (url) {
      out.push({
        type: 'link', version: 3,
        fields: { url, newTab: url.startsWith('http') && !url.includes('somiklinikken.no'), linkType: 'custom' },
        children: emphasis(m[1]),
        direction: 'ltr', format: '', indent: 0,
      })
    } else {
      out.push(...emphasis(m[1]))
    }
    last = m.index + m[0].length
  }
  if (last < value.length) out.push(...emphasis(value.slice(last)))
  return out
}

const block = (type: string, children: Inline[], extra: Record<string, unknown> = {}) => ({
  type, version: 1, children, direction: 'ltr', format: '', indent: 0, ...extra,
})

export function markdownToLexical(markdown: string) {
  const children: unknown[] = []
  const chunks = markdown.replace(/\r/g, '').split(/\n\s*\n/)
  for (const raw of chunks) {
    const chunk = raw.trim()
    if (!chunk || /^---+$/.test(chunk)) continue
    const heading = /^(#{2,4})\s+(.+)$/.exec(chunk)
    if (heading && !chunk.includes('\n')) {
      children.push(block('heading', inline(heading[2]), { tag: `h${Math.min(heading[1].length, 4)}` }))
      continue
    }
    const lines = chunk.split('\n')
    if (lines.every((l) => /^[-*]\s+/.test(l))) {
      children.push({
        type: 'list', tag: 'ul', listType: 'bullet', version: 1, start: 1,
        children: lines.map((l, i) => ({
          type: 'listitem', version: 1, value: i + 1,
          children: inline(l.replace(/^[-*]\s+/, '')), direction: 'ltr', format: '', indent: 0,
        })),
        direction: 'ltr', format: '', indent: 0,
      })
      continue
    }
    children.push(block('paragraph', inline(lines.join(' ')), { textFormat: 0, textStyle: '' }))
  }
  return { root: { type: 'root', children, direction: 'ltr', format: '', indent: 0, version: 1 } }
}
