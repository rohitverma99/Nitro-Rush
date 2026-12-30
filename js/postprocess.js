// ============================================================================
// postprocess.js — Safe Mobile Post-Processing Pipeline (Three.js r188)
// Repaired for Android WebView / SwiftShader / Intel iGPU stability:
//   - Verifies framebuffer completeness (auto fallback if HalfFloat unsupported)
//   - Saves & restores viewport, scissor, scissorTest, autoClear, and target
//   - Applies gentle ACES-first contrast (NEVER crushes dark roads to black!)
//   - Subtle selective emissive bloom & bounded volumetric sun rays
//   - Single ACES Filmic tone mapping + sRGB conversion (zero double gamma!)
// ============================================================================

import * as THREE from 'three';
import { getColorGradeProfile } from './color_grading.js';
export { getColorGradeProfile };

const FULLSCREEN_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

// 1. Bright-pass extraction targeting emissive highlights only
const BRIGHT_EXTRACT_FRAG = /* glsl */ `
  uniform sampler2D tDiffuse;
  uniform float uThreshold;
  uniform float uSoftKnee;
  varying vec2 vUv;

  void main() {
    vec3 col = max(vec3(0.0), texture2D(tDiffuse, vUv).rgb);
    float lum = dot(col, vec3(0.2126, 0.7152, 0.0722));
    float soft = clamp((lum - uThreshold + uSoftKnee) / max(0.0001, 2.0 * uSoftKnee), 0.0, 1.0);
    float contrib = max(lum - uThreshold, soft * soft * uSoftKnee) / max(lum, 0.0001);
    gl_FragColor = vec4(col * clamp(contrib, 0.0, 1.0), 1.0);
  }
`;

// 2. Separable 5-tap Gaussian blur (mobile-friendly)
const BLUR_FRAG = /* glsl */ `
  uniform sampler2D tDiffuse;
  uniform vec2 uDirection;
  varying vec2 vUv;

  void main() {
    vec3 sum = texture2D(tDiffuse, vUv).rgb * 0.227027;
    vec2 o1 = uDirection * 1.384615;
    vec2 o2 = uDirection * 3.230769;
    sum += texture2D(tDiffuse, clamp(vUv + o1, 0.001, 0.999)).rgb * 0.316216;
    sum += texture2D(tDiffuse, clamp(vUv - o1, 0.001, 0.999)).rgb * 0.316216;
    sum += texture2D(tDiffuse, clamp(vUv + o2, 0.001, 0.999)).rgb * 0.070270;
    sum += texture2D(tDiffuse, clamp(vUv - o2, 0.001, 0.999)).rgb * 0.070270;
    gl_FragColor = vec4(max(vec3(0.0), sum), 1.0);
  }
`;

