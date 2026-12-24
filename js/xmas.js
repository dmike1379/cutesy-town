/* Cutesy Town - xmas.js (Christmas: the tree lighting ceremony, the decorated town, and Decorate mode)
   What it holds:
     1. the season as DATA: Christmas shows from Dec 1 to Jan 6 on this device's date (?xmas=1 / ?xmas=0 force it on or
        off for trying it; CT.XMAS_FORCE does the same in code). A season is named by the year of its December.
     2. the tree lighting: the big tree stands in the Town Center, dark, with a "Light the tree" stand in front of it. It
        lights only when TWO different players on the town list press Light within about 5 seconds of each other. Then
        the town is lit for everyone until Jan 6: cutesy/xmas/lit/<season year> = { at, by: { a, b }, n: { a, b },
        c: { a, b } } (uids, the names they showed in town, their colors). Next season it starts dark again.
        The town owner can light it alone if the two can't be online together (only an account listed at
        cutesy/xmas/admins/<uid> sees that button, and the database rule checks the same list).
     3. the names: never in this file. They come at run time from the players' own town names (the nickname each one
        shows in town). An optional cutesy/xmas/names/<uid>, set by the town owner in the database, wins over the
        nickname. In ?fake=1 and in the preview the names are made up ("Player One", "Player Two").
     4. the decorated town (only once lit): snow on the ground and the roofs, string lights, wreaths on the doors,
        snowmen, garlands, gentle falling snow, a soft winter evening, the "Lit by" banner, the plaque at the foot of the
        tree (one line a season, kept year after year), and one named ornament on the tree for each of the two.
     5. the cinematic: when the tree is lit, the game cuts away to a film-like scripted camera path (the same every time):
        close on the dark tree, the lights climb to the star, a fly-over of both blocks as they light up street by
        street, a wide shot of the glowing town, then back to the players. About 24 s, letterbox bars, a synth chime and
        swell (made here, no music files), and a Skip button. ?ceremony=preview plays it any time on one device with
        made-up names and changes NOTHING saved or shared.
     6. Decorate mode: a tray of Christmas pieces (string of lights, ornament, wreath, bow, candy cane, snowman, star,
        present, garland). Tap to add, drag to place (on the ground, on walls and roofs), Turn, Color, Remove. Only on
        her own block (she picks it once: the first block or the West Block). Saved per player at cutesy/xmas/<uid>
        and kept for ever: they come back every season, exactly where she put them, once the tree is lit again.
        Everybody in town sees everybody's decorations; each player can change only her own.
   Sections 1-2 are DATA and LOGIC (the Node checks can load them); the rest runs only on the page and is started by
   app.js (CT.xmasAttach) once the 3D view exists. No names or emails of real people anywhere in here. */
