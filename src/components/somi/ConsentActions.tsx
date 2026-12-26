'use client'
import React, { useState } from 'react'

export function ConsentActions({ nonce }: { nonce?: string }) {
  const [busy, setBusy] = useState(false),
    [message, setMessage] = useState('')
  async function submit(action: string) {
    setBusy(true)
    setMessage('')
    try {
      const response = await fetch(
        action === 'revoke_mine' ? '/api/somi/revoke' : '/api/somi/authorize',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-Somi-Panel': '1' },
          body: JSON.stringify({ action, nonce }),
        },
      )
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'Kunne ikke fullføre.')
      if (data.redirect) window.location.assign(data.redirect)
      else setMessage('Alle dine SOMI-tilkoblinger er tilbakekalt.')
    } catch (e) {
      setMessage(e instanceof Error ? e.message : 'Kunne ikke fullføre.')
    } finally {
      setBusy(false)
    }
  }
  return (
    <div>
      {nonce && (
        <>
          <button disabled={busy} onClick={() => submit('approve')}>
            Godkjenn tilkobling
          </button>{' '}
          <button className="somi-secondary" disabled={busy} onClick={() => submit('deny')}>
            Avbryt
          </button>
          <hr />
        </>
      )}
      <button className="somi-secondary" disabled={busy} onClick={() => submit('revoke_mine')}>
        Fjern mine SOMI-tilkoblinger
      </button>
      <p role="status">{message}</p>
    </div>
  )
}
