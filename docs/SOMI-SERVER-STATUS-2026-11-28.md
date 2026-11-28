# SOMI: kontroll av serverplassering 28. november 2026

Kontrollert via fjernforbindelse til alle tre servere. Dette er en tilstandsrapport; ingen DNS, produksjonsfiler eller tjenester er endret i kontrollen.

| Server | Rolle og kontrollert status |
|---|---|
| `vps-5359843`, `5.249.252.88` | Riktig hovedserver. Nå 7,8 GiB RAM, 193 GB disk og ca. 83 GB ledig. Aktiv SOMI i `/home/ubuntu/somi-klinikken`; både `somi-klinikken.service` og `somi-mongodb.service` kjører. |
| `1431514`, `5.249.255.116` | Midlertidig offentlig frontend. DNS for rot og www peker hit. `somi-frontend.service` kjører fra `/opt/somi-live-frontend`; `/admin` og CMS-API er deaktivert. Ca. 1 GB RAM. |
| `vps-5348441`, `5.249.252.221` | Ingen aktiv SOMI-systemtjeneste eller hovedinstallasjon i de kontrollerte standardmappene. Eldre redningsfiler og SOMI-skript finnes i `/home/ubuntu`. |

## Data og filer

- Hoveddatabasen er `somi-klinikken` på hovedserverens lokale MongoDB-port 27017. Tjenesten bruker `/home/ubuntu/somi-mongodb-data`. Den inneholder 10 sider, 10 blogginnlegg, 11 medieposter, 3 brukere og ett nyhetsbrevutkast. Abonnent- og leveringssamlingene er tomme. Ingen bruker- eller brevinnhold er eksportert.
- Behandlingssamlingen i databasen er tom; eksisterende behandlings-/prisfil `public/data/treatments.json` finnes. Dette må ikke tolkes som at behandlingssidene er borte: de testede offentlige sidene svarer direkte på hovedserveren.
- Den midlertidige serverens SOMI-redningsdatabase har ingen dokumenter i de kontrollerte bruker-, side-, blogg-, media- eller nyhetsbrevsamlingene. Den er ikke hoveddatabasen.
- Alle 60 kontrollerte bilde-/SVG-filer under den midlertidige frontens `public/img` og `public/media` finnes med identisk SHA-256 på hovedserveren.
- Hovedserveren har dessuten `media/Before after Øyebryn 3.jpg`. Mediekonfigurasjonen bruker `public/media`, og akkurat denne filens `/api/media/file/...`-adresse svarer 500. De øvrige 10 medieadressene svarer 200. Filen er til stede, men må plasseres i riktig mappe ved klargjøring; originalen må bevares.

## Kode og oppsett før tilbakeflytting

1. Hovedserverens aktive arbeidskopi er på `deploy/pmu-verbatim-20261022`, commit `b569490`, med 17 endrede/uregistrerte oppføringer. Blant dem ligger novemberinnhold, bookingsider og kundeklubb-demo. Ikke bruk reset eller overskriv arbeidskopien. Ta vare på disse endringene og sammenlign dem med GitHub før utrulling.
2. Den midlertidige fronten er en redningsversjon (`emergency-nextjs-20261107`). Den viser Arianna-unntaket i novemberteksten; hovedserverens novembertekst og varselkomponent mangler dette unntaket. Sammenstill gjeldende innhold før DNS flyttes.
3. Det nye SOMI-panelet og agenten finnes i PR #164. `/api/somi/agent` finnes ikke på den aktive hovedserveren ennå.
4. MongoDB kjører som standalone, uten replica set. Det nye panelets logg-/skriveflyt er testet med transaksjoner og krever at databaseoppsettet klargjøres før utrulling. Denne endringen skal bare gjelde SOMIs MongoDB-tjeneste; andre prosjekters databaser må ikke berøres.
5. Vipps-innstillinger og Payload-hemmelighet finnes på hovedserveren. SMTP-host og avsender for nyhetsbrev er ikke satt i den kontrollerte applikasjonskonfigurasjonen. Ikke marker e-postlevering som aktiv før oppsett og test.
6. Når kode, filplassering og databaseoppsett er kontrollert: test hovedserveren med domenet bundet til mål-IP, deretter flytt DNS tilbake fra `5.249.255.116` til `5.249.252.88`. Behold den midlertidige løsningen til tilbakeflyttingen er verifisert.

GitHub-kontrollene for første commit bestod typekontroll, 18 enhetstester, 5 databasetester og produksjonsbygg. Nettleserinstallasjonen stoppet fordi `ubuntu-latest` ble Ubuntu 26.04, som Playwright 1.58 ikke støtter. Arbeidsflyten er derfor bundet til Ubuntu 24.04; nettlesertestene var allerede kjørt og bestått lokalt.
