// ============================================================================
// game.js — Unified AAA 3D Racing Engine Orchestrator
// Coordinates: Main Showroom, Garage (19 Cars), Customization Workshop,
//              World Maps (8 Locations), Endless Highway, Career Mode,
//              Drag Racing (1/4 & 1/2 Mile) & Real Friends Online Multiplayer!
// ============================================================================

import * as THREE from 'three';
import { CONFIG, resolveGraphicsConfig } from './config.js';
import { getCarById, getEffectiveCarStats, getMapById } from './catalog.js';
import { createSaveManager } from './storage.js';
import { createTextureLibrary } from './textures.js';
import { createSceneContext, getResponsiveFov } from './scene.js';
import { createConfigurableCar } from './cars.js';
import { createHighwayWorld } from './world.js';
import { createTrafficAndCoins } from './traffic.js';
import { createEffectsSystem } from './effects.js';
import { createAudioEngine } from './audio.js';
import { createDragMode } from './drag.js';
import { createMultiplayerClient } from './multiplayer.js';
import { createUIController } from './ui.js';
import { createAdMobService } from './ads.js';
import { DEFAULT_START_HOUR, createEnvironmentAnchor, evaluateEnvironment } from './environment.js';

// Module-level guard so Android hardware back-button is never registered twice
let backButtonRegistered = false;

