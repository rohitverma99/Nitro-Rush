// ============================================================================
// environment.js — Deterministic 24-Minute Day/Night Cycle & Dynamic Weather
//
// EXACT CLOCK CONVERSION:
//   - 1 real-life minute (60s)   = 1 in-game hour
//   - 24 real-life minutes (1440s) = 24 in-game hours (1 complete day/night)
//
// Pure & deterministic (no THREE dependency, no Math.random() inside evaluate):
//   Both Single-Player AND Online Multiplayer call evaluateEnvironment(env, sec)
//   so two players with the same { epochMs, startHour, weatherSeed } ALWAYS
//   render the exact same time, sky, lighting, clouds, rain & fog!
// ============================================================================

export const REAL_SECONDS_PER_GAME_HOUR = 60;
export const GAME_DAY_REAL_SECONDS = REAL_SECONDS_PER_GAME_HOUR * 24; // 1440s = 24 min
export const DEFAULT_START_HOUR = 6.0; // 06:00 sunrise start

// Smooth 24-hour atmospheric keyframes (0.0 .. 24.0)
// Carefully tuned so night stays clearly playable & richly lit by lamps/headlights
const DAY_KEYFRAMES = [
  {
    hour: 0.0, label: 'LATE NIGHT',
    zenith: 0x050918, mid: 0x0e1836, horizon: 0x1a264a,
    sunCore: 0xdbe8ff, sunHalo: 0x4b6fb8, fog: 0x141d38,
    hemiSky: 0x3b528c, hemiGround: 0x1a1c26, sunLight: 0x6f96e0, sunInt: 0.62,
    rimLight: 0x38528a, rimInt: 0.45, hillFar: 0x121933, hillNear: 0x0d1226,
    headlights: 1.0, streetlights: 1.0, buildingGlow: 1.0, stars: 1.0,
  },
  {
    hour: 4.5, label: 'DAWN',
    zenith: 0x0c1636, mid: 0x2c2854, horizon: 0x6b4560,
    sunCore: 0xffe0c0, sunHalo: 0xb56268, fog: 0x3f2d47,
    hemiSky: 0x5c5b8c, hemiGround: 0x252028, sunLight: 0xc2807a, sunInt: 0.85,
    rimLight: 0x5c68a3, rimInt: 0.48, hillFar: 0x2b203b, hillNear: 0x1e172c,
    headlights: 0.92, streetlights: 0.95, buildingGlow: 0.85, stars: 0.65,
  },
  {
    hour: 6.0, label: 'SUNRISE',
    zenith: 0x1f366e, mid: 0x8a4d6c, horizon: 0xff914d,
    sunCore: 0xfff3d4, sunHalo: 0xffa64d, fog: 0xd67c56,
    hemiSky: 0xffb388, hemiGround: 0x3b2c2a, sunLight: 0xffb16b, sunInt: 1.65,
    rimLight: 0x6f8bd6, rimInt: 0.56, hillFar: 0x5f3954, hillNear: 0x422a42,
    headlights: 0.30, streetlights: 0.26, buildingGlow: 0.28, stars: 0.12,
  },
  {
    hour: 8.5, label: 'MORNING',
    zenith: 0x2268bf, mid: 0x5ca4e6, horizon: 0xcce6ff,
    sunCore: 0xfffce8, sunHalo: 0xffe6b3, fog: 0xaed2f2,
    hemiSky: 0xcce6ff, hemiGround: 0x4d4a40, sunLight: 0xfff3d6, sunInt: 2.35,
    rimLight: 0x99ccff, rimInt: 0.62, hillFar: 0x6f8ea8, hillNear: 0x4d6b7d,
    headlights: 0.0, streetlights: 0.0, buildingGlow: 0.0, stars: 0.0,
  },
  {
    hour: 13.0, label: 'AFTERNOON',
    zenith: 0x1a56ad, mid: 0x4d97e0, horizon: 0xbfe0ff,
    sunCore: 0xffffff, sunHalo: 0xfff2cc, fog: 0xa6cff2,
    hemiSky: 0xd4ecff, hemiGround: 0x524c42, sunLight: 0xfffaf0, sunInt: 2.55,
    rimLight: 0x99ccff, rimInt: 0.65, hillFar: 0x6b8aa3, hillNear: 0x4b6878,
    headlights: 0.0, streetlights: 0.0, buildingGlow: 0.0, stars: 0.0,
  },
  {
    hour: 16.5, label: 'GOLDEN HOUR',
    zenith: 0x274d8a, mid: 0x9c6e80, horizon: 0xffb15c,
    sunCore: 0xfff4cf, sunHalo: 0xffb85c, fog: 0xe39e68,
    hemiSky: 0xffcfa0, hemiGround: 0x47382e, sunLight: 0xffc67d, sunInt: 2.1,
    rimLight: 0x80a2db, rimInt: 0.58, hillFar: 0x6d505e, hillNear: 0x4a3846,
    headlights: 0.14, streetlights: 0.06, buildingGlow: 0.12, stars: 0.0,
  },
  {
    hour: 18.25, label: 'SUNSET',
    zenith: 0x19234f, mid: 0x944068, horizon: 0xff7840,
    sunCore: 0xfff0cc, sunHalo: 0xff8c3d, fog: 0xd46d4c,
    hemiSky: 0xff9a6c, hemiGround: 0x33242b, sunLight: 0xff9955, sunInt: 1.5,
    rimLight: 0x6b70ba, rimInt: 0.54, hillFar: 0x59314d, hillNear: 0x39223c,
    headlights: 0.58, streetlights: 0.58, buildingGlow: 0.52, stars: 0.18,
  },
  {
    hour: 19.75, label: 'EVENING',
    zenith: 0x0d1538, mid: 0x2b2452, horizon: 0x4f3054,
    sunCore: 0xe8e0ff, sunHalo: 0x855296, fog: 0x2c223d,
    hemiSky: 0x57619c, hemiGround: 0x211e2b, sunLight: 0x8a95d6, sunInt: 0.88,
    rimLight: 0x4e66a8, rimInt: 0.48, hillFar: 0x241d3b, hillNear: 0x19152b,
    headlights: 0.94, streetlights: 0.96, buildingGlow: 0.9, stars: 0.72,
  },
  {
    hour: 22.0, label: 'NIGHT',
    zenith: 0x060a1c, mid: 0x101938, horizon: 0x1c284f,
    sunCore: 0xdceaff, sunHalo: 0x4e74bd, fog: 0x151e3b,
    hemiSky: 0x3e5694, hemiGround: 0x1a1c26, sunLight: 0x729ae6, sunInt: 0.65,
    rimLight: 0x3c5894, rimInt: 0.46, hillFar: 0x131a36, hillNear: 0x0e1329,
    headlights: 1.0, streetlights: 1.0, buildingGlow: 1.0, stars: 0.98,
  },
];

