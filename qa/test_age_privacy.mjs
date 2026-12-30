// ============================================================================
// qa/test_age_privacy.mjs — Children's Privacy, Neutral Age Screening,
// AdMob SDK Blocking, UMP Debug Overrides & Save Preservation Tests
// ============================================================================

import fs from 'node:fs';
import {
  ADMOB_CONFIG,
  UMP_DEBUG_GEOGRAPHY,
  getActiveAdConfig,
} from '../js/ads_config.js';
import { createAdMobService } from '../js/ads.js';

let passed = 0;
let failed = 0;
function check(cond, name, detail = '') {
  if (cond) { passed++; console.log(`  [PASS] ${name}`); }
  else { failed++; console.error(`  [FAIL] ${name}${detail ? ' — ' + detail : ''}`); }
}

console.log('=== NITRO RUSH 3D — AGE SCREENING & CHILDREN\'S PRIVACY QA SUITE ===\n');

function makeStore(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => { map.set(k, String(v)); },
    removeItem: (k) => { map.delete(k); },
    raw: map,
  };
}

function makeTrackingPlugin({ canRequestAds = true, status = 'NOT_REQUIRED', privStatus = 'NOT_REQUIRED', formAvail = false } = {}) {
  const calls = [];
  return {
    calls,
    addListener() { return { remove() {} }; },
    async requestConsentInfo(opts) {
      calls.push(['requestConsentInfo', opts]);
      return { status, canRequestAds, isConsentFormAvailable: formAvail, privacyOptionsRequirementStatus: privStatus };
    },
    async showConsentForm() {
      calls.push(['showConsentForm']);
      return { status: 'OBTAINED', canRequestAds: false, privacyOptionsRequirementStatus: 'REQUIRED' };
    },
    async initialize(opts) { calls.push(['initialize', opts]); },
    async prepareRewardVideoAd(opts) { calls.push(['prepareRewardVideoAd', opts]); },
    async showRewardVideoAd() { calls.push(['showRewardVideoAd']); },
    async showPrivacyOptionsForm() { calls.push(['showPrivacyOptionsForm']); },
    async resetConsentInfo() { calls.push(['resetConsentInfo']); },
  };
}

Object.defineProperty(globalThis, 'navigator', { value: { onLine: true, userAgent: 'node-test' }, configurable: true });
const { createSaveManager } = await import('../js/storage.js');

// 1. Fresh save defaults conservatively to 'unset' (ads disabled!)
{
  const st = makeStore();
  globalThis.localStorage = st;
  const save = createSaveManager();
  check(save.getAgeStatus() === 'unset', 'Fresh save defaults ageGate.status to unset');
  check(save.isAdEligibleAge() === false, 'Unset age status is NOT eligible for ads');
  check(Object.keys(save.data.ageGate).join(',') === 'status', 'Stores ONLY minimal age status (zero DOB fields)');

  const plugin = makeTrackingPlugin();
  const ads = createAdMobService({ save, pluginOverride: plugin });
  check(ads.isAgeEligible === false, 'Ad service reports ineligible for unset age');
  ads.initAsync();
  const adRes = await ads.showRewardedAd();
  const privRes = await ads.showPrivacyOptions();
  await new Promise((r) => setTimeout(r, 900));
  check(adRes.rewarded === false && /age/i.test(adRes.reason), 'Unset age blocks rewarded ad request cleanly');
  check(privRes.ok === false && /disabled/i.test(privRes.reason), 'Unset age blocks Privacy Options UMP request');
  check(plugin.calls.length === 0, 'ZERO native AdMob/UMP calls made for unset age', JSON.stringify(plugin.calls));
  ads.dispose();
}

// 2. Skipped ('unknown') age keeps ads disabled AND preserves normal coin earning!
{
  const st = makeStore();
  globalThis.localStorage = st;
  const save = createSaveManager();
  check(save.setAgeStatus('unknown') === true, 'Skipping age gate records unknown status');
  check(save.isAdEligibleAge() === false, 'Unknown age is treated conservatively (ads disabled)');

  const plugin = makeTrackingPlugin();
  const ads = createAdMobService({ save, pluginOverride: plugin });
  const r = await ads.showRewardedAd();
  check(r.rewarded === false && plugin.calls.length === 0, 'Unknown age makes ZERO native AdMob/UMP calls');

  const beforeCoins = save.data.coins;
  save.recordEndlessRun({ score: 1000, distanceM: 500, coinsCollected: 120, maxSpeedKmh: 180 });
  const daily = save.claimDailyLogin();
  check(save.data.coins > beforeCoins && daily.ok === true, 'Normal coin earning via races & daily rewards works for unknown age');
  ads.dispose();
}

