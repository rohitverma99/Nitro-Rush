// ============================================================================
// catalog.js — Complete Vehicle Collection (19 Cars), Customization Options,
//              Upgrade Specs, 8 Real-World-Inspired Maps, Career Events,
//              Daily Missions, Daily Rewards & Achievements.
// NOTE: All 19 playable vehicles and 8 environments are original fictional
//       procedural 3D creations by Retro Games. Internal vehicle IDs are
//       preserved solely for backward compatibility with existing saved games.
// ============================================================================

export const CAR_TIERS = [
  { id: 'starter',  label: 'Starter' },
  { id: 'premium',  label: 'Premium' },
  { id: 'supercar', label: 'Supercar' },
  { id: 'hypercar', label: 'Hypercar' },
];

export const CAR_CATALOG = [
  // ================= STARTER CARS (Free – 2,000) =================
  {
    id: 'suzuki_swift', brand: 'Komo', model: 'Zip', tier: 'starter', price: 0,
    archetype: 'hatch', design: 'hatch_twin', sound: 'i4', defaultColor: '#e53935',
    dims: { len: 3.92, wid: 1.76, h: 1.48, hood: 0.72, noseY: 0.56, roofZ: 0.34, wing: 'none', exhausts: 1 },
    stats: { topSpeedKmh: 182, accel: 52, handling: 68, braking: 60, gears: 5, weight: 980 },
  },
  {
    id: 'vw_golf_gti', brand: 'Bramwell', model: 'H4', tier: 'starter', price: 900,
    archetype: 'hatch', design: 'hatch_split', sound: 'i4', defaultColor: '#1f6feb',
    dims: { len: 4.18, wid: 1.82, h: 1.45, hood: 0.76, noseY: 0.55, roofZ: 0.32, wing: 'lip', exhausts: 2 },
    stats: { topSpeedKmh: 214, accel: 62, handling: 72, braking: 68, gears: 6, weight: 1380 },
  },
  {
    id: 'honda_civic_typer', brand: 'Takanori', model: 'Kaze', tier: 'starter', price: 1400,
    archetype: 'coupe', design: 'coupe_hex', sound: 'i4', defaultColor: '#f5f6f8',
    dims: { len: 4.46, wid: 1.88, h: 1.40, hood: 0.80, noseY: 0.52, roofZ: 0.22, wing: 'gt_wing', exhausts: 3 },
    stats: { topSpeedKmh: 238, accel: 69, handling: 78, braking: 74, gears: 6, weight: 1420 },
  },
  {
    id: 'toyota_supra', brand: 'Haruka', model: 'Flare', tier: 'starter', price: 2000,
    archetype: 'gt', design: 'gt_bar', sound: 'v6', defaultColor: '#ff7a18',
    dims: { len: 4.38, wid: 1.90, h: 1.29, hood: 0.86, noseY: 0.46, roofZ: 0.28, wing: 'lip', exhausts: 2 },
    stats: { topSpeedKmh: 256, accel: 74, handling: 76, braking: 75, gears: 7, weight: 1520 },
  },

  // ================= PREMIUM CARS (5,000 – 15,000) =================
  {
    id: 'bmw_m4', brand: 'Nordmark', model: 'V6T', tier: 'premium', price: 5500,
    archetype: 'gt', design: 'gt_slot', sound: 'v6', defaultColor: '#1b4f9c',
    dims: { len: 4.62, wid: 1.92, h: 1.38, hood: 0.88, noseY: 0.50, roofZ: 0.14, wing: 'lip', exhausts: 4 },
    stats: { topSpeedKmh: 274, accel: 79, handling: 82, braking: 80, gears: 7, weight: 1700 },
  },
  {
    id: 'mercedes_amg_gt', brand: 'Alpenhaus', model: 'KR-8', tier: 'premium', price: 7500,
    archetype: 'gt', design: 'gt_louver', sound: 'v8', defaultColor: '#adb5bd',
    dims: { len: 4.54, wid: 1.98, h: 1.28, hood: 0.94, noseY: 0.44, roofZ: 0.36, wing: 'street', exhausts: 4 },
    stats: { topSpeedKmh: 286, accel: 82, handling: 83, braking: 83, gears: 7, weight: 1620 },
  },
  {
    id: 'audi_r8', brand: 'Solberg', model: 'M10', tier: 'premium', price: 9500,
    archetype: 'midengine', design: 'mid_blade', sound: 'v10', defaultColor: '#d4af37',
    dims: { len: 4.44, wid: 1.98, h: 1.24, hood: 0.72, noseY: 0.42, roofZ: -0.08, wing: 'street', exhausts: 2 },
    stats: { topSpeedKmh: 302, accel: 86, handling: 87, braking: 85, gears: 7, weight: 1580 },
  },
  {
    id: 'nissan_gtr', brand: 'Tatsumi', model: 'GX-9', tier: 'premium', price: 11500,
    archetype: 'coupe', design: 'coupe_trap', sound: 'v6', defaultColor: '#6c757d',
    dims: { len: 4.66, wid: 1.94, h: 1.35, hood: 0.86, noseY: 0.50, roofZ: 0.16, wing: 'street', exhausts: 4 },
    stats: { topSpeedKmh: 312, accel: 89, handling: 84, braking: 84, gears: 6, weight: 1740 },
  },
  {
    id: 'porsche_911_gt3rs', brand: 'Valmont', model: 'R3', tier: 'premium', price: 14500,
    archetype: 'midengine', design: 'mid_angular', sound: 'v6', defaultColor: '#2ec4b6',
    dims: { len: 4.56, wid: 1.96, h: 1.27, hood: 0.78, noseY: 0.43, roofZ: 0.08, wing: 'swan_neck', exhausts: 2 },
    stats: { topSpeedKmh: 318, accel: 88, handling: 94, braking: 93, gears: 7, weight: 1450 },
  },

  // ================= SUPERCARS (20,000 – 50,000) =================
  {
    id: 'lamborghini_huracan', brand: 'Raventor', model: 'V10', tier: 'supercar', price: 22000,
    archetype: 'wedge', design: 'wedge_fang', sound: 'v10', defaultColor: '#72ef36',
    dims: { len: 4.52, wid: 2.02, h: 1.18, hood: 0.74, noseY: 0.38, roofZ: -0.10, wing: 'street', exhausts: 4 },
    stats: { topSpeedKmh: 328, accel: 91, handling: 90, braking: 89, gears: 7, weight: 1420 },
  },
  {
    id: 'aston_martin_vantage', brand: 'Alderbrook', model: 'GT-V', tier: 'supercar', price: 26000,
    archetype: 'gt', design: 'gt_wingbar', sound: 'v8', defaultColor: '#006a5b',
    dims: { len: 4.50, wid: 1.98, h: 1.26, hood: 0.90, noseY: 0.44, roofZ: 0.24, wing: 'lip', exhausts: 4 },
    stats: { topSpeedKmh: 322, accel: 89, handling: 91, braking: 90, gears: 8, weight: 1530 },
  },
  {
    id: 'ferrari_488', brand: 'Corvina', model: 'Velo', tier: 'supercar', price: 34000,
    archetype: 'midengine', design: 'mid_stepped', sound: 'v8', defaultColor: '#d90429',
    dims: { len: 4.56, wid: 2.00, h: 1.21, hood: 0.76, noseY: 0.40, roofZ: -0.06, wing: 'lip', exhausts: 2 },
    stats: { topSpeedKmh: 336, accel: 93, handling: 93, braking: 92, gears: 7, weight: 1475 },
  },
  {
    id: 'mclaren_720s', brand: 'Caelum', model: 'Aero-7', tier: 'supercar', price: 42000,
    archetype: 'hyper', design: 'hyper_slit', sound: 'v8', defaultColor: '#ff6d00',
    dims: { len: 4.54, wid: 2.02, h: 1.20, hood: 0.74, noseY: 0.39, roofZ: -0.10, wing: 'lip', exhausts: 2 },
    stats: { topSpeedKmh: 346, accel: 95, handling: 95, braking: 94, gears: 7, weight: 1419 },
  },
  {
    id: 'lamborghini_aventador', brand: 'Drakkar', model: 'V12', tier: 'supercar', price: 50000,
    archetype: 'wedge', design: 'wedge_dorsal', sound: 'v12', defaultColor: '#ffd60a',
    dims: { len: 4.78, wid: 2.08, h: 1.15, hood: 0.72, noseY: 0.36, roofZ: -0.12, wing: 'gt_wing', exhausts: 4 },
    stats: { topSpeedKmh: 356, accel: 96, handling: 91, braking: 92, gears: 7, weight: 1550 },
  },

  // ================= HYPERCARS (75,000 – 150,000) =================
  {
    id: 'mclaren_p1', brand: 'Meridian', model: 'HY-1', tier: 'hypercar', price: 78000,
    archetype: 'hyper', design: 'hyper_arch', sound: 'hybrid', defaultColor: '#ff9e00',
    dims: { len: 4.59, wid: 2.04, h: 1.19, hood: 0.74, noseY: 0.37, roofZ: -0.10, wing: 'swan_neck', exhausts: 1 },
    stats: { topSpeedKmh: 368, accel: 97, handling: 97, braking: 96, gears: 7, weight: 1450 },
  },
  {
    id: 'pagani_huayra', brand: 'Zefira', model: 'C12', tier: 'hypercar', price: 95000,
    archetype: 'hyper', design: 'hyper_strut', sound: 'v12', defaultColor: '#b8c0cc',
    dims: { len: 4.62, wid: 2.06, h: 1.17, hood: 0.76, noseY: 0.38, roofZ: -0.06, wing: 'street', exhausts: 4 },
    stats: { topSpeedKmh: 382, accel: 97, handling: 96, braking: 96, gears: 7, weight: 1350 },
  },
  {
    id: 'bugatti_chiron', brand: 'Kronos', model: 'W16', tier: 'hypercar', price: 118000,
    archetype: 'hyper', design: 'hyper_trap', sound: 'w16', defaultColor: '#0f4c81',
    dims: { len: 4.58, wid: 2.10, h: 1.21, hood: 0.78, noseY: 0.42, roofZ: -0.04, wing: 'lip', exhausts: 4 },
    stats: { topSpeedKmh: 416, accel: 99, handling: 93, braking: 95, gears: 7, weight: 1995 },
  },
  {
    id: 'koenigsegg_jesko', brand: 'Skadi', model: 'X-9', tier: 'hypercar', price: 135000,
    archetype: 'hyper', design: 'hyper_canopy', sound: 'v8', defaultColor: '#f8f9fa',
    dims: { len: 4.68, wid: 2.08, h: 1.19, hood: 0.74, noseY: 0.37, roofZ: -0.10, wing: 'swan_neck', exhausts: 1 },
    stats: { topSpeedKmh: 432, accel: 100, handling: 98, braking: 98, gears: 8, weight: 1420 },
  },
  {
    id: 'bugatti_bolide', brand: 'Oblivion', model: 'Proto-X', tier: 'hypercar', price: 150000,
    archetype: 'wedge', design: 'wedge_lmp', sound: 'w16', defaultColor: '#111827',
    dims: { len: 4.76, wid: 2.10, h: 1.04, hood: 0.70, noseY: 0.34, roofZ: -0.14, wing: 'swan_neck', exhausts: 4 },
    stats: { topSpeedKmh: 446, accel: 100, handling: 100, braking: 100, gears: 7, weight: 1240 },
  },
];

