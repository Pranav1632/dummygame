/* audio.js — every sound is synthesised with Web Audio (no files): thuds, squeaks, boings, sparks,
   a stamp, an intercom crackle, and one bad elevator-music loop. */
(function () {
  'use strict';
  const DP = (window.DP = window.DP || {});
  const S = (DP.audio = {});
  let ctx = null, master = null, sfxBus = null, musicBus = null, noiseBuf = null;
  let muted = false, musicWanted = false, musicTimer = null, nextT = 0, step = 0;
  const hums = {};

  S.init = function () {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try { ctx = new AC(); } catch (e) { ctx = null; return; }
    master = ctx.createGain(); master.gain.value = muted ? 0 : 0.9;
    const comp = ctx.createDynamicsCompressor(); // glues layered impacts together so crashes hit hard without clipping
    comp.threshold.value = -16; comp.knee.value = 12; comp.ratio.value = 6; comp.attack.value = 0.003; comp.release.value = 0.18;
    master.connect(comp); comp.connect(ctx.destination);
    sfxBus = ctx.createGain(); sfxBus.gain.value = 0.85; sfxBus.connect(master);
    musicBus = ctx.createGain(); musicBus.gain.value = 0.13; musicBus.connect(master);
    const len = ctx.sampleRate;
    noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    if (musicWanted) S.musicStart();
  };
  S.setMuted = function (m) {
    muted = !!m;
    if (master) master.gain.setTargetAtTime(muted ? 0 : 0.9, ctx.currentTime, 0.02);
  };
  S.isMuted = () => muted;

  function tone(f0, dur, o) {
    if (!ctx || muted) return;
    o = o || {};
    const t = ctx.currentTime + (o.delay || 0);
    const osc = ctx.createOscillator(), g = ctx.createGain();
    osc.type = o.type || 'sine';
    osc.frequency.setValueAtTime(f0, t);
    if (o.to) osc.frequency.exponentialRampToValueAtTime(Math.max(20, o.to), t + dur);
    if (o.vib) { const l = ctx.createOscillator(), lg = ctx.createGain(); l.frequency.value = o.vib; lg.gain.value = f0 * 0.06; l.connect(lg); lg.connect(osc.frequency); l.start(t); l.stop(t + dur + 0.05); }
    const v = o.vol == null ? 0.3 : o.vol;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(v, t + (o.att || 0.006));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g); g.connect(o.bus || sfxBus);
    osc.start(t); osc.stop(t + dur + 0.05);
  }
  function noise(dur, o) {
    if (!ctx || muted || !noiseBuf) return;
    o = o || {};
    const t = ctx.currentTime + (o.delay || 0);
    const src = ctx.createBufferSource(); src.buffer = noiseBuf; src.loop = true;
    const f = ctx.createBiquadFilter(); f.type = o.filter || 'lowpass';
    f.frequency.setValueAtTime(o.freq || 1000, t);
    if (o.to) f.frequency.exponentialRampToValueAtTime(Math.max(40, o.to), t + dur);
    f.Q.value = o.q || 0.8;
    const g = ctx.createGain(), v = o.vol == null ? 0.3 : o.vol;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(v, t + (o.att || 0.004));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f); f.connect(g); g.connect(sfxBus);
    src.start(t, Math.random() * 0.5); src.stop(t + dur + 0.05);
  }

  const R = (a, b) => a + Math.random() * (b - a);
  // reusable building blocks for layered cartoon impacts
  const thump = (v, d) => { tone(R(105, 135), 0.3, { to: 30, vol: 0.75 * v, delay: d || 0 }); noise(0.16, { freq: 700, to: 90, vol: 0.5 * v, delay: d || 0 }); };
  const crack = (v, d) => noise(0.035, { freq: 3800, filter: 'highpass', vol: 0.38 * v, delay: d || 0 });
  const debris = (n, d0, span) => { for (let i = 0; i < n; i++) tone(R(1100, 2600), 0.05, { to: R(700, 1500), type: 'triangle', vol: R(0.05, 0.11), delay: d0 + Math.random() * span }); };

  const FX = {
    jump: () => tone(R(290, 320), 0.14, { to: R(600, 680), type: 'triangle', vol: 0.18 }),
    land: () => { noise(0.07, { freq: 500, vol: 0.22 }); tone(R(100, 120), 0.09, { to: 55, vol: 0.24 }); },
    step: () => noise(0.03, { freq: R(600, 800), vol: 0.05 }),
    thud: () => { thump(0.9); crack(0.4); },
    squeak: () => tone(R(850, 950), 0.1, { to: R(1600, 1800), type: 'triangle', vol: 0.18 }),
    boing: () => { tone(190, 0.5, { to: 150, vol: 0.34, vib: 18 }); tone(380, 0.4, { to: 300, vol: 0.12, vib: 22, type: 'triangle' }); },
    bounce: () => { tone(R(250, 280), 0.22, { to: R(470, 520), vol: 0.22, type: 'triangle', vib: 24 }); noise(0.04, { freq: 900, vol: 0.1 }); },
    spark: () => { for (let i = 0; i < 6; i++) noise(0.05, { freq: 3500 + i * 400, filter: 'highpass', vol: 0.18, delay: i * 0.035 }); },
    tink: () => tone(R(1500, 2300), 0.1, { to: R(1100, 1500), type: 'triangle', vol: 0.13 }),
    clonk: () => { tone(R(260, 330), 0.12, { to: 110, type: 'square', vol: 0.12 }); tone(R(150, 190), 0.14, { to: 60, vol: 0.3 }); noise(0.05, { freq: 900, vol: 0.18 }); },

    /* ----- generic death body: every death gets this under its own sting ----- */
    impact: () => { thump(1); crack(0.8); tone(R(300, 380), 0.06, { to: 90, type: 'square', vol: 0.14 }); },
    slowmo: () => { tone(70, 0.45, { to: 38, vol: 0.5 }); tone(70, 0.4, { to: 36, vol: 0.4, delay: 0.17 }); noise(0.5, { freq: 900, to: 120, filter: 'bandpass', q: 1, vol: 0.18 }); },
    respawn: () => { tone(260, 0.14, { to: 980, type: 'triangle', vol: 0.2 }); noise(0.07, { freq: 2200, filter: 'bandpass', q: 2, vol: 0.14 }); tone(1320, 0.1, { vol: 0.12, delay: 0.12 }); thump(0.35, 0.16); },
    wah: () => { [311, 294, 277].forEach((f, i) => tone(f, 0.22, { type: 'sawtooth', vol: 0.09, vib: 7, delay: i * 0.22 })); tone(262, 0.7, { to: 175, type: 'sawtooth', vol: 0.1, vib: 9, delay: 0.66 }); },
    kazoo: () => { [523, 494, 440, 392].forEach((f, i) => { tone(f, 0.12, { type: 'sawtooth', vol: 0.08, vib: 30, delay: i * 0.11 }); }); },
    whistle: () => tone(1700, 0.5, { to: 260, vol: 0.14, vib: 6 }),

    /* ----- one signature sound per death ----- */
    zap: () => {
      tone(60, 0.55, { type: 'sawtooth', vol: 0.28, vib: 45 });
      for (let i = 0; i < 14; i++) tone(R(180, 1500), 0.04, { type: 'square', vol: 0.11, delay: i * 0.03 });
      for (let i = 0; i < 9; i++) noise(0.04, { freq: 2600, filter: 'highpass', vol: 0.24, delay: i * 0.05 });
      tone(900, 0.45, { to: 45, type: 'sawtooth', vol: 0.14, delay: 0.42 }); // power-down
    },
    saw: () => {
      noise(0.38, { freq: 3600, to: 900, filter: 'bandpass', q: 6, vol: 0.5 });
      tone(1250, 0.35, { to: 420, type: 'sawtooth', vol: 0.18 });
      noise(0.14, { freq: 600, vol: 0.45, delay: 0.18 }); tone(R(880, 940), 0.5, { type: 'triangle', vol: 0.14, delay: 0.26 }); crack(0.6, 0.18);
    },
    splat: () => {
      thump(1.1); noise(0.32, { freq: 800, to: 90, vol: 0.62 }); tone(420, 0.26, { to: 110, type: 'square', vol: 0.1, delay: 0.06 });
      tone(900, 0.3, { to: 140, vol: 0.12, delay: 0.1 }); noise(0.12, { freq: 400, vol: 0.3, delay: 0.3 });
    },
    cannon: () => { tone(90, 0.55, { to: 26, vol: 0.62 }); noise(0.45, { freq: 1000, to: 140, vol: 0.55 }); crack(0.7); },
    cannonhit: () => { thump(1.2); crack(0.9); tone(210, 0.22, { to: 70, type: 'square', vol: 0.2 }); debris(7, 0.08, 0.55); },
    fire: () => {
      noise(0.55, { freq: 2200, filter: 'highpass', vol: 0.34 }); noise(0.5, { freq: 320, vol: 0.28 });
      for (let i = 0; i < 7; i++) noise(0.03, { freq: 4200, filter: 'highpass', vol: 0.2, delay: 0.1 + i * R(0.05, 0.1) });
      tone(900, 0.7, { to: 180, vol: 0.1, delay: 0.3, vib: 5 });
    },
    crunch: () => {
      for (let i = 0; i < 5; i++) noise(0.09, { freq: 1700 - i * 220, to: 250, vol: 0.45, delay: i * 0.07 });
      tone(55, 0.5, { type: 'sawtooth', vol: 0.2, vib: 14 });
      [220, 330, 262].forEach((f, i) => tone(f, 0.1, { type: 'square', vol: 0.1, delay: 0.04 + i * 0.09 }));
      tone(R(1900, 2300), 0.18, { type: 'triangle', vol: 0.12, delay: 0.42 }); // the lone shoe landing
    },
    stretch: () => { tone(160, 0.5, { to: 1400, vol: 0.3, vib: 20 }); tone(320, 0.45, { to: 2200, vol: 0.1, type: 'triangle', vib: 26 }); noise(0.05, { freq: 4000, filter: 'highpass', vol: 0.3, delay: 0.5 }); },
    fall: () => { tone(1600, 0.32, { to: 240, vol: 0.16, vib: 6 }); thump(1.3, 0.3); crack(0.8, 0.3); noise(0.3, { freq: 1500, to: 120, vol: 0.5, delay: 0.3 }); thump(0.5, 0.62); thump(0.3, 0.86); debris(8, 0.35, 0.8); },
    inflate: () => { for (let i = 0; i < 4; i++) tone(300 + i * 160, 0.12, { to: 420 + i * 200, type: 'triangle', vol: 0.18, delay: i * 0.08 }); noise(0.35, { freq: 2800, filter: 'highpass', vol: 0.09 }); },
    balloonpop: () => { noise(0.07, { freq: 1500, filter: 'bandpass', q: 1.5, vol: 0.7 }); crack(0.9); tone(650, 0.08, { to: 90, vol: 0.4 }); tone(420, 0.45, { to: 70, type: 'sawtooth', vol: 0.12, vib: 35, delay: 0.1 }); debris(5, 0.15, 0.4); },
    shred: () => { for (let i = 0; i < 9; i++) noise(0.07, { freq: 3300, filter: 'highpass', vol: 0.3, delay: i * 0.045 }); tone(90, 0.5, { to: 260, type: 'sawtooth', vol: 0.18, vib: 42 }); noise(0.4, { freq: 800, vol: 0.3 }); debris(5, 0.2, 0.4); },
    poke: () => { noise(0.05, { freq: 1500, filter: 'bandpass', q: 1.5, vol: 0.5 }); crack(0.5); [0, 0.1, 0.2].forEach((d, i) => tone(1500 - i * 220, 0.12, { to: 800 - i * 100, type: 'triangle', vol: 0.15, delay: 0.04 + d })); noise(0.45, { freq: 3800, filter: 'highpass', vol: 0.09, delay: 0.1 }); },
    cork: () => { noise(0.06, { freq: 1300, filter: 'bandpass', q: 1.6, vol: 0.65 }); tone(700, 0.08, { to: 150, vol: 0.4 }); tone(380, 0.5, { to: 1000, vol: 0.22, vib: 14, delay: 0.08 }); tone(1000, 0.3, { to: 300, vol: 0.18, vib: 14, delay: 0.5 }); },
    pop: () => { noise(0.06, { freq: 1500, filter: 'bandpass', q: 1.5, vol: 0.5 }); tone(600, 0.07, { to: 100, vol: 0.35 }); },
    whoosh: () => noise(0.28, { freq: 300, to: 2400, filter: 'bandpass', q: 1.2, vol: 0.28 }),

    stamp: () => { tone(120, 0.14, { to: 45, vol: 0.45 }); noise(0.08, { freq: 700, vol: 0.35 }); },
    paper: () => noise(0.18, { freq: 700, to: 2600, filter: 'bandpass', q: 0.8, vol: 0.14 }),
    click: () => noise(0.025, { freq: 2400, filter: 'highpass', vol: 0.18 }),
    type: () => noise(0.014, { freq: 1800 + Math.random() * 1500, filter: 'highpass', vol: 0.07 }),
    intercom: () => { noise(0.09, { freq: 1800, filter: 'bandpass', q: 2, vol: 0.22 }); noise(0.05, { freq: 2600, filter: 'bandpass', q: 2, vol: 0.18, delay: 0.11 }); tone(980, 0.05, { type: 'square', vol: 0.05, delay: 0.06 }); },
    ding: () => { tone(1320, 0.7, { vol: 0.22 }); tone(1760, 0.8, { vol: 0.16, delay: 0.14 }); },
    beep: () => tone(880, 0.08, { type: 'square', vol: 0.1 }),
    error: () => { tone(220, 0.14, { type: 'square', vol: 0.12 }); tone(165, 0.22, { type: 'square', vol: 0.12, delay: 0.14 }); },
    pass: () => { [392, 440, 392, 330].forEach((f, i) => tone(f, 0.16, { type: 'triangle', vol: 0.2, delay: i * 0.13 })); },
    crash: () => {
      noise(1.1, { freq: 2500, to: 80, vol: 0.85 }); tone(62, 0.9, { to: 20, vol: 0.8 }); tone(220, 0.5, { to: 90, type: 'square', vol: 0.16, delay: 0.05 });
      thump(1.2, 0.02); crack(1); [330, 247, 185].forEach((f, i) => tone(f, 0.5, { type: 'triangle', vol: 0.14, delay: 0.08 + i * 0.12 })); debris(14, 0.15, 1.2); thump(0.5, 0.5);
    },
    clunk: () => { tone(160, 0.12, { to: 70, type: 'square', vol: 0.2 }); noise(0.06, { freq: 500, vol: 0.25 }); },
    rattle: () => { for (let i = 0; i < 4; i++) noise(0.03, { freq: 900, vol: 0.18, delay: i * 0.05 }); },
    chute: () => tone(700, 0.4, { to: 120, type: 'triangle', vol: 0.18 }),
  };
  S.define = function (name, fn) { FX[name] = fn; };  // audio2.js adds the new traps' sounds through these
  S.kit = { tone: tone, noise: noise, R: R, thump: thump, crack: crack, debris: debris };
  const THROTTLE = { tink: 55, clonk: 90, step: 90, land: 60, type: 18, click: 30, spark: 80, thud: 120 };
  S.throttle = THROTTLE;
  const lastAt = {};

  S.sfx = function (name) {
    const f = FX[name]; if (!f || !ctx) return;
    const th = THROTTLE[name];
    if (th) { const now = performance.now(); if (now - (lastAt[name] || 0) < th) return; lastAt[name] = now; }
    f();
  };

  // Sustained machinery (saw, belts, fans): level 0..1 sets the loudness; created on first use.
  const HUMS = {
    saw: { type: 'sawtooth', f: 150, lp: 1400, v: 0.06 },
    fan: { type: 'sawtooth', f: 60, lp: 500, v: 0.07 },
    belt: { type: 'square', f: 48, lp: 300, v: 0.045 },
    grind: { type: 'sawtooth', f: 38, lp: 420, v: 0.07 },
  };
  S.humDefs = HUMS;
  S.hum = function (name, level, pitch) {
    if (!ctx) return;
    let h = hums[name];
    if (!h) {
      const d = HUMS[name]; if (!d) return;
      const o = ctx.createOscillator(), f = ctx.createBiquadFilter(), g = ctx.createGain();
      o.type = d.type; o.frequency.value = d.f; f.type = 'lowpass'; f.frequency.value = d.lp; g.gain.value = 0;
      o.connect(f); f.connect(g); g.connect(sfxBus); o.start();
      h = hums[name] = { o: o, g: g, d: d };
    }
    const v = muted ? 0 : h.d.v * Math.max(0, Math.min(1, level));
    h.g.gain.setTargetAtTime(v, ctx.currentTime, 0.05);
    if (pitch) h.o.frequency.setTargetAtTime(h.d.f * pitch, ctx.currentTime, 0.05);
  };
  S.humsOff = function () { for (const k in hums) hums[k].g.gain.setTargetAtTime(0, ctx.currentTime, 0.03); };

  /* ---- elevator music: maj7 / min7 chords, a lazy bass, and a wandering melody that is just a bit off ---- */
  const CHORDS = [[48, [64, 67, 71, 74]], [45, [64, 67, 69, 72]], [50, [65, 69, 72, 76]], [43, [65, 67, 71, 74]]];
  const MEL = [76, 0, 79, 0, 78, 76, 0, 74, 72, 0, 74, 0, 76, 0, 0, 0, 77, 0, 76, 74, 72, 0, 74, 0, 71, 0, 0, 72, 74, 0, 0, 0];
  const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
  const BEAT = 60 / 92 / 2; // eighth note
  function note(m, t, dur, vol, type) {
    for (let d = -1; d <= 1; d += 2) {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = type || 'triangle'; o.frequency.value = mtof(m); o.detune.value = d * 7;
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g); g.connect(musicBus); o.start(t); o.stop(t + dur + 0.05);
    }
  }
  function sched() {
    if (!ctx) return;
    while (nextT < ctx.currentTime + 0.3) {
      const bar = Math.floor(step / 8) % 4, k = step % 8, ch = CHORDS[bar];
      if (k === 0 || k === 5) note(ch[0], nextT, BEAT * 3.4, 0.5, 'sine');
      if (k === 2 || k === 3 || k === 6) ch[1].forEach((m, i) => note(m - 12, nextT + i * 0.012, BEAT * 1.5, 0.11));
      const mm = MEL[step % MEL.length];
      if (mm) note(mm, nextT, BEAT * 1.8, 0.16, 'sine');
      nextT += BEAT; step++;
    }
  }
  S.musicStart = function () {
    musicWanted = true;
    if (!ctx || musicTimer) return;
    nextT = ctx.currentTime + 0.1; step = 0;
    musicTimer = setInterval(sched, 90);
  };
  S.musicStop = function () { musicWanted = false; if (musicTimer) { clearInterval(musicTimer); musicTimer = null; } };
  S.musicDuck = function (d) { if (musicBus) musicBus.gain.setTargetAtTime(d ? 0.05 : 0.13, ctx.currentTime, 0.1); };
})();
