# S6-perf notebook (architecture, performance, code quality)

## 1. Scope & method
Read: src/core/* (Safety, EventBus, GameLoop, Game, SceneManager), TownScene.js (update/render/enter/exit), World.js (refreshStaticData, findPath),
utils/pathfinding.js (head), BehaviorSystem.update/updateCharacter, Brain.planEat/planMeal/planBerries, Social/Conflict/Needs pair loops, UIManager.render,
DayNightOverlay, SaveSystem. Scripts (all `LMGAME_URL=http://localhost:8090 node audit/<f>`; outputs in audit/out/perf/):
- perf-profile.mjs (ms per system per game hour, render, UI at 20/60/120 residents) - profile.json
- perf-hotspots.mjs (per-step percentiles, decide/findPath counts at 120) - hotspots.json
- perf-brain.mjs (Brain.plan* inclusive cost) - brain.json;  perf-refresh.mjs (World.refreshStaticData) - refresh.json
- perf-render.mjs (render layers, UI components, DOM mutations) - render.json;  perf-save.mjs (save size/time) - save.json
- perf-leaks.mjs (listener count over 10 scene reloads + 10 state.reset, array growth 30d) - leaks.json
- perf-errors.mjs (throwing system / throwing listener) - errors.json;  perf-events.mjs (static emit/on name check) - events.json
Caveat: headless Chromium, software canvas, 4 CPUs shared by ~9 agents: absolute ms are noisy/pessimistic; ratios and call counts are reliable.
Test world: sim.unlockAllParcels + give + sim.place cabins (instant) + PopulationSystem.spawnNewcomer up to N, 12 other buildings, 6 game h warm-up.

## 2. Findings

### PERF-01 - Brain.planBerries/planMeal run a full A* per candidate per decision -> multi-frame hitches
- Category: Performance. Status: Verified (audit/perf-brain.mjs, perf-hotspots.mjs). Severity: Medium.
- Location: src/ai/Brain.js:924-948 planBerries (findPath for EVERY berry bush with berries and a free spot, per call); planEat (Brain.js:668) calls planMeal AND planBerries; planMeal 679-704 (findPath per inn/storage/home). Called from decide() whenever a character is idle and hungry.
- Description: nearest-bush choice is done by A* cost to every bush instead of a cheap Chebyshev/euclid pre-filter + one A*. Cost per hungry decision = (#bushes) x A*. 
- Evidence (120 residents, 4 game hours): decide 484 calls, 2064 ms total (avg 4.3 ms, max 102 ms); world.findPath 2033 calls, 1781 ms (max 45 ms). In perf-brain: planEat 68 calls=3004 ms incl, planBerries 68 calls=2881 ms, max 333 ms (instrumented). Step time (one 1/60 s sim step): p50 1.6 ms, p95 23 ms, p99 48 ms, max 125 ms -> 1-7 dropped frames, repeatedly. BehaviorSystem = 146 ms/game-h at 20 res (top), 166 at 60, 554 at 120 (all systems total 261 / 498 / 800 ms per game hour). Other plans (planLeisure 369 ms, planEquip 255 ms (max 95 ms)) are far smaller.
- Observed vs expected: median step is cheap (1.6 ms) but stutter spikes of 25-125 ms occur at 120 residents; at 6-20 residents not noticeable. 
- Reproduction: node audit/perf-hotspots.mjs ; node audit/perf-brain.mjs
- Impact: perf (frame stutter in large towns; all residents decide at the same game minute -> clustered spikes). Gameplay unaffected.
- Related: BehaviorSystem, World.findPath, Brain.nearest.
- Source: S6-perf.
- Fix: pre-sort candidates by straight-line distance and A* only the nearest 1-3 (or reuse reachability grid distance); cap A* node expansions; stagger idle decisions across steps (budget N decisions/step).

### PERF-02 - EventBus.emit has no per-listener isolation: one throwing listener silences later listeners and aborts that tick's systems
- Category: Runtime / Integration. Status: Verified (audit/perf-errors.mjs, part 3). Severity: Medium (latent; no throwing listener found in a healthy 10-day run).
- Location: src/core/EventBus.js:21-27 (`handler(payload)` unguarded); TimeSystem.js:73-78 emits time:newDay / time:hour from inside timeSystem.update; TownScene.js:711-719 wraps `timeSystem.update` in try/catch -> `tick = null` -> the whole systems loop is skipped for that step.
- Evidence: registered listener A, thrower, listener B on 'time:hour', 5 game hours: A=5, B=0 (B never runs); systems ran in 1120/1125 steps (5 steps lost); console shows exactly one line "zaman sistemi hata verdi". With a real bug in a time:newDay listener, every later listener (daily needs, economy, journal...) is skipped EVERY day, silently, plus the emitter's own remaining code.
- Impact: stability / silent feature loss; blast radius = all listeners registered after the faulty one (registration order = TownScene construction order).
- Fix: in emit, wrap each handler in try/catch -> reportLoopError(`olay: ${event}`, e) and continue.

### PERF-03 - Safety.js reports each distinct error once; nothing is surfaced; loopErrorStats is read by no tool
- Category: Runtime / Improvement. Status: Verified (code + audit/perf-errors.mjs part 2; grep shows loopErrorStats/resetLoopErrors referenced only in Safety.js, not in src/ui or tools/sim). Severity: Low-Medium.
- Location: src/core/Safety.js:11-20 (dedupe by `where|message`, MAX_DISTINCT 60), TownScene.js:719-723 (per-system try/catch).
- Evidence: NeedsSystem.update forced to throw every step for 3 game days: 16200 failures, console lines = 1, `loopErrorStats.total=16200, distinct=1`, no UI indication; the other systems keep running so the game looks normal while needs decay stops being applied.
- Mitigation present: tools/sim lib.mjs collects console.error into `errors`, and gate/tests fail on any page error, so a throw on a path exercised by gates is caught. Throws on rare paths (late-game, unusual saves) would only produce one console line in a friend's browser.
- Healthy run: 10 game days with 5 buildings, no console warnings/errors, loopErrorStats total=0 (and also 0 in all 120-resident profile runs).
- Fix: expose stats in the settings/debug panel or an in-game "bir şeyler ters gitti" toast once per distinct error; make gate assert `loopErrorStats.total === 0` at the end of autopilot runs (cheap and catches errors that dedupe would not repeat).

### PERF-04 - Per-tick O(n^2) pair scans over walkers (Social greeting, Conflict encounter)
- Category: Performance. Status: Strong suspicion (code pattern verified; measured impact modest). Severity: Low.
- Location: src/systems/SocialSystem.js:476-489 (walkers x walkers, string key per hit), src/systems/ConflictSystem.js:88-96 (forPairs), NeedsSystem.js:103-111 applyChildJoy (children x adults .some), CraftingSystem.js:224 claims() filter per candidate. Each runs every sim step with gameMinutes>0.
- Evidence: n^2/2 distance tests on travelling residents (<= ~7k at 120). System totals stay linear-ish: Social 23 -> 12 ms/game-h, Conflict 9 -> 23 -> 22, Needs 11 -> 41 -> 31 (20/60/120 residents; noisy). Not a bottleneck at 120; would matter at 300+.
- Fix: spatial hash on tile coords for walkers if population targets grow; otherwise leave.

### PERF-05 - World.refreshStaticData (full open-area scan + BFS) on every chopped tree / mined rock
- Category: Performance. Status: Verified (audit/perf-refresh.mjs). Severity: Low.
- Location: JobSystem.js:225-227 (chop/mine -> refreshStaticData), also ForestSystem.js:50, NatureSystem.js:49, ClearingSystem.js:49, ConstructionSystem x5, ToolController.js:343.
- Evidence: 4.2 ms/call with all parcels open (26,896 tiles; 3.4 ms core); 20 calls per game day at 60 residents = 105 ms/day, i.e. a 4 ms hitch per tree. Acceptable now; scales with open area.
- Fix: local reachability update (localReachabilityWithout already exists) / batch dirty flag processed once per tick.

### PERF-06 - Render cost: ground + night-light overlay dominate (headless numbers)
- Category: Performance. Status: Verified numbers, weak significance (software canvas). Severity: Low.
- Evidence (audit/perf-render.mjs, 60 residents): game.render 14-25 ms/frame; layers: 'gece ve ışıklar' 10.9 ms (DayNightOverlay full-screen clear/fill/composite each frame), 'zemin' 9.8 ms, depth queue 2.4 ms, characters 1.1 ms, buildings 0.6 ms. UI render total 0.4-1.1 ms (ResidentList 1.08, Hud 0.54), ~3 DOM mutations per ui.render, 2098 DOM nodes, building/character panel open: 0.42 / 0.08 ms and no per-frame rebuild (181-205 mutations per 60 renders). => UI is NOT a hotspot; no innerHTML rebuild per frame.
- Note: GPU-accelerated browsers will be much faster; DayNightOverlay.js:112-143 allocates a gradient per light per frame only when darkness>0.05 and light on-screen (OK).

### PERF-07 - Maintainability: god objects and copy-pasted helpers (concrete, low urgency)
- Category: Improvement. Status: Verified (counts). Severity: Low.
- Evidence: TownScene.js 1338 lines, ~96 `this.x = new ...` fields, hand-ordered 47-entry `systems` array (order is semantic: comments like "StructureSystem'den sonra gelir"); Brain.js 1591, BehaviorSystem 1121; `clamp` re-defined in 10 files; two allowed import cycles (Loyalty<->Moodlets, Refinery<->TownStatus); cycles.mjs: 0 unpermitted.
- Impact: ordering bugs are invisible (PERF-02 shows listener order matters); adding systems requires touching TownScene in 3 places (construct, systems list, disposables).
- Fix: low priority; registry with explicit `after:` ordering would be the first step.

## 3. Areas reviewed and found OK
- Listener leaks: audit/perf-leaks.mjs: total EventBus listeners 813 (373 event names) before and after 10x scenes.switchTo('town') and 10x state.reset()+switchTo: constant 813, per-event growth {} . TownScene.exit destroys disposables + systems (TownScene.js:592-600).
- Unbounded arrays over 30 game days (passive town): journal capped (MAX_JOURNAL_ENTRIES, 200), state.history capped by CONFIG.HISTORY_DAYS (StatsSystem.js:53), serialized state 34 KB -> 91 KB in 30 days (passive town). Save at 120 residents (1 day): 610 KB, 6.8 ms to snapshot+stringify; 2 slots (main+session) ~1.2 MB vs localStorage ~5 MB -> margin is OK but shrinking with long history (not measured beyond day 1 at 120 residents).
- Event name mismatches: static scan (audit/perf-events.mjs): 405 emitted names, 347 listened. 26 names listened-but-not-literally-emitted were all traced to indirect emits (activity `finishEvent` strings in data/activities.js:845,864,732; `emit` helper aliases in UI cards; conditional emit in RelationshipSystem.js:225; TownScene.js:589 ternary). No typo found.
- Import cycles: `node tools/sim/cycles.mjs` -> 2 allowed cycles, 0 unpermitted.
- Pathfinding: A* with reusable generation-stamped buffers (pathfinding.js:60-80), clipped to open bounds; no per-tick pathfinding for moving characters (only on plan start). isReachable O(1).
- No JSON.stringify calls in a 4 h hot-path window (0 calls, perf-hotspots).
- GameLoop/Game: per-step safely(); frame accumulator capped at 0.25 s (no spiral of death) (speed scales minutes per step, not steps per frame, so no catch-up cascade).
- Healthy 10-day run: 0 console warnings/errors.

## 4. Not covered / could not verify
- Real-GPU frame rate; mobile. Populations >120; towns older than 30 days with 100+ residents (save/array growth, relationship maps O(n^2) memory).
- Per-system scaling is from single noisy runs (shared CPUs); BehaviorSystem 166 -> 554 ms is dominated by hitches (PERF-01), not steady-state.
- Did not review art/ sprite caches for memory growth.

## 5. Final summary
- Hot path is healthy at median: 1.6 ms/step at 120 residents; the real perf risk is spiky Brain decisions (A* per bush/inn, max 125 ms step) - PERF-01.
- EventBus has no listener isolation; a single throwing listener can silently disable later listeners and that step's systems (PERF-02).
- Safety.js logs once and surfaces nothing; recommend gate assertion on loopErrorStats.total (PERF-03).
- No listener leaks across scene reloads / resets; arrays bounded; saves modest (610 KB at 120 residents).
- UI/DOM is cheap, no per-frame rebuilds; render cost is canvas fill-rate (night overlay + ground).
- No event-name typos; 0 forbidden import cycles; god objects exist but are manageable.
