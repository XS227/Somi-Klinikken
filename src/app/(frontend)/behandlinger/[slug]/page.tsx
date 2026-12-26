import styles from '@/components/ClinicPhotos.module.css'
import React from 'react'
import { notFound } from 'next/navigation'
import type { Metadata } from 'next'
import { LocalTreatmentInfo } from '@/components/LocalTreatmentInfo'
import { TreatmentVideos } from '@/components/TreatmentVideos'
import { InternalLinkList } from '@/components/InternalLinkList'
import { relatedForTreatment } from '@/lib/internalLinks'
import Image from 'next/image'
import Link from 'next/link'
import { getPayload } from 'payload'
import config from '@payload-config'
import { behandlingerData, customMetaTitles, peelingSammenligning, type BehandlingData } from '@/lib/content/behandlinger'
import { getCmsTreatmentDoc, cmsOnlyToPage } from '@/lib/somi/treatments'

type Props = { params: Promise<{ slug: string }> }

export const revalidate = 300

export function generateStaticParams() {
  return Object.keys(behandlingerData).map((slug) => ({ slug }))
}

/** Standardtekst fra koden, overstyrt av utfylte felt i CMS (redigeres i SOMI-panelet eller via SOMI). */
async function getTreatment(slug: string): Promise<(BehandlingData & { metaTitle?: string; metaDescription?: string }) | null> {
  const base = behandlingerData[slug]
  const payload = await getPayload({ config })
  const cms = await getCmsTreatmentDoc(payload, slug)
  // Utkast og arkiverte behandlinger er ikke offentlige.
  if (cms && cms.status !== 'published') return null
  if (!base) {
    // Behandling som bare finnes i CMS (opprettet via SOMI/panelet).
    return cms && cms.editable.title && cms.editable.heroDesc ? cmsOnlyToPage(cms.editable) : null
  }
  if (!cms) return base
  const { excerpt: _excerpt, ...fields } = cms.editable
  return { ...base, ...fields }
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params
  const d = await getTreatment(slug)
  if (!d) return {}
  const fixed = customMetaTitles[slug]
  const custom =
    d.metaTitle || d.metaDescription
      ? {
          title: d.metaTitle ?? fixed?.title ?? `${d.title} i Sandnes | SOMI Klinikken`,
          description: d.metaDescription ?? fixed?.description ?? d.heroDesc.slice(0, 155),
        }
      : fixed
  return {
    title: custom?.title ?? `${d.title} i Sandnes | SOMI Klinikken`,
    description: custom?.description ?? d.heroDesc.slice(0, 155),
    openGraph: {
      type: 'website',
      title: custom?.title ?? `${d.title} i Sandnes | SOMI Klinikken`,
      description: custom?.description ?? d.heroDesc,
    },
    alternates: {
      canonical: `https://somiklinikken.no/behandlinger/${slug}`,
    },
  }
}

// Resultater bilder for relevante behandlinger
const resultaterImages: Record<string, { src: string; alt: string }[]> = {
  'permanent-makeup': [
    { src: '/img/resultater/microblading-foer-etter-resultat-somi-2.webp', alt: 'Microblading resultat SOMI Klinikken Sandnes' },
    { src: '/img/resultater/permanent-makeup-bryn-resultat-somi-3.webp', alt: 'Powder Brows resultat SOMI Klinikken' },
    { src: '/img/resultater/microblading-naturlige-bryn-somi-sandnes-4.webp', alt: 'Permanent makeup naturlige bryn SOMI' },
  ],
}

