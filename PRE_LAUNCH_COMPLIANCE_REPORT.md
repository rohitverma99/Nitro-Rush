# Nitro Rush 3D — Pre-Launch Compliance Report
**Date:** December 29, 2026
**Game:** Nitro Rush 3D (`com.nitrorush.game`, v1.0 / versionCode 1)
**Developer:** Retro Games
**Support Email:** `nitrorush.support@gmail.com`
**Target Store:** Samsung Galaxy Store (direct APK / Galaxy Store distribution)
**Monetization Plan:** Optional rewarded ads only (currently **disabled / test mode only**)
**Audience:** All ages, including children (mixed-age)

> **Important Notice:** This report documents engineering audits and technical safeguards implemented during pre-launch preparation. It does **not** constitute legal advice, complete legal compliance certification, or Samsung Galaxy Store / Google AdMob approval. Live production advertisements remain **disabled** (`mode: 'test'`, `allowLiveAds: false`).

---

## 1. Children's Privacy & Neutral Age Screening Implementation

A neutral, mixed-age screening gate has been implemented without collecting birth dates, transmitting personal data, or blocking ordinary gameplay:

- **Minimal local storage (`js/storage.js`):**
  - Added `ageGate: { status: 'unset' }` (allowed values: `'unset' | 'unknown' | 'child' | 'teen' | 'adult'`).
  - **Zero birth date / birth year fields** are collected, stored, or transmitted. Corrupted or extra fields (e.g., `birthDate`) are stripped on load and reset conservatively to `'unset'`.
  - Existing player progress (coins, unlocked cars, maps, customizations, stats, settings) is **100% preserved** during save migration.
- **Neutral UI (`index.html`, `css/style.css`, `js/ui.js`):**
  - First-launch modal (`#age-gate-modal`) presents **three equal-weight neutral buttons** (`Under 13`, `13–17`, `18 or older`) with identical color, size, weight, and zero pre-selection, plus a **`Skip for now`** button (`unknown`).
  - Zero mention of ads, bonuses, or `+500 coins` — does **not** encourage declaring an older age.
  - Pressing Android Hardware Back on the age modal safely records `'unknown'` and enters the menu (never traps the player).
- **Conservative access rules:**
  - `unset`, `unknown`, `child` (Under 13), and `teen` (13–17) → **ALL AdMob & UMP SDK initialization, consent network calls, identifier transmission, and rewarded ad requests are completely blocked** (`0` native plugin calls).
  - Minors (`child`, `teen`) cannot casually self-upgrade their age category to `adult` in Settings (`save.setAgeStatus()` rejects changes away from `child`/`teen`).
  - Ordinary gameplay, races, drag races, missions, achievements, and daily login rewards remain **100% accessible** for every age group.
  - **Garage** and **Daily Rewards** hide the Watch Ad button for ineligible/unknown ages and show a calm neutral note: *"Earn coins by racing, missions & daily rewards. Ads are disabled for this age group."*
  - **Settings → Support & Legal** shows the player's current Age Group status read-only; `Set Age Group` appears only when status is `unset` or `unknown`.

---

## 2. Age-Treatment API Verification (`TFAT` vs `@capacitor-community/admob@8.5.1`)

Direct inspection of the installed native plugin sources (`node_modules/@capacitor-community/admob/android/build.gradle` and `AdMob.java`):

- **Installed native SDK versions:**
  - `com.google.android.gms:play-services-ads`: `25.4.+`
  - `com.google.android.ump:user-messaging-platform`: `4.0.0`
- **Google Tag for Age Treatment (TFAT) status:**
  - Google has deprecated legacy `tagForChildDirectedTreatment` (TFCD) and `tagForUnderAgeOfConsent` (TFUA) in favor of the unified **Tag for Age Treatment (TFAT)** (`CHILD`, `TEEN`, `UNSPECIFIED`).
  - **Finding:** `@capacitor-community/admob@8.5.1`'s `AdMob.java` (`lines 361–425`) **only exposes**:
    - `tagForChildDirectedTreatment` (`boolean | null`)
    - `tagForUnderAgeOfConsent` (`boolean | null`)
    - `maxAdContentRating` (`General`, `ParentalGuidance`, `Teen`, `MatureAudience`)
  - It does **NOT** expose a `TFAT` / `TEEN` native bridge parameter.
  - **Action taken:** No unsupported plugin methods were invented. Instead, **both children (`<13`) and teens (`13–17`) as well as unknown/unset users are strictly blocked from initializing AdMob/UMP at all** until a future plugin upgrade supports native TFAT `TEEN` and legal review approves enabling it.
