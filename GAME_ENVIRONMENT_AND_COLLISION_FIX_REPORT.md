# Nitro Rush 3D — Collision Cleanup Fix & Dynamic Day/Night + Weather Report

**Project:** `highway-racer` (**Nitro Rush 3D**)  
**Date:** 2026-12-26

---

## 1. Collision Bug Root Cause

After inspecting [js/game.js](js/game.js), [js/effects.js](js/effects.js), and [js/traffic.js](js/traffic.js), two distinct root causes were found that left hit traffic cars and crash visuals visible after exiting a race:

1. **Hit traffic car stayed visible on the Main Menu / Showroom (`js/game.js`):**
   - `setWorldVisibility(mode)` contained:
     ```js
     if (mode !== 'highway') trafficSystem.reset();
     ```
   - When exiting an **Endless Highway** crash back to the **Main Menu**, **Garage**, **Workshop**, or **World Maps**, `showShowroomScene()` called `setWorldVisibility('highway')`. Because `mode === 'highway'`, `trafficSystem.reset()` was **skipped**, leaving the exact collided traffic car (plus all active traffic and coins) frozen on screen around the player's car.

2. **Frozen orange crash flash & spark particles (`js/game.js` + `js/effects.js`):**
   - On collision, `effects.emitCrash()` set `flashTimer = 0.28`, `flashSprite.material.opacity = 0.85`, and activated 40 burst particles, then immediately switched `state = 'results'`.
   - The animation loop only ran `effects.update()` in `'endless'` and `'drag'`, freezing the crash flash and particles indefinitely.
   - `showShowroomScene()`, `goMenu()`, `openGarage()`, `openWorkshop()`, `openMaps()`, and `startDrag()` did **not** call `effects.reset()`.

---

## 2. Collision Cleanup Implementation

- **Added unified `cleanupRaceState({ clearTraffic = true })` in [js/game.js](js/game.js):**
  - Clears active keyboard/touch inputs (`clearInputs()`).
  - Resets all crash particles, flash sprite, and wind streaks (`effects.reset()`).
  - Always resets and hides all 15 pooled traffic vehicles and 24 coins (`trafficSystem.reset()`).
  - Cleans up Drag Race AI vehicles, starting-tree lights, timers, and shift banners (`dragMode.cleanup()`).
  - Resets camera shake, spin, lateral velocity, steering visual, scrape cooldown, and `playerCar` transform + brake/exhaust/nitro lights.
  - Stops rain ambience (`audio.setRainIntensity(0)`) and clears transient HUD overlays (`ui.clearTransientUI()` — toast, drag countdown, drag shift flash, windshield rain overlay).
- **Fixed `setWorldVisibility(mode)`:** Unconditionally calls `trafficSystem.reset()` when switching world states.
- **Natural crash decay during `results`:** The frame loop now keeps calling `effects.update(dt, 4, false)` while `effects.hasActiveParticles()` is `true` so crash sparks/flash animate out instead of freezing on frame 1; exiting or starting a new race clears everything immediately.
- **Added proper disposal (`effects.dispose()`, `trafficSystem.dispose()`):** Disposes temporary geometries and materials on teardown without disposing shared texture library assets.
- **Verified `pauseGame()`:** Also mutes rain ambience and hides the windshield rain overlay while paused.

---

## 3. Dynamic 24-Minute Day/Night Clock Implementation

Created pure deterministic module **[js/environment.js](js/environment.js)** (zero `THREE` dependency, safe to run in browser and Node.js tests):

- **Exact Clock Conversion:**
  - `REAL_SECONDS_PER_GAME_HOUR = 60` (**1 real minute = 1 in-game hour**)
  - `GAME_DAY_REAL_SECONDS = 1440` (**24 real minutes = 24 in-game hours**)
  - Default configurable starting hour: `06:00` (`DEFAULT_START_HOUR = 6.0`).
  - Smooth continuous progression (`06:00 → 07:00` at 1m, `12:00` at 6m, `18:00` at 12m, `00:00` at 18m, `06:00` at 24m).
- **9 Smooth Interpolated Phases:**
  - `DAWN`, `SUNRISE`, `MORNING`, `AFTERNOON`, `GOLDEN HOUR`, `SUNSET`, `EVENING`, `NIGHT`, `LATE NIGHT`.
- **Automatic Scene & Vehicle Updates:**
  - Sky gradient (`uZenith`, `uMid`, `uHorizon`, `uSunCore`, `uSunHalo`, `uStarVisibility`).
  - Continuous sun/moon directional arc, ambient hemisphere lighting, rim lighting, horizon mountain colors, and fog color.
  - Night & bad-weather automatic **player headlights & beams** (`car.setHeadlightsPower()`), **traffic headlights/taillights**, **streetlights & road light pools**, and **building window glow**.
  - Clean HUD clock & weather indicator pill added to both **Endless HUD** and **Drag HUD** (updates throttled to ~4 Hz to avoid DOM thrashing).

