/* Cutesy Town - games.js (town games: hide and seek, and tag, in the whole town)
   What it holds:
     1. the games as DATA and LOGIC: one start menu ("Hide and seek" or "Tag"), the round's clock (hide and seek: count to
        20, then 3 minutes of seeking; tag: 3 minutes), who seeks next (in turn: the first time, the one who started it),
        finding and tagging, the hints, the end screen, and the map rule below. The Node checks can load this part.
     2. joining is ALWAYS by choice: a player starts a game from the Games button; friends in town get a "Join?" pop-up
        (Yes / Not now). Nobody is ever pulled in, and "Leave game" is always on screen while she is in one.
     3. the map rule (Mike 12/22): while a round is on, every player IN the game is hidden from the pop-up map of the OTHER
        players in that game (and their name tags too, so a tag over a roof can't give a hider away). Players who are NOT
        in the game still see everybody's dots as usual. Everything comes back when the round ends or she leaves the game.
     4. hide and seek: the seeker's screen is covered by a friendly "Counting to 20..." while the hiders run anywhere in
        town (both blocks, behind buildings, under the tree, in the trolley, hiding inside a parked car, in the house).
        Hiders may sneak while the seeker looks, a little slower. Found = the seeker comes close and taps "Found you!"
        (or bumps into her). Found players cheer and can help look. After 1 minute a soft "warmer / colder" hint, after 2
        minutes the last hiders sparkle. It ends when all are found, or after 3 minutes ("Hiders win!").
     5. tag: one player is "it"; tap or bump another player to tag them, and they are "it". The new "it" waits 3 seconds
        before tagging anyone (no tag-backs). 3 minutes; the end screen shows who was "it" the least.
     6. playing alone: "Play with town helpers": 3 of the town's helpers (Tully, Ms. Skye and Mr. Bramble) hide in good
        spots around town and she seeks, or they play tag with her. Nothing is saved or shared in this mode.
     7. a small reward: CT.GAME_PAY credits (a plain number, Mike can change it), once a day, through the bank like every
        other job (stamp 'g'), so it stays inside the daily most.
   Sharing (players in town only; nothing about real people):
     cutesy/play/game   = { k: 'hide' | 'tag', id, h: who started it, st: 'join' | 'on' | 'end', n: round, t0: round start
                            (server time), sk: the seeker / who is "it", ia: since when (tag), f: { uid: found at },
                            tt: { uid: ms spent "it" }, tg: { uid: tags made }, e: end time, w: 'all' | 'time' | 'left', at }
     cutesy/play/p/<uid> = { g: game id, s: seat, j: joined at, at }     (only her own; she removes it to leave)
   Runs on the page after app.js calls CT.gamesAttach (section 2). No names or emails of real people anywhere in here. */
