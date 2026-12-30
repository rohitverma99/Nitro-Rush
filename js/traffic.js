// ============================================================================
// traffic.js — Pooled Diverse 3D Traffic System, Fair Spawner,
//              Collision / Near-Miss Detection & Collectible 3D Coins
// ============================================================================

import * as THREE from 'three';
import { CONFIG } from './config.js';
import { createTrafficVehicle } from './cars.js';

const VEHICLE_TYPES = ['sedan', 'suv', 'hatchback', 'sedan', 'truck', 'suv', 'hatchback'];

/**
 * Builds a single beveled glowing 3D gold coin mesh.
 */
function createCoinMesh(coinTex, glowTex) {
  const g = new THREE.Group();

  const rimMat = new THREE.MeshStandardMaterial({
    color: 0xffc83b,
    metalness: 0.92,
    roughness: 0.2,
    emissive: 0x8a5100,
    emissiveIntensity: 0.35,
  });
  const faceMat = new THREE.MeshStandardMaterial({
    map: coinTex,
    metalness: 0.72,
    roughness: 0.24,
    emissive: 0x995800,
    emissiveIntensity: 0.28,
  });

  // Standing coin disc facing player camera along Z
  const coinBody = new THREE.Mesh(
    new THREE.CylinderGeometry(CONFIG.COINS.RADIUS, CONFIG.COINS.RADIUS, 0.12, 20),
    [rimMat, faceMat, faceMat]
  );
  coinBody.rotation.x = Math.PI / 2;
  g.add(coinBody);

  // Soft warm golden glow sprite behind the coin so it reads effortlessly at high speed
  const halo = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: glowTex,
      color: 0xffd15c,
      transparent: true,
      opacity: 0.58,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  halo.scale.set(1.85, 1.85, 1);
  g.add(halo);

  return g;
}

/**
 * Creates the pooled Traffic & Collectible Coins manager.
 */
