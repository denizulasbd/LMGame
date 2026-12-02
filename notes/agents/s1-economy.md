# S1-economy notebook (prefix ECO)

## 1. Scope & method
Read-only audit of economy / production. No `src/` file touched.

Files read (targeted): `EconomySystem`, `Money`, `Goods`, `Recipes`, `RecipeSystem`, `Granary`, `GranarySystem`, `Herds`, `HerdSystem`,
`Diet`, `DietSystem`, `RefinerySystem`, `CellarSystem`, `TradePost`, `TradePostSystem`, `HarborSystem` (export/dock/depart), `TaxSystem`, `Crown.js`/`CrownSystem.collectLevy`,
`PurseSystem`, `CraftingSystem` (head), `StructureSystem.productionFactors/update`, `BehaviorSystem` (performWork, process, cook, enterIndoor, perform),
`CivicSystem` (provisions), `GuestSystem.barter`; data: `resources`, `buildings` (via dump), `crops`, `fields`, `herds`, `wine`, `diet`, `trade`, `tradePost`, `crown`, `refinery`.
Not read in depth: `FieldSystem` internals (only harvest tail), `VintageSystem`, `Luxury*`, `TownStatus` tiers, `Fields.js`.

Scripts written (all re-runnable with `LMGAME_URL=http://localhost:8090 node audit/<file>`):
- `audit/eco-curves.mjs [days] [seeds]` : scripted build order + daily sampling -> `audit/out/eco/curves-seed<N>.csv/.json`
- `audit/eco-inn-diet.mjs` : proves inn meals bypass `meal:eaten` / `economy.eaten`
- `audit/eco-goods-uses.mjs` : proves feast line on every food good (pure node)
- `audit/eco-import-arbitrage.mjs` : import vs export arbitrage, run through real `TradePostSystem.buy`
- `audit/eco-mechanics.mjs` : seasons / upgrade / feed / auto-recipe / cap / spend / 0-stock edge cases on the live game
- `audit/eco-tables.mjs` -> `audit/out/eco/tables.md` : balance tables (costs, outputs, payback, prices)

## 2. Findings

### ECO-01 Inn meals never emit `meal:eaten` -> DietSystem / Sofra blind to most meals
- **Category:** Integration / Logic bug  **Severity:** Medium  **Status:** Verified (code + runtime)
- **Location:** `src/systems/BehaviorSystem.js:526-533` (`enterIndoor`, branch `innMeal` only decrements `building.meals`), `:540-549` (the only `meal:eaten` emit, for `meal`/`homeDinner`); `src/systems/BehaviorSystem.js:889-897` (`cook` -> `consumeFood(kitchen.foodPerMeal, { preferRaw: true })`); `EconomySystem.js:193-197`.
- **Description:** Residents who eat at the inn (Brain prefers it: `INN_MEAL_PREFERENCE = 0.5` path-cost factor, `Brain.js:98,700`) never report the food group. The inn cook always takes raw `food` (preferRaw branch returns `groups: [grain]` which nobody reads), so dairy/protein/produce are never eaten at the inn even when stocked. `DietSystem.onMeal` (c.diet memory, `state.diet.today`) is fed only by home meals. `MoodletSystem.onTaskFinished` also treats `innMeal` as `feast_inn`, never as a varied table.
- **Evidence:** `node audit/eco-inn-diet.mjs` (5 days, inn + 2 cabins + garden): `innMeal: 38`, `meal:eaten: 16`, `kitchenCooked: 62`; `state.diet.yesterday` = `{grain: 1}`..`{grain: 5}` (home meals only). The claimed "dün 0 çeşit" appears when no home meal happens in a day (e.g. all residents use the inn); in my run it showed 1 group, so the lead is **partially confirmed**: the bypass is real, "0" only when home meals are absent.
- **Readers (do they change rules?):** `dietVariety` -> Goods window header text (`Goods.js:252`) and `TownStatus.townMetrics.dietGroups` (`TownStatus.js:220`; comment says it becomes a tier condition in 35.6, no tier uses it yet: `grep dietGroups src/data` = no hit). `c.diet` -> `richTable` -> "Zengin Sofra" moodlet (`MoodletSystem.js:277`, home `meal`/`eat` only). So today: UI text + a moodlet; becomes level-gating if 35.6 wires `dietGroups` into `TOWN_TIERS`.
- **Class:** technical debt (35.1 predates/ignores the inn path).
- **Fix:** emit `meal:eaten` from the inn path with the groups actually eaten (let the cook use `planMeal` with an inn-wide history, or at least emit `[foodGroupOf('food')]` per meal), or document inn meals as outside the diet system.