// All 7 required dynamic weather states with physically balanced gameplay values
export const WEATHER_STATES = {
  clear: {
    id: 'clear', label: 'Clear Sky', icon: '☀️',
    cloudCoverage: 0.22, cloudDarkness: 0.0,
    rainIntensity: 0.0, fogDensity: 0.0,
    wetness: 0.0, lightScale: 1.0, gripFactor: 1.0,
  },
  partly_cloudy: {
    id: 'partly_cloudy', label: 'Partly Cloudy', icon: '⛅',
    cloudCoverage: 0.46, cloudDarkness: 0.14,
    rainIntensity: 0.0, fogDensity: 0.06,
    wetness: 0.0, lightScale: 0.93, gripFactor: 1.0,
  },
  cloudy: {
    id: 'cloudy', label: 'Cloudy', icon: '☁️',
    cloudCoverage: 0.72, cloudDarkness: 0.34,
    rainIntensity: 0.0, fogDensity: 0.14,
    wetness: 0.02, lightScale: 0.80, gripFactor: 0.99,
  },
  overcast: {
    id: 'overcast', label: 'Overcast', icon: '🌥️',
    cloudCoverage: 0.90, cloudDarkness: 0.56,
    rainIntensity: 0.0, fogDensity: 0.26,
    wetness: 0.10, lightScale: 0.68, gripFactor: 0.97,
  },
  light_rain: {
    id: 'light_rain', label: 'Light Rain', icon: '🌦️',
    cloudCoverage: 0.86, cloudDarkness: 0.62,
    rainIntensity: 0.45, fogDensity: 0.34,
    wetness: 0.65, lightScale: 0.62, gripFactor: 0.92,
  },
  heavy_rain: {
    id: 'heavy_rain', label: 'Heavy Rain', icon: '🌧️',
    cloudCoverage: 0.98, cloudDarkness: 0.82,
    rainIntensity: 1.0, fogDensity: 0.52,
    wetness: 1.0, lightScale: 0.50, gripFactor: 0.84,
  },
  fog: {
    id: 'fog', label: 'Fog', icon: '🌫️',
    cloudCoverage: 0.66, cloudDarkness: 0.32,
    rainIntensity: 0.0, fogDensity: 0.86,
    wetness: 0.28, lightScale: 0.72, gripFactor: 0.95,
  },
};

