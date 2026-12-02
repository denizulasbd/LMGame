# S5-progression notebook (time / world events / progression / rules-changing features)

## 1. Scope & method
- Read: data/research.js, doctrines.js, valley.js, town.js (TOWN_TIERS, TOWN_BUFFS, CIVIC_PROJECTS), crisis.js, dilemmas.js, weather.js, seasons.js, goldenAge.js, lateGame.js, townDecor.js, parcels.js, guest.js, feast.js, festivals.js, exploration.js, milestones.js;
  systems ResearchSystem, Doctrine, Valley, CivicSystem, TownLevelSystem, TownStatus (tiers/buffs), Crisis(+System), DilemmaSystem, ExpeditionSystem, Exploration, WeatherSystem, EventSystem (immigration/merchant), GoldenAge, RoyalEffects, MilestoneSystem, FeastSystem, HeatingSystem, LateGame, ParcelMarket/System, TownDecor(+System).
- Method: for every declared effect, grep for the READER (who consumes the value) and confirm it feeds a rule (production, needs, money, population, success chance).
- Scripts (all `LMGAME_URL=http://localhost:8090 node audit/<f>.mjs`):
  - `audit/prog-reach.mjs [seed] [days]` rich town, instant build + instant upgrades, logs tier-ups / milestones / research / events (output `audit/out/prog/reach-<seed>.json`).
  - `audit/prog-effects.mjs [days]` A/B runs (same seed) toggling research / doctrine / valley / civic and measuring produced resources; Monte-Carlo for fire (well, difficulty) and storm damage (architecture) (`audit/out/prog/effects.txt|json`).
  - `audit/prog-edge.mjs` edge cases: pause, parcel without gold, feast with 0 food, research/decree without resources, every dilemma option, expedition member death, population 0 immigration (`audit/out/prog/edge.json`).

### Runtime results so far (audit/out/prog/)
- `prog-reach.mjs 11 30` (rich town, instant builds/upgrades, 30 game days): Köy G3, Kasaba G8, Gelişmiş Şehir G11; 9 milestones; research gears/architecture/insulation completed G7/G9/G10; doctrine `industry` chosen G3 (by starting `gears`); 8 dilemmas, 2 fires (both extinguished by hand), 2 raids (auto-resolved), 1 storm, 13 festivals; no page errors. Without upgrading buildings (first 12-day run) tier stayed 1 although pop 25 / 63 buildings / welfare 90+: `upgraded` is a hard requirement of every tier (>=1, 2-3, 8), reachable only through a player action.
- `prog-effects.mjs 3` (same seed, 3 game days, `economy.produce` totals, stone from one quarry): control 104 · research gears 124 (+19%) · doctrine agrarian 83 (-20%) · doctrine industry 208 (x2.0) · valley ancientWeald 148 vs fertileDelta 104 (x1.42 = 1/0.7) · civic craftGuild 121 (+16%). So research/doctrine/valley/civic production multipliers are REAL (single path BehaviorSystem.js:736-738 + 704).
- MC: storm damage avg buildings damaged 1.93 -> 0.64 with research `architecture` (300 strikes each); difficulty `huzurlu` 0 fires / 3000 rolls, `cetin` +~30% vs `dengeli`.

## 2. Findings

### PROG-01 — Empty town can never be re-populated (immigration gated by "happiness >= 55" which is 0 with no residents)
- **Category:** Logic bug / soft-lock · **Status:** Verified (runtime) · **Severity:** Low (rare trigger, but unrecoverable without New Game)
- **Location:** src/systems/TownStatus.js:35-37 (`townHappiness` returns 0 when `state.characters.length === 0`) and :119-160 (`immigrationStatus` check `happiness >= IMMIGRATION.minHappiness`); consumer src/systems/EventSystem.js:99 `tryImmigration`.
- **Description:** if the last resident leaves/dies, `townHappiness` = 0 < 55 so `immigrationStatus().ok` is false every morning; no other path spawns residents (dilemma `recruit` also needs `minPopulation`, festivals/fairs/guests need >=3). Nothing in Desertion (core floor `EXODUS.core`) or Lifecycle (`FATAL.minAble` = 6) prevents a town of only elders dying out via `dailyDeaths` (`LifecycleSystem.js:~118`), so the state is reachable in a very long game that stopped breeding/immigrating.
- **Evidence:** `audit/prog-edge.mjs` -> `pop0_immigration: {"ok":false,"checks":"beds:true,food:true,happiness:false,fame:true"}`.
- **Observed vs expected:** expected: an empty (or near-empty) town should still attract newcomers (beds and food OK); observed: blocked forever.
- **Reproduction:** `LMGAME_URL=http://localhost:8090 node audit/prog-edge.mjs` (section `pop0_immigration`).
- **Impact:** gameplay soft-lock (rare). **Related:** Lifecycle, Desertion, EventSystem. **Source:** S5-progression.
- **Fix:** in `immigrationStatus` treat `population === 0` as `happiness ok` (or use a base value), classic "founders return" fallback.

