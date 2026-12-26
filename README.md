# SOMI Klinikken

Nettsted, kundeløsning og redaksjonspanel for **[SOMI Klinikken](https://somiklinikken.no)**, en hudklinikk i Langgata 31, Sandnes (hudpleie, laser, permanent makeup, bryn og vipper, injeksjoner).

> Standardgrenen er **`nextjs-app`**. Grenen `main` er det gamle statiske nettstedet og beholdes bare som historikk.

## Hva løsningen gjør

| Område | Hva | Hvor |
|---|---|---|
| **Offentlig nettsted** | Forside, behandlinger, priser, team, om oss, resultater, blogg, gavekort, kontakt | `src/app/(frontend)/` |
| **Behandlinger i CMS** | Tekster, priser og videoer kan redigeres i panelet, med forhåndsvisning og angre | `src/lib/content/`, `src/lib/somi/treatments.ts` |
| **Nytt fra SOMI** | Blogg med Instagram Reels (aktiv visning, samtykke, direktelenke) og import med forhåndsvisning | `src/components/ReelEmbed.tsx`, `scripts/import-nytt-fra-somi.mjs` |
| **SOMI-videospiller** | Egen stående videospiller med spilleliste for alle klippene | `src/components/SomiVideoPlayer.tsx` |
| **SOMI Circle** | Kundeklubb: Vipps-innlogging, medlemskap og samtykke til e-post/SMS, Min side | `src/app/(frontend)/circle`, `min-side`, `src/lib/circle.ts` |
| **Timebestilling** | Forhåndsvisning med ekte behandlinger og Vipps; ledige tider via Hano når tilgangen er klar | `public/booking-demo/`, `src/lib/booking/`, `docs/HANO-INTEGRASJON.md` |
| **SOMI-panelet** | Redaktør- og eierverktøy, SOMI-agent (MCP/OAuth), SEO-oversikt, godkjenning for SEO og integrasjoner | `src/lib/somi/`, `src/app/api/somi/`, `docs/SOMI-PANELET.md` |
| **Digital resepsjonist** | Svarer fra publisert innhold og prisliste, uten KI-modell og uten lagring av meldinger | `src/lib/somi/receptionist.ts` |
| **Kampanjer og nyhetsbrev** | Kampanjesider og nyhetsbrevmodul (kun admin) | `src/app/(frontend)/kampanje`, `src/collections/Newsletter*` |

Utviklingen over tid står i [CHANGELOG.md](CHANGELOG.md).

## Teknologi

Next.js (App Router, webpack-bygg) · [Payload CMS 3](https://payloadcms.com) · MongoDB (replica set) · TypeScript · Vitest · Playwright · Vipps Logg inn (OIDC + PKCE) · nginx + systemd på egen server.

Arkitekturen er beskrevet i [docs/ARKITEKTUR.md](docs/ARKITEKTUR.md).

## Kom i gang

```bash
cp .env.example .env     # fyll inn lokale verdier, aldri hemmeligheter i Git
npm install
npm run dev              # http://localhost:3002
```

Nyttige kommandoer:

| Kommando | Formål |
|---|---|
| `npm run typecheck` | TypeScript uten utdata |
| `npm run test:somi` | Panel-, OAuth-, innholds- og nyhetsbrevtester |
| `npx vitest run tests/int` | Alle integrasjonstester |
| `npm run build` / `npm start` | Produksjonsbygg og -start |
| `npm run generate:types` | Regenerer `src/payload-types.ts` (kreves etter endring i collections; CI feiler uten) |
| `npm run somi:grant-owner -- epost` | Gi første eier tilgang fra serveren |

Uten database rendres forsiden, `/om` og `/booking`; sider som leser CMS (`/behandlinger/[slug]`, `/blogg`) trenger MongoDB.

## Arbeidsflyt

1. Lag en gren fra `nextjs-app`, endre, åpne **pull request** mot `nextjs-app` (se [CONTRIBUTING.md](CONTRIBUTING.md)).
2. CI (`.github/workflows/somi-panel.yml`) kjører typesjekk, tester, byggesjekk og at genererte typer er oppdatert.
3. Etter merge rulles `nextjs-app` ut med `deploy/release.sh` (backup, bygg, helsesjekk, automatisk tilbakerulling). Se [docs/DEPLOY.md](docs/DEPLOY.md).

## Profil og regler

Merkevaren (kullgrå `#383838`, dempet rosa `#ddb3b3`, Georgia/Corbel) står i [CLAUDE.md](CLAUDE.md) og på siden `/branding`. Rosa brukes som aksent, aldri hvit tekst på rosa. Ingen medisinske råd, resultatløfter eller oppdiktede priser og tider i løsningen. SEO, URL-er og integrasjoner endres bare etter godkjenning fra eieren.

## Dokumentasjon

| Dokument | Innhold |
|---|---|
| [docs/ARKITEKTUR.md](docs/ARKITEKTUR.md) | Oppbygging, dataflyt, sikkerhetsgrenser |
| [docs/DEPLOY.md](docs/DEPLOY.md) | Utrulling, backup og tilbakerulling |
| [docs/SOMI-PANELET.md](docs/SOMI-PANELET.md) | Panel, roller, SOMI-agent |
| [docs/SOMI-CIRCLE.md](docs/SOMI-CIRCLE.md) | Plan og prinsipper for kundeklubben |
| [docs/HANO-INTEGRASJON.md](docs/HANO-INTEGRASJON.md) | Status og behov for timebestillingskobling |
| [docs/INCIDENT-2026-11-07-FRONTEND-RECOVERY.md](docs/INCIDENT-2026-11-07-FRONTEND-RECOVERY.md) | Serverhendelsen 7. november 2026 |
| [docs/historikk/](docs/historikk/) | Arkiv over avsluttede grener |

## Status (20. desember 2026)

Åpent: kobling til Hano (venter på API-tilgang), avklaring av vilkår og fordeler i SOMI Circle, SOMI SI Core (#175) og panelets merkevarefiks (#176).
