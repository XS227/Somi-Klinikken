# Hano-integrasjon (timebestilling)

**Status 2026-12-19:** Hano har ingen åpen API for timebestilling. Tilgang avtales med leverandøren (firma@hano.no). SOMI har sendt forespørsel. Ingenting er gjettet.

## Det som er bygget
- `/booking-demo/index.html` bruker ekte behandlinger og priser (`/api/booking/catalog` fra prislisten) og ekte Vipps-innlogging (`/api/vipps/start?for=customer`, økt via `/api/booking/me`, telefonnummer maskert).
- `src/lib/booking/provider.ts` er grensesnittet mot Hano (`availability`, `createBooking`, `appointments`). Uten `HANO_API_BASE` og `HANO_API_KEY` (kun i serverens `.env`) er `getProvider()` `null`: `/api/booking/slots` svarer `connected:false` og siden viser ingen tider. Vi viser aldri eksempeltider som ekte.

## Det vi trenger fra Hano
1. API-dokumentasjon og testmiljø.
2. Ledige tider per behandling/ressurs og måned.
3. Opprette og avbestille time (gjest eller kunde).
4. Kundens avtaler/historikk, koblet via verifisert mobilnummer fra Vipps.
5. Hvordan SOMIs behandlinger i Hano (ressurs-/tjeneste-ID) knyttes til prislisten (`kategori/behandling-id`).
6. Nøkler leveres privat og legges kun i serverens miljø.

## Når tilgangen er der
Implementer de tre metodene i `provider.ts`, legg inn nøklene, test mot testmiljøet, og aktiver «Gå videre» (opprett time) og «Mine timer».
