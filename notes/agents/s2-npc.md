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
