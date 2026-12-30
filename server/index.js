// ============================================================================
// server/index.js — Express + Socket.IO 2-Player Private Drag Racing Backend
// Production-ready for Render deployment (process.env.PORT, 0.0.0.0, /health).
//
// Security & Reliability:
// - Strict payload validation & sanitization on every incoming event
// - Per-socket sliding-window rate limiter
// - Cryptographically random temporary room codes (e.g. NITRO4821)
// - Automatic room expiration & abandoned-room cleanup sweep
// - 15s reconnect grace window on unexpected network drops
// - Host-only START DRAG RACE gated on 2 connected & ready players
// - Server-controlled synchronized countdown (startAt + serverNow)
// - Authoritative server elapsed timer & anti-cheat finish validation
// - Identical final race_results broadcast to both players + signed rewardId
// - Never trusts client-submitted finish times or coin amounts
// ============================================================================

import 'dotenv/config';
import http from 'node:http';
import crypto from 'node:crypto';
import express from 'express';
import cors from 'cors';
import { Server } from 'socket.io';

const PORT = Number(process.env.PORT) || 8787;
const NODE_ENV = process.env.NODE_ENV || 'development';
const ROOM_TTL_MS = Math.max(15000, Number(process.env.ROOM_TTL_MS) || 10 * 60 * 1000);
const RECONNECT_GRACE_MS = Math.max(2000, Number(process.env.RECONNECT_GRACE_MS) || 15 * 1000);
const MAX_ROOM_PLAYERS = 2;
const COUNTDOWN_MS = 2600;
const RACE_TIMEOUT_MS = 90 * 1000;
const REWARD_SECRET = process.env.MP_REWARD_SECRET || crypto.randomBytes(24).toString('hex');

const ROOM_WORDS = ['NITRO', 'TURBO', 'APEX', 'BOOST', 'SPEED', 'VORTEX', 'DRAG', 'SPARK', 'SHIFT', 'HYPER'];

// Parse strict CORS allowlist from env (normalize trailing slashes; no wildcard in production!)
const rawOrigins = String(process.env.CORS_ORIGINS || '')
  .split(',')
  .map((s) => s.trim().replace(/\/+$/, ''))
  .filter(Boolean);

if (NODE_ENV === 'production' && rawOrigins.includes('*')) {
  console.warn('[CORS] WARNING: Wildcard "*" is ignored in production. Set explicit frontend origins in CORS_ORIGINS.');
}
if (NODE_ENV === 'production' && rawOrigins.filter((o) => o !== '*').length === 0) {
  console.warn('[CORS] WARNING: CORS_ORIGINS is empty in production — browser origins will be blocked until configured.');
}

const configuredOrigins = rawOrigins.filter((o) => NODE_ENV !== 'production' || o !== '*');

function isOriginAllowed(origin) {
  if (!origin) return true; // Allows server-to-server / Node tests / requests without Origin header
  const normalized = String(origin).trim().replace(/\/+$/, '');
  if (NODE_ENV !== 'production' && configuredOrigins.includes('*')) return true;
  if (configuredOrigins.includes(normalized)) return true;
  // In development, allow localhost / 127.0.0.1 / local LAN Wi-Fi origins for easy phone testing
  if (NODE_ENV !== 'production') {
    if (/^https?:\/\/(localhost|127\.0\.0\.1|192\.168\.\d+\.\d+|10\.\d+\.\d+\.\d+)(:\d+)?$/i.test(normalized)) {
      return true;
    }
  }
  console.warn(`[CORS] Blocked origin: ${normalized} (NODE_ENV=${NODE_ENV})`);
  return false;
}

const app = express();
app.disable('x-powered-by');
app.use(cors({
  origin(origin, cb) {
    if (isOriginAllowed(origin)) return cb(null, true);
    return cb(new Error('Origin not allowed by CORS'));
  },
  methods: ['GET', 'POST'],
}));

app.get('/health', (_req, res) => {
  res.status(200).json({
    ok: true,
    service: 'sunset-highway-3d-mp',
    env: NODE_ENV,
    rooms: rooms.size,
    players: playersBySocket.size,
    roomTtlMs: ROOM_TTL_MS,
    uptimeSec: Math.floor(process.uptime()),
  });
});

