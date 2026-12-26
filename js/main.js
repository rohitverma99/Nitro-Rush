// ============================================================================
// main.js — Application Entry Point for Sunset Highway 3D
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
  } catch (err) {
    console.error('Failed to launch Sunset Highway 3D:', err);
    showFatalError(
      err?.message ||
        'WebGL is unavailable. Please open this game in Chrome or another modern WebGL browser.'
    );
  }
}

boot();
