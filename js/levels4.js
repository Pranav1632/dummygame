/* levels4.js — Zone 4, tests 21 to 25: fireballs, electric rings, aimed arrows and rope swings. Same level format as levels.js..levels3.js.
   Tests 24 and 25 are on the dashboard as "coming soon" (soon:true: they have no course yet). Every hazard here has a tell: fireballs glow
   before they turn, rings crackle, the turret swings round and locks on, ropes fray and creak, vents rattle and hiss, tiles crack. */
(function () {
  'use strict';
  const DP = window.DP, C = DP.C, A = DP.art, E = DP.E;
  const FL = 430;
  const floor = (x, w, o) => E.solid(x, FL, w, 110, o);
  const ceil = (x, w) => E.solid(x, -40, w, 90, { stripe: 'bottom', rivets: false });
  const wall = (x) => E.solid(x, -40, 40, 600, { stripe: 'none', rivets: false });
  const L = DP.levels;
  const TRUE_STAMP = (g) => g.stamp('SEE? I TOLD YOU.'); // this batch's one honest warning sign lives in test 22

  /* 21 — Hot Potato. Fireballs on a clear beat; a platform painted SAFE that is hot; the last lamp before the door. */
  L.push({
    id: 21, name: 'Hot Potato', rating: 82, w: 2300, spawn: { x: 70, y: FL }, doorX: 2212, doorR: 280,
    intro: ['Hot Potato. Keep moving. Don\'t hold it.', 'Fireballs glow right before they turn.'],
    hint: 'Fireballs glow just before they change direction. The SAFE platform gets hot if you stand on it. At the end, watch the lamp over the door.',
    lines: {
      near_door: ['See that lamp? Watch it. It talks.', 'Door\'s right there. So is a fireball.'],
      heat_warn: ['That platform feels warm. Move along.', 'Smells like toast. Just saying.'],
      death_fireball: ['Flash-fried. Lightly. Medium-rare.', 'It glowed first. That was the warning.', 'Hot potato. Dropped. Fast.', 'You jumped into a very small sun.'],
      death_crisp: ['The platform said SAFE. Sorry.', 'SAFE, with an asterisk. A hot one.', 'Stand there long enough, you\'re toast.'],
      death_spikes: ['The pad bounces. The ceiling doesn\'t.', 'Spikes up top. Sign says BOUNCE. Look up.', 'Bounced straight into the roof. Classic.'],
      death_fall: ['The tile cracked. You stood there anyway.', 'Cracks are hints. Big ones.', 'You missed the platform. It was right there.'],
      complete: ['Hot potato delivered. Hands unburned. Mostly.', 'You watched the lamp. Look at you.'],
    },
    build() {
      const plate = E.solid(840, 300, 120, 22);
      const fHall = [1380, 1510, 1640].map((x, i) => E.fireball({ kind: 'bounce', x0: x, h: 60, per: 72, phase: i === 1 ? 36 : 0 }));
      const door = E.fireball({ kind: 'path', pts: [[1960, FL - 20], [2120, FL - 20]], v: 4.5, wait: 70, r: 20 });
      return [
        E.room({ ceil: 50, floor: FL, w: 2300 }), ceil(0, 2300), wall(2300),
        floor(0, 570), E.crackTile(570, 70, { delay: 34 }), floor(640, 140), E.bouncePad(780, 56),
        E.pit(836, 374, FL), plate, E.solid(1040, 300, 100, 22), floor(1210, 1090),
        E.solid(760, -40, 40, 170, { stripe: 'bottom', rivets: false }), E.spikes(760, 130, 40, 124, { dir: 'down' }),
        E.sign(40, 112, 280, 70, ['HOT POTATO', 'TEST 21 OF 25'], { size: 26, fill: C.cream, wobble: true }),
        E.sign(250, 250, 170, 50, ['WAIT FOR', 'THE BEAT'], { size: 18, fill: C.yellow, wobble: true }),
        E.sign(1250, 150, 280, 50, ['MINDFUL WALKING', 'ZONE'], { size: 18, fill: C.cream, wobble: true }),
        E.sign(1880, 150, 200, 54, ['EXIT AHEAD', '(LAMP = HEADS UP)'], { size: 15, fill: C.yellow, wobble: true }),
        E.fireball({ kind: 'bounce', x0: 330, h: 70, per: 90 }),
        E.fireball({ kind: 'bounce', x0: 725, h: 70, per: 90, phase: 45 }),
        E.heat(840, 300, 120, plate.s, { t1: 26, t2: 52 }),
        E.fireball({ kind: 'bounce', x0: 1000, floorY: 520, h: 270, per: 100 }),
        ...fHall,
        E.trigger(1860, (g) => g.say('near_door')),
        door,
        E.exitLamp({ x: 2212, y: 312, when(g) { const q = door.at(g.t), q2 = door.at(g.t + 3); return Math.abs(q.x - q2.x) < 0.01 && q.turn <= 40; } }),
        E.door(2180, 330, 64, 100),
      ];
    },
  });

  /* 22 — Hoop Dreams. A cannon, three rings (still, bobbing, shrinking), then a turret that swings round onto you. */
  L.push({
    id: 22, name: 'Hoop Dreams', rating: 81, w: 1800, spawn: { x: 120, y: FL }, doorX: 1690, doorR: 260,
    intro: ['Hoop Dreams. Fly through the rings. Gently.', 'Stay still in the cannon. Seriously.'],
    hint: 'Fire when the barrel is level (the dots show your path) and go through the middle of every hoop. After you land, keep moving.',
    lines: {
      cannon_fire: ['Launching. Aim for the middle. Hoops, I mean.', 'Three rings. Zero dignity. Go.'],
      cannon_jostle: ['Still! You\'re wobbling the cannon.', 'Hold still. The cannon can feel that.'],
      landed: ['Landed. Now don\'t stand there.', 'Nice landing. Now move. Please.'],
      lock: ['The turret turned around. That\'s a bad sign.'],
      death_zap: ['Touched the ring. Skeleton flash. Classic.', 'Middle of the hoop. Not the edge.', 'That hoop bites. Just the edge though.', 'Rings zap. It\'s on the sign. Kind of.'],
      death_cannon: ['Found a wall. Or the floor. Same thing.', 'Wrong angle. Right enthusiasm.'],
      death_fall: ['Came up short. Cannons aren\'t magic.', 'The pit was right there. Waiting.'],
      death_arrow: ['You stood still. The turret noticed.', 'It turned around first. That was the hint.', 'Landed, stopped, got arrowed. In that order.'],
      death_steam: ['Steamed. Gently. Like a dumpling.', 'The pipe hissed first. A courtesy.'],
      complete: ['Three hoops. Show-off.', 'Hoop dreams: achieved. Keep your day job.'],
    },
    onSpawn(g, p) { p.mode = 'cannon'; },
    build() {
      const cannon = E.cannon({ px: 120, py: 392, len: 86, mid: 0.7, amp: 0.1, period: 240, phase: 0, fuse: 1e9, v0: 18 });
      return [
        E.room({ ceil: 50, floor: FL, w: 1800 }), ceil(0, 1800), wall(1800),
        floor(0, 330), E.pit(330, 530, FL), floor(860, 940, { landOk: true }),
        E.sign(40, 112, 250, 66, ['HOOP DREAMS', 'FLY GENTLY'], { size: 24, fill: C.cream, wobble: true }),
        E.sign(440, 330, 220, 52, ['RINGS: THE MIDDLE', 'IS THE POINT'], { size: 16, fill: C.yellow, wobble: true }),
        E.sign(880, 186, 220, 60, ['PLEASE DO NOT STAND', 'STILL ON THE LANDING.'], { size: 15, fill: C.yellow, wobble: true }),
        E.sign(1380, 140, 200, 50, ['STEAM BREAK', 'EVERY 2 SECONDS'], { size: 16, fill: C.cream, wobble: true }),
        cannon, E.shotPreview(cannon, { v0: 18 }),
        E.ring({ cx: 450, cy: 200, R: 80 }),
        E.ring({ cx: 640, cy: 207, R: 70, bob: { ay: 34, per: 120, ph: -1.728 } }),
        E.ring({ cx: 800, cy: 277, R: 64, shrink: { min: 48, per: 120, ph: -0.785 } }),
        E.aimTurret({ x: 1250, y: 92, rest: 2.2, lock: 50, hold: 20, speed: 13, say: 'lock', onKill: TRUE_STAMP,
          armed(g) { return g.p.mode === 'walk' && g.p.grounded && g.p.x > 855; } }),
        E.steamVent(1380, { per: 120, warn: 34, on: 40, phase: 0 }),
        E.steamVent(1520, { per: 120, warn: 34, on: 40, phase: 60 }),
        E.door(1650, 330, 64, 100),
      ];
    },
  });

  /* 23 — Swing Time. Ropes over a long pit. Rope 1 is honest, rope 2 frays, rope 3 is taped on, and the last swing has a blade on it. */
  L.push({
    id: 23, name: 'Swing Time', rating: 80, w: 2100, grab: true, spawn: { x: 70, y: FL }, doorX: 1880, doorR: 300,
    intro: ['Swing Time. Press E or Shift to grab.', 'Press it again to let go. Ropes are old.'],
    hint: 'Jump at the end of a rope and press GRAB. GRAB or JUMP lets go; release on the way up and across. The frayed rope won\'t hold long: let go early. The rope that hangs still is fake.',
    lines: {
      grabbed: ['Got it. Let go when it swings across.', 'Hold on. Then let go. In that order.'],
      grabbed2: ['Careful. That one\'s creaky.'],
      fray: ['That rope is creaking. Let go. Now.', 'Threads. Creak. You see where this goes.'],
      fake: ['That rope isn\'t attached to anything.', 'Taped to the ceiling. Not our best work.'],
      death_rope: ['Fake rope. Taped on. Look closer next time.', 'The rope snapped. It warned you. Quietly.', 'Frayed means "let go soon".', 'Rope one. Dummy zero. Gravity won.'],
      death_fall: ['Missed the rope. And the floor.', 'Let go too early. Gravity noticed.', 'The pit was long. You were short.'],
      death_cut: ['A blade on the final swing. Time it.', 'The blade was sliding. You were swinging. Math.'],
      death_fan: ['Let go late. The fan was waiting.', 'Fan above the island. Duck. Or let go earlier.'],
      death_spikes: ['Wall of spikes. Let go sooner.', 'You overshot. The wall didn\'t move.'],
      complete: ['You swung across a pit. Tarzan is proud.', 'Swing time: done. The ropes are exhausted.'],
    },
    build() {
      return [
        E.room({ ceil: 50, floor: FL, w: 2100 }), ceil(0, 2100), wall(2100),
        floor(0, 330), floor(620, 120), floor(1090, 120), floor(1330, 100), floor(1700, 360),
        E.pit(330, 290, FL), E.pit(740, 350, FL), E.pit(1210, 120, FL), E.pit(1430, 270, FL),
        E.sign(40, 112, 260, 66, ['SWING TIME', 'TEST 23 OF 25'], { size: 24, fill: C.cream, wobble: true }),
        E.grabSign(150, 252),
        E.sign(1180, 150, 190, 46, ['ROPE 3: PREMIUM*'], { size: 14, fill: C.cream, wobble: true }),
        E.rope({ ax: 480, ay: 50, len: 240, amp: 0.75, per: 130, ph: 0, say: { grab: 'grabbed' } }),
        E.fan(685, 50, 225, 50),
        E.rope({ ax: 900, ay: 50, len: 240, amp: 0.75, per: 130, ph: 0, fray: 44, say: { grab: 'grabbed2', fray: 'fray' } }),
        E.rope({ ax: 1270, ay: 50, len: 240, fake: true, say: { fakeGrab: 'fake' } }),
        E.rope({ ax: 1560, ay: 50, len: 240, amp: 0.8, per: 140, ph: 0 }),
        E.vBlade({ x: 1560, top: 225, bot: 340, r: 24, per: 150, dur: 50, ph: 0 }),
        E.solid(1722, -40, 44, 260, { stripe: 'bottom', rivets: false }), E.spikes(1722, 220, 44, 46, { dir: 'down' }),
        E.sign(1560, 120, 150, 46, ['MIND THE', 'SPIKES (LATE)'], { size: 14, fill: C.yellow, wobble: true }),
        E.door(1840, 330, 64, 100),
      ];
    },
  });

  /* 24 and 25 are not built yet: they show on the dashboard as "coming soon". */
  L.push({ id: 24, name: 'Ghost Shift', rating: 79, soon: true, w: 960, spawn: { x: 80, y: FL }, intro: [], lines: {}, build() { return [E.room({ ceil: 50, floor: FL }), floor(0, 960)]; } });
  L.push({ id: 25, name: 'Final Safety Inspection', rating: 78, soon: true, w: 960, spawn: { x: 80, y: FL }, intro: [], lines: {}, build() { return [E.room({ ceil: 50, floor: FL }), floor(0, 960)]; } });
})();
