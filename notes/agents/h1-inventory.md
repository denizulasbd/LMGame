# H1 Inventory notebook (read-only audit, subagent H1-inventory)

## 1. Scope & method
- Scope: `src/` (347 .js files, 73,793 lines). No project file modified; no git commit.
- Scripts written (re-runnable, static, no browser needed): `audit/inv-inventory.mjs`, `audit/inv-stubs.mjs`, `audit/inv-magic.mjs`, `audit/inv-ui-strings.mjs`.
- Outputs: `audit/out/inv/` (`inventory.txt`, `inventory.tsv`, `markers.txt`, `markers-filtered.txt`, `stubs.tsv`, `math-random.txt`, `random-users.txt`, `magic.txt`, `magic.tsv`, `ui-strings.txt`, `ui-strings.tsv`).
- Commands: `node audit/inv-inventory.mjs`, `LMGAME_URL=http://localhost:8090 node audit/inv-stubs.mjs`, `node audit/inv-magic.mjs`, `node audit/inv-ui-strings.mjs`, plus grep for markers / Math.random / `new Random(`.
- Browser harness not used: all four tasks are static scans. No runtime evidence is claimed in this notebook.
- Caveats: "exports" counts `export` declarations plus named items in `export { ... }` lists, so re-export hubs (e.g. `src/art/sprites/index.js` = 101) are counted by name, not by definition. "imports" counts import statements, not imported names. Regex-based parsing; comments and strings are blanked before scanning where noted.

## 2. Inventory (task 1)
Per folder (`src/<dir>[/<sub>]`):

| folder | files | lines | exports | imports |
|---|---|---|---|---|
| . | 2 | 124 | 1 | 3 |
| ai | 2 | 1716 | 7 | 39 |
| art | 3 | 548 | 19 | 4 |
| art/sprites | 36 | 9008 | 277 | 75 |
| art/tiles | 1 | 587 | 5 | 4 |
| art/ui | 1 | 1799 | 15 | 1 |
| core | 8 | 726 | 11 | 13 |
| data | 69 | 9878 | 519 | 18 |
| entities | 6 | 2364 | 7 | 52 |
| rendering | 18 | 2176 | 50 | 25 |
| scenes | 3 | 2112 | 4 | 147 |
| state | 2 | 1138 | 3 | 65 |
| systems | 141 | 30264 | 937 | 917 |
| ui | 4 | 292 | 5 | 30 |
| ui/components | 36 | 8305 | 84 | 348 |
| utils | 7 | 387 | 16 | 1 |
| world | 8 | 2369 | 19 | 33 |

**Total:** files=347 lines=73793 exports=1979 imports=1775

Per file (all 347, grouped by folder order; source: audit/out/inv/inventory.tsv):

