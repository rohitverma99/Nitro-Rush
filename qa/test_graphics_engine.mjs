// ============================================================================
// qa/test_graphics_engine.mjs — Advanced Realistic Graphics Engine QA Suite
// Covers: Instancing, PBR Normal Maps, Planar Reflections, Selective Bloom,
//         Volumetric Lighting, Color Grading Profiles, ULTRA/AUTO Presets,
//         Granular Settings, Persistence & Zero Deprecated APIs.
// ============================================================================

import fs from 'node:fs';
import { CONFIG, DEFAULT_GFX_OPTIONS, resolveGraphicsConfig } from '../js/config.js';
import { getColorGradeProfile } from '../js/color_grading.js';

let passed = 0;
let failed = 0;
function check(cond, name, detail = '') {
  if (cond) { passed++; console.log(`  [PASS] ${name}`); }
  else { failed++; console.error(`  [FAIL] ${name}${detail ? ' — ' + detail : ''}`); }
}

console.log('=== NITRO RUSH 3D — ADVANCED GRAPHICS ENGINE QA SUITE ===\n');

// 1. All 4 presets + AUTO + granular overrides
for (const key of ['low', 'medium', 'high', 'ultra']) {
  check(Boolean(CONFIG.GRAPHICS[key]), `Preset "${key}" defined in CONFIG.GRAPHICS`);
}
check(CONFIG.GRAPHICS.low.planarReflections === false && CONFIG.GRAPHICS.low.bloom === 0 && CONFIG.GRAPHICS.low.postProcess === false, 'LOW disables planar reflections & bloom for budget phones');
check(CONFIG.GRAPHICS.ultra.planarReflections === true && CONFIG.GRAPHICS.ultra.bloom === 2 && CONFIG.GRAPHICS.ultra.volumetric === true, 'ULTRA enables planar reflections, high bloom & volumetrics');
check(CONFIG.GRAPHICS.low.renderScale < CONFIG.GRAPHICS.medium.renderScale && CONFIG.GRAPHICS.medium.renderScale < CONFIG.GRAPHICS.high.renderScale, 'Render scale scales monotonically LOW < MEDIUM < HIGH');

const autoRes = resolveGraphicsConfig({ graphics: 'auto', gfxOptions: { ...DEFAULT_GFX_OPTIONS } });
check(['low', 'medium', 'high', 'ultra'].includes(autoRes.id), 'AUTO resolves to a valid base preset');

const customRes = resolveGraphicsConfig({
  graphics: 'medium',
  gfxOptions: {
    renderScale: 0.7,
    shadows: 'off',
    reflections: 'env',
    bloom: 'high',
    volumetric: 'off',
    envDetail: 'low',
    antialias: 'off',
    fpsLimit: 30,
  },
});
check(customRes.renderScale === 0.7 && customRes.shadows === false && customRes.planarReflections === false && customRes.envReflections === true, 'Manual overrides apply renderScale, shadows & reflections');
check(customRes.bloom === 2 && customRes.volumetric === false && customRes.decorDensity === 0.45 && customRes.antialias === false && customRes.fpsLimit === 30, 'Manual overrides apply bloom, volumetric, envDetail, AA & fpsLimit');

// 2. Color grading profiles across all times, weather & tunnel
const gMorn = getColorGradeProfile({ phaseLabel: 'SUNRISE', rainIntensity: 0, fogDensity: 0 });
const gDay = getColorGradeProfile({ phaseLabel: 'AFTERNOON', rainIntensity: 0, fogDensity: 0 });
const gGold = getColorGradeProfile({ phaseLabel: 'GOLDEN HOUR', rainIntensity: 0, fogDensity: 0 });
const gNight = getColorGradeProfile({ phaseLabel: 'NIGHT', rainIntensity: 0, fogDensity: 0 });
const gRain = getColorGradeProfile({ phaseLabel: 'AFTERNOON', rainIntensity: 1, fogDensity: 0.3 });
const gFog = getColorGradeProfile({ phaseLabel: 'AFTERNOON', rainIntensity: 0, fogDensity: 0.9 });
const gTun = getColorGradeProfile({ phaseLabel: 'AFTERNOON', rainIntensity: 0, fogDensity: 0 }, true);

check(gGold.tint[0] > gDay.tint[0] && gGold.saturation > gDay.saturation, 'Golden Hour applies warmer tint & richer saturation than midday');
check(gNight.bloomBoost > gDay.bloomBoost && gNight.tint[2] > gNight.tint[0], 'Night profile boosts selective bloom & cool blue balance');
check(gRain.saturation < gDay.saturation && gRain.tint[2] > gDay.tint[2], 'Rain cools temperature and desaturates environment naturally');
check(gFog.contrast < gDay.contrast, 'Fog softens distant contrast');
check(gTun.exposure > gDay.exposure && gTun.bloomBoost > gDay.bloomBoost, 'Tunnel profile smoothly lifts exposure & headlight glow');
check(gMorn.shadowTint[2] > gMorn.shadowTint[0], 'Sunrise keeps cool shadow tint');

// 3. Source-code architecture & r188 compatibility checks
const sceneSrc = fs.readFileSync('js/scene.js', 'utf8');
const postSrc = fs.readFileSync('js/postprocess.js', 'utf8');
const reflSrc = fs.readFileSync('js/reflections.js', 'utf8');
const worldSrc = fs.readFileSync('js/world.js', 'utf8');
const texSrc = fs.readFileSync('js/textures.js', 'utf8');
const gameSrc = fs.readFileSync('js/game.js', 'utf8');

