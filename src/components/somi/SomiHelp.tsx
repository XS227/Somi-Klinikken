import React from 'react'
import Link from 'next/link'
import type { AdminViewServerProps } from 'payload'
import { can } from '@/lib/somi/access'

export function SomiHelp(props: AdminViewServerProps) {
  if (!can(props.initPageResult.req.user, 'panel')) return null
  return (
    <main className="somi-panel">
      <header className="somi-panel-hero">
        <div>
          <p className="somi-eyebrow">SOMI · KOM I GANG</p>
          <h1>Innhold, bilder og varsler</h1>
          <p>
            Du styrer klinikkens innhold. SETAEI godkjenner teknisk oppsett, SEO og integrasjoner.
          </p>
        </div>
      </header>
      <div className="somi-module-grid">
        <section className="somi-card">
          <h2>Dette kan du endre</h2>
          <p>
            Priser på nettsiden, tjenester, kategorier, behandlingstekster og blogg. Be SOMI om et
            forslag og kontroller forhåndsvisningen før du sier ja til lagring.
          </p>
          <p>Prisene i bookingsystemet vedlikeholdes separat.</p>
          <Link href="/admin/globals/price-list">Priser og tjenester ↗</Link>
          <br />
          <Link href="/admin/collections/posts">Blogg og arrangementer ↗</Link>
        </section>
        <section className="somi-card">
          <h2>Utvikler og SETAEI-godkjenning</h2>
          <p>
            SOMI kan foreslå temaer og bedre innhold basert på synlighetstallene. SEO-metadata,
            eksisterende URL-er, teknisk SEO, design og integrasjoner krever godkjenning fra
            SETAEI/Khabat.
          </p>
          <p>
            Be SOMI registrere ønsket. Ditt ja sender det til utvikleren; SETAEI tar deretter
            stilling til gjennomføring.
          </p>
          <Link href="/admin/collections/somi-change-requests">Se ønsker og godkjenning ↗</Link>
        </section>
        <section className="somi-card">
          <h2>Instagram og Google Bedriftsprofil</h2>
          <p>
            SOMI hjelper deg å beskrive hvilken konto/profil som skal kobles til, hvem som eier den
            og hva du ønsker å bruke den til. Send dette som et ønske til utvikleren.
          </p>
          <p>
            SETAEI godkjenner oppsettet før tilkobling eller nye tilganger gis. Ikke send passord
            eller API-nøkler i samtalen.
          </p>
          <Link href="/admin/collections/somi-change-requests/create">Be om tilkobling ↗</Link>
        </section>
        <section className="somi-card">
          <h2>Bilder fra Drive eller mobilen</h2>
          <p>
            Bruk valgte bilder fra din Drive-tilkobling i ChatGPT hvis den er tilgjengelig, eller
            last ned bildene til mobilen. Last dem deretter opp i mediebiblioteket.
          </p>
          <p>
            Legg til bildetekst, bruksområde og bekreft bruksrett og eventuelt samtykke.
            Drive-lenken kan lagres som referanse. Den starter ingen automatisk synkronisering.
          </p>
          <p>
            I bloggmodulen velger du bildet som forsidebilde. For før/etter: velg «Publiser i
            resultatgalleriet» på bildet når det er klart. Arrangementer kan publiseres som
            blogginnlegg med kategori «Arrangement».
          </p>
          <p>
            Ønsker du automatisk overføring fra Drive, registrerer SOMI det for SETAEI-godkjenning.
          </p>
          <Link href="/admin/collections/media/create">Last opp bilde ↗</Link>
        </section>
        <section className="somi-card" id="varsler">
          <h2>Pushvarsler fra ChatGPT</h2>
          <ol>
            <li>
              Åpne ChatGPT på mobilen, gå til Innstillinger → Varsler, og velg push der valget er
              tilgjengelig.
            </li>
            <li>Tillat varsler for ChatGPT i mobilens innstillinger hvis du blir spurt.</li>
            <li>
              Ønsker du en påminnelse, avtal innhold og tidspunkt med SOMI. ChatGPT må bekrefte at
              oppgaven faktisk er opprettet.
            </li>
          </ol>
          <p>
            En tilkoblet SOMI-plugin oppretter ikke automatisk varsler ved endringer i panelet.
            Slike varsler må bestilles og godkjennes av SETAEI. SOMI kan veilede, men kan ikke slå
            på mobilens tillatelser for deg.
          </p>
          <a
            href="https://help.openai.com/en/articles/10291617-scheduled-tasks-in-chatgpt"
            target="_blank"
            rel="noreferrer"
          >
            ChatGPTs veiledning for oppgaver og varsler ↗
          </a>
        </section>
      </div>
    </main>
  )
}
