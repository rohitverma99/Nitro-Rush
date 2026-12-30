// ============================================================================
// textures.js — Procedural High-Resolution PBR CanvasTexture Generators
// Creates realistic asphalt, tire tracks, lane markings, curbs, guardrails,
// building facades, terrain, tyre treads, coins, glow sprites & road signs.
// ============================================================================

import * as THREE from 'three';

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function configureTexture(canvas, {
  repeatX = 1,
  repeatY = 1,
  srgb = true,
  anisotropy = 4,
  wrapS = THREE.RepeatWrapping,
  wrapT = THREE.RepeatWrapping,
} = {}) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = wrapS;
  tex.wrapT = wrapT;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = anisotropy;
  if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

// Fast deterministic PRNG so textures always look intentional and crisp
function mulberry32(seed) {
  let a = seed >>> 0;
  return function rand() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Generates paired asphalt PBR maps: color, roughness, and bump.
 * UV X spans the full paved width (shoulder + 3 lanes + shoulder = 13.8m).
 * UV Y spans one 20m repeatable cycle along the highway.
 */
function createAsphaltMaps(anisotropy) {
  const W = 512;
  const H = 1024;
  const colorC = makeCanvas(W, H);
  const roughC = makeCanvas(W, H);
  const bumpC = makeCanvas(W, H);

  const ctx = colorC.getContext('2d');
  const rctx = roughC.getContext('2d');
  const bctx = bumpC.getContext('2d');
  const rand = mulberry32(4217);

  // Base dark warm-charcoal asphalt
  ctx.fillStyle = '#2d2f36';
  ctx.fillRect(0, 0, W, H);
  rctx.fillStyle = '#c8c8c8'; // mostly matte asphalt (0.78 roughness)
  rctx.fillRect(0, 0, W, H);
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, W, H);

  // Fine mineral aggregate speckle & micro bumps
  for (let i = 0; i < 48000; i++) {
    const x = rand() * W;
    const y = rand() * H;
    const sz = rand() < 0.8 ? 1 : 2;
    const shade = 34 + Math.floor(rand() * 34);
    ctx.fillStyle = `rgb(${shade},${shade + 1},${shade + 4})`;
    ctx.fillRect(x, y, sz, sz);

    const b = 95 + Math.floor(rand() * 75);
    bctx.fillStyle = `rgb(${b},${b},${b})`;
    bctx.fillRect(x, y, sz, sz);
  }

  // Slight tonal shoulder difference (slightly dustier warm concrete-asphalt edge)
  const shoulderPx = Math.round((1.5 / 13.8) * W);
  ctx.fillStyle = 'rgba(72, 64, 58, 0.38)';
  ctx.fillRect(0, 0, shoulderPx, H);
  ctx.fillRect(W - shoulderPx, 0, shoulderPx, H);

  // Longitudinal tire-wear tracks inside each of the 3 lanes (glossy worn asphalt!)
  const laneFracCenters = [
    (1.5 + 1.8) / 13.8,
    0.5,
    (1.5 + 3.6 * 2 + 1.8) / 13.8,
  ];
  for (const lc of laneFracCenters) {
    const cx = lc * W;
    const tireOffset = (0.85 / 13.8) * W;
    for (const side of [-1, 1]) {
      const tx = cx + side * tireOffset;
      const grad = ctx.createLinearGradient(tx - 16, 0, tx + 16, 0);
      grad.addColorStop(0, 'rgba(18,19,24,0)');
      grad.addColorStop(0.5, 'rgba(14,15,20,0.48)');
      grad.addColorStop(1, 'rgba(18,19,24,0)');
      ctx.fillStyle = grad;
      ctx.fillRect(tx - 16, 0, 32, H);

      // Lower roughness in tire tracks so golden sunset gleams realistically down the highway!
      const rgrad = rctx.createLinearGradient(tx - 18, 0, tx + 18, 0);
      rgrad.addColorStop(0, 'rgba(110,110,110,0)');
      rgrad.addColorStop(0.5, 'rgba(82,82,82,0.75)');
      rgrad.addColorStop(1, 'rgba(110,110,110,0)');
      rctx.fillStyle = rgrad;
      rctx.fillRect(tx - 18, 0, 36, H);
    }
  }

  // Subtle asphalt oil streaks & patching variation
  for (let i = 0; i < 42; i++) {
    const x = shoulderPx + rand() * (W - shoulderPx * 2);
    const y = rand() * H;
    const rw = 10 + rand() * 34;
    const rh = 40 + rand() * 140;
    ctx.fillStyle = `rgba(20, 20, 24, ${0.06 + rand() * 0.08})`;
    ctx.fillRect(x, y, rw, rh);
  }

  // Subtle tar crack seams
  ctx.strokeStyle = 'rgba(16,16,20,0.45)';
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 10; i++) {
    let x = shoulderPx + rand() * (W - shoulderPx * 2);
    let y = rand() * H;
    ctx.beginPath();
    ctx.moveTo(x, y);
    for (let s = 0; s < 6; s++) {
      x += (rand() - 0.5) * 24;
      y += 14 + rand() * 24;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  // Outer rumble strips (subtle corrugated indentations along edges)
  const leftLineX = shoulderPx;
  const rightLineX = W - shoulderPx;
  for (let y = 0; y < H; y += 22) {
    ctx.fillStyle = 'rgba(12,12,16,0.45)';
    ctx.fillRect(leftLineX - 18, y, 12, 8);
    ctx.fillRect(rightLineX + 6, y, 12, 8);
    bctx.fillStyle = '#404040';
    bctx.fillRect(leftLineX - 18, y, 12, 8);
    bctx.fillRect(rightLineX + 6, y, 12, 8);
  }

  // Crisp solid golden-yellow left edge line & white right edge line
  ctx.fillStyle = '#f5b841';
  ctx.fillRect(leftLineX - 4, 0, 8, H);
  ctx.fillStyle = '#f0efe8';
  ctx.fillRect(rightLineX - 4, 0, 8, H);

  // Subtle wear grain over painted lines so they feel grounded
  for (let i = 0; i < 700; i++) {
    const lx = rand() < 0.5 ? leftLineX - 4 + rand() * 8 : rightLineX - 4 + rand() * 8;
    ctx.fillStyle = 'rgba(40,40,44,0.28)';
    ctx.fillRect(lx, rand() * H, 2, 2);
  }

  // Dashed bright white lane separators between the 3 lanes
  const div1 = Math.round(((1.5 + 3.6) / 13.8) * W);
  const div2 = Math.round(((1.5 + 7.2) / 13.8) * W);
  const numDashes = 4;
  const period = H / numDashes;
  const dashLen = period * 0.46;

  ctx.fillStyle = '#f4f2ea';
  rctx.fillStyle = '#9c9c9c';
  for (let i = 0; i < numDashes; i++) {
    const dy = Math.round(i * period + period * 0.25);
    ctx.fillRect(div1 - 4, dy, 8, dashLen);
    ctx.fillRect(div2 - 4, dy, 8, dashLen);
    rctx.fillRect(div1 - 4, dy, 8, dashLen);
    rctx.fillRect(div2 - 4, dy, 8, dashLen);
  }

  // Subtle lane cat's-eye reflector dots embedded beside dashes
  for (let i = 0; i < numDashes; i++) {
    const ry = Math.round(i * period + period * 0.12);
    ctx.fillStyle = '#ffd27a';
    ctx.fillRect(div1 - 3, ry, 6, 5);
    ctx.fillRect(div2 - 3, ry, 6, 5);
  }

  // Generate tangent-space normal map from asphalt heightfield (Sobel filter, linear data!)
  const normC = makeCanvas(W, H);
  const nctx = normC.getContext('2d');
  const bData = bctx.getImageData(0, 0, W, H).data;
  const nImg = nctx.createImageData(W, H);
  const nData = nImg.data;
  const strength = 1.65;
  for (let y = 0; y < H; y++) {
    const yUp = (y - 1 + H) % H;
    const yDn = (y + 1) % H;
    for (let x = 0; x < W; x++) {
      const xLt = (x - 1 + W) % W;
      const xRt = (x + 1) % W;
      const hL = bData[(y * W + xLt) * 4] / 255;
      const hR = bData[(y * W + xRt) * 4] / 255;
      const hU = bData[(yUp * W + x) * 4] / 255;
      const hD = bData[(yDn * W + x) * 4] / 255;
      let dx = (hL - hR) * strength;
      let dy = (hU - hD) * strength;
      let dz = 1.0;
      const inv = 1 / Math.sqrt(dx * dx + dy * dy + dz * dz);
      const idx = (y * W + x) * 4;
      nData[idx] = Math.round((dx * inv * 0.5 + 0.5) * 255);
      nData[idx + 1] = Math.round((dy * inv * 0.5 + 0.5) * 255);
      nData[idx + 2] = Math.round((dz * inv * 0.5 + 0.5) * 255);
      nData[idx + 3] = 255;
    }
  }
  nctx.putImageData(nImg, 0, 0);

  return {
    map: configureTexture(colorC, { repeatX: 1, repeatY: 2, srgb: true, anisotropy }),
    roughnessMap: configureTexture(roughC, { repeatX: 1, repeatY: 2, srgb: false, anisotropy }),
    bumpMap: configureTexture(bumpC, { repeatX: 1, repeatY: 2, srgb: false, anisotropy }),
    normalMap: configureTexture(normC, { repeatX: 1, repeatY: 2, srgb: false, anisotropy }),
  };
}

/**
 * Generates corrugated galvanized steel guardrail texture with subtle rust & bolts.
 */
function createGuardrailTexture(anisotropy) {
  const c = makeCanvas(512, 128);
  const ctx = c.getContext('2d');
  const grad = ctx.createLinearGradient(0, 0, 0, 128);
  grad.addColorStop(0, '#c8cfd6');
  grad.addColorStop(0.22, '#eef2f6');
  grad.addColorStop(0.38, '#77818d');
  grad.addColorStop(0.55, '#d5dbe2');
  grad.addColorStop(0.76, '#6f7984');
  grad.addColorStop(1, '#a9b1ba');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 128);

  const rand = mulberry32(991);
  for (let i = 0; i < 1600; i++) {
    const a = rand() * 0.08;
    ctx.fillStyle = rand() < 0.5 ? `rgba(255,255,255,${a})` : `rgba(30,36,44,${a})`;
    ctx.fillRect(rand() * 512, rand() * 128, 3, 1);
  }

  // Vertical overlap seams & bolt heads
  for (let x = 0; x < 512; x += 128) {
    ctx.fillStyle = 'rgba(35,40,48,0.42)';
    ctx.fillRect(x, 0, 3, 128);
    ctx.fillStyle = '#4a525d';
    ctx.beginPath();
    ctx.arc(x + 12, 34, 4, 0, Math.PI * 2);
    ctx.arc(x + 12, 92, 4, 0, Math.PI * 2);
    ctx.fill();
  }

  return configureTexture(c, { repeatX: 6, repeatY: 1, srgb: true, anisotropy });
}