```
path	lines	exports	imports
src/ai/Brain.js	1592	1	35
src/ai/TraitProfile.js	124	6	4
src/art/PixelSprite.js	220	12	1
src/art/palette.js	148	2	0
src/art/seasons.js	180	5	3
src/art/sprites/animals.js	293	5	1
src/art/sprites/characters.js	372	8	3
src/art/sprites/festival.js	194	2	1
src/art/sprites/index.js	42	101	0
src/art/sprites/outfits.js	202	3	0
src/art/sprites/structures.js	885	12	31
src/art/sprites/structuresButcherArt.js	187	2	2
src/art/sprites/structuresCivic.js	193	2	1
src/art/sprites/structuresClubs.js	203	5	1
src/art/sprites/structuresCraft.js	112	2	1
src/art/sprites/structuresDairyArt.js	422	6	2
src/art/sprites/structuresDecor.js	233	10	1
src/art/sprites/structuresExplore.js	116	4	1
src/art/sprites/structuresExtra.js	596	15	1
src/art/sprites/structuresFarm.js	315	4	2
src/art/sprites/structuresFieldArt.js	227	2	1
src/art/sprites/structuresGarden.js	268	8	1
src/art/sprites/structuresGoldenAge.js	137	6	1
src/art/sprites/structuresGranary.js	77	2	1
src/art/sprites/structuresHarbor.js	288	5	1
src/art/sprites/structuresHealth.js	114	2	1
src/art/sprites/structuresHerds.js	37	4	3
src/art/sprites/structuresHerdsArt.js	381	8	2
src/art/sprites/structuresIndustry.js	321	4	2
src/art/sprites/structuresJustice.js	90	2	1
src/art/sprites/structuresLandscape.js	351	11	2
src/art/sprites/structuresOrchardArt.js	468	4	1
src/art/sprites/structuresRefinery.js	102	4	1
src/art/sprites/structuresRoyal.js	161	6	1
src/art/sprites/structuresSafety.js	110	4	1
src/art/sprites/structuresTier2.js	597	9	2
src/art/sprites/structuresTrade.js	133	6	1
src/art/sprites/structuresUniversity.js	105	2	1
src/art/sprites/structuresWineryArt.js	135	2	1
src/art/sprites/structuresWisdom.js	197	2	1
src/art/sprites/structuresWonder.js	344	3	1
src/art/tiles/index.js	587	5	4
src/art/ui/index.js	1799	15	1
src/config.js	53	1	0
src/core/AssetLoader.js	36	1	0
src/core/EventBus.js	30	1	0
src/core/Game.js	54	1	11
src/core/GameLoop.js	43	1	1
src/core/Input.js	243	1	1
src/core/Safety.js	38	4	0
src/core/SceneManager.js	28	1	0
src/core/SoundEngine.js	254	1	0
src/data/activities.js	904	5	0
src/data/animals.js	69	2	0
src/data/apprenticeship.js	109	7	0
src/data/bonds.js	27	2	0
src/data/buildings.js	1658	15	2
src/data/cast.js	44	4	1
src/data/characters.js	254	15	1
src/data/chemistry.js	126	19	0
src/data/citizens.js	179	13	0
src/data/clearing.js	19	2	0
src/data/clubs.js	189	12	0
src/data/crisis.js	113	11	0
src/data/crops.js	78	6	0
src/data/crown.js	158	12	0
src/data/diet.js	27	4	0
src/data/dilemmas.js	350	7	0
src/data/doctrines.js	39	2	0
src/data/equipment.js	78	6	0
src/data/evolution.js	234	13	0
src/data/exploration.js	216	9	1
src/data/fair.js	95	6	0
src/data/family.js	75	11	0
src/data/feast.js	60	5	0
src/data/festivals.js	77	3	0
src/data/fields.js	193	5	0
src/data/forest.js	22	2	0
src/data/goldenAge.js	65	7	0
src/data/goods.js	106	7	3
src/data/guest.js	88	5	0
src/data/guide.js	55	9	1
src/data/health.js	47	2	0
src/data/heirloom.js	34	4	0
src/data/herds.js	84	5	0
src/data/jobs.js	15	2	0
src/data/justice.js	471	37	0
src/data/landscape.js	106	7	0
src/data/lateGame.js	17	2	0
src/data/lifeStages.js	98	11	2
src/data/lineage.js	30	3	0
src/data/loyalty.js	163	11	0
src/data/luxury.js	93	7	0
src/data/masterpieces.js	75	4	0
src/data/milestones.js	178	2	1
src/data/moodlets.js	278	18	1
src/data/moving.js	40	2	0
src/data/names.js	24	2	0
src/data/parcels.js	100	7	0
src/data/recipes.js	12	1	0
src/data/refinery.js	52	5	0
src/data/relationships.js	50	11	0
src/data/renown.js	133	13	0
src/data/research.js	76	3	0
src/data/resources.js	262	10	0
src/data/rites.js	44	6	1
src/data/seasons.js	148	4	1
src/data/skills.js	92	8	0
src/data/social.js	137	9	0
src/data/storyCards.js	87	7	0
src/data/temperament.js	57	5	0
src/data/tiles.js	195	9	0
src/data/town.js	267	14	1
src/data/townDecor.js	66	6	0
src/data/trade.js	125	5	2
src/data/tradePost.js	65	9	0
src/data/university.js	86	7	0
src/data/valley.js	33	3	0
src/data/wants.js	163	17	0
src/data/weather.js	115	10	0
src/data/wine.js	53	5	0
src/entities/Animal.js	134	2	2
src/entities/Boat.js	43	1	1
src/entities/Building.js	1133	1	20
src/entities/Character.js	778	1	26
src/entities/Entity.js	19	1	0
src/entities/Flock.js	257	1	3
src/main.js	71	0	3
src/rendering/BodyLanguage.js	144	9	1
src/rendering/Camera.js	58	1	2
src/rendering/ChimeWaves.js	60	1	3
src/rendering/DayNightOverlay.js	167	4	1
src/rendering/ExpressionLayer.js	328	17	5
src/rendering/FairDecor.js	263	1	2
src/rendering/FestivalEffects.js	124	1	1
src/rendering/Fireflies.js	110	1	1
src/rendering/GuestEffects.js	80	1	1
src/rendering/JobMarkers.js	32	1	2
src/rendering/MapLabels.js	93	4	0
src/rendering/RenderQueue.js	82	1	0
src/rendering/Renderer.js	69	1	0
src/rendering/SeasonalEffects.js	76	1	0
src/rendering/SpeechBubbles.js	97	2	1
src/rendering/TileCursor.js	41	2	2
src/rendering/WeatherEffects.js	279	1	3
src/rendering/WeddingConfetti.js	73	1	0
src/scenes/Scene.js	17	1	0
src/scenes/ToolController.js	756	2	16
src/scenes/TownScene.js	1339	1	131
src/state/GameState.js	872	2	53
src/state/SaveManager.js	266	1	12
src/systems/AnimalSystem.js	494	1	10
src/systems/Apprenticeship.js	141	17	3
src/systems/ApprenticeshipSystem.js	359	1	10
src/systems/AudioSystem.js	446	1	2
src/systems/BehaviorSystem.js	1122	1	43
src/systems/BondSystem.js	65	1	4
src/systems/Bonds.js	46	3	4
src/systems/Cellar.js	82	5	3
src/systems/CellarSystem.js	86	1	2
src/systems/Chemistry.js	313	22	5
src/systems/ChemistrySystem.js	449	1	13
src/systems/Citizens.js	222	24	1
src/systems/CivicSystem.js	154	3	6
src/systems/Clearing.js	34	2	2
src/systems/ClearingSystem.js	75	1	0
src/systems/ClubSystem.js	517	1	12
src/systems/Clubs.js	419	34	11
src/systems/ConflictSystem.js	155	1	7
src/systems/ConstructionSystem.js	807	1	22
src/systems/CourtSystem.js	544	2	9
src/systems/CraftingSystem.js	257	1	10
src/systems/CraftsmanshipSystem.js	156	1	5
src/systems/CrimeSystem.js	315	1	9
src/systems/Crisis.js	202	23	4
src/systems/CrisisSystem.js	656	1	4
src/systems/Crown.js	186	19	8
src/systems/CrownSystem.js	278	1	8
src/systems/DesertionSystem.js	247	2	7
src/systems/Diet.js	134	10	2
src/systems/DietSystem.js	40	1	1
src/systems/DilemmaSystem.js	514	2	18
src/systems/DiscontentSystem.js	243	1	6
src/systems/Doctrine.js	74	13	3
src/systems/EconomySystem.js	219	1	7
src/systems/Engines.js	31	2	0
src/systems/Equipment.js	34	4	2
src/systems/EventSystem.js	414	2	16
src/systems/Evolution.js	253	22	2
src/systems/EvolutionSystem.js	245	1	8
src/systems/ExpeditionSystem.js	377	1	7
src/systems/Exploration.js	148	14	2
src/systems/Fair.js	47	6	3
src/systems/FairSystem.js	201	1	8
src/systems/FamilySystem.js	299	1	11
src/systems/Feast.js	54	3	3
src/systems/FeastSystem.js	192	1	8
src/systems/FieldSystem.js	503	1	6
src/systems/Fields.js	419	15	5
src/systems/Forest.js	78	4	2
src/systems/ForestSystem.js	54	1	2
src/systems/Friendship.js	33	5	1
src/systems/GoldenAge.js	102	14	2
src/systems/GoldenAgeSystem.js	167	1	5
src/systems/Goods.js	254	11	21
src/systems/Granary.js	110	13	4
src/systems/GranarySystem.js	103	1	5
src/systems/Grandmaster.js	39	6	2
src/systems/Guest.js	80	8	3
src/systems/GuestSystem.js	429	2	6
src/systems/Guide.js	183	10	16
src/systems/GuideSystem.js	103	1	2
src/systems/HarborSystem.js	436	7	8
src/systems/HealthSystem.js	142	6	9
src/systems/HeatingSystem.js	162	5	7
src/systems/Heirloom.js	78	7	4
src/systems/HeirloomSystem.js	153	1	7
src/systems/HerdSystem.js	60	1	4
src/systems/Herds.js	55	4	2
src/systems/JobSystem.js	363	1	17
src/systems/JournalSystem.js	391	1	23
src/systems/Justice.js	792	59	13
src/systems/Landscape.js	115	10	5
src/systems/LandscapeSystem.js	173	1	7
src/systems/LateGame.js	35	5	2
src/systems/LifeStageSystem.js	129	1	6
src/systems/LifeStages.js	126	17	2
src/systems/LifeStory.js	231	6	8
src/systems/LifecycleSystem.js	171	1	8
src/systems/Lineage.js	135	9	1
src/systems/LineageSystem.js	201	1	5
src/systems/Loyalty.js	231	27	3
src/systems/LoyaltySystem.js	191	1	7
src/systems/Luxury.js	130	18	1
src/systems/LuxurySystem.js	121	1	4
src/systems/Masterworks.js	62	8	1
src/systems/MemorySystem.js	202	3	5
src/systems/Midgame.js	135	11	5
src/systems/MilestoneSystem.js	216	4	8
src/systems/Money.js	179	12	8
src/systems/MoodletSystem.js	517	3	16
src/systems/Moodlets.js	293	18	3
src/systems/MovementSystem.js	60	1	3
src/systems/Moving.js	45	4	3
src/systems/NatureSystem.js	72	2	3
src/systems/NeedsSystem.js	139	1	17
src/systems/ParcelMarket.js	189	18	2
src/systems/ParcelSystem.js	53	1	2
src/systems/PetitionSystem.js	400	3	14
src/systems/Petitions.js	157	10	7
src/systems/PopulationSystem.js	90	1	3
src/systems/PurseSystem.js	177	1	7
src/systems/RallySystem.js	64	4	0
src/systems/RecipeSystem.js	42	1	3
src/systems/Recipes.js	114	9	1
src/systems/Refinery.js	38	6	3
src/systems/RefinerySystem.js	100	1	5
src/systems/RelationshipSystem.js	306	13	12
src/systems/Renown.js	177	25	11
src/systems/RenownSystem.js	132	1	5
src/systems/ResearchSystem.js	218	10	8
src/systems/Residents.js	127	11	5
src/systems/RiteSystem.js	328	1	10
src/systems/Rites.js	228	20	8
src/systems/RoyalEffects.js	73	10	3
src/systems/SaveSystem.js	278	1	4
src/systems/SeasonFestivalSystem.js	187	3	5
src/systems/SkillSystem.js	81	9	3
src/systems/SocialSystem.js	505	2	7
src/systems/StatsSystem.js	57	2	4
src/systems/StoryCards.js	391	15	16
src/systems/StoryDirector.js	306	1	5
src/systems/StructureSystem.js	254	6	15
src/systems/TaxSystem.js	115	1	8
src/systems/Temperament.js	34	5	0
src/systems/TemperamentSystem.js	164	1	8
src/systems/TimeSystem.js	106	2	2
src/systems/TownDecor.js	216	17	10
src/systems/TownDecorSystem.js	188	1	5
src/systems/TownLevelSystem.js	123	1	4
src/systems/TownStatus.js	319	28	16
src/systems/TradePost.js	126	12	4
src/systems/TradePostSystem.js	187	1	3
src/systems/TrustSystem.js	383	4	8
src/systems/University.js	227	29	6
src/systems/UniversitySystem.js	208	1	5
src/systems/Valley.js	30	5	2
src/systems/Venerable.js	48	8	5
src/systems/VintageSystem.js	141	1	4
src/systems/WantSystem.js	433	1	5
src/systems/Wants.js	503	25	11
src/systems/WeatherSystem.js	97	1	5
src/ui/ModalHost.js	73	1	1
src/ui/UIManager.js	173	1	27
src/ui/components/BuildMenu.js	307	1	14
src/ui/components/BuildingPanel.js	1730	3	69
src/ui/components/CaseModal.js	191	1	12
src/ui/components/CelebrationModal.js	98	1	3
src/ui/components/CharacterPanel.js	1247	2	52
src/ui/components/CrisisModal.js	46	1	3
src/ui/components/DilemmaModal.js	107	1	6
src/ui/components/GoodsPanel.js	317	1	5
src/ui/components/GuestPanel.js	150	5	7
src/ui/components/GuideCard.js	70	1	1
src/ui/components/HoverTip.js	103	3	1
src/ui/components/Hud.js	833	3	41
src/ui/components/MapTooltip.js	119	1	3
src/ui/components/MilestonePanel.js	148	1	9
src/ui/components/ParcelCard.js	87	1	2
src/ui/components/ResidentList.js	224	1	7
src/ui/components/ScrollArrows.js	156	3	1
src/ui/components/SettingsPanel.js	204	2	7
src/ui/components/StatsPanel.js	372	1	16
src/ui/components/StoryFeed.js	154	3	6
src/ui/components/TitleMenu.js	140	1	5
src/ui/components/Toasts.js	36	1	2
src/ui/components/TownJournal.js	77	1	3
src/ui/components/TradePanel.js	132	1	8
src/ui/components/cellarCards.js	87	2	4
src/ui/components/clubCards.js	115	5	7
src/ui/components/crisisCards.js	53	1	4
src/ui/components/decorCards.js	188	2	7
src/ui/components/fieldCards.js	93	2	5
src/ui/components/herdCards.js	45	2	4
src/ui/components/justiceCards.js	143	8	5
src/ui/components/luxuryCards.js	113	3	4
src/ui/components/moveCards.js	53	2	4
src/ui/components/recipeCards.js	51	2	4
src/ui/components/renownCards.js	200	9	11
src/ui/components/universityCards.js	116	6	6
src/ui/dockButton.js	32	2	2
src/ui/dom.js	14	1	0
src/utils/lifeSeed.js	12	2	0
src/utils/math.js	11	6	0
src/utils/names.js	15	1	0
src/utils/noise.js	65	1	1
src/utils/pathfinding.js	190	2	0
src/utils/random.js	48	1	0
src/utils/turkish.js	46	3	0
src/world/Expansion.js	253	3	7
src/world/Parcels.js	102	2	2
src/world/TerrainSnapshot.js	66	5	1
src/world/TileMap.js	394	1	7
src/world/World.js	570	1	5
src/world/WorldGenerator.js	878	2	5
src/world/footprint.js	46	4	1
src/world/residents.js	60	1	5
```

