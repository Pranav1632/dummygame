/* audio2.js — the sounds for Zone 2's new traps: harpoon thwips and reel clatter, bomb fuses and whumps, the shredder's
   hungry rumble, ceiling lamps ticking. Same rule as audio.js: everything is synthesised, nothing is a file. */
(function () {
  'use strict';
  const DP = window.DP, S = DP.audio;
  const K = S.kit, tone = K.tone, noise = K.noise, R = K.R;
  Object.assign(S.throttle, { lamp: 70, tickb: 110, glint: 160, fuse: 120, reelc: 50, drone: 400, shredrev: 300, creak: 250, tickc: 120, chop: 90, jawsnap: 120, popspike: 120, trapopen: 150, arcc: 230, lockon: 200, lockclick: 150, ropegrab: 120, swish: 120, ropesnap: 150, ringpass: 120, whoosh: 120, hiss: 200, squelch: 160, ghostwail: 600, ghostnear: 400, slip: 200 });

  // sustained hums used by the new machinery
  Object.assign(S.humDefs, {
    drone: { type: 'square', f: 120, lp: 650, v: 0.035 },
    shred: { type: 'sawtooth', f: 46, lp: 360, v: 0.1 },
    reel: { type: 'sawtooth', f: 200, lp: 1200, v: 0.05 },
    whirr: { type: 'sawtooth', f: 95, lp: 720, v: 0.045 },
  });

  const FX = {
    // a small bright glint: the "something is about to happen" chime. Soft on purpose.
    glint: () => { tone(2600, 0.14, { vol: 0.07 }); tone(3500, 0.1, { vol: 0.05, delay: 0.05 }); },
    thwip: () => { noise(0.2, { freq: 500, to: 3600, filter: 'bandpass', q: 1.4, vol: 0.4 }); tone(950, 0.16, { to: 300, type: 'triangle', vol: 0.16 }); },
    thunk: () => { tone(150, 0.16, { to: 55, type: 'square', vol: 0.26 }); noise(0.08, { freq: 700, vol: 0.4 }); tone(R(1500, 1800), 0.12, { to: 900, type: 'triangle', vol: 0.08, delay: 0.03 }); },
    harpoonhit: () => { noise(0.07, { freq: 1700, filter: 'bandpass', q: 1.6, vol: 0.55 }); K.thump(0.8); tone(210, 0.2, { to: 70, type: 'square', vol: 0.2 }); tone(1200, 0.35, { to: 400, type: 'triangle', vol: 0.12, vib: 40, delay: 0.05 }); },
    reelc: () => { noise(0.02, { freq: 2400, filter: 'highpass', vol: 0.16 }); tone(R(380, 520), 0.03, { type: 'square', vol: 0.05 }); },
    hook: () => { K.thump(0.7); noise(0.1, { freq: 1500, filter: 'bandpass', q: 1.5, vol: 0.4 }); tone(300, 0.3, { to: 800, type: 'sawtooth', vol: 0.1, vib: 30 }); },
    lamp: () => { noise(0.012, { freq: 3200, filter: 'highpass', vol: 0.08 }); tone(R(1750, 1900), 0.03, { type: 'square', vol: 0.02 }); },

    // bombs: a fizzing fuse, a countdown tick, a muffled whump, a proper boom
    fuse: () => noise(0.22, { freq: 4800, filter: 'highpass', vol: 0.07 }),
    tickb: () => { tone(1250, 0.05, { type: 'square', vol: 0.09 }); tone(625, 0.07, { vol: 0.08 }); },
    bayopen: () => { tone(660, 0.07, { type: 'square', vol: 0.08 }); tone(990, 0.09, { type: 'square', vol: 0.08, delay: 0.09 }); },
    bombdrop: () => tone(1500, 0.5, { to: 420, vol: 0.1, vib: 5 }),
    bomblands: () => { tone(R(900, 1100), 0.08, { to: 500, type: 'triangle', vol: 0.12 }); K.thump(0.3); },
    whump: () => { tone(80, 0.4, { to: 28, vol: 0.55 }); noise(0.3, { freq: 380, to: 80, vol: 0.45 }); },
    boom: () => {
      noise(0.14, { freq: 5200, filter: 'highpass', vol: 0.3 });
      tone(78, 0.8, { to: 22, vol: 0.85 }); noise(0.7, { freq: 1100, to: 70, vol: 0.75 });
      tone(200, 0.3, { to: 60, type: 'square', vol: 0.16, delay: 0.03 });
      K.thump(1.1, 0.02); K.crack(0.9); K.debris(10, 0.12, 0.8);
      tone(R(500, 560), 0.9, { to: 300, type: 'sawtooth', vol: 0.06, vib: 8, delay: 0.35 }); // ringing ears
    },

    // shredder: clatter + a hungry rev; and the lamps/slams in the silent room
    shredrev: () => { tone(60, 0.32, { to: 140, type: 'sawtooth', vol: 0.14, vib: 30 }); for (let i = 0; i < 5; i++) noise(0.04, { freq: 3000, filter: 'highpass', vol: 0.12, delay: i * 0.05 }); },
    slam: () => { K.thump(1); K.crack(0.7); tone(R(120, 140), 0.25, { to: 45, type: 'square', vol: 0.22 }); },
    creak: () => tone(R(88, 96), 0.28, { to: 64, type: 'sawtooth', vol: 0.06, vib: 11 }),
    sparkle: () => { [1568, 2093, 2637].forEach((f, i) => tone(f, 0.18, { vol: 0.09, delay: i * 0.07 })); },
    landed: () => { tone(520, 0.1, { type: 'triangle', vol: 0.14 }); tone(780, 0.14, { type: 'triangle', vol: 0.14, delay: 0.09 }); },

    // Zone 3: the blades, the jaw, the trophy, and the very quiet tells of the hidden traps
    chop: () => { noise(0.05, { freq: 2600, filter: 'highpass', vol: 0.5 }); K.thump(0.8); K.crack(0.55); tone(R(900, 1100), 0.12, { to: 300, type: 'sawtooth', vol: 0.12 }); },
    jawsnap: () => { K.thump(1); K.crack(0.85); tone(180, 0.14, { to: 60, type: 'square', vol: 0.25 }); tone(1400, 0.05, { type: 'square', vol: 0.1, delay: 0.02 }); tone(900, 0.05, { type: 'square', vol: 0.1, delay: 0.06 }); },
    dong: () => { tone(196, 1.2, { vol: 0.38 }); tone(392, 0.9, { vol: 0.16, delay: 0.01 }); tone(587, 0.6, { vol: 0.09 }); K.thump(1.2); },
    trapopen: () => { tone(140, 0.18, { to: 50, type: 'square', vol: 0.22 }); noise(0.12, { freq: 900, vol: 0.3 }); K.thump(0.55); },
    arrowhit: () => { noise(0.05, { freq: 2100, filter: 'bandpass', q: 1.6, vol: 0.5 }); K.thump(0.6); tone(260, 0.14, { to: 90, type: 'square', vol: 0.18 }); tone(1700, 0.25, { to: 900, type: 'triangle', vol: 0.1, vib: 35, delay: 0.03 }); },
    popspike: () => { noise(0.04, { freq: 3000, filter: 'highpass', vol: 0.4 }); tone(R(500, 600), 0.08, { to: 200, type: 'square', vol: 0.2 }); K.thump(0.45); },
    tickc: () => { tone(R(1900, 2100), 0.02, { type: 'square', vol: 0.055 }); noise(0.012, { freq: 3800, filter: 'highpass', vol: 0.05 }); },
    // Zone 4: rings, lock-on, rope
    ringpass: () => { [880, 1320, 1760].forEach((f, i) => tone(f, 0.14, { type: 'triangle', vol: 0.1, delay: i * 0.05 })); noise(0.12, { freq: 4200, filter: 'highpass', vol: 0.1 }); },
    arcc: () => { noise(0.05, { freq: R(2400, 3600), filter: 'bandpass', q: 2, vol: 0.05 }); tone(R(1400, 2000), 0.03, { type: 'square', vol: 0.02 }); },
    lockon: () => { tone(880, 0.07, { type: 'square', vol: 0.09 }); tone(1320, 0.09, { type: 'square', vol: 0.09, delay: 0.1 }); },
    lockclick: () => { K.thump(0.3); tone(1760, 0.05, { type: 'square', vol: 0.12 }); noise(0.03, { freq: 4000, filter: 'highpass', vol: 0.14 }); },
    ropegrab: () => { K.thump(0.45); noise(0.09, { freq: 900, to: 300, filter: 'bandpass', q: 1.2, vol: 0.25 }); tone(220, 0.1, { to: 150, type: 'triangle', vol: 0.12 }); },
    swish: () => noise(0.22, { freq: 500, to: 2600, filter: 'bandpass', q: 0.9, vol: 0.2 }),
    ropesnap: () => { noise(0.04, { freq: 3400, filter: 'highpass', vol: 0.45 }); tone(R(300, 340), 0.18, { to: 90, type: 'sawtooth', vol: 0.16 }); K.thump(0.4); },
    whoosh: () => noise(0.3, { freq: 350, to: 1800, filter: 'bandpass', q: 0.7, vol: 0.18 }),
    hiss: () => noise(0.3, { freq: 5200, filter: 'highpass', vol: 0.12 }),
    squelch: () => { noise(0.1, { freq: 380, to: 120, filter: 'lowpass', q: 1, vol: 0.3 }); tone(R(150, 190), 0.12, { to: 70, type: 'sine', vol: 0.18 }); },
    ghostwail: () => { tone(520, 0.9, { to: 360, type: 'sine', vol: 0.11, vib: 14 }); tone(525, 0.9, { to: 372, type: 'triangle', vol: 0.05, vib: 11, delay: 0.04 }); },
    ghostnear: () => { tone(330, 0.3, { to: 250, type: 'sine', vol: 0.1, vib: 18 }); },
    slip: () => { noise(0.18, { freq: 3800, to: 1800, filter: 'bandpass', q: 3, vol: 0.07 }); },
    applause: () => { for (let i = 0; i < 6; i++) noise(0.3, { freq: R(1500, 3500), filter: 'bandpass', q: 0.7, vol: 0.09, delay: i * 0.09 }); },
  };
  Object.keys(FX).forEach((n) => S.define(n, FX[n]));
})();
