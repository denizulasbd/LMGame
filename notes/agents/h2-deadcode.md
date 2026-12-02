# H2-deadcode notebook

## 1. Scope & method
- Read-only. Scripts (re-runnable, `node audit/<file>.mjs`, no server needed for static scans):
  - `audit/dead-events.mjs` (event emit/listen cross-reference) -> `audit/out/dead/events.md`
  - `audit/dead-events-check.mjs` (literal grep of the emitted-only names) -> `audit/out/dead/events-emitted-only-check.txt`
  - `audit/dead-exports.mjs` (named exports vs importers in src/ and tools/, barrels and re-export chains resolved) -> `audit/out/dead/exports.md`
  - `audit/dead-imports.mjs` (imported identifiers unused in file) -> `audit/out/dead/imports.md`
  - `audit/dead-orphans.mjs` (TownScene constructed vs update list vs listeners; orphan system files) -> `audit/out/dead/orphans.md`
  - `audit/dead-data-assets.mjs` (data exports and asset filenames) -> `audit/out/dead/data-assets.md`
  - `audit/dead-unreachable.mjs` (literal dead branches, code after return/throw, definition-only functions) -> `audit/out/dead/unreachable.md`
- No browser/harness run: the task is static dead-code analysis. Runtime not needed for these facts.
- Heuristic limits: event scan is line-based (multi-line emit calls with literal name on the next line are missed; passed-in `emit` callbacks counted via literal name at call site). Export scan treats `tools/sim/autopilot.mjs` dynamic `import('/src/data/${x}.js')` as namespace use of all data files, so data results come from a per-name grep instead.

## 2. Findings

### DC-01 Dead listener: `ui:toggleSettings`
- **Category:** Missing/disconnected system · **Severity:** Low · **Status:** Verified
- **Location:** listener `src/ui/components/SettingsPanel.js:141`; the Ayarlar dock button opens the panel directly at `src/ui/components/SettingsPanel.js:49` (`onClick: () => this.setOpen(!this.open)`).
- **Evidence:** `audit/out/dead/events.md` section (b). No `emit('ui:toggleSettings')` in `src/`. Emitters exist only in tests: `tools/sim/tests/30.2-stories.mjs:317,320`, `tools/sim/tests/32.7-save-safety.mjs:108`, and `tools/sim/audit.mjs:1529`.
- **Classification:** technical debt (a test hook kept in production code; the real UI never fires it).
- **Impact:** maintainability only.
- **Fix:** either delete the listener and have tests call `setOpen`, or keep it and note it as a test hook.

### DC-02 Definition-only private functions (never called)
- **Category:** Dead code · **Severity:** Low · **Status:** Verified (grep: one occurrence, the definition)
- `src/rendering/Fireflies.js:102` `function pickSpread(points, count, rng)` (private, not exported, 0 callers).
- `src/ui/components/GuideCard.js:10` `function richText(text)` (private, 0 callers).
- The exported definition-only functions (also 0 importers and 0 uses in the file) are listed in section (3) of `audit/out/dead/unreachable.md` (26 names, most exported and unused, e.g. `Citizens.js#isRevolt`, `Clubs.js#sessionsOnDay`).
- **Fix:** delete the two private functions.

### DC-03 Unused imports (13)
- **Category:** Dead code · **Severity:** Low · **Status:** Verified (each re-grepped in its file)
- `src/entities/Building.js:60` SIGNPOST_ART (the sprite file still exports it; only the import is dead).
- `src/systems/ConstructionSystem.js:15` mendSpec; `:17` STORM.
- `src/systems/Crisis.js:4` GUARD.
- `src/systems/Guide.js:20` DISCONTENT.
- `src/systems/GuideSystem.js:8` engineOn (feature switch imported but unused).
- `src/systems/JournalSystem.js:37` TAX_RATES.
- `src/systems/MoodletSystem.js:28` isGrandmaster.
- `src/ui/components/BuildingPanel.js:33` mendSpec; `:34` STORM; `:66` LEVY.
- `src/ui/components/CharacterPanel.js:62` loyaltyTier.
- `src/ui/components/MilestonePanel.js:7` MILESTONES.
- **Fix:** remove the identifiers from the import lines (no behaviour change).

### DC-04 Never-imported exports (10) and internal-only exports (61)
- **Category:** Dead code · **Severity:** Low · **Status:** Verified (`audit/out/dead/exports.md`)
- Never imported by src/ or tools/, and not used in their own file:
  - `src/art/sprites/structures.js` GARDEN_CROPS
  - `src/art/sprites/structuresDecor.js` NOTICE_BOARD_ART, WOODPILE_ART, SCARECROW_ART, HERO_STATUE_ART (re-exported by `sprites/index.js` but no consumer imports them from there)
  - `src/art/sprites/structuresExtra.js` QUARRY_ART, MARKET_ART
  - `src/art/sprites/structuresWonder.js` wonderSpriteHeight
  - `src/core/Safety.js:32` resetLoopErrors
  - `src/systems/SocialSystem.js:502` quirkInfo
- 61 exports are used only inside their own file (demote to non-export, e.g. `src/systems/ParcelMarket.js` 12 such names, `src/art/sprites/structures*.js` many `get…Sprite` helpers, `src/core/Safety.js` loopErrorStats). Not dead, but the export surface is larger than its use.
- Imported only by tools/: `src/art/sprites/animals.js` getRabbitSprite, getDeerSprite, getCatSprite, getDogSprite (via tools/art-preview.html); `src/data/fair.js` FAIR_TYPES.