---

## 4. Dynamic Weather System Implementation

Integrated cleanly into existing rendering & audio pipelines (no duplicate rendering systems):

- **7 Weather States:** `clear`, `partly_cloudy`, `cloudy`, `overcast`, `light_rain`, `heavy_rain`, `fog`.
- **Natural Seeded Transitions:** `evaluateWeather(seed, elapsedRealSec)` follows a realistic transition graph (never jumping abruptly from Clear to Heavy Rain) with smooth 18-second crossfades.
- **Rain Effects:**
  - Reused single `THREE.LineSegments` slanted 3D rain streak pool (`scene.js`), plus Alpine snow flurries on snowy maps (Switzerland).
  - Wet road appearance & reflections (`world.js` & `drag.js` lower asphalt `roughness` and boost `metalness` with wetness).
  - Procedural filtered rain-patter audio (`audio.js`, reusing existing `noiseBuffer`, respects Master/SFX/Mute).
  - Lightweight CSS windshield droplet overlay (`#rain-screen-fx`, active only during racing on `HIGH` weather quality; hidden on menus/results).
  - Gentle, enjoyable wet-road grip tuning (`gripFactor: 1.0 → 0.84` scaling braking/lateral response smoothly).
- **Fog & Cloud Effects:**
  - Dynamic sky shader uniforms (`uCloudCoverage`, `uCloudDarkness`) darken and swell moving clouds organically.
  - Atmospheric fog adjusts `fog.near` / `fog.far` safely so traffic ahead remains clearly visible.
- **Weather Settings (in Settings Modal, saved in `js/storage.js`):**
  - `Dynamic Day/Night`: **ON / OFF**
  - `Dynamic Weather`: **ON / OFF**
  - `Weather Quality`: **LOW / MEDIUM / HIGH** (`160` / `400` / `780` rain streaks; disables wet reflections on `LOW`; enables windshield droplet overlay on `HIGH`).
- **Map Preview Protection:** Added `previewingMapObj` and `activeRaceMap` tracking in `js/game.js` so browsing World Maps or running Career events never overwrites the previewed/active map theme.

---

## 5. Multiplayer Environment Synchronization

Updated **[server/index.js](server/index.js)** and **[js/multiplayer.js](js/multiplayer.js)**:

- When a room is created (`create_room`), the server creates an authoritative anchor:
  ```js
  env: {
    epochMs: now,
    startHour: 6.0,
    weatherSeed: crypto.randomInt(1, 2147483647),
    dynamicDayNight: true,
    dynamicWeather: true,
  }
  ```
- The exact same `env` anchor (plus `serverNow`) is broadcast in `room_joined`, `room_update`, `race_countdown`, and `race_go`.
- Both players compute `serverElapsedSec = ((Date.now() + serverClockOffsetMs) - env.epochMs) / 1000` and feed `(env, serverElapsedSec)` into the identical deterministic `evaluateEnvironment()` function — guaranteeing identical time, lighting, clouds, rain, fog, and road wetness.
- Reconnecting players receive the room's original `env` unchanged — the environment clock and weather sequence never reset on reconnect.

---

## 6. Files Created or Modified

**Created:**
- `js/environment.js` — Deterministic 24-minute day/night & 7-state weather engine
- `qa/test_env_and_cleanup.mjs` — Automated tests for clock math, weather transitions/determinism, and 3D collision cleanup
- `GAME_ENVIRONMENT_AND_COLLISION_FIX_REPORT.md` — This report

