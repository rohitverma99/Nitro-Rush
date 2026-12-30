// ============================================================================
// audio.js — Procedural Web Audio Engine (Zero External Audio Downloads!)
// Engine harmonics, turbo accel, brake screech, coin chimes, near-miss whoosh,
// collision crunch, UI clicks & an upbeat synthwave sunset music loop.
// ============================================================================

export function createAudioEngine(initialSettings) {
  let ctx = null;
  let masterGain = null;
  let sfxGain = null;
  let musicGain = null;
  let noiseBuffer = null;

  // Engine continuous nodes
  let engineRunning = false;
  let engOsc1 = null;
  let engOsc2 = null;
  let engSub = null;
  let engFilter = null;
  let engGain = null;
  let turboOsc = null;
  let turboGain = null;

  // Brake screech continuous node
  let brakeSource = null;
  let brakeFilter = null;
  let brakeGain = null;

  // Rain ambience continuous node (reuses shared noiseBuffer)
  let rainSource = null;
  let rainFilter = null;
  let rainGain = null;

  // Synthwave music scheduler state
  let musicTimer = null;
  let musicStep = 0;
  let isMusicActive = false;

  // Engine profile harmonics so Komo Zip sounds distinct from V8 Alpenhaus KR-8 / V12 Drakkar V12 / W16 Kronos W16!
  const ENGINE_PROFILES = {
    i4:     { base: 68,  ratio: 2.0,  type1: 'sawtooth', type2: 'triangle', filtBase: 360, q: 2.0 },
    v6:     { base: 60,  ratio: 1.5,  type1: 'sawtooth', type2: 'sawtooth', filtBase: 340, q: 2.4 },
    v8:     { base: 46,  ratio: 2.0,  type1: 'sawtooth', type2: 'square',   filtBase: 280, q: 2.6 },
    v10:    { base: 74,  ratio: 2.5,  type1: 'sawtooth', type2: 'sawtooth', filtBase: 420, q: 3.0 },
    v12:    { base: 86,  ratio: 3.0,  type1: 'sawtooth', type2: 'triangle', filtBase: 460, q: 3.2 },
    w16:    { base: 52,  ratio: 2.0,  type1: 'sawtooth', type2: 'sawtooth', filtBase: 380, q: 2.8 },
    hybrid: { base: 72,  ratio: 1.99, type1: 'sawtooth', type2: 'sine',     filtBase: 410, q: 2.5 },
  };
  let activeProfile = ENGINE_PROFILES.i4;

  let settings = { ...initialSettings };

  function ensureContext() {
    if (ctx) {
      if (ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }
      return true;
    }

    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return false;

    try {
      ctx = new AudioCtx();
      masterGain = ctx.createGain();
      sfxGain = ctx.createGain();
      musicGain = ctx.createGain();

      sfxGain.connect(masterGain);
      musicGain.connect(masterGain);
      masterGain.connect(ctx.destination);

      // Shared white-noise buffer for screech, whoosh, crash & hi-hats
      const sr = ctx.sampleRate;
      noiseBuffer = ctx.createBuffer(1, sr * 1.5, sr);
      const data = noiseBuffer.getChannelData(0);
      for (let i = 0; i < data.length; i++) {
        data[i] = Math.random() * 2 - 1;
      }

      applyVolumes();
      initContinuousNodes();
      startMusicLoop();
      return true;
    } catch {
      return false;
    }
  }

  function applyVolumes() {
    if (!ctx || !masterGain) return;
    const now = ctx.currentTime;
    const masterTarget = settings.muted ? 0 : settings.masterVolume;
    masterGain.gain.setTargetAtTime(masterTarget, now, 0.04);
    sfxGain.gain.setTargetAtTime(settings.sfxVolume, now, 0.04);
    musicGain.gain.setTargetAtTime(isMusicActive ? settings.musicVolume : 0, now, 0.14);
  }

  function initContinuousNodes() {
    // Rich sports-car dual oscillator + sub harmonic engine
    engOsc1 = ctx.createOscillator();
    engOsc2 = ctx.createOscillator();
    engSub = ctx.createOscillator();
    engFilter = ctx.createBiquadFilter();
    engGain = ctx.createGain();

    engOsc1.type = 'sawtooth';
    engOsc2.type = 'triangle';
    engSub.type = 'sine';
    engOsc1.frequency.value = 62;
    engOsc2.frequency.value = 124;
    engSub.frequency.value = 31;

    engFilter.type = 'lowpass';
    engFilter.frequency.value = 340;
    engFilter.Q.value = 2.2;
    engGain.gain.value = 0;

    engOsc1.connect(engFilter);
    engOsc2.connect(engFilter);
    engSub.connect(engFilter);
    engFilter.connect(engGain);
    engGain.connect(sfxGain);

    engOsc1.start();
    engOsc2.start();
    engSub.start();

    // Subtle turbo spool whine during acceleration
    turboOsc = ctx.createOscillator();
    turboGain = ctx.createGain();
    turboOsc.type = 'sine';
    turboOsc.frequency.value = 520;
    turboGain.gain.value = 0;
    turboOsc.connect(turboGain);
    turboGain.connect(sfxGain);
    turboOsc.start();

    // Looped band-pass noise for brake / tire screech
    brakeSource = ctx.createBufferSource();
    brakeSource.buffer = noiseBuffer;
    brakeSource.loop = true;
    brakeFilter = ctx.createBiquadFilter();
    brakeFilter.type = 'bandpass';
    brakeFilter.frequency.value = 1550;
    brakeFilter.Q.value = 5.5;
    brakeGain = ctx.createGain();
    brakeGain.gain.value = 0;
    brakeSource.connect(brakeFilter);
    brakeFilter.connect(brakeGain);
    brakeGain.connect(sfxGain);
    brakeSource.start();

    // Soft filtered rain patter loop
    rainSource = ctx.createBufferSource();
    rainSource.buffer = noiseBuffer;
    rainSource.loop = true;
    rainFilter = ctx.createBiquadFilter();
    rainFilter.type = 'bandpass';
    rainFilter.frequency.value = 1850;
    rainFilter.Q.value = 0.6;
    rainGain = ctx.createGain();
    rainGain.gain.value = 0;
    rainSource.connect(rainFilter);
    rainFilter.connect(rainGain);
    rainGain.connect(sfxGain);
    rainSource.start();
  }

  // Upbeat golden-hour synthwave chord progression (Am - F - C - G)
  const BASS_ROOTS = [55.0, 43.65, 65.41, 49.0]; // A1, F1, C2, G1
  const ARP_NOTES = [
    [220, 261.63, 329.63, 440],
    [174.61, 220, 261.63, 349.23],
    [196, 261.63, 329.63, 392],
    [196, 246.94, 293.66, 392],
  ];

  function triggerMusicStep() {
    if (!ctx || ctx.state !== 'running' || !isMusicActive || settings.muted || settings.musicVolume <= 0.01) {
      return;
    }

    const now = ctx.currentTime;
    const bar = Math.floor(musicStep / 8) % 4;
    const stepInBar = musicStep % 8;

    // 1. Warm pulsing eighth-note synth bass
    const bassOsc = ctx.createOscillator();
    const bassFilt = ctx.createBiquadFilter();
    const bassG = ctx.createGain();
    bassOsc.type = 'sawtooth';
    bassOsc.frequency.value = BASS_ROOTS[bar] * (stepInBar % 2 === 1 ? 2 : 1);
    bassFilt.type = 'lowpass';
    bassFilt.frequency.setValueAtTime(480, now);
    bassFilt.frequency.exponentialRampToValueAtTime(160, now + 0.19);
    bassG.gain.setValueAtTime(0.001, now);
    bassG.gain.linearRampToValueAtTime(0.18, now + 0.015);
    bassG.gain.exponentialRampToValueAtTime(0.001, now + 0.21);
    bassOsc.connect(bassFilt);
    bassFilt.connect(bassG);
    bassG.connect(musicGain);
    bassOsc.start(now);
    bassOsc.stop(now + 0.23);

    // 2. Soft shimmering sunset arpeggio
    const arpFreq = ARP_NOTES[bar][stepInBar % 4];
    const arpOsc = ctx.createOscillator();
    const arpG = ctx.createGain();
    arpOsc.type = 'triangle';
    arpOsc.frequency.value = arpFreq * (stepInBar >= 4 ? 2 : 1);
    arpG.gain.setValueAtTime(0.001, now);
    arpG.gain.linearRampToValueAtTime(0.065, now + 0.02);
    arpG.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
    arpOsc.connect(arpG);
    arpG.connect(musicGain);
    arpOsc.start(now);
    arpOsc.stop(now + 0.28);

    // 3. Punchy subtle electronic kick on beats 0 & 4
    if (stepInBar === 0 || stepInBar === 4) {
      const kickOsc = ctx.createOscillator();
      const kickG = ctx.createGain();
      kickOsc.type = 'sine';
      kickOsc.frequency.setValueAtTime(132, now);
      kickOsc.frequency.exponentialRampToValueAtTime(42, now + 0.12);
      kickG.gain.setValueAtTime(0.28, now);
      kickG.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
      kickOsc.connect(kickG);
      kickG.connect(musicGain);
      kickOsc.start(now);
      kickOsc.stop(now + 0.2);
    }

    // 4. Crisp off-beat hi-hat tick
    if (stepInBar % 2 === 1 && noiseBuffer) {
      const hat = ctx.createBufferSource();
      hat.buffer = noiseBuffer;
      const hf = ctx.createBiquadFilter();
      hf.type = 'highpass';
      hf.frequency.value = 7200;
      const hg = ctx.createGain();
      hg.gain.setValueAtTime(0.045, now);
      hg.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
      hat.connect(hf);
      hf.connect(hg);
      hg.connect(musicGain);
      hat.start(now);
      hat.stop(now + 0.065);
    }

    musicStep = (musicStep + 1) % 32;
  }

  function startMusicLoop() {
    if (musicTimer) return;
    // 120 BPM eighth notes = 250ms per step
    musicTimer = setInterval(triggerMusicStep, 250);
  }

  return {
    unlock() {
      ensureContext();
    },

    updateSettings(newSettings) {
      settings = { ...newSettings };
      applyVolumes();
    },

    setMusicActive(active) {
      isMusicActive = active;
      applyVolumes();
    },

    setRainIntensity(intensity) {
      if (!ctx || !rainGain) return;
      const clamped = Math.max(0, Math.min(1, Number(intensity) || 0));
      const now = ctx.currentTime;
      rainGain.gain.setTargetAtTime(clamped * 0.085, now, 0.25);
      rainFilter.frequency.setTargetAtTime(1400 + clamped * 950, now, 0.25);
    },

    setEngineProfile(profileId) {
      activeProfile = ENGINE_PROFILES[profileId] || ENGINE_PROFILES.i4;
      if (engOsc1 && engOsc2) {
        engOsc1.type = activeProfile.type1;
        engOsc2.type = activeProfile.type2;
        engFilter.Q.value = activeProfile.q;
      }
    },

    updateDriveAudio({ active, speedRatio, accelerating, braking, steeringHard, nitro = false, rpmOverride = null }) {
      if (!ctx || !engGain) return;
      const now = ctx.currentTime;
      engineRunning = active;

      if (!active) {
        engGain.gain.setTargetAtTime(0, now, 0.12);
        turboGain.gain.setTargetAtTime(0, now, 0.08);
        brakeGain.gain.setTargetAtTime(0, now, 0.06);
        return;
      }

      const gear = Math.min(6, 1 + Math.floor(speedRatio * 5.2));
      const gearBase = (gear - 1) / 5.2;
      const revInGear = rpmOverride !== null
        ? rpmOverride
        : Math.min(1, Math.max(0, (speedRatio - gearBase) / (1 / 5.2)));
      const baseFreq = activeProfile.base + speedRatio * 96 + revInGear * 58 + (accelerating ? 14 : 0) + (nitro ? 24 : 0);

      engOsc1.frequency.setTargetAtTime(baseFreq, now, 0.05);
      engOsc2.frequency.setTargetAtTime(baseFreq * activeProfile.ratio, now, 0.05);
      engSub.frequency.setTargetAtTime(baseFreq * 0.5, now, 0.06);
      engFilter.frequency.setTargetAtTime(activeProfile.filtBase + speedRatio * 940 + (accelerating ? 420 : 0) + (nitro ? 320 : 0), now, 0.06);
      engGain.gain.setTargetAtTime(0.08 + speedRatio * 0.065 + (accelerating ? 0.035 : 0), now, 0.06);

      const turboTarget = (accelerating && speedRatio > 0.15) || nitro ? 0.025 + speedRatio * 0.035 + (nitro ? 0.03 : 0) : 0;
      turboOsc.frequency.setTargetAtTime(480 + speedRatio * 1200 + (nitro ? 420 : 0), now, 0.08);
      turboGain.gain.setTargetAtTime(turboTarget, now, 0.07);

      const screechAmount =
        braking && speedRatio > 0.18 ? 0.082 * speedRatio :
        steeringHard && speedRatio > 0.65 ? 0.032 : 0;
      brakeGain.gain.setTargetAtTime(screechAmount, now, 0.04);
    },

    playCountdownBeep(kind = 'beep') {
      if (!ensureContext()) return;
      const now = ctx.currentTime;
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = kind === 'go' ? 'sawtooth' : 'sine';
      o.frequency.setValueAtTime(kind === 'go' ? 880 : 440, now);
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(kind === 'go' ? 0.22 : 0.16, now + 0.01);
      g.gain.exponentialRampToValueAtTime(0.001, now + (kind === 'go' ? 0.36 : 0.18));
      o.connect(g);
      g.connect(sfxGain);
      o.start(now);
      o.stop(now + 0.4);
    },

    playShift(perfect = false) {
      if (!ensureContext()) return;
      const now = ctx.currentTime;
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = 'triangle';
      o.frequency.setValueAtTime(perfect ? 740 : 280, now);
      o.frequency.exponentialRampToValueAtTime(perfect ? 1180 : 120, now + 0.11);
      g.gain.setValueAtTime(perfect ? 0.2 : 0.12, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
      o.connect(g);
      g.connect(sfxGain);
      o.start(now);
      o.stop(now + 0.15);
    },

    playPurchase() {
      if (!ensureContext()) return;
      const now = ctx.currentTime;
      [659.25, 880, 1174.66].forEach((freq, i) => {
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.type = 'triangle';
        const t = now + i * 0.065;
        o.frequency.setValueAtTime(freq, t);
        g.gain.setValueAtTime(0.001, t);
        g.gain.linearRampToValueAtTime(0.18, t + 0.01);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
        o.connect(g);
        g.connect(sfxGain);
        o.start(t);
        o.stop(t + 0.26);
      });
    },

    playClick() {
      if (!ensureContext()) return;
      const now = ctx.currentTime;
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = 'triangle';
      o.frequency.setValueAtTime(620, now);
      o.frequency.exponentialRampToValueAtTime(340, now + 0.06);
      g.gain.setValueAtTime(0.14, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.065);
      o.connect(g);
      g.connect(sfxGain);
      o.start(now);
      o.stop(now + 0.07);
    },

    playCoin() {
      if (!ensureContext()) return;
      const now = ctx.currentTime;
      const notes = [880, 1318.5];
      notes.forEach((freq, idx) => {
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.type = 'sine';
        const t = now + idx * 0.055;
        o.frequency.setValueAtTime(freq, t);
        g.gain.setValueAtTime(0.001, t);
        g.gain.linearRampToValueAtTime(0.16, t + 0.01);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
        o.connect(g);
        g.connect(sfxGain);
        o.start(t);
        o.stop(t + 0.24);
      });
    },

    playNearMiss() {
      if (!ensureContext() || !noiseBuffer) return;
      const now = ctx.currentTime;
      const src = ctx.createBufferSource();
      src.buffer = noiseBuffer;
      const f = ctx.createBiquadFilter();
      f.type = 'bandpass';
      f.Q.value = 2.4;
      f.frequency.setValueAtTime(1200, now);
      f.frequency.exponentialRampToValueAtTime(280, now + 0.28);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.22, now + 0.06);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.30);
      src.connect(f);
      f.connect(g);
      g.connect(sfxGain);
      src.start(now);
      src.stop(now + 0.32);
    },

    playCrash() {
      if (!ensureContext()) return;
      const now = ctx.currentTime;

      // Deep sub-bass impact thud
      const sub = ctx.createOscillator();
      const sg = ctx.createGain();
      sub.type = 'sine';
      sub.frequency.setValueAtTime(140, now);
      sub.frequency.exponentialRampToValueAtTime(28, now + 0.38);
      sg.gain.setValueAtTime(0.55, now);
      sg.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
      sub.connect(sg);
      sg.connect(sfxGain);
      sub.start(now);
      sub.stop(now + 0.48);

      // Layered metallic crunch noise
      if (noiseBuffer) {
        const n = ctx.createBufferSource();
        n.buffer = noiseBuffer;
        const filt = ctx.createBiquadFilter();
        filt.type = 'lowpass';
        filt.frequency.setValueAtTime(2800, now);
        filt.frequency.exponentialRampToValueAtTime(320, now + 0.55);
        const ng = ctx.createGain();
        ng.gain.setValueAtTime(0.42, now);
        ng.gain.exponentialRampToValueAtTime(0.001, now + 0.62);
        n.connect(filt);
        filt.connect(ng);
        ng.connect(sfxGain);
        n.start(now);
        n.stop(now + 0.65);
      }
    },

    dispose() {
      if (musicTimer) {
        clearInterval(musicTimer);
        musicTimer = null;
      }
      if (ctx) {
        ctx.close().catch(() => {});
        ctx = null;
      }
    },

    get isRunning() {
      return engineRunning;
    },
  };
}
