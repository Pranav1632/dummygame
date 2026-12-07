/* entities3.js — Zone 3 traps: arrow turrets, guillotines, rail blades, the ceiling hunter, the jaw door, the falling trophy, and the
   hidden floor/ceiling tricks (trapdoor, pop-up spikes, ceiling plate). Same contract as entities.js / entities2.js: plain objects with
   update(g) before the player moves, post(g) after, draw(ctx,g), optional solid(s). Everything runs off the frame counter g.t, which
   resets on every respawn, so a trap does the same thing every attempt (the hunter reacts to how Crash moves, which is the only input).
   Hidden traps are quiet, never invisible: each one has a tell you can only read in hindsight (3 rivets, a hairline seam, a soft tick). */
(function () {
  'use strict';
  const DP = window.DP, C = DP.C, A = DP.art, S = DP.audio, E = DP.E;
  const TAU = Math.PI * 2, FL = 430;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const flashOK = () => DP.store.data.settings.flash;
  function circRect(cx, cy, r, b) {
    const nx = clamp(cx, b.x, b.x + b.w), ny = clamp(cy, b.y, b.y + b.h), dx = cx - nx, dy = cy - ny;
    return dx * dx + dy * dy < r * r;
  }
  function gear(ctx, cx, cy, r, teeth, rot, depth) {
    ctx.beginPath();
    for (let i = 0; i < teeth * 2; i++) {
      const a = rot + (i / (teeth * 2)) * TAU, rad = i % 2 ? r - depth : r;
      ctx.lineTo(cx + Math.cos(a) * rad, cy + Math.sin(a) * rad);
    }
    ctx.closePath();
  }
  function bladeDisc(ctx, cx, cy, r, spin) {
    gear(ctx, cx, cy, r, 16, spin, 9);
    ctx.fillStyle = C.grey; ctx.fill(); A.ol(ctx, 3.4); ctx.stroke();
    A.circle(ctx, cx, cy, r - 13, C.cream, 2.8);
    ctx.beginPath(); for (let i = 0; i < 3; i++) { const a = spin * 0.7 + (i * TAU) / 3; ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(a) * (r - 15), cy + Math.sin(a) * (r - 15)); }
    A.ol(ctx, 2.6); ctx.stroke();
    A.circle(ctx, cx, cy, 7, C.red, 2.6);
  }

  /* ---------- arrows ---------- */
  // Arrow pointing along +dir with its tip at (tip, y). Red barbed head so the danger is not only a colour.
  function arrowShape(ctx, tip, y, dir, len) {
    ctx.save(); ctx.translate(tip, y); ctx.scale(dir, 1);
    ctx.fillStyle = C.grey; ctx.fillRect(-len + 2, -1, len - 8, 6);
    ctx.fillStyle = C.cream; ctx.fillRect(-len, -3, len - 8, 6); ctx.strokeStyle = C.ink; ctx.lineWidth = 2.4; ctx.strokeRect(-len, -3, len - 8, 6);
    ctx.beginPath(); ctx.moveTo(2, 0); ctx.lineTo(-16, -10); ctx.lineTo(-11, 0); ctx.lineTo(-16, 10); ctx.closePath();
    ctx.fillStyle = C.red; ctx.fill(); A.ol(ctx, 2.6); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-len, 0); ctx.lineTo(-len - 10, -8); ctx.lineTo(-len + 9, -3); ctx.moveTo(-len, 0); ctx.lineTo(-len - 10, 8); ctx.lineTo(-len + 9, 3);
    ctx.fillStyle = C.yellow; ctx.fill(); A.ol(ctx, 2.2); ctx.stroke();
    ctx.restore();
  }

  /* An arrow turret. It blinks its lamp for o.tell frames before every shot (o.volley: extra shots come with NO new blink; the
     turret draws all its arrows nocked, so a double-tap is readable in hindsight). An arrow in flight kills. If o.faceX is given the
     arrow sticks in that wall face and, with o.stick > 0, is a one-way step for that many frames. Arrows also stop dead in leftovers
     (a settled corpse pins the arrow), so earlier attempts can shield the next one. */
  E.arrowTurret = function (o) {
    const dir = o.dir || 1, len = o.len || 140, speed = o.speed || 14, tell = o.tell || 36, per = o.period, first = o.first || 0, volley = o.volley || [0];
    const plat = o.stick ? { x: dir > 0 ? o.faceX - len : o.faceX, y: o.y - 4, w: len, h: 9, oneway: true, on: false } : null;
    const endX = o.endX != null ? o.endX : (dir > 0 ? 99999 : -99999);
    const e = { layer: 2, arrows: [], solids: plat ? [plat] : [], lamp: false };
    const head = (a) => (dir > 0 ? { x: a.prev - 18, y: o.y - 7, w: a.tip - a.prev + 22, h: 14 } : { x: a.tip - 4, y: o.y - 7, w: a.prev - a.tip + 22, h: 14 });
    e.update = function (g) {
      const t = g.t, s = t - first, m = ((s % per) + per) % per;
      this.lamp = s >= -tell && m >= per - tell;
      if (this.lamp) {
        const k = m - (per - tell);
        if (k === 0) g.sfx('glint');
        if (k > 0 && k % 12 === 0) g.sfx('lamp');
      }
      if (s >= 0 && volley.indexOf(m) >= 0 && !this.arrows.some((a) => a.st === 'stuck' || a.st === 'pull')) {
        this.arrows.push({ tip: o.x, prev: o.x, st: 'fly', k: 0 }); g.sfx('thwip');
      }
      for (const a of this.arrows) {
        if (a.st === 'fly') {
          a.prev = a.tip; a.tip += dir * speed;
          if (o.faceX != null && (dir > 0 ? a.tip >= o.faceX : a.tip <= o.faceX)) {
            a.tip = o.faceX; a.k = 0; g.sfx('thunk'); g.rumble(3);
            g.puff('smoke', o.faceX, o.y, 3, { sp: 2, s: 4, life: 22 });
            if (plat) { a.st = 'stuck'; plat.on = true; if (o.say) g.say(o.say); } else a.st = 'dead';
          } else if (dir > 0 ? a.tip > endX : a.tip < endX) a.st = 'gone';
          else {
            const hr = head(a);
            for (const pc of g.pieces) { if (g.ov(pc.b, hr)) { a.st = 'dead'; a.k = 0; g.sfx('thunk'); g.puff('stuff', a.tip, o.y, 4, { sp: 3, s: 3, life: 30 }); break; } }
          }
        } else if (a.st === 'stuck') {
          a.k++;
          if (a.k === o.stick - 34) g.sfx('creak');
          if (a.k > o.stick - 34 && a.k % 7 === 0) g.sfx('rattle');
          if (a.k >= o.stick) { a.st = 'pull'; plat.on = false; g.sfx('reelc'); }
        } else if (a.st === 'pull') {
          a.tip -= dir * 22; a.prev = a.tip;
          if (dir > 0 ? a.tip <= o.x : a.tip >= o.x) a.st = 'gone';
        } else if (a.st === 'dead') { a.k++; if (a.k > 80) a.st = 'gone'; }
      }
      this.arrows = this.arrows.filter((a) => a.st !== 'gone');
    };
    e.post = function (g) {
      for (const a of this.arrows) {
        if (a.st === 'fly' && g.touching(head(a))) { g.kill('arrow', { dirx: dir }); if (o.onKill) o.onKill(g); return; }
      }
    };
    e.draw = function (ctx, g) {
      const x = o.x, y = o.y, bx = dir > 0 ? x - 50 : x;
      A.pRect(ctx, bx, y - 22, 50, 44, (x + y) | 0, 0.8); ctx.fillStyle = C.cream; ctx.fill(); A.ol(ctx, 3.4); ctx.stroke();
      A.hazard(ctx, dir > 0 ? bx + 4 : bx + 36, y - 18, 10, 36, 2);
      ctx.fillStyle = C.ink; ctx.fillRect(dir > 0 ? x - 8 : x - 2, y - 7, 10, 14);
      const lampX = dir > 0 ? bx + 24 : bx + 26;
      const on = this.lamp && (flashOK() ? Math.floor((g.t % 12) / 4) % 2 === 0 : true);
      A.circle(ctx, lampX, y - 10, 6.5, on ? C.red : C.grey, 2.6);
      if (volley.length > 1) { // two nocked arrows: the double-tap is printed on the turret, if you look
        arrowShape(ctx, x - dir * 4, y - 3, dir, 34); arrowShape(ctx, x - dir * 4, y + 5, dir, 34);
      }
      for (const a of this.arrows) {
        if (a.st === 'stuck' || a.st === 'fly' || a.st === 'pull' || a.st === 'dead') {
          const sh = a.st === 'stuck' && a.k > o.stick - 34 ? Math.sin(g.t * 1.7) * 2 : 0;
          arrowShape(ctx, a.tip, y + sh, dir, len);
        }
      }
    };
    return e;
  };

  /* ---------- hidden floor and ceiling tricks ---------- */
  // A floor tile that looks like floor. After Crash has stood on it for `delay` frames the flap drops and the spikes below are real.
  // Tells: two hairline seams, THREE rivets (the L12 alcove's trick), and a soft creak a moment before it goes.
  E.trapdoor = function (x, w, o) {
    o = o || {};
    const top = o.y || FL, delay = o.delay || 16;
    const s = { x: x, y: top, w: w, h: 22 };
    const e = { layer: 1, solid: s, cnt: 0, open: -1 };
    e.update = function (g) {
      const p = g.p;
      if (this.open < 0 && p.alive && p.grounded && p.ground === s) {
        this.cnt++;
        if (this.cnt === Math.max(1, delay - 9)) g.sfx('creak');
        if (this.cnt >= delay) { this.open = 0; s.on = false; g.sfx('trapopen'); g.rumble(3); g.puff('smoke', x + w / 2, top, 4, { sp: 2, s: 5, life: 24 }); }
      }
      if (this.open >= 0) this.open++;
    };
    e.post = function (g) {
      if (this.open >= 0 && g.touching({ x: x + 3, y: top + 66, w: w - 6, h: 44 })) g.kill('spikes', { hidden: 'trapdoor' });
    };
    e.draw = function (ctx, g) {
      if (this.open < 0) {
        A.solid(ctx, { x: x, y: top, w: w, h: 110 });
        ctx.strokeStyle = C.ink; ctx.lineWidth = 1.3; ctx.globalAlpha = 0.55;
        ctx.beginPath(); ctx.moveTo(x + 1, top + 2); ctx.lineTo(x + 1, top + 24); ctx.moveTo(x + w - 1, top + 2); ctx.lineTo(x + w - 1, top + 24); ctx.stroke(); ctx.globalAlpha = 1;
        ctx.fillStyle = C.ink; for (let k = 0; k < 3; k++) { ctx.beginPath(); ctx.arc(x + (w / 4) * (k + 1), top + 19, 1.8, 0, TAU); ctx.fill(); }
        return;
      }
      ctx.fillStyle = C.ink; ctx.fillRect(x, top, w, 110);
      A.spikes(ctx, x + 2, top + 70, w - 4, 'up', 40);
      const k = clamp(this.open / 8, 0, 1); // the flap swings down on its hinge, then hangs
      ctx.save(); ctx.translate(x + 2, top + 2); ctx.rotate(k * 1.45);
      A.pRect(ctx, 0, 0, w * 0.45, 20, x | 0, 0.6); ctx.fillStyle = C.cream; ctx.fill(); A.ol(ctx, 3); ctx.stroke(); ctx.restore();
      ctx.save(); ctx.translate(x + w - 2, top + 2); ctx.rotate(-k * 1.45);
      A.pRect(ctx, -w * 0.45, 0, w * 0.45, 20, (x + 5) | 0, 0.6); ctx.fillStyle = C.cream; ctx.fill(); A.ol(ctx, 3); ctx.stroke(); ctx.restore();
    };
    return e;
  };

  // Floor spikes under a quiet slit. Crash's centre crossing x in [trigX0, trigX1] (on the ground) sets them off: a dust puff and a
  // soft tick right away, the spikes `delay` frames later, and they stay up. Jump, or never stand there.
  E.popSpikes = function (x, w, o) {
    const top = o.y || FL, delay = o.delay || 18;
    const e = { layer: 2, trig: -1, up: false, k: 0 };
    e.update = function (g) {
      const p = g.p, cx = p.x + p.w / 2;
      if (this.trig < 0 && p.alive && p.grounded && cx >= o.trigX0 && cx <= o.trigX1) {
        this.trig = 0; g.sfx('tickc'); g.puff('smoke', x + w / 2, top - 2, 3, { sp: 1.2, s: 3, life: 20 });
      }
      if (this.trig >= 0 && !this.up) {
        this.trig++;
        if (this.trig === delay - 8) g.sfx('tickc');
        if (this.trig >= delay) { this.up = true; this.k = 0; g.sfx('popspike'); g.rumble(3); }
      }
      if (this.up && this.k < 4) this.k++;
    };
    e.post = function (g) {
      if (this.up && g.touching({ x: x + 2, y: top - 22 * clamp(this.k / 3, 0, 1) + 6, w: w - 4, h: 22 })) g.kill('spikes', { hidden: 'pop' });
    };
    e.draw = function (ctx) {
      ctx.fillStyle = C.ink; ctx.fillRect(x + 3, top - 1, w - 6, 3); // the slit
      ctx.beginPath(); for (let k = 0; k < 3; k++) { const px = x + (w / 4) * (k + 1); ctx.moveTo(px + 1.6, top + 8); ctx.arc(px, top + 8, 1.6, 0, TAU); }
      ctx.fillStyle = C.ink; ctx.fill();
      if (this.up) A.spikes(ctx, x + 2, top - 22 * clamp(this.k / 3, 0, 1), w - 4, 'up', 22);
    };
    return e;
  };

  // A ceiling plate with a seam in it. Head above o.y inside [x, x+w] and the plate drops spikes a few frames later (a cork death).
  // Staying low is the answer: a TAP of a jump is fine, a full jump is not. Tell: the seam, a trickle of dust, a soft tick.
  E.hiddenCeil = function (x, w, o) {
    const e = { layer: 2, k: -1, down: false };
    e.update = function (g) {
      const p = g.p, hr = g.hurt();
      if (p.alive && p.x + p.w > x && p.x < x + w && g.t % 34 === 0 && p.y > 330) g.puff('smoke', x + 10 + ((g.t * 7) % (w - 20)), 52, 1, { sp: 0.3, s: 2.5, life: 28, g: 0.06 });
      if (this.k < 0 && p.alive && g.state === 'play' && hr.x + hr.w > x && hr.x < x + w && hr.y < o.y) { this.k = 0; g.sfx('tickc'); }
      if (this.k >= 0) { this.k++; if (this.k === 3) g.puff('smoke', x + w / 2, 56, 4, { sp: 1.4, s: 3, life: 24 }); if (this.k === 6) { this.down = true; g.sfx('popspike'); g.rumble(4); } }
    };
    e.post = function (g) {
      if (this.down && g.touching({ x: x + 2, y: 50, w: w - 4, h: o.y + 44 - 50 })) { g.kill('cork', { hidden: 'ceil' }); if (o.onKill) o.onKill(g); }
    };
    e.draw = function (ctx) {
      ctx.strokeStyle = C.ink; ctx.lineWidth = 1.4; ctx.globalAlpha = 0.6;
      ctx.beginPath(); ctx.moveTo(x, 51); ctx.lineTo(x, 66); ctx.moveTo(x + w, 51); ctx.lineTo(x + w, 66); ctx.stroke(); ctx.globalAlpha = 1;
      if (this.down) A.spikes(ctx, x + 2, 50, w - 4, 'down', o.y + 44 - 50);
    };
    return e;
  };

  /* ---------- blades ---------- */
  // A saw sunk into the floor, a row of discs across width w. Cannot be walked over. Jump it.
  E.floorSaw = function (x, w, o) {
    o = o || {};
    const r = o.r || 28, n = Math.max(1, Math.round(w / 48)), cy = FL - 8, xs = [];
    for (let i = 0; i < n; i++) xs.push(x + (w * (i + 0.5)) / n);
    const e = { layer: 2, spin: 0, dz: { x: x, y: cy - r, w: w, h: r } };
    e.update = function (g) {
      this.spin += 0.34;
      const d = Math.abs(g.p.x - (x + w / 2));
      S.hum('saw', Math.max(0, 1 - d / 460), 1.1);
    };
    e.post = function (g) {
      const hr = g.hurt();
      for (const cx of xs) if (circRect(cx, cy, r - 4, hr)) { g.kill('saw', {}); return; }
    };
    e.draw = function (ctx) {
      ctx.fillStyle = C.ink; ctx.fillRect(x - 6, FL - 3, w + 12, 12);
      ctx.save(); ctx.beginPath(); ctx.rect(x - 40, 0, w + 80, FL + 1); ctx.clip();
      xs.forEach((cx, i) => bladeDisc(ctx, cx, cy, r, this.spin * (i % 2 ? -1 : 1)));
      ctx.restore();
      A.hazard(ctx, x - 14, FL - 6, 8, 14, 2); A.hazard(ctx, x + w + 6, FL - 6, 8, 14, 2);
    };
    return e;
  };

  // Guillotines on the ceiling, each on its own beat. The warning is a rope that starts to jitter, a lamp that flickers and a shadow
  // that settles on the floor. o.items: [{x, w, first, period, warn, hold}]
  E.chopper = function (o) {
    const e = { layer: 2, st: [] };
    const bladeH = 56, upB = 50 + bladeH;
    const calc = (it, t) => {
      const per = it.period, T = it.first;
      let u = T - t; if (u < 0) u = ((u % per) + per) % per;
      if (t < T) return { b: upB, ph: -1, u: u };
      const ph = (t - T) % per, hold = it.hold || 22;
      if (ph < 5) return { b: upB + (FL - upB) * (ph / 5), ph: ph, u: u };
      if (ph < 5 + hold) return { b: FL, ph: ph, u: u };
      const k = ph - 5 - hold;
      if (k < 18) return { b: FL - (FL - upB) * (k / 18), ph: ph, u: u };
      return { b: upB, ph: ph, u: u };
    };
    e.update = function (g) {
      o.items.forEach((it, i) => {
        const was = this.st[i] ? this.st[i].b : upB, s = calc(it, g.t), warn = it.warn || 36;
        this.st[i] = s;
        if (s.u > 0 && s.u <= warn && s.u % 9 === 0) g.sfx('lamp');
        if (was < 120 && s.b >= 120 && s.ph >= 0) { g.sfx('chop'); g.rumble(5); g.puff('smoke', it.x + it.w / 2, FL - 2, 3, { sp: 2, s: 5, life: 24 }); g.puff('conf', it.x + it.w / 2, FL - 10, 8, { sp: 4, up: 2, s: 3, g: 0.12, life: 50 }); }
      });
    };
    e.post = function (g) {
      o.items.forEach((it, i) => {
        const s = this.st[i]; if (!s) return;
        if (s.b > 372 && g.touching({ x: it.x + 4, y: 50, w: it.w - 8, h: s.b - 50 })) g.kill('cut', {});
      });
    };
    e.draw = function (ctx, g) {
      o.items.forEach((it, i) => {
        const s = this.st[i] || { b: upB, u: 999 }, warn = it.warn || 36, cx = it.x + it.w / 2, ok = flashOK();
        const warning = s.u > 0 && s.u <= warn;
        if (warning) { ctx.save(); ctx.globalAlpha = 0.5 * clamp(1 - s.u / warn, 0, 1); ctx.fillStyle = C.ink; ctx.fillRect(it.x + 4, FL - 9, it.w - 8, 8); ctx.restore(); }
        // guide posts, then rope, then the blade
        ctx.fillStyle = C.grey; ctx.fillRect(it.x - 4, 50, 5, 380); ctx.fillRect(it.x + it.w - 1, 50, 5, 380);
        const jit = warning ? Math.sin(g.t * 2.2) * 2.4 * clamp(1 - s.u / warn, 0.2, 1) : 0;
        const by = s.b - bladeH;
        ctx.strokeStyle = C.ink; ctx.lineWidth = 2.6; ctx.beginPath(); ctx.moveTo(cx, 50); ctx.lineTo(cx + jit, by); ctx.stroke();
        ctx.save(); ctx.translate(jit, 0);
        ctx.beginPath(); ctx.moveTo(it.x, by + 4); ctx.lineTo(it.x + it.w, by); ctx.lineTo(it.x + it.w, s.b - 12); ctx.lineTo(it.x, s.b); ctx.closePath();
        ctx.fillStyle = C.cream; ctx.fill(); A.ol(ctx, 3.6); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(it.x + 4, s.b - 3); ctx.lineTo(it.x + it.w - 3, s.b - 12); ctx.strokeStyle = C.red; ctx.lineWidth = 4; ctx.stroke();
        A.hazard(ctx, it.x + 6, by + 10, it.w - 12, 10, 2);
        ctx.restore();
        const lit = warning ? (ok ? Math.floor(s.u / 9) % 2 === 0 : false) : true;
        ctx.fillStyle = C.ink; ctx.fillRect(cx - 14, 50, 28, 8);
        A.circle(ctx, cx, 68, 6.5, lit ? C.yellow : C.grey, 2.6);
      });
    };
    return e;
  };

  // A disc on a rail that goes back and forth, with a pause at each end. Jump it or wait for the far end.
  E.railBlade = function (o) {
    const R = o.x1 - o.x0, travel = R / o.v, wait = o.wait || 24, total = 2 * (wait + travel), r = o.r || 26;
    const posAt = (t) => {
      const tt = (((t + (o.phase || 0)) % total) + total) % total;
      if (tt < wait) return o.x0;
      if (tt < wait + travel) return o.x0 + (tt - wait) * o.v;
      if (tt < 2 * wait + travel) return o.x1;
      return o.x1 - (tt - (2 * wait + travel)) * o.v;
    };
    const e = { layer: 2, cx: o.x0, spin: 0, dz: { x: o.x0 - r, y: o.y - r, w: R + 2 * r, h: 2 * r } };
    e.update = function (g) {
      this.cx = posAt(g.t); this.spin += 0.4;
      S.hum('saw', Math.max(0, 1 - Math.abs(g.p.x - this.cx) / 420) * 0.85, 0.9);
    };
    e.post = function (g) { if (circRect(this.cx, o.y, r - 4, g.hurt())) g.kill('cut', {}); };
    e.draw = function (ctx) {
      ctx.fillStyle = C.ink; ctx.fillRect(o.x0 - 20, o.y - 3, R + 40, 6);
      ctx.fillStyle = C.yellow; for (let i = o.x0 - 20; i < o.x1 + 20; i += 24) ctx.fillRect(i + 4, o.y - 1, 10, 2);
      ctx.save(); ctx.beginPath(); ctx.rect(o.x0 - 80, 0, R + 160, FL + 1); ctx.clip();
      bladeDisc(ctx, this.cx, o.y, r, this.spin); ctx.restore();
    };
    return e;
  };

  // A blade on the ceiling rail that chases Crash's x (slower than he runs). Stand still and it stops above you, its lamp turns red and
  // it drops: keep moving. Outside its rail it can't touch you. o: x0,x1,v,idle (frames of stillness before the drop),warn.
  E.hunter = function (o) {
    const e = { layer: 2, x: o.x0 + 30, idle: 0, st: 'follow', k: 0, b: 106, spin: 0 };
    e.update = function (g) {
      const p = g.p, cx = p.x + p.w / 2;
      this.spin += 0.35;
      const d = Math.abs(cx - this.x);
      S.hum('whirr', Math.max(0, 1 - d / 380) * (this.st === 'follow' ? 0.6 : 1), 0.8 + this.idle / (o.idle * 1.4));
      if (this.st === 'follow') {
        this.x += clamp(clamp(cx, o.x0, o.x1) - this.x, -o.v, o.v);
        const still = p.alive && g.state === 'play' && p.grounded && Math.abs(p.vx) < 0.5 && p.x > o.x0 - 60 && p.x < o.x1 + 60;
        this.idle = still ? this.idle + 1 : Math.max(0, this.idle - 3);
        if (this.idle > o.idle - o.warn && this.idle % 8 === 0) g.sfx('lamp');
        if (this.idle >= o.idle && Math.abs(this.x - cx) < 36) { this.st = 'drop'; this.k = 0; }
      } else {
        this.k++;
        if (this.st === 'drop') { this.b = 106 + (FL - 106) * clamp(this.k / 5, 0, 1); if (this.k === 5) { g.sfx('chop'); g.rumble(5); g.puff('smoke', this.x, FL - 2, 3, { sp: 2, s: 5, life: 24 }); this.st = 'hold'; this.k = 0; } }
        else if (this.st === 'hold') { if (this.k >= 20) { this.st = 'rise'; this.k = 0; } }
        else if (this.st === 'rise') { this.b = FL - (FL - 106) * clamp(this.k / 18, 0, 1); if (this.k >= 18) { this.st = 'follow'; this.idle = -50; this.b = 106; } }
      }
    };
    e.post = function (g) {
      if (this.b > 372 && g.touching({ x: this.x - 22, y: this.b - 52, w: 44, h: 52 })) g.kill('cut', {});
    };
    e.draw = function (ctx, g) {
      ctx.fillStyle = C.ink; ctx.fillRect(o.x0 - 30, 50, o.x1 - o.x0 + 60, 9);
      ctx.fillStyle = C.yellow; for (let i = o.x0 - 30; i < o.x1 + 30; i += 30) ctx.fillRect(i + 5, 53, 14, 3);
      const x = this.x, hot = this.idle > o.idle - o.warn || this.st !== 'follow', ok = flashOK();
      if (this.st !== 'follow') { ctx.strokeStyle = C.ink; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(x, 60); ctx.lineTo(x, this.b - 28); ctx.stroke(); }
      A.pRect(ctx, x - 24, 56, 48, 30, 77, 0.6); ctx.fillStyle = C.cream; ctx.fill(); A.ol(ctx, 3.4); ctx.stroke();
      A.circle(ctx, x, 70, 6, hot ? (ok ? (Math.floor(g.t / 5) % 2 ? C.red : C.yellow) : C.red) : C.grey, 2.4);
      const by = this.st === 'follow' ? 100 : this.b - 26;
      ctx.save(); ctx.beginPath(); ctx.rect(x - 60, 0, 120, FL + 1); ctx.clip(); bladeDisc(ctx, x, by, 24, this.spin); ctx.restore();
      if (this.st === 'follow' && this.idle > 10) { // a small shadow on the floor under it when it is thinking about it
        ctx.save(); ctx.globalAlpha = 0.45 * clamp(this.idle / o.idle, 0, 1); ctx.fillStyle = C.ink; ctx.fillRect(x - 22, FL - 8, 44, 8); ctx.restore();
      }
    };
    return e;
  };

  /* ---------- the jaw door ---------- */
  // A door you can see from the start. Its frame is a jaw. Green lamp = open; the lamp flickers for o.warn frames; then it SNAPS shut.
  // Touching the doorway while the jaw is shut (or closing) bites. In the flicker you can stand in the doorway, but not for long.
  E.jawDoor = function (o) {
    const per = o.period, green = o.green, warn = o.warn, snapAt = green + warn;
    const zone = { x: o.x + 8, y: o.y + 10, w: o.w - 16, h: o.h - 10 };
    const cyc = (t) => (t + (o.phase || 0)) % per;
    const open = (c) => (c < 10 ? c / 10 : c < snapAt ? 1 : c < snapAt + 4 ? 1 - (c - snapAt) / 4 : 0);
    const e = { layer: 1, c: 0 };
    e.update = function (g) {
      const c = cyc(g.t); this.c = c;
      if (o.enabled && !o.enabled(g)) return;
      if (c === snapAt) { g.sfx('jawsnap'); g.rumble(4); }
      if (c === 0 || (g.t === 0 && c > 0 && c < 10)) g.sfx('bayopen');
      if (c >= green && c < snapAt && c % 8 === 0) g.sfx('lamp');
    };
    e.post = function (g) {
      if (o.enabled && !o.enabled(g)) return;
      const c = this.c, inside = g.touching(zone);
      if (!inside) return;
      if (c >= 8 && c < green) { g.complete(o.how || {}); return; }
      if (c >= snapAt || c < 8) { g.kill('jaw', {}); if (o.onKill) o.onKill(g); return; }
      if (c === snapAt - 1) { g.kill('jaw', {}); if (o.onKill) o.onKill(g); } // still in the doorway at the snap
    };
    e.draw = function (ctx, g) {
      if (o.enabled && !o.enabled(g)) return;
      const c = this.c, op = open(c), x = o.x, y = o.y, w = o.w, h = o.h, ok = flashOK();
      A.door(ctx, x, y, w, h, {});
      // jaws: top and bottom bars with teeth, closing toward the middle
      const reach = (1 - op) * (h * 0.5 - 4), bar = 22;
      const jaw = (jy, dirn) => {
        A.pRect(ctx, x - 12, jy, w + 24, bar, (x + jy) | 0, 0.7); ctx.fillStyle = C.cream; ctx.fill(); A.ol(ctx, 3.4); ctx.stroke();
        ctx.fillStyle = C.red; A.ol(ctx, 2.2);
        const n = 6, tw = (w + 24) / n;
        for (let i = 0; i < n; i++) {
          const tx = x - 12 + i * tw, ty = dirn > 0 ? jy + bar : jy;
          ctx.beginPath(); ctx.moveTo(tx + 2, ty); ctx.lineTo(tx + tw - 2, ty); ctx.lineTo(tx + tw / 2, ty + dirn * 14); ctx.closePath(); ctx.fill(); ctx.stroke();
        }
      };
      jaw(y - 18 + reach, 1);
      jaw(y + h - bar + 18 - reach, -1);
      // the lamp above the door: green / flickering yellow / red
      let col = C.red, lit = true;
      if (c >= 8 && c < green) col = C.teal; else if (c >= green && c < snapAt) { col = C.yellow; lit = ok ? Math.floor(c / 4) % 2 === 0 : true; }
      const lx = x + w / 2, ly = y - 48;
      ctx.fillStyle = C.ink; ctx.fillRect(lx - 3, ly + 8, 6, 14);
      A.circle(ctx, lx, ly, 11, lit ? col : C.grey, 3.2);
      if (col === C.teal) { ctx.strokeStyle = C.ink; ctx.lineWidth = 2.4; [[-19, -12], [19, -12], [0, -26], [-22, 2], [22, 2]].forEach((v) => { ctx.beginPath(); ctx.moveTo(lx + v[0] * 0.62, ly + v[1] * 0.62); ctx.lineTo(lx + v[0], ly + v[1]); ctx.stroke(); }); }
    };
    return e;
  };

  /* ---------- the finale's trophy ---------- */
  // A gold cup on a rope above the stage. Step past o.trigX (on the ground) and a spotlight ring starts closing on the spot under it; when
  // the ring is tight the rope goes. Anything under it is flattened. Afterwards it is a solid block you can climb.
  E.trophyDrop = function (o) {
    const w = o.w || 70, h = o.h || 92, hang = o.hangY || 170, fl = o.floorY || FL;
    const e = { layer: 2, st: 'hang', k: 0, y: hang, vy: 0 };
    const kr = () => ({ x: o.x - w / 2 + 5, y: e.y - h / 2, w: w - 10, h: h });
    e.update = function (g) {
      const p = g.p, cx = p.x + p.w / 2;
      if (this.st === 'hang' && p.alive && p.grounded && g.state === 'play' && cx >= o.trigX && cx <= o.x + w) { this.st = 'armed'; this.k = 0; g.sfx('creak'); }
      if (this.st === 'armed') {
        this.k++;
        if (this.k % 14 === 0) g.sfx('creak');
        if (this.k % 10 === 0) g.sfx('tickb');
        if (this.k >= o.delay) { this.st = 'fall'; this.vy = 0; g.sfx('thwip'); }
      } else if (this.st === 'fall') {
        this.vy += 1.5; this.y += this.vy;
        if (this.y + h / 2 >= fl) {
          this.y = fl - h / 2; this.st = 'down'; this.solid = { x: o.x - w / 2, y: fl - h, w: w, h: h };
          g.sfx('dong'); g.rumble(12); g.puff('conf', o.x, fl - 20, 30, { sp: 8, up: 4, s: 3.6, g: 0.12, life: 90 }); g.puff('star', o.x, fl - 40, 8, { sp: 6, s: 7, life: 34, g: 0.05 });
          if (o.onLand) o.onLand(g);
        }
      }
    };
    e.post = function (g) {
      if (this.st === 'fall' && g.touching(kr())) { g.kill('trophy', {}); if (o.onKill) o.onKill(g); }
    };
    e.draw = function (ctx, g) {
      const x = o.x, sway = this.st === 'armed' ? Math.sin(g.t * 0.5) * 3.2 * (this.k / o.delay + 0.3) : this.st === 'hang' ? Math.sin(g.t * 0.04) * 1.2 : 0;
      if (this.st === 'armed' || this.st === 'fall') { // the spotlight ring on the floor
        const f = this.st === 'armed' ? clamp(this.k / o.delay, 0, 1) : 1, r = 74 - 36 * f;
        ctx.save(); ctx.translate(x, fl - 2); ctx.scale(1, 0.24);
        ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.lineWidth = 9; ctx.strokeStyle = C.ink; ctx.stroke(); ctx.lineWidth = 4; ctx.strokeStyle = C.yellow; ctx.stroke(); ctx.restore();
      }
      if (this.st !== 'down') { ctx.strokeStyle = C.ink; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x, 50); ctx.lineTo(x + sway, this.y - h / 2 + 4); ctx.stroke(); }
      ctx.save(); ctx.translate(x + (this.st === 'down' ? 0 : sway), this.y);
      if (this.st !== 'down') ctx.rotate(sway * 0.01);
      // cup: bowl, stem, base, handles, a star
      ctx.fillStyle = C.grey; ctx.fillRect(-w / 2 + 6, h / 2 - 17, w, 18);
      A.pRect(ctx, -w / 2 + 2, h / 2 - 20, w - 4, 20, 31, 0.6); ctx.fillStyle = C.ink; ctx.fill(); A.ol(ctx, 3); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-8, h / 2 - 20); ctx.lineTo(8, h / 2 - 20); ctx.lineTo(5, h / 2 - 38); ctx.lineTo(-5, h / 2 - 38); ctx.closePath(); ctx.fillStyle = C.yellow; ctx.fill(); A.ol(ctx, 3); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-w / 2 + 4, -h / 2 + 4); ctx.lineTo(w / 2 - 4, -h / 2 + 4); ctx.quadraticCurveTo(w / 2 - 6, h / 2 - 34, 0, h / 2 - 36); ctx.quadraticCurveTo(-w / 2 + 6, h / 2 - 34, -w / 2 + 4, -h / 2 + 4); ctx.closePath();
      ctx.fillStyle = C.yellow; ctx.fill(); A.ol(ctx, 3.4); ctx.stroke();
      ctx.beginPath(); ctx.arc(-w / 2 - 2, -h / 2 + 22, 11, -1.2, 1.9); ctx.arc(w / 2 + 2, -h / 2 + 22, 11, 1.2, -1.9, true);
      A.ol(ctx, 3.6); ctx.stroke();
      ctx.beginPath(); for (let i = 0; i < 10; i++) { const rad = i % 2 ? 5 : 12, a = -Math.PI / 2 + i * (TAU / 10); ctx.lineTo(Math.cos(a) * rad, -h / 2 + 26 + Math.sin(a) * rad); }
      ctx.closePath(); ctx.fillStyle = C.cream; ctx.fill(); A.ol(ctx, 2.4); ctx.stroke();
      ctx.restore();
    };
    return e;
  };
  // shared with entities4.js (aimed arrows, the rail blade on the final swing)
  E._arrowShape = arrowShape; E._circRect = circRect; E._bladeDisc = bladeDisc;
})();
