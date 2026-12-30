// ============================================================================
// drag.js — High-Performance 3D Drag Racing Engine (1/4-Mile & 1/2-Mile)
// Real longitudinal physics: progressive gear ratios, RPM torque curve,
// launch traction surge, Perfect Shift boosts, powerful Nitrous, accurate
// distance/time/speed traps, competitive AI rivals & optional 2P MP mode.
// ============================================================================

import * as THREE from 'three';
import { CAR_CATALOG, getEffectiveCarStats } from './catalog.js';
import { createConfigurableCar } from './cars.js';

// Progressive realistic drag-strip gear ceiling fractions (normalized to 1.0)
function buildGearRatios(numGears) {
  const ratios = [];
  for (let i = 1; i <= numGears; i++) {
    const t = i / numGears;
    ratios.push(0.24 + Math.pow(t, 0.88) * 0.76);
  }
  return ratios;
}

export function createDragMode(scene, textures) {
  const root = new THREE.Group();
  root.visible = false;
  scene.add(root);

  const STRIP_MAX_LEN = 900;

  const stripAsphaltMat = new THREE.MeshStandardMaterial({
    map: textures.asphalt.map.clone(),
    roughness: 0.68,
    metalness: 0.18,
  });
  stripAsphaltMat.map.repeat.set(1, 38);
  stripAsphaltMat.map.needsUpdate = true;

  const stripFloor = new THREE.Mesh(new THREE.PlaneGeometry(15.5, STRIP_MAX_LEN + 120), stripAsphaltMat);
  stripFloor.rotation.x = -Math.PI / 2;
  stripFloor.position.set(0, 0, -STRIP_MAX_LEN / 2 + 20);
  stripFloor.receiveShadow = true;
  root.add(stripFloor);

  const div = new THREE.Mesh(new THREE.PlaneGeometry(0.28, STRIP_MAX_LEN + 100), new THREE.MeshBasicMaterial({ color: 0xffd24d }));
  div.rotation.x = -Math.PI / 2;
  div.position.set(0, 0.02, -STRIP_MAX_LEN / 2 + 20);
  root.add(div);

  const wallMat = new THREE.MeshStandardMaterial({ color: 0xb8bcc2, roughness: 0.84 });
  const standMat = new THREE.MeshStandardMaterial({ color: 0x3b3f4d, roughness: 0.7 });
  const crowdColors = [0xff595e, 0xffca3a, 0x8ac926, 0x1982c4, 0xf8f9fa, 0xff924c];

  // Trackside distance marker boards for exhilarating visual speed perception
  for (let dist = 100; dist <= 800; dist += 100) {
    const c = document.createElement('canvas');
    c.width = 128; c.height = 64;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#14171f'; ctx.fillRect(0, 0, 128, 64);
    ctx.strokeStyle = '#ffaa33'; ctx.lineWidth = 4; ctx.strokeRect(2, 2, 124, 60);
    ctx.fillStyle = '#ffffff'; ctx.font = 'bold 28px system-ui, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(`${dist}M`, 64, 34);
    const mt = new THREE.CanvasTexture(c);
    mt.colorSpace = THREE.SRGBColorSpace;
    for (const side of [-1, 1]) {
      const board = new THREE.Mesh(new THREE.BoxGeometry(0.2, 1.4, 2.8), new THREE.MeshBasicMaterial({ map: mt }));
      board.position.set(side * 8.6, 2.2, -dist);
      root.add(board);
    }
  }

  for (const side of [-1, 1]) {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(0.8, 1.3, STRIP_MAX_LEN + 120), wallMat);
    wall.position.set(side * 8.1, 0.65, -STRIP_MAX_LEN / 2 + 20);
    root.add(wall);

    const grass = new THREE.Mesh(new THREE.PlaneGeometry(110, STRIP_MAX_LEN + 120), new THREE.MeshStandardMaterial({ map: textures.terrain, roughness: 0.96 }));
    grass.rotation.x = -Math.PI / 2;
    grass.position.set(side * 63, -0.05, -STRIP_MAX_LEN / 2 + 20);
    root.add(grass);

    for (let z = 0; z >= -360; z -= 44) {
      const stand = new THREE.Group();
      for (let tier = 0; tier < 4; tier++) {
        const step = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.9, 32), standMat);
        step.position.set(side * (11.5 + tier * 2.1), 0.7 + tier * 1.15, z);
        stand.add(step);
        for (let c = -12; c <= 12; c += 3.2) {
          const fan = new THREE.Mesh(
            new THREE.BoxGeometry(0.65, 0.95, 0.65),
            new THREE.MeshBasicMaterial({ color: crowdColors[Math.abs(Math.floor(z + c + tier)) % crowdColors.length] })
          );
          fan.position.set(side * (11.5 + tier * 2.1), 1.6 + tier * 1.15, z + c);
          stand.add(fan);
        }
      }
      root.add(stand);
    }

    for (let z = -10; z >= -820; z -= 80) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.25, 16, 8), wallMat);
      pole.position.set(side * 22, 8, z);
      root.add(pole);
      const bank = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.4, 3.8), new THREE.MeshBasicMaterial({ color: 0xfff5dc }));
      bank.position.set(side * 20.8, 16, z);
      root.add(bank);
    }
  }

  const startLine = new THREE.Mesh(new THREE.PlaneGeometry(15, 1.4), new THREE.MeshBasicMaterial({ color: 0xffffff }));
  startLine.rotation.x = -Math.PI / 2; startLine.position.set(0, 0.03, 0); root.add(startLine);

  // Christmas Tree Starting Lights
  const treeGroup = new THREE.Group();
  treeGroup.position.set(0, 0, -14);
  const treePole = new THREE.Mesh(new THREE.BoxGeometry(0.38, 4.2, 0.38), new THREE.MeshStandardMaterial({ color: 0x1e2228 }));
  treePole.position.y = 2.1; treeGroup.add(treePole);
  const treeLights = [];
  for (const ls of [{ y: 3.6, color: 0xffd000 }, { y: 2.9, color: 0xff9f00 }, { y: 2.2, color: 0xff6200 }, { y: 1.5, color: 0x22ff66 }]) {
    const mat = new THREE.MeshBasicMaterial({ color: 0x2a2420 });
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 12), mat);
    bulb.position.set(0, ls.y, 0.25); treeGroup.add(bulb);
    treeLights.push({ mat, onColor: ls.color });
  }
  root.add(treeGroup);

  // Overhead Finish Line Banner
  const finishGantry = new THREE.Group();
  for (const side of [-1, 1]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.6, 8.5, 0.6), wallMat);
    leg.position.set(side * 8.2, 4.25, 0); finishGantry.add(leg);
  }
  const fCanvas = document.createElement('canvas');
  fCanvas.width = 512; fCanvas.height = 96;
  const fctx = fCanvas.getContext('2d');
  for (let x = 0; x < 512; x += 32) {
    for (let y = 0; y < 96; y += 32) {
      fctx.fillStyle = ((x + y) / 32) % 2 === 0 ? '#ffffff' : '#111111';
      fctx.fillRect(x, y, 32, 32);
    }
  }
  const fTex = new THREE.CanvasTexture(fCanvas);
  fTex.colorSpace = THREE.SRGBColorSpace;
  const banner = new THREE.Mesh(new THREE.BoxGeometry(16.6, 2.2, 0.35), new THREE.MeshBasicMaterial({ map: fTex }));
  banner.position.set(0, 7.6, 0); finishGantry.add(banner);
  const finishPaint = new THREE.Mesh(new THREE.PlaneGeometry(15, 2.4), new THREE.MeshBasicMaterial({ map: fTex }));
  finishPaint.rotation.x = -Math.PI / 2; finishPaint.position.set(0, 0.03, 0); finishGantry.add(finishPaint);
  root.add(finishGantry);

  // Race state
  let phase = 'idle'; // 'idle' | 'countdown' | 'racing' | 'finished'
  let targetDist = 402.3;
  let difficulty = 'medium';
  let isMultiplayer = false;
  let playerLaneX = -3.2;
  let countdownTimer = 0;
  let raceTimer = 0;
  let lastCountdownStep = -1;
  let reactionTime = null;
  let heldGasBeforeGreen = false;
  let playerZ = 0;
  let playerSpeed = 0;
  let playerGear = 1;
  let gearRatios = buildGearRatios(6);
  let playerRpm = 0.24;
  let redlineHoldTimer = 0;
  let playerNitro = 1.0;
  let playerFinishTime = null;
  let playerFinishSpeed = 0;

  let aiCar = null;
  let aiZ = 0;
  let aiSpeed = 0;
  let aiMaxSpeed = 100;
  let aiAccel = 30;
  let aiFinishTime = null;
  let aiReaction = 0.32;

  let playerStats = null;
  let shiftFlash = '';
  let shiftFlashTimer = 0;
  let launchBoostTimer = 0;

  function setTreeLit(stepIndex) {
    treeLights.forEach((l, i) => {
      l.mat.color.setHex(i === stepIndex ? l.onColor : 0x22201c);
    });
  }

  function clearAiCar() {
    if (aiCar) {
      root.remove(aiCar.root);
      aiCar.dispose();
      aiCar = null;
    }
  }

  return {
    root,
    setVisible(v) { root.visible = v; },

    setupRace({ playerCarSpec, playerCustom, distanceMode, diff, onAudioBeep, multiplayer = false, laneX = -3.2 }) {
      targetDist = distanceMode === 'half' ? 804.7 : 402.3;
      difficulty = diff || 'medium';
      isMultiplayer = Boolean(multiplayer);
      playerLaneX = Number.isFinite(laneX) ? laneX : -3.2;
      finishGantry.position.z = -targetDist;

      playerStats = getEffectiveCarStats(playerCarSpec, playerCustom.upgrades);
      gearRatios = buildGearRatios(playerStats.gears);

      phase = 'countdown';
      countdownTimer = 0;
      lastCountdownStep = -1;
      raceTimer = 0;
      reactionTime = null;
      heldGasBeforeGreen = false;
      playerZ = 0;
      playerSpeed = 0;
      playerGear = 1;
      playerRpm = 0.24;
      redlineHoldTimer = 0;
      playerNitro = 1.0;
      playerFinishTime = null;
      playerFinishSpeed = 0;
      shiftFlash = '';
      shiftFlashTimer = 0;
      launchBoostTimer = 0;
      setTreeLit(-1);

      clearAiCar();
      if (!isMultiplayer) {
        const diffMul = difficulty === 'easy' ? 0.80 : difficulty === 'hard' ? 1.01 : difficulty === 'pro' ? 1.09 : 0.92;
        const aiPool = CAR_CATALOG.filter((c) => Math.abs(c.stats.topSpeedKmh - playerStats.topSpeedKmh * diffMul) < 65);
        const aiSpec = aiPool.length > 0 ? aiPool[Math.floor(Math.random() * aiPool.length)] : CAR_CATALOG[Math.min(CAR_CATALOG.length - 1, 6)];
        aiCar = createConfigurableCar(aiSpec, textures, null);
        aiCar.root.position.set(3.2, 0, 0);
        root.add(aiCar.root);

        aiZ = 0;
        aiSpeed = 0;
        aiFinishTime = null;
        // Competitive supercar-tuned drag AI matched cleanly to upgraded physics
        aiMaxSpeed = Math.min(136, ((playerStats.topSpeedKmh * 1.12) / 3.6) * diffMul);
        aiAccel = (12.0 + playerStats.accel * 0.18) * diffMul;
        aiReaction = difficulty === 'easy' ? 0.56 : difficulty === 'hard' ? 0.24 : difficulty === 'pro' ? 0.16 : 0.36;
      }

      if (onAudioBeep) onAudioBeep('ready');
    },

    shiftUp(onSound, isAutoShift = false) {
      if (!playerStats || phase !== 'racing') return;
      if (playerGear >= playerStats.gears) return;

      if (!isAutoShift && playerRpm >= 0.76 && playerRpm <= 0.95) {
        // Big exhilarating supercar surge on Perfect Shift!
        playerSpeed += 5.4;
        launchBoostTimer = 0.45;
        shiftFlash = 'PERFECT SHIFT!';
        shiftFlashTimer = 0.85;
        if (onSound) onSound('perfect');
      } else if (isAutoShift || playerRpm > 0.95) {
        shiftFlash = isAutoShift ? 'AUTO SHIFT' : 'LATE SHIFT';
        shiftFlashTimer = 0.6;
        if (onSound) onSound('shift');
      } else {
        playerSpeed *= 0.95;
        shiftFlash = 'EARLY SHIFT';
        shiftFlashTimer = 0.65;
        if (onSound) onSound('shift');
      }
      playerGear += 1;
      redlineHoldTimer = 0;
      playerRpm = Math.max(0.38, playerRpm - 0.30);
    },

    shiftDown(onSound) {
      if (!playerStats || phase !== 'racing') return;
      if (playerGear <= 1) return;
      playerGear -= 1;
      redlineHoldTimer = 0;
      playerRpm = Math.min(1, playerRpm + 0.28);
      if (onSound) onSound('shift');
    },

    update(dt, { accel, brake, nitro }, playerCarObj, onAudioBeep) {
      if (phase === 'idle') return null;
      shiftFlashTimer = Math.max(0, shiftFlashTimer - dt);
      launchBoostTimer = Math.max(0, launchBoostTimer - dt);

      if (phase === 'countdown') {
        countdownTimer += dt;
        const step = Math.floor(countdownTimer / 0.80);
        if (step !== lastCountdownStep && step <= 3) {
          lastCountdownStep = step;
          setTreeLit(step);
          if (onAudioBeep) onAudioBeep(step === 3 ? 'go' : 'beep');
          if (step === 3) {
            phase = 'racing';
            heldGasBeforeGreen = Boolean(accel);
            // Pre-revving in the green sweet spot on launch gives a crisp launch grip!
            if (accel && playerRpm >= 0.55 && playerRpm <= 0.92) {
              playerSpeed = 6.5;
              launchBoostTimer = 0.55;
              shiftFlash = 'GREAT LAUNCH!';
              shiftFlashTimer = 0.85;
            }
          }
        }
        playerRpm = accel ? Math.min(0.95, playerRpm + dt * 1.55) : Math.max(0.22, playerRpm - dt * 1.2);
        playerCarObj.root.position.set(playerLaneX, 0, 0);
        playerCarObj.root.rotation.set(0, 0, 0);
        playerCarObj.setBraking(brake);
        playerCarObj.setAccelerating(accel ? 0.6 : 0);
        playerCarObj.setNitroActive(false);
      } else if (phase === 'racing') {
        raceTimer += dt;

        if (reactionTime === null && accel) {
          reactionTime = heldGasBeforeGreen ? 0.22 : Math.max(0.12, raceTimer);
        }

        // Drag-tuned top speed capability (+12% gearing over highway, realistic ceiling)
        const stripTopMs = Math.min(132, (playerStats.topSpeedKmh * 1.12) / 3.6);
        const gearTop = stripTopMs * gearRatios[Math.min(playerGear - 1, gearRatios.length - 1)];
        const gearRatio = playerSpeed / Math.max(1, gearTop);

        const usingNitro = nitro && playerNitro > 0.02;
        if (usingNitro) {
          playerNitro = Math.max(0, playerNitro - dt * 0.24);
        }
        playerCarObj.setNitroActive(usingNitro || launchBoostTimer > 0.1);

        // Powerful supercar drag acceleration curve (upgrades scale meaningfully!)
        const baseAccel = 11.2 + playerStats.accel * 0.19;
        const lowGearLaunch = playerGear === 1 ? 1.28 : playerGear === 2 ? 1.12 : 1.0;
        const torqueBand = gearRatio > 0.97 ? 0.35 : gearRatio > 0.72 ? 1.18 : 0.94;
        const nitroMul = usingNitro ? 1.48 + (playerStats.nitroPower - 1) * 0.65 : 1.0;
        const surgeMul = launchBoostTimer > 0 ? 1.2 : 1.0;

        if (accel || usingNitro) {
          playerSpeed += baseAccel * lowGearLaunch * torqueBand * nitroMul * surgeMul * dt;
        } else if (brake) {
          playerSpeed -= (26 + playerStats.braking * 0.18) * dt;
        } else {
          playerSpeed -= 4.2 * dt;
        }

        const maxAllowed = Math.min(148, gearTop * (usingNitro ? 1.11 : 1.01));
        playerSpeed = Math.max(0, Math.min(maxAllowed, playerSpeed));
        playerRpm = Math.min(1.0, Math.max(0.18, playerSpeed / Math.max(1, gearTop)));

        // Auto-shift fallback if player holds redline > 0.65s so mobile beginners never stall!
        if (accel && gearRatio >= 0.985 && playerGear < playerStats.gears) {
          redlineHoldTimer += dt;
          if (redlineHoldTimer >= 0.65) {
            this.shiftUp(null, true);
          }
        } else {
          redlineHoldTimer = 0;
        }

        // Real physically consistent movement: distance = integral(speed * dt)
        playerZ += playerSpeed * dt;
        playerCarObj.root.position.set(playerLaneX, 0, -playerZ);
        playerCarObj.bodyPivot.rotation.x = accel || usingNitro ? -0.036 : brake ? 0.034 : 0;
        playerCarObj.bodyPivot.position.y = Math.sin(raceTimer * 28) * Math.min(1, playerSpeed / 80) * 0.012;
        playerCarObj.setBraking(brake);
        playerCarObj.setAccelerating(accel || usingNitro ? 1 : 0);
        playerCarObj.updateWheels(playerSpeed * dt, 0);

        // Solo AI rival (disabled during real 2-player online multiplayer!)
        if (!isMultiplayer && raceTimer >= aiReaction) {
          const aiLowGearBoost = aiSpeed < 30 ? 1.25 : 1.0;
          aiSpeed = Math.min(aiMaxSpeed, aiSpeed + aiAccel * aiLowGearBoost * dt);
          aiZ += aiSpeed * dt;
          if (aiCar) {
            aiCar.root.position.set(3.2, 0, -aiZ);
            aiCar.updateWheels(aiSpeed * dt, 0);
          }
        }

        if (playerFinishTime === null && playerZ >= targetDist) {
          playerFinishTime = raceTimer;
          playerFinishSpeed = playerSpeed * 3.6;
        }
        if (!isMultiplayer && aiFinishTime === null && aiZ >= targetDist) {
          aiFinishTime = raceTimer;
        }

        if (playerFinishTime !== null) {
          phase = 'finished';
          if (isMultiplayer) {
            return {
              finished: true,
              multiplayer: true,
              timeSec: playerFinishTime,
              reactionSec: reactionTime || 0.35,
              finishSpeedKmh: playerFinishSpeed,
              distanceM: targetDist,
            };
          }
          const won = aiFinishTime === null || playerFinishTime <= aiFinishTime;
          const distBonus = targetDist > 500 ? 1.45 : 1.0;
          const diffReward = difficulty === 'easy' ? 750 : difficulty === 'hard' ? 1600 : difficulty === 'pro' ? 2800 : 1100;
          return {
            finished: true,
            won,
            timeSec: playerFinishTime,
            aiTimeSec: aiFinishTime || playerFinishTime + Math.max(0.15, (targetDist - aiZ) / Math.max(12, aiSpeed)),
            reactionSec: reactionTime || 0.35,
            finishSpeedKmh: playerFinishSpeed,
            distanceM: targetDist,
            rewardCoins: Math.round(diffReward * distBonus),
          };
        }
      }

      return null;
    },

    getTelemetry() {
      const countdownDisplay =
        phase === 'countdown' ? Math.max(1, 3 - Math.floor(countdownTimer / 0.80)) :
        phase === 'racing' && raceTimer < 0.7 ? 'GO!' : '';

      return {
        phase,
        countdownDisplay,
        raceTimer,
        speedKmh: playerSpeed * 3.6,
        gear: playerGear,
        maxGears: playerStats ? playerStats.gears : 6,
        rpm: playerRpm,
        nitro: playerNitro,
        playerProgress: Math.min(1, playerZ / targetDist),
        aiProgress: Math.min(1, aiZ / targetDist),
        playerZ,
        shiftFlash: shiftFlashTimer > 0 ? shiftFlash : '',
      };
    },

    applyEnvironment(envState, weatherQuality = 'medium') {
      const wet = envState.wetness || 0;
      const allowReflections = weatherQuality !== 'low';
      stripAsphaltMat.roughness = allowReflections ? (0.68 - wet * 0.44) : (0.68 - wet * 0.14);
      stripAsphaltMat.metalness = allowReflections ? (0.18 + wet * 0.40) : (0.18 + wet * 0.08);
      if (aiCar && aiCar.setHeadlightsPower) {
        aiCar.setHeadlightsPower(envState.headlights || 0);
        aiCar.setBeamsVisible((envState.headlights || 0) > 0.35);
      }
    },

    cleanup() {
      clearAiCar();
      phase = 'idle';
      setTreeLit(-1);
      shiftFlash = '';
      shiftFlashTimer = 0;
      launchBoostTimer = 0;
    },
  };
}
