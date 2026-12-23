/* Cutesy Town - sayit.js (the Korean Phrase Booth at the Airport: hear it, say it, get paid)
   Mike 12/22: use the free Google tools already on her Android phone for Korean practice. Built for that phone first; other
   tablets must simply not break.
   1. The booth stands by Gate 1 inside the Airport (the bag-finding game with the girl from Korea stays as it is).
   2. CT.PHRASES: ONE plain list. Each phrase: id, ko (Hangul), rom (romanization), en (English), pic (a picture: an emoji),
      also (other ways the phone may write what it heard, like the digit for a number), word (a CT.KO_WORDS id when the town
      already has a recorded clip for it). NOT YET CHECKED by a Korean speaker, like the town's other Korean words.
   3. Hear it: the big speaker button plays the clip if the town has one, else the tablet's Korean voice (ko-KR). The turtle
      plays it slow.
   4. Say it: the big mic button asks the phone's own speech recognition (ko-KR) what she said, and compares it loosely with the
      phrase (no spaces or marks; the Hangul, a listed other way, or a close match; any of the phone's top guesses counts).
      "You said it!" with a cheer, or "Almost! Listen again" with the speaker glowing. After 3 tries: "Let's try another".
   5. No speech recognition, or the mic was refused: the mic hides and it becomes listen and tap (hear it, tap the right picture
      of 3). No error on screen.
   6. Pay: a round = 5 phrases said right (or tapped right). A round pays CT.SAYIT.PAY credits, at most CT.SAYIT.PER_DAY rounds a
      day, through the bank like the other learning games (job sayit1, stamp p; Mike 12/22: 1 paying round a day). Mike 12/23: a LEARNING stamp, pays 2, outside the town's
      daily most of 5 (CT.EXTRA_STAMPS): it pays even when the fun jobs are done for the day, and never counts toward them.
   7. Look it up: each phrase opens Google Translate (Korean to English) in a new tab; on Android it opens the Translate app,
      where she can star it.
   8. My phrases: which phrases she has said right, kept on this tablet for her account only.
   No database writes except the bank's own. No names, no emails. Logic first (the Node checks load it), the booth window after. */
