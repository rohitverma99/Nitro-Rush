# Nitro Rush 3D — Advanced Realistic Graphics Engine Upgrade Report
**Date:** December 29, 2026
**Game:** Nitro Rush 3D (`com.nitrorush.game`, v1.0 / versionCode 1)
**Developer:** Retro Games
**Engine:** Three.js `r188` (`vendor/three.core.js` + `vendor/three.module.js`) on Capacitor 8 Android WebView
**Camera:** Third-person racing camera (preserved)

> **Honesty & Verification Notice:** All source implementations, static checks, automated regression suites (**256 / 256 passed**), `npm run cap:sync`, and Android debug APK builds were executed and verified on disk. **No emulator or physical Android device was attached during this run (`adb devices` returned empty)**, so live GPU frame-rate measurements (FPS, 1% low, draw calls, triangles, load time) and before-and-after gameplay screenshots are explicitly marked **Pending** below. No FPS numbers or screenshots were fabricated.

---

## 1. Original Rendering Architecture & Identified Bottlenecks

- **Engine:** Vanilla ES modules importing bundled Three.js `r188` (`vendor/three.module.js`, `vendor/three.core.js`) — zero external CDN imports or bundlers.
- **Bottlenecks & Gaps Found:**
  1. **Individual Draw Calls for Roadside Props:** Guardrail posts and orange reflectors in `js/world.js` were created as separate `THREE.Mesh` objects (`20` draw calls per chunk × `9` chunks = `180` draw calls).
  2. **No Tangent-Space Asphalt Normal Map:** Road material used diffuse + roughness + bump maps without a proper linear Sobel normal map.
  3. **No Planar Reflections:** Wet roads relied purely on reduced roughness + static PMREM environment map (missing dynamic vehicle/streetlight/sky reflections on puddles).
  4. **No Post-Processing Pipeline:** No selective emissive bloom for headlights/taillights/lamps/neon, no screen-space volumetric sun rays, and no time/weather/tunnel cinematic color grading profiles.
  5. **Deprecated Three.js API:** `js/scene.js` used `THREE.PCFSoftShadowMap`, removed in Three.js `r188` (causing console warnings).
  6. **Limited Quality Controls:** Only `LOW` / `MEDIUM` / `HIGH` existed — no `ULTRA`, no adaptive `AUTO` frame-time governor, and no granular per-effect controls or FPS limiter.
  7. **No WebGL Context Recovery:** Missing `webglcontextlost` / `webglcontextrestored` handlers.

---

## 2. All Six Implemented Graphics Technologies

### 1) Procedural GPU Instancing (`js/world.js`)
- Converted repeated roadside **guardrail posts** and **orange reflectors** to `THREE.InstancedMesh` (`2` draw calls per chunk side instead of `10` → **`~144` fewer draw calls** across the 9-chunk highway!).
- Added seeded GPU-instanced **roadside bushes** (with HSL foliage color variation via `setColorAt`) and **roadside rocks**, plus **electricity utility poles** and **original fictional roadside billboards** (*NITRO RUSH*, *KOMO TECH*, *SKADI FUEL*, *MERIDIAN* — zero unlicensed brands).
- Reuses shared geometries & materials across all recycled chunks (`9 × 40m = 360m` continuous loop, zero per-frame allocations).
- Distance/density scaling toggles decorative instance groups cleanly on `LOW`.
- Nothing spawns inside racing lanes (`|x| > GUARDRAIL_X + 0.5`).

### 2) Physically Based Rendering (PBR) (`js/textures.js`, `js/world.js`, `js/cars.js`)
- **Asphalt Normal Map:** Procedurally generated linear Sobel tangent-space `normalMap` (`srgb: false` / `NoColorSpace`) derived from the asphalt aggregate/crack heightfield alongside `map` (`SRGBColorSpace`), `roughnessMap`, and `bumpMap`.
- **Dynamic Wetness Response:** Asphalt roughness (`0.84 → 0.22`), metalness (`0.16 → 0.58`), and normal relief (`0.58 → 0.32`) respond smoothly to live rain wetness.
- **Vehicles & Props:** Preserved all 19 original fictional vehicle models and their unique per-model grilles/lighting/aero geometry; shared metallic/chrome/carbon/glass/rubber PBR materials across the showroom and highway.

