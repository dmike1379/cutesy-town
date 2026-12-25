/* Cutesy Town - snow.js (the Snow Place opens, with the snowman quest)
   What it holds:
     1. the Snow Place in color (CT.OPEN_SHAPES.snow): snowy ground, the wooden cabin, pine trees with snowy tips, the
        skating rink, the big sled hill and the little one, a red sled at the bottom of the hill (look only for now), and
        the sign "Open!". The blank snowman is drawn on the page (section 5), so his parts can fly onto him.
     2. the quest as DATA: his 9 parts (hat, scarf, carrot nose, 2 coal eyes, buttons, 2 stick arms, mittens), where each
        one hides (Snow Place and the nearby town, never the robber's spots: he hides inside the Bank), and the picture
        clue for each spot (CT.ASK_PICS.snow_<spot>), one at a time, read aloud with the tablet's own voice.
     3. the quest's steps (no drawing): start, the next clue, found, done. A part counts once; the order is fixed.
     4. saving: on this tablet for her account (localStorage cutesy_snow_<uid>) and, if the database allows it, online at
        cutesy/snow/<uid> = { s: 1 started, f: found parts (bits), a: when he came to life }. If the database says no
        (its rule is not published yet), the tablet copy is used and nothing shows as an error.
     5. on the page (CT.kitOn attach): the snowman and his parts, Juniper the helper, gentle snow at the Snow Place,
        the parts flying on, the short cut scene when he is whole (blinks, waves, a little dance, says hi; Skip button),
        and afterwards he waves whenever she walks by.
   No credits (the snowman quest pays nothing). Sections 1-4 load in Node for the checks. */
