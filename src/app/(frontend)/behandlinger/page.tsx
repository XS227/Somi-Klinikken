import React from 'react'
import type { Metadata } from 'next'
import { InternalLinkList } from '@/components/InternalLinkList'
import { BLOG_LINKS, PRIORITY_GUIDES } from '@/lib/internalLinks'
import { getPayload } from 'payload'
import config from '@payload-config'
import { TreatmentSearch } from '@/components/TreatmentSearch'
import { getCmsExcerpts, getCmsOnlyTreatments, getHiddenTreatmentSlugs } from '@/lib/somi/treatments'

export const revalidate = 300

export const metadata: Metadata = {
  title: 'Behandlinger i Sandnes | Bryn, vippeløft og hudpleie – SOMI',
  description:
    'Finn behandling hos SOMI Klinikken i Sandnes: microblading, bryn, vippeløft, hudpleie, voksing og laser. Les om alternativer, sammenlign priser og book time.',
  openGraph: {
    type: 'website',
    title: 'Behandlinger – SOMI Klinikken Sandnes',
    description: 'Alle behandlinger hos SOMI Klinikken – PRX-T33, BioRePeel, microblading, laser, hudpleie og mer.',
  },
  alternates: {
    canonical: 'https://somiklinikken.no/behandlinger',
  },
}

type TreatmentCategory = {
  slug: string
  title: string
  desc: string
  icon: string
  comingSoon?: boolean
}

const categories: TreatmentCategory[] = [
  {
    slug: 'gratis-konsultasjon',
    title: 'Gratis konsultasjon',
    desc: 'Kom innom for en uforpliktende prat. Vi vurderer din hudtype, anbefaler behandling og svarer på alle spørsmål.',
    icon: '☕',
  },
  {
    slug: 'prx-t33',
    title: 'PRX-T33 Biorevitalisering',
    desc: 'Gi huden nytt liv uten nåler. Strammer opp, gir glød og stimulerer kollagen – minimal nedetid.',
    icon: '✨',
  },
  {
    slug: 'biorepeel-cl3',
    title: 'BioRePeel CL3 Peeling',
    desc: 'Skånsom medisinsk peeling med eksfoliering og biostimulering. Passer alle hudtyper – også sensitiv hud.',
    icon: '🌸',
  },
  {
    slug: 'laser-tattoo-removal',
    title: 'Laser tatoveringsfjerning',
    desc: 'Individuelt tilpasset laserbehandling med Zimmer-kjøling. Gratis konsultasjon og mulighet for gratis testskudd.',
    icon: '⚡',
  },
  {
    slug: 'fjerning-permanent-makeup',
    title: 'Fjerning av permanent makeup (PMU)',
    desc: 'Vurdering av gammel PMU, microblading og powder brows. Laserfjerning av bryn med gratis konsultasjon og mulighet for gratis testskudd.',
    icon: '◌',
  },
  {
    slug: 'permanent-makeup',
    title: 'Microblading og permanent makeup',
    desc: 'Microblading, Powder Brows, Lipblush og Eyeliner – naturlige resultater tilpasset deg.',
    icon: '✨',
  },
  {
    slug: 'injeksjonsbehandlinger',
    title: 'Injeksjonsbehandlinger',
    desc: 'Naturlig foryngelse med erfaren behandler og gratis konsultasjon alltid inkludert.',
    icon: '💉',
  },
  {
    slug: 'profhilo',
    title: 'Profhilo®',
    desc: 'Dyp fukt, bedre elastisitet og naturlig glød – uten å tilføre volum eller endre ansiktstrekk.',
    icon: '◌',
  },
  {
    slug: 'biostimulatorer',
    title: 'Biostimulatorer',
    desc: 'Ny behandlingskategori hos SOMI. Informasjon om behandlingene og priser publiseres snart.',
    icon: '✨',
    comingSoon: true,
  },
  {
    slug: 'laser-harfjerning',
    title: 'Laser hårfjerning',
    desc: 'Permanent og effektiv hårfjerning med Arianna som sertifisert laserspesialist.',
    icon: '🔬',
  },
  {
    slug: 'medisinsk-hudpleie',
    title: 'Medisinsk hudpleie',
    desc: 'PRX-T33, microneedling, peel og dyprengjøring – dokumenterte resultater.',
    icon: '🔬',
  },
  {
    slug: 'klassisk-hudpleie',
    title: 'Klassisk hudpleie',
    desc: 'Skreddersydde ansiktsbehandlinger med Dermalogica – for alle hudtyper.',
    icon: '🌿',
  },
  {
    slug: 'harfjerning-voks-elektrolyse',
    title: 'Brasiliansk voksing og annen hårfjerning',
    desc: 'Se priser for brasiliansk voksing, kombinasjoner med andre områder og informasjon om elektrolyse.',
    icon: '✂️',
  },
]

