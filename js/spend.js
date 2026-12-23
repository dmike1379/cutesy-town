/* Cutesy Town - spend.js (buying things: credits go DOWN for the first time)
   What it holds:
     1. the price list (CT.SHOP_ITEMS): keep = something you own for good (the premium outfits), else something used up
        (food). Prices are Claude's picks inside Mike's range (premium outfits 15 to 20).
     2. the buy step, as the bank record shows it: cutesy/bank/<uid> gets
          c = credits minus the price, b = { i: item id, t: server time } (the last buy), and for a keep item o.<id> = server time.
        CT.buyStepOk(old, nw, now) says whether a write is a fair buy; CT.spendStepOk wraps the bank's own check so a job's
        pay must leave o and b exactly as they were. The real database rule is NOT changed here: until Mike publishes the
        spending rule (STATUS.md has it), the database refuses every buy and the shop says "The shop is still setting up!".
        On this PC (?fake=1&spend=1) the pretend database uses the new rule, to try it.
     3. CT.shopBuy(db, uid, itemId, TS): one transaction. Resolves 'bought', 'poor' (not enough credits), 'owned' (a keep item
        she already has), 'setup' (the rule is not published yet: CT.SPEND_OPEN is false, or the database said no) or 'error'.
   Sections 1-2 load in Node for the checks. */
(function (G) {
  'use strict';
  var CT = G.CT = G.CT || (typeof require === 'function' ? require('./core.js') : {});

  // ---------- 1. what can be bought ----------
  CT.SHOP_ITEMS = {
    gala:    { name: 'Starlight Gala outfit',   price: 15, keep: true, place: 'clothes' },
    arctic:  { name: 'Arctic Explorer outfit',  price: 18, keep: true, place: 'clothes' },
    rocker:  { name: 'Rock Star outfit',        price: 20, keep: true, place: 'clothes' },
    cookie:  { name: 'Cookie',                  price: 1, place: 'grocery' },
    berries: { name: 'Strawberry cup',          price: 2, place: 'grocery' },
    cake:    { name: 'Carrot cake slice',       price: 3, place: 'grocery' }
  };
  CT.SHOP_WORDS = { setup: 'The shop is still setting up!', poor: 'Not enough credits yet. Do a job to earn more!', owned: 'You already have that one!', error: 'Oops! That did not work. Try again in a moment.' };

  // ---------- 2. the buy step ----------
  function num(v) { return typeof v === 'number' && isFinite(v); }
  function sameO(a, b) { a = a || {}; b = b || {}; var ka = Object.keys(a), kb = Object.keys(b); return ka.length === kb.length && ka.every(function (k) { return a[k] === b[k]; }); }
  function sameB(a, b) { if (!a && !b) return true; return !!a && !!b && a.i === b.i && a.t === b.t; }
  // old/nw = the account before and after, now = the server's time: is this a fair buy?
  CT.buyStepOk = function (old, nw, now) {
    if (!old || !nw || typeof nw !== 'object' || !nw.b || typeof nw.b !== 'object') return false;
    var it = CT.SHOP_ITEMS[nw.b.i];
    if (!it || nw.b.t !== now || Object.keys(nw.b).some(function (k) { return k !== 'i' && k !== 't'; })) return false;
    if (CT.stampJobs().some(function (j) { return (nw[j.stamp] === undefined ? null : nw[j.stamp]) !== (old[j.stamp] === undefined ? null : old[j.stamp]); })) return false;
    var c0 = num(old.c) ? old.c : 0;
    if (!num(nw.c) || nw.c % 1 !== 0 || nw.c < 0 || nw.c !== c0 - it.price) return false;
    var o0 = old.o || {}, o1 = nw.o || {};
    if (it.keep) {
      if (num(o0[nw.b.i])) return false;                                    // she has it already
      if (o1[nw.b.i] !== now) return false;
      var rest = {}; for (var k in o1) if (k !== nw.b.i) rest[k] = o1[k];
      return sameO(o0, rest);
    }
    return sameO(o0, o1);
  };
  CT.SPEND_OPEN = true;            // set to true when Mike publishes the spending rule; until then every buy says "still setting up"
  CT.SPEND_RULE = false;           // the pretend database on this PC turns it on with ?fake=1&spend=1 (or a test does)
  var bankOk = CT.bankStepOk;
  // the bank's check with the spending rule on: a buy, or a job's pay / opening that leaves o and b exactly as they were
  CT.spendStepOk = function (old, nw, now) {
    if (!nw || typeof nw !== 'object') return false;
    if (Object.keys(nw).some(function (k) { return k === 'o' || k === 'b'; }) || (old && (old.o || old.b))) {
      if (nw.b && (!old || !sameB(old.b, nw.b))) return CT.buyStepOk(old, nw, now);
      if (!sameO(old && old.o, nw.o) || !sameB(old && old.b, nw.b)) return false;
      if (nw.o && Object.keys(nw.o).some(function (k) { return !CT.SHOP_ITEMS[k] || !num(nw.o[k]); })) return false;
      var a = {}, b = {}, k;
      for (k in (old || {})) if (k !== 'o' && k !== 'b') a[k] = old[k];
      for (k in nw) if (k !== 'o' && k !== 'b') b[k] = nw[k];
      return bankOk(old ? a : null, b, now);
    }
    return bankOk(old, nw, now);
  };
  if (bankOk) CT.bankStepOk = function (old, nw, now) { return CT.SPEND_RULE ? CT.spendStepOk(old, nw, now) : bankOk(old, nw, now); };
  try {
    var q = G.location && G.location.search || '', local = G.location && /^(localhost|127\.0\.0\.1|192\.168\.\d+\.\d+|10\.\d+\.\d+\.\d+)$/.test(G.location.hostname);
    if (local && /[?&]fake=1/.test(q) && /[?&]spend=1/.test(q)) CT.SPEND_RULE = true;
  } catch (e) { /* Node */ }
  CT.ownsItem = function (acct, id) { return !!(acct && acct.o && num(acct.o[id])); };

  // ---------- 3. buying ----------
  CT.shopBuy = function (db, uid, id, TS) {
    var it = CT.SHOP_ITEMS[id], why = null;
    if (!db || !uid || !it) return Promise.resolve('error');
    if (!CT.SPEND_OPEN && !CT.SPEND_RULE) return Promise.resolve('setup');      // the spending rule is not published yet
    return db.ref(CT.BANK_PATH + '/' + uid).transaction(function (cur) {
      cur = cur || { c: 0 };
      var c = num(cur.c) ? cur.c : 0;
      if (it.keep && CT.ownsItem(cur, id)) { why = 'owned'; return undefined; }
      if (c < it.price) { why = 'poor'; return undefined; }
      var nw = {}, k; for (k in cur) nw[k] = cur[k];
      nw.c = c - it.price; nw.b = { i: id, t: TS || { '.sv': 'timestamp' } };
      if (it.keep) { nw.o = {}; for (k in (cur.o || {})) nw.o[k] = cur.o[k]; nw.o[id] = TS || { '.sv': 'timestamp' }; }
      return nw;
    }).then(function (res) { return res && res.committed ? 'bought' : (why || 'error'); },
      function (e) { return /PERMISSION_DENIED|permission/i.test(String(e && (e.code || e.message))) ? 'setup' : 'error'; });
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = CT;
})(typeof globalThis !== 'undefined' ? globalThis : this);
