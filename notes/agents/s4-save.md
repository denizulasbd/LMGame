# S4-save notebook (save/load, time, UI-state consistency)

## 1. Scope & method
Read: `src/state/GameState.js` (toJSON/restore/validateSave), `src/state/SaveManager.js`, `src/systems/SaveSystem.js`, `src/main.js` load path,
`src/core/{Safety,GameLoop}.js`, `src/systems/TimeSystem.js`, TownScene update/enter/exit, `src/ui/components/{Hud,SettingsPanel}.js`, SoundEngine/Audio mute.
Scripts (all under `audit/`, outputs in `audit/out/save/`):
- `save-roundtrip.mjs [gün] [seed]` : 8 days play -> save -> load in fresh page -> save; deep-diff of JSON + "live field" diff (all system instance fields, characters, animals) original vs loaded.
- `save-scenarios.mjs` : mid-construction, mid-expedition, open court case, paused@2x, open dilemma, 40x rapid save/load loop (listener leak, size drift, errors).
- `save-storage.mjs [gün]` : 30-day save size, quota-exceeded behaviour, boot with corrupt/truncated/future-version/null-char/bad-terrain slots.
- `save-badterrain.mjs` : restore() ok but TownScene.enter() throws (in-app "Yükle" path).
- `save-autosave-order.mjs` : 06:00 autosave is taken in the middle of the `time:hour` listener chain; measures what changes after it.
- `save-speed.mjs [gün]` : 1x/2x/4x equivalence over equal game minutes; pause purity.
- `save-paused-cmd.mjs` : commands while paused.   - `save-ui.mjs` : ~25 HUD/Settings value/control checks.   - `save-modal-reload.mjs` : open dilemma modal across reload.
Commands run: `LMGAME_URL=http://localhost:8090 node tools/sim/compat.mjs --sample` -> **654/654 passed, no page errors (2m01s)**.

## 2. Findings

### SAV-01 — Exception in `TownScene.enter()` after a successful `restore()` leaves the game dead and the bad save un-quarantined
- **Category:** Save/load · Runtime  **Severity:** High  **Status:** Verified (runtime, two paths)
- **Location:** `src/state/GameState.js:373-` (restore replaces state first), `src/scenes/TownScene.js:182-185` (`applyTerrain` throws), `src/main.js:40-52` (`resumeSavedGame` only guards `restore`), `src/systems/SaveSystem.js:101-120` (`applySave`/`loadManual`: `reloadScene()` not guarded), `src/world/TerrainSnapshot.js:59` (throws "Harita karosu geçersiz" for any cell not `inBounds`).
- **Description:** Validation (`validateSave`) only checks array-ness of `terrain`, not cell validity. Cell validity is checked later inside `TownScene.enter`, i.e. AFTER `state.restore` has already overwritten the live GameState and AFTER the slot was judged "readable". Boot: `game.start('town')` throws, page shows no scene; the slot is not quarantined (key stays in localStorage, verified) so every F5 repeats it. In-app "Yükle" / import / retry-broken: the old live game is already replaced, `scene.exit()` has run (`systems = null`), enter throws half-way -> frozen dead scene and the player's unsaved progress is gone.
- **Evidence:** `audit/out/save/storage.out`: `[harita karosu sınır dışı (session)] {"scene":false,"keys":{...,"lmgame.session.v2":243453}} hata: Error: Harita karosu geçersiz at applyTerrain ... TownScene.enter`; `node audit/save-badterrain.mjs` -> `thrown:"Harita karosu geçersiz", systemsNull:true, stillBadInMain:true, brokenKeys:[]`.
- **Observed vs expected:** expected: unreadable save is backed up and the previous good state/slot is used (CLAUDE.md "Okunamayan kayıt asla silinmez, yedeklenir"); observed: unrecoverable boot loop, no backup, live state lost.
- **Reproduction:** `LMGAME_URL=http://localhost:8090 node audit/save-badterrain.mjs` or `audit/save-storage.mjs`.
- **Impact:** Realistic trigger is not hand-edited saves but a FUTURE map-generator/parcel change (34.x) that makes an old save's terrain diff cell fall outside the new expanded map: every friend's save with edits in that region would brick on boot. Also any other enter-time throw (e.g. `reattachResidents`).
- **Related:** SaveManager, TownScene.enter, TerrainSnapshot, main.js.  **Source:** S4-save
- **Fix:** validate terrain cells (and anything enter() can throw on) inside `validateSave`/`restore`; make `applyTerrain` skip (not throw on) out-of-range cells; wrap `game.start`/`reloadScene` in try/catch that restores previous state snapshot (take `JSON` of live state before `restore`) and quarantines the slot.

