// ============================================================================
// scene.js — WebGL Renderer, Dynamic 8-Map Sky Dome, Reflections,
//            Weather (Rain / Snow), Golden-Hour / Night / Day Lighting
// ============================================================================

import * as THREE from 'three';
import { CONFIG } from './config.js';
import { MAP_CATALOG } from './catalog.js';
import { WEATHER_QUALITY_CONFIG } from './environment.js';
import { createPostProcessor } from './postprocess.js';
import { createPlanarReflections } from './reflections.js';

function createSkyDome(theme) {
  const sunDir = new THREE.Vector3(theme.sunDir.x, theme.sunDir.y, theme.sunDir.z).normalize();

  const uniforms = {
    uZenith: { value: new THREE.Color(theme.skyZenith) },
    uMid: { value: new THREE.Color(theme.skyMid) },
    uHorizon: { value: new THREE.Color(theme.skyHorizon) },
    uSunCore: { value: new THREE.Color(theme.sunCore) },
    uSunHalo: { value: new THREE.Color(theme.sunHalo) },
    uSunDir: { value: sunDir },
    uTime: { value: 0 },
    uCloudCoverage: { value: 0.25 },
    uCloudDarkness: { value: 0.0 },
    uStarVisibility: { value: 0.0 },
  };

  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms,
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vDir = normalize(worldPos.xyz);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uZenith;
      uniform vec3 uMid;
      uniform vec3 uHorizon;
      uniform vec3 uSunCore;
      uniform vec3 uSunHalo;
      uniform vec3 uSunDir;
      uniform float uTime;
      uniform float uCloudCoverage;
      uniform float uCloudDarkness;
      uniform float uStarVisibility;
      varying vec3 vDir;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }

      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
          mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x),
          f.y
        );
      }

      float fbm(vec2 p) {
        float v = 0.0;
        float a = 0.52;
        for (int i = 0; i < 4; i++) {
          v += a * noise(p);
          p *= 2.06;
          a *= 0.48;
        }
        return v;
      }

      void main() {
        vec3 dir = normalize(vDir);
        float h = clamp(dir.y, 0.0, 1.0);
        vec3 col = mix(uHorizon, uMid, smoothstep(0.0, 0.30, h));
        col = mix(col, uZenith, smoothstep(0.24, 0.85, h));
        col += uHorizon * pow(1.0 - h, 5.2) * 0.32;

        float sunDot = max(dot(dir, uSunDir), 0.0);
        float sunAtten = clamp(1.0 - uCloudDarkness * 0.78, 0.15, 1.0);
        float halo = (pow(sunDot, 10.0) * 0.38 + pow(sunDot, 90.0) * 0.46) * sunAtten;
        float disc = smoothstep(0.9970, 0.9986, sunDot) * sunAtten;
        col += uSunHalo * halo;
        col = mix(col, uSunCore, disc);

        if (dir.y > 0.025) {
          vec2 uv = dir.xz / (dir.y + 0.22);
          vec2 drift = vec2(uTime * 0.008, uTime * 0.015);
          float c1 = fbm(uv * 1.15 + drift);
          float c2 = fbm(uv * 2.3 - drift * 0.6);
          float threshLow = mix(0.60, 0.18, clamp(uCloudCoverage, 0.0, 1.0));
          float threshHigh = threshLow + 0.28;
          float cloudMask = smoothstep(threshLow, threshHigh, c1 * 0.72 + c2 * 0.28);
          float fade = smoothstep(0.025, 0.16, dir.y) * smoothstep(0.96, 0.42, h);
          vec3 brightCloud = mix(uMid * 0.9, uSunCore, clamp(c2 * 0.6 + pow(sunDot, 2.0) * 0.5, 0.0, 1.0));
          vec3 darkCloud = mix(vec3(0.24, 0.28, 0.35), vec3(0.11, 0.14, 0.20), clamp(1.0 - dot(uZenith, vec3(0.3, 0.5, 0.2)) * 2.4, 0.0, 1.0));
          vec3 cloudCol = mix(brightCloud, darkCloud, clamp(uCloudDarkness, 0.0, 1.0));
          float cloudAlpha = mix(0.45, 0.88, clamp(uCloudCoverage, 0.0, 1.0));
          col = mix(col, cloudCol, cloudMask * fade * cloudAlpha);
        }

        if (dir.y > 0.28 && uStarVisibility > 0.02) {
          vec2 starUV = floor(dir.xz / dir.y * 140.0);
          float star = smoothstep(0.9965, 1.0, hash(starUV));
          col += vec3(0.92, 0.95, 1.0) * star * uStarVisibility * smoothstep(0.28, 0.68, dir.y) * 0.78;
        }

        if (dir.y < 0.0) {
          col = mix(uHorizon * 0.5, vec3(0.12, 0.11, 0.15), clamp(-dir.y * 4.0, 0.0, 1.0));
        }
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });

  const mesh = new THREE.Mesh(new THREE.SphereGeometry(360, 36, 24), skyMat);
  return { mesh, uniforms };
}

