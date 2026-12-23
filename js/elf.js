/* Cutesy Town - elf.js (a purple elf hides in your own house at Christmas; find it once a day)
   What it holds:
     1. the season: the elf shows only from Dec 1 to Jan 6, using the Christmas season's own date check (xmas.js,
        CT.xmasSeasonOf on this device's date). ?elf=1 shows it any day, ?elf=0 hides it (for trying it).
     2. the elf's hiding spots, in Your House's room (CT.ROOMS.house, room coordinates): 4 windowsills, 3 little wall
        shelves and a stack of presents. Each spot brings its own small ledge, so nothing depends on her furniture.
     3. the day: the town day the other daily jobs use (the bank's day, CT.dayIndex). The elf sits in a new spot every
        day, never the same spot two days in a row. Every player's elf goes by the same day list.
     4. finding it: walk close or tap it. Sparkles, a little jingle, a hop and a wave, and a short line ("You found me!")
        with a note from a short list. Then "Elf found today" until the next day. Saved on this device only
        (localStorage, one key per player), no database, no credits.
     5. your elf is only in YOUR house: when you visit a friend's house there is no elf, so nobody finds yours for you.
   Two cartoon elves (addendum 12/23): purple, and a red elf girl (the default); CT.ELF_COLOR picks one per player uid.
   Original low-poly art made of simple shapes (purple suit and pointed hat, white zigzag collar, white hat band, white
   mittens, rosy face, sitting with legs dangling). Sections 1-4 are DATA and LOGIC (Node can load them); section 6 runs
   on the page through the place hooks (placekit.js), so app.js needs no new lines. */