// 3. Child ('child') age blocks SDK init and prevents casual self-upgrade
{
  const st = makeStore();
  globalThis.localStorage = st;
  const save = createSaveManager();
  save.setAgeStatus('child');
  check(save.isAdEligibleAge() === false, 'Child age is NOT eligible for ads');
  check(save.setAgeStatus('adult') === false && save.getAgeStatus() === 'child', 'Child cannot casually self-upgrade to adult');
  check(save.setAgeStatus('unknown') === false && save.getAgeStatus() === 'child', 'Child cannot overwrite status to unknown');

  const plugin = makeTrackingPlugin();
  const ads = createAdMobService({ save, pluginOverride: plugin });
  const res = await ads.showRewardedAd();
  check(res.rewarded === false && plugin.calls.length === 0, 'Child age makes ZERO native AdMob/UMP calls');
  ads.dispose();
}

// 4. Teen ('teen') age blocks SDK init (plugin v8.5.1 has no TFAT TEEN API) and prevents self-upgrade
{
  const st = makeStore();
  globalThis.localStorage = st;
  const save = createSaveManager();
  save.setAgeStatus('teen');
  check(save.isAdEligibleAge() === false, 'Teen age is conservatively blocked (no TFAT TEEN in plugin v8.5.1)');
  check(save.setAgeStatus('adult') === false && save.getAgeStatus() === 'teen', 'Teen cannot casually self-upgrade to adult');

  const plugin = makeTrackingPlugin();
  const ads = createAdMobService({ save, pluginOverride: plugin });
  const res = await ads.showRewardedAd();
  check(res.rewarded === false && plugin.calls.length === 0, 'Teen age makes ZERO native AdMob/UMP calls');
  ads.dispose();
}

// 5. Existing save migration preserves ALL coins, cars, maps, stats, and upgrades
{
  const legacySave = {
    version: 3,
    playerId: 'plr_legacy_123',
    username: 'Veteran',
    coins: 12345,
    bestScore: 9999,
    unlockedCars: ['suzuki_swift', 'bmw_m4'],
    selectedCarId: 'bmw_m4',
    unlockedMaps: ['india', 'new_york'],
    selectedMapId: 'new_york',
    carCustomizations: { bmw_m4: { paintColor: '#00ff00', upgrades: { engine: 2 } } },
  };
  const st = makeStore({ sunset_hw3d_save_v2: JSON.stringify(legacySave) });
  globalThis.localStorage = st;
  const save = createSaveManager();
  check(save.data.coins === 12345 && save.data.selectedCarId === 'bmw_m4' && save.data.selectedMapId === 'new_york', 'Legacy save migration preserves coins, cars, and maps');
  check(save.data.carCustomizations.bmw_m4.upgrades.engine === 2, 'Legacy save migration preserves car upgrades');
  check(save.getAgeStatus() === 'unset' && save.isAdEligibleAge() === false, 'Migrated legacy save starts conservatively as unset (ads disabled)');
}

// 6. Corrupted ageGate data sanitized safely
{
  const corrupt = { coins: 500, ageGate: { status: 'hacked_adult', birthDate: '1990-01-01' } };
  const st = makeStore({ sunset_hw3d_save_v2: JSON.stringify(corrupt) });
  globalThis.localStorage = st;
  const save = createSaveManager();
  check(save.getAgeStatus() === 'unset' && !('birthDate' in save.data.ageGate), 'Corrupted ageGate sanitized and extra DOB field stripped');
}

