/* Cutesy Town - dollvisit.js (the dollhouses together: visit a friend's dollhouse, and fly to Korea with a friend)
   1. A player's dollhouse is online once she put it there (the dollhouse offers it): cutesy/dollhouse/<uid>/g says which dollhouse
      it is (Thimblewink House or Starlight House). The pink elevator takes her to HER dollhouse. When friends with an online
      dollhouse are in town it asks "Whose house?": My house, or Visit <nickname>'s house. Visiting opens the friend's dollhouse as a
      guest (?visit=<uid>): she can play there, but nothing she does is ever saved (the dollhouse and the database rules see to that).
   2. The Airport's Gate 1 also offers "Bring a friend" when a friend is in town. The friend is asked "Come along to Korea?" with
      Yes / Not now (only if she wants). Yes: both fly; the trip opens in the asker's dollhouse with the friend as her guest, and
      after the trip both come back to the Airport.
   Database: reads cutesy/dollhouse/<uid>/g; writes only cutesy/invite/<friend uid> (the ask, and her answer). Town nicknames only.
   DATA and LOGIC only (the Node checks load it); app.js attaches it, house.js asks the questions. */
(function (G) {
  'use strict';
  var CT = G.CT = G.CT || (typeof require === 'function' ? require('./core.js') : {});
  var GAMES = CT.DOLL_GAMES = { 'thimblewink-house': 'Thimblewink House', 'starlight-house': 'Starlight House' };
  // the dollhouses live next to the town (dmike1379.github.io/<name>/); on this PC next to it on the test server
  CT.SITE = (G.location && /^https?:$/.test(G.location.protocol) && !/github\.io$/.test(G.location.hostname)) ? new URL('../', G.location.href).href : 'https://dmike1379.github.io/';
  CT.DOLL_KEEP = CT.DOLL_KEEP || '';         // app.js: '&fake=1&shared=1&who=..' while trying it on this PC
  CT.dollUrl = function (g, q) { return CT.SITE + (GAMES[g] ? g : 'thimblewink-house') + '/?' + q + CT.DOLL_KEEP; };
  CT.INVITE_MS = 45000;                      // an ask nobody answered for 45 s goes away
  var MAX = 3;                               // at most 3 friends on one question (the buttons must fit)
  var D = CT.dv = { known: {}, uid: null, o: null, wait: null, inviteRef: null };
  function okId(s) { return typeof s === 'string' && /^[A-Za-z0-9_-]{1,128}$/.test(s); }
  function nickOf(s) { return typeof s === 'string' && /^[A-Za-z][A-Za-z' \-]{0,23}$/.test(s) ? s : 'Friend'; }   // a nickname, or a name Mike set (names.js)
  function now() { return Date.now() + (D.offset || 0); }

  // o: { db(), uid(), TS(), others(), nick(), talk(who, text, choices, cb, pic), hush(who), go(url, how), toast(text), bus }
  CT.dollAttach = function (o) {
    D.o = o;
    var uid = o.uid(), db = o.db();
    if (!db || !okId(uid)) return;
    if (D.uid !== uid) {
      if (D.inviteRef) D.inviteRef.off('value', D.onInvite);
      D.uid = uid; D.known = {}; D.wait = null;
      try { db.ref('.info/serverTimeOffset').once('value').then(function (s) { D.offset = s.val() || 0; }); } catch (e) { /* fine */ }
      D.inviteRef = db.ref('cutesy/invite/' + uid);
      D.onInvite = function (sn) { onInvite(sn.val()); };
      D.inviteRef.on('value', D.onInvite);
      if (o.bus) o.bus.on('join', function (e) { CT.dollLook(e.u); });
    }
    CT.dollLook(uid);
    var others = o.others() || {};
    for (var k in others) CT.dollLook(others[k].u);
  };
  // which dollhouse a player has (read once): a game name, null = none online, undefined = still asking
  CT.dollLook = function (u) {
    if (!okId(u) || !D.o || Object.prototype.hasOwnProperty.call(D.known, u)) return;
    D.known[u] = undefined;
    D.o.db().ref('cutesy/dollhouse/' + u + '/g').once('value').then(function (sn) { var g = sn.val(); D.known[u] = GAMES[g] ? g : null; }, function () { D.known[u] = null; });
  };
  CT.dollReset = function () { if (D.wait) { clearTimeout(D.wait.timer); if (D.wait.ref) D.wait.ref.off('value', D.wait.on); D.wait = null; } };
  // friends in town now: everybody, or only those whose dollhouse is online
  function friends(withHouse) {
    var out = [], others = (D.o && D.o.others()) || {};
    for (var k in others) {
      var f = others[k]; if (!f || !okId(f.u) || f.u === D.uid) continue;
      if (withHouse && !GAMES[D.known[f.u]]) continue;
      out.push({ seat: +k, u: f.u, nick: nickOf(f.nick), g: D.known[f.u] });
      if (out.length >= MAX) break;
    }
    return out;
  }
  CT.dollFriends = friends;
  function bySeat(id, ch) { var s = +String(id).slice(1); return friends(ch === 'v').filter(function (f) { return f.seat === s; })[0] || null; }
  CT.myDollGame = function () { return GAMES[D.known[D.uid]] ? D.known[D.uid] : 'thimblewink-house'; };
  CT.myDollUrl = function () { return CT.dollUrl(CT.myDollGame(), 'from=town'); };

  // ---------- 1. the elevator ----------
  CT.liftText = function () { return friends(true).length ? 'Whose house?' : 'Go to ' + GAMES[CT.myDollGame()] + '?'; };
  CT.liftToast = function () { return 'Up to ' + GAMES[CT.myDollGame()] + '!'; };
  CT.liftChoices = function () {
    var fs = friends(true);
    if (!fs.length) return CT.LIFT_CHOICES;
    return [{ id: 'go', face: '\u{1F3E1}', word: 'My house' }].concat(fs.map(function (f) { return { id: 'v' + f.seat, face: '\u{1F49E}', word: 'Visit ' + f.nick + '\'s house' }; }),
      [{ id: 'stay', face: '\u{1F333}', word: 'Stay in town' }]);
  };
  CT.liftPick = function (ctx, id) {
    if (!/^v\d$/.test(id)) return null;
    var f = bySeat(id, 'v'); if (!f) return null;
    ctx.emit({ type: 'doll_visit', u: f.u });
    return { url: CT.dollUrl(f.g, 'visit=' + f.u + '&from=town'), toast: 'Off to ' + f.nick + '\'s house!' };
  };

  // ---------- 2. Gate 1: bring a friend ----------
  CT.gateUrl = function () { return CT.dollUrl(CT.myDollGame(), 'trip=korea&from=town'); };
  CT.gateChoices = function () {
    if (!friends(false).length || !D.o || !D.uid) return CT.GATE_CHOICES;
    return [CT.GATE_CHOICES[0], { id: 'friend', face: '\u{1F46D}', word: 'Bring a friend' }].concat(CT.GATE_CHOICES.slice(1));
  };
  CT.gatePick = function (ctx, id, door) {
    if (id === 'friend') {
      var fs = friends(false); if (!fs.length) return null;
      door.ask(ctx, 'Who is coming along?', fs.map(function (f) { return { id: 'f' + f.seat, face: '\u{1F49E}', word: f.nick }; }).concat([{ id: 'stay', face: '\u{1F3E1}', word: 'Never mind' }]));
      return 'ask';
    }
    if (!/^f\d$/.test(id)) return null;
    var f = bySeat(id, 'f'); if (!f) return null;
    invite(ctx, f);
    return 'wait';
  };
  function invite(ctx, f) {
    CT.dollReset();
    var o = D.o, db = o.db(), ref = db.ref('cutesy/invite/' + f.u), ans = ref.child('ans');
    var W = D.wait = { u: f.u, nick: f.nick, ref: ans, timer: 0, on: null };
    function done(t) { CT.dollReset(); ref.remove().catch(function () { return null; }); if (t) o.toast(t); }
    W.on = function (sn) {
      var a = sn.val(); if (D.wait !== W || !a) return;
      if (a === 'yes') { CT.dollReset(); ctx.emit({ type: 'doll_trip', with: f.u }); o.go(CT.dollUrl(CT.myDollGame(), 'trip=korea&from=town&with=' + f.u), { back: 'gate', toast: 'Off to Korea with ' + f.nick + '!' }); }
      else done(f.nick + ' can\'t come right now. You can still fly!');
    };
    ref.set({ from: D.uid, n: nickOf(o.nick()), g: CT.myDollGame(), k: 'korea', at: o.TS() }).then(function () { ans.on('value', W.on); },
      function () { done('Could not ask ' + f.nick + ' right now.'); });
    W.timer = setTimeout(function () { if (D.wait === W) done(f.nick + ' didn\'t answer. You can still fly!'); }, CT.INVITE_MS);
    o.toast('Asking ' + f.nick + ' to come along...');
  }
  CT.dollInvite = invite;

  // ---------- the friend who is asked ----------
  CT.NPC_NAMES = CT.NPC_NAMES || {}; CT.NPC_NAMES.invite = 'Korea trip';
  CT.BIG_ASK = CT.BIG_ASK || {}; CT.BIG_ASK.invite = 1;
  function onInvite(inv) {
    var o = D.o; if (!o) return;
    var inTown = false, others = o.others() || {};
    for (var k in others) if (inv && others[k].u === inv.from) inTown = true;
    if (!inv || inv.ans || !okId(inv.from) || inv.from === D.uid || !GAMES[inv.g] || now() - (+inv.at || 0) > CT.INVITE_MS || !inTown) { o.hush('invite'); return; }
    var n = nickOf(CT.shownName ? CT.shownName(inv.from, inv.n) : inv.n), ref = o.db().ref('cutesy/invite/' + D.uid + '/ans');
    o.talk('invite', n + ' is flying to Korea. Come along?', [{ id: 'yes', face: '\u2708\uFE0F', word: 'Yes, let\'s fly!' }, { id: 'no', face: '\u{1F3E1}', word: 'Not now' }], function (id) {
      if (id === 'yes') { ref.set('yes').then(function () { o.go(CT.dollUrl(inv.g, 'visit=' + inv.from + '&trip=korea&from=town'), { back: 'gate', toast: 'Off to Korea with ' + n + '!' }); }, function () { o.toast('That did not work. Try again!'); }); }
      else { ref.set('no').catch(function () { return null; }); o.hush('invite'); }
    }, 'korea');
  }
  CT.dollOnInvite = onInvite;

  if (typeof module !== 'undefined' && module.exports) module.exports = CT;
})(typeof globalThis !== 'undefined' ? globalThis : this);