(function (G) {
  'use strict';
  var CT = G.CT = G.CT || (typeof require === 'function' ? require('./core.js') : {});
  if (!CT.KIT && typeof require === 'function') require('./placekit.js');
  var K = CT.KIT;

  // ---------- 1. the Snow Place, open ----------
  var place = CT.placeById('snow');
  place.open = true;
  CT.JOBS.forEach(function (j) { if (j.id === 'snowman') j.state = 'live'; });     // pays 0, no stamp: not one of the paying jobs
  CT.OPEN_COLORS.snow = { wall: '#c98a55', roof: '#c0504d', trim: '#ffffff', dark: '#4a3f52', door: '#7a4a2a', sign: '#fffdf5',
    wood: '#9a6238', leaf: '#2f8a4f', snow: '#f7fbff', ground: '#eef4fb', ice: '#bfe3f7', sled: '#e2574c', tent2: '#c0504d' };
  CT.SNOWMAN_AT = { x: -4.6, z: -1 };                   // drawing coordinates (the spot of the old blank snowman)
  CT.SNOW_HELPER = { x: -7.4, z: 1.2, talk: 3.0 };       // Juniper, by the cabin
  CT.OPEN_SHAPES.snow = function () {
    var P = [], cols = [];
    P.push(K.box(39, 0.05, 39, 0, 0.035, 0, 'ground'));                                        // snowy ground over the square
    var cx = -10, cz = -6, w = 6, h = 6.5, d = 6, f = cz + d / 2 + 0.06;
    P.push(K.box(w, h, d, cx, h / 2, cz, 'wood'), K.prism(w + 0.8, 4, d + 0.8, cx, h, cz, 'roof'), K.prism(w + 1.0, 0.5, d + 1.0, cx, h + 3.55, cz, 'snow'));
    P.push(K.round(1.3, cx, 8.2, f + 0.05), K.win(1.4, 1.4, cx - 1.7, 3.6, f), K.win(1.4, 1.4, cx + 1.7, 3.6, f), K.door(1.3, 2.4, cx, f));
    P.push(K.text('Snow Place', 3.6, 0.7, cx, 5.4, f + 0.02));
    cols.push([cx, cz, w, d]);
    // the skating rink (ice) with its ring, the big sled and ski hill, the little hill
    P.push(K.cyl(0.08, 10, 28, 3, 0.07, 6, 'ice'), { k: 'ring', d: 10.2, t: 0.35, x: 3, y: 0.14, z: 6 });
    P.push(K.ball(18, 10, 0, -9, 'snow', 1, 0.75, 1), K.ball(8, 13, 0, 5, 'snow', 1, 0.6, 1));
    cols.push([10, -9, 13, 13], [13, 5, 5.2, 5.2]);
    // a red sled at the bottom of the big hill (look only for now)
    P.push(K.box(1.0, 0.12, 2.0, 7.6, 0.35, 1.4, 'sled'), K.box(0.08, 0.1, 2.3, 7.2, 0.12, 1.4, 'dark'), K.box(0.08, 0.1, 2.3, 8.0, 0.12, 1.4, 'dark'));
    P.push(K.box(0.08, 0.3, 0.08, 7.2, 0.22, 0.6, 'dark'), K.box(0.08, 0.3, 0.08, 8.0, 0.22, 0.6, 'dark'), K.box(0.08, 0.3, 0.08, 7.2, 0.22, 2.2, 'dark'), K.box(0.08, 0.3, 0.08, 8.0, 0.22, 2.2, 'dark'));
    P.push(K.box(1.0, 0.35, 0.1, 7.6, 0.55, 2.4, 'sled'));
    cols.push([7.6, 1.4, 1.1, 2.2]);
    // pine trees with snowy tips, at the back and the sides
    [[-17, -16, 1.3], [-13.5, -17, 1.0], [-17.5, -2, 1.1], [-16, 12, 1.4], [17, 16, 1.2], [-11.5, 16.5, 0.9], [18, -17.5, 1.1]].forEach(function (t) { K.pine(P, cols, t[0], t[1], t[2], true); });
    return { parts: P, cols: cols, front: 10 };
  };

  // ---------- 2. the snowman's parts and where they hide ----------
  // Each spot is a place id + drawing coordinates in that place (or 'center' + world coordinates), with the words of its
  // clue (9-year-old reading level). The checks make sure every spot is reachable and not inside a wall.
  CT.SNOW_PARTS = [
    { id: 'hat',     name: 'hat',          spot: 'cabin',   icon: '\u{1F3A9}' },
    { id: 'scarf',   name: 'scarf',        spot: 'rink',    icon: '\u{1F9E3}' },
    { id: 'nose',    name: 'carrot nose',  spot: 'hill',    icon: '\u{1F955}' },
    { id: 'eye1',    name: 'coal eye',     spot: 'pine',    icon: '\u26AB' },
    { id: 'eye2',    name: 'other coal eye', spot: 'sled',  icon: '\u26AB' },
    { id: 'buttons', name: 'buttons',      spot: 'sign',    icon: '\u{1F518}' },
    { id: 'arm1',    name: 'stick arm',    spot: 'gazebo',  icon: '\u{1F962}' },
    { id: 'arm2',    name: 'other stick arm', spot: 'music', icon: '\u{1F962}' },
    { id: 'mittens', name: 'mittens',      spot: 'house',   icon: '\u{1F9E4}' }
  ];
  CT.SNOW_SPOTS = {
    cabin:  { place: 'snow', x: -10, z: -10.6, words: 'Look behind the wooden cabin.' },
    rink:   { place: 'snow', x: -2.9, z: 6.4, words: 'Look at the edge of the skating rink.' },
    hill:   { place: 'snow', x: 9.3, z: 5.2, words: 'Look next to the little snow hill.' },
    pine:   { place: 'snow', x: -14.6, z: 10.8, words: 'Look under the big pine tree.' },
    sled:   { place: 'snow', x: 7.6, z: 3.5, words: 'Look next to the red sled.' },
    sign:   { place: 'snow', x: 3.8, z: 14.6, words: 'Look by the Snow Place sign.' },
    gazebo: { place: 'center', x: 0, z: -6.4, words: 'Look behind the gazebo in the Town Center.' },
    music:  { place: 'music', x: 3.9, z: 7.6, words: 'Look by the Music School sign.' },
    house:  { place: 'house', x: 3.2, z: 3.4, words: 'Look under the window of Your House, by the Your House sign.' }   // right under the lower window, next to the sign (was 3.6, 5.2: out in the open, tiny, hard to see)
  };
  CT.SNOW_FIND = 1.9;          // walk this close to a part to pick it up
  CT.snowSpotWorld = function (id) {
    var s = CT.SNOW_SPOTS[id];
    return s.place === 'center' ? { x: s.x, z: s.z } : CT.kitWorld(s.place, s.x, s.z);
  };
  CT.snowClueText = function (i) {
    var p = CT.SNOW_PARTS[i]; if (!p) return '';
    return 'Find his ' + p.name + '! ' + CT.SNOW_SPOTS[p.spot].words;
  };

  // ---------- 3. the quest's steps ----------
  // st = { s: 0/1 started, f: bits of found parts, a: 0 or when he came to life }
  CT.SNOW_ALL = (1 << CT.SNOW_PARTS.length) - 1;
  CT.snowNew = function () { return { s: 0, f: 0, a: 0 }; };
  CT.snowClean = function (v) {
    var st = CT.snowNew();
    if (v && typeof v === 'object') {
      st.s = v.s ? 1 : 0;
      st.f = (+v.f || 0) & CT.SNOW_ALL;
      st.a = +v.a > 0 ? Math.floor(+v.a) : 0;
      if (st.f) st.s = 1;
      if (st.a && st.f !== CT.SNOW_ALL) st.a = 0;
    }
    return st;
  };
  CT.snowMerge = function (a, b) {     // two copies (the tablet's and the online one): keep everything either found
    a = CT.snowClean(a); b = CT.snowClean(b);
    var m = { s: a.s || b.s ? 1 : 0, f: a.f | b.f, a: Math.max(a.a, b.a) };
    return CT.snowClean(m);
  };
  CT.snowNext = function (st) { for (var i = 0; i < CT.SNOW_PARTS.length; i++) if (!(st.f & (1 << i))) return i; return -1; };
  CT.snowCount = function (st) { var n = 0; for (var i = 0; i < CT.SNOW_PARTS.length; i++) if (st.f & (1 << i)) n++; return n; };
  CT.snowWhole = function (st) { return st.f === CT.SNOW_ALL; };
  // walking at (x, z) outside: is the current part right here? returns its index, or -1
  CT.snowCheck = function (st, x, z) {
    if (!st.s) return -1;
    var i = CT.snowNext(st); if (i < 0) return -1;
    var w = CT.snowSpotWorld(CT.SNOW_PARTS[i].spot);
    return CT.dist(x, z, w.x, w.z) < CT.SNOW_FIND ? i : -1;
  };
  CT.snowFound = function (st, i) { if (i !== CT.snowNext(st)) return false; st.f |= (1 << i); st.s = 1; return true; };

  // ---------- 4. saving ----------
  CT.SNOW_PATH = 'cutesy/snow';
  CT.snowLoad = function (db, uid, store) {
    var local = null;
    try { local = JSON.parse((store && store.getItem('cutesy_snow_' + uid)) || 'null'); } catch (e) { /* ignore */ }
    if (!db || !uid) return Promise.resolve({ st: CT.snowClean(local), online: false });
    return db.ref(CT.SNOW_PATH + '/' + uid).once('value').then(function (sn) { return { st: CT.snowMerge(local, sn.val()), online: true }; },
      function () { return { st: CT.snowClean(local), online: false }; });
  };
  CT.snowSave = function (db, uid, store, st) {
    try { if (store) store.setItem('cutesy_snow_' + uid, JSON.stringify(st)); } catch (e) { /* ignore */ }
    if (!db || !uid) return Promise.resolve(false);
    var v = { s: st.s, f: st.f }; if (st.a) v.a = st.a;
    return db.ref(CT.SNOW_PATH + '/' + uid).set(v).then(function () { return true; }, function () { return false; });
  };

  // ---------- the clue pictures (drawn here, 280 x 160): the place to look, with a sparkle where the part hides ----------
  function sky(g, W, H, top) {
    var gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, top || '#bfe0fb'); gr.addColorStop(1, '#eaf5ff');
    g.fillStyle = gr; g.fillRect(0, 0, W, H);
    g.fillStyle = '#f7fbff'; g.fillRect(0, H * 0.7, W, H * 0.3);
  }
  function pineAt(g, x, y, h) {
    g.fillStyle = '#7a4a2a'; g.fillRect(x - h * 0.05, y - h * 0.15, h * 0.1, h * 0.15);
    for (var i = 0; i < 3; i++) { var w = h * (0.7 - i * 0.18), yy = y - h * 0.12 - i * h * 0.26; g.fillStyle = '#2f8a4f'; g.beginPath(); g.moveTo(x, yy - h * 0.36); g.lineTo(x - w / 2, yy); g.lineTo(x + w / 2, yy); g.closePath(); g.fill(); }
    g.fillStyle = '#ffffff'; g.beginPath(); g.moveTo(x, y - h * 0.98); g.lineTo(x - h * 0.08, y - h * 0.84); g.lineTo(x + h * 0.08, y - h * 0.84); g.closePath(); g.fill();
  }
  function cabin(g, x, y, s) {
    g.fillStyle = '#9a6238'; g.fillRect(x - 40 * s, y - 60 * s, 80 * s, 60 * s);
    g.fillStyle = '#c0504d'; g.beginPath(); g.moveTo(x - 50 * s, y - 58 * s); g.lineTo(x, y - 100 * s); g.lineTo(x + 50 * s, y - 58 * s); g.closePath(); g.fill();
    g.fillStyle = '#7a4a2a'; g.fillRect(x - 10 * s, y - 30 * s, 20 * s, 30 * s);
    g.fillStyle = '#bfe3f7'; g.fillRect(x - 32 * s, y - 45 * s, 14 * s, 14 * s); g.fillRect(x + 18 * s, y - 45 * s, 14 * s, 14 * s);
  }
  function sparkle(g, x, y, icon) {
    g.fillStyle = 'rgba(255,230,120,0.55)'; g.beginPath(); g.arc(x, y, 22, 0, 6.2832); g.fill();
    g.strokeStyle = '#f2b51e'; g.lineWidth = 3;
    for (var i = 0; i < 8; i++) { var a = i * 0.785; g.beginPath(); g.moveTo(x + Math.cos(a) * 24, y + Math.sin(a) * 24); g.lineTo(x + Math.cos(a) * 32, y + Math.sin(a) * 32); g.stroke(); }
    g.font = '28px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#000'; g.fillText(icon || '\u2728', x, y + 1);
  }
  function arrow(g, x, y) { g.fillStyle = '#e2574c'; g.beginPath(); g.moveTo(x, y); g.lineTo(x - 10, y - 16); g.lineTo(x + 10, y - 16); g.closePath(); g.fill(); g.fillRect(x - 3, y - 34, 6, 20); }
  var DRAW = {
    cabin: function (g, W, H, ic) { sky(g, W, H); cabin(g, W * 0.45, H * 0.78, 1.1); pineAt(g, W * 0.12, H * 0.8, 90); sparkle(g, W * 0.75, H * 0.62, ic); g.fillStyle = '#5a4a52'; g.font = 'bold 14px sans-serif'; g.textAlign = 'center'; g.fillText('behind', W * 0.75, H * 0.92); },
    rink: function (g, W, H, ic) { sky(g, W, H); g.fillStyle = '#bfe3f7'; g.beginPath(); g.ellipse(W * 0.55, H * 0.82, 100, 22, 0, 0, 6.2832); g.fill(); g.strokeStyle = '#ffffff'; g.lineWidth = 6; g.stroke(); sparkle(g, W * 0.16, H * 0.74, ic); },
    hill: function (g, W, H, ic) { sky(g, W, H); g.fillStyle = '#ffffff'; g.beginPath(); g.ellipse(W * 0.62, H * 0.8, 80, 44, 0, Math.PI, 0); g.fill(); g.strokeStyle = '#d6e4f0'; g.lineWidth = 3; g.stroke(); sparkle(g, W * 0.28, H * 0.72, ic); },
    pine: function (g, W, H, ic) { sky(g, W, H); pineAt(g, W * 0.5, H * 0.86, 130); sparkle(g, W * 0.66, H * 0.78, ic); },
    sled: function (g, W, H, ic) { sky(g, W, H); g.fillStyle = '#e2574c'; g.fillRect(W * 0.3, H * 0.7, 90, 16); g.fillStyle = '#4a3f52'; g.fillRect(W * 0.28, H * 0.82, 100, 5); g.fillRect(W * 0.34, H * 0.76, 5, 12); g.fillRect(W * 0.58, H * 0.76, 5, 12); sparkle(g, W * 0.8, H * 0.7, ic); },
    sign: function (g, W, H, ic) { sky(g, W, H); g.fillStyle = '#7a4a2a'; g.fillRect(W * 0.48, H * 0.45, 8, 70); g.fillStyle = '#c0504d'; g.fillRect(W * 0.3, H * 0.22, 120, 52); g.fillStyle = '#fff7e0'; g.fillRect(W * 0.32, H * 0.25, 112, 44); g.fillStyle = '#5a4a3a'; g.font = 'bold 15px sans-serif'; g.textAlign = 'center'; g.fillText('Snow Place', W * 0.52, H * 0.36); g.fillText('Open!', W * 0.52, H * 0.48); sparkle(g, W * 0.24, H * 0.78, ic); },
    gazebo: function (g, W, H, ic) { sky(g, W, H, '#cfe6f7'); g.fillStyle = '#e6ddca'; g.fillRect(0, H * 0.7, W, H * 0.3); g.fillStyle = '#ffffff'; g.fillRect(W * 0.3, H * 0.42, 6, 60); g.fillRect(W * 0.66, H * 0.42, 6, 60); g.fillRect(W * 0.48, H * 0.42, 6, 60); g.fillStyle = '#8c8e95'; g.beginPath(); g.moveTo(W * 0.24, H * 0.44); g.lineTo(W * 0.5, H * 0.12); g.lineTo(W * 0.78, H * 0.44); g.closePath(); g.fill(); g.fillStyle = '#d9d4c8'; g.fillRect(W * 0.26, H * 0.8, W * 0.5, 8); sparkle(g, W * 0.5, H * 0.66, ic); g.fillStyle = '#5a4a52'; g.font = 'bold 14px sans-serif'; g.textAlign = 'center'; g.fillText('behind', W * 0.5, H * 0.95); },
    music: function (g, W, H, ic) { sky(g, W, H, '#d9cdf2'); g.fillStyle = '#c9b8e8'; g.fillRect(W * 0.05, H * 0.3, 120, 80); g.fillStyle = '#8b6fc0'; g.beginPath(); g.moveTo(W * 0.02, H * 0.32); g.lineTo(W * 0.26, H * 0.08); g.lineTo(W * 0.5, H * 0.32); g.closePath(); g.fill(); g.fillStyle = '#7a4a2a'; g.fillRect(W * 0.7, H * 0.45, 8, 60); g.fillStyle = '#8b6fc0'; g.fillRect(W * 0.58, H * 0.25, 80, 40); g.fillStyle = '#ffffff'; g.font = 'bold 22px sans-serif'; g.textAlign = 'center'; g.fillText('\u266A\u266B', W * 0.72, H * 0.38); sparkle(g, W * 0.86, H * 0.78, ic); },
    house: function (g, W, H, ic) { sky(g, W, H); g.fillStyle = '#f3e6c8'; g.fillRect(W * 0.2, H * 0.35, 150, 80); g.fillStyle = '#c98a55'; g.beginPath(); g.moveTo(W * 0.16, H * 0.37); g.lineTo(W * 0.47, H * 0.08); g.lineTo(W * 0.78, H * 0.37); g.closePath(); g.fill(); g.fillStyle = '#7a4a2a'; g.fillRect(W * 0.44, H * 0.58, 22, 44); g.fillStyle = '#bfe3f7'; g.fillRect(W * 0.6, H * 0.47, 26, 22); arrow(g, W * 0.65, H * 0.45); sparkle(g, W * 0.65, H * 0.9, ic); }
  };
  CT.ASK_PICS = CT.ASK_PICS || {};
  CT.SNOW_PARTS.forEach(function (p) { CT.ASK_PICS['snow_' + p.id] = function (g, W, H) { DRAW[p.spot](g, W, H, p.icon); }; });
  // the helper's question picture: a blank snowman (just 3 snowballs) waiting for his parts
  CT.ASK_PICS.snow_blank = function (g, W, H) {
    sky(g, W, H);
    g.fillStyle = '#ffffff'; g.strokeStyle = '#c8d8e8'; g.lineWidth = 2;
    [[0.5, 0.78, 30], [0.5, 0.52, 22], [0.5, 0.32, 16]].forEach(function (b) { g.beginPath(); g.arc(W * b[0], H * b[1], b[2], 0, 6.2832); g.fill(); g.stroke(); });
    g.font = 'bold 30px sans-serif'; g.fillStyle = '#7a5a8a'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('?', W * 0.72, H * 0.3); g.fillText('?', W * 0.28, H * 0.42);
  };
  CT.NPC_NAMES = CT.NPC_NAMES || {};
  CT.NPC_NAMES.juniper = 'Juniper'; CT.NPC_NAMES.snowclue = 'Snowman clue'; CT.NPC_NAMES.flurry = 'Flurry the snowman';
  CT.SNOW_HELPER_LOOK = { skin: '#f6caa0', eyes: 'happy', eyeColor: '#3b82f6', facePaint: 'blush', hair: 'braids', hairColor: '#b23a1e', hat: 'beanie', hatColor: '#3b82f6',
    outfit: 'parka', outfitColor: '#e75ea8', pantsColor: '#2e3a52', backpack: 'none', packColor: '#5cb85c', scarf: 'scarf', scarfColor: '#f2c12e', boots: 'fuzzy', bootsColor: '#f4f1e8', glasses: 'none', emote: 'wave' };
  CT.SNOW_TEXT = {
    hello: 'Hi! I\'m Juniper. Our snowman has no hat, no face and no arms! Will you help me find his parts? I will give you one clue at a time.',
    yes: 'Yay! Here is your first clue. Tap the clue button any time to hear it again.',
    later: 'Okay! Come back when you want to help.',
    more: 'You are doing great! Keep following the clues.',
    alive: 'Look at him! You built him, and now he is alive! He will stay in town and wave to you.',
    hi: 'Hi there! Thank you for building me! I\'m Flurry. I will wave every time you walk by!'
  };
  CT.SNOW_ASK = [{ id: 'yes', face: '\u26C4', word: 'Yes, let\'s build him!' }, { id: 'later', face: '\u{1F44B}', word: 'Not now' }];
  CT.BIG_ASK = CT.BIG_ASK || {}; CT.BIG_ASK.juniper = 1;
  CT.SNOW_SCENE_S = 6;          // how long the cut scene lasts (Skip ends it at once)

  // ---------- the Snow Place as an area: Juniper's question ----------
  var Q = { st: CT.snowNew(), ready: false, uid: null, online: false, asked: false, held: false, scene: null, gotAt: 0 };
  CT.snowSession = function () { return Q; };
  CT.areas.snow = {
    enter: function (ctx) { ctx.say(CT.snowWhole(Q.st) ? 'The Snow Place: open! Flurry the snowman says hi.' : 'The Snow Place: open! Juniper by the cabin needs help.'); },
    leave: function (ctx) { if (Q.asked) { Q.asked = false; ctx.hush('juniper'); } Q.held = false; },
    tick: function (ctx) {
      if (!Q.ready) return;
      var m = ctx.me(), l = CT.kitLocal('snow', m.x, m.z), H = CT.SNOW_HELPER, near = CT.kitNear(l, H, H.talk);
      if (!near) { if (!CT.kitNear(l, H, H.talk + 2)) { if (Q.asked) { Q.asked = false; ctx.hush('juniper'); } Q.held = false; } return; }
      if (Q.asked || Q.held) return;
      Q.asked = true;
      if (CT.snowWhole(Q.st)) { ctx.talk('juniper', CT.SNOW_TEXT.alive); return; }
      if (Q.st.s) { ctx.talk('juniper', CT.SNOW_TEXT.more); CT.snowShowClue(ctx); return; }
      ctx.emit({ type: 'snow_ask' });
      ctx.talk('juniper', CT.SNOW_TEXT.hello, CT.SNOW_ASK, function (id) { CT.snowAnswer(ctx, id); }, 'snow_blank');
      CT.kitSpeak(CT.SNOW_TEXT.hello);
    }
  };
  CT.snowAnswer = function (ctx, id) {
    if (id !== 'yes') { Q.held = true; ctx.talk('juniper', CT.SNOW_TEXT.later); return false; }
    Q.st.s = 1;
    CT.snowSave(Q.db, Q.uid, Q.store, Q.st);
    if (Q.onChange) Q.onChange();
    ctx.emit({ type: 'snow_start' });
    ctx.talk('juniper', CT.SNOW_TEXT.yes);
    CT.snowShowClue(ctx);
    return true;
  };
  CT.snowShowClue = function (ctx) {
    var i = CT.snowNext(Q.st); if (i < 0 || !Q.st.s) return false;
    var t = CT.snowClueText(i);
    ctx.talk('snowclue', t + ' (' + CT.snowCount(Q.st) + ' of ' + CT.SNOW_PARTS.length + ' found)', null, null, 'snow_' + CT.SNOW_PARTS[i].id);
    CT.kitSpeak(t);
    ctx.emit({ type: 'snow_clue', part: CT.SNOW_PARTS[i].id });
    return true;
  };

  // ---------- 5. on the page ----------
  CT.kitOn('attach', function (opts, ctx) {
    var B = G.BABYLON; if (!B || !opts.R || !opts.R.buildParts) return;
    var R = opts.R, scene = R.scene, V3 = B.Vector3;
    var p = place, sw = CT.kitWorld('snow', CT.SNOWMAN_AT.x, CT.SNOWMAN_AT.z);
    var PAL = { snow: '#f7fbff', dark: '#2b2b33', hat: '#2b2b33', band: '#c0504d', scarf: '#e2574c', carrot: '#f08a24', coal: '#1f1f24', button: '#3a3f4a', stick: '#7a4a2a', mitten: '#3b82f6', trim: '#ffffff' };
    // the snowman: 3 snowballs, then each part on its own node (so it can fly on)
    var root = new B.TransformNode('snowman', scene);
    root.position.set(sw.x, 0, sw.z); root.rotation.y = p.face;
    R.buildParts([K.ball(1.9, 0, 0.85, 0, 'snow'), K.ball(1.4, 0, 2.2, 0, 'snow'), K.ball(1.0, 0, 3.25, 0, 'snow')], root, PAL);
    var GEO = {
      hat: { c: [0, 3.95, 0], parts: [K.cyl(0.12, 1.0, 14, 0, 3.72, 0, 'hat'), K.cyl(0.6, 0.66, 14, 0, 4.05, 0, 'hat'), K.cyl(0.14, 0.68, 14, 0, 3.86, 0, 'band')] },
      scarf: { c: [0, 2.82, 0], parts: [{ k: 'ring', d: 1.0, t: 0.2, x: 0, y: 2.82, z: 0 }, K.box(0.22, 0.6, 0.08, 0.25, 2.5, 0.5, 'scarf')] },
      nose: { c: [0, 3.25, 0.62], parts: [{ k: 'cone', h: 0.5, db: 0.16, dt: 0, tess: 8, x: 0, y: 3.25, z: 0.72, c: 'carrot', rx: Math.PI / 2 }] },
      eye1: { c: [0.18, 3.42, 0.44], parts: [K.ball(0.13, 0.18, 3.42, 0.44, 'coal')] },
      eye2: { c: [-0.18, 3.42, 0.44], parts: [K.ball(0.13, -0.18, 3.42, 0.44, 'coal')] },
      buttons: { c: [0, 2.2, 0.66], parts: [K.ball(0.13, 0, 2.5, 0.6, 'button'), K.ball(0.13, 0, 2.2, 0.7, 'button'), K.ball(0.13, 0, 1.9, 0.66, 'button')] },
      arm1: { c: [0.95, 2.55, 0], parts: [K.cyl(1.4, 0.08, 6, 0.95, 2.55, 0, 'stick', 0, 1.0), K.cyl(0.35, 0.06, 6, 1.38, 2.95, 0, 'stick', 0, 0.2)] },
      arm2: { c: [-0.95, 2.55, 0], parts: [K.cyl(1.4, 0.08, 6, -0.95, 2.55, 0, 'stick', 0, -1.0), K.cyl(0.35, 0.06, 6, -1.38, 2.95, 0, 'stick', 0, -0.2)] },
      mittens: { c: [0, 3.0, 0], parts: [K.ball(0.3, 1.55, 3.12, 0, 'mitten'), K.ball(0.3, -1.55, 3.12, 0, 'mitten')] }
    };
    var nodes = {};
    CT.SNOW_PARTS.forEach(function (sp) {
      var nd = new B.TransformNode('snow_' + sp.id, scene); nd.parent = root;
      // arms turn around the shoulder, so each arm's node sits at the shoulder and its parts are drawn from there
      var g = GEO[sp.id], piv = sp.id === 'arm1' ? [0.5, 2.3, 0] : sp.id === 'arm2' ? [-0.5, 2.3, 0] : [0, 0, 0];
      var inner = new B.TransformNode('snow_' + sp.id + '_in', scene); inner.parent = nd; inner.position.set(piv[0], piv[1], piv[2]);
      var holder = new B.TransformNode('snow_' + sp.id + '_g', scene); holder.parent = inner; holder.position.set(-piv[0], -piv[1], -piv[2]);
      var pal = PAL; if (sp.id === 'scarf') { pal = {}; for (var k in PAL) pal[k] = PAL[k]; pal.trim = PAL.scarf; }    // the ring part is drawn in 'trim'
      R.buildParts(g.parts, holder, pal);
      nodes[sp.id] = { node: nd, inner: inner, c: g.c, fly: null };
      nd.setEnabled(false);
    });
    // the mittens waiting at their spot: a big pair side by side (on him they sit far apart at his hands, so at the spot
    // they were two tiny dots with the pick-up point empty between them, and the girls could not find them). Bobs gently.
    var mitWait = new B.TransformNode('snow_mittens_wait', scene); mitWait.parent = root;
    var MW = [];
    [-0.42, 0.42].forEach(function (x) {
      var o = x < 0 ? -1 : 1;
      MW.push(K.ball(0.62, x, 0.62, 0, 'mitten', 0.85, 1.15, 0.55), K.ball(0.28, x - o * 0.3, 0.55, 0, 'mitten'), K.cyl(0.18, 0.5, 12, x, 0.2, 0, 'trim'));
    });
    R.buildParts(MW, mitWait, PAL);
    mitWait.setEnabled(false);
    var mitBob = 0;
    // where a world point is in the snowman's own coordinates
    function toLocal(x, z) { var dx = x - sw.x, dz = z - sw.z, c = Math.cos(p.face), s = Math.sin(p.face); return { x: dx * c - dz * s, z: dx * s + dz * c }; }
    // Juniper
    var hw = CT.kitWorld('snow', CT.SNOW_HELPER.x, CT.SNOW_HELPER.z), jun = CT.kitNpc(R, CT.SNOW_HELPER_LOOK, CT.NPC_NAMES.juniper, null);
    jun.place(hw.x, hw.z, p.face);
    // gentle snow over the Snow Place (only near it, outside; cheap)
    var flake = new B.DynamicTexture('snowflake', { width: 32, height: 32 }, scene, false), fg = flake.getContext();
    var rg = fg.createRadialGradient(16, 16, 1, 16, 16, 15); rg.addColorStop(0, 'rgba(255,255,255,1)'); rg.addColorStop(1, 'rgba(255,255,255,0)');
    fg.fillStyle = rg; fg.fillRect(0, 0, 32, 32); flake.update(); flake.hasAlpha = true;
    var ps = new B.ParticleSystem('snow_place_snow', 160, scene);
    ps.particleTexture = flake; ps.emitter = new V3(p.x, 0, p.z);
    ps.minEmitBox = new V3(-20, 12, -20); ps.maxEmitBox = new V3(20, 18, 20);
    ps.color1 = new B.Color4(1, 1, 1, 0.95); ps.color2 = new B.Color4(0.92, 0.95, 1, 0.8); ps.colorDead = new B.Color4(1, 1, 1, 0);
    ps.minSize = 0.12; ps.maxSize = 0.28; ps.minLifeTime = 8; ps.maxLifeTime = 11; ps.emitRate = 16;
    ps.direction1 = new V3(-0.3, -1, -0.2); ps.direction2 = new V3(0.3, -1, 0.2); ps.minEmitPower = 1.2; ps.maxEmitPower = 1.8; ps.updateSpeed = 0.016;
    var snowing = false;

    function db() { return opts.db ? opts.db() : null; }
    function uid() { return opts.uid ? opts.uid() : null; }
    // show the snowman as the quest says: found parts on him; the current part waiting at its spot
    function placeWaiting(i) {
      mitWait.setEnabled(false);
      CT.SNOW_PARTS.forEach(function (sp, k) {
        var n = nodes[sp.id];
        if (n.fly) return;
        if (Q.st.f & (1 << k)) { n.node.position.set(0, 0, 0); n.node.setEnabled(true); return; }
        if (k === i && Q.st.s) {
          var w = CT.snowSpotWorld(sp.spot), l = toLocal(w.x, w.z);
          n.node.position.set(l.x - n.c[0], 0.45 - n.c[1], l.z - n.c[2]); n.node.setEnabled(true);
          if (sp.id === 'mittens') { n.node.setEnabled(false); mitWait.position.set(l.x, 0, l.z); mitWait.rotation.y = -p.face; mitWait.setEnabled(true); }
        } else n.node.setEnabled(false);
      });
    }
    function load() {
      var u = uid(); if (!u || Q.uid === u) return;
      Q.uid = u; Q.ready = false; Q.db = db(); Q.store = opts.store;
      CT.snowLoad(Q.db, u, opts.store).then(function (r) {
        if (Q.uid !== u) return;
        Q.st = r.st; Q.online = r.online; Q.ready = true;
        placeWaiting(CT.snowNext(Q.st));
        clueChip();
      });
    }
    Q.onChange = function () { placeWaiting(CT.snowNext(Q.st)); clueChip(); };
    var chip = CT.kitChip('snowClueBtn', '\u26C4 Clue', function () { if (ctx) CT.snowShowClue(ctx); });
    function clueChip() { if (chip) chip.classList.toggle('hidden', !(Q.ready && Q.st.s && !CT.snowWhole(Q.st))); }
    // the cut scene: blinks, waves, a little dance, says hi (Skip ends it at once)
    var skip = null;
    function startScene() {
      if (Q.scene) return;
      var m = opts.me(), front = CT.kitWorld('snow', CT.SNOWMAN_AT.x, CT.SNOWMAN_AT.z + 5.5);
      if (!CT.blocked(opts.world, front.x, front.z, 0.5)) { m.x = front.x; m.z = front.z; }
      m.yaw = CT.kitWrap(p.face + Math.PI); m.speed = 0;
      if (opts.input) { opts.input.cam.yaw = CT.kitWrap(m.yaw + Math.PI); opts.input.cam.pitch = 0.3; opts.input.setZoom(6.5); }
      if (opts.snap) opts.snap();
      opts.emit({ type: 'move', self: true, x: m.x, z: m.z, yaw: m.yaw, speed: 0 });
      Q.scene = { t: 0 };
      if (opts.cover) opts.cover(true);
      if (!skip && typeof document !== 'undefined') {
        skip = document.createElement('button'); skip.id = 'snowSkip'; skip.className = 'btn kitskip'; skip.type = 'button'; skip.textContent = 'Skip \u23ED';
        skip.addEventListener('click', function (ev) { ev.preventDefault(); endScene(true); });
        (document.getElementById('hud') || document.body).appendChild(skip);
      }
      if (skip) skip.classList.remove('hidden');
      opts.emit({ type: 'snow_scene', what: 'start' });
    }
    function endScene(skipped) {
      if (!Q.scene) return;
      Q.scene = null;
      if (skip) skip.classList.add('hidden');
      if (opts.cover) opts.cover(false);
      nodes.arm1.inner.rotation.z = 0; nodes.eye1.node.scaling.y = 1; nodes.eye2.node.scaling.y = 1;
      root.rotation.y = p.face; root.position.y = 0;
      if (ctx) ctx.talk('flurry', CT.SNOW_TEXT.hi);
      CT.kitSpeak(CT.SNOW_TEXT.hi);
      opts.emit({ type: 'snow_scene', what: skipped ? 'skip' : 'end' });
    }
    CT.snowSkip = function () { endScene(true); };
    CT.snowStats = function () {
      var n = 0, v = 0;
      root.getChildMeshes().concat(jun.meshes()).forEach(function (mm) { n++; v += mm.getTotalVertices(); });
      return { meshes: n, vertices: v };
    };
    var waveT = 0, wasNear = false;
    CT.kitOn('tick', function (dt) {
      load();
      var outside = !R.isInside();
      root.setEnabled(outside);
      jun.frame(dt);
      var m = opts.me(), dSnow = CT.dist(m.x, m.z, p.x, p.z);
      var want = outside && dSnow < 45 && !(CT.xmasSnowOn && CT.xmasSnowOn());
      if (want !== snowing) { snowing = want; if (want) ps.start(); else ps.stop(); }
      if (!Q.ready) return;
      // walking up to the waiting part (outside only): it flies onto him
      var i = outside && !Q.scene ? CT.snowCheck(Q.st, m.x, m.z) : -1;
      if (i >= 0 && CT.snowFound(Q.st, i)) {
        var sp = CT.SNOW_PARTS[i], n = nodes[sp.id];
        if (sp.id === 'mittens') { mitWait.setEnabled(false); n.node.setEnabled(true); }   // the big waiting pair turns into his mittens and flies on
        n.fly = { t: 0, from: n.node.position.clone() };
        CT.snowSave(Q.db, Q.uid, Q.store, Q.st);
        opts.emit({ type: 'snow_found', part: sp.id, n: CT.snowCount(Q.st) });
        if (ctx) { ctx.hush('snowclue'); ctx.say('You found his ' + sp.name + '!'); }
        if (CT.snowWhole(Q.st)) { Q.gotAt = Date.now(); clueChip(); }
        else if (ctx) setTimeout(function () { CT.snowShowClue(ctx); placeWaiting(CT.snowNext(Q.st)); }, 1400);
      }
      if (mitWait.isEnabled()) { mitBob += dt; mitWait.position.y = 0.12 + Math.sin(mitBob * 3) * 0.1; }
      // parts flying on
      CT.SNOW_PARTS.forEach(function (sp2) {
        var f = nodes[sp2.id].fly; if (!f) return;
        f.t = Math.min(1, f.t + dt / 1.2);
        var e = f.t * f.t * (3 - 2 * f.t), nd = nodes[sp2.id].node;
        nd.position.set(f.from.x * (1 - e), f.from.y * (1 - e) + Math.sin(f.t * Math.PI) * 2.2, f.from.z * (1 - e));
        nd.rotation.y = (1 - e) * 6.2832;
        if (f.t >= 1) { nodes[sp2.id].fly = null; nd.position.set(0, 0, 0); nd.rotation.y = 0; }
      });
      // whole: the cut scene once (when he comes to life), then he waves when she walks by
      if (CT.snowWhole(Q.st) && !Q.st.a && !Q.gotAt) { Q.st.a = Date.now(); CT.snowSave(Q.db, Q.uid, Q.store, Q.st); }   // whole from an earlier visit
      if (CT.snowWhole(Q.st) && !Q.st.a && !Q.scene && Date.now() - Q.gotAt > 1500 && !nodes.mittens.fly) {
        Q.st.a = Date.now(); CT.snowSave(Q.db, Q.uid, Q.store, Q.st);
        if (ctx) ctx.talk('juniper', CT.SNOW_TEXT.alive);
        startScene();
      }
      if (Q.scene) {
        var s = Q.scene; s.t += dt;
        var t = s.t, blink = (t > 0.3 && t < 0.45) || (t > 0.8 && t < 0.95);
        nodes.eye1.node.scaling.y = nodes.eye2.node.scaling.y = blink ? 0.15 : 1;
        nodes.arm1.inner.rotation.z = t > 1 && t < 2.8 ? -0.5 + Math.sin((t - 1) * 9) * 0.45 : 0;
        root.rotation.y = p.face + (t > 2.8 && t < 4.8 ? Math.sin((t - 2.8) * 6) * 0.45 : 0);
        root.position.y = t > 2.8 && t < 4.8 ? Math.abs(Math.sin((t - 2.8) * 6)) * 0.35 : 0;
        if (t >= CT.SNOW_SCENE_S) endScene(false);
        return;
      }
      if (Q.st.a) {
        var near = outside && CT.dist(m.x, m.z, sw.x, sw.z) < 7;
        if (near && !wasNear) waveT = 2.2;
        wasNear = near;
        waveT = Math.max(0, waveT - dt);
        nodes.arm1.inner.rotation.z = waveT > 0 ? -0.5 + Math.sin(waveT * 9) * 0.45 : 0;
        var bl = (Date.now() % 4200) < 140;
        nodes.eye1.node.scaling.y = nodes.eye2.node.scaling.y = bl ? 0.15 : 1;
      }
    });
    CT.kitOn('reset', function () { if (Q.scene) endScene(true); Q.asked = false; Q.held = false; clueChip(); if (chip) chip.classList.add('hidden'); });
  });

  if (typeof module !== 'undefined' && module.exports) module.exports = CT;
})(typeof globalThis !== 'undefined' ? globalThis : this);
