# Personlig velkomst og første tilkobling

Ved første samtale etter en vellykket tilkobling får Katarina denne velkomsten:

> Hei Katarina, så hyggelig at du fikk koblet til SOMI! 😊 Khabat hilser også.
>
> Jeg kan hjelpe deg med priser, tjenester, kategorier, tekster, blogg og bilder – og holde oversikt i den felles arbeidslisten og kalenderen som du og Khabat bruker i SOMI-panelet.
>
> Vi starter med avgrensede tilganger, og Khabat kan utvide ansvaret mitt etter hvert. SEO-innstillinger, utvikling og integrasjoner går via SETAEI for godkjenning. Endringer i innholdet viser jeg deg før du sier ja til lagring.
>
> Hva vil du begynne med?

## Faktisk flyt

- Første og siste nye tilkobling registreres i medarbeiderens `somiConnection` etter vellykket OAuth-kodeutveksling. Feil PKCE eller token-refresh utløser ikke en ny tilkobling.
- Første tidspunkt og velkomst-ID bevares ved ny tilkobling. Feltene kan ikke forfalskes gjennom CMS/API, heller ikke av en administrator som bruker vanlig feltredigering.
- `panel_overview` gir medarbeiderens ventende velkomst. SOMI viser meldingen før vanlig statusoppsummering og kaller deretter `acknowledge_welcome`. Bare den innloggede medarbeideren kan bekrefte sin egen velkomst. Gjentatt bekreftelse er ufarlig.
- Velkomsten markeres ikke som vist bare fordi et verktøy eller en bakgrunnskontroll leser oversikten. Etter bekreftelsen gjentas den ikke ved ny samtale eller ny tilkobling.
- Velkomsten leveres i første samtale etter tilkobling. OAuth-håndtrykket alene kan ikke poste en melding i en ChatGPT-samtale.
- Administrator får en oversikt over medarbeidernes første tilkoblinger i panelet og `panel_overview.connections`. Redaktører får ikke listen over andre medarbeidere. Ingen tokens, nøkler, e-postadresser eller samtaleinnhold returneres i denne oversikten.
- Samtykkesiden forklarer registreringen og den felles arbeidsflaten. Tilgangene utvides aldri automatisk.

## Felles kalender og arbeidsliste

Khabat og Katarina bruker samme SOMI-paneldatabase, arbeidsliste og interne kalender med sine personlige roller. Oppføringer får faktisk forfatter. Tittel og tidspunkt bekreftes før lagring. Den interne kalenderen er ikke en synkronisering med det eksterne bookingsystemet. Denne endringen oppretter ingen møter og deler ikke personlige GPT-samtaler.

## Varsel til Khabat

ChatGPT kan kontrollere `panel_overview.connections` hver time og varsle én gang når Katarinas første tilkobling er bekreftet. Dette er en separat betinget kontroll, ikke direkte push fra OAuth-serveren. Overvåkningen skal stoppe etter varselet. Den skal ikke opprette nye kalenderavtaler, endre roller eller hente kundedata. Faktisk aktivering og oppgave-ID må bekreftes av automasjonsverktøyet før varsling omtales som aktiv.

## Validering

Databaseintegrasjon kontrollerer vellykket og mislykket OAuth, bevart førstetidspunkt, token-refresh, engangsvelkomst, bekreftelse med feil identitet, beskyttelse mot forfalsket tilkoblingsmetadata, administratorens private tilkoblingsoversikt og delt kalender med riktig forfatter. Eksisterende rolle-, SEO-, pris-, blogg-, OAuth- og nettlesertester beholdes. Testdata brukes kun i isolert replica-set-database.


## Bekreftet aktiv 29. november 2026