(function (G) {
  'use strict';
  var CT = G.CT = G.CT || (typeof require === 'function' ? require('./core.js') : {});

  // ---------- the numbers (Mike can change them) ----------
  CT.SAYIT = { PAY: 2, PER_DAY: 1, ROUND: 5, TRIES: 3, RATE: 0.85, SLOW: 0.5, CLIP_SLOW: 0.7, NEXT_MS: 1600 };
  if (CT.JOBS && !CT.JOBS.some(function (j) { return j.id === 'sayit1'; })) {
    // extra: the booth's rounds are not one of the Airport's 2 job slots (core.js checkJobs)
    CT.JOBS.push({ id: 'sayit1', place: 'airport', name: 'Say it back (round 1)', pay: CT.SAYIT.PAY, daily: true, state: 'live', stamp: 'p', learn: true, extra: true });
  }

  // ---------- the phrases: one plain list ----------
  CT.PHRASES = [
    // the words the town already uses (the bag game and its recordings)
    { id: 'hello', ko: '\uC548\uB155', rom: 'annyeong', en: 'Hi', pic: '\u{1F44B}', word: 'hello' },
    { id: 'thanks', ko: '\uAC10\uC0AC\uD569\uB2C8\uB2E4', rom: 'gamsahamnida', en: 'Thank you', pic: '\u{1F496}', word: 'thanks' },
    { id: 'red', ko: '\uBE68\uAC04\uC0C9', rom: 'ppalgansaek', en: 'Red', pic: '\u{1F534}', word: 'red', also: ['\uBE68\uAC15', '\uBE68\uAC04 \uC0C9'] },
    { id: 'blue', ko: '\uD30C\uB780\uC0C9', rom: 'paransaek', en: 'Blue', pic: '\u{1F535}', word: 'blue', also: ['\uD30C\uB791', '\uD30C\uB780 \uC0C9'] },
    { id: 'yellow', ko: '\uB178\uB780\uC0C9', rom: 'noransaek', en: 'Yellow', pic: '\u{1F7E1}', word: 'yellow', also: ['\uB178\uB791', '\uB178\uB780 \uC0C9'] },
    { id: 'big', ko: '\uD06C\uB2E4', rom: 'keuda', en: 'Big', pic: '\u{1F418}', word: 'big', also: ['\uCEE4', '\uCEE4\uC694'] },
    { id: 'small', ko: '\uC791\uB2E4', rom: 'jakda', en: 'Small', pic: '\u{1F42D}', word: 'small', also: ['\uC791\uC544', '\uC791\uC544\uC694'] },
    { id: 'star', ko: '\uBCC4', rom: 'byeol', en: 'Star', pic: '\u2B50', word: 'star' },
    { id: 'flower', ko: '\uAF43', rom: 'kkot', en: 'Flower', pic: '\u{1F338}', word: 'flower', also: ['\uAF3F', '\uAF33'] },
    { id: 'bag', ko: '\uAC00\uBC29', rom: 'gabang', en: 'Bag', pic: '\u{1F392}', word: 'bag' },
    { id: 'on_top', ko: '\uC704', rom: 'wi', en: 'On top', pic: '\u2B06\uFE0F', word: 'on_top' },
    { id: 'under', ko: '\uC544\uB798', rom: 'arae', en: 'Under', pic: '\u2B07\uFE0F', word: 'under' },
    { id: 'next_to', ko: '\uC606', rom: 'yeop', en: 'Next to', pic: '\u2194\uFE0F', word: 'next_to' },
    // short phrases for a trip
    { id: 'hello2', ko: '\uC548\uB155\uD558\uC138\uC694', rom: 'annyeonghaseyo', en: 'Hello', pic: '\u{1F60A}' },
    { id: 'thanks2', ko: '\uACE0\uB9C8\uC6CC\uC694', rom: 'gomawoyo', en: 'Thanks', pic: '\u{1F64F}' },
    { id: 'yes', ko: '\uB124', rom: 'ne', en: 'Yes', pic: '\u{1F44D}', also: ['\uC608', '\uB0B4'] },
    { id: 'no', ko: '\uC544\uB2C8\uC694', rom: 'aniyo', en: 'No', pic: '\u{1F645}', also: ['\uC544\uB2C8\uC624', '\uC544\uB2C8\uC5D0\uC694'] },
    { id: 'sorry', ko: '\uBBF8\uC548\uD574\uC694', rom: 'mianhaeyo', en: 'I\'m sorry', pic: '\u{1F97A}', also: ['\uC8C4\uC1A1\uD569\uB2C8\uB2E4'] },
    { id: 'yummy', ko: '\uB9DB\uC788\uC5B4\uC694', rom: 'masisseoyo', en: 'Delicious!', pic: '\u{1F60B}', also: ['\uB9DB\uC788\uB2E4', '\uB9DB\uC788\uC5B4'] },
    { id: 'bathroom', ko: '\uD654\uC7A5\uC2E4\uC774 \uC5B4\uB514\uC608\uC694', rom: 'hwajangsiri eodiyeyo?', en: 'Where is the bathroom?', pic: '\u{1F6BB}', also: ['\uD654\uC7A5\uC2E4 \uC5B4\uB514\uC608\uC694', '\uD654\uC7A5\uC2E4\uC774 \uC5B4\uB514\uC5D0\uC694'] },
    { id: 'howmuch', ko: '\uC5BC\uB9C8\uC608\uC694', rom: 'eolmayeyo?', en: 'How much is it?', pic: '\u{1F4B0}', also: ['\uC5BC\uB9C8\uC5D0\uC694'] },
    { id: 'bye', ko: '\uC548\uB155\uD788 \uAC00\uC138\uC694', rom: 'annyeonghi gaseyo', en: 'Goodbye', pic: '\u{1F64B}', also: ['\uC548\uB155\uD788 \uACC4\uC138\uC694'] },
    // colors 1 to 5 (red, blue and yellow are above)
    { id: 'green', ko: '\uCD08\uB85D\uC0C9', rom: 'choroksaek', en: 'Green', pic: '\u{1F7E2}', also: ['\uCD08\uB85D', '\uCD08\uB85D \uC0C9'] },
    { id: 'white', ko: '\uD558\uC580\uC0C9', rom: 'hayansaek', en: 'White', pic: '\u26AA', also: ['\uD558\uC591', '\uD770\uC0C9'] },
    // numbers 1 to 10 (Korean counting words; the phone may write the digit)
    { id: 'n1', ko: '\uD558\uB098', rom: 'hana', en: 'One', pic: '1\uFE0F\u20E3', also: ['1', '\uC77C'] },
    { id: 'n2', ko: '\uB458', rom: 'dul', en: 'Two', pic: '2\uFE0F\u20E3', also: ['2', '\uC774', '\uB450'] },
    { id: 'n3', ko: '\uC14B', rom: 'set', en: 'Three', pic: '3\uFE0F\u20E3', also: ['3', '\uC0BC', '\uC138'] },
    { id: 'n4', ko: '\uB137', rom: 'net', en: 'Four', pic: '4\uFE0F\u20E3', also: ['4', '\uC0AC', '\uB124'] },
    { id: 'n5', ko: '\uB2E4\uC12F', rom: 'daseot', en: 'Five', pic: '5\uFE0F\u20E3', also: ['5', '\uC624'] },
    { id: 'n6', ko: '\uC5EC\uC12F', rom: 'yeoseot', en: 'Six', pic: '6\uFE0F\u20E3', also: ['6', '\uC721'] },
    { id: 'n7', ko: '\uC77C\uACF1', rom: 'ilgop', en: 'Seven', pic: '7\uFE0F\u20E3', also: ['7', '\uCE60'] },
    { id: 'n8', ko: '\uC5EC\uB35F', rom: 'yeodeol', en: 'Eight', pic: '8\uFE0F\u20E3', also: ['8', '\uD314', '\uC5EC\uB35C'] },
    { id: 'n9', ko: '\uC544\uD649', rom: 'ahop', en: 'Nine', pic: '9\uFE0F\u20E3', also: ['9', '\uAD6C'] },
    { id: 'n10', ko: '\uC5F4', rom: 'yeol', en: 'Ten', pic: '\u{1F51F}', also: ['10', '\uC2ED'] }
  ];
  CT.phraseById = function (id) { for (var i = 0; i < CT.PHRASES.length; i++) if (CT.PHRASES[i].id === id) return CT.PHRASES[i]; return null; };
  CT.lookUpUrl = function (p) { return 'https://translate.google.com/?sl=ko&tl=en&text=' + encodeURIComponent(p.ko) + '&op=translate'; };

  // ---------- did she say it? (loose: no spaces or marks; the Hangul, another listed way, or close enough) ----------
  function norm(s) { s = String(s || ''); if (s.normalize) s = s.normalize('NFC'); return s.replace(/[\s.,!?~'"\u00B7\u2026\u3002\uFF01\uFF1F-]/g, '').toLowerCase(); }
  function dist(a, b) {
    var m = a.length, n = b.length, d = [], i, j;
    for (i = 0; i <= m; i++) { d[i] = [i]; }
    for (j = 0; j <= n; j++) d[0][j] = j;
    for (i = 1; i <= m; i++) for (j = 1; j <= n; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    return d[m][n];
  }
  CT.sayitNorm = norm;
  // heard: the phone's guesses, best first. true = she said it.
  CT.sayitMatch = function (p, heard) {
    var ok = [p.ko].concat(p.also || []).map(norm);
    return (heard || []).some(function (h) {
      h = norm(h); if (!h) return false;
      if (ok.indexOf(h) >= 0) return true;
      var t = ok[0];
      if (t.length >= 2 && h.indexOf(t) >= 0 && h.length <= t.length + 3) return true;     // "\uC548\uB155\uD558\uC138\uC694 \uCE5C\uAD6C": she said it, and a bit more
      if (t.length >= 4) return dist(h, t) <= Math.floor(t.length / 4);                     // a long phrase: one sound off in every 4 is fine
      return false;
    });
  };

  // ---------- a round: 5 phrases, the ones she does not know yet first ----------
  CT.sayitPick = function (known, rnd) {
    rnd = rnd || Math.random;
    var all = CT.PHRASES.slice(), out = [];
    for (var i = all.length - 1; i > 0; i--) { var j = Math.floor(rnd() * (i + 1)), t = all[i]; all[i] = all[j]; all[j] = t; }
    all.sort(function (a, b) { return ((known || {})[a.id] || 0) - ((known || {})[b.id] || 0); });
    for (var k = 0; k < all.length && out.length < CT.SAYIT.ROUND; k++) out.push(all[k].id);
    return out;
  };
  // tap mode: the right picture and 2 others (different pictures), in a mixed order
  CT.sayitChoices = function (id, rnd) {
    rnd = rnd || Math.random;
    var p = CT.phraseById(id), others = CT.PHRASES.filter(function (q) { return q.pic !== p.pic; }), out = [p];
    while (out.length < 3 && others.length) out.push(others.splice(Math.floor(rnd() * others.length), 1)[0]);
    for (var i = out.length - 1; i > 0; i--) { var j = Math.floor(rnd() * (i + 1)), t = out[i]; out[i] = out[j]; out[j] = t; }
    return out.map(function (q) { return q.id; });
  };
  // which job pays this round: the first of today's rounds not paid yet, or null (both paid today)
  CT.sayitJob = function (bank) {
    if (!bank || !bank.ready) return null;
    var ids = ['sayit1', 'sayit2'].slice(0, CT.SAYIT.PER_DAY);
    for (var i = 0; i < ids.length; i++) if (!bank.paidToday(ids[i])) return ids[i];
    return null;
  };

  // ---------- the session (one window open at a time) ----------
  // o (from the page): { bank(), uid(), toast(t), cover(on), emit(e), store (localStorage), speak(p, slow) -> true if a sound
  //   played, listen(cb(err, guesses)) or null (no recognition) }
  var S = CT.sayitState = { open: false, mode: 'say', round: [], at: 0, tries: 0, right: 0, busy: false, last: '' };
  var O = null;
  CT.sayitAttach = function (o) { O = o; if (G.document && !CT.sayitUi) CT.sayitUi = buildUi(); };
  function key() { var u = O && O.uid && O.uid(); return 'cutesy_sayit_' + (u && /^[A-Za-z0-9_-]{1,128}$/.test(u) ? u : 'me'); }
  CT.sayitKnown = function () { try { return JSON.parse((O && O.store && O.store.getItem(key())) || '{}') || {}; } catch (e) { return {}; } };
  function learned(id) { var k = CT.sayitKnown(); k[id] = (k[id] || 0) + 1; try { if (O && O.store) O.store.setItem(key(), JSON.stringify(k)); } catch (e) { /* full */ } }
  function emit(e) { if (O && O.emit) O.emit(e); }
  function draw() { if (CT.sayitUi) CT.sayitUi.draw(); }
  CT.sayitPhrase = function () { return CT.phraseById(S.round[S.at]); };
  CT.sayitOpen = function () {
    if (!O) return;
    S.open = true; S.mode = O.listen ? 'say' : 'tap'; S.round = CT.sayitPick(CT.sayitKnown()); S.at = 0; S.tries = 0; S.right = 0; S.busy = false; S.last = 'start'; S.glow = false;
    S.choices = CT.sayitChoices(S.round[0]); S.view = 'card';
    if (O.cover) O.cover(true);
    emit({ type: 'sayit_open', mode: S.mode });
    draw();
  };
  CT.sayitClose = function () { if (!S.open) return; S.open = false; if (O && O.cover) O.cover(false); emit({ type: 'sayit_close' }); draw(); };
  CT.sayitHear = function (slow) { var p = CT.sayitPhrase(); if (!p || !O) return false; S.glow = false; var played = O.speak ? O.speak(p, !!slow) : false; S.noVoice = !played; emit({ type: 'sayit_hear', id: p.id, slow: !!slow, played: played }); draw(); return played; };
  function next() {
    S.at++; S.tries = 0; S.glow = false; S.busy = false;
    if (S.right >= CT.SAYIT.ROUND || S.at >= S.round.length) return roundDone();
    S.choices = CT.sayitChoices(S.round[S.at]); S.last = 'next'; draw();
  }
  CT.sayitNext = next;
  function result(ok) {
    var p = CT.sayitPhrase();
    emit({ type: 'sayit_try', id: p.id, ok: ok, mode: S.mode });
    if (ok) { S.right++; learned(p.id); S.last = 'right'; S.glow = false; S.busy = true; draw(); setTimeout(function () { if (S.open) next(); }, CT.SAYIT.NEXT_MS); return; }
    S.tries++;
    if (S.tries >= CT.SAYIT.TRIES) { S.last = 'another'; S.busy = true; draw(); setTimeout(function () { if (S.open) { S.round.push(CT.sayitPick(CT.sayitKnown()).filter(function (id) { return S.round.indexOf(id) < 0; })[0] || S.round[0]); next(); } }, CT.SAYIT.NEXT_MS); return; }
    S.last = 'almost'; S.glow = true; draw();
  }
  // the mic: ask the phone what she said
  CT.sayitSay = function () {
    if (!O || S.busy || S.mode !== 'say' || !O.listen) return;
    S.busy = true; S.last = 'listening'; draw();
    O.listen(function (err, guesses) {
      S.busy = false;
      if (err === 'denied' || err === 'missing') { S.mode = 'tap'; S.last = 'tapmode'; S.choices = CT.sayitChoices(S.round[S.at]); emit({ type: 'sayit_mode', mode: 'tap', why: err }); draw(); return; }
      if (err || !guesses || !guesses.length) { S.last = 'nohear'; draw(); return; }
      result(CT.sayitMatch(CT.sayitPhrase(), guesses));
    });
  };
  CT.sayitTap = function (id) { if (S.busy || S.mode !== 'tap') return; result(id === S.round[S.at]); };
  CT.sayitPhrases = function () { S.view = S.view === 'mine' ? 'card' : 'mine'; draw(); };
  // 5 right: pay (the first unpaid round of today), then a new round
  function roundDone() {
    var b = O && O.bank && O.bank(), job = CT.sayitJob(b), paid = S.right >= CT.SAYIT.ROUND;
    S.busy = true; S.last = 'round'; draw();
    function again(msg) { S.paidMsg = msg; S.round = CT.sayitPick(CT.sayitKnown()); S.at = 0; S.tries = 0; S.right = 0; S.busy = false; S.choices = CT.sayitChoices(S.round[0]); S.last = 'newround'; draw(); emit({ type: 'sayit_round', msg: msg }); }
    if (!paid) return again('Good practice! Say 5 right to earn credits.');
    if (!b || !b.ready) return again('Great job! (Credits need the town to be online.)');
    if (!job) return again('Great job! The booth pays once a day. Come back tomorrow!');
    b.payJob(job).then(function (res) {
      again(res === 'paid' ? 'You said 5! +' + b.lastAmount + ' ' + (CT.CREDIT_WORD || 'credits') : res === 'full' ? (CT.PURSE_FULL || 'Your purse is full for today!') : res === 'already' ? 'Great job! That round already paid today.' : 'Oops! The booth could not save that.');
    });
  }

  // ---------- the booth in the Airport (by Gate 1, on the right wall) ----------
  CT.BOOTH = { x: -16.6, z: 1.4, w: 2.2, d: 1.6, ask: { x: -14.5, z: 1.4 }, near: { x: 1.3, z: 1.4 }, away: { x: 3.0, z: 2.8 } };
  if (CT.ROOMS && CT.ROOMS.airport) {
    var B = CT.BOOTH, R = CT.ROOMS.airport;
    R.cols.push([B.x, B.z, B.w, B.d]);
    var parts0 = CT.airportRoomParts;
    CT.airportRoomParts = function () {
      var P = parts0();
      function box(w, h, d, x, y, z, c) { P.push({ k: 'box', w: w, h: h, d: d, x: x, y: y, z: z, c: c }); }
      box(B.w, 1.05, B.d, B.x, 0.525, B.z, '#f49ac1');                               // the counter
      box(B.w + 0.2, 0.12, B.d + 0.2, B.x, 1.11, B.z, '#fffaf0');                   // its top
      box(0.5, 0.35, 0.35, B.x + 0.2, 1.35, B.z - 0.35, '#7fa7d6');                  // a little speaker
      P.push({ k: 'wallIn', x: -17.95, z: B.z, w: 2.8, h: 3.2, ry: -Math.PI / 2, c: '#c6b4f2' });
      P.push({ k: 'text', t: 'Korean\nPhrase Booth', w: 2.6, h: 1.0, x: -17.88, y: 3.9, z: B.z, ry: Math.PI / 2 });
      P.push({ k: 'ball', d: 0.55, x: -17.5, y: 2.6, z: B.z - 0.7, c: '#ffffff', sx: 1.3, sy: 1, sz: 0.3 });      // two speech bubbles
      P.push({ k: 'ball', d: 0.45, x: -17.5, y: 2.3, z: B.z + 0.7, c: '#ffe08a', sx: 1.3, sy: 1, sz: 0.3 });
      return P;
    };
  }
  function boothLocal(x, z) { var r = CT.ROOMS.airport; return { x: x - r.cx - CT.BOOTH.ask.x, z: z - r.cz - CT.BOOTH.ask.z }; }
  CT.boothNear = function (x, z) { var l = boothLocal(x, z); return Math.abs(l.x) < CT.BOOTH.near.x && Math.abs(l.z) < CT.BOOTH.near.z; };
  CT.boothAway = function (x, z) { var l = boothLocal(x, z); return Math.abs(l.x) > CT.BOOTH.away.x || Math.abs(l.z) > CT.BOOTH.away.z; };
  CT.NPC_NAMES = CT.NPC_NAMES || {}; CT.NPC_NAMES.booth = 'Phrase Booth';
  CT.BIG_ASK = CT.BIG_ASK || {}; CT.BIG_ASK.booth = 1;
  CT.BOOTH_TEXT = 'Korean Phrase Booth! Hear it, say it, earn credits.';
  CT.BOOTH_CHOICES = [{ id: 'go', face: '\u{1F5E3}\uFE0F', word: 'Let\'s practice!' }, { id: 'stay', face: '\u2708\uFE0F', word: 'Not now' }];
  var Q = { asking: false, held: false };
  CT.boothReset = function () { Q = { asking: false, held: false }; };
  CT.boothState = function () { return Q; };
  CT.boothTick = function (ctx) {
    var m = ctx.me();
    if (CT.boothAway(m.x, m.z)) { if (Q.asking) ctx.hush('booth'); Q.asking = false; Q.held = false; return; }
    if (Q.asking || Q.held || S.open || !CT.boothNear(m.x, m.z)) return;
    Q.asking = true;
    ctx.talk('booth', CT.BOOTH_TEXT, CT.BOOTH_CHOICES, function (id) { Q.asking = false; Q.held = true; ctx.hush('booth'); if (id === 'go') CT.sayitOpen(); }, 'booth');
  };
  var air = CT.areas && CT.areas.airport_in;
  if (air) CT.areas.airport_in = {
    enter: function (ctx) { air.enter(ctx); },
    leave: function (ctx) { if (Q.asking) ctx.hush('booth'); CT.boothReset(); air.leave(ctx); },
    tick: function (ctx, dt) { air.tick(ctx, dt); if (CT.roomAt && CT.roomAt(ctx.me().x, ctx.me().z) === CT.ROOMS.airport) CT.boothTick(ctx); }
  };
  // the picture on the booth's question: a pink booth with two speech bubbles (drawn here)
  CT.ASK_PICS = CT.ASK_PICS || {};
  CT.ASK_PICS.booth = function (g, W, H) {
    var sky = g.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, '#e2d4ff'); sky.addColorStop(1, '#fdeaf0'); g.fillStyle = sky; g.fillRect(0, 0, W, H);
    g.fillStyle = '#e3dccb'; g.fillRect(0, H * 0.78, W, H * 0.22);
    g.fillStyle = '#f49ac1'; g.fillRect(W * 0.3, H * 0.45, W * 0.4, H * 0.38); g.fillStyle = '#fffaf0'; g.fillRect(W * 0.28, H * 0.42, W * 0.44, H * 0.05);
    function bub(x, y, r, c) { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, r * 1.4, r, 0, 0, 6.2832); g.fill(); g.beginPath(); g.moveTo(x - r * 0.3, y + r * 0.8); g.lineTo(x - r * 0.7, y + r * 1.5); g.lineTo(x + r * 0.2, y + r * 0.9); g.fill(); }
    bub(W * 0.34, H * 0.22, H * 0.1, '#ffffff'); bub(W * 0.66, H * 0.26, H * 0.08, '#ffe08a');
    g.fillStyle = '#7fa7d6'; g.beginPath(); g.arc(W * 0.5, H * 0.62, H * 0.07, 0, 6.2832); g.fill();
  };

  // ---------- the booth window (the page only) ----------
  function buildUi() {
    var D = G.document, wrap = D.createElement('div');
    wrap.id = 'sayitPanel'; wrap.className = 'panel hidden';
    wrap.innerHTML = '<div class="card sayit"><button class="xbtn" type="button" aria-label="Close" id="sayX">&#10005;</button>' +
      '<h2 id="sayTitle">Korean Phrase Booth</h2><div id="sayBody"></div></div>';
    D.body.appendChild(wrap);
    wrap.querySelector('#sayX').addEventListener('click', function () { CT.sayitClose(); });
    function el(tag, cls, text) { var e = D.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; }
    function btn(cls, face, word, fn, id) { var b = el('button', 'btn ' + cls); b.type = 'button'; if (id) b.id = id; b.appendChild(el('span', 'face', face)); b.appendChild(el('span', '', word)); b.addEventListener('click', function (e) { e.preventDefault(); fn(); }); return b; }
    var WORDS = { start: '', next: '', listening: 'Listening...', right: 'You said it!', almost: 'Almost! Listen again', another: 'Let\'s try another', nohear: 'I didn\'t hear you. Tap the mic and try again!', tapmode: 'Let\'s play listen and tap!', round: 'Five! Hooray!', newround: '' };
    var ui = {
      draw: function () {
        wrap.classList.toggle('hidden', !S.open);
        if (!S.open) return;
        var body = wrap.querySelector('#sayBody'); body.innerHTML = '';
        var dots = el('div', 'saydots'); for (var i = 0; i < CT.SAYIT.ROUND; i++) dots.appendChild(el('span', i < S.right ? 'on' : '', i < S.right ? '\u2605' : '\u2606')); body.appendChild(dots);
        if (S.view === 'mine') {
          var k = CT.sayitKnown(), list = el('div', 'saymine'), n = 0;
          CT.PHRASES.forEach(function (p) { if (!k[p.id]) return; n++; var r = el('div', 'sayrow'); r.appendChild(el('span', 'pic', p.pic)); r.appendChild(el('b', '', p.ko)); r.appendChild(el('span', '', p.en + ' \u2714 ' + k[p.id])); list.appendChild(r); });
          body.appendChild(el('h3', '', 'My phrases (' + n + ' of ' + CT.PHRASES.length + ')'));
          if (!n) list.appendChild(el('p', '', 'Say a phrase right and it shows up here.'));
          body.appendChild(list); body.appendChild(btn('primary', '\u{1F5E3}\uFE0F', 'Back to practice', CT.sayitPhrases)); return;
        }
        var p = CT.sayitPhrase(); if (!p) return;
        var tap = S.mode === 'tap', c = el('div', 'saycard' + (S.last === 'right' ? ' cheer' : ''));
        if (!tap) c.appendChild(el('div', 'saypic', p.pic));
        c.appendChild(el('div', 'sayko', p.ko));
        c.appendChild(el('div', 'sayrom', p.rom));
        if (!tap) c.appendChild(el('div', 'sayen', p.en));
        body.appendChild(c);
        var row = el('div', 'sayrow btns');
        var hear = btn('primary big' + (S.glow ? ' glow' : ''), '\u{1F50A}', 'Hear it', function () { CT.sayitHear(false); }, 'sayHear');
        row.appendChild(hear); row.appendChild(btn('', '\u{1F422}', 'Slow', function () { CT.sayitHear(true); }, 'saySlow'));
        if (!tap && O && O.listen) row.appendChild(btn('big', '\u{1F3A4}', 'Say it', CT.sayitSay, 'sayMic'));
        body.appendChild(row);
        if (tap) { var pics = el('div', 'saypick'); (S.choices || []).forEach(function (id) { var q = CT.phraseById(id); var b = btn('pickb', q.pic, q.en, function () { CT.sayitTap(id); }); b.setAttribute('data-id', id); pics.appendChild(b); }); body.appendChild(pics); }
        var msg = S.paidMsg && S.last === 'newround' ? S.paidMsg : WORDS[S.last] || '';
        if (S.noVoice && !msg) msg = 'This tablet has no Korean voice. Try Look it up!';
        body.appendChild(el('p', 'saymsg' + (S.last === 'right' ? ' yay' : ''), msg));
        var foot = el('div', 'sayrow foot');
        var a = el('a', 'btn ghost', ''); a.href = CT.lookUpUrl(p); a.target = '_blank'; a.rel = 'noopener'; a.id = 'sayLook'; a.appendChild(el('span', 'face', '\u{1F50E}')); a.appendChild(el('span', '', 'Look it up'));
        foot.appendChild(a); foot.appendChild(btn('ghost', '\u{1F4D6}', 'My phrases', CT.sayitPhrases, 'sayMine'));
        body.appendChild(foot);
      }
    };
    return ui;
  }

  // ---------- the page's voice and ears (Android first: Chrome has both) ----------
  CT.sayitDevice = function () {
    var dev = { clips: {} };
    function koVoice() { try { var vs = G.speechSynthesis.getVoices().filter(function (v) { return /^ko/i.test(v.lang); }); return vs.filter(function (v) { return v.localService; })[0] || vs[0] || null; } catch (e) { return null; } }
    dev.speak = function (p, slow) {
      var w = p.word && CT.KO_WORDS && CT.KO_WORDS[p.word], v = koVoice();
      if (w && w.file && G.Audio && (!slow || !v)) { try { var a = dev.clips[w.file] || (dev.clips[w.file] = new G.Audio(w.file)); a.playbackRate = slow ? CT.SAYIT.CLIP_SLOW : 1; a.currentTime = 0; var pr = a.play(); if (pr && pr.catch) pr.catch(function () { return null; }); return true; } catch (e) { /* the voice instead */ } }
      if (!v || !G.SpeechSynthesisUtterance) return false;
      try { G.speechSynthesis.cancel(); var u = new G.SpeechSynthesisUtterance(p.ko); u.voice = v; u.lang = v.lang || 'ko-KR'; u.rate = slow ? CT.SAYIT.SLOW : CT.SAYIT.RATE; G.speechSynthesis.speak(u); return true; } catch (e) { return false; }
    };
    var Rec = G.SpeechRecognition || G.webkitSpeechRecognition;
    dev.listen = !Rec ? null : function (cb) {
      var r, done = false;
      function end(err, list) { if (done) return; done = true; cb(err, list); }
      try { r = new Rec(); } catch (e) { return end('missing'); }
      r.lang = 'ko-KR'; r.interimResults = false; r.maxAlternatives = 5; r.continuous = false;
      r.onresult = function (e) { var out = []; try { var res = e.results[0]; for (var i = 0; i < res.length; i++) out.push(res[i].transcript); } catch (x) { /* none */ } end(null, out); };
      r.onerror = function (e) { var k = e && e.error; end(k === 'not-allowed' || k === 'service-not-allowed' ? 'denied' : k === 'language-not-supported' ? 'missing' : 'nohear'); };
      r.onend = function () { end('nohear'); };
      try { r.start(); } catch (e) { end('missing'); }
      setTimeout(function () { if (!done) { try { r.abort(); } catch (x) { /* ok */ } end('nohear'); } }, 9000);
    };
    return dev;
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = CT;
})(typeof globalThis !== 'undefined' ? globalThis : this);