export default async function BehandlingerPage() {
  const payload = await getPayload({ config })
  const excerpts = await getCmsExcerpts(payload)
  // Skjul utkast/arkiverte, og vis publiserte behandlinger som bare finnes i CMS.
  const hidden = await getHiddenTreatmentSlugs(payload)
  const cmsOnly = await getCmsOnlyTreatments(payload, categories.map((c) => c.slug))
  const visible: TreatmentCategory[] = [
    ...categories.filter((c) => !hidden.has(c.slug)),
    ...cmsOnly
      .filter((t) => t.editable.title)
      .map((t) => ({
        slug: t.slug,
        title: t.editable.title as string,
        desc: t.editable.excerpt || t.editable.heroDesc || '',
        icon: '✨',
      })),
  ]
  return (
    <main style={{ paddingTop: 48, paddingBottom: 64 }}>
      <div className="container">

        <header style={{ marginBottom: 40 }}>
          <div className="kicker">Behandlinger</div>
          <h1 className="h1" style={{ marginTop: 8 }}>Finn riktig behandling</h1>
          <p className="muted" style={{ marginTop: 12, maxWidth: '64ch' }}>
            Velg en kategori under for å lese mer om behandlingen, hva du kan forvente og
            hvordan vi jobber. Priser finner du på{' '}
            <a href="/priser" style={{ color: '#383838', textDecoration: 'underline' }}>prissiden</a>.
          </p>
          <div style={{display:'flex',gap:10,flexWrap:'wrap',marginTop:18}}>
            <a className="btn btn--primary" href="/booking">Book time hos SOMI</a>
            <a href="/behandlinger/vippeloft-sandnes" style={{display:'inline-flex',alignItems:'center',padding:'10px 18px',border:'1px solid #d6adb3',borderRadius:999,color:'#4b4145',textDecoration:'none'}}>Vippeløft i Sandnes · Se pris og behandling</a>
          </div>
        </header>

        <TreatmentSearch />

        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 420px), 1fr))',
          gap: 16,
        }}>
          {visible.map((cat) => {
            const cardStyle = {
              display: 'grid',
              gap: 10,
              padding: '24px 26px',
              borderRadius: 18,
              background: '#fff',
              border: '1px solid rgba(56,56,56,0.08)',
              boxShadow: '0 8px 22px rgba(0,0,0,0.04)',
              textDecoration: 'none',
              color: 'inherit',
              transition: 'transform 180ms ease, border-color 180ms ease, box-shadow 180ms ease',
              alignContent: 'start',
            } as const

            const cardContent = (
              <>
                {cat.comingSoon && (
                  <span style={{
                    width: 'fit-content',
                    padding: '5px 9px',
                    borderRadius: 999,
                    background: 'rgba(221,179,179,0.10)',
                    color: '#383838',
                    fontSize: 11,
                    fontWeight: 700,
                    letterSpacing: '.04em',
                    textTransform: 'uppercase',
                  }}>
                    Kommer snart
                  </span>
                )}
                <strong style={{ fontFamily: 'Georgia,serif', fontSize: 19, lineHeight: 1.25 }}>
                  {cat.title}
                </strong>
                <p style={{ fontSize: 14, color: 'rgba(56,56,56,0.68)', lineHeight: 1.55, margin: 0 }}>
                  {excerpts[cat.slug] ?? cat.desc}
                </p>
                <span style={{ fontSize: 13, color: '#383838', fontWeight: 600, marginTop: 4 }}>
                  {cat.comingSoon ? 'Mer informasjon kommer' : 'Les mer →'}
                </span>
              </>
            )

            if (cat.comingSoon) {
              return (
                <div key={cat.slug} data-treatment-card data-search={`${cat.title} ${cat.desc}`} style={{ ...cardStyle, opacity: 0.92 }}>
                  {cardContent}
                </div>
              )
            }

            return (
              <a key={cat.slug} href={`/behandlinger/${cat.slug}`} data-treatment-card data-search={`${cat.title} ${cat.desc}`} style={cardStyle}>
                {cardContent}
              </a>
            )
          })}
        </div>

        <section style={{ marginTop: 48 }}>
          <h2 className="h2" style={{ marginBottom: 8 }}>Guider fra bloggen</h2>
          <p className="muted" style={{ marginBottom: 16, fontSize: 14 }}>
            Usikker på valget? Disse artiklene hjelper deg å sammenligne behandlingene.
          </p>
          <InternalLinkList links={PRIORITY_GUIDES.map((g) => BLOG_LINKS[g])} />
        </section>

        <div style={{
          marginTop: 48, padding: '28px 24px', borderRadius: 18,
          background: 'rgba(237,229,221,0.5)', border: '1px solid rgba(56,56,56,0.08)',
          display: 'flex', gap: 16, alignItems: 'center', flexWrap: 'wrap',
        }}>
          <div style={{ flex: 1 }}>
            <strong style={{ fontFamily: 'Georgia,serif', fontSize: 18 }}>Usikker på hva som passer?</strong>
            <p className="muted" style={{ margin: '6px 0 0', fontSize: 14 }}>
              Book en gratis konsultasjon så hjelper vi deg.
            </p>
          </div>
          <a className="btn btn--primary" href="/booking">Book gratis konsultasjon</a>
        </div>

      </div>
    </main>
  )
}
