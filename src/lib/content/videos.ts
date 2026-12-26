export type SomiVideo = {
  id: string
  src: string
  poster: string
  title: string
  caption: string
  tag: 'Fra klinikken' | 'Permanent makeup' | 'Laser' | 'Hudpleie' | 'Vipper og bryn'
  href?: string
  captions?: string
}

const v = (id: string) => ({ id, src: `/v/behandling/${id}.mp4`, poster: `/img/video/${id}.webp` })

/** Alle SOMI-videoene i én spilleliste (egen SOMI-videospiller). Bildetekster/teksting legges i `captions` når VTT finnes. */
export const SOMI_VIDEOS: SomiVideo[] = [
  { ...v('open-somi-with-katarina'), title: 'Åpne SOMI med Katarina', caption: 'Et glimt fra SOMI Klinikken i Sandnes.', tag: 'Fra klinikken' },
  { ...v('lev-livet-saktere'), title: 'Lev litt saktere', caption: 'Fra SOMI Klinikken i Sandnes.', tag: 'Fra klinikken' },
  { ...v('lipblush'), title: 'Lipblush hos SOMI', caption: 'Et glimt fra en lipblush-behandling. Resultatet varierer fra person til person, og vi vurderer alltid egnethet på en konsultasjon først.', tag: 'Permanent makeup', href: '/behandlinger/permanent-makeup' },
  { ...v('lipblush-healed-2-years'), title: 'Lipblush – resultat etter to år', caption: 'Et tilhelet lipblush-resultat to år etter behandlingen, vist med kundens samtykke. Utseendet over tid avhenger av hud, pigment og pleie.', tag: 'Permanent makeup', href: '/behandlinger/permanent-makeup' },
  { ...v('soprano-ice-3-bolgelengder'), title: 'Soprano ICE og tre bølgelengder', caption: 'Slik fungerer laser hårfjerning med Soprano ICE. Vi velger innstillinger etter hud- og hårtype på konsultasjonen.', tag: 'Laser', href: '/behandlinger/laser-harfjerning' },
  { ...v('laser-harfjerning'), title: 'Laser hårfjerning', caption: 'Et kort klipp fra en laser hårfjerning-behandling hos SOMI.', tag: 'Laser', href: '/behandlinger/laser-harfjerning' },
  { ...v('laser-tattoo-removal'), title: 'Laser tatoveringsfjerning', caption: 'Slik kan en laserbehandling for tatoveringsfjerning se ut. Antall behandlinger og resultat varierer, og vi går gjennom det på konsultasjonen.', tag: 'Laser', href: '/behandlinger/laser-tattoo-removal' },
  { ...v('dyprens'), title: 'Dyprens hos SOMI', caption: 'Et glimt fra en dyprens-behandling. Vi vurderer huden din på en gratis konsultasjon før vi anbefaler behandling.', tag: 'Hudpleie', href: '/behandlinger/medisinsk-hudpleie' },
  { ...v('microneedling-season-is-up'), title: 'Microneedling hos SOMI', caption: 'Et kort klipp fra en microneedling-behandling. Book gratis konsultasjon, så ser vi på huden din sammen.', tag: 'Hudpleie', href: '/behandlinger/medisinsk-hudpleie' },
  { ...v('vippeloft'), title: 'Vippeløft', caption: 'Slik kan et vippeløft se ut hos SOMI. Resultatet avhenger av dine egne vipper.', tag: 'Vipper og bryn', href: '/behandlinger/vippeloft-sandnes' },
  { ...v('vippeloft-og-brynstyling'), title: 'Vippeløft og brynstyling', caption: 'Vippeløft kombinert med brynstyling.', tag: 'Vipper og bryn', href: '/behandlinger/vippeloft-sandnes' },
  { ...v('lashlift-farge-lashfiller'), title: 'Vippeløft med farge og lashfiller', caption: 'Slik kan vippeløft med farge og lashfiller se ut. Resultatet avhenger av dine egne vipper.', tag: 'Vipper og bryn', href: '/behandlinger/vippeloft-sandnes' },
  { ...v('brynstyling'), title: 'Brynstyling', caption: 'Brynstyling er en egen behandling for form og farge, og er noe annet enn permanent makeup.', tag: 'Vipper og bryn', href: '/behandlinger/vippeloft-sandnes' },
]
