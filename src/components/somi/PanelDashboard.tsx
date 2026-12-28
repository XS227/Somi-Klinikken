import React from 'react'
import Link from 'next/link'
import type { AdminViewServerProps } from 'payload'
import { panelOverview } from '@/lib/somi/overview'
import { can, roleLabels } from '@/lib/somi/access'
import { AgentWorkspace } from './AgentWorkspace'
import { NotificationHelp } from './NotificationHelp'

const date = (value: string | null | undefined) =>
  value
    ? new Intl.DateTimeFormat('nb-NO', {
        day: 'numeric',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
        timeZone: 'Europe/Oslo',
      }).format(new Date(value))
    : 'Ingen frist'
const statusLabels: Record<string, string> = {
  available: 'Tilgjengelig',
  configured: 'Konfigurert',
  needs_setup: 'Krever oppsett',
  external: 'Eksternt system',
}

export async function PanelDashboard(props: AdminViewServerProps) {
  const { req } = props.initPageResult
  if (!req.user || !can(req.user, 'panel')) return null
  const data = await panelOverview({ payload: req.payload, user: req.user })
  return (
    <main className="somi-panel">
      <header className="somi-panel-hero">
        <div>
          <p className="somi-eyebrow">SOMI KLINIKKEN · {roleLabels[req.user.role]}</p>
          <h1>SOMI-panelet</h1>
          <p>
            Hei, {req.user.name || req.user.email}. Her samler vi klinikkens innhold, oppfølging og
            planer.
          </p>
        </div>
        <a href="#somi-agent" className="somi-primary">
          Åpne SOMI <span aria-hidden>↗</span>
        </a>
      </header>
      <div className="somi-stats" aria-label="Nøkkeltall">
        <Link href="/admin/collections/somi-tasks">
          <strong>{data.counts.tasks}</strong>
          <span>Åpne oppgaver</span>
        </Link>
        <Link href="/admin/collections/somi-calendar">
          <strong>{data.counts.calendar}</strong>
          <span>Kommende oppføringer</span>
        </Link>
        <div>
          <strong>{data.counts.treatments}</strong>
          <span>Behandlinger i CMS</span>
        </div>
        {data.counts.customers !== null && (
          <Link href="/admin/collections/somi-customers">
            <strong>{data.counts.customers}</strong>
            <span>Kundekort</span>
          </Link>
        )}
      </div>
      {data.connections && data.connections.length > 0 && (
        <section className="somi-card">
          <h2>Medarbeidere koblet til SOMI</h2>
          <ul className="somi-work-list">
            {data.connections.map((c) => (
              <li key={c.userId}>
                <Link href={`/admin/collections/users/${c.userId}`}>{c.name}</Link>
                <small>
                  Første tilkobling: {date(c.firstConnectedAt)} · {c.client}
                </small>
              </li>
            ))}
          </ul>
        </section>
      )}
      <section className="somi-section">
        <div className="somi-section-heading">
          <h2>Din arbeidsflate</h2>
          <span>Moduler tilpasset rollen din</span>
        </div>
        <div className="somi-module-grid">
          {data.modules
            .filter((m) => m.id !== 'agent')
            .map((m, i) => (
              <article className="somi-card" key={m.id}>
                <span className="somi-card-number">{String(i + 1).padStart(2, '0')}</span>
                <h3>{m.label}</h3>
                <p>{m.description}</p>
                <div className="somi-card-links">
                  {m.links.map((l) => (
                    <Link key={l.href} href={l.href} prefetch={false}>
                      {l.label} <span aria-hidden>↗</span>
                    </Link>
                  ))}
                </div>
              </article>
            ))}
        </div>
      </section>
      <div className="somi-work-grid">
        <section className="somi-card">
          <div className="somi-section-heading">
            <h2>Arbeidslisten</h2>
            {can(req.user, 'calendar') && (
              <Link href="/admin/collections/somi-tasks/create">Ny oppgave +</Link>
            )}
          </div>
          {data.tasks.length ? (
            <ul className="somi-work-list">
              {data.tasks.map((t) => (
                <li key={t.id}>
                  <Link href={`/admin/collections/somi-tasks/${t.id}`}>{t.title}</Link>
                  <small>{date(t.dueAt)}</small>
                </li>
              ))}
            </ul>
          ) : (
            <p>Ingen åpne oppgaver. Opprett en oppgave når noe skal følges opp.</p>
          )}
        </section>
        <section className="somi-card">
          <div className="somi-section-heading">
            <h2>Kalender</h2>
            {can(req.user, 'calendar') && (
              <Link href="/admin/collections/somi-calendar/create">Ny oppføring +</Link>
            )}
          </div>
          {data.calendar.length ? (
            <ul className="somi-work-list">
              {data.calendar.map((t) => (
                <li key={t.id}>
                  <Link href={`/admin/collections/somi-calendar/${t.id}`}>{t.title}</Link>
                  <small>{date(t.startsAt)} · norsk tid</small>
                </li>
              ))}
            </ul>
          ) : (
            <p>Ingen kommende møter eller frister. Behandlingsavtaler ligger i bookingsystemet.</p>
          )}
        </section>
      </div>
      <AgentWorkspace customerAccess={can(req.user, 'customers')} />
      <NotificationHelp userId={String(req.user.id)} />
      {can(req.user, 'settings') && (
        <section className="somi-section">
          <div className="somi-section-heading">
            <h2>Besøk i dag</h2>
            <span>{data.visits?.day} · Norsk tid · Med samtykke</span>
          </div>
          <p>Hver handling telles én gang per sidevisning. Bookingklikk viser interesse. Bekreftede timer ser du i bookingsystemet.</p>
          {!data.visits ? <p>Statistikken er utilgjengelig nå.</p> :
            !data.visits.groups.length ? <p>Ingen registrerte besøk ennå.</p> :
            <div className="somi-integration-grid">
              {data.visits.groups.map(({key, counts}) => (
                <article className="somi-card" key={key}>
                  <h3>{key}</h3>
                  {Object.entries(counts).map(([label, count]) => <p key={label}>{label} <strong>{count}</strong></p>)}
                </article>
              ))}
            </div>}
          {!!data.visits?.navigation.length && (
            <details><summary>Videre navigasjon</summary>
              {data.visits.navigation.map(([path, count]) => <p key={path}>{path} · {count}</p>)}
            </details>
          )}
        </section>
      )}
      <section className="somi-section">
        <div className="somi-section-heading">
          <h2>Tilkoblinger</h2>
          <span>Konfigurert betyr at oppsett finnes, ikke at forbindelsen er testet.</span>
        </div>
        <div className="somi-integration-grid">
          {data.integrations.map((i) => (
            <article className="somi-card" key={i.id}>
              <span className={`somi-badge somi-badge-${i.status}`}>{statusLabels[i.status]}</span>
              <h3>{i.label}</h3>
              <p>{i.detail}</p>
            </article>
          ))}
        </div>
      </section>
      <footer className="somi-panel-footer">
        SOMI Klinikken × SETAEI <span>Intern arbeidsflate</span>
      </footer>
    </main>
  )
}
