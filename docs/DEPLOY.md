# Publishing OPTIC // 0x618

The build renders four SVG modules (`dist/hero.svg`, `dist/matrix.svg`,
`dist/telemetry.svg`, `dist/rule.svg`) and `README.md` from
`profile.config.json` + live GitHub API data. Nothing is published from this
working copy automatically — no remote is configured and nothing was pushed.

## Before you publish: the release gate

Validation in `--release` mode (which the workflow runs) **fails while any
`TODO` remains** in `profile.config.json` or generated output. The matrix
`focus`/`stack`/`now` values were completed from the owner's stated profile
(full-stack TypeScript/Bun, Next.js, TanStack Start, Tauri; Rust learning),
and `--release` passes on the committed live output. If you edit values back
to placeholders, the workflow's validate step will fail and no rendered
output will be committed until they are filled again.

## Publish commands

1. Create a **public** repository named exactly `<login>/<login>`
   (`obsessedwithweb/obsessedwithweb`) on GitHub. Create it empty — do not
   initialise it with a README, or the first push will conflict.
2. Push this working copy to it:

```sh
git remote add origin git@github.com:obsessedwithweb/obsessedwithweb.git
git push -u origin main
```

(HTTPS works too: `https://github.com/obsessedwithweb/obsessedwithweb.git`.)

3. In the new repo: **Settings → Actions → General → Workflow permissions →
   Read and write permissions**. The bot needs this to commit the rendered
   `dist/` and `README.md` back.
4. **Actions → Render profile → Run workflow** for the first manual run,
   then check the profile page.

## Optional but recommended: PROFILE_TOKEN

The workflow uses `secrets.PROFILE_TOKEN || secrets.GITHUB_TOKEN`. The
default `GITHUB_TOKEN` is scoped to the repository and may return **empty
contribution data** for the user query — the build then fails by design
(exit 1, output untouched) with a message pointing here. To make the 6-hour
schedule reliable, add a repository secret `PROFILE_TOKEN`: a classic PAT
with `read:user` is the simplest verified scope. Keep it a secret; never
commit it.

## Local development

```sh
npm run build:fixture   # offline fixture data -> dist/ + README.md
GH_TOKEN=<pat> npm run build   # live data
npm run validate        # dev validation
bun scripts/qa.mjs      # screenshots into qa/ (first time: bunx playwright install chromium)
```

## Decisions and known risks

- **Cache busting:** images are referenced as `./dist/<name>.svg?v=<hash>`
  with fixed filenames (per spec §5/§7). Whether GitHub's image proxy always
  honours the query string could not be verified from here (no push was
  permitted during the build). If stale images appear after a data change,
  switch to content-hashed filenames and delete stale files in the build.
- **Ghosting filter:** `feColorMatrix` matrices must contain exactly 20
  numbers — a 19-value matrix is invalid and browsers silently drop the
  filter (the ghosts render unfiltered). The hero matrices are verified
  20-value. Ghosting was screenshot-verified in Chromium and Firefox;
  **Safari rendering is untested** (filters and CSS animations inside
  SVG-as-image have historically been partial there — the static frame is
  complete without animation, and `prefers-reduced-motion` stops all loops).
- **Disciplines wrap to two lines** in the hero (deviation from the single
  spec line, which truncates at 28 units in the 452-unit column).
- **Disciplines/titles overridden by the owner:** the prompt's default
  disciplines (`ANDROID · SECURITY RESEARCH · AI/ML`) and matrix titles were
  replaced with the owner's actual profile (`WEB APPS · BACKEND SYSTEMS ·
  TAURI DESKTOP`) — stated facts take precedence over the template defaults.
- **Real Markdown text:** the README includes one plain text line under the
  hero (`Name (@login) — disciplines`) in addition to alt texts, so key
  facts exist as Markdown, not only inside images.
- **Matrix titles/values** use build-time truncation plus a bounded
  `textLength` squeeze (≤25% titles, ≤15% values) instead of ever overflowing
  a cell.
- **Determinism:** no timestamps in any output. The 6-hour schedule commits
  only when the underlying data changed.
- **SHA-256 repository:** this repo uses git's SHA-256 object format.
  `actions/checkout` needs v6.0.3+ (v4 fails fetching by SHA with
  "couldn't find remote ref"); the workflow pins `actions/checkout@v6`.
  Local pushes require a git built with SHA-256 support (`git init
  --object-format=sha256` must work).
- **Avatar:** fetched at `&s=256` and embedded once as a base64 data URI.
  Changing the avatar changes the content hash and therefore the output.
- **Custom fonts (build-time only):** IBM Plex Sans 600 + IBM Plex Mono 400
  are subsetted by glyph via the Google Fonts API during the build and
  embedded as base64 `@font-face` data URIs — no font URL ever appears in an
  SVG. Subsets are cached in `src/assets/font-cache/` (committed; the
  workflow commits new cache entries when rendered text changes). If a fetch
  fails with no cache, the build falls back to system fonts and records
  `fonts: "fallback"` in `dist/.meta.json` (release validation then fails).
  Verified rendering in Chromium and Firefox; Safari untested, system
  fallback stack retained regardless.
