// ============================================================================
// qa/test_env_and_cleanup.mjs — Automated Tests for:
//   1. Collision cleanup (effects.reset + traffic.reset + game.js invariants)
//   2. 24-minute Day/Night clock accuracy & smooth 9-phase transitions
//   3. Dynamic 7-state Weather determinism, smoothness, quality tiers & grip
// ============================================================================

import fs from 'node:fs';
import { registerHooks } from 'node:module';
import { pathToFileURL } from 'node:url';
import path from 'node:path';

// Map bare 'three' import to bundled vendor/three.module.js
const THREE_URL = pathToFileURL(path.resolve('vendor/three.module.js')).href;
registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === 'three') return { shortCircuit: true, url: THREE_URL };
    return nextResolve(specifier, context);
  },
});

const THREE = await import('three');
const {
  REAL_SECONDS_PER_GAME_HOUR,
  GAME_DAY_REAL_SECONDS,
  WEATHER_STATES,
  WEATHER_QUALITY_CONFIG,
  computeGameHour,
  formatGameClock,
  evaluateDayNight,
  evaluateWeather,
  evaluateEnvironment,
} = await import('../js/environment.js');
const { MAP_CATALOG } = await import('../js/catalog.js');
const { createEffectsSystem } = await import('../js/effects.js');
const { createTrafficAndCoins } = await import('../js/traffic.js');

let passed = 0;
let failed = 0;
function check(cond, name, detail = '') {
  if (cond) {
    passed++;
    console.log(`  [PASS] ${name}`);
  } else {
    failed++;
    console.error(`  [FAIL] ${name}${detail ? ' — ' + detail : ''}`);
  }
}

console.log('=== NITRO RUSH 3D — ENVIRONMENT & COLLISION CLEANUP TESTS ===\n');

// ---------------------------------------------------------------------------
// 1. EXACT 24-MINUTE DAY/NIGHT CLOCK
// ---------------------------------------------------------------------------
check(REAL_SECONDS_PER_GAME_HOUR === 60, '1 real minute = 1 in-game hour (60s)');
check(GAME_DAY_REAL_SECONDS === 1440, '24 real minutes = full 24h cycle (1440s)');
check(formatGameClock(computeGameHour(6, 0)) === '06:00', 'Start at 06:00 => 06:00');
check(formatGameClock(computeGameHour(6, 60)) === '07:00', 'After 1 real min => 07:00');
check(formatGameClock(computeGameHour(6, 360)) === '12:00', 'After 6 real min => 12:00');
check(formatGameClock(computeGameHour(6, 720)) === '18:00', 'After 12 real min => 18:00');
check(formatGameClock(computeGameHour(6, 1080)) === '00:00', 'After 18 real min => 00:00');
check(formatGameClock(computeGameHour(6, 1440)) === '06:00', 'After 24 real min => wraps to 06:00');

// Smooth progression (every 30 real seconds advances exactly 0.5h = 30 in-game min)
const hHalf = computeGameHour(6, 30);
check(Math.abs(hHalf - 6.5) < 1e-9, 'Continuous progression: 30s => 06:30 (no hour jumps)');

// All 9 named phases appear across 24 hours
const seenPhases = new Set();
for (let m = 0; m < 1440; m += 10) seenPhases.add(evaluateDayNight(m / 60).phaseLabel);
const requiredPhases = ['DAWN', 'SUNRISE', 'MORNING', 'AFTERNOON', 'GOLDEN HOUR', 'SUNSET', 'EVENING', 'NIGHT', 'LATE NIGHT'];
check(requiredPhases.every((p) => seenPhases.has(p)), 'All 9 day/night phases visited', `Seen: ${[...seenPhases].join(', ')}`);

const noon = evaluateDayNight(13.0);
const midnight = evaluateDayNight(0.0);
const sunrise = evaluateDayNight(6.0);
const sunset = evaluateDayNight(18.25);
check(midnight.headlights >= 0.95 && midnight.streetlights >= 0.95, 'Night automatically enables headlights & streetlights');
check(noon.headlights <= 0.05 && noon.streetlights <= 0.05, 'Afternoon turns off headlights & streetlights');
check(sunrise.sunIntensity > midnight.sunIntensity && sunset.sunIntensity > midnight.sunIntensity, 'Sunrise/sunset brighter than midnight');

// ---------------------------------------------------------------------------
// 2. DYNAMIC 7-STATE WEATHER SYSTEM
// ---------------------------------------------------------------------------
const requiredWeather = ['clear', 'partly_cloudy', 'cloudy', 'overcast', 'light_rain', 'heavy_rain', 'fog'];
check(requiredWeather.every((id) => Boolean(WEATHER_STATES[id])), 'All 7 weather states defined');

