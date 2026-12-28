// No visitor IDs. Only buckets and a campaign code in this tab, never full URLs.
const key = 'si.visits.1'
const expiry = 30 * 60 * 1000
export const sources = ['chatgpt','google','meta','other','direct','referral','test']
export const pages = ['home','partner','shop','product','contact','film','price','booking','other']
export const actions = ['start','view','visible10','visible30','video','contact_click','booking_click',
  'phone_click','email_click','chat_first_message','form_submitted','proposal_requested',
  'call_requested','add_to_cart','begin_checkout','purchase','generate_lead']

export function bucket(path, clinic) {
  const part = path.replace(/^\/stenhuset(?=\/)/,'').replace(/^\/(en|sv|da|is)(?=\/)/,'').split('/')[1]
  if (/^(admin|api|konto|min-side|circle|sak|login|vipps|betaling|ordre|preview)$/.test(part)) return null
  if (!part) return 'home'
  if (part === 'kontakt') return 'contact'
  if (part === 'booking') return 'booking'
  if (part === 'priser') return 'price'
  if (clinic) return 'other'
  if (part === 'partner') return 'partner'
  if (part === 'film') return 'film'
  if (/^(nettbutikk|butikk|produkter|shop|produktkategori)$/.test(part)) return 'shop'
  return /^(produkt|product|bestill-pa-mal)$/.test(part) ? 'product' : 'other'
}

export function originGroup(query, external, clinic) {
  const q = new URLSearchParams(query)
  const name = q.get('utm_campaign') || ''
  const src = (q.get('utm_source') || '').toLowerCase()
  const source = /^(test|demo|qa)([-_ ]|$)/i.test(name) ? 'test'
    : src === 'chatgpt' ? 'chatgpt' : src === 'google' ? 'google'
    : /^(facebook|instagram|meta)$/.test(src) ? 'meta'
    : src || name ? 'other' : external ? 'referral' : 'direct'
  const campaign = !clinic && source === 'chatgpt' && /^cmpn_[a-f0-9]{32}$/.test(name) ? name : ''
  return {source, campaign}
}

export const clinicPages = ['home','other','booking','contact','price']
export const clinicActions = ['view','start','visible10','visible30','video','booking_click','contact_click','phone_click','email_click']
export function clinicEvent(v) {
  return !!v && Object.keys(v).length===6 && v.campaign==='' && sources.includes(v.source)
    && clinicPages.includes(v.entry) && clinicPages.includes(v.page)
    && (v.previous==='' || clinicPages.includes(v.previous)) && clinicActions.includes(v.action)
    && (v.action!=='start' || (v.page===v.entry && v.previous===''))
}

export function clearVisit() {
  try { sessionStorage.removeItem(key) } catch {}
}

// Caller supplies an existing opt-in check. Check again on every event and route change.
export function observeVisits(endpoint, allowed, clinic = false) {
  let running = false, page, state, timer, since, elapsed = 0
  const emitted = new Set()
  const controller = new AbortController()
  const on = (target, type, fn) => target.addEventListener(type, fn, {capture:true, signal:controller.signal})
  function permitted() {
    if (allowed()) return true
    if (running) clearVisit()
    stop()
    return false
  }
  function save() {
    try { sessionStorage.setItem(key,JSON.stringify(state)) } catch {}
  }
  function event(action) {
    if (!running || !permitted() || !actions.includes(action) || emitted.has(action)) return
    if (Date.now() - state.at >= expiry) { clearVisit(); return }
    emitted.add(action)
    state.at = Date.now()
    save()
    const {source,campaign,entry,previous} = state
    const body = JSON.stringify({source,campaign,entry,previous,page,action})
    if (clinic && !clinicEvent({source,campaign,entry,previous,page,action})) return
    try {
      fetch(endpoint, {method:'POST', body, credentials:'omit', referrerPolicy:'origin',
        mode:'same-origin', keepalive:true, headers:{'Content-Type':'application/json'}}).catch(() => {})
    } catch {}
  }
  function visibility() {
    clearInterval(timer)
    const now = performance.now()
    if (since !== undefined) elapsed += now - since
    since = undefined
    if (elapsed >= 10000) event('visible10')
    if (elapsed >= 30000) event('visible30')
    if (running && !document.hidden && elapsed < 30000) {
      since = now
      timer = setInterval(visibility,1000)
    }
  }
  let first = true
  function navigate() {
    if (!permitted()) return
    running = false
    clearInterval(timer)
    page = bucket(location.pathname, clinic)
    if (!page) { clearVisit(); return }
    let old, external = false
    try { old = JSON.parse(sessionStorage.getItem(key)) } catch {}
    try { external = first && !!document.referrer && new URL(document.referrer).origin !== location.origin } catch {}
    first = false
    const at = Date.now()
    const group = originGroup(location.search,external,clinic)
    const valid = old && pages.includes(old.entry) && pages.includes(old.page) &&
      sources.includes(old.source) && (old.campaign === '' || (!clinic && /^cmpn_[a-f0-9]{32}$/.test(old.campaign))) &&
      old.at <= at && at - old.at < expiry
    const fresh = !valid || external || (group.source !== 'direct' &&
      (group.source !== old.source || group.campaign !== old.campaign))
    state = fresh ? {...group,entry:page,previous:'',page,at}
      : {source:old.source,campaign:old.campaign,entry:old.entry,previous:old.page,page,at}
    emitted.clear()
    elapsed = 0
    since = undefined
    running = true
    if (fresh) event('start')
    event('view')
    visibility()
  }
  function stop() { running = false; clearInterval(timer); controller.abort() }
  on(document,'visibilitychange',visibility)
  on(window,'pagehide',() => { running=false; clearInterval(timer) })
  on(window,'pageshow',e => { if (e.persisted) navigate() })
  on(document,'playing',e => {
    const v=e.target
    if (v.tagName==='VIDEO' && !v.autoplay && !document.hidden && (v.controls || !v.muted)) event('video')
  })
  on(document,'click',e => {
    const a=e.target.closest?.('a[href]')
    if (!a) return
    const u = new URL(a.href,location.href)
    if (u.protocol==='tel:') event('phone_click')
    else if (u.protocol==='mailto:') event('email_click')
    else if (u.origin===location.origin && bucket(u.pathname,clinic)==='contact') event('contact_click')
    else if (u.origin===location.origin && bucket(u.pathname,clinic)==='booking') event('booking_click')
  })
  navigate()
  return {event,navigate,stop}
}
