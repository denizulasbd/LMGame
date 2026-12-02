# S5-progression notebook (time / world events / progression / rules-changing features)

## 1. Scope & method
- Read: data/research.js, doctrines.js, valley.js, town.js (TOWN_TIERS, TOWN_BUFFS, CIVIC_PROJECTS), crisis.js, dilemmas.js, weather.js, seasons.js, goldenAge.js, lateGame.js, townDecor.js, parcels.js, guest.js, feast.js, festivals.js, exploration.js, milestones.js;
  systems ResearchSystem, Doctrine, Valley, CivicSystem, TownLevelSystem, TownStatus (tiers/buffs), Crisis(+System), DilemmaSystem, ExpeditionSystem, Exploration, WeatherSystem, EventSystem (immigration/merchant), GoldenAge, RoyalEffects, MilestoneSystem, FeastSystem, HeatingSystem, LateGame, ParcelMarket/System, TownDecor(+System).
- Method: for every declared effect, grep for the READER (who consumes the value) and confirm it feeds a rule (production, needs, money, population, success chance).
- Scripts (all `LMGAME_URL=http://localhost:8090 node audit/<f>.mjs`):
  - `audit/prog-reach.mjs [seed] [days]` rich town, instant build + instant upgrades, logs tier-ups / milestones / research / events (output `audit/out/prog/reach-<seed>.json`).
  - `audit/prog-effects.mjs [days]` A/B runs (same seed) toggling research / doctrine / valley / civic and measuring produced resources; Monte-Carlo for fire (well, difficulty) and storm damage (architecture) (`audit/out/prog/effects.txt|json`).
  - `audit/prog-edge.mjs` edge cases: pause, parcel without gold, feast with 0 food, research/decree without resources, every dilemma option, expedition member death, population 0 immigration (`audit/out/prog/edge.json`).
