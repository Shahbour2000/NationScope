# Player search (autocomplete): implementation and what is verified

## What the game API gives us
`GET /api/v1/search?q=<text>` ("Search players, countries, units and more", 2-60 characters). The repository holds one **real** captured response (`tests/fixtures/real/search.json`, query = the full name `AbuDujana`): it returns groups, and the `players` group has rows `{id, username, avatarUrl, countryId, level}`. `/players/by-name/{name}` also exists but is an exact lookup and its response was never captured.

**Verified:** the row shape, and that a full exact name finds the player.
**NOT verified:** whether `/search` matches PART of a name (prefix, middle, other casing). The only capture is for a full name; I could not call the game. So the UI makes no promise: it shows whatever the game returns, ranks it, and when nothing comes back it says "No players found" plus "The game's search may need the full name."
To settle it: `node scripts\aon-sample.mjs --player "YourName" --probe-search --anonymize` asks for the full name, lower/upper case, 2- and 3-letter prefixes, half-name prefix, a middle piece and a suffix, records whether your id came back, and writes `search-probe.json` with a verdict (`partial-supported`, `partial-some`, `exact-only`, `inconclusive`). A failed request (429, timeout, network, 5xx) makes that probe "unknown"; the verdict is `exact-only` only when every probe was answered and none found the player. `tests/economy-engine/live-fixtures.test.ts` checks the file once it exists.

## Flow
1. The user types in the picker (`ui/PlayerPicker.tsx`). From 2 characters, after 300 ms of silence, the browser calls our route `GET /api/economy/players?q=` (`src/app/api/economy/players/route.ts`).
2. The route calls the shared `searchUpstream` (API client: 30 s cache, rate limiter, retry rules) and `getCountries` (best effort, for country names), keeps the `players` group, ranks it (exact name, starts with, contains, rest; nothing dropped, nothing invented) and returns at most 8 `{id, username, level, countryId, countryName, avatar}`.
3. The dropdown shows avatar (fallback icon), name (`dir=auto` for Arabic/English) and "Lv 22 · Egypt" so similar names can be told apart.
4. **Only an explicit choice loads data** (click, tap, or ArrowDown/ArrowUp + Enter; Enter with nothing highlighted does nothing). Selection navigates to `/economy/engine?pid=<id>`; the server loads that player by id (`/players/{id}`: skills, region, country) and then companies, taxes and markets exactly as before. The user never sees or types an id. Old links with `?player=<exact name>` still work through `/players/by-name`.

## Behaviour (all tested)
- Minimum 2 characters; debounce 300 ms; the previous request is aborted when the text changes; an answer that is not for the latest text is ignored (sequence token).
- Identical queries within 30 s are served from memory (also true empty answers); failures are never cached; identical in-flight queries are not repeated.
- States: idle, "type at least 2 letters", loading, results, empty, rate limited, timeout, error. **A 429, a timeout, a network error or an unrecognised answer is never shown as "no players"**: the route answers 429 / 504 / 502 and the controller keeps the kind. After a rate limit no new request is sent for 5 s; the message offers a retry.
- Keyboard: ArrowDown/ArrowUp, Enter, Escape (closes the list; with a player loaded it leaves the search). ARIA combobox/listbox with `aria-activedescendant`, a polite live region for "N players found".
- Arabic and English names, RTL/LTR; the dropdown uses logical CSS properties.

## Tests
`tests/economy-engine/player-search.test.ts` (28): real `/search` fixture parsing; empty result vs unrecognised body; ranking incl. Arabic; controller with a manual clock (min length, debounce, loading, multiple matches, single exact match, empty, 429/timeout/error never empty, back-off, outdated answers and abort, cancel on short input, cache and expiry, Arabic normalisation, dispose); route (ranked results with country names and avatars, short query makes no upstream call, 200 empty, 429/504/502 mapping, unrecognised answer, failing country list, 8-result cap); loading a selected player by id (no by-name request; 404 = missing, 429 is not). Browser (scripted): debounce count, multiple matches, level/country shown, ArrowDown + Escape, empty/rate-limit/error messages, slow answer superseded by a newer query, Arabic search, keyboard selection loads the player. The browser mock's `/search` is **synthetic** (substring matching): it tests the interface, not the game.
