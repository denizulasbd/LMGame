# System map (coordinator)

Status column is filled after agent verification (see "Status" section at the end). Read/write details per system come from the
agents' notebooks (`notes/agents/*.md`); this file is the overview.

## Tech stack
- Browser game, plain HTML + native ES modules, no bundler, no npm dependencies. Canvas 2D for the world, DOM overlay (`#ui-layer`) for UI.
- Dev server: `python3 tools/serve.py [port]` (no-cache static server). Tests: Node 22 + Playwright/Chromium (`tools/sim/`).
- Persistence: `localStorage` (`lmgame.save.v2` manual/morning autosave, `lmgame.session.v2` on page close, `lmgame.save.broken.*` quarantine).
- Size: 347 JS files, 73.4k lines in `src/` — systems 30.1k, art 11.9k (procedural pixel sprites in code), data 9.8k, ui 8.6k,
  entities 2.4k, world 2.4k, rendering 2.2k, scenes 2.1k, ai 1.7k, state 1.1k, core 0.7k, utils 0.4k.

## Entry points and main loop
```
index.html → src/main.js
  ├─ new Game({canvas, uiRoot})           src/core/Game.js
  │    EventBus, Input, AssetLoader, SoundEngine, Renderer, SceneManager, GameState, UIManager
  │    GameLoop(tickRate 60): fixed step 1/60 s, frame delta clamped to 0.25 s; update/render wrapped in safely()
  ├─ load choice: ?seed → new game (or resume same-seed session) · session save → resume · else attract (title) mode
  └─ game.start('town') → TownScene
TownScene.update(dt)  (src/scenes/TownScene.js ~700)
  ├─ TimeSystem.update(dt): elapsed += dt*speed; per game minute advanceMinute → emits time:hour, time:newDay, time:seasonChanged
  ├─ tick = TimeSystem.getTick(dt)
  └─ for system of this.systems: system.update(tick)  (each in try/catch → reportLoopError)
```
1 game minute = 0.25 real s at 1x → 1 game day = 6 real min (1x), 1.5 min (4x). Speeds 1/2/4. Year = 4 seasons × 4 days = 16 days.

## Update order (`this.systems`, TownScene.js ~353-399)
structures → fields → vintage → landscape → research → university → harbor → economy → jobs → crafting → Needs → health →
Movement → behavior → crisis → animals → relationships → clubs → conflicts → chemistry → moodlets → family → social →
townEvents → seasonFestivals → memories → rites → goldenAge → rally → petitions → heating → milestones → townLevel → dilemmas →
expeditions → nature → clearing → tradePost → lifeStages → temperament → fairSystem → feastSystem → guestSystem → townDecor.

Event-only / service-only systems (constructed, not in the update list): construction, forest, population, weather?(in list? no —
see below), wants, evolution, bonds, loyalty, discontent, journal, parcelSystem, luxury, stats, purse, trust, tax, crown, desertion,
granary, cellar, recipes, herds (service called by BehaviorSystem production step, `BehaviorSystem.js:761`), diet, refinery,
apprenticeship, lineage, heirloom, lifecycle, saves, crime, court, renown, guideSystem, storyDirector, civic, craftsmanship.
(Weather: `WeatherSystem` has `update()`; whether it is in the list → see S5 notebook.)

