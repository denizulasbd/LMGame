# S3-social notebook (social / emotional / civic / justice layer)

## 1. Scope & method
- Read: _brief.md, CLAUDE.md context, Moodlets.js/MoodletSystem (partial), Wants/Evolution/Loyalty/Chemistry/Bonds/Heirloom/Grandmaster/Venerable/Temperament headers, CourtSystem.decide/applyBand, Renown data, StatsSystem, MemorySystem header, data/*.js.
- Method: grep every per-character field (`.drive .satisfaction .loyalty .moodlets .mood ...`) for readers outside the owning file; scan every key of data/{moodlets,wants,evolution,loyalty,rites,chemistry,clubs,university,justice,renown,social,temperament,lineage,heirloom,bonds,apprenticeship,lifeStages,skills,...}.js for use anywhere in non-data code (`audit/out/soc/keyscan.py`).
- Scripts: `audit/soc-growth.mjs` (size growth), `audit/soc-influence.mjs` (perturb vs control, same seed). Outputs in `audit/out/soc/`.
- Commands: `LMGAME_URL=http://localhost:8090 node audit/soc-growth.mjs 7 30`; `... node audit/soc-influence.mjs 7 4`.

## 2. Findings
### SOC-01 Dead data constants (Low, Verified, technical debt)
data/moodlets.js MOOD_RULES.proudTraits (L84; code hardcodes 'hardworking'/'ambitious' in MoodletSystem.js:189-190), MOOD_RULES.grieveVenues (L123), data/justice.js COURT.serviceFun (L302; real effect lives in activities.js publicService effects.fun), MOTIVES, BAND_HINTS, data/lineage.js NEW_HOME, data/social.js reconcilePerDay (SocialSystem.js:220 hardcodes 1 per day). Scan: audit/out/soc/keyscan.py. Impact: edits to these numbers do nothing (maintainability).
### SOC-02 heirloom.archive unbounded in-session (Low, Strong suspicion)
HeirloomSystem.js:149 pushes with no cap; only trimmed to 12 on load (Heirloom.js:65). Few entries, negligible.
### SOC-03 Dilemma trust effect bypasses TrustSystem (Low, Verified)
DilemmaSystem.js:~430 writes st.trust.value directly: trust.min not updated, no 'trust:changed' event.
### SOC-04 Caveat for perturbation testing (info)
Same-seed control run is bit-identical (ctl==ctl2), but any perturbation changes RNG path; loyalty_max gave xp -6.8% vs control despite workMul +6% (butterfly noise ~5-10%). Only large effects are provable in 4-day runs.

## 3. Mechanic table (reader audit; verdicts)
Mechanic | written | readers | rules changed? | verdict
Moodlets/c.mood | Moodlets.js recomputeMood:152, MoodletSystem | BehaviorSystem:702/717/930 (work, xp), MovementSystem:27, NeedsSystem:88-90, ConflictSystem:110, Brain:150-1121, LandscapeSystem:141, CraftsmanshipSystem:78 | yes | Real (runtime: mood_good xp +22%, mood_bad xp -73%, res -73%)
Loyalty | LoyaltySystem.adjust:70 | recomputeMood via levelEffects (work 0.85-1.06, quarrel), TrustSystem:120 (bitter share erodes trust), riot leader, desertion order, Justice risk | yes | Real (loyalty_min: xp -22%, trust 100->49)
Trust | TrustSystem.adjust:91 | Brain:225 riot, DesertionSystem:63, Justice:242, Crown:170, Renown | yes | Real
Wants/Fears (c.drive) | WantSystem, Wants.recomputeDrive:359 | Brain:200-1579, JobSystem:313 (ownCraft) | yes | Real
Satisfaction | WantSystem | Moodlets.recomputeMood (tier effects), Midgame, Dilemma | yes | Real
Chemistry | ChemistrySystem | ConflictSystem:105, RelationshipSystem:183-263, MoodletSystem:435, Bonds:20, Brain:1577 | yes | Real
Bonds | BondSystem | JobSystem:320 crewBond, moodlets | yes | Real
Evolution (deepTraits/growth) | EvolutionSystem | TraitProfile deepBlock (via Character.buildProfile) | yes (traits) | Real
Temperament/quirkOrigin | TemperamentSystem | BehaviorSystem, Brain, PetitionSystem; quirkOrigin read only in UI+TemperamentSystem | partial | Real (origin label itself cosmetic)
Petitions | PetitionSystem | trust/loyalty/fun deltas | yes | Real
Crime/Court | CrimeSystem, CourtSystem.decide:217 | Justice risk factors, service/ban/exile/fine, loyalty, trust, impunity | yes | Real (all sentence buttons change state)
Renown/Crown reputation | RenownSystem, Crown | immigration (TownStatus:128), levy, grants | yes | Real
Clubs/University | ClubSystem/UniversitySystem | crime risk factors (Clubs:295, University:159-162), xp x1.15, renown | yes (small) | Real
Heirloom pride | HeirloomSystem | NeedsSystem:85 fun decay x0.9 | tiny | Real but weak
Grandmaster | ApprenticeshipSystem | CraftingSystem:175, BehaviorSystem:859 free batches, masterwork x2 | yes | Real
Venerable | LifecycleSystem:94 | population quota, FamilySystem, Justice | yes | Real
Memories | MemorySystem (cap 40) | nostalgia recall boosts fun/social; Heirloom kind | minor | Partial
Rites | RiteSystem | moodlets + loyalty (condolence 5, gift 10) | yes | Real
Journal/LifeStory/StatsSystem | - | UI/text only (history capped 64, journal 200) | no | Cosmetic by design
Dilemma effects | DilemmaSystem.applyMidgame | all effect keys handled | yes | Real

## 3b. Areas OK
Stale refs: removeResident (DesertionSystem:190-250) purges relationships (both maps), petitions, rioters, rites, gossip; pruneRelations after death. Div-by-zero guarded (Renown.js:100, Clubs:328, University:184, TownStatus:36/76, Justice:517). Clamps: loyalty +-100, trust 0-100. Growth (audit/soc-growth.mjs seed 7, 30d, pop 6): save 34KB -> 88KB, journal capped 200, memories 22 (cap 40), moodlets <=5, relationships <= pop, wantLog 8 (cap), 0 stale ids.
## 4. Not covered
Influence run (soc-influence.mjs) incomplete: satis_0/100, chem_neg/pos, trust_0/100, wants_off, memories/relations wipe not finished (runs ~3 min each on loaded machine; rerun: node audit/soc-influence.mjs 7 4 satis_0,chem_neg). Growth tested with pop 6 only (placed buildings did not raise population). Rites/Lineage/Apprenticeship/Evolution internals read only at header level.
## 5. Summary
Social layer is overwhelmingly Real; no write-only mechanic found. Only dead constants and minor bypasses.