export const PAINT_SWATCHES = [
  '#e62b38', '#ff6d00', '#ffd60a', '#72ef36', '#00b4d8',
  '#1f6feb', '#5a189a', '#f8f9fa', '#adb5bd', '#22262e',
  '#006a5b', '#d4af37', '#ff2e88', '#6c2bd9', '#8b1e24',
];

export const PAINT_FINISHES = [
  { id: 'metallic', label: 'Metallic' },
  { id: 'gloss',    label: 'Glossy' },
  { id: 'matte',    label: 'Matte' },
];

export const DECAL_OPTIONS = [
  { id: 'none',          label: 'None' },
  { id: 'center_stripe', label: 'Center Stripe' },
  { id: 'dual_stripe',   label: 'Twin Stripes' },
  { id: 'side_graphics', label: 'Side Flashes' },
  { id: 'gt_livery',     label: 'GT Livery' },
];

export const RIM_STYLES = [
  { id: '5spoke',     label: '5-Spoke' },
  { id: 'multispoke', label: 'Multi-Spoke' },
  { id: 'split5',     label: 'Split-5' },
  { id: 'deepdish',   label: 'Deep Dish' },
  { id: 'turbofan',   label: 'Turbofan' },
];

export const RIM_COLORS = [
  '#d8dee6', '#212529', '#d4af37', '#cd7f32', '#e63946', '#00d4ff', '#f8f9fa',
];

