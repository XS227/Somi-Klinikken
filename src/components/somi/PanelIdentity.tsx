import React from 'react'

/**
 * Originale logofiler fra public/branding/logo (kvadratisk merke, gjennomsiktig).
 * Merket har lys grå SMI og rosa O, så det vises alltid på kull-flate (#383838).
 */
const mark = '/branding/logo/logo-transparent-450px.png'

/** Kvadratisk slot: bare det kvadratiske merket, aldri strukket. */
export function PanelIcon() {
  return (
    <span
      style={{
        display: 'grid',
        placeItems: 'center',
        width: '100%',
        height: '100%',
        aspectRatio: '1 / 1',
        background: '#383838',
        borderRadius: 9,
        padding: 3,
        boxSizing: 'border-box',
      }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={mark} alt="SOMI" style={{ width: '100%', height: '100%', objectFit: 'contain' }} />
    </span>
  )
}

/** Innloggingsskjermen: merket på kull-flate, med fast størrelse. */
export function PanelLogo() {
  return (
    <span
      style={{
        display: 'inline-grid',
        placeItems: 'center',
        width: 112,
        height: 112,
        background: '#383838',
        borderRadius: 20,
        padding: 18,
        boxSizing: 'border-box',
      }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={mark} alt="SOMI Klinikken" width={76} height={76} style={{ display: 'block' }} />
    </span>
  )
}
