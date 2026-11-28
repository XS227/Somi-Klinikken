import React from 'react'
import Link from 'next/link'
import type { AdminViewServerProps } from 'payload'
import { can } from '@/lib/somi/access'
import { loadSeo, type SeoSnapshot } from '@/lib/somi/seo'

const nb = new Intl.NumberFormat('nb-NO')
const nb1 = new Intl.NumberFormat('nb-NO', { maximumFractionDigits: 1, minimumFractionDigits: 1 })
const day = (v: string) =>
  new Intl.DateTimeFormat('nb-NO', { day: 'numeric', month: 'short', timeZone: 'Europe/Oslo' }).format(
    new Date(v),
  )
const stamp = (v: string) =>
  new Intl.DateTimeFormat('nb-NO', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Europe/Oslo',
  }).format(new Date(v))
const pos = (v: number | null | undefined) => (v == null ? '–' : nb1.format(v))

function Change({ value, unit, invert }: { value: number | null; unit: string; invert?: boolean }) {
  if (value == null || Number.isNaN(value)) return <small className="somi-seo-change">–</small>
  // positionChange from the publisher is previous − current, so positive is better everywhere.
  const good = invert ? value < 0 : value > 0
  const flat = Math.abs(value) < 0.05
  const sign = value > 0 ? '+' : value < 0 ? '−' : ''
  return (
    <small className={`somi-seo-change ${flat ? '' : good ? 'is-up' : 'is-down'}`}>
      {sign}
      {nb1.format(Math.abs(value))}
      {unit} mot forrige 28 dager
    </small>
  )
}

function DailyChart({ daily }: { daily: SeoSnapshot['daily'] }) {
  if (!daily.length) return null
  const max = Math.max(1, ...daily.map((d) => d.clicks))
  const w = 100 / daily.length
  return (
    <figure className="somi-seo-chart" aria-label="Klikk fra Google per dag">
      <svg viewBox="0 0 100 40" preserveAspectRatio="none" role="img">
        {daily.map((d, i) => {
          const h = (d.clicks / max) * 36
          return (
            <rect key={d.date} x={i * w + w * 0.15} y={40 - h} width={w * 0.7} height={h} rx={0.6}>
              <title>{`${day(d.date)}: ${nb.format(d.clicks)} klikk, ${nb.format(d.impressions)} visninger`}</title>
            </rect>
          )
        })}
      </svg>
      <figcaption>
        <span>{day(daily[0].date)}</span>
        <span>Klikk per dag · høyeste {nb.format(max)}</span>
        <span>{day(daily[daily.length - 1].date)}</span>
      </figcaption>
    </figure>
  )
}

export async function SeoView(props: AdminViewServerProps) {
  const { req } = props.initPageResult
  if (!req.user || !can(req.user, 'panel')) return null
  const result = await loadSeo()
  return (
    <main className="somi-panel somi-seo">
      <header className="somi-panel-hero">
        <div>
          <p className="somi-eyebrow">SOMI-PANELET · SEO OG GOOGLE</p>
          <h1>Synlighet i Google</h1>
          <p>
            Hvordan somiklinikken.no blir funnet i Google-søk. Tallene hentes automatisk fra Google
            Search Console hver halvtime.
          </p>
        </div>
        <Link href="/admin" className="somi-primary">
          ← Til oversikten
        </Link>
      </header>
      {!result.ok ? (
        <section className="somi-card">
          <h2>SEO-data er ikke tilgjengelig</h2>
          <p>{result.reason} Kontakt SETAEI.</p>
        </section>
      ) : (
        <SeoBody data={result.data} ageMinutes={result.ageMinutes} />
      )}
    </main>
  )
}