- Velkomst og tilkoblingsregistrering er satt i drift på `5.249.252.88`. Produksjonsbygget fra PR #172 er kontrollert, forrige bygg er beholdt, og en ny aktiv SOMI-prosess er verifisert.
- `panel_overview` returnerer nå `onboarding`, `sharedWorkspace` og administratorens `connections`. Listen var tom etter utrullingen; Katarina var ennå ikke tilkoblet. Ingen produksjonsvelkomst ble markert som vist på hennes vegne.
- Hjem, admininnlogging, priser, blogg, resultater og permanent makeup svarer 200. Tilgangene er uendret, og ingen kalenderavtaler ble opprettet.
- Brukeren godkjente midlertidig pause av «SOMI – ukentlig SEO» for å frigjøre plass. Oppgaven `Automation_9841b665bb7081919f1e929275fc2a35` er bekreftet pauset med opprinnelig prompt og kalenderregel bevart.
- Varselkontrollen «Katarinas SOMI-tilkobling», `Automation_74f78723702881919012c999a23cfd7c`, er bekreftet opprettet og aktiv. Den kontrollerer hver time via eksisterende SOMI-tilkobling i denne samtalen.
- Ved første bekreftede tilkobling skal kontrollen deaktivere seg selv, gjenoppta den opprinnelige SEO-oppgaven uten endring av prompt/tidsplan og levere ett varsel til Khabat. Kundedata, roller og kalender skal ikke endres av kontrollen.

## Historikk: midlertidig blokkering før aktivering

- PR [#172](https://github.com/XS227/Somi-Klinikken/pull/172) er slått sammen som `af8ee6bd1fe258f843dbca940382999ec3a00f48`. Kjøring [46248676230](https://github.com/XS227/Somi-Klinikken/actions/runs/46248676230) er grønn: 22 SOMI-tester, 11 databaseintegrasjonstester, typekontroll, bygg og nettlesertester.
- **Ikke bekreftet aktiv i produksjon.** Remote-forbindelsen sluttet å svare mens et separat produksjonsbygg ble klargjort. SOMI-API-et svarte fortsatt normalt, men hadde ennå ikke `connections` i `panel_overview`. Ingen ny release er byttet inn, og ingen roller er endret.
- Server: `5.249.252.88`, prosjekt `/home/ubuntu/somi-klinikken`. Staging-worktree: `/home/ubuntu/somi-build-welcome-20261129`, commit `0d73658034d566840f0176959fb94c09477e9f60`, forventet kode-tre `d0d120d7fdf1372f7a50170b3898b4b3bd5e8d85`. Oppstartet byggeprosess var PID `2217603`; sluttstatus må leses før den eventuelt startes igjen.
- Validert backup: `/home/ubuntu/backups/somi-welcome-20261129/database.ejson.gz`, 28 samlinger, 55 616 byte. Bygg- og typekontrollogger ligger i samme mappe. Forrige commit er lagret der. Byggestatus på serveren er ukjent inntil Remote svarer.
- Når forbindelsen er tilbake: kontroller bygg og aktiv commit, behold forrige `.next`, bytt kun på `.88`, restart bare SOMI-tjenesten og kontroller reell ny prosess samt `panel_overview.connections`. Ikke kjør syntetiske OAuth-/velkomsttester på Katarinas produksjonskonto eller marker velkomsten som vist for henne.
- Katarinas verifiserte identitet er `6a27ef7c1e04ae33ada24a5e`, rolle `editor`; hun hadde ingen OAuth-access-grants da arbeidet begynte. Eventuell faktisk tilkobling mens utrullingen ventet må undersøkes før status rapporteres.
- ChatGPT-varsling er **ikke aktivert**. Opprettelse av betinget timeskontroll ble avvist med `too_many_active_automations`, 5 av 5 aktive oppgaver. Ingen oppgave ble opprettet, pauset eller endret. Brukeren må velge hvilken eksisterende oppgave som midlertidig kan pauses før en ny oppgave opprettes.
- Ny oppgave skal bare varsle én gang ved bekreftet `connections.userId` lik Katarinas ID og gyldig `firstConnectedAt`, deretter stoppe. Manglende `connections` betyr ukjent status, ikke at hun ikke er koblet til.