export const SPOILER_OPTIONS = [
  { id: 'none',      label: 'None' },
  { id: 'lip',       label: 'Lip' },
  { id: 'street',    label: 'Street' },
  { id: 'gt_wing',   label: 'GT Wing' },
  { id: 'swan_neck', label: 'Swan Neck' },
];

export const BODYKIT_OPTIONS = [
  { id: 'stock',    label: 'Stock' },
  { id: 'street',   label: 'Street' },
  { id: 'widebody', label: 'Widebody' },
  { id: 'aero_pro', label: 'Aero Pro' },
];

export const BUMPER_OPTIONS = [
  { id: 'stock', label: 'Stock' },
  { id: 'sport', label: 'Sport' },
  { id: 'track', label: 'Track' },
];

export const SKIRT_OPTIONS = [
  { id: 'stock',    label: 'Stock' },
  { id: 'extended', label: 'Extended' },
  { id: 'carbon',   label: 'Carbon' },
];

export const TINT_OPTIONS = [
  { id: 'clear',       label: 'Clear',  opacity: 0.56, color: 0x1c2b3d },
  { id: 'smoke',       label: 'Smoke',  opacity: 0.80, color: 0x111a26 },
  { id: 'dark',        label: 'Limo',   opacity: 0.96, color: 0x080b10 },
  { id: 'mirror_gold', label: 'Gold',   opacity: 0.90, color: 0x5c4a1d },
];

