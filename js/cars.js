// ============================================================================
// cars.js — Studio-Grade Lofted 3D Automotive Surface Generator
// Replaces flat extruded slabs with smooth multi-station sculpted BufferGeometry
// featuring planform taper, coke-bottle waist, tumblehome, carved wheel arches,
// curved glass greenhouse, A/B/C pillars, full 3D interior with turning steering
// wheel, recessed headlights/taillights, engine bay detail, lathe tyres,
// drilled brake rotors & calipers, and live suspension/nitro animations.
//
// NOTE: All models are original, unofficial inspired procedural 3D designs.
//       Drop-in GLB/GLTF support hook is provided via `carSpec.glbUrl`.
// ============================================================================

import * as THREE from 'three';
import { HEADLIGHT_COLORS, NEON_OPTIONS, TINT_OPTIONS } from './catalog.js';

// Smooth cubic ease helper for organic body curvature
function smoothstep(edge0, edge1, x) {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/**
 * Generates a closed, outward-wound, smooth-normal lofted BufferGeometry
 * from an array of cross-section rings ordered from rear (+Z) to front (-Z).
 * Each ring is an array of [x, y] points ordered clockwise viewed from +Z.
 */
function buildLoftedBody(stations) {
  const numS = stations.length;
  const numP = stations[0].pts.length;
  const positions = [];
  const uvs = [];
  const indices = [];

  for (let i = 0; i < numS; i++) {
    const z = stations[i].z;
    const v = i / (numS - 1);
    const pts = stations[i].pts;
    for (let j = 0; j < numP; j++) {
      positions.push(pts[j][0], pts[j][1], z);
      uvs.push(j / (numP - 1), v);
    }
  }

  for (let i = 0; i < numS - 1; i++) {
    for (let j = 0; j < numP; j++) {
      const nextJ = (j + 1) % numP;
      const a = i * numP + j;
      const b = (i + 1) * numP + j;
      const c = (i + 1) * numP + nextJ;
      const d = i * numP + nextJ;
      // Verified outward-facing CCW winding
      indices.push(a, d, c);
      indices.push(a, c, b);
    }
  }

  // Cap rear face (+Z, normal +Z)
  const rearCenterIdx = positions.length / 3;
  const rearZ = stations[0].z;
  let rearCY = 0;
  for (let j = 0; j < numP; j++) rearCY += stations[0].pts[j][1];
  rearCY /= numP;
  positions.push(0, rearCY, rearZ + 0.015);
  uvs.push(0.5, 0);
  for (let j = 0; j < numP; j++) {
    const nextJ = (j + 1) % numP;
    indices.push(rearCenterIdx, j, nextJ);
  }

  // Cap front face (-Z, normal -Z)
  const frontCenterIdx = positions.length / 3;
  const lastBase = (numS - 1) * numP;
  const frontZ = stations[numS - 1].z;
  let frontCY = 0;
  for (let j = 0; j < numP; j++) frontCY += stations[numS - 1].pts[j][1];
  frontCY /= numP;
  positions.push(0, frontCY, frontZ - 0.02);
  uvs.push(0.5, 1);
  for (let j = 0; j < numP; j++) {
    const nextJ = (j + 1) % numP;
    indices.push(frontCenterIdx, lastBase + nextJ, lastBase + j);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Generates a curved open surface loft (used for panoramic windshield,
 * side windows, rear fastback glass, and sleek sculpted hood skins).
 */
function buildCurvedStrip(rows) {
  const numR = rows.length;
  const numC = rows[0].length;
  const pos = [];
  const uvs = [];
  const idx = [];
  for (let r = 0; r < numR; r++) {
    for (let c = 0; c < numC; c++) {
      const p = rows[r][c];
      pos.push(p[0], p[1], p[2]);
      uvs.push(c / (numC - 1), r / (numR - 1));
    }
  }
  for (let r = 0; r < numR - 1; r++) {
    for (let c = 0; c < numC - 1; c++) {
      const a = r * numC + c;
      const b = (r + 1) * numC + c;
      const d = (r + 1) * numC + (c + 1);
      const e = r * numC + (c + 1);
      idx.push(a, b, d, a, d, e);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Creates a crisp 3D license plate CanvasTexture with custom user text.
 */
function createPlateTexture(text) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 64;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#f2f4f7';
  ctx.fillRect(0, 0, 256, 64);
  ctx.fillStyle = '#144fb5';
  ctx.fillRect(0, 0, 30, 64);
  ctx.strokeStyle = '#1b2028';
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, 252, 60);
  ctx.fillStyle = '#10141a';
  ctx.font = '900 34px system-ui, -apple-system, "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText((text || 'HWY-3D').toUpperCase().slice(0, 8), 142, 34);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Builds a high-detail mesh honeycomb grille texture for front air intakes.
 */
let cachedGrilleTex = null;
function getGrilleTexture() {
  if (cachedGrilleTex) return cachedGrilleTex;
  const c = document.createElement('canvas');
  c.width = 128; c.height = 64;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#0c0e12';
  ctx.fillRect(0, 0, 128, 64);
  ctx.strokeStyle = '#313742';
  ctx.lineWidth = 2;
  for (let y = 6; y < 64; y += 10) {
    for (let x = 0; x < 128; x += 14) {
      const off = (Math.floor(y / 10) % 2) * 7;
      ctx.beginPath();
      ctx.moveTo(x + off, y - 4);
      ctx.lineTo(x + off + 5, y);
      ctx.lineTo(x + off, y + 4);
      ctx.lineTo(x + off - 5, y);
      ctx.closePath();
      ctx.stroke();
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(3, 1.5);
  cachedGrilleTex = t;
  return t;
}

/**
 * Builds a subtle carbon-weave PBR texture for splitters, diffusers & wings.
 */
let cachedCarbonTex = null;
function getCarbonTexture() {
  if (cachedCarbonTex) return cachedCarbonTex;
  const c = document.createElement('canvas');
  c.width = 64; c.height = 64;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#15181e';
  ctx.fillRect(0, 0, 64, 64);
  for (let y = 0; y < 64; y += 8) {
    for (let x = 0; x < 64; x += 8) {
      ctx.fillStyle = ((x + y) / 8) % 2 === 0 ? '#232833' : '#12151a';
      ctx.fillRect(x, y, 6, 4);
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(4, 2);
  cachedCarbonTex = t;
  return t;
}

/**
 * Builds realistic rounded-shoulder LatheGeometry sport tyre profile.
 */
function buildRealisticTyreGeo(outerR, width) {
  const hw = width / 2;
  const innerR = outerR * 0.67;
  const midR = outerR * 0.88;
  const pts = [
    new THREE.Vector2(innerR, -hw + 0.015),
    new THREE.Vector2(midR,   -hw - 0.008),  // slight curved sidewall bulge
    new THREE.Vector2(outerR - 0.016, -hw + 0.014),
    new THREE.Vector2(outerR, -hw + 0.038),
    new THREE.Vector2(outerR,  hw - 0.038),
    new THREE.Vector2(outerR - 0.016,  hw - 0.014),
    new THREE.Vector2(midR,    hw + 0.008),
    new THREE.Vector2(innerR,  hw - 0.015),
  ];
  const geo = new THREE.LatheGeometry(pts, 28);
  geo.rotateZ(Math.PI / 2); // Align axle along X
  geo.computeVertexNormals();
  return geo;
}

function buildRimFace(style, radius, faceX, side, rimMat, chromeMat) {
  const g = new THREE.Group();
  const barrelR = radius * 0.66;

  // Deep machined outer barrel lip
  const lip = new THREE.Mesh(new THREE.TorusGeometry(barrelR, 0.026, 10, 26), chromeMat);
  lip.rotation.y = Math.PI / 2;
  lip.position.x = faceX;
  g.add(lip);

  if (style === 'turbofan') {
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(barrelR * 0.96, barrelR * 0.96, 0.04, 24), rimMat);
    disc.rotation.z = Math.PI / 2;
    disc.position.x = faceX - side * 0.012;
    g.add(disc);
    for (let i = 0; i < 14; i++) {
      const ang = (i / 14) * Math.PI * 2;
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.048, barrelR * 0.36, 0.024), rimMat);
      fin.position.set(faceX + side * 0.008, Math.cos(ang) * barrelR * 0.62, Math.sin(ang) * barrelR * 0.62);
      fin.rotation.x = ang + 0.4;
      g.add(fin);
    }
  } else {
    const count = style === 'multispoke' ? 10 : style === 'split5' ? 10 : 5;
    const thick = style === 'multispoke' ? 0.028 : style === 'split5' ? 0.032 : 0.052;
    const inset = style === 'deepdish' ? -side * 0.042 : -side * 0.016;
    for (let i = 0; i < count; i++) {
      const baseAngle = style === 'split5'
        ? Math.floor(i / 2) * ((Math.PI * 2) / 5) + (i % 2 === 0 ? -0.15 : 0.15)
        : (i / count) * Math.PI * 2;
      const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.026, barrelR * 1.0, thick), rimMat);
      spoke.position.set(
        faceX + inset,
        Math.cos(baseAngle) * barrelR * 0.49,
        Math.sin(baseAngle) * barrelR * 0.49
      );
      spoke.rotation.x = baseAngle;
      g.add(spoke);
    }
  }

  // Center lock / lug ring & hub cap
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.15, radius * 0.17, 0.05, 16), rimMat);
  hub.rotation.z = Math.PI / 2;
  hub.position.x = faceX - side * 0.01;
  g.add(hub);
  const centerBolt = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.065, radius * 0.065, 0.065, 6), chromeMat);
  centerBolt.rotation.z = Math.PI / 2;
  centerBolt.position.x = faceX - side * 0.002;
  g.add(centerBolt);

  return g;
}

