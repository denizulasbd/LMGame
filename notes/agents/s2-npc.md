# S2-npc notebook (NPC AI, needs, movement, jobs, construction, population)

## 1. Scope & method
Scripts (all `LMGAME_URL=http://localhost:8090 node audit/<f>`): `npc-stuck.mjs` (N-day idle run, hourly per-character sampling), `npc-levent.mjs` (stuck-flag drill-down), `npc-construction-edge.mjs` (place/cancel/demolish edge cases).
Files read so far: NeedsSystem, MovementSystem, LifecycleSystem, PopulationSystem, HealthSystem, JobSystem, ConstructionSystem (placeSite/demolish/projects), DesertionSystem (head), Brain.decide, BehaviorSystem (head).

## 2. Findings

### NPC-01 Mend-project demolish refunds an upgrade that was never bought
- **Category:** Logic bug (resource exploit) · **Status:** Verified (runtime, `audit/npc-construction-edge.mjs` T6) · **Severity:** Medium
- **Location:** `src/systems/ConstructionSystem.js:~625` (`demolish`): `if (def.upgrade && (building.upgraded || building.project)) this.economy.refund(def.upgrade.cost, 0.5)`; also `demolishRefund` (~512) preview has same condition.
- **Description:** `building.project` is truthy for ANY project kind ('mend', 'repair', 'stage'), not only 'upgrade'. A damaged lumberHut (cost 20w/10s, upgrade 20w/20s) with a 'mend' project (paid 4w/2s) is demolished: refund = 50% build + 50% upgrade cost although no upgrade was paid.
- **Evidence:** T6 output: `spent {wood:-4,stone:-2}`, `net {wood:+10, stone:+10}` (capped by 100 depot) -> demolishing yields MORE than before the repair was started.
- **Repro:** place lumberHut, set `isDamaged=true`, `construction.startProject(b)`, `construction.demolish(b)`.
- **Impact:** free resources for any building with `upgrade` after storm/fire damage (player can repeat after each damage). Small but wrong; preview text in UI shows same wrong refund.
- **Fix:** condition `building.upgraded || building.project?.kind === 'upgrade'`.

### NPC-02 cancelProject refunds the wrong spec when kind changed after start
- **Category:** Logic bug · **Status:** Verified (T7) · **Severity:** Low
- **Location:** `ConstructionSystem.js:~741 cancelProject`: `const spec = this.projectFor(building).spec` recomputed live instead of using `building.project.kind`.
- **Evidence:** upgrade project started (spent 20w/20s), building then damaged (`isDamaged=true`), cancel -> refund based on mend spec: net -16w/-18s (should be -0 at progress 0, full refund). Also `projectFor()` can return null -> TypeError if building became upgraded/undamaged mid-way (not reproduced).
- **Fix:** store `cost` in `building.project` at start (and use it in cancel/demolish).

### NPC-03 Starving sleeper restarts its sleep task every tick (task churn, `character:woke` spam)
- **Category:** Logic bug / Performance · **Status:** Verified (runtime `audit/npc-decide-churn.mjs starve`, `audit/npc-sleep-thrash.mjs`) · **Severity:** Medium
- **Location:** `BehaviorSystem.js:921` `isFinished`: `if (task.activity==='sleep' && needs.hunger < 10) return true; // açlıktan uyanır` vs `Brain.js:~200` (bedtime / low energy -> `planSleep`) which runs BEFORE any food check can fail through: when `planEat`/`planSnack` return null (no food, no berries) the brain falls through to `planSleep` again.
- **Description:** hunger < 10 + no food reachable + (bedtime or energy below threshold): sleep starts, `perform()` applies one tick of sleep effects, `isFinished` returns true, `endTask`, next tick `decide()` returns sleep again. Loop at 60 Hz per hungry character. Each non-nap iteration emits `character:woke` (MemorySystem rolls RNG `wakeRecallChance`, MoodletSystem.onWoke applies `cold_wake`/`well_rested` moodlets, FamilySystem.onWoke) and every iteration emits `task:finished`. The comment at Brain.hasUrgentNeed (~l.555) shows the authors already fixed the analogous work-loop; sleep path was missed.
- **Evidence:** 24 game h, food 0 and all bushes removed: `planCounts {"sleep":5492,...}` for 5400 ticks (normal town: `"sleep":8`); `decides 5576` vs `99` normal. 12 h: `woke 57, task:finished 121` all from one character (Figen). NONE samples 12% vs 3% normal.
- **Observed vs expected:** starving sleeper should either sleep through (hunger wake only if food exists) or do something else; instead decide/start/end every tick, sleep at ~half effective rate, event + RNG spam (also shifts the shared RNG stream).
- **Repro:** `node audit/npc-decide-churn.mjs starve`.
- **Impact:** CPU (Brain.decide + planEat path searches per tick when food partially exists), event spam, moodlet noise during famine (exactly when game is stressed).
- **Fix:** in `isFinished` wake on hunger only if `this.brain.canEat()`; or make decide skip sleep when the same-tick wake would trigger.

