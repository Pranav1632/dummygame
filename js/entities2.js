/* entities2.js — Zone 2 traps. Same contract as entities.js: plain objects with update(g) before the player moves,
   post(g) after, draw(ctx,g), optional solid(s) / dz (danger zone). Everything runs off the frame counter g.t (which resets
   on every respawn), so a trap does exactly the same thing every attempt. Nothing in here is random. Particles are cosmetic. */
(function () {
  'use strict';
  const DP = window.DP, C = DP.C, A = DP.art, S = DP.audio, FONT = DP.FONT, E = DP.E;
  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const flashOK = () => DP.store.data.settings.flash;
  const wob = (t, k) => Math.sin(t * 0.9 + k) * 0.6; // tiny pencil wobble so nothing looks ruler-straight

  /* ---------- shared drawings ---------- */
  // A harpoon: barbed red head (so the danger isn't only a colour), striped shaft, feathers. The tip is at (tx,ty); ang points the tip.
  function spear(ctx, tx, ty, ang, len, o) {
    o = o || {};
    ctx.save(); ctx.translate(tx, ty); ctx.rotate(ang);
    ctx.fillStyle = C.grey; ctx.fillRect(-34 - len + 2, -2, len, 9); // flat paper shadow
    ctx.fillStyle = C.cream; ctx.fillRect(-34 - len, -4, len + 2, 8);
    A.hazard(ctx, -34 - len + 6, -4, len - 8, 8, 2);
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-26, -15); ctx.lineTo(-21, -5); ctx.lineTo(-35, -5); ctx.lineTo(-35, 5); ctx.lineTo(-21, 5); ctx.lineTo(-26, 15); ctx.closePath();
    ctx.fillStyle = o.fill || C.red; ctx.fill(); A.ol(ctx, 3); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-34 - len, 0); ctx.lineTo(-44 - len, -9); ctx.lineTo(-34 - len + 10, -3); ctx.moveTo(-34 - len, 0); ctx.lineTo(-44 - len, 9); ctx.lineTo(-34 - len + 10, 3);
    ctx.fillStyle = C.cream; ctx.fill(); A.ol(ctx, 2.4); ctx.stroke();
    ctx.restore();
  }
  // Googly-eyed cartoon bomb. urgency 0..1 widens the eyes and speeds the spark. The fuse is always a visible rope.
  function bomb(ctx, x, y, r, urgency, t, lit) {
    ctx.save(); ctx.translate(x, y);
    ctx.fillStyle = C.grey; ctx.beginPath(); ctx.arc(4, 5, r, 0, TAU); ctx.fill();
    A.circle(ctx, 0, 0, r, C.ink, 3.4);
    ctx.strokeStyle = C.grey; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, r - 5, Math.PI * 1.1, Math.PI * 1.45); ctx.stroke();
    const ew = 5 + urgency * 2.4, sh = Math.sin(t * (0.3 + urgency)) * urgency * 2;
    [-6.5, 6.5].forEach((ex) => { A.circle(ctx, ex, -1, ew, C.cream, 2.2); A.circle(ctx, ex + sh * 0.4, -1 + sh * 0.2, 2.2 + urgency * 0.8, C.ink, 0); });
    ctx.strokeStyle = C.cream; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.moveTo(-11, -9 - urgency * 3); ctx.lineTo(-3, -7); ctx.moveTo(11, -9 - urgency * 3); ctx.lineTo(3, -7); ctx.stroke();
    ctx.fillStyle = C.ink; ctx.fillRect(-4, -r - 5, 8, 7); ctx.strokeStyle = C.cream; ctx.lineWidth = 2; ctx.strokeRect(-4, -r - 5, 8, 7);
    ctx.strokeStyle = C.ink; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(0, -r - 4); ctx.quadraticCurveTo(10, -r - 12, 6, -r - 20); ctx.stroke();
    if (lit) { // spark: a flat star that spins faster as the end gets closer
      ctx.save(); ctx.translate(6, -r - 22); ctx.rotate(t * (0.2 + urgency * 0.9));
      const k = 1 + urgency * 0.7; ctx.beginPath();
      for (let i = 0; i < 8; i++) { const rad = i % 2 ? 3 * k : 8 * k; ctx.lineTo(Math.cos(i * 0.785) * rad, Math.sin(i * 0.785) * rad); }
      ctx.closePath(); ctx.fillStyle = urgency > 0.6 ? C.red : C.yellow; ctx.fill(); A.ol(ctx, 1.8); ctx.stroke(); ctx.restore();
    }
    ctx.restore();
  }
  // The countdown shared by every bomb: numbers 3-2-1, ticks that speed up, a growing ring in the last half second.
  function countdown(b, g, fuse, rKill) {
    const el = g.t - b.t0, left = fuse - el;
    const n = Math.max(1, Math.ceil(left / (fuse / 3)));
    if (n !== b.n) { b.n = n; g.sfx('tickb'); }
    if (left <= 30 && left > 0 && g.t % 6 === 0) g.sfx('tickb');
    if (el % 36 === 5 && left > 30) g.sfx('fuse');
    b.urg = clamp(1 - left / fuse, 0, 1);
    b.ring = left <= 30 ? clamp(1 - left / 30, 0.15, 1) * rKill : 0;
    return left;
  }
  function drawBombFx(ctx, g, b, rKill, x, y) {
    if (b.ring) { // dashed growing outline: this is exactly how far the blast reaches
      ctx.save(); ctx.setLineDash([9, 7]); ctx.lineDashOffset = -g.t * 0.6;
      ctx.beginPath(); ctx.arc(x, y, b.ring, 0, TAU); ctx.lineWidth = 6; ctx.strokeStyle = C.ink; ctx.stroke(); ctx.lineWidth = 3; ctx.strokeStyle = C.red; ctx.stroke(); ctx.restore();
    }
    const pw = 26, ph = 26;
    A.pRect(ctx, x - pw / 2, y - 62, pw, ph, 5, 0.8); ctx.fillStyle = C.cream; ctx.fill(); A.ol(ctx, 3); ctx.stroke();
    A.text(ctx, String(b.n || 3), x, y - 48, { size: 22, font: FONT.mono, color: b.urg > 0.66 ? C.red : C.ink });
  }
  function blast(g, x, y) {
    g.sfx('boom'); g.rumble(12);
    g.puff('ring', x, y, 1, { s: 8, life: 18 }); g.parts[g.parts.length - 1].vx = 9;
    g.puff('smoke', x, y, 9, { sp: 2.6, up: 1, s: 8, life: 70 });
    g.puff('star', x, y, 7, { sp: 6, s: 7, life: 34, g: 0.05 });
    g.puff('ash', x, y, 18, { sp: 6, up: 2, s: 5, life: 70, g: 0.08, c: C.ink });
    g.puff('conf', x, y, 18, { sp: 8, up: 3, s: 3.6, g: 0.12, life: 70 });
  }
  function scorch(ctx, x, y, r) {
    ctx.fillStyle = C.grey; ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.22, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = C.ink; ctx.beginPath(); ctx.ellipse(x, y, r * 0.55, r * 0.12, 0, 0, TAU); ctx.fill();
  }

  /* ======================= LEVEL 11: the polite tripwire =======================
     A thin dotted line across the right half of the hallway. Break it (by jumping) and a harpoon leaves the wall slot at head height.
     The tell is the dotted line itself, the slot's glint, and a sign that said please. */
  E.hallHarpoon = function (o) {
    const h = { layer: 2, spears: [], cool: 0 };
    h.update = function (g) {
      const p = g.p;
      if (this.cool > 0) this.cool--;
      // the slot glints on a slow beat, but only when you are near: a soft chime, never a surprise
      if (g.t % 90 === 0 && p.alive && p.x > o.wireX0 - 200) g.sfx('glint');
      if (p.alive && g.state === 'play' && this.cool <= 0) {
        const hr = g.hurt();
        if (hr.y < o.wireY && hr.x + hr.w > o.wireX0 && hr.x < o.wireX1) { // head above the wire: it is a jump
          this.spears.push({ tip: o.slotX, prev: o.slotX, stuck: false }); this.cool = 100; g.sfx('thwip');
        }
      }
      for (const s of this.spears) {
        if (s.stuck) continue;
        s.prev = s.tip; s.tip -= o.speed;
        if (s.tip <= o.stopX) { s.tip = o.stopX; s.stuck = true; g.sfx('thunk'); g.rumble(4); }
      }
    };
    h.post = function (g) {
      for (const s of this.spears) {
        if (s.stuck) continue;
        // swept test: the head covers everything between where it was and where it is
        const x0 = s.tip, x1 = s.prev + 34;
        if (g.touching({ x: x0, y: o.laneY - 15, w: x1 - x0, h: 30 })) { g.kill('harpoon', { dirx: -1 }); g.stamp('SEE? I TOLD YOU.'); return; }
      }
    };
    h.draw = function (ctx, g) {
      // the dotted tripwire: thin, pencil-grey, only where it is armed
      ctx.save(); ctx.strokeStyle = C.red; ctx.lineWidth = 2; ctx.setLineDash([3, 9]);
      ctx.beginPath(); ctx.moveTo(o.wireX0, o.wireY); ctx.lineTo(o.wireX1, o.wireY); ctx.stroke(); ctx.restore();
      ctx.fillStyle = C.ink; ctx.fillRect(o.wireX0 - 3, o.wireY - 6, 4, 12); ctx.fillRect(o.wireX1 - 1, o.wireY - 6, 4, 12);
      // wall slot with a blinking eye of light
      const sx = o.slotX, sy = o.laneY;
      A.pRect(ctx, sx - 6, sy - 24, 46, 48, 17, 0.8); ctx.fillStyle = C.cream; ctx.fill(); A.ol(ctx, 3.4); ctx.stroke();
      A.hazard(ctx, sx - 2, sy - 20, 10, 40, 2);
      ctx.fillStyle = C.ink; ctx.fillRect(sx + 10, sy - 9, 26, 18);
      const gl = g.t % 90 < 14;
      if (gl) { ctx.save(); ctx.translate(sx + 16, sy); ctx.rotate(g.t * 0.1); ctx.beginPath(); for (let i = 0; i < 8; i++) { const r = i % 2 ? 2.4 : 8; ctx.lineTo(Math.cos(i * 0.785) * r, Math.sin(i * 0.785) * r); } ctx.closePath(); ctx.fillStyle = C.yellow; ctx.fill(); ctx.restore(); }
      for (const s of this.spears) { // rope back to the slot, then the spear
        if (!s.stuck) { ctx.strokeStyle = C.ink; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(sx + 14, sy); ctx.lineTo(s.tip + 96, sy); ctx.stroke(); }
        spear(ctx, s.tip, sy, Math.PI, 90, {});
      }
    };
    return h;
  };

  /* ======================= LEVEL 12: the shredder and the alcoves ======================= */
  function shredPos(o, t) {
    if (t < o.delay) return o.x1;
    const R = o.x1 - o.x0, s = ((t - o.delay) * o.v) % (2 * R);
    return s < R ? o.x1 - s : o.x0 + (s - R);
  }
  E.shredder = function (o) {
    const w = 150, top = 104, bot = 430;
    const e = { layer: 2, cx: o.x1, dir: -1, revved: false };
    e.dz = { x: o.x1 - w / 2, y: top, w: w, h: bot - top };
    e.pos = (t) => shredPos(o, t);
    e.update = function (g) {
      const cx = shredPos(o, g.t), nx = shredPos(o, g.t + 1);
      this.dir = nx === cx ? this.dir : Math.sign(nx - cx);
      this.cx = cx; this.dz.x = cx - w / 2;
      if (g.t === o.delay - 24) g.sfx('shredrev'); // it clears its throat before it sets off
      const d = Math.abs(g.p.x - cx);
      S.hum('shred', g.t < o.delay - 10 ? 0.2 : Math.max(0.12, 1 - d / 620), 0.85 + Math.max(0, 1 - d / 400) * 0.5);
      if (d < 260 && g.t % 14 === 0) g.rumble(1.6 + (260 - d) / 120);
      if (g.t % 9 === 0 && g.t >= o.delay) g.puff('conf', cx - this.dir * 20 + (g.t % 5) * 6 - 12, bot - 6, 1, { sp: 1.6, up: 1.2, s: 3, g: 0.15, life: 40 });
    };
    e.post = function (g) {
      if (g.touching({ x: this.cx - w / 2 + 6, y: top, w: w - 12, h: bot - top })) g.kill('shred', {});
    };
    e.draw = function (ctx, g) {
      const cx = this.cx, dir = this.dir, x = cx - w / 2;
      // ceiling track and the arm it hangs from
      ctx.fillStyle = C.ink; ctx.fillRect(o.x0 - 120, 50, o.x1 - o.x0 + 240, 12);
      ctx.fillStyle = C.yellow; for (let i = o.x0 - 120; i < o.x1 + 120; i += 40) ctx.fillRect(i, 53, 20, 6);
      ctx.fillStyle = C.grey; ctx.fillRect(cx - 7, 62, 18, 46);
      A.pRect(ctx, cx - 10, 60, 20, 46, 8, 0.6); ctx.fillStyle = C.cream; ctx.fill(); A.ol(ctx, 3.2); ctx.stroke();
      // body
      ctx.fillStyle = C.grey; ctx.fillRect(x + 7, top + 8, w, bot - top);
      A.pRect(ctx, x, top, w, bot - top, 91, 1.2); ctx.fillStyle = C.cream; ctx.fill(); A.ol(ctx, 4); ctx.stroke();
      // saw-tooth edges on both sides (it eats from either end)
      ctx.fillStyle = C.red; A.ol(ctx, 2.5);
      for (let k = 0; k < 11; k++) {
        const ty = top + 22 + k * 28;
        ctx.beginPath(); ctx.moveTo(x, ty); ctx.lineTo(x - 15, ty + 14); ctx.lineTo(x, ty + 28); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(x + w, ty); ctx.lineTo(x + w + 15, ty + 14); ctx.lineTo(x + w, ty + 28); ctx.closePath(); ctx.fill(); ctx.stroke();
      }
      A.hazard(ctx, x + 10, top + 8, w - 20, 16, 2.5);
      // face: eyes follow the direction of travel
      [-30, 30].forEach((ex) => {
        A.circle(ctx, cx + ex, top + 62, 19, C.cream, 3.4);
        A.circle(ctx, cx + ex + dir * 8, top + 63, 8, C.ink, 0);
      });
      ctx.strokeStyle = C.ink; ctx.lineWidth = 4.5; ctx.beginPath(); ctx.moveTo(cx - 52, top + 36); ctx.lineTo(cx - 10, top + 46); ctx.moveTo(cx + 52, top + 36); ctx.lineTo(cx + 10, top + 46); ctx.stroke();
      A.sign(ctx, cx - 56, top + 100, 112, 38, ['SHREDDER 9000', 'HAPPY TO HELP'], { size: 14, fill: C.yellow });
      // the mouth: teeth top and bottom, strips of paper hanging out
      const my = top + 168, mh = 92;
      ctx.fillStyle = C.ink; ctx.fillRect(x + 14, my, w - 28, mh); ctx.strokeStyle = C.ink; ctx.lineWidth = 3.5; ctx.strokeRect(x + 14, my, w - 28, mh);
      ctx.fillStyle = C.cream; A.ol(ctx, 2);
      for (let i = 0; i < 6; i++) {
        const tx = x + 18 + i * 19;
        ctx.beginPath(); ctx.moveTo(tx, my); ctx.lineTo(tx + 19, my); ctx.lineTo(tx + 9.5, my + 24); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(tx, my + mh); ctx.lineTo(tx + 19, my + mh); ctx.lineTo(tx + 9.5, my + mh - 24); ctx.closePath(); ctx.fill(); ctx.stroke();
      }
      for (let i = 0; i < 7; i++) { // paper strips, shaking
        const sx = x + 22 + i * 17, sl = 24 + (i * 13) % 20, sw = Math.sin(g.t * 0.3 + i) * 3;
        ctx.fillStyle = i % 3 === 0 ? C.yellow : i % 3 === 1 ? C.cream : C.teal;
        ctx.fillRect(sx + sw, my + mh, 8, sl); ctx.strokeStyle = C.ink; ctx.lineWidth = 1.6; ctx.strokeRect(sx + sw, my + mh, 8, sl);
      }
      A.hazard(ctx, x + 6, bot - 18, w - 12, 14, 2.5);
    };
    return e;
  };

  // A recess in the floor, 70 deep: Crash fits underneath the shredder's belly. Lamp on = a fine hiding place. The decoy has its lamp off
  // and a floor that bites, with three rivets (the tell you only see in hindsight).
  E.niche = function (x, w, o) {
    o = o || {};
    const floorY = 500, s = { x: x, y: floorY, w: w, h: 40 };
    const e = { layer: 1, solid: s, pop: -1 };
    e.post = function (g) {
      const p = g.p;
      if (o.trap && this.pop < 0 && p.alive && p.grounded && p.ground === s) { this.pop = 0; g.sfx('spark'); }
      if (this.pop >= 0) { this.pop++; if (this.pop === 3 && g.touching({ x: x + 2, y: floorY - 26, w: w - 4, h: 26 })) g.kill('spikes', {}); }
    };
    e.draw = function (ctx, g) {
      ctx.fillStyle = C.ink; ctx.fillRect(x, 430, w, 110);
      ctx.fillStyle = C.grey; for (let i = 0; i < 4; i++) ctx.fillRect(x + 6 + i * (w / 4), 440 + (i % 2) * 28, 3, 22);
      A.hazard(ctx, x - 8, 430, 8, 70, 2); A.hazard(ctx, x + w, 430, 8, 70, 2);
      A.pRect(ctx, x, floorY, w, 40, x | 0, 0.8); ctx.fillStyle = C.cream; ctx.fill(); A.ol(ctx, 3.4); ctx.stroke();
      ctx.fillStyle = C.ink; const rv = o.trap ? 3 : 2;
      for (let k = 0; k < rv; k++) { ctx.beginPath(); ctx.arc(x + (w / (rv + 1)) * (k + 1), floorY + 22, 2, 0, TAU); ctx.fill(); }
      if (this.pop >= 0) A.spikes(ctx, x + 2, floorY - 24 * Math.min(1, this.pop / 3), w - 4, 'up', 24);
      // lamp post on the left lip
      const lx = x - 22;
      ctx.fillStyle = C.ink; ctx.fillRect(lx - 3, 372, 6, 58);
      ctx.fillStyle = C.ink; ctx.fillRect(lx - 12, 426, 24, 6);
      const on = !o.dark;
      A.circle(ctx, lx, 364, 11, on ? C.yellow : C.grey, 3);
      if (on) {
        ctx.strokeStyle = C.ink; ctx.lineWidth = 2.4;
        [[-19, -12], [-22, 0], [19, -12], [22, 0], [0, -26]].forEach((v) => { ctx.beginPath(); ctx.moveTo(lx + v[0] * 0.62, 364 + v[1] * 0.62); ctx.lineTo(lx + v[0], 364 + v[1]); ctx.stroke(); });
        A.sign(ctx, lx - 22, 322, 44, 20, 'SAFE*', { size: 14, fill: C.teal, color: C.cream });
      } else if (g.t % 150 < 6) { // one lonely, dying flicker of the filament
        A.circle(ctx, lx, 364, 5, C.yellow, 0);
      }
    };
    return e;
  };

  /* ======================= LEVEL 13: delivery drone, bomb, and a very long gap ======================= */
  // Step on the pad -> a drone flies in -> it drops a bomb on the pad -> three seconds later it goes off.
  // Kill radius is inside; the ring just outside throws you at a fixed target. Run toward the gap, not away from it.
  E.delivery = function (o) {
    const T = 44.6; // frames in the air for a launch (vy -10, gravity 0.45)
    const d = { layer: 2, st: 'idle', t0: 0, drone: { x: o.startX, y: o.droneY }, b: null, pad: 0, burnt: null, blink: 0 };
    d.update = function (g) {
      const p = g.p;
      this.pad += ((this.st === 'idle' ? 0 : 1) - this.pad) * 0.3;
      if (this.st === 'idle') {
        this.drone.y = o.droneY + Math.sin(g.t * 0.08) * 4;
        const cx = p.x + p.w / 2;
        if (p.alive && g.state === 'play' && p.grounded && cx > o.padX && cx < o.padX + o.padW) { this.st = 'fly'; this.t0 = g.t; g.sfx('click'); g.say('pad_down'); S.hum('drone', 0.9, 1); }
        return;
      }
      if (this.st === 'fly') {
        this.drone.x = o.startX + o.speed * (g.t - this.t0); this.drone.y = o.droneY;
        const toDrop = (o.bombX - this.drone.x) / o.speed;
        if (!this.b && toDrop < 30 && toDrop > 0) { // bay lamp blinks, soft double beep: half a second of warning that it is about to let go
          if (Math.floor(toDrop / 5) !== this.blink) { this.blink = Math.floor(toDrop / 5); if (this.blink % 2) g.sfx('bayopen'); }
        }
        if (!this.b && this.drone.x >= o.bombX) { this.b = { x: o.bombX, y: this.drone.y + 30, vy: 0, landed: false, t0: g.t, n: 3, urg: 0, ring: 0 }; g.sfx('bombdrop'); g.say('bomb_drop'); }
        if (this.drone.x > 1040) { this.st = 'gone'; S.hum('drone', 0, 1); }
        S.hum('drone', clamp(1 - Math.abs(g.p.x - this.drone.x) / 600, 0.1, 0.8), 1);
      }
      const b = this.b;
      if (b) {
        if (!b.landed) { b.vy += 0.5; b.y += b.vy; if (b.y >= o.floorY - 15) { b.y = o.floorY - 15; b.landed = true; g.sfx('bomblands'); g.puff('smoke', b.x, o.floorY - 2, 3, { sp: 1.4, s: 4, life: 24 }); } }
        const left = countdown(b, g, o.fuse, o.rKill);
        if (left <= 0) {
          blast(g, b.x, b.y); this.burnt = { x: b.x }; this.b = null;
          if (p.alive && g.state === 'play') {
            const pcx = p.x + p.w / 2, pcy = p.y + p.h / 2, dx = pcx - b.x, dist = Math.hypot(dx, pcy - b.y);
            if (dist < o.rKill) g.kill('bomb', { dirx: Math.sign(dx) || 1 });
            else if (dist < o.rLaunch) {
              if (dx > 0) { g.launch((o.targetX - pcx) / T, -10, 'bomb'); g.sfx('whoosh'); } // thrown at the far platform
              else { g.launch(-9, -9, 'bomb'); g.sfx('whoosh'); }                            // ...or the wrong way, into the wall
              g.say('thrown');
            }
          }
        }
      }
    };
    d.draw = function (ctx, g) {
      // the pad: yellow plate, hazard rim, a chunky arrow, flush with the floor
      const px = o.padX, pw = o.padW, down = this.pad * 4;
      ctx.fillStyle = C.grey; ctx.fillRect(px, o.floorY - 2, pw + 5, 8);
      A.pRect(ctx, px - 2, o.floorY - 8 + down, pw + 4, 10, 7, 0.8); ctx.fillStyle = C.yellow; ctx.fill(); A.ol(ctx, 3); ctx.stroke();
      A.hazard(ctx, px, o.floorY - 6 + down, pw, 4, 1.5);
      if (this.burnt) scorch(ctx, this.burnt.x, o.floorY - 1, 52);
      // the drone: little rotors, a smile on the belly, a hook, and the bomb hanging off it until it lets go
      if (this.st !== 'gone') {
        const dx = this.drone.x, dy = this.drone.y, sp = (g.t * 1.3) % 2;
        ctx.save(); ctx.translate(dx, dy);
        ctx.fillStyle = C.grey; ctx.fillRect(-26, 3, 56, 24);
        A.pRect(ctx, -28, -2, 56, 24, 71, 0.8); ctx.fillStyle = C.cream; ctx.fill(); A.ol(ctx, 3.4); ctx.stroke();
        A.hazard(ctx, -24, 12, 48, 6, 1.6);
        [-20, 20].forEach((rx) => {
          ctx.fillStyle = C.ink; ctx.fillRect(rx - 2, -14, 4, 14);
          const half = sp < 1 ? 20 : 12; ctx.fillRect(rx - half, -18, half * 2, 4);
        });
        A.circle(ctx, 0, 4, 5, C.cream, 2.4); ctx.fillStyle = C.ink; ctx.fillRect(-3, 3, 2, 2); ctx.fillRect(1, 3, 2, 2);
        const bayOn = this.st === 'fly' && !this.b && (this.blink % 2 === 1);
        A.circle(ctx, 0, 16, 4.5, bayOn ? C.yellow : C.cream, 2);
        if (!this.b) { ctx.strokeStyle = C.ink; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(0, 22); ctx.lineTo(0, 30); ctx.stroke(); bomb(ctx, 0, 46, 15, 0.05, g.t, false); }
        ctx.restore();
        ctx.save(); ctx.translate(dx, dy - 4); // a parcel ribbon so it reads as a delivery, not an attack
        ctx.restore();
      }
      if (this.b) {
        bomb(ctx, this.b.x, this.b.y, 15, this.b.urg, g.t, true);
        if (this.b.landed) drawBombFx(ctx, g, this.b, o.rKill, this.b.x, this.b.y);
      }
    };
    return d;
  };

  // A bomb that sleeps with an unlit fuse until the level lights it (o.armWhen). Kills inside its radius, nothing else.
  E.plantedBomb = function (x, floorY, o) {
    const b = { layer: 2, st: 'sleep', t0: 0, n: 3, urg: 0, ring: 0, y: floorY - 15 };
    b.dz = null;
    b.update = function (g) {
      if (this.st === 'sleep' && o.armWhen(g)) { this.st = 'lit'; this.t0 = g.t; g.sfx('fuse'); if (o.onLit) o.onLit(g); }
      if (this.st !== 'lit') return;
      const left = countdown(this, g, o.fuse, o.rKill);
      if (left <= 0) {
        this.st = 'boom'; blast(g, x, this.y);
        const p = g.p;
        if (p.alive && g.state === 'play' && Math.hypot(p.x + p.w / 2 - x, p.y + p.h / 2 - this.y) < o.rKill) g.kill('bomb', { dirx: Math.sign(p.x + p.w / 2 - x) || 1 });
      }
    };
    b.draw = function (ctx, g) {
      if (this.st === 'boom') { scorch(ctx, x, floorY - 1, 50); return; }
      bomb(ctx, x, this.y, 15, this.urg, g.t, this.st === 'lit');
      if (this.st === 'lit') drawBombFx(ctx, g, this, o.rKill, x, this.y);
    };
    return b;
  };

  /* ======================= LEVEL 14: the fishing trip ======================= */
  // Ceiling harpoon aimed at where you ARE. A ring closes on that spot for a second; then the spear lands there. Keep moving.
  // A hit hooks you and drags you home, through the drain, with the gears waiting at the bottom.
  E.fisher = function (o) {
    const f = { layer: 2, lock: null, spear: null, stuck: null, reel: null };
    const gAt = o.groundAt;
    f.update = function (g) {
      const p = g.p, t = g.t;
      if (this.reel) { // dragged: speed builds, he swoops toward floor height, then drops into the drain
        const r = this.reel; r.v = Math.min(17, r.v + 0.8);
        p.px = p.x; p.py = p.y;
        if (p.x > o.drainW) { p.x -= r.v; p.y += (o.floorTop - p.y) * 0.18; if (p.x < o.drainW) p.x = o.drainW - 1; }
        else { p.x -= 3; p.y += 9; }
        if (t % 3 === 0) g.sfx('reelc');
        S.hum('reel', 0.8, 0.8 + r.v / 17);
        r.rope = p.x + p.w / 2;
        return;
      }
      const ph = (t - o.first) % o.period;
      if (t >= o.first && ph === 0 && p.alive && g.state === 'play') { // lock on to wherever Crash is standing right now
        this.lock = { x: clamp(p.x + p.w / 2, 20, 940), t: t }; g.sfx('glint');
      }
      if (this.lock) {
        const k = t - this.lock.t;
        if (k > 0 && k < o.fireAfter && k % Math.max(6, Math.round(24 - k * 0.3)) === 0) g.sfx('tickb');
        if (k === o.fireAfter - 12) g.sfx('thwip');
        if (k === o.fireAfter) { this.spear = { x: this.lock.x, y: 62, prev: 62, gy: gAt(this.lock.x), done: false, t: t }; }
        if (k > o.fireAfter + 70) this.lock = null;
      }
      const s = this.spear;
      if (s) {
        if (!s.done) { s.prev = s.y; s.y = Math.min(s.gy, s.y + 54); if (s.y >= s.gy) { s.done = true; g.sfx('thunk'); g.rumble(6); g.puff('smoke', s.x, s.gy, 4, { sp: 2, s: 5, life: 30 }); g.puff('ash', s.x, s.gy, 6, { sp: 4, up: 2, s: 4, life: 30, c: C.ink }); } }
        else if (t - s.t > 44) { s.y -= 16; if (s.y < 40) this.spear = null; } // reels itself back up
      }
    };
    f.post = function (g) {
      const s = this.spear;
      if (s && !s.done && !this.reel) { // only the falling spear is dangerous; once it is planted it is just a pole
        if (g.touching({ x: s.x - 11, y: s.prev - 4, w: 22, h: s.y - s.prev + 40 })) this.hook(g, s);
      }
    };
    f.hook = function (g, s) {
      const p = g.p; g.sfx('hook'); g.say('hooked');
      p.mode = 'cannon'; p.vx = p.vy = 0; p.reeling = true; // mode 'cannon' = "an entity is driving Crash"; the engine leaves him alone
      this.reel = { v: 5, rope: p.x };
    };
    f.draw = function (ctx, g) {
      const l = this.lock, p = g.p;
      if (l && !this.reel) { // the ring: closes from wide to tight over the second before the spear lands
        const k = g.t - l.t, close = clamp(k / o.fireAfter, 0, 1), gy = gAt(l.x);
        if (k < o.fireAfter + 8) {
          const r = 46 - 30 * close;
          ctx.save(); ctx.translate(l.x, gy - 2); ctx.scale(1, 0.26);
          ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.lineWidth = 9; ctx.strokeStyle = C.ink; ctx.stroke(); ctx.lineWidth = 4; ctx.strokeStyle = C.red; ctx.stroke();
          ctx.beginPath(); ctx.moveTo(-r - 9, 0); ctx.lineTo(r + 9, 0); ctx.moveTo(0, -r - 9); ctx.lineTo(0, r + 9); ctx.lineWidth = 3; ctx.strokeStyle = C.ink; ctx.stroke(); ctx.restore();
          ctx.save(); ctx.globalAlpha = 0.5 * close; ctx.strokeStyle = C.red; ctx.lineWidth = 2; ctx.setLineDash([4, 8]); ctx.beginPath(); ctx.moveTo(l.x, 62); ctx.lineTo(l.x, gy); ctx.stroke(); ctx.restore();
        }
      }
      // the launcher up on the ceiling rail, drawn once as a fat lamp-like nozzle that follows the lock
      const nx = l && !this.reel ? l.x : 480;
      ctx.fillStyle = C.ink; ctx.fillRect(0, 50, 960, 8);
      ctx.fillStyle = C.yellow; for (let i = 0; i < 960; i += 40) ctx.fillRect(i + 6, 52, 20, 4);
      A.pRect(ctx, nx - 20, 52, 40, 22, 55, 0.6); ctx.fillStyle = C.cream; ctx.fill(); A.ol(ctx, 3.4); ctx.stroke();
      ctx.fillStyle = C.ink; ctx.fillRect(nx - 8, 68, 16, 8);
      const s = this.spear;
      if (s) { ctx.strokeStyle = C.ink; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(s.x, 70); ctx.lineTo(s.x, s.y - 90); ctx.stroke(); spear(ctx, s.x, s.y, Math.PI / 2, 260, {}); }
      if (this.reel) { // Crash on the end of the line, drawn here because the engine does not draw a driven Crash
        const rx = p.x + p.w / 2, ry = p.y + p.h * 0.4;
        ctx.strokeStyle = C.ink; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(rx, ry); ctx.lineTo(this.spear ? this.spear.x : rx + 60, this.spear ? this.spear.y - 30 : 70); ctx.stroke();
        A.crash(ctx, rx, p.y + p.h, { f: 1, ph: 0, run: 1, inAir: true, air: 0.6, hx: 0, hy: 0, a1: -0.5, a2: 0, lean: -0.35, sx: 1, sy: 1, face: 'shocked', look: -1, blink: false, shadow: false, t: g.t, fwd: false, flail: 0.7 });
        // little dust trail behind
        if (g.t % 2 === 0) g.puff('smoke', rx + 14, p.y + p.h - 4, 1, { sp: 1, up: 0.2, s: 4, life: 20 });
      }
    };
    return f;
  };

  // A pit at the left edge with gears in the bottom. The reel ends here.
  E.drain = function (x, w, topY) {
    const rect = { x: x + 4, y: topY + 36, w: w - 4, h: 540 - topY - 36 };
    return {
      layer: 2, rot: 0, dz: { x: x, y: topY, w: w, h: 540 - topY },
      update(g) { this.rot += 0.08; const d = Math.hypot(g.p.x - x, g.p.y - topY); S.hum('grind', Math.max(0, 1 - d / 420) * 0.9, 1); },
      post(g) { if (g.touching(rect)) g.kill('gears', {}); },
      draw(ctx) {
        ctx.fillStyle = C.ink; ctx.fillRect(x, topY, w, 540 - topY);
        ctx.save(); ctx.beginPath(); ctx.rect(x, topY, w, 540 - topY); ctx.clip();
        [[x + 18, 504, 40, 1], [x + 62, 520, 36, -1]].forEach((q, i) => {
          ctx.beginPath();
          for (let k = 0; k < 20; k++) { const a = this.rot * q[3] + (k / 20) * TAU, rad = k % 2 ? q[2] - 9 : q[2]; ctx.lineTo(q[0] + Math.cos(a) * rad, q[1] + Math.sin(a) * rad); }
          ctx.closePath(); ctx.fillStyle = i ? C.yellow : C.grey; ctx.fill(); A.ol(ctx, 3.2); ctx.stroke(); A.circle(ctx, q[0], q[1], 8, C.cream, 3);
        });
        ctx.restore();
        A.hazard(ctx, x + w, topY, 12, 540 - topY, 3);
        A.tape(ctx, x, topY - 22, x + w + 12, topY - 14, 8);
        A.sign(ctx, x + 2, topY - 56, w - 4, 26, 'NOT A SLIDE', { size: 11, fill: C.yellow });
      },
    };
  };

  // Wall launcher that fires a stepping-stone harpoon on a fixed beat. In flight it is a hazard; stuck in the block face it is a
  // platform for o.stick frames, wiggling for the last half second before it pulls itself out.
  E.platHarpoon = function (o) {
    const plat = { x: o.faceX - o.len, y: o.y - 4, w: o.len, h: 9, oneway: true, on: false };
    const e = { layer: 2, solids: [plat], st: 'idle', tip: o.wallX, prev: o.wallX, k: 0 };
    e.update = function (g) {
      const t = g.t;
      if (this.st === 'idle') {
        const ph = t - o.first;
        if (ph >= 0 && ph % o.period === 0) { this.st = 'tell'; this.k = 0; g.sfx('glint'); }
        return;
      }
      this.k++;
      if (this.st === 'tell') {
        if (this.k === o.tell - 8) g.sfx('thwip');
        if (this.k >= o.tell) { this.st = 'fly'; this.k = 0; this.tip = o.wallX; this.prev = o.wallX; }
      } else if (this.st === 'fly') {
        this.prev = this.tip; this.tip += o.speed;
        if (this.tip >= o.faceX) { this.tip = o.faceX; this.st = 'stuck'; this.k = 0; plat.on = true; g.sfx('thunk'); g.rumble(5); g.say('plat'); g.puff('smoke', o.faceX, o.y, 4, { sp: 2, s: 5, life: 24 }); }
      } else if (this.st === 'stuck') {
        if (this.k === o.stick - 34) g.sfx('creak');
        if (this.k > o.stick - 34 && this.k % 7 === 0) g.sfx('rattle');
        if (this.k >= o.stick) { this.st = 'pull'; this.k = 0; plat.on = false; g.sfx('reelc'); }
      } else if (this.st === 'pull') {
        this.tip -= 22; if (this.k % 2 === 0) g.sfx('reelc');
        if (this.tip <= o.wallX) { this.st = 'idle'; this.tip = o.wallX; }
      }
    };
    e.post = function (g) {
      if (this.st !== 'fly') return;
      const x1 = this.tip;
      if (g.touching({ x: this.prev - 34, y: o.y - 15, w: x1 - this.prev + 36, h: 30 })) g.kill('harpoon', { dirx: 1 });
    };
    e.draw = function (ctx, g) {
      const wx = o.wallX;
      A.pRect(ctx, wx - 40, o.y - 24, 66, 48, 33, 0.8); ctx.fillStyle = C.cream; ctx.fill(); A.ol(ctx, 3.4); ctx.stroke();
      A.hazard(ctx, wx - 36, o.y - 20, 12, 40, 2); ctx.fillStyle = C.ink; ctx.fillRect(wx + 4, o.y - 9, 24, 18);
      if (this.st === 'tell') { // the glint at the muzzle: half a second of warning, quicker blinking at the end
        const on = this.k % (this.k > o.tell - 14 ? 4 : 8) < 3;
        if (on) { ctx.save(); ctx.translate(wx + 16, o.y); ctx.rotate(g.t * 0.1); ctx.beginPath(); for (let i = 0; i < 8; i++) { const r = i % 2 ? 3 : 10; ctx.lineTo(Math.cos(i * 0.785) * r, Math.sin(i * 0.785) * r); } ctx.closePath(); ctx.fillStyle = C.yellow; ctx.fill(); A.ol(ctx, 2); ctx.stroke(); ctx.restore(); }
      }
      if (this.st === 'fly' || this.st === 'stuck' || this.st === 'pull') {
        const shake = this.st === 'stuck' && this.k > o.stick - 34 ? Math.sin(g.t * 1.7) * 2.2 : 0;
        ctx.strokeStyle = C.ink; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(wx + 20, o.y); ctx.lineTo(this.tip - o.len, o.y + shake); ctx.stroke();
        spear(ctx, this.tip, o.y + shake, 0, o.len - 34, {});
      }
    };
    return e;
  };

  // A door with no EXIT sign: the silent level has no words anywhere.
  E.doorPlain = function (x, y, w, h) {
    return {
      layer: 1,
      post(g) { if (g.touching({ x: x + 8, y: y + 10, w: w - 16, h: h - 10 })) g.complete({}); },
      draw(ctx) {
        ctx.fillStyle = C.grey; ctx.fillRect(x + 5, y + 5, w, h);
        A.pRect(ctx, x, y, w, h, (x * 3 + y) | 0, 1.1); ctx.fillStyle = C.teal; ctx.fill(); A.ol(ctx, 3.5); ctx.stroke();
        ctx.strokeStyle = C.ink; ctx.lineWidth = 2.5; ctx.strokeRect(x + 9, y + 12, w - 18, h * 0.38); ctx.strokeRect(x + 9, y + h * 0.5, w - 18, h * 0.4);
        A.circle(ctx, x + w - 15, y + h * 0.52, 3.6, C.cream, 2.4);
      },
    };
  };

  /* ======================= LEVEL 15: the quiet room ======================= */
  // Ceiling panels that come down on a repeating wave, one lamp each. The lamp flickers for ~0.6 s before its panel drops, and a
  // shadow settles on the floor. No words anywhere. The wave runs right to left and then the room is quiet for a while.
  E.slammers = function (o) {
    const e = { layer: 2 };
    const bottomAt = (t, i) => {
      const T = o.first + (o.n - 1 - i) * o.step; // right-most panel goes first
      if (t < T) return { b: 50, ph: -1 };
      const ph = (t - T) % o.period;
      if (ph < 6) return { b: 50 + 380 * (ph / 6), ph: ph };
      if (ph < 6 + o.hold) return { b: 430, ph: ph };
      const k = ph - 6 - o.hold;
      if (k < 16) return { b: 430 - 380 * (k / 16), ph: ph };
      return { b: 50, ph: ph };
    };
    const untilSlam = (t, i) => {
      const T = o.first + (o.n - 1 - i) * o.step;
      let u = T - t; if (u < 0) u = ((u % o.period) + o.period) % o.period;
      return u;
    };
    e.state = [];
    e.update = function (g) {
      for (let i = 0; i < o.n; i++) {
        const st = bottomAt(g.t, i), u = untilSlam(g.t, i);
        const prevB = this.state[i] ? this.state[i].b : 50;
        this.state[i] = { b: st.b, u: u };
        const warn = u > 0 && u <= o.warn;
        if (warn && u % 10 === 0) g.sfx('lamp'); // a soft tick on every flicker
        if (prevB < 100 && st.b >= 100 && st.ph >= 0) { g.sfx('slam'); g.rumble(5); g.puff('smoke', o.x0 + i * o.pitch + o.pw / 2, 428, 3, { sp: 2, s: 5, life: 26 }); }
      }
    };
    e.post = function (g) {
      for (let i = 0; i < o.n; i++) {
        const s = this.state[i]; if (!s) continue;
        if (s.b > 372 && g.touching({ x: o.x0 + i * o.pitch + 4, y: 50, w: o.pw - 8, h: s.b - 50 })) { g.kill('pancake', {}); return; }
      }
    };
    e.draw = function (ctx, g) {
      for (let i = 0; i < o.n; i++) {
        const s = this.state[i] || { b: 50, u: 999 }, x = o.x0 + i * o.pitch, cx = x + o.pw / 2;
        // floor shadow: settles in during the warning, like a footprint of the panel
        if (s.u <= o.warn && s.u > 0) {
          ctx.save(); ctx.globalAlpha = 0.5 * clamp(1 - s.u / o.warn, 0, 1); ctx.fillStyle = C.ink; ctx.fillRect(x + 4, 421, o.pw - 8, 8); ctx.restore();
        }
        // the panel: flush with the ceiling when up (just a seam), a slab with a stripe when down
        if (s.b > 52) {
          A.pRect(ctx, x, 50, o.pw, s.b - 50, 90 + i, 0.8); ctx.fillStyle = C.cream; ctx.fill(); A.ol(ctx, 3.6); ctx.stroke();
          A.hazard(ctx, x + 4, s.b - 14, o.pw - 8, 10, 2);
        } else { ctx.strokeStyle = C.grey; ctx.lineWidth = 2; ctx.strokeRect(x, 46, o.pw, 8); }
        // the lamp: steady when calm; flickers (3 Hz at most) in the last 0.6 s. Reduced-flash: it simply goes dark.
        const warn = s.u <= o.warn && s.u > 0, ok = flashOK();
        const lit = warn ? (ok ? Math.floor(s.u / 10) % 2 === 0 : false) : true;
        ctx.fillStyle = C.ink; ctx.fillRect(cx - 2, 50, 4, 14);
        A.circle(ctx, cx, 72, 9, lit ? C.yellow : C.grey, 3);
      }
      // wordless hint: faint pencil outline of the gap that is a safe place to wait
      if (g.hintOn && g.t % 300 < 150 && o.hintGap) {
        const hg = o.hintGap; ctx.save(); ctx.globalAlpha = 0.65; ctx.setLineDash([6, 6]); ctx.strokeStyle = C.ink; ctx.lineWidth = 3;
        ctx.strokeRect(hg.x, 330, hg.w, 100); ctx.beginPath(); ctx.moveTo(hg.x + hg.w / 2, 300); ctx.lineTo(hg.x + hg.w / 2, 326); ctx.moveTo(hg.x + hg.w / 2 - 8, 318); ctx.lineTo(hg.x + hg.w / 2, 328); ctx.lineTo(hg.x + hg.w / 2 + 8, 318); ctx.stroke(); ctx.restore();
      }
    };
    return e;
  };
})();
