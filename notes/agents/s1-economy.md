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

### Curves (scripted order, 25 sampled days, seeds 42 and 7; `audit/out/eco/curves-seed{42,7}.csv|json`)
| seed | day | pop | gold | food | bread | wool | iron | egg | cowCheese | cap | tier |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 42 | 6 | 10 | 35 | 195 | 0 | 0 | 0 | 0 | 0 | 200 | 1 |
| 42 | 12 | 25 | 65 | 450 | 34 | 27 | 11 | 24 | 3 | 300 | 3 |
| 42 | 18 | 27 | 182 | 417 | 97 | 71 | 16 | 10 | 19 | 300 | 3 |
| 42 | 26 | 28 | 775 | 450 | 443 | 300 | 165 | 199 | 127 | 300 | 3 |
| 7 | 6 | 10 | 36 | 197 | 0 | 0 | 0 | 0 | 0 | 200 | 1 |
| 7 | 12 | 19 | 63 | 450 | 18 | 0 | 0 | 1 | 0 | 300 | 2 |
| 7 | 18 | 25 | 164 | 450 | 57 | 5 | 19 | 0 | 0 | 300 | 3 |
| 7 | 26 | 31 | 678 | 450 | 149 | 300 | 82 | 108 | 42 | 300 | 4 |

- **No collapse:** no starvation (`resource:depleted` only wood/stone once each), `neg=0` (no negative stock), `over=0` (no stock above its limit), no page errors.
- **Food is solved by day ~8-12** (food per capita 17 -> 24 on day 12, 30-93 by day 26) once 3 gardens + mill + inn exist; mill turns 1 food into 2.5 food value (documented), so food never limits growth afterwards. Population is limited by housing (my script stops at 14 cabins), not by food. Cause of the saturation: gardens 5/h per worker are cheap (20 g) and the inn eats 1 food/meal (ECO-03).
- **Unbounded accumulation, not growth:** every bulk good climbs until its cap (food 450 = 300 + silo 150; bread 443 on seed 42; wool 300; egg 199 and cheese 127 still rising); iron and cheese have no sink except trades/contracts. Harbor exports of surplus food/bread give ~40-50 g/day (`ledger` `export`).
- **Gold:** only tax (every 3 days: 35 -> 56 -> 83 -> 119 -> 150 -> 177 g, i.e. about 2 g per resident-day), harbor exports and later contracts; ~+30-45 g/day at day 20+; 775 / 678 gold on day 26 with nothing to spend it on in my script (luxury/wonder sinks not exercised) -> no hyperinflation; gold simply accumulates.
- **Fast tier-up:** seed 7 reaches tier 4 on day 24 (seed 42 tier 3 on day 12).
- **Late chains did not start within 26 days** (flax/hops never selected, field/orchard built in autumn and sowing only allowed spring/summer, `FIELD.sowSeasons`) -> cloth, sherbet, wine, vegetables, fruit = 0 (limit of my script, not a bug).

### Balance tables
Full generated tables: `audit/out/eco/tables.md` (`node audit/eco-tables.mjs`). Key figures (value unit = harbor export gold; 1 wood/stone/food = 1):
| building | cost (w/s/other) | workers | output per hour | payback (worker-hours of output) |
|---|---|---|---|---|
| garden | 15/5 | 1 | 5 food | 4 |
| lumberHut | 20/10 | 1 | 3 wood (upgrade +40%, 2 workers) | 10 |
| quarry | 50/0 | 2 | 3 stone (upgrade +50%) | 17 |
| fishingPier | 30/5 | 1 | 4 food | 9 |
| mill | 40/35 | 1 | 4 bread from 4 food (= +6 food value/h net) | 9 |
| sheepFarm | 30/8 +10 food | 1 | 2 wool + 1 food (+0.4 meat autumn) | 7 |
| chickenCoop | 20/4 | 1 | 2 egg, feed 0.5 food/barley each | 8 |
| cowBarn | 60/30 +20 food | 2 | 3 milk (+0.6 meat), feed 0.25 (x2 winter) | 20 |
| dairy | 40/30 | 1 | 2 cheese from 6 milk | 7 |
| butcher | 40/25 | 1 | 2x 2 pastirma from 3 meat + 1 wood | n/a (input-limited, meat only in autumn) |
| ironMine | 40/20 | 2 | 1.5 iron + 1 stone | 9 |
| loom / brewery / winery | 45/25/10 iron, 35/40, 50/45/6 iron | 1 | 2 cloth / 2 sherbet / 1 wine | 9 / 5 / 20 |
| inn | 45/25 | 1 | 6 meals/h at 1 food each | feeds ~3x per food vs home meal |

Prices: tax 0/10/20/45%; contracts are 1.40-1.88x harbor value (cloth 8.5, sherbet 10, bread 4.2, food 1.9, cheese 13-16, wine 20, aged wine 45, pastirma 16.9 gold/unit); imports 15 g -> 30 wood, 15 g -> 25 stone, 20 g -> 10 iron.

### Exploits / dominant strategies / dead weight
- ECO-05 import-then-export loop (+135 g/visit proven) and cheap merchant swaps (ECO-05).
- **ECO-09 (Balance, Low, Strong suspicion): garden + mill + inn dominate food; the variety pillar (35.x animals, fields, dairy) has no hard payoff.** Food value per worker-hour: garden 5, mill +6 (x2.5 conversion), vs cow barn ~1.1, coop ~2; diet variety only grants a moodlet (`MoodletSystem.js:277`) and the 35.6 tier condition is not wired (`dietGroups` appears in no TOWN_TIERS entry). Livestock/fields are justified only by gold (cheese/contract) and the "Yöresel Talep" quotas.
- Useless/dead: none strictly dead; `butcher` is input-starved most of the year (meat only autumn, 0.4-0.6 per farm-hour), so its payback of 2 worker-hours is theoretical. Harbor value entries for luxury goods are unusable at the harbor (ECO-06).
- Unreachable goods: none (each good has a producer); flax/hops need a manual crop switch, vegetables/fruit/grapes need spring/summer sowing.
- Free upgrades: none found; `upgrade.cost` is charged via `startProject` (curves show upgrades happening after resources dropped).

## 6. Final summary
- Production, upgrades, seasons, feed, auto-recipe, spoilage, caps are real code paths with measurable effect; panels print the same `factors` the simulation uses. No Math.random in economy outcomes.
- Verified bugs: inn meals bypass the diet system (ECO-01) and the `eaten` consumption counter (ECO-02); Goods feast line on all foods (ECO-04); GuestSystem direct write (ECO-07).
- Biggest balance issue: import-export arbitrage (ECO-05) and the inn being 3x cheaper than home meals (ECO-03); food is trivially solved by day ~10.
- Harbor cannot sell the luxury goods its table lists (ECO-06); luxury/bulk output piles up to caps.
- No negative resources, no stock above limits, no NaN with 0 population/0 stock in my probes; gold grows linearly (~30-45 g/day at 27-31 residents), no hyperinflation or collapse in two 25-day runs.
