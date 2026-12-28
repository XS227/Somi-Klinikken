'use client'

import { useEffect, useRef, useState } from 'react'
import { usePathname } from 'next/navigation'
import { observeVisits, clearVisit } from '@/lib/felles/besok/visits.mjs'
import styles from './AnalyticsConsent.module.css'

const KEY = 'somi.samtykke.v1'
const DAYS = 180
type Choice = 'ja' | 'nei'
type W = Window & {
  dataLayer?: unknown[]
  gtag?: (...args: unknown[]) => void
  __somiConsent?: { analytics?: boolean }
  [k: `ga-disable-${string}`]: boolean | undefined
}

function read(): Choice | null {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || 'null')
    if (v && v.til > Date.now() && (v.valg === 'ja' || v.valg === 'nei')) return v.valg === 'nei' || v.visits === 1 ? v.valg : null
  } catch {}
  return null
}

let started = false
function apply(gaId: string, allow: boolean) {
  const w = window as unknown as W
  w.__somiConsent = { analytics: allow }
  w[`ga-disable-${gaId}`] = !allow
  if (!allow) {
    if (started) w.gtag?.('consent', 'update', { analytics_storage: 'denied' })
    const host = location.hostname.replace(/^www\./, '')
    for (const c of document.cookie.split('; ')) {
      const name = c.split('=')[0]
      if (!/^_ga(_|$)/.test(name)) continue
      for (const domain of ['', `; Domain=${host}`, `; Domain=.${host}`]) document.cookie = `${name}=; Path=/; Max-Age=0${domain}`
    }
    return
  }
  if (started) {
    w.gtag?.('consent', 'update', { analytics_storage: 'granted' })
    return
  }
  started = true
  w.dataLayer = w.dataLayer || []
  // gtag.js krever arguments-objektet, ikke en vanlig liste
  w.gtag = function () {
    // eslint-disable-next-line prefer-rest-params
    w.dataLayer!.push(arguments)
  }
  w.gtag('consent', 'default', { analytics_storage: 'granted', ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied' })
  w.gtag('js', new Date())
  w.gtag('config', gaId)
  const s = document.createElement('script')
  s.async = true
  s.src = `https://www.googletagmanager.com/gtag/js?id=${gaId}`
  document.head.append(s)
}

/** Statistikk lastes først etter et ja. Klikk mot booking og telefon telles uten å si hvilken behandling eller person. */
export default function AnalyticsConsent({ gaId }: { gaId: string }) {
  const pathname = usePathname()
  const visits = useRef<ReturnType<typeof observeVisits> | null>(null)
  const [accepted, setAccepted] = useState<boolean | null>(null)
  const [open, setOpen] = useState(false)
  const first = useRef<HTMLButtonElement>(null)
  const box = useRef<HTMLElement>(null)

  useEffect(() => {
    visits.current?.navigate()
  }, [pathname])
  useEffect(() => {
    if (accepted === null) return
    if (!accepted) {
      clearVisit()
      return
    }
    visits.current = observeVisits('/api/somi/visits', () => read() === 'ja', true)
    return () => {
      visits.current?.stop()
      visits.current = null
    }
  }, [accepted])

  useEffect(() => {
    const sync = () => {
      const c = read()
      setAccepted(c === 'ja')
      apply(gaId, c === 'ja')
      setOpen(c === null)
    }
    const click = (e: MouseEvent) => {
      const a = (e.target as Element | null)?.closest?.('a[href], [data-samtykke]')
      if (!a) return
      if (a.matches('[data-samtykke]')) {
        setOpen(true)
        requestAnimationFrame(() => first.current?.focus())
        return
      }
      const w = window as unknown as W
      if (!w.__somiConsent?.analytics) return
      const url = new URL((a as HTMLAnchorElement).href, location.href)
      if (url.hostname === 'somi.bestille.no') visits.current?.event('booking_click')
      if (url.hostname === 'somi.bestille.no') w.gtag?.('event', 'booking_click', { method: 'kalender' })
      else if (url.origin === location.origin && url.pathname === '/booking' && location.pathname !== '/booking') w.gtag?.('event', 'booking_click', { method: 'bookingside' })
      else if (url.protocol === 'tel:') w.gtag?.('event', 'phone_click')
    }
    sync()
    const other = (e: StorageEvent) => { if (!e.key || e.key === KEY) sync() }
    document.addEventListener('click', click, true)
    window.addEventListener('storage', other)
    return () => {
      document.removeEventListener('click', click, true)
      window.removeEventListener('storage', other)
    }
  }, [gaId])

  // På smale skjermer fyller boksen bunnen. Andre faste knapper løftes med --samtykke-h så de aldri dekkes.
  useEffect(() => {
    const el = box.current
    if (!open || !el) return
    const root = document.documentElement.style
    const fit = () => root.setProperty('--samtykke-h', matchMedia('(max-width: 600px)').matches ? `${el.offsetHeight}px` : '0px')
    const ro = new ResizeObserver(fit)
    ro.observe(el)
    window.addEventListener('resize', fit)
    return () => {
      ro.disconnect()
      window.removeEventListener('resize', fit)
      root.removeProperty('--samtykke-h')
    }
  }, [open])

  function choose(valg: Choice) {
    try {
      localStorage.setItem(KEY, JSON.stringify({ valg, visits: 1, til: Date.now() + DAYS * 86400000 }))
    } catch {}
    setAccepted(valg === 'ja' && read() === 'ja')
    apply(gaId, valg === 'ja')
    setOpen(false)
  }

  if (!open) return null
  return (
    <section ref={box} className={styles.box} aria-label="Samtykke til statistikk" data-somi-samtykke>
      <p>
        Kan vi telle besøk lokalt og med Google Analytics? Det hjelper oss å gjøre nettsiden bedre. <a href="/personvern">Les mer</a>
      </p>
      <div>
        <button ref={first} type="button" onClick={() => choose('nei')}>Nei takk</button>
        <button type="button" onClick={() => choose('ja')}>Ja, det er greit</button>
      </div>
    </section>
  )
}
