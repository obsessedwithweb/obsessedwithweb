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
| `matrix` | object[3] | The three Systems Matrix cells. `title` is fixed (`MOBILE SYSTEMS`, `SECURITY RESEARCH`, `INTELLIGENT SYSTEMS`); edit `focus`, `stack`, `now` per cell. Values are truncated with an ellipsis at build time if too long. |
| `links` | `{label, url}[]` | Rendered as the `DISPATCH` section in the README. Empty array = section omitted. Do not invent links you do not own. |
| `pinnedOverride` | repo[] | Optional explicit pinned list (`{name, description, url, language}`). Empty = use GitHub pinned items from the API. |

## Stacks, focus, now

`stack` values were auto-derived at scaffold time from the public-repo
language byte totals (TypeScript, Dart, HTML, Python, JavaScript, CSS, C++,
Astro) split across the three cells as a starting point. They are **not**
claims about any specific project — rewrite them to match your `focus`.

`focus` and `now` ship as `"TODO"`. Validation in `--release` mode fails
while any `TODO` remains in this file or in generated output, so a release
build is impossible until all six are written honestly.

## Example

```json
{
  "displayName": "RMA",
  "links": [{ "label": "Website", "url": "https://example.com" }]
}
```
