/* Cutesy Town - builder.js (the Building Department and its Block Builder)
   What it holds:
     1. the builder as DATA (loads in Node for the checks): 12 block materials and 5 small items, the two modes
        (Free Play: a big space; Building Template: exactly one town spot, 20 x 20 blocks of 2 m = the 40 m square),
        place / delete / undo / clear, a ray walk through the grid for taps, and save slots on this device (localStorage).
     2. the West Block's spot W3 becomes the Building Department (a stack of big toy blocks with a door), and spot W2
        becomes "My Spot": a Building Template build she picks shows there, only on her own device. No database.
     3. on the page: the builder screen (its own Babylon scene on the town's engine, drawn instead of the town while it is
        open), touch first: tap to place, Delete mode, Undo, Turn, drag to spin the camera, pinch or +/- to zoom.
        Blocks are thin instances: one draw call per material, so thousands of blocks stay smooth on a phone.
   Nothing here costs credits, and nothing is sent to friends or the database. */
(function (G) {
  'use strict';
  var CT = G.CT = G.CT || (typeof require === 'function' ? require('./core.js') : {});

  // ---------- 1. data ----------
  // each block material: a 16x16 pixel pattern made in code (see texPixels), so the look is our own
  var MATS = [
    { id: 'brick', name: 'Brick', c: '#c4523e' }, { id: 'wood', name: 'Wood', c: '#b98244' },
    { id: 'glass', name: 'Glass', c: '#a8dcf2', see: true }, { id: 'stone', name: 'Stone', c: '#9c9ea6' },
    { id: 'grass', name: 'Grass', c: '#5fb648' }, { id: 'snow', name: 'Snow', c: '#f4f8fc' },
    { id: 'pink', name: 'Pink', c: '#f59ac6' }, { id: 'candy', name: 'Candy stripe', c: '#e8475a' },
    { id: 'sun', name: 'Sunny', c: '#f7cf3b' }, { id: 'sky', name: 'Sky blue', c: '#6fb3ee' },
    { id: 'mint', name: 'Mint', c: '#8fe0c0' }, { id: 'choco', name: 'Chocolate', c: '#6b4530' }
  ];
  var ITEMS = [
    { id: 'door', name: 'Door', icon: '\u{1F6AA}' }, { id: 'window', name: 'Window', icon: '\u{1FA9F}' },
    { id: 'lamp', name: 'Lamp', icon: '\u{1F4A1}' }, { id: 'flower', name: 'Flower', icon: '\u{1F337}' },
    { id: 'roof', name: 'Roof', icon: '\u{1F53A}' }
  ];
  var TYPES = MATS.map(function (m) { return { id: m.id, name: m.name, mat: m }; })
    .concat(ITEMS.map(function (it) { return { id: it.id, name: it.name, item: it }; }));
  var MODES = {
    free: { id: 'free', name: 'Free Play', W: 48, D: 48, H: 24 },
    tpl: { id: 'tpl', name: 'Building Template', W: 20, D: 20, H: 16, town: 2 }     // town: meters per block in town (20 x 2 = 40 = one spot)
  };
  var MAX_BLOCKS = 6000, UNDO_MAX = 300, SLOTS = 6, KEY = 'cutesy_town_builds', SPOT_KEY = 'cutesy_town_myspot';
  CT.BB = { MATS: MATS, ITEMS: ITEMS, TYPES: TYPES, MODES: MODES, MAX_BLOCKS: MAX_BLOCKS, SLOTS: SLOTS, KEY: KEY, SPOT_KEY: SPOT_KEY };
  CT.bbTypeIndex = function (id) { for (var i = 0; i < TYPES.length; i++) if (TYPES[i].id === id) return i; return -1; };

  // a build: cells[index] = type * 4 + turn (turn 0-3, quarter turns; only items use it)
  CT.bbNew = function (mode) {
    var M = MODES[mode] || MODES.free;
    return { mode: M.id, W: M.W, D: M.D, H: M.H, cells: {}, n: 0, undo: [] };
  };
  CT.bbIdx = function (b, i, j, k) { return i + b.W * (k + b.D * j); };
  CT.bbIjk = function (b, idx) { var i = idx % b.W, r = (idx - i) / b.W, k = r % b.D; return [i, (r - k) / b.D, k]; };
  CT.bbIn = function (b, i, j, k) { return i >= 0 && j >= 0 && k >= 0 && i < b.W && j < b.H && k < b.D; };
  CT.bbGet = function (b, i, j, k) { return CT.bbIn(b, i, j, k) ? b.cells[CT.bbIdx(b, i, j, k)] : undefined; };
  function setCell(b, idx, v) {
    var had = b.cells[idx] !== undefined;
    if (v === undefined) { if (had) { delete b.cells[idx]; b.n--; } }
    else { if (!had) b.n++; b.cells[idx] = v; }
  }
  function remember(b, list) { b.undo.push(list); if (b.undo.length > UNDO_MAX) b.undo.shift(); }
  // place a block or item: false when it is outside the area, the cell is taken, or the build is full
  CT.bbPlace = function (b, i, j, k, type, turn) {
    if (!CT.bbIn(b, i, j, k) || type < 0 || type >= TYPES.length || b.n >= MAX_BLOCKS) return false;
    var idx = CT.bbIdx(b, i, j, k);
    if (b.cells[idx] !== undefined) return false;
    var v = type * 4 + ((turn || 0) & 3);
    setCell(b, idx, v); remember(b, [[idx, undefined, v]]);
    return true;
  };
  CT.bbRemove = function (b, i, j, k) {
    if (!CT.bbIn(b, i, j, k)) return false;
    var idx = CT.bbIdx(b, i, j, k), was = b.cells[idx];
    if (was === undefined) return false;
    setCell(b, idx, undefined); remember(b, [[idx, was, undefined]]);
    return true;
  };
  CT.bbUndo = function (b) {
    var last = b.undo.pop(); if (!last) return false;
    for (var q = last.length - 1; q >= 0; q--) setCell(b, last[q][0], last[q][1]);
    return true;
  };
  CT.bbClear = function (b) {
    var list = [];
    for (var idx in b.cells) list.push([+idx, b.cells[idx], undefined]);
    if (!list.length) return false;
    list.forEach(function (c) { setCell(b, c[0], undefined); });
    remember(b, list);
    return true;
  };
  // how many of each type (for drawing, and for the checks)
  CT.bbCount = function (b) { var c = {}; for (var idx in b.cells) { var t = TYPES[b.cells[idx] >> 2].id; c[t] = (c[t] || 0) + 1; } return c; };

  // save as a short text: "bb1|mode|index.value,index.value,..." (base 36)
  CT.bbEncode = function (b) {
    var out = [];
    for (var idx in b.cells) out.push((+idx).toString(36) + '.' + b.cells[idx].toString(36));
    return 'bb1|' + b.mode + '|' + out.join(',');
  };
  CT.bbDecode = function (s) {
    var p = String(s || '').split('|');
    if (p[0] !== 'bb1' || !MODES[p[1]]) return null;
    var b = CT.bbNew(p[1]), max = b.W * b.D * b.H;
    (p[2] ? p[2].split(',') : []).forEach(function (e) {
      var q = e.split('.'), idx = parseInt(q[0], 36), v = parseInt(q[1], 36);
      if (idx >= 0 && idx < max && v >= 0 && (v >> 2) < TYPES.length && b.n < MAX_BLOCKS) setCell(b, idx, v);
    });
    return b;
  };

  // the save slots on this device: [{mode, n, t, data} or null] x SLOTS
  CT.bbSlots = function (store) {
    var a = null;
    try { a = JSON.parse((store && store.getItem(KEY)) || 'null'); } catch (e) { a = null; }
    var out = [];
    for (var i = 0; i < SLOTS; i++) { var s = a && a[i]; out.push(s && typeof s.data === 'string' && MODES[s.mode] ? s : null); }
    return out;
  };
  CT.bbSave = function (store, slot, b) {
    if (!store || slot < 0 || slot >= SLOTS) return false;
    var a = CT.bbSlots(store);
    a[slot] = { mode: b.mode, n: b.n, t: Date.now(), data: CT.bbEncode(b) };
    try { store.setItem(KEY, JSON.stringify(a)); return true; } catch (e) { return false; }
  };
  CT.bbLoad = function (store, slot) { var s = CT.bbSlots(store)[slot]; return s ? CT.bbDecode(s.data) : null; };
  // My Spot: which saved slot shows at spot W2 (-1 = none). Only Building Template builds fit there.
  CT.bbMySpot = function (store) { var v = -1; try { v = parseInt(store && store.getItem(SPOT_KEY), 10); } catch (e) { v = -1; } return v >= 0 && v < SLOTS ? v : -1; };
  CT.bbSetMySpot = function (store, slot) {
    try {
      if (slot < 0) { store.removeItem(SPOT_KEY); return true; }
      var s = CT.bbSlots(store)[slot]; if (!s || s.mode !== 'tpl') return false;
      store.setItem(SPOT_KEY, String(slot)); return true;
    } catch (e) { return false; }
  };

  // a tap's ray through the grid. Grid space: cell (i, j, k) fills [i, i+1] x [j, j+1] x [k, k+1].
  // Returns {hit: [i,j,k] (a filled cell, or null), put: [i,j,k] (the empty cell in front of it, or the ground cell)}.
  CT.bbRay = function (b, o, d) {
    var lo = [0, 0, 0], hi = [b.W, b.H, b.D], t0 = 0, t1 = 1e9;
    for (var a = 0; a < 3; a++) {
      if (Math.abs(d[a]) < 1e-9) { if (o[a] < lo[a] || o[a] > hi[a]) return null; continue; }
      var ta = (lo[a] - o[a]) / d[a], tb = (hi[a] - o[a]) / d[a];
      if (ta > tb) { var tt = ta; ta = tb; tb = tt; }
      t0 = Math.max(t0, ta); t1 = Math.min(t1, tb);
    }
    if (t0 > t1) return null;
    var p = [o[0] + d[0] * (t0 + 1e-6), o[1] + d[1] * (t0 + 1e-6), o[2] + d[2] * (t0 + 1e-6)];
    var c = [Math.floor(p[0]), Math.floor(p[1]), Math.floor(p[2])], step = [], tMax = [], tDelta = [];
    for (a = 0; a < 3; a++) {
      c[a] = Math.max(0, Math.min(hi[a] - 1, c[a]));
      step[a] = d[a] > 0 ? 1 : d[a] < 0 ? -1 : 0;
      tDelta[a] = step[a] ? Math.abs(1 / d[a]) : 1e9;
      tMax[a] = step[a] > 0 ? (c[a] + 1 - p[0 + a]) / d[a] : step[a] < 0 ? (c[a] - p[a]) / d[a] : 1e9;
    }
    var prev = null;
    for (var n = 0; n < 400; n++) {
      if (b.cells[CT.bbIdx(b, c[0], c[1], c[2])] !== undefined) return { hit: c.slice(), put: prev };
      prev = c.slice();
      var ax = tMax[0] < tMax[1] ? (tMax[0] < tMax[2] ? 0 : 2) : (tMax[1] < tMax[2] ? 1 : 2);
      c[ax] += step[ax]; tMax[ax] += tDelta[ax];
      if (ax === 1 && c[1] < 0) return { hit: null, put: prev, ground: true };      // through the floor: build on the ground
      if (c[ax] < 0 || c[ax] >= hi[ax]) return null;                                // out of the area
    }
    return null;
  };

  // ---------- 2. the town: the Building Department (W3) and My Spot (W2) ----------
  var DEPT_ID = 'west_3', SPOT_ID = 'west_2';
  CT.BB_DOOR = { halfW: 1.8, minZ: 3.6, maxZ: 6.2, outZ: 8.5 };      // West Block local coordinates (+z out of the front)
  if (CT.westById) {
    var dept = CT.westById(DEPT_ID), spot = CT.westById(SPOT_ID);
    dept.name = 'Building Dept.'; dept.kind = 'builder';
    spot.name = 'My Spot'; spot.kind = 'myspot';
    var baseWestShape = CT.westShapeOf;
    CT.westShapeOf = function (w) {
      if (w.id === DEPT_ID) return deptShape();
      if (w.id === SPOT_ID) return spotShape();
      return baseWestShape(w);
    };
    CT.areas[DEPT_ID] = { enter: function (ctx) { ctx.say('The Building Department! Walk in the door to build with blocks.'); }, leave: function () {}, tick: function () {} };
    CT.areas[SPOT_ID] = { enter: function (ctx) { ctx.say('My Spot: put a Building Template build here at the Building Department. Only you see it.'); }, leave: function () {}, tick: function () {} };
  }
  function bx(w, h, d, x, y, z, c) { return { k: 'box', w: w, h: h, d: d, x: x, y: y, z: z, c: c, ry: 0 }; }
  // a building made of big toy blocks in bright colors, with a block "crane" on the roof
  function deptShape() {
    var P = [], cols = [], f = 3.06;
    var rows = [['#e8475a', '#f7cf3b', '#6fb3ee'], ['#8fe0c0', '#f59ac6', '#f7cf3b']];
    rows.forEach(function (r, y) { r.forEach(function (c, x) { P.push(bx(4, 3.4, 8, (x - 1) * 4, 1.7 + y * 3.4, -1, c)); }); });
    P.push(bx(12.6, 0.5, 8.6, 0, 7.05, -1, '#ffffff'));
    P.push(bx(2.4, 2.4, 2.4, -4, 8.5, -1, '#6fb3ee'), bx(2.4, 2.4, 2.4, -1.4, 8.5, -1, '#e8475a'), bx(2.4, 2.4, 2.4, -2.7, 10.9, -1, '#f7cf3b'));
    P.push(bx(0.5, 6, 0.5, 4, 10, -2, '#f08a24'), bx(5, 0.5, 0.5, 2.3, 12.8, -2, '#f08a24'), bx(0.08, 2.2, 0.08, 0.3, 11.6, -2, '#5a4a52'), bx(1, 1, 1, 0.3, 10, -2, '#9b6fd0'));
    P.push({ k: 'door', w: 2.4, h: 3, x: 0, z: f, dbl: true, ry: 0 });
    P.push({ k: 'win', w: 1.8, h: 1.5, x: -4, y: 1.9, z: f, ry: 0 }, { k: 'win', w: 1.8, h: 1.5, x: 4, y: 1.9, z: f, ry: 0 });
    P.push({ k: 'text', t: 'Building Dept.', w: 7, h: 1.1, x: 0, y: 5, z: f + 0.02, ry: 0 });
    P.push(bx(3.4, 0.2, 2, 0, 0.1, f + 1.1, '#ffffff'));                 // a front step
    [[-6, 7, '#e8475a'], [-4.8, 7.6, '#6fb3ee'], [-5.4, 7.2, '#f7cf3b', 1.1], [6, 7, '#8fe0c0'], [5.2, 8.3, '#f59ac6']].forEach(function (q) {
      P.push(bx(1, 1, 1, q[0], q[3] ? 1.5 : 0.5, q[1], q[2]));       // loose blocks by the walk
    });
    cols.push([0, -1, 12, 8], [-5.4, 7.2, 2.2, 1.6], [5.6, 7.6, 1.8, 2.4]);
    P.push(bx(0.2, 2.2, 0.2, 7, 1.1, 12, '#8a5a35'), { k: 'board', t1: 'Building Dept.', t2: 'Open! Build anything', x: 7, y: 2.6, z: 12 });
    cols.push([7, 12, 0.4, 0.4]);
    return { parts: P, cols: cols };
  }
  // My Spot: four little cones and a sign; her build is drawn on top (on the page), so this stays small
  function spotShape() {
    var P = [], cols = [];
    [[-19, -19], [19, -19], [-19, 19], [19, 19]].forEach(function (q) {
      P.push({ k: 'cone', h: 0.9, db: 0.6, dt: 0.08, tess: 10, x: q[0], y: 0, z: q[1], c: '#f08a24', ry: 0 });
      cols.push([q[0], q[1], 0.6, 0.6]);
    });
    P.push({ k: 'cone', h: 2.2, db: 0.2, dt: 0.2, tess: 6, x: 14, y: 1.1, z: 19.5, c: 'wood', rx: 0, rz: 0 }, { k: 'board', t1: 'My Spot', t2: 'Build it at the Building Dept.!', x: 14, y: 2.6, z: 19.5 });
    cols.push([14, 19.5, 0.4, 0.4]);
    return { parts: P, cols: cols };
  }
  // the map: relabel the two spots (the West Block's map draws them as plain lots)
  if (CT.drawTownMap) {
    var baseMap = CT.drawTownMap;
    CT.drawTownMap = function (cv, me, others) {
      baseMap(cv, me, others);
      var C = CT.C, W = cv.width, H = cv.height, g = cv.getContext && cv.getContext('2d'); if (!g) return;
      var left = C.EDGE_W + 4, right = -C.EDGE - 4, S = Math.min(W / (left - right), H / (2 * C.EDGE + 8)), mid = (left + right) / 2;
      [[DEPT_ID, 'W3. Building Dept.', 'open!', '#ffe7a8'], [SPOT_ID, 'W2. My Spot', 'your build', '#ffd3ea']].forEach(function (q) {
        var w = CT.westById(q[0]), x = W / 2 + (mid - w.x) * S, y = H / 2 + w.z * S, h = C.CELL / 2 * S - 3;
        g.fillStyle = q[3]; g.fillRect(x - h, y - h, 2 * h, 2 * h);
        g.fillStyle = '#3d3f47'; g.textAlign = 'center'; g.font = 'bold 13px "Trebuchet MS", sans-serif';
        g.fillText(q[1], x, y - 4); g.font = '12px "Trebuchet MS", sans-serif'; g.fillText(q[2], x, y + 13);
      });
    };
  }
  // a point in world coordinates -> a West spot's own (+z out of the front)
  function westLocal(w, x, z) { var c = Math.cos(w.face), s = Math.sin(w.face), dx = x - w.x, dz = z - w.z; return { x: dx * c - dz * s, z: dx * s + dz * c }; }
  CT.bbAtDoor = function (x, z) {
    var w = CT.westById && CT.westById(DEPT_ID); if (!w) return false;
    var l = westLocal(w, x, z), D = CT.BB_DOOR;
    return Math.abs(l.x) <= D.halfW && l.z >= D.minZ && l.z <= D.maxZ;
  };
  // walls for her build at My Spot: the ground-floor cells (and the one above), merged into runs, in world boxes
  CT.bbSpotBoxes = function (b) {
    var w = CT.westById(SPOT_ID), s = MODES.tpl.town, out = [];
    if (!b || b.mode !== 'tpl') return out;
    for (var k = 0; k < b.D; k++) {
      var run = -1;
      for (var i = 0; i <= b.W; i++) {
        var v0 = i < b.W ? b.cells[CT.bbIdx(b, i, 0, k)] : undefined, v1 = i < b.W ? b.cells[CT.bbIdx(b, i, 1, k)] : undefined;
        var solid = (v0 !== undefined && TYPES[v0 >> 2].id !== 'flower') || (v1 !== undefined && TYPES[v1 >> 2].id !== 'flower');
        if (solid && run < 0) run = i;
        if (!solid && run >= 0) {
          var lx = ((run + i) / 2 - b.W / 2) * s, lz = (k + 0.5 - b.D / 2) * s, a = CT.toWorld(w, lx, lz);
          var quarter = Math.round(w.face / (Math.PI / 2)) % 2 !== 0, hw = ((quarter ? 1 : i - run) * s) / 2, hd = ((quarter ? i - run : 1) * s) / 2;
          out.push([a.x - hw, a.z - hd, a.x + hw, a.z + hd]); run = -1;
        }
      }
    }
    return out;
  };

  // ---------- 3. on the page ----------
  // 16x16 pixel patterns for the materials (RGBA bytes)
  function rgb(h) { var n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
  CT.bbTexPixels = function (id) {
    var N = 16, px = new Uint8Array(N * N * 4), s = 99;
    function rnd() { s = (s * 16807) % 2147483647; return s / 2147483647; }
    function put(x, y, c, a) { var o = (y * N + x) * 4; px[o] = Math.max(0, Math.min(255, c[0])); px[o + 1] = Math.max(0, Math.min(255, c[1])); px[o + 2] = Math.max(0, Math.min(255, c[2])); px[o + 3] = a == null ? 255 : a; }
    function shade(c, f) { return [c[0] * f, c[1] * f, c[2] * f]; }
    var base = rgb(TYPES[CT.bbTypeIndex(id)].mat.c), pat = CT.BB_PATTERNS && CT.BB_PATTERNS[id];   // pat: extra materials' patterns (presents.js)
    for (var y = 0; y < N; y++) for (var x = 0; x < N; x++) {
      var c = base, j = 0.94 + rnd() * 0.1, a = 255, edge = x === 0 || y === 0 || x === N - 1 || y === N - 1;
      if (id === 'brick') { var row = y >> 2, off = row % 2 ? 4 : 0; c = (y % 4 === 3 || (x + off) % 8 === 7) ? [222, 214, 200] : base; }
      else if (id === 'wood') { c = y % 4 === 0 ? shade(base, 0.72) : (x + y * 3) % 11 === 0 ? shade(base, 0.85) : base; }
      else if (id === 'glass') { c = edge ? [240, 250, 255] : (x - y === 3 || x - y === 4) ? [250, 255, 255] : base; a = edge ? 230 : 120; j = 1; }
      else if (id === 'stone') { c = shade(base, 0.8 + rnd() * 0.3); if ((x * 7 + y * 3) % 13 === 0) c = shade(base, 0.65); }
      else if (id === 'grass') { c = rnd() < 0.25 ? [120, 205, 92] : rnd() < 0.1 ? [70, 150, 56] : base; }
      else if (id === 'snow') { c = rnd() < 0.12 ? [214, 230, 246] : base; }
      else if (id === 'candy') { c = ((x + y) >> 2) % 2 ? [255, 255, 255] : base; }
      else if (pat) { var pr = pat(x, y, base, rnd); c = pr[0]; if (pr[1] != null) j = pr[1]; }
      else if (id === 'choco') { c = (x % 8 === 0 || y % 8 === 0) ? shade(base, 0.7) : (x % 8 === 1 || y % 8 === 1) ? shade(base, 1.25) : base; }
      if (edge && id !== 'glass') c = shade(c, 0.82);          // a soft edge so each block reads as one block
      put(x, y, shade(c, j), a);
    }
    return px;
  };

  // a set of meshes that draws a build: one box per material and one model per item, all thin instances.
  // scale = size of one cell; parent = the node they hang on. Returns {sync(build), meshes, count()}.
  CT.bbKit = function (scene, scale, parent) {
    var B = G.BABYLON, C3 = B.Color3, meshes = [];
    function colored(m, h) {
      var c = rgb(h), n = m.getTotalVertices(), cols = new Float32Array(n * 4);
      for (var i = 0; i < n; i++) { cols[i * 4] = c[0] / 255; cols[i * 4 + 1] = c[1] / 255; cols[i * 4 + 2] = c[2] / 255; cols[i * 4 + 3] = 1; }
      m.setVerticesData(B.VertexBuffer.ColorKind, cols); return m;
    }
    function part(kind, o, h, pos, rot) {
      var m = B.MeshBuilder[kind]('bbp', o, scene);
      if (rot) m.rotation.set(rot[0], rot[1], rot[2]);
      m.position.set(pos[0], pos[1], pos[2]); m.bakeCurrentTransformIntoVertices();
      return colored(m, h);
    }
    function wedge(h) {      // the roof piece: low edge in front (+z), rising to the back (-z); turn 0 faces the street
      var p = [-0.5, -0.5, 0.5, 0.5, -0.5, 0.5, 0.5, 0.5, -0.5, -0.5, 0.5, -0.5,    // the slope
        -0.5, -0.5, -0.5, 0.5, -0.5, -0.5, 0.5, 0.5, -0.5, -0.5, 0.5, -0.5,          // the back
        -0.5, -0.5, 0.5, -0.5, -0.5, -0.5, 0.5, -0.5, -0.5, 0.5, -0.5, 0.5,          // the bottom
        -0.5, -0.5, 0.5, -0.5, 0.5, -0.5, -0.5, -0.5, -0.5,                            // the left side
        0.5, -0.5, 0.5, 0.5, -0.5, -0.5, 0.5, 0.5, -0.5];                              // the right side
      var ix = [0, 1, 2, 0, 2, 3, 4, 6, 5, 4, 7, 6, 8, 10, 9, 8, 11, 10, 12, 13, 14, 15, 17, 16];
      var vd = new B.VertexData(), nr = [];
      vd.positions = p; vd.indices = ix; B.VertexData.ComputeNormals(p, ix, nr); vd.normals = nr;
      var m = new B.Mesh('bbwedge', scene); vd.applyToMesh(m, true);
      return colored(m, h);
    }
    function merge(list) { var m = B.Mesh.MergeMeshes(list, true, true); return m; }
    var itemMat = new B.StandardMaterial('bbItemMat', scene);
    itemMat.diffuseColor = new C3(1, 1, 1); itemMat.specularColor = new C3(0.04, 0.04, 0.04); itemMat.backFaceCulling = false;
    var texData = {};
    TYPES.forEach(function (t, ti) {
      var m;
      if (t.mat) {
        m = B.MeshBuilder.CreateBox('bb_' + t.id, { size: 1 }, scene);
        var mt = new B.StandardMaterial('bbMat_' + t.id, scene), px = CT.bbTexPixels(t.id);
        texData[t.id] = px;
        var tx = B.RawTexture.CreateRGBATexture(px, 16, 16, scene, false, false, B.Texture.NEAREST_SAMPLINGMODE);
        tx.hasAlpha = !!t.mat.see; mt.diffuseTexture = tx; mt.specularColor = new C3(0.03, 0.03, 0.03);
        if (t.mat.see) { mt.useAlphaFromDiffuseTexture = true; mt.backFaceCulling = false; }
        m.material = mt;
      } else {
        var id = t.id, L = [];
        if (id === 'door') {        // doors and windows sit on the cell's front side (+z): turn 0 faces the street
          L.push(part('CreateBox', { width: 0.92, height: 1, depth: 0.1 }, '#f3e6c8', [0, 0, 0.44]), part('CreateBox', { width: 0.72, height: 0.9, depth: 0.12 }, '#9b5d34', [0, -0.05, 0.46]));
          L.push(part('CreateSphere', { diameter: 0.12, segments: 6 }, '#f7cf3b', [0.22, -0.05, 0.54]));
        } else if (id === 'window') {
          L.push(part('CreateBox', { width: 1, height: 1, depth: 0.1 }, '#ffffff', [0, 0, 0.44]), part('CreateBox', { width: 0.78, height: 0.78, depth: 0.1 }, '#7fc8ee', [0, 0, 0.46]));
          L.push(part('CreateBox', { width: 0.07, height: 0.8, depth: 0.1 }, '#ffffff', [0, 0, 0.5]), part('CreateBox', { width: 0.8, height: 0.07, depth: 0.1 }, '#ffffff', [0, 0, 0.5]));
        } else if (id === 'lamp') {
          L.push(part('CreateCylinder', { height: 0.1, diameter: 0.45, tessellation: 10 }, '#5a4a52', [0, -0.45, 0]), part('CreateCylinder', { height: 0.7, diameter: 0.1, tessellation: 8 }, '#5a4a52', [0, -0.05, 0]));
          L.push(part('CreateSphere', { diameter: 0.36, segments: 8 }, '#fff1a8', [0, 0.32, 0]));
        } else if (id === 'flower') {
          L.push(part('CreateCylinder', { height: 0.55, diameter: 0.07, tessellation: 6 }, '#3c8a3c', [0, -0.22, 0]), part('CreateSphere', { diameter: 0.2, segments: 6 }, '#f7cf3b', [0, 0.1, 0]));
          for (var q = 0; q < 5; q++) { var a = q / 5 * 6.283; L.push(part('CreateSphere', { diameter: 0.2, segments: 6 }, '#f59ac6', [Math.cos(a) * 0.15, 0.1, Math.sin(a) * 0.15])); }
          L.push(part('CreateBox', { width: 0.24, height: 0.08, depth: 0.12 }, '#5fb648', [0.1, -0.25, 0], [0, 0, 0.5]));
        } else L.push(wedge('#d4574a'));
        m = merge(L); m.name = 'bb_' + id; m.material = itemMat;
      }
      m.isPickable = false; m.alwaysSelectAsActiveMesh = true;      // thin instances are spread out: never cull them by the base box
      if (parent) m.parent = parent;
      m.setEnabled(false);
      m.metadata = { bbType: ti, mats: new Float32Array(0), count: 0, tex: texData[t.id] || null };
      meshes.push(m);
    });
    function sync(b) {
      var lists = TYPES.map(function () { return []; });
      if (b) for (var idx in b.cells) lists[b.cells[idx] >> 2].push(+idx, b.cells[idx] & 3);
      lists.forEach(function (L, ti) {
        var m = meshes[ti], n = L.length / 2, arr = new Float32Array(n * 16);
        for (var e = 0; e < n; e++) {
          var c = CT.bbIjk(b, L[e * 2]), r = L[e * 2 + 1] * Math.PI / 2, co = Math.cos(r) * scale, si = Math.sin(r) * scale, o = e * 16;
          arr[o] = co; arr[o + 2] = -si; arr[o + 5] = scale; arr[o + 8] = si; arr[o + 10] = co; arr[o + 15] = 1;
          arr[o + 12] = (c[0] + 0.5 - b.W / 2) * scale; arr[o + 13] = (c[1] + 0.5) * scale; arr[o + 14] = (c[2] + 0.5 - b.D / 2) * scale;
        }
        m.metadata.mats = arr; m.metadata.count = n;
        if (n) { m.thinInstanceSetBuffer('matrix', arr, 16, true); m.setEnabled(true); }
        else m.setEnabled(false);
      });
    }
    return { meshes: meshes, sync: sync, count: function () { return meshes.reduce(function (s, m) { return s + m.metadata.count; }, 0); } };
  };

  var doc = typeof document !== 'undefined' ? document : null;
  var CSS = '#bbPanel{position:fixed;inset:0;z-index:20;touch-action:none;user-select:none;-webkit-user-select:none;font-family:"Trebuchet MS",sans-serif}' +
    '#bbPanel.hidden,#bbPanel .hidden{display:none!important}' +
    '#bbStage{position:absolute;inset:0;touch-action:none}' +
    '.bbbtn{min-width:58px;min-height:58px;border:3px solid #fff;border-radius:18px;background:#7fb6e8;color:#fff;font:bold 16px "Trebuchet MS",sans-serif;box-shadow:0 3px 8px rgba(0,0,0,.25);padding:4px 10px;cursor:pointer}' +
    '.bbbtn.on{background:#e75ea8}.bbbtn.del.on{background:#d9534f}.bbbtn.ok{background:#5cb85c}.bbbtn:disabled{opacity:.45}' +
    '#bbTop{position:absolute;top:calc(8px + var(--st,0px));left:calc(8px + var(--sl,0px));right:calc(8px + var(--sr,0px));display:flex;gap:8px;align-items:center}' +
    '#bbInfo{flex:1;color:#3d3f47;font-weight:bold;font-size:16px;background:rgba(255,255,255,.85);border-radius:16px;padding:8px 12px;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
    '#bbTools{position:absolute;left:calc(8px + var(--sl,0px));top:calc(78px + var(--st,0px));display:flex;flex-direction:column;gap:8px}' +
    '#bbZoom{position:absolute;right:calc(8px + var(--sr,0px));top:calc(78px + var(--st,0px));display:flex;flex-direction:column;gap:8px}' +
    '#bbBar{position:absolute;left:calc(8px + var(--sl,0px));right:calc(8px + var(--sr,0px));bottom:calc(8px + var(--sb,0px));display:flex;gap:6px;overflow-x:auto;padding:6px;background:rgba(255,255,255,.85);border-radius:20px;-webkit-overflow-scrolling:touch;touch-action:pan-x}' +
    '.bbsw{flex:0 0 auto;width:62px;height:62px;border-radius:14px;border:4px solid #fff;font-size:26px;position:relative;box-shadow:0 2px 5px rgba(0,0,0,.2);image-rendering:pixelated;background-size:cover;cursor:pointer;padding:0}' +
    '.bbsw.on{border-color:#e75ea8;transform:translateY(-4px)}.bbsw span{position:absolute;left:0;right:0;bottom:1px;font-size:11px;font-weight:bold;color:#3d3f47;text-shadow:0 0 3px #fff}' +
    '.bbsw.item{background:#fff8ec}' +
    '#bbMsg{position:absolute;left:50%;bottom:calc(96px + var(--sb,0px));transform:translateX(-50%);background:rgba(60,40,90,.8);color:#fff;font-weight:bold;border-radius:14px;padding:8px 14px;font-size:16px;pointer-events:none;max-width:80%;text-align:center}' +
    '#bbDlg{position:absolute;inset:0;background:rgba(60,40,90,.4);display:flex;align-items:center;justify-content:center;padding:10px;z-index:2}' +
    '#bbDlg .bbcard{background:#fff8ec;border-radius:22px;padding:16px;max-width:560px;width:100%;max-height:100%;overflow-y:auto;text-align:center}' +
    '#bbDlg h2{margin:4px 0 10px;color:#5a3d7a}#bbDlg .bbrow{display:flex;flex-wrap:wrap;gap:8px;justify-content:center}' +
    '#bbDlg .bbslot{display:flex;align-items:center;gap:8px;justify-content:space-between;background:#fff;border-radius:16px;padding:6px 10px;margin:6px 0;border:2px solid #eadcf8}' +
    '#bbDlg .bbslot b{color:#3d3f47;text-align:left}#bbDlg .bbbig{min-height:70px;font-size:18px;flex:1 1 220px}' +
    '@media (max-height:500px){.bbbtn{min-width:50px;min-height:50px;font-size:14px;border-radius:14px}#bbTools,#bbZoom{top:calc(66px + var(--st,0px));gap:6px}.bbsw{width:54px;height:54px}#bbMsg{bottom:calc(82px + var(--sb,0px))}}';

  CT.kitOn && CT.kitOn('attach', function (opts) {
    var B = G.BABYLON; if (!B || !opts.R || !doc) return;
    var R = opts.R, engine = R.engine, townScene = R.scene, store = opts.store;
    var S = CT.bbSession = { open: false, build: null, tool: 0, del: false, turn: 0, held: false, scene: null, cam: null, kit: null, slot: -1, dlg: null };

    // ---- My Spot in town: her chosen template build, drawn at spot W2 (2 m blocks), with walls ----
    var spotW = CT.westById(SPOT_ID), spotRoot = new B.TransformNode('bbSpot', townScene);
    spotRoot.position.set(spotW.x, 0, spotW.z); spotRoot.rotation.y = spotW.face;
    var spotKit = null, spotBoxes = [];
    function showSpot() {
      var slot = CT.bbMySpot(store), b = slot >= 0 ? CT.bbLoad(store, slot) : null;
      if (b && b.mode !== 'tpl') b = null;
      if (!spotKit && b) spotKit = CT.bbKit(townScene, MODES.tpl.town, spotRoot);
      if (spotKit) spotKit.sync(b || CT.bbNew('tpl'));
      var boxes = opts.world && opts.world.boxes;
      if (boxes) {
        spotBoxes.forEach(function (x) { var i = boxes.indexOf(x); if (i >= 0) boxes.splice(i, 1); });
        spotBoxes = CT.bbSpotBoxes(b); spotBoxes.forEach(function (x) { boxes.push(x); });
      }
      S.spot = { slot: slot, n: b ? b.n : 0 };
    }
    showSpot();
    var baseInside = R.setInside;
    R.setInside = function (on) { baseInside(on); spotRoot.setEnabled(!R.isInside()); };

    // ---- the builder's own scene (made the first time it opens) ----
    function makeScene() {
      var sc = new B.Scene(engine);
      if (B.EngineStore && 'LastCreatedScene' in B.EngineStore) try { B.EngineStore._LastCreatedScene = townScene; } catch (e) { /* ignore */ }
      sc.clearColor = new B.Color4(0.78, 0.89, 0.98, 1); sc.skipPointerMovePicking = true;
      var cam = new B.ArcRotateCamera('bbCam', Math.PI / 2, 1.0, 30, new B.Vector3(0, 2, 0), sc);
      cam.inputs.clear(); cam.minZ = 0.2; cam.maxZ = 600; cam.fov = 0.9;
      var hemi = new B.HemisphericLight('bbHemi', new B.Vector3(0.2, 1, 0.3), sc);
      hemi.intensity = 0.8; hemi.groundColor = new B.Color3(0.45, 0.45, 0.5); hemi.specular = new B.Color3(0, 0, 0);
      var sun = new B.DirectionalLight('bbSun', new B.Vector3(-0.4, -1, -0.6), sc); sun.intensity = 0.5;
      S.scene = sc; S.cam = cam; S.kit = CT.bbKit(sc, 1, null); S.grounds = {};
    }
    function groundFor(mode) {
      if (S.grounds[mode]) return S.grounds[mode];
      var M = MODES[mode], sc = S.scene, root = new B.TransformNode('bbGround_' + mode, sc), px = new Uint8Array(16 * 16 * 4);
      var g0 = mode === 'tpl' ? [150, 205, 120] : [168, 214, 150];
      for (var y = 0; y < 16; y++) for (var x = 0; x < 16; x++) { var o = (y * 16 + x) * 4, line = x === 0 || y === 0, f = line ? 0.86 : 1; px[o] = g0[0] * f; px[o + 1] = g0[1] * f; px[o + 2] = g0[2] * f; px[o + 3] = 255; }
      var tx = B.RawTexture.CreateRGBATexture(px, 16, 16, sc, false, false, B.Texture.NEAREST_SAMPLINGMODE); tx.uScale = M.W; tx.vScale = M.D;
      var gm = new B.StandardMaterial('bbGroundMat_' + mode, sc); gm.diffuseTexture = tx; gm.specularColor = new B.Color3(0, 0, 0);
      var gr = B.MeshBuilder.CreateGround('bbFloor_' + mode, { width: M.W, height: M.D, subdivisions: 12 }, sc); gr.material = gm; gr.parent = root; gr.isPickable = false;
      gr.metadata = { tex: px, uScale: M.W, vScale: M.D };
      function slab(w, h, d, x, y, z, c) {
        var m = B.MeshBuilder.CreateBox('bbEdge', { width: w, height: h, depth: d }, sc), mt = new B.StandardMaterial('bbEdgeMat', sc), k = rgb(c);
        mt.diffuseColor = new B.Color3(k[0] / 255, k[1] / 255, k[2] / 255); mt.specularColor = new B.Color3(0, 0, 0);
        m.material = mt; m.position.set(x, y, z); m.parent = root; m.isPickable = false; return m;
      }
      var hw = M.W / 2, hd = M.D / 2;
      slab(M.W + 0.6, 0.3, 0.3, 0, -0.1, -hd - 0.15, '#ffffff'); slab(M.W + 0.6, 0.3, 0.3, 0, -0.1, hd + 0.15, '#ffffff');
      slab(0.3, 0.3, M.D, -hw - 0.15, -0.1, 0, '#ffffff'); slab(0.3, 0.3, M.D, hw + 0.15, -0.1, 0, '#ffffff');
      if (mode === 'tpl') {          // the street is in front (+z), like the town: a road, its dashes, and an arrow to the front
        slab(M.W + 12, 0.1, 5, 0, -0.06, hd + 3, '#8f9199');
        for (var i = 0; i < 8; i++) slab(1.4, 0.12, 0.25, -hw + 2 + i * 2.6, -0.04, hd + 3, '#ffffff');
        slab(0.5, 0.12, 2.2, 0, 0.0, hd + 1.4, '#f7cf3b'); slab(1.6, 0.12, 0.5, 0, 0.0, hd + 0.5, '#f7cf3b');
        for (var t = 0; t < 4; t++) slab(0.3, 1.2, 0.3, (t % 2 ? 1 : -1) * (hw + 0.15), 0.5, (t < 2 ? -1 : 1) * (hd + 0.15), '#f08a24');   // corner posts
      }
      S.grounds[mode] = root; return root;
    }
    function setBuild(b) {
      S.build = b;
      Object.keys(S.grounds).forEach(function (k) { S.grounds[k].setEnabled(k === b.mode); });
      groundFor(b.mode).setEnabled(true);
      var M = MODES[b.mode];
      S.cam.target.set(0, 2, 0); S.cam.alpha = Math.PI / 2; S.cam.beta = 1.0; S.cam.radius = M.W * 0.95;
      S.cam.lowerRadiusLimit = 4; S.cam.upperRadiusLimit = M.W * 2.2;
      S.kit.sync(b); info();
    }

    // ---- the screen ----
    var st = doc.createElement('style'); st.textContent = CSS; doc.head.appendChild(st);
    var P = doc.createElement('div'); P.id = 'bbPanel'; P.className = 'hidden';
    var swatches = TYPES.map(function (t, i) {
      if (t.item) return '<button class="bbsw item" type="button" data-t="' + i + '" aria-label="' + t.name + '">' + t.item.icon + '<span>' + t.name + '</span></button>';
      return '<button class="bbsw" type="button" data-t="' + i + '" aria-label="' + t.name + '" style="background-color:' + t.mat.c + '"><span>' + t.name + '</span></button>';
    }).join('');
    P.innerHTML = '<div id="bbStage"></div>' +
      '<div id="bbTop"><div id="bbInfo"></div><button class="bbbtn" type="button" data-a="new">New</button><button class="bbbtn" type="button" data-a="save">Save</button>' +
      '<button class="bbbtn" type="button" data-a="load">Open</button><button class="bbbtn" type="button" data-a="close" aria-label="Close">&#10005;</button></div>' +
      '<div id="bbTools"><button class="bbbtn on" type="button" data-a="build">Build</button><button class="bbbtn del" type="button" data-a="del">Delete</button>' +
      '<button class="bbbtn" type="button" data-a="undo">Undo</button><button class="bbbtn" type="button" data-a="turn">Turn</button></div>' +
      '<div id="bbZoom"><button class="bbbtn" type="button" data-a="zin" aria-label="Zoom in">+</button><button class="bbbtn" type="button" data-a="zout" aria-label="Zoom out">&minus;</button></div>' +
      '<div id="bbBar">' + swatches + '</div><div id="bbMsg" class="hidden"></div><div id="bbDlg" class="hidden"><div class="bbcard"></div></div>';
    doc.body.appendChild(P);
    function q(sel) { return P.querySelector(sel); }
    // swatch pictures: the real block patterns, drawn into the buttons
    try {
      TYPES.forEach(function (t, i) {
        if (!t.mat) return;
        var cv = doc.createElement('canvas'); cv.width = 16; cv.height = 16;
        var g = cv.getContext('2d'); if (!g) return;
        var im = g.createImageData(16, 16), px = CT.bbTexPixels(t.id);
        for (var k = 0; k < px.length; k++) im.data[k] = k % 4 === 3 ? 255 : px[k];
        g.putImageData(im, 0, 0);
        q('[data-t="' + i + '"]').style.backgroundImage = 'url(' + cv.toDataURL() + ')';
      });
    } catch (e) { /* plain colors are fine */ }
    var msgT = null;
    function msg(t) { var m = q('#bbMsg'); m.textContent = t; m.classList.remove('hidden'); clearTimeout(msgT); msgT = setTimeout(function () { m.classList.add('hidden'); }, 2200); }
    function info() {
      if (!S.build) return;
      var b = S.build, t = TYPES[S.tool], turnable = !!t.item;
      q('#bbInfo').textContent = MODES[b.mode].name + ' \u00B7 ' + b.n + ' block' + (b.n === 1 ? '' : 's') + (S.del ? ' \u00B7 tap a block to take it away' : ' \u00B7 ' + t.name);
      q('[data-a="build"]').classList.toggle('on', !S.del); q('[data-a="del"]').classList.toggle('on', S.del);
      q('[data-a="undo"]').disabled = !b.undo.length; q('[data-a="turn"]').disabled = !turnable;
      Array.prototype.forEach.call(P.querySelectorAll('.bbsw'), function (el) { el.classList.toggle('on', +el.getAttribute('data-t') === S.tool); });
    }
    function redraw() { S.kit.sync(S.build); info(); }

    // dialogs: choose a mode, save, open (big buttons, no typing)
    function dlg(html) { var d = q('#bbDlg'); d.querySelector('.bbcard').innerHTML = html; d.classList.remove('hidden'); S.dlg = true; }
    function dlgClose() { q('#bbDlg').classList.add('hidden'); S.dlg = null; }
    function chooseMode(first) {
      dlg('<h2>What do you want to build?</h2><div class="bbrow">' +
        '<button class="bbbtn bbbig" type="button" data-mode="free">Free Play<br><small>A big space. Build anything!</small></button>' +
        '<button class="bbbtn bbbig ok" type="button" data-mode="tpl">Building Template<br><small>Fits one town spot</small></button></div>' +
        '<div class="bbrow" style="margin-top:8px"><button class="bbbtn" type="button" data-a="load">Open a saved build</button>' +
        (first ? '<button class="bbbtn" type="button" data-a="close">Back to town</button>' : '<button class="bbbtn" type="button" data-x="1">Keep building</button>') + '</div>');
    }
    function slotLine(s, i) { return s ? 'Slot ' + (i + 1) + ': ' + MODES[s.mode].name + ', ' + s.n + ' block' + (s.n === 1 ? '' : 's') : 'Slot ' + (i + 1) + ': empty'; }
    function saveDlg(sure) {
      var sl = CT.bbSlots(store), h = '<h2>Save your build</h2>';
      sl.forEach(function (s, i) {
        h += '<div class="bbslot"><b>' + slotLine(s, i) + '</b>' + (sure === i ? '<span><button class="bbbtn ok" type="button" data-save="' + i + '" data-sure="1">Yes, save over it</button> <button class="bbbtn" type="button" data-a="save">No</button></span>'
          : '<button class="bbbtn ok" type="button" data-save="' + i + '">Save here</button>') + '</div>';
      });
      dlg(h + '<button class="bbbtn" type="button" data-x="1">Cancel</button>');
    }
    function loadDlg() {
      var sl = CT.bbSlots(store), my = CT.bbMySpot(store), h = '<h2>Open a build</h2>', any = false;
      sl.forEach(function (s, i) {
        if (!s) return; any = true;
        h += '<div class="bbslot"><b>' + slotLine(s, i) + (my === i ? ' \u2B50 at My Spot' : '') + '</b><span><button class="bbbtn ok" type="button" data-load="' + i + '">Open</button>' +
          (s.mode === 'tpl' ? (my === i ? ' <button class="bbbtn" type="button" data-spot="-1">Take it off My Spot</button>' : ' <button class="bbbtn on" type="button" data-spot="' + i + '">Use my building</button>') : '') + '</span></div>';
      });
      if (!any) h += '<p>No saved builds yet. Tap Save to keep one!</p>';
      dlg(h + '<p style="font-size:14px;color:#5b5d66">"Use my building" puts a Building Template build on My Spot (W2, next door). Only you see it.</p><button class="bbbtn" type="button" data-x="1">Back</button>');
    }
    P.addEventListener('click', function (ev) {
      var el = ev.target.closest('[data-a],[data-t],[data-mode],[data-save],[data-load],[data-spot],[data-x]'); if (!el) return;
      ev.preventDefault();
      if (el.hasAttribute('data-x')) { dlgClose(); return; }
      if (el.hasAttribute('data-t')) { S.tool = +el.getAttribute('data-t'); S.del = false; info(); return; }
      if (el.hasAttribute('data-mode')) { dlgClose(); S.slot = -1; setBuild(CT.bbNew(el.getAttribute('data-mode'))); msg(el.getAttribute('data-mode') === 'tpl' ? 'This space is one town spot. The street is in front!' : 'Tap the ground to put a block!'); return; }
      if (el.hasAttribute('data-save')) {
        var i = +el.getAttribute('data-save'), sl = CT.bbSlots(store);
        if (sl[i] && !el.hasAttribute('data-sure') && i !== S.slot) { saveDlg(i); return; }
        if (CT.bbSave(store, i, S.build)) { S.slot = i; dlgClose(); msg('Saved in slot ' + (i + 1) + '!'); if (CT.bbMySpot(store) === i) showSpot(); }
        else msg('Could not save on this device.');
        return;
      }
      if (el.hasAttribute('data-load')) { var b = CT.bbLoad(store, +el.getAttribute('data-load')); if (b) { S.slot = +el.getAttribute('data-load'); dlgClose(); setBuild(b); msg('Opened slot ' + (S.slot + 1) + '.'); } return; }
      if (el.hasAttribute('data-spot')) {
        var sp = +el.getAttribute('data-spot');
        if (CT.bbSetMySpot(store, sp)) { showSpot(); loadDlg(); msg(sp >= 0 ? 'Your building is at My Spot now!' : 'My Spot is empty again.'); }
        return;
      }
      var a = el.getAttribute('data-a');
      if (a === 'close') closeBuilder();
      else if (a === 'new') chooseMode(false);
      else if (a === 'save') saveDlg();
      else if (a === 'load') loadDlg();
      else if (a === 'build') { S.del = false; info(); }
      else if (a === 'del') { S.del = !S.del; info(); }
      else if (a === 'undo') { if (CT.bbUndo(S.build)) redraw(); }
      else if (a === 'turn') { S.turn = (S.turn + 1) & 3; msg('Turned! New pieces face the other way.'); }
      else if (a === 'zin') zoom(0.8);
      else if (a === 'zout') zoom(1.25);
    });
    function zoom(f) { var c = S.cam; c.radius = Math.max(c.lowerRadiusLimit, Math.min(c.upperRadiusLimit, c.radius * f)); }

    // ---- touch and mouse on the stage: tap = place or delete, drag = spin, two fingers = pinch zoom ----
    var stage = q('#bbStage'), pts = {}, gest = null;
    function count() { return Object.keys(pts).length; }
    function pinchD() { var k = Object.keys(pts), a = pts[k[0]], b = pts[k[1]]; return Math.hypot(a.x - b.x, a.y - b.y); }
    stage.addEventListener('pointerdown', function (e) {
      e.preventDefault(); try { stage.setPointerCapture(e.pointerId); } catch (x) { /* ignore */ }
      pts[e.pointerId] = { x: e.clientX, y: e.clientY };
      if (count() === 1) gest = { x0: e.clientX, y0: e.clientY, lx: e.clientX, ly: e.clientY, moved: false, multi: false };
      else if (gest) { gest.multi = true; gest.pd = pinchD(); }
    });
    stage.addEventListener('pointermove', function (e) {
      var p = pts[e.pointerId]; if (!p || !gest) return;
      p.x = e.clientX; p.y = e.clientY;
      if (count() >= 2) { var d = pinchD(); if (gest.pd > 10 && d > 10) zoom(gest.pd / d); gest.pd = d; return; }
      if (!gest.moved && Math.hypot(e.clientX - gest.x0, e.clientY - gest.y0) > 10) gest.moved = true;
      if (gest.moved) {
        S.cam.alpha -= (e.clientX - gest.lx) * 0.009;
        S.cam.beta = Math.max(0.15, Math.min(1.5, S.cam.beta - (e.clientY - gest.ly) * 0.007));
      }
      gest.lx = e.clientX; gest.ly = e.clientY;
    });
    function up(e) {
      if (!pts[e.pointerId]) return;
      delete pts[e.pointerId];
      if (gest && !count()) { if (!gest.moved && !gest.multi && e.type === 'pointerup') tap(e.clientX, e.clientY); gest = null; }
    }
    stage.addEventListener('pointerup', up); stage.addEventListener('pointercancel', up);
    stage.addEventListener('wheel', function (e) { e.preventDefault(); zoom(e.deltaY > 0 ? 1.12 : 1 / 1.12); }, { passive: false });
    function tap(cx, cy) {
      var b = S.build; if (!b || S.dlg) return null;
      var cv = engine.getRenderingCanvas && engine.getRenderingCanvas(), r = cv && cv.getBoundingClientRect ? cv.getBoundingClientRect() : { left: 0, top: 0 };
      var ray = S.scene.createPickingRay(cx - r.left, cy - r.top, B.Matrix.Identity(), S.cam);
      var res = CT.bbRay(b, [ray.origin.x + b.W / 2, ray.origin.y, ray.origin.z + b.D / 2], [ray.direction.x, ray.direction.y, ray.direction.z]);
      if (!res) return null;
      var done = false;
      if (S.del) { if (res.hit) done = CT.bbRemove(b, res.hit[0], res.hit[1], res.hit[2]); }
      else if (res.put) {
        done = CT.bbPlace(b, res.put[0], res.put[1], res.put[2], S.tool, S.turn);
        if (!done && b.n >= MAX_BLOCKS) msg('This build is full! Take some blocks away first.');
      }
      if (done) redraw();
      return done;
    }
    // test hook: where a cell's top middle lands on the screen (page pixels), so the checks can tap it for real
    CT.bbScreenOf = function (i, j, k) {
      var b = S.build, W = engine.getRenderWidth(), H = engine.getRenderHeight(), hs = engine.getHardwareScalingLevel ? engine.getHardwareScalingLevel() : 1;
      var v = B.Vector3.Project(new B.Vector3(i + 0.5 - b.W / 2, j, k + 0.5 - b.D / 2), B.Matrix.Identity(), S.scene.getTransformMatrix(), S.cam.viewport.toGlobal(W, H));
      return { x: v.x * hs, y: v.y * hs };
    };
    CT.bbTap = tap;

    // ---- open and close; while open, the town's frame draws the builder instead ----
    function openBuilder() {
      if (S.open) return;
      if (!S.scene) makeScene();
      S.open = true; S.held = true;
      if (opts.cover) opts.cover(true);
      P.classList.remove('hidden');
      if (!S.build) { setBuild(CT.bbNew('free')); chooseMode(true); } else info();
      if (opts.emit) opts.emit({ type: 'builder_open' });
    }
    function closeBuilder() {
      if (!S.open) return;
      S.open = false; dlgClose(); P.classList.add('hidden'); pts = {}; gest = null;
      var me = opts.me && opts.me(), w = CT.westById(DEPT_ID);
      if (me) { var o = CT.toWorld(w, 0, CT.BB_DOOR.outZ); me.x = o.x; me.z = o.z; me.yaw = w.face; if (opts.snap) opts.snap(); }   // step back out of the door
      if (opts.cover) opts.cover(false);
      if (opts.emit) opts.emit({ type: 'builder_close' });
    }
    CT.bbOpen = openBuilder; CT.bbClose = closeBuilder;
    var baseFrame = R.frame;
    R.frame = function (dt, p, list, c) {
      if (S.open && S.scene) { S.scene.render(); return; }
      return baseFrame.call(R, dt, p, list, c);
    };
    G.addEventListener('keydown', function (e) {
      if (!S.open) return;
      if (e.code === 'Escape') { e.stopImmediatePropagation(); if (S.dlg) dlgClose(); else closeBuilder(); }
      else if ((e.ctrlKey || e.metaKey) && e.code === 'KeyZ') { if (CT.bbUndo(S.build)) redraw(); }
    }, true);
    G.addEventListener('popstate', function () {       // the tablet's Back button: close the builder (and the menu the town opens for Back)
      if (!S.open) return;
      closeBuilder();
      setTimeout(function () { var m = doc.getElementById('menuPanel'); if (m && !m.classList.contains('hidden')) { var x = m.querySelector('.xbtn.close'); if (x) x.click(); } }, 0);
    });

    // ---- the door: walk in to open the builder (again only after stepping away) ----
    CT.kitOn('tick', function () {
      if (S.open) return;
      var me = opts.me && opts.me(); if (!me) return;
      var at = CT.bbAtDoor(me.x, me.z);
      if (!at) { S.held = false; return; }
      if (!S.held && (!opts.playing || opts.playing()) && !(CT.vehBusy && CT.vehBusy())) openBuilder();
    });
    CT.kitOn('reset', function () { closeBuilder(); });
    CT.bbStats = function () {
      return { open: S.open, mode: S.build && S.build.mode, n: S.build ? S.build.n : 0, drawn: S.kit ? S.kit.count() : 0, undo: S.build ? S.build.undo.length : 0,
        del: S.del, tool: TYPES[S.tool].id, turn: S.turn, slot: S.slot, spot: S.spot, spotDrawn: spotKit ? spotKit.count() : 0, spotBoxes: spotBoxes.length,
        meshes: S.scene ? S.scene.meshes.filter(function (m) { return m.isEnabled(); }).length : 0, dlg: !!S.dlg };
    };
  });

  if (typeof module !== 'undefined' && module.exports) module.exports = CT;
})(typeof globalThis !== 'undefined' ? globalThis : this);
