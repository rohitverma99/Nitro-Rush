// ============================================================================
// multiplayer.js — Real Socket.IO Client for 2-Player Private Drag Rooms
// Dynamically loads Socket.IO client from `<SERVER_URL>/socket.io/socket.io.js`
// so versions always match and offline single-player stays 100% error-free.
// ZERO fake bots, ZERO localStorage multiplayer simulation.
// ============================================================================

import { MP_CONFIG, isServerConfigured } from './mp_config.js';

function isDevMode() {
  if (typeof window === 'undefined' || !window.location) return false;
  const host = window.location.hostname || '';
  return (
    window.location.protocol === 'file:' ||
    host === 'localhost' ||
    host === '127.0.0.1' ||
    /^192\.168\.\d+\.\d+$/.test(host) ||
    /^10\.\d+\.\d+\.\d+$/.test(host)
  );
}

function loadSocketIoScript(baseUrl) {
  return new Promise((resolve, reject) => {
    if (typeof window !== 'undefined' && typeof window.io === 'function') {
      return resolve(window.io);
    }
    const clean = baseUrl.replace(/\/$/, '');
    const existing = document.querySelector('script[data-socketio-client]');
    if (existing) {
      if (existing.dataset.failed === '1') {
        existing.remove();
      } else {
        existing.addEventListener('load', () => resolve(window.io));
        existing.addEventListener('error', () => {
          existing.dataset.failed = '1';
          reject(new Error('Cannot load Socket.IO client.'));
        });
        return;
      }
    }
    const script = document.createElement('script');
    script.src = `${clean}/socket.io/socket.io.js`;
    script.async = true;
    script.dataset.socketioClient = '1';
    script.addEventListener('load', () => {
      if (typeof window.io === 'function') resolve(window.io);
      else reject(new Error('Socket.IO client unavailable.'));
    });
    script.addEventListener('error', () => {
      script.dataset.failed = '1';
      reject(new Error(`Cannot reach multiplayer backend script at ${clean}/socket.io/socket.io.js`));
    });
    document.head.appendChild(script);
  });
}