### NPC-04 Starvation is never lethal and has almost no consequence (design gap; intentional simplification)
- **Category:** Missing/disconnected system (Balance) · **Status:** Verified (`audit/npc-starvation2.mjs`) · **Severity:** Low (design decision, tone is "sakin, sıcak")
- **Evidence:** all berry bushes removed, all food 0, hunger 0 for 10 game days: `deaths 0, left 0, pop 6`, only `ill` 2-6 chars at a time (exposure -> mild illness, `HealthSystem.js:77`), trust ~57-79. Only deaths in the game are age (`LifecycleSystem.dailyDeaths`, elders only) and fire/raid/expedition accidents (`life:fatalAccident`). Hunger need drives: eat decision, `hangry` moodlet, exposure, crime motivation, trust. 
- **Classification:** intentional simplification (no violence/death theme, CLAUDE.md "Oyunun ruhu"); but "0 food" has no stake, which weakens the food economy as a pressure mechanic. Report as a design note, not a bug.

### NPC-05 Zero population is a dead end (no rescue immigration, no game-over)
- **Category:** Logic bug (soft-lock) · **Status:** Strong suspicion for natural path; runtime-proven for state itself (`audit/npc-zeropop.mjs`) · **Severity:** Low
- **Evidence:** killing all 6 residents via `lifecycle.die`: 6 days later pop 0, food 90 untouched, trust drops 65 -> 0 (nobody to trust), no immigrants, no page errors, no game-over screen. Immigration requires happiness >= 55 (`IMMIGRATION.minHappiness`) and trust blocks arrivals (`DesertionSystem` header). Natural path is unlikely: exodus keeps >= `EXODUS.core` 3, accidents need `FATAL.minAble` 6 able adults; but old-age death has no floor (`die()` for elders only), e.g. a town of 3 elders.
- **Fix:** floor on elder deaths or a guaranteed "refugees" arrival when pop < 2.

### NPC-06 Seasonal festival (9 h) is non-interruptible: hunger 0 / energy ~3 inside the festival
- **Category:** Balance · **Status:** Verified (`audit/npc-stuck2.mjs 21 12`, flags at hour 0 on G5/G9/G13) · **Severity:** Low
- **Location:** `Brain.decide` festival branch checks `needs.energy > FESTIVAL_MIN_ENERGY (12)` only on entry; `INTERRUPTIBLE_KINDS` (`BehaviorSystem.js:~55`) excludes 'festival'; `data/festivals.js` startHour 15 / endHour 24.
- **Evidence:** Rabia/Gökhan/Alper hunger 0, Efe energy 3 still performing `festival` at 00:00 after 8 h at the same tile. Not lethal (see NPC-04), but all work stops for 9 h each season and needs run to the floor.

### NPC-07 Stale tooling check: `lifespanMissing` expects 80-90 but lifespans are 67-75
- **Category:** Improvement (tooling) · **Status:** Verified · **Severity:** Low
- `tools/sim/monitor.mjs:888` `!(c.lifespan >= 80 && c.lifespan <= 90)` vs `data/lifeStages.js:89 LIFESPAN {min:67,max:75}`; autopilot prints `ömrü atanmamış 31` of 31 in `audit/out/npc/auto42.txt` every run -> the 28.3 guard is blind.

