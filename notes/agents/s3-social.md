# S3-social notebook (social / emotional / civic / justice layer)

## 1. Scope & method
- Read: _brief.md, CLAUDE.md context, Moodlets.js/MoodletSystem (partial), Wants/Evolution/Loyalty/Chemistry/Bonds/Heirloom/Grandmaster/Venerable/Temperament headers, CourtSystem.decide/applyBand, Renown data, StatsSystem, MemorySystem header, data/*.js.
- Method: grep every per-character field (`.drive .satisfaction .loyalty .moodlets .mood ...`) for readers outside the owning file; scan every key of data/{moodlets,wants,evolution,loyalty,rites,chemistry,clubs,university,justice,renown,social,temperament,lineage,heirloom,bonds,apprenticeship,lifeStages,skills,...}.js for use anywhere in non-data code (`audit/out/soc/keyscan.py`).
- Scripts: `audit/soc-growth.mjs` (size growth), `audit/soc-influence.mjs` (perturb vs control, same seed). Outputs in `audit/out/soc/`.
- Commands: `LMGAME_URL=http://localhost:8090 node audit/soc-growth.mjs 7 30`; `... node audit/soc-influence.mjs 7 4`.
