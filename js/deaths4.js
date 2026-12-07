/* deaths4.js — Zone 4's new ways to go: flash-fried by a fireball, and the rope that wasn't. Cartoon bits and confetti, no gore.
   Each also has lines of its own in DEATH_LINES for the announcer (short, tired, human). */
(function () {
  'use strict';
  const DP = window.DP, G = DP.game, C = DP.C, DEATH = G.DEATH, FX = G.fx;

  Object.assign(DP.DEATHS, {
    fireball: { label: 'Flash-fried, lightly', cause: 'Unlicensed contact with a fireball', funny: 8, noun: 'fireballs', same: 'the same fireball' },
    steam: { label: 'Steamed, not stirred', cause: 'Pressurised hospitality', funny: 8, noun: 'steam', same: 'the same pipe' },
    ghost: { label: 'Haunted, briefly', cause: 'Contact with a former colleague', funny: 10, noun: 'ghost', same: 'the same ghost' },
    rope: { label: 'Let down by a rope', cause: 'Rope-related incident', funny: 10, noun: 'rope', same: 'the same rope' },
  });
  Object.assign(DP.DEATH_LINES, {
    fireball: ['Flash-fried. Lightly. Medium-rare.', 'It was just a small fire. You were smaller.', 'Hot potato. You dropped it. Fast.', 'Glowing meant "about to turn". Not "about to hug".', 'Fireballs are loud about it. You listened to nothing.'],
    steam: ['Steamed. Gently. Like a dumpling.', 'The pipe had a rhythm. You ignored it.', 'Hissing means "maybe not yet".', 'A hot, damp surprise. You\'re welcome.'],
    ghost: ['Greg got you. Greg is very patient.', 'You stood still. Greg did not.', 'Boo. That\'s it. That\'s the whole attack.', 'He was always right behind you. Literally.', 'Never stop moving. Greg\'s whole thing.'],
    rope: ['The rope was tired. So are we.', 'Rope: one. Dummy: gravity.', 'It held. For a while. Like a promise.', 'You swung. Beautiful. Then you fell. Also beautiful.', 'Knots are a lot to ask of a rope.'],
  });

  // a fireball is a quick, tidy crisp: same burnt dummy, a different word
  DEATH.fireball = function (d) {
    DEATH.crisp(d);
    G.words.pop(); G.word('FWOOSH!', d.cx, d.cy);
  };

  // steam: scalded pink, the cartoon way, with a lot of white puffs
  DEATH.steam = function (d) {
    DEATH.crisp(d);
    G.words.pop(); G.word('PSSHHT!', d.cx, d.cy);
    G.puff('smoke', d.cx, d.cy, 8, { sp: 2, up: 2, s: 9, life: 60 });
  };

  // the rope let go (or never held): a long fall, with a bit of rope along for the ride
  DEATH.rope = function (d) {
    DEATH.fall(d);
    G.words.pop(); G.word('SNAP!', d.cx, d.cy - 40);
    G.puff('conf', d.cx, d.cy - 60, 10, { sp: 4, s: 3, life: 70, g: 0.12, c: C.cream });
  };

  // the ghost just says boo: the dummy goes stiff, pops into stuffing and cream confetti, and floats a bit of it upwards
  DEATH.ghost = function (d) {
    G.sfx('ghostnear'); G.word('BOO!', d.cx, d.cy - 10);
    G.addFx(d, 10, (t) => ({ face: 'shocked', inAir: false, run: 0, ox: Math.sin(t * 3) * 1.2 }), () => {
      FX.explode(d, { vy: -4, sy: 3, sx: 3, spin: 0.5, bounce: 0.35 });
      FX.bits(d, { stuff: 14, conf: 10, bolt: 3, sp: 4 });
      G.puff('conf', d.cx, d.cy, 8, { sp: 2, up: 3, s: 4, life: 70, g: -0.03, c: C.cream });
    });
  };
})();