### NPC-08 Resident decisions still contain pure chance rolls (vs CLAUDE.md "no added luck")
- **Category:** Improvement / rule conformity · **Status:** Verified by code · **Severity:** Low (judgment call)
- `Brain.js:234` break roll `rng.next() >= profile.work.breakChance` (probability from trait), `:980` `GAZEBO_INVITE_CHANCE`, `:1439` `DATING.chance / partnerChance` (dates are a coin flip once relationship is high), `:1353` inn/fountain order `< 0.45`, `:1368` tree vs river `< 0.6`, `:1138` `rng.weighted(options)` for leisure with personality weights. Most are personality-weighted (acceptable under the rule), but 980/1353/1368/1439 are flat probabilities not derived from personality. Documented as intentional history (break roll "zar yine atılır" to keep stream order).

### NPC-09 Refunds are silently truncated by depot capacity; linear id lookups
- **Category:** Logic bug (minor) / Performance · **Status:** Verified (T8 in construction-edge: wood at cap 100, cancel of 25-wood site returned 0) · **Severity:** Low
- `EconomySystem.refund -> add` clamps to `limit - current`; if production refills the depot while the site is under construction the refund is lost without message.
- `World.getBuilding/getCharacter/getResidents` are `Array.find/filter` (World.js:217,381,385) called per character per tick via `isTargetValid`; measured whole frame 0.42 ms with 6 chars / 69 buildings / 593 jobs (`audit/npc-perf.mjs`) so not a hotspot yet; will scale O(chars x buildings) at 30+ chars.

## 3. Areas reviewed and found OK
- Construction: place with 0 resources rejected without spend (T2); instant cancel refunds 100% and removes job (T1); half-built cancel refunds 50% (13/5 of 25/10), job removed, assignees' tasks cleared within 2 ticks, no stale job/building task refs after 1 h (T3); occupied home demolish blocked with named residents (T4); demolishing workplace while worker performing: worker released, `workplaceId` nulled via `building:removed`, refund 10/5 (T5); building over a standing character moves it out (T9); place/demolish while paused raises no error (T10).
- Site clearing self-heals (`ClearingSystem.reopen` every 30 game min; load path consistent via `World.addBuilding`).
- Pathing: `startPlan` handles unreachable goals (fallback `planWait`); `onTilesBlocked` evicts characters from new footprints; A* uses stamped shared buffers. Unreachable-goal flood is bounded by `maxIterations`.
- NPC stuck test: 10 idle days (seed 42): 0 true stuck (the single "stuck" flag was the decision-dialog time pause, not an NPC bug); 12 days developed town (seed 21): only festival flags; autopilot 20 days: `bekçi: takılma 0, kopuk referans 0, bekleyen iş 0`, pop 6 -> 31, 1 death, 1 birth, no page errors.
- Needs drive state: hunger<thr -> eat restores; energy -> sleep restores to 98 (`audit/npc-starvation.mjs`, `npc-needs-profile.mjs`). Fun/social rarely drop under thresholds (mean 93/89), fun has no individual decision hook, only aggregates into town happiness (TownStatus.js:78): by design.
- Aging: elders die at lifespan 67-75 (swiftAging 4 days/age), removal cleans refs (`removeResident`); no page errors when all residents die.
- Animals: wildlife/pets have no needs, never die (ambient only; intentional).
- Home door tiles cannot be sealed by placement (`audit/npc-homeblock.mjs`: doors stay reachable).

## 4. Not covered / could not verify
- FamilySystem birth/marriage balance beyond autopilot numbers; Clearing/Structure internals line-by-line; GuestSystem/visitors; Expansion.js parcel unlocking; long-run (>20 day) population caps; HerdSystem (livestock) not in scope; real-browser frame time at 30+ characters.

## 5. Final summary
- No genuine NPC dead-ends found in 3 runs; agents eat, sleep, work; needs decisions change state.
- Most important: NPC-03 (sleep task thrash when starving) and NPC-01 (mend-project demolish refunds un-bought upgrade).
- Starvation is non-lethal by design: 10 days at 0 food = 0 deaths (NPC-04).
- Zero population is an unrecoverable dead-end but unlikely to occur naturally (NPC-05).
- Construction cancel/demolish paths are robust (refunds, jobs, workers released); only refund-accounting edge cases found (NPC-01/02/09).
- Performance of scoped systems fine at current scale; id lookups are linear.
- Tool bug: autopilot `ömrü atanmamış` check stale (NPC-07).