### PROG-02 — Tier-up celebration lists only a fraction of the buildings the tier really unlocks
- **Category:** UI-state inconsistency · **Status:** Verified (script output) · **Severity:** Low
- **Location:** src/data/town.js:142, 153 (`unlocks: ['mill','academy']`, `['townHall','harbor','wonder']`, none for tier 4) vs `requiresTier` in src/data/buildings.js (gate: ConstructionSystem.js:97); consumer ui/components/CelebrationModal.js:87-92.
- **Evidence:** node check printed: tier 2 declared `mill,academy` | actual `field,orchard,goatPen,cowBarn,mill,dairy,butcher,academy,silo,well,noticeBoard`; tier 3 declared `townHall,harbor,wonder` | actual adds `vineyard,tradingPost,loom,brewery,winery,guardTower,courthouse,gardenClub,sewingClub,paintingClub`; tier 4 declared none | actual `bandstand,heroStatue,university`.
- **Observed vs expected:** the modal says "Artık Yel Değirmeni, Bilgelik Evi inşa edebilirsin" while 11 buildings opened. Gameplay is correct (the gate reads `requiresTier`, not `unlocks`); only the message / art choice is stale. Technical debt (list written at stage 10, later stages added gated buildings).
- **Fix:** derive `unlocks` from `BUILDINGS` (`requiresTier === tier`) instead of a hand list.

### PROG-03 — Research "Mimarlık Loncası" storm resistance does not apply to wolf attacks (comment says it does)
- **Category:** Partial functionality (doc/code mismatch) · **Status:** Verified (code) · **Severity:** Low
- **Location:** src/data/research.js:8 (comment: "fırtına / kurt hasarına direnç") vs src/systems/DilemmaSystem.js:470-481 (wolves branch sets `farm.damaged = true` for EVERY sheepFarm, never calls `stormResistance`) and :497 (only the storm branch divides by `stormResistance`).
- **Evidence:** MC (`audit/prog-effects.mjs ... mc`): storm damage avg 1.93 -> 0.64 buildings with research; wolves branch has no resistance read. The in-game research description only promises "fırtınaya iki kat dayanıklı" so players are not misled; only the data comment is.
- **Verdict:** intentional simplification + stale comment. **Fix:** fix the comment or apply resistance to wolf damage.

### PROG-04 — "Kasaba Bilgeliği" (guestBook.wisdom) is accumulated and shown but nothing reads it
- **Category:** Fake functionality (cosmetic counter) · **Status:** Verified (grep: writers GuestSystem.js:416,425; readers only ui/components/GuestPanel.js:45) · **Severity:** Low
- **Description:** the Yaşlı Seyyah (storyteller) adds `wisdomPerMinute` per listening child; the real effect (scholarship XP, GuestSystem.js:410-412) works, the "wisdom points" are purely a score. Classification: intentional simplification (a vanity counter) — only a problem if the UI promises a benefit; the panel only labels it "Kasaba Bilgeliği".

### PROG-05 — Doctrine choice is silent, permanent and locks half of research/decrees; two research items (herbalism, gears) choose it without saying so in their text
- **Category:** Balance / UX trap (documented design, 28.4) · **Status:** Verified · **Severity:** Low
- **Location:** src/data/research.js (`gears`->industry, `herbalism`->agrarian, `cropRotation`->agrarian, `tradeLaw`->commerce), src/systems/Doctrine.js:41-46 `doctrineGate`, ResearchSystem.js:72 `start`.
- **Evidence:** `prog-reach.mjs`: bot starting `gears` first got `doctrine:chosen industry` at G3; afterwards `herbalism`, `cropRotation`, `tradeLaw` and civic `tradeCharter` are permanently locked ("Doktrin kilitli"). Only `cropRotation`/`tradeLaw` descriptions say "SEÇER"; `gears`/`herbalism` descriptions do not (the UI does add a doctrine tag line: BuildingPanel.js:1031). Not a bug (CHANGELOG 28.4 design), noted because 3 of 6 research items + 2 of 4 decrees become unreachable after the first pick and a player cannot change it.

### PROG-06 — Winter Trial ("lose nobody") only compares head-count
- **Category:** Logic quirk · **Status:** Verified (code) · **Severity:** Low
- **Location:** src/systems/MilestoneSystem.js:178 `const kept = this.state.characters.length >= startPopulation`. Births/immigrants during winter hide deaths or departures, so the hedef can be earned although someone was lost, and (inverse) is only evaluated at the season change. No gameplay damage; the milestone has no reward.

## 3. Declared effects vs. readers (Q1): table
Legend: Real = a rule reads it; runtime = proven by audit script. All data keys were grepped for a reader.

