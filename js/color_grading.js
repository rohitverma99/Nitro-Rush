// ============================================================================
// color_grading.js — Balanced Cinematic Color Grading Profiles (Zero Three.js Dep)
// Tuned so linear->ACES->sRGB NEVER crushes dark asphalt to black or tints
// buildings harshly red! Shared by postprocess.js & automated Node.js QA tests.
// ============================================================================

export function getColorGradeProfile(envState, inTunnel = false) {
  if (inTunnel) {
    return {
      exposure: 1.24,
      contrast: 1.04,
      saturation: 0.96,
      tint: [1.02, 0.99, 0.96],
      shadowTint: [0.04, 0.06, 0.10],
      vignette: 0.20,
      bloomThreshold: 0.80,
      bloomBoost: 1.15,
    };
  }

  const phase = envState?.phaseLabel || 'DAYTIME';
  const rain = envState?.rainIntensity || 0;
  const fog = envState?.fogDensity || 0;

  let p;
  if (phase === 'DAWN' || phase === 'SUNRISE') {
    p = { exposure: 1.10, contrast: 1.03, saturation: 1.05, tint: [1.03, 0.99, 0.96], shadowTint: [0.05, 0.07, 0.14], vignette: 0.14, bloomThreshold: 0.94, bloomBoost: 0.46 };
  } else if (phase === 'MORNING') {
    p = { exposure: 1.06, contrast: 1.02, saturation: 1.03, tint: [1.00, 1.01, 1.02], shadowTint: [0.02, 0.04, 0.08], vignette: 0.10, bloomThreshold: 0.92, bloomBoost: 0.45 };
  } else if (phase === 'AFTERNOON') {
    p = { exposure: 1.04, contrast: 1.03, saturation: 1.04, tint: [1.01, 1.01, 1.00], shadowTint: [0.02, 0.03, 0.06], vignette: 0.10, bloomThreshold: 0.94, bloomBoost: 0.38 };
  } else if (phase === 'GOLDEN HOUR') {
    p = { exposure: 1.08, contrast: 1.04, saturation: 1.07, tint: [1.04, 1.00, 0.94], shadowTint: [0.06, 0.05, 0.10], vignette: 0.14, bloomThreshold: 0.86, bloomBoost: 0.72 };
  } else if (phase === 'SUNSET') {
    p = { exposure: 1.12, contrast: 1.04, saturation: 1.08, tint: [1.04, 0.98, 0.95], shadowTint: [0.07, 0.05, 0.12], vignette: 0.15, bloomThreshold: 0.82, bloomBoost: 0.88 };
  } else {
    // EVENING / NIGHT / LATE NIGHT — lifted road visibility with crisp cool contrast
    p = { exposure: 1.24, contrast: 1.04, saturation: 1.04, tint: [0.96, 0.99, 1.05], shadowTint: [0.04, 0.07, 0.14], vignette: 0.16, bloomThreshold: 0.85, bloomBoost: 0.82 };
  }

  // Smoothly blend rain cooling & mild desaturation
  if (rain > 0.05) {
    const r = Math.min(1, rain);
    p.tint[0] *= 1 - r * 0.04;
    p.tint[2] *= 1 + r * 0.06;
    p.saturation *= 1 - r * 0.12;
    p.bloomBoost += r * 0.25;
    p.exposure *= 1 + r * 0.05;
  }
  // Smoothly soften contrast during heavy fog
  if (fog > 0.1) {
    const f = Math.min(1, fog);
    p.contrast *= 1 - f * 0.06;
    p.saturation *= 1 - f * 0.10;
  }
  return p;
}
