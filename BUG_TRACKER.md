# BUG TRACKER — Sunset Highway 3D (Updated Post-Updates 1–4)

| Bug ID | Severity | Area | Summary | Status | Verified |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **BUG-001** | Critical | Drift Mode | Low slip angle in removed Drift Mode | **N/A (Removed)** | Drift Mode completely removed per user request |
| **BUG-002** | High | Save System (`js/storage.js`) | Corrupted/negative values leaked into state | **Fixed** | Passed (`qa_suite.mjs`) |
| **BUG-003** | High | Workshop Security (`js/ui.js`) | Raw `plateText` attribute interpolation | **Fixed** | Passed (`qa_suite.mjs`) |
| **BUG-004** | High | Drift HUD Nitro Button | Missing mobile Nitro button in Drift | **N/A (Removed)** | Drift Mode removed |
| **BUG-005** | High | WebGL Memory (`js/cars.js`) | Undisposed materials on car swap | **Fixed** | Passed (`qa_suite.mjs`) |
| **BUG-006** | Medium | Shadows (`js/scene.js`, `js/game.js`) | `sunLight.target` stuck at origin | **Fixed** | Syntax verified; visual check pending in Chrome |
| **BUG-007** | Medium | Workshop (`js/ui.js`) | Front/rear bumpers linked together | **Fixed** | Syntax verified |
| **BUG-008** | Medium | Settings (`js/game.js`) | Daytime headlights forced on when changing graphics | **Fixed** | Syntax verified |
| **BUG-009** | Medium | Drag Physics (`js/drag.js`) | Slow acceleration, harsh gear cap, weak nitro, no FOV/wind streaks | **Fixed** | Passed (`qa_suite.mjs` benchmark) |
| **BUG-010** | Medium | Drag Top Speed Over-Tuning (caught in QA) | Bolide hit `693 km/h` (`2.62s`), exceeding anti-cheat `580 km/h` cap | **Fixed** | Retuned cleanly to `3.43s @ 527 km/h` (`qa_suite.mjs`) |
| **BUG-011** | Low | `js/game.js` / `js/ui.js` Stray Drift Refs (caught in QA) | Leftover `state === 'drift'` in `visibilitychange` & old comment | **Fixed** | Passed (`qa_suite.mjs` 0-Drift check) |
| **BUG-012** | Low | `js/ui.js` Username Attribute Escaping | Raw `d.username` in MP modal input attribute | **Fixed** | Sanitized inline & on save |
| **BUG-013** | Info | External Backend Setup | Supabase URL/key & deployed WSS server URL not yet supplied | **Pending User Setup** | Follow `BACKEND_SETUP_GUIDE.md` |
| **BUG-014** | Info | Live Browser / Physical Android QA | `DevToolsActivePort` unavailable locally | **Pending Manual Test** | Refresh `http://127.0.0.1:8080` |