// 7. Eligible adult + UMP consent denial / test-only debug geography
{
  const st = makeStore();
  globalThis.localStorage = st;
  const save = createSaveManager();
  save.setAgeStatus('adult');
  check(save.isAdEligibleAge() === true, 'Adult age status allows consent check');

  // Test-only UMP debug geography passed ONLY in test mode
  const testDebugPlugin = makeTrackingPlugin({ canRequestAds: false, status: 'REQUIRED', privStatus: 'REQUIRED', formAvail: true });
  const testDebugAds = createAdMobService({
    save,
    pluginOverride: testDebugPlugin,
    configOverride: {
      ...ADMOB_CONFIG,
      mode: 'test',
      allowLiveAds: false,
      umpDebug: {
        enabled: true,
        debugGeography: UMP_DEBUG_GEOGRAPHY.EEA,
        testDeviceIdentifiers: ['HASHED_TEST_ID'],
      },
    },
  });
  await testDebugAds.showRewardedAd();
  const reqCall = testDebugPlugin.calls.find((c) => c[0] === 'requestConsentInfo');
  check(
    reqCall && reqCall[1].debugGeography === UMP_DEBUG_GEOGRAPHY.EEA && reqCall[1].testDeviceIdentifiers[0] === 'HASHED_TEST_ID',
    'Test-only UMP debugGeography & testDeviceIdentifiers forwarded in test mode'
  );
  const resetResTest = await testDebugAds.resetConsentForTesting();
  check(resetResTest.ok === true, 'resetConsentForTesting works in test mode');
  testDebugAds.dispose();

  // Production config strips umpDebug overrides AND blocks resetConsentForTesting!
  const prodResolved = getActiveAdConfig({
    ...ADMOB_CONFIG,
    mode: 'production',
    allowLiveAds: true,
    umpDebug: {
      enabled: true,
      debugGeography: UMP_DEBUG_GEOGRAPHY.EEA,
      testDeviceIdentifiers: ['SHOULD_BE_STRIPPED'],
    },
  });
  check(
    prodResolved.umpDebug.enabled === false &&
    prodResolved.umpDebug.debugGeography === UMP_DEBUG_GEOGRAPHY.DISABLED &&
    prodResolved.umpDebug.testDeviceIdentifiers.length === 0,
    'Production config strictly strips UMP debug overrides'
  );
  const prodPlugin = makeTrackingPlugin();
  const prodAds = createAdMobService({
    save,
    pluginOverride: prodPlugin,
    configOverride: { ...ADMOB_CONFIG, mode: 'production', allowLiveAds: true },
  });
  const resetResProd = await prodAds.resetConsentForTesting();
  check(resetResProd.ok === false, 'resetConsentForTesting blocked in production mode');
  prodAds.dispose();

  // Default maxAdContentRating is General
  check(ADMOB_CONFIG.maxAdContentRating === 'General', 'maxAdContentRating defaults strictly to General');
}

// 8. Neutral Age Screening UI audit (index.html)
const html = fs.readFileSync('index.html', 'utf8');
const modalMatch = html.match(/<section id="age-gate-modal"[\s\S]*?<\/section>/);
check(Boolean(modalMatch), 'Neutral #age-gate-modal exists in index.html');
if (modalMatch) {
  const modalHtml = modalMatch[0];
  check(modalHtml.includes('data-age-choice="child"'), 'Age gate includes Under 13 option');
  check(modalHtml.includes('data-age-choice="teen"'), 'Age gate includes 13-17 option');
  check(modalHtml.includes('data-age-choice="adult"'), 'Age gate includes 18 or older option');
  check(modalHtml.includes('data-age-choice="unknown"'), 'Age gate includes Skip for now option');
  check(!/type="date"|birth\s*year|enter your birthday/i.test(modalHtml), 'Age gate does NOT ask for birth date');
  check(!/500|watch ad|unlock.*coins|bonus coins|free coins/i.test(modalHtml), 'Age gate does NOT incentivize selecting an older age for ads/coins');
}

// 9. Public Privacy Policy URL confirmed
check(
  ADMOB_CONFIG.privacyPolicyUrl === 'https://odd-bird-ba39.nitrorush-support.workers.dev/privacy',
  'AdMob config links to verified public Privacy Policy URL'
);

console.log(`\n=== SUMMARY: ${passed} passed, ${failed} failed ===`);
if (failed > 0) process.exit(1);
