# Tripletex i SOMI

Administrator finner Tripletex i panelet. GET viser oppsett uten eksterne kall. Knappene bruker POST og kontrollerer innlogging, eierrolle og opprinnelse. Redaktører sender ønsker via Utvikler og godkjenning.

## Oppsett ved SETAEI

1. Opprett et internt API-token for klinikkens eget testselskap i Tripletex med tilgang til å lese saldo. Bruk kun testdata.
2. Legg SOMI_TRIPLETEX_API_TOKEN i serverens hemmelighetslager og sett SOMI_TRIPLETEX_COMPANY_ID til Tripletex sin interne selskaps-ID. SOMI_TRIPLETEX_ENV er test som standard. Start tjenesten på nytt.
3. Test tilkoblingen og sammenlign månedstallene med Tripletex. Inntekter omfatter 3000–3999. Netto er summen med motsatt fortegn for 3000–8799. Ufullstendige svar avvises.
4. Etter godkjenning kan SETAEI bytte til live med egne produksjonsverdier. Fjern tokenet og start på nytt for å koble fra. Tilbakekall også tokenet i Tripletex.

Kun selskap og aggregerte tall hentes. Ingen journaler, kundekort, ordre, fakturaer eller betalinger sendes. Avklar betalingskilde, avgiftsbehandling og skjæringsdato før en eventuell egen bokføringsflyt bygges.
