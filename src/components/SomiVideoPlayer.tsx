'use client'

import { useEffect, useRef, useState } from 'react'
import type { SomiVideo } from '@/lib/content/videos'

/** Egen SOMI-videospiller: stor stående spiller med spilleliste. Ingen autoplay; lyd styres av brukeren. */
export function SomiVideoPlayer({ videos, heading, intro, compact }: { videos: SomiVideo[]; heading?: string; intro?: string; compact?: boolean }) {
  const [i, setI] = useState(0)
  const [playing, setPlaying] = useState(false)
  const [filter, setFilter] = useState<string>('Alle')
  const ref = useRef<HTMLVideoElement>(null)
  const cur = videos[i]
  const tags = ['Alle', ...Array.from(new Set(videos.map((x) => x.tag)))]

  useEffect(() => {
    const el = ref.current
    if (el && playing) void el.play().catch(() => setPlaying(false))
  }, [i]) // eslint-disable-line react-hooks/exhaustive-deps

  const toggle = () => {
    const el = ref.current
    if (!el) return
    if (el.paused) void el.play(); else el.pause()
  }
  const go = (n: number) => setI((n + videos.length) % videos.length)

  return (
    <section className={`svp${compact ? ' svp--compact' : ''}`} aria-label={heading ?? 'SOMI video'}>
      {heading && <h2 className="h2" style={{ marginBottom: 8 }}>{heading}</h2>}
      {intro && <p className="muted" style={{ margin: '0 0 20px', maxWidth: '60ch' }}>{intro}</p>}
      <div className="svp__grid">
        <div className="svp__stage">
          <div className="svp__frame">
            <video
              key={cur.id}
              ref={ref}
              src={cur.src}
              poster={cur.poster}
              playsInline
              preload={cur.poster ? 'none' : 'metadata'}
              onPlay={() => setPlaying(true)}
              onPause={() => setPlaying(false)}
              onEnded={() => { setPlaying(false); if (i < videos.length - 1) { setPlaying(true); go(i + 1) } }}
              onClick={toggle}
              tabIndex={0}
              onKeyDown={(e) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); toggle() } }}
              aria-label={cur.title}
            >
              {cur.captions && <track kind="captions" src={cur.captions} srcLang="nb" label="Norsk" default />}
            </video>
            {!playing && (
              <button type="button" className="svp__big" onClick={toggle} aria-label={`Spill av: ${cur.title}`}>
                <svg width="28" height="28" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7z" fill="currentColor" /></svg>
              </button>
            )}
          </div>
        </div>

        {(!compact || videos.length > 1) && <div className="svp__list">
          <div className="svp__tags" role="group" aria-label="Filtrer videoer">
            {tags.map((tag) => (
              <button key={tag} type="button" className={tag === filter ? 'is-on' : ''} aria-pressed={tag === filter} onClick={() => setFilter(tag)}>{tag}</button>
            ))}
          </div>
          <ul>
            {videos.map((v, n) => (filter === 'Alle' || v.tag === filter) && (
              <li key={v.id}>
                <button type="button" className={n === i ? 'is-cur' : ''} aria-current={n === i} onClick={() => { setI(n); setPlaying(true) }}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={v.poster} alt="" loading="lazy" width={72} height={128} />
                  <span><b>{v.title}</b><small>{v.tag}</small></span>
                </button>
              </li>
            ))}
          </ul>
        </div>}
      </div>
    </section>
  )
}
