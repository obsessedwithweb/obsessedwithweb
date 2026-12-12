// Live GitHub data (REST + GraphQL) and avatar fetching. Node >= 20 built-ins
// only. Any failure throws — the caller exits 1 without touching output.

const UA = "optic-profile/1.0";
const PAT_HINT =
  "The default GITHUB_TOKEN may not expose contribution data for this user. " +
  "Create a fine-grained PAT (classic `read:user` also works) and store it as the PROFILE_TOKEN repository secret, then re-run.";

async function fetchJson(url, token) {
  const res = await fetch(url, {
    headers: {
      "User-Agent": UA,
      Accept: "application/vnd.github+json",
      ...(token ? { Authorization: `bearer ${token}` } : {}),
    },
  });
  if (!res.ok) throw new Error(`GET ${url} failed: ${res.status} ${res.statusText}`);
  return res.json();
}

export async function fetchAvatarDataUri(userId) {
  const url = `https://avatars.githubusercontent.com/u/${userId}?v=4&s=256`;
  const res = await fetch(url, { headers: { "User-Agent": UA } });
  if (!res.ok) throw new Error(`avatar fetch failed: ${res.status} ${res.statusText}`);
  const mime = res.headers.get("content-type") || "image/png";
  const buf = Buffer.from(await res.arrayBuffer());
  return { dataUri: `data:${mime};base64,${buf.toString("base64")}`, bytes: buf.length };
}

const GRAPHQL = `
query($login: String!) {
  user(login: $login) {
    contributionsCollection {
      contributionCalendar {
        weeks { contributionDays { date contributionCount } }
      }
    }
    repositories(first: 100, privacy: PUBLIC, ownerAffiliations: OWNER, isFork: false,
                 orderBy: { field: PUSHED_AT, direction: DESC }) {
      totalCount
      nodes {
        pushedAt
        languages(first: 10, orderBy: { field: SIZE, direction: DESC }) {
          edges { size node { name } }
        }
      }
    }
    pinnedItems(first: 6, types: [REPOSITORY]) {
      nodes {
        ... on Repository {
          name
          description
          url
          primaryLanguage { name }
        }
      }
    }
  }
}`;

export async function fetchLiveData(userId, token) {
  if (!token) {
    throw new Error(`No GH_TOKEN/GITHUB_TOKEN in environment. ${PAT_HINT}`);
  }
  const me = await fetchJson(`https://api.github.com/user/${userId}`, token);
  const login = me.login;

  const res = await fetch("https://api.github.com/graphql", {
    method: "POST",
    headers: {
      "User-Agent": UA,
      Accept: "application/vnd.github+json",
      "Content-Type": "application/json",
      Authorization: `bearer ${token}`,
    },
    body: JSON.stringify({ query: GRAPHQL, variables: { login } }),
  });
  if (!res.ok) throw new Error(`GraphQL request failed: ${res.status} ${res.statusText}. ${PAT_HINT}`);
  const gql = await res.json();
  if (gql.errors?.length) {
    throw new Error(`GraphQL errors: ${gql.errors.map((e) => e.message).join("; ")}. ${PAT_HINT}`);
  }
  const user = gql.data?.user;
  const weeks = user?.contributionsCollection?.contributionCalendar?.weeks ?? [];
  const dayCount = weeks.reduce((n, w) => n + (w.contributionDays?.length ?? 0), 0);
  if (!user || dayCount === 0) {
    throw new Error(`Empty contribution data returned for ${login}. ${PAT_HINT}`);
  }

  // Language byte totals across owned, non-fork, public repos.
  const langMap = new Map();
  let maxPushed = null;
  for (const repo of user.repositories?.nodes ?? []) {
    if (!maxPushed || repo.pushedAt > maxPushed) maxPushed = repo.pushedAt;
    for (const edge of repo.languages?.edges ?? []) {
      langMap.set(edge.node.name, (langMap.get(edge.node.name) ?? 0) + edge.size);
    }
  }
  const languages = [...langMap.entries()]
    .map(([name, bytes]) => ({ name, bytes }))
    .sort((a, b) => b.bytes - a.bytes);

  // Latest public push: prefer public events, fall back to repo pushedAt.
  let lastPush = maxPushed ? maxPushed.slice(0, 10) : "—";
  try {
    const events = await fetchJson(`https://api.github.com/users/${login}/events/public?per_page=100`, token);
    const push = events.find((e) => e.type === "PushEvent");
    if (push?.created_at) lastPush = push.created_at.slice(0, 10);
  } catch {
    // REST fallback above already covers this.
  }

  const pinned = (user.pinnedItems?.nodes ?? [])
    .filter((n) => n && n.name)
    .map((n) => ({
      name: n.name,
      description: n.description ?? null,
      url: n.url,
      language: n.primaryLanguage?.name ?? null,
    }));

  return {
    login,
    name: me.name ?? null,
    publicRepos: user.repositories?.totalCount ?? me.public_repos ?? 0,
    lastPush,
    languages,
    calendarWeeks: weeks.map((w) => w.contributionDays.map((d) => ({ date: d.date, count: d.contributionCount }))),
    pinned,
  };
}