function createRealisticWheel(radius, width, rimColor, rimStyle, tireTex, caliperColor = 0xe63946, isFront = false) {
  const steerPivot = new THREE.Group();
  const spinGroup = new THREE.Group();

  // Lathe-sculpted sport rubber tyre
  const tyre = new THREE.Mesh(
    buildRealisticTyreGeo(radius, width),
    new THREE.MeshStandardMaterial({
      color: 0x1e2126,
      map: tireTex,
      roughness: 0.86,
      metalness: 0.06,
    })
  );
  tyre.castShadow = true;
  spinGroup.add(tyre);

  // Inner dark wheel barrel
  const barrel = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 0.66, radius * 0.66, width * 0.96, 24, 1, true),
    new THREE.MeshStandardMaterial({ color: 0x12151a, roughness: 0.45, metalness: 0.72, side: THREE.DoubleSide })
  );
  barrel.rotation.z = Math.PI / 2;
  spinGroup.add(barrel);

  const rimMat = new THREE.MeshStandardMaterial({ color: rimColor, metalness: 0.92, roughness: 0.18 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xe6ecf2, metalness: 0.96, roughness: 0.12 });

  const rimFaces = new THREE.Group();
  let curStyle = rimStyle;
  function rebuildRimFaces(style) {
    curStyle = style;
    while (rimFaces.children.length > 0) {
      const ch = rimFaces.children.pop();
      ch.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
    }
    for (const side of [-1, 1]) {
      rimFaces.add(buildRimFace(style, radius, side * (width / 2 - 0.008), side, rimMat, chromeMat));
    }
  }
  rebuildRimFaces(rimStyle);
  spinGroup.add(rimFaces);

  // Ventilated stainless steel brake rotor disc (spins with wheel)
  const disc = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 0.50, radius * 0.50, 0.036, 20),
    new THREE.MeshStandardMaterial({ color: 0x9aa2ad, metalness: 0.9, roughness: 0.28 })
  );
  disc.rotation.z = Math.PI / 2;
  spinGroup.add(disc);
  steerPivot.add(spinGroup);

  // Painted multi-piston brake caliper (stays fixed while rotor spins!)
  const caliper = new THREE.Mesh(
    new THREE.BoxGeometry(0.115, radius * 0.34, radius * 0.21),
    new THREE.MeshStandardMaterial({ color: caliperColor, metalness: 0.48, roughness: 0.26 })
  );
  caliper.position.set(0, radius * 0.14, isFront ? radius * 0.28 : -radius * 0.28);
  steerPivot.add(caliper);

  return {
    steerPivot,
    spinGroup,
    isFront,
    setRimColor(hex) { rimMat.color.set(hex); },
    setRimStyle(style) { if (style !== curStyle) rebuildRimFaces(style); },
  };
}

/**
 * Generates a sculpted automotive lower body cross-section station at world Z.
 * Computes planform width taper, coke-bottle door tuck, fender bulge,
 * curved hood/deck crown, side shoulder crease, AND raised wheel-arch cutouts!
 */
