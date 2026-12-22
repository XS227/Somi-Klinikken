# SI · timelister og lønnsslipper i Tripletex

Direkte modus krever både SI_PAYROLL_DIR (privat, varig, 0700, kryptert volum utenfor webroten, én server per firma) og SI_PAYROLL_PLAN (JSON fra serverens hemmelighetslager). Behold mappen ved deploy. Bruk bare én lønnsintegrasjon per selskap. SIpress er fortsatt i test og krever SI_PAYROLL_CLIENT_ID for autorisert MCP-klient. SOMI og Sten krever eier. Bruk Tripletex-tilkoblingen med tilgang til timer, lønnsarter og opprettelse av lønnskjøring. Test med eget testselskap først.

Eksempel med interne Tripletex-ID-er og timesats i øre:

```json
{"env":"test","company":7,"day":25,"employees":{"17":{"activity":4,"salaryType":31,"rateOre":25000}}}
```

day er bilagsdag i valgt måned, 1–28. Alternativt erstatt day med "month":"2026-06","date":"2026-06-30" for en låst enkeltperiode. Kontroller oppsettet ved lønnsendring. Kun ordinære timer med én sats, aktivitet og aktiv lønnsart per angitt ansatt. Velg lønnsart for timelønn. Ikke bruk for ansatte med andre påkrevde tillegg, flere arbeidsforhold, ferie, fravær eller overtid. Satsene er ikke prosjektets fakturapris. Bare de oppførte ansatte hentes.

1. Be SI om prepare_payroll med month i YYYY-MM eller velg Hent i panelet. GET /timesheet/entry bruker neste måneds første dag som eksklusiv grense. Hver timeføring må ha approved=true (prosjektgodkjent, ikke attestasjon av lønn). Ufullstendige svar, 1000 eller flere rader per kall, ukjent aktivitet, duplikater, tom måned og brøkdeler av minutter stopper prosessen. SI returnerer bare måned og status.
2. Kontroller alle dager, satser, bruttobeløp, miljø, selskap, lønnsarter og dato i panelet. Hent på nytt ved endringer. Bare den separate godkjenningsknappen kan opprette. Grunnlaget leses på nytt og sammenlignes. Eksisterende lønnsslipp samme måned stanser innsending.
3. POST /salary/transaction/:createSalaryRun med ansatt-ID-er, addDefaultSpecifications=false, deretter PUT /salary/transaction/{id}/:addSpecification per lønnsslipp. Dette er beta i OpenAPI. Tripletex beregner trekk. Kontrollér åpen kjøring og bruttobeløp i Tripletex. SI utfører ikke sluttføring, utsending, betaling eller a-melding.
4. Ved ukjent resultat eller delvis suksess låses perioden for nye forsøk. Søk etter SI og revisjons-ID i Tripletex, sjekk kjørings-ID og hver lønnslinje. Avstem manuelt i Tripletex. Ikke slett sperren eller forsøk på nytt automatisk. For SOMI kan en avbrutt prosess etterlate .lock-mappe som må kontrolleres av driftsansvarlig før opplåsing. Begrens tilgang, ta sikkerhetskopi, følg sletterutiner.
5. Uten SI_PAYROLL_PLAN er manuell import og lokal godkjenning fortsatt tilgjengelig for ikke-synkroniserte perioder. En tidligere lokal godkjenning er aldri samtykke til innsending.

Kontrakt: https://tripletex.no/v2/openapi.json . Valider mot testmiljø før bruk. Testene bruker kun syntetiske svar.
