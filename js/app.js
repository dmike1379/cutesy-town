/* Cutesy Town - app.js
   The page: Google sign-in and the town's own list, the character maker, walking around, the map, the menu,
   and playing together (net.js). Every move and event goes through one bus (CT.bus).
   Signed out = only the sign-in button. Signed in but not on the list = a kind "ask Mike" screen.
   The LIST lives only in the database (cutesy/allow), and the database rules do the locking, not this page.
   Test mode (?fake=1, only on this PC or the home network): an in-memory database and a pretend Google account. */
(function (G) {
  'use strict';
  var CT = G.CT, EH = G.EH;
  function $(id) { return document.getElementById(id); }
  var params = new URLSearchParams(location.search);
  var LOCAL = /^(localhost|127\.0\.0\.1|192\.168\.\d+\.\d+|10\.\d+\.\d+\.\d+)$/.test(location.hostname);
  var FAKE = LOCAL && params.get('fake') === '1';
  var DEBUG = LOCAL && (params.get('debug') === '1' || FAKE);
  // &shared=1: one pretend database for every tab of this browser (fakeshare.js), &who=A: this tab is pretend player A
  var SHARED = FAKE && params.get('shared') === '1', WHO = FAKE && /^[A-Za-z0-9]{1,12}$/.test(params.get('who') || '') ? params.get('who') : '';
  if (WHO) G.__townFakeGoogle = { uid: 'uFake' + WHO, email: 'player-' + WHO.toLowerCase() + '@example.com', name: 'Player ' + WHO };
  // &emu=9123&who=A (test only, this PC, never with fake): the real Firebase SDK on the local database emulator, so the REAL
  // rules are enforced; pretend player A = uid uEmuA, email player-a@example.com. Inert on github.io (LOCAL is false there).
  var EMU = LOCAL && !FAKE && /^\d{4,5}$/.test(params.get('emu') || '') && /^[A-Za-z0-9]{1,12}$/.test(params.get('who') || '') ?
    { port: +params.get('emu'), ns: /^[a-z0-9-]{3,40}$/.test(params.get('ns') || '') ? params.get('ns') : 'cutesy-emu',
      user: { uid: 'uEmu' + params.get('who'), email: 'player-' + params.get('who').toLowerCase() + '@example.com' } } : null;
  function EmuAuth(u) { this.u = u; this.on = false; this.subs = []; }
  EmuAuth.prototype.onUser = function (f) { var s = this; this.subs.push(f); Promise.resolve().then(function () { f(s.on ? s.u : null); }); };
  EmuAuth.prototype.signIn = function () { var s = this; s.on = true; s.subs.forEach(function (f) { f(s.u); }); return Promise.resolve(); };
  EmuAuth.prototype.signOut = function () { var s = this; s.on = false; s.subs.forEach(function (f) { f(null); }); return Promise.resolve(); };
  if (FAKE) CT.DOLL_KEEP = '&fake=1' + (WHO ? '&who=' + WHO : '');   // the dollhouses on this PC use the same pretend database
  var SDK = 'https://www.gstatic.com/firebasejs/10.12.2/';
  var store = null; try { store = G.localStorage; } catch (e) { /* private mode */ }

  // ---------- this tablet ----------
  function deviceId() {
    var id = null;
    try { id = store && store.getItem('cutesy_town_device'); } catch (e) { /* ignore */ }
    if (!id) { id = 'd' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4); try { store.setItem('cutesy_town_device', id); } catch (e) { /* ignore */ } }
    return id;
  }
  function loadCard() { try { return CT.cleanCard(JSON.parse((store && store.getItem('cutesy_town_card')) || 'null')); } catch (e) { return CT.newCard(); } }
  function saveCard() { try { if (store) store.setItem('cutesy_town_card', JSON.stringify(card)); } catch (e) { /* ignore */ } }
  var card = loadCard();
  if (!card.nick) card.nick = CT.randomNick();

  // ---------- her character on her Google account: cutesy/card/<uid> = { n: nickname, l: packed look, at: server time } ----------
  // So a new tablet or phone knows her right away (no making her character again). The tablet's own card stays as the
  // offline copy. The look saved here is the PLAIN look (CT.packLook, never the seat's puppy code). A refused or failed
  // read = no card (the look screen opens as before); a refused write is ignored.
  CT.CARD_PATH = 'cutesy/card';
  var cardSent = '';
  function cardOk(v) {
    if (!v || typeof v !== 'object' || typeof v.l !== 'string' || !v.l || v.l.length > 400 || !/^[#A-Za-z0-9|]+$/.test(v.l)) return null;
    var n = CT.cleanNick(v.n);
    return n ? { nick: n, look: CT.unpackLook(v.l) } : null;
  }
  function readAccountCard(uid) {
    if (!db || !uid) return Promise.resolve(null);
    return Promise.resolve(db.ref(CT.CARD_PATH + '/' + uid).once('value')).then(function (sn) { return cardOk(sn && sn.val()); }, function () { return null; });
  }
  function useAccountCard(rc, uid) {
    card.nick = rc.nick; card.look = rc.look; saveCard();
    cardSent = uid + '#' + card.nick + '#' + CT.packLook(card.look);
  }
  function pushCard() {
    if (!db || !google || !google.uid || !card.look || !card.nick) return;
    var l = CT.packLook(card.look), key = google.uid + '#' + card.nick + '#' + l;   // per account: a second girl on this tablet still gets her own card
    if (key === cardSent) return;
    cardSent = key;
    Promise.resolve(db.ref(CT.CARD_PATH + '/' + google.uid).set({ n: card.nick, l: l, at: TS })).catch(function () { cardSent = ''; });
  }

  // ---------- the database and sign-in: real Firebase, or the test fakes ----------
  var dbPromise = null, auth = null;
  function addScript(src) {
    return new Promise(function (ok, bad) { var s = document.createElement('script'); s.src = src; s.async = false;
      s.onload = function () { ok(); }; s.onerror = function () { bad(new Error('load ' + src)); }; document.head.appendChild(s); });
  }
  function getDb() {
    if (dbPromise) return dbPromise;
    if (FAKE) {
      dbPromise = (CT.FakeStore ? Promise.resolve() : addScript('js/fakedb.js')).then(function () { return SHARED && !CT.sharedStore ? addScript('js/fakeshare.js') : null; }).then(function () {
        if (!G.__townFakeStore && SHARED) G.__townFakeStore = CT.sharedStore(G.localStorage);
        if (!G.__townFakeStore) {
          G.__townFakeStore = new CT.FakeStore();
          // trying days on this PC: &day=1 = the pretend SERVER is 1 day ahead (tomorrow); the pretend bank is kept across reloads
          G.__townFakeStore.skew = (+params.get('day') || 0) * CT.DAY_MS;
          if (store) G.__townFakeStore.keepBank(store, 'cutesy_town_fake_bank');
        }
        auth = new CT.FakeAuth(SHARED ? G.sessionStorage : null);
        return { db: G.__townFakeStore.client(), TS: CT.FAKE_TS };
      });
    } else {
      dbPromise = (G.firebase && G.firebase.database && G.firebase.auth ? Promise.resolve() :
        addScript(SDK + 'firebase-app-compat.js').then(function () { return addScript(SDK + 'firebase-auth-compat.js'); })
          .then(function () { return addScript(SDK + 'firebase-database-compat.js'); }))
        .then(function () {
          var cfg = G.FAMILY_GAMES_FIREBASE;
          if (!cfg) throw new Error('no config');
          if (EMU) {     // test only (this PC): the local database emulator with the REAL rules, a pretend Google account
            var ecfg = Object.assign({}, cfg, { databaseURL: 'https://' + EMU.ns + '.firebaseio.com' }), eapp;
            try { eapp = G.firebase.app('cutesyemu'); } catch (e) { eapp = G.firebase.initializeApp(ecfg, 'cutesyemu'); }
            var edb = eapp.database();
            edb.useEmulator('127.0.0.1', EMU.port, { mockUserToken: { sub: EMU.user.uid, user_id: EMU.user.uid, email: EMU.user.email, email_verified: true, firebase: { sign_in_provider: 'google.com', identities: {} } } });
            auth = new EmuAuth(EMU.user);
            return { db: edb, TS: G.firebase.database.ServerValue.TIMESTAMP };
          }
          var app; try { app = G.firebase.app('cutesytown'); } catch (e) { app = G.firebase.initializeApp(cfg, 'cutesytown'); }
          auth = googleAuth(app.auth());
          return { db: app.database(), TS: G.firebase.database.ServerValue.TIMESTAMP };
        });
    }
    dbPromise.catch(function () { dbPromise = null; });
    return dbPromise;
  }
  // a popup, as in the sketch app (a redirect comes back signed out on github.io)
  function googleAuth(fa) {
    var google = new G.firebase.auth.GoogleAuthProvider();
    google.setCustomParameters({ prompt: 'select_account' });
    return {
      onUser: function (f) { fa.onAuthStateChanged(function (u) { f(u ? { uid: u.uid, email: u.email || '' } : null); }); },
      signIn: function () { return fa.signInWithPopup(google); },
      signOut: function () { return fa.signOut(); }
    };
  }

  // ---------- screens ----------
  var PANELS = ['signin', 'noaccess', 'full', 'lookPanel', 'mapPanel', 'gamesPanel', 'menuPanel', 'howPanel', 'errorPanel'];
  function only(id) { PANELS.forEach(function (p) { $(p).classList.toggle('hidden', p !== id); }); $('hud').classList.toggle('hidden', id !== null); }
  var gate = 'wait';     // wait | out | no | full | look | in | fail
  var google = null;     // {uid, email} of the Google account on this tablet (maybe not on the list)
  function siMsg(t) { $('siMsg').textContent = t || ''; }
  function showGate(g, msg) {
    gate = g;
    if (g === 'wait' || g === 'out' || g === 'fail') {
      only('signin');
      $('gBtn').disabled = g !== 'out'; $('gBtn').classList.toggle('hidden', g === 'fail'); $('retryBtn').classList.toggle('hidden', g !== 'fail');
      siMsg(msg != null ? msg : g === 'wait' ? 'One moment...' : g === 'fail' ? 'Could not reach the town. Check the internet.' : '');
    } else if (g === 'no') { only('noaccess'); $('naMail').textContent = google ? google.email : ''; }
    else if (g === 'full') only('full');
  }

  // ---------- the bus, the town, the players ----------
  var bus = CT.bus = CT.createBus();
  var world = CT.buildWorld();
  var R = null, input = null, town = null, db = null, TS = null;
  var me = { x: 0, z: 10, yaw: Math.PI, speed: 0 }, others = {};
  var playing = false, paused = false;
  // what the places (each its own area) can do on the page
  var dollOpts = null;
  var bank = null, scene = { inside: false, robber: -1, letters: [false, false, false], mapleHappy: false, pip: false };
  var tpN = 0;
  function roomOf(x, z) { var r = CT.roomAt(x, z); return r ? r.id : false; }
  var tabletClock = function () { return Date.now() + (FAKE ? (+params.get('tabletday') || 0) * CT.DAY_MS : 0); };   // &tabletday=3: a tablet whose clock is wrong
  var ctx = {
    me: function () { return me; }, say: function (t) { toast(t); }, scene: scene, card: card,
    saveCard: function () { saveCard(); }, emit: function (e) { bus.emit(e); },
    talk: function (who, text, choices, onChoice, pic) { talk(who, text, choices, onChoice, pic); },
    hush: function (who) { hush(who); },
    go: function (url, how) { portalGo(url, how); },
    voice: function (id) { return voice(id); }, bubble: function (st) { bubble(st); },
    teleport: function (x, z, yaw, camYaw) {
      me.x = x; me.z = z; me.yaw = yaw; me.speed = 0; tpN++;
      if (input) { input.cam.yaw = camYaw; input.cam.pitch = 0.42; }
      R.setInside(roomOf(x, z));
      if (R && input) R.snapCamera(me, input.cam);
      bus.emit({ type: 'move', self: true, x: x, z: z, yaw: yaw, speed: 0 });
    }
  };
  Object.defineProperty(ctx, 'bank', { get: function () { return bank; } });
  var areas = CT.trackAreas(bus, ctx);

  // ---------- the talk box: what the town's people say (no typing, only buttons) ----------
  var talkLines = [];
  function talk(who, text, choices, onChoice, pic) {
    talkLines = talkLines.filter(function (l) { return l.who !== who; });
    talkLines.push({ who: who, text: text, choices: choices || null, onChoice: onChoice, pic: pic || null });
    while (talkLines.length > 2) talkLines.shift();
    if (R) R.wave(who);
    bus.emit({ type: 'talk', who: who });
    drawTalk();
  }
  function hush(who) { var n = talkLines.length; talkLines = talkLines.filter(function (l) { return l.who !== who; }); if (n !== talkLines.length) drawTalk(); }
  function drawTalk() {
    var box = $('talk');
    box.innerHTML = '';
    talkLines.forEach(function (l, i) {
      var d = document.createElement('div'); d.className = 'line';
      var n = document.createElement('div'); n.className = 'who'; n.textContent = CT.NPC_NAMES[l.who] || ''; d.appendChild(n);
      if (l.pic === 'star') { var s = document.createElement('div'); s.className = 'pic star'; s.textContent = '\u2B50'; d.appendChild(s); }
      else if (CT.ASK_PICS && CT.ASK_PICS[l.pic]) { var ec = document.createElement('canvas'); ec.width = 280; ec.height = 160; CT.ASK_PICS[l.pic](ec.getContext('2d'), 280, 160); ec.className = 'pic wide'; ec.setAttribute('data-pic', l.pic); d.appendChild(ec); }
      else if (l.pic) { var pc = picCanvas(l.pic, 64); pc.className = 'pic drawn'; pc.setAttribute('data-pic', l.pic); d.appendChild(pc); }
      var t = document.createElement('div'); t.className = 'say'; t.textContent = l.text; d.appendChild(t);
      if (l.choices) {
        var bs = document.createElement('div'); bs.className = 'choices' + (CT.BIG_ASK && CT.BIG_ASK[l.who] ? ' big' : '');
        l.choices.forEach(function (c) {
          var b = document.createElement('button'); b.className = 'choice'; b.setAttribute('data-feel', c.id);
          b.innerHTML = '<span class="face"></span><span></span>'; b.firstChild.textContent = c.face; b.lastChild.textContent = c.word;
          b.addEventListener('click', function (ev) { ev.preventDefault(); l.choices = null; drawTalk(); if (l.onChoice) l.onChoice(c.id); });
          bs.appendChild(b);
        });
        d.appendChild(bs);
      }
      if (!l.choices) CT.addX(d, function () { hush(l.who); });     // a question waits for her answer: no X on it
      box.appendChild(d);
    });
    box.classList.toggle('hidden', !talkLines.length);
    $('keyhint').classList.toggle('dim', !!talkLines.length);
  }

  // ---------- the Korean words: one sound file per word, or (only if turned on) the computer voice ----------
  // A word "really played" only if its clip loaded (none today), or the tablet has a Korean computer voice (the main voice,
  // Mike 12/20; not yet checked by a Korean speaker). Otherwise nothing plays and the pictures show right away (airport.js).
  if (LOCAL && params.get('voice') === 'off') CT.VOICE.computerVoice = false;
  try { if (G.speechSynthesis) { G.speechSynthesis.getVoices(); G.speechSynthesis.addEventListener('voiceschanged', function () { G.speechSynthesis.getVoices(); }); } } catch (e) { /* no voices */ }
  var voiceLog = [], clips = {}, sayQ = [], saying = false;
  var brokenClips = {};   // clips that would not play: never used again this visit
  Object.keys(CT.KO_WORDS).forEach(function (id) {
    var w = CT.KO_WORDS[id];
    if (!w.file || !G.Audio) return;
    var a = new G.Audio(); a.preload = 'auto';
    a.addEventListener('canplaythrough', function () { if (!brokenClips[id]) clips[id] = a; });   // fires again after a seek: a dropped clip stays dropped
    a.addEventListener('error', function () { delete clips[id]; });
    a.src = w.file;
  });
  // credits for any recorded clips in use (none today): one line under How to play
  (function () {
    var el = $('voiceCredits'), used = Object.keys(CT.KO_WORDS).filter(function (id) { var w = CT.KO_WORDS[id]; return w.file && w.credit; });
    if (!used.length || !CT.VOICE_CREDIT) return;
    function a(href, text) { var x = document.createElement('a'); x.href = href; x.target = '_blank'; x.rel = 'noopener'; x.textContent = text; return x; }
    el.appendChild(document.createTextNode(CT.VOICE_CREDIT.text + ' ('));
    el.appendChild(a(CT.VOICE_CREDIT.license, 'license'));
    el.appendChild(document.createTextNode('). Recordings: '));
    used.forEach(function (id, i) { if (i) el.appendChild(document.createTextNode(', ')); el.appendChild(a(CT.KO_WORDS[id].url, id.replace('_', ' '))); });
    if (CT.VOICE_CREDIT.changed) el.appendChild(document.createTextNode(' (' + CT.VOICE_CREDIT.changed + ')'));
    el.appendChild(document.createTextNode('. Other Korean recordings: public domain (CC0). Words without a recording use this device\'s own voice.'));
    el.classList.remove('hidden');
  })();
  function koVoice() {
    if (!CT.VOICE.computerVoice || !G.speechSynthesis || !G.SpeechSynthesisUtterance) return null;
    var vs = G.speechSynthesis.getVoices().filter(function (v) { return /^ko/i.test(v.lang); });
    return vs.filter(function (v) { return v.localService; })[0] || vs[0] || null;    // a voice on the tablet first
  }
  function nextSay() {
    if (saying || !sayQ.length) return;
    saying = true;
    var it = sayQ.shift(), done = function () { saying = false; setTimeout(nextSay, 250); };
    try {
      if (it.clip) {
        // a clip that will not play (blocked or broken): drop it, use the computer voice, else show the picture right away
        var failed = function () {
          if (brokenClips[it.id]) return; brokenClips[it.id] = true; delete clips[it.id];
          voiceLog.push({ id: it.id, how: 'clip_failed' });
          var v = koVoice(), w = CT.KO_WORDS[it.id];
          if (v && w) { sayQ.unshift({ id: it.id, text: w.ko, v: v }); done(); }
          else { if (CT.airSilent) CT.airSilent(ctx, it.id); done(); }
        };
        it.clip.currentTime = 0; it.clip.onended = function () { voiceLog.push({ id: it.id, how: 'clip_played' }); done(); }; it.clip.onerror = failed;
        var pr = it.clip.play(); if (pr && pr.catch) pr.catch(failed);
      }
      else { var u = new G.SpeechSynthesisUtterance(it.text); u.voice = it.v; u.lang = it.v.lang; u.rate = 0.8; u.onend = done; u.onerror = done; G.speechSynthesis.speak(u); }
    } catch (e) { done(); }
  }
  function voice(id) {
    var w = CT.KO_WORDS[id]; if (!w) return false;
    var how = clips[id] ? 'clip' : koVoice() ? 'computer' : 'none';
    voiceLog.push({ id: id, how: how }); if (voiceLog.length > 100) voiceLog.shift();
    if (how === 'none') return false;
    sayQ.push(how === 'clip' ? { id: id, clip: clips[id] } : { id: id, text: w.ko, v: koVoice() });
    nextSay();
    return true;
  }
  // the picture bubble over Min-ji's head: pictures only, no words. Tap it to hear it again (and see every picture).
  var bubbleSt = null;
  function picCanvas(id, size) { var c = document.createElement('canvas'); c.width = c.height = size; CT.drawWordPic(c.getContext('2d'), id, size); return c; }
  function bubble(st) {
    bubbleSt = st;
    var el = $('bubble'); el.innerHTML = '';
    if (!st) { el.classList.add('hidden'); return; }
    st.pics.forEach(function (p) { var c = picCanvas(p.shown ? p.pic : 'ear', 96); c.className = 'bpic' + (p.shown ? '' : ' hid'); c.setAttribute('data-pic', p.shown ? p.pic : 'hidden'); el.appendChild(c); });
    el.classList.remove('hidden');
  }
  $('bubble').addEventListener('click', function (ev) { ev.preventDefault(); ev.stopPropagation(); CT.airTapBubble(ctx); });
  $('bubble').addEventListener('pointerdown', function (ev) { ev.stopPropagation(); });
  $('bubble').addEventListener('touchstart', function (ev) { ev.stopPropagation(); }, { passive: true });
  function placeBubble() {
    var el = $('bubble'); if (!bubbleSt || !R) return;
    var h = R.npcHead('minji'), ok = R.isInside() === 'airport_in' && h;
    var sp = ok ? R.screenXY(h[0], 3.1, h[1]) : null;
    if (!sp || !sp.front) { el.style.visibility = 'hidden'; return; }
    var cv = $('game');
    el.style.visibility = 'visible';
    el.style.left = Math.max(8, Math.min(cv.clientWidth - el.offsetWidth - 8, sp.x * cv.clientWidth - el.offsetWidth / 2)) + 'px';
    el.style.top = Math.max(56, Math.min(cv.clientHeight - el.offsetHeight - 120, sp.y * cv.clientHeight - el.offsetHeight)) + 'px';
  }

  // ---------- credits: from the database only (the tablet never decides them) ----------
  bus.on('credits', function (e) { $('coinCount').textContent = String(e.credits); $('coinChip').classList.remove('hidden'); });
  bus.on('pay', function () { var c = $('coinChip'); c.classList.remove('pop'); void c.offsetWidth; c.classList.add('pop'); });
  function openBankFor(u) {
    if (bank) return;
    var bdb = FAKE ? G.__townFakeStore.client({ uid: u.uid, clock: tabletClock }) : db;
    CT.openBank(bdb, u.uid, bus, { TS: TS, clock: tabletClock }).then(function (b) {
      if (!playing || !google || google.uid !== u.uid) { b.close(); return; }
      bank = b;
    }, function (e) { if (G.console) console.warn('bank: ' + (e && e.message || e)); toast('The bank is closed for a moment.'); });
  }
  (function () { var cv = $('coinIcon'); if (cv && cv.getContext) CT.drawCoin(cv.getContext('2d'), cv.width); })();
  bus.on('area', function (e) {
    var p = CT.placeById(e.to);
    $('placeChip').textContent = p ? p.name : e.to === 'center' ? 'Town Center' : 'Cutesy Town';
  });
  function shown(u, nick) { return CT.shownName ? CT.shownName(u, nick) : nick; }   // her name if Mike set one (names.js), else her nickname
  bus.on('join', function (e) { var o = others[e.seat] = { seat: e.seat, u: e.u || null, tn: e.nick, nick: shown(e.u, e.nick), look: e.look, x: 0, z: 10, tx: null, tz: null, yaw: 0, tyaw: 0, speed: 0 }; toast(o.nick + ' came to town!'); syncOthers(); });
  bus.on('leave', function (e) { if (others[e.seat]) { toast(others[e.seat].nick + ' went home.'); delete others[e.seat]; syncOthers(); } });
  bus.on('restyle', function (e) { var o = others[e.seat]; if (o) { o.tn = e.nick; o.nick = shown(o.u, e.nick); o.look = e.look; syncOthers(); } });
  if (CT.namesOn) CT.namesOn(function () { for (var k in others) others[k].nick = shown(others[k].u, others[k].tn); syncOthers(); if (google) $('whoAmI').textContent = 'You are ' + shown(google.uid, card.nick); });
  bus.on('rmove', function (e) {
    var o = others[e.seat]; if (!o) return;
    var aid = CT.AREA_IDS[e.area]; o.room = /_in$/.test(aid || '') ? aid : null;
    if (o.tx === null) { o.x = e.x; o.z = e.z; o.yaw = e.yaw; }
    o.tx = e.x; o.tz = e.z; o.tyaw = e.yaw; o.speed = e.speed;
  });
  bus.on('rwave', function (e) { if (R) R.wave(e.seat); });
  bus.on('wave', function (e) { if (e.self && R) R.wave('me'); });
  bus.on('bumped', function () { if (town && !town.rejoining) { town.rejoining = true; town.rejoin().then(function () { town.rejoining = false; }); } });
  bus.on('dropped', function (e) { if (e.why === 'full') { leaveTown(); showGate('full'); } });
  function syncOthers() { if (R) R.syncOthers(CT.hvOthers ? CT.hvOthers(others) : others); $('countChip').textContent = (Object.keys(others).length + 1) + ' in town'; }

  // ---------- toasts ----------
  function toast(t) {
    var d = document.createElement('div'); d.className = 'toast'; CT.setMsg(d, t, function () { d.remove(); });
    $('toasts').appendChild(d);
    setTimeout(function () { d.classList.add('out'); }, 2600);
    setTimeout(function () { d.remove(); }, 3200);
    while ($('toasts').children.length > 3) $('toasts').firstChild.remove();
  }

  // the walking tip and the "Reconnecting" chip get an X too (the tip stays closed on this device)
  try { if (localStorage.getItem('cutesy_town_keyhint_x')) $('keyhint').classList.add('gone'); } catch (e) { /* fine */ }
  CT.addX($('keyhint'), function () { $('keyhint').classList.add('gone'); try { localStorage.setItem('cutesy_town_keyhint_x', '1'); } catch (e) { /* fine */ } });
  CT.addX($('netChip'), function () { $('netChip').classList.add('hidden'); });

  // ---------- windows: X closes, Back closes ----------
  var openWin = null;
  function openPanel(id) { closePanel(); openWin = id; $(id).classList.remove('hidden'); paused = true; if (input) input.setEnabled(false); guardBack(); }
  function closePanel() { if (!openWin) return; $(openWin).classList.add('hidden'); openWin = null; paused = false; if (input) input.setEnabled(true); }
  Array.prototype.forEach.call(document.querySelectorAll('.panel .close'), function (b) { b.addEventListener('click', closePanel); });
  function guardBack() { try { if (!(history.state && history.state.cutesy)) history.pushState({ cutesy: 1 }, ''); } catch (e) { /* ignore */ } }
  G.addEventListener('popstate', function () {
    if (gate === 'look' && lookOpen) { guardBack(); if (playing) closeLook(); return; }
    if (!playing) return;
    guardBack();
    if (openWin) closePanel(); else openPanel('menuPanel');
  });

  // ---------- the character maker ----------
  var TABS = [['Face', ['skin', 'eyes', 'eyeColor', 'facePaint']], ['Hair', ['hair', 'hairColor']], ['Hat', ['hat', 'hatColor']],
    ['Clothes', ['outfit', 'outfitColor', 'pantsColor']], ['More', ['backpack', 'packColor', 'scarf', 'scarfColor', 'boots', 'bootsColor', 'glasses']]];
  var lookOpen = false, lookAv = null, lookTab = 0, lookEngine = null, lookScene = null, lookModel = null, lookDirty = false, lookNick = '';
  function renderLook() {
    $('nickShow').textContent = lookNick;
    var t = '';
    TABS.forEach(function (tb, i) { t += '<button class="tab' + (i === lookTab ? ' sel' : '') + '" data-tab="' + i + '">' + tb[0] + '</button>'; });
    $('lookTabs').innerHTML = t;
    var h = '';
    TABS[lookTab][1].forEach(function (key) {
      var d = EH.AVATAR[key];
      h += '<div class="optgroup"><div class="lbl">' + d.label + '</div><div class="chips">';
      if (d.colors) d.colors.forEach(function (c) { h += '<div class="csw' + (lookAv[key] === c ? ' sel' : '') + '" style="background:' + c + '" data-k="' + key + '" data-v="' + c + '"></div>'; });
      else d.options.forEach(function (o) { h += '<button class="opt' + (lookAv[key] === o.id ? ' sel' : '') + '" data-k="' + key + '" data-v="' + o.id + '">' + o.name + '</button>'; });
      h += '</div></div>';
    });
    $('lookOptions').innerHTML = h;
  }
  function startPreview() {
    var B = BABYLON, V3 = B.Vector3;
    lookEngine = new B.Engine($('lookCanvas'), true, { preserveDrawingBuffer: false, stencil: true }, false);
    lookEngine.setHardwareScalingLevel(1 / Math.min(G.devicePixelRatio || 1, 1.5));
    lookScene = new B.Scene(lookEngine);
    lookScene.clearColor = new B.Color4(0.86, 0.91, 0.97, 1);
    var cam = new B.ArcRotateCamera('pc', Math.PI / 2, 1.3, 3.3, new V3(0, 1.0, 0), lookScene);
    cam.lowerRadiusLimit = 2; cam.upperRadiusLimit = 5; cam.lowerBetaLimit = 0.6; cam.upperBetaLimit = 1.6; cam.minZ = 0.1;
    cam.attachControl($('lookCanvas'), true);
    cam.useAutoRotationBehavior = true; cam.autoRotationBehavior.idleRotationSpeed = 0.5;
    var hemi = new B.HemisphericLight('h', new V3(0, 1, 0), lookScene); hemi.intensity = 0.8;
    var sun = new B.DirectionalLight('d', new V3(-0.4, -1, -0.6), lookScene); sun.intensity = 0.6;
    var gnd = B.MeshBuilder.CreateCylinder('g', { height: 0.1, diameter: 2.4, tessellation: 16 }, lookScene);
    var gm = new B.StandardMaterial('gm', lookScene); gm.diffuseColor = new B.Color3(0.62, 0.78, 0.55); gm.specularColor = new B.Color3(0, 0, 0);
    gnd.material = gm; gnd.position.y = -0.05;
    var t0 = 0;
    lookEngine.runRenderLoop(function () {
      var dt = Math.min(0.1, lookEngine.getDeltaTime() / 1000 || 0.016); t0 += dt;
      if (lookDirty) { lookDirty = false; if (lookModel) lookModel.dispose(); lookModel = EH.buildAvatar(lookScene, lookAv); }
      if (lookModel) lookModel.animate(dt, { speed: 0, emote: t0 % 6 < 2.4 ? 'wave' : null, emoteT: 2.4 - (t0 % 6) });
      lookScene.render();
    });
    lookDirty = true;
  }
  function stopPreview() {
    if (lookModel) { lookModel.dispose(); lookModel = null; }
    if (lookEngine) { lookEngine.stopRenderLoop(); lookScene.dispose(); lookEngine.dispose(); lookEngine = null; lookScene = null; }
  }
  function openLook() {
    lookOpen = true; lookAv = EH.normalizeAvatar(card.look || EH.defaultAvatar()); lookNick = card.nick; lookTab = 0;
    $('lookTitle').textContent = playing ? 'Change your look' : 'Make your character';
    $('lookDone').textContent = playing ? 'Save my look' : 'Go to town!';
    $('lookX').classList.toggle('hidden', !playing);
    if (playing) { paused = true; input.setEnabled(false); } else gate = 'look';
    $('lookPanel').classList.toggle('full', !playing);
    if (!playing) only('lookPanel'); else $('lookPanel').classList.remove('hidden');
    guardBack();
    renderLook(); startPreview();
  }
  function closeLook() { stopPreview(); lookOpen = false; $('lookPanel').classList.add('hidden'); if (playing) { paused = false; input.setEnabled(true); } }
  $('lookPanel').addEventListener('click', function (ev) {
    var el = ev.target.closest('[data-tab],[data-k]');
    if (!el) return;
    if (el.hasAttribute('data-tab')) lookTab = +el.getAttribute('data-tab');
    else { lookAv[el.getAttribute('data-k')] = el.getAttribute('data-v'); lookDirty = true; }
    renderLook();
  });
  $('nickNew').addEventListener('click', function () { lookNick = CT.randomNick(); renderLook(); });
  $('lookRandom').addEventListener('click', function () { lookAv = EH.normalizeAvatar(EH.randomAvatar()); lookDirty = true; renderLook(); });
  $('lookX').addEventListener('click', closeLook);
  $('lookDone').addEventListener('click', function () {
    card.look = EH.normalizeAvatar(lookAv); card.nick = CT.cleanNick(lookNick) || CT.randomNick(); saveCard(); pushCard();
    var wasPlaying = playing;
    closeLook();
    if (wasPlaying) { if (R) R.setMe(card.look, null); restyleSeat(); if (wantGames) { wantGames = false; openGames(); } }
    else enterTown();
  });
  CT.applyLook = function (look) { card.look = EH.normalizeAvatar(look); saveCard(); pushCard(); if (R) R.setMe(card.look, null); restyleSeat(); };   // the Clothes Shop's mirror (clothes.js)
  function restyleSeat() {
    if (!town || !town.ref) return;
    town.ref.update({ n: card.nick, l: (CT.seatLook || CT.packLook)(card.look) }).catch(function () { /* the next check-in tries again */ });
    $('whoAmI').textContent = 'You are ' + shown(google && google.uid, card.nick);
  }

  // ---------- coming into town ----------
  function enterTown(back) {     // back: which door she came home through ('forest', 'house', 'gate'), or nothing
    showGate('wait', 'Going to town...');
    var meNet = { uid: google.uid, device: deviceId(), nick: card.nick, look: CT.packLook(card.look) };
    CT.joinTown(db, meNet, bus, { TS: TS, onStatus: function (s) { $('netChip').classList.toggle('hidden', s !== 'offline'); } })
      .then(function (t) {
        town = t;
        pushCard();
        var s = back ? CT.backSpot(back) : CT.startSpot(t.seat);
        me.x = s.x; me.z = s.z; me.yaw = back ? s.yaw : Math.PI; me.speed = 0;
        startPlaying(back ? s.yaw : 0);   // back through a door: the camera looks at her, with the door behind her
      })
      .catch(function (e) {
        if (String(e && e.message) === 'full') showGate('full');
        else if (CT.isDenied(e)) showGate('no');
        else { if (G.console) console.warn('town: ' + (e && e.stack || e)); showGate('fail'); }
      });
  }
  // ---------- the doors out (the Forest swirl, the house elevator, the Airport gate): leave the town cleanly (like closing
  // the tab), then go in the SAME tab. A note on this tablet says which door she used, so coming back lands her there.
  // The note is "time|door" (an older note with only the time means the Forest).
  var BACK_KEY = 'cutesy_town_portal_back', BACK_MS = 6 * 3600 * 1000, going = false;
  function backNote(v) {
    try { var ss = G.sessionStorage; if (!ss) return null;
      if (v === undefined) {
        var raw = String(ss.getItem(BACK_KEY) || ''), bits = raw.split('|'), t = +bits[0] || 0, where = bits[1] || 'forest';
        ss.removeItem(BACK_KEY);
        return t && Date.now() - t < BACK_MS && CT.BACK_SPOTS && CT.BACK_SPOTS[where] ? where : null;
      }
      ss.setItem(BACK_KEY, String(v)); } catch (e) { /* private mode */ }
    return null;
  }
  // a game that sends her home can also name the door in the address (?back=forest, ?back=music): used when this tab has no note
  function urlBack() {
    var b = params.get('back');
    if (!b || !/^[a-z]{1,12}$/.test(b) || !CT.BACK_SPOTS || !Object.prototype.hasOwnProperty.call(CT.BACK_SPOTS, b)) return null;
    try { params.delete('back'); var q = params.toString(); history.replaceState(history.state, '', location.pathname + (q ? '?' + q : '') + location.hash); } catch (e) { /* a reload just lands there again */ }
    return b;
  }
  function portalGo(url, how) {
    if (going) return; going = true;
    how = how || { back: 'forest', toast: 'Off to Emberlight Hollow!' };
    saveCard(); backNote(Date.now() + '|' + how.back);
    toast(how.toast);
    if (input) input.setEnabled(false);
    CT.portalLeave(leaveTown, function (u) {
      if (DEBUG && G.__townPortalNoNav) { G.__townPortalWent = { url: u, seats: G.__townFakeStore ? G.__townFakeStore.get(CT.SEAT_PATH) : null, playing: playing }; going = false; return; }
      location.assign(u);
    }, url);
  }
  // Back from Emberlight: a page kept in the browser's memory has already given up its seat, so start it fresh
  G.addEventListener('pageshow', function (e) { if (e.persisted) location.reload(); });

  function leaveTown() {
    var t = town; town = null; playing = false;
    if (bank) { bank.close(); bank = null; }
    CT.bankReset(); CT.airReset(); CT.forestReset(); CT.houseReset(); if (CT.vehReset) CT.vehReset(); if (CT.gamesReset) CT.gamesReset(); if (CT.dollReset) CT.dollReset(); if (CT.sayitClose) { CT.sayitClose(); CT.boothReset(); } if (CT.placesReset) CT.placesReset(); if (CT.namesStop) CT.namesStop(); bubble(null); talkLines = []; drawTalk(); $('coinChip').classList.add('hidden');
    if (R) R.setInside(false);
    for (var k in others) delete others[k];
    syncOthers();
    return t ? t.leave() : Promise.resolve();
  }

  function startPlaying(camYaw) {
    gate = 'in';
    only(null);
    if (!R) {
      R = CT.createRenderer($('game'), { mobile: matchMedia('(pointer: coarse)').matches, keepPixels: DEBUG });
      input = EH.createInput($('game'), {
        joystick: function (on, x, y, dx, dy) {
          $('joyBase').classList.toggle('hidden', !on);
          if (on) { $('joyBase').style.left = (x - 60) + 'px'; $('joyBase').style.top = (y - 60) + 'px'; $('joyKnob').style.transform = 'translate(' + dx + 'px,' + dy + 'px)'; }
        },
        setTouch: function (on) { $('touch').classList.toggle('hidden', !on); $('keyhint').classList.toggle('hidden', on); }
      });
      input.on('map', function () { if (playing && !openWin) openMap(); });
      input.on('menu', function () { if (!playing) return; if (openWin) closePanel(); else openPanel('menuPanel'); });
      G.addEventListener('resize', function () { R.resize(); });
      if (CT.interiorAttach) CT.interiorAttach({ R: R, input: input, canvas: $('game'), db: function () { return db; }, uid: function () { return google && google.uid; },   // Your House's inside (interior.js)
        TS: function () { return TS; }, toast: toast, me: function () { return me; }, snap: function () { R.snapCamera(me, input.cam); }, fake: FAKE, store: store,
        nick: function () { return card.nick; } });
      if (CT.hvAttach) CT.hvAttach({ R: R, db: function () { return db; }, uid: function () { return google && google.uid; }, TS: function () { return TS; }, toast: toast,   // visitors inside Your House (housevisit.js)
        me: function () { return me; }, others: function () { return others; }, nick: function () { return card.nick; }, look: function () { return card.look; },
        fake: FAKE, bus: bus, sync: function () { syncOthers(); }, playing: function () { return playing; } });
      if (CT.xmasAttach) CT.xmasAttach({ R: R, input: input, canvas: $('game'), db: function () { return db; }, uid: function () { return google && google.uid; },   // Christmas (xmas.js)
        TS: function () { return TS; }, toast: toast, me: function () { return me; }, snap: function () { R.snapCamera(me, input.cam); }, fake: FAKE, store: store,
        nick: function () { return card.nick; }, look: function () { return card.look; }, playing: function () { return playing && !paused; } });
      var rideOpts = { R: R, input: input, world: world, db: function () { return db; }, uid: function () { return google && google.uid; }, seat: function () { return town ? town.seat : -1; },
        TS: function () { return TS; }, toast: toast, me: function () { return me; }, others: function () { return others; }, emit: function (e) { bus.emit(e); }, bus: bus,
        snap: function () { R.snapCamera(me, input.cam); }, fake: FAKE, store: store, playing: function () { return playing && !paused; },
        nick: function () { return card.nick; }, bank: function () { return bank; }, cover: function (on) { paused = !!on || !!openWin; if (input) input.setEnabled(!paused); } };
      if (CT.vehiclesAttach) CT.vehiclesAttach(rideOpts);     // the trolley, the camper and the town buggy (vehicles.js)
      if (CT.gamesAttach) CT.gamesAttach(rideOpts);           // hide and seek, and tag (games.js)
      if (CT.placesAttach) CT.placesAttach(rideOpts, ctx);    // the newer places: Snow Place, Music School... (placekit.js)
      if (CT.sayitAttach) { var dev = CT.sayitDevice(); CT.sayitAttach({ bank: function () { return bank; }, uid: function () { return google && google.uid; }, toast: toast, emit: function (e) { bus.emit(e); },   // the Phrase Booth (sayit.js)
        cover: rideOpts.cover, store: store, speak: dev.speak, listen: dev.listen }); }
      dollOpts = { db: function () { return db; }, uid: function () { return google && google.uid; }, TS: function () { return TS; }, others: function () { return others; },
        nick: function () { return card.nick; }, talk: talk, hush: hush, go: function (u, how) { portalGo(u, how); }, toast: toast, bus: bus };
      if (matchMedia('(pointer: coarse)').matches) { $('touch').classList.remove('hidden'); $('keyhint').classList.add('hidden'); }
      loop();
    }
    R.setMe(card.look, null);
    if (CT.dollAttach && dollOpts) CT.dollAttach(dollOpts);   // the dollhouses together: visit a friend, fly with a friend (dollvisit.js)
    input.cam.yaw = camYaw || 0; input.cam.pitch = 0.42; input.setZoom(9);
    R.snapCamera(me, input.cam);
    $('whoAmI').textContent = 'You are ' + shown(google && google.uid, card.nick);
    syncOthers();
    playing = true; paused = false; input.setEnabled(true);
    if (CT.namesListen) CT.namesListen(db);                 // players' own names, set by Mike (names.js)
    guardBack();
    bus.emit({ type: 'move', self: true, x: me.x, z: me.z, yaw: me.yaw, speed: 0 });
    if (town) town.flush();
    openBankFor(google);
    if (wantGames) { wantGames = false; openGames(); }
    // trying it on this PC or the home network: ?fake=1&bots=3 brings pretend friends who walk in circles and wave
    var nb = FAKE ? Math.min(5, +params.get('bots') || 0) : 0;
    if (nb && !G.__townBotsOn) {
      G.__townBotsOn = true;
      G.CT_DEBUG.addBots(nb).then(function () {
        var t = 0;
        setInterval(function () { G.CT_DEBUG.stepBots(0.1); if ((t += 0.1) > 6) { t = 0; G.CT_DEBUG.waveBot(Math.floor(Math.random() * nb)); } }, 100);
      });
    }
  }

  // ---------- every frame ----------
  var last = 0, moveT = 0;
  function loop() {
    R.engine.runRenderLoop(function () {
      var dt = Math.min(0.1, R.engine.getDeltaTime() / 1000 || 0.016);
      if (!playing) return;
      var it = paused ? { mx: 0, mz: 0 } : input.collect();
      if (it.wave) bus.emit({ type: 'wave', self: true });
      var l = Math.hypot(it.mx, it.mz);
      var sp = l > 0 ? (it.sprint ? CT.C.RUN : CT.C.WALK) * Math.min(1, l) * (CT.walkScale ? CT.walkScale() : 1) : 0;
      var rode = !paused && CT.vehControl ? CT.vehControl(it, dt, me) : false;    // in the trolley or a car (vehicles.js)
      if (!rode && !paused && CT.funControl) rode = CT.funControl(it, dt, me);   // on a sled or the ice rink (snowfun.js)
      if (rode || sp <= 0) l = 0;
      if (rode) { /* the vehicle moved me */ }
      else if (l > 0) {
        var n = CT.moveCircle(world, me.x, me.z, it.mx / l * sp * dt, it.mz / l * sp * dt, CT.C.RADIUS);
        var want = Math.atan2(it.mx, it.mz), d = want - me.yaw;
        while (d > Math.PI) d -= 6.2832; while (d < -Math.PI) d += 6.2832;
        me.yaw += d * Math.min(1, dt * 12);
        if (me.yaw > Math.PI) me.yaw -= 6.2832; else if (me.yaw < -Math.PI) me.yaw += 6.2832;   // stays small (the rules cap it)
        me.speed = Math.hypot(n.x - me.x, n.z - me.z) / Math.max(dt, 0.001);
        me.x = n.x; me.z = n.z;
      } else me.speed = 0;
      moveT -= dt;
      if (rode || l > 0 || me.speed !== last) { bus.emit({ type: 'move', self: true, x: me.x, z: me.z, yaw: me.yaw, speed: me.speed }); last = me.speed; }
      if (CT.vehTick) CT.vehTick(dt);
      if (CT.gamesTick) CT.gamesTick(dt);
      if (CT.placesTick) CT.placesTick(dt);
      if (town && town.tick) town.tick(dt);
      // the places: what to show, and what happens where you stand (each place is its own area)
      CT.bankScene(ctx); CT.airScene(ctx);
      var cur = areas.current(); if (cur && CT.areas[cur] && !paused && !(CT.vehBusy && CT.vehBusy())) CT.areas[cur].tick(ctx, dt);   // no doors from a vehicle
      R.setInside(roomOf(me.x, me.z));
      R.bankScene(scene); R.airScene(scene);
      // the others glide toward where they said they are (about 10 updates a second)
      var k = Math.min(1, dt * 12);
      for (var s in others) {
        var o = others[s]; if (o.tx === null) continue;
        var jump = Math.abs(o.tx - o.x) + Math.abs(o.tz - o.z) > 10;
        o.x = jump ? o.tx : o.x + (o.tx - o.x) * k; o.z = jump ? o.tz : o.z + (o.tz - o.z) * k;
        var dy = o.tyaw - o.yaw; while (dy > Math.PI) dy -= 6.2832; while (dy < -Math.PI) dy += 6.2832; o.yaw += dy * k;
      }
      if (CT.hvTick) CT.hvTick(dt);                            // seeing each other inside Your House (housevisit.js)
      R.frame(dt, me, CT.hvOthers ? CT.hvOthers(others) : others, input.cam);
      placeBubble();
    });
  }

  // ---------- the pop-up map ----------
  function openMap() { if (paused && !openWin) return; openPanel('mapPanel'); if (CT.mapOpened) CT.mapOpened(); drawMap(); }
  // the Games menu (map.js): big tiles for every place and game
  function openGames() { if (!playing || (paused && !openWin)) return; openPanel('gamesPanel'); if (CT.gamesOpened) CT.gamesOpened(); }
  var wantGames = false;     // the look screen's Games button: open the menu once she is in town
  function drawMap() {
    if (CT.drawTownMap) { CT.drawTownMap($('mapCanvas'), me, others); return; }   // both blocks (westblock.js)
    var cv = $('mapCanvas'), ctx = cv.getContext('2d'), W = cv.width, S = W / (2 * CT.C.EDGE + 8);
    function X(x) { return W / 2 + x * S; }
    ctx.fillStyle = '#a7c79a'; ctx.fillRect(0, 0, W, W);
    ctx.fillStyle = '#8f9196';
    [-CT.C.STEP / 2, CT.C.STEP / 2].forEach(function (s) { ctx.fillRect(0, X(s) - 5 * S, W, 10 * S); ctx.fillRect(X(s) - 5 * S, 0, 10 * S, W); });
    var cells = CT.PLACES.concat([{ col: 1, row: 1, name: 'Town Center', center: true }]);
    cells.forEach(function (p) {
      var x = X((p.col - 1) * CT.C.STEP), y = X((p.row - 1) * CT.C.STEP), h = CT.C.CELL / 2 * S;
      ctx.fillStyle = p.center ? '#e6ddca' : '#c9cacd'; ctx.fillRect(x - h, y - h, 2 * h, 2 * h);
      ctx.strokeStyle = '#6e7078'; ctx.lineWidth = 2; ctx.strokeRect(x - h, y - h, 2 * h, 2 * h);
      ctx.fillStyle = '#3d3f47'; ctx.textAlign = 'center'; ctx.font = 'bold 19px "Trebuchet MS", sans-serif';
      ctx.fillText((p.spot ? p.spot + '. ' : '') + p.name, x, y - 4);
      ctx.font = '15px "Trebuchet MS", sans-serif'; ctx.fillStyle = '#5b5d66';
      ctx.fillText(p.center ? 'gazebo' : p.open ? 'open!' : 'opening soon', x, y + 18);
    });
    for (var s in others) { var o = others[s], orm = CT.roomAt(o.x, o.z), op = orm ? CT.placeById(orm.place) : o; ctx.fillStyle = '#e75ea8'; ctx.beginPath(); ctx.arc(X(-op.x), X(op.z), 7, 0, 6.283); ctx.fill(); }   // world x runs right-to-left
    // me: a star (inside a building: on that building's square)
    var room = CT.roomAt(me.x, me.z), pl = room ? CT.placeById(room.place) : null, mx = pl ? pl.x : me.x, mz = pl ? pl.z : me.z;
    ctx.fillStyle = '#ffcf33'; ctx.strokeStyle = '#7a5a00'; ctx.lineWidth = 2; ctx.beginPath();
    for (var i = 0; i < 10; i++) { var a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 6 : 14; ctx.lineTo(X(-mx) + Math.cos(a) * r, X(mz) + Math.sin(a) * r); }
    ctx.closePath(); ctx.fill(); ctx.stroke();
  }

  // ---------- buttons ----------
  $('mapBtn').addEventListener('click', function () { if (playing) openMap(); });
  $('menuBtn').addEventListener('click', function () { if (playing) openPanel('menuPanel'); });
  $('playBtn').addEventListener('click', openGames);
  $('menuGames').addEventListener('click', function () { closePanel(); openGames(); });
  $('lookGames').addEventListener('click', function () { wantGames = true; $('lookDone').click(); });
  if (CT.mapAttach) CT.mapAttach({ playing: function () { return playing; }, paused: function () { return paused; }, openPanel: openPanel, closePanel: closePanel,
    openWin: function () { return openWin; }, teleport: function (x, z, yaw, camYaw) { ctx.teleport(x, z, yaw, camYaw); }, toast: toast,
    go: function (u, how) { portalGo(u, how); }, going: function () { return going; }, emit: function (e) { bus.emit(e); }, world: function () { return world; },
    redrawMap: function () { drawMap(); } });
  $('lookBtn').addEventListener('click', function () { closePanel(); openLook(); });
  $('howBtn').addEventListener('click', function () { openPanel('howPanel'); });
  $('outBtn').addEventListener('click', function () { closePanel(); signOut(); });
  $('naOut').addEventListener('click', signOut);
  $('fullOut').addEventListener('click', signOut);
  $('fullRetry').addEventListener('click', function () { enterTown(); });
  $('errorReload').addEventListener('click', function () { location.reload(); });
  $('retryBtn').addEventListener('click', boot);
  $('gBtn').addEventListener('click', function () {
    if (!auth) return;
    $('gBtn').disabled = true; siMsg('Opening Google...');
    auth.signIn().catch(function (e) {
      $('gBtn').disabled = false;
      var c = String(e && (e.code || e.message) || e);
      siMsg(/popup-blocked/.test(c) ? 'The sign-in window was blocked. Allow pop-ups and tap again.' :
        /popup-closed|cancelled/.test(c) ? '' : 'Sign-in did not work. Try again.');
    });
  });
  function signOut() {
    leaveTown().then(function () { return auth ? auth.signOut() : null; }).then(function () { google = null; showGate('out'); });
  }

  // ---------- start ----------
  function boot() {
    showGate('wait');
    getDb().then(function (r) {
      db = r.db; TS = r.TS;
      auth.onUser(function (u) {
        google = u;
        if (!u) { if (playing) leaveTown(); showGate('out'); return; }
        if (playing || gate === 'look') return;
        if (FAKE) {   // tests: a pretend list (the real list is only in the database)
          var allow = G.__townFakeAllow;
          G.__townFakeStore.deny = allow && allow.indexOf(String(u.email).toLowerCase()) < 0 ? ['cutesy'] : [];
        }
        // ask the database: can this account see the town? (no = not on Mike's list)
        db.ref(CT.SEAT_PATH).once('value').then(function () {
          var ub = urlBack(), back = backNote() || ub;
          // her character on her account (made on any tablet before): use it and go straight to town
          return readAccountCard(u.uid).then(function (rc) {
            if (google !== u || playing || gate === 'look') return;     // signed out or in again meanwhile
            if (rc) useAccountCard(rc, u.uid);
            if (back && card.look) enterTown(back);     // back from Emberlight or the dollhouse: straight to the door she left by
            else if (rc) enterTown();                   // she made her character before (on this or another device)
            else openLook();
          });
        }, function (e) {
          if (CT.isDenied(e)) showGate('no'); else showGate('fail');
        });
      });
    }).catch(function () { showGate('fail'); });
  }
  G.addEventListener('pagehide', function () { if (town) town.leave(); });
  if (!G.BABYLON) { only('errorPanel'); $('errorText').textContent = 'The 3D part did not load. Check the internet and start again.'; }
  else boot();

  // ---------- test hooks (this PC and the home network only) ----------
  if (DEBUG) {
    var bots = [];
    G.CT_DEBUG = {
      fake: FAKE, gate: function () { return gate; }, playing: function () { return playing; }, me: function () { return me; },
      seat: function () { return town ? town.seat : -1; }, others: function () { return others; }, rendered: function () { return R ? R.othersCount() : 0; },
      // where a part of a place lands on the screen (0 = left edge), for the left/right check
      partScreenX: function (id, which) {
        var p = CT.placeById(id), parts = CT.shapeOf(p).parts, q = null;
        if (which === 'cabin') q = parts.find(function (r) { return r.k === 'box' && r.c === 'wood'; });
        if (which === 'bighill') q = parts.find(function (r) { return r.k === 'ball' && r.d === 18; });
        if (which === 'plane') q = parts.find(function (r) { return r.k === 'cone' && r.rz; });
        if (which === 'terminal') q = parts[0];
        if (which === 'middle') q = { x: 0, z: 0 };
        var w = CT.toWorld(p, q.x, q.z);
        return R.screenX(w.x, 2, w.z);
      },
      stats: function () { return R ? R.stats() : null; },
      tag: function (s) { return R ? R.tagText(s) : null; }, busCount: function () { return bus.count(); }, recent: function () { return bus.recent(); },
      area: function () { return areas.current(); }, openWin: function () { return openWin; }, card: function () { return card; },
      bank: function () { return bank ? { ready: bank.ready, credits: bank.credits(), paidToday: bank.paidToday(), today: bank.today(), account: bank.account() } : null; },
      scene: function () { return JSON.parse(JSON.stringify(scene)); }, inside: function () { return R ? R.isInside() : false; },
      talks: function () { return talkLines.map(function (l) { return { who: l.who, text: l.text, choices: !!l.choices, pic: l.pic }; }); },
      npcs: function () { return R ? R.npcState() : null; },
      // a point in the Bank room (room coordinates) or near today's robber, in world coordinates
      room: function (lx, lz) { var r = CT.ROOMS.bank; return [r.cx + lx, r.cz + lz]; },
      airRoom: function (lx, lz) { var r = CT.ROOMS.airport; return [r.cx + lx, r.cz + lz]; },
      suitcaseAt: function () { var a = scene.air || {}, s = CT.SUITCASE_SPOTS[a.suitcase]; return s ? [s.x, s.z, s.id] : null; },
      airGame: function () { var g = CT.airSession().game; return g && g.r ? { n: g.n, target: g.r.target, want: g.r.want.slice(), bags: g.r.bags, hold: !!g.hold } : null; },
      bubbleState: function () { return bubbleSt ? JSON.parse(JSON.stringify(bubbleSt)) : null; },
      toast: function (t) { toast(t); }, talkTest: function (who, t, ch) { talk(who, t, ch || null, function () {}); },
      tapBubble: function () { $('bubble').click(); }, voiceLog: function () { return voiceLog.slice(); }, say: function (id) { return voice(id); }, clipReady: function (id) { return !!clips[id]; }, koVoice: function () { var v = koVoice(); return v ? v.name + ' ' + v.lang : null; },
      bank2: function () { return bank ? { credits: bank.credits(), suitcase: bank.paidToday('suitcase'), luggage: bank.paidToday('luggage'), robber: bank.paidToday('robber'), account: bank.account() } : null; },
      robberAt: function () { var s = CT.ROBBER_SPOTS[scene.robber]; return s ? [s.x, s.z, s.id] : null; },
      walkTo: function (x, z, secs) {   // walk in a straight line for real (the frame loop moves you), for the checks
        return new Promise(function (ok) {
          var t0 = performance.now(), tp0 = tpN;
          (function step() {
            var dx = x - me.x, dz = z - me.z, d = Math.hypot(dx, dz);
            if (d < 0.3 || tpN !== tp0 || performance.now() - t0 > (secs || 8) * 1000) { ok([me.x, me.z]); return; }
            var n = CT.moveCircle(world, me.x, me.z, dx / d * Math.min(d, 0.35), dz / d * Math.min(d, 0.35), CT.C.RADIUS);
            me.yaw = Math.atan2(dx, dz); me.x = n.x; me.z = n.z;
            bus.emit({ type: 'move', self: true, x: me.x, z: me.z, yaw: me.yaw, speed: 3 });
            setTimeout(step, 30);
          })();
        });
      },
      portal: function () { var f = CT.forestSession(); return { asking: f.asking, held: f.held, going: f.going, shown: R ? R.portalShown() : false, turn: R ? R.portalTurn() : null }; },
      portalSpot: function () { var w = CT.portalWorld(); return [w.x, w.z]; },
      lift: function () { var f = CT.lift.state(); return { asking: f.asking, held: f.held, going: f.going }; },
      liftAt: function (lx, lz) { var p = CT.placeById('house'), w = CT.toWorld(p, CT.LIFT_ASK.x + lx, CT.LIFT_ASK.z + lz); return [w.x, w.z]; },
      gateState: function () { var f = CT.gate.state(); return { asking: f.asking, held: f.held, going: f.going }; },
      portalAt: function (lx, lz) { var p = CT.placeById('forest'), w = CT.toWorld(p, CT.FOREST_PORTAL.x + lx, CT.FOREST_PORTAL.z + lz); return [w.x, w.z]; },
      fakeStore: function () { return G.__townFakeStore ? G.__townFakeStore.get('cutesy/bank') : null; },
      view: function (x, z, yaw, dist, pitch) { me.x = x; me.z = z; input.cam.yaw = yaw; input.cam.pitch = pitch == null ? 0.42 : pitch; input.setZoom(dist || 9); R.snapCamera(me, input.cam); bus.emit({ type: 'move', self: true, x: x, z: z, yaw: me.yaw, speed: 0 }); },
      placeFront: function (id, d) { var p = CT.placeById(id); var w = CT.toWorld(p, 0, d || 24); return [w.x, w.z, p.face]; },
      teleport: function (x, z) { me.x = x; me.z = z; bus.emit({ type: 'move', self: true, x: x, z: z, yaw: me.yaw, speed: 0 }); },
      // pretend players on the same fake database (no drawing of their own): resolves how many got a seat
      addBots: function (n, prefix) {
        var tries = [];
        for (var i = 0; i < n; i++) (function (i) {
          var b = { bus: CT.createBus(), x: (i - 2) * 3, z: 0, a: i };
          var who = { uid: (prefix || 'bot') + i, device: 'dev' + (prefix || 'bot') + i, nick: CT.NICK_A[i % 16] + ' ' + CT.NICK_B[(i * 5) % 16], look: CT.packLook(EH.randomAvatar()) };
          tries.push(CT.joinTown(G.__townFakeStore.client(), who, b.bus, { TS: CT.FAKE_TS }).then(function (t) { b.town = t; bots.push(b); return 'in'; }, function (e) { return String(e.message); }));
        })(i);
        return Promise.all(tries);
      },
      stepBots: function (dt) {
        bots.forEach(function (b) {
          if (b.hold) return;
          b.a += dt * 0.6; b.x = Math.cos(b.a) * (6 + b.town.seat); b.z = Math.sin(b.a) * (6 + b.town.seat);
          b.bus.emit({ type: 'move', self: true, x: b.x, z: b.z, yaw: b.a, speed: 3 });
          b.town.tick(0.2);
        });
      },
      waveBot: function (i) { var b = bots[i]; if (b) b.bus.emit({ type: 'wave', self: true }); },
      moveBot: function (i, x, z) { var b = bots[i]; if (b) { b.bus.emit({ type: 'move', self: true, x: x, z: z, yaw: 0, speed: 0 }); b.town.flush(); } },
      holdBots: function () { bots.forEach(function (b) { b.hold = true; }); },
      shownOthers: function () { return R ? R.shownOthers() : null; },
      dropBot: function (i) { var b = bots[i]; if (b) { bots.splice(i, 1); return b.town.leave(); } return Promise.resolve(); },
      seats: function () { return G.__townFakeStore ? G.__townFakeStore.get('cutesy/town/seat') : null; }
    };
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
