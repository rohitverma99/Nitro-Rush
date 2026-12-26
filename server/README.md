# Sunset Highway 3D — Express + Socket.IO Multiplayer Backend

Real-time **2-player private drag racing room server** built with **Node.js**, **Express**, and **Socket.IO**. Designed for easy deployment on **Render** and clean separation from the frontend game.

---

## 1. Local Setup (Beginner Steps)

Open PowerShell inside `c:\Users\rohit\.gemini\antigravity\scratch\highway-racer\server`:

```powershell
npm install
copy .env.example .env
npm start
```

You should see:
```
Sunset Highway 3D Express+Socket.IO server listening on http://0.0.0.0:8787 (development, Room TTL: 10m)
```

Check health in your browser or PowerShell:
- http://127.0.0.1:8787/health

---

## 2. Run the Automated 2-Client Test Suite

```powershell
npm test
```

Tests: `/health`, 3 independent Socket.IO clients, room creation & code format, invalid code, self-join block, Player 2 profile sync, `ROOM FULL`, duplicate live connection block, host-only start, both-ready gate, unexpected disconnect & reconnect, synchronized countdown & `race_go`, live telemetry relay, anti-cheat early-finish rejection, identical final results, signed reward tokens, and host exit cleanup.

---

## 3. Connect Your Frontend Game Locally

Open [../js/mp_config.js](../js/mp_config.js) and set:

```js
SERVER_URL: 'http://127.0.0.1:8787',
```

*(For testing on two Android phones over the same Wi-Fi, replace `127.0.0.1` with your PC's IPv4 address from `ipconfig`, e.g. `http://192.168.1.15:8787`.)*

---

## 4. Deploy on Render (Internet Play Between Any Two Phones)

1. Push your `highway-racer` repository to GitHub (make sure `server/.env` is NOT committed!).
2. Sign in to https://render.com → **New → Web Service** → select your repo.
3. Configure:
   - **Root Directory:** `server`
   - **Build Command:** `npm install`
   - **Start Command:** `npm start`
   - **Instance Type:** Free (note: free tier sleeps after inactivity and wakes in ~20–40s on first request).
4. Add Environment Variables under **Environment**:
   - `NODE_ENV` = `production`
   - `CORS_ORIGINS` = `https://YOUR-GAME-SITE.netlify.app` *(comma-separated if multiple, no trailing slashes!)*
   - `ROOM_TTL_MS` = `600000`
   - `MP_REWARD_SECRET` = *(a long random secret string)*
5. Click **Create Web Service**.
6. Once deployed, copy your Render URL (e.g. `https://sunset-highway-mp.onrender.com`).
7. Verify `https://sunset-highway-mp.onrender.com/health` returns `{"ok":true,...}`.
8. Paste that exact `https://...` URL into [../js/mp_config.js](../js/mp_config.js):
   ```js
   SERVER_URL: 'https://sunset-highway-mp.onrender.com',
   ```
9. Redeploy your frontend game!

---

## Socket.IO Events Reference

| Direction | Event | Payload |
| :--- | :--- | :--- |
| Client → Server | `register_player` | `{ playerId, username, avatar, carId }` |
| Client → Server | `create_room` | `{ distanceMode, mapId, carId }` |
| Client → Server | `join_room` | `{ code, carId }` |
| Client → Server | `set_distance` | `{ distanceMode }` (host only) |
| Client → Server | `set_ready` | `{ ready, carId }` |
| Client → Server | `start_race` | *(host only, 2 connected & ready players)* |
| Client → Server | `telemetry` | `{ z, speed, progress }` |
| Client → Server | `finish` | `{ finishSpeedKmh, reactionSec }` |
| Client → Server | `leave_room` | — |
| Server → Client | `registered`, `room_joined`, `room_update`, `room_left`, `room_closed`, `race_countdown`, `race_go`, `opponent_state`, `opponent_finished`, `opponent_left`, `race_results`, `room_error` | Validated server state |
