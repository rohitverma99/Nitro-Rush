// ============================================================================
// world.js — Endless Recycling 3D Highway Supporting All 8 Real-World Maps
// India, New York, Australia, Dubai, Tokyo, London, Switzerland, Los Angeles
// ============================================================================

import * as THREE from 'three';
import { CONFIG } from './config.js';
import { MAP_CATALOG } from './catalog.js';

function createTree(kind, scale, sharedMats) {
  const g = new THREE.Group();
  if (kind === 'pine') {
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.28, 2.2, 7), sharedMats.bark);
    trunk.position.y = 1.1; trunk.castShadow = true; g.add(trunk);
    for (const t of [{ r: 1.85, h: 2.8, y: 2.9 }, { r: 1.45, h: 2.5, y: 4.5 }, { r: 0.95, h: 2.2, y: 6.0 }]) {
      const cone = new THREE.Mesh(new THREE.ConeGeometry(t.r, t.h, 8), sharedMats.pineLeaf);
      cone.position.y = t.y; cone.castShadow = true; g.add(cone);
    }
  } else if (kind === 'palm') {
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.28, 6.2, 7), sharedMats.palmBark);
    trunk.position.y = 3.1; trunk.rotation.z = 0.08; trunk.castShadow = true; g.add(trunk);
    const crown = new THREE.Group();
    crown.position.set(-0.24, 6.1, 0);
    for (let i = 0; i < 6; i++) {
      const frond = new THREE.Mesh(new THREE.ConeGeometry(0.42, 2.7, 5), sharedMats.palmLeaf);
      const angle = (i / 6) * Math.PI * 2;
      frond.position.set(Math.cos(angle) * 1.1, -0.15, Math.sin(angle) * 1.1);
      frond.rotation.z = -Math.cos(angle) * 1.15;
      frond.rotation.x = Math.sin(angle) * 1.15;
      crown.add(frond);
    }
    g.add(crown);
  } else {
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.30, 2.8, 7), sharedMats.bark);
    trunk.position.y = 1.4; trunk.castShadow = true; g.add(trunk);
    for (const b of [{ x: 0, y: 3.9, z: 0, r: 1.75 }, { x: 0.9, y: 3.5, z: 0.4, r: 1.2 }, { x: -0.85, y: 3.4, z: -0.35, r: 1.25 }, { x: 0.1, y: 4.8, z: -0.2, r: 1.15 }]) {
      const fol = new THREE.Mesh(new THREE.DodecahedronGeometry(b.r, 1), sharedMats.broadLeaf);
      fol.position.set(b.x, b.y, b.z); fol.castShadow = true; g.add(fol);
    }
  }
  g.scale.setScalar(scale);
  return g;
}

function createStreetlight(side, sharedMats, glowTex) {
  const g = new THREE.Group();
  const baseX = side * (CONFIG.ROAD.GUARDRAIL_X + 0.55);

  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.13, 8.2, 8), sharedMats.steelPole);
  pole.position.set(baseX, 4.1, 0); g.add(pole);

  const arm = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.11, 0.12), sharedMats.steelPole);
  arm.position.set(baseX - side * 1.2, 8.1, 0); arm.rotation.z = side * 0.08; g.add(arm);

  const fixtureX = baseX - side * 2.3;
  const housing = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.14, 0.34), sharedMats.darkMetal);
  housing.position.set(fixtureX, 8.05, 0); g.add(housing);

  const bulb = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.06, 0.24), sharedMats.lampBulb);
  bulb.position.set(fixtureX, 7.96, 0); g.add(bulb);

  const halo = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: glowTex,
      color: 0xffc670,
      transparent: true,
      opacity: 0.62,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  halo.scale.set(2.4, 2.4, 1);
  halo.position.set(fixtureX, 7.92, 0);
  g.add(halo);

  const pool = new THREE.Mesh(new THREE.PlaneGeometry(8.2, 11.5), sharedMats.lightPool);
  pool.rotation.x = -Math.PI / 2;
  pool.position.set(fixtureX + side * 0.5, 0.025, 0);
  g.add(pool);

  return { group: g, pool, halo };
}

