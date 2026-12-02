# LMGame (Pikselköy) — End-to-end code, runtime and gameplay audit

Audit date 2026-12-02 · branch `claude/busy-einstein-1mcat2` · HEAD a469b88 (after stage 35.7) · read-only (no file in `src/`,
`tools/`, `docs/` changed). Coordinator + 9 subagents + 1 adversarial verifier. Raw notebooks in `notes/agents/`, scripts in `audit/`.

---------------------------------------------------------------------------------------------------------------------------------

# PART 1 — AUDIT REPORT

## 1. Executive summary

**Overall health: good — much better than the "vibe-coded" prior suggests.** The game boots, renders and plays in a real browser
loop with zero console errors; the project's own test gate is green (38 stage tests + compat sample, 3 m 47 s), the full legacy-save
suite passes 2042/2042, and three 30-day autopilot towns (seeds 42/7/101) reach tier 4 with population 42-45, no stuck residents,
no broken references and no page errors.

**Fake functionality is close to absent.** Every one of the ~140 systems was checked by "who reads this value and does the reader
change a game rule?". Production, upgrades, seasons, feed, recipes, spoilage, research, doctrines, valley traits, decrees, royal
effects, decor, moods, loyalty, trust, wishes, chemistry, crime and court were all shown to change real numbers — most with a
same-seed A/B runtime test (e.g. forced bad moods → resource output −78 %; research/doctrine → quarry output 83…208 vs 104;
architecture research → storm damage 1.93 → 0.64 buildings). No stub, no-op, `return true` or log-only function sits in a gameplay
path; no `TODO/FIXME`; `Math.random()` never decides gameplay (35 calls, all visual/audio/UI). The only purely cosmetic counter
found is "Kasaba Bilgeliği" (PROG-04), plus a handful of data constants that nothing reads (SOC-01) and one dead UI listener (DC-01).

**The real risks are integration seams, error containment and save robustness**, not hollow features:

| # | Risk | ID | Sev. | Status |
|---|---|---|---|---|
| 1 | A save that parses but fails while the scene is rebuilt (e.g. a terrain cell outside a future map) bricks boot with no quarantine; via "Yükle" the live game is already destroyed | SAV-01 | High | Verified (reproduced by coordinator) |
| 2 | One throwing event listener silently stops every later listener of that event and skips the whole simulation step; errors are logged once to the console and never shown | PERF-02 + PERF-03 | Medium (latent) | Verified (V1 ✔) |
| 3 | Inn meals bypass the diet system (`meal:eaten` never emitted) and the food-eaten counter; becomes a progression blocker as soon as 35.8 makes "Sofra" groups a tier condition (planned) | ECO-01, ECO-02 | Medium → High for 35.8 | Verified (V1 ✔) |
| 4 | Autosave/session save failures are silent; only one copy per slot, no "previous good" save | SAV-02, SAV-03 | Medium | Verified |
| 5 | Demolishing a building under a storm-repair project refunds an upgrade that was never paid (after each damage event) | NPC-01 | Low-Medium | Verified (V1 ✔) |
| 6 | Import → export arbitrage at the trade post/harbour: +135 gold per visit for no work (≈ doubles gold income) | ECO-05 | Low-Medium | Verified (V1 ✔) |
| 7 | Starving resident at bedtime restarts the sleep task every tick (5 492 sleep plans/day vs 8) → event/moodlet/RNG spam during famine | NPC-03 | Low-Medium | Verified (V1 ✔) |
| 8 | Frame hitches in big towns: hungry decisions run A* to every berry bush/meal place (worst step 125 ms at 120 residents) | PERF-01 | Medium | Verified |
| 9 | Inn food is 3× cheaper than a home meal and preferred 2× → food stops being a pressure; starvation has no consequence | ECO-03, NPC-04 | Low-Medium (design) | Verified |
| 10 | Test gate prints at most 40 lines: autopilot result and the final verdict are already cut off | COORD-01 | Low | Verified |

## 2. System map

Full map with update order, layers and data flow: `notes/system-map.md`. Stack: plain ES modules + Canvas 2D + DOM overlay, no build,
no dependencies; localStorage saves; Playwright test tooling. Fixed-step loop (60 Hz) → `TimeSystem` (game minutes, speed 1/2/4) →
46 systems updated per tick in a hand-ordered list (`TownScene.js:353-399`); ~50 more are event-driven or injected services.

