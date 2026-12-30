# Nitro Rush 3D

**Nitro Rush 3D** is a high-speed 3D mobile & browser car racing game built with **Three.js**, **JavaScript**, **HTML**, and **CSS**, featuring an **Express + Socket.IO** online multiplayer backend for real-time 2-player private drag racing.

## Key Features
- **Normal Race (Endless Highway):** Traffic dodging, near-miss bonuses, coin collection, nitro boost, and increasing difficulty.
- **Drag Race (1/4 & 1/2 Mile):** Progressive gear ratios, manual Perfect Shifts, Great Launch, Nitrous boost, Christmas Tree starting lights, and competitive AI rivals.
- **Friends & Multiplayer (2-Player Private Drag Rooms):** Real-time Socket.IO room creation/joining, unique room codes, Ready/Unready sync, host-only start, synchronized countdown, live opponent sync, and server-validated results.
- **19-Car 3D Collection & Garage:** Lofted 3D vehicles across Starter, Premium, Supercar, and Hypercar tiers with studio turntable, zoom, and camera angles.
- **Customization Workshop:** Paint swatches + RGB picker, Metallic/Glossy/Matte finishes, decals, rims, spoilers, body kits, bumpers, skirts, window tint, headlights, neon underglow, custom number plates, and 8 performance upgrades (5 levels each).
- **8 Real-World-Inspired Maps:** India, New York, Australia, Dubai, Tokyo, London, Switzerland, and Los Angeles with dynamic sky, lighting, and weather.

## Run Locally
```powershell
python -m http.server 8080 --bind 127.0.0.1
```
Open `http://127.0.0.1:8080` in Chrome or Edge.

## Run Tests
```powershell
node qa/qa_suite.mjs
npm --prefix server test
```

See [server/README.md](server/README.md) for multiplayer backend setup and Render deployment instructions.
