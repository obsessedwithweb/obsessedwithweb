#!/usr/bin/env node
// OPTIC // 0x618 build entry point.
// Live mode:  node src/build.mjs            (needs GH_TOKEN)
// Fixture:    node src/build.mjs --fixture  (offline sample data)
// Failure policy: any data/API failure exits 1 BEFORE anything is written,
// so good output in dist/ and README.md is never overwritten with empty data.
// Output is deterministic: same inputs -> byte-identical files (no timestamps).

import { readFile, writeFile, mkdir } from "node:fs/promises";
import { createHash } from "node:crypto";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { fetchLiveData, fetchAvatarDataUri } from "./lib/api.mjs";
import { normalizeFixture, normalizeLive, assembleModel, buildAlts, indexRows, dispatchSection } from "./lib/data.mjs";
import { parseTokens, inlineTokens, renderTemplate, buildMatrixCells, buildBars, buildDisciplineTexts, buildReadoutText } from "./lib/svg.mjs";
import { escapeXml } from "./lib/text.mjs";
import { resolveFontFaces, injectFontFace } from "./lib/fonts.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const fixture = process.argv.includes("--fixture");

// 1x1 transparent PNG, used only when fixture mode runs fully offline.
const PLACEHOLDER_AVATAR =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8Xw8AAwMCAO+ip1sAAAAASUVORK5CYII=";

async function readJson(rel) {
  return JSON.parse(await readFile(path.join(root, rel), "utf8"));
}

async function main() {
  const config = await readJson("profile.config.json");
  const tokens = parseTokens(await readFile(path.join(root, "src/tokens.css"), "utf8"));

  // --- data (throws before any writes on failure) ---
  let data;
  let avatarDataUri = PLACEHOLDER_AVATAR;
  let avatarSource = "placeholder";
  if (fixture) {
    data = normalizeFixture(await readJson("fixtures/sample-data.json"));
    try {
      const avatar = await fetchAvatarDataUri(config.userId);
      avatarDataUri = avatar.dataUri;
      avatarSource = "remote";
    } catch {
      // Offline fixture runs keep the placeholder; meta records which was used.
    }
    data.login = data.login || "fixture-user";
  } else {
    const token = process.env.GH_TOKEN || process.env.GITHUB_TOKEN || "";
    const live = await fetchLiveData(config.userId, token);
    data = normalizeLive(live);
    const avatar = await fetchAvatarDataUri(config.userId);
    avatarDataUri = avatar.dataUri;
    avatarSource = "remote";
  }

  const pinned =
    (config.pinnedOverride?.length ? config.pinnedOverride : data.pinned) ?? [];
  data = { ...data, pinned };

  const model = assembleModel(data, config);
  const alts = buildAlts(model);

  const avatarDef = `<image id="avatar" x="104" y="84" width="192" height="192" href="${avatarDataUri}"/>`;

  // --- render everything in memory first ---
  const templates = {
    hero: await readFile(path.join(root, "src/hero.svg.tmpl"), "utf8"),
    matrix: await readFile(path.join(root, "src/matrix.svg.tmpl"), "utf8"),
    telemetry: await readFile(path.join(root, "src/telemetry.svg.tmpl"), "utf8"),
    rule: await readFile(path.join(root, "src/rule.svg.tmpl"), "utf8"),
    readme: await readFile(path.join(root, "src/README.tmpl.md"), "utf8"),
  };

  const heroValues = {
    ...model,
    heroAltXml: escapeXml(alts.heroAlt),
    avatarDef,
    disciplinesLines: buildDisciplineTexts(model.disciplinesLines, model.discYs),
  };
  let hero = inlineTokens(renderTemplate(templates.hero, heroValues), tokens);
  let matrix = inlineTokens(
    renderTemplate(templates.matrix, {
      cells: buildMatrixCells(config.matrix),
      matrixAltXml: escapeXml(alts.matrixAlt),
    }),
    tokens,
  );
  let telemetry = inlineTokens(
    renderTemplate(templates.telemetry, {
      bars: buildBars(model.data.weeklyTotals),
      status: model.status,
      statusTagClass: model.status === "ACTIVE" ? "tag-on" : "tag",
      telemetryAltXml: escapeXml(alts.telemetryAlt),
      readoutText: buildReadoutText(model.readout),
    }),
    tokens,
  );
  const rule = inlineTokens(renderTemplate(templates.rule, {}), tokens);

  // Embed subset fonts (build-time Google Fonts fetch, disk-cached).
  // All-or-nothing: resolve every face first, inject only on full success.
  let fontMode = "embedded";
  try {
    const faces = {
      hero: await resolveFontFaces(hero, root),
      matrix: await resolveFontFaces(matrix, root),
      telemetry: await resolveFontFaces(telemetry, root),
    };
    hero = injectFontFace(hero, faces.hero);
    matrix = injectFontFace(matrix, faces.matrix);
    telemetry = injectFontFace(telemetry, faces.telemetry);
  } catch (err) {
    console.warn(`warning: embedded fonts unavailable (${err.message}); falling back to system fonts`);
    fontMode = "fallback";
  }

  const hash = createHash("sha256")
    .update([hero, matrix, telemetry, rule].join("\n"))
    .digest("hex")
    .slice(0, 16);

  const readme = renderTemplate(templates.readme, {
    hash,
    displayNameXml: model.displayNameXml,
    loginXml: model.loginXml,
    disciplinesXml: model.disciplinesXml,
    heroAltXml: heroValues.heroAltXml,
    matrixAltXml: escapeXml(alts.matrixAlt),
    telemetryAltXml: escapeXml(alts.telemetryAlt),
    indexRows: indexRows(pinned),
    dispatchSection: dispatchSection(config.links),
  });

  const meta = {
    source: fixture ? "fixture" : "live",
    hash,
    login: data.login,
    userId: config.userId,
    avatar: avatarSource,
    fonts: fontMode,
  };

  // --- only now write outputs ---
  const distDir = path.join(root, "dist");
  await mkdir(distDir, { recursive: true });
  await writeFile(path.join(distDir, "hero.svg"), hero);
  await writeFile(path.join(distDir, "matrix.svg"), matrix);
  await writeFile(path.join(distDir, "telemetry.svg"), telemetry);
  await writeFile(path.join(distDir, "rule.svg"), rule);
  await writeFile(path.join(distDir, ".meta.json"), JSON.stringify(meta, null, 2) + "\n");
  await writeFile(path.join(root, "README.md"), readme);

  console.log(
    `built (${meta.source}) dist/{hero,matrix,telemetry,rule}.svg + README.md hash=${hash} avatar=${avatarSource} fonts=${fontMode}`,
  );
}

main().catch((err) => {
  console.error(`build failed: ${err.message}`);
  process.exit(1);
});
