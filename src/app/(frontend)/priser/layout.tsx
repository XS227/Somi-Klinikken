import React from 'react'
import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Priser på hudpleie, bryn, vippeløft og laser i Sandnes | SOMI',
  description:
    'Se behandlingspriser hos SOMI Klinikken i Sandnes: vippeløft, microblading, hudpleie, bryn, voks og laser. Finn behandling, pris og varighet – book time på nett.',
  openGraph: {
    type: 'website',
    title: 'Priser | SOMI Klinikken',
    description: 'Oversikt over priser på alle behandlinger hos SOMI Klinikken i Sandnes.',
    images: ['/img/brand/logo.png'],
  },
  alternates: {
    canonical: 'https://somiklinikken.no/priser',
  },
}

export default function PriserLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>
}