export function createTrafficAndCoins(scene, textures) {
  const lanes = CONFIG.ROAD.LANE_CENTERS;

  // Pre-build reusable pool of 15 varied traffic cars (zero GC stalls on mobile!)
  const trafficPool = [];
  for (let i = 0; i < 15; i++) {
    const type = VEHICLE_TYPES[i % VEHICLE_TYPES.length];
    const vehicle = createTrafficVehicle(type, i, textures);
    vehicle.group.visible = false;
    scene.add(vehicle.group);
    trafficPool.push({
      ...vehicle,
      active: false,
      lane: 1,
      speed: 15,         // m/s forward along -Z
      baseSpeed: 15,
      nearMissAwarded: false,
    });
  }

  // Pre-build reusable pool of 24 collectible gold coins
  const coinPool = [];
  for (let i = 0; i < 24; i++) {
    const mesh = createCoinMesh(textures.coinFace, textures.glow);
    mesh.visible = false;
    scene.add(mesh);
    coinPool.push({
      mesh,
      active: false,
      lane: 1,
      phase: i * 0.45,
    });
  }

  let spawnTimer = 0.8;
  let coinSpawnTimer = 2.0;
  let maxActiveLimit = CONFIG.TRAFFIC.MAX_ACTIVE_MEDIUM;

  function activeTrafficCount() {
    let n = 0;
    for (const v of trafficPool) if (v.active) n++;
    return n;
  }

  function isLaneClearAt(laneIdx, spawnZ, minGap) {
    for (const v of trafficPool) {
      if (!v.active || v.lane !== laneIdx) continue;
      if (Math.abs(v.group.position.z - spawnZ) < minGap) return false;
    }
    return true;
  }

  /**
   * Ensures we never create an impossible wall across all 3 lanes at the same Z band.
   */
  function wouldBlockAllLanes(targetLane, spawnZ) {
    let occupiedOther = 0;
    for (let l = 0; l < 3; l++) {
      if (l === targetLane) continue;
      for (const v of trafficPool) {
        if (v.active && v.lane === l && Math.abs(v.group.position.z - spawnZ) < CONFIG.TRAFFIC.MIN_WAVE_CLEARANCE) {
          occupiedOther++;
          break;
        }
      }
    }
    return occupiedOther >= 2;
  }

  function spawnTrafficCar(difficulty) {
    if (activeTrafficCount() >= maxActiveLimit) return;

    // Shuffle lane order so spawns feel natural & varied
    const laneOrder = [0, 1, 2].sort(() => Math.random() - 0.5);
    const spawnZ = CONFIG.TRAFFIC.SPAWN_Z;

    // Collect inactive vehicles and pick one at random
    const available = trafficPool.filter((v) => !v.active);
    if (available.length === 0) return;

    for (const lane of laneOrder) {
      const gap = CONFIG.TRAFFIC.MIN_LANE_CLEARANCE + Math.random() * 14;
      if (!isLaneClearAt(lane, spawnZ, gap)) continue;
      if (wouldBlockAllLanes(lane, spawnZ)) continue;

      const chosen = available[Math.floor(Math.random() * available.length)];
      chosen.active = true;
      chosen.lane = lane;
      chosen.nearMissAwarded = false;

      // Left lane slightly faster, right lane slightly slower (like a real highway!)
      const laneSpeedBias = lane === 0 ? 4.5 : lane === 1 ? 1.5 : -1.8;
      const typePenalty = chosen.type === 'truck' ? -3.2 : 0;
      const speed = Math.max(
        10.5,
        14.5 + laneSpeedBias + typePenalty + Math.random() * 4.5 + difficulty * 3.8
      );
      chosen.baseSpeed = speed;
      chosen.speed = speed;

      chosen.group.position.set(lanes[lane], 0, spawnZ);
      chosen.group.visible = true;
      return;
    }
  }

  function spawnCoinLine() {
    const inactive = coinPool.filter((c) => !c.active);
    if (inactive.length < 4) return;

    const count = 4 + (Math.random() < 0.45 ? 1 : 0);
    const lane = Math.floor(Math.random() * 3);
    const startZ = CONFIG.COINS.SPAWN_Z;
    const spacing = 4.6;

    // Ensure first coin doesn't spawn directly inside a truck/car
    if (!isLaneClearAt(lane, startZ, 12)) return;

    for (let i = 0; i < count && i < inactive.length; i++) {
      const coin = inactive[i];
      coin.active = true;
      coin.lane = lane;
      coin.mesh.position.set(lanes[lane], CONFIG.COINS.HEIGHT, startZ - i * spacing);
      coin.mesh.visible = true;
    }
  }

  return {
    setMaxActive(max) {
      maxActiveLimit = max;
    },

    setHeadlightsPower(power) {
      const p = Math.max(0, Math.min(1, Number(power) || 0));
      for (const v of trafficPool) {
        if (v.setHeadlightsPower) v.setHeadlightsPower(p);
      }
    },

    reset() {
      for (const v of trafficPool) {
        v.active = false;
        v.group.visible = false;
        v.group.position.set(0, 0, CONFIG.TRAFFIC.DESPAWN_Z + 100);
        v.group.rotation.set(0, 0, 0);
        v.nearMissAwarded = false;
      }
      for (const c of coinPool) {
        c.active = false;
        c.mesh.visible = false;
        c.mesh.position.set(0, CONFIG.COINS.HEIGHT, CONFIG.COINS.DESPAWN_Z + 100);
        c.mesh.rotation.set(0, 0, 0);
      }
      spawnTimer = 0.7;
      coinSpawnTimer = 1.6;
    },

    dispose() {
      const disposedMats = new Set();
      const disposeGroup = (grp) => {
        grp.traverse((o) => {
          if (o.geometry) o.geometry.dispose();
          if (o.material) {
            const mats = Array.isArray(o.material) ? o.material : [o.material];
            for (const m of mats) {
              if (!disposedMats.has(m)) { disposedMats.add(m); m.dispose(); }
            }
          }
        });
        scene.remove(grp);
      };
      for (const v of trafficPool) disposeGroup(v.group);
      for (const c of coinPool) disposeGroup(c.mesh);
    },

    /**
     * Updates traffic movement, coin spinning, spawning, collision & near-misses.
     * Returns { collidedVehicle, coinsCollected, nearMisses }.
     */
    update(dt, elapsed, playerSpeed, playerX, difficulty, spawnEnabled = true, playerHalfW = null, playerHalfL = null) {
      let collidedVehicle = null;
      let coinsCollected = 0;
      let nearMisses = 0;

      // 1. Spawn new traffic & coin lines smoothly according to difficulty (0..1)
      if (spawnEnabled) {
        spawnTimer -= dt;
        if (spawnTimer <= 0) {
          spawnTrafficCar(difficulty);
          const interval =
            CONFIG.TRAFFIC.BASE_SPAWN_INTERVAL -
            (CONFIG.TRAFFIC.BASE_SPAWN_INTERVAL - CONFIG.TRAFFIC.MIN_SPAWN_INTERVAL) * difficulty;
          spawnTimer = Math.max(0.42, interval * (0.8 + Math.random() * 0.45));
        }

        coinSpawnTimer -= dt;
        if (coinSpawnTimer <= 0) {
          spawnCoinLine();
          coinSpawnTimer = 3.2 + Math.random() * 2.4;
        }
      }

      // 2. Same-lane car following safety so traffic never overlaps/merges inside itself
      for (const v of trafficPool) {
        if (!v.active) continue;
        let targetSpeed = v.baseSpeed;
        for (const other of trafficPool) {
          if (!other.active || other === v || other.lane !== v.lane) continue;
          const dz = v.group.position.z - other.group.position.z; // > 0 if other is ahead
          const safeGap = v.halfLength + other.halfLength + 6.5;
          if (dz > 0 && dz < safeGap) {
            targetSpeed = Math.min(targetSpeed, other.speed);
          }
        }
        v.speed += (targetSpeed - v.speed) * Math.min(1, dt * 4);
      }

      // 3. Move traffic, spin wheels, check collisions & near-misses (uses actual car bounds!)
      const pHalfW = (playerHalfW || CONFIG.PLAYER.CAR_WIDTH / 2) - CONFIG.TRAFFIC.HITBOX_FORGIVENESS;
      const pHalfL = (playerHalfL || CONFIG.PLAYER.CAR_LENGTH / 2) - CONFIG.TRAFFIC.HITBOX_FORGIVENESS;

      for (const v of trafficPool) {
        if (!v.active) continue;
        const relSpeed = playerSpeed - v.speed;
        v.group.position.z += relSpeed * dt;
        v.updateWheels(v.speed * dt);

        if (v.group.position.z > CONFIG.TRAFFIC.DESPAWN_Z) {
          v.active = false;
          v.group.visible = false;
          continue;
        }

        if (!spawnEnabled) continue;

        const dx = Math.abs(playerX - v.group.position.x);
        const dz = Math.abs(CONFIG.PLAYER.BASE_Z - v.group.position.z);
        const hitW = pHalfW + v.halfWidth - CONFIG.TRAFFIC.HITBOX_FORGIVENESS;
        const hitL = pHalfL + v.halfLength - CONFIG.TRAFFIC.HITBOX_FORGIVENESS;

        if (dx < hitW && dz < hitL) {
          collidedVehicle = v;
        } else if (
          !v.nearMissAwarded &&
          v.group.position.z > CONFIG.PLAYER.BASE_Z + 0.5 &&
          v.group.position.z < CONFIG.PLAYER.BASE_Z + v.halfLength + 3.5 &&
          dx < hitW + CONFIG.TRAFFIC.NEAR_MISS_MARGIN &&
          playerSpeed > 28
        ) {
          v.nearMissAwarded = true;
          nearMisses++;
        }
      }

      // 4. Move & spin collectible coins
      for (const c of coinPool) {
        if (!c.active) continue;
        c.mesh.position.z += playerSpeed * dt;
        c.mesh.rotation.y += dt * 3.8;
        c.mesh.position.y = CONFIG.COINS.HEIGHT + Math.sin(elapsed * 4 + c.phase) * 0.14;

        if (c.mesh.position.z > CONFIG.COINS.DESPAWN_Z) {
          c.active = false;
          c.mesh.visible = false;
          continue;
        }

        if (spawnEnabled) {
          const dx = Math.abs(playerX - c.mesh.position.x);
          const dz = Math.abs(CONFIG.PLAYER.BASE_Z - c.mesh.position.z);
          if (dx < CONFIG.COINS.COLLECT_DIST_X && dz < CONFIG.COINS.COLLECT_DIST_Z) {
            c.active = false;
            c.mesh.visible = false;
            coinsCollected++;
          }
        }
      }

      return { collidedVehicle, coinsCollected, nearMisses };
    },
  };
}