export function createMultiplayerClient({ save, onEvent }) {
  let socket = null;
  let status = isServerConfigured() ? 'disconnected' : 'unconfigured';
  let registered = false;
  let lastError = '';
  let currentRoom = null;
  let opponentTarget = { laneX: 3.2, z: 0, speed: 0, progress: 0 };
  let opponentSmoothed = { laneX: 3.2, z: 0, speed: 0, progress: 0 };
  let connecting = false;
  let serverClockOffsetMs = 0;

  function emit(type, payload = {}) {
    if (onEvent) onEvent(type, payload);
  }

  function formatConnectError(err) {
    const raw = err?.message || 'Connection failed';
    const httpStatus = err?.context?.status;
    if (isDevMode()) {
      const origin = typeof window !== 'undefined' ? window.location.origin : '';
      const statusPart = httpStatus ? ` (HTTP ${httpStatus})` : '';
      return `${raw}${statusPart} — verify Render CORS_ORIGINS includes ${origin || 'your frontend origin'}`;
    }
    return 'Unable to connect to multiplayer server. Please try again.';
  }

  function registerMe() {
    if (!socket || !socket.connected) return;
    registered = false;
    socket.emit('register_player', {
      playerId: save.data.playerId,
      username: save.data.username,
      avatar: save.data.avatar,
      carId: save.data.selectedCarId,
    });
  }

  async function connect() {
    if (!isServerConfigured()) {
      status = 'unconfigured';
      lastError = 'Backend SERVER_URL is not configured.';
      emit('status', { status, message: lastError });
      return false;
    }
    if (socket && socket.connected) {
      if (!registered) registerMe();
      return true;
    }
    if (connecting) return true;

    // Reuse existing disconnected socket instead of recreating it unnecessarily
    if (socket) {
      status = 'connecting';
      emit('status', { status });
      console.info('[MP] Reconnecting existing socket...');
      socket.connect();
      return true;
    }

    connecting = true;
    status = 'connecting';
    emit('status', { status });

    const url = MP_CONFIG.SERVER_URL.replace(/\/$/, '');
    console.info('[MP] Initializing Socket.IO client:', url);

    let ioFn;
    try {
      ioFn = await loadSocketIoScript(url);
    } catch (err) {
      connecting = false;
      status = 'error';
      lastError = isDevMode()
        ? (err?.message || 'Cannot load Socket.IO client.')
        : 'Unable to reach multiplayer server.';
      console.error('[MP] Failed to load Socket.IO client script:', err);
      emit('status', { status, message: lastError });
      emit('error', { code: 'CONNECT_FAIL', message: lastError });
      return false;
    }

    connecting = false;
    socket = ioFn(url, {
      path: '/socket.io/',
      transports: ['polling', 'websocket'],
      reconnection: true,
      reconnectionAttempts: 10,
      reconnectionDelay: 1500,
      timeout: 35000, // Allows Render free-tier cold start wake-up cleanly
    });

    socket.on('connect', () => {
      status = 'online';
      lastError = '';
      const transport = socket.io?.engine?.transport?.name || 'unknown';
      console.info(`[MP] connected id=${socket.id} transport=${transport} url=${url}`);
      emit('status', { status });
      registerMe();
    });

    socket.on('registered', (data) => {
      registered = true;
      if (data && data.serverNow) {
        serverClockOffsetMs = data.serverNow - Date.now();
      }
      console.info('[MP] player registered:', data?.playerId);
      emit('status', { status, registered: true });
      if (currentRoom) {
        // Auto-rejoin room smoothly after mobile network drop
        socket.emit('join_room', { code: currentRoom.code, carId: save.data.selectedCarId });
      }
    });

    socket.on('room_joined', ({ room }) => {
      currentRoom = room;
      if (room?.serverNow) serverClockOffsetMs = room.serverNow - Date.now();
      console.info('[MP] room_joined:', room?.code);
      emit('room', { room });
    });

    socket.on('room_update', ({ room }) => {
      currentRoom = room;
      if (room?.serverNow) serverClockOffsetMs = room.serverNow - Date.now();
      emit('room', { room });
    });

    socket.on('room_left', () => {
      currentRoom = null;
      emit('room', { room: null });
    });

    socket.on('room_closed', ({ reason }) => {
      currentRoom = null;
      emit('room_closed', { reason: reason || 'Room closed.' });
    });

    socket.on('race_countdown', (msg) => {
      currentRoom = msg.room;
      if (msg.serverNow) serverClockOffsetMs = msg.serverNow - Date.now();
      emit('countdown', { ...msg, serverClockOffsetMs });
    });

    socket.on('race_go', (msg) => emit('go', msg));

    socket.on('opponent_state', (msg) => {
      opponentTarget = {
        laneX: Number.isFinite(msg.laneX) ? msg.laneX : 3.2,
        z: msg.z,
        speed: msg.speed,
        progress: msg.progress,
      };
    });

    socket.on('opponent_finished', (msg) => emit('opponent_finished', msg));
    socket.on('opponent_left', (msg) => emit('opponent_left', msg));
    socket.on('race_results', (msg) => emit('race_results', msg));
    socket.on('room_error', (msg) => {
      console.warn('[MP] room_error:', msg);
      emit('error', msg);
    });

    socket.on('disconnect', (reason) => {
      registered = false;
      status = 'disconnected';
      console.warn('[MP] disconnect reason:', reason);
      emit('status', { status, reason });
    });

    socket.on('connect_error', (err) => {
      registered = false;
      status = 'error';
      lastError = formatConnectError(err);
      console.error('[MP] connect_error:', {
        message: err?.message,
        description: err?.description,
        httpStatus: err?.context?.status,
        origin: typeof window !== 'undefined' ? window.location.origin : '(none)',
        url,
      });
      emit('status', { status, message: lastError });
    });

    socket.io.on('reconnect_attempt', (attempt) => {
      status = 'connecting';
      console.info(`[MP] reconnect_attempt #${attempt}`);
      emit('status', { status });
    });

    socket.io.on('reconnect', (attempt) => {
      console.info(`[MP] reconnected after ${attempt} attempt(s)`);
      lastError = '';
      emit('status', { status: 'online' });
    });

    socket.io.on('reconnect_error', (err) => {
      console.warn('[MP] reconnect_error:', err?.message);
    });

    socket.io.on('reconnect_failed', () => {
      status = 'error';
      lastError = isDevMode()
        ? 'Reconnection failed after 10 attempts. Check Render logs & CORS_ORIGINS.'
        : 'Connection lost. Please check your internet and try again.';
      console.error('[MP] reconnect_failed');
      emit('status', { status, message: lastError });
    });

    return true;
  }

  return {
    get status() { return status; },
    get room() { return currentRoom; },
    get isBackendConfigured() { return isServerConfigured(); },
    get isConnected() { return Boolean(socket && socket.connected); },
    get isRegistered() { return Boolean(socket && socket.connected && registered); },
    get lastError() { return lastError; },
    get isDevMode() { return isDevMode(); },
    get serverClockOffsetMs() { return serverClockOffsetMs; },
    getEnvironmentAnchor() {
      const env = currentRoom?.env;
      if (!env || !Number.isFinite(env.epochMs)) return null;
      return {
        ...env,
        elapsedRealSec: Math.max(0, ((Date.now() + serverClockOffsetMs) - env.epochMs) / 1000),
      };
    },
    connect,

    createRoom(distanceMode = 'quarter') {
      if (!isServerConfigured()) {
        return emit('error', { code: 'NO_BACKEND', message: 'Backend not configured yet. Set SERVER_URL in js/mp_config.js (see server/README.md).' });
      }
      if (!socket || !socket.connected || !registered) {
        const msg = lastError || (status === 'connecting' ? 'Connecting to server... wait for ONLINE.' : 'Not connected to server. Connecting now...');
        if (!socket || !socket.connected) connect();
        return emit('error', { code: 'NOT_CONNECTED', message: msg });
      }
      console.info('[MP] emitting create_room:', { mapId: save.data.selectedMapId, distanceMode });
      socket.emit('create_room', {
        mapId: save.data.selectedMapId,
        distanceMode,
        carId: save.data.selectedCarId,
        startHour: 6.0,
        dynamicDayNight: Boolean(save.data.settings.dynamicDayNight),
        dynamicWeather: Boolean(save.data.settings.dynamicWeather),
      });
    },

    joinRoom(rawCode) {
      const code = String(rawCode || '').toUpperCase().replace(/[^A-Z0-9]/g, '').trim();
      if (!code || code.length < 6) {
        return emit('error', { code: 'INVALID_CODE', message: 'INVALID ROOM CODE' });
      }
      if (!isServerConfigured()) {
        return emit('error', { code: 'NO_BACKEND', message: 'Backend not configured yet. Set SERVER_URL in js/mp_config.js (see server/README.md).' });
      }
      if (!socket || !socket.connected || !registered) {
        const msg = lastError || (status === 'connecting' ? 'Connecting to server... wait for ONLINE.' : 'Not connected to server. Connecting now...');
        if (!socket || !socket.connected) connect();
        return emit('error', { code: 'NOT_CONNECTED', message: msg });
      }
      console.info('[MP] emitting join_room:', { code });
      socket.emit('join_room', { code, carId: save.data.selectedCarId });
    },

    setDistance(distanceMode) {
      socket?.emit('set_distance', { distanceMode });
    },

    setReady(ready) {
      socket?.emit('set_ready', { ready: Boolean(ready), carId: save.data.selectedCarId });
    },

    startDragRace() {
      socket?.emit('start_race');
    },

    leaveRoom() {
      socket?.emit('leave_room');
      currentRoom = null;
      emit('room', { room: null });
    },

    sendTelemetry(payload) {
      if (socket && socket.connected) socket.emit('telemetry', payload);
    },

    sendFinish(payload) {
      if (socket && socket.connected) socket.emit('finish', payload);
    },

    getInterpolatedOpponent(dt) {
      const k = Math.min(1, dt * 14);
      opponentSmoothed.laneX = opponentTarget.laneX;
      opponentSmoothed.z += (opponentTarget.z - opponentSmoothed.z) * k;
      opponentSmoothed.speed = opponentTarget.speed;
      opponentSmoothed.progress = opponentTarget.progress;
      return opponentSmoothed;
    },

    resetOpponent(defaultLaneX = 3.2) {
      opponentTarget = { laneX: defaultLaneX, z: 0, speed: 0, progress: 0 };
      opponentSmoothed = { laneX: defaultLaneX, z: 0, speed: 0, progress: 0 };
    },

    dispose() {
      if (socket) {
        socket.disconnect();
        socket = null;
      }
    },
  };
}
