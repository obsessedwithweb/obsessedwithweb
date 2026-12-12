#!/usr/bin/env node
// Validates dist/*.svg (and, in --release mode, TODO/fixture gates).
// Usage: node scripts/validate.mjs [--release]

import { readFile, readdir, stat } from "node:fs/promises";
import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const release = process.argv.includes("--release");
const MAX_EACH = 150 * 1024;
const MAX_TOTAL = 400 * 1024;
const errors = [];

function tagBalanceOk(content) {
  const stripped = content
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<\?xml[\s\S]*?\?>/g, "")
    .replace(/<!DOCTYPE[^>]*>/g, "");
  const stack = [];
  for (const m of stripped.matchAll(/<(\/?)([\w:-]+)((?:[^>"']|"[^"]*"|'[^']*')*?)(\/?)>/g)) {
    const [, closing, tag, , selfClose] = m;
    if (selfClose) continue;
    if (closing) {
      if (stack.pop() !== tag) return false;
    } else {
      stack.push(tag);
    }
  }
  return stack.length === 0;
}

function checkXmlWellFormed(file, content) {
  const probe = spawnSync("xmllint", ["--version"], { encoding: "utf8" });
  if (probe.status === 0 || probe.stdout || probe.stderr) {
    if (probe.error && probe.error.code === "ENOENT") {
      if (!tagBalanceOk(content)) errors.push(`${file}: not well-formed XML (tag-balance check)`);
      return;
    }
    const r = spawnSync("xmllint", ["--noout", path.join(root, "dist", file)], { encoding: "utf8" });
    if (r.status !== 0) {
      errors.push(`${file}: xmllint rejected: ${(r.stderr || "").split("\n")[0]}`);
    }
  } else if (!tagBalanceOk(content)) {
    errors.push(`${file}: not well-formed XML (tag-balance check)`);
  }
}

const distFiles = (await readdir(path.join(root, "dist"))).sort();
const svgs = distFiles.filter((f) => f.endsWith(".svg"));
if (!svgs.length) errors.push("dist/: no SVG files found — run the build first");

let totalBytes = 0;
for (const f of distFiles) {
  totalBytes += (await stat(path.join(root, "dist", f))).size;
}
if (totalBytes > MAX_TOTAL) {
  errors.push(`dist/: total size ${totalBytes} exceeds budget ${MAX_TOTAL}`);
}

const FORBIDDEN = [
  [/<script/i, "contains <script"],
  [/<foreignObject/i, "contains <foreignObject"],
  [/@import/, "contains @import"],
  [/url\(\s*['"]?https?/i, "contains url(http…) external reference"],
  [/href\s*=\s*["']https?/i, 'contains href="http…" external reference'],
  [/<a[\s>]/i, "contains <a> link (not allowed in SVG-as-image)"],
  [/\son\w+\s*=/i, "contains an inline event handler"],
];

for (const file of svgs) {
  const rel = `dist/${file}`;
  const content = await readFile(path.join(root, "dist", file), "utf8");
  const size = Buffer.byteLength(content);
  if (size > MAX_EACH) errors.push(`${rel}: ${size} bytes exceeds ${MAX_EACH} byte budget`);

  checkXmlWellFormed(file, content);

  for (const [re, msg] of FORBIDDEN) {
    if (re.test(content)) errors.push(`${rel}: ${msg}`);
  }
  // Any http outside the xmlns namespace and data URIs (base64 may spell "http").
  const scrubbed = content
    .replace(/xmlns\s*=\s*["']http:\/\/www\.w3\.org\/2000\/svg["']/g, "")
    .replace(/data:[^"'\s]+/g, "data:…");
  if (/http/i.test(scrubbed)) errors.push(`${rel}: contains http outside the xmlns namespace`);

  if (!/<title[\s>]/.test(content)) errors.push(`${rel}: missing <title>`);
  if (!/<desc[\s>]/.test(content)) errors.push(`${rel}: missing <desc>`);
  if (!/role\s*=\s*"img"/.test(content)) errors.push(`${rel}: missing role="img"`);
  if (content.includes("{{")) errors.push(`${rel}: unsubstituted {{placeholder}} remains`);

  if (/@keyframes/.test(content) && !/@media\s*\(prefers-reduced-motion:\s*reduce\)/.test(content)) {
    errors.push(`${rel}: animated but lacks prefers-reduced-motion media query`);
  }

  for (const m of content.matchAll(/font-size\s*[:=]\s*"?([\d.]+)/g)) {
    if (Number.parseFloat(m[1]) < 22) {
      errors.push(`${rel}: font-size ${m[1]} is below the 22-unit minimum`);
    }
  }

  // Embedded fonts: data-URI only, ≤ 40 KB of font bytes per SVG.
  let fontBytes = 0;
  for (const m of content.matchAll(/@font-face[\s\S]*?src:\s*url\(([^)]+)\)/g)) {
    const target = m[1].trim().replace(/^['"]|['"]$/g, "");
    if (!target.startsWith("data:font/")) {
      errors.push(`${rel}: @font-face src is not a data: URI`);
    } else {
      fontBytes += Math.floor(((target.split(",")[1] || "").length * 3) / 4);
    }
  }
  if (fontBytes > 40 * 1024) {
    errors.push(`${rel}: embedded fonts ${fontBytes} bytes exceed 40 KB budget`);
  }
}

// README must exist and reference only generated dist SVGs.
let readme = "";
try {
  readme = await readFile(path.join(root, "README.md"), "utf8");
} catch {
  errors.push("README.md: missing — run the build first");
}
for (const m of readme.matchAll(/src="\.\/dist\/([\w.-]+\.svg)\?v=/g)) {
  if (!svgs.includes(m[1])) errors.push(`README.md: references missing dist/${m[1]}`);
}

if (release) {
  for (const file of [...svgs.map((f) => `dist/${f}`), "README.md", "profile.config.json"]) {
    let text = "";
    try {
      text = await readFile(path.join(root, file), "utf8");
    } catch {
      continue;
    }
    if (/\bTODO\b/.test(text)) errors.push(`${file}: contains TODO (release gate)`);
  }
  try {
    const meta = JSON.parse(await readFile(path.join(root, "dist/.meta.json"), "utf8"));
    if (meta.source === "fixture") {
      errors.push('dist/.meta.json: source is "fixture" (release gate)');
    }
    if (meta.fonts !== "embedded") {
      errors.push('dist/.meta.json: fonts is not "embedded" (release gate)');
    }
  } catch {
    errors.push("dist/.meta.json: missing or unreadable (release gate)");
  }
}

if (errors.length) {
  console.error(`validate${release ? " --release" : ""} FAILED (${errors.length} problem(s)):`);
  for (const e of errors) console.error(`  ✗ ${e}`);
  process.exit(1);
}
console.log(
  `validate${release ? " --release" : ""} passed: ${svgs.length} SVG(s), dist total ${totalBytes} bytes`,
);
