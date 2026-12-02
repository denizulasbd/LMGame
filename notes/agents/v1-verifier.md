# V1-verifier notebook (adversarial cross-verification)

Scripts (own): audit/verify-v1.mjs (items 1,3,4,5,6,8), audit/verify-v1-sleep.mjs, audit/verify-v1-sleep2.mjs. Output: audit/out/verify/v1-results.json.
Run: LMGAME_URL=http://localhost:8090 node audit/verify-v1.mjs [item...]

## ECO-01 inn meals never emit meal:eaten -- CONFIRMED, severity Medium (agree)
- Code: BehaviorSystem.js:526-549: only `meal`/`homeDinner` branch emits `meal:eaten`; `innMeal` branch (527-534) only decrements building.meals. DietSystem listens only to meal:eaten (DietSystem.js:17). No other emitter (grep).
- Runtime (verify-v1.mjs item 1, seed 42, inn + 3 cabins, 3 game days): innMeal entered 16, meal:eaten 12 (all by activity `meal`, 0 by innMeal). So ~57% of table meals were invisible to c.diet / state.diet. Readers that matter: consumeFood history (BehaviorSystem:541), MoodletSystem richTable (277), dietVariety (TownStatus:220, level criterion).
- Refutation attempt failed: nothing else feeds diet for inn food; not documented as intentional.
- Severity Medium: affects a tier criterion and moodlet but never blocks play.

## ECO-05 import/export arbitrage -- CONFIRMED (arithmetic), severity LOW (original Medium too high)
- data/tradePost.js:59-62: wood 15g->30 (export 30g), stone 15g->25 (25g), iron 20g->10 (40g). EXPORT.values data/trade.js:109 (wood 1, stone 1, iron 4). HarborSystem.cargoValue (HarborSystem.js:26) multiplies only by relic/research/doctrine/grand-voyage multipliers; no fee, no market multiplier (the MARKET pazar carpani applies to contracts only, not the harbor).
- Bounds that limit it: stock 3 packs per kind per visit (tradePost.js IMPORTS.stock), a visit every 3-4 days (VISIT.intervalDays) => at most +15 (wood)+10 (stone)*... = about 45+30+60 = 135g profit per visit if all sold, ~35-45 g/day. Import refused if storage full (TradePost.js:113-123 importStatus). Harbor sells only stock above threshold (>=250) or via crate (stock above 100, 40 per resource), so goods must be stockpiled first. Needs harbor + trade post built.
- Verdict: real positive margin, small and capped. Low (balance nit), not an uncapped printing loop.

## NPC-01 demolish during mend refunds upgrade cost -- CONFIRMED, severity Low
- Code: ConstructionSystem.js:515 (demolishRefund) and :632 (demolish) use `building.upgraded || building.project`; `project` is also set for kind `mend`/`repair`/`stage` (startProject :723). Only `upgrade` paid def.upgrade.cost.
- Runtime (verify-v1.mjs item 3, lumberHut, resources 40 so refunds are not clipped by storage cap): mend spent wood4 stone2. Demolish while mending: net +20 wood +15 stone; identical undamaged building: +10 wood +5 stone. Extra = exactly half of def.upgrade.cost (20/20 -> +10/+10). Preview (demolishRefund) shows the same inflated numbers. (quarry spot not placeable in that seed; same code path.)
- Mitigation / why Low: requires a natural damage event (storm/fire/raid) and the player to start a mend then demolish; net gain over plain demolish = +10w +10s minus mend cost (4w 2s) = ~+6w +8s per occurrence. Not farmable on demand.
- Note: audit script npc-construction-edge.mjs T6 was valid (isDamaged setter maps to `damaged`, Building.js:372-377).

## NPC-03 starving sleeper restarts sleep every tick -- CONFIRMED, severity Low (original maybe higher)
- Code: BehaviorSystem.js:921 `if (needs.hunger < 10) return true` ends sleep immediately; Brain bedtime fallback plans sleep again (planSleep Brain.js:~642).
- Runtime (verify-v1-sleep2.mjs, seed 11, 8 residents, no food of any kind, hunger 0, 21:00-24:00): 1379 sleep task starts in 3 game hours (~57 per resident per game hour, ~one every 1-2 ticks); energy still rose 30 -> 34-38 (so rest is not totally lost), no page errors. Daytime run (verify-v1-sleep.mjs): thrash only while the profile's bedtime window is active (56 starts, all in the first hour, none after bedtime ended).
- Scope: only hunger<10 AND no reachable food AND bedtime. That is a starvation state (rare in a run with berry bushes/gardens). Cost: Brain.decide + startPlan ~1400 calls per 3 h for 8 residents, negligible CPU; side effect is event spam (character:woke etc.) and slowed sleep recovery.
- Severity Low.

