# SOMI – serverkonsolidering fullført 29. november 2026

Dette erstatter den operative statusen i rapporten fra 28. november. Hovedflyttingen og utrullingen ble gjennomført i PR #165; denne kontrollen fullførte oppryddingen.

## Aktiv drift

| Del | Verifisert plassering/status |
|---|---|
| Domene og www | DNS peker til `5.249.252.88`. Offentlig HTTPS svarer fra samme IP. |
| SOMI-nettside og SOMI-panelet | `vps-5359843`, `/home/ubuntu/somi-klinikken`, aktiv `somi-klinikken.service`. |
| Database | Aktiv `somi-mongodb.service`, database `somi-klinikken`, replica set `rs0`. |
| Kode | Aktiv app er på `976f1ed` (PR #165). Denne oppryddingen endret ingen applikasjonskode eller klinikkinnhold. |
| SOMI-agent | Autentisert paneloppslag bekreftet eiertilgang og 11 behandlinger. |

## Fjernet fra gamle servere

- **1431514 / 5.249.255.116:** reservefrontend og tidligere kildekopier, statisk nødside og spesialsider, SOMI-vhostene, begge SOMI-oppføringene i den delte SNI-rutingen, SOMIs gamle sertifikatkopi og fornyelsesjobb, frontend-/fornyelsestjenester og den gamle forhåndsvisningstjenesten.
- Den tomme databasen `somi_rescue_frontend_20261107` på samme maskin ble kontrollert for dokumenter og fjernet. MongoDB for andre prosjekter ble beholdt.
- **vps-5348441 / 5.249.252.221:** 22 eldre SOMI-redningsfiler og klargjøringsskript i hjemmemappen ble arkivert på hovedserveren og fjernet.
- Det finnes ikke lenger aktive SOMI-tjenester, SOMI-timere, relevante gamle lytteporter eller SOMI-vhoster på de to gamle serverne. Ingen SOMI-installasjoner er igjen i de kontrollerte app-, konfigurasjons- og hjemmemappene.
- SOMI-referanser og prosjektbilder i SETAEIs eget nettsted er porteføljeinnhold og tilhører ikke SOMI-installasjonen. De ble bevart.
- På hovedserveren ble fem inaktive arbeidskopier arkivert og fjernet: `somi-build`, `somi-campaign-20261102`, `somi-november-copy-20261102`, `somi-stage` og `somi-finalize`.

## Tilbakeføringskopier – kun på hovedserveren

Plassering: `/home/ubuntu/backups/somi-consolidation-20261129`.

- Syv kontrollerte tararkiver, samlet ca. 511 MB, med gamle kildefiler/konfigurasjon fra begge maskiner, dagens aktive kildekode, inaktive hovedserverkopier og fjerningskvitteringer.
- Databasesnapshot med 25 samlinger og 117 dokumenter, eksportert med snapshot-transaksjon. EJSON-filene er lest og validert mot antallene i manifestet.
- SHA-256 og arkivinnhold er kontrollert. Dette er validering av kopiene, ikke en full gjenopprettingstest.
- Backupmappen har modus 0700 og arkiv-/datafilene 0600. Miljøfiler, sertifikatnøkler og databaseinnhold er ikke lagt i GitHub.
- Midlertidig, begrenset SSH-tilgang brukt til overføringen er fjernet fra begge avviklede maskiner. Overføringsnøkkelen på hovedserveren er slettet.

## Kontroller etter opprydding

- Forside, `/admin/login`, PMU-side, blogg og november-side: HTTP 200.
- Arianna-unntaket finnes fortsatt på november-siden.
- Den tidligere feilplasserte mediefilen svarer HTTP 200.
- `/api/somi/agent` svarer HTTP 401 uten innlogging, mens autentisert SOMI-paneloppslag fungerer.
- Begge hovedtjenestene er aktive. Nginx på den gamle maskinen består syntakskontroll etter at bare SOMI-rutene ble tatt ut.
- Ingen DNS-bytte var nødvendig i denne oppryddingen; domenet var allerede flyttet til .88.

Nyhetsbrevutsendelse, Instagram og fornyelse av Google Bedriftsprofil er separate integrasjonsoppgaver. De ble ikke aktivert under serveroppryddingen.
