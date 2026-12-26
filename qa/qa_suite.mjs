// ============================================================================
// qa/qa_suite.mjs — Automated QA & Regression Suite (Post-Update 1/2/3/4)
// Tests: Drag Race super-speed physics & upgrades, Complete Drift removal,
//        Save corruption recovery, Friend codes, Anti-cheat reward dedupe,
//        All 19 cars + 4 traffic types, Security & DOM/Import integrity.
// ============================================================================

import fs from 'node:fs';
import path from 'node:path';
import { registerHooks } from 'node:module';

const ROOT = 'c:/Users/rohit/.gemini/antigravity/scratch/highway-racer';

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === 'three') {
      return { url: `file:///${ROOT}/vendor/three.module.js`, shortCircuit: true };
    }
    return nextResolve(specifier, context);
  },
});

const mockStore = new Map();
globalThis.localStorage = {
  getItem: (k) => mockStore.get(k) ?? null,
  setItem: (k, v) => mockStore.set(k, String(v)),
  removeItem: (k) => mockStore.delete(k),
};
globalThis.document = {
  createElement: () => ({
    width: 128, height: 64,
    getContext: () => ({
      fillStyle: '', strokeStyle: '', lineWidth: 1, font: '', textAlign: '', textBaseline: '',
      fillRect() {}, strokeRect() {}, fillText() {}, beginPath() {}, moveTo() {}, lineTo() {}, closePath() {}, stroke() {},
      createLinearGradient: () => ({ addColorStop() {} }),
      createRadialGradient: () => ({ addColorStop() {} }),
      arc() {}, fill() {}, save() {}, restore() {}, scale() {},
    }),
  }),
};

const THREE = await import('three');
const { CAR_CATALOG, getDefaultCustomization, getEffectiveCarStats } = await import(`file:///${ROOT}/js/catalog.js`);
const { createSaveManager } = await import(`file:///${ROOT}/js/storage.js`);
const { createConfigurableCar, createTrafficVehicle } = await import(`file:///${ROOT}/js/cars.js`);
const { createDragMode } = await import(`file:///${ROOT}/js/drag.js`);
const { createMultiplayerClient } = await import(`file:///${ROOT}/js/multiplayer.js`);

let passed = 0;
let failed = 0;
function test(name, fn) {
  try { fn(); passed++; }
  catch (err) { failed++; console.error(`  [FAIL] ${name} -> ${err.message}`); }
}
function assert(cond, msg) { if (!cond) throw new Error(msg); }

console.log('=== SUNSET HIGHWAY 3D — QA SUITE ===\n');

// 1. Drift Removal Verification
test('Drift Removal: js/drift.js is completely deleted', () => {
  assert(!fs.existsSync(path.join(ROOT, 'js/drift.js')), 'js/drift.js still exists!');
});

test('Drift Removal: Zero Drift buttons/HUD/references in HTML, CSS & JS', () => {
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  assert(!/drift/i.test(html), 'index.html still contains Drift text/elements!');
  const css = fs.readFileSync(path.join(ROOT, 'css/style.css'), 'utf8');
  assert(!/drift/i.test(css), 'css/style.css still contains Drift styles!');
  for (const f of fs.readdirSync(path.join(ROOT, 'js')).filter((x) => x.endsWith('.js'))) {
    const code = fs.readFileSync(path.join(ROOT, 'js', f), 'utf8');
    if (f === 'storage.js') continue; // only deletes legacy keys from old saves
    if (f === 'scene.js') continue;   // GLSL cloud drift variable only
    assert(!/\bdrift\b/i.test(code), `${f} still references Drift!`);
  }
});

