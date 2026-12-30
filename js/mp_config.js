// ============================================================================
// mp_config.js — Express + Socket.IO Multiplayer Backend Configuration
// Connected to the live deployed Render backend.
// SECURITY: Never put private secrets or service keys in frontend code!
// ============================================================================

export const MP_CONFIG = {
  SERVER_URL: 'https://highway-racer-server-mvoa.onrender.com',
};

export function isServerConfigured() {
  return Boolean(MP_CONFIG.SERVER_URL && /^https?:\/\//i.test(MP_CONFIG.SERVER_URL));
}