## 3. Marker scan (task 2)
Sources: `audit/out/inv/markers.txt` (full raw grep, 171 lines incl. art pixel data) and `audit/out/inv/markers-filtered.txt`.
- **TODO / FIXME / XXX / HACK (English, case-sensitive, outside art): 0 hits.** No code markers left in `src/`.
- **placeholder / stub / mock / not implemented:** 7 hits, all legitimate:
  - `src/ui/components/TitleMenu.js:27` `placeholder: 'Kasabanın adı'` (HTML input hint text)
  - `src/ui/components/TitleMenu.js:30` `placeholder: 'Rastgele'` (HTML input hint)
  - `src/ui/components/BuildingPanel.js:161` `placeholder: 'Sokağa / semte bir ad ver'` (HTML input hint)
  - `src/ui/components/CharacterPanel.js:108,1081` `SLOT_PLACEHOLDER` map: fallback icon for an empty equipment slot (intentional UI fallback)
  - `src/art/sprites/structuresFieldArt.js:35,191` `STUBBLE` = sprite for harvested stubble (art, not a stub function)
- **Turkish temporary/to-do words** (geçici, ileride, şimdilik, yapılacak, henüz): 92 non-art hit lines in `src/`. Classification by sample:
  - `henüz` ("not yet") = overwhelmingly UI copy ("Henüz kayıt yok", "Henüz üye yok", "Henüz karar verilmedi") and code comments. **Legit.**
  - `geçici` ("temporary") = design term for timed buffs/guests (`data/town.js:38`, `entities/Character.js:298`, `GuestSystem.js:28`, `World.js:32`). **Legit.**
  - `ileride` ("later") = **stale text, see H1-01**, the only hits that describe a mechanic as unimplemented while it is implemented.
  - `şimdilik` ("for now"): `CharacterPanel.js:606,967`, `JournalSystem.js:195`. Player-facing text about lives/families, legit.
