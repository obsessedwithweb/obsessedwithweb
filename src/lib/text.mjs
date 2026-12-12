// Text measurement / truncation helpers.
// Widths are heuristics (mono 0.60em/char, sans 0.54em/char) kept deliberately
// conservative; SVG textLength is used as a final squeeze guardrail in cells.

export function escapeXml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}

export function escapeMdCell(value) {
  return String(value ?? "").replaceAll("|", "\\|").replaceAll("\n", " ");
}

export function measure(text, fontSize, { mono = false, letterSpacingEm = 0 } = {}) {
  const perChar = fontSize * (mono ? 0.6 : 0.54) + fontSize * letterSpacingEm;
  return String(text).length * perChar;
}

/** Shrink fontSize (1-unit steps) until text fits maxWidth; never below min. */
export function fitFontSize(text, { preferred, min, maxWidth, mono = false, letterSpacingEm = 0 }) {
  let size = preferred;
  while (size > min && measure(text, size, { mono, letterSpacingEm }) > maxWidth) size -= 1;
  return size;
}

/** Truncate with a single ellipsis character so the result fits maxWidth at fontSize. */
export function truncateToWidth(text, maxWidth, fontSize, opts = {}) {
  const s = String(text ?? "");
  if (measure(s, fontSize, opts) <= maxWidth) return s;
  const ellipsis = "…";
  let lo = 0;
  let hi = s.length;
  while (lo < hi) {
    const mid = Math.ceil((lo + hi) / 2);
    if (measure(s.slice(0, mid) + ellipsis, fontSize, opts) <= maxWidth) lo = mid;
    else hi = mid - 1;
  }
  return s.slice(0, lo).trimEnd() + ellipsis;
}

/**
 * Fit text into maxWidth glyphs: allow up to `squeeze` (default 12%) of
 * textLength distortion before resorting to ellipsis truncation.
 * Returns { text, textLength } — textLength null when no squeeze needed.
 */
export function fitCellText(text, maxWidth, fontSize, opts = {}, squeeze = 0.12) {
  const s = String(text ?? "");
  const w = measure(s, fontSize, opts);
  if (w <= maxWidth) return { text: s, textLength: null };
  if (w <= maxWidth * (1 + squeeze)) return { text: s, textLength: Math.round(maxWidth) };
  const truncated = truncateToWidth(s, maxWidth * (1 + squeeze), fontSize, opts);
  const tw = measure(truncated, fontSize, opts);
  return { text: truncated, textLength: tw > maxWidth ? Math.round(maxWidth) : null };
}
