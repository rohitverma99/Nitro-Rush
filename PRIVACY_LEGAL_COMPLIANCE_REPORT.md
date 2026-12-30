# Nitro Rush 3D — Privacy, Legal, Customer Support & AdMob Compliance Report

**Date:** 2026-12-28  
**Game:** Nitro Rush 3D  
**Developer:** Retro Games  
**Official Support Email:** `nitrorush.support@gmail.com`  
**Android Package ID:** `com.nitrorush.game`  
**App Version:** `1.0` (`versionCode 1` in `android/app/build.gradle`)  
**Framework / SDK:** Capacitor `8.7.2`, `@capacitor-community/admob@8.5.1` *(unchanged)*  
**Distribution:** Direct Android APK  
**AdMob Mode:** **`test` ONLY** (`mode: 'test'`, `allowLiveAds: false`, Gradle `admobProd=false`, rewarded ads only)

> **Important Disclaimer:** This implementation prepares accurate in-app legal/support tooling and free-hosting-ready policy drafts. It does **not** certify full legal compliance, children's privacy approval, trademark clearance, or Google AdMob approval. Have a qualified advisor review the final policies before public launch or activating live ads.

---

## 1. Implementation Summary

- Audited actual frontend storage, backend in-memory handling, permissions, SDKs, third-party car names, and children's privacy settings.
- Created centralized configuration ([js/legal_config.js](js/legal_config.js)) and offline-bundled legal documents ([js/legal_content.js](js/legal_content.js)).
- Added a unified **Support & Legal** section inside **Settings** containing all 7 options:
  - **Privacy Policy** (offline scrollable modal)
  - **Terms & Conditions** (offline scrollable modal)
  - **Customer Support** (8 categories, pre-filled editable `mailto:`, Copy Email, no-mail-app fallback)
  - **Report a Bug** (category, description, actual version `1.0`, **opt-in** Android version & device model only)
  - **Privacy Options** (existing Google UMP consent form)
  - **Request Data Deletion** (local reset with explicit irreversible warning vs email deletion request)
  - **About Game** (name, developer, actual version `1.0 (Build 1)`, package ID, email, quick links)
- Removed placeholder URL (`yourstudio.example.com`) from user-facing UI and `js/ads_config.js`.
- Created standalone **`public-legal/`** static folder ready for free hosting on GitHub Pages or Cloudflare Pages (zero secrets, zero game source).
- Added safe **`resetAllProgress()`** in [js/storage.js](js/storage.js).

---

## 2. Data Collection Audit Findings

### A. Confirmed Data Handled by Nitro Rush 3D Code
| Category | Where | Details |
| --- | --- | --- |
| Local profile & progress | `localStorage` (`sunset_hw3d_save_v2` + legacy v1 keys) | Random `playerId`, optional `username` (default `"Racer"`), emoji `avatar`, `friendCode`, `coins`, `xp`, `level`, stats, `unlockedCars`, `selectedCarId`, `carCustomizations`, `unlockedMaps`, `selectedMapId`, `completedCareer`, `achievements`, `claimedRewardIds`, `rewardedAdStats`, `dailyLogin`, `dailyMissions`, `settings`. |
| Graphics heuristic | Client memory only | `navigator.userAgent` (mobile detection) and `navigator.deviceMemory` to pick initial graphics preset. |
| Multiplayer room data | Render Node.js server **in-memory only** (`server/index.js`) | `playerId`, `username`, `avatar`, `carId`, room code, ready state, race telemetry (`z`, `speed`, `progress`, finish time). Idle lobby rooms expire after **10 min**; disconnected players clear after **15s**. No persistent database. |
| Server connection logs | Render console logs | Logs `socket.id`, transport type, HTTP `origin` header, and disconnect reason. |
| Cookies / own analytics | None | Zero website cookies; zero Firebase/GA/Mixpanel/Sentry/PostHog SDKs. |
| Android manifest permissions | `AndroidManifest.xml` | Only `android.permission.INTERNET` declared directly *(AdMob SDK merges standard Google Mobile Ads permissions automatically at build time)*. |

### B. Potential Third-Party SDK & Hosting Processing
- **Google AdMob & Google UMP (`@capacitor-community/admob@8.5.1`):** When ads are active and permitted by consent, Google may collect advertising IDs, IP address, device information, ad interactions, diagnostics, and consent status under Google's own privacy/retention policies.
- **Render Hosting:** Standard HTTPS/WSS hosting infrastructure may process IP addresses and server access logs according to Render's own policies.
- **Outstanding Verification Items:** Exact server-log retention duration on your Render tier and Google AdMob/UMP retention & child-directed ad eligibility must be confirmed in your Render and AdMob consoles before public release.

