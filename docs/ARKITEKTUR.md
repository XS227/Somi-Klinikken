# Arkitektur

```
Nettleser ── nginx ── Next.js (port 3002) ──┬── Payload CMS 3 (/admin, lokal API) ── MongoDB
                                            ├── /api/vipps/*       Vipps Logg inn (OIDC + PKCE)
                                            ├── /api/somi/*, /mcp  SOMI-agent, MCP og OAuth 2.1
                                            └── /api/booking/*     katalog, ledige tider (Hano), Min side-status
```

## Kode

| Mappe | Innhold |
|---|---|
| `src/app/(frontend)/` | Offentlige sider og `styles.css` |
| `src/app/(payload)/` | Admin og Payload-API |
| `src/collections/`, `src/globals/` | CMS-modeller (Behandlinger, Posts, Pages, prisliste, header/footer …) |
| `src/lib/content/` | Statisk innhold: meny, videoer, behandlingstekster |
| `src/lib/somi/` | Panelets logikk: roller, agent, resepsjonist, priser, SEO |
| `src/lib/circle.ts` | Kundeklubb: medlemmer og kundeøkter (`circle_members`, `circle_sessions`) |
| `src/lib/booking/` | Katalog fra prislisten og Hano-grensesnitt (`getProvider()` er `null` uten tilgang) |
| `public/booking-demo/` | Forhåndsvisning av timebestilling |
| `scripts/` | Import og vedlikehold (kjør med forhåndsvisning først) |
| `tests/` | Vitest (`tests/int`) og Playwright |

## Prinsipper

- **Ett innhold, to flater:** CMS-et er sannhet for behandlinger, priser og blogg; sidene leser det.
- **Ærlig grensesnitt:** ingen oppdiktede tider eller fordeler. Uten Hano-tilgang viser løsningen det og lenker til eksisterende bestilling (`somi.bestille.no`).
- **Atskilte økter:** ansatt-innlogging og kundeinnlogging deler Vipps, men har egne sesjoner og informasjonskapsler (`__Host-somi-customer`).
- **Endringer med kontroll:** KI-redigering viser før/etter, krever bekreftelse og kan angres. SEO og integrasjoner krever eierens godkjenning.
- **Personvern:** resepsjonisten lagrer ikke meldinger; Reels lastes først etter samtykke.