export const HEADLIGHT_COLORS = [
  { id: 'warm_white',   label: 'Warm',   hex: 0xfff0cc },
  { id: 'xenon_blue',   label: 'Xenon',  hex: 0x99d9ff },
  { id: 'golden_amber', label: 'Amber',  hex: 0xffbe3b },
  { id: 'ice_cyan',     label: 'Cyan',   hex: 0x3ef0ff },
  { id: 'crimson',      label: 'Red',    hex: 0xff3b3b },
];

export const NEON_OPTIONS = [
  { id: 'none',    label: 'Off',     hex: null },
  { id: 'cyan',    label: 'Cyan',    hex: 0x00f0ff },
  { id: 'magenta', label: 'Magenta', hex: 0xff2ec4 },
  { id: 'amber',   label: 'Amber',   hex: 0xff9d00 },
  { id: 'lime',    label: 'Lime',    hex: 0x55ff3b },
  { id: 'red',     label: 'Red',     hex: 0xff2a3d },
  { id: 'blue',    label: 'Blue',    hex: 0x2e7bff },
  { id: 'white',   label: 'White',   hex: 0xffffff },
];

export const UPGRADE_DEFS = [
  { id: 'engine',     label: 'Engine',     maxLevel: 5, baseCost: 400,  statKey: 'topSpeedKmh', perLevel: 12 },
  { id: 'turbo',      label: 'Turbo',      maxLevel: 5, baseCost: 450,  statKey: 'accel',       perLevel: 3.5 },
  { id: 'gearbox',    label: 'Gearbox',    maxLevel: 5, baseCost: 350,  statKey: 'accel',       perLevel: 2.2 },
  { id: 'tyres',      label: 'Tyres',      maxLevel: 5, baseCost: 300,  statKey: 'handling',    perLevel: 3.0 },
  { id: 'brakes',     label: 'Brakes',     maxLevel: 5, baseCost: 280,  statKey: 'braking',     perLevel: 4.0 },
  { id: 'suspension', label: 'Suspension', maxLevel: 5, baseCost: 320,  statKey: 'handling',    perLevel: 2.2 },
  { id: 'handling',   label: 'Steering',   maxLevel: 5, baseCost: 320,  statKey: 'handling',    perLevel: 2.5 },
  { id: 'nitrous',    label: 'Nitrous',    maxLevel: 5, baseCost: 500,  statKey: 'nitroPower',  perLevel: 0.14 },
];

