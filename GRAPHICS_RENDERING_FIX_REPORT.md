# Nitro Rush 3D — Graphics Rendering Repair & Main Menu Branding Report
**Date:** December 29, 2026
**Game:** Nitro Rush 3D (`com.nitrorush.game`, v1.0 / versionCode 1)
**Developer:** Retro Games
**Engine:** Three.js `r188` on Capacitor 8.7.2 Android WebView
**Tested On:** Connected Android Studio Pixel 5 emulator (`emulator-5554`, `2340×1080` landscape)

---

## 1. Exact Root Causes Identified

Actual emulator runtime screenshots + Android Logcat (`com.nitrorush.game`) exposed **five concrete defects** that unit tests alone could not catch:

1. **Uncaught Per-Frame Three.js r188 Crash (`lampCone` `ShaderMaterial` with `fog: true`):**
   - Exact Logcat error caught live on `emulator-5554`:
     ```text
     Uncaught TypeError: Cannot read properties of undefined (reading 'value')
     at https://localhost/vendor/three.module.js:15236:39 (refreshFogUniforms)
     ```
   - Cause: The custom `THREE.ShaderMaterial` created for volumetric `lampCone` set `fog: true` without declaring `fogColor` / `fogNear` / `fogFar` uniforms (`THREE.UniformsLib.fog`), crashing `requestAnimationFrame` on every frame and freezing UI interaction/transitions.
2. **Harsh White Solid Triangles Over Highway (`lampCone` Flat Geometry):**
   - Initial `lampCone` used a flat `MeshBasicMaterial` on `ConeGeometry(3.8, 8.0, 12, 1, true)` with no vertical or edge alpha falloff, drawing solid triangular white sheets across the sky, road, and car (clearly visible in `nr_before_menu2.png`).
3. **Crushed Black Shadows & Harsh Red Buildings (`js/postprocess.js` & `js/color_grading.js`):**
   - `COMPOSITE_FRAG` applied linear subtraction `(col - 0.18) * uContrast + 0.18` before tone mapping — crushing dark asphalt/shadows straight to `0.0` (pitch black) while warm `uTint` + `uShadowTint` pushed sunset/golden-hour buildings harshly red.
   - `pickRtType()` did not verify GPU framebuffer completeness (`gl.checkFramebufferStatus === FRAMEBUFFER_COMPLETE`), risking incomplete black FBOs on Android WebView / SwiftShader GPUs without renderable `HalfFloatType` targets.
   - Missing full save/restore of `viewport`, `scissor`, `scissorTest`, `autoClear`, and `toneMapping`.
4. **Black Underside Backfaces & State Corruption in Planar Reflections (`js/reflections.js`):**
   - `mirrorCam` rendered from `y = -camera.y` **without a horizontal clipping plane** and **without hiding road/terrain planes**, rendering dark undersides into `tReflect`.
   - `renderer.clippingPlanes`, `viewport`, `scissor`, `scissorTest`, `autoClear`, and `shadowMap.autoUpdate` were not fully saved/restored.
5. **Double Normal Relief & Unbounded `InstancedMesh` Culling (`js/world.js`):**
   - `sharedMats.asphalt` combined `normalMap` **and** `bumpMap` simultaneously on Three.js `r188`.
   - `InstancedMesh` instances omitted explicit `computeBoundingBox()` / `computeBoundingSphere()`.
   - Wet asphalt allowed roughness to drop low enough to darken/mirror the road unnaturally.
6. **Main Menu Close-Up Framing & Tagline Overwrite:**
   - Headlight cones clipped across `"DRAG TO INSPECT 3D CAR"` in the menu orbit, and `refreshMenuHeader()` dynamically overwrote the logo subtitle with `${car.brand} ${car.model} · ${map.name}` (`KOMO ZIP · INDIA`).

---

## 2. Fixes Applied