### ECO-02 `economy.eaten` (days-of-food estimate) misses inn-cooked food
- **Category:** Logic bug  **Severity:** Medium  **Status:** Verified (runtime)
- **Location:** `EconomySystem.js:191-199` (`consumeFood`): the `preferRaw` early `return` at :193-197 is before `this.eaten += units`.
- **Description:** `eaten` feeds `DiscontentSystem.newDay -> state.pulse.eaten -> foodDaysLeft` (`Loyalty.js:219`), used by Halkın Nabzı "≈ N gün yeter", `Guide.js:171` and `Justice.js:247` (famine condition `< 1` day). Inn cooking consumes food through the uncounted branch, so with an inn the estimate shows too many days of food (and `Infinity` if no home meals at all, `Loyalty.js:222`).
- **Evidence:** `eco-inn-diet.mjs`: `eatenCounter: 48` (= 16 home meals x 3) while `kitchenFoodSpent: 62` -> 56% of food consumed was invisible to the counter in this run.
- **Impact:** famine warning / justice famine-mitigation arrive late in inn towns.
- **Fix:** move `this.eaten += ...` above the preferRaw branch (or into `spend` of food-valued goods).

### ECO-03 Inn meal is 3x cheaper than a home meal and restores more hunger (dominant strategy)
- **Category:** Balance  **Severity:** Low-Medium  **Status:** Verified (data)
- **Location:** `data/buildings.js` inn `kitchen.foodPerMeal: 1`; `data/resources.js` `MEAL_FOOD_COST = 3`; `data/activities.js:40-52` (`meal` hunger 4/min, 12-18 min) vs `:670-679` (`innMeal` hunger 7/min, 14-20 min, +fun, warm-meal buff).
- **Description:** an inn portion costs 1 food (raw) and the task ends at hunger>=99.5, a home meal costs 3 food-value regardless of how little hunger is left. One cook = 6 meals/h. Combined with Brain's 2x inn preference (ECO-01: 38 of 54 meals at the inn) food consumption per resident is roughly a third of what the "3 per meal" constant suggests. Probably intentional (communal kitchen) but it removes diet pressure and is why food per capita reaches 24 by day 12 (see curves).
- **Fix/next:** decide intent; if intentional, raise `foodPerMeal` or make inn cook use the same group-aware plan.

### ECO-04 Goods window lists the "Büyük Kışlık Ziyafet" use on every food good
- **Category:** UI-state inconsistency  **Severity:** Low  **Status:** Verified (code + `audit/eco-goods-uses.mjs`)
- **Location:** `Goods.js:180` (`def.provisions && foodKeys().includes(key)`) vs `CivicSystem.js:34-44,122-126` (status counts and spends only `bread` + `food`).
- **Evidence:** the script prints "Büyük Kışlık Ziyafet: 80 erzak (önce ekmek, sonra yiyecek)" for egg, milk, goatMilk, cowCheese, goatCheese, vegetables, fruit, meat, pastirma. Confirms the lead (pastırma/peynir). Only `food`/`bread` actually pay.
- **Fix:** `key === 'food' || key === 'bread'` (or a `provisionKeys` list in data/town.js shared with CivicSystem).

