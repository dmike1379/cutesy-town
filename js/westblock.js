/* Cutesy Town - westblock.js (the West Block: a second 3x3 block next door, so the town has 18 spots)
   What it holds:
     1. the West Block as DATA: 9 squares to the WEST of the first block, mirrored, so its Forest sits back to back with
        the first Forest. 7 empty lots (grey, a "coming soon" sign each; spot 1 is saved for a dollhouse portal later),
        its own center square with a little fountain, and its Forest. Spots are numbered W1-W8 on the map.
     2. the shapes of those squares (the same part kinds town.js uses), the streets that join the two blocks, and the
        green strip that makes the two Forests one big forest. The two Forests share the ONE purple swirl (forest.js):
        it stays where it is, and a stepping-stone path runs to it from the West Forest. Nothing is copied: one Bank, one
        Airport, one swirl.
     3. hooks, so the other files change only a line each: where you are (CT.areaAt), the walls (CT.buildWorld),
        drawing (CT.createRenderer, using the renderer's buildParts), and the pop-up map (CT.drawTownMap).
   No credits, no jobs, no database writes, no new database paths. The West Block's squares are not in CT.PLACES and not
   in CT.AREA_IDS, so the numbers sent to friends do not change (a friend there shows as "street", like any walkway).
   World x: the West Block sits at x = 84 to 240 (Babylon's x runs to the left when you look at the top row, so west
   is +x). Inside rooms live far away (z = +300 and -300), so nothing overlaps. */
