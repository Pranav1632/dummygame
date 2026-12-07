/* entities4.js — Zone 4: fireballs, electric rings, aimed arrows and the rope swing. Same contract as entities.js..entities3.js:
   plain objects with update(g) before the player moves, post(g) after, draw(ctx,g), optional solid(s). Everything runs off the frame
   counter g.t (reset on every respawn), so every hazard is a pure function of time and does the same thing on every attempt.
   Rule for this zone: every hazard shows a tell before it hurts (fireballs glow before they turn, rings crackle, turrets swing round
   and lock on, ropes fray and creak). */
(function () {
  'use strict';
  const DP = window.DP, C = DP.C, A = DP.art, S = DP.audio, E = DP.E;
  const TAU = Math.PI * 2, FL = 430, H = 540;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const mod = (a, n) => ((a % n) + n) % n;
  const flashOK = () => DP.store.data.settings.flash;
  const circRect = E._circRect, arrowShape = E._arrowShape;

  /* ================= fireballs ================= */
  // A back-and-forth sweep between a and b with a pause at each end (same shape as the rail blade). Returns position + frames to the next turn.
  function sweep(a, b, v, wait, t) {
    const R = b - a, travel = Math.abs(R) / v, total = 2 * (wait + travel), tt = mod(t, total), s = Math.sign(R) || 1;
    if (tt < wait) return { p: a, turn: wait - tt };
    if (tt < wait + travel) return { p: a + s * (tt - wait) * v, turn: wait + travel - tt };
    if (tt < 2 * wait + travel) return { p: b, turn: 2 * wait + travel - tt };
    return { p: b - s * (tt - (2 * wait + travel)) * v, turn: total - tt };
  }

  /* One fireball. kind:
       'bounce': hops along a floor (or off a ceiling, with top:true). Vertical: a parabola with o.h of height every o.per frames.
                 Horizontal: x0..x1 at speed vx (omit x1 to hop on the spot).
       'orbit':  circles (cx,cy) at radius R, one lap per o.per frames; with o.flip it reverses every o.flip frames.
       'path':   follows o.pts (polyline) at speed v, back and forth, pausing o.wait at the ends.
     Tell: it glows brighter (bigger white core, rays) for the o.lead frames before it changes direction. */
  E.fireball = function (o) {
    const r = o.r || 20, lead = o.lead || 16, kind = o.kind || 'bounce', ph = o.phase || 0;
    const at = (t0) => {
      const t = t0 + ph;
      if (kind === 'orbit') {
        let ang, turn = 999;
        if (o.flip) { const m = mod(t, o.flip * 2), k = m < o.flip ? m : o.flip * 2 - m; ang = (k / o.per) * TAU; turn = m < o.flip ? o.flip - m : o.flip * 2 - m; }
        else ang = (t / o.per) * TAU;
        ang += o.a0 || 0;
        return { x: o.cx + Math.cos(ang) * o.R, y: o.cy + Math.sin(ang) * o.R, turn: turn };
      }
      if (kind === 'path') {
        const P = o.pts, seg = [];
        let tot = 0;
        for (let i = 0; i < P.length - 1; i++) { const d = Math.hypot(P[i + 1][0] - P[i][0], P[i + 1][1] - P[i][1]); seg.push(d); tot += d; }
        const w = sweep(0, tot, o.v, o.wait || 0, t), fwd = sweep(0, tot, o.v, o.wait || 0, t + 1).p >= w.p;
        let d = w.p, i = 0;
        while (i < seg.length - 1 && d > seg[i]) { d -= seg[i]; i++; }
        const k = seg[i] ? d / seg[i] : 0, toVertex = (fwd ? seg[i] - d : d) / o.v;
        return { x: P[i][0] + (P[i + 1][0] - P[i][0]) * k, y: P[i][1] + (P[i + 1][1] - P[i][1]) * k, turn: Math.min(w.turn, toVertex) };
      }
      // bounce
      const per = o.per, s = mod(t, per) / per, base = o.top ? (o.ceilY != null ? o.ceilY : 50) + r : (o.floorY != null ? o.floorY : FL) - r;
      const y = base + (o.top ? 1 : -1) * 4 * (o.h || 120) * s * (1 - s);
      let x = o.x0, tx = 999;
      if (o.x1 != null && o.x1 !== o.x0) { const w = sweep(o.x0, o.x1, o.vx || 2, o.wait || 0, t); x = w.p; tx = w.turn; }
      return { x: x, y: y, turn: Math.min(tx, per * (1 - s)) };
    };
    const e = { layer: 2, at: at, cur: at(0), dz: null, spin: 0 };
    e.update = function (g) {
      const prev = this.cur;
      this.cur = at(g.t); this.spin += 0.3;
      if (this.cur.turn <= lead && prev.turn > lead && Math.abs(g.p.x - this.cur.x) < 520) g.sfx('lamp');
      this.bright = this.cur.turn <= lead ? 1 - this.cur.turn / lead : 0;
    };
    e.post = function (g) { if (circRect(this.cur.x, this.cur.y, r - 5, g.hurt())) g.kill('fireball', {}); };
    e.draw = function (ctx, g) {
      const c = this.cur, b = this.bright || 0, rr = r * (1 + b * 0.18), r2 = A.rng(((g.t / 3) | 0) * 7 + (o.x0 || o.cx || 1));
      // trail: where it just was
      const back = at(g.t - 5);
      ctx.globalAlpha = 0.5; A.circle(ctx, back.x, back.y, r * 0.7, C.red, 2.4); ctx.globalAlpha = 1;
      // flame tongues
      ctx.fillStyle = C.red; ctx.save(); ctx.translate(c.x, c.y);
      for (let i = 0; i < 7; i++) {
        const a = -Math.PI / 2 + (i - 3) * 0.55 + (r2() - 0.5) * 0.3, len = rr * (1.35 + r2() * 0.5 + b * 0.5);
        ctx.beginPath(); ctx.moveTo(Math.cos(a - 0.28) * rr * 0.8, Math.sin(a - 0.28) * rr * 0.8); ctx.lineTo(Math.cos(a) * len, Math.sin(a) * len); ctx.lineTo(Math.cos(a + 0.28) * rr * 0.8, Math.sin(a + 0.28) * rr * 0.8);
        ctx.closePath(); ctx.fillStyle = i % 2 ? C.yellow : C.red; ctx.fill(); A.ol(ctx, 2.2); ctx.stroke();
      }
      ctx.restore();
      A.circle(ctx, c.x, c.y, rr, C.red, 3.2);
      A.circle(ctx, c.x, c.y, rr * (0.56 + b * 0.2), b > 0.1 ? C.cream : C.yellow, 2.4);
      // the "about to turn" tell: short flat rays, only while it is glowing (kept flat, not a glow filter)
      if (b > 0.1 && (!flashOK() || g.t % 6 < 4)) {
        ctx.strokeStyle = C.ink; ctx.lineWidth = 3; ctx.lineCap = 'round';
        for (let i = 0; i < 8; i++) { const a = i * 0.785 + this.spin * 0.2; ctx.beginPath(); ctx.moveTo(c.x + Math.cos(a) * (rr + 6), c.y + Math.sin(a) * (rr + 6)); ctx.lineTo(c.x + Math.cos(a) * (rr + 6 + 8 * b), c.y + Math.sin(a) * (rr + 6 + 8 * b)); ctx.stroke(); }
      }
      // eyes of a very small angry coal: two dots, so it reads as a character, not a hole
      ctx.fillStyle = C.ink; ctx.beginPath(); ctx.arc(c.x - rr * 0.22, c.y - rr * 0.08, 2.2, 0, TAU); ctx.arc(c.x + rr * 0.22, c.y - rr * 0.08, 2.2, 0, TAU); ctx.fill();
    };
    return e;
  };

  // The little lamp over an exit door. It flashes in the `lead` frames before the watched fireball is about to pass the spot x
  // (so the warning is exact: same beat every attempt).
  E.exitLamp = function (o) {
    const e = { layer: 3, on: false };
    e.update = function (g) {
      let hit = false;
      if (o.when) hit = !!o.when(g);
      else for (let k = 0; k <= (o.lead || 40) && !hit; k += 2) { const q = o.watch.at(g.t + k); if (Math.abs(q.x - o.x) < (o.span || 70) && q.y > FL - 150) hit = true; }
      if (hit && !this.on) g.sfx('glint');
      this.on = hit;
    };
    e.draw = function (ctx, g) {
      const x = o.x, y = o.y, lit = this.on && (!flashOK() || g.t % 10 < 6);
      ctx.fillStyle = C.ink; ctx.fillRect(x - 3, y - 14, 6, 14);
      A.circle(ctx, x, y + 4, 11, lit ? C.red : C.grey, 3);
      if (lit) { ctx.strokeStyle = C.ink; ctx.lineWidth = 3; ctx.lineCap = 'round'; for (let i = 0; i < 6; i++) { const a = -Math.PI + i * 0.63; ctx.beginPath(); ctx.moveTo(x + Math.cos(a) * 16, y + 4 + Math.sin(a) * 16); ctx.lineTo(x + Math.cos(a) * 22, y + 4 + Math.sin(a) * 22); ctx.stroke(); } }
    };
    return e;
  };

  /* ================= electric rings ================= */
  /* A floating hoop seen side-on: a tall ellipse, crackling. Fly through the middle. The rim zaps (the skeleton flash).
       cx, cy, R (outer radius), th (rim thickness, default 9)
       bob: { ay, per, ph }   — moves up and down       shrink: { min, per, ph } — R pulses between o.R and min
       tilt: { a, per, ph }   — rocks about its centre   onPass(g)  — Crash went cleanly through   */
  E.ring = function (o) {
    const th = o.th || 9;
    const geo = (t) => {
      let R = o.R, cy = o.cy, rot = 0;
      if (o.bob) cy += o.bob.ay * Math.sin((t / o.bob.per) * TAU + (o.bob.ph || 0));
      if (o.shrink) R = o.shrink.min + (o.R - o.shrink.min) * (0.5 + 0.5 * Math.sin((t / o.shrink.per) * TAU + (o.shrink.ph || 0)));
      if (o.tilt) rot = o.tilt.a * Math.sin((t / o.tilt.per) * TAU + (o.tilt.ph || 0));
      return { cx: o.cx, cy: cy, R: R, rot: rot, rx: Math.max(10, R * 0.3) };
    };
    const rimPts = (q, n) => {
      const out = [], co = Math.cos(q.rot), si = Math.sin(q.rot);
      for (let i = 0; i < n; i++) { const a = (i / n) * TAU, ex = Math.cos(a) * q.rx, ey = Math.sin(a) * q.R; out.push([q.cx + ex * co - ey * si, q.cy + ex * si + ey * co]); }
      return out;
    };
    const e = { layer: 2, q: geo(0), passed: false, side: 0, dz: null, zapped: 0 };
    e.geo = geo;
    e.update = function (g) { this.q = geo(g.t); if (g.t % 22 === 0 && Math.abs(g.p.x - o.cx) < 380) g.sfx('arcc'); };
    e.post = function (g) {
      const q = this.q, p = g.p; if (!p.alive || g.state !== 'play') return;
      // only the top and bottom of the hoop hurt: Crash flies through the plane of the ring, so the sides of the ellipse are just perspective
      const pts = rimPts(q, 48), hb = g.hurt();
      for (let i = 0; i < pts.length; i++) { if (Math.abs(Math.sin((i / 48) * TAU)) < 0.8) continue; if (circRect(pts[i][0], pts[i][1], th / 2 + 3, hb)) { g.kill('zap', { ring: true }); return; } }
      const c = p.x + p.w / 2, side = c < q.cx ? -1 : 1;
      if (this.side && side !== this.side && Math.abs(p.y + p.h / 2 - q.cy) < q.R) { // crossed the plane inside the hole
        if (!this.passed) { this.passed = true; g.sfx('ringpass'); g.puff('star', q.cx, q.cy, 6, { sp: 5, s: 6, life: 28, g: 0.04 }); if (o.onPass) o.onPass(g); }
      }
      this.side = side;
    };
    e.draw = function (ctx, g) {
      const q = this.q, t = g.t, r = A.rng(((t / 2) | 0) * 13 + ((o.cx * 3) | 0));
      const pts = rimPts(q, 36);
      ctx.save(); ctx.lineJoin = 'round'; ctx.lineCap = 'round';
      // back of the hoop first (thin), then the whole rim as a thick ink ring with a pale core
      ctx.beginPath(); pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]))); ctx.closePath();
      ctx.strokeStyle = C.ink; ctx.lineWidth = th + 6; ctx.stroke();
      ctx.strokeStyle = this.passed ? C.teal : C.cream; ctx.lineWidth = th; ctx.stroke();
      // crackle: little zigzag arcs jumping off the rim, redrawn every other frame
      const n = flashOK() ? 7 : 3;
      for (let k = 0; k < n; k++) {
        const i = Math.floor(r() * pts.length), a = pts[i], b = pts[(i + 2 + Math.floor(r() * 3)) % pts.length];
        ctx.beginPath(); ctx.moveTo(a[0], a[1]);
        for (let s = 1; s < 4; s++) { const f = s / 4; ctx.lineTo(a[0] + (b[0] - a[0]) * f + (r() - 0.5) * 16, a[1] + (b[1] - a[1]) * f + (r() - 0.5) * 16); }
        ctx.lineTo(b[0], b[1]);
        ctx.strokeStyle = C.ink; ctx.lineWidth = 5; ctx.stroke(); ctx.strokeStyle = C.yellow; ctx.lineWidth = 2.2; ctx.stroke();
      }
      // two ink bolts: the stand it hangs from
      ctx.fillStyle = C.ink; ctx.fillRect(q.cx - 2, q.cy - q.R - 14, 4, 12); ctx.fillRect(q.cx - 2, q.cy + q.R + 2, 4, 12);
      ctx.restore();
    };
    return e;
  };

  /* A preview of where the cannon will put Crash if he fires right now: dots, nothing more. Only while he is loaded. */
  E.shotPreview = function (cannon, o) {
    return {
      layer: 3,
      draw(ctx, g) {
        if (g.p.mode !== 'cannon') return;
        const a = cannon.angle || cannon.angleAt(g.t), m = cannon.muzzle(a), v = o.v0 * (cannon.jostle > 0.07 ? 0.86 : 1);
        let x = m.x, y = m.y, vx = Math.cos(a) * v, vy = -Math.sin(a) * v;
        ctx.fillStyle = C.ink;
        for (let i = 0; i < 70; i++) {
          vy = Math.min(16, vy + 0.45); x += vx; y += vy;
          if (i % 4 === 3 && y < H) { ctx.globalAlpha = 1 - i / 90; ctx.beginPath(); ctx.arc(x, y + 22, 3, 0, TAU); ctx.fill(); }
        }
        ctx.globalAlpha = 1;
      },
    };
  };

  /* ================= aimed arrows ================= */
  /* A turret that does nothing until o.armed(g) says so (a specific step, a jump at a spot, picking something up). Then it swings round
     onto Crash (turn rate capped, so you can SEE it coming, with a crosshair on him), locks for o.lock frames, holds o.hold frames
     with the aim frozen, and fires one arrow down that frozen line. Same action = same arrow, every time. Moving after the lock is the dodge.
       x, y, armed(g), lock (default 50), hold (default 22), speed, len, rest (resting angle, radians; 0 = right, PI/2 = down)  */
  E.aimTurret = function (o) {
    const lock = o.lock || 50, hold = o.hold || 22, speed = o.speed || 13, len = o.len || 110;
    const e = { layer: 2, st: 'idle', t0: 0, ang: o.rest == null ? Math.PI * 0.75 : o.rest, target: null, arrow: null, flash: 0 };
    const aimAt = (g) => { const c = g.centerOf(); return { x: c.x, y: c.y }; };
    const muzzle = (a) => ({ x: o.x + Math.cos(a) * 46, y: o.y + Math.sin(a) * 46 });
    e.update = function (g) {
      const p = g.p;
      if (this.st === 'idle' && p.alive && g.state === 'play' && o.armed(g)) { this.st = 'track'; this.t0 = g.t; g.sfx('lockon'); if (o.say) g.say(o.say); }
      if (this.st === 'track' || this.st === 'lock') {
        const m = g.t - this.t0;
        if (this.st === 'track') {
          const tg = aimAt(g), want = Math.atan2(tg.y - o.y, tg.x - o.x);
          let d = Math.atan2(Math.sin(want - this.ang), Math.cos(want - this.ang));
          this.ang += clamp(d, -0.09, 0.09); this.target = tg;
          if (m % 10 === 0) g.sfx('lamp');
          if (m >= lock) { this.st = 'lock'; this.t0 = g.t; this.frozen = tg; this.ang = Math.atan2(tg.y - o.y, tg.x - o.x); g.sfx('lockclick'); }
        } else if (m >= hold) {
          const a = this.ang, mz = muzzle(a);
          this.arrow = { x: mz.x, y: mz.y, a: a, st: 'fly', k: 0 }; this.st = 'spent'; g.sfx('thwip');
        }
      }
      const ar = this.arrow;
      if (ar && ar.st === 'fly') {
        ar.x += Math.cos(ar.a) * speed; ar.y += Math.sin(ar.a) * speed;
        for (const s of g.solids) { if (s.oneway || s.on === false) continue; if (ar.x > s.x && ar.x < s.x + s.w && ar.y > s.y && ar.y < s.y + s.h) { ar.st = 'stuck'; ar.k = 0; g.sfx('thunk'); g.rumble(3); break; } }
        for (const pc of g.pieces) if (ar.st === 'fly' && g.ov(pc.b, { x: ar.x - 6, y: ar.y - 6, w: 12, h: 12 })) { ar.st = 'stuck'; ar.k = 0; g.sfx('thunk'); }
        if (ar.x < -200 || ar.x > g.worldW + 200 || ar.y > H + 100 || ar.y < -100) ar.st = 'gone';
      } else if (ar && ar.st === 'stuck') { ar.k++; if (ar.k > 90) ar.st = 'gone'; }
    };
    e.post = function (g) {
      const ar = this.arrow; if (!ar || ar.st !== 'fly') return;
      const hb = g.hurt(), ca = Math.cos(ar.a), sa = Math.sin(ar.a);
      for (let i = 0; i < 5; i++) { // sample along the shaft
        if (circRect(ar.x - ca * i * 12, ar.y - sa * i * 12, 7, hb)) { g.kill('arrow', { dirx: ca >= 0 ? 1 : -1 }); if (o.onKill) o.onKill(g); return; }
      }
    };
    e.draw = function (ctx, g) {
      const x = o.x, y = o.y, a = this.ang, tracking = this.st === 'track' || this.st === 'lock';
      // mount: a bracket and a round housing
      ctx.fillStyle = C.grey; ctx.fillRect(x - 24, y - 6, 52, 40);
      A.pRect(ctx, x - 28, y - 10, 56, 38, (x + y) | 0, 0.8); ctx.fillStyle = C.cream; ctx.fill(); A.ol(ctx, 3.4); ctx.stroke();
      // barrel
      ctx.save(); ctx.translate(x, y); ctx.rotate(a);
      ctx.fillStyle = C.ink; ctx.fillRect(2, -9, 46, 18);
      ctx.fillStyle = C.grey; ctx.fillRect(6, -6, 40, 12); A.hazard(ctx, 12, -6, 18, 12, 2);
      ctx.fillStyle = C.ink; ctx.fillRect(44, -11, 8, 22);
      if (this.st !== 'spent' && this.st !== 'gone') arrowShape(ctx, 46, 0, 1, 40); // nocked
      ctx.restore();
      const on = tracking && (!flashOK() || g.t % 8 < 5);
      A.circle(ctx, x, y, 13, this.st === 'lock' ? C.red : on ? C.yellow : C.cream, 3.4);
      A.circle(ctx, x, y, 4, C.ink, 0);
      // lock-on: a crosshair closing on Crash, then a solid red box while locked
      if (tracking && this.target) {
        const c = this.st === 'lock' ? this.frozen : this.target, m = g.t - this.t0, k = this.st === 'lock' ? 0 : 1 - m / lock, rr = 18 + 34 * k;
        ctx.save(); ctx.translate(c.x, c.y); ctx.lineWidth = 3.6; ctx.strokeStyle = this.st === 'lock' ? C.red : C.ink; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.arc(0, 0, rr, 0, TAU); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(-rr - 8, 0); ctx.lineTo(-rr + 8, 0); ctx.moveTo(rr - 8, 0); ctx.lineTo(rr + 8, 0); ctx.moveTo(0, -rr - 8); ctx.lineTo(0, -rr + 8); ctx.moveTo(0, rr - 8); ctx.lineTo(0, rr + 8); ctx.stroke();
        ctx.restore();
      }
      const ar = this.arrow;
      if (ar && ar.st !== 'gone') { ctx.save(); ctx.translate(ar.x, ar.y); ctx.rotate(ar.a); arrowShape(ctx, 0, 0, 1, len); ctx.restore(); }
    };
    return e;
  };

  /* ================= the rope swing ================= */
  /* A rope hanging from the ceiling, swinging on its own beat. Press GRAB (E / Shift / Down / the big touch button) while Crash is
     close to the loose end and he catches it, keeps its momentum and swings like a pendulum (left/right pumps a little). GRAB or JUMP
     lets go and throws him along the swing. Ropes can misbehave:
       fray: N    — frays: threads stick out, it creaks while held, and it SNAPS N frames after he grabs on (the tell is the threads and the creak)
       fake: true — hangs perfectly still, taped (not bolted) to the ceiling, and drops off with him ~14 frames after he grabs it
       cut(g)     — an arrow (or anything) can cut it while it is held: he lets go with half his speed and the rope falls
     ax, ay: anchor; len; amp: swing angle (rad); per: frames per full swing; ph: phase; reach: how close the hands must be (px)  */
  E.rope = function (o) {
    const L = o.len, amp = o.amp == null ? 0.7 : o.amp, per = o.per || 120, w0 = TAU / per, ph = o.ph || 0, reach = o.reach || 54;
    const free = (t) => (o.fake ? { th: 0, om: 0 } : { th: amp * Math.sin(w0 * t + ph), om: amp * w0 * Math.cos(w0 * t + ph) });
    const tip = (th) => ({ x: o.ax + Math.sin(th) * L, y: o.ay + Math.cos(th) * L });
    const e = { layer: 3, mode: 'swing', th: 0, om: 0, held: 0, buf: 0, cool: 0, blend: 0, bth: 0, fall: null, snapT: 0 };
    e.tip = function (t) { return tip(this.mode === 'held' ? this.th : free(t).th); };
    e.say = function (g, key) { if (o.say && o.say[key]) g.say(o.say[key]); };
    e.release = function (g, how) {
      const p = g.p, k = how === 'snap' ? 0.08 : how === 'fake' ? 0.05 : how === 'cut' ? 0.5 : 1.04;
      const v = Math.hypot(p.vx, p.vy), cap = 14, s = v > cap ? cap / v : 1;
      p.mode = 'walk'; p.grounded = false; p.coyote = 0; p.jumpBuf = 0; p.vx = p.vx * s * k; p.vy = p.vy * s * (how === 'snap' || how === 'fake' ? 0.2 : k);
      if (how === 'snap' || how === 'fake') { p.vy = Math.max(p.vy, 1); p.tangle = 40; } // a bit of rope round his legs: he can't steer out of it
      p.rot = 0; p.sy = 1.1; g.input.jumpPress = false; g.input.grabPress = false;
      this.blend = 1; this.bth = this.th; this.cool = 16;
      if (how === 'let') { this.mode = 'swing'; g.sfx('swish'); }
      else {
        this.mode = how === 'snap' ? 'snapped' : how === 'cut' ? 'cut' : 'fake'; this.fall = { y: 0, vy: 0, rot: 0, vr: (Math.random() - 0.5) * 0.04, th: this.th };
        g.sfx(how === 'snap' ? 'ropesnap' : 'ropesnap'); g.puff('conf', p.x + p.w / 2, p.y, 6, { sp: 3, s: 3, life: 40, g: 0.1, c: C.cream });
        if (how === 'snap' || how === 'fake') this.ropeFall = true;
      }
    };
    e.cut = function (g) { if (this.mode === 'held') this.release(g, 'cut'); else if (this.mode === 'swing') { this.mode = 'cut'; this.fall = { y: 0, vy: 0, rot: 0, vr: 0.02, th: free(g.t).th }; g.sfx('ropesnap'); } };
    e.post = function (g) {
      const p = g.p, t = g.t;
      if (this.cool > 0) this.cool--;
      if (this.blend > 0) this.blend = Math.max(0, this.blend - 0.05);
      if (this.mode === 'swing') {
        const f = free(t); this.th = f.th; this.om = f.om;
        if (g.input.grabPress) this.buf = 8; else if (this.buf > 0) this.buf--;
        const q = tip(this.th), hx = p.x + p.w / 2, hy = p.y + 8;
        if (p.alive && g.state === 'play' && p.mode === 'walk' && this.buf > 0 && this.cool === 0 && Math.hypot(hx - q.x, hy - q.y) < reach) {
          this.mode = 'held'; this.held = 0; this.buf = 0; this.bx = q.x; this.by = q.y;
          this.off = { x: hx - q.x, y: p.y - (q.y - 6) }; // slide the hands onto the rope over a few frames
          p.mode = 'hang'; p.grounded = false; p.vx = p.vy = 0; g.input.grabPress = false;
          g.sfx('ropegrab'); g.rumble(3); this.hx = q.x; this.hy = q.y;
          if (o.fake) this.say(g, 'fakeGrab'); else this.say(g, 'grab');
        } else if (o.fray && p.alive && Math.abs(p.x - o.ax) < 330 && t % 70 === 35) g.sfx('creak');
        return;
      }
      if (this.mode === 'held') {
        if (!p.alive || p.mode !== 'hang') { this.mode = 'swing'; return; }
        this.held++;
        const prev = { x: p.x, y: p.y }, inx = (g.input.right ? 1 : 0) - (g.input.left ? 1 : 0);
        this.om += -w0 * w0 * Math.sin(this.th) + inx * 0.0012; // pendulum, plus a small pump from the legs
        this.om *= 0.9993; const pth = this.th; this.th += this.om;
        const q = tip(this.th);
        this.off.x *= 0.7; this.off.y *= 0.7;
        p.px = p.x; p.py = p.y;
        p.x = q.x - p.w / 2 + this.off.x; p.y = q.y - 6 + this.off.y;
        // hitting a wall or the floor stops the swing dead and bounces him back (the spikes and fans are what hurt)
        let hit = null;
        for (const s of g.solids) { if (s.oneway || s.on === false) continue; if (g.ov({ x: p.x + 3, y: p.y + 4, w: p.w - 6, h: p.h - 6 }, s)) { hit = s; break; } }
        if (hit) { p.x = prev.x; p.y = prev.y; this.th = pth; this.om = -this.om * 0.45; g.sfx('thunk'); g.rumble(4); }
        p.vx = p.x - p.px; p.vy = p.y - p.py;
        if (Math.abs(this.om) > 0.004) p.f = this.om > 0 ? 1 : -1;
        p.lean = clamp(this.th * 0.8, -0.5, 0.5);
        const hold = o.fake ? 14 : o.fray;
        if (o.fray && this.held === hold - 40) { g.sfx('creak'); this.say(g, 'fray'); }
        if (o.fray && this.held > hold - 40 && this.held % 14 === 0) g.sfx('creak');
        if (this.held >= hold && hold) return this.release(g, o.fake ? 'fake' : 'snap');
        if (g.input.grabPress || g.input.jumpPress) return this.release(g, 'let');
        return;
      }
      if (this.mode === 'snapped' || this.mode === 'fake' || this.mode === 'cut') {
        const f = this.fall; f.vy += 0.5; f.y += f.vy; f.rot += f.vr;
        if (this.ropeFall && p.alive && g.state === 'play' && p.y > H + 20) { g.kill('rope', {}); }
        else if (this.ropeFall && p.grounded) this.ropeFall = false; // he made it to something solid after all
      }
    };
    e.draw = function (ctx, g) {
      let th, tipP, ax = o.ax, ay = o.ay;
      if (this.mode === 'swing') { th = this.th; tipP = tip(th); if (this.blend > 0) { th = free(g.t).th + (this.bth - free(g.t).th) * this.blend; tipP = tip(th); } }
      else if (this.mode === 'held') { th = this.th; tipP = tip(th); }
      else { const f = this.fall; th = f.th; tipP = tip(th); ay += f.y; tipP.y += f.y; tipP.x += Math.sin(f.rot) * 30; }
      if (this.mode !== 'swing' && this.mode !== 'held' && ay > H + 60) return;
      // anchor: a bolted bracket (real) or a strip of tape (fake)
      if (this.mode === 'swing' || this.mode === 'held' || (this.fall && this.fall.y < 4)) {
        if (o.fake) {
          ctx.fillStyle = C.grey; ctx.fillRect(ax - 22, ay - 14, 44, 12); A.ol(ctx, 2); ctx.strokeRect(ax - 22, ay - 14, 44, 12);
          ctx.fillStyle = 'rgba(243,235,215,.9)'; ctx.fillRect(ax - 13, ay - 18, 26, 14); ctx.strokeStyle = C.ink; ctx.lineWidth = 1.6; ctx.setLineDash([4, 3]); ctx.strokeRect(ax - 13, ay - 18, 26, 14); ctx.setLineDash([]);
        } else {
          A.pRect(ctx, ax - 18, ay - 16, 36, 14, (ax | 0) + 3, 0.5); ctx.fillStyle = C.ink; ctx.fill();
          ctx.fillStyle = C.yellow; [-11, -4, 4, 11].forEach((dx) => { ctx.beginPath(); ctx.arc(ax + dx, ay - 9, 2, 0, TAU); ctx.fill(); });
        }
      }
      // the rope: a thick cream line with diagonal twist marks
      const dx = tipP.x - ax, dy = tipP.y - ay, len = Math.hypot(dx, dy), ux = dx / len, uy = dy / len, nx = -uy, ny = ux;
      ctx.save(); ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(tipP.x, tipP.y); ctx.strokeStyle = C.ink; ctx.lineWidth = 9; ctx.stroke();
      ctx.strokeStyle = C.cream; ctx.lineWidth = 5; ctx.stroke();
      ctx.strokeStyle = C.ink; ctx.lineWidth = 1.6;
      for (let d = 10; d < len - 6; d += 9) { ctx.beginPath(); ctx.moveTo(ax + ux * d + nx * 3, ay + uy * d + ny * 3); ctx.lineTo(ax + ux * (d + 4) - nx * 3, ay + uy * (d + 4) - ny * 3); ctx.stroke(); }
      // fray: a pinched neck and loose threads, in the top third where it is going to go
      if (o.fray && this.mode !== 'snapped') {
        const r = A.rng(7 + (o.ax | 0)), held = this.mode === 'held' ? this.held : 0, tw = Math.min(1, 0.45 + held / (o.fray * 0.8));
        const sx = ax + ux * len * 0.34, sy = ay + uy * len * 0.34;
        ctx.strokeStyle = C.ink; ctx.lineWidth = 2;
        for (let i = 0; i < 9; i++) {
          const d = (r() - 0.5) * 34, side = r() > 0.5 ? 1 : -1, l = (6 + r() * 12) * tw + (held > 0 ? Math.sin(g.t * 0.7 + i) * 2 : 0);
          ctx.beginPath(); ctx.moveTo(sx + ux * d, sy + uy * d); ctx.lineTo(sx + ux * (d + 5) + nx * side * l, sy + uy * (d + 5) + ny * side * l); ctx.stroke();
        }
        ctx.strokeStyle = C.red; ctx.lineWidth = 3.2; ctx.beginPath(); ctx.moveTo(sx - nx * 5 - ux * 4, sy - ny * 5 - uy * 4); ctx.lineTo(sx + nx * 5 + ux * 4, sy + ny * 5 + uy * 4); ctx.stroke();
      }
      ctx.restore();
      // grip loop at the end
      if (this.mode !== 'snapped') { A.circle(ctx, tipP.x, tipP.y + 2, 8, C.yellow, 3); A.circle(ctx, tipP.x, tipP.y + 2, 3, C.ink, 0); }
    };
    return e;
  };

  /* A little "how to" sign painted on the wall that shows the grab key. */
  E.grabSign = function (x, y) {
    return {
      layer: 0,
      draw(ctx, g) {
        A.sign(ctx, x, y, 150, 46, ['PRESS  E  /  SHIFT', 'TO GRAB'], { size: 16, fill: C.yellow, rot: Math.sin(g.t * 0.04 + x) * 0.02 });
      },
    };
  };

  /* ================= small moments ================= */
  // A bounce pad: land on it and it throws Crash up at a fixed speed (jump-hold doesn't matter: p.padT turns off the early-release gravity).
  E.bouncePad = function (x, w, o) {
    o = o || {};
    const y = o.y || FL, s = { x: x, y: y, w: w, h: 110 }, v = o.v || 12.6; // flush with the floor, so you walk onto it
    return {
      layer: 1, solid: s, sq: 0,
      post(g) {
        const p = g.p; if (this.sq > 0) this.sq--;
        if (p.alive && g.state === 'play' && p.mode === 'walk' && p.grounded && p.ground === s) {
          p.vy = -v; p.grounded = false; p.coyote = 0; p.padT = 44; p.sy = 1.2; this.sq = 12; g.sfx('boing'); g.puff('star', x + w / 2, y - 14, 4, { sp: 4, s: 5, life: 22, g: 0.05 });
        }
      },
      draw(ctx, g) {
        const k = this.sq > 0 ? 0.45 : 1;
        ctx.fillStyle = C.ink; ctx.fillRect(x, y, w, 110);
        A.pRect(ctx, x, y, w, 14 * k, (x | 0) + 9, 0.6); ctx.fillStyle = C.yellow; ctx.fill(); A.ol(ctx, 3); ctx.stroke();
        ctx.fillStyle = C.ink; for (let i = 0; i < 3; i++) { const cx = x + w * (0.2 + 0.3 * i); ctx.beginPath(); ctx.moveTo(cx, y + 2); ctx.lineTo(cx + 6, y + 11 * k); ctx.lineTo(cx - 6, y + 11 * k); ctx.fill(); }
        A.sign(ctx, x - 6, y - 56, w + 12, 30, ['BOUNCE', '(UP)'], { size: 12, fill: C.cream, rot: -0.04 });
      },
    };
  };

  // A floor tile with a crack down it. Stand on it past `delay` frames and it lets go: the crack opens, dust trickles (the tell),
  // then it falls out for good. Walk across and it holds.
  E.crackTile = function (x, w, o) {
    o = o || {};
    const y = o.y || FL, delay = o.delay || 26, s = { x: x, y: y, w: w, h: 22 };
    return {
      layer: 1, solid: s, cnt: 0, drop: -1,
      update(g) {
        const p = g.p;
        if (this.drop < 0 && p.alive && p.grounded && p.ground === s) {
          this.cnt++;
          if (this.cnt === Math.floor(delay * 0.45)) { g.sfx('creak'); g.puff('ash', x + w / 2, y + 4, 4, { sp: 1, s: 3, life: 36, g: 0.08, c: C.grey }); }
          if (this.cnt > delay * 0.45 && this.cnt % 6 === 0) g.sfx('rattle');
          if (this.cnt >= delay) { this.drop = 0; s.on = false; g.sfx('trapopen'); g.rumble(5); g.puff('smoke', x + w / 2, y, 6, { sp: 2, s: 6, life: 30 }); }
        } else if (this.drop < 0 && this.cnt > 0) this.cnt = Math.max(0, this.cnt - 1);
        if (this.drop >= 0) this.drop++;
      },
      draw(ctx, g) {
        if (this.drop >= 0) { // the tile tumbles away
          ctx.save(); ctx.translate(x + w / 2, y + 11 + this.drop * this.drop * 0.5); ctx.rotate(this.drop * 0.05); ctx.translate(-w / 2, -11);
          A.solid(ctx, { x: 0, y: 0, w: w, h: 22, rivets: false, noShadow: true }); ctx.restore(); return;
        }
        const k = this.cnt / delay, sh = k > 0.45 ? Math.sin(g.t * 1.9) * 1.2 : 0;
        ctx.save(); ctx.translate(sh, 0);
        A.solid(ctx, { x: x, y: y, w: w, h: 22, rivets: false });
        ctx.strokeStyle = C.ink; ctx.lineWidth = 2.4; ctx.lineJoin = 'round';
        ctx.beginPath(); ctx.moveTo(x + w * 0.38, y + 1); ctx.lineTo(x + w * 0.46, y + 8); ctx.lineTo(x + w * 0.4, y + 14); ctx.lineTo(x + w * 0.5, y + 21);
        ctx.moveTo(x + w * 0.46, y + 8); ctx.lineTo(x + w * 0.6, y + 11); ctx.stroke();
        if (k > 0.45) { ctx.lineWidth = 3.2; ctx.beginPath(); ctx.moveTo(x + w * 0.6, y + 11); ctx.lineTo(x + w * 0.7, y + 4); ctx.moveTo(x + w * 0.4, y + 14); ctx.lineTo(x + w * 0.28, y + 18); ctx.stroke(); }
        ctx.restore();
      },
    };
  };

  // A steam vent in the floor on a beat. A rattle and a thin hiss (`warn` frames) before every burst; the burst scalds anyone above it.
  E.steamVent = function (x, o) {
    const per = o.per, warn = o.warn || 34, on = o.on || 40, h = o.h || 150, w = o.w || 40, y = o.y || FL, ph = o.phase || 0;
    const st = (t) => { const m = mod(t + ph, per); return m < on ? 'burst' : m >= per - warn ? 'warn' : 'idle'; };
    return {
      layer: 2, st: 'idle', dz: { x: x - w / 2, y: y - h, w: w, h: h },
      update(g) {
        const s = st(g.t), pr = this.st; this.st = s;
        if (s === 'warn' && pr !== 'warn') g.sfx('hiss');
        if (s === 'warn' && g.t % 6 === 0) g.puff('smoke', x + (g.t % 12 ? 6 : -6), y - 4, 1, { sp: 0.8, up: 1.2, s: 3, life: 24 });
        if (s === 'burst' && pr !== 'burst') { g.sfx('whoosh'); g.sfx('hiss'); }
        if (s === 'burst' && g.t % 3 === 0) g.puff('smoke', x + (Math.random() - 0.5) * w * 0.6, y - h * Math.random(), 1, { sp: 0.8, up: 2, s: 8, life: 22 });
      },
      post(g) { if (this.st === 'burst' && g.touching({ x: x - w / 2 + 6, y: y - h, w: w - 12, h: h })) g.kill('steam', {}); },
      draw(ctx, g) {
        const sh = this.st === 'warn' ? Math.sin(g.t * 2.4) * 1.6 : 0;
        ctx.fillStyle = C.grey; ctx.fillRect(x - 17 + sh + 3, y - 4, 34, 8);
        A.pRect(ctx, x - 18 + sh, y - 10, 36, 14, (x | 0) + 1, 0.5); ctx.fillStyle = C.cream; ctx.fill(); A.ol(ctx, 3); ctx.stroke();
        ctx.fillStyle = C.ink; ctx.fillRect(x - 9 + sh, y - 13, 18, 5);
        if (this.st === 'burst') { // a flat white column with ink outline and a few puffs: steam, not fire
          ctx.beginPath(); ctx.moveTo(x - 10, y - 12); ctx.lineTo(x - w / 2 - 2, y - h); ctx.lineTo(x + w / 2 + 2, y - h); ctx.lineTo(x + 10, y - 12); ctx.closePath();
          ctx.fillStyle = 'rgba(243,235,215,.92)'; ctx.fill(); A.ol(ctx, 3); ctx.stroke();
          for (let i = 0; i < 4; i++) { const yy = y - 30 - i * (h / 5) - ((g.t * 4) % 20); ctx.beginPath(); ctx.arc(x + Math.sin(i * 2 + g.t * 0.2) * 8, yy, 8, 0, TAU); ctx.fillStyle = C.cream; ctx.fill(); A.ol(ctx, 2); ctx.stroke(); }
        }
      },
    };
  };

  // A wall of spikes pointing at you (dir -1: pointing left). Kills on touch.
  E.wallSpikes = function (x, y, h, dir) {
    const d = dir || -1, r = { x: d < 0 ? x : x + 6, y: y, w: 26, h: h };
    return {
      layer: 2, dz: { x: x - 10, y: y, w: 50, h: h },
      post(g) { if (g.touching(r)) g.kill('spikes', {}); },
      draw(ctx) {
        ctx.fillStyle = C.ink; ctx.fillRect(d < 0 ? x + 24 : x - 8, y, 14, h);
        const n = Math.round(h / 16), sh = h / n; ctx.fillStyle = C.ink; A.ol(ctx, 2.5);
        for (let i = 0; i < n; i++) { ctx.beginPath(); ctx.moveTo(d < 0 ? x + 26 : x, y + i * sh); ctx.lineTo(d < 0 ? x + 26 : x, y + (i + 1) * sh); ctx.lineTo(d < 0 ? x : x + 26, y + (i + 0.5) * sh); ctx.closePath(); ctx.fill(); ctx.stroke(); }
      },
    };
  };

  // A blade on a vertical rail across the line of a rope swing. It waits up at `top`, then dips down through the swing line (to `bot`)
  // for `dur` of every `per` frames and rises again. The dip is visible on the rail well before it comes down: swing through while it is up.
  E.vBlade = function (o) {
    const r = o.r || 24, per = o.per || 150, dur = o.dur || 50, ph = o.ph || 0;
    const yAt = (t) => { const s = mod(t + ph, per); return s < dur ? o.top + (o.bot - o.top) * Math.sin((s / dur) * Math.PI) : o.top; };
    return {
      layer: 2, spin: 0, cy: yAt(0), dz: { x: o.x - r, y: o.top - r, w: r * 2, h: o.bot - o.top + r * 2 },
      update(g) { this.cy = yAt(g.t); this.spin += 0.4; S.hum('saw', Math.max(0, 1 - Math.abs(g.p.x - o.x) / 420) * 0.8, 0.9); },
      post(g) { if (circRect(o.x, this.cy, r - 4, g.hurt())) g.kill('cut', {}); },
      draw(ctx, g) {
        const y0 = o.top - r - 8, y1 = o.bot + r + 8;
        ctx.fillStyle = C.ink; ctx.fillRect(o.x - 3, y0, 6, y1 - y0);
        ctx.fillStyle = C.yellow; for (let i = y0; i < y1; i += 24) ctx.fillRect(o.x - 1, i + 4, 2, 10);
        ctx.fillStyle = C.ink; ctx.fillRect(o.x - 9, y0 - 8, 18, 8); ctx.fillRect(o.x - 9, y1, 18, 8);
        E._bladeDisc(ctx, o.x, this.cy, r, this.spin);
      },
    };
  };
  /* ================= zone 4, part 2: slippery floors, gum and the ghost ================= */
  // A slippery floor (a "wet floor" that is actually ice). Same as a normal floor, but Crash is slow to get going and slow to stop
  // (the engine reads solid.slick). Pale, glinting top so it reads as ice at a glance. Jumping works normally.
  E.ice = function (x, w, o) {
    o = o || {};
    const y = o.y || FL, s = { x: x, y: y, w: w, h: o.h || 110, slick: true };
    return {
      layer: 1, solid: s, s: s,
      draw(ctx, g) {
        A.solid(ctx, { x: x, y: y, w: w, h: s.h, rivets: false, stripe: 'none' });
        ctx.save(); ctx.beginPath(); ctx.rect(x + 1.5, y + 1.5, w - 3, 15); ctx.clip();
        ctx.fillStyle = '#BFE3DC'; ctx.fillRect(x, y, w, 17);
        ctx.fillStyle = C.cream; for (let i = x + 14; i < x + w; i += 46) { ctx.beginPath(); ctx.moveTo(i, y + 15); ctx.lineTo(i + 11, y + 2); ctx.lineTo(i + 17, y + 2); ctx.lineTo(i + 6, y + 15); ctx.fill(); }
        ctx.restore();
        ctx.strokeStyle = C.ink; ctx.lineWidth = 2.6; ctx.beginPath(); ctx.moveTo(x + 1.5, y + 17); ctx.lineTo(x + w - 1.5, y + 17); ctx.stroke();
      },
    };
  };

  // A patch of chewing gum on the floor: slow feet, weak jump while Crash is standing in it, and strands that stretch off his shoes.
  E.gum = function (x, w, o) {
    o = o || {};
    const y = o.y || FL, r = A.rng((x * 3 + w) | 0), blobs = [];
    for (let i = x + 8; i < x + w - 6; i += 18 + ((r() * 12) | 0)) blobs.push({ x: i, h: 5 + r() * 5, w: 16 + r() * 14 });
    return {
      layer: 2, on: false, str: 0,
      update(g) {
        const p = g.p, cx = p.x + p.w / 2, was = this.on;
        this.on = !!(p.alive && p.grounded && p.mode === 'walk' && Math.abs(p.y + p.h - y) < 3 && cx > x - 4 && cx < x + w + 4);
        if (this.on) { p.gumT = 2; this.str = Math.min(1, this.str + 0.2); } else this.str = Math.max(0, this.str - 0.2);
        if (this.on && !was) g.sfx('squelch');
        if (this.on && Math.abs(p.vx) > 0.4 && g.t % 22 === 0) g.sfx('squelch');
      },
      draw(ctx, g) {
        ctx.save();
        ctx.fillStyle = '#E8727F'; ctx.lineJoin = 'round';
        ctx.beginPath(); ctx.moveTo(x, y);
        for (const b of blobs) { ctx.lineTo(b.x - b.w / 2, y); ctx.quadraticCurveTo(b.x, y - b.h * 2.2, b.x + b.w / 2, y); }
        ctx.lineTo(x + w, y); ctx.closePath(); ctx.fill(); A.ol(ctx, 2.6); ctx.stroke();
        ctx.fillStyle = C.cream; for (const b of blobs) { ctx.beginPath(); ctx.arc(b.x - 3, y - b.h * 0.9, 1.8, 0, TAU); ctx.fill(); }
        if (this.str > 0) { // strands from the shoes to the floor
          const p = g.p, cx = p.x + p.w / 2;
          ctx.strokeStyle = '#E8727F'; ctx.lineWidth = 3; ctx.lineCap = 'round';
          for (let i = -1; i <= 1; i += 2) { ctx.beginPath(); ctx.moveTo(cx + i * 6, y - 2); ctx.quadraticCurveTo(cx + i * 10 - p.vx * 3, y - 10 * this.str, cx + i * 5, y - 3); ctx.stroke(); }
        }
        ctx.restore();
      },
    };
  };

  /* A ghost dummy. It replays Crash's own movement `delay` frames late, so it is always standing where he stood a moment ago.
     Keep moving and it never catches up; stand still (or walk back over your own steps) for `delay` frames and it arrives: touching it kills.
     Tell: it fades in at the spawn point about 45 frames before it can hurt anyone, wails once, and when it gets close an arrow and its name
     sit at the edge of the screen. Same path and same timing on every attempt (it restarts with the level).  */
  E.ghost = function (o) {
    const D = o.delay || 120, name = o.name || 'GREG', hist = [];
    const off = document.createElement('canvas'); let octx = null, opx = 0;
    const e = { layer: 3, n: -999, cur: null, wailed: false, near: false };
    const pos = () => hist[Math.max(0, Math.min(hist.length - 1, hist.length - 1 - D))];
    e.post = function (g) {
      const p = g.p;
      hist.push({ x: p.x, y: p.y, f: p.f, ph: p.ph, vx: p.vx, vy: p.vy, air: !p.grounded || p.mode === 'hang' });
      this.n = hist.length - 1 - D;
      this.cur = this.n >= -45 ? pos() : null;
      if (!this.cur) return;
      if (!this.wailed) { this.wailed = true; g.sfx('ghostwail'); if (o.say) g.say(o.say); }
      if (this.n >= 15 && p.alive && g.state === 'play') {
        const c = this.cur;
        if (g.touching({ x: c.x + 4, y: c.y + 8, w: p.w - 8, h: p.h - 10 })) g.kill('ghost', { ghost: true });
        const close = Math.abs(c.x - p.x) < 200 && Math.abs(c.y - p.y) < 120;
        if (close && !this.near) { g.sfx('ghostnear'); if (o.sayNear) g.say(o.sayNear); }
        this.near = close;
      }
    };
    e.draw = function (ctx, g) {
      const c = this.cur; if (!c) return;
      const a = Math.max(0, Math.min(1, (this.n + 45) / 45)) * 0.62, px = g.px || 1;
      if (!octx || opx !== px) { off.width = Math.ceil(110 * px); off.height = Math.ceil(120 * px); octx = off.getContext('2d'); opx = px; }
      octx.setTransform(1, 0, 0, 1, 0, 0); octx.clearRect(0, 0, off.width, off.height);
      octx.setTransform(px, 0, 0, px, 0, 0);
      const bob = Math.sin(g.t * 0.07) * 2.5;
      A.crash(octx, 55, 100 + bob * 0, { f: c.f, ph: c.ph, run: Math.min(1, Math.abs(c.vx) / 3.6), inAir: c.air, air: Math.max(-1, Math.min(1, c.vy / 9)), face: 'shocked', sx: 1, sy: 1, hx: 0, hy: 0, a1: 0, a2: 0, lean: 0, look: c.f, t: g.t });
      octx.globalCompositeOperation = 'source-atop'; octx.fillStyle = 'rgba(223,240,236,0.62)'; octx.fillRect(0, 0, 110, 120);
      octx.globalCompositeOperation = 'source-over';
      ctx.save(); ctx.globalAlpha = a;
      ctx.drawImage(off, c.x + 12 - 55, c.y + 50 - 100 + bob, 110, 120);
      ctx.restore();
      if (this.n >= 0) A.text(ctx, name, c.x + 12, c.y - 14 + bob, { size: 13, font: DP.FONT.display, color: C.ink, stroke: C.cream, sw: 4 });
      // off-screen warning: an arrow on the left edge pointing at him
      const left = g.camX + 18;
      if (this.n >= 0 && c.x + 12 < g.camX - 10) {
        ctx.save(); ctx.translate(left, 300);
        ctx.fillStyle = C.cream; ctx.beginPath(); ctx.moveTo(-10, 0); ctx.lineTo(8, -14); ctx.lineTo(8, 14); ctx.closePath(); ctx.fill(); A.ol(ctx, 3); ctx.stroke();
        A.text(ctx, name, 38, 0, { size: 14, font: DP.FONT.display, color: C.ink, stroke: C.cream, sw: 4 });
        ctx.restore();
      }
    };
    return e;
  };
})();
