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
