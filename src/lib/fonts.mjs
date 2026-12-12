// Build-time Google Fonts subsetting + embedding.
// Google Fonts is contacted ONLY here, at build time. Each SVG gets a
// glyph subset (only the characters it actually renders) downloaded as
// woff2, base64-inlined into @font-face, and cached on disk under
// src/assets/font-cache/ keyed by family+weight+glyphs, so repeat builds
// are offline and deterministic. Families are named FIRST in the CSS
// stacks (see templates); if a fetch fails with no cache, the caller
// falls back to system fonts and records fonts:"fallback" in .meta.json.
//
// Font picks (deliberately not the overused Space Grotesk / JetBrains Mono):
// IBM Plex Sans 600 for display, IBM Plex Mono 400 for indices/readouts.
// Both OFL-licensed; Plex Mono has a true 0.6em advance matching layout math.

import { readFile, writeFile, mkdir } from "node:fs/promises";
import { createHash } from "node:crypto";
import path from "node:path";

const UA =
  "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36";

export const FONT_FAMILIES = [
  { stackClass: "sans", family: "IBM Plex Sans", weight: 600 },
  { stackClass: "mono", family: "IBM Plex Mono", weight: 400 },
];

const OFFLINE = () => process.env.OPTIC_FONTS_OFFLINE === "1";

function decodeEntities(s) {
  return s
    .replaceAll("&amp;", "&")
    .replaceAll("&lt;", "<")
    .replaceAll("&gt;", ">")
    .replaceAll("&quot;", '"')
    .replaceAll("&apos;", "'");
}

/** Unique visible-text glyphs of a rendered SVG (style blocks excluded), codepoint-sorted. */
export function collectGlyphs(svg) {
  const noStyle = svg.replace(/<style[\s\S]*?<\/style>/g, "");
  const chars = new Set();
  for (const m of noStyle.matchAll(/>([^<]+)</g)) {
    for (const ch of decodeEntities(m[1])) chars.add(ch);
  }
  return [...chars].sort((a, b) => a.codePointAt(0) - b.codePointAt(0)).join("");
}

/** Which embedded families an SVG actually uses (by its mono/sans stack classes). */
export function usedFamilies(svg) {
  const classes = new Set(
    [...svg.matchAll(/class="([^"]+)"/g)].flatMap((m) => m[1].split(/\s+/)),
  );
  return FONT_FAMILIES.filter((f) => classes.has(f.stackClass));
}

function cacheKey({ family, weight }, glyphs) {
  return createHash("sha1").update(`${family}|${weight}|${glyphs}`).digest("hex");
}

async function readCachedFace(cacheDir, key) {
  try {
    let css = await readFile(path.join(cacheDir, `${key}.css`), "utf8");
    for (let i = 0; ; i += 1) {
      const token = `__FONT${i}__`;
      if (!css.includes(token)) break;
      const buf = await readFile(path.join(cacheDir, `${key}-${i}.woff2`));
      css = css.replaceAll(token, `data:font/woff2;base64,${buf.toString("base64")}`);
    }
    return css;
  } catch {
    return null;
  }
}

async function fetchFace({ family, weight }, glyphs, cacheDir, key) {
  if (OFFLINE()) throw new Error("OPTIC_FONTS_OFFLINE=1 (simulated font fetch failure)");
  const familyParam = family.replaceAll(" ", "+");
  const cssUrl =
    `https://fonts.googleapis.com/css2?family=${familyParam}:wght@${weight}` +
    `&text=${encodeURIComponent(glyphs)}&display=swap`;
  const res = await fetch(cssUrl, { headers: { "User-Agent": UA } });
  if (!res.ok) throw new Error(`Google Fonts CSS request failed: ${res.status} for ${family}`);
  const css = await res.text();
  const urls = [...new Set([...css.matchAll(/url\((https:[^)]+)\)/g)].map((m) => m[1]))];
  if (!urls.length) throw new Error(`no woff2 URL in Google Fonts response for ${family}`);

  await mkdir(cacheDir, { recursive: true });
  let template = css;
  const processed = [];
  for (let i = 0; i < urls.length; i += 1) {
    const fontRes = await fetch(urls[i], { headers: { "User-Agent": UA } });
    if (!fontRes.ok) throw new Error(`font download failed: ${fontRes.status} for ${family}`);
    const buf = Buffer.from(await fontRes.arrayBuffer());
    await writeFile(path.join(cacheDir, `${key}-${i}.woff2`), buf);
    template = template.replaceAll(urls[i], `__FONT${i}__`);
    processed.push(`data:font/woff2;base64,${buf.toString("base64")}`);
  }
  await writeFile(path.join(cacheDir, `${key}.css`), template);
  return processed.reduce((acc, uri, i) => acc.replaceAll(`__FONT${i}__`, uri), template);
}

/**
 * @font-face CSS for every family the SVG uses, subset to its glyphs.
 * Cache-first; throws on network failure with no cache (caller falls back).
 */
export async function resolveFontFaces(svg, rootDir) {
  const families = usedFamilies(svg);
  if (!families.length) return "";
  const glyphs = collectGlyphs(svg);
  if (!glyphs) return "";
  const cacheDir = path.join(rootDir, "src/assets/font-cache");
  const parts = [];
  for (const spec of families) {
    const key = cacheKey(spec, glyphs);
    const cached = await readCachedFace(cacheDir, key);
    parts.push(cached ?? (await fetchFace(spec, glyphs, cacheDir, key)));
  }
  return parts.join("\n");
}

export function injectFontFace(svg, css) {
  if (!css) return svg;
  if (!svg.includes("<style>")) throw new Error("cannot embed fonts: SVG has no <style> block");
  return svg.replace("<style>", `<style>\n${css}`);
}