(function (G) {
  'use strict';
  var CT = G.CT = G.CT || (typeof require === 'function' ? require('./core.js') : {});
  var C = CT.C;

  // ---------- 1. the games as data ----------
  CT.PLAY_PATH = 'cutesy/play';
  CT.GAME = { COUNT: 20, SEEK: 180, TAG: 180, READY: 3, HINT1: 60, HINT2: 120, FIND_R: 3.2, BUMP_R: 1.15, TAG_R: 2.2, SAFE: 3,
    SNEAK: 0.75, LOBBY_MS: 10 * 60 * 1000, OVER_MS: 5 * 60 * 1000 };
  CT.GAME_NAMES = { hide: 'Hide and seek', tag: 'Tag' };
  // the reward: a "fun job" that pays once a day, inside the daily most (core.js). Mike can change the number.
  CT.GAME_PAY = 1;
  if (CT.JOBS && !CT.JOBS.some(function (j) { return j.id === 'townplay'; }))
    CT.JOBS.push({ id: 'townplay', place: 'center', name: 'Play a town game', pay: CT.GAME_PAY, daily: true, state: 'live', stamp: 'g', fun: true });

  function num(v) { return typeof v === 'number' && isFinite(v) ? v : 0; }
  function idOk(s) { return typeof s === 'string' && /^[A-Za-z0-9_-]{1,40}$/.test(s); }
  function uidMap(o, keep) { var out = {}; if (o && typeof o === 'object') Object.keys(o).forEach(function (k) { if (typeof o[k] === 'number' && (!keep || keep(k))) out[k] = o[k]; }); return out; }
  CT.gameClean = function (g) {
    if (!g || typeof g !== 'object' || (g.k !== 'hide' && g.k !== 'tag') || !idOk(g.id)) return null;
    return { k: g.k, id: g.id, h: typeof g.h === 'string' ? g.h : '', st: g.st === 'on' || g.st === 'end' ? g.st : 'join', n: Math.max(0, Math.floor(num(g.n))),
      t0: num(g.t0), sk: typeof g.sk === 'string' ? g.sk : '', ia: num(g.ia), f: uidMap(g.f), tt: uidMap(g.tt), tg: uidMap(g.tg), e: num(g.e),
      w: typeof g.w === 'string' ? g.w : '', at: num(g.at) };
  };
  // where a game is at server time now: { phase: 'none' | 'join' | 'count' | 'seek' | 'ready' | 'run' | 'end', t (s into
  // the phase), left (s left in it), endAt (server ms the round ends) }
  CT.gamePhase = function (g, now) {
    var K = CT.GAME;
    if (!g) return { phase: 'none', t: 0, left: 0 };
    if (g.st === 'join') return now - g.at > K.LOBBY_MS ? { phase: 'none', t: 0, left: 0 } : { phase: 'join', t: (now - g.at) / 1000, left: 0 };
    var endAt = g.k === 'hide' ? g.t0 + (K.COUNT + K.SEEK) * 1000 : g.t0 + (K.READY + K.TAG) * 1000;
    if (g.st === 'end') { var e = g.e || endAt; return now - e > K.OVER_MS ? { phase: 'none', t: 0, left: 0 } : { phase: 'end', t: (now - e) / 1000, left: 0, endAt: e }; }
    var s = (now - g.t0) / 1000;
    if (now >= endAt) return now - endAt > K.OVER_MS ? { phase: 'none', t: 0, left: 0 } : { phase: 'end', t: (now - endAt) / 1000, left: 0, endAt: endAt, timeUp: true };
    if (g.k === 'hide') return s < K.COUNT ? { phase: 'count', t: s, left: K.COUNT - s, endAt: endAt } : { phase: 'seek', t: s - K.COUNT, left: K.COUNT + K.SEEK - s, endAt: endAt };
    return s < K.READY ? { phase: 'ready', t: s, left: K.READY - s, endAt: endAt } : { phase: 'run', t: s - K.READY, left: K.READY + K.TAG - s, endAt: endAt };
  };
  CT.gameLive = function (ph) { return ph === 'count' || ph === 'seek' || ph === 'ready' || ph === 'run'; };
  // the players of game id from cutesy/play/p, oldest join first: [{ u, s, j }]
  CT.gamePlayers = function (p, id, inTown) {
    var out = [];
    Object.keys(p || {}).forEach(function (u) {
      var r = p[u]; if (!r || r.g !== id) return;
      if (inTown && !inTown(u)) return;
      out.push({ u: u, s: Math.floor(num(r.s)), j: num(r.j) });
    });
    out.sort(function (a, b) { return a.j - b.j || (a.u < b.u ? -1 : 1); });
    return out;
  };
  // the map rule: which players' dots (and name tags) the viewer can't see right now
  CT.gameHiddenFor = function (viewer, g, players, now) {
    var hid = {};
    if (!g || !CT.gameLive(CT.gamePhase(g, now).phase)) return hid;
    var inIt = players.some(function (p) { return p.u === viewer; });
    if (!inIt) return hid;                                   // not in the game: she sees everybody
    players.forEach(function (p) { if (p.u !== viewer) hid[p.u] = true; });
    return hid;
  };
  // who seeks (or is "it") next: the one after the last seeker in join order
  CT.nextSeeker = function (players, prev) {
    if (!players.length) return '';
    var i = -1; players.forEach(function (p, k) { if (p.u === prev) i = k; });
    return players[(i + 1) % players.length].u;
  };
  // a new round of game g, started at server time now by player 'who'
  CT.gameNewRound = function (g, players, now, who) {
    var n = (g.n || 0) + 1, sk = n === 1 ? (players.some(function (p) { return p.u === g.h; }) ? g.h : who) : CT.nextSeeker(players, g.sk);
    return { k: g.k, id: g.id, h: g.h, st: 'on', n: n, t0: now, sk: sk, ia: now + (g.k === 'tag' ? CT.GAME.READY * 1000 : 0), f: {}, tt: {}, tg: {}, e: 0, w: '', at: now };
  };
  // hide and seek: seeker (or a found helper) finds hider. Returns the new game record, or null if it does not count.
  CT.gameFind = function (g, finder, hider, players, now) {
    if (!g || g.k !== 'hide' || g.st !== 'on' || CT.gamePhase(g, now).phase !== 'seek') return null;
    if (hider === g.sk || g.f[hider]) return null;
    if (finder !== g.sk && !g.f[finder]) return null;          // only the seeker, or someone already found, can find
    if (!players.some(function (p) { return p.u === hider; })) return null;
    var n = JSON.parse(JSON.stringify(g)); n.f[hider] = now; n.at = now;
    var left = players.filter(function (p) { return p.u !== n.sk && !n.f[p.u]; });
    if (!left.length) { n.st = 'end'; n.e = now; n.w = 'all'; }
    return n;
  };
  // tag: "it" tags someone. Returns the new game record, or null.
  CT.gameTag = function (g, from, to, players, now) {
    if (!g || g.k !== 'tag' || g.st !== 'on' || CT.gamePhase(g, now).phase !== 'run') return null;
    if (g.sk !== from || to === from || now - g.ia < CT.GAME.SAFE * 1000) return null;
    if (!players.some(function (p) { return p.u === to; })) return null;
    var n = JSON.parse(JSON.stringify(g));
    n.tt[from] = (n.tt[from] || 0) + Math.max(0, now - Math.max(n.ia, n.t0 + CT.GAME.READY * 1000));
    n.tg[from] = (n.tg[from] || 0) + 1; n.sk = to; n.ia = now; n.at = now;
    return n;
  };
  // what goes to the database: the live rule for cutesy/play/game/w (pattern /^(|all|time|left)$/) refuses '' and 'all'
  // (only 'time' and 'left' pass), and a refused write ends the whole game for friends (PERMISSION_DENIED). So w is sent only
  // when it is 'time' or 'left'; "all found" is read back from the record itself (gameWhy), no rule change needed.
  CT.gameWire = function (g) {
    if (!g || typeof g !== 'object') return g;
    var n = {}; Object.keys(g).forEach(function (k) { n[k] = g[k]; });
    if (n.w !== 'time' && n.w !== 'left') delete n.w;
    return n;
  };
  // why a shared round ended: 'left' | 'time' | 'all' (all hiders found)
  CT.gameWhy = function (g, players) {
    if (!g) return 'time';
    if (g.w === 'left' || g.w === 'all') return g.w;
    if (g.k === 'hide' && g.st === 'end' && players && players.some(function (p) { return p.u !== g.sk; }) && !CT.hideResult(g, players).notFound.length) return 'all';
    return 'time';
  };
  // the end of a round (time up, or the seeker / "it" left)
  CT.gameEnd = function (g, now, why) {
    if (!g || g.st !== 'on') return null;
    var n = JSON.parse(JSON.stringify(g)), endAt = CT.gamePhase(g, now).endAt || now;
    n.st = 'end'; n.e = Math.min(now, endAt); n.w = why || 'time'; n.at = now;
    return n;
  };
  // results for the end screen
  CT.hideResult = function (g, players) {
    var found = Object.keys(g.f || {}).sort(function (a, b) { return g.f[a] - g.f[b]; });
    var hiders = players.filter(function (p) { return p.u !== g.sk; }).map(function (p) { return p.u; });
    var notFound = hiders.filter(function (u) { return !g.f[u]; });
    return { seeker: g.sk, found: found, first: found[0] || null, last: found.length ? found[found.length - 1] : null, notFound: notFound, hidersWin: notFound.length > 0 };
  };
  CT.tagResult = function (g, players) {
    var end = g.e || CT.gamePhase(g, Date.now()).endAt || g.ia, ms = {};
    players.forEach(function (p) { ms[p.u] = g.tt[p.u] || 0; });
    if (g.sk) ms[g.sk] = (ms[g.sk] || 0) + Math.max(0, end - Math.max(g.ia, g.t0 + CT.GAME.READY * 1000));
    var order = Object.keys(ms).sort(function (a, b) { return ms[a] - ms[b]; });
    return { ms: ms, least: order[0] || null, order: order, tags: g.tg };
  };

  // ---------- good hiding spots for the town helpers (place-local spots, behind buildings and trees) ----------
  CT.HIDE_SPOTS_LOCAL = [
    ['house', 2, -7.4], ['bank', 0, -8.9], ['music', 3, -10], ['clothes', 0, -7.4], ['grocery', -5, -11.4], ['airport', 8, -11.4],
    ['snow', 10, -10.4], ['forest', 9, -7], ['forest', 2, -13.5], ['airport', -15, 9.5]
  ];
  CT.hideSpots = function (world) {
    var out = [];
    CT.HIDE_SPOTS_LOCAL.forEach(function (s) {
      var p = CT.placeById(s[0]); if (!p) return;
      var w = CT.toWorld(p, s[1], s[2]); w.id = s[0] + '_' + out.length; w.yaw = p.face + Math.PI;
      out.push(w);
    });
    if (CT.WEST) {
      var wf = CT.westById && CT.westById('west_forest'), wc = CT.westById && CT.westById('west_center');
      if (wf) { var a = CT.toWorld(wf, -12, -14.4); a.id = 'west_forest'; out.push(a); var a2 = CT.toWorld(wf, -8.5, 2); a2.id = 'west_log'; out.push(a2); }
      if (wc) { var b = CT.toWorld(wc, 0, -5.4); b.id = 'west_fountain'; out.push(b); }
    }
    if (CT.XMAS_TREE && world && CT.xmasSeason && CT.xmasSeason(new Date(), CT.xmasForced ? CT.xmasForced() : null) != null) { out.push({ x: CT.XMAS_TREE.x - 3.4, z: CT.XMAS_TREE.z - 2.6, id: 'tree' }); }
    return out.filter(function (w) { return !world || !CT.blocked(world, w.x, w.z, C.RADIUS + 0.1); });
  };
  CT.HELPERS = ['tully', 'skye', 'bramble'];

  // ---------- 2. on the page ----------
  // opts: the same as vehicles.js gets (R, input, world, db(), uid(), seat(), TS(), toast, me(), others(), emit, bank(),
  // nick(), store, playing(), snap)
  CT.gamesAttach = function (opts) {
    var B = G.BABYLON; if (!B || !opts.R) return;
    var R = opts.R, scene = R.scene, K = CT.GAME;
    function $(id) { return document.getElementById(id); }
    function db() { return opts.db ? opts.db() : null; }
    function uid() { return opts.uid ? opts.uid() : null; }
    function TS() { return opts.TS ? opts.TS() : { '.sv': 'timestamp' }; }
    function others() { return opts.others ? opts.others() : {}; }
    function seatOf(u) { if (u && u === uid()) return opts.seat ? opts.seat() : -1; var o = others(); for (var k in o) if (o[k].u === u) return +k; return -1; }
    function inTown(u) { return !!u && (u === uid() || seatOf(u) >= 0); }
    function nickOf(u) { if (u === uid()) return opts.nick ? opts.nick() : 'You'; var s = seatOf(u), o = others()[s]; return o ? o.nick : 'A friend'; }
    function posOf(u) {
      if (u === uid()) { var m = opts.me(); return { x: m.x, z: m.z, room: CT.roomAt && CT.roomAt(m.x, m.z) ? CT.roomAt(m.x, m.z).id : null }; }
      var o = others()[seatOf(u)]; return o ? { x: o.x, z: o.z, room: o.room || null } : null;
    }
    var offset = 0, offFor = null;
    function serverNow() { return CT.rideServerNow ? CT.rideServerNow() : Date.now() + offset; }
    function emit(e) { if (opts.emit) opts.emit(e); }

    // --- the shared records ---
    var st = { game: null, p: {} }, denied = false, deniedAt = 0, ref = null, refFor = null;
    // a page opened before the database rule for cutesy/play was published is refused; the refused listener is dropped by the
    // database, so it is asked again every RETRY_MS (and right away when she taps Games): no reload needed once the rule is live
    var RETRY_MS = 20000;
    function refused() { denied = true; deniedAt = Date.now(); refFor = null; }
    function retryNow() { if (!denied) return; denied = false; deniedAt = 0; refFor = null; listen(); }
    function listen() {
      var d = db(); if (!d || refFor === d) return;
      if (denied && Date.now() - deniedAt < RETRY_MS) return;
      if (ref) { try { ref.off(); } catch (e) { /* ignore */ } ref = null; }
      refFor = d;
      if (offFor !== d) { offFor = d; Promise.resolve(d.ref('.info/serverTimeOffset').once('value')).then(function (sn) { offset = (sn && sn.val()) || 0; }).catch(function () {}); }
      ref = d.ref(CT.PLAY_PATH);
      ref.on('value', function (sn) {
        var v = sn.val() || {};
        denied = false;
        st.game = CT.gameClean(v.game); st.p = {};
        Object.keys(v.p || {}).forEach(function (u) { var r = v.p[u]; if (r && typeof r.g === 'string') st.p[u] = { g: r.g, s: num(r.s), j: num(r.j), at: num(r.at) }; });
        onShared();
      }, function (e) { if (CT.isDenied && CT.isDenied(e)) refused(); else refFor = null; });
    }
    function noteDenied(e) { if (CT.isDenied && CT.isDenied(e)) { refused(); opts.toast('Games with friends are not ready yet. Try playing with the town helpers!'); } }
    function gameTx(fn) {
      var d = db(); if (!d || denied) return Promise.resolve(null);
      return Promise.resolve(d.ref(CT.PLAY_PATH + '/game').transaction(function (cur) { var r = fn(CT.gameClean(cur), serverNow()); return r === null || r === undefined ? undefined : CT.gameWire(r); }))
        .then(function (res) { return res && res.committed ? CT.gameClean(res.snapshot.val()) : null; }, function (e) { noteDenied(e); return null; });
    }
    function setMine(val) {
      var d = db(); if (!d || denied) return Promise.resolve(false);
      var r = d.ref(CT.PLAY_PATH + '/p/' + uid());
      return Promise.resolve(r.set(val)).then(function () { if (val) { try { r.onDisconnect().remove(); } catch (e) { /* ignore */ } } return true; }, function (e) { noteDenied(e); return false; });
    }
    function players() { return st.game ? CT.gamePlayers(st.p, st.game.id, inTown) : []; }
    function amIn() { var me = uid(); return !!(st.game && st.p[me] && st.p[me].g === st.game.id); }
    function phaseNow() { return solo ? soloPhase() : CT.gamePhase(st.game, serverNow()); }

    // --- the solo game with the town helpers (nothing shared) ---
    var solo = null;     // { k, t0, sk: 'me' | helper id, ia, f: {}, tt: {}, tg: {}, helpers: [{ id, x, z, yaw, av, it }], e, w }
    function soloPhase() { return CT.gamePhase({ k: solo.k, st: solo.e ? 'end' : 'on', t0: solo.t0, e: solo.e, at: solo.t0 }, Date.now()); }

    // --- joining, leaving, starting ---
    var dismissed = {};   // game ids she said "Not now" to
    function startGame(k) {
      closeMenu(); retryNow();
      var me = uid(), id = 'g' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
      if (!Object.keys(others()).length) { opts.toast('Nobody else is in town right now. Play with the town helpers!'); openMenu(); return; }
      gameTx(function (cur, now) {
        var ph = CT.gamePhase(cur, now).phase;
        if (cur && ph !== 'none' && ph !== 'end') return null;      // a game is already going: join that one instead
        return { k: k, id: id, h: me, st: 'join', n: 0, t0: 0, sk: '', ia: 0, f: {}, tt: {}, tg: {}, e: 0, w: '', at: TS() };
      }).then(function (g) {
        if (!g) { if (!denied) { if (st.game) joinGame(); else opts.toast('Could not start a game. Try again!'); } return; }
        if (g.id !== id) { joinGame(); return; }
        setMine({ g: id, s: opts.seat ? opts.seat() : 0, j: TS(), at: TS() });
        emit({ type: 'gameStart', self: true, game: k, id: id });
      });
    }
    function joinGame() {
      var g = st.game; if (!g || amIn()) return;
      leaveSolo();
      if (CT.vehExit) CT.vehExit();
      setMine({ g: g.id, s: opts.seat ? opts.seat() : 0, j: TS(), at: TS() }).then(function (ok) { if (ok) emit({ type: 'gameJoin', self: true, game: g.k, id: g.id }); });
      hideAsk();
    }
    function leaveGame() {
      if (solo) { leaveSolo(); return; }
      var g = st.game, me = uid(), ps = players();
      if (!amIn()) return;
      var ph = CT.gamePhase(g, serverNow()).phase;
      setMine(null);
      var d = db(); if (d) { try { d.ref(CT.PLAY_PATH + '/p/' + me).onDisconnect().cancel(); } catch (e) { /* ignore */ } }
      if (CT.gameLive(ph) && g.sk === me) {
        if (g.k === 'hide' || ps.length <= 2) gameTx(function (cur, now) { return cur && cur.id === g.id && cur.sk === me ? CT.gameEnd(cur, now, 'left') : null; });
        else gameTx(function (cur, now) {     // tag: "it" goes to the next player, so the game goes on
          if (!cur || cur.id !== g.id || cur.sk !== me) return null;
          var rest = ps.filter(function (p) { return p.u !== me; }), n = JSON.parse(JSON.stringify(cur));
          n.tt[me] = (n.tt[me] || 0) + Math.max(0, now - n.ia); n.sk = rest[Math.floor(Math.random() * rest.length)].u; n.ia = now; n.at = now; return n;
        });
      }
      emit({ type: 'gameLeave', self: true, id: g ? g.id : '' });
      endShownFor = null; refreshUi(true);
    }
    function startRound() {
      var g = st.game, me = uid(), ps = players();
      if (!g || !amIn()) return;
      if (ps.length < 2) { opts.toast('Wait for a friend to join, or play with the town helpers!'); return; }
      gameTx(function (cur, now) {
        if (!cur || cur.id !== g.id) return null;
        var ph = CT.gamePhase(cur, now).phase;
        if (CT.gameLive(ph)) return null;
        var n = CT.gameNewRound(cur, CT.gamePlayers(st.p, cur.id, inTown), now, me); n.t0 = TS(); n.at = TS(); n.ia = n.k === 'tag' ? now + K.READY * 1000 : 0; return n;
      }).then(function (n) { if (n) emit({ type: 'roundStart', self: true, game: n.k, round: n.n, seeker: n.sk === me }); });
    }

    // --- the solo game ---
    var helperNodes = [];
    function helperAv(id) { var look = R.npcLook ? R.npcLook(id) : null; return EH_build(look); }
    function EH_build(look) { return G.EH.buildAvatar(scene, look || G.EH.randomAvatar()); }
    function soloStart(k) {
      closeMenu(); if (amIn()) leaveGame();
      if (CT.vehExit) CT.vehExit();
      leaveSolo();
      var spots = CT.hideSpots(opts.world), pick = [];
      while (pick.length < 3 && spots.length) pick.push(spots.splice(Math.floor(Math.random() * spots.length), 1)[0]);
      var m = opts.me();
      solo = { k: k, t0: Date.now(), sk: k === 'hide' ? 'me' : CT.HELPERS[0], ia: Date.now() + K.READY * 1000, f: {}, tt: {}, tg: {}, e: 0, w: '', n: 1, helpers: [] };
      warm = null; warmLast = null;
      CT.HELPERS.forEach(function (id, i) {
        var h = { id: id, av: helperAv(id), x: m.x + (i - 1) * 2.2, z: m.z + 3, yaw: 0, sp: pick[i] || { x: m.x + 10 * i, z: m.z + 10 }, v: 0, wander: Math.random() * 6.28, low: false };
        if (k === 'hide') { h.x = h.sp.x; h.z = h.sp.z; h.yaw = h.sp.yaw || 0; h.low = true; }
        else { var a = i / 3 * 6.283 + 0.5; h.x = m.x + Math.cos(a) * 9; h.z = m.z + Math.sin(a) * 9; var n0 = CT.moveCircle(opts.world, m.x, m.z, h.x - m.x, h.z - m.z, C.RADIUS); h.x = n0.x; h.z = n0.z; }
        solo.helpers.push(h);
      });
      emit({ type: 'soloStart', self: true, game: k });
      refreshUi(true);
    }
    function leaveSolo() {
      if (!solo) return;
      solo.helpers.forEach(function (h) { h.av.dispose(); });
      solo = null; endShownFor = null; refreshUi(true);
    }
    function soloAgain() { var k = solo.k; soloStart(k); }
    function helperPos(id) { var h = solo && solo.helpers.filter(function (x) { return x.id === id; })[0]; return h ? { x: h.x, z: h.z } : null; }
    function soloTick(dt) {
      var ph = soloPhase(), m = opts.me(), now = Date.now();
      if (!CT.gameLive(ph.phase)) { if (!solo.e && ph.timeUp) { solo.e = now; solo.w = 'time'; soloEndPay(); } }
      solo.helpers.forEach(function (h) {
        var moving = false;
        if (solo.k === 'tag' && ph.phase === 'run') {
          var itPos = solo.sk === 'me' ? m : helperPos(solo.sk), dx, dz, d;
          if (solo.sk === h.id) {           // "it": chase the nearest one who is not safe
            var tgts = [{ id: 'me', x: m.x, z: m.z }].concat(solo.helpers.filter(function (o) { return o.id !== h.id; }).map(function (o) { return { id: o.id, x: o.x, z: o.z }; }));
            tgts.sort(function (a, b) { return Math.hypot(a.x - h.x, a.z - h.z) - Math.hypot(b.x - h.x, b.z - h.z); });
            var t = tgts[0]; dx = t.x - h.x; dz = t.z - h.z; d = Math.hypot(dx, dz);
            var ready = now - solo.ia >= K.SAFE * 1000;
            if (d > 0.01) { var s = (ready ? 5.6 : 2) * dt; var n = CT.moveCircle(opts.world, h.x, h.z, dx / d * Math.min(d, s), dz / d * Math.min(d, s), C.RADIUS); h.x = n.x; h.z = n.z; h.yaw = Math.atan2(dx, dz); moving = true; }
            if (ready && d < K.BUMP_R + 0.2) soloTag(h.id, t.id);
          } else if (itPos) {
            dx = h.x - itPos.x; dz = h.z - itPos.z; d = Math.hypot(dx, dz);
            var go = d < 16 ? 5.0 : 1.6;
            if (d >= 16) { h.wander += (Math.random() - 0.5) * dt * 2; dx = Math.sin(h.wander); dz = Math.cos(h.wander); d = 1; }
            var n2 = CT.moveCircle(opts.world, h.x, h.z, dx / d * go * dt, dz / d * go * dt, C.RADIUS);
            if (Math.hypot(n2.x - h.x, n2.z - h.z) < go * dt * 0.3) h.wander += 1.7;     // stuck on a wall: turn
            h.yaw = Math.atan2(n2.x - h.x, n2.z - h.z); h.x = n2.x; h.z = n2.z; moving = true;
          }
        }
        h.speed = moving ? 4 : 0;
      });
      if (solo.k === 'tag' && ph.phase === 'run' && solo.sk === 'me' && now - solo.ia >= K.SAFE * 1000) {     // she is it: bumping tags
        solo.helpers.forEach(function (h) { if (solo.sk === 'me' && Math.hypot(h.x - m.x, h.z - m.z) < K.BUMP_R) soloTag('me', h.id); });
      }
      if (solo.k === 'hide' && ph.phase === 'seek') {
        solo.helpers.forEach(function (h) { if (!solo.f[h.id] && Math.hypot(h.x - m.x, h.z - m.z) < K.BUMP_R + 0.35) soloFind(h.id); });
      }
    }
    function soloFind(id) {
      if (!solo || solo.f[id] || soloPhase().phase !== 'seek') return;
      solo.f[id] = Date.now(); var h = solo.helpers.filter(function (x) { return x.id === id; })[0]; if (h) { h.low = false; h.cheer = 3; }
      emit({ type: 'found', self: true, solo: true, who: id });
      opts.toast('Found ' + (CT.NPC_NAMES[id] || 'a helper') + '!'); cheerSound();
      if (solo.helpers.every(function (x) { return solo.f[x.id]; })) { solo.e = Date.now(); solo.w = 'all'; soloEndPay(); }
    }
    function soloTag(from, to) {
      var now = Date.now();
      if (!solo || solo.sk !== from || now - solo.ia < K.SAFE * 1000 || soloPhase().phase !== 'run') return;
      solo.tt[from] = (solo.tt[from] || 0) + Math.max(0, now - Math.max(solo.ia, solo.t0 + K.READY * 1000));
      solo.tg[from] = (solo.tg[from] || 0) + 1; solo.sk = to; solo.ia = now;
      emit({ type: 'tag', self: true, solo: true, from: from, to: to });
      tagSound();
      opts.toast(to === 'me' ? 'You are it! Count to 3, then tag someone!' : (from === 'me' ? 'You tagged ' : '') + (to === 'me' ? '' : (CT.NPC_NAMES[to] || 'A helper') + (from === 'me' ? '!' : ' is it!')));
    }
    function soloEndPay() { pay(); emit({ type: 'roundEnd', self: true, solo: true, game: solo.k, why: solo.w }); }

    // --- the sounds (made here, no sound files) ---
    var ac = null;
    function audioWake() { try { if (!ac) { var A = G.AudioContext || G.webkitAudioContext; if (A) ac = new A(); } if (ac && ac.resume) ac.resume(); } catch (e) { ac = null; } }
    ['pointerdown', 'keydown', 'touchstart'].forEach(function (t) { G.addEventListener(t, audioWake, { passive: true }); });
    function tone(f, t0, dur, vol, type) { var o = ac.createOscillator(), g = ac.createGain(); o.type = type || 'sine'; o.frequency.value = f; g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(vol, t0 + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur); o.connect(g); g.connect(ac.destination); o.start(t0); o.stop(t0 + dur + 0.05); }
    function cheerSound() { if (!ac) return; try { var t = ac.currentTime + 0.01; [523, 659, 784, 1046].forEach(function (f, i) { tone(f, t + i * 0.09, 0.3, 0.13, 'triangle'); }); } catch (e) { /* no sound */ } }
    function tagSound() { if (!ac) return; try { var t = ac.currentTime + 0.01; tone(880, t, 0.12, 0.15, 'square'); tone(660, t + 0.1, 0.18, 0.12, 'square'); } catch (e) { /* no sound */ } }
    function tickSound() { if (!ac) return; try { tone(1200, ac.currentTime + 0.01, 0.06, 0.06, 'sine'); } catch (e) { /* no sound */ } }

    // --- the reward (once a day, through the bank, inside the daily most) ---
    var paidRound = {};
    function pay() {
      var b = opts.bank ? opts.bank() : null, key = solo ? 'solo' + solo.t0 : (st.game ? st.game.id + ':' + st.game.n : '');
      if (!b || !b.payJob || paidRound[key]) return; paidRound[key] = 1;
      if (b.paidToday && b.paidToday('townplay')) return;
      Promise.resolve(b.payJob('townplay')).then(function (r) { if (r && r.amount > 0) opts.toast('+' + r.amount + ' for playing!'); }, function () { /* the rule may not know this job yet */ });
    }

    // --- what the shared state means for this tablet ---
    var lastRound = '', endShownFor = null, lastFound = {}, lastIt = '';
    function onShared() {
      var g = st.game; if (!g) return;
      var me = uid(), key = g.id + ':' + g.n;
      if (amIn() && key !== lastRound && g.st === 'on') {
        lastRound = key; lastFound = {}; lastIt = g.sk; endShownFor = null; warm = null; warmLast = null;
        if (CT.vehExit && CT.vehBusy && CT.vehBusy()) { /* she may stay in the trolley or hide in a parked car */ }
        if (g.k === 'hide') opts.toast(g.sk === me ? 'You are the seeker! Count to 20...' : 'Hide! ' + nickOf(g.sk) + ' is counting to 20.');
        else opts.toast(g.sk === me ? 'You are it! Tag someone!' : nickOf(g.sk) + ' is it! Run!');
      }
      if (amIn() && g.k === 'hide') Object.keys(g.f).forEach(function (u) {
        if (lastFound[u]) return; lastFound[u] = 1;
        if (u === me) { opts.toast('You were found!'); emit({ type: 'wave', self: true }); }
        else opts.toast(nickOf(u) + ' was found!');
        cheerSound(); emit({ type: 'found', who: u === me ? 'me' : u });
        var s = seatOf(u); if (s >= 0 && R.wave) R.wave(s);
      });
      if (amIn() && g.k === 'tag' && g.sk !== lastIt && g.st === 'on') {
        lastIt = g.sk; tagSound();
        opts.toast(g.sk === me ? 'You are it! Wait 3 seconds, then tag someone.' : nickOf(g.sk) + ' is it!');
        emit({ type: 'tag', it: g.sk === me ? 'me' : g.sk });
      }
    }

    // --- every frame ---
    var warm = null, ui = null, timeT = 0;
    CT.gamesTick = function (dt) {
      listen();
      if (solo) soloTick(dt);
      var g = st.game, me = uid(), now = serverNow();
      if (!solo && g && amIn()) {
        var ph = CT.gamePhase(g, now);
        if (ph.phase === 'end' && g.st === 'on' && ph.timeUp) gameTx(function (cur, n2) { return cur && cur.id === g.id && cur.n === g.n && cur.st === 'on' ? CT.gameEnd(cur, n2, 'time') : null; });
        if (ph.phase === 'end' && endShownFor !== g.id + ':' + g.n && g.n > 0) { endShownFor = g.id + ':' + g.n; pay(); emit({ type: 'roundEnd', self: true, game: g.k, why: CT.gameWhy(g, players()) }); }
        // bumping: the seeker into a hider, "it" into anyone
        var m = opts.me(), ps = players();
        if (ph.phase === 'seek' && (g.sk === me || g.f[me])) ps.forEach(function (p) {
          if (p.u === me || p.u === g.sk || g.f[p.u]) return; var q = posOf(p.u);
          if (q && Math.hypot(q.x - m.x, q.z - m.z) < K.BUMP_R) findIt(p.u);
        });
        if (ph.phase === 'run' && g.sk === me && now - g.ia >= K.SAFE * 1000) ps.forEach(function (p) {
          if (p.u === me) return; var q = posOf(p.u);
          if (q && Math.hypot(q.x - m.x, q.z - m.z) < K.BUMP_R) tagIt(p.u);
        });
      }
      // the join pop-up for friends who are not in it
      if (!solo && g && !amIn()) {
        var ph2 = CT.gamePhase(g, now).phase;
        if ((ph2 === 'join' || CT.gameLive(ph2)) && !dismissed[g.id] && players().length && (opts.playing ? opts.playing() : true)) showAsk(g); else hideAsk();
      } else hideAsk();
      timeT -= dt; if (timeT <= 0) { timeT = 0.2; refreshUi(); }
    };
    function findIt(u) {
      var g = st.game, me = uid();
      if (!g || pending[u]) return; pending[u] = 1;
      gameTx(function (cur, now) { return cur && cur.id === g.id ? CT.gameFind(cur, me, u, CT.gamePlayers(st.p, cur.id, inTown), now) : null; })
        .then(function (n) { delete pending[u]; if (n) emit({ type: 'found', self: true, who: u, by: 'me' }); });
    }
    function tagIt(u) {
      var g = st.game, me = uid();
      if (!g || pending['t' + u]) return; pending['t' + u] = 1;
      gameTx(function (cur, now) { return cur && cur.id === g.id ? CT.gameTag(cur, me, u, CT.gamePlayers(st.p, cur.id, inTown), now) : null; })
        .then(function (n) { delete pending['t' + u]; if (n) emit({ type: 'tag', self: true, to: u }); });
    }
    var pending = {};

    // walking: the seeker can't move while counting; hiders sneak a little slower while the seeker looks
    CT.walkScale = function () {
      var ph = phaseNow().phase, me = uid();
      if (solo) return solo.k === 'hide' && ph === 'count' ? 0 : 1;
      if (!amIn() || !st.game) return 1;
      if (st.game.k === 'hide') { if (ph === 'count' && st.game.sk === me) return 0; if (ph === 'seek' && st.game.sk !== me && !st.game.f[me]) return K.SNEAK; }
      if (st.game.k === 'tag' && ph === 'ready') return st.game.sk === me ? 0 : 1;
      return 1;
    };
    // in a round, the cars are only for hiding in (no driving)
    CT.vehNoDrive = function () { var ph = phaseNow().phase; return (solo || amIn()) && CT.gameLive(ph); };
    // the map rule, and the name tags that go with it
    function hiddenUids() { return st.game && !solo ? CT.gameHiddenFor(uid(), st.game, players(), serverNow()) : {}; }
    function hiddenSeats() { var h = hiddenUids(), out = {}; Object.keys(h).forEach(function (u) { var s = seatOf(u); if (s >= 0) out[s] = true; }); return out; }
    var mapLog = null;
    if (CT.drawTownMap) {
      var baseMap = CT.drawTownMap;
      CT.drawTownMap = function (cv, me, list) {
        var hs = hiddenSeats(), keep = {};
        for (var k in list) if (!hs[k]) keep[k] = list[k];
        mapLog = { shown: Object.keys(keep).map(Number), hidden: Object.keys(hs).map(Number) };
        return baseMap(cv, me, keep);
      };
    }
    // sparkles over the last hiders (after 2 minutes), for whoever is looking
    var starTex = new B.DynamicTexture('gstar', { width: 128, height: 128 }, scene, true), sctx = starTex.getContext();
    sctx.clearRect(0, 0, 128, 128); sctx.fillStyle = '#ffe14d'; sctx.strokeStyle = '#ffffff'; sctx.lineWidth = 6; sctx.beginPath();
    for (var i = 0; i < 10; i++) { var a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 22 : 56; sctx.lineTo(64 + Math.cos(a) * r, 64 + Math.sin(a) * r); }
    sctx.closePath(); sctx.fill(); sctx.stroke(); starTex.update(); starTex.hasAlpha = true;
    var starMat = new B.StandardMaterial('gstarm', scene); starMat.diffuseTexture = starTex; starMat.useAlphaFromDiffuseTexture = true; starMat.emissiveColor = new B.Color3(1, 1, 1); starMat.disableLighting = true; starMat.backFaceCulling = false;
    var stars = [];
    for (var si = 0; si < 6; si++) { var sp = B.MeshBuilder.CreatePlane('gsparkle', { size: 1.2 }, scene); sp.material = starMat; sp.billboardMode = B.Mesh.BILLBOARDMODE_ALL; sp.isPickable = false; sp.renderingGroupId = 1; sp.setEnabled(false); stars.push(sp); }
    var sparkleLog = [];
    scene.onBeforeRenderObservable.add(function () {
      var hs = hiddenSeats(), dt = Math.min(0.1, R.engine.getDeltaTime() / 1000 || 0.016);
      for (var s in hs) { var o = R.charOf ? R.charOf(+s) : null; if (o && o.tag) o.tag.setEnabled(false); }
      // the helpers (solo mode)
      if (solo) solo.helpers.forEach(function (h) {
        var show = !R.isInside(); h.av.root.setEnabled(show);
        h.av.root.position.set(h.x, 0, h.z); h.av.root.rotation.y = h.yaw;
        if (h.cheer > 0) h.cheer -= dt;
        h.av.animate(dt, { speed: h.speed || 0, hidden: h.low && !solo.f[h.id], emote: h.cheer > 0 ? 'cheer' : null, emoteT: h.cheer > 0 ? h.cheer : 0 });
      });
      // sparkles
      var list = [], ph = phaseNow();
      if (ph.phase === 'seek' && ph.t >= K.HINT2) {
        if (solo && solo.k === 'hide') solo.helpers.forEach(function (h) { if (!solo.f[h.id]) list.push({ x: h.x, z: h.z }); });
        else if (st.game && amIn() && (st.game.sk === uid() || st.game.f[uid()])) players().forEach(function (p) { if (p.u === st.game.sk || st.game.f[p.u] || p.u === uid()) return; var q = posOf(p.u); if (q && !q.room) list.push(q); });
      }
      sparkleLog = list;
      var t = performance.now() / 1000;
      stars.forEach(function (m, k) {
        var q = list[k]; m.setEnabled(!!q && !R.isInside());
        if (q) { m.position.set(q.x, 2.9 + Math.sin(t * 3 + k) * 0.25, q.z); m.scaling.setAll(0.85 + Math.sin(t * 6 + k) * 0.2); }
      });
    });

    // --- the buttons and screens ---
    var css = document.createElement('style');
    css.textContent = [
      '#gameUi { position: absolute; inset: 0; pointer-events: none; z-index: 6; }',
      '#gameUi button { pointer-events: auto; touch-action: manipulation; font-family: inherit; }',
      '#gameBar { position: absolute; left: 50%; top: calc(10px + var(--st, 0px)); transform: translateX(-50%); display: flex; gap: 10px; align-items: center; background: rgba(255,250,240,0.96); border: 4px solid #8b5cf6; border-radius: 24px; padding: 6px 8px 6px 16px; font-size: 18px; font-weight: bold; color: #3d3350; white-space: nowrap; pointer-events: auto; }',
      '#gameBar .warm { padding: 2px 10px; border-radius: 12px; background: #ffd6a8; }',
      'body.inGame #toasts, body.inGame #vehInfo { top: calc(86px + var(--st, 0px)); }',
      '@media (max-width: 760px) { #gameBar { top: calc(58px + var(--st, 0px)); white-space: normal; flex-wrap: wrap; justify-content: center; width: max-content; max-width: calc(100vw - 16px); font-size: 16px; padding: 6px 10px; } body.inGame #toasts, body.inGame #vehInfo { top: calc(136px + var(--st, 0px)); } #gamesBtn .gtxt { display: none; } }',
      '#gameBar .warm.cold { background: #cfe6ff; }',
      '#gameBar button { height: 44px; padding: 0 14px; border-radius: 22px; border: 3px solid #fff; background: #e2574c; color: #fff; font-size: 16px; font-weight: bold; }',
      '#gameBar button.go { background: #3c9d6b; }',
      '#gameAct { position: absolute; left: 50%; bottom: calc(18px + var(--sb, 0px)); transform: translateX(-50%); min-width: 220px; height: 80px; border-radius: 40px; border: 5px solid #fff; background: #f08a24; color: #fff; font-size: 28px; font-weight: bold; box-shadow: 0 4px 16px rgba(60,40,90,0.35); }',
      '#gameAct.tag { background: #e75ea8; }',
      '.gcard { position: absolute; left: 50%; top: 50%; transform: translate(-50%, -50%); background: #fff8ec; border: 5px solid #8b5cf6; border-radius: 28px; padding: 18px 22px; text-align: center; pointer-events: auto; box-shadow: 0 6px 24px rgba(60,40,90,0.35); width: min(520px, calc(100vw - 24px)); max-height: calc(100vh - 24px); overflow-y: auto; color: #3d3350; }',
      '.gcard h2 { margin: 4px 0 10px; font-size: 26px; }',
      '.gcard p { font-size: 18px; margin: 6px 0; }',
      '.gcard .row { display: flex; gap: 10px; justify-content: center; flex-wrap: wrap; margin-top: 10px; }',
      '.gcard .row button { min-height: 60px; padding: 0 20px; border-radius: 22px; border: 4px solid #fff; background: #8b5cf6; color: #fff; font-size: 20px; font-weight: bold; box-shadow: 0 3px 10px rgba(60,40,90,0.25); }',
      '.gcard .row button.pink { background: #e75ea8; } .gcard .row button.green { background: #3c9d6b; } .gcard .row button.ghost { background: #fff; color: #3d3350; border-color: #d8c4f5; }',
      '.gcard .pick { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }',
      '.gcard .pick div { background: #fff; border: 3px solid #e7dcf8; border-radius: 22px; padding: 10px; }',
      '.gcard .pick b { display: block; font-size: 22px; margin-bottom: 6px; }',
      '.gcard .pick button { width: 100%; margin: 4px 0; min-height: 52px; border-radius: 18px; border: 3px solid #fff; background: #8b5cf6; color: #fff; font-size: 17px; font-weight: bold; }',
      '.gcard .pick button.solo { background: #3c9d6b; }',
      '.gcard .xb { position: absolute; right: 10px; top: 8px; width: 44px; height: 44px; border-radius: 50%; border: 3px solid #d8c4f5; background: #fff; font-size: 20px; color: #3d3350; }',
      '.gcard ol { text-align: left; font-size: 18px; margin: 6px auto; display: inline-block; }',
      '#gameCover { position: absolute; inset: 0; background: linear-gradient(160deg, #ffd9ec 0%, #e2d4ff 55%, #c9e6ff 100%); display: flex; flex-direction: column; align-items: center; justify-content: center; pointer-events: auto; color: #3d3350; z-index: 2; }',
      '#gameCover .n { font-size: 150px; font-weight: bold; line-height: 1; color: #8b5cf6; text-shadow: 0 6px 0 #fff; }',
      '#gameCover .t { font-size: 30px; font-weight: bold; margin: 10px; }',
      '#gameCover .s { font-size: 19px; opacity: 0.85; }',
      '#gameCover button { margin-top: 20px; height: 52px; padding: 0 20px; border-radius: 26px; border: 3px solid #fff; background: #e2574c; color: #fff; font-size: 18px; font-weight: bold; }',
      '#gamesBtn { background: #ffe3a8; }',
      '@media (max-height: 520px) { #gameCover .n { font-size: 96px; } #gameAct { height: 64px; font-size: 22px; } .gcard h2 { font-size: 21px; } .gcard .row button { min-height: 50px; font-size: 17px; } }'
    ].join('\n');
    document.head.appendChild(css);
    ui = document.createElement('div'); ui.id = 'gameUi';
    ui.innerHTML = '<div id="gameBar" class="hidden"></div><button id="gameAct" class="hidden"></button>' +
      '<div id="gameAsk" class="gcard hidden"></div><div id="gameMenu" class="gcard hidden"></div><div id="gameEnd" class="gcard hidden"></div><div id="gameCover" class="hidden"></div>';
    ($('hud') || document.body).appendChild(ui);
    ['pointerdown', 'touchstart', 'mousedown'].forEach(function (t) { ui.addEventListener(t, function (ev) { if (ev.target.closest('button,.gcard,#gameCover,#gameBar')) ev.stopPropagation(); audioWake(); }, { passive: true }); });
    // the Games button, next to Map
    var gb = document.createElement('button'); gb.className = 'mini'; gb.id = 'gamesBtn'; gb.innerHTML = '\u{1F3B2}<span class="gtxt"> Games</span>'; gb.title = 'Town games';
    var tr = $('topRight'); if (tr) tr.insertBefore(gb, $('mapBtn'));
    gb.addEventListener('click', function () { if (opts.playing && !opts.playing()) return; if (solo || amIn()) { opts.toast('You are in a game. Tap "Leave game" first.'); return; } retryNow(); openMenu(); });

    function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
    function openMenu() {
      var g = st.game, ph = g ? CT.gamePhase(g, serverNow()).phase : 'none', h = '<button class="xb" data-g="close">\u2715</button><h2>Town games</h2>';
      if (g && ph !== 'none' && ph !== 'end' && players().length) h += '<p>' + esc(nickOf(g.h)) + ' started ' + CT.GAME_NAMES[g.k] + '.</p><div class="row"><button class="green" data-g="join">Join ' + CT.GAME_NAMES[g.k] + '</button></div><p class="small">or play with the town helpers:</p>';
      h += '<div class="pick"><div><b>\u{1F648} Hide and seek</b>' + (Object.keys(others()).length ? '<button data-g="start_hide">With friends</button>' : '') + '<button class="solo" data-g="solo_hide">With town helpers</button></div>' +
        '<div><b>\u{1F3C3} Tag</b>' + (Object.keys(others()).length ? '<button data-g="start_tag">With friends</button>' : '') + '<button class="solo" data-g="solo_tag">With town helpers</button></div></div>';
      $('gameMenu').innerHTML = h; $('gameMenu').classList.remove('hidden');
    }
    function closeMenu() { $('gameMenu').classList.add('hidden'); }
    var askFor = null;
    function showAsk(g) {
      if (askFor === g.id + g.st) return; askFor = g.id + g.st;
      $('gameAsk').innerHTML = '<h2>' + (g.k === 'hide' ? '\u{1F648}' : '\u{1F3C3}') + ' Join ' + CT.GAME_NAMES[g.k].toLowerCase() + '?</h2><p>' + esc(nickOf(g.h)) + ' wants to play ' + CT.GAME_NAMES[g.k].toLowerCase() + ' in the whole town.</p>' +
        '<div class="row"><button class="green" data-g="yes">Yes!</button><button class="ghost" data-g="no">Not now</button></div>';
      $('gameAsk').classList.remove('hidden');
      emit({ type: 'gameAsk', game: g.k, id: g.id });
    }
    function hideAsk() { if (askFor === null) return; askFor = null; $('gameAsk').classList.add('hidden'); }
    function nameOf(u) { return solo ? (u === 'me' ? 'You' : (CT.NPC_NAMES[u] || 'A helper')) : (u === uid() ? 'You' : nickOf(u)); }
    var barKey = '', actKey = '', coverKey = '', endKey = '';
    function refreshUi(force) {
      if (force) { barKey = actKey = coverKey = endKey = '!'; }
      var g = solo || st.game, me = solo ? 'me' : uid(), inGame = !!solo || amIn(), ph = inGame ? phaseNow() : { phase: 'none' }, bar = '', act = '', cover = '', end = '';
      var m = opts.me(), ps = solo ? [{ u: 'me' }].concat(solo.helpers.map(function (h) { return { u: h.id }; })) : players();
      var pos = solo ? function (u) { return u === 'me' ? { x: m.x, z: m.z } : helperPos(u); } : posOf;
      var found = g && g.f ? g.f : {};
      if (inGame) {
        var name = CT.GAME_NAMES[g.k], left = Math.max(0, Math.ceil(ph.left || 0)), clock = Math.floor(left / 60) + ':' + ('0' + left % 60).slice(-2);
        if (ph.phase === 'join') {
          bar = '\u{1F3B2} ' + name + ': ' + ps.length + ' playing' + (ps.length < 2 ? ', waiting for a friend' : '') + ' <button class="go" data-g="go"' + (ps.length < 2 ? ' disabled' : '') + '>Start!</button>';
        } else if (ph.phase === 'count') {
          bar = (g.sk === me ? 'You count' : '\u{1F648} Hide! ' + esc(nameOf(g.sk)) + ' counts') + ' \u00B7 ' + Math.ceil(ph.left) + '';
          if (g.sk === me) cover = '<div class="t">Counting to 20...</div><div class="n">' + Math.min(20, Math.floor(ph.t) + 1) + '</div><div class="s">No peeking! Everybody is hiding.</div>';
        } else if (ph.phase === 'seek') {
          var hidersLeft = ps.filter(function (p) { return p.u !== g.sk && !found[p.u]; }).length;
          bar = (g.sk === me ? '\u{1F50E} Find them!' : found[me] ? '\u{1F389} Found! Help look' : '\u{1F92B} Sneak and hide') + ' \u00B7 ' + hidersLeft + ' hiding \u00B7 ' + clock;
          if ((g.sk === me || found[me]) && ph.t >= K.HINT1 && warm) bar += ' <span class="warm' + (warm === 'Colder...' ? ' cold' : '') + '">' + warm + '</span>';
          if (g.sk === me || found[me]) {
            var near = null, nd = 1e9;
            ps.forEach(function (p) { if (p.u === me || p.u === g.sk || found[p.u]) return; var q = pos(p.u); if (!q) return; var d = Math.hypot(q.x - m.x, q.z - m.z); if (d < nd) { nd = d; near = p.u; } });
            if (near && nd < K.FIND_R && !(pos(near).room && pos(near).room !== (CT.roomAt && CT.roomAt(m.x, m.z) ? CT.roomAt(m.x, m.z).id : null))) act = '<span data-find="' + esc(near) + '">\u{1F440} Found you!</span>';
            warmTick(nd);
          }
        } else if (ph.phase === 'ready') {
          bar = g.sk === me ? 'You are it! Ready...' : '\u{1F3C3} ' + esc(nameOf(g.sk)) + ' is it! Run!';
        } else if (ph.phase === 'run') {
          var safe = Math.max(0, Math.ceil((g.ia + K.SAFE * 1000 - (solo ? Date.now() : serverNow())) / 1000));
          bar = (g.sk === me ? '\u{1F449} You are it!' + (safe ? ' Wait ' + safe : ' Tag someone') : '\u{1F3C3} ' + esc(nameOf(g.sk)) + ' is it') + ' \u00B7 ' + clock;
          if (g.sk === me && !safe) {
            var tn = null, td = 1e9;
            ps.forEach(function (p) { if (p.u === me) return; var q = pos(p.u); if (!q) return; var d = Math.hypot(q.x - m.x, q.z - m.z); if (d < td) { td = d; tn = p.u; } });
            if (tn && td < K.TAG_R) act = '<span data-tag="' + esc(tn) + '">\u270B Tag!</span>';
          }
        } else if (ph.phase === 'end') {
          end = endScreen(g, ps);
        }
        if (ph.phase !== 'end') bar += ' <button data-g="leave">Leave game</button>';
      }
      if (bar !== barKey) { barKey = bar; $('gameBar').innerHTML = bar; $('gameBar').classList.toggle('hidden', !bar); }
      if (act !== actKey) { actKey = act; var ab = $('gameAct'); ab.innerHTML = act; ab.classList.toggle('hidden', !act); ab.classList.toggle('tag', /data-tag/.test(act)); }
      if (cover !== coverKey) {
        if (cover && coverKey && coverKey !== '!' && cover.slice(-60) !== coverKey.slice(-60)) tickSound();
        coverKey = cover; $('gameCover').innerHTML = cover ? cover + '<button data-g="leave">Leave game</button>' : ''; $('gameCover').classList.toggle('hidden', !cover);
      }
      if (end !== endKey) { endKey = end; $('gameEnd').innerHTML = end; $('gameEnd').classList.toggle('hidden', !end); }
      var hasBar = !!bar; document.body.classList.toggle('inGame', hasBar);
    }
    var warmLast = null, warmT = 0;
    function warmTick(d) {
      var now = Date.now(); if (now - warmT < 1500) return; warmT = now;
      if (warmLast != null && d < 900) { if (d < warmLast - 0.8) warm = 'Warmer!'; else if (d > warmLast + 0.8) warm = 'Colder...'; }
      warmLast = d;
    }
    function endScreen(g, ps) {
      var h = '';
      if (g.k === 'hide') {
        var r = CT.hideResult(g, ps);
        h += '<h2>' + (r.hidersWin ? '\u{1F389} Hiders win!' : '\u{1F50E} All found!') + '</h2>';
        if (g.w === 'left') h += '<p>The seeker left the game.</p>';
        if (r.found.length) h += '<p>Found first: <b>' + esc(nameOf(r.first)) + '</b>' + (r.found.length > 1 ? '<br>Found last: <b>' + esc(nameOf(r.last)) + '</b>' : '') + '</p>';
        if (r.notFound.length) h += '<p>Never found: <b>' + r.notFound.map(function (u) { return esc(nameOf(u)); }).join(', ') + '</b></p>';
      } else {
        var t = CT.tagResult(g, ps);
        h += '<h2>\u23F0 Time is up!</h2><p>"It" the least: <b>' + esc(nameOf(t.least)) + '</b></p><ol>' + t.order.map(function (u) { return '<li>' + esc(nameOf(u)) + ': ' + Math.round(t.ms[u] / 1000) + ' s it</li>'; }).join('') + '</ol>';
      }
      h += '<div class="row"><button class="pink" data-g="again">Play again</button><button class="ghost" data-g="town">Back to town</button></div>';
      return h;
    }
    ui.addEventListener('click', function (ev) {
      var b = ev.target.closest('button'); if (!b) return;
      ev.preventDefault();
      var v = b.getAttribute('data-g'), fs = b.querySelector('[data-find]') || (b.hasAttribute('data-find') ? b : null), tg = b.querySelector('[data-tag]');
      if (b.id === 'gameAct') {
        if (fs) { var u = fs.getAttribute('data-find'); if (solo) soloFind(u); else findIt(u); }
        else if (tg) { var t = tg.getAttribute('data-tag'); if (solo) soloTag('me', t); else tagIt(t); }
      }
      else if (v === 'close') closeMenu();
      else if (v === 'start_hide' || v === 'start_tag') startGame(v.slice(6));
      else if (v === 'solo_hide' || v === 'solo_tag') soloStart(v.slice(5));
      else if (v === 'join' || v === 'yes') { closeMenu(); joinGame(); }
      else if (v === 'no') { if (st.game) dismissed[st.game.id] = true; hideAsk(); emit({ type: 'gameNotNow', id: st.game ? st.game.id : '' }); }
      else if (v === 'go') startRound();
      else if (v === 'leave' || v === 'town') leaveGame();
      else if (v === 'again') { if (solo) soloAgain(); else startRound(); }
      refreshUi();
    });

    CT.gamesReset = function () {
      if (solo) leaveSolo();
      if (amIn()) setMine(null);
      refFor = null; if (ref) { try { ref.off(); } catch (e) { /* ignore */ } ref = null; }
      st = { game: null, p: {} }; hideAsk(); closeMenu(); refreshUi(true);
    };

    // test hooks (this PC and the home network only)
    CT.gameDebug = { state: function () { return { game: st.game, p: st.p, inGame: amIn(), phase: phaseNow(), players: players().map(function (p) { return p.u; }), denied: denied, solo: solo ? { k: solo.k, sk: solo.sk, f: solo.f, helpers: solo.helpers.map(function (h) { return { id: h.id, x: h.x, z: h.z }; }), e: solo.e } : null }; },
      map: function () { return mapLog; }, hidden: function () { return hiddenUids(); }, sparkles: function () { return sparkleLog.slice(); }, warm: function () { return warm; },
      start: startGame, join: joinGame, leave: leaveGame, go: startRound, solo: soloStart, find: findIt, tag: tagIt, soloFind: soloFind, soloTag: soloTag,
      soloShift: function (ms) { if (solo) { solo.t0 -= ms; solo.ia -= ms; } }, openMenu: openMenu };
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = CT;
})(typeof globalThis !== 'undefined' ? globalThis : this);
