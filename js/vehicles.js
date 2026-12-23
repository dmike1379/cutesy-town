/* Cutesy Town - vehicles.js (getting around town: the town trolley, the camper you can drive, and the town buggy)
   What it holds:
     1. the trolley as DATA: one fixed loop on the town's streets through both blocks, 6 stops with a sign each
        (Your House, Town Square, Forest, West Block, Airport, Bank). Where the trolley is comes from the SHARED clock
        (the database's server time), not from any one tablet, so every friend in town sees the one trolley in the same
        spot, even when nobody rides. It waits a few seconds at each stop and rings its bell when it leaves.
     2. driving as DATA and LOGIC: car-style steering (forward and back plus steer), a gentle top speed, soft bumps
        (no crashes, no damage), and it can't leave the town edge or go through buildings or the other car.
     3. the cars: the camper (it already sat in the Forest; now it can drive) and 3 town buggies (boxy open-top 4-door
        cars with round headlights, a spare tire on the front hood, a roll bar and the soft top folded back; our own look,
        no badge on it): one by the Town Square (orange), one by Your House (sky blue), one by the Bank (pink), so two or
        three friends can drive at once. A buggy can be painted in 5 colors (kept per player and per buggy on this tablet)
        and has one ride-along seat for a friend. One driver at a time for each car.
     4. sharing (only small records, no positions sent twice): who drives which car, where a car was parked, who rides
        along and who rides the trolley. A driver's car follows the driver's own place in town (the seat net.js already
        sends), so a moving car costs no extra network.
          cutesy/ride/car/<camper|buggy|buggy2|buggy3> = { u: driver uid (only while driving), s: driver's seat, x, z
                                             (tenths of a m), y (facing, hundredths), c: buggy color, p: who parked it,
                                             v: that visit, at }
          cutesy/ride/pass/<buggy|buggy2|buggy3>       = { u: passenger uid, s: seat, at }
          cutesy/ride/tr/<uid>          = { s: seat, at }          (riding the trolley)
        A parked car stays where it was parked while the one who parked it is still in town (for this visit); on the
        next load it is back home (the camper in the Forest, each buggy at its own spot). If the database says no
        (its rule is not published yet), driving and riding still work on this tablet; friends just don't see it. The
        2nd and 3rd buggy (12/23) have their own rule: a no for them alone leaves the trolley, the camper and the first
        buggy shared as before.
   Sections 1-2 are DATA and LOGIC (the Node checks can load them); section 3 runs only on the page and is started by
   app.js (CT.vehiclesAttach) once the 3D view exists. Every new happening goes through the one bus (CT.bus).
   No names or emails of real people anywhere in here. Original art and generated sounds only. */
