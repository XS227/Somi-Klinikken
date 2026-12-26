# SOMI × SI Core v1.9 – funksjonsmatrise (utkast)

Grunnlag: issue #174, kode på `nextjs-app` (c667d0a), og Sten-verktøyene slik de er tilgjengelige i klienten 2026-12-18.
Status: **kartlegging, ingen kodeendring.** «Aktiv» er verifisert i kode; alt annet er plan.

## Dagens SOMI
- Serveren registrerer 23 verktøy i `src/lib/somi/agent.ts`. Issue #174 observerte 16 i den aktive klienten. Forskjellen er ikke forklart ennå (rollefiltrering via `toolsFor` er en mulig årsak, utdatert klientkatalog en annen). Må verifiseres mot `tools/list` med hver rolle.
- Aktive: panel_overview, acknowledge_welcome, faq_search, search_treatments, seo_overview, list_treatments, treatment_details, treatment_update, price_catalog, price_update, list_posts, post_details, post_update, list_media, content_changes, undo_content_change, request_change, list_change_requests, list_calendar, find_customer, get_customer, add_customer_note, add_calendar_entry.
- Eksisterende sikkerhet som skal bevares: OAuth, personlige roller, SETAEI-godkjenning for SEO/teknikk/integrasjoner, preview + confirm_token, request_id-idempotens, audit.

## Matrise
| Sten-funksjon | SOMI-ekvivalent | Status | Fase |
|---|---|---|---|
| panel_overview, faq_search, find/get_customer, add_customer_note, list/add_calendar | samme navn | Aktiv | – |
| request_change, list_change_requests | samme | Aktiv | – |
| storefront_changes, undo_storefront_change | content_changes, undo_content_change | Aktiv | – |
| product_details/update, search_products | treatment_details/update, search_treatments | Aktiv (kun redigering) | – |
| calendar_entry_update / _delete | calendar_entry_update / calendar_entry_archive (avlys, kan gjenopprettes) | **Implementert i PR, ikke deployet** | 1a |
| project_plan_get / _update (oppgaver) | project_plan_get + task_manage (opprett, endre, arkiver, gjenopprett) | **Implementert i PR, ikke deployet** | 1a |
| product_create / publish / unpublish / delete | treatment_create (utkast) + treatment_status (publish/unpublish/archive/restore) | **Implementert i PR, ikke deployet** | 1b |
| product_image, product_photo_link | media_upload (https-lenke, bruksrett påkrevd) + media_photo_link. Bilder inne i behandlingssider styres fortsatt i kode | **Implementert i PR, ikke deployet** | 1b |
| media_bank | media_bank (list, update, archive, restore; resultatgalleri krever bruksrett) | **Implementert i PR, ikke deployet** | 1b |
| blog_manage | post_update (opprett/endre/publiser/avpubliser) + post_schedule (planlegg/avbryt) | **Implementert i PR, ikke deployet** | 1b |
| faq_manage / faq_update | faq_manage (list, opprett, endre, arkiver, gjenopprett; nye starter som utkast) | **Implementert i PR, ikke deployet** | 1a |
| category_list / category_manage | price_catalog (liste) + price_category_manage (rename, reorder, remove) + price_update (opprett/endre med tjenester) | **Implementert i PR.** Fjerning kan gjenopprettes via Versjoner i prislisten (global uten status) | 1 |
| menu_list / menu_update / menu_changes | — | **Ikke implementert (bevisst):** navigasjon og URL-struktur er teknisk SEO og forvaltes av SETAEI via request_change | – |
| (SI Core-manifest) | si_manifest (versjon, commit, skjema-hash, verktøy for deg, ikke verifisert) | **Implementert i PR, ikke deployet** | 4 |
| team_inbox, my_activity | team_inbox, my_activity | **Implementert i PR, ikke deployet** | 2 |
| case_list, case_update, read_case, read_conversation | case_list, case_update, read_case (inkluderer tråden) | **Implementert i PR, ikke deployet.** Krever kundetilgang | 2 |
| reply_case, reply_customer | reply_case lagrer internt notat/svarutkast. reply_customer finnes ikke | reply_case: **implementert i PR.** reply_customer: **Blokkert** til Khabat godkjenner kundemail | 2 |
| list/preview/send/schedule/cancel_notification, mark_notification_read, list_notification_recipients | notification_list/send (med send_at)/cancel/mark_read, list_notification_recipients. Forhåndsvisning er innebygd i send | **Implementert i PR (kun interne varsler i panel/innboks).** Push/e-post: **Blokkert** til SETAEI har godkjent oppsett | 2 |
| seo_overview, seo_search_terms | samme (lesing fra Search Console-snapshot) | **Implementert i PR, ikke deployet** | 3 |
| seo_meta, seo_redirect | **forblir request_change** (SETAEI-godkjenning) | Bevisst ikke direkte | – |
| home_campaign | home_campaign: forsidetekster med forhåndsvisning (kampanjebannere og sporing forblir hos SETAEI; ingen utsendelse) | **Implementert i PR, ikke deployet** | 3 |
| Offentlig resepsjonist (widget) | `POST /api/somi/receptionist` + `Receptionist.tsx`. Regelbasert (ingen KI-modell), svarer bare fra publisert innhold | **Implementert i PR, ikke deployet** | 3 |
| product_variants, stock_*, order_manage, shipping_manage, payment_audit, quote_manage | Ikke relevant for klinikk (booking er eksternt) | Ikke relevant | – |