// 3. Final composite: Linear Scene + Selective Bloom + Sun Rays + ACES + Gentle Grade + sRGB
const COMPOSITE_FRAG = /* glsl */ `
  uniform sampler2D tDiffuse;
  uniform sampler2D tBloom;
  uniform float uBloomStrength;
  uniform float uExposure;
  uniform float uContrast;
  uniform float uSaturation;
  uniform vec3 uTint;
  uniform vec3 uShadowTint;
  uniform float uVignette;

  uniform float uVolumetricStrength;
  uniform vec2 uSunScreenPos;
  uniform vec3 uSunColor;
  uniform float uSunVisible;

  varying vec2 vUv;

  vec3 acesFilm(vec3 x) {
    const float a = 2.51;
    const float b = 0.03;
    const float c = 2.43;
    const float d = 0.59;
    const float e = 0.14;
    return clamp((x * (a * x + b)) / (x * (c * x + d) + e), 0.0, 1.0);
  }

  vec3 linearToSrgb(vec3 c) {
    vec3 lo = c * 12.92;
    vec3 hi = 1.055 * pow(max(c, vec3(0.0)), vec3(1.0 / 2.4)) - 0.055;
    return mix(lo, hi, step(vec3(0.0031308), c));
  }

  void main() {
    vec3 sceneCol = max(vec3(0.0), texture2D(tDiffuse, vUv).rgb);
    vec3 bloomCol = max(vec3(0.0), texture2D(tBloom, vUv).rgb);
    vec3 col = sceneCol + bloomCol * uBloomStrength;

    // Gentle screen-space volumetric sun rays (only when sun is ahead in view)
    if (uVolumetricStrength > 0.005 && uSunVisible > 0.01) {
      vec2 delta = (vUv - uSunScreenPos) * (0.28 / 6.0);
      vec2 suv = vUv;
      float illum = 0.0;
      float decay = 1.0;
      for (int i = 0; i < 6; i++) {
        suv -= delta;
        vec3 s = texture2D(tDiffuse, clamp(suv, 0.002, 0.998)).rgb;
        float sl = dot(s, vec3(0.2126, 0.7152, 0.0722));
        illum += smoothstep(0.75, 1.25, sl) * decay;
        decay *= 0.80;
      }
      float distMask = 1.0 - smoothstep(0.0, 0.85, distance(vUv, uSunScreenPos));
      col += uSunColor * (illum / 6.0) * distMask * uSunVisible * uVolumetricStrength;
    }

    // Apply exposure & balanced linear tint BEFORE ACES
    col *= clamp(uExposure, 0.5, 2.0);
    col *= clamp(uTint, vec3(0.80), vec3(1.20));

    // Lift deep linear shadows very subtly before tone mapping (keeps dark asphalt readable!)
    float preLuma = dot(col, vec3(0.2126, 0.7152, 0.0722));
    float shadowMask = 1.0 - smoothstep(0.0, 0.35, preLuma);
    col += uShadowTint * shadowMask * 0.032;

    // Single ACES Filmic Tone Mapping into [0, 1]
    col = acesFilm(col);

    // Gentle post-ACES saturation & contrast (safe midpoint curve — NEVER crushes darks to 0!)
    float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));
    col = mix(vec3(luma), col, clamp(uSaturation, 0.70, 1.25));
    float contrastAmt = clamp(uContrast - 1.0, -0.20, 0.25);
    col = mix(col, col * col * (3.0 - 2.0 * col), contrastAmt);

    // Subtle cinematic vignette (soft corners only)
    vec2 vigUv = vUv * (1.0 - vUv.yx);
    float vig = pow(max(0.0, vigUv.x * vigUv.y * 15.0), 0.14);
    col *= mix(1.0, vig, clamp(uVignette, 0.0, 0.25));

    // Final single linear -> sRGB conversion
    gl_FragColor = vec4(linearToSrgb(clamp(col, 0.0, 1.0)), 1.0);
  }
`;

