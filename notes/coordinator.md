# Coordinator notebook

## Context
- Repo: LMGame (Pikselköy), branch `claude/busy-einstein-1mcat2`, HEAD a469b88 (merge of 35.7). Audit started 2026-12-02.
- Stack: plain ES modules in browser, no build, no deps. Tests: Playwright/Chromium via `tools/sim/*`. Node v22.23.5, 4 CPUs.
- ~347 JS files / 73.4k lines in `src/`. 141 files in `src/systems/`.
- Prior-session memory (user's note, not verified yet): stage 35.7 review found inn meals (`innMeal`) don't emit `meal:eaten` → "Sofra: 0 çeşit" in towns with an inn; Goods.js shows feast row on pastırma/peynir. Both to be re-verified (task S1).

## Plan
1. Discovery (me): entry points, loop, system list → `notes/system-map.md`.
2. Execution (me): `gate.mjs --quick` (background); later compat --all + autopilot 3×30 via H3.
3. Parallel subagents (shared brief `notes/agents/_brief.md`, server on :8090):

| Agent | Model | Scope | Notebook | Script prefix |
|---|---|---|---|---|
| S1-economy | Sonnet | Economy, resources, production chains (35.x), trade/harbor/tax/crown/purse, balance tables + N-day resource curves | agents/s1-economy.md | eco- |
| S2-npc | Sonnet | Brain/Behavior/Needs/Movement/Jobs/Construction/Clearing/Population/Lifecycle/Health/Desertion/Family, pathfinding, construction edge cases | agents/s2-npc.md | npc- |
| S3-social | Sonnet | Social/emotional/justice layer: moodlets, wants, evolution, bonds, loyalty, chemistry, trust, petitions, crime/court, renown, clubs, university, lineage… — "is it read by anything that matters?" | agents/s3-social.md | soc- |
| S4-save | Sonnet | Save/load completeness (state vs system instance fields), round-trip diff, compat, rapid save-load, UI-vs-state, pause/speed/dt equivalence | agents/s4-save.md | save- |
| S5-progression | Sonnet | Time/weather/events/crisis/dilemmas/expeditions/research/town level/milestones/golden age/festivals/fair/feast/guest/civic/doctrine/parcels/decor/heating/forest | agents/s5-progression.md | prog- |
| S6-perf | Sonnet | Architecture & performance: per-tick cost profile, O(n²), listener leaks on reset, render cost, large town stress | agents/s6-perf.md | perf- |
| H1-inventory | Haiku | Inventory + TODO/FIXME/stub/no-op/Math.random/hardcoded scan | agents/h1-inventory.md | inv- |
| H2-deadcode | Haiku | Event emit/on cross-ref, unused exports/imports, orphan systems, unused assets/data keys, state fields never read | agents/h2-deadcode.md | dead- |
| H3-runner | Haiku | Run compat --all, autopilot 3 seeds × 30 days, audit.mjs; collect raw output | agents/h3-runner.md | run- |

4. Verification: me + a Sonnet cross-verifier on Critical/High and all fake-functionality findings (esp. Haiku output).
5. Synthesis → `notes/final-report.md`.

## Progress log
- [x] Read CLAUDE.md, memory note, main.js, Game.js, GameLoop.js, TimeSystem.js, TownScene system list, lib.mjs harness.
- [x] Started `gate.mjs --quick` (background).
- [x] Started static server on :8090 for agents.
- [x] Agents launched (9: S1-S6 Sonnet, H1-H3 Haiku), all in background
- [x] Agent results verified (coordinator code checks for every High/Medium; SAV-01 re-run; V1 adversarial re-test 8/8 confirmed)
- [x] Synthesis → notes/final-report.md
- [x] Cleanup: removed tools/sim/out/ (gate/autopilot temp output; copies kept in audit/out/), stopped :8090 server

## Early observations (mine)
- GameLoop clamps frame delta to 0.25 s, fixed step 1/60; TimeSystem multiplies dt by speed (1/2/4) and advances minute-by-minute
  → game-minute logic is speed-invariant; but systems receiving `tick` may use `tick.dtSeconds` (real or game?) — S4 to check.
- `this.systems` list (TownScene ~353-399) excludes many systems that are constructed (crime, court, renown, tax, crown, purse,
  trust, desertion, granary, cellar, recipes, herds, diet, refinery, apprenticeship, lineage, heirloom, lifecycle, clubs? …) — they
  must be event-driven; H2/S-agents check each actually has listeners.
- Each system is wrapped in try/catch with `reportLoopError` (Safety.js): an exception in one system silently skips it that tick → risk of
  silently swallowed errors; S6/S4 to check reportLoopError behavior (logs once?).

## Verification status of subagent results
- **H1-inventory** (done): spot-verified by coordinator — JournalSystem.js:53/56 and data/resources.js:52/60 contain stale "ileride" (later) texts for flax/hops ✔;
  non-visual Math.random in systems limited to HeatingSystem.js:156 (shiver bubble) and EventSystem.js:295-296 (merchant bubble) — cosmetic ✔.
  Conclusion accepted: no stub/no-op in gameplay paths; 0 TODO/FIXME. H1-01..03 Low.

## Cross-cutting findings and contradictions
- **V1 verdicts:** ECO-01 ✔ Medium · ECO-05 ✔ (Medium→Low-Medium) · NPC-01 ✔ (Medium→Low-Medium; V1 said Low) · NPC-03 ✔ (Medium→Low-Medium; V1 said Low)
  · PERF-02 ✔ Medium latent · SOC-03 ✔ Low informational (`trust:changed` has 0 listeners, `trust.min` 0 readers) · PROG-01/NPC-05 ✔ Low · SAV-04 ✔ Low (documented).
- **Duplicates merged:** PROG-01 = NPC-05; PERF-03 into PERF-02; PERF-07 + H1-02 + H1-03; DC-01..06.
- **Contradiction resolved:** S6 says no event-name mismatch, H2 lists 1 dead listener (`ui:toggleSettings`) — both true: S6 counted test/tool emits; in game code it is dead.
- **Contradiction resolved:** S3 claimed 'trust:changed' feeds discontent/story; V1 grep shows 0 listeners → SOC-03 has no gameplay effect today.
- **Root-cause groups** (see report §10): API side-doors; invisible errors; data drifting from behaviour; food without stakes; hand-wired order in TownScene.
- **Prior-session memory lead** (inn meals, feast line) independently re-verified: ECO-01, ECO-04.

## Coordinator's own findings
### COORD-01 / Test gate summary silently truncates the autopilot result and the final verdict
- **Category:** Runtime (test infrastructure) · **Status:** Verified (gate run 2026-12-02) · **Severity:** Low
- **Location:** `tools/sim/gate.mjs` summary block (`const room = Math.max(0, 40 - lines.length - 1)` … `console.log(lines.slice(0, 40))`)
- **Description:** 38 stage tests + cycles + compat + autopilot = 41 job lines; plus the verdict line = 42 > 40-line cap. The last
  two lines (autopilot smoke and "KAPI YEŞİL/KIRMIZI") are cut. Failure lines (`KALDI ...`) get `room = 0`, so if a test failed, its name would
  not be printed either — only the exit code would reveal it. Every new stage test (35.8, …) hides one more line.
- **Evidence:** `audit/out/coord/gate-quick.txt` (40 lines, no autopilot line, no verdict line).
- **Observed vs expected:** expected one line per job + verdict; observed truncated output with exit code 0.
- **Reproduction:** `node tools/sim/gate.mjs --quick`.
- **Impact:** maintainability — the user and AI assistants read this summary to decide if a stage is green; a red autopilot would look green on screen.
- **Related:** test infrastructure · **Source:** coordinator · **Fix:** reserve the last line for the verdict and print failures before passing jobs (or collapse passing tests into one count line).
- **H2-deadcode** (done): verified `ui:toggleSettings` listener (SettingsPanel.js:141) has no emitter in src ✔ (DC-01 Low; only tests/audit emit it).
  Checked the two "telemetry-only" events flagged for review: `crisis:difficultyChanged` has no listener but the setting itself is REAL —
  `Crisis.js:31-37 difficultyOf(state).rate` reads `state.crisis.difficulty`; the event is just an unused hook. `renown:drift` likewise
  (RenownSystem.js:66 emits after changing state). No orphan systems: all 98 constructed fields are updated, listen, or are injected services.
  Accepted; all H2 items Low (maintainability).
- **S6-perf** (done): coordinator re-read code — PERF-02 confirmed: `EventBus.emit` (EventBus.js:21-27) calls handlers in a plain loop with
  no try/catch, so one throwing listener aborts the rest for that emit; and since `time:newDay` is emitted from inside
  `TimeSystem.advanceMinute` (called in TownScene's try block, ~711-716) the whole systems loop for that step is skipped ✔.
  PERF-01 confirmed in code: `Brain.planBerries` (Brain.js:924-948) runs `world.findPath` once per berry bush, per decision ✔
  (scales bushes × hungry residents). Profile numbers taken from agent (headless, relative). PERF-02 raised in synthesis as a
  root-cause amplifier together with PERF-03 (errors swallowed with one console line).
- **S3-social** (report received; agent may still finish extra influence scenarios): coordinator verified SOC-03 —
  `DilemmaSystem.js:427` writes `st.trust.value = clamp(...)` directly, bypassing `TrustSystem.adjust` (TrustSystem.js:91-97) so
  `trust.min` and `trust:changed` (feeds discontent/story listeners) are skipped ✔. SOC-01 verified: `MOOD_RULES.proudTraits`
  (moodlets.js:84) and `grieveVenues` (:123) have zero readers outside data ✔. Important NEGATIVE result accepted: the social layer
  is real, not cosmetic (runtime: forced bad moods → skill XP −73 %, resources −78 % over 4 days, soc-influence.mjs, seed 7).
  Caveat logged: growth test only at population 6.
- **S3-social final**: satisfaction-tier "no runtime effect" checked by coordinator — code applies it (Moodlets.js:188-189, multipliers from
  data/wants.js:46-51: crushed workMul 0.95 / quarrelMul 1.2; radiant workMul 1.05, xpMul 1.1). Effects are ±5 % so a 4-day single-seed
  comparison (noise 5-10 %) cannot show them; satis_0 being *bit-identical* to control suggests the forced value was overwritten or mood not
  recomputed before the next change → classified "Real, small; runtime magnitude unverified" (coverage gap), not fake.
  Two console errors in chem_neg/chem_pos runs attributed by agent to its own forced writes — unverified, listed in coverage-gaps.
- **S1-economy** (done): coordinator verified ECO-01 in code — `BehaviorSystem.enterIndoor` (BehaviorSystem.js:526-532) for `innMeal`
  only does `building.meals -= 1`; `meal:eaten` is emitted only in the `meal`/`homeDinner` branch (:539-549). Brain prefers the inn
  (Brain.js:683,700 INN_MEAL_PREFERENCE) ✔. This confirms the lead from the user's memory note (stage 35.7 review); agent refined it:
  "0 groups" shows only on days with no home meal; impact grows when 35.8 makes dietGroups a tier condition (planned) → raised to
  High *for the upcoming 35.8* in synthesis. ECO-05 import/export arbitrage accepted on runtime evidence (`audit/eco-import-arbitrage.mjs`,
  +135 g/visit; bounded). No fake economy mechanics (eco-mechanics.mjs probes). Not covered: FieldSystem maths, Vintage, Luxury, TownStatus tiers → coverage-gaps.
- **S5-progression** (done): coordinator verified PROG-01 — `townHappiness` returns 0 when `people.length === 0` (TownStatus.js:35-36),
  so an empty town fails the immigration happiness gate forever ✔. PROG-04 verified — `guestBook.wisdom` is written
  (GuestSystem.js:416,425) and read ONLY by GuestPanel.js:45 (display) ✔ → the only "genuinely cosmetic counter" found in
  progression. Big negative result accepted with runtime A/B: research/doctrine/valley/civic change quarry output (104 → 83..208),
  architecture research cuts storm damage 1.93 → 0.64 buildings, well cuts fire chance 5× (audit/prog-effects.mjs).
- **S2-npc** (done): coordinator verified NPC-01 in code — demolish refund adds the upgrade cost whenever
  `building.upgraded || building.project` (ConstructionSystem.js:515 preview and :632 actual), so ANY project (e.g. a storm "mend"
  repair) triggers an upgrade refund that was never paid ✔ (agent measured +10 wood/+10 stone net; repeatable per damaged building →
  small resource exploit). NPC-03: `isFinished` ends sleep when hunger < 10 (BehaviorSystem.js:921); with no reachable food Brain falls
  back to planSleep → restart every tick (agent runtime: 5492 sleep plans/24 h vs 8) ✔ code half verified, runtime from agent.
  Duplicate merge: NPC-05 (zero population dead end) = PROG-01 (townHappiness 0 with no residents) → one finding in report.
  NPC-07 (monitor.mjs lifespan 80-90 vs real 67-75) explains the "ömrü atanmamış 30" line in my gate autopilot log ✔ (tooling false alarm).
- **S4-save** (done): coordinator RE-RAN `audit/save-badterrain.mjs` → `{"thrown":"Harita karosu geçersiz","systemsNull":true,"stillBadInMain":true,"brokenKeys":[]}` ✔.
  Code path confirmed: main.js `resumeSavedGame` try/catch covers only `state.restore` (main.js ~40-52); `game.start('town')` (main.js ~63)
  → `TownScene.enter` → `applyTerrain` (TownScene.js:184) throws on any out-of-bounds cell (TerrainSnapshot.js:59), unguarded, no quarantine.
  Severity kept High because of the project's #1 risk (save loss), but trigger is HYPOTHETICAL today (injected cell); realistic
  trigger = a future map/parcel geometry change. Not Critical: no current save is known to hit it. SAV-02/03 accepted (Medium).
  SAV-06 (1x/2x/4x differ ~5 %) left as Strong suspicion (RNG consumption per step count differs; determinism not required by CLAUDE.md).
- **H3-runner** (done): raw logs spot-checked (`audit/out/run/`). Accepted: long-run tooling all green. H3-01 food dips consistent with
  ECO-02 (eaten counter under-count) / ECO-03 (inn meal cheap) only partially — dips are early-game before inns; kept Low.
