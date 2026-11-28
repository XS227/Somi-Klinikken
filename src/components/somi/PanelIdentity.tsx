import React from 'react'

export function PanelIcon() {
  return (
    <svg width="100%" height="100%" viewBox="0 0 28 28" fill="none" aria-label="SOMI">
      <rect width="28" height="28" rx="9" fill="#784c5c" />
      <path
        d="M19 8.5C17.5 6 9 6 9 11c0 4 10 1.5 10 6 0 5-8.5 4.5-10 2"
        stroke="#fff8fa"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
    </svg>
  )
}
export function PanelLogo() {
  return (
    <span style={{ color: '#784c5c', font: '32px Georgia, serif', letterSpacing: '.12em' }}>
      SOMI
    </span>
  )
}