export function createPostProcessor(renderer, initialWidth, initialHeight) {
  let supported = true;
  let enabled = false;
  let bloomLevel = 0; // 0 = off, 1 = low, 2 = high
  let volumetricEnabled = false;
  let gradingEnabled = true;

  const initPr = renderer.getPixelRatio ? renderer.getPixelRatio() : 1;
  let width = Math.max(2, Math.floor((initialWidth || 640) * initPr));
  let height = Math.max(2, Math.floor((initialHeight || 360) * initPr));

  const fsScene = new THREE.Scene();
  const fsCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const quadGeo = new THREE.PlaneGeometry(2, 2);
  let quadMesh = null;

  let sceneRT = null;
  let bloomRT1 = null;
  let bloomRT2 = null;
  let brightMat = null;
  let blurMat = null;
  let compositeMat = null;
  const sunVec = new THREE.Vector3();
  const savedViewport = new THREE.Vector4();
  const savedScissor = new THREE.Vector4();

  function pickRtType() {
    // Prefer HalfFloatType ONLY when WebGL2 explicitly advertises renderable half-float targets
    // (on SwiftShader/older Android GPUs without it, UnsignedByteType avoids incomplete black FBOs!)
    const isWebGL2 = Boolean(renderer.capabilities?.isWebGL2);
    const gl = renderer.getContext?.();
    if (isWebGL2 && gl) {
      const hasHalf = Boolean(gl.getExtension('EXT_color_buffer_half_float') || gl.getExtension('EXT_color_buffer_float'));
      if (hasHalf) return THREE.HalfFloatType;
    }
    return THREE.UnsignedByteType;
  }

  function isTargetComplete(rt) {
    try {
      const gl = renderer.getContext?.();
      if (!gl || !rt) return false;
      const prev = renderer.getRenderTarget();
      renderer.setRenderTarget(rt);
      const status = gl.checkFramebufferStatus(gl.FRAMEBUFFER);
      renderer.setRenderTarget(prev);
      return status === gl.FRAMEBUFFER_COMPLETE;
    } catch {
      return false;
    }
  }

  function disposeTargets() {
    if (sceneRT) { sceneRT.dispose(); sceneRT = null; }
    if (bloomRT1) { bloomRT1.dispose(); bloomRT1 = null; }
    if (bloomRT2) { bloomRT2.dispose(); bloomRT2 = null; }
  }

  function buildTargets(forceType = null) {
    disposeTargets();
    const rtType = forceType || pickRtType();
    const bloomScale = bloomLevel >= 2 ? 0.5 : 0.33;
    const bw = Math.max(64, Math.floor(width * bloomScale));
    const bh = Math.max(64, Math.floor(height * bloomScale));

    const opts = {
      type: rtType,
      colorSpace: THREE.LinearSRGBColorSpace,
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      depthBuffer: true,
      stencilBuffer: false,
    };
    const bOpts = {
      type: rtType,
      colorSpace: THREE.LinearSRGBColorSpace,
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      depthBuffer: false,
      stencilBuffer: false,
    };
    sceneRT = new THREE.WebGLRenderTarget(width, height, opts);
    bloomRT1 = new THREE.WebGLRenderTarget(bw, bh, bOpts);
    bloomRT2 = new THREE.WebGLRenderTarget(bw, bh, bOpts);

    // Verify FBO completeness on GPU — automatically fall back from HalfFloat -> UnsignedByte -> disabled
    if (rtType !== THREE.UnsignedByteType && (!isTargetComplete(sceneRT) || !isTargetComplete(bloomRT1))) {
      console.warn('[PostProcess] HalfFloat FBO incomplete on this GPU — falling back to UnsignedByteType.');
      buildTargets(THREE.UnsignedByteType);
      return;
    }
    if (!isTargetComplete(sceneRT) || !isTargetComplete(bloomRT1)) {
      console.warn('[PostProcess] RenderTarget incomplete — disabling post-processing safely.');
      disposeTargets();
      supported = false;
      enabled = false;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
    }
  }

  try {
    brightMat = new THREE.ShaderMaterial({
      uniforms: {
        tDiffuse: { value: null },
        uThreshold: { value: 0.85 },
        uSoftKnee: { value: 0.22 },
      },
      vertexShader: FULLSCREEN_VERT,
      fragmentShader: BRIGHT_EXTRACT_FRAG,
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
    });

    blurMat = new THREE.ShaderMaterial({
      uniforms: {
        tDiffuse: { value: null },
        uDirection: { value: new THREE.Vector2(1 / 256, 0) },
      },
      vertexShader: FULLSCREEN_VERT,
      fragmentShader: BLUR_FRAG,
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
    });

    compositeMat = new THREE.ShaderMaterial({
      uniforms: {
        tDiffuse: { value: null },
        tBloom: { value: null },
        uBloomStrength: { value: 0.22 },
        uExposure: { value: 1.06 },
        uContrast: { value: 1.03 },
        uSaturation: { value: 1.04 },
        uTint: { value: new THREE.Vector3(1, 1, 1) },
        uShadowTint: { value: new THREE.Vector3(0.04, 0.06, 0.12) },
        uVignette: { value: 0.12 },
        uVolumetricStrength: { value: 0.0 },
        uSunScreenPos: { value: new THREE.Vector2(0.5, 0.65) },
        uSunColor: { value: new THREE.Color(0xffb866) },
        uSunVisible: { value: 0.0 },
      },
      vertexShader: FULLSCREEN_VERT,
      fragmentShader: COMPOSITE_FRAG,
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
    });

    quadMesh = new THREE.Mesh(quadGeo, compositeMat);
    quadMesh.frustumCulled = false;
    fsScene.add(quadMesh);

    buildTargets();
  } catch (err) {
    console.warn('[PostProcess] Disabled cleanly (GPU fallback):', err?.message || err);
    supported = false;
  }

  return {
    get isEnabled() { return supported && enabled; },
    get isSupported() { return supported; },

    configure({ usePostProcess = false, bloom = 0, volumetric = false, grading = true } = {}) {
      gradingEnabled = grading !== false;
      const nextBloom = Math.max(0, Math.min(2, Number(bloom) || 0));
      volumetricEnabled = Boolean(volumetric && supported);
      const wantPP = Boolean(usePostProcess && supported && (nextBloom > 0 || volumetric || gradingEnabled));
      enabled = wantPP;
      if (nextBloom !== bloomLevel) {
        bloomLevel = nextBloom;
        if (supported && enabled) buildTargets();
      } else if (enabled && !sceneRT && supported) {
        buildTargets();
      }
      // Single tone mapping owner: offscreen linear pipeline disables renderer toneMapping cleanly
      renderer.toneMapping = enabled ? THREE.NoToneMapping : THREE.ACESFilmicToneMapping;
    },

    resize(newW, newH) {
      const pr = renderer.getPixelRatio ? renderer.getPixelRatio() : 1;
      const rw = Math.max(2, Math.floor((newW || 640) * pr));
      const rh = Math.max(2, Math.floor((newH || 360) * pr));
      if (rw === width && rh === height) return;
      width = rw;
      height = rh;
      if (supported && enabled) buildTargets();
    },

    applyGrade(envState, baseExposure = 1.06, inTunnel = false) {
      if (!compositeMat || !brightMat) return;
      if (!gradingEnabled) {
        compositeMat.uniforms.uExposure.value = baseExposure;
        compositeMat.uniforms.uContrast.value = 1.0;
        compositeMat.uniforms.uSaturation.value = 1.0;
        compositeMat.uniforms.uTint.value.set(1, 1, 1);
        compositeMat.uniforms.uShadowTint.value.set(0, 0, 0);
        compositeMat.uniforms.uVignette.value = 0;
        brightMat.uniforms.uThreshold.value = 0.88;
        compositeMat.uniforms.uBloomStrength.value = bloomLevel >= 2 ? 0.24 : bloomLevel === 1 ? 0.16 : 0;
        compositeMat.uniforms.uVolumetricStrength.value = 0;
        return;
      }

      const g = getColorGradeProfile(envState, inTunnel);
      compositeMat.uniforms.uExposure.value = g.exposure * (baseExposure / 1.06);
      compositeMat.uniforms.uContrast.value = g.contrast;
      compositeMat.uniforms.uSaturation.value = g.saturation;
      compositeMat.uniforms.uTint.value.set(g.tint[0], g.tint[1], g.tint[2]);
      compositeMat.uniforms.uShadowTint.value.set(g.shadowTint[0], g.shadowTint[1], g.shadowTint[2]);
      compositeMat.uniforms.uVignette.value = g.vignette;

      brightMat.uniforms.uThreshold.value = g.bloomThreshold;
      const bloomBase = bloomLevel >= 2 ? 0.26 : bloomLevel === 1 ? 0.16 : 0.0;
      compositeMat.uniforms.uBloomStrength.value = bloomBase * g.bloomBoost;

      const volBase = volumetricEnabled ? 0.16 : 0.0;
      const isGolden = envState?.phaseLabel === 'SUNRISE' || envState?.phaseLabel === 'GOLDEN HOUR' || envState?.phaseLabel === 'SUNSET';
      compositeMat.uniforms.uVolumetricStrength.value = isGolden ? volBase : volBase * 0.35;
      if (envState?.sunHalo != null) {
        compositeMat.uniforms.uSunColor.value.setHex(envState.sunHalo);
      }
    },

    render(scene, camera, sunDirObj = null) {
      if (!supported || !enabled || !sceneRT || !bloomRT1 || !bloomRT2 || !quadMesh) {
        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        renderer.setRenderTarget(null);
        renderer.render(scene, camera);
        return;
      }

      // Save renderer viewport/scissor/clear state cleanly
      renderer.getViewport(savedViewport);
      renderer.getScissor(savedScissor);
      const prevScissorTest = renderer.getScissorTest();
      const prevAutoClear = renderer.autoClear;
      const prevToneMapping = renderer.toneMapping;

      try {
        renderer.setScissorTest(false);
        renderer.autoClear = true;
        renderer.toneMapping = THREE.NoToneMapping;

        // Compute screen-space sun position for lightweight volumetric sun rays
        if (volumetricEnabled && sunDirObj) {
          sunVec.set(sunDirObj.x, sunDirObj.y, sunDirObj.z).normalize().multiplyScalar(200).add(camera.position);
          sunVec.project(camera);
          const inFront = sunVec.z >= -1 && sunVec.z <= 1;
          compositeMat.uniforms.uSunScreenPos.value.set(sunVec.x * 0.5 + 0.5, sunVec.y * 0.5 + 0.5);
          compositeMat.uniforms.uSunVisible.value = inFront ? Math.max(0, 1 - Math.abs(sunVec.x) * 0.5) : 0;
        } else {
          compositeMat.uniforms.uSunVisible.value = 0;
        }

        // Pass 1: Render 3D scene linearly into offscreen RT
        renderer.setRenderTarget(sceneRT);
        renderer.clear();
        renderer.render(scene, camera);

        // Pass 2: Selective Emissive Bloom
        if (bloomLevel > 0) {
          quadMesh.material = brightMat;
          brightMat.uniforms.tDiffuse.value = sceneRT.texture;
          renderer.setRenderTarget(bloomRT1);
          renderer.clear();
          renderer.render(fsScene, fsCam);

          const texelX = 1 / bloomRT1.width;
          const texelY = 1 / bloomRT1.height;
          const passes = bloomLevel >= 2 ? 2 : 1;
          quadMesh.material = blurMat;
          for (let i = 0; i < passes; i++) {
            blurMat.uniforms.tDiffuse.value = bloomRT1.texture;
            blurMat.uniforms.uDirection.value.set(texelX * (i + 1), 0);
            renderer.setRenderTarget(bloomRT2);
            renderer.clear();
            renderer.render(fsScene, fsCam);

            blurMat.uniforms.tDiffuse.value = bloomRT2.texture;
            blurMat.uniforms.uDirection.value.set(0, texelY * (i + 1));
            renderer.setRenderTarget(bloomRT1);
            renderer.clear();
            renderer.render(fsScene, fsCam);
          }
        }

        // Pass 3: Composite + Volumetric Sun Rays + ACES + Gentle Color Grade + sRGB to Screen
        quadMesh.material = compositeMat;
        compositeMat.uniforms.tDiffuse.value = sceneRT.texture;
        compositeMat.uniforms.tBloom.value = bloomLevel > 0 ? bloomRT1.texture : sceneRT.texture;
        renderer.setRenderTarget(null);
        renderer.clear();
        renderer.render(fsScene, fsCam);
      } catch (err) {
        console.warn('[PostProcess] Runtime pass failed — falling back to direct render:', err?.message || err);
        enabled = false;
        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        renderer.setRenderTarget(null);
        renderer.render(scene, camera);
      } finally {
        renderer.autoClear = prevAutoClear;
        renderer.setScissorTest(prevScissorTest);
        renderer.setViewport(savedViewport);
        renderer.setScissor(savedScissor);
        if (!enabled) renderer.toneMapping = THREE.ACESFilmicToneMapping;
        else renderer.toneMapping = prevToneMapping;
      }
    },

    getMemoryEstimateKB() {
      if (!supported || !sceneRT || !bloomRT1) return 0;
      const bpp = sceneRT.texture.type === THREE.HalfFloatType ? 8 : 4;
      const sBytes = sceneRT.width * sceneRT.height * (bpp + 4);
      const bBytes = bloomRT1.width * bloomRT1.height * bpp * 2;
      return Math.round((sBytes + bBytes) / 1024);
    },

    dispose() {
      disposeTargets();
      quadGeo.dispose();
      brightMat?.dispose();
      blurMat?.dispose();
      compositeMat?.dispose();
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
    },
  };
}
