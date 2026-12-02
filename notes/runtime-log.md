# Runtime log

Environment: Linux container, Node v22.23.5, 4 CPUs, Playwright Chromium preinstalled (headless). No install/build step exists
(plain ES modules, no package.json). Servers: `python3 tools/serve.py` on :8080 (started/stopped by gate) and a dedicated
`python3 tools/serve.py 8090` for audit agents (`LMGAME_URL=http://localhost:8090`).

## 1. Existing test gate — `node tools/sim/gate.mjs --quick` (coordinator, 2026-12-02)
Command: `(time node tools/sim/gate.mjs --quick) > gate-quick.txt 2>&1` → exit code 0. Wall time 3m47s (target ≤ 5 min).
Raw output archived: `audit/out/coord/gate-quick.txt`; per-job logs copied to `audit/out/gate-quick-logs/`.
```
TAMAM cycles: 1/1 · 0 sn
TAMAM tests/29.10-integration.mjs: 14/14 · 6 sn
TAMAM tests/29.5-bonds.mjs: 20/20 · 4 sn
TAMAM tests/29.6-loyalty.mjs: 18/18 · 3 sn
TAMAM tests/29.7-rites.mjs: 18/18 · 7 sn
TAMAM tests/29.8-expression.mjs: 14/14 · 3 sn
TAMAM tests/29.9-card.mjs: 14/14 · 5 sn
TAMAM tests/30.1-first-hour.mjs: 22/22 · 103 sn
TAMAM tests/30.2-stories.mjs: 28/28 · 35 sn
TAMAM tests/30.3-weight.mjs: 28/28 · 18 sn
TAMAM tests/30.4a-generations.mjs: 23/23 · 16 sn
TAMAM tests/30.4b-midgame.mjs: 28/28 · 8 sn
TAMAM tests/30.6-flow.mjs: 30/30 · 19 sn
TAMAM tests/31-decor.mjs: 27/27 · 7 sn
TAMAM tests/32.1-crime.mjs: 28/28 · 4 sn
TAMAM tests/32.2-court.mjs: 34/34 · 4 sn
TAMAM tests/32.3-renown.mjs: 38/38 · 7 sn
TAMAM tests/32.4-university.mjs: 40/40 · 18 sn
TAMAM tests/32.5-clubs.mjs: 53/53 · 44 sn
TAMAM tests/32.6a-fixes.mjs: 20/20 · 13 sn
TAMAM tests/32.6b-integration.mjs: 62/62 · 108 sn
TAMAM tests/32.6b-late.mjs: 24/24 · 4 sn
TAMAM tests/32.7-save-safety.mjs: 21/21 · 34 sn
TAMAM tests/33.0-fixes.mjs: 5/5 · 4 sn
TAMAM tests/33.1-cast.mjs: 43/43 · 42 sn
TAMAM tests/34.1-map.mjs: 40/40 · 7 sn
TAMAM tests/34.2-parcels.mjs: 56/56 · 10 sn
TAMAM tests/34.3-clearing.mjs: 46/46 · 9 sn
TAMAM tests/34.3b-negative.mjs: 5/5 · 7 sn
TAMAM tests/34.4-move.mjs: 62/62 · 9 sn
TAMAM tests/34.4-safety.mjs: 22/22 · 5 sn
TAMAM tests/35.0-goods.mjs: 26/26 · 7 sn
TAMAM tests/35.1-diet.mjs: 24/24 · 12 sn
TAMAM tests/35.2-herds.mjs: 41/41 · 18 sn
TAMAM tests/35.3-dairy.mjs: 26/26 · 14 sn
TAMAM tests/35.4-field.mjs: 18/18 · 11 sn
TAMAM tests/35.5-orchard.mjs: 18/18 · 9 sn
TAMAM tests/35.6-winery.mjs: 13/13 · 7 sn
TAMAM tests/35.7-butcher.mjs: 19/19 · 10 sn
TAMAM compat --sample: 654/654 · 102 sn

real	3m47.257s
user	1m10.228s
sys	0m30.549s
```
**Observation (→ finding COORD-01):** the summary is missing two lines — the autopilot smoke job ("duman autopilot 42 × 15 gün")
and the final verdict line ("KAPI YEŞİL/KIRMIZI"). 41 jobs+verdict lines exceed the hard cap `lines.slice(0, 40)` in
`tools/sim/gate.mjs:~94`. The autopilot log itself (`audit/out/gate-quick-logs/duman_autopilot_42_15_g_n.log`) ends with
`bekçi: 360 örnek · takılma 0 · kopuk referans 0 ...` and `Sayfa hataları: yok` → it passed; exit code 0 is still correct.

