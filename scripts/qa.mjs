#!/usr/bin/env node
// Visual QA: renders the generated README stack at widths 880 and 360,
// with reduced motion on/off, on white and dark page backgrounds —
// 8 screenshots into qa/ (gitignored). DevDependency only (playwright);
// the build/validate scripts never need it.
// Usage: bun scripts/qa.mjs   (or: npx playwright install chromium && node scripts/qa.mjs)

import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const qaDir = path.join(root, "qa");
await mkdir(qaDir, { recursive: true });

let chromium;
try {
  ({ chromium } = await import("playwright"));
} catch {
  console.error("playwright is not installed. Run: bun add -d playwright && bunx playwright install chromium");
  process.exit(1);
}

const MODULES = ["hero", "matrix", "telemetry", "rule"];
const COMBOS = [];
for (const width of [880, 360]) {
  for (const motion of ["default", "reduce"]) {
    for (const bg of ["white", "dark"]) {
      COMBOS.push({ width, motion, bg });
    }
  }
}

function harness(width, bgName) {
  const bg = bgName === "white" ? "#ffffff" : "#0d1117";
  const imgs = MODULES.map((m) => {
    const src = pathToFileURL(path.join(root, "dist", `${m}.svg`)).href;
    return `<p align="center" style="margin:0 0 8px"><img src="${src}" style="width:100%;height:auto;display:block" alt=""></p>`;
  }).join("\n");
  return `<!doctype html><html><body style="margin:0;background:${bg}">` +
    `<div style="width:${width}px;margin:0 auto;padding:8px 0;background:${bg}">${imgs}</div>` +
    `</body></html>`;
}

const browser = await chromium.launch(
  process.env.QA_BROWSER_PATH ? { executablePath: process.env.QA_BROWSER_PATH } : {},
).catch((err) => {
  console.error(`failed to launch chromium: ${err.message.split("\n")[0]}`);
  console.error("install the browser with: bunx playwright install chromium");
  process.exit(1);
});

const shots = [];
for (const { width, motion, bg } of COMBOS) {
  const name = `shot-w${width}-${motion}-${bg}.png`;
  const harnessPath = path.join(qaDir, `harness-w${width}-${bg}.html`);
  await writeFile(harnessPath, harness(width, bg));
  const page = await browser.newPage({
    viewport: { width: width + 48, height: 900 },
    reducedMotion: motion === "reduce" ? "reduce" : "no-preference",
  });
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  await page.goto(pathToFileURL(harnessPath).href, { waitUntil: "networkidle" });
  // Let one animation frame settle so default-motion shots show ambient state.
  await page.waitForTimeout(350);
  await page.screenshot({ path: path.join(qaDir, name), fullPage: true });
  shots.push(name);
  console.log(`${name}${errors.length ? `  (page errors: ${errors.join("; ")})` : ""}`);
  await page.close();
}
await browser.close();
console.log(`qa: wrote ${shots.length} screenshots to qa/`);
