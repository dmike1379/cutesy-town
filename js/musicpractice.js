/* Cutesy Town - musicpractice.js (the Music School's practice piano: play a song, earn a learning stamp)
   Ms. Viola's idea board: "Pick an instrument and a song inside, then hop to it" and "Piano practice for credits".
   1. The practice piano in the Music School room: walk up to its right end and it asks "Play a song?".
   2. Pick an instrument (piano, xylophone, drum, ukulele; every sound is made here with WebAudio, no recordings) and a
      short song (CT.MP_SONGS: public-domain tunes only: Twinkle Twinkle, Mary Had a Little Lamb, Ode to Joy, Jingle
      Bells). Slow or normal speed. Notes fall toward 8 big keys (C to high C, each its own color) and the key glows when it
      is time; tap it. Stars at the end: 3 = almost every note, 2 = most, 1 = she finished (always at least 1).
   3. "Practice my real piano": an honor-system 5-minute timer with a metronome (tap - / + for the speed), for practice on
      her real keyboard. Pause any time; only running time counts.
   4. LEARNING STAMP (Mike 12/23): finishing a song OR the timer pays CT.MP.PAY (2) credits once a day, through the bank's
      shared pay path (job musicpractice, stamp CT.MP.STAMP = 'm', in CT.EXTRA_STAMPS: outside the daily most of 5 for fun
      jobs). Until the database rule knows the letter the pay is refused; she sees a kind line and nothing breaks.
   5. "Note Ninjas" still hops to the full game (the same way as the purple swirl).
   No database writes except the bank's own. No names, no emails. Logic first (the Node checks load it), the window after. */
