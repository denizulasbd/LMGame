## High

### SAV-01 — Exception while rebuilding the scene after a successful `restore()` bricks boot and destroys the live game
- **Category:** Save/load · Runtime
- **Status:** Verified — runtime, two paths; coordinator re-ran `audit/save-badterrain.mjs`. V1: see verdict list.
- **Severity:** High (project's #1 risk is save loss; trigger currently requires a bad cell)
- **Location:** `src/main.js` ~40-52 `resumeSavedGame` (try/catch covers only `state.restore`), `src/main.js` ~63 `game.start('town')`; `src/scenes/TownScene.js:182-185` `applyTerrain(map, state.pendingTerrain)`; `src/world/TerrainSnapshot.js:59` throws "Harita karosu geçersiz" when `!map.inBounds(x,y)`; `src/systems/SaveSystem.js:101-120` `applySave/loadManual` (`reloadScene()` unguarded); `GameState.js:373` restore overwrites state first.
- **Description:** `validateSave` checks only that `terrain` is an array. Cell validity is enforced later in `TownScene.enter`, after the live state has been replaced and the slot judged readable. Boot: exception escapes `game.start`, no scene, slot not quarantined → every F5 repeats. In-app load/import: old game already replaced, `scene.exit()` ran (`systems = null`), enter throws half-way → frozen scene, unsaved progress gone. Class: technical debt (validation split across two layers).
- **Evidence:** coordinator run: `{"thrown":"Harita karosu geçersiz","systemsNull":true,"worldPresent":true,"stillBadInMain":true,"brokenKeys":[]}`; `audit/out/save/storage.out` boot case `{"scene":false,...}`.
- **Observed vs expected:** expected (CLAUDE.md "Okunamayan kayıt asla silinmez, yedeklenir"): bad save backed up, previous state/slot kept. Observed: boot loop, no backup, live state lost.
- **Reproduction:** `node audit/save-badterrain.mjs` (injects one out-of-bounds terrain cell into a valid save) or `node audit/save-storage.mjs`.
- **Impact:** stability / data loss. Realistic future trigger: a map-generator or parcel-ring change that makes old terrain diffs fall outside the new bounds → every affected friend's save bricks at once.
- **Related:** GameState, SaveManager, SaveSystem, TownScene, TerrainSnapshot, Expansion (parcels).
- **Source:** S4-save (coordinator reproduced).
- **Fix:** validate every terrain cell in `validateSave`/`restore`; make `applyTerrain` skip invalid cells with a warning; snapshot `JSON` of the live state before restore and wrap `game.start`/`reloadScene` in try/catch that rolls back and quarantines the slot; add a stage test.

## Medium

### PERF-02 — EventBus has no per-listener isolation (merged with PERF-03 "errors are invisible")
- **Category:** Runtime · Integration
- **Status:** Verified (runtime `audit/perf-errors.mjs` parts 2-3; Coord ✔ code; V1 CONFIRMED: sentinel listener after a thrower ran 0 of 6 times)
- **Severity:** Medium (latent: no throwing listener found in healthy 10-30 day runs)
- **Location:** `src/core/EventBus.js:21-27` (`handler(payload)` unguarded); `src/systems/TimeSystem.js:73-78` emits inside `update`; `src/scenes/TownScene.js:711-719` (timeSystem in try/catch → `tick=null` → all systems skipped); `src/core/Safety.js:11-20` (dedupe by where|message, one console line); `loopErrorStats` read by no UI or tool.
- **Description:** a listener that throws stops all later listeners of that event and aborts the emitting code; for `time:hour/newDay` the whole systems loop of that step is skipped. Safety logs one line per distinct error, so a feature can be dead for days with one console line. Class: technical debt (error containment design).
- **Evidence:** listeners A, thrower, B on `time:hour` over 5 game hours → A=5, B=0, systems ran 1120/1125 steps, 1 console line. NeedsSystem forced to throw for 3 days → 16 200 failures, 1 console line, no UI sign. Healthy runs: `loopErrorStats.total = 0`.
- **Observed vs expected:** expected: one faulty feature fails alone and is noticed; observed: blast radius = all later listeners; invisible.
- **Reproduction:** `node audit/perf-errors.mjs`.
- **Impact:** stability; silent feature loss on players' machines; amplifies SAV-01/SAV-03.
- **Related:** every event-driven system (~50), Safety, TimeSystem, test gate.
- **Source:** S6-perf.
- **Fix:** try/catch per handler in `emit` → `reportLoopError('olay: '+event, e)`; surface first error per session in a toast/settings panel; gate asserts `loopErrorStats.total === 0`.

### ECO-01 — Inn meals never emit `meal:eaten`; inn cook always uses raw food
- **Category:** Integration · Logic bug
- **Status:** Verified (code + runtime; Coord ✔ code; V1 CONFIRMED: 3 days, 16 inn meals, 12 `meal:eaten` all from home meals; user's prior-session note re-verified)
- **Severity:** Medium today → High when 35.8 makes `dietGroups` a tier condition
- **Location:** `src/systems/BehaviorSystem.js:526-532` (`enterIndoor` innMeal branch only `building.meals -= 1`), `:539-549` (only emit, for `meal`/`homeDinner`), `:889-897` cook `consumeFood(..., { preferRaw: true })`; `src/ai/Brain.js:683,700` (`INN_MEAL_PREFERENCE` 0.5 cost factor).
- **Description:** residents prefer the inn; inn meals are invisible to `DietSystem` (c.diet memory, `state.diet.today`). The cook never uses dairy/protein/produce. Readers today: Goods header text (`Goods.js:252`), `TownStatus.townMetrics.dietGroups` (`TownStatus.js:220`, not yet in `TOWN_TIERS`), "Zengin Sofra" moodlet. Class: technical debt (35.1 ignored the inn path).
- **Evidence:** `audit/eco-inn-diet.mjs` (5 days, inn + 2 cabins + garden): innMeal 38, meal:eaten 16, kitchen cooked 62; `diet.yesterday` {grain:1..5}.
- **Observed vs expected:** expected every meal reports its food groups; observed only home meals do; "dün 0 çeşit" on days without home meals.
- **Reproduction:** `node audit/eco-inn-diet.mjs`.
- **Impact:** gameplay — wrong "Sofra" readout now; would block Kasaba/Şehir tier-ups in inn towns after 35.8.
- **Related:** DietSystem, MoodletSystem, TownStatus, TownLevel (35.8), Goods UI.
- **Source:** S1-economy (lead from user's memory note).
- **Fix:** emit `meal:eaten` with the groups actually cooked (inn-wide diet history for the cook, or at least `foodGroupOf('food')`); stage test "meals started == meal:eaten".

### ECO-02 — `economy.eaten` (days-of-food estimate) misses inn-cooked food
- **Category:** Logic bug · UI-state inconsistency
- **Status:** Verified (runtime)
- **Severity:** Medium
- **Location:** `src/systems/EconomySystem.js:191-199` (`preferRaw` early return before `this.eaten += units`); readers `Loyalty.js:219-222` (`foodDaysLeft`, `Infinity` when 0), `Guide.js:171`, `Justice.js:247`.
- **Description:** inn cooking is not counted → "≈ N gün yeter" (Halkın Nabzı), food guide card and the justice famine condition over-estimate food. Class: technical debt.
- **Evidence:** `eco-inn-diet.mjs`: counter 48 vs 62 food cooked (56 % invisible in that run).
- **Observed vs expected:** counter = all food consumed; observed = home meals only.
- **Reproduction:** `node audit/eco-inn-diet.mjs`.
- **Impact:** gameplay — famine warnings arrive late in inn towns.
- **Related:** DiscontentSystem, Guide, Justice. **Source:** S1-economy.
- **Fix:** count before the preferRaw branch.

### NPC-01 — Demolishing a building under a "mend" project refunds a never-paid upgrade
- **Category:** Logic bug (resource exploit)
- **Status:** Verified (runtime T6; Coord ✔ code; V1 CONFIRMED with independent script)
- **Severity:** Low-Medium (S2 said Medium, V1 Low: needs prior storm/fire/raid damage, so it cannot be farmed at will; wrong preview text too)
- **Location:** `src/systems/ConstructionSystem.js:515` (refund preview) and `:632` (`demolish`): `if (def.upgrade && (building.upgraded || building.project))`.
- **Description:** `building.project` is truthy for any kind (mend/repair/stage). Class: logic bug.
- **Evidence:** damaged lumberHut, mend paid 4w/2s, demolish → net +10 wood/+10 stone vs before the repair (`audit/npc-construction-edge.mjs` T6).
- **Observed vs expected:** expected 50 % of build cost (+ upgrade only if bought); observed + half the upgrade cost.
- **Reproduction:** `node audit/npc-construction-edge.mjs` (T6): place lumberHut, `isDamaged = true`, `construction.startProject(b)`, `construction.demolish(b)`.
- **Impact:** gameplay — repeatable free resources after every storm/fire; preview text also wrong.
- **Related:** CrisisSystem (damage), StructureSystem. **Source:** S2-npc.
- **Fix:** `building.upgraded || building.project?.kind === 'upgrade'` in both places.

### NPC-03 — Starving sleeper restarts its sleep task every tick
- **Category:** Logic bug · Performance
- **Status:** Verified (runtime; Coord ✔ code half; V1 CONFIRMED: ~57 restarts per starving resident per game hour)
- **Severity:** Low-Medium (S2 Medium, V1 Low: only hunger < 10 + no food + bedtime; energy still recovers slowly; no crash)
- **Location:** `src/systems/BehaviorSystem.js:921` (`isFinished`: sleep ends when hunger < 10); `src/ai/Brain.js` ~200 (falls back to `planSleep` when `planEat`/`planSnack` return null).
- **Description:** with no reachable food at bedtime: start sleep → one tick → wake → decide sleep again, at 60 Hz per hungry resident; emits `character:woke` (memory recall RNG, `cold_wake`/`well_rested` moodlets) and `task:finished` each time. The analogous work loop was already fixed (`Brain.hasUrgentNeed` comment); the sleep path was missed. Class: logic bug.
- **Evidence:** 24 game h with food 0 and no bushes: sleep plans 5 492 (normal 8), decides 5 576 (normal 99); 12 h: woke 57, task:finished 121 from one character.
- **Observed vs expected:** expected sleep through or go do something else; observed churn, half-rate sleep, event/moodlet spam.
- **Reproduction:** `node audit/npc-decide-churn.mjs starve`; `node audit/npc-sleep-thrash.mjs`.
- **Impact:** gameplay noise exactly during famine; CPU; RNG stream shifts.
- **Related:** MoodletSystem, MemorySystem, FamilySystem. **Source:** S2-npc.
- **Fix:** wake on hunger only if `brain.canEat(c)` (food reachable).

### ECO-05 — Import → export arbitrage (gold printing, bounded)
- **Category:** Balance (exploit)
- **Status:** Verified (runtime; V1 CONFIRMED arithmetic: no fee/multiplier on the harbour path; market multiplier applies only to contracts)
- **Severity:** Low-Medium (S1 Medium, V1 Low: capped 3 packs/kind/visit, visit every 3-4 days, refused when storage full — but +35-45 g/day roughly doubles normal gold income with no work)
- **Location:** `src/data/tradePost.js` IMPORTS vs `src/data/trade.js` `EXPORT.values`; `TradePostSystem.buy`, `HarborSystem.depart`.
- **Description:** wood pack 15 g → 30 wood worth 30 g at the harbour; stone 15 g → 25 g; iron 20 g → 40 g; 3 packs each per visit; merchant swaps (eggs, cheese, fruit, barley, wool) also below export value. Class: balance oversight (no parity guard; `tools/sim/audit.mjs` only checks contracts ≥ 1.4× harbour).
- **Evidence:** `audit/eco-import-arbitrage.mjs`: bought 9, spent 150, export value 285 → +135 g per visit (~+39 g/day).
- **Observed vs expected:** imports should not be cheaper than their export value.
- **Reproduction:** `node audit/eco-import-arbitrage.mjs`.
- **Impact:** gameplay — risk-free income; bounded by stock per visit, storage room and export thresholds.
- **Related:** HarborSystem, TradePost, Goods. **Source:** S1-economy.
- **Fix:** import prices ≥ export value (e.g. wood 30 g, iron 45 g) or add a parity check in `audit.mjs`.

### PERF-01 — Hungry decisions run A* to every berry bush / meal place
- **Category:** Performance
- **Status:** Verified (`audit/perf-brain.mjs`, `audit/perf-hotspots.mjs`; Coord ✔ code)
- **Severity:** Medium (only in large towns)
- **Location:** `src/ai/Brain.js:924-948` `planBerries`, `:668-704` `planEat`/`planMeal`.
- **Description:** nearest candidate chosen by full path cost to every candidate. Class: technical debt.
- **Evidence:** 120 residents, 4 game h: decide 484 calls 2 064 ms (max 102 ms); findPath 2 033 calls 1 781 ms; step p50 1.6 / p95 23 / p99 48 / max 125 ms. BehaviorSystem 146/166/554 ms per game hour at 20/60/120 residents.
- **Observed vs expected:** steps should stay < 16 ms; observed 1-7 dropped frames in spikes.
- **Reproduction:** `node audit/perf-hotspots.mjs`; `node audit/perf-brain.mjs`.
- **Impact:** frame stutter for large towns (fine ≤ 60 residents).
- **Related:** World.findPath, BehaviorSystem. **Source:** S6-perf.
- **Fix:** pre-sort by straight-line distance, A* only the nearest 1-3; stagger decisions per step.

### SAV-02 — Autosave and session-save failures are silent
- **Category:** Save/load
- **Status:** Verified (runtime `audit/save-storage.mjs` section B)
- **Severity:** Medium
- **Location:** `src/systems/SaveSystem.js` `autosave()` (toast only on success), `persistSession()` (return ignored); `src/state/SaveManager.js` `write` (console.warn only).
- **Description:** with `setItem` throwing QuotaExceededError, only the manual button warns; old content preserved, no exception leaks. Class: technical debt.
- **Evidence:** toasts list contains only the manual failure "Kayıt başarısız: tarayıcı depolaması kullanılamıyor"; `write('session')` returned false unnoticed.
- **Observed vs expected:** player should be told that progress is not being saved.
- **Reproduction:** `node audit/save-storage.mjs`.
- **Impact:** data loss risk (private mode, shared-origin storage full, 3 broken backups). Size itself is small (243 KB day 28).
- **Related:** SaveManager quarantine. **Source:** S4-save.
- **Fix:** toast once per session when any write returns false.

### SAV-03 — Only one copy per save slot; no previous-good backup
- **Category:** Save/load (improvement)
- **Status:** Verified (code)
- **Severity:** Medium
- **Location:** `src/state/SaveManager.js` `write` overwrites `lmgame.save.v2` / `lmgame.session.v2` in place.
- **Description:** a parseable but semantically damaged snapshot (e.g. after a swallowed loop error, PERF-02/03) overwrites the only copies within a day. Class: missing safety net.
- **Evidence:** code; 32.7 quarantine covers unparseable data only.
- **Observed vs expected:** expected a last-known-good slot; observed none.
- **Reproduction:** read `SaveManager.write`.
- **Impact:** data loss in rare corruption cases. **Related:** SAV-01, PERF-03. **Source:** S4-save.
- **Fix:** rotate `lmgame.save.prev` once per game day.

## Low-Medium

### ECO-03 — Inn meal is 3× cheaper than a home meal and restores more hunger (dominant food strategy)
- **Category:** Balance · **Status:** Verified (data) · **Severity:** Low-Medium
- **Location:** `src/data/buildings.js` inn `kitchen.foodPerMeal: 1`; `src/data/resources.js` `MEAL_FOOD_COST = 3`; `src/data/activities.js:40-52` vs `:670-679`.
- **Description / class:** inn portion 1 food, hunger 7/min + fun + warm-meal buff vs home 3 food, 4/min; Brain prefers the inn 2×. Probably intentional (communal kitchen) → design decision needed.
- **Evidence:** 38 of 54 meals at the inn; food/capita 24 by day 12 (`audit/out/eco/curves-seed42.csv`).
- **Observed vs expected:** food should create pressure; it saturates by ~day 10.
- **Reproduction:** `node audit/eco-curves.mjs`. **Impact:** balance — food stops mattering. **Related:** ECO-09, NPC-04. **Source:** S1-economy.
- **Fix:** decide intent; raise `foodPerMeal` or use group-aware cooking.

### ECO-06 — Harbour cannot realistically export the luxury goods whose prices it lists
- **Category:** Missing/disconnected system · **Status:** Verified (code); gameplay impact Strong suspicion · **Severity:** Low-Medium
- **Location:** `src/data/trade.js` `EXPORT.thresholds [null,250,400,550]`, crate `{minStock:100}`; `HarborSystem.js:73-91, 366-388`; `Goods.js` price rows.
- **Description / class:** shipping needs stock > 100-250, luxury goods never reach it (cellar holds 12 casks); only trade-post contracts sell them. Technical debt.
- **Evidence:** 25-day curves: egg 199, cheese 127, wool 300 pile up with no sink.
- **Observed vs expected:** listed export price should be usable. **Reproduction:** `node audit/eco-curves.mjs`.
- **Impact:** misleading UI; surplus has no outlet. **Related:** Goods UI, TradePost. **Source:** S1-economy.
- **Fix:** per-good threshold (`minStock: 0` for luxuries) or panel note "sold only by contract".

### PERF-03 — see PERF-02 (merged)

## Low

### COORD-01 — Test gate summary truncates the autopilot result and the verdict line
- **Category:** Runtime (test tooling) · **Status:** Verified · **Severity:** Low (process impact Medium)
- **Location:** `tools/sim/gate.mjs` summary (`room = Math.max(0, 40 - lines.length - 1)`, `lines.slice(0, 40)`).
- **Description:** 41 job lines + verdict > 40-line cap; failure names also get `room = 0`. Every new stage test hides one more line.
- **Evidence:** `audit/out/coord/gate-quick.txt` has no autopilot line and no "KAPI YEŞİL/KIRMIZI".
- **Observed vs expected:** one line per job + verdict. **Reproduction:** `node tools/sim/gate.mjs --quick`.
- **Impact:** a red autopilot or failing test name is not printed; only the exit code shows it. **Related:** all stage work. **Source:** coordinator.
- **Fix:** print failures first, collapse passing tests into one count line, always print the verdict last.

### PROG-01 / NPC-05 (merged) — Empty town is a permanent dead end
- **Category:** Logic bug (soft-lock) · **Status:** Verified (runtime state; Coord ✔ code; V1 CONFIRMED no other spawn path); natural path very unlikely (all-elder town) · **Severity:** Low
- **Location:** `src/systems/TownStatus.js:35-36` (`townHappiness` returns 0 for no residents), `:119-160` `immigrationStatus`; `EventSystem.js:99` `tryImmigration`; `LifecycleSystem.js:~118` elder deaths without floor.
- **Description / class:** happiness 0 < 55 blocks immigration forever; no other path adds residents (recruit dilemma, festivals, guests need ≥ 3). Reachable only via old-age deaths of an all-elder town. Logic bug.
- **Evidence:** `audit/prog-edge.mjs` → `{"ok":false,"checks":"beds:true,food:true,happiness:false,fame:true"}`; `audit/npc-zeropop.mjs`: pop 0, trust 65 → 0, no immigrants, no game-over.
- **Observed vs expected:** empty town with beds and food should attract founders. **Reproduction:** both scripts.
- **Impact:** unrecoverable save (rare). **Related:** Desertion, Lifecycle, EventSystem. **Source:** S5-progression + S2-npc.
- **Fix:** population 0 → treat happiness as OK, or guaranteed refugees when pop < 2.

### NPC-02 — `cancelProject` refunds the wrong spec if the building's state changed
- **Category:** Logic bug · **Status:** Verified (T7) · **Severity:** Low
- **Location:** `src/systems/ConstructionSystem.js:~741` (`this.projectFor(building).spec` recomputed live).
- **Evidence:** upgrade paid 20w/20s, building then damaged, cancel → refund from mend spec (net −16w/−18s). `projectFor()` may also return null → TypeError (not reproduced).
- **Observed vs expected:** refund what was paid. **Reproduction:** `node audit/npc-construction-edge.mjs` (T7).
- **Impact:** resource loss for the player. **Related:** NPC-01. **Source:** S2-npc. **Fix:** store paid cost in `building.project`.

### NPC-04 — Starvation has no hard consequence
- **Category:** Missing/disconnected system (balance) · **Status:** Verified · **Severity:** Low — **intentional simplification** (calm tone, CLAUDE.md "Oyunun ruhu")
- **Location:** deaths only in `LifecycleSystem.dailyDeaths` (elders) and accident events; `HealthSystem.js:77` exposure illness.
- **Evidence:** `audit/npc-starvation2.mjs`: 10 days food 0, hunger 0 → deaths 0, departures 0, 2-6 mildly ill, trust 57-79.
- **Observed vs expected:** design question, not a defect. **Impact:** food has no stake. **Related:** ECO-03. **Source:** S2-npc.
- **Fix:** owner decision (e.g. departures after N starving days).

### NPC-06 — 9-hour seasonal festival cannot be interrupted
- **Category:** Balance · **Status:** Verified (`audit/npc-stuck2.mjs 21 12`) · **Severity:** Low
- **Location:** `Brain.decide` festival branch (energy check only on entry); `BehaviorSystem.js:~55` `INTERRUPTIBLE_KINDS` excludes festival; `data/festivals.js` 15:00-24:00.
- **Evidence:** residents with hunger 0 / energy 3 still at the festival at 00:00. **Impact:** needs floor each season; all work stops 9 h. **Source:** S2-npc.
- **Fix:** allow leaving the festival on critical needs.

### NPC-07 — Monitor's lifespan check uses an outdated range
- **Category:** Improvement (tooling) · **Status:** Verified (Coord ✔: explains "ömrü atanmamış 30" in the gate autopilot log) · **Severity:** Low
- **Location:** `tools/sim/monitor.mjs:888` (expects 80-90) vs `src/data/lifeStages.js:89` (67-75).
- **Impact:** the 28.3 guard is blind (always reports all residents). **Source:** S2-npc. **Fix:** read `LIFESPAN` from data.

### NPC-08 — Some resident decisions are flat chance rolls
- **Category:** Improvement (rule conformity) · **Status:** Verified (code) · **Severity:** Low (judgment call for the owner)
- **Location:** `src/ai/Brain.js:980` gazebo invite, `:1353` inn/fountain order (< 0.45), `:1368` tree/river (< 0.6), `:1439` dating chance; personality-weighted rolls (`:234`, `:1138`) are fine.
- **Description:** CLAUDE.md: decisions by personality rule, no added "luck". These four are flat probabilities (seeded RNG, not `Math.random`). **Source:** S2-npc. **Fix:** derive from traits or confirm as acceptable.

### NPC-09 — Refunds silently capped at storage; linear id lookups
- **Category:** Logic bug (minor) · Performance · **Status:** Verified (T8, `audit/npc-perf.mjs`) · **Severity:** Low
- **Location:** `EconomySystem.refund → add`; `World.js:217,381,385` (`Array.find/filter`).
- **Evidence:** wood at cap 100, cancel of a 25-wood site returned 0, no message. Frame 0.42 ms at 6 residents/69 buildings.
- **Fix:** warn on truncated refund; id maps if population targets grow. **Source:** S2-npc.

### ECO-04 — Goods window shows the Great Winter Feast use on every food good
- **Category:** UI-state inconsistency · **Status:** Verified (`audit/eco-goods-uses.mjs`; user's prior note re-verified) · **Severity:** Low
- **Location:** `src/systems/Goods.js:180` vs `src/systems/CivicSystem.js:34-44,122-126` (spends only bread + food).
- **Evidence:** feast line printed for egg, milk, goatMilk, both cheeses, vegetables, fruit, meat, pastırma.
- **Fix:** `key === 'food' || key === 'bread'` (shared provisions list). **Source:** S1-economy.

### ECO-07 — Guest barter bypasses `EconomySystem.spend`
- **Category:** Integration · **Status:** Verified (code) · **Severity:** Low
- **Location:** `src/systems/GuestSystem.js:342` `this.state.resources[r] -= q`.
- **Impact:** no `resources:changed` / hunger check (negatives prevented by `affordableOffers`). **Fix:** `economy.spend(offer.cost)`. **Source:** S1-economy.

### ECO-08 — Production overflow at the storage cap is lost, including spent feed
- **Category:** Logic bug (design edge) · **Status:** Verified (code) · **Severity:** Low
- **Location:** `src/systems/BehaviorSystem.js:757-762`; `src/systems/HerdSystem.js:39-41`.
- **Description:** deliberate soft cap ("depo doldu" toast) but feed is consumed before the capped produce. **Fix:** check `economy.room` before feeding. **Source:** S1-economy.

### ECO-09 — Garden + mill + inn dominate food; livestock and fields have little hard payoff
- **Category:** Balance · **Status:** Strong suspicion (curves + data) · **Severity:** Low
- **Evidence:** `audit/out/eco/curves-*.csv`; 35.x products feed only a moodlet and contracts until 35.8 wires tier conditions. **Source:** S1-economy. **Fix:** decide in 35.8 balance pass.

### SAV-04 — Transient state is not saved (incl. 24 h crisis grace after every load)
- **Category:** Save/load · **Status:** Verified (`audit/save-roundtrip.mjs`, `audit/out/save/live-diffs.json`: 603 differing live fields; V1 CONFIRMED grace: a pending raid warning survives reload, but a player who reloads once per game day never gets a natural fire/raid) · **Severity:** Low (intentional, documented in `CrisisSystem.js:66`; Medium as a save-scum exploit)
- **Location:** character tasks/paths; `ConflictSystem.cooldowns`, `ChemistrySystem.encounterCooldowns`, `SocialSystem.greetCooldowns`; `EconomySystem.eaten/ledger`; `StoryDirector` queue; `DiscontentSystem.striking` (`:186-192`, `strike:ended` never emitted for a strike active at save); `CrisisSystem.graceUntil` (`CrisisSystem.js:~66`, documented); per-system `Random(life+N)` recreated.
- **Observed vs expected:** documented simplification for most; the grace window lets a player dodge raids by reloading. **Fix:** persist `graceUntil` and strike state. **Source:** S4-save.

### SAV-05 — 06:00 autosave runs before 8 of 43 `time:hour` listeners
- **Category:** Save/load · **Status:** Verified (`audit/save-autosave-order.mjs`) · **Severity:** Low
- **Description:** changes made by later listeners at 06:00 are missing from the save and are not replayed after load. **Fix:** autosave at the end of the hour step (deferred). **Source:** S4-save.

### SAV-06 — Equal game time at 1x/2x/4x gives slightly different results
- **Category:** Logic bug (suspected) · **Status:** Strong suspicion · **Severity:** Low
- **Evidence:** `audit/save-speed.mjs`: wood 610/590/586 at 4x/2x/1x after 2 game days; hunger averages differ. Cause not isolated; RNG consumption per step count differs; determinism not required (CLAUDE.md). **Source:** S4-save. **Next:** compare with RNG-free systems to separate dt-dependence from noise.

### SOC-01 — Data constants that nothing reads
- **Category:** Fake functionality (technical debt) · **Status:** Verified (Coord ✔ 2/7) · **Severity:** Low
- **Location:** `data/moodlets.js:84` `proudTraits`, `:123` `grieveVenues`; `COURT.serviceFun` (real effect in `activities.js` publicService); `MOTIVES`, `BAND_HINTS`, lineage `NEW_HOME`, `social.reconcilePerDay` (hardcoded 1 at `SocialSystem.js:220`).
- **Impact:** tuning these numbers silently does nothing. **Fix:** wire or delete. **Source:** S3-social.

### SOC-02 — `heirloom.archive` uncapped within a session
- **Category:** Logic bug (minor) · **Status:** Strong suspicion · **Severity:** Low · **Location:** `HeirloomSystem.js:149` (trimmed to 12 on load). **Source:** S3-social.

### SOC-03 — Dilemma trust effects bypass `TrustSystem.adjust`
- **Category:** Integration · **Status:** Verified (Coord ✔; V1 CONFIRMED) · **Severity:** Low (informational)
- **Location:** `src/systems/DilemmaSystem.js:427` vs `TrustSystem.js:91-97`.
- **Description:** skips `trust.min` (V1: 60 vs value 40) and the `trust:changed` event. V1: `trust:changed` currently has zero listeners and `trust.min` zero gameplay readers → no gameplay effect today; it is an API-bypass that will bite the first future consumer. **Fix:** call `trust.adjust(e.trust, 'dilemma')`. **Source:** S3-social.

### PROG-02 — Tier-up celebration lists a fraction of the buildings actually unlocked
- **Category:** UI-state inconsistency · **Status:** Verified · **Severity:** Low
- **Location:** `src/data/town.js:142,153` `unlocks` vs `requiresTier` in `data/buildings.js`; `CelebrationModal.js:87-92`.
- **Evidence:** tier 2 declares 2, actually 11; tier 3 declares 3, actually 13; tier 4 none, actually 3. **Fix:** derive from `requiresTier`. **Source:** S5-progression.

### PROG-03 — Architecture research comment claims wolf protection the code does not apply
- **Category:** Partial functionality (doc/code mismatch) · **Status:** Verified (code) · **Severity:** Low
- **Location:** `data/research.js:8` vs `DilemmaSystem.js:470-497`. In-game text is correct. **Source:** S5-progression.

### PROG-04 — "Kasaba Bilgeliği" is a write-and-display-only counter
- **Category:** Fake functionality (cosmetic) · **Status:** Verified (Coord ✔) · **Severity:** Low — intentional simplification
- **Location:** writers `GuestSystem.js:416,425`; only reader `GuestPanel.js:45`. The storyteller's real effect (scholarship XP, `GuestSystem.js:410-412`) works. **Source:** S5-progression.

### PROG-05 — First doctrine pick is permanent and silently locks research/decrees
- **Category:** Balance / UX · **Status:** Verified (`audit/prog-reach.mjs`) · **Severity:** Low (documented design 28.4)
- **Location:** `data/research.js` (gears → industry, herbalism → agrarian), `Doctrine.js:41-46`, `ResearchSystem.js:72`.
- **Evidence:** bot picked `gears` on G3 → herbalism, cropRotation, tradeLaw and decree tradeCharter locked. **Fix:** warn in `gears`/`herbalism` descriptions. **Source:** S5-progression.

### PROG-06 — Winter Trial milestone compares only head-count
- **Category:** Logic quirk · **Status:** Verified (code) · **Severity:** Low · **Location:** `MilestoneSystem.js:178`. A birth can hide a death; no reward attached. **Source:** S5-progression.

### PERF-04 — Per-step O(n²) walker-pair scans
- **Category:** Performance · **Status:** Strong suspicion (pattern verified, impact modest) · **Severity:** Low
- **Location:** `SocialSystem.js:476-489`, `ConflictSystem.js:88-96`, `NeedsSystem.js:103-111`, `CraftingSystem.js:224`. Not a bottleneck at 120 residents. **Source:** S6-perf.

### PERF-05 — Full reachability refresh on every chopped tree / mined rock
- **Category:** Performance · **Status:** Verified (`audit/perf-refresh.mjs`, 4.2 ms/call) · **Severity:** Low · **Location:** `JobSystem.js:225-227` and 8 other call sites. **Source:** S6-perf.

### PERF-06 — Render cost dominated by night-light overlay and ground layer (headless)
- **Category:** Performance · **Status:** Verified numbers, weak significance · **Severity:** Low · **Evidence:** `audit/perf-render.mjs`: 14-25 ms/frame; UI 0.4-1.1 ms. **Source:** S6-perf.

### PERF-07 / H1-02 / H1-03 (merged) — God objects, duplicated helpers, rule drift on numbers and texts
- **Category:** Improvement (maintainability) · **Status:** Verified (counts) · **Severity:** Low
- **Evidence:** TownScene 1 338 lines / ~96 systems / semantic hand-ordered update list; Brain 1 591; `clamp` ×10; 951 numeric literals in systems/ai (AudioSystem 294, Brain 60 e.g. `Brain.js:166` hunger < 15); 837 Turkish UI-string lines in systems (JournalSystem 164). Scripts `audit/inv-magic.mjs`, `audit/inv-ui-strings.mjs`. **Source:** S6-perf, H1-inventory.

### H1-01 — Stale "will be used later" texts for flax and hops
- **Category:** UI-state inconsistency · **Status:** Verified (Coord ✔) · **Severity:** Low
- **Location:** `JournalSystem.js:53,56`; `data/resources.js:52,60`; `data/crops.js:35,44` (loom `buildings.js:750`, brewery `:776` exist). **Source:** H1-inventory.

### DC-01..06 — Dead code (merged)
- **Category:** Missing/disconnected system (dead code) · **Status:** Verified · **Severity:** Low
- DC-01 `ui:toggleSettings` listener (`SettingsPanel.js:141`) never emitted by game code (Coord ✔). DC-02 unused private functions `Fireflies.js:102 pickSpread`, `GuideCard.js:10 richText`. DC-03 13 unused imports (e.g. `GuideSystem.js:8 engineOn`, `ConstructionSystem.js:15/17`, `Crisis.js:4 GUARD`). DC-04 10 never-imported exports (`Safety.resetLoopErrors`, `SocialSystem.quirkInfo`, 6 sprite exports, …). DC-05 42 telemetry-only events (no listener; the underlying settings, e.g. crisis difficulty, are real — Coord ✔). DC-06 near-duplicate names `club:works` / `club:work`.
- **Scripts:** `audit/dead-*.mjs`. **Source:** H2-deadcode.

### H3-01 — Early-game food dips in autopilot runs
- **Category:** Balance · **Status:** Suspicion (metric definition not checked) · **Severity:** Low
- **Evidence:** seed 42 G3 10 food / 8 people; seed 101 G17 7 food / 33 residents, recovered G20 (`audit/out/run/autopilot-101-daily.log`). No starvation deaths (consistent with NPC-04). **Source:** H3-runner.
