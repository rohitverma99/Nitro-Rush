// ============================================================================
// scripts/build-web.mjs — Clean Static Web Bundle Builder for Capacitor
// Copies ONLY runtime frontend assets into ./www (NEVER copies server/, qa/,
// node_modules/, .env*, or documentation files into the Android APK!).
// ============================================================================

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'www');

const FILES = ['index.html', 'manifest.json'];
const DIRS = ['css', 'js', 'vendor', 'assets'];

function ensureDir(dir) {
  fs.mkdirSync(dir, { recursive: true });
}

function copyRecursive(src, dest) {
  if (!fs.existsSync(src)) return 0;
  const stat = fs.statSync(src);
  if (stat.isDirectory()) {
    ensureDir(dest);
    let count = 0;
    for (const entry of fs.readdirSync(src)) {
      if (entry.startsWith('.') || entry === 'node_modules') continue;
      count += copyRecursive(path.join(src, entry), path.join(dest, entry));
    }
    return count;
  }
  ensureDir(path.dirname(dest));
  fs.copyFileSync(src, dest);
  return 1;
}

if (fs.existsSync(OUT)) {
  fs.rmSync(OUT, { recursive: true, force: true });
}
ensureDir(OUT);

let totalFiles = 0;
for (const file of FILES) {
  const src = path.join(ROOT, file);
  if (!fs.existsSync(src)) {
    throw new Error(`Required web asset missing: ${file}`);
  }
  totalFiles += copyRecursive(src, path.join(OUT, file));
}

for (const dir of DIRS) {
  const src = path.join(ROOT, dir);
  if (fs.existsSync(src)) {
    totalFiles += copyRecursive(src, path.join(OUT, dir));
  }
}

// Sanity checks so broken builds fail fast before syncing to Android
const requiredOutputs = [
  'index.html',
  'manifest.json',
  'css/style.css',
  'js/main.js',
  'js/game.js',
  'js/postprocess.js',
  'js/color_grading.js',
  'js/reflections.js',
  'js/mp_config.js',
  'vendor/three.module.js',
  'vendor/three.core.js',
];

for (const rel of requiredOutputs) {
  if (!fs.existsSync(path.join(OUT, rel))) {
    throw new Error(`Build verification failed: missing www/${rel}`);
  }
}

console.log(`[build-web] Copied ${totalFiles} runtime web asset files into ./www`);