app.get('/', (_req, res) => {
  res.status(200).type('text/plain').send('Nitro Rush 3D — Express + Socket.IO Drag Racing Backend');
});

app.use((err, _req, res, next) => {
  if (err && err.message === 'Origin not allowed by CORS') {
    return res.status(403).json({ ok: false, error: 'Origin not allowed by CORS' });
  }
  return next(err);
});

const httpServer = http.createServer(app);
const io = new Server(httpServer, {
  path: '/socket.io/',
  cors: {
    origin(origin, cb) {
      if (isOriginAllowed(origin)) return cb(null, true);
      return cb(new Error('Origin not allowed by CORS'));
    },
    methods: ['GET', 'POST'],
  },
  transports: ['polling', 'websocket'],
  pingInterval: 15000,
  pingTimeout: 20000,
  maxHttpBufferSize: 16 * 1024, // 16 KB max payload safety limit
});

io.engine.on('connection_error', (err) => {
  console.warn('[Socket.IO] connection_error:', {
    code: err.code,
    message: err.message,
    origin: err.req?.headers?.origin || '(none)',
    url: err.req?.url,
  });
});

// In-memory state (never relies on client localStorage!)
const playersBySocket = new Map(); // socket.id -> session
const rooms = new Map();           // roomCode -> room
const expiredCodes = new Set();    // Recently expired codes so late joins see ROOM EXPIRED

function cleanText(val, maxLen = 16, fallback = 'Racer') {
  const s = String(val ?? '')
    .replace(/[^A-Za-z0-9 _-]/g, '')
    .trim()
    .slice(0, maxLen);
  return s || fallback;
}

function cleanId(val, maxLen = 48) {
  return String(val ?? '').replace(/[^A-Za-z0-9_-]/g, '').slice(0, maxLen);
}

