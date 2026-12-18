# SOMI-panelet

> Tilgang og arbeidsflyt ble oppdatert 29. november 2026. [Katarinas redaktørtilgang og SETAEI-godkjenning](SOMI-EDITOR-APPROVAL-2026-11-29.md) er gjeldende for SEO, priser, blogg, bilder, utvikling og integrasjoner. Eldre leveransebeskrivelser nedenfor dokumenterer grunnversjonen.

Intern arbeidsflate på `/admin`, bygget videre på SOMIs eksisterende Next.js 16 / Payload 3 / MongoDB. Mønsteret følger Sten-panelet: felles modulmeny, personlig innlogging, egen kundetilgang, kalender, endringslogg og rollefiltrerte agentverktøy. Referanse: `XS227/stenhuset-web`, `fix/sten-first-introduction-20261126`, `docs/sten-panelet-beta.md`, `admin/_layout.php` og `api/sten/mcp.php`. Ingen Stenhuset-data er kopiert.

## Moduler og faktisk funksjon

| Modul                | Implementert                                                                               | Gjenstår utenfor denne kodeleveransen                     |
| -------------------- | ------------------------------------------------------------------------------------------ | --------------------------------------------------------- |
| Oversikt             | Antall fra database, åpne oppgaver, kommende møter, modulmeny                              | Produksjonsoppsett og innhold                             |
| Kunder og oppfølging | Kundekort, henvendelser, ansvar/frister, aktivitetsnotater                                 | Import eller synkronisering fra booking/CRM               |
| Innhold og media     | Lenker til eksisterende Payload-redigering av sider, behandlinger, blogg, media og forside | Sider som i dag er hardkodet må fortsatt endres i kode    |
| Kunnskapsbase        | CRUD med utkast/godkjent; agenten søker bare godkjente svar                                | Klinikken legger inn og godkjenner faginnhold             |
| Plan og kalender     | Oppgaver, møter, milepæler, intern oppfølging                                              | Ingen behandlingsbooking eller Google Calendar-synk       |
| Nyhetsbrev           | Eksisterende abonnenter, samtykke, brev og utsendelseskø samlet under samme meny/roller    | SMTP-oppsett og test ved manglende konfigurasjon          |
| Kundeklubb           | Kunderegister og eksisterende abonnentsegmenter som grunnlag                               | Fordeler, poeng og medlemsportal er ikke implementert     |
| SEO                  | Eksisterende `/seo` og CMS-metadata lenket inn                                             | Ingen ny live Search Console-/GA4-/Ads-kobling            |
| Oppsett              | Medarbeidere, roller, referanser til eksterne systemer, endringslogg                       | Nøkler legges kun i servermiljøet                         |
| SOMI                 | Intern verktøyflate, verktøy-API, MCP og OAuth 2.1 med PKCE, samtykke og tilbakekalling    | Aktivering på HTTPS-server og tilkobling i ChatGPT/Claude |

Status «konfigurert» kontrollerer at miljøvariabler finnes. Det er ikke en helsetest. Ingen demonstrasjonstall eller automatiske eksterne handlinger er lagt inn. Betaling, Vipps checkout, Klarna og Bring er ikke klinikkens nåværende driftsmoduler og er ikke kopiert.

## Roller

| Rolle                         | Innhold / nyhetsbrev           | Kalender / oppgaver | Kundekort / notater            | Medarbeidere / oppsett |
| ----------------------------- | ------------------------------ | ------------------- | ------------------------------ | ---------------------- |
| Administrator `owner`         | Ja                             | Ja                  | Ja                             | Ja                     |
| Redaktør `editor`             | Ja                             | Ja                  | Med eget valg `customerAccess` | Nei                    |
| Medarbeider `staff`           | Nei                            | Ja                  | Med eget valg `customerAccess` | Nei                    |
| Lesetilgang `viewer`          | Bare oversikt og kunnskapsbase | Les                 | Nei                            | Nei                    |
| Venter `pending` / deaktivert | Nei                            | Nei                 | Nei                            | Nei                    |

Rollegrensene gjelder også REST/GraphQL og direkte agentkall. Brukerinitierte Local API-kall bruker alltid `user` og `overrideAccess: false`. Brukerkatalogen er kun tilgjengelig for administrator; andre aktive medarbeidere kan lese sin egen profil. Administrator kan ikke deaktivere eller nedgradere seg selv. Nye Vipps-identiteter får `pending`; eksisterende telefonbasert whitelist beholdes som ekstra innloggingsgrense. Rolle og kundetilgang gis i panelet av administrator. Deaktivering sjekkes mot Payload-brukeren ved hver forespørsel.

