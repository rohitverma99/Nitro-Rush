# BACKEND SETUP GUIDE (Beginner-Friendly)

Your single-player game works **100% offline right now**. Follow these simple steps whenever you want to turn on **real online Friends & 2-Player Multiplayer** over the internet!

---

## Step 1: Test the Multiplayer Server Locally First (Free, 1 Minute!)

1. Open **PowerShell** inside `c:\Users\rohit\.gemini\antigravity\scratch\highway-racer`.
2. Start the WebSocket server:
   ```powershell
   node server/multiplayer_server.mjs
   ```
   You will see:
   `Sunset Highway 3D Multiplayer Server listening on ws://0.0.0.0:8787`
3. Open [js/mp_config.js](file:///c:/Users/rohit/.gemini/antigravity/scratch/highway-racer/js/mp_config.js) and set:
   ```js
   WS_SERVER_URL: 'ws://127.0.0.1:8787',
   ```
   *(For two Android phones on the same Wi-Fi, replace `127.0.0.1` with your PC's Wi-Fi IPv4 address from `ipconfig`, e.g. `ws://192.168.1.15:8787`.)*
4. Open **two browser tabs** at `http://127.0.0.1:8080`, click **FRIENDS & MP**, create a room in Tab 1, copy the 6-letter Room Code, join in Tab 2, click **Ready Up** in both tabs, and click **Start Race**!

---

## Step 2: Create a Free Supabase Project (For Friend Codes & Leaderboard)

1. Go to https://supabase.com and sign up (free tier).
2. Click **New Project**, choose a name like `sunset-highway-3d`, and set a strong database password (save it somewhere safe).
3. In the left sidebar, click **SQL Editor → New Query**.
4. Open `server/supabase_schema.sql` from this project, **copy all text**, paste it into Supabase SQL Editor, and click **Run**.
5. Go to **Project Settings → API**:
   - Copy **Project URL** (looks like `https://xxxx.supabase.co`).
   - Copy **`anon` public key** *(NEVER copy `service_role` into frontend code!)*.
6. Paste those two values into [js/mp_config.js](file:///c:/Users/rohit/.gemini/antigravity/scratch/highway-racer/js/mp_config.js):
   ```js
   SUPABASE_URL: 'https://YOUR-PROJECT.supabase.co',
   SUPABASE_ANON_KEY: 'YOUR-PUBLIC-ANON-KEY',
   ```

---

## Step 3: Deploy the WebSocket Server Online (For Internet Play Anywhere)

To let friends on **different Wi-Fi / 4G / 5G** networks race each other:
1. Push your `highway-racer` folder to a GitHub repository.
2. Go to https://render.com (free tier) → **New → Web Service** → connect your GitHub repo.
3. Settings:
   - **Build Command:** *(leave empty)*
   - **Start Command:** `node server/multiplayer_server.mjs`
   - **Environment Variable:** Add `MP_REWARD_SECRET` = any long random secret phrase.
4. Click **Deploy**. Render gives you a secure `https://...onrender.com` URL.
5. Change `https://` to **`wss://`** and paste it into [js/mp_config.js](file:///c:/Users/rohit/.gemini/antigravity/scratch/highway-racer/js/mp_config.js):
   ```js
   WS_SERVER_URL: 'wss://your-app-name.onrender.com',
   ```
6. Re-upload/redeploy your frontend (Netlify Drop / Vercel / GitHub Pages) and test on two separate Android phones!

---

## Security Checklist Before Publishing
- Never share or commit your Supabase `service_role` key or `MP_REWARD_SECRET`.
- Use **HTTPS** (game frontend) + **WSS** (WebSocket server) on mobile networks.
- Keep **Supabase Row Level Security (RLS)** enabled (already turned on in `supabase_schema.sql`).
