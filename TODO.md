# OPTIC // 0x618 — Build Todo

Tracking prompt.md phases. One commit per phase. Updated as each phase lands.

- [x] **Phase 0 — Scaffold:** layout, `package.json`, `.gitignore`, `profile.config.json` + config README, fixture data, tokens
- [x] **Phase 1 — Pipeline:** `npm run build:fixture` → `dist/hero.svg` (static, avatar embedded once) + generated README
- [x] **Phase 2 — Hero:** reticle, filter ghosting, rings, scanline, status pulse, reduced-motion frame
- [x] **Phase 3 — Matrix:** 3 cells, truncation-safe, staggered sheen
- [x] **Phase 4 — Telemetry:** 26 bars, wave animation, readout row
- [x] **Phase 4.5 — Fonts:** build-time Google Fonts subset embed (IBM Plex Sans 600 / IBM Plex Mono 400), disk cache, fallback tested
- [x] **Phase 5 — README + rule:** generated README per §9, alt texts, divider module
- [x] **Phase 6 — Validate + QA:** validator passes; screenshots 880/360 × reduced-motion on/off × white/dark, inspected
- [x] **Phase 7 — Workflow + docs:** `.github/workflows/render.yml`, `docs/DEPLOY.md`
- [x] **Phase 8 — Live run:** `npm run build` (live) + validate, or report blocker — live output committed (`source: "live"`); `--release` passes since owner filled the matrix values (2026-12-12)

## User TODOs (block `--release`)
- [x] `profile.config.json` matrix `focus` ×3 — filled from owner-stated profile (2026-12-12)
- [x] `profile.config.json` matrix `now` ×3 — filled from owner-stated profile (2026-12-12)
- [x] Matrix `stack` values — set from owner-stated profile (TypeScript/Bun/Next.js/TanStack Start/Tauri, Rust learning); edit freely as work changes
- [ ] Optional: add dispatch `links` (currently empty — section omitted)

## Notes
- Login resolved from API for id 61818435: `obsessedwithweb` (name `RMA`, 20 public repos).