Kunderegisteret er til administrativ oppfølging, ikke pasientjournal. Kundeopplysninger og notater er private samlinger. Agenten gir ingen medisinsk vurdering. Endringsloggen lagrer aktør, handling, ressurs og ID, uten dokumentinnhold eller hemmeligheter. Kundenotater er append-only. Retensjon og sletting av kundedata administreres av klinikken.

## SOMI-agent

`GET /api/somi/agent` viser instruksjoner og verktøy etter innlogget medarbeiders rolle. `POST` tar `{ "tool": "faq_search", "arguments": { "query": "booking" } }`.

Verktøy: `panel_overview`, `faq_search`, `search_treatments`, `list_calendar`, `find_customer`, `get_customer`, `add_customer_note`, `add_calendar_entry`. Søk viser maksimalt 10 treff. Flere kundetreff krever at medarbeideren velger eksakt kunde-ID. Notat og kalender krever UUID `request_id`; unik indeks på medarbeider + verktøy + request-ID forhindrer dobbeltlagring, også ved samtidige forsøk. Forfatter settes av serveren. Kalender krever ISO-tid med tidssone; panelet viser norsk tid.

`POST /api/somi/mcp` støtter `initialize`, `ping`, `tools/list`, `tools/call` og notifikasjoner med MCP 2025-03-26. Endpointen krever et separat opaque OAuth-token med scope `somi:panel`; den godtar ikke Payload-admin-JWT. Token lagres kun som SHA-256-hash i en privat serversamling. Access-token varer 1 time, refresh-token 30 dager med rotasjon. Autorisasjonskoder varer 10 minutter og kan bare brukes én gang. Verktøyene følger medarbeiderens gjeldende rolle og deaktivering sjekkes ved hvert kall.

OAuth-oppdagelse finnes under `/.well-known/oauth-authorization-server` og `/.well-known/oauth-protected-resource/api/somi/mcp`. Autorisering skjer på `/api/somi/authorize`, kodeutveksling og refresh på `/api/somi/token`, tilbakekalling på `/api/somi/revoke`. Bare kjente ChatGPT- og Claude-klienter og deres egne callback-adresser tillates. PKCE S256 kreves. Pending samtykke er signert i en HttpOnly-cookie, og personlig samtykke gis på `/admin/somi-connect`. Vipps returnerer til samtykket etter innlogging. En medarbeider kan fjerne alle egne tilkoblinger fra samme side. Kontoens deaktivering stenger også eksisterende token.

Etter HTTPS-utrulling settes `SOMI_EXTERNAL_AGENT_ENABLED=true` og serveradressen `https://somiklinikken.no/api/somi/mcp` legges inn i ChatGPT/Claude med OAuth. Dette er ikke aktivert eller appregistrert på produksjon av kodeleveransen. Del aldri Payload-passord eller administratortoken i chat. API-et har ikke wildcard CORS; interne browserkall krever riktig Origin eller `X-Somi-Panel: 1`. Body begrenses til 16 KiB og sensitive svar har `Cache-Control: no-store`.

Den interne SOMI-flaten bruker verktøy direkte, uten ekstern språkmodell. Ved ekstern tilkobling hentes data bare etter medarbeiderens verktøyforespørsler; samtykkesiden forklarer at data deles med den valgte klienten. Redaktører kan lagre og publisere godkjent innhold og endre nettsidens priser gjennom SOMI etter forhåndsvisning og eksplisitt bekreftelse. SEO-innstillinger, eksisterende URL-er, utvikling og integrasjoner krever SETAEI-godkjenning. Agenten sender ikke nyhetsbrev.

## Utrulling

