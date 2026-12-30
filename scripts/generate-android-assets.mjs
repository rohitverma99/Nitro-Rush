// ============================================================================
// scripts/generate-android-assets.mjs — Zero-Dependency PNG Generator
// Creates crisp Nitro Rush 3D black/red/orange branded Android launcher icons
// (mdpi..xxxhdpi, round + foreground) and landscape/portrait splash screens.
// ============================================================================

import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const RES = path.join(ROOT, 'android', 'app', 'src', 'main', 'res');

// CRC32 table for valid PNG chunks
const CRC_TABLE = new Uint32Array(256);
for (let i = 0; i < 256; i++) {
  let c = i;
  for (let k = 0; k < 8; k++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
  CRC_TABLE[i] = c >>> 0;
}
function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const t = Buffer.from(type, 'ascii');
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length, 0);
  const crcBuf = Buffer.alloc(4); crcBuf.writeUInt32BE(crc32(Buffer.concat([t, data])), 0);
  return Buffer.concat([len, t, data, crcBuf]);
}
function encodePNG(width, height, rgba) {
  const raw = Buffer.alloc((width * 4 + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (width * 4 + 1)] = 0;
    rgba.copy(raw, y * (width * 4 + 1) + 1, y * width * 4, (y + 1) * width * 4);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr),
    chunk('IDAT', zlib.deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

function mix(a, b, t) { return Math.round(a + (b - a) * Math.max(0, Math.min(1, t))); }
function distToSeg(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1, dy = y2 - y1;
  const len2 = dx * dx + dy * dy;
  let t = len2 > 0 ? ((px - x1) * dx + (py - y1) * dy) / len2 : 0;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

// Draws stylized slanted "NR" emblem (red -> orange metallic gradient)
function isInsideNR(nx, ny, thickness = 0.075) {
  // Normalized emblem coords centered around (0,0), roughly [-0.5, 0.5]
  // Slight racing italic slant
  const sx = nx + ny * 0.16;
  // Letter 'N' (left half: -0.44 .. -0.06)
  const n1 = distToSeg(sx, ny, -0.38, 0.28, -0.38, -0.28);
  const n2 = distToSeg(sx, ny, -0.38, -0.28, -0.10, 0.28);
  const n3 = distToSeg(sx, ny, -0.10, 0.28, -0.10, -0.28);
  // Letter 'R' (right half: 0.06 .. 0.44)
  const r1 = distToSeg(sx, ny, 0.08, 0.28, 0.08, -0.28);
  const r2 = distToSeg(sx, ny, 0.08, -0.28, 0.34, -0.28);
  const r3 = distToSeg(sx, ny, 0.34, -0.28, 0.36, -0.04);
  const r4 = distToSeg(sx, ny, 0.36, -0.04, 0.08, 0.00);
  const r5 = distToSeg(sx, ny, 0.20, 0.00, 0.39, 0.28);
  const d = Math.min(n1, n2, n3, r1, r2, r3, r4, r5);
  return d <= thickness;
}

function renderIcon(size, { round = false, transparentBg = false, emblemScale = 0.68 } = {}) {
  const buf = Buffer.alloc(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      const u = (x + 0.5) / size;
      const v = (y + 0.5) / size;
      const nx = (u - 0.5) / emblemScale;
      const ny = (v - 0.5) / emblemScale;
      const rad = Math.hypot(u - 0.5, v - 0.5);

      if (round && rad > 0.49) {
        buf[idx + 3] = 0;
        continue;
      }

      let r = 10, g = 10, b = 16, a = transparentBg ? 0 : 255;

      if (!transparentBg) {
        // Dark metallic radial glow background
        const glow = Math.max(0, 1 - rad * 1.9);
        r = mix(9, 44, glow * glow);
        g = mix(9, 14, glow * glow);
        b = mix(14, 22, glow * glow);

        // Crisp racing border ring / rounded bevel
        const edgeDist = round ? Math.abs(rad - 0.46) : Math.min(u, 1 - u, v, 1 - v);
        if ((round && edgeDist < 0.022) || (!round && edgeDist < 0.045 && edgeDist > 0.015)) {
          r = mix(255, 255, v);
          g = mix(34, 122, u);
          b = mix(42, 0, u);
        }
      }

      // Draw NR racing emblem
      if (isInsideNR(nx, ny, transparentBg ? 0.085 : 0.082)) {
        const gt = Math.max(0, Math.min(1, (nx + 0.45) * 0.65 + (0.3 - ny) * 0.6));
        r = mix(255, 255, gt);
        g = mix(28, 138, gt);
        b = mix(42, 0, gt);
        a = 255;
      } else if (Math.abs(ny - 0.36) < 0.032 && Math.abs(nx) < 0.42) {
        // Speed underline slash
        r = 255; g = mix(60, 165, (nx + 0.42) / 0.84); b = 20; a = 255;
      }

      buf[idx] = r; buf[idx + 1] = g; buf[idx + 2] = b; buf[idx + 3] = a;
    }
  }
  return encodePNG(size, size, buf);
}

function renderSplash(width, height) {
  const buf = Buffer.alloc(width * height * 4);
  const emblemPx = Math.min(width, height) * 0.34;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = (y * width + x) * 4;
      const u = (x + 0.5) / width;
      const v = (y + 0.5) / height;
      const distC = Math.hypot(u - 0.5, v - 0.5);
      const glow = Math.max(0, 1 - distC * 1.65);

      let r = mix(9, 48, glow * glow);
      let g = mix(9, 14, glow * glow);
      let b = mix(13, 18, glow * glow);

      const nx = (x - width / 2) / emblemPx;
      const ny = (y - height / 2) / emblemPx;
      if (isInsideNR(nx, ny, 0.075)) {
        const gt = Math.max(0, Math.min(1, (nx + 0.45) * 0.7 + (0.3 - ny) * 0.55));
        r = 255; g = mix(28, 138, gt); b = mix(40, 0, gt);
      } else if (Math.abs(ny - 0.37) < 0.025 && Math.abs(nx) < 0.48) {
        r = 255; g = mix(50, 155, (nx + 0.48) / 0.96); b = 15;
      }

      buf[idx] = r; buf[idx + 1] = g; buf[idx + 2] = b; buf[idx + 3] = 255;
    }
  }
  return encodePNG(width, height, buf);
}