export function createHighwayGame(container) {
  const save = createSaveManager();
  let preset = resolveGraphicsConfig(save.data.settings);
  const autoTierOrder = ['low', 'medium', 'high', 'ultra'];
  let autoActiveTier = preset.id;
  let lastRenderAt = 0;
  let lastAutoSwitchAt = 0;
  const frameTimeBuf = [];
  const FRAME_BUF_MAX = 120;
  let slowAccumSec = 0;
  let fastAccumSec = 0;

  const textures = createTextureLibrary(preset.anisotropy);
  const sceneCtx = createSceneContext(container, preset);
  const { scene, camera, sunLight } = sceneCtx;

  const initialMap = save.getSelectedMap();
  sceneCtx.applyMapTheme(initialMap);

  const world = createHighwayWorld(scene, textures, preset, initialMap);
  const trafficSystem = createTrafficAndCoins(scene, textures);
  trafficSystem.setMaxActive(preset.maxTraffic);
  const effects = createEffectsSystem(scene, textures);
  effects.setWindEnabled(preset.windStreaks);
  const dragMode = createDragMode(scene, textures);
  const audio = createAudioEngine(save.data.settings);

  // Non-blocking rewarded-only Google AdMob service (test IDs only, UMP consent, Android-only)
  let adAudioRestoreMute = null;
  const ads = createAdMobService({
    save,
    onFullScreenAdStateChange(isOpen) {
      if (isOpen) {
        adAudioRestoreMute = save.data.settings.muted;
        audio.updateSettings({ ...save.data.settings, muted: true });
      } else if (adAudioRestoreMute !== null) {
        audio.updateSettings({ ...save.data.settings, muted: adAudioRestoreMute });
        adAudioRestoreMute = null;
      }
    },
  });

  // Real opponent 3D vehicle + overhead username nameplate (used ONLY in live 2P multiplayer)
  let opponentCar = null;
  let opponentLabel = null;
  let isMpRace = false;
  let mpRaceMode = 'normal';
  let mpLastSend = 0;

  function makeNameplateSprite(name) {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 64;
    const ctx = c.getContext('2d');
    ctx.fillStyle = 'rgba(14,12,26,0.82)';
    ctx.fillRect(8, 10, 240, 44);
    ctx.strokeStyle = '#3ee6ff'; ctx.lineWidth = 3;
    ctx.strokeRect(8, 10, 240, 44);
    ctx.fillStyle = '#ffffff'; ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(String(name || 'RIVAL').slice(0, 14), 128, 32);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false }));
    sp.scale.set(2.8, 0.7, 1);
    sp.position.set(0, 2.25, 0);
    return sp;
  }

  function clearOpponent() {
    if (opponentCar) {
      scene.remove(opponentCar.root);
      opponentCar.dispose();
      opponentCar = null;
      opponentLabel = null;
    }
  }

  function mountOpponent(opponentInfo) {
    clearOpponent();
    const spec = getCarById(opponentInfo?.carId || 'suzuki_swift');
    opponentCar = createConfigurableCar(spec, textures, null);
    opponentLabel = makeNameplateSprite(opponentInfo?.username || 'RIVAL');
    opponentCar.root.add(opponentLabel);
    opponentCar.root.position.set(3.2, 0, 0);
    scene.add(opponentCar.root);
  }

  const mp = createMultiplayerClient({
    save,
    onEvent(type, payload) {
      if (type === 'status' || type === 'room') {
        ui.renderMpModal();
      } else if (type === 'room_closed') {
        isMpRace = false;
        clearOpponent();
        ui.showMpError(payload.reason || 'Room closed.');
        ui.openMpModal();
      } else if (type === 'error') {
        ui.showMpError(payload.message || 'Multiplayer error');
        ui.showGlobalToast(payload.message || 'Multiplayer error');
      } else if (type === 'countdown' && payload.room) {
        const me = payload.room.players.find((p) => p.playerId === save.data.playerId);
        const opp = payload.room.players.find((p) => p.playerId !== save.data.playerId);
        const myLaneX = Number.isFinite(me?.laneX) ? me.laneX : -3.2;
        const oppLaneX = Number.isFinite(opp?.laneX) ? opp.laneX : -myLaneX;
        ui.hideMpModal();
        isMpRace = true;
        mpRaceMode = 'drag';
        mountOpponent(opp);
        opponentCar.root.position.set(oppLaneX, 0, 0);
        mp.resetOpponent(oppLaneX);
        startDrag({ distanceMode: payload.room.distanceMode, difficulty: 'medium', mapId: payload.room.mapId, multiplayer: true, laneX: myLaneX });
      } else if (type === 'opponent_left') {
        ui.showGlobalToast(payload.reason || 'Opponent disconnected!');
        clearOpponent();
      } else if (type === 'race_results') {
        clearInputs();
        playerCar.setNitroActive(false);
        clearOpponent();
        const rewarded = save.claimServerReward(payload.rewardId, payload.coinsAwarded);
        state = 'results';
        pausedFrom = 'mp_drag';
        audio.updateDriveAudio({ active: false, speedRatio: 0, accelerating: false, braking: false, steeringHard: false });
        audio.setMusicActive(false);
        if (payload.won) audio.playPurchase();
        const s = payload.standings || [];
        const p1 = s[0];
        const p2 = s[1];
        ui.showResults({
          title: payload.won ? 'YOU WIN!' : 'RUNNER UP',
          subtitle: `Winner: ${payload.winnerName} · Runner-up: ${payload.runnerUpName}${rewarded ? ` · +★${payload.coinsAwarded}` : ''}`,
          isWin: payload.won,
          primaryLabel: 'PLAY AGAIN',
          secondaryLabel: 'EXIT ROOM',
          stats: [
            [p1 ? `#1 ${p1.username}` : 'PLAYER 1', p1?.finishTimeSec ? `${p1.finishTimeSec.toFixed(2)}s` : 'DNF'],
            [p2 ? `#2 ${p2.username}` : 'PLAYER 2', p2?.finishTimeSec ? `${p2.finishTimeSec.toFixed(2)}s` : 'DNF'],
            ['FINISH SPD', `${Math.round((s.find((x) => x.playerId === save.data.playerId)?.finishSpeedKmh) || 0)} km/h`],
            ['DISTANCE', payload.distanceMode === 'half' ? '1/2 MILE' : '1/4 MILE'],
          ],
        });
      }
    },
  });

  // Active 3D player car (dynamically swapped when previewing/equipping any of the 19 cars!)
  let playerCar = null;
  let activeCarSpec = save.getSelectedCar();
  let effectiveStats = getEffectiveCarStats(activeCarSpec, save.getCarCustomization(activeCarSpec.id).upgrades);

  function mountCar(carId) {
    const spec = getCarById(carId);
    const cust = save.getCarCustomization(spec.id);
    if (playerCar) {
      scene.remove(playerCar.root);
      playerCar.dispose();
    }
    activeCarSpec = spec;
    effectiveStats = getEffectiveCarStats(spec, cust.upgrades);
    playerCar = createConfigurableCar(spec, textures, cust);
    playerCar.setBeamsVisible(preset.headlightBeams);
    scene.add(playerCar.root);
    audio.setEngineProfile(spec.sound);
  }
  mountCar(save.data.selectedCarId);

  // Mode / State Machine
  let state = 'menu'; // 'menu' | 'garage' | 'workshop' | 'maps' | 'endless' | 'drag' | 'paused' | 'results'
  let pausedFrom = 'endless';
  let activeCareerEvent = null;
  let lastDragOpts = { distanceMode: 'quarter', difficulty: 'medium' };

  // Single-player deterministic Day/Night & Weather clock anchor (24 real min = 24 game hrs)
  let spEnvAnchor = createEnvironmentAnchor(DEFAULT_START_HOUR);
  let activeEnvState = evaluateEnvironment({
    mapDef: initialMap,
    elapsedRealSec: 0,
    startHour: spEnvAnchor.startHour,
    weatherSeed: spEnvAnchor.weatherSeed,
    dynamicDayNight: Boolean(save.data.settings.dynamicDayNight),
    dynamicWeather: Boolean(save.data.settings.dynamicWeather),
  });
  let currentGripFactor = 1.0;
  let lastClockUiUpdate = 0;

  // Runtime stats
  let elapsed = 0;
  let lastFrameTime = performance.now();
  let rafId = 0;
  let playerX = 0;
  let lateralVel = 0;
  let steerVisual = 0;
  let speed = CONFIG.PLAYER.START_SPEED;
  let maxSpeedHit = 0;
  let distance = 0;
  let score = 0;
  let runCoins = 0;
  let nitro = 1.0;
  let scrapeCooldown = 0;
  let camShake = 0;
  let crashSpin = 0;

  // Showroom camera orbit & zoom state + studio turntable pedestal
  let orbitAngle = 0.68;
  let orbitRadius = 5.8;
  let orbitHeight = 1.95;
  let orbitAutoRotate = true;
  let isDragging = false;
  let dragLastX = 0;
  const camPos = new THREE.Vector3(4.2, 2.2, 5.2);
  const camLook = new THREE.Vector3(0, 0.75, 0);

  const showroomGroup = new THREE.Group();
  const turntable = new THREE.Mesh(
    new THREE.CylinderGeometry(3.25, 3.45, 0.08, 48),
    new THREE.MeshStandardMaterial({ color: 0x1e222e, metalness: 0.74, roughness: 0.22 })
  );
  turntable.position.y = -0.04;
  turntable.receiveShadow = true;
  showroomGroup.add(turntable);
  const turntableRing = new THREE.Mesh(
    new THREE.TorusGeometry(3.28, 0.045, 10, 64),
    new THREE.MeshBasicMaterial({ color: 0xffaa44 })
  );
  turntableRing.rotation.x = Math.PI / 2;
  turntableRing.position.y = 0.02;
  showroomGroup.add(turntableRing);
  const showroomKey = new THREE.PointLight(0xffffff, 2.8, 16);
  showroomKey.position.set(3.5, 4.5, 4.0);
  showroomGroup.add(showroomKey);
  const showroomFill = new THREE.PointLight(0xb8d8ff, 1.8, 14);
  showroomFill.position.set(-4.0, 3.2, -3.5);
  showroomGroup.add(showroomFill);
  showroomGroup.visible = false;
  scene.add(showroomGroup);

  const input = {
    keys: { left: false, right: false, accel: false, brake: false, nitro: false },
    touch: { left: false, right: false, accel: false, brake: false, nitro: false },
  };

  function activeInputs() {
    return {
      left: input.keys.left || input.touch.left,
      right: input.keys.right || input.touch.right,
      accel: input.keys.accel || input.touch.accel,
      brake: input.keys.brake || input.touch.brake,
      nitro: input.keys.nitro || input.touch.nitro,
    };
  }

  function clearInputs() {
    for (const k of Object.keys(input.keys)) {
      input.keys[k] = false;
      input.touch[k] = false;
    }
    ui.clearTouchPressed();
  }

  function cleanupRaceState({ clearTraffic = true } = {}) {
    clearInputs();
    effects.reset();
    if (clearTraffic) trafficSystem.reset();
    dragMode.cleanup();
    camShake = 0;
    crashSpin = 0;
    lateralVel = 0;
    steerVisual = 0;
    scrapeCooldown = 0;
    if (playerCar) {
      playerCar.root.position.set(0, 0, 0);
      playerCar.root.rotation.set(0, 0, 0);
      playerCar.bodyPivot.position.set(0, 0, 0);
      playerCar.bodyPivot.rotation.set(0, 0, 0);
      playerCar.setBraking(false);
      playerCar.setAccelerating(0);
      playerCar.setNitroActive(false);
    }
    audio.setRainIntensity(0);
    if (typeof ui !== 'undefined' && ui) ui.clearTransientUI();
  }

  function applyLiveEnvironment(mapDef, nowMs, { weatherX = 0, weatherZ = 0, weatherSpeed = 0, isRacing = false, dt = 0.016, isDrag = false } = {}) {
    const mpAnchor = isMpRace ? mp.getEnvironmentAnchor() : null;
    const useMp = Boolean(mpAnchor);
    const elapsedRealSec = useMp
      ? mpAnchor.elapsedRealSec
      : Math.max(0, (nowMs - spEnvAnchor.epochMs) / 1000);
    const startHour = useMp ? mpAnchor.startHour : spEnvAnchor.startHour;
    const weatherSeed = useMp ? mpAnchor.weatherSeed : spEnvAnchor.weatherSeed;
    const dynamicDayNight = useMp ? Boolean(mpAnchor.dynamicDayNight) : Boolean(save.data.settings.dynamicDayNight);
    const dynamicWeather = useMp ? Boolean(mpAnchor.dynamicWeather) : Boolean(save.data.settings.dynamicWeather);
    const weatherQuality = save.data.settings.weatherQuality || 'medium';

    activeEnvState = evaluateEnvironment({
      mapDef,
      elapsedRealSec,
      startHour,
      weatherSeed,
      dynamicDayNight,
      dynamicWeather,
    });
    activeEnvState.inTunnel = !isDrag && world.isCameraInTunnel(camera.position.z);
    currentGripFactor = activeEnvState.gripFactor;

    sceneCtx.applyEnvironment(activeEnvState, preset, weatherQuality);
    if (isDrag) {
      sunLight.position.z = activeEnvState.sunDir.z + weatherZ;
      sunLight.target.position.set(0, 0, weatherZ);
      dragMode.applyEnvironment(activeEnvState, weatherQuality);
    } else {
      world.applyEnvironment(activeEnvState, weatherQuality);
    }

    // Keep close-up menu/showroom orbit clean without blinding headlight cone sprites clipping the car!
    const isShowroomOrMenu = ['menu', 'garage', 'workshop', 'maps'].includes(state);
    const beamsOn = !isShowroomOrMenu && preset.headlightBeams && activeEnvState.headlights > 0.45;
    playerCar.setBeamsVisible(beamsOn);
    playerCar.setHeadlightsPower(activeEnvState.headlights);
    trafficSystem.setHeadlightsPower(activeEnvState.headlights);
    if (opponentCar && opponentCar.setHeadlightsPower) {
      opponentCar.setHeadlightsPower(activeEnvState.headlights);
      opponentCar.setBeamsVisible(beamsOn);
    }

    sceneCtx.updateSky(elapsed, weatherX, weatherZ, weatherSpeed, dt);

    const rainAmt = isRacing && !activeEnvState.isSnowMap ? activeEnvState.rainIntensity : 0;
    audio.setRainIntensity(rainAmt);

    // Lightweight CSS windshield droplets only when actively racing on HIGH weather quality
    const showDrops = isRacing && !activeEnvState.isSnowMap && weatherQuality === 'high' && activeEnvState.rainIntensity > 0.08;
    ui.setRainOverlay(showDrops ? Math.min(0.88, activeEnvState.rainIntensity * 0.9) : 0);

    // Throttle HUD clock DOM updates to ~4Hz (zero DOM thrash!)
    if (nowMs - lastClockUiUpdate >= 250) {
      lastClockUiUpdate = nowMs;
      ui.updateClockHUD({
        hudIcon: activeEnvState.hudIcon,
        clockText: activeEnvState.clockText,
        phaseLabel: activeEnvState.phaseLabel,
        weatherLabel: activeEnvState.weather.label,
      });
    }
  }

  function setWorldVisibility(mode) {
    world.setVisible(mode === 'highway');
    dragMode.setVisible(mode === 'drag');
    sceneCtx.horizonGroup.visible = true;
    showroomGroup.visible = false;
    // ALWAYS reset traffic & coins when switching world mode (fixes crashed traffic car lingering on Main Menu!)
    trafficSystem.reset();
  }

  function applyResolvedPreset(nextPreset) {
    preset = nextPreset;
    textures.setAnisotropy(preset.anisotropy);
    sceneCtx.applyGraphicsPreset(preset);
    world.applyPreset(preset);
    trafficSystem.setMaxActive(preset.maxTraffic);
    effects.setWindEnabled(preset.windStreaks);
  }

  function applySettings(patch) {
    const prevGfx = save.data.settings.graphics;
    const prevOpts = JSON.stringify(save.data.settings.gfxOptions || {});
    save.updateSettings(patch);
    audio.updateSettings(save.data.settings);
    const nextOpts = JSON.stringify(save.data.settings.gfxOptions || {});
    if (save.data.settings.graphics !== prevGfx || nextOpts !== prevOpts || 'gfxOptions' in patch) {
      const next = resolveGraphicsConfig(save.data.settings);
      autoActiveTier = next.id;
      slowAccumSec = 0;
      fastAccumSec = 0;
      applyResolvedPreset(next);
    }
    if ('dynamicDayNight' in patch || 'dynamicWeather' in patch || 'weatherQuality' in patch) {
      lastClockUiUpdate = 0;
      applyLiveEnvironment(save.getSelectedMap(), Date.now(), { isRacing: state === 'endless' || state === 'drag', isDrag: state === 'drag' });
    }
  }

  function showShowroomScene(angle = 0.68) {
    cleanupRaceState({ clearTraffic: true });
    setWorldVisibility('highway');
    mountCar(save.data.selectedCarId);
    const map = save.getSelectedMap();
    sceneCtx.applyMapTheme(map);
    world.applyMap(map);
    playerCar.root.position.set(0, 0, 0);
    playerCar.root.rotation.set(0, 0, 0);
    playerCar.bodyPivot.position.set(0, 0, 0);
    playerCar.bodyPivot.rotation.set(0, 0, 0);
    playerCar.setBraking(false);
    playerCar.setAccelerating(0);
    playerCar.setNitroActive(false);
    orbitAutoRotate = true;
    orbitAngle = angle;
    orbitRadius = 6.9;
    orbitHeight = 2.35;
    audio.updateDriveAudio({ active: false, speedRatio: 0, accelerating: false, braking: false, steeringHard: false });
    audio.setMusicActive(false);
    audio.setRainIntensity(0);
    sunLight.target.position.set(0, 0, 0);
    applyLiveEnvironment(map, Date.now(), { isRacing: false });
  }

  function startEndless(overrideMapId = null, multiplayer = false) {
    audio.unlock();
    cleanupRaceState({ clearTraffic: true });
    isMpRace = Boolean(multiplayer);
    if (!isMpRace) clearOpponent();
    const map = overrideMapId ? getMapById(overrideMapId) : save.getSelectedMap();
    activeRaceMap = map;
    previewingMapObj = null;
    sceneCtx.applyMapTheme(map);
    world.applyMap(map);
    setWorldVisibility('highway');
    mountCar(save.data.selectedCarId);

    playerX = 0;
    lateralVel = 0;
    steerVisual = 0;
    speed = CONFIG.PLAYER.START_SPEED;
    maxSpeedHit = speed * 3.6;
    distance = 0;
    score = 0;
    runCoins = 0;
    nitro = 1.0;
    camShake = 0;
    crashSpin = 0;
    scrapeCooldown = 0;

    world.reset();
    trafficSystem.reset();
    effects.reset();
    playerCar.root.position.set(0, 0, 0);
    playerCar.root.rotation.set(0, 0, 0);
    playerCar.bodyPivot.position.set(0, 0, 0);
    playerCar.bodyPivot.rotation.set(0, 0, 0);
    playerCar.setBraking(false);
    playerCar.setNitroActive(false);
    sunLight.target.position.set(0, 0, 0);

    state = 'endless';
    pausedFrom = 'endless';
    lastClockUiUpdate = 0;
    audio.setMusicActive(true);
    ui.showEndlessHUD();
    applyLiveEnvironment(map, Date.now(), { isRacing: true });
  }

  function startDrag(opts) {
    audio.unlock();
    cleanupRaceState({ clearTraffic: true });
    lastDragOpts = opts;
    isMpRace = Boolean(opts.multiplayer);
    if (!isMpRace) clearOpponent();
    const map = opts.mapId ? getMapById(opts.mapId) : save.getSelectedMap();
    activeRaceMap = map;
    previewingMapObj = null;
    sceneCtx.applyMapTheme(map);
    setWorldVisibility('drag');
    mountCar(save.data.selectedCarId);
    effects.reset();

    dragMode.setupRace({
      playerCarSpec: activeCarSpec,
      playerCustom: save.getCarCustomization(activeCarSpec.id),
      distanceMode: opts.distanceMode,
      diff: opts.difficulty,
      multiplayer: isMpRace,
      laneX: opts.laneX ?? -3.2,
      onAudioBeep: (k) => audio.playCountdownBeep(k),
    });

    state = 'drag';
    pausedFrom = 'drag';
    lastClockUiUpdate = 0;
    camPos.set(-3.2, 2.9, 8.2);
    camLook.set(0, 1.0, -18);
    audio.setMusicActive(true);
    ui.showDragHUD();
    applyLiveEnvironment(map, Date.now(), { isRacing: true, isDrag: true });
  }

  function startCareerEvent(ev) {
    activeCareerEvent = ev;
    if (ev.mode === 'endless') startEndless(ev.mapId);
    else if (ev.mode === 'drag') startDrag({ distanceMode: ev.distance, difficulty: ev.difficulty, mapId: ev.mapId });
  }

  let activeRaceMap = initialMap;
  let previewingMapObj = null;

  function pauseGame() {
    if (state !== 'endless' && state !== 'drag') return;
    pausedFrom = state;
    state = 'paused';
    clearInputs();
    audio.updateDriveAudio({ active: false, speedRatio: 0, accelerating: false, braking: false, steeringHard: false });
    audio.setMusicActive(false);
    audio.setRainIntensity(0);
    ui.setRainOverlay(0);
    ui.showPaused();
  }

  function resumeGame() {
    if (state !== 'paused') return;
    state = pausedFrom;
    lastFrameTime = performance.now();
    audio.setMusicActive(true);
    ui.hidePaused();
  }

  function restartCurrentMode() {
    if (pausedFrom === 'mp_drag') {
      isMpRace = false;
      clearOpponent();
      showShowroomScene(0.68);
      state = 'menu';
      ui.openMpModal();
      return;
    }
    if (activeCareerEvent && (pausedFrom === 'endless' || pausedFrom === 'drag')) {
      startCareerEvent(activeCareerEvent);
    } else if (pausedFrom === 'drag') {
      startDrag(lastDragOpts);
    } else {
      startEndless();
    }
  }

  function notifyAchievements(list) {
    if (list && list.length > 0) {
      ui.showGlobalToast(`🏆 Achievement: ${list[0].label} (+★${list[0].reward})`);
    }
  }

  const actions = {
    click: () => audio.playClick(),
    purchase: () => audio.playPurchase(),
    toggleMute: () => applySettings({ muted: !save.data.settings.muted }),
    updateSettings: applySettings,
    previewCar: (carId) => mountCar(carId),
    refreshPlayerCar: () => {
      const cust = save.getCarCustomization(activeCarSpec.id);
      effectiveStats = getEffectiveCarStats(activeCarSpec, cust.upgrades);
      playerCar.applyCustomization(cust);
    },
    previewMap: (mapId) => {
      const map = getMapById(mapId);
      previewingMapObj = map;
      sceneCtx.applyMapTheme(map);
      world.applyMap(map);
    },
    restoreMap: () => {
      previewingMapObj = null;
      const map = save.getSelectedMap();
      sceneCtx.applyMapTheme(map);
      world.applyMap(map);
    },
    goMenu: () => {
      if (mp.room) mp.leaveRoom();
      isMpRace = false;
      clearOpponent();
      activeCareerEvent = null;
      state = 'menu';
      showShowroomScene(0.68);
      ui.showMenu();
    },
    openGarage: () => {
      state = 'garage';
      showShowroomScene(0.85);
      showroomGroup.visible = true;
      orbitAutoRotate = true;
      orbitRadius = 5.6;
      orbitHeight = 1.85;
      ui.showGarage();
    },
    openWorkshop: () => {
      state = 'workshop';
      showShowroomScene(0.95);
      showroomGroup.visible = true;
      orbitAutoRotate = true;
      orbitRadius = 5.4;
      orbitHeight = 1.8;
      ui.showWorkshop();
    },
    openMaps: () => {
      state = 'maps';
      showShowroomScene(0.32);
      showroomGroup.visible = false;
      ui.showMaps();
    },
    setShowroomView: (view) => {
      if (view === 'zoom_in') { orbitRadius = Math.max(3.6, orbitRadius - 0.75); return; }
      if (view === 'zoom_out') { orbitRadius = Math.min(9.5, orbitRadius + 0.75); return; }
      orbitAutoRotate = false;
      if (view === 'front') { orbitAngle = Math.PI; orbitHeight = 1.4; orbitRadius = 5.2; }
      else if (view === 'rear') { orbitAngle = 0; orbitHeight = 1.5; orbitRadius = 5.2; }
      else if (view === 'side') { orbitAngle = Math.PI / 2; orbitHeight = 1.35; orbitRadius = 5.8; }
      else { orbitAngle = 0.78; orbitHeight = 1.85; orbitRadius = 5.6; orbitAutoRotate = true; }
    },
    startEndless: () => { activeCareerEvent = null; startEndless(); },
    startDrag: (opts) => { activeCareerEvent = null; startDrag(opts); },
    startCareerEvent,
    pause: pauseGame,
    resume: resumeGame,
    restart: restartCurrentMode,
    shiftUp: () => dragMode.shiftUp((kind) => audio.playShift(kind === 'perfect')),
    shiftDown: () => dragMode.shiftDown(() => audio.playShift(false)),
  };

  const ui = createUIController({ save, mp, ads, actions, getInputState: () => input });
  ui.showMenu();
  // Pre-connect Socket.IO early so Render wakes up before the player clicks Create Room
  mp.connect();
  // Initialize AdMob consent & preload asynchronously (never blocks Three.js startup!)
  ads.initAsync();

  // Native Android hardware back-button support via Capacitor 8 App plugin.
  // Isolated in try/catch & deferred safely so plugin issues NEVER block Three.js startup.
  // Handles BOTH Promise return (official @capacitor/app wrapper) AND synchronous handle
  // object return (raw window.Capacitor.Plugins.App injected by Android JSExport.java).
  let capBackListener = null;
  function registerAndroidBackButton() {
    try {
      if (backButtonRegistered) return;
      const cap = typeof window !== 'undefined' ? window.Capacitor : null;
      const isCapAndroid = Boolean(
        cap &&
        typeof cap.isNativePlatform === 'function' &&
        cap.isNativePlatform() &&
        typeof cap.getPlatform === 'function' &&
        cap.getPlatform() === 'android'
      );
      if (!isCapAndroid) return;

      const capApp = cap.Plugins?.App;
      if (!capApp || typeof capApp.addListener !== 'function') return;

      backButtonRegistered = true;
      const handleOrPromise = capApp.addListener('backButton', () => {
        if (ui.closeTopModal()) return;
        if (state === 'endless' || state === 'drag') { pauseGame(); return; }
        if (state === 'paused') { resumeGame(); return; }
        if (state === 'workshop') { actions.openGarage(); return; }
        if (state === 'garage' || state === 'maps' || state === 'results') { actions.goMenu(); return; }
        if (typeof capApp.exitApp === 'function') {
          try {
            const exitRes = capApp.exitApp();
            if (exitRes && typeof exitRes.catch === 'function') exitRes.catch(() => {});
          } catch (exitErr) {
            console.warn('[Capacitor] exitApp failed:', exitErr);
          }
        }
      });

      if (handleOrPromise && typeof handleOrPromise.then === 'function') {
        handleOrPromise
          .then((handle) => { capBackListener = handle; })
          .catch((err) => {
            backButtonRegistered = false;
            console.warn('[Capacitor] backButton listener promise rejected:', err);
          });
      } else if (handleOrPromise && typeof handleOrPromise.remove === 'function') {
        capBackListener = handleOrPromise;
      }
    } catch (err) {
      backButtonRegistered = false;
      console.warn('[Capacitor] Back button registration skipped:', err);
    }
  }
  registerAndroidBackButton();

  // Keyboard support across all modes
  window.addEventListener('keydown', (e) => {
    audio.unlock();
    const k = e.code;
    if (k === 'ArrowLeft' || k === 'KeyA') input.keys.left = true;
    else if (k === 'ArrowRight' || k === 'KeyD') input.keys.right = true;
    else if (k === 'ArrowUp' || k === 'KeyW') input.keys.accel = true;
    else if (k === 'ArrowDown' || k === 'KeyS') input.keys.brake = true;
    else if (k === 'Space') {
      input.keys.brake = true;
      e.preventDefault();
    } else if (k === 'KeyN' || k === 'ShiftLeft' || k === 'ShiftRight') {
      input.keys.nitro = true;
    } else if (k === 'KeyE') {
      if (state === 'drag') actions.shiftUp();
    } else if (k === 'KeyQ') {
      if (state === 'drag') actions.shiftDown();
    } else if (k === 'KeyP' || k === 'Escape') {
      if (ui.isSettingsOpen) ui.closeSettings();
      else if (state === 'paused') resumeGame();
      else if (state === 'endless' || state === 'drag') pauseGame();
    } else if (k === 'KeyM') {
      applySettings({ muted: !save.data.settings.muted });
      ui.syncSettingsUI();
    } else if (k === 'Enter' && state === 'results' && !ui.isSettingsOpen) {
      restartCurrentMode();
    }
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(k)) e.preventDefault();
  }, { passive: false });

  window.addEventListener('keyup', (e) => {
    const k = e.code;
    if (k === 'ArrowLeft' || k === 'KeyA') input.keys.left = false;
    else if (k === 'ArrowRight' || k === 'KeyD') input.keys.right = false;
    else if (k === 'ArrowUp' || k === 'KeyW') input.keys.accel = false;
    else if (k === 'ArrowDown' || k === 'KeyS') input.keys.brake = false;
    else if (k === 'Space') { input.keys.brake = false; }
    else if (k === 'KeyN' || k === 'ShiftLeft' || k === 'ShiftRight') input.keys.nitro = false;
  });

  // 360° drag orbit in Menu, Garage, Workshop & World Maps
  const canvas = sceneCtx.renderer.domElement;
  canvas.addEventListener('pointerdown', (e) => {
    audio.unlock();
    if (['menu', 'garage', 'workshop', 'maps'].includes(state)) {
      isDragging = true;
      dragLastX = e.clientX;
    }
  });
  window.addEventListener('pointermove', (e) => {
    if (!isDragging) return;
    orbitAngle -= (e.clientX - dragLastX) * 0.008;
    dragLastX = e.clientX;
  });
  window.addEventListener('pointerup', () => { isDragging = false; });
  canvas.addEventListener('wheel', (e) => {
    if (!['menu', 'garage', 'workshop', 'maps'].includes(state)) return;
    e.preventDefault();
    orbitRadius = Math.max(3.6, Math.min(9.5, orbitRadius + Math.sign(e.deltaY) * 0.45));
  }, { passive: false });

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && (state === 'endless' || state === 'drag')) pauseGame();
  });

  // Main Adaptive 30–60 FPS Render Loop
  function frame(now) {
    rafId = requestAnimationFrame(frame);

    // Optional user FPS cap (30 / 45 / 60)
    const fpsCap = preset.fpsLimit || 60;
    if (fpsCap < 58 && lastRenderAt > 0 && now - lastRenderAt < (1000 / fpsCap) - 1.5) {
      return;
    }
    const rawFrameMs = lastRenderAt > 0 ? Math.min(200, now - lastRenderAt) : 16.67;
    lastRenderAt = now;

    // Record frame times for AUTO adaptive governor & diagnostics
    frameTimeBuf.push(rawFrameMs);
    if (frameTimeBuf.length > FRAME_BUF_MAX) frameTimeBuf.shift();

    const dt = Math.min((now - lastFrameTime) / 1000, 0.05);
    lastFrameTime = now;
    elapsed += dt;

    // AUTO adaptive quality scaling with hysteresis (prevents rapid oscillation!)
    if (save.data.settings.graphics === 'auto' && now - lastAutoSwitchAt > 6000 && frameTimeBuf.length >= 45) {
      const avgMs = frameTimeBuf.reduce((a, b) => a + b, 0) / frameTimeBuf.length;
      const curIdx = autoTierOrder.indexOf(autoActiveTier);
      if (avgMs > 38 && curIdx > 0) {
        slowAccumSec += dt;
        fastAccumSec = 0;
        if (slowAccumSec >= 3.0) {
          slowAccumSec = 0;
          lastAutoSwitchAt = now;
          autoActiveTier = autoTierOrder[curIdx - 1];
          applyResolvedPreset(resolveGraphicsConfig({ ...save.data.settings, graphics: autoActiveTier }));
        }
      } else if (avgMs < 18 && curIdx < autoTierOrder.length - 2) {
        // Conservative AUTO ceiling at 'high' (Ultra reserved for manual selection on capable devices)
        fastAccumSec += dt;
        slowAccumSec = 0;
        if (fastAccumSec >= 8.0) {
          fastAccumSec = 0;
          lastAutoSwitchAt = now;
          autoActiveTier = autoTierOrder[curIdx + 1];
          applyResolvedPreset(resolveGraphicsConfig({ ...save.data.settings, graphics: autoActiveTier }));
        }
      } else {
        slowAccumSec = Math.max(0, slowAccumSec - dt * 0.5);
        fastAccumSec = Math.max(0, fastAccumSec - dt * 0.5);
      }
    }

    if (['menu', 'garage', 'workshop', 'maps'].includes(state)) {
      if (!isDragging && orbitAutoRotate) orbitAngle += dt * (state === 'workshop' ? 0.16 : 0.24);
      const isShowroom = state === 'garage' || state === 'workshop';
      const cruise = state === 'maps' ? 14 : isShowroom ? 0 : 6;
      world.update(cruise * dt);
      // In Workshop slowly sweep the front & steering wheel so user sees live linkage!
      playerCar.updateWheels(cruise * dt, state === 'workshop' ? Math.sin(elapsed * 0.9) * 0.28 : 0);
      playerCar.setAccelerating(isShowroom ? 0 : 0.15);
      playerCar.bodyPivot.position.y = Math.sin(elapsed * 2.2) * 0.008;
      const radius = state === 'maps' ? 9.5 : orbitRadius;
      const height = state === 'maps' ? 4.2 : orbitHeight;
      const offsetX = isShowroom ? -0.65 : 0;

      camPos.lerp(new THREE.Vector3(Math.sin(orbitAngle) * radius + offsetX, height, Math.cos(orbitAngle) * radius), Math.min(1, dt * 6));
      camLook.lerp(new THREE.Vector3(offsetX * 0.4, state === 'maps' ? 1.5 : state === 'menu' ? 0.25 : 0.72, state === 'maps' ? -10 : 0), Math.min(1, dt * 6));
      camera.position.copy(camPos);
      camera.lookAt(camLook);

      const baseFov = getResponsiveFov(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
      if (Math.abs(camera.fov - baseFov) > 0.1) {
        camera.fov += (baseFov - camera.fov) * Math.min(1, dt * 5);
        camera.updateProjectionMatrix();
      }
      applyLiveEnvironment(state === 'maps' && previewingMapObj ? previewingMapObj : save.getSelectedMap(), Date.now(), { weatherX: 0, weatherZ: 0, weatherSpeed: cruise, isRacing: false, dt });
    } else if (state === 'results') {
      // Allow crash flash & sparks to naturally decay during Results screen instead of freezing!
      if (effects.hasActiveParticles()) {
        effects.update(dt, 4, false);
      }
      audio.setRainIntensity(0);
      ui.setRainOverlay(0);
    } else if (state === 'endless') {
      const inp = activeInputs();
      const difficulty = Math.min(1, distance / 2600);
      const maxCarMs = Math.min(105, effectiveStats.topSpeedKmh / 3.6);
      const accelPower = 11 + effectiveStats.accel * 0.14;
      const brakePower = (22 + effectiveStats.braking * 0.22) * (0.65 + 0.35 * currentGripFactor);
      const steerSpeed = (8.5 + effectiveStats.handling * 0.05) * (0.72 + 0.28 * currentGripFactor);

      const usingNitro = inp.nitro && nitro > 0.02;
      if (usingNitro) nitro = Math.max(0, nitro - dt * 0.26);
      else nitro = Math.min(1, nitro + dt * 0.045);

      const floor = Math.min(CONFIG.PLAYER.START_SPEED + 16, CONFIG.PLAYER.START_SPEED + distance * 0.012);
      if (inp.accel || usingNitro) speed += accelPower * (usingNitro ? 1.48 : 1.0) * dt;
      else if (inp.brake) speed -= brakePower * dt;
      else speed += (speed > floor ? -5.0 : 5.5) * dt;
      speed = Math.max(CONFIG.PLAYER.MIN_SPEED, Math.min(maxCarMs * (usingNitro ? 1.1 : 1.0), speed));
      maxSpeedHit = Math.max(maxSpeedHit, speed * 3.6);

      const steerDir = (inp.right ? 1 : 0) - (inp.left ? 1 : 0);
      const latGrip = Math.min(1, dt * (10 * currentGripFactor));
      lateralVel += (steerDir * steerSpeed - lateralVel) * latGrip;
      playerX += lateralVel * dt;
      scrapeCooldown = Math.max(0, scrapeCooldown - dt);
      if (Math.abs(playerX) > CONFIG.ROAD.MAX_PLAYER_X) {
        playerX = Math.sign(playerX) * CONFIG.ROAD.MAX_PLAYER_X;
        lateralVel *= -0.2;
        if (scrapeCooldown <= 0) { effects.emitRailScrape(playerX + Math.sign(playerX) * 1.1, 0.5, 0); scrapeCooldown = 0.09; }
      }

      steerVisual += (steerDir - steerVisual) * Math.min(1, dt * 10);
      playerCar.root.position.set(playerX, 0, 0);
      playerCar.root.rotation.y = -steerVisual * 0.14;
      playerCar.bodyPivot.rotation.z = -steerVisual * 0.055;
      playerCar.bodyPivot.rotation.x = inp.accel || usingNitro ? -0.026 : inp.brake ? 0.036 : 0;
      playerCar.bodyPivot.position.y = Math.sin(elapsed * 18) * 0.011 + Math.sin(elapsed * 37) * 0.005;
      playerCar.setBraking(inp.brake);
      playerCar.setAccelerating(inp.accel ? 1 : 0);
      playerCar.setNitroActive(usingNitro);
      playerCar.updateWheels(speed * dt, -steerVisual * 0.36);

      const step = speed * dt;
      world.update(step);
      distance += step;
      score += step * 0.55 * (1 + difficulty * 0.65);

      const { collidedVehicle, coinsCollected, nearMisses } = trafficSystem.update(
        dt, elapsed, speed, playerX, difficulty, true, playerCar.halfWidth, playerCar.halfLength
      );
      if (coinsCollected > 0) {
        runCoins += coinsCollected * 10;
        score += coinsCollected * CONFIG.COINS.SCORE_BONUS;
        nitro = Math.min(1, nitro + 0.06 * coinsCollected);
        effects.emitCoinSparkle(playerX, 0.9, -1.5);
        audio.playCoin();
      }
      if (nearMisses > 0) {
        score += nearMisses * CONFIG.TRAFFIC.NEAR_MISS_SCORE;
        nitro = Math.min(1, nitro + 0.12);
        audio.playNearMiss();
        camShake = Math.max(camShake, 0.18);
        ui.showToast(`NEAR MISS! +${nearMisses * CONFIG.TRAFFIC.NEAR_MISS_SCORE}`, 'cyan');
      }

      // Check Career goal automatically
      if (activeCareerEvent && activeCareerEvent.mode === 'endless') {
        const hitGoal =
          (activeCareerEvent.goalType === 'distance' && distance >= activeCareerEvent.goal) ||
          (activeCareerEvent.goalType === 'score' && score >= activeCareerEvent.goal);
        if (hitGoal) {
          const ev = activeCareerEvent;
          activeCareerEvent = null;
          const res = save.completeCareerEvent(ev);
          const end = save.recordEndlessRun({ score, distanceM: distance, coinsCollected: runCoins, maxSpeedKmh: maxSpeedHit });
          notifyAchievements([...(res.achievements || []), ...(end.achievements || [])]);
          state = 'results';
          pausedFrom = 'endless';
          clearInputs();
          playerCar.setNitroActive(false);
          audio.playPurchase();
          audio.updateDriveAudio({ active: false, speedRatio: 0, accelerating: false, braking: false, steeringHard: false });
          audio.setMusicActive(false);
          ui.showResults({
            title: 'EVENT CLEARED!',
            subtitle: ev.title,
            isWin: true,
            isNewBest: end.isNewBest,
            stats: [['SCORE', Math.floor(score).toLocaleString()], ['DISTANCE', `${(distance / 1000).toFixed(2)} km`], ['BONUS COINS', `★ ${res.coins + end.coinReward}`], ['TOP SPEED', `${Math.round(maxSpeedHit)} km/h`]],
          });
        }
      }

      // Guard against calling HUD/collision when career event already finished this frame
      if (state === 'endless') {
        // Dynamic chase camera
      const speedRatio = Math.min(1, (speed - CONFIG.PLAYER.MIN_SPEED) / Math.max(10, maxCarMs - CONFIG.PLAYER.MIN_SPEED));
      camPos.x += (playerX * 0.78 + steerVisual * 0.45 - camPos.x) * Math.min(1, dt * 8.5);
      camPos.y += (3.15 + speedRatio * 0.14 - (inp.brake ? 0.12 : 0) - camPos.y) * Math.min(1, dt * 7);
      camPos.z += (7.4 + speedRatio * 0.65 + (inp.accel || usingNitro ? 0.55 : 0) - camPos.z) * Math.min(1, dt * 6);
      camShake = Math.max(0, camShake - dt * 2.8);
      camera.position.set(camPos.x + (Math.random() - 0.5) * camShake * 0.25, camPos.y, camPos.z);
      camLook.lerp(new THREE.Vector3(playerX * 0.6, 1.15, -18), Math.min(1, dt * 10));
      camera.lookAt(camLook);
      camera.rotation.z += -steerVisual * 0.025;
      const baseFov = getResponsiveFov(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
      camera.fov += (baseFov + speedRatio * 12 + (usingNitro ? 5 : 0) - camera.fov) * Math.min(1, dt * 5);
      camera.updateProjectionMatrix();

      sunLight.position.x = activeEnvState.sunDir.x + playerX * 0.35;
      sunLight.target.position.set(playerX, 0, -6);
      audio.updateDriveAudio({ active: true, speedRatio, accelerating: inp.accel, braking: inp.brake, steeringHard: Math.abs(steerVisual) > 0.6, nitro: usingNitro });
      effects.update(dt, speed, true);
      applyLiveEnvironment(activeRaceMap, Date.now(), { weatherX: playerX, weatherZ: 0, weatherSpeed: speed, isRacing: true, dt });
      ui.updateEndlessHUD({ score, distanceKm: distance / 1000, coins: runCoins, speedKmh: speed * 3.6, maxKmh: maxCarMs * 3.6, nitro });

      // Sync live multiplayer opponent & send throttled telemetry (~15 Hz) during Friends Normal Race
      if (isMpRace && opponentCar) {
        if (elapsed - mpLastSend >= 0.065) {
          mpLastSend = elapsed;
          mp.sendTelemetry({ x: playerX, z: -distance, rotY: playerCar.root.rotation.y, speed, progress: Math.min(1, distance / 1500) });
        }
        const opp = mp.getInterpolatedOpponent(dt);
        opponentCar.root.position.set(opp.x, 0, Math.max(-220, Math.min(40, opp.z + distance)));
        opponentCar.root.rotation.y = opp.rotY;
        opponentCar.updateWheels(opp.speed * dt, 0);
      }

      if (collidedVehicle) {
        state = 'results';
        pausedFrom = 'endless';
        clearInputs();
        effects.emitCrash(playerX, 0.2, -1.2);
        audio.playCrash();
        audio.updateDriveAudio({ active: false, speedRatio: 0, accelerating: false, braking: false, steeringHard: false });
        audio.setMusicActive(false);
        const end = save.recordEndlessRun({ score, distanceM: distance, coinsCollected: runCoins, maxSpeedKmh: maxSpeedHit });
        notifyAchievements(end.achievements);
        ui.showResults({
          title: 'CRASHED!',
          subtitle: 'Watch the traffic & try again!',
          isNewBest: end.isNewBest,
          stats: [['SCORE', Math.floor(score).toLocaleString()], ['BEST', save.data.bestScore.toLocaleString()], ['DISTANCE', `${(distance / 1000).toFixed(2)} km`], ['COINS EARNED', `★ ${end.coinReward}`]],
        });
      }
      }
    } else if (state === 'drag') {
      const inp = activeInputs();
      const result = dragMode.update(dt, inp, playerCar, (k) => audio.playCountdownBeep(k));
      const t = dragMode.getTelemetry();
      ui.updateDragHUD(t);

      // Dramatic supercar drag chase camera + FOV speed rush + road motion streaks!
      const pLaneX = playerCar.root.position.x;
      const speedRatio = Math.min(1, t.speedKmh / 420);
      const launchVib = t.phase === 'racing' && (inp.accel || inp.nitro) ? (0.015 + speedRatio * 0.045) : 0;
      const desired = new THREE.Vector3(
        pLaneX + (t.phase === 'countdown' ? (pLaneX < 0 ? -1.8 : 1.8) : (pLaneX < 0 ? 0.45 : -0.45)) + (Math.random() - 0.5) * launchVib,
        t.phase === 'countdown' ? 2.15 : 2.65 + (Math.random() - 0.5) * launchVib * 0.6,
        -t.playerZ + (t.phase === 'countdown' ? 7.2 : 7.0 + speedRatio * 1.1 + (inp.nitro ? 0.6 : 0))
      );
      camPos.lerp(desired, Math.min(1, dt * 10));
      camera.position.copy(camPos);
      camera.lookAt(t.phase === 'countdown' ? 0 : pLaneX * 0.48, 1.0, -t.playerZ - 18);

      const baseFov = getResponsiveFov(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
      camera.fov += (baseFov + speedRatio * 16 + (inp.nitro ? 5.5 : 0) - camera.fov) * Math.min(1, dt * 6);
      camera.updateProjectionMatrix();

      // Sync live multiplayer opponent during Friends Drag Race (uses server-assigned lanes!)
      if (isMpRace && opponentCar && t.phase === 'racing') {
        if (elapsed - mpLastSend >= 0.065) {
          mpLastSend = elapsed;
          mp.sendTelemetry({ z: -t.playerZ, speed: t.speedKmh / 3.6, progress: t.playerProgress });
        }
        const opp = mp.getInterpolatedOpponent(dt);
        opponentCar.root.position.set(opp.laneX, 0, opp.z);
        opponentCar.updateWheels(opp.speed * dt, 0);
      }

      effects.update(dt, t.speedKmh / 3.6, t.phase === 'racing');
      audio.updateDriveAudio({ active: true, speedRatio: Math.min(1, t.speedKmh / 390), accelerating: inp.accel, braking: inp.brake, steeringHard: false, nitro: inp.nitro, rpmOverride: t.rpm });
      applyLiveEnvironment(activeCareerEvent?.mapId ? getMapById(activeCareerEvent.mapId) : (lastDragOpts.mapId ? getMapById(lastDragOpts.mapId) : save.getSelectedMap()), Date.now(), { weatherX: 0, weatherZ: -t.playerZ, weatherSpeed: t.speedKmh / 3.6, isRacing: true, dt, isDrag: true });

      if (result && result.finished) {
        clearInputs();
        playerCar.setNitroActive(false);
        if (result.multiplayer) {
          mp.sendFinish({ finishSpeedKmh: result.finishSpeedKmh, reactionSec: result.reactionSec });
          ui.showToast('FINISHED! Waiting for opponent...', 'cyan');
        } else {
          const saved = save.recordDragResult(result);
          let extraCoins = 0;
          if (result.won && activeCareerEvent && activeCareerEvent.mode === 'drag') {
            const evRes = save.completeCareerEvent(activeCareerEvent);
            extraCoins = evRes.coins;
            activeCareerEvent = null;
          }
          notifyAchievements(saved.achievements);
          state = 'results';
          pausedFrom = 'drag';
          audio.updateDriveAudio({ active: false, speedRatio: 0, accelerating: false, braking: false, steeringHard: false });
          audio.setMusicActive(false);
          if (result.won) audio.playPurchase();
          ui.showResults({
            title: result.won ? 'YOU WIN!' : 'DEFEATED',
            subtitle: result.won ? 'Blistering run down the strip!' : 'Upgrade turbo or hit Perfect Shifts!',
            isWin: result.won,
            stats: [['YOUR TIME', `${result.timeSec.toFixed(2)}s`], ['RIVAL TIME', `${result.aiTimeSec.toFixed(2)}s`], ['REACTION', `${result.reactionSec.toFixed(2)}s`], ['FINISH SPD', `${Math.round(result.finishSpeedKmh)} km/h`], ['REWARD', `★ ${saved.earned + extraCoins}`], ['DISTANCE', result.distanceM > 500 ? '1/2 MILE' : '1/4 MILE']],
          });
        }
      }
    }

    const isShowroomFrame = state === 'garage' || state === 'workshop';
    sceneCtx.renderFrame({
      wetness: activeEnvState?.wetness || 0,
      isShowroom: isShowroomFrame,
      elapsed,
      scrollZ: state === 'drag' ? 0 : world.getScrollZ(),
      hideDuringReflect: state === 'drag' ? null : world.getRoadSurfaces(),
    });
  }

  // Dev-only graphics diagnostic switch (never affects gameplay or multiplayer)
  if (typeof window !== 'undefined') {
    window.__nrGfxDiag = (mode = 'all') => {
      if (mode === 'base') sceneCtx.setDiagnosticOverrides({ postProcess: false, planarReflections: false });
      else if (mode === 'bloom') sceneCtx.setDiagnosticOverrides({ postProcess: true, bloom: 2, volumetric: false, grading: false, planarReflections: false });
      else if (mode === 'volumetric') sceneCtx.setDiagnosticOverrides({ postProcess: true, bloom: 0, volumetric: true, grading: false, planarReflections: false });
      else if (mode === 'grading') sceneCtx.setDiagnosticOverrides({ postProcess: true, bloom: 0, volumetric: false, grading: true, planarReflections: false });
      else if (mode === 'reflections') sceneCtx.setDiagnosticOverrides({ postProcess: false, planarReflections: true });
      else sceneCtx.applyGraphicsPreset(preset);
      return sceneCtx.getRenderStats();
    };
  }

  rafId = requestAnimationFrame(frame);

  return {
    getState: () => state,
    getGraphicsStats() {
      const sorted = [...frameTimeBuf].sort((a, b) => a - b);
      const avgMs = sorted.length ? sorted.reduce((a, b) => a + b, 0) / sorted.length : 0;
      const p99Ms = sorted.length ? sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.99))] : 0;
      return {
        requestedMode: save.data.settings.graphics,
        activePreset: preset.id,
        avgFrameMs: Number(avgMs.toFixed(2)),
        fps: avgMs > 0 ? Number((1000 / avgMs).toFixed(1)) : 0,
        onePercentLowFps: p99Ms > 0 ? Number((1000 / p99Ms).toFixed(1)) : 0,
        ...sceneCtx.getRenderStats(),
      };
    },
    dispose() {
      cancelAnimationFrame(rafId);
      if (capBackListener && typeof capBackListener.remove === 'function') {
        try {
          const rm = capBackListener.remove();
          if (rm && typeof rm.catch === 'function') rm.catch(() => {});
        } catch {}
        capBackListener = null;
      }
      backButtonRegistered = false;
      cleanupRaceState({ clearTraffic: true });
      effects.dispose();
      trafficSystem.dispose();
      dragMode.cleanup();
      clearOpponent();
      ads.dispose();
      mp.dispose();
      playerCar?.dispose();
      audio.dispose();
      textures.dispose();
      sceneCtx.dispose();
    },
  };
}