- Markers that matter: only H1-01 (stale "ileride" copy). No hidden TODO-style debt markers found.

## 4. Stub / no-op scan (task 3)
Tool: `audit/inv-stubs.mjs` (3,370 function/method bodies scanned, regex + brace matching, comments and string contents blanked). Raw output: `audit/out/inv/stubs.tsv`.
- Empty bodies `{}`: **11 hits**. Return-only-literal bodies: **0**. Console-only bodies: **0** (a grep check of `catch` blocks shows `console.warn` only in `SaveSystem.js`, `SaveManager.js`, `main.js` catch branches, which are real error handling, not stubs).
- Manual review of each hit:

| file:line | function | verdict |
|---|---|---|
| `src/entities/Entity.js:12` | `update(_dt,_game) {}` | Legit base hook. Entities without per-frame logic inherit it. |
| `src/entities/Entity.js:13` | `render(_renderer) {}` | Legit base hook (draw is optional). |
| `src/scenes/Scene.js:8` | `enter(_params) {}` | Legit base hook; `TownScene` overrides it. Scene.js doc says "subclasses override". |
| `src/scenes/Scene.js:11` | `exit() {}` | Legit base hook; `TownScene.exit()` (`TownScene.js:592`) overrides it and does real teardown. |
| `src/scenes/Scene.js:13` | `update(_dt) {}` | Legit base hook. |
| `src/scenes/Scene.js:15` | `render(_renderer,_alpha) {}` | Legit base hook. |
| `src/rendering/ExpressionLayer.js:234` | `destroy() {}` (comment only) | Legit no-op. It has no subscriptions: the comment says the `ui:toggleEmotions` listener lives in `TownScene.js:524` and is removed by TownScene's `unsubscribers`. |
| `src/systems/HerdSystem.js:58` | `destroy() {}` | Legit no-op. `grep '\.on('` in this file = 0 hits, so nothing to clean up. |
| `src/systems/NatureSystem.js:20` | `destroy() {}` | Legit no-op. Same: 0 `.on(` hits in this file. |
| `src/ui/components/clubCards.js:40` | `emit = () => {}` (default parameter) | Legit default argument (callers that pass no emitter). |
| `src/ui/components/renownCards.js:179` | `RoyalLetter.render() {}` | Legit. `UIManager.js:168-170` calls `component.render?.()` only for components that have one; comment there says event-only components have no render. |