export function getUpgradeCost(def, currentLevel) {
  return Math.round(def.baseCost * Math.pow(1.65, currentLevel));
}

export function getEffectiveCarStats(car, upgrades = {}) {
  const s = { ...car.stats, nitroPower: 1.0 };
  for (const def of UPGRADE_DEFS) {
    const lvl = upgrades[def.id] || 0;
    s[def.statKey] = (s[def.statKey] || 0) + lvl * def.perLevel;
  }
  s.topSpeedKmh = Math.min(540, Math.round(s.topSpeedKmh));
  s.accel = Math.min(125, Math.round(s.accel));
  s.handling = Math.min(125, Math.round(s.handling));
  s.braking = Math.min(125, Math.round(s.braking));
  return s;
}

// ============================================================================
// 8 REAL-WORLD-INSPIRED MAPS (original procedural environments)
// ============================================================================

export const MAP_CATALOG = [
  {
    id: 'india',
    name: 'India',
    subtitle: 'Mumbai Coastal & Delhi Expressway',
    price: 0,
    timeLabel: 'Golden Sunset',
    weather: 'clear',
    style: 'coastal_india',
    theme: {
      skyZenith: 0x192145, skyMid: 0x9b456b, skyHorizon: 0xff9447,
      sunCore: 0xfff8df, sunHalo: 0xffb24c, fogColor: 0xe08057,
      groundColor: 0x353726, hillColor: 0x3d2c44, hillFarColor: 0x5c3653,
      sunDir: { x: 18, y: 20, z: -150 },
      hemiSky: 0xa892dd, hemiGround: 0x573b32, sunLight: 0xffb873, sunIntensity: 2.5,
      rimLight: 0xc2b2ff, rimIntensity: 0.9,
      buildingEmissive: 0xffcf87, buildingEmissiveInt: 0.72,
      lampGlow: 0xffbe72, poolOpacity: 0.16, treeKind: 'palm',
      signs: [['MUMBAI COASTAL ↑', 'BANDRA LINK · 2 KM'], ['DELHI EXPWY ↑', 'SPEED LIMIT 100'], ['MARINE DRIVE ↗', 'EXIT 1 KM']],
    },
  },
  {
    id: 'new_york',
    name: 'New York, USA',
    subtitle: 'Manhattan Skyline & Neon Bridges',
    price: 5000,
    timeLabel: 'Night Neon',
    weather: 'clear',
    style: 'city_neon',
    theme: {
      skyZenith: 0x050918, skyMid: 0x151e3d, skyHorizon: 0x38315c,
      sunCore: 0xdbeeff, sunHalo: 0x6ea8ff, fogColor: 0x1a1f3a,
      groundColor: 0x1c1e26, hillColor: 0x121629, hillFarColor: 0x1b2038,
      sunDir: { x: -30, y: 36, z: -150 },
      hemiSky: 0x4d79d6, hemiGround: 0x241d2e, sunLight: 0x99bdff, sunIntensity: 1.55,
      rimLight: 0xff5ec4, rimIntensity: 1.05,
      buildingEmissive: 0xffe4a8, buildingEmissiveInt: 1.25,
      lampGlow: 0xfff0cc, poolOpacity: 0.24, treeKind: 'broad',
      signs: [['MANHATTAN ↑', 'TIMES SQ · 1.5 KM'], ['BROOKLYN BR ↗', 'EXIT 800 M'], ['I-95 NORTH ↑', 'DOWNTOWN']],
    },
  },
  {
    id: 'australia',
    name: 'Australia',
    subtitle: 'Sydney Harbour & Coastal Highway',
    price: 8000,
    timeLabel: 'Sunny Day',
    weather: 'clear',
    style: 'harbour',
    theme: {
      skyZenith: 0x1d68c4, skyMid: 0x5ca4e8, skyHorizon: 0xbfe3ff,
      sunCore: 0xffffff, sunHalo: 0xfff0c2, fogColor: 0xaed4f2,
      groundColor: 0x3e5932, hillColor: 0x466d85, hillFarColor: 0x6a96b3,
      sunDir: { x: 40, y: 58, z: -120 },
      hemiSky: 0xcbe8ff, hemiGround: 0x4a5738, sunLight: 0xfff6e0, sunIntensity: 2.8,
      rimLight: 0x8cc9ff, rimIntensity: 0.85,
      buildingEmissive: 0x8fc5ff, buildingEmissiveInt: 0.16,
      lampGlow: 0xffdf99, poolOpacity: 0.04, treeKind: 'palm',
      signs: [['SYDNEY HARBOUR ↑', 'BRIDGE · 1 KM'], ['BONDI COAST ↗', 'EXIT 2 KM'], ['PACIFIC HWY ↑', '110 KM/H']],
    },
  },
  {
    id: 'dubai',
    name: 'Dubai, UAE',
    subtitle: 'Desert Highway & Supertall Towers',
    price: 12000,
    timeLabel: 'Golden Dusk',
    weather: 'clear',
    style: 'desert_luxury',
    theme: {
      skyZenith: 0x1f3668, skyMid: 0xc77d54, skyHorizon: 0xffcf82,
      sunCore: 0xfff9e6, sunHalo: 0xffca63, fogColor: 0xe6ad72,
      groundColor: 0x9e7d52, hillColor: 0x8a6443, hillFarColor: 0xb5865a,
      sunDir: { x: -16, y: 26, z: -150 },
      hemiSky: 0xffd599, hemiGround: 0x735234, sunLight: 0xffcf82, sunIntensity: 2.65,
      rimLight: 0x8cb8ff, rimIntensity: 0.78,
      buildingEmissive: 0xffd98a, buildingEmissiveInt: 0.68,
      lampGlow: 0xffcf70, poolOpacity: 0.14, treeKind: 'palm',
      signs: [['DOWNTOWN DUBAI ↑', 'TOWER BLVD · 2 KM'], ['DESERT EXPWY ↑', '140 KM/H'], ['MARINA GATE ↗', 'EXIT 1 KM']],
    },
  },
  {
    id: 'tokyo',
    name: 'Tokyo, Japan',
    subtitle: 'Shuto Neon Expressway',
    price: 15000,
    timeLabel: 'Cyber Night',
    weather: 'rain',
    style: 'tokyo_neon',
    theme: {
      skyZenith: 0x0b0720, skyMid: 0x35124a, skyHorizon: 0x8a286b,
      sunCore: 0xffd6f6, sunHalo: 0xff46b8, fogColor: 0x3d194d,
      groundColor: 0x181524, hillColor: 0x1c1230, hillFarColor: 0x2e1747,
      sunDir: { x: 22, y: 24, z: -150 },
      hemiSky: 0x735cff, hemiGround: 0x331630, sunLight: 0xff80cc, sunIntensity: 1.65,
      rimLight: 0x38f0ff, rimIntensity: 1.25,
      buildingEmissive: 0xff7ae0, buildingEmissiveInt: 1.4,
      lampGlow: 0x6ef3ff, poolOpacity: 0.28, treeKind: 'pine',
      signs: [['SHIBUYA · 渋谷 ↑', 'ROUTE C1 · 1 KM'], ['GINZA · 銀座 ↗', 'EXIT 600 M'], ['WANGAN HWY ↑', 'EXPRESS']],
    },
  },
  {
    id: 'london',
    name: 'London, UK',
    subtitle: 'Historic Bridges & Evening Rain',
    price: 18000,
    timeLabel: 'Rainy Twilight',
    weather: 'rain',
    style: 'classic_uk',
    theme: {
      skyZenith: 0x1c2536, skyMid: 0x414c61, skyHorizon: 0x767f94,
      sunCore: 0xe6efff, sunHalo: 0xb0bdd4, fogColor: 0x5c667a,
      groundColor: 0x2b3329, hillColor: 0x313b4d, hillFarColor: 0x454f63,
      sunDir: { x: -24, y: 32, z: -140 },
      hemiSky: 0x9ab0cc, hemiGround: 0x363632, sunLight: 0xc2d1e8, sunIntensity: 1.75,
      rimLight: 0xffb870, rimIntensity: 0.9,
      buildingEmissive: 0xffcb78, buildingEmissiveInt: 0.92,
      lampGlow: 0xffbc61, poolOpacity: 0.25, treeKind: 'broad',
      signs: [['WESTMINSTER ↑', 'EMBANKMENT · 1 MI'], ['TOWER BRIDGE ↗', 'EXIT 500 M'], ['CENTRAL RING ↑', 'M4']],
    },
  },
  {
    id: 'switzerland',
    name: 'Switzerland',
    subtitle: 'Snowy Alpine Pass & Mountain Tunnels',
    price: 20000,
    timeLabel: 'Alpine Snow',
    weather: 'snow',
    style: 'alpine',
    theme: {
      skyZenith: 0x26528f, skyMid: 0x6f9ed1, skyHorizon: 0xdbeeff,
      sunCore: 0xffffff, sunHalo: 0xe6f4ff, fogColor: 0xc7dced,
      groundColor: 0xdce6f0, hillColor: 0x6b8299, hillFarColor: 0x8ea6bd,
      sunDir: { x: 28, y: 42, z: -145 },
      hemiSky: 0xd9ecff, hemiGround: 0x8094a8, sunLight: 0xfff8eb, sunIntensity: 2.35,
      rimLight: 0x99ccff, rimIntensity: 0.85,
      buildingEmissive: 0xffd28c, buildingEmissiveInt: 0.45,
      lampGlow: 0xffdca1, poolOpacity: 0.14, treeKind: 'pine',
      signs: [['ST. MORITZ ↑', 'ALPINE PASS · 4 KM'], ['GOTTHARD TUNNEL ↑', 'CHAINS OK'], ['ZURICH ↗', 'EXIT 2 KM']],
    },
  },
  {
    id: 'los_angeles',
    name: 'Los Angeles, USA',
    subtitle: 'Palm Boulevard & Pacific Sunset',
    price: 25000,
    timeLabel: 'Pacific Sunset',
    weather: 'clear',
    style: 'la_sunset',
    theme: {
      skyZenith: 0x20184a, skyMid: 0xc9427c, skyHorizon: 0xffa04a,
      sunCore: 0xfff5cf, sunHalo: 0xff9e66, fogColor: 0xe87b6f,
      groundColor: 0x3b2f2d, hillColor: 0x452445, hillFarColor: 0x6e3154,
      sunDir: { x: 0, y: 18, z: -155 },
      hemiSky: 0xff9ec2, hemiGround: 0x52312a, sunLight: 0xffa86b, sunIntensity: 2.6,
      rimLight: 0x76e4ff, rimIntensity: 1.0,
      buildingEmissive: 0xffb36b, buildingEmissiveInt: 0.78,
      lampGlow: 0xffb266, poolOpacity: 0.18, treeKind: 'palm',
      signs: [['SANTA MONICA ↑', 'PACIFIC PCH'], ['HOLLYWOOD ↗', 'SUNSET BLVD'], ['DOWNTOWN LA ↑', 'I-10 EAST']],
    },
  },
];

