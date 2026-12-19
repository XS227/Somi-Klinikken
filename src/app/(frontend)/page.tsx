import Receptionist from '@/components/Receptionist'
import React from 'react'
import { fallbackPostImage } from '@/lib/content/postImage'
import type { Metadata } from 'next'
import { PRIORITY_TREATMENTS, TREATMENT_LINKS } from '@/lib/internalLinks'
import Image from 'next/image'
import { getPayload } from 'payload'
import config from '@payload-config'
import './styles.css'

export const metadata: Metadata = {
  title: 'SOMI Klinikken | Hudklinikk i Sandnes – hudpleie, bryn og laser',
  description:
    'Besøk SOMI Klinikken i Langgata 31 i Sandnes. Se priser for hudpleie, microblading, brasiliansk voksing og laser, eller bestill en gratis konsultasjon.',
  openGraph: {
    type: 'website',
    siteName: 'SOMI Klinikken',
    url: 'https://somiklinikken.no/',
    title: 'SOMI Klinikken – hudklinikk i Sandnes',
    description:
      'Medisinsk hudpleie, laser, bryn og vipper og permanent makeup i Langgata 31, Sandnes. Gratis konsultasjon.',
    images: ['/img/brand/logo.png'],
  },
  alternates: {
    canonical: 'https://somiklinikken.no/',
  },
}

export const revalidate = 60

const BOOKING_URL = '/booking'

const website = {
  '@context': 'https://schema.org',
  '@type': 'WebSite',
  name: 'SOMI Klinikken',
  alternateName: 'SOMI',
  url: 'https://somiklinikken.no/',
  inLanguage: 'nb-NO',
}

// Mest ettersøkt i Sandnes (Search Console 26.06–25.09.2026) – hver intensjon får én tydelig landingsside.
const topCategories: {
  title: string
  desc: string
  href: string
  cta: string
  img: string
  video?: string
  poster?: string
  alt: string
}[] = [
  { title: 'hudpleie', desc: 'Medisinsk hudpleie, Dermalogica, PRX-T33 og BioRePeel', href: '/behandlinger/medisinsk-hudpleie', cta: 'se hudpleie', img: '/img/kategorier/hudpleie.webp', video: '/v/kort/hudpleie.mp4', poster: '/img/kategorier/hudpleie-poster.webp', alt: 'Hudpleie hos SOMI Klinikken i Sandnes' },
  { title: 'tatovering', desc: 'Laser tatoveringsfjerning med gratis konsultasjon', href: '/behandlinger/laser-tattoo-removal', cta: 'fjern tatovering', img: '/img/kategorier/tatoveringsfjerning.webp', video: '/v/kort/tatovering.mp4', poster: '/img/kategorier/tatovering-poster.webp', alt: 'Laser tatoveringsfjerning i Sandnes' },
  { title: 'laser', desc: 'Varig hårfjerning med laserspesialist', href: '/behandlinger/laser-harfjerning', cta: 'se laser hårfjerning', img: '/img/kategorier/laser-harfjerning.webp', video: '/v/kort/laser.mp4', poster: '/img/kategorier/laser-poster.webp', alt: 'Laser hårfjerning i Sandnes' },
  { title: 'bryn', desc: 'Microblading, powderbrows og brynstyling', href: '/behandlinger/permanent-makeup', cta: 'se bryn', img: '/img/kategorier/bryn.webp', video: '/v/kort/bryn.mp4', poster: '/img/kategorier/bryn-poster.webp', alt: 'Microblading og powderbrows i Sandnes' },
  { title: 'vipper', desc: 'Vippeløft og brynlaminering', href: '/behandlinger/vippeloft-sandnes', cta: 'se vippeløft', img: '/img/kategorier/permanent-makeup.webp', video: '/v/kort/vipper.mp4', poster: '/img/kategorier/vipper-poster.webp', alt: 'Vippeløft i Sandnes' },
  { title: 'injeksjoner', desc: 'Rynkebehandling og filler med naturlig uttrykk', href: '/behandlinger/injeksjonsbehandlinger', cta: 'se injeksjoner', img: '/img/kategorier/injeksjoner.webp', alt: 'Injeksjonsbehandlinger i Sandnes' },
]

