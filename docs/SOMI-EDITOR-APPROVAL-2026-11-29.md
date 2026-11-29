# Katarinas redaktørtilgang og SETAEI-godkjenning

Katarina bruker `editor`; Khabat/SETAEI bruker `owner`. Rollen kontrolleres av serveren ved hvert agentkall. Ingen medarbeiderroller oppgraderes av denne endringen.

| Område | Katarina / redaktør | SETAEI |
| --- | --- | --- |
| Behandlingstekst, priser, tjenester, kategorier | Endre etter forhåndsvisning og bekreftelse i SOMI; direkte i panelet | Samme tilgang |
| Blogg og arrangementer | Opprett utkast, rediger, velg bilde, bekreft publisering | Samme tilgang |
| Synlighetsstatistikk og innholdsforslag | Les og få forslag | Forvalt SEO |
| SEO-metadata og eksisterende URL-er | Send ønske til utvikler | Godkjenn og endre |
| Kode, design og integrasjoner | Beskriv behov og send ønske | Godkjenn før tilkobling eller gjennomføring |
| Drive, Instagram og Google Bedriftsprofil | Kartlegging og veiledning; ingen nye tekniske tilganger | Godkjenn oppsett og tilgang |

SEO-felt er skjult og har feltbasert tilgangskontroll. Hooks beskytter også direkte REST/GraphQL/Local API-endringer. Agenten avviser SEO i forhåndsvisning, bekreftelse og angring for redaktører. Eksisterende URL-er kan ikke endres av redaktører. Nye blogg-/CMS-URL-er genereres fra tittelen.

Utviklerønsker har separat `approval` (`awaiting`, `approved`, `rejected`) og transportstatus til GitHub. Innsending er aldri en godkjenning. Bare administrator kan behandle godkjenningen, og serveren registrerer hvem og når. GitHub-oppgaver opplyser at SETAEI-godkjenning kreves. Å lukke en oppgave markerer den ikke ferdig i panelet før godkjenningen er registrert. Det finnes ingen automatisk gjennomføring av tekniske ønsker.

## Innhold

`price-list` er en versjonert global med kategorier og tjenester. Opprinnelig `public/data/treatments.json` er standard/fallback frem til første lagring. `/priser` henter nå `/api/prices`. Endringen berører ikke det eksterne bookingsystemet. `price_update` forhåndsviser én hel kategori, inkludert tjenester som fjernes; lagring stopper hvis prislisten har endret seg i mellomtiden. Tidligere versjoner kan gjenopprettes i panelet.

`post_update` viser før/etter og publiseringsvalg. Nye innlegg er utkast som standard. `body` er ren tekst som erstatter eksisterende riktekst; dette opplyses før bekreftelse. Utelatte felter beholdes. Valgt bilde må ha bekreftet bruksrett/samtykke. Blogginnhold og priser loggføres i innholdshistorikken. Angring gjennom `undo_content_change` gjelder behandlingsinnhold; blogg og priser bruker panelets Versjoner.

Mediebiblioteket har bruksområde, valgfri Drive-referanse, rettighetsbekreftelse, bildetekst og kategori. Bildet kan publiseres i `/resultater` etter eksplisitt publiseringsvalg og rettighetsbekreftelse. Eksisterende resultatbilder beholdes. Arrangementer lages som blogginnlegg. Drive-referansen er ikke offentlig lesbar for anonyme brukere.

## Drive og varsler

`/admin/somi-help` forklarer bildearbeid, utviklergodkjenning og ChatGPT-varsler. Brukerens valgte filer kan brukes via en tilgjengelig GPT/Drive-tilkobling, men må lastes opp i SOMI-mediebiblioteket før de kan velges på nettstedet. Ingen automatisk Drive-synk eller Instagram/GBP-tilkobling aktiveres av denne leveransen. Slike utvidelser registreres for SETAEI-godkjenning.