// Smoothness: max rainIntensity delta across any 1s step over 30 simulated min <= 0.12
let maxRainJump = 0;
const visitedWeather = new Set();
let prevRain = evaluateWeather(424242, 0).rainIntensity;
for (let s = 1; s <= 1800; s++) {
  const w = evaluateWeather(424242, s);
  visitedWeather.add(w.id);
  maxRainJump = Math.max(maxRainJump, Math.abs(w.rainIntensity - prevRain));
  prevRain = w.rainIntensity;
  if (w.gripFactor < 0.8 || w.gripFactor > 1.0) {
    check(false, `Grip factor safe at t=${s}`, `${w.gripFactor}`);
    break;
  }
}
check(maxRainJump < 0.12, `Weather transitions smoothly (max 1s rain delta = ${maxRainJump.toFixed(4)})`);
check(visitedWeather.size >= 5, `Weather cycles naturally across states (${visitedWeather.size} visited in 30m)`);

// Determinism check (two multiplayer clients with identical anchor)
const envA = evaluateEnvironment({ mapDef: MAP_CATALOG[0], elapsedRealSec: 423.7, startHour: 6, weatherSeed: 987654, dynamicDayNight: true, dynamicWeather: true });
const envB = evaluateEnvironment({ mapDef: MAP_CATALOG[0], elapsedRealSec: 423.7, startHour: 6, weatherSeed: 987654, dynamicDayNight: true, dynamicWeather: true });
check(JSON.stringify(envA) === JSON.stringify(envB), 'Multiplayer environment evaluation is 100% deterministic');

// Weather quality tiers
check(
  WEATHER_QUALITY_CONFIG.low.rainCount < WEATHER_QUALITY_CONFIG.medium.rainCount &&
  WEATHER_QUALITY_CONFIG.medium.rainCount < WEATHER_QUALITY_CONFIG.high.rainCount &&
  !WEATHER_QUALITY_CONFIG.low.reflections &&
  WEATHER_QUALITY_CONFIG.high.windshieldDrops,
  'Weather quality tiers LOW < MEDIUM < HIGH properly differentiate effects'
);

// All 8 maps compatible with evaluateEnvironment
check(
  MAP_CATALOG.every((m) => {
    const e = evaluateEnvironment({ mapDef: m, elapsedRealSec: 500, startHour: 6, weatherSeed: 555, dynamicDayNight: true, dynamicWeather: true });
    return Number.isFinite(e.sunIntensity) && Number.isFinite(e.cloudCoverage) && Number.isFinite(e.fogDensity);
  }),
  `All ${MAP_CATALOG.length} world maps compatible with dynamic day/night + weather`
);

// ---------------------------------------------------------------------------
// 3. REAL 3D COLLISION CLEANUP (EFFECTS + TRAFFIC + SOURCE INVARIANTS)
// ---------------------------------------------------------------------------
const dummyTex = new THREE.Texture();
const scene = new THREE.Scene();
const effects = createEffectsSystem(scene, { glow: dummyTex });

effects.emitCrash(1.2, 0.2, -1.2);
check(effects.hasActiveParticles() === true, 'emitCrash() spawns active crash burst particles & flash');
effects.update(0.05, 10, false);
check(effects.hasActiveParticles() === true, 'Crash particles decay smoothly during Results screen');
effects.reset();
check(effects.hasActiveParticles() === false, 'effects.reset() clears ALL crash particles & flash sprite');
effects.dispose();

// Lightweight mock textures bundle for traffic pool
const mockTextures = {
  tireTread: dummyTex,
  contactShadow: dummyTex,
  coinFace: dummyTex,
  glow: dummyTex,
};
const traffic = createTrafficAndCoins(scene, mockTextures);
// Advance enough frames to guarantee traffic & coins spawn
for (let i = 0; i < 120; i++) {
  traffic.update(0.05, i * 0.05, 30, 0, 0.5, true);
}
const activeBeforeReset = scene.children.filter((o) => o.visible).length;
check(activeBeforeReset > 0, `Traffic/coins spawned and visible before reset (${activeBeforeReset} objects)`);
traffic.reset();
const activeAfterReset = scene.children.filter((o) => o.visible).length;
check(activeAfterReset === 0, 'traffic.reset() hides ALL traffic cars & coins cleanly (0 visible)');
traffic.dispose();

// Verify source-level cleanup invariants in js/game.js
const gameSrc = fs.readFileSync('js/game.js', 'utf8');
check(!/if\s*\(\s*mode\s*!==\s*'highway'\s*\)\s*trafficSystem\.reset\(\)/.test(gameSrc), 'Old conditional traffic reset bug removed from setWorldVisibility()');
check(gameSrc.includes('cleanupRaceState'), 'Unified cleanupRaceState() present in js/game.js');
check(gameSrc.includes('effects.dispose()') && gameSrc.includes('trafficSystem.dispose()'), 'game.dispose() disposes effects & traffic cleanly');

console.log(`\n=== SUMMARY: ${passed} passed, ${failed} failed ===`);
process.exit(failed > 0 ? 1 : 0);