### 3) Performance-Aware Planar Reflections & Wet-Road Puddles (`js/reflections.js`)
- Single **reused** reduced-resolution `WebGLRenderTarget` (`256px` Medium, `384px` High, `512px` Ultra; **OFF on Low**).
- One mirrored virtual camera across `y = 0` with zero recursion (hides overlay mesh during reflection pass, pauses shadow map re-update during reflection pass).
- Controlled update interval (`every 3 frames` Medium, `every 2 frames` High, `every frame` Ultra).
- **Zero cost on dry daytime roads** (`if (effWet < 0.06) discard;` + skips render pass entirely unless wet or showroom!).
- World-scrolling procedural puddle noise mask + subtle animated rain-ripple distortion + Fresnel grazing reflectivity (dry/overhead views never look like mirrors).

### 4) Selective Emissive Bloom (`js/postprocess.js`)
- Built directly with pure Three.js `WebGLRenderTarget` + fullscreen `ShaderMaterial` passes (**zero `three/examples/jsm` imports** — guaranteed Android WebView compatibility!).
- Automatic `HalfFloatType` (WebGL2 + `EXT_color_buffer_half_float`) with safe `UnsignedByteType` fallback for budget GPUs.
- Reduced-resolution bright-extract pass (`0.33×` Medium, `0.5×` High/Ultra) + separable 5-tap Gaussian horizontal/vertical blur ping-pong targeting **only** headlights, taillights, brake lights, streetlights, neon, illuminated windows, reflectors, and nitro flames.
- **Single ACES Filmic tone mapping + sRGB conversion:** switches `renderer.toneMapping = THREE.NoToneMapping` while post-processing is active (restores `THREE.ACESFilmicToneMapping` when bypassed) — **zero double tone mapping or double gamma**.
- HUD, menus, text, and controls render outside WebGL and remain untouched by bloom.

### 5) Volumetric Lighting (`js/postprocess.js`, `js/world.js`)
- **Screen-Space Sun Rays:** Lightweight 6-sample radial scattering pass projected from the live 24-minute clock `sunDir` (intensified during Sunrise, Golden Hour, and Sunset; zero expensive ray-marching).
- **Streetlight Illumination Cones:** Lightweight additive `ConeGeometry` cones beneath highway streetlights, scaling opacity automatically with night/fog intensity (zero per-lamp dynamic `PointLight` cost!).
- **Atmospheric Fog:** Existing weather/clock-synchronized distance fog preserved with safe gameplay visibility.

### 6) Cinematic Color Grading (`js/color_grading.js`, `js/postprocess.js`)
- Linear-space grading profiles executed inside the single final composite pass (zero extra pass overhead!):
  - **Dawn / Sunrise:** Warm highlights, cool blue-violet shadows.
  - **Morning / Afternoon:** Crisp natural blue balance and controlled contrast.
  - **Golden Hour / Sunset:** Richer saturation, golden tint, warm-purple shadow separation.
  - **Night / Late Night:** Cool deep blue atmosphere with lifted exposure and bloom so roads stay readable.
  - **Rain:** Cooler temperature, slightly reduced saturation, enhanced reflected glow.
  - **Fog:** Softened distant contrast.
  - **Alpine Tunnel (`world.isCameraInTunnel`):** Smooth lifted exposure & controlled headlight bloom (no white flashes or blackouts).

---

## 3. Graphics Quality Presets & AUTO Adaptive Governor

