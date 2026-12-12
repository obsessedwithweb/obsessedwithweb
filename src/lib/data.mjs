// Normalizes fixture/live payloads into one model shape, and derives the
// display strings every template consumes. Pure functions — deterministic.

import { escapeXml, escapeMdCell, fitFontSize, truncateToWidth } from "./text.mjs";

const WEEKS_SHOWN = 26;

function weeklyTotals(weeks) {
  const totals = weeks.map((w) => w.reduce((a, b) => a + b, 0));
  while (totals.length < WEEKS_SHOWN) totals.unshift(0);
  return totals.slice(-WEEKS_SHOWN);
}

function last14FromWeeks(weeks) {
  const flat = weeks.flat();
  return flat.slice(-14).reduce((a, b) => a + b, 0);
}

export function normalizeFixture(raw) {
  const languages = [...(raw.languages ?? [])].sort((a, b) => b.bytes - a.bytes);
  return {
    login: raw.login,
    name: raw.name ?? null,
    publicRepos: raw.publicRepos ?? 0,
    lastPush: raw.lastPush ?? "—",
    topLanguage: languages[0]?.name ?? null,
    languages,
    weeklyTotals: weeklyTotals(raw.weeks ?? []),
    last14: last14FromWeeks(raw.weeks ?? []),
    pinned: (raw.pinned ?? []).map((p) => ({
      name: p.name,
      description: p.description ?? null,
      url: p.url,
      language: p.language ?? null,
    })),
  };
}

export function normalizeLive(raw) {
  const weeks = (raw.calendarWeeks ?? []).map((w) => w.map((d) => d.count));
  const languages = [...(raw.languages ?? [])].sort((a, b) => b.bytes - a.bytes);
  return {
    login: raw.login,
    name: raw.name ?? null,
    publicRepos: raw.publicRepos ?? 0,
    lastPush: raw.lastPush ?? "—",
    topLanguage: languages[0]?.name ?? null,
    languages,
    weeklyTotals: weeklyTotals(weeks),
    last14: last14FromWeeks(weeks),
    pinned: raw.pinned ?? [],
  };
}

/** Everything templates need, already XML-escaped where it lands in markup. */
export function assembleModel(data, config) {
  const displayName = config.displayName || data.name || data.login;
  const disciplines = (config.disciplines ?? []).join(" · ");
  const status = data.last14 > 0 ? "ACTIVE" : "IDLE";
  const readout = `LAST PUSH ${data.lastPush} · REPOS ${data.publicRepos} · TOP LANG ${data.topLanguage ?? "—"}`;

  const nameFontSize = fitFontSize(displayName, {
    preferred: 64, min: 36, maxWidth: 452, mono: false, letterSpacingEm: -0.01,
  });
  const disciplinesFontSize = fitFontSize(disciplines, {
    preferred: 28, min: 24, maxWidth: 452, mono: false, letterSpacingEm: 0.02,
  });

  return {
    displayName,
    displayNameXml: escapeXml(displayName),
    nameFontSize,
    nameText: escapeXml(truncateToWidth(displayName, 452, nameFontSize, { letterSpacingEm: -0.01 })),
    disciplinesXml: escapeXml(disciplines),
    disciplinesFontSize,
    disciplinesText: escapeXml(
      truncateToWidth(disciplines, 452, disciplinesFontSize, { letterSpacingEm: 0.02 }),
    ),
    loginXml: escapeXml(data.login),
    userIdXml: escapeXml(String(config.userId)),
    metaLine: escapeXml(`@${data.login} · ID ${config.userId}`),
    locationLabel: config.showLocation ? escapeXml(`· ${config.location}`) : "",
    status,
    readout,
    readoutXml: escapeXml(readout),
    data,
    config,
  };
}

export function buildAlts(model) {
  const { data, config } = model;
  const disciplines = (config.disciplines ?? []).join(", ");
  return {
    heroAlt: `${model.displayName} (@${data.login}) — ${disciplines}. Status ${data.last14 > 0 ? "active" : "idle"}${config.showLocation ? `, based in ${config.location.charAt(0) + config.location.slice(1).toLowerCase()}` : ""}.`,
    matrixAlt: `Systems matrix: ${model.config.matrix.map((c) => c.title.toLowerCase()).join(", ")}.`,
    telemetryAlt: `Telemetry: ${data.publicRepos} public repositories, last push ${data.lastPush}, top language ${data.topLanguage ?? "unknown"}, status ${model.status.toLowerCase()}.`,
  };
}

export function indexRows(pinned) {
  if (!pinned.length) return "| — | No pinned repositories. | — |";
  return pinned
    .map(
      (p) =>
        `| [${escapeMdCell(p.name)}](${p.url}) | ${escapeMdCell(p.description || "—")} | ${escapeMdCell(p.language || "—")} |`,
    )
    .join("\n");
}

export function dispatchSection(links) {
  if (!links?.length) return "";
  const items = links.map((l) => `- [${escapeMdCell(l.label)}](${l.url})`).join("\n");
  return `\n### DISPATCH\n\n${items}`;
}
