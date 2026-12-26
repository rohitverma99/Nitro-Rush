// ============================================================================
// scene.js — WebGL Renderer, Dynamic 8-Map Sky Dome, Reflections,
//            Weather (Rain / Snow), Golden-Hour / Night / Day Lighting
// ============================================================================

import * as THREE from 'three';
import { CONFIG } from './config.js';
import { MAP_CATALOG } from './catalog.js';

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
        float halo = pow(sunDot, 10.0) * 0.38 + pow(sunDot, 90.0) * 0.46;
        float disc = smoothstep(0.9970, 0.9986, sunDot);
        col += uSunHalo * halo;
        col = mix(col, uSunCore, disc);

        if (dir.y > 0.025) {
          vec2 uv = dir.xz / (dir.y + 0.22);
          vec2 drift = vec2(uTime * 0.008, uTime * 0.015);
          float c1 = fbm(uv * 1.15 + drift);
          float c2 = fbm(uv * 2.3 - drift * 0.6);
          float cloudMask = smoothstep(0.47, 0.78, c1 * 0.72 + c2 * 0.28);
          float fade = smoothstep(0.025, 0.16, dir.y) * smoothstep(0.92, 0.45, h);
          vec3 cloudCol = mix(uMid * 0.85, uSunCore, clamp(c2 * 0.6 + pow(sunDot, 2.0) * 0.5, 0.0, 1.0));
          col = mix(col, cloudCol, cloudMask * fade * 0.5);
        }

        if (dir.y > 0.32) {
          float nightFactor = clamp(1.0 - dot(uZenith, vec3(0.3, 0.5, 0.2)) * 2.8, 0.0, 1.0);
          if (nightFactor > 0.1) {
            vec2 starUV = floor(dir.xz / dir.y * 140.0);
            float star = smoothstep(0.9965, 1.0, hash(starUV));
            col += vec3(0.92, 0.95, 1.0) * star * nightFactor * smoothstep(0.32, 0.7, dir.y) * 0.7;
          }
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
 * Lightweight 3D weather particle system (rain streaks or gentle snow flurries).
 */
function createWeatherSystem(scene) {
  const count = 420;
  const positions = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    positions[i * 3] = (Math.random() - 0.5) * 48;
    positions[i * 3 + 1] = Math.random() * 22;
    positions[i * 3 + 2] = (Math.random() - 0.5) * 65;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));

  const mat = new THREE.PointsMaterial({
    color: 0xd8ecff,
    size: 0.24,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
  });

  const points = new THREE.Points(geo, mat);
  points.visible = false;
  scene.add(points);

  let mode = 'clear';

  return {
    setMode(newMode) {
      mode = newMode || 'clear';
      points.visible = mode === 'rain' || mode === 'snow';
      if (mode === 'rain') {
        mat.color.setHex(0xc4dcff);
        mat.size = 0.20;
        mat.opacity = 0.55;
      } else if (mode === 'snow') {
        mat.color.setHex(0xffffff);
        mat.size = 0.36;
        mat.opacity = 0.85;
      }
    },
    update(dt, elapsed, centerX = 0, centerZ = 0, speed = 0) {
      if (!points.visible) return;
      const arr = geo.attributes.position.array;
      const fallSpeed = mode === 'rain' ? 28 : 4.2;
      const driftZ = speed * 0.5;
      for (let i = 0; i < count; i++) {
        const ix = i * 3;
        arr[ix + 1] -= fallSpeed * dt;
        arr[ix + 2] += driftZ * dt;
        if (mode === 'snow') {
          arr[ix] += Math.sin(elapsed * 1.4 + i) * 1.1 * dt;
        }
        if (arr[ix + 1] < 0) {
          arr[ix + 1] = 22;
          arr[ix] = centerX + (Math.random() - 0.5) * 48;
          arr[ix + 2] = centerZ + (Math.random() - 0.5) * 65;
        } else if (arr[ix + 2] > centerZ + 28) {
          arr[ix + 2] -= 65;
        }
      }
      geo.attributes.position.needsUpdate = true;
    },
    dispose() {
      geo.dispose();
      mat.dispose();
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
    antialias: initialPreset.id !== 'low',
    powerPreference: 'high-performance',
    stencil: false,
  });
  renderer.setSize(width, height);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, initialPreset.pixelRatioCap));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = initialPreset.exposure;
  renderer.shadowMap.enabled = initialPreset.shadows;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  container.appendChild(renderer.domElement);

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
    envReflectionsEnabled = preset.envReflections;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, preset.pixelRatioCap));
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
    handleResize();
  }

  function handleResize() {
    const newW = container.clientWidth || window.innerWidth;
    const newH = container.clientHeight || window.innerHeight;
    camera.aspect = newW / newH;
    camera.fov = getResponsiveFov(newW, newH);
    camera.updateProjectionMatrix();
    renderer.setSize(newW, newH);
  }

  window.addEventListener('resize', handleResize);

  return {
    renderer,
    scene,
    camera,
    sunLight,
    horizonGroup: horizon.group,
    weather,
    applyMapTheme,
    applyGraphicsPreset,
    handleResize,
    updateSky(elapsed, weatherCenterX = 0, weatherCenterZ = 0, weatherSpeed = 0, dt = 0.016) {
      sky.uniforms.uTime.value = elapsed;
      weather.update(dt, elapsed, weatherCenterX, weatherCenterZ, weatherSpeed);
    },
    dispose() {
      window.removeEventListener('resize', handleResize);
      weather.dispose();
      if (envTexture) envTexture.dispose();
      renderer.dispose();
    },
  };
}
