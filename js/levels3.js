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
    intro: ['Welcome to the Archery Range. Targets are provided. You are the target.', 'Please do not stand in the lane. Please also do not stand anywhere else.'],
    hint: 'Arrows only hurt while they fly. Stand still while one passes over your head, then climb the arrow once it sticks. Never jump in a lane. Floor tiles with three rivets are lying. The last turret fires twice.',
    lines: {
      step: ['An arrow in the wall. Free step. Do not tell the arrow.', 'Archery equipment doubles as furniture. Terms apply.', 'Climbing a weapon. Very on brand for this company.'],
      death_arrow: ['Bullseye. You were the bullseye.', 'Fletched. A fine feathered finish.', 'The turret does not aim. It simply knows.', 'The first arrow was a warning. You treated it as a suggestion.', 'Archery is geometry with consequences.', 'Two arrows. One jump. A tragic ratio.'],
      death_spikes: ['That spot had something under it. It was shy.', 'Hidden spikes. Hidden, like your options.', 'The floor was having a very private moment. You interrupted it.'],
      hidden_trapdoor: ['That tile had a trapdoor. Marketing calls it a "surprise exit".', 'Three rivets. We did tell you. In rivets.', 'The floor opened like it had been waiting. It had.'],
      hidden_pop: ['A slit in the floor. A very small slit. A very large spike.', 'The floor had a tiny secret. It was pointy.', 'Hidden spikes. Hidden, like your options.'],
      hidden: ['A hidden hazard. We prefer "unlisted".', 'You did not see it. It was wearing a floor costume.'],
      remember: ['You remember the spot. Good. Now remember the spikes.', 'Same tile. You are the only one who has not learned.', 'The floor remembers you fondly. The spikes more so.'],
      complete: ['You survived the Archery Range. The turrets are filing a complaint.', 'You are fully fletched. Please collect your arrow, which is yours now.', 'Passed. Several of your previous selves are still decorating the lane.'],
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
    intro: ['Paper Cutter, Department of Neatness. Please remain rectangular.', 'Everything here has been sharpened. Including the paperwork.'],
    hint: 'Walk in the gaps between guillotines and go when a blade has just come up. The ceiling blade only drops if you stand still, so keep tapping left and right while you wait. The corridor marked DANGER is the safe one.',
    lines: {
      death_cut: ['Trimmed to standard size. Standard is smaller.', 'A clean edge. We pride ourselves on edges.', 'You have been cut to the chase.', 'Filed under: formerly one piece.', 'The blade is not angry. The blade is thorough.', 'You stood still for the ceiling. The ceiling noticed.'],
      death_spikes: ['The cosy alcove was bait. The cosy part was the bait.', 'The sign said SAFE with an asterisk. You read the sign. You skipped the asterisk.', 'The floor stabbed you with kindness.'],
      death_fall: ['The pit was hard to miss. You missed it.', 'Gaps are not decorative.'],
      hidden_trapdoor: ['The tile had a trapdoor. Somebody had to say it.', 'Three rivets. We have a standing policy on rivets.', 'The floor gave way. Politely. In its own time.'],
      hidden_pop: ['A hidden hazard. In a lit alcove. We love irony.', 'The quiet corner was loud about it, in the end.', 'It looked safe because we paid a lamp to say so.'],
      hidden: ['A hidden hazard. We prefer "unlisted".'],
      remember: ['You know the spot. The spot knows you. It is mutual.', 'Maybe do not stand where the lamp is warm.', 'You are collecting the map of everywhere that hurts. It is almost complete.'],
      complete: ['You were trimmed to size and still arrived. We call that "tidy".', 'Test passed. Please collect your paper cuts at reception.', 'The cutter is closing for the day. Not because of you. Mostly.'],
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
    intro: ['Almost There. The exit is that way. It has always been that way.', 'It is visible from where you are standing. We assume that is a comfort.'],
    hint: 'Jump the three-rivet tile and the slit in the floor. Pass the guillotines in the gap, jump the sweeping blade, then wait before the door: only a GREEN lamp is open, and the flicker is the last warning.',
    lines: {
      death_jaw: ['The door was not hungry. It was just snappy.', 'Doorframe: one. Dummy: nil.', 'The EXIT sign was not a promise. It was a mouth.', 'We said wait for green. The door said "mm, tasty".', 'You were three feet from success. The door was three inches from your head.'],
      death_spikes: ['Hidden spikes. Right before the exit. We cannot imagine why.', 'The floor was fine. We repeat: the floor was fine.', 'The slit in the floor was not a decoration.'],
      death_cut: ['Trimmed. You were so close to the exit that it hurt.', 'The blade just wanted to meet you.'],
      death_arrow: ['An arrow, from nowhere. We are as surprised as you.'],
      hidden_trapdoor: ['A trapdoor. In a level called Almost There. Shocking.', 'You could see the exit. You could not see the floor. Priorities.'],
      hidden_pop: ['Hidden spikes, ten feet from freedom. Our best work.', 'The exit was visible. The spikes were not. We call that "balance".', 'The slit in the floor was not a decoration.'],
      hidden: ['A hidden hazard. We prefer "unlisted".'],
      remember: ['You remember the spot. Now remember to jump.', 'You are so very close, again. That is a personal best, for the wrong reason.'],
      complete: ['You arrived. We were sure the door would eat you. Our door is hurt.', 'Test passed. The door says "next time".'],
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
    intro: ['Please do not jump. (Again.)', 'We are still sincere. This time we mean it. This time it is a lie.'],
    hint: 'Jumping is required, but TAP the jump: a full jump hits the ceiling. Stand still while an arrow passes at head height, then use it as a step over the pit. Three rivets means a trapdoor.',
    lines: {
      rules: ['Rules are suggestions.', 'We said please. Please is also a suggestion.', 'Do not jump. (That was a suggestion.)'],
      death_saw: ['Sliced in half. You did, technically, jump. Not far enough.', 'The saw respected the sign. The sign did not respect you.', 'Rules are suggestions. Saws are not.'],
      death_cork: ['Head popped off at the ceiling. Short hops are in the manual.', 'We said do not jump. Then we said jump. Then we capped it. You are welcome.', 'Your head is the highest-reaching part of you. Briefly.'],
      death_arrow: ['An arrow in a jump lane. We put a sign up. The other sign.', 'Do not jump. This one was true. Rare.'],
      death_fall: ['Gaps are hard. Falling is easy. We recommend easy.', 'You tried the pit. The pit said no.'],
      death_spikes: ['Trapdoor. We did not say jump. We said do not jump. You walked.', 'Spikes under the floor. A very caring floor.'],
      hidden_ceil: ['There was a plate in the ceiling. It was not hiding from you. It was waiting.', 'Short hops. It is in the manual, under "short hops".', 'Your head found the ceiling. The ceiling found your head.'],
      hidden_trapdoor: ['Trapdoor. We did not say jump. We said do not jump. You walked.', 'Something under the floor liked you. A lot.'],
      hidden_pop: ['Hidden spikes. A very small slit, a very large opinion.', 'The floor had a secret. It was pointy.'],
      hidden: ['A hidden hazard. You obeyed the sign and the sign lied. Chaos!'],
      remember: ['You remember. Short hops, long life.', 'The ceiling remembers you. It is practicing.'],
      complete: ['Rules are suggestions. You took the hint.', 'You did what we said not to do. We are proud, in a legal sense.'],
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
    id: 20, name: 'Employee Of The Month', rating: 100, subTop: true, w: 2400, spawn: { x: 60, y: FL }, doorX: 2292, doorR: 260, retire: true,
    intro: ['Ladies and gentlemen: tonight\'s guest of honour, Crash.', 'Please remain seated. Please do not stand under the trophy. That one is sincere.'],
    hint: 'Callbacks: the fake exit is fake, the saw wants a TAP, the rivets are lying, the arrow is a step. At the stage, step in to light the spotlight, then back off and wait: the trophy falls where the ring closes. Climb it, then wait for the green lamp.',
    lines: {
      near_stage: ['Please step forward to receive your award.', 'Applause. Imagine applause. We recorded none.'],
      landed: ['Congratulations. It was meant for you.', 'The trophy has landed. It is now a staircase.'],
      death_trophy: ['Employee of the Month. Now employee of the pavement.', 'Honoured. Briefly. Then flattened.', 'Recognition has weight. About ninety kilos of it.', 'We told you. We have a sign. It is a good sign. It is honest.'],
      death_zap: ['A painted exit. We gave you one of these on day one. You remembered.', 'Fake door. The oldest trick in our book. You fell for the first page.'],
      death_saw: ['Sliced in half. A tribute act.', 'The saw was a classic. It still works.'],
      death_cork: ['Head popped off. Tap, do not hold. It is on the plaque.'],
      death_cut: ['Trimmed to size. For the ceremony.', 'We could not let you leave without a trim.'],
      death_arrow: ['An arrow! A cherished classic.', 'Archery. The audience loved that.'],
      death_spikes: ['Hidden spikes, as a farewell gift.', 'A trapdoor! We have been saving that.'],
      death_jaw: ['The final door. It had been saving up.', 'Chewed, at the last step. A traditional farewell.', 'Three feet from retirement. The door was hungry.'],
      death_fall: ['The gap remembers you. It misses you already.'],
      hidden_trapdoor: ['A trapdoor! We have been saving that.', 'Three rivets. A classic. Like the ones in your head.', 'The floor is a very good listener. It heard you coming.'],
      hidden_pop: ['Hidden spikes, as a farewell gift.', 'A hidden surprise. We keep one for every ceremony.', 'You did not see it. It is a speciality of the house.'],
      hidden_ceil: ['Head popped off by the ceiling. Tap, do not hold. It is on the plaque.', 'The ceiling is a classic. It still works.'],
      hidden: ['A hidden surprise. We keep one for every ceremony.'],
      remember: ['You remember. Excellent. This is how you get promoted.', 'The spot was waiting for you. It had balloons.'],
      complete: ['Employee retired. Thank you for your service.', 'You did it. We have no further tests. We will think of some.'],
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
