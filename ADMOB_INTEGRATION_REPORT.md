# Nitro Rush 3D — Google AdMob Integration Report

**Date:** 2026-12-27  
**Plugin:** `@capacitor-community/admob@8.5.1` (Capacitor `8.7.2` preserved — **not upgraded**)  
**Current Mode:** **`test` ONLY** (Google's official Android test IDs; live ads strictly locked behind `allowLiveAds: false`)

---

## 1. Configuration Overview

All AdMob configuration lives in a single centralized module: [js/ads_config.js](js/ads_config.js).

| Setting | Current Value (Official Google TEST) | Notes |
| --- | --- | --- |
| `mode` | `'test'` | Default safe development mode |
| `allowLiveAds` | `false` | Safety interlock — prevents accidental live ads |
| **App ID** (`AndroidManifest.xml` + `ads_config.js`) | `ca-app-pub-3940256099942544~3347511713` | Replace before Google Play release |
| **Banner Ad Unit ID** | `ca-app-pub-3940256099942544/6300978111` | Garage only, `BOTTOM_CENTER` |
| **Interstitial Ad Unit ID** | `ca-app-pub-3940256099942544/1033173712` | Solo post-race only, frequency capped |
| **Rewarded Ad Unit ID** | `ca-app-pub-3940256099942544/5224354917` | Garage & Daily Rewards `Watch Ad` buttons |
| `rewarded.coinReward` | `500` coins | Granted only after official reward callback |
| `rewarded.dailyLimit` | `8` ads / day | Prevents reward farming |
| `rewarded.cooldownMs` | `15000` ms (15s) | Prevents spam taps |
| `interstitial.minCompletedRacesBetweenAds` | `3` solo races | Never after every race |
| `interstitial.minIntervalMs` | `150000` ms (2.5 min) | Minimum gap between interstitials |
| `privacyPolicyUrl` | `https://yourstudio.example.com/nitro-rush-3d/privacy-policy` | Placeholder — replace with live URL before publishing |

**Safety interlock:** `getActiveAdConfig()` automatically stays in `test` mode unless **both** `mode: 'production'` **and** `allowLiveAds: true` are set **and** all 4 production IDs match Google AdMob's exact format (`ca-app-pub-xxxxxxxxxxxxxxxx~xxxxxxxxxx` / `/xxxxxxxxxx`).

---

## 2. How Each Ad Format & Policy Requirement Is Implemented

1. **Rewarded Ads (`js/ads.js`, `js/ui.js`, `js/storage.js`):**
   - Added **Watch Ad & Earn +★ 500** button in both **Garage** and **Daily Rewards** modal with daily usage display (`0/8 today`).
   - Clicking first opens the confirmation dialog clearly explaining the reward before playback starts.
   - Coins are granted **only** after the official `onRewardedVideoAdReward` callback confirms the reward (`earned === true`).
   - Closing early, skipping, cancelling, failing, or losing internet yields **0 coins** and shows a clear message.
   - Single-use `attemptId` tokens + persisted `claimedRewardIds` in `localStorage` prevent duplicate callbacks and double coin grants.
   - Passes `ssv: { userId, customData }` on rewarded requests so AdMob **Server-Side Verification (SSV)** can be attached on the backend later.

2. **Interstitial Ads (`js/ads.js`, `js/game.js`):**
   - Triggered only on the Results screen after a completed **solo** Endless or Drag race.
   - Strictly blocked during active racing, loading, countdowns, and **all multiplayer matches**.
   - Requires at least **3 completed solo races**, **2.5 minutes** since the previous interstitial, valid UMP consent, and a preloaded ad (never stalls the player waiting to load).

3. **Banner Ads (`js/ads.js`, `js/game.js`, `css/style.css`):**
   - Shown **only** in the **Garage** (`BOTTOM_CENTER`, `BANNER`).
   - Hidden immediately when leaving Garage (Main Menu, Workshop, World Maps, Endless, Drag, Multiplayer, Pause, Results).
   - Listens to `bannerAdSizeChanged` and dynamically applies `body.ad-banner-active` bottom padding (`--ad-banner-h`) so Garage buttons and lists never overlap the banner.

4. **Consent & Privacy (Google UMP):**
   - Runs `requestConsentInfo()` and shows `showConsentForm()` when `isConsentFormAvailable && status === 'REQUIRED'`.
   - Requests/initializes ads **only** when `canRequestAds === true`.
   - Added a **Privacy & Ads** section in **Settings** with a **Privacy Options** button (`showPrivacyOptionsForm()`) and an accessible **Privacy Policy** link (`rel="noopener noreferrer"`).

5. **Performance & Safety:**
   - Uses `window.Capacitor?.Plugins?.AdMob` directly (no bare `@capacitor-community/admob` browser imports) with a safe `safeAddListener()` helper supporting both Promise returns and Capacitor 8 Android `JSExport` synchronous handles.
   - Initialized asynchronously (`setTimeout(..., 800)`) — never blocks Three.js startup.
   - Mutes game audio cleanly during full-screen ads and restores previous mute setting after dismissal.
   - Gracefully handles offline mode, missing ads, and web browsers without throwing errors.
   - **Zero secrets** or private keys stored in frontend code.

---

## 3. Files Created or Modified

**Created:**
- [js/ads_config.js](js/ads_config.js) — Centralized test/production AdMob IDs, limits, and safety interlocks
- [js/ads.js](js/ads.js) — Async AdMob service (UMP consent, rewarded, interstitial, banner, safe listener wrapper)
- [qa/test_admob.mjs](qa/test_admob.mjs) — Automated verification suite for AdMob config, caps, dedup, HTML & Android manifest
- `ADMOB_INTEGRATION_REPORT.md` — This report

**Modified:**
- [android/app/src/main/AndroidManifest.xml](android/app/src/main/AndroidManifest.xml) — Added Google's official test `com.google.android.gms.ads.APPLICATION_ID` meta-data
- [js/storage.js](js/storage.js) — Added sanitized `rewardedAdStats`, `getRewardedAdCountToday()`, and duplicate-safe `claimRewardedAd()`
- [js/ui.js](js/ui.js) — Added `refreshAdUI()`, `promptWatchRewardedAd()` confirmation flow, and Privacy Options binding
- [js/game.js](js/game.js) — Wired async AdMob init, audio mute during full-screen ads, Garage-only banner toggle, solo post-race interstitial trigger, and clean disposal
- [index.html](index.html) — Added Watch Ad buttons (Garage & Rewards) and single **Privacy & Ads** section in Settings
- [css/style.css](css/style.css) — Added `.btn-reward-ad`, `.privacy-row`, and overlap-safe `body.ad-banner-active #garage-screen` padding

**Unchanged (Preserved):**
- Capacitor 8 (`@capacitor/core@8.7.2`, `@capacitor/android@8.7.2`, `@capacitor/cli@8.7.2`, `@capacitor/app@8.1.3`)
- Game physics, graphics, vehicles, maps, day/night & weather systems, Render backend URL, CORS, and multiplayer room logic.

---

## 4. Test Results Actually Performed

- **JS Syntax Checks (`node --check` on `ads_config.js`, `ads.js`, `storage.js`, `ui.js`, `game.js`):** `ADMOB_SYNTAX_OK`
- **`npm run cap:sync`:** Copied **24** runtime web asset files into `./www`; synced **2 Android plugins**: `@capacitor-community/admob@8.5.1` and `@capacitor/app@8.1.3` (`Sync finished in 0.34s`).
- **[qa/test_admob.mjs](qa/test_admob.mjs):** **22 passed, 0 failed** (test mode default, official test IDs, production safety interlocks, interstitial race/multiplayer/consent/cooldown caps, duplicate rewarded token blocking, daily counter, HTML uniqueness, AndroidManifest & Gradle plugin link).
- **[qa/qa_suite.mjs](qa/qa_suite.mjs):** **28 passed, 0 failed**
- **[qa/test_env_and_cleanup.mjs](qa/test_env_and_cleanup.mjs):** **27 passed, 0 failed**

---

## 5. Remaining Manual & Real-Device Steps

1. **Rebuild & test in Android Studio (emulator or physical Android phone):**
   - Run `npx cap open android` → **Build → Clean Project** → **Run ▶**.
   - Test **Watch Ad & Earn +★ 500** in Garage and Rewards (verify coins increase ONLY after completing the Google test video ad, and closing early grants 0 coins).
   - Verify the test **Banner** appears at the bottom of Garage without overlapping buttons, and disappears on Main Menu/Workshop/Maps/Racing.
   - Complete 3+ solo races (wait 2.5 min) to verify the test **Interstitial** triggers naturally after Results and never during multiplayer or gameplay.
   - Verify **Settings → Privacy Options** and **Privacy Policy** link.
   - Test offline mode (airplane mode) to verify graceful failure messages with zero crashes.
2. **Optional Server-Side Verification (SSV) for Rewarded Ads:**
   - Before relying on rewarded coins in competitive economies, configure AdMob SSV pointing to a dedicated HTTPS backend endpoint that verifies Google's ECDSA signature against Google's public keys before crediting coins.
3. **Before Publishing to Google Play (DO NOT switch before approval):**
   - Replace the placeholder package ID (`com.yourstudio.nitrorush3d`) with your real studio ID.
   - Host your real Privacy Policy page and update `privacyPolicyUrl` in [js/ads_config.js](js/ads_config.js).
   - Configure GDPR/UMP consent message in your AdMob console.
   - Add your real `appId`, `bannerId`, `interstitialId`, and `rewardedId` into `ADMOB_CONFIG.production` in `js/ads_config.js`, update `com.google.android.gms.ads.APPLICATION_ID` in `AndroidManifest.xml`, set `mode: 'production'` and `allowLiveAds: true`, then run `npm run cap:sync`.
   - Complete Google Play **Data safety** and **Ads declaration** forms.