- Note: `TownScene.exit()` calls `system?.destroy?.()` for every owner (`TownScene.js:597`); `destroy` has no other callers in `src/` (grep count 0 other than that one line), so destroy hooks are used only at scene exit.
- **Suspicious gameplay stubs: none.** No empty or constant-return function sits in a rule path (production, needs, money, population, movement).

## 5. Randomness scan (task 4)
Raw: `audit/out/inv/math-random.txt`. **35 `Math.random(` calls in `src/`.** Each decides only visuals, audio, UI, or the new-game seed:

| file:line(s) | decides |
|---|---|
| `src/ui/components/TitleMenu.js:111` | suggested random town name (UI) |
| `src/rendering/SeasonalEffects.js:42-51` (6) | falling-leaf spawn position, speed, phase, color (visual) |
| `src/rendering/WeatherEffects.js:67` | lightning timer gap (visual) |
| `src/rendering/WeatherEffects.js:99-101` (3) | rain drop position and speed (visual) |
| `src/rendering/WeatherEffects.js:118-125` (4) | puddle/tile position for a rain effect (visual) |
| `src/systems/HeatingSystem.js:156` | whether a shivering resident shows a cold speech bubble. Calls only `c.showBubble('cold')`; `showBubble` (Character.js:413) sets a visual field. Cosmetic, no rule effect. |
| `src/systems/AudioSystem.js:175,184,191,363-376,419,431` (9) | bird/sheep/cricket timers, chirp pitch, sound choice (audio) |
| `src/systems/EventSystem.js:295-296` | merchant bubble icon and cooldown (cosmetic) |
| `src/entities/Character.js:291,293` | breathing animation phase, bubble cooldown (visual) |
| `src/entities/Animal.js:27` | animation phase (visual) |
| `src/core/SoundEngine.js:167,236` | noise buffer offset and white noise (audio) |
| `src/utils/lifeSeed.js:6` | `randomSeed()`: new-game life seed (intended; `state.lifeSeed` source) |