(function (G) {
  'use strict';
  var CT = G.CT = G.CT || (typeof require === 'function' ? require('./core.js') : {});

  // ---------- 1. the season ----------
  CT.ELF_FORCE = null;   // null = go by the date; true / false = always / never (the ?elf=1 / ?elf=0 switch sets it)
  CT.elfSeasonOn = function (d, force) {
    if (force == null) force = CT.ELF_FORCE;
    if (force === true) return true;
    if (force === false) return false;
    if (CT.xmasSeasonOf) return CT.xmasSeasonOf(d) != null;
    d = d instanceof Date ? d : new Date(d == null ? Date.now() : d);
    return d.getMonth() === 11 || (d.getMonth() === 0 && d.getDate() <= 6);
  };

  // ---------- 2. the hiding spots (Your House's room: x -7..7, z -6..6; the back wall is z = -6, the door is at z = +6) ----------
  // x, z, y = where the elf sits (the edge of its ledge), yaw = which way it looks (0 = toward the front door).
  // ledge = the small thing it sits on, drawn with it: 'sill' (along a wall), 'shelf' (a little wall shelf), 'gifts'.
  var HW = 7, HD = 6, Q = Math.PI / 2;
  CT.ELF_SPOTS = [
    { id: 'sill_back_left',   x: -3.2, z: -5.66, y: 1.36, yaw: 0,  ledge: 'sill',  lx: -3.6, lz: -HD + 0.18, along: 'x', words: 'on the windowsill' },
    { id: 'sill_back_right',  x: 3.9,  z: -5.66, y: 1.36, yaw: 0,  ledge: 'sill',  lx: 3.6,  lz: -HD + 0.18, along: 'x', words: 'on the windowsill' },
    { id: 'sill_side_left',   x: 6.66, z: -1.2,  y: 1.36, yaw: -Q, ledge: 'sill',  lx: HW - 0.18, lz: -1.5, along: 'z', words: 'by the side window' },
    { id: 'sill_side_right',  x: -6.66, z: -1.9, y: 1.36, yaw: Q,  ledge: 'sill',  lx: -HW + 0.18, lz: -1.5, along: 'z', words: 'by the side window' },
    { id: 'shelf_back',       x: 0.15, z: -5.66, y: 1.96, yaw: 0,  ledge: 'shelf', lx: 0, lz: -HD + 0.18, along: 'x', words: 'up on the shelf' },
    { id: 'shelf_side_left',  x: 6.66, z: 2.7,   y: 1.66, yaw: -Q, ledge: 'shelf', lx: HW - 0.18, lz: 2.6, along: 'z', words: 'up on the little shelf' },
    { id: 'shelf_side_right', x: -6.66, z: 2.5,  y: 1.66, yaw: Q,  ledge: 'shelf', lx: -HW + 0.18, lz: 2.6, along: 'z', words: 'up on the little shelf' },
    { id: 'gifts_corner',     x: -6.05, z: -5.05, y: 0.78, yaw: Q / 2, ledge: 'gifts', lx: -6.25, lz: -5.25, words: 'on top of the presents' }
  ];
  CT.ELF_FIND = 1.7;      // walk this close (on the floor, meters) to find it
  // which spot on a day: the spots in a shuffled order, block by block (8 days a block); a block never starts where the
  // last one ended, so it is never the same spot two days running
  function blockOrder(b) { return CT.kitDailyPick(CT.ELF_SPOTS.map(function (s, i) { return i; }), CT.ELF_SPOTS.length, b, 503); }
  CT.elfSpotIndex = function (day) {
    var n = CT.ELF_SPOTS.length, b = Math.floor(day / n), i = day - b * n, o = blockOrder(b);
    if (o[0] === blockOrder(b - 1)[n - 1]) { var t = o[0]; o[0] = o[1]; o[1] = t; }
    return o[i];
  };
  CT.elfSpot = function (day) { return CT.ELF_SPOTS[CT.elfSpotIndex(day)]; };
  // what it says when found, and its pose: from short lists, by the day
  CT.ELF_NOTES = [
    'I love your cozy house!',
    'Tomorrow I\'ll hide somewhere new. Can you find me again?',
    'I counted all the snowflakes outside. There were a LOT!',
    'Shh! I\'m practicing my best hiding.',
    'Did you have some hot cocoa today?',
    'I told the reindeer how nice you are!',
    'Your decorations make me so happy!'
  ];
  CT.elfNote = function (day) { var n = CT.ELF_NOTES.length; return CT.ELF_NOTES[((day % n) + n) % n]; };
  CT.elfPose = function (day) { return ((day % 3) + 3) % 3 === 1 ? 'wave' : 'sit'; };
  CT.NPC_NAMES = CT.NPC_NAMES || {};
  CT.NPC_NAMES.elf = 'Your Elf';

  // ---------- 3. the day, and "found today" (this device only) ----------
  CT.elfToday = function (bank) {
    if (bank && bank.ready && bank.today) return bank.today();
    return CT.dayIndex ? CT.dayIndex(Date.now()) : Math.floor(Date.now() / 86400000);
  };
  CT.ELF_KEY = 'cutesy_elf_found_';
  CT.elfFoundDay = function (store, uid) {
    try { var v = store && JSON.parse(store.getItem(CT.ELF_KEY + (uid || 'me')) || 'null'); return v && typeof v.d === 'number' ? v.d : null; } catch (e) { return null; }
  };
  CT.elfMarkFound = function (store, uid, day) {
    try { if (store) store.setItem(CT.ELF_KEY + (uid || 'me'), JSON.stringify({ d: day })); return true; } catch (e) { return false; }
  };

  // ---------- 4. the elf's own state ----------
  var S = { day: null, spot: null, found: false, show: false, joy: 0, how: null };
  CT.elfState = function () { return { day: S.day, spot: S.spot && S.spot.id, found: S.found, show: S.show, color: S.color }; };

  // ---------- 5. the elf's shape (original: simple shapes only), sitting at y = 0 on a ledge edge, looking toward +z ----------
  // two cartoon elves: purple, and a red elf girl (the default). Which player gets which: the one line below, by uid
  // (filled in by hand; no names). Anyone not listed gets red.
  CT.ELF_COLOR = { 'SqYNJLFaKtYlav7CktCXjSkrT3z2': 'purple' };
  CT.ELF_LOOKS = {
    purple: { suit: '#6b3fa8', suitDark: '#55308a', hair: '#3b2418', girl: false },
    red:    { suit: '#d8343a', suitDark: '#a8262b', hair: '#8a4a24', girl: true }
  };
  CT.elfColorFor = function (uid) { var c = uid && CT.ELF_COLOR[uid]; return CT.ELF_LOOKS[c] ? c : 'red'; };
  var BASE = { white: '#f7f5fb', skin: '#f5c9a6', cheek: '#f08aa0', eye: '#2a1d2e' }, C = {};
  function useLook(color) { var L = CT.ELF_LOOKS[color] || CT.ELF_LOOKS.red; C = Object.assign({}, BASE, L); return L; }
  useLook('purple');
  function cyl(h, d, x, y, z, c, rx, rz, tess) { return { k: 'cone', h: h, db: d, dt: d, tess: tess || 10, x: x, y: y, z: z, c: c, rx: rx || 0, rz: rz || 0, ctr: true }; }
  function ball(d, x, y, z, c, sx, sy, sz) { return { k: 'ball', d: d, x: x, y: y, z: z, c: c, sx: sx || 1, sy: sy || 1, sz: sz || 1 }; }
  CT.elfBodyParts = function (color) {
    var L = useLook(color || 'purple'), P = [];
    P.push(cyl(0.2, 0.17, 0, 0.13, -0.02, C.suit));                       // body
    P.push(ball(0.17, 0, 0.04, 0, C.suit, 1, 0.45, 1));                    // bottom (sits flat)
    for (var i = 0; i < 6; i++) {                                          // the white zigzag collar: a disc and six points
      var a = i / 6 * Math.PI * 2;
      P.push({ k: 'cone', h: 0.07, db: 0, dt: 0.07, tess: 4, x: Math.sin(a) * 0.075, y: 0.18, z: -0.02 + Math.cos(a) * 0.075, c: C.white });
    }
    P.push({ k: 'cone', h: 0.035, db: 0.24, dt: 0.15, tess: 12, x: 0, y: 0.235, z: -0.02, c: C.white });
    P.push(ball(0.19, 0, 0.355, -0.01, C.skin));                           // head (big and round: cartoon)
    P.push(ball(0.16, 0, 0.385, -0.035, C.hair, 1.04, 0.62, 1.0));          // hair (a cap of dark hair)
    P.push(ball(0.03, -0.037, 0.36, 0.074, C.eye), ball(0.03, 0.037, 0.36, 0.074, C.eye));   // big cartoon eyes
    P.push(ball(0.01, -0.031, 0.368, 0.087, '#ffffff'), ball(0.01, 0.043, 0.368, 0.087, '#ffffff'));   // a shine in each
    if (L.girl) {   // the elf girl: two pigtails under the hat band, and long lashes
      P.push(ball(0.07, -0.1, 0.33, -0.04, C.hair, 0.8, 1.2, 0.8), ball(0.07, 0.1, 0.33, -0.04, C.hair, 0.8, 1.2, 0.8));
      P.push(ball(0.03, -0.1, 0.27, -0.04, C.white), ball(0.03, 0.1, 0.27, -0.04, C.white));
    }
    P.push(ball(0.028, -0.058, 0.33, 0.05, C.cheek, 1, 0.7, 0.5), ball(0.028, 0.058, 0.33, 0.05, C.cheek, 1, 0.7, 0.5));   // rosy cheeks
    P.push(ball(0.014, 0, 0.312, 0.074, '#c24a6a', 1.6, 0.5, 0.5));            // a little smile
    P.push(cyl(0.05, 0.185, 0, 0.44, -0.01, C.white, 0, 0, 12));            // the white hat band
    P.push({ k: 'cone', h: 0.27, db: 0.17, dt: 0.012, tess: 10, x: 0, y: 0.46, z: -0.02, c: C.suit });   // the pointed hat
    P.push(ball(0.03, 0, 0.735, -0.02, C.suit));                            // its soft tip
    // legs: thighs forward along the ledge, then dangling over its edge
    [-1, 1].forEach(function (s) {
      P.push(cyl(0.14, 0.06, s * 0.04, 0.035, 0.07, C.suit, Math.PI / 2));
      P.push(cyl(0.17, 0.055, s * 0.042, -0.05, 0.135, C.suit));
      P.push(ball(0.065, s * 0.042, -0.14, 0.15, C.suitDark, 0.9, 0.8, 1.3));   // feet
    });
    return P;
  };
  // one arm, hanging from its shoulder at (0, 0, 0) down to a white mitten
  CT.elfArmParts = function (color) { useLook(color || 'purple'); return [cyl(0.15, 0.05, 0, -0.075, 0, C.suit), ball(0.06, 0, -0.16, 0, C.white)]; };
  // the ledge it sits on (in room coordinates)
  CT.elfLedgeParts = function (spot) {
    var P = [], along = spot.along === 'z';
    function box(w, h, d, x, y, z, c) { P.push({ k: 'box', w: along ? d : w, h: h, d: along ? w : d, x: x, y: y, z: z, c: c }); }
    if (spot.ledge === 'sill') box(2.4, 0.07, 0.36, spot.lx, spot.y - 0.035, spot.lz, '#ffffff');
    else if (spot.ledge === 'shelf') {
      box(1.1, 0.06, 0.36, spot.lx, spot.y - 0.03, spot.lz, '#c99a6a');
      var o = 0.4;
      [-o, o].forEach(function (k) { P.push({ k: 'box', w: along ? 0.04 : 0.05, h: 0.22, d: along ? 0.05 : 0.04, x: spot.lx + (along ? (spot.lx > 0 ? 0.13 : -0.13) : k), y: spot.y - 0.17, z: spot.lz + (along ? k : -0.13 + 0.0), c: '#a87b52' }); });
    } else if (spot.ledge === 'gifts') {
      P.push({ k: 'box', w: 0.8, h: 0.5, d: 0.8, x: spot.lx, y: 0.25, z: spot.lz, c: '#d9534f' });
      P.push({ k: 'box', w: 0.82, h: 0.5, d: 0.12, x: spot.lx, y: 0.25, z: spot.lz, c: '#f2c12e' }, { k: 'box', w: 0.12, h: 0.5, d: 0.82, x: spot.lx, y: 0.25, z: spot.lz, c: '#f2c12e' });
      P.push({ k: 'box', w: 0.6, h: 0.28, d: 0.6, x: spot.lx + 0.05, y: 0.64, z: spot.lz + 0.05, c: '#5cb85c' });
      P.push({ k: 'box', w: 0.62, h: 0.28, d: 0.1, x: spot.lx + 0.05, y: 0.64, z: spot.lz + 0.05, c: '#ffffff' }, { k: 'box', w: 0.1, h: 0.28, d: 0.62, x: spot.lx + 0.05, y: 0.64, z: spot.lz + 0.05, c: '#ffffff' });
    }
    return P;
  };

  // ---------- 6. on the page ----------
  if (CT.kitOn) CT.kitOn('attach', function (opts, ctx) {
    var B = G.BABYLON; if (!B || !opts.R || !opts.R.buildParts) return;
    var R = opts.R, scene = R.scene, C3 = B.Color3, room = CT.ROOMS.house, doc = typeof document !== 'undefined' ? document : null;
    try { var q = (G.location && G.location.search) || '', m = /[?&]elf=([01])/.exec(q); if (m) CT.ELF_FORCE = m[1] === '1'; } catch (e) { /* no address */ }
    var EL = 1.35;                                       // the elf's size: about a doll's size next to her
    var root = new B.TransformNode('elf', scene);
    var bodyNode = new B.TransformNode('elf_bodyroot', scene); bodyNode.parent = root;
    var arms = [-1, 1].map(function (s) {
      var a = new B.TransformNode(s < 0 ? 'elf_armL' : 'elf_armR', scene); a.parent = bodyNode;
      a.position.set(s * 0.095, 0.2, -0.01); a.rotation.z = s * 0.15;
      return a;
    });
    bodyNode.scaling.set(EL, EL, EL);
    var built = null, bodyMesh = null, armMeshes = [];
    function build(color) {          // draw the elf in her color (again if it changed)
      if (built === color) return; built = color; S.color = color;
      if (bodyMesh) bodyMesh.dispose(); armMeshes.forEach(function (mm) { mm.dispose(); });
      bodyMesh = R.buildParts(CT.elfBodyParts(color), bodyNode, {});
      armMeshes = arms.map(function (a) { return R.buildParts(CT.elfArmParts(color), a, {}); });
      root.getChildMeshes().forEach(function (mm) { mm.isPickable = true; mm.metadata = { elf: 1 }; });
    }
    build(CT.elfColorFor(opts.uid && opts.uid()));
    var ledgeNode = null;
    // sparkles: small bright stars that burst out when it is found
    var sm = new B.StandardMaterial('elfsparkm', scene); sm.emissiveColor = new C3(1, 0.88, 0.45); sm.disableLighting = true;
    var sm2 = new B.StandardMaterial('elfsparkm2', scene); sm2.emissiveColor = new C3(0.85, 0.65, 1); sm2.disableLighting = true;
    var sparks = [];
    for (var i = 0; i < 12; i++) {
      var d = B.MeshBuilder.CreateDisc('elf_spark' + i, { radius: 0.07, tessellation: 4 }, scene);
      d.material = i % 2 ? sm2 : sm; d.billboardMode = B.Mesh.BILLBOARDMODE_ALL; d.isPickable = false; d.setEnabled(false);
      d.metadata = { a: i / 12 * Math.PI * 2, up: 0.6 + (i % 3) * 0.35 };
      sparks.push(d);
    }
    var chip = CT.kitChip ? CT.kitChip('elfChip', '', function () { if (S.show && !S.found) ctx.say('Your elf is hiding in your house. Look up high and down low!'); }) : null;

    function place(day) {
      build(CT.elfColorFor(opts.uid && opts.uid()));
      if (S.day != null && ctx && ctx.hush) ctx.hush('elf');
      S.joy = 0; sparks.forEach(function (sp) { sp.setEnabled(false); });
      S.day = day; S.spot = CT.elfSpot(day); S.found = CT.elfFoundDay(opts.store, opts.uid && opts.uid()) === day;
      if (ledgeNode) ledgeNode.dispose();
      ledgeNode = new B.TransformNode('elf_ledge', scene); ledgeNode.position.set(room.cx, 0, room.cz);
      R.buildParts(CT.elfLedgeParts(S.spot), ledgeNode, {});
      root.position.set(room.cx + S.spot.x, S.spot.y, room.cz + S.spot.z); root.rotation.y = S.spot.yaw;
      bodyNode.position.y = 0;
      var wave = CT.elfPose(day) === 'wave';
      arms[1].rotation.x = wave ? -2.6 : -0.55; arms[0].rotation.x = -0.55;
      if (opts.emit) opts.emit({ type: 'elf_spot', spot: S.spot.id, day: day });
    }
    function find(how) {
      if (!S.show || S.found) return false;
      S.found = true; S.joy = 1.6; S.how = how;
      CT.elfMarkFound(opts.store, opts.uid && opts.uid(), S.day);
      jingle();
      ctx.talk('elf', 'You found me! ' + CT.elfNote(S.day));
      if (opts.emit) opts.emit({ type: 'elf_found', spot: S.spot.id, how: how, day: S.day });
      return true;
    }
    CT.elfFind = find;                                    // for the checks (and a tap)
    function jingle() {
      try {
        var A = G.AudioContext || G.webkitAudioContext; if (!A) return;
        var ac = CT.__elfAudio = CT.__elfAudio || new A(), t0 = ac.currentTime + 0.02;
        [1318.5, 1568, 2093, 2637].forEach(function (f, k) {
          var o = ac.createOscillator(), g = ac.createGain(), t = t0 + k * 0.11;
          o.type = 'sine'; o.frequency.value = f; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.18, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.45);
          o.connect(g); g.connect(ac.destination); o.start(t); o.stop(t + 0.5);
        });
      } catch (e) { /* no sound here */ }
    }
    // tap it
    var cv = doc && doc.getElementById('game');
    if (cv) cv.addEventListener('pointerdown', function (ev) {
      if (!S.show || S.found) return;
      var r = cv.getBoundingClientRect(), hit = scene.pick(ev.clientX - r.left, ev.clientY - r.top, function (mm) { return !!(mm.metadata && mm.metadata.elf) && mm.isEnabled(); });
      if (hit && hit.hit) find('tap');
    });
    CT.elfStats = function () { var n = 0, v = 0; root.getChildMeshes().concat(sparks).forEach(function (mm) { n++; v += mm.getTotalVertices(); }); if (ledgeNode) ledgeNode.getChildMeshes().forEach(function (mm) { n++; v += mm.getTotalVertices(); }); return { meshes: n, vertices: v }; };

    var spT = 0;
    CT.kitOn('tick', function (dt) {
      var mine = CT.homeShown ? CT.homeShown.mine : true, inHouse = R.isInside() === room.id;
      var on = inHouse && mine && CT.elfSeasonOn(new Date());
      if (on) { var day = CT.elfToday(opts.bank && opts.bank()); if (day !== S.day) place(day); }
      S.show = on;
      root.setEnabled(on); if (ledgeNode) ledgeNode.setEnabled(on);
      if (chip) { chip.textContent = S.found ? '\u2714 Elf found today' : '\u{1F50E} Find your elf!'; chip.classList.toggle('hidden', !on); }
      if (!on) { sparks.forEach(function (sp) { sp.setEnabled(false); }); return; }
      // the happy moment: a hop, sparkles
      if (S.joy > 0) {
        S.joy = Math.max(0, S.joy - dt); spT += dt;
        var k = 1 - S.joy / 1.6;
        bodyNode.position.y = Math.abs(Math.sin(k * Math.PI * 3)) * 0.12 * (1 - k);
        arms[0].rotation.x = arms[1].rotation.x = -2.6 + Math.sin(spT * 14) * 0.3;
        sparks.forEach(function (sp) {
          var a = sp.metadata.a + k * 2, rr = 0.15 + k * 0.7;
          sp.setEnabled(true); sp.position.set(root.position.x + Math.sin(a) * rr, root.position.y + 0.5 + k * sp.metadata.up, root.position.z + Math.cos(a) * rr);
          sp.scaling.setAll(1 - k * 0.6);
        });
        if (!S.joy) { sparks.forEach(function (sp) { sp.setEnabled(false); }); bodyNode.position.y = 0; arms[0].rotation.x = -0.55; arms[1].rotation.x = CT.elfPose(S.day) === 'wave' ? -2.6 : -0.55; }
      }
      // walking close finds it (not while decorating)
      if (!S.found && !(CT.homeHooks && CT.homeHooks.designing && CT.homeHooks.designing())) {
        var me = opts.me && opts.me();
        if (me && CT.dist(me.x, me.z, root.position.x, root.position.z) < CT.ELF_FIND) find('walk');
      }
    });
    CT.kitOn('reset', function () { S.show = false; S.joy = 0; if (ctx && ctx.hush) ctx.hush('elf'); });
  });

  if (typeof module !== 'undefined' && module.exports) module.exports = CT;
})(typeof globalThis !== 'undefined' ? globalThis : this);
