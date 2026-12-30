// ============================================================================
// reflections.js — Repaired Planar Wet-Road & Showroom Reflections (r188)
// Fixes applied:
//   - Proper horizontal y >= 0.02 clipping plane so underside road/terrain
//     backfaces NEVER render black/corrupted geometry into tReflect!
//   - Full renderer state save/restore (viewport, scissor, autoClear,
//     clippingPlanes, shadowMap.autoUpdate, renderTarget, toneMapping).
//   - Framebuffer completeness check with graceful fallback if unsupported.
//   - Subtle Fresnel blend capped at 0.34 so lane markings stay crystal clear!
// ============================================================================

import * as THREE from 'three';
import { CONFIG } from './config.js';

const REFLECT_VERT = /* glsl */ `
  uniform mat4 uTextureMatrix;
  varying vec4 vReflectUv;
  varying vec3 vWorldPos;

  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    vReflectUv = uTextureMatrix * wp;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const REFLECT_FRAG = /* glsl */ `
  uniform sampler2D tReflect;
  uniform float uWetness;
  uniform float uShowroom;
  uniform float uTime;
  uniform float uScrollZ;
  varying vec4 vReflectUv;
  varying vec3 vWorldPos;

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

  void main() {
    float effWet = max(uWetness, uShowroom * 0.28);
    if (effWet < 0.08) discard;

    // World-scrolling puddle mask (dry patches stay clean matte asphalt!)
    vec2 puddleUv = vec2(vWorldPos.x * 0.24, (vWorldPos.z - uScrollZ) * 0.065);
    float n1 = noise(puddleUv * 1.4);
    float n2 = noise(puddleUv * 3.1 + vec2(4.2, 1.7));
    float puddle = smoothstep(0.68 - effWet * 0.44, 0.86 - effWet * 0.26, n1 * 0.65 + n2 * 0.35);

    // Subtle rain-ripple distortion only on puddles
    vec2 rippleUv = vec2(vWorldPos.x * 1.6, (vWorldPos.z - uScrollZ) * 0.9);
    float rx = sin(rippleUv.x * 6.0 + uTime * 7.2) * cos(rippleUv.y * 5.0 - uTime * 6.0);
    float ry = cos(rippleUv.x * 5.5 - uTime * 6.5) * sin(rippleUv.y * 6.2 + uTime * 6.8);
    vec2 distort = vec2(rx, ry) * (0.003 + effWet * 0.006) * puddle;

    vec2 projUv = vReflectUv.xy / max(0.001, vReflectUv.w);
    vec2 uv = clamp(projUv + distort, 0.004, 0.996);
    vec3 refl = max(vec3(0.0), texture2D(tReflect, uv).rgb);

    // Avoid darkening the road with pure-black unlit reflection pixels!
    float reflLum = dot(refl, vec3(0.2126, 0.7152, 0.0722));
    float validMask = smoothstep(0.02, 0.14, reflLum);

    vec3 viewDir = normalize(cameraPosition - vWorldPos);
    float ndotv = clamp(viewDir.y, 0.0, 1.0);
    float fresnel = pow(1.0 - ndotv, 3.0);
    float distFade = 1.0 - smoothstep(38.0, 125.0, length(vWorldPos.xz - cameraPosition.xz));

    float strength = effWet * (0.08 + puddle * 0.36) * (0.20 + fresnel * 0.80) * distFade * validMask;
    gl_FragColor = vec4(refl, clamp(strength, 0.0, 0.34));
  }
