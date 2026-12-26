# MULTIPLAYER IMPLEMENTATION — Sunset Highway 3D

## Recommended Hybrid Architecture

High-frequency racing sync requires **low-latency WebSockets**, while accounts, friend codes, friendships, and leaderboards fit cleanly in a managed PostgreSQL database.

| Layer | Technology | Purpose |
| :--- | :--- | :--- |
| **Accounts, Friends & Leaderboard** | **Supabase (PostgreSQL + RLS)** (`server/supabase_schema.sql`) | Unique Friend Codes (`SH-XXXXXX`), Friend Requests (no self/duplicates), Persistent Profiles, Server-validated Race History, Global Leaderboard |
| **Real-Time Race Server** | **Node.js RFC-6455 WebSocket Server** (`server/multiplayer_server.mjs`) | Private 6-char rooms, 2-player lobby (extensible), Ready/Unready, host controls & ownership transfer, authoritative countdown & timer, ~15 Hz telemetry relay, anti-cheat finish checks, HMAC-signed single-use reward tokens |
| **Frontend Client** | **Native WebSocket + Supabase REST** (`js/multiplayer.js`, `js/mp_config.js`) | Opponent interpolation, overhead 3D username nameplate, Copy/Share Friend Code, Room UI, honest offline status indicator |

### Why NOT Database Polling Alone?
Database subscriptions aren't ideal for 15–30 Hz car position updates on mobile networks. Splitting **Supabase (friends/data)** + **Node WebSocket Server (live racing)** gives smooth real-time racing AND free/low-cost scalability for beginners.

### Free-Tier Limits & Future Cost Estimates
- **Supabase Free Tier:** 500 MB database, 50,000 MAU auth, unlimited API requests (pauses after 7 days inactivity; Pro starts at \$25/month).
- **Render / Fly.io Free/Hobby Tier:** Free tier spins down when idle (first connect wakes in ~20–40s); always-on starter instance is ~\$5–\$7/month.

### Security Measures Implemented
- **No private keys in frontend:** `js/mp_config.js` accepts only the public Supabase `anon` key.
- **Row Level Security (RLS):** Enabled on all Supabase tables; race results & rewards writable only by server (`service_role`).
- **Friend code validation:** Format regex `^SH-[A-Z0-9]{6}$`, blocks adding self, database `UNIQUE` & `CHECK` constraints prevent duplicates.
- **Server-authoritative anti-cheat:** Server measures elapsed race time itself and rejects impossible instant finishes (`<3.2s` quarter-mile / `<5.2s` half-mile / `<6.0s` normal).
- **Duplicate reward prevention:** Server generates unique `rewardId` + HMAC signature; client also tracks `claimedRewardIds[]`; database enforces `reward_id UNIQUE`.
- **Rate limiting:** 80 messages/sec per WebSocket socket.

## Implemented vs Requires External Deployment

| Feature | Status |
| :--- | :--- |
| Real Node.js WebSocket server (`server/multiplayer_server.mjs`) | **Implemented & Tested Live (2 local WS clients)** |
| Supabase SQL schema + RLS + Leaderboard view (`server/supabase_schema.sql`) | **Implemented (needs user Supabase project to run SQL)** |
| Frontend Friends & Multiplayer modal + Room Lobby UI | **Implemented (shows honest Offline/Not Configured notice until URLs entered)** |
| Live 2-player opponent 3D car + nameplate + smooth interpolation | **Implemented** |
| Real internet Android-vs-Android play | **Needs user deployment of server + Supabase keys (see `BACKEND_SETUP_GUIDE.md`)** |
