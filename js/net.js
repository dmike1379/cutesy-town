/* Cutesy Town - net.js
   Playing together: one town, 6 seats (Mike 12/19: cap at 6). No host: each tablet sends only where ITS OWN character is,
   what it is doing, and its waves (plan: "No chat, no typing"). Everybody reads the 6 seats and draws the others.

   Database layout (Firebase Realtime Database, project family-games, the rules decide who may read or write):
     cutesy/town/seat/<0..5> = { u: uid, d: device id, n: nickname, l: packed look, at: last check-in (server time),
                                 p: { x, z, y (facing), v (speed), w (wave count), a (area number) } }
   A seat belongs to whoever is in it. Taking a seat is a transaction, so two tablets can never sit in one seat.
   A seat whose tablet has not checked in for STALE ms counts as free (the tablet lost its signal).
   The seat is removed by the server when the tablet disconnects, and taken back (same seat if free) when it comes back.
   No emails and no real names here: only the nickname picked from word lists, and the look.
   Works with the real Firebase "compat" database or the test fake (fakedb.js); no drawing in here. */
(function (G) {
  'use strict';
  var CT = G.CT = G.CT || (typeof require === 'function' ? require('./core.js') : {});
  var SEATS = 'cutesy/town/seat';
  CT.SEAT_PATH = SEATS;
  CT.STALE = 90000;          // 90 s without a check-in = gone
  CT.BEAT_MS = 25000;        // check in every 25 s
  CT.SEND_DT = 0.1;          // where I am: at most 10 times a second, only when it changed

  function r1(v) { return Math.round(v * 10); }
  function r2(v) { return Math.round(v * 100); }
  function isDenied(e) { return /permission|denied/i.test(String(e && (e.code || e.message) || e)); }
  CT.isDenied = isDenied;

  // is this seat taken by somebody else right now?
  CT.seatBusy = function (s, me, serverNow) {
    if (!s || !s.u) return false;
    if (s.u === me.uid && s.d === me.device) return false;        // my own seat from before (I dropped out)
    return !(serverNow - (+s.at || 0) > CT.STALE);
  };
  // which seat to try first: my old one, then the lowest free one. -1 = the town is full.
  CT.pickSeat = function (seats, me, serverNow) {
    seats = seats || {};
    for (var i = 0; i < CT.C.MAX_PLAYERS; i++) { var s = seats[i]; if (s && s.u === me.uid && s.d === me.device) return i; }
    for (var j = 0; j < CT.C.MAX_PLAYERS; j++) if (!CT.seatBusy(seats[j], me, serverNow)) return j;
    return -1;
  };

  /* Come into town. me = { uid, device, nick, look (packed) }. bus = CT.createBus().
     opts.TS = the database's "server time" marker. Resolves the town object, or rejects with:
       'full'              all 6 seats are taken (kind message on screen)
       a permission error  this Google account is not on Mike's list for the town */
  CT.joinTown = function (db, me, bus, opts) {
    opts = opts || {};
    var TS = opts.TS || { '.sv': 'timestamp' };
    var seatsRef = db.ref(SEATS), offset = 0, listeners = [], beat = null;
    var town = { seat: -1, others: {}, closed: false, sends: 0, onStatus: opts.onStatus || function () {} };
    function serverNow() { return Date.now() + offset; }
    function mine() { return { u: me.uid, d: me.device, n: me.nick, l: me.look, at: TS }; }

    // try seats in order until one sticks; each try is a transaction (two tablets can never win the same seat)
    function claim(seats) {
      var order = [], first = CT.pickSeat(seats, me, serverNow());
      if (first < 0) return Promise.reject(new Error('full'));
      order.push(first);
      for (var i = 0; i < CT.C.MAX_PLAYERS; i++) if (i !== first) order.push(i);
      function next(k) {
        if (k >= order.length) return Promise.reject(new Error('full'));
        var n = order[k];
        return seatsRef.child(String(n)).transaction(function (cur) {
          if (CT.seatBusy(cur, me, serverNow())) return undefined;   // somebody is in it: leave it alone
          return mine();
        }).then(function (r) {
          if (r && r.committed) return n;
          return next(k + 1);
        }, function () { return next(k + 1); });     // the server said no (its clock says the seat is still busy): try the next
      }
      return next(0);
    }

    function sit(n) {
      town.seat = n;
      var ref = seatsRef.child(String(n));
      town.ref = ref;
      ref.onDisconnect().remove();
      town.lastSent = '';
      return n;
    }

    var ready = db.ref('.info/serverTimeOffset').once('value').then(function (sn) { offset = sn.val() || 0; })
      .then(function () { return seatsRef.once('value'); })                 // permission error here = not on the list
      .then(function (sn) { return claim(sn.val()); })
      .then(sit)
      .then(function () {
        // the other players: everything about them arrives through the bus
        var onSeats = function (sn) {
          var all = sn.val() || {}, seen = {}, now = serverNow();
          for (var i = 0; i < CT.C.MAX_PLAYERS; i++) {
            var s = all[i];
            if (i === town.seat) {
              // somebody took my seat (my tablet was gone too long): say so, the page comes back in
              if (s && s.u && !(s.u === me.uid && s.d === me.device) && !town.closed) bus.emit({ type: 'bumped', seat: i });
              continue;
            }
            if (!s || !s.u || now - (+s.at || 0) > CT.STALE) continue;
            seen[i] = 1;
            var o = town.others[i], p = s.p || {};
            if (!o || o.u !== s.u || o.d !== s.d) {
              if (o) bus.emit({ type: 'leave', seat: i, nick: o.nick });
              o = town.others[i] = { seat: i, u: s.u, d: s.d, nick: CT.cleanNick(s.n) || 'Friend', look: CT.unpackLook(s.l), w: +p.w || 0, l: s.l };
              bus.emit({ type: 'join', seat: i, nick: o.nick, look: o.look, u: o.u, l: s.l });
            }
            var lookNow = CT.unpackLook(s.l), nick = CT.cleanNick(s.n) || 'Friend';
            if (JSON.stringify(lookNow) !== JSON.stringify(o.look) || nick !== o.nick || s.l !== o.l) { o.look = lookNow; o.nick = nick; o.l = s.l; bus.emit({ type: 'restyle', seat: i, nick: nick, look: lookNow, l: s.l }); }   // l: the whole string (a puppy rides on its end, puppy.js)
            if (typeof p.x === 'number') bus.emit({ type: 'rmove', seat: i, x: p.x / 10, z: p.z / 10, yaw: (p.y || 0) / 100, speed: (p.v || 0) / 10, area: p.a || 0 });
            if ((+p.w || 0) > o.w) { o.w = +p.w; bus.emit({ type: 'rwave', seat: i, emote: 'wave' }); }
          }
          for (var k in town.others) if (!seen[k]) { bus.emit({ type: 'leave', seat: +k, nick: town.others[k].nick }); delete town.others[k]; }
        };
        seatsRef.on('value', onSeats);
        listeners.push(function () { seatsRef.off('value', onSeats); });

        // after a lost connection the server removed my seat: take one again (my old one if it is still free)
        var conn = db.ref('.info/connected'), wasOn = false;
        var onConn = function (sn) {
          if (sn.val() === true) {
            if (wasOn && !town.closed) town.rejoin();
            wasOn = true; town.onStatus('online');
          } else if (wasOn) town.onStatus('offline');
        };
        conn.on('value', onConn); listeners.push(function () { conn.off('value', onConn); });

        beat = setInterval(function () { if (!town.closed && town.ref) town.ref.child('at').set(TS); }, CT.BEAT_MS);

        // my own moves and waves come from the bus too
        var wave = 0, pend = null, sendT = 0;
        listeners.push(bus.on('move', function (e) { if (e.self) pend = e; }));
        listeners.push(bus.on('wave', function (e) { if (e.self) { wave++; pend = pend || town.lastMove; town.flush(true); } }));
        town.tick = function (dt) {
          sendT -= dt;
          if (sendT > 0 && !town.force) return;
          sendT = CT.SEND_DT; town.force = false;
          if (pend) town.lastMove = pend;
          var m = town.lastMove;
          if (!m || town.closed || !town.ref) return;
          var v = { x: r1(m.x), z: r1(m.z), y: r2(m.yaw || 0), v: r1(m.speed || 0), w: wave, a: Math.max(0, CT.AREA_IDS.indexOf(CT.areaAt(m.x, m.z))) };
          var txt = JSON.stringify(v);
          pend = null;
          if (txt === town.lastSent) return;
          town.lastSent = txt; town.sends++;
          town.ref.child('p').set(v);
        };
        town.flush = function () { town.force = true; town.tick(0); };
        town.onStatus('in');
        return town;
      });

    town.rejoin = function () {
      return seatsRef.once('value').then(function (sn) { return claim(sn.val()); }).then(sit)
        .then(function () { if (town.lastMove) { town.lastSent = ''; town.flush(); } bus.emit({ type: 'reseated', seat: town.seat }); })
        .catch(function (e) { bus.emit({ type: 'dropped', why: String(e && e.message || e) }); });
    };
    town.leave = function () {
      if (town.closed) return Promise.resolve();
      town.closed = true;
      clearInterval(beat);
      listeners.forEach(function (f) { f(); });
      if (!town.ref) return Promise.resolve();
      town.ref.onDisconnect().cancel();
      return Promise.resolve(town.ref.remove()).catch(function () { return null; });
    };
    return ready;
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = CT;
})(typeof globalThis !== 'undefined' ? globalThis : this);