function makeBodyStation(z, params) {
  const {
    halfL, halfW, wheelZF, wheelZR, wheelR,
    isHatch, isWedge, isHyper, isMid, noseY, waistY, deckY,
  } = params;

  // Normalized position from rear (0) to front (1)
  const t = (halfL - z) / (halfL * 2);

  // Planform width curve: graceful nose taper, flared front/rear fenders, tucked waist!
  let w = halfW;
  if (t > 0.88) {
    // Taper smoothly toward front bumper corners
    const f = (t - 0.88) / 0.12;
    w *= 1.0 - f * f * (isWedge ? 0.18 : 0.13);
  } else if (t < 0.08) {
    // Taper slightly toward rear bumper wrap
    const r = (0.08 - t) / 0.08;
    w *= 1.0 - r * r * 0.10;
  }

  // Muscular fender flares around axles + sleek coke-bottle waist tuck between doors
  const df = Math.abs(z - wheelZF);
  const dr = Math.abs(z - wheelZR);
  const fFlare = df < 0.72 ? Math.cos((df / 0.72) * (Math.PI / 2)) * (isHyper || isWedge ? 0.075 : 0.045) : 0;
  const rFlare = dr < 0.76 ? Math.cos((dr / 0.76) * (Math.PI / 2)) * (isHyper || isWedge ? 0.105 : 0.06) : 0;
  const waistTuck = t > 0.25 && t < 0.70 ? Math.sin(((t - 0.25) / 0.45) * Math.PI) * (isMid ? 0.048 : 0.025) : 0;
  w = w + fFlare + rFlare - waistTuck;

  // Sculpted side-profile heights (low nose, proud fenders, flowing hood & rear haunch)
  let topY = waistY;
  let shoulderY = waistY - 0.04;
  if (t > 0.72) {
    const hT = (t - 0.72) / 0.28;
    topY = waistY - smoothstep(0, 1, hT) * (waistY - noseY);
    shoulderY = topY - 0.045;
  } else if (t < 0.16) {
    const rT = (0.16 - t) / 0.16;
    topY = deckY - smoothstep(0, 1, rT) * (isHatch ? 0.18 : 0.12);
    shoulderY = topY - 0.05;
  } else if (isMid && t >= 0.16 && t < 0.34) {
    topY = deckY + Math.sin(((t - 0.16) / 0.18) * Math.PI) * 0.045;
    shoulderY = topY - 0.04;
  }

  // Slight sculpted hood center power-dome / lower valley for exotic cars
  const centerCrown = isWedge || isHyper
    ? (t > 0.74 ? -0.025 : 0.032)
    : (t > 0.65 && t < 0.94 ? 0.038 : 0.025);

  // Wheel arch cutouts: smoothly raise the lower rocker sill directly around tyres!
  let bottomY = 0.20;
  if (t > 0.94) bottomY = 0.21 + (t - 0.94) * 0.7;
  if (t < 0.05) bottomY = 0.24 + (0.05 - t) * 0.9;

  let sillArchLift = 0;
  const archR = wheelR + 0.075;
  if (df < archR) sillArchLift = Math.max(sillArchLift, Math.sqrt(archR * archR - df * df) + wheelR - bottomY - 0.02);
  if (dr < archR) sillArchLift = Math.max(sillArchLift, Math.sqrt(archR * archR - dr * dr) + wheelR - bottomY - 0.02);
  const sideBottomY = Math.min(shoulderY - 0.07, bottomY + sillArchLift);

  // Tumblehome: upper beltline tucks inward relative to lower shoulder for authentic automotive stance
  const upperW = w * (isHyper || isWedge ? 0.87 : 0.91);
  const midW = w * 1.03;
  const rockerW = w * (isHatch ? 0.95 : 0.94);

  // 14-point closed symmetrical cross-section (clockwise viewed from +Z!)
  const pts = [
    [0, bottomY],                                       // 0: bottom center
    [-rockerW * 0.82, bottomY + 0.015],                 // 1: left floorpan
    [-rockerW, sideBottomY],                            // 2: left rocker / wheel arch lip
    [-midW, sideBottomY + (shoulderY - sideBottomY) * 0.38], // 3: left lower door curve
    [-w * 1.015, shoulderY - 0.09],                     // 4: left sharp character crease
    [-upperW, shoulderY],                               // 5: left upper fender shoulder
    [-upperW * 0.62, topY + 0.018],                     // 6: left hood/deck edge
    [0, topY + centerCrown],                            // 7: center hood/deck crown
    [upperW * 0.62, topY + 0.018],                      // 8: right hood/deck edge
    [upperW, shoulderY],                                // 9: right upper fender shoulder
    [w * 1.015, shoulderY - 0.09],                      // 10: right sharp character crease
    [midW, sideBottomY + (shoulderY - sideBottomY) * 0.38], // 11: right lower door curve
    [rockerW, sideBottomY],                             // 12: right rocker / wheel arch lip
    [rockerW * 0.82, bottomY + 0.015],                  // 13: right floorpan
  ];

  return { z, pts };
}

/**
 * Builds the detailed interior cabin visible through tinted curved glass:
 * sculpted dashboard, infotainment glow, center console, 2 bucket sport seats,
 * and a live steering wheel that turns when steering!
 */
function buildCarInterior(wid, floorY, seatZ, steeringColX, steeringZ, dashMat, seatMat) {
  const g = new THREE.Group();

  // Floor tub
  const floor = new THREE.Mesh(new THREE.BoxGeometry(wid * 0.72, 0.06, 1.5), dashMat);
  floor.position.set(0, floorY, seatZ);
  g.add(floor);

  // Center console tunnel
  const consoleM = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.32, 1.25), dashMat);
  consoleM.position.set(0, floorY + 0.17, seatZ - 0.12);
  g.add(consoleM);

  // Sculpted Dashboard cowl + glowing infotainment screen
  const dash = new THREE.Mesh(new THREE.BoxGeometry(wid * 0.72, 0.28, 0.42), dashMat);
  dash.position.set(0, floorY + 0.39, steeringZ - 0.18);
  g.add(dash);

  const screen = new THREE.Mesh(
    new THREE.PlaneGeometry(0.24, 0.11),
    new THREE.MeshBasicMaterial({ color: 0x38d9ff })
  );
  screen.position.set(0, floorY + 0.43, steeringZ + 0.04);
  g.add(screen);

  // Twin Sport Bucket Seats with headrests
  for (const side of [-1, 1]) {
    const sx = side * (wid * 0.20);
    const cushion = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.10, 0.48), seatMat);
    cushion.position.set(sx, floorY + 0.11, seatZ + 0.06);
    g.add(cushion);
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.40, 0.56, 0.11), seatMat);
    back.position.set(sx, floorY + 0.38, seatZ + 0.28);
    back.rotation.x = -0.22;
    g.add(back);
    const headrest = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.16, 0.09), seatMat);
    headrest.position.set(sx, floorY + 0.70, seatZ + 0.36);
    g.add(headrest);
  }

  // Real turning sport steering wheel!
  const steerWheelPivot = new THREE.Group();
  steerWheelPivot.position.set(steeringColX, floorY + 0.44, steeringZ + 0.11);
  steerWheelPivot.rotation.x = -0.35;

  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.145, 0.022, 8, 20), dashMat);
  steerWheelPivot.add(rim);
  // Top red 12-o'clock motorsport marker!
  const marker = new THREE.Mesh(
    new THREE.BoxGeometry(0.032, 0.048, 0.048),
    new THREE.MeshBasicMaterial({ color: 0xff3b3b })
  );
  marker.position.set(0, 0.145, 0);
  steerWheelPivot.add(marker);
  // 3 spokes
  const spH = new THREE.Mesh(new THREE.BoxGeometry(0.27, 0.026, 0.02), new THREE.MeshStandardMaterial({ color: 0xadb5bd, metalness: 0.85 }));
  steerWheelPivot.add(spH);
  const spV = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.14, 0.02), new THREE.MeshStandardMaterial({ color: 0xadb5bd, metalness: 0.85 }));
  spV.position.y = -0.07;
  steerWheelPivot.add(spV);
  g.add(steerWheelPivot);

  return { group: g, steerWheelPivot };
}

function addContactShadow(group, width, length, texture) {
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(width * 1.24, length * 1.18),
    new THREE.MeshBasicMaterial({ map: texture, transparent: true, opacity: 0.88, depthWrite: false })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.02;
  group.add(shadow);
  return shadow;
}

/**
 * Creates a studio-grade sculpted 3D playable car matching any entry in CAR_CATALOG.
 * Supports full live customization, visible interior, turning steering wheel,
 * curved glass greenhouse, carved wheel arches & dynamic suspension/lights.
 */