Notable numbers from the 15-day autopilot smoke (seed 42): population 30, min food per capita 0.9 (avg 11), 20 "critical food"
hours, 71 food spoiled, satisfaction avg 37.2 with 8/30 "crushed", 4 crimes all motivated by poverty, 0 trade post, 0 clubs,
0 university — autopilot does not exercise late-game content (expected for 15 days).

## 2. Coordinator smoke play — `LMGAME_URL=http://localhost:8090 node audit/coord-play.mjs`
Real game loop (requestAnimationFrame) running, keyboard input. Raw output `audit/out/coord/play.txt`, screenshots
`audit/out/coord/01-title.png … 04-after-E-goods.png`.
```
title screen: {"attract":true,"buttons":["Serinsu Mezrası","❚❚","1x","2x","4x","Mallar","Sakin→","%50Sadık▬","Olaylar ▾ (0)","6◂","?","▸"]}
time before/after 5 s real at speed3: {"t0":[1,6,3,1],"t1":[1,7,27,4]}
paused? true minute moved while paused: false
first character: {"name":"Sude","x":800,"y":606}
approx fps (headless, 5 s): 13.4
state: {"day":1,"pop":6,"res":{"wood":30,"stone":20,"food":25,...,"gold":0}}
console errors/warnings: 0 []
```
- Speed key 3 → 4x: 5 s real advanced 84 game minutes (expected 5 × 4 / 0.25 = 80; +4 from frame accumulation) ✔.
- Space pauses; game clock did not move during 2 s pause ✔.
- Title (attract) mode shows the HUD of a background town; new game via `?seed=42` loads; 0 console errors.
- Headless FPS 13.4 is software-rendered Chromium without GPU — NOT representative of player FPS (see coverage-gaps).
- Screenshot `02-town.png`: town renders (plaza, fountain, cabin, residents list, HUD, build bar, tip card).

## 3. Subagent runs
Each subagent records its own commands and raw outputs in `notes/agents/<name>.md`; H3-runner ran compat --all, autopilot
3 seeds × 30 days and audit.mjs (see `notes/agents/h3-runner.md`, logs `audit/out/run/`). Summary added below after they finish.

### H3-runner long runs (raw logs `audit/out/run/`, details `notes/agents/h3-runner.md`)
| Command (LMGAME_URL=:8090) | Result | Time |
|---|---|---|
| `node tools/sim/cycles.mjs` | PASS, 2 allowed cycle sets, 0 unexpected | 0.4 s |
| `node tools/sim/compat.mjs --all` | PASS 2042/2042 | 4 min 19 s |
| `node tools/sim/autopilot.mjs 42 30` | PASS, monitor: stuck 0, broken refs 0, overfull homes 0, idle workplaces 0; no page errors | 6 min 57 s |
| `node tools/sim/autopilot.mjs 7 30` | PASS, no page errors | 2 min 35 s |
| `node tools/sim/autopilot.mjs 101 30` | PASS, no page errors | 2 min 30 s |
| `node tools/sim/audit.mjs` | PASS 169/169 | 1 min 10 s |
End states (30 days, 3 seeds): town tier 4, welfare 88-92, population 42-45, 0-2 old-age deaths, no starvation deaths.
Early food dips: seed 42 G3 10 food / 8 people; seed 101 G17 7 food / 33 residents, recovered by G20 (H3-01, Low).
