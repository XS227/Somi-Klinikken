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