function buildEnvMapFromTheme(renderer, theme) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  const { mesh: envSky } = createSkyDome(theme);
  envSky.scale.setScalar(0.1);
  envScene.add(envSky);

  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(120, 120),
    new THREE.MeshBasicMaterial({ color: theme.groundColor })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -4;
  envScene.add(ground);

  const rt = pmrem.fromScene(envScene, 0.035);
  envSky.geometry.dispose();
  envSky.material.dispose();
  ground.geometry.dispose();
  ground.material.dispose();
  pmrem.dispose();
  return rt.texture;
}

function createHorizonBackdrop(theme) {
  const group = new THREE.Group();
  const farMat = new THREE.MeshBasicMaterial({ color: theme.hillFarColor, fog: true });
  const nearMat = new THREE.MeshBasicMaterial({ color: theme.hillColor, fog: true });
  const towerMat = new THREE.MeshBasicMaterial({ color: theme.hillColor, fog: true });

  const farPeaks = [
    { x: -210, z: -265, r: 95, h: 52, sx: 1.5 },
    { x: -135, z: -280, r: 80, h: 46, sx: 1.45 },
    { x: -68,  z: -292, r: 62, h: 28, sx: 1.4 },
    { x: 74,   z: -290, r: 68, h: 34, sx: 1.35 },
    { x: 142,  z: -278, r: 88, h: 50, sx: 1.5 },
    { x: 220,  z: -262, r: 96, h: 56, sx: 1.55 },
  ];
  for (const p of farPeaks) {
    const m = new THREE.Mesh(new THREE.ConeGeometry(p.r, p.h, 7), farMat);
    m.position.set(p.x, p.h * 0.42 - 2, p.z);
    m.scale.set(p.sx, 1, 0.72);
    m.rotation.y = p.x * 0.04;
    group.add(m);
  }

  const nearPeaks = [
    { x: -145, z: -215, r: 66, h: 34, sx: 1.4 },
    { x: -84,  z: -222, r: 52, h: 26, sx: 1.3 },
    { x: 88,   z: -225, r: 54, h: 29, sx: 1.35 },
    { x: 152,  z: -210, r: 68, h: 38, sx: 1.45 },
  ];
  for (const p of nearPeaks) {
    const m = new THREE.Mesh(new THREE.ConeGeometry(p.r, p.h, 6), nearMat);
    m.position.set(p.x, p.h * 0.38 - 2, p.z);
    m.scale.set(p.sx, 1, 0.65);
    m.rotation.y = p.x * 0.09;
    group.add(m);
  }

  const towers = [
    { x: -46, w: 9, h: 26 }, { x: -35, w: 7, h: 36 }, { x: -26, w: 8, h: 20 },
    { x: -17, w: 6, h: 30 }, { x: 20,  w: 8, h: 24 }, { x: 30,  w: 9, h: 42 },
    { x: 40,  w: 7, h: 29 }, { x: 50,  w: 10, h: 22 }, { x: 61,  w: 8, h: 16 },
  ];
  for (const t of towers) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(t.w, t.h, 8), towerMat);
    b.position.set(t.x, t.h * 0.5 - 1, -268);
    group.add(b);
  }

  return { group, farMat, nearMat, towerMat };
}

