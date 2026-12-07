/* levels3.js — Zone 3, tests 16 to 20: the hard ones. Same level format as levels.js / levels2.js.
   New rules of the zone: hidden traps (floor and ceiling) that you only learn by dying on the spot, and every trap type has its own
   lines for the announcer (lines.death_<type>), plus lines.hidden / lines.remember for the hidden ones. */
(function () {
  'use strict';
  const DP = window.DP, C = DP.C, A = DP.art, E = DP.E;
  const FL = 430;
  const floor = (x, w, o) => E.solid(x, FL, w, 110, o);
  const ceil = (x, w) => E.solid(x, -40, w, 90, { stripe: 'bottom', rivets: false });
  const wall = (x) => E.solid(x, -40, 40, 600, { stripe: 'none', rivets: false });
  const L = DP.levels;
  const TRUE_STAMP = (g) => g.stamp('SEE? I TOLD YOU.');
  // a floating one-way ledge (stand on it from above, jump up through it)
  const ledge = (x, y, w) => ({
    layer: 1, solid: { x: x, y: y, w: w, h: 10, oneway: true },
    draw(ctx) { A.solid(ctx, { x: x, y: y, w: w, h: 12, rivets: false }); },
  });

  /* 16 — Archery Range. Arrows become steps. Never jump into one in flight. The turret at the end fires twice. */
  L.push({
    id: 16, name: 'Archery Range', rating: 86, subTop: true, w: 2200, spawn: { x: 70, y: FL }, doorX: 2092, doorR: 220,
    intro: ['Archery Range. Targets provided. You\'re one.', 'Don\'t stand in the lane. Or anywhere.'],
    hint: 'Arrows only hurt while they fly. Stand still while one passes over your head, then climb the arrow once it sticks. Never jump in a lane. Floor tiles with three rivets are lying. The last turret fires twice.',
    lines: {
      step: ['Arrow in the wall. Free step. Shh.', 'Archery gear doubles as furniture.', 'Climbing a weapon. Very on brand.'],
      death_arrow: ['Bullseye. You were the bullseye.', 'Fletched. A fine feathered finish.', 'The turret doesn\'t aim. It just knows.', 'First arrow was a warning. Ignored.', 'Two arrows. One jump. Tragic ratio.'],
      death_spikes: ['Something under that spot. Shy thing.', 'Hidden spikes. Hidden like your options.', 'The floor was having a private moment.'],
      hidden_trapdoor: ['A trapdoor. We call it "surprise exit".', 'Three rivets. We did tell you.', 'The floor opened like it was waiting.'],
      hidden_pop: ['Tiny slit. Very big spike.', 'The floor had a secret. Pointy.', 'Hidden spikes. Hidden like your options.'],
      hidden: ['A hidden hazard. We say "unlisted".', 'You didn\'t see it. Floor costume.'],
      remember: ['You remember the spot. Now the spikes.', 'Same tile. You\'re the slow learner.', 'The floor misses you. Spikes more.'],
      complete: ['Survived the range. Turrets are annoyed.', 'Fully fletched. Keep the arrow.', 'Passed. Your old selves still decorate the lane.'],
    },
    build() {
      const lane = { endX: 1500 };
      return [
        E.room({ ceil: 50, floor: FL, w: 2200 }), ceil(0, 2200), wall(2200),
        floor(0, 1240), E.trapdoor(1240, 100), floor(1340, 40), E.belt(1380, FL, 180, 110, -1.6), floor(1560, 640),
        E.solid(700, 210, 180, 330),
        E.sign(40, 112, 270, 74, ['ARCHERY RANGE', 'LANE 1'], { size: 24, fill: C.cream, wobble: true }),
        E.sign(300, 254, 236, 62, ['PLEASE DO NOT', 'JUMP IN THE LANE.'], { size: 19, fill: C.yellow, wobble: true }),
        E.sign(720, 130, 140, 46, ['ROOF ACCESS', '(ARROWS ONLY)'], { size: 13, fill: C.cream }),
        E.sign(1090, 300, 210, 44, ['MIND THE FLOOR*'], { size: 18, fill: C.cream, wobble: true }),
        E.sign(1580, 176, 260, 60, ['LANE 2:', 'DOUBLE TAP'], { size: 20, fill: C.yellow, wobble: true }),
        E.arrowTurret({ x: 34, y: 352, dir: 1, first: 60, period: 360, tell: 36, speed: 16, len: 150, faceX: 700, stick: 200, say: 'step', onKill: TRUE_STAMP }),
        E.arrowTurret({ x: 34, y: 272, dir: 1, first: 160, period: 360, tell: 36, speed: 16, len: 150, faceX: 700, stick: 200, say: 'step', onKill: TRUE_STAMP }),
        E.popSpikes(1100, 60, { trigX0: 1060, trigX1: 1075, delay: 18 }),
        E.arrowTurret({ x: 2150, y: 398, dir: -1, first: 150, period: 150, tell: 40, speed: 11, len: 90, volley: [0, 26], endX: lane.endX }),
        E.popSpikes(1990, 60, { trigX0: 1950, trigX1: 1965, delay: 18 }),
        E.door(2060, 330, 64, 100),
      ];
    },
  });

  /* 17 — Paper Cutter. Guillotines, a rail blade, a hunter that stops above you when you stop. The cosy lit alcove at the end bites. */
  L.push({
    id: 17, name: 'Paper Cutter', rating: 85, subTop: true, w: 2300, spawn: { x: 60, y: FL }, doorX: 2152, doorR: 220,
    intro: ['Paper Cutter. Dept. of Neatness. Stay rectangular.', 'Everything\'s sharpened. Even the paperwork.'],
    hint: 'Walk in the gaps between guillotines and go when a blade has just come up. The ceiling blade only drops if you stand still, so keep tapping left and right while you wait. The corridor marked DANGER is the safe one.',
    lines: {
      death_cut: ['Trimmed to size. Standard is smaller.', 'Clean edge. We pride ourselves.', 'You\'ve been cut to the chase.', 'Filed under: formerly one piece.', 'Not angry. Just thorough.', 'You stood still. The ceiling noticed.'],
      death_spikes: ['The cosy alcove was bait. Cosy was bait.', 'It said SAFE. You skipped the asterisk.', 'The floor stabbed you with kindness.'],
      death_fall: ['The pit was hard to miss. You did.', 'Gaps aren\'t decoration.'],
      hidden_trapdoor: ['Trapdoor. Somebody had to say it.', 'Three rivets. We have a policy.', 'The floor gave way. Politely.'],
      hidden_pop: ['Hidden hazard. In a lit alcove. Irony.', 'The quiet corner got loud, eventually.', 'Looked safe. We paid a lamp.'],
      hidden: ['Unlisted hazard. Don\'t blame me.'],
      remember: ['You know the spot. It knows you.', 'Maybe skip where the lamp is warm.', 'You\'re mapping everywhere it hurts. Nearly done.'],
      complete: ['Trimmed to size, still arrived. Tidy.', 'Passed. Collect your paper cuts at reception.', 'The cutter\'s closing. Not because of you. Mostly.'],
    },
    build() {
      return [
        E.room({ ceil: 50, floor: FL, w: 2300 }), ceil(0, 2300), wall(2300),
        floor(0, 1200), E.trapdoor(1200, 100), floor(1300, 500), E.pit(1800, 110, FL), floor(1910, 390),
        E.solid(1420, 374, 40, 56),
        E.sign(40, 112, 280, 70, ['PAPER CUTTER', 'AUTOMATIC. ENTHUSIASTIC.'], { size: 20, fill: C.cream, wobble: true }),
        E.sign(1010, 150, 190, 80, ['ABSOLUTELY', 'NOT SAFE', '(IT IS SAFE)'], { size: 17, fill: C.red, color: C.cream, wobble: true }),
        E.sign(1330, 126, 220, 44, ['KEEP MOVING. PLEASE.'], { size: 16, fill: C.yellow, wobble: true }),
        E.sign(1936, 280, 70, 44, ['SAFE*'], { size: 20, fill: C.teal, color: C.cream }),
        E.deco((ctx, g) => { // a warm lamp over the quiet corner: it is not an invitation
          ctx.fillStyle = C.ink; ctx.fillRect(1966, 330, 4, 100); A.circle(ctx, 1968, 326, 10, C.yellow, 3);
          ctx.strokeStyle = C.ink; ctx.lineWidth = 2.4;
          [[-19, -12], [19, -12], [0, -26], [-22, 2], [22, 2]].forEach((v) => { ctx.beginPath(); ctx.moveTo(1968 + v[0] * 0.62, 326 + v[1] * 0.62); ctx.lineTo(1968 + v[0], 326 + v[1]); ctx.stroke(); });
        }, 1),
        E.chopper({ items: [
          { x: 300, w: 64, first: 60, period: 190, warn: 36 },
          { x: 430, w: 64, first: 126, period: 190, warn: 36 },
          { x: 560, w: 64, first: 192, period: 190, warn: 36 },
          { x: 1560, w: 64, first: 40, period: 170, warn: 36 },
          { x: 1680, w: 64, first: 125, period: 170, warn: 36 },
        ] }),
        E.railBlade({ x0: 740, x1: 980, y: FL - 26, r: 26, v: 4.2, wait: 30 }),
        E.hunter({ x0: 1340, x1: 1960, v: 2.2, idle: 52, warn: 30 }),
        E.popSpikes(2010, 60, { trigX0: 1930, trigX1: 1990, delay: 18 }),
        E.door(2120, 330, 64, 100),
      ];
    },
  });

  /* 18 — Almost There. The exit is in sight from the first frame. Five tricks stand between you and it, and the door itself bites. */
  L.push({
    id: 18, name: 'Almost There', rating: 84, w: 960, spawn: { x: 50, y: FL }, doorX: 892, doorR: 260,
    intro: ['Almost There. Exit\'s that way. Always was.', 'You can see it from here. Comforting?'],
    hint: 'Jump the three-rivet tile and the slit in the floor. Pass the guillotines in the gap, jump the sweeping blade, then wait before the door: only a GREEN lamp is open, and the flicker is the last warning.',
    lines: {
      death_jaw: ['Door wasn\'t hungry. Just snappy.', 'Doorframe one. Dummy nil.', 'EXIT wasn\'t a promise. It was a mouth.', 'I said wait for green. Mm, tasty.', 'Three feet from success. Door, three inches.'],
      death_spikes: ['Hidden spikes before the exit. Weird.', 'The floor was fine. I repeat, fine.', 'That slit was not a decoration.'],
      death_cut: ['Trimmed. So close to the exit. Ouch.', 'The blade just wanted to meet you.'],
      death_arrow: ['An arrow from nowhere. Surprised me too.'],
      hidden_trapdoor: ['A trapdoor. In "Almost There". Shocking.', 'You saw the exit. Not the floor. Priorities.'],
      hidden_pop: ['Spikes, ten feet from freedom. Our best.', 'You saw the exit. Not the spikes. Balance.'],
      hidden: ['A hidden hazard. Unlisted. Sorry.'],
      remember: ['You remember the spot. Now remember to jump.', 'So close again. Personal best. Wrong reason.'],
      complete: ['You arrived. I was sure it\'d eat you.', 'Passed. The door says "next time".'],
    },
    build() {
      return [
        E.room({ ceil: 50, floor: FL }), ceil(0, 960),
        floor(0, 150), E.trapdoor(150, 100), floor(250, 710), wall(960),
        E.sign(40, 112, 320, 66, ['ALMOST THERE', 'EXIT: THAT WAY ->'], { size: 22, fill: C.cream, wobble: true }),
        E.sign(670, 180, 150, 46, ['WAIT FOR GREEN'], { size: 16, fill: C.yellow, wobble: true }),
        E.deco((ctx) => { ctx.save(); ctx.setLineDash([6, 8]); ctx.strokeStyle = C.ink; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(768, FL - 2); ctx.lineTo(768, FL - 40); ctx.stroke(); ctx.restore(); }, 1),
        E.popSpikes(330, 60, { trigX0: 294, trigX1: 308, delay: 18 }),
        E.chopper({ items: [{ x: 470, w: 64, first: 30, period: 150, warn: 34 }, { x: 590, w: 64, first: 105, period: 150, warn: 34 }] }),
        E.railBlade({ x0: 676, x1: 748, y: FL - 26, r: 26, v: 3, wait: 40 }),
        E.popSpikes(806, 50, { trigX0: 776, trigX1: 792, delay: 14 }),
        E.jawDoor({ x: 868, y: 330, w: 64, h: 100, period: 170, green: 62, warn: 24, onKill: (g) => g.stamp('ALMOST.') }),
      ];
    },
  });

  /* 19 — Please Do Not Jump (Again). The sign lies. A saw in the floor makes you jump, and the ceiling has opinions about how high. */
  L.push({
    id: 19, name: 'Please Do Not Jump (Again)', rating: 83, subTop: true, w: 1800, spawn: { x: 60, y: FL }, doorX: 1722, doorR: 230,
    intro: ['Please do not jump. (Again.)', 'Still sincere. This time it\'s a lie.'],
    hint: 'Jumping is required, but TAP the jump: a full jump hits the ceiling. Stand still while an arrow passes at head height, then use it as a step over the pit. Three rivets means a trapdoor.',
    lines: {
      rules: ['Rules are suggestions.', 'We said please. Please is a suggestion.', 'Don\'t jump. (That was a suggestion.)'],
      death_saw: ['Sliced. You did jump. Just not far.', 'The saw obeyed the sign. You didn\'t.', 'Rules are suggestions. Saws aren\'t.'],
      death_cork: ['Head popped off. Short hops. It\'s in the manual.', 'Do not jump. Then jump. Then cap it.', 'Your head\'s the highest part. Briefly.'],
      death_arrow: ['Arrow in the jump lane. Other sign.', 'Don\'t jump. This one was true. Rare.'],
      death_fall: ['Gaps are hard. Falling\'s easy. Pick easy.', 'You tried the pit. It said no.'],
      death_spikes: ['Trapdoor. I said don\'t jump. You walked.', 'Spikes under the floor. A caring floor.'],
      hidden_ceil: ['A plate in the ceiling. Waiting, not hiding.', 'Short hops. Manual. Under "short hops".', 'Your head found the ceiling. Mutual.'],
      hidden_trapdoor: ['Trapdoor. Walking counts too.', 'Something under the floor liked you.'],
      hidden_pop: ['Hidden spikes. Tiny slit, big opinion.', 'The floor had a secret. Pointy.'],
      hidden: ['You obeyed the sign. The sign lied.'],
      remember: ['You remember. Short hops, long life.', 'The ceiling remembers you. Practicing.'],
      complete: ['Rules are suggestions. You took the hint.', 'You did what we said not to. Proud, legally.'],
    },
    build(g) {
      let said = false;
      return [
        E.room({ ceil: 50, floor: FL, w: 1800 }), ceil(0, 1800), wall(1800),
        floor(0, 600), E.belt(600, FL, 180, 110, -1.8), floor(780, 20), E.trapdoor(800, 100), floor(900, 60), E.pit(960, 220, FL),
        E.solid(1180, 320, 80, 220), floor(1260, 540),
        E.sign(48, 104, 372, 78, ['PLEASE DO', 'NOT JUMP.'], { size: 34, fill: C.yellow, wobble: true }),
        E.sign(440, 232, 200, 40, ['STILL: PLEASE NOT.'], { size: 15, fill: C.cream, wobble: true }),
        E.sign(960, 112, 220, 44, ['FREE ARROW STEP*'], { size: 16, fill: C.cream, wobble: true }),
        E.floorSaw(360, 60), E.hiddenCeil(340, 100, { y: 300, onKill: (gg) => gg.stamp('IT WAS A SUGGESTION.') }),
        E.railBlade({ x0: 620, x1: 756, y: FL - 26, r: 26, v: 3, wait: 36 }),
        E.arrowTurret({ x: 944, y: 360, dir: 1, first: 40, period: 300, tell: 36, speed: 16, len: 150, faceX: 1180, stick: 170, say: 'plat' }),
        E.floorSaw(1380, 60), E.hiddenCeil(1360, 100, { y: 300, onKill: (gg) => gg.stamp('IT WAS A SUGGESTION.') }),
        E.popSpikes(1520, 60, { trigX0: 1480, trigX1: 1495, delay: 16 }),
        E.door(1690, 330, 64, 100),
        { layer: 9, update(gg) { // the first jump gets a line, once per attempt
          const p = gg.p;
          if (!said && p.alive && !p.grounded && p.vy < -8 && gg.t > 4) { said = true; gg.say('rules'); }
        } },
      ];
    },
  });

  /* 20 — Employee Of The Month. A ceremony in your honour: callbacks to everything, a trophy, and a door that eats on a timer. */
  L.push({
    id: 20, name: 'Employee Of The Month', rating: 100, subTop: true, w: 2400, spawn: { x: 60, y: FL }, doorX: 2292, doorR: 260,
    intro: ['Tonight\'s guest of honour: Crash.', 'Don\'t stand under the trophy. Sincerely.'],
    hint: 'Callbacks: the fake exit is fake, the saw wants a TAP, the rivets are lying, the arrow is a step. At the stage, step in to light the spotlight, then back off and wait: the trophy falls where the ring closes. Climb it, then wait for the green lamp.',
    lines: {
      near_stage: ['Please step up for your award.', 'Applause. Imagine it. We recorded none.'],
      landed: ['Congrats. It was meant for you.', 'The trophy landed. Now it\'s stairs.'],
      death_trophy: ['Employee of the Month. Now of the pavement.', 'Honoured. Briefly. Then flattened.', 'Recognition has weight. Ninety kilos.', 'We told you. There was a sign.'],
      death_zap: ['A painted exit. Day-one trick. Again.', 'Fake door. Oldest trick. You fell.'],
      death_saw: ['Sliced in half. A tribute act.', 'A classic saw. Still works.'],
      death_cork: ['Head popped. Tap, don\'t hold. On the plaque.'],
      death_cut: ['Trimmed for the ceremony.', 'Couldn\'t let you leave untrimmed.'],
      death_arrow: ['An arrow! A cherished classic.', 'Archery. The audience loved that.'],
      death_spikes: ['Hidden spikes. Farewell gift.', 'A trapdoor! Saving that one.'],
      death_jaw: ['Last door of the show. Saving up.', 'Chewed at the last step. Classic.', 'Three feet from the exit. Door\'s hungry.'],
      death_fall: ['The gap misses you already.'],
      hidden_trapdoor: ['A trapdoor! Been saving that.', 'Three rivets. A classic. Like yours.', 'The floor heard you coming.'],
      hidden_pop: ['Hidden spikes. Farewell gift.', 'A hidden surprise. One per ceremony.', 'You didn\'t see it. House speciality.'],
      hidden_ceil: ['Ceiling popped your head. Tap, don\'t hold.', 'The ceiling. A classic. Still works.'],
      hidden: ['A hidden surprise. One per ceremony.'],
      remember: ['You remember. Excellent. Promotion material.', 'The spot waited for you. Balloons.'],
      complete: ['Employee of the Month. Don\'t get comfy.', 'You did it. More tests incoming.'],
    },
    build(g) {
      const st = { landed: false, t0: 0 };
      const cx = 1965;
      return [
        E.room({ ceil: 50, floor: FL, w: 2400 }), ceil(0, 2400), wall(2400),
        floor(0, 660), E.trapdoor(660, 100), floor(760, 100), E.pit(860, 220, FL), floor(1160, 1240),
        E.solid(280, 340, 150, 90), E.solid(1080, 320, 80, 220), E.solid(1996, 250, 44, 290),
        ledge(300, 250, 200),
        E.sign(40, 112, 330, 70, ['EMPLOYEE OF', 'THE MONTH CEREMONY'], { size: 22, fill: C.yellow, wobble: true }),
        E.sign(440, 120, 180, 46, ['EXIT ->  (ABOVE)'], { size: 14, fill: C.cream, wobble: true }),
        E.sign(520, 232, 150, 40, ['TAP, DO NOT HOLD'], { size: 13, fill: C.cream }),
        E.sign(1700, 110, 250, 70, ['PLEASE DO NOT STAND', 'UNDER THE TROPHY.'], { size: 20, fill: C.yellow, wobble: true }),
        E.door(410, 150, 64, 100, { painted: true }),
        E.floorSaw(520, 60), E.hiddenCeil(500, 100, { y: 300 }),
        E.arrowTurret({ x: 844, y: 360, dir: 1, first: 40, period: 300, tell: 36, speed: 16, len: 150, faceX: 1080, stick: 170, say: 'plat' }),
        E.chopper({ items: [{ x: 1330, w: 64, first: 40, period: 170, warn: 36 }, { x: 1450, w: 64, first: 125, period: 170, warn: 36 }] }),
        E.popSpikes(1580, 60, { trigX0: 1520, trigX1: 1540, delay: 16 }),
        E.deco((ctx, gg) => { // the stage lights: two pencil beams, nothing to do with the real thing
          ctx.save(); ctx.globalAlpha = 0.16; ctx.fillStyle = C.yellow;
          [[1820, 120], [2110, 80]].forEach((b) => { ctx.beginPath(); ctx.moveTo(b[0], 50); ctx.lineTo(cx - 90, FL); ctx.lineTo(cx + 90, FL); ctx.closePath(); ctx.fill(); });
          ctx.restore();
        }, 0),
        E.trophyDrop({ x: cx, trigX: 1860, delay: 56, w: 70, h: 92, hangY: 170, floorY: FL, onKill: TRUE_STAMP,
          onLand(gg) { st.landed = true; st.t0 = gg.t; gg.sfx('applause'); gg.say('landed'); } }),
        E.popSpikes(2170, 60, { trigX0: 2060, trigX1: 2150, delay: 14 }),
        E.jawDoor({ x: 2260, y: 330, w: 64, h: 100, period: 180, green: 62, warn: 24, enabled: () => st.landed, onKill: (gg) => gg.stamp('ALMOST.') }),
        E.deco((ctx, gg) => { // the curtain: hides the real exit until the trophy has landed, then goes up
          const k = st.landed ? Math.min(1, (gg.t - st.t0 - 12) / 50) : 0, kk = Math.max(0, k), bot = 430 - 380 * kk;
          if (bot <= 52) return;
          ctx.fillStyle = C.red; ctx.fillRect(2090, 50, 250, bot - 50);
          ctx.strokeStyle = C.ink; ctx.lineWidth = 3; ctx.strokeRect(2090, 50, 250, bot - 50);
          ctx.strokeStyle = 'rgba(0,0,0,.28)'; ctx.lineWidth = 2; for (let x = 2108; x < 2340; x += 22) { ctx.beginPath(); ctx.moveTo(x, 52); ctx.lineTo(x, bot - 2); ctx.stroke(); }
          ctx.fillStyle = C.yellow; ctx.fillRect(2090, bot - 12, 250, 10); ctx.strokeRect(2090, bot - 12, 250, 10);
          if (!st.landed) A.text(ctx, 'BACKSTAGE', 2215, 190, { size: 26, font: DP.FONT.display, color: C.cream });
        }, 3),
        E.deco((ctx) => { // the stage edge
          ctx.fillStyle = C.ink; ctx.fillRect(1660, FL - 6, 340, 6);
          ctx.fillStyle = C.yellow; for (let x = 1666; x < 1996; x += 30) ctx.fillRect(x, FL - 5, 14, 3);
        }, 1),
        { layer: 9, said: false, post(gg) { if (!this.said && gg.p.alive && gg.p.x > 1700) { this.said = true; gg.say('near_stage'); } } },
      ];
    },
  });
})();
