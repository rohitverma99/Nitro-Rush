# DRAG RACE TEST REPORT — Sunset Highway 3D

## 1. Root Cause: Why Drag Race Felt Slower Than Normal Race

Side-by-side audit of `js/game.js` (Normal/Endless) vs the old `js/drag.js` revealed 5 concrete causes:
1. **Launch speed gap:** Normal Race starts already rolling at `26 m/s` (`94 km/h`), whereas Drag Race starts from `0 m/s` with weak early acceleration (`10.5 + accel * 0.165`).
2. **Harsh low-gear redline wall:** The old linear `gearTop` formula capped Gear 1 sharply and choked torque down to `0.15x` at `96%` RPM, killing momentum whenever a shift was slightly late.
3. **Weaker Nitro in Drag:** Endless offered `1.48x` accel / `+10%` top speed; old Drag only offered `1.28x` accel / `+9%` cap and refused Nitro unless Gas was held simultaneously.
4. **Missing high-speed camera cues:** Old Drag never updated `camera.fov`, never triggered `effects.update()` (road motion wind streaks), and lacked launch vibration or distance marker boards.
5. **AI consistency:** AI accelerated without low-gear torque curves matching the player's upgraded vehicle.

## 2. Physics & Feel Fixes Implemented (`js/drag.js`, `js/game.js`)

- **Progressive gear ratios** scaled to each car's actual gear count (`0.24 + t^0.88 * 0.76`).
- **Stronger low-gear launch torque** (`1.28x` in Gear 1, `1.12x` in Gear 2) + **Great Launch** boost when pre-revving in the green sweet spot (`0.55–0.92` RPM).
- **Drag-tuned gearing:** `+12%` top-speed ceiling over highway cruising (capped safely at realistic supercar limits).
- **Rewarding Perfect Shift surge:** `+5.4 m/s` burst + flame pop inside the green RPM zone (`0.76–0.95`), plus an auto-shift safety fallback if redline is held `>0.65s`.
- **Upgraded Nitrous:** `1.48x` base accel multiplier (scales further with `nitrous` upgrade level) and `+11%` speed cap with animated cyan 3D flame cones.
- **Physical consistency:** `playerZ` integrates true `playerSpeed * dt` — speedometer shows exact `playerSpeed * 3.6 km/h` (zero fake inflated speedometer numbers!).
- **High-speed presentation:** Added `100M`–`800M` trackside marker boards, dynamic FOV boost (`+16°` + `+5.5°` Nitro), launch squat, engine vibration, road wind streaks, and RPM-driven Web Audio harmonics.
- **Normal Race untouched:** Endless Highway physics remain completely unchanged.

## 3. Verified 1/4-Mile (402.3m) Automated Benchmark Results

Measured directly with `node qa/qa_suite.mjs` at 60 Hz physics step:

| Vehicle & Setup | 1/4-Mile Time | Finish Trap Speed | Notes |
| :--- | :--- | :--- | :--- |
| Suzuki Swift (Stock) | **7.78 s** | **206 km/h** | Crisp entry-level strip feel |
| BMW M4 (Stock) | **5.55 s** | **310 km/h** | Clearly faster than starter cars |
| BMW M4 (Max Upgrade) | **4.78 s** | **378 km/h** | Strong upgrade payoff |
| BMW M4 (Max + Nitro) | **4.03 s** | **415 km/h** | Nitro delivers big advantage |
| Bugatti Bolide (Max + N2O) | **3.43 s** | **527 km/h** | Rocket-fast hypercar (safely passes server anti-cheat `>=3.2s`) |

All tests verify `finishTime(Bolide) < finishTime(M4+N2O) < finishTime(M4 Upgraded) < finishTime(M4 Stock) < finishTime(Swift Stock)`.