## PERF-02 EventBus has no per-listener isolation -- CONFIRMED, severity Medium (latent; no known trigger)
- Code: EventBus.js:23-28 plain loop, no try/catch.
- Runtime (verify-v1.mjs item 5): injected throwing listener on time:hour followed by a sentinel: thrower called 6x, sentinel 0x over 6 game hours; the exception propagates from TimeSystem.advanceMinute (TimeSystem.js:78) up to TownScene.update:713 try/catch -> logged "zaman sistemi hata verdi, o kare atlandı" and that frame's `tick` is null so all systems skip update for that frame. Time still advanced (360 min), game did not stop. Direct bus test: listeners a, throw, c -> emit threw, c never ran.
- Mitigating: TownScene wraps sections in safely()/try (34.4) so no crash/freeze; there is no known throwing listener today. Impact is a latent blast radius: any one listener bug silently disables every later listener of that event (every hour for time:hour).
- Severity: Medium (robustness, not a live bug). Lower to Low if the coordinator ranks only live defects.

## SOC-03 Dilemma writes trust.value directly -- CONFIRMED but NO gameplay consequence, severity Low (informational)
- Code: DilemmaSystem.js:427 vs TrustSystem.adjust :91-98 (also updates t.min, emits trust:changed).
- Listeners: `trust:changed` has ZERO listeners anywhere in src/ or tools/ (grep) -- emitted only at TrustSystem.js:97. `state.trust.min` has no reader (only init Citizens.js:185, write TrustSystem:95, serialization). Runtime (item 6): adjust(-20) -> value 40, min 40, event emitted; applyMidgame({trust:-20}) -> value 40, min stays 60, no event. TrustSystem hourly reads value each hour so revolt/lowSince logic is unaffected.
- Verdict: inconsistency/tech debt only; both skipped effects are dead telemetry today. Low.

## PROG-01 / NPC-05 empty town cannot get immigrants -- CONFIRMED, severity Low (reachability very low)
- Code: TownStatus.js:35 townHappiness returns 0 for 0 residents; immigrationStatus requires happiness >= IMMIGRATION.minHappiness (TownStatus:~135); EventSystem.tryImmigration:99 the only automatic spawn path.
- Other paths checked: PopulationSystem.welcomeNewcomers callers = EventSystem.tryImmigration:106 and DilemmaSystem.recruit:450 (a dilemma option; dilemmas need minPopulation 6-14, dilemmas.js requires, DilemmaSystem:146). FamilySystem births need parents. Guests/merchant (GuestSystem, EventSystem:184) are non-resident Characters, require population >= GUEST.minPopulation 3 / festival 3. Expedition returns existing residents. So nothing can repopulate 0.
- Reachability of 0: Desertion keeps EXODUS.core=3 (crown.js:151; DesertionSystem:144-145); fatal accidents keep FATAL.minAble=6 (lifeStages.js:91); only elder natural death (LifecycleSystem.dailyDeaths:122) has no floor, so an all-elder town with no births/immigration could die out. Also the earlier author forced it with lifecycle.die. Practically unreachable while immigration works; Low.

## SAV-04 CrisisSystem.graceUntil after every load -- CONFIRMED, Low (documented intentional)
- Code: CrisisSystem.js:66-69 (comment states it is deliberate; "bu süre kayda girmez"), hourly:130 gates natural fire (:132) and raid warning (:133-137) behind !grace. data/crisis.js:21 graceHours 24.
- Runtime (item 8): fresh scene graceUntil = now+1440 min; at day 15 with nextRaidWarnAt=0: control (grace cleared) warns; right after saveload no warning; after grace cleared warns. Pending raid: state.crisis.raid is serialized (savedRaid present), after load raid still pending and graceUntil = null (crisisActive true), so a raid warning DOES survive reload and still arrives (raidArrives is not grace-gated, :140). Burning buildings likewise null the grace.
- Residual effect: each page refresh/continue gives 24 game hours free of NEW natural fires/raid warnings; a player who reloads at least once per game day would avoid natural crises entirely (save-scum / simple abuse). Fire check is once per day (FIRE.checkHour) so one reload per day suffices. nextRaidWarnAt is saved, so an overdue warning fires right after the grace. Low severity: crisis frequency already adjustable (Huzurlu difficulty), benign design.

## Summary of severity changes
ECO-05 Medium -> Low; NPC-03 stays Low (scope rare); others unchanged; SOC-03/SAV-04 documented as intentional or dead telemetry.