| medarbeiderforvaltning | list_employees, employee_details, employee_create, employee_update, employee_set_active (bare administrator, fra PR #179) | Publisert 26.12.2026 | – |

## Faser
1. **Innholdslivssyklus og plan** – alt merket «1». Lavest risiko, størst nytte for Katarina.
2. **Innboks, saker og interne varsler.**
3. **SEO-lesing, forside/kampanje og offentlig resepsjonist.**
4. **Kontrakt og bevis:** versjonsmanifest (core_version, adapter_version, commit, tool count, schema hash), E2E fra ChatGPT og Claude med syntetiske data, CI-oppdatering.

## Forutsetninger som må avklares
- Produksjonsgren: repoet har default `nextjs-app`. Deploy-metoden i prosjektminnet (egen worktree, bytte `.next`, restart) må brukes. Verifiseres før hver deploy.
- Hvem godkjenner faglige medisinske tekster før publisering?
- Skal «slette» være ekte sletting eller arkivering med gjenoppretting? Forslag: arkivering.
- E2E mot faktiske ChatGPT/Claude-klienter krever at Khabat kobler testklienter.

## Beslutninger 2026-12-18
- «Slett» = arkivering som kan gjenopprettes (oppgave/FAQ: status `archived`, kalender: `cancelled`).
- Medisinske tekster godkjennes faglig av riktig ansatt etter publisering. Nye FAQ starter likevel som utkast.

## Status fase 1a
Implementert i `src/lib/somi/planning.ts`: project_plan_get, task_manage, calendar_entry_update, calendar_entry_archive, faq_manage. Preview + confirm_token, versjonskontroll på updatedAt, enkeltbruk av bekreftelseskode, audit via collection-hooks. Testet med minnebasert Payload-erstatning (8 tester) og typecheck; **ikke** testet mot MongoDB, ChatGPT eller Claude, og **ikke** deployet.
Gjenstår i fase 1: behandlingens livssyklus (opprett/publiser/avpubliser/arkiver), bilder fra chat, mediebank, blogg planlegg/publiser, kategorier.

## Status fase 1b
Implementert: `lifecycle.ts` (treatment_create, treatment_status), `assets.ts` (media_upload, media_photo_link, media_bank, post_schedule), `schedule.ts`.
- Behandling har nytt felt `status` (published/draft/archived). Manglende status = publisert, så eksisterende sider er uendret. Utkast og arkiverte gir 404, forsvinner fra oversikt og sitemap.
- Nye behandlingssider (bare i CMS) vises med en enkel mal uten bilder, video og før/etter, og kommer i oversikt og sitemap når de er publisert. Bilder legges inn av utvikler (request_change).
- Eksisterende, indekserte sider endrer synlighet bare administrator (SETAEI). Redaktører styrer nye sider.
- Publisering oppretter oppgave «Faglig gjennomgang» (medisinske tekster godkjennes etterpå av riktig ansatt).
- Bildeopplasting henter bare https (port 443, offentlig domene), kontrollerer adressen ved tilkobling, følger ikke omdirigeringer, maks 8 MB, gjenkjenner JPEG/PNG/WebP fra innholdet, og krever bekreftet bruksrett.
- Blogg: planlagt innlegg = publisert + fremtidig publishedDate. Skjules i oversikt, forside, relaterte, sitemap og direkte side til tidspunktet er nådd.

### Ikke verifisert
- Frontend-endringene (behandlingsside, oversikt, sitemap, blogg) er typekontrollert, men ikke kjørt i nettleser eller bygget mot MongoDB.
- Bildehenting mot reell https-server og kontrollert URL etter publisering er ikke testet (tester dekker adressekontroll, filtype, flyt og avvisning).
- Ingen test fra ChatGPT eller Claude.
- Kategorier: price_category_manage (rename, reorder, remove) er lagt til.

## Status fase 2
Implementert i `src/lib/somi/inbox.ts`: team_inbox, my_activity, list_notification_recipients, notification_list, notification_mark_read, notification_send, notification_cancel, case_list, read_case, case_update, reply_case. Nye samlinger: `somi-notifications`, `somi-case-messages`.
- Varsler er interne og vises fra `sendAt` (ingen planlegger/cron; levering = tidspunktet er nådd). Ingen push, e-post eller SMS.
- Saker: tilgang krever `customerAccess`. Notat/svarutkast lagres internt; ingenting sendes til kunde. `reply_customer` er ikke laget.
- Medarbeidere ser bare egne varsler og egen aktivitet. Notatinnhold vises ikke i my_activity.
- Testet med minnebasert Payload-erstatning (13 nye tester). Ikke testet mot MongoDB eller fra ChatGPT/Claude, og ikke deployet.
- Adminpanelet viser ikke automatisk nye samlinger i modul-oversikten (modules.ts er ikke endret).

## Status fase 3
Implementert: `receptionist.ts`, `app/api/somi/receptionist/route.ts`, `components/Receptionist.tsx` (montert i frontend-layout), `site.ts` (seo_search_terms, home_campaign).
- Resepsjonisten er **regelbasert**, ikke en språkmodell: den svarer på pris, varighet, forberedelser, etterbehandling, forløp, hvem som passer, sidens FAQ, booking og kontakt, utelukkende fra publisert innhold (kode + CMS, prisliste, footer). Utkast/arkiverte behandlinger gir ingen kontekst. Ingen kundedata, ingen innlogging, ingenting lagres eller logges.
- Individuelle/medisinske spørsmål besvares ikke; kunden henvises til gratis konsultasjon og kontaktinfo. Kontaktinfo kommer fra footer-innstillingene og oppgis bare hvis den finnes.
- Booking: lenke til bookingsystemet (`somi.bestille.no`). Ingen påstand om integrasjon eller ledige tider.
- Widget: nederst til høyre, åpner aldri av seg selv; kort boble (ca. 5 s) på behandlingssider, én gang per behandling per økt; sender sidetype, slug og canonical URL, oppdateres ved navigasjon; Esc lukker; fokus flyttes; ≥44 px trykkflater; 16 px inputfont; reduced motion respektert i CSS; bredde tilpasset smale skjermer.
- Sikkerhet: opprinnelseskontroll, 20 spørsmål/min og 100/time per IP (i minnet, nullstilles ved restart), maks 500 tegn, slug og canonical valideres.
- Mulig senere: språkmodell for friere spørsmål (krever Anthropic-kreditt og egen vurdering).

### Ikke verifisert (fase 3)
Widgeten er ikke kjørt i nettleser (Z Fold, tastatur, skjermleser, reduced motion må testes manuelt eller med Playwright). Svarene er testet mot syntetiske data, ikke mot produksjonsinnhold. Rate limit bak nginx forutsetter at `x-real-ip` settes av proxyen.

## Status fase 4 (kontrakt og bevis)
Implementert:
- `src/lib/somi/manifest.ts` og verktøyet `si_manifest`: core_version, adapter_version, commit (fra `SOMI_COMMIT`/`GIT_COMMIT`, ellers «unknown»), antall verktøy på server og for innlogget bruker, skjema-hash (server og bruker), capabilities og hva som ikke er verifisert. MCP `initialize` rapporterer samme adapterversjon.
- `VERIFICATION` i manifestet er `null` for e2e_chatgpt, e2e_claude, mongodb_integration og browser_widget. **Så lenge noen er `null` er status `unverified`, og SOMI skal ikke omtales som v1.9-godkjent.**
- `tests/e2e/somi-mcp-contract.mjs`: protokolltest mot kjørende endpoint (401 + WWW-Authenticate, verktøyliste og manifest per rolle, rolleisolasjon, uautoriserte kall, feilinput, preview/confirm, engangs bekreftelse, retry med samme request_id, opprydding, resepsjonist). Bruker bare syntetiske data. **Ikke kjørt** (krever staging og tokens). CI sjekker bare syntaks.
- `docs/SOMI-E2E-CHECKLIST.md`: 15 scenarier som må kjøres manuelt i faktiske ChatGPT- og Claude-klienter, med resultattabell.
- `tests/int/somi-manifest.int.spec.ts`: manifestet er deterministisk, hash endres når skjema endres, tilgang speiler rolle, og **hvert registrerte verktøy må stå i denne matrisen** (CI feiler ellers).
- Panelmodulene lenker til nye samlinger (saksmeldinger, interne varsler).

### Hva «ferdig» krever (ikke gjort)
1. Merge etter gjennomgang av SETAEI, deploy etter verifisert produksjonsgren (default er `nextjs-app`).
2. MongoDB-integrasjonstest og nettleser-/Playwright-test av widgeten.
3. Kontrakttest og E2E-sjekkliste med resultater, og deretter oppdatering av `VERIFICATION` med dato og commit.
4. Beslutning om språkmodell for resepsjonisten, og om push/e-post skal godkjennes.

## Status MongoDB- og nettlesertest (2026-12-18)
Kjørt lokalt mot en disponibel MongoDB 7.0 (replica set, egen port, tom database) og en produksjonsbygget Next-server på egen port. Ikke kjørt mot produksjon eller kundedata.
- `tests/int/somi-db-phases.int.spec.ts` (6 tester, ekte database): plan/kalender/FAQ, behandlingens livssyklus inkl. eierregel for indeksert side, innboks og varsler med planlegging, saker (ingen sending til kunde), mediebank og planlagt blogg (synlighetsfilter i ekte spørringer), forsidetekster/SEO-lesing/manifest/resepsjonist-kontekst. Sammen med `somi-db.int.spec.ts`: 17/17 på to friske databaser.
- `npm run build` fullført. `tests/somi-browser.mjs` (admin, MCP, OAuth): 3/3 PASS.
- `tests/somi-widget-browser.mjs` (nytt, Chromium): 12 sjekker PASS – boble ca. 5 s uten autoåpning eller forespørsel, ikke gjentatt i økta, trykkflater ≥ 44 px, tastatur (Enter, fokus, Esc, fokus tilbake, Tab), svar uten personopplysninger i forespørsel, medisinsk spørsmål gir overføring, ingen kundedata ved instruksjonsangrep, ingen overflyt/panel innenfor skjerm ved 344/390/673/884/1440 px (Z Fold-bredder), tilgjengelige navn og aria-live, nettverksfeil, reduced motion, 404 for ukjent behandling.
- CMS-only behandling: publisert gir 200, utkast og arkivert gir 404.
- **Fortsatt ikke gjort:** test på ekte Z Fold-enhet, skjermleser (VoiceOver/TalkBack), ChatGPT/Claude-E2E. `VERIFICATION` i manifestet er derfor uendret (`mongodb_integration` og `browser_widget` settes først etter at CI har kjørt grønt på PR-en).

## Status 26.12.2026 (commit 24d60a9)
- Kjørt lokalt mot isolert MongoDB (egen port, tom base): database 19/19, `test:somi` 125/125, produksjonsbygg, nettlesertest 3/3, widget 13/13, kontraktscript 26/26 med eier, redaktør, ansatt og leser.
- Den offentlige resepsjonisten er produksjonsversjonen (PR #236) og er **avslått** (`SOMI_FRONT_RECEPTIONIST_ENABLED=false`). Bryteren leses ved bygg for widgeten, så å slå den på krever ny utrulling.
- **Ikke gjort:** ChatGPT-E2E, Claude-E2E etter `docs/SOMI-E2E-CHECKLIST.md`, ekte Z Fold-enhet, skjermleser. Manifestet rapporterer derfor `unverified`.
