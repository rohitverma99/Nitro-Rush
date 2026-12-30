# Nitro Rush 3D — Rewarded-Only Google AdMob Configuration Report

**Date:** 2026-12-28  
**Game:** Nitro Rush 3D (`com.nitrorush.game`)  
**Capacitor / Plugin:** Capacitor `8.7.2`, `@capacitor-community/admob@8.5.1` *(preserved — not upgraded or reinstalled)*  
**Current Mode:** **`test` ONLY** (`mode: 'test'`, `allowLiveAds: false`, Gradle `admobProd=false`)  
**Ad Formats:** **Rewarded Ads ONLY** *(Banner and Interstitial ads completely disabled in both test and production modes)*

> **Important:** Live production advertisements are **NOT** active, and this report does **NOT** claim AdMob approval has been obtained.

---

## 1. Files Inspected & Modified

**Inspected:**
- `js/ads_config.js`
- `js/ads.js`
- `js/game.js`
- `js/ui.js`
- `js/storage.js`
- `index.html`
- `css/style.css`
- `android/app/build.gradle`
- `android/app/src/main/AndroidManifest.xml`
- `qa/test_admob.mjs`

**Modified:**
- [js/ads_config.js](js/ads_config.js) — Stored official production App ID & Rewarded Ad Unit ID alongside Google's official test IDs; added `bannerEnabled: false`, `interstitialEnabled: false`, `testingDevices: []`, and stricter production safety interlocks.
- [js/ads.js](js/ads.js) — Removed ALL banner & interstitial initialization, loading, display, retry timers, and listeners. Hardened rewarded-only flow (duplicate reward prevention, rapid-tap guard, `visibilitychange` resume handling, timer cleanup, `testingDevices` forwarding, UMP consent gating).
- [android/app/build.gradle](android/app/build.gradle) — Added centralized `manifestPlaceholders.admobAppId` defaulting strictly to the official Google test App ID unless `-PadmobProd=true` is explicitly passed. Preserved `com.nitrorush.game`, `signingConfigs.release`, `minifyEnabled false`, `versionCode 1`, and `versionName "1.0"`.
- [android/app/src/main/AndroidManifest.xml](android/app/src/main/AndroidManifest.xml) — Replaced hardcoded App ID with `${admobAppId}`.
- [js/game.js](js/game.js) — Removed all `ads.setBannerAllowed`, `onBannerSizeChange`, `ads.recordCompletedRace`, and `ads.maybeShowInterstitialAfterRace` hooks.
- [css/style.css](css/style.css) — Removed unused `body.ad-banner-active #garage-screen` and `--ad-banner-h` banner spacing (without redesigning the Garage).
- [qa/test_admob.mjs](qa/test_admob.mjs) — Replaced legacy banner/interstitial tests with **37** comprehensive rewarded-only unit, mock-SDK, interlock, and manifest checks.

**Unchanged (Preserved):**
- Multiplayer backend, Render server URL, env vars, CORS, Socket.IO events, room system, drag racing, car models, graphics, physics, maps, weather/day-night cycle, collision cleanup, `com.nitrorush.game`, signing config, existing keystore, existing signed `app-release.apk`, and saved player progress.

---

## 2. Production & Test Identifiers Configured

| Identifier | Active (Test Mode Default) | Stored Production Value (Inactive) |
| --- | --- | --- |
| **Android AdMob App ID** | `ca-app-pub-3940256099942544~3347511713` | `ca-app-pub-5002989735900639~7724716692` |
| **Rewarded Ad Unit ID** | `ca-app-pub-3940256099942544/5224354917` | `ca-app-pub-5002989735900639/1622342776` |

**Safety interlocks in `getActiveAdConfig()`:**
Live production ads stay blocked and fall back to official Google test IDs unless **all** of the following hold:
1. `ADMOB_CONFIG.mode === 'production'`
2. `ADMOB_CONFIG.allowLiveAds === true`
3. Both `production.appId` and `production.rewardedId` match AdMob regex format
4. Neither production ID is accidentally equal to a Google test ID

---

## 3. Banner & Interstitial Removal Confirmation

- `js/ads.js` contains **zero** calls or listeners for `showBanner`, `prepareBanner`, `resumeBanner`, `hideBanner`, `removeBanner`, `prepareInterstitial`, `showInterstitial`, `BANNER_EVENTS`, or `INTERSTITIAL_EVENTS`.
- `js/game.js` contains **zero** banner or post-race interstitial hooks (no ads interrupt racing, countdowns, loading, results, or multiplayer).
- `css/style.css` removes unused banner spacing (`ad-banner-active`, `--ad-banner-h`).
- `@capacitor-community/admob@8.5.1` SDK remains installed solely for rewarded ads and Google UMP consent.

---

## 4. Rewarded Advertisement Rules & Error Handling

- **Available in:** **Garage** (`#btn-garage-watch-ad`) and **Daily Rewards** (`#btn-rewards-watch-ad`, placed below Login Streak and above Daily Missions).
- **Exact Label:** `Watch Ad & Earn +500 Coins` (confirmation modal clearly explains the reward before playback).
- **Reward:** **500 coins** per valid completion, granted **only** after the official `onRewardedVideoAdReward` callback.
- **Shared Daily Limit:** **8 ads/day** = **4,000 coins max/day**, persisted across restarts in `localStorage`.
- **Cooldown:** **15 seconds** between completed reward ads.
- **SSV Prepared:** Passes `ssv: { userId, customData }` on `prepareRewardVideoAd()` ready for future backend verification.
- **Handled Edge Cases:** No internet (`navigator.onLine === false`), ad unavailable, load/show failure, early close without earning (0 coins), duplicate reward callbacks, rapid repeated taps, daily limit reached, active cooldown, app background/resume (`visibilitychange`), audio mute/restore on dismissal, and cleanup of pending timers on `dispose()`.
- **Privacy & Consent:** Google UMP consent (`requestConsentInfo`, `showConsentForm`, `showPrivacyOptionsForm`), **Privacy Options** button, and **Privacy Policy** link preserved in **Settings** (placeholder URL kept untouched).

