/* store.js — saved progress. localStorage when it works, an in-memory copy when it doesn't. */
(function () {
  'use strict';
  const DP = (window.DP = window.DP || {});
  const KEY = 'dummyproof.save.v1';
  let usingMemory = false;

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
    data: load(),
    usingMemory: () => usingMemory,
    save() {
      try { window.localStorage.setItem(KEY, JSON.stringify(store.data)); } catch (e) { usingMemory = true; }
    },
    addDeath() { store.data.totalDeaths++; store.save(); return store.data.totalDeaths; },
    addHint() { store.data.hints++; store.save(); },
    // Records a finished level: keeps the LOWEST death count and unlocks the next level.
    complete(id, deaths) {
      const d = store.data, cur = d.done[id];
      d.done[id] = { best: cur ? Math.min(cur.best, deaths) : deaths };
      d.unlocked = Math.max(d.unlocked, Math.min((DP.levels && DP.levels.length) || 10, id + 1));
      store.save();
    },
    unlockAll() { store.data.unlocked = (DP.levels && DP.levels.length) || 10; store.save(); },
    reset() {
      const s = store.data.settings;
      store.data = fresh(); store.data.settings = s; store.save();
    },
    setting(k, v) { store.data.settings[k] = v; store.save(); },
  });
})();
