'use client'
import React, { useState } from 'react'

type ResultItem = {
  id?: string
  title?: string
  question?: string
  answer?: string
  excerpt?: string
  url?: string
  name?: string
}
type Result = {
  message?: string
  items?: ResultItem[]
  customer?: { id: string; name: string; email?: string; phone?: string }
  notes?: { note: string; createdAt: string }[]
}

export function AgentWorkspace({ customerAccess }: { customerAccess: boolean }) {
  const [tool, setTool] = useState('faq_search')
  const [query, setQuery] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [result, setResult] = useState<Result | null>(null)
  async function run(name: string, args: Record<string, string>) {
    setBusy(true)
    setError('')
    setResult(null)
    try {
      const response = await fetch('/api/somi/agent', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Somi-Panel': '1' },
        body: JSON.stringify({ tool: name, arguments: args }),
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'Kunne ikke hente svar.')
      if (name === 'panel_overview')
        setResult({
          message: `Du har ${data.result.counts.tasks} åpne oppgaver og ${data.result.counts.calendar} kommende kalenderoppføringer.`,
          items: data.result.tasks,
        })
      else if (name === 'find_customer')
        setResult({
          items: data.result.matches,
          message: data.result.matches.length
            ? 'Velg riktig kunde før du åpner kundekortet.'
            : 'Ingen kunder funnet.',
        })
      else if (name === 'get_customer')
        setResult({ customer: data.result.customer, notes: data.result.notes })
      else
        setResult({
          items: data.result,
          message: data.result.length
            ? undefined
            : 'Ingen treff. Prøv et annet søkeord eller legg til godkjent innhold i kunnskapsbasen.',
        })
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Noe gikk galt.')
    } finally {
      setBusy(false)
    }
  }
  return (
    <section className="somi-agent" id="somi-agent" aria-labelledby="somi-agent-title">
      <div className="somi-agent-intro">
        <span className="somi-agent-mark" aria-hidden>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/branding/logo/logo-transparent-450px.png" alt="" width={36} height={36} />
        </span>
        <p className="somi-eyebrow">DIN INTERNE ASSISTENT</p>
        <h2 id="somi-agent-title">Hei, jeg er SOMI.</h2>
        <p>Jeg finner godkjente svar, behandlinger og det som venter i arbeidslisten din.</p>
        <button type="button" disabled={busy} onClick={() => run('panel_overview', {})}>
          Hva venter på oss?
        </button>
        <small>
          Jeg bruker klinikkens egne data. Tekster og utsendelser godkjennes av en medarbeider.
        </small>
      </div>
      <div className="somi-agent-work">
        <form
          onSubmit={(e) => {
            e.preventDefault()
            run(tool, query.trim() ? { query: query.trim() } : {})
          }}
        >
          <label htmlFor="somi-tool">Hva vil du finne?</label>
          <select
            id="somi-tool"
            value={tool}
            onChange={(e) => {
              setTool(e.target.value)
              setResult(null)
            }}
          >
            <option value="faq_search">Spørsmål og svar</option>
            <option value="search_treatments">Behandlinger</option>
            {customerAccess && <option value="find_customer">Kundesøk</option>}
          </select>
          <label htmlFor="somi-query">Søkeord</label>
          <div className="somi-search">
            <input
              id="somi-query"
              value={query}
              maxLength={200}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Skriv et navn eller tema"
              required={tool === 'find_customer'}
              minLength={tool === 'find_customer' ? 2 : undefined}
            />
            <button type="submit" disabled={busy}>
              {busy ? 'Henter …' : 'Finn'}
            </button>
          </div>
        </form>
        <div className="somi-agent-results" aria-live="polite" aria-busy={busy}>
          {error && <p role="alert">{error}</p>}
          {result?.message && <p>{result.message}</p>}
          {result?.items?.map((item, index) => (
            <article key={item.id || index}>
              <h3>{item.question || item.title || item.name}</h3>
              {item.answer && <p>{item.answer}</p>}
              {item.excerpt && <p>{item.excerpt}</p>}
              {item.url?.startsWith('/behandlinger/') && <a href={item.url}>Se behandling ↗</a>}
              {item.name && item.id && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => run('get_customer', { customer_id: item.id! })}
                >
                  Åpne kundekort
                </button>
              )}
            </article>
          ))}
          {result?.customer && (
            <article>
              <h3>{result.customer.name}</h3>
              <p>
                {result.customer.email}
                <br />
                {result.customer.phone}
              </p>
              <a href={`/admin/collections/somi-customers/${result.customer.id}`}>
                Åpne i kunderegisteret ↗
              </a>
              {result.notes?.map((note, index) => (
                <p key={index}>{note.note}</p>
              ))}
            </article>
          )}
          {!result && !busy && !error && (
            <p>Velg et område og søk. SOMI viser svar fra innholdet som er tilgjengelig for deg.</p>
          )}
        </div>
      </div>
    </section>
  )
}