---

## 5. QA Test Results

All checks executed locally against actual source and synced assets:

- **JS syntax checks (`node --check`):** `SYNTAX_OK` (`ads_config.js`, `ads.js`, `game.js`, `ui.js`)
- **`qa/test_admob.mjs`:** **37 passed, 0 failed**
  - Test mode default, official test IDs, stored production IDs, all safety interlocks, zero banner/interstitial code, UMP consent denial block, early close = 0 coins, audio mute/restore, rapid double-tap block, duplicate callback + token replay dedup = exactly 500 coins, 15s cooldown, offline handling, shared 8/day = 4,000 max cap, 9th ad blocked, HTML button placement & labels, `${admobAppId}` manifest placeholder, Gradle `admobProd=false` default, `com.nitrorush.game` preservation.
- **`qa/qa_suite.mjs`:** **28 passed, 0 failed**
- **`qa/test_env_and_cleanup.mjs`:** **27 passed, 0 failed**
- **`npm run cap:sync`:** Copied **24** runtime web asset files into `./www` and synced `@capacitor-community/admob@8.5.1` + `@capacitor/app@8.1.3` (`Sync finished in 1.244s`).
- **Asset Hash Parity:** `src == www == android/app/src/main/assets/public` verified `True` for `js/ads_config.js`, `js/ads.js`, `js/game.js`, and `css/style.css`.

---

## 6. Android Build Results

- **`gradlew.bat assembleDebug --no-daemon --console=plain`:** **`BUILD SUCCESSFUL in 1m 10s`** (`153 actionable tasks: 47 executed, 106 up-to-date`).
- **Merged Debug Manifest Verification:** Confirmed `com.google.android.gms.ads.APPLICATION_ID` resolved cleanly to the official **TEST** App ID (`ca-app-pub-3940256099942544~3347511713`) — **NOT** the production App ID.
- **Existing Signed Release APK:** Left untouched (not overwritten).

---

## 7. Remaining Issues / Items Requiring Real Device or Approval

- **Emulator/device visual test still required:** Real rewarded test-ad video playback, UMP consent UI, audio mute/restore, background/resume during playback, and offline UX must be tested on an Android emulator or physical device using the new debug APK.
- **Privacy Policy URL placeholder:** `privacyPolicyUrl` in `js/ads_config.js` is still `https://yourstudio.example.com/nitro-rush-3d/privacy-policy` — replace with your real live Privacy Policy URL before releasing live ads.
- **Optional SSV Backend Verification:** Client-side deduplication and daily caps are active; for tamper-proof economies, add an HTTPS AdMob SSV verification endpoint later.
- **AdMob Account Approval:** Live ads must remain disabled until Google AdMob approves your app and you explicitly authorize production activation.

---

## 8. Production Activation Procedure (ONLY After AdMob Approval & Your Authorization)

1. **Pre-requisites:**
   - Receive Google AdMob app approval for **Nitro Rush 3D** (`com.nitrorush.game`).
   - Host your live Privacy Policy page and publish a GDPR/UMP consent message in your AdMob console.
   - Add `app-ads.txt` if hosting a developer website for AdMob verification.
2. **Update [js/ads_config.js](js/ads_config.js):**
   - Set `privacyPolicyUrl` to your real live URL.
   - Add your hashed test device ID(s) to `testingDevices: ['YOUR_HASHED_DEVICE_ID']` so your own phone continues receiving test ads during production verification (never click your own live ads!).
   - Set `mode: 'production'` and `allowLiveAds: true`.
3. **Update Version in [android/app/build.gradle](android/app/build.gradle):**
   - Increment `versionCode` (e.g. `1` → `2`) and update `versionName` (e.g. `"1.0"` → `"1.1"`).
4. **Sync Web Assets to Android:**
   ```powershell
   npm run cap:sync
   ```
5. **Build Signed Release APK Using Production App ID (`-PadmobProd=true`):**
   ```powershell
   $env:JAVA_HOME = 'C:\Program Files\Android\Android Studio\jbr'
   $env:ANDROID_HOME = "$env:LOCALAPPDATA\Android\Sdk"
   Set-Location android
   .\gradlew.bat assembleRelease -PadmobProd=true --no-daemon --console=plain
   ```
   *(Uses your existing gitignored `android/keystore.properties` — never commit or share passwords!)*
6. **Verify Before Distributing:**
   - Confirm merged release manifest shows `ca-app-pub-5002989735900639~7724716692`.
   - Confirm `apksigner verify` passes on `android/app/build/outputs/apk/release/app-release.apk`.
   - Test on a designated test device (`testingDevices`) to verify **Test Ad** label appears on your own phone.
7. **Rollback Procedure (Restore Test Mode Immediately):**
   - Set `mode: 'test'` and `allowLiveAds: false` in `js/ads_config.js`.
   - Run `npm run cap:sync`.
   - Rebuild without `-PadmobProd=true` (defaults automatically to `ca-app-pub-3940256099942544~3347511713`!).