1. Bruk denne branchen / PR-en som utgangspunkt. Ta databasebackup og behold forrige release. Offentlig frontend skal bygge fra samme gren som i dag (`nextjs-app`).
2. Installer med `npm ci`. Behold serverens eksisterende miljøvariabler, media og MongoDB. MongoDB må støtte transaksjoner (replica set), siden endringer og revisjonslogg bruker samme request/transaksjon. Ikke bytt database eller kopier testdata inn i produksjon.
3. Kjør `npm run generate:types`, `npm run generate:importmap`, `npm run typecheck` og `npm run test:somi`.
4. **Før panelet tas i bruk:** eksisterende brukere uten rolle har ingen paneltilgang. Fra autorisert serverterminal: `npm run somi:grant-owner -- eksisterende@epost.no`. Kommandoen oppgraderer én eksisterende identitet, lager ingen ny innlogging og skriver en egen endringslogg. Kjør for den avtalte administratoren. Ikke masseoppgrader alle eksisterende brukere.
5. Bygg med `npm run build`, restart eksisterende SOMI-tjeneste, logg inn på nytt. Nye samlinger/indekser opprettes av Payload/Mongoose; Payload venter på indeksoppretting ved oppstart (`ensureIndexes`), inkludert unik `requestKey` og OAuth-tokenhash.
6. Kontroller `/admin`: eier kan endre medarbeidere, redaktør uten kundetilgang får 403 på kundeverktøy, deaktivert bruker mister tilgang, kalender/notat lagres én gang med korrekt forfatter. Test nyhetsbrev som før med testmottaker. Ikke aktiver utsendelse uten godkjent senderoppsett.
7. Rollback: gjenopprett forrige release og tjeneste. De nye samlingene er additive. Ikke slett nyregistrerte kundedata ved rollback. Behold backup og datamappe.

Kjør også `SOMI_DATABASE_TESTS=true npx vitest run tests/int/somi-db.int.spec.ts` mot en separat, disponibel replica-set-testdatabase. Testen skriver kun syntetiske testidentiteter. Ikke bruk produksjonsdatabasen.

Nettlesertesten kan kjøres mot en lokal testserver med `SOMI_EXTERNAL_AGENT_ENABLED=true`: klargjør syntetiske brukere med `SOMI_DATABASE_TESTS=true node --import=tsx tests/helpers/somi-browser-seed.ts`, installer Chromium med `npx playwright install chromium`, og kjør `SOMI_DATABASE_TESTS=true npm run test:somi:browser`. Serverens `PAYLOAD_URL` må stemme med `SOMI_E2E_BASE_URL` (standard `http://localhost:3002`). Testen kontrollerer desktop, 360/390/768 px, CMS-lagring, SOMI-søk og hele samtykke → PKCE → MCP → refresh → tilbakekalling-flyten. Ekstern callback avskjæres lokalt. Ingen eksterne kontoer kontaktes.

Ingen produksjon er oppdatert av denne leveransen. Miljøverdier i `.env.example` er plassholdere. Ingen nøkler, mottakerlister eller kundedata skal til GitHub.

## Medarbeiderforvaltning via SOMI (bare administrator)

Verktøyene `list_employees`, `employee_details`, `employee_create`, `employee_update` og `employee_set_active` krever `settings` (administrator) og vises ikke for andre roller. Serveren kontrollerer rollen ved hvert kall.

- Opprettelse og endring følger samme mønster som innhold: første kall gir forhåndsvisning (før → etter, med tilganger som gis eller fjernes) og `confirm_token`; lagring skjer først med kun `confirm_token`, innen 30 minutter, av samme administrator. Endrede data siden forhåndsvisningen avviser bekreftelsen (409).
- Via SOMI kan rollene `editor`, `staff`, `viewer` og `pending` settes. **Administrator-rollen gis og fjernes bare i panelet.** Ingen kan endre, deaktivere eller nedgradere egen konto, og administratorkontoer kan ikke endres via SOMI.
- Lesetilgang (`viewer`) kan ikke ha kundedata.
- Telefonnummer vises maskert og bare i `employee_details`. Passord, tokens og Vipps-identifikator returneres aldri.
- Deaktivering stenger alle SOMI-tilkoblinger permanent (eksisterende hook). Reaktivering gjenoppretter dem ikke. Ventende forhåndsvisninger for kontoen slettes ved nedgradering og deaktivering.
- En ny medarbeider opprettes med norsk mobilnummer og et ubrukelig passord. Ved første Vipps-innlogging kobles kontoen til Vipps-identiteten via det verifiserte nummeret (`/api/vipps/callback`).
- **Innloggingsgrensen er registrerte, aktive medarbeidere** (`src/lib/somi/loginGate.ts`), ikke lenger en hardkodet telefonliste. Ukjente numre avvises uten at det opprettes noen konto, og deaktiverte kontoer avvises før token utstedes. Nødnumrene i `SOMI_BOOTSTRAP_PHONES` (kommaseparert; standard er de to opprinnelige numrene) slipper alltid inn, slik at ingen låses ute og første administrator kan logge inn mot en tom database.
- Endringer loggføres i den eksisterende `somi-audit`-loggen (hvem, handling, ressurs).