function makeDynamicSignTexture(line1, line2, bgHex = '#0f6a45', accentHex = '#ffd666') {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 160;
  const ctx = c.getContext('2d');
  ctx.fillStyle = bgHex; ctx.fillRect(0, 0, 512, 160);
  ctx.strokeStyle = '#f4f7f5'; ctx.lineWidth = 8; ctx.strokeRect(10, 10, 492, 140);
  ctx.fillStyle = '#f8faf8';
  ctx.font = 'bold 42px system-ui, -apple-system, "Segoe UI", sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(line1, 256, 60);
  ctx.fillStyle = accentHex;
  ctx.font = '700 28px system-ui, -apple-system, "Segoe UI", sans-serif';
  ctx.fillText(line2, 256, 112);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function createOverheadGantry(signMat, sharedMats) {
  const g = new THREE.Group();
  const span = CONFIG.ROAD.GUARDRAIL_X * 2 + 2.2;
  const postX = CONFIG.ROAD.GUARDRAIL_X + 1.1;
  const height = 7.4;

  for (const side of [-1, 1]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.26, height, 8), sharedMats.steelPole);
    leg.position.set(side * postX, height / 2, 0); leg.castShadow = true; g.add(leg);
    const footing = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.6, 0.95), sharedMats.concrete);
    footing.position.set(side * postX, 0.3, 0); g.add(footing);
  }
  const topBeam = new THREE.Mesh(new THREE.BoxGeometry(span + 0.4, 0.24, 0.32), sharedMats.steelPole);
  topBeam.position.set(0, height - 0.1, 0); g.add(topBeam);
  const botBeam = new THREE.Mesh(new THREE.BoxGeometry(span + 0.4, 0.22, 0.32), sharedMats.steelPole);
  botBeam.position.set(0, height - 1.15, 0); g.add(botBeam);

  for (let x = -postX + 1; x < postX - 0.5; x += 2.0) {
    const brace = new THREE.Mesh(new THREE.BoxGeometry(0.11, 1.32, 0.12), sharedMats.steelPole);
    brace.position.set(x + 0.8, height - 0.62, 0); brace.rotation.z = 0.65; g.add(brace);
  }

  const signBox = new THREE.Mesh(new THREE.BoxGeometry(9.4, 2.8, 0.22), [
    sharedMats.darkMetal, sharedMats.darkMetal, sharedMats.darkMetal, sharedMats.darkMetal,
    signMat, sharedMats.darkMetal,
  ]);
  signBox.position.set(0, height - 0.65, 0.26);
  g.add(signBox);
  return g;
}

function createBuilding(w, h, d, wallMat, sharedMats) {
  const g = new THREE.Group();
  const tower = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wallMat);
  tower.position.y = h / 2; g.add(tower);
  const parapet = new THREE.Mesh(new THREE.BoxGeometry(w + 0.5, 0.65, d + 0.5), sharedMats.concrete);
  parapet.position.y = h + 0.2; g.add(parapet);
  const mech = new THREE.Mesh(new THREE.BoxGeometry(w * 0.42, 1.8, d * 0.42), sharedMats.darkMetal);
  mech.position.set(w * 0.1, h + 1.0, -d * 0.08); g.add(mech);
  return g;
}

/**
 * Creates a recognizable architectural landmark silhouette per map style
 * (Harbour arch bridge, Dubai tapered spire, Times Square neon billboard, Alpine tunnel arch!).
 */