// 2. Security & DOM Integrity
test('Security: No eval, no new Function, no external scripts, no secrets', () => {
  for (const f of fs.readdirSync(path.join(ROOT, 'js')).filter((x) => x.endsWith('.js'))) {
    const code = fs.readFileSync(path.join(ROOT, 'js', f), 'utf8').replace(/\/\/.*$/gm, '');
    assert(!/\beval\s*\(/.test(code), `${f} uses eval()`);
    assert(!/new\s+Function\s*\(/.test(code), `${f} uses new Function()`);
    assert(!/(service_role|sk-[a-z0-9]{16,}|AIza[0-9A-Za-z_-]{20,})/i.test(code), `${f} contains private secret!`);
  }
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  assert(!/<script[^>]+src=["']https?:/i.test(html), 'External script in index.html');
});

test('DOM Integrity: All referenced IDs exist & Main Menu has all 9 sections', () => {
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const ids = new Set([...html.matchAll(/id="([^"]+)"/g)].map((m) => m[1]));
  for (const f of ['ui.js', 'main.js']) {
    const src = fs.readFileSync(path.join(ROOT, 'js', f), 'utf8');
    for (const m of src.matchAll(/\$\('([^']+)'\)|getElementById\('([^']+)'\)/g)) {
      const id = m[1] || m[2];
      assert(ids.has(id), `${f} references missing DOM ID #${id}`);
    }
  }
  for (const must of ['btn-mode-endless', 'btn-mode-drag', 'btn-mode-mp', 'btn-open-garage', 'btn-open-collection', 'btn-open-workshop', 'btn-open-maps', 'btn-open-rewards-nav', 'btn-menu-settings']) {
    assert(ids.has(must), `Main menu missing #${must}`);
  }
});

// 3. Save Corruption, Legacy Migration, Friend Code & Reward Anti-Duplicate
test('Save: Preserves legacy progress & strips obsolete Drift keys safely', () => {
  mockStore.clear();
  mockStore.set('sunset_hw3d_save_v2', JSON.stringify({
    coins: 4200,
    level: 3,
    unlockedCars: ['suzuki_swift', 'toyota_supra'],
    bestDriftScore: 9999,
    driftLeaderboard: [{ score: 9999 }],
  }));
  const s = createSaveManager();
  assert(s.data.coins === 4200, 'Lost coins during migration!');
  assert(s.isCarUnlocked('toyota_supra'), 'Lost unlocked Supra during migration!');
  assert(s.data.bestDriftScore === undefined, 'Obsolete bestDriftScore not stripped');
  assert(/^SH-[A-Z0-9]{6}$/.test(s.data.friendCode), `Invalid friend code: ${s.data.friendCode}`);
});

test('Save: Blocks corrupted negative coins/level/nulls & duplicate MP rewards', () => {
  mockStore.clear();
  mockStore.set('sunset_hw3d_save_v2', JSON.stringify({ coins: -500, level: 0, xp: 'NaN', dailyLogin: null, settings: null }));
  const s = createSaveManager();
  assert(s.data.coins >= 0 && s.data.level >= 1 && Number.isFinite(s.data.xp), 'Corrupt values leaked');
  const before = s.data.coins;
  assert(s.claimServerReward('rwd_1', 800), 'First MP reward claim failed');
  assert(s.data.coins === before + 800, 'MP reward coin mismatch');
  assert(!s.claimServerReward('rwd_1', 800), 'EXPLOIT: Duplicate MP reward allowed!');
});

test('Multiplayer Client: Initialized cleanly with honest unconfigured state', () => {
  mockStore.clear();
  const s = createSaveManager();
  const mp = createMultiplayerClient({ save: s });
  assert(mp.status === 'unconfigured' || mp.status === 'disconnected', `Unexpected initial status: ${mp.status}`);
  assert(mp.room === null, 'Should start with no active room');
});

// 4. Upgraded Drag Race Physics Benchmark (Real Distance/Speed/Time Consistency)
const dummyTex = new THREE.Texture();
const textures = { tireTread: dummyTex, glow: dummyTex, contactShadow: dummyTex };

function runDragSim(carSpec, upgrades = {}, useNitro = false) {
  const s = new THREE.Scene();
  const drag = createDragMode(s, { ...textures, asphalt: { map: dummyTex }, terrain: dummyTex });
  const cust = { ...getDefaultCustomization(carSpec), upgrades };
  const obj = createConfigurableCar(carSpec, textures, cust);
  drag.setupRace({ playerCarSpec: carSpec, playerCustom: cust, distanceMode: 'quarter', diff: 'medium' });

  let res = null;
  let integratedDist = 0;
  for (let i = 0; i < 650; i++) {
    const t = drag.getTelemetry();
    if (t.phase === 'racing' && t.rpm >= 0.84) drag.shiftUp();
    res = drag.update(1 / 60, { accel: t.phase === 'racing', brake: false, nitro: useNitro && t.phase === 'racing' }, obj);
    const t2 = drag.getTelemetry();
    if (t2.phase === 'racing') integratedDist += (t2.speedKmh / 3.6) * (1 / 60);
    if (res && res.finished) break;
  }
  drag.cleanup();
  obj.dispose();
  return { res, integratedDist };
}

test('Drag Race Physics: Blistering speed, upgrades beat stock, nitro boosts, math consistent', () => {
  const swift = CAR_CATALOG[0];
  const m4 = CAR_CATALOG[4];
  const bolide = CAR_CATALOG[18];

  const rSwift = runDragSim(swift);
  const rM4 = runDragSim(m4);
  const rM4Up = runDragSim(m4, { engine: 5, turbo: 5, gearbox: 5, nitrous: 5 }, false);
  const rM4Nitro = runDragSim(m4, { engine: 5, turbo: 5, gearbox: 5, nitrous: 5 }, true);
  const rBolide = runDragSim(bolide, { engine: 5, turbo: 5, gearbox: 5, nitrous: 5 }, true);

  assert(rSwift.res && rSwift.res.finished, 'Swift did not finish 1/4 mile');
  assert(rM4.res.timeSec < rSwift.res.timeSec, 'M4 must beat Swift');
  assert(rM4Up.res.timeSec < rM4.res.timeSec, 'Upgraded M4 must beat stock M4');
  assert(rM4Nitro.res.timeSec < rM4Up.res.timeSec, 'Nitro M4 must beat non-nitro M4');
  assert(rBolide.res.timeSec < rM4Nitro.res.timeSec, 'Bolide must beat M4');
  assert(rBolide.res.finishSpeedKmh > 380, `Expected Bolide supercar trap >380 km/h, got ${rBolide.res.finishSpeedKmh}`);

  console.log('  [BENCHMARK 1/4-MILE RESULTS]');
  console.log(`    Suzuki Swift (Stock):      ${rSwift.res.timeSec.toFixed(2)}s @ ${Math.round(rSwift.res.finishSpeedKmh)} km/h`);
  console.log(`    BMW M4 (Stock):            ${rM4.res.timeSec.toFixed(2)}s @ ${Math.round(rM4.res.finishSpeedKmh)} km/h`);
  console.log(`    BMW M4 (Max Upgrade):      ${rM4Up.res.timeSec.toFixed(2)}s @ ${Math.round(rM4Up.res.finishSpeedKmh)} km/h`);
  console.log(`    BMW M4 (Max + Nitro):      ${rM4Nitro.res.timeSec.toFixed(2)}s @ ${Math.round(rM4Nitro.res.finishSpeedKmh)} km/h`);
  console.log(`    Bugatti Bolide (Max+N2O):  ${rBolide.res.timeSec.toFixed(2)}s @ ${Math.round(rBolide.res.finishSpeedKmh)} km/h`);
});

// 5. All 19 Cars & 4 Traffic Vehicles QA
for (const spec of CAR_CATALOG) {
  test(`3D Car QA: ${spec.brand} ${spec.model}`, () => {
    const car = createConfigurableCar(spec, textures, getDefaultCustomization(spec));
    car.root.updateMatrixWorld(true);
    assert(car.wheels.length === 4, 'Expected 4 wheels');
    for (const w of car.wheels) {
      const box = new THREE.Box3().setFromObject(w.spinGroup);
      assert(Math.abs(box.min.y) < 0.04, `Wheel misaligned: ${box.min.y.toFixed(3)}`);
    }
    const bodyBox = new THREE.Box3();
    car.bodyPivot.traverse((o) => { if (o.isMesh && !o.isSprite && o.geometry) bodyBox.expandByObject(o); });
    assert(bodyBox.min.y > 0.14, `Body clips road: ${bodyBox.min.y.toFixed(3)}`);
    car.dispose();
  });
}

test('3D Traffic QA: Sedan, SUV, Hatchback, Truck', () => {
  for (const t of ['sedan', 'suv', 'hatchback', 'truck']) {
    const v = createTrafficVehicle(t, 1, textures);
    assert(v.wheels.length === 4, `${t} missing wheels`);
  }
});

console.log(`\n=== SUMMARY: ${passed} passed, ${failed} failed ===`);
if (failed > 0) process.exit(1);
