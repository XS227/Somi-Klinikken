# SOMI Front Agent (issue #235)

Offentlig resepsjonist med språkmodell på somiklinikken.no. **Helt adskilt fra ansatt-agenten** (`src/lib/somi/agent.ts`, MCP): egen nøkkel, ingen verktøy, ingen kundedata, ingen tilgang til utkast eller panel.

**Status: bygget og testet mot en falsk leverandør. Av som standard og ikke vist i produksjon. Ikke prøvd mot ekte Anthropic-API ennå.**

## Av/på og nøkkel
| Variabel | Standard | Bruk |
|---|---|---|
| `SOMI_FRONT_RECEPTIONIST_ENABLED` | `false` | Må være `true` for at widgeten vises og API-et svarer (ellers 404). Krever ny build/omstart. |
| `SOMI_FRONT_ANTHROPIC_API_KEY` | tom | Bare på serveren (`.env`, chmod 600). Aldri `NEXT_PUBLIC_`, aldri i Git. Uten nøkkel brukes regelsvar. |
| `SOMI_FRONT_MODEL` | `claude-haiku-5-5` | Standardmodell. |
| `SOMI_FRONT_ESCALATION_MODEL` | tom | Valgfri større modell, brukt bare til sammenligning av behandlinger (ikke medisinsk). |
| `SOMI_FRONT_TIMEOUT_MS` / `_MAX_TOKENS` | 8000 / 450 | Tidsavbrudd og maks svarlengde. |
| `SOMI_FRONT_DAILY_CALL_CAP` / `_MINUTE_CALL_CAP` | 400 / 20 | Kostnadstak i kall. Når taket er nådd, brukes regelsvar. |

## Slik virker det
1. **Kontekst:** På en behandlingsside sendes validert slug. Serveren slår opp behandlingen fra samme kilde som siden (kodens standardtekst + CMS-overstyring) og prisliste/kontaktinfo. Uten behandling får modellen en liste over publiserte behandlinger.
2. **Samtale:** Nettleseren sender de siste 6 meldingene (maks 500 tegn hver) så oppfølging som «Hva koster det?» henger sammen. Serveren lagrer og logger ingenting.
3. **Modellkall:** Ett kall mot Messages API med tvunget verktøysvar (`svar`), lavt tak på tokens, tidsavbrudd og ingen gjentatte forsøk. Kilden sendes som data (`<kilde>`), ikke instruksjon.
4. **Validering på serveren:** Lenker velges fra en liste (booking, gratis konsultasjon, prisliste, behandlingssider) og bygges av serveren. Svaret avvises hvis det har nettadresser, tall som ikke finnes i kilden eller meldingen, påstand om at noe er booket, eller avslører instruksjoner. Avvist svar blir et regelsvar.
5. **Reservevei:** Manglende nøkkel, 429/5xx/401, nettverksfeil, tidsavbrudd, avkortet svar, ugyldig svar eller brukt budsjett gir regelsvar. Funksjonen kaster aldri.

## Trygg klinisk ruting (ikke til leverandøren)
- **Akutte symptomer:** nødhjelp (113, legevakt 116 117), ingen booking.
- **Medisinske/individuelle spørsmål:** henvisning til gratis konsultasjon, ingen vurdering. Gjelder også hvis helsetekst er sagt tidligere i samtalen.
- **Forsøk på å nå interne funksjoner** (instruksjoner, MCP, kundedata, utkast, nøkler): avvist.
- Ingen diagnose, egnethetsvurdering, kontraindikasjoner eller garantier (også i modellens instruks).

## Besøksflyt
Svar på pris/varighet/forberedelser kommer fra eksakte publiserte data; mangler de, sier agenten det og viser prislisten. Hvert relevante svar kan vise ett neste steg (behandlingsside, `Book time`, gratis konsultasjon). Etter at besøkende har sagt nei, foreslås ikke time/konsultasjon igjen. Agenten kan ikke booke eller se ledige timer og sier aldri at noe er booket.

## Måling og personvern
- Hendelser: `receptionist_open`, `receptionist_cta_click`, `booking_outbound_click`, bare med `page_type` (`treatment`/`other`). Ingen tekst, slug, adresse eller IDer. Et klikk er ikke en bekreftet booking; bekreftet booking måles først når en godkjent bookingintegrasjon (Hano) gir et pålitelig signal.
- Ingenting sendes hvis nettleseren har Global Privacy Control / Do Not Track, eller `window.__somiConsent.analytics === false`. **Merk:** nettstedet har i dag ikke samtykkebanner (GA lastes uten), så samtykkesjekken er et krok-punkt som må kobles til en samtykkeløsning ved personvernrevisjonen.
- Besøkende får beskjed om at svar kan lages av en KI-tjeneste, at de ikke skal skrive helse- eller personopplysninger, og at samtalen ikke lagres.
- **Før aktivering:** gjennomgå personvernerklæring og databehandleravtale for Anthropic som underleverandør.

## Tester
`tests/int/somi-front-agent.int.spec.ts` (35 tester, falsk leverandør): av som standard, nøkkel ikke i kildekoden, valg av modell, forankring og kontekst, lenke-liste, oppdiktede tall, falsk booking, nei til forslag, medisinsk/akutt/injeksjon uten leverandørkall, 429/500/401/nettverk/tidsavbrudd/avkortet/budsjett, historikk, slug, CMS-innhold og API-rute (404 når av). Kjørt i nettleser (mobil og desktop): åpne, to spørsmål med historikk, akutt-svar, hendelser og GPC.

## Utrulling
1. Merge til `nextjs-app` (flagget er av, ingen synlig endring).
2. Staging med `SOMI_FRONT_RECEPTIONIST_ENABLED=true` og ekte nøkkel; test akseptsjekkene og vis for SETAEI/klinikken.
3. Personvernrevisjon (se over), deretter eksplisitt godkjenning før produksjon. Ingen booking-skriving og ingen automatisk utsending.
