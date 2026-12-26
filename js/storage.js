// ============================================================================
// storage.js — Persistent Player Progress, Economy, Garage & Save Manager
// Migrates legacy Phase 1/2 localStorage keys cleanly and prevents double-buys.
// ============================================================================

import {
  ACHIEVEMENTS,
  CAR_CATALOG,
  DAILY_MISSION_TEMPLATES,
  DAILY_REWARDS,
  MAP_CATALOG,
  UPGRADE_DEFS,
  getCarById,
  getDefaultCustomization,
  getMapById,
  getUpgradeCost,
} from './catalog.js';
import { DEFAULT_SETTINGS, detectRecommendedGraphics } from './config.js';

const SAVE_KEY = 'sunset_hw3d_save_v2';
const LEGACY_BEST_KEY = 'sunset_hw3d_best_score_v1';
const LEGACY_COINS_KEY = 'sunset_hw3d_total_coins_v1';
const LEGACY_SETTINGS_KEY = 'sunset_hw3d_settings_v1';

function todayIso() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function generateCode(prefix, len) {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = prefix ? `${prefix}-` : '';
  for (let i = 0; i < len; i++) out += chars[Math.floor(Math.random() * chars.length)];
  return out;
}

function createFreshSave() {
  const legacyBest = Number(localStorage.getItem(LEGACY_BEST_KEY)) || 0;
  const legacyCoins = Number(localStorage.getItem(LEGACY_COINS_KEY)) || 0;
  let legacySettings = null;
  try {
    legacySettings = JSON.parse(localStorage.getItem(LEGACY_SETTINGS_KEY) || 'null');
  } catch {
    legacySettings = null;
  }

  return {
    version: 3,
    playerId: `plr_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`,
    username: 'Racer',
    avatar: '🏎️',
    friendCode: generateCode('SH', 6),
    coins: Math.max(1500, Math.floor(legacyCoins)),
    xp: 0,
    level: 1,
    totalRaces: 0,
    raceWins: 0,
    raceLosses: 0,
    bestDragTimeSec: 0,
    totalDistanceM: 0,
    bestSpeedKmh: 0,
    bestScore: Math.floor(legacyBest),
    unlockedCars: ['suzuki_swift'],
    selectedCarId: 'suzuki_swift',
    carCustomizations: {},
    unlockedMaps: ['india'],
    selectedMapId: 'india',
    completedCareer: [],
    achievements: [],
    claimedRewardIds: [],
    dailyLogin: { streak: 0, lastClaimDate: '' },
    dailyMissionsDate: '',
    dailyMissions: [],
    hasCustomized: false,
    settings: {
      ...DEFAULT_SETTINGS,
      graphics: detectRecommendedGraphics(),
      ...(legacySettings || {}),
    },
  };
}

function ensureDailyMissions(data) {
  const today = todayIso();
  if (data.dailyMissionsDate === today && Array.isArray(data.dailyMissions) && data.dailyMissions.length > 0) {
    return;
  }
  data.dailyMissionsDate = today;
  data.dailyMissions = DAILY_MISSION_TEMPLATES.map((t) => ({
    id: t.id,
    label: t.label,
    type: t.type,
    target: t.target,
    reward: t.reward,
    progress: 0,
    claimed: false,
  }));
}

