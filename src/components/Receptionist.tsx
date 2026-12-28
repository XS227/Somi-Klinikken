'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'

type Msg = { from: 'user' | 'bot'; text: string; links?: { label: string; url: string }[] }
const TREATMENT = /^\/behandlinger\/([a-z0-9-]+)\/?$/
const BUBBLE_MS = 5000

/**
 * Anonyme, samtykkebevisste målinger: bare hendelsens navn og sidetype. Aldri meldingstekst, behandling, adresse eller IDer.
 * Ingenting sendes hvis nettleseren ber om det (Global Privacy Control / Do Not Track) eller samtykke er avslått.
 * Et klikk på bookinglenken er et klikk, ikke en bekreftet booking.
 */
type Gtag = (...args: unknown[]) => void
function track(event: 'receptionist_open' | 'receptionist_cta_click' | 'booking_outbound_click', pageType: 'treatment' | 'other') {
  try {
    const w = window as Window & { gtag?: Gtag; __somiConsent?: { analytics?: boolean } }
    const nav = navigator as Navigator & { globalPrivacyControl?: boolean }
    if (nav.globalPrivacyControl || navigator.doNotTrack === '1' || w.__somiConsent?.analytics === false) return
    w.gtag?.('event', event, { page_type: pageType })
  } catch {}
}
const BOOKING_HOST = 'somi.bestille.no'

/**
 * Offentlig resepsjonist nederst til høyre. Åpner aldri av seg selv. På behandlingssider vises
 * en kort boble (ca. 5 s), én gang per behandling per økt. Svarene kommer fra publisert innhold.
 */
