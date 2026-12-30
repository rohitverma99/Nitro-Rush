// ============================================================================
// qa/test_admob.mjs — Comprehensive Rewarded-Only AdMob QA Suite
// ============================================================================

import fs from 'node:fs';
import {
  ADMOB_CONFIG,
  OFFICIAL_TEST_APP_ID,
  OFFICIAL_TEST_REWARDED_ID,
  getActiveAdConfig,
} from '../js/ads_config.js';
import { createAdMobService } from '../js/ads.js';

let passed = 0;
let failed = 0;
function check(cond, name, detail = '') {
  if (cond) { passed++; console.log(`  [PASS] ${name}`); }
  else { failed++; console.error(`  [FAIL] ${name}${detail ? ' — ' + detail : ''}`); }
}

console.log('=== NITRO RUSH 3D — REWARDED-ONLY ADMOB QA SUITE ===\n');

// 1. Default test mode & stored production IDs
const active = getActiveAdConfig();
check(ADMOB_CONFIG.mode === 'test' && ADMOB_CONFIG.allowLiveAds === false, 'Default config keeps mode=test and allowLiveAds=false');
check(active.isTesting === true && active.mode === 'test', 'Active config defaults strictly to TEST mode');
check(active.appId === OFFICIAL_TEST_APP_ID, 'Official Android TEST App ID active');
check(active.rewardedId === OFFICIAL_TEST_REWARDED_ID, 'Official Android TEST Rewarded ID active');
check(ADMOB_CONFIG.production.appId === 'ca-app-pub-5002989735900639~7724716692', 'Supplied production App ID stored safely');
check(ADMOB_CONFIG.production.rewardedId === 'ca-app-pub-5002989735900639/1622342776', 'Supplied production Rewarded ID stored safely');
check(ADMOB_CONFIG.bannerEnabled === false && ADMOB_CONFIG.interstitialEnabled === false, 'Banner and interstitial flags permanently false');
check(active.bannerEnabled === false && active.interstitialEnabled === false, 'Active config disables banner and interstitial');
check(ADMOB_CONFIG.rewarded.coinReward === 500 && ADMOB_CONFIG.rewarded.dailyLimit === 8 && ADMOB_CONFIG.rewarded.cooldownMs === 15000, 'Reward rules: 500 coins, 8/day (4,000 max), 15s cooldown');

// 2. Production safety interlocks
check(getActiveAdConfig({ ...ADMOB_CONFIG, mode: 'production', allowLiveAds: false }).isTesting === true, 'Blocks live ads unless allowLiveAds=true');
check(getActiveAdConfig({ ...ADMOB_CONFIG, mode: 'test', allowLiveAds: true }).isTesting === true, 'Blocks live ads while mode=test');
check(getActiveAdConfig({ ...ADMOB_CONFIG, mode: 'production', allowLiveAds: true, production: { appId: '', rewardedId: '' } }).isTesting === true, 'Blocks incomplete production IDs');
check(getActiveAdConfig({ ...ADMOB_CONFIG, mode: 'production', allowLiveAds: true, production: { appId: OFFICIAL_TEST_APP_ID, rewardedId: 'ca-app-pub-5002989735900639/1622342776' } }).isTesting === true, 'Blocks mismatched test App ID in production mode');
check(getActiveAdConfig({ ...ADMOB_CONFIG, mode: 'production', allowLiveAds: true, production: { appId: 'ca-app-pub-5002989735900639~7724716692', rewardedId: OFFICIAL_TEST_REWARDED_ID } }).isTesting === true, 'Blocks mismatched test Rewarded ID in production mode');
const prodResolved = getActiveAdConfig({ ...ADMOB_CONFIG, mode: 'production', allowLiveAds: true });
check(prodResolved.isTesting === false && prodResolved.appId === 'ca-app-pub-5002989735900639~7724716692' && prodResolved.rewardedId === 'ca-app-pub-5002989735900639/1622342776', 'Valid approved production config resolves real IDs cleanly');

// 3. Zero banner / interstitial code remaining in ads.js, game.js, style.css
const adsSrc = fs.readFileSync('js/ads.js', 'utf8');
const gameSrc = fs.readFileSync('js/game.js', 'utf8');
const cssSrc = fs.readFileSync('css/style.css', 'utf8');
check(!/showBanner|prepareBanner|resumeBanner|hideBanner|removeBanner|BANNER_EVENTS/.test(adsSrc), 'js/ads.js contains ZERO banner calls or listeners');
check(!/prepareInterstitial|showInterstitial|INTERSTITIAL_EVENTS/.test(adsSrc), 'js/ads.js contains ZERO interstitial calls or listeners');
check(!/setBannerAllowed|maybeShowInterstitial|recordCompletedRace|onBannerSizeChange/.test(gameSrc), 'js/game.js contains ZERO banner/interstitial hooks');
check(!/ad-banner-active|--ad-banner-h/.test(cssSrc), 'css/style.css removes unused banner spacing');

