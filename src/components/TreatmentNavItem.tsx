'use client'

import { useEffect, useRef, useState } from 'react'
import { TREATMENT_MENU } from '@/lib/content/menu'

/** «Behandlinger» med nedtrekk: åpner på hover (med forsinket lukking), fokus og trykk på pilen; lukker med Escape/utenfor-klikk. */
export function TreatmentNavItem({ href, label }: { href: string; label: string }) {
  const [open, setOpen] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)

  const clear = () => { if (timer.current) { clearTimeout(timer.current); timer.current = null } }
  const show = () => { clear(); setOpen(true) }
  const hideSoon = () => { clear(); timer.current = setTimeout(() => setOpen(false), 450) }

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { setOpen(false); root.current?.querySelector('a')?.focus() } }
    const onDown = (e: PointerEvent) => { if (root.current && !root.current.contains(e.target as Node)) setOpen(false) }
    document.addEventListener('keydown', onKey)
    document.addEventListener('pointerdown', onDown)
    return () => { document.removeEventListener('keydown', onKey); document.removeEventListener('pointerdown', onDown) }
  }, [open])
  useEffect(() => clear, [])

  return (
    <div
      ref={root}
      className={`nav__item${open ? ' is-open' : ''}`}
      onPointerEnter={(e) => { if (e.pointerType === 'mouse') show() }}
      onPointerLeave={(e) => { if (e.pointerType === 'mouse') hideSoon() }}
      onFocus={show}
      onBlur={(e) => { if (!root.current?.contains(e.relatedTarget as Node)) hideSoon() }}
    >
      <a href={href}>{label}</a>
      <button type="button" className="nav__toggle" aria-expanded={open} aria-label={`${open ? 'Lukk' : 'Åpne'} undermeny for ${label}`} onClick={(e) => ((e.nativeEvent as PointerEvent).pointerType === 'mouse' ? show() : open ? setOpen(false) : show())}>
        <svg width="10" height="6" viewBox="0 0 10 6" aria-hidden="true"><path d="M1 1l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.4" /></svg>
      </button>
      <div className="nav__panel" role="group" aria-label="Behandlinger">
        <div className="nav__panel-grid">
          {TREATMENT_MENU.map((g) => (
            <div key={g.title}>
              <div className="nav__panel-title">{g.title}</div>
              <ul>
                {g.items.map((it) => <li key={it.href}><a href={it.href}>{it.label}</a></li>)}
              </ul>
            </div>
          ))}
        </div>
        <a className="nav__panel-all" href="/behandlinger">Se alle behandlinger →</a>
      </div>
    </div>
  )
}