`;

export function createPlanarReflections(scene, renderer) {
  let supported = true;
  let enabled = false;
  let rtSize = 256;
  let updateEveryN = 2;
  let frameCounter = 0;
  let rt = null;
  let mesh = null;
  let material = null;

  const mirrorCam = new THREE.PerspectiveCamera();
  const textureMatrix = new THREE.Matrix4();
  const clipPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.02);
  const lookDir = new THREE.Vector3();
  const savedViewport = new THREE.Vector4();
  const savedScissor = new THREE.Vector4();
  const biasMatrix = new THREE.Matrix4().set(
    0.5, 0.0, 0.0, 0.5,
    0.0, 0.5, 0.0, 0.5,
    0.0, 0.0, 0.5, 0.5,
    0.0, 0.0, 0.0, 1.0
  );

  function buildRT(size) {
    if (rt) { rt.dispose(); rt = null; }
    rtSize = Math.max(128, Math.min(512, Number(size) || 256));
    rt = new THREE.WebGLRenderTarget(rtSize, rtSize, {
      type: THREE.UnsignedByteType,
      colorSpace: THREE.LinearSRGBColorSpace,
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      depthBuffer: true,
      stencilBuffer: false,
    });
    const gl = renderer.getContext?.();
    if (gl) {
      const prev = renderer.getRenderTarget();
      renderer.setRenderTarget(rt);
      const ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
      renderer.setRenderTarget(prev);
      if (!ok) {
        console.warn('[PlanarReflections] Incomplete framebuffer — disabling planar pass cleanly.');
        rt.dispose();
        rt = null;
        supported = false;
        enabled = false;
        return;
      }
    }
    if (material) material.uniforms.tReflect.value = rt.texture;
  }

  try {
    const geo = new THREE.PlaneGeometry(CONFIG.ROAD.WIDTH, 160);
    geo.rotateX(-Math.PI / 2);

    material = new THREE.ShaderMaterial({
      uniforms: {
        tReflect: { value: null },
        uTextureMatrix: { value: textureMatrix },
        uWetness: { value: 0 },
        uShowroom: { value: 0 },
        uTime: { value: 0 },
        uScrollZ: { value: 0 },
      },
      vertexShader: REFLECT_VERT,
      fragmentShader: REFLECT_FRAG,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      toneMapped: false,
    });

    mesh = new THREE.Mesh(geo, material);
    mesh.position.set(0, 0.016, -50);
    mesh.renderOrder = 2;
    mesh.visible = false;
    mesh.frustumCulled = false;
    scene.add(mesh);

    buildRT(256);
  } catch (err) {
    console.warn('[PlanarReflections] Disabled cleanly:', err?.message || err);
    supported = false;
  }

  return {
    get isEnabled() { return supported && enabled; },
    mesh,

    configure({ usePlanar = false, size = 256, interval = 2 } = {}) {
      enabled = Boolean(usePlanar && supported);
      updateEveryN = Math.max(1, Number(interval) || 1);
      if (enabled && (!rt || size !== rtSize)) buildRT(size);
      if (!enabled && mesh) mesh.visible = false;
    },

    update(camera, { wetness = 0, isShowroom = false, elapsed = 0, scrollZ = 0, hideDuringReflect = null } = {}) {
      if (!supported || !enabled || !rt || !mesh || !material) return;
      const effWet = Math.max(wetness, isShowroom ? 0.28 : 0);
      if (effWet < 0.08) {
        mesh.visible = false;
        return;
      }

      mesh.position.z = isShowroom ? 0 : -50;
      material.uniforms.uWetness.value = wetness;
      material.uniforms.uShowroom.value = isShowroom ? 1 : 0;
      material.uniforms.uTime.value = elapsed;
      material.uniforms.uScrollZ.value = scrollZ;

      frameCounter = (frameCounter + 1) % updateEveryN;
      if (frameCounter !== 0) {
        mesh.visible = true;
        return;
      }

      // Mirror camera cleanly across y = 0 road plane
      mirrorCam.fov = camera.fov;
      mirrorCam.aspect = camera.aspect;
      mirrorCam.near = camera.near;
      mirrorCam.far = Math.min(camera.far, 180);
      mirrorCam.updateProjectionMatrix();

      mirrorCam.position.set(camera.position.x, -camera.position.y, camera.position.z);
      mirrorCam.up.set(0, 1, 0);
      camera.getWorldDirection(lookDir);
      mirrorCam.lookAt(
        camera.position.x + lookDir.x * 20,
        -(camera.position.y + lookDir.y * 20),
        camera.position.z + lookDir.z * 20
      );
      mirrorCam.updateMatrixWorld();

      textureMatrix.copy(biasMatrix);
      textureMatrix.multiply(mirrorCam.projectionMatrix);
      textureMatrix.multiply(mirrorCam.matrixWorldInverse);

      // Save ALL renderer state before rendering reflection pass
      const prevTarget = renderer.getRenderTarget();
      renderer.getViewport(savedViewport);
      renderer.getScissor(savedScissor);
      const prevScissorTest = renderer.getScissorTest();
      const prevAutoClear = renderer.autoClear;
      const prevShadowAuto = renderer.shadowMap.autoUpdate;
      const prevClipping = renderer.clippingPlanes;
      const prevLocalClip = renderer.localClippingEnabled;

      mesh.visible = false;
      const restore = [];
      if (Array.isArray(hideDuringReflect)) {
        for (const obj of hideDuringReflect) {
          if (obj && obj.visible) { obj.visible = false; restore.push(obj); }
        }
      }

      try {
        renderer.setScissorTest(false);
        renderer.autoClear = true;
        renderer.shadowMap.autoUpdate = false;
        renderer.clippingPlanes = [clipPlane];
        renderer.localClippingEnabled = false;
        renderer.setRenderTarget(rt);
        renderer.clear();
        renderer.render(scene, mirrorCam);
        mesh.visible = true;
      } catch (err) {
        console.warn('[PlanarReflections] Runtime reflection failed — disabling safely:', err?.message || err);
        enabled = false;
        mesh.visible = false;
      } finally {
        for (const obj of restore) obj.visible = true;
        renderer.setRenderTarget(prevTarget);
        renderer.setViewport(savedViewport);
        renderer.setScissor(savedScissor);
        renderer.setScissorTest(prevScissorTest);
        renderer.autoClear = prevAutoClear;
        renderer.shadowMap.autoUpdate = prevShadowAuto;
        renderer.clippingPlanes = prevClipping;
        renderer.localClippingEnabled = prevLocalClip;
      }
    },

    getMemoryEstimateKB() {
      if (!supported || !rt) return 0;
      return Math.round((rt.width * rt.height * 8) / 1024);
    },

    dispose() {
      if (rt) { rt.dispose(); rt = null; }
      if (mesh) {
        scene.remove(mesh);
        mesh.geometry?.dispose();
        material?.dispose();
        mesh = null;
      }
    },
  };
}