function SeoBody({ data: d, ageMinutes }: { data: SeoSnapshot; ageMinutes: number }) {
  const c = d.comparison
  const movers = [...(d.rankingMovers?.up || []).slice(0, 5)]
  const down = (d.rankingMovers?.down || []).slice(0, 5)
  return (
    <>
      <p className="somi-seo-meta">
        Periode {day(d.period.from)}–{day(d.period.to)} · siste dag med data {day(d.latestDay)} ·
        hentet fra Google {stamp(d.lastSync)}
        {ageMinutes > 120 ? ' · ⚠ oppdateringen er forsinket' : ''}
      </p>
      <div className="somi-stats somi-seo-kpis" aria-label="Nøkkeltall siste 28 dager">
        <div>
          <strong>{nb.format(d.metrics.clicks)}</strong>
          <span>Klikk fra Google</span>
          <Change value={c.clicksChangePct} unit=" %" />
        </div>
        <div>
          <strong>{nb.format(d.metrics.impressions)}</strong>
          <span>Visninger i søk</span>
          <Change value={c.impressionsChangePct} unit=" %" />
        </div>
        <div>
          <strong>{nb1.format(d.metrics.ctr)} %</strong>
          <span>Klikkrate (CTR)</span>
          <Change value={c.ctrChangePoints} unit=" pp" />
        </div>
        <div>
          <strong>{pos(d.metrics.position)}</strong>
          <span>Snittposisjon</span>
          <Change value={c.positionChange} unit=" plasser" />
        </div>
      </div>

      <DailyChart daily={d.daily} />

      <section className="somi-section">
        <div className="somi-section-heading">
          <h2>Prioriterte behandlinger</h2>
          <span>Søkene SOMI ønsker å bli funnet på</span>
        </div>
        <div className="somi-seo-table-wrap">
          <table className="somi-seo-table">
            <thead>
              <tr>
                <th>Behandling</th>
                <th>Søk</th>
                <th>Posisjon</th>
                <th>Klikk</th>
                <th>Visninger</th>
              </tr>
            </thead>
            <tbody>
              {d.focus.map((f) => (
                <tr key={f.order}>
                  <td>
                    <a href={f.page} target="_blank" rel="noreferrer">
                      {f.name}
                    </a>
                  </td>
                  <td>{f.query}</td>
                  <td>{f.position == null ? <em>{f.dataState}</em> : pos(f.position)}</td>
                  <td>{f.clicks ?? '–'}</td>
                  <td>{f.impressions ?? '–'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {d.actions?.length > 0 && (
        <section className="somi-section">
          <div className="somi-section-heading">
            <h2>Anbefalte neste steg</h2>
            <span>Basert på søkedataene. Endringer gjøres etter avtale.</span>
          </div>
          <div className="somi-integration-grid">
            {d.actions.map((a) => (
              <article className="somi-card" key={a.title}>
                <span className="somi-badge somi-badge-configured">{a.type}</span>
                <h3>{a.title}</h3>
                <p>{a.why}</p>
                {a.url && (
                  <a href={a.url} target="_blank" rel="noreferrer">
                    Se siden →
                  </a>
                )}
              </article>
            ))}
          </div>
        </section>
      )}

      <div className="somi-work-grid">
        <section className="somi-card">
          <h2>Steget mest opp</h2>
          {movers.length ? (
            <ul className="somi-seo-movers">
              {movers.map((m) => (
                <li key={m.item}>
                  <span>{m.item}</span>
                  <small className="is-up">
                    {pos(m.pos_prev)} → {pos(m.pos_now)}
                  </small>
                </li>
              ))}
            </ul>
          ) : (
            <p>Ingen store endringer.</p>
          )}
        </section>
        <section className="somi-card">
          <h2>Falt mest</h2>
          {down.length ? (
            <ul className="somi-seo-movers">
              {down.map((m) => (
                <li key={m.item}>
                  <span>{m.item}</span>
                  <small className="is-down">
                    {pos(m.pos_prev)} → {pos(m.pos_now)}
                  </small>
                </li>
              ))}
            </ul>
          ) : (
            <p>Ingen store endringer.</p>
          )}
        </section>
      </div>

      <section className="somi-section">
        <div className="somi-section-heading">
          <h2>Søkeord</h2>
          <span>De 30 søkene med flest visninger</span>
        </div>
        <div className="somi-seo-table-wrap">
          <table className="somi-seo-table">
            <thead>
              <tr>
                <th>Søk</th>
                <th>Klikk</th>
                <th>Visninger</th>
                <th>CTR</th>
                <th>Posisjon</th>
              </tr>
            </thead>
            <tbody>
              {[...d.keywords]
                .sort((a, b) => b.impressions - a.impressions)
                .slice(0, 30)
                .map((k) => (
                  <tr key={k.query}>
                    <td>{k.query}</td>
                    <td>{nb.format(k.clicks)}</td>
                    <td>{nb.format(k.impressions)}</td>
                    <td>{k.ctr == null ? '–' : `${nb1.format(k.ctr)} %`}</td>
                    <td>{pos(k.position)}</td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="somi-section">
        <div className="somi-section-heading">
          <h2>Sider</h2>
          <span>Sidene som får flest klikk fra Google</span>
        </div>
        <div className="somi-seo-table-wrap">
          <table className="somi-seo-table">
            <thead>
              <tr>
                <th>Side</th>
                <th>Klikk</th>
                <th>Visninger</th>
                <th>Posisjon</th>
              </tr>
            </thead>
            <tbody>
              {d.pages.slice(0, 15).map((p) => (
                <tr key={p.url}>
                  <td>
                    <a href={p.url} target="_blank" rel="noreferrer">
                      {p.url}
                    </a>
                  </td>
                  <td>{nb.format(p.clicks)}</td>
                  <td>{nb.format(p.impressions)}</td>
                  <td>{pos(p.position)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <p className="somi-seo-note">{d.disclaimer}</p>
    </>
  )
}