/**
 * Generates alternating concrete & hazard-accent highway curb strip.
 */
function createCurbTexture(anisotropy) {
  const c = makeCanvas(256, 64);
  const ctx = c.getContext('2d');
  const stripeW = 64;
  for (let x = 0; x < 256; x += stripeW) {
    const alt = (x / stripeW) % 2 === 0;
    ctx.fillStyle = alt ? '#d8d2c8' : '#b84232';
    ctx.fillRect(x, 0, stripeW, 64);
  }
  const rand = mulberry32(55);
  for (let i = 0; i < 900; i++) {
    ctx.fillStyle = `rgba(0,0,0,${rand() * 0.14})`;
    ctx.fillRect(rand() * 256, rand() * 64, 2, 2);
  }
  return configureTexture(c, { repeatX: 10, repeatY: 1, srgb: true, anisotropy });
}

/**
 * Generates rich textured dusk grass / earth embankment texture.
 */
function createTerrainTexture(anisotropy) {
  const c = makeCanvas(512, 512);
  const ctx = c.getContext('2d');
  const rand = mulberry32(7733);

  ctx.fillStyle = '#333626';
  ctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 2400; i++) {
    const x = rand() * 512;
    const y = rand() * 512;
    const r = 4 + rand() * 18;
    const pick = rand();
    if (pick < 0.45) {
      ctx.fillStyle = 'rgba(42, 48, 30, 0.25)';
    } else if (pick < 0.8) {
      ctx.fillStyle = 'rgba(66, 58, 42, 0.22)';
    } else {
      ctx.fillStyle = 'rgba(84, 70, 48, 0.18)';
    }
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  for (let i = 0; i < 12000; i++) {
    const x = rand() * 512;
    const y = rand() * 512;
    const g = 42 + Math.floor(rand() * 34);
    ctx.fillStyle = `rgba(${g + 6},${g + 10},${g - 14},0.35)`;
    ctx.fillRect(x, y, 2, 3);
  }

  return configureTexture(c, { repeatX: 14, repeatY: 22, srgb: true, anisotropy });
}

