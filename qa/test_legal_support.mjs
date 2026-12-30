// ============================================================================
// qa/test_legal_support.mjs — Automated QA Suite for Privacy, Legal,
// Customer Support, Report a Bug, Data Deletion, About & public-legal pages
// ============================================================================

import fs from 'node:fs';
import {
  LEGAL_CONFIG,
  SUPPORT_CATEGORIES,
  buildSupportEmailBody,
  getCategoryMailto,
  getDataDeletionMailto,
} from '../js/legal_config.js';
import { PRIVACY_POLICY_SECTIONS, TERMS_CONDITIONS_SECTIONS } from '../js/legal_content.js';
import { ADMOB_CONFIG, getActiveAdConfig } from '../js/ads_config.js';

let passed = 0;
let failed = 0;
function check(cond, name, detail = '') {
  if (cond) { passed++; console.log(`  [PASS] ${name}`); }
  else { failed++; console.error(`  [FAIL] ${name}${detail ? ' — ' + detail : ''}`); }
}

console.log('=== NITRO RUSH 3D — PRIVACY, LEGAL & SUPPORT QA SUITE ===\n');

// 1. Confirmed developer & app metadata
check(LEGAL_CONFIG.gameName === 'Nitro Rush 3D', 'Game name matches Nitro Rush 3D');
check(LEGAL_CONFIG.developerName === 'Retro Games', 'Developer name matches Retro Games');
check(LEGAL_CONFIG.supportEmail === 'nitrorush.support@gmail.com', 'Official support email matches nitrorush.support@gmail.com');
check(LEGAL_CONFIG.packageId === 'com.nitrorush.game', 'Package ID matches com.nitrorush.game');

// Match actual Android build.gradle versionName / versionCode
const gradle = fs.readFileSync('android/app/build.gradle', 'utf8');
check(gradle.includes(`versionName "${LEGAL_CONFIG.appVersion}"`), `App version matches build.gradle versionName (${LEGAL_CONFIG.appVersion})`);
check(gradle.includes(`versionCode ${LEGAL_CONFIG.versionCode}`), `Version code matches build.gradle versionCode (${LEGAL_CONFIG.versionCode})`);

// 2. Verified live HTTPS legal & support URLs (zero placeholder/fake URLs)
const EXPECTED_LEGAL_BASE = 'https://odd-bird-ba39.nitrorush-support.workers.dev';
check(LEGAL_CONFIG.publicUrls.home === EXPECTED_LEGAL_BASE, 'publicUrls.home matches verified Cloudflare Workers URL');
check(LEGAL_CONFIG.publicUrls.privacyPolicy === `${EXPECTED_LEGAL_BASE}/privacy`, 'publicUrls.privacyPolicy matches verified URL');
check(LEGAL_CONFIG.publicUrls.terms === `${EXPECTED_LEGAL_BASE}/terms`, 'publicUrls.terms matches verified URL');
check(LEGAL_CONFIG.publicUrls.support === `${EXPECTED_LEGAL_BASE}/support`, 'publicUrls.support matches verified URL');
check(LEGAL_CONFIG.publicUrls.dataDeletion === `${EXPECTED_LEGAL_BASE}/data-deletion`, 'publicUrls.dataDeletion matches verified URL');
check(
  Object.values(LEGAL_CONFIG.publicUrls).every((u) => u.startsWith('https://') && !/example\.com/i.test(u)),
  'All publicUrls use HTTPS and contain zero placeholder domains'
);
check(ADMOB_CONFIG.privacyPolicyUrl === `${EXPECTED_LEGAL_BASE}/privacy`, 'ads_config.js privacyPolicyUrl matches verified Privacy Policy URL');

const html = fs.readFileSync('index.html', 'utf8');
check(!/yourstudio\.example\.com|example\.com/i.test(html), 'index.html contains zero placeholder URLs');
check(!/mailto:(?!nitrorush\.support@gmail\.com)/i.test(html), 'No unexpected mailto addresses in index.html');

// 3. Settings Support & Legal section (all 7 required buttons, zero duplicates)
for (const id of [
  'btn-legal-privacy',
  'btn-legal-terms',
  'btn-legal-support',
  'btn-legal-bug',
  'btn-privacy-options',
  'btn-legal-deletion',
  'btn-legal-about',
  'btn-legal-open-online',
  'btn-support-open-web',
  'btn-del-open-web',
  'legal-doc-modal',
  'support-modal',
  'bug-modal',
  'deletion-modal',
  'about-modal',
]) {
  check((html.match(new RegExp(`id="${id}"`, 'g')) || []).length === 1, `Exactly 1 #${id} in index.html`);
}
check((html.match(/SUPPORT &amp; LEGAL/g) || []).length === 1, 'Exactly 1 Support & Legal section in Settings');

