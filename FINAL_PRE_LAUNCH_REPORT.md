# Nitro Rush 3D — Final Pre-Launch Safety & Vehicle Report
**Date:** December 29, 2026
**Game:** Nitro Rush 3D (`com.nitrorush.game`, v1.0 / versionCode 1)
**Developer:** Retro Games
**Support Email:** `nitrorush.support@gmail.com`
**Public Website:** `https://odd-bird-ba39.nitrorush-support.workers.dev`
**AdMob Mode:** `test` (`allowLiveAds: false`, rewarded-only, official Google test IDs)

> **Important:** This report documents technical changes, audits, and test results. It does **not** certify complete legal compliance or guarantee Samsung Galaxy Store / Google AdMob approval. Live production advertisements remain **disabled**, and no backend deployment or store submission was performed.

---

## 1. Before-and-After Vehicle Inventory (19 Original Fictional Vehicles)

All 19 unlicensed real-world vehicle names were replaced with audited original fictional names **and** paired with **distinct per-model 3D geometry updates** in [js/cars.js](file:///c:/Users/rohit/.gemini/antigravity/scratch/highway-racer/js/cars.js) (unique front grille widths/heights, horizontal slats vs vertical louvers vs center splitter vanes vs side fangs, distinct slit/bar/ring headlamps, chevron vs lightbar taillights, roof scoops, hood vents, dorsal fins, and **removal of the generic circular hood crest emblem**).

Every internal `id`, `tier`, `price`, `dims`, `stats`, `sound`, upgrade path, and player-owned save entry was **preserved verbatim**.

| # | Internal `id` (Preserved) | Before (Unlicensed) | After (Original Fictional) | Tier / Price | Unique `design` Geometry Profile |
| --- | --- | --- | --- | --- | --- |
| 1 | `suzuki_swift` | Suzuki Swift | **Komo Zip** | Starter / Free | `hatch_twin` — twin-slat grille, single projector lamps |
| 2 | `vw_golf_gti` | Volkswagen Golf GTI | **Bramwell H4** | Starter / 900 | `hatch_split` — split central vane, full-width tailbar |
| 3 | `honda_civic_typer` | Honda Civic Type R | **Takanori Kaze** | Starter / 1,400 | `coupe_hex` — hex accent rim, hood vent |
| 4 | `toyota_supra` | Toyota Supra | **Haruka Flare** | Starter / 2,000 | `gt_bar` — full-width front LED blade, hood vent |
| 5 | `bmw_m4` | BMW M4 | **Nordmark V6T** | Premium / 5,500 | `gt_slot` — wide horizontal slot slats (no twin-kidney) |
| 6 | `mercedes_amg_gt` | Mercedes-AMG GT | **Alpenhaus KR-8** | Premium / 7,500 | `gt_louver` — vertical chrome louver strakes |
| 7 | `audi_r8` | Audi R8 | **Solberg M10** | Premium / 9,500 | `mid_blade` — narrow central divider, slit lamps, wide rear blade |
| 8 | `nissan_gtr` | Nissan GT-R | **Tatsumi GX-9** | Premium / 11,500 | `coupe_trap` — compact trapezoid grille, angled chevron tails |
| 9 | `porsche_911_gt3rs` | Porsche 911 GT3 RS | **Valmont R3** | Premium / 14,500 | `mid_angular` — angular slit headlights (no round frog-eyes) |
| 10 | `lamborghini_huracan` | Lamborghini Huracan | **Raventor V10** | Supercar / 22,000 | `wedge_fang` — angled accent side fangs, chevron tails |
| 11 | `aston_martin_vantage` | Aston Martin Vantage | **Alderbrook GT-V** | Supercar / 26,000 | `gt_wingbar` — wide twin-bar front nose |
| 12 | `ferrari_488` | Ferrari 488 | **Corvina Velo** | Supercar / 34,000 | `mid_stepped` — stepped hood intake vent |
| 13 | `mclaren_720s` | McLaren 720S | **Caelum Aero-7** | Supercar / 42,000 | `hyper_slit` — ultra-narrow full-width front LED slit |
| 14 | `lamborghini_aventador` | Lamborghini Aventador | **Drakkar V12** | Supercar / 50,000 | `wedge_dorsal` — roof scoop + central dorsal aero fin |
| 15 | `mclaren_p1` | McLaren P1 | **Meridian HY-1** | Hypercar / 78,000 | `hyper_arch` — sculpted roof air scoop |
| 16 | `pagani_huayra` | Pagani Huayra | **Zefira C12** | Hypercar / 95,000 | `hyper_strut` — vertical intake strakes |
| 17 | `bugatti_chiron` | Bugatti Chiron | **Kronos W16** | Hypercar / 118,000 | `hyper_trap` — geometric split trapezoid (no horseshoe) |
| 18 | `koenigsegg_jesko` | Koenigsegg Jesko | **Skadi X-9** | Hypercar / 135,000 | `hyper_canopy` — roof scoop + wrap-around LED light bars |
| 19 | `bugatti_bolide` | Bugatti Bolide | **Oblivion Proto-X** | Hypercar / 150,000 | `wedge_lmp` — LMP roof scoop, long dorsal fin, chevron tails |

*Name audit note:* Candidates resembling real-world names/trims (`Veloce`, `Brio`, `RSX`, `Nova`, `S6`, `S8`, `C8`, `Valkyr`) were rejected and replaced with original names before finalizing.

**Remaining Licensing Consideration:** All vehicle geometry, textures, and procedural audio are original code created for Retro Games, with zero third-party logos, badges, or external sample files. However, general body silhouettes (`hatch`, `gt`, `midengine`, `wedge`, `hyper`) share common automotive proportions — a brief trademark/trade-dress review prior to major commercial promotion is still good practice.

---

## 2. Audience Strategy & Native Android SDK Auto-Initialization Findings

- **Mixed-age policy enforced:**
  - `Under 13`, `13–17`, `unknown` (skipped), and `unset` → **All AdMob/UMP JS calls blocked** (`0` native bridge invocations).
  - Eligible adults (`18 or older`) → **Optional rewarded test ads only** (`500` coins, `8/day`, `15s` cooldown), strictly gated on Google UMP consent.
  - Ordinary gameplay, races, drag races, missions, and daily login rewards remain **100% available to all ages**.
- **Native Android Merged Manifest Audit (`processDebugMainManifest`):**
  Inspected directly — we did **not** assume zero JS calls prove zero native SDK activity:
  - **Auto-init provider present:** `com.google.android.gms.ads.MobileAdsInitProvider` (`initOrder="100"`) merged by `play-services-ads:25.4.+`. Runs automatically at process startup before WebView JS loads.
  - **App Measurement Deferral Added:** Added officially supported `<meta-data android:name="com.google.android.gms.ads.DELAY_APP_MEASUREMENT_INIT" android:value="true" />` in [android/app/src/main/AndroidManifest.xml](file:///c:/Users/rohit/.gemini/antigravity/scratch/highway-racer/android/app/src/main/AndroidManifest.xml) so GMA defers measurement initialization until JS explicitly calls `MobileAds.initialize()` (never called for `<18` / `unknown`).
  - **Merged flags:** `OPTIMIZE_AD_LOADING = true`, `OPTIMIZE_INITIALIZATION = true`.
  - **Merged permissions:** `INTERNET`, `ACCESS_NETWORK_STATE`, `com.google.android.gms.permission.AD_ID`, `ACCESS_ADSERVICES_AD_ID`, `ACCESS_ADSERVICES_ATTRIBUTION`, `ACCESS_ADSERVICES_TOPICS`, `WAKE_LOCK`, `FOREGROUND_SERVICE`.
  - **Other auto-init provider:** `androidx.startup.InitializationProvider` (EmojiCompat, WorkManager, Lifecycle, ProfileInstaller).
  - **Native age-treatment API limitation:** `@capacitor-community/admob@8.5.1` exposes legacy `tagForChildDirectedTreatment`, `tagForUnderAgeOfConsent`, and `maxAdContentRating` (`General`) — **not** Google's unified **TFAT** (`TEEN`) API. Teens remain conservatively blocked from ads until a plugin upgrade adds TFAT support.

---

## 3. Multiplayer Safety Improvements (Frontend Implemented; Backend Unchanged)

### Implemented on Frontend (No Render Backend Modification)
- **Safety Notice (`js/ui.js`):** Displayed clearly on both the Multiplayer main screen and inside active room lobbies: *"Private 2-player rooms only — no public chat or voice. Never share your real name, phone number, email, or address."*
- **Client-Side Nickname Safety Filter (`validateSafeNickname` in `js/storage.js`):**
  - Rejects email addresses, URLs, social-media handle references (`gmail`, `insta`, `snap`, `whatsapp`, `discord`, `telegram`), phone numbers / 7+ digit sequences, blank names, and offensive/profanity tokens.
  - Existing unsafe saved usernames are automatically sanitized back to `"Racer"` on load without affecting coins, cars, or stats.
  - Added a **`SAVE NAME`** nickname editor directly inside the Multiplayer main screen with clear inline rejection reasons.
- **Local Block Player (`js/storage.js`, `js/ui.js`):** Persists `blockedPlayerIds` locally (prevents self-blocking), toggles **`BLOCK PLAYER` / `UNBLOCK PLAYER`**, and masks blocked opponents' nickname & avatar as `🚫 Blocked Player`.
- **Honest Report Player (`js/ui.js`):** **`REPORT PLAYER`** opens a pre-filled email draft to `nitrorush.support@gmail.com` containing the room code, reported Player ID, and nickname — **zero fake server reporting**.
- **Preserved:** Private room codes, Create Room, Join Room, Ready/Start flow, countdown, drag physics, zero public text/voice chat.

### Proposed Backend Changes (Awaiting Your Approval — NOT Applied or Deployed)
To harden `server/index.js` on Render against clients that bypass frontend validation:
1. Mirror `validateSafeNickname()` server-side inside `register_player`, `create_room`, and `join_room` (rejecting emails, 7+ digits, URLs, and profanity).
2. Optional rate-limited moderation log / abuse-counter endpoint for repeated reports.
3. Verify Render log retention / IP anonymization settings to align with your Privacy Policy.

*(Please reply if you want me to implement those changes in `server/index.js` — nothing on Render was changed or deployed.)*

---

## 4. Legal & Policy Document Updates
- [js/legal_content.js](file:///c:/Users/rohit/.gemini/antigravity/scratch/highway-racer/js/legal_content.js) (offline in-app Privacy Policy & Terms), [public-legal/privacy.html](file:///c:/Users/rohit/.gemini/antigravity/scratch/highway-racer/public-legal/privacy.html), and [public-legal/terms.html](file:///c:/Users/rohit/.gemini/antigravity/scratch/highway-racer/public-legal/terms.html) updated to reflect:
  - **19 original fictional vehicles** (removed outdated real-world manufacturer disclaimer).
  - **Neutral mixed-age screening** (no birth date collected; `<13`, `13–17`, and `unknown` ad-blocked).
  - **Native Android SDK disclosure** (`MobileAdsInitProvider`, merged `AD_ID`/ad-services permissions, `DELAY_APP_MEASUREMENT_INIT=true`).
  - **Private rooms only** + nickname safety filtering, local blocking, and email reporting.
- **Note:** Re-deploy `public-legal/` to Cloudflare Workers manually so the live website matches the updated local policy text.

---

## 5. Files Modified in This Update
- [js/catalog.js](file:///c:/Users/rohit/.gemini/antigravity/scratch/highway-racer/js/catalog.js) — 19 fictional vehicle names + unique `design` tokens (IDs/stats/prices preserved).
- [js/cars.js](file:///c:/Users/rohit/.gemini/antigravity/scratch/highway-racer/js/cars.js) — Per-model grille, headlight, taillight, hood vent, roof scoop & dorsal fin geometry; removed generic round crest emblem.
- [index.html](file:///c:/Users/rohit/.gemini/antigravity/scratch/highway-racer/index.html) — Updated default starter label (`Komo Zip`) and `"Original fictional 3D design"`.
- [js/audio.js](file:///c:/Users/rohit/.gemini/antigravity/scratch/highway-racer/js/audio.js) — Updated inline comment to fictional car names.
- [js/storage.js](file:///c:/Users/rohit/.gemini/antigravity/scratch/highway-racer/js/storage.js) — `validateSafeNickname()`, `blockedPlayerIds`, `blockPlayer()`, `unblockPlayer()`, `isPlayerBlocked()`, safe username validation in `updateProfile()` & save sanitization.
- [js/ui.js](file:///c:/Users/rohit/.gemini/antigravity/scratch/highway-racer/js/ui.js) — Multiplayer safety notice, safe nickname editor, local Block/Unblock toggle, and honest email-based Report Player button.
- [android/app/src/main/AndroidManifest.xml](file:///c:/Users/rohit/.gemini/antigravity/scratch/highway-racer/android/app/src/main/AndroidManifest.xml) — Added `DELAY_APP_MEASUREMENT_INIT=true`.
- [js/legal_content.js](file:///c:/Users/rohit/.gemini/antigravity/scratch/highway-racer/js/legal_content.js), [public-legal/privacy.html](file:///c:/Users/rohit/.gemini/antigravity/scratch/highway-racer/public-legal/privacy.html), [public-legal/terms.html](file:///c:/Users/rohit/.gemini/antigravity/scratch/highway-racer/public-legal/terms.html) — Updated policy disclosures.
- [qa/test_legal_support.mjs](file:///c:/Users/rohit/.gemini/antigravity/scratch/highway-racer/qa/test_legal_support.mjs) — Updated Terms assertion for fictional vehicles clause.
- [qa/test_final_safety.mjs](file:///c:/Users/rohit/.gemini/antigravity/scratch/highway-racer/qa/test_final_safety.mjs) — New 24-assertion regression suite.
- [FINAL_PRE_LAUNCH_REPORT.md](file:///c:/Users/rohit/.gemini/antigravity/scratch/highway-racer/FINAL_PRE_LAUNCH_REPORT.md) — This report.

---

## 6. Automated Test & Build Results

| Check | Result |
| --- | --- |
| JS syntax checks (`catalog.js`, `cars.js`, `storage.js`, `ui.js`, `audio.js`, `legal_content.js`) | **Passed** |
| `node qa\test_final_safety.mjs` | **24 / 24 passed** |
| `node qa\test_age_privacy.mjs` | **36 / 36 passed** |
| `node qa\test_admob.mjs` | **39 / 39 passed** |
| `node qa\test_legal_support.mjs` | **62 / 62 passed** |
| `node qa\qa_suite.mjs` | **28 / 28 passed** |
| `node qa\test_env_and_cleanup.mjs` | **27 / 27 passed** |
| **Total Automated QA** | **216 / 216 passed (0 failed)** |
| `npm run cap:sync` | **Synced** (`26` runtime files → `./www`, `0.176s`) |
| Debug APK build (`:app:mergeDebugAssets :app:assembleDebug`) | **BUILD SUCCESSFUL in 23s** — `android/app/build/outputs/apk/debug/app-debug.apk` (`15,702,333 bytes`, `2026-12-29 08:41:43`). Verified inside APK ZIP (`Komo Zip`, `Oblivion Proto-X`, no `BMW`, MP safety notice, `btn-mp-block`, `btn-mp-report`) and merged manifest (`DELAY_APP_MEASUREMENT_INIT=true`, test App ID `ca-app-pub-3940256099942544~3347511713`). |
| Emulator live test | **Not executed** — `adb devices` returned no connected emulator or phone |
| Signed release APK (`app-release.apk`) | **Preserved & untouched** (`13,730,929 bytes`, `2026-12-28 09:00:39`) |

---

## 7. Remaining Publishing Requirements Before Galaxy Store Launch
1. **Redeploy `public-legal/`** to Cloudflare Workers so the live `/privacy` and `/terms` pages match the updated local files.
2. **Physical-device & emulator QA:** Visually inspect all 19 updated 3D vehicles in the Garage, test neutral age screening, block/report UI, safe nickname rejection, offline policies, and test rewarded ads (adult only) on real budget/mid-range Android devices.
3. **Approve optional `server/index.js` hardening** (server-side nickname PII/profanity filter) if desired before public multiplayer promotion.
4. **Samsung Galaxy Store Seller Portal:** Complete age-rating & privacy questionnaires, confirm 16KB page-size compatibility if flagged, and upload screenshots showing the **new fictional vehicle names/designs** (replace any old screenshots showing real-world brands!).
5. **Google AdMob Console (before enabling live ads):** Publish GDPR/US-state privacy messages linked to your production App ID, confirm approval, and explicitly authorize switching `mode: 'production'`, `allowLiveAds: true`, and `-PadmobProd=true` when rebuilding a new signed release APK.
6. **Legal review:** Have finalized policies reviewed under COPPA, GDPR/UK GDPR, India DPDP Act, and Samsung Galaxy Store terms.
