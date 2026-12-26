import React from 'react'
import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import type { AdminViewServerProps } from 'payload'
import { clientKind, enabled, openPending, pendingCookie } from '@/lib/somi/oauth'
import { ConsentActions } from './ConsentActions'

export async function AgentConsent(props: AdminViewServerProps) {
  const { req } = props.initPageResult
  if (!req.user) redirect('/admin/login?redirect=%2Fadmin%2Fsomi-connect')
  const pending = openPending((await cookies()).get(pendingCookie)?.value)
  return (
    <main className="somi-panel">
      <section className="somi-card">
        <p className="somi-eyebrow">SOMI · PERSONLIG TILKOBLING</p>
        <h1>SOMI i {pending ? clientKind(pending.clientId) : 'ChatGPT / Claude'}</h1>
        {pending && enabled() ? (
          <>
            <p>
              Du kobler til som {req.user.name || req.user.email}. SOMI får tilgang til
              oversikten, godkjent kunnskapsbase og intern kalender med dine rettigheter. Har du
              kundetilgang, kan SOMI også hente kundekort og lagre administrative notater på dine
              vegne.
            </p>
            <p>
              Når tilkoblingen lykkes, registreres tidspunktet i fellespanelet slik at Khabat kan se
              at du er koblet til. I den første samtalen får du en personlig velkomst fra SOMI. Dere
              bruker samme interne kalender og arbeidsliste, med hver deres tilganger.
            </p>
            <p>
              Kundeopplysninger du ber SOMI hente, deles med {clientKind(pending.clientId)} i den
              aktuelle samtalen. Redaktører kan endre innhold og nettsidens priser etter
              forhåndsvisning og tydelig bekreftelse. SEO-innstillinger, utvikling og integrasjoner
              krever SETAEI-godkjenning. Agenten sender ikke nyhetsbrev.
            </p>
            <ConsentActions nonce={pending.nonce} />
          </>
        ) : (
          <>
            <p>
              Start tilkoblingen fra ChatGPT eller Claude for å godkjenne tilgang her. Tilkoblingen
              må være aktivert av administrator.
            </p>
            <ConsentActions />
          </>
        )}
      </section>
    </main>
  )
}
