/* store.js — saved progress. localStorage when it works, an in-memory copy when it doesn't. */
(function () {
  'use strict';
  const DP = (window.DP = window.DP || {});
  const KEY = 'dummyproof.save.v1';
  let usingMemory = false;
  // Admin mode (set by the hidden /adminpg page for this browser tab only): every level opens, but nothing is ever written,
  // so the player's real saved progress is untouched and comes straight back when admin mode ends.
  let admin = false;
  try { admin = window.sessionStorage.getItem('dd.admin') === '1'; } catch (e) { admin = false; }
  DP.admin = admin;

  const fresh = () => ({ unlocked: 1, done: {}, totalDeaths: 0, hints: 0, settings: { muted: false, shake: true, flash: true } });

  function load() {
    try {
      const raw = window.localStorage.getItem(KEY);
      if (raw) {
        const o = JSON.parse(raw), f = fresh();
        return Object.assign(f, o, { settings: Object.assign(f.settings, o.settings || {}) });
      }
    } catch (e) { usingMemory = true; }
    return fresh();
  }

  const store = (DP.store = {
    data: (function () { const d = load(); if (admin) d.unlocked = 999; return d; })(),
    usingMemory: () => usingMemory,
    save() {
      if (admin) return;
      try { window.localStorage.setItem(KEY, JSON.stringify(store.data)); } catch (e) { usingMemory = true; }
    },
    addDeath() { store.data.totalDeaths++; store.save(); return store.data.totalDeaths; },
    addHint() { store.data.hints++; store.save(); },
    // Records a finished level: keeps the LOWEST death count and unlocks the next level.
    complete(id, deaths) {
      const d = store.data, cur = d.done[id];
      d.done[id] = { best: cur ? Math.min(cur.best, deaths) : deaths };
      const open = DP.levels ? DP.levels.filter((L) => !L.soon).length : 10; // never unlock a 'coming soon' test
      d.unlocked = Math.max(d.unlocked, Math.min(open, id + 1));
      store.save();
    },
    unlockAll() { store.data.unlocked = (DP.levels && DP.levels.filter((L) => !L.soon).length) || 10; store.save(); },
    reset() {
      const s = store.data.settings;
      store.data = fresh(); store.data.settings = s; store.save();
    },
    setting(k, v) { store.data.settings[k] = v; store.save(); },
  });
})();
