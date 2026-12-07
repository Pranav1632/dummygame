/* art.js — palette, paper texture, and everything that gets drawn on the canvas.
   Crash is built from separate parts (head, torso, arm/leg segments, hands, feet) so the same
   drawing code serves the living dummy AND every flying, persistent corpse piece. */
(function () {
  'use strict';
  const DP = (window.DP = window.DP || {});
  const C = (DP.C = { cream: '#F3EBD7', ink: '#1A1A1A', yellow: '#FFC400', red: '#E63322', teal: '#1FA38A', grey: '#CFC7B2' });
  const FONT = (DP.FONT = {
    display: "'Anton','Impact','Haettenschweiler','Arial Narrow Bold',sans-serif",
    body: "'Nunito','Trebuchet MS','Segoe UI',system-ui,sans-serif",
    mono: "'Special Elite','Courier New',ui-monospace,monospace",
  });
  const A = (DP.art = {});
  const TAU = Math.PI * 2;

  function mk(w, h) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    return c;
  }
  A.mk = mk;

  // Seeded RNG (mulberry32) so "random" visuals are the same every run.
  A.rng = function (seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };
  const hash = (n) => A.rng(n * 9973 + 17)();
  A.hash = hash;

  /* ---------- paper, halftone, hazard stripes ---------- */
  A.paperTile = function () {
    if (A._tile) return A._tile;
    const s = 64, c = mk(s, s), x = c.getContext('2d');
    x.fillStyle = C.cream; x.fillRect(0, 0, s, s);
    x.fillStyle = C.grey;
    for (let j = 0; j < s / 8; j++) for (let i = 0; i < s / 8; i++) {
      const ox = (j % 2) * 4;
      x.beginPath(); x.arc(i * 8 + ox + 2, j * 8 + 2, 0.9, 0, TAU); x.fill();
    }
    const r = A.rng(7);
    for (let i = 0; i < 40; i++) x.fillRect((r() * s) | 0, (r() * s) | 0, 1, 1);
    A._tile = c;
    return c;
  };
  A.paperURL = function () {
    try { return A.paperTile().toDataURL('image/png'); } catch (e) { return ''; }
  };

  A.stripeCanvas = function () {
    if (A._stripe) return A._stripe;
    const s = 28, c = mk(s, s), x = c.getContext('2d');
    x.fillStyle = C.yellow; x.fillRect(0, 0, s, s);
    x.fillStyle = C.ink;
    x.beginPath();
    x.moveTo(0, s * 0.5); x.lineTo(s * 0.5, 0); x.lineTo(s, 0); x.lineTo(0, s);
    x.closePath(); x.fill();
    x.beginPath();
    x.moveTo(s * 0.5, s); x.lineTo(s, s * 0.5); x.lineTo(s, s); x.closePath(); x.fill();
    A._stripe = c;
    return c;
  };
  function stripePat(ctx) {
    if (!ctx._stripePat) ctx._stripePat = ctx.createPattern(A.stripeCanvas(), 'repeat');
    return ctx._stripePat;
  }
  A.hazard = function (ctx, x, y, w, h, lw) {
    ctx.fillStyle = stripePat(ctx);
    ctx.fillRect(x, y, w, h);
    ctx.lineWidth = lw || 3; ctx.strokeStyle = C.ink;
    ctx.strokeRect(x, y, w, h);
  };

  /* ---------- small shape helpers ---------- */
  function ol(ctx, w) { ctx.lineWidth = w || 3; ctx.strokeStyle = C.ink; ctx.lineJoin = 'round'; ctx.lineCap = 'round'; }
  A.ol = ol;
  function rr(ctx, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }
  A.rr = rr;
  A.circle = function (ctx, x, y, r, fill, lw) {
    ctx.beginPath(); ctx.arc(x, y, r, 0, TAU);
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (lw !== 0) { ol(ctx, lw || 3); ctx.stroke(); }
  };
  // Slightly imperfect paper-cutout rectangle: corners nudged by a seeded offset.
  A.pRect = function (ctx, x, y, w, h, seed, j) {
    j = j == null ? 1.4 : j;
    const o = (n) => (hash(seed * 4 + n) - 0.5) * 2 * j;
    ctx.beginPath();
    ctx.moveTo(x + o(0), y + o(1));
    ctx.lineTo(x + w + o(2), y + o(3));
    ctx.lineTo(x + w + o(4), y + h + o(5));
    ctx.lineTo(x + o(6), y + h + o(7));
    ctx.closePath();
  };
  A.text = function (ctx, str, x, y, o) {
    o = o || {};
    ctx.save();
    ctx.font = (o.weight || '') + ' ' + (o.size || 20) + 'px ' + (o.font || FONT.body);
    ctx.textAlign = o.align || 'center';
    ctx.textBaseline = o.base || 'middle';
    if (o.rot) { ctx.translate(x, y); ctx.rotate(o.rot); x = 0; y = 0; }
    if (o.stroke) { ctx.lineWidth = o.sw || 5; ctx.strokeStyle = o.stroke; ctx.lineJoin = 'round'; ctx.strokeText(str, x, y); }
    ctx.fillStyle = o.color || C.ink;
    ctx.fillText(str, x, y);
    ctx.restore();
  };

  /* ---------- level furniture ---------- */
  // Solid slab: grey paper cutout, flat shadow, hazard strip along the top edge.
  A.solid = function (ctx, s) {
    const seed = ((s.x * 7 + s.y * 13 + s.w) | 0) % 997;
    ctx.save();
    if (!s.noShadow) {
      ctx.fillStyle = C.grey;
      ctx.fillRect(s.x + 5, s.y + 6, s.w, s.h);
    }
    A.pRect(ctx, s.x, s.y, s.w, s.h, seed, s.jitter == null ? 1.2 : s.jitter);
    ctx.fillStyle = s.fill || C.cream;
    ctx.fill();
    if (s.fill !== C.cream) { /* body stays flat */ }
    ol(ctx, 3.5); ctx.stroke();
    if (s.stripe !== false && s.stripe !== 'none' && s.h >= 14 && s.w >= 20) {
      const sy = s.stripe === 'bottom' ? s.y + s.h - 12 : s.y; // ceilings carry the stripe underneath
      ctx.save();
      ctx.beginPath(); ctx.rect(s.x + 1.5, sy + 1.5, s.w - 3, 9); ctx.clip();
      ctx.fillStyle = stripePat(ctx); ctx.fillRect(s.x, sy, s.w, 12);
      ctx.restore();
      ctx.fillStyle = C.ink; ctx.fillRect(s.x + 1, s.stripe === 'bottom' ? sy - 1.5 : sy + 10, s.w - 2, 2.5);
    }
    if (s.rivets !== false && s.stripe !== 'bottom' && s.h >= 34 && s.w >= 60) {
      ctx.fillStyle = C.ink;
      for (let rx = s.x + 22; rx < s.x + s.w - 10; rx += 44) {
        ctx.beginPath(); ctx.arc(rx, s.y + 24, 2.2, 0, TAU); ctx.fill();
      }
    }
    ctx.restore();
  };

  A.spikes = function (ctx, x, y, w, dir, len, fill) {
    // dir: 'up' | 'down'; spikes sit on baseline y (up: base at y+len, tip at y)
    len = len || 20;
    const n = Math.max(1, Math.round(w / 16)), sw = w / n;
    ctx.fillStyle = fill || C.ink; ol(ctx, 2.5);
    for (let i = 0; i < n; i++) {
      ctx.beginPath();
      if (dir === 'down') { ctx.moveTo(x + i * sw, y); ctx.lineTo(x + (i + 1) * sw, y); ctx.lineTo(x + (i + 0.5) * sw, y + len); }
      else { ctx.moveTo(x + i * sw, y + len); ctx.lineTo(x + (i + 1) * sw, y + len); ctx.lineTo(x + (i + 0.5) * sw, y); }
      ctx.closePath(); ctx.fill(); ctx.stroke();
    }
  };

  // Hazard-taped sign board with centred text.
  A.sign = function (ctx, x, y, w, h, lines, o) {
    o = o || {};
    ctx.save();
    if (o.rot) { ctx.translate(x + w / 2, y + h / 2); ctx.rotate(o.rot); ctx.translate(-w / 2 - x, -h / 2 - y); }
    ctx.fillStyle = C.grey; ctx.fillRect(x + 4, y + 5, w, h);
    A.pRect(ctx, x, y, w, h, (x + y) | 0, 1);
    ctx.fillStyle = o.fill || C.yellow; ctx.fill(); ol(ctx, 3.5); ctx.stroke();
    ctx.restore();
    const arr = Array.isArray(lines) ? lines : [lines];
    const size = o.size || 20, gap = size * 1.12, y0 = y + h / 2 - ((arr.length - 1) * gap) / 2;
    ctx.save();
    if (o.rot) { ctx.translate(x + w / 2, y + h / 2); ctx.rotate(o.rot); ctx.translate(-w / 2 - x, -h / 2 - y); }
    arr.forEach((ln, i) => A.text(ctx, ln, x + w / 2, y0 + i * gap, { size: size, font: o.font || FONT.display, color: o.color || C.ink }));
    ctx.restore();
  };

  // Door. kind: 'real' | 'painted'. Colour is teal on purpose: teal means "safe", and teal lies.
  A.door = function (ctx, x, y, w, h, o) {
    o = o || {};
    ctx.fillStyle = C.grey; ctx.fillRect(x + 5, y + 5, w, h);
    A.pRect(ctx, x, y, w, h, (x * 3 + y) | 0, o.painted ? 0.6 : 1.1);
    ctx.fillStyle = C.teal; ctx.fill(); ol(ctx, 3.5); ctx.stroke();
    ctx.strokeStyle = C.ink; ctx.lineWidth = 2.5;
    ctx.strokeRect(x + 9, y + 12, w - 18, h * 0.38);
    ctx.strokeRect(x + 9, y + h * 0.5, w - 18, h * 0.4);
    A.circle(ctx, x + w - 15, y + h * 0.52, 3.6, C.cream, 2.4);
    A.sign(ctx, x + w / 2 - 22, y - 26, 44, 20, 'EXIT', { fill: C.cream, size: 15 });
  };

  A.tape = function (ctx, x1, y1, x2, y2, sag) {
    sag = sag == null ? 10 : sag;
    const mx = (x1 + x2) / 2, my = (y1 + y2) / 2 + sag;
    ctx.save();
    ctx.lineCap = 'butt';
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.quadraticCurveTo(mx, my, x2, y2);
    ctx.lineWidth = 15; ctx.strokeStyle = C.ink; ctx.stroke();
    ctx.lineWidth = 9; ctx.strokeStyle = C.yellow; ctx.stroke();
    ctx.lineWidth = 9; ctx.setLineDash([9, 13]); ctx.strokeStyle = C.ink; ctx.stroke();
    ctx.restore();
  };

  A.stamp = function (ctx, txt, x, y, rot, col, size) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(rot || 0);
    ctx.font = (size || 30) + 'px ' + FONT.display;
    const w = ctx.measureText(txt).width + 22, h = (size || 30) + 16;
    ctx.lineWidth = 4; ctx.strokeStyle = col; ctx.strokeRect(-w / 2, -h / 2, w, h);
    ctx.lineWidth = 1.5; ctx.strokeRect(-w / 2 + 5, -h / 2 + 5, w - 10, h - 10);
    ctx.fillStyle = col; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(txt, 0, 1);
    ctx.restore();
  };

  /* ---------- comic words and bursts ---------- */
  A.burst = function (ctx, x, y, r, col, seed, spikes) {
    spikes = spikes || 14;
    const rnd = A.rng(seed || 3);
    ctx.beginPath();
    for (let i = 0; i < spikes * 2; i++) {
      const a = (i / (spikes * 2)) * TAU, rad = i % 2 ? r * 0.62 : r * (0.92 + rnd() * 0.18);
      const px = x + Math.cos(a) * rad, py = y + Math.sin(a) * rad * 0.8;
      if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py);
    }
    ctx.closePath();
    ctx.fillStyle = col; ctx.fill(); ol(ctx, 4); ctx.stroke();
  };
  A.word = function (ctx, txt, x, y, scale, rot, seed) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(rot || 0); ctx.scale(scale, scale);
    ctx.font = '42px ' + FONT.display;
    const w = ctx.measureText(txt).width;
    A.burst(ctx, 0, 0, w * 0.6 + 16, C.red, seed, 13);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round'; ctx.lineWidth = 8; ctx.strokeStyle = C.ink; ctx.strokeText(txt, 0, 2);
    ctx.fillStyle = C.cream; ctx.fillText(txt, 0, 2);
    ctx.restore();
  };

  /* ---------- Crash: parts ---------- */
  const PD = (A.PD = {
    head: { r: 9.5 }, torso: { w: 17, h: 15 }, uArm: { w: 6, h: 9 }, lArm: { w: 5.6, h: 8.5 }, hand: { r: 3.3 },
    uLeg: { w: 7, h: 9 }, lLeg: { w: 6.5, h: 8.5 }, foot: { w: 11, h: 5 },
  });
  A.SCALE = 1.22; // Crash is drawn a touch bigger than his hitbox so the outlines stay chunky
  A.partR = { head: 10, torso: 8.5, uArm: 5, lArm: 5, hand: 3.6, uLeg: 5.5, lLeg: 5, foot: 5.5, torsoTop: 7.5, torsoBot: 7.5, chip: 3.4, pancake: 12, scrap: 4 };

  function fillFor(st, kind) {
    if (st === 'charred') return C.ink;
    if (st === 'skeleton') return C.cream;
    if (kind === 'torso') return C.grey;
    return C.yellow;
  }
  function bolt(ctx, x, y, r, st) {
    ctx.beginPath(); ctx.arc(x, y, r, 0, TAU);
    ctx.fillStyle = st === 'charred' ? C.grey : C.cream; ctx.fill(); ol(ctx, 1.4); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x - r * 0.6, y); ctx.lineTo(x + r * 0.6, y); ctx.lineWidth = 1.1; ctx.stroke();
  }
  function target(ctx, x, y, r, st) {
    ctx.beginPath(); ctx.arc(x, y, r, 0, TAU);
    ctx.fillStyle = st === 'charred' ? C.grey : C.yellow; ctx.fill();
    ctx.fillStyle = st === 'charred' ? C.ink : C.ink;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.arc(x, y, r, 0, Math.PI / 2); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(x, y); ctx.arc(x, y, r, Math.PI, Math.PI * 1.5); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ol(ctx, 1.2); ctx.stroke();
  }
  A.target = target;

  function eye(ctx, x, y, r, px, py, pr, st) {
    ctx.beginPath(); ctx.arc(x, y, r, 0, TAU);
    ctx.fillStyle = C.cream; ctx.fill(); ol(ctx, 1.3); ctx.stroke();
    ctx.beginPath(); ctx.arc(x + px, y + py, pr, 0, TAU); ctx.fillStyle = C.ink; ctx.fill();
  }
  function face(ctx, kind, look, blink, st) {
    const ex = 3.9, ey = -1.4, er = 3.5, lk = (look || 0) * 1.1;
    if (st === 'charred') {
      ctx.fillStyle = C.grey;
      ctx.beginPath(); ctx.arc(-ex, ey, 3, 0, TAU); ctx.fill(); ctx.beginPath(); ctx.arc(ex, ey, 3, 0, TAU); ctx.fill();
      ctx.fillStyle = C.ink; ctx.beginPath(); ctx.arc(-ex + lk, ey, 1.2, 0, TAU); ctx.fill(); ctx.beginPath(); ctx.arc(ex + lk, ey, 1.2, 0, TAU); ctx.fill();
      ctx.strokeStyle = C.grey; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(-3, 5.5); ctx.lineTo(3, 5.5); ctx.stroke();
      return;
    }
    ol(ctx, 1.3);
    if (blink && kind !== 'dead') {
      ctx.beginPath(); ctx.moveTo(-ex - 3, ey); ctx.lineTo(-ex + 3, ey); ctx.moveTo(ex - 3, ey); ctx.lineTo(ex + 3, ey); ctx.stroke();
    } else if (kind === 'shocked') {
      eye(ctx, -ex, ey, er + 0.8, lk * 0.4, 0, 1, st); eye(ctx, ex, ey, er + 0.8, lk * 0.4, 0, 1, st);
    } else if (kind === 'dazed') {
      [-ex, ex].forEach((x) => {
        ctx.beginPath(); ctx.arc(x, ey, er, 0, TAU); ctx.fillStyle = C.cream; ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.arc(x, ey, 1.2, 0, TAU); ctx.moveTo(x + 2.3, ey); ctx.arc(x, ey, 2.3, 0, Math.PI * 1.6); ctx.lineWidth = 1.2; ctx.stroke();
      });
    } else if (kind === 'flat') {
      ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.moveTo(-ex - 3, ey); ctx.lineTo(-ex + 3, ey); ctx.moveTo(ex - 3, ey); ctx.lineTo(ex + 3, ey); ctx.stroke();
    } else if (kind === 'dead') {
      ctx.lineWidth = 2;
      [-ex, ex].forEach((x) => { ctx.beginPath(); ctx.moveTo(x - 2.6, ey - 2.6); ctx.lineTo(x + 2.6, ey + 2.6); ctx.moveTo(x + 2.6, ey - 2.6); ctx.lineTo(x - 2.6, ey + 2.6); ctx.stroke(); });
    } else if (kind === 'worried') {
      eye(ctx, -ex, ey, er, lk, 0.6, 1.5, st); eye(ctx, ex, ey, er, lk, 0.6, 1.5, st);
      ctx.lineWidth = 1.9;
      ctx.beginPath(); ctx.moveTo(-ex - 3, ey - 5.6); ctx.lineTo(-ex + 2.6, ey - 4.2); ctx.moveTo(ex + 3, ey - 5.6); ctx.lineTo(ex - 2.6, ey - 4.2); ctx.stroke();
    } else {
      eye(ctx, -ex, ey, er, lk, 0, 1.7, st); eye(ctx, ex, ey, er, lk, 0, 1.7, st);
    }
    // mouth
    ctx.lineWidth = 1.5; ctx.beginPath();
    if (kind === 'shocked') { ctx.ellipse(0, 5.8, 1.9, 2.5, 0, 0, TAU); ctx.fillStyle = C.ink; ctx.fill(); }
    else if (kind === 'worried') { ctx.moveTo(-3.2, 6.4); ctx.quadraticCurveTo(-1.5, 4.4, 0, 6.2); ctx.quadraticCurveTo(1.5, 8, 3.2, 6); ctx.stroke(); }
    else if (kind === 'dazed') { ctx.moveTo(-3, 6); ctx.lineTo(-1.5, 7.2); ctx.lineTo(0, 5.8); ctx.lineTo(1.5, 7.2); ctx.lineTo(3, 6); ctx.stroke(); }
    else if (kind === 'flat') { ctx.moveTo(-3, 6); ctx.lineTo(3, 6); ctx.stroke(); }
    else if (kind === 'dead') { ctx.moveTo(-3, 6.4); ctx.quadraticCurveTo(0, 4.6, 3, 6.4); ctx.stroke(); }
    else if (kind === 'smile') { ctx.moveTo(-4, 4.6); ctx.quadraticCurveTo(0, 9.6, 4, 4.6); ctx.stroke(); }
    else { ctx.moveTo(-2.6, 5.8); ctx.quadraticCurveTo(0, 7.2, 2.6, 5.8); ctx.stroke(); }
  }

  function drawHead(ctx, o) {
    const r = PD.head.r, st = o.st;
    if (st === 'skeleton') {
      ctx.beginPath(); ctx.arc(0, -1, r, 0, TAU); ctx.fillStyle = C.cream; ctx.fill(); ol(ctx, 2.6); ctx.stroke();
      ctx.fillStyle = C.ink;
      ctx.beginPath(); ctx.arc(-3.6, -1.5, 3, 0, TAU); ctx.arc(3.6, -1.5, 3, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.moveTo(0, 2); ctx.lineTo(-1.6, 4.4); ctx.lineTo(1.6, 4.4); ctx.closePath(); ctx.fill();
      ctx.lineWidth = 1.5; ctx.beginPath();
      for (let i = -3; i <= 3; i++) { ctx.moveTo(i * 1.8, 6.4); ctx.lineTo(i * 1.8, 9); }
      ctx.moveTo(-5.4, 7.2); ctx.lineTo(5.4, 7.2); ctx.stroke();
      return;
    }
    ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU);
    ctx.fillStyle = fillFor(st, 'head'); ctx.fill(); ol(ctx, 2.2); ctx.stroke();
    ctx.save(); ctx.translate(0, 0);
    face(ctx, o.face || 'calm', o.look, o.blink, st);
    ctx.restore();
    target(ctx, -6.4, 4.6, 2.2, st); target(ctx, 6.4, 4.6, 2.2, st);
    bolt(ctx, 0, r - 0.6, 1.6, st);
  }

  function torsoPath(ctx) { rr(ctx, -PD.torso.w / 2, -PD.torso.h / 2, PD.torso.w, PD.torso.h, 4); }
  function drawTorso(ctx, o, half) {
    const st = o.st, w = PD.torso.w, h = PD.torso.h;
    if (st === 'skeleton') {
      ctx.strokeStyle = C.ink; ctx.lineWidth = 2.6; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(0, -h / 2); ctx.lineTo(0, h / 2); ctx.stroke();
      ctx.fillStyle = C.cream;
      for (let i = 0; i < 3; i++) {
        const y = -h / 2 + 2.5 + i * 4;
        ctx.beginPath(); ctx.ellipse(0, y, w / 2 - 1.5, 2.2, 0, 0, TAU); ctx.fill(); ctx.lineWidth = 2; ctx.stroke();
      }
      ctx.beginPath(); ctx.ellipse(0, h / 2 - 1, 5, 2.4, 0, 0, TAU); ctx.fill(); ctx.stroke();
      return;
    }
    ctx.save();
    if (half) {
      ctx.beginPath();
      const cut = 1.5;
      if (half === 'top') { ctx.moveTo(-14, -14); ctx.lineTo(14, -14); ctx.lineTo(14, cut); }
      else { ctx.moveTo(-14, 14); ctx.lineTo(14, 14); ctx.lineTo(14, cut); }
      for (let i = 0; i < 6; i++) ctx.lineTo(14 - (i + 0.5) * (28 / 6), cut + (i % 2 ? -2.2 : 2.2));
      ctx.lineTo(-14, cut); ctx.closePath(); ctx.clip();
    }
    torsoPath(ctx); ctx.fillStyle = fillFor(st, 'torso'); ctx.fill(); ol(ctx, 2.2); ctx.stroke();
    target(ctx, 0, -0.5, 5.2, st);
    bolt(ctx, -w / 2 + 1.6, -h / 2 + 2.6, 1.5, st); bolt(ctx, w / 2 - 1.6, -h / 2 + 2.6, 1.5, st);
    if (half) {
      ctx.strokeStyle = C.ink; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.moveTo(14, 1.5);
      for (let i = 0; i < 6; i++) ctx.lineTo(14 - (i + 0.5) * (28 / 6), 1.5 + (i % 2 ? -2.2 : 2.2));
      ctx.lineTo(-14, 1.5); ctx.stroke();
    }
    ctx.restore();
  }

  function drawLimb(ctx, o, d, kind) {
    const w = d.w, h = d.h, st = o.st;
    if (st === 'skeleton') {
      const bw = w * 0.5;
      ctx.fillStyle = C.cream; ol(ctx, 2.2);
      rr(ctx, -bw / 2, -h / 2, bw, h, bw / 2); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, -h / 2, bw * 0.85, 0, TAU); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, h / 2, bw * 0.85, 0, TAU); ctx.fill(); ctx.stroke();
      return;
    }
    rr(ctx, -w / 2, -h / 2, w, h, w * 0.42);
    ctx.fillStyle = fillFor(st, kind); ctx.fill(); ol(ctx, 2.2); ctx.stroke();
    bolt(ctx, 0, -h / 2 + 1.7, 1.5, st);
  }
  function drawHand(ctx, o) {
    ctx.beginPath(); ctx.arc(0, 0, PD.hand.r, 0, TAU);
    ctx.fillStyle = o.st === 'skeleton' ? C.cream : fillFor(o.st, 'hand'); ctx.fill(); ol(ctx, 2.4); ctx.stroke();
  }
  function drawFoot(ctx, o) {
    const w = PD.foot.w, h = PD.foot.h;
    ctx.beginPath();
    ctx.moveTo(-w / 2, -h / 2); ctx.lineTo(w * 0.1, -h / 2); ctx.quadraticCurveTo(w / 2, -h / 2, w / 2, h * 0.15);
    ctx.lineTo(w / 2, h / 2); ctx.lineTo(-w / 2, h / 2); ctx.closePath();
    ctx.fillStyle = o.st === 'skeleton' ? C.cream : C.ink; ctx.fill(); ol(ctx, 2.4); ctx.stroke();
    ctx.fillStyle = o.st === 'charred' ? C.grey : C.cream; ctx.fillRect(-w / 2 + 1.5, h / 2 - 2.2, w - 3, 1.6);
  }

  // Draw one part centred on (0,0). kind: head torso uArm lArm hand uLeg lLeg foot torsoTop torsoBot chip pancake scrap
  A.part = function (ctx, kind, o) {
    o = o || {};
    switch (kind) {
      case 'head': drawHead(ctx, o); break;
      case 'torso': drawTorso(ctx, o); break;
      case 'torsoTop': drawTorso(ctx, o, 'top'); break;
      case 'torsoBot': drawTorso(ctx, o, 'bot'); break;
      case 'uArm': drawLimb(ctx, o, PD.uArm, 'uArm'); break;
      case 'lArm': drawLimb(ctx, o, PD.lArm, 'lArm'); break;
      case 'uLeg': drawLimb(ctx, o, PD.uLeg, 'uLeg'); break;
      case 'lLeg': drawLimb(ctx, o, PD.lLeg, 'lLeg'); break;
      case 'hand': drawHand(ctx, o); break;
      case 'foot': drawFoot(ctx, o); break;
      case 'chip': { // shredded sliver
        ctx.beginPath(); ctx.moveTo(-4, -2); ctx.lineTo(3, -3.4); ctx.lineTo(4.4, 2); ctx.lineTo(-2.4, 3.2); ctx.closePath();
        ctx.fillStyle = o.st === 'charred' ? C.ink : (o.alt ? C.grey : C.yellow); ctx.fill(); ol(ctx, 2); ctx.stroke(); break;
      }
      case 'scrap': { // rubbery scrap from a popped dummy
        ctx.beginPath(); ctx.moveTo(-4, 2); ctx.lineTo(0, -4); ctx.lineTo(4.5, 2.4); ctx.closePath();
        ctx.fillStyle = C.grey; ctx.fill(); ol(ctx, 2); ctx.stroke(); break;
      }
      case 'pancake': { // paper-thin flattened Crash, face down
        const k = o.k == null ? 1 : o.k;
        ctx.save(); ctx.scale(1, 1);
        rr(ctx, -22, -3.2, 44, 6.4, 3); ctx.fillStyle = C.yellow; ctx.fill(); ol(ctx, 2.6); ctx.stroke();
        ctx.fillStyle = C.grey; ctx.fillRect(-9, -2.2, 14, 4.4);
        target(ctx, -2, 0, 2.3, 'n');
        ctx.beginPath(); ctx.arc(-24 + 2, 0, 4, 0, TAU); ctx.fillStyle = C.yellow; ctx.fill(); ol(ctx, 2.2); ctx.stroke();
        ctx.restore();
        break;
      }
      default: break;
    }
  };

  /* ---------- Crash: forward kinematics ---------- */
  function dir(a) { return [Math.sin(a), Math.cos(a)]; }
  // limb chain: place `kind` centred half-way along a segment from joint (jx,jy) at angle a
  function seg(ctx, kind, o, jx, jy, a, len) {
    const d = dir(a), cx = jx + d[0] * len / 2, cy = jy + d[1] * len / 2;
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(-a); A.part(ctx, kind, o); ctx.restore();
    return [jx + d[0] * len, jy + d[1] * len];
  }

  /* Draw Crash with feet at (x,y).
     P: f facing(±1), ph run phase, run 0..1, air (-1 rising .. 1 falling, 0 grounded), hx/hy head spring,
        a1/a2 arm lag, lean, sx/sy squash, face, look, blink, style, clip (holding a clipboard), fwd (arms forward),
        shadow, flail (extra arm flap amount), t (time) */
  A.crash = function (ctx, x, y, P, extra) {
    const st = P.style || 'normal', o = { st: st, face: P.face, look: P.look, blink: P.blink };
    const run = P.run || 0, ph = P.ph || 0, air = P.air || 0, inAir = !!P.inAir;
    ctx.save();
    ctx.translate(x, y);
    if (P.shadow) {
      ctx.fillStyle = C.grey; ctx.beginPath(); ctx.ellipse(0, 1.5, 14 * (P.sx || 1), 3.4, 0, 0, TAU); ctx.fill();
    }
    ctx.scale((P.f || 1) * (P.sx || 1) * A.SCALE, (P.sy || 1) * A.SCALE);
    // legs
    const legs = [];
    for (let s = 0; s < 2; s++) {
      let ua, la;
      if (inAir) {
        ua = (s ? -0.5 : 0.55) + air * 0.2 + (P.flail || 0) * Math.sin((P.t || 0) * 0.5 + s * 2);
        la = ua + (s ? -0.7 : -0.25);
      } else {
        const p = ph + (s ? Math.PI : 0);
        ua = Math.sin(p) * 0.85 * run;
        la = ua - run * (0.25 + 0.85 * Math.max(0, Math.cos(p + 0.9)));
      }
      const k = dir(ua), an = dir(la);
      const ax = k[0] * PD.uLeg.h + an[0] * PD.lLeg.h, ay = k[1] * PD.uLeg.h + an[1] * PD.lLeg.h;
      legs.push({ ua: ua, la: la, bottom: ay + PD.foot.h });
    }
    const bottom = Math.max(legs[0].bottom, legs[1].bottom);
    const hipY = -bottom + (P.crouch || 0);
    const lean = P.lean || 0;
    // arm angles
    const arms = [];
    for (let s = 0; s < 2; s++) {
      let ua, la;
      if (P.fwd) { ua = 1.05; la = 1.35; }
      else if (P.clip && s === 0) { ua = 0.55; la = 1.75; }
      else if (inAir) {
        const up = air < 0 ? 2.3 : 2.9, fl = Math.sin((P.t || 0) * 0.6 + s * 2.4) * (0.35 + (P.flail || 0));
        ua = (s ? -1 : 1) * 0 + (s ? up : up * 0.9) + fl; la = ua + 0.4;
      } else {
        const p = ph + (s ? 0 : Math.PI);
        ua = Math.sin(p) * 0.9 * run + (P.a1 || 0) * (s ? 0.7 : 1);
        la = ua + 0.25 + run * 0.5 + (P.a2 || 0);
      }
      arms.push({ ua: ua, la: la });
    }
    const hipX = 0;
    // back arm, back leg, front leg
    function torsoPt(px, py) { // point in torso-local coords -> body coords, torso pivots on the hip
      const ca = Math.cos(lean), sa = Math.sin(lean);
      const ry = py - PD.torso.h / 2 + 1; // torso centre sits half a torso above the hip
      return [hipX + px * ca - ry * sa, hipY + px * sa + ry * ca];
    }
    const armDraw = (s) => {
      const sh = torsoPt(s ? -2.6 : 2.6, -PD.torso.h / 2 + 4.2);
      const e = seg(ctx, 'uArm', o, sh[0], sh[1], arms[s].ua, PD.uArm.h);
      const h = seg(ctx, 'lArm', o, e[0], e[1], arms[s].la, PD.lArm.h);
      ctx.save(); ctx.translate(h[0], h[1]); A.part(ctx, 'hand', o); ctx.restore();
      return h;
    };
    const legDraw = (s) => {
      const hp = [hipX + (s ? -2.4 : 2.4), hipY];
      const k = seg(ctx, 'uLeg', o, hp[0], hp[1], legs[s].ua, PD.uLeg.h);
      const an = seg(ctx, 'lLeg', o, k[0], k[1], legs[s].la, PD.lLeg.h);
      ctx.save(); ctx.translate(an[0] + 2, an[1] + PD.foot.h / 2 - 0.4); ctx.rotate(-legs[s].la * 0.25); A.part(ctx, 'foot', o); ctx.restore();
    };
    armDraw(1);
    legDraw(1); legDraw(0);
    // torso
    const tc = torsoPt(0, 0);
    ctx.save(); ctx.translate(tc[0], tc[1]); ctx.rotate(lean); A.part(ctx, 'torso', o); ctx.restore();
    // head
    const neck = torsoPt(0, -PD.torso.h / 2);
    const hxp = neck[0] + (P.hx || 0), hyp = neck[1] - 7.6 + (P.hy || 0);
    ctx.save(); ctx.translate(hxp, hyp); ctx.rotate(lean * 0.6 + (P.hx || 0) * 0.03); A.part(ctx, 'head', o); ctx.restore();
    // front arm (+ clipboard)
    const hand = armDraw(0);
    if (P.clip) {
      ctx.save(); ctx.translate(hand[0] + 5, hand[1] - 4); ctx.rotate(-0.12);
      ctx.fillStyle = C.grey; ctx.fillRect(-7 + 2, -10 + 2, 16, 21);
      rr(ctx, -8, -11, 16, 22, 2); ctx.fillStyle = C.yellow; ctx.fill(); ol(ctx, 2.2); ctx.stroke();
      ctx.fillStyle = C.cream; ctx.fillRect(-5.4, -7, 10.8, 15); ctx.strokeStyle = C.ink; ctx.lineWidth = 1; ctx.strokeRect(-5.4, -7, 10.8, 15);
      ctx.fillStyle = C.ink; ctx.fillRect(-3.6, -4.4, 7, 1.2); ctx.fillRect(-3.6, -1.2, 7, 1.2); ctx.fillRect(-3.6, 2, 4.4, 1.2);
      ctx.fillStyle = C.grey; ctx.fillRect(-3, -12.4, 6, 3.4); ol(ctx, 1.4); ctx.strokeRect(-3, -12.4, 6, 3.4);
      ctx.restore();
      ctx.save(); ctx.translate(hand[0], hand[1]); A.part(ctx, 'hand', o); ctx.restore();
    }
    if (extra) extra(ctx, { hipY: hipY, headX: hxp, headY: hyp });
    ctx.restore();
  };

  /* ---------- tiny pictograms for the dashboard posters ---------- */
  A.icon = function (id, w, h) {
    const c = mk(w, h), x = c.getContext('2d');
    x.lineJoin = 'round'; x.lineCap = 'round';
    const fl = (col) => { x.fillStyle = col; x.fill(); x.strokeStyle = C.ink; x.lineWidth = 3; x.stroke(); };
    const gx = (px) => (px / 100) * w, gy = (py) => (py / 60) * h;
    x.fillStyle = C.cream; x.fillRect(0, 0, w, h);
    const floor = () => { x.fillStyle = C.ink; x.fillRect(0, gy(52), w, 3); };
    switch (id) {
      case 1: floor(); x.beginPath(); x.rect(gx(62), gy(14), gx(24), gy(38)); fl(C.teal); x.fillStyle = C.ink; x.beginPath(); x.arc(gx(80), gy(34), 2, 0, TAU); x.fill(); break;
      case 2: floor(); for (let i = 0; i < 5; i++) { x.beginPath(); x.rect(gx(8 + i * 17), gy(42), gx(15), gy(9)); fl(i > 2 ? C.cream : C.grey); } break;
      case 3: x.beginPath(); x.rect(gx(22), gy(38), gx(56), gy(14)); fl(C.ink); x.fillStyle = C.ink; for (let i = 0; i < 6; i++) { x.beginPath(); x.moveTo(gx(20 + i * 10), gy(4)); x.lineTo(gx(30 + i * 10), gy(4)); x.lineTo(gx(25 + i * 10), gy(16)); x.fill(); } break;
      case 4: x.beginPath(); x.rect(gx(34), gy(14), gx(32), gy(32)); fl(C.cream); x.fillStyle = C.teal; x.fillRect(gx(46), gy(20), gx(8), gy(20)); x.fillRect(gx(40), gy(26), gx(20), gy(8)); break;
      case 5: floor(); x.beginPath(); x.arc(gx(30), gy(46), gx(14), Math.PI, 0); x.closePath(); fl(C.red); x.beginPath(); x.arc(gx(74), gy(32), gy(16), 0, TAU); fl(C.cream); break;
      case 6: x.beginPath(); x.rect(gx(6), gy(36), gx(62), gy(12)); fl(C.grey); x.beginPath(); x.arc(gx(82), gy(40), gy(14), 0, TAU); fl(C.cream); x.fillStyle = C.ink; x.beginPath(); x.arc(gx(82), gy(40), 3, 0, TAU); x.fill(); break;
      case 7: floor(); x.save(); x.translate(gx(28), gy(40)); x.rotate(-0.7); x.beginPath(); x.rect(0, -gy(8), gx(34), gy(16)); fl(C.ink); x.restore(); x.beginPath(); x.rect(gx(70), gy(14), gx(24), gy(6)); fl(C.teal); break;
      case 8: x.beginPath(); x.rect(gx(14), gy(8), gx(72), gy(44)); fl(C.cream); x.fillStyle = C.ink; x.fillRect(gx(14), gy(8), gx(72), gy(9)); x.beginPath(); x.rect(gx(34), gy(32), gx(32), gy(12)); fl(C.teal); break;
      case 9: floor(); x.beginPath(); x.moveTo(gx(30), gy(50)); x.lineTo(gx(30), gy(24)); x.moveTo(gx(22), gy(24)); x.lineTo(gx(38), gy(24)); x.lineWidth = 5; x.strokeStyle = C.ink; x.stroke(); x.beginPath(); x.arc(gx(74), gy(14), gy(10), 0, TAU); fl(C.cream); break;
      case 11: floor(); x.setLineDash([3, 6]); x.strokeStyle = C.red; x.lineWidth = 2.5; x.beginPath(); x.moveTo(gx(30), gy(30)); x.lineTo(gx(80), gy(30)); x.stroke(); x.setLineDash([]); x.beginPath(); x.rect(gx(84), gy(22), gx(12), gy(16)); fl(C.cream); break;
      case 12: x.beginPath(); x.rect(gx(34), gy(4), gx(30), gy(36)); fl(C.cream); x.fillStyle = C.red; x.beginPath(); x.moveTo(gx(34), gy(14)); x.lineTo(gx(28), gy(22)); x.lineTo(gx(34), gy(30)); x.fill(); floor(); x.beginPath(); x.rect(gx(10), gy(52), gx(16), gy(6)); fl(C.ink); x.beginPath(); x.rect(gx(74), gy(52), gx(16), gy(6)); fl(C.ink); break;
      case 13: floor(); x.beginPath(); x.arc(gx(50), gy(34), gy(14), 0, TAU); fl(C.ink); x.beginPath(); x.moveTo(gx(52), gy(20)); x.quadraticCurveTo(gx(60), gy(10), gx(58), gy(4)); x.lineWidth = 3; x.strokeStyle = C.ink; x.stroke(); x.beginPath(); x.arc(gx(58), gy(4), 4, 0, TAU); fl(C.yellow); break;
      case 14: floor(); x.beginPath(); x.moveTo(gx(14), gy(38)); x.lineTo(gx(74), gy(38)); x.lineWidth = 5; x.strokeStyle = C.ink; x.stroke(); x.beginPath(); x.moveTo(gx(88), gy(38)); x.lineTo(gx(70), gy(26)); x.lineTo(gx(70), gy(50)); x.closePath(); fl(C.red); break;
      case 15: x.fillStyle = C.ink; [28, 50, 72].forEach((px) => { x.beginPath(); x.arc(gx(px), gy(30), 5, 0, TAU); x.fill(); }); floor(); break;
      case 16: floor(); x.beginPath(); x.moveTo(gx(10), gy(30)); x.lineTo(gx(66), gy(30)); x.lineWidth = 4; x.strokeStyle = C.ink; x.stroke(); x.beginPath(); x.moveTo(gx(80), gy(30)); x.lineTo(gx(62), gy(21)); x.lineTo(gx(62), gy(39)); x.closePath(); fl(C.red); x.beginPath(); x.moveTo(gx(10), gy(30)); x.lineTo(gx(4), gy(24)); x.lineTo(gx(16), gy(26)); x.moveTo(gx(10), gy(30)); x.lineTo(gx(4), gy(36)); x.lineTo(gx(16), gy(34)); fl(C.yellow); break;
      case 17: floor(); x.beginPath(); x.moveTo(gx(30), gy(4)); x.lineTo(gx(70), gy(4)); x.lineTo(gx(70), gy(34)); x.lineTo(gx(30), gy(42)); x.closePath(); fl(C.cream); x.beginPath(); x.moveTo(gx(32), gy(40)); x.lineTo(gx(68), gy(33)); x.lineWidth = 4; x.strokeStyle = C.red; x.stroke(); break;
      case 18: x.beginPath(); x.rect(gx(34), gy(6), gx(32), gy(46)); fl(C.teal); x.fillStyle = C.red; for (let i = 0; i < 5; i++) { x.beginPath(); x.moveTo(gx(30 + i * 8.5), gy(20)); x.lineTo(gx(38.5 + i * 8.5), gy(20)); x.lineTo(gx(34 + i * 8.5), gy(28)); x.closePath(); fl(C.red); x.beginPath(); x.moveTo(gx(30 + i * 8.5), gy(38)); x.lineTo(gx(38.5 + i * 8.5), gy(38)); x.lineTo(gx(34 + i * 8.5), gy(30)); x.closePath(); fl(C.red); } floor(); break;
      case 19: floor(); x.beginPath(); x.rect(gx(12), gy(6), gx(36), gy(20)); fl(C.yellow); x.beginPath(); x.arc(gx(72), gy(48), gy(12), Math.PI, 0); x.closePath(); fl(C.grey); x.beginPath(); x.moveTo(gx(72), gy(34)); x.lineTo(gx(72), gy(14)); x.moveTo(gx(66), gy(20)); x.lineTo(gx(72), gy(13)); x.lineTo(gx(78), gy(20)); x.lineWidth = 4; x.strokeStyle = C.ink; x.stroke(); break;
      case 20: floor(); x.beginPath(); x.moveTo(gx(32), gy(8)); x.lineTo(gx(68), gy(8)); x.quadraticCurveTo(gx(66), gy(32), gx(50), gy(34)); x.quadraticCurveTo(gx(34), gy(32), gx(32), gy(8)); x.closePath(); fl(C.yellow); x.beginPath(); x.rect(gx(46), gy(34), gx(8), gy(8)); fl(C.yellow); x.beginPath(); x.rect(gx(38), gy(42), gx(24), gy(8)); fl(C.ink); break;
      case 21: floor(); x.beginPath(); x.arc(gx(30), gy(38), gy(11), 0, TAU); fl(C.red); x.beginPath(); x.arc(gx(30), gy(38), gy(5), 0, TAU); fl(C.yellow); x.beginPath(); x.moveTo(gx(22), gy(28)); x.lineTo(gx(30), gy(12)); x.lineTo(gx(38), gy(28)); x.closePath(); fl(C.yellow); x.beginPath(); x.rect(gx(62), gy(36), gx(28), gy(16)); fl(C.teal); x.strokeStyle = C.red; x.lineWidth = 3; x.beginPath(); x.moveTo(gx(66), gy(32)); x.lineTo(gx(70), gy(24)); x.moveTo(gx(76), gy(32)); x.lineTo(gx(80), gy(22)); x.stroke(); break;
      case 22: x.beginPath(); x.ellipse(gx(50), gy(30), gx(9), gy(22), 0, 0, TAU); x.lineWidth = 7; x.strokeStyle = C.ink; x.stroke(); x.lineWidth = 3.5; x.strokeStyle = C.yellow; x.stroke(); x.beginPath(); x.moveTo(gx(6), gy(46)); x.quadraticCurveTo(gx(22), gy(14), gx(40), gy(30)); x.setLineDash([3, 5]); x.lineWidth = 2.5; x.strokeStyle = C.ink; x.stroke(); x.setLineDash([]); floor(); break;
      case 23: x.beginPath(); x.rect(gx(10), 0, gx(80), gy(5)); fl(C.ink); x.beginPath(); x.moveTo(gx(50), gy(5)); x.lineTo(gx(70), gy(40)); x.lineWidth = 5; x.strokeStyle = C.ink; x.stroke(); x.lineWidth = 2.5; x.strokeStyle = C.cream; x.stroke(); x.beginPath(); x.arc(gx(70), gy(42), 5, 0, TAU); fl(C.yellow); x.beginPath(); x.rect(gx(4), gy(48), gx(22), gy(6)); fl(C.ink); x.beginPath(); x.rect(gx(76), gy(48), gx(20), gy(6)); fl(C.ink); break;
      case 24: x.beginPath(); x.moveTo(gx(34), gy(48)); x.lineTo(gx(34), gy(22)); x.quadraticCurveTo(gx(34), gy(6), gx(50), gy(6)); x.quadraticCurveTo(gx(66), gy(6), gx(66), gy(22)); x.lineTo(gx(66), gy(48)); x.lineTo(gx(58), gy(42)); x.lineTo(gx(50), gy(48)); x.lineTo(gx(42), gy(42)); x.closePath(); fl(C.cream); x.fillStyle = C.ink; x.beginPath(); x.arc(gx(44), gy(24), 3, 0, TAU); x.arc(gx(56), gy(24), 3, 0, TAU); x.fill(); x.fillStyle = C.grey; x.font = 'bold ' + Math.round(h * 0.5) + 'px sans-serif'; x.fillText('?', gx(76), gy(30)); break;
      case 25: x.beginPath(); x.rect(gx(30), gy(6), gx(40), gy(48)); fl(C.cream); x.beginPath(); x.rect(gx(42), gy(3), gx(16), gy(7)); fl(C.ink); x.strokeStyle = C.teal; x.lineWidth = 3.5; x.beginPath(); x.moveTo(gx(36), gy(22)); x.lineTo(gx(41), gy(28)); x.lineTo(gx(52), gy(16)); x.stroke(); x.strokeStyle = C.ink; x.lineWidth = 2.5; x.beginPath(); x.moveTo(gx(38), gy(38)); x.lineTo(gx(62), gy(38)); x.moveTo(gx(38), gy(46)); x.lineTo(gx(56), gy(46)); x.stroke(); break;
      default: x.beginPath(); x.rect(gx(30), gy(6), gx(40), gy(46)); fl(C.grey); x.beginPath(); x.rect(gx(36), gy(12), gx(12), gy(40)); fl(C.teal); x.beginPath(); x.rect(gx(52), gy(12), gx(12), gy(40)); fl(C.teal); break;
    }
    return c.toDataURL('image/png');
  };
})();