// 4. Support categories & mailto templates
check(SUPPORT_CATEGORIES.length === 8, 'All 8 customer support categories defined');
const mpMailto = getCategoryMailto('multiplayer');
check(mpMailto.startsWith('mailto:nitrorush.support@gmail.com?subject='), 'Category mailto targets nitrorush.support@gmail.com');
check(decodeURIComponent(mpMailto).includes('Nitro Rush 3D — Multiplayer Issue'), 'Multiplayer mailto includes exact subject format');

const delMailto = getDataDeletionMailto();
check(decodeURIComponent(delMailto).includes('Nitro Rush 3D — Data Deletion Request'), 'Data deletion mailto includes exact subject');

const bugBodyDefault = buildSupportEmailBody({ categoryLabel: 'Game Crashes and Bugs', description: 'Crash on menu' });
check(bugBodyDefault.includes('Game Version: 1.1 (Build 2)') && !bugBodyDefault.includes('Android Version:') && !bugBodyDefault.includes('Device Model:'), 'Bug report omits device fields unless user opts in');
const bugBodyOptIn = buildSupportEmailBody({ categoryLabel: 'Game Crashes and Bugs', description: 'Crash', androidVersion: '14', deviceModel: 'Pixel 5' });
check(bugBodyOptIn.includes('Android Version: 14') && bugBodyOptIn.includes('Device Model: Pixel 5'), 'Bug report includes optional device details only when opted in');

// 5. Offline Privacy Policy & Terms content checks
const privacyText = JSON.stringify(PRIVACY_POLICY_SECTIONS);
const termsText = JSON.stringify(TERMS_CONDITIONS_SECTIONS);
check(PRIVACY_POLICY_SECTIONS.length >= 10, 'Privacy Policy has full structured sections');
check(privacyText.includes('nitrorush.support@gmail.com') && privacyText.includes('Retro Games') && privacyText.includes('Render') && privacyText.includes('Google AdMob'), 'Privacy Policy accurately reflects developer, email, Render, and AdMob');
check(privacyText.includes('policies.google.com/privacy') && privacyText.includes('policies.google.com/technologies/ads'), 'Privacy Policy includes official Google links');
check(termsText.includes('no real-world monetary value') && termsText.includes('no refund policy') && termsText.includes('19 original fictional vehicles'), 'Terms cover virtual coins, no-IAP refund note, and original fictional vehicles IP clause');

// 6. Local data reset safety (storage.js)
const store = new Map();
globalThis.localStorage = {
  getItem: (k) => store.get(k) || null,
  setItem: (k, v) => store.set(k, v),
  removeItem: (k) => store.delete(k),
};
const { createSaveManager } = await import('../js/storage.js');
const save = createSaveManager();
save.addCoins(5000);
save.buyCar('vw_golf_gti');
check(save.data.unlockedCars.includes('vw_golf_gti') && save.data.coins > 5000, 'Progress stored before reset');
save.resetAllProgress();
check(save.data.unlockedCars.length === 1 && save.data.unlockedCars[0] === 'suzuki_swift' && save.data.coins === 1500, 'resetAllProgress() cleanly restores fresh starter save');

// 7. public-legal static hosting folder checks
const legalFiles = ['index.html', 'privacy.html', 'terms.html', 'support.html', 'data-deletion.html', 'style.css'];
for (const f of legalFiles) {
  const full = `public-legal/${f}`;
  check(fs.existsSync(full), `public-legal/${f} exists`);
  const content = fs.readFileSync(full, 'utf8');
  check(!/MP_REWARD_SECRET|storePassword|keyPassword|yourstudio\.example\.com|example\.com/i.test(content), `public-legal/${f} contains zero secrets or placeholder URLs`);
  if (f.endsWith('.html')) {
    check(content.includes('nitrorush.support@gmail.com') && content.includes('Retro Games'), `public-legal/${f} includes developer name and official email`);
  }
}

// 8. Rewarded-only AdMob test mode preserved
const activeAd = getActiveAdConfig();
check(activeAd.isTesting === true && activeAd.mode === 'test' && activeAd.bannerEnabled === false && activeAd.interstitialEnabled === false, 'AdMob remains strictly in test + rewarded-only mode');

// 9. Confirm AndroidManifest has NO unnecessary permissions
const manifest = fs.readFileSync('android/app/src/main/AndroidManifest.xml', 'utf8');
const perms = manifest.match(/<uses-permission[^>]+>/g) || [];
check(perms.length === 1 && perms[0].includes('android.permission.INTERNET'), 'AndroidManifest keeps only INTERNET permission');

console.log(`\n=== SUMMARY: ${passed} passed, ${failed} failed ===`);
process.exit(failed > 0 ? 1 : 0);