| item | declared effect | applied where | verdict |
|---|---|---|---|
| research gears | +20% lumber/quarry/iron/mill | BehaviorSystem.js:736 (`researchProductionMultiplier`); runtime stone 104 -> 124 | Real |
| research architecture | build speed x1.35; storm damage /2 | BehaviorSystem.js:710; DilemmaSystem.js:497; runtime storm dmg 1.93 -> 0.64 | Real (wolves excluded: PROG-03) |
| research herbalism | heal x2, vigor 24h | Brain.js:776, BehaviorSystem.js:739, HealthSystem.js:136 | Real |
| research insulation | house heating x0.75 | HeatingSystem.js:22,41,55 | Real |
| research cropRotation | garden +10% | same path as gears (BehaviorSystem.js:736) | Real |
| research tradeLaw | export +10% | HarborSystem.js:401 | Real |
| doctrine industry | quarry/iron x2, workshop/loom/brewery x1.2, aesthetic x0.92 | BehaviorSystem.js:738 (runtime stone 208 = x2.0); Landscape.js:81 | Real |
| doctrine agrarian | garden 1.3, mill 1.4, quarry/iron 0.8, silo +50% | BehaviorSystem.js:738 (runtime stone 83 = x0.8); Granary.js:51 | Real |
| doctrine commerce | contract x1.3, export x1.25, levy x0.7, garden/lumber 0.9 | TradePost.js:87; HarborSystem.js:401; Crown.js:110; BehaviorSystem.js:738 | Real |
| valley fertileDelta / windyGorge / ancientWeald | production mults + heating | BehaviorSystem.js:738 (runtime quarry 148 vs 104 = 1/0.7); HeatingSystem.js:24,41-43,55-57 | Real |
| civic grandFeast | buff + fun/hunger instant | CivicSystem.js:84-92 + TOWN_BUFFS readers (workSpeed TownStatus.js:292, funDecay NeedsSystem.js:45, happiness TownStatus.js:55) | Real |
| civic storehouse | +150 capacity x2, paving | EconomySystem.js:48 (`civicStorageBonus`), CivicSystem.paveRoads | Real |
| civic craftGuild | xp x1.15, production x1.15 | BehaviorSystem.js:704,717; runtime stone 104 -> 121 | Real |
| civic tradeCharter | levy x0.9 | Crown.js:110 | Real |
| royal peaceFountain / roseGarden / archive | crime x0.85; happiness +2, romance x1.2; research x1.15 | Justice.js:308; TownStatus.js:townHappinessBonus; RelationshipSystem.js:265,280; ResearchSystem.js:161 | Real |
| golden age work +10%, welfare +10%, chime energy, merchant interval, books | | TownStatus.js:40,291; GoldenAgeSystem.js:125; EventSystem.js:268; ResearchSystem.js:161 | Real |
| late game decay x1.3, luxuries -6 each | | NeedsSystem.js:49; TownStatus.js:42 | Real |
| decor woodpile / scarecrow / noticeBoard / bandstand / heroStatue | capacity+heating; garden +8%; petition time; trust+fun; moodlet | EconomySystem.js:20; HeatingSystem.js:41; StructureSystem.js:85; TownDecorSystem.js:57,169,183 | Real |
| TOWN_BUFFS (festival/fair/feast/season/bard/goodwill/...) | workSpeed, funDecay, friendship, romance, buildSpeed, happiness, instantFun | TownStatus.js:292,312; NeedsSystem.js:45; RelationshipSystem.js:240,265; BehaviorSystem.js:710; EventSystem.js:349 (`spices` is a flag read by `spiceWorkMultiplier`) | Real |
| feast healMultiplier, tiers, buffs | | FeastSystem.js:155,120; plan with 0 food -> `symbolic`, nothing taken (runtime) | Real |
| inscriptions (aqueduct, steelCasting, millstone) | garden +15%, iron -20%, bake +15% | StructureSystem.js:81; CraftingSystem.js:140; BehaviorSystem.js:753 | Real |
| weather rain / thunder / mist; seasons | growth, fields, fun decay, structures, health | NeedsSystem.js:42-66, FieldSystem.js:218, StructureSystem.js:203-205 (season factors), NatureSystem.js:27, HealthSystem.js:67 | Real (thunder flash/sound only visual by design) |
| guest bard / collector / storyteller | fun, barter, scholarship xp | GuestSystem.js | Real; `guestBook.wisdom` = Cosmetic (PROG-04) |
| milestones | no reward declared (achievements, "ödülsüz") | MilestoneSystem.js | n/a (nothing promised) |
| dilemma options (13 cards, 45 option applications over 2 seasons, runtime) | buff, fun, recruit, fortify, watchChance, expedition, gold, resources, loyalty, trust, satisfaction, energy, reputation, relation, tag, moodlet, sick, quarantine, leave | DilemmaSystem.js:`apply`/`applyMidgame` handle every effect key found in data | Real, 0 exceptions |