// Natural weather transition graph (avoids abrupt jumps like Clear -> Heavy Rain)
const WEATHER_TRANSITIONS = {
  clear: ['partly_cloudy', 'partly_cloudy', 'cloudy', 'fog'],
  partly_cloudy: ['clear', 'cloudy', 'cloudy', 'fog'],
  cloudy: ['partly_cloudy', 'overcast', 'overcast', 'light_rain', 'fog'],
  overcast: ['cloudy', 'light_rain', 'light_rain', 'heavy_rain', 'fog'],
  light_rain: ['cloudy', 'overcast', 'heavy_rain', 'overcast'],
  heavy_rain: ['light_rain', 'light_rain', 'overcast'],
  fog: ['partly_cloudy', 'cloudy', 'overcast', 'clear'],
};

const WEATHER_ORDER = Object.keys(WEATHER_STATES);

export const WEATHER_QUALITY_CONFIG = {
  low: { rainCount: 160, reflections: false, windshieldDrops: false, cloudDetail: 0.6 },
  medium: { rainCount: 400, reflections: true, windshieldDrops: false, cloudDetail: 0.85 },
  high: { rainCount: 780, reflections: true, windshieldDrops: true, cloudDetail: 1.0 },
};

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function smoothstep01(t) {
  const x = Math.max(0, Math.min(1, t));
  return x * x * (3 - 2 * x);
}

function lerpHex(hexA, hexB, t) {
  const ar = (hexA >> 16) & 255, ag = (hexA >> 8) & 255, ab = hexA & 255;
  const br = (hexB >> 16) & 255, bg = (hexB >> 8) & 255, bb = hexB & 255;
  const r = Math.round(lerp(ar, br, t));
  const g = Math.round(lerp(ag, bg, t));
  const b = Math.round(lerp(ab, bb, t));
  return (r << 16) | (g << 8) | b;
}