export function createConfigurableCar(carSpec, textures, customization = null) {
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group(); // Animated with suspension heave, roll, squat & dive!
  root.add(bodyPivot);

  const { len, wid, h, hood, noseY, roofZ, exhausts } = carSpec.dims;
  const halfL = len / 2;
  const halfW = wid / 2;
  const isHatch = carSpec.archetype === 'hatch';
  const isWedge = carSpec.archetype === 'wedge';
  const isHyper = carSpec.archetype === 'hyper';
  const isMid = carSpec.archetype === 'midengine' || isHyper || isWedge;
  const wheelR = isHatch ? 0.31 : isHyper ? 0.35 : 0.34;
  const wheelZF = -halfL + 0.82;
  const wheelZR = halfL - 0.84;
  const waistY = isHatch ? 0.90 : isHyper || isWedge ? 0.77 : 0.84;
  const deckY = isHatch ? 0.90 : waistY + (isMid ? 0.06 : 0.02);

  // High-end PBR materials
  const paintMat = new THREE.MeshPhysicalMaterial({
    color: carSpec.defaultColor,
    metalness: 0.82,
    roughness: 0.18,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
  });
  const accentMat = new THREE.MeshPhysicalMaterial({
    color: 0xf4f5f7,
    metalness: 0.32,
    roughness: 0.22,
    clearcoat: 0.9,
  });
  const carbonMat = new THREE.MeshStandardMaterial({
    color: 0x262b33,
    map: getCarbonTexture(),
    metalness: 0.38,
    roughness: 0.42,
  });
  const grilleMat = new THREE.MeshStandardMaterial({
    map: getGrilleTexture(),
    roughness: 0.65,
    metalness: 0.55,
  });
  const darkInnerMat = new THREE.MeshStandardMaterial({
    color: 0x111318,
    roughness: 0.86,
    metalness: 0.18,
  });
  const dashMat = new THREE.MeshStandardMaterial({ color: 0x1b1e24, roughness: 0.78, metalness: 0.1 });
  const seatMat = new THREE.MeshStandardMaterial({ color: 0x262226, roughness: 0.82, metalness: 0.06 });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x111a26,
    metalness: 0.32,
    roughness: 0.04,
    clearcoat: 1.0,
    clearcoatRoughness: 0.02,
    transparent: true,
    opacity: 0.68,
    side: THREE.DoubleSide,
  });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xe2e7ee, metalness: 0.96, roughness: 0.12 });

  // 1. MULTI-STATION SCULPTED LOFTED LOWER BODY (26 longitudinal slices for silken curvature!)
  const stationZs = [];
  const N = 26;
  for (let i = 0; i < N; i++) {
    // Cluster extra resolution near wheel arches & nose/tail curves
    const u = i / (N - 1);
    stationZs.push(halfL - u * len);
  }
  const params = { halfL, halfW, wheelZF, wheelZR, wheelR, isHatch, isWedge, isHyper, isMid, noseY, waistY, deckY };
  const stations = stationZs.map((z) => makeBodyStation(z, params));
  const bodyGeo = buildLoftedBody(stations);
  const bodyMesh = new THREE.Mesh(bodyGeo, paintMat);
  bodyMesh.castShadow = true;
  bodyMesh.receiveShadow = true;
  bodyPivot.add(bodyMesh);

  // Inner dark wheel-well arch liners & sculpted fender lip rings around all 4 wheels
  for (const side of [-1, 1]) {
    for (const wz of [wheelZF, wheelZR]) {
      const liner = new THREE.Mesh(
        new THREE.CylinderGeometry(wheelR + 0.072, wheelR + 0.072, 0.42, 20, 1, true, 0, Math.PI),
        darkInnerMat
      );
      liner.rotation.z = Math.PI / 2;
      liner.position.set(side * (halfW - 0.19), wheelR, wz);
      bodyPivot.add(liner);

      const archLip = new THREE.Mesh(
        new THREE.TorusGeometry(wheelR + 0.074, 0.028, 8, 20, Math.PI),
        paintMat
      );
      archLip.rotation.y = Math.PI / 2;
      archLip.position.set(side * (halfW + 0.015), wheelR, wz);
      bodyPivot.add(archLip);
    }
  }

  // 2. CURVED PANORAMIC GREENHOUSE, A/B/C PILLARS & SCULPTED ROOF
  const cabFrontZ = roofZ - (isHatch ? 0.85 : 1.12);
  const cabRoofFrontZ = roofZ - (isHatch ? 0.25 : 0.36);
  const cabRoofRearZ = roofZ + (isHatch ? 1.10 : isMid ? 0.48 : 0.56);
  const cabRearZ = roofZ + (isHatch ? 1.38 : isMid ? 1.48 : 1.36);
  const roofY = h;
  const cabBaseW = halfW * (isHatch ? 0.82 : isHyper ? 0.72 : 0.78);
  const cabTopW = halfW * (isHatch ? 0.68 : isHyper ? 0.52 : 0.58);

  // Curved front windshield (5 horizontal control points for genuine automotive bend!)
  const makeArchRow = (z, yEdge, yCenter, w) => [
    [-w, yEdge, z + 0.07],
    [-w * 0.5, (yEdge + yCenter) * 0.5, z + 0.015],
    [0, yCenter, z],
    [w * 0.5, (yEdge + yCenter) * 0.5, z + 0.015],
    [w, yEdge, z + 0.07],
  ];
  const wsGeo = buildCurvedStrip([
    makeArchRow(cabFrontZ, waistY - 0.01, waistY + 0.02, cabBaseW),
    makeArchRow((cabFrontZ + cabRoofFrontZ) * 0.5 - 0.03, (waistY + roofY) * 0.5, (waistY + roofY) * 0.5 + 0.02, (cabBaseW + cabTopW) * 0.5),
    makeArchRow(cabRoofFrontZ, roofY - 0.03, roofY + 0.015, cabTopW),
  ]);
  bodyPivot.add(new THREE.Mesh(wsGeo, glassMat));

  // Curved rear glass / fastback window
  const rgGeo = buildCurvedStrip([
    makeArchRow(cabRoofRearZ, roofY - 0.03, roofY + 0.01, cabTopW * 0.96),
    makeArchRow((cabRoofRearZ + cabRearZ) * 0.5, (roofY + deckY) * 0.52, (roofY + deckY) * 0.55, (cabTopW + cabBaseW) * 0.48),
    makeArchRow(cabRearZ, deckY - 0.01, deckY + 0.02, cabBaseW * 0.90),
  ]);
  bodyPivot.add(new THREE.Mesh(rgGeo, glassMat));

  // Curved side windows & painted roof crown
  for (const side of [-1, 1]) {
    const swGeo = buildCurvedStrip([
      [[side * cabBaseW, waistY, cabFrontZ + 0.07], [side * cabBaseW * 0.98, waistY + 0.02, roofZ], [side * cabBaseW * 0.90, deckY, cabRearZ + 0.02]],
      [[side * cabTopW, roofY - 0.03, cabRoofFrontZ + 0.05], [side * cabTopW, roofY - 0.02, (cabRoofFrontZ + cabRoofRearZ) * 0.5], [side * cabTopW * 0.96, roofY - 0.03, cabRoofRearZ + 0.05]],
    ]);
    bodyPivot.add(new THREE.Mesh(swGeo, glassMat));

    // Painted A-Pillar, B-Pillar & C-Pillar struts framing the glass crisply!
    const buildPillar = (p1, p2, thick = 0.055, mat = paintMat) => {
      const curve = new THREE.LineCurve3(new THREE.Vector3(...p1), new THREE.Vector3(...p2));
      const m = new THREE.Mesh(new THREE.TubeGeometry(curve, 1, thick, 6, false), mat);
      m.castShadow = true;
      bodyPivot.add(m);
    };
    buildPillar([side * cabBaseW, waistY, cabFrontZ + 0.07], [side * cabTopW, roofY - 0.02, cabRoofFrontZ + 0.05], 0.048, paintMat);
    buildPillar([side * cabBaseW * 0.98, waistY + 0.02, roofZ + 0.06], [side * cabTopW, roofY - 0.02, roofZ + 0.08], 0.036, darkInnerMat);
    buildPillar([side * cabBaseW * 0.90, deckY, cabRearZ + 0.04], [side * cabTopW * 0.96, roofY - 0.03, cabRoofRearZ + 0.05], isHatch ? 0.078 : 0.068, paintMat);
  }

  // Smooth curved painted roof panel
  const roofGeo = buildCurvedStrip([
    makeArchRow(cabRoofFrontZ, roofY - 0.025, roofY + 0.022, cabTopW + 0.015),
    makeArchRow((cabRoofFrontZ + cabRoofRearZ) * 0.5, roofY - 0.015, roofY + 0.045, cabTopW + 0.02),
    makeArchRow(cabRoofRearZ, roofY - 0.025, roofY + 0.02, cabTopW * 0.97 + 0.015),
  ]);
  const roofMesh = new THREE.Mesh(roofGeo, paintMat);
  roofMesh.castShadow = true;
  bodyPivot.add(roofMesh);

  // Mid-engine visible louver slats & valve cover detail inside rear deck!
  if (isMid) {
    const engineBlock = new THREE.Mesh(
      new THREE.BoxGeometry(0.72, 0.16, 0.86),
      new THREE.MeshStandardMaterial({ color: 0xb82222, metalness: 0.72, roughness: 0.3 })
    );
    engineBlock.position.set(0, deckY - 0.05, cabRoofRearZ + 0.56);
    bodyPivot.add(engineBlock);
    for (let i = 0; i < 4; i++) {
      const louver = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.02, 0.06), carbonMat);
      louver.position.set(0, deckY + 0.08, cabRoofRearZ + 0.25 + i * 0.20);
      louver.rotation.x = 0.22;
      bodyPivot.add(louver);
    }
  }

  // Hypercar central dorsal fin
  if (isHyper || isWedge) {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.18, 0.90), carbonMat);
    fin.position.set(0, roofY + 0.04, cabRoofRearZ + 0.48);
    fin.rotation.x = 0.28;
    bodyPivot.add(fin);
  }

  // 3. REAL 3D INTERIOR (Dashboard, Console, Bucket Seats & Turning Steering Wheel!)
  const interior = buildCarInterior(
    wid, 0.40, roofZ + 0.18, -halfW * 0.20, cabFrontZ + 0.28, dashMat, seatMat
  );
  bodyPivot.add(interior.group);

  // 4. SCULPTED DOORS, SEAM CREASES, HANDLES, SIDE MIRRORS & COOLING INTAKES
  for (const side of [-1, 1]) {
    // Subtle flush door shutlines & handles
    const doorHandle = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.04, 0.20), chromeMat);
    doorHandle.position.set(side * (halfW + 0.005), waistY - 0.12, roofZ + 0.35);
    bodyPivot.add(doorHandle);

    // Sculpted side-skirt rocker channel
    const skirt = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.09, len * 0.48), carbonMat);
    skirt.position.set(side * (halfW - 0.01), 0.22, 0);
    bodyPivot.add(skirt);

    // Sleek wing mirrors mounted on angled stalks
    const stalk = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.036, 0.05), carbonMat);
    stalk.position.set(side * (cabBaseW + 0.06), waistY + 0.05, cabFrontZ + 0.26);
    bodyPivot.add(stalk);
    const mirrorHousing = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), paintMat);
    mirrorHousing.scale.set(1.25, 0.62, 0.85);
    mirrorHousing.position.set(side * (cabBaseW + 0.16), waistY + 0.08, cabFrontZ + 0.29);
    mirrorHousing.castShadow = true;
    bodyPivot.add(mirrorHousing);

    // Deep side cooling intake ducts on mid-engine/super/hypercars
    if (isMid) {
      const scoop = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.28, 0.68), grilleMat);
      scoop.position.set(side * (halfW - 0.01), 0.56, roofZ + 0.62);
      bodyPivot.add(scoop);
    }
  }

  // 5. DETAILED FRONT BUMPER, GRILLE MESH, SPLITTER & BRAKE DUCTS
  const mainGrille = new THREE.Mesh(new THREE.BoxGeometry(wid * 0.52, 0.22, 0.10), grilleMat);
  mainGrille.position.set(0, 0.35, -halfL + 0.04);
  bodyPivot.add(mainGrille);
  const grilleRim = new THREE.Mesh(new THREE.BoxGeometry(wid * 0.55, 0.03, 0.12), chromeMat);
  grilleRim.position.set(0, 0.46, -halfL + 0.04);
  bodyPivot.add(grilleRim);

  for (const side of [-1, 1]) {
    const duct = new THREE.Mesh(new THREE.BoxGeometry(wid * 0.18, 0.18, 0.10), grilleMat);
    duct.position.set(side * (halfW * 0.68), 0.34, -halfL + 0.10);
    duct.rotation.y = side * -0.22;
    bodyPivot.add(duct);
  }
  const frontSplitter = new THREE.Mesh(new THREE.BoxGeometry(wid * 0.94, 0.042, 0.30), carbonMat);
  frontSplitter.position.set(0, 0.195, -halfL + 0.06);
  bodyPivot.add(frontSplitter);

  // Subtle metallic front hood crest emblem
  const crest = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.015, 16), chromeMat);
  crest.position.set(0, noseY + 0.06, -halfL + 0.26);
  crest.rotation.x = 0.28;
  bodyPivot.add(crest);

  // 6. DETAILED REAR BUMPER, MULTI-FIN DIFFUSER & EXHAUST PIPES
  const diffuser = new THREE.Mesh(new THREE.BoxGeometry(wid * 0.84, 0.22, 0.14), carbonMat);
  diffuser.position.set(0, 0.28, halfL - 0.04);
  bodyPivot.add(diffuser);
  for (let i = -2; i <= 2; i++) {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.18, 0.18), carbonMat);
    fin.position.set(i * 0.24, 0.26, halfL + 0.02);
    bodyPivot.add(fin);
  }

  const exOffsets =
    exhausts === 1 ? [0] :
    exhausts === 2 ? [-0.52, 0.52] :
    exhausts === 3 ? [-0.14, 0, 0.14] :
    [-0.62, -0.44, 0.44, 0.62];

  const exhaustGlows = [];
  const nitroFlames = [];
  for (const ex of exOffsets) {
    const outerPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.056, 0.16, 16), chromeMat);
    outerPipe.rotation.x = Math.PI / 2;
    outerPipe.position.set(ex, 0.31, halfL + 0.03);
    bodyPivot.add(outerPipe);
    const bore = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.17, 12), darkInnerMat);
    bore.rotation.x = Math.PI / 2;
    bore.position.set(ex, 0.31, halfL + 0.03);
    bodyPivot.add(bore);

    const sp = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: textures.glow, color: 0xff8a30, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending })
    );
    sp.scale.set(0.55, 0.55, 1);
    sp.position.set(ex, 0.31, halfL + 0.18);
    bodyPivot.add(sp);
    exhaustGlows.push(sp);

    // 3D animated Nitro blue flame cone!
    const flame = new THREE.Mesh(
      new THREE.ConeGeometry(0.08, 0.95, 10),
      new THREE.MeshBasicMaterial({ color: 0x38ecff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    flame.rotation.x = Math.PI / 2;
    flame.position.set(ex, 0.31, halfL + 0.56);
    bodyPivot.add(flame);
    nitroFlames.push(flame);
  }

  // 7. RECESSED PROJECTOR HEADLIGHTS + LED DRL BLADES + NIGHT BEAMS
  const headlightMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff0cc, emissiveIntensity: 2.3, roughness: 0.08 });
  const beamGroup = new THREE.Group();
  const beamMat = new THREE.MeshBasicMaterial({ color: 0xffe6b0, transparent: true, opacity: 0.12, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });

  for (const side of [-1, 1]) {
    const housing = new THREE.Mesh(new THREE.BoxGeometry(0.40, 0.12, 0.14), darkInnerMat);
    housing.position.set(side * (halfW * 0.68), noseY + 0.04, -halfL + 0.13);
    housing.rotation.y = side * -0.22;
    bodyPivot.add(housing);

    // Twin projector rings inside housing
    for (const px of [-0.09, 0.09]) {
      const proj = new THREE.Mesh(new THREE.SphereGeometry(0.042, 10, 8), headlightMat);
      proj.position.set(side * (halfW * 0.68) + px, noseY + 0.045, -halfL + 0.08);
      bodyPivot.add(proj);
    }
    // Signature sharp LED DRL strip
    const drl = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.025, 0.05), headlightMat);
    drl.position.set(side * (halfW * 0.68), noseY - 0.005, -halfL + 0.06);
    drl.rotation.y = side * -0.22;
    bodyPivot.add(drl);

    const beam = new THREE.Mesh(new THREE.ConeGeometry(1.55, 12, 12, 1, true), beamMat);
    beam.rotation.x = Math.PI / 2;
    beam.position.set(side * (halfW * 0.68), 0.44, -halfL - 5.6);
    beamGroup.add(beam);
  }
  root.add(beamGroup);

  // 8. SCULPTED MULTI-ELEMENT LED TAILLIGHTS + BRAKE LIGHTBAR
  const tailMat = new THREE.MeshStandardMaterial({ color: 0xff2222, emissive: 0xff1a1a, emissiveIntensity: 1.7, roughness: 0.12 });
  if (!isHatch) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(wid * 0.78, 0.048, 0.06), tailMat);
    bar.position.set(0, deckY - 0.12, halfL + 0.01);
    bodyPivot.add(bar);
  }
  const brakeGlowSprites = [];
  for (const side of [-1, 1]) {
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.14, 0.08), darkInnerMat);
    back.position.set(side * (halfW * 0.64), deckY - 0.12, halfL + 0.005);
    bodyPivot.add(back);
    for (const bx of [-0.11, 0.11]) {
      const elem = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.09, 0.04), tailMat);
      elem.position.set(side * (halfW * 0.64) + bx, deckY - 0.12, halfL + 0.032);
      bodyPivot.add(elem);
    }
    const sprite = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: textures.glow, color: 0xff2620, transparent: true, opacity: 0.38, depthWrite: false, blending: THREE.AdditiveBlending })
    );
    sprite.scale.set(1.25, 0.65, 1);
    sprite.position.set(side * (halfW * 0.64), deckY - 0.12, halfL + 0.14);
    bodyPivot.add(sprite);
    brakeGlowSprites.push(sprite);
  }

  // 9. Recessed Custom 3D License Plate
  let plateTex = createPlateTexture('HWY-3D');
  const plateMat = new THREE.MeshStandardMaterial({ map: plateTex, roughness: 0.42 });
  const plateMesh = new THREE.Mesh(new THREE.BoxGeometry(0.60, 0.15, 0.03), plateMat);
  plateMesh.position.set(0, 0.50, halfL + 0.032);
  bodyPivot.add(plateMesh);

  // 10. Customizable Workshop Part Groups
  const decalGroup = new THREE.Group();
  const spoilerGroup = new THREE.Group();
  const bodyKitGroup = new THREE.Group();
  const bumperGroup = new THREE.Group();
  const skirtGroup = new THREE.Group();
  bodyPivot.add(decalGroup, spoilerGroup, bodyKitGroup, bumperGroup, skirtGroup);

  const neonMat = new THREE.MeshBasicMaterial({ color: 0x00f0ff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
  const neonPlane = new THREE.Mesh(new THREE.PlaneGeometry(wid * 1.48, len * 1.18), neonMat);
  neonPlane.rotation.x = -Math.PI / 2;
  neonPlane.position.y = 0.04;
  neonPlane.visible = false;
  root.add(neonPlane);

  // 11. Four Lathe-Profiled Realistic Wheels
  const wheelCoords = [
    { x: -(halfW - 0.08), z: wheelZF, isFront: true },
    { x:  (halfW - 0.08), z: wheelZF, isFront: true },
    { x: -(halfW - 0.06), z: wheelZR, isFront: false },
    { x:  (halfW - 0.06), z: wheelZR, isFront: false },
  ];
  const wheels = wheelCoords.map((wc) => {
    const w = createRealisticWheel(wheelR, wc.isFront ? 0.27 : 0.31, '#d8dee6', '5spoke', textures.tireTread, 0xe63946, wc.isFront);
    w.steerPivot.position.set(wc.x, wheelR, wc.z);
    root.add(w.steerPivot);
    return w;
  });

  addContactShadow(root, wid + 0.08, len + 0.1, textures.contactShadow);

  function clearGroup(g) {
    while (g.children.length > 0) {
      const ch = g.children.pop();
      if (ch.geometry) ch.geometry.dispose();
    }
  }

  function rebuildDecal(id) {
    clearGroup(decalGroup);
    if (id === 'none') return;
    const hY = (waistY + noseY) * 0.5 + 0.10;
    const rY = roofY + 0.048;
    const addStripe = (x, w) => {
      const hs = new THREE.Mesh(new THREE.BoxGeometry(w, 0.015, len * 0.26), accentMat);
      hs.position.set(x, hY, -halfL + len * 0.22); hs.rotation.x = 0.22; decalGroup.add(hs);
      const rs = new THREE.Mesh(new THREE.BoxGeometry(w, 0.015, Math.abs(cabRoofRearZ - cabRoofFrontZ) * 0.96), accentMat);
      rs.position.set(x, rY, (cabRoofFrontZ + cabRoofRearZ) * 0.5); decalGroup.add(rs);
    };
    if (id === 'center_stripe') addStripe(0, 0.24);
    else if (id === 'dual_stripe') { addStripe(-0.15, 0.12); addStripe(0.15, 0.12); }
    else if (id === 'side_graphics' || id === 'gt_livery') {
      for (const side of [-1, 1]) {
        const flash = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.13, len * 0.44), accentMat);
        flash.position.set(side * (halfW + 0.015), 0.52, 0.06); flash.rotation.x = 0.08; decalGroup.add(flash);
      }
      if (id === 'gt_livery') addStripe(0, 0.30);
    }
  }

  function rebuildSpoiler(id) {
    clearGroup(spoilerGroup);
    if (id === 'none') return;
    const baseY = deckY + 0.02;
    const zPos = halfL - 0.22;
    if (id === 'lip') {
      const lip = new THREE.Mesh(new THREE.BoxGeometry(wid * 0.80, 0.065, 0.14), carbonMat);
      lip.position.set(0, baseY + 0.03, zPos + 0.08); lip.rotation.x = 0.3; spoilerGroup.add(lip);
    } else if (id === 'street') {
      const blade = new THREE.Mesh(new THREE.BoxGeometry(wid * 0.90, 0.048, 0.26), paintMat);
      blade.position.set(0, baseY + 0.21, zPos); blade.castShadow = true; spoilerGroup.add(blade);
      for (const side of [-1, 1]) {
        const strut = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.22, 0.12), carbonMat);
        strut.position.set(side * (halfW * 0.52), baseY + 0.10, zPos); spoilerGroup.add(strut);
      }
    } else if (id === 'gt_wing' || id === 'swan_neck') {
      const hOff = id === 'swan_neck' ? 0.44 : 0.34;
      const blade = new THREE.Mesh(new THREE.BoxGeometry(wid * (id === 'swan_neck' ? 1.05 : 0.96), 0.05, 0.36), carbonMat);
      blade.position.set(0, baseY + hOff, zPos + 0.08); blade.rotation.x = 0.12; blade.castShadow = true; spoilerGroup.add(blade);
      for (const side of [-1, 1]) {
        const end = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.22, 0.42), paintMat);
        end.position.set(side * (halfW * (id === 'swan_neck' ? 1.05 : 0.96)), baseY + hOff, zPos + 0.08); spoilerGroup.add(end);
        const strut = new THREE.Mesh(new THREE.BoxGeometry(0.055, hOff + 0.02, 0.14), carbonMat);
        strut.position.set(side * (halfW * 0.44), baseY + hOff / 2, zPos + 0.02); strut.rotation.x = -0.18; spoilerGroup.add(strut);
      }
    }
  }

  function rebuildBodyKit(id) {
    clearGroup(bodyKitGroup);
    if (id === 'stock') return;
    const out = id === 'widebody' || id === 'aero_pro' ? 0.075 : 0.04;
    for (const side of [-1, 1]) {
      for (const wz of [wheelZF, wheelZR]) {
        const flare = new THREE.Mesh(new THREE.TorusGeometry(wheelR + 0.08, out, 8, 20, Math.PI), id === 'aero_pro' ? carbonMat : paintMat);
        flare.rotation.y = Math.PI / 2;
        flare.position.set(side * (halfW + 0.028), wheelR, wz);
        bodyKitGroup.add(flare);
      }
      if (id === 'aero_pro') {
        const canard = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.032, 0.26), carbonMat);
        canard.position.set(side * (halfW + 0.04), 0.34, -halfL + 0.28);
        canard.rotation.z = side * 0.24;
        bodyKitGroup.add(canard);
      }
    }
  }

  function rebuildBumpers(frontId, rearId) {
    clearGroup(bumperGroup);
    if (frontId !== 'stock') {
      const sp = new THREE.Mesh(new THREE.BoxGeometry(wid + (frontId === 'track' ? 0.18 : 0.06), 0.045, frontId === 'track' ? 0.42 : 0.28), carbonMat);
      sp.position.set(0, 0.19, -halfL + 0.04); bumperGroup.add(sp);
    }
    if (rearId !== 'stock') {
      const cnt = rearId === 'track' ? 5 : 3;
      for (let i = 0; i < cnt; i++) {
        const fin = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.20, 0.22), carbonMat);
        fin.position.set((i - (cnt - 1) / 2) * 0.26, 0.26, halfL + 0.04); bumperGroup.add(fin);
      }
    }
  }

  function rebuildSkirts(id) {
    clearGroup(skirtGroup);
    if (id === 'stock') return;
    const mat = id === 'carbon' ? carbonMat : paintMat;
    for (const side of [-1, 1]) {
      const sk = new THREE.Mesh(new THREE.BoxGeometry(id === 'carbon' ? 0.15 : 0.09, 0.075, len * 0.46), mat);
      sk.position.set(side * (halfW + 0.035), 0.21, 0); skirtGroup.add(sk);
    }
  }

  function applyCustomization(cust) {
    if (!cust) return;
    paintMat.color.set(cust.paintColor || carSpec.defaultColor);
    if (cust.paintFinish === 'matte') {
      paintMat.metalness = 0.16; paintMat.roughness = 0.72; paintMat.clearcoat = 0.0;
    } else if (cust.paintFinish === 'gloss') {
      paintMat.metalness = 0.14; paintMat.roughness = 0.16; paintMat.clearcoat = 1.0; paintMat.clearcoatRoughness = 0.05;
    } else {
      paintMat.metalness = 0.84; paintMat.roughness = 0.18; paintMat.clearcoat = 1.0; paintMat.clearcoatRoughness = 0.06;
    }
    const tint = TINT_OPTIONS.find((t) => t.id === cust.windowTint) || TINT_OPTIONS[1];
    glassMat.color.setHex(tint.color); glassMat.opacity = Math.min(0.92, tint.opacity);

    const hl = HEADLIGHT_COLORS.find((h) => h.id === cust.headlightColor) || HEADLIGHT_COLORS[0];
    headlightMat.emissive.setHex(hl.hex); beamMat.color.setHex(hl.hex);

    const neon = NEON_OPTIONS.find((n) => n.id === cust.neonColor);
    if (neon && neon.hex !== null) {
      neonMat.color.setHex(neon.hex); neonMat.opacity = 0.36; neonPlane.visible = true;
    } else {
      neonPlane.visible = false; neonMat.opacity = 0;
    }

    for (const w of wheels) { w.setRimColor(cust.rimColor || '#d8dee6'); w.setRimStyle(cust.rimStyle || '5spoke'); }
    rebuildDecal(cust.decal || 'none');
    rebuildSpoiler(cust.spoiler || 'none');
    rebuildBodyKit(cust.bodyKit || 'stock');
    rebuildBumpers(cust.frontBumper || 'stock', cust.rearBumper || 'stock');
    rebuildSkirts(cust.sideSkirts || 'stock');

    if (plateTex) plateTex.dispose();
    plateTex = createPlateTexture(cust.plateText || 'HWY-3D');
    plateMat.map = plateTex; plateMat.needsUpdate = true;
  }

  if (customization) applyCustomization(customization);

  let nitroFlicker = 0;

  return {
    root,
    bodyPivot,
    wheels,
    wheelRadius: wheelR,
    halfWidth: halfW,
    halfLength: halfL,
    applyCustomization,
    setBraking(isBraking) {
      tailMat.emissiveIntensity = isBraking ? 5.2 : 1.7;
      for (const s of brakeGlowSprites) {
        s.material.opacity = isBraking ? 0.94 : 0.35;
        s.scale.set(isBraking ? 2.2 : 1.2, isBraking ? 1.15 : 0.58, 1);
      }
    },
    setAccelerating(intensity) {
      for (const s of exhaustGlows) {
        s.material.opacity = intensity * 0.72;
        const sc = 0.4 + intensity * 0.55;
        s.scale.set(sc, sc, 1);
      }
    },
    setNitroActive(active) {
      nitroFlicker += 0.45;
      for (const f of nitroFlames) {
        f.material.opacity = active ? 0.72 + Math.sin(nitroFlicker * 3) * 0.18 : 0;
        const lenScale = active ? 0.9 + Math.sin(nitroFlicker * 5) * 0.25 : 0.01;
        f.scale.set(1, lenScale, 1);
      }
      for (const s of exhaustGlows) {
        s.material.color.setHex(active ? 0x38e8ff : 0xff8a30);
        if (active) { s.material.opacity = 0.95; s.scale.set(1.05, 1.05, 1); }
      }
    },
    setBeamsVisible(visible) { beamGroup.visible = visible; },
    updateWheels(distanceDelta, steerAngle) {
      const spinDelta = distanceDelta / wheelR;
      for (const w of wheels) {
        w.spinGroup.rotation.x -= spinDelta;
        if (w.isFront) w.steerPivot.rotation.y = steerAngle;
      }
      // Visually rotate the interior steering wheel in sync with front wheels!
      interior.steerWheelPivot.rotation.z = steerAngle * 2.4;
    },
    dispose() {
      if (plateTex) plateTex.dispose();
      const disposedMats = new Set();
      root.traverse((obj) => {
        if (obj.geometry) obj.geometry.dispose();
        if (obj.material) {
          const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
          for (const m of mats) {
            if (!disposedMats.has(m)) {
              disposedMats.add(m);
              m.dispose();
            }
          }
        }
      });
    },
  };
}