- **Merged Android Manifest Permissions Audit (`processDebugMainManifest`):**
  - Source `android/app/src/main/AndroidManifest.xml` declares only `android.permission.INTERNET`.
  - However, `play-services-ads:25.4.+` automatically merges these permissions into the compiled APK:
    - `com.google.android.gms.permission.AD_ID`
    - `android.permission.ACCESS_ADSERVICES_AD_ID`
    - `android.permission.ACCESS_ADSERVICES_ATTRIBUTION`
    - `android.permission.ACCESS_ADSERVICES_TOPICS`
    - `android.permission.ACCESS_NETWORK_STATE`
    - `android.permission.WAKE_LOCK`
    - `android.permission.FOREGROUND_SERVICE`
  - **Implication:** For a **mixed-age** app, blocking SDK initialization prevents AdMob from transmitting `AD_ID` for restricted/unknown users at runtime. If you ever convert the app to **children-only** (under 13 exclusively), you must remove `AD_ID` explicitly using `tools:node="remove"`.

---

## 3. AdMob Privacy, Consent & UMP Verification

- **Verified Public Privacy Policy URL:**
  - `https://odd-bird-ba39.nitrorush-support.workers.dev/privacy` (HTTP `200 OK`, linked in both `js/legal_config.js` and `js/ads_config.js`).
  - Related verified live pages: home (`/`), `/terms`, `/support`, `/data-deletion` (all HTTP `200 OK`, offline local policies preserved inside the app).
- **Rewarded-only & Test-mode Safeguards Preserved:**
  - `mode: 'test'`, `allowLiveAds: false`
  - `bannerEnabled: false`, `interstitialEnabled: false`
  - Official test App ID: `ca-app-pub-3940256099942544~3347511713`
  - Official test Rewarded ID: `ca-app-pub-3940256099942544/5224354917`
  - Economy preserved: **500 coins/reward**, **8/day shared limit (4,000 max/day)**, **15s cooldown**, duplicate-callback & replay-token protection.
  - `maxAdContentRating: 'General'`.
- **Google UMP Consent Audit (`js/ads.js`, `AdConsentExecutor.java`):**
  - Consent refresh runs at launch (async, non-blocking after `800ms`) **only for eligible adult users**.
  - Ads are requested **strictly** when `consentInfo.canRequestAds === true`.
  - Refusal, offline state, or UMP network errors leave `canRequestAds = false` and block ad requests cleanly.
  - **Privacy Options** refreshes consent status first, checks `privacyOptionsRequirementStatus === 'REQUIRED'` and `isConsentFormAvailable !== false`, and hides raw SDK errors (`"Error when show privacy form"`) behind user-friendly notices.
- **Test-Only UMP Region Simulation (`UMP_DEBUG_GEOGRAPHY` in `js/ads_config.js`):**
  - Verified directly against UMP SDK 4.0.0 integer constants (`DISABLED: 0`, `EEA: 1`, `NOT_EEA: 2`, `REGULATED_US_STATE: 3`, `OTHER: 4`).
  - `umpDebug` defaults to `{ enabled: false, debugGeography: 0, testDeviceIdentifiers: [] }`.
  - `getActiveAdConfig()` **automatically strips** `umpDebug` whenever production mode is active; `resetConsentForTesting()` also returns `{ ok: false }` in production mode.

---

## 4. Multiplayer Children's Safety Audit (Read-Only)

Inspected `server/index.js` without modifying backend logic or Render deployment:

- **Good existing protections:**
  - Private two-player rooms only (temporary room codes, no public lobby discovery, no open chat/voice/text messaging).
  - Strict username sanitization (`[A-Za-z0-9 _-]`, max 16 chars), ephemeral in-memory storage only (no persistent user database), 10-min room expiry, 15s reconnect grace, per-socket rate limiting, HMAC reward signing.
