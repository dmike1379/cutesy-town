/* Cutesy Town - korean_lessons.js (the Korean School at the Airport: a short Korean lesson every day, and a practice stamp)
   Mike 12/23: encourage her daily Korean. Bite-size lessons in the town's own look, with its own helper, Dubu (a little
   tofu with a leaf on top). The words come from ONE data file, korean_lessons_data.js, so they can be reordered or rewritten
   without touching this code.
   1. The path: each unit is a row of round bubbles (CT.KO_LESSONS.LESSONS_PER_UNIT lessons; the last one reviews the unit).
      A lesson opens once the one before it is done.
   2. A lesson: CT.KO_LESSONS.QUESTIONS questions of 5 kinds: pick the picture for a Korean word (it is read aloud), tap the
      Korean for an English word, match pairs, listen and pick, build a phrase from word tiles. A progress bar across the
      top, a big CHECK button, a green "Great!" or a coral "Not quite" bar, a happy sound. A wrong one comes back once at
      the end. Romanization can be turned off.
   3. The streak: town days in a row with a lesson (or with "I practiced in my other app"), kept on this device.
   4. The practice stamp: the first lesson of the day (or the "other practice" button, honor system) pays CT.KL.PAY credits,
      once a day in total, through the bank like the other jobs (job kschool, stamp h). Mike 12/23: it is a LEARNING stamp,
      outside the daily fun cap (CT.EXTRA_STAMPS in core.js; bank.js leaves those stamps out of CT.DAILY_CREDIT_CAP). If the
      database rules do not know the stamp yet, the pay fails kindly: a friendly line, no error.
   5. The Korean Phrase Booth practices the words of the units she has reached (CT.PHRASES is rebuilt from the data file).
   6. Where: a "Korean School" stand on the Airport's right wall, between the Phrase Booth and the gate to Korea, and a
      "Lessons" button in the booth's window.
   Progress is kept on this device only (localStorage, for her account). No database writes except the bank's own.
   No names, no emails. Logic first (the Node checks load it), the window after. */