| Setting | LOW | MEDIUM | HIGH | ULTRA |
| --- | --- | --- | --- | --- |
| Render Scale | `72%` | `85%` | `100%` | `100%` |
| Pixel Ratio Cap | `1.0×` | `1.5×` | `2.0×` | `2.0×` |
| Shadows (`PCFShadowMap`) | Off | `1024px` | `2048px` | `2048px` |
| Environment Reflections | Off | On | On | On |
| Planar Wet-Road Reflections | Off | `256px` / 3f | `384px` / 2f | `512px` / 1f |
| Selective Bloom | Off | Low (`0.33×`, 1 pass) | High (`0.5×`, 2 passes) | High (`0.5×`, 2 passes) |
| Volumetric Sun/Lamp Cones | Off | On | On | On |
| Decor / Instance Density | `45%` | `72%` | `100%` | `100%` |
| Target FPS Cap | `30 FPS` | `45 FPS` | `60 FPS` | `60 FPS` |

- **`AUTO` mode:** Picks safe initial preset from `deviceMemory` / `hardwareConcurrency` / mobile UA, monitors rolling 120-frame times with hysteresis (`>38ms` for `3s` steps down; `<18ms` for `8s` steps up capped at `HIGH`; `6s` cooldown prevents oscillation). `ULTRA` is manual-only.
- **Granular Manual Options (Settings → Advanced Graphics Options):** Render Resolution (`70%`/`85%`/`100%`), Shadows (`Off`/`Low`/`Med`/`High`), Reflections (`Off`/`Env`/`Planar`), Bloom (`Off`/`Low`/`High`), Volumetrics (`Off`/`On`), Env Detail (`Low`/`Med`/`High`), Anti-Aliasing (`Off`/`On`), FPS Limit (`30`/`45`/`60`). All saved locally in `save.data.settings.gfxOptions`.
- **Note:** Anti-aliasing toggle is saved and applied on next WebGL context init (WebGL `antialias` cannot change dynamically on an existing context).

---

## 4. Files Created & Modified

