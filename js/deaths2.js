/* deaths2.js — the new ways to die for Zone 2: harpooned, blown up, shredded. Each is a cartoon, never gory:
   stuffing, bolts and confetti, no flashes (the reduced-flash setting only ever sees rings and sparks). */
(function () {
  'use strict';
  const DP = window.DP, G = DP.game, C = DP.C, A = DP.art, FX = G.fx, DEATH = G.DEATH;

  Object.assign(DP.DEATHS, {
    harpoon: { label: 'Harpooned, then filed', cause: 'Unlicensed fishing', funny: 9, noun: 'harpoon', same: 'the same harpoon' },
    bomb: { label: 'Delivered, then detonated', cause: 'Special delivery (unsigned)', funny: 10, noun: 'explosives', same: 'the same bomb' },
    shred: { label: 'Confidentially shredded', cause: 'Missing office hours', funny: 10, noun: 'shredder', same: 'the same shredder' },
  });
  Object.assign(DP.DEATH_LINES, {
    harpoon: ['Harpooned. We will call it a catch.', 'Pinned to the wall like a motivational poster.', 'Hook, line and dummy.', 'You are now our most popular exhibit.', 'Skewered. Please sign the guest book with your remaining hand.'],
    bomb: ['Special delivery. Signed for by your face.', 'Boom. The paperwork is also in pieces.', 'That was a surprise party. You were the surprise.', 'Explosive results. Literally. We checked.', 'Your replacement has already been unboxed.'],
    shred: ['Shredded for confidentiality.', 'You were sensitive material.', 'Office hours are over. For you, permanently.', 'Please do not feed the shredder. It does not need encouragement.', 'Recycled. Eventually. Into a nicer dummy.'],
  });

  // spear through the middle: Crash is dragged a few frames along the shaft, then everything lets go
  DEATH.harpoon = function (d) {
    const dx = d.info.dirx || 1, dy = d.info.diry || 0;
    G.sfx('harpoonhit'); G.word('THWUNK!', d.cx, d.cy);
    G.addFx(d, 9, (t) => ({ ox: dx * t * 1.7, oy: dy * t * 1.7, face: 'shocked', inAir: true, air: 0.1, run: 0, flail: 0.35, lean: dx * 0.2 }), () => {
      FX.explode(d, { vx: dx * 7, vy: dy * 7 - 3, sx: 3, sy: 4, spin: 0.7 });
      FX.bits(d, { stuff: 14, conf: 12, bolt: 5, sp: 6, dir: dx > 0 ? 0 : Math.PI, arc: 1.4 });
      G.puff('ash', d.cx, d.cy, 12, { sp: 5, s: 5, life: 40, g: 0.12, c: C.ink }); // ink splat
    });
  };

  // blast: pieces go everywhere, scorched; a growing ring instead of a flash
  DEATH.bomb = function (d) {
    const dx = d.info.dirx || 0;
    G.sfx('boom'); G.word('KABOOM!', d.cx, d.cy); G.rumble(14);
    FX.explode(d, { vx: dx * 5, vy: -6, sx: 11, sy: 6, st: 'charred', spin: 1.2, bounce: 0.5, face: 'dead' });
    FX.bits(d, { stuff: 22, conf: 20, bolt: 8, spring: 3, sp: 8 });
    G.puff('ring', d.cx, d.cy, 1, { s: 8, life: 18 }); G.parts[G.parts.length - 1].vx = 8;
    G.puff('smoke', d.cx, d.cy, 7, { sp: 2.4, up: 1, s: 7, life: 60 });
    G.puff('star', d.cx, d.cy, 6, { sp: 6, s: 7, life: 32, g: 0.05 });
    G.puff('ash', d.cx, d.cy, 16, { sp: 5, up: 2, s: 5, life: 70, g: 0.08, c: C.ink });
  };

  // fed through the shredder: Crash gets thin, then paper confetti and a lot of strips
  DEATH.shred = function (d) {
    G.sfx('shred'); G.word('SHREDDED!', d.cx, d.cy);
    const r = d.rng;
    G.addFx(d, 8, (t) => ({ sx: Math.max(0.12, 1 - t * 0.12), sy: 1 + t * 0.03, face: 'shocked', inAir: false, ox: 0 }), () => {
      FX.PART_LIST.forEach((pt) => {
        if (pt[0] === 'head') G.addPiece({ kind: 'head', x: d.cx, y: d.y + pt[2], vx: 3 * (r() - 0.5), vy: -8, a: 0, va: 0.4, face: 'worried', bounce: 0.5 });
        else for (let i = 0; i < 2; i++) G.addPiece({ kind: 'chip', x: d.cx + pt[1] * 0.5, y: d.y + pt[2], vx: (r() - 0.5) * 8, vy: -2 + r() * 4 - 4, a: r() * 6, va: (r() - 0.5) * 0.9, alt: r() > 0.6 });
      });
      FX.bits(d, { stuff: 8, conf: 60, bolt: 4, sp: 7 });
      G.puff('slash', d.cx, d.cy, 5, { sp: 4, s: 14, life: 40, g: 0.1 });
    });
  };
})();