export const CAREER_EVENTS = [
  { id: 'c1', title: 'Mumbai Warm-Up',      mode: 'endless', mapId: 'india',       goalType: 'distance', goal: 1200, rewardCoins: 800,  rewardXp: 150, desc: 'Travel 1.2 km on India highway' },
  { id: 'c2', title: 'Harbour Quarter Mile', mode: 'drag',   mapId: 'india',       distance: 'quarter', difficulty: 'easy',   rewardCoins: 1100, rewardXp: 200, desc: 'Win 1/4-mile drag race (Easy)' },
  { id: 'c3', title: 'Manhattan Night Run', mode: 'endless', mapId: 'new_york',    goalType: 'score',    goal: 2200, rewardCoins: 1800, rewardXp: 300, desc: 'Reach 2,200 score in New York' },
  { id: 'c4', title: 'Dubai Half-Mile',     mode: 'drag',    mapId: 'dubai',       distance: 'half',    difficulty: 'medium', rewardCoins: 2400, rewardXp: 360, desc: 'Win 1/2-mile drag race (Medium)' },
  { id: 'c5', title: 'Tokyo Midnight Dash', mode: 'drag',    mapId: 'tokyo',       distance: 'quarter', difficulty: 'hard',   rewardCoins: 3000, rewardXp: 420, desc: 'Win 1/4-mile drag race in Tokyo (Hard)' },
  { id: 'c6', title: 'Alpine Endurance',    mode: 'endless', mapId: 'switzerland', goalType: 'distance', goal: 2600, rewardCoins: 3800, rewardXp: 500, desc: 'Travel 2.6 km in Switzerland' },
  { id: 'c7', title: 'London Express Rush', mode: 'endless', mapId: 'london',      goalType: 'score',    goal: 3800, rewardCoins: 4600, rewardXp: 600, desc: 'Reach 3,800 score in London' },
  { id: 'c8', title: 'Nitro Pro Showdown',  mode: 'drag',    mapId: 'los_angeles', distance: 'half',    difficulty: 'pro',    rewardCoins: 6500, rewardXp: 800, desc: 'Beat the Pro AI in a 1/2-mile drag' },
];