### Created
- [js/color_grading.js](file:///c:/Users/rohit/.gemini/antigravity/scratch/highway-racer/js/color_grading.js) — Pure JS cinematic color grading profiles (zero Three.js dep).
- [js/postprocess.js](file:///c:/Users/rohit/.gemini/antigravity/scratch/highway-racer/js/postprocess.js) — Selective emissive bloom + volumetric sun rays + ACES composite pipeline.
- [js/reflections.js](file:///c:/Users/rohit/.gemini/antigravity/scratch/highway-racer/js/reflections.js) — Reduced-res planar wet-road & showroom reflections with puddle/ripple shader.
- [qa/test_graphics_engine.mjs](file:///c:/Users/rohit/.gemini/antigravity/scratch/highway-racer/qa/test_graphics_engine.mjs) — 40-assertion graphics engine regression suite.

### Modified
- [js/config.js](file:///c:/Users/rohit/.gemini/antigravity/scratch/highway-racer/js/config.js) — Added `ultra`, `auto`, `DEFAULT_GFX_OPTIONS`, `resolveGraphicsConfig()`.
- [js/textures.js](file:///c:/Users/rohit/.gemini/antigravity/scratch/highway-racer/js/textures.js) — Added Sobel procedural asphalt `normalMap` (`srgb: false`).
- [js/scene.js](file:///c:/Users/rohit/.gemini/antigravity/scratch/highway-racer/js/scene.js) — Fixed `PCFShadowMap`, integrated `postprocess` + `planarReflections`, added `renderFrame()`, `getRenderStats()`, `renderScale`, and WebGL context loss/restore handlers.
- [js/world.js](file:///c:/Users/rohit/.gemini/antigravity/scratch/highway-racer/js/world.js) — GPU `InstancedMesh` props, volumetric streetlight cones, asphalt `normalMap`, fictional roadside billboards, `getScrollZ()`, `isCameraInTunnel()`.
- [js/storage.js](file:///c:/Users/rohit/.gemini/antigravity/scratch/highway-racer/js/storage.js) — Preserves/sanitizes `'auto'` / `'ultra'` + `gfxOptions`.
- [js/game.js](file:///c:/Users/rohit/.gemini/antigravity/scratch/highway-racer/js/game.js) — Wired `resolveGraphicsConfig`, `AUTO` adaptive governor, FPS cap, `sceneCtx.renderFrame()`, tunnel grading, and `getGraphicsStats()`.
- [index.html](file:///c:/Users/rohit/.gemini/antigravity/scratch/highway-racer/index.html), [css/style.css](file:///c:/Users/rohit/.gemini/antigravity/scratch/highway-racer/css/style.css), [js/ui.js](file:///c:/Users/rohit/.gemini/antigravity/scratch/highway-racer/js/ui.js) — `AUTO` / `LOW` / `MED` / `HIGH` / `ULTRA` segmented bar + collapsible **Advanced Graphics Options**.
- [scripts/build-web.mjs](file:///c:/Users/rohit/.gemini/antigravity/scratch/highway-racer/scripts/build-web.mjs) — Added sanity checks for `postprocess.js`, `color_grading.js`, `reflections.js`.

### Textures & Asset Licences
- **100% original procedural CanvasTexture & GLSL shaders** generated locally in JavaScript — zero downloaded stock textures, zero copyrighted assets, zero increase in binary image footprint!

---

## 5. Automated QA & Build Results

| Check | Result |
| --- | --- |
| JS syntax checks (all 10 modified/created modules) | **Passed** |
| `node qa\test_graphics_engine.mjs` | **40 / 40 passed** |
| `node qa\test_final_safety.mjs` | **24 / 24 passed** |
| `node qa\test_age_privacy.mjs` | **36 / 36 passed** |
| `node qa\test_admob.mjs` | **39 / 39 passed** |
| `node qa\test_legal_support.mjs` | **62 / 62 passed** |
| `node qa\qa_suite.mjs` | **28 / 28 passed** |
| `node qa\test_env_and_cleanup.mjs` | **27 / 27 passed** |
| **Total Automated QA** | **256 / 256 passed (0 failed)** |
| `npm run cap:sync` | **Synced** (`29` runtime files → `./www`, `0.226s`) |
| Debug APK build (`:app:mergeDebugAssets :app:assembleDebug`) | **BUILD SUCCESSFUL in 22s** — `android/app/build/outputs/apk/debug/app-debug.apk` (`15,726,769 bytes`, `2026-12-29 08:56:13`; ZIP confirmed `postprocess.js`, `color_grading.js`, `reflections.js` bundled). |
| APK Size (Before → After) | `15,702,333 bytes` → **`15,726,769 bytes` (`+24,436 bytes` / `+23.9 KB`)** |
| Signed Release APK | **Preserved & untouched** (`13,730,929 bytes`, `2026-12-28 09:00:39`) |

---

## 6. Performance Measurements & Screenshots (**Pending Live Device**)

Because `adb devices` reported **no attached emulator or physical Android device**:
- **Average FPS / Frame Time / 1% Low FPS:** *Pending live run* (call `game.getGraphicsStats()` in DevTools console when running on device/emulator).
- **Draw Calls / Triangles / Textures / Geometries / RT Memory:** *Pending live WebGL run* (note: instancing eliminates `~144` guardrail-post/reflector draw calls statically; `rtMemoryKB` is reported live by `getGraphicsStats()`).
- **Before-and-After Screenshots** (Daytime, Nighttime City, Rainy Wet Highway, Sunset, Garage, Graphics Settings): *Pending live emulator/device run.*

---

## 7. Known Limitations & Remaining Physical-Device Tests
1. **Live WebGL AA toggle:** Changing `Anti-Alias` saves immediately and takes effect on the next WebGL context creation (app restart).
2. **Planar reflections scope:** Planar reflections target the flat highway/showroom plane (`y = 0`) and automatically skip on `LOW` or dry daytime roads; distant hills/curved elevations rely on PMREM environment mapping.
3. **Physical-device tests still required:** Budget phone (3–4 GB RAM), mid-range Samsung Galaxy (Android 13–15), and high-end device tests covering sustained thermal FPS, shader compile time, WebGL context loss/restore, rainy wet-road reflections, night bloom clarity, and all 8 maps.