/**
 * Generates modern architectural building facade textures (diffuse + emissive).
 */
function createBuildingFacade(variant, anisotropy) {
  const c = makeCanvas(256, 512);
  const e = makeCanvas(256, 512);
  const ctx = c.getContext('2d');
  const ectx = e.getContext('2d');
  const rand = mulberry32(1000 + variant * 137);

  const palettes = [
    { wall: '#383d4c', trim: '#292d38', glass: '#506482', lit: '#ffcb80' },
    { wall: '#47424f', trim: '#322e39', glass: '#6e5f78', lit: '#ffbe70' },
    { wall: '#2e3848', trim: '#222a36', glass: '#4c7296', lit: '#ffe0a3' },
    { wall: '#544a4c', trim: '#3b3335', glass: '#7a6765', lit: '#ffd28e' },
  ];
  const p = palettes[variant % palettes.length];

  ctx.fillStyle = p.wall;
  ctx.fillRect(0, 0, 256, 512);
  ectx.fillStyle = '#000000';
  ectx.fillRect(0, 0, 256, 512);

  // Subtle horizontal concrete bands
  const rows = 14;
  const cols = variant % 2 === 0 ? 6 : 4;
  const padX = 10;
  const padY = 10;
  const cellW = (256 - padX * 2) / cols;
  const cellH = (512 - padY * 2) / rows;

  for (let r = 0; r < rows; r++) {
    ctx.fillStyle = p.trim;
    ctx.fillRect(0, padY + r * cellH, 256, 4);

    for (let col = 0; col < cols; col++) {
      const wx = padX + col * cellW + 5;
      const wy = padY + r * cellH + 8;
      const ww = cellW - 10;
      const wh = cellH - 13;

      const isLit = rand() < 0.34;
      if (isLit) {
        const g = ctx.createLinearGradient(wx, wy, wx, wy + wh);
        g.addColorStop(0, p.lit);
        g.addColorStop(1, '#d98a4a');
        ctx.fillStyle = g;
        ctx.fillRect(wx, wy, ww, wh);

        ectx.fillStyle = rand() < 0.5 ? '#b37e3c' : '#8f5e2c';
        ectx.fillRect(wx, wy, ww, wh);
      } else {
        // Cool sky reflection tint inside unlit sunset glass
        const g = ctx.createLinearGradient(wx, wy, wx, wy + wh);
        g.addColorStop(0, p.glass);
        g.addColorStop(0.7, '#343c50');
        g.addColorStop(1, '#9c624d');
        ctx.fillStyle = g;
        ctx.fillRect(wx, wy, ww, wh);
      }

      // Window frame
      ctx.strokeStyle = p.trim;
      ctx.lineWidth = 2;
      ctx.strokeRect(wx, wy, ww, wh);
    }
  }

  return {
    map: configureTexture(c, { repeatX: 1, repeatY: 1, srgb: true, anisotropy }),
    emissiveMap: configureTexture(e, { repeatX: 1, repeatY: 1, srgb: true, anisotropy }),
  };
}