(function (G) {
  'use strict';
  var CT = G.CT = G.CT || (typeof require === 'function' ? require('./core.js') : {});

  // ---------- the numbers (Mike can change them) ----------
  CT.MP = { PAY: 2, STAMP: 'm', JOB: 'musicpractice', TIMER_S: 300, BPM: 80, BPM_MIN: 40, BPM_MAX: 160, BPM_STEP: 10,
    SLOW: 0.6, LEAD_S: 2.2, GOOD_S: 0.32, GREAT_S: 0.16, TAIL_S: 1.0, STAR3: 0.9, STAR2: 0.6 };
  if (CT.JOBS && !CT.JOBS.some(function (j) { return j.id === CT.MP.JOB; })) {
    // extra: not one of the Music School's job slots (core.js checkJobs); learn: a learning stamp
    CT.JOBS.push({ id: CT.MP.JOB, place: 'music', name: 'Music practice', pay: CT.MP.PAY, daily: true, state: 'live', stamp: CT.MP.STAMP, learn: true, extra: true });
  }

  // ---------- the keys: one octave, C to high C ----------
  CT.MP_KEYS = [
    { id: 'C', name: 'C', midi: 60, col: '#e2574c' }, { id: 'D', name: 'D', midi: 62, col: '#f08a24' },
    { id: 'E', name: 'E', midi: 64, col: '#f2c12e' }, { id: 'F', name: 'F', midi: 65, col: '#5cb85c' },
    { id: 'G', name: 'G', midi: 67, col: '#2bb3a8' }, { id: 'A', name: 'A', midi: 69, col: '#3b82f6' },
    { id: 'B', name: 'B', midi: 71, col: '#8b5cf6' }, { id: 'C2', name: 'C', midi: 72, col: '#e05aa8' }
  ];
  CT.mpKey = function (id) { for (var i = 0; i < CT.MP_KEYS.length; i++) if (CT.MP_KEYS[i].id === id) return CT.MP_KEYS[i]; return null; };
  CT.mpFreq = function (midi) { return 440 * Math.pow(2, (midi - 69) / 12); };

  CT.MP_INSTRUMENTS = [
    { id: 'piano', face: '\u{1F3B9}', word: 'Piano' }, { id: 'xylo', face: '\u{1F308}', word: 'Xylophone' },
    { id: 'drum', face: '\u{1F941}', word: 'Drum' }, { id: 'uke', face: '\u{1FA95}', word: 'Ukulele' }
  ];

  // ---------- the songs: public-domain tunes only (Happy Birthday is left out on purpose) ----------
  // notes: 'key:beats' with spaces between. bpm = normal speed.
  CT.MP_SONGS = [
    { id: 'twinkle', face: '\u2B50', word: 'Twinkle Twinkle', bpm: 96,
      notes: 'C:1 C:1 G:1 G:1 A:1 A:1 G:2 F:1 F:1 E:1 E:1 D:1 D:1 C:2' },
    { id: 'mary', face: '\u{1F411}', word: 'Mary Had a Little Lamb', bpm: 104,
      notes: 'E:1 D:1 C:1 D:1 E:1 E:1 E:2 D:1 D:1 D:2 E:1 G:1 G:2 E:1 D:1 C:1 D:1 E:1 E:1 E:1 E:1 D:1 D:1 E:1 D:1 C:3' },
    { id: 'ode', face: '\u{1F3BB}', word: 'Ode to Joy', bpm: 100,
      notes: 'E:1 E:1 F:1 G:1 G:1 F:1 E:1 D:1 C:1 C:1 D:1 E:1 E:1.5 D:0.5 D:2 E:1 E:1 F:1 G:1 G:1 F:1 E:1 D:1 C:1 C:1 D:1 E:1 D:1.5 C:0.5 C:2' },
    { id: 'jingle', face: '\u{1F514}', word: 'Jingle Bells', bpm: 116,
      notes: 'E:1 E:1 E:2 E:1 E:1 E:2 E:1 G:1 C:1.5 D:0.5 E:4 F:1 F:1 F:1.5 F:0.5 F:1 E:1 E:1 E:0.5 E:0.5 E:1 D:1 D:1 E:1 D:2 G:2' }
  ];
  CT.mpSong = function (id) { for (var i = 0; i < CT.MP_SONGS.length; i++) if (CT.MP_SONGS[i].id === id) return CT.MP_SONGS[i]; return null; };
  // the song as notes in time: [{ i, key, t (seconds from the start), d (seconds) }]. speed 1 = normal, CT.MP.SLOW = slow.
  CT.mpTimeline = function (song, speed) {
    var beat = 60 / (song.bpm * (speed || 1)), t = 0, out = [];
    song.notes.split(/\s+/).forEach(function (n, i) {
      var p = n.split(':'), b = +p[1] || 1;
      out.push({ i: i, key: p[0], t: t, d: b * beat });
      t += b * beat;
    });
    return out;
  };
  CT.mpCheckSongs = function () {
    var bad = [];
    CT.MP_SONGS.forEach(function (s) {
      if (/birthday/i.test(s.id + s.word)) bad.push(s.id + ': not public domain everywhere');
      CT.mpTimeline(s, 1).forEach(function (n) { if (!CT.mpKey(n.key)) bad.push(s.id + ': no key ' + n.key); });
    });
    return bad;
  };
  // stars for a finished song: hits of total notes (1 at the least: she finished)
  CT.mpStars = function (hits, total) { var r = total ? hits / total : 0; return r >= CT.MP.STAR3 ? 3 : r >= CT.MP.STAR2 ? 2 : 1; };
  CT.mpClock = function (s) { var m = Math.floor(Math.max(0, s) / 60), r = Math.floor(Math.max(0, s) % 60); return m + ':' + (r < 10 ? '0' : '') + r; };
  CT.mpPayLine = function (res, amount) {
    return res === 'paid' ? 'You earned +' + amount + ' ' + (CT.CREDIT_WORD || 'credits') + ' for practicing!'
      : res === 'already' ? 'Music practice already paid today. Come back tomorrow!'
      : res === 'offline' ? 'Great job! (Credits need the town to be online.)'
      : res === 'full' ? 'Great job!'
      : 'Great playing! Music credits are almost ready. Keep practicing!';   // the rule does not know the stamp yet
  };

  // ---------- the session (one window at a time). Time comes from CT.mpNow() (seconds); the checks swap it. ----------
  CT.mpNow = function () { return (G.performance && G.performance.now ? G.performance.now() : Date.now()) / 1000; };
  function fresh() {
    return { open: false, view: 'pick', inst: 'piano', song: 'twinkle', slow: false, notes: [], t0: 0, at: 0, hits: 0, misses: 0, wrong: 0,
      stars: 0, done: false, msg: '', paying: false, lastPay: '', glow: {},
      timer: { left: CT.MP.TIMER_S, running: false, last: 0, metro: true, bpm: CT.MP.BPM, beats: 0, nextBeat: 0, done: false } };
  }
  var S = CT.mpState = fresh(), O = null, ctxLast = null;
  CT.mpSession = function () { return S; };
  CT.mpAttach = function (o) { O = o; if (G.document && !CT.mpUi) CT.mpUi = buildUi(); };
  function emit(e) { if (O && O.emit) O.emit(e); }
  function draw() { if (CT.mpUi) CT.mpUi.draw(); }
  function sound(kind, a, b) { if (CT.mpSound) CT.mpSound[kind](a, b); }
  CT.mpOpen = function () {
    if (!O) return;
    var keep = { inst: S.inst, song: S.song, slow: S.slow, bpm: S.timer.bpm, metro: S.timer.metro };
    S = CT.mpState = fresh(); S.inst = keep.inst; S.song = keep.song; S.slow = keep.slow; S.timer.bpm = keep.bpm; S.timer.metro = keep.metro;
    S.open = true; S.view = 'pick';
    if (O.cover) O.cover(true);
    emit({ type: 'mp_open' }); draw();
  };
  CT.mpClose = function () {
    if (!S.open) return;
    S.open = false; S.timer.running = false; S.view = 'pick';
    if (O && O.cover) O.cover(false);
    emit({ type: 'mp_close' }); draw();
  };
  CT.mpPick = function (what, id) {
    if (what === 'inst' && CT.MP_INSTRUMENTS.some(function (x) { return x.id === id; })) { S.inst = id; sound('note', id, CT.mpKey('G').midi); }
    if (what === 'song' && CT.mpSong(id)) S.song = id;
    if (what === 'speed') S.slow = !!id;
    draw();
  };
  // ---- a song ----
  CT.mpPlay = function () {
    var song = CT.mpSong(S.song); if (!song) return;
    S.view = 'play'; S.notes = CT.mpTimeline(song, S.slow ? CT.MP.SLOW : 1).map(function (n) { n.state = 'wait'; return n; });
    S.t0 = CT.mpNow() + CT.MP.LEAD_S; S.at = 0; S.hits = 0; S.misses = 0; S.wrong = 0; S.done = false; S.msg = ''; S.glow = {}; S.lastPay = '';
    emit({ type: 'mp_play', song: song.id, inst: S.inst, slow: S.slow }); draw();
  };
  CT.mpSongTime = function () { return CT.mpNow() - S.t0; };
  // the next note she should play (or null)
  CT.mpNext = function () { for (var i = 0; i < S.notes.length; i++) if (S.notes[i].state === 'wait') return S.notes[i]; return null; };
  CT.mpTap = function (key) {
    var k = CT.mpKey(key); if (!k) return null;
    sound('note', S.inst, k.midi);
    S.glow[key] = CT.mpNow() + 0.18;
    if (S.view !== 'play' || S.done) { draw(); return null; }
    var t = CT.mpSongTime(), best = null;
    S.notes.forEach(function (n) { if (n.state === 'wait' && n.key === key && Math.abs(n.t - t) <= CT.MP.GOOD_S && (!best || Math.abs(n.t - t) < Math.abs(best.t - t))) best = n; });
    var res;
    if (best) { best.state = Math.abs(best.t - t) <= CT.MP.GREAT_S ? 'great' : 'good'; S.hits++; res = best.state; S.msg = best.state === 'great' ? 'Great!' : 'Good!'; }
    else { S.wrong++; res = 'oops'; }
    emit({ type: 'mp_tap', key: key, res: res });
    draw();
    return res;
  };
  function songTick() {
    var t = CT.mpSongTime(), changed = false;
    S.notes.forEach(function (n) { if (n.state === 'wait' && t > n.t + CT.MP.GOOD_S) { n.state = 'miss'; S.misses++; changed = true; } });
    var last = S.notes[S.notes.length - 1];
    if (!S.done && last && t > last.t + last.d + CT.MP.TAIL_S && !CT.mpNext()) { finishSong(); return true; }
    return changed;
  }
  function finishSong() {
    S.done = true; S.stars = CT.mpStars(S.hits, S.notes.length); S.view = 'done';
    emit({ type: 'mp_song_done', song: S.song, hits: S.hits, total: S.notes.length, stars: S.stars });
    sound('cheer', S.stars);
    pay('song');
  }
  CT.mpStop = function () { S.view = 'pick'; S.done = false; S.notes = []; draw(); };
  // ---- the practice timer (honor system) ----
  CT.mpTimerOpen = function () { var T = S.timer; T.left = CT.MP.TIMER_S; T.running = false; T.done = false; T.beats = 0; S.view = 'timer'; S.lastPay = ''; emit({ type: 'mp_timer_open' }); draw(); };
  CT.mpTimerGo = function () {
    var T = S.timer; if (T.done) return;
    T.running = !T.running; T.last = CT.mpNow(); T.nextBeat = T.last;
    emit({ type: T.running ? 'mp_timer_start' : 'mp_timer_pause', left: Math.round(T.left) }); draw();
  };
  CT.mpMetro = function (on) { S.timer.metro = on === undefined ? !S.timer.metro : !!on; S.timer.nextBeat = CT.mpNow(); draw(); };
  CT.mpBpm = function (d) { var T = S.timer; T.bpm = Math.max(CT.MP.BPM_MIN, Math.min(CT.MP.BPM_MAX, T.bpm + d)); T.nextBeat = CT.mpNow(); draw(); };
  function timerTick() {
    var T = S.timer; if (!T.running) return false;
    var now = CT.mpNow(), dt = Math.min(now - T.last, 1.0);    // a sleeping tablet does not count as practice
    T.last = now; T.left = Math.max(0, T.left - Math.max(0, dt));
    if (T.metro) {
      if (now - T.nextBeat > 1) T.nextBeat = now;
      while (now >= T.nextBeat) { sound('click', T.beats % 4 === 0); T.beats++; T.flash = now + 0.1; T.nextBeat += 60 / T.bpm; }
    }
    if (T.left <= 0) { T.running = false; T.done = true; emit({ type: 'mp_timer_done' }); sound('cheer', 3); pay('timer'); }
    return true;
  }
  CT.mpTick = function () { if (!S.open) return; var ch = false; if (S.view === 'play') ch = songTick(); else if (S.view === 'timer') ch = timerTick(); if (ch || S.view === 'play' || S.view === 'timer') draw(); };
  // ---- pay: the shared bank path; a refusal is kind and quiet ----
  function pay(how) {
    var b = O && O.bank && O.bank();
    function said(res, amt) { S.paying = false; S.lastPay = CT.mpPayLine(res, amt); emit({ type: 'mp_pay', how: how, res: res }); draw(); }
    if (!b || !b.ready) return said('offline');
    if (b.paidToday(CT.MP.JOB)) return said('already');
    S.paying = true; draw();
    try { b.payJob(CT.MP.JOB).then(function (res) { said(res, b.lastAmount); }, function () { said('error'); }); } catch (e) { said('error'); }
  }
  // ---- Note Ninjas, for full songs ----
  CT.mpNoteNinjas = function () {
    var ctx = ctxLast; if (!ctx || !CT.noteNinjasUrl) return false;
    var url = CT.noteNinjasUrl();
    CT.mpClose();
    ctx.emit({ type: 'portal_go', to: 'noteninjas', url: url, from: 'practice' });
    ctx.go(url, { back: 'music', toast: 'Off to Note Ninjas!' });
    return true;
  };

  // ---------- the practice piano in the room (room coordinates, like music.js) ----------
  CT.MP_SPOT = { x: 8.3, z: -3.0, near: { x: 1.3, z: 1.3 }, away: { x: 2.6, z: 2.6 } };   // the piano's right end (Ms. Viola stands at its left)
  CT.NPC_NAMES = CT.NPC_NAMES || {}; CT.NPC_NAMES.mpiano = 'Practice piano';
  CT.BIG_ASK = CT.BIG_ASK || {}; CT.BIG_ASK.mpiano = 1;
  CT.MP_ASK_TEXT = 'Play a song? Pick an instrument and a song, or practice your real piano.';
  CT.MP_ASK_CHOICES = [{ id: 'go', face: '\u{1F3B9}', word: 'Let\'s play!' }, { id: 'stay', face: '\u{1F3EB}', word: 'Not now' }];
  var Q = { asking: false, held: false };
  CT.mpSpotReset = function () { Q = { asking: false, held: false }; };
  CT.mpSpotState = function () { return Q; };
  function spotLocal(x, z) { var r = CT.ROOMS.music; return { x: x - r.cx - CT.MP_SPOT.x, z: z - r.cz - CT.MP_SPOT.z }; }
  CT.mpNear = function (x, z) { var l = spotLocal(x, z); return Math.abs(l.x) < CT.MP_SPOT.near.x && Math.abs(l.z) < CT.MP_SPOT.near.z; };
  CT.mpAway = function (x, z) { var l = spotLocal(x, z); return Math.abs(l.x) > CT.MP_SPOT.away.x || Math.abs(l.z) > CT.MP_SPOT.away.z; };
  CT.mpSpotTick = function (ctx) {
    var m = ctx.me(); ctxLast = ctx;
    if (CT.mpAway(m.x, m.z)) { if (Q.asking) ctx.hush('mpiano'); Q.asking = false; Q.held = false; return; }
    if (Q.asking || Q.held || S.open || !CT.mpNear(m.x, m.z)) return;
    Q.asking = true;
    ctx.emit({ type: 'mp_ask' });
    ctx.talk('mpiano', CT.MP_ASK_TEXT, CT.MP_ASK_CHOICES, function (id) { Q.asking = false; Q.held = true; ctx.hush('mpiano'); if (id === 'go') CT.mpOpen(); }, 'mpiano');
  };
  if (CT.ROOMS && CT.ROOMS.music) {
    var parts0 = CT.ROOMS.music.parts;
    CT.ROOMS.music.parts = function () {
      var P = parts0();
      P.push({ k: 'text', t: 'Play a song \u266A', w: 3.4, h: 0.6, x: 7.2, y: 2.9, z: -7.92, ry: 0 });   // a sign over the piano
      P.push({ k: 'box', w: 0.9, h: 0.02, d: 0.9, x: CT.MP_SPOT.x, y: 0.035, z: CT.MP_SPOT.z, c: '#f2c12e' });   // a gold mat: stand here
      return P;
    };
  }
  var inRoom = CT.areas && CT.areas.music_in;
  if (inRoom) CT.areas.music_in = {
    enter: function (ctx) { inRoom.enter(ctx); },
    leave: function (ctx) { if (Q.asking) ctx.hush('mpiano'); CT.mpSpotReset(); CT.mpClose(); inRoom.leave(ctx); },
    tick: function (ctx, dt) { inRoom.tick(ctx, dt); if (CT.roomAt && CT.roomAt(ctx.me().x, ctx.me().z) === CT.ROOMS.music) CT.mpSpotTick(ctx); }
  };
  if (CT.kitOn) {
    CT.kitOn('reset', function () { CT.mpClose(); CT.mpSpotReset(); });
    CT.kitOn('attach', function (opts) { CT.mpAttach({ bank: opts.bank, cover: opts.cover, emit: opts.emit }); });
  }
  // the question's picture: a piano with colored keys and notes (drawn here)
  CT.ASK_PICS = CT.ASK_PICS || {};
  CT.ASK_PICS.mpiano = function (g, W, H) {
    var gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, '#efe6fb'); gr.addColorStop(1, '#c9b8e8'); g.fillStyle = gr; g.fillRect(0, 0, W, H);
    var kw = (W - 40) / 8;
    CT.MP_KEYS.forEach(function (k, i) { g.fillStyle = '#ffffff'; g.fillRect(20 + i * kw + 1, H * 0.45, kw - 2, H * 0.48); g.fillStyle = k.col; g.fillRect(20 + i * kw + 1, H * 0.83, kw - 2, H * 0.1); });
    [0, 1, 3, 4, 5].forEach(function (i) { g.fillStyle = '#1f1c24'; g.fillRect(20 + (i + 1) * kw - kw * 0.3, H * 0.45, kw * 0.6, H * 0.28); });
    g.textAlign = 'center'; g.textBaseline = 'middle';
    [['\u266A', 0.25, 0.22, '#7d5bb5'], ['\u266B', 0.5, 0.18, '#e05aa8'], ['\u266A', 0.75, 0.24, '#3b82f6']].forEach(function (n) { g.font = 'bold 40px sans-serif'; g.fillStyle = n[3]; g.fillText(n[0], W * n[1], H * n[2]); });
  };

  // ---------- the sounds: made here with WebAudio (no files) ----------
  CT.mpSoundMaker = function (AC) {
    var ac = null;
    function ctx() { if (!ac && AC) { try { ac = new AC(); } catch (e) { ac = null; } } if (ac && ac.state === 'suspended' && ac.resume) { try { ac.resume(); } catch (e) { /* ok */ } } return ac; }
    function env(a, g, t, peak, att, dec) { g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t + att); g.gain.exponentialRampToValueAtTime(0.0001, t + att + dec); }
    function osc(a, type, f, t, dur, peak, att, dec, out) {
      var o = a.createOscillator(), g = a.createGain(); o.type = type; o.frequency.setValueAtTime(f, t);
      env(a, g, t, peak, att, dec); o.connect(g); g.connect(out || a.destination); o.start(t); o.stop(t + dur); return o;
    }
    var me = { made: 0, clicks: 0 };
    me.note = function (inst, midi) {
      var a = ctx(); me.made++; if (!a) return; var t = a.currentTime + 0.005, f = CT.mpFreq(midi);
      try {
        if (inst === 'xylo') { osc(a, 'sine', f * 2, t, 0.7, 0.35, 0.003, 0.55); osc(a, 'sine', f * 8, t, 0.2, 0.06, 0.002, 0.1); }
        else if (inst === 'drum') { var o = osc(a, 'sine', f, t, 0.5, 0.6, 0.002, 0.35); o.frequency.exponentialRampToValueAtTime(f * 0.5, t + 0.3); osc(a, 'triangle', f * 1.5, t, 0.1, 0.15, 0.001, 0.06); }
        else if (inst === 'uke') {
          var lp = a.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(f * 6, t); lp.frequency.exponentialRampToValueAtTime(f * 1.5, t + 0.4); lp.connect(a.destination);
          osc(a, 'sawtooth', f, t, 0.9, 0.22, 0.004, 0.75, lp); osc(a, 'triangle', f * 2, t, 0.5, 0.08, 0.004, 0.35, lp);
        } else { osc(a, 'triangle', f, t, 1.4, 0.35, 0.006, 1.2); osc(a, 'sine', f * 2, t, 0.8, 0.12, 0.006, 0.6); osc(a, 'sine', f * 3, t, 0.4, 0.04, 0.004, 0.3); }
      } catch (e) { /* no sound is fine */ }
    };
    me.click = function (accent) { var a = ctx(); me.clicks++; if (!a) return; try { osc(a, 'square', accent ? 1500 : 1000, a.currentTime + 0.005, 0.05, accent ? 0.25 : 0.15, 0.001, 0.03); } catch (e) { /* ok */ } };
    me.cheer = function (stars) { var a = ctx(); if (!a) return; var t = a.currentTime + 0.02; try { [60, 64, 67, 72].slice(0, 1 + (stars || 1)).forEach(function (m, i) { osc(a, 'triangle', CT.mpFreq(m), t + i * 0.12, 0.5, 0.25, 0.005, 0.4); }); } catch (e) { /* ok */ } };
    return me;
  };
  if (G.document) CT.mpSound = CT.mpSoundMaker(G.AudioContext || G.webkitAudioContext);

  // ---------- the window (the page only) ----------
  var CSS = '' +
    '.card.mp { max-width: 980px; text-align: center; padding: 16px 18px; }' +
    '.mp h2 { margin: 4px 0 8px; } .mp h3 { margin: 8px 0 4px; font-size: 18px; }' +
    '.mprow { display: flex; flex-wrap: wrap; justify-content: center; align-items: center; gap: 4px; }' +
    '#mpSlower, #mpFaster { font-size: 28px; min-width: 64px; }' +
    '.mprow .btn.on { background: #fde6f2; border-color: #e05aa8; box-shadow: 0 0 0 3px #f7b8d8 inset; }' +
    '.mp .btn .face { margin-right: 6px; }' +
    '.mplane { position: relative; height: 38vh; min-height: 150px; background: linear-gradient(#2b1e5a, #5a2f9a); border-radius: 16px; overflow: hidden; margin: 6px 0; }' +
    '.mplane .lane { position: absolute; top: 0; bottom: 0; border-left: 1px solid rgba(255,255,255,0.12); }' +
    '.mplane .hitline { position: absolute; left: 0; right: 0; bottom: 10px; height: 4px; background: rgba(255,255,255,0.7); }' +
    '.mplane .note { position: absolute; height: 30px; border-radius: 15px; border: 3px solid #fff; box-sizing: border-box; color: #fff; font-weight: bold; font-size: 16px; line-height: 24px; }' +
    '.mplane .note.great, .mplane .note.good { opacity: 0.25; } .mplane .note.miss { opacity: 0.35; filter: grayscale(1); }' +
    '.mpkeys { display: flex; gap: 6px; height: 24vh; min-height: 90px; }' +
    '.mpkeys button { flex: 1; border-radius: 0 0 16px 16px; border: 3px solid #d8c4f5; background: #fff; font-size: 26px; font-weight: bold; color: #3a3142; cursor: pointer; position: relative; padding: 0; touch-action: manipulation; }' +
    '.mpkeys button .dot { position: absolute; left: 10%; right: 10%; bottom: 8px; height: 18px; border-radius: 9px; }' +
    '.mpkeys button.next { box-shadow: 0 0 0 4px #ffd34d, 0 0 18px #ffd34d; } .mpkeys button.hit { transform: translateY(3px); background: #fff7d6; }' +
    '.mpstars { font-size: 64px; letter-spacing: 8px; } .mpstars .off { opacity: 0.25; }' +
    '.mpmsg { font-size: 18px; min-height: 24px; margin: 6px 0; } .mpmsg.yay { color: #c23f86; font-weight: bold; }' +
    '.mpclock { font-size: 84px; font-weight: bold; font-variant-numeric: tabular-nums; color: #3a3142; }' +
    '.mpbeat { display: inline-block; width: 34px; height: 34px; border-radius: 50%; background: #e7dcf7; vertical-align: middle; margin: 0 10px; } .mpbeat.on { background: #e05aa8; }' +
    '.mpbpm { font-size: 22px; font-weight: bold; min-width: 120px; display: inline-block; }' +
    '@media (max-height: 460px) { .card.mp { padding: 8px 12px; } .mp h2 { font-size: 20px; margin: 0 0 4px; } .mp h3 { font-size: 15px; margin: 4px 0 2px; } .mplane { height: 30vh; min-height: 100px; }' +
    ' .mplane .note { height: 22px; line-height: 16px; font-size: 13px; border-width: 2px; } .mpkeys { height: 30vh; min-height: 80px; } .mpkeys button { font-size: 20px; } .mpstars { font-size: 44px; } .mpclock { font-size: 56px; } .mp .btn { min-height: 40px; padding: 6px 10px; font-size: 15px; margin: 2px; } }';
  function buildUi() {
    var D = G.document, wrap = D.createElement('div');
    var st = D.createElement('style'); st.id = 'mpStyle'; st.textContent = CSS; D.head.appendChild(st);
    wrap.id = 'mpPanel'; wrap.className = 'panel hidden';
    wrap.innerHTML = '<div class="card mp"><button class="xbtn" type="button" aria-label="Close" id="mpX">&#10005;</button><h2 id="mpTitle">Music Practice</h2><div id="mpBody"></div></div>';
    D.body.appendChild(wrap);
    wrap.querySelector('#mpX').addEventListener('click', function () { CT.mpClose(); });
    function el(tag, cls, text) { var e = D.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; }
    function btn(cls, face, word, fn, id) { var b = el('button', 'btn ' + cls); b.type = 'button'; if (id) b.id = id; if (face) b.appendChild(el('span', 'face', face)); b.appendChild(el('span', '', word)); b.addEventListener('click', function (e) { e.preventDefault(); fn(); }); return b; }
    var built = null;     // the play view is kept between frames (the notes move; the keys stay)
    function playView(body) {
      var lane = el('div', 'mplane'), keys = el('div', 'mpkeys'), n = CT.MP_KEYS.length, notes = {};
      CT.MP_KEYS.forEach(function (k, i) {
        var l = el('div', 'lane'); l.style.left = (100 * i / n) + '%'; l.style.width = (100 / n) + '%'; lane.appendChild(l);
        var b = el('button', ''); b.type = 'button'; b.setAttribute('data-key', k.id); b.appendChild(el('span', '', k.name));
        var dot = el('span', 'dot'); dot.style.background = k.col; b.appendChild(dot);
        b.addEventListener('pointerdown', function (e) { e.preventDefault(); CT.mpTap(k.id); });
        b.addEventListener('click', function (e) { e.preventDefault(); if (e.detail === 0 || !G.PointerEvent) CT.mpTap(k.id); });   // keyboard / no pointer events
        keys.appendChild(b);
      });
      lane.appendChild(el('div', 'hitline'));
      S.notes.forEach(function (nn) {
        var k = CT.mpKey(nn.key), i = CT.MP_KEYS.indexOf(k), d = el('div', 'note', k.name);
        d.style.left = (100 * i / n + 0.8) + '%'; d.style.width = (100 / n - 1.6) + '%'; d.style.background = k.col; d.setAttribute('data-i', nn.i);
        lane.appendChild(d); notes[nn.i] = d;
      });
      var info = el('p', 'mpmsg', ''), foot = el('div', 'mprow');
      foot.appendChild(btn('ghost', '\u23F9\uFE0F', 'Stop', CT.mpStop, 'mpStop'));
      body.appendChild(lane); body.appendChild(info); body.appendChild(keys); body.appendChild(foot);
      return { lane: lane, keys: keys, notes: notes, info: info, key: S.t0 };
    }
    function movePlay(v) {
      var t = CT.mpSongTime(), now = CT.mpNow(), H = v.lane.clientHeight || 300, next = CT.mpNext();
      S.notes.forEach(function (nn) {
        var d = v.notes[nn.i], y = (H - 40) * (1 - (nn.t - t) / CT.MP.LEAD_S);     // reaches the line at its time
        d.style.top = Math.round(y) + 'px'; d.style.display = y < -40 || y > H + 10 ? 'none' : '';
        d.className = 'note ' + (nn.state === 'wait' ? '' : nn.state);
      });
      Array.prototype.forEach.call(v.keys.children, function (b) {
        var id = b.getAttribute('data-key');
        b.classList.toggle('next', !!next && next.key === id && next.t - t < 0.9);
        b.classList.toggle('hit', (S.glow[id] || 0) > now);
      });
      v.info.textContent = t < 0 ? 'Get ready... ' + Math.ceil(-t) : S.msg + '  ' + S.hits + ' of ' + S.notes.length;
    }
    var ui = {
      draw: function () {
        wrap.classList.toggle('hidden', !S.open);
        if (!S.open) { built = null; return; }
        var body = wrap.querySelector('#mpBody');
        if (S.view === 'play') {
          if (!built || built.key !== S.t0) { body.innerHTML = ''; built = playView(body); }
          movePlay(built); return;
        }
        built = null;
        if (S.view === 'timer' && ui.timerBits && body.contains(ui.timerBits.clock)) { ui.timerMove(); return; }
        body.innerHTML = ''; ui.timerBits = null;
        var song = CT.mpSong(S.song);
        if (S.view === 'pick') {
          body.appendChild(el('h3', '', 'Pick an instrument'));
          var r1 = el('div', 'mprow'); CT.MP_INSTRUMENTS.forEach(function (x) { var b = btn(S.inst === x.id ? 'on' : '', x.face, x.word, function () { CT.mpPick('inst', x.id); }); b.setAttribute('data-inst', x.id); r1.appendChild(b); }); body.appendChild(r1);
          body.appendChild(el('h3', '', 'Pick a song'));
          var r2 = el('div', 'mprow'); CT.MP_SONGS.forEach(function (x) { var b = btn(S.song === x.id ? 'on' : '', x.face, x.word, function () { CT.mpPick('song', x.id); }); b.setAttribute('data-song', x.id); r2.appendChild(b); }); body.appendChild(r2);
          var r3 = el('div', 'mprow');
          r3.appendChild(btn(S.slow ? 'on' : '', '\u{1F422}', 'Slow', function () { CT.mpPick('speed', true); }, 'mpSlow'));
          r3.appendChild(btn(S.slow ? '' : 'on', '\u{1F407}', 'Normal', function () { CT.mpPick('speed', false); }, 'mpNormal'));
          body.appendChild(r3);
          var r4 = el('div', 'mprow');
          r4.appendChild(btn('primary big', '\u25B6\uFE0F', 'Play ' + song.word, CT.mpPlay, 'mpPlay'));
          body.appendChild(r4);
          var r5 = el('div', 'mprow');
          r5.appendChild(btn('', '\u23F1\uFE0F', 'Practice my real piano', CT.mpTimerOpen, 'mpTimer'));
          r5.appendChild(btn('ghost', '\u{1F977}', 'Full songs: Note Ninjas', CT.mpNoteNinjas, 'mpNinjas'));
          body.appendChild(r5);
          return;
        }
        if (S.view === 'done') {
          body.appendChild(el('h3', '', song.word + ': you finished!'));
          var stars = el('div', 'mpstars'); for (var i = 0; i < 3; i++) stars.appendChild(el('span', i < S.stars ? '' : 'off', '\u2B50')); stars.setAttribute('data-stars', S.stars); body.appendChild(stars);
          body.appendChild(el('p', 'mpmsg', S.hits + ' of ' + S.notes.length + ' notes' + (S.stars === 3 ? ': wow!' : S.stars === 2 ? ': great job!' : ': keep practicing!')));
          body.appendChild(el('p', 'mpmsg yay', S.paying ? '...' : S.lastPay)).id = 'mpPay';
          var r = el('div', 'mprow');
          r.appendChild(btn('primary big', '\u{1F501}', 'Play again', CT.mpPlay, 'mpAgain'));
          r.appendChild(btn('', '\u{1F3B5}', 'Pick another', CT.mpStop, 'mpBack'));
          body.appendChild(r); return;
        }
        if (S.view === 'timer') {
          var T = S.timer;
          body.appendChild(el('h3', '', 'Practice on your real piano'));
          body.appendChild(el('p', 'mpmsg', 'Start the timer, then play your own keyboard for 5 minutes.'));
          var clock = el('div', 'mpclock', CT.mpClock(T.left)); clock.id = 'mpClock'; body.appendChild(clock);
          var go = btn('primary big', T.running ? '\u23F8\uFE0F' : '\u25B6\uFE0F', T.running ? 'Pause' : (T.left < CT.MP.TIMER_S ? 'Keep going' : 'Start'), CT.mpTimerGo, 'mpGo');
          if (T.done) go.disabled = true;
          var r6 = el('div', 'mprow'); r6.appendChild(go); body.appendChild(r6);
          var r7 = el('div', 'mprow');
          r7.appendChild(btn(T.metro ? 'on' : '', '\u{1F3B5}', T.metro ? 'Metronome on' : 'Metronome off', function () { CT.mpMetro(); }, 'mpMetro'));
          r7.appendChild(btn('', '', '\u2212', function () { CT.mpBpm(-CT.MP.BPM_STEP); }, 'mpSlower'));
          var bpm = el('span', 'mpbpm', T.bpm + ' beats'); bpm.id = 'mpBpm'; r7.appendChild(bpm);
          var beat = el('span', 'mpbeat'); r7.appendChild(beat);
          r7.appendChild(btn('', '', '+', function () { CT.mpBpm(CT.MP.BPM_STEP); }, 'mpFaster'));
          body.appendChild(r7);
          var pm = el('p', 'mpmsg yay', T.done ? (S.paying ? '...' : 'Five minutes! Great practice! ' + S.lastPay) : ''); pm.id = 'mpPay'; body.appendChild(pm);
          var r8 = el('div', 'mprow'); r8.appendChild(btn('ghost', '\u{1F3B5}', 'Back to songs', function () { S.timer.running = false; CT.mpStop(); }, 'mpBack')); body.appendChild(r8);
          ui.timerBits = { clock: clock, beat: beat, go: go, state: [T.running, T.done, T.metro, T.bpm, S.paying, S.lastPay].join() };
          return;
        }
      },
      timerMove: function () {
        var T = S.timer, b = ui.timerBits;
        if (b.state !== [T.running, T.done, T.metro, T.bpm, S.paying, S.lastPay].join()) { ui.timerBits = null; ui.draw(); return; }
        b.clock.textContent = CT.mpClock(Math.ceil(T.left));
        b.beat.classList.toggle('on', T.metro && T.running && (T.flash || 0) > CT.mpNow());
      }
    };
    // a steady frame for the moving notes and the timer (only while the window is open)
    setInterval(function () { if (S.open) CT.mpTick(); }, 50);
    return ui;
  }

  if (typeof module !== 'undefined' && module.exports) module.exports = CT;
})(typeof globalThis !== 'undefined' ? globalThis : this);