/**
 * Lightweight pooled 3D weather system:
 * - Slanted falling rain streaks via a single reused LineSegments buffer (zero GC!)
 * - Soft snow flurries for Alpine maps when cold/wet
 * - Scales active streak count cleanly with Weather Quality (LOW / MEDIUM / HIGH)
 */
function createWeatherSystem(scene) {
  const MAX_RAIN = 780;
  const rainPositions = new Float32Array(MAX_RAIN * 6); // 2 vertices per streak
  const rainSeeds = new Float32Array(MAX_RAIN * 3);     // x, y, z anchor
  for (let i = 0; i < MAX_RAIN; i++) {
    const x = (Math.random() - 0.5) * 44;
    const y = Math.random() * 20;
    const z = (Math.random() - 0.5) * 60;
    rainSeeds[i * 3] = x;
    rainSeeds[i * 3 + 1] = y;
    rainSeeds[i * 3 + 2] = z;
    rainPositions[i * 6] = x;
    rainPositions[i * 6 + 1] = y;
    rainPositions[i * 6 + 2] = z;
    rainPositions[i * 6 + 3] = x;
    rainPositions[i * 6 + 4] = y - 1.3;
    rainPositions[i * 6 + 5] = z + 0.35;
  }

  const rainGeo = new THREE.BufferGeometry();
  rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPositions, 3));
  rainGeo.setDrawRange(0, 0);
  const rainMat = new THREE.LineBasicMaterial({
    color: 0xcce4ff,
    transparent: true,
    opacity: 0.48,
    depthWrite: false,
  });
  const rainLines = new THREE.LineSegments(rainGeo, rainMat);
  rainLines.frustumCulled = false;
  rainLines.visible = false;
  scene.add(rainLines);

  // Gentle snow flurry pool (Alpine map only)
  const MAX_SNOW = 360;
  const snowPositions = new Float32Array(MAX_SNOW * 3);
  for (let i = 0; i < MAX_SNOW; i++) {
    snowPositions[i * 3] = (Math.random() - 0.5) * 48;
    snowPositions[i * 3 + 1] = Math.random() * 22;
    snowPositions[i * 3 + 2] = (Math.random() - 0.5) * 65;
  }
  const snowGeo = new THREE.BufferGeometry();
  snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPositions, 3));
  const snowMat = new THREE.PointsMaterial({
    color: 0xffffff,
    size: 0.34,
    transparent: true,
    opacity: 0.85,
    depthWrite: false,
  });
  const snowPoints = new THREE.Points(snowGeo, snowMat);
  snowPoints.frustumCulled = false;
  snowPoints.visible = false;
  scene.add(snowPoints);

  let mode = 'clear';
  let intensity = 0;
  let maxStreaks = WEATHER_QUALITY_CONFIG.medium.rainCount;

  return {
    setMode(newMode) {
      mode = newMode || 'clear';
      if (mode === 'rain') {
        intensity = Math.max(intensity, 0.5);
      } else if (mode === 'snow') {
        intensity = Math.max(intensity, 0.7);
      } else {
        intensity = 0;
      }
      rainLines.visible = mode === 'rain' && intensity > 0.02;
      snowPoints.visible = mode === 'snow' && intensity > 0.02;
    },
    setDynamicState({ rainIntensity = 0, isSnow = false, quality = 'medium' }) {
      const qCfg = WEATHER_QUALITY_CONFIG[quality] || WEATHER_QUALITY_CONFIG.medium;
      maxStreaks = qCfg.rainCount;
      intensity = Math.max(0, Math.min(1, Number(rainIntensity) || 0));
      if (intensity > 0.02) {
        if (isSnow) {
          mode = 'snow';
          rainLines.visible = false;
          snowPoints.visible = true;
          snowMat.opacity = 0.35 + intensity * 0.55;
        } else {
          mode = 'rain';
          snowPoints.visible = false;
          rainLines.visible = true;
          const activeCount = Math.max(20, Math.round(maxStreaks * intensity));
          rainGeo.setDrawRange(0, activeCount * 2);
          rainMat.opacity = 0.22 + intensity * 0.42;
        }
      } else {
        mode = 'clear';
        rainLines.visible = false;
        snowPoints.visible = false;
      }
    },
    update(dt, elapsed, centerX = 0, centerZ = 0, speed = 0) {
      if (rainLines.visible) {
        const arr = rainGeo.attributes.position.array;
        const activeCount = Math.max(20, Math.round(maxStreaks * intensity));
        const fallSpeed = 28 + intensity * 14;
        const streakLen = 1.05 + intensity * 1.15;
        const streakTiltZ = 0.22 + Math.min(1.8, speed * 0.032);
        const driftZ = speed * 0.65;

        for (let i = 0; i < activeCount; i++) {
          const si = i * 3;
          let x = rainSeeds[si];
          let y = rainSeeds[si + 1] - fallSpeed * dt;
          let z = rainSeeds[si + 2] + driftZ * dt;

          if (y < -0.5) {
            y = 19 + Math.random() * 4;
            x = centerX + (Math.random() - 0.5) * 44;
            z = centerZ - 12 + (Math.random() - 0.5) * 60;
          } else if (z > centerZ + 22) {
            z -= 60;
          }
          rainSeeds[si] = x;
          rainSeeds[si + 1] = y;
          rainSeeds[si + 2] = z;

          const pi = i * 6;
          arr[pi] = x;
          arr[pi + 1] = y;
          arr[pi + 2] = z;
          arr[pi + 3] = x - 0.14;
          arr[pi + 4] = y - streakLen;
          arr[pi + 5] = z + streakTiltZ;
        }
        rainGeo.attributes.position.needsUpdate = true;
      }

      if (snowPoints.visible) {
        const arr = snowGeo.attributes.position.array;
        const fallSpeed = 4.2 + intensity * 1.6;
        const driftZ = speed * 0.45;
        for (let i = 0; i < MAX_SNOW; i++) {
          const ix = i * 3;
          arr[ix + 1] -= fallSpeed * dt;
          arr[ix + 2] += driftZ * dt;
          arr[ix] += Math.sin(elapsed * 1.4 + i) * 1.1 * dt;
          if (arr[ix + 1] < 0) {
            arr[ix + 1] = 22;
            arr[ix] = centerX + (Math.random() - 0.5) * 48;
            arr[ix + 2] = centerZ - 10 + (Math.random() - 0.5) * 65;
          } else if (arr[ix + 2] > centerZ + 24) {
            arr[ix + 2] -= 65;
          }
        }
        snowGeo.attributes.position.needsUpdate = true;
      }
    },
    dispose() {
      rainGeo.dispose();
      rainMat.dispose();
      snowGeo.dispose();
      snowMat.dispose();
      scene.remove(rainLines);
      scene.remove(snowPoints);
    },
  };
}

