# OPTIC // 0x618 — Build Todo

Tracking prompt.md phases. One commit per phase. Updated as each phase lands.

- [x] **Phase 0 — Scaffold:** layout, `package.json`, `.gitignore`, `profile.config.json` + config README, fixture data, tokens
- [x] **Phase 1 — Pipeline:** `npm run build:fixture` → `dist/hero.svg` (static, avatar embedded once) + generated README
- [x] **Phase 2 — Hero:** reticle, filter ghosting, rings, scanline, status pulse, reduced-motion frame
- [ ] **Phase 3 — Matrix:** 3 cells, truncation-safe, staggered sheen
- [ ] **Phase 4 — Telemetry:** 26 bars, wave animation, readout row
- [ ] **Phase 5 — README + rule:** generated README per §9, alt texts, divider module
- [ ] **Phase 6 — Validate + QA:** validator passes; screenshots 880/360 × reduced-motion on/off × white/dark, inspected
- [ ] **Phase 7 — Workflow + docs:** `.github/workflows/render.yml`, `docs/DEPLOY.md`
- [ ] **Phase 8 — Live run:** `npm run build` (live) + validate, or report blocker

## User TODOs (block `--release`)
- [ ] `profile.config.json` matrix `focus` ×3 (currently `TODO`)
- [ ] `profile.config.json` matrix `now` ×3 (currently `TODO`)
- [ ] Review matrix `stack` values (auto-derived from public repo languages at scaffold time)

## Notes
- Login resolved from API for id 61818435: `obsessedwithweb` (name `RMA`, 20 public repos).
