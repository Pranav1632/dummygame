/* deaths3.js — the new ways to die for Zone 3: fletched, trimmed, chewed by a doorframe, honoured. Still cartoons: stuffing, paper and
   bolts, no flashes. Every death here also has lines of its own in DEATH_LINES for the announcer. */
(function () {
  'use strict';
  const DP = window.DP, G = DP.game, C = DP.C, FX = G.fx, DEATH = G.DEATH;

  Object.assign(DP.DEATHS, {
    arrow: { label: 'Fletched and filed', cause: 'Unlicensed target practice', funny: 9, noun: 'arrows', same: 'the same turret' },
    cut: { label: 'Trimmed to standard size', cause: 'Paper-cutter incident', funny: 10, noun: 'blades', same: 'the same blade' },
    jaw: { label: 'Chewed by a doorframe', cause: 'Premature door entry', funny: 10, noun: 'doorframe', same: 'the same door' },
    trophy: { label: 'Honoured, then flattened', cause: 'Excessive recognition', funny: 10, noun: 'trophy', same: 'the same trophy' },
  });
  Object.assign(DP.DEATH_LINES, {
    arrow: ['Bullseye. You were the bullseye.', 'Fletched. A fine feathered finish.', 'The turret does not miss. It does not even aim. It simply knows.', 'You are now a very large pincushion for a very small arrow.', 'Archery is just geometry with consequences.'],
    cut: ['Trimmed to standard size. Standard is smaller.', 'A clean edge. We pride ourselves on edges.', 'You have been cut to the chase.', 'Paper cuts are the least of your problems. Also, you are paper now.', 'Filed under: formerly one piece.'],
    jaw: ['The door was not hungry. It was just snappy.', 'Doorframe: one. Dummy: nil. Door: unharmed.', 'Chewed. Please swallow your pride.', 'The EXIT sign was not a promise. It was a mouth.', 'We said wait for green. The door said "mm, tasty".'],
    trophy: ['Employee of the Month. Now employee of the pavement.', 'Honoured. Briefly. Then flattened.', 'The trophy was heavy with meaning. And with metal.', 'Recognition has weight. About ninety kilos of it.', 'Congratulations. You have been awarded gravity.'],
  });

  // arrow through the middle: knocked back a few frames, then everything lets go
  DEATH.arrow = function (d) {
    const dx = d.info.dirx || 1;
    G.sfx('arrowhit'); G.word('TWANG!', d.cx, d.cy);
    G.addFx(d, 8, (t) => ({ ox: dx * t * 1.3, face: 'shocked', inAir: true, air: 0.1, run: 0, flail: 0.3, lean: dx * 0.25 }), () => {
      FX.explode(d, { vx: dx * 5, vy: -4, sx: 3, sy: 4, spin: 0.6 });
      FX.bits(d, { stuff: 12, conf: 10, bolt: 4, sp: 5, dir: dx > 0 ? 0 : Math.PI, arc: 1.4 });
      G.puff('star', d.cx, d.cy, 5, { sp: 5, s: 6, life: 30, g: 0.05 });
    });
  };

  // guillotine / rail blade / hunter: split down the middle, halves fall apart, paper confetti
  DEATH.cut = function (d) {
    G.sfx('chop'); G.word('SNIP!', d.cx, d.cy);
    const r = d.rng;
    FX.PART_LIST.forEach((pt) => {
      if (pt[0] === 'torso') return;
      const side = pt[1] < 0 ? -1 : pt[1] > 0 ? 1 : (r() > 0.5 ? 1 : -1);
      G.addPiece({ kind: pt[0], x: d.cx + pt[1] * d.f * 0.6, y: d.y + pt[2], vx: side * (2 + r() * 2.4), vy: -3 - r() * 4, a: r() - 0.5, va: side * (0.2 + r() * 0.3) });
    });
    G.addPiece({ kind: 'torsoTop', x: d.cx - 6, y: d.y - 32, vx: -2.8, vy: -6, a: -0.2, va: -0.3 });
    G.addPiece({ kind: 'torsoBot', x: d.cx + 6, y: d.y - 26, vx: 2.8, vy: -4, a: 0.2, va: 0.3 });
    FX.bits(d, { stuff: 14, conf: 34, bolt: 4, sp: 6 });
    G.puff('spark', d.cx, d.cy, 10, { sp: 7, s: 4, life: 22 });
  };

  // the doorframe snaps shut: squeezed thin, then a lot of bits
  DEATH.jaw = function (d) {
    G.sfx('jawsnap'); G.word('CHOMP!', d.cx, d.cy); G.rumble(10);
    G.addFx(d, 8, (t) => ({ sx: Math.max(0.14, 1 - t * 0.12), sy: 1 + t * 0.02, face: 'shocked', inAir: false }), () => {
      FX.explode(d, { vy: -5, sy: 5, sx: 6, spin: 0.8, bounce: 0.5 });
      FX.bits(d, { stuff: 18, conf: 14, bolt: 6, spring: 2, sp: 6 });
      G.puff('star', d.cx, d.cy, 6, { sp: 5, s: 6, life: 30, g: 0.05 });
    });
  };

  // the trophy: flat as a plaque, gold stars and confetti
  DEATH.trophy = function (d) {
    G.sfx('dong'); G.word('DING!', d.cx, d.cy - 20); G.rumble(14);
    G.addFx(d, 6, (t) => ({ sy: Math.max(0.08, 1 - t * 0.17), sx: 1 + t * 0.15, face: 'flat', inAir: false }), () => {
      G.addPiece({ kind: 'pancake', x: d.cx, y: d.y - 3.4, vx: 0, vy: 0, bounce: 0 });
      FX.bits(d, { stuff: 14, dir: 0, arc: 6.3, sp: 6, conf: 40 });
      G.puff('star', d.cx, d.y - 6, 10, { sp: 6, up: 3, s: 7, life: 40, g: 0.08 });
    });
  };
})();
