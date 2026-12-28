import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Personvern og informasjonskapsler | SOMI Klinikken',
  description: 'Slik bruker SOMI Klinikken informasjonskapsler og statistikk på nettsiden, og slik endrer du valget ditt.',
  alternates: { canonical: 'https://somiklinikken.no/personvern' },
}

export default function PersonvernPage() {
  return (
    <main style={{ padding: '56px 0 78px' }}>
      <div className="container" style={{ maxWidth: 760, fontSize: 17, lineHeight: 1.75 }}>
        <h1 className="h1">Personvern og informasjonskapsler</h1>
        <p style={{ marginTop: 18 }}>SOMI Klinikken er ansvarlig for denne nettsiden. Her står det hva nettsiden lagrer når du besøker den.</p>
        <h2 className="h2" style={{ marginTop: 36 }}>Statistikk</h2>
        <p>Med samtykke teller vi også trafikkilde, sidetyper, synlig tid, videostart og klikk lokalt. Fanen husker kilden og sidetypene i opptil 30 minutter uten aktivitet. Vi lagrer summer per dag i 30 dager uten besøks-ID, behandlingsnavn eller kobling til kundekort. Et bookingklikk sier ikke om en time ble bestilt.</p>
        <p>Sier du ja, bruker vi Google Analytics for å se hvor mange som besøker sidene, og om noen klikker på booking eller telefonnummeret. Google mottar en nettleser-ID, sideadressen, enhetstype og omtrentlig sted, og kan behandle opplysningene i USA. Annonsebruk er slått av.</p>
        <p style={{ marginTop: 12 }}>Informasjonskapslene heter _ga og varer i opptil to år. Sier du nei, lastes ikke Google Analytics. Valget ditt lagres i nettleseren i 180 dager.</p>
        <p style={{ marginTop: 18 }}><button type="button" data-samtykke className="btn btn--accent" style={{ borderRadius: 999 }}>Endre valget</button></p>
        <h2 className="h2" style={{ marginTop: 36 }}>Timebestilling</h2>
        <p>Timer og gavekort bestilles hos somi.bestille.no, som har egne vilkår. Kalenderen på bookingsiden vår vises derfra.</p>
        <h2 className="h2" style={{ marginTop: 36 }}>Spørsmål</h2>
        <p>Vil du vite hva vi har lagret om deg, få noe rettet eller slettet? Skriv til <a href="mailto:post@somiklinikken.no" style={{ textDecoration: 'underline' }}>post@somiklinikken.no</a>. Du kan også klage til <a href="https://www.datatilsynet.no" style={{ textDecoration: 'underline' }}>Datatilsynet</a>.</p>
      </div>
    </main>
  )
}
