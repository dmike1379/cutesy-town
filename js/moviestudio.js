/* Cutesy Town - moviestudio.js (the Movie Studio and the Movie Theater)
   What it holds:
     1. the movie as DATA (loads in Node for the checks): a project is a list of pieces (video clips, a title card,
        a "The End" card), each clip with its trim (in/out), its sound choice (my voice / clip sound / both), its
        voice take and up to 3 stickers or speech bubbles; background music from 4 tunes made here (WebAudio notes,
        our own), a volume, and undo. Trim, split, move, delete, the timeline, and which video type this browser records.
     2. the town: West Block spot W4 becomes the Movie Studio and spot W6 the Movie Theater (doors, signs, the map).
     3. on the page: the studio as one path of 7 steps with a step bar on top and one big Next button (movieflow.js):
        film, my clips, edit, voice (a 3-2-1 and several takes), music and titles, make the movie, watch; and the theater:
        its own Babylon scene with a big screen (VideoTexture), seats, popcorn, a curtain and lights that dim.
   Everything stays on this device: video files in IndexedDB, the project in localStorage. Nothing is uploaded or
   shared, nothing goes to friends or the database, and nothing costs credits. */
(function (G) {
  'use strict';
  var CT = G.CT = G.CT || (typeof require === 'function' ? require('./core.js') : {});
  if (!CT.msFlow && typeof require === 'function') require('./movieflow.js');     // the 7 steps and the guide (a script tag on the page)

  // ---------- 1. data ----------
  var MAX_CLIPS = 20, MAX_REC = 60, MAX_TAKES = 5, MAX_STK = 3, MAX_FX = 6, CARD_LEN = 3, MAX_MOVIES = 12, UNDO_MAX = 50, MIN_LEN = 0.5;
  var PKEY = 'cutesy_town_studio_project';
  var STICKERS = [{ id: 'star', name: 'Star' }, { id: 'heart', name: 'Heart' }, { id: 'sun', name: 'Sun' },
    { id: 'rainbow', name: 'Rainbow' }, { id: 'flower', name: 'Flower' }, { id: 'sparkle', name: 'Sparkles' }];
  var BUBBLES = ['Hi!', 'Wow!', 'Oh no!', 'Ta-da!', 'I love it!', "Let's go!", 'Ha ha!', 'The best day!'];
  var TITLES = ['My Movie', 'A Cutesy Town Movie', 'The Big Adventure', 'A Day in Town', 'Surprise!'];
  var ENDS = ['The End', 'The End!', 'Bye bye!', 'See you soon!'];
  var FONTS = [{ id: 'round', name: 'Round', css: '"Trebuchet MS", sans-serif' }, { id: 'fancy', name: 'Fancy', css: 'Georgia, serif' },
    { id: 'fun', name: 'Fun', css: '"Comic Sans MS", "Chalkboard SE", cursive' }, { id: 'robot', name: 'Robot', css: '"Courier New", monospace' }];
  var COLORS = ['#e75ea8', '#8b5cf6', '#3b82f6', '#2bb3a3', '#f08a24', '#3a3f4a'];
  // original tunes: [semitones from C4 (null = rest), beats]; bass = one root a bar
  var TUNES = [
    { id: 'none', name: 'No music' },
    { id: 'sunny', name: 'Sunny Walk', bpm: 116, wave: 'triangle', bass: [0, 5, 7, 0],
      notes: [[0, 1], [4, 1], [7, 1], [9, 1], [7, 2], [4, 1], [2, 1], [5, 1], [9, 1], [12, 1], [9, 1], [7, 2], [null, 1], [4, 1], [2, 1], [4, 1], [7, 1], [5, 1], [4, 1], [2, 2], [0, 2], [null, 2]] },
    { id: 'stars', name: 'Sleepy Stars', bpm: 72, wave: 'sine', bass: [0, 9, 5, 7],
      notes: [[12, 2], [7, 1], [9, 1], [4, 2], [null, 2], [9, 2], [5, 1], [7, 1], [2, 4], [7, 2], [4, 1], [5, 1], [0, 2], [2, 2], [4, 4]] },
    { id: 'silly', name: 'Silly Bounce', bpm: 140, wave: 'square', bass: [0, 0, 7, 5],
      notes: [[0, 0.5], [null, 0.5], [0, 0.5], [12, 0.5], [7, 1], [3, 0.5], [4, 0.5], [7, 0.5], [null, 0.5], [9, 0.5], [7, 0.5], [4, 1], [2, 0.5], [null, 0.5], [2, 0.5], [11, 0.5], [7, 1], [5, 0.5], [4, 0.5], [2, 0.5], [0, 1.5]] },
    { id: 'quest', name: 'Big Adventure', bpm: 100, wave: 'sawtooth', bass: [0, 8, 3, 10],
      notes: [[0, 1], [7, 1], [12, 1.5], [10, 0.5], [8, 1], [7, 1], [3, 2], [5, 1], [7, 1], [8, 1.5], [7, 0.5], [5, 1], [3, 1], [2, 2], [0, 4]] }
  ];
  CT.MS = { MAX_CLIPS: MAX_CLIPS, MAX_REC: MAX_REC, MAX_TAKES: MAX_TAKES, MAX_STK: MAX_STK, CARD_LEN: CARD_LEN, MAX_MOVIES: MAX_MOVIES, PKEY: PKEY,
    STICKERS: STICKERS, BUBBLES: BUBBLES, TITLES: TITLES, ENDS: ENDS, FONTS: FONTS, COLORS: COLORS, TUNES: TUNES };
  // sound effects, all made right here in code (no recordings from anywhere): each one is a list of numbers (the sound wave)
  var FXS = [
    { id: 'bell', name: 'Bell', icon: '&#128276;', len: 1.6 }, { id: 'boing', name: 'Boing', icon: '&#129432;', len: 0.8 },
    { id: 'slide', name: 'Slide whistle', icon: '&#127906;', len: 1.2 }, { id: 'pop', name: 'Pop', icon: '&#127880;', len: 0.18 },
    { id: 'honk', name: 'Honk honk', icon: '&#128663;', len: 0.6 }, { id: 'vroom', name: 'Vroom', icon: '&#127950;&#65039;', len: 1.8 },
    { id: 'sparkle', name: 'Magic', icon: '&#10024;', len: 1.0 }, { id: 'whoosh', name: 'Whoosh', icon: '&#128168;', len: 0.9 },
    { id: 'tada', name: 'Ta-da!', icon: '&#127930;', len: 1.2 }, { id: 'drum', name: 'Ba-dum-tss', icon: '&#129345;', len: 1.1 }
  ];
  CT.MS.FXS = FXS; CT.MS.MAX_FX = MAX_FX;
  CT.msFxById = function (id) { for (var i = 0; i < FXS.length; i++) if (FXS[i].id === id) return FXS[i]; return null; };
  CT.msFxSamples = function (id, sr) {
    var F = CT.msFxById(id); if (!F) return null;
    sr = sr || 44100;
    var n = Math.round(F.len * sr), out = new Float32Array(n), TAU = 2 * Math.PI, seed = 12345, ph = 0, ph2 = 0, lp = 0, lp2 = 0, i, t;
    function rnd() { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff * 2 - 1; }
    function ramp(t, a, r, len) { return Math.min(1, t / a, Math.max(0, (len - t) / r)); }
    function saw(p) { var x = p / TAU; return 2 * (x - Math.floor(x + 0.5)); }
    for (i = 0; i < n; i++) {
      t = i / sr; var v = 0, f;
      if (id === 'bell') { [[1, 1], [2.76, 0.5], [5.4, 0.25], [8.93, 0.12]].forEach(function (q, k) { v += q[1] * Math.sin(TAU * 880 * q[0] * t) * Math.exp(-t * 2.5 * (1 + k)); }); v *= Math.min(1, t / 0.004); }
      else if (id === 'boing') { f = 170 * (1 + 0.45 * Math.exp(-3.5 * t) * Math.sin(TAU * 13 * t)) + 60 * t; ph += TAU * f / sr; v = (Math.sin(ph) + 0.3 * Math.sin(2 * ph)) * Math.exp(-2.6 * t) * Math.min(1, t / 0.005); }
      else if (id === 'slide') { var u = t < 0.6 ? t / 0.6 : 1 - (t - 0.6) / 0.6; f = (520 + 900 * (u * u * (3 - 2 * u))) * (1 + 0.02 * Math.sin(TAU * 6 * t)); ph += TAU * f / sr; v = (Math.sin(ph) * 0.9 + rnd() * 0.03) * ramp(t, 0.04, 0.08, F.len); }
      else if (id === 'pop') { f = 150 + 750 * Math.exp(-t / 0.018); ph += TAU * f / sr; v = Math.sin(ph) * Math.exp(-t * 32) + (t < 0.003 ? rnd() * 0.8 : 0); }
      else if (id === 'honk') { var on = (t < 0.24) || (t > 0.32 && t < 0.56), tt = t < 0.28 ? t : t - 0.32; ph += TAU * 330 / sr; ph2 += TAU * 415 / sr; var raw = on ? (saw(ph) + saw(ph2)) * 0.5 * ramp(tt, 0.01, 0.02, 0.24) : 0; lp += 0.18 * (raw - lp); v = lp * 1.6; }
      else if (id === 'vroom') { var w = t < 1.1 ? Math.sin(Math.PI / 2 * t / 1.1) : 1 - 0.7 * (t - 1.1) / 0.7; f = 42 + 95 * w * w + 6 * Math.sin(TAU * 9 * t); ph += TAU * f / sr; ph2 += TAU * f * 0.5 / sr; var r = saw(ph) * 0.7 + (Math.sin(ph2) > 0 ? 0.35 : -0.35) + rnd() * 0.18; lp += 0.12 * (r - lp); v = lp * ramp(t, 0.06, 0.25, F.len) * 1.8; }
      else if (id === 'sparkle') { for (var k = 0; k < 12; k++) { var t0 = k * 0.075, d = t - t0; if (d >= 0 && d < 0.25) v += Math.sin(TAU * (1600 + ((k * 7919) % 11) * 230) * d) * Math.exp(-d * 18) * 0.5; } }
      else if (id === 'whoosh') { var c = 0.02 + 0.25 * Math.sin(Math.PI * t / F.len), x = rnd(); lp += c * (x - lp); lp2 += c * 0.5 * (lp - lp2); v = (lp - lp2) * 3.2 * Math.sin(Math.PI * t / F.len); }
      else if (id === 'tada') { var notes = t < 0.14 ? [523.25, 659.25] : [523.25, 659.25, 783.99, 1046.5], e = t < 0.14 ? ramp(t, 0.01, 0.03, 0.14) : ramp(t - 0.16, 0.02, 0.5, F.len - 0.16); var sm = 0; notes.forEach(function (q) { sm += saw(TAU * q * t) + 0.4 * Math.sin(TAU * q * t * 1.003); }); lp += 0.22 * (sm / notes.length - lp); v = t > 0.14 && t < 0.16 ? 0 : lp * 1.8 * e; }
      else if (id === 'drum') { [0, 0.18].forEach(function (t0, k) { var d = t - t0; if (d >= 0) v += Math.sin(TAU * (k ? 120 : 165) * d - 8 * Math.exp(-d * 30)) * Math.exp(-d * 9) * 0.9; }); var dc = t - 0.42; if (dc >= 0) { var nz = rnd(); lp += 0.5 * (nz - lp); v += (nz - lp) * Math.exp(-dc * 4.5) * 0.7; } }
      out[i] = v;
    }
    var pk = 0; for (i = 0; i < n; i++) pk = Math.max(pk, Math.abs(out[i]));
    if (pk > 0) for (i = 0; i < n; i++) out[i] = out[i] / pk * 0.8;
    return out;
  };
  var uidN = 0;
  CT.msId = function (pre) { uidN++; return (pre || 'x') + '_' + Date.now().toString(36) + '_' + uidN.toString(36) + Math.floor(Math.random() * 1e4).toString(36); };
  function copy(o) { return JSON.parse(JSON.stringify(o)); }
  function r2(t) { return Math.round(t * 100) / 100; }

  CT.msNew = function () { return { v: 1, clips: [], takes: {}, music: { tune: 'none', vol: 0.5 }, undo: [], flow: { step: 'film', done: {}, far: 0 } }; };
  function remember(p) { var s = copy(p); delete s.undo; delete s.flow;     // undo never moves her to another step
    p.undo.push(JSON.stringify(s)); if (p.undo.length > UNDO_MAX) p.undo.shift(); }
  CT.msUndo = function (p) {
    var last = p.undo.pop(); if (!last) return false;
    var s = JSON.parse(last); for (var k in s) p[k] = s[k];
    return true;
  };
  // a video clip from a stored file: src = the file's id, dur = its length in seconds
  CT.msAddClip = function (p, src, dur, how, thumb) {
    if (CT.msVideoCount(p) >= MAX_CLIPS || !(dur > 0)) return null;
    remember(p);
    var c = { id: CT.msId('c'), kind: 'video', src: src, dur: r2(dur), in: 0, out: r2(dur), audio: 'clip', voice: null, stk: [], how: how || 'town', thumb: thumb || null };
    var endAt = p.clips.length && p.clips[p.clips.length - 1].kind === 'end' ? p.clips.length - 1 : p.clips.length;
    p.clips.splice(endAt, 0, c);
    return c;
  };
  CT.msVideoCount = function (p) { return p.clips.filter(function (c) { return c.kind === 'video'; }).length; };
  CT.msFind = function (p, id) { for (var i = 0; i < p.clips.length; i++) if (p.clips[i].id === id) return i; return -1; };
  // the title card goes first, "The End" last; adding one that is there already just selects it
  CT.msAddCard = function (p, kind) {
    for (var i = 0; i < p.clips.length; i++) if (p.clips[i].kind === kind) return p.clips[i];
    remember(p);
    var c = { id: CT.msId(kind), kind: kind, text: kind === 'title' ? TITLES[0] : ENDS[0], font: 'round', color: kind === 'title' ? COLORS[0] : COLORS[1], dur: CARD_LEN, stk: [] };
    if (kind === 'title') p.clips.unshift(c); else p.clips.push(c);
    return c;
  };
  CT.msSet = function (p, id, key, val) {
    var i = CT.msFind(p, id); if (i < 0) return false;
    var c = p.clips[i];
    if (key === 'text') val = String(val || '').replace(/[\u0000-\u001f<>]/g, '').slice(0, 30);
    if (key === 'audio' && ['clip', 'voice', 'both'].indexOf(val) < 0) return false;
    if (c[key] === val) return false;
    remember(p); c[key] = val; return true;
  };
  CT.msTrim = function (p, id, a, b) {
    var i = CT.msFind(p, id); if (i < 0) return false;
    var c = p.clips[i]; if (c.kind !== 'video') return false;
    a = Math.max(0, Math.min(a, c.dur - MIN_LEN)); b = Math.min(c.dur, Math.max(b, a + MIN_LEN));
    a = r2(a); b = r2(b);
    if (a === c.in && b === c.out) return false;
    remember(p); c.in = a; c.out = b; return true;
  };
  // split at t (seconds in the clip's own file): two clips, the second gets a new id; voice, sound and stickers copy over
  CT.msSplit = function (p, id, t) {
    var i = CT.msFind(p, id); if (i < 0) return null;
    var c = p.clips[i]; if (c.kind !== 'video' || t < c.in + MIN_LEN || t > c.out - MIN_LEN) return null;
    remember(p);
    var d = copy(c); d.id = CT.msId('c'); d.in = r2(t); c.out = r2(t);
    p.clips.splice(i + 1, 0, d);
    return d;
  };
  // move a piece to a new place (cards stay first/last)
  CT.msMove = function (p, id, to) {
    var i = CT.msFind(p, id); if (i < 0) return false;
    var c = p.clips[i]; if (c.kind !== 'video') return false;
    var lo = p.clips[0] && p.clips[0].kind === 'title' ? 1 : 0, last = p.clips[p.clips.length - 1], hi = p.clips.length - 1 - (last && last.kind === 'end' ? 1 : 0);
    to = Math.max(lo, Math.min(hi, to));
    if (to === i) return false;
    remember(p); p.clips.splice(i, 1); p.clips.splice(to, 0, c); return true;
  };
  CT.msDelete = function (p, id) { var i = CT.msFind(p, id); if (i < 0) return false; remember(p); p.clips.splice(i, 1); return true; };
  CT.msAddSticker = function (p, id, what) {
    var i = CT.msFind(p, id); if (i < 0) return false;
    var c = p.clips[i]; c.stk = c.stk || [];
    if (c.stk.length >= MAX_STK) return false;
    var used = c.stk.map(function (s) { return s.p; }), pos = [0, 1, 2, 3].filter(function (q) { return used.indexOf(q) < 0; })[0];
    remember(p); c.stk.push({ s: what, p: pos }); return true;
  };
  CT.msRemoveSticker = function (p, id, k) { var i = CT.msFind(p, id); if (i < 0 || !p.clips[i].stk[k]) return false; remember(p); p.clips[i].stk.splice(k, 1); return true; };
  CT.msMusic = function (p, tune, vol) {
    var m = { tune: tune == null ? p.music.tune : tune, vol: vol == null ? p.music.vol : Math.max(0, Math.min(1, +vol)) };
    if (m.tune === p.music.tune && m.vol === p.music.vol) return false;
    remember(p); p.music = m; return true;
  };
  // voice takes belong to the clip's file, so the two halves of a split share them. at = where in the file the take starts.
  CT.msAddTake = function (p, src, take) {
    var list = p.takes[src] = p.takes[src] || [];
    list.push(take);
    var gone = [];
    while (list.length > MAX_TAKES) {
      var k = 0; while (k < list.length && p.clips.some(function (c) { return c.voice === list[k].id; })) k++;
      if (k >= list.length) break;
      gone.push(list.splice(k, 1)[0].id);
    }
    return gone;            // ids of old takes to remove from the device
  };
  // which piece plays when: [{c, start, len}] and the whole length
  CT.msTimeline = function (p) {
    var t = 0, segs = [];
    p.clips.forEach(function (c) {
      var len = c.kind === 'video' ? r2(c.out - c.in) : (c.dur || CARD_LEN);
      if (len <= 0) return;
      segs.push({ c: c, start: r2(t), len: len }); t += len;
    });
    return { segs: segs, total: r2(t) };
  };
  CT.msAt = function (p, t) { var tl = CT.msTimeline(p); for (var i = 0; i < tl.segs.length; i++) { var s = tl.segs[i]; if (t < s.start + s.len) return { i: i, seg: s, off: t - s.start }; } return null; };
  // the voice take's timing for a clip: start the take after `delay` s, from `offset` s into the take
  // A take that does not reach into this clip (recorded on the other half of a split, or the clip was trimmed after)
  // used to come out silent; now it plays from the start of this clip.
  CT.msVoiceTiming = function (c, take) {
    var d = take.at - c.in, clen = c.out - c.in, len = Math.max(0, Math.min(take.len - Math.max(0, -d), clen - Math.max(0, d)));
    if (len < 0.3) return { delay: 0, offset: 0, len: Math.max(0, Math.min(take.len, clen)) };
    return { delay: Math.max(0, d), offset: Math.max(0, -d), len: len };
  };
  // does a take really belong to this clip (its time inside the file overlaps the clip)?
  CT.msTakeFits = function (c, take) { return take.at < c.out - 0.3 && take.at + take.len > c.in + 0.3; };
  // delete a voice take: off every clip that used it (back to the clip's own sound), and out of the undo list too,
  // so Undo never brings back a take whose sound file is gone
  CT.msDeleteTake = function (p, src, id) {
    var list = p.takes[src] || [], k = -1;
    for (var i = 0; i < list.length; i++) if (list[i].id === id) k = i;
    if (k < 0) return false;
    function off(o) {
      if (o.takes && o.takes[src]) { o.takes[src] = o.takes[src].filter(function (t) { return t.id !== id; }); if (!o.takes[src].length) delete o.takes[src]; }
      (o.clips || []).forEach(function (c) { if (c.voice === id) { c.voice = null; c.audio = 'clip'; } });
    }
    off(p);
    p.undo = (p.undo || []).map(function (s) { try { var o = JSON.parse(s); off(o); return JSON.stringify(o); } catch (e) { return s; } });
    return true;
  };
  // sound effects on a clip: [{s: effect id, at: seconds in the clip's file}]; the halves of a split each play the ones inside them
  CT.msAddFx = function (p, id, s, at) {
    var i = CT.msFind(p, id); if (i < 0) return false;
    var c = p.clips[i]; if (c.kind !== 'video' || !CT.msFxById(s)) return false;
    c.fx = c.fx || [];
    if (CT.msFxIn(c).length >= MAX_FX) return false;
    remember(p); c.fx.push({ s: s, at: r2(Math.max(c.in, Math.min(c.out - 0.1, at))) });
    c.fx.sort(function (a, b) { return a.at - b.at; });
    return true;
  };
  CT.msFxIn = function (c) { return (c.fx || []).filter(function (f) { return f.at >= c.in && f.at < c.out; }); };
  CT.msRemoveFx = function (p, id, f) {
    var i = CT.msFind(p, id); if (i < 0) return false;
    var c = p.clips[i], k = (c.fx || []).indexOf(f); if (k < 0) return false;
    remember(p); c.fx.splice(k, 1); return true;
  };
  // the video type this browser can record: Chrome / Android = webm, iPad / iPhone Safari = mp4
  CT.msPickMime = function (isOk, audioOnly) {
    var list = audioOnly ? ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/aac']
      : ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm', 'video/mp4;codecs=avc1,mp4a', 'video/mp4'];
    for (var i = 0; i < list.length; i++) { try { if (isOk(list[i])) return list[i]; } catch (e) { /* next */ } }
    return '';
  };
  CT.msExt = function (mime) { return /mp4/.test(mime || '') ? 'mp4' : 'webm'; };
  // the project to save (no undo list), and back
  CT.msSaveText = function (p) { var s = copy(p); delete s.undo; return JSON.stringify(s); };
  CT.msLoadText = function (t) {
    try { var s = JSON.parse(t); if (!s || s.v !== 1 || !Array.isArray(s.clips)) return CT.msNew(); s.undo = []; s.takes = s.takes || {}; s.music = s.music || { tune: 'none', vol: 0.5 }; CT.msFlow(s); return s; } catch (e) { return CT.msNew(); }
  };
  // every file id the project still uses (clips and their takes)
  CT.msUsedFiles = function (p, u) {
    u = u || {}; p.takes = p.takes || {};
    p.clips.forEach(function (c) { if (c.src) { u[c.src] = 1; (p.takes[c.src] || []).forEach(function (t) { u[t.id] = 1; }); } });
    return u;
  };
  // the notes of a tune for `len` seconds from time 0: [{t, f, d, bass}]
  CT.msTuneNotes = function (id, len) {
    var T = TUNES.filter(function (x) { return x.id === id; })[0], out = [];
    if (!T || !T.notes) return out;
    var beat = 60 / T.bpm, t = 0, k = 0, bar = 0;
    var loopBeats = T.notes.reduce(function (s, n) { return s + n[1]; }, 0);
    while (t < len && out.length < 4000) {
      var n = T.notes[k % T.notes.length];
      if (n[0] !== null) out.push({ t: t, f: 261.63 * Math.pow(2, n[0] / 12), d: n[1] * beat * 0.9 });
      t += n[1] * beat; k++;
      if (k % T.notes.length === 0) bar += loopBeats;
    }
    for (var b = 0, bt = 0; bt < len; b++, bt += 4 * beat) out.push({ t: bt, f: 130.81 * Math.pow(2, T.bass[b % T.bass.length] / 12) / 2, d: 4 * beat * 0.95, bass: true });
    return out;
  };

  // ---------- 2. the town: Movie Studio (W4) and Movie Theater (W6) ----------
  var STUDIO_ID = 'west_4', THEATER_ID = 'west_6';
  CT.MS_DOOR = { halfW: 1.8, minZ: 3.6, maxZ: 6.2, outZ: 8.5 };     // West Block local coordinates (+z out of the front)
  function bx(w, h, d, x, y, z, c) { return { k: 'box', w: w, h: h, d: d, x: x, y: y, z: z, c: c, ry: 0 }; }
  function cyl(h, d, tess, x, y, z, c, rx, rz) { return { k: 'cone', h: h, db: d, dt: d, tess: tess || 12, x: x, y: y, z: z, c: c, rx: rx || 0, rz: rz || 0 }; }
  function ball(d, x, y, z, c) { return { k: 'ball', d: d, x: x, y: y, z: z, c: c, sx: 1, sy: 1, sz: 1 }; }
  // the studio: a lilac box with a big clapperboard on the roof and two film reels on the front
  function studioShape() {
    var P = [], cols = [], f = 3.06;
    P.push(bx(16, 6.5, 10, 0, 3.25, -2, '#b9a3e3'), bx(16.6, 0.5, 10.6, 0, 6.75, -2, '#ffffff'));
    P.push(bx(7, 2.6, 0.6, -2, 8.4, -3, '#2f2f38'));                                     // the clapperboard
    for (var i = 0; i < 4; i++) P.push(bx(1, 0.7, 0.65, -4.8 + i * 1.8, 10.1, -3, i % 2 ? '#ffffff' : '#2f2f38'));
    P.push(bx(7, 0.15, 0.62, -2, 9.7, -3, '#ffffff'));
    [-5.2, 5.2].forEach(function (x) {                                                     // film reels on the front
      P.push(cyl(0.3, 3.2, 20, x, 4.2, f + 0.1, '#3a3f4a', Math.PI / 2), cyl(0.34, 0.6, 10, x, 4.2, f + 0.12, '#f7cf3b', Math.PI / 2));
      for (var k = 0; k < 4; k++) { var a = k * Math.PI / 2 + 0.4; P.push(cyl(0.34, 0.6, 10, x + Math.cos(a) * 0.95, 4.2 + Math.sin(a) * 0.95, f + 0.12, '#b9a3e3', Math.PI / 2)); }
    });
    P.push({ k: 'door', w: 2.4, h: 3, x: 0, z: f, dbl: true, ry: 0 });
    P.push({ k: 'text', t: 'Movie Studio', w: 7, h: 1.1, x: 0, y: 5.2, z: f + 0.02, ry: 0 });
    P.push({ k: 'win', w: 1.8, h: 1.5, x: -4.5, y: 1.9, z: f, ry: 0 }, { k: 'win', w: 1.8, h: 1.5, x: 4.5, y: 1.9, z: f, ry: 0 });
    P.push(bx(3.4, 0.2, 2, 0, 0.1, f + 1.1, '#ffffff'));
    P.push(cyl(1.6, 0.18, 6, 6.6, 0.8, 6, '#3a3f4a'), bx(1.2, 0.9, 1.4, 6.6, 1.9, 6, '#3a3f4a'), cyl(0.8, 0.6, 10, 6.6, 1.9, 6.9, '#7fc3ea', Math.PI / 2));   // a camera on legs
    cols.push([0, -2, 16, 10], [6.6, 6, 1.4, 1.6]);
    P.push(cyl(2.2, 0.2, 6, -7, 1.1, 12, '#8a5a35'), { k: 'board', t1: 'Movie Studio', t2: 'Make your own movie!', x: -7, y: 2.6, z: 12 });
    cols.push([-7, 12, 0.4, 0.4]);
    return { parts: P, cols: cols };
  }
  // the theater: a tall red building with a yellow marquee and lights, and a big popcorn box by the door
  function theaterShape() {
    var P = [], cols = [], f = 4.06;
    P.push(bx(18, 9, 12, 0, 4.5, -2, '#c8414f'), bx(18.6, 0.6, 12.6, 0, 9.3, -2, '#f7cf3b'));
    P.push(bx(12, 2.2, 1.2, 0, 5.6, f + 0.5, '#f7cf3b'));
    P.push({ k: 'text', t: 'Movie Theater', w: 10, h: 1.3, x: 0, y: 5.6, z: f + 1.13, ry: 0 });
    for (var i = 0; i < 12; i++) P.push(ball(0.35, -5.5 + i, 6.85, f + 1.1, i % 2 ? '#ffffff' : '#ffe28a'), ball(0.35, -5.5 + i, 4.35, f + 1.1, i % 2 ? '#ffe28a' : '#ffffff'));
    P.push({ k: 'door', w: 2.6, h: 3.2, x: 0, z: f, dbl: true, ry: 0 });
    P.push(bx(2.2, 3.2, 0.2, -4, 2.6, f + 0.1, '#fffdf5'), bx(2.2, 3.2, 0.2, 4, 2.6, f + 0.1, '#fffdf5'));    // movie posters
    P.push(ball(1.2, -4, 2.9, f + 0.25, '#f7cf3b'), ball(1.2, 4, 2.9, f + 0.25, '#8b5cf6'));
    P.push(bx(3.2, 0.2, 2, 0, 0.1, f + 1.1, '#ffffff'));
    // the giant popcorn box: red and white stripes, popcorn on top
    for (var s = 0; s < 8; s++) { var a = s / 8 * 6.283; P.push(bx(0.9, 3, 0.25, 7 + Math.cos(a) * 1.05, 1.5, 7 + Math.sin(a) * 1.05, s % 2 ? '#ffffff' : '#d9534f')); }
    for (var q = 0; q < 9; q++) { var b = q / 9 * 6.283; P.push(ball(0.8, 7 + Math.cos(b) * 0.6, 3.2 + (q % 3) * 0.2, 7 + Math.sin(b) * 0.6, '#fff3c4')); }
    P.push(ball(1, 7, 3.6, 7, '#fff3c4'));
    cols.push([0, -2, 18, 12], [7, 7, 2.4, 2.4]);
    P.push(cyl(2.2, 0.2, 6, -7.5, 1.1, 12, '#8a5a35'), { k: 'board', t1: 'Movie Theater', t2: 'Watch your movies!', x: -7.5, y: 2.6, z: 12 });
    cols.push([-7.5, 12, 0.4, 0.4]);
    return { parts: P, cols: cols };
  }
  CT.MS_THEATER_DOOR = { halfW: 1.8, minZ: 4.6, maxZ: 7.2, outZ: 9.5 };
  if (CT.westById && CT.westById(STUDIO_ID)) {
    var wS = CT.westById(STUDIO_ID), wT = CT.westById(THEATER_ID);
    wS.name = 'Movie Studio'; wS.kind = 'studio'; wT.name = 'Movie Theater'; wT.kind = 'theater';
    var baseWestShape = CT.westShapeOf;
    CT.westShapeOf = function (w) { return w.id === STUDIO_ID ? studioShape() : w.id === THEATER_ID ? theaterShape() : baseWestShape(w); };
    CT.areas = CT.areas || {};
    CT.areas[STUDIO_ID] = { enter: function (ctx) { ctx.say('The Movie Studio! Walk in the door to make a movie.'); }, leave: function () {}, tick: function () {} };
    CT.areas[THEATER_ID] = { enter: function (ctx) { ctx.say('The Movie Theater! Walk in the door to watch your movies.'); }, leave: function () {}, tick: function () {} };
  }
  if (CT.drawTownMap) {
    var baseMap = CT.drawTownMap;
    CT.drawTownMap = function (cv, me, others) {
      baseMap(cv, me, others);
      var C = CT.C, W = cv.width, H = cv.height, g = cv.getContext && cv.getContext('2d'); if (!g) return;
      var left = C.EDGE_W + 4, right = -C.EDGE - 4, S = Math.min(W / (left - right), H / (2 * C.EDGE + 8)), mid = (left + right) / 2;
      [[STUDIO_ID, 'W4. Movie Studio', 'open!', '#e3d6fb'], [THEATER_ID, 'W6. Movie Theater', 'open!', '#ffd0d5']].forEach(function (q) {
        var w = CT.westById(q[0]), x = W / 2 + (mid - w.x) * S, y = H / 2 + w.z * S, h = C.CELL / 2 * S - 3;
        g.fillStyle = q[3]; g.fillRect(x - h, y - h, 2 * h, 2 * h);
        g.fillStyle = '#3d3f47'; g.textAlign = 'center'; g.font = 'bold 13px "Trebuchet MS", sans-serif';
        g.fillText(q[1], x, y - 4); g.font = '12px "Trebuchet MS", sans-serif'; g.fillText(q[2], x, y + 13);
      });
    };
  }
  function westLocal(w, x, z) { var c = Math.cos(w.face), s = Math.sin(w.face), dx = x - w.x, dz = z - w.z; return { x: dx * c - dz * s, z: dx * s + dz * c }; }
  CT.msAtDoor = function (x, z) {
    if (!CT.westById) return null;
    var a = westLocal(CT.westById(STUDIO_ID), x, z), D = CT.MS_DOOR;
    if (Math.abs(a.x) <= D.halfW && a.z >= D.minZ && a.z <= D.maxZ) return 'studio';
    var b = westLocal(CT.westById(THEATER_ID), x, z), E = CT.MS_THEATER_DOOR;
    if (Math.abs(b.x) <= E.halfW && b.z >= E.minZ && b.z <= E.maxZ) return 'theater';
    return null;
  };
  CT.msDoorPoint = function (which, out) {
    var w = CT.westById(which === 'theater' ? THEATER_ID : STUDIO_ID), D = which === 'theater' ? CT.MS_THEATER_DOOR : CT.MS_DOOR;
    return CT.toWorld(w, 0, out ? D.outZ : (D.minZ + D.maxZ) / 2);
  };

  // ---------- 3. on the page ----------
  var doc = typeof document !== 'undefined' ? document : null;
  // video and sound elements: play / pause / load, quietly skipped where the page has no media (the jsdom check)
  var NOMEDIA = !!(G.navigator && /jsdom/i.test(G.navigator.userAgent || ''));
  function Mplay(v) { if (NOMEDIA || !v || !v.play) return Promise.reject(new Error('no media')); try { var p = v.play(); return p && p.then ? p : Promise.resolve(); } catch (e) { return Promise.reject(e); } }
  function Mpause(v) { if (!NOMEDIA && v && v.pause) try { v.pause(); } catch (e) { /* ok */ } }
  function Mload(v) { if (!NOMEDIA && v && v.load) try { v.load(); } catch (e) { /* ok */ } }

  // the device's file box (IndexedDB); a memory box when there is none (the jsdom check)
  function makeFiles() {
    var mem = {}, dbP = null;
    function open() {
      if (dbP) return dbP;
      dbP = new Promise(function (ok, no) {
        if (!G.indexedDB) return no(new Error('no IndexedDB'));
        var rq = G.indexedDB.open('cutesy_town_studio', 1);
        rq.onupgradeneeded = function () { rq.result.createObjectStore('files', { keyPath: 'id' }); };
        rq.onsuccess = function () { ok(rq.result); }; rq.onerror = function () { no(rq.error); };
      }).catch(function () { return null; });
      return dbP;
    }
    function tx(mode, fn) {
      return open().then(function (db) {
        if (!db) { var o = fn(null); return o && Object.prototype.hasOwnProperty.call(o, 'result') ? o.result : o; }
        return new Promise(function (ok, no) {
          var t = db.transaction('files', mode), st = t.objectStore('files'), out = fn(st);
          t.oncomplete = function () { ok(out && out.result !== undefined ? out.result : out); }; t.onerror = function () { no(t.error); };
        });
      });
    }
    return {
      put: function (item) { return tx('readwrite', function (st) { if (!st) { mem[item.id] = item; return null; } return st.put(item); }); },
      get: function (id) { return tx('readonly', function (st) { if (!st) return { result: mem[id] }; return st.get(id); }); },
      del: function (id) { return tx('readwrite', function (st) { if (!st) { delete mem[id]; return null; } return st.delete(id); }); },
      all: function () { return tx('readonly', function (st) { if (!st) return { result: Object.keys(mem).map(function (k) { return mem[k]; }) }; return st.getAll(); }); },
      memory: function () { return dbP && dbP.then ? dbP : Promise.resolve(null); }
    };
  }

  var CSS = '#msPanel,#msRec,#msTheater{position:fixed;z-index:22;font-family:"Trebuchet MS",sans-serif;user-select:none;-webkit-user-select:none}' +
    '#msPanel{inset:0;background:#2a2140;color:#fff;overflow:hidden;display:flex;flex-direction:column;padding:calc(8px + var(--st,0px)) calc(10px + var(--sr,0px)) calc(8px + var(--sb,0px)) calc(10px + var(--sl,0px))}' +
    '#msPanel.hidden,#msRec.hidden,#msTheater.hidden,#msPanel .hidden,#msTheater .hidden{display:none!important}' +
    '.mstop{display:flex;gap:8px;align-items:center;flex:none}.mstop h2{flex:1;margin:0;font-size:24px;color:#ffe28a;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
    '.msb{min-height:56px;min-width:56px;border:3px solid #fff;border-radius:18px;background:#7fb6e8;color:#fff;font:bold 18px "Trebuchet MS",sans-serif;padding:4px 14px;cursor:pointer;box-shadow:0 3px 8px rgba(0,0,0,.3)}' +
    '.msb:disabled,.msb.dim{opacity:.45}.msb.pink{background:#e75ea8}.msb.go{background:#5cb85c}.msb.red{background:#e2453c}.msb.purple{background:#8b5cf6}.msb.on{background:#f7a928;color:#3d2a00}.msb.ghost{background:transparent}' +
    '.msbody{flex:1;min-height:0;overflow:auto;margin-top:8px}' +
    '.mshome{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px}' +
    '.mstile{min-height:150px;border-radius:24px;border:4px solid #fff;color:#fff;font:bold 22px "Trebuchet MS",sans-serif;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;cursor:pointer;padding:8px}' +
    '.mstile i{font-style:normal;font-size:48px;line-height:1}.mstile small{font-size:14px;opacity:.9}' +
    '.mstip{color:#e6dcff;font-size:17px;margin:6px 0;min-height:1.3em}' +
    '.msmsg{position:fixed;left:50%;bottom:calc(16px + var(--sb,0px));transform:translateX(-50%);background:rgba(20,10,40,.92);color:#fff;border-radius:16px;padding:10px 16px;font-weight:bold;font-size:18px;z-index:30;max-width:86%;text-align:center;pointer-events:none}' +
    '.msbody.ed{display:flex;flex-direction:column;overflow:hidden}.msbody.ed .msstage{flex:1;min-height:0}.msbody.ed .mstools{overflow-y:auto;min-height:0;padding-right:4px}.msleft{min-height:0;overflow:hidden;display:flex;flex-direction:column;gap:6px}' +
    '.msstage{display:grid;grid-template-columns:minmax(0,1.25fr) minmax(0,1fr);gap:12px;min-height:0}' +
    '.msscreen{position:relative;background:#000;border-radius:16px;overflow:hidden;aspect-ratio:16/9;width:100%}' +
    '.msscreen video,.msscreen canvas{position:absolute;inset:0;width:100%;height:100%;object-fit:contain;background:#000}.msscreen canvas.ov{background:transparent;pointer-events:none}' +
    '.mstools{display:flex;flex-direction:column;gap:8px;min-width:0}.msvlist{display:flex;flex-direction:column;gap:8px;flex:none}.msrow{display:flex;flex-wrap:wrap;gap:8px;align-items:center}' +
    '.msrow .msb{flex:1 1 auto}.mslbl{font-weight:bold;color:#ffe28a;font-size:16px;margin-top:4px}' +
    '.mschip{min-height:48px;border-radius:14px;border:3px solid #fff;background:#4a3a6e;color:#fff;font:bold 16px "Trebuchet MS",sans-serif;padding:2px 12px;cursor:pointer}' +
    '.mschip.on{background:#f7a928;color:#3d2a00}.mschip canvas{vertical-align:middle}' +
    '.msstrip{display:flex;gap:10px;overflow-x:auto;padding:8px 4px;flex:none;-webkit-overflow-scrolling:touch;touch-action:pan-x;background:rgba(255,255,255,.08);border-radius:18px;margin-top:8px}' +
    '.mstile2{flex:0 0 auto;width:128px;height:96px;border-radius:14px;border:4px solid #fff;position:relative;overflow:hidden;cursor:pointer;background:#4a3a6e;background-size:cover;background-position:center;touch-action:pan-x}' +
    '.mstile2.on{border-color:#f7a928;transform:translateY(-4px)}.mstile2.drag{opacity:.6;outline:4px dashed #ffe28a}' +
    '.mstile2 b{position:absolute;left:4px;top:2px;background:rgba(0,0,0,.6);border-radius:8px;padding:0 6px;font-size:14px}.mstile2 span{position:absolute;right:4px;bottom:2px;background:rgba(0,0,0,.6);border-radius:8px;padding:0 6px;font-size:13px}' +
    '.mstile2 em{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font-style:normal;font-weight:bold;font-size:15px;text-align:center;padding:4px}' +
    '.mstrim{position:relative;height:64px;background:#4a3a6e;border-radius:14px;margin:4px 26px;touch-action:none}' +
    '.mstrim .keep{position:absolute;top:0;bottom:0;background:rgba(247,169,40,.45);border-top:4px solid #f7a928;border-bottom:4px solid #f7a928}' +
    '.mstrim .h{position:absolute;top:-6px;width:52px;height:76px;margin-left:-26px;border-radius:16px;background:#f7a928;border:3px solid #fff;display:flex;align-items:center;justify-content:center;font-weight:bold;color:#3d2a00;font-size:22px;touch-action:none}' +
    '.mstrim .ph{position:absolute;top:-4px;bottom:-4px;width:4px;margin-left:-2px;background:#fff;pointer-events:none}' +
    '.msbig{width:100%;min-height:120px;border-radius:28px;border:5px solid #fff;font:bold 40px "Trebuchet MS",sans-serif;color:#fff;cursor:pointer;background:#e2453c}' +
    '.msbig.stop{animation:mspulse 1.1s infinite}@keyframes mspulse{50%{filter:brightness(1.3)}}' +
    '.mscount{position:fixed;inset:0;z-index:31;background:rgba(10,6,20,.85);display:flex;align-items:center;justify-content:center;font-size:40vmin;font-weight:bold;color:#ffe28a}' +
    '.msmeter{height:14px;border-radius:7px;background:#4a3a6e;overflow:hidden}.msmeter i{display:block;height:100%;width:0;background:#5cb85c}' +
    '.mstake{display:flex;gap:8px;align-items:center;background:#3a2e58;border-radius:14px;padding:6px 10px;border:3px solid transparent}.mstake.pick{border-color:#5cb85c}.mstake b{flex:1}' +
    '.msbar{height:22px;border-radius:11px;background:#4a3a6e;overflow:hidden}.msbar i{display:block;height:100%;width:0;background:#f7a928}' +
    '.msmovie{display:flex;flex-wrap:wrap;gap:10px;align-items:center;background:#3a2e58;border-radius:16px;padding:8px;margin-bottom:8px}.msmovie img{width:128px;height:72px;border-radius:10px;background:#000;object-fit:cover;flex:none}.msmovie b{flex:1;min-width:0}' +
    '.msdlg{position:fixed;inset:0;z-index:32;background:rgba(10,6,20,.6);display:flex;align-items:center;justify-content:center}.msdlg div{background:#fff8ec;color:#3d3f47;border-radius:24px;padding:18px;max-width:520px;text-align:center;font-size:20px;font-weight:bold}' +
    '#msRec{top:calc(8px + var(--st,0px));left:50%;transform:translateX(-50%);display:flex;gap:8px;align-items:center;background:rgba(20,10,40,.85);border-radius:22px;padding:8px 12px;color:#fff;font-weight:bold;font-size:20px}' +
    '#msRec .dot{color:#ff4b4b}#msRec.paused .dot{color:#aaa}' +
    '#msTheater{inset:0;pointer-events:none}#msTheater>*{pointer-events:auto}' +
    '#msTheater .mstop{position:absolute;top:calc(8px + var(--st,0px));left:calc(8px + var(--sl,0px));right:calc(8px + var(--sr,0px))}' +
    '#msTheater .mstop h2{text-shadow:0 2px 4px #000}' +
    '#msPick{position:absolute;left:calc(8px + var(--sl,0px));right:calc(8px + var(--sr,0px));bottom:calc(8px + var(--sb,0px));display:flex;gap:10px;overflow-x:auto;padding:8px;background:rgba(20,10,40,.8);border-radius:20px;touch-action:pan-x}' +
    '#msPick button{flex:0 0 auto;width:150px;min-height:110px;border-radius:16px;border:4px solid #fff;background:#4a3a6e;color:#fff;font:bold 15px "Trebuchet MS",sans-serif;cursor:pointer;padding:4px;display:flex;flex-direction:column;align-items:center;gap:4px}' +
    '#msPick img{width:128px;height:72px;border-radius:8px;object-fit:cover;background:#000}' +
    // the step bar, the bottom row (Back, a tip, Next) and the clip tiles
    '#msSteps{flex:1;min-width:0;display:flex;gap:4px;align-items:stretch}' +
    '.msstep{flex:1 1 0;min-width:0;min-height:60px;border:3px solid transparent;border-radius:16px;background:#43355f;color:#cbbfe6;font:bold 13px/1.1 "Trebuchet MS",sans-serif;padding:3px 2px;cursor:pointer;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px}' +
    '.msstep i{font-style:normal;width:26px;height:26px;border-radius:50%;background:#6a5a8c;color:#fff;display:flex;align-items:center;justify-content:center;font-size:16px;flex:none}' +
    '.msstep.now{background:#f7a928;color:#3d2a00;border-color:#fff}.msstep.now i{background:#fff;color:#3d2a00}.msstep.done{background:#2f5d3f;color:#fff}.msstep.done i{background:#5cb85c}.msstep.open{color:#fff;border-color:#8b7bb0}' +
    '.msfoot{flex:none;display:flex;gap:10px;align-items:center;margin-top:8px}.msfoot .msnext{font-size:21px;min-height:64px;padding:4px 22px;flex:none}.msfoot .msnext.ready{animation:msready 1.6s infinite}@keyframes msready{50%{box-shadow:0 0 0 7px rgba(92,184,92,.45)}}' +
    '.mstipb{flex:1;min-width:0;border:0;background:rgba(255,255,255,.08);border-radius:16px;color:#e6dcff;font:15px/1.25 "Trebuchet MS",sans-serif;text-align:left;padding:8px 12px;min-height:52px;cursor:pointer}.mstipb b{color:#ffe28a}' +
    '.msmsg.mid{bottom:calc(88px + var(--sb,0px))}.mshome .mstile{min-height:min(240px,34vh)}' +
    '.msh{font-size:21px;font-weight:bold;color:#ffe28a;margin:2px 4px 8px}' +
    '.msgrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:12px;padding:4px}' +
    '.msclip{position:relative;aspect-ratio:16/10;border-radius:18px;border:4px solid #fff;background:#4a3a6e center/cover;cursor:grab;touch-action:pan-y;overflow:hidden}.msclip.on{border-color:#f7a928}.msclip.drag{z-index:3;opacity:.85;border-color:#ffe28a;box-shadow:0 10px 24px rgba(0,0,0,.6);cursor:grabbing}.msclip.drop{outline:5px dashed #ffe28a}' +
    '.msclip b{position:absolute;left:6px;top:6px;background:#2a2140;border-radius:50%;width:34px;height:34px;display:flex;align-items:center;justify-content:center;font-size:18px}.msclip span{position:absolute;left:6px;bottom:6px;background:rgba(0,0,0,.65);border-radius:10px;padding:2px 8px;font-weight:bold;font-size:15px}' +
    '.msclip button{position:absolute;right:4px;top:4px;width:48px;height:48px;border-radius:50%;border:3px solid #fff;background:#e2453c;color:#fff;font:bold 20px "Trebuchet MS",sans-serif;cursor:pointer;padding:0}' +
    '#msMore{aspect-ratio:16/10;border-radius:18px;border:4px dashed #cbbfe6;background:transparent;color:#fff;font:bold 18px "Trebuchet MS",sans-serif;cursor:pointer}' +
    '#msMakeGo{font-size:26px;min-height:76px}' +
    '@media (max-height:500px){.msmsg.mid{bottom:calc(66px + var(--sb,0px));font-size:15px;padding:6px 12px}.msstep{min-height:48px;font-size:10.5px;padding:1px;gap:1px;border-radius:12px}.msstep i{width:20px;height:20px;font-size:13px}.msfoot{margin-top:5px}.msfoot .msnext{font-size:16px;min-height:50px;padding:2px 14px}.mstipb{font-size:12.5px;padding:4px 10px;min-height:44px}.msh{font-size:16px;margin:0 4px 4px}' +
    '.msgrid{grid-template-columns:repeat(auto-fill,minmax(140px,1fr));gap:8px}.msclip b{width:28px;height:28px;font-size:15px}.msclip button{width:44px;height:44px}#msMore{font-size:15px}#msMakeGo{font-size:19px;min-height:52px}.msbody{margin-top:5px}}' +
    '@media (max-height:500px){.mstile{min-height:96px;font-size:17px}.mstile i{font-size:32px}.mshome{gap:8px}.msb{min-height:48px;min-width:48px;font-size:16px;padding:2px 10px}' +
    '.mstop h2{font-size:19px}.mstile2{width:100px;height:64px}.mschip{min-height:42px;font-size:14px;padding:2px 8px}.msbig{min-height:76px;font-size:30px}.mstip{font-size:14px;margin:2px 0}' +
    '.mstrim{height:44px}.mstrim .h{height:56px;width:44px;margin-left:-22px}.msstage{grid-template-columns:minmax(0,1fr) minmax(0,1.1fr)}#msPick button{min-height:84px;width:120px}#msPick img{width:100px;height:56px}}';

  // ---- drawing the stickers, the bubbles and the cards (our own simple shapes) ----
  function drawSticker(g, id, x, y, s) {
    g.save(); g.translate(x, y); g.lineWidth = s * 0.06; g.strokeStyle = '#fff';
    var i, a;
    if (id === 'star') { g.fillStyle = '#ffd23f'; g.beginPath(); for (i = 0; i < 10; i++) { a = -Math.PI / 2 + i * Math.PI / 5; var r = i % 2 ? s * 0.22 : s * 0.5; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.closePath(); g.fill(); g.stroke(); }
    else if (id === 'heart') { g.fillStyle = '#ff5c8a'; g.beginPath(); g.moveTo(0, s * 0.42); g.bezierCurveTo(-s * 0.7, -s * 0.05, -s * 0.3, -s * 0.55, 0, -s * 0.2); g.bezierCurveTo(s * 0.3, -s * 0.55, s * 0.7, -s * 0.05, 0, s * 0.42); g.fill(); g.stroke(); }
    else if (id === 'sun') { g.fillStyle = '#ffb627'; for (i = 0; i < 8; i++) { g.save(); g.rotate(i * Math.PI / 4); g.fillRect(-s * 0.05, -s * 0.5, s * 0.1, s * 0.2); g.restore(); } g.beginPath(); g.arc(0, 0, s * 0.28, 0, 6.283); g.fill(); g.fillStyle = '#7a4a00'; g.beginPath(); g.arc(-s * 0.1, -s * 0.05, s * 0.035, 0, 6.283); g.arc(s * 0.1, -s * 0.05, s * 0.035, 0, 6.283); g.fill(); g.beginPath(); g.lineWidth = s * 0.03; g.strokeStyle = '#7a4a00'; g.arc(0, 0.04 * s, s * 0.12, 0.3, 2.84); g.stroke(); }
    else if (id === 'rainbow') { ['#ff5c5c', '#ffb627', '#ffe14d', '#5cd65c', '#4da6ff', '#9b6fd0'].forEach(function (c, k) { g.beginPath(); g.strokeStyle = c; g.lineWidth = s * 0.07; g.arc(0, s * 0.2, s * (0.5 - k * 0.07), Math.PI, 0); g.stroke(); }); }
    else if (id === 'flower') { g.fillStyle = '#f59ac6'; for (i = 0; i < 6; i++) { a = i * Math.PI / 3; g.beginPath(); g.arc(Math.cos(a) * s * 0.24, Math.sin(a) * s * 0.24, s * 0.17, 0, 6.283); g.fill(); } g.fillStyle = '#ffd23f'; g.beginPath(); g.arc(0, 0, s * 0.15, 0, 6.283); g.fill(); }
    else { g.fillStyle = '#ffffff'; [[0, 0, 0.32], [-0.3, -0.28, 0.16], [0.3, 0.26, 0.14]].forEach(function (q) { var r2_ = q[2] * s; g.beginPath(); g.moveTo(q[0] * s, q[1] * s - r2_); g.quadraticCurveTo(q[0] * s, q[1] * s, q[0] * s + r2_, q[1] * s); g.quadraticCurveTo(q[0] * s, q[1] * s, q[0] * s, q[1] * s + r2_); g.quadraticCurveTo(q[0] * s, q[1] * s, q[0] * s - r2_, q[1] * s); g.quadraticCurveTo(q[0] * s, q[1] * s, q[0] * s, q[1] * s - r2_); g.fill(); }); }
    g.restore();
  }
  function drawBubble(g, text, x, y, s, left) {
    g.save(); g.font = 'bold ' + Math.round(s * 0.3) + 'px "Trebuchet MS", sans-serif';
    var w = g.measureText(text).width + s * 0.4, h = s * 0.55, x0 = x - w / 2, y0 = y - h / 2, r = h / 2;
    g.fillStyle = '#ffffff'; g.strokeStyle = '#3d3f47'; g.lineWidth = s * 0.04;
    g.beginPath(); g.moveTo(x0 + r, y0); g.lineTo(x0 + w - r, y0); g.arc(x0 + w - r, y0 + r, r, -Math.PI / 2, Math.PI / 2); g.lineTo(x + (left ? -1 : 1) * w * 0.15 + s * 0.1, y0 + h);
    g.lineTo(x + (left ? -1 : 1) * w * 0.3, y0 + h + s * 0.25); g.lineTo(x + (left ? -1 : 1) * w * 0.15 - s * 0.1, y0 + h); g.lineTo(x0 + r, y0 + h); g.arc(x0 + r, y0 + r, r, Math.PI / 2, Math.PI * 1.5); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = '#3d3f47'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, x, y + s * 0.02);
    g.restore();
  }
  CT.msDrawStickers = function (g, W, H, stk, t) {
    (stk || []).forEach(function (s, k) {
      var x = s.p % 2 ? W * 0.84 : W * 0.16, y = s.p < 2 ? H * 0.2 : H * 0.78, sz = H * 0.22, bob = Math.sin((t || 0) * 3 + k) * H * 0.01;
      if (s.s.indexOf('b:') === 0) drawBubble(g, s.s.slice(2), x, y + bob, sz, s.p % 2 === 0); else drawSticker(g, s.s, x, y + bob, sz);
    });
  };
  CT.msDrawCard = function (g, W, H, c, t) {
    var font = (FONTS.filter(function (f) { return f.id === c.font; })[0] || FONTS[0]).css;
    var grd = g.createLinearGradient(0, 0, W, H); grd.addColorStop(0, c.color || COLORS[0]); grd.addColorStop(1, '#2a2140');
    g.fillStyle = grd; g.fillRect(0, 0, W, H);
    for (var i = 0; i < 14; i++) { g.fillStyle = 'rgba(255,255,255,' + (0.15 + 0.15 * Math.sin((t || 0) * 2 + i)) + ')'; g.beginPath(); g.arc((i * 137) % W, (i * 89 + 40) % H, H * 0.012 + (i % 3) * 2, 0, 6.283); g.fill(); }
    var k = Math.min(1, (t || 0) / 0.6), sz = H * 0.16 * (0.6 + 0.4 * k);
    g.save(); g.globalAlpha = k; g.font = 'bold ' + Math.round(sz) + 'px ' + font; g.textAlign = 'center'; g.textBaseline = 'middle';
    while (g.measureText(c.text).width > W * 0.9 && sz > 12) { sz *= 0.9; g.font = 'bold ' + Math.round(sz) + 'px ' + font; }
    g.lineWidth = sz * 0.12; g.strokeStyle = 'rgba(0,0,0,.35)'; g.strokeText(c.text, W / 2, H / 2); g.fillStyle = '#ffffff'; g.fillText(c.text, W / 2, H / 2);
    g.restore();
  };
  // the tune, played on WebAudio into `out` from ac time t0 for len seconds; returns stop()
  CT.msPlayTune = function (ac, out, id, t0, len, vol) {
    var T = TUNES.filter(function (x) { return x.id === id; })[0]; if (!T || !T.notes || !ac) return function () {};
    var gain = ac.createGain(); gain.gain.value = (vol == null ? 0.5 : vol) * 0.25; gain.connect(out);
    var oscs = [];
    CT.msTuneNotes(id, len).forEach(function (n) {
      var o = ac.createOscillator(), e = ac.createGain(), at = t0 + n.t, d = Math.min(n.d, len - n.t);
      if (d <= 0.02) return;
      o.type = n.bass ? 'sine' : T.wave; o.frequency.value = n.f;
      e.gain.setValueAtTime(0.0001, at); e.gain.linearRampToValueAtTime(n.bass ? 0.7 : (T.wave === 'square' || T.wave === 'sawtooth' ? 0.35 : 0.8), at + 0.02); e.gain.exponentialRampToValueAtTime(0.001, at + d);
      o.connect(e); e.connect(gain); o.start(at); o.stop(at + d + 0.05); oscs.push(o);
    });
    return function () { try { gain.disconnect(); } catch (e) { /* done */ } oscs.forEach(function (o) { try { o.stop(); } catch (e) { /* done */ } }); };
  };

  CT.kitOn && CT.kitOn('attach', function (opts) {
    var B = G.BABYLON; if (!B || !opts.R || !doc) return;
    var R = opts.R, engine = R.engine, store = opts.store || G.localStorage, townCanvas = doc.getElementById('game');
    var files = CT.msFiles = makeFiles();
    var proj = CT.msLoadText(store && store.getItem(PKEY));
    var S = CT.msSession = { open: false, view: 'film', sel: null, held: false, rec: null, theater: false, busy: false, last: null, movies: [], err: null };
    var st = doc.createElement('style'); st.textContent = CSS; doc.head.appendChild(st);
    function $(id) { return doc.getElementById(id); }
    // Pop, who shows her how: at her step, while she films the town, and on the My Play Video screen
    var GD = CT.msGuide = CT.msMakeGuide({ store: store,
      where: function () { return CT.pvSession && CT.pvSession.open ? 'play' : S.rec ? 'rec' : S.open && CT.msStepNum(S.view) >= 0 ? S.view : null; },
      blocked: function () { return !!(doc.querySelector('.msdlg,.mscount') || S.making || S.busy || (VR && VR.rec && VR.rec.state === 'recording')); },
      onDone: function () { msg('You know how to make movies now! Tap ? to see me again.', true); } });
    CT.msSpeak = function (t) { return GD.speak(t); };
    function el(tag, cls, html) { var e = doc.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
    function btn(cls, html, fn) { var b = el('button', cls, html); b.type = 'button'; b.addEventListener('click', function (ev) { ev.preventDefault(); ev.stopPropagation(); fn(ev); }); return b; }
    function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
    function save() { try { store.setItem(PKEY, CT.msSaveText(proj)); } catch (e) { msg('Your device is full. Delete an old movie to make room.'); } }
    var msgT = 0, msgAt = 0;
    function msg(t, speak) { var m = $('msMsg'); if (!m) { m = el('div', 'msmsg'); m.id = 'msMsg'; doc.body.appendChild(m); } CT.setMsg(m, t, function () { clearTimeout(msgT); m.classList.add('hidden'); }); m.classList.remove('hidden'); m.classList.toggle('mid', S.open); msgAt = Date.now(); clearTimeout(msgT); msgT = setTimeout(function () { m.classList.add('hidden'); }, 3500); if (speak && !GD.busy()) GD.speak(t); S.last = t; }
    var URLS = {};
    function urlOf(id) { if (URLS[id]) return Promise.resolve(URLS[id]); return files.get(id).then(function (it) { if (!it || !it.blob) throw new Error('missing'); URLS[id] = URL.createObjectURL(it.blob); return URLS[id]; }); }
    var AC = null;
    function ac() { if (!AC) { var A = G.AudioContext || G.webkitAudioContext; if (A) AC = new A(); } if (AC && AC.state === 'suspended') AC.resume().catch(function () {}); return AC; }
    var mime = G.MediaRecorder && G.MediaRecorder.isTypeSupported ? CT.msPickMime(function (t) { return G.MediaRecorder.isTypeSupported(t); }) : '';
    var amime = G.MediaRecorder && G.MediaRecorder.isTypeSupported ? CT.msPickMime(function (t) { return G.MediaRecorder.isTypeSupported(t); }, true) : '';
    S.mime = mime; S.amime = amime;
    function canRecord() { return !!(G.MediaRecorder && townCanvas && townCanvas.captureStream); }
    function fmt(t) { t = Math.max(0, t || 0); return Math.floor(t / 60) + ':' + ('0' + Math.floor(t % 60)).slice(-2); }
    function persist() { try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(function () {}); } catch (e) { /* fine */ } }

    // a video element for a file, ready to seek; the length even when the file does not say it (Chrome's own recordings)
    function loadVideo(v, url) {
      return new Promise(function (ok, no) {
        var done = false, t = setTimeout(function () { if (!done) { done = true; no(new Error('slow')); } }, 15000);
        v.onloadedmetadata = function () { if (done) return; done = true; clearTimeout(t); ok(v); };
        v.onerror = function () { if (done) return; done = true; clearTimeout(t); no(new Error('cannot play')); };
        v.src = url; Mload(v);
      });
    }
    function seek(v, t) { return new Promise(function (ok) { var d = false; function f() { if (d) return; d = true; v.removeEventListener('seeked', f); ok(v); } v.addEventListener('seeked', f); setTimeout(f, 3000); try { v.currentTime = t; } catch (e) { f(); } }); }
    function lengthOf(v) {
      if (isFinite(v.duration) && v.duration > 0) return Promise.resolve(v.duration);
      return seek(v, 1e7).then(function () { var d = isFinite(v.duration) && v.duration > 0 ? v.duration : v.currentTime; return seek(v, 0).then(function () { return d; }); });
    }
    function thumbOf(v, t) {
      return seek(v, t).then(function () {
        try { var c = el('canvas'); c.width = 128; c.height = 72; var g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, 128, 72); fit(g, v, 128, 72); return c.toDataURL('image/jpeg', 0.6); } catch (e) { return null; }
      });
    }
    function fit(g, v, W, H) { var vw = v.videoWidth || 16, vh = v.videoHeight || 9, k = Math.min(W / vw, H / vh); try { g.drawImage(v, (W - vw * k) / 2, (H - vh * k) / 2, vw * k, vh * k); } catch (e) { /* not ready */ } }
    // a new video file -> stored, measured, a picture taken, and added as a clip
    function addFile(blob, how, knownLen, rec) {
      var id = CT.msId(rec ? 'm' : 'f'), item = { id: id, type: 'clip', blob: blob, mime: blob.type };
      if (rec) for (var k in rec) item[k] = rec[k];
      S.busy = true;
      return files.put(item).then(function () {
        persist();
        var v = el('video'); v.muted = true; v.playsInline = true; v.setAttribute('playsinline', ''); v.preload = 'auto';
        return urlOf(id).then(function (u) { return loadVideo(v, u); }).then(lengthOf).then(function (d) {
          if (knownLen && (!d || Math.abs(d - knownLen) > 2)) d = knownLen;
          return thumbOf(v, Math.min(0.5, d / 2)).then(function (th) { return [d, th]; });
        }).catch(function () { return [knownLen || 0, null]; });
      }).then(function (r) {
        S.busy = false;
        if (!(r[0] > 0.3)) { files.del(id); msg('That video would not open here. Try a different one.', true); return null; }
        if (rec) { item.dur = r[0]; item.thumb = r[1]; files.put(item); }
        var c = CT.msAddClip(proj, id, r[0], how, r[1]);
        if (!c) { if (rec) return item; files.del(id); msg('You have ' + MAX_CLIPS + ' clips already. Delete one first.', true); return null; }
        save(); S.sel = c.id; return rec ? item : c;
      }).catch(function (e) { S.busy = false; msg('Could not save that video on this device.', true); S.err = String(e); return null; });
    }

    // a play video (playvideo.js): kept once, as a movie; the project gets a clip that uses the same file
    CT.msAddPlayVideo = function (blob, len) {
      return listMovies().then(function (ms) {
        var plays = ms.filter(function (m) { return m.play; }), used = CT.msUsedFiles(proj);
        plays.slice(MAX_MOVIES - 1).forEach(function (m) { if (!used[m.id]) files.del(m.id); });
        return addFile(blob, 'play', len, { type: 'movie', play: true, name: 'My Play Video ' + (plays.length + 1), made: Date.now(), dur: len, thumb: null });
      });
    };

    // ---- the panel ----
    var P = el('div'); P.id = 'msPanel'; P.className = 'hidden'; doc.body.appendChild(P);
    var fileIn = el('input'); fileIn.type = 'file'; fileIn.accept = 'video/*'; fileIn.className = 'hidden'; fileIn.id = 'msFile'; doc.body.appendChild(fileIn);
    fileIn.addEventListener('change', function () {
      var f = fileIn.files && fileIn.files[0]; fileIn.value = '';
      if (!f) return;
      if (f.size > 400 * 1024 * 1024) { msg('That video is too big. Pick a shorter one.', true); return; }
      msg('Bringing your video in...');
      addFile(f, 'phone').then(function (c) { if (c) { msg('Your video is in!', true); show('clips'); } });
    });
    // the top row: Leave, the 7 steps, "show me how" and the talking on or off
    function top(view) {
      var t = el('div', 'mstop'), lv = btn('msb ghost', (G.innerWidth || 1000) < 1000 ? '&#10005;' : '&#10005; Leave', closeStudio); lv.id = 'msLeave'; lv.setAttribute('aria-label', 'Leave');
      t.appendChild(lv);
      if (view === 'lib') t.appendChild(el('h2', null, 'My movies'));
      else {
        var bar = el('div'); bar.id = 'msSteps';
        CT.MS_STEPS.forEach(function (q, i) {
          var how = CT.msStepState(proj, q.id);
          var b = btn('msstep ' + how, '<i>' + (how === 'done' ? '&#10003;' : i + 1) + '</i>' + esc(q.name), function () {
            if (how === 'now') return;
            if (how === 'later') { msg('That step comes later. Tap the green Next button!', true); return; }
            show(q.id);
          });
          b.dataset.step = q.id; if (how === 'now') b.setAttribute('aria-current', 'step'); bar.appendChild(b);
        });
        t.appendChild(bar);
        var hb = btn('msb on', (G.innerWidth || 1000) < 1000 ? '?' : '? Show me how', function () { GD.again(); }); hb.id = 'msHow'; hb.setAttribute('aria-label', 'Show me how'); t.appendChild(hb);
      }
      var mb = btn('msb purple', '', function () { GD.mute(!GD.mute()); paintMute(); }); mb.id = 'msMute'; t.appendChild(mb);
      function paintMute() { mb.innerHTML = GD.mute() ? '&#128263;' : '&#128266;'; mb.setAttribute('aria-label', GD.mute() ? 'Talking is off' : 'Talking is on'); }
      paintMute();
      return t;
    }
    // the bottom row: a small Back, one "Did you know?" and the one big Next button that says what comes next
    var tipAt = {}, tipRead = {};
    function foot(view) {
      var f = el('div', 'msfoot'), n = CT.msStepNum(view), list = CT.MS_TIPS[view];
      if (n > 0) { var bk = btn('msb ghost', '&#8592; Back', function () { CT.msBackStep(proj); show(CT.msFlow(proj).step); }); bk.id = 'msBack'; f.appendChild(bk); }
      if (tipAt[view] === undefined) tipAt[view] = 0;
      var tb = btn('mstipb', '', function () { tipAt[view] = (tipAt[view] + 1) % list.length; paintTip(); GD.speak('Did you know? ' + list[tipAt[view]]); }); tb.id = 'msTip';
      function paintTip() { tb.innerHTML = '<b>Did you know?</b> ' + esc(list[tipAt[view]]); }
      paintTip(); f.appendChild(tb);
      var nx = btn('msb go msnext', esc(CT.MS_STEPS[n].next) + ' &#8594;', goNext); nx.id = 'msNext'; f.appendChild(nx);
      return f;
    }
    function paintNext() { var b = $('msNext'); if (!b) return; var r = CT.msStepReady(proj, S.view); b.classList.toggle('ready', r); b.classList.toggle('dim', !r); }
    function goNext() {
      if (S.view === 'watch') { startNew(); return; }
      if (S.busy) { msg('One moment, saving your clip...', true); return; }
      if (!CT.msStepReady(proj, S.view)) { msg(S.view === 'make' ? (S.job ? 'Your movie is still being made. You can keep playing! It shows up in My movies.' : 'Tap Make my movie first!') : 'Get a clip first! Tap the big red button to film.', true); return; }
      CT.msNextStep(proj); show(CT.msFlow(proj).step);
    }
    function show(view) {
      stopPreview(); stopVoiceRoom(); if (S.making) S.making.stop(); if (S.sample) { S.sample(); S.sample = null; }
      if (view === 'home') view = 'film';
      if (Date.now() - msgAt > 700 && $('msMsg')) $('msMsg').classList.add('hidden');     // an old message does not follow her to the next step
      var old = P.querySelector('.mstools'), keepY = old && S.view === view ? old.scrollTop : 0, fresh = S.view !== view;
      if (view !== 'lib') { var got = CT.msGoStep(proj, view); if (got !== view) msg('Get a clip first!', true); view = got; }
      S.view = view;
      var body = el('div', 'msbody');
      P.innerHTML = ''; P.appendChild(top(view)); P.appendChild(body);
      if (view === 'lib') { var f = el('div', 'msfoot'), bk = btn('msb ghost', '&#8592; Back to my movie', function () { show(CT.msFlow(proj).step); }); bk.id = 'msBack'; f.appendChild(bk); P.appendChild(f); }
      else P.appendChild(foot(view));
      ({ film: viewFilm, clips: viewClips, edit: function (b) { viewEdit(b, 'edit'); }, voice: viewVoice, music: function (b) { viewEdit(b, 'music'); }, make: viewMake, watch: viewWatch, lib: viewLib })[view](body);
      if (view !== 'lib') { CT.msFlow(proj).sel = S.sel; paintNext(); save(); }
      var now = P.querySelector('.mstools'); if (now && keepY) now.scrollTop = keepY;
      GD.start();
      if (fresh && view !== 'lib' && !tipRead[view] && !GD.busy() && GD.stats().done) { tipRead[view] = 1; GD.speak('Did you know? ' + CT.MS_TIPS[view][tipAt[view]]); }
    }
    function tile(icon, name, sub, color, fn, id) { var b = btn('mstile', '<i>' + icon + '</i>' + esc(name) + (sub ? '<small>' + esc(sub) + '</small>' : ''), fn); b.style.background = color; if (id) b.id = id; return b; }
    // step 1: three ways to get a clip, on one screen
    function viewFilm(body) {
      var g = el('div', 'mshome'), n = CT.msVideoCount(proj);
      body.appendChild(el('div', 'msh', n ? 'You have ' + n + ' clip' + (n === 1 ? '' : 's') + '. Get another one, or tap Next!' : 'How do you want to get your first clip?'));
      g.appendChild(tile('&#9210;&#65039;', 'Film the town', canRecord() ? 'up to ' + MAX_REC + ' seconds' : 'not on this device', '#e2453c', startTownRec, 'msGoFilm'));
      if (CT.pvOpen) g.appendChild(tile(CT.pvIcon || '&#129331;', 'My Play Video', 'play and talk, with my camera', '#c76a00', function () { CT.pvOpen(); }, 'msGoPlay'));
      g.appendChild(tile('&#128241;', 'Bring a video', 'from this device', '#3b82f6', function () { fileIn.click(); }, 'msGoImport'));
      body.appendChild(g);
      var r = el('div', 'msrow'); r.style.marginTop = '14px';
      var lb = btn('msb purple', '&#127871; Movies I made', function () { show('lib'); }); lb.id = 'msGoLib'; r.appendChild(lb);
      if (!n && proj.undo.length) { var ub = btn('msb', '&#8630; Undo', function () { if (CT.msUndo(proj)) { save(); show(videoClips().length ? 'clips' : 'film'); } }); ub.id = 'msUndo'; r.appendChild(ub); }
      if (proj.clips.length) { var nb = btn('msb ghost', 'Start a new movie', startNew); nb.id = 'msStartNew'; r.appendChild(nb); }
      body.appendChild(r);
    }
    function startNew() {
      ask('Start a new movie? Your clips and voice takes go away. Movies you made stay (and you can still change them).', 'Yes, start new', function () {
        proj = CT.msNew(); save(); S.sel = null;
        gc();             // files only this project used go away; a made movie keeps the ones it needs (to edit it later)
        show('film');
      });
    }
    // step 2: every clip on one screen, in order. Hold and drag to move one, X to take one out.
    function viewClips(body) {
      var vc = videoClips(), tl = CT.msTimeline(proj), g = el('div', 'msgrid'); g.id = 'msGrid';
      var hd = el('div', 'msrow'), h = el('div', 'msh', vc.length + ' clip' + (vc.length === 1 ? '' : 's') + ' \u00b7 ' + fmt(tl.total)); h.style.flex = '1'; hd.appendChild(h);
      var ub = btn('msb', '&#8630; Undo', function () { if (CT.msUndo(proj)) show('clips'); }); ub.id = 'msUndo'; ub.disabled = !proj.undo.length; ub.style.flex = 'none'; hd.appendChild(ub);
      body.appendChild(hd);
      vc.forEach(function (c, k) {
        var t = el('div', 'msclip' + (c.id === S.sel ? ' on' : ''), '<b>' + (k + 1) + '</b><span>' + (c.out - c.in).toFixed(1) + ' s' + (c.voice ? ' &#127908;' : '') + '</span>');
        t.dataset.id = c.id; if (c.thumb) t.style.backgroundImage = 'url(' + c.thumb + ')';
        var x = btn('', '&#10005;', function () { CT.msDelete(proj, c.id); if (S.sel === c.id) S.sel = null; msg('Clip ' + (k + 1) + ' is out. Tap Undo to bring it back.', true); if (videoClips().length) show('clips'); else { save(); show('film'); } });
        x.setAttribute('aria-label', 'Delete clip ' + (k + 1)); t.appendChild(x);
        t.addEventListener('click', function () { if (t._dragged) return; S.sel = c.id; CT.msFlow(proj).sel = c.id; save(); g.querySelectorAll('.msclip').forEach(function (o) { o.classList.toggle('on', o === t); }); });
        dragClip(t, c, g); g.appendChild(t);
      });
      var more = btn('', '&#10133; Get another clip', function () { show('film'); }); more.id = 'msMore'; g.appendChild(more);
      body.appendChild(g);
    }
    function dragClip(t, c, g) {
      var hold = 0, on = false, x0 = 0, y0 = 0, over = null;
      function end() { clearTimeout(hold); on = false; t.classList.remove('drag'); t.style.transform = ''; t.style.pointerEvents = ''; if (over) over.classList.remove('drop'); }
      t.addEventListener('pointerdown', function (e) {
        if (e.target.closest('button')) return;
        x0 = e.clientX; y0 = e.clientY; t._dragged = false; over = null; clearTimeout(hold);
        hold = setTimeout(function () { on = true; t.classList.add('drag'); try { t.setPointerCapture(e.pointerId); } catch (x) { /* ok */ } }, e.pointerType === 'mouse' ? 120 : 300);
      });
      t.addEventListener('pointermove', function (e) {
        var dx = e.clientX - x0, dy = e.clientY - y0;
        if (!on) { if (Math.abs(dx) + Math.abs(dy) > 14) clearTimeout(hold); return; }
        t.style.transform = 'translate(' + dx + 'px,' + dy + 'px)';
        var hit = null; g.querySelectorAll('.msclip').forEach(function (o) { if (o === t) return; var r = o.getBoundingClientRect(); if (e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom) hit = o; });
        if (over !== hit) { if (over) over.classList.remove('drop'); over = hit; if (hit) hit.classList.add('drop'); }
      });
      t.addEventListener('touchmove', function (e) { if (on && e.cancelable) e.preventDefault(); }, { passive: false });     // a held clip moves; the page does not scroll
      t.addEventListener('contextmenu', function (e) { e.preventDefault(); });
      t.addEventListener('pointerup', function () {
        var was = on, to = over; end(); if (!was) return;
        t._dragged = true; setTimeout(function () { t._dragged = false; }, 50);
        if (to && CT.msMove(proj, c.id, CT.msFind(proj, to.dataset.id))) { S.sel = c.id; show('clips'); }
      });
      t.addEventListener('pointercancel', end);
    }
    function ask(text, yes, fn) {
      var d = el('div', 'msdlg'), c = el('div', null, '<p>' + esc(text) + '</p>'), r = el('div', 'msrow');
      r.appendChild(btn('msb red', esc(yes), function () { d.remove(); fn(); })); r.appendChild(btn('msb', 'No', function () { d.remove(); }));
      c.appendChild(r); d.appendChild(c); doc.body.appendChild(d);
    }

    // ---- film the town: the town canvas to video, with Record / Pause / Stop on top of the town ----
    var RB = el('div'); RB.id = 'msRec'; RB.className = 'hidden'; doc.body.appendChild(RB);
    function startTownRec() {
      if (!canRecord()) { msg('This device cannot film the town. You can still bring a video in!', true); return; }
      if (CT.msVideoCount(proj) >= MAX_CLIPS) { msg('You have ' + MAX_CLIPS + ' clips already. Delete one first.', true); return; }
      var stream, rec;
      try { stream = townCanvas.captureStream(30); rec = new G.MediaRecorder(stream, mime ? { mimeType: mime, videoBitsPerSecond: 2500000 } : {}); }
      catch (e) { msg('Filming did not start on this device.', true); S.err = String(e); return; }
      var chunks = [], R0 = { rec: rec, t: 0, last: Date.now(), paused: false, timer: 0 };
      S.rec = R0;
      rec.ondataavailable = function (e) { if (e.data && e.data.size) chunks.push(e.data); };
      rec.onstop = function () {
        stream.getTracks().forEach(function (t) { t.stop(); });
        clearInterval(R0.timer); RB.classList.add('hidden'); S.rec = null;
        var blob = new Blob(chunks, { type: rec.mimeType || mime || 'video/webm' });
        openStudio(true);
        if (!blob.size || R0.t < 0.4) { msg('That clip was too short. Try again!', true); show('film'); return; }
        msg('Saving your clip...');
        addFile(blob, 'town', R0.t).then(function (c) { if (c) msg('Clip saved!', true); show(c ? 'clips' : 'film'); });
      };
      P.classList.add('hidden'); S.open = false; if (opts.cover) opts.cover(false);
      RB.innerHTML = ''; RB.classList.remove('hidden', 'paused');
      var lab = el('span', null, '<span class="dot">&#9679;</span> REC <b id="msRecT">0:00</b> / ' + fmt(MAX_REC));
      var pb = btn('msb on', 'Pause', function () {
        if (R0.paused) { rec.resume(); R0.paused = false; R0.last = Date.now(); pb.textContent = 'Pause'; RB.classList.remove('paused'); }
        else { rec.pause(); tickRec(); R0.paused = true; pb.textContent = 'Go on'; RB.classList.add('paused'); }
      });
      pb.id = 'msRecPause';
      var sb = btn('msb red', '&#9632; Stop', function () { stopTownRec(); }); sb.id = 'msRecStop';
      RB.appendChild(lab); RB.appendChild(pb); RB.appendChild(sb);
      function tickRec() { if (!R0.paused) { var n = Date.now(); R0.t += (n - R0.last) / 1000; R0.last = n; } var e = $('msRecT'); if (e) e.textContent = fmt(R0.t); if (R0.t >= MAX_REC) stopTownRec(); }
      R0.timer = setInterval(tickRec, 250);
      rec.start(1000);
      msg('Filming! Walk, wave and play. Tap Stop when you are done.', true); GD.start();
    }
    function stopTownRec() { var r = S.rec; if (!r || r.rec.state === 'inactive') return; if (!r.paused) { var n = Date.now(); r.t += (n - r.last) / 1000; r.last = n; } clearInterval(r.timer); try { r.rec.stop(); } catch (e) { /* done */ } }
    CT.msStopTownRec = stopTownRec;

    // ---- the voice room (like the voice-over booth: the clip plays muted, 3-2-1, several takes, pick the best) ----
    var VR = null;
    // sounds ready to play: voice takes (decoded once) and the sound effects (made once per sound card speed)
    var TAKEBUF = {}, FXBUF = {};
    function bufOf(A, id) {
      if (TAKEBUF[id]) return Promise.resolve(TAKEBUF[id]);
      return files.get(id).then(function (it) { return it && it.blob ? it.blob.arrayBuffer() : null; }).then(function (ab) {
        if (!ab || !A) return null;
        return new Promise(function (ok) { try { var r = A.decodeAudioData(ab, function (b) { TAKEBUF[id] = b; ok(b); }, function () { ok(null); }); if (r && r.catch) r.catch(function () { ok(null); }); } catch (e) { ok(null); } });
      }).catch(function () { return null; });
    }
    function fxBuf(A, id) {
      if (!A) return null;
      var k = id + '@' + A.sampleRate; if (FXBUF[k]) return FXBUF[k];
      var d = CT.msFxSamples(id, A.sampleRate); if (!d) return null;
      var b = A.createBuffer(1, d.length, A.sampleRate); b.getChannelData(0).set(d); FXBUF[k] = b; return b;
    }
    // play the effects of clip c that fall inside it, from ac time t0, into `out`; returns the sources (to stop them)
    function playFx(A, out, c, t0, from) {
      var list = [];
      CT.msFxIn(c).forEach(function (f) {
        var d = f.at - (from == null ? c.in : from); if (d < -0.02) return;
        var b = fxBuf(A, f.s); if (!b) return;
        var s = A.createBufferSource(), g = A.createGain(); s.buffer = b; g.gain.value = 0.9; s.connect(g); g.connect(out);
        try { s.start(t0 + Math.max(0, d)); list.push(s); } catch (e) { /* done */ }
      });
      return list;
    }
    function stopAll(list) { (list || []).forEach(function (s) { try { s.stop(); } catch (e) { /* done */ } }); }
    function stopVoiceRoom() { if (!VR) return; if (VR.rec && VR.rec.state !== 'inactive') { VR.cancel = true; try { VR.rec.stop(); } catch (e) { /* done */ } } if (VR.v) Mpause(VR.v); clearInterval(VR.tick); stopHear(); dropMic(); VR = null; }
    function stopHear() { if (!VR) return; if (VR.audio) { try { VR.audio.stop(); } catch (e) { /* done */ } VR.audio = null; } }
    function dropMic() { if (!VR) return; if (VR.msrc) { try { VR.msrc.disconnect(); } catch (e) { /* done */ } VR.msrc = null; } VR.an = null; if (VR.stream) { try { VR.stream.getTracks().forEach(function (t) { t.stop(); }); } catch (e) { /* done */ } VR.stream = null; } }
    function videoClips() { return proj.clips.filter(function (c) { return c.kind === 'video'; }); }
    function stripOf(list, onPick, opt) {
      var s = el('div', 'msstrip'); s.id = (opt && opt.id) || 'msStrip';
      list.forEach(function (c, k) {
        var t = el('div', 'mstile2' + (c.id === S.sel ? ' on' : ''));
        t.dataset.id = c.id;
        if (c.kind === 'video') { if (c.thumb) t.style.backgroundImage = 'url(' + c.thumb + ')'; t.innerHTML = '<b>' + (k + 1) + '</b><span>' + (c.out - c.in).toFixed(1) + ' s' + (c.voice ? ' &#127908;' : '') + (CT.msFxIn(c).length ? ' &#127925;' : '') + '</span>'; }
        else { t.style.background = c.color; t.innerHTML = '<em style="font-family:' + esc((FONTS.filter(function (f) { return f.id === c.font; })[0] || FONTS[0]).css) + '">' + esc(c.text) + '</em>'; }
        t.addEventListener('click', function () { if (t._dragged) return; onPick(c); });
        if (opt && opt.drag) dragTile(t, c, s);
        s.appendChild(t);
      });
      return s;
    }
    function viewVoice(body) {
      var vc = videoClips();
      if (!vc.length) { body.appendChild(el('p', 'mstip', 'Get a clip first: film the town or bring a video.')); return; }
      var c = vc.filter(function (x) { return x.id === S.sel; })[0] || vc[0]; S.sel = c.id;
      var stage = el('div', 'msstage'), left = el('div'), right = el('div', 'mstools');
      var scr = el('div', 'msscreen'), v = el('video'); v.muted = true; v.playsInline = true; v.setAttribute('playsinline', ''); v.preload = 'auto'; scr.appendChild(v); left.appendChild(scr);
      var meter = el('div', 'msmeter', '<i></i>'); meter.style.marginTop = '8px'; left.appendChild(meter);
      var big = btn('msbig', '&#9679; RECORD', function () { if (VR && VR.rec && VR.rec.state === 'recording') stopTake(); else startTake(); }); big.id = 'msVoRec';
      right.appendChild(big);
      var info = el('div', 'mstip', 'Clip ' + (proj.clips.indexOf(c) + 1) + ' \u00b7 ' + (c.out - c.in).toFixed(1) + ' seconds'); info.id = 'msVoInfo'; right.appendChild(info);
      var list = el('div', 'msvlist'); list.id = 'msTakes'; right.appendChild(list);
      var fxBox = el('div', 'msvlist'); fxBox.id = 'msFxBox'; right.appendChild(fxBox);
      stage.appendChild(left); stage.appendChild(right); body.appendChild(stage);
      body.appendChild(stripOf(vc, function (x) { S.sel = x.id; show('voice'); }));
      body.classList.add('ed'); left.className = 'msleft'; fitScreen(left, scr);
      VR = { c: c, v: v, rec: null, stream: null, cancel: false };
      urlOf(c.src).then(function (u) { return loadVideo(v, u); }).then(function () { return seek(v, c.in); }).catch(function () { info.textContent = 'This clip would not open.'; });
      function takeNo(tk) { return (proj.takes[c.src] || []).indexOf(tk) + 1; }
      function paintTakes() {
        list.innerHTML = '';
        var takes = proj.takes[c.src] || [];
        if (!takes.length) list.appendChild(el('div', 'mstip', 'No takes yet.'));
        takes.forEach(function (tk, k) {
          var row = el('div', 'mstake' + (c.voice === tk.id ? ' pick' : '')); row.dataset.take = tk.id;
          row.appendChild(el('b', null, 'Take ' + (k + 1) + ' <small>' + tk.len.toFixed(1) + ' s</small>'));
          var lb = btn('mschip', '&#9654; Listen', function () { listen(tk); }); lb.dataset.act = 'listen'; row.appendChild(lb);
          var ub = btn('mschip' + (c.voice === tk.id ? ' on' : ''), '&#11088; Use this', function () {
            CT.msSet(proj, c.id, 'voice', tk.id); if (c.audio === 'clip') CT.msSet(proj, c.id, 'audio', c.how === 'town' ? 'voice' : 'both');
            proj.clips.forEach(function (o) { if (o.src === c.src && o.id !== c.id && !o.voice && CT.msTakeFits(o, tk)) { o.voice = tk.id; if (o.audio === 'clip') o.audio = o.how === 'town' ? 'voice' : 'both'; } });
            save(); paintTakes(); msg('Take ' + (k + 1) + ' is the one!', true);
          }); ub.dataset.act = 'use'; row.appendChild(ub);
          var db = btn('mschip', '&#128465;', function () {
            ask('Delete take ' + (k + 1) + '?', 'Yes, delete it', function () {
              stopHear(); CT.msDeleteTake(proj, c.src, tk.id); save(); gc(); paintTakes(); msg('Take ' + (k + 1) + ' is gone.', true);
            });
          }); db.dataset.act = 'del'; db.setAttribute('aria-label', 'Delete take ' + (k + 1)); row.appendChild(db);
          list.appendChild(row);
        });
        if (c.voice) {
          list.appendChild(el('div', 'mslbl', 'What do we hear in this clip?'));
          var rA = el('div', 'msrow');
          [['voice', '&#127908; My voice'], ['clip', '&#127916; Clip sound'], ['both', 'Both']].forEach(function (q) {
            var bb = btn('mschip' + (c.audio === q[0] ? ' on' : ''), q[1], function () { if (CT.msSet(proj, c.id, 'audio', q[0])) { save(); paintTakes(); } });
            bb.dataset.audio = q[0]; rA.appendChild(bb);
          });
          list.appendChild(rA);
        }
        paintFx();
      }
      // sound effects: move the slider to a spot in the clip, tap a sound to drop it there
      var fxAt = c.in;
      function paintFx() {
        fxBox.innerHTML = '';
        var mine = CT.msFxIn(c);
        fxBox.appendChild(el('div', 'mslbl', 'Sound effects (' + mine.length + ' of ' + MAX_FX + ')'));
        var rP = el('div', 'msrow'), sl = el('input'); sl.type = 'range'; sl.min = String(c.in); sl.max = String(Math.max(c.in, c.out - 0.1)); sl.step = '0.1'; sl.value = String(fxAt); sl.id = 'msFxAt'; sl.style.cssText = 'flex:1 1 140px;min-height:40px';
        var lab = el('span', null, ''); lab.id = 'msFxAtT';
        function paintAt() { lab.textContent = 'at ' + (fxAt - c.in).toFixed(1) + ' s'; }
        sl.addEventListener('input', function () { fxAt = +sl.value; paintAt(); Mpause(v); try { v.currentTime = fxAt; } catch (e) { /* not ready */ } });
        paintAt(); rP.appendChild(sl); rP.appendChild(lab);
        var hb = btn('mschip', '&#9654; Hear it all', hearAll); hb.id = 'msFxHear'; rP.appendChild(hb);
        fxBox.appendChild(rP);
        var rS = el('div', 'msrow'); rS.id = 'msFxList';
        FXS.forEach(function (f) {
          var bb = btn('mschip', f.icon + ' ' + esc(f.name), function () {
            var A = ac(); if (A) { stopHear(); var s = A.createBufferSource(); s.buffer = fxBuf(A, f.id); s.connect(A.destination); try { s.start(); } catch (e) { /* ok */ } VR.audio = { stop: function () { try { s.stop(); } catch (e) { /* done */ } } }; }
            if (CT.msAddFx(proj, c.id, f.id, fxAt)) { save(); paintFx(); refresh(); msg(f.name + '! It plays ' + (fxAt - c.in).toFixed(1) + ' seconds into the clip.', false); }
            else msg(MAX_FX + ' sounds is the most for one clip. Tap one below to take it off.', true);
          }); bb.dataset.fx = f.id; rS.appendChild(bb);
        });
        fxBox.appendChild(rS);
        if (mine.length) {
          var rX = el('div', 'msrow'); rX.id = 'msFxOn';
          mine.forEach(function (f) { var F = CT.msFxById(f.s) || { icon: '', name: f.s }; rX.appendChild(btn('mschip on', '&#10005; ' + F.icon + ' ' + esc(F.name) + ' ' + (f.at - c.in).toFixed(1) + ' s', function () { if (CT.msRemoveFx(proj, c.id, f)) { save(); paintFx(); refresh(); } })); });
          fxBox.appendChild(rX);
        }
      }
      function refresh() { var o = body.querySelector('.msstrip'); if (o) o.replaceWith(stripOf(vc, function (x) { S.sel = x.id; show('voice'); })); }
      // the clip from the slider spot with its voice and its sounds, the way the movie will sound
      function hearAll() {
        var A = ac(); stopHear(); if (!A) return;
        var from = fxAt, tk = null; (proj.takes[c.src] || []).forEach(function (t) { if (t.id === c.voice) tk = t; });
        var srcs = [], t0 = A.currentTime + 0.1, gone = false;
        VR.audio = { stop: function () { gone = true; stopAll(srcs); Mpause(v); } };
        try { v.currentTime = from; } catch (e) { /* ok */ } Mplay(v).catch(function () {});
        srcs = srcs.concat(playFx(A, A.destination, c, t0, from));
        if (tk && c.audio !== 'clip') bufOf(A, tk.id).then(function (b) {
          if (!b || gone) return; var tm = CT.msVoiceTiming(c, tk), skip = from - c.in, d = tm.delay - skip, off = tm.offset + Math.max(0, -d), len = tm.len - Math.max(0, -d);
          if (len > 0.05) { var s = A.createBufferSource(); s.buffer = b; s.connect(A.destination); s.start(A.currentTime + Math.max(0, d), Math.min(off, b.duration), len); srcs.push(s); }
        });
        var stopAt = setInterval(function () { if (gone || !VR || v.currentTime >= c.out - 0.05 || v.ended) { clearInterval(stopAt); Mpause(v); } }, 100);
      }
      VR.paint = paintTakes; paintTakes();
      function listen(tk) {
        stopHear();
        var A = ac(), gone = false, back = null;
        VR.audio = { stop: function () { gone = true; if (back) back(); Mpause(v); } };
        function vid() { try { v.currentTime = c.in + Math.max(0, Math.min(tk.at - c.in, c.out - c.in - 0.1)); } catch (e) { /* ok */ } Mplay(v).catch(function () {}); }
        // through the same sound player the movie uses, so what she hears here is what the movie gets
        bufOf(A, tk.id).then(function (b) {
          if (gone || !VR) return;
          if (b) { var s = A.createBufferSource(); s.buffer = b; s.connect(A.destination); s.onended = function () { if (!gone) Mpause(v); }; s.start(); back = function () { try { s.stop(); } catch (e) { /* done */ } }; vid(); S.heard = (S.heard || 0) + 1; return; }
          return urlOf(tk.id).then(function (u) {      // a sound this device could not open in the player: the plain audio player
            var a = new G.Audio(u); back = function () { Mpause(a); a.src = ''; }; a.onended = function () { Mpause(v); };
            Mplay(a).then(function () { S.heard = (S.heard || 0) + 1; }).catch(function () { msg('That take would not play. Try recording it again.', true); }); vid();
          });
        }).catch(function () { msg('That take is missing.'); });
      }
      function startTake() {
        if (!G.MediaRecorder || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { msg('This device cannot record a voice here.', true); return; }
        if ((proj.takes[c.src] || []).length >= MAX_TAKES && (proj.takes[c.src] || []).every(function (t) { return proj.clips.some(function (o) { return o.voice === t.id; }); })) { msg('That is a lot of takes! Pick one first.', true); return; }
        stopHear(); ac();
        try { Mplay(v).then(function () { Mpause(v); seek(v, c.in); }).catch(function () {}); } catch (e) { /* the tap unlocks the video on iPad */ }
        big.disabled = true; GD.hush();
        // a fresh microphone for every take (an old one can go quiet on some tablets), let go of after the take
        dropMic();
        navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }).then(function (stream) {
          if (!VR) { stream.getTracks().forEach(function (t) { t.stop(); }); return; }
          VR.stream = stream; GD.hush();
          var A = ac(); if (A) { try { VR.an = A.createAnalyser(); VR.an.fftSize = 512; VR.msrc = A.createMediaStreamSource(stream); VR.msrc.connect(VR.an); } catch (e) { VR.an = null; } }
          var cd = el('div', 'mscount'); doc.body.appendChild(cd); var n = 3;
          (function count() {
            if (!VR) { cd.remove(); return; }
            if (n > 0) { cd.textContent = n; n--; setTimeout(count, 800); return; }
            cd.remove(); go();
          })();
        }).catch(function () { big.disabled = false; msg('The microphone is off. Ask a grown-up to turn it on for this game, then tap the red button again.', true); });
        function go() {
          var chunks = [], rec, loud = 0;
          try { rec = new G.MediaRecorder(VR.stream, amime ? { mimeType: amime } : {}); } catch (e) { big.disabled = false; dropMic(); msg('This device cannot record a voice here.', true); return; }
          VR.rec = rec; VR.cancel = false;
          rec.ondataavailable = function (e) { if (e.data && e.data.size) chunks.push(e.data); };
          var t0 = Date.now();
          rec.onstop = function () {
            clearInterval(VR && VR.tick); Mpause(v); meter.firstChild.style.width = '0';
            if (!VR || VR.cancel) return;
            dropMic();
            big.innerHTML = '&#9679; RECORD'; big.classList.remove('stop');
            var len = (Date.now() - t0) / 1000, blob = new Blob(chunks, { type: rec.mimeType || amime || 'audio/webm' }), id = CT.msId('t');
            if (len < 0.3 || !blob.size) { msg('Too short! Try again.', true); return; }
            files.put({ id: id, type: 'take', blob: blob, mime: blob.type }).then(function () {
              var gone = CT.msAddTake(proj, c.src, { id: id, at: c.in, len: Math.round(len * 10) / 10 });
              if (gone.length) setTimeout(gc, 0);
              var takes = proj.takes[c.src];
              if (!c.voice) { CT.msSet(proj, c.id, 'voice', id); if (c.audio === 'clip') CT.msSet(proj, c.id, 'audio', c.how === 'town' ? 'voice' : 'both'); }
              save(); paintTakes(); persist();
              S.lastLoud = loud;
              msg(VR && VR.an && loud < 3 ? 'Take ' + takes.length + ' saved, but it was very quiet. Talk close to the tablet and try another take!' : 'Take ' + takes.length + ' saved! Listen, or tap the red button for another take.', true);
            });
          };
          GD.hush(); rec.start(); big.disabled = false; big.innerHTML = '&#9632; STOP'; big.classList.add('stop');
          seek(v, c.in).then(function () { Mplay(v).catch(function () {}); });
          VR.tick = setInterval(function () {
            if (!VR) return;
            if (VR.an) { var d = new Uint8Array(VR.an.fftSize); VR.an.getByteTimeDomainData(d); var m = 0; for (var i = 0; i < d.length; i++) m = Math.max(m, Math.abs(d[i] - 128)); loud = Math.max(loud, m); meter.firstChild.style.width = Math.min(100, m / 1.28) + '%'; }
            info.textContent = 'Recording... ' + ((Date.now() - t0) / 1000).toFixed(1) + ' s';
            if ((Date.now() - t0) / 1000 > 0.5 && v.currentTime >= c.out - 0.05 || (Date.now() - t0) / 1000 > c.out - c.in + 0.3) stopTake();
          }, 100);
        }
      }
      function stopTake() { if (VR && VR.rec && VR.rec.state !== 'inactive') { try { VR.rec.stop(); } catch (e) { /* done */ } info.textContent = 'Clip ' + (proj.clips.indexOf(c) + 1); } }
      CT.msVoiceStop = stopTake;
    }

    // ---- the editor ----
    function dragTile(t, c, strip) {
      var hold = 0, on = false, x0 = 0, pid = null;
      t.addEventListener('pointerdown', function (e) {
        if (c.kind !== 'video') return;
        x0 = e.clientX; pid = e.pointerId; t._dragged = false;
        clearTimeout(hold); hold = setTimeout(function () { on = true; t.classList.add('drag'); try { t.setPointerCapture(pid); } catch (x) { /* ok */ } }, e.pointerType === 'mouse' ? 120 : 350);
      });
      t.addEventListener('pointermove', function (e) { if (!on) { if (Math.abs(e.clientX - x0) > 12) clearTimeout(hold); return; } e.preventDefault(); t.style.transform = 'translateX(' + (e.clientX - x0) + 'px)'; });
      function up(e) {
        clearTimeout(hold); if (!on) return; on = false; t.classList.remove('drag'); t.style.transform = '';
        var dx = e.clientX - x0, w = t.offsetWidth + 10 || 138, k = Math.round(dx / w);
        if (k) { t._dragged = true; setTimeout(function () { t._dragged = false; }, 50); if (CT.msMove(proj, c.id, CT.msFind(proj, c.id) + k)) { save(); S.sel = c.id; show(S.view); } }
      }
      t.addEventListener('touchmove', function (e) { if (on && e.cancelable) e.preventDefault(); }, { passive: false });     // a held clip moves; the strip does not scroll
      t.addEventListener('pointerup', up); t.addEventListener('pointercancel', function () { clearTimeout(hold); on = false; t.classList.remove('drag'); t.style.transform = ''; });
    }
    // the picture as big as fits in its column, 16:9, with the trim bar and buttons under it
    function fitScreen(left, scr) {
      var go = function () { if (!scr.isConnected) { G.removeEventListener('resize', go); return; } var other = 0; for (var i = 0; i < left.children.length; i++) if (left.children[i] !== scr) other += left.children[i].offsetHeight + 8; var hAv = left.clientHeight - other, w = Math.min(left.clientWidth, Math.max(120, hAv) * 16 / 9); if (w > 0 && hAv > 0) { scr.style.width = w + 'px'; scr.style.margin = '0 auto'; } };
      go(); G.addEventListener('resize', go);
    }
    var PV = null;      // the preview player
    function stopPreview() { if (PV) { PV.stop(); PV = null; } }
    // step 3 (part 'edit'): the clips, with trim, split, stickers. Step 5 (part 'music'): the title, The End and the music.
    function viewEdit(body, part) {
      var titles = part === 'music', again = function () { show(part); };
      var pieces = function () { return titles ? proj.clips : videoClips(); };
      var c = pieces().filter(function (x) { return x.id === S.sel; })[0] || pieces()[0]; S.sel = c.id;
      var stage = el('div', 'msstage'), left = el('div'), right = el('div', 'mstools');
      var scr = el('div', 'msscreen'), v = el('video'), cv = el('canvas'); cv.width = 854; cv.height = 480; cv.id = 'msEditCanvas';
      v.muted = true; v.playsInline = true; v.setAttribute('playsinline', ''); v.preload = 'auto'; v.id = 'msEditVideo';
      scr.appendChild(v); scr.appendChild(cv); left.appendChild(scr);
      stage.appendChild(left); stage.appendChild(right);
      var g = cv.getContext('2d');
      // the top tools: undo, play the whole movie, make it
      var r0 = el('div', 'msrow');
      var ub = btn('msb', '&#8630; Undo', function () { if (CT.msUndo(proj)) { save(); again(); } }); ub.id = 'msUndo'; ub.disabled = !proj.undo.length; r0.appendChild(ub);
      var pb = btn('msb go', '&#9654; Play my movie', function () {
        if (PV) { stopPreview(); pb.innerHTML = '&#9654; Play my movie'; return; }
        Mpause(v); GD.hush(); if (S.sample) { S.sample(); S.sample = null; } cv.classList.remove('hidden', 'ov'); pb.innerHTML = '&#9632; Stop';
        PV = playMovie(cv, false, null, function () { PV = null; pb.innerHTML = '&#9654; Play my movie'; drawSel(); });
      }); pb.id = 'msPlayAll'; r0.appendChild(pb);
      var small = (G.innerHeight || 800) < 500;
      if (small) right.appendChild(r0); else left.appendChild(r0);     // a short phone screen: the big buttons go on the right, so the picture stays big
      body.classList.add('ed'); left.className = 'msleft';
      if (titles) {
        // cards and music (the whole movie)
        right.appendChild(el('div', 'mslbl', 'Cards'));
        var rC = el('div', 'msrow');
        var tcb = btn('msb pink', '&#10024; Title card', function () { var k = CT.msAddCard(proj, 'title'); save(); S.sel = k.id; again(); }); tcb.id = 'msAddTitle'; rC.appendChild(tcb);
        rC.appendChild(btn('msb purple', '&#127881; The End card', function () { var k = CT.msAddCard(proj, 'end'); save(); S.sel = k.id; again(); }));
        right.appendChild(rC);
        right.appendChild(el('div', 'mslbl', 'Music'));
        var rU = el('div', 'msrow'); rU.id = 'msMusic';
        TUNES.forEach(function (t) {
          var bb = btn('mschip' + (proj.music.tune === t.id ? ' on' : ''), esc(t.name), function () {
            CT.msMusic(proj, t.id, null); save();
            rU.querySelectorAll('.mschip').forEach(function (x) { x.classList.toggle('on', x.dataset.tune === t.id); }); ub.disabled = !proj.undo.length;
            if (t.id !== 'none') { var A = ac(); if (A) { GD.hush(); if (S.sample) S.sample(); S.sample = CT.msPlayTune(A, A.destination, t.id, A.currentTime + 0.05, 4, proj.music.vol); } }
          }); bb.dataset.tune = t.id; rU.appendChild(bb);
        });
        var vol = el('input'); vol.type = 'range'; vol.min = '0'; vol.max = '1'; vol.step = '0.05'; vol.value = String(proj.music.vol); vol.id = 'msVol'; vol.style.cssText = 'flex:1 1 140px;min-height:40px';
        vol.addEventListener('change', function () { CT.msMusic(proj, null, +vol.value); save(); ub.disabled = !proj.undo.length; });
        var vl = el('span', null, '&#128264;'); rU.appendChild(vl); rU.appendChild(vol);
        right.appendChild(rU);
      }
      if (c.kind === 'video' && titles) {
        drawOv();
        urlOf(c.src).then(function (u) { return loadVideo(v, u); }).then(function () { return seek(v, c.in + 0.01); }).catch(function () { msg('This clip would not open on this device.'); });
      } else if (c.kind === 'video') {
        drawOv();
        var trim = el('div', 'mstrim'); trim.id = 'msTrim';
        var keep = el('div', 'keep'), h1 = el('div', 'h', '['), h2 = el('div', 'h', ']'), ph = el('div', 'ph'); h1.id = 'msTrimA'; h2.id = 'msTrimB';
        trim.appendChild(keep); trim.appendChild(ph); trim.appendChild(h1); trim.appendChild(h2); left.appendChild(trim);
        var tinfo = el('div', 'mstip'); tinfo.id = 'msTrimInfo'; left.appendChild(tinfo);
        var a = c.in, b = c.out, head = c.in;
        var paintTrim = function () {
          keep.style.left = (a / c.dur * 100) + '%'; keep.style.width = ((b - a) / c.dur * 100) + '%';
          h1.style.left = (a / c.dur * 100) + '%'; h2.style.left = (b / c.dur * 100) + '%'; ph.style.left = (head / c.dur * 100) + '%';
          tinfo.textContent = 'Keep ' + (b - a).toFixed(1) + ' of ' + c.dur.toFixed(1) + ' seconds \u00b7 here: ' + head.toFixed(1) + ' s';
        };
        var drag = null;
        var tAt = function (e) { var r = trim.getBoundingClientRect(); return Math.max(0, Math.min(c.dur, (e.clientX - r.left) / (r.width || 1) * c.dur)); };
        trim.addEventListener('pointerdown', function (e) {
          e.preventDefault(); var t = tAt(e), w = trim.getBoundingClientRect().width || 1, near = 40 / w * c.dur;
          drag = Math.abs(t - a) < near && Math.abs(t - a) <= Math.abs(t - b) ? 'a' : Math.abs(t - b) < near ? 'b' : 'p';
          try { trim.setPointerCapture(e.pointerId); } catch (x) { /* ok */ }
          moveTo(t);
        });
        var moveTo = function (t) {
          if (drag === 'a') a = Math.min(t, b - MIN_LEN); else if (drag === 'b') b = Math.max(t, a + MIN_LEN);
          head = drag === 'a' ? a : drag === 'b' ? b : Math.max(a, Math.min(b, t));
          try { v.currentTime = head; } catch (x) { /* not ready */ }
          paintTrim();
        };
        trim.addEventListener('pointermove', function (e) { if (drag) moveTo(tAt(e)); });
        trim.addEventListener('pointerup', function () { if (!drag) return; var d = drag; drag = null; if (d !== 'p' && CT.msTrim(proj, c.id, a, b)) { save(); ub.disabled = false; refreshStrip(); } });
        v.addEventListener('timeupdate', function () { if (!v.paused) { head = v.currentTime; if (head >= b) { Mpause(v); head = b; } paintTrim(); } });
        CT.msEditSet = function (na, nb, nh) { if (na != null) a = na; if (nb != null) b = nb; if (nh != null) head = nh; paintTrim(); if (CT.msTrim(proj, c.id, a, b)) save(); };
        CT.msEditHead = function () { return head; };
        paintTrim();
        urlOf(c.src).then(function (u) { return loadVideo(v, u); }).then(function () { return seek(v, c.in + 0.01); }).catch(function () { tinfo.textContent = 'This clip would not open on this device.'; });
        var rT = el('div', 'msrow');
        rT.appendChild(btn('msb go', '&#9654; Clip', function () { if (v.paused) { if (head >= b - 0.1) head = a; v.currentTime = head; Mplay(v).catch(function () {}); } else Mpause(v); }));
        var sp = btn('msb on', '&#9986;&#65039; Split here', function () { var d = CT.msSplit(proj, c.id, head); if (d) { save(); S.sel = d.id; msg('Cut in two!', true); again(); } else msg('Move the white line to the middle of the clip first.', true); }); sp.id = 'msSplit';
        rT.appendChild(sp);
        right.appendChild(rT);
      } else {
        var drawCard = function () { CT.msDrawCard(g, cv.width, cv.height, c, 2); CT.msDrawStickers(g, cv.width, cv.height, c.stk, 0); };
        drawCard();
        right.appendChild(el('div', 'mslbl', 'Words'));
        var rW = el('div', 'msrow');
        (c.kind === 'title' ? TITLES : ENDS).forEach(function (t) { rW.appendChild(btn('mschip' + (c.text === t ? ' on' : ''), esc(t), function () { if (CT.msSet(proj, c.id, 'text', t)) { save(); again(); } })); });
        right.appendChild(rW);
        if (c.kind === 'title') {
          var inp = el('input'); inp.type = 'text'; inp.maxLength = 30; inp.placeholder = 'or type a title'; inp.id = 'msTitleIn';
          inp.style.cssText = 'font:bold 18px "Trebuchet MS",sans-serif;border-radius:12px;border:3px solid #fff;padding:8px;min-height:48px;flex:1;min-width:0';
          inp.addEventListener('change', function () { if (inp.value.trim() && CT.msSet(proj, c.id, 'text', inp.value.trim())) { save(); again(); } });
          var rI = el('div', 'msrow'); rI.appendChild(inp); right.appendChild(rI);
        }
        right.appendChild(el('div', 'mslbl', 'Letters and color'));
        var rF = el('div', 'msrow');
        FONTS.forEach(function (f) { var bb = btn('mschip' + (c.font === f.id ? ' on' : ''), esc(f.name), function () { if (CT.msSet(proj, c.id, 'font', f.id)) { save(); again(); } }); bb.style.fontFamily = f.css; rF.appendChild(bb); });
        COLORS.forEach(function (col) { var bb = btn('mschip' + (c.color === col ? ' on' : ''), '&nbsp;&nbsp;', function () { if (CT.msSet(proj, c.id, 'color', col)) { save(); again(); } }); bb.style.background = col; rF.appendChild(bb); });
        right.appendChild(rF);
      }
      if (titles && c.kind === 'video') { right.appendChild(el('div', 'mstip', 'Tap your title in the strip to change its words.')); }
      else {
      // stickers and bubbles (a clip in Edit, a card in Music & Titles)
      right.appendChild(el('div', 'mslbl', 'Stickers and bubbles (' + (c.stk || []).length + ' of ' + MAX_STK + ')'));
      var rS = el('div', 'msrow'); rS.id = 'msStickers';
      STICKERS.forEach(function (s) {
        var cc = el('canvas'); cc.width = 40; cc.height = 40; drawSticker(cc.getContext('2d'), s.id, 20, 20, 36);
        var bb = btn('mschip', '', function () { if (CT.msAddSticker(proj, c.id, s.id)) { save(); again(); } else msg('3 stickers is the most. Tap one below to take it off.', true); });
        bb.appendChild(cc); bb.title = s.name; bb.dataset.stk = s.id; rS.appendChild(bb);
      });
      BUBBLES.forEach(function (t) { var bb = btn('mschip', '&#128172; ' + esc(t), function () { if (CT.msAddSticker(proj, c.id, 'b:' + t)) { save(); again(); } else msg('3 stickers is the most. Tap one below to take it off.', true); }); bb.dataset.stk = 'b:' + t; rS.appendChild(bb); });
      right.appendChild(rS);
      if ((c.stk || []).length) {
        var rX = el('div', 'msrow');
        c.stk.forEach(function (s, k) { rX.appendChild(btn('mschip on', '&#10005; ' + esc(s.s.indexOf('b:') === 0 ? s.s.slice(2) : (STICKERS.filter(function (q) { return q.id === s.s; })[0] || {}).name || s.s), function () { CT.msRemoveSticker(proj, c.id, k); save(); again(); })); });
        right.appendChild(rX);
      }
      // move and delete
      var rM = el('div', 'msrow');
      if (c.kind === 'video') {
        rM.appendChild(btn('msb', '&#9664; Move', function () { if (CT.msMove(proj, c.id, CT.msFind(proj, c.id) - 1)) { save(); again(); } }));
        rM.appendChild(btn('msb', 'Move &#9654;', function () { if (CT.msMove(proj, c.id, CT.msFind(proj, c.id) + 1)) { save(); again(); } }));
      }
      var db = btn('msb red', '&#128465; Delete', function () { CT.msDelete(proj, c.id); save(); S.sel = null; msg('Deleted. Tap Undo to bring it back.', true); again(); }); db.id = 'msDelete';
      rM.appendChild(db);
      right.appendChild(rM);
      }
      body.appendChild(stage);
      var strip = stripOf(pieces(), function (x) { S.sel = x.id; again(); }, { drag: true });
      body.appendChild(strip);
      function refreshStrip() { var n = stripOf(pieces(), function (x) { S.sel = x.id; again(); }, { drag: true }); strip.replaceWith(n); strip = n; }
      function drawSel() { if (c.kind !== 'video') { cv.classList.remove('hidden'); CT.msDrawCard(g, cv.width, cv.height, c, 2); CT.msDrawStickers(g, cv.width, cv.height, c.stk, 0); } else drawOv(); }
      function drawOv() { cv.classList.remove('hidden'); cv.classList.add('ov'); g.clearRect(0, 0, cv.width, cv.height); CT.msDrawStickers(g, cv.width, cv.height, c.stk, 0); }     // her stickers over the clip while she edits
      var on = strip.querySelector('.on'); if (on) try { strip.scrollLeft = Math.max(0, on.offsetLeft - strip.clientWidth / 2 + on.offsetWidth / 2); } catch (e) { /* old */ }
      fitScreen(left, scr);
    }

    // ---- the player: draws the movie into a canvas and mixes its sound; record = make one video file ----
    var PEL = null, PSRC = null, PGAIN = null;
    // bg (making a movie in the background): its own sound player and video, the project as it was when she tapped Make,
    // and nothing goes to the speakers, so she can keep playing while it is made
    function playMovie(cv, record, onProgress, onDone, bg) {
      var A = bg ? bg.A : ac(), pr = bg ? bg.proj : proj, g = cv.getContext('2d'), W = cv.width, H = cv.height, tl = CT.msTimeline(pr), stopped = false, recr = null, chunks = [], stopTune = function () {};
      var ctl = { stop: function () { finish(true); }, t: 0, seg: -1, total: tl.total };
      var V, VG;
      if (bg) { V = bg.el; VG = bg.gain; }
      else {
        if (!PEL) { PEL = el('video'); PEL.playsInline = true; PEL.setAttribute('playsinline', ''); PEL.preload = 'auto'; PEL.crossOrigin = 'anonymous'; PEL.className = 'hidden'; doc.body.appendChild(PEL);
          if (A) { try { PSRC = A.createMediaElementSource(PEL); PGAIN = A.createGain(); PSRC.connect(PGAIN); } catch (e) { PSRC = null; } } }
        V = PEL; VG = PGAIN;
        try { Mplay(PEL).then(function () { Mpause(PEL); }).catch(function () {}); } catch (e) { /* the tap unlocks it on iPad */ }
      }
      var mix = A ? A.createGain() : null, dest = null;
      if (A) { if (!bg) mix.connect(A.destination); if (VG) VG.connect(mix); }
      if (record) {
        if (!G.MediaRecorder || !cv.captureStream) { setTimeout(function () { onDone && onDone(null, 'This device cannot make a video file.'); }, 0); return ctl; }
        try {
          var vs = cv.captureStream(30), tracks = vs.getVideoTracks();
          if (A && A.createMediaStreamDestination) { dest = A.createMediaStreamDestination(); mix.connect(dest); tracks = tracks.concat(dest.stream.getAudioTracks()); }
          recr = new G.MediaRecorder(new G.MediaStream(tracks), mime ? { mimeType: mime, videoBitsPerSecond: 2500000 } : {});
          recr.ondataavailable = function (e) { if (e.data && e.data.size) chunks.push(e.data); };
        } catch (e) { setTimeout(function () { onDone && onDone(null, 'This device cannot make a video file.'); }, 0); S.err = String(e); return ctl; }
      }
      var buffers = {}, cur = null, segT0 = 0, voiceSrc = null, fxSrcs = [], raf = 0;
      function now() { return A ? A.currentTime : Date.now() / 1000; }
      // the voice takes, ready to play
      var need = {}; tl.segs.forEach(function (s) { if (s.c.kind === 'video' && s.c.voice && s.c.audio !== 'clip') need[s.c.voice] = 1; });
      var loads = Object.keys(need).map(function (id) {
        return files.get(id).then(function (it) { return it && it.blob && A ? it.blob.arrayBuffer() : null; }).then(function (ab) {
          if (!ab) return; return new Promise(function (ok) { A.decodeAudioData(ab, function (b) { buffers[id] = b; ok(); }, function () { ok(); }); });
        }).catch(function () {});
      });
      var paused = false;
      function hold(on) { paused = on; if (recr && recr.state !== 'inactive') { try { if (on && recr.state === 'recording') recr.pause(); else if (!on && recr.state === 'paused') recr.resume(); } catch (e) { /* ok */ } } return A ? (on ? A.suspend() : A.resume()).catch(function () {}) : Promise.resolve(); }
      function takeOf(c) { var l = pr.takes[c.src] || []; for (var i = 0; i < l.length; i++) if (l[i].id === c.voice) return l[i]; return null; }
      function startSeg(i) {
        if (stopped) return;
        if (voiceSrc) { try { voiceSrc.stop(); } catch (e) { /* done */ } voiceSrc = null; }
        stopAll(fxSrcs); fxSrcs = [];
        Mpause(V);
        if (i >= tl.segs.length) { finish(false); return; }
        ctl.seg = i; var s = tl.segs[i], c = s.c;
        if (c.kind !== 'video') { cur = s; segT0 = now(); return; }
        hold(true).then(function () { return urlOf(c.src); }).then(function (u) { return V.src === u && V.readyState >= 1 ? V : loadVideo(V, u); })
          .then(function () { return seek(V, c.in); }).then(function () {
            if (stopped) return;
            if (VG) VG.gain.value = c.audio === 'voice' ? 0 : 1;
            V.muted = !VG && (!!bg || c.audio === 'voice');
            return hold(false).then(function () {
              cur = s; segT0 = now();
              var tk = takeOf(c), b = tk && buffers[tk.id];
              if (b && c.audio !== 'clip') { var tm = CT.msVoiceTiming(c, tk); if (tm.len > 0.05) { voiceSrc = A.createBufferSource(); voiceSrc.buffer = b; var vg = A.createGain(); vg.gain.value = 1.4; voiceSrc.connect(vg); vg.connect(mix); voiceSrc.start(now() + tm.delay, Math.min(tm.offset, b.duration), tm.len); } }
              if (A) fxSrcs = playFx(A, mix, c, now());
              return Mplay(V).catch(function () { V.muted = true; return Mplay(V).catch(function () {}); });
            });
          }).catch(function () { hold(false); cur = s; segT0 = now(); s.broken = true; });
      }
      function draw() {
        if (stopped) return;
        raf = G.requestAnimationFrame(draw);
        if (!cur || paused) return;
        var c = cur.c, el2 = now() - segT0;
        ctl.t = cur.start + Math.min(el2, cur.len);
        if (c.kind === 'video') {
          g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
          if (!cur.broken) fit(g, V, W, H);
          else { g.fillStyle = '#fff'; g.font = 'bold 30px "Trebuchet MS",sans-serif'; g.textAlign = 'center'; g.fillText('This clip would not play', W / 2, H / 2); }
          CT.msDrawStickers(g, W, H, c.stk, el2);
          if ((!cur.broken && (V.currentTime >= c.out - 0.03 || V.ended)) || el2 >= cur.len + 0.6) { cur = null; startSeg(ctl.seg + 1); }
        } else {
          CT.msDrawCard(g, W, H, c, el2); CT.msDrawStickers(g, W, H, c.stk, el2);
          if (el2 >= cur.len) { cur = null; startSeg(ctl.seg + 1); }
        }
        if (onProgress) onProgress(ctl.t / (tl.total || 1));
      }
      function finish(cancel) {
        if (stopped) return; stopped = true;
        G.cancelAnimationFrame(raf); Mpause(V); stopTune();
        if (voiceSrc) try { voiceSrc.stop(); } catch (e) { /* done */ }
        stopAll(fxSrcs);
        if (A && A.state === 'suspended') A.resume().catch(function () {});
        var cleanup = function () { try { mix.disconnect(); if (VG) VG.disconnect(); } catch (e) { /* done */ } };
        if (recr && recr.state !== 'inactive' && !cancel) {
          recr.onstop = function () { cleanup(); onDone && onDone(new Blob(chunks, { type: recr.mimeType || mime || 'video/webm' })); };
          try { if (recr.state === 'paused') recr.resume(); recr.stop(); } catch (e) { cleanup(); onDone && onDone(null, 'The movie did not finish.'); }
        } else { if (recr && recr.state !== 'inactive') try { recr.stop(); } catch (e) { /* done */ } cleanup(); onDone && onDone(null, cancel ? 'stopped' : null); }
      }
      Promise.all(loads).then(function () {
        if (stopped) return;
        if (recr) recr.start(1000);
        if (A && pr.music.tune !== 'none') stopTune = CT.msPlayTune(A, mix, pr.music.tune, A.currentTime + 0.05, tl.total, pr.music.vol);
        startSeg(0); draw();
      });
      return ctl;
    }
    CT.msPlayMovie = function (cv, rec, onP, onD, bg) { return playMovie(cv, rec, onP, onD, bg); };

    // ---- make the movie: in the background, so she can leave and keep playing; "Coming soon" in My movies until it is done ----
    var JKEY = 'cutesy_town_studio_job', MK = null;
    function titleOf(p) { var t = p.clips.filter(function (x) { return x.kind === 'title'; })[0]; return t ? t.text : null; }
    function jobSave() { try { if (S.job) store.setItem(JKEY, JSON.stringify({ snap: S.job.snap, sig: S.job.sig, replace: S.job.replace || null, name: S.job.name, total: S.job.total, at: S.job.at })); else store.removeItem(JKEY); } catch (e) { /* full: the job still runs */ } }
    (function () { try { var j = JSON.parse(store.getItem(JKEY) || 'null'); if (j && j.snap) { j.state = 'waiting'; j.k = 0; S.job = j; } } catch (e) { /* no job */ } })();
    // the background maker's own sound player and video player (made inside her tap, so tablets allow sound)
    function maker() {
      if (MK) { if (MK.A && MK.A.state === 'suspended') MK.A.resume().catch(function () {}); return MK; }
      var Acl = G.AudioContext || G.webkitAudioContext, A = null; try { A = Acl ? new Acl() : null; } catch (e) { A = null; }
      var v = el('video'); v.playsInline = true; v.setAttribute('playsinline', ''); v.preload = 'auto'; v.className = 'hidden'; v.id = 'msMakerVideo'; doc.body.appendChild(v);
      var gain = null; if (A) { try { var src = A.createMediaElementSource(v); gain = A.createGain(); src.connect(gain); } catch (e) { gain = null; } }
      var cv = el('canvas'); cv.width = 854; cv.height = 480; cv.id = 'msMakerCanvas'; cv.style.cssText = 'position:fixed;left:-10000px;top:0;width:2px;height:2px;opacity:0;pointer-events:none';
      doc.body.appendChild(cv);
      try { Mplay(v).then(function () { Mpause(v); }).catch(function () {}); } catch (e) { /* unlock */ }
      MK = { A: A, el: v, gain: gain, cv: cv }; return MK;
    }
    function paintJob() {
      var k = S.job ? Math.round((S.job.k || 0) * 100) : 0;
      ['msJobBar', 'msMakeBar'].forEach(function (id) { var b = $(id); if (b && b.firstChild) b.firstChild.style.width = k + '%'; });
      var t = $('msJobPct'); if (t) t.textContent = S.job ? (S.job.state === 'making' ? 'Coming soon! ' + k + '%' : 'Coming soon! Tap Finish to make it.') : '';
    }
    // start (or start again) the movie in S.job
    function runJob() {
      var J = S.job; if (!J || J.state === 'making') return;
      if (!G.MediaRecorder) { msg('This device cannot make a video file.', true); return; }
      var M = maker(), pr = CT.msLoadText(J.snap);
      J.state = 'making'; J.k = 0; J.tries = (J.tries || 0) + 1; paintJob();
      J.ctl = playMovie(M.cv, true, function (k) { J.k = k; if (!J.lastPaint || Date.now() - J.lastPaint > 400) { J.lastPaint = Date.now(); paintJob(); } }, function (blob, err) {
        J.ctl = null;
        if (S.job !== J) return;                                   // stopped by her
        if (J.halt) { J.halt = false; J.state = 'waiting'; J.k = 0; paintJob(); return; }   // the page went away: start again later
        if (!blob || !blob.size) { J.state = 'waiting'; J.k = 0; paintJob(); msg(err && err !== 'stopped' ? err : 'Your movie did not finish. Tap Finish to try again.', true); if (S.open && S.view === 'make') show('make'); return; }
        var thumb = null; try { var tc = el('canvas'); tc.width = 128; tc.height = 72; CT.msDrawCard(tc.getContext('2d'), 128, 72, pr.clips.filter(function (x) { return x.kind === 'title'; })[0] || { text: 'My Movie', color: COLORS[0], font: 'round' }, 2); thumb = tc.toDataURL('image/jpeg', 0.6); } catch (e) { /* no picture */ }
        listMovies().then(function (ms) {
          var was = ms.filter(function (m) { return m.id === J.replace; })[0], item = { id: CT.msId('m'), type: 'movie', name: J.name || (was && was.name) || 'My Movie ' + (ms.length + 1), made: Date.now(), dur: J.total, mime: blob.type, thumb: thumb, blob: blob, proj: J.snap };
          return files.put(item).then(function () {
            var gone = [];
            if (J.replace) gone.push(J.replace);
            ms.filter(function (m) { return !m.play && m.id !== J.replace; }).slice(MAX_MOVIES - 1).forEach(function (m) { gone.push(m.id); });
            return Promise.all(gone.map(function (id) { return files.del(id); })).then(function () {
              persist(); S.lastMovie = { id: item.id, size: blob.size, type: blob.type, dur: J.total };
              S.job = null; jobSave();
              if (CT.msSig(proj) === J.sig) { CT.msMarkMade(proj, item.id); proj.from = item.id; save(); }
              else if (proj.from && proj.from === J.replace) { proj.from = item.id; save(); }
              gc();
              msg('Your movie "' + item.name + '" is ready! Watch it in the Movie Theater.', true);
              if (!S.open && opts.toast) opts.toast('Your movie is ready!');
              if (S.open && (S.view === 'make' || S.view === 'lib' || S.view === 'watch')) show(S.view);
            });
          });
        }).catch(function () { J.state = 'waiting'; J.k = 0; paintJob(); msg('Your device is full. Delete an old movie, then tap Finish.', true); if (S.open && S.view === 'make') show('make'); });
      }, { A: M.A, el: M.el, gain: M.gain, proj: pr });
    }
    function stopJob() { var J = S.job; if (!J) return; S.job = null; jobSave(); if (J.ctl) J.ctl.stop(); paintJob(); }
    // the page hidden (phone locked, app switched): recording would break, so stop and start again when she is back
    doc.addEventListener('visibilitychange', function () {
      var J = S.job; if (!J) return;
      if (doc.hidden) { if (J.state === 'making' && J.ctl) { J.halt = true; J.ctl.stop(); } }
      else if (J.state === 'waiting' && MK && MK.A) { MK.A.resume().then(function () { if (MK.A.state === 'running' && S.job === J && J.state === 'waiting') runJob(); }).catch(function () {}); }
    });
    function startJob(replaceId) {
      var tl = CT.msTimeline(proj);
      S.job = { snap: CT.msSaveText(proj), sig: CT.msSig(proj), replace: replaceId || null, name: titleOf(proj) || null, total: tl.total, at: Date.now(), state: 'waiting', k: 0 };
      jobSave(); runJob();
      msg('Making your movie! You can leave and keep playing. It shows up in My movies when it is ready.', true);
      if (S.open && S.view === 'make') show('make');
    }
    // a two-way question (the old "Yes / No" box with two real choices)
    function ask2(text, a, b, fa, fb) {
      var d = el('div', 'msdlg'), c = el('div', null, '<p>' + esc(text) + '</p>'), r = el('div', 'msrow');
      var x = btn('msb pink', esc(a), function () { d.remove(); fa(); }); x.id = 'msAskA'; r.appendChild(x);
      var y = btn('msb purple', esc(b), function () { d.remove(); fb(); }); y.id = 'msAskB'; r.appendChild(y);
      r.appendChild(btn('msb ghost', 'Not now', function () { d.remove(); }));
      c.appendChild(r); d.appendChild(c); doc.body.appendChild(d);
    }
    function viewMake(body) {
      var tl = CT.msTimeline(proj);
      var scr = el('div', 'msscreen'), cv = el('canvas'); cv.width = 854; cv.height = 480; cv.id = 'msMakeCanvas'; scr.appendChild(cv); scr.style.maxWidth = Math.round(Math.min(720, (G.innerHeight || 800) * ((G.innerHeight || 800) < 500 ? 0.3 : 0.46) * 16 / 9)) + 'px'; scr.style.margin = '0 auto';
      var J = S.job, mine = J && J.sig === CT.msSig(proj);
      var bar = el('div', 'msbar', '<i></i>'), made = CT.msMadeNow(proj); bar.id = 'msMakeBar';
      var info = el('div', 'mstip', made ? 'Your movie is ready! Tap Next to watch it.' : mine ? (J.state === 'making' ? 'Your movie is being made. You can leave and keep playing! It shows up in My movies when it is ready.' : 'Your movie stopped before it was done. Tap Finish to make it.') : J ? 'Another movie is being made right now. Wait for it to finish.' : 'Your movie is ' + fmt(tl.total) + ' long.'); info.id = 'msMakeInfo';
      bar.style.cssText = 'max-width:720px;margin:10px auto 0'; info.style.textAlign = 'center';
      var row = el('div', 'msrow'); row.style.cssText = 'max-width:720px;margin:10px auto 0';
      body.appendChild(scr); body.appendChild(bar); body.appendChild(info); body.appendChild(row);
      var g = cv.getContext('2d'); CT.msDrawCard(g, 854, 480, proj.clips.filter(function (x) { return x.kind === 'title'; })[0] || { text: 'My Movie', color: COLORS[0], font: 'round' }, 2);     // the front of her movie
      if (J) {
        paintJob();
        if (J.state !== 'making') { var fb = btn('msb pink', '&#127916; Finish making my movie', function () { runJob(); show('make'); }); fb.id = 'msJobGo'; row.appendChild(fb); }
        var sb = btn('msb red', '&#9632; Stop making it', function () { ask('Stop making this movie?', 'Yes, stop', function () { stopJob(); show('make'); }); }); sb.id = 'msJobStop'; row.appendChild(sb);
        if (J.state === 'making') { var lv = btn('msb go', '&#127968; Keep playing', closeStudio); lv.id = 'msJobLeave'; row.appendChild(lv); }
        return;
      }
      var go = btn('msb pink', made ? '&#127916; Make it again' : '&#127916; Make my movie!', function () {
        GD.hush();
        if (!G.MediaRecorder) { msg('This device cannot make a video file.', true); return; }
        maker();                                         // inside her tap: the sound player may start
        if (!proj.from) { startJob(null); return; }
        listMovies().then(function (ms) {
          var old = ms.filter(function (m) { return m.id === proj.from; })[0];
          if (!old) { startJob(null); return; }
          ask2('You opened "' + old.name + '" to change it. Change that movie, or keep the old one too?', 'Change my movie', 'Keep both', function () { startJob(old.id); }, function () { startJob(null); });
        });
      }); go.id = 'msMakeGo';
      row.appendChild(go);
    }
    function listMovies() { return files.all().then(function (all) { return (all || []).filter(function (x) { return x.type === 'movie'; }).sort(function (a, b) { return b.made - a.made; }); }); }
    CT.msListMovies = listMovies;
    // tidy the device: a clip or voice file that no project uses any more (hers now, her undo list, a made movie's
    // saved project, the movie being made) goes away. Movies and play videos are only removed by her.
    function filesOf(p, u) {
      CT.msUsedFiles(p, u);
      (p.undo || []).forEach(function (s) { try { var o = JSON.parse(s); o.takes = o.takes || {}; CT.msUsedFiles(o, u); } catch (e) { /* skip */ } });
      return u;
    }
    function gc() {
      if (S.busy || (VR && VR.rec && VR.rec.state !== 'inactive')) return Promise.resolve(0);
      return files.all().then(function (all) {
        if (S.busy) return 0;
        var u = filesOf(proj, {});
        if (S.job) { try { filesOf(CT.msLoadText(S.job.snap), u); } catch (e) { return 0; } }
        (all || []).forEach(function (it) { if (it.type === 'movie' && it.proj) { try { var o = JSON.parse(it.proj); o.takes = o.takes || {}; CT.msUsedFiles(o, u); } catch (e) { /* skip */ } } });
        var n = 0;
        (all || []).forEach(function (it) { if ((it.type === 'clip' || it.type === 'take') && !u[it.id]) { n++; files.del(it.id); delete TAKEBUF[it.id]; if (URLS[it.id]) { URL.revokeObjectURL(URLS[it.id]); delete URLS[it.id]; } } });
        return n;
      }).catch(function () { return 0; });
    }
    CT.msGc = gc;
    // open a made movie in the studio to change it
    function editMovie(m) {
      function go() {
        var p = CT.msLoadText(m.proj); if (!p.clips.length) { msg('This movie cannot be opened.', true); return; }
        stopPreview(); stopVoiceRoom();
        proj = p; proj.from = m.id; var f = CT.msFlow(proj); f.movie = m.id; f.sig = CT.msSig(proj); f.done = { film: 1, clips: 1 };
        CT.msGoStep(proj, 'edit'); S.sel = null; save(); gc();
        msg('Here is "' + m.name + '". Change anything, then make it again!', true);
        show('edit');
      }
      if (proj.from === m.id) { show(CT.msFlow(proj).step); return; }
      if (CT.msVideoCount(proj) && !CT.msMadeNow(proj)) ask('Open "' + m.name + '" to change it? The movie you are working on now goes away.', 'Yes, open it', go);
      else go();
    }
    // how full the device is
    function spaceNote(box) {
      try {
        if (!navigator.storage || !navigator.storage.estimate) return;
        navigator.storage.estimate().then(function (e) {
          if (!e || !e.quota || !box.isConnected) return;
          var k = e.usage / e.quota, mb = function (b) { return b > 1e9 ? (b / 1e9).toFixed(1) + ' GB' : Math.round(b / 1e6) + ' MB'; };
          var n = el('div', 'mstip', (k > 0.85 ? '&#9888;&#65039; Almost full! Delete an old movie to make room. ' : '') + 'Space used: ' + mb(e.usage) + ' of ' + mb(e.quota)); n.id = 'msSpace'; S.space = { usage: e.usage, quota: e.quota };
          box.appendChild(n);
        }).catch(function () {});
      } catch (e) { /* fine */ }
    }
    function saveToPhone(m) {
      if (G.PlayRec && G.PlayRec.saveToPhotos) {
        var nm = (m.play ? 'play-video-' : 'cutesy-town-movie-') + new Date(m.made).toISOString().slice(0, 10) + '.' + CT.msExt(m.mime);
        G.PlayRec.saveToPhotos(m.blob, nm).then(function (how) { S.saveHow = how; msg(how === 'shared' ? 'Pick Photos to keep it!' : how === 'cancelled' ? 'Okay, not now.' : 'Saved to this device! Look in Downloads or Files.', true); });
        return;
      }
      var u = URL.createObjectURL(m.blob), a = el('a'); a.href = u; a.download = 'cutesy-town-movie-' + new Date(m.made).toISOString().slice(0, 10) + '.' + CT.msExt(m.mime);
      doc.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(u); }, 60000);
      msg('Saved to this device! Look in Downloads or Files.', true);
    }
    // step 7: her new movie: watch it here, in the theater, or keep it; her other movies are under it
    function viewWatch(body) {
      var id = CT.msFlow(proj).movie, big = el('div', 'msrow'), rest = el('div'); body.appendChild(big); body.appendChild(rest);
      big.style.marginBottom = '12px';
      listMovies().then(function (ms) {
        var m = ms.filter(function (x) { return x.id === id; })[0] || ms[0]; if (!m || !big.isConnected) return;
        var w = tile('&#9654;&#65039;', 'Watch ' + m.name, fmt(m.dur), '#5cb85c', function () { CT.msMarkWatched(proj); save(); watch(m); }, 'msWatchNow'); w.style.flex = '1 1 200px';
        var t = tile('&#127871;', 'Movie Theater', 'on the big screen', '#d9534f', function () { CT.msMarkWatched(proj); save(); closeStudio(); openTheater(); }, 'msToTheater'); t.style.flex = '1 1 200px';
        big.appendChild(w); big.appendChild(t);
      });
      viewLib(rest);
    }
    function viewLib(body) {
      body.appendChild(el('div', 'mstip', 'Loading...'));
      listMovies().then(function (ms) {
        S.movies = ms.map(function (m) { return { id: m.id, name: m.name, dur: m.dur, type: m.mime }; });
        body.innerHTML = '';
        var J = S.job;
        if (J) {      // the movie being made: "Coming soon", with how far along it is
          var jr = el('div', 'msmovie'); jr.id = 'msJobRow'; var ji = el('img'); jr.appendChild(ji);
          var jb = el('b', null, esc(J.name || 'My new movie') + '<br><small id="msJobPct"></small>'); jr.appendChild(jb);
          var bar = el('div', 'msbar', '<i></i>'); bar.id = 'msJobBar'; bar.style.cssText = 'flex:1 1 120px;min-width:80px'; jr.appendChild(bar);
          if (J.state !== 'making') { var fb = btn('msb pink', '&#127916; Finish', function () { runJob(); show(S.view); }); fb.id = 'msJobGo'; jr.appendChild(fb); }
          body.appendChild(jr); paintJob();
        }
        if (!ms.length && !J) { body.appendChild(el('p', 'mstip', 'No movies yet. Follow the steps to make your first one!')); return; }
        ms.forEach(function (m) {
          var r = el('div', 'msmovie'), im = el('img'); if (m.thumb) im.src = m.thumb; r.appendChild(im); r.dataset.movie = m.id;
          r.appendChild(el('b', null, esc(m.name) + '<br><small>' + fmt(m.dur) + ' \u00b7 ' + new Date(m.made).toLocaleDateString() + '</small>'));
          r.appendChild(btn('msb go', '&#9654; Watch', function () { watch(m); }));
          if (m.proj) { var eb = btn('msb on msedit', '&#9999;&#65039; Change it', function () { editMovie(m); }); eb.setAttribute('aria-label', 'Change ' + m.name); r.appendChild(eb); }
          r.appendChild(btn('msb msphotos', '&#128248; Save to Photos', function () { saveToPhone(m); }));
          r.appendChild(btn('msb red msdel', '&#128465;', function () { ask('Delete "' + m.name + '"?', 'Yes, delete', function () { files.del(m.id).then(function () { var f = CT.msFlow(proj); if (f.movie === m.id) { delete f.movie; delete f.sig; } if (proj.from === m.id) delete proj.from; save(); gc(); show(S.view === 'lib' ? 'lib' : f.movie ? 'watch' : 'make'); }); }); }));
          body.appendChild(r);
        });
        spaceNote(body);
      });
    }
    function watch(m) {
      GD.hush();
      var d = el('div', 'msdlg'), box = el('div'); box.style.cssText = 'background:#000;padding:8px;max-width:92vw';
      var v = el('video'); v.controls = true; v.playsInline = true; v.setAttribute('playsinline', ''); v.style.cssText = 'max-width:88vw;max-height:70vh'; v.src = URL.createObjectURL(m.blob);
      box.appendChild(v); var r = el('div', 'msrow'); r.style.marginTop = '8px'; r.appendChild(btn('msb', '&#10005; Close', function () { Mpause(v); URL.revokeObjectURL(v.src); d.remove(); })); box.appendChild(r);
      d.appendChild(box); doc.body.appendChild(d); Mplay(v).catch(function () {});
    }

    // ---- open and close the studio ----
    // again: a screen follows (after filming). stay: she came from somewhere else in town, so leaving puts her back there.
    function openStudio(again, stay) {
      if (S.open || S.theater) return;
      S.stay = !!stay; S.open = true; S.held = true; P.classList.remove('hidden');
      if (opts.cover) opts.cover(true);
      if (!again) {     // back to the step she was on
        var f = CT.msFlow(proj); S.sel = f.sel || S.sel; show(CT.msResume(proj));
        if (S.view !== 'film' && !GD.busy()) msg('Welcome back! You are on step ' + (CT.msStepNum(S.view) + 1) + ': ' + CT.MS_STEPS[CT.msStepNum(S.view)].name + '.', false);
      }
      if (opts.emit) opts.emit({ type: 'studio_open' });
    }
    function stepOut(which) {
      var me = opts.me && opts.me(); if (!me) return;
      var o = CT.msDoorPoint(which, true), w = CT.westById(which === 'theater' ? THEATER_ID : STUDIO_ID);
      me.x = o.x; me.z = o.z; me.yaw = w.face; if (opts.snap) opts.snap();
    }
    function closeStudio() {
      if (!S.open) return;
      stopPreview(); stopVoiceRoom(); if (S.making) S.making.stop(); if (S.sample) S.sample();
      S.open = false; P.classList.add('hidden'); if (!S.stay) stepOut('studio'); S.stay = false; GD.hush(); GD.tick();
      if (opts.cover) opts.cover(false);
      if (opts.emit) opts.emit({ type: 'studio_close' });
    }
    CT.msOpen = openStudio; CT.msClose = closeStudio; CT.msShow = show; CT.msProject = function () { return proj; };

    // ---- the theater: its own little 3D room, drawn instead of the town while it is open ----
    var T = { scene: null, screen: null, video: null, tex: null, curtL: null, curtR: null, hemi: null, spot: null, open: 0, want: 0, light: 1, playing: null };
    var TH = el('div'); TH.id = 'msTheater'; TH.className = 'hidden'; doc.body.appendChild(TH);
    function makeTheater() {
      var sc = new B.Scene(engine), C3 = B.Color3;
      if (B.EngineStore && 'LastCreatedScene' in B.EngineStore) try { B.EngineStore._LastCreatedScene = R.scene; } catch (e) { /* ignore */ }
      sc.clearColor = new B.Color4(0.05, 0.03, 0.08, 1); sc.skipPointerMovePicking = true;
      var cam = new B.UniversalCamera('msCam', new B.Vector3(0, 4.3, 12.5), sc); cam.setTarget(new B.Vector3(0, 4.9, -9)); cam.inputs.clear(); cam.fov = 0.9; cam.minZ = 0.1;
      var hemi = T.hemi = new B.HemisphericLight('msHemi', new B.Vector3(0, 1, 0.3), sc); hemi.intensity = 0.9; hemi.groundColor = new C3(0.3, 0.2, 0.3); hemi.specular = new C3(0, 0, 0);
      function mat(c, em) { var m = new B.StandardMaterial('msm', sc); m.diffuseColor = C3.FromHexString(c); m.specularColor = new C3(0, 0, 0); if (em) m.emissiveColor = C3.FromHexString(c).scale(em); return m; }
      function box(w, h, d, x, y, z, m) { var b = B.MeshBuilder.CreateBox('msb', { width: w, height: h, depth: d }, sc); b.position.set(x, y, z); b.material = m; b.isPickable = false; return b; }
      var wall = mat('#5a2a4a'), floor = mat('#3a2440'), red = mat('#c8414f'), gold = mat('#f7cf3b', 0.3), seat = mat('#b8323f', 0.18), dark = mat('#22161f');
      box(30, 0.2, 30, 0, -0.1, 0, floor); box(30, 12, 0.4, 0, 6, -10, wall); box(0.4, 12, 30, -12, 6, 0, wall); box(0.4, 12, 30, 12, 6, 0, wall); box(30, 0.4, 30, 0, 12, 0, dark);
      box(17.4, 10.2, 0.2, 0, 5.6, -9.7, gold);                                                  // the gold frame
      var scr = T.screen = B.MeshBuilder.CreatePlane('msScreen', { width: 16, height: 9 }, sc); scr.position.set(0, 5.6, -9.55); scr.rotation.y = Math.PI;
      var sm = T.sm = new B.StandardMaterial('msScreenM', sc); sm.diffuseColor = new C3(0, 0, 0); sm.specularColor = new C3(0, 0, 0); sm.emissiveColor = new C3(0.85, 0.85, 0.9); sm.disableLighting = true; scr.material = sm;
      T.curtL = box(8.4, 10, 0.3, -4.2, 5.6, -9.2, red); T.curtR = box(8.4, 10, 0.3, 4.2, 5.6, -9.2, red);
      for (var f = 0; f < 6; f++) { box(0.3, 10, 0.5, -8 + f * 1.5, 5.6, -9.05, red).parent = T.curtL; }
      T.curtL.getChildMeshes().forEach(function (m) { m.position.x -= -4.2; m.position.z -= -9.2; m.position.y -= 5.6; });
      box(18, 1, 1, 0, 11, -9, red);                                                             // the top of the curtain
      for (var row = 0; row < 3; row++) for (var k = 0; k < 7; k++) {                             // rows of seats, going up
        var x = -6.6 + k * 2.2, z = 3 + row * 2.6, y = row * 0.5;
        box(1.8, 0.5, 1.6, x, 0.75 + y, z, seat); box(1.8, 1.6, 0.3, x, 1.5 + y, z + 0.8, seat);
        if (row) box(15.8, y, 2.6, 0, y / 2, z, floor);
      }
      // a popcorn stand on the side: a striped box and popcorn
      var pc = mat('#fff3c4', 0.2), wh = mat('#ffffff');
      for (var s2 = 0; s2 < 5; s2++) box(0.36, 1.6, 1.4, 9.2 + s2 * 0.36, 0.8, 4, s2 % 2 ? wh : red);
      for (var q = 0; q < 10; q++) { var b2 = B.MeshBuilder.CreateSphere('msp', { diameter: 0.45, segments: 4 }, sc); b2.position.set(9.4 + (q % 4) * 0.35, 1.75 + Math.floor(q / 4) * 0.2, 3.6 + (q % 3) * 0.35); b2.material = pc; }
      for (var l = 0; l < 8; l++) { var bulb = B.MeshBuilder.CreateSphere('msl', { diameter: 0.3, segments: 4 }, sc); bulb.position.set(-11.6, 2 + l * 1.2, 6 - l * 1.6); bulb.material = gold; var b3 = bulb.clone('msl2'); b3.position.x = 11.6; }
      T.scene = sc;
    }
    function picker() {
      var pk = $('msPick'); if (!pk) return;
      pk.innerHTML = '<div class="mstip" style="align-self:center">Loading...</div>';
      listMovies().then(function (ms) {
        pk.innerHTML = '';
        S.movies = ms.map(function (m) { return { id: m.id, name: m.name, dur: m.dur, type: m.mime }; });
        if (!ms.length) { pk.appendChild(el('div', 'mstip', 'No movies yet! Make one at the Movie Studio next door.')); return; }
        ms.forEach(function (m) {
          var b = btn('', (m.thumb ? '<img src="' + m.thumb + '">' : '<img>') + esc(m.name) + ' \u00b7 ' + fmt(m.dur), function () { playInTheater(m); });
          b.dataset.movie = m.id; pk.appendChild(b);
        });
      });
    }
    function playInTheater(m) {
      stopTheaterMovie();
      var v = T.video = el('video'); v.playsInline = true; v.setAttribute('playsinline', ''); v.preload = 'auto'; v.className = 'hidden'; doc.body.appendChild(v);
      v.src = URL.createObjectURL(m.blob);
      try {     // autoPlay: Babylon's VideoTexture pauses its video on 'playing' when it is made without autoPlay
        T.tex = new B.VideoTexture('msVid', v, T.scene, false, false, B.Texture.TRILINEAR_SAMPLINGMODE, { autoPlay: true, autoUpdateTexture: true, loop: false, muted: false });
        T.sm.emissiveTexture = T.tex; T.sm.emissiveColor = new B.Color3(0, 0, 0);     // emissive color adds to the texture: black, so the picture shows
      } catch (e) { S.err = 'videotexture: ' + e; }
      Mplay(v).catch(function () { v.muted = true; Mplay(v).catch(function () {}); msg('Tap the screen to hear it.', false); });     // still inside her tap (iPad needs that)
      T.want = 1; T.playing = { id: m.id, name: m.name };
      $('msPick').classList.add('hidden'); $('msTStop').classList.remove('hidden');
      v.onended = function () { T.want = 0; T.playing = null; $('msPick').classList.remove('hidden'); $('msTStop').classList.add('hidden'); msg('The End! Pick another movie.'); };
      msg('Lights down... the movie begins!', true);
    }
    function stopTheaterMovie() {
      if (T.video) { Mpause(T.video); URL.revokeObjectURL(T.video.src); T.video.remove(); T.video = null; }
      if (T.tex) { try { T.tex.dispose(); } catch (e) { /* ok */ } T.tex = null; if (T.sm) { T.sm.emissiveTexture = null; T.sm.emissiveColor = new B.Color3(0.85, 0.85, 0.9); } }
      T.want = 0; T.playing = null;
      var pk = $('msPick'); if (pk) pk.classList.remove('hidden'); var sb = $('msTStop'); if (sb) sb.classList.add('hidden');
    }
    function hud(on) { var h = $('hud'); if (h) h.style.visibility = on ? '' : 'hidden'; }
    function openTheater() {
      if (S.theater || S.open) return;
      if (!T.scene) makeTheater();
      S.theater = true; S.held = true; T.open = 0; T.want = 0; T.light = 1; hud(false);
      if (opts.cover) opts.cover(true);
      TH.innerHTML = ''; TH.classList.remove('hidden');
      var t = el('div', 'mstop');
      t.appendChild(btn('msb ghost', '&#10005; Leave', closeTheater)); t.appendChild(el('h2', null, 'Movie Theater'));
      var sb = btn('msb red hidden', '&#9632; Stop the movie', stopTheaterMovie); sb.id = 'msTStop'; t.appendChild(sb);
      t.appendChild(btn('msb purple', '&#128266;', function () { GD.speak('Pick one of your movies at the bottom. The lights go down and it plays on the big screen!'); }));
      TH.appendChild(t);
      var pk = el('div'); pk.id = 'msPick'; TH.appendChild(pk);
      TH.addEventListener('click', function () { if (T.video && T.video.muted) { T.video.muted = false; Mplay(T.video).catch(function () {}); } });
      picker();
      if (opts.emit) opts.emit({ type: 'theater_open' });
    }
    function closeTheater() {
      if (!S.theater) return;
      stopTheaterMovie(); S.theater = false; TH.classList.add('hidden'); hud(true); stepOut('theater');
      if (opts.cover) opts.cover(false);
      if (opts.emit) opts.emit({ type: 'theater_close' });
    }
    CT.msOpenTheater = openTheater; CT.msCloseTheater = closeTheater; CT.msTheaterPlay = playInTheater;
    function theaterFrame(dt) {
      T.open += (T.want - T.open) * Math.min(1, dt * 1.5); T.light += ((T.want ? 0.12 : 0.9) - T.light) * Math.min(1, dt * 1.2);
      T.curtL.position.x = -4.2 - T.open * 8.6; T.curtR.position.x = 4.2 + T.open * 8.6;
      T.hemi.intensity = T.light;
      T.scene.render();
    }

    // ---- the town's frame: the theater draws its own room; the studio screen covers the town, so the town rests ----
    var baseFrame = R.frame, lastT = 0;
    R.frame = function (dt, p, list, c) {
      if (S.theater && T.scene) { theaterFrame(dt || 0.016); return; }
      if (S.open && !S.rec) return;
      return baseFrame.call(R, dt, p, list, c);
    };
    G.addEventListener('keydown', function (e) {
      if (!S.open && !S.theater) return;
      if (e.code === 'Escape') { e.stopImmediatePropagation(); var d = doc.querySelector('.msdlg'); if (d) d.remove(); else if (S.theater) closeTheater(); else if (S.view === 'lib') show(CT.msFlow(proj).step); else if (CT.msBackStep(proj)) show(CT.msFlow(proj).step); else closeStudio(); }
      else if (S.open && ['clips', 'edit', 'music'].indexOf(S.view) >= 0 && (e.ctrlKey || e.metaKey) && e.code === 'KeyZ') { if (CT.msUndo(proj)) { save(); show(S.view); } }
    }, true);
    G.addEventListener('popstate', function () {     // the tablet's Back button
      if (!S.open && !S.theater) return;
      if (S.theater) closeTheater(); else closeStudio();
      setTimeout(function () { var m = doc.getElementById('menuPanel'); if (m && !m.classList.contains('hidden')) { var x = m.querySelector('.xbtn.close'); if (x) x.click(); } }, 0);
    });
    // ---- the doors: walk in to open (again only after stepping away) ----
    CT.kitOn('tick', function () {
      if (S.open || S.theater || S.rec || (CT.pvBusy && CT.pvBusy())) return;
      var me = opts.me && opts.me(); if (!me) return;
      var at = CT.msAtDoor(me.x, me.z);
      if (!at) { S.held = false; return; }
      if (!S.held && (!opts.playing || opts.playing()) && !(CT.vehBusy && CT.vehBusy()) && !(CT.bbSession && CT.bbSession.open)) { if (at === 'studio') openStudio(); else openTheater(); }
    });
    CT.kitOn('reset', function () { if (S.rec) { S.rec.cancel = true; stopTownRec(); } closeStudio(); closeTheater(); });
    CT.msStats = function () {
      var fl = CT.msFlow(proj);
      return { open: S.open, view: S.view, step: fl.step, steps: CT.MS_STEPS.map(function (q) { return CT.msStepState(proj, q.id); }), ready: CT.msStepReady(proj, fl.step), guide: GD.stats(), theater: S.theater, rec: S.rec ? { t: S.rec.t, paused: S.rec.paused } : null, clips: proj.clips.map(function (c) { return { kind: c.kind, in: c.in, out: c.out, audio: c.audio, voice: !!c.voice, stk: (c.stk || []).length, text: c.text, fx: CT.msFxIn(c).length }; }), heard: S.heard || 0, lastLoud: S.lastLoud, job: S.job ? { state: S.job.state, k: Math.round((S.job.k || 0) * 100) / 100, replace: S.job.replace || null, tries: S.job.tries || 0 } : null, from: proj.from || null, space: S.space || null,
        takes: Object.keys(proj.takes).reduce(function (s, k) { return s + proj.takes[k].length; }, 0), music: proj.music, undo: proj.undo.length, total: CT.msTimeline(proj).total,
        mime: mime, amime: amime, last: S.last, lastMovie: S.lastMovie || null, movies: S.movies, playing: T.playing, curtain: Math.round(T.open * 100) / 100, light: Math.round(T.light * 100) / 100, tex: !!T.tex, err: S.err, busy: S.busy,
        video: T.video ? { paused: T.video.paused, ready: T.video.readyState, t: T.video.currentTime, error: T.video.error ? T.video.error.code : 0, muted: T.video.muted } : null };
    };
  });

  if (typeof module !== 'undefined' && module.exports) module.exports = CT;
})(typeof globalThis !== 'undefined' ? globalThis : this);