function createLandmarkForStyle(style, sharedMats) {
  const g = new THREE.Group();

  if (style === 'harbour') {
    // Sydney Harbour Bridge-inspired sweeping steel arch over highway
    const arch = new THREE.Mesh(
      new THREE.TorusGeometry(13.5, 0.55, 8, 28, Math.PI),
      sharedMats.steelPole
    );
    arch.position.set(0, 0.5, 0);
    g.add(arch);
    for (let i = -5; i <= 5; i++) {
      const x = i * 2.1;
      const yMax = Math.sqrt(Math.max(0, 13.5 * 13.5 - x * x)) + 0.5;
      const cable = new THREE.Mesh(new THREE.BoxGeometry(0.14, yMax, 0.14), sharedMats.steelPole);
      cable.position.set(x, yMax / 2, 0);
      g.add(cable);
    }
  } else if (style === 'desert_luxury') {
    // Dubai-inspired stepped glass supertall spire beside highway
    const baseX = -32;
    const tiers = [
      { w: 11, h: 24, y: 12 },
      { w: 8.2, h: 22, y: 35 },
      { w: 5.2, h: 20, y: 56 },
      { w: 2.8, h: 16, y: 74 },
      { w: 0.6, h: 12, y: 88 },
    ];
    for (const t of tiers) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(t.w, t.h, t.w), sharedMats.spireMat);
      m.position.set(baseX, t.y, 0);
      g.add(m);
    }
  } else if (style === 'city_neon' || style === 'tokyo_neon') {
    // Glowing neon city billboards flanking the elevated highway
    const colors = style === 'tokyo_neon' ? [0xff3ea5, 0x3ef0ff] : [0xffc83b, 0x4da6ff];
    for (let i = 0; i < 2; i++) {
      const side = i === 0 ? -1 : 1;
      const panel = new THREE.Mesh(
        new THREE.BoxGeometry(0.45, 7.2, 12.5),
        new THREE.MeshBasicMaterial({ color: colors[i] })
      );
      panel.position.set(side * 15.8, 10.5, 0);
      g.add(panel);
    }
  } else if (style === 'alpine') {
    // Swiss alpine stone tunnel arch over highway
    const arch = new THREE.Mesh(
      new THREE.CylinderGeometry(11.5, 11.5, 22, 14, 1, true, 0, Math.PI),
      new THREE.MeshStandardMaterial({ color: 0x5c646d, roughness: 0.9, side: THREE.DoubleSide })
    );
    arch.rotation.z = Math.PI / 2;
    arch.rotation.y = Math.PI / 2;
    arch.position.set(0, 1.5, 0);
    g.add(arch);
    // Snow cap across tunnel roof
    const snow = new THREE.Mesh(
      new THREE.BoxGeometry(20, 1.6, 22),
      new THREE.MeshStandardMaterial({ color: 0xeaf2f8, roughness: 0.88 })
    );
    snow.position.set(0, 12.8, 0);
    g.add(snow);
  } else if (style === 'classic_uk') {
    // Twin stone bridge towers inspired by classic London river crossings
    for (const side of [-1, 1]) {
      const t = new THREE.Mesh(new THREE.BoxGeometry(3.6, 19, 3.6), new THREE.MeshStandardMaterial({ color: 0x8f8572, roughness: 0.88 }));
      t.position.set(side * 12.5, 9.5, 0);
      g.add(t);
      const spire = new THREE.Mesh(new THREE.ConeGeometry(2.7, 5.2, 4), new THREE.MeshStandardMaterial({ color: 0x3b4d5e, roughness: 0.6 }));
      spire.position.set(side * 12.5, 21.6, 0);
      spire.rotation.y = Math.PI / 4;
      g.add(spire);
    }
  }

  return g;
}

