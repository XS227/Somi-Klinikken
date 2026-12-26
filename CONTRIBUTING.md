# Bidra

## Grener og commits

- Standardgren: `nextjs-app`. Aldri push direkte; lag en gren og åpne PR.
- Navn: `feat/<kort-navn>`, `fix/<kort-navn>`, `docs/<kort-navn>`, `ci/<kort-navn>`.
- Commit-melding på norsk i bydeform, med prefiks: `feat(område): …`, `fix(område): …`, `docs: …`, `test: …`, `chore: …`. PR-nummer legges til ved squash-merge.
- **Første push av en gren** gjøres eksplisitt: `git push origin HEAD:refs/heads/<gren>`. Bruk ikke `git push -u` på en gren opprettet fra `origin/nextjs-app`, for da peker upstream på `nextjs-app`.

## Pull request

1. Én sak per PR. Hold merkevarefiks, CI-endringer og OAuth-fikser adskilt.
2. Kjør `npm run typecheck` og `npm run test:somi` lokalt. Endrer du et felt i en collection: `npm run generate:types` og commit `src/payload-types.ts`.
3. Beskriv hva som endres, hvordan det er testet og hva som ikke er testet.
4. CI må være grønn på selve hodet av grenen. Slå sammen med **squash**; slett grenen etterpå (GitHub gjør det automatisk).

## Regler som alltid gjelder

- Ingen hemmeligheter, nøkler eller kundedata i Git eller i PR-tekst. Verdier hører hjemme i serverens `.env`.
- Ingen medisinske råd, resultatløfter eller oppdiktede priser, tider og fordeler.
- Merkevare: se [CLAUDE.md](CLAUDE.md) og `/branding`.
- SEO-metadata, eksisterende URL-er og integrasjoner endres bare etter godkjenning fra eieren (SETAEI).