### ECO-05 Import-and-export arbitrage (gold printing, bounded)
- **Category:** Balance / exploit  **Severity:** Medium  **Status:** Verified (runtime)
- **Location:** `data/tradePost.js IMPORTS` vs `data/trade.js EXPORT.values`; `TradePostSystem.buy`, `HarborSystem.depart`.
- **Description:** import packs cost less gold than the same goods earn when the Harbor exports them: wood 15g -> 30 wood (30g, +15), stone 15g -> 25 (25g, +10), iron 20g -> 10 iron (40g, +20); 3 packs each per visit (visit every 3-4 days). Merchant swaps are also below export value: `eggBasket` 10 wood -> 8 egg (16g), `cheeseWheel` 16 wood -> 3 cowCheese (27g), `fruitCrate` 12 wood -> 10 fruit (20g), `barleySack` 10 wood -> 20 barley (20g), `woolBale` 12 food -> 6 wool (18g).
- **Evidence:** `node audit/eco-import-arbitrage.mjs`: `bought: 9, spent: 150, cargo {wood 90, stone 75, iron 30}, exportValue: 285` -> +135 gold/visit (~+39 g/day, 90% return on 150 g) with no work. Limits: stock per visit, storage room, harbor threshold (stock must exceed 250/400/550) -> bounded, not infinite. Note `tools/sim/audit.mjs` only guards contracts >= 1.4x harbor, not import/export parity.
- **Fix:** price imports >= export value (e.g. wood 30 g, iron 45 g) or lower `EXPORT.values` for goods that can be imported.

### ECO-06 Harbor cannot realistically export the high-value goods its price table lists
- **Category:** Missing/disconnected system (data without a path)  **Severity:** Low-Medium  **Status:** Verified (code), gameplay impact Strong suspicion
- **Location:** `data/trade.js:EXPORT.thresholds [null,250,400,550]`, `crate {perResource:40, minStock:100}`; `HarborSystem.exportExcess:73-81`, `cratePreview:84-91`, `dock:366-388`; `Goods.js goodsPrices` shows "export value" for wine 14, agedWine 32, cowCheese 9, goatCheese 11, pastirma 12, cloth 6, sherbet 7.
- **Description:** a good is shipped only if stock > threshold (>=250) or via the crate when stock > 100. Wine cellars hold 12 casks, cheese/cloth/sherbet are consumed/contracted at small numbers, so these goods never exceed 100. Their only real outlet is TradePost contracts (qty 3-10 per visit, 3-4 per visit). The values in `EXPORT.values` only act as a price anchor for contract premiums. Also default threshold 400 > base capacity 100/300 until several Kilers exist (curves: cap 300 on day 26 -> wood/stone never exported; only bread/food above 400 shipped, ~40-50 g/day).
- **Impact:** goods window promises an export price the player cannot use; luxury output beyond contract quotas has no sink (egg 199, cheese 127, wool 300 piled up in `curves-seed42.csv`).
- **Fix/next:** let the crate/threshold be per-good (e.g. `minStock: 0` for luxury goods) or state in the panel that luxuries sell only by contract.

### ECO-07 GuestSystem barter writes resources directly
- **Category:** Integration  **Severity:** Low  **Status:** Verified (code)
- **Location:** `GuestSystem.js:342` `this.state.resources[r] -= q` bypasses `EconomySystem.spend` (no `resources:changed`, no depletion/hunger check). `affordableOffers(state, reserve)` prevents negatives, so only HUD delta highlight / `checkHunger` are skipped.
- **Fix:** use `economy.spend(offer.cost)`.

### ECO-08 Silent production loss at the storage cap
- **Category:** Logic (design edge)  **Severity:** Low  **Status:** Verified (code)
- **Location:** `BehaviorSystem.js:757-762`: `productionBuffer` is reduced by `whole` before `economy.produce` (which caps at the limit); for feed buildings `herds.feed` already consumed barley/food (`HerdSystem.js:39-41`) before the capped `produce`. Overflow units (and their feed) vanish. A "depo doldu" toast fires once (`EconomySystem.add`), so it is a deliberate soft cap; the feed loss is the unintended part.
- **Fix:** check `room` before feeding, as `process()` does (`economy.room`).