- Gameplay decisions do **not** use `Math.random`. This matches CLAUDE.md ("Sakinlerin kararları ... kuralla verilir").
- Seeded `Random` (`src/utils/random.js`, mulberry32): **53 `new Random(` instantiations in 12 files** (`TownScene.js` 40; `WeatherSystem.js` 2; `Fireflies.js` 2; 1 each in `Parcels.js`, `Expansion.js`, `Wants.js`, `Venerable.js`, `Valley.js`, `EventSystem.js`, `Chemistry.js`, `AnimalSystem.js`, `WeatherEffects.js`). **54 files import `utils/random.js`.** Also `Random` is used by systems via `this.rng` (208 `rng.` references in `src/systems/`).
- Note: `utils/random.js` default seed is `Date.now()`; callers pass `lifeSeedOf(state)+N` streams. Consistent with the brief.

## 6. Hardcoded numbers (task 5)
Tool: `audit/inv-magic.mjs`. Literals other than 0, 1, 2, -1, 0.5, 100 in `src/systems/*.js` and `src/ai/*.js` (143 files), comments and strings blanked, named one-line `const UPPER = n` declarations counted separately.
- **Total 951 literals** (excl. named const decls). Full per-file counts: `audit/out/inv/magic.txt`.
- Top 15 files:

| file | literals | samples (line: text) |
|---|---|---|
| `src/systems/AudioSystem.js` | 294 | `:17` note frequency table `C4: 262, E4: 330…`; `:45` `this.birdTimer = 3`; `:49` `this.lastChime = -10` |
| `src/ai/Brain.js` | 60 | `:166` `if (needs.hunger < 15)`; `:331` `distanceSq(p, center) <= 64`; `:335` `c.id * 7 …` |
| `src/systems/AnimalSystem.js` | 49 | `:25` `PET_NIGHT = { from: 21.5, to: 6.5 }`; `:96` `lifeSeedOf(...) + 11`; `:99` `/ (80 * 80)` |
| `src/systems/PetitionSystem.js` | 32 | `:33` `weight: 3, chance: 0.5` (named const); `:98` `now + 240`; `:110` `showBubble('scroll', 2.6)` |
| `src/systems/BehaviorSystem.js` | 28 | `:348` `showBubble(..., 2.6)`; `:421` `hunger + 5`; `:518` `0.4 + rng.next() * 1.2` |
| `src/systems/CrisisSystem.js` | 23 | `:147` `(… - 1) * 1440 + 10 * 60`; `:153` `Math.max(1440, …)` |
| `src/systems/Justice.js` | 19 | `:46` `(v, n = 40)`; `:59` `STR(k.variant, 20)`; `:60` `Math.min(5, …)` |
| `src/systems/SocialSystem.js` | 18 | `:131` `… < 0.7`; `:143` `plaza.centerX * 16 + 8` (tile size literal); `:165` `showBubble('laugh', 2.4)` |
| `src/systems/CrownSystem.js` | 17 | `:48` `… * 1440 + LEVY.hour * 60`; `:50` `10 * 60`; `:74` `1440` |
| `src/systems/HarborSystem.js` | 14 | `:84` `/ 1440) + 1`; `:85` `% 1440) / 60`; `:142` `+ 120` |
| `src/systems/EventSystem.js` | 12 | `:48` `bubbleCooldown = 3`; `:137` `… * 13 + … * 101 + salt` (seed mix); `:184` `age: 50` |
| `src/systems/MemorySystem.js` | 12 | `:17` `max: 40`; `:18` `friends: 4`; `:19` `recallChancePerMinute: 0.004` (in-object config, fine) |
| `src/systems/CourtSystem.js` | 10 | `:92` `deadlineDays * 1440`; `:245` `banDays * 1440` |
| `src/systems/ExpeditionSystem.js` | 10 | `:104` `* 60`; `:141` `exp.until + 120`; `:194` `+ 60`, `Math.round(total * …)` |
| `src/systems/FieldSystem.js` | 10 | `:232` `speed / (p.matureDays * 24)`; `:233` `1 - 1e-9`; `:252` `regrowDays * 24` |

