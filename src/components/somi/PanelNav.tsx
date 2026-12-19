'use client'
import React from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useAuth, useNav } from '@payloadcms/ui'
import { modulesFor } from '@/lib/somi/modules'
import { roleLabels, type Role } from '@/lib/somi/access'

export function PanelNav() {
  const { user } = useAuth()
  const { navOpen, setNavOpen, navRef, hydrated, shouldAnimate } = useNav()
  const path = usePathname()
  const visible = modulesFor(user)
  return (
    <aside
      className={[
        'nav',
        'somi-nav',
        navOpen && 'nav--nav-open',
        hydrated && 'nav--nav-hydrated',
        shouldAnimate && 'nav--nav-animate',
      ]
        .filter(Boolean)
        .join(' ')}
      inert={!navOpen}
      aria-label="SOMI-panelet"
    >
      <div className="nav__scroll" ref={navRef}>
        <Link className="somi-nav-brand" href="/admin">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/branding/logo/logo-transparent-450px.png"
            alt="SOMI Klinikken"
            width={72}
            height={72}
          />
          <small>PANELET</small>
        </Link>
        <nav aria-label="Moduler">
          <Link
            className="somi-nav-home"
            href="/admin"
            aria-current={path === '/admin' ? 'page' : undefined}
          >
            Oversikt
          </Link>
          {visible.map((module) => (
            <details key={module.id} open={module.links.some((link) => path === link.href)}>
              <summary>{module.label}</summary>
              {module.links.map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  aria-current={path === link.href ? 'page' : undefined}
                  onClick={() => {
                    if (window.innerWidth < 900) setNavOpen(false)
                  }}
                >
                  {link.label}
                </Link>
              ))}
            </details>
          ))}
        </nav>
        <footer>
          <small>{roleLabels[user?.role as Role] || 'Medarbeider'}</small>
          <Link href="/admin/account">Min profil</Link>
          <Link href="/" target="_blank" rel="noreferrer">
            Se nettsiden ↗
          </Link>
          <Link href="/admin/logout">Logg ut</Link>
        </footer>
      </div>
    </aside>
  )
}