function writeAsset(relPath, buffer) {
  const full = path.join(RES, relPath);
  fs.mkdirSync(path.dirname(full), { recursive: true });
  fs.writeFileSync(full, buffer);
}

// Standard Android launcher icon densities
const ICON_SIZES = [
  ['mipmap-mdpi', 48, 108],
  ['mipmap-hdpi', 72, 162],
  ['mipmap-xhdpi', 96, 216],
  ['mipmap-xxhdpi', 144, 324],
  ['mipmap-xxxhdpi', 192, 432],
];

for (const [folder, legacySize, fgSize] of ICON_SIZES) {
  writeAsset(`${folder}/ic_launcher.png`, renderIcon(legacySize, { round: false, emblemScale: 0.74 }));
  writeAsset(`${folder}/ic_launcher_round.png`, renderIcon(legacySize, { round: true, emblemScale: 0.68 }));
  writeAsset(`${folder}/ic_launcher_foreground.png`, renderIcon(fgSize, { transparentBg: true, emblemScale: 0.50 }));
}

// Dark branded splash screens (placeholder — easily replaceable in Android Studio)
writeAsset('drawable/splash.png', renderSplash(640, 480));
const SPLASHES = [
  ['drawable-land-mdpi/splash.png', 480, 320],
  ['drawable-land-hdpi/splash.png', 800, 480],
  ['drawable-land-xhdpi/splash.png', 1280, 720],
  ['drawable-land-xxhdpi/splash.png', 1600, 960],
  ['drawable-port-mdpi/splash.png', 320, 480],
  ['drawable-port-hdpi/splash.png', 480, 800],
  ['drawable-port-xhdpi/splash.png', 720, 1280],
  ['drawable-port-xxhdpi/splash.png', 960, 1600],
];
for (const [rel, w, h] of SPLASHES) {
  writeAsset(rel, renderSplash(w, h));
}

console.log('[generate-android-assets] Generated Nitro Rush 3D icons & splash screens!');