const faqs = [
  { q: 'Hvor ligger SOMI Klinikken?', a: 'Vi holder til i Langgata 31, 4306 Sandnes, i sentrum av Sandnes.' },
  { q: 'Hvordan bestiller jeg time?', a: 'Du bestiller time online på bookingsiden vår, eller ringer oss på +47 929 39 171.' },
  { q: 'Tilbyr dere gratis konsultasjon?', a: 'Ja. På en gratis konsultasjon ser vi på huden eller området sammen med deg og snakker om hva du ønsker og hva du kan forvente, uten at du trenger å ha bestemt deg for en behandling.' },
  { q: 'Hvilke behandlinger tilbyr SOMI Klinikken?', a: 'Medisinsk og klassisk hudpleie, laser tatoveringsfjerning, laser hårfjerning, bryn og vipper med microblading, powderbrows og vippeløft, permanent makeup, fjerning av permanent makeup og injeksjonsbehandlinger.' },
]

const faqJsonLd = {
  '@context': 'https://schema.org',
  '@type': 'FAQPage',
  mainEntity: faqs.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })),
}

// Fallback reviews – vises hvis Google Places API ikke er konfigurert
const fallbackReviews = [
  { author: 'Silje M.', text: 'Jeg ble tatt godt imot og fikk tydelige råd hele veien. Resultatet ser naturlig og veldig pent ut. Anbefaler SOMI Klinikken til alle!', stars: 5 },
  { author: 'Kristine L.', text: 'Rolig atmosfære, høy profesjonalitet og veldig god oppfølging etter behandling. Katarina er utrolig dyktig!', stars: 5 },
  { author: 'Thomas A.', text: 'SOMI er nøye, hyggelige og forklarer alt på en trygg måte. Anbefales på det varmeste. Har brukt klinikken i over to år.', stars: 5 },
  { author: 'Anne G.', text: 'Veldig profesjonelt team og hyggelig atmosfære. Jeg fikk god forklaring, og følte meg trygg hele veien gjennom behandlingen.', stars: 5 },
]

const pageScript = `
(function(){
  // Blog slider arrows
  var slider=document.querySelector('[data-blog-slider]');
  var prev=document.querySelector('[data-blog-prev]');
  var next=document.querySelector('[data-blog-next]');
  if(slider&&prev&&next){
    var step=function(){return Math.max(260,Math.round(slider.clientWidth*0.84));};
    prev.addEventListener('click',function(){slider.scrollBy({left:-step(),behavior:'smooth'});});
    next.addEventListener('click',function(){slider.scrollBy({left:step(),behavior:'smooth'});});
  }
  // Kategorikort: fade inn én gang
  var grid=document.querySelector('[data-cat-grid]');
  if(grid&&'IntersectionObserver' in window){var io=new IntersectionObserver(function(es){es.forEach(function(e){if(e.isIntersecting){e.target.classList.add('is-in');io.unobserve(e.target);}});},{threshold:0.1});io.observe(grid);}else if(grid){grid.classList.add('is-in');}
  // Parallax + motion
  var motionEls=document.querySelectorAll('[data-motion-media]');
  var band=document.querySelector('[data-parallax-band]');
  function updateMotion(){
    motionEls.forEach(function(el,idx){
      var r=el.getBoundingClientRect();
      var d=(window.innerHeight*0.55-r.top)*0.04;
      el.style.setProperty('--motion-y',Math.max(-18,Math.min(18,d+idx*2)).toFixed(1)+'px');
    });
    if(band){
      var r=band.getBoundingClientRect();
      var dist=(window.innerHeight/2)-(r.top+r.height/2);
      band.style.setProperty('--parallax-y',(50+Math.max(-14,Math.min(14,dist*0.03)))+'%');
    }
  }
  window.addEventListener('scroll',updateMotion,{passive:true});
  window.addEventListener('resize',updateMotion);
  updateMotion();
})();
`

