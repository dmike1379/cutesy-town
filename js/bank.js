/* Cutesy Town - bank.js (night 2: the Clock Tower Bank opens)
   What it holds: an elevator in the hallway, a robber in black and white stripes who stole the money and hides somewhere
   in the room. A new robber every day, 1 Cute-C-Credit each time, nothing lost for missed days.
   Plan In-8 (karma and kindness, PRIORITY): one person who needs a hand, a soft question, and a surprise that comes back on
   a later day from somebody else. Hidden, no score, no credits, good karma only.

   This file is DATA and LOGIC only (no drawing, no page), so the Node checks can load it:
     1. the day, from the DATABASE's clock (never the tablet's): CT.dayStart, CT.dayIndex
     2. the inside room (CT.ROOMS.bank): walls, furniture, the 7 hiding spots, where the helpers stand
     3. which spot the robber hides in today (a new one every day, never the same two days running)
     4. the player's credits in the database (CT.openBank): read your own, the robber pays once a day by a transaction
     5. the kindness moment (on the tablet's player card): CT.kind*
     6. the Bank's areas (outside square and inside room) as CT.areas entries, driven through a small ctx
   The exchange rate to real money is NOT decided (Mike 12/19: "Let's figure out the exchange rate later"): CT.EXCHANGE is
   OFF and nothing on screen shows money amounts. */
