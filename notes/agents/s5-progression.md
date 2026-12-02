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