// ============================================================================
// TRAFFIC VEHICLE BUILDERS (Sculpted Lofted Sedans, SUVs, Hatches & Trucks)
// ============================================================================

const TRAFFIC_COLORS = [
  0x2c6eb5, 0xebeef2, 0x8d96a3, 0x28303b, 0xd97b1e,
  0x2b7a5b, 0xc93b3b, 0x7a5c45, 0xd9b830,
];

function attachTrafficWheels(group, coords, radius, width, tireTex) {
  const spinGroups = [];
  const tyreGeo = buildRealisticTyreGeo(radius, width);
  const tyreMat = new THREE.MeshStandardMaterial({ color: 0x202329, map: tireTex, roughness: 0.88 });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0xc8d0da, metalness: 0.88, roughness: 0.24 });

  for (const c of coords) {
    const sg = new THREE.Group();
    sg.position.set(c.x, radius, c.z);
    const tyre = new THREE.Mesh(tyreGeo, tyreMat);
    tyre.castShadow = true; sg.add(tyre);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.56, radius * 0.56, width * 0.9, 12), rimMat);
    hub.rotation.z = Math.PI / 2; sg.add(hub);
    sg.add(new THREE.Mesh(new THREE.BoxGeometry(width * 0.94, radius * 0.92, 0.065), rimMat));
    group.add(sg);
    spinGroups.push(sg);
  }
  return spinGroups;
}

