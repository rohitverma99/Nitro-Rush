// ============================================================================
// main.js — Application Entry Point for Nitro Rush 3D
// ============================================================================

import { createHighwayGame } from './game.js';

function showFatalError(message) {
  const banner = document.getElementById('error-banner');
  const msgEl = document.getElementById('error-message');
  if (msgEl) msgEl.textContent = message;
  if (banner) banner.classList.remove('hidden');
}

function boot() {
  const container = document.getElementById('game-container');
  if (!container) {
    showFatalError('Missing #game-container element.');
    return;
  }

  try {
    window.__SUNSET_HW_GAME__ = createHighwayGame(container);
    // Smoothly fade out the Nitro Rush 3D splash screen once WebGL starts
    const splash = document.getElementById('splash-screen');
    if (splash) {
      requestAnimationFrame(() => {
        splash.classList.add('fade-out');
        setTimeout(() => splash.classList.add('hidden'), 420);
      });
    }
  } catch (err) {
    console.error('Failed to launch Nitro Rush 3D:', err);
    document.getElementById('splash-screen')?.classList.add('hidden');
    showFatalError(
      err?.message ||
        'WebGL is unavailable. Please open this game in Chrome or another modern WebGL browser.'
    );
  }
}

boot();