function generateRoomCode() {
  for (let i = 0; i < 60; i++) {
    const word = ROOM_WORDS[crypto.randomInt(ROOM_WORDS.length)];
    const num = String(crypto.randomInt(1000, 10000));
    const code = `${word}${num}`;
    if (!rooms.has(code) && !expiredCodes.has(code)) return code;
  }
  return `RACE${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
}

function signReward(raceId, playerId, coins) {
  return crypto
    .createHmac('sha256', REWARD_SECRET)
    .update(`${raceId}:${playerId}:${coins}`)
    .digest('hex')
    .slice(0, 24);
}

function findActiveSocketByPlayerId(playerId) {
  for (const [sockId, sess] of playersBySocket.entries()) {
    if (sess.playerId === playerId) {
      const sock = io.sockets.sockets.get(sockId);
      if (sock && sock.connected) return sock;
    }
  }
  return null;
}

function computeRoomStatusLabel(room) {
  if (room.status === 'countdown') return 'Starting Race';
  if (room.status === 'racing') return 'Racing';
  if (room.players.length < 2) return 'Waiting for Player';
  if (room.players.every((p) => p.ready && p.connected)) return 'Player Ready';
  return 'Player Connected';
}

function publicRoom(room) {
  return {
    code: room.code,
    hostId: room.hostId,
    mode: 'drag',
    mapId: room.mapId,
    distanceMode: room.distanceMode,
    status: room.status,
    statusLabel: computeRoomStatusLabel(room),
    expiresAt: room.expiresAt,
    serverNow: Date.now(),
    env: room.env,
    players: room.players.map((p) => ({
      playerId: p.playerId,
      username: p.username,
      avatar: p.avatar,
      carId: p.carId,
      laneX: p.laneX,
      ready: p.ready,
      connected: p.connected,
      statusLabel:
        room.status === 'countdown' ? 'Starting Race' :
        room.status === 'racing' ? 'Racing' :
        !p.connected ? 'Reconnecting...' :
        p.ready ? 'Player Ready' : 'Player Connected',
    })),
  };
}

function destroyRoom(room, reason = 'ROOM EXPIRED') {
  if (room.countdownTimer) clearTimeout(room.countdownTimer);
  if (room.timeoutTimer) clearTimeout(room.timeoutTimer);
  for (const p of room.players) {
    if (p.graceTimer) clearTimeout(p.graceTimer);
    const sock = findActiveSocketByPlayerId(p.playerId);
    if (sock) {
      const sess = playersBySocket.get(sock.id);
      if (sess && sess.roomCode === room.code) sess.roomCode = null;
      sock.leave(room.code);
    }
  }
  rooms.delete(room.code);
  if (reason === 'ROOM EXPIRED') {
    expiredCodes.add(room.code);
    if (expiredCodes.size > 500) {
      expiredCodes.delete(expiredCodes.values().next().value);
    }
  }
}

function removePlayerFromRoom(playerId, roomCode, explicitExit = true) {
  const room = rooms.get(roomCode);
  if (!room) return;
  const target = room.players.find((p) => p.playerId === playerId);
  if (!target) return;
  if (target.graceTimer) { clearTimeout(target.graceTimer); target.graceTimer = null; }

  const sock = findActiveSocketByPlayerId(playerId);
  if (sock) {
    const sess = playersBySocket.get(sock.id);
    if (sess && sess.roomCode === roomCode) sess.roomCode = null;
    sock.leave(roomCode);
  }

  // Host leaving explicitly (or failing to reconnect) closes room safely with notice
  if (room.hostId === playerId) {
    io.to(room.code).emit('room_closed', { reason: explicitExit ? 'Host left the room.' : 'Host disconnected.' });
    destroyRoom(room, 'HOST LEFT');
    return;
  }

  room.players = room.players.filter((p) => p.playerId !== playerId);
  if (room.players.length === 0) {
    destroyRoom(room, 'EMPTY');
    return;
  }

  if (room.status === 'racing' || room.status === 'countdown') {
    if (room.countdownTimer) { clearTimeout(room.countdownTimer); room.countdownTimer = null; }
    if (room.timeoutTimer) { clearTimeout(room.timeoutTimer); room.timeoutTimer = null; }
    room.status = 'lobby';
    room.players.forEach((p) => { p.ready = false; p.progress = 0; p.finishedTimeSec = null; });
    io.to(room.code).emit('opponent_left', { playerId, reason: 'Opponent left the race.' });
  }
  io.to(room.code).emit('room_update', { room: publicRoom(room) });
}

function finalizeRace(room) {
  if (room.status !== 'racing') return;
  const finished = room.players.filter((p) => p.finishedTimeSec !== null);
  const elapsed = (Date.now() - room.raceStartedAt) / 1000;
  if (finished.length < room.players.length && elapsed < 90) return;

  if (room.timeoutTimer) { clearTimeout(room.timeoutTimer); room.timeoutTimer = null; }
  room.status = 'lobby';
  room.expiresAt = Date.now() + ROOM_TTL_MS; // Fresh timer for Play Again

  const ranked = [...room.players].sort((a, b) => {
    if (a.finishedTimeSec !== null && b.finishedTimeSec !== null) return a.finishedTimeSec - b.finishedTimeSec;
    if (a.finishedTimeSec !== null) return -1;
    if (b.finishedTimeSec !== null) return 1;
    return b.progress - a.progress;
  });

  const raceId = `drag_${room.code}_${Date.now().toString(36)}`;
  const winner = ranked[0];
  const runnerUp = ranked[1] || null;
  const standings = ranked.map((r, idx) => ({
    rank: idx + 1,
    playerId: r.playerId,
    username: r.username,
    avatar: r.avatar,
    carId: r.carId,
    finishTimeSec: r.finishedTimeSec,
    finishSpeedKmh: r.finishSpeedKmh,
    reactionSec: r.reactionSec,
    won: r.playerId === winner.playerId,
  }));

  // Emit IDENTICAL standings + personalized verified HMAC-signed reward token to each player
  for (const p of ranked) {
    const sock = findActiveSocketByPlayerId(p.playerId);
    if (!sock) continue;
    const won = p.playerId === winner.playerId;
    const coinsAwarded = won ? 1100 : 400;
    const rewardId = `${raceId}_${p.playerId}`;
    sock.emit('race_results', {
      raceId,
      winnerId: winner.playerId,
      winnerName: winner.username,
      runnerUpName: runnerUp ? runnerUp.username : '—',
      won,
      distanceMode: room.distanceMode,
      standings,
      rewardId,
      coinsAwarded,
      rewardSig: signReward(raceId, p.playerId, coinsAwarded),
    });
  }

  // Reset ready states for clean Play Again in the same room
  room.players.forEach((p) => {
    p.ready = false;
    p.finishedTimeSec = null;
    p.finishSpeedKmh = 0;
    p.reactionSec = null;
    p.progress = 0;
  });
  io.to(room.code).emit('room_update', { room: publicRoom(room) });
}

// Sweep expired lobby rooms every 10s
const sweepTimer = setInterval(() => {
  const now = Date.now();
  for (const room of rooms.values()) {
    if (room.status === 'lobby' && now >= room.expiresAt) {
      io.to(room.code).emit('room_closed', { reason: 'ROOM EXPIRED' });
      destroyRoom(room, 'ROOM EXPIRED');
    }
  }
}, 10000);
sweepTimer.unref();

io.on('connection', (socket) => {
  const connOrigin = socket.handshake.headers.origin || '(none)';
  console.log(`[Socket.IO] connected id=${socket.id} transport=${socket.conn.transport.name} origin=${connOrigin}`);
  const session = {
    playerId: null,
    username: 'Racer',
    avatar: '🏎️',
    carId: 'suzuki_swift',
    roomCode: null,
    rateWindow: Date.now(),
    rateCount: 0,
  };
  playersBySocket.set(socket.id, session);

  function allowEvent() {
    const now = Date.now();
    if (now - session.rateWindow > 1000) {
      session.rateWindow = now;
      session.rateCount = 0;
    }
    session.rateCount += 1;
    return session.rateCount <= 60;
  }

  function sendErr(code, message) {
    socket.emit('room_error', { code, message });
  }

  // 1. Register player identity
  socket.on('register_player', (payload = {}) => {
    if (!allowEvent()) return;
    const pid = cleanId(payload.playerId);
    if (!pid || pid.length < 3) return sendErr('INVALID_ID', 'Invalid Player ID.');
    session.playerId = pid;
    session.username = cleanText(payload.username, 16, 'Racer');
    session.avatar = String(payload.avatar || '🏎️').slice(0, 4);
    session.carId = cleanId(payload.carId, 40) || 'suzuki_swift';
    socket.emit('registered', { playerId: session.playerId, serverNow: Date.now() });
  });

  // 2. Host creates unique private 2-player drag room
  socket.on('create_room', (payload = {}) => {
    if (!allowEvent()) return;
    if (!session.playerId) return sendErr('NOT_REGISTERED', 'Register player first.');
    if (session.roomCode) removePlayerFromRoom(session.playerId, session.roomCode, true);

    const code = generateRoomCode();
    const now = Date.now();
    const room = {
      code,
      hostId: session.playerId,
      mode: 'drag',
      mapId: cleanId(payload.mapId, 32) || 'india',
      distanceMode: payload.distanceMode === 'half' ? 'half' : 'quarter',
      status: 'lobby',
      createdAt: now,
      expiresAt: now + ROOM_TTL_MS,
      raceStartedAt: 0,
      env: {
        epochMs: now,
        startHour: Number.isFinite(Number(payload.startHour)) ? ((Number(payload.startHour) % 24) + 24) % 24 : 6.0,
        weatherSeed: crypto.randomInt(1, 2147483647),
        dynamicDayNight: payload.dynamicDayNight !== false,
        dynamicWeather: payload.dynamicWeather !== false,
      },
      countdownTimer: null,
      timeoutTimer: null,
      players: [{
        playerId: session.playerId,
        username: session.username,
        avatar: session.avatar,
        carId: cleanId(payload.carId, 40) || session.carId,
        laneX: -3.2, // Host starts in Left Lane
        ready: false,
        connected: true,
        graceTimer: null,
        progress: 0,
        finishedTimeSec: null,
        finishSpeedKmh: 0,
        reactionSec: null,
      }],
    };
    rooms.set(code, room);
    session.roomCode = code;
    socket.join(code);
    socket.emit('room_joined', { room: publicRoom(room) });
  });

  // 3. Player 2 joins (or reconnects) using room code
  socket.on('join_room', (payload = {}) => {
    if (!allowEvent()) return;
    if (!session.playerId) return sendErr('NOT_REGISTERED', 'Register player first.');

    const code = String(payload.code || '').toUpperCase().replace(/[^A-Z0-9]/g, '').trim();
    if (!code || code.length < 6) return sendErr('INVALID_CODE', 'INVALID ROOM CODE');
    if (expiredCodes.has(code)) return sendErr('ROOM_EXPIRED', 'ROOM EXPIRED');

    const room = rooms.get(code);
    if (!room) return sendErr('INVALID_CODE', 'INVALID ROOM CODE');
    if (Date.now() >= room.expiresAt && room.status === 'lobby') {
      io.to(room.code).emit('room_closed', { reason: 'ROOM EXPIRED' });
      destroyRoom(room, 'ROOM EXPIRED');
      return sendErr('ROOM_EXPIRED', 'ROOM EXPIRED');
    }

    const existing = room.players.find((p) => p.playerId === session.playerId);
    if (existing) {
      if (existing.connected) {
        return sendErr(
          existing.playerId === room.hostId ? 'OWN_ROOM' : 'DUPLICATE',
          existing.playerId === room.hostId ? 'CANNOT JOIN YOUR OWN ROOM' : 'ALREADY CONNECTED'
        );
      }
      // Valid reconnect within grace window!
      if (existing.graceTimer) { clearTimeout(existing.graceTimer); existing.graceTimer = null; }
      existing.connected = true;
      session.roomCode = code;
      socket.join(code);
      socket.emit('room_joined', { room: publicRoom(room) });
      socket.to(code).emit('room_update', { room: publicRoom(room) });
      return;
    }

    if (room.players.length >= MAX_ROOM_PLAYERS) return sendErr('ROOM_FULL', 'ROOM FULL');
    if (room.status !== 'lobby') return sendErr('IN_PROGRESS', 'RACE ALREADY STARTED');

    if (session.roomCode) removePlayerFromRoom(session.playerId, session.roomCode, true);

    room.players.push({
      playerId: session.playerId,
      username: session.username,
      avatar: session.avatar,
      carId: cleanId(payload.carId, 40) || session.carId,
      laneX: 3.2, // Guest starts in Right Lane
      ready: false,
      connected: true,
      graceTimer: null,
      progress: 0,
      finishedTimeSec: null,
      finishSpeedKmh: 0,
      reactionSec: null,
    });
    session.roomCode = code;
    socket.join(code);
    socket.emit('room_joined', { room: publicRoom(room) });
    socket.to(code).emit('room_update', { room: publicRoom(room) });
  });

  // 4. Host adjusts drag distance (1/4 or 1/2 mile)
  socket.on('set_distance', (payload = {}) => {
    if (!allowEvent()) return;
    const room = rooms.get(session.roomCode);
    if (!room || room.hostId !== session.playerId || room.status !== 'lobby') return;
    if (payload.distanceMode === 'quarter' || payload.distanceMode === 'half') {
      room.distanceMode = payload.distanceMode;
      io.to(room.code).emit('room_update', { room: publicRoom(room) });
    }
  });

  // 5. Player toggles Ready / Unready
  socket.on('set_ready', (payload = {}) => {
    if (!allowEvent()) return;
    const room = rooms.get(session.roomCode);
    if (!room || room.status !== 'lobby') return;
    const p = room.players.find((x) => x.playerId === session.playerId);
    if (!p) return;
    p.ready = Boolean(payload.ready);
    if (payload.carId) p.carId = cleanId(payload.carId, 40) || p.carId;
    io.to(room.code).emit('room_update', { room: publicRoom(room) });
  });

  // 6. Host-only Start Drag Race (requires 2 connected & ready players!)
  socket.on('start_race', () => {
    if (!allowEvent()) return;
    const room = rooms.get(session.roomCode);
    if (!room || room.status !== 'lobby') return;
    if (room.hostId !== session.playerId) return sendErr('NOT_HOST', 'Only the host can start.');
    if (room.players.length < 2) return sendErr('NEED_P2', 'Waiting for Player 2.');
    if (!room.players.every((p) => p.ready && p.connected)) {
      return sendErr('NOT_READY', 'Both players must be connected and ready.');
    }

    room.status = 'countdown';
    room.players.forEach((p) => { p.finishedTimeSec = null; p.progress = 0; p.finishSpeedKmh = 0; });
    const startAt = Date.now() + COUNTDOWN_MS;
    io.to(room.code).emit('race_countdown', { startAt, serverNow: Date.now(), env: room.env, room: publicRoom(room) });

    room.countdownTimer = setTimeout(() => {
      if (!rooms.has(room.code)) return;
      room.status = 'racing';
      room.raceStartedAt = Date.now();
      io.to(room.code).emit('race_go', { serverTime: room.raceStartedAt, env: room.env, room: publicRoom(room) });
      room.timeoutTimer = setTimeout(() => finalizeRace(room), RACE_TIMEOUT_MS);
    }, COUNTDOWN_MS);
  });

  // 7. High-frequency live opponent telemetry sync
  socket.on('telemetry', (payload = {}) => {
    if (!allowEvent()) return;
    const room = rooms.get(session.roomCode);
    if (!room || room.status !== 'racing') return;
    const p = room.players.find((x) => x.playerId === session.playerId);
    if (!p) return;

    const z = Number.isFinite(Number(payload.z)) ? Math.max(-1000, Math.min(20, Number(payload.z))) : 0;
    const speed = Number.isFinite(Number(payload.speed)) ? Math.max(0, Math.min(180, Number(payload.speed))) : 0;
    const progress = Number.isFinite(Number(payload.progress)) ? Math.max(0, Math.min(1, Number(payload.progress))) : 0;
    p.progress = progress;

    socket.to(room.code).emit('opponent_state', {
      playerId: session.playerId,
      laneX: p.laneX,
      z,
      speed,
      progress,
      ts: Date.now(),
    });
  });

  // 8. Server-validated finish (ignores client clock, enforces anti-cheat floor!)
  socket.on('finish', (payload = {}) => {
    if (!allowEvent()) return;
    const room = rooms.get(session.roomCode);
    if (!room || room.status !== 'racing') return;
    const p = room.players.find((x) => x.playerId === session.playerId);
    if (!p || p.finishedTimeSec !== null) return;

    const serverElapsed = (Date.now() - room.raceStartedAt) / 1000;
    const minLegalSec = room.distanceMode === 'half' ? 5.2 : 3.2;
    if (serverElapsed < minLegalSec) {
      return sendErr('ANTICHEAT', 'Finish rejected by server timer.');
    }
    p.finishedTimeSec = Number(serverElapsed.toFixed(3));
    p.finishSpeedKmh = Math.max(0, Math.min(580, Number(payload.finishSpeedKmh) || 0));
    p.reactionSec = Number.isFinite(Number(payload.reactionSec)) ? Math.max(0.1, Math.min(10, Number(payload.reactionSec))) : null;
    p.progress = 1;

    socket.to(room.code).emit('opponent_finished', {
      playerId: session.playerId,
      finishTimeSec: p.finishedTimeSec,
    });
    finalizeRace(room);
  });

  // 9. Explicit Exit Room
  socket.on('leave_room', () => {
    if (session.roomCode && session.playerId) {
      removePlayerFromRoom(session.playerId, session.roomCode, true);
    }
    socket.emit('room_left');
  });

  // 10. Unexpected Disconnect -> 15s grace window for mobile reconnect
  socket.on('disconnect', (reason) => {
    console.log(`[Socket.IO] disconnected id=${socket.id} reason=${reason}`);
    const code = session.roomCode;
    const pid = session.playerId;
    playersBySocket.delete(socket.id);
    if (!code || !pid) return;
    const room = rooms.get(code);
    if (!room) return;
    const p = room.players.find((x) => x.playerId === pid);
    if (!p) return;

    p.connected = false;
    io.to(code).emit('room_update', { room: publicRoom(room) });

    p.graceTimer = setTimeout(() => {
      if (!p.connected) {
        removePlayerFromRoom(pid, code, false);
      }
    }, RECONNECT_GRACE_MS);
  });
});

httpServer.listen(PORT, '0.0.0.0', () => {
  console.log(`Nitro Rush 3D Express+Socket.IO server listening on http://0.0.0.0:${PORT} (${NODE_ENV}, Room TTL: ${Math.round(ROOM_TTL_MS / 60000)}m, CORS origins: ${configuredOrigins.length})`);
});