// Fast deterministic PRNG (Mulberry32) so multiplayer peers stay 100% synced
function seededRand(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Formats an in-game hour (0..24) into clean HH:MM 24-hour clock text.
 */
export function formatGameClock(hour) {
  const wrapped = ((Number(hour) || 0) % 24 + 24) % 24;
  const hh = Math.floor(wrapped);
  const mm = Math.floor((wrapped - hh) * 60);
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

/**
 * Computes the continuous in-game hour from elapsed real seconds.
 * 60 real seconds = 1.0 in-game hour; 1440 real seconds = 24.0 hours.
 */
export function computeGameHour(startHour, elapsedRealSec) {
  const h = (Number(startHour) || 0) + Math.max(0, elapsedRealSec) / REAL_SECONDS_PER_GAME_HOUR;
  return ((h % 24) + 24) % 24;
}

/**
 * Smoothly interpolates the 9-phase day/night atmosphere for any hour in [0, 24).
 */
export function evaluateDayNight(hour) {
  const h = ((Number(hour) || 0) % 24 + 24) % 24;
  const kf = DAY_KEYFRAMES;
  let a = kf[kf.length - 1];
  let b = kf[0];
  let span = (24 - a.hour) + b.hour;
  let local = h >= a.hour ? h - a.hour : (24 - a.hour) + h;

  for (let i = 0; i < kf.length - 1; i++) {
    if (h >= kf[i].hour && h < kf[i + 1].hour) {
      a = kf[i];
      b = kf[i + 1];
      span = b.hour - a.hour;
      local = h - a.hour;
      break;
    }
  }

  const t = smoothstep01(local / Math.max(0.001, span));

  // Continuous solar arc: rises East (06:00), noon zenith (12:00), sets West (18:00)
  // At night, smoothly switch directional light to gentle moonlight elevation so visibility stays crisp
  const solarAngle = ((h - 6) / 24) * Math.PI * 2;
  const sunElevRaw = Math.sin(solarAngle);
  const isDay = sunElevRaw > -0.08;
  const dirX = isDay ? Math.cos(solarAngle) * 28 : Math.cos(solarAngle + Math.PI) * 20;
  const dirY = isDay ? Math.max(4.5, sunElevRaw * 32) : Math.max(12, Math.abs(sunElevRaw) * 22);
  const dirZ = -34;

  // Determine exact human-friendly phase label
  let phaseLabel = 'NIGHT';
  if (h >= 4.0 && h < 5.5) phaseLabel = 'DAWN';
  else if (h >= 5.5 && h < 7.2) phaseLabel = 'SUNRISE';
  else if (h >= 7.2 && h < 11.5) phaseLabel = 'MORNING';
  else if (h >= 11.5 && h < 15.8) phaseLabel = 'AFTERNOON';
  else if (h >= 15.8 && h < 17.6) phaseLabel = 'GOLDEN HOUR';
  else if (h >= 17.6 && h < 19.1) phaseLabel = 'SUNSET';
  else if (h >= 19.1 && h < 21.0) phaseLabel = 'EVENING';
  else if (h >= 21.0 || h < 0.5) phaseLabel = 'NIGHT';
  else phaseLabel = 'LATE NIGHT';

  return {
    hour: h,
    clockText: formatGameClock(h),
    phaseLabel,
    isNight: h < 6.2 || h >= 18.8,
    skyZenith: lerpHex(a.zenith, b.zenith, t),
    skyMid: lerpHex(a.mid, b.mid, t),
    skyHorizon: lerpHex(a.horizon, b.horizon, t),
    sunCore: lerpHex(a.sunCore, b.sunCore, t),
    sunHalo: lerpHex(a.sunHalo, b.sunHalo, t),
    fogColor: lerpHex(a.fog, b.fog, t),
    hemiSky: lerpHex(a.hemiSky, b.hemiSky, t),
    hemiGround: lerpHex(a.hemiGround, b.hemiGround, t),
    sunLight: lerpHex(a.sunLight, b.sunLight, t),
    sunIntensity: lerp(a.sunInt, b.sunInt, t),
    rimLight: lerpHex(a.rimLight, b.rimLight, t),
    rimIntensity: lerp(a.rimInt, b.rimInt, t),
    hillFarColor: lerpHex(a.hillFar, b.hillFar, t),
    hillColor: lerpHex(a.hillNear, b.hillNear, t),
    sunDir: { x: dirX, y: dirY, z: dirZ },
    headlights: lerp(a.headlights, b.headlights, t),
    streetlights: lerp(a.streetlights, b.streetlights, t),
    buildingGlow: lerp(a.buildingGlow, b.buildingGlow, t),
    stars: lerp(a.stars, b.stars, t),
  };
}

/**
 * Deterministic evolving weather timeline driven by (weatherSeed, elapsedRealSec).
 * Each segment lasts ~95..155 real seconds with smooth 18-second crossfades.
 */
export function evaluateWeather(seed = 104729, elapsedRealSec = 0) {
  const rng = seededRand(Number(seed) || 104729);
  const targetSec = Math.max(0, Number(elapsedRealSec) || 0);
  const TRANSITION_SEC = 18.0;

  let prevId = WEATHER_ORDER[Math.floor(rng() * 2)]; // Start clear or partly_cloudy naturally
  let curId = prevId;
  let segStart = 0;
  let segDur = 85 + rng() * 55;

  // Step deterministically (at most ~20 iterations per hour of play — instant!)
  let guard = 0;
  while (segStart + segDur <= targetSec && guard < 2000) {
    segStart += segDur;
    prevId = curId;
    const nextChoices = WEATHER_TRANSITIONS[curId] || WEATHER_ORDER;
    curId = nextChoices[Math.floor(rng() * nextChoices.length)];
    segDur = 90 + rng() * 65;
    guard++;
  }

  const timeInSeg = Math.max(0, targetSec - segStart);
  const blend = prevId === curId ? 1 : smoothstep01(Math.min(1, timeInSeg / TRANSITION_SEC));
  const A = WEATHER_STATES[prevId];
  const B = WEATHER_STATES[curId];

  return {
    id: blend >= 0.5 ? B.id : A.id,
    fromId: A.id,
    toId: B.id,
    transition: blend,
    label: blend >= 0.5 ? B.label : A.label,
    icon: blend >= 0.5 ? B.icon : A.icon,
    cloudCoverage: lerp(A.cloudCoverage, B.cloudCoverage, blend),
    cloudDarkness: lerp(A.cloudDarkness, B.cloudDarkness, blend),
    rainIntensity: lerp(A.rainIntensity, B.rainIntensity, blend),
    fogDensity: lerp(A.fogDensity, B.fogDensity, blend),
    wetness: lerp(A.wetness, B.wetness, blend),
    lightScale: lerp(A.lightScale, B.lightScale, blend),
    gripFactor: lerp(A.gripFactor, B.gripFactor, blend),
  };
}

/**
 * Combines Day/Night + Weather + Map defaults + user settings into one unified
 * frame state object consumed by scene.js, world.js, drag.js, cars.js & audio.js.
 */
export function evaluateEnvironment({
  mapDef,
  elapsedRealSec = 0,
  startHour = DEFAULT_START_HOUR,
  weatherSeed = 104729,
  dynamicDayNight = true,
  dynamicWeather = true,
  forcedWeatherId = null,
}) {
  const baseTheme = mapDef?.theme;
  const hour = dynamicDayNight ? computeGameHour(startHour, elapsedRealSec) : (baseTheme && baseTheme.sunIntensity < 1.8 ? 20.5 : 17.5);
  const day = dynamicDayNight
    ? evaluateDayNight(hour)
    : {
        hour,
        clockText: formatGameClock(hour),
        phaseLabel: baseTheme && baseTheme.sunIntensity < 1.8 ? 'NIGHT' : 'SUNSET',
        isNight: Boolean(baseTheme && baseTheme.sunIntensity < 1.8),
        skyZenith: baseTheme.skyZenith,
        skyMid: baseTheme.skyMid,
        skyHorizon: baseTheme.skyHorizon,
        sunCore: baseTheme.sunCore,
        sunHalo: baseTheme.sunHalo,
        fogColor: baseTheme.fogColor,
        hemiSky: baseTheme.hemiSky,
        hemiGround: baseTheme.hemiGround,
        sunLight: baseTheme.sunLight,
        sunIntensity: baseTheme.sunIntensity,
        rimLight: baseTheme.rimLight,
        rimIntensity: baseTheme.rimIntensity,
        hillFarColor: baseTheme.hillFarColor,
        hillColor: baseTheme.hillColor,
        sunDir: baseTheme.sunDir,
        headlights: baseTheme.sunIntensity < 2.0 ? 1.0 : 0.25,
        streetlights: baseTheme.poolOpacity > 0.14 ? 1.0 : 0.25,
        buildingGlow: baseTheme.buildingEmissiveInt,
        stars: baseTheme.sunIntensity < 1.6 ? 0.85 : 0.0,
      };

  let weather;
  if (forcedWeatherId && WEATHER_STATES[forcedWeatherId]) {
    weather = { ...WEATHER_STATES[forcedWeatherId], fromId: forcedWeatherId, toId: forcedWeatherId, transition: 1 };
  } else if (dynamicWeather) {
    weather = evaluateWeather(weatherSeed, elapsedRealSec);
  } else {
    const staticId = mapDef?.weather === 'rain' ? 'light_rain' : mapDef?.weather === 'snow' ? 'overcast' : 'clear';
    weather = { ...WEATHER_STATES[staticId], fromId: staticId, toId: staticId, transition: 1 };
  }

  // Blend sky & fog subtly toward atmospheric slate during overcast / rain / fog
  const overcastTint = day.isNight ? 0x162036 : 0x768599;
  const fogTint = day.isNight ? 0x1f2a42 : 0x9aa8b8;
  const weatherTintAmt = Math.min(0.68, weather.cloudDarkness * 0.58 + weather.fogDensity * 0.25);
  const skyZenith = lerpHex(day.skyZenith, overcastTint, weatherTintAmt);
  const skyMid = lerpHex(day.skyMid, overcastTint, weatherTintAmt * 0.88);
  const skyHorizon = lerpHex(day.skyHorizon, fogTint, Math.min(0.75, weather.fogDensity * 0.7 + weather.cloudDarkness * 0.35));
  const fogColor = lerpHex(day.fogColor, fogTint, Math.min(0.78, weather.fogDensity * 0.72 + weather.cloudDarkness * 0.28));

  // Turn on headlights & streetlights automatically during night OR heavy rain/fog
  const weatherBeamBoost = Math.max(0, weather.rainIntensity * 0.65, weather.fogDensity * 0.55);
  const headlights = Math.min(1, Math.max(day.headlights, weatherBeamBoost));
  const streetlights = Math.min(1, Math.max(day.streetlights, weather.rainIntensity * 0.45 + weather.fogDensity * 0.35));

  // Pick HUD icon combining day/night with weather cleanly
  let hudIcon = weather.icon;
  if (weather.rainIntensity < 0.08 && weather.fogDensity < 0.4) {
    if (day.isNight) hudIcon = weather.cloudCoverage > 0.6 ? '☁️' : '🌙';
    else if (day.phaseLabel === 'SUNRISE' || day.phaseLabel === 'SUNSET' || day.phaseLabel === 'GOLDEN HOUR') hudIcon = '🌅';
    else hudIcon = weather.cloudCoverage > 0.6 ? '☁️' : weather.cloudCoverage > 0.35 ? '⛅' : '☀️';
  }

  return {
    hour: day.hour,
    clockText: day.clockText,
    phaseLabel: day.phaseLabel,
    isNight: day.isNight,
    hudIcon,
    weather,
    isSnowMap: mapDef?.weather === 'snow',
    skyZenith,
    skyMid,
    skyHorizon,
    sunCore: day.sunCore,
    sunHalo: day.sunHalo,
    fogColor,
    hemiSky: lerpHex(day.hemiSky, fogTint, weather.cloudDarkness * 0.35),
    hemiGround: day.hemiGround,
    sunLight: lerpHex(day.sunLight, fogTint, weather.cloudDarkness * 0.4),
    sunIntensity: Math.max(0.42, day.sunIntensity * weather.lightScale),
    rimLight: day.rimLight,
    rimIntensity: day.rimIntensity,
    hillFarColor: lerpHex(day.hillFarColor, fogTint, weather.fogDensity * 0.45),
    hillColor: lerpHex(day.hillColor, fogTint, weather.fogDensity * 0.35),
    sunDir: day.sunDir,
    headlights,
    streetlights,
    buildingGlow: Math.min(1.0, Math.max(day.buildingGlow, weather.rainIntensity * 0.35)),
    stars: day.stars * Math.max(0, 1 - weather.cloudCoverage * 1.15),
    cloudCoverage: weather.cloudCoverage,
    cloudDarkness: weather.cloudDarkness,
    rainIntensity: weather.rainIntensity,
    fogDensity: weather.fogDensity,
    wetness: weather.wetness,
    gripFactor: weather.gripFactor,
  };
}

/**
 * Helper to create a fresh single-player or room environment anchor object.
 */
export function createEnvironmentAnchor(startHour = DEFAULT_START_HOUR, weatherSeed = null) {
  return {
    epochMs: Date.now(),
    startHour,
    weatherSeed: weatherSeed ?? Math.floor(Math.random() * 2147483640 + 1),
  };
}
