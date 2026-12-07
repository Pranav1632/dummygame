/* announcer.js — the voice on the intercom: one tired office worker. It remembers how you died, never says the same line twice in a row,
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
    zap: ['Don\'t touch the electrical stuff. The room too.', 'Skeleton flash. You look great in X-ray.', 'That door was a painting. Sorry.', 'Zapped. We say "energised".'],
    saw: ['Sliced in half. Two employees now.', 'Clean cut. Compliments to the blade.', 'Sawblade. Bold.', 'That counts as two dummies. Billing follows.'],
    pancake: ['Flattened. Easier to store.', 'Paper-thin. Very on brand.', 'Filing you under P. For pancake.', 'Saves floor space. Nice.'],
    cannon: ['Wall found. Wall wins again.', 'Impact speed: enthusiastic.', 'Told you to stay still. Not angry. Corporation.', 'Cannon-to-wall delivery. Ahead of schedule.'],
    crisp: ['Warm, right? It\'s supposed to be.', 'Well done. Medium-crispy.', 'Safe zone. Safe because we say.', 'Smells like quarterly results.'],
    gears: ['Only a shoe left. Returning it.', 'Gears aren\'t a food group.', 'Chewed. Swallow your feelings.', 'Reached the belt end. Gears reached you.'],
    stretch: ['Stretching is good. You overdid it.', 'Overextended. Like our budget.', 'Springs one, dummy nil.', 'You were tall for a second. Nice photo.'],
    fall: ['Gravity. Still undefeated.', 'Long way down. It stayed there.', 'Please don\'t fall. Said with love.', 'Dropped high. Landed with enthusiasm.'],
    balloon: ['Inflated beyond capacity. Welcome to management.', 'Popped. Confetti wasn\'t budgeted.', 'Deflate responsibly next time.', 'That button was happy for you. Lied.'],
    fan: ['Shredded. Very hygienic.', 'Fan\'s doing its job.', 'Great ventilation. Less great dummy.', 'Love the commitment. And the confetti.'],
    spikes: ['Perforated for airflow.', 'Spikes. Surprise to nobody but you.', 'Pointy things are pointy. Noted.', 'That tile was fine until you landed.'],
    cork: ['Head off. No extra charge.', 'Pop! I chuckled. Internally.', 'Your head left early. Marking absent.', 'A ceiling\'s a floor that gave up.'],
  };
  DP.DEATH_LINES = DEATH_LINES;
  const REPEAT2 = ['{Noun} again? Bold.', 'Back for more {noun}. Love the loyalty.', 'Different dummy, {same}. Same result.'];
  const REPEAT3 = ['{Ord} time. Really?', 'That\'s {n} deaths by {noun}. Consistent, at least.', '{Same} thinks you\'re a regular.'];
  const MILESTONE = ['{count} dummies on one test. Procurement\'s asking.', '{total} replacements total. Running out of names.', '{count} on this test. The test is fine.', 'Stop naming them. It complicates the paperwork.'];
  const SAMESPOT = ['Same spot. Different dummy. Same result.', 'You\'re wearing a groove there.', 'We put a little sticker memorial there.'];
  const PASS = ['Passed. Statistically.', 'Well done. Tell your replacements.', 'You did it. Surprised us too.', 'Another one survived. Paperwork thanks you.'];
  const FLAWLESS = ['Flawless. I\'m suspicious.', 'That was luck. Logging it as luck.', 'No incidents? Our forms need one.', 'Zero replacements. Forecasts in tears.'];
  const BARELY = ['Passed, barely. So is the paperwork.', 'You survived a test you caused.', 'A pass is a pass. Even a wet one.'];
  // deaths within a few steps of the door (levels set doorX): the cruellest pool
  const ALMOST = ['Almost. We love "almost".', 'So close. Could\'ve heard you relax.', 'The door was right there. Watching.', 'Great approach. Then it wasn\'t.', 'Three steps away. Personal best. Wrong reason.', 'Never relax near a door. Footnote.'];
  DP.ALMOST = ALMOST;
  // hidden traps (a death with info.hidden): the first time at a spot, and the times you came back to the same spot
  const HIDDEN = ['That one wasn\'t on the map.', 'Unlisted hazard. Sorry about that.', 'You didn\'t see it. That\'s the point.', 'Floor was fine. Until it wasn\'t.', 'Remember this spot. I will.'];
  const REMEMBER = ['You remembered the spot. Remember the rest.', 'Same floor. Same you. Flatter.', 'Building a map of where it hurts.', 'That spot missed you.', 'Worth framing. I\'ll frame it.'];
  DP.HIDDEN = HIDDEN; DP.REMEMBER = REMEMBER;
  const GLOBAL = {
    sacrifice: ['Sacrifice noted. Not rewarded.', 'Thanks for contributing. Returned in pieces.', 'Your leftovers help more than you.'],
    hint: ['Hint issued. Please don\'t cry on it.', 'Hint added to your permanent record.'],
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