---

## 3. Files Created & Modified

**Created:**
- [js/legal_config.js](js/legal_config.js)
- [js/legal_content.js](js/legal_content.js)
- [public-legal/style.css](public-legal/style.css)
- [public-legal/index.html](public-legal/index.html)
- [public-legal/privacy.html](public-legal/privacy.html)
- [public-legal/terms.html](public-legal/terms.html)
- [public-legal/support.html](public-legal/support.html)
- [public-legal/data-deletion.html](public-legal/data-deletion.html)
- [qa/test_legal_support.mjs](qa/test_legal_support.mjs)
- `PRIVACY_LEGAL_COMPLIANCE_REPORT.md`

**Modified:**
- [index.html](index.html) — Replaced `PRIVACY & ADS` with **Support & Legal** (7 buttons) and added 5 dark-racing offline modals (`legal-doc`, `support`, `bug`, `deletion`, `about`).
- [css/style.css](css/style.css) — Added responsive dark/orange styling for Support & Legal screens.
- [js/ui.js](js/ui.js) — Wired offline Policy/Terms, Support categories, Copy Email, Bug Report opt-in email builder, Data Deletion & local reset confirmation, About Game, and Android Back handling in `closeTopModal()`.
- [js/storage.js](js/storage.js) — Added `resetAllProgress()`.
- [js/ads_config.js](js/ads_config.js) — Removed placeholder `yourstudio.example.com` URL; pulls from `LEGAL_CONFIG.publicUrls.privacyPolicy` (`''` until hosted).

**Unchanged:** Physics, graphics, cars, maps, weather/day-night, Garage, Daily Rewards, multiplayer backend, Render URLs, CORS, Socket.IO, AdMob IDs/test mode, Capacitor/AdMob versions, `com.nitrorush.game`, release keystore, signed `app-release.apk`, and the Ezonn project.

---

## 4. Official Support Email Verification

Verified `nitrorush.support@gmail.com` is used consistently across `js/legal_config.js`, `js/legal_content.js`, `index.html`, and all `public-legal/*.html` pages. Automated QA confirmed **zero** unexpected `mailto:` addresses and **zero** placeholder `example.com` URLs in user-facing HTML/config.

---

## 5. Children's Privacy & Advertising Compliance Audit

Nitro Rush 3D is intended for **all ages, including children**.

- **Current SDK Support (`@capacitor-community/admob@8.5.1`):** Supports `maxAdContentRating`, `tagForChildDirectedTreatment`, `tagForUnderAgeOfConsent`, `npa` (non-personalized ads), and Google UMP consent.
- **Current Config:** `maxAdContentRating: 'General'`, `tagForChildDirectedTreatment: false`, `tagForUnderAgeOfConsent: false`, **`mode: 'test'`, `allowLiveAds: false`, `admobProd: false`**.
- **CRITICAL Findings Before Enabling Live Ads:**
  1. **Mixed-audience / child-directed ads:** Non-personalized ads + UMP alone do **not** guarantee full compliance with COPPA / GDPR-K / Google Play Families policies for mixed-audience apps including children.
  2. **Neutral age screen & child-directed tagging (PENDING YOUR APPROVAL):** Before activating live ads for all ages, decide whether to (a) treat **all** ad requests as child-directed (`tagForChildDirectedTreatment: true`, `tagForUnderAgeOfConsent: true`, `maxAdContentRating: 'General'`), OR (b) implement a **neutral age screen** that routes unknown/child users to restricted child-directed ads (or disables ads). **Not added yet pending your approval.**
  3. **Multiplayer name safety:** Players can enter display names seen by room opponents. Consider adding a short warning or profanity/PII filter later so children are discouraged from entering real names or contact info.
  4. **Exact dates of birth:** Not collected (good practice).

---

## 6. Third-Party Asset Licensing Audit (Flagged for Review — NOT Removed)

- **3D Models:** Original procedural Three.js geometry (no ripped external models).
- **Audio / Music:** 100% procedural Web Audio synthesis (no external copyrighted music).
- **Textures / Fonts:** Procedural canvas/GLSL textures and system fonts.
- **FLAGGED — Real-World Trademarked Vehicle Names (`js/catalog.js`):** The following **19** manufacturer/model names are used as descriptive references and **may require commercial licensing** depending on your distribution goals and jurisdiction:
  1. Suzuki Swift
  2. Volkswagen Golf GTI
  3. Honda Civic Type R
  4. Toyota Supra
  5. BMW M4
  6. Mercedes-AMG GT
  7. Audi R8
  8. Nissan GT-R
  9. Porsche 911 GT3 RS
  10. Lamborghini Huracan
  11. Aston Martin Vantage
  12. Ferrari 488
  13. McLaren 720S
  14. Lamborghini Aventador
  15. McLaren P1
  16. Pagani Huayra
  17. Bugatti Chiron
  18. Koenigsegg Jesko
  19. Bugatti Bolide
  *(None were removed or renamed; Terms explicitly disclaim ownership/affiliation. Consider fictional inspired names before broad commercial publishing.)*