// 4. Mocked Rewarded-Only SDK lifecycle tests
const store = new Map();
globalThis.localStorage = { getItem: (k) => store.get(k) || null, setItem: (k, v) => store.set(k, v) };
Object.defineProperty(globalThis, 'navigator', { value: { onLine: true, userAgent: 'node-test' }, configurable: true });
const { createSaveManager } = await import('../js/storage.js');
const save = createSaveManager();
save.setAgeStatus('adult'); // Existing rewarded-ad lifecycle tests simulate an eligible adult user

function makeMockPlugin({ canRequestAds = true, failPrepare = false } = {}) {
  const listeners = new Map();
  const calls = [];
  return {
    calls,
    emit(evt, data) {
      for (const fn of (listeners.get(evt) || [])) fn(data);
    },
    addListener(evt, fn) {
      if (!listeners.has(evt)) listeners.set(evt, []);
      listeners.get(evt).push(fn);
      return { remove() {} };
    },
    async requestConsentInfo() {
      calls.push('requestConsentInfo');
      return { status: 'NOT_REQUIRED', canRequestAds, isConsentFormAvailable: false, privacyOptionsRequirementStatus: 'NOT_REQUIRED' };
    },
    async showConsentForm() { calls.push('showConsentForm'); return { status: 'OBTAINED', canRequestAds: true }; },
    async initialize(opts) { calls.push(['initialize', opts]); },
    async prepareRewardVideoAd(opts) {
      calls.push(['prepareRewardVideoAd', opts]);
      if (failPrepare) throw new Error('no fill');
      return { adUnitId: opts.adId };
    },
    async showRewardVideoAd() { calls.push('showRewardVideoAd'); },
    async showPrivacyOptionsForm() { calls.push('showPrivacyOptionsForm'); },
  };
}

// 4a. Consent denied => never calls initialize or prepareRewardVideoAd
const deniedPlugin = makeMockPlugin({ canRequestAds: false });
const deniedAds = createAdMobService({ save, pluginOverride: deniedPlugin });
const deniedRes = await deniedAds.showRewardedAd();
check(!deniedRes.rewarded && !deniedPlugin.calls.some((c) => Array.isArray(c) && c[0] === 'prepareRewardVideoAd'), 'UMP consent denied blocks all ad requests');
deniedAds.dispose();

// 4b. Early close without reward callback => 0 coins!
const mockPlugin = makeMockPlugin({ canRequestAds: true });
const audioEvents = [];
const ads = createAdMobService({ save, pluginOverride: mockPlugin, onFullScreenAdStateChange: (v) => audioEvents.push(v) });
const coinsStart = save.data.coins;
const earlyPromise = ads.showRewardedAd();
await new Promise((r) => setTimeout(r, 10));
mockPlugin.emit('onRewardedVideoAdDismissed');
const earlyRes = await earlyPromise;
check(earlyRes.rewarded === false && save.data.coins === coinsStart, 'Early close without reward callback grants 0 coins');
check(audioEvents[0] === true && audioEvents[1] === false, 'Audio muted on ad open and restored on dismissal');

// 4c. Duplicate Rewarded callbacks + rapid double-tap => exactly ONE 500 coin grant!
await new Promise((r) => setTimeout(r, 1300)); // let preload finish
const firstTap = ads.showRewardedAd();
const secondTap = await ads.showRewardedAd();
check(secondTap.rewarded === false && /already open/i.test(secondTap.reason), 'Rapid repeated tap blocked while ad is open');
await new Promise((r) => setTimeout(r, 10));
mockPlugin.emit('onRewardedVideoAdReward', { amount: 500 });
mockPlugin.emit('onRewardedVideoAdReward', { amount: 500 }); // duplicate callback!
mockPlugin.emit('onRewardedVideoAdDismissed');
const firstRes = await firstTap;
const claim1 = save.claimRewardedAd(firstRes.attemptId, firstRes.amount);
const claim2 = save.claimRewardedAd(firstRes.attemptId, firstRes.amount);
check(firstRes.rewarded === true && claim1.ok === true && claim2.ok === false && save.data.coins === coinsStart + 500, 'Duplicate reward callbacks & token replay grant exactly 500 coins once');