| System group | Main files | Responsibility | Depends on | Status |
|---|---|---|---|---|
| Core loop / time | core/GameLoop, TimeSystem, Safety, EventBus | fixed step, game clock, error guards | — | Complete (error containment Partial: PERF-02/03) |
| World / map / pathfinding | world/*, utils/pathfinding | seeded map, parcels, A*, reachability | — | Complete |
| Construction / clearing / demolish | ConstructionSystem, Clearing*, ToolController | sites, costs, refunds, projects | Economy, Jobs | Complete (refund bugs NPC-01/02/09) |
| NPC AI / needs / movement | Brain, BehaviorSystem, Needs, Movement, Jobs | decisions, tasks, production step | World, Economy | Complete (NPC-03, PERF-01) |
| Population / lifecycle / health | Population, Lifecycle, LifeStage, Health, Family, Desertion | births, aging, death, illness, exodus | Needs, Trust | Complete (0-pop dead end NPC-05/PROG-01) |
| Economy / storage | EconomySystem, Money, Goods, TownStatus | stock, caps, spend, spoilage, prices | — | Complete (ECO-02/07/08) |
| Food chains 35.x | Herds, Fields, Recipes, Cellar, Vintage, Refinery, Granary | eggs, milk, cheese, crops, wine, meat | Economy, Behavior | Complete; late chains not runtime-proven |
| Diet "Sofra" (35.1) | Diet, DietSystem | food-group variety | `meal:eaten` | **Partial** (inn meals invisible, ECO-01) |
| Trade | HarborSystem, TradePost*, GuestSystem barter | export, contracts, imports | Economy | Complete (balance ECO-05/06) |
| Taxes / crown / purses | Tax, Crown, Purse | gold in/out, decrees, personal coins | Economy, Trust | Complete |
| Social / emotional | Moodlets, Wants, Evolution, Bonds, Loyalty, Chemistry, Relationships, Social, Conflict, Temperament, Rites, Memory | moods → work/xp/move multipliers, relations | Behavior | Complete (Real, runtime A/B) |
| Civic / justice | Trust, Petitions, Discontent, Crime, Court, Justice, Renown | trust, strikes, crime, sentences, reputation | Social, Economy | Complete (SOC-03 bypass) |
| Education / clubs / lineage | University, Apprenticeship, Clubs, Lineage, Heirloom, Grandmaster, Venerable | skills, titles, families | Social | Complete (effect sizes partly unmeasured) |
| Events / crisis / dilemmas | EventSystem, Crisis, Dilemma, Expedition, Weather | fires, raids, storms, choices | Economy, Trust | Complete |
| Progression | TownLevel, Milestone, Research, Doctrine, Valley, GoldenAge, RoyalEffects, Civic | tiers, research, decrees | Many | Complete (PROG-02 stale unlock text, PROG-05 trap) |
| Festivals / guests | SeasonFestival, Fair, Feast, Guest | gatherings, visitors | Economy, Social | Complete ("Kasaba Bilgeliği" Visual-only, PROG-04) |
| Decor / landscape / heating / nature | TownDecor, Landscape, Heating, Forest, Nature | aesthetics, warmth, regrowth | Economy | Complete |
| Narrative / journal / stats | Journal, StoryDirector, Guide, LifeStory, Stats | text, cards, history | events | Visual only (by design) |
| Save / load | GameState, SaveManager, SaveSystem, main.js | persist, migrate, quarantine | all | Partial (SAV-01/02/03) |
| UI | ui/* (Hud, panels, modals, cards) | display + commands | state, events | Complete (sampled ~25 values/controls; DC-01 dead listener) |
| Rendering / art / audio | rendering/*, art/*, AudioSystem, SoundEngine | visuals, procedural sprites, synth audio | state | Complete (perf only headless-measured; audio untested) |
| Test tooling | tools/sim/* | gate, compat, autopilot, monitor | — | Complete (COORD-01, NPC-07 stale check) |

## 3. Method and coverage

**Method.** Discovery by the coordinator (entry points, loop, update list) → 6 Sonnet subagents with disjoint scopes (economy, NPC,
social, save/UI/time, progression/events, performance) and 3 Haiku subagents (inventory/stub scan, dead code/event cross-reference,
long test runs) sharing one brief (`notes/agents/_brief.md`) and an isolated server (:8090) → coordinator re-verification of every
High/Medium finding in code (and re-running SAV-01) → an adversarial Sonnet verifier (V1) re-tested the 8 most important findings with
independent scripts → synthesis. The harness (`tools/sim/lib.mjs`) replaces `Math.random` with a seeded generator, so same-seed A/B
runs are comparable.

**Commands and results** (raw output: `notes/runtime-log.md`, `audit/out/`)

| Command | Result |
|---|---|
| `node tools/sim/gate.mjs --quick` | exit 0, 3 m 47 s; 38/38 stage tests, cycles, compat --sample 654/654 (autopilot line + verdict cut off: COORD-01) |
| `node tools/sim/compat.mjs --all` | 2042/2042, 4 m 19 s |
| `node tools/sim/autopilot.mjs {42,7,101} 30` | all pass; tier 4, pop 42-45, welfare 88-92, stuck 0, broken refs 0, no page errors |
| `node tools/sim/audit.mjs` | 169/169 |
| `node tools/sim/cycles.mjs` | 0 unpermitted import cycles |
| `node audit/coord-play.mjs` (real loop, keyboard) | renders, pause/speed correct (5 s at 4x = 84 game min, expected 80), 0 console errors |
| ~45 targeted audit scripts (`audit/*.mjs`) | see Part 3 |

**Not tested / not verifiable** (full list `notes/coverage-gaps.md`): real-GPU/mobile FPS (only headless software Chromium, 13 FPS
there is not representative); audio output; non-Chromium browsers and their localStorage quotas; runs > 30 game days; towns > 120
residents; social-array growth at large population (measured at pop 6); late food chains (wine, cloth, fruit, vegetables) never
started inside 26 scripted days; StoryDirector/Guide content; 4 of 13 dilemma cards not option-tested in isolation; harbour boat,
active raid/fire, wedding, rites and Great Feast not exercised across a reload; satisfaction-tier effect (±5 %) below the noise floor.

## 4. Fake functionality report

**Result: no "genuinely fake" gameplay mechanic was found.** Classification of everything that came close:

| ID | Item | Location | Evidence | Class |
|---|---|---|---|---|
| PROG-04 | "Kasaba Bilgeliği" points accumulate and are displayed, nothing reads them | GuestSystem.js:416,425 → only GuestPanel.js:45 | grep, coordinator-verified | Intentional simplification (vanity counter); genuinely cosmetic |
| SOC-01 | Data constants with no reader: `MOOD_RULES.proudTraits`, `grieveVenues`, `COURT.serviceFun`, `MOTIVES`, `BAND_HINTS`, lineage `NEW_HOME`, `social.reconcilePerDay` (hardcoded 1 at SocialSystem.js:220) | data/moodlets.js:84,123 … | grep, coordinator-verified 2/7 | Technical debt — editing the number does nothing |
| ECO-06 | Export prices shown for wine/cheese/cloth/sherbet/pastırma, but the harbour only ships stock > 100-250, which these goods never reach | data/trade.js thresholds, HarborSystem.js:73-91 | code + 25-day curves | Technical debt (data without a path) |
| PROG-02 | Tier-up modal lists 2 of 11 (tier 2), 3 of 13 (tier 3), 0 (tier 4) unlocked buildings | data/town.js:142,153 vs buildings.js `requiresTier` | script | Technical debt (stale text; gate itself correct) |
| PROG-03 | Comment says architecture research protects against wolves; code applies it to storms only | data/research.js:8 vs DilemmaSystem.js:470-497 | code | Stale comment (in-game text is correct) |
| DC-01 | `ui:toggleSettings` listener never emitted by game code | SettingsPanel.js:141 | grep | Dead code (button calls setOpen directly) |
| H1-01 | Flax/hops texts say "will be used later" although loom/brewery exist | JournalSystem.js:53,56; data/resources.js:52,60; data/crops.js:35,44 | coordinator-verified | Stale text |
| — | Journal, LifeStory, StatsSystem, StoryDirector | — | readers only UI | Visual only **by design** (not a defect) |
| — | Satisfaction tiers (±5 % work/xp) | Moodlets.js:188-189 | code path real; runtime below noise | Real but small (unproven magnitude) |

Systems explicitly **proven real** with runtime A/B (selection): moods (xp +25 %/−79 %, resources −78 %), loyalty (−22 % xp, trust −51),
trust 0 (−62 % xp, 3 residents leave), chemistry (quarrels ±), research `gears` (+19 % stone), doctrines (83/208 vs 104), valley
`ancientWeald` (148), civic `craftGuild` (121), architecture (storm damage ÷3), well (fire chance ÷5), crisis difficulty
(huzurlu = 0 fires/3000 rolls), seasons (garden 1.0/1.0/1.35/0.0), upgrades (hut 1.0 → 1.4, 2 workers), feed guard, auto recipe,
spoilage, storage caps, every court sentence button. Building-panel production numbers use the same `building.factors` object as
the simulation.

## 5. Logic bugs and edge cases

**High** — SAV-01 (see §7).
**Medium / Low-Medium** (V1 lowered NPC-01 and NPC-03 to Low; coordinator rates them Low-Medium)
- NPC-01 (Low-Medium) Demolish refunds a never-paid upgrade when any project (storm "mend") is active — `ConstructionSystem.js:515` (preview) and `:632`; net +10 wood/+10 stone per damaged building. Repro `audit/npc-construction-edge.mjs` (T6).
- NPC-03 (Low-Medium) Starving sleeper task churn — `BehaviorSystem.js:921` wakes on hunger < 10 even when no food is reachable; Brain falls back to sleep → restart every tick. Repro `audit/npc-decide-churn.mjs starve`.
- ECO-01 / ECO-02 Inn meals: no `meal:eaten` (`BehaviorSystem.js:526-532` vs `:539-549`) and `economy.eaten` skipped in the `preferRaw` branch (`EconomySystem.js:193-197`) → "Sofra" variety and "≈ N gün yeter" are wrong in inn towns (innMeal 38 vs meal:eaten 16; counter 48 vs 62 food cooked). Repro `audit/eco-inn-diet.mjs`.
- PERF-02 EventBus: one throwing listener aborts later listeners and the step (`EventBus.js:21-27`, `TownScene.js:711-719`). Repro `audit/perf-errors.mjs` part 3.

**Low**
- NPC-02 `cancelProject` recomputes the spec live; upgrade then damaged → refund 4w/2s instead of 20w/20s (`ConstructionSystem.js:~741`).
- NPC-09 Refunds silently truncated at storage cap (`EconomySystem.refund → add`).
- ECO-08 Production overflow at cap is lost; feed already spent is lost too (`BehaviorSystem.js:757-762`, `HerdSystem.js:39-41`).
- ECO-07 Guest barter writes `resources[r] -=` directly, bypassing `EconomySystem.spend` (`GuestSystem.js:342`).
- SOC-03 Dilemma trust effect writes `state.trust.value` directly, bypassing `TrustSystem.adjust` (no `trust.min`, no `trust:changed`) (`DilemmaSystem.js:427`).
- NPC-05 / PROG-01 (merged) Empty town is a permanent dead end: `townHappiness` = 0 with no residents (`TownStatus.js:35-36`) blocks immigration forever; reachable only via elder deaths (no floor). Repro `audit/prog-edge.mjs`, `audit/npc-zeropop.mjs`.
- NPC-06 9-hour seasonal festival is non-interruptible (hunger 0, energy 3 inside).
- PROG-06 Winter Trial milestone only compares head-count (`MilestoneSystem.js:178`).
- SAV-06 Same 2 game days at 1x/2x/4x differ by a few % (wood 610/590/586) — Strong suspicion; RNG consumption per step count differs; determinism is explicitly not required (CLAUDE.md).
- SOC-02 `heirloom.archive` uncapped within a session (trimmed to 12 on load) — Strong suspicion, negligible volume.

Edge cases verified **OK**: 0 resources, negative stock/NaN never occurs, place/cancel/demolish at 0/50/100 % progress, occupied-home
demolish blocked, workplace demolished mid-work frees worker, build over a character, commands while paused applied, pause leaves state
byte-identical, parcel/research/decree with no money refused without spending, feast with 0 food, expedition member killed mid-trip,
45 dilemma option applications, 40 rapid save/load cycles, corrupt/truncated/future-version saves quarantined, divide-by-zero with
0 residents guarded, loyalty/trust clamped, stale character ids purged on death/exile/departure.

## 6. Missing, unfinished and disconnected systems

- No orphan systems: all 98 constructed scene fields are updated, listen to events, or are injected services (H2).
- Diet/"Sofra" (35.1) is only partly connected (ECO-01/02); its planned use as a tier condition (35.8) is not wired yet (`grep dietGroups src/data` empty) — that is expected per the roadmap, but must be fixed before it is wired.
- Luxury exports have a price but no realistic outlet (ECO-06).
- Starvation has no consequence beyond moods/illness/crime motivation (NPC-04) — intentional for the calm tone, but it disconnects food from stakes.
- Dead code (all Low): 1 dead listener (DC-01), 2 unused private functions (`Fireflies.js:102 pickSpread`, `GuideCard.js:10 richText`), 10 never-imported exports (e.g. `Safety.resetLoopErrors`, `SocialSystem.quirkInfo`, 6 sprite exports), 13 unused imports, 14 unreferenced data exports, 42 telemetry-only events (no listener; mostly intentional hooks; `crisis:difficultyChanged`/`renown:drift` checked — the settings themselves are real). Near-duplicate event names `club:works` vs `club:work` (both real).
- 0 TODO/FIXME/HACK markers; 11 empty function bodies, all legitimate base hooks or `destroy()` with nothing to clean.

## 7. Save/load and UI-state consistency

| ID | Finding | Sev. | Status |
|---|---|---|---|
| SAV-01 | `main.js` guards only `state.restore`; `TownScene.enter` → `applyTerrain` (TerrainSnapshot.js:59) throws on an out-of-bounds cell → boot never starts, slot not quarantined (every F5 repeats); via "Yükle"/import the live game is already replaced and the scene is dead (`systems = null`). Trigger today requires a bad cell; realistic future trigger = map/parcel geometry change vs old saves. | High | Verified, reproduced by coordinator (`audit/save-badterrain.mjs`) |
| SAV-02 | Autosave and session writes ignore `setItem` failure (quota/private mode): no toast; only manual save warns. Old content preserved. | Medium | Verified (`audit/save-storage.mjs`) |
| SAV-03 | One copy per slot, overwritten in place; no rolling previous-good save against parseable-but-damaged snapshots. | Medium | Verified (code) |
| SAV-04 | Transient state not saved (603 live fields differ after reload): tasks/paths, cooldowns, today's `eaten` counter, story-card queue, strike tracking, RNG streams; `CrisisSystem.graceUntil` gives 24 h without natural fire/raid after **every** load (reload can dodge raids). | Low (Medium for save-scumming) | Verified (`audit/save-roundtrip.mjs`, `live-diffs.json`) |
| SAV-05 | 06:00 autosave runs at listener 35 of 43 in `time:hour`; later listeners' changes miss the save. | Low | Verified (`audit/save-autosave-order.mjs`) |

OK: save→load→save is idempotent (0 JSON diffs); compat 2042/2042; mid-construction/expedition/court/paused/open-dilemma saves
survive; save size 243 KB at day 28 (pop 19), 610 KB at 120 residents → quota margin fine. UI: ~25 HUD/settings values and controls
trace to state; every `ui:*` event emitted by UI has a listener; building-panel production numbers = simulation factors; one UI text
inconsistency (ECO-04: feast line on every food good) and stale unlock list (PROG-02).

## 8. Architecture, performance and code quality

- **PERF-01 (Medium)** A* per berry bush / meal place per hungry decision (`Brain.js:668-704, 924-948`): at 120 residents step p50 1.6 ms, p95 23 ms, p99 48 ms, max 125 ms; BehaviorSystem 146/166/554 ms per game hour at 20/60/120 residents. Fine at ≤ 60 residents.
- **PERF-02/03 (Medium / Low-Medium)** Error containment: listener exceptions not isolated; `Safety.js` dedupes to one console line per distinct error, `loopErrorStats` read by nothing (forced NeedsSystem error: 16 200 failures, 1 console line, no UI sign).
- **PERF-04 (Low)** O(n²) walker-pair scans (Social, Conflict, applyChildJoy) — not a bottleneck at 120.
- **PERF-05 (Low)** `World.refreshStaticData` (~4 ms) on every chopped tree/mined rock.
- **PERF-06 (Low)** Headless render 14-25 ms/frame (night-light overlay 10.9, ground 9.8); UI 0.4-1.1 ms, no per-frame DOM rebuild.
- **PERF-07 (Low)** God objects: `TownScene` 1 338 lines wiring ~96 systems with a semantic hand-ordered update list; `Brain` 1 591; `BehaviorSystem` 1 121; `clamp` defined in 10 files.
- **H1-02/H1-03 (Low)** Project rule "numbers and texts in `src/data/`" is not followed everywhere: 951 numeric literals in systems/ai (AudioSystem 294, Brain 60), 837 Turkish UI-string lines in systems (JournalSystem 164).
- OK: no listener leaks (813 listeners constant over 10 reloads + 10 resets), capped journal/history, no event-name typos, 0 unpermitted import cycles, A* reuses buffers.

## 9. Gameplay balance

Tables of costs, production, prices and payback: `audit/out/eco/tables.md` (S1); daily curves `audit/out/eco/curves-seed42.csv`, `curves-seed7.csv`; autopilot day tables `notes/agents/h3-runner.md`.

**Progression (autopilot 30 days, 3 seeds)**

| Seeds | Tier reached | Pop day 30 | Welfare | Deaths | Lowest food observed |
|---|---|---|---|---|---|
| 42, 7, 101 (ranges across the three; per-seed day tables in `notes/agents/h3-runner.md`) | 4 in all | 42-45 | 88-92 | 0-2, old age only | seed 42 G3: 10 food / 8 people; seed 101 G17: 7 food / 33 residents (recovered G20) |

Rich scripted town: tiers 2/3/4 on days 3/8/11 (`audit/prog-reach.mjs`). Without any building upgrade a town stays tier 1
(pop 25, 63 buildings, welfare 90+) — the `upgraded` requirement needs a deliberate player action (design, worth signposting).

**Economy curves (S1, 25 days, 2 seeds):** no collapse, no starvation; food solved by ~day 10 and saturates at caps; population
limited by housing, not food; gold +30-45/day (775 / 678 on day 26) — no hyperinflation.

**Exploits / dominant strategies / dead ends**
- ECO-05 (Low-Medium after V1; S1 said Medium) import→export arbitrage: wood 15 g → 30 g, stone 15 → 25, iron 20 → 40; +135 g per visit; merchant swaps also below export value. Bounded by stock per visit.
- NPC-01 (Low-Medium) mend-demolish refund gain, only after a storm/fire/raid damage event.
- ECO-03 (Low-Medium) inn meal: 1 food vs 3 for a home meal, more hunger restored, preferred 2× → garden + mill + inn dominate food (ECO-09, Strong suspicion); livestock/fields give little hard payoff yet.
- NPC-04 (Low, design) 10 days at 0 food: 0 deaths, 0 departures.
- SAV-04 reload grants 24 h of crisis immunity.
- PROG-05 (Low) first doctrine pick is permanent and locks 3 research items + 2 decrees; `gears`/`herbalism` texts don't warn.
- NPC behaviour: no pathfinding dead ends or stuck agents in 10-30 day runs (monitor: stuck 0); animals are ambient (no needs, never die); only NPC-03 churn and NPC-06 festival lock.

## 10. Root-cause groups and systemic risks

1. **Side doors around a system's own API** — ECO-01/02 (inn path skips `meal:eaten` and the `eaten` counter), ECO-07 (guest barter skips `economy.spend`), SOC-03 (dilemma skips `trust.adjust`), NPC-01/02 (refund logic tests `building.project` instead of the paid kind). Each new stage adds a consumer of an event/counter without auditing every producer path. *Remedy:* one entry point per state change (`economy.consumeFood`, `trust.adjust`) and stage tests that assert event/counter parity (e.g. meals started = `meal:eaten`).
2. **Errors are survivable but invisible** — PERF-02 (no listener isolation), PERF-03 (one console line, no UI), SAV-01 (enter-time throw), SAV-02 (silent write failure), COORD-01 (gate output truncated). The design goal "the game never stops" was achieved by swallowing, so a broken feature on a friend's machine looks like a working game. These amplify each other: a listener bug during load → partially built scene → saved over the only copy (SAV-03).
3. **Data that drifts from behaviour** — PROG-02 unlock list, PROG-03 comment, SOC-01 unread constants, H1-01 stale texts, ECO-04 feast line, ECO-06 export prices, NPC-07 monitor lifespan range. Hand-maintained lists next to the real source of truth; derive them instead.
4. **Food has no stakes** — ECO-03 (cheap inn), NPC-04 (no starvation consequence), ECO-09, early autopilot dips that never hurt. Balance knobs for 35.8 should be decided together, not one by one.
5. **Hand-wired order in one god object** — PERF-07 + SAV-05 + PERF-02: system update order and listener registration order are semantic but implicit in `TownScene` construction order.

## 11. Prioritised roadmap

| Phase | Item | IDs | Impact | Effort |
|---|---|---|---|---|
| **Urgent fixes** | Guard scene build after load: validate terrain cells in `validateSave`, make `applyTerrain` skip out-of-range cells, wrap `game.start`/`reloadScene` so a failure restores the previous state and quarantines the slot | SAV-01 | High (save safety) | S-M |
| | Per-listener try/catch in `EventBus.emit` (report via `reportLoopError`, continue) | PERF-02 | High (containment) | S |
| | Emit `meal:eaten` (with real groups) and count `eaten` for inn meals — **before** 35.8 wires `dietGroups` into tiers | ECO-01, ECO-02 | High for 35.8 | S-M |
| | Refund only `project.kind === 'upgrade'`; store paid cost in `building.project` | NPC-01, NPC-02 | Low-Med | S |
| | Toast once when autosave/session write fails; keep a rolling `lmgame.save.prev` | SAV-02, SAV-03 | Medium | S |
| | Gate summary: verdict line always last, failures before passes | COORD-01 | Medium (process) | S |
| **System completion** | Hunger wake only if food is reachable | NPC-03 | Medium | S |
| | Empty-town rescue (population 0 counts as happy enough, or refugees when pop < 2) | PROG-01/NPC-05 | Low | S |
| | Per-good export threshold or panel note for luxuries | ECO-06 | Low-Med | S |
| | Derive tier `unlocks` from `requiresTier`; fix feast line on goods; stale texts/comments; remove or wire unread constants | PROG-02, ECO-04, H1-01, PROG-03, SOC-01, PROG-04 | Low | S |
| | Use `economy.spend` / `trust.adjust` in guest barter and dilemmas | ECO-07, SOC-03 | Low | S |
| **Balancing** | Import prices ≥ export value | ECO-05 | Low-Med | S |
| | Decide food pressure as a package: inn `foodPerMeal`, starvation consequence, livestock payoff | ECO-03, NPC-04, ECO-09 | Medium (design) | M |
| | Signpost permanent doctrine choice and the "upgrade a building" tier requirement | PROG-05 | Low | S |
| | Reload crisis grace: save `graceUntil` or only grant it on first load | SAV-04 | Low | S |
| **Refactoring** | Nearest-first candidate filter + 1-3 A* per hungry decision; stagger decisions | PERF-01 | Medium (big towns) | M |
| | System registry with explicit ordering; shared `clamp`; move magic numbers/texts to `src/data/` gradually | PERF-07, H1-02, H1-03 | Low | M-L |
| | Local reachability update instead of full refresh per tree | PERF-05 | Low | M |
| **Test improvements** | Gate asserts `loopErrorStats.total === 0` after autopilot; fix monitor lifespan range (67-75) | PERF-03, NPC-07 | Medium | S |
| | Stage test: meals started == `meal:eaten`; refund parity; bad-terrain save quarantined; quota-failure toast | ECO-01, NPC-01, SAV-01, SAV-02 | Medium | S |
| | Import/export parity check in `tools/sim/audit.mjs` | ECO-05 | Low | S |

## 12. Open questions, assumptions and unverified suspicions

- **Design intent needed from the owner:** Is the cheap/preferred inn meal intentional (ECO-03)? Should starvation ever have a hard consequence (NPC-04)? Is the permanent doctrine pick intended without warning (PROG-05)? Are the flat chance rolls in Brain (`:980, :1353, :1368, :1439` — gazebo invite, inn/fountain order, tree/river, dating) acceptable under the "no added luck" rule (NPC-08)?
- **Unverified / strong suspicion:** SAV-06 speed-dependent results (cause not isolated; may be RNG-order noise); ECO-09 food-chain dominance; SOC-02 heirloom archive growth; satisfaction-tier effect size; PERF-04 relevance beyond 300 residents; H3-01 early food dips (metric definition not checked).
- **Assumptions:** headless timings are relative only; the SAV-01 realistic trigger is a future geometry change — no existing player save is known to contain an out-of-bounds cell (2042 compat fixtures pass).
- **Prior-session lead** (user's memory note from the 35.7 review: inn meals and the Goods feast line) was re-verified from scratch: both confirmed (ECO-01, ECO-04).
- **Cross-verification by V1** (independent scripts `audit/verify-v1*.mjs`): all 8 re-tested findings CONFIRMED (ECO-01, ECO-05, NPC-01, NPC-03, PERF-02, SOC-03, PROG-01/NPC-05, SAV-04). Severity changes accepted: ECO-05 Medium → Low-Medium, NPC-01 and NPC-03 Medium → Low-Medium (V1 proposed Low; kept one notch higher because both produce wrong numbers the player sees), SOC-03 informational (no listener/reader today). No false positive was found among High/Medium findings.

---------------------------------------------------------------------------------------------------------------------------------

# PART 2 — DETAILED FINDING RECORDS

Fields: Category · Status · Severity · Location · Description (+ class) · Evidence · Observed vs expected · Reproduction · Impact ·
Related · Source · Fix. Scripts run with `LMGAME_URL=http://localhost:8090 node audit/<script>` (any static server of the repo works).
Ordered by severity. "Coord ✔" = re-verified by the coordinator; "V1" = adversarial verifier verdict.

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

## Medium (NPC-01, NPC-03 and ECO-05 below were lowered to Low-Medium after V1 cross-verification; kept here next to their peers)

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


# PART 3 — RAW NOTEBOOKS AND SCRIPTS

All notebooks are left on disk unedited by the coordinator (except the coordinator's own).

| Notebook | Owner (model) | Scope covered | Main conclusions |
|---|---|---|---|
| `notes/coordinator.md` | Coordinator | plan, task split, progress, verification log, own finding COORD-01 | gate green but summary truncated; every High/Medium finding re-checked in code; SAV-01 reproduced; V1 confirmed 8/8 |
| `notes/system-map.md` | Coordinator | stack, entry points, loop, update order, layers, system groups, data flow | ~96 systems, 46 updated per tick, rest event/service driven; no orphan systems |
| `notes/runtime-log.md` | Coordinator (+H3 summary) | commands and raw outputs: gate, smoke play, long runs | all suites green; real loop plays with 0 console errors |
| `notes/coverage-gaps.md` | Coordinator | untested areas from all agents | GPU FPS, audio, other browsers, > 30 days, > 120 residents, late food chains, some dilemma cards |
| `notes/agents/_brief.md` | Coordinator | shared rules, harness, evidence standard, template | — |
| `notes/agents/s1-economy.md` | S1-economy (Sonnet) | economy, production chains 35.x, trade/harbour/tax/crown/purse, balance tables, 25-day curves | no fake economy mechanic; ECO-01..09 (inn diet bypass, eaten counter, arbitrage, export gap) |
| `notes/agents/s2-npc.md` | S2-npc (Sonnet) | Brain, behaviour, needs, movement, jobs, construction, population, lifecycle, pathfinding | no stuck NPCs; NPC-01..09 (mend refund, sleep churn, starvation without stakes, zero-pop) |
| `notes/agents/s3-social.md` | S3-social (Sonnet) | moods, wants, loyalty, trust, chemistry, crime/court, clubs, university, lineage… | whole social layer is real (runtime A/B); SOC-01..04 all Low |
| `notes/agents/s4-save.md` | S4-save (Sonnet) | save/load completeness, round-trip, quota, speed/pause, UI-state | round-trip idempotent; SAV-01 High, SAV-02/03 Medium, SAV-04..06 Low |
| `notes/agents/s5-progression.md` | S5-progression (Sonnet) | time, weather, events, crisis, dilemmas, research, tiers, doctrines, festivals, decor | every declared effect has a rule reader (table); PROG-01..06 all Low |
| `notes/agents/s6-perf.md` | S6-perf (Sonnet) | per-system profiling 20/60/120 residents, leaks, error handling, render, architecture | PERF-01 hitches at 120, PERF-02 listener isolation, no leaks |
| `notes/agents/h1-inventory.md` | H1-inventory (Haiku) | file inventory, TODO/stub/no-op scan, Math.random, magic numbers, UI strings | 0 TODO, 0 gameplay stubs, Math.random cosmetic only; H1-01..03 Low (coordinator spot-verified) |
| `notes/agents/h2-deadcode.md` | H2-deadcode (Haiku) | event emit/listen cross-ref, unused exports/imports, orphan systems, data/assets | 1 dead listener, 13 unused imports, 10 unused exports, no orphan systems (coordinator spot-verified) |
| `notes/agents/h3-runner.md` | H3-runner (Haiku) | compat --all, autopilot 3 × 30 days, audit.mjs, cycles | all pass; per-day tables; H3-01 early food dips (Suspicion) |
| `notes/agents/v1-verifier.md` | V1-verifier (Sonnet) | adversarial re-test of 8 key findings with own scripts | 8/8 confirmed; ECO-05, NPC-01, NPC-03 lowered |

**Scripts under `audit/`** (run with `LMGAME_URL=http://localhost:<port> node audit/<name>`; outputs in `audit/out/<prefix>/`)

| Script(s) | What it does |
|---|---|
| `coord-play.mjs` | real-loop smoke play: title, new game, speed/pause keys, panels, screenshots, console errors |
| `inv-inventory.mjs`, `inv-stubs.mjs`, `inv-magic.mjs`, `inv-ui-strings.mjs` | file/line/export inventory; empty/literal-return/log-only bodies; numeric literals; Turkish strings in systems |
| `dead-events.mjs`, `dead-events-check.mjs`, `dead-exports.mjs`, `dead-imports.mjs`, `dead-orphans.mjs`, `dead-data-assets.mjs`, `dead-unreachable.mjs` | event emit/listen table; unused exports/imports; TownScene wiring vs update list; unreferenced data/assets; unreachable code |
| `eco-curves.mjs` | scripted build order, daily resource/gold/population curves (CSV) |
| `eco-mechanics.mjs` | before/after probes: seasons, upgrades, feed, recipe, spoilage, caps |
| `eco-inn-diet.mjs` | counts innMeal vs `meal:eaten` vs food cooked (ECO-01/02) |
| `eco-import-arbitrage.mjs` | import price vs harbour value through the real systems (ECO-05) |
| `eco-goods-uses.mjs`, `eco-tables.mjs` | goods-window uses per food (ECO-04); static balance tables → `audit/out/eco/tables.md` |
| `npc-stuck.mjs`, `npc-stuck2.mjs`, `npc-levent.mjs` | hourly position/task tracking to find stuck residents (incl. one investigated false alarm) |
| `npc-construction-edge.mjs` | place/cancel/demolish at all stages, occupied homes, mend/upgrade refunds (NPC-01/02/09) |
| `npc-decide-churn.mjs`, `npc-sleep-thrash.mjs` | decide/findPath counts; sleep restart loop while starving (NPC-03) |
| `npc-starvation.mjs`, `npc-starvation2.mjs`, `npc-zeropop.mjs`, `npc-homeblock.mjs`, `npc-needs-profile.mjs`, `npc-perf.mjs` | 0-food behaviour; 0 population; blocked doors; need distributions; per-tick costs |
| `soc-influence.mjs`, `soc-growth.mjs`, `out/soc/keyscan.py` | same-seed A/B perturbation of moods/loyalty/trust/chemistry/etc.; 30-day array/save growth; data-key reader scan |
| `save-roundtrip.mjs`, `save-scenarios.mjs`, `save-modal-reload.mjs`, `save-paused-cmd.mjs` | save→load→save diff and live-field diff; mid-event saves; dilemma modal reload; commands while paused |
| `save-badterrain.mjs`, `save-storage.mjs` | SAV-01 reproduction; save size, quota failure, corrupt-save quarantine |
| `save-autosave-order.mjs`, `save-speed.mjs`, `save-ui.mjs` | autosave position in the hour chain; 1x/2x/4x equivalence and pause; HUD/controls vs state |
| `prog-effects.mjs`, `prog-reach.mjs`, `prog-edge.mjs` | A/B of research/doctrine/valley/civic/storm/fire effects; 30-day tier/research/event reach; edge cases (pause, 0 pop, 0 gold, dilemmas) |
| `perf-profile.mjs`, `perf-hotspots.mjs`, `perf-brain.mjs`, `perf-render.mjs`, `perf-refresh.mjs`, `perf-save.mjs` | ms per system per game hour at 20/60/120 residents; worst steps; Brain plan costs; render layers/UI; reachability refresh; save cost |
| `perf-leaks.mjs`, `perf-errors.mjs`, `perf-events.mjs` | listener counts across resets; error swallowing and listener isolation (PERF-02/03); event-name mismatch scan |
| `verify-v1.mjs`, `verify-v1-sleep.mjs`, `verify-v1-sleep2.mjs` | V1's independent re-tests of the 8 key findings |

Copies of raw outputs: `audit/out/coord/` (gate summary, smoke play, screenshots, Part 2 draft), `audit/out/gate-quick-logs/`, `audit/out/run/` (long runs), and one folder per agent prefix.
