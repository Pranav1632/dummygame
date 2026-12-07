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
    intro: ['Welcome aboard. Today\'s course is 99% safe.', 'The other 1% is a rounding thing.'],
    hint: 'The safe-looking thing is not the exit. The dangerous-looking thing is.',
    lines: {
      death_zap: ['Oof. That door was a painting.', 'Skeleton flash. Looks good on you.'],
      complete: ['The hole was the exit. Surprise.', 'You fell in. Nicely done, honestly.'],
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
    intro: ['Gentle Stroll. Nice and easy. Walk.', 'Don\'t run. Don\'t stop. Both. Somehow.'],
    hint: 'The floor falls behind you, so keep moving. One tile is not what it seems. Jump before it.',
    lines: {
      death_fall: ['The floor was optional, apparently.', 'Falling wasn\'t in the brochure.'],
      death_spikes: ['Hidden spikes. You didn\'t look. Fair.', 'That tile was fine. Then it wasn\'t.'],
      complete: ['You jumped early. Smart. Suspicious.', 'You strolled. Fast. Not what we meant.'],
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
    intro: ['Mind the gap. Jump when you get there.', 'Sign\'s very clear. We made it.'],
    hint: 'The gap is paint. The ceiling is real. Do not jump.',
    lines: {
      death_cork: ['The pit was paint. Ceiling wasn\'t.', 'You jumped. We told you to. Sorry.', 'Head popped off. Honestly? Impressive.'],
      complete: ['You walked over a painting. Art!', 'You didn\'t jump. Rebel.'],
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
    intro: ['Wellness week! Free health pack ahead.', 'Take it. It\'s free. Really free.'],
    hint: 'Free things are never free. Walk past the pack.',
    lines: {
      near_pack1: ['Free health pack ahead. Grab it.', 'Health pack. You look like you need it.'],
      near_pack2: ['Free. Health. Pack. What more do you want?', 'Everyone who took it loved it.', 'Please take the pack. We have quotas.'],
      pack_taken: ['Thanks for cooperating.', 'Wellness is mandatory, by the way.'],
      pack_skipped: ['You skipped the pack? Rude.', 'Turned down our gift. Noted. Cynic.'],
      death_pancake: ['Flat. For your wellbeing.', 'Easier to store now. You\'re welcome.', 'Compression therapy. Free, like I said.'],
      complete: ['You refused free healthcare. Wow.', 'The pack was a trap. Shocked. Truly.'],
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
    intro: ['Emergency stop. Red button stops the saw.', 'Please don\'t press the red button.'],
    hint: 'The saw only stops while something sits on the button, and you cannot be that something and leave. Leave a little of yourself behind, right beside it.',
    lines: {
      button_down: ['Saw stopped. Now stand there forever.', 'Stopped it. You have to stay, though.'],
      button_corpse: ['Stopped by something that used to be you.', 'Oh nice. A volunteer.'],
      panel_click: ['That panel\'s decoration. Like your plan.', 'It\'s a poster. A very nice poster.'],
      death_saw: ['Sawblade. Bold move.', 'The saw says hi. Like that. Always.'],
      death_spikes: ['Interesting place to die. Very deliberate.', 'Perforated on purpose. We noticed.'],
      complete: ['A dummy planning its own death. Proud.', 'You used yourself as a paperweight. Genius.'],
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
    intro: ['Conveyor belts. They\'ll carry you somewhere.', 'Wait in the safe zone until ready.'],
    hint: 'Do not stay in the safe zone. Ride the belt, but not to the end. Wait for the floor to open, and be standing over it.',
    lines: {
      heat_warn: ['Warm in here? It isn\'t. Stay seated.', 'Mild warmth. That\'s the safe part.'],
      death_crisp: ['Warm, right? It\'s supposed to be.', 'Safe zone. Safe because we say so.'],
      death_gears: ['Only a shoe left. Sending it home.', 'The belt delivered you. Gears received you.'],
      complete: ['You rode toward the grinder and left. Weird.', 'The gap opened, you fell in. Design.'],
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
    intro: ['Cannon Fodder. Exit\'s up there. Cannon helps.', 'Stay perfectly still. Except the firing bit.'],
    hint: 'Do not touch left or right. Fire with jump when the barrel points at the middle of the ledge.',
    lines: {
      cannon_jostle: ['I said perfectly still.', 'The cannon noticed you wiggling.'],
      cannon_fire: ['Launching. No steering. Nobody ever has.', 'Three, two, one. Skipped the numbers.'],
      cannon_auto: ['It fired itself. Saves us time.', 'Time\'s up. The cannon decided.'],
      landed: ['Landed. Luck. Writing that down as luck.', 'Perfect landing. We totally planned that.'],
      death_cannon: ['Found the wall. Wall wins again.', 'I said stay still. Not angry. Okay, a little.'],
      complete: ['A projectile with opinions. Nice.', 'Good timing. Management is stunned.'],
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
    intro: ['Technical difficulties. Please stand by.', 'It\'s been loading since 1998.'],
    hint: 'The LEVEL COMPLETE screen is not the end of the level. Ignore it and keep walking. Nothing on any of those screens is real.',
    lines: {
      fake_loading: ['Loading. Wait. Or don\'t. It doesn\'t need you.'],
      fake_complete: ['Level complete! Press NEXT now!', 'You did it! Press NEXT! Go!'],
      fake_dialog: ['Not responding. Neither am I.'],
      dialog_close: ['CLOSE doesn\'t work right now. Try another life.'],
      dialog_wait: ['Waiting. Good choice. It\'s free.'],
      death_balloon: ['That NEXT button was proud. It lied.', 'Never trust a button that\'s proud of you.'],
      death_fall: ['The floor stopped responding too.', 'That gap was real. We checked.'],
      complete: ['You ignored the screen. Filing a complaint.', 'Level\'s complete now. Really. Probably.'],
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
    intro: ['Pogo Prototype. Tested. By someone.', 'Exit\'s up there. Bounce responsibly.'],
    hint: 'Each bounce is higher. Drift right, and press jump at the top of a bounce while you are over the ledge, before the fan. Do not be greedy.',
    lines: {
      death_fan: ['The fan\'s doing its job. Sadly.', 'Maybe leave the pogo before the fan.', 'The fan has no opinions. It just spins.'],
      complete: ['You bailed at the top. Pro. Or lucky.', 'You left the pogo. It\'s heartbroken.'],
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
    intro: ['Final inspection. Everything you\'ve learned. Once.', 'Don\'t trust what you learned. Use it.'],
    hint: 'A painted door. A hole. A free gift. A button that wants company. A screen that lies. You have met them all.',
    lines: {
      checkpoint: ['Checkpoint. No idea why we have those.', 'Progress saved. Briefly.'],
      chute: ['Fell into the exit again. Consistent.', 'The hole goes to Section 2. Probably.'],
      pack_taken: ['Thanks for cooperating.', 'Wellness is mandatory, by the way.'],
      button_corpse: ['Stopped by something that used to be you.', 'Oh nice. A volunteer.'],
      fake_complete: ['Level complete! Press NEXT! Quickly!', 'Well done! Hit NEXT! Hurry!'],
      elevator: ['Orientation passed. Please enter the Zone 2 elevator.'],
      elevator_drop: ['Keep your limbs inside. And your head.', 'Zone 2 is down. Way down.'],
      death_stretch: ['Stretching is good. You overdid it.', 'Springs one. Dummy nil. Again.'],
      panel_click: ['That panel is decoration. Still.'],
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