export default async function BehandlingPage({ params }: Props) {
  const { slug } = await params
  const d = await getTreatment(slug)
  if (!d) notFound()

  const imgs = resultaterImages[slug] ?? []
  const related = relatedForTreatment(slug)
  let nytt: { title: string; href: string }[] = []
  try {
    const payload = await getPayload({ config })
    const res = await payload.find({
      collection: 'posts',
      where: { relatedTreatments: { contains: slug }, published: { equals: true } },
      limit: 4,
      sort: '-publishedDate',
      depth: 0,
    })
    nytt = res.docs.map((p) => ({ title: String(p.title), href: `/blogg/${p.slug}` }))
  } catch {
    // Uten database vises bare de faste lenkene
  }
  const displayTitle = slug === 'fjerning-permanent-makeup' || d.title.includes('Sandnes') ? d.title : `${d.title} i Sandnes`

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'MedicalProcedure',
    name: displayTitle,
    description: d.heroDesc,
    procedureType: 'https://schema.org/CosmeticProcedure',
    provider: {
      '@type': 'MedicalOrganization',
      name: 'SOMI Klinikken',
      address: { '@type': 'PostalAddress', streetAddress: 'Langgata 31', addressLocality: 'Sandnes', postalCode: '4306', addressCountry: 'NO' },
    },
    url: `https://somiklinikken.no/behandlinger/${slug}`,
  }

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <main style={{ paddingTop: 0, paddingBottom: 64 }}>

        {/* Hero */}
        <section style={{
          background: 'linear-gradient(135deg,#383838 0%,#4a4540 100%)',
          padding: '80px 0',
          position: 'relative',
        }}>
          <div style={{
            position: 'absolute', inset: 0,
            backgroundImage: 'url(/img/klinikk/somi-klinikken-interior-sandnes.webp)',
            backgroundSize: 'cover', backgroundPosition: 'center',
            opacity: 0.15,
          }} />
          <div className="container" style={{ position: 'relative', zIndex: 1 }}>
            <nav style={{ marginBottom: 20 }}>
              <a href="/behandlinger" style={{ color: 'rgba(255,255,255,0.7)', fontSize: 14, textDecoration: 'none' }}>
                ← Alle behandlinger
              </a>
            </nav>
            <div className="kicker" style={{ color: 'rgba(255,255,255,0.7)' }}>SOMI Klinikken Sandnes</div>
            <h1 className="h1" style={{ color: '#fff', marginTop: 10 }}>{displayTitle}</h1>
            <p style={{ color: 'rgba(255,255,255,0.82)', fontSize: 18, maxWidth: '56ch', marginTop: 14 }}>
              {d.heroDesc}
            </p>
            {d.introPoints && (
              <ul aria-label="Dette tilbyr vi ved PMU-fjerning" style={{
                display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 280px), 1fr))',
                gap: 14, maxWidth: 760, padding: 0, margin: '28px 0 0', listStyle: 'none',
              }}>
                {d.introPoints.map((point) => (
                  <li key={point.title} style={{
                    minWidth: 0, padding: '18px 20px', borderRadius: 20,
                    background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(244,227,220,0.25)',
                  }}>
                    <p style={{ color: 'rgba(255,255,255,0.85)', fontSize: 15, lineHeight: 1.65, margin: 0 }}>
                      <strong style={{ color: '#F4E3DC', fontSize: 16 }}>{point.title}</strong>{' – '}{point.description}
                    </p>
                  </li>
                ))}
              </ul>
            )}
            <div className="cta-row" style={{ marginTop: 28 }}>
              <a href="/booking" style={{
                display: 'inline-flex', alignItems: 'center', padding: '12px 22px',
                borderRadius: 999, background: '#383838', color: '#fff',
                border: 'none', fontWeight: 600, textDecoration: 'none', fontSize: 15,
              }}>
                {slug === 'harfjerning-voks-elektrolyse' ? 'Bestill time' : 'Book gratis konsultasjon'}
              </a>
              <a href={slug === 'permanent-makeup' ? '#microblading' : slug === 'harfjerning-voks-elektrolyse' ? '#brasiliansk-voksing' : '/priser'} className="btn btn--ghost">Se priser</a>
            </div>
          </div>
        </section>

        <div className="container" style={{ maxWidth: 820, marginTop: 56 }}>

          <LocalTreatmentInfo slug={slug} />

          {d.laserConsultation && d.videos ? (
            <div className="consult-video">
            <section aria-labelledby="laser-konsultasjon" style={{ marginBottom: 48, padding: 'clamp(20px,4vw,32px)', borderRadius: 24, background: '#F4E3DC', color: '#383838' }}>
              <div className="kicker">Et godt sted å starte</div>
              <h2 id="laser-konsultasjon" className="h2" style={{ marginTop: 8, marginBottom: 14 }}>Gratis konsultasjon og testskudd</h2>
              <p style={{ fontSize: 17, lineHeight: 1.75 }}>Vi vurderer huden og pigmentet sammen med deg. Hvis du ønsker, kan du få et gratis testskudd under konsultasjonen, etter behandlerens vurdering.</p>
              <p style={{ fontSize: 16, lineHeight: 1.75, marginTop: 14 }}>Under laserbehandlingen bruker vi Zimmer-kjøling. Bedøvelse er valgfritt og koster <strong>500 kr i tillegg til behandlingen</strong>. Bestill tillegget på forhånd og møt <strong>15 minutter før</strong>.</p>
              <Link href="/booking" className="btn btn--accent" style={{ marginTop: 18, borderRadius: 999 }}>Book gratis konsultasjon</Link>
            </section>
              <TreatmentVideos videos={d.videos.slice(0, 1)} />
            </div>
          ) : (
            <>
              {d.laserConsultation && (
            <section aria-labelledby="laser-konsultasjon" style={{ marginBottom: 48, padding: 'clamp(20px,4vw,32px)', borderRadius: 24, background: '#F4E3DC', color: '#383838' }}>
              <div className="kicker">Et godt sted å starte</div>
              <h2 id="laser-konsultasjon" className="h2" style={{ marginTop: 8, marginBottom: 14 }}>Gratis konsultasjon og testskudd</h2>
              <p style={{ fontSize: 17, lineHeight: 1.75 }}>Vi vurderer huden og pigmentet sammen med deg. Hvis du ønsker, kan du få et gratis testskudd under konsultasjonen, etter behandlerens vurdering.</p>
              <p style={{ fontSize: 16, lineHeight: 1.75, marginTop: 14 }}>Under laserbehandlingen bruker vi Zimmer-kjøling. Bedøvelse er valgfritt og koster <strong>500 kr i tillegg til behandlingen</strong>. Bestill tillegget på forhånd og møt <strong>15 minutter før</strong>.</p>
              <Link href="/booking" className="btn btn--accent" style={{ marginTop: 18, borderRadius: 999 }}>Book gratis konsultasjon</Link>
            </section>
              )}
              {d.videos && <TreatmentVideos rotateRight={slug === 'permanent-makeup'} videos={d.videos.slice(0, 1)} />}
            </>
          )}

          {/* Video (valgfritt) */}
          {d.video && (
            <section style={{ marginBottom: 48, display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
              <h2 className="h2" style={{ marginBottom: 16, alignSelf: 'flex-start' }}>{d.video.heading}</h2>
              <div style={{
                borderRadius: 18, overflow: 'hidden', border: '1px solid rgba(56,56,56,0.08)',
                width: '100%', maxWidth: 420,
              }}>
                <video
                  src={d.video.src}
                  controls
                  playsInline
                  preload="metadata"
                  aria-label={d.video.heading}
                  style={{ width: '100%', aspectRatio: '9/16', objectFit: 'cover', display: 'block', background: '#000' }}
                />
              </div>
              <p style={{ fontSize: 15, lineHeight: 1.7, color: '#4f4f4f', marginTop: 14, alignSelf: 'flex-start' }}>{d.video.caption}</p>
            </section>
          )}


          {/* Hva er behandlingen */}
          <section className={slug === 'permanent-makeup' || slug === 'klassisk-hudpleie' ? styles.pair : undefined} style={{ marginBottom: 48 }}>
            <div>
              <h2 className="h2" style={{ marginBottom: 16 }}>
                {slug === 'harfjerning-voks-elektrolyse'
                  ? 'Hva er forskjellen på voksing og elektrolyse?'
                  : slug === 'permanent-makeup' ? 'Hva er permanent makeup?' : `Hva er ${d.title.split('–')[0].trim().toLowerCase()}?`}
              </h2>
              <p style={{ fontSize: 17, lineHeight: 1.75 }}>{d.hvaSer}</p>
            </div>
            {slug === 'permanent-makeup' && (
              <Image src="/img/somi/brynsbehandling.webp" alt="Behandleren arbeider med kundens bryn hos SOMI" width={1067} height={1600} sizes="(max-width: 660px) 100vw, 250px" />
            )}
            {slug === 'klassisk-hudpleie' && (
              <Image src="/img/somi/hudpleieprodukter.webp" alt="Hudpleieprodukter i klinikkens hyller" width={900} height={1600} sizes="(max-width: 660px) 100vw, 250px" />
            )}
          </section>

          {/* Effektiv mot (valgfritt – vises kun for peeling-behandlinger) */}
          {d.effektMot && (
            <section style={{ marginBottom: 48, padding: '24px 28px', borderRadius: 18, background: 'rgba(237,229,221,0.4)', border: '1px solid rgba(56,56,56,0.08)' }}>
              <h2 className="h2" style={{ marginBottom: 14 }}>Behandlingen er effektiv mot:</h2>
              <ul style={{ paddingLeft: 20, display: 'grid', gap: 8, margin: 0 }}>
                {d.effektMot.map((item, i) => (
                  <li key={i} style={{ fontSize: 16, lineHeight: 1.65 }}>{item}</li>
                ))}
              </ul>
            </section>
          )}

          {/* Hvem passer det for */}
          <section style={{ marginBottom: 48, padding: '28px 32px', borderRadius: 18, background: 'rgba(237,229,221,0.4)', border: '1px solid rgba(56,56,56,0.08)' }}>
            <h2 className="h2" style={{ marginBottom: 14 }}>Hvem passer det for?</h2>
            <p style={{ fontSize: 17, lineHeight: 1.75 }}>{d.hvemPasser}</p>
          </section>

          {/* Før / etter (valgfritt) */}
          {d.beforeAfter && (
            <section style={{ marginBottom: 48 }}>
              <h2 className="h2" style={{ marginBottom: 16 }}>{d.beforeAfter.heading}</h2>
              <div style={{ borderRadius: 18, overflow: 'hidden', border: '1px solid rgba(56,56,56,0.08)' }}>
                <Image
                  src={d.beforeAfter.src}
                  alt={d.beforeAfter.alt}
                  width={1400}
                  height={1053}
                  sizes="(max-width: 820px) 100vw, 780px"
                  style={{ width: '100%', height: 'auto', display: 'block' }}
                />
              </div>
              <p style={{ fontSize: 15, lineHeight: 1.7, color: '#4f4f4f', marginTop: 14 }}>{d.beforeAfter.caption}</p>
            </section>
          )}

          {/* Fordeler (valgfritt) */}
          {d.fordeler && (
            <section style={{ marginBottom: 48, padding: '24px 28px', borderRadius: 18, background: 'rgba(221,179,179,0.06)', border: '1px solid rgba(221,179,179,0.18)' }}>
              <h2 className="h2" style={{ marginBottom: 14 }}>Fordeler</h2>
              <ul style={{ paddingLeft: 0, listStyle: 'none', display: 'grid', gap: 10, margin: 0 }}>
                {d.fordeler.map((item, i) => (
                  <li key={i} style={{ display: 'flex', gap: 10, alignItems: 'flex-start', fontSize: 16, lineHeight: 1.6 }}>
                    <span style={{ flexShrink: 0, color: '#383838', fontWeight: 700, fontSize: 18, lineHeight: 1.3 }}>✓</span>
                    {item}
                  </li>
                ))}
              </ul>
            </section>
          )}

          {/* Slik foregår behandlingen */}
          <section style={{ marginBottom: 48 }}>
            <h2 className="h2" style={{ marginBottom: 20 }}>Slik foregår behandlingen</h2>
            <ol style={{ paddingLeft: 0, listStyle: 'none', display: 'grid', gap: 14 }}>
              {d.steps.map((step, i) => (
                <li key={i} style={{ display: 'flex', gap: 16, alignItems: 'flex-start' }}>
                  <span style={{
                    flexShrink: 0, width: 32, height: 32, borderRadius: '50%',
                    background: '#383838', color: '#fff', display: 'flex',
                    alignItems: 'center', justifyContent: 'center', fontSize: 14, fontWeight: 700,
                  }}>{i + 1}</span>
                  <p style={{ margin: 0, fontSize: 16, lineHeight: 1.65, paddingTop: 4 }}>{step}</p>
                </li>
              ))}
            </ol>
          </section>

          {d.videos && d.videos.length > 1 && <TreatmentVideos rotateRight={slug === 'permanent-makeup'} videos={d.videos.slice(1)} />}

          {/* Før / Under / Etter */}
          <section style={{ marginBottom: 48 }}>
            <h2 className="h2" style={{ marginBottom: 24 }}>Forberedelse og etterpleie</h2>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(240px,1fr))', gap: 20 }}>
              <div style={{ padding: '20px 24px', borderRadius: 14, border: '1px solid rgba(56,56,56,0.08)', background: '#fff' }}>
                <h3 style={{ fontFamily: 'Georgia,serif', fontSize: 18, margin: '0 0 12px' }}>Før behandlingen</h3>
                <ul style={{ paddingLeft: 18, display: 'grid', gap: 8 }}>
                  {d.foer.map((tip, i) => (
                    <li key={i} style={{ fontSize: 15, lineHeight: 1.6 }}>{tip}</li>
                  ))}
                </ul>
              </div>
              <div style={{ padding: '20px 24px', borderRadius: 14, border: '1px solid rgba(56,56,56,0.08)', background: '#fff' }}>
                <h3 style={{ fontFamily: 'Georgia,serif', fontSize: 18, margin: '0 0 12px' }}>Under behandlingen</h3>
                <p style={{ fontSize: 15, lineHeight: 1.65, margin: 0 }}>{d.under}</p>
              </div>
              <div style={{ padding: '20px 24px', borderRadius: 14, border: '1px solid rgba(56,56,56,0.08)', background: '#fff' }}>
                <h3 style={{ fontFamily: 'Georgia,serif', fontSize: 18, margin: '0 0 12px' }}>Etter behandlingen</h3>
                <ul style={{ paddingLeft: 18, display: 'grid', gap: 8 }}>
                  {d.etter.map((tip, i) => (
                    <li key={i} style={{ fontSize: 15, lineHeight: 1.6 }}>{tip}</li>
                  ))}
                </ul>
              </div>
            </div>
          </section>

          {/* Resultater */}
          {imgs.length > 0 && (
            <section style={{ marginBottom: 48 }}>
              <h2 className="h2" style={{ marginBottom: 20 }}>Resultater</h2>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(200px,1fr))', gap: 12 }}>
                {imgs.map((img) => (
                  <div key={img.src} style={{ borderRadius: 14, overflow: 'hidden', border: '1px solid rgba(56,56,56,0.08)' }}>
                    <Image src={img.src} alt={img.alt} width={400} height={500}
                      style={{ width: '100%', height: 240, objectFit: 'cover', display: 'block' }} />
                  </div>
                ))}
              </div>
              <a href="/resultater" style={{ display: 'inline-block', marginTop: 12, fontSize: 14, color: '#383838', fontWeight: 600 }}>
                Se alle resultater →
              </a>
            </section>
          )}

          {/* Priser */}
          <section style={{ marginBottom: 48, padding: '24px 28px', borderRadius: 18, background: 'rgba(221,179,179,0.08)', border: '1px solid rgba(221,179,179,0.2)' }}>
            <h2 className="h2" style={{ marginBottom: 10 }}>Priser</h2>
            <p style={{ fontSize: 16, lineHeight: 1.65 }}>
              Se fullstendig prisliste for alle behandlinger hos SOMI Klinikken.
            </p>
            <a href="/priser" className="btn" style={{ marginTop: 14, display: 'inline-flex' }}>
              Se fullstendig prisliste →
            </a>
          </section>

          {/* FAQ */}
          <section style={{ marginBottom: 48 }}>
            <h2 className="h2" style={{ marginBottom: 24 }}>Ofte stilte spørsmål</h2>
            <div style={{ display: 'grid', gap: 14 }}>
              {d.faq.map((item, i) => (
                <div key={i} style={{ padding: '18px 22px', borderRadius: 14, border: '1px solid rgba(56,56,56,0.08)', background: '#fff' }}>
                  <h3 style={{ fontFamily: 'Georgia,serif', fontSize: 17, margin: '0 0 8px', fontWeight: 400 }}>{item.q}</h3>
                  <p style={{ fontSize: 15, lineHeight: 1.65, color: '#4f4f4f', margin: 0 }}>{item.a}</p>
                </div>
              ))}
            </div>
          </section>

          {/* Sammenligning PRX-T33 vs BioRePeel (vises når sammenligningLink er satt) */}
          {d.sammenligningLink && (
            <section style={{ marginBottom: 48, padding: '32px', borderRadius: 20, background: 'rgba(237,229,221,0.5)', border: '1px solid rgba(56,56,56,0.1)' }}>
              <h2 className="h2" style={{ marginBottom: 16 }}>{peelingSammenligning.title}</h2>
              <p style={{ fontSize: 16, lineHeight: 1.75, marginBottom: 24 }}>{peelingSammenligning.intro}</p>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(220px,1fr))', gap: 16, marginBottom: 22 }}>
                <div style={{ padding: '20px 22px', borderRadius: 14, background: '#fff', border: '1px solid rgba(56,56,56,0.08)' }}>
                  <h3 style={{ fontFamily: 'Georgia,serif', fontSize: 17, margin: '0 0 12px' }}>PRX-T33 passer best for:</h3>
                  <ul style={{ paddingLeft: 18, display: 'grid', gap: 6, marginBottom: 12 }}>
                    {peelingSammenligning.prxPasser.map((item, i) => (
                      <li key={i} style={{ fontSize: 14, lineHeight: 1.6 }}>{item}</li>
                    ))}
                  </ul>
                  <p style={{ fontSize: 13, color: '#4f4f4f', lineHeight: 1.65, margin: 0, fontStyle: 'italic' }}>
                    {peelingSammenligning.prxForklaring}
                  </p>
                </div>
                <div style={{ padding: '20px 22px', borderRadius: 14, background: '#fff', border: '1px solid rgba(56,56,56,0.08)' }}>
                  <h3 style={{ fontFamily: 'Georgia,serif', fontSize: 17, margin: '0 0 12px' }}>BioRePeel CL3 passer best for:</h3>
                  <ul style={{ paddingLeft: 18, display: 'grid', gap: 6, marginBottom: 12 }}>
                    {peelingSammenligning.biorepeelPasser.map((item, i) => (
                      <li key={i} style={{ fontSize: 14, lineHeight: 1.6 }}>{item}</li>
                    ))}
                  </ul>
                  <p style={{ fontSize: 13, color: '#4f4f4f', lineHeight: 1.65, margin: 0, fontStyle: 'italic' }}>
                    {peelingSammenligning.biorepeelForklaring}
                  </p>
                </div>
              </div>
              <p style={{ fontSize: 15, lineHeight: 1.7, marginBottom: 16 }}>{peelingSammenligning.avslutning}</p>
              <a
                href={`/behandlinger/${d.sammenligningLink.slug}`}
                style={{ color: '#383838', fontWeight: 600, fontSize: 14, textDecoration: 'none' }}
              >
                Les mer om {d.sammenligningLink.title} →
              </a>
            </section>
          )}

          {/* Internlenker: relaterte behandlinger + guider */}
          {related.treatments.length > 0 && (
            <section style={{ marginBottom: 40 }}>
              <h2 className="h2" style={{ marginBottom: 16 }}>Relaterte behandlinger</h2>
              <InternalLinkList links={related.treatments} />
            </section>
          )}
          {related.posts.length > 0 && (
            <section style={{ marginBottom: 40 }}>
              <h2 className="h2" style={{ marginBottom: 16 }}>Les mer i bloggen</h2>
              <InternalLinkList links={related.posts} />
            </section>
          )}

          {nytt.length > 0 && (
            <section style={{ marginBottom: 40 }}>
              <h2 className="h2" style={{ marginBottom: 16 }}>Nytt fra SOMI</h2>
              <InternalLinkList links={nytt.map((n) => ({ href: n.href, anchor: n.title, desc: 'Artikkel med video fra SOMI Klinikken' }))} />
            </section>
          )}

          {/* CTA bunn */}
          <div style={{
            padding: '36px 32px', borderRadius: 22,
            background: 'linear-gradient(135deg,rgba(237,229,221,0.6),rgba(221,179,179,0.12))',
            border: '1px solid rgba(221,179,179,0.2)', display: 'grid', gap: 12,
          }}>
            <div className="kicker">Klar for neste steg?</div>
            <h2 className="h2" style={{ margin: 0 }}>Book time hos SOMI Klinikken</h2>
            <p className="muted" style={{ maxWidth: '50ch' }}>
              {d.ctaText ?? 'Vi gir deg en gratis konsultasjon der vi vurderer hva som passer best for deg og svarer på alle spørsmål.'}
            </p>
            <div className="cta-row" style={{ marginTop: 6 }}>
              <a href="/booking" style={{
                display: 'inline-flex', alignItems: 'center', padding: '12px 22px',
                borderRadius: 999, background: '#383838', color: '#fff',
                border: 'none', fontWeight: 600, textDecoration: 'none', fontSize: 15,
              }}>
                Book time nå
              </a>
              <a className="btn" href="/priser">Se priser</a>
            </div>
          </div>

        </div>
      </main>
    </>
  )
}
