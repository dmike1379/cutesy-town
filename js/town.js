/* Cutesy Town - town.js
   The SHAPE of every place, as data: simple parts (boxes, pointy roofs, cones, balls, windows with crossed lines,
   doors with little handles, signs) in the place's own coordinates, plus the walls you bump into.
   Shapes follow the drawings: pointy roofs, round windows up high, windows with crossed lines, the bank's steps and
   clock, the grocery sign and parking lines, the airport's plane and cart, the forest's tents, campfire and camper,
   the snow place's cabin, snowman, rink and hills.
   Local coordinates: +z is out of the front door, y is up, meters. render.js draws these; nothing here draws. */
(function (G) {
  'use strict';
  var CT = G.CT = G.CT || {};

  // night 1: every place is grey. A place that opens later swaps in its own colors (CT.PLACES[i].color and friends).
  CT.GREY = { wall: '#b8b9bd', roof: '#8c8e95', trim: '#dadbde', dark: '#666c78', door: '#7b7e86', ground: '#a9abaf',
    snow: '#dcdee2', wood: '#9a9a9a', leaf: '#8f9394', sign: '#efefe9', tent2: '#8c8e95' };

  // helpers that build the part lists
  function box(w, h, d, x, y, z, c, ry) { return { k: 'box', w: w, h: h, d: d, x: x, y: y, z: z, c: c || 'wall', ry: ry || 0 }; }
  function prism(w, h, d, x, y, z, c) { return { k: 'prism', w: w, h: h, d: d, x: x, y: y, z: z, c: c || 'roof' }; }
  function cone(h, db, dt, tess, x, y, z, c, ry) { return { k: 'cone', h: h, db: db, dt: dt || 0, tess: tess || 4, x: x, y: y, z: z, c: c || 'roof', ry: ry || 0 }; }
  function cyl(h, d, tess, x, y, z, c, rx, rz) { return { k: 'cone', h: h, db: d, dt: d, tess: tess || 12, x: x, y: y, z: z, c: c || 'wall', rx: rx || 0, rz: rz || 0 }; }
  function ball(d, x, y, z, c, sx, sy, sz) { return { k: 'ball', d: d, x: x, y: y, z: z, c: c || 'snow', sx: sx || 1, sy: sy || 1, sz: sz || 1 }; }
  function win(w, h, x, y, z, ry) { return { k: 'win', w: w, h: h, x: x, y: y, z: z, ry: ry || 0 }; }
  function round(d, x, y, z) { return { k: 'round', d: d, x: x, y: y, z: z }; }
  function door(w, h, x, z, dbl, ry) { return { k: 'door', w: w, h: h, x: x, z: z, dbl: !!dbl, ry: ry || 0 }; }
  function text(t, w, h, x, y, z, ry, big) { return { k: 'text', t: t, w: w, h: h, x: x, y: y, z: z, ry: ry || 0, big: !!big }; }

  // a house-like body with a pointy (triangle) roof; returns parts and the wall to bump into
  function body(o) {
    var w = o.w, h = o.h, d = o.d, zc = o.z || 0, front = zc + d / 2, parts = [];
    parts.push(box(w, h, d, 0, h / 2, zc));
    if (o.roof === 'prism') parts.push(prism(w + 0.8, o.rh, d + 0.8, 0, h, zc));
    return { parts: parts, front: front, col: [0, zc, w, d] };
  }

  var SHAPES = {};

  // Spot 3, Your House: square body, triangle roof, four windows with crossed lines, a door with a little handle
  SHAPES.house = function (pl) {
    var b = body({ w: 10, h: 6, d: 8, z: -2, roof: 'prism', rh: 4.2 }), f = b.front + 0.06, P = b.parts, cols = [b.col];
    P.push(win(1.8, 1.6, -3.2, 1.8, f), win(1.8, 1.6, 3.2, 1.8, f), win(1.8, 1.6, -3.2, 4.3, f), win(1.8, 1.6, 3.2, 4.3, f));
    P.push(door(1.6, 2.7, 0, f));
    P.push(box(2.6, 0.25, 1.2, 0, 0.12, b.front + 0.6, 'trim'));                      // front step
    // once Your House is open (house.js): a pink elevator beside it, silver doors facing the street, a little up-arrow light
    // and a sign. Written here in drawing coordinates: shapeOf flips x, so it lands on CT.HOUSE_LIFT.
    if (pl && pl.open && CT.HOUSE_LIFT) {
      var L = CT.HOUSE_LIFT, lx = -L.x, lf = L.z + L.d / 2 + 0.06;
      P.push(box(L.w, L.h, L.d, lx, L.h / 2, L.z, 'lift'), box(L.w + 0.4, 0.35, L.d + 0.4, lx, L.h + 0.17, L.z, 'roof'));
      P.push(box(2.2, 3.3, 0.12, lx, 1.65, lf, 'trim'));                                         // the door frame
      P.push(box(0.96, 3.0, 0.16, lx - 0.5, 1.5, lf + 0.04, 'liftDoor'), box(0.96, 3.0, 0.16, lx + 0.5, 1.5, lf + 0.04, 'liftDoor'));
      P.push(box(0.05, 3.0, 0.2, lx, 1.5, lf + 0.06, 'dark'));                                   // the line between the two doors
      P.push(box(0.8, 0.5, 0.1, lx, 3.75, lf + 0.02, 'liftLamp'), { k: 'tri', s: 0.42, x: lx, y: 3.75, z: lf + 0.1 });   // the arrow light over the doors
      P.push(box(0.35, 0.6, 0.1, lx + 1.35, 1.5, lf + 0.02, 'trim'), ball(0.2, lx + 1.35, 1.6, lf + 0.1, 'liftLamp'));               // the call button
      P.push(text('Elevator', 2.5, 0.7, lx, 4.9, lf + 0.02));
      P.push(box(3.2, 0.12, 1.6, lx, 0.06, lf + 0.8, 'trim'));                                   // a little landing in front
      cols.push([lx, L.z, L.w, L.d]);
    }
    return { parts: P, cols: cols, front: b.front };
  };

  // Spot 6, Clothes Shop: pointy triangle roof, round window up high, square body, two windows, a door with a round handle
  SHAPES.clothes = function () {
    var b = body({ w: 9, h: 6, d: 8, z: -2, roof: 'prism', rh: 5 }), f = b.front + 0.06, P = b.parts;
    P.push(round(1.8, 0, 7.7, f + 0.05));
    P.push(win(2, 1.8, -2.8, 2.6, f), win(2, 1.8, 2.8, 2.6, f));
    P.push(door(1.6, 2.8, 0, f));
    P.push(text('Clothes Shop', 5, 0.9, 0, 5.05, f + 0.02));
    return { parts: P, cols: [b.col], front: b.front };
  };

  // Spot 5, Clock Tower Bank: tall pointy roof with curved sides, a round clock up high, two windows,
  // double doors with little handles, and steps in front
  SHAPES.bank = function () {
    var b = body({ w: 11, h: 8, d: 9, z: -3 }), f = b.front + 0.06, P = b.parts;
    // curved roof: three stacked 4-sided frustums, each steeper, so the sides bend in
    P.push(cone(2.2, 16.2, 12.4, 4, 0, 8, -3, 'roof', Math.PI / 4));
    P.push(cone(2.6, 12.4, 6.6, 4, 0, 10.2, -3, 'roof', Math.PI / 4));
    P.push(cone(4.2, 6.6, 0, 4, 0, 12.8, -3, 'roof', Math.PI / 4));
    P.push({ k: 'clock', d: 3.2, x: 0, y: 10.6, z: f + 0.1 });
    P.push(win(1.8, 2.4, -3.6, 4.2, f), win(1.8, 2.4, 3.6, 4.2, f));
    P.push(door(3.0, 3.4, 0, f, true));
    for (var s = 0; s < 3; s++) P.push(box(6 - s * 0.6, 0.3, 1.0, 0, 0.15 + s * 0.3, b.front + 2.6 - s * 0.9, 'trim'));   // steps
    P.push(text('Bank', 4, 0.9, 0, 6.9, f + 0.02));
    return { parts: P, cols: [b.col], front: b.front + 3 };
  };

  // Spot 1, Music School: the big building, pointy roof, round window up high, four big windows, a door with a handle
  SHAPES.music = function () {
    var b = body({ w: 16, h: 9, d: 11, z: -3, roof: 'prism', rh: 6 }), f = b.front + 0.06, P = b.parts;
    P.push(round(2.4, 0, 11.6, f + 0.05));
    P.push(win(3, 2.6, -5, 2.4, f), win(3, 2.6, 5, 2.4, f), win(3, 2.6, -5, 6.2, f), win(3, 2.6, 5, 6.2, f));
    P.push(door(2, 3.2, 0, f));
    P.push(text('Music School', 6, 1.0, 0, 7.6, f + 0.02));
    return { parts: P, cols: [b.col], front: b.front };
  };

  // Spot 2, Snow Place: a tall wooden cabin with a pointy roof and a round window up high, a blank snowman next to it,
  // a big round skating rink, the big sled and ski hill, and a little hill
  SHAPES.snow = function () {
    var P = [], cols = [];
    var cx = -10, cz = -6, w = 6, h = 6.5, d = 6, f = cz + d / 2 + 0.06;
    P.push(box(w, h, d, cx, h / 2, cz, 'wood'), prism(w + 0.8, 4, d + 0.8, cx, h, cz));
    P.push(round(1.3, cx, 8.2, f + 0.05), win(1.4, 1.4, cx - 1.7, 3.6, f), win(1.4, 1.4, cx + 1.7, 3.6, f), door(1.3, 2.4, cx, f));
    cols.push([cx, cz, w, d]);
    // the snowman: blank on purpose (no face yet; the snowman quest finds his parts later)
    P.push(ball(1.9, -4.6, 0.85, -1, 'snow'), ball(1.4, -4.6, 2.2, -1, 'snow'), ball(1.0, -4.6, 3.25, -1, 'snow'));
    P.push(cyl(0.12, 1.0, 12, -4.6, 3.72, -1, 'dark'), cyl(0.6, 0.66, 12, -4.6, 4.05, -1, 'dark'));
    cols.push([-4.6, -1, 1.6, 1.6]);
    // the skating rink: a big flat circle with a ring around it
    P.push(cyl(0.08, 10, 28, 3, 0.04, 6, 'snow'), { k: 'ring', d: 10.2, t: 0.35, x: 3, y: 0.12, z: 6 });
    // the big sled and ski hill, and the little one
    P.push(ball(18, 10, 0, -9, 'snow', 1, 0.75, 1), ball(8, 13, 0, 5, 'snow', 1, 0.6, 1));
    cols.push([10, -9, 13, 13], [13, 5, 5.2, 5.2]);
    return { parts: P, cols: cols, front: 10 };
  };

  // Spot 4, Forest: tall trees made of three stacked triangles, two tents, a campfire in front of them, and the camper
  SHAPES.forest = function (pl) {
    var P = [], cols = [], open = !!(pl && pl.open);
    function tree(x, z, s) {
      P.push(cyl(2.2 * s, 0.7 * s, 6, x, 1.1 * s, z, 'wood'));
      for (var i = 0; i < 3; i++) P.push(cone(3.2 * s, (4.6 - i * 1.1) * s, 0, 7, x, (2 + i * 1.9) * s, z, 'leaf'));
      cols.push([x, z, 1 * s, 1 * s]);
    }
    tree(-8, -10, 1.35); tree(-2, -11, 1.2);
    [[-16, 2, 1], [-15, 12, 0.9], [15, -14, 1], [-16, -15, 0.85], [16, 14, 0.9], [8, -15, 0.8], [-3, 15, 0.8]].forEach(function (t) { tree(t[0], t[1], t[2]); });
    function tent(x, z, c) { P.push({ k: 'tent', w: 3.4, h: 2.6, d: 3.6, x: x, z: z, c: c }); cols.push([x, z, 3.4, 3.6]); }
    tent(-9, -4, 'roof'); tent(-3.5, -4, 'tent2');   // her drawing: tents on the left, the camper on the right
    // campfire: a ring of stones and crossed logs (no flame while the Forest is grey)
    for (var i = 0; i < 8; i++) { var a = i / 8 * 6.283; P.push(ball(0.5, -6.2 + Math.cos(a) * 0.9, 0.18, 0.5 + Math.sin(a) * 0.9, 'dark', 1, 0.7, 1)); }
    P.push(cyl(1.6, 0.25, 6, -6.2, 0.25, 0.5, 'wood', 0, Math.PI / 2), cyl(1.6, 0.25, 6, -6.2, 0.3, 0.5, 'wood', Math.PI / 2, 0));
    cols.push([-6.2, 0.5, 2.2, 2.2]);
    // the camper: a big rounded box with a door, windows and two wheels (once it can drive, vehicles.js draws it instead)
    var mx = 7, mz = 3;
    if (!CT.CAMPER_MOVES) {
      P.push(box(8, 3.2, 3.4, mx, 1.9, mz, 'wall'), ball(3.4, mx - 4, 1.9, mz, 'wall', 0.9, 0.94, 1), ball(3.4, mx + 4, 1.9, mz, 'wall', 0.9, 0.94, 1));
      P.push(box(8.4, 0.25, 3.5, mx, 3.55, mz, 'roof'));
      P.push(door(1.1, 2.2, mx + 1.6, mz + 1.76), win(1.4, 1.1, mx - 1.4, 2.4, mz + 1.76), win(1.0, 1.0, mx + 3.6, 2.4, mz + 1.76));
      P.push(cyl(0.5, 1.5, 14, mx - 2.4, 0.75, mz + 1.75, 'dark', Math.PI / 2, 0), cyl(0.5, 1.5, 14, mx + 2.4, 0.75, mz + 1.75, 'dark', Math.PI / 2, 0));
      P.push(cyl(0.5, 1.5, 14, mx - 2.4, 0.75, mz - 1.75, 'dark', Math.PI / 2, 0), cyl(0.5, 1.5, 14, mx + 2.4, 0.75, mz - 1.75, 'dark', Math.PI / 2, 0));
      cols.push([mx, mz, 11, 3.8]);
    }
    // once the Forest is open (forest.js): green grass, a flame in the campfire, a few flowers, and the portal
    // (written here in drawing coordinates: shapeOf flips x, so the marker lands on CT.FOREST_PORTAL)
    if (open && CT.FOREST_PORTAL) {
      P.unshift(box(38, 0.03, 38, 0, 0.035, 0, 'ground'));
      P.push(cone(1.0, 0.9, 0, 7, -6.2, 0.3, 0.5, '#ff8c2a'), cone(0.6, 0.5, 0, 7, -6.2, 0.35, 0.5, '#ffd34d'));
      [[-12, 6, '#e75ea8'], [-11, 8, '#f7c928'], [2, 9, '#ffffff'], [12, -6, '#e75ea8'], [13, -8, '#9b6fd0'], [-13, -9, '#f7c928'], [4, -12, '#e75ea8']].forEach(function (f) {
        P.push(cyl(0.4, 0.06, 5, f[0], 0.2, f[1], '#3c8a3c'), ball(0.36, f[0], 0.48, f[1], f[2]));
      });
      var fp = CT.FOREST_PORTAL;
      P.push({ k: 'portal', x: -fp.x, z: fp.z, y: fp.y, d: fp.ring });
      cols.push([-fp.x, fp.z, fp.w, 0.5]);
    }
    return { parts: P, cols: cols, front: 10 };
  };

  // Spot 7, Airport to Korea: a big long building with a row of windows and two doors with round handles,
  // the plane on the left with its pointy front and little triangle window, and a small cart with two wheels
  SHAPES.airport = function () {
    var P = [], cols = [], bx = 4, bz = -5, w = 26, h = 7, d = 10, f = bz + d / 2 + 0.06;
    P.push(box(w, h, d, bx, h / 2, bz), box(w + 0.6, 0.4, d + 0.6, bx, h + 0.2, bz, 'roof'));
    for (var i = 0; i < 7; i++) P.push(win(2.4, 2.0, bx - 10.5 + i * 3.5, 4.8, f));
    P.push(door(2.2, 3, bx - 3, f), door(2.2, 3, bx + 3, f));
    P.push(text('Airport', 6, 1.0, bx, 6.5, f + 0.02));
    cols.push([bx, bz, w, d]);
    // the plane, nose pointing left (-x)
    var px = -14, pz = 6;
    P.push(cyl(9, 2.2, 14, px + 1, 1.8, pz, 'trim', 0, Math.PI / 2));
    P.push({ k: 'cone', h: 2.4, db: 2.2, dt: 0, tess: 14, x: px - 4.7, y: 1.8, z: pz, c: 'trim', rz: Math.PI / 2 });
    P.push(box(2.4, 0.18, 9, px + 1.5, 1.6, pz, 'roof'), box(1.6, 2.2, 0.18, px + 5.1, 3.2, pz, 'roof'), box(1.4, 0.16, 3.2, px + 5.1, 2.0, pz, 'roof'));
    P.push({ k: 'tri', s: 0.9, x: px - 3.2, y: 2.3, z: pz + 1.12 });
    P.push(cyl(0.3, 0.8, 10, px - 2, 0.4, pz, 'dark', Math.PI / 2, 0), cyl(0.3, 0.8, 10, px + 2, 0.4, pz + 1.6, 'dark', Math.PI / 2, 0), cyl(0.3, 0.8, 10, px + 2, 0.4, pz - 1.6, 'dark', Math.PI / 2, 0));
    cols.push([px, pz, 12, 2.6], [px + 1.5, pz, 2.6, 9]);
    // the little cart with two wheels
    P.push(box(2.6, 0.9, 1.4, 6, 0.95, 4, 'roof'), cyl(0.25, 0.9, 12, 5.2, 0.45, 4.75, 'dark', Math.PI / 2, 0), cyl(0.25, 0.9, 12, 6.8, 0.45, 4.75, 'dark', Math.PI / 2, 0));
    cols.push([6, 4, 2.8, 1.8]);
    return { parts: P, cols: cols, front: f };
  };

  // Spot 8, Grocery Store: wide with a flat top, a big sign across the front, two tall doors with handles,
  // and six parking spots in front
  SHAPES.grocery = function () {
    var P = [], w = 20, h = 7, d = 10, bz = -5, f = bz + d / 2 + 0.06;
    P.push(box(w, h, d, 0, h / 2, bz), box(w + 0.4, 0.5, d + 0.4, 0, h + 0.25, bz, 'roof'));
    P.push(box(14, 2.2, 0.3, 0, 5.4, f + 0.12, 'trim'), text('Groceries', 13, 2, 0, 5.4, f + 0.3, 0, true));
    P.push(door(1.6, 3.4, -0.85, f), door(1.6, 3.4, 0.85, f));
    P.push(win(3.6, 2.2, -6, 2.2, f), win(3.6, 2.2, 6, 2.2, f));
    for (var i = 0; i < 6; i++) P.push(box(0.18, 0.04, 4.4, -7.5 + i * 3, 0.03, f + 6.2, 'trim'));   // parking lines
    return { parts: P, cols: [[0, bz, w, d]], front: f };
  };

  // the Town Center gazebo: an eight-sided floor, posts, and a pointy roof
  CT.gazebo = function () {
    var P = [], cols = [];
    P.push(cyl(0.5, 9, 8, 0, 0.25, 0, 'trim'), cyl(0.12, 7, 8, 0, 4.2, 0, 'trim'));
    for (var i = 0; i < 8; i++) {
      var a = i / 8 * 6.283 + 0.39, x = Math.cos(a) * 3.9, z = Math.sin(a) * 3.9;
      P.push(cyl(3.6, 0.28, 6, x, 2.3, z, 'trim'));
      if (i !== 1 && i !== 2) cols.push([x, z, 0.5, 0.5]);   // the front two posts leave a way in (toward the start spot)
    }
    P.push(cone(3, 10, 0, 8, 0, 4.25, 0, 'roof', 0.39), ball(0.5, 0, 7.3, 0, 'trim'));
    return { parts: P, cols: cols };
  };

  // every place: its shape plus an "Opening soon" sign by the front walk
  CT.shapeOf = function (p) {
    var s = (p.open && CT.OPEN_SHAPES && CT.OPEN_SHAPES[p.id] || SHAPES[p.id])(p);     // an open place may bring its own shape (placekit.js)
    var sx = 5.5, sz = Math.min(15, (s.front || 4) + 3.5);
    s.sign = { x: sx, z: sz };
    s.parts.push(cyl(2.2, 0.2, 6, sx, 1.1, sz, 'wood'));
    s.parts.push({ k: 'board', t1: p.name, t2: p.open ? 'Open!' : 'Opening soon', x: sx, y: 2.6, z: sz });
    s.cols.push([sx, sz, 0.4, 0.4]);
    // the parts above are written as you see her drawing; Babylon's x runs to the viewer's LEFT when you face a front
    // door, so mirror x here to keep her left on the left (the plane left of the airport, the cabin left of the hill)
    s.parts.forEach(function (q) { if (typeof q.x === 'number') q.x = -q.x; if (q.ry) q.ry = -q.ry; if (q.rz) q.rz = -q.rz; });
    s.cols.forEach(function (c) { c[0] = -c[0]; });
    s.sign.x = -s.sign.x;
    return s;
  };

  // walls in world coordinates: [minX, minZ, maxX, maxZ] boxes (fronts turn by quarter turns, so boxes stay boxes)
  CT.buildWorld = function () {
    var boxes = [];
    function add(p, c) {
      var a = CT.toWorld(p, c[0], c[1]), quarter = Math.round(p.face / (Math.PI / 2)) % 2 !== 0;
      var hw = (quarter ? c[3] : c[2]) / 2, hd = (quarter ? c[2] : c[3]) / 2;
      boxes.push([a.x - hw, a.z - hd, a.x + hw, a.z + hd]);
    }
    CT.PLACES.forEach(function (p) { CT.shapeOf(p).cols.forEach(function (c) { add(p, c); }); });
    var gz = { x: 0, z: 0, face: 0 };
    CT.gazebo().cols.forEach(function (c) { add(gz, c); });
    if (CT.roomBoxes) boxes = boxes.concat(CT.roomBoxes());          // the inside rooms (bank.js)
    return { boxes: boxes };
  };

  // move a character from (x, z) by (dx, dz), sliding along walls and staying inside the town
  CT.moveCircle = function (world, x, z, dx, dz, r) {
    var E = CT.C.EDGE;
    function hit(px, pz) {
      for (var i = 0; i < world.boxes.length; i++) {
        var b = world.boxes[i];
        var qx = Math.max(b[0], Math.min(px, b[2])), qz = Math.max(b[1], Math.min(pz, b[3]));
        if ((px - qx) * (px - qx) + (pz - qz) * (pz - qz) < r * r) return true;
      }
      return false;
    }
    var room = CT.roomAt ? CT.roomAt(x, z) : null, nx, nz;
    if (room) { nx = CT.clamp(x + dx, room.cx + room.minX, room.cx + room.maxX); nz = CT.clamp(z + dz, room.cz + room.minZ, room.cz + room.maxZ); }
    else { nx = CT.clamp(x + dx, -E, CT.C.EDGE_W || E); nz = CT.clamp(z + dz, -E, E); }   // EDGE_W: the West Block (westblock.js)
    if (!hit(nx, nz)) return { x: nx, z: nz };
    if (!hit(nx, z)) return { x: nx, z: z };
    if (!hit(x, nz)) return { x: x, z: nz };
    return { x: x, z: z };
  };
  CT.blocked = function (world, x, z, r) {
    for (var i = 0; i < world.boxes.length; i++) {
      var b = world.boxes[i];
      var qx = Math.max(b[0], Math.min(x, b[2])), qz = Math.max(b[1], Math.min(z, b[3]));
      if ((x - qx) * (x - qx) + (z - qz) * (z - qz) < r * r) return true;
    }
    return false;
  };

  // where each player starts: around the gazebo, on the side facing the top row, one spot per seat
  CT.startSpot = function (seat) {
    return { x: ((seat || 0) - 2.5) * 1.8, z: 10, yaw: 0 };
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = CT;
})(typeof globalThis !== 'undefined' ? globalThis : this);
