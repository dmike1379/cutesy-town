/* Cutesy Town - fakeshare.js (TESTS AND TRYING IT ON THIS PC ONLY; never loaded on the real site)
   1. CT.dollRulesOk: the dollhouse rules (dollhouse_rules_snippet.json, plus the house-visit "here" notes: CT.hereOk) played in JavaScript, so the fake database refuses the same
      writes the real one will: only the owner writes her house, a guest writes only her own guest note and her own moves.
   2. CT.dollStore(): a pretend database (fakedb.js) with those rules on top. Tests give the same one to two pages = two players.
   3. CT.sharedStore(localStorage): the same, kept in this browser's localStorage and shared by all its tabs, so two tabs on this PC
      are two players (the town with ?fake=1&shared=1&who=A, a dollhouse with ?fake=1&who=A). Each tab hears the others' changes. */
(function (G) {
  'use strict';
  var N = G.CT = G.CT || {};
  function split(p) { return String(p || '').split('/').filter(Boolean); }
  function clone(v) { return v === undefined || v === null ? null : JSON.parse(JSON.stringify(v)); }
  function resolve(v, now) {
    if (v && typeof v === 'object') {
      if (v['.sv'] === 'timestamp') return now;
      var o = {}, any = false;
      for (var k in v) { var r = resolve(v[k], now); if (r !== null && r !== undefined) { o[k] = r; any = true; } }
      return any ? o : null;
    }
    return v === undefined ? null : v;
  }
  function getOn(root, path) {
    var v = root, ks = split(path);
    for (var i = 0; i < ks.length; i++) { if (!v || typeof v !== 'object') return null; v = v[ks[i]]; if (v === undefined) return null; }
    return v === undefined ? null : v;
  }
  function putOn(root, path, val) {
    var ks = split(path);
    if (!ks.length) return val;
    if (!root || typeof root !== 'object') root = {};
    var o = root;
    for (var i = 0; i < ks.length - 1; i++) { if (!o[ks[i]] || typeof o[ks[i]] !== 'object') o[ks[i]] = {}; o = o[ks[i]]; }
    if (val === null) delete o[ks[ks.length - 1]]; else o[ks[ks.length - 1]] = val;
    return root;
  }
  var GUEST_STALE = 120000;   // a guest note nobody refreshed for 2 minutes may be taken over (same as the rules)

  // pairs = [[path, value]] about to be written by uid. true = the rules allow every one of them.
  N.dollRulesOk = function (data, pairs, uid, now) {
    if (!uid) return pairs.every(function (pv) { var k = split(pv[0]); return !(k[0] === 'cutesy' && /^(dollhouse|home|visit|invite)$/.test(k[1] || '')); });
    var after = clone(data);
    pairs.forEach(function (pv) { after = putOn(after, pv[0], resolve(clone(pv[1]), now)); });
    return pairs.every(function (pv) {
      var ks = split(pv[0]), gone = getOn(after, pv[0]) === null;
      if (ks[0] !== 'cutesy' || !/^(dollhouse|home|visit|invite)$/.test(ks[1] || '')) return true;   // other places keep their own rules
      if (ks.length < 3) return false;
      var who = ks[2];
      if (ks[1] === 'dollhouse' || ks[1] === 'home') return who === uid;
      if (ks[1] === 'invite') {
        if (who === uid) return true;                                       // my own invite: answer it or clear it
        var b = getOn(data, 'cutesy/invite/' + who), a = getOn(after, 'cutesy/invite/' + who);
        if (ks.length !== 3) return false;
        if (!a) return !!b && b.from === uid;                               // the asker takes her ask back
        return a.from === uid && (!b || b.from === uid || now - (+b.at || 0) > GUEST_STALE);
      }
      // visit/<owner>/...
      if (ks.length === 3) return who === uid && gone;                     // the owner may clear the whole visit
      var part = ks[3], bg = getOn(data, 'cutesy/visit/' + who + '/guest'), ag = getOn(after, 'cutesy/visit/' + who + '/guest');
      if (/^(host|live|ox|bye|trip)$/.test(part)) return who === uid;
      if (part === 'here') return ks.length === 5 && N.hereOk(getOn(data, pv[0]), getOn(after, pv[0]), ks[4], uid, now);   // seeing each other in Your House
      if (part === 'guest') {
        if (who === uid) return gone;                                     // the owner can only send the guest home
        if (ag) return ag.u === uid && (!bg || bg.u === uid || now - (+bg.at || 0) > GUEST_STALE);
        return !!bg && bg.u === uid;                                      // the guest leaves
      }
      if (part === 'gx' || part === 'ans') {
        if (who === uid) return gone;                                     // the owner tidies up after a visit
        var g = ag || bg;
        return !!g && g.u === uid;
      }
      return false;
    });
  };

  // cutesy/visit/<owner>/here/<who>: only her own note; small checked fields; server time; not two notes within 200 ms
  N.hereOk = function (b, a, who, uid, now) {
    if (who !== uid) return false;
    if (a === null) return true;                                          // she takes her own note away
    function i(v, m) { return typeof v === 'number' && Math.floor(v) === v && Math.abs(v) <= m; }
    if (!a || typeof a !== 'object' || !Object.keys(a).every(function (k) { return /^(x|z|f|w|n|l|at)$/.test(k); })) return false;
    if (!i(a.x, 80) || !i(a.z, 80) || !i(a.f, 400) || !i(a.w, 9999) || a.w < 0 || typeof a.at !== 'number' || Math.abs(a.at - now) > 5) return false;
    if (a.n !== undefined && !(typeof a.n === 'string' && /^[A-Za-z]{1,11} [A-Za-z]{1,11}$/.test(a.n))) return false;
    if (a.l !== undefined && !(typeof a.l === 'string' && a.l.length <= 400 && /^[A-Za-z0-9#|_ -]*$/.test(a.l))) return false;
    return !b || typeof b.at !== 'number' || a.at - b.at >= 200;
  };
  function withRules(st) {
    var bank = st.rulesOk;
    st.rulesOk = function (pairs, uid, now) { return bank.call(st, pairs, uid, now) && N.dollRulesOk(st.data, pairs, uid, now); };
    return st;
  }
  N.dollStore = function () { return withRules(new N.FakeStore()); };

  // one database for every tab of this browser
  N.sharedStore = function (ls, key) {
    key = key || 'cutesy_fake_shared_db';
    var st = withRules(new N.FakeStore());
    function load() { try { return JSON.parse(ls.getItem(key) || 'null'); } catch (e) { return null; } }
    st.data = load();
    // every listener remembers what it last saw, so a change made in another tab is never missed
    var list = [];
    function track(a) { a.push = function () { for (var i = 0; i < arguments.length; i++) arguments[i].last = clone(st.get(arguments[i].path)); return Array.prototype.push.apply(a, arguments); }; return a; }
    Object.defineProperty(st, 'subs', { get: function () { return list; }, set: function (a) { list = track(a); } });
    st.subs = [];
    function pump() {
      st.subs.slice().forEach(function (s) {
        if (st.subs.indexOf(s) < 0) return;
        var now = clone(st.get(s.path));
        if (JSON.stringify(now) === JSON.stringify(s.last)) return;
        var old = s.last; s.last = now; st._notify(s, old);
      });
    }
    st.write = function (pairs) {
      var self = this, now = this.now();
      this.data = load();
      pairs.forEach(function (pv) { var v = resolve(clone(pv[1]), now); self.bytes += JSON.stringify(v === null ? 'null' : v).length; self._put(pv[0], v); });
      this.writes++;
      try { ls.setItem(key, JSON.stringify(this.data)); } catch (e) { /* full */ }
      pump();
    };
    if (G.addEventListener) G.addEventListener('storage', function (e) { if (e.key === key) { st.data = load(); pump(); } });
    return st;
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = N;
})(typeof globalThis !== 'undefined' ? globalThis : this);