Panelet tilbyr varslingsveiledning og husker avvisning per bruker/nettleser. Mobilens tillatelser må endres av brukeren. SOMI-pluginen sender ikke automatisk push ved panelhendelser. En ChatGPT-oppgave må opprettes separat med avtalt innhold og tidspunkt; opprettelse må bekreftes av ChatGPT. Veiledningen følger [OpenAIs dokumentasjon](https://help.openai.com/en/articles/10291617-scheduled-tasks-in-chatgpt), kontrollert 29. november 2026. Ingen påminnelser opprettes av denne kodeendringen.

## Validering og utrulling

- Typegenerering, import map, TypeScript og SOMI-tester.
- Isolert MongoDB replica set: direkte SEO/URL-sperrer, vanlig tekstredigering, tilbakekalt SEO-forhåndsvisning ved rollenedsgradering, forfalsket godkjenning, eiergodkjenning, prisforhåndsvisning og konfliktkontroll, bloggkladd og bildegalleri med rettighetskrav.
- Produksjonsbygg og nettlesertester for mobil/desktop, redaktørvisning, pris-API og eksisterende OAuth-flyt.
- Før serveroppdatering: behold databasebackup og tidligere release. Ingen testdata eller testidentiteter til produksjon.
- Oppdater kun `5.249.252.88`. Ingen SOMI-tjenester gjenopprettes på de gamle serverne.

Etter serveroppdatering må ChatGPT oppdatere verktøylisten/tilkoblingen for å se de nye pris- og bloggverktøyene. Tilgangssperrene på serveren gjelder også gamle tilkoblinger.


## Bekreftet produksjonsstatus 29. november 2026

- PR [#168](https://github.com/XS227/Somi-Klinikken/pull/168) er slått sammen som `552cadf175f9e38daeca391d343c8f3a6169c224` og satt i drift på `5.249.252.88`.
- GitHub Actions-kjøring [46245761584](https://github.com/XS227/Somi-Klinikken/actions/runs/46245761584) er grønn. 22 SOMI-tester, 9 MongoDB-integrasjonstester, TypeScript, produksjonsbygg og utvidet mobil/desktop-/redaktør-/OAuth-test er bestått.
- Katarinas faktiske konto er `editor`. SEO-forhåndsvisning avvises med 403, mens pris- og bloggverktøy er tilgjengelige. Khabat er `owner`. Ingen roller ble endret.
- Hjem, admininnlogging, priser, blogg, resultater og permanent makeup svarer 200. Pris-API-et leverer alle 15 kategorier og 165 eksisterende tjenester. Ingen eksisterende priser eller bookingpriser ble endret.
- Aktiv SOMI-tilkobling i ChatGPT leser nå den nye policyen og utviklermodulen. Nye verktøy kan kreve oppdatering av ChatGPTs verktøyliste.
- Backup av alle 25 eksisterende samlinger er validert i `/home/ubuntu/backups/somi-editor-approval-20261129/database.ejson.gz`. Forrige bygg og commit er beholdt i samme katalog. Ingen testidentiteter er lagt i produksjon.
- Produksjonsbygget ble klargjort og kontrollert i en separat worktree før byttet. Den midlertidige testprosessen på loopback-port 3003 er stoppet.
- Tre separate ønsker er registrert for SETAEI-godkjenning: Instagram/Google Bedriftsprofil, automatisk overføring av valgte Drive-bilder, og varsler ved panelhendelser. Ingen av disse integrasjonene er aktivert.

Godkjenningsønskene er også bekreftet i GitHub: [#169 – panelvarsler](https://github.com/XS227/Somi-Klinikken/issues/169), [#170 – valgte Drive-bilder](https://github.com/XS227/Somi-Klinikken/issues/170), [#171 – Instagram og Google Bedriftsprofil](https://github.com/XS227/Somi-Klinikken/issues/171). Alle står som `awaiting` i panelet. Synkroniseringsskriptet avslutter databaseforbindelsen før prosessen stopper og returnerer feilstatus ved en uventet hovedfeil.
