// ============================================================================
// qa/test_final_safety.mjs — Fictional Vehicles, Multiplayer Child Safety &
// Native Android SDK Measurement Deferral Regression Suite
// ============================================================================

import fs from 'node:fs';
import { CAR_CATALOG } from '../js/catalog.js';
import { createSaveManager, validateSafeNickname } from '../js/storage.js';

let passed = 0;
let failed = 0;
function check(cond, name, detail = '') {
  if (cond) { passed++; console.log(`  [PASS] ${name}`); }
  else { failed++; console.error(`  [FAIL] ${name}${detail ? ' — ' + detail : ''}`); }
}

console.log('=== NITRO RUSH 3D — FINAL SAFETY & FICTIONAL VEHICLES QA SUITE ===\n');

// 1. All 19 cars replaced with original fictional names, distinct designs & preserved IDs
check(CAR_CATALOG.length === 19, 'Catalog contains exactly 19 vehicles');
const forbiddenBrands = /\b(Suzuki|Swift|Volkswagen|Golf|Honda|Civic|Toyota|Supra|BMW|M4|Mercedes|AMG|Audi|R8|Nissan|GT-R|Porsche|911|Lamborghini|Huracan|Aventador|Aston Martin|Vantage|Ferrari|488|McLaren|720S|Pagani|Huayra|Bugatti|Chiron|Bolide|Koenigsegg|Jesko|Valkyrie)\b/i;

const badDisplay = CAR_CATALOG.filter((c) => forbiddenBrands.test(`${c.brand} ${c.model}`));
check(badDisplay.length === 0, 'ZERO unlicensed real-world brands/models in CAR_CATALOG display names', badDisplay.map((c) => `${c.brand} ${c.model}`).join(', '));

const uniqueNames = new Set(CAR_CATALOG.map((c) => `${c.brand} ${c.model}`));
const uniqueDesigns = new Set(CAR_CATALOG.map((c) => c.design));
check(uniqueNames.size === 19, 'All 19 fictional vehicle display names are unique');
check(uniqueDesigns.size === 19, 'All 19 vehicles have unique design style tokens');

const expectedStarterIds = ['suzuki_swift', 'vw_golf_gti', 'honda_civic_typer', 'toyota_supra'];
check(expectedStarterIds.every((id) => CAR_CATALOG.some((c) => c.id === id)), 'Internal legacy vehicle IDs preserved for existing saved games');

// 2. Check index.html has zero hardcoded real-world car labels
const html = fs.readFileSync('index.html', 'utf8');
check(!forbiddenBrands.test(html), 'index.html contains ZERO unlicensed real-world vehicle brand labels');
check(html.includes('Komo Zip') && html.includes('Original fictional 3D design'), 'index.html displays updated starter fictional vehicle label');

// 3. Check js/ui.js multiplayer safety notice, report-player, block-player
const uiSrc = fs.readFileSync('js/ui.js', 'utf8');
check(uiSrc.includes('no public chat or voice') && uiSrc.includes('Never share your real name'), 'Multiplayer safety notice present in js/ui.js');
check(uiSrc.includes('btn-mp-block') && uiSrc.includes('btn-mp-report') && uiSrc.includes('Player Report'), 'Functional local block & honest email-report buttons wired in js/ui.js');
check(uiSrc.includes('btn-mp-save-nick'), 'Safe nickname editor wired in Multiplayer modal');

// 4. Nickname safety filter regression checks
check(validateSafeNickname('ApexRacer').ok === true, 'Accepts clean alphanumeric nickname');
check(validateSafeNickname('Star Driver 7').ok === true, 'Accepts clean nickname with spaces and short number');
check(validateSafeNickname('kid@gmail.com').ok === false, 'Rejects email address in nickname');
check(validateSafeNickname('call 9876543210').ok === false, 'Rejects phone number (7+ digits) in nickname');
check(validateSafeNickname('insta handle').ok === false, 'Rejects social media handle hint');
check(validateSafeNickname('badword fuck').ok === false, 'Rejects profanity in nickname');
check(validateSafeNickname('   ').ok === false, 'Rejects blank nickname');

// 5. Save manager: block/unblock, unsafe saved nickname sanitization, existing ownership preserved
const store = new Map();
globalThis.localStorage = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => { store.set(k, String(v)); },
  removeItem: (k) => { store.delete(k); },
};
store.set('sunset_hw3d_save_v2', JSON.stringify({
  playerId: 'plr_me',
  username: 'call 9876543210',
  coins: 55000,
  unlockedCars: ['suzuki_swift', 'bugatti_bolide'],
  selectedCarId: 'bugatti_bolide',
}));
const save = createSaveManager();
check(save.data.username === 'Racer', 'Unsafe legacy username sanitized to safe default "Racer"');
check(save.data.coins === 55000 && save.data.selectedCarId === 'bugatti_bolide' && save.data.unlockedCars.includes('bugatti_bolide'), 'Player-owned vehicles and coins preserved with fictional renames');
check(save.blockPlayer('plr_me') === false, 'Cannot block own player ID');
check(save.blockPlayer('plr_other') === true && save.isPlayerBlocked('plr_other') === true, 'Blocking another player ID persists locally');
check(save.unblockPlayer('plr_other') === true && save.isPlayerBlocked('plr_other') === false, 'Unblocking player ID works cleanly');
const badNickRes = save.updateProfile({ username: 'user@email.com' });
check(badNickRes.ok === false && save.data.username === 'Racer', 'updateProfile rejects unsafe nickname and preserves previous name');

// 6. Native AndroidManifest measurement deferral verified
const manifest = fs.readFileSync('android/app/src/main/AndroidManifest.xml', 'utf8');
check(manifest.includes('com.google.android.gms.ads.DELAY_APP_MEASUREMENT_INIT') && manifest.includes('android:value="true"'), 'AndroidManifest enables DELAY_APP_MEASUREMENT_INIT=true');

console.log(`\n=== SUMMARY: ${passed} passed, ${failed} failed ===`);
if (failed > 0) process.exit(1);
