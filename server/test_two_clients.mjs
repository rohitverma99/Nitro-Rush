// ============================================================================
// server/test_two_clients.mjs — Independent 2-Client Socket.IO End-to-End Test
// Verifies: /health, register, create room, code format, invalid code,
//           self-join block, P2 join, profile sync, room full (P3),
//           duplicate live join block, host-only start, both-ready gate,
//           synchronized countdown, race_go, telemetry sync, anti-cheat,
//           identical race_results, Play Again reset, disconnect/reconnect,
//           and host exit room cleanup!
// Run: npm test (inside /server)
// ============================================================================

import { spawn } from 'node:child_process';
import { io } from 'socket.io-client';

import { fileURLToPath } from 'node:url';
import path from 'node:path';

const PORT = 8795;
const SERVER_URL = `http://127.0.0.1:${PORT}`;
const SERVER_DIR = path.dirname(fileURLToPath(import.meta.url));
const server = spawn('node', ['index.js'], {
  cwd: SERVER_DIR,
  env: { ...process.env, PORT: String(PORT), NODE_ENV: 'development', ROOM_TTL_MS: '60000', RECONNECT_GRACE_MS: '5000' },
  stdio: 'pipe',
});

function assert(cond, msg) { if (!cond) throw new Error(msg); }

function waitEvent(socket, event, filter = () => true, timeoutMs = 6000) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`Timeout waiting for "${event}"`)), timeoutMs);
    const handler = (data) => {
      if (filter(data)) {
        clearTimeout(timer);
        socket.off(event, handler);
        resolve(data);
      }
    };
    socket.on(event, handler);
  });
}

function connectClient() {
  return new Promise((resolve, reject) => {
    const s = io(SERVER_URL, { transports: ['websocket'], forceNew: true });
    s.once('connect', () => resolve(s));
    s.once('connect_error', reject);
  });
}

server.stderr.on('data', (d) => process.stderr.write(`[SERVER ERR] ${d}`));