- Time-unit literals (`60`, `24`, `1440`, `1000`, `3600` in systems+ai): 60 x107, 1440 x56, 24 x18, 1000 x7. These are conversion constants (minutes/hour/day); a strict "no magic numbers" check would drop them, which lowers the count materially. The ones that matter are gameplay values (`Brain.js:166` hunger 15, `CourtSystem` day counts, `CrisisSystem` hour offsets, `NatureSystem`/`SocialSystem` tile size `16`) that are not in `src/data/`.
- Named-const-declaration literals (excluded above): 33 total (script sum of the magic.tsv column), spread over systems files (`AudioSystem.js` 4, `LifeStory.js` 4, `LandscapeSystem.js` 2).

## 7. UI strings in systems (task 6)
Tool: `audit/inv-ui-strings.mjs`. Heuristic: string literal containing a Turkish-only letter (ğüşıöçİ) or 2+ common Turkish function words. Heuristic can include non-UI text (ids, labels, Turkish number words). Raw: `audit/out/inv/ui-strings.tsv`.
- **837 hit lines across 84 of 141 `src/systems/*.js` files** (all of them outside `src/data/`).
- Top 10 (hit lines, samples):

| file | hits | sample (line: text) |
|---|---|---|
| `src/systems/JournalSystem.js` | 164 | `:49` `'Koyun Ağılı\'nda ilk yün kırkıldı: …'` (journal entries) |
| `src/systems/ConstructionSystem.js` | 59 | `:89` `return 'Bu yapı bu sürümde kapalı'` (reason text) |
| `src/systems/LifeStory.js` | 42 | `:20` `ONES = ['', 'bir', 'iki', …]` (number words, arguably legit logic) |
| `src/systems/Money.js` | 38 | `:16` `INCOME_LABELS = { tax: 'vergi', … }`; `:33` `text: 'Krallık Vergisi'` |
| `src/systems/CrisisSystem.js` | 29 | `:199` `` `${building.name} tutuştu` ``; `:201` toast text |
| `src/systems/SocialSystem.js` | 27 | `:29` `['cityMap', 'kadim haritayı']` (phrase table) |
| `src/systems/MemorySystem.js` | 24 | `:29` `PLACE_PHRASES = { gazebo: 'Çardakta ', … }` |
| `src/systems/StoryCards.js` | 24 | `:31` `'evlilik yıl dönümü'`; `:49` story sentence |
| `src/systems/ExpeditionSystem.js` | 19 | `:27` `"Kadim Yazıt'ı"`; `:28` `"Kadim Meşale'yi"` |
| `src/systems/HarborSystem.js` | 18 | `:40` `reason: 'Önce Büyük Ticaret Limanı tamamlanmalı'`; `:48` reason template |

- This is the reverse of the rule in CLAUDE.md ("Metinler ... kod içinde gömülü metin olmasın" / text belongs in `src/data/`). See H1-02.

## 8. Findings (template format, only real problems)

### H1-01 Stale "later" text for flax and hops (flax/hops are already consumed)
- **Category:** UI-state inconsistency (stale copy)
- **Status and justification:** Verified. Grep for `flax` / `hops` in `src/` shows two consumers: `src/data/buildings.js:750` (loom: `input: { flax: 2 }`, `output: { cloth: 1 }`, `requiresTier: 3`) and `src/data/buildings.js:776` (brewery: `input: { hops: 2 }`, `output: { sherbet: 1 }`, `requiresTier: 3`). The text that still says the crops are used "ileride" (later) is in the player-facing descriptions and journal.
- **Severity:** Low
- **Location:** `src/systems/JournalSystem.js:53` ("…mavi çiçekli liflerden ileride kumaş dokunacak") and `:56` (`hops`: "…hanın şerbeti için kokulu bir hasat"); `src/data/resources.js:52` and `:60` (`hint`); `src/data/crops.js:35` and `:44` (`description`); `src/data/crops.js:7-8` (comments).
- **Description:** The player-facing copy describes flax and hops as future inputs. Their consumers already exist and are reachable at tier 3. This is documentation drift, not a broken mechanic. Classification: technical debt (stale text).
- **Observed vs expected:** Expected copy to match the implemented loom and brewery. Observed "ileride" (later) wording.
- **Reproduction:** Read the cited lines and `buildings.js:750,776`. Runtime not checked (static finding).
- **Impact:** gameplay clarity (minor). Maintainability: copy will keep misleading.
- **Related systems:** Buildings (loom, brewery), crops, JournalSystem.
- **Source subagent:** H1-inventory.
- **Recommended fix:** Rewrite the 4 descriptive strings to match the consumers (loom and brewery).

