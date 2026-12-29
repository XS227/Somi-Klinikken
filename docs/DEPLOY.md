# Utrulling

Produksjon kjører på samme server som koden: `somi-klinikken.service` (`npm start`, port 3002) bak nginx, med lokal MongoDB.

## Rutine

1. PR er merget til `nextjs-app` og CI er grønn.
2. På serveren: `bash deploy/release.sh`.
3. Skriptet gjør, i rekkefølge: preflight (ren arbeidskopi, diskplass) → backup av `.env` og databasen (EJSON), og flytting av forrige `.next`, til `~/backups/somi-deploy-<tid>/` → stopper tjenesten og bytter til `nextjs-app` → `npm ci` hvis låsfilen er endret → bygg → start og helsesjekk → verifiserer sentrale sider og media → skriver `rollback.sh`.
4. Feiler bygg eller verifisering, rulles forrige versjon tilbake automatisk.

Tjenesten er nede ca. 3–5 minutter under bygg.

## Tilbakerulling

```bash
bash ~/backups/somi-deploy-<tid>/rollback.sh
```

Etter en vellykket utrulling beholdes bygget fra de 5 siste (`SOMI_KEEP_BUILDS`). Database, `.env` og commit-nummer beholdes i alle kopier. Eldre versjoner må bygges på nytt fra commit-nummeret.

Databasen røres ikke av tilbakerulling; eksporten i samme mappe er til manuell gjenoppretting.

## Miljø

`.env` ligger kun på serveren (se `.env.example` for navnene). Viktige variabler: `DATABASE_URL`, `PAYLOAD_SECRET`, `VIPPS_*`, `SOMI_VIPPS_STAFF_PHONES`, og `HANO_API_BASE` / `HANO_API_KEY` når Hano gir tilgang.

Nginx-konfigurasjon: `deploy/nginx/`. Gjenoppretting etter serverfeil: [docs/INCIDENT-2026-11-07-FRONTEND-RECOVERY.md](INCIDENT-2026-11-07-FRONTEND-RECOVERY.md).
