/* announcer.js — the cheerful corporate voice. It remembers how you died, never says the same line twice in a row,
   and escalates when you keep making the same mistake. */
(function () {
  'use strict';
  const DP = (window.DP = window.DP || {});

  // Per-death metadata: report text, comedy weight, and the nouns used for "again?" lines.
  DP.DEATHS = {
    zap: { label: 'Zapped into a skeleton flash', cause: 'Unlicensed contact with a painted door', funny: 6, noun: 'electricity', same: 'the same door' },
    saw: { label: 'Sliced in half, politely', cause: 'Professional disagreement with a circular saw', funny: 8, noun: 'sawblade', same: 'the same saw' },
    pancake: { label: 'Pressed flat for easy filing', cause: 'Compression (two walls, one opinion)', funny: 9, noun: 'compression', same: 'the same walls' },
    cannon: { label: 'Cannon-to-wall delivery', cause: 'Sudden wall', funny: 8, noun: 'wall', same: 'the same wall' },
    crisp: { label: 'Cooked to a cartoon crisp', cause: 'Standing somewhere warm on instruction', funny: 7, noun: 'floor heating', same: 'the same warm floor' },
    gears: { label: 'Chewed down to one shoe', cause: 'Gear-based digestion', funny: 10, noun: 'gearbox', same: 'the same gears' },
    stretch: { label: 'Stretched like toffee', cause: 'Overextension on a spring-loaded NEXT button', funny: 9, noun: 'spring', same: 'the same spring' },
    fall: { label: 'Dropped from a great height', cause: 'Gravity (unlicensed)', funny: 5, noun: 'gravity', same: 'the same drop' },
    balloon: { label: 'Popped like a balloon', cause: 'Over-inflation by corporate optimism', funny: 10, noun: 'inflation', same: 'the same button' },
    fan: { label: 'Shredded by a ceiling fan', cause: 'Air conditioning', funny: 9, noun: 'fan', same: 'the same fan' },
    spikes: { label: 'Perforated for airflow', cause: 'Unplanned vent-hole installation', funny: 6, noun: 'spikes', same: 'the same spikes' },
    cork: { label: 'Head popped off like a cork', cause: 'Premature head removal', funny: 9, noun: 'ceiling', same: 'the same ceiling' },
  };

  const DEATH_LINES = {
    zap: ['Please do not touch the electrical components. That includes the room.', 'Skeleton flash logged. You look very efficient in X-ray.', 'That door was a painting. We apologise for the realism.', 'Zapped. We prefer the word "energised".'],
    saw: ['Sliced in half. Both halves are now separate employees.', 'A clean cut. Our compliments to the blade.', 'Sawblade. Bold.', 'We will count that as two dummies. Billing will follow.'],
    pancake: ['Flattened for easier storage.', 'Paper-thin. Very on brand.', 'Compression noted. Filing you under P, for pancake.', 'A fine way to save floor space.'],
    cannon: ['Wall located. The wall wins again.', 'Impact velocity: enthusiastic.', 'You were told to remain still. We are not angry. We are a corporation.', 'Cannon-to-wall delivery completed ahead of schedule.'],
    crisp: ['Warm, isn\'t it? It is meant to be.', 'Well done. Medium-crispy.', 'The safe zone is safe in the sense that we say it is.', 'Smells like quarterly results.'],
    gears: ['Only a shoe remains. We will return it to the family.', 'Gears are not a food group.', 'Chewed. Please swallow your feelings.', 'You reached the end of the belt. The gears reached the middle of you.'],
    stretch: ['Stretching is important. You overdid it.', 'Overextended. Like our budget.', 'Springs one, dummy nil.', 'You were briefly very tall. We took a photo.'],
    fall: ['Gravity. Still undefeated.', 'The floor was a long way down. It stayed there.', 'Please do not fall. We say that with love.', 'Dropped from a great height. Landed with great enthusiasm.'],
    balloon: ['You have been inflated beyond capacity. Welcome to management.', 'Popped. The confetti was unbudgeted.', 'Please deflate responsibly.', 'That button was happy for you. It lied.'],
    fan: ['Shredded. Very hygienic.', 'The fan is working as designed.', 'Ventilation: excellent. Dummy: less so.', 'We admire the commitment. And the confetti.'],
    spikes: ['Perforated for airflow.', 'Spikes. A surprise to no one but you.', 'Pointy things are pointy. Noted.', 'That tile was fine until you landed on it.'],
    cork: ['Head removal performed. No extra charge.', 'Pop! We chuckled. Internally.', 'Your head left early. Marking you absent.', 'A ceiling is just a floor that gave up.'],
  };
  DP.DEATH_LINES = DEATH_LINES;
  const REPEAT2 = ['{Noun} again? Bold.', 'Back for more {noun}. We love the loyalty.', '{Same} Different dummy, same result.'];
  const REPEAT3 = ['{Ord} time into {same}. We admire the commitment.', 'That is {n} deaths by {noun}. Impressive consistency.', 'At this point {same} considers you a regular.'];
  const MILESTONE = ['{count} replacements on one test. Procurement has started asking questions.', 'Replacement count: {total}. We are running out of names for them.', '{count} on this test alone. The test is, we stress, fine.', 'Please stop naming them. It makes the paperwork worse.'];
  const SAMESPOT = ['Same spot. Different dummy. Same result.', 'You are wearing a groove in that spot.', 'We have placed a small memorial there. It is a sticker.'];
  const PASS = ['Test passed. Statistically.', 'Well done. We will tell your replacements.', 'You completed the test. We are as surprised as you.', 'Another test survived. The paperwork thanks you.'];
  const FLAWLESS = ['Flawless. We are suspicious.', 'That was luck. We have logged it as luck.', 'No incidents? Our forms require at least one.', 'Zero replacements. Our forecasts are in tears.'];
  const BARELY = ['Passed, barely. The paperwork is also barely.', 'Congratulations on surviving a test you personally caused.', 'A pass is a pass. Even a wet one.'];
  // deaths within a few steps of the door (levels set doorX): the cruellest pool
  const ALMOST = ['Almost. We love \'almost\'.', 'So close. We could almost hear you relax.', 'The door was right there. It watched.', 'That was a very nice approach. Then it stopped being nice.', 'Three steps from the exit. A personal best, for the wrong reason.', 'Never relax near a door. It is in the manual. In the footnote.'];
  DP.ALMOST = ALMOST;
  // hidden traps (a death with info.hidden): the first time at a spot, and the times you came back to the same spot
  const HIDDEN = ['That one was not on the map. It never is.', 'A hidden hazard. We prefer the word "unlisted".', 'You did not see it. That is the point of "hidden".', 'The floor was fine. Until it was not. That is also the floor\'s policy.', 'Remember this spot. We certainly will.'];
  const REMEMBER = ['You remembered the spot. Good. Now remember what happens there.', 'Same place. Same floor. Same you, slightly flatter.', 'You are building a mental map of where it hurts. We call that training.', 'That spot has missed you.', 'A memory like that is worth framing. We will frame it.'];
  DP.HIDDEN = HIDDEN; DP.REMEMBER = REMEMBER;
  const GLOBAL = {
    sacrifice: ['Self-sacrifice noted. Not rewarded.', 'Thank you for your contribution. It will be returned to you in pieces.', 'Your leftovers are being very helpful. You are not.'],
    hint: ['Hint issued. Please try not to cry on it.', 'A hint has been added to your permanent record.'],
    sorry: ['Apology accepted. Not forgiven.'],
    nosorry: ['Suffering approved. Enjoy.'],
  };

  let last = '', timers = [];
  const bags = {};
  const ORD = ['zeroth', 'first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth'];
  const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  const ordOf = (n) => ORD[n] || n + 'th';

  // Shuffle bag: every line is used once before any repeats, and never twice in a row.
  function pick(key, arr) {
    if (!arr || !arr.length) return '';
    let b = bags[key];
    if (!b || !b.length) {
      b = arr.slice();
      for (let i = b.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; const t = b[i]; b[i] = b[j]; b[j] = t; }
      bags[key] = b;
    }
    let line = b.pop();
    if (line === last && b.length) { const alt = b.pop(); b.unshift(line); line = alt; }
    return line;
  }
  function fmt(s, v) {
    return s.replace(/\{(\w+)\}/g, (m, k) => (v[k] != null ? v[k] : m));
  }
  function say(text) {
    if (!text) return;
    if (DP.game && DP.game.level && DP.game.level.silent) return; // the silent level says nothing, ever
    if (text === last) return;
    last = text;
    DP.hooks.subtitle(text);
  }

  const A = (DP.announcer = {
    say: say,
    clear() { timers.forEach(clearTimeout); timers = []; },
    later(text, sec) { timers.push(setTimeout(() => say(text), sec * 1000)); },

    levelStart(G) {
      A.clear();
      const L = G.level, intro = L.intro || [];
      if (intro[0]) say(intro[0]);
      if (intro[1]) A.later(intro[1], 5.2);
    },

    onDeath(G, type, d) {
      A.clear();
      const L = G.level, log = G.deathLog, n = log.length, meta = DP.DEATHS[type];
      let streak = 0;
      for (let i = log.length - 1; i >= 0 && log[i].type === type; i--) streak++;
      const same = log.filter((x) => x.type === type).length;
      const v = { noun: meta.noun, Noun: cap(meta.noun), same: meta.same, Same: cap(meta.same), n: same, Ord: cap(ordOf(same)), ord: ordOf(same), count: n, total: DP.store.data.totalDeaths };
      const prev = log[n - 2];
      let line = '';
      const own = L.lines && L.lines['death_' + type];
      const hid = d.info && d.info.hidden, again = log.slice(0, -1).some((x) => Math.abs(x.x - d.x) < 90 && Math.abs(x.y - d.y) < 130);
      if (streak >= 3) line = fmt(pick('r3', REPEAT3), v);
      else if (hid && Math.random() < (again ? 0.7 : 0.9)) line = again ? pick('rem' + G.levelIdx, (L.lines && L.lines.remember) || REMEMBER) : pick('hid' + G.levelIdx + hid, (L.lines && (L.lines['hidden_' + hid] || L.lines.hidden)) || HIDDEN);
      else if (streak === 2 && n > 1) line = fmt(pick('r2', REPEAT2), v);
      else if (prev && Math.abs(prev.x - d.x) < 70 && n >= 3 && prev.type !== type && Math.random() < 0.6) line = pick('spot', SAMESPOT);
      else if (L.doorX && Math.abs(d.x - L.doorX) < (L.doorR || 150) && Math.random() < 0.5) line = pick('almost', ALMOST);
      else if (n % 5 === 0) line = fmt(pick('mile', MILESTONE), v);
      else if (own && (n === 1 || Math.random() < 0.55)) line = pick('own' + G.levelIdx + type, own);
      else line = pick('d' + type, DEATH_LINES[type]);
      say(line);
    },

    onComplete(G, rep) {
      A.clear();
      const L = G.level;
      let pool;
      if (rep.deaths === 0) pool = FLAWLESS; else if (rep.deaths >= 8) pool = BARELY; else pool = PASS;
      const own = L.lines && L.lines.complete;
      say(own && Math.random() < 0.6 ? pick('c' + G.levelIdx, own) : pick('pass' + (rep.deaths === 0 ? 'f' : rep.deaths >= 8 ? 'b' : 'p'), pool));
    },

    event(G, key, args) {
      const L = G.level;
      const arr = (L && L.lines && L.lines[key]) || GLOBAL[key];
      if (arr) say(fmt(pick('e' + (L ? G.levelIdx : 0) + key, arr), args || {}));
    },
  });
})();
