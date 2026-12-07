/* levels2.js — Zone 2, tests 11 to 15. Same level format as levels.js (id, name, rating, spawn, intro, hint, lines, build).
   Extra optional fields used here: doorX (deaths near the door get the "almost" lines), silent (no text, no announcer). */
(function () {
  'use strict';
  const DP = window.DP, C = DP.C, A = DP.art, E = DP.E;
  const FL = 430;
  const floor = (x, w, o) => E.solid(x, FL, w, 110, o);
  const ceil = (x, w, h) => E.solid(x, -40, w, 40 + h, { stripe: 'bottom', rivets: false });
  const L = DP.levels;

  /* 11 — Courtesy Notice. The sign is telling the truth. For once. */
  L.push({
    id: 11, name: 'Courtesy Notice', rating: 90, w: 960, spawn: { x: 80, y: FL }, doorX: 852, doorR: 190,
    intro: ['Courtesy notice: please don\'t jump.', 'We\'re being sincere. New for us.'],
    hint: 'The sign is not lying. Walk. Do not jump. The dotted line across the hallway is a tripwire for jumpers.',
    lines: {
      near_door: ['Walking. Obeying a sign. I\'m emotional.', 'Slowly, but you\'re doing it.'],
      death_harpoon: ['SEE? I TOLD YOU.', 'We said please. In writing. On a sign.', 'The sign was right. Shocking, I know.', 'Honesty\'s lonely. Ask the sign.', 'You jumped at "please". Real commitment.'],
      complete: ['You obeyed a sign. First time ever.', 'You didn\'t jump. The harpoon\'s devastated.', 'Sign says thanks. Harpoon says nothing.'],
    },
    build() {
      return [
        E.room({ ceil: 50, floor: FL }), ceil(0, 960, 50), floor(0, 960),
        E.solid(938, -40, 40, 600, { stripe: 'none', rivets: false }),
        E.sign(48, 104, 372, 78, ['PLEASE DO', 'NOT JUMP.'], { size: 34, fill: C.yellow, wobble: true }),
        E.sign(440, 128, 210, 40, ['COURTESY NOTICE No. 11'], { size: 16, fill: C.cream }),
        E.sign(540, 232, 236, 40, ['THANK YOU FOR NOT JUMPING.'], { size: 15, fill: C.cream, wobble: true }),
        E.hallHarpoon({ slotX: 924, laneY: 330, wireY: 352, wireX0: 470, wireX1: 800, speed: 56, stopX: 40 }),
        E.door(820, 330, 64, 100),
        E.trigger(700, (g) => g.say('near_door')),
      ];
    },
  });

  /* 12 — Office Hours. A shredder keeps appointments. Drop into the lit alcoves; the dark one is a lie. */
  L.push({
    id: 12, name: 'Office Hours', rating: 89, subTop: true, w: 1920, spawn: { x: 90, y: FL }, doorX: 1552, doorR: 220,
    intro: ['Office hours. Keep your appointment.', 'The shredder\'s expecting you. It\'s never busy.'],
    hint: 'Drop into a lit alcove before the shredder arrives, and wait through BOTH passes. Then hop to the next lit one. The dark alcove at the end is out of order.',
    lines: {
      hide: ['Hiding. Smart. Rude to the shredder.', 'A dummy under a shredder. Poster child.', 'Don\'t look up. It sees that.'],
      death_shred: ['Shredded. Confidentially.', 'You were sensitive material.', 'No hard feelings. Just teeth.', 'Hide first, then seek. In order.', 'Great confetti, though. Top quality.'],
      death_spikes: ['That alcove was closed. You moved in.', 'Closed for maintenance. You were the maintenance.', 'Hidden spikes. Like your common sense.'],
      complete: ['Not shredded today. Nice. Surprising.', 'Office hours survived. Mostly. Spiritually.', 'The shredder remembers you. Fondly. As confetti.'],
    },
    build(g) {
      const N = [480, 900, 1380], W = 84;
      const list = [
        E.room({ ceil: 50, floor: FL, w: 1920 }), ceil(0, 1920, 50),
        floor(0, N[0]), floor(N[0] + W, N[1] - N[0] - W), floor(N[1] + W, N[2] - N[1] - W), floor(N[2] + W, 1920 - N[2] - W),
        E.solid(1900, -40, 40, 600, { stripe: 'none', rivets: false }),
        E.niche(N[0], W, {}), E.niche(N[1], W, {}), E.niche(N[2], W, { dark: true, trap: true }),
        E.sign(40, 112, 300, 70, ['OFFICE HOURS', 'ALL APPOINTMENTS ARE MANDATORY'], { size: 22, fill: C.cream, wobble: true }),
        E.sign(1630, 232, 210, 50, ['NOTHING ELSE', 'TO SHRED. HONEST.'], { size: 18, fill: C.cream, wobble: true }),
        E.shredder({ x0: 450, x1: 1280, v: 4.4, delay: 100 }),
        E.door(1520, 330, 64, 100),
        { layer: 9, said: false, update(gg) { // a quiet moment under the shredder earns one line, once per attempt
          const p = gg.p;
          if (!this.said && p.alive && p.grounded && p.y > 440 && gg.t > 20) { this.said = true; gg.say('hide'); }
        } },
      ];
      return list;
    },
  });

  /* 13 — Special Delivery. A bomb is the only way across 410 pixels. Run toward the gap, not away from it. */
  L.push({
    id: 13, name: 'Special Delivery', rating: 88, w: 960, spawn: { x: 60, y: FL }, doorX: 922, doorR: 180,
    intro: ['Special delivery for Crash. Sign here.', 'Package arriving soon. Brace yourself.'],
    hint: 'Stand on the yellow pad. When the bomb lands, walk toward the gap and wait near the edge. The blast throws you across. Do not jump the gap yourself.',
    lines: {
      pad_down: ['Delivery requested. A drone\'s coming. Excited.', 'Signed. Sending a tiny flying coworker.'],
      bomb_drop: ['Package dropped. It\'s ticking. Happy ticking.', 'Your package is a bomb. I said special.'],
      thrown: ['Whee. I mean: delivery in progress.', 'Out for delivery. Very out.'],
      landed: ['Delivered. No signature. Hands are elsewhere.', 'Delivered. Card\'s on your doorstep.'],
      death_bomb: ['Special delivery. Signed with your face.', 'It was a bomb. I said special.', 'Running away was right. Wrong direction.', 'Return to sender. In pieces.', 'The bomb was just trying to help.'],
      death_fall: ['You jumped 410 pixels. Nice optimism.', 'The gap was real. Jumping was a hobby.'],
      complete: ['Mailed across a gap. Postal workers cheer.', 'Delivery done. Five stars, please. Please.'],
    },
    build() {
      const lit = (g) => g.p.alive && g.p.grounded && g.p.x > 745 && g.p.mode === 'walk';
      return [
        E.room({ ceil: 50, floor: FL }), ceil(0, 960, 50),
        floor(0, 330, { landOk: true }), floor(740, 220, { landOk: true }), E.pit(330, 410, FL),
        E.solid(-40, -40, 40, 600, { stripe: 'none', rivets: false }), E.solid(960, -40, 40, 600, { stripe: 'none', rivets: false }),
        E.sign(40, 112, 280, 62, ['SPECIAL DELIVERY', 'DEPT. OF LOGISTICS'], { size: 22, fill: C.cream, wobble: true }),
        E.sign(90, 304, 150, 42, ['SIGN HERE  v'], { size: 20, fill: C.yellow, wobble: true }),
        E.sign(428, 186, 270, 64, ['GAP: 410 PX', 'JUMPING NOT COVERED'], { size: 20, fill: C.cream, wobble: true }),
        E.sign(740, 126, 190, 46, ['EXIT AHEAD', '(BOMBS NOT INCLUDED)'], { size: 14, fill: C.cream }),
        E.delivery({ padX: 120, padW: 80, bombX: 160, floorY: FL, startX: 20, speed: 3.2, droneY: 112, fuse: 150, rKill: 48, rLaunch: 195, targetX: 786 }),
        E.plantedBomb(800, FL, { fuse: 110, rKill: 46, armWhen: lit, onLit: (g) => g.say('bombs_lit') }),
        E.plantedBomb(868, FL, { fuse: 70, rKill: 46, armWhen: lit }),
        E.door(892, 330, 64, 100),
      ];
    },
  });

  /* 14 — Fishing Trip. Something is aiming at where you stand. Stand elsewhere. */
  L.push({
    id: 14, name: 'Fishing Trip', rating: 87, subTop: true, w: 960, spawn: { x: 160, y: FL }, doorX: 892, doorR: 200,
    intro: ['Fishing trip. Keep moving. Nothing\'s fishing you.', 'Sign says no fishing. Different sign.'],
    hint: 'Keep moving: the ring marks where you stand now, and the spear lands there a second later. The spear fired from the wall sticks in the block and becomes a step. Use it quickly.',
    lines: {
      hooked: ['Hooked. Reeling in. This is normal.', 'Catch of the day. You.', 'Don\'t struggle. Wrong kind of line.'],
      plat: ['A harpoon in the wall. Decent step.', 'Fresh spear, free climbing. Terms apply.'],
      death_gears: ['Reeled in, ground up. Efficient trip.', 'Caught, cleaned, chewed. Best catch yet.', 'The line brings you home. Via gears.', 'Back to start. Scenic route. Gears.'],
      death_harpoon: ['Spear through the middle. As promised.', 'You jumped into a harpoon. It was there.', 'That was for the wall. You stood there.'],
      complete: ['You climbed a harpoon. We need that back.', 'Fishing trip done. You\'re the one that got away.'],
    },
    build() {
      const groundAt = (x) => (x < 580 ? FL : x < 660 ? 270 : 190);
      return [
        E.room({ ceil: 50, floor: FL }), ceil(0, 960, 50),
        floor(70, 510),
        E.solid(580, 270, 80, 270), E.solid(660, 190, 300, 350),
        E.drain(0, 70, FL),
        E.sign(110, 104, 300, 66, ['FISHING TRIP', 'NO FISHING*'], { size: 26, fill: C.cream, wobble: true }),
        E.sign(450, 112, 220, 44, ['CATCH OF THE DAY: YOU'], { size: 16, fill: C.yellow, wobble: true }),
        E.platHarpoon({ wallX: 44, y: 350, faceX: 580, len: 150, speed: 18, first: 20, period: 300, tell: 36, stick: 170 }),
        E.fisher({ first: 30, period: 130, fireAfter: 60, groundAt: groundAt, drainW: 70, floorTop: FL - 50 }),
        E.door(860, 90, 64, 100),
      ];
    },
  });

  /* 15 — (untitled). No words anywhere. Ceiling panels drop on a wave, right to left, then the room goes quiet. Learn it by watching. */
  L.push({
    id: 15, name: '· · ·', rating: 86, ratingLabel: '??', w: 960, spawn: { x: 70, y: FL }, silent: true, noTag: true, doorX: 892,
    intro: [], hint: '',
    lines: {},
    hintFn(g) { g.hintOn = true; },
    build() {
      return [
        E.room({ ceil: 50, floor: FL }), ceil(0, 960, 50), floor(0, 960),
        E.slammers({ n: 5, x0: 170, pw: 84, pitch: 135, first: 50, step: 26, period: 330, hold: 24, warn: 40, hintGap: { x: 659, w: 51 } }),
        E.doorPlain(860, 330, 64, 100),
      ];
    },
  });
})();
