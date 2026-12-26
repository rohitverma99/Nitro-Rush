// ============================================================================
// config.js — Central Game Configuration, Graphics Presets & Storage Keys
// ============================================================================

export const CONFIG = {
  // Highway dimensions (3 clear driving lanes + paved shoulders)
  ROAD: {
    LANE_WIDTH: 3.6,
    NUM_LANES: 3,
    LANE_CENTERS: [-3.6, 0, 3.6],
    SHOULDER_WIDTH: 1.5,
    WIDTH: 3.6 * 3 + 3.0,            // 13.8m total paved surface
    MAX_PLAYER_X: 4.55,              // Outer safe steering limit inside guardrails
    GUARDRAIL_X: 7.15,               // Metallic guardrail placement
    CURB_X: 6.95,
    SEGMENT_LENGTH: 40,              // Length of each recycled highway chunk
    NUM_SEGMENTS: 9,                 // 360m continuous highway visible
    RECYCLE_Z: 48,                   // Z coordinate behind camera where chunks wrap
    SPAWN_Z_OFFSET: -40 * 8,         // Front edge offset
  },

  // Player car driving physics (units: meters, seconds)
  PLAYER: {
    CAR_WIDTH: 1.98,
    CAR_LENGTH: 4.46,
    WHEEL_RADIUS: 0.35,
    BASE_Z: 0,
    START_SPEED: 26,                 // ~94 km/h cruising start (smooth & exhilarating)
    MIN_SPEED: 14,                   // ~50 km/h minimum rolling speed
    MAX_SPEED: 68,                   // ~245 km/h top speed (increases slightly with skill)
    ACCEL_RATE: 18,                  // m/s² while holding Accelerate
    BRAKE_RATE: 32,                  // m/s² while holding Brake
    COAST_DECEL: 5.2,                // Gentle drag when neither pedal pressed
    CRUISE_FLOOR_GROWTH: 0.012,      // Gradually lifts baseline cruise speed with distance
    STEER_SPEED: 11.2,               // Smooth lateral responsiveness (m/s)
    STEER_ACCEL: 58,                 // How snappy lateral steering engages
    STEER_DAMP: 14,                  // How cleanly steering stops without sliding
    MAX_YAW: 0.14,                   // Visual car turn angle while steering
    MAX_ROLL: 0.055,                 // Subtle chassis body roll in corners
    MAX_WHEEL_STEER: 0.38,           // Front wheel pivot angle
  },

  // Camera framing & dynamic feel
  CAMERA: {
    fovLandscape: 56,
    fovPortrait: 66,
    maxFovBoost: 12,                 // Extra FOV at top speed for dramatic rush
    near: 0.25,
    far: 420,
    followOffset: { x: 0, y: 3.15, z: 7.4 },
    lookAtOffset: { x: 0, y: 1.15, z: -18 },
    followLerp: 8.5,
    menuRadius: 6.4,
    menuHeight: 2.25,
  },

  // Traffic & coins progression
  TRAFFIC: {
    SPAWN_Z: -255,
    DESPAWN_Z: 34,
    BASE_SPAWN_INTERVAL: 1.25,       // Seconds at start
    MIN_SPAWN_INTERVAL: 0.52,        // Seconds at peak intensity
    MAX_ACTIVE_LOW: 7,
    MAX_ACTIVE_MEDIUM: 10,
    MAX_ACTIVE_HIGH: 13,
    MIN_LANE_CLEARANCE: 19,          // Minimum Z gap between cars in same lane
    MIN_WAVE_CLEARANCE: 12.5,        // Gap before checking blocked 3-lane rule
    HITBOX_FORGIVENESS: 0.17,        // Slight forgiving edge margin (meters)
    NEAR_MISS_MARGIN: 1.45,          // Extra width for exhilarating near-miss bonus
    NEAR_MISS_SCORE: 75,
  },

  COINS: {
    SPAWN_Z: -250,
    DESPAWN_Z: 24,
    VALUE: 10,
    SCORE_BONUS: 25,
    RADIUS: 0.55,
    HEIGHT: 0.92,
    COLLECT_DIST_X: 1.48,
    COLLECT_DIST_Z: 2.65,
  },

  // Graphics quality presets (tuned for smooth Android performance)
  GRAPHICS: {
    high: {
      id: 'high',
      label: 'High',
      pixelRatioCap: 2.0,
      shadows: true,
      shadowMapSize: 2048,
      anisotropy: 8,
      envReflections: true,
      lightPools: true,
      headlightBeams: true,
      windStreaks: true,
      decorDensity: 1.0,
      fogNear: 75,
      fogFar: 325,
      maxTraffic: 13,
      exposure: 1.06,
    },
    medium: {
      id: 'medium',
      label: 'Medium',
      pixelRatioCap: 1.5,
      shadows: true,
      shadowMapSize: 1024,
      anisotropy: 4,
      envReflections: true,
      lightPools: true,
      headlightBeams: true,
      windStreaks: true,
      decorDensity: 0.72,
      fogNear: 68,
      fogFar: 295,
      maxTraffic: 10,
      exposure: 1.06,
    },
    low: {
      id: 'low',
      label: 'Low',
      pixelRatioCap: 1.0,
      shadows: false,
      shadowMapSize: 512,
      anisotropy: 1,
      envReflections: false,
      lightPools: false,
      headlightBeams: false,
      windStreaks: false,
      decorDensity: 0.45,
      fogNear: 58,
      fogFar: 255,
      maxTraffic: 7,
      exposure: 1.08,
    },
  },

  // Golden-hour sunset coastal-highway palette
  THEME: {
    skyZenith: 0x162042,             // Crisp twilight indigo zenith
    skyMid: 0x8f3f6c,                // Rich sunset rose-violet mid sky
    skyHorizon: 0xff9347,            // Glowing golden apricot horizon
    sunCore: 0xfff8df,               // Radiant sun disc
    sunHalo: 0xffb24c,               // Warm atmospheric Mie glow
    fogColor: 0xe08057,              // Seamless warm golden-peach horizon haze
    groundColor: 0x2f3126,           // Dusk coastal scrub & grass base
    hillColor: 0x3b2a47,             // Distant twilight mountain ridge
    hillFarColor: 0x5c3653,          // Far atmospheric mountain silhouette
    sunDirection: { x: 18, y: 20, z: -150 },
    lampGlowColor: 0xffbe72,
  },

  // Persistent local storage keys
  STORAGE: {
    BEST_SCORE: 'sunset_hw3d_best_score_v1',
    TOTAL_COINS: 'sunset_hw3d_total_coins_v1',
    SETTINGS: 'sunset_hw3d_settings_v1',
  },
};