## 3. Areas reviewed and found OK
- **Production is real, not decorative:** `BehaviorSystem.performWork:683-790` -> `productionBuffer += perHour/60 * minutes * work.speed * town/mood/equipment multipliers * building.efficiency` -> `economy.produce`. Extras (meat/food/stone) use their own buffers; `extraSeasons` honoured.
- **Seasons/upgrades/rain/trees/pasture:** `StructureSystem.productionFactors:56-100` multiplies all of them into `building.efficiency`; runtime (`eco-mechanics.mjs`): garden 1.0/1.0/1.35/0.0 (spring..winter), hut winter 0.45, coop 1.2/1.0/0.9/0.5, hut upgrade 1.0 -> 1.4 and workers 2.
- **Panel numbers == state:** `BuildingPanel.productionLines:1641-1671` prints `perHour * building.factors.total` using the same `factors` object the simulation uses (shows nominal per-worker rate; excludes mood/town speed multipliers, acceptable).
- **Feed:** `HerdSystem.feed` spends barley/food and returns fed units (runtime: 4 eggs cost 2 food; 0 stock -> 0 fed; barley path works); kiler guard (`feedGuardOk`, pop x 4) works (`guardOk:false` with food 5 / pop 6).
- **Auto recipe:** `Recipes.activeRecipe` picks the affordable recipe with largest input stock (runtime: milk3/goat12 -> goatCheese, milk12/goat3 -> cowCheese, none -> first).
- **Spoilage:** `Granary.spoilageAt` only counts stock above `safeStock`, so 0 stock yields 0; `GranarySystem.spoil` clamps `lost` to stock.
- **Caps / negatives:** `EconomySystem.add` (floor, limit, no negative), `spend` is all-or-nothing (runtime `spendShort: ok false`), `consumeFood(3)` with 0 food -> `ok:false`, no negative resources in either curve run (`neg=0`), `over=0` (no stock above limit).
- **Tax with 0 population:** `TaxSystem.collect` with empty `characters` -> `{gold:0, payers:0}`, no NaN; division sites in my files guarded (`Math.max(1, harvestYield)`, `room/total` only when `total>0`).
- **Merchant swaps** check room before spending (`EventSystem.js:312-322`); direct resource writes elsewhere: only GuestSystem (ECO-07) and move-refund (`GameState.js:794`, fine).
- **Randomness:** no `Math.random` in economy files; seeded rng only for harbor bonus (20% prosperity buff, `HarborSystem.js:409`), crown decree choice, and PurseSystem perk chances (shift share, takeaway). None drives production/consumption.
- **Money model:** wages are minted into residents' purses (`PurseSystem.pay`, documented "kasaba hazinesinden ödenmez"), shop spending is destroyed, tax takes `%` of purses every 3 days -> gold inflow ~ pop x wage; no hyperinflation (see curves).
- **Contracts >= 1.4x harbor** holds for all 10 contract goods (`tables.md`).

## 4. Not covered / could not verify
- `FieldSystem` yield maths, `VintageSystem`, `LuxurySystem`, `TownStatus` tier thresholds and Wonder gold sinks only skimmed; perennial/winery chain did not reach production within a 26-day run (sow seasons are spring/summer only, year = 16 days), so orchard/vine/wine output is not runtime-proven.
- Dependence on worker availability (job assignment to production buildings) is owned by other agents; curves show real output of garden, mill, sheep, coop, cow barn, dairy, goat, iron.
- Curves are from my scripted build (not autopilot): pop capped by my 14-cabin order.

## 5. Curves and balance (see `audit/out/eco/`)
(curve summary appended below once both seeds finish)
