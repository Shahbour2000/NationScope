# Loss explanation: methodology

Code: `src/features/economy-engine/domain/explain.ts` (pure, exact bigint), fed by the single plan simulator in `view.ts` (`simFor`). The same simulator produces the scenario cards, the custom wage, the profit-by-wage curve, the explanation and every action's impact, so a recommendation cannot disagree with the numbers shown elsewhere.

## Inputs and the identity that is always true
`profit = sales after market tax - ingredients - wages` (the flow chart shows exactly these lines; unsold units earn nothing but their ingredients are paid). Production tax removes units before sale and is therefore already inside sales.

## Causes (only the ones that apply, largest first)
| Cause | Applies when | Number shown |
|---|---|---|
| Ingredients | sales after tax < ingredients | ingredients, sales, the gap before any wage |
| Wages | wages > 0 and the company loses | margin before wages vs wage cost |
| Taxes | the company would NOT lose without market and production tax (simulator re-run with taxes off) | tax amount and profit without taxes |
| Unsold production | at least 10% of produced units cannot be sold to visible buyers (rule of thumb) | units, share, cost of not selling |
| Capital | affordable PP < planned PP | both numbers (not ranked) |
Ranking weight = profit gained if that one factor disappeared. "Theoretical vs realistic" profit (all units sold at the reference price vs what visible buyers take) is shown when unsold production costs money.

## What would have to change ("To break even")
- Price: the smallest rise (0-300%) at which the simulator reaches 0, found by bisection on the real simulator; "even +300% is not enough" otherwise.
- Wage: the highest wage that still breaks even (value per point), only when it is positive.
- Limits explained instead of hidden: value per point below zero (no wage helps), or the game's lowest allowed wage above what a point is worth.

## Actions (each is the simulator's own result)
| Action | Simulation | Offered when |
|---|---|---|
| Lower the wage | wage = 75% of value per point, but not below the game's minimum wage | value per point is positive, the game minimum is not above it, the target is below the current wage, and the profit improves |
| Own work only | hired points = 0, own points kept | the player has own points and it improves profit |
| Pause | all production 0 | nothing else helps; "stops the loss", never presented as a profit |
| Switch product | same workers and own points on the best other product (balanced wage for THAT product, visible best bid only, thin/no-buyer markets excluded) | it beats the current result; only the single best is shown |
Actions are sorted by resulting profit; **verdict**: `fixable` (some action gives a profit), `stop-only`, `none`. "Try it" applies the action to the what-if controls and the page recomputes: a test proves the recomputed profit equals the profit promised in the sentence (wage, own work, pause).

## Evidence labels and honesty
Each explanation inherits the company's confidence tag (the weakest critical input). Switch-product estimates count only the visible best buy order and are worded that way. Price rises are conditions, not promises. Thresholds (10% unsold, 75% wage target, 300% price cap) are NationScope rules of thumb, not game rules.

## Tests
`explain.test.ts` (21): wage-, ingredient-, tax- and demand-driven losses with hand-computed amounts; production tax; several causes at once; legal minimum; capital; own work; single best switch; "none"/"stop-only"; a 300-case property test (every action equals the simulator, deltas add up, sorting, verdict consistency, price rise confirmed). `view.test.ts` (+4): explanation profits equal the scenario plans on real fixtures; "Try it" reproduces the predicted profit through the whole view model; price-rise consistency. `ui-text.test.ts` (5): every sentence in English and Arabic fills all placeholders and shows real amounts; the old generic message is gone.
