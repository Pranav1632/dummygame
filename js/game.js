/* game.js — the engine. Fixed 60 Hz simulation, one responsive platformer controller, physical corpse pieces,
   twelve ways to die, a half-second slow-mo zoom and an instant respawn.
   Golden rule: the controls never fight the player. Only the level lies. */
(function () {
  'use strict';
  const DP = window.DP, C = DP.C, A = DP.art, S = DP.audio;
  const W = 960, H = 540, DT = 1 / 60;
  const RUN = 3.6, ACC = 0.55, DEC = 0.7, AIRACC = 0.42, GRAV = 0.55, JUMP = 11, MAXFALL = 13;
  const ICE_ACC = 0.1, ICE_DEC = 0.022; // slippery floors (solid.slick): slow to start, slow to stop
  const GUM_RUN = 0.42, GUM_JUMP = 0.78;  // sticky gum (p.gumT, set by E.gum each frame): slow feet, weak jump
  const PW = 24, PH = 50;
  const MAX_PIECES = 130, MAX_PARTS = 420;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const ov = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;

  // UI fills these in; the engine only ever calls them.
  const hooks = (DP.hooks = {
    hud() {}, state() {}, subtitle() {}, report() {}, finale() {}, incident() {}, ratingHit() {}, easier() {}, fake() {}, pause() {}, mute() {}, hint() {}, stamp() {},
  });

  const G = (DP.game = {
    W: W, H: H, ctx: null, px: 1, state: 'idle', level: null, levelIdx: 0, ents: [], solids: [], pieces: [], parts: [], fxs: [], words: [],
    p: null, t: 0, timeScale: 1, paused: false, zk: 0, shake: 0, camX: 0, mem: {}, deathLog: [], levelDeaths: 0,
    hintOn: false, checkpoint: null, alpha: 0, inputOn: false, noRender: false, tagT: 0,
  });

  /* ================= input ================= */
  const input = (G.input = { left: false, right: false, jump: false, jumpPress: false, grab: false, grabPress: false, enterPress: false, anyPress: false });
  input.set = function (name, down) {
    if (down && !input[name]) { input.anyPress = true; if (name === 'jump') input.jumpPress = true; if (name === 'grab') input.grabPress = true; }
    input[name] = down;
  };
  input.clear = function () { input.left = input.right = input.jump = input.grab = false; input.jumpPress = input.grabPress = input.enterPress = input.anyPress = false; };
  const KEYS = {
    ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
    Space: 'jump', ArrowUp: 'jump', KeyW: 'jump', KeyZ: 'jump', KeyX: 'jump',
    KeyE: 'grab', ShiftLeft: 'grab', ShiftRight: 'grab', ArrowDown: 'grab', KeyS: 'grab', // catch a rope (levels with ropes)
  };
  window.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    DP.audio.init();
    const k = KEYS[e.code];
    if (e.code === 'KeyM') { hooks.mute(); return; }
    if (!G.inputOn) return;
    if (e.code === 'Escape' || e.code === 'KeyP') { if (!e.repeat) hooks.pause(); e.preventDefault(); return; }
    if (k) { e.preventDefault(); if (!e.repeat) input.set(k, true); return; }
    if (e.code === 'Enter') { if (!e.repeat) { input.enterPress = true; input.anyPress = true; } return; }
    if (e.code === 'KeyR' && !e.repeat && G.state === 'play') { G.restart(); }
  });
  window.addEventListener('keyup', (e) => {
    const k = KEYS[e.code]; if (k) { input.set(k, false); if (G.inputOn) e.preventDefault(); } // Space must never "click" a focused button mid-run
  });
  window.addEventListener('blur', () => input.clear());

  /* ================= physics helpers ================= */
  function moveX(b, solids, dx, res, bounce) {
    if (!dx) return;
    const ox = b.x;
    b.x += dx;
    for (let i = 0; i < solids.length; i++) {
      const s = solids[i];
      if (s.oneway || s.on === false) continue;
      if (ov(b, s)) {
        // already overlapping before this move (e.g. nudged into the floor by a pile): let the Y pass sort it out
        if (ov({ x: ox, y: b.y, w: b.w, h: b.h }, s)) continue;
        if (dx > 0) { b.x = s.x - b.w; res.r = true; } else { b.x = s.x + s.w; res.l = true; }
        res.wall = s;
        b.vx = bounce != null ? -b.vx * bounce : 0;
      }
    }
  }
  function moveY(b, solids, dy, res, bounce) {
    const prevBottom = b.y + b.h;
    b.y += dy;
    for (let i = 0; i < solids.length; i++) {
      const s = solids[i];
      if (s.on === false) continue;
      if (s.oneway) {
        if (dy >= 0 && prevBottom <= s.y + 0.6 && ov(b, s)) { b.y = s.y - b.h; res.d = true; res.ground = s; b.vy = bounce != null ? -b.vy * bounce : 0; }
        continue;
      }
      if (ov(b, s)) {
        if (dy >= 0) { b.y = s.y - b.h; res.d = true; res.ground = s; }
        else { b.y = s.y + s.h; res.u = true; res.ceil = s; }
        if (bounce != null) b.vy = Math.abs(b.vy) < 1.3 ? 0 : -b.vy * bounce; else b.vy = 0;
      }
    }
  }
  function moveBody(b, solids, bounce) {
    const res = { l: false, r: false, u: false, d: false, ground: null, wall: null, ceil: null };
    moveX(b, solids, b.vx, res, bounce);
    moveY(b, solids, b.vy, res, bounce);
    if (res.ground && res.ground.belt) moveX(b, solids, res.ground.belt, res, null);
    return res;
  }
  G.moveBody = moveBody;
  G.ov = ov;

  /* ================= small public API for entities ================= */
  G.hurt = function () { const p = G.p; return { x: p.x + 4, y: p.y + 4, w: p.w - 8, h: p.h - 6 }; };
  G.touching = function (r, pad) {
    const p = G.p; if (!p || !p.alive || G.state !== 'play') return false;
    pad = pad || 0;
    return ov(G.hurt(), { x: r.x - pad, y: r.y - pad, w: r.w + pad * 2, h: r.h + pad * 2 });
  };
  // Is something (Crash, or what's left of a previous Crash) resting in this rectangle?
  G.pressed = function (r) {
    const p = G.p;
    if (p && p.alive && ov({ x: p.x + 3, y: p.y + p.h - 5, w: p.w - 6, h: 8 }, r)) return 'player';
    for (let i = 0; i < G.pieces.length; i++) if (ov(G.pieces[i].b, r)) return 'piece';
    return null;
  };
  // a big red stamped message over the action ("SEE? I TOLD YOU."). Silent levels never use it.
  G.stamp = (txt) => { if (!(G.level && G.level.silent)) hooks.stamp(txt); };
  G.say = (key, a) => { if (DP.announcer) DP.announcer.event(G, key, a); };
  G.sfx = (n) => S.sfx(n);
  G.rumble = (n) => { G.shake = Math.max(G.shake, n); };
  G.centerOf = () => ({ x: G.p.x + G.p.w / 2, y: G.p.y + G.p.h / 2 });

  /* ================= level lifecycle ================= */
  G.start = function (idx) {
    G.levelIdx = idx; G.level = DP.levels[idx - 1];
    G.mem = {}; G.deathLog = []; G.levelDeaths = 0; G.hintOn = false; G.checkpoint = null;
    G.pieces.length = 0; G.parts.length = 0; G.fxs.length = 0; G.words.length = 0;
    G.paused = false; G.inputOn = true;
    input.clear();
    hooks.easier(false); hooks.hint(null);
    buildLevel(); spawn(true);
    G.state = 'play'; G.timeScale = 1; G.zk = 0;
    hooks.hud(); hooks.state('play');
    DP.announcer.levelStart(G);
  };
  G.restart = function () { // "R": no death recorded, leftovers stay
    if (G.state !== 'play') return;
    buildLevel(); spawn(false); hooks.hud();
  };
  G.stop = function () { // keep G.p: stop() can be called from inside an entity update (elevator finale), mid-step
    G.state = 'idle'; G.inputOn = false; G.level = null; G.ents = []; G.solids.length = 0; S.humsOff && S.humsOff(); hooks.state('idle');
  };

  function buildLevel() {
    const L = G.level;
    G.t = 0; G.tagT = 90; G.shake = 0;
    G.worldW = L.w || W;
    const list = L.build(G, DP.E) || [];
    G.ents = list.filter(Boolean).sort((a, b) => (a.layer == null ? 2 : a.layer) - (b.layer == null ? 2 : b.layer));
    hooks.fake('reset', false);
    collect();
  }
  function spawn(first) {
    const L = G.level, sp = G.checkpoint || L.spawn;
    G.p = {
      x: sp.x - PW / 2, y: sp.y - PH - (first ? 0 : 34), w: PW, h: PH, vx: 0, vy: 0, px: 0, py: 0, f: sp.f || 1, grounded: false, coyote: 0, jumpBuf: 0,
      ph: 0, alive: true, mode: 'walk', hs: { x: 0, y: 0, vx: 0, vy: 0 }, arm: { v: 0, x: 0 }, lean: 0, sy: 1, faceT: 26, faceKind: 'dazed', bounceN: 0, compress: 0, ground: null,
    };
    G.p.px = G.p.x; G.p.py = G.p.y;
    G.camX = camTarget(); G.sp = { x: sp.x, y: sp.y };
    if (L.onSpawn) L.onSpawn(G, G.p);
    collect();
  }
  function camTarget() {
    const ww = G.worldW; if (ww <= W) return 0;
    return clamp(G.p.x + G.p.w / 2 - W / 2 + G.p.f * 60, 0, ww - W);
  }
  function respawn() {
    G.state = 'play'; G.timeScale = 1; G.zk = 0; acc = 0;
    S.sfx('respawn');
    buildLevel(); spawn(false);
    if (G.levelDeaths >= 8 && !G.hintOn) hooks.easier(true);
    hooks.hud();
  }
  function collect() {
    const L = G.solids; L.length = 0;
    for (const e of G.ents) {
      if (e.solid && e.solid.on !== false) L.push(e.solid);
      if (e.solids) for (const s of e.solids) if (s.on !== false) L.push(s);
    }
    for (const pc of G.pieces) if (pc.settled && pc.plat) L.push(pc.plat);
  }

  G.complete = function (how) {
    if (G.state !== 'play') return;
    how = how || {};
    G.state = 'exiting'; G.exitT = 0; G.exitHow = how;
    G.p.alive = false; G.p.exiting = true;
    S.sfx(how.sfx || 'ding');
    hooks.easier(false);
  };
  function finishLevel() {
    const rep = buildReport();
    DP.store.complete(G.levelIdx, rep.deaths);
    G.state = 'report'; G.inputOn = false;
    S.humsOff && S.humsOff();
    DP.announcer.onComplete(G, rep);
    hooks.report(rep);
  }
  G.finishGame = function () { // level 10 elevator
    if (G.state !== 'play' && G.state !== 'exiting' && G.state !== 'cine') return;
    const rep = buildReport();
    DP.store.complete(G.levelIdx, rep.deaths);
    G.state = 'report'; G.inputOn = false;
    S.humsOff && S.humsOff();
    hooks.finale(rep);
  };
  function buildReport() {
    const D = DP.DEATHS, log = G.deathLog, counts = {};
    log.forEach((d) => { counts[d.type] = (counts[d.type] || 0) + 1; });
    let top = null; for (const k in counts) if (!top || counts[k] > counts[top]) top = k;
    let fun = null;
    log.forEach((d) => { const w = D[d.type].funny + (counts[d.type] > 2 ? 1 : 0); if (!fun || w > fun.w) fun = { w: w, d: d }; });
    const L = G.level;
    return {
      id: G.levelIdx, name: L.name, deaths: log.length, top: top, rating: G.rating(),
      cause: top ? D[top].cause : 'None. Suspiciously clean.',
      funniest: fun ? D[fun.d.type].label + ' (Unit #' + fun.d.unit + ')' : 'None. We are disappointed.',
      result: log.length >= 8 ? 'PASSED (BARELY)' : 'PASSED*',
    };
  }
  G.buildReport = buildReport;
  G.rating = function () { return Math.max(0, G.level.rating - G.levelDeaths * 3); };

  /* ================= player ================= */
  function spring(o, target, k, damp) { o.v = (o.v + (target - o.x) * k) * damp; o.x += o.v; }

  function updatePlayer() {
    const p = G.p;
    p.px = p.x; p.py = p.y;
    if (p.mode === 'cannon') { p.vx = p.vy = 0; return; } // the Cannon entity drives Crash while he's loaded
    if (p.mode === 'hang') return; // so does a Rope, while he's holding on
    let jumpPress = input.jumpPress; input.jumpPress = false;
    if (p.mode === 'flying') return updateFlying();
    if (p.mode === 'pogo') return updatePogo(jumpPress);

    if (p.tangle > 0) p.tangle--; // tangled in a rope: no steering for a moment
    const inx = p.tangle > 0 ? 0 : (input.right ? 1 : 0) - (input.left ? 1 : 0);
    if (inx) p.f = inx;
    if (p.grounded && p.faceT <= 0 && inx) p.ph += Math.abs(p.vx) * 0.075;
    const gum = p.gumT > 0, slick = p.grounded && p.ground && p.ground.slick && !gum;
    if (p.gumT > 0) p.gumT--;
    const target = inx * RUN * (gum ? GUM_RUN : 1), acc = p.grounded ? (slick ? ICE_ACC : gum ? 1.1 : ACC) : AIRACC;
    if (inx) {
      const turning = Math.sign(p.vx) !== inx && Math.abs(p.vx) > 0.5;
      p.vx += clamp(target - p.vx, -(turning ? acc * 1.6 : acc), turning ? acc * 1.6 : acc);
    } else {
      const d = p.grounded ? (slick ? ICE_DEC : DEC) : 0.12;
      p.vx = Math.abs(p.vx) <= d ? 0 : p.vx - Math.sign(p.vx) * d;
    }
    if (jumpPress) p.jumpBuf = 7; else if (p.jumpBuf > 0) p.jumpBuf--;
    if (p.grounded) p.coyote = 6; else if (p.coyote > 0) p.coyote--;
    if (p.jumpBuf > 0 && p.coyote > 0) {
      p.vy = -JUMP * (gum ? GUM_JUMP : 1); p.coyote = 0; p.jumpBuf = 0; p.grounded = false; p.sy = 1.16; S.sfx('jump');
    }
    // variable jump height: letting go early cuts the rise, never the control
    const g = p.vy < 0 && !input.jump && !(p.padT > 0) ? GRAV * 2.1 : GRAV; // (a bounce pad's throw is pure ballistic)
    if (p.padT > 0) p.padT--;
    p.vy = Math.min(MAXFALL, p.vy + g);
    const wasAir = !p.grounded, vyBefore = p.vy;
    const res = moveBody(p, G.solids);
    p.ground = res.ground;
    p.grounded = res.d;
    if (res.d && wasAir && vyBefore > 4) {
      p.sy = vyBefore > 9 ? 0.74 : 0.86; S.sfx('land');
      if (vyBefore > 11) { p.faceT = 14; p.faceKind = 'dazed'; }
    }
    bounds(p);
    if (p.y > H + 70) G.kill('fall', { x: p.x });
  }
  function bounds(p) {
    if (p.x < 0) { p.x = 0; p.vx = Math.max(0, p.vx); }
    if (p.x + p.w > G.worldW) { p.x = G.worldW - p.w; p.vx = Math.min(0, p.vx); }
  }

  // Pogo: auto-bounces, each bounce a little higher. Jump = bail out. Left/right drift in the air.
  const POGO = { base: 9.2, inc: 1.45, cap: 19.5, len: 24 };
  G.POGO = POGO;
  function updatePogo(jumpPress) {
    const p = G.p;
    const inx = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    if (inx) p.f = inx;
    p.vx += clamp(inx * 3.2 - p.vx, -0.34, 0.34);
    if (!inx) p.vx *= 0.985;
    p.vy = Math.min(MAXFALL + 3, p.vy + GRAV);
    if (jumpPress) { // bail: shrink back to Crash-size, keep whatever the bounce gave us
      p.mode = 'walk'; p.h = PH; p.y += POGO.len; p.vy = Math.min(p.vy, -1); p.sy = 1.1; S.sfx('boing');
      p.bailT = 30; return;
    }
    const res = moveBody(p, G.solids);
    p.ground = res.ground; p.grounded = false;
    if (res.d) {
      p.bounceN++; p.vy = -Math.min(POGO.base + POGO.inc * p.bounceN, POGO.cap); p.compress = 8; S.sfx('bounce');
    }
    if (p.compress > 0) p.compress--;
    bounds(p);
  }

  function updateFlying() {
    const p = G.p;
    p.vy = Math.min(16, p.vy + 0.45);
    p.rot = (p.rot || 0) + 0.2 * p.f;
    const res = moveBody(p, G.solids);
    if (res.d && res.ground && res.ground.landOk) {
      p.mode = 'walk'; p.grounded = true; p.vx = 0; p.vy = 0; p.rot = 0; p.sy = 0.8; p.killType = null; S.sfx('land'); G.say('landed');
      return;
    }
    if (res.l || res.r || res.u || res.d) {
      const hitWall = res.l || res.r;
      G.kill(p.killType || 'cannon', { vx: p.vx, vy: p.vy, wall: hitWall, dirx: res.r ? -1 : res.l ? 1 : 0, diry: res.d ? -1 : res.u ? 1 : 0, vxPre: p.fx || 8 });
      return;
    }
    if (p.y > H + 70 || p.x < -40 || p.x > G.worldW + 40) G.kill('fall', { x: p.x });
  }

  function poseOf(p, a) {
    const x = lerp(p.px, p.x, a) + p.w / 2, y = lerp(p.py, p.y, a) + p.h;
    const mode = p.mode;
    let face = 'calm';
    if (p.faceT > 0) face = p.faceKind;
    else if (mode === 'pogo' || mode === 'flying') face = 'shocked';
    else if (!p.grounded && p.vy > 7.5) face = 'shocked';
    else if (G.nearDanger) face = 'worried';
    const blink = (G.t + 40) % 200 < 6;
    const run = clamp(Math.abs(p.vx) / RUN, 0, 1);
    const inAir = mode === 'pogo' || mode === 'flying' || mode === 'cannon' ? true : !p.grounded;
    return {
      f: p.f, ph: p.ph, run: run, inAir: inAir, air: clamp(p.vy / 9, -1, 1), hx: p.hs.x, hy: p.hs.y, a1: p.arm.x, a2: 0, lean: p.lean + (mode === 'flying' ? p.rot || 0 : 0),
      sx: 1 / Math.sqrt(p.sy), sy: p.sy, face: face, look: clamp(p.vx / RUN, -1, 1), blink: blink, shadow: p.grounded && mode === 'walk', t: G.t,
      fwd: mode === 'pogo', flail: mode === 'flying' ? 0.7 : 0,
    };
  }
  function animatePlayer(p) {
    p.hs.vx = (p.hs.vx + (clamp(-p.vx * 0.9, -4, 4) - p.hs.x) * 0.3) * 0.72; p.hs.x += p.hs.vx;
    p.hs.vy = (p.hs.vy + (clamp(-p.vy * 0.35, -3, 3) - p.hs.y) * 0.3) * 0.72; p.hs.y += p.hs.vy;
    spring(p.arm, clamp(-p.vx * 0.12, -0.5, 0.5), 0.2, 0.7);
    p.lean = lerp(p.lean, clamp(p.vx / RUN * 0.13, -0.15, 0.15), 0.25);
    p.sy = lerp(p.sy, 1, 0.2);
    if (p.faceT > 0) p.faceT--;
    if (p.grounded && Math.abs(p.vx) > 1 && (G.t % 14 === 0)) S.sfx('step');
  }

  /* ================= pieces, particles, words, fx ================= */
  const PART_LIST = [['head', 0, -47], ['torso', 0, -30], ['uArm', -8, -36], ['uArm', 8, -36], ['lArm', -9, -28], ['lArm', 9, -28], ['hand', -10, -22], ['hand', 10, -22],
    ['uLeg', -3, -19], ['uLeg', 3, -19], ['lLeg', -3, -10], ['lLeg', 3, -10], ['foot', -2, -3], ['foot', 4, -3]];

  G.addPiece = function (o) {
    const r = A.partR[o.kind] || 5;
    const pc = {
      kind: o.kind, r: r, a: o.a || 0, va: o.va || 0, st: o.st || 'normal', face: o.face || 'dazed', alt: o.alt, k: o.k,
      b: { x: o.x - r, y: o.y - r, w: r * 2, h: r * 2, vx: o.vx || 0, vy: o.vy || 0 }, bounce: o.bounce == null ? 0.42 : o.bounce,
      still: 0, settled: false, plat: null, big: r >= 6,
    };
    G.pieces.push(pc);
    if (G.pieces.length > MAX_PIECES) G.pieces.shift();
    return pc;
  };
  function updatePieces() {
    const ps = G.pieces, solids = G.solids;
    for (let i = ps.length - 1; i >= 0; i--) {
      const pc = ps[i], b = pc.b;
      b.vy = Math.min(14, b.vy + 0.5);
      const res = moveBody(b, solids, pc.bounce);
      if (res.d) { b.vx *= 0.82; pc.va *= 0.7; if (Math.abs(b.vy) > 3) S.sfx(pc.r >= 8 ? 'clonk' : 'tink'); }
      if (res.l || res.r) pc.va *= 0.8;
      // the bottom of the screen is a floor for leftovers, so pit deaths still leave a mess to look at
      if (b.y + b.h > H - 3 && b.y < H + 400 && !pc.fell) { b.y = H - 3 - b.h; b.vy = Math.abs(b.vy) < 1.5 ? 0 : -b.vy * 0.55; b.vx *= 0.85; res.d = true; }
      if (b.x < 0) { b.x = 0; b.vx = Math.abs(b.vx); }
      if (b.x + b.w > G.worldW) { b.x = G.worldW - b.w; b.vx = -Math.abs(b.vx); }
      pc.a += pc.va; pc.va *= 0.99;
      const sp = Math.abs(b.vx) + Math.abs(b.vy);
      if (res.d && sp < 0.6) { pc.still++; pc.va *= 0.8; } else pc.still = 0;
      pc.settled = pc.still > 14;
      if (pc.settled && pc.big) pc.plat = { x: b.x, y: b.y + 3, w: b.w, h: 6, oneway: true, piece: true };
      else pc.plat = null;
    }
    // piece-on-piece: soft circles so leftovers pile up and can be stood on
    for (let i = 0; i < ps.length; i++) {
      const a = ps[i], ab = a.b, ax = ab.x + a.r, ay = ab.y + a.r;
      for (let j = i + 1; j < ps.length; j++) {
        const c = ps[j], cb = c.b, dx = cb.x + c.r - ax, dy = cb.y + c.r - ay, md = (a.r + c.r) * 0.85;
        if (Math.abs(dx) > md || Math.abs(dy) > md) continue;
        const d = Math.sqrt(dx * dx + dy * dy) || 0.01;
        if (d >= md) continue;
        const nx = dx / d, ny = dy / d, push = (md - d) / 2;
        if (!(a.settled && c.settled)) {
          ab.x -= nx * push; ab.y -= ny * push; cb.x += nx * push; cb.y += ny * push;
          if (Math.abs(ny) > 0.55) { const up = ny > 0 ? a : c; up.b.vy = Math.min(up.b.vy, 0) * 0.3; up.still = Math.max(0, up.still - 1); }
          ab.vx -= nx * 0.05; cb.vx += nx * 0.05;
        }
      }
    }
    for (let i = ps.length - 1; i >= 0; i--) if (ps[i].b.y > H + 500) ps.splice(i, 1);
  }

  G.puff = function (k, x, y, n, o) {
    o = o || {};
    for (let i = 0; i < n; i++) {
      if (G.parts.length > MAX_PARTS) G.parts.shift();
      const a = o.dir != null ? o.dir + (Math.random() - 0.5) * (o.arc == null ? 1.6 : o.arc) : Math.random() * Math.PI * 2;
      const sp = (o.sp || 4) * (0.35 + Math.random() * 0.9);
      G.parts.push({
        k: k, x: x + (Math.random() - 0.5) * (o.spread || 6), y: y + (Math.random() - 0.5) * (o.spread || 6), vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - (o.up || 0),
        g: o.g == null ? (k === 'smoke' ? -0.03 : k === 'spark' ? 0.15 : 0.32) : o.g, life: (o.life || 50) * (0.7 + Math.random() * 0.6), max: 1, s: (o.s || 4) * (0.7 + Math.random() * 0.7),
        r: Math.random() * 6.28, vr: (Math.random() - 0.5) * 0.5, c: o.c || [C.yellow, C.red, C.teal, C.ink, C.cream][i % 5],
      });
      G.parts[G.parts.length - 1].max = G.parts[G.parts.length - 1].life;
    }
  };
  function updateParts() {
    const ps = G.parts, solids = G.solids;
    for (let i = ps.length - 1; i >= 0; i--) {
      const q = ps[i];
      q.life--; if (q.life <= 0) { ps.splice(i, 1); continue; }
      q.vy += q.g; q.x += q.vx; q.y += q.vy; q.r += q.vr;
      if (q.k === 'smoke') { q.s += 0.12; q.vx *= 0.98; }
      if (q.k === 'ring') { q.s += q.vx; q.vx *= 0.9; q.vy = 0; }
      if (q.k === 'bolt' || q.k === 'spring' || q.k === 'stuff') {
        for (let j = 0; j < solids.length; j++) {
          const s = solids[j];
          if (s.oneway || s.on === false) continue;
          if (q.x > s.x && q.x < s.x + s.w && q.y > s.y && q.y < s.y + 12 && q.vy > 0) { q.y = s.y; q.vy = -q.vy * 0.45; q.vx *= 0.8; q.vr *= 0.5; if (q.k === 'bolt' && Math.abs(q.vy) > 2) S.sfx('tink'); break; }
        }
      }
    }
  }
  function drawPart(ctx, q) {
    const fade = q.life < 14 ? q.life / 14 : 1;
    ctx.save();
    ctx.translate(q.x, q.y);
    switch (q.k) {
      case 'stuff': ctx.rotate(q.r); ctx.beginPath(); ctx.arc(0, 0, q.s, 0, 6.3); ctx.arc(q.s * 0.7, q.s * 0.3, q.s * 0.7, 0, 6.3); ctx.fillStyle = C.cream; ctx.fill(); A.ol(ctx, 1.8); ctx.stroke(); break;
      case 'bolt': ctx.rotate(q.r); ctx.beginPath(); for (let i = 0; i < 6; i++) { const a = i * 1.047; ctx.lineTo(Math.cos(a) * q.s, Math.sin(a) * q.s); } ctx.closePath(); ctx.fillStyle = C.grey; ctx.fill(); A.ol(ctx, 1.8); ctx.stroke(); ctx.beginPath(); ctx.arc(0, 0, q.s * 0.35, 0, 6.3); ctx.stroke(); break;
      case 'spring': ctx.rotate(q.r); A.ol(ctx, 2.2); ctx.beginPath(); ctx.moveTo(-q.s * 1.6, 0); for (let i = 0; i < 5; i++) { ctx.lineTo(-q.s * 1.6 + (i + 0.5) * q.s * 0.64, i % 2 ? q.s * 0.7 : -q.s * 0.7); } ctx.lineTo(q.s * 1.6, 0); ctx.stroke(); break;
      case 'conf': ctx.rotate(q.r); ctx.globalAlpha = fade; ctx.fillStyle = q.c; ctx.fillRect(-q.s, -q.s * 0.5, q.s * 2, q.s); ctx.strokeStyle = C.ink; ctx.lineWidth = 1.2; ctx.strokeRect(-q.s, -q.s * 0.5, q.s * 2, q.s); break;
      case 'spark': ctx.globalAlpha = fade; ctx.rotate(Math.atan2(q.vy, q.vx)); ctx.fillStyle = C.yellow; ctx.fillRect(-q.s * 1.4, -1.4, q.s * 2.8, 2.8); ctx.strokeStyle = C.ink; ctx.lineWidth = 1; ctx.strokeRect(-q.s * 1.4, -1.4, q.s * 2.8, 2.8); break;
      case 'smoke': ctx.globalAlpha = 0.75 * fade * Math.min(1, q.life / q.max * 1.6); ctx.beginPath(); ctx.arc(0, 0, q.s, 0, 6.3); ctx.fillStyle = C.grey; ctx.fill(); A.ol(ctx, 2); ctx.stroke(); break;
      case 'ash': ctx.rotate(q.r); ctx.globalAlpha = fade; ctx.fillStyle = q.c === C.ink ? C.ink : C.grey; ctx.fillRect(-q.s * 0.5, -q.s * 0.3, q.s, q.s * 0.6); break;
      case 'star': ctx.rotate(q.r); ctx.globalAlpha = fade; ctx.beginPath(); for (let i = 0; i < 8; i++) { const rad = i % 2 ? q.s * 0.45 : q.s; ctx.lineTo(Math.cos(i * 0.785) * rad, Math.sin(i * 0.785) * rad); } ctx.closePath(); ctx.fillStyle = C.yellow; ctx.fill(); A.ol(ctx, 1.8); ctx.stroke(); break;
      case 'ring': ctx.globalAlpha = fade * 0.9; ctx.beginPath(); ctx.arc(0, 0, q.s, 0, 6.3); A.ol(ctx, 4); ctx.stroke(); break;
      case 'slash': ctx.rotate(q.r); ctx.globalAlpha = fade; ctx.fillStyle = C.ink; ctx.fillRect(-q.s, -2.5, q.s * 2, 5); break;
      default: break;
    }
    ctx.restore();
  }

  G.word = function (txt, x, y) {
    if (G.level && G.level.silent) return; // silent levels have no text at all, not even comic words
    G.words.push({ txt: txt, x: clamp(x, 90, G.worldW - 90), y: clamp(y - 92, 70, H - 150), t: 0, rot: (Math.random() - 0.5) * 0.25, seed: (txt.length * 31) | 0 });
  };
  G.addFx = function (d, dur, poseFn, done, over) {
    const f = { t: 0, dur: dur, x: d.x, y: d.y, poseFn: poseFn, done: done, over: over, base: d.pose, d: d, rng: d.rng };
    G.fxs.push(f);
    return f;
  };
  function updateFx() {
    for (let i = G.fxs.length - 1; i >= 0; i--) {
      const f = G.fxs[i];
      f.t++;
      if (f.t >= f.dur) { G.fxs.splice(i, 1); if (f.done) f.done(); }
    }
    for (let i = G.words.length - 1; i >= 0; i--) { const w = G.words[i]; w.t++; if (w.t > 70) G.words.splice(i, 1); }
  }

  // Throw Crash through the air with a fixed impulse (bomb blasts). Lands on any solid marked landOk; anything else is a wall.
  G.launch = function (vx, vy, killType) {
    const p = G.p; if (!p || !p.alive) return;
    p.mode = 'flying'; p.vx = vx; p.vy = vy; p.fx = Math.abs(vx); p.rot = 0; p.killType = killType || 'bomb'; p.grounded = false; p.f = vx < 0 ? -1 : 1;
  };

  /* ================= deaths ================= */
  const flashOK = () => DP.store.data.settings.flash;
  function explode(d, o) {
    const r = d.rng;
    PART_LIST.forEach((pt) => {
      const k = pt[0], ox = pt[1], oy = pt[2];
      if (o.only && o.only.indexOf(k) < 0) return;
      if (o.skip && o.skip.indexOf(k) >= 0) return;
      const vx = (o.vx || 0) + (r() - 0.5) * (o.sx == null ? 4 : o.sx) + ox * (o.fan || 0) * d.f;
      const vy = (o.vy || 0) + (r() - 0.5) * (o.sy == null ? 4 : o.sy) + (k === 'head' ? o.headVy || 0 : 0);
      G.addPiece({ kind: k, x: d.cx + ox * d.f * 0.6, y: d.y + oy, vx: vx, vy: vy, a: (r() - 0.5) * 2, va: (r() - 0.5) * (o.spin == null ? 0.5 : o.spin), st: o.st, face: o.face, bounce: o.bounce });
    });
  }
  function bits(d, o) {
    o = o || {};
    G.puff('stuff', d.cx, d.cy, o.stuff == null ? 14 : o.stuff, { sp: o.sp || 5, up: 2, s: 4, dir: o.dir, arc: o.arc });
    G.puff('bolt', d.cx, d.cy, o.bolt == null ? 5 : o.bolt, { sp: (o.sp || 5) * 1.1, up: 3, s: 3.4, dir: o.dir, arc: o.arc });
    G.puff('spring', d.cx, d.cy, o.spring == null ? 2 : o.spring, { sp: (o.sp || 5) * 0.9, up: 3, s: 3.6, dir: o.dir, arc: o.arc });
    G.puff('conf', d.cx, d.cy, o.conf == null ? 14 : o.conf, { sp: (o.sp || 5) * 1.2, up: 3, s: 3.6, g: 0.12, life: 80, dir: o.dir, arc: o.arc });
  }

  const DEATH = {
    // painted door / bad button: the skeleton flash
    zap(d) {
      G.sfx('zap'); G.word('ZZZAP!', d.cx, d.cy);
      const ok = flashOK();
      G.addFx(d, 12, (t) => ({ style: ok ? (t % 4 < 2 ? 'skeleton' : 'normal') : 'skeleton', face: 'dead', ox: (d.rng() - 0.5) * 2.2, inAir: false }),
        () => {
          explode(d, { vy: -3, sy: 2, sx: 2.4, st: 'charred', face: 'dead' });
          bits(d, { stuff: 6, conf: 10 }); G.puff('smoke', d.cx, d.cy, 6, { sp: 1.2, up: 1, s: 5, life: 60 });
        },
        (ctx, t) => {
          const r = A.rng(t * 17 + 3);
          ctx.save(); ctx.translate(d.x, d.y - 28); ctx.lineJoin = 'miter';
          for (let k = 0; k < (ok ? 5 : 3); k++) {
            ctx.beginPath(); let x = (r() - 0.5) * 20, y = (r() - 0.5) * 50; ctx.moveTo(x, y);
            for (let s = 0; s < 4; s++) { x += (r() - 0.5) * 26; y += (r() - 0.5) * 26; ctx.lineTo(x, y); }
            ctx.lineWidth = 5; ctx.strokeStyle = C.ink; ctx.stroke(); ctx.lineWidth = 2.4; ctx.strokeStyle = C.yellow; ctx.stroke();
          }
          ctx.restore();
        });
      G.puff('spark', d.cx, d.cy, 14, { sp: 6, s: 4, life: 24 });
    },
    // sliced in half
    saw(d) {
      G.sfx('saw'); G.word('SLICE!', d.cx, d.cy);
      const top = ['head', 'uArm', 'lArm', 'hand'], r = d.rng, f = d.f;
      PART_LIST.forEach((pt) => {
        const k = pt[0];
        if (k === 'torso') return; // replaced by two halves below
        const isTop = top.indexOf(k) >= 0;
        G.addPiece({ kind: k, x: d.cx + pt[1] * f * 0.6, y: d.y + pt[2], vx: (isTop ? -2.6 : 3) * f + (r() - 0.5) * 2, vy: isTop ? -8 - r() * 3 : -3 - r() * 2, a: r() - 0.5, va: (r() - 0.5) * 0.5 });
      });
      G.addPiece({ kind: 'torsoTop', x: d.cx, y: d.y - 34, vx: -2.2 * f, vy: -9, a: -0.3, va: -0.25 * f });
      G.addPiece({ kind: 'torsoBot', x: d.cx, y: d.y - 24, vx: 2.6 * f, vy: -4, a: 0.2, va: 0.2 * f });
      bits(d, { stuff: 20, conf: 6, bolt: 6 });
      G.puff('spark', d.cx, d.cy, 12, { sp: 7, s: 4, life: 22 });
      G.puff('slash', d.cx, d.cy, 1, { sp: 0, s: 34, life: 8, g: 0 }); G.parts[G.parts.length - 1].r = -0.7; G.parts[G.parts.length - 1].vr = 0;
    },
    // flattened
    pancake(d) {
      G.sfx('splat'); G.word('SPLAT!', d.cx, d.cy);
      G.addFx(d, 7, (t) => ({ sy: Math.max(0.08, 1 - t * 0.14), sx: 1 + t * 0.12, face: 'flat', inAir: false }), () => {
        G.addPiece({ kind: 'pancake', x: d.cx, y: d.y - 3.4, vx: 0, vy: 0, bounce: 0 });
        bits(d, { stuff: 16, dir: 0, arc: 6.3, sp: 6, conf: 12 });
        G.puff('smoke', d.cx, d.y - 4, 4, { sp: 1, s: 5, life: 30 });
      });
    },
    // launched into a wall by the cannon
    cannon(d) {
      const info = d.info; G.sfx('cannonhit'); G.word('BONK!', d.cx, d.cy);
      const bx = (info.dirx || 0) * 3.4, by = (info.diry || 0) * 3.4;
      explode(d, { vx: bx, vy: by - 2, sx: 6, sy: 6, spin: 0.9, bounce: 0.5 });
      bits(d, { stuff: 22, conf: 14, bolt: 6, sp: 7 });
      G.puff('star', d.cx, d.cy, 7, { sp: 5, s: 7, life: 36, g: 0.05 });
      G.puff('ring', d.cx, d.cy, 1, { s: 6, life: 18 }); G.parts[G.parts.length - 1].vx = 5;
    },
    // burned to a cartoon crisp
    crisp(d) {
      G.sfx('fire'); G.word('SIZZLE!', d.cx, d.cy);
      G.addFx(d, 11, (t) => ({ style: t > 1 ? 'charred' : 'normal', face: 'shocked', ox: Math.sin(t * 2) * 0.8, inAir: false }), () => {
        explode(d, { vy: -2, sy: 2, sx: 2, st: 'charred', face: 'dead' });
        G.puff('ash', d.cx, d.cy, 24, { sp: 3, up: 3, s: 5, life: 80, g: 0.08, c: C.ink });
        G.puff('smoke', d.cx, d.cy, 5, { sp: 1, s: 6, life: 70 });
      }, (ctx, t) => { // flames (ink + yellow flat flicks) lick the body
        const r = A.rng(t * 5 + 11);
        for (let i = 0; i < 6; i++) {
          const fx = d.x + (i - 2.5) * 6, fh = 14 + r() * 22;
          ctx.beginPath(); ctx.moveTo(fx - 5, d.y - 4); ctx.quadraticCurveTo(fx - 3, d.y - fh * 0.7, fx + (r() - 0.5) * 6, d.y - fh - 6); ctx.quadraticCurveTo(fx + 4, d.y - fh * 0.5, fx + 5, d.y - 4); ctx.closePath();
          ctx.fillStyle = i % 2 ? C.yellow : C.red; ctx.fill(); A.ol(ctx, 2.4); ctx.stroke();
        }
      });
      G.puff('spark', d.cx, d.cy, 10, { sp: 3, up: 3, s: 3, life: 30 });
    },
    // chewed by gears, only a shoe survives
    gears(d) {
      G.sfx('crunch'); G.word('CRUNCH!', d.cx, d.cy);
      bits(d, { stuff: 22, conf: 8, bolt: 12, spring: 5, sp: 6, dir: -1.57, arc: 1.4 });
      G.addPiece({ kind: 'foot', x: d.cx, y: d.cy, vx: 2.6 * d.f, vy: -11, a: 0, va: 0.5, bounce: 0.55 });
      G.puff('spark', d.cx, d.cy, 14, { sp: 6, s: 4, life: 22, dir: -1.57, arc: 1.6 });
      G.puff('smoke', d.cx, d.cy, 4, { sp: 1.5, up: 1, s: 5, life: 50 });
    },
    // stretched by a spring, then SPROING
    stretch(d) {
      G.sfx('stretch'); G.word('SPROING!', d.cx, d.cy);
      G.addFx(d, 10, (t) => ({ sy: 1 + t * 0.22, sx: Math.max(0.4, 1 - t * 0.07), face: 'shocked', inAir: true, air: 0.5, run: 0 }), () => {
        explode(d, { vy: -4, sy: 6, sx: 7, spin: 0.7, headVy: -10 });
        bits(d, { stuff: 12, spring: 5, conf: 12, bolt: 6, sp: 6 });
        G.sfx('boing');
      });
    },
    // dropped from a huge height; pieces bounce around the bottom of the screen
    fall(d) {
      G.sfx('fall'); G.word('THUD!', d.cx, H - 90); G.rumble(12);
      const x = clamp(d.cx, 30, G.worldW - 30);
      d.cx = x; d.cy = H - 24; d.y = H - 6;
      explode(d, { vy: -9, sy: 7, sx: 5, spin: 0.9, bounce: 0.62 });
      bits(d, { stuff: 18, conf: 14, bolt: 8, sp: 8, dir: -1.57, arc: 1.2 });
      G.puff('ring', x, H - 10, 1, { s: 6, life: 20 }); G.parts[G.parts.length - 1].vx = 5;
      G.focus = { x: x, y: H - 80 };
    },
    // popped like a balloon
    balloon(d) {
      G.sfx('inflate'); G.word('PWOP!', d.cx, d.cy);
      G.addFx(d, 11, (t) => ({ sx: 1 + t * 0.12, sy: 1 + t * 0.1, face: 'shocked', inAir: true, air: -0.3, run: 0, flail: 0.2 }), () => {
        G.sfx('balloonpop');
        explode(d, { vy: -6, sy: 6, sx: 9, spin: 1, bounce: 0.5 });
        for (let i = 0; i < 6; i++) G.addPiece({ kind: 'scrap', x: d.cx, y: d.cy, vx: (d.rng() - 0.5) * 12, vy: -3 - d.rng() * 7, a: d.rng() * 6, va: 0.4 });
        bits(d, { stuff: 8, conf: 40, bolt: 4, sp: 8 });
        G.puff('ring', d.cx, d.cy, 1, { s: 10, life: 14 }); G.parts[G.parts.length - 1].vx = 7;
      });
    },
    // shredded by the ceiling fan
    fan(d) {
      G.sfx('shred'); G.word('FWAP!', d.cx, d.cy);
      const r = d.rng;
      PART_LIST.forEach((pt) => {
        if (pt[0] === 'head') G.addPiece({ kind: 'head', x: d.cx, y: d.y + pt[2], vx: 6 * (r() > 0.5 ? 1 : -1), vy: -5, a: 0, va: 0.6, face: 'dazed' });
        else for (let i = 0; i < 2; i++) G.addPiece({ kind: 'chip', x: d.cx + pt[1] * 0.5, y: d.y + pt[2], vx: (r() - 0.5) * 14, vy: -2 + r() * 6 - 3, a: r() * 6, va: (r() - 0.5) * 0.9, alt: r() > 0.7 });
      });
      bits(d, { stuff: 14, conf: 30, bolt: 6, sp: 7 });
      G.puff('spark', d.cx, d.cy, 10, { sp: 8, s: 3, life: 20 });
    },
    // poked full of holes: stuffing leaks, pieces flop. info.bias nudges where the pieces land (puzzle-fair)
    spikes(d) {
      G.sfx('poke'); G.word('POKE!', d.cx, d.cy);
      const bias = d.info.bias || 0, r = d.rng;
      PART_LIST.forEach((pt) => {
        const k = pt[0];
        G.addPiece({ kind: k, x: d.cx + pt[1] * d.f * 0.5, y: d.y + pt[2] - 4, vx: bias * 1.2 + (r() - 0.5) * 2.4, vy: -(k === 'head' ? 11 : 6) - r() * 4, a: (r() - 0.5), va: (r() - 0.5) * 0.4 });
      });
      bits(d, { stuff: 20, conf: 10, bolt: 6, spring: 3, sp: 4 });
    },
    // head pops off like a cork
    cork(d) {
      G.sfx('cork'); G.word('POP!', d.cx, d.cy - 10);
      const r = d.rng;
      PART_LIST.forEach((pt) => {
        const k = pt[0];
        if (k === 'head') G.addPiece({ kind: 'head', x: d.cx, y: d.y + pt[2], vx: d.f * 1.2, vy: -3, a: 0, va: 0.3 * d.f, face: 'shocked', bounce: 0.6 });
        else G.addPiece({ kind: k, x: d.cx + pt[1] * 0.4, y: d.y + pt[2], vx: (r() - 0.5) * 2.5, vy: 1 + r() * 2, a: (r() - 0.5) * 0.6, va: (r() - 0.5) * 0.3 });
      });
      bits(d, { stuff: 8, conf: 22, bolt: 3, sp: 5, dir: -1.57, arc: 1.2 });
      G.puff('spark', d.cx, d.y - 46, 6, { sp: 5, s: 3, life: 16, dir: -1.57, arc: 1 });
    },
  };

  G.DEATH = DEATH; G.fx = { explode: explode, bits: bits, PART_LIST: PART_LIST }; // so deaths2.js can add the new ways to die

  G.kill = function (type, info) {
    if (G.state !== 'play') return;
    const p = G.p; if (!p || !p.alive) return;
    info = info || {};
    const D = DP.DEATHS[type] ? type : 'spikes';
    p.alive = false;
    G.state = 'dying'; G.deadT = 0; G.timeScale = 0.4; input.anyPress = false;
    const unit = DP.store.addDeath();
    G.levelDeaths++;
    const d = {
      type: D, info: info, x: p.x + p.w / 2, y: p.y + p.h, cx: p.x + p.w / 2, cy: p.y + p.h / 2, vx: p.vx, vy: p.vy, f: p.f, grounded: p.grounded,
      rng: A.rng((G.levelIdx * 1000 + G.levelDeaths * 37 + ((p.x + p.y) | 0)) | 0), pose: poseOf(p, 1),
    };
    d.pose.shadow = false;
    G.deathLog.push({ type: D, t: G.t, x: d.x, y: d.y, unit: unit });
    G.focus = { x: d.cx, y: d.cy };
    if (p.mode === 'pogo') { d.y = p.y + PH; d.cy = d.y - 25; p.h = PH; }
    DEATH[D](d);
    G.rumble(D === 'fall' ? 12 : 8);
    hooks.hud(); if (!(G.level && G.level.silent)) hooks.incident(); hooks.ratingHit();
    DP.announcer.onDeath(G, D, d);
    S.humsOff && S.humsOff();
    S.sfx('impact'); S.sfx('slowmo');
    // a short comedic sting after the crash; rotated so it never gets stale
    const stings = ['wah', 'kazoo', 'squeak', 'whistle'];
    G.stingN = ((G.stingN || 0) + 1) % stings.length;
    if (D !== 'fall' && D !== 'balloon') setTimeout(() => S.sfx(stings[G.stingN]), 650);
    if (G.levelDeaths >= 8 && !G.hintOn) hooks.easier(true);
  };

  /* ================= step / loop ================= */
  let acc = 0, last = 0;
  function step() {
    G.t++;
    const p = G.p, L = G.level;
    if (G.state === 'report') { updatePieces(); updateParts(); updateFx(); return; }
    for (const e of G.ents) if (e.update) e.update(G);
    collect();
    if (p) {
      if (p.alive) { updatePlayer(); animatePlayer(p); }
      else if (G.state === 'exiting') { // glide to a stop, let physics finish the fall into a pit etc.
        p.px = p.x; p.py = p.y; p.vx *= 0.8; p.vy = Math.min(MAXFALL, p.vy + GRAV);
        const res = moveBody(p, G.solids); p.grounded = res.d; animatePlayer(p);
      }
    }
    for (const e of G.ents) if (e.post) e.post(G);
    if (L && L.post) L.post(G);
    if (G.t % 6 === 0 && p && p.alive) {
      let near = false; const cx = p.x + p.w / 2, cy = p.y + p.h / 2;
      for (const e of G.ents) { const z = e.dz; if (z && Math.abs(z.x + z.w / 2 - cx) < z.w / 2 + 80 && Math.abs(z.y + z.h / 2 - cy) < z.h / 2 + 70) { near = true; break; } }
      G.nearDanger = near;
    }
    input.grabPress = false;
    updatePieces(); updateParts(); updateFx();
    if (G.tagT > 0) G.tagT--;
    if (G.state === 'exiting') { G.exitT++; if (G.exitT >= (G.exitHow.delay || 34)) finishLevel(); }
    if (G.worldW > W && p) { const tgt = camTarget(); G.camX = lerp(G.camX, tgt, 0.1); if (Math.abs(p.x - G.camX - W / 2) > W * 0.6) G.camX = tgt; }
  }

  G.realFrame = function (dt) {
    if (G.paused || !G.level) { if (!G.noRender) render(); return; }
    if (G.state === 'dying') {
      G.deadT += dt * 60;
      G.zk += (1 - G.zk) * 0.2;
      if (G.deadT >= 34 || (input.anyPress && G.deadT >= 7)) { input.anyPress = false; input.enterPress = false; respawn(); }
    } else input.anyPress = false;
    acc += dt * G.timeScale;
    let n = 0;
    while (acc >= DT && n < 5) { step(); acc -= DT; n++; }
    if (n >= 5) acc = 0;
    G.alpha = acc / DT;
    G.shake *= 0.88; if (G.shake < 0.2) G.shake = 0;
    for (const e of G.ents) if (e.frame) e.frame(G, dt);
    if (!G.noRender) render();
  };
  // Headless helper for tests: advance n real frames at 60 fps.
  G.advance = function (n) { G.noRender = true; for (let i = 0; i < n; i++) G.realFrame(DT); G.noRender = false; };

  /* ================= render ================= */
  function render() {
    const ctx = G.ctx; if (!ctx) return;
    const L = G.level;
    ctx.setTransform(G.px, 0, 0, G.px, 0, 0);
    if (!G.paperPat) G.paperPat = ctx.createPattern(A.paperTile(), 'repeat');
    ctx.fillStyle = G.paperPat; ctx.fillRect(0, 0, W, H);
    if (!L || !G.p) return;
    const p = G.p, a = G.alpha;
    const zoom = 1 + 0.8 * G.zk;
    const sk = DP.store.data.settings.shake ? 1 : 0.2;
    const shx = (Math.random() - 0.5) * G.shake * sk, shy = (Math.random() - 0.5) * G.shake * sk;
    const cxN = G.camX + W / 2, cyN = H / 2, f = G.focus || { x: cxN, y: cyN };
    const cx = lerp(cxN, f.x, G.zk), cy = lerp(cyN, f.y, G.zk);
    ctx.save();
    ctx.translate(W / 2 + shx, H / 2 + shy); ctx.scale(zoom, zoom); ctx.translate(-cx, -cy);
    for (const e of G.ents) if (e.draw && (e.layer == null ? 2 : e.layer) < 3) e.draw(ctx, G);
    drawTag(ctx);
    for (const pc of G.pieces) {
      ctx.save(); ctx.translate(pc.b.x + pc.r, pc.b.y + pc.r); ctx.rotate(pc.a); ctx.scale(A.SCALE, A.SCALE);
      A.part(ctx, pc.kind, { st: pc.st, face: pc.face, alt: pc.alt }); ctx.restore();
    }
    for (const f2 of G.fxs) {
      const P = Object.assign({}, f2.base, f2.poseFn(f2.t, f2));
      A.crash(ctx, f2.x + (P.ox || 0), f2.y + (P.oy || 0), P);
      if (f2.over) f2.over(ctx, f2.t);
    }
    if (p.alive || G.state === 'exiting') {
      const P = poseOf(p, a);
      if (G.state === 'exiting' && p.y > H - 30) { /* fell out of view into the pit */ }
      else if (p.mode === 'pogo') drawPogo(ctx, p, P);
      else if (p.mode === 'cannon') { /* the cannon draws him */ }
      else if (p.mode === 'flying') { const x = lerp(p.px, p.x, a) + p.w / 2, y = lerp(p.py, p.y, a) + p.h / 2; ctx.save(); ctx.translate(x, y); ctx.rotate(p.rot || 0); A.crash(ctx, 0, 25, Object.assign(P, { lean: 0 })); ctx.restore(); }
      else A.crash(ctx, lerp(p.px, p.x, a) + p.w / 2, lerp(p.py, p.y, a) + p.h, P);
      p.lastPose = P;
    }
    for (const q of G.parts) drawPart(ctx, q);
    for (const e of G.ents) if (e.draw && (e.layer == null ? 2 : e.layer) >= 3) e.draw(ctx, G);
    for (const w of G.words) {
      const k = w.t < 8 ? w.t / 8 * 1.25 : w.t < 14 ? 1.25 - (w.t - 8) * 0.025 : w.t > 58 ? Math.max(0, 1 - (w.t - 58) / 12) : 1.1;
      A.word(ctx, w.txt, w.x, w.y, k, w.rot, w.seed);
    }
    ctx.restore();
  }
  function drawPogo(ctx, p, P) {
    const a = G.alpha, x = lerp(p.px, p.x, a) + p.w / 2, y = lerp(p.py, p.y, a);
    const feet = y + PH, len = POGO.len * (1 - (p.compress > 0 ? 0.45 : 0)), tilt = clamp(p.vx * 0.05, -0.25, 0.25);
    A.crash(ctx, x, feet - 2, Object.assign(P, { inAir: true, fwd: true, lean: tilt }));
    ctx.save(); ctx.translate(x, feet); ctx.rotate(tilt * 0.6);
    A.ol(ctx, 3); ctx.strokeStyle = C.ink;
    ctx.fillStyle = C.grey; A.rr(ctx, -9, -4, 18, 6, 2); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, 2); const n = 6;
    for (let i = 0; i < n; i++) ctx.lineTo(i % 2 ? -5 : 5, 2 + (i + 0.5) * (len - 8) / n);
    ctx.lineTo(0, len - 5); ctx.lineWidth = 3.4; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, len - 6); ctx.lineTo(0, len + 1); ctx.lineWidth = 6; ctx.stroke();
    ctx.restore();
  }
  function drawTag(ctx) { // REPLACEMENT UNIT conveyor tag under the spawn point
    if (G.tagT <= 0 || !G.sp || (G.level && G.level.noTag)) return;
    const k = G.tagT > 20 ? 1 : G.tagT / 20, x = G.sp.x, y = G.sp.y;
    ctx.save(); ctx.translate(x, y + 2); ctx.globalAlpha = k;
    ctx.fillStyle = C.grey; ctx.fillRect(-26, 3, 52, 11);
    A.pRect(ctx, -28, -3, 56, 10, 5, 0.8); ctx.fillStyle = C.yellow; ctx.fill(); A.ol(ctx, 2.6); ctx.stroke();
    ctx.fillStyle = C.ink; for (let i = 0; i < 5; i++) { const cx2 = -22 + i * 11 + ((G.t * 0.5) % 11); ctx.beginPath(); ctx.moveTo(cx2, -1); ctx.lineTo(cx2 + 4, 2); ctx.lineTo(cx2, 5); ctx.lineTo(cx2 + 2, 2); ctx.fill(); }
    A.text(ctx, 'REPLACEMENT UNIT', 0, 22, { size: 12, font: DP.FONT.display, color: C.ink });
    ctx.restore();
  }

  /* ================= canvas clicks (fake panels, etc.) ================= */
  G.clickAt = function (lx, ly) { // logical canvas coords
    if (!G.level || G.state !== 'play') return;
    const wx = lx + G.camX, wy = ly;
    for (const e of G.ents) if (e.click && e.clickRect && ov({ x: wx, y: wy, w: 1, h: 1 }, e.clickRect)) { e.click(G); return; }
  };

  G.loop = function () {
    function frame(ts) {
      requestAnimationFrame(frame);
      const dt = Math.min(0.05, (ts - last) / 1000 || 0.016); last = ts;
      G.realFrame(dt);
    }
    requestAnimationFrame((ts) => { last = ts; frame(ts); });
  };
  G.W = W; G.H = H; G.FLOOR = 430;
})();