(function (G) {
  'use strict';
  var CT = G.CT = G.CT || (typeof require === 'function' ? require('./core.js') : {});
  var C = CT.C, STEP = C.STEP;

  CT.CAMPER_MOVES = true;          // town.js leaves the camper out of the Forest's own shape: it is drawn (and driven) here
  CT.RIDE_PATH = 'cutesy/ride';
  CT.RIDE_STALE = 30000;           // a driver or rider who has not checked in for this long is gone
  CT.RIDE_BEAT_MS = 5000;          // a driver writes where the car is, and checks in, this often
  CT.VISIT = 'v' + Math.random().toString(36).slice(2, 9);   // this page load (a parked car belongs to one visit)

  // ---------- 1. the trolley ----------
  // The loop: the top cross street (z = -26) from the east edge to the West Block's far street (x = 182), down it, back
  // along the bottom cross street (z = +26), and up the grass at the east edge (x = -78), with rounded corners.
  var ZT = -STEP / 2, ZB = STEP / 2, XE = -78, XW = 3.5 * STEP, CR = 7;
  CT.TROLLEY = { V: 8, RAMP: 2.5, DWELL: 7, NEAR: 7.5, SEATS: 6, FLOOR: 1.12 };
  CT.TROLLEY_STOPS = [
    { id: 'house', name: 'Your House', x: -52, z: ZT, sz: ZT - 6.3 },
    { id: 'square', name: 'Town Square', x: 0, z: ZT, sz: ZT + 6.3 },
    { id: 'forest', name: 'Forest', x: 52, z: ZT, sz: ZT + 6.3 },
    { id: 'west', name: 'West Block', x: 156, z: ZB, sz: ZB - 6.3 },
    { id: 'airport', name: 'Airport', x: 0, z: ZB, sz: ZB + 6.3 },
    { id: 'bank', name: 'Bank', x: -52, z: ZB, sz: ZB - 6.3 }
  ];
  // the route as a list of points (closed loop), with arc length at each point
  var ROUTE = (function () {
    var corners = [[XE, ZT], [XW, ZT], [XW, ZB], [XE, ZB]], pts = [];
    for (var i = 0; i < 4; i++) {
      var p = corners[i], a = corners[(i + 3) % 4], b = corners[(i + 1) % 4];
      var ia = [Math.sign(a[0] - p[0]), Math.sign(a[1] - p[1])], ib = [Math.sign(b[0] - p[0]), Math.sign(b[1] - p[1])];
      var c0 = [p[0] + ia[0] * CR, p[1] + ia[1] * CR], c1 = [p[0] + ib[0] * CR, p[1] + ib[1] * CR], ctr = [p[0] + (ia[0] + ib[0]) * CR, p[1] + (ia[1] + ib[1]) * CR];
      var a0 = Math.atan2(c0[1] - ctr[1], c0[0] - ctr[0]), a1 = Math.atan2(c1[1] - ctr[1], c1[0] - ctr[0]), da = a1 - a0;
      while (da > Math.PI) da -= 2 * Math.PI; while (da < -Math.PI) da += 2 * Math.PI;
      for (var k = 0; k <= 6; k++) { var t = a0 + da * k / 6; pts.push([ctr[0] + Math.cos(t) * CR, ctr[1] + Math.sin(t) * CR]); }
    }
    var L = [0];
    for (var j = 1; j <= pts.length; j++) { var q = pts[j % pts.length], r = pts[j - 1]; L.push(L[j - 1] + Math.hypot(q[0] - r[0], q[1] - r[1])); }
    return { pts: pts, L: L, len: L[L.length - 1] };
  })();
  CT.trolleyRoute = function () { return ROUTE; };
  // a point on the loop at arc length s: {x, z, yaw}
  CT.routePoint = function (s) {
    var R = ROUTE, n = R.pts.length;
    s = ((s % R.len) + R.len) % R.len;
    var lo = 0, hi = n;
    while (hi - lo > 1) { var m = (lo + hi) >> 1; if (R.L[m] <= s) lo = m; else hi = m; }
    var a = R.pts[lo], b = R.pts[(lo + 1) % n], f = (s - R.L[lo]) / Math.max(1e-6, R.L[lo + 1] - R.L[lo]);
    return { x: a[0] + (b[0] - a[0]) * f, z: a[1] + (b[1] - a[1]) * f, yaw: Math.atan2(b[0] - a[0], b[1] - a[1]) };
  };
  // the arc length nearest a point
  CT.routeNearest = function (x, z) {
    var best = 0, bd = 1e9, R = ROUTE;
    for (var s = 0; s < R.len; s += 0.5) { var p = CT.routePoint(s), d = Math.hypot(p.x - x, p.z - z); if (d < bd) { bd = d; best = s; } }
    return best;
  };
  // the timetable: for each stop, its place on the loop, how long the ride to the next stop takes
  var TT = (function () {
    var T = CT.TROLLEY, st = CT.TROLLEY_STOPS.map(function (s) { return { s: CT.routeNearest(s.x, s.z) }; }), t = 0;
    st.forEach(function (s, i) {
      var nx = st[(i + 1) % st.length], d = nx.s - s.s; if (d <= 0) d += ROUTE.len;
      s.d = d; s.move = d / T.V + T.RAMP; s.t0 = t; t += T.DWELL + s.move;
    });
    return { stops: st, period: t };
  })();
  CT.trolleyPeriod = function () { return TT.period; };
  CT.trolleyStopS = function (i) { return TT.stops[i].s; };
  CT.trolleyStopT = function (i) { return TT.stops[i].t0; };     // when (in the loop) the trolley reaches stop i
  // where the trolley is at time t (seconds, on the shared clock): {x, z, yaw, s, at (stop index while waiting, else -1),
  // next (the stop it goes to), leaveIn (seconds, while waiting), arriveIn (seconds, while moving), speed}
  CT.trolleyAt = function (t) {
    var T = CT.TROLLEY, P = TT.period, u = ((t % P) + P) % P, i = TT.stops.length - 1;
    for (var k = 0; k < TT.stops.length; k++) if (TT.stops[k].t0 <= u) i = k;
    var s0 = TT.stops[i], dt = u - s0.t0, n = (i + 1) % TT.stops.length, out;
    if (dt < T.DWELL) {
      var p0 = CT.routePoint(s0.s);
      out = { x: p0.x, z: p0.z, yaw: p0.yaw, s: s0.s, at: i, next: n, leaveIn: T.DWELL - dt, arriveIn: 0, speed: 0 };
    } else {
      var m = dt - T.DWELL, D = s0.d, M = s0.move, ta = T.RAMP, v = T.V, a = v / ta, d, sp;
      if (m < ta) { d = 0.5 * a * m * m; sp = a * m; }
      else if (m < M - ta) { d = v * ta / 2 + v * (m - ta); sp = v; }
      else { var r = Math.max(0, M - m); d = D - 0.5 * a * r * r; sp = a * r; }
      var p1 = CT.routePoint(s0.s + Math.min(D, d));
      out = { x: p1.x, z: p1.z, yaw: p1.yaw, s: s0.s + d, at: -1, next: n, leaveIn: 0, arriveIn: M - m + 0, speed: sp };
    }
    return out;
  };
  // the world spot of rider seat k (0..5) in a trolley at pose q
  CT.trolleySeat = function (q, k) {
    var lx = (k % 2 ? 0.62 : -0.62), lz = 2.4 - Math.floor(k / 2) * 2.0, c = Math.cos(q.yaw), s = Math.sin(q.yaw);
    return { x: q.x + lx * c + lz * s, z: q.z - lx * s + lz * c };
  };
  // where a rider steps off at stop i: on the sign's side of the street, a few steps from the trolley
  CT.trolleyOffSpot = function (i, k) {
    var st = CT.TROLLEY_STOPS[i], side = Math.sign(st.sz - st.z);
    return { x: st.x + ((k || 0) - 2.5) * 0.9, z: st.z + side * 5.2, yaw: side > 0 ? 0 : Math.PI };
  };

  // ---------- 2. the cars ----------
  // len/wid: the car's size; r: how round its bumper is (circles along its length bump into walls); V: top speed (m/s);
  // seat: where the driver sits (local, +z = forward), and the ride-along seat; hide: the driver is inside (not seen).
  var forestP = CT.placeById('forest'), fw = CT.toWorld(forestP, -7, 3);
  CT.CARS = {
    camper: { id: 'camper', name: 'camper', len: 10.8, wid: 3.5, r: 1.7, V: 6.5, back: 2.5, turn: 1.3, home: { x: fw.x, z: fw.z, yaw: Math.PI },
      seat: { x: -0.7, z: 2.4, y: 0.6 }, hide: true },
    buggy: { id: 'buggy', name: 'town buggy', len: 3.9, wid: 1.9, r: 0.95, V: 8.5, back: 3, turn: 1.9, home: { x: 11, z: -14.5, yaw: Math.PI / 2 },
      seat: { x: -0.45, z: -0.05, y: 0.55 }, pass: { x: 0.45, z: -0.05, y: 0.55 }, hide: false, buggy: true, col: 0 }
  };
  // two more buggies of the same kind (12/23: one car was not enough for the girls): by Your House's front walk, and in
  // front of the Bank (beside its door, not on it). Each is its own car: its own record, driver and ride-along seat.
  [['buggy2', { x: -40, z: -31.5, yaw: Math.PI / 2 }, 1], ['buggy3', { x: -31.5, z: -12, yaw: 0 }, 3]].forEach(function (b) {
    var o = {}, src = CT.CARS.buggy; for (var k in src) o[k] = src[k];
    o.id = b[0]; o.home = b[1]; o.col = b[2]; CT.CARS[b[0]] = o;
  });
  CT.CAR_IDS = ['camper', 'buggy', 'buggy2', 'buggy3'];
  CT.BUGGY_IDS = ['buggy', 'buggy2', 'buggy3'];
  CT.NEW_CARS = { buggy2: true, buggy3: true };   // their rule came later (rules 12/23h)
  CT.BUGGY_COLORS = [
    { id: 'orange', name: 'Orange', hex: '#f08a24' }, { id: 'sky', name: 'Sky blue', hex: '#5ab4ef' }, { id: 'lime', name: 'Lime', hex: '#9bd53c' },
    { id: 'pink', name: 'Pink', hex: '#f27db6' }, { id: 'yellow', name: 'Yellow', hex: '#f7d23c' }
  ];
  CT.NEAR_CAR = 3.2;               // how close (to the car's side) to see Drive or Ride along
  function wrap(a) { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; }
  CT.wrapAngle = wrap;
  // the circles a car bumps with, at pose q
  CT.carCircles = function (car, q) {
    var n = car.len > 6 ? 3 : 2, out = [], half = car.len / 2 - car.r, s = Math.sin(q.yaw), c = Math.cos(q.yaw);
    for (var i = 0; i < n; i++) { var f = n === 1 ? 0 : -half + 2 * half * i / (n - 1); out.push({ x: q.x + s * f, z: q.z + c * f, r: car.r }); }
    return out;
  };
  // a local point on a car (lx right, lz forward) -> world
  CT.carPoint = function (q, lx, lz) { var c = Math.cos(q.yaw), s = Math.sin(q.yaw); return { x: q.x + lx * c + lz * s, z: q.z - lx * s + lz * c }; };
  // how far a point is from the car's body (0 = touching)
  CT.carGap = function (car, q, x, z) {
    var c = Math.cos(q.yaw), s = Math.sin(q.yaw), dx = x - q.x, dz = z - q.z;
    var lx = dx * c - dz * s, lz = dx * s + dz * c;
    var ox = Math.max(0, Math.abs(lx) - car.wid / 2), oz = Math.max(0, Math.abs(lz) - car.len / 2);
    return Math.hypot(ox, oz);
  };
  function edgeOk(x, z, r) { return x >= -C.EDGE + r && x <= (C.EDGE_W || C.EDGE) - r && z >= -C.EDGE + r && z <= C.EDGE - r; }
  // is the car free at pose q? world = the walls (town.js); others = other cars' circles to stay out of
  CT.carFree = function (car, q, world, others) {
    var cs = CT.carCircles(car, q);
    for (var i = 0; i < cs.length; i++) {
      var k = cs[i];
      if (!edgeOk(k.x, k.z, k.r)) return false;
      if (CT.blocked(world, k.x, k.z, k.r)) return false;
      if (CT.roomAt && CT.roomAt(k.x, k.z)) return false;
      for (var j = 0; j < (others || []).length; j++) { var o = others[j]; if (Math.hypot(o.x - k.x, o.z - k.z) < o.r + k.r) return false; }
    }
    return true;
  };
  // one step of driving. st = {x, z, yaw, v}; it = {iy: forward/back -1..1, ix: steer -1..1}. Returns 'bump' on a bump.
  CT.carStep = function (car, st, it, dt, world, others) {
    var thr = CT.clamp(it.iy || 0, -1, 1), steer = CT.clamp(it.ix || 0, -1, 1), want = thr >= 0 ? thr * car.V : thr * car.back;
    var acc = (thr === 0 ? 5 : (want * st.v < 0 ? 9 : 4.5)) * dt;
    st.v += CT.clamp(want - st.v, -acc, acc);
    var turnK = CT.clamp(Math.abs(st.v) / 2.5, 0, 1) * (st.v >= 0 ? 1 : -1);
    var nyaw = wrap(st.yaw + steer * car.turn * turnK * dt);
    var nx = st.x + Math.sin(nyaw) * st.v * dt, nz = st.z + Math.cos(nyaw) * st.v * dt, out = null, x0 = st.x, z0 = st.z, v0 = st.v;
    if (CT.carFree(car, { x: nx, z: nz, yaw: nyaw }, world, others)) { st.x = nx; st.z = nz; st.yaw = nyaw; return null; }
    if (CT.carFree(car, { x: nx, z: st.z, yaw: nyaw }, world, others)) { st.x = nx; st.yaw = nyaw; }
    else if (CT.carFree(car, { x: st.x, z: nz, yaw: nyaw }, world, others)) { st.z = nz; st.yaw = nyaw; }
    else if (CT.carFree(car, { x: st.x, z: st.z, yaw: nyaw }, world, others)) st.yaw = nyaw;
    // it slid along the wall, or hardly moved at all: a soft bump (it bounces back a little), never a crash
    var want = Math.abs(v0) * dt, got = Math.hypot(st.x - x0, st.z - z0);
    if (got < want * 0.45) { if (Math.abs(v0) > 1.2) out = 'bump'; st.v = -v0 * 0.25; }
    else st.v *= 0.85;
    return out;
  };
  // where to step out of a car at pose q: the driver's side, else the other side, else behind
  CT.carExitSpot = function (car, q, world, side) {
    var tries = [[(side || -1) * (car.wid / 2 + 1.1), 0], [-(side || -1) * (car.wid / 2 + 1.1), 0], [0, -(car.len / 2 + 1.2)], [0, car.len / 2 + 1.2]];
    for (var i = 0; i < tries.length; i++) {
      var p = CT.carPoint(q, tries[i][0], tries[i][1]);
      if (edgeOk(p.x, p.z, C.RADIUS) && !CT.blocked(world, p.x, p.z, C.RADIUS) && !(CT.roomAt && CT.roomAt(p.x, p.z))) return p;
    }
    return { x: q.x, z: q.z };
  };
  // a car record from the database, cleaned: { u, s, x, z, yaw, c, p, v, at } (x/z in meters) or null
  CT.carRecClean = function (r) {
    if (!r || typeof r !== 'object') return null;
    var o = { u: typeof r.u === 'string' ? r.u : null, s: (r.s >= 0 && r.s < C.MAX_PLAYERS) ? Math.floor(r.s) : -1, c: (r.c >= 0 && r.c < CT.BUGGY_COLORS.length) ? Math.floor(r.c) : -1,
      p: typeof r.p === 'string' ? r.p : null, v: typeof r.v === 'string' ? r.v : null, at: +r.at || 0 };
    if (typeof r.x === 'number' && typeof r.z === 'number') { o.x = r.x / 10; o.z = r.z / 10; o.yaw = (+r.y || 0) / 100; }
    return o;
  };
  // where a car is to be drawn, from its record: { mode: 'home' | 'parked' | 'driven', x, z, yaw, seat, u }.
  // inTown(uid) says whether a player is in town now; seatOf(uid) gives their seat (or -1); now = server time.
  CT.carPose = function (car, rec, inTown, seatOf, now) {
    var h = car.home, c = rec && rec.c >= 0 ? rec.c : (car.col || 0);   // a record with no color: the car's own color
    if (rec && rec.u && now - rec.at < CT.RIDE_STALE && inTown(rec.u)) return { mode: 'driven', u: rec.u, seat: seatOf(rec.u), x: rec.x, z: rec.z, yaw: rec.yaw, c: c };
    if (rec && typeof rec.x === 'number' && rec.p && inTown(rec.p)) return { mode: 'parked', x: rec.x, z: rec.z, yaw: rec.yaw, c: c };
    return { mode: 'home', x: h.x, z: h.z, yaw: h.yaw, c: c };
  };

  // ---------- 3. on the page ----------
  // opts (from app.js): R, input, db(), uid(), seat(), TS(), toast(t), me(), world, others() (seat -> {u, x, z, yaw, nick}),
  // emit(e), bus, fake, store, playing(), snap()
  CT.vehiclesAttach = function (opts) {
    var B = G.BABYLON; if (!B || !opts.R || !opts.R.buildParts) return;
    var R = opts.R, scene = R.scene, store = opts.store;
    function $(id) { return document.getElementById(id); }

    // --- the shared clock (the database's server time) ---
    var offset = 0, offsetFor = null;
    function db() { return opts.db ? opts.db() : null; }
    function serverNow() { return Date.now() + offset; }
    CT.rideServerNow = serverNow;

    // --- the meshes ---
    function cyl(h, d, tess, x, y, z, c, rx, rz) { return { k: 'cone', h: h, db: d, dt: d, tess: tess || 12, x: x, y: y, z: z, c: c, rx: rx || 0, rz: rz || 0 }; }
    function box(w, h, d, x, y, z, c) { return { k: 'box', w: w, h: h, d: d, x: x, y: y, z: z, c: c }; }
    function ball(d, x, y, z, c, sx, sy, sz) { return { k: 'ball', d: d, x: x, y: y, z: z, c: c, sx: sx || 1, sy: sy || 1, sz: sz || 1 }; }
    function wheels(P, xs, zs, d, w) { xs.forEach(function (x) { zs.forEach(function (z) { P.push(cyl(w, d, 14, x, d / 2, z, 'tire', 0, Math.PI / 2), cyl(w + 0.02, d * 0.45, 10, x, d / 2, z, 'hub', 0, Math.PI / 2)); }); }); }
    function trolleyParts() {
      var P = [], L = 8.6, W = 2.7;
      P.push(box(W, 0.7, L, 0, 0.75, 0, 'red'));                                  // the lower body
      P.push(box(0.08, 0.14, L + 0.1, -W / 2 - 0.04, 0.98, 0, 'gold'), box(0.08, 0.14, L + 0.1, W / 2 + 0.04, 0.98, 0, 'gold'));   // a gold stripe down each side
      P.push(box(W - 0.1, 0.06, L - 0.2, 0, FLOOR() - 0.02, 0, 'floor'));                       // the floor
      for (var i = 0; i < 5; i++) { var z = -L / 2 + 0.3 + i * (L - 0.6) / 4; P.push(box(0.14, 2.0, 0.14, -W / 2 + 0.07, 2.1, z, 'cream'), box(0.14, 2.0, 0.14, W / 2 - 0.07, 2.1, z, 'cream')); }
      P.push(box(W + 0.3, 0.18, L + 0.5, 0, 3.15, 0, 'green'), box(W - 0.4, 0.28, L - 0.6, 0, 3.36, 0, 'green'));   // the roof
      P.push(box(W - 0.2, 0.9, 0.12, 0, 1.55, -L / 2 + 0.06, 'cream'), box(W - 0.2, 0.9, 0.12, 0, 1.55, L / 2 - 0.06, 'cream'));   // low front and back walls
      P.push({ k: 'win', w: 1.6, h: 0.9, x: 0, y: 2.5, z: L / 2 - 0.02 });       // the front window
      P.push(box(1.2, 0.08, 0.5, 0, 0.42, L / 2 + 0.45, 'gold'), box(1.2, 0.08, 0.5, 0, 0.42, -L / 2 - 0.45, 'gold'));     // little bumpers
      P.push(cyl(0.18, 0.5, 12, 0, 0.92, L / 2 + 0.02, 'lamp', Math.PI / 2, 0));  // the headlight
      P.push(cyl(0.3, 0.08, 6, 0, 3.6, L / 2 - 0.8, 'gold'), { k: 'cone', h: 0.42, db: 0.5, dt: 0.16, tess: 12, x: 0, y: 3.68, z: L / 2 - 0.8, c: 'gold' }, ball(0.14, 0, 3.66, L / 2 - 0.8, 'gold'));   // the bell
      P.push(cyl(1.4, 0.05, 5, 0, 4.1, -L / 2 + 0.6, 'dark'));                     // the pole to the wire
      P.push({ k: 'text', t: 'Town Trolley', w: 2.4, h: 0.42, x: 0, y: 2.98, z: L / 2 + 0.05 });
      wheels(P, [-1.15, 1.15], [-2.8, 2.8], 0.85, 0.3);
      return P;
    }
    function FLOOR() { return CT.TROLLEY.FLOOR; }
    function camperParts() {
      var P = [], L = 8, W = 3.4;
      P.push(box(W, 3.2, L, 0, 1.9, 0, 'wall'), ball(3.4, 0, 1.9, L / 2, 'wall', 1, 0.94, 0.9), ball(3.4, 0, 1.9, -L / 2, 'wall', 1, 0.94, 0.9));
      P.push(box(W + 0.1, 0.25, L + 0.4, 0, 3.55, 0, 'roof'), box(W + 0.12, 0.3, L + 0.2, 0, 1.3, 0, 'roof'));       // roof and a stripe
      P.push(box(0.16, 2.2, 1.1, W / 2 + 0.02, 1.4, -1.6, 'door'), box(0.18, 1.1, 1.4, W / 2 + 0.02, 2.4, 1.4, 'dark'), box(0.18, 1.0, 1.0, W / 2 + 0.02, 2.4, -3.4, 'dark'));
      P.push(box(0.18, 1.1, 1.4, -W / 2 - 0.02, 2.4, 1.4, 'dark'), box(0.18, 1.1, 1.8, -W / 2 - 0.02, 2.4, -2.0, 'dark'));
      P.push(box(1.4, 0.75, 0.2, 0, 2.5, L / 2 + 1.2, 'dark'));                     // the windshield
      P.push(cyl(0.16, 0.42, 10, -1.1, 1.3, L / 2 + 1.12, 'lamp', Math.PI / 2, 0), cyl(0.16, 0.42, 10, 1.1, 1.3, L / 2 + 1.12, 'lamp', Math.PI / 2, 0));
      wheels(P, [-1.75, 1.75], [-2.4, 2.4], 1.5, 0.5);
      return P;
    }
    function buggyParts() {
      var P = [], L = 3.7, W = 1.75;
      P.push(box(W, 0.3, L, 0, 0.55, 0, 'body'));                                  // the floor of the open tub
      P.push(box(0.1, 0.55, L, -W / 2 + 0.05, 0.95, 0, 'body'), box(0.1, 0.55, L, W / 2 - 0.05, 0.95, 0, 'body'));   // flat side panels
      P.push(box(W, 0.55, 0.1, 0, 0.95, L / 2 - 0.05, 'body'), box(W, 0.55, 0.1, 0, 0.95, -L / 2 + 0.05, 'body'));    // flat front and back
      P.push(box(W, 0.12, 1.05, 0, 1.28, L / 2 - 0.53, 'body'));                   // the flat hood
      P.push(box(0.14, 0.06, L, -W / 2, 1.25, 0, 'trim'), box(0.14, 0.06, L, W / 2, 1.25, 0, 'trim'));   // the top edge of the sides
      P.push(box(W - 0.3, 0.08, 0.04, 0, 0.82, L / 2 + 0.01, 'dark'));             // a slot in the front
      [-0.62, 0.62].forEach(function (x) { P.push(cyl(0.12, 0.36, 14, x, 1.02, L / 2 + 0.04, 'lamp', Math.PI / 2, 0), cyl(0.06, 0.46, 14, x, 1.02, L / 2 + 0.01, 'trim', Math.PI / 2, 0)); });   // round headlights
      P.push(cyl(0.22, 0.78, 16, 0, 1.45, L / 2 - 0.55, 'tire'), cyl(0.24, 0.36, 12, 0, 1.45, L / 2 - 0.55, 'hub'));   // the spare tire on the hood
      P.push(box(1.45, 0.62, 0.06, 0, 1.75, 0.55, 'glass'), box(1.5, 0.06, 0.1, 0, 2.06, 0.55, 'trim'));           // the flat windshield
      P.push(box(0.1, 0.9, 0.1, -0.78, 1.62, -0.55, 'trim'), box(0.1, 0.9, 0.1, 0.78, 1.62, -0.55, 'trim'), box(1.66, 0.1, 0.1, 0, 2.07, -0.55, 'trim'));   // the roll bar
      P.push(box(1.6, 0.32, 0.6, 0, 1.38, -1.55, 'top'));                          // the soft top, folded back
      P.push(box(0.5, 0.25, 0.5, -0.45, 0.82, -0.05, 'seat'), box(0.5, 0.25, 0.5, 0.45, 0.82, -0.05, 'seat'), box(0.5, 0.5, 0.1, -0.45, 1.15, -0.32, 'seat'), box(0.5, 0.5, 0.1, 0.45, 1.15, -0.32, 'seat'));
      P.push(box(1.4, 0.25, 0.5, 0, 0.82, -1.0, 'seat'), box(1.4, 0.5, 0.1, 0, 1.15, -1.27, 'seat'));   // two front seats and a back bench
      [-1, 1].forEach(function (sd) { [0.62, 0.02, -0.38, -0.98].forEach(function (z) { P.push(box(0.03, 0.5, 0.04, sd * (W / 2 + 0.01), 0.95, z, 'dark')); }); });   // the 4 doors' lines
      wheels(P, [-0.86, 0.86], [-1.15, 1.2], 0.8, 0.3);
      return P;
    }
    var PAL = { red: '#e2574c', gold: '#f2c12e', cream: '#fff3d6', green: '#3c9d6b', floor: '#b07a4a', dark: '#4a4652', tire: '#2f2d33', hub: '#d8d8dc', lamp: '#fff6b0',
      wall: '#ffe7b3', roof: '#f08a5d', door: '#5aa9e6', trim: '#f4f1e8', glass: '#a8d8f0', top: '#5a4a42', seat: '#6b4a3a', body: '#f08a24' };
    function campPal() { var f = CT.OPEN_COLORS && CT.OPEN_COLORS.forest; var p = {}; for (var k in PAL) p[k] = PAL[k]; if (f) { p.wall = f.wall; p.roof = f.roof; p.door = f.door; } return p; }
    function makeNode(id, parts, pal) {
      var root = new B.TransformNode(id, scene);
      R.buildParts(parts, root, pal);
      return root;
    }
    var nodes = {};
    nodes.trolley = makeNode('veh_trolley', trolleyParts(), PAL);
    nodes.camper = makeNode('veh_camper', camperParts(), campPal());
    var buggyColor = {};     // buggy id -> the color its mesh is painted now
    function buggyMesh(id, ci) {
      if (ci === buggyColor[id] && nodes[id]) return;
      buggyColor[id] = ci;
      var keep = nodes[id] ? { p: nodes[id].position.clone(), r: nodes[id].rotation.y } : null;
      if (nodes[id]) nodes[id].dispose();
      var pal = {}; for (var k in PAL) pal[k] = PAL[k]; pal.body = CT.BUGGY_COLORS[ci].hex;
      nodes[id] = makeNode('veh_' + id, buggyParts(), pal);
      if (keep) { nodes[id].position.copyFrom(keep.p); nodes[id].rotation.y = keep.r; }
    }
    CT.BUGGY_IDS.forEach(function (id) { buggyMesh(id, CT.CARS[id].col || 0); });
    // the 6 stop signs (frozen, they never move)
    var signRoot = new B.TransformNode('veh_stops', scene), sparts = [];
    CT.TROLLEY_STOPS.forEach(function (st) {
      var face = st.sz > st.z ? Math.PI : 0;       // the sign's front looks at the street
      sparts.push({ k: 'cone', h: 2.6, db: 0.16, dt: 0.16, tess: 6, x: st.x, y: 1.3, z: st.sz, c: 'green', ctr: true });
      sparts.push({ k: 'board', t1: 'Trolley stop', t2: st.name, x: st.x, y: 3.0, z: st.sz });
      sparts.push({ k: 'ball', d: 0.5, x: st.x, y: 2.05, z: st.sz, c: 'gold', sx: 1, sy: 1, sz: 1 });
      void face;
    });
    R.buildParts(sparts, signRoot, PAL);
    signRoot.getChildMeshes().forEach(function (m) { m.computeWorldMatrix(true); m.freezeWorldMatrix(); });
    CT.trolleyStopBoxes = function () { return CT.TROLLEY_STOPS.map(function (st) { return [st.x - 0.2, st.sz - 0.2, st.x + 0.2, st.sz + 0.2]; }); };
    if (opts.world && opts.world.boxes) opts.world.boxes.push.apply(opts.world.boxes, CT.trolleyStopBoxes());
    var vehMeshes = function () { return [nodes.trolley].concat(CT.CAR_IDS.map(function (id) { return nodes[id]; }), [signRoot]); };
    CT.vehicleStats = function () {
      var n = 0, v = 0;
      vehMeshes().forEach(function (r) { r.getChildMeshes().forEach(function (m) { n++; v += m.getTotalVertices(); }); });
      return { meshes: n, vertices: v };
    };

    // --- the sounds (made here, no sound files) ---
    var ac = null;
    function audioWake() { try { if (!ac) { var A = G.AudioContext || G.webkitAudioContext; if (A) ac = new A(); } if (ac && ac.resume) ac.resume(); } catch (e) { ac = null; } }
    ['pointerdown', 'keydown', 'touchstart'].forEach(function (t) { G.addEventListener(t, audioWake, { passive: true }); });
    var soundLog = [];
    function tone(f, t0, dur, vol, type) {
      var o = ac.createOscillator(), g = ac.createGain();
      o.type = type || 'sine'; o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(vol, t0 + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      o.connect(g); g.connect(ac.destination); o.start(t0); o.stop(t0 + dur + 0.05);
    }
    function bell(vol) {
      soundLog.push({ what: 'bell', vol: vol, at: Date.now() }); if (soundLog.length > 30) soundLog.shift();
      if (!ac || vol <= 0.01) return;
      try { var t = ac.currentTime + 0.02; [0, 0.32].forEach(function (d) { tone(1318, t + d, 1.0, 0.22 * vol); tone(2637, t + d, 0.6, 0.08 * vol); tone(1976, t + d, 0.8, 0.06 * vol, 'triangle'); }); } catch (e) { /* no sound */ }
    }
    function boop() {
      soundLog.push({ what: 'bump', at: Date.now() }); if (soundLog.length > 30) soundLog.shift();
      if (!ac) return;
      try { var t = ac.currentTime + 0.01; tone(150, t, 0.18, 0.25, 'sine'); tone(95, t + 0.04, 0.22, 0.2, 'sine'); } catch (e) { /* no sound */ }
    }
    function chime() {
      soundLog.push({ what: 'start', at: Date.now() }); if (!ac) return;
      try { var t = ac.currentTime + 0.01; tone(523, t, 0.25, 0.15, 'triangle'); tone(784, t + 0.12, 0.3, 0.15, 'triangle'); } catch (e) { /* no sound */ }
    }

    // --- the shared records ---
    var rec = { car: {}, pass: {}, tr: {} }, denied = false, deniedNew = false, ref = null, refFor = null;
    // the 2nd and 3rd buggy have their own rule (12/23h): a no for them only turns off sharing for them
    function isNewPath(path) { return /^(car|pass)\/buggy[23]$/.test(path); }
    function den(path) { return isNewPath(path) ? deniedNew : denied; }
    function uid() { return opts.uid ? opts.uid() : null; }
    function TS() { return opts.TS ? opts.TS() : { '.sv': 'timestamp' }; }
    function others() { return opts.others ? opts.others() : {}; }
    function seatOf(u) { if (u && u === uid()) return opts.seat ? opts.seat() : -1; var o = others(); for (var k in o) if (o[k].u === u) return +k; return -1; }
    function inTown(u) { return !!u && (u === uid() || seatOf(u) >= 0); }
    function noteDenied(e, path) {
      if (!(CT.isDenied && CT.isDenied(e))) return;
      if (path && isNewPath(path)) { if (!deniedNew) { deniedNew = true; if (G.console) console.warn('ride: the database said no to the 2nd and 3rd buggy (their rule is not published yet); they work on this tablet only'); } return; }
      if (!denied) { denied = true; if (G.console) console.warn('ride: the database said no (its rule is not published yet); vehicles work on this tablet only'); }
    }
    function listen() {
      var d = db(); if (!d || refFor === d) return;
      refFor = d;
      if (offsetFor !== d) { offsetFor = d; Promise.resolve(d.ref('.info/serverTimeOffset').once('value')).then(function (sn) { offset = (sn && sn.val()) || 0; }).catch(function () {}); }
      ref = d.ref(CT.RIDE_PATH);
      ref.on('value', function (sn) {
        var v = sn.val() || {}, cars = v.car || {};
        rec.car = {}; CT.CAR_IDS.forEach(function (id) { rec.car[id] = CT.carRecClean(cars[id]); });
        rec.pass = {}; CT.BUGGY_IDS.forEach(function (id) { var pv = v.pass && v.pass[id]; if (pv && typeof pv.u === 'string') rec.pass[id] = { u: pv.u, s: +pv.s, at: +pv.at || 0 }; });
        rec.tr = {};
        Object.keys(v.tr || {}).forEach(function (u) { var r = v.tr[u]; if (r && r.s >= 0 && r.s < C.MAX_PLAYERS) rec.tr[u] = { s: Math.floor(r.s), at: +r.at || 0 }; });
        cleanUpMine();
      }, function (e) { noteDenied(e); });
    }
    function write(path, val) {
      var d = db(); if (!d || den(path)) return Promise.resolve(false);
      return Promise.resolve(d.ref(CT.RIDE_PATH + '/' + path).set(val)).then(function () { return true; }, function (e) { noteDenied(e, path); return false; });
    }
    // a record left by this player in an earlier visit (or a car she drove and lost): put it back home
    var cleaned = {};
    function cleanUpMine() {
      var me = uid(); if (!me) return;
      CT.CAR_IDS.forEach(function (id) {
        var r = rec.car[id]; if (!r || cleaned[id + r.at]) return;
        var mineOld = (r.u === me || r.p === me) && r.v !== CT.VISIT && !(drive && drive.car.id === id);
        if (mineOld) { cleaned[id + r.at] = 1; write('car/' + id, r.c >= 0 ? { c: r.c, at: TS() } : { at: TS() }); }
      });
      if (rec.tr[me] && !ride) write('tr/' + me, null);
      CT.BUGGY_IDS.forEach(function (id) { var ps = rec.pass[id]; if (ps && ps.u === me && !(along && along.car === id)) write('pass/' + id, null); });
    }

    // --- what this player is doing ---
    var drive = null;     // { car, st: {x, z, yaw, v}, beat }
    var ride = null;      // trolley: { k: seat slot, want: stop index or -1 }
    var along = null;     // buggy passenger: { car: which buggy }
    var lastTrolley = null, trolleyNow = null;
    CT.vehBusy = function () { return !!(drive || ride || along); };
    CT.vehState = function () { return { drive: drive ? { car: drive.car.id, x: drive.st.x, z: drive.st.z, yaw: drive.st.yaw, v: drive.st.v, sit: !!drive.sit } : null, ride: ride ? { k: ride.k, want: ride.want } : null, along: !!along, alongCar: along ? along.car : null }; };
    CT.vehNoDrive = CT.vehNoDrive || function () { return false; };   // games.js: in a round, the cars are only for hiding in
    function carPoseNow(id) {
      var car = CT.CARS[id];
      if (drive && drive.car.id === id) return { mode: 'mine', x: drive.st.x, z: drive.st.z, yaw: drive.st.yaw, c: car.buggy ? myColor(id) : 0, u: uid() };
      var p = CT.carPose(car, rec.car[id], inTown, seatOf, serverNow());
      if (p.mode === 'driven' && p.u !== uid() && p.seat >= 0) { var o = others()[p.seat]; if (o && o.tx !== null && typeof o.x === 'number') { p.x = o.x; p.z = o.z; p.yaw = o.yaw; } }
      if (p.mode === 'driven' && p.u === uid() && !drive) p.mode = 'home';
      if (typeof p.x !== 'number') { p.x = car.home.x; p.z = car.home.z; p.yaw = car.home.yaw; }
      return p;
    }
    CT.carPoseNow = carPoseNow;
    // her color for a buggy, kept on this tablet (the first buggy keeps its old key; the others start in their own color)
    function colorKey(id) { return id === 'buggy' ? 'cutesy_town_buggy_color' : 'cutesy_town_' + id + '_color'; }
    function myColor(id) {
      id = id || (drive && drive.car.buggy ? drive.car.id : 'buggy');
      var def = CT.CARS[id].col || 0, c = def;
      try { var sv = store && store.getItem(colorKey(id)); c = sv == null || sv === '' ? def : +sv; } catch (e) { c = def; }
      return c >= 0 && c < CT.BUGGY_COLORS.length && c === Math.floor(c) ? c : def;
    }
    function setColor(c) {
      var id = drive && drive.car.buggy ? drive.car.id : 'buggy';
      try { if (store) store.setItem(colorKey(id), String(c)); } catch (e) { /* ignore */ }
      buggyMesh(id, c); if (drive && drive.car.buggy) beat(true); emit({ type: 'buggyColor', color: CT.BUGGY_COLORS[c].id, car: id });
    }
    function emit(e) { if (opts.emit) opts.emit(e); }
    function otherCarCircles(id) {
      var out = [];
      CT.CAR_IDS.forEach(function (k) { if (k === id) return; var p = carPoseNow(k); out = out.concat(CT.carCircles(CT.CARS[k], p)); });
      return out;
    }
    function recFor(id, st, driving) {
      var r = { x: Math.round(st.x * 10), z: Math.round(st.z * 10), y: Math.round(wrap(st.yaw) * 100), c: CT.CARS[id].buggy ? myColor(id) : 0, v: CT.VISIT, at: TS() };
      if (driving) { r.u = uid(); r.s = opts.seat ? opts.seat() : 0; } else r.p = uid();
      return r;
    }
    function beat(force) {
      if (!drive) return;
      var t = Date.now();
      if (!force && t - drive.beat < CT.RIDE_BEAT_MS) return;
      drive.beat = t;
      write('car/' + drive.car.id, recFor(drive.car.id, drive.st, true));
    }
    function startDrive(id) {
      var car = CT.CARS[id], p = carPoseNow(id), me = uid();
      if (p.mode === 'driven' && p.u !== me) { opts.toast('Someone is driving it right now.'); return; }
      if (drive || along) return;
      if (car.buggy && rec.pass[id] && rec.pass[id].u === me) return;
      var go = function () {
        drive = { car: car, st: { x: p.x, z: p.z, yaw: p.yaw, v: 0 }, beat: 0, sit: !!CT.vehNoDrive() };
        if (car.buggy) buggyMesh(id, myColor(id));
        chime(); opts.input.setZoom(id === 'camper' ? 15 : 11);
        if (opts.input && opts.input.cam) opts.input.cam.yaw = wrap(p.yaw + Math.PI);
        beat(true);
        var d = db(); if (d && !den('car/' + id)) { try { var od = d.ref(CT.RIDE_PATH + '/car/' + id).onDisconnect(); if (od.update) od.update({ u: null, s: null }); } catch (e) { /* ignore */ } }
        emit({ type: drive.sit ? 'hideIn' : 'drive', self: true, car: id });
        if (car.buggy && !drive.sit) showColors(true);
        refreshUi();
      };
      var d = db();
      if (!d || den('car/' + id)) { go(); return; }
      Promise.resolve(d.ref(CT.RIDE_PATH + '/car/' + id).transaction(function (cur) {
        var r = CT.carRecClean(cur), now = serverNow();
        if (r && r.u && r.u !== me && now - r.at < CT.RIDE_STALE && inTown(r.u)) return undefined;
        var n = recFor(id, p, true); return n;
      })).then(function (res) {
        if (res && res.committed) go(); else opts.toast('Someone is driving it right now.');
      }, function (e) { noteDenied(e, 'car/' + id); go(); });
    }
    function park() {
      if (!drive) return;
      var id = drive.car.id, st = drive.st, out = CT.carExitSpot(drive.car, st, opts.world, -1), was = drive;
      drive = null;
      write('car/' + id, recFor(id, st, false));
      var d = db(); if (d && !den('car/' + id)) { try { d.ref(CT.RIDE_PATH + '/car/' + id).onDisconnect().cancel(); } catch (e) { /* ignore */ } }
      /* a friend in the ride-along seat gets out on her own tablet */
      placeMe(out.x, out.z, st.yaw);
      opts.input.setZoom(9);
      emit({ type: was.sit ? 'hideOut' : 'park', self: true, car: id, x: st.x, z: st.z });
      showColors(false); refreshUi();
    }
    function startAlong(id) {
      id = CT.CARS[id] && CT.CARS[id].buggy ? id : 'buggy';
      var p = carPoseNow(id), me = uid(), path = 'pass/' + id;
      if (p.mode !== 'driven' || p.u === me || drive || along) return;
      along = { car: id, since: Date.now(), pending: true };     // set first, so the record she is writing is not cleaned up as old
      var go = function () { along = { car: id, since: Date.now() }; chime(); opts.input.setZoom(11); emit({ type: 'rideAlong', self: true, car: id }); refreshUi(); };
      var d = db();
      if (!d || den(path)) { go(); return; }
      Promise.resolve(d.ref(CT.RIDE_PATH + '/' + path).transaction(function (cur) {
        if (cur && cur.u && cur.u !== me && serverNow() - (+cur.at || 0) < CT.RIDE_STALE && inTown(cur.u)) return undefined;
        return { u: me, s: opts.seat ? opts.seat() : 0, at: TS() };
      })).then(function (res) {
        if (res && res.committed) { try { d.ref(CT.RIDE_PATH + '/' + path).onDisconnect().remove(); } catch (e) { /* ignore */ } go(); }
        else { along = null; opts.toast('The ride-along seat is taken.'); }
      }, function (e) { noteDenied(e, path); go(); });
    }
    function stopAlong(why) {
      if (!along) return;
      var id = along.car; along = null;
      var p = carPoseNow(id), out = CT.carExitSpot(CT.CARS[id], p, opts.world, 1);
      write('pass/' + id, null);
      placeMe(out.x, out.z, p.yaw); opts.input.setZoom(9);
      emit({ type: 'getOut', self: true, car: id, why: why || 'tap' });
      refreshUi();
    }
    function hopOn() {
      var q = trolleyNow; if (!q || q.at < 0 || ride) return;
      ride = { k: opts.seat ? Math.max(0, opts.seat()) % CT.TROLLEY.SEATS : 0, want: -1, from: q.at };
      var me = uid();
      write('tr/' + me, { s: opts.seat ? opts.seat() : 0, at: TS() }).then(function (ok) { var d = db(); if (ok && d) { try { d.ref(CT.RIDE_PATH + '/tr/' + me).onDisconnect().remove(); } catch (e) { /* ignore */ } } });
      opts.input.setZoom(13);
      emit({ type: 'hopOn', self: true, stop: CT.TROLLEY_STOPS[q.at].id });
      refreshUi();
    }
    function hopOff() {
      var q = trolleyNow; if (!ride || !q || q.at < 0) return;
      var k = ride.k; ride = null;
      write('tr/' + uid(), null);
      var s = CT.trolleyOffSpot(q.at, k);
      placeMe(s.x, s.z, s.yaw); opts.input.setZoom(9);
      emit({ type: 'hopOff', self: true, stop: CT.TROLLEY_STOPS[q.at].id });
      refreshUi();
    }
    function placeMe(x, z, yaw) {
      var m = opts.me(); m.x = x; m.z = z; m.yaw = wrap(yaw); m.speed = 0;
      if (opts.snap) opts.snap();
      emit({ type: 'move', self: true, x: x, z: z, yaw: m.yaw, speed: 0 });
    }
    CT.vehReset = function () {
      if (drive) { var id = drive.car.id; write('car/' + id, recFor(id, drive.st, false)); }
      if (ride) write('tr/' + uid(), null);
      if (along) write('pass/' + along.car, null);
      drive = null; ride = null; along = null; showColors(false);
      refFor = null; if (ref) { try { ref.off(); } catch (e) { /* ignore */ } ref = null; }
      refreshUi();
    };
    CT.vehExit = function () { if (drive) park(); if (ride && trolleyNow && trolleyNow.at >= 0) hopOff(); else if (ride) { ride = null; write('tr/' + uid(), null); refreshUi(); } if (along) stopAlong('game'); };

    // --- moving me: app.js asks every frame. Returns true when a vehicle moved me (no walking this frame). ---
    var bumpT = 0;
    CT.vehControl = function (it, dt, me) {
      if (drive) {
        var sit = drive.sit || CT.vehNoDrive();
        var res = CT.carStep(drive.car, drive.st, sit ? { ix: 0, iy: 0 } : it, dt, opts.world, otherCarCircles(drive.car.id));
        if (sit) drive.st.v = 0;
        bumpT -= dt;
        if (res === 'bump' && bumpT <= 0) { bumpT = 0.6; boop(); emit({ type: 'bump', self: true, car: drive.car.id }); }
        var seat = CT.carPoint(drive.st, drive.car.seat.x, drive.car.seat.z);
        me.x = drive.st.x; me.z = drive.st.z; me.yaw = drive.st.yaw; me.speed = Math.abs(drive.st.v);
        void seat;
        followCam(drive.st.yaw, dt, Math.abs(drive.st.v) > 0.3);
        beat(false);
        return true;
      }
      if (ride && trolleyNow) {
        var sp = CT.trolleySeat(trolleyNow, ride.k);
        me.x = sp.x; me.z = sp.z; me.yaw = trolleyNow.yaw; me.speed = 0;
        followCam(trolleyNow.yaw, dt, trolleyNow.speed > 0.3);
        return true;
      }
      if (along) {
        var p = carPoseNow(along.car);
        if (p.mode !== 'driven') { stopAlong('parked'); return true; }
        var ps = CT.carPoint(p, CT.CARS[along.car].pass.x, CT.CARS[along.car].pass.z);
        me.x = ps.x; me.z = ps.z; me.yaw = p.yaw; me.speed = 0;
        followCam(p.yaw, dt, true);
        return true;
      }
      return false;
    };
    function followCam(yaw, dt, moving) {
      var cam = opts.input && opts.input.cam; if (!cam || !moving) return;
      var want = wrap(yaw + Math.PI), d = wrap(want - cam.yaw);
      cam.yaw = wrap(cam.yaw + d * Math.min(1, dt * 1.6));
    }

    // --- every frame: the trolley, the cars, and where riders sit ---
    var raise = {};        // who (seat or 'me') -> how far up to draw them, and whether to hide them
    CT.vehTick = function (dt) {
      listen();
      var q = CT.trolleyAt(serverNow() / 1000);
      lastTrolley = trolleyNow; trolleyNow = q;
      if (lastTrolley && lastTrolley.at >= 0 && q.at < 0) {      // leaving a stop: the bell
        var m = opts.me(), d = Math.hypot(m.x - q.x, m.z - q.z), vol = ride ? 1 : CT.clamp(1 - d / 70, 0, 1);
        bell(vol);
        emit({ type: 'trolley', what: 'leave', stop: CT.TROLLEY_STOPS[lastTrolley.at].id });
      }
      if (lastTrolley && lastTrolley.at < 0 && q.at >= 0) {
        emit({ type: 'trolley', what: 'arrive', stop: CT.TROLLEY_STOPS[q.at].id });
        if (ride && ride.want === q.at) hopOff();
      }
      var out = !R.isInside();
      nodes.trolley.setEnabled(out); signRoot.setEnabled(out);
      nodes.trolley.position.set(q.x, 0, q.z); nodes.trolley.rotation.y = q.yaw;
      CT.CAR_IDS.forEach(function (id) {
        var p = carPoseNow(id);
        if (CT.CARS[id].buggy) buggyMesh(id, p.c >= 0 ? p.c : (CT.CARS[id].col || 0));
        var n = nodes[id]; n.setEnabled(out); n.position.set(p.x, 0, p.z); n.rotation.y = p.yaw;
      });
      // riders: who sits where (me and friends)
      raise = {};
      var mine = uid(), os = others();
      function seatAt(who, q2, seatDef) {
        if (who == null) return;
        raise[who] = { y: seatDef.y, hide: !!seatDef.hide, x: q2 ? q2.x : null, z: q2 ? q2.z : null, yaw: q2 ? q2.yaw : null };
      }
      Object.keys(rec.tr).forEach(function (u) {
        if (u === mine) return;
        var s = seatOf(u); if (s < 0 || serverNow() - rec.tr[u].at > 6 * 3600 * 1000) return;
        var sp = CT.trolleySeat(q, s % CT.TROLLEY.SEATS); seatAt(s, { x: sp.x, z: sp.z, yaw: q.yaw }, { y: CT.TROLLEY.FLOOR });
      });
      if (ride) seatAt('me', null, { y: CT.TROLLEY.FLOOR });
      CT.CAR_IDS.forEach(function (id) {
        var car = CT.CARS[id], p = carPoseNow(id);
        if (p.mode === 'mine') { var mine2 = CT.carPoint(p, car.seat.x, car.seat.z); mine2.yaw = p.yaw; seatAt('me', mine2, { y: car.seat.y, hide: car.hide }); }   // carPoint has no yaw: without it my own driver was turned to NaN (not drawn)
        else if (p.mode === 'driven' && p.seat >= 0) { var dp = CT.carPoint(p, car.seat.x, car.seat.z); dp.yaw = p.yaw; seatAt(p.seat, dp, { y: car.seat.y, hide: car.hide }); }
        if (car.buggy && p.mode !== 'home' && p.mode !== 'parked') {
          var rp = rec.pass[id];
          if (along && along.car === id) { var mp = CT.carPoint(p, car.pass.x, car.pass.z); mp.yaw = p.yaw; seatAt('me', mp, { y: car.pass.y }); }
          else if (rp && rp.u !== mine) { var ps = seatOf(rp.u); if (ps >= 0) { var pp = CT.carPoint(p, car.pass.x, car.pass.z); pp.yaw = p.yaw; seatAt(ps, pp, { y: car.pass.y }); } }
        }
      });
      void os;
      refreshUiSoon(dt);
    };
    // after render.js has put everybody on the ground, lift riders into their seats (and hide a camper driver)
    if (R.charOf) {
      scene.onBeforeRenderObservable.add(function () {
        for (var who in raise) {
          var o = R.charOf(who === 'me' ? 'me' : +who), r = raise[who]; if (!o || !o.av || !o.av.root.isEnabled()) continue;
          if (r.x != null) { o.av.root.position.x = r.x; o.av.root.position.z = r.z; if (typeof r.yaw === 'number' && isFinite(r.yaw)) o.av.root.rotation.y = r.yaw; }
          o.av.root.position.y = r.y;
          if (r.hide) { o.av.root.setEnabled(false); if (o.tag) o.tag.setEnabled(false); }
          o.blob.setEnabled(false);
          if (o.tag && !r.hide) { o.tag.position.y = 2.55 + r.y; if (r.x != null) { o.tag.position.x = r.x; o.tag.position.z = r.z; } }
        }
      });
    }

    // --- the buttons ---
    var css = document.createElement('style');
    css.textContent = [
      '#vehUi { position: absolute; inset: 0; pointer-events: none; z-index: 4; }',
      '#vehBtns { position: absolute; right: calc(16px + var(--sr, 0px)); bottom: calc(190px + var(--sb, 0px)); display: flex; flex-direction: column; gap: 10px; align-items: flex-end; }',
      '#vehBtns button { min-width: 150px; height: 64px; padding: 0 22px; border-radius: 32px; border: 4px solid #fff; background: #3c9d6b; color: #fff; font-size: 22px; font-weight: bold; box-shadow: 0 4px 14px rgba(40,50,60,0.3); pointer-events: auto; touch-action: manipulation; }',
      '#vehBtns button.park { background: #e2574c; }',
      '#vehBtns button.alt { background: #8b5cf6; height: 52px; font-size: 18px; min-width: 0; }',
      '#vehBtns button:disabled { opacity: 0.5; }',
      '#vehInfo { position: absolute; left: 50%; top: calc(64px + var(--st, 0px)); transform: translateX(-50%); background: rgba(255,250,240,0.96); border: 4px solid #3c9d6b; border-radius: 24px; padding: 10px 18px; font-size: 19px; font-weight: bold; color: #2f3a33; text-align: center; pointer-events: auto; width: max-content; max-width: calc(100vw - 32px); box-sizing: border-box; }',
      '#vehInfo .stops { display: flex; flex-wrap: wrap; gap: 6px; justify-content: center; margin-top: 8px; }',
      '#vehInfo .stops button { height: 44px; padding: 0 12px; border-radius: 22px; border: 3px solid #c8e6d2; background: #fff; color: #2f3a33; font-size: 16px; font-weight: bold; touch-action: manipulation; }',
      '#vehInfo .stops button.sel { background: #3c9d6b; color: #fff; border-color: #fff; }',
      '#vehInfo .stops button.here { border-color: #f2c12e; }',
      '#vehInfo .cols { display: flex; gap: 10px; justify-content: center; margin-top: 8px; }',
      '#vehInfo .cols button { width: 54px; height: 54px; border-radius: 50%; border: 4px solid #fff; box-shadow: 0 2px 8px rgba(0,0,0,0.25); touch-action: manipulation; }',
      '#vehInfo .cols button.sel { border-color: #3d3350; }',
      '@media (max-height: 520px) { #vehBtns { bottom: calc(150px + var(--sb, 0px)); } #vehBtns button { height: 54px; font-size: 19px; min-width: 120px; } #vehInfo { font-size: 16px; padding: 6px 12px; } }',
      // small screens (phones): the trolley stop list is one tight strip near the top, so the trolley and the middle stay clear
      '@media (max-height: 520px), (max-width: 600px) { #vehInfo { top: calc(58px + var(--st, 0px)); padding: 4px 8px; border-width: 3px; border-radius: 16px; font-size: 14px; line-height: 1.2; }',
      '  #vehInfo .stops { gap: 4px; margin-top: 4px; } #vehInfo .stops button { height: 44px; padding: 0 9px; font-size: 13px; border-width: 2px; } }',
      '@media (max-height: 520px) { #vehInfo.ride { display: flex; align-items: center; gap: 8px; max-width: calc(100vw - 24px); } #vehInfo.ride > div:first-child { max-width: 9em; text-align: left; } #vehInfo.ride .stops { flex-wrap: nowrap; margin-top: 0; } }'
    ].join('\n');
    document.head.appendChild(css);
    var ui = document.createElement('div'); ui.id = 'vehUi';
    ui.innerHTML = '<div id="vehBtns"></div><div id="vehInfo" class="hidden"></div>';
    ($('hud') || document.body).appendChild(ui);
    ['pointerdown', 'touchstart', 'mousedown'].forEach(function (t) { ui.addEventListener(t, function (ev) { ev.stopPropagation(); audioWake(); }, { passive: true }); });
    var colorsOpen = 0;
    function showColors(on) { colorsOpen = on ? 8 : 0; refreshUi(); }
    var btnKey = '', infoKey = '';
    function button(id, text, cls, dis) { return '<button data-v="' + id + '" class="' + (cls || '') + '"' + (dis ? ' disabled' : '') + '>' + text + '</button>'; }
    function near(x, z, r) { var m = opts.me(); return Math.hypot(m.x - x, m.z - z) < r; }
    var uiT = 0;
    function refreshUiSoon(dt) { uiT -= dt; if (colorsOpen > 0) colorsOpen = Math.max(0, colorsOpen - dt); if (uiT <= 0) { uiT = 0.15; refreshUi(); } }
    function refreshUi() {
      var playing = opts.playing ? opts.playing() : true, m = opts.me(), outside = !R.isInside(), q = trolleyNow, h = '', info = '';
      var game = CT.vehNoDrive();
      if (playing && outside) {
        if (drive) {
          h += button('park', drive.sit || game ? '\u{1F6AA} Get out' : '\u{1F17F}\uFE0F Park', 'park');
          if (drive.car.buggy && !drive.sit && !game) h += button('color', '\u{1F3A8} Color', 'alt');
        } else if (along) h += button('out', '\u{1F6AA} Get out', 'park');
        else if (ride) {
          h += button('off', '\u{1F44B} Hop off', 'park', !(q && q.at >= 0));
        } else {
          if (q && q.at >= 0 && near(q.x, q.z, CT.TROLLEY.NEAR)) h += button('on', '\u{1F68B} Hop on');
          // only the nearest car gets buttons, so two buggies parked side by side never show two Drive buttons
          var best = null, bestGap = CT.NEAR_CAR;
          CT.CAR_IDS.forEach(function (id) { var g = CT.carGap(CT.CARS[id], carPoseNow(id), m.x, m.z); if (g <= bestGap) { best = id; bestGap = g; } });
          if (best) (function (id) {
            var car = CT.CARS[id], p = carPoseNow(id), rp = rec.pass[id];
            if (p.mode === 'driven') { if (car.buggy && p.u !== uid() && !(rp && rp.u !== uid() && inTown(rp.u) && serverNow() - rp.at < CT.RIDE_STALE)) h += button(id === 'buggy' ? 'along' : 'along_' + id, '\u{1F697} Ride along'); }
            else h += button('drive_' + id, game ? '\u{1F648} Hide inside' : (id === 'camper' ? '\u{1F690} Drive' : '\u{1F697} Drive'));
          })(best);
          // standing at a stop sign with no trolley: when it comes
          if (!h && q) CT.TROLLEY_STOPS.forEach(function (st, i) {
            if (!near(st.x, st.sz, 5) || info) return;
            info = '<div>\u{1F68B} Trolley stop: ' + st.name + '</div><div class="small">' + (q.at === i ? 'The trolley is here!' : 'Next trolley in about ' + Math.max(1, Math.round(etaTo(i))) + ' s') + '</div>';
          });
        }
        if (ride && q) {
          var stops = '';
          CT.TROLLEY_STOPS.forEach(function (st, i) { stops += '<button data-stop="' + i + '" class="' + (ride.want === i ? 'sel' : '') + (q.at === i ? ' here' : '') + '">' + st.name + '</button>'; });
          info = '<div>' + (q.at >= 0 ? '\u{1F68B} ' + CT.TROLLEY_STOPS[q.at].name + ' stop' + (ride.want >= 0 && ride.want !== q.at ? ': off at ' + CT.TROLLEY_STOPS[ride.want].name : ': hop off here, or pick a stop') : 'Next stop: ' + CT.TROLLEY_STOPS[q.next].name + (ride.want >= 0 ? ' \u00B7 off at ' + CT.TROLLEY_STOPS[ride.want].name : '')) + '</div><div class="stops">' + stops + '</div>';
        }
        if (drive && drive.car.buggy && colorsOpen > 0) {
          var cs = '', mc = myColor(drive.car.id);
          CT.BUGGY_COLORS.forEach(function (c, i) { cs += '<button data-col="' + i + '" class="' + (i === mc ? 'sel' : '') + '" style="background:' + c.hex + '" aria-label="' + c.name + '"></button>'; });
          info = '<div>Pick a color for your buggy</div><div class="cols">' + cs + '</div>';
        }
      }
      if (h !== btnKey) { btnKey = h; $('vehBtns').innerHTML = h; }
      if (info !== infoKey) { infoKey = info; $('vehInfo').innerHTML = info; $('vehInfo').classList.toggle('hidden', !info); $('vehInfo').classList.toggle('ride', info.indexOf('class="stops"') >= 0); }
    }
    function etaTo(i) {
      var t = serverNow() / 1000;
      for (var k = 0; k < 400; k++) { var q2 = CT.trolleyAt(t + k * 0.5); if (q2.at === i) return k * 0.5; }
      return 0;
    }
    ui.addEventListener('click', function (ev) {
      var b = ev.target.closest('button'); if (!b) return;
      ev.preventDefault();
      var v = b.getAttribute('data-v');
      if (v === 'on') hopOn(); else if (v === 'off') hopOff();
      else if (v === 'park') park(); else if (v === 'color') showColors(colorsOpen <= 0);
      else if (v === 'along') startAlong('buggy'); else if (v && v.indexOf('along_') === 0) startAlong(v.slice(6)); else if (v === 'out') stopAlong('tap');
      else if (v && v.indexOf('drive_') === 0) startDrive(v.slice(6));
      else if (b.hasAttribute('data-stop') && ride) { var k = +b.getAttribute('data-stop'); ride.want = ride.want === k ? -1 : k; if (trolleyNow && trolleyNow.at === k) hopOff(); }
      else if (b.hasAttribute('data-col')) { setColor(+b.getAttribute('data-col')); colorsOpen = 3; }
      refreshUi();
    });

    // test hooks (this PC and the home network only)
    CT.vehDebug = { rec: function () { return JSON.parse(JSON.stringify(rec)); }, trolley: function () { return trolleyNow; }, sounds: function () { return soundLog.slice(); },
      hopOn: hopOn, hopOff: hopOff, drive: startDrive, park: park, along: startAlong, out: stopAlong, color: setColor, denied: function () { return denied; }, deniedNew: function () { return deniedNew; },
      pickStop: function (i) { if (ride) ride.want = i; }, raise: function () { return JSON.parse(JSON.stringify(raise)); }, serverNow: serverNow, setOffset: function (o) { offset = o; } };
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = CT;
})(typeof globalThis !== 'undefined' ? globalThis : this);
