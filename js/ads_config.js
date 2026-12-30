// ============================================================================
// ads_config.js — Centralized Rewarded-Only Google AdMob Configuration
//
// SECURITY & POLICY:
// - Rewarded ads ONLY (banner and interstitial ads are permanently disabled).
// - Uses Google's OFFICIAL Android TEST identifiers by default.
// - Production IDs are stored safely here for later activation ONLY after
//   explicit AdMob approval.
// - Do NOT set mode: 'production' or allowLiveAds: true until explicitly
//   authorized! Never put private keys or API secrets in frontend code.
// ============================================================================

import { LEGAL_CONFIG } from './legal_config.js';

export const OFFICIAL_TEST_APP_ID = 'ca-app-pub-3940256099942544~3347511713';
export const OFFICIAL_TEST_REWARDED_ID = 'ca-app-pub-3940256099942544/5224354917';

// Verified Google UMP SDK 4.0.0 ConsentDebugSettings.DebugGeography integer constants
// (Supported directly by @capacitor-community/admob@8.5.1 AdConsentExecutor.java)
export const UMP_DEBUG_GEOGRAPHY = {
  DISABLED: 0,
  EEA: 1,
  NOT_EEA: 2, // Deprecated in UMP SDK; prefer OTHER
  REGULATED_US_STATE: 3,
  OTHER: 4,
};

export const ADMOB_CONFIG = {
  // 'test' | 'production'
  mode: 'test',

  // Safety interlock: live ads stay blocked unless explicitly approved
  allowLiveAds: false,

  // Rewarded-only monetization flags (banners & interstitials disabled)
  bannerEnabled: false,
  interstitialEnabled: false,

  // Add hashed Android device IDs here during future production testing so
  // designated devices always continue receiving test advertisements.
  testingDevices: [],

  // Official Google AdMob Android TEST IDs (safe for development & emulators)
  // Source: https://developers.google.com/admob/android/test-ads
  test: {
    appId: OFFICIAL_TEST_APP_ID,
    rewardedId: OFFICIAL_TEST_REWARDED_ID,
  },

  // Official Nitro Rush 3D production Android AdMob IDs (INACTIVE while mode='test' / allowLiveAds=false)
  production: {
    appId: 'ca-app-pub-5002989735900639~7724716692',
    rewardedId: 'ca-app-pub-5002989735900639/1622342776',
  },

  // Rewarded advertisement economy rules (shared across Garage & Daily Rewards)
  rewarded: {
    coinReward: 500,
    dailyLimit: 8,       // Max 8 rewarded ads/day = max 4,000 coins/day
    cooldownMs: 15000,   // 15 seconds between completed rewards
  },

  // Pulls verified public Privacy Policy URL from centralized legal_config.js.
  // Offline locally bundled Privacy Policy remains accessible in-game at all times.
  privacyPolicyUrl: LEGAL_CONFIG.publicUrls.privacyPolicy,

  // Content rating suitability (matches all-ages racing audience)
  maxAdContentRating: 'General',
  tagForChildDirectedTreatment: false,
  tagForUnderAgeOfConsent: false,

  // TEST-ONLY UMP region simulation (ALWAYS stripped/disabled in production mode!).
  // Use official UMP DebugGeography constants during emulator/device QA only.
  umpDebug: {
    enabled: false,
    debugGeography: UMP_DEBUG_GEOGRAPHY.DISABLED,
    testDeviceIdentifiers: [],
  },
};

const ADMOB_APP_ID_RE = /^ca-app-pub-\d{16}~\d{10}$/;
const ADMOB_UNIT_ID_RE = /^ca-app-pub-\d{16}\/\d{10}$/;

/**
 * Resolves the active rewarded-only ad configuration safely.
 * Always falls back to Google's official test IDs unless:
 *   1) mode === 'production'
 *   2) allowLiveAds === true
 *   3) Both production App ID and Rewarded Ad Unit ID match AdMob format
 *   4) Neither production ID is accidentally set to a Google test ID
 */
export function getActiveAdConfig(cfg = ADMOB_CONFIG) {
  const wantsProd = cfg.mode === 'production' && cfg.allowLiveAds === true;
  const prodAppId = String(cfg.production?.appId || '').trim();
  const prodRewardedId = String(cfg.production?.rewardedId || '').trim();
  const prodValid =
    wantsProd &&
    ADMOB_APP_ID_RE.test(prodAppId) &&
    ADMOB_UNIT_ID_RE.test(prodRewardedId) &&
    prodAppId !== OFFICIAL_TEST_APP_ID &&
    prodRewardedId !== OFFICIAL_TEST_REWARDED_ID;

  const usingProduction = prodValid;
  const ids = usingProduction ? cfg.production : cfg.test;
  const rawUmpDebug = cfg.umpDebug || {};
  const validGeo = Object.values(UMP_DEBUG_GEOGRAPHY).includes(Number(rawUmpDebug.debugGeography))
    ? Number(rawUmpDebug.debugGeography)
    : UMP_DEBUG_GEOGRAPHY.DISABLED;
  // Strictly exclude UMP debug overrides from production mode
  const umpDebug = !usingProduction && rawUmpDebug.enabled === true
    ? {
      enabled: true,
      debugGeography: validGeo,
      testDeviceIdentifiers: Array.isArray(rawUmpDebug.testDeviceIdentifiers)
        ? rawUmpDebug.testDeviceIdentifiers.map((x) => String(x || '').trim()).filter(Boolean)
        : [],
    }
    : { enabled: false, debugGeography: UMP_DEBUG_GEOGRAPHY.DISABLED, testDeviceIdentifiers: [] };

  return {
    isTesting: !usingProduction,
    mode: usingProduction ? 'production' : 'test',
    bannerEnabled: false,
    interstitialEnabled: false,
    testingDevices: Array.isArray(cfg.testingDevices) ? [...cfg.testingDevices] : [],
    appId: ids.appId,
    rewardedId: ids.rewardedId,
    rewarded: cfg.rewarded,
    privacyPolicyUrl: cfg.privacyPolicyUrl,
    maxAdContentRating: cfg.maxAdContentRating,
    tagForChildDirectedTreatment: Boolean(cfg.tagForChildDirectedTreatment),
    tagForUnderAgeOfConsent: Boolean(cfg.tagForUnderAgeOfConsent),
    umpDebug,
  };
}