### DC-05 Events emitted and never listened to (42 verified, 85 by the scan)
- **Category:** Dead code / telemetry · **Severity:** Low · **Status:** Verified by literal grep (`audit/out/dead/events-emitted-only-check.txt`)
- No listener string anywhere in src/ (some are referenced by tools tests): apothecary:brewed, apprentice:doorChanged, cellar:aged, cellar:casked, cellar:shareChanged, citizen:healed, court:banEnded, court:caseOpened, court:serviceDone, crime:closed, crime:dropped, crime:noOption, crime:planned, crisis:bucket, crisis:difficultyChanged, crisis:repaired, exotic:relicAssembled, field:cropChanged, gossip:created, granary:spoiled, grandmaster:saved, guide:changed, harbor:boatArriving, heirloom:feast, landscape:memory, petition:accepted, renown:drift, renown:skilledImmigrant, rite:condolence, rite:scheduled, site:cleared, social:greeted, social:partyEnded, special:celebrated, special:gifted, stats:recorded, story:filterChanged, story:legendChanged, trade:imported, trade:shipLeft, worker:unpinned, world:paved.
- Classification: mostly intentional (a fire-and-forget event for the journal, tests, or future features). Emitting into the void costs little. Not a bug unless one of these was meant to drive a rule; e.g. `crisis:difficultyChanged` and `renown:drift` could be checked against the design docs.
- The other 43 names in the scan's emitted-only list have a non-emit mention in src/ (a listener array, a table or a story key), so they are not dead by the literal check. Not individually opened.

### DC-06 Naming near-duplicate: `club:work` vs `club:works`
- **Category:** Maintainability · **Severity:** Low · **Status:** Verified (both emitted: `src/systems/ClubSystem.js:88` `club:works` (recalculate aesthetics), `:382/:406/:420` `club:work` (product)). Listened: `LandscapeSystem.js:39` (club:works), `JournalSystem.js:337` and `StoryDirector.js:24` (club:work).
- Not a typo (different meanings), but the one-letter difference invites mistakes. Suggest renaming `club:works` to `club:aesthetics`.

### Orphan wiring (no finding; checked)
- TownScene constructs 98 `this.X = new Y` fields (`src/scenes/TownScene.js` 197-512). 46 are in the update list (353-398). Of the rest, the systems either register `game.events.on` listeners (e.g. `TimeSystem:28`, `BondSystem:22`, `CivicSystem:68`, `ParcelSystem:14`, `LuxurySystem:27`, `StatsSystem:35`) or are services called by other systems (e.g. `HerdSystem`, 9 refs via BehaviorSystem). `ToolController`, `GuideSystem`, `StoryDirector` are event-driven.
- Constructed with no listener and no update method: only rendering objects (Camera, RenderQueue, DayNightOverlay, WeatherEffects, Fireflies, FestivalEffects, WeddingConfetti x3, GuestEffects, FairDecor, ChimeWaves, SeasonalEffects LeafFall, ExpressionLayer), which are drawn by the render loop, not by systems. Not orphans.
- `src/systems/*.js` files imported by nobody: 0.

### Unused data and assets
- Data exports never referenced outside their own file (14): `src/data/buildings.js` NOVICE_QUARRY_COST (internal use), `citizens.js` ITEM_KEYS, `exploration.js` EXOTIC_KEYS, `fields.js` FIELD_CROP_KEYS, `justice.js` JUSTICE_TABLE_VERSION / MOTIVES / COURT_TABLE_VERSION / BAND_HINTS, `lineage.js` NEW_HOME, `masterpieces.js` MASTERPIECE_KEYS, `moodlets.js` MOODLET_LAYERS, `resources.js` BASE_RESOURCE_KEYS, `weather.js` FIREFLY_NIGHT, fireflyHourFactor. Low value, mostly key lists.
- `assets/`: 9 files, all `.gitkeep` placeholders (audio, fonts, images, maps). Art is generated in code (`src/art/`), so there are no unused asset files.

### Unreachable code
- No `if (false)`, `while (false)`, `if (0)`, and no statements after return/throw/break/continue in the same block (`audit/out/dead/unreachable.md`, sections 1-2: 0 and 0).

## 3. Areas reviewed and found OK
- Event bus wiring (EventBus.js is a plain Map of Sets; no wildcard listeners).
- Orphan-system check for TownScene and src/systems (above).
- Import hygiene: 3195 imported identifiers checked; 13 unused.

## 4. Not covered / could not verify
- Runtime reachability (e.g. whether a listener fires in a real game). These are static facts only.
- Multi-line `emit(` calls where the event name sits on the next line (the scan can miss emits; this affects section (a) of events, not (b) dead listeners, which were confirmed by grep).
- Tests are not run (no harness run needed for this task).
- Dynamic imports (`import('/src/data/${x}.js')`) hide which data keys are used; data results are per-name grep only.

## 5. Summary
- 0 verified dead branches or unreachable statements.
- 1 dead listener: `ui:toggleSettings` (test-only emitter).
- 13 unused imports; 10 never-imported exports; 61 exports used only in their own file.
- 42 events with no listener anywhere (mostly telemetry); 2 private functions never called (`pickSpread`, `richText`).
- 0 orphan systems: every constructed system either has update or listeners, or is a service used by another system.
- Assets: nothing unused beyond .gitkeep placeholders.