check(!sceneSrc.includes('THREE.PCFSoftShadowMap') && sceneSrc.includes('THREE.PCFShadowMap'), 'Replaced removed PCFSoftShadowMap with r188 PCFShadowMap');
check(sceneSrc.includes('webglcontextlost') && sceneSrc.includes('webglcontextrestored'), 'WebGL context loss & restore handlers wired');
check(postSrc.includes('THREE.NoToneMapping') && postSrc.includes('acesFilm') && postSrc.includes('linearToSrgb'), 'Post-processing prevents double tone mapping & outputs sRGB once');
check(reflSrc.includes('if (effWet < 0.08) discard;') && reflSrc.includes('mesh.visible = false;'), 'Planar reflections skip dry roads & prevent recursion');
check((worldSrc.match(/new THREE\.InstancedMesh/g) || []).length >= 4, 'World uses GPU InstancedMesh for repeated roadside props');
check(worldSrc.includes('lampCone') && worldSrc.includes('isCameraInTunnel') && worldSrc.includes('normalMap:'), 'World adds volumetric lamp cones, tunnel detection & asphalt normalMap');
check(!/\b(Shell|BP|Castrol|Michelin|Pirelli|Red Bull|Monster)\b/i.test(worldSrc), 'Roadside billboards use original fictional brands only');
check(texSrc.includes('normC') && texSrc.includes('normalMap: configureTexture(normC, { repeatX: 1, repeatY: 2, srgb: false'), 'Asphalt generates linear tangent-space normalMap (srgb: false)');
check(gameSrc.includes('getGraphicsStats') && gameSrc.includes('autoActiveTier'), 'game.js exposes graphics stats & AUTO adaptive governor');

// 4. Zero unresolved JSM imports across all js/*.js files
const jsFiles = fs.readdirSync('js').filter((f) => f.endsWith('.js'));
const badImports = [];
for (const f of jsFiles) {
  const txt = fs.readFileSync(`js/${f}`, 'utf8');
  if (/from\s+['"]three\/(examples|addons)\//.test(txt)) badImports.push(f);
}
check(badImports.length === 0, 'ZERO unresolved three/examples or three/addons imports', badImports.join(', '));

// 5. Settings UI elements in index.html
const html = fs.readFileSync('index.html', 'utf8');
for (const mode of ['auto', 'low', 'medium', 'high', 'ultra']) {
  check(html.includes(`data-graphics="${mode}"`), `Settings contains "${mode.toUpperCase()}" graphics button`);
}
for (const id of ['gfx-render-scale', 'gfx-shadows', 'gfx-reflections', 'gfx-bloom', 'gfx-volumetric', 'gfx-env-detail', 'gfx-antialias', 'gfx-fps-limit']) {
  check((html.match(new RegExp(`id="${id}"`, 'g')) || []).length === 1, `Exactly 1 #${id} control in Settings`);
}

// 6. Storage persistence of ULTRA, AUTO & granular gfxOptions
const store = new Map();
globalThis.localStorage = { getItem: (k) => store.get(k) || null, setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) };
const { createSaveManager } = await import('../js/storage.js');
const save = createSaveManager();
save.updateSettings({ graphics: 'ultra', gfxOptions: { ...DEFAULT_GFX_OPTIONS, bloom: 'low', fpsLimit: 45 } });
const reloaded = createSaveManager();
check(reloaded.data.settings.graphics === 'ultra' && reloaded.data.settings.gfxOptions.bloom === 'low' && Number(reloaded.data.settings.gfxOptions.fpsLimit) === 45, 'Graphics preset & granular options persist across reload');

// 7. Regression tests for emulator visual corruption & permanent main menu tagline
const uiSrc = fs.readFileSync('js/ui.js', 'utf8');
check(html.includes('id="menu-tagline">RACE. UPGRADE. DOMINATE.</span>'), 'Main menu HTML uses permanent tagline RACE. UPGRADE. DOMINATE.');
check(!html.includes('id="menu-active-car"') && !uiSrc.includes("menu-active-car"), 'Dynamic car/map overwrite of main menu tagline removed');
check(worldSrc.includes('lampCone: new THREE.ShaderMaterial') && !worldSrc.includes('lampCone: new THREE.MeshBasicMaterial'), 'Volumetric lampCone uses smooth ShaderMaterial fade (zero harsh triangles)');
check(!/new THREE\.ShaderMaterial\(\{[\s\S]{0,220}fog:\s*true/.test(worldSrc), 'Custom ShaderMaterial in world.js does not set fog:true without fog uniforms');
check(!/asphalt:[\s\S]{0,260}bumpMap:/.test(worldSrc), 'Asphalt does not mix bumpMap and normalMap simultaneously');
check(worldSrc.includes('computeBoundingSphere()') && worldSrc.includes('getRoadSurfaces'), 'InstancedMesh bounds computed & road surfaces exposed for reflection hide');
check(reflSrc.includes('clipPlane') && reflSrc.includes('FRAMEBUFFER_COMPLETE') && reflSrc.includes('prevScissorTest'), 'Planar reflections clip below y=0, verify FBO, and restore renderer state');
check(!postSrc.includes('(col - 0.18)') && postSrc.includes('checkFramebufferStatus') && postSrc.includes('savedViewport'), 'Post-processing avoids shadow crushing, verifies FBO, and restores viewport');

console.log(`\n=== SUMMARY: ${passed} passed, ${failed} failed ===`);
if (failed > 0) process.exit(1);