export function getResponsiveFov(width, height) {
  return height > width ? CONFIG.CAMERA.fovPortrait : CONFIG.CAMERA.fovLandscape;
}

export function createSceneContext(container, initialPreset) {
  const width = container.clientWidth || window.innerWidth;
  const height = container.clientHeight || window.innerHeight;

  const renderer = new THREE.WebGLRenderer({
    antialias: Boolean(initialPreset.antialias ?? (initialPreset.id !== 'low')),
    powerPreference: 'high-performance',
    stencil: false,
  });
  const calcPixelRatio = (p) => Math.max(0.65, Math.min(window.devicePixelRatio || 1, p.pixelRatioCap) * (p.renderScale || 1.0));
  renderer.setSize(width, height);
  renderer.setPixelRatio(calcPixelRatio(initialPreset));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = initialPreset.exposure;
  renderer.shadowMap.enabled = initialPreset.shadows;
  renderer.shadowMap.type = THREE.PCFShadowMap; // r188-compatible (replaces removed PCFSoftShadowMap)
  container.appendChild(renderer.domElement);

  let contextLost = false;
  const onContextLost = (e) => {
    e.preventDefault();
    contextLost = true;
    console.warn('[WebGL] Context lost — pausing frame render until restored.');
  };
  const onContextRestored = () => {
    contextLost = false;
    console.info('[WebGL] Context restored — rebuilding environment & targets.');
    handleResize();
  };
  renderer.domElement.addEventListener('webglcontextlost', onContextLost, false);
  renderer.domElement.addEventListener('webglcontextrestored', onContextRestored, false);

  const scene = new THREE.Scene();
  const initialMap = MAP_CATALOG[0];
  scene.background = new THREE.Color(initialMap.theme.fogColor);
  const fog = new THREE.Fog(initialMap.theme.fogColor, initialPreset.fogNear, initialPreset.fogFar);
  scene.fog = fog;

  const camera = new THREE.PerspectiveCamera(
    getResponsiveFov(width, height),
    width / height,
    CONFIG.CAMERA.near,
    CONFIG.CAMERA.far
  );
  camera.position.set(0, 3.15, 7.4);
  camera.lookAt(0, 1.15, -18);

  const sky = createSkyDome(initialMap.theme);
  scene.add(sky.mesh);

  let currentTheme = initialMap.theme;
  let envTexture = buildEnvMapFromTheme(renderer, currentTheme);
  scene.environment = initialPreset.envReflections ? envTexture : null;
  let envReflectionsEnabled = initialPreset.envReflections;

  const hemiLight = new THREE.HemisphereLight(
    currentTheme.hemiSky,
    currentTheme.hemiGround,
    1.15
  );
  scene.add(hemiLight);

  const sunLight = new THREE.DirectionalLight(currentTheme.sunLight, currentTheme.sunIntensity);
  sunLight.position.set(16, 26, -34);
  sunLight.castShadow = initialPreset.shadows;
  sunLight.shadow.mapSize.set(initialPreset.shadowMapSize, initialPreset.shadowMapSize);
  sunLight.shadow.camera.near = 2;
  sunLight.shadow.camera.far = 115;
  sunLight.shadow.camera.left = -22;
  sunLight.shadow.camera.right = 22;
  sunLight.shadow.camera.top = 34;
  sunLight.shadow.camera.bottom = -20;
  sunLight.shadow.bias = -0.0005;
  sunLight.shadow.normalBias = 0.025;
  scene.add(sunLight);
  scene.add(sunLight.target);

  const rimLight = new THREE.DirectionalLight(currentTheme.rimLight, currentTheme.rimIntensity);
  rimLight.position.set(-14, 14, 24);
  scene.add(rimLight);

  const horizon = createHorizonBackdrop(currentTheme);
  scene.add(horizon.group);

  const weather = createWeatherSystem(scene);
  const postProcess = createPostProcessor(renderer, width, height);
  const planarReflections = createPlanarReflections(scene, renderer);
  let activePreset = initialPreset;
  let lastSunDir = currentTheme.sunDir;

  postProcess.configure({
    usePostProcess: Boolean(initialPreset.postProcess),
    bloom: initialPreset.bloom || 0,
    volumetric: Boolean(initialPreset.volumetric),
  });
  planarReflections.configure({
    usePlanar: Boolean(initialPreset.planarReflections),
    size: initialPreset.reflectionSize || 256,
    interval: initialPreset.reflectionInterval || 2,
  });

  function applyMapTheme(mapDef) {
    const t = mapDef.theme;
    currentTheme = t;
    scene.background.setHex(t.fogColor);
    fog.color.setHex(t.fogColor);

    sky.uniforms.uZenith.value.setHex(t.skyZenith);
    sky.uniforms.uMid.value.setHex(t.skyMid);
    sky.uniforms.uHorizon.value.setHex(t.skyHorizon);
    sky.uniforms.uSunCore.value.setHex(t.sunCore);
    sky.uniforms.uSunHalo.value.setHex(t.sunHalo);
    sky.uniforms.uSunDir.value.set(t.sunDir.x, t.sunDir.y, t.sunDir.z).normalize();

    hemiLight.color.setHex(t.hemiSky);
    hemiLight.groundColor.setHex(t.hemiGround);
    sunLight.color.setHex(t.sunLight);
    sunLight.intensity = t.sunIntensity;
    rimLight.color.setHex(t.rimLight);
    rimLight.intensity = t.rimIntensity;

    horizon.farMat.color.setHex(t.hillFarColor);
    horizon.nearMat.color.setHex(t.hillColor);
    horizon.towerMat.color.setHex(t.hillColor);

    weather.setMode(mapDef.weather);

    // Rebuild lightweight environment reflection texture for accurate car paint mood
    if (envTexture) envTexture.dispose();
    envTexture = buildEnvMapFromTheme(renderer, t);
    scene.environment = envReflectionsEnabled ? envTexture : null;
  }

  function applyGraphicsPreset(preset) {
    activePreset = preset;
    envReflectionsEnabled = preset.envReflections;
    renderer.setPixelRatio(calcPixelRatio(preset));
    renderer.toneMappingExposure = preset.exposure;
    renderer.shadowMap.enabled = preset.shadows;
    sunLight.castShadow = preset.shadows;
    if (preset.shadows && sunLight.shadow.mapSize.x !== preset.shadowMapSize) {
      sunLight.shadow.mapSize.set(preset.shadowMapSize, preset.shadowMapSize);
      if (sunLight.shadow.map) {
        sunLight.shadow.map.dispose();
        sunLight.shadow.map = null;
      }
    }
    scene.environment = envReflectionsEnabled ? envTexture : null;
    fog.near = preset.fogNear;
    fog.far = preset.fogFar;
    postProcess.configure({
      usePostProcess: Boolean(preset.postProcess),
      bloom: preset.bloom || 0,
      volumetric: Boolean(preset.volumetric),
    });
    planarReflections.configure({
      usePlanar: Boolean(preset.planarReflections),
      size: preset.reflectionSize || 256,
      interval: preset.reflectionInterval || 2,
    });
    handleResize();
  }

  function handleResize() {
    const newW = container.clientWidth || window.innerWidth;
    const newH = container.clientHeight || window.innerHeight;
    camera.aspect = newW / newH;
    camera.fov = getResponsiveFov(newW, newH);
    camera.updateProjectionMatrix();
    renderer.setSize(newW, newH);
    postProcess.resize(newW, newH);
  }

  window.addEventListener('resize', handleResize);

  function applyEnvironment(envState, preset, weatherQuality = 'medium') {
    scene.background.setHex(envState.fogColor);
    fog.color.setHex(envState.fogColor);

    // Smooth atmospheric fog density (keeps safe gameplay visibility even in heavy fog!)
    const fogPull = envState.fogDensity;
    fog.near = Math.max(18, preset.fogNear - fogPull * (preset.fogNear - 24));
    fog.far = Math.max(92, preset.fogFar - fogPull * (preset.fogFar - 108));

    sky.uniforms.uZenith.value.setHex(envState.skyZenith);
    sky.uniforms.uMid.value.setHex(envState.skyMid);
    sky.uniforms.uHorizon.value.setHex(envState.skyHorizon);
    sky.uniforms.uSunCore.value.setHex(envState.sunCore);
    sky.uniforms.uSunHalo.value.setHex(envState.sunHalo);
    sky.uniforms.uSunDir.value.set(envState.sunDir.x, envState.sunDir.y, envState.sunDir.z).normalize();
    sky.uniforms.uCloudCoverage.value = envState.cloudCoverage;
    sky.uniforms.uCloudDarkness.value = envState.cloudDarkness;
    sky.uniforms.uStarVisibility.value = envState.stars;

    hemiLight.color.setHex(envState.hemiSky);
    hemiLight.groundColor.setHex(envState.hemiGround);
    hemiLight.intensity = envState.isNight ? 1.18 : 1.24;

    sunLight.color.setHex(envState.sunLight);
    sunLight.intensity = envState.sunIntensity;
    sunLight.position.set(envState.sunDir.x, envState.sunDir.y, envState.sunDir.z);
    lastSunDir = envState.sunDir;

    rimLight.color.setHex(envState.rimLight);
    rimLight.intensity = envState.rimIntensity;

    horizon.farMat.color.setHex(envState.hillFarColor);
    horizon.nearMat.color.setHex(envState.hillColor);
    horizon.towerMat.color.setHex(envState.hillColor);

    weather.setDynamicState({
      rainIntensity: envState.rainIntensity,
      isSnow: envState.isSnowMap && envState.rainIntensity > 0.05,
      quality: weatherQuality,
    });
    postProcess.applyGrade(envState, preset.exposure || 1.06, Boolean(envState.inTunnel));
  }

  function renderFrame({ wetness = 0, isShowroom = false, elapsed = 0, scrollZ = 0, hideDuringReflect = null } = {}) {
    if (contextLost) return;
    if (planarReflections.isEnabled && activePreset.planarReflections) {
      planarReflections.update(camera, { wetness, isShowroom, elapsed, scrollZ, hideDuringReflect });
    }
    postProcess.render(scene, camera, lastSunDir);
  }

  function getRenderStats() {
    const info = renderer.info || {};
    return {
      drawCalls: info.render?.calls || 0,
      triangles: info.render?.triangles || 0,
      textures: info.memory?.textures || 0,
      geometries: info.memory?.geometries || 0,
      rtMemoryKB: postProcess.getMemoryEstimateKB() + planarReflections.getMemoryEstimateKB(),
      postProcessActive: postProcess.isEnabled,
      planarActive: planarReflections.isEnabled,
    };
  }

  function setDiagnosticOverrides(overrides = {}) {
    if (overrides.postProcess === false) {
      postProcess.configure({ usePostProcess: false, bloom: 0, volumetric: false, grading: false });
    } else if (overrides.postProcess === true) {
      postProcess.configure({
        usePostProcess: Boolean(activePreset.postProcess),
        bloom: overrides.bloom ?? (activePreset.bloom || 0),
        volumetric: overrides.volumetric ?? Boolean(activePreset.volumetric),
        grading: overrides.grading ?? true,
      });
    }
    if (typeof overrides.planarReflections === 'boolean') {
      planarReflections.configure({
        usePlanar: overrides.planarReflections,
        size: activePreset.reflectionSize || 256,
        interval: activePreset.reflectionInterval || 2,
      });
    }
  }

  return {
    renderer,
    scene,
    camera,
    sunLight,
    horizonGroup: horizon.group,
    weather,
    postProcess,
    planarReflections,
    applyMapTheme,
    applyEnvironment,
    applyGraphicsPreset,
    setDiagnosticOverrides,
    handleResize,
    renderFrame,
    getRenderStats,
    updateSky(elapsed, weatherCenterX = 0, weatherCenterZ = 0, weatherSpeed = 0, dt = 0.016) {
      sky.uniforms.uTime.value = elapsed;
      weather.update(dt, elapsed, weatherCenterX, weatherCenterZ, weatherSpeed);
    },
    dispose() {
      window.removeEventListener('resize', handleResize);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);
      postProcess.dispose();
      planarReflections.dispose();
      weather.dispose();
      if (envTexture) envTexture.dispose();
      renderer.dispose();
    },
  };
}