export default function Receptionist() {
  const pathname = usePathname() ?? '/'
  const slug = TREATMENT.exec(pathname)?.[1]
  const [open, setOpen] = useState(false)
  const [bubble, setBubble] = useState(false)
  const [busy, setBusy] = useState(false)
  const [text, setText] = useState('')
  const [msgs, setMsgs] = useState<Msg[]>([])
  const pageType = slug ? 'treatment' : 'other'
  const input = useRef<HTMLInputElement>(null)
  const button = useRef<HTMLButtonElement>(null)
  const log = useRef<HTMLDivElement>(null)

  // Kontekstuell boble: kort, uten gjentakelse, aldri når panelet er åpent.
  useEffect(() => {
    if (!slug || open) return
    const key = `somi-bubble:${slug}`
    try {
      if (sessionStorage.getItem(key)) return
    } catch {}
    const show = window.setTimeout(() => {
      try {
        sessionStorage.setItem(key, '1')
      } catch {}
      setBubble(true)
    }, 1500)
    const hide = window.setTimeout(() => setBubble(false), 1500 + BUBBLE_MS)
    return () => {
      window.clearTimeout(show)
      window.clearTimeout(hide)
      setBubble(false)
    }
  }, [slug, open])

  useEffect(() => {
    if (open) input.current?.focus()
  }, [open])
  useEffect(() => {
    log.current?.scrollTo({ top: log.current.scrollHeight })
  }, [msgs, busy])

  const close = useCallback(() => {
    setOpen(false)
    button.current?.focus()
  }, [])

  async function send(e: React.FormEvent) {
    e.preventDefault()
    const message = text.trim()
    if (!message || busy) return
    setText('')
    setMsgs((m) => [...m, { from: 'user', text: message }])
    input.current?.focus()
    setBusy(true)
    try {
      const res = await fetch('/api/somi/receptionist', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          message,
          // Kort, flyktig historikk så oppfølgingsspørsmål henger sammen. Lagres ikke på serveren.
          history: msgs.slice(-6).map((m) => ({ role: m.from === 'user' ? 'user' : 'assistant', text: m.text.slice(0, 500) })),
          context: slug
            ? {
                pageType: 'treatment',
                slug,
                canonicalUrl: `https://somiklinikken.no/behandlinger/${slug}`,
              }
            : { pageType: 'other' },
        }),
      })
      const data = await res.json()
      setMsgs((m) => [
        ...m,
        res.ok
          ? { from: 'bot', text: data.reply, links: data.links }
          : { from: 'bot', text: data.error || 'Kunne ikke svare akkurat nå.' },
      ])
    } catch {
      setMsgs((m) => [
        ...m,
        {
          from: 'bot',
          text: 'Kunne ikke svare akkurat nå. Prøv igjen, eller book time via bookingsiden.',
        },
      ])
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="somi-rcp" onKeyDown={(e) => e.key === 'Escape' && open && close()}>
      <style>{`
        .somi-rcp{position:fixed;right:max(12px,env(safe-area-inset-right));bottom:calc(max(12px,env(safe-area-inset-bottom)) + var(--samtykke-h,0px));z-index:60;font-family:system-ui,-apple-system,sans-serif;display:flex;flex-direction:column;align-items:flex-end;gap:10px}
        .somi-rcp__btn{width:58px;height:58px;padding:0;flex:none;border-radius:50%;border:2px solid white;background:#fff url('/img/brand/somi-o.png?v=2') center/88% no-repeat;color:white;font:600 14px system-ui;cursor:pointer;box-shadow:0 4px 18px #38212638}
        .somi-rcp__btn[aria-expanded=true]{background:#383838}
        .somi-rcp__shortcuts{display:flex;gap:14px;flex-wrap:wrap;margin-top:10px;font-weight:600;text-decoration:underline}
        .somi-rcp__btn:focus-visible,.somi-rcp__send:focus-visible,.somi-rcp__x:focus-visible,.somi-rcp input:focus-visible{outline:3px solid #DDB3B3;outline-offset:2px}
        .somi-rcp__bubble{background:#fff;color:#383838;border:1px solid rgba(56,56,56,.15);border-radius:14px;padding:9px 13px;font-size:14px;box-shadow:0 6px 18px rgba(0,0,0,.12);max-width:min(240px,calc(100vw - 24px))}
        .somi-rcp__panel{width:min(380px,calc(100vw - 24px));max-height:min(560px,calc(100dvh - 96px - var(--samtykke-h,0px)));display:flex;flex-direction:column;background:#fff;color:#383838;border-radius:16px;box-shadow:0 10px 36px rgba(0,0,0,.25);overflow:hidden}
        .somi-rcp__head{display:flex;justify-content:space-between;align-items:center;padding:12px 14px;background:#383838;color:#fff;font-weight:600}
        .somi-rcp__x{min-width:44px;min-height:44px;background:none;border:0;color:#fff;font-size:22px;cursor:pointer}
        .somi-rcp__log{flex:1;overflow:auto;padding:12px;display:flex;flex-direction:column;gap:8px;font-size:15px;line-height:1.5}
        .somi-rcp__m{white-space:pre-wrap;padding:8px 11px;border-radius:12px;max-width:92%}
        .somi-rcp__m--bot{background:#f2e9e4;align-self:flex-start}
        .somi-rcp__m--user{background:#383838;color:#fff;align-self:flex-end}
        .somi-rcp__m a{color:inherit;font-weight:600;display:inline-block;margin:4px 8px 0 0;min-height:24px}
        .somi-rcp__form{display:flex;gap:8px;padding:10px;border-top:1px solid rgba(56,56,56,.12)}
        .somi-rcp input{flex:1;min-width:0;min-height:44px;font-size:16px;padding:0 12px;border:1px solid rgba(56,56,56,.3);border-radius:10px}
        .somi-rcp__send{min-height:44px;padding:0 14px;border:0;border-radius:10px;background:#DDB3B3;color:#383838;font-weight:600;cursor:pointer}
        .somi-rcp__note{font-size:12px;color:rgba(56,56,56,.65);padding:0 12px 8px}
        @media (prefers-reduced-motion:no-preference){.somi-rcp__bubble,.somi-rcp__panel{animation:somi-rcp-in .18s ease-out}@keyframes somi-rcp-in{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:none}}}
      `}</style>
      {open && (
        <div className="somi-rcp__panel" role="dialog" aria-label="Spør SOMI Klinikken">
          <div className="somi-rcp__head">
            <span style={{ display: 'flex', alignItems: 'center', gap: 10 }}><span aria-hidden style={{ width: 26, height: 26, background: "url('/img/brand/somi-o.png?v=2') center/contain no-repeat" }} />Spør SOMI</span>
            <button type="button" className="somi-rcp__x" aria-label="Lukk" onClick={close}>
              ×
            </button>
          </div>
          <div className="somi-rcp__log" ref={log} role="log" aria-live="polite">
            <div className="somi-rcp__m somi-rcp__m--bot">
              {slug
                ? 'Hei! Jeg kan svare på pris, varighet, forberedelser og hvordan behandlingen foregår.'
                : 'Hei! Jeg er SOMIs digitale resepsjonist. Hva lurer du på om priser eller booking?'}
            </div>
            <div className="somi-rcp__shortcuts">
              <Link href="/booking" onClick={() => track('receptionist_cta_click', pageType)}>
                Bestill time
              </Link>
            </div>
            {msgs.map((m, i) => (
              <div key={i} className={`somi-rcp__m somi-rcp__m--${m.from}`}>
                {m.text}
                {m.links?.map((l) => (
                  <a
                    key={l.url}
                    href={l.url}
                    onClick={() => {
                      track('receptionist_cta_click', pageType)
                      try {
                        if (new URL(l.url, location.href).hostname === BOOKING_HOST) track('booking_outbound_click', pageType)
                      } catch {}
                    }}
                  >
                    {l.label}
                  </a>
                ))}
              </div>
            ))}
            {busy && <div className="somi-rcp__m somi-rcp__m--bot">…</div>}
          </div>
          <div className="somi-rcp__note">
            Generell informasjon fra nettsiden, ingen medisinsk rådgivning. Ikke skriv helseopplysninger eller
            personopplysninger. Svar kan lages av en KI-tjeneste. Samtalen lagres ikke.
          </div>
          <form className="somi-rcp__form" onSubmit={send}>
            <input
              ref={input}
              value={text}
              onChange={(e) => setText(e.target.value)}
              maxLength={500}
              aria-label="Skriv spørsmålet ditt"
              placeholder="Skriv spørsmålet ditt"
              enterKeyHint="send"
            />
            <button className="somi-rcp__send" type="submit" disabled={busy}>
              Send
            </button>
          </form>
        </div>
      )}
      {!open && bubble && (
        <div className="somi-rcp__bubble" aria-hidden="true">
          Spør meg om behandlingen
        </div>
      )}
      <button
        ref={button}
        type="button"
        className="somi-rcp__btn"
        aria-label={open ? 'Lukk resepsjonisten' : 'Åpne SOMIs digitale resepsjonist'}
        aria-expanded={open}
        aria-haspopup="dialog"
        onClick={() => {
          if (open) close()
          else {
            setOpen(true)
            track('receptionist_open', pageType)
          }
        }}
      >
        {open ? 'Lukk' : null}
      </button>
    </div>
  )
}