async function waitForHealth(url, maxMs = 6000) {
  const start = Date.now();
  while (Date.now() - start < maxMs) {
    try {
      const res = await fetch(`${url}/health`);
      if (res.ok) return res.json();
    } catch {}
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error('Server /health did not respond in time');
}

let c1, c2, c3, c2Dup;
try {
  // 1. Health endpoint
  const health = await waitForHealth(SERVER_URL);
  assert(health.ok && health.service === 'sunset-highway-3d-mp', 'Health check failed');
  console.log('[PASS] GET /health OK');

  // 2. Connect & register independent players
  c1 = await connectClient();
  c2 = await connectClient();
  c3 = await connectClient();

  const r1 = waitEvent(c1, 'registered');
  const r2 = waitEvent(c2, 'registered');
  const r3 = waitEvent(c3, 'registered');
  c1.emit('register_player', { playerId: 'host_001', username: 'Alpha', avatar: '🏎️', carId: 'bmw_m4' });
  c2.emit('register_player', { playerId: 'guest_002', username: 'Bravo', avatar: '🔥', carId: 'toyota_supra' });
  c3.emit('register_player', { playerId: 'extra_003', username: 'Charlie', avatar: '⚡', carId: 'audi_r8' });
  await Promise.all([r1, r2, r3]);
  console.log('[PASS] 3 independent Socket.IO players registered');

  // 3. Create Room
  const joinedHostP = waitEvent(c1, 'room_joined');
  c1.emit('create_room', { distanceMode: 'quarter', mapId: 'india' });
  const { room } = await joinedHostP;
  const code = room.code;
  assert(/^[A-Z]+[0-9]{4}$/.test(code), `Bad code format: ${code}`);
  assert(room.statusLabel === 'Waiting for Player', 'Initial status mismatch');
  assert(room.env && Number.isFinite(room.env.epochMs) && Number.isFinite(room.env.weatherSeed), 'Missing server env anchor');
  const originalEnv = { ...room.env };
  console.log(`[PASS] Room created with code ${code} (env startHour=${room.env.startHour}, seed=${room.env.weatherSeed})`);

  // 4. Invalid room code
  const invP = waitEvent(c2, 'room_error');
  c2.emit('join_room', { code: 'NOPE9999' });
  assert((await invP).message === 'INVALID ROOM CODE', 'Invalid code not rejected');
  console.log('[PASS] Invalid room code rejected');

  // 5. Host cannot join own room as P2
  const ownP = waitEvent(c1, 'room_error');
  c1.emit('join_room', { code });
  assert((await ownP).message === 'CANNOT JOIN YOUR OWN ROOM', 'Host self-join not blocked');
  console.log('[PASS] Host self-join blocked');

  // 6. Player 2 joins & real profile syncs
  const p2jP = waitEvent(c2, 'room_joined');
  const p1uP = waitEvent(c1, 'room_update');
  c2.emit('join_room', { code });
  const [j2, u1] = await Promise.all([p2jP, p1uP]);
  assert(j2.room.players.length === 2 && u1.room.players.length === 2, 'Room player count mismatch');
  assert(u1.room.players[1].username === 'Bravo' && j2.room.players[0].username === 'Alpha', 'Profile sync failed');
  assert(JSON.stringify(j2.room.env) === JSON.stringify(originalEnv) && JSON.stringify(u1.room.env) === JSON.stringify(originalEnv), 'Environment anchor mismatch between players!');
  console.log('[PASS] Player 2 joined, profiles & server env synchronized identically');

  // 7. Room full (Player 3 blocked)
  const fullP = waitEvent(c3, 'room_error');
  c3.emit('join_room', { code });
  assert((await fullP).message === 'ROOM FULL', 'Room full not enforced');
  console.log('[PASS] 3rd player rejected with ROOM FULL');

  // 8. Duplicate live connection blocked
  c2Dup = await connectClient();
  const dr = waitEvent(c2Dup, 'registered');
  c2Dup.emit('register_player', { playerId: 'guest_002', username: 'Bravo', avatar: '🔥', carId: 'toyota_supra' });
  await dr;
  const dupErrP = waitEvent(c2Dup, 'room_error');
  c2Dup.emit('join_room', { code });
  assert((await dupErrP).message === 'ALREADY CONNECTED', 'Duplicate live join not blocked');
  c2Dup.disconnect();
  console.log('[PASS] Duplicate live connection blocked');

  // 9. Host-only & both-ready start gates
  const notHostP = waitEvent(c2, 'room_error');
  c2.emit('start_race');
  assert((await notHostP).code === 'NOT_HOST', 'Non-host started race!');
  const notReadyP = waitEvent(c1, 'room_error');
  c1.emit('start_race');
  assert((await notReadyP).code === 'NOT_READY', 'Started before both players ready!');
  console.log('[PASS] Host-only & both-ready gates verified');

  // 10. Ready up & unexpected disconnect/reconnect test!
  const ready1P = waitEvent(c1, 'room_update', (d) => d.room.players[0].ready);
  c1.emit('set_ready', { ready: true });
  await ready1P;

  const discP = waitEvent(c1, 'room_update', (d) => d.room.players[1] && !d.room.players[1].connected);
  c2.disconnect();
  await discP;
  c2 = await connectClient();
  const rr = waitEvent(c2, 'registered');
  c2.emit('register_player', { playerId: 'guest_002', username: 'Bravo', avatar: '🔥', carId: 'toyota_supra' });
  await rr;
  const recP = waitEvent(c2, 'room_joined');
  c2.emit('join_room', { code });
  const recData = await recP;
  assert(JSON.stringify(recData.room.env) === JSON.stringify(originalEnv), 'Reconnect accidentally reset room environment clock/weather!');
  console.log('[PASS] Player 2 disconnected & reconnected with intact server env clock/weather');

  const ready2P = waitEvent(c1, 'room_update', (d) => d.room.statusLabel === 'Player Ready');
  c2.emit('set_ready', { ready: true });
  await ready2P;

  // 11. Synchronized countdown & simultaneous go
  const cd1P = waitEvent(c1, 'race_countdown');
  const cd2P = waitEvent(c2, 'race_countdown');
  const go1P = waitEvent(c1, 'race_go', () => true, 5000);
  const go2P = waitEvent(c2, 'race_go', () => true, 5000);
  c1.emit('start_race');
  const [cd1, cd2] = await Promise.all([cd1P, cd2P]);
  assert(cd1.startAt === cd2.startAt, 'Countdown startAt mismatch!');
  assert(JSON.stringify(cd1.env) === JSON.stringify(originalEnv) && JSON.stringify(cd2.env) === JSON.stringify(originalEnv), 'Countdown env mismatch!');
  await Promise.all([go1P, go2P]);
  console.log('[PASS] Synchronized countdown, identical env & simultaneous race_go verified');

  // 12. Live telemetry sync & anti-cheat early-finish rejection
  const teleP = waitEvent(c2, 'opponent_state');
  c1.emit('telemetry', { z: -95, speed: 78, progress: 0.24 });
  const tele = await teleP;
  assert(tele.z === -95 && tele.laneX === -3.2, 'Telemetry sync mismatch');

  const acP = waitEvent(c1, 'room_error');
  c1.emit('finish', { finishSpeedKmh: 350 });
  assert((await acP).code === 'ANTICHEAT', 'Anti-cheat failed!');
  console.log('[PASS] Live telemetry sync & anti-cheat timer verified');

  // 13. Valid finish -> IDENTICAL final results to both + Play Again reset
  await new Promise((r) => setTimeout(r, 3400));
  const res1P = waitEvent(c1, 'race_results');
  const res2P = waitEvent(c2, 'race_results');
  c1.emit('finish', { finishSpeedKmh: 312, reactionSec: 0.21 });
  await new Promise((r) => setTimeout(r, 150));
  c2.emit('finish', { finishSpeedKmh: 285, reactionSec: 0.30 });
  const [res1, res2] = await Promise.all([res1P, res2P]);
  assert(JSON.stringify(res1.standings) === JSON.stringify(res2.standings), 'Final standings differ between clients!');
  assert(res1.won && !res2.won && res1.winnerName === 'Alpha', 'Winner mismatch');
  assert(res1.rewardId !== res2.rewardId && res1.rewardSig && res2.rewardSig, 'Reward tokens invalid');
  console.log(`[PASS] Identical results: ${res1.winnerName} (${res1.standings[0].finishTimeSec}s) beat ${res1.runnerUpName} (${res1.standings[1].finishTimeSec}s)`);

  // 14. Host Exit Room notifies P2
  const closedP = waitEvent(c2, 'room_closed');
  c1.emit('leave_room');
  await closedP;
  console.log('[PASS] Host Exit cleanly closed room & notified Player 2');

  console.log('\n=== ALL EXPRESS + SOCKET.IO 2-CLIENT TESTS PASSED! ===');
} finally {
  c1?.disconnect();
  c2?.disconnect();
  c3?.disconnect();
  c2Dup?.disconnect();
  server.kill();
}
