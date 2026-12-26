'use client'
import React, { useEffect, useState } from 'react'
import Link from 'next/link'

export function NotificationHelp({ userId }: { userId: string }) {
  const [visible, setVisible] = useState(false)
  const key = `somi-notification-help-v1:${userId}`
  useEffect(() => {
    try {
      setVisible(!localStorage.getItem(key))
    } catch {
      setVisible(true)
    }
  }, [key])
  function dismiss() {
    try {
      localStorage.setItem(key, 'seen')
    } catch {}
    setVisible(false)
  }
  if (!visible) return null
  return (
    <section className="somi-card" aria-labelledby="somi-notification-help">
      <h2 id="somi-notification-help">Vil du ha hjelp med varsler på mobilen?</h2>
      <p>
        SOMI kan vise hvordan du tillater ChatGPT-varsler. Du velger selv om du vil aktivere dem.
      </p>
      <p>Automatiske varsler fra panelet krever et eget oppsett godkjent av SETAEI.</p>
      <Link href="/admin/somi-help#varsler" onClick={dismiss}>
        Vis veiledning ↗
      </Link>
      {' · '}
      <button type="button" className="somi-secondary" onClick={dismiss}>
        Ikke nå
      </button>
    </section>
  )
}