(function (G) {
  'use strict';
  var CT = G.CT = G.CT || (typeof require === 'function' ? require('./core.js') : {});
  var C = CT.C, STEP = C.STEP, CELL = C.CELL;

  // ---------- 1. the squares ----------
  // wcol 0 = the column next to the first block (x = 104), 1 = the middle (x = 156), 2 = the far west (x = 208).
  // face: which way the front looks (as in core.js): top row looks south, bottom row looks north, the middle row looks
  // at the West Block's own center. The West Forest looks west (to its center); its back touches the first Forest's back.
  C.EDGE_W = 84 + 3 * STEP;                      // 240: how far west you can walk (town.js uses it; east stays at -84)
  CT.WEST_X0 = 84;                               // where the West Block starts (the first block's edge)
  function wx(wcol) { return 2 * STEP + wcol * STEP; }   // 104, 156, 208
  function wz(row) { return (row - 1) * STEP; }
  CT.WEST = [
    { id: 'west_1', spot: 1, name: 'Dollhouse spot', wcol: 2, row: 0, kind: 'dollhouse' },
    { id: 'west_2', spot: 2, name: 'Spot W2', wcol: 1, row: 0, kind: 'lot' },
    { id: 'west_3', spot: 3, name: 'Spot W3', wcol: 0, row: 0, kind: 'lot' },
    { id: 'west_4', spot: 4, name: 'Spot W4', wcol: 2, row: 1, kind: 'lot' },
    { id: 'west_forest', spot: 5, name: 'West Forest', wcol: 0, row: 1, kind: 'forest' },
    { id: 'west_6', spot: 6, name: 'Spot W6', wcol: 2, row: 2, kind: 'lot' },
    { id: 'west_7', spot: 7, name: 'Spot W7', wcol: 1, row: 2, kind: 'lot' },
    { id: 'west_8', spot: 8, name: 'Spot W8', wcol: 0, row: 2, kind: 'lot' },
    { id: 'west_center', spot: 0, name: 'West Block Center', wcol: 1, row: 1, kind: 'center' }
  ];
  CT.WEST.forEach(function (w) {
    w.x = wx(w.wcol); w.z = wz(w.row);
    w.face = w.row === 0 ? 0 : w.row === 2 ? Math.PI : (w.wcol === 0 ? Math.PI / 2 : w.wcol === 2 ? -Math.PI / 2 : 0);
  });
  CT.westById = function (id) { for (var i = 0; i < CT.WEST.length; i++) if (CT.WEST[i].id === id) return CT.WEST[i]; return null; };

  // which West square a point is in (null = not in one)
  CT.westAt = function (x, z) {
    var h = CELL / 2;
    for (var i = 0; i < CT.WEST.length; i++) { var w = CT.WEST[i]; if (Math.abs(x - w.x) <= h && Math.abs(z - w.z) <= h) return w; }
    return null;
  };
  var baseAreaAt = CT.areaAt;
  CT.areaAt = function (x, z) {
    var a = baseAreaAt(x, z);
    if (a !== 'street') return a;
    var w = CT.westAt(x, z);
    return w ? w.id : 'street';
  };

  // ---------- 2. the shapes (local coordinates: +z is out of the front, toward the street; no x flip here) ----------
  var WEST_COLORS = { wall: '#b8b9bd', roof: '#c9b8e8', trim: '#f48fc0', dark: '#5a4a52', door: '#7b7e86', ground: '#86c96f',
    snow: '#eef4fb', wood: '#8a5a35', leaf: '#3cb44b', sign: '#fffdf5', tent2: '#9b6fd0' };
  CT.WEST_COLORS = WEST_COLORS;
  function box(w, h, d, x, y, z, c) { return { k: 'box', w: w, h: h, d: d, x: x, y: y, z: z, c: c || 'wall', ry: 0 }; }
  function cone(h, db, dt, tess, x, y, z, c) { return { k: 'cone', h: h, db: db, dt: dt || 0, tess: tess || 4, x: x, y: y, z: z, c: c || 'roof', ry: 0 }; }
  function cyl(h, d, tess, x, y, z, c, rx, rz) { return { k: 'cone', h: h, db: d, dt: d, tess: tess || 12, x: x, y: y, z: z, c: c || 'wall', rx: rx || 0, rz: rz || 0 }; }
  function ball(d, x, y, z, c, sx, sy, sz) { return { k: 'ball', d: d, x: x, y: y, z: z, c: c || 'snow', sx: sx || 1, sy: sy || 1, sz: sz || 1 }; }
  function sign(P, cols, x, z, t1, t2) {
    P.push(cyl(2.2, 0.2, 6, x, 1.1, z, 'wood'));
    P.push({ k: 'board', t1: t1, t2: t2, x: x, y: 2.6, z: z });
    cols.push([x, z, 0.4, 0.4]);
  }
  function trafficCones(P, cols, s) {
    [[-s, -s], [s, -s], [-s, s], [s, s]].forEach(function (q) {
      P.push(cone(0.9, 0.6, 0.08, 10, q[0], 0, q[1], '#f08a24'), cyl(0.12, 0.42, 10, q[0], 0.5, q[1], '#ffffff'));
      cols.push([q[0], q[1], 0.6, 0.6]);
    });
  }

  // an empty lot: a sign and 4 little cones; the dollhouse lot also has a pink circle where its portal will stand
  function lotShape(w) {
    var P = [], cols = [];
    trafficCones(P, cols, 9);
    if (w.kind === 'dollhouse') {
      P.push({ k: 'ring', d: 7, t: 0.35, x: 0, y: 0.12, z: -2 });
      for (var i = 0; i < 8; i++) { var a = i / 8 * 6.283; P.push(ball(0.45, Math.cos(a) * 4.4, 0.25, -2 + Math.sin(a) * 4.4, i % 2 ? '#f7c928' : '#e75ea8')); }
      sign(P, cols, 0, 12, 'Dollhouse spot', 'Portal coming soon!');
    } else sign(P, cols, 0, 12, w.name, 'Coming soon!');
    return { parts: P, cols: cols };
  }

  // the West Block's center: a little round fountain with flower beds, and a sign
  function centerShape() {
    var P = [], cols = [];
    P.push(cyl(0.6, 8, 24, 0, 0.3, 0, 'sign'), cyl(0.08, 7, 24, 0, 0.62, 0, '#7fc3ea'));
    P.push(cyl(2.0, 0.7, 10, 0, 1.6, 0, 'sign'), cyl(0.3, 2.6, 16, 0, 2.6, 0, 'sign'), cyl(0.06, 2.2, 16, 0, 2.78, 0, '#7fc3ea'), ball(0.6, 0, 3.1, 0, '#a9dcf5'));
    cols.push([0, 0, 8, 8]);
    [[-11, -11], [11, -11], [-11, 11], [11, 11]].forEach(function (q, k) {
      P.push(cyl(0.3, 3.2, 10, q[0], 0.15, q[1], '#6b4a2e'));
      for (var i = 0; i < 5; i++) { var a = i / 5 * 6.283; P.push(ball(0.5, q[0] + Math.cos(a) * 0.9, 0.5, q[1] + Math.sin(a) * 0.9, ['#e75ea8', '#f7c928', '#9b6fd0', '#ffffff'][(i + k) % 4])); }
      cols.push([q[0], q[1], 3.2, 3.2]);
    });
    sign(P, cols, 0, 13, 'West Block', 'Town Center');
    return { parts: P, cols: cols };
  }

  // the West Forest: tall trees (the same three-triangle trees as the first Forest), flowers, mushrooms, a log to sit on,
  // and signs that point through the back to the purple swirl. The middle stays open so you can walk straight through.
  function forestShape() {
    var P = [], cols = [];
    P.push(box(38, 0.03, 38, 0, 0.035, 0, 'ground'));
    function tree(x, z, s) {
      P.push(cyl(2.2 * s, 0.7 * s, 6, x, 1.1 * s, z, 'wood'));
      for (var i = 0; i < 3; i++) P.push(cone(3.2 * s, (4.6 - i * 1.1) * s, 0, 7, x, (2 + i * 1.9) * s, z, 'leaf'));
      cols.push([x, z, 1 * s, 1 * s]);
    }
    [[-12, -12, 1.3], [-7, -16, 1.1], [11, -12, 1.2], [15, -3, 1.0], [-15, 3, 0.95], [-14, 14, 0.9], [14, 13, 0.9], [8, -17, 0.8], [-16, -5, 0.85], [-10, 10, 1.15]].forEach(function (t) { tree(t[0], t[1], t[2]); });
    [[-9, 6, '#e75ea8'], [-6, 9, '#f7c928'], [9, 7, '#ffffff'], [11, -6, '#9b6fd0'], [-11, -7, '#e75ea8'], [6, 12, '#f7c928'], [-4, -12, '#9b6fd0'], [12, 3, '#e75ea8']].forEach(function (f) {
      P.push(cyl(0.4, 0.06, 5, f[0], 0.2, f[1], '#3c8a3c'), ball(0.36, f[0], 0.48, f[1], f[2]));
    });
    [[7, -5], [8.2, -4.2], [-6, -6]].forEach(function (m) {      // little red mushrooms with white stems
      P.push(cyl(0.45, 0.24, 8, m[0], 0.22, m[1], '#fffdf5'), ball(0.75, m[0], 0.5, m[1], '#d9534f', 1, 0.55, 1));
    });
    P.push(cyl(3.2, 0.7, 8, -7, 0.38, 2, 'wood', 0, Math.PI / 2));                       // a log to sit on
    cols.push([-7, 2, 3.2, 0.8]);
    sign(P, cols, 5.5, 15, 'West Forest', 'Purple swirl: walk through!');
    sign(P, cols, 6, -14, 'Magic swirl', 'Next door, this way!');
    return { parts: P, cols: cols };
  }

  // the ground for the West Block (world coordinates): grass, the streets that join the blocks, the 9 pads, the green
  // strip between the two Forests' backs, and stepping stones from the West Forest to the shared swirl
  CT.westGroundParts = function () {
    var P = [], ST = '#8f9199', far = C.EDGE_W + 30;
    P.push(box(far - 114, 0.02, 2 * C.EDGE + 60, (far + 114) / 2, -0.01, 0, '#9ec78c'));        // grass past the old ground's edge (x = 114)
    [-STEP / 2, STEP / 2].forEach(function (s) { P.push(box(C.EDGE_W - C.EDGE, 0.04, 10, (C.EDGE_W + C.EDGE) / 2, 0.02, s, ST)); });   // the two cross streets, joined
    [2.5 * STEP, 3.5 * STEP].forEach(function (s) { P.push(box(10, 0.041, 2 * C.EDGE, s, 0.021, 0, ST)); });                         // the West Block's own two streets
    CT.WEST.forEach(function (w) { P.push(box(CELL, 0.03, CELL, w.x, 0.015, w.z, w.kind === 'center' ? '#d4ccbd' : '#b0b3b5')); });
    P.push(box(STEP - CELL + 2, 0.03, CELL - 2, 1.5 * STEP, 0.03, 0, '#86c96f'));               // the two Forests, back to back: one big forest
    var pz = CT.FOREST_PORTAL ? CT.portalWorld().z : -1.5, px0 = CT.FOREST_PORTAL ? CT.portalWorld().x + 2.5 : 62;
    for (var x = px0; x <= wx(0) - 4; x += 2.6) P.push(cyl(0.06, 1.3, 9, x, 0.07, pz + ((x | 0) % 2 ? 0.35 : -0.35), '#d9d2c3'));
    [[73, 12, '#e75ea8'], [76, -12, '#f7c928'], [80, 8, '#9b6fd0'], [82, -16, '#ffffff'], [75, 16, '#f7c928']].forEach(function (f) {
      P.push(cyl(0.4, 0.06, 5, f[0], 0.2, f[1], '#3c8a3c'), ball(0.36, f[0], 0.48, f[1], f[2]));
    });
    return P;
  };

  CT.westShapeOf = function (w) { return w.kind === 'forest' ? forestShape() : w.kind === 'center' ? centerShape() : lotShape(w); };
  // every West piece to draw: {id, x, z, face, parts}
  CT.westPieces = function () {
    var out = [{ id: 'west_ground', x: 0, z: 0, face: 0, parts: CT.westGroundParts() }];
    CT.WEST.forEach(function (w) { var sh = CT.westShapeOf(w); out.push({ id: w.id, x: w.x, z: w.z, face: w.face, parts: sh.parts, pal: sh.pal }); });   // pal: a square may bring its own colors
    return out;
  };

  // ---------- 3a. the walls (added to the town's own, same form: [minX, minZ, maxX, maxZ]) ----------
  CT.westBoxes = function () {
    var boxes = [];
    CT.WEST.forEach(function (w) {
      var quarter = Math.round(w.face / (Math.PI / 2)) % 2 !== 0;
      CT.westShapeOf(w).cols.forEach(function (c) {
        var a = CT.toWorld(w, c[0], c[1]), hw = (quarter ? c[3] : c[2]) / 2, hd = (quarter ? c[2] : c[3]) / 2;
        boxes.push([a.x - hw, a.z - hd, a.x + hw, a.z + hd]);
      });
    });
    return boxes;
  };
  if (CT.buildWorld) {
    var baseBuildWorld = CT.buildWorld;
    CT.buildWorld = function () { var w = baseBuildWorld(); w.boxes = w.boxes.concat(CT.westBoxes()); return w; };
  }

  // ---------- 3b. each West square is its own area (a short hello when you step in) ----------
  CT.areas = CT.areas || {};
  CT.WEST.forEach(function (w) {
    var hi = w.kind === 'forest' ? 'The West Forest! The purple swirl is just past the trees, in the Forest next door.'
      : w.kind === 'center' ? 'West Block Center'
        : w.kind === 'dollhouse' ? 'West Block, spot W1: a dollhouse portal is coming here!'
          : 'West Block, spot W' + w.spot + ': coming soon!';
    CT.areas[w.id] = { enter: function (ctx) { ctx.say(hi); }, leave: function () {}, tick: function () {} };
  });

  // ---------- 3c. drawing: add the West pieces to the scene, and hide them inside rooms like the rest of the town ----------
  if (CT.createRenderer) {
    var baseCreate = CT.createRenderer;
    CT.createRenderer = function (canvas, opts) {
      var api = baseCreate(canvas, opts);
      if (!api.buildParts || !G.BABYLON) return api;
      var nodes = [];
      CT.westPieces().forEach(function (pc) {
        var root = new G.BABYLON.TransformNode(pc.id, api.scene);
        root.position.set(pc.x, 0, pc.z); root.rotation.y = pc.face;
        api.buildParts(pc.parts, root, pc.pal || WEST_COLORS);
        root.computeWorldMatrix(true);
        root.getChildMeshes().forEach(function (m) { m.computeWorldMatrix(true); m.freezeWorldMatrix(); });
        nodes.push(root);
      });
      var baseInside = api.setInside;
      api.setInside = function (on) { baseInside(on); var out = !api.isInside(); nodes.forEach(function (n) { n.setEnabled(out); }); };
      api.westNodes = function () { return nodes.length; };
      return api;
    };
  }

  // ---------- 3d. the pop-up map: both blocks, West on the left (north is up) ----------
  // cv = the map canvas; me = {x, z}; others = {seat: {x, z}}. Called by app.js's drawMap.
  CT.drawTownMap = function (cv, me, others) {
    var W = 900, H = 500;
    if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; cv.style.aspectRatio = W + ' / ' + H; }
    var ctx = cv.getContext('2d'), left = C.EDGE_W + 4, right = -C.EDGE - 4, S = Math.min(W / (left - right), H / (2 * C.EDGE + 8));
    var mid = (left + right) / 2;
    function MX(x) { return W / 2 + (mid - x) * S; }    // world x runs right-to-left
    function MY(z) { return H / 2 + z * S; }
    ctx.fillStyle = '#a7c79a'; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#8f9196';
    [-STEP / 2, STEP / 2].forEach(function (s) { ctx.fillRect(MX(C.EDGE_W), MY(s) - 5 * S, (C.EDGE_W + C.EDGE) * S, 10 * S); });
    [-STEP / 2, STEP / 2, 2.5 * STEP, 3.5 * STEP].forEach(function (s) { ctx.fillRect(MX(s) - 5 * S, MY(-C.EDGE), 10 * S, 2 * C.EDGE * S); });
    ctx.fillStyle = '#86c96f'; ctx.fillRect(MX(CT.WEST_X0), MY(-CELL / 2), (STEP - CELL) * S, CELL * S);   // the Forests' shared middle
    var h = CELL / 2 * S;
    function label(x, y, num, name, sub, fill) {
      ctx.fillStyle = fill; ctx.fillRect(x - h, y - h, 2 * h, 2 * h);
      ctx.strokeStyle = '#6e7078'; ctx.lineWidth = 2; ctx.strokeRect(x - h, y - h, 2 * h, 2 * h);
      var words = ((num ? num + '. ' : '') + name).split(' '), lines = [], cur = '';
      ctx.font = 'bold 15px "Trebuchet MS", sans-serif';
      words.forEach(function (wd) { var t = cur ? cur + ' ' + wd : wd; if (cur && ctx.measureText(t).width > 2 * h - 8) { lines.push(cur); cur = wd; } else cur = t; });
      lines.push(cur);
      ctx.fillStyle = '#3d3f47'; ctx.textAlign = 'center';
      lines.forEach(function (l, i) { ctx.fillText(l, x, y - 8 - (lines.length - 1 - i) * 17); });
      ctx.font = '13px "Trebuchet MS", sans-serif'; ctx.fillStyle = '#5b5d66';
      ctx.fillText(sub, x, y + 14);
    }
    CT.PLACES.forEach(function (p) {
      label(MX(p.x), MY(p.z), p.spot, p.name, p.open ? 'open!' : 'opening soon', p.id === 'forest' && p.open ? '#b7dca9' : '#c9cacd');
    });
    label(MX(0), MY(0), null, 'Town Center', 'gazebo', '#e6ddca');
    CT.WEST.forEach(function (w) {
      var name = w.kind === 'lot' ? 'Empty lot' : w.kind === 'center' ? 'West Center' : w.name;
      var sub = w.kind === 'forest' ? 'shared swirl' : w.kind === 'center' ? 'fountain' : w.kind === 'dollhouse' ? 'portal coming' : 'coming soon';
      label(MX(w.x), MY(w.z), w.spot ? 'W' + w.spot : null, name, sub, w.kind === 'center' ? '#e6ddca' : w.kind === 'forest' ? '#b7dca9' : '#c9cacd');
    });
    ctx.fillStyle = '#3d3f47'; ctx.font = 'bold 16px "Trebuchet MS", sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('West Block', MX(wx(1)), MY(-C.EDGE) + 2);
    if (CT.FOREST_PORTAL && CT.placeById('forest') && CT.placeById('forest').open) {     // the one shared swirl
      var pw = CT.portalWorld();
      ctx.fillStyle = '#8b5cf6'; ctx.beginPath(); ctx.arc(MX(pw.x), MY(pw.z), 6, 0, 6.283); ctx.fill();
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2; ctx.stroke();
    }
    function spot(o) { var rm = CT.roomAt ? CT.roomAt(o.x, o.z) : null, pl = rm ? CT.placeById(rm.place) : null; return pl ? { x: pl.x, z: pl.z } : o; }
    for (var s in others) { var op = spot(others[s]); ctx.fillStyle = '#e75ea8'; ctx.beginPath(); ctx.arc(MX(op.x), MY(op.z), 7, 0, 6.283); ctx.fill(); }
    var m = spot(me);
    ctx.fillStyle = '#ffcf33'; ctx.strokeStyle = '#7a5a00'; ctx.lineWidth = 2; ctx.beginPath();
    for (var i = 0; i < 10; i++) { var a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 6 : 14; ctx.lineTo(MX(m.x) + Math.cos(a) * r, MY(m.z) + Math.sin(a) * r); }
    ctx.closePath(); ctx.fill(); ctx.stroke();
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = CT;
})(typeof globalThis !== 'undefined' ? globalThis : this);