(function (G) {
  'use strict';
  var CT = G.CT = G.CT || (typeof require === 'function' ? require('./core.js') : {});

  // ---------- 1. the day (server time) ----------
  // A day starts at midnight Central standard time (06:00 UTC). The database rules use the same numbers.
  CT.DAY_MS = 86400000;
  CT.DAY_SHIFT_MS = 21600000;
  CT.dayIndex = function (t) { return Math.floor((t - CT.DAY_SHIFT_MS) / CT.DAY_MS); };
  CT.dayStart = function (t) { return CT.dayIndex(t) * CT.DAY_MS + CT.DAY_SHIFT_MS; };

  // ---------- the exchange rate: one setting, OFF until Mike sets it ----------
  // null = off. Nothing in the town shows or uses a money amount while it is off.
  CT.EXCHANGE = { creditsPerDollar: null };
  CT.exchangeOn = function () { var r = CT.EXCHANGE.creditsPerDollar; return typeof r === 'number' && r > 0; };

  CT.BANK_PATH = 'cutesy/bank';
  CT.ROBBER_PAY = 1;
  CT.CREDIT_WORD = 'Cute-C-Credit';
  CT.PURSE_FULL = 'Thank you! Your coin purse is full for today. Come back tomorrow for more!';

  // ---------- 2. the inside room ----------
  // The room is 300 m south of the town (out of sight; the town is hidden while you are inside). Coordinates below are
  // relative to the room's middle and use the WORLD's axes: you come in at +z looking toward -z, and +x is on your LEFT.
  // Entrance hallway x -3..3, z 5..11 (the elevator is on its left wall); the main hall x -13..13, z -11..5.
  var RX = 0, RZ = 300;
  function wall(x, z, w, ry) { return { k: 'wallIn', x: x, z: z, w: w, h: 5, ry: ry }; }
  CT.ROOMS = {
    bank: {
      id: 'bank_in', place: 'bank', cx: RX, cz: RZ, minX: -13, maxX: 13, minZ: -11, maxZ: 11,
      spawn: { x: 0, z: 9.5 },                         // where you appear coming in (facing the counter)
      exit: { minX: -1.7, maxX: 1.7, minZ: 10.2 },     // walk back into the door to go out
      helper: { x: 0, z: -6.3, yaw: 0, talk: 3.2 },    // behind the counter, facing you
      elevator: { x: 2.4, z: 7.6, talk: 2.6 },          // in the hallway, on the left wall (says so as you walk past)
      maple: { x: -7, z: 3.3, talk: 3.0 },              // the person who needs a hand (by her bench)
      letters: [{ x: -4.2, z: 1.4 }, { x: -9.4, z: 0.2 }, { x: -5.4, z: -2.8 }],
      walls: [
        wall(0, -11, 26, Math.PI), wall(13, -3, 16, Math.PI / 2), wall(-13, -3, 16, -Math.PI / 2),
        wall(8, 5, 10, 0), wall(-8, 5, 10, 0), wall(3, 8, 6, Math.PI / 2), wall(-3, 8, 6, -Math.PI / 2), wall(0, 11, 6, 0)
      ],
      // [x, z, width (x), depth (z)] boxes you bump into
      cols: [[0, -11.2, 26.8, 0.4], [13.2, -3, 0.4, 16.8], [-13.2, -3, 0.4, 16.8], [8.2, 5.2, 10.4, 0.4], [-8.2, 5.2, 10.4, 0.4],
        [3.2, 8, 0.4, 6.8], [-3.2, 8, 0.4, 6.8], [0, 11.2, 6.8, 0.4],
        [0, -5, 12.2, 1.4],                         // the counter
        [10.5, -8.5, 1.4, 1.4],                     // the big plant
        [-10, -9.2, 4.4, 3.6],                      // the vault
        [11.8, -1, 0.3, 3],                         // the curtain
        [-10.5, 2.5, 2.6, 2.0],                     // the money sacks
        [6, 0, 1.2, 1.2], [-6, 0, 1.2, 1.2],        // two pillars
        [8, -5.5, 3, 1.6],                          // the table with a long cloth
        [-7, 4.3, 3, 0.9]                           // Mrs. Maple's bench
      ]
    }
  };
  // the 7 hiding spots: where the robber stands (x, z), crouched or not, and what hides him
  CT.ROBBER_SPOTS = [
    { id: 'plant', x: 11.6, z: -9.9, low: false, name: 'behind the big plant' },
    { id: 'vault', x: -12.4, z: -6.9, low: false, name: 'next to the vault' },
    { id: 'counter', x: -5.3, z: -6.1, low: true, name: 'behind the end of the counter' },
    { id: 'curtain', x: 12.5, z: -1, low: false, name: 'behind the curtain' },
    { id: 'sacks', x: -12.2, z: 3.8, low: false, name: 'behind the money sacks' },
    { id: 'pillar', x: 6.1, z: -1.1, low: false, name: 'behind a pillar' },
    { id: 'table', x: 8, z: -6.8, low: true, name: 'behind the table' }
  ];
  CT.ROBBER_SPOTS.forEach(function (s) { s.yaw = Math.atan2(-s.x, -s.z); });   // he peeks toward the middle of the room
  CT.FIND_DIST = 2.0;            // walk this close to the robber to catch him
  CT.ROBBER_LINGER_MS = 3000;    // a show-only pause (the tablet clock is fine here: it decides nothing)

  // her cream outside (12/19: "It should be cream"), used once the Bank is open
  CT.OPEN_COLORS = {
    bank: { wall: '#f3e6c8', roof: '#b07a4f', trim: '#fffaf0', dark: '#5b4636', door: '#9a6a43', sign: '#fffdf5', wood: '#8a6a4a' }
  };
  CT.ROOM_COLORS = { wall: '#f6ecd6', roof: '#b07a4f', trim: '#fffaf0', dark: '#4a3f38', door: '#9a6a43', sign: '#fffdf5', wood: '#9a6a43' };
  // what the inside looks like: parts in the same kinds town.js uses (+ 'wallIn' = a wall seen only from inside, so the
  // camera can look in from behind it, and 'coin' = her coin)
  CT.bankRoomParts = function () {
    var r = CT.ROOMS.bank, P = [], W = '#f6ecd6', WOOD = '#9a6a43', CREAM = '#fffaf0';
    function box(w, h, d, x, y, z, c) { P.push({ k: 'box', w: w, h: h, d: d, x: x, y: y, z: z, c: c }); }
    function text(t, w, h, x, y, z, ry) { P.push({ k: 'text', t: t, w: w, h: h, x: x, y: y, z: z, ry: ry || 0 }); }
    box(26.8, 0.1, 22.8, 0, -0.05, 0, '#d9c4a0');                                    // floor
    box(70, 0.1, 70, 0, -0.12, 10, '#bfae90');                                       // under everything, so a camera behind a wall sees ground, not sky
    box(2.4, 0.03, 15, 0, 0.015, 3.3, '#c0504d');                                     // red carpet from the door to the counter
    r.walls.forEach(function (w) { P.push({ k: 'wallIn', x: w.x, z: w.z, w: w.w, h: w.h, ry: w.ry, c: W }); });
    function panel(w, h, x, z, ry, c) { P.push({ k: 'wallIn', x: x, z: z, w: w, h: h, ry: ry, c: c }); }   // seen only from inside
    panel(2.6, 3.2, 0, 10.9, 0, WOOD); text('Way out', 2.2, 0.5, 0, 3.6, 10.85, Math.PI);   // the door you came in
    box(12, 1.1, 1.2, 0, 0.55, -5, WOOD); box(12.4, 0.12, 1.5, 0, 1.16, -5, CREAM);              // the counter
    P.push({ k: 'coin', d: 0.8, x: 3, y: 1.7, z: -5 });                                            // her coin on the counter
    P.push({ k: 'clock', d: 2.2, x: 0, y: 2.9, z: -10.86 });
    text('Clock Tower Bank', 7, 0.8, 0, 4.45, -10.9, 0);
    // the big plant
    P.push({ k: 'cone', h: 1, db: 1.2, dt: 0.9, tess: 10, x: 10.5, y: 0, z: -8.5, c: '#b5643c' });
    P.push({ k: 'ball', d: 2.6, x: 10.5, y: 2.1, z: -8.5, c: '#4f9a52', sx: 1, sy: 1, sz: 1 }, { k: 'ball', d: 1.8, x: 10.2, y: 3.2, z: -8.7, c: '#5cae5e', sx: 1, sy: 1, sz: 1 });
    // the vault, with its big round door
    box(4.4, 3.6, 3.6, -10, 1.8, -9.2, '#7d848c');
    P.push({ k: 'cone', h: 0.3, db: 2.6, dt: 2.6, tess: 20, x: -10, y: 1.8, z: -7.3, rx: Math.PI / 2, c: '#a9b0b8' });
    box(1.8, 0.16, 0.2, -10, 1.8, -7.1, '#4a3f38'); box(0.16, 1.8, 0.2, -10, 1.8, -7.1, '#4a3f38');
    text('Vault', 2, 0.5, -10, 3.95, -7.35, 0);
    // the curtain on the left wall
    box(0.25, 4.4, 3, 11.8, 2.7, -1, '#b23a48'); box(0.15, 0.15, 3.6, 11.8, 4.95, -1, '#4a3f38');
    // money sacks
    [[-10, 0.6, 2], [-11.1, 0.6, 2.9], [-10.6, 1.5, 2.4]].forEach(function (s) { P.push({ k: 'ball', d: 1.4, x: s[0], y: s[1], z: s[2], c: '#c9a46a', sx: 1, sy: 0.9, sz: 1 }); });
    // two pillars
    [6, -6].forEach(function (x) { P.push({ k: 'cone', h: 5, db: 1.2, dt: 1.2, tess: 12, x: x, y: 2.5, z: 0, c: CREAM }); });
    // a table with a long cloth
    box(3, 1, 1.6, 8, 0.5, -5.5, '#6b8fd6');
    // Mrs. Maple's bench
    box(3, 0.5, 0.9, -7, 0.25, 4.3, WOOD); box(3, 0.8, 0.15, -7, 0.9, 4.72, WOOD);
    // the elevator in the hallway, on the left wall, and its sign
    panel(2.6, 3.3, 2.96, 7.6, Math.PI / 2, '#4a3f38'); panel(2.2, 3, 2.92, 7.6, Math.PI / 2, '#a9b0b8'); panel(0.06, 3, 2.88, 7.6, Math.PI / 2, '#4a3f38');
    box(0.12, 0.3, 0.3, 2.94, 1.5, 6.1, '#f7c928');
    text('Elevator\ncoming soon!', 2.4, 1.0, 2.86, 3.75, 7.6, -Math.PI / 2);
    // a poster on the right wall
    text('Have you seen\nthis robber?\nBlack and white stripes!', 3, 1.6, -12.9, 2.6, -3, Math.PI / 2);
    return P;
  };

  CT.roomAt = function (x, z) {
    for (var k in CT.ROOMS) {
      var r = CT.ROOMS[k], lx = x - r.cx, lz = z - r.cz;
      if (lx >= r.minX - 1 && lx <= r.maxX + 1 && lz >= r.minZ - 1 && lz <= r.maxZ + 1) return r;
    }
    return null;
  };
  CT.roomToWorld = function (r, lx, lz) { return { x: r.cx + lx, z: r.cz + lz }; };
  // the room's walls in the same form as town.js uses (world boxes)
  CT.roomBoxes = function () {
    var out = [];
    for (var k in CT.ROOMS) {
      var r = CT.ROOMS[k];
      r.cols.forEach(function (c) { out.push([r.cx + c[0] - c[2] / 2, r.cz + c[1] - c[3] / 2, r.cx + c[0] + c[2] / 2, r.cz + c[1] + c[3] / 2]); });
    }
    return out;
  };

  // the bank's front door, outside (local to the building: +z out of the door). Walk into it to go in.
  CT.BANK_DOOR = { maxZ: 2.45, halfW: 1.7, outZ: 6.2 };

  // ---------- 3. today's hiding spot ----------
  // Each week (7 days) the robber uses all 7 spots in a shuffled order; the first day of a week is never the last
  // spot of the week before. So: a new spot every day, never the same two days running, and the same for everybody.
  function seeded(n) { var s = (n * 2654435761 + 12345) % 2147483647; if (s <= 0) s += 2147483646; return function () { s = (s * 16807) % 2147483647; return s / 2147483647; }; }
  function weekOrder(w) {
    var N = CT.ROBBER_SPOTS.length, a = [], rnd = seeded(w + 1000), i;
    for (i = 0; i < N; i++) a.push(i);
    for (i = N - 1; i > 0; i--) { var j = Math.floor(rnd() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }
  CT.robberSpot = function (day) {
    var N = CT.ROBBER_SPOTS.length, w = Math.floor(day / N), d = day - w * N, a = weekOrder(w);
    var prevLast = weekOrder(w - 1)[N - 1];
    if (a[0] === prevLast) { var t = a[0]; a[0] = a[1]; a[1] = t; }
    return a[d];
  };

  // ---------- 4. credits in the database ----------
  // cutesy/bank/<uid> = { c: credits, r: when the robber last paid, s: the black suitcase, k: the bag-finding game }.
  // Each letter is a job's "paid today" stamp (CT.JOBS[].stamp), always the SERVER's time. A job pays once a day; the most
  // a player earns in a day from the FUN jobs together is CT.DAILY_CREDIT_CAP. What a fun job pays = its pay, or what is left
  // under the cap if that is less (maybe 0). "Already earned today" = the pays of the OTHER fun jobs stamped today. A job
  // whose stamp is in CT.EXTRA_STAMPS (learning, the chosen job) always pays its own pay once a day and never counts. That is exact:
  // a job only ever gets less than its pay when it fills the purse, and after that every job pays 0 anyway.
  // The tablet's own clock decides nothing: "now" = the tablet clock + the database's offset, and the rules check the
  // real time anyway. The same rule is in admin/make_rules.py (checked against each other by the tests).
  CT.stampJobs = function () { return CT.JOBS.filter(function (j) { return j.stamp; }); };
  CT.jobById = function (id) { for (var i = 0; i < CT.JOBS.length; i++) if (CT.JOBS[i].id === id) return CT.JOBS[i]; return null; };
  function stampedToday(acct, st, now) { return !!acct && typeof acct[st] === 'number' && acct[st] >= CT.dayStart(now); }
  // what job j pays right now for this account (0 if the purse is full; null if j was already paid today)
  // A stamp in CT.EXTRA_STAMPS (core.js: learning and the time card) pays its own amount and does not count toward the cap.
  CT.jobAmount = function (acct, j, now) {
    if (stampedToday(acct, j.stamp, now)) return null;
    if (CT.isExtraStamp(j.stamp)) return j.pay;          // extra: outside the cap
    var got = 0;
    CT.stampJobs().forEach(function (o) { if (o.stamp !== j.stamp && !CT.isExtraStamp(o.stamp) && stampedToday(acct, o.stamp, now)) got += o.pay; });
    return Math.max(0, Math.min(j.pay, CT.DAILY_CREDIT_CAP - got));
  };
  // old/nw = the account before and after a write, now = the server's time. Deleting is never allowed.
  CT.bankStepOk = function (old, nw, now) {
    if (!nw || typeof nw !== 'object') return false;
    var jobs = CT.stampJobs(), keys = ['c'].concat(jobs.map(function (j) { return j.stamp; }));
    if (Object.keys(nw).some(function (k) { return keys.indexOf(k) < 0; })) return false;
    var c = nw.c;
    if (typeof c !== 'number' || c < 0 || c > 100000 || c % 1 !== 0) return false;
    if (jobs.some(function (j) { return nw[j.stamp] !== undefined && nw[j.stamp] !== null && typeof nw[j.stamp] !== 'number'; })) return false;
    function has(o, k) { return !!o && typeof o[k] === 'number'; }
    function same(k) { return has(old, k) ? nw[k] === old[k] : !has(nw, k); }
    if (!old) {
      var set = jobs.filter(function (j) { return has(nw, j.stamp); });
      if (!set.length) return c === 0;
      return set.length === 1 && nw[set[0].stamp] === now && c === (CT.isExtraStamp(set[0].stamp) ? set[0].pay : Math.min(set[0].pay, CT.DAILY_CREDIT_CAP));
    }
    if (c === old.c && jobs.every(function (j) { return same(j.stamp); })) return true;
    return jobs.some(function (j) {
      if (nw[j.stamp] !== now) return false;
      if (!jobs.every(function (o) { return o === j || same(o.stamp); })) return false;
      var amt = CT.jobAmount(old, j, now);
      return amt !== null && c === old.c + amt;
    });
  };
  // Resolves a bank object: { ready, account(), credits(), paidToday(), serverNow(), today(), payRobber(), close() }.
  CT.openBank = function (db, uid, bus, opts) {
    opts = opts || {};
    var TS = opts.TS || { '.sv': 'timestamp' }, clock = opts.clock || function () { return Date.now(); };
    var ref = db.ref(CT.BANK_PATH + '/' + uid), offset = 0, acct = null, loaded = false, off = null;
    var bank = {
      ready: false,
      account: function () { return acct; },
      credits: function () { return acct ? (+acct.c || 0) : 0; },
      serverNow: function () { return clock() + offset; },
      today: function () { return CT.dayIndex(bank.serverNow()); },
      // paidToday() = the robber (night 2); paidToday('suitcase') = that job
      paidToday: function (id) { var j = CT.jobById(id || 'robber'); return stampedToday(acct, j.stamp, bank.serverNow()); },
      lastAmount: 0,
      // job id pays once a day. Resolves 'paid' (bank.lastAmount = what it paid, more than 0), 'full' (counted as done, but
      // the purse is full for today: 0), 'already' (paid earlier today, maybe on another tablet) or 'error'.
      payJob: function (id) {
        var j = CT.jobById(id), amt = 0;
        return ref.transaction(function (cur) {
          var a = CT.jobAmount(cur, j, bank.serverNow());
          if (a === null) return undefined;
          amt = a;
          var nw = { c: (cur ? (+cur.c || 0) : 0) + a };
          CT.stampJobs().forEach(function (o) { if (cur && typeof cur[o.stamp] === 'number') nw[o.stamp] = cur[o.stamp]; });
          if (cur && cur.o) nw.o = cur.o; if (cur && cur.b) nw.b = cur.b;     // things she bought stay hers (spend.js)
          nw[j.stamp] = TS;
          return nw;
        }).then(function (res) {
          if (!(res && res.committed)) return 'already';
          bank.lastAmount = amt;
          bus.emit({ type: 'pay', job: id, amount: amt });
          return amt > 0 ? 'paid' : 'full';
        }, function (e) { bus.emit({ type: 'pay_failed', job: id, why: String(e && (e.code || e.message) || e) }); return 'error'; });
      },
      // the robber pays 1, once a day (night 2's name for payJob('robber'))
      payRobber: function () { return bank.payJob('robber'); },
      close: function () { if (off) off(); off = null; }
    };
    return db.ref('.info/serverTimeOffset').once('value').then(function (sn) { offset = +sn.val() || 0; })
      .then(function () {
        return new Promise(function (ok, bad) {
          var onVal = function (sn) {
            acct = sn.val();
            bus.emit({ type: 'credits', credits: bank.credits(), paidToday: bank.paidToday() });
            if (!loaded) { loaded = true; ok(); }
          };
          ref.on('value', onVal, function (e) { if (!loaded) bad(e); });
          off = function () { ref.off('value', onVal); };
          // the fake database never calls the error callback: a refused read shows up in once()
          if (ref.once) ref.once('value').catch(function (e) { if (!loaded) { off(); bad(e); } });
        });
      })
      .then(function () {
        bank.ready = true;
        // open the account at 0 the first time (the rules allow only 0 for a new account, or 1 straight from the robber)
        if (!acct) return ref.transaction(function (cur) { return cur ? undefined : { c: 0 }; }).then(function () { return bank; }, function () { return bank; });
        return bank;
      });
  };

  // ---------- 5. kindness (plan In-8) ----------
  // Kept on the tablet's player card (card.kind), never in the database and never shown as a number.
  // Entry: { w: what (e.g. 'letters'), d: the day it happened (server day), b: 1 once the surprise came back }.
  // Helping the same person again the same day adds nothing; a surprise comes back at most once a day, on a LATER day,
  // from somebody else; ignoring somebody brings nothing bad.
  function kinds(card) { return (card && Array.isArray(card.kind) ? card.kind : []).filter(function (k) { return k && typeof k.w === 'string' && typeof k.d === 'number'; }); }
  CT.kindDoneToday = function (card, what, today) { return kinds(card).some(function (k) { return k.w === what && k.d === today; }); };
  CT.kindRecord = function (card, what, today) {
    if (CT.kindDoneToday(card, what, today)) return false;
    card.kind = kinds(card).concat([{ w: what, d: today, b: 0 }]).slice(-200);
    return true;
  };
  // is a surprise waiting today? (a kind act on an earlier day whose surprise has not come back, and none came back today)
  CT.kindPending = function (card, today) {
    var ks = kinds(card);
    if (ks.some(function (k) { return k.b === today + 1; })) return false;     // b = the day it came back, plus 1
    return ks.some(function (k) { return !k.b && k.d < today; });
  };
  // the surprise comes back: every waiting act is marked, so they do not stack up into many surprises
  CT.kindReturn = function (card, today) {
    if (!CT.kindPending(card, today)) return false;
    kinds(card).forEach(function (k) { if (!k.b && k.d < today) k.b = today + 1; });
    return true;
  };
  CT.FEEL_CHOICES = [
    { id: 'happy', face: '\u{1F60A}', word: 'Happy' },
    { id: 'thankful', face: '\u{1F970}', word: 'Thankful' },
    { id: 'relieved', face: '\u{1F60C}', word: 'Relieved' },
    { id: 'unsure', face: '\u{1F914}', word: 'Not sure' }
  ];

  // ---------- 6. the Bank as areas (plan Base-2: each place is its own area) ----------
  // ctx (from the page, or a test): me() -> {x, z}; say(text); talk(who, text, choices?, onChoice?, pic?); hush(who);
  //   teleport(x, z, yaw, camYaw); bank (from CT.openBank, or null while loading); card; saveCard(); emit(event);
  //   scene = { inside, robber: spot index or -1, robberLow, letters: [bool x3], mapleHappy, pip }
  var P = null;
  function bankPlace() { return P || (P = CT.placeById('bank')); }
  // world -> a place's own coordinates (the inverse of CT.toWorld)
  CT.placeLocal = function (p, x, z) {
    var dx = x - p.x, dz = z - p.z, c = Math.cos(p.face), s = Math.sin(p.face);
    return { x: dx * c - dz * s, z: dx * s + dz * c };
  };
  CT.bankDoorLocal = function (x, z) { return CT.placeLocal(bankPlace(), x, z); };
  function near(a, b, d) { var dx = a.x - b.x, dz = a.z - b.z; return dx * dx + dz * dz < d * d; }
  var S = { said: {}, letters: [0, 0, 0], asked: false, catching: false, caught: false, pipSaid: false, pipGone: false };
  CT.bankReset = function () { S = { said: {}, letters: [0, 0, 0], asked: false, catching: false, caught: false, pipSaid: false, pipGone: false }; };
  CT.bankSession = function () { return S; };
  function wrap(a) { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; }

  // what the scene should show right now (called every frame, wherever you are)
  CT.bankScene = function (ctx) {
    var sc = ctx.scene, b = ctx.bank, ready = !!(b && b.ready), today = ready ? b.today() : null;
    if (ready && S.day !== today) { if (S.day != null) CT.bankReset(); S.day = today; }   // a page left open overnight: a fresh day
    // after you catch him he stays 3 seconds (waving, giving the money back), then he is gone until tomorrow
    var lingering = S.caught && Date.now() - S.caughtAt < CT.ROBBER_LINGER_MS;
    sc.robber = ready && (lingering || (!b.paidToday() && !S.caught)) ? CT.robberSpot(today) : -1;
    sc.robberLow = sc.robber >= 0 && CT.ROBBER_SPOTS[sc.robber].low;
    var helped = ready && CT.kindDoneToday(ctx.card, 'letters', today);
    sc.mapleHappy = helped;
    sc.letters = [0, 1, 2].map(function (i) { return ready && !helped && !S.letters[i]; });
    // the surprise that comes back: who brings it depends on the kind act (Pip for the letters; airport.js adds its own)
    sc.giver = ready && !S.pipGone ? (S.pipSaid || (CT.kindPending(ctx.card, today) ? CT.kindGiver(ctx.card, today).who : null)) : null;
    sc.pip = sc.giver === 'pip';
    return sc;
  };

  function say1(ctx, key, who, text, choices, onChoice, pic) {
    if (S.said[key]) return;
    S.said[key] = 1;
    ctx.talk(who, text, choices, onChoice, pic);
  }
  function unsay(ctx, key, who) { if (S.said[key]) { delete S.said[key]; ctx.hush(who); } }

  CT.areas.bank = {
    enter: function (ctx) { ctx.say('Clock Tower Bank: open! Walk in the big doors.'); },
    leave: function () {},
    tick: function (ctx) {
      var m = ctx.me(), l = CT.bankDoorLocal(m.x, m.z), D = CT.BANK_DOOR, r = CT.ROOMS.bank;
      if (l.z < D.maxZ && l.z > 0 && Math.abs(l.x) < D.halfW) {
        var w = CT.roomToWorld(r, r.spawn.x, r.spawn.z);
        ctx.emit({ type: 'door', place: 'bank', to: 'in' });
        ctx.teleport(w.x, w.z, Math.PI, 0);
      }
    }
  };
  CT.areas.bank_in = {
    enter: function (ctx) { ctx.scene.inside = true; ctx.say('Inside the Clock Tower Bank'); },
    leave: function (ctx) {
      ctx.scene.inside = false;
      ['helper', 'robber', 'elevator', 'maple'].forEach(function (k) { unsay(ctx, k, k); });
      if (S.asked === 'open') { S.asked = false; ctx.hush('tock'); }
    },
    tick: function (ctx) {
      var r = CT.ROOMS.bank, m = ctx.me(), me = { x: m.x - r.cx, z: m.z - r.cz }, b = ctx.bank, sc = ctx.scene;
      // the door out
      if (me.z > r.exit.minZ && me.x > r.exit.minX && me.x < r.exit.maxX) {
        var p = bankPlace(), o = CT.toWorld(p, 0, CT.BANK_DOOR.outZ);
        ctx.emit({ type: 'door', place: 'bank', to: 'out' });
        ctx.teleport(o.x, o.z, wrap(p.face), wrap(p.face + Math.PI));
        return;
      }
      if (!b || !b.ready) return;
      // the helper behind the counter
      if (near(me, r.helper, r.helper.talk)) {
        say1(ctx, 'helper', 'tock', b.paidToday() || S.caught
          ? 'Thank you for catching the robber! Come back tomorrow: he always finds a new hiding spot.'
          : 'Welcome to the Clock Tower Bank! Oh no, somebody stole the money! The robber wears black and white stripes. He hides in a new spot every day. Can you find him?');
      } else if (!near(me, r.helper, r.helper.talk + 1.5)) unsay(ctx, 'helper', 'tock');
      // the elevator in the hallway
      if (near(me, r.elevator, r.elevator.talk)) say1(ctx, 'elevator', 'sign', 'Elevator: coming soon!');
      else if (!near(me, r.elevator, r.elevator.talk + 1)) unsay(ctx, 'elevator', 'sign');
      // the robber
      if (sc.robber >= 0 && !S.catching && !S.caught && !(S.retryAt > Date.now())) {
        var spot = CT.ROBBER_SPOTS[sc.robber];
        if (near(me, spot, CT.FIND_DIST)) {
          S.catching = true;
          ctx.emit({ type: 'robber_found', spot: spot.id, day: b.today() });
          b.payRobber().then(function (res) {
            S.catching = false;
            if (res === 'error') { S.retryAt = Date.now() + 4000; ctx.say('Oops! The bank could not save that. Try again in a moment.'); return; }
            S.caught = true; S.caughtAt = Date.now();
            ctx.talk('robber', 'Oh no, you found me! Okay, okay, here is the money back. I am sorry!');
            ctx.say(res === 'paid' ? 'You found the robber! +' + b.lastAmount + ' ' + CT.CREDIT_WORD : res === 'full' ? CT.PURSE_FULL : 'You found him! He already paid you today.');
          });
        }
      }
      if (S.caught && !near(me, CT.ROBBER_SPOTS[CT.robberSpot(b.today())], 5)) ctx.hush('robber');
      // kindness: Mrs. Maple dropped her letters
      var today = b.today(), helped = CT.kindDoneToday(ctx.card, 'letters', today);
      if (!helped) {
        r.letters.forEach(function (lt, i) { if (!S.letters[i] && near(me, lt, 1.3)) { S.letters[i] = 1; ctx.emit({ type: 'letter', n: i }); } });
        var got = S.letters.filter(Boolean).length;
        if (got === 3 && !S.asked) {
          S.asked = 'open';
          CT.kindRecord(ctx.card, 'letters', today); ctx.saveCard();
          ctx.emit({ type: 'kind', what: 'letters', day: today });
          ctx.talk('maple', 'You picked up all my letters! Thank you so much, dear.');
          ctx.talk('tock', 'How do you think Mrs. Maple feels?', CT.FEEL_CHOICES, function (id) {
            S.asked = true;
            ctx.emit({ type: 'feel', what: 'letters', feel: id });
            ctx.talk('tock', id === 'unsure' ? 'That is okay. Look at her smile!' : 'I think so too. A little help can make a whole day better.');
          });
        } else if (near(me, r.maple, r.maple.talk)) {
          if (S.said.maple !== 'm' + got) {
            S.said.maple = 'm' + got;
            ctx.talk('maple', got ? 'Oh, thank you! ' + (3 - got) + ' more to go.' : 'Oh dear, the wind blew my letters all over the floor, and my back is too sore to bend down.');
          }
        } else if (!near(me, r.maple, r.maple.talk + 1.5)) unsay(ctx, 'maple', 'maple');
      } else if (near(me, r.maple, r.maple.talk)) {
        if (S.asked !== 'open') say1(ctx, 'maple', 'maple', 'Thank you again for helping me today, dear.');
      } else if (!near(me, r.maple, r.maple.talk + 1.5)) unsay(ctx, 'maple', 'maple');
    }
  };

  // the surprise that comes back, at the Town Center, from somebody else. Who comes depends on the OLDEST kind act still
  // waiting: Pip for Mrs. Maple's letters; other places add theirs to CT.KIND_GIVERS. They all stand at the same spot.
  CT.PIP = { x: -6.5, z: 6, talk: 2.6 };
  CT.KIND_GIVERS = { letters: { who: 'pip', text: 'Hi! I folded paper stars today, and I saved the shiniest one for you!', pic: 'star' } };
  CT.kindGiver = function (card, today) {
    var ks = (card && Array.isArray(card.kind) ? card.kind : []).filter(function (k) { return k && !k.b && typeof k.d === 'number' && k.d < today; });
    return (ks.length && CT.KIND_GIVERS[ks[0].w]) || CT.KIND_GIVERS.letters;
  };
  var oldCenter = CT.areas.center;
  CT.areas.center = {
    enter: function (ctx) { oldCenter.enter(ctx); },
    leave: function (ctx) { if (S.pipSaid) { S.pipGone = true; ctx.hush(S.pipSaid); } },
    tick: function (ctx) {
      var b = ctx.bank; if (!b || !b.ready) return;
      var m = ctx.me(), today = b.today();
      if (!S.pipSaid && CT.kindPending(ctx.card, today) && near(m, CT.PIP, CT.PIP.talk)) {
        var g = CT.kindGiver(ctx.card, today);
        S.pipSaid = g.who;
        CT.kindReturn(ctx.card, today); ctx.saveCard();
        ctx.emit({ type: 'kind_back', day: today, who: g.who });
        ctx.talk(g.who, g.text, null, null, g.pic);
      } else if (S.pipSaid && !S.pipGone && !near(m, CT.PIP, CT.PIP.talk + 4)) { S.pipGone = true; ctx.hush(S.pipSaid); }
    }
  };

  CT.NPC_NAMES = { tock: 'Mr. Tock', maple: 'Mrs. Maple', robber: 'The robber', pip: 'Pip', sign: 'Sign' };

  // ---------- the coin (her drawing, 12/19): yellow; a big circle with a ring inside; a big C with a line through it;
  // a little c inside it; a Z on the right side ----------
  CT.drawCoin = function (ctx, S2) {
    var c = S2 / 2;
    ctx.clearRect(0, 0, S2, S2);
    ctx.fillStyle = '#f7c928'; ctx.beginPath(); ctx.arc(c, c, S2 * 0.47, 0, 6.2832); ctx.fill();
    ctx.lineWidth = S2 * 0.035; ctx.strokeStyle = '#b8860b'; ctx.stroke();
    ctx.beginPath(); ctx.arc(c, c, S2 * 0.39, 0, 6.2832); ctx.lineWidth = S2 * 0.025; ctx.stroke();
    ctx.strokeStyle = '#8a6100'; ctx.lineCap = 'round';
    ctx.lineWidth = S2 * 0.07; ctx.beginPath(); ctx.arc(c - S2 * 0.05, c, S2 * 0.25, 0.75, 5.53); ctx.stroke();          // big C
    ctx.lineWidth = S2 * 0.045; ctx.beginPath(); ctx.arc(c - S2 * 0.04, c, S2 * 0.11, 0.9, 5.38); ctx.stroke();           // little c
    ctx.lineWidth = S2 * 0.045; ctx.beginPath(); ctx.moveTo(c - S2 * 0.05, c - S2 * 0.33); ctx.lineTo(c - S2 * 0.05, c + S2 * 0.33); ctx.stroke(); // the line through the big C
    ctx.lineWidth = S2 * 0.04; ctx.beginPath();                                                                           // the Z on the right
    ctx.moveTo(c + S2 * 0.21, c - S2 * 0.09); ctx.lineTo(c + S2 * 0.33, c - S2 * 0.09); ctx.lineTo(c + S2 * 0.21, c + S2 * 0.09); ctx.lineTo(c + S2 * 0.33, c + S2 * 0.09);
    ctx.stroke();
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = CT;
})(typeof globalThis !== 'undefined' ? globalThis : this);