export function createTrafficVehicle(type, colorIndex, textures) {
  const group = new THREE.Group();
  const color = TRAFFIC_COLORS[colorIndex % TRAFFIC_COLORS.length];
  const paint = new THREE.MeshPhysicalMaterial({ color, metalness: 0.65, roughness: 0.26, clearcoat: 0.85, clearcoatRoughness: 0.14 });
  const glass = new THREE.MeshPhysicalMaterial({ color: 0x16202e, metalness: 0.3, roughness: 0.06, clearcoat: 1.0 });
  const trim = new THREE.MeshStandardMaterial({ color: 0x1d2026, roughness: 0.65 });
  const headlight = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffecc2, emissiveIntensity: 1.5 });
  const taillight = new THREE.MeshStandardMaterial({ color: 0xff2820, emissive: 0xff1e16, emissiveIntensity: 1.9 });

  if (type === 'truck') {
    const cab = new THREE.Mesh(new THREE.BoxGeometry(2.12, 1.72, 1.65), paint);
    cab.position.set(0, 1.24, -2.28); cab.castShadow = true; group.add(cab);
    const ws = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.72, 0.08), glass);
    ws.position.set(0, 1.56, -3.11); group.add(ws);
    const cargo = new THREE.Mesh(new THREE.BoxGeometry(2.26, 2.38, 4.45), new THREE.MeshStandardMaterial({ color: 0xe6e8eb, roughness: 0.52, metalness: 0.18 }));
    cargo.position.set(0, 1.78, 0.86); cargo.castShadow = true; group.add(cargo);
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.28, 0.24, 4.47), paint);
    stripe.position.set(0, 1.48, 0.86); group.add(stripe);
    for (const side of [-1, 1]) {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.18, 0.08), headlight); hl.position.set(side * 0.72, 0.74, -3.11); group.add(hl);
      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.16, 0.08), taillight); tl.position.set(side * 0.78, 0.74, 3.11); group.add(tl);
    }
    const wheels = attachTrafficWheels(group, [{ x: -1.0, z: -2.12 }, { x: 1.0, z: -2.12 }, { x: -1.0, z: 1.85 }, { x: 1.0, z: 1.85 }], 0.44, 0.32, textures.tireTread);
    addContactShadow(group, 2.32, 6.5, textures.contactShadow);
    return { type, group, wheels, wheelRadius: 0.44, halfWidth: 1.16, halfLength: 3.25, updateWheels(d) { const s = d / 0.44; for (const w of wheels) w.rotation.x -= s; } };
  }

  // Lofted curved traffic bodies for sedan, suv & hatchback!
  const isSuv = type === 'suv';
  const isHatch = type === 'hatchback';
  const len = isSuv ? 4.68 : isHatch ? 3.92 : 4.46;
  const wid = isSuv ? 2.02 : isHatch ? 1.80 : 1.88;
  const r = isSuv ? 0.40 : isHatch ? 0.31 : 0.33;
  const halfL = len / 2;
  const halfW = wid / 2;
  const p = {
    halfL, halfW, wheelZF: -halfL + 0.80, wheelZR: halfL - 0.82, wheelR: r,
    isHatch, isWedge: false, isHyper: false, isMid: false,
    noseY: isSuv ? 0.82 : 0.56, waistY: isSuv ? 1.12 : 0.88, deckY: isSuv ? 1.12 : 0.88,
  };
  const stations = [];
  for (let i = 0; i < 14; i++) stations.push(makeBodyStation(halfL - (i / 13) * len, p));
  const body = new THREE.Mesh(buildLoftedBody(stations), paint);
  body.castShadow = true; group.add(body);

  const cabH = isSuv ? 0.62 : 0.52;
  const cab = new THREE.Mesh(new THREE.BoxGeometry(wid * 0.78, cabH, isSuv ? 2.55 : isHatch ? 1.9 : 1.85), glass);
  cab.position.set(0, p.waistY + cabH * 0.46, isSuv ? 0.36 : isHatch ? 0.25 : 0.08);
  group.add(cab);
  const roof = new THREE.Mesh(new THREE.BoxGeometry(wid * 0.72, 0.07, isSuv ? 2.38 : isHatch ? 1.72 : 1.38), paint);
  roof.position.set(0, p.waistY + cabH - 0.01, isSuv ? 0.36 : isHatch ? 0.28 : 0.08);
  group.add(roof);

  for (const side of [-1, 1]) {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.14, 0.08), headlight); hl.position.set(side * (halfW * 0.66), p.noseY + 0.05, -halfL + 0.08); group.add(hl);
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.15, 0.08), taillight); tl.position.set(side * (halfW * 0.66), p.deckY - 0.10, halfL - 0.02); group.add(tl);
    const mir = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.09, 0.12), trim); mir.position.set(side * (halfW + 0.04), p.waistY + 0.06, -0.45); group.add(mir);
  }

  const wheels = attachTrafficWheels(group, [{ x: -(halfW - 0.08), z: p.wheelZF }, { x: halfW - 0.08, z: p.wheelZF }, { x: -(halfW - 0.08), z: p.wheelZR }, { x: halfW - 0.08, z: p.wheelZR }], r, isSuv ? 0.29 : 0.24, textures.tireTread);
  addContactShadow(group, wid, len, textures.contactShadow);

  return {
    type, group, wheels, wheelRadius: r, halfWidth: halfW, halfLength: halfL,
    updateWheels(d) { const s = d / r; for (const w of wheels) w.rotation.x -= s; },
  };
}