**Modified:**
- `js/game.js` — `cleanupRaceState()`, unconditional traffic reset, natural crash decay on results, live environment loop, rain grip scaling, proper disposal
- `js/effects.js` — Complete `reset()` cleanup, `flashSprite.visible`, `hasActiveParticles()`, `dispose()`
- `js/traffic.js` — Full `reset()` position/rotation clearing, `setHeadlightsPower()`, `dispose()`
- `js/cars.js` — `setHeadlightsPower()` on player and traffic vehicles
- `js/audio.js` — Procedural rain ambience loop (`setRainIntensity()`)
- `js/scene.js` — Dynamic cloud/star shader uniforms, pooled `LineSegments` rain streaks, snow support, `applyEnvironment()`
- `js/world.js` — Wet-road reflections, dynamic streetlights/pools, building window glow (`applyEnvironment()`)
- `js/drag.js` — Wet drag strip reflections & AI headlight sync (`applyEnvironment()`), clean `cleanup()`
- `js/config.js` — Default `dynamicDayNight`, `dynamicWeather`, `weatherQuality` settings
- `js/storage.js` — Defensive sanitization/persistence for the 3 new environment settings
- `js/ui.js` — Clock & weather HUD updates, settings bindings, `setRainOverlay()`, `clearTransientUI()`
- `js/multiplayer.js` — Server clock sync & `getEnvironmentAnchor()`, passes environment prefs on `create_room`
- `server/index.js` — Authoritative room `env` creation & broadcast across lobby, countdown, go, and reconnect
- `server/test_two_clients.mjs` — Assertions verifying identical `env` sync and reconnect clock preservation
- `index.html` — `#rain-screen-fx` overlay, Endless & Drag clock HUD pills, Day/Night + Weather + Weather Quality settings
- `css/style.css` — `.clock-card`, `.rain-screen-fx` animation, scrollable `.modal-card`

---

## 7. Automated Tests Actually Performed

- **Syntax Checks (`node --check` on all 14 modified/new JS files):** `ALL_SYNTAX_OK`
- **Main QA Suite (`node qa\qa_suite.mjs`):** **28 passed, 0 failed** (including all 1/4-mile drag benchmarks and Drift removal checks)
- **Environment & Collision Cleanup Suite (`node qa\test_env_and_cleanup.mjs`):** **27 passed, 0 failed**
  - Verified exact clock math (`06:00 → 07:00 @ 1m → 12:00 @ 6m → 18:00 @ 12m → 00:00 @ 18m → 06:00 @ 24m`).
  - Verified continuous progression (`30s → 06:30`).
  - Verified all 9 day/night phases visited, night headlights/streetlights ON, afternoon OFF.
  - Verified all 7 weather states defined, max 1-second rain intensity delta `0.0374` (smooth), 6 states visited in 30 simulated minutes, deterministic parity, quality tier scaling, and compatibility with all 8 maps.
  - Verified `effects.emitCrash()` spawns active particles/flash, `effects.update()` decays them, and `effects.reset()` leaves **0 active particles & hidden flash sprite**.
  - Verified `traffic.reset()` hides all spawned traffic cars & coins (**13 visible → 0 visible**), and confirmed the conditional reset bug is removed from `setWorldVisibility()`.
- **Two-Client Socket.IO Backend Test (`npm --prefix server test`):** **All checks passed**, including:
  - Identical `env` (`epochMs`, `startHour`, `weatherSeed`) received by Player 1 & Player 2 on join and countdown.
  - Reconnect within grace window preserves exact original `env` without resetting clock or weather.

*(Note: On the very first parallel invocation, `server/test_two_clients.mjs` timed out waiting for `/health` due to CPU contention running 4 Node processes concurrently; re-running it standalone passed cleanly.)*

---

## 8. Tests Still Requiring Manual / Real-Device Verification

Because Chrome DevTools remote debugging (`DevToolsActivePort`) is unavailable in this environment and no physical Android device is attached:

- **Visual desktop/mobile browser test:** Play Endless Highway, collide with traffic, inspect crash spark decay on Game Over, return to Main Menu, Garage, Workshop, and start a new race to visually confirm zero leftover car/crash visuals.
- **Visual 24-minute cycle & weather inspection:** Leave a session running or temporarily adjust `DEFAULT_START_HOUR` in `js/environment.js` to visually inspect Dawn, Golden Hour, Night streetlights/headlights, Light/Heavy Rain streaks, Fog visibility, wet road reflections, and `HIGH` windshield droplets.
- **Rain audio listening test:** Verify rain patter balance relative to engine & music sliders.
- **Android / mid-range phone performance & FPS profiling:** Test `LOW`, `MEDIUM`, and `HIGH` weather quality on real Android hardware and confirm smooth frame rate and battery/memory stability.
- **Two-device live Render test:** Push updated `server/index.js` to Render (with `CORS_ORIGINS` configured for your frontend URL) and visually confirm both devices show identical clock time and weather before, during, and after a reconnect.

---

## 9. Remaining Known Notes / Limitations

- **Live Render Server:** Updating `server/index.js` locally does not automatically update Render. Redeploy the updated `server/index.js` (and keep `CORS_ORIGINS` configured without wildcard `*`) for live online multiplayer to synchronize the new `env` object.
- **No `android/` Capacitor project yet:** Browser/PWA responsive layout is updated and ready, while native APK testing requires initializing/building a Capacitor wrapper.
- **Windshield rain overlay:** Uses lightweight CSS radial-gradient streaks on `HIGH` weather quality rather than a screen-space shader pass, keeping Android GPU usage low while adding rain immersion.