export function createSaveManager() {
  const fresh = createFreshSave();
  let data;
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    const parsed = raw ? JSON.parse(raw) : null;
    data = parsed && typeof parsed === 'object' ? { ...fresh, ...parsed } : fresh;
  } catch {
    data = fresh;
  }

  // Defensive schema sanitization against corrupted/tampered localStorage values
  const safeNum = (v, min, fallback) => {
    const n = Number(v);
    return Number.isFinite(n) ? Math.max(min, Math.floor(n)) : fallback;
  };
  const safeUnit = (v, fallback) => {
    const n = Number(v);
    return Number.isFinite(n) ? Math.max(0, Math.min(1, n)) : fallback;
  };

  data.coins = safeNum(data.coins, 0, fresh.coins);
  data.xp = safeNum(data.xp, 0, 0);
  data.level = safeNum(data.level, 1, 1);
  data.totalRaces = safeNum(data.totalRaces, 0, 0);
  data.raceWins = safeNum(data.raceWins, 0, 0);
  data.raceLosses = safeNum(data.raceLosses, 0, 0);
  data.bestDragTimeSec = Number.isFinite(Number(data.bestDragTimeSec)) && Number(data.bestDragTimeSec) > 0 ? Number(data.bestDragTimeSec) : 0;
  data.totalDistanceM = safeNum(data.totalDistanceM, 0, 0);
  data.bestSpeedKmh = safeNum(data.bestSpeedKmh, 0, 0);
  data.bestScore = safeNum(data.bestScore, 0, 0);
  data.hasCustomized = Boolean(data.hasCustomized);
  if (typeof data.playerId !== 'string' || !data.playerId) data.playerId = fresh.playerId;
  if (typeof data.username !== 'string' || !data.username.trim()) data.username = 'Racer';
  if (typeof data.avatar !== 'string' || !data.avatar) data.avatar = '🏎️';
  if (typeof data.friendCode !== 'string' || !/^SH-[A-Z0-9]{6}$/.test(data.friendCode)) data.friendCode = fresh.friendCode;
  if (!Array.isArray(data.claimedRewardIds)) data.claimedRewardIds = [];

  if (!data.dailyLogin || typeof data.dailyLogin !== 'object') {
    data.dailyLogin = { streak: 0, lastClaimDate: '' };
  } else {
    data.dailyLogin = {
      streak: safeNum(data.dailyLogin.streak, 0, 0),
      lastClaimDate: typeof data.dailyLogin.lastClaimDate === 'string' ? data.dailyLogin.lastClaimDate : '',
    };
  }

  const rawSettings = data.settings && typeof data.settings === 'object' ? data.settings : {};
  data.settings = {
    graphics: ['low', 'medium', 'high'].includes(rawSettings.graphics) ? rawSettings.graphics : fresh.settings.graphics,
    masterVolume: safeUnit(rawSettings.masterVolume, fresh.settings.masterVolume),
    sfxVolume: safeUnit(rawSettings.sfxVolume, fresh.settings.sfxVolume),
    musicVolume: safeUnit(rawSettings.musicVolume, fresh.settings.musicVolume),
    muted: Boolean(rawSettings.muted),
  };

  // Ensure arrays & starter ownership remain valid
  if (!Array.isArray(data.unlockedCars) || !data.unlockedCars.includes('suzuki_swift')) {
    data.unlockedCars = ['suzuki_swift', ...(Array.isArray(data.unlockedCars) ? data.unlockedCars : [])];
  }
  if (!data.unlockedCars.includes(data.selectedCarId)) {
    data.selectedCarId = data.unlockedCars[0];
  }
  if (!Array.isArray(data.unlockedMaps) || !data.unlockedMaps.includes('india')) {
    data.unlockedMaps = ['india', ...(Array.isArray(data.unlockedMaps) ? data.unlockedMaps : [])];
  }
  if (!data.unlockedMaps.includes(data.selectedMapId)) {
    data.selectedMapId = data.unlockedMaps[0];
  }
  if (!data.carCustomizations || typeof data.carCustomizations !== 'object') {
    data.carCustomizations = {};
  }
  if (!Array.isArray(data.completedCareer)) data.completedCareer = [];
  if (!Array.isArray(data.achievements)) data.achievements = [];
  if (!Array.isArray(data.dailyMissions)) data.dailyMissions = [];
  // Remove obsolete Drift properties from legacy saves cleanly while preserving all other progress
  delete data.totalDriftScore;
  delete data.bestDriftScore;
  delete data.driftLeaderboard;
  // Refresh daily mission list if old save still had a drift mission
  if (data.dailyMissions.some((m) => m.type === 'drift')) {
    data.dailyMissionsDate = '';
  }

  ensureDailyMissions(data);

  function persist() {
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(data));
    } catch {
      // Ignore quota / private browsing errors
    }
  }

  function xpForNextLevel(lvl) {
    return 400 + (lvl - 1) * 280;
  }

  function addXp(amount) {
    data.xp += Math.max(0, Math.floor(amount));
    while (data.xp >= xpForNextLevel(data.level)) {
      data.xp -= xpForNextLevel(data.level);
      data.level += 1;
      data.coins += 250 + data.level * 100; // Level-up bonus coins!
    }
  }

  function checkAchievements() {
    const newlyUnlocked = [];
    const unlock = (id) => {
      if (data.achievements.includes(id)) return;
      const def = ACHIEVEMENTS.find((a) => a.id === id);
      if (!def) return;
      data.achievements.push(id);
      data.coins += def.reward;
      newlyUnlocked.push(def);
    };

    if (data.totalRaces >= 1) unlock('first_race');
    if (data.bestSpeedKmh >= 200) unlock('speed_200');
    if (data.bestSpeedKmh >= 320) unlock('speed_320');
    if (data.raceWins >= 1) unlock('drag_win');
    if (data.raceWins >= 5) unlock('drag_5');
    if (data.unlockedCars.length >= 3) unlock('collector_3');
    if (data.unlockedCars.length >= 8) unlock('collector_8');
    if (data.unlockedMaps.length >= 3) unlock('map_3');
    if (data.totalDistanceM >= 10000) unlock('dist_10k');
    if (data.hasCustomized) unlock('customizer');
    if (data.completedCareer.length >= 4) unlock('career_4');

    const hasLvl3 = Object.values(data.carCustomizations).some((c) =>
      Object.values(c.upgrades || {}).some((lvl) => lvl >= 3)
    );
    if (hasLvl3) unlock('upgrader');

    return newlyUnlocked;
  }

  function advanceMission(type, delta) {
    ensureDailyMissions(data);
    for (const m of data.dailyMissions) {
      if (m.type === type && !m.claimed) {
        m.progress = Math.min(m.target, m.progress + delta);
      }
    }
  }

  function getCarCustomization(carId) {
    const car = getCarById(carId);
    const defaults = getDefaultCustomization(car);
    const saved = data.carCustomizations[carId];
    if (!saved) return defaults;
    return {
      ...defaults,
      ...saved,
      upgrades: {
        ...defaults.upgrades,
        ...(saved.upgrades || {}),
      },
    };
  }

  persist();

  return {
    get data() {
      return data;
    },

    getXpTarget() {
      return xpForNextLevel(data.level);
    },

    getSelectedCar() {
      return getCarById(data.selectedCarId);
    },

    getSelectedMap() {
      return getMapById(data.selectedMapId);
    },

    getCarCustomization,

    isCarUnlocked(carId) {
      return data.unlockedCars.includes(carId);
    },

    isMapUnlocked(mapId) {
      return data.unlockedMaps.includes(mapId);
    },

    selectCar(carId) {
      if (!data.unlockedCars.includes(carId)) return false;
      data.selectedCarId = carId;
      persist();
      return true;
    },

    selectMap(mapId) {
      if (!data.unlockedMaps.includes(mapId)) return false;
      data.selectedMapId = mapId;
      persist();
      return true;
    },

    buyCar(carId) {
      const car = CAR_CATALOG.find((c) => c.id === carId);
      if (!car) return { ok: false, reason: 'Car not found.' };
      if (data.unlockedCars.includes(carId)) return { ok: false, reason: 'Already owned.' };
      if (data.coins < car.price) return { ok: false, reason: 'Not enough coins.' };

      data.coins -= car.price;
      data.unlockedCars.push(carId);
      data.selectedCarId = carId;
      const ach = checkAchievements();
      persist();
      return { ok: true, car, achievements: ach };
    },

    buyMap(mapId) {
      const map = MAP_CATALOG.find((m) => m.id === mapId);
      if (!map) return { ok: false, reason: 'Map not found.' };
      if (data.unlockedMaps.includes(mapId)) return { ok: false, reason: 'Already unlocked.' };
      if (data.coins < map.price) return { ok: false, reason: 'Not enough coins.' };

      data.coins -= map.price;
      data.unlockedMaps.push(mapId);
      data.selectedMapId = mapId;
      const ach = checkAchievements();
      persist();
      return { ok: true, map, achievements: ach };
    },

    updateCarVisual(carId, patch) {
      if (!data.unlockedCars.includes(carId)) return false;
      const cur = getCarCustomization(carId);
      data.carCustomizations[carId] = {
        ...cur,
        ...patch,
        upgrades: cur.upgrades,
      };
      data.hasCustomized = true;
      checkAchievements();
      persist();
      return true;
    },

    purchaseUpgrade(carId, upgradeId) {
      if (!data.unlockedCars.includes(carId)) return { ok: false, reason: 'Car locked.' };
      const def = UPGRADE_DEFS.find((u) => u.id === upgradeId);
      if (!def) return { ok: false, reason: 'Invalid upgrade.' };
      const cur = getCarCustomization(carId);
      const lvl = cur.upgrades[upgradeId] || 0;
      if (lvl >= def.maxLevel) return { ok: false, reason: 'Already maxed!' };
      const cost = getUpgradeCost(def, lvl);
      if (data.coins < cost) return { ok: false, reason: 'Not enough coins.' };

      data.coins -= cost;
      cur.upgrades[upgradeId] = lvl + 1;
      data.carCustomizations[carId] = cur;
      const ach = checkAchievements();
      persist();
      return { ok: true, newLevel: lvl + 1, cost, achievements: ach };
    },

    addCoins(amount) {
      data.coins = Math.max(0, data.coins + Math.floor(amount));
      persist();
    },

    recordEndlessRun({ score, distanceM, coinsCollected, maxSpeedKmh }) {
      const s = Math.floor(score);
      const isNewBest = s > data.bestScore;
      if (isNewBest) data.bestScore = s;

      const coinReward = Math.floor(coinsCollected + distanceM * 0.08);
      data.coins += coinReward;
      data.totalRaces += 1;
      data.totalDistanceM += Math.floor(distanceM);
      data.bestSpeedKmh = Math.max(data.bestSpeedKmh, Math.round(maxSpeedKmh));
      addXp(80 + Math.floor(distanceM * 0.08));
      advanceMission('distance', Math.floor(distanceM));
      advanceMission('coins', Math.floor(coinsCollected));
      advanceMission('races', 1);
      const ach = checkAchievements();
      persist();
      return { isNewBest, coinReward, achievements: ach };
    },

    recordDragResult({ won, timeSec, reactionSec, finishSpeedKmh, distanceM, rewardCoins }) {
      data.totalRaces += 1;
      if (won) {
        data.raceWins += 1;
        advanceMission('wins', 1);
      } else {
        data.raceLosses += 1;
      }
      if (distanceM <= 420 && timeSec > 0 && (data.bestDragTimeSec === 0 || timeSec < data.bestDragTimeSec)) {
        data.bestDragTimeSec = Number(timeSec.toFixed(3));
      }
      data.totalDistanceM += Math.floor(distanceM);
      data.bestSpeedKmh = Math.max(data.bestSpeedKmh, Math.round(finishSpeedKmh));
      const earned = won ? rewardCoins : Math.round(rewardCoins * 0.25);
      data.coins += earned;
      addXp(won ? 220 : 80);
      advanceMission('distance', Math.floor(distanceM));
      advanceMission('races', 1);
      const ach = checkAchievements();
      persist();
      return { earned, achievements: ach, timeSec, reactionSec };
    },

    claimServerReward(rewardId, amount) {
      if (!rewardId || data.claimedRewardIds.includes(rewardId)) return false;
      const safeAmt = Math.max(0, Math.min(5000, Math.floor(Number(amount) || 0)));
      if (safeAmt <= 0) return false;
      data.claimedRewardIds.push(rewardId);
      data.claimedRewardIds = data.claimedRewardIds.slice(-100);
      data.coins += safeAmt;
      persist();
      return true;
    },

    updateProfile({ username, avatar }) {
      if (typeof username === 'string') {
        const clean = username.replace(/[^A-Za-z0-9 _-]/g, '').trim().slice(0, 16);
        if (clean) data.username = clean;
      }
      if (typeof avatar === 'string' && avatar.length <= 4) {
        data.avatar = avatar;
      }
      persist();
    },

    completeCareerEvent(eventDef) {
      if (data.completedCareer.includes(eventDef.id)) return { firstTime: false, coins: 0 };
      data.completedCareer.push(eventDef.id);
      data.coins += eventDef.rewardCoins;
      addXp(eventDef.rewardXp);
      const ach = checkAchievements();
      persist();
      return { firstTime: true, coins: eventDef.rewardCoins, achievements: ach };
    },

    canClaimDailyLogin() {
      return data.dailyLogin.lastClaimDate !== todayIso();
    },

    claimDailyLogin() {
      const today = todayIso();
      if (data.dailyLogin.lastClaimDate === today) return { ok: false };
      const streak = (data.dailyLogin.streak % DAILY_REWARDS.length) + 1;
      const reward = DAILY_REWARDS[streak - 1];
      data.dailyLogin.streak = streak;
      data.dailyLogin.lastClaimDate = today;
      data.coins += reward;
      persist();
      return { ok: true, streak, reward };
    },

    claimDailyMission(missionId) {
      ensureDailyMissions(data);
      const m = data.dailyMissions.find((x) => x.id === missionId);
      if (!m || m.claimed || m.progress < m.target) return { ok: false };
      m.claimed = true;
      data.coins += m.reward;
      addXp(120);
      persist();
      return { ok: true, reward: m.reward };
    },

    updateSettings(patch) {
      data.settings = { ...data.settings, ...patch };
      persist();
    },
  };
}
