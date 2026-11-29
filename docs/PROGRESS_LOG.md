# SOMI progress log

## 2026-11-29 – SEO recommendation fix (9705f7e) deployed

- Live on 5.249.252.88 since 10:06:16 UTC. Build 79Id3vs8hNuPxideGQ6rz.
- Pre-deploy checks (local, GitHub Actions did not run because the commit was pushed directly to nextjs-app): typecheck, 22 SOMI tests, 1 new SEO test, 11 database tests, browser tests, production build. Database/browser tests used a disposable MongoDB.
- After deploy: public pages 200, /api/somi/agent 401, live seo_overview shows 98 impressions / 17.89 (hudpleie sandnes) and 147 / 44.04 (permanent sminke).
- Restart: the old process ignored SIGTERM and was killed after 90 s (10:04:45–10:06:16). Same timeout seen in earlier restarts on 2026-11-28. Public availability during that window was not measured.
- Rollback: /home/ubuntu/backups/somi-seo-fix-20261129 (previous-next, previous-commit.txt). Previous build id gKVDu-vs94Sna_BpGIoLA, built from tree of 0d73658. Move previous-next back to .next, check out the previous commit, restart somi-klinikken.service.
- No database, role or content changes.

Open:
- /opt/setaei-ops/somi_seo_publish.py (lines 95-96) still hardcodes the old numbers in latest.json. The app overrides them on read, matched by exact action title.
- tests/int/somi-seo.int.spec.ts is not part of `npm run test:somi`, so CI does not run it.
- somi-klinikken.service stop timeout.
