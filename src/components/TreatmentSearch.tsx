'use client'

import { useState } from 'react'

/** Søkefelt som på /priser: filtrerer kortene (merket med data-treatment-card / data-search) mens du skriver. */
export function TreatmentSearch() {
  const [q, setQ] = useState('')
  const [count, setCount] = useState<number | null>(null)

  const apply = (value: string) => {
    setQ(value)
    const term = value.trim().toLowerCase()
    let shown = 0
    document.querySelectorAll<HTMLElement>('[data-treatment-card]').forEach((el) => {
      const hit = !term || (el.dataset.search ?? '').toLowerCase().includes(term)
      el.hidden = !hit
      if (hit) shown++
    })
    setCount(term ? shown : null)
  }

  return (
    <div style={{ margin: '0 0 24px', maxWidth: 560 }}>
      <input
        className="field"
        type="search"
        placeholder="Søk etter behandling…"
        aria-label="Søk etter behandling"
        value={q}
        onChange={(e) => apply(e.target.value)}
        autoComplete="off"
        style={{ borderRadius: 10, width: '100%' }}
      />
      <p role="status" aria-live="polite" className="muted" style={{ margin: '8px 0 0', fontSize: 14, minHeight: 20 }}>
        {count === null ? '' : count === 0 ? 'Ingen treff. Prøv et annet søk.' : `Viser ${count} behandling${count === 1 ? '' : 'er'}.`}
      </p>
    </div>
  )
}