(function (G) {
  'use strict';
  var CT = G.CT = G.CT || (typeof require === 'function' ? require('./core.js') : {});

  // ---------- 1. the season ----------
  CT.XMAS_PATH = 'cutesy/xmas';
  CT.XMAS_FORCE = null;              // null = go by the date; true / false = always on / always off (for trying it)
  CT.XMAS_WINDOW_MS = 5000;          // both Light presses within this long of each other
  CT.XMAS_BANNER_MS = 3 * 24 * 3600 * 1000;   // the "Lit by" banner stays up 3 days after the lighting
  CT.XMAS_EVENING = 0.5;             // how much evening the lit town gets (0 = daytime, 1 = night), so the lights glow
  CT.XMAS_MAX = 40;                  // decorations a player can have (the database rule says the same: d0..d39)
  var RESERVED = { lit: 1, ready: 1, admins: 1, names: 1 };
  // the season a date belongs to: the year of its December, or null outside Dec 1 - Jan 6
  CT.xmasSeasonOf = function (d) {
    d = d instanceof Date ? d : new Date(d == null ? Date.now() : d);
    var m = d.getMonth(), day = d.getDate();
    if (m === 11) return d.getFullYear();
    if (m === 0 && day <= 6) return d.getFullYear() - 1;
    return null;
  };
  // force: true / false / null (the ?xmas= test switch); when forced on outside the season, the season is the year
  // whose December is nearest
  CT.xmasSeason = function (d, force) {
    if (force == null) force = CT.XMAS_FORCE;
    if (force === false) return null;
    var s = CT.xmasSeasonOf(d);
    if (s == null && force === true) { d = d instanceof Date ? d : new Date(d == null ? Date.now() : d); s = d.getMonth() >= 6 ? d.getFullYear() : d.getFullYear() - 1; }
    return s;
  };
  // who is ready right now: [{ uid, n, c, at }] for this season, pressed in the last WINDOW (+ a little for the network),
  // one per player, oldest press first
  CT.xmasReadyNow = function (ready, season, serverNow) {
    var out = [];
    Object.keys(ready || {}).forEach(function (uid) {
      var r = ready[uid];
      if (!r || +r.y !== season || typeof r.at !== 'number') return;
      if (serverNow - r.at > CT.XMAS_WINDOW_MS + 500 || r.at - serverNow > 3000) return;
      out.push({ uid: uid, n: r.n, c: r.c, at: r.at });
    });
    out.sort(function (a, b) { return a.at - b.at; });
    return out;
  };
  // two different players, pressed within WINDOW of each other: the pair that lights the tree, or null
  CT.xmasPair = function (list) {
    for (var i = 0; i < list.length; i++) for (var j = i + 1; j < list.length; j++)
      if (list[i].uid !== list[j].uid && Math.abs(list[i].at - list[j].at) <= CT.XMAS_WINDOW_MS) return [list[i], list[j]];
    return null;
  };
  CT.xmasLitRecord = function (pair, at) {
    var a = pair[0], b = pair[1] || null, rec = { at: at, by: { a: a.uid }, n: { a: CT.xmasNameClean(a.n) }, c: { a: CT.xmasColorClean(a.c) } };
    if (b) { rec.by.b = b.uid; rec.n.b = CT.xmasNameClean(b.n); rec.c.b = CT.xmasColorClean(b.c); }
    return rec;
  };
  CT.xmasNameClean = function (n) { n = String(n || '').replace(/[^\w '\-.]/g, '').trim().slice(0, 24); return n || 'Friend'; };
  CT.xmasColorClean = function (c) { return /^#[0-9a-fA-F]{6}$/.test(String(c)) ? String(c).toLowerCase() : '#e75ea8'; };

  // ---------- 2. decorations as data ----------
  // wall = it hangs flat on a wall (or a roof) with its back to it; on the ground it stands up
  CT.XMAS_PIECES = [
    { t: 'lights',   name: 'Lights',     icon: '\u{1F4A1}', c: 0, wall: true },
    { t: 'ornament', name: 'Ornament',   icon: '\u{1F534}', c: 0 },
    { t: 'wreath',   name: 'Wreath',     icon: '\u{1F33F}', c: 1, wall: true },
    { t: 'bow',      name: 'Bow',        icon: '\u{1F380}', c: 0, wall: true },
    { t: 'candy',    name: 'Candy cane', icon: '\u{1F36C}', c: 0 },
    { t: 'snowman',  name: 'Snowman',    icon: '\u26C4', c: 0 },
    { t: 'star',     name: 'Star',       icon: '\u2B50', c: 2, wall: true },
    { t: 'present',  name: 'Present',    icon: '\u{1F381}', c: 3 },
    { t: 'garland',  name: 'Garland',    icon: '\u{1F384}', c: 1, wall: true }
  ];
  CT.XMAS_COLORS = ['#e8414b', '#2f9e55', '#f6c945', '#4f8be8', '#e75ea8', '#9b6fd0', '#ffffff', '#f08a24'];
  CT.xmasPieceDef = function (t) { for (var i = 0; i < CT.XMAS_PIECES.length; i++) if (CT.XMAS_PIECES[i].t === t) return CT.XMAS_PIECES[i]; return null; };
  // the blocks a player may decorate (world meters): the first block, or the West Block (westblock.js)
  CT.XMAS_BLOCKS = {
    main: { name: 'Cutesy block', minX: -84, maxX: 84, minZ: -84, maxZ: 84 },
    west: { name: 'West Block', minX: 86, maxX: 240, minZ: -84, maxZ: 84 }
  };
  // a saved record: { v: 1, blk: 'main' | 'west', items: { d0: { t, x, y, z, r, c, w } }, at }. x, y, z in tenths of a
  // meter (whole numbers, world), r = turns of 45 degrees (0-7), c = a color number (0-7), w = 1 if it hangs on a wall
  CT.xmasNew = function () { return { v: 1, blk: '', items: {} }; };
  function intIn(v, a, b) { v = Math.round(+v); return isFinite(v) ? Math.max(a, Math.min(b, v)) : null; }
  CT.xmasClean = function (rec) {
    var out = CT.xmasNew();
    if (!rec || typeof rec !== 'object') return out;
    if (CT.XMAS_BLOCKS[rec.blk]) out.blk = rec.blk;
    var bl = CT.XMAS_BLOCKS[out.blk], items = rec.items && typeof rec.items === 'object' ? rec.items : {};
    Object.keys(items).forEach(function (k) {
      var it = items[k], m = /^d(\d{1,2})$/.exec(k);
      if (!bl || !m || +m[1] >= CT.XMAS_MAX || !it || !CT.xmasPieceDef(it.t)) return;
      var x = intIn(it.x, bl.minX * 10, bl.maxX * 10), z = intIn(it.z, bl.minZ * 10, bl.maxZ * 10), y = intIn(it.y, 0, 300),
        r = intIn(it.r, 0, 7), c = intIn(it.c, 0, CT.XMAS_COLORS.length - 1);
      if (x === null || z === null || y === null || r === null || c === null) return;
      out.items[k] = { t: it.t, x: x, y: y, z: z, r: r, c: c, w: it.w ? 1 : 0 };
    });
    return out;
  };
  CT.xmasFreeKey = function (rec) { for (var i = 0; i < CT.XMAS_MAX; i++) if (!rec.items['d' + i]) return 'd' + i; return null; };
  CT.xmasKeepIn = function (rec, it) {
    var bl = CT.XMAS_BLOCKS[rec.blk]; if (!bl) return it;
    it.x = Math.max(bl.minX * 10, Math.min(bl.maxX * 10, Math.round(it.x)));
    it.z = Math.max(bl.minZ * 10, Math.min(bl.maxZ * 10, Math.round(it.z)));
    it.y = Math.max(0, Math.min(300, Math.round(it.y || 0)));
    return it;
  };
  CT.xmasAdd = function (rec, t, x, z) {
    var def = CT.xmasPieceDef(t), key = CT.xmasFreeKey(rec);
    if (!def || !key || !CT.XMAS_BLOCKS[rec.blk]) return null;
    rec.items[key] = CT.xmasKeepIn(rec, { t: t, x: Math.round(x * 10), y: 0, z: Math.round(z * 10), r: 0, c: def.c, w: 0 });
    return key;
  };
  // the other players' decoration records in the xmas data (everything that is not lit/ready/admins/names)
  CT.xmasDecoOwners = function (all) { return Object.keys(all || {}).filter(function (k) { return !RESERVED[k]; }); };

  // ---------- the tree, the stand and the plaque (in the Town Center), and the walls you bump into ----------
  // the tree stands in the back right corner of the Town Center (seen from where everybody starts, past the gazebo),
  // turned to face the start spots; the stand and the plaque are in front of it
  CT.XMAS_TREE = { x: -11, z: -11, face: 0.48 };
  CT.XMAS_STAND = { x: -4.6, z: -7.2 };      // the "Light the tree" stand
  CT.XMAS_PLAQUE = { x: -14.2, z: -4.6 };
  CT.XMAS_TIERS = [[1.4, 4.4, 9.2], [4.3, 4.0, 7.4], [7.0, 3.6, 5.6], [9.5, 3.3, 3.8]];   // [bottom y, height, width]
  CT.xmasTreeRadius = function (y) {
    var r = 0;
    CT.XMAS_TIERS.forEach(function (t) { if (y >= t[0] && y <= t[0] + t[1]) r = Math.max(r, t[2] / 2 * (1 - (y - t[0]) / t[1])); });
    return r;
  };
  CT.xmasBoxes = function () {
    var T = CT.XMAS_TREE, S = CT.XMAS_STAND, P = CT.XMAS_PLAQUE;
    return [[T.x - 2.4, T.z - 2.4, T.x + 2.4, T.z + 2.4], [S.x - 0.6, S.z - 0.6, S.x + 0.6, S.z + 0.6], [P.x - 1.1, P.z - 0.6, P.x + 1.1, P.z + 0.6]];
  };
  if (CT.buildWorld) {
    var baseBuildWorld = CT.buildWorld;
    CT.buildWorld = function () {
      var w = baseBuildWorld();
      if (CT.xmasSeason(new Date(), CT.xmasForced ? CT.xmasForced() : null) != null) w.boxes = w.boxes.concat(CT.xmasBoxes());
      return w;
    };
  }

  // ---------- the page's switches (?xmas=1/0, ?ceremony=preview, ?fake=1&player=2) ----------
  var PAGE = typeof location !== 'undefined' && typeof document !== 'undefined';
  var params = PAGE ? new URLSearchParams(location.search) : null;
  var LOCAL = PAGE && /^(localhost|127\.0\.0\.1|192\.168\.\d+\.\d+|10\.\d+\.\d+\.\d+)$/.test(location.hostname);
  var FAKE = LOCAL && params.get('fake') === '1';
  CT.xmasForced = function () {
    var q = params && params.get('xmas');
    return q === '1' ? true : q === '0' ? false : null;
  };
  // ?fake=1&player=2: a second pretend player in a second window (the same browser shares the pretend database)
  if (FAKE && params.get('player') === '2' && !G.__townFakeGoogle) G.__townFakeGoogle = { uid: 'uTest2', email: 'player2@example.com', name: 'Test Two' };
  var FAKE_NAMES = { uTest: 'Player One', uTest2: 'Player Two' };

  // ---------- 3-6. the page ----------
  // opts: { R, input, canvas, db(), uid(), TS(), toast(t), me(), nick(), look(), fake, store (localStorage), snap() }
  CT.xmasAttach = function (opts) {
    if (CT.xmasAttached || !PAGE || !G.BABYLON) return;
    CT.xmasAttached = true;
    var B = G.BABYLON, V3 = B.Vector3, C3 = B.Color3, C4 = B.Color4, R = opts.R, scene = R.scene, cam = R.camera;
    var mobile = !!(G.matchMedia && G.matchMedia('(pointer: coarse)').matches);
    var force = CT.xmasForced(), PREVIEW = params.get('ceremony') === 'preview';
    function $(id) { return document.getElementById(id); }
    function rgb(h) { var n = parseInt(String(h).replace('#', ''), 16); return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]; }
    function season() { return CT.xmasSeason(new Date(), force); }
    var seed = 11;
    function rnd() { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }

    // --- mesh helpers: flat shaded, painted vertex colors, merged (like render.js) ---
    function paintM(m, col, jit) {
      var n = m.getTotalVertices(), cols = new Float32Array(n * 4), c = typeof col === 'string' ? rgb(col) : col;
      jit = jit || 0;
      for (var i = 0; i < n; i += 3) {
        var j = 1 + (rnd() - 0.5) * 2 * jit;
        for (var k = 0; k < 3 && i + k < n; k++) { var o = (i + k) * 4; cols[o] = Math.min(1, c[0] * j); cols[o + 1] = Math.min(1, c[1] * j); cols[o + 2] = Math.min(1, c[2] * j); cols[o + 3] = 1; }
      }
      m.setVerticesData(B.VertexBuffer.ColorKind, cols);
      return m;
    }
    function fin(m, col, pos, rot, scl, jit) {
      if (scl) m.scaling = new V3(scl[0], scl[1], scl[2]);
      if (rot) m.rotation = new V3(rot[0], rot[1], rot[2]);
      if (pos) m.position = new V3(pos[0], pos[1], pos[2]);
      m.bakeCurrentTransformIntoVertices(); m.convertToFlatShadedMesh();
      return paintM(m, col, jit == null ? 0.03 : jit);
    }
    function Box(w, h, d, x, y, z, col, ry) { return fin(B.MeshBuilder.CreateBox('x', { width: w, height: h, depth: d }, scene), col, [x, y, z], [0, ry || 0, 0]); }
    function Cyl(h, dt, db, tess, x, y, z, col, rx, rz, ry) { return fin(B.MeshBuilder.CreateCylinder('x', { height: h, diameterTop: dt, diameterBottom: db, tessellation: tess }, scene), col, [x, y, z], [rx || 0, ry || 0, rz || 0]); }
    function Ball(r, x, y, z, col, sub, sx, sy, sz) { return fin(B.MeshBuilder.CreateIcoSphere('x', { radius: r, subdivisions: sub || 1 }, scene), col, [x, y, z], null, [sx || 1, sy || 1, sz || 1]); }
    function Bulb(r, x, y, z, col) { return fin(B.MeshBuilder.CreatePolyhedron('x', { type: 0, size: r }, scene), col, [x, y, z], [0.6, x + z, 0], null, 0); }   // a tiny 4-sided bulb (12 corners)
    function Torus(d, t, tess, x, y, z, col, rx, ry) { return fin(B.MeshBuilder.CreateTorus('x', { diameter: d, thickness: t, tessellation: tess }, scene), col, [x, y, z], [rx || 0, ry || 0, 0]); }
    function Prism(w, h, d, x, y, z, col) {     // the town's triangle roof shape (render.js), here for the snow caps
      var hw = w / 2, hd = d / 2, P = [-hw, 0, hd, hw, 0, hd, 0, h, hd, -hw, 0, -hd, hw, 0, -hd, 0, h, -hd];
      var I = [0, 1, 2, 5, 4, 3, 0, 2, 5, 0, 5, 3, 1, 4, 5, 1, 5, 2, 0, 3, 4, 0, 4, 1], m = new B.Mesh('x', scene), vd = new B.VertexData(), N = [];
      B.VertexData.ComputeNormals(P, I, N); vd.positions = P; vd.indices = I; vd.normals = N; vd.uvs = [0, 0, 1, 0, 0.5, 1, 0, 0, 1, 0, 0.5, 1]; vd.applyToMesh(m, true);
      return fin(m, col, [x, y, z]);
    }
    function Star(ro, ri, t, x, y, z, col, ry) {  // a five-pointed star, puffed out front and back
      var P = [0, 0, t, 0, 0, -t], I = [];
      for (var i = 0; i < 10; i++) { var a = Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? ri : ro; P.push(Math.cos(a) * r, Math.sin(a) * r, 0); }
      for (var k = 0; k < 10; k++) { var p = 2 + k, q = 2 + (k + 1) % 10; I.push(0, q, p, 1, p, q); }
      var m = new B.Mesh('x', scene), vd = new B.VertexData(), N = [];
      B.VertexData.ComputeNormals(P, I, N); vd.positions = P; vd.indices = I; vd.normals = N; vd.uvs = P.map(function () { return 0; }).slice(0, P.length / 3 * 2); vd.applyToMesh(m, true);
      return fin(m, col, [x, y, z], [0, ry || 0, 0], null, 0);
    }
    function merge(list, name, mat, parent) {
      list = list.filter(Boolean); if (!list.length) return null;
      var m = B.Mesh.MergeMeshes(list, true, true, undefined, false, false);
      m.name = name; m.material = mat; m.isPickable = false; if (parent) m.parent = parent;
      return m;
    }
    var vmat = new B.StandardMaterial('xmas_vc', scene); vmat.diffuseColor = new C3(1, 1, 1); vmat.specularColor = new C3(0.03, 0.03, 0.03);
    function glowMat(name) { var m = new B.StandardMaterial(name, scene); m.disableLighting = true; m.diffuseColor = new C3(0, 0, 0); m.emissiveColor = new C3(1, 1, 1); m.specularColor = new C3(0, 0, 0); return m; }
    var lampA = glowMat('xmas_lampA'), lampB = glowMat('xmas_lampB'), lampOff = glowMat('xmas_lampOff');
    lampOff.emissiveColor = new C3(0.16, 0.16, 0.18);
    var BULBS = ['#ff3b3b', '#38d46a', '#ffd23f', '#4aa3ff', '#ff6fc8', '#fff4d6'];
    function textTex(name, W, H, draw) {
      var t = new B.DynamicTexture(name, { width: W, height: H }, scene, true), g = t.getContext();
      draw(g, W, H); t.update(); return t;
    }
    function fitFont(g, text, maxW, px, bold) {
      g.font = (bold ? 'bold ' : '') + px + 'px "Trebuchet MS", sans-serif';
      while (px > 10 && g.measureText(text).width > maxW) { px -= 2; g.font = (bold ? 'bold ' : '') + px + 'px "Trebuchet MS", sans-serif'; }
      return px;
    }

    // ============ 4a. the big tree, the stand and the plaque (shown all season; dark until lit) ============
    var T = CT.XMAS_TREE, seasonRoot = new B.TransformNode('xmas_season', scene);
    var litRoot = new B.TransformNode('xmas_lit', scene);      // everything that appears only once the town is lit
    var tree = new B.TransformNode('xmas_tree', scene); tree.parent = seasonRoot; tree.position.set(T.x, 0, T.z); tree.rotation.y = T.face;
    (function () {
      var L = [Cyl(1.6, 1.0, 1.3, 8, 0, 0.8, 0, '#7a4e2d'), Cyl(0.5, 5.6, 6.2, 12, 0, 0.25, 0, '#e8e2d6')];    // trunk, and a snowy base ring
      CT.XMAS_TIERS.forEach(function (t, i) { L.push(Cyl(t[1], 0, t[2], 9, 0, t[0] + t[1] / 2, 0, i % 2 ? '#2a7a45' : '#2f8a4c', 0, 0, i * 0.35)); });
      merge(L, 'xmas_tree_m', vmat, tree);
    })();
    // the bulbs, in 8 rings from the bottom to the top: each ring its own mesh, so they light one after another
    var rings = [];
    [2.0, 3.2, 4.4, 5.6, 6.9, 8.1, 9.4, 10.7].forEach(function (y, ri) {
      var r = CT.xmasTreeRadius(y) + 0.12, n = Math.max(7, Math.round(2 * Math.PI * r / 0.8)), L = [];
      for (var i = 0; i < n; i++) { var a = i / n * 2 * Math.PI + ri * 0.4, yy = y + Math.sin(a * 2) * 0.12; L.push(Bulb(0.15, Math.sin(a) * r, yy, Math.cos(a) * r, BULBS[(i + ri) % BULBS.length])); }
      var m = merge(L, 'xmas_ring' + ri, lampOff, tree); rings.push(m);
    });
    var starMat = new B.StandardMaterial('xmas_star', scene); starMat.diffuseColor = new C3(0.85, 0.7, 0.25); starMat.specularColor = new C3(0.3, 0.3, 0.2); starMat.emissiveColor = new C3(0.15, 0.12, 0.04);
    var star = Star(1.0, 0.45, 0.28, 0, 13.6, 0, '#ffd84a'); star.material = starMat; star.parent = tree; star.name = 'xmas_star_m';
    // the two named ornaments (front of the tree, facing the gazebo), filled in when the tree is lit
    var specials = [];
    // each hangs under a branch brim (where the tree is widest), so it and its name show from the front
    [[-1.3, 3.75, 3.35], [1.0, 6.45, 2.55]].forEach(function (p, i) {
      var root = new B.TransformNode('xmas_sp' + i, scene); root.parent = tree;
      root.position.set(p[0], p[1], p[2]);
      var ball = B.MeshBuilder.CreateIcoSphere('xmas_spb' + i, { radius: 0.62, subdivisions: 2 }, scene); ball.parent = root; ball.isPickable = false;
      var bm = new B.StandardMaterial('xmas_spm' + i, scene); bm.specularColor = new C3(0.5, 0.5, 0.5); bm.specularPower = 24; ball.material = bm;
      var cap = Cyl(0.24, 0.22, 0.26, 8, 0, 0.66, 0, '#d9c27a'); cap.material = vmat; cap.parent = root;
      var lab = B.MeshBuilder.CreatePlane('xmas_spl' + i, { width: 2.4, height: 0.6 }, scene);
      lab.parent = root; lab.position.set(0, -0.98, 0.35); lab.rotation.y = Math.PI; lab.isPickable = false;
      var lm = new B.StandardMaterial('xmas_splm' + i, scene); lm.emissiveColor = new C3(1, 1, 1); lm.disableLighting = true; lm.specularColor = new C3(0, 0, 0);
      lm.diffuseTexture = textTex('xmas_splt' + i, 512, 128, function () {}); lm.diffuseTexture.hasAlpha = true; lm.useAlphaFromDiffuseTexture = true; lab.material = lm;
      specials.push({ root: root, mat: bm, lab: lab, tex: lm.diffuseTexture, key: '' });
    });
    function drawSpecial(s, name, col) {
      var key = name + '|' + col; if (s.key === key) return; s.key = key;
      var c = rgb(col); s.mat.diffuseColor = new C3(c[0], c[1], c[2]); s.mat.emissiveColor = new C3(c[0] * 0.35, c[1] * 0.35, c[2] * 0.35);
      var g = s.tex.getContext(); g.clearRect(0, 0, 512, 128);
      var px = fitFont(g, name, 470, 64, true); g.textAlign = 'center'; g.textBaseline = 'middle';
      g.lineWidth = Math.max(6, px / 6); g.strokeStyle = '#3a2a1a'; g.strokeText(name, 256, 66); g.fillStyle = '#ffffff'; g.fillText(name, 256, 66);
      s.tex.update();
    }
    // the stand: a little wooden post with a big red button on top and a sign
    var S = CT.XMAS_STAND, stand = new B.TransformNode('xmas_stand', scene); stand.parent = seasonRoot; stand.position.set(S.x, 0, S.z); stand.rotation.y = T.face - 0.5;
    merge([Cyl(1.0, 0.9, 1.1, 8, 0, 0.5, 0, '#8a5a35'), Cyl(0.12, 1.1, 1.1, 8, 0, 1.06, 0, '#f3e6c8'), Ball(0.36, 0, 1.15, 0, '#e8414b', 2, 1, 0.55, 1),
      Cyl(1.8, 0.14, 0.14, 6, 0.75, 1.9, 0, '#8a5a35')], 'xmas_stand_m', vmat, stand);
    var standSign = B.MeshBuilder.CreatePlane('xmas_standsign', { width: 1.9, height: 0.8 }, scene);
    standSign.parent = stand; standSign.position.set(0.75, 2.7, 0.08); standSign.rotation.y = Math.PI; standSign.isPickable = false;
    var ssm = new B.StandardMaterial('xmas_ssm', scene); ssm.emissiveColor = new C3(0.6, 0.6, 0.6); ssm.specularColor = new C3(0, 0, 0);
    ssm.diffuseTexture = textTex('xmas_sst', 512, 216, function (g, W, H) {
      g.fillStyle = '#fff7e0'; g.fillRect(0, 0, W, H); g.strokeStyle = '#e8414b'; g.lineWidth = 14; g.strokeRect(7, 7, W - 14, H - 14);
      g.fillStyle = '#2f6e3a'; g.textAlign = 'center'; g.textBaseline = 'middle'; fitFont(g, 'Light the tree', 460, 70, true); g.fillText('Light the tree', W / 2, 78);
      g.fillStyle = '#7a4e2d'; fitFont(g, 'Two friends, press together!', 460, 40, true); g.fillText('Two friends, press together!', W / 2, 152);
    });
    standSign.material = ssm;
    // the plaque: one line a season ("Lit by A and B, Christmas <year>"), kept year after year
    var P0 = CT.XMAS_PLAQUE, plaque = new B.TransformNode('xmas_plaque', scene); plaque.parent = seasonRoot; plaque.position.set(P0.x, 0, P0.z); plaque.rotation.y = T.face + 0.45;
    merge([Cyl(1.0, 0.16, 0.16, 6, -0.95, 0.5, 0, '#6b4a2e'), Cyl(1.0, 0.16, 0.16, 6, 0.95, 0.5, 0, '#6b4a2e'), Box(2.5, 1.35, 0.14, 0, 1.55, 0, '#8a5a35')], 'xmas_plaque_m', vmat, plaque);
    var plq = B.MeshBuilder.CreatePlane('xmas_plq', { width: 2.3, height: 1.18 }, scene);
    plq.parent = plaque; plq.position.set(0, 1.55, 0.08); plq.rotation.y = Math.PI; plq.isPickable = false;
    var plm = new B.StandardMaterial('xmas_plm', scene); plm.emissiveColor = new C3(0.6, 0.6, 0.6); plm.specularColor = new C3(0, 0, 0);
    plm.diffuseTexture = textTex('xmas_plt', 512, 264, function () {}); plq.material = plm;
    var plaqueKey = null;
    function drawPlaque(lines) {
      var key = JSON.stringify(lines); if (key === plaqueKey) return; plaqueKey = key;
      var g = plm.diffuseTexture.getContext(), W = 512, H = 264;
      g.fillStyle = '#c79a62'; g.fillRect(0, 0, W, H); g.strokeStyle = '#7a4e2d'; g.lineWidth = 10; g.strokeRect(5, 5, W - 10, H - 10);
      g.fillStyle = '#4a2e16'; g.textAlign = 'center'; g.textBaseline = 'middle';
      fitFont(g, 'Our Christmas tree', 440, 40, true); g.fillText('Our Christmas tree', W / 2, 36);
      var show = lines.slice(-3), rowH = show.length > 2 ? 64 : show.length > 1 ? 86 : 110;
      if (!show.length) { g.font = 'italic 30px "Trebuchet MS", sans-serif'; g.fillText('Waiting to be lit...', W / 2, 150); }
      show.forEach(function (l, i) {     // "Christmas <year>" in bold, the names under it
        var m = /^Lit by (.*), Christmas (\d{4})$/.exec(l), y0 = 70 + i * rowH + rowH * 0.3;
        fitFont(g, m ? 'Christmas ' + m[2] : l, 460, show.length > 2 ? 26 : 32, true); g.fillText(m ? 'Christmas ' + m[2] : l, W / 2, y0);
        if (m) { fitFont(g, 'Lit by ' + m[1], 470, show.length > 2 ? 24 : 30, false); g.fillText('Lit by ' + m[1], W / 2, y0 + (show.length > 2 ? 27 : 36)); }
      });
      plm.diffuseTexture.update();
    }
    // the banner over the square: "Lit by A and B" (for a few days after the lighting)
    var banner = B.MeshBuilder.CreatePlane('xmas_banner', { width: 11, height: 2.0 }, scene);
    banner.parent = litRoot; banner.position.set(T.x, 16.2, T.z); banner.billboardMode = B.Mesh.BILLBOARDMODE_Y; banner.isPickable = false;
    var bnm = new B.StandardMaterial('xmas_bnm', scene); bnm.emissiveColor = new C3(1, 1, 1); bnm.disableLighting = true; bnm.specularColor = new C3(0, 0, 0); bnm.backFaceCulling = false;
    bnm.diffuseTexture = textTex('xmas_bnt', 1024, 186, function () {}); bnm.diffuseTexture.hasAlpha = true; bnm.useAlphaFromDiffuseTexture = true; banner.material = bnm;
    var bannerKey = null;
    function drawBanner(text) {
      if (text === bannerKey) return; bannerKey = text;
      var g = bnm.diffuseTexture.getContext(), W = 1024, H = 186;
      g.clearRect(0, 0, W, H);
      g.fillStyle = '#c8283a'; g.beginPath(); g.moveTo(40, 20); g.lineTo(W - 40, 20); g.lineTo(W - 4, H / 2); g.lineTo(W - 40, H - 20); g.lineTo(40, H - 20); g.lineTo(4, H / 2); g.closePath(); g.fill();
      g.strokeStyle = '#ffd84a'; g.lineWidth = 8; g.stroke();
      g.fillStyle = '#ffffff'; g.textAlign = 'center'; g.textBaseline = 'middle'; fitFont(g, text, W - 140, 84, true); g.fillText(text, W / 2, H / 2 + 4);
      bnm.diffuseTexture.update();
    }

    // ============ 4b. the decorated town: one mesh of things and one of lights for each square (lit street by street) ============
    var chunks = [];      // { id, x, z, deco, lights, on }
    var cellRoots = [];
    function addChunk(id, x, z, face, things, lights) {
      var root = new B.TransformNode('xmas_c_' + id, scene); root.parent = litRoot; root.position.set(x, 0, z); root.rotation.y = face;
      var ch = { id: id, x: x, z: z, root: root, on: true };
      ch.deco = merge(things, 'xmas_d_' + id, vmat, root);
      ch.lightsA = merge(lights.filter(function (l, i) { return i % 2 === 0; }), 'xmas_la_' + id, lampA, root);
      ch.lightsB = merge(lights.filter(function (l, i) { return i % 2 === 1; }), 'xmas_lb_' + id, lampB, root);
      chunks.push(ch); cellRoots.push(root);
      return ch;
    }
    function bulbsAlong(out, x0, y0, z0, x1, y1, z1, gap, sag) {
      var len = Math.hypot(x1 - x0, y1 - y0, z1 - z0), n = Math.max(2, Math.round(len / gap));
      for (var i = 0; i <= n; i++) {
        var f = i / n, s = sag ? Math.sin(f * Math.PI) * sag : 0;
        out.push(Bulb(0.2, x0 + (x1 - x0) * f, y0 + (y1 - y0) * f - s, z0 + (z1 - z0) * f, BULBS[out.length % BULBS.length]));
      }
    }
    function wreath(out, x, y, z, d) {
      out.push(Torus(d, d * 0.26, 7, x, y, z, '#2b7d3f', Math.PI / 2));
      for (var i = 0; i < 6; i++) { var a = i / 6 * 2 * Math.PI; out.push(Bulb(d * 0.09, x + Math.cos(a) * d / 2, y + Math.sin(a) * d / 2, z + d * 0.12, i % 2 ? '#e8414b' : '#ffd23f')); }
      out.push(Box(d * 0.36, d * 0.2, d * 0.1, x, y - d * 0.48, z + d * 0.12, '#e8414b'), Box(d * 0.12, d * 0.32, d * 0.08, x - d * 0.1, y - d * 0.66, z + d * 0.12, '#c8283a'), Box(d * 0.12, d * 0.32, d * 0.08, x + d * 0.1, y - d * 0.66, z + d * 0.12, '#c8283a'));
    }
    function snowman(out, x, z, s, ry) {
      s = s || 1;
      out.push(Ball(0.75 * s, x, 0.7 * s, z, '#f7f9fc', 0), Ball(0.55 * s, x, 1.75 * s, z, '#f7f9fc', 0), Ball(0.4 * s, x, 2.55 * s, z, '#f7f9fc', 0));
      var c = Math.cos(ry || 0), sn = Math.sin(ry || 0);
      function at(lx, ly, lz) { return [x + lx * c + lz * sn, ly, z - lx * sn + lz * c]; }
      var n = at(0, 2.55 * s, 0.42 * s); out.push(Cyl(0.35 * s, 0, 0.13 * s, 6, n[0], n[1], n[2], '#f08a24', Math.PI / 2, 0, ry));
      var h = at(0, 2.95 * s, 0); out.push(Cyl(0.08 * s, 0.75 * s, 0.75 * s, 8, h[0], h[1], h[2], '#2b2b33'), Cyl(0.45 * s, 0.48 * s, 0.48 * s, 8, h[0], h[1] + 0.25 * s, h[2], '#2b2b33'));
      var sc = at(0, 2.18 * s, 0); out.push(Cyl(0.18 * s, 0.74 * s, 0.8 * s, 8, sc[0], sc[1], sc[2], '#e8414b'));
      [-0.13, 0.13].forEach(function (ex) { var e = at(ex * s, 2.66 * s, 0.36 * s); out.push(Box(0.09 * s, 0.09 * s, 0.05 * s, e[0], e[1], e[2], '#222222', ry)); });
    }
    function drift(out, x, z, w, d) { out.push(Ball(1, x, 0.02, z, '#f3f6fb', 1, w, 0.3, d)); }
    function miniTree(out, lights, x, z, s) {
      out.push(Cyl(0.8 * s, 0.4 * s, 0.5 * s, 6, x, 0.4 * s, z, '#7a4e2d'));
      [[0.8, 2.4, 3.4], [2.2, 2.1, 2.6], [3.5, 1.8, 1.7]].forEach(function (t) { out.push(Cyl(t[1] * s, 0, t[2] * s, 8, x, (t[0] + t[1] / 2) * s, z, '#2f8a4c')); });
      out.push(Star(0.45 * s, 0.2 * s, 0.12 * s, x, 5.55 * s, z, '#ffd84a'));
      for (var i = 0; i < 14; i++) { var a = i * 2.4, y = (1.0 + i * 0.26) * s, r = (1.7 - i * 0.11) * s; lights.push(Bulb(0.15, x + Math.sin(a) * r, y, z + Math.cos(a) * r, BULBS[i % BULBS.length])); }
    }
    // one building's decorations, in its own coordinates (from its shape: roofs get snow caps and lights, doors get wreaths)
    function dressShape(parts, out, lights) {
      parts.forEach(function (q) {
        if (q.k === 'prism' && q.c === 'roof') {
          var f = 0.58;
          out.push(Prism((q.w + 0.2) * f, q.h * f + 0.08, q.d + 0.2, q.x, q.y + q.h * (1 - f) - 0.03, q.z, '#f7f9fc'));
          var fz = q.z + q.d / 2 + 0.12, hw = q.w / 2;
          bulbsAlong(lights, q.x - hw, q.y + 0.05, fz, q.x, q.y + q.h, fz, 0.85, 0);
          bulbsAlong(lights, q.x + hw, q.y + 0.05, fz, q.x, q.y + q.h, fz, 0.85, 0);
          bulbsAlong(lights, q.x - hw, q.y - 0.12, fz, q.x + hw, q.y - 0.12, fz, 0.8, 0.25);
        } else if (q.k === 'cone' && q.c === 'roof' && !q.dt && q.tess === 4) {
          out.push(Cyl(q.h * 0.55 + 0.06, 0, q.db * 0.55 + 0.15, 4, q.x, q.y + q.h * 0.45 + (q.h * 0.55 + 0.06) / 2 - 0.02, q.z, '#f7f9fc', 0, 0, q.ry || 0));
        } else if (q.k === 'cone' && q.c === 'roof' && q.tess === 4 && q.dt && q.db > 12) {
          var hs = q.db / 2 / Math.SQRT2 + 0.12, y = q.y + 0.02;      // the Bank's big roof: a square of lights at its eaves
          [[-hs, -hs, hs, -hs], [hs, -hs, hs, hs], [hs, hs, -hs, hs], [-hs, hs, -hs, -hs]].forEach(function (e) { bulbsAlong(lights, q.x + e[0], y, q.z + e[1], q.x + e[2], y, q.z + e[3], 0.8, 0.2); });
        } else if (q.k === 'box' && q.c === 'roof' && q.w > 6 && q.d > 4 && q.h < 1) {
          out.push(Box(q.w + 0.1, 0.16, q.d + 0.1, q.x, q.y + q.h / 2 + 0.07, q.z, '#f7f9fc'));
          var fz2 = q.z + q.d / 2 + 0.1;
          bulbsAlong(lights, q.x - q.w / 2, q.y - 0.15, fz2, q.x + q.w / 2, q.y - 0.15, fz2, 0.8, 0.22);
        } else if (q.k === 'door') {
          if (q.dbl) { wreath(out, q.x - q.w / 4, q.h * 0.66, q.z + 0.16, Math.min(0.85, q.w * 0.42)); wreath(out, q.x + q.w / 4, q.h * 0.66, q.z + 0.16, Math.min(0.85, q.w * 0.42)); }
          else wreath(out, q.x, q.h * 0.68, q.z + 0.16, Math.min(0.95, q.w * 0.6));
        } else if (q.k === 'board') {
          out.push(Box(3.7, 0.18, 0.3, q.x, q.y + 0.92, q.z, '#f7f9fc'));             // snow on top of each sign
          bulbsAlong(lights, q.x - 1.8, q.y + 0.88, q.z + 0.12, q.x + 1.8, q.y + 0.88, q.z + 0.12, 0.6, 0);
        }
      });
    }
    // the first block: each place, the Town Center (gazebo lights and garland, snowmen, drifts)
    CT.PLACES.forEach(function (p) {
      var things = [], lights = [];
      dressShape(CT.shapeOf(p).parts, things, lights);
      if (p.id === 'snow' || p.id === 'house' || p.id === 'grocery') snowman(things, p.id === 'snow' ? 9 : -9, 12, 0.9, 0.3);
      addChunk(p.id, p.x, p.z, p.face, things, lights);
    });
    (function () {
      var things = [], lights = [];
      for (var i = 0; i < 16; i++) { var a = i / 16 * 2 * Math.PI, b = (i + 1) / 16 * 2 * Math.PI; bulbsAlong(lights, Math.cos(a) * 4.9, 4.2, Math.sin(a) * 4.9, Math.cos(b) * 4.9, 4.2, Math.sin(b) * 4.9, 0.7, 0.18); }
      things.push(Torus(9.6, 0.34, 14, 0, 4.15, 0, '#2b7d3f'));
      for (var k = 0; k < 8; k++) { var a2 = k / 8 * 2 * Math.PI + 0.39; things.push(Box(0.55, 0.3, 0.12, Math.cos(a2) * 4.15, 3.75, Math.sin(a2) * 4.15, '#e8414b', -a2 + Math.PI / 2)); }
      snowman(things, 13.5, 13, 1, -0.6); snowman(things, -14.5, 12.5, 0.85, 0.6);
      drift(things, 16, -16, 2.2, 1.3); drift(things, 17, 4, 1.4, 2.4);
      addChunk('center', 0, 0, 0, things, lights);
    })();
    // the West Block (westblock.js): the lots get lights strung between their cones, the center a tree, the forest snow
    (CT.WEST || []).forEach(function (w) {
      var things = [], lights = [];
      dressShape(CT.westShapeOf ? CT.westShapeOf(w).parts : [], things, lights);
      if (w.kind === 'lot' || w.kind === 'dollhouse') {
        var s = 9, cs = [[-s, -s], [s, -s], [s, s], [-s, s]];
        for (var i = 0; i < 4; i++) { var a = cs[i], b = cs[(i + 1) % 4]; bulbsAlong(lights, a[0], 0.95, a[1], b[0], 0.95, b[1], 0.8, 0.35); }
        if (w.spot % 2) snowman(things, 4, 4, 0.8, 0.4); else miniTree(things, lights, -3, -3, 0.75);
      } else if (w.kind === 'center') {
        things.push(Torus(8.2, 0.36, 14, 0, 0.66, 0, '#2b7d3f'));
        for (var k = 0; k < 20; k++) { var a3 = k / 20 * 2 * Math.PI; lights.push(Bulb(0.17, Math.cos(a3) * 4.1, 0.85, Math.sin(a3) * 4.1, BULBS[k % BULBS.length])); }
        miniTree(things, lights, 0, -9, 1.1); snowman(things, 9, 6, 1, -0.7);
      } else if (w.kind === 'forest') { snowman(things, -3, 6, 0.9, 1.2); }
      addChunk(w.id, w.x, w.z, w.face, things, lights);
    });
    // which squares the cinematic lights first: by when its fly-over passes them
    var CHUNK_T = {};

    // --- the snow on the ground: the grass of the town's own ground meshes turns white (no extra meshes) ---
    var groundCols = [];
    (function () {
      scene.meshes.forEach(function (m) {
        if (!/^(ground|west_ground_m|place_forest_m|west_forest_m)$/.test(m.name)) return;
        var c = m.getVerticesData(B.VertexBuffer.ColorKind), p = m.getVerticesData(B.VertexBuffer.PositionKind);
        if (!c || !p) return;
        var wm = m.computeWorldMatrix(true), snow = new Float32Array(c), tmp = new V3(), n = p.length / 3, s2 = 5;
        for (var t = 0; t + 2 < n; t += 3) {
          var low = true, green = true;
          for (var k = 0; k < 3; k++) {
            var v = t + k; V3.TransformCoordinatesFromFloatsToRef(p[v * 3], p[v * 3 + 1], p[v * 3 + 2], wm, tmp);
            if (tmp.y > 0.06) low = false;
            if (!(c[v * 4 + 1] > c[v * 4] + 0.08 && c[v * 4 + 1] > c[v * 4 + 2] + 0.08)) green = false;
          }
          if (!low || !green) continue;
          s2 = (s2 * 16807) % 2147483647; var j = 0.97 + (s2 / 2147483647) * 0.04;
          for (var k2 = 0; k2 < 3; k2++) { var o = (t + k2) * 4; snow[o] = 0.9 * j; snow[o + 1] = 0.93 * j; snow[o + 2] = 0.97 * j; }
        }
        groundCols.push({ m: m, day: c, snow: snow });
      });
    })();
    var snowOn = null;
    function groundSnow(on) {
      if (on === snowOn) return; snowOn = on;
      groundCols.forEach(function (g) { g.m.setVerticesData(B.VertexBuffer.ColorKind, on ? g.snow : g.day); });
    }

    // --- falling snow: one small particle system that follows the camera ---
    var flake = new B.DynamicTexture('xmas_flake', { width: 64, height: 64 }, scene, false), fg = flake.getContext();
    var grd = fg.createRadialGradient(32, 32, 2, 32, 32, 30); grd.addColorStop(0, 'rgba(255,255,255,1)'); grd.addColorStop(0.5, 'rgba(255,255,255,0.8)'); grd.addColorStop(1, 'rgba(255,255,255,0)');
    fg.fillStyle = grd; fg.fillRect(0, 0, 64, 64); flake.update(); flake.hasAlpha = true;
    var snowPs = new B.ParticleSystem('xmas_snow', mobile ? 380 : 650, scene);
    snowPs.particleTexture = flake; snowPs.emitter = new V3(0, 0, 0);
    snowPs.minEmitBox = new V3(-34, 14, -34); snowPs.maxEmitBox = new V3(34, 24, 34);
    snowPs.color1 = new C4(1, 1, 1, 0.95); snowPs.color2 = new C4(0.92, 0.95, 1, 0.8); snowPs.colorDead = new C4(1, 1, 1, 0);
    snowPs.minSize = 0.12; snowPs.maxSize = 0.3; snowPs.minLifeTime = 9; snowPs.maxLifeTime = 13;
    snowPs.emitRate = mobile ? 32 : 55; snowPs.gravity = new V3(0, -0.4, 0);
    snowPs.direction1 = new V3(-0.35, -1.2, -0.2); snowPs.direction2 = new V3(0.35, -1.8, 0.3); snowPs.minEmitPower = 1; snowPs.maxEmitPower = 1.4;
    snowPs.minAngularSpeed = -1; snowPs.maxAngularSpeed = 1; snowPs.blendMode = B.ParticleSystem.BLENDMODE_STANDARD;
    var snowing = false;
    function snowFall(on) { if (on === snowing) return; snowing = on; if (on) { snowPs.start(); } else { snowPs.stop(); snowPs.reset(); } }

    // --- the winter evening: the town's own two lights dim, the sky turns dusky blue (only outside; rooms stay as they are) ---
    var hemi = scene.getLightByName('hemi'), sun = scene.getLightByName('sun');
    var DAY = { hemi: hemi ? hemi.intensity : 0.78, sun: sun ? sun.intensity : 0.55, sky: scene.clearColor.clone(), ground: hemi ? hemi.groundColor.clone() : null };
    var NIGHT_SKY = new C4(0.1, 0.13, 0.27, 1), dusk = -1;
    function evening(k) {
      k = Math.max(0, Math.min(1, k)); if (Math.abs(k - dusk) < 0.002) return; dusk = k;
      if (hemi) { hemi.intensity = DAY.hemi + (0.5 - DAY.hemi) * k; hemi.diffuse = new C3(1 - 0.22 * k, 0.98 - 0.12 * k, 0.95 + 0.05 * k); }
      if (sun) sun.intensity = DAY.sun + (0.16 - DAY.sun) * k;
      scene.clearColor = new C4(DAY.sky.r + (NIGHT_SKY.r - DAY.sky.r) * k, DAY.sky.g + (NIGHT_SKY.g - DAY.sky.g) * k, DAY.sky.b + (NIGHT_SKY.b - DAY.sky.b) * k, 1);
    }

    // ============ 3. state from the database: the season's record, who is ready, everybody's decorations ============
    var st = { all: {}, season: season(), lit: null, readyNow: [], offset: 0, admin: false };
    var show = { lit: false, chunksOn: true, preview: null };      // what is drawn (the cinematic and the preview change it for a while)
    function serverNow() { return Date.now() + st.offset; }
    function myUid() { return opts.uid ? opts.uid() : null; }
    function nameOf(uid, fallback) {
      var nm = st.all.names && st.all.names[uid];
      if (nm) return CT.xmasNameClean(nm);
      if (opts.fake && FAKE_NAMES[uid]) return FAKE_NAMES[uid];
      return CT.xmasNameClean(fallback);
    }
    function myName() { return nameOf(myUid(), opts.nick ? opts.nick() : ''); }
    function myColor() { var l = opts.look ? opts.look() : null; if (opts.fake && myUid() === 'uTest2') return '#4fb3e8'; return CT.xmasColorClean(l && l.outfitColor); }   // fake: player 2 in blue
    function litFor(y) { var l = st.all.lit; return l && l[y] && l[y].at ? l[y] : null; }
    function litNames(rec) {
      if (!rec) return [];
      var out = [nameOf(rec.by && rec.by.a, rec.n && rec.n.a)];
      if (rec.by && rec.by.b) out.push(nameOf(rec.by.b, rec.n && rec.n.b));
      return out;
    }
    function namesText(list) { return list.length > 1 ? list[0] + ' and ' + list[1] : list[0] || ''; }
    function plaqueLines() {
      var l = st.all.lit || {};
      return Object.keys(l).filter(function (y) { return /^\d{4}$/.test(y) && l[y] && l[y].at; }).sort().map(function (y) { return 'Lit by ' + namesText(litNames(l[y])) + ', Christmas ' + y; });
    }

    // what to draw now: season, lit, and the named ornaments, banner, plaque
    function applyState() {
      var s = st.season, rec = show.preview ? show.preview.rec : st.lit;
      if (cine) { drawPlaque(plaqueLines()); return; }       // the cinematic shows things in its own order
      seasonRoot.setEnabled(s != null);
      var lit = s != null && (show.preview ? show.preview.lit : !!rec);
      show.lit = lit;
      litRoot.setEnabled(lit);
      drawPlaque(show.preview ? plaqueLines().concat(show.preview.lit ? ['Lit by ' + namesText(show.preview.names) + ', Christmas ' + s] : []) : plaqueLines());
      var names = show.preview ? show.preview.names : litNames(rec), cols = rec ? [rec.c && rec.c.a, rec.c && rec.c.b] : [];
      specials.forEach(function (sp, i) { var on = lit && !!names[i]; sp.root.setEnabled(on); if (on) drawSpecial(sp, names[i], CT.xmasColorClean(cols[i])); });
      var bannerOn = lit && rec && (show.preview || serverNow() - rec.at < CT.XMAS_BANNER_MS);
      banner.setEnabled(!!bannerOn); if (bannerOn) drawBanner('Lit by ' + namesText(names));
      if (!cine) lightTree(lit ? 99 : -1);
      drawDecos();
    }
    function lightTree(k) {         // k = how many rings are lit (99 = all and the star)
      rings.forEach(function (r, i) { r.material = i < k ? (i % 2 ? lampB : lampA) : lampOff; });
      var on = k >= rings.length;
      starMat.emissiveColor = on ? new C3(1, 0.82, 0.3) : new C3(0.15, 0.12, 0.04);
    }

    // --- the shared data: one listener on cutesy/xmas (the season record, ready flags, everybody's decorations) ---
    var dbRef = null;
    function listen() {
      var db = opts.db(); if (!db || dbRef) return;
      dbRef = db.ref(CT.XMAS_PATH);
      Promise.resolve(db.ref('.info/serverTimeOffset').once('value')).then(function (sn) { st.offset = (sn && sn.val()) || 0; }).catch(function () {});
      dbRef.on('value', function (sn) {
        var was = st.lit;
        st.all = sn.val() || {};
        st.season = season();
        st.lit = st.season != null ? litFor(st.season) : null;
        st.admin = !!(myUid() && st.all.admins && st.all.admins[myUid()]) || (opts.fake && params.get('xmasadmin') === '1');
        loadMine();
        if (!was && st.lit && playing() && !show.preview && st.lit.at && serverNow() - st.lit.at < 60000) startCine({ names: litNames(st.lit), rec: st.lit, real: true });
        checkReady();
        applyState(); refreshUi();
      }, function () { /* no rule yet: the town stays as it is (dark tree, nothing shared) */ });
    }
    function playing() { return opts.playing ? opts.playing() : true; }

    // --- the Light button: ready flag, the 5-second window, the pair ---
    var press = { on: false, t0: 0, timer: null, ref: null, writing: false };
    function pressLight() {
      var uid = myUid(), db = opts.db(), s = st.season;
      if (!uid || !db || s == null || st.lit || press.on) return;
      audioWake();
      press.on = true; press.t0 = Date.now();
      press.ref = db.ref(CT.XMAS_PATH + '/ready/' + uid);
      try { press.ref.onDisconnect().remove(); } catch (e) { /* ignore */ }
      Promise.resolve(press.ref.set({ at: opts.TS(), y: String(s), n: myName(), c: myColor() })).catch(function () { opts.toast('The tree can\'t hear you right now. Try again in a moment.'); endPress(false); });
      clearTimeout(press.timer);
      press.timer = setTimeout(function () { if (press.on && !st.lit) { endPress(true); opts.toast('Your friend wasn\'t ready in time. Press together!'); } }, CT.XMAS_WINDOW_MS + 300);
      chime(0, 72, 0.25);
      refreshUi();
    }
    function endPress(clear) {
      clearTimeout(press.timer); press.on = false;
      if (clear && press.ref) { Promise.resolve(press.ref.remove()).catch(function () {}); try { press.ref.onDisconnect().cancel(); } catch (e) { /* ignore */ } }
      refreshUi();
    }
    function checkReady() {
      var s = st.season, uid = myUid();
      st.readyNow = s != null ? CT.xmasReadyNow(st.all.ready, s, serverNow()) : [];
      if (st.lit) { if (press.on) endPress(true); return; }
      var pair = CT.xmasPair(st.readyNow);
      if (!pair || !press.on || press.writing || (pair[0].uid !== uid && pair[1].uid !== uid)) return;
      // both pressed: light it (a transaction, so the season is lit once, whoever is first)
      press.writing = true;
      var db = opts.db();
      Promise.resolve(db.ref(CT.XMAS_PATH + '/lit/' + s).transaction(function (cur) {
        if (cur && cur.at) return undefined;
        var rec = CT.xmasLitRecord(pair, opts.TS());
        return rec;
      })).catch(function () { opts.toast('The tree can\'t light right now. Try again in a moment.'); })
        .then(function () { press.writing = false; });
    }
    function adminLight() {
      var uid = myUid(), db = opts.db(), s = st.season;
      if (!uid || !db || s == null || st.lit || !st.admin) return;
      audioWake();
      Promise.resolve(db.ref(CT.XMAS_PATH + '/lit/' + s).transaction(function (cur) {
        if (cur && cur.at) return undefined;
        return CT.xmasLitRecord([{ uid: uid, n: myName(), c: myColor() }], opts.TS());
      })).catch(function () { opts.toast('Only the town owner can do that.'); });
    }
    // ready flags go stale on their own: look again every half second while somebody is ready
    setInterval(function () { if (st.season != null && !st.lit && (press.on || (st.readyNow && st.readyNow.length))) { checkReady(); refreshUi(); } }, 500);

    // ============ 5. the cinematic (a scripted camera path, the same every time) ============
    var cine = null;
    var CINE_LEN = 24;
    // keyframes: [time, camera x, y, z, look-at x, y, z]. The tree is at (0, -13); the first block spans x -84..84,
    // the West Block x 84..240 (world x runs to the left when you face the top row)
    function treeKey(t, lx, y, lz, ly) {     // a keyframe near the tree, in the tree's own coordinates (front = +z)
      var c = Math.cos(T.face), s = Math.sin(T.face);
      return [t, T.x + lx * c + lz * s, y, T.z - lx * s + lz * c, T.x, ly, T.z];
    }
    var KEYS = [
      treeKey(0.0, 3.0, 1.6, 7.8, 2.2),            // close on the dark tree, low
      treeKey(3.4, 2.6, 2.0, 7.2, 2.4),
      treeKey(5.2, 2.0, 5.2, 6.9, 5.6),            // the lights climb, and the camera rises with them...
      treeKey(6.6, 1.4, 8.6, 7.0, 9.0),
      treeKey(7.8, 1.0, 12.4, 8.0, 12.8),          // ...to the star
      treeKey(9.0, -5.0, 9.0, 22.0, 8.0),          // pull back: the whole tree and the square
      [11.0, -30.0, 14.0, 26.0, -40.0, 3.0, -20],  // over the street toward the Bank side
      [13.0, -40.0, 16.0, -26.0, -10.0, 3.0, -52], // along the top row
      [15.0, 26.0, 16.0, -32.0, 60.0, 3.0, -30],   // across to the Forest and the West Block
      [17.0, 120.0, 17.0, -26.0, 170.0, 3.0, 10],  // over the West Block's lots
      [19.0, 190.0, 22.0, 40.0, 140.0, 2.0, 0],    // turning back over the West Block Center
      [21.5, 120.0, 70.0, 150.0, 60.0, 0.0, 0],    // up and away: the wide shot of the glowing town
      [24.0, 90.0, 90.0, 175.0, 60.0, 0.0, -5]
    ];
    function cr(p0, p1, p2, p3, t) { var t2 = t * t, t3 = t2 * t; return 0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3); }
    function camAt(t) {
      var i = 0; while (i < KEYS.length - 2 && t > KEYS[i + 1][0]) i++;
      var a = KEYS[Math.max(0, i - 1)], b = KEYS[i], c = KEYS[i + 1], d = KEYS[Math.min(KEYS.length - 1, i + 2)];
      var f = Math.max(0, Math.min(1, (t - b[0]) / (c[0] - b[0]))); f = f * f * (3 - 2 * f) * 0.5 + f * 0.5;    // gentle ease
      var out = []; for (var k = 1; k < 7; k++) out.push(cr(a[k], b[k], c[k], d[k], f));
      return out;
    }
    // each square lights when the camera's look-at point passes nearest it (street by street)
    (function () {
      chunks.forEach(function (ch) {
        var best = 1e9, bt = 10;
        for (var t = 9; t <= 21; t += 0.1) { var c = camAt(t), d = Math.hypot(c[3] - ch.x, c[5] - ch.z); if (d < best) { best = d; bt = t; } }
        CHUNK_T[ch.id] = ch.id === 'center' ? 8.6 : Math.max(9.2, bt - 1.6);
      });
    })();
    function startCine(o) {       // o = { names, rec, real, preview }
      if (cine) return;
      if (design.on) setDesign(false);
      cine = { t: 0, names: o.names || [], rec: o.rec, real: !!o.real, preview: !!o.preview, notes: {}, done: false };
      if (opts.input) opts.input.setEnabled(false);
      document.body.classList.add('xmasCine');
      $('xmasCine').classList.remove('hidden');
      seasonRoot.setEnabled(true); litRoot.setEnabled(true);
      lightTree(0); chunks.forEach(function (ch) { ch.root.setEnabled(false); }); groundSnow(false); snowFall(false); banner.setEnabled(false);
      specials.forEach(function (sp) { sp.root.setEnabled(false); });
      evening(0.8);
      cineCard();
      refreshUi();
    }
    function cineCard() {
      var c = cine, n = c.names, t = c.t, el = $('xmasCard');
      var txt = '';
      if (t < 3.4) {
        if (n.length > 1) txt = t < 1.1 ? n[0] + ' is ready!' : t < 2.0 ? n[0] + ' is ready!\n' + n[1] + ' is ready!' : n[0] + ' and ' + n[1] + ',\nlight the tree together!';
        else txt = t < 2.0 ? n[0] + ' is lighting the tree!' : 'Here we go!';
        var cd = t >= 2.0 ? Math.max(1, 3 - Math.floor((t - 2.0) / 0.47)) : 0;
        if (cd) txt += '\n' + cd + '...';
      } else if (t > 9.2 && t < 13.5) txt = 'Lit by ' + namesText(n) + '!';
      else if (t > 20.5) txt = 'Merry Christmas, Cutesy Town!';
      if (el.textContent !== txt) { el.textContent = txt; el.classList.toggle('hidden', !txt); }
    }
    function cineFrame(dt) {
      var c = cine; c.t += dt; var t = c.t;
      // the tree: rings bottom to top from 3.4 s, the star at 7.6 s
      var k = t < 3.4 ? 0 : Math.floor((t - 3.4) / 0.52) + 1;
      if (k !== c.k) { c.k = k; lightTree(Math.min(99, t >= 7.6 ? 99 : k)); if (k >= 1 && k <= rings.length) chime(0, [60, 64, 67, 72, 76, 79, 84, 88][k - 1], 0.6); }
      if (t >= 7.6 && !c.notes.star) { c.notes.star = 1; chime(0, 96, 1.6); chime(0.05, 91, 1.6); chime(0.1, 84, 1.6); }
      if (t >= 8.6 && !c.notes.sp) { c.notes.sp = 1; specials.forEach(function (sp, i) { var on = !!c.names[i]; sp.root.setEnabled(on); if (on) drawSpecial(sp, c.names[i], CT.xmasColorClean(c.rec && c.rec.c && c.rec.c[i ? 'b' : 'a'])); }); }
      if (t >= 9.0 && !c.notes.snow) { c.notes.snow = 1; groundSnow(true); snowFall(true); swell(); banner.setEnabled(true); drawBanner('Lit by ' + namesText(c.names)); }
      chunks.forEach(function (ch) { var on = t >= CHUNK_T[ch.id]; if (on !== ch.root.isEnabled()) { ch.root.setEnabled(on); if (on) chime(0, 72 + (ch.x > 84 ? 7 : 0) + Math.round(Math.abs(ch.z) / 52) * 4, 0.35, 0.05); } });
      evening(t < 20 ? 0.8 : 0.8 + (CT.XMAS_EVENING - 0.8) * Math.min(1, (t - 20) / 4));
      if (t >= 20.5 && !c.notes.end) { c.notes.end = 1; chime(0, 72, 2.2); chime(0, 76, 2.2); chime(0, 79, 2.2); chime(0.02, 84, 2.4); }
      cineCard();
      if (t >= CINE_LEN) endCine();
    }
    function endCine() {
      if (!cine) return;
      var c = cine; cine = null;
      document.body.classList.remove('xmasCine');
      $('xmasCine').classList.add('hidden'); $('xmasCard').classList.add('hidden'); $('xmasCard').textContent = '';
      if (opts.input) opts.input.setEnabled(true);
      if (opts.snap) opts.snap();
      if (c.preview) { show.preview = null; opts.toast('That was the preview. Nothing was saved.'); }
      chunks.forEach(function (ch) { ch.root.setEnabled(true); });
      dusk = -1;
      applyState(); refreshUi();
    }
    // the camera: during the cinematic the path wins over the normal follow camera (render.js sets it, this runs after)
    scene.onBeforeRenderObservable.add(function () {
      if (!cine) return;
      var c = camAt(Math.min(cine.t, CINE_LEN - 0.001));
      cam.position.set(c[0], c[1], c[2]); cam.setTarget(new V3(c[3], c[4], c[5]));
    });

    // --- sound: a little synth (bells and a soft pad), started by a tap (phones need one) ---
    var ac = null;
    function audioWake() { try { if (!ac) { var A = G.AudioContext || G.webkitAudioContext; if (A) ac = new A(); } if (ac && ac.resume) ac.resume(); } catch (e) { ac = null; } }
    function hz(m) { return 440 * Math.pow(2, (m - 69) / 12); }
    function chime(delay, midi, len, vol) {
      if (!ac) return;
      try {
        var t0 = ac.currentTime + (delay || 0), g = ac.createGain(); g.connect(ac.destination);
        g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(vol || 0.12, t0 + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t0 + (len || 1));
        [[1, 1], [2.76, 0.35], [5.4, 0.12]].forEach(function (h) {
          var o = ac.createOscillator(), og = ac.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(hz(midi) * h[0], t0);
          og.gain.value = h[1]; o.connect(og); og.connect(g); o.start(t0); o.stop(t0 + (len || 1) + 0.05);
        });
      } catch (e) { /* no sound */ }
    }
    function swell() {        // a warm chord that swells under the fly-over (C, G, A minor, F)
      if (!ac) return;
      try {
        [[0, [48, 55, 64, 67]], [3, [43, 55, 62, 71]], [6, [45, 57, 60, 64]], [9, [41, 53, 60, 65]]].forEach(function (ch) {
          var t0 = ac.currentTime + ch[0], g = ac.createGain(), f = ac.createBiquadFilter();
          f.type = 'lowpass'; f.frequency.value = 900; g.connect(ac.destination); f.connect(g);
          g.gain.setValueAtTime(0.0001, t0); g.gain.linearRampToValueAtTime(0.05, t0 + 1.4); g.gain.linearRampToValueAtTime(0.0001, t0 + 3.4);
          ch[1].forEach(function (m) { var o = ac.createOscillator(); o.type = 'triangle'; o.frequency.setValueAtTime(hz(m), t0); o.connect(f); o.start(t0); o.stop(t0 + 3.5); });
        });
      } catch (e) { /* no sound */ }
    }

    // ============ 6. Decorate mode ============
    var mine = { uid: null, rec: CT.xmasNew(), ref: null, saveT: null, dirty: false, warned: false };
    // whose block is whose (read only): the block each player picked here ('main', 'west' or ''). westhouse.js asks it.
    CT.xmasBlockOf = function (uid) {
      if (uid && uid === mine.uid) return mine.rec.blk || '';
      var v = uid && st.all && st.all[uid];
      return v && typeof v === 'object' && CT.XMAS_BLOCKS[v.blk] ? v.blk : '';
    };
    CT.xmasBlockOwners = function (blk) {
      var out = CT.xmasDecoOwners(st.all).filter(function (u) { return CT.xmasBlockOf(u) === blk; });
      if (mine.uid && mine.rec.blk === blk && out.indexOf(mine.uid) < 0) out.push(mine.uid);
      return out;
    };
    var decoRoot = new B.TransformNode('xmas_deco', scene); decoRoot.parent = litRoot;
    var decoMeshes = {};          // owner uid -> { key -> mesh }
    function localKey(uid) { return 'cutesy_town_xmas_' + uid; }
    function loadMine() {
      var uid = myUid(); if (!uid) return;
      if (mine.uid !== uid) {
        mine = { uid: uid, rec: CT.xmasNew(), ref: opts.db() ? opts.db().ref(CT.XMAS_PATH + '/' + uid) : null, saveT: null, dirty: false, warned: false };
        try { mine.rec = CT.xmasClean(JSON.parse((opts.store && opts.store.getItem(localKey(uid))) || 'null')); } catch (e) { /* ignore */ }
      }
      var v = st.all[uid];
      if (v && !mine.dirty && !drag) mine.rec = CT.xmasClean(v);
      else if (!v && Object.keys(mine.rec.items).length && !mine.dirty) save();     // only on this tablet so far: send it up
    }
    function save() {
      if (!mine.uid || !mine.ref) return;
      mine.dirty = true;
      try { if (opts.store) opts.store.setItem(localKey(mine.uid), JSON.stringify(mine.rec)); } catch (e) { /* full */ }
      clearTimeout(mine.saveT);
      var m = mine;
      m.saveT = setTimeout(function () {
        var rec = CT.xmasClean(m.rec); rec.at = opts.TS();
        Promise.resolve(m.ref.set(rec)).then(function () { m.dirty = false; }, function () {
          m.dirty = false;
          if (!m.warned) { m.warned = true; opts.toast('Your decorations are saved on this tablet for now.'); }
        });
      }, 600);
    }
    // the pieces' shapes (front = +z, standing on y = 0; a wall piece is centered on y = 0 with its back at z = 0)
    function pieceModel(t, col, onWall) {
      var L = [], c = col;
      var lift = onWall ? 0 : 0;
      switch (t) {
        case 'lights':
          L.push(Box(1.9, 0.03, 0.03, 0, 0.05, 0.03, '#2b4a2b'));
          for (var i = 0; i < 6; i++) { var x = -0.85 + i * 0.34; L.push(Bulb(0.12, x, -0.08 - Math.sin(i / 5 * Math.PI) * 0.12, 0.09, BULBS[i % BULBS.length])); }
          if (!onWall) { L.push(Cyl(1.2, 0.06, 0.06, 5, -0.95, -0.55, 0, '#7a4e2d'), Cyl(1.2, 0.06, 0.06, 5, 0.95, -0.55, 0, '#7a4e2d')); lift = 1.15; }
          break;
        case 'ornament':
          L.push(Ball(0.36, 0, 0.36, 0, c, 2), Cyl(0.12, 0.13, 0.15, 8, 0, 0.75, 0, '#d9c27a'), Torus(0.12, 0.03, 8, 0, 0.84, 0, '#d9c27a', Math.PI / 2));
          if (onWall) lift = -0.36;
          break;
        case 'wreath':
          L.push(Torus(0.9, 0.24, 12, 0, 0, 0.12, c, Math.PI / 2));
          for (var k = 0; k < 6; k++) { var a = k / 6 * 2 * Math.PI; L.push(Ball(0.06, Math.cos(a) * 0.45, Math.sin(a) * 0.45, 0.24, k % 2 ? '#e8414b' : '#ffd23f', 0)); }
          L.push(Box(0.34, 0.18, 0.1, 0, -0.44, 0.24, '#e8414b'));
          if (!onWall) lift = 0.6;
          break;
        case 'bow':
          L.push(Cyl(0.08, 0, 0.5, 3, -0.22, 0, 0.08, c, Math.PI / 2, -Math.PI / 2), Cyl(0.08, 0, 0.5, 3, 0.22, 0, 0.08, c, Math.PI / 2, Math.PI / 2), Box(0.14, 0.14, 0.12, 0, 0, 0.1, c));
          L.push(Box(0.08, 0.36, 0.05, -0.07, -0.24, 0.08, c), Box(0.08, 0.36, 0.05, 0.07, -0.24, 0.08, c));
          if (!onWall) lift = 0.45;
          break;
        case 'candy':
          for (var s = 0; s < 6; s++) L.push(Cyl(0.2, 0.12, 0.12, 8, 0, 0.1 + s * 0.2, 0, s % 2 ? '#ffffff' : c));
          L.push(Torus(0.36, 0.12, 12, -0.18, 1.2, 0, c, 0, 0));
          break;
        case 'snowman':
          L.push(Ball(0.42, 0, 0.4, 0, '#f7f9fc', 1), Ball(0.3, 0, 0.98, 0, '#f7f9fc', 1), Ball(0.22, 0, 1.42, 0, '#f7f9fc', 1));
          L.push(Cyl(0.2, 0, 0.08, 6, 0, 1.42, 0.3, '#f08a24', Math.PI / 2), Cyl(0.24, 0.3, 0.3, 8, 0, 1.68, 0, '#2b2b33'), Cyl(0.04, 0.44, 0.44, 8, 0, 1.58, 0, '#2b2b33'));
          L.push(Torus(0.42, 0.09, 10, 0, 1.22, 0, c));
          break;
        case 'star':
          L.push(Star(0.45, 0.2, 0.12, 0, 0, 0.12, c));
          if (!onWall) { L.push(Cyl(1.0, 0.06, 0.06, 5, 0, -0.75, 0.12, '#7a4e2d')); lift = 1.25; }
          break;
        case 'present':
          L.push(Box(0.7, 0.55, 0.7, 0, 0.275, 0, c), Box(0.74, 0.56, 0.12, 0, 0.28, 0, '#ffd23f'), Box(0.12, 0.56, 0.74, 0, 0.28, 0, '#ffd23f'));
          L.push(Ball(0.1, -0.08, 0.6, 0, '#ffd23f', 0, 1.3, 0.8, 0.8), Ball(0.1, 0.08, 0.6, 0, '#ffd23f', 0, 1.3, 0.8, 0.8));
          break;
        case 'garland':
          for (var g = 0; g < 9; g++) { var gx = -1.0 + g * 0.25, gy = -Math.sin(g / 8 * Math.PI) * 0.28; L.push(Ball(0.16, gx, gy, 0.14, c, 0)); if (g % 2) L.push(Ball(0.06, gx, gy - 0.12, 0.26, g % 4 === 1 ? '#e8414b' : '#ffd23f', 0)); }
          if (!onWall) { L.push(Cyl(1.0, 0.06, 0.06, 5, -1.05, -0.45, 0, '#7a4e2d'), Cyl(1.0, 0.06, 0.06, 5, 1.05, -0.45, 0, '#7a4e2d')); lift = 0.95; }
          break;
      }
      var m = merge(L, 'xp', vmat);
      return { m: m, lift: lift };
    }
    function placeDeco(m, it) {
      m.position.set(it.x / 10, it.y / 10 + (m.metadata.lift || 0), it.z / 10);
      m.rotation.y = it.r * Math.PI / 4;
    }
    function drawDecos() {
      var on = show.lit && !cine, keep = {};
      decoRoot.setEnabled(on);
      if (!on) return;
      var owners = CT.xmasDecoOwners(st.all), uid = myUid();
      if (uid && owners.indexOf(uid) < 0 && Object.keys(mine.rec.items).length) owners.push(uid);
      owners.forEach(function (o) {
        var rec = o === uid ? mine.rec : CT.xmasClean(st.all[o]), set = decoMeshes[o] = decoMeshes[o] || {};
        keep[o] = 1;
        Object.keys(set).forEach(function (k) { if (!rec.items[k]) { set[k].dispose(); delete set[k]; } });
        Object.keys(rec.items).forEach(function (k) {
          var it = rec.items[k], key = it.t + '|' + it.c + '|' + it.w;
          if (set[k] && set[k].metadata.key !== key) { set[k].dispose(); delete set[k]; }
          if (!set[k]) {
            var pm = pieceModel(it.t, CT.XMAS_COLORS[it.c], !!it.w);
            pm.m.name = 'xmas_p_' + k; pm.m.parent = decoRoot; pm.m.isPickable = o === uid; pm.m.metadata = { xmasKey: k, owner: o, key: key, lift: pm.lift };
            set[k] = pm.m;
          }
          placeDeco(set[k], it);
        });
      });
      Object.keys(decoMeshes).forEach(function (o) { if (!keep[o]) { Object.keys(decoMeshes[o]).forEach(function (k) { decoMeshes[o][k].dispose(); }); delete decoMeshes[o]; } });
      markSel();
    }
    var selKey = null, drag = null;
    var selMat = new B.StandardMaterial('xmas_sel', scene); selMat.emissiveColor = new C3(1, 0.85, 0.2); selMat.disableLighting = true;
    var selRing = B.MeshBuilder.CreateTorus('xmas_selring', { diameter: 1.6, thickness: 0.08, tessellation: 20 }, scene);
    selRing.material = selMat; selRing.isPickable = false; selRing.setEnabled(false);
    function markSel() {
      var it = selKey && mine.rec.items[selKey];
      selRing.setEnabled(!!(design.on && it));
      if (!it) return;
      var a = it.r * Math.PI / 4;
      if (it.w) { selRing.rotation.set(Math.PI / 2, a, 0); selRing.position.set(it.x / 10 + Math.sin(a) * 0.08, it.y / 10, it.z / 10 + Math.cos(a) * 0.08); }
      else { selRing.rotation.set(0, 0, 0); selRing.position.set(it.x / 10, it.y / 10 + 0.06, it.z / 10); }
    }

    // --- the design camera: looking down at her block; drag the ground to slide, buttons to turn and zoom ---
    var design = { on: false, fx: 0, fz: 0, yaw: 0, dist: 26 };
    scene.onBeforeRenderObservable.add(function () {
      if (!design.on || cine) return;
      var pitch = 0.88, d = design.dist;
      cam.position.set(design.fx + Math.sin(design.yaw) * Math.cos(pitch) * d, Math.sin(pitch) * d, design.fz + Math.cos(design.yaw) * Math.cos(pitch) * d);
      cam.setTarget(new V3(design.fx, 0, design.fz));
    });
    function blockOf(rec) { return CT.XMAS_BLOCKS[rec.blk] || null; }
    function setDesign(on) {
      on = !!on && show.lit && !cine;
      if (on === design.on) { refreshUi(); return; }
      design.on = on; selKey = null; drag = null;
      if (opts.input) opts.input.setEnabled(!on);
      if (on) {
        var m = opts.me(), bl = blockOf(mine.rec);
        design.fx = m.x; design.fz = m.z; design.yaw = 0; design.dist = 26;
        if (bl) { design.fx = Math.max(bl.minX + 6, Math.min(bl.maxX - 6, design.fx)); design.fz = Math.max(bl.minZ + 6, Math.min(bl.maxZ - 6, design.fz)); }
        tiles();
      } else if (opts.snap) opts.snap();
      markSel(); refreshUi();
    }
    function changed() { save(); drawDecos(); refreshUi(); }

    // --- picking: where a finger points (on her block): the buildings' surfaces, else the ground ---
    function surfaceAt(px, py) {
      var ray = scene.createPickingRay(px, py, B.Matrix.Identity(), cam);
      var hit = scene.pickWithRay(ray, function (m) { return m.isEnabled() && /^(place_\w+_m|gazebo_m|west_\w+_m|xmas_tree_m)$/.test(m.name) && m.name !== 'west_ground_m'; });
      var g = null;
      if (Math.abs(ray.direction.y) > 1e-4) { var t = -ray.origin.y / ray.direction.y; if (t > 0) g = { x: ray.origin.x + ray.direction.x * t, y: 0, z: ray.origin.z + ray.direction.z * t, wall: false, dist: t }; }
      if (hit && hit.hit && (!g || hit.distance < g.dist)) {
        var n = hit.getNormal(true, true) || new V3(0, 1, 0), p = hit.pickedPoint;
        var wall = Math.abs(n.y) < 0.55;
        return { x: p.x + n.x * 0.06, y: Math.max(0, p.y + (wall ? 0 : 0.02)), z: p.z + n.z * 0.06, wall: wall, r: wall ? ((Math.round(Math.atan2(n.x, n.z) / (Math.PI / 4)) % 8) + 8) % 8 : null };
      }
      return g;
    }
    function moveTo(it, s) {
      var def = CT.xmasPieceDef(it.t), bl = blockOf(mine.rec);
      if (!s || !bl) return;
      var inside = s.x >= bl.minX && s.x <= bl.maxX && s.z >= bl.minZ && s.z <= bl.maxZ;
      if (!inside) { s = { x: Math.max(bl.minX, Math.min(bl.maxX, s.x)), y: 0, z: Math.max(bl.minZ, Math.min(bl.maxZ, s.z)), wall: false }; }
      var snap = s.wall ? 1 : 2.5;
      it.x = Math.round(s.x * 10 / snap) * snap; it.z = Math.round(s.z * 10 / snap) * snap; it.y = Math.round(s.y * 10);
      it.w = s.wall && def.wall ? 1 : 0;
      if (s.wall && def.wall) it.r = s.r;
      CT.xmasKeepIn(mine.rec, it);
    }

    // --- the buttons ---
    var css = document.createElement('style');
    css.textContent = [
      '#xmasUi { position: absolute; inset: 0; pointer-events: none; z-index: 5; }',
      '#xmasUi .xbig { position: absolute; left: 50%; bottom: calc(18px + var(--sb, 0px)); transform: translateX(-50%); min-width: 210px; height: 76px; border-radius: 38px; border: 4px solid #fff; background: #d33a48; color: #fff; font-size: 25px; font-weight: bold; box-shadow: 0 4px 14px rgba(60,20,30,0.35); pointer-events: auto; touch-action: manipulation; }',
      '#xmasUi #xmasDeco { left: auto; right: calc(16px + var(--sr, 0px)); transform: none; min-width: 0; padding: 0 22px; height: 64px; font-size: 21px; background: #2f8a4c; bottom: calc(110px + var(--sb, 0px)); }',
      '#xmasUi #xmasOwner { left: auto; right: calc(16px + var(--sr, 0px)); transform: none; min-width: 0; height: 48px; font-size: 15px; background: #6b4a2e; bottom: calc(110px + var(--sb, 0px)); }',
      '#xmasReady { position: absolute; left: 50%; top: calc(64px + var(--st, 0px)); transform: translateX(-50%); background: rgba(255,250,240,0.96); border: 4px solid #2f8a4c; border-radius: 24px; padding: 12px 22px; font-size: 21px; font-weight: bold; color: #2f3a2f; text-align: center; white-space: pre-line; pointer-events: none; }',
      '#xmasReady .bar { height: 10px; border-radius: 5px; background: #e5e0d4; margin-top: 8px; overflow: hidden; }',
      '#xmasReady .bar i { display: block; height: 100%; background: #d33a48; }',
      '#xmasDrawer { position: absolute; left: calc(8px + var(--sl, 0px)); right: calc(8px + var(--sr, 0px)); bottom: calc(8px + var(--sb, 0px)); background: rgba(255,250,240,0.96); border: 3px solid #b9dcc0; border-radius: 24px; padding: 10px; pointer-events: auto; box-shadow: 0 4px 16px rgba(30,50,30,0.3); }',
      '#xmasBar { display: flex; gap: 8px; align-items: center; flex-wrap: wrap; }',
      '#xmasBar button { height: 60px; min-width: 60px; padding: 0 14px; border-radius: 20px; border: 3px solid #fff; background: #2f8a4c; color: #fff; font-size: 19px; font-weight: bold; touch-action: manipulation; }',
      '#xmasBar button[data-x="del"] { background: #e8695a; }',
      '#xmasBar button[data-x="done"] { margin-left: auto; background: #5cb85c; }',
      '#xmasBar .view button { background: #fff; color: #2f3a2f; border-color: #b9dcc0; }',
      '#xmasTiles { display: flex; gap: 10px; overflow-x: auto; padding: 10px 2px 2px; -webkit-overflow-scrolling: touch; touch-action: pan-x; }',
      '#xmasTiles button { flex: 0 0 auto; width: 92px; height: 92px; border-radius: 22px; border: 3px solid #b9dcc0; background: #fff; font-size: 40px; line-height: 1; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 4px; touch-action: manipulation; color: #2f3a2f; }',
      '#xmasTiles button span { font-size: 14px; font-weight: bold; }',
      '#xmasHint { font-size: 15px; text-align: center; color: #3a4a3a; padding-top: 6px; }',
      '#xmasPick { position: absolute; left: 50%; top: 50%; transform: translate(-50%, -50%); background: rgba(255,250,240,0.98); border: 4px solid #2f8a4c; border-radius: 26px; padding: 20px; text-align: center; pointer-events: auto; font-size: 22px; font-weight: bold; color: #2f3a2f; }',
      '#xmasPick button { display: block; width: 100%; height: 70px; margin-top: 12px; border-radius: 22px; border: 3px solid #fff; background: #2f8a4c; color: #fff; font-size: 22px; font-weight: bold; }',
      '#xmasPick button.no { background: #9aa3a0; height: 54px; font-size: 18px; }',
      '#xmasCine { position: fixed; inset: 0; pointer-events: none; z-index: 30; }',
      '#xmasCine .lb { position: absolute; left: 0; right: 0; height: 11vh; background: #000; }',
      '#xmasCine .lb.t { top: 0; } #xmasCine .lb.b { bottom: 0; }',
      '#xmasSkip { position: absolute; right: calc(14px + var(--sr, 0px)); bottom: calc(11vh + 12px); pointer-events: auto; height: 48px; padding: 0 20px; border-radius: 24px; border: 3px solid #fff; background: rgba(0,0,0,0.45); color: #fff; font-size: 18px; font-weight: bold; }',
      '#xmasCard { position: absolute; left: 50%; top: 18vh; transform: translateX(-50%); max-width: 90vw; text-align: center; white-space: pre-line; color: #fff; font-size: 30px; font-weight: bold; text-shadow: 0 2px 8px rgba(0,0,0,0.8); }',
      'body.xmasCine #hud, body.xmasCine #joyBase, body.xmasCine #toasts, body.xmasDesign #touch, body.xmasDesign #keyhint { visibility: hidden !important; }',
      '#xmasPlay { position: absolute; left: 50%; top: 45%; transform: translate(-50%, -50%); pointer-events: auto; height: 84px; padding: 0 30px; border-radius: 42px; border: 4px solid #fff; background: #d33a48; color: #fff; font-size: 24px; font-weight: bold; }',
      '@media (max-height: 520px) { #xmasTiles button { width: 70px; height: 70px; font-size: 30px; } #xmasTiles button span { font-size: 12px; } #xmasBar button { height: 50px; font-size: 16px; } #xmasHint { display: none; } #xmasUi .xbig { height: 62px; font-size: 21px; } #xmasCard { font-size: 24px; top: 14vh; } }'
    ].join('\n');
    document.head.appendChild(css);
    var ui = document.createElement('div'); ui.id = 'xmasUi';
    ui.innerHTML = '<button class="xbig hidden" id="xmasLight">\u{1F384} Light the tree!</button>' +
      '<button class="xbig hidden" id="xmasOwner">Light it (town owner)</button>' +
      '<button class="xbig hidden" id="xmasDeco">\u{1F384} Decorate</button>' +
      '<div id="xmasReady" class="hidden"></div>' +
      '<button class="hidden" id="xmasPlay">\u25B6 Watch the tree lighting</button>' +
      '<div id="xmasPick" class="hidden">Which block is yours to decorate?<button data-blk="main">\u{1F3E1} The Cutesy block</button><button data-blk="west">\u{1F332} The West Block</button><button class="no" data-blk="">Not now</button></div>' +
      '<div id="xmasDrawer" class="hidden"><div id="xmasBar">' +
      '<span class="view"><button data-x="left">\u27F2</button> <button data-x="right">\u27F3</button> <button data-x="in">\u2795</button> <button data-x="out">\u2796</button></span>' +
      '<span id="xmasTools" class="hidden"><button data-x="turn">\u21BB Turn</button> <button data-x="color">\u{1F3A8} Color</button> <button data-x="del">\u{1F5D1}\uFE0F Remove</button></span>' +
      '<button data-x="done">\u2714 Done</button></div><div id="xmasTiles"></div><div id="xmasHint"></div></div>';
    ($('hud') || document.body).appendChild(ui);
    var cineEl = document.createElement('div'); cineEl.id = 'xmasCine'; cineEl.className = 'hidden';
    cineEl.innerHTML = '<div class="lb t"></div><div class="lb b"></div><div id="xmasCard" class="hidden"></div><button id="xmasSkip">Skip \u23ED</button>';
    document.body.appendChild(cineEl);
    function stop(ev) { ev.stopPropagation(); }
    ['pointerdown', 'touchstart', 'mousedown'].forEach(function (t) { ui.addEventListener(t, stop, { passive: true }); cineEl.addEventListener(t, stop, { passive: true }); });
    $('xmasSkip').addEventListener('click', function () { if (cine) { cine.t = CINE_LEN; endCine(); } });
    $('xmasLight').addEventListener('click', function (ev) { ev.preventDefault(); pressLight(); });
    $('xmasOwner').addEventListener('click', function (ev) { ev.preventDefault(); adminLight(); });
    $('xmasPlay').addEventListener('click', function () { audioWake(); $('xmasPlay').classList.add('hidden'); runPreview(); });
    $('xmasDeco').addEventListener('click', function () {
      if (!blockOf(mine.rec)) { $('xmasPick').classList.remove('hidden'); if (opts.input) opts.input.setEnabled(false); refreshUi(); return; }
      setDesign(true);
    });
    $('xmasPick').addEventListener('click', function (ev) {
      var b = ev.target.closest('button'); if (!b) return;
      $('xmasPick').classList.add('hidden'); if (opts.input) opts.input.setEnabled(true);
      var blk = b.getAttribute('data-blk'); if (!blk) return;
      mine.rec.blk = blk; save(); setDesign(true);
    });
    $('xmasBar').addEventListener('click', function (ev) {
      var b = ev.target.closest('button'); if (!b) return;
      var h = b.getAttribute('data-x'), it = selKey && mine.rec.items[selKey];
      if (h === 'done') { setDesign(false); return; }
      if (h === 'left') design.yaw -= Math.PI / 4; else if (h === 'right') design.yaw += Math.PI / 4;
      else if (h === 'in') design.dist = Math.max(10, design.dist - 5); else if (h === 'out') design.dist = Math.min(60, design.dist + 6);
      else if (it && h === 'turn') { it.r = (it.r + 1) % 8; changed(); }
      else if (it && h === 'color') { it.c = (it.c + 1) % CT.XMAS_COLORS.length; changed(); }
      else if (it && h === 'del') { delete mine.rec.items[selKey]; selKey = null; changed(); }
    });
    $('xmasTiles').addEventListener('click', function (ev) {
      var b = ev.target.closest('button'); if (!b || !design.on) return;
      var k = CT.xmasAdd(mine.rec, b.getAttribute('data-add'), design.fx, design.fz);
      if (!k) { opts.toast('That\'s a lot of decorations! Remove one first.'); return; }
      selKey = k; changed();
    });
    function tiles() {
      var h = '';
      CT.XMAS_PIECES.forEach(function (d) { h += '<button data-add="' + d.t + '">' + d.icon + '<span>' + d.name + '</span></button>'; });
      $('xmasTiles').innerHTML = h; refreshUi();
    }
    function near(p, x, z, r) { return Math.hypot(p.x - x, p.z - z) < r; }
    function refreshUi() {
      var m = opts.me ? opts.me() : { x: 0, z: 0 }, outside = !R.isInside(), s = st.season, here = s != null && outside && !cine && playing();
      var atStand = here && !st.lit && !show.preview && near(m, CT.XMAS_STAND.x, CT.XMAS_STAND.z, 6);
      $('xmasLight').classList.toggle('hidden', !atStand || design.on);
      $('xmasLight').disabled = press.on;
      $('xmasOwner').classList.toggle('hidden', !atStand || !st.admin || press.on);
      var pick = !$('xmasPick').classList.contains('hidden');
      $('xmasDeco').classList.toggle('hidden', !(here && show.lit && !design.on && !pick && !show.preview));
      // who is ready
      var rd = $('xmasReady'), list = here && !st.lit ? st.readyNow : [];
      if (list.length && !design.on) {
        var html = '', n = Math.min(2, list.length);
        list.slice(0, 2).forEach(function (r) { html += escapeHtml(nameOf(r.uid, r.n)) + ' is ready!\n'; });
        html += n >= 2 ? escapeHtml(nameOf(list[0].uid, list[0].n)) + ' and ' + escapeHtml(nameOf(list[1].uid, list[1].n)) + ', light the tree together!' : n + ' of 2 ready... waiting for a friend';
        var left = press.on ? Math.max(0, 1 - (Date.now() - press.t0) / CT.XMAS_WINDOW_MS) : Math.max(0, 1 - (serverNow() - list[0].at) / CT.XMAS_WINDOW_MS);
        rd.innerHTML = html + '<div class="bar"><i style="width:' + Math.round(left * 100) + '%"></i></div>';
        rd.classList.remove('hidden');
      } else rd.classList.add('hidden');
      $('xmasDrawer').classList.toggle('hidden', !design.on);
      var picked = design.on && !!selKey && !!mine.rec.items[selKey];
      $('xmasTools').classList.toggle('hidden', !picked);
      if (design.on) $('xmasHint').textContent = picked ? 'Drag it onto a wall, a roof or the ground. Tap the ground when you are done with it.' : 'Tap a piece to add it. Drag the ground to look around your block.';
      document.body.classList.toggle('xmasDesign', design.on);
    }
    function escapeHtml(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', '\'': '&#39;' }[c]; }); }

    // --- touch and mouse while decorating ---
    var canvas = opts.canvas;
    function xy(ev) { var r = canvas.getBoundingClientRect(); return [ev.clientX - r.left, ev.clientY - r.top]; }
    canvas.addEventListener('pointerdown', function (ev) {
      if (!design.on) return;
      ev.preventDefault(); ev.stopPropagation();
      var q = xy(ev), hit = scene.pick(q[0], q[1], function (m) { return !!(m.metadata && m.metadata.xmasKey && m.metadata.owner === myUid()) && m.isEnabled(); });
      var k = hit && hit.hit ? hit.pickedMesh.metadata.xmasKey : null;
      if (k && mine.rec.items[k]) { selKey = k; drag = { id: ev.pointerId, key: k, moved: false }; }
      else { selKey = null; drag = { id: ev.pointerId, pan: true, x0: q[0], y0: q[1], fx: design.fx, fz: design.fz, moved: false }; }
      try { canvas.setPointerCapture(ev.pointerId); } catch (e) { /* ignore */ }
      markSel(); refreshUi();
    }, true);
    canvas.addEventListener('pointermove', function (ev) {
      if (!design.on || !drag || drag.id !== ev.pointerId) return;
      ev.preventDefault(); ev.stopPropagation();
      var q = xy(ev);
      if (drag.pan) {
        var k = design.dist / Math.max(300, canvas.clientHeight) * 1.6, dx = (q[0] - drag.x0) * k, dy = (q[1] - drag.y0) * k, c = Math.cos(design.yaw), s = Math.sin(design.yaw);
        var bl = blockOf(mine.rec) || CT.XMAS_BLOCKS.main;
        design.fx = Math.max(bl.minX, Math.min(bl.maxX, drag.fx + dx * c - dy * s));
        design.fz = Math.max(bl.minZ, Math.min(bl.maxZ, drag.fz - dx * s - dy * c));
        drag.moved = true; return;
      }
      var it = mine.rec.items[drag.key]; if (!it) return;
      moveTo(it, surfaceAt(q[0], q[1]));
      var set = decoMeshes[myUid()]; if (set && set[drag.key] && set[drag.key].metadata.key !== it.t + '|' + it.c + '|' + it.w) drawDecos();
      else if (set && set[drag.key]) placeDeco(set[drag.key], it);
      markSel(); drag.moved = true;
    }, true);
    function endDrag(ev) { if (!drag || drag.id !== ev.pointerId) return; var d = drag; drag = null; if (!d.pan && d.moved) changed(); }
    canvas.addEventListener('pointerup', endDrag, true);
    canvas.addEventListener('pointercancel', endDrag, true);

    // --- the preview (?ceremony=preview): the whole sequence with made-up names; nothing is written anywhere ---
    function runPreview() {
      if (st.season == null) st.season = CT.xmasSeason(new Date(), true);
      var names = ['Player One', 'Player Two'];
      show.preview = { lit: true, names: names, rec: { at: Date.now(), by: { a: 'p1', b: 'p2' }, n: { a: names[0], b: names[1] }, c: { a: '#e75ea8', b: '#8b5cf6' } } };
      seasonRoot.setEnabled(true);
      startCine({ names: names, rec: show.preview.rec, preview: true });
    }

    // --- every frame: show or hide by where you are, twinkle, the snow follows the camera, the cinematic ---
    var tw = 0, uiT = 0;
    scene.onBeforeRenderObservable.add(function () {
      var dt = Math.min(0.1, R.engine.getDeltaTime() / 1000 || 0.016);
      if (cine) cineFrame(dt);
      var outside = !R.isInside(), sOn = st.season != null || !!show.preview;
      seasonRoot.setEnabled(sOn && outside);
      litRoot.setEnabled((show.lit || !!cine) && outside);
      if (!cine) {
        groundSnow(show.lit && outside);
        snowFall(show.lit && outside);
        evening(show.lit && outside ? CT.XMAS_EVENING : 0);
      }
      if (snowing) { var p = cam.position; snowPs.emitter.set(p.x, 0, p.z); }
      tw += dt; var a = 0.72 + 0.28 * (0.5 + 0.5 * Math.sin(tw * 3.1)), b = 0.72 + 0.28 * (0.5 + 0.5 * Math.sin(tw * 3.1 + Math.PI));
      lampA.emissiveColor.set(a, a, a); lampB.emissiveColor.set(b, b, b);
      if (star.isEnabled() && show.lit) star.rotation.y += dt * 0.6;
      if ((uiT += dt) > 0.25) { uiT = 0; refreshUi(); }
    });

    // fake mode on this PC: keep the pretend Christmas data across reloads, and share it between two windows of this
    // browser (?fake=1&player=2 in the second one), so two pretend players can light the tree together
    if (opts.fake && G.__townFakeStore && opts.store && !G.__townFakeStore.xmasKept) {
      var fs = G.__townFakeStore, KEY = 'cutesy_town_fake_xmas', applying = false; fs.xmasKept = true;
      try { var saved = JSON.parse(opts.store.getItem(KEY) || 'null'); if (saved) fs._put(CT.XMAS_PATH, saved); } catch (e) { /* ignore */ }
      fs.subs.push({ path: CT.XMAS_PATH, type: 'value', fn: function (sn) { if (applying) return; try { opts.store.setItem(KEY, JSON.stringify(sn.val())); } catch (e) { /* ignore */ } } });
      G.addEventListener('storage', function (e) {
        if (e.key !== KEY) return;
        var v = null; try { v = JSON.parse(e.newValue || 'null'); } catch (x) { return; }
        applying = true; try { fs.write([[CT.XMAS_PATH, v]]); } finally { applying = false; }
      });
    }
    listen();
    applyState(); refreshUi();
    if (PREVIEW) $('xmasPlay').classList.remove('hidden');

    CT.xmasDebug = {
      state: function () { return { season: st.season, lit: st.lit, ready: st.readyNow, admin: st.admin, showLit: show.lit, preview: !!show.preview, cine: cine ? cine.t : null, design: design.on, mine: JSON.parse(JSON.stringify(mine.rec)) }; },
      press: pressLight, adminLight: adminLight, preview: runPreview, skip: function () { if (cine) { cine.t = CINE_LEN; endCine(); } },
      cineAt: function (t) { if (cine) { cine.t = Math.max(0, t - 0.016); cine.k = null; cine.notes = {}; chunks.forEach(function (ch) { ch.root.setEnabled(false); }); groundSnow(false); snowFall(false); lightTree(0); cineFrame(0.016); } },
      design: function (on) { setDesign(on); return design.on; }, pickBlock: function (b) { mine.rec.blk = b; save(); },
      add: function (t, x, z) { var k = CT.xmasAdd(mine.rec, t, x == null ? design.fx : x, z == null ? design.fz : z); selKey = k; changed(); return k; },
      set: function (k, it) { var o = mine.rec.items[k]; if (!o) return null; for (var p in it) o[p] = it[p]; CT.xmasKeepIn(mine.rec, o); changed(); return o; },
      moveAt: function (k, px, py) { var it = mine.rec.items[k]; if (!it) return null; moveTo(it, surfaceAt(px, py)); changed(); return JSON.parse(JSON.stringify(it)); },
      select: function (k) { selKey = k; markSel(); refreshUi(); }, view: function (fx, fz, yaw, dist) { design.fx = fx; design.fz = fz; if (yaw != null) design.yaw = yaw; if (dist) design.dist = dist; },
      counts: function () { var m = 0, v = 0; scene.meshes.forEach(function (x) { if (/^xmas/.test(x.name) || (x.parent && /^xmas/.test(x.parent.name || ''))) { m++; v += x.getTotalVertices(); } }); return { meshes: m, vertices: v, chunks: chunks.length }; },
      evening: function (k) { evening(k); }
    };
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = CT;
})(typeof globalThis !== 'undefined' ? globalThis : this);
