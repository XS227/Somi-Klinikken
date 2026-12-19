'use client'

import { useEffect, useRef, useState } from 'react'
import type { SomiVideo } from '@/lib/content/videos'

const fmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`

/** Egen SOMI-videospiller: stor stående spiller med spilleliste. Ingen autoplay; lyd styres av brukeren. */
export function SomiVideoPlayer({ videos, heading, intro, compact }: { videos: SomiVideo[]; heading?: string; intro?: string; compact?: boolean }) {
  const [i, setI] = useState(0)
  const [playing, setPlaying] = useState(false)
  const [muted, setMuted] = useState(false)
  const [t, setT] = useState(0)
  const [dur, setDur] = useState(0)
  const [filter, setFilter] = useState<string>('Alle')
  const ref = useRef<HTMLVideoElement>(null)
  const cur = videos[i]
  const tags = ['Alle', ...Array.from(new Set(videos.map((x) => x.tag)))]

  useEffect(() => {
    setT(0); setDur(0)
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
              preload="metadata"
              muted={muted}
              onPlay={() => setPlaying(true)}
              onPause={() => setPlaying(false)}
              onEnded={() => { setPlaying(false); if (i < videos.length - 1) { setPlaying(true); go(i + 1) } }}
              onTimeUpdate={(e) => setT(e.currentTarget.currentTime)}
              onLoadedMetadata={(e) => setDur(e.currentTarget.duration)}
              onClick={toggle}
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
          <div className="svp__controls">
            <button type="button" onClick={() => go(i - 1)} aria-label="Forrige video">‹</button>
            <button type="button" onClick={toggle} aria-label={playing ? 'Pause' : 'Spill av'}>{playing ? 'Pause' : 'Spill'}</button>
            <button type="button" onClick={() => go(i + 1)} aria-label="Neste video">›</button>
            <input
              type="range" min={0} max={dur || 1} step={0.1} value={t}
              onChange={(e) => { const el = ref.current; if (el) el.currentTime = Number(e.target.value) }}
              aria-label="Spol i videoen"
            />
            <span className="svp__time" aria-hidden="true">{fmt(t)} / {fmt(dur)}</span>
            <button type="button" onClick={() => setMuted((m) => !m)} aria-pressed={muted} aria-label={muted ? 'Slå på lyd' : 'Slå av lyd'}>{muted ? 'Lyd av' : 'Lyd på'}</button>
          </div>
          <div className="svp__meta">
            <div className="kicker">{cur.tag}</div>
            <strong style={{ fontFamily: 'Georgia,serif', fontSize: 20, display: 'block', marginTop: 4 }}>{cur.title}</strong>
            <p style={{ margin: '6px 0 0', fontSize: 15, lineHeight: 1.6, color: '#4f4f4f' }}>{cur.caption}</p>
            {cur.href && <a href={cur.href} style={{ display: 'inline-block', marginTop: 10, color: '#383838', textDecoration: 'underline', textUnderlineOffset: 3 }}>Les mer om behandlingen</a>}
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