| File | Changes Made |
| --- | --- |
| [js/world.js](file:///c:/Users/rohit/.gemini/antigravity/scratch/highway-racer/js/world.js) | Replaced `lampCone` with smooth vertical- + Fresnel-edge-fade `ShaderMaterial` (`fog: false` to eliminate the `refreshFogUniforms` crash!). Removed duplicate `bumpMap` alongside `normalMap`. Added `computeBoundingBox()` / `computeBoundingSphere()` on all `InstancedMesh` props. Exposed `getRoadSurfaces()` for clean reflection passes. Kept asphalt roughness `>= 0.30` and metalness `<= 0.42`. |
| [js/postprocess.js](file:///c:/Users/rohit/.gemini/antigravity/scratch/highway-racer/js/postprocess.js) | Verified GPU framebuffer completeness (auto fallback `HalfFloatType` → `UnsignedByteType` → direct render). Replaced shadow-crushing `(col - 0.18) * uContrast + 0.18` with gentle ACES-first smoothstep midpoint contrast. Added full save/restore of `viewport`, `scissor`, `scissorTest`, `autoClear`, and `toneMapping`. Added `grading` toggle for diagnostic isolation. |
| [js/color_grading.js](file:///c:/Users/rohit/.gemini/antigravity/scratch/highway-racer/js/color_grading.js) | Rebalanced all profiles (`SUNRISE`, `MORNING`, `AFTERNOON`, `GOLDEN HOUR`, `SUNSET`, `NIGHT`, `RAIN`, `FOG`, `TUNNEL`) for natural sunlit roads, readable night asphalt, and zero harsh red tint. |
| [js/reflections.js](file:///c:/Users/rohit/.gemini/antigravity/scratch/highway-racer/js/reflections.js) | Added `y >= 0.02` horizontal clip plane during mirror render, verified FBO completeness, filtered unlit pure-black pixels (`validMask`), capped overlay opacity at `0.34`, and saved/restored all renderer state (`clippingPlanes`, `localClippingEnabled`, `viewport`, `scissor`, `scissorTest`, `autoClear`, `shadowMap.autoUpdate`, `renderTarget`). |
| [js/scene.js](file:///c:/Users/rohit/.gemini/antigravity/scratch/highway-racer/js/scene.js) | Lifted ambient `hemiLight` slightly (`1.18` night / `1.24` day) for richer readable environments. Added `setDiagnosticOverrides()` helper for isolating individual effects. |
| [js/game.js](file:///c:/Users/rohit/.gemini/antigravity/scratch/highway-racer/js/game.js) | Passed `hideDuringReflect: world.getRoadSurfaces()` into `sceneCtx.renderFrame()`. Disabled close-up headlight beam cones in menu/showroom orbit. Raised default menu orbit slightly (`radius: 6.9`, `height: 2.35`, `lookAt.y: 0.25`) so the full car renders clearly above menu buttons. Added dev-only `window.__nrGfxDiag()` switch. |
| [index.html](file:///c:/Users/rohit/.gemini/antigravity/scratch/highway-racer/index.html) & [js/ui.js](file:///c:/Users/rohit/.gemini/antigravity/scratch/highway-racer/js/ui.js) | Replaced `id="menu-active-car"` (`Komo Zip · India`) permanently with **`id="menu-tagline"` → `RACE. UPGRADE. DOMINATE.`** and removed dynamic overwrite inside `refreshMenuHeader()`. Fictional vehicle names remain in Garage/Collection/Workshop and map names in World Maps. |
| [qa/test_graphics_engine.mjs](file:///c:/Users/rohit/.gemini/antigravity/scratch/highway-racer/qa/test_graphics_engine.mjs) | Added 8 regression tests verifying permanent tagline, smooth `lampCone` shader, `fog: false` guard, no `bumpMap`+`normalMap` mix, `InstancedMesh` bounds, reflection clipping/state restore, and post-process FBO/viewport checks. |

*(All 6 advanced graphics technologies remain active and intact. Zero modifications were made to the 19 fictional vehicle IDs/stats/prices, racing physics, multiplayer/Render/CORS, AdMob test mode, age screening, legal pages, `com.nitrorush.game`, release keystore, or `app-release.apk`.)*

---

## 3. Actual Before-and-After Emulator Screenshots (`emulator-5554`)

| View | File | Key Observation |
| --- | --- | --- |
| **BEFORE — Main Menu** | `scratch/nr_before_menu2.png` | Harsh white `lampCone` triangles across sky/road, dark crushed purple-black asphalt, headlight beam clipping across car, old `KOMO ZIP · INDIA` subtitle. |
| **AFTER — Main Menu (ULTRA)** | `scratch/nr_final_menu2.png` | Clean golden-hour asphalt, crisp white dashed lane lines & amber edge, soft brake-light bloom, **KOMO TECH** billboard, metallic guardrails, orange reflectors, bushes/rocks/trees, zero white triangles, full 3D car visible, permanent **`RACE. UPGRADE. DOMINATE.`** tagline. |
| **AFTER — Settings (ULTRA)** | `scratch/nr_final_settings.png` | Clean **`AUTO | LOW | MED | HIGH | ULTRA`** (`ULTRA` active) + collapsible **Advanced Graphics Options**. |
| **AFTER — Live Normal Race (ULTRA, `09:47 Morning`)** | `scratch/nr_live_race.png` | Crisp sunlit asphalt with gleaming tire-wear tracks, blue morning sky fading into horizon haze, **MERIDIAN** billboard, **`DELHI EXPWY ↑`** gantry, instanced bushes & rocks, clear HUD (`96 KM/H`, `G4`, `N2O`, `SCORE 28`, `0.05 km`). **Zero** black road, **zero** red distortion. |

### Android Logcat Verification (Post-Fix)
- **Three.js / WebGL / Shader / `refreshFogUniforms` / `PCFSoftShadowMap` errors:** **`0`** (completely eliminated!).
- **Only remaining non-fatal Capacitor log:** pre-existing `Error injecting safe area CSS: TypeError: Cannot read properties of null (reading 'style')` during initial WebView boot (CSS `env(safe-area-inset-*)` continues working cleanly).

---

## 4. Automated QA & Build Results

| Check | Result |
| --- | --- |
| JS syntax checks (7 modified modules) | **Passed** |
| `node qa\test_graphics_engine.mjs` | **48 / 48 passed** |
| `node qa\test_final_safety.mjs` | **24 / 24 passed** |
| `node qa\test_age_privacy.mjs` | **36 / 36 passed** |
| `node qa\test_admob.mjs` | **39 / 39 passed** |
| `node qa\test_legal_support.mjs` | **62 / 62 passed** |
| `node qa\qa_suite.mjs` | **28 / 28 passed** |
| `node qa\test_env_and_cleanup.mjs` | **27 / 27 passed** |
| **Total Automated QA** | **264 / 264 passed (0 failed)** |
| `npm run cap:sync` | **Succeeded** (`29` runtime files → `./www`, `1.11s`) |
| Debug APK build (`:app:mergeDebugAssets :app:assembleDebug`) | **BUILD SUCCESSFUL in 30s** — `15,727,893 bytes` (`2026-12-29 10:06:22`) |
| Installed on `emulator-5554` (`adb install -r`) | **Success** (player progress preserved: `2,152` coins, `LV 1`) |
| Signed Release APK (`app-release.apk`) | **Preserved & untouched** (`13,730,929 bytes`, `2026-12-28 09:00:39`) |

---

## 5. Known Visual Polish Notes & Remaining Verification
1. **Pre-existing non-regression visual items noticed in emulator screenshots** (intentionally left untouched to keep changes strictly scoped):
   - Starter **Komo Zip** (`suzuki_swift`) hatchback rear C-pillars sit slightly wide/boxy in `js/cars.js`.
   - In Normal Race HUD (`nr_live_race.png`), the bottom-center speedometer gauge slightly overlaps the rear of the player car on `2340×1080` landscape.
2. **Remaining runtime tests to run manually / on physical devices:**
   - Rainy wet-road planar reflection pass (`light_rain` / `heavy_rain`), nighttime city (`tokyo` / `new_york`), Alpine tunnel exposure transition (`switzerland`), Drag Race, Multiplayer, Garage car switching across all 19 vehicles, and cycling through `LOW` / `MED` / `HIGH` / `ULTRA` / `AUTO`.
   - Sustained FPS, 1% low FPS, and thermal behavior on real budget/mid-range Android phones (not measured here because emulator CPU rendering does not reflect real phone GPU performance).
