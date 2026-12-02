# Coverage gaps (what was NOT tested / verified)

Updated by the coordinator from each agent's "Not covered" section.

## Environment limits
- Real-GPU rendering performance: only headless software Chromium is available (13.4 FPS measured, not representative).
  Render-cost numbers from S6 are relative (CPU ms per frame), not player FPS.
- Audio (`SoundEngine`, `AudioSystem`): headless Chromium has no audible output; only code-level review possible.
- Real browsers other than Chromium (Safari/Firefox, mobile) and real localStorage quota behaviour per browser: not tested.
- Long play sessions beyond 30 game days (project rule: at most 3 seeds × 30 days for long measurements).
- Human-feel aspects (readability of Turkish texts, fun) — out of scope.

## From S3-social
- Social-array growth measured only at population 6 (30 days); not at 30-120 residents.
- Satisfaction-tier effect size (±5 %) not distinguishable at runtime; code path verified only.
- Rites / Lineage / Apprenticeship / Evolution internals reviewed at reader level only; heirloom/club/university effect sizes not measured.
- 2 console errors in forced-chemistry scenarios (`audit/soc-influence.mjs` chem_neg/chem_pos) not investigated; likely caused by the test's synthetic writes.

## From S1-economy
- FieldSystem crop maths, VintageSystem, Luxury*, TownStatus tier thresholds: code-level skim only.
- Late chains (wine, cloth, fruit, vegetables) never started within 26 scripted days → their balance is not runtime-proven.

## From S5-progression
- StoryDirector / StoryCards / Guide content not reviewed.
- 4 of 13 dilemma cards (neighborFeud, census, plagueRumor, lostChild) not option-tested in isolation (neighborFeud fired in 30-day run).
- Garden/lumber multipliers proven only through the shared production path (quarry A/B), not separately.

## From S2-npc
- FamilySystem birth balance beyond autopilot aggregates; Expansion.js; guests/visitors' pathing; runs > 20 days; frame time at 30+ characters (S6 covers profile up to 120).
