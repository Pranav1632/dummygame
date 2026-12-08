/* ui.js — every screen around the canvas: title, dashboard, HUD, intercom subtitles, incident report, memos,
   fake in-game windows, touch pads and settings. Nothing here may delay a respawn or block input. */
(function () {
  'use strict';
  const DP = window.DP, G = DP.game, S = DP.audio, A = DP.art, C = DP.C, store = DP.store, hooks = DP.hooks;
  const $ = (id) => document.getElementById(id);
  const app = $('app'), stage = $('stage'), cv = $('cv'), body = document.body;
  const SCREENS = ['title', 'select', 'report', 'memo', 'pause', 'access', 'final'];
  const UI = (DP.ui = { mode: 'title' });

  /* ---------- layout: keep 16:9, put touch pads in the margins ---------- */
  let touch = false;
  function detectTouch() {
    touch = (window.matchMedia && window.matchMedia('(pointer:coarse)').matches) || 'ontouchstart' in window;
    body.classList.toggle('touch', touch);
  }
  function layout() {
    const W = window.innerWidth, H = window.innerHeight;
    const playing = body.classList.contains('playing');
    let padL = 0, padR = 0;
    if (touch && playing) {
      const b = Math.max(54, Math.min(88, H * 0.17));
      app.style.setProperty('--btn', b + 'px');
      padL = b * 2 + b * 0.14 + b * 0.24 + 4; padR = b + b * 0.24 + 4;
      if (W - padL - padR < H * 1.2) { const k = (W - padL - padR) / (H * 1.2); padL *= 1; padR *= 1; app.style.setProperty('--btn', Math.max(52, b * k) + 'px'); }
    }
    const aw = Math.max(200, W - padL - padR);
    const w = Math.min(aw - 8, (H - 8) * 16 / 9), h = w * 9 / 16;
    stage.style.width = w + 'px'; stage.style.height = h + 'px';
    stage.style.setProperty('--u', (w / 960) + 'px');
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const px = Math.round(w * dpr);
    if (cv.width !== px) { cv.width = px; cv.height = Math.round(h * dpr); }
    G.px = cv.width / 960; G.ctx = cv.getContext('2d');
  }
  window.addEventListener('resize', layout);
  window.addEventListener('orientationchange', () => setTimeout(layout, 150));

  /* ---------- tiny helpers ---------- */
  function thump() {
    if (!store.data.settings.shake) return;
    stage.classList.remove('thump'); void stage.offsetWidth; stage.classList.add('thump');
    setTimeout(() => stage.classList.remove('thump'), 180);
  }
  function showOnly(id) { SCREENS.forEach((s) => $(s).classList.toggle('hidden', s !== id)); }
  function overlay(id, on) { $(id).classList.toggle('hidden', !on); }
  function restartAnim(el, cls) { el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); }

  /* ---------- settings, sound ---------- */
  function applySettings() {
    const s = store.data.settings;
    body.classList.toggle('noshake', !s.shake);
    body.classList.toggle('noflash', !s.flash);
    S.setMuted(s.muted);
    $('btnMute').classList.toggle('muted', s.muted);
    $('btnMute').setAttribute('aria-pressed', String(s.muted));
    $('btnMute').setAttribute('aria-label', s.muted ? 'Unmute sound' : 'Mute sound');
    $('bSound').textContent = 'SOUND: ' + (s.muted ? 'OFF' : 'ON');
    [['oShake', s.shake], ['oFlash', s.flash], ['oSound', !s.muted]].forEach((o) => {
      const b = $(o[0]); b.setAttribute('aria-checked', String(o[1])); b.dataset.state = o[1] ? 'ON' : 'OFF';
    });
  }
  hooks.mute = function () { store.setting('muted', !store.data.settings.muted); applySettings(); S.init(); S.sfx('click'); };
  let gestured = false;
  function firstGesture() {
    if (gestured) return; gestured = true;
    S.init(); S.musicStart();
  }
  window.addEventListener('pointerdown', firstGesture, true);
  window.addEventListener('keydown', firstGesture, true);

  /* ---------- screens ---------- */
  function setPlaying(on) {
    body.classList.toggle('playing', on);
    if (!on) { body.classList.remove('silent'); body.classList.remove('subtop'); body.classList.remove('hasgrab'); }
    $('hud').classList.toggle('hidden', !on);
    $('btnPause').classList.toggle('hidden', !on);
    UI.mode = on ? 'play' : UI.mode;
    layout();
  }
  function goTitle() {
    G.stop(); DP.announcer.clear(); fakeReset(); S.humsOff && S.humsOff();
    UI.mode = 'title'; setPlaying(false); UI.mode = 'title';
    showOnly('title'); titleLoop();
  }
  function goSelect() {
    G.stop(); DP.announcer.clear(); fakeReset(); S.humsOff && S.humsOff();
    setPlaying(false); UI.mode = 'select';
    buildCards(); showOnly('select');
    const first = document.querySelector('#cards .card:not(.locked)'); if (first) setTimeout(() => first.focus({ preventScroll: true }), 30);
  }
  function playLevel(n) {
    if (!DP.levels[n - 1] || DP.levels[n - 1].soon) return goSelect(); // 'coming soon' tests have no course yet
    showOnly(null); overlay('memo', false); overlay('pause', false); overlay('access', false);
    fakeReset(); $('subText').textContent = ''; $('sub').classList.remove('show'); $('bigStamp').classList.add('hidden');
    setPlaying(true);
    body.classList.toggle('silent', !!(DP.levels[n - 1] && DP.levels[n - 1].silent));
    body.classList.toggle('hasgrab', !!(DP.levels[n - 1] && DP.levels[n - 1].grab));
    body.classList.toggle('subtop', !!(DP.levels[n - 1] && DP.levels[n - 1].subTop));
    $('btnEasier').textContent = body.classList.contains('silent') ? '?' : 'REQUEST EASIER TEST';
    G.start(n);
    S.init(); S.musicStart();
  }
  UI.play = playLevel;

  /* ---------- HUD ---------- */
  hooks.hud = function () {
    if (!G.level) return;
    $('count').textContent = store.data.totalDeaths;
    $('lvlName').textContent = 'LEVEL ' + G.levelIdx + ': ' + G.level.name;
    $('ratingNum').textContent = G.rating() + '%';
  };
  hooks.ratingHit = function () { restartAnim($('ratingNum'), 'hit'); };
  hooks.incident = function () {
    const el = $('incident'); el.classList.remove('hidden'); el.style.animation = 'none'; void el.offsetWidth; el.style.animation = '';
    clearTimeout(hooks._inc); hooks._inc = setTimeout(() => el.classList.add('hidden'), 1500);
    setTimeout(() => S.sfx('stamp'), 260);
  };
  hooks.easier = function (show) { $('btnEasier').classList.toggle('hidden', !show); };
  hooks.stamp = function (txt) { // the big red "SEE? I TOLD YOU."; restart the animation each time
    const el = $('bigStamp'); el.textContent = txt; el.classList.remove('hidden'); el.style.animation = 'none'; void el.offsetWidth; el.style.animation = '';
    clearTimeout(hooks._stamp); hooks._stamp = setTimeout(() => el.classList.add('hidden'), 1750);
    setTimeout(() => S.sfx('stamp'), 120);
  };
  hooks.hint = function (text) {
    $('hintNote').classList.toggle('hidden', !text);
    $('hintText').textContent = text ? 'ON YOUR PERMANENT RECORD: ' + text : '';
  };

  /* ---------- announcer subtitle: typewriter, buzz, slide away ---------- */
  let ty = null, hideT = 0;
  hooks.subtitle = function (text) {
    const sub = $('sub');
    ty = { text: text, i: 0, wait: 4 };
    $('subText').textContent = '';
    clearTimeout(hideT);
    sub.classList.add('show', 'speaking');
    S.sfx('intercom');
  };
  setInterval(function () {
    if (!ty) return;
    if (ty.wait > 0) { ty.wait--; return; }
    ty.i++;
    $('subText').textContent = ty.text.slice(0, ty.i);
    if (ty.i % 3 === 0) S.sfx('type');
    if (ty.i >= ty.text.length) {
      $('sub').classList.remove('speaking');
      const t = ty.text;
      hideT = setTimeout(() => $('sub').classList.remove('show'), 2300); // a short fade, ~2.5s after the last letter
      ty = null;
    }
  }, 26);

  /* ---------- level select: company dashboard ---------- */
  const icons = {};
  function buildCards() {
    const d = store.data, wrap = $('cards');
    wrap.innerHTML = '';
    $('selTotal').textContent = d.totalDeaths;
    const ROT = [-1.4, 1, -0.6, 1.6, -1, 1.2, -1.5, 0.7, -0.8, 1.4];
    DP.levels.forEach((L, i) => {
      const n = i + 1, soon = !!L.soon, locked = soon || n > d.unlocked, done = !soon && d.done[n];
      if (n === 1 || n === 11 || n === 16 || n === 21) { // zone banners: the dashboard now scrolls
        const zh = document.createElement('div'); zh.className = 'zonehead';
        zh.innerHTML = '<span>' + (n === 1 ? 'ZONE 1: ORIENTATION' : n === 11 ? 'ZONE 2: ADVANCED INCIDENTS' : n === 16 ? 'ZONE 3: UNLISTED INCIDENTS' : 'ZONE 4: OVERTIME') + '</span><i></i>'; wrap.appendChild(zh);
      }
      if (!icons[n]) icons[n] = A.icon(n, 200, 100);
      const b = document.createElement('button');
      b.style.setProperty('--r', ROT[i % ROT.length] + 'deg');
      b.className = 'card' + (locked ? ' locked' : '') + (soon ? ' soon' : '') + (!locked && !done && n === d.unlocked ? ' next' : '');
      b.setAttribute('aria-label', soon ? 'Test ' + n + ': ' + L.name + ', coming soon' : locked ? 'Test ' + n + ': clearance denied' : 'Test ' + n + ': ' + L.name + (done ? ', passed' : ''));
      if (locked) b.setAttribute('aria-disabled', 'true');
      b.innerHTML = '<span class="tack"></span><span class="num">TEST ' + String(n).padStart(2, '0') + '</span><img alt="" src="' + icons[n] + '">' +
        '<span class="ttl' + (L.name.length > 18 ? ' long' : '') + '">' + L.name + '</span><span class="pct">' + (L.ratingLabel || L.rating) + '% SAFE*</span>' +
        '<span class="best">' + (done ? 'BEST: ' + done.best + (done.best === 1 ? ' DEATH' : ' DEATHS') : 'BEST: --') + '</span>' +
        (soon ? '<span class="st">COMING<br>SOON</span>' : locked ? '<span class="st">CLEARANCE<br>DENIED</span>' : done ? '<span class="st">PASSED*</span>' : '');
      b.addEventListener('click', () => {
        if (locked) { S.sfx('error'); restartAnim(b, 'deny'); setTimeout(() => b.classList.remove('deny'), 320); return; }
        S.sfx('paper'); playLevel(n);
      });
      wrap.appendChild(b);
    });
    // ZONE 5 is announced but not built yet: placeholder cards only (not in DP.levels, so unlocks and stats ignore them)
    const zh5 = document.createElement('div'); zh5.className = 'zonehead';
    zh5.innerHTML = '<span>ZONE 5: COMING SOON</span><i></i>'; wrap.appendChild(zh5);
    for (let k = 0; k < 5; k++) {
      const n = DP.levels.length + 1 + k, b = document.createElement('button');
      b.style.setProperty('--r', ROT[(n - 1) % ROT.length] + 'deg');
      b.className = 'card locked soon'; b.setAttribute('aria-disabled', 'true');
      b.setAttribute('aria-label', 'Test ' + n + ': coming soon');
      b.innerHTML = '<span class="tack"></span><span class="num">TEST ' + n + '</span><img alt="" src="' + (icons[n] || (icons[n] = A.icon(n, 200, 100))) + '">' +
        '<span class="ttl">REDACTED</span><span class="pct">??% SAFE*</span><span class="best">BEST: --</span><span class="st">COMING<br>SOON</span>';
      b.addEventListener('click', () => { S.sfx('error'); restartAnim(b, 'deny'); setTimeout(() => b.classList.remove('deny'), 320); });
      wrap.appendChild(b);
    }
  }

  /* ---------- incident report (real and fake use the same markup) ---------- */
  function reportHTML(r, fake) {
    const barely = r.result.indexOf('BARELY') >= 0;
    return '<div class="rp-head"><span>SAFECO INCIDENT REPORT</span><em>FORM 27-B/' + r.id + '</em></div>' +
      '<div class="rp-body">' +
      '<div class="row"><label>LEVEL</label><span class="val">' + r.id + '. ' + r.name + '</span></div>' +
      '<div class="row"><label>NUMBER OF DEATHS</label><span class="val" data-tick="' + r.deaths + '">0</span></div>' +
      '<div class="row"><label>CAUSE OF MOST DEATHS</label><span class="val">' + r.cause + '</span></div>' +
      '<div class="row"><label>FUNNIEST INCIDENT</label><span class="val">' + r.funniest + '</span></div>' +
      '<div class="checks"><span class="cb on">EXIT LOCATED</span><span class="cb' + (r.deaths ? '' : ' on') + '">DUMMY INTACT</span><span class="cb on">PAPERWORK FILED</span></div>' +
      '<div class="coffee"></div><div class="stampres' + (barely ? ' barely' : '') + '">' + r.result + '</div></div>' +
      '<div class="rp-btns"><button class="stamp yellow" data-act="next">NEXT TEST</button><button class="stamp" data-act="retry">RETRY FOR A BETTER SCORE</button></div>';
  }
  function tick(root) {
    root.querySelectorAll('[data-tick]').forEach((el) => {
      const target = +el.dataset.tick; let v = 0;
      const t = setInterval(() => { v += Math.max(1, Math.ceil(target / 14)); if (v >= target) { v = target; clearInterval(t); } el.textContent = v; }, 45);
      if (!target) el.textContent = '0';
    });
  }
  // the last test: a retirement card with the whole career on it
  function retireHTML(r) {
    const d = store.data, total = d.totalDeaths, hard = Object.keys(d.done).length, playable = DP.levels.filter((L) => !L.soon).length;
    return '<div class="rp-head"><span>SAFECO PERSONNEL FILE</span><em>FORM 00-R</em></div>' +
      '<div class="rp-body">' +
      '<div class="row"><label>EMPLOYEE</label><span class="val">CRASH (UNITS 1&ndash;' + (total + 1) + ')</span></div>' +
      '<div class="row"><label>STATUS</label><span class="val">EMPLOYEE RETIRED</span></div>' +
      '<div class="row"><label>TOTAL DEATHS</label><span class="val mono" data-tick="' + total + '">0</span></div>' +
      '<div class="row"><label>DEATHS THIS TEST</label><span class="val mono" data-tick="' + r.deaths + '">0</span></div>' +
      '<div class="row"><label>TESTS PASSED*</label><span class="val mono">' + hard + ' / ' + playable + '</span></div>' +
      '<div class="row"><label>PENSION</label><span class="val">' + ((DP.levels[r.id - 1] || {}).pension || 'ONE (1) DENTED TROPHY') + '</span></div>' +
      '<div class="coffee"></div><div class="stampres">RETIRED</div></div>' +
      '<div class="rp-btns"><button class="stamp yellow" data-act="next">DASHBOARD</button><button class="stamp" data-act="retry">ONE LAST TIME</button></div>';
  }
  hooks.report = function (r) {
    const card = $('reportCard'), lv = DP.levels[r.id - 1];
    card.innerHTML = lv && lv.retire ? retireHTML(r) : reportHTML(r, false);
    card.classList.remove('slap'); void card.offsetWidth; card.classList.add('slap');
    overlay('report', true); S.sfx('paper'); tick(card);
    setTimeout(() => { S.sfx('stamp'); thump(); }, 850);
    const nx = DP.levels[r.id], more = nx && !nx.soon;
    if (!more && !(lv && lv.retire)) card.querySelector('[data-act=next]').textContent = 'DASHBOARD';
    card.querySelector('[data-act=next]').onclick = () => { overlay('report', false); if (more) playLevel(r.id + 1); else goSelect(); };
    card.querySelector('[data-act=retry]').onclick = () => { overlay('report', false); playLevel(r.id); };
    setTimeout(() => { const b = card.querySelector('[data-act=next]'); if (b) b.focus({ preventScroll: true }); }, 400);
  };

  /* ---------- final screen ---------- */
  const INSULTS = [
    'Shows initiative. Lacks results.', 'Reliably unreliable.', 'A team player, if the team is the floor.', 'Remarkable talent for finding every spike.',
    'Would fall for it again. Has.', 'Persistent, like a stain.', 'Consistently exceeds the cost of replacement parts.', 'Learns from mistakes. Slowly. In bulk.',
    'Great attitude. Terrible survival skills.', 'Brave, which is the polite word for it.', 'Has the aerodynamics of a filing cabinet.', 'Promoted to "Sample".',
  ];
  hooks.finale = function (rep) {
    const d = store.data, total = d.totalDeaths;
    setPlaying(false); body.classList.remove('playing'); UI.mode = 'final';
    G.stop(); fakeReset();
    $('fUnits').textContent = total + 1; $('fTotal').textContent = total; $('fHints').textContent = d.hints;
    $('fRating').textContent = total <= 12 ? 'EXCEEDS EXPECTATIONS (SUSPICIOUS)' : total <= 40 ? 'MEETS EXPECTATIONS (BARELY)' : total <= 90 ? 'NEEDS IMPROVEMENT (URGENTLY)' : 'REPLACEABLE (REPEATEDLY)';
    const ul = $('fInsults'); ul.innerHTML = '';
    for (let i = 0; i < 3; i++) { const li = document.createElement('li'); li.textContent = INSULTS[(total * 5 + i * 4 + rep.deaths) % INSULTS.length]; ul.appendChild(li); }
    const e = document.querySelector('.elev'), nu = e.cloneNode(true); e.replaceWith(nu); // restart the crash animation
    const t = document.querySelector('.tbc'), nt = t.cloneNode(true); t.replaceWith(nt);
    const more = DP.levels.length > 10; $('fZone2').classList.toggle('hidden', !more); $('fZone2').onclick = () => playLevel(11);
    document.querySelector('.tbc').textContent = more ? 'ZONE 2 IS OPEN...' : 'TO BE CONTINUED...';
    showOnly('final'); S.sfx('paper'); setTimeout(() => S.sfx('crash'), 650);
    const rev = document.querySelector('.review'); rev.classList.remove('slap'); void rev.offsetWidth; rev.classList.add('slap');
  };
  $('fSelect').onclick = goSelect;
  $('fRetry').onclick = () => playLevel(10);

  /* ---------- memo, pause, accessibility ---------- */
  let accessBack = 'title';
  function openMemo() {
    if (UI.mode !== 'play' || G.state === 'report') return;
    G.paused = true; G.input.clear();
    $('memoUnit').textContent = store.data.totalDeaths + 1;
    overlay('memo', true); S.sfx('paper');
    setTimeout(() => $('memoYes').focus({ preventScroll: true }), 50);
  }
  function closeMemo() { overlay('memo', false); G.paused = false; G.input.clear(); }
  $('btnEasier').onclick = () => {
    if (G.level && G.level.silent) { store.addHint(); G.hintOn = true; if (G.level.hintFn) G.level.hintFn(G); hooks.easier(false); S.sfx('paper'); return; } // wordless: a pencil outline, no memo
    openMemo();
  };
  $('memoYes').onclick = () => {
    store.addHint(); G.hintOn = true; hooks.hint(G.level.hint); hooks.easier(false); closeMemo();
    if (G.level.hintFn) G.level.hintFn(G);
    DP.announcer.event(G, 'hint');
  };
  $('memoNo').onclick = () => { closeMemo(); hooks.easier(false); DP.announcer.event(G, 'nosorry'); };

  function openPause() {
    if (UI.mode !== 'play' || G.state === 'report' || !G.level) return;
    if (!$('pause').classList.contains('hidden')) return closePause();
    if (!$('memo').classList.contains('hidden') || !$('access').classList.contains('hidden')) return;
    G.paused = true; G.input.clear(); overlay('pause', true); S.sfx('paper');
    setTimeout(() => $('pResume').focus({ preventScroll: true }), 50);
  }
  function closePause() { overlay('pause', false); G.paused = false; G.input.clear(); }
  hooks.pause = function () {
    if (!$('access').classList.contains('hidden')) { closeAccess(); return; }
    if (!$('memo').classList.contains('hidden')) { closeMemo(); return; }
    openPause();
  };
  $('btnPause').onclick = openPause;
  $('pResume').onclick = closePause;
  $('pRestart').onclick = () => { overlay('pause', false); playLevel(G.levelIdx); };
  $('pSelect').onclick = () => { overlay('pause', false); goSelect(); };
  $('pAccess').onclick = () => { accessBack = 'pause'; overlay('pause', false); openAccess(); };
  $('btnMute').onclick = () => hooks.mute();
  document.addEventListener('visibilitychange', () => { if (document.hidden && UI.mode === 'play' && !G.paused) openPause(); });

  function openAccess() {
    $('saveNote').textContent = store.usingMemory() ? 'Note: saving is unavailable here, so progress lasts until you close this tab.' : '';
    applySettings(); overlay('access', true); S.sfx('paper');
    setTimeout(() => $('aBack').focus({ preventScroll: true }), 50);
  }
  function closeAccess() { overlay('access', false); if (accessBack === 'pause') overlay('pause', true); }
  $('bAccess').onclick = () => { accessBack = 'title'; openAccess(); };
  $('aBack').onclick = closeAccess;
  $('oShake').onclick = () => { store.setting('shake', !store.data.settings.shake); applySettings(); S.sfx('click'); };
  $('oFlash').onclick = () => { store.setting('flash', !store.data.settings.flash); applySettings(); S.sfx('click'); };
  $('oSound').onclick = () => hooks.mute();

  /* ---------- title buttons ---------- */
  $('bStart').onclick = () => {
    const d = store.data; let n = 1;
    const open = DP.levels.filter((L) => !L.soon).length; // 'coming soon' tests can't be started
    for (let i = 1; i <= open; i++) { if (!d.done[i]) { n = i; break; } n = i; }
    playLevel(Math.min(n, d.unlocked));
  };
  $('bSelect').onclick = goSelect;
  $('bSound').onclick = () => hooks.mute();
  $('selBack').onclick = goTitle;
  if (DP.admin) { // admin mode ends here: reload without it, and the real saved progress is back
    $('selAdmin').classList.remove('hidden');
    $('selAdmin').onclick = () => { try { sessionStorage.removeItem('dd.admin'); } catch (e) { /* ignore */ } location.href = location.pathname; };
  }
  let shredT = 0;
  $('selReset').onclick = function () {
    if (!shredT) { this.textContent = 'SURE? CLICK AGAIN'; shredT = setTimeout(() => { shredT = 0; this.textContent = 'SHRED RECORDS'; }, 3000); return; }
    clearTimeout(shredT); shredT = 0; this.textContent = 'SHRED RECORDS'; store.reset(); buildCards(); S.sfx('paper');
  };
  stage.addEventListener('click', (e) => {
    const ib = e.target.closest && e.target.closest('.iconbtn, #btnEasier'); if (ib) setTimeout(() => ib.blur(), 0);
    const b = e.target.closest && e.target.closest('.stamp');
    if (b) { S.sfx('stamp'); thump(); }
  });

  /* ---------- fake in-game screens: only ever in-game graphics, never browser dialogs ---------- */
  let fakeTimers = [], fakeKill = null;
  function fakeReset() {
    fakeTimers.forEach((t) => clearInterval(t)); fakeTimers = [];
    ['fkLoading', 'fkComplete', 'fkNotResp'].forEach((id) => $(id).classList.add('hidden'));
    fakeKill = null;
  }
  hooks.fake = function (name, show, opts) {
    if (name === 'reset') return fakeReset();
    if (name === 'loading') {
      const w = $('fkLoading');
      if (!show) { w.classList.add('hidden'); return; }
      w.classList.remove('hidden'); S.sfx('paper');
      let p = 0; $('fkBar').style.width = '0%'; $('fkPct').textContent = '0%';
      const t = setInterval(() => { p = Math.min(99, p + 3 + Math.random() * 2); $('fkBar').style.width = p + '%'; $('fkPct').textContent = (p | 0) + '%'; if (p >= 99) clearInterval(t); }, 70);
      fakeTimers.push(t);
    } else if (name === 'complete') {
      const w = $('fkComplete');
      if (!show) { w.classList.add('hidden'); fakeKill = null; return; }
      const r = G.buildReport();
      w.innerHTML = reportHTML(r, true); w.classList.remove('hidden', 'slap'); void w.offsetWidth; w.classList.add('slap');
      w.style.setProperty('--rest', '-1deg');
      S.sfx('paper'); setTimeout(() => { S.sfx('stamp'); thump(); }, 520); tick(w);
      fakeKill = opts && opts.kill || 'balloon';
      const press = () => { if (G.state === 'play') { w.classList.add('hidden'); G.kill(fakeKill); } };
      w.querySelectorAll('button').forEach((b) => { b.onclick = press; });
    } else if (name === 'notresp') {
      const w = $('fkNotResp');
      if (!show) { w.classList.add('hidden'); return; }
      w.classList.remove('hidden'); S.sfx('error');
    }
  };
  $('fkWait').onclick = () => { S.sfx('click'); DP.announcer.event(G, 'dialog_wait'); };
  $('fkClose').onclick = () => { S.sfx('error'); DP.announcer.event(G, 'dialog_close'); };
  // Enter "confirms" the fake screen, exactly like it would on the real one
  window.addEventListener('keydown', (e) => {
    if (e.code === 'Enter' && !$('fkComplete').classList.contains('hidden') && G.state === 'play' && !G.paused) {
      $('fkComplete').classList.add('hidden'); G.kill(fakeKill || 'balloon');
    }
  });

  /* ---------- touch pads + canvas taps ---------- */
  function hold(btn, name) {
    btn.addEventListener('pointerdown', (e) => {
      e.preventDefault(); if (btn.setPointerCapture) { try { btn.setPointerCapture(e.pointerId); } catch (x) { /* ignore */ } }
      btn.classList.add('down'); G.input.set(name, true); S.init();
    });
    const up = () => { btn.classList.remove('down'); G.input.set(name, false); };
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach((ev) => btn.addEventListener(ev, up));
    btn.addEventListener('contextmenu', (e) => e.preventDefault());
  }
  hold($('tLeft'), 'left'); hold($('tRight'), 'right'); hold($('tJump'), 'jump'); hold($('tGrab'), 'grab');
  window.addEventListener('touchstart', () => { if (!touch) { touch = true; body.classList.add('touch'); layout(); } }, { passive: true, once: true });
  cv.addEventListener('pointerdown', (e) => {
    const r = cv.getBoundingClientRect();
    G.clickAt((e.clientX - r.left) / r.width * 960, (e.clientY - r.top) / r.height * 540);
  });

  /* ---------- title: Crash with a clipboard, quietly hit by something small ---------- */
  const tc = $('titleCrash'), tctx = tc.getContext('2d');
  tc.width = 600; tc.height = 720;
  let titleRaf = 0;
  function drawPot(ctx, x, y, rot) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
    ctx.beginPath(); ctx.moveTo(-22, -16); ctx.lineTo(22, -16); ctx.lineTo(16, 20); ctx.lineTo(-16, 20); ctx.closePath();
    ctx.fillStyle = C.yellow; ctx.fill(); A.ol(ctx, 5); ctx.stroke();
    ctx.fillStyle = C.ink; ctx.fillRect(-23, -22, 46, 9);
    ctx.fillStyle = C.teal; A.ol(ctx, 4);
    [[-12, -40, -0.5], [0, -48, 0], [12, -38, 0.5]].forEach((l) => { ctx.save(); ctx.translate(l[0], -20); ctx.rotate(l[2]); ctx.beginPath(); ctx.ellipse(0, -16, 8, 18, 0, 0, 6.3); ctx.fill(); ctx.stroke(); ctx.restore(); });
    ctx.restore();
  }
  function titleFrame(ts) {
    if (UI.mode !== 'title') { titleRaf = 0; return; }
    titleRaf = requestAnimationFrame(titleFrame);
    const ctx = tctx, t = (ts / 1000) % 7.5, hit = 5.6;
    ctx.clearRect(0, 0, 600, 720);
    // flat floor shadow
    ctx.fillStyle = C.grey; ctx.beginPath(); ctx.ellipse(300, 668, 150, 24, 0, 0, 6.3); ctx.fill();
    let squash = 0, potX = 300, potY = null, rot = 0, local = -1;
    const headTop = 300;
    if (t > hit - 0.55 && t < hit) { const k = (t - (hit - 0.55)) / 0.55; potY = -80 + (headTop - 24 + 80) * k * k; potX = 304; }
    else if (t >= hit && t < hit + 1.3) { local = t - hit; squash = Math.max(0, 0.2 - local * 0.5); potX = 304 + local * 200; potY = headTop - 24 + (-420 * local + 520 * local * local); rot = local * 7; }
    const blink = (ts % 3200) < 140;
    const P = { f: 1, run: 0, face: 'smile', blink: blink, clip: true, shadow: false, sy: 1 - squash, sx: 1 + squash * 0.7, hy: squash * 16, t: ts / 40 };
    ctx.save(); ctx.translate(290, 650); ctx.scale(6.2, 6.2); A.crash(ctx, 0, 0, P); ctx.restore();
    if (potY !== null) drawPot(ctx, potX, potY, rot);
    if (local >= 0 && local < 0.45) { // a few bolts and stars pop out; he keeps smiling
      for (let i = 0; i < 4; i++) {
        const a = -1.2 + i * 0.8, d = 40 + local * 220;
        ctx.save(); ctx.translate(290 + Math.cos(a) * d, headTop + 20 + Math.sin(a) * d * 0.7); ctx.rotate(local * 10 + i);
        ctx.beginPath(); for (let k = 0; k < 8; k++) { const r = k % 2 ? 7 : 16; ctx.lineTo(Math.cos(k * 0.785) * r, Math.sin(k * 0.785) * r); }
        ctx.closePath(); ctx.fillStyle = i % 2 ? C.yellow : C.cream; ctx.fill(); A.ol(ctx, 3.5); ctx.stroke(); ctx.restore();
      }
    }
  }
  function titleLoop() { if (!titleRaf) titleRaf = requestAnimationFrame(titleFrame); }

  /* ---------- boot ---------- */
  function boot() {
    detectTouch();
    document.body.style.setProperty('--paper', 'url(' + A.paperURL() + ')');
    layout(); applySettings(); fakeReset();
    goTitle();
    // the admin page opens a level directly: the URL says which, and the same number is kept for this tab in case a host drops the query
    let want = 0;
    if (DP.admin) {
      const pm = /[?&]play=(\d+)/.exec(location.search);
      try { want = +(pm ? pm[1] : window.sessionStorage.getItem('dd.play')) || 0; window.sessionStorage.removeItem('dd.play'); } catch (e) { want = pm ? +pm[1] : 0; }
    }
    if (want) playLevel(want);
    G.loop();
    if (document.fonts && document.fonts.load) {
      ['40px Anton', '800 18px Nunito', '16px "Special Elite"'].forEach((f) => document.fonts.load(f).catch(() => {}));
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
