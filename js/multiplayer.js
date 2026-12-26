// ============================================================================
// multiplayer.js — Real Socket.IO Client for 2-Player Private Drag Rooms
// Dynamically loads Socket.IO client from `<SERVER_URL>/socket.io/socket.io.js`
// so versions always match and offline single-player stays 100% error-free.
// ZERO fake bots, ZERO localStorage multiplayer simulation.
// ============================================================================

import { MP_CONFIG, isServerConfigured } from './mp_config.js';

function loadSocketIoScript(baseUrl) {
  return new Promise((resolve, reject) => {
    if (typeof window !== 'undefined' && typeof window.io === 'function') {
      return resolve(window.io);
    }
    const clean = baseUrl.replace(/\/$/, '');
    const existing = document.querySelector('script[data-socketio-client]');
    if (existing) {
      existing.addEventListener('load', () => resolve(window.io));
      existing.addEventListener('error', () => reject(new Error('Cannot load Socket.IO client.')));
      return;
    }
    const script = document.createElement('script');
    script.src = `${clean}/socket.io/socket.io.js`;
    script.async = true;
    script.dataset.socketioClient = '1';
    script.addEventListener('load', () => {
      if (typeof window.io === 'function') resolve(window.io);
      else reject(new Error('Socket.IO client unavailable.'));
    });
    script.addEventListener('error', () => reject(new Error('Cannot reach multiplayer backend server.')));
    document.head.appendChild(script);
  });
}

export function createMultiplayerClient({ save, onEvent }) {
  let socket = null;
  let status = isServerConfigured() ? 'disconnected' : 'unconfigured';
  let currentRoom = null;
  let opponentTarget = { laneX: 3.2, z: 0, speed: 0, progress: 0 };
  let opponentSmoothed = { laneX: 3.2, z: 0, speed: 0, progress: 0 };
  let pendingAction = null;
  let connecting = false;
  let serverClockOffsetMs = 0;

  function emit(type, payload = {}) {
    if (onEvent) onEvent(type, payload);
  }

  function registerMe() {
    if (!socket || !socket.connected) return;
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
      emit('status', { status });
      return false;
    }
    if (socket && socket.connected) return true;
    if (connecting) return true;

    connecting = true;
    status = 'connecting';
    emit('status', { status });

    let ioFn;
    try {
      ioFn = await loadSocketIoScript(MP_CONFIG.SERVER_URL);
    } catch (err) {
      connecting = false;
      status = 'error';
      emit('status', { status, message: err?.message });
      emit('error', { code: 'CONNECT_FAIL', message: err?.message || 'Backend unreachable.' });
      return false;
    }

    connecting = false;
    const url = MP_CONFIG.SERVER_URL.replace(/\/$/, '');
    socket = ioFn(url, {
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionAttempts: 8,
      reconnectionDelay: 1500,
      timeout: 15000,
    });

    socket.on('connect', () => {
      status = 'online';
      emit('status', { status });
      registerMe();
    });

    socket.on('registered', (data) => {
      if (data && data.serverNow) {
        serverClockOffsetMs = data.serverNow - Date.now();
      }
      if (pendingAction) {
        const fn = pendingAction;
        pendingAction = null;
        fn();
      } else if (currentRoom) {
        // Auto-rejoin room smoothly after mobile network drop
        socket.emit('join_room', { code: currentRoom.code, carId: save.data.selectedCarId });
      }
    });

    socket.on('room_joined', ({ room }) => {
      currentRoom = room;
      emit('room', { room });
    });

    socket.on('room_update', ({ room }) => {
      currentRoom = room;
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
    socket.on('room_error', (msg) => emit('error', msg));

    socket.on('disconnect', () => {
      status = 'disconnected';
      emit('status', { status });
    });

    socket.on('connect_error', () => {
      status = 'error';
      emit('status', { status, message: 'Cannot reach Socket.IO server.' });
    });

    return true;
  }

  return {
    get status() { return status; },
    get room() { return currentRoom; },
    get isBackendConfigured() { return isServerConfigured(); },
    connect,

    createRoom(distanceMode = 'quarter') {
      if (!isServerConfigured()) {
        return emit('error', { code: 'NO_BACKEND', message: 'Backend not configured yet. Set SERVER_URL in js/mp_config.js (see server/README.md).' });
      }
      const run = () => socket.emit('create_room', { mapId: save.data.selectedMapId, distanceMode, carId: save.data.selectedCarId });
      if (socket && socket.connected) run();
      else { pendingAction = run; connect(); }
    },

    joinRoom(rawCode) {
      const code = String(rawCode || '').toUpperCase().replace(/[^A-Z0-9]/g, '').trim();
      if (!code || code.length < 6) {
        return emit('error', { code: 'INVALID_CODE', message: 'INVALID ROOM CODE' });
      }
      if (!isServerConfigured()) {
        return emit('error', { code: 'NO_BACKEND', message: 'Backend not configured yet. Set SERVER_URL in js/mp_config.js (see server/README.md).' });
      }
      const run = () => socket.emit('join_room', { code, carId: save.data.selectedCarId });
      if (socket && socket.connected) run();
      else { pendingAction = run; connect(); }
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
