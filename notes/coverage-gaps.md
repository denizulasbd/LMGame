# Coverage gaps (what was NOT tested / verified)

Updated by the coordinator from each agent's "Not covered" section.

## Environment limits
- Real-GPU rendering performance: only headless software Chromium is available (13.4 FPS measured, not representative).
  Render-cost numbers from S6 are relative (CPU ms per frame), not player FPS.
- Audio (`SoundEngine`, `AudioSystem`): headless Chromium has no audible output; only code-level review possible.
- Real browsers other than Chromium (Safari/Firefox, mobile) and real localStorage quota behaviour per browser: not tested.
- Long play sessions beyond 30 game days (project rule: at most 3 seeds × 30 days for long measurements).
- Human-feel aspects (readability of Turkish texts, fun) — out of scope.
