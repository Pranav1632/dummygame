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
    master = ctx.createGain(); master.gain.value = muted ? 0 : 0.9; master.connect(ctx.destination);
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

  const FX = {
    jump: () => tone(300, 0.14, { to: 620, type: 'triangle', vol: 0.18 }),
    land: () => { noise(0.07, { freq: 500, vol: 0.2 }); tone(110, 0.08, { to: 60, vol: 0.2 }); },
    step: () => noise(0.03, { freq: 700, vol: 0.05 }),
    thud: () => { tone(130, 0.18, { to: 45, vol: 0.4 }); noise(0.12, { freq: 380, vol: 0.3 }); },
    squeak: () => tone(900, 0.1, { to: 1700, type: 'triangle', vol: 0.18 }),
    boing: () => tone(190, 0.45, { to: 150, vol: 0.34, vib: 18 }),
    bounce: () => tone(260, 0.2, { to: 480, vol: 0.2, type: 'triangle', vib: 24 }),
    spark: () => { for (let i = 0; i < 5; i++) noise(0.05, { freq: 3500 + i * 400, filter: 'highpass', vol: 0.18, delay: i * 0.035 }); },
    zap: () => { tone(70, 0.5, { type: 'sawtooth', vol: 0.25, vib: 40 }); for (let i = 0; i < 8; i++) noise(0.04, { freq: 2500, filter: 'highpass', vol: 0.22, delay: i * 0.05 }); },
    saw: () => { noise(0.35, { freq: 2500, to: 600, filter: 'bandpass', q: 3, vol: 0.4 }); tone(260, 0.3, { to: 120, type: 'sawtooth', vol: 0.2 }); },
    pop: () => { noise(0.06, { freq: 1500, filter: 'bandpass', q: 1.5, vol: 0.5 }); tone(600, 0.07, { to: 100, vol: 0.35 }); },
    splat: () => { noise(0.22, { freq: 900, to: 200, vol: 0.5 }); tone(200, 0.2, { to: 60, vol: 0.35 }); },
    crunch: () => { for (let i = 0; i < 4; i++) noise(0.07, { freq: 1600 - i * 200, vol: 0.4, delay: i * 0.07 }); tone(90, 0.3, { to: 50, type: 'square', vol: 0.15 }); },
    whoosh: () => noise(0.28, { freq: 300, to: 2400, filter: 'bandpass', q: 1.2, vol: 0.28 }),
    cannon: () => { tone(90, 0.5, { to: 28, vol: 0.55 }); noise(0.4, { freq: 900, to: 150, vol: 0.5 }); },
    fire: () => { noise(0.7, { freq: 2200, filter: 'highpass', vol: 0.3 }); noise(0.5, { freq: 300, vol: 0.2 }); },
    stretch: () => { tone(160, 0.45, { to: 1100, vol: 0.28, vib: 22 }); },
    inflate: () => tone(260, 0.5, { to: 1300, type: 'triangle', vol: 0.2, vib: 16 }),
    shred: () => { for (let i = 0; i < 5; i++) noise(0.08, { freq: 3200, filter: 'highpass', vol: 0.3, delay: i * 0.05 }); noise(0.4, { freq: 800, vol: 0.3 }); },
    tink: () => tone(1800, 0.1, { to: 1400, type: 'triangle', vol: 0.14 }),
    stamp: () => { tone(120, 0.14, { to: 45, vol: 0.45 }); noise(0.08, { freq: 700, vol: 0.35 }); },
    paper: () => noise(0.18, { freq: 700, to: 2600, filter: 'bandpass', q: 0.8, vol: 0.14 }),
    click: () => noise(0.025, { freq: 2400, filter: 'highpass', vol: 0.18 }),
    type: () => noise(0.014, { freq: 1800 + Math.random() * 1500, filter: 'highpass', vol: 0.07 }),
    intercom: () => { noise(0.09, { freq: 1800, filter: 'bandpass', q: 2, vol: 0.22 }); noise(0.05, { freq: 2600, filter: 'bandpass', q: 2, vol: 0.18, delay: 0.11 }); tone(980, 0.05, { type: 'square', vol: 0.05, delay: 0.06 }); },
    ding: () => { tone(1320, 0.7, { vol: 0.22 }); tone(1760, 0.8, { vol: 0.16, delay: 0.14 }); },
    beep: () => tone(880, 0.08, { type: 'square', vol: 0.1 }),
    error: () => { tone(220, 0.14, { type: 'square', vol: 0.12 }); tone(165, 0.22, { type: 'square', vol: 0.12, delay: 0.14 }); },
    pass: () => { [392, 440, 392, 330].forEach((f, i) => tone(f, 0.16, { type: 'triangle', vol: 0.2, delay: i * 0.13 })); },
    wah: () => { tone(300, 0.3, { to: 240, type: 'sawtooth', vol: 0.14, vib: 8 }); tone(240, 0.5, { to: 150, type: 'sawtooth', vol: 0.14, vib: 8, delay: 0.3 }); },
    crash: () => { noise(0.9, { freq: 1800, to: 120, vol: 0.7 }); tone(70, 0.6, { to: 25, vol: 0.6 }); tone(220, 0.5, { to: 90, type: 'square', vol: 0.15, delay: 0.05 }); },
    clunk: () => { tone(160, 0.12, { to: 70, type: 'square', vol: 0.2 }); noise(0.06, { freq: 500, vol: 0.25 }); },
    rattle: () => { for (let i = 0; i < 4; i++) noise(0.03, { freq: 900, vol: 0.18, delay: i * 0.05 }); },
    chute: () => tone(700, 0.4, { to: 120, type: 'triangle', vol: 0.18 }),
  };
  S.sfx = function (name) { const f = FX[name]; if (f && ctx) f(); };

  // Sustained machinery (saw, belts, fans): level 0..1 sets the loudness; created on first use.
  const HUMS = {
    saw: { type: 'sawtooth', f: 150, lp: 1400, v: 0.06 },
    fan: { type: 'sawtooth', f: 60, lp: 500, v: 0.07 },
    belt: { type: 'square', f: 48, lp: 300, v: 0.045 },
    grind: { type: 'sawtooth', f: 38, lp: 420, v: 0.07 },
  };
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