export const DAILY_REWARDS = [300, 450, 600, 800, 1100, 1500, 2500];

export const DAILY_MISSION_TEMPLATES = [
  { id: 'dm_dist',  label: 'Drive 1,500 m total',     type: 'distance', target: 1500, reward: 550 },
  { id: 'dm_coins', label: 'Collect 100 coins',       type: 'coins',    target: 100,  reward: 450 },
  { id: 'dm_drag',  label: 'Win 1 Drag Race',         type: 'wins',     target: 1,    reward: 650 },
  { id: 'dm_race',  label: 'Complete 2 races',        type: 'races',    target: 2,    reward: 500 },
];

export const ACHIEVEMENTS = [
  { id: 'first_race',   label: 'First Launch',     desc: 'Complete your first race',       reward: 300 },
  { id: 'speed_200',    label: 'Speed Demon',      desc: 'Reach 200 km/h',                 reward: 500 },
  { id: 'speed_320',    label: 'Supersonic',       desc: 'Reach 320 km/h',                 reward: 1200 },
  { id: 'drag_win',     label: 'Strip Champion',   desc: 'Win a drag race',                reward: 700 },
  { id: 'drag_5',       label: 'Quarter-Mile Ace', desc: 'Win 5 races',                    reward: 1100 },
  { id: 'collector_3',  label: 'Car Enthusiast',   desc: 'Own 3 vehicles',                 reward: 1000 },
  { id: 'collector_8',  label: 'Fleet Owner',      desc: 'Own 8 vehicles',                 reward: 3000 },
  { id: 'map_3',        label: 'World Traveler',   desc: 'Unlock 3 maps',                  reward: 1200 },
  { id: 'dist_10k',     label: 'Road Warrior',     desc: 'Drive 10 km total',              reward: 1000 },
  { id: 'customizer',   label: 'Tuner Shop',       desc: 'Customize any car',              reward: 400 },
  { id: 'upgrader',     label: 'Full Boost',       desc: 'Upgrade any part to level 3',    reward: 800 },
  { id: 'career_4',     label: 'Rising Star',      desc: 'Complete 4 career events',       reward: 1800 },
];

export function getCarById(id) {
  return CAR_CATALOG.find((c) => c.id === id) || CAR_CATALOG[0];
}

export function getMapById(id) {
  return MAP_CATALOG.find((m) => m.id === id) || MAP_CATALOG[0];
}

export function getDefaultCustomization(car) {
  return {
    paintColor: car.defaultColor,
    paintFinish: 'metallic',
    decal: 'none',
    rimStyle: car.tier === 'hypercar' ? 'split5' : car.tier === 'supercar' ? 'multispoke' : '5spoke',
    rimColor: '#d8dee6',
    spoiler: car.dims.wing || 'none',
    bodyKit: 'stock',
    frontBumper: 'stock',
    rearBumper: 'stock',
    sideSkirts: 'stock',
    windowTint: 'smoke',
    headlightColor: 'warm_white',
    neonColor: 'none',
    plateText: 'HWY-3D',
    upgrades: {
      engine: 0,
      turbo: 0,
      gearbox: 0,
      tyres: 0,
      brakes: 0,
      suspension: 0,
      handling: 0,
      nitrous: 0,
    },
  };
}
