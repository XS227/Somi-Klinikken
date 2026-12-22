# Tripletex · lønn til kontroll

Denne modulen lager lokale utkast for ordinær timelønn, ett per ansatt. Tripletex-tilkoblingen bestemmer selskap og miljø. Ingen API-kall oppretter lønnstransaksjoner. Endelig lønnsslipp, trekk, tillegg, ferie, bokføring og betaling håndteres separat i Tripletex.

1. Koble til riktig selskap. Sett SI_PAYROLL_DIR til en dedikert, varig mappe utenfor webroten (0700, eier = appens bruker, kryptert volum, én server). Uten innstillingen er funksjonen av. SIpress bruker fortsatt testmiljø, og krever også SI_PAYROLL_CLIENT_ID for MCP. Bruk bare en egen betrodd klient. SOMI og Sten krever administrator.
2. Velg måned i Tripletex-panelet. Lim inn en kontrollert timeliste uten overskrift. Format per linje er Tripletex-ansatt-ID;YYYY-MM-DD;hele minutter;timesats i øre. Eksempel for 7,5 timer à 250 kr er 17;2026-06-01;450;25000. Én linje per ansatt og dag. Kontroller selv at ID og sats er riktige og at alle timer er med. Ingen direkte synk av timer. Avrunding til nærmeste øre per ansatt per måned.
3. Bekreft importen. Be SI om å klargjøre lønnsutkast for juni 2026 (prepare_payroll med month 2026-06), eller bruk knappen. Bare periode og status returneres til assistenten.
4. Åpne perioden i panelet og kontroller dagene. En erstatningsimport forkaster uferdige utkast. Godkjenn hele perioden lokalt etter kontroll. Godkjent måned sperres. Håndter senere korreksjoner i Tripletex. Ikke bruk løsningen til blandede satser samme dag, overtid eller fastlønn.
5. Oppbevar filer som sensitive lønnsdata. Begrens tilgang, ta sikkerhetskopi og følg bedriftens sletterutiner. Kontroller testdata og tilgang før aktivering. Test at en uautorisert konto avvises.