### SAV-02 — Quota / write failures of autosave and session slot are completely silent
- **Category:** Save/load  **Severity:** Medium  **Status:** Verified (runtime)
- **Location:** `src/systems/SaveSystem.js:autosave()` (`if (this.write('main')) toast ok` else nothing), `persistSession()` (return value ignored), `SaveManager.write` (console.warn only).
- **Evidence:** `audit/save-storage.mjs` section B: with `Storage.prototype.setItem` throwing QuotaExceededError, toasts = [..., "Kayıt başarısız: tarayıcı depolaması kullanılamıyor"] only from the manual button; `autosave()` emitted nothing; `write('session')` returned false unnoticed. Old slot content is preserved (good: `same:true`), no exception leaks (good).
- **Impact:** If storage is full (or Safari private mode / blocked), a player relying on the daily autosave and F5 resume plays for days believing progress is saved. Size measured is small (below) so quota is unlikely, but a user with other large localStorage data (other games on same origin e.g. github.io) or 3 `broken.*` backups (3x250 KB) is possible.
- **Fix:** toast once per session when autosave/session write returns false; optionally try dropping `broken.*` backups older than N before failing.  **Source:** S4-save

### SAV-03 — Only one live copy per slot; no rolling "last good" backup
- **Category:** Save/load (Improvement suggestion)  **Severity:** Medium  **Status:** Verified by code (`SaveManager.write` overwrites `SAVE_KEY`/`SESSION_KEY` directly; autosave daily 06:00, session on every pagehide/visibility hidden/06:00)
- **Description:** A parseable-but-wrong snapshot (a system bug producing garbage, a partially-initialized scene after a swallowed loop error — `safely()` keeps the game running after exceptions) is written over both the only copies within a day. Corrupt-JSON protection (32.7) only helps for unreadable data, not for semantically damaged data. For a project whose top risk is save loss, a cheap `lmgame.save.prev` (previous day's main) would cover it.  **Source:** S4-save

### SAV-04 — Transient state is not saved; reload resets cooldowns, in-progress tasks and RNG
- **Category:** Save/load  **Severity:** Low (Medium for the save-scum angle)  **Status:** Verified (live-field diff `audit/out/save/live-diffs.json`, 603 differing live fields after an 8-day game; identical state after reload was 0 JSON diffs)
- Lost on save->load (all rebuilt/empty after load):
  - Every character's `task`/path/waypoints/pose/workEffect (14/14 residents had task -> null; scenario `insaat`: acts `{fountain,inn,...}` -> `{none:8,inside:2}`); work in progress of the current task is dropped, they re-decide next tick. Carried cargo is kept (`carrying`, Brain.js:204 delivers). Jobs: `assignees` stripped on purpose, re-assigned (verified: jobs count equal).
  - Cooldown maps: `ConflictSystem.cooldowns/lastQuarrelDay`, `ChemistrySystem.encounterCooldowns`, `SocialSystem.greetCooldowns`, `c.lastPetAt`, `c.lastConsoleAt`, `c.flowStreak`, `c.growthLast`, `c.recall` -> quarrels/encounters/pets/consoles can re-fire right after load.
  - `EconomySystem.eaten` (current day's food-eaten accumulator, used by "≈ N gün yeter" / famine, Justice famine check) restarts at 0 mid-day; `ledger` (gold income tooltip), `fullWarned`.
  - `StoryDirector` queue/visible/log/nextUid (unseen story cards vanish), `GuideSystem.current`, `DiscontentSystem.striking` (strike started at its hour is not tracked after load, so `strike:ended` is never emitted for it: `DiscontentSystem.js:186-192`), `CrisisSystem.graceUntil` (24 game-hours with no natural fire/raid after EVERY load, documented in code comment `CrisisSystem.js:66` but it lets a player dodge raids by reloading every <24 h).
  - All per-system `Random(life+N)` generators are re-created from the seed: reload restarts the random sequence (determinism not required per CLAUDE.md, but outcome re-rolls are possible).
  - `TimeSystem.elapsed` (<1 game minute) not saved (negligible).
- Verified OK instead: construction progress and job, expedition (members, until, next), court cases, open dilemma (+modal DOM, remaining, paused), paused/speed flags, resources: all identical right after load (`save-scenarios.mjs` OK lines).
- **Classification:** intentional simplification / tech debt, mostly documented ("kaydedilmez" comments). **Fix:** at least persist `eaten` and crisis grace remainder; accept the rest.  **Source:** S4-save

### SAV-05 — 06:00 autosave is taken inside the `time:hour` listener chain, before 8 of 43 listeners ran
- **Category:** Save/load · Logic  **Severity:** Low  **Status:** Verified (`audit/save-autosave-order.mjs`)
- **Location:** `SaveSystem.js` constructor (`time:hour` handler registered at TownScene.js ~326, mid-list); `EventBus.emit` runs listeners in registration order.
- **Evidence:** output `saveIdx:35,total:43` for 6 consecutive days; keys that changed between the snapshot and the end of the hour-6 chain: `town` (TownLevelSystem welfare average), `animals`, `characters`, sometimes `relationships`.
- **Impact:** The `main` ("Yükle") save contains time 06:00 but is missing hour-6 work of the 7-8 later listeners; after load those never run for that hour (event not replayed). Today only the town welfare rolling average / animal/character movement differ, but any future hourly listener registered after SaveSystem with durable effects silently skips.
- **Fix:** autosave on the next tick (`queueMicrotask`/flag consumed in `update`) or register SaveSystem's handler last.  **Source:** S4-save

### SAV-06 — Different sim speeds give slightly different results for equal game time
- **Category:** Logic bug (minor) / Balance  **Severity:** Low  **Status:** Strong suspicion (measured, cause not isolated)
- **Evidence:** `audit/out/save/speed.out` (seed 31, same setup, 2 game days, 1x/2x/4x each deterministic): day-3 06:00 wood 610 / 590 / 586, stone 784 / 780 / 776, food 828 / 805 / 821, welfare 81 / 82 / 83, avg hunger 48 / 61 / 56. Game minutes identical (2880). 4x leaves a few % more wood/stone than 1x/2x. Systems that use `tick.simDt` directly (Harbor, Event, Animal, Behavior, Movement, Flock) integrate in 4x larger steps at 4x; real-time-bound items (`DilemmaSystem` `tick.realDt`, speech bubbles `dtSeconds`) are speed-independent by design.
- **Impact:** a few percent economic drift between speeds; no exploit seen (needs only 2 days of data, Math.random sequence consumption also differs per step count, so part of it is noise). Not isolated further.  **Source:** S4-save

## 3. Areas reviewed and found OK
- **Round trip idempotence:** save -> load -> save JSON identical (0 diffs, 156 KB, 14 residents, 42 buildings, day 8) — `save-roundtrip.mjs`.
- **Scenarios** (`save-scenarios.mjs`): mid-construction (progress/jobs identical, same completion), mid-expedition (members/until/next preserved, both finish), open court case, paused+2x (flags kept, time does not advance after load), open dilemma (id, remaining, paused, modal DOM visible again `save-modal-reload.mjs`). 40 rapid save/load cycles: listeners constant 813, no growth, save size 82.8->84.6 KB only from game progress, 0 page errors, ~150 ms/cycle.
- **Migration/compat:** `compat.mjs --sample` 654/654, 0 page errors. Unknown version (999) -> quarantined into `lmgame.save.broken.session.<ts>` and boot continues with the other slot/new game; truncated JSON -> quarantined; `buildings` not an array -> quarantined; `characters[0]=null` -> quarantined; corrupt resources (`'abc'`,null,-50) sanitized and loaded. Backups capped at 3 (`MAX_BROKEN`), slot only cleared if backup written (`SaveManager.quarantine`). `validateSave` skips unknown building types with a toast.
- **Save size:** day 28, 19 residents: 243 KB (characters 171 KB, buildings 27 KB, journal 21 KB); +~4 KB/day late, ~9 KB/resident. Worst-case with main+session+3 broken backups ≈ 1.2 MB, far under the ~5 MB quota.
- **Quota failure:** exception does not escape `write`; old slot retained (see SAV-02 for missing notice).
- **Pause purity:** after 24 game-hours of steps while paused, serialized time/resources/needs/positions/weather/stats are byte-identical; only `animationTime` (cosmetic) advances. `Placing a building while paused` works (site + job created, progress waits).
- **0.25 s clamp / loop:** `GameLoop.frame` caps delta at 0.25 s => max 15 steps per frame, background tab does not fast-forward (design); each update/render wrapped in `safely` so one throwing system cannot stop the loop.
- **Real-time vs game-time:** `grep dtSeconds|realDt`: only speech bubbles (`SpeechBubbles.js`), DilemmaSystem timeout (only if `settings.dilemmaTimer`), animal cheer anim — none touch needs/economy. Nothing needs-related decays while paused.
- **UI-state (`save-ui.mjs`):** HUD day/clock/season/population(+Saygın)/welfare/gold/food boxes equal their source (townHappiness, housingCapacity, activePopulation, state.resources); gold box follows state change; pause/1x/4x buttons change `state.time`, active-speed highlight follows; Settings: crisis difficulty -> `state.crisis.difficulty`, dilemma timer -> `state.settings.dilemmaTimer`, story filter -> `settings.storyCards`, guide -> `state.guide.off`, mute -> `SoundEngine.muted` (persisted via its own localStorage key, survives load), rename -> state+HUD, Save button writes slot, HUD refreshes after load. Static check: all 99 `emit('ui:*')` names used in `src/ui|scenes` have a listener (3 reported unmatched ones are routed through the `ACTIONS` loop / helper in DiscontentSystem/CourtSystem).
- **Event-listener / window-listener leak on scene rebuild:** none (813 constant; SaveSystem removes pagehide/beforeunload/visibility handlers in destroy).

## 4. Not covered / could not verify
- Only partial Q1 enumeration: runtime live-field diff covers systems that had non-default values in an 8-day game (no boat/caravan, feast, wedding, rites, university, clubs, fire/raid active at save time). Static grep of `this.x =` fields was done for Discontent/Harbor/Economy/Event/Loyalty/Crime/Court/Fair/Herd/Granary/Forest/Relationship/Bond/Guest only. Harbor boat (`state.trade.boat`), active raid/fire, wedding party, active rite, Great Feast/fair mid-run were NOT exercised through a reload.
- Real-browser background-tab / rAF throttling (harness drives `game.update` directly); the loop clamp is code-read only.
- SAV-06 root cause not isolated; run only 2 game days x 3 speeds.
- Panels `BuildingPanel`/`CharacterPanel` per-control checks were only sampled by event-name/listener cross-check, not clicked one by one.

## 5. Final summary
- Save/restore is in very good shape: idempotent JSON round trip, 654 compat checks green, key mid-event states survive, no listener leaks, small save size, corrupt/future saves are backed up.
- Biggest hole: SAV-01 — enter-time exceptions after a valid parse brick boot and destroy the live game with no quarantine; most plausible trigger is a future map/parcel change vs old terrain diffs.
- SAV-02/03: silent autosave/session failures and no rolling previous-good save; cheap to fix and valuable given "kayıt kaybı kabul edilemez".
- SAV-04/05: documented-by-comment transient state (cooldowns, tasks, RNG, eaten counter, strike) and an autosave taken mid-event-chain; low gameplay impact but reload can dodge raids (24 h grace) and re-roll outcomes.
- Time/pause: pause is clean, real-time use is confined to UI/timeouts; 1x/2x/4x differ by a few percent (SAV-06).
- UI: displayed numbers and controls checked all trace to state; no visual-only control found in the sampled set.