function formatDate(dateStr: string | null | undefined) {
  if (!dateStr) return ''
  return new Date(dateStr).toLocaleDateString('nb-NO', { month: 'short', day: 'numeric', year: 'numeric' })
}

export default async function HomePage() {
  // Fetch blog posts and homepage global from Payload
  let blogPosts: { id: string; title: string; slug: string; excerpt?: string | null; publishedDate?: string | null; featuredImage?: { url?: string | null } | null; category?: string | null; relatedTreatments?: string[] | null }[] = []
  let heroTagline = 'SOMI Klinikken · Langgata 31, Sandnes'
  let heroSubtitle = 'Medisinsk hudpleie, laser, bryn og vipper med presisjon og naturlig uttrykk. Book time online eller start med en gratis konsultasjon.'
  try {
    const payload = await getPayload({ config })
    const [postsResult, homepageGlobal] = await Promise.all([
      payload.find({ collection: 'posts', where: { published: { not_equals: false } }, limit: 6, sort: '-publishedDate', depth: 1 }),
      payload.findGlobal({ slug: 'homepage', depth: 0 }).catch(() => null),
    ])
    blogPosts = postsResult.docs as typeof blogPosts
    if (homepageGlobal) {
      const hp = homepageGlobal as { heroTagline?: string; heroSubtitle?: string }
      if (hp.heroTagline) heroTagline = hp.heroTagline
      if (hp.heroSubtitle) heroSubtitle = hp.heroSubtitle
    }
  } catch {
    // globals/posts not yet available
  }

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(website) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd) }} />
      <main>

        {/* ── 1. Hero – stående video (mobil: full bredde, desktop: ramme ved siden av teksten) ── */}
        <section className="hero hero--video hero--portrait">
          <video
            className="hero-video-bg hero-portrait-bg"
            src="/v/somi-klinikken-interior-hero.mp4"
            poster="/img/klinikk/somi-klinikken-interior-poster.webp"
            autoPlay
            muted
            loop
            playsInline
            preload="metadata"
            aria-hidden="true"
          />
          <div className="hero-video-overlay" aria-hidden="true" />
          <div className="hero-snow" aria-hidden="true" />
          <div className="container hero-portrait-grid">
            <div className="hero-video-content reveal">
              <div className="kicker">{heroTagline}</div>
              <h1 className="h1">Hudklinikk i Sandnes – hudpleie, laser og permanent makeup</h1>
              <p>{heroSubtitle}</p>
              <div className="cta-row">
                <a className="btn btn--accent" href={BOOKING_URL}>Book time</a>
                <a className="btn btn--ghost" href="/behandlinger/gratis-konsultasjon">Gratis konsultasjon</a>
              </div>
              <ul className="hero-trust" aria-label="Hvorfor SOMI">
                <li>5.0 på Google</li>
                <li>Over 13 års erfaring</li>
                <li>Autorisert helsepersonell</li>
              </ul>
            </div>
          </div>
        </section>

        {/* ── Quick shortcuts – SVG icons ───────────────────────── */}
        <section className="section section--tight" style={{ paddingTop: 28, paddingBottom: 28 }}>
          <div className="container">
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: 12 }}>

              {/* PRISER */}
              <a href="/priser" className="shortcut-card" style={{
                display: 'grid', alignContent: 'center', justifyItems: 'center', gap: 8,
                padding: '20px 14px', borderRadius: 12, background: '#fff',
                border: '1px solid #E8E6E4', boxShadow: '0 8px 22px rgba(0,0,0,0.04)',
                textDecoration: 'none', color: 'inherit',
              }}>
                <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="#DDB3B3" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M20.59 13.41l-7.17 7.17a2 2 0 01-2.83 0L2 12V2h10l8.59 8.59a2 2 0 010 2.82z"/>
                  <line x1="7" y1="7" x2="7.01" y2="7"/>
                </svg>
                <strong style={{ fontFamily: 'Georgia,serif', fontSize: 15, letterSpacing: '0.05em' }}>PRISER</strong>
                <span style={{ fontSize: 12, color: 'rgba(56,56,56,.6)' }}>Se alle priser</span>
              </a>

              {/* BOOKING */}
              <a href={BOOKING_URL} style={{
                display: 'grid', alignContent: 'center', justifyItems: 'center', gap: 8,
                padding: '20px 14px', borderRadius: 12, background: 'rgba(92,92,92,0.94)',
                border: '1px solid rgba(56,56,56,0.25)', boxShadow: '0 8px 22px rgba(0,0,0,0.08)',
                textDecoration: 'none', color: '#fff', transition: 'transform 180ms ease',
              }}>
                <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="#ffffff" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <rect x="3" y="4" width="18" height="18" rx="2" ry="2"/>
                  <line x1="16" y1="2" x2="16" y2="6"/>
                  <line x1="8" y1="2" x2="8" y2="6"/>
                  <line x1="3" y1="10" x2="21" y2="10"/>
                </svg>
                <strong style={{ fontFamily: 'Georgia,serif', fontSize: 15, letterSpacing: '0.05em' }}>BOOKING</strong>
                <span style={{ fontSize: 12, color: 'rgba(255,255,255,.7)' }}>Book time online</span>
              </a>

              {/* GAVEKORT */}
              <a href="/gavekort" className="shortcut-card" style={{
                display: 'grid', alignContent: 'center', justifyItems: 'center', gap: 8,
                padding: '20px 14px', borderRadius: 12, background: '#fff',
                border: '1px solid #E8E6E4', boxShadow: '0 8px 22px rgba(0,0,0,0.04)',
                textDecoration: 'none', color: 'inherit',
              }}>
                <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="#DDB3B3" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <polyline points="20 12 20 22 4 22 4 12"/>
                  <rect x="2" y="7" width="20" height="5"/>
                  <line x1="12" y1="22" x2="12" y2="7"/>
                  <path d="M12 7H7.5a2.5 2.5 0 010-5C11 2 12 7 12 7z"/>
                  <path d="M12 7h4.5a2.5 2.5 0 000-5C13 2 12 7 12 7z"/>
                </svg>
                <strong style={{ fontFamily: 'Georgia,serif', fontSize: 15, letterSpacing: '0.05em' }}>GAVEKORT</strong>
                <span style={{ fontSize: 12, color: 'rgba(56,56,56,.6)' }}>Send et gavekort</span>
              </a>

            </div>
          </div>
        </section>

        {/* ── 2. Mest ettersøkt – kort med bevegelse, stående format ───────── */}
        <section className="section section--tight">
          <div className="container">
            <div className="reveal">
              <div className="kicker">Behandlinger i Sandnes</div>
              <h2 className="h2" style={{ marginTop: 8 }}>Hva kan vi hjelpe deg med?</h2>
            </div>
            <div className="cat-grid" data-cat-grid>
              {topCategories.slice(0, 3).map((c, i) => (
                <a key={c.href} href={c.href} className="cat-card" style={{ transitionDelay: `${(i % 3) * 120}ms` }}>
                  {c.video ? (
                    <video className="cat-media" src={c.video} poster={c.poster} autoPlay muted loop playsInline preload="none" aria-hidden="true" />
                  ) : (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img className="cat-media" src={c.img} alt={c.alt} loading="lazy" width={1000} height={666} />
                  )}
                  <span className="cat-overlay" aria-hidden="true" />
                  <h3 className="cat-name">{c.title}</h3>
                  <span className="cat-desc">{c.desc}</span>
                  <span className="cat-btn">{c.cta}</span>
                </a>
              ))}
            </div>
            <p style={{ marginTop: 20, fontSize: 14, lineHeight: 1.8, color: 'rgba(56,56,56,.7)', maxWidth: '72ch' }}>
              Se også behandlingene våre i Sandnes:{' '}
              {PRIORITY_TREATMENTS.map((s, i) => (
                <React.Fragment key={s}>
                  {i > 0 && (i === PRIORITY_TREATMENTS.length - 1 ? ' og ' : ', ')}
                  <a href={TREATMENT_LINKS[s].href} style={{ color: '#383838', textDecoration: 'underline', textUnderlineOffset: 3 }}>
                    {TREATMENT_LINKS[s].anchor}
                  </a>
                </React.Fragment>
              ))}
              .
            </p>
            <div className="cta-row" style={{ marginTop: 20 }}>
              <a className="btn" href="/behandlinger">Alle behandlinger</a>
              <a className="btn" href="/priser">Se priser</a>
              <a className="btn btn--accent" href={BOOKING_URL}>Book time</a>
            </div>
          </div>
        </section>

        {/* ── 3. Resultater ─────────────────────────────────────────────── */}
        <section className="section section--tight">
          <div className="container">
            <div className="reveal" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 12 }}>
              <h2 className="h2">Resultater fra klinikken</h2>
              <a href="/resultater" style={{ fontSize: 14, color: '#383838', fontWeight: 600, whiteSpace: 'nowrap' }}>Se alle →</a>
            </div>
            <div className="results-grid">
              {[
                { src: '/img/resultater/microblading-naturlige-bryn-somi-sandnes-4.webp', alt: 'Microblading – naturlige bryn hos SOMI Klinikken i Sandnes' },
                { src: '/img/resultater/laser-tattoofjerning-for-etter-2-behandlinger-somi-klinikken-sandnes.webp', alt: 'Laser tatoveringsfjerning – før og etter to behandlinger i Sandnes' },
                { src: '/img/resultater/pmu-permanent-makeup-resultat-somi-sandnes-1.webp', alt: 'Permanent makeup – resultat hos SOMI Klinikken i Sandnes' },
              ].map((r) => (
                // eslint-disable-next-line @next/next/no-img-element
                <img key={r.src} className="results-img" src={r.src} alt={r.alt} loading="lazy" width={800} height={1000} />
              ))}
            </div>
          </div>
        </section>

        {/* ── Google Anmeldelser ────────────────────────────────────── */}
        <section className="section section--tight google-reviews" aria-label="Google anmeldelser">
          <div className="container">
            <div className="reviews-wrap reveal">
              <div className="reviews-head">
                <div>
                  <div className="kicker">Google anmeldelser</div>
                  <h2 className="h2" style={{ margin: '10px 0 0' }}>Kundene våre gir oss topp score</h2>
                </div>
                <div className="reviews-rating" aria-label="5 av 5 stjerner på Google">
                  <div className="stars" aria-hidden="true">
                    ★ ★ ★ ★ ★ <span className="score">5.0 på Google</span>
                  </div>
                  <p className="muted" style={{ margin: 0 }}>
                    Basert på verifiserte anmeldelser på Google Maps.
                  </p>
                </div>
              </div>

              <div className="review-grid">
                {fallbackReviews.map((r, i) => (
                  <div className="review-card" key={i}>
                    <div className="stars" aria-hidden="true">★ ★ ★ ★ ★</div>
                    <p>{r.text}</p>
                    <p className="who">{r.author}</p>
                  </div>
                ))}
              </div>

              <div>
                <a
                  className="btn btn--primary"
                  target="_blank"
                  rel="noopener noreferrer"
                  href="https://maps.app.goo.gl/9qHxGotoAzbhiWdq6"
                >
                  Se alle anmeldelser på Google
                </a>
              </div>
            </div>
          </div>
        </section>

        {/* ── 3. Team SOMI – bilde venstre, tekst høyre ─────────── */}
        <section className="section section--tight">
          <div className="container reveal">
            <h2 className="h2">TEAM SOMI</h2>

            {/* Katarina – stor, bilde venstre */}
            <div className="team-card-main" style={{
              display: 'grid',
              gridTemplateColumns: '280px 1fr',
              gap: 32, alignItems: 'center',
              marginTop: 28,
              background: '#fff', border: '1px solid rgba(56,56,56,0.08)',
              borderRadius: 18, padding: 24, boxShadow: '0 8px 22px rgba(0,0,0,0.03)',
            }}>
              <div style={{ flexShrink: 0 }}>
                <Image
                  src="/img/team/katarina-hammer-permanent-makeup-somi-klinikken.webp"
                  alt="Katarina Hammer – eier og permanent makeup artist hos SOMI Klinikken i Sandnes"
                  width={280}
                  height={360}
                  sizes="280px"
                  style={{ width: 280, height: 360, objectFit: 'cover', borderRadius: 12, display: 'block' }}
                  priority
                />
              </div>
              <div style={{ display: 'grid', gap: 10 }}>
                <h3 style={{ fontFamily: 'Georgia,serif', fontSize: 24, margin: 0 }}>Katarina Hammer</h3>
                <p className="role" style={{ color: 'rgba(56,56,56,0.72)', fontSize: 14, letterSpacing: '0.02em', margin: 0 }}>
                  Eier og daglig leder · Permanent makeup
                </p>
                <p style={{ fontSize: 15, lineHeight: 1.65, color: '#4f4f4f', margin: 0 }}>
                  Katarina Hammer er eier og daglig leder av Somi Klinikken AS, med over 13 års
                  erfaring innen permanent makeup. Hun er kjent for presis teknikk og naturlige,
                  harmoniske resultater.
                </p>
                <p style={{ fontSize: 15, lineHeight: 1.65, color: '#4f4f4f', margin: 0 }}>
                  For Katarina handler faget om å forsterke det naturlige med balanse, helhet og et
                  tidløst uttrykk – where simplicity meets precision.
                </p>
              </div>
            </div>

            {/* Emma og Arianna – kortformat, bilde venstre */}
            <div className="team-cards-pair" style={{
              display: 'grid', gridTemplateColumns: 'repeat(2,1fr)',
              gap: 16, marginTop: 16,
            }}>
              {[
                {
                  src: '/img/team/emma-hudpleier-dermalogica-somi-klinikken.webp',
                  alt: 'Emma – hudpleier og Dermalogica Expert hos SOMI Klinikken i Sandnes',
                  name: 'Emma',
                  role: 'Hudpleier · Dermalogica Expert',
                  bio: 'Utdannet hudpleier med videreutdanning som Dermalogica Expert. Tilpasser behandlinger etter hver kundes behov med fokus på hudhelse og naturlige resultater.',
                },
                {
                  src: '/img/team/arianna-laserspesialist-somi-klinikken.webp',
                  alt: 'Arianna – autorisert helsepersonell og laserspesialist hos SOMI Klinikken',
                  name: 'Arianna',
                  role: 'Autorisert helsepersonell · Laserspesialist',
                  bio: 'Autorisert helsepersonell med videreutdanning som laserspesialist. Arbeider etter høye standarder med fokus på presisjon og trygge, skreddersydde behandlinger.',
                },
              ].map((m) => (
                <div key={m.name} className="team-card-sm" style={{
                  display: 'grid', gridTemplateColumns: '220px 1fr',
                  gap: 20, alignItems: 'center',
                  background: '#fff', border: '1px solid rgba(56,56,56,0.08)',
                  borderRadius: 18, padding: 20, boxShadow: '0 8px 22px rgba(0,0,0,0.03)',
                }}>
                  <Image
                    src={m.src}
                    alt={m.alt}
                    width={220}
                    height={280}
                    sizes="220px"
                    style={{ width: 220, height: 280, objectFit: 'cover', borderRadius: 12, display: 'block' }}
                  />
                  <div style={{ display: 'grid', gap: 8 }}>
                    <h3 style={{ fontFamily: 'Georgia,serif', fontSize: 20, margin: 0 }}>{m.name}</h3>
                    <p style={{ color: 'rgba(56,56,56,0.72)', fontSize: 13, letterSpacing: '0.02em', margin: 0 }}>{m.role}</p>
                    <p style={{ fontSize: 14, lineHeight: 1.6, color: '#4f4f4f', margin: 0 }}>{m.bio}</p>
                  </div>
                </div>
              ))}
            </div>

            <div className="cta-row" style={{ marginTop: 24 }}>
              <a className="btn" href="/team">Les mer om teamet</a>
              <a className="btn btn--accent" href={BOOKING_URL}>Book konsultasjon</a>
            </div>
          </div>
        </section>

        {/* ── About ─────────────────────────────────────────────────── */}
        <section className="section section--tight">
          <div className="container about-grid">
            <div className="about-image reveal">
              <div className="about-arch" data-motion-media>
                <video
                  src="/v/somi-klinikken-interior.mp4"
                  autoPlay
                  muted
                  loop
                  playsInline
                  preload="metadata"
                  poster="/img/klinikk/somi-klinikken-interior-sandnes.webp"
                  aria-label="Interiørvideo fra SOMI Klinikken i Sandnes"
                  style={{ width: '100%', aspectRatio: '4/5', objectFit: 'cover', borderRadius: 14, display: 'block' }}
                />
              </div>
            </div>
            <div className="about-copy reveal">
              <h2 className="h2">Faglig trygghet i rolige omgivelser</h2>
              <p className="muted">
                SOMI kombinerer dokumenterte metoder med personlig vurdering, slik at du får riktig
                behandling for dine behov.
              </p>
              <p className="muted" style={{ marginTop: '14px' }}>
                Vi prioriterer tydelig informasjon, høy hygiene og et naturlig resultat som
                harmonerer med ansiktet ditt.
              </p>
              <div className="cta-row" style={{ marginTop: '28px' }}>
                <a className="btn" href="/team">Møt teamet</a>
                <a className="btn btn--accent" href={BOOKING_URL}>Book time</a>
              </div>
            </div>
          </div>
        </section>

        {/* ── Nytt fra SOMI – stående kort (4:5), skalerer for både bilde og Reel-miniatyr ── */}
        <section className="section section--tight">
          <div className="container">
            <div className="reveal" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 12 }}>
              <h2 className="h2">Nytt fra SOMI</h2>
              <a href="/blogg" style={{ fontSize: 14, color: '#383838', fontWeight: 600, whiteSpace: 'nowrap' }}>Se alle →</a>
            </div>
            <div className="blog-shell">
              <button className="blog-arrow" type="button" data-blog-prev aria-label="Forrige innlegg">←</button>
              <div className="blog-slider blog-slider--portrait" aria-label="Siste blogginnlegg" data-blog-slider>
                {blogPosts.length > 0 ? (
                  blogPosts.map((post) => (
                    <article key={post.id} className="blog-card blog-card--portrait">
                      <a className="blog-card-media" href={`/blogg/${post.slug}`} tabIndex={-1} aria-hidden="true">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={post.featuredImage?.url ?? fallbackPostImage(post)} alt="" loading="lazy" />
                      </a>
                      <div className="blog-card-body">
                        {post.publishedDate && <p className="blog-card-date">{formatDate(post.publishedDate)}</p>}
                        <h3><a href={`/blogg/${post.slug}`}>{post.title}</a></h3>
                        {post.excerpt && (
                          <p className="muted">{post.excerpt.slice(0, 110)}{post.excerpt.length > 110 ? '…' : ''}</p>
                        )}
                      </div>
                    </article>
                  ))
                ) : (
                  [
                    { title: 'Microblading: før og etter behandling', desc: 'Forberedelser og etterpleie for best resultat.', slug: 'microblading-sandnes' },
                    { title: 'Permanent Makeup – naturlige bryn', desc: 'Microblading vs. Powder Brows – hva passer deg?', slug: 'permanent-makeup-naturlige-bryn' },
                    { title: 'Laser hårfjerning i Sandnes', desc: 'Permanent løsning med Arianna som spesialist.', slug: 'laser-harfjerning-sandnes' },
                    { title: 'Fjern tatovering med laser', desc: 'Saline og laser tattoo removal i Sandnes.', slug: 'laser-tattoo-removal-sandnes' },
                    { title: 'Injeksjonsbehandlinger', desc: 'Naturlig foryngelse med erfaren behandler.', slug: 'injeksjonsbehandlinger-sandnes' },
                    { title: 'Hudpleie med Dermalogica', desc: 'Emma som Dermalogica Expert i Sandnes.', slug: 'hudpleie-dermalogica-sandnes' },
                  ].map((c) => (
                    <article key={c.slug} className="blog-card blog-card--portrait">
                      <div className="blog-card-body">
                        <h3><a href={`/blogg/${c.slug}`}>{c.title}</a></h3>
                        <p className="muted">{c.desc}</p>
                      </div>
                    </article>
                  ))
                )}
              </div>
              <button className="blog-arrow" type="button" data-blog-next aria-label="Neste innlegg">→</button>
            </div>
          </div>
        </section>

        {/* ── Vanlige spørsmål (FAQPage JSON-LD) ───────────────────────── */}
        <section className="section section--tight" aria-labelledby="faq-title">
          <div className="container" style={{ maxWidth: 820 }}>
            <h2 className="h2" id="faq-title">Vanlige spørsmål</h2>
            <div className="faq-list">
              {faqs.map((f) => (
                <details key={f.q} className="faq-item">
                  <summary>{f.q}</summary>
                  <p>{f.a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        {/* ── Contact info ──────────────────────────────────────────── */}
        <section className="section section--tight">
          <div className="container">
            <div style={{
              display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(220px,1fr))',
              gap: 16, background: '#fff', border: '1px solid rgba(56,56,56,0.08)',
              borderRadius: 22, padding: 32, boxShadow: '0 10px 28px rgba(0,0,0,0.04)',
            }}>
              <div style={{ display: 'grid', gap: 6 }}>
                <div className="kicker">Telefon</div>
                <a href="tel:+4792939171" style={{ fontFamily: 'Georgia,serif', fontSize: 22, color: 'inherit', textDecoration: 'none' }}>
                  +47 929 39 171
                </a>
              </div>
              <div style={{ display: 'grid', gap: 6 }}>
                <div className="kicker">E-post</div>
                <a href="mailto:post@somiklinikken.no" style={{ fontFamily: 'Georgia,serif', fontSize: 22, color: 'inherit', textDecoration: 'none' }}>
                  post@somiklinikken.no
                </a>
              </div>
              <div style={{ display: 'grid', gap: 6 }}>
                <div className="kicker">Adresse</div>
                <a
                  href="https://www.google.com/maps?q=Langgata+31,+4306+Sandnes"
                  target="_blank"
                  rel="noopener"
                  style={{ fontFamily: 'Georgia,serif', fontSize: 22, color: 'inherit', textDecoration: 'none' }}
                >
                  Langgata 31<br />4306 Sandnes
                </a>
              </div>
              <div style={{ display: 'grid', gap: 10, alignContent: 'end' }}>
                <a className="btn btn--accent" href={BOOKING_URL}>Book time</a>
                <a className="btn" href="https://www.google.com/maps?q=Langgata+31,+4306+Sandnes" target="_blank" rel="noopener">Veibeskrivelse</a>
              </div>
            </div>
          </div>
        </section>

      </main>
      <Receptionist />

      <script dangerouslySetInnerHTML={{ __html: pageScript }} />
    </>
  )
}