---

## 7. Automated QA, Android Sync & Debug APK Results

- **JS Syntax Checks (`node --check`):** `ALL_LEGAL_SYNTAX_OK`
- **`qa/test_legal_support.mjs`:** **54 passed, 0 failed**
- **`qa/test_admob.mjs`:** **37 passed, 0 failed**
- **`qa/qa_suite.mjs`:** **28 passed, 0 failed**
- **`qa/test_env_and_cleanup.mjs`:** **27 passed, 0 failed**
- **Total:** **146 passed, 0 failed**
- **`npm run cap:sync`:** Copied **26** runtime web asset files into `./www`; synced `@capacitor-community/admob@8.5.1` + `@capacitor/app@8.1.3` (`Sync finished in 0.754s`). Asset hash parity confirmed `True` across `src`, `www`, and `android/app/src/main/assets/public`.
- **`gradlew.bat assembleDebug`:** **`BUILD SUCCESSFUL in 37s`** (`153 actionable tasks: 26 executed, 127 up-to-date`).
  - **Debug APK:** `android/app/build/outputs/apk/debug/app-debug.apk` (`15,687,498` bytes, ~14.96 MB)
  - **Merged Debug Manifest AdMob App ID:** Confirmed `ca-app-pub-3940256099942544~3347511713` (official Google **test** ID).
  - **Signed Release APK:** **Untouched** (`android/app/build/outputs/apk/release/app-release.apk`, `13,730,929` bytes, `28-12-2026 09:00:39`).

---

## 8. Free Public Policy Hosting Instructions (`public-legal/`)

### Option A: GitHub Pages (Free)
1. Create a **new public GitHub repository** (e.g. `nitro-rush-legal`) — do **not** push game code or signing keys!
2. Upload **only** the 6 files inside `public-legal/` (`index.html`, `privacy.html`, `terms.html`, `support.html`, `data-deletion.html`, `style.css`).
3. Go to **Settings → Pages → Build and deployment → Deploy from a branch → `main` / `(root)` → Save**.
4. Copy the live HTTPS URL GitHub gives you (e.g., `https://<username>.github.io/nitro-rush-legal/`).

### Option B: Cloudflare Pages (Free)
1. Log in to Cloudflare Dashboard → **Workers & Pages → Create → Pages → Upload assets**.
2. Drag-and-drop **only** the `public-legal/` folder and click **Deploy site**.
3. Copy the live `https://*.pages.dev` URL.

*(After hosting, paste the real URLs into `LEGAL_CONFIG.publicUrls` in [js/legal_config.js](js/legal_config.js) and run `npm run cap:sync`.)*

---

## 9. Checklist (Completed / Pending / Blocked)

- [x] Data collection, SDK, permission & trademark audit completed
- [x] Centralized `js/legal_config.js` & offline `js/legal_content.js` created
- [x] Settings → **Support & Legal** (7 options + 5 offline modals) built
- [x] Support email (`nitrorush.support@gmail.com`) verified everywhere; zero fake URLs
- [x] Report a Bug with opt-in-only device fields implemented
- [x] Data Deletion (local reset w/ confirmation + deletion email request) implemented
- [x] `public-legal/` static hosting pages created (not deployed)
- [x] Rewarded-only AdMob test mode preserved (`mode: 'test'`, `allowLiveAds: false`, `admobProd=false`)
- [x] 146/146 automated QA tests passed, `cap:sync` passed, updated debug APK built
- [ ] **Pending (Manual Device Tests):** Visually test all 7 Support & Legal screens, scrolling, `mailto:` email handoff, Copy Email, offline access, reset confirmation, and rewarded test ads on an Android emulator/phone
- [ ] **Pending (Your Input):** Choose & publish `public-legal/` URLs (GitHub Pages / Cloudflare Pages) and update `LEGAL_CONFIG.publicUrls`
- [ ] **Pending (Your Decision):** Approve children's ad strategy (child-directed tags vs neutral age screen) and review the 19 flagged real-world vehicle names
- [ ] **Blocked Until Approved:** Enabling live AdMob production ads (requires Google AdMob approval + your explicit authorization)
- [ ] **Pending (Separate Server Step):** Add `https://localhost` to Render `CORS_ORIGINS` so installed Android APKs can connect to multiplayer
