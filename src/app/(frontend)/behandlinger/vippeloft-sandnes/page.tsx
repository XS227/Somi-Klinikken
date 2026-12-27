import type { Metadata } from 'next'
import Link from 'next/link'
import { TreatmentVideos } from '@/components/TreatmentVideos'
import { InternalLinkList } from '@/components/InternalLinkList'
import { relatedForTreatment } from '@/lib/internalLinks'
import type { TreatmentVideo } from '@/lib/content/behandlinger'

export const metadata: Metadata = {
  title: 'Vippeløft i Sandnes – Pris 1 140 kr | SOMI Klinikken',
  description: 'Vippeløft i Sandnes hos SOMI Klinikken. Vippeløft med farge og lashfiller: 1 140 kr, ca. 1 time. Se alternativer for bryn og vipper, og book time online.',
  alternates: { canonical: 'https://somiklinikken.no/behandlinger/vippeloft-sandnes' },
  openGraph: { title: 'Vippeløft i Sandnes | SOMI Klinikken', description: 'Se pris, varighet og kombinasjoner for bryn og vippeløft hos SOMI Klinikken i Sandnes.' },
}

const choices = [
  {name:'Vippeløft inkl. farge og lashfiller',duration:'1 time',price:'1 140 kr'},
  {name:'Browlamination + vippeløft, inkl. farge',duration:'1 time 30 min',price:'1 690 kr'},
  {name:'Brynstyling (form, farge, voks) + vippeløft inkl. farge',duration:'1 time 15 min',price:'1 480 kr'},
]

const videos: TreatmentVideo[] = [
  { src: '/v/behandling/vippeloft.mp4', poster: '/img/video/vippeloft.webp', heading: 'Vippeløft', caption: 'Slik kan et vippeløft se ut hos SOMI. Resultatet avhenger av dine egne vipper.' },
  { src: '/v/behandling/vippeloft-og-brynstyling.mp4', poster: '/img/video/vippeloft-og-brynstyling.webp', heading: 'Vippeløft og brynstyling', caption: 'Vippeløft kombinert med brynstyling. Se kombinasjonene og prisene under.' },
  { src: '/v/behandling/lashlift-farge-lashfiller.mp4', poster: '/img/video/lashlift-farge-lashfiller.webp', heading: 'Vippeløft med farge og lashfiller', caption: 'Slik kan vippeløft med farge og lashfiller se ut. Resultatet avhenger av dine egne vipper.' },
  { src: '/v/behandling/brynstyling.mp4', poster: '/img/video/brynstyling.webp', heading: 'Brynstyling', caption: 'Brynstyling er en egen behandling for form og farge, og er noe annet enn permanent makeup. Du kan kombinere den med vippeløft.' },
]

export default function VippeloftSandnes() {
  return <main style={{background:'#fdf9f7',padding:'56px 0 78px'}}>
    <div className="container" style={{maxWidth:990}}>
      <p className="kicker">Bryn og vipper · Langgata 31, Sandnes</p>
      <h1 className="h1" style={{marginTop:12}}>Vippeløft i Sandnes</h1>
      <p style={{fontSize:18,lineHeight:1.7,maxWidth:740,color:'#4e484c'}}>Ønsker du et naturlig løft av dine egne vipper? Hos SOMI Klinikken kan du bestille vippeløft med farge og lashfiller, eller kombinere behandlingen med brynstyling. Se priser og varighet før du velger.</p>
      <div style={{display:'flex',flexWrap:'wrap',gap:12,marginTop:24}}>
        <Link className="btn btn--primary" href="/booking">Book vippeløft</Link>
        <Link href="/priser" style={{padding:'12px 20px',border:'1px solid #d4b3bc',borderRadius:40,textDecoration:'none',color:'#59464d'}}>Se alle priser</Link>
      </div>
      <section style={{marginTop:44}}>
        <h2 className="h2">Velg behandlingen som passer deg</h2>
        <p style={{color:'#5c5559'}}>Prisene er hentet fra SOMIs publiserte prisliste. Ledige timer og gjeldende pris bekreftes i bookingsystemet.</p>
        <div style={{display:'grid',gap:12,marginTop:18}}>
          {choices.map(c=><div key={c.name} style={{background:'#fff',padding:22,borderRadius:18,border:'1px solid #e8dce0',display:'flex',justifyContent:'space-between',gap:20,flexWrap:'wrap'}}>
            <div><h3 style={{margin:0,fontSize:18}}>{c.name}</h3><p style={{margin:'5px 0 0',color:'#78676e'}}>{c.duration}</p></div>
            <div style={{fontWeight:700,fontSize:18,whiteSpace:'nowrap'}}>{c.price}</div>
          </div>)}
        </div>
      </section>
      <div style={{marginTop:44}}><TreatmentVideos videos={videos} /></div>
      <section style={{marginTop:44,padding:25,background:'#f4e3dc',borderRadius:18}}>
        <h2 className="h2" style={{marginTop:0}}>Spørsmål før du bestiller?</h2>
        <p style={{lineHeight:1.7}}>Velg behandlingen i kalenderen, eller kontakt SOMI hvis du ønsker hjelp til å finne riktig kombinasjon. Resultat og egnethet avhenger av dine egne vipper og behov.</p>
        <div style={{display:'flex',gap:14,flexWrap:'wrap',marginTop:14}}>
          <Link className="btn btn--primary" href="/booking">Se ledige timer</Link>
          <a href="tel:+4792939171" style={{display:'inline-flex',alignItems:'center',fontWeight:700,color:'#473a3e'}}>Ring 929 39 171</a>
        </div>
      </section>
      <section style={{marginTop:44}}>
        <h2 className="h2" style={{marginBottom:18}}>Andre behandlinger</h2>
        <InternalLinkList links={relatedForTreatment('vippeloft-sandnes').treatments} />
      </section>
      <p style={{marginTop:24}}><Link href="/behandlinger" style={{textDecoration:'underline'}}>Alle behandlinger hos SOMI</Link></p>
    </div>
  </main>
}
