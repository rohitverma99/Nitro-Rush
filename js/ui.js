// ============================================================================
// ui.js — Complete UI Controller for Main Menu, Garage, Workshop, Maps,
//         Endless & Drag HUDs, Friends & Multiplayer, Career, Rewards, Profile.
// ============================================================================

import {
  ACHIEVEMENTS,
  BODYKIT_OPTIONS,
  BUMPER_OPTIONS,
  CAR_CATALOG,
  CAR_TIERS,
  CAREER_EVENTS,
  DAILY_REWARDS,
  DECAL_OPTIONS,
  HEADLIGHT_COLORS,
  MAP_CATALOG,
  NEON_OPTIONS,
  PAINT_FINISHES,
  PAINT_SWATCHES,
  RIM_COLORS,
  RIM_STYLES,
  SKIRT_OPTIONS,
  SPOILER_OPTIONS,
  TINT_OPTIONS,
  UPGRADE_DEFS,
  getCarById,
  getEffectiveCarStats,
  getMapById,
  getUpgradeCost,
} from './catalog.js';

export function createUIController({ save, mp, actions, getInputState }) {
  const $ = (id) => document.getElementById(id);

  const screens = {
    menu: $('menu-screen'),
    garage: $('garage-screen'),
    workshop: $('workshop-screen'),
    maps: $('maps-screen'),
    endlessHud: $('hud-overlay'),
    dragHud: $('drag-hud'),
    pause: $('pause-screen'),
    gameover: $('gameover-screen'),
    settings: $('settings-modal'),
    dragSetup: $('drag-setup-modal'),
    mp: $('mp-modal'),
    career: $('career-modal'),
    rewards: $('rewards-modal'),
    profile: $('profile-modal'),
    confirm: $('confirm-modal'),
  };

  let activeTier = 'all';
  let previewCarId = save.data.selectedCarId;
  let previewMapId = save.data.selectedMapId;
  let activeWorkshopTab = 'paint';
  let mpView = 'main'; // 'main' | 'join'
  let mpErrorMsg = '';
  let dragDistance = 'quarter';
  let dragDifficulty = 'medium';
  let returnToPauseFromSettings = false;
  let confirmCallback = null;
  let toastTimer = null;
  let globalToastTimer = null;

  const hudSpeedArc = $('hud-speed-arc');
  const ARC_TOTAL = hudSpeedArc?.getTotalLength ? Math.ceil(hudSpeedArc.getTotalLength()) : 196;
  if (hudSpeedArc) {
    hudSpeedArc.style.strokeDasharray = `${ARC_TOTAL}`;
    hudSpeedArc.style.strokeDashoffset = `${ARC_TOTAL}`;
  }

  function hideAllScreens() {
    Object.values(screens).forEach((el) => el && el.classList.add('hidden'));
  }

  function showGlobalToast(msg) {
    const el = $('global-toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('show');
    if (globalToastTimer) clearTimeout(globalToastTimer);
    globalToastTimer = setTimeout(() => el.classList.remove('show'), 2100);
  }

  function openConfirm(title, message, yesLabel, onYes) {
    $('confirm-title').textContent = title;
    $('confirm-message').textContent = message;
    $('btn-confirm-yes').textContent = yesLabel;
    confirmCallback = onYes;
    screens.confirm.classList.remove('hidden');
  }

  function renderSpecBars(container, car, upgrades = {}, compareUpgrades = null) {
    if (!container) return;
    const stats = getEffectiveCarStats(car, upgrades);
    const nextStats = compareUpgrades ? getEffectiveCarStats(car, compareUpgrades) : null;
    const rows = [
      { label: 'TOP SPEED', val: stats.topSpeedKmh, max: 500, unit: 'km/h', next: nextStats?.topSpeedKmh },
      { label: 'ACCEL',     val: stats.accel,       max: 125, unit: '',     next: nextStats?.accel },
      { label: 'HANDLING',  val: stats.handling,    max: 125, unit: '',     next: nextStats?.handling },
      { label: 'BRAKING',   val: stats.braking,     max: 125, unit: '',     next: nextStats?.braking },
    ];
    container.innerHTML = rows.map((r) => {
      const pct = Math.min(100, (r.val / r.max) * 100);
      const delta = r.next && r.next > r.val ? ` <span class="delta">+${r.next - r.val}</span>` : '';
      return `<div class="spec-row">
        <div class="spec-head"><span>${r.label}</span><span>${r.val}${r.unit}${delta}</span></div>
        <div class="spec-track"><i style="width:${pct}%"></i></div>
      </div>`;
    }).join('');
  }

  function refreshMenuHeader() {
    const d = save.data;
    const car = save.getSelectedCar();
    const map = save.getSelectedMap();
    $('menu-active-car').textContent = `${car.brand} ${car.model} · ${map.name}`;
    $('menu-level').textContent = `LV ${d.level}`;
    const xpPct = Math.min(100, (d.xp / save.getXpTarget()) * 100);
    $('menu-xp-fill').style.width = `${xpPct}%`;
    $('menu-coins').textContent = d.coins.toLocaleString();
    $('menu-career-prog').textContent = `${d.completedCareer.length} / ${CAREER_EVENTS.length} Events`;

    const hasClaimableMission = d.dailyMissions.some((m) => !m.claimed && m.progress >= m.target);
    $('rewards-dot').classList.toggle('hidden', !(save.canClaimDailyLogin() || hasClaimableMission));
  }

  function renderGarage() {
    const d = save.data;
    $('garage-coins').textContent = d.coins.toLocaleString();

    const tabsEl = $('garage-tier-tabs');
    const allTabs = [{ id: 'all', label: 'All (19)' }, ...CAR_TIERS];
    tabsEl.innerHTML = allTabs.map((t) =>
      `<button type="button" class="tab-btn ${activeTier === t.id ? 'active' : ''}" data-tier="${t.id}">${t.label}</button>`
    ).join('');
    tabsEl.querySelectorAll('[data-tier]').forEach((btn) => {
      btn.addEventListener('click', () => {
        actions.click();
        activeTier = btn.dataset.tier;
        renderGarage();
      });
    });

    const filtered = activeTier === 'all' ? CAR_CATALOG : CAR_CATALOG.filter((c) => c.tier === activeTier);
    const listEl = $('garage-car-list');
    listEl.innerHTML = filtered.map((car) => {
      const owned = save.isCarUnlocked(car.id);
      const selected = car.id === previewCarId;
      const isEquipped = car.id === d.selectedCarId;
      const badge = isEquipped ? '<span class="owned-tag">EQUIPPED</span>' :
                    owned ? '<span class="owned-tag">OWNED</span>' :
                    `<span class="price-tag">★ ${car.price.toLocaleString()}</span>`;
      return `<button type="button" class="car-item ${selected ? 'selected' : ''}" data-car-id="${car.id}">
        <div><strong>${car.brand} ${car.model}</strong><small>${car.tier.toUpperCase()} · ${car.stats.topSpeedKmh} km/h</small></div>
        ${badge}
      </button>`;
    }).join('');

    listEl.querySelectorAll('[data-car-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        actions.click();
        previewCarId = btn.dataset.carId;
        actions.previewCar(previewCarId);
        renderGarage();
      });
    });

    const car = getCarById(previewCarId);
    const owned = save.isCarUnlocked(car.id);
    const equipped = car.id === d.selectedCarId;
    const cust = save.getCarCustomization(car.id);

    $('garage-car-tier').textContent = car.tier.toUpperCase();
    $('garage-car-name').textContent = `${car.brand} ${car.model}`;
    renderSpecBars($('garage-spec-bars'), car, cust.upgrades);

    const actionBtn = $('btn-garage-action');
    const customBtn = $('btn-garage-custom');
    customBtn.disabled = !owned;

    if (equipped) {
      actionBtn.textContent = 'EQUIPPED';
      actionBtn.disabled = true;
    } else if (owned) {
      actionBtn.textContent = 'SELECT CAR';
      actionBtn.disabled = false;
    } else {
      actionBtn.textContent = `BUY ★ ${car.price.toLocaleString()}`;
      actionBtn.disabled = false;
    }
  }

  function renderWorkshop() {
    const carId = save.data.selectedCarId;
    const car = getCarById(carId);
    const cust = save.getCarCustomization(carId);
    $('workshop-title').textContent = `${car.brand} ${car.model}`;
    $('workshop-coins').textContent = save.data.coins.toLocaleString();
    renderSpecBars($('workshop-spec-bars'), car, cust.upgrades);

    document.querySelectorAll('[data-wtab]').forEach((b) => {
      b.classList.toggle('active', b.dataset.wtab === activeWorkshopTab);
    });

    const body = $('workshop-body');
    const applyVisual = (patch) => {
      save.updateCarVisual(carId, patch);
      actions.refreshPlayerCar();
      renderWorkshop();
    };

    if (activeWorkshopTab === 'paint') {
      body.innerHTML = `
        <div class="ws-section-title">Paint Color</div>
        <div class="swatch-grid">
          ${PAINT_SWATCHES.map((hex) => `<button type="button" class="swatch ${cust.paintColor.toLowerCase() === hex.toLowerCase() ? 'active' : ''}" style="background:${hex}" data-paint="${hex}"></button>`).join('')}
          <input type="color" id="ws-custom-rgb" value="${cust.paintColor}" title="Custom RGB Color" style="width:36px;height:30px;border:none;border-radius:6px;background:none;cursor:pointer;" />
        </div>
        <div class="ws-section-title">Paint Finish</div>
        <div class="chip-grid">
          ${PAINT_FINISHES.map((f) => `<button type="button" class="chip ${cust.paintFinish === f.id ? 'active' : ''}" data-finish="${f.id}">${f.label}</button>`).join('')}
        </div>`;
      body.querySelectorAll('[data-paint]').forEach((el) => el.addEventListener('click', () => { actions.click(); applyVisual({ paintColor: el.dataset.paint }); }));
      body.querySelector('#ws-custom-rgb')?.addEventListener('input', (e) => {
        save.updateCarVisual(carId, { paintColor: e.target.value });
        actions.refreshPlayerCar();
      });
      body.querySelectorAll('[data-finish]').forEach((el) => el.addEventListener('click', () => { actions.click(); applyVisual({ paintFinish: el.dataset.finish }); }));
    } else if (activeWorkshopTab === 'decals') {
      body.innerHTML = `
        <div class="ws-section-title">Racing Stripes &amp; Liveries</div>
        <div class="chip-grid">
          ${DECAL_OPTIONS.map((d) => `<button type="button" class="chip ${cust.decal === d.id ? 'active' : ''}" data-decal="${d.id}">${d.label}</button>`).join('')}
        </div>`;
      body.querySelectorAll('[data-decal]').forEach((el) => el.addEventListener('click', () => { actions.click(); applyVisual({ decal: el.dataset.decal }); }));
    } else if (activeWorkshopTab === 'wheels') {
      body.innerHTML = `
        <div class="ws-section-title">Rim Style</div>
        <div class="chip-grid">
          ${RIM_STYLES.map((r) => `<button type="button" class="chip ${cust.rimStyle === r.id ? 'active' : ''}" data-rim="${r.id}">${r.label}</button>`).join('')}
        </div>
        <div class="ws-section-title">Rim Color</div>
        <div class="swatch-grid">
          ${RIM_COLORS.map((hex) => `<button type="button" class="swatch ${cust.rimColor.toLowerCase() === hex.toLowerCase() ? 'active' : ''}" style="background:${hex}" data-rimcol="${hex}"></button>`).join('')}
        </div>`;
      body.querySelectorAll('[data-rim]').forEach((el) => el.addEventListener('click', () => { actions.click(); applyVisual({ rimStyle: el.dataset.rim }); }));
      body.querySelectorAll('[data-rimcol]').forEach((el) => el.addEventListener('click', () => { actions.click(); applyVisual({ rimColor: el.dataset.rimcol }); }));
    } else if (activeWorkshopTab === 'body') {
      body.innerHTML = `
        <div class="ws-section-title">Rear Spoiler</div>
        <div class="chip-grid">${SPOILER_OPTIONS.map((o) => `<button type="button" class="chip ${cust.spoiler === o.id ? 'active' : ''}" data-spoiler="${o.id}">${o.label}</button>`).join('')}</div>
        <div class="ws-section-title">Body Kit</div>
        <div class="chip-grid">${BODYKIT_OPTIONS.map((o) => `<button type="button" class="chip ${cust.bodyKit === o.id ? 'active' : ''}" data-kit="${o.id}">${o.label}</button>`).join('')}</div>
        <div class="ws-section-title">Front Bumper</div>
        <div class="chip-grid">${BUMPER_OPTIONS.map((o) => `<button type="button" class="chip ${cust.frontBumper === o.id ? 'active' : ''}" data-fbumper="${o.id}">${o.label}</button>`).join('')}</div>
        <div class="ws-section-title">Rear Bumper / Diffuser</div>
        <div class="chip-grid">${BUMPER_OPTIONS.map((o) => `<button type="button" class="chip ${cust.rearBumper === o.id ? 'active' : ''}" data-rbumper="${o.id}">${o.label}</button>`).join('')}</div>
        <div class="ws-section-title">Side Skirts</div>
        <div class="chip-grid">${SKIRT_OPTIONS.map((o) => `<button type="button" class="chip ${cust.sideSkirts === o.id ? 'active' : ''}" data-skirt="${o.id}">${o.label}</button>`).join('')}</div>
        <div class="ws-section-title">Window Tint</div>
        <div class="chip-grid">${TINT_OPTIONS.map((o) => `<button type="button" class="chip ${cust.windowTint === o.id ? 'active' : ''}" data-tint="${o.id}">${o.label}</button>`).join('')}</div>
        <div class="ws-section-title">Headlight Color</div>
        <div class="chip-grid">${HEADLIGHT_COLORS.map((o) => `<button type="button" class="chip ${cust.headlightColor === o.id ? 'active' : ''}" data-hl="${o.id}">${o.label}</button>`).join('')}</div>
        <div class="ws-section-title">Neon Underglow</div>
        <div class="chip-grid">${NEON_OPTIONS.map((o) => `<button type="button" class="chip ${cust.neonColor === o.id ? 'active' : ''}" data-neon="${o.id}">${o.label}</button>`).join('')}</div>
        <div class="ws-section-title">Custom Number Plate</div>
        <input type="text" maxlength="8" class="plate-input" id="ws-plate-input" value="${String(cust.plateText || 'HWY-3D').replace(/[^A-Za-z0-9 -]/g, '').toUpperCase()}" placeholder="HWY-3D" />`;
      const bind = (sel, key, attr) => body.querySelectorAll(sel).forEach((el) => el.addEventListener('click', () => { actions.click(); applyVisual({ [key]: el.dataset[attr] }); }));
      bind('[data-spoiler]', 'spoiler', 'spoiler');
      bind('[data-kit]', 'bodyKit', 'kit');
      bind('[data-fbumper]', 'frontBumper', 'fbumper');
      bind('[data-rbumper]', 'rearBumper', 'rbumper');
      bind('[data-skirt]', 'sideSkirts', 'skirt');
      bind('[data-tint]', 'windowTint', 'tint');
      bind('[data-hl]', 'headlightColor', 'hl');
      bind('[data-neon]', 'neonColor', 'neon');
      body.querySelector('#ws-plate-input')?.addEventListener('input', (e) => {
        const clean = e.target.value.replace(/[^A-Za-z0-9 -]/g, '').toUpperCase().slice(0, 8);
        e.target.value = clean;
        save.updateCarVisual(carId, { plateText: clean });
        actions.refreshPlayerCar();
      });
    } else if (activeWorkshopTab === 'upgrades') {
      body.innerHTML = UPGRADE_DEFS.map((u) => {
        const lvl = cust.upgrades[u.id] || 0;
        const maxed = lvl >= u.maxLevel;
        const cost = getUpgradeCost(u, lvl);
        const pips = Array.from({ length: u.maxLevel }, (_, i) => `<i class="${i < lvl ? 'filled' : ''}"></i>`).join('');
        return `<div class="upg-item">
          <div><strong>${u.label} (Lv ${lvl}/${u.maxLevel})</strong><div class="upg-pips">${pips}</div></div>
          <button type="button" class="upg-btn" data-upg="${u.id}" ${maxed ? 'disabled' : ''}>${maxed ? 'MAX' : `★ ${cost.toLocaleString()}`}</button>
        </div>`;
      }).join('');
      body.querySelectorAll('[data-upg]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const res = save.purchaseUpgrade(carId, btn.dataset.upg);
          if (res.ok) {
            actions.purchase();
            showGlobalToast(`Upgraded to Lv ${res.newLevel}!`);
            renderWorkshop();
            actions.refreshPlayerCar();
          } else {
            actions.click();
            showGlobalToast(res.reason || 'Cannot upgrade');
          }
        });
      });
    }
  }

  function renderMaps() {
    $('maps-coins').textContent = save.data.coins.toLocaleString();
    const listEl = $('maps-list');
    listEl.innerHTML = MAP_CATALOG.map((m) => {
      const owned = save.isMapUnlocked(m.id);
      const selected = m.id === previewMapId;
      const equipped = m.id === save.data.selectedMapId;
      const tag = equipped ? '<span class="owned-tag">ACTIVE</span>' : owned ? '<span class="owned-tag">UNLOCKED</span>' : `<span class="price-tag">★ ${m.price.toLocaleString()}</span>`;
      return `<button type="button" class="map-tile ${selected ? 'selected' : ''}" data-map-id="${m.id}">
        <strong>${m.name}</strong>
        <small>${m.timeLabel}${m.weather !== 'clear' ? ' · ' + m.weather : ''}</small>
        ${tag}
      </button>`;
    }).join('');
    listEl.querySelectorAll('[data-map-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        actions.click();
        previewMapId = btn.dataset.mapId;
        actions.previewMap(previewMapId);
        renderMaps();
      });
    });

    const m = getMapById(previewMapId);
    const owned = save.isMapUnlocked(m.id);
    const equipped = m.id === save.data.selectedMapId;
    $('map-time-badge').textContent = `${m.timeLabel}${m.weather !== 'clear' ? ' · ' + m.weather.toUpperCase() : ''}`;
    $('map-selected-name').textContent = m.name;
    $('map-selected-sub').textContent = m.subtitle;
    const actionBtn = $('btn-map-action');
    actionBtn.textContent = equipped ? 'SELECTED' : owned ? 'SELECT MAP' : `UNLOCK ★ ${m.price.toLocaleString()}`;
    actionBtn.disabled = equipped;
    $('btn-map-drive').disabled = !owned;
  }

  function renderCareer() {
    const el = $('career-event-list');
    el.innerHTML = CAREER_EVENTS.map((ev) => {
      const done = save.data.completedCareer.includes(ev.id);
      return `<div class="row-card ${done ? 'done' : ''}">
        <div><strong>${done ? '✓ ' : ''}${ev.title}</strong><small>${ev.desc} · Reward: ★ ${ev.rewardCoins.toLocaleString()} + ${ev.rewardXp} XP</small></div>
        <button type="button" class="upg-btn" data-career="${ev.id}">${done ? 'REPLAY' : 'RACE'}</button>
      </div>`;
    }).join('');
    el.querySelectorAll('[data-career]').forEach((b) => {
      b.addEventListener('click', () => {
        actions.click();
        const ev = CAREER_EVENTS.find((x) => x.id === b.dataset.career);
        if (ev) actions.startCareerEvent(ev);
      });
    });
  }

  function showMpError(msg) {
    mpErrorMsg = msg || '';
    const bar = $('mp-error-bar');
    if (!bar) return;
    bar.textContent = mpErrorMsg;
    bar.classList.toggle('hidden', !mpErrorMsg);
  }

  function renderMpModal() {
    const statusEl = $('mp-status-pill');
    const st = mp.status;
    statusEl.className = `mp-status ${st === 'online' ? 'online' : 'offline'}`;
    statusEl.textContent =
      st === 'online' ? 'ONLINE' :
      st === 'connecting' ? 'CONNECTING...' :
      st === 'unconfigured' ? 'OFFLINE · NOT CONFIGURED' : 'OFFLINE';

    showMpError(mpErrorMsg);

    const body = $('mp-body');
    const room = mp.room;
    const d = save.data;

    // 1. CONNECTED ROOM LOBBY (Create Room / Joined Room)
    if (room) {
      const p1 = room.players.find((p) => p.playerId === room.hostId) || room.players[0];
      const p2 = room.players.find((p) => p.playerId !== p1?.playerId) || null;
      const isHost = room.hostId === d.playerId;
      const me = room.players.find((p) => p.playerId === d.playerId);
      const bothConnected = room.players.length === 2;
      const canStart = isHost && bothConnected && room.players.every((p) => p.ready && p.connected);
      const minsLeft = Math.max(0, Math.ceil(((room.expiresAt || Date.now()) - Date.now()) / 60000));

      const carLabel = (id) => {
        const c = getCarById(id);
        return `${c.brand} ${c.model}`;
      };

      body.innerHTML = `
        <div class="mp-code-box">
          <div>
            <small class="hud-label">ROOM CODE · ${room.statusLabel.toUpperCase()}</small>
            <strong>${room.code}</strong>
            <small style="display:block;color:var(--text-muted);font-size:10px;margin-top:2px;">Expires in ~${minsLeft} min · ${room.distanceMode === 'half' ? '1/2 MILE' : '1/4 MILE'} Drag Race</small>
          </div>
          <div style="display:flex;gap:6px;flex-wrap:wrap;justify-content:flex-end;">
            <button type="button" class="btn-secondary" id="btn-copy-room">COPY CODE</button>
            <button type="button" class="btn-primary" id="btn-share-room">SHARE CODE</button>
          </div>
        </div>

        <div class="mp-players-grid">
          <div class="mp-player-card ${p1?.ready ? 'ready' : ''}">
            <span class="mp-avatar">${p1?.avatar || '🏎️'}</span>
            <strong>${p1?.username || 'Player 1'} (HOST)</strong>
            <small>ID: ${p1?.playerId || '—'}</small>
            <small>Car: ${carLabel(p1?.carId)}</small>
            <span class="mp-pstat">${p1?.statusLabel || 'Waiting for Player'}</span>
          </div>

          ${p2 ? `
          <div class="mp-player-card ${p2.ready ? 'ready' : ''}">
            <span class="mp-avatar">${p2.avatar || '🏁'}</span>
            <strong>${p2.username}</strong>
            <small>ID: ${p2.playerId}</small>
            <small>Car: ${carLabel(p2.carId)}</small>
            <span class="mp-pstat">${p2.statusLabel || 'Player Connected'}</span>
          </div>` : `
          <div class="mp-player-card">
            <span class="mp-avatar">⏳</span>
            <strong>Waiting for another player...</strong>
            <small>Share code <b>${room.code}</b> with your friend.</small>
            <span class="mp-pstat">Waiting for Player</span>
          </div>`}
        </div>

        ${isHost ? `<div class="chip-grid" style="margin-top:4px;">
          <button type="button" class="chip ${room.distanceMode === 'quarter' ? 'active' : ''}" data-mp-dist="quarter">1/4 MILE DRAG</button>
          <button type="button" class="chip ${room.distanceMode === 'half' ? 'active' : ''}" data-mp-dist="half">1/2 MILE DRAG</button>
        </div>` : ''}

        <div class="garage-actions">
          <button type="button" class="btn-secondary" id="btn-mp-ready" ${!bothConnected ? 'disabled' : ''}>${me?.ready ? 'UNREADY' : 'READY'}</button>
          ${isHost ? `<button type="button" class="btn-primary" id="btn-mp-start" ${!canStart ? 'disabled' : ''}>START DRAG RACE</button>` : ''}
          <button type="button" class="btn-ghost" id="btn-mp-leave">EXIT ROOM</button>
        </div>`;

      body.querySelector('#btn-copy-room')?.addEventListener('click', () => {
        navigator.clipboard?.writeText(room.code).catch(() => {});
        showGlobalToast(`Copied room code ${room.code}!`);
      });
      body.querySelector('#btn-share-room')?.addEventListener('click', () => {
        const text = `Join my 2-Player Drag Race in Sunset Highway 3D! Room Code: ${room.code}`;
        if (navigator.share) navigator.share({ title: 'Sunset Highway 3D', text }).catch(() => {});
        else { navigator.clipboard?.writeText(text).catch(() => {}); showGlobalToast('Share message copied!'); }
      });
      body.querySelectorAll('[data-mp-dist]').forEach((b) => b.addEventListener('click', () => mp.setDistance(b.dataset.mpDist)));
      body.querySelector('#btn-mp-ready')?.addEventListener('click', () => { actions.click(); mp.setReady(!me?.ready); });
      body.querySelector('#btn-mp-start')?.addEventListener('click', () => { actions.click(); mp.startDragRace(); });
      body.querySelector('#btn-mp-leave')?.addEventListener('click', () => { actions.click(); mpErrorMsg = ''; mpView = 'main'; mp.leaveRoom(); });
      return;
    }

    // 2. JOIN ROOM VIEW
    if (mpView === 'join') {
      body.innerHTML = `
        <div class="ws-section-title">Enter Room Code</div>
        <div class="mp-input-row">
          <input id="mp-join-code" class="mp-input" maxlength="12" placeholder="e.g. NITRO4821" autocomplete="off" />
          <button type="button" class="btn-primary" id="btn-mp-join-submit">JOIN</button>
        </div>
        <button type="button" class="btn-ghost" id="btn-mp-back-main">← BACK</button>`;
      body.querySelector('#btn-mp-join-submit')?.addEventListener('click', () => {
        actions.click();
        showMpError('');
        mp.joinRoom(body.querySelector('#mp-join-code')?.value || '');
      });
      body.querySelector('#btn-mp-back-main')?.addEventListener('click', () => {
        actions.click();
        mpErrorMsg = '';
        mpView = 'main';
        renderMpModal();
      });
      return;
    }

    // 3. CLEAN MAIN SCREEN — ONLY TWO OPTIONS: CREATE ROOM & JOIN ROOM
    body.innerHTML = `
      ${!mp.isBackendConfigured ? `<div class="mp-note">Real online 2-player rooms require your Express + Socket.IO <code>SERVER_URL</code> in <code>js/mp_config.js</code> (see <strong>server/README.md</strong>). No fake bots are simulated.</div>` : ''}
      <div class="row-card">
        <div>
          <strong>${d.avatar} ${String(d.username || 'Racer').replace(/[^A-Za-z0-9 _-]/g, '')}</strong>
          <small>Player ID: ${d.playerId} · Car: ${getCarById(d.selectedCarId).brand} ${getCarById(d.selectedCarId).model}</small>
        </div>
      </div>
      <div class="mp-main-choices">
        <button type="button" class="mp-choice-btn create" id="btn-mp-create">
          <strong>CREATE ROOM</strong>
          <small>Generate code &amp; host 2P Drag Race</small>
        </button>
        <button type="button" class="mp-choice-btn join" id="btn-mp-open-join">
          <strong>JOIN ROOM</strong>
          <small>Enter a friend's room code</small>
        </button>
      </div>`;

    body.querySelector('#btn-mp-create')?.addEventListener('click', () => {
      actions.click();
      showMpError('');
      mp.createRoom('quarter');
    });
    body.querySelector('#btn-mp-open-join')?.addEventListener('click', () => {
      actions.click();
      showMpError('');
      mpView = 'join';
      renderMpModal();
    });
  }

  function renderRewards() {
    const d = save.data;
    const grid = $('daily-login-grid');
    const canClaim = save.canClaimDailyLogin();
    const nextIdx = d.dailyLogin.streak % DAILY_REWARDS.length;
    grid.innerHTML = DAILY_REWARDS.map((r, i) => {
      const cls = i < d.dailyLogin.streak && !canClaim ? 'claimed' : (i === nextIdx && canClaim ? 'next' : (i < nextIdx ? 'claimed' : ''));
      return `<div class="day-tile ${cls}">D${i + 1}<strong>★${r}</strong></div>`;
    }).join('');
    const claimBtn = $('btn-claim-daily');
    claimBtn.disabled = !canClaim;
    claimBtn.textContent = canClaim ? `CLAIM DAY ${nextIdx + 1} (★ ${DAILY_REWARDS[nextIdx]})` : 'ALREADY CLAIMED TODAY';

    const mList = $('daily-mission-list');
    mList.innerHTML = d.dailyMissions.map((m) => {
      const ready = m.progress >= m.target && !m.claimed;
      return `<div class="row-card ${m.claimed ? 'done' : ''}">
        <div><strong>${m.label}</strong><small>${Math.min(m.target, m.progress)} / ${m.target} · Reward ★ ${m.reward}</small></div>
        <button type="button" class="upg-btn" data-claim-m="${m.id}" ${!ready ? 'disabled' : ''}>${m.claimed ? 'DONE' : ready ? 'CLAIM' : '...'}</button>
      </div>`;
    }).join('');
    mList.querySelectorAll('[data-claim-m]').forEach((b) => {
      b.addEventListener('click', () => {
        const res = save.claimDailyMission(b.dataset.claimM);
        if (res.ok) {
          actions.purchase();
          showGlobalToast(`Mission complete! +★${res.reward}`);
          renderRewards();
          refreshMenuHeader();
        }
      });
    });
  }

  function renderProfile() {
    const d = save.data;
    $('profile-stats-grid').innerHTML = [
      ['LEVEL', `LV ${d.level}`],
      ['COINS', `★ ${d.coins.toLocaleString()}`],
      ['TOTAL RACES', d.totalRaces],
      ['DRAG WINS', d.raceWins],
      ['DISTANCE', `${(d.totalDistanceM / 1000).toFixed(1)} km`],
      ['TOP SPEED', `${d.bestSpeedKmh} km/h`],
      ['BEST SCORE', d.bestScore.toLocaleString()],
      ['BEST 1/4 MI', d.bestDragTimeSec > 0 ? `${d.bestDragTimeSec.toFixed(2)}s` : '—'],
      ['CARS OWNED', `${d.unlockedCars.length} / ${CAR_CATALOG.length}`],
      ['MAPS OWNED', `${d.unlockedMaps.length} / ${MAP_CATALOG.length}`],
    ].map(([k, v]) => `<div class="result-tile"><span>${k}</span><strong>${v}</strong></div>`).join('');

    $('profile-ach-list').innerHTML = ACHIEVEMENTS.map((a) => {
      const got = d.achievements.includes(a.id);
      return `<div class="row-card ${got ? 'done' : ''}"><div><strong>${got ? '🏆 ' : '🔒 '}${a.label}</strong><small>${a.desc}</small></div><span class="${got ? 'owned-tag' : 'price-tag'}">${got ? 'UNLOCKED' : `★ ${a.reward}`}</span></div>`;
    }).join('');
  }

  function syncSettingsUI() {
    const s = save.data.settings;
    document.querySelectorAll('[data-graphics]').forEach((b) => b.classList.toggle('active', b.dataset.graphics === s.graphics));
    $('slider-master').value = String(Math.round(s.masterVolume * 100));
    $('slider-sfx').value = String(Math.round(s.sfxVolume * 100));
    $('slider-music').value = String(Math.round(s.musicVolume * 100));
    $('val-master').textContent = `${Math.round(s.masterVolume * 100)}%`;
    $('val-sfx').textContent = `${Math.round(s.sfxVolume * 100)}%`;
    $('val-music').textContent = `${Math.round(s.musicVolume * 100)}%`;
    $('btn-settings-mute').textContent = s.muted ? 'Sound: MUTED' : 'Sound: ON';
    $('btn-hud-mute').innerHTML = s.muted ? '🔇' : '🔊';
  }

  function bindHoldButton(id, field) {
    const el = $(id);
    if (!el) return;
    const ptrs = new Set();
    const down = (e) => {
      e.preventDefault();
      ptrs.add(e.pointerId);
      try { el.setPointerCapture(e.pointerId); } catch {}
      el.classList.add('pressed');
      getInputState().touch[field] = true;
    };
    const up = (e) => {
      e.preventDefault();
      ptrs.delete(e.pointerId);
      if (ptrs.size === 0) {
        el.classList.remove('pressed');
        getInputState().touch[field] = false;
      }
    };
    el.addEventListener('pointerdown', down);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
    el.addEventListener('lostpointercapture', up);
    el.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  // Bind Endless & Drag touch controls
  bindHoldButton('btn-left', 'left');
  bindHoldButton('btn-right', 'right');
  bindHoldButton('btn-accel', 'accel');
  bindHoldButton('btn-brake', 'brake');
  bindHoldButton('btn-nitro', 'nitro');
  bindHoldButton('btn-drag-gas', 'accel');
  bindHoldButton('btn-drag-nitro', 'nitro');

  $('btn-drag-up')?.addEventListener('pointerdown', (e) => { e.preventDefault(); actions.shiftUp(); });
  $('btn-drag-down')?.addEventListener('pointerdown', (e) => { e.preventDefault(); actions.shiftDown(); });

  // Bind Main Menu navigation (Normal Race, Drag, Friends & MP, Garage, Collection, Customize, Maps, Career, Rewards, Settings)
  $('btn-mode-endless')?.addEventListener('click', () => { actions.click(); actions.startEndless(); });
  $('btn-mode-career')?.addEventListener('click', () => { actions.click(); renderCareer(); screens.career.classList.remove('hidden'); });
  $('btn-mode-drag')?.addEventListener('click', () => { actions.click(); screens.dragSetup.classList.remove('hidden'); });
  $('btn-mode-mp')?.addEventListener('click', () => { actions.click(); mpView = 'main'; mpErrorMsg = ''; mp.connect(); renderMpModal(); screens.mp.classList.remove('hidden'); });
  $('btn-open-rewards-nav')?.addEventListener('click', () => { actions.click(); renderRewards(); screens.rewards.classList.remove('hidden'); });
  $('btn-mp-close')?.addEventListener('click', () => { actions.click(); mpErrorMsg = ''; screens.mp.classList.add('hidden'); });
  $('btn-open-garage')?.addEventListener('click', () => { actions.click(); previewCarId = save.data.selectedCarId; actions.openGarage(); });
  $('btn-open-workshop')?.addEventListener('click', () => { actions.click(); actions.openWorkshop(); });
  $('btn-open-maps')?.addEventListener('click', () => { actions.click(); previewMapId = save.data.selectedMapId; actions.openMaps(); });
  $('btn-open-collection')?.addEventListener('click', () => { actions.click(); renderProfile(); screens.profile.classList.remove('hidden'); });
  $('btn-open-profile')?.addEventListener('click', () => { actions.click(); renderProfile(); screens.profile.classList.remove('hidden'); });
  $('btn-open-rewards')?.addEventListener('click', () => { actions.click(); renderRewards(); screens.rewards.classList.remove('hidden'); });
  $('btn-menu-settings')?.addEventListener('click', () => { actions.click(); returnToPauseFromSettings = false; syncSettingsUI(); screens.settings.classList.remove('hidden'); });

  // Back buttons & sub-screens
  $('btn-garage-back')?.addEventListener('click', () => { actions.click(); actions.goMenu(); });
  $('btn-garage-custom')?.addEventListener('click', () => { actions.click(); if (save.isCarUnlocked(previewCarId)) { save.selectCar(previewCarId); actions.openWorkshop(); } });
  $('btn-garage-action')?.addEventListener('click', () => {
    const car = getCarById(previewCarId);
    if (save.isCarUnlocked(car.id)) {
      actions.click();
      save.selectCar(car.id);
      actions.previewCar(car.id);
      renderGarage();
      showGlobalToast(`Selected ${car.brand} ${car.model}`);
    } else {
      actions.click();
      openConfirm(
        `BUY ${car.brand.toUpperCase()} ${car.model.toUpperCase()}`,
        `Unlock for ★ ${car.price.toLocaleString()} coins? Balance: ★ ${save.data.coins.toLocaleString()}`,
        `BUY ★ ${car.price.toLocaleString()}`,
        () => {
          const res = save.buyCar(car.id);
          if (res.ok) {
            actions.purchase();
            showGlobalToast(`Unlocked ${car.brand} ${car.model}!`);
            actions.previewCar(car.id);
            renderGarage();
          } else {
            showGlobalToast(res.reason || 'Not enough coins');
          }
        }
      );
    }
  });

  $('btn-workshop-back')?.addEventListener('click', () => { actions.click(); previewCarId = save.data.selectedCarId; actions.openGarage(); });
  document.querySelectorAll('[data-wtab]').forEach((b) => b.addEventListener('click', () => { actions.click(); activeWorkshopTab = b.dataset.wtab; renderWorkshop(); }));
  document.querySelectorAll('[data-cam-view]').forEach((b) => b.addEventListener('click', () => { actions.click(); actions.setShowroomView(b.dataset.camView); }));

  $('btn-maps-back')?.addEventListener('click', () => { actions.click(); actions.restoreMap(); actions.goMenu(); });
  $('btn-map-drive')?.addEventListener('click', () => { actions.click(); if (save.isMapUnlocked(previewMapId)) { save.selectMap(previewMapId); actions.startEndless(); } });
  $('btn-map-action')?.addEventListener('click', () => {
    const map = getMapById(previewMapId);
    if (save.isMapUnlocked(map.id)) {
      actions.click();
      save.selectMap(map.id);
      renderMaps();
      showGlobalToast(`Map selected: ${map.name}`);
    } else {
      actions.click();
      openConfirm(
        `UNLOCK ${map.name.toUpperCase()}`,
        `Unlock ${map.name} for ★ ${map.price.toLocaleString()} coins?`,
        `UNLOCK ★ ${map.price.toLocaleString()}`,
        () => {
          const res = save.buyMap(map.id);
          if (res.ok) {
            actions.purchase();
            actions.previewMap(map.id);
            renderMaps();
            showGlobalToast(`Unlocked ${map.name}!`);
          } else {
            showGlobalToast(res.reason || 'Not enough coins');
          }
        }
      );
    }
  });

  // Drag setup modal
  document.querySelectorAll('[data-drag-dist]').forEach((b) => b.addEventListener('click', () => {
    actions.click();
    dragDistance = b.dataset.dragDist;
    document.querySelectorAll('[data-drag-dist]').forEach((x) => x.classList.toggle('active', x === b));
  }));
  document.querySelectorAll('[data-drag-diff]').forEach((b) => b.addEventListener('click', () => {
    actions.click();
    dragDifficulty = b.dataset.dragDiff;
    document.querySelectorAll('[data-drag-diff]').forEach((x) => x.classList.toggle('active', x === b));
  }));
  $('btn-drag-start')?.addEventListener('click', () => { actions.click(); actions.startDrag({ distanceMode: dragDistance, difficulty: dragDifficulty }); });
  $('btn-drag-cancel')?.addEventListener('click', () => { actions.click(); screens.dragSetup.classList.add('hidden'); });
  $('btn-career-close')?.addEventListener('click', () => { actions.click(); screens.career.classList.add('hidden'); });
  $('btn-rewards-close')?.addEventListener('click', () => { actions.click(); screens.rewards.classList.add('hidden'); refreshMenuHeader(); });
  $('btn-claim-daily')?.addEventListener('click', () => {
    const res = save.claimDailyLogin();
    if (res.ok) { actions.purchase(); showGlobalToast(`Day ${res.streak} Reward: +★${res.reward}!`); renderRewards(); refreshMenuHeader(); }
  });
  $('btn-profile-close')?.addEventListener('click', () => { actions.click(); screens.profile.classList.add('hidden'); });
  $('btn-confirm-yes')?.addEventListener('click', () => { screens.confirm.classList.add('hidden'); const cb = confirmCallback; confirmCallback = null; if (cb) cb(); });
  $('btn-confirm-no')?.addEventListener('click', () => { actions.click(); confirmCallback = null; screens.confirm.classList.add('hidden'); });

  // Gameplay HUD & Pause / Results
  $('btn-pause')?.addEventListener('click', () => { actions.click(); actions.pause(); });
  $('btn-drag-pause')?.addEventListener('click', () => { actions.click(); actions.pause(); });
  $('btn-hud-mute')?.addEventListener('click', () => { actions.toggleMute(); syncSettingsUI(); });
  $('btn-resume')?.addEventListener('click', () => { actions.click(); actions.resume(); });
  $('btn-pause-restart')?.addEventListener('click', () => { actions.click(); actions.restart(); });
  $('btn-pause-settings')?.addEventListener('click', () => { actions.click(); returnToPauseFromSettings = true; screens.pause.classList.add('hidden'); syncSettingsUI(); screens.settings.classList.remove('hidden'); });
  $('btn-pause-menu')?.addEventListener('click', () => { actions.click(); actions.goMenu(); });
  $('btn-play-again')?.addEventListener('click', () => { actions.click(); actions.restart(); });
  $('btn-go-menu')?.addEventListener('click', () => { actions.click(); actions.goMenu(); });

  // Settings controls
  document.querySelectorAll('[data-graphics]').forEach((b) => b.addEventListener('click', () => {
    actions.click();
    actions.updateSettings({ graphics: b.dataset.graphics });
    syncSettingsUI();
  }));
  const bindSlider = (id, key, lblId) => {
    $(id)?.addEventListener('input', (e) => {
      const val = Number(e.target.value) / 100;
      $(lblId).textContent = `${Math.round(val * 100)}%`;
      actions.updateSettings({ [key]: val });
    });
  };
  bindSlider('slider-master', 'masterVolume', 'val-master');
  bindSlider('slider-sfx', 'sfxVolume', 'val-sfx');
  bindSlider('slider-music', 'musicVolume', 'val-music');
  $('btn-settings-mute')?.addEventListener('click', () => { actions.toggleMute(); syncSettingsUI(); });
  $('btn-settings-close')?.addEventListener('click', () => {
    actions.click();
    screens.settings.classList.add('hidden');
    if (returnToPauseFromSettings) screens.pause.classList.remove('hidden');
  });

  syncSettingsUI();

  return {
    showGlobalToast,
    syncSettingsUI,
    renderMpModal,
    showMpError,
    openMpModal() { hideAllScreens(); renderMpModal(); screens.mp.classList.remove('hidden'); },
    hideMpModal() { screens.mp.classList.add('hidden'); },
    get isSettingsOpen() {
      return !screens.settings.classList.contains('hidden');
    },
    closeSettings() {
      screens.settings.classList.add('hidden');
      if (returnToPauseFromSettings) screens.pause.classList.remove('hidden');
    },
    showMenu() { hideAllScreens(); refreshMenuHeader(); screens.menu.classList.remove('hidden'); },
    showGarage() { hideAllScreens(); renderGarage(); screens.garage.classList.remove('hidden'); },
    showWorkshop() { hideAllScreens(); renderWorkshop(); screens.workshop.classList.remove('hidden'); },
    showMaps() { hideAllScreens(); renderMaps(); screens.maps.classList.remove('hidden'); },
    showEndlessHUD() { hideAllScreens(); syncSettingsUI(); screens.endlessHud.classList.remove('hidden'); },
    showDragHUD() { hideAllScreens(); screens.dragHud.classList.remove('hidden'); },
    showPaused() { screens.pause.classList.remove('hidden'); },
    hidePaused() { screens.pause.classList.add('hidden'); },
    showResults({ title, subtitle, isNewBest, stats, isWin = false, primaryLabel = 'PLAY AGAIN', secondaryLabel = 'MAIN MENU' }) {
      hideAllScreens();
      $('go-title').textContent = title;
      $('go-title').classList.toggle('crash-title', !isWin);
      $('go-subtitle').textContent = subtitle || '';
      $('go-new-best').classList.toggle('hidden', !isNewBest);
      $('go-stats-grid').innerHTML = stats.map(([k, v]) => `<div class="result-tile"><span>${k}</span><strong>${v}</strong></div>`).join('');
      $('btn-play-again').textContent = primaryLabel;
      $('btn-go-menu').textContent = secondaryLabel;
      screens.gameover.classList.remove('hidden');
    },
    updateEndlessHUD({ score, distanceKm, coins, speedKmh, maxKmh, nitro }) {
      $('hud-score').textContent = Math.floor(score).toLocaleString();
      $('hud-distance').textContent = `${distanceKm.toFixed(2)} km`;
      $('hud-coins').textContent = coins.toLocaleString();
      $('hud-speed-value').textContent = String(Math.round(speedKmh));
      $('hud-nitro-fill').style.width = `${Math.round(nitro * 100)}%`;
      const ratio = Math.max(0, Math.min(1, speedKmh / maxKmh));
      hudSpeedArc.style.strokeDashoffset = `${ARC_TOTAL * (1 - ratio)}`;
      hudSpeedArc.style.stroke = ratio > 0.82 ? '#ff4d4d' : ratio > 0.55 ? '#ff9f43' : '#3ee6b8';
      $('hud-gear').textContent = `G${Math.min(7, Math.max(1, 1 + Math.floor(ratio * 6)))}`;
    },
    updateDragHUD(t) {
      $('drag-time').textContent = `${t.raceTimer.toFixed(2)}s`;
      $('drag-speed').textContent = `${Math.round(t.speedKmh)} km/h`;
      $('drag-p-bar').style.width = `${(t.playerProgress * 100).toFixed(1)}%`;
      $('drag-ai-bar').style.width = `${(t.aiProgress * 100).toFixed(1)}%`;
      $('drag-countdown').textContent = t.countdownDisplay;
      $('drag-shift-flash').textContent = t.shiftFlash;
      $('drag-gear').textContent = `G${t.gear}/${t.maxGears}`;
      $('drag-rpm-fill').style.width = `${Math.round(t.rpm * 100)}%`;
      $('drag-nitro-fill').style.width = `${Math.round(t.nitro * 100)}%`;
    },
    showToast(text, kind = 'cyan') {
      const el = $('hud-toast');
      if (!el) return;
      el.textContent = text;
      el.className = `hud-toast show toast-${kind}`;
      if (toastTimer) clearTimeout(toastTimer);
      toastTimer = setTimeout(() => { el.className = 'hud-toast'; }, 950);
    },
    clearTouchPressed() {
      document.querySelectorAll('.drive-btn.pressed').forEach((el) => el.classList.remove('pressed'));
    },
  };
}