/**
 * Generates radial rubber tire sidewall & tread texture.
 */
function createTireTreadTexture(anisotropy) {
  const c = makeCanvas(256, 128);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#181a1f';
  ctx.fillRect(0, 0, 256, 128);

  // Longitudinal rain grooves
  ctx.fillStyle = '#0d0e11';
  ctx.fillRect(0, 28, 256, 8);
  ctx.fillRect(0, 60, 256, 8);
  ctx.fillRect(0, 92, 256, 8);

  // Angled tread sipes
  ctx.strokeStyle = '#0e0f13';
  ctx.lineWidth = 4;
  for (let x = 0; x < 256; x += 24) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + 12, 28);
    ctx.moveTo(x + 4, 36);
    ctx.lineTo(x + 16, 60);
    ctx.moveTo(x + 16, 68);
    ctx.lineTo(x + 4, 92);
    ctx.moveTo(x + 12, 100);
    ctx.lineTo(x, 128);
    ctx.stroke();
  }

  return configureTexture(c, { repeatX: 4, repeatY: 1, srgb: true, anisotropy });
}

/**
 * Soft radial glow sprite texture (used for headlights, brake flares, streetlights, sparks).
 */
function createGlowTexture() {
  const c = makeCanvas(128, 128);
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 2, 64, 64, 62);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.22, 'rgba(255,244,214,0.85)');
  g.addColorStop(0.55, 'rgba(255,190,110,0.28)');
  g.addColorStop(1, 'rgba(255,140,60,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  return configureTexture(c, {
    repeatX: 1,
    repeatY: 1,
    srgb: true,
    wrapS: THREE.ClampToEdgeWrapping,
    wrapT: THREE.ClampToEdgeWrapping,
  });
}