(function (G) {
  'use strict';
  var CT = G.CT = G.CT || (typeof require === 'function' ? require('./core.js') : {});
  if (!CT.KO_LESSONS && typeof require === 'function') require('./korean_lessons_data.js');

  // ---------- the numbers (Mike can change them) ----------
  CT.KL = { PAY: 2, JOB: 'kschool', STAMP: 'h', CHOICES: 4, MATCH: 5, NEXT_MS: 0 };
  if (CT.JOBS && !CT.JOBS.some(function (j) { return j.id === CT.KL.JOB; })) {
    // extra: not one of the Airport's 2 job slots (core.js checkJobs), like the Phrase Booth
    CT.JOBS.push({ id: CT.KL.JOB, place: 'airport', name: 'Korean lesson (practice stamp)', pay: CT.KL.PAY, daily: true, state: 'live', stamp: CT.KL.STAMP, learn: true, extra: true });
  }

  // ---------- the data ----------
  function units() { return (CT.KO_LESSONS && CT.KO_LESSONS.units) || []; }
  function per(u) { var un = units()[u]; return (un && un.lessons) || (CT.KO_LESSONS && CT.KO_LESSONS.LESSONS_PER_UNIT) || 4; }
  CT.klLessonsIn = per;
  CT.klUnits = units;
  CT.klWord = function (id) {
    var U = units();
    for (var i = 0; i < U.length; i++) for (var j = 0; j < U[i].words.length; j++) if (U[i].words[j].id === id) return U[i].words[j];
    return null;
  };
  CT.klKey = function (ui, l) { return units()[ui].id + ':' + l; };

  // ---------- progress (one plain object, kept on the device) ----------
  // { done: { 'greet:0': times }, streak: { n, d }, rom: true, best: { key: stars } }
  CT.klBlank = function () { return { done: {}, streak: { n: 0, d: -99 }, rom: true, best: {} }; };
  // the path: every lesson with its state, in the data file's order ('done', 'open' = the next one, 'locked')
  CT.klPath = function (prog) {
    var out = [], open = false, U = units();
    for (var u = 0; u < U.length; u++) for (var l = 0; l < per(u); l++) {
      var k = CT.klKey(u, l), st = prog.done[k] ? 'done' : open ? 'locked' : 'open';
      if (st === 'open') open = true;
      out.push({ u: u, l: l, key: k, state: st });
    }
    return out;
  };
  CT.klCurrent = function (prog) { var p = CT.klPath(prog); for (var i = 0; i < p.length; i++) if (p[i].state === 'open') return p[i]; return null; };
  CT.klCanPlay = function (prog, u, l) { var k = CT.klKey(u, l); return CT.klPath(prog).some(function (s) { return s.key === k && s.state !== 'locked'; }); };
  // the units she has reached: every unit up to the one her next lesson is in (all of them once the path is finished)
  CT.klReached = function (prog) { var c = CT.klCurrent(prog); return units().slice(0, c ? c.u + 1 : units().length); };
  // the streak to show today: it breaks if a whole town day went by with no practice
  CT.klStreak = function (prog, day) { var s = prog.streak || { n: 0, d: -99 }; return s.d === day || s.d === day - 1 ? s.n : 0; };
  CT.klPracticed = function (prog, day) {
    var s = prog.streak || { n: 0, d: -99 };
    if (s.d === day) return s.n;
    prog.streak = { n: s.d === day - 1 ? s.n + 1 : 1, d: day };
    return prog.streak.n;
  };
  CT.klFinish = function (prog, key, day, stars) {
    prog.done[key] = (prog.done[key] || 0) + 1;
    prog.best = prog.best || {}; prog.best[key] = Math.max(prog.best[key] || 0, stars || 0);
    return CT.klPracticed(prog, day);
  };

  // ---------- a lesson: the questions ----------
  function shuffle(a, rnd) { for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(rnd() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function pickOthers(pool, not, n, rnd, same) {
    var out = [], c = shuffle(pool.filter(function (w) { return not.indexOf(w) < 0 && (!same || same(w)); }), rnd);
    for (var i = 0; i < c.length && out.length < n; i++) out.push(c[i]);
    return out;
  }
  // the words a lesson is about: lessons 1 to 3 each take their part of the unit (and 1 or 2 from before), the last one all
  CT.klFocus = function (u, l) {
    var W = units()[u].words, P = per(u);
    if (l >= P - 1 || P < 2) return W.slice();
    var parts = P - 1, chunk = Math.ceil(W.length / parts), a = l * chunk, f = W.slice(a, a + chunk);
    if (a > 0) f = W.slice(Math.max(0, a - 2), a).concat(f);
    if (f.length < 4) f = f.concat(W.filter(function (w) { return f.indexOf(w) < 0; }).slice(0, 4 - f.length));
    return f;
  };
  // the order of question kinds; one of each kind in every lesson, then the mix again
  CT.KL_KINDS = ['pick', 'listen', 'tapko', 'match', 'pick', 'tapko', 'listen', 'build', 'pick', 'listen'];
  CT.klMakeLesson = function (u, l, rnd) {
    rnd = rnd || Math.random;
    var unit = units()[u], W = unit.words, focus = CT.klFocus(u, l), n = (CT.KO_LESSONS && CT.KO_LESSONS.QUESTIONS) || 8, qs = [], used = {};
    var withPic = function (w) { return !!w.pic; };
    var order = shuffle(focus.slice(), rnd), at = 0;
    function nextWord(need) {
      for (var t = 0; t < order.length * 2; t++) {
        var w = order[at++ % order.length];
        if ((!need || need(w)) && (!used[w.id] || t >= order.length)) { used[w.id] = 1; return w; }
      }
      return null;
    }
    for (var i = 0; qs.length < n && i < n * 3; i++) {
      var kind = CT.KL_KINDS[qs.length % CT.KL_KINDS.length], w, opts;
      if (kind === 'pick') {
        var picks = W.filter(withPic);
        w = picks.length >= 3 ? nextWord(withPic) : null;
        if (!w) kind = 'tapko';
        else {
          // the other pictures must look different from the right one
          opts = [w].concat(pickOthers(picks, [w], CT.KL.CHOICES - 1, rnd, function (o) { return o.pic !== w.pic; }));
          qs.push({ t: 'pick', w: w.id, opts: shuffle(opts.map(function (o) { return o.id; }), rnd) }); continue;
        }
      }
      if (kind === 'match') {
        var m = shuffle(focus.slice(), rnd).slice(0, CT.KL.MATCH);
        if (m.length < 3) m = shuffle(W.slice(), rnd).slice(0, CT.KL.MATCH);
        // no two with the same English (then any pairing would be fair, but it confuses)
        var seen = {}; m = m.filter(function (x) { if (seen[x.en]) return false; seen[x.en] = 1; return true; });
        qs.push({ t: 'match', ids: m.map(function (x) { return x.id; }), ko: shuffle(m.map(function (x) { return x.id; }), rnd), en: shuffle(m.map(function (x) { return x.id; }), rnd) }); continue;
      }
      if (kind === 'build') {
        var ph = unit.phrases && unit.phrases.length ? unit.phrases[l % unit.phrases.length] : null;
        if (!ph) { kind = 'tapko'; }
        else {
          // 2 extra tiles that do not belong: English words from other phrases ("What does this mean?"), or the same kind of
          // Korean piece (letters with letters), from this unit first
          var isEn = !!(ph.entiles && ph.entiles.length), mine = isEn ? ph.entiles : ph.tiles;
          var jamo = function (t) { return /^[\u3131-\u318E]+$/.test(t); }, kind0 = jamo(ph.tiles[0]), extra = [];
          var low = function (t) { return String(t).toLowerCase().replace(/[^a-z]/g, ''); }, mineLow = mine.map(low);
          [unit].concat(units().filter(function (x) { return x !== unit; })).forEach(function (un2) {
            var lists = isEn ? un2.phrases.map(function (p2) { return p2.entiles || []; })
              : un2.phrases.map(function (p2) { return p2.tiles; }).concat([un2.words.map(function (y) { return y.ko; })]);
            lists.forEach(function (ts) {
              ts.forEach(function (t) {
                if (extra.length >= 8 || extra.indexOf(t) >= 0 || t.indexOf(' ') >= 0) return;
                if (isEn ? mineLow.indexOf(low(t)) < 0 && extra.map(low).indexOf(low(t)) < 0 : mine.indexOf(t) < 0 && jamo(t) === kind0) extra.push(t);
              });
            });
          });
          var tiles = mine.concat(shuffle(extra, rnd).slice(0, 2));
          qs.push({ t: 'build', en: isEn, p: unit.phrases.indexOf(ph), tiles: shuffle(tiles.map(function (t, k) { return { k: k, t: t }; }), rnd) }); continue;
        }
      }
      // tapko and listen: one word, the right Korean among others
      w = nextWord(); if (!w) break;
      opts = [w].concat(pickOthers(W, [w], CT.KL.CHOICES - 1, rnd, function (o) { return o.ko !== w.ko && o.en !== w.en; }));
      qs.push({ t: kind === 'listen' ? 'listen' : 'tapko', w: w.id, opts: shuffle(opts.map(function (o) { return o.id; }), rnd) });
    }
    return qs;
  };
  // the answer is right? pick/tapko/listen: a word id. build: the list of tile numbers in the order she tapped them.
  CT.klCheck = function (u, q, ans) {
    if (q.t === 'pick' || q.t === 'tapko' || q.t === 'listen') return ans === q.w;
    if (q.t === 'build') {
      var ph = units()[u].phrases[q.p];
      var got = (ans || []).map(function (k) { for (var i = 0; i < q.tiles.length; i++) if (q.tiles[i].k === k) return q.tiles[i].t; return '?'; });
      return got.join(' ') === (q.en ? ph.entiles : ph.tiles).join(' ');
    }
    if (q.t === 'match') return !!ans && ans.length === q.ids.length;
    return false;
  };
  // the right answer in words, for the "Not quite" bar
  CT.klAnswerText = function (u, q, rom) {
    if (q.t === 'build') { var ph = units()[u].phrases[q.p]; return q.en ? ph.entiles.join(' ') + ' (' + ph.tiles.join(' ') + ')' : ph.tiles.join(' ') + (rom ? ' (' + ph.rom + ')' : '') + ' = ' + ph.en; }
    var w = CT.klWord(q.w); return w ? w.ko + (rom ? ' (' + w.rom + ')' : '') + ' = ' + w.en : '';
  };

  // ---------- the Phrase Booth's words: the units she has reached ----------
  // Mike 12/23: the booth offers her current unit's words first (CT.KL.BOOTH_FIRST: Food and drink); the other units she
  // has reached join once she has said each of those right at least once (known = the booth's own counts, sayit.js)
  CT.KL.BOOTH_FIRST = 'food';
  CT.klBoothPhrases = function (prog, known) {
    var out = [], ids = {};
    function add(list) { list.forEach(function (un) { un.words.forEach(function (w) { if (w.booth === false || !w.pic || ids[w.id]) return; ids[w.id] = 1; out.push({ id: w.id, ko: w.ko, rom: w.rom, en: w.en, pic: w.pic, also: w.also, word: w.word }); }); }); }
    var U = units(), first = U.filter(function (un) { return un.id === CT.KL.BOOTH_FIRST; });
    add(first);
    var allKnown = out.length >= 5 && out.every(function (p) { return known && known[p.id] > 0; });
    if (!out.length || allKnown) add(CT.klReached(prog));
    // a round needs 5 phrases and 3 different pictures: borrow from the next units if needed
    for (var i = 0; i < U.length && out.length < 8; i++) add([U[i]]);
    return out;
  };
  CT.klUseBooth = function (prog) { var list = CT.klBoothPhrases(prog, CT.sayitKnown ? CT.sayitKnown() : null); if (list.length >= 5) CT.PHRASES = list; return list; };

  // ---------- the session (one window open at a time) ----------
  // o (from the page): { bank(), uid(), toast(t), cover(on), emit(e), store (localStorage), speak(word, slow) -> true if a sound
  //   played, sound(kind) }
  var O = null;
  var S = CT.klState = { open: false, view: 'path', unit: 0, l: 0, qs: [], at: 0, pick: null, built: [], fb: null, firstTry: 0, wrong: {}, match: null, payMsg: '' };
  CT.klAttach = function (o) { O = o; CT.klUseBooth(CT.klLoad()); if (G.document && !CT.klUi) CT.klUi = buildUi(); };
  function key() { var u = O && O.uid && O.uid(); return 'cutesy_kschool_' + (u && /^[A-Za-z0-9_-]{1,128}$/.test(u) ? u : 'me'); }
  CT.klLoad = function () {
    var p = null; try { p = JSON.parse((O && O.store && O.store.getItem(key())) || 'null'); } catch (e) { p = null; }
    var b = CT.klBlank(); if (!p || typeof p !== 'object') return b;
    return { done: p.done && typeof p.done === 'object' ? p.done : {}, streak: p.streak && typeof p.streak.n === 'number' ? p.streak : b.streak, rom: p.rom !== false, best: p.best || {} };
  };
  function save(p) { try { if (O && O.store) O.store.setItem(key(), JSON.stringify(p)); } catch (e) { /* full */ } }
  function emit(e) { if (O && O.emit) O.emit(e); }
  function draw() { if (CT.klUi) CT.klUi.draw(); }
  function sound(k) { if (O && O.sound) { try { O.sound(k); } catch (e) { /* no sound */ } } }
  CT.klToday = function () { var b = O && O.bank && O.bank(); return b && b.ready ? b.today() : CT.dayIndex(Date.now()); };
  CT.klStampToday = function () { var b = O && O.bank && O.bank(); return !!(b && b.ready && b.paidToday(CT.KL.JOB)); };
  CT.klOpen = function () {
    if (!O) return;
    S.open = true; S.view = 'path'; S.fb = null; S.payMsg = '';
    if (O.cover) O.cover(true);
    emit({ type: 'kl_open' }); draw();
  };
  CT.klClose = function () { if (!S.open) return; S.open = false; if (O && O.cover) O.cover(false); emit({ type: 'kl_close' }); draw(); };
  CT.klToggleRom = function () { var p = CT.klLoad(); p.rom = !p.rom; save(p); draw(); return p.rom; };
  CT.klStart = function (u, l, rnd) {
    var p = CT.klLoad();
    if (u == null) { var c = CT.klCurrent(p) || { u: 0, l: 0 }; u = c.u; l = c.l; }
    if (!CT.klCanPlay(p, u, l)) return false;
    S.view = 'lesson'; S.unit = u; S.l = l; S.qs = CT.klMakeLesson(u, l, rnd); S.at = 0; S.firstTry = 0; S.wrong = {}; S.total = S.qs.length;
    newQ(); emit({ type: 'kl_start', unit: units()[u].id, lesson: l, n: S.qs.length }); draw();
    return true;
  };
  function newQ() {
    S.pick = null; S.built = []; S.fb = null;
    var q = S.qs[S.at];
    S.match = q && q.t === 'match' ? { ko: null, en: null, got: [], miss: 0, bad: null } : null;
    if (q && (q.t === 'pick' || q.t === 'listen' || (q.t === 'build' && q.en))) setTimeout(function () { if (S.open && S.qs[S.at] === q && !S.fb) CT.klHear(false); }, 250);
  }
  CT.klQ = function () { return S.qs[S.at]; };
  CT.klHear = function (slow, id) {
    var q = CT.klQ();
    if (!id && q && q.t === 'build' && q.en && O && O.speak) { var ph0 = units()[S.unit].phrases[q.p], pl = O.speak({ ko: ph0.tiles.join(' ') }, !!slow); emit({ type: 'kl_hear', phrase: q.p, played: pl }); return pl; }
    var w = CT.klWord(id || (q && q.w)); if (!w || !O || !O.speak) return false;
    var played = O.speak({ ko: w.say || w.ko, word: w.word }, !!slow);
    emit({ type: 'kl_hear', id: w.id, played: played }); return played;
  };
  CT.klChoose = function (id) {
    var q = CT.klQ(); if (!q || S.fb) return;
    if (q.t === 'pick' || q.t === 'tapko' || q.t === 'listen') { S.pick = id; if (q.t === 'tapko') CT.klHear(false, id); draw(); }
  };
  CT.klTile = function (k) {
    var q = CT.klQ(); if (!q || q.t !== 'build' || S.fb) return;
    var i = S.built.indexOf(k); if (i >= 0) S.built.splice(i, 1); else S.built.push(k);
    draw();
  };
  // match: tap one Korean and one English; a right pair stays done, a wrong pair shakes
  CT.klMatchTap = function (side, id) {
    var q = CT.klQ(), M = S.match; if (!q || q.t !== 'match' || !M || S.fb || M.got.indexOf(id) >= 0) return;
    M[side] = id; M.bad = null;
    if (side === 'ko') CT.klHear(false, id);
    if (M.ko && M.en) {
      if (M.ko === M.en) { M.got.push(M.ko); sound('tick'); }
      else { M.miss++; M.bad = [M.ko, M.en]; sound('oops'); }
      M.ko = null; M.en = null;
      if (M.got.length === q.ids.length) return finishQ(true, M.miss === 0);
    }
    draw();
  };
  CT.klCanCheck = function () {
    var q = CT.klQ(); if (!q || S.fb) return false;
    if (q.t === 'build') return S.built.length > 0;
    if (q.t === 'match') return false;
    return !!S.pick;
  };
  CT.klDoCheck = function () {
    if (!CT.klCanCheck()) return null;
    var q = CT.klQ(), ok = CT.klCheck(S.unit, q, q.t === 'build' ? S.built : S.pick);
    finishQ(ok, ok && !q.retry);
    return ok;
  };
  function finishQ(ok, first) {
    var q = CT.klQ();
    S.fb = ok ? 'right' : 'wrong';
    if (ok && first) S.firstTry++;
    if (!ok && !q.retry) { var again = JSON.parse(JSON.stringify(q)); again.retry = 1; S.qs.push(again); }     // it comes back once
    sound(ok ? 'yay' : 'oops');
    emit({ type: 'kl_answer', kind: q.t, ok: ok });
    draw();
  }
  CT.klContinue = function () {
    if (!S.fb) return;
    S.at++;
    if (S.at >= S.qs.length) return lessonDone();
    newQ(); draw();
  };
  // the end of a lesson: stars (right the first time), the streak, the practice stamp
  function lessonDone() {
    var p = CT.klLoad(), k = CT.klKey(S.unit, S.l), day = CT.klToday();
    var stars = S.firstTry >= S.total ? 3 : S.firstTry >= Math.ceil(S.total * 0.7) ? 2 : 1;
    S.stars = stars; S.streak = CT.klFinish(p, k, day, stars); save(p);
    CT.klUseBooth(p);
    S.view = 'done'; S.payMsg = '...'; S.fb = null;
    sound('cheer'); emit({ type: 'kl_done', key: k, stars: stars, streak: S.streak, day: day }); draw();
    return CT.klPay('lesson').then(function (m) { S.payMsg = m; draw(); return m; });
  }
  // "I did my other Korean practice today": one tap, honor system, the same stamp (one stamp a day in total)
  CT.klOther = function () {
    var p = CT.klLoad(); S.streak = CT.klPracticed(p, CT.klToday()); save(p);
    emit({ type: 'kl_other' });
    S.payMsg = '...'; draw();
    return CT.klPay('other').then(function (m) { S.payMsg = m; if (S.open) toast(m); draw(); return m; });
  };
  function toast(m) { if (O && O.toast && m) O.toast(m); }
  CT.KL_WORDS = {
    paid: function (n) { return 'Practice stamp! +' + n + ' ' + (CT.CREDIT_WORD || 'credits'); },
    full: function () { return 'Practice stamp! ' + (CT.PURSE_FULL || 'Your purse is full for today!'); },
    already: function () { return 'You already have today\'s practice stamp. Great job!'; },
    offline: function () { return 'Great practice! (The stamp needs the town to be online.)'; },
    error: function () { return 'Great practice! The bank can\'t give practice stamps yet. Keep going!'; }
  };
  CT.klPay = function (why) {
    var b = O && O.bank && O.bank(), W = CT.KL_WORDS;
    if (!b || !b.ready) return Promise.resolve(W.offline());
    if (b.paidToday(CT.KL.JOB)) return Promise.resolve(W.already());
    return b.payJob(CT.KL.JOB).then(function (res) {
      emit({ type: 'kl_stamp', why: why, res: res });
      return res === 'paid' ? W.paid(b.lastAmount) : res === 'full' ? W.full() : res === 'already' ? W.already() : W.error();
    }, function () { return W.error(); });
  };

  // ---------- the stand in the Airport (the right wall, between the Phrase Booth and the gate) ----------
  CT.KSCHOOL = { x: -16.9, z: -2.4, w: 1.4, d: 1.4, ask: { x: -15.2, z: -2.4 }, near: { x: 1.1, z: 0.8 }, away: { x: 2.6, z: 2.0 } };
  if (CT.ROOMS && CT.ROOMS.airport && CT.airportRoomParts) {
    var K = CT.KSCHOOL;
    CT.ROOMS.airport.cols.push([K.x, K.z, K.w, K.d]);
    var parts0 = CT.airportRoomParts;
    CT.airportRoomParts = function () {
      var P = parts0();
      function box(w, h, d, x, y, z, c) { P.push({ k: 'box', w: w, h: h, d: d, x: x, y: y, z: z, c: c }); }
      box(K.w, 1.0, K.d, K.x, 0.5, K.z, '#8fd3c8');                                 // the stand
      box(K.w + 0.16, 0.1, K.d + 0.16, K.x, 1.05, K.z, '#fffaf0');                 // its top
      box(0.7, 0.5, 0.08, K.x + 0.1, 1.35, K.z, '#ffffff');                         // a little lesson board
      P.push({ k: 'wallIn', x: -17.95, z: K.z, w: 2.2, h: 3.0, ry: -Math.PI / 2, c: '#cdeee6' });
      P.push({ k: 'text', t: 'Korean\nSchool', w: 2.2, h: 0.9, x: -17.88, y: 3.7, z: K.z, ry: Math.PI / 2 });
      for (var i = 0; i < 3; i++) P.push({ k: 'ball', d: 0.42, x: -17.55, y: 2.0 + i * 0.5, z: K.z - 0.6 + i * 0.6, c: i === 2 ? '#ffd34d' : '#ffffff', sx: 1, sy: 1, sz: 0.3 });   // path bubbles
      return P;
    };
  }
  function standLocal(x, z) { var r = CT.ROOMS.airport; return { x: x - r.cx - CT.KSCHOOL.ask.x, z: z - r.cz - CT.KSCHOOL.ask.z }; }
  CT.kschoolNear = function (x, z) { var l = standLocal(x, z); return Math.abs(l.x) < CT.KSCHOOL.near.x && Math.abs(l.z) < CT.KSCHOOL.near.z; };
  CT.kschoolAway = function (x, z) { var l = standLocal(x, z); return Math.abs(l.x) > CT.KSCHOOL.away.x || Math.abs(l.z) > CT.KSCHOOL.away.z; };
  CT.NPC_NAMES = CT.NPC_NAMES || {}; CT.NPC_NAMES.kschool = 'Dubu at the Korean School';
  CT.KSCHOOL_TEXT = 'Annyeong! I\'m Dubu. Want to do today\'s little Korean lesson?';
  CT.KSCHOOL_CHOICES = [{ id: 'go', face: '\u{1F4DA}', word: 'Let\'s learn!' }, { id: 'stay', face: '\u2708\uFE0F', word: 'Not now' }];
  var Q = { asking: false, held: false };
  CT.kschoolReset = function () { Q = { asking: false, held: false }; };
  CT.kschoolState = function () { return Q; };
  CT.kschoolTick = function (ctx) {
    var m = ctx.me();
    if (CT.kschoolAway(m.x, m.z)) { if (Q.asking) ctx.hush('kschool'); Q.asking = false; Q.held = false; return; }
    if (Q.asking || Q.held || S.open || (CT.sayitState && CT.sayitState.open) || !CT.kschoolNear(m.x, m.z)) return;
    Q.asking = true;
    ctx.talk('kschool', CT.KSCHOOL_TEXT, CT.KSCHOOL_CHOICES, function (id) { Q.asking = false; Q.held = true; ctx.hush('kschool'); if (id === 'go') CT.klOpen(); }, 'kschool');
  };

  // ---------- Dubu, the helper (drawn here: a little tofu with a leaf on top) ----------
  CT.klDrawDubu = function (g, W, H, mood) {
    var s = Math.min(W, H), cx = W / 2, cy = H * 0.56, w = s * 0.62, h = s * 0.56, r = s * 0.14;
    g.save();
    g.fillStyle = 'rgba(0,0,0,0.12)'; g.beginPath(); g.ellipse(cx, cy + h / 2 + s * 0.04, w * 0.45, s * 0.05, 0, 0, 6.2832); g.fill();
    if (mood === 'cheer') { g.strokeStyle = '#fffaf0'; g.lineWidth = s * 0.07; g.lineCap = 'round'; g.beginPath(); g.moveTo(cx - w / 2, cy); g.lineTo(cx - w * 0.75, cy - h * 0.45); g.moveTo(cx + w / 2, cy); g.lineTo(cx + w * 0.75, cy - h * 0.45); g.stroke(); }
    g.fillStyle = '#fffaf0'; g.strokeStyle = '#e8d9c0'; g.lineWidth = s * 0.02;
    g.beginPath(); g.moveTo(cx - w / 2 + r, cy - h / 2); g.arcTo(cx + w / 2, cy - h / 2, cx + w / 2, cy + h / 2, r); g.arcTo(cx + w / 2, cy + h / 2, cx - w / 2, cy + h / 2, r);
    g.arcTo(cx - w / 2, cy + h / 2, cx - w / 2, cy - h / 2, r); g.arcTo(cx - w / 2, cy - h / 2, cx + w / 2, cy - h / 2, r); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = '#6cc36a'; g.beginPath(); g.ellipse(cx + s * 0.06, cy - h / 2 - s * 0.07, s * 0.09, s * 0.045, -0.6, 0, 6.2832); g.fill();
    g.strokeStyle = '#4c9a4a'; g.lineWidth = s * 0.018; g.beginPath(); g.moveTo(cx, cy - h / 2); g.lineTo(cx + s * 0.02, cy - h / 2 - s * 0.05); g.stroke();
    g.fillStyle = '#3d3350';
    if (mood === 'cheer') { g.lineWidth = s * 0.025; g.strokeStyle = '#3d3350'; [-1, 1].forEach(function (k) { g.beginPath(); g.arc(cx + k * w * 0.2, cy - h * 0.02, s * 0.04, Math.PI * 1.1, Math.PI * 1.9); g.stroke(); }); }
    else [-1, 1].forEach(function (k) { g.beginPath(); g.arc(cx + k * w * 0.2, cy - h * 0.05, s * 0.035, 0, 6.2832); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(cx + k * w * 0.2 + s * 0.012, cy - h * 0.07, s * 0.012, 0, 6.2832); g.fill(); g.fillStyle = '#3d3350'; });
    g.fillStyle = '#ffb3c7'; [-1, 1].forEach(function (k) { g.beginPath(); g.ellipse(cx + k * w * 0.32, cy + h * 0.08, s * 0.05, s * 0.03, 0, 0, 6.2832); g.fill(); });
    g.strokeStyle = '#3d3350'; g.lineWidth = s * 0.022; g.lineCap = 'round'; g.beginPath();
    if (mood === 'think') { g.moveTo(cx - s * 0.04, cy + h * 0.13); g.lineTo(cx + s * 0.04, cy + h * 0.13); }
    else g.arc(cx, cy + h * 0.06, s * (mood === 'cheer' ? 0.07 : 0.05), 0.15 * Math.PI, 0.85 * Math.PI);
    g.stroke();
    g.restore();
  };
  CT.ASK_PICS = CT.ASK_PICS || {};
  CT.ASK_PICS.kschool = function (g, W, H) {
    var sky = g.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, '#cdeee6'); sky.addColorStop(1, '#fdeaf0'); g.fillStyle = sky; g.fillRect(0, 0, W, H);
    CT.klDrawDubu(g, W, H, 'happy');
  };

  // ---------- the window (the page only) ----------
  var CSS = '#klPanel .card.kl{max-width:620px;text-align:center;padding-top:14px}' +
    '.kltop{display:flex;align-items:center;gap:10px;margin:0 52px 8px 0}.klbar{flex:1;height:18px;border-radius:9px;background:#eadff7;overflow:hidden}' +
    '.klbar i{display:block;height:100%;background:linear-gradient(90deg,#7fd1a8,#4fb889);border-radius:9px;transition:width .3s}' +
    '.klchip{font-weight:bold;font-size:17px;white-space:nowrap}.klchip.off{opacity:.45}' +
    '.klunit{margin:14px 0 4px;padding:10px;border-radius:18px;background:#fff;border:3px solid #e6dcf7}.klunit h3{margin:0 0 6px;color:var(--lav)}' +
    '.klpath{display:flex;flex-direction:column;align-items:center;gap:8px}' +
    '.klbub{width:68px;height:68px;border-radius:50%;border:none;font-size:28px;font-weight:bold;cursor:pointer;box-shadow:0 6px 0 rgba(0,0,0,.15);color:#fff}' +
    '.klbub.done{background:#f2c12e}.klbub.open{background:var(--pink);animation:klbob 1.2s ease-in-out infinite}.klbub.locked{background:#d9d3e3;color:#a99fb8;cursor:default}' +
    '@keyframes klbob{0%,100%{transform:translateY(0)}50%{transform:translateY(-6px)}}' +
    '.klq{font-size:20px;font-weight:bold;margin:6px 0 10px}.klko{font-size:44px;font-weight:bold}.klrom{font-size:17px;color:#7a6a8a}' +
    '.klopts{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin:10px 0}.klopt{min-height:64px;font-size:22px;border-radius:16px;border:3px solid #e6dcf7;background:#fff;color:var(--ink);font-weight:bold;cursor:pointer;padding:6px}' +
    '.klopt.pic{font-size:46px}.klopt.sel{border-color:#5aa9e6;background:#e8f4ff}.klopt.got{opacity:.3;cursor:default}.klopt.bad{border-color:#ef8a7a;background:#ffeceb}' +
    '.klopt small{display:block;font-size:14px;color:#7a6a8a;font-weight:normal}.klopt small.kllab{font-size:17px;color:var(--ink);font-weight:bold}' +
    '.klsay{align-items:center;flex-wrap:nowrap}.klbubble{position:relative;display:flex;align-items:center;gap:8px;background:#fff;border:3px solid #e6dcf7;border-radius:18px;padding:8px 14px;text-align:left}' +
    '.klbubble:before{content:"";position:absolute;left:-14px;top:40%;border:7px solid transparent;border-right-color:#e6dcf7}.klbubble .klko{font-size:30px}.klspk.small{width:52px;height:52px;font-size:24px;margin:0}' +
    '.klmatch{display:grid;grid-template-columns:1fr 1fr;gap:10px}.klmatch div{display:flex;flex-direction:column;gap:8px}' +
    '.klline{min-height:58px;border-bottom:3px solid #d8c4f5;display:flex;flex-wrap:wrap;gap:6px;justify-content:center;align-items:center;margin:8px 0;padding:4px}' +
    '.kltile{font-size:22px;padding:8px 14px;border-radius:12px;border:3px solid #d8c4f5;background:#fff;color:var(--ink);font-weight:bold;cursor:pointer;min-height:48px}.kltile.gone{visibility:hidden}' +
    '.klcheck{width:100%;font-size:24px;min-height:62px;margin:10px 0 0}' +
    '.klfb{border-radius:16px;padding:10px 14px;margin-top:10px;font-size:18px;font-weight:bold;text-align:left}.klfb.right{background:#d7f5e3;color:#22764a}.klfb.wrong{background:#ffe2dc;color:#b14a37}' +
    '.klspk{font-size:44px;width:96px;height:96px;border-radius:50%;border:3px solid #c23f86;background:var(--pink);color:#fff;cursor:pointer;margin:4px}' +
    '.kldubu{width:110px;height:100px}.klwin h2{color:var(--pink);font-size:32px}.klstars{font-size:40px;letter-spacing:6px}' +
    '.klconf{position:absolute;inset:0;pointer-events:none;overflow:hidden}.klconf i{position:absolute;top:-10px;width:10px;height:14px;border-radius:3px;animation:klfall 2.4s linear forwards}' +
    '@keyframes klfall{to{transform:translateY(560px) rotate(540deg);opacity:.2}}' +
    '.klrow{display:flex;flex-wrap:wrap;justify-content:center;gap:6px}' +
    '@media (max-height:520px){.klko{font-size:34px}.klopt{min-height:50px;font-size:19px}.klopt.pic{font-size:36px}.klbub{width:56px;height:56px;font-size:22px}.klspk{width:72px;height:72px;font-size:32px}.kldubu{width:80px;height:72px}}';
  function buildUi() {
    var D = G.document;
    if (!D.getElementById('klStyle')) { var st = D.createElement('style'); st.id = 'klStyle'; st.textContent = CSS; D.head.appendChild(st); }
    var wrap = D.createElement('div');
    wrap.id = 'klPanel'; wrap.className = 'panel hidden';
    wrap.innerHTML = '<div class="card kl"><button class="xbtn" type="button" aria-label="Close" id="klX">&#10005;</button><div id="klBody"></div></div>';
    D.body.appendChild(wrap);
    wrap.querySelector('#klX').addEventListener('click', function () { CT.klClose(); });
    function el(tag, cls, text) { var e = D.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; }
    function btn(cls, text, fn, id) { var b = el('button', cls, text); b.type = 'button'; if (id) b.id = id; b.addEventListener('click', function (e) { e.preventDefault(); fn(); }); return b; }
    function dubu(mood) { var c = el('canvas', 'kldubu'); c.width = 220; c.height = 200; try { CT.klDrawDubu(c.getContext('2d'), 220, 200, mood); } catch (e) { /* no canvas */ } return c; }
    function koLine(w, rom, romFirst) { var d = el('div', ''); if (rom && romFirst) d.appendChild(el('div', 'klrom', w.rom)); d.appendChild(el('div', 'klko', w.ko)); if (rom && !romFirst) d.appendChild(el('div', 'klrom', w.rom)); return d; }
    function top(body, p) {
      var t = el('div', 'kltop'), day = CT.klToday(), n = CT.klStreak(p, day);
      if (S.view === 'lesson') { var bar = el('div', 'klbar'), fill = el('i'); fill.style.width = Math.round(100 * S.at / Math.max(1, S.qs.length)) + '%'; bar.appendChild(fill); t.appendChild(bar); }
      else t.appendChild(el('div', 'klchip', 'Korean School'));
      t.appendChild(el('span', 'klchip' + (n ? '' : ' off'), '\u{1F525} ' + n));
      t.appendChild(el('span', 'klchip' + (CT.klStampToday() ? '' : ' off'), CT.klStampToday() ? '\u{1F4EE}\u2714' : '\u{1F4EE}'));
      body.appendChild(t);
    }
    var ui = {
      draw: function () {
        wrap.classList.toggle('hidden', !S.open);
        if (!S.open) return;
        var body = wrap.querySelector('#klBody'), p = CT.klLoad(), rom = p.rom; body.innerHTML = '';
        top(body, p);
        if (S.view === 'path') {
          var head = el('div', 'klrow'); head.appendChild(dubu('happy'));
          var say = el('div', ''); say.style.textAlign = 'left'; say.appendChild(el('p', '', 'One little lesson a day earns your practice stamp!'));
          head.appendChild(say); body.appendChild(head);
          var path = CT.klPath(p), U = units();
          U.forEach(function (un, ui2) {
            var box = el('div', 'klunit'); box.appendChild(el('h3', '', un.icon + ' Unit ' + (ui2 + 1) + ': ' + un.title));
            var col = el('div', 'klpath');
            path.filter(function (s) { return s.u === ui2; }).forEach(function (s) {
              var last = s.l === per(s.u) - 1;
              var b = btn('klbub ' + s.state, s.state === 'done' ? '\u2605' : last ? '\u{1F3C6}' : String(s.l + 1), function () { if (s.state !== 'locked') CT.klStart(s.u, s.l); });
              b.setAttribute('data-key', s.key); b.style.marginLeft = ((s.l % 2 ? 1 : -1) * 40) + 'px';
              if (s.state === 'locked') b.disabled = true;
              col.appendChild(b);
            });
            box.appendChild(col); body.appendChild(box);
          });
          var foot = el('div', 'klrow');
          foot.appendChild(btn('btn ghost', rom ? 'Hide romanization' : 'Show romanization', CT.klToggleRom, 'klRom'));
          var other = btn('btn', CT.klStampToday() ? 'Practice stamp earned today \u2714' : 'I did my other Korean practice today', function () { CT.klOther(); }, 'klOther');
          if (CT.klStampToday()) other.disabled = true;
          foot.appendChild(other);
          body.appendChild(foot);
          if (S.payMsg && S.payMsg !== '...') body.appendChild(el('p', '', S.payMsg));
          var cur = body.querySelector('.klbub.open'); if (cur && cur.scrollIntoView) { try { cur.scrollIntoView({ block: 'center' }); } catch (e) { /* old */ } }
          return;
        }
        if (S.view === 'done') {
          var w = el('div', 'klwin'), conf = el('div', 'klconf');
          ['#e75ea8', '#f2c12e', '#5aa9e6', '#7fd1a8', '#8b5cf6'].forEach(function (c, i) { for (var k = 0; k < 6; k++) { var f = el('i'); f.style.background = c; f.style.left = ((i * 6 + k) * 3.3) + '%'; f.style.animationDelay = (k * 0.15 + i * 0.07) + 's'; conf.appendChild(f); } });
          body.appendChild(conf);
          w.appendChild(dubu('cheer'));
          w.appendChild(el('h2', '', 'Lesson done!'));
          w.appendChild(el('div', 'klstars', '\u2605\u2605\u2605'.slice(0, S.stars) + '\u2606\u2606\u2606'.slice(0, 3 - S.stars)));
          w.appendChild(el('p', '', S.firstTry + ' of ' + S.total + ' right the first time.'));
          w.appendChild(el('p', '', '\u{1F525} ' + S.streak + (S.streak === 1 ? ' day' : ' days in a row') + '!'));
          w.appendChild(el('p', '', S.payMsg === '...' ? 'Checking your practice stamp...' : S.payMsg));
          w.appendChild(btn('btn primary big klcheck', 'CONTINUE', function () { S.view = 'path'; S.payMsg = ''; draw(); }, 'klDoneBtn'));
          body.appendChild(w); return;
        }
        // a question
        var q = CT.klQ(); if (!q) return;
        var u = S.unit, wq = q.w ? CT.klWord(q.w) : null;
        if (q.t === 'pick') {
          body.appendChild(el('div', 'klq', 'Select the correct image'));
          var r1 = el('div', 'klrow'); r1.appendChild(btn('klspk', '\u{1F50A}', function () { CT.klHear(false); }, 'klSpk')); r1.appendChild(koLine(wq, rom, true)); body.appendChild(r1);
          var g1 = el('div', 'klopts'); q.opts.forEach(function (id) { var o = CT.klWord(id), b = btn('klopt pic' + (S.pick === id ? ' sel' : ''), o.pic, function () { CT.klChoose(id); }); b.appendChild(el('small', 'kllab', o.en)); b.setAttribute('data-id', id); g1.appendChild(b); }); body.appendChild(g1);
        } else if (q.t === 'tapko') {
          body.appendChild(el('div', 'klq', 'Tap the Korean for "' + wq.en + '"'));
          if (wq.pic) body.appendChild(el('div', 'klko', wq.pic));
          var g2 = el('div', 'klopts'); q.opts.forEach(function (id) { var o = CT.klWord(id), b = btn('klopt' + (S.pick === id ? ' sel' : ''), o.ko, function () { CT.klChoose(id); }); if (rom) b.appendChild(el('small', '', o.rom)); b.setAttribute('data-id', id); g2.appendChild(b); }); body.appendChild(g2);
        } else if (q.t === 'listen') {
          body.appendChild(el('div', 'klq', 'Tap what you hear'));
          var r3 = el('div', 'klrow'); r3.appendChild(btn('klspk', '\u{1F50A}', function () { CT.klHear(false); }, 'klSpk')); r3.appendChild(btn('klspk', '\u{1F422}', function () { CT.klHear(true); }, 'klSlow')); body.appendChild(r3);
          var g3 = el('div', 'klopts'); q.opts.forEach(function (id) { var o = CT.klWord(id), b = btn('klopt' + (S.pick === id ? ' sel' : ''), o.ko, function () { CT.klChoose(id); }); if (rom) b.appendChild(el('small', '', o.rom)); b.setAttribute('data-id', id); g3.appendChild(b); }); body.appendChild(g3);
        } else if (q.t === 'match') {
          body.appendChild(el('div', 'klq', 'Match the pairs'));
          var M = S.match, grid = el('div', 'klmatch'), L = el('div'), Rt = el('div');
          q.ko.forEach(function (id) { var o = CT.klWord(id), b = btn('klopt' + (M.got.indexOf(id) >= 0 ? ' got' : M.ko === id ? ' sel' : M.bad && M.bad[0] === id ? ' bad' : ''), o.ko, function () { CT.klMatchTap('ko', id); }); if (rom) b.appendChild(el('small', '', o.rom)); b.setAttribute('data-ko', id); L.appendChild(b); });
          q.en.forEach(function (id) { var o = CT.klWord(id), b = btn('klopt' + (M.got.indexOf(id) >= 0 ? ' got' : M.en === id ? ' sel' : M.bad && M.bad[1] === id ? ' bad' : ''), o.en, function () { CT.klMatchTap('en', id); }); b.style.fontSize = '18px'; b.setAttribute('data-en', id); Rt.appendChild(b); });
          grid.appendChild(L); grid.appendChild(Rt); body.appendChild(grid);
        } else if (q.t === 'build') {
          var ph = units()[u].phrases[q.p];
          if (q.en) {
            // "What does this mean?": Dubu says the Korean phrase in a speech bubble; she builds the English from word tiles
            body.appendChild(el('div', 'klq', 'What does this mean?'));
            var say2 = el('div', 'klrow klsay'); say2.appendChild(dubu('happy'));
            var bub = el('div', 'klbubble'); bub.appendChild(btn('klspk small', '\u{1F50A}', function () { CT.klHear(false); }, 'klSpk'));
            var bt = el('div', ''); if (rom) bt.appendChild(el('div', 'klrom', ph.rom)); bt.appendChild(el('div', 'klko', ph.tiles.join(' '))); bub.appendChild(bt);
            say2.appendChild(bub); body.appendChild(say2);
          } else body.appendChild(el('div', 'klq', units()[u].id === 'hangul' ? 'Make the sound: ' + ph.en : 'Say it in Korean: "' + ph.en + '"'));
          var line = el('div', 'klline'), bank = el('div', 'klrow');
          S.built.forEach(function (k) { var t = q.tiles.filter(function (x) { return x.k === k; })[0]; var b = btn('kltile', t.t, function () { CT.klTile(k); }); b.setAttribute('data-k', k); line.appendChild(b); });
          q.tiles.forEach(function (t) { var b = btn('kltile' + (S.built.indexOf(t.k) >= 0 ? ' gone' : ''), t.t, function () { CT.klTile(t.k); }); b.setAttribute('data-k', t.k); bank.appendChild(b); });
          body.appendChild(line); body.appendChild(bank);
          if (rom) body.appendChild(el('div', 'klrom', 'Tap the tiles in order'));
        }
        if (q.retry && !S.fb) body.appendChild(el('div', 'klrom', 'Let\'s try this one again!'));
        if (S.fb) {
          var fb = el('div', 'klfb ' + S.fb);
          fb.appendChild(el('div', '', S.fb === 'right' ? (q.t === 'match' ? '\u2714 All matched!' : '\u2714 Great!') : '\u2716 Not quite. The answer:'));
          if (S.fb === 'wrong') fb.appendChild(el('div', '', CT.klAnswerText(u, q, rom)));
          body.appendChild(fb);
          body.appendChild(btn('btn primary big klcheck', 'CONTINUE', CT.klContinue, 'klGo'));
        } else if (q.t !== 'match') {
          var ck = btn('btn primary big klcheck', 'CHECK', CT.klDoCheck, 'klGo'); if (!CT.klCanCheck()) ck.disabled = true; body.appendChild(ck);
        }
      }
    };
    return ui;
  }

  // ---------- happy sounds (made here, no recordings) ----------
  CT.klSounds = function () {
    var ac = null;
    function ctx() { if (ac) return ac; var A = G.AudioContext || G.webkitAudioContext; if (!A) return null; try { ac = new A(); } catch (e) { ac = null; } return ac; }
    function tone(f, t0, len, type, vol) {
      var a = ctx(); if (!a) return;
      var o = a.createOscillator(), g = a.createGain(), t = a.currentTime + t0;
      o.type = type || 'sine'; o.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol || 0.18, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
      o.connect(g); g.connect(a.destination); o.start(t); o.stop(t + len + 0.05);
    }
    return function (k) {
      if (k === 'yay') { tone(784, 0, 0.18, 'triangle'); tone(1047, 0.1, 0.28, 'triangle'); }
      else if (k === 'tick') tone(880, 0, 0.12, 'triangle', 0.12);
      else if (k === 'oops') tone(262, 0, 0.3, 'sine', 0.12);
      else if (k === 'cheer') { [523, 659, 784, 1047].forEach(function (f, i) { tone(f, i * 0.12, 0.3, 'triangle'); }); }
    };
  };

  // ---------- on the page: attach, the stand's question, the booth's Lessons button ----------
  if (CT.kitOn) CT.kitOn('attach', function (opts, ctx) {
    var dev = CT.sayitDevice ? CT.sayitDevice() : { speak: function () { return false; } };
    CT.klAttach({ bank: opts.bank, uid: opts.uid, toast: opts.toast, emit: opts.emit, cover: opts.cover, store: opts.store, speak: dev.speak, sound: CT.klSounds() });
    // the Phrase Booth practices the units she has reached
    if (CT.sayitOpen && !CT.sayitOpen.__kl) { var so = CT.sayitOpen; CT.sayitOpen = function () { CT.klUseBooth(CT.klLoad()); return so.apply(this, arguments); }; CT.sayitOpen.__kl = 1; }
    CT.kitOn('tick', function () {
      var ui = CT.sayitUi;
      if (ui && !ui.__kl) {
        var d0 = ui.draw; ui.__kl = 1;
        ui.draw = function () {
          d0.apply(this, arguments);
          var foot = G.document && G.document.querySelector('#sayitPanel #sayBody .foot');
          if (foot && !foot.querySelector('#sayLessons')) {
            var b = G.document.createElement('button'); b.type = 'button'; b.id = 'sayLessons'; b.className = 'btn ghost';
            b.innerHTML = '<span class="face">\u{1F3EB}</span><span>Lessons</span>';
            b.addEventListener('click', function (e) { e.preventDefault(); CT.sayitClose(); CT.klOpen(); });
            foot.appendChild(b);
          }
        };
      }
      if (!ctx || !opts.me || !CT.ROOMS || !CT.ROOMS.airport) return;
      var m = opts.me(); if (!m) return;
      if (CT.roomAt && CT.roomAt(m.x, m.z) === CT.ROOMS.airport) CT.kschoolTick(ctx);
      else if (Q.asking) { ctx.hush('kschool'); CT.kschoolReset(); }
    });
    CT.kitOn('reset', function () { CT.klClose(); if (Q.asking && ctx) ctx.hush('kschool'); CT.kschoolReset(); });
  });

  if (typeof module !== 'undefined' && module.exports) module.exports = CT;
})(typeof globalThis !== 'undefined' ? globalThis : this);
