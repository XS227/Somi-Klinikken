'use client'

import { useState } from 'react'
import { isValidReelId, reelEmbedUrl, reelUrl } from '@/lib/content/instagram'

/** Instagram lastes først etter aktivt valg (personvern). Direktelenke vises alltid. Ingen autoplay. */
export function ReelEmbed({ reelId, title }: { reelId: string; title: string }) {
  const [open, setOpen] = useState(false)
  if (!isValidReelId(reelId)) return null
  return (
    <figure
      aria-label={`Video fra SOMI Klinikken: ${title}`}
      style={{ margin: '28px 0', maxWidth: 380, border: '1px solid rgba(56,56,56,0.12)', borderRadius: 18, overflow: 'hidden', background: '#fff' }}
    >
      {open ? (
        <iframe
          src={reelEmbedUrl(reelId)}
          title={`Instagram-video: ${title}`}
          loading="lazy"
          allow="encrypted-media; fullscreen"
          referrerPolicy="strict-origin-when-cross-origin"
          style={{ width: '100%', aspectRatio: '9 / 14', minHeight: 520, border: 0, display: 'block' }}
        />
      ) : (
        <div style={{ padding: '28px 22px', display: 'grid', gap: 12, background: '#f6f1ec' }}>
          <div className="kicker">Video</div>
          <p style={{ margin: 0, fontSize: 15, lineHeight: 1.55 }}>
            Videoen ligger på Instagram. Den lastes først når du velger å vise den, og da kan Instagram sette egne
            informasjonskapsler.
          </p>
          <button type="button" className="btn btn--primary" onClick={() => setOpen(true)} aria-label={`Vis videoen: ${title}`}>
            Vis videoen
          </button>
        </div>
      )}
      <figcaption style={{ padding: '12px 22px', fontSize: 14 }}>
        <a href={reelUrl(reelId)} target="_blank" rel="noopener noreferrer" style={{ color: '#383838', textDecoration: 'underline' }}>
          Se videoen på Instagram
        </a>
      </figcaption>
    </figure>
  )
}