/**
 * Soft baked contact shadow under vehicles so cars sit firmly on asphalt even on Low graphics.
 */
function createContactShadowTexture() {
  const c = makeCanvas(128, 256);
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(64, 128, 12, 64, 128, 118);
  g.addColorStop(0, 'rgba(0,0,0,0.82)');
  g.addColorStop(0.45, 'rgba(0,0,0,0.52)');
  g.addColorStop(0.75, 'rgba(0,0,0,0.16)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.save();
  ctx.scale(0.58, 1);
  ctx.beginPath();
  ctx.arc(64 / 0.58, 128, 118, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  return configureTexture(c, {
    repeatX: 1,
    repeatY: 1,
    srgb: true,
    wrapS: THREE.ClampToEdgeWrapping,
    wrapT: THREE.ClampToEdgeWrapping,
  });
}

/**
 * Metallic gold embossed coin texture.
 */
function createCoinFaceTexture() {
  const c = makeCanvas(256, 256);
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(108, 98, 16, 128, 128, 128);
  g.addColorStop(0, '#fff2a6');
  g.addColorStop(0.4, '#ffca3a');
  g.addColorStop(0.82, '#d88b0a');
  g.addColorStop(1, '#9c5a04');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);

  // Outer raised ring
  ctx.strokeStyle = '#ffec99';
  ctx.lineWidth = 14;
  ctx.beginPath();
  ctx.arc(128, 128, 104, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = '#995c08';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(128, 128, 90, 0, Math.PI * 2);
  ctx.stroke();

  // Embossed 5-point racing star
  ctx.fillStyle = '#fff5bd';
  ctx.strokeStyle = '#9b5c06';
  ctx.lineWidth = 5;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const angle = (i * Math.PI) / 5 - Math.PI / 2;
    const rad = i % 2 === 0 ? 58 : 26;
    const x = 128 + Math.cos(angle) * rad;
    const y = 128 + Math.sin(angle) * rad;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  return configureTexture(c, {
    repeatX: 1,
    repeatY: 1,
    srgb: true,
    wrapS: THREE.ClampToEdgeWrapping,
    wrapT: THREE.ClampToEdgeWrapping,
  });
}

/**
 * Overhead green highway gantry directional sign texture.
 */
function createHighwaySignTexture(title, subtitle, anisotropy) {
  const c = makeCanvas(512, 160);
  const ctx = c.getContext('2d');
  // Classic highway emerald green
  const g = ctx.createLinearGradient(0, 0, 0, 160);
  g.addColorStop(0, '#0f6a45');
  g.addColorStop(1, '#094b30');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 160);

  // White reflective border
  ctx.strokeStyle = '#f4f7f5';
  ctx.lineWidth = 8;
  ctx.strokeRect(10, 10, 492, 140);

  ctx.fillStyle = '#f8faf8';
  ctx.font = 'bold 46px system-ui, -apple-system, "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, 256, 62);

  ctx.fillStyle = '#ffd666';
  ctx.font = '700 30px system-ui, -apple-system, "Segoe UI", sans-serif';
  ctx.fillText(subtitle, 256, 114);

  return configureTexture(c, {
    repeatX: 1,
    repeatY: 1,
    srgb: true,
    anisotropy,
    wrapS: THREE.ClampToEdgeWrapping,
    wrapT: THREE.ClampToEdgeWrapping,
  });
}

/**
 * Creates all shared textures once and caches them for clean reuse across the game.
 */
export function createTextureLibrary(anisotropy = 4) {
  const asphalt = createAsphaltMaps(anisotropy);
  const buildings = [0, 1, 2, 3].map((v) => createBuildingFacade(v, anisotropy));
  const signs = [
    createHighwaySignTexture('NITRO RUSH  ↑', 'CITY CENTER · 4 KM', anisotropy),
    createHighwaySignTexture('BAYVIEW EXIT  ↗', 'MARINA BLVD · 1 KM', anisotropy),
    createHighwaySignTexture('COASTAL EXPWY  ↑', 'SPEED LIMIT 120', anisotropy),
  ];

  const lib = {
    asphalt,
    guardrail: createGuardrailTexture(anisotropy),
    curb: createCurbTexture(anisotropy),
    terrain: createTerrainTexture(anisotropy),
    tireTread: createTireTreadTexture(anisotropy),
    buildings,
    glow: createGlowTexture(),
    contactShadow: createContactShadowTexture(),
    coinFace: createCoinFaceTexture(),
    signs,
    setAnisotropy(level) {
      const apply = (t) => {
        if (t) {
          t.anisotropy = level;
          t.needsUpdate = true;
        }
      };
      apply(lib.asphalt.map);
      apply(lib.asphalt.roughnessMap);
      apply(lib.asphalt.bumpMap);
      apply(lib.guardrail);
      apply(lib.curb);
      apply(lib.terrain);
      apply(lib.tireTread);
      lib.buildings.forEach((b) => {
        apply(b.map);
        apply(b.emissiveMap);
      });
      lib.signs.forEach(apply);
    },
    dispose() {
      const kill = (t) => t && t.dispose();
      kill(lib.asphalt.map);
      kill(lib.asphalt.roughnessMap);
      kill(lib.asphalt.bumpMap);
      kill(lib.guardrail);
      kill(lib.curb);
      kill(lib.terrain);
      kill(lib.tireTread);
      kill(lib.glow);
      kill(lib.contactShadow);
      kill(lib.coinFace);
      lib.buildings.forEach((b) => {
        kill(b.map);
        kill(b.emissiveMap);
      });
      lib.signs.forEach(kill);
    },
  };

  return lib;
}