// 4d. Cooldown check immediately after valid reward
const coolRes = await ads.showRewardedAd();
check(coolRes.rewarded === false && /wait/i.test(coolRes.reason), '15s cooldown blocks immediate back-to-back reward ad');

// 4e. Offline check
Object.defineProperty(globalThis, 'navigator', { value: { onLine: false, userAgent: 'node-test' }, configurable: true });
const offlineRes = await ads.showRewardedAd();
check(offlineRes.rewarded === false && /internet/i.test(offlineRes.reason), 'Offline mode returns clear message with 0 coins');
Object.defineProperty(globalThis, 'navigator', { value: { onLine: true, userAgent: 'node-test' }, configurable: true });
ads.dispose();

// 4f. Shared daily limit (8/day = 4,000 coins max)
for (let i = 2; i <= 8; i++) save.claimRewardedAd(`ad_daily_${i}`, 500);
check(save.getRewardedAdCountToday() === 8 && save.data.coins === coinsStart + 4000, 'Shared daily limit tracks 8 ads = 4,000 coins max');
const limitPlugin = makeMockPlugin({ canRequestAds: true });
const limitAds = createAdMobService({ save, pluginOverride: limitPlugin });
const limitRes = await limitAds.showRewardedAd();
check(limitRes.rewarded === false && /Daily limit/i.test(limitRes.reason), '9th rewarded ad blocked cleanly by shared daily limit');
// 4g. Privacy Options does NOT invoke showPrivacyOptionsForm when NOT_REQUIRED
const privResNotReq = await limitAds.showPrivacyOptions();
check(
  privResNotReq.ok === false &&
  /no additional ad privacy choices are required/i.test(privResNotReq.reason) &&
  !limitPlugin.calls.includes('showPrivacyOptionsForm'),
  'Privacy Options skips showPrivacyOptionsForm cleanly when NOT_REQUIRED'
);
// 4h. Privacy Options wraps raw SDK error in user-friendly message
const failPrivPlugin = {
  ...makeMockPlugin({ canRequestAds: true }),
  async requestConsentInfo() {
    return { status: 'OBTAINED', canRequestAds: true, isConsentFormAvailable: true, privacyOptionsRequirementStatus: 'REQUIRED' };
  },
  async showPrivacyOptionsForm() { throw new Error('Error when show privacy form'); },
};
const failPrivAds = createAdMobService({ save, pluginOverride: failPrivPlugin });
const failPrivRes = await failPrivAds.showPrivacyOptions();
check(
  failPrivRes.ok === false && !/Error when show privacy form/i.test(failPrivRes.reason),
  'Privacy Options hides raw SDK error and returns user-friendly message'
);
failPrivAds.dispose();
limitAds.dispose();

// 5. HTML, AndroidManifest & Gradle checks
const html = fs.readFileSync('index.html', 'utf8');
check((html.match(/id="btn-privacy-options"/g) || []).length === 1, 'Exactly 1 Privacy Options button in index.html');
check((html.match(/id="btn-garage-watch-ad"/g) || []).length === 1, 'Exactly 1 Garage Watch Ad button in index.html');
check((html.match(/id="btn-rewards-watch-ad"/g) || []).length === 1, 'Exactly 1 Rewards Watch Ad button in index.html');
const idxClaim = html.indexOf('id="btn-claim-daily"');
const idxWatch = html.indexOf('id="btn-rewards-watch-ad"');
const idxMissions = html.indexOf('id="daily-mission-list"');
check(idxClaim > -1 && idxWatch > idxClaim && idxMissions > idxWatch, 'Daily Rewards Watch Ad button below Login Streak and above Daily Missions');
check((html.match(/Watch Ad &amp; Earn \+500 Coins/g) || []).length === 2, 'Exact label "Watch Ad & Earn +500 Coins" on both buttons');

const manifest = fs.readFileSync('android/app/src/main/AndroidManifest.xml', 'utf8');
check(manifest.includes('android:value="${admobAppId}"'), 'AndroidManifest uses centralized ${admobAppId} placeholder');

const gradle = fs.readFileSync('android/app/build.gradle', 'utf8');
check(gradle.includes("project.findProperty('admobProd') ?: 'false'"), 'Gradle defaults admobProd to false (test mode)');
check(gradle.includes(OFFICIAL_TEST_APP_ID) && gradle.includes('ca-app-pub-5002989735900639~7724716692'), 'Gradle stores test default & production App ID');
check(gradle.includes('applicationId "com.nitrorush.game"'), 'Permanent package ID com.nitrorush.game preserved');

console.log(`\n=== SUMMARY: ${passed} passed, ${failed} failed ===`);
process.exit(failed > 0 ? 1 : 0);
