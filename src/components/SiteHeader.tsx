import React from 'react'
import Image from 'next/image'

export type NavLink = { label: string; url: string; id?: string }

export type HeaderData = {
  logo?: { url?: string | null; alt?: string | null } | null
  navLinks?: NavLink[]
  bookingLabel?: string | null
  bookingUrl?: string | null
}

/** Kategorier i nedtrekksmenyen under «Behandlinger». */
export const TREATMENT_MENU: { title: string; items: { label: string; href: string }[] }[] = [
  { title: 'Hudpleie', items: [
    { label: 'Medisinsk hudpleie', href: '/behandlinger/medisinsk-hudpleie' },
    { label: 'Ansiktsbehandling med Dermalogica', href: '/behandlinger/klassisk-hudpleie' },
    { label: 'BioRePeel CL3', href: '/behandlinger/biorepeel-cl3' },
    { label: 'PRX-T33', href: '/behandlinger/prx-t33' },
  ] },
  { title: 'Bryn, vipper og PMU', items: [
    { label: 'Permanent makeup', href: '/behandlinger/permanent-makeup' },
    { label: 'Vippeløft og brynstyling', href: '/behandlinger/vippeloft-sandnes' },
    { label: 'Fjerning av permanent makeup', href: '/behandlinger/fjerning-permanent-makeup' },
  ] },
  { title: 'Laser', items: [
    { label: 'Laser hårfjerning', href: '/behandlinger/laser-harfjerning' },
    { label: 'Laser tatoveringsfjerning', href: '/behandlinger/laser-tattoo-removal' },
  ] },
  { title: 'Injeksjoner og hår', items: [
    { label: 'Rynkebehandling og filler', href: '/behandlinger/injeksjonsbehandlinger' },
    { label: 'Voksing og elektrolyse', href: '/behandlinger/harfjerning-voks-elektrolyse' },
    { label: 'Gratis konsultasjon', href: '/behandlinger/gratis-konsultasjon' },
  ] },
]

const DEFAULT_NAV: NavLink[] = [
  { label: 'Om',           url: '/om'           },
  { label: 'Behandlinger', url: '/behandlinger'  },
  { label: 'Team',         url: '/team'          },
  { label: 'Priser',       url: '/priser'        },
  { label: 'Booking',      url: '/booking'       },
  { label: 'Resultater',   url: '/resultater'    },
  { label: 'Gavekort',     url: '/gavekort'      },
  { label: 'Kontakt',      url: '/kontakt'       },
]

export function SiteHeader({ data, phone, instagram }: { data?: HeaderData; phone: string; instagram: string }) {
  const customLogo = data?.logo?.url
  const useBrandLogo = !customLogo || customLogo.endsWith('/somi-logo-mark.png') || customLogo.endsWith('/somi-klinikken-logo-horizontal.png')
  const logoUrl = useBrandLogo ? '/img/brand/somi-warm-grey.webp' : customLogo
  const logoAlt      = data?.logo?.alt ?? 'SOMI Klinikken'
  const links        = data?.navLinks?.length ? data.navLinks : DEFAULT_NAV
  const bookingLabel = data?.bookingLabel ?? 'Book time'
  const bookingUrl   = data?.bookingUrl   ?? '/booking'

  const isExternal = bookingUrl.startsWith('http')

  const logo = (
    <a className="brand" href="/" aria-label="SOMI Klinikken">
      <Image src={logoUrl} alt={logoAlt} width={useBrandLogo ? 1536 : 309} height={useBrandLogo ? 1529 : 320}
        className={useBrandLogo ? 'brand__logo brand__logo--grey' : 'brand__logo'}
        unoptimized={useBrandLogo} priority />
    </a>
  )

  return (
    <header className="site-header" role="banner" data-site-header>
      <div className="container">
        <div className="header__row">
          {logo}

          <nav className="nav" aria-label="Hovedmeny">
            {links.map((link) =>
              link.url === '/behandlinger' ? (
                <div key={link.url} className="nav__item">
                  <a href={link.url} aria-haspopup="true">
                    {link.label}
                    <svg width="10" height="6" viewBox="0 0 10 6" aria-hidden="true" style={{ marginLeft: 6 }}><path d="M1 1l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.4" /></svg>
                  </a>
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
              ) : (
                <a key={link.url} href={link.url}>{link.label}</a>
              ),
            )}
          </nav>

          <div className="header__actions">
            <a href="/min-side" style={{ whiteSpace: 'nowrap', fontSize: 15, paddingBlock: 12 }}>Min side</a>
            <a
              className="btn btn--booking"
              href={bookingUrl}
              {...(isExternal ? { target: '_blank', rel: 'noopener' } : {})}
            >
              {bookingLabel}
            </a>
            <button
              className="menu-btn"
              type="button"
              aria-label="Åpne meny"
              aria-expanded="false"
              aria-controls="somi-menu"
              aria-haspopup="dialog"
              data-menu-toggle
            >
              Meny
              <svg width="26" height="16" viewBox="0 0 26 16" aria-hidden="true">
                <path d="M1 4h24M8 12h17" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
              </svg>
            </button>
          </div>
        </div>
      </div>

      <dialog id="somi-menu" aria-label="Hovedmeny" data-mobile-panel>
        <div className="somi-menu__bar container">
          {logo}
          <button type="button" className="menu-btn" data-menu-close aria-label="Lukk meny">
            Lukk
            <svg width="26" height="22" viewBox="0 0 26 22" aria-hidden="true">
              <path d="M5 3l16 16M21 3L5 19" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
            </svg>
          </button>
        </div>
        <div className="somi-menu__body">
          <div className="somi-menu__photo" aria-hidden="true" />
          <div className="somi-menu__links">
            <p className="somi-menu__caption">SOMI Klinikken · Sandnes</p>
            <nav aria-label="Mobilmeny">
              <a href="/circle">SOMI Circle</a>
              {links.filter(link => link.url !== bookingUrl).map(link => (
                <React.Fragment key={link.url}>
                  <a href={link.url}>
                    {link.label}
                    <svg width="22" height="18" viewBox="0 0 22 18" fill="none" aria-hidden="true">
                      <path d="M1 9h19m-7-7 7 7-7 7" stroke="currentColor" strokeWidth="1.3" />
                    </svg>
                  </a>
                  {link.url === '/behandlinger' && (
                    <div className="somi-menu__sub">
                      {TREATMENT_MENU.map((g) => (
                        <div key={g.title}>
                          <span>{g.title}</span>
                          {g.items.map((it) => <a key={it.href} href={it.href}>{it.label}</a>)}
                        </div>
                      ))}
                    </div>
                  )}
                </React.Fragment>
              ))}
            </nav>
            <a className="btn btn--booking" href={bookingUrl}
              {...(isExternal ? { target: '_blank', rel: 'noopener' } : {})}>
              {bookingLabel}
            </a>
            <div className="somi-menu__contact">
              <a href={'tel:' + phone.replace(/\s/g, '')}>{phone}</a>
              <a href={instagram} target="_blank" rel="noopener noreferrer">Instagram
                <svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16" fill="none">
                  <path d="M4 12l8-8M4 4h8v8" stroke="currentColor" strokeWidth="1.4" />
                </svg>
              </a>
            </div>
          </div>
        </div>
      </dialog>
    </header>
  )
}

export default SiteHeader
