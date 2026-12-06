/* levels.js — the first ten tests. Every level lies once, loudly, and tells the truth the second time.
   Coordinates are in a 960x540 world; the floor is y=430 unless a level says otherwise. */
(function () {
  'use strict';
  const DP = window.DP, C = DP.C, A = DP.art, E = DP.E, FONT = DP.FONT;
  const FL = 430;
  const floor = (x, w, o) => E.solid(x, FL, w, 110, o);
  const ceil = (x, w, h) => E.solid(x, -40, w, 40 + h, { stripe: 'bottom', rivets: false });
  const fake = (name, show, opts) => DP.hooks.fake(name, show, opts);

  const L = (DP.levels = []);

  /* 1 — Welcome Aboard. The door is a painting. The hole is the exit. */
  L.push({
    id: 1, name: 'Welcome Aboard', rating: 99, w: 960, spawn: { x: 80, y: FL },
    intro: ['Welcome aboard, valued test dummy. Today\'s course is 99% safe.', 'The remaining 1% is a rounding error.'],
    hint: 'The safe-looking thing is not the exit. The dangerous-looking thing is.',
    lines: {
      death_zap: ['That door was a painting. We apologise for the realism.', 'Skeleton flash logged. The door sends its regards.'],
      complete: ['Correct. The exit was the hole. Our designers call it "intuitive".', 'You fell into the exit. Beautifully done.'],
    },
    build() {
      return [
        E.room({ ceil: 50, floor: FL }), ceil(0, 960, 50),
        E.sign(40, 118, 300, 74, ['WELCOME ABOARD!', 'TEST 1 OF 10'], { size: 30, fill: C.cream, wobble: true }),
        E.sign(410, 108, 220, 70, ['DAYS SINCE LAST INCIDENT', '0'], { size: 19, fill: C.yellow, wobble: true }),
        floor(0, 560), floor(700, 260), E.pit(560, 140, FL),
        E.exitZone({ x: 576, y: 486, w: 108, h: 54 }, { how: 'pit', delay: 30 }),
        E.sign(796, 230, 112, 40, ['EXIT >>>'], { size: 22, fill: C.cream }),
        E.door(860, 330, 70, 100, { painted: true }),
      ];
    },
  });

  /* 2 — Gentle Stroll. The floor leaves behind you; one tile bites. */
  L.push({
    id: 2, name: 'Gentle Stroll', rating: 98, w: 960, spawn: { x: 62, y: FL },
    intro: ['Gentle Stroll. Please enjoy a leisurely walk.', 'Please walk. Do not run. Do not stop. These are separate instructions.'],
    hint: 'The floor falls behind you, so keep moving. One tile is not what it seems. Jump before it.',
    lines: {
      death_fall: ['The floor was optional. So, apparently, was standing on it.', 'Falling is not part of the stroll. It is part of the test.'],
      death_spikes: ['Hidden spikes. Hidden, in the sense that you did not look.', 'That tile was fine until you landed on it.'],
      complete: ['You jumped early. Wise. Suspicious.', 'You strolled. Briskly. That is not what we meant.'],
    },
    build() {
      return [
        E.room({ ceil: 50, floor: FL }), ceil(0, 960, 50),
        E.deco((ctx) => { ctx.fillStyle = C.ink; ctx.fillRect(0, FL + 24, 960, 120); ctx.fillStyle = C.grey; for (let x = 60; x < 960; x += 120) ctx.fillRect(x, FL + 24, 12, 120); }, 0),
        E.sign(110, 150, 240, 56, ['PLEASE WALK.', 'DO NOT RUN.'], { size: 24, fill: C.yellow, wobble: true }),
        E.sign(640, 150, 240, 56, ['ENJOY YOUR', 'STROLL'], { size: 24, fill: C.cream, wobble: true }),
        E.collapse({ x: 0, y: FL, tw: 48, n: 20, start: 70, per: 17, spike: 11 }),
        E.door(872, 330, 64, 100),
      ];
    },
  });

  /* 3 — Mind The Gap. The pit is paint. The ceiling is not. */
  L.push({
    id: 3, name: 'Mind The Gap', rating: 97, w: 960, spawn: { x: 80, y: FL },
    intro: ['Mind the gap. When you reach the gap, please jump.', 'The sign is very clear. We made it ourselves.'],
    hint: 'The gap is paint. The ceiling is real. Do not jump.',
    lines: {
      death_cork: ['The pit was a painting. The ceiling was not.', 'You jumped. As instructed. By us. We accept no responsibility.', 'Your head came off like a cork. That is a compliment.'],
      complete: ['You walked across a painting. Art critics are thrilled.', 'You did not jump. Rebel.'],
    },
    build() {
      return [
        E.room({ ceil: 50, floor: FL }), ceil(0, 330, 50),
        E.solid(330, -40, 300, 370, { stripe: 'bottom', rivets: false }), ceil(630, 330, 50),
        E.spikes(330, 330, 300, 22, { dir: 'down', type: 'cork' }),
        floor(0, 960),
        // the "pit": flat paint on the floor. The real floor line runs straight over it.
        E.deco((ctx) => {
          ctx.beginPath(); ctx.moveTo(360, FL + 12); ctx.lineTo(600, FL + 12); ctx.lineTo(578, FL + 92); ctx.lineTo(382, FL + 92); ctx.closePath();
          ctx.fillStyle = C.ink; ctx.fill();
          ctx.strokeStyle = C.cream; ctx.lineWidth = 2;
          for (let i = 0; i < 7; i++) { ctx.beginPath(); ctx.moveTo(380 + i * 32, FL + 22); ctx.lineTo(392 + i * 30, FL + 84); ctx.stroke(); }
          ctx.strokeStyle = C.grey; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(366, FL + 14); ctx.lineTo(594, FL + 14); ctx.stroke();
        }, 1),
        E.deco((ctx, g) => { // JUMP HERE post sign with a chunky arrow
          const wob = Math.sin(g.t * 0.05) * 0.03;
          ctx.fillStyle = C.ink; ctx.fillRect(278, 380, 8, 50);
          A.sign(ctx, 222, 318, 108, 62, ['JUMP', 'HERE'], { size: 26, fill: C.yellow, rot: wob });
          ctx.beginPath(); ctx.moveTo(300, 392); ctx.lineTo(300, 408); ctx.lineTo(322, 408); ctx.lineTo(322, 420); ctx.lineTo(344, 400); ctx.lineTo(322, 380); ctx.lineTo(322, 392); ctx.closePath();
          ctx.fillStyle = C.red; ctx.fill(); A.ol(ctx, 3); ctx.stroke();
        }, 1),
        E.door(860, 330, 70, 100),
      ];
    },
  });

  /* 4 — Employee Wellness. The free thing is not free. */
  L.push({
    id: 4, name: 'Employee Wellness', rating: 96, w: 960, spawn: { x: 110, y: FL },
    intro: ['Employee wellness week! A free health pack awaits you.', 'Please take it. It is free. It is literally free.'],
    hint: 'Free things are never free. Walk past the pack.',
    lines: {
      near_pack1: ['There is a free health pack ahead. Please take it.', 'Health pack ahead. You look like you need it.'],
      near_pack2: ['Free. Health. Pack. We cannot make it more appealing than that.', 'Many employees have taken the pack. All of them were thrilled.', 'Please. Take the pack. We have a quota.'],
      pack_taken: ['Thank you for your cooperation.', 'Wellness is mandatory.'],
      pack_skipped: ['You skipped the pack? That is... rude.', 'You declined our gift. Your cynicism has been noted.'],
      death_pancake: ['Flattened for your wellbeing.', 'You are now much easier to store.', 'Compression therapy. Free of charge, as promised.'],
      complete: ['You refused free healthcare. Remarkable.', 'The pack was a trap. We are shocked. Shocked.'],
    },
    build(g) {
      const crush = E.crushers({ lx: 0, wl: 40, rx: 920, wr: 40, y: 50, h: FL - 50, speed: 3.1 });
      const shutter = E.shutter(790, 50, 40, FL - 50);
      const pack = E.pack(470, FL, { onTake(gg) { crush.start(gg); gg.say('pack_taken'); } });
      return [
        E.room({ ceil: 50, floor: FL }), ceil(0, 960, 50), floor(0, 960),
        E.sign(300, 112, 360, 60, ['EMPLOYEE WELLNESS WEEK', 'YOUR HEALTH IS OUR PRIORITY*'], { size: 22, fill: C.cream, wobble: true }),
        pack, crush, shutter, E.door(850, 330, 64, 100),
        E.trigger(190, (gg) => gg.say('near_pack1')),
        E.trigger(340, (gg) => gg.say('near_pack2')),
        E.trigger(560, (gg) => {
          if (!pack.taken && !shutter.open) { shutter.open = true; gg.sfx('clunk'); gg.say('pack_skipped'); }
        }),
      ];
    },
  });

  /* 5 — Emergency Stop. Die on purpose; let your leftovers hold the button. */
  L.push({
    id: 5, name: 'Emergency Stop', rating: 95, w: 960, spawn: { x: 70, y: FL },
    intro: ['Emergency stop. The saw may be stopped with the red button.', 'Please do not press the red button.'],
    hint: 'The saw only stops while something sits on the button, and you cannot be that something and leave. Leave a little of yourself behind, right beside it.',
    lines: {
      button_down: ['Saw stopped. Congratulations. Now stand there forever.', 'You found the emergency stop. It requires you to stay. Like a landlord.'],
      button_corpse: ['The saw has been stopped by something that used to be you.', 'Excellent. A volunteer.'],
      panel_click: ['That panel is decorative. So is your plan.', 'The emergency stop panel is a poster. We are very proud of it.'],
      death_saw: ['Sawblade. Bold.', 'The saw says hello. It always says hello like that.'],
      death_spikes: ['Interesting spot to die. Very... considered.', 'Perforated, with purpose. We noticed the purpose.'],
      complete: ['A dummy that plans its own death. Our proudest moment.', 'You used yourself as a paperweight. Innovation!'],
    },
    build() {
      const btn = E.button(250, FL, 90, { say: true, sacrifice: true });
      return [
        E.room({ ceil: 50, floor: FL }), ceil(0, 690, 50), E.solid(690, -40, 270, 340, { stripe: 'bottom', rivets: false }),
        floor(0, 960),
        E.sign(206, 322, 178, 40, ['DO NOT PRESS'], { size: 24, fill: C.red, color: C.cream, wobble: true }),
        E.fakePanel(520, 250),
        E.sign(100, 130, 230, 56, ['EMERGENCY STOP', 'TEST FACILITY'], { size: 22, fill: C.cream }),
        E.spikes(340, FL - 20, 80, 20, { bias: -1 }),
        btn,
        E.saw(770, 372, 62, { btn: btn, armTop: 300 }),
        E.door(876, 330, 64, 100),
      ];
    },
  });

  /* 6 — Conveyor Belt Lies. The safe zone is the trap; the grinder is the way. */
  L.push({
    id: 6, name: 'Conveyor Belt Lies', rating: 94, w: 960, spawn: { x: 56, y: 340 },
    intro: ['Conveyor Belt Lies. The belts will carry you to your destination.', 'Please remain in the safe zone until the belt is ready.'],
    hint: 'Do not stay in the safe zone. Ride the belt, but not to the end. Wait for the floor to open, and be standing over it.',
    lines: {
      heat_warn: ['Is it warm in here? It is not. Please remain seated.', 'Mild warmth detected. That is the safe part.'],
      death_crisp: ['Warm, isn\'t it? It is meant to be.', 'The safe zone is safe in the sense that we say it is.'],
      death_gears: ['Only a shoe remains. We will return it to the family.', 'The belt delivered you. The gears received you.'],
      complete: ['You rode the belt toward the grinder and out of it. A first for us.', 'The gap opened and you fell in. We call that "design".'],
    },
    build() {
      const sp = E.solid(0, 340, 170, 24);
      return [
        E.room({ ceil: 50, floor: 340 }), ceil(0, 960, 50),
        E.deco((ctx) => { ctx.fillStyle = C.cream; ctx.fillRect(0, 364, 790, 106); ctx.strokeStyle = C.grey; ctx.lineWidth = 3; for (let x = 100; x < 790; x += 130) { ctx.beginPath(); ctx.moveTo(x, 364); ctx.lineTo(x, 470); ctx.stroke(); } }, 0),
        E.sign(170, 150, 230, 56, ['FREE RIDE', 'TO THE EXIT >>>'], { size: 22, fill: C.yellow, wobble: true }),
        sp, E.heat(0, 340, 170, sp.s, { t1: 55, t2: 112 }),
        E.belt(170, 340, 390, 24, 1.8), E.gap(560, 340, 120, 24, 1.8, { first: 150, period: 260, open: 78, warn: 28 }), E.belt(680, 340, 120, 24, 1.8),
        E.solid(0, 470, 790, 70), E.solid(790, 364, 16, 176, { stripe: 'none', rivets: false }),
        E.grinder(806, 340, 154, 200),
        E.door(704, 382, 64, 88),
      ];
    },
  });

  /* 7 — Cannon Fodder. Aim with timing, not steering. */
  L.push({
    id: 7, name: 'Cannon Fodder', rating: 93, w: 960, spawn: { x: 120, y: 392 }, noTag: true,
    intro: ['Cannon Fodder. Your exit is up there. The cannon will take you.', 'Please remain perfectly still. Except for the firing part.'],
    hint: 'Do not touch left or right. Fire with jump when the barrel points at the middle of the ledge.',
    lines: {
      cannon_jostle: ['We said perfectly still.', 'Movement detected. The cannon is disappointed in you.'],
      cannon_fire: ['Launching. Please do not steer. Nobody has ever steered.', 'Three, two, one. We skipped the numbers.'],
      cannon_auto: ['The cannon fired by itself. Convenient for us.', 'Time is up. The cannon made the decision for you.'],
      landed: ['Landed. That was luck. We have logged it as luck.', 'Perfect landing. We will pretend we planned it.'],
      death_cannon: ['Wall located. The wall wins again.', 'You were told to remain still. We are not angry. We are a corporation.'],
      complete: ['A projectile with opinions. Well done.', 'You aimed with timing. Management is stunned.'],
    },
    onSpawn(g, p) { p.mode = 'cannon'; },
    build() {
      return [
        E.room({ ceil: 50, floor: FL }), ceil(0, 960, 50), floor(0, 960),
        E.solid(940, -40, 40, 600, { stripe: 'none', rivets: false }),
        E.solid(680, 260, 260, 24, { landOk: true }),
        E.sign(300, 120, 300, 56, ['HIGH EXIT AHEAD', '(YOU CANNOT JUMP THAT)'], { size: 20, fill: C.cream, wobble: true }),
        E.cannon({ px: 120, py: 392, len: 86, mid: 0.82, amp: 0.47, period: 360, phase: -1.5708, fuse: 720, v0: 18 }),
        E.door(868, 160, 64, 100),
      ];
    },
  });

  /* 8 — Technical Difficulties. The screen is lying. Keep walking. */
  L.push({
    id: 8, name: 'Technical Difficulties', rating: 92, w: 960, spawn: { x: 80, y: FL },
    intro: ['Technical difficulties. Please stand by.', 'The test is loading. It has been loading since 1998.'],
    hint: 'The LEVEL COMPLETE screen is not the end of the level. Ignore it and keep walking. Nothing on any of those screens is real.',
    lines: {
      fake_loading: ['Loading. Please wait. Or do not. Loading does not need you.'],
      fake_complete: ['Congratulations! Level complete! Please press NEXT now.', 'That is it! You did it! Press NEXT!'],
      fake_dialog: ['The test runner is not responding. Neither are we.'],
      dialog_close: ['CLOSE PROGRAM is not available at this time. Please try again in another life.'],
      dialog_wait: ['Waiting. Excellent choice. Waiting is free.'],
      death_balloon: ['That NEXT button was happy for you. It lied.', 'Never trust a button that is proud of you.'],
      death_fall: ['The floor stopped responding as well.', 'That gap was real. We checked.'],
      complete: ['You ignored the screen and walked on. We are filing a complaint against you.', 'The level is complete now. For real. Probably.'],
    },
    build() {
      return [
        E.room({ ceil: 50, floor: FL }), ceil(0, 960, 50),
        floor(0, 640), floor(740, 220), E.pit(640, 100, FL, { tape: false }),
        E.sign(40, 118, 230, 56, ['TEST 8 OF 10', 'BUILD 0.0.0.1'], { size: 22, fill: C.cream, wobble: true }),
        E.door(860, 330, 64, 100),
        E.trigger(180, () => { fake('loading', true); DP.game.say('fake_loading'); }),
        E.trigger(400, () => { fake('loading', false); fake('complete', true, { kill: 'balloon' }); DP.game.say('fake_complete'); }),
        E.trigger(600, () => { fake('complete', false); fake('notresp', true); DP.game.say('fake_dialog'); }),
        E.trigger(790, () => fake('notresp', false)),
      ];
    },
  });

  /* 9 — Pogo Prototype. Let it build, then bail at the top of an arc. */
  L.push({
    id: 9, name: 'Pogo Prototype', rating: 91, w: 960, spawn: { x: 150, y: FL },
    intro: ['Pogo Prototype. It has been tested. By someone.', 'The exit is up there. Bounce responsibly.'],
    hint: 'Each bounce is higher. Drift right, and press jump at the top of a bounce while you are over the ledge, before the fan. Do not be greedy.',
    lines: {
      death_fan: ['The fan is working as designed. Sadly.', 'We recommend leaving the pogo before the fan. We recommend it now.', 'The fan has no opinion on you. It simply turns.'],
      complete: ['You bailed at the top of the arc. A professional, or a lucky one.', 'You left the pogo behind. It is heartbroken.'],
    },
    onSpawn(g, p) { p.mode = 'pogo'; p.h = 74; p.y -= DP.game.POGO.len; p.bounceN = 0; },
    build() {
      return [
        E.room({ ceil: 50, floor: FL }), ceil(0, 960, 50), floor(0, 960),
        E.solid(700, 270, 240, 270),
        E.sign(250, 110, 280, 56, ['POGO PROTOTYPE', 'RICKETY EDITION'], { size: 22, fill: C.yellow, wobble: true }),
        E.fan(830, 50, 110, 80),
        E.door(870, 170, 64, 100),
      ];
    },
  });

  /* 10 — Final Inspection. Everything you learned, in three rooms. */
  L.push({
    id: 10, name: 'Final Inspection', rating: 100, w: 2880, spawn: { x: 80, y: FL },
    intro: ['Final inspection. A short exam covering everything we have taught you.', 'Please do not trust anything you have learned. Apply it.'],
    hint: 'A painted door. A hole. A free gift. A button that wants company. A screen that lies. You have met them all.',
    lines: {
      checkpoint: ['Checkpoint reached. We do not know why we have those.', 'Progress saved. Briefly.'],
      chute: ['You fell into the exit again. We are proud of the consistency.', 'The hole took you to Section 2. As designed. By us. Probably.'],
      pack_taken: ['Thank you for your cooperation.', 'Wellness is mandatory.'],
      button_corpse: ['The saw has been stopped by something that used to be you.', 'Excellent. A volunteer.'],
      fake_complete: ['Congratulations! Level complete! Please press NEXT.', 'Well done! Press NEXT! Quickly!'],
      elevator: ['Congratulations. You have passed orientation. Please enter the elevator to Zone 2.'],
      elevator_drop: ['Please keep your arms and legs inside the elevator. And your head. All of it.', 'Zone 2 is down. Down, down, down.'],
      death_stretch: ['Stretching is important. You overdid it.', 'Springs one, dummy nil. Again.'],
      panel_click: ['That panel is decorative. You are very consistent.'],
    },
    build() {
      const crush = E.crushers({ lx: 0, wl: 40, rx: 0, wr: 40, y: 50, h: FL - 50, speed: 3.4, fromView: true });
      const pack = E.pack(1120, FL, { onTake(gg) { crush.start(gg); gg.say('pack_taken'); } });
      const btn = E.button(1300, FL, 90, { say: true, sacrifice: true });
      return [
        E.room({ ceil: 50, floor: FL, w: 2880 }), ceil(0, 2880, 50),
        // Room A: the painted door and the hole
        floor(0, 520), floor(640, 1820), floor(2560, 320), E.pit(520, 120, FL),
        E.chute({ x: 536, y: 486, w: 88, h: 54 }, { x: 1050, y: FL }),
        E.solid(940, -40, 40, 600, { stripe: 'none', rivets: false }),
        E.sign(60, 118, 300, 70, ['FINAL INSPECTION', 'ROOM 1 OF 3'], { size: 28, fill: C.cream, wobble: true }),
        E.door(850, 330, 64, 100, { painted: true }),
        // Room B: the free gift, then the button that wants company
        E.sign(1010, 122, 260, 56, ['COMPLIMENTARY', 'WELLNESS ITEM'], { size: 22, fill: C.cream, wobble: true }),
        pack, crush,
        E.sign(1226, 322, 178, 40, ['DO NOT PRESS'], { size: 24, fill: C.red, color: C.cream, wobble: true }),
        E.spikes(1390, FL - 20, 80, 20, { bias: -1 }), btn,
        E.fakePanel(1530, 250),
        E.solid(1640, -40, 280, 340, { stripe: 'bottom', rivets: false }),
        E.saw(1730, 372, 62, { btn: btn, armTop: 300 }),
        E.checkpoint(1950, { x: 2010, y: FL }, 'SECTION 3'),
        // Room C: the fake "complete" screen, then the real way out
        E.sign(2020, 122, 280, 56, ['LAST ROOM.', 'WE PROMISE.'], { size: 24, fill: C.yellow, wobble: true }),
        E.pit(2460, 100, FL, { tape: false }),
        E.trigger(2090, () => { fake('complete', true, { kill: 'stretch' }); DP.game.say('fake_complete'); }),
        E.trigger(2400, () => fake('complete', false)),
        E.elevator(2730, 306, 120, 124),
      ];
    },
  });
  // walls and floors that share the same shape in every room are declared inline above; pieces of floor in Room B/C
  // are covered by the long floor starting at x=640 (Room A's floor ends at the hole).
})();
