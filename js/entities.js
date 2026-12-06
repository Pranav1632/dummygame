/* entities.js — the traps, doors, buttons and furniture. Every trap fires the same way every time; nothing is random.
   Entities are plain objects: update(g) before the player moves, post(g) after, draw(ctx,g), optional solid / dz (danger zone). */
(function () {
  'use strict';
  const DP = window.DP, C = DP.C, A = DP.art, S = DP.audio, FONT = DP.FONT;
  const E = (DP.E = {});
  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  function circRect(cx, cy, r, b) {
    const nx = clamp(cx, b.x, b.x + b.w), ny = clamp(cy, b.y, b.y + b.h), dx = cx - nx, dy = cy - ny;
    return dx * dx + dy * dy < r * r;
  }
  function gearPath(ctx, cx, cy, r, teeth, rot, depth) {
    ctx.beginPath();
    for (let i = 0; i < teeth * 2; i++) {
      const a = rot + (i / (teeth * 2)) * TAU, rad = i % 2 ? r - depth : r;
      const a2 = a + (TAU / (teeth * 2)) * 0.5;
      ctx.lineTo(cx + Math.cos(a) * rad, cy + Math.sin(a) * rad);
      ctx.lineTo(cx + Math.cos(a2) * rad, cy + Math.sin(a2) * rad);
    }
    ctx.closePath();
  }

  /* ---------- scenery ---------- */
  // Wall panels, seams and a baseboard so a corridor looks like an office-safety corridor, not a void.
  E.room = function (o) {
    return {
      layer: 0,
      draw(ctx) {
        const w = o.w || 960, top = o.ceil == null ? 60 : o.ceil, fl = o.floor == null ? 430 : o.floor;
        ctx.save();
        ctx.strokeStyle = C.grey; ctx.lineWidth = 3;
        for (let x = 80; x < w; x += 160) { ctx.beginPath(); ctx.moveTo(x, top); ctx.lineTo(x, fl); ctx.stroke(); }
        ctx.fillStyle = C.grey;
        for (let x = 80; x < w; x += 160) { ctx.fillRect(x - 5, top + 40, 10, 6); ctx.fillRect(x - 5, fl - 60, 10, 6); }
        ctx.fillRect(0, fl - 10, w, 4);
        ctx.restore();
      },
    };
  };
  E.deco = function (fn, layer) { return { layer: layer == null ? 0 : layer, draw: fn }; };
  E.sign = function (x, y, w, h, lines, o) {
    o = o || {};
    return {
      layer: o.layer == null ? 0 : o.layer,
      draw(ctx, g) {
        const rot = (o.rot || 0) + (o.wobble ? Math.sin(g.t * 0.04 + x) * 0.02 : 0);
        A.sign(ctx, x, y, w, h, typeof lines === 'function' ? lines(g) : lines, { size: o.size, fill: o.fill, color: o.color, rot: rot, font: o.font });
      },
    };
  };
  E.solid = function (x, y, w, h, o) {
    o = o || {};
    const s = { x: x, y: y, w: w, h: h };
    if (o.landOk) s.landOk = true;
    return {
      layer: 1, solid: s, s: s,
      draw(ctx) { if (!o.hidden) A.solid(ctx, { x: x, y: y, w: w, h: h, fill: o.fill, stripe: o.stripe, rivets: o.rivets, noShadow: o.noShadow }); },
    };
  };
  function drawBelt(ctx, x, y, w, h, speed, t) {
    ctx.fillStyle = C.grey; ctx.fillRect(x + 5, y + 6, w, h);
    A.pRect(ctx, x, y, w, h, (x + y) | 0, 0.8); ctx.fillStyle = C.ink; ctx.fill(); A.ol(ctx, 3.5); ctx.stroke();
    ctx.save(); ctx.beginPath(); ctx.rect(x + 3, y + 3, w - 6, h - 6); ctx.clip();
    const d = Math.sign(speed) || 1, off = (((t * Math.abs(speed) * 1.4) % 30) + 30) % 30;
    ctx.fillStyle = C.yellow;
    for (let cx = x - 30; cx < x + w + 30; cx += 30) {
      const px = d > 0 ? cx + off : cx + 30 - off;
      ctx.beginPath(); ctx.moveTo(px, y + 5); ctx.lineTo(px + 9 * d, y + h / 2); ctx.lineTo(px, y + h - 5); ctx.lineTo(px + 6 * d, y + h - 5); ctx.lineTo(px + 15 * d, y + h / 2); ctx.lineTo(px + 6 * d, y + 5); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }
  E.belt = function (x, y, w, h, speed) {
    const s = { x: x, y: y, w: w, h: h, belt: speed };
    return { layer: 1, solid: s, s: s, draw(ctx, g) { drawBelt(ctx, x, y, w, h, speed, g.t); } };
  };

  /* ---------- hazards ---------- */
  // Spikes. dir 'up' stands on y+h; 'down' hangs from y. type is the death it causes.
  E.spikes = function (x, y, w, h, o) {
    o = o || {};
    const r = { x: x + 2, y: y + 6, w: w - 4, h: h - 6 };
    if (o.dir === 'down') { r.y = y; }
    return {
      layer: 2, dz: { x: x, y: y, w: w, h: h },
      post(g) { if (!o.off && g.touching(r)) g.kill(o.type || 'spikes', { bias: o.bias || 0 }); },
      draw(ctx) { A.spikes(ctx, x, y, w, o.dir === 'down' ? 'down' : 'up', h); },
    };
  };
  E.exitZone = function (r, how) {
    return { layer: 2, post(g) { if (g.touching(r)) g.complete(how || {}); } };
  };
  E.door = function (x, y, w, h, o) {
    o = o || {};
    return {
      layer: 1, dz: o.painted ? { x: x, y: y, w: w, h: h } : null,
      post(g) {
        if (o.painted && g.touching({ x: x + 6, y: y, w: w - 12, h: h })) g.kill('zap', {});
        else if (!o.painted && !o.closed && g.touching({ x: x + 8, y: y + 10, w: w - 16, h: h - 10 })) g.complete(o.how || {});
      },
      draw(ctx) {
        A.door(ctx, x, y, w, h, { painted: o.painted });
        if (o.painted) { // a few drips of wet teal on the floor, if you look
          ctx.fillStyle = C.teal; ctx.fillRect(x + 12, y + h, 5, 7); ctx.fillRect(x + w - 24, y + h, 4, 4); ctx.fillRect(x + 28, y + h, 3, 10);
        }
      },
    };
  };
  // A caution-taped pit drawn into the floor (decor only; the gap itself is just missing floor).
  E.pit = function (x, w, y, o) {
    o = o || {};
    return {
      layer: 1,
      draw(ctx) {
        ctx.fillStyle = C.ink; ctx.fillRect(x, y, w, 540 - y);
        ctx.fillStyle = C.grey; for (let i = 0; i < 6; i++) ctx.fillRect(x + 8 + i * (w / 6), y + 40 + (i % 2) * 50, 3, 24);
        A.hazard(ctx, x - 14, y, 14, 540 - y, 3); A.hazard(ctx, x + w, y, 14, 540 - y, 3);
        if (o.tape !== false) { A.tape(ctx, x - 14, y - 22, x + w + 14, y - 14, 12); A.tape(ctx, x - 14, y - 12, x + w + 14, y - 30, 8); }
      },
    };
  };
  E.trigger = function (xmin, fn) {
    return { layer: 9, done: false, post(g) { if (!this.done && g.p.alive && g.p.x + g.p.w / 2 > xmin) { this.done = true; fn(g); } } };
  };

  /* ---------- the button, and the saw it stops ---------- */
  // A flush floor pad. Pressed by Crash OR anything left of a previous Crash. Same rule every time.
  E.button = function (x, y, w, o) {
    o = o || {};
    const b = {
      layer: 2, pressed: false, by: null, down: 0,
      trig: { x: x, y: y - 8, w: w, h: 14 },
      update(g) {
        const by = g.pressed(this.trig), now = !!by;
        if (now !== this.pressed) {
          g.sfx('click');
          if (now && o.say) g.say(by === 'piece' ? 'button_corpse' : 'button_down');
          if (now && by === 'piece' && !g.mem.sacrificed && o.sacrifice) { g.mem.sacrificed = true; g.say('sacrifice'); }
        }
        this.pressed = now; this.by = by;
        this.down += ((now ? 1 : 0) - this.down) * 0.4;
      },
      draw(ctx) {
        const d = this.down * 5;
        ctx.fillStyle = C.grey; ctx.fillRect(x - 2, y - 1, w + 8, 10);
        A.pRect(ctx, x - 6, y - 5, w + 12, 12, x | 0, 0.8); ctx.fillStyle = C.yellow; ctx.fill(); A.ol(ctx, 3); ctx.stroke();
        A.hazard(ctx, x - 5, y - 4, w + 10, 5, 2);
        // the big red dome
        ctx.beginPath(); ctx.moveTo(x + 6, y - 4); ctx.quadraticCurveTo(x + w / 2, y - 22 + d, x + w - 6, y - 4); ctx.closePath();
        ctx.fillStyle = C.red; ctx.fill(); A.ol(ctx, 3.2); ctx.stroke();
        A.text(ctx, 'STOP', x + w / 2, y - 9 + d * 0.4, { size: 11, font: FONT.display, color: C.cream });
      },
    };
    return b;
  };
  function drawSaw(ctx, cx, cy, r, spin, stopped) {
    gearPath(ctx, cx, cy, r, 18, spin, 11);
    ctx.fillStyle = C.grey; ctx.fill(); A.ol(ctx, 3.6); ctx.stroke();
    ctx.beginPath(); ctx.arc(cx, cy, r - 16, 0, TAU); ctx.fillStyle = C.cream; ctx.fill(); A.ol(ctx, 3); ctx.stroke();
    for (let i = 0; i < 3; i++) {
      const a = spin * 0.6 + (i * TAU) / 3;
      ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(a) * (r - 18), cy + Math.sin(a) * (r - 18)); A.ol(ctx, 3); ctx.stroke();
    }
    A.circle(ctx, cx, cy, 11, stopped ? C.teal : C.red, 3);
  }
  E.saw = function (cx, cy, r, o) {
    o = o || {};
    const e = {
      layer: 2, spin: 0, speed: 0.38, stopped: false,
      dz: { x: cx - r, y: cy - r, w: r * 2, h: r * 2 },
      update(g) {
        const stop = o.btn && o.btn.pressed;
        const target = stop ? 0 : 0.38;
        this.speed += (target - this.speed) * 0.14;
        if (this.speed < 0.01) this.speed = 0;
        this.stopped = this.speed < 0.08;
        this.spin += this.speed;
        const d = Math.hypot(g.p.x - cx, g.p.y - cy);
        S.hum('saw', Math.max(0, 1 - d / 500) * (this.speed / 0.38), 0.6 + this.speed);
      },
      post(g) {
        if (!this.stopped && circRect(cx, cy, r - 4, g.hurt()) && g.p.alive && g.state === 'play') g.kill('saw', {});
      },
      draw(ctx) {
        // housing and arm
        ctx.fillStyle = C.grey; ctx.fillRect(cx - 18 + 4, o.armTop + 4, 36, cy - o.armTop);
        A.pRect(ctx, cx - 18, o.armTop, 36, cy - o.armTop, 77, 0.6); ctx.fillStyle = C.cream; ctx.fill(); A.ol(ctx, 3.5); ctx.stroke();
        drawSaw(ctx, cx, cy, r, this.spin, this.stopped);
        if (this.stopped) A.sign(ctx, cx - 32, cy - r - 30, 64, 22, 'JAMMED', { size: 15, fill: C.cream });
      },
    };
    return e;
  };
  // A decorative panel. Looks like the answer. Is not the answer.
  E.fakePanel = function (x, y, o) {
    o = o || {};
    const w = 74, h = 96;
    return {
      layer: 0, clickRect: { x: x, y: y, w: w, h: h }, press: 0,
      click(g) { this.press = 14; g.sfx('click'); g.say('panel_click'); },
      update() { if (this.press > 0) this.press--; },
      draw(ctx) {
        A.pRect(ctx, x, y, w, h, 31, 1); ctx.fillStyle = C.yellow; ctx.fill(); A.ol(ctx, 3.5); ctx.stroke();
        A.hazard(ctx, x + 6, y + 6, w - 12, 10, 2);
        A.circle(ctx, x + w / 2, y + 50, 21, C.cream, 3);
        A.circle(ctx, x + w / 2, y + 50, 15 - (this.press > 0 ? 2 : 0), C.red, 3);
        A.text(ctx, 'EMERGENCY', x + w / 2, y + 82, { size: 11, font: FONT.display });
        A.text(ctx, 'STOP', x + w / 2, y + 92, { size: 10, font: FONT.display, color: C.red });
      },
    };
  };

  /* ---------- Level 2: collapsing tiles ---------- */
  E.collapse = function (o) {
    const tiles = [], solids = [];
    for (let i = 0; i < o.n; i++) {
      const s = { x: o.x + i * o.tw, y: o.y, w: o.tw, h: 24 };
      solids.push(s);
      tiles.push({ s: s, i: i, warn: o.start + i * o.per, drop: o.start + i * o.per + 14, vy: 0, dy: 0, gone: false, pop: -1 });
    }
    return {
      layer: 1, solids: solids, tiles: tiles,
      dz: o.spike != null ? { x: o.x + o.spike * o.tw, y: o.y - 24, w: o.tw, h: 24 } : null,
      update(g) {
        for (const t of tiles) {
          if (!t.gone && g.t >= t.drop) { t.gone = true; t.s.on = false; if (t.i % 3 === 0) g.sfx('rattle'); }
          if (t.gone) { t.vy += 0.6; t.dy += t.vy; }
        }
      },
      post(g) {
        if (o.spike == null) return;
        const t = tiles[o.spike];
        if (t.pop < 0 && g.p.alive && g.p.ground === t.s && g.p.grounded) { t.pop = 0; g.sfx('spark'); }
        if (t.pop >= 0) { t.pop++; if (t.pop === 3 && g.touching({ x: t.s.x + 3, y: o.y - 20, w: o.tw - 6, h: 20 })) g.kill('spikes', {}); }
      },
      draw(ctx, g) {
        for (const t of tiles) {
          if (t.dy > 560) continue;
          const sh = !t.gone && g.t >= t.warn ? Math.sin(g.t * 2.4 + t.i) * 1.8 : 0;
          ctx.save(); ctx.translate(sh, t.dy); if (t.gone) ctx.rotate(t.vy * 0.01 * (t.i % 2 ? 1 : -1));
          A.solid(ctx, { x: t.s.x, y: t.s.y, w: t.s.w, h: t.s.h, rivets: false });
          ctx.fillStyle = C.ink;
          const rv = t.i === o.spike ? 3 : 2; // the rivets are a tell. only if you were looking.
          for (let k = 0; k < rv; k++) { ctx.beginPath(); ctx.arc(t.s.x + (t.s.w / (rv + 1)) * (k + 1), t.s.y + 19, 1.8, 0, TAU); ctx.fill(); }
          if (t.pop >= 0) A.spikes(ctx, t.s.x + 2, t.s.y - 22 * Math.min(1, t.pop / 3), t.s.w - 4, 'up', 22);
          ctx.restore();
        }
      },
    };
  };

  /* ---------- Level 4: health pack and the closing walls ---------- */
  E.pack = function (x, y, o) {
    const r = { x: x - 15, y: y - 30, w: 30, h: 30 };
    return {
      layer: 2, taken: false, r: r,
      post(g) { if (!this.taken && g.touching(r, -2)) { this.taken = true; g.sfx('squeak'); if (o && o.onTake) o.onTake(g); } },
      draw(ctx, g) {
        if (this.taken) return;
        const bob = Math.sin(g.t * 0.08) * 3;
        ctx.save(); ctx.translate(x, y - 15 + bob);
        ctx.fillStyle = C.grey; ctx.fillRect(-13, -11, 30, 28);
        A.pRect(ctx, -15, -15, 30, 30, 9, 0.8); ctx.fillStyle = C.cream; ctx.fill(); A.ol(ctx, 3.2); ctx.stroke();
        ctx.fillStyle = C.teal; ctx.fillRect(-3.5, -10, 7, 20); ctx.fillRect(-10, -3.5, 20, 7);
        A.ol(ctx, 2); ctx.strokeRect(-3.5, -10, 7, 20); ctx.strokeRect(-10, -3.5, 20, 7);
        ctx.fillStyle = C.cream; ctx.fillRect(-3, -3, 6, 6);
        ctx.restore();
        // sparkles, because it is FREE
        ctx.save(); ctx.translate(x, y - 15 + bob); ctx.strokeStyle = C.ink; ctx.lineWidth = 2.4;
        const k = 1 + Math.sin(g.t * 0.2) * 0.25;
        [[-22, -22], [23, -18]].forEach((p) => { ctx.beginPath(); ctx.moveTo(p[0] - 5 * k, p[1]); ctx.lineTo(p[0] + 5 * k, p[1]); ctx.moveTo(p[0], p[1] - 5 * k); ctx.lineTo(p[0], p[1] + 5 * k); ctx.stroke(); });
        ctx.restore();
        A.sign(ctx, x - 40, y - 76 + bob, 80, 24, 'FREE!', { size: 18, fill: C.yellow, rot: -0.04 });
      },
    };
  };
  E.crushers = function (o) {
    const L = { x: o.lx, y: o.y, w: o.wl, h: o.h }, R = { x: o.rx, y: o.y, w: o.wr, h: o.h };
    if (o.fromView) { L.on = false; R.on = false; } // slide in from the edges of whatever room you are standing in
    return {
      layer: 1, active: false, solids: [L, R], L: L, R: R,
      start(g) {
        this.active = true; g.sfx('clunk'); g.rumble(5);
        if (o.fromView) { L.x = g.camX - L.w; R.x = g.camX + g.W; L.on = true; R.on = true; }
      },
      update(g) {
        if (!this.active) return;
        const p = g.p;
        L.x += o.speed; R.x -= o.speed;
        if (L.x + L.w > R.x) L.x = R.x - L.w;
        S.hum('grind', 1, 1);
        if (g.t % 12 === 0) g.rumble(2);
        for (const pc of g.pieces) { const b = pc.b; if (b.x + b.w > L.x && b.x < R.x + R.w) b.x = clamp(b.x, L.x + L.w, R.x - b.w); }
        if (p && p.alive && g.state === 'play') {
          if (p.x < L.x + L.w) p.x = L.x + L.w;
          if (p.x + p.w > R.x) p.x = R.x - p.w;
          if (R.x - (L.x + L.w) < p.w - 1) { p.x = (L.x + L.w + R.x) / 2 - p.w / 2; g.kill('pancake', {}); }
        }
      },
      draw(ctx) {
        if (o.fromView && !this.active) return;
        [L, R].forEach((w, i) => {
          A.solid(ctx, { x: w.x, y: w.y, w: w.w, h: w.h, stripe: 'none', rivets: false });
          A.hazard(ctx, i === 0 ? w.x + w.w - 12 : w.x, w.y, 12, w.h, 2);
        });
      },
    };
  };
  E.shutter = function (x, y, w, h) {
    const s = { x: x, y: y, w: w, h: h, on: true };
    return {
      layer: 2, solid: s, open: false, lift: 0,
      update(g) { if (this.open && this.lift < h) { this.lift += 4; if (this.lift >= h) s.on = false; } },
      draw(ctx) {
        if (this.lift >= h) return;
        ctx.save(); ctx.beginPath(); ctx.rect(x - 4, y - 4, w + 8, h + 8); ctx.clip();
        A.solid(ctx, { x: x, y: y - this.lift, w: w, h: h, stripe: 'none', rivets: false, fill: C.cream });
        A.hazard(ctx, x + 6, y - this.lift + 8, w - 12, 14, 2);
        for (let i = 1; i < 6; i++) { ctx.fillStyle = C.ink; ctx.fillRect(x + 4, y - this.lift + 22 + i * ((h - 30) / 6), w - 8, 3); }
        A.sign(ctx, x - 14, y - this.lift + h / 2 - 12, w + 28, 26, this.open ? 'OPENING' : 'CLOSED', { size: 16, fill: C.cream, rot: -0.03 });
        ctx.restore();
      },
    };
  };

  /* ---------- Level 6: heat plate, hidden gap, grinder ---------- */
  E.heat = function (x, y, w, plate, o) {
    return {
      layer: 2, heat: 0, plate: plate, dz: { x: x, y: y - 40, w: w, h: 40 },
      update(g) {
        const p = g.p, on = p.alive && p.grounded && p.ground === plate;
        if (on) this.heat++; else this.heat = Math.max(0, this.heat - 3);
        if (this.heat === o.t1) { g.sfx('fire'); g.say('heat_warn'); }
        if (this.heat >= o.t2 && p.alive && g.state === 'play') g.kill('crisp', {});
      },
      draw(ctx, g) {
        const k = this.heat / o.t2;
        // teal "SAFE ZONE" pad: teal is the colour of lies
        ctx.fillStyle = C.teal; ctx.fillRect(x + 4, y + 12, w - 8, 8);
        ctx.strokeStyle = C.ink; ctx.lineWidth = 2.5; ctx.strokeRect(x + 4, y + 12, w - 8, 8);
        A.text(ctx, 'SAFE ZONE', x + w / 2, y + 16.5, { size: 11, font: FONT.display, color: C.cream });
        if (this.heat > o.t1 * 0.4) { // hot: red bars creep in, then the jets
          const n = Math.floor(clamp(k, 0, 1) * 8);
          ctx.fillStyle = C.red;
          for (let i = 0; i < n; i++) ctx.fillRect(x + 8 + i * ((w - 16) / 8), y + 12, (w - 16) / 8 - 2, 8);
        }
        if (this.heat > o.t1) {
          const r = A.rng(g.t * 3 + 5);
          for (let i = 0; i < 7; i++) {
            const fx = x + 14 + i * ((w - 28) / 6), fh = 14 + k * 26 + r() * 14;
            ctx.beginPath(); ctx.moveTo(fx - 7, y + 12); ctx.quadraticCurveTo(fx - 4, y + 12 - fh * 0.7, fx + (r() - 0.5) * 6, y + 12 - fh); ctx.quadraticCurveTo(fx + 5, y + 12 - fh * 0.5, fx + 7, y + 12);
            ctx.closePath(); ctx.fillStyle = i % 2 ? C.yellow : C.red; ctx.fill(); A.ol(ctx, 2.4); ctx.stroke();
          }
        } else if (this.heat > o.t1 * 0.5 && g.t % 9 === 0) g.puff('smoke', x + 20 + ((g.t * 7) % (w - 40)), y + 8, 1, { sp: 0.6, up: 1, s: 4, life: 36 });
      },
    };
  };
  // A belt segment that is secretly a trapdoor. Seam rattles, then opens for a while, forever, on the same beat.
  E.gap = function (x, y, w, h, speed, o) {
    const s = { x: x, y: y, w: w, h: h, belt: speed };
    const untilOpen = (t) => (((o.first - t) % o.period) + o.period) % o.period;
    const isOpen = (t) => t >= o.first && (t - o.first) % o.period < o.open;
    return {
      layer: 1, solid: s, wasWarn: false,
      update(g) {
        const open = isOpen(g.t);
        s.on = !open; s.belt = speed;
        const warn = !open && untilOpen(g.t) <= o.warn && untilOpen(g.t) > 0;
        if (warn && !this.wasWarn) g.sfx('rattle');
        this.wasWarn = warn; this.warn = warn; this.open = open;
        if (warn && g.t % 6 === 0) g.sfx('click');
      },
      draw(ctx, g) {
        if (this.open) {
          ctx.fillStyle = C.ink; ctx.fillRect(x, y - 2, w, h + 4);
          A.hazard(ctx, x - 8, y, 8, h, 2); A.hazard(ctx, x + w, y, 8, h, 2);
          return;
        }
        const sh = this.warn ? Math.sin(g.t * 3) * 1.6 : 0;
        ctx.save(); ctx.translate(0, sh);
        drawBelt(ctx, x, y, w, h, speed, g.t);
        ctx.strokeStyle = C.cream; ctx.lineWidth = 2; ctx.setLineDash([6, 5]);
        ctx.beginPath(); ctx.moveTo(x + 1, y + 2); ctx.lineTo(x + 1, y + h - 2); ctx.moveTo(x + w - 1, y + 2); ctx.lineTo(x + w - 1, y + h - 2); ctx.stroke();
        ctx.restore();
      },
    };
  };
  E.grinder = function (x, y, w, h) {
    const rect = { x: x, y: y, w: w, h: h };
    return {
      layer: 2, rot: 0, dz: rect,
      update(g) { this.rot += 0.07; const d = Math.hypot(g.p.x - x, g.p.y - y); S.hum('grind', Math.max(0, 1 - d / 420) * 0.9, 1); },
      post(g) { if (g.touching({ x: x + 6, y: y + 8, w: w - 12, h: h - 10 })) g.kill('gears', {}); },
      draw(ctx) {
        ctx.fillStyle = C.ink; ctx.fillRect(x, y, w, h);
        ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
        const gs = [[x + 42, y + 62, 54, 1], [x + 136, y + 56, 46, -1], [x + 92, y + 138, 60, -1]];
        gs.forEach((q, i) => {
          gearPath(ctx, q[0], q[1], q[2], 12, this.rot * q[3] * (54 / q[2]) + i, 12);
          ctx.fillStyle = i === 1 ? C.yellow : C.grey; ctx.fill(); A.ol(ctx, 3.4); ctx.stroke();
          A.circle(ctx, q[0], q[1], 10, C.cream, 3);
        });
        ctx.restore();
        A.hazard(ctx, x - 12, y, 12, h, 3);
        A.ol(ctx, 3.5); ctx.strokeRect(x, y, w, h);
        A.sign(ctx, x + 20, y - 34, w - 40, 26, 'NOT A SLIDE', { size: 16, fill: C.yellow });
      },
    };
  };

  /* ---------- Level 7: the cannon ---------- */
  E.cannon = function (o) {
    const c = {
      layer: 2, jostle: 0, angle: 0, fired: false, kick: 0,
      mid: o.mid, amp: o.amp,
      angleAt(t) { return this.mid + this.amp * Math.sin((t / o.period) * TAU + (o.phase || 0)) + this.jostle; },
      muzzle(a) { return { x: o.px + Math.cos(a) * o.len, y: o.py - Math.sin(a) * o.len }; },
      update(g) {
        const p = g.p; if (!p.alive) return;
        this.angle = this.angleAt(g.t);
        if (this.kick > 0) this.kick--;
        if (p.mode !== 'cannon') return;
        const m = this.muzzle(this.angle);
        p.x = m.x - p.w / 2; p.y = m.y - p.h / 2; p.px = p.x; p.py = p.y;
        const moved = g.input.left || g.input.right;
        if (moved) { this.jostle = Math.min(0.5, this.jostle + 0.035); g.mem.jostled = true; if (g.t % 8 === 0) { g.sfx('rattle'); g.say('cannon_jostle'); } }
        const auto = g.t >= o.fuse;
        if (g.input.jumpPress || auto) {
          g.input.jumpPress = false;
          const a = this.angleAt(g.t), v = o.v0 * (this.jostle > 0.07 ? 0.86 : 1);
          p.mode = 'flying'; p.vx = Math.cos(a) * v; p.vy = -Math.sin(a) * v; p.fx = v; p.rot = 0;
          g.sfx('cannon'); g.rumble(7); this.kick = 12;
          g.puff('smoke', m.x, m.y, 8, { sp: 3, s: 7, life: 40, dir: -a, arc: 0.7 });
          g.puff('spark', m.x, m.y, 8, { sp: 7, s: 3, life: 18, dir: -a, arc: 0.6 });
          g.say(auto ? 'cannon_auto' : 'cannon_fire');
        }
      },
      draw(ctx, g) {
        const a = this.angle || this.angleAt(g.t), len = o.len, th = 44, px = o.px, py = o.py, back = this.kick * 0.9;
        // base and wheel
        ctx.fillStyle = C.grey; ctx.fillRect(px - 52 + 4, py + 10, 112, 36);
        A.pRect(ctx, px - 52, py + 6, 112, 36, 3, 1); ctx.fillStyle = C.cream; ctx.fill(); A.ol(ctx, 3.6); ctx.stroke();
        A.hazard(ctx, px - 50, py + 8, 108, 9, 2);
        // Crash, upright in barrel coordinates, head poking out of the muzzle
        ctx.save(); ctx.translate(px, py); ctx.rotate(-a);
        if (g.p.mode === 'cannon') {
          ctx.save(); ctx.translate(len - 8 - back, 0); ctx.rotate(Math.PI / 2);
          const jost = this.jostle > 0.02;
          A.crash(ctx, 0, 18, { f: 1, face: jost ? 'dazed' : (g.t % 160 > 110 ? 'worried' : 'calm'), inAir: false, run: 0, fwd: true, t: g.t, blink: g.t % 150 < 6 });
          ctx.restore();
        }
        // tube
        ctx.fillStyle = C.grey; ctx.fillRect(4 - back, -th / 2 + 4, len + 4, th);
        A.pRect(ctx, -10 - back, -th / 2, len + 4, th, 5, 0.8); ctx.fillStyle = C.ink; ctx.fill(); A.ol(ctx, 3.6); ctx.stroke();
        ctx.fillStyle = C.cream; ctx.fillRect(-6 - back, -th / 2 + 6, len - 8, th - 12);
        A.hazard(ctx, len * 0.45 - back, -th / 2 + 2, 26, th - 4, 2);
        ctx.beginPath(); ctx.rect(len - 14 - back, -th / 2 - 5, 16, th + 10); ctx.fillStyle = C.ink; ctx.fill(); A.ol(ctx, 3.2); ctx.stroke();
        ctx.restore();
        A.circle(ctx, px, py, 17, C.cream, 3.6); A.circle(ctx, px, py, 6, C.ink, 0);
        // fuse sign
        A.sign(ctx, px - 56, py + 50, 112, 22, 'REMAIN STILL', { size: 14, fill: C.yellow });
      },
    };
    return c;
  };

  /* ---------- Level 9: the ceiling fan ---------- */
  E.fan = function (cx, topY, bladeY, bladeLen) {
    const rect = { x: cx - bladeLen, y: bladeY - 12, w: bladeLen * 2, h: 30 };
    return {
      layer: 2, spin: 0, dz: rect,
      update(g) { this.spin += 0.5; const d = Math.hypot(g.p.x - cx, g.p.y - bladeY); S.hum('fan', Math.max(0, 1 - d / 520) * 0.9, 1); },
      post(g) { if (g.touching({ x: rect.x + 8, y: rect.y + 4, w: rect.w - 16, h: rect.h - 6 })) g.kill('fan', {}); },
      draw(ctx) {
        ctx.fillStyle = C.grey; ctx.fillRect(cx - 5, topY, 14, bladeY - topY);
        A.pRect(ctx, cx - 9, topY, 18, bladeY - topY, 21, 0.5); ctx.fillStyle = C.cream; ctx.fill(); A.ol(ctx, 3.2); ctx.stroke();
        for (let k = 0; k < 4; k++) {
          const ang = this.spin + k * (TAU / 4), dx = Math.cos(ang) * bladeLen, dz = Math.sin(ang);
          const bx = cx + dx, by = bladeY + dz * 7;
          ctx.save(); ctx.translate(cx, bladeY); ctx.rotate(Math.sin(ang) * 0.06);
          ctx.beginPath(); ctx.moveTo(0, -4); ctx.lineTo(dx, dz * 7 - 5); ctx.lineTo(dx, dz * 7 + 5); ctx.lineTo(0, 4); ctx.closePath();
          ctx.fillStyle = dz > 0 ? C.grey : C.yellow; ctx.fill(); A.ol(ctx, 3); ctx.stroke(); ctx.restore();
        }
        A.circle(ctx, cx, bladeY, 11, C.red, 3.2);
      },
    };
  };

  /* ---------- Level 10: checkpoint, chute, elevator ---------- */
  E.checkpoint = function (x, dest, label) {
    return {
      layer: 0, got: false,
      post(g) {
        if (!this.got && g.p.alive && g.p.x > x) {
          this.got = true;
          if (!g.checkpoint || g.checkpoint.x < dest.x) { g.checkpoint = dest; g.sfx('stamp'); g.say('checkpoint'); }
        }
      },
      draw(ctx, g) {
        const got = this.got || (g.checkpoint && g.checkpoint.x >= dest.x);
        A.sign(ctx, x - 52, 250, 104, 54, [label, got ? 'CHECKED' : 'PENDING'], { size: 16, fill: C.cream });
        ctx.strokeStyle = C.ink; ctx.lineWidth = 3; ctx.strokeRect(x - 12, 292, 0, 0);
        if (got) { ctx.strokeStyle = C.teal; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(x + 36, 232); ctx.lineTo(x + 44, 242); ctx.lineTo(x + 58, 222); ctx.stroke(); }
      },
    };
  };
  E.chute = function (r, dest) {
    return {
      layer: 2,
      post(g) {
        if (g.touching(r)) {
          const p = g.p;
          g.checkpoint = { x: dest.x, y: dest.y }; g.sfx('chute'); g.say('chute');
          p.x = dest.x - p.w / 2; p.y = 56; p.px = p.x; p.py = p.y; p.vx = 0; p.vy = 2; p.f = 1;
          g.camX = Math.max(0, Math.min(g.worldW - g.W, dest.x - g.W / 2 + 60));
          g.tagT = 70; g.sp = { x: dest.x, y: dest.y };
        }
      },
    };
  };
  E.elevator = function (x, y, w, h) {
    // x,y = top-left of car. After Crash steps in the doors close, the car lurches, the cable gives up.
    const trig = { x: x + 18, y: y + 20, w: w - 36, h: h - 20 };
    return {
      layer: 2, st: 'idle', t: 0, dropY: 0, vy: 0,
      post(g) {
        if (this.st === 'idle' && g.touching(trig)) {
          this.st = 'closing'; this.t = 0; g.state = 'cine'; g.p.alive = false; g.inputOn = false; g.sfx('ding'); g.say('elevator');
        }
      },
      update(g) {
        if (this.st === 'idle') return;
        this.t++;
        if (this.st === 'closing' && this.t > 56) { this.st = 'wait'; this.t = 0; g.sfx('ding'); }
        else if (this.st === 'wait' && this.t > 52) { this.st = 'drop'; this.t = 0; g.sfx('chute'); g.rumble(6); g.say('elevator_drop'); }
        else if (this.st === 'drop') {
          this.vy += 0.9; this.dropY += this.vy;
          if (g.t % 3 === 0) g.rumble(3);
          if (this.dropY > 620) { this.st = 'crash'; this.t = 0; g.sfx('crash'); g.rumble(22); g.word('KRAKA-BOOM!', x + w / 2, 300); g.puff('conf', x + w / 2, 480, 40, { sp: 9, up: 4, s: 4, g: 0.2, life: 80 }); g.puff('bolt', x + w / 2, 480, 10, { sp: 8, up: 5, s: 4 }); g.puff('spring', x + w / 2, 480, 4, { sp: 6, up: 5, s: 4 }); g.puff('smoke', x + w / 2, 480, 6, { sp: 2, up: 2, s: 7, life: 70 }); }
        } else if (this.st === 'crash' && this.t > 70) { this.st = 'done'; g.finishGame(); }
      },
      draw(ctx, g) {
        const dy = this.st === 'drop' ? this.dropY : (this.st === 'crash' || this.st === 'done' ? 700 : 0);
        const sh = this.st === 'wait' ? Math.sin(g.t * 2.2) * 1.5 : 0;
        // shaft
        ctx.fillStyle = C.ink; ctx.fillRect(x - 6, 0, w + 12, y); ctx.fillRect(x - 6, y + h, w + 12, 540 - y - h);
        ctx.fillStyle = C.grey; ctx.fillRect(x + w / 2 - 3, 0, 6, y + dy);
        ctx.save(); ctx.translate(sh, dy);
        ctx.fillStyle = C.grey; ctx.fillRect(x + 5, y + 5, w, h);
        A.pRect(ctx, x, y, w, h, 61, 0.8); ctx.fillStyle = C.cream; ctx.fill(); A.ol(ctx, 3.8); ctx.stroke();
        ctx.fillStyle = C.ink; ctx.fillRect(x + 8, y + 8, w - 16, 24);
        A.text(ctx, 'ZONE 2', x + w / 2, y + 20, { size: 18, font: FONT.display, color: C.yellow });
        // interior (teal means safe, and this is teal)
        ctx.fillStyle = C.teal; ctx.fillRect(x + 12, y + 40, w - 24, h - 48); A.ol(ctx, 3); ctx.strokeRect(x + 12, y + 40, w - 24, h - 48);
        if (this.st !== 'idle') A.crash(ctx, x + w / 2, y + h - 8, { f: 1, face: this.st === 'drop' ? 'shocked' : 'worried', run: 0, inAir: this.st === 'drop', air: 0, t: g.t, flail: this.st === 'drop' ? 0.8 : 0 });
        // doors slide shut
        const k = this.st === 'idle' ? 0 : this.st === 'closing' ? Math.min(1, this.t / 50) : 1;
        const dw = (w - 24) / 2 * k;
        if (k > 0) {
          [[x + 12, dw], [x + w - 12 - dw, dw]].forEach((d) => { ctx.fillStyle = C.grey; ctx.fillRect(d[0], y + 40, d[1], h - 48); A.ol(ctx, 3); ctx.strokeRect(d[0], y + 40, d[1], h - 48); });
        }
        ctx.restore();
      },
    };
  };
})();
