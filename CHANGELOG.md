# Endringslogg

Utviklingen av somiklinikken.no, nyeste først. Hvert punkt peker til pull requesten (`#nr`) der endringen ble gjort og vurdert. Historikk før november 2026 er sammenfattet fra commit-loggen.

## Desember 2026 – forside, Circle og timebestilling

- **Forside og innhold:** ny forside med stående video, kategorikort, resultater og FAQ (#195); jule-hero med snø og tre kategorikort (#211); klinikkbilder på Om, booking, behandlinger og blogg (#200); gavekort med fysisk kort og konvolutt (#218).
- **Video:** 13 klipp på behandlingssider og Om oss (#196); egen SOMI-videospiller med spilleliste (#212); nedtrekksmeny under Behandlinger og konsultasjonsboks ved siden av video (#213); enklere spiller og søk på /behandlinger.
- **Nytt fra SOMI:** 12 artikler med Instagram Reels, med samtykke før innlasting og direktelenke (#203); sitemap oppdateres hver time (#204).
- **SOMI Circle:** Vipps-innlogging for kunder, Min side, digital resepsjonist (#214); innlogging rett til Circle (#219); tydelig bekreftelse, medlemspanel og invitasjon på booking (#220).
- **Timebestilling:** interaktiv forhåndsvisning (#197) med ekte behandlinger, priser og Vipps, og et grensesnitt for Hano uten oppdiktede tider (#223).
- **Rydding og dokumentasjon:** 194 ferdige grener slettet, README, endringslogg, arkitektur og utrullingsguide (#226); `deploy/release.sh` med sikkerhetskopi og automatisk tilbakerulling.
- **Designrevisjon:** header i varmgrå `#e8e6e4` med omfarget logo (#227); blågrå og plomme fjernet fra offentlige sider, bookingsnarvei og skjemafelt i kullgrå (#228); Profhilo-siden i SOMI-farger med klinikkbilde og SOMI-videospiller i stedet for AI-portrett (#229).
- **SOMI Circle skjult for nå:** Min side viser bilde, «bygges ferdig» og knapp til booking, uten Vipps; `/circle` sendes til Min side; invitasjon og meny-lenker fjernet (#230).
- **Booking-demo:** valg av behandler (Katarina Hammer, Emma, Arianna, Jane; ønske, ikke filtrering) og logo uten skygge (#231); fast header (#232).
- **Fast header på hele siden:** `html, body` får `min-height` i stedet for `height: 100%`, så headeren følger med nedover forsiden (#233).
- **Merkevare:** kullgrå primærknapper, dempet rosa som aksent (#201); header-logo i varmgrått (#202, #205, #208–#210); logoens rosa O til Circle, resepsjonist, agent og favicon (#207, #221, #224).
- **SEO:** forside, microblading og brasiliansk voksing (#217, #225).
- **SOMI-panelet:** OAuth-sikring og Vipps-krav før samtykke; veiledning for merkevare i `CLAUDE.md`.

## November 2026 – SOMI-panelet og serverflytting

- **Server:** tilbake på hovedserveren etter hendelsen 7. november (se [hendelsesrapport](docs/INCIDENT-2026-11-07-FRONTEND-RECOVERY.md), #165 og `docs/SOMI-SERVER-*`).
- **SOMI-panelet:** moduler for kunder, kunnskapsbase, kalender, nyhetsbrev og kundeklubb; SOMI-agent via MCP og OAuth 2.1 (#165); Vipps som eneste innlogging; SEO og Google i panelet.
- **Redigering:** behandlingssider i CMS, KI-redigering med forhåndsvisning og angre, SETAEI-godkjenning for SEO og integrasjoner (#168), personlig førstegangsvelkomst (#172).
- **Kampanje:** laserkampanje i november med automatisk start og slutt, egen landingsside.
- **Test og CI:** nettlesertest mot engangsdatabase, norsk admin i testene.

## Oktober 2026

- Profhilo-side, gamle URL-er videresendes, interne lenker og SEO-/kampanjeinnhold.
- Nyhetsbrevmodul (kun admin) under /kampanje.
- Ny kategori for fjerning av permanent makeup; oppdatert laserkonsultasjon og etterpleie; Katarinas PMU-tekster gjengitt ordrett.

## September 2026

- Fyldigere priser (rynkebehandling/filler), nye ansatte, SEO-side med Search Console-data og teknisk SEO-revisjon.
- «Biostimulatorer – kommer snart»; responsiv finpuss for foldbare telefoner; fiks av mediebaner etter serverflytting.

## August – juni 2026

- **August:** PRX-T33 og BioRePeel, utkastfunksjon i bloggen, SEO-forbedringer.
- **Juni:** domenebytte til somiklinikken.no, nginx-konfig i `deploy/`, teamside; layoutfikser (om-side, gavekort, footer) og forsøk med Puck-editor som ble rullet tilbake til hardkodet forside.
- **Våren 2026:** første statiske nettsted (gren `main`), senere flyttet til Next.js og Payload CMS (gren `nextjs-app`).
