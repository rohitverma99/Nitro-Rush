// ============================================================================
// mp_config.js — Express + Socket.IO Multiplayer Backend Configuration
// Fill SERVER_URL after running locally or deploying /server on Render.
// SECURITY: Never put private secrets or service keys in frontend code!
// Leave empty ('') to play single-player completely offline with zero errors.
// ============================================================================

export const MP_CONFIG = {
  // Local test:  'http://127.0.0.1:8787'
  // Same Wi-Fi:  'http://192.168.1.15:8787'
  // Production:  'https://your-service-name.onrender.com'
  SERVER_URL: '',
};

export function isServerConfigured() {
  return Boolean(MP_CONFIG.SERVER_URL && /^https?:\/\//i.test(MP_CONFIG.SERVER_URL));
}
