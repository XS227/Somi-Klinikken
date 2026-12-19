import React from 'react'
import type { TreatmentVideo } from '@/lib/content/behandlinger'

/** Stående (9:16) videoavspillere: kontroller, poster, playsInline og ingen forhåndslasting. */
export function TreatmentVideos({ videos, heading }: { videos: TreatmentVideo[]; heading?: string }) {
  if (!videos.length) return null
  return (
    <section style={{ marginBottom: 48 }}>
      {heading && <h2 className="h2" style={{ marginBottom: 16 }}>{heading}</h2>}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(min(100%,240px),1fr))', gap: 20 }}>
        {videos.map((v) => (
          <figure key={v.src} style={{ margin: 0, minWidth: 0 }}>
            <div style={{ borderRadius: 18, overflow: 'hidden', border: '1px solid rgba(56,56,56,0.08)', background: '#000' }}>
              <video
                controls
                playsInline
                preload="none"
                poster={v.poster}
                aria-label={v.heading}
                style={{ width: '100%', aspectRatio: '9/16', objectFit: 'cover', display: 'block' }}
              >
                <source src={v.src} type="video/mp4" />
                {v.captions && <track kind="captions" src={v.captions} srcLang="nb" label="Norsk" />}
              </video>
            </div>
            <figcaption style={{ marginTop: 10 }}>
              <strong style={{ fontFamily: 'Georgia,serif', fontSize: 16 }}>{v.heading}</strong>
              <p style={{ fontSize: 14, lineHeight: 1.6, color: '#4f4f4f', margin: '4px 0 0' }}>{v.caption}</p>
            </figcaption>
          </figure>
        ))}
      </div>
    </section>
  )
}