- **Remaining children's safety risks (require decision before public launch):**
  1. **No profanity / PII filter on usernames** (e.g., a child could type a phone number or offensive word using alphanumeric characters).
  2. **No parental consent gate / block/report-player button** for multiplayer rooms.
  3. **No IP-minimization guarantee documented for Render hosting logs** (verify Render's log retention settings for COPPA/GDPR disclosures).
  4. **No explicit multiplayer age notice** reminding minors not to share real names or contact info.

---

## 5. Complete Asset & Intellectual Property Licensing Inventory

### A. Non-Vehicle Assets

| Asset Category | Source | Known License | Commercial Use | IP Risk | Required Action |
| --- | --- | --- | --- | --- | --- |
| 3D Vehicle Geometry (`js/cars.js`) | Original procedural Three.js lofted geometry | Proprietary (Retro Games) | Yes (geometry code) | **Medium–High** if silhouette deliberately mimics trademarked trade dress | Redesign distinctive silhouettes alongside renaming |
| Textures & Road Signs (`js/textures.js`) | Original procedural CanvasTexture | Proprietary (Retro Games) | Yes | Low (real city names like Mumbai/Tokyo/New York are generally descriptive geographic references) | Audit signage trademarks (avoid branded logos) |
| Audio & Music (`js/audio.js`) | Original procedural Web Audio synth | Proprietary (Retro Games) | Yes | Low | None (zero downloaded MP3/WAV samples) |
| 3D Rendering Engine (`vendor/three.core.js`, `vendor/three.module.js`) | Three.js | MIT License | Yes | Low | Keep MIT copyright notice in attribution/About |
| App Wrapper & Plugins (`@capacitor/*`, `@capacitor-community/admob`) | Capacitor / Community | MIT License | Yes | Low | Keep MIT notices; monitor updates for TFAT |
| App Icon & Launcher Res (`android/app/src/main/res/`) | Project-generated adaptive icons | Proprietary (Retro Games) | Yes | Low | Confirm final branding matches store listing |
| External Fonts / Stock Photos / GLB Models | **None bundled** | N/A | N/A | None | Keep avoiding unverified external assets |
| Real-World City Maps (`js/catalog.js`) | 8 procedural maps (India, New York, Australia, Dubai, Tokyo, London, Switzerland, Los Angeles) | Proprietary (Retro Games) | Yes | Low (ensure no copyrighted skyline sculptures/brand billboards added later) | Standard review |

### B. All 19 Real-World Vehicle Names — Audit & Proposed Fictional Replacements

> **No cars were automatically renamed or replaced** so existing player ownership, screenshots, and saves remain intact pending your approval. Note: **simply renaming a car may not resolve trade-dress issues** if its silhouette/grille/headlights copy a signature commercial design — pair each fictional rename with distinct lighting/grille/rear-wing geometry tweaks.

All 19 vehicles currently use **original procedural geometry** (`js/cars.js`), **zero official logos/badges**, **zero licensed textures**, and **unlicensed real-world manufacturer/model names** → **High trademark/rejection risk on Samsung Galaxy Store**.

| # | Existing `id` (Preserve!) | Current Unlicensed Name | Proposed Original Name | Tier / Price (Preserve) | Visual Redesign Notes for Approval |
| --- | --- | --- | --- | --- | --- |
| 1 | `suzuki_swift` | Suzuki Swift | **Veloce K-Hatch** | Starter / Free | Boxier twin-bar grille, rounded LED ring DRLs, rear ducktail |
| 2 | `vw_golf_gti` | Volkswagen Golf GTI | **Bramwell RS-4** | Starter / 900 | Asymmetric honeycomb intake, split-blade roof spoiler |
| 3 | `honda_civic_typer` | Honda Civic Type R | **Kuroha Apex R** | Starter / 1,400 | Hexagonal rear diffuser, angular twin-fin uprights |
| 4 | `toyota_supra` | Toyota Supra | **Aether GT-6** | Starter / 2,000 | Swept single-bar headlamp, long-hood fastback crease |
| 5 | `bmw_m4` | BMW M4 | **Nordic Stride M6** | Premium / 5,500 | Wide horizontal slot grille (avoid kidney-grille trade dress!) |
| 6 | `mercedes_amg_gt` | Mercedes-AMG GT | **Alpenhaus V8-R** | Premium / 7,500 | Trapezoidal mesh nose, vertical louver side vents |
| 7 | `audi_r8` | Audi R8 | **Solberg MR-10** | Premium / 9,500 | Narrow wedge vents, full-width rear light blade |
| 8 | `nissan_gtr` | Nissan GT-R | **Tatsumi GX-9** | Premium / 11,500 | Trapezoidal twin-tail cluster (avoid quad-circle signature!) |
| 9 | `porsche_911_gt3rs` | Porsche 911 GT3 RS | **Valmont Track 3** | Premium / 14,500 | Angular trapezoidal headlights (avoid round frog-eye silhouette!) |
| 10 | `lamborghini_huracan` | Lamborghini Huracan | **Raventor S10** | Supercar / 22,000 | Twin-fang front splitter, hexagonal side air scoops |
| 11 | `aston_martin_vantage` | Aston Martin Vantage | **Kestrel V8-GT** | Supercar / 26,000 | Sleek twin-bar chrome nose (avoid winged-arch grille!) |
| 12 | `ferrari_488` | Ferrari 488 | **Corvina F8** | Supercar / 34,000 | Stepped aero hood, dual boomerang taillights |
| 13 | `mclaren_720s` | McLaren 720S | **Caelum 72X** | Supercar / 42,000 | Horizontal slit LEDs (avoid recessed eye-socket vents!) |
| 14 | `lamborghini_aventador` | Lamborghini Aventador | **Drakkar V12** | Supercar / 50,000 | Center-spine dorsal vent, diamond rear exhaust bezel |
| 15 | `mclaren_p1` | McLaren P1 | **Horizon HY-1** | Hypercar / 78,000 | Split butterfly rear aero arches, slim horizontal lamps |
| 16 | `pagani_huayra` | Pagani Huayra | **Zefira C12** | Hypercar / 95,000 | Twin-strut central exhausts (avoid quad-circle bezel!) |
| 17 | `bugatti_chiron` | Bugatti Chiron | **Monarch W16** | Hypercar / 118,000 | Geometric trapezoid grille (avoid horseshoe grille trade dress!) |
| 18 | `koenigsegg_jesko` | Koenigsegg Jesko | **Valkyr X-One** | Hypercar / 135,000 | Wrap-around canopy seam, double-plane swan-neck wing |
| 19 | `bugatti_bolide` | Bugatti Bolide | **Oblivion Proto-X** | Hypercar / 150,000 | Dual-fin LMP roof scoop, solid chevron rear wing |

**Non-Destructive Migration Plan (awaiting your approval):**
1. Keep every vehicle `id` (`suzuki_swift`, `bmw_m4`, etc.) unchanged so saved `unlockedCars`, `selectedCarId`, `carCustomizations`, and upgrades remain **100% intact**.
2. Keep all `price`, `tier`, `stats`, and `sound` values unchanged.
3. Update `brand` + `model` display strings in `js/catalog.js` and optionally add a one-time `displayNames` migration check (none required since saves key by `id`).
4. Update the key signature silhouette details noted above in `js/cars.js` so visuals do not deliberately imitate protected trade dress.
5. Re-run `qa/qa_suite.mjs` and inspect all 19 vehicles in the 3D Garage before Samsung Galaxy Store submission.

---

## 6. Android Compatibility & Technical Audit

| Area | Status | Notes |
| --- | --- | --- |
| SDK Versions | `minSdk 24`, `compileSdk 36`, `targetSdk 36` | Modern Android baseline (`android/variables.gradle`) |
| Orientation | `sensorLandscape` | Verified in `AndroidManifest.xml` & emulator (`2340×1080`) |
| WebGL / Three.js | Working | Minor Three.js warning observed: `PCFSoftShadowMap has been removed. Using PCFShadowMap instead.` |
| Safe Areas / Cutouts | CSS `env(safe-area-inset-*)` | Earlier Capacitor safe-area plugin timing warning (`TypeError: Cannot read properties of null (reading 'style')`) is non-fatal |
| Hardware Back Button | Working | Registered safely with Promise/sync handle support + `try/catch`; Back on age screen saves `'unknown'` safely |
| Touch Controls | Implemented | On-screen left/right/gas/brake/nitro buttons, portrait/landscape media queries |
| Offline Mode | Working | Single-player, garage, customization, local Privacy Policy & Terms work completely offline |
| Audio | Working | Procedural Web Audio; mutes cleanly on full-screen ad open & resumes on dismissal |
| 16KB Page Size | Pending verification | Check native plugin `.so` files / AGP packaging if Samsung Galaxy Store flags 16KB alignment |
| External Legal Links | Verified live HTTPS | `OPEN ONLINE`, `OPEN WEB SUPPORT`, `ONLINE DELETION INFO` open system browser (`target="_blank"`) |
| Debug/Release Signing | Preserved | `com.nitrorush.game`; existing signed `app-release.apk` **untouched** (`13,730,929 bytes`, `2026-12-28 09:00:39`) |

---

## 7. Automated Test Results

All **5** automated QA suites passed (**192 / 192 assertions passed**):

| Suite | Result |
| --- | --- |
| `node qa\test_age_privacy.mjs` | **36 / 36 passed** |
| `node qa\test_admob.mjs` | **39 / 39 passed** |
| `node qa\test_legal_support.mjs` | **62 / 62 passed** |
| `node qa\qa_suite.mjs` | **28 / 28 passed** |
| `node qa\test_env_and_cleanup.mjs` | **27 / 27 passed** |

Coverage added: default `'unset'` blocking, skipped `'unknown'` blocking + intact coin earning, `'child'` & `'teen'` SDK blocking & anti-self-upgrade guard, legacy save preservation, corrupted `ageGate` sanitization (extra DOB stripped), adult consent check, test-only `UMP_DEBUG_GEOGRAPHY` enforcement & production stripping, neutral age-gate HTML audit (no ad incentives/DOB inputs), and live Privacy Policy URL validation.

---

## 8. Emulator & Build Verification

- **`npm run cap:sync`:** Succeeded (`26` runtime files → `./www`, AdMob `8.5.1`, App `8.1.3`, `0.168s`).
- **Debug APK Build (`:app:mergeDebugAssets :app:assembleDebug`):** **BUILD SUCCESSFUL in 31s** — `android/app/build/outputs/apk/debug/app-debug.apk` (`15,689,878 bytes`, `2026-12-29 08:28:47`).
  - Verified inside built APK ZIP: contains `age-gate-modal`, `isAdEligibleAge`, `mode: 'test'`, `allowLiveAds: false`, and `umpDebug.enabled: false`.
- **Emulator Runtime Test:** **Not executed for this build** — `adb devices` returned an empty device list (no emulator or phone currently attached). Start your Android emulator and run `adb install -r android/app/build/outputs/apk/debug/app-debug.apk` to test the neutral age gate live while preserving existing saved data.
- **Existing Signed Release APK:** Explicitly preserved and untouched (`13,730,929 bytes`, `2026-12-28 09:00:39`).

---

## 9. Physical-Device Testing Checklist (**NOT YET EXECUTED**)

Physical-device testing on budget and mid-range Android phones has **NOT** been performed yet. Run these checks before store upload:

- [ ] **Budget phone (3–4 GB RAM, Android 10–12):** Verify initial load time, sustained FPS (Low/Medium graphics), heat/thermal throttling, zero WebGL context loss over 15+ minutes.
- [ ] **Mid-range Samsung Galaxy phone (Android 13–15, One UI):** Verify display cutout/hole-punch safe areas in both landscape orientations (`sensorLandscape`), edge-swipe vs Hardware Back button, audio ducking with calls/notifications.
- [ ] **Fresh install age gate:** Verify equal visual weight of `Under 13` / `13–17` / `18 or older` / `Skip for now`, zero ad calls in Logcat for child/teen/unknown, normal coins/missions working.
- [ ] **Adult test ads (online):** Verify official Google test rewarded ad plays, grants exactly `+500` once, handles early close (`0` coins), 15s cooldown, 8/day cap, and restores audio after resume.
- [ ] **UMP EEA / Regulated US State test:** Temporarily enable `umpDebug` in a **debug-only** build with your device's hashed ID, confirm GDPR/privacy form displays, refusal blocks ads, and **revert `umpDebug.enabled = false` before release**.
- [ ] **Airplane / Offline mode:** Verify single-player racing, local Privacy Policy, local Terms, and graceful offline toast on `OPEN ONLINE` / `OPEN WEB SUPPORT` / multiplayer.
- [ ] **App backgrounding & resume:** Switch away during race, garage, and rewarded ad; confirm clean audio/rendering recovery and persisted progress.
- [ ] **Two-device real multiplayer test:** Test Create Room / Join Room / Countdown / Live Drag / Disconnect on mobile data vs Wi-Fi against Render.
- [ ] **Samsung Galaxy Store specifics:** Confirm 16KB page-size check (if applicable), Galaxy Store content rating questionnaire, and screenshot/icon requirements.

---

## 10. Files Changed in This Update

- [js/storage.js](file:///c:/Users/rohit/.gemini/antigravity/scratch/highway-racer/js/storage.js) — Added minimal `ageGate: { status }`, validation/sanitization, anti-self-upgrade guard, `getAgeStatus()`, `setAgeStatus()`, `isAdEligibleAge()`.
- [js/ads_config.js](file:///c:/Users/rohit/.gemini/antigravity/scratch/highway-racer/js/ads_config.js) — Added `UMP_DEBUG_GEOGRAPHY` constants and test-only `umpDebug` config (stripped automatically in production).
- [js/ads.js](file:///c:/Users/rohit/.gemini/antigravity/scratch/highway-racer/js/ads.js) — Hard age-eligibility gate blocking ALL AdMob/UMP calls for `unset`/`unknown`/`child`/`teen`; test-only `debugGeography` forwarding; `notifyAgeEligibilityChanged()`, `resetConsentForTesting()`.
- [index.html](file:///c:/Users/rohit/.gemini/antigravity/scratch/highway-racer/index.html) — Added neutral `#age-gate-modal`, Settings `#age-status-row`, and Garage/Rewards restricted-age notes.
- [css/style.css](file:///c:/Users/rohit/.gemini/antigravity/scratch/highway-racer/css/style.css) — Added neutral age-gate, status row, and restricted-age note styles.
- [js/ui.js](file:///c:/Users/rohit/.gemini/antigravity/scratch/highway-racer/js/ui.js) — Wired neutral age modal, first-launch prompt, Back-button `'unknown'` fallback, restricted-age ad button hiding, and `promptWatchRewardedAd()` guard.
- [qa/test_admob.mjs](file:///c:/Users/rohit/.gemini/antigravity/scratch/highway-racer/qa/test_admob.mjs) — Set adult age status in existing rewarded-ad lifecycle mock.
- [qa/test_age_privacy.mjs](file:///c:/Users/rohit/.gemini/antigravity/scratch/highway-racer/qa/test_age_privacy.mjs) — New 36-assertion age-screening, SDK-blocking & UMP debug QA suite.
- [PRE_LAUNCH_COMPLIANCE_REPORT.md](file:///c:/Users/rohit/.gemini/antigravity/scratch/highway-racer/PRE_LAUNCH_COMPLIANCE_REPORT.md) — This report.

---

## 11. Outstanding Decisions & Approvals Required Before Launch

1. **Approve Vehicle IP Replacement Plan (Section 5B):** Approve the 19 fictional vehicle names and corresponding silhouette updates before Samsung Galaxy Store submission.
2. **Choose Final Audience / Age Strategy:**
   - **Mixed-age (current setup):** Keeps ads strictly disabled for `<18` and `unknown` users; allows optional rewarded ads only for consented `18+` users.
   - **Children-only (`<13`):** Requires disabling AdMob entirely or configuring child-directed SDK + removing `AD_ID` permission via `tools:node="remove"`.
   - **Future Teen (`13–17`) ad support:** Wait until `@capacitor-community/admob` exposes Google's unified **TFAT (`TEEN`)** API.
3. **Samsung Galaxy Store Seller Portal Declarations:** Complete age rating, minor-protection/exempt-app classification, **Get Age Signals API** evaluation (where legally required in applicable US states), and privacy disclosures.
4. **Google AdMob Console Setup (Before Enabling Live Ads):** Publish GDPR/US-state privacy messages linked to production App ID (`ca-app-pub-5002989735900639~7724716692`), confirm app approval, verify **app-ads.txt** if using a custom domain, and explicitly approve flipping `mode: 'production'`, `allowLiveAds: true`, and `-PadmobProd=true`.
5. **Multiplayer Child-Safety Enhancements (Optional Backend Update):** Decide whether to add a profanity/PII username filter, report/block option, and explicit safety reminder before public promotion.
6. **Legal Review:** Have your finalized Privacy Policy (`https://odd-bird-ba39.nitrorush-support.workers.dev/privacy`) and Terms reviewed for COPPA, GDPR/UK GDPR, India DPDP Act, and Samsung Galaxy Store regional compliance before publication.
