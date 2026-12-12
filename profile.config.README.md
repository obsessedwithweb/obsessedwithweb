# profile.config.json — field guide

This file is the only hand-edited input to the build (besides templates).
Edit values, commit, and the render workflow rebuilds the profile.

| Field | Type | Meaning |
|---|---|---|
| `userId` | number | GitHub numeric user id. The build resolves `login`/`name` from `GET /user/<id>`. |
| `displayName` | string \| null | Name shown in the hero. `null` = API `name`, falling back to `login`. Set a string to override. |
| `disciplines` | string[] | Shown under the name in the hero, joined with `·`. |
| `showLocation` | boolean | Show the country label in the hero status row. |
| `location` | string | Country-level label only (e.g. `"ALGERIA"`). Never a city or coordinates. |
| `matrix` | object[3] | The three Systems Matrix cells (`WEB APPLICATIONS`, `BACKEND SYSTEMS`, `CROSS-PLATFORM APPS`); edit `title`, `focus`, `stack`, `now` per cell. Values are truncated with an ellipsis at build time if too long — keep `focus`/`now` short phrases. |
| `links` | `{label, url}[]` | Rendered as the `DISPATCH` section in the README. Empty array = section omitted. Do not invent links you do not own. |
| `pinnedOverride` | repo[] | Optional explicit pinned list (`{name, description, url, language}`). Empty = use GitHub pinned items from the API. |

## Stacks, focus, now

Filled from the owner's stated profile (2026-12-12): full-stack web
development biased to backend, TypeScript on Bun, Next.js and TanStack
Start, Tauri for multiplatform desktop apps; Python/JavaScript/C/Java
known, Rust being learned. Keep values short — narrow cells fit roughly
18 characters at the value font size before truncation kicks in.

Validation in `--release` mode fails while any `TODO` remains in this
file or in generated output. There are currently none.

## Example

```json
{
  "displayName": "RMA",
  "links": [{ "label": "Website", "url": "https://example.com" }]
}
```
