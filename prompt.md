# Custom fonts: yes, but at build time, not at runtime

**Linking Google Fonts directly won't work.** A `<link>`, `@import url(fonts.googleapis.com…)` or `url(https://fonts.gstatic.com…)` inside an SVG shown via `<img>` is blocked, so the text falls back to system fonts.

**What does work:** use the Google Fonts API in your **build script**, download the font file, and **embed it as base64** in the SVG's `@font-face`. The SVG stays fully self-contained, and the Google Fonts API is only used while building.

---

## How it works

| Step | Detail |
|---|---|
| 1. Request CSS | `https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@600&text=<exact glyphs>` |
| 2. Send a modern browser `User-Agent` | Otherwise Google returns TTF instead of woff2 (larger) |
| 3. Parse the `url(https://fonts.gstatic.com/…woff2)` from the response and download it | |
| 4. Base64 it into `@font-face { src: url(data:font/woff2;base64,…) }` | Inlined in that SVG's `<style>` |
| 5. Keep a system fallback | `font-family: "Space Grotesk", ui-sans-serif, system-ui, sans-serif` |

The `&text=` parameter is the key. The build knows every character in each SVG, so it asks Google for a **subset containing only those glyphs**. That makes each font ~3–8 KB instead of ~20–30 KB, so the size budget stays safe.

## Caveats

- **Licensing:** Google Fonts are OFL or Apache licensed, which permits embedding. Check the license of the specific font you pick.
- **Reproducibility:** cache downloaded fonts in the repo (`src/assets/font-cache/<hash>.woff2`, keyed by family + weight + glyph set). Builds then work offline and don't change if Google updates a font.
- **Safari/mobile test:** data-URI fonts normally work in `<img>` SVGs, but verify in the QA phase. The system fallback keeps it readable if one fails.
- **Limit it to 2 families:** one display font plus one mono, otherwise the SVG weight climbs.

**My pick:** **Space Grotesk** (600) for the handle and titles, **JetBrains Mono** (400) for indices and readouts. It suits the instrument/studio look.

---

## Patch for `prompt.md`

**1. Replace §2 item 4 with:**

```markdown
4. **Fonts:** Google Fonts are allowed **only at build time**. Never reference fonts.googleapis.com or fonts.gstatic.com inside an SVG.
   - Families: **Space Grotesk 600** (display: handle, titles) and **JetBrains Mono 400** (indices, labels, readouts).
   - For each SVG, collect every character it renders, then request a glyph subset:
     `https://fonts.googleapis.com/css2?family=<Family>:wght@<W>&text=<url-encoded unique glyphs>`
     with a modern Chrome `User-Agent` header so woff2 is returned.
   - Parse the woff2 URL from the returned CSS, download it, base64-encode it, and inline it as
     `@font-face { font-family: ...; src: url(data:font/woff2;base64,...) format("woff2"); }` inside that SVG's `<style>`.
   - Cache each downloaded file in `src/assets/font-cache/<sha1 of family+weight+glyphs>.woff2` (committed). If the cache has it, do not hit the network.
   - Always keep the system stack as fallback: sans `ui-sans-serif, system-ui, sans-serif`, mono `ui-monospace, SFMono-Regular, Menlo, Consolas, monospace`.
   - If the font request fails and no cache exists, the build must fall back to system fonts with a warning (not fail), and `dist/.meta.json` records `fonts: "fallback"`.
```

**2. Add to §8 (validation):**

```markdown
- every `@font-face` in an SVG uses a `data:` URI only (no http), and each SVG's embedded fonts total ≤ 40 KB;
- in `--release` mode, `dist/.meta.json` must say `fonts: "embedded"`.
```

**3. Add a phase between 4 and 5 in §11:**

```markdown
| 4.5 | Fonts | `src/lib/fonts.mjs` implements subset fetch + cache + embed; all three SVGs render in Space Grotesk / JetBrains Mono in QA screenshots; fallback path tested by simulating a failed request |
```

**4. In §6 layout**, add `src/lib/fonts.mjs` and `src/assets/font-cache/`.

---

One thing to know: the glyph subset means any text that changes between builds (a new repo name or language) gets re-subsetted, so the font cache grows by a few KB occasionally. That's fine, and it's the price of keeping each SVG tiny.
