// SVG string assembly: token inlining, template substitution, and the
// generated fragments (matrix cells, telemetry bars).

import { escapeXml, fitCellText, fitFontSize } from "./text.mjs";

export function parseTokens(cssText) {
  const tokens = {};
  for (const m of cssText.matchAll(/--([\w-]+)\s*:\s*([^;]+);/g)) {
    tokens[m[1].trim()] = m[2].trim();
  }
  return tokens;
}

/** Replace var(--name) with literal token values (build-time substitution). */
export function inlineTokens(text, tokens) {
  return text.replace(/var\(--([\w-]+)\)/g, (whole, name) => {
    if (!(name in tokens)) throw new Error(`unknown design token: --${name}`);
    return tokens[name];
  });
}

/** Single-pass {{placeholder}} substitution; throws on unknown placeholders. */
export function renderTemplate(template, values) {
  const out = template.replace(/\{\{(\w+)\}\}/g, (whole, key) => {
    if (!(key in values)) throw new Error(`missing template value: ${key}`);
    return values[key];
  });
  if (out.includes("{{")) throw new Error("unsubstituted placeholder remains in output");
  return out;
}

// --- Hero disciplines fragment (1–2 lines, wrapped by data.mjs) ------------

export function buildDisciplineTexts(lines, ys) {
  return lines
    .map((line, i) => `<text class="sans disc" x="400" y="${ys[i]}">${escapeXml(line)}</text>`)
    .join("\n");
}

// --- Systems Matrix fragment -------------------------------------------------
// Columns 360 / 270 / 270. Rows are stacked (label above value) so values get
// the full cell width. fitCellText guarantees no overflow.

const CELL_WIDTHS = [360, 270, 270];
const ROWS = [
  ["FOCUS", "focus"],
  ["STACK", "stack"],
  ["NOW", "now"],
];
const ROW_Y = [
  [138, 168],
  [198, 228],
  [258, 288],
];

export function buildMatrixCells(matrix) {
  let x = 0;
  const clips = CELL_WIDTHS.map(
    (w, i) =>
      `<clipPath id="cellClip${i}"><rect x="${CELL_WIDTHS.slice(0, i).reduce((a, b) => a + b, 0)}" y="0" width="${w}" height="300"/></clipPath>`,
  ).join("\n");
  const cells = matrix
    .map((cell, i) => {
      const w = CELL_WIDTHS[i];
      const pad = 22;
      const avail = w - pad * 2;
      const titleSize = fitFontSize(cell.title, {
        preferred: 28, min: 26, maxWidth: Math.round(avail * 1.18), letterSpacingEm: 0.01,
      });
      const titleFit = fitCellText(cell.title, avail, titleSize, { letterSpacingEm: 0.01 }, 0.25);
      const delay = i === 0 ? "0s" : `-${i * 4}s`;
      const parts = [
        `<rect x="${x}" y="0" width="${w}" height="300" fill="var(--ground-2)"/>`,
        `<g clip-path="url(#cellClip${i})"><rect class="sheen" x="${x}" y="-60" width="170" height="420" fill="var(--text)" opacity=".05" style="animation-delay:${delay}"/></g>`,
        `<text class="idx mono" x="${x + pad}" y="46">${String(i + 1).padStart(2, "0")}</text>`,
        `<text class="ctitle sans" x="${x + pad}" y="84" style="font-size:${titleSize}px"${titleFit.textLength ? ` textLength="${titleFit.textLength}" lengthAdjust="spacingAndGlyphs"` : ""}>${escapeXml(titleFit.text)}</text>`,
        `<line class="cellrule" x1="${x + pad}" y1="102" x2="${x + w - pad}" y2="102"/>`,
      ];
      ROWS.forEach(([label, key], r) => {
        const fit = fitCellText(cell[key] ?? "TODO", avail, 24, {}, 0.15);
        const [labelY, valueY] = ROW_Y[r];
        parts.push(
          `<text class="rlab mono" x="${x + pad}" y="${labelY}">${label}</text>`,
          `<text class="rval sans" x="${x + pad}" y="${valueY}"${fit.textLength ? ` textLength="${fit.textLength}" lengthAdjust="spacingAndGlyphs"` : ""}>${escapeXml(fit.text)}</text>`,
        );
      });
      x += w;
      return parts.join("\n");
    })
    .join("\n");
  return clips + "\n" + cells;
}

// --- Telemetry bars fragment -------------------------------------------------
// 26 weekly bars, width 16 gap 10 from x=207, baseline y=105, max height 80,
// sqrt scale with min height 3. Latest 4 weeks are cyan.

export function buildReadoutText(readout) {
  const fit = fitCellText(readout, 666, 22, { mono: true }, 0.15);
  const attrs = fit.textLength ? ` textLength="${fit.textLength}" lengthAdjust="spacingAndGlyphs"` : "";
  return `<text class="mono readout" x="207" y="148"${attrs}>${escapeXml(fit.text)}</text>`;
}

export function buildBars(weeklyTotals) {
  const max = Math.max(0, ...weeklyTotals);
  return weeklyTotals
    .map((v, i) => {
      const h = max > 0 ? 3 + Math.sqrt(v / max) * 77 : 3;
      const x = 207 + i * 26;
      const hot = i >= weeklyTotals.length - 4;
      const cls = hot ? "bar bar-hot" : "bar";
      const delay = (i * 0.12).toFixed(2);
      return `<rect class="${cls}" x="${x}" y="${(105 - h).toFixed(1)}" width="16" height="${h.toFixed(1)}" style="animation-delay:${delay}s"/>`;
    })
    .join("\n");
}
