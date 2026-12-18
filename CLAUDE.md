# Claude Code

This project uses the Payload CMS skill at `.claude/skills/payload/`.
Start with `.claude/skills/payload/SKILL.md` for a quick reference, then see `.claude/skills/payload/reference/` for detailed docs.

## SOMI design and panel changes

Use the [brand page](src/app/(frontend)/branding/page.tsx) as the visual reference. The plum styles in the panel are implementation details, not evidence of an approved brand exception. Check for a documented exception before retaining them.

- Use white for the main surface, charcoal `#383838` for text, dusty rose `#ddb3b3` for accents, warm grey `#e8e6e4` and beige `#ede5dd` for secondary surfaces. Use charcoal on rose. Set headings in Georgia and body copy in Corbel with a system sans-serif fallback.
- Follow the PanelLogo and PanelIcon imports in [Payload config](src/payload.config.ts). Use original assets from `public/branding/logo/` and `public/img/brand/`. Verify the sidebar, login and favicon at actual sizes. Keep the wide logo out of square slots. Check active style imports before enabling any legacy CSS.
- Audit `somi-nav`, `panel.scss`, `custom.scss`, agent and status marks, and the card around VippsLoginButton. Preserve the Vipps mark. Distinguish the primary consent action from secondary cancellation, including keyboard focus. Check card numbers and small labels against 4.5:1 for normal text. Give status a text label.
- Capture browser screenshots of login, consent, navigation and grids at 320, 390, 768 and 1280 CSS px. Check Fold cover and inner screens when available. Report simulated widths separately from device checks. Verify long labels, zoom and keyboard operation.
- Keep public-page palette reviews, CI changes and OAuth fixes separate from panel styling. Preserve [editor and owner permissions](docs/SOMI-EDITOR-APPROVAL-2026-11-29.md). For auth changes, verify the full return to `/admin/somi-connect` after Vipps.
- Submit a PR into `nextjs-app`. Run `npm run typecheck` and `npm run test:somi`. Verify browser and database jobs for the actual head in [SOMI panel checks](.github/workflows/somi-panel.yml). Direct pushes to nextjs-app do not currently trigger that workflow.
