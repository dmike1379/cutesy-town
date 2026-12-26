/* Cutesy Town - housevisit.js (seeing each other inside Your House)
   What it holds:
     1. While she is inside a house (her own, or a friend's to look at), she writes ONE small note, only her own:
          cutesy/visit/<house owner uid>/here/<her uid> = { x, z, f, w, n, l, at }
        x, z = where she stands in the room (tenths of a metre, room coordinates), f = which way she faces (hundredths of a
        radian), w = how many times she waved, n = her town nickname, l = her packed town look, at = server time.
        It is written at most about 3 times a second, only when something changed (and every 20 s to say "still here").
        It is removed when she walks out, goes to another house, leaves town, or her tablet drops off (onDisconnect).
     2. The owner (in her own house) writes her own note there too, so a visitor sees her. Everybody in the house reads
        cutesy/visit/<owner>/here and draws the others: a simple avatar in the town look, gliding to where they are, with a
        name tag. A new one brings a pop-up: "<name> is visiting!" (or "<name> is home!" for the owner), with a Wave button.
        Wave (the pop-up button, the Wave button, or G) makes her wave in everybody's view of the house.
     3. Nothing about the house itself is written here: a visitor still only looks (interior.js). The notes are presence only.
   Names: the town nickname, or her name if Mike set one (names.js, CT.shownName). No names or emails are stored here.
   Sections 1-2 are DATA and LOGIC (Node checks load them); section 3 runs on the page (app.js calls CT.hvAttach). */
