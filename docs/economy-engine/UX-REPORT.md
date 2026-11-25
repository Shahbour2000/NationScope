# UI/UX report (Session 4 reorganisation)

Starting point: your screenshots (real data) showed a crowded detail view: a red generic banner plus an odd "worth ∞" banner, three identical wage cards when only one wage was legal, a long "Per day at this wage" panel, a chart with a single dot, a jagged unverified history chart, and company cards that gave a number but no reason.

## What changed and why
| Problem | Change |
|---|---|
| Many equal-weight cards | **One verdict card first**: "Losing/Earning X gold/day", a 5-line **money flow** chart (sales, market tax, ingredients, wages, result), the **main reason** with real numbers, "To break even", and up to 3 **actions** with their exact effect and a *Try it* button |
| Generic "Not profitable" message | Replaced by quantified causes and confirmed actions (`PROFITABILITY-EXPLANATIONS.md`); the generic text no longer exists in either language |
| Company cards: number only | Card = product icon + name (company name secondary), **profit/loss per day**, and one line: *main reason → best action* (or "Profitable") |
| Three identical wage cards | When the game's limits leave one wage, one sentence replaces the cards; otherwise a compact 3-way selector (wage, profit/day, bar) |
| Panels for every metric | Detailed controls, the profit-by-wage chart, market statistics, slow-payback upgrades, the comparison table and caveats are all inside expandable sections; the what-if shows the live result and a **Reset** button |
| Jagged history chart (format unverified) | No longer drawn; only a trades-based sparkline appears inside "Market · Details" |
| Product ranking | Cards carry compact status chips: **Top pick / Profitable / Below wage / Weak demand / Over budget** (+ recipe-inferred, wide spread), sorted by earnable gold; filters unchanged |
| Player name box | **Live autocomplete** (see `PLAYER-SEARCH.md`); after selection a compact "Name · Lv" bar with *Change player* |
| Small numbers shown as 0 or "4" | Gold uses adaptive precision (4 decimals for tiny amounts, 2 above 1, none above 100); negative results keep their minus sign |
| "∞ per point" | Removed; a better product is offered only as a simulated alternative with its profit |

## Hierarchy
Player -> tabs (My companies, Best products) -> company cards -> verdict -> wage choice -> what-if -> details. Colours: green gain, red loss, amber caution, neutral information; every state also has text. Evidence tags stay visible but small (one "Data: Live" chip; tags only where an input is inferred or assumed).

## Responsive and RTL
Auto-fill grids, tables scroll in their own container, logical CSS properties, tap targets >= 32 px (checked), charts carry `aria-label`s, dropdown follows combobox/listbox ARIA, English LTR and Arabic RTL verified in a browser.

## Browser verification (scripted, Chromium: `scripts/economy-engine-browser-check.mjs`)
English desktop 1280, English tablet 768, Arabic phone 390. **39 checks (40 in Arabic) pass in each**, no console errors, no horizontal overflow: autocomplete (min length, debounce count, multiple matches, level/country shown, ArrowDown/Escape, empty / rate-limit / error messages, outdated answer ignored, Arabic search, keyboard selection loads the player), company cards with reason lines, loss verdict with main reason and actions, flow chart, *Try it* changes the result and *Reset* restores it, *See product* switches tab, price and workers sliders, sell-mode select, advanced chart and market details, product cards with status chips, Raw/Made filters, hide-thin, product table, no broken images, no text under 11 px, tap targets, direction.
A bug found by the browser run and fixed: selecting a player kept the previous tab and controls (the view is now remounted per player).
**Limits:** the run used fixtures and a synthetic mock (the game host is unreachable from the build sandbox); the mock's `/search` is synthetic. Game CDN item icons could not load there, so the generic fallback icon is what was seen: real product icons were not visually verified.