export const DEFAULT_SETTINGS = {
  graphics: 'medium',
  masterVolume: 0.85,
  sfxVolume: 0.9,
  musicVolume: 0.42,
  muted: false,
};

/**
 * Picks a smart initial graphics preset based on device memory/screen heuristics.
 */
export function detectRecommendedGraphics() {
  const isMobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
  const mem = navigator.deviceMemory || 4;
  if (isMobile && mem <= 3) return 'low';
  if (isMobile) return 'medium';
  return 'high';
}

export function loadSavedSettings() {
  const defaults = { ...DEFAULT_SETTINGS, graphics: detectRecommendedGraphics() };
  try {
    const raw = localStorage.getItem(CONFIG.STORAGE.SETTINGS);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw);
    return {
      graphics: CONFIG.GRAPHICS[parsed.graphics] ? parsed.graphics : defaults.graphics,
      masterVolume: clamp01(parsed.masterVolume, defaults.masterVolume),
      sfxVolume: clamp01(parsed.sfxVolume, defaults.sfxVolume),
      musicVolume: clamp01(parsed.musicVolume, defaults.musicVolume),
      muted: Boolean(parsed.muted),
    };
  } catch {
    return defaults;
  }
}

export function saveSettings(settings) {
  try {
    localStorage.setItem(CONFIG.STORAGE.SETTINGS, JSON.stringify(settings));
  } catch {
    // Ignore storage quota/privacy mode errors
  }
}

export function loadNumber(key, fallback = 0) {
  try {
    const v = Number(localStorage.getItem(key));
    return Number.isFinite(v) && v >= 0 ? Math.floor(v) : fallback;
  } catch {
    return fallback;
  }
}

export function saveNumber(key, value) {
  try {
    localStorage.setItem(key, String(Math.floor(value)));
  } catch {
    // Ignore storage errors
  }
}

function clamp01(val, fallback) {
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(0, Math.min(1, n));
}
