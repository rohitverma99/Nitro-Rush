// ============================================================================
// effects.js — Lightweight Pooled 3D Particles & High-Speed Wind Streaks
// ============================================================================

import * as THREE from 'three';

export function createEffectsSystem(scene, textures) {
  // 1. Pooled glowing burst particles (coin sparkles, collision sparks, guardrail scrapes)
  const particlePool = [];
  const pGeo = new THREE.BoxGeometry(0.14, 0.14, 0.34);

  for (let i = 0; i < 64; i++) {
    const mat = new THREE.MeshBasicMaterial({
      color: 0xffd15c,
      transparent: true,
      opacity: 1,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(pGeo, mat);
    mesh.visible = false;
    scene.add(mesh);
    particlePool.push({
      mesh,
      active: false,
      vx: 0,
      vy: 0,
      vz: 0,
      life: 0,
      maxLife: 0.5,
      gravity: 9.8,
    });
  }

  // 2. Subtle peripheral high-speed wind streaks rushing past camera at high km/h
  const streaks = [];
  const streakGroup = new THREE.Group();
  const streakMat = new THREE.MeshBasicMaterial({
    color: 0xffe6cc,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const streakGeo = new THREE.BoxGeometry(0.035, 0.035, 4.8);

  for (let i = 0; i < 18; i++) {
    const m = new THREE.Mesh(streakGeo, streakMat);
    const side = i % 2 === 0 ? -1 : 1;
    m.position.set(
      side * (3.8 + Math.random() * 6.5),
      1.2 + Math.random() * 4.5,
      -5 - Math.random() * 55
    );
    streakGroup.add(m);
    streaks.push({ mesh: m, baseSide: side });
  }
  scene.add(streakGroup);

  let windEnabled = true;

  function spawnBurst(originX, originY, originZ, colorHex, count, speedScale, gravity = 10) {
    let spawned = 0;
    for (const p of particlePool) {
      if (p.active) continue;
      p.active = true;
      p.life = 0;
      p.maxLife = 0.32 + Math.random() * 0.42;
      p.gravity = gravity;

      const angle = Math.random() * Math.PI * 2;
      const spd = (2.5 + Math.random() * 7.5) * speedScale;
      p.vx = Math.cos(angle) * spd;
      p.vy = (2.2 + Math.random() * 6.2) * speedScale;
      p.vz = Math.sin(angle) * spd;

      p.mesh.position.set(originX, originY, originZ);
      p.mesh.material.color.setHex(colorHex);
      p.mesh.material.opacity = 1;
      p.mesh.scale.setScalar(0.8 + Math.random() * 0.9);
      p.mesh.visible = true;

      spawned++;
      if (spawned >= count) break;
    }
  }

  // Subtle crash smoke/flash sprite
  const flashSprite = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: textures.glow,
      color: 0xffaa44,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  flashSprite.scale.set(5, 5, 1);
  scene.add(flashSprite);
  let flashTimer = 0;

  return {
    setWindEnabled(enabled) {
      windEnabled = enabled;
      streakGroup.visible = enabled;
    },

    emitCoinSparkle(x, y, z) {
      spawnBurst(x, y, z, 0xffd654, 12, 0.72, 6);
    },

    emitRailScrape(x, y, z) {
      spawnBurst(x, y, z, 0xffa840, 3, 0.55, 12);
    },

    emitCrash(x, y, z) {
      spawnBurst(x, y + 0.6, z, 0xff6b22, 26, 1.35, 14);
      spawnBurst(x, y + 0.9, z, 0xffdf80, 14, 1.05, 10);
      flashSprite.position.set(x, y + 0.85, z);
      flashSprite.visible = true;
      flashTimer = 0.28;
    },

    update(dt, playerSpeed, isPlaying) {
      // Update burst particles
      for (const p of particlePool) {
        if (!p.active) continue;
        p.life += dt;
        if (p.life >= p.maxLife) {
          p.active = false;
          p.mesh.visible = false;
          continue;
        }
        p.vy -= p.gravity * dt;
        p.mesh.position.x += p.vx * dt;
        p.mesh.position.y = Math.max(0.05, p.mesh.position.y + p.vy * dt);
        p.mesh.position.z += (p.vz + playerSpeed * 0.15) * dt;
        const t = 1 - p.life / p.maxLife;
        p.mesh.material.opacity = t;
        p.mesh.rotation.x += dt * 10;
        p.mesh.rotation.y += dt * 7;
      }

      // Update crash flash
      if (flashTimer > 0) {
        flashTimer = Math.max(0, flashTimer - dt);
        const norm = flashTimer / 0.28;
        flashSprite.visible = norm > 0.01;
        flashSprite.material.opacity = norm * 0.85;
        const s = 3.5 + (1 - norm) * 6.5;
        flashSprite.scale.set(s, s, 1);
      } else {
        flashSprite.visible = false;
        flashSprite.material.opacity = 0;
      }

      // Update high-speed wind streaks (appear smoothly above ~145 km/h)
      if (windEnabled) {
        streakGroup.visible = isPlaying;
        const kmh = playerSpeed * 3.6;
        const intensity = isPlaying ? Math.max(0, Math.min(1, (kmh - 140) / 95)) : 0;
        streakMat.opacity = intensity * 0.24;
        if (intensity > 0.01) {
          for (const s of streaks) {
            s.mesh.position.z += playerSpeed * 1.45 * dt;
            if (s.mesh.position.z > 10) {
              s.mesh.position.z = -55 - Math.random() * 25;
              s.mesh.position.x = s.baseSide * (3.8 + Math.random() * 6.5);
              s.mesh.position.y = 1.2 + Math.random() * 4.5;
            }
          }
        }
      } else {
        streakGroup.visible = false;
      }
    },

    reset() {
      for (const p of particlePool) {
        p.active = false;
        p.life = 0;
        p.vx = 0;
        p.vy = 0;
        p.vz = 0;
        p.mesh.visible = false;
        p.mesh.scale.setScalar(1);
        p.mesh.rotation.set(0, 0, 0);
        p.mesh.material.opacity = 0;
      }
      flashTimer = 0;
      flashSprite.visible = false;
      flashSprite.material.opacity = 0;
      flashSprite.scale.set(5, 5, 1);
      streakMat.opacity = 0;
      streakGroup.visible = false;
    },

    hasActiveParticles() {
      if (flashTimer > 0) return true;
      for (const p of particlePool) if (p.active) return true;
      return false;
    },

    dispose() {
      this.reset();
      pGeo.dispose();
      streakGeo.dispose();
      streakMat.dispose();
      for (const p of particlePool) {
        p.mesh.material.dispose();
        scene.remove(p.mesh);
      }
      scene.remove(streakGroup);
      flashSprite.material.dispose();
      scene.remove(flashSprite);
    },
  };
}