(function (G) {
  'use strict';
  var CT = G.CT = G.CT || (typeof require === 'function' ? require('./core.js') : {});

  // ---------- 1. the note ----------
  CT.HV_ROOT = 'cutesy/visit';
  CT.hvPath = function (owner) { return CT.HV_ROOT + '/' + owner + '/here'; };
  CT.HV_SEND_MS = 340;        // at most ~3 notes a second (the rule refuses two notes less than 200 ms apart)
  CT.HV_BEAT_MS = 20000;      // "still here" every 20 s
  CT.HV_STALE = 60000;        // a note older than 60 s is a tablet that went away
  CT.HV_MAX = 6;              // at most 6 people drawn in one house (the town has 6 seats)
  CT.HV_XZ = 80;              // |x|, |z| at most 8 m (the room is 14 x 12 m)
  CT.HV_F = 400;              // |f| at most 4 radians
  CT.HV_W = 10000;            // the wave count goes round at 10000
  var LOOK_RE = /^[A-Za-z0-9#|_ -]{0,400}$/, NICK_RE = /^[A-Za-z]{1,11} [A-Za-z]{1,11}$/;
  function okId(s) { return typeof s === 'string' && /^[A-Za-z0-9_-]{1,128}$/.test(s); }
  CT.hvOkId = okId;
  function int(v) { return typeof v === 'number' && isFinite(v) && Math.floor(v) === v; }
  function clampI(v, m) { v = Math.round(+v || 0); return v < -m ? -m : v > m ? m : v; }
  // my note from where I stand (room coordinates in metres), my facing, my wave count, my nickname and packed look
  CT.hvPack = function (lx, lz, yaw, w, nick, look, TS) {
    var v = { x: clampI(lx * 10, CT.HV_XZ), z: clampI(lz * 10, CT.HV_XZ), f: clampI(yaw * 100, CT.HV_F), w: Math.abs(Math.round(+w || 0)) % CT.HV_W, at: TS };
    if (CT.cleanNick) nick = CT.cleanNick(nick);
    if (typeof nick === 'string' && NICK_RE.test(nick)) v.n = nick;
    if (typeof look === 'string' && LOOK_RE.test(look)) v.l = look;
    return v;
  };
  // a note read from the database: the cleaned note, or null if it is not one (the same checks as the rule)
  CT.hvClean = function (v) {
    if (!v || typeof v !== 'object') return null;
    for (var k in v) if (['x', 'z', 'f', 'w', 'n', 'l', 'at'].indexOf(k) < 0) return null;
    if (!int(v.x) || Math.abs(v.x) > CT.HV_XZ || !int(v.z) || Math.abs(v.z) > CT.HV_XZ || !int(v.f) || Math.abs(v.f) > CT.HV_F) return null;
    if (!int(v.w) || v.w < 0 || v.w >= CT.HV_W || !int(v.at)) return null;
    if (v.n !== undefined && !(typeof v.n === 'string' && NICK_RE.test(v.n))) return null;
    if (v.l !== undefined && !(typeof v.l === 'string' && LOOK_RE.test(v.l))) return null;
    return { x: v.x / 10, z: v.z / 10, yaw: v.f / 100, w: v.w, n: v.n || '', l: v.l || '', at: v.at };
  };
  // a new wave? (the count goes round at HV_W)
  CT.hvWaved = function (was, now) { if (was === now) return false; var d = (now - was + CT.HV_W) % CT.HV_W; return d > 0 && d < CT.HV_W / 2; };
  // the pop-up words for somebody who came in: the owner sees "is visiting", a visitor sees "is home" for the owner
  CT.hvHello = function (name, theyOwn, iOwn) { return theyOwn ? name + ' is home!' : iOwn ? name + ' is visiting!' : name + ' is visiting too!'; };

  // ---------- 2. who is in the house with me (from the notes) ----------
  // all = what cutesy/visit/<owner>/here holds; me = my uid; serverNow = the server's clock. Returns { uid: cleaned note }.
  CT.hvPeople = function (all, me, serverNow) {
    var out = {}, n = 0;
    if (!all || typeof all !== 'object') return out;
    Object.keys(all).sort().forEach(function (u) {
      if (n >= CT.HV_MAX || !okId(u) || u === me) return;
      var v = CT.hvClean(all[u]); if (!v || serverNow - v.at > CT.HV_STALE) return;
      out[u] = v; n++;
    });
    return out;
  };

  // ---------- 3. the page ----------
  // o: { R, db(), uid(), TS(), toast(t), me(), others(), nick(), look(), fake, bus, sync(), playing() }
  var S = CT.hv = { owner: null, ref: null, lref: null, fn: null, listening: false, peers: {}, last: '', lastSend: 0, lastBeat: 0, due: false, waves: 0, offset: 0, o: null, clients: {}, popT: 0 };
  function nowS() { return Date.now() + (S.offset || 0); }
  function room() { return CT.ROOMS && CT.ROOMS.house; }
  function dbFor(uid) {
    var o = S.o;
    // this PC (?fake=1): a pretend-database connection that knows who is signed in, so the pretend rules can check "own note only"
    if (o.fake && G.__townFakeStore && G.__townFakeStore.client) return S.clients[uid] || (S.clients[uid] = G.__townFakeStore.client({ uid: uid }));
    return o.db();
  }
  function shown(u, nick) { return CT.shownName ? CT.shownName(u, nick) : nick; }
  function townLook(u) { var oth = (S.o.others && S.o.others()) || {}; for (var k in oth) if (oth[k] && oth[k].u === u) return oth[k]; return null; }
  function nameOf(u, v) { var t = townLook(u); return shown(u, (v && v.n) || (t && t.tn) || 'Friend'); }

  CT.hvAttach = function (o) {
    if (S.o || typeof document === 'undefined') return;
    S.o = o;
    var css = document.createElement('style');
    css.textContent = [
      '#hvBox { position: absolute; left: calc(10px + var(--sl)); top: calc(58px + var(--st)); display: flex; flex-direction: column; align-items: flex-start; gap: 6px; pointer-events: none; z-index: 4; }',
      '#hvPop { background: rgba(255,248,236,0.97); border: 3px solid #e75ea8; border-radius: 20px; padding: 8px 16px; font-size: 19px; font-weight: bold; color: #3d3350; box-shadow: 0 3px 12px rgba(60,40,90,0.25); max-width: 46vw; }',
      '#hvWave { pointer-events: auto; min-width: 120px; height: 58px; border-radius: 29px; border: 3px solid #fff; background: #f2a541; color: #fff; font-size: 20px; font-weight: bold; box-shadow: 0 3px 12px rgba(60,40,90,0.25); touch-action: manipulation; }',
      '@media (max-height: 460px) { #hvPop { font-size: 16px; padding: 5px 12px; } #hvWave { height: 50px; font-size: 17px; } }',
      '#hud:has(.kitchip:not(.hidden)) #hvBox { top: calc(118px + var(--st)); }'   // below a place chip (Find your elf!, top 64px), never under it
    ].join('\n');
    document.head.appendChild(css);
    var box = document.createElement('div'); box.id = 'hvBox'; box.className = 'hidden';
    box.innerHTML = '<div id="hvPop" class="hidden"></div><button id="hvWave" type="button">\u{1F44B} Wave</button>';
    (document.getElementById('hud') || document.body).appendChild(box);
    var wb = document.getElementById('hvWave');
    ['pointerdown', 'touchstart', 'mousedown'].forEach(function (t) { wb.addEventListener(t, function (e) { e.stopPropagation(); }, { passive: true }); });
    wb.addEventListener('click', function () { if (o.bus) o.bus.emit({ type: 'wave', self: true }); else hvWave(); });
    if (o.bus) o.bus.on('wave', function (e) { if (e.self) hvWave(); });
    if (CT.namesOn) CT.namesOn(function () { for (var u in S.peers) S.peers[u].nick = nameOf(u, S.peers[u].v); resync(); });
    G.addEventListener('pagehide', function () { S.gone = true; leave(); for (var u in S.clients) try { S.clients[u].disconnect(); } catch (e) { /* gone */ } });
  };
  function hvWave() { if (!S.owner) return; S.waves = (S.waves + 1) % CT.HV_W; S.due = true; }
  function resync() { if (S.o && S.o.sync) S.o.sync(); showBox(); }
  function showBox() {
    var box = document.getElementById('hvBox'); if (!box) return;
    box.classList.toggle('hidden', !S.owner || !Object.keys(S.peers).length);
  }
  function popup(text) {
    var p = document.getElementById('hvPop'); if (!p) return;
    CT.setMsg(p, text, function () { clearTimeout(S.popT); p.classList.add('hidden'); }); p.classList.remove('hidden'); showBox();
    clearTimeout(S.popT); S.popT = setTimeout(function () { p.classList.add('hidden'); }, 6000);
    if (S.o.toast) S.o.toast(text);
  }

  function join(owner) {
    var o = S.o, uid = o.uid(), db = dbFor(uid); if (!db || !okId(uid)) return;
    S.owner = owner; S.mine = owner === uid; S.peers = {}; S.last = ''; S.due = true; S.lastSend = 0; S.listening = false; S.db = db;
    try { db.ref('.info/serverTimeOffset').once('value').then(function (sn) { S.offset = sn.val() || 0; }, function () { /* fine */ }); } catch (e) { /* fine */ }
    S.ref = db.ref(CT.hvPath(owner) + '/' + uid); S.lastBeat = 0; S.lastArm = 0;   // the first note also arms onDisconnect
    if (S.mine) listen();          // the owner may always read her own house's notes; a visitor reads once her own note is in
  }
  function listen() {
    if (S.listening || !S.owner) return;
    var owner = S.owner, r = S.db.ref(CT.hvPath(owner));
    S.listening = true; S.lref = r;
    S.fn = function (sn) { if (S.owner === owner) onHere(sn.val()); };
    r.on('value', S.fn, function () { if (S.lref === r) { S.listening = false; S.lref = null; } });   // refused: tried again after the next note
  }
  function leave() {
    if (!S.owner) return;
    if (S.lref && S.fn) try { S.lref.off('value', S.fn); } catch (e) { /* gone */ }
    var ref = S.ref;
    if (ref) { try { ref.onDisconnect().cancel(); } catch (e) { /* fine */ } Promise.resolve().then(function () { return ref.remove(); }).catch(function () { return null; }); }
    var had = Object.keys(S.peers).length;
    S.owner = null; S.ref = null; S.lref = null; S.fn = null; S.listening = false; S.peers = {};
    var p = document.getElementById('hvPop'); if (p) p.classList.add('hidden');
    if (had) resync(); else showBox();
  }
  CT.hvLeave = leave;

  function onHere(all) {
    S.raw = all;
    var o = S.o, me = o.uid(), got = CT.hvPeople(all, me, nowS()), r = room(), changed = false;
    for (var u in got) {
      var v = got[u], p = S.peers[u], wx = r.cx + v.x, wz = r.cz + v.z;
      if (!p) {
        var t = townLook(u);
        p = S.peers[u] = { u: u, hv: 1, room: r.id, v: v, nick: nameOf(u, v), look: v.l ? CT.unpackLook(v.l) : t ? t.look : CT.unpackLook(''), x: wx, z: wz, yaw: v.yaw, tx: wx, tz: wz, tyaw: v.yaw, speed: 0, w: v.w };
        changed = true;
        popup(CT.hvHello(p.nick, u === S.owner, S.mine));
      } else {
        if (v.l && v.l !== p.v.l) { p.look = CT.unpackLook(v.l); changed = true; }
        if (v.n !== p.v.n) { p.nick = nameOf(u, v); changed = true; }
        p.v = v; p.tx = wx; p.tz = wz; p.tyaw = v.yaw;
        if (CT.hvWaved(p.w, v.w)) { if (o.R) o.R.wave('hv_' + u); if (o.toast) o.toast(p.nick + ' waves at you!'); }
        p.w = v.w;
      }
    }
    for (var k in S.peers) if (!got[k]) { if (o.toast) o.toast(S.peers[k].nick + (k === S.owner ? ' went out.' : ' went home.')); delete S.peers[k]; changed = true; }
    if (changed) resync();
  }
  CT.hvOnHere = onHere;

  // every frame (app.js): follow which house she is in, send her note, glide the others
  CT.hvTick = function (dt) {
    var o = S.o; if (!o) return;
    var r = room(), uid = o.uid(), inside = !!(o.R && r && o.R.isInside() === r.id), sh = CT.homeShown;
    var owner = !S.gone && inside && (!o.playing || o.playing()) && okId(uid) && sh && okId(sh.uid) ? sh.uid : null;
    if (owner !== S.owner) { leave(); if (owner) join(owner); }
    if (!S.owner) return;
    var t = Date.now(), m = o.me();
    if (t - S.lastSend >= CT.HV_SEND_MS) {
      var look = o.look ? CT.packLook(o.look()) : '', v = CT.hvPack(m.x - r.cx, m.z - r.cz, m.yaw || 0, S.waves, o.nick ? o.nick() : '', look, o.TS());
      var key = JSON.stringify([v.x, v.z, v.f, v.w, v.n, v.l]);
      var beat = t - S.lastBeat >= CT.HV_BEAT_MS;
      if (S.due || key !== S.last || beat) {
        var ref = S.ref, owner0 = S.owner;
        if (t - S.lastArm >= CT.HV_BEAT_MS) { S.lastArm = t; try { ref.onDisconnect().remove(); } catch (e) { /* fine */ } }    // armed again now and then (after a lost connection it is gone)
        S.last = key; S.due = false; S.lastSend = t; S.lastBeat = t;
        Promise.resolve().then(function () { return ref.set(v); }).then(function () { if (S.owner === owner0 && !S.listening) listen(); },
          function () { if (S.ref === ref) S.last = ''; });   // not on the town list, or too soon: tried again later
      }
    }
    // the others glide toward their notes (about 3 a second)
    var k = Math.min(1, dt * 6), stale = false;
    for (var u in S.peers) {
      var p = S.peers[u];
      if (nowS() - p.v.at > CT.HV_STALE) { stale = true; continue; }
      var dx = p.tx - p.x, dz = p.tz - p.z, d = Math.hypot(dx, dz);
      p.x += dx * k; p.z += dz * k; p.speed = d > 0.05 ? Math.min(6, d * 4) : 0;
      var dy = p.tyaw - p.yaw; while (dy > Math.PI) dy -= 6.2832; while (dy < -Math.PI) dy += 6.2832; p.yaw += dy * k;
    }
    if (stale) onHere(S.raw);
  };
  // the others to draw: the town's players, plus the people in this house (render.js draws only those in the room I am in)
  CT.hvOthers = function (others) {
    var keys = Object.keys(S.peers); if (!keys.length) return others;
    var out = {}; for (var k in others) out[k] = others[k];
    keys.forEach(function (u) { out['hv_' + u] = S.peers[u]; });
    return out;
  };
  // is this player drawn from her house note? (interior.js then does not also draw her from her town seat)
  CT.hvHas = function (u) { return !!S.peers[u]; };
  CT.hvState = function () { return { owner: S.owner, mine: !!S.mine, listening: S.listening, peers: Object.keys(S.peers), waves: S.waves }; };

  if (typeof module !== 'undefined' && module.exports) module.exports = CT;
})(typeof globalThis !== 'undefined' ? globalThis : this);