### H1-02 Player-facing UI text embedded in `src/systems/` (against the project's text rule)
- **Category:** Maintainability
- **Status and justification:** Verified by count. 837 hit lines across 84 systems files (script output). CLAUDE.md states text belongs in `src/data/`. Some hits are not UI text (ids, number words), so the real number is lower.
- **Severity:** Low
- **Location:** `src/systems/JournalSystem.js` (164 hit lines), `ConstructionSystem.js` (59), `LifeStory.js` (42), `Money.js` (38), `CrisisSystem.js` (29); full list `audit/out/inv/ui-strings.tsv`.
- **Description:** Journal and story copy and reason strings are written in the systems. This makes copy hard to edit and review, and it is the reason stale copy like H1-01 can exist. Classification: technical debt.
- **Impact:** maintainability.
- **Recommended fix:** Move journal and reason text tables to `src/data/` in a future pass. Not urgent.

### H1-03 Hardcoded gameplay thresholds in `src/ai/Brain.js` and `src/systems/` (against the project's number rule)
- **Category:** Maintainability
- **Status and justification:** Verified by count (951 literals excl. named consts, 143 files; script output). Some are time-unit conversions (60, 24, 1440), so the real count is lower.
- **Severity:** Low
- **Location:** `src/ai/Brain.js:166` (`needs.hunger < 15`), `:331` (`distanceSq(...) <= 64`); `src/systems/AnimalSystem.js:99` (`/ (80 * 80)`); `src/systems/SocialSystem.js:143` (`* 16 + 8`, tile size). Top 15 table in section 6.
- **Description:** Gameplay values (needs thresholds, radii, day counts) are inline instead of in `src/data/`. Changing balance requires code edits in several files. Classification: technical debt.
- **Impact:** maintainability, balance tuning.
- **Recommended fix:** Move the top gameplay thresholds of `Brain.js` and `CourtSystem.js` into `src/data/`. Leave time conversion constants.

## 9. Areas reviewed and found OK
- **Markers:** no TODO/FIXME/XXX/HACK in `src/` (evidence: section 3).
- **Stubs:** 3,370 bodies scanned; the 11 empty ones are legit base hooks or documented no-ops (section 4). No return-literal or console-only stubs.
- **Randomness:** all 35 `Math.random` calls are visual, audio, UI, or new-game seed; none decides gameplay (section 5). Seeded `Random` is used in 12 files (53 instances).
- **Exports/imports/size:** no empty file; the only file with 0 exports is `src/main.js` (entry point, expected); all 347 files have line/export/import numbers in `audit/out/inv/inventory.tsv`. Largest: `src/ai/Brain.js` 1592 lines, `src/art/ui/index.js` 1799 lines, `src/data/buildings.js` 1658 lines.
- **Death-check of destroy:** `destroy()` is called only from `TownScene.exit()` (`TownScene.js:597`); the empty `destroy()` hooks (HerdSystem, NatureSystem, ExpressionLayer) have no subscriptions to clean up.

## 10. Not covered / could not verify
- No runtime check (no harness run); this notebook is static only.
- Dead-code / unused-export detection (which exports are never imported) not done (out of task scope; `audit/inv-inventory.mjs` counts exports but does not match importers).
- The Turkish-word and magic-number heuristics are approximate (see caveats in each section). Per-line judgments were spot-checked, not every line.
- `Entity.update`/`render` base hooks: I did not verify every subclass overrides or relies on them.
- Whether `TownScene.systems` includes HerdSystem and NatureSystem (both have empty destroy) was not checked; harmless either way because they have no subscriptions.

## 11. Final summary
- 347 files, 73,793 lines in `src/`; biggest folder `systems` (141 files, 30,264 lines).
- No TODO/FIXME/XXX/HACK markers. "placeholder" hits are UI input hints and an icon fallback, all legit.
- 11 empty-body functions, all legit base hooks or no-ops; 0 return-literal stubs; 0 console-only stubs. No suspicious gameplay stub.
- 35 `Math.random` calls, none in gameplay decisions; 53 seeded `Random` instances in 12 files.
- 951 non-trivial numeric literals in `systems/` and `ai/` (143 files); top: `AudioSystem.js` 294, `Brain.js` 60.
- 837 Turkish-looking UI string lines in 84 systems files, against the project's text rule.
- Real problem: stale "ileride" copy for flax and hops (H1-01, Low) even though the loom and brewery consume them.
- Two Low maintainability findings: UI text in systems (H1-02), hardcoded thresholds (H1-03).
- Memory notes were not used by this task.