## Layers and responsibilities
| Layer | Folder | Responsibility |
|---|---|---|
| Core | `src/core/` | loop, event bus, input, scene manager, sound synth, error guards (`Safety.js`) |
| State | `src/state/` | `GameState` (all persistent state, `reset`, `toJSON`, `restore` + migrations), `SaveManager` (localStorage, quarantine) |
| Scene | `src/scenes/` | `TownScene` (wires ~90 systems, update list, render), `ToolController` (build/demolish/select tools) |
| World | `src/world/` | `TileMap`, `World` (characters, buildings, pathfinding queries), `WorldGenerator` (seeded map), `Expansion`/`Parcels` (34.x locked rings) |
| Entities | `src/entities/` | `Character`, `Building` (production state, upgrades), `Animal`, `Flock`, `Boat` |
| AI | `src/ai/` | `Brain` (utility/rule-based decision per character), `TraitProfile` |
| Systems | `src/systems/` | Pattern: `X.js` pure calculations, `XSystem.js` stateful/event-listening (see CLAUDE.md) |
| Data | `src/data/` | numbers and Turkish texts per feature |
| UI | `src/ui/` | `UIManager`, `Hud`, panels (`BuildingPanel`, `CharacterPanel`), modals (dilemma, crisis, court case), cards per feature |
| Rendering | `src/rendering/` | `Renderer`, `Camera`, `RenderQueue`, overlays (day/night, weather, festival effects, speech/thought bubbles) |
| Art | `src/art/` | procedural pixel sprites defined in code |

## System groups (owner agent in brackets)
- **Economy/production [S1]**: EconomySystem (storage, spend/add), CraftingSystem, Recipes/RecipeSystem, Refinery, Granary, Herds/HerdSystem
  (feed), Fields/FieldSystem (35.4 crops), Cellar/CellarSystem, VintageSystem (35.6), Diet/DietSystem (35.1 "Sofra"), Goods (35.0),
  TradePost, HarborSystem (ships/contracts), TaxSystem, Crown/CrownSystem (royal tax/decrees), PurseSystem (personal purses = citizens),
  Luxury/LuxurySystem, Money, TownStatus. Production step itself lives in `BehaviorSystem` (~line 761).
- **NPC/population [S2]**: Brain, BehaviorSystem (1.1k lines, 29 listeners), NeedsSystem, MovementSystem, JobSystem, ConstructionSystem,
  Clearing, StructureSystem, PopulationSystem, LifecycleSystem, LifeStage(s), HealthSystem, DesertionSystem, FamilySystem, AnimalSystem, Residents.
- **Social/emotional/justice [S3]**: Moodlets, Wants, Evolution, Bonds, Loyalty, Rites, Chemistry, Relationship, Friendship, Social, Conflict,
  Discontent, Temperament, Trust, Petitions, Crime, Court, Justice, Renown, Clubs, University, Apprenticeship, Lineage, Heirloom, Memory,
  Venerable, Grandmaster, Masterworks, Craftsmanship, Skill, LifeStory, Journal, Stats.
- **Time/events/progression [S5]**: Time, Weather, EventSystem, Crisis, Dilemma, Expedition/Exploration, Research, TownLevel, Milestone,
  GoldenAge, SeasonFestival, Fair, Feast, Guest, Civic, Doctrine, Valley, RoyalEffects, Guide/StoryDirector/StoryCards, Midgame, LateGame,
  Landscape, TownDecor, Heating, Forest, Nature, Parcel/ParcelMarket, Rally.
- **Save/UI/time integrity [S4]**: GameState, SaveManager, SaveSystem, main.js load path, Safety, GameLoop, UI components.
- **Architecture/perf [S6]**: core, TownScene, rendering, World pathfinding, UIManager/panels.

## Cross-system data flow (high level; details in agent notebooks)
```
TimeSystem ──time:hour/newDay/seasonChanged──► (almost every system: daily rolls, seasonal production, aging, taxes, ships)
Brain/BehaviorSystem ──production step──► EconomySystem.add/spend ◄── Herds.feed, Fields, Recipes, Crafting, Refinery
                       ──meal:eaten──► DietSystem → TownLevel (dietGroups, planned 35.8)
EconomySystem/state.resources ◄── Harbor/TradePost (sell/buy), Tax/Crown (gold), Construction (costs), Parcels (gold)
Needs → Brain (choices) → Movement (paths via World.findPath)
Moodlets/Wants/Loyalty/Trust/Discontent → Brain? / Desertion / Petitions / Crime  (verified by S3 — key "real vs cosmetic" question)
Everything ──► Journal/StoryDirector/Toasts (text) ; GameState.toJSON ◄── all persistent fields
```