export function createHighwayWorld(scene, textures, initialPreset, initialMap = MAP_CATALOG[0]) {
  const root = new THREE.Group();
  scene.add(root);

  const segLen = CONFIG.ROAD.SEGMENT_LENGTH;
  const numSegs = CONFIG.ROAD.NUM_SEGMENTS;
  const roadW = CONFIG.ROAD.WIDTH;
  const railX = CONFIG.ROAD.GUARDRAIL_X;

  const sharedMats = {
    asphalt: new THREE.MeshStandardMaterial({
      map: textures.asphalt.map,
      roughnessMap: textures.asphalt.roughnessMap,
      bumpMap: textures.asphalt.bumpMap,
      bumpScale: 0.06,
      roughness: 0.84,
      metalness: 0.16,
    }),
    curb: new THREE.MeshStandardMaterial({ map: textures.curb, roughness: 0.78, metalness: 0.06 }),
    guardrail: new THREE.MeshStandardMaterial({ map: textures.guardrail, metalness: 0.84, roughness: 0.32 }),
    steelPole: new THREE.MeshStandardMaterial({ color: 0x8f98a3, metalness: 0.78, roughness: 0.36 }),
    darkMetal: new THREE.MeshStandardMaterial({ color: 0x262b33, metalness: 0.55, roughness: 0.55 }),
    concrete: new THREE.MeshStandardMaterial({ color: 0x767473, roughness: 0.88, metalness: 0.05 }),
    terrain: new THREE.MeshStandardMaterial({ map: textures.terrain, color: 0xffffff, roughness: 0.96, metalness: 0.02 }),
    bark: new THREE.MeshStandardMaterial({ color: 0x4c3627, roughness: 0.95 }),
    palmBark: new THREE.MeshStandardMaterial({ color: 0x69503b, roughness: 0.94 }),
    pineLeaf: new THREE.MeshStandardMaterial({ color: 0x20472c, roughness: 0.84 }),
    broadLeaf: new THREE.MeshStandardMaterial({ color: 0x2e5e32, roughness: 0.82 }),
    palmLeaf: new THREE.MeshStandardMaterial({ color: 0x3b6e30, roughness: 0.78 }),
    spireMat: new THREE.MeshStandardMaterial({ color: 0x9abde0, metalness: 0.88, roughness: 0.2 }),
    reflectorOrange: new THREE.MeshStandardMaterial({ color: 0xff8533, emissive: 0xff621a, emissiveIntensity: 0.95 }),
    lampBulb: new THREE.MeshStandardMaterial({ color: 0xfff6dc, emissive: 0xffc873, emissiveIntensity: 2.6 }),
    lightPool: new THREE.MeshBasicMaterial({
      map: textures.glow,
      color: 0xffbe6b,
      transparent: true,
      opacity: 0.16,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  };

  const buildingMats = textures.buildings.map((f) => new THREE.MeshStandardMaterial({
    map: f.map,
    emissive: 0xffd299,
    emissiveMap: f.emissiveMap,
    emissiveIntensity: 0.72,
    roughness: 0.42,
    metalness: 0.34,
  }));

  const signMats = [0, 1, 2].map(() => new THREE.MeshStandardMaterial({
    map: textures.signs[0],
    emissive: 0xffffff,
    emissiveMap: textures.signs[0],
    emissiveIntensity: 0.22,
    roughness: 0.38,
    metalness: 0.18,
  }));
  const dynamicSignTextures = [];

  const roadGeo = new THREE.PlaneGeometry(roadW, segLen); roadGeo.rotateX(-Math.PI / 2);
  const terrainGeo = new THREE.PlaneGeometry(110, segLen); terrainGeo.rotateX(-Math.PI / 2);
  const curbGeo = new THREE.BoxGeometry(0.45, 0.22, segLen);
  const railBeamGeo = new THREE.BoxGeometry(0.18, 0.42, segLen);
  const railPostGeo = new THREE.BoxGeometry(0.14, 0.92, 0.14);

  const chunks = [];
  const allLightPools = [];
  const allLampHalos = [];
  const optionalDecor = [];
  const landmarkSlots = [];

  for (let i = 0; i < numSegs; i++) {
    const chunk = new THREE.Group();
    chunk.position.z = CONFIG.ROAD.RECYCLE_Z - segLen * 0.5 - i * segLen;

    const roadMesh = new THREE.Mesh(roadGeo, sharedMats.asphalt);
    roadMesh.receiveShadow = true;
    chunk.add(roadMesh);

    for (const side of [-1, 1]) {
      const ground = new THREE.Mesh(terrainGeo, sharedMats.terrain);
      ground.position.set(side * (roadW / 2 + 55 - 0.1), -0.06, 0);
      ground.receiveShadow = true;
      chunk.add(ground);

      const berm = new THREE.Mesh(new THREE.BoxGeometry(22, 1.35, segLen), sharedMats.terrain);
      berm.position.set(side * (railX + 18), 0.18, 0);
      berm.rotation.z = side * 0.09;
      chunk.add(berm);

      const curb = new THREE.Mesh(curbGeo, sharedMats.curb);
      curb.position.set(side * CONFIG.ROAD.CURB_X, 0.11, 0);
      curb.receiveShadow = true;
      chunk.add(curb);

      const rail = new THREE.Mesh(railBeamGeo, sharedMats.guardrail);
      rail.position.set(side * railX, 0.72, 0);
      rail.castShadow = true;
      rail.receiveShadow = true;
      chunk.add(rail);

      for (let pz = -segLen / 2 + 4; pz < segLen / 2; pz += 8) {
        const post = new THREE.Mesh(railPostGeo, sharedMats.darkMetal);
        post.position.set(side * (railX + 0.16), 0.44, pz);
        chunk.add(post);
        const ref = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.14, 0.22), sharedMats.reflectorOrange);
        ref.position.set(side * (railX - 0.1), 0.72, pz);
        chunk.add(ref);
      }

      const lamp = createStreetlight(side, sharedMats, textures.glow);
      lamp.group.position.z = side === -1 ? -segLen * 0.25 : segLen * 0.25;
      chunk.add(lamp.group);
      allLightPools.push(lamp.pool);
      allLampHalos.push(lamp.halo);

      const treePositions = [
        { x: side * (railX + 3.4 + ((i * 3) % 3) * 0.9), z: -13, kind: (i + (side > 0 ? 1 : 0)) % 3 === 0 ? 'palm' : 'pine', s: 1.05 },
        { x: side * (railX + 5.2 + ((i * 7) % 4) * 0.8), z: 0, kind: i % 2 === 0 ? 'broad' : 'palm', s: 0.95 },
        { x: side * (railX + 3.8 + ((i * 5) % 3) * 0.9), z: 13, kind: i % 3 === 1 ? 'broad' : 'pine', s: 1.1 },
      ];
      treePositions.forEach((tp, idx) => {
        const tree = createTree(tp.kind, tp.s, sharedMats);
        tree.position.set(tp.x, 0, tp.z);
        tree.rotation.y = i * 1.7 + idx * 2.1;
        chunk.add(tree);
        if (idx === 1) optionalDecor.push(tree);
      });

      if (i % 2 === (side > 0 ? 0 : 1) || i % 3 === 0) {
        const w = 9 + ((i * 5 + (side > 0 ? 3 : 0)) % 7);
        const d = 10 + ((i * 3) % 6);
        const h = 15 + ((i * 11 + (side > 0 ? 7 : 2)) % 24);
        const bm = buildingMats[(i + (side > 0 ? 2 : 0)) % buildingMats.length];
        const bld = createBuilding(w, h, d, bm, sharedMats);
        bld.position.set(side * (railX + 18 + ((i * 4) % 9) + w * 0.35), -0.2, side > 0 ? -5 : 4);
        chunk.add(bld);
        if (i % 3 === 0) optionalDecor.push(bld);
      }

      const farH = 22 + ((i * 17 + (side > 0 ? 5 : 9)) % 30);
      const farBld = createBuilding(12, farH, 12, buildingMats[(i * 3 + (side > 0 ? 1 : 3)) % buildingMats.length], sharedMats);
      farBld.position.set(side * (railX + 38 + ((i * 7) % 14)), -0.5, side * 6);
      chunk.add(farBld);
      optionalDecor.push(farBld);
    }

    if (i % 3 === 1) {
      chunk.add(createOverheadGantry(signMats[Math.floor(i / 3) % signMats.length], sharedMats));
    }

    // Slot for distinctive map landmark every 4 chunks
    if (i % 4 === 2) {
      const slot = new THREE.Group();
      chunk.add(slot);
      landmarkSlots.push(slot);
    }

    root.add(chunk);
    chunks.push(chunk);
  }

  function applyMap(mapDef) {
    const t = mapDef.theme;
    sharedMats.terrain.color.setHex(
      mapDef.style === 'alpine' ? 0xf2f7fc :
      mapDef.style === 'desert_luxury' ? 0xd9b382 :
      mapDef.style === 'tokyo_neon' || mapDef.style === 'city_neon' ? 0x626078 :
      0xffffff
    );
    sharedMats.pineLeaf.color.setHex(mapDef.style === 'alpine' ? 0x456b60 : 0x20472c);
    sharedMats.asphalt.roughness = mapDef.weather === 'rain' ? 0.52 : 0.84;
    sharedMats.asphalt.metalness = mapDef.weather === 'rain' ? 0.34 : 0.16;

    for (const bm of buildingMats) {
      bm.emissive.setHex(t.buildingEmissive);
      bm.emissiveIntensity = t.buildingEmissiveInt;
    }

    sharedMats.lampBulb.emissive.setHex(t.lampGlow);
    sharedMats.lightPool.color.setHex(t.lampGlow);
    sharedMats.lightPool.opacity = t.poolOpacity;
    for (const h of allLampHalos) h.material.color.setHex(t.lampGlow);

    // Refresh overhead gantry signs for this country/city
    while (dynamicSignTextures.length > 0) dynamicSignTextures.pop().dispose();
    const bg = mapDef.style === 'tokyo_neon' ? '#1c2b66' : mapDef.style === 'classic_uk' ? '#0e4c80' : '#0f6a45';
    for (let s = 0; s < signMats.length; s++) {
      const pair = (t.signs && t.signs[s]) || ['SUNSET HWY ↑', 'CITY CENTER'];
      const tex = makeDynamicSignTexture(pair[0], pair[1], bg);
      dynamicSignTextures.push(tex);
      signMats[s].map = tex;
      signMats[s].emissiveMap = tex;
      signMats[s].needsUpdate = true;
    }

    // Swap architectural landmarks in each slot
    for (const slot of landmarkSlots) {
      while (slot.children.length > 0) {
        const ch = slot.children.pop();
        ch.traverse((o) => {
          if (o.geometry) o.geometry.dispose();
        });
      }
      slot.add(createLandmarkForStyle(mapDef.style, sharedMats));
    }
  }

  function applyPreset(preset) {
    for (const p of allLightPools) p.visible = preset.lightPools;
    const showAll = preset.decorDensity >= 0.7;
    optionalDecor.forEach((obj, idx) => {
      obj.visible = showAll ? true : idx % 2 === 0;
    });
  }

  applyMap(initialMap);
  applyPreset(initialPreset);

  return {
    root,
    setVisible(v) {
      root.visible = v;
    },
    update(distanceDelta) {
      const totalSpan = numSegs * segLen;
      for (const chunk of chunks) {
        chunk.position.z += distanceDelta;
        if (chunk.position.z - segLen * 0.5 > CONFIG.ROAD.RECYCLE_Z) {
          chunk.position.z -= totalSpan;
        }
      }
    },
    reset() {
      for (let i = 0; i < numSegs; i++) {
        chunks[i].position.z = CONFIG.ROAD.RECYCLE_Z - segLen * 0.5 - i * segLen;
      }
    },
    applyMap,
    applyPreset,
  };
}
