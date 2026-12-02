# Shared brief for all audit subagents (written by the coordinator)

## Project in one paragraph
LMGame ("Pikselköy"): browser pixel-art town-management / life sim. Plain HTML + ES modules, no build, no deps.
~73k lines JS in `src/` (systems 30k, art 12k, data 10k, ui 8.5k). Turkish code comments and UI text.
Entry `src/main.js` → `src/core/Game.js` (fixed-step `GameLoop`, 60 ticks/s) → `src/scenes/TownScene.js` builds ~90 systems
(lines ~200-400). Only systems in `this.systems` (TownScene.js ~353-399) get `update(tick)`; the rest are event-driven
(EventBus `src/core/EventBus.js`, `game.events.on/emit`). Time: `src/systems/TimeSystem.js` (emits `time:hour`, `time:newDay`,
`time:seasonChanged`). State: `src/state/GameState.js` (serialize/restore, SAVE_VERSION 42), `src/state/SaveManager.js`.
Feature switches: `src/systems/Engines.js`. Project rules: `CLAUDE.md`. History: `docs/CHANGELOG.md`.

## Runtime harness (use it — runtime evidence is worth far more than reading)
- A static server is ALREADY running at `http://localhost:8090`. Do NOT start/stop servers on 8080 or 8090.
  Always run Node scripts with `LMGAME_URL=http://localhost:8090`.
- `tools/sim/lib.mjs` → `openGame({ seed, life, enginesOff, storage })` launches headless Chromium (Playwright preinstalled; do not
  install it), pauses the real loop and installs `window.sim`: `sim.step(n)` (225 steps = 1 game hour at 4x), `sim.give({...})`,
  `sim.place(type, {instant})`, `sim.findSpot`, `sim.log`. `window.game` is the Game; `game.scenes.current` is TownScene
  (`.world`, `.economy`, `.jobs`, `.construction`, every system as a field). `game.state` is GameState.
- Example pattern: `tools/sim/tests/_template.mjs`. Existing tools: `tools/sim/autopilot.mjs` (AI player, `node autopilot.mjs <seed> <days> --quiet`),
  `audit.mjs`, `stress.mjs`, `compat.mjs`, `monitor.mjs`.
- Machine has 4 CPUs shared by ~9 agents: keep simulations modest (≤ 30 game days per run, ≤ 3 seeds), and never run `gate.mjs --full`.

## Hard rules
1. DO NOT modify anything in `src/`, `tools/`, `docs/`, `styles/`, `assets/`, `index.html`, `CLAUDE.md`, `README.md`. Read-only audit.
2. You may write ONLY: your notebook `notes/agents/<your-name>.md`, and scripts `audit/<your-prefix>-*.mjs` (+ outputs under
   `audit/out/<your-prefix>/`). Never delete anything in `audit/`. Scripts must be re-runnable: `LMGAME_URL=http://localhost:8090 node audit/<file>.mjs`.
   Import the harness with `import { openGame } from '../tools/sim/lib.mjs';`.
3. Temporary scratch files: only under your own audit/out folder. Nothing in /tmp beyond what tools create by themselves.
4. Do not git commit/push.
5. Update your notebook AS YOU GO (after each finding), not only at the end — context may be lost.

## Evidence standard
- **Verified**: proven by code path (cite file:line and the call chain, incl. who writes AND who reads), data flow, or a reproducible
  `audit/` script whose output you quote.
- **Strong suspicion**: strong code evidence, not runtime-confirmed.
- **Suspicion**: weak evidence. Prefer to upgrade or drop it rather than leave it.
- "A value is computed" ≠ "it matters". For every mechanic ask: who READS it, and does that reader change game rules
  (production, needs, movement, money, population, success chances), or only text/icons? grep for every read site.
- For fake-functionality findings, classify: **intentional simplification** / **technical debt** / **genuinely fake** — with justification.
- Note when a thing is a deliberate design decision documented in CLAUDE.md/CHANGELOG (e.g. "no randomness in resident decisions";
  "determinism not required") — that is not a bug.
- Do not report taste issues. Report provable problems with gameplay/stability/perf/maintainability impact.

## Finding template (one per finding, in your notebook)
- **ID / Title** (ID = your prefix + number, e.g. ECO-03)
- **Category:** Fake functionality · Logic bug · Performance · Missing/disconnected system · Integration · Balance · Save/load · UI-state inconsistency · Runtime · Improvement suggestion
- **Status and justification:** Verified / Strong suspicion / Suspicion — why
- **Severity:** Critical · High · Medium · Low
- **Location:** file:line, class/function
- **Description and technical rationale** (+ simplification / tech debt / genuinely fake when relevant)
- **Evidence:** snippet, call chain, data flow, test output, audit script path
- **Observed vs. expected behavior**
- **Reproduction steps**
- **Impact:** gameplay / stability / performance / maintainability
- **Related systems**
- **Source subagent**
- **Recommended fix / next step**

## Notebook layout
1. Scope & method (files read, scripts written, commands run)
2. Findings (template above)
3. Areas reviewed and found OK (briefly, with evidence) — this matters: it proves coverage
4. Not covered / could not verify (explicit)
5. Final summary: 5-10 bullet conclusions

Your final reply to the coordinator: ≤ 25 lines — list of finding IDs with one-line title, severity, status; plus notebook path.
