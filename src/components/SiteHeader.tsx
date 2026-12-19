import React from 'react'
import Image from 'next/image'
import { TreatmentNavItem } from '@/components/TreatmentNavItem'

export type NavLink = { label: string; url: string; id?: string }

export type HeaderData = {
  logo?: { url?: string | null; alt?: string | null } | null
  navLinks?: NavLink[]
  bookingLabel?: string | null
  bookingUrl?: string | null
}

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
  const logoUrl = useBrandLogo ? '/img/brand/somi-warm-grey.webp?v=2' : customLogo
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
                <TreatmentNavItem key={link.url} href={link.url} label={link.label} />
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
