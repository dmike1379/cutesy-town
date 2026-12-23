/* Cutesy Town - snowfun.js (the Snow Place extras: sledding, skating, snowballs, catching snowflakes)
   What it holds:
     1. the hills and the rink as DATA (drawing coordinates of the Snow Place, as in snow.js): where each sled waits, the
        top, the way down, how fast; the height of the snow anywhere on a hill.
     2. the sled ride's steps (no drawing): ride up to the top, turn, "Whee!", slide down with speed (the big hill is
        faster), a little steering left and right, run out on the flat and stop.
     3. friends on a sled: nothing new is sent. A friend standing INSIDE a hill (walkers can't) or going faster than
        anyone can run is on a sled, so each tablet draws the sled under them from the usual position sharing.
     4. snowflakes caught today, saved on this tablet only (localStorage cutesy_flakes_<uid>), a happy face at 10.
     5. on the page (CT.kitOn attach): the sleds, the ride (CT.funControl, asked by app.js each frame like the vehicles),
        gliding on the rink with little skate marks and a Spin button, the Throw button (pooled snowballs that arc and
        puff into snow; hitting a friend makes a soft poof and a giggle, nothing more), and the tongue-out button that
        catches the Snow Place's own falling flakes (no extra flakes are made).
   No credits, no database. Sections 1-4 load in Node for the checks. */
(function (G) {
  'use strict';
  var CT = G.CT = G.CT || (typeof require === 'function' ? require('./core.js') : {});
  if (!CT.KIT && typeof require === 'function') require('./placekit.js');

  // ---------- 1. the hills and the rink ----------
  // c = the hill's middle, r = its size on the ground, h = how tall (the same balls snow.js draws), box = the width of its wall
  // (walkers can't go inside it), sled = where the sled waits, down = the way down from the top, g = how strongly it pulls,
  // max = top speed, steer = how far left or right you can steer, climb = seconds to ride up.
  CT.FUN_HILLS = {
    big:    { c: [10, -9], r: 9, h: 6.75, box: 13, sled: [7.6, 1.4], down: [-0.35, 0.94], g: 16, max: 13, steer: 3.0, climb: 2.4, name: 'big hill' },
    little: { c: [13, 5], r: 4, h: 2.4, box: 5.2, sled: [10.4, 9.8], down: [0, 1], g: 11, max: 8, steer: 1.5, climb: 1.4, name: 'little hill' }
  };
  CT.FUN_RINK = { c: [3, 6], r: 4.8 };
  CT.FUN_NEAR_SLED = 2.6;        // stand this close to a sled to get the Sled button
  CT.FUN_RUNOUT = 7;             // how quickly the sled slows down on the flat
  CT.FUN_FRIEND_FAST = 9.2;      // faster than running (8.5): a friend is on a sled
  CT.FUN_HAPPY = 10;             // snowflakes for the happy face
  (function () { for (var k in CT.FUN_HILLS) { var d = CT.FUN_HILLS[k].down, l = Math.hypot(d[0], d[1]); d[0] /= l; d[1] /= l; } })();

  // how high the snow is at a drawing point (0 on the flat)
  CT.funHeight = function (x, z) {
    var best = 0;
    for (var k in CT.FUN_HILLS) {
      var H = CT.FUN_HILLS[k], dx = x - H.c[0], dz = z - H.c[1], q = 1 - (dx * dx + dz * dz) / (H.r * H.r);
      if (q > 0) best = Math.max(best, H.h * Math.sqrt(q));
    }
    return best;
  };
  CT.funOnRink = function (x, z, extra) { var R = CT.FUN_RINK; return Math.hypot(x - R.c[0], z - R.c[1]) < R.r + (extra || 0); };
  // inside a hill's wall (only a sledder can be there)
  CT.funInHill = function (x, z) {
    for (var k in CT.FUN_HILLS) { var H = CT.FUN_HILLS[k]; if (Math.abs(x - H.c[0]) < H.box / 2 && Math.abs(z - H.c[1]) < H.box / 2) return k; }
    return null;
  };
  // which sled she stands next to (drawing point), or null
  CT.funSledNear = function (x, z) {
    for (var k in CT.FUN_HILLS) { var s = CT.FUN_HILLS[k].sled; if (Math.hypot(x - s[0], z - s[1]) < CT.FUN_NEAR_SLED) return k; }
    return null;
  };

  // ---------- 2. the sled ride (drawing coordinates) ----------
  // st = { hill, phase: climb | turn | slide | done, t, s (how far down), u (steered left/right), v (speed), x, z, h, dx, dz (facing) }
  CT.funSledStart = function (hill) {
    var H = CT.FUN_HILLS[hill];
    return { hill: hill, phase: 'climb', t: 0, s: 0, u: 0, v: 0, x: H.sled[0], z: H.sled[1], h: 0, dx: 0, dz: -1, pitch: 0, top: 0 };
  };
  // steer: -1 (left, as she faces down the hill) .. 1 (right). Returns what happened this step: '', 'top', 'whee', 'stop'.
  CT.funSledStep = function (st, steer, dt) {
    var H = CT.FUN_HILLS[st.hill], d = H.down, ev = '';
    if (st.phase === 'climb') {
      st.t = Math.min(1, st.t + dt / H.climb);
      var e = st.t * st.t * (3 - 2 * st.t);
      st.x = H.sled[0] + (H.c[0] - H.sled[0]) * e; st.z = H.sled[1] + (H.c[1] - H.sled[1]) * e;
      var cl = Math.hypot(H.c[0] - H.sled[0], H.c[1] - H.sled[1]) || 1;
      st.dx = (H.c[0] - H.sled[0]) / cl; st.dz = (H.c[1] - H.sled[1]) / cl;
      st.v = st.t < 1 ? cl / H.climb : 0;
      if (st.t >= 1) { st.phase = 'turn'; st.t = 0; ev = 'top'; }
    } else if (st.phase === 'turn') {
      st.t = Math.min(1, st.t + dt / 0.5);
      var a0 = Math.atan2(st.dx, st.dz), a1 = Math.atan2(d[0], d[1]), da = a1 - a0;
      while (da > Math.PI) da -= 2 * Math.PI; while (da < -Math.PI) da += 2 * Math.PI;
      var a = a0 + da * Math.min(1, dt / 0.5 * 3); st.dx = Math.sin(a); st.dz = Math.cos(a);
      if (st.t >= 1) { st.phase = 'slide'; st.s = 0.6; st.v = 3; st.dx = d[0]; st.dz = d[1]; ev = 'whee'; }
    } else if (st.phase === 'slide') {
      var n = [d[1], -d[0]];                     // her right, as she faces down
      function at(s, u) { return [H.c[0] + d[0] * s + n[0] * u, H.c[1] + d[1] * s + n[1] * u]; }
      var p0 = at(st.s, st.u), h0 = CT.funHeight(p0[0], p0[1]), p1 = at(st.s + 0.2, st.u), slope = (h0 - CT.funHeight(p1[0], p1[1])) / 0.2;
      var on = h0 > 0.05;
      st.v += (on ? H.g * slope - 0.3 : -CT.FUN_RUNOUT) * dt;
      st.v = Math.min(H.max, Math.max(on ? 2 : 0, st.v));
      st.s += st.v * dt;
      st.u = Math.max(-H.steer, Math.min(H.steer, st.u + (steer || 0) * 2.4 * dt * Math.min(1, st.v / 3)));
      st.pitch = Math.atan(on ? slope : 0);
      var turn = (steer || 0) * 0.3, c = Math.cos(turn), s2 = Math.sin(turn);
      st.dx = d[0] * c + n[0] * s2; st.dz = d[1] * c + n[1] * s2;
      if (!on && st.v <= 0.25) { st.v = 0; st.phase = 'done'; ev = 'stop'; }
    }
    var p = st.phase === 'slide' || st.phase === 'done' ? [H.c[0] + d[0] * st.s + d[1] * st.u, H.c[1] + d[1] * st.s - d[0] * st.u] : [st.x, st.z];
    st.x = p[0]; st.z = p[1]; st.h = CT.funHeight(p[0], p[1]);
    st.top = Math.max(st.top, st.v);
    return ev;
  };

  // ---------- 3. a friend on a sled? (from their usual shared position and speed) ----------
  CT.funFriendSled = function (x, z, speed) {
    var inside = CT.funInHill(x, z), h = CT.funHeight(x, z);
    if (inside && h > 0.05) return { h: h };
    if ((speed || 0) > CT.FUN_FRIEND_FAST && Math.abs(x) < 19.5 && Math.abs(z) < 19.5) return { h: h };
    return null;
  };

  // ---------- 4. snowflakes caught today (this tablet only) ----------
  CT.funDay = function (now) { var d = new Date(now || Date.now()); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); };
  CT.funFlakesLoad = function (store, uid, now) {
    var v = null; try { v = JSON.parse((store && store.getItem('cutesy_flakes_' + uid)) || 'null'); } catch (e) { /* ignore */ }
    var day = CT.funDay(now);
    return v && v.d === day && +v.n > 0 ? { d: day, n: Math.floor(+v.n) } : { d: day, n: 0 };
  };
  CT.funFlakesSave = function (store, uid, f) { try { if (store) store.setItem('cutesy_flakes_' + uid, JSON.stringify(f)); } catch (e) { /* ignore */ } };
  CT.funFlakeCaught = function (f, now) {          // returns true when this one makes the happy face
    var day = CT.funDay(now); if (f.d !== day) { f.d = day; f.n = 0; }
    f.n++; return f.n === CT.FUN_HAPPY;
  };

  CT.funControl = function () { return false; };     // until the page has the 3D view
  var SNOW = 'snow';

  // ---------- 5. on the page ----------
  CT.kitOn('attach', function (opts, ctx) {
    var B = G.BABYLON; if (!B || !opts.R || !opts.R.buildParts) return;
    var R = opts.R, scene = R.scene, V3 = B.Vector3, K = CT.KIT, place = CT.placeById(SNOW);
    function W(x, z) { return CT.kitWorld(SNOW, x, z); }
    function L(x, z) { return CT.kitLocal(SNOW, x, z); }
    function wdir(dx, dz) { var a = W(0, 0), b = W(dx, dz); return [b.x - a.x, b.z - a.z]; }   // a drawing direction in the world
    var PAL = { sled: '#e2574c', blue: '#3b82f6', dark: '#4a3f52', snow: '#f7fbff' };
    function sledParts(c) {
      return [K.box(1.0, 0.12, 2.0, 0, 0.35, 0, c), K.box(0.08, 0.1, 2.3, -0.4, 0.12, 0, 'dark'), K.box(0.08, 0.1, 2.3, 0.4, 0.12, 0, 'dark'),
        K.box(0.08, 0.3, 0.08, -0.4, 0.22, -0.8, 'dark'), K.box(0.08, 0.3, 0.08, 0.4, 0.22, -0.8, 'dark'), K.box(0.08, 0.3, 0.08, -0.4, 0.22, 0.8, 'dark'), K.box(0.08, 0.3, 0.08, 0.4, 0.22, 0.8, 'dark'),
        K.box(1.0, 0.35, 0.1, 0, 0.55, 1.0, c)];
    }
    function makeSled(name, c) { var n = new B.TransformNode(name, scene); R.buildParts(sledParts(c), n, PAL); return n; }
    // the little hill's own sled (blue), waiting at its bottom; the big hill's red sled is drawn by snow.js
    var ls = CT.FUN_HILLS.little.sled, lw = W(ls[0], ls[1]);
    var littleSled = makeSled('fun_sled_little', 'blue');
    littleSled.position.set(lw.x, 0, lw.z); littleSled.rotation.y = Math.atan2.apply(null, wdir(0.6, -0.8));
    // the sled under me while I ride, and one for each friend on a sled (made only when needed)
    var mySled = makeSled('fun_sled_me', 'sled'); mySled.setEnabled(false);
    var friendSleds = [];

    // little white bits (snow spray, snowball puffs, ice shavings): one mesh, thin instances, a fixed pool
    var bitMat = new B.StandardMaterial('fun_bit', scene); bitMat.diffuseColor = new B.Color3(1, 1, 1); bitMat.emissiveColor = new B.Color3(0.55, 0.6, 0.68); bitMat.specularColor = new B.Color3(0, 0, 0);
    function pool(name, n, mk) {
      var m = mk(); m.name = name; m.material = bitMat; m.isPickable = false; m.alwaysSelectAsActiveMesh = true;
      var buf = new Float32Array(16 * n); m.thinInstanceSetBuffer('matrix', buf, 16, false);
      return { m: m, buf: buf, n: n, dirty: false };
    }
    var ZERO = B.Matrix.Scaling(0, 0, 0), TMP = new B.Matrix();
    function put(P, i, x, y, z, s, ry, sx, sz) {
      if (!s) ZERO.copyToArray(P.buf, i * 16);
      else { B.Matrix.ComposeToRef(new V3(s * (sx || 1), s, s * (sz || 1)), B.Quaternion.RotationYawPitchRoll(ry || 0, 0, 0), new V3(x, y, z), TMP); TMP.copyToArray(P.buf, i * 16); }
      P.dirty = true;
    }
    function flush(P) { if (P.dirty) { P.m.thinInstanceBufferUpdated('matrix'); P.dirty = false; } }
    var BITS = pool('fun_bits', 36, function () { return B.MeshBuilder.CreateSphere('b', { diameter: 1, segments: 3 }, scene); });
    var BALLS = pool('fun_balls', 6, function () { return B.MeshBuilder.CreateSphere('b', { diameter: 0.36, segments: 5 }, scene); });
    var markMat = new B.StandardMaterial('fun_mark', scene); markMat.diffuseColor = new B.Color3(0.86, 0.94, 1); markMat.emissiveColor = new B.Color3(0.45, 0.55, 0.65); markMat.specularColor = new B.Color3(0, 0, 0);
    var MARKS = pool('fun_marks', 30, function () { return B.MeshBuilder.CreateBox('b', { width: 0.06, height: 0.01, depth: 0.55 }, scene); });
    MARKS.m.material = markMat;
    var bits = [], balls = [], marks = 0, i0;
    for (i0 = 0; i0 < BITS.n; i0++) { bits.push({ on: false }); put(BITS, i0, 0, 0, 0, 0); }
    for (i0 = 0; i0 < BALLS.n; i0++) { balls.push({ on: false }); put(BALLS, i0, 0, 0, 0, 0); }
    for (i0 = 0; i0 < MARKS.n; i0++) put(MARKS, i0, 0, 0, 0, 0);
    flush(BITS); flush(BALLS); flush(MARKS);
    var nextBit = 0;
    function bit(x, y, z, vx, vy, vz, size, life) {
      var b = bits[nextBit]; nextBit = (nextBit + 1) % bits.length;
      b.on = true; b.x = x; b.y = y; b.z = z; b.vx = vx; b.vy = vy; b.vz = vz; b.s = size; b.t = 0; b.life = life;
    }
    function puff(x, y, z, big) {
      for (var k = 0; k < (big ? 9 : 6); k++) { var a = k * 2.4; bit(x, y + 0.1, z, Math.cos(a) * (big ? 2.4 : 1.6), 1.6 + (k % 3) * 0.8, Math.sin(a) * (big ? 2.4 : 1.6), big ? 0.34 : 0.26, 0.6); }
    }

    // sounds (tiny, made on the tablet; nothing when there is no sound)
    var ac = null;
    function audio() { try { if (!ac) { var A = G.AudioContext || G.webkitAudioContext; if (A) ac = new A(); } if (ac && ac.resume) ac.resume(); } catch (e) { ac = null; } return ac; }
    function tone(f0, f1, dur, at, vol, type) {
      var a = audio(); if (!a) return;
      try {
        var o = a.createOscillator(), g = a.createGain(), t = a.currentTime + (at || 0);
        o.type = type || 'sine'; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
        g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol || 0.15, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        o.connect(g); g.connect(a.destination); o.start(t); o.stop(t + dur + 0.05);
      } catch (e) { /* no sound */ }
    }
    function poofSound() { tone(320, 110, 0.18, 0, 0.12, 'triangle'); }
    function giggle() { [0, 0.11, 0.22, 0.33].forEach(function (t, k) { tone(700 + k * 90, 900 + k * 90, 0.08, t, 0.08); }); }
    function wheeSound() { tone(440, 990, 0.6, 0, 0.12); }

    // the buttons (left side, under the Clue chip; each shows only where it is useful)
    if (typeof document !== 'undefined' && !document.getElementById('funCss')) {
      var css = document.createElement('style'); css.id = 'funCss';
      css.textContent = '#funBtns { position: absolute; left: calc(12px + var(--sl, 0px)); top: calc(112px + var(--st, 0px)); display: flex; flex-direction: column; gap: 8px; z-index: 6; pointer-events: none; }' +
        '#funBtns button { pointer-events: auto; min-height: 48px; border: 3px solid #fff; border-radius: 24px; background: #4f9bd9; color: #fff; font: bold 17px "Trebuchet MS", sans-serif; padding: 6px 14px; box-shadow: 0 3px 8px rgba(0,0,0,0.25); touch-action: manipulation; text-align: left; }' +
        '#funBtns button.on { background: #e75ea8; } #funBtns button.happy { background: #f2b51e; color: #3d3350; }' +
        '@media (max-height: 460px) { #funBtns { top: calc(104px + var(--st, 0px)); gap: 6px; } #funBtns button { min-height: 42px; font-size: 15px; padding: 4px 12px; } }';
      document.head.appendChild(css);
    }
    var box = null, btn = {};
    function mkBtn(id, fn) {
      var el = document.createElement('button'); el.id = id; el.type = 'button'; el.className = 'hidden';
      el.addEventListener('click', function (ev) { ev.preventDefault(); ev.stopPropagation(); fn(); });
      el.addEventListener('pointerdown', function (ev) { ev.stopPropagation(); });
      box.appendChild(el); return el;
    }
    if (typeof document !== 'undefined') {
      box = document.getElementById('funBtns');
      if (!box) { box = document.createElement('div'); box.id = 'funBtns'; (document.getElementById('hud') || document.body).appendChild(box); }
      btn.sled = mkBtn('funSled', function () { var l = me2l(); var k = CT.funSledNear(l.x, l.z); if (k) startSled(k); });
      btn.spin = mkBtn('funSpin', function () { spin(); });
      btn.throwB = mkBtn('funThrow', function () { throwBall(); });
      btn.tongue = mkBtn('funTongue', function () { tongue(!F.tongue); });
    }
    function show(el, on, text) { if (!el) return; el.classList.toggle('hidden', !on); if (text != null && el.textContent !== text) el.textContent = text; }

    var F = { ride: null, skate: null, spinT: 0, lift: 0, tongue: false, tongueT: 0, grab: null, grabT: 0, flakes: null, flakesUid: null, sprayT: 0, markD: 0, markSide: 1, hits: 0, throws: 0, puffs: 0, caught: 0 };
    F.log = [];
    function emit(e) { if (/^fun_/.test(e.type)) { F.log.push(e); if (F.log.length > 40) F.log.shift(); } opts.emit(e); }
    CT.funSession = function () { return F; };
    function me() { return opts.me(); }
    function me2l() { var m = me(); return L(m.x, m.z); }
    function here() { var m = me(); return !R.isInside() && CT.areaAt(m.x, m.z) === SNOW; }

    // ----- the sled ride -----
    function startSled(hill) {
      if (F.ride || !here() || (CT.vehBusy && CT.vehBusy())) return false;
      F.ride = CT.funSledStart(hill); F.skate = null;
      mySled.setEnabled(true);
      emit({ type: 'fun_sled', what: 'start', hill: hill });
      if (ctx) ctx.say('Up the ' + CT.FUN_HILLS[hill].name + ' we go!');
      return true;
    }
    function endSled() {
      var r = F.ride; if (!r) return;
      F.ride = null; mySled.setEnabled(false);
      var m = me(); m.speed = 0;
      emit({ type: 'move', self: true, x: m.x, z: m.z, yaw: m.yaw, speed: 0 });
      emit({ type: 'fun_sled', what: 'stop', hill: r.hill, top: Math.round(r.top * 10) / 10 });
      if (ctx) ctx.say('That was fun! Again?');
    }
    function followCam(yaw, dt) {
      var cam = opts.input && opts.input.cam; if (!cam) return;
      var want = CT.kitWrap(yaw + Math.PI), d = CT.kitWrap(want - cam.yaw);
      cam.yaw = CT.kitWrap(cam.yaw + d * Math.min(1, dt * 2.2));
    }
    function rideStep(it, dt, m) {
      var r = F.ride, H = CT.FUN_HILLS[r.hill];
      var nw = wdir(H.down[1], -H.down[0]), steer = it ? (it.mx * nw[0] + it.mz * nw[1]) : 0;
      var px = r.x, pz = r.z, ev = CT.funSledStep(r, Math.max(-1, Math.min(1, steer)), dt);
      var w = W(r.x, r.z);
      if (r.phase === 'slide' && r.h <= 0.05 && CT.blocked(opts.world, w.x, w.z, CT.C.RADIUS)) {   // bumped into something on the flat: stop softly
        w = W(px, pz); r.x = px; r.z = pz; r.v = 0; r.phase = 'done'; ev = 'stop';
      }
      var fw = wdir(r.dx, r.dz);
      m.x = w.x; m.z = w.z; m.yaw = Math.atan2(fw[0], fw[1]); m.speed = r.v;
      followCam(m.yaw, dt);
      if (ev === 'whee') { if (ctx) ctx.say('Whee!'); wheeSound(); emit({ type: 'fun_sled', what: 'whee', hill: r.hill }); }
      if (r.phase === 'slide' && r.v > 2.5) {          // snow spray from the back of the sled
        F.sprayT -= dt;
        if (F.sprayT <= 0) { F.sprayT = 0.07; var sx = -Math.sin(m.yaw), sz = -Math.cos(m.yaw), k = Math.random() - 0.5;
          bit(m.x + sx * 1.1 + sz * k, r.h + 0.15, m.z + sz * 1.1 - sx * k, sx * 1.5 + k * 2, 1.4 + Math.random(), sz * 1.5 - k * 2, 0.2 + r.v * 0.012, 0.5); }
      }
      if (ev === 'stop') endSled();
      return true;
    }
    CT.funSled = function (hill) { return startSled(hill); };
    CT.funRide = function () { return F.ride; };

    // ----- skating: glide on the rink -----
    function spin() { if (F.skate || onIce()) { F.spinT = 1.3; emit({ type: 'fun_skate', what: 'spin' }); } }
    function onIce() { var l = me2l(); return here() && CT.funOnRink(l.x, l.z); }
    function skateStep(it, dt, m) {
      var l = L(m.x, m.z), ice = here() && CT.funOnRink(l.x, l.z), near = here() && CT.funOnRink(l.x, l.z, 0.8);
      var S = F.skate, push = Math.hypot(it.mx, it.mz);
      if (!S) {
        if (!ice) return false;
        S = F.skate = { vx: Math.sin(m.yaw) * (m.speed || 0) * 0.8, vz: Math.cos(m.yaw) * (m.speed || 0) * 0.8 };   // she glides in at her walking speed
        emit({ type: 'fun_skate', what: 'on' });
      }
      var sp = Math.hypot(S.vx, S.vz);
      if (!ice && (!near || sp < 0.3 || push > 0.2)) { F.skate = null; F.spinT = 0; emit({ type: 'fun_skate', what: 'off' }); return false; }
      if (ice && push > 0) { S.vx += it.mx * 6 * dt; S.vz += it.mz * 6 * dt; }
      var drag = ice ? 0.45 : 6, k = Math.exp(-drag * dt);
      S.vx *= k; S.vz *= k; sp = Math.hypot(S.vx, S.vz);
      if (sp > 6.5) { S.vx *= 6.5 / sp; S.vz *= 6.5 / sp; sp = 6.5; }
      if (sp < 0.03 && push === 0 && F.spinT <= 0) { m.speed = 0; return true; }
      var n = CT.moveCircle(opts.world, m.x, m.z, S.vx * dt, S.vz * dt, CT.C.RADIUS), moved = Math.hypot(n.x - m.x, n.z - m.z);
      if (moved < sp * dt * 0.5) { S.vx *= 0.3; S.vz *= 0.3; }        // bumped
      m.x = n.x; m.z = n.z; m.speed = moved / Math.max(dt, 0.001);
      if (F.spinT > 0) { F.spinT -= dt; m.yaw = CT.kitWrap(m.yaw + dt * 9.7); }
      else if (sp > 0.3) { var d = CT.kitWrap(Math.atan2(S.vx, S.vz) - m.yaw); m.yaw = CT.kitWrap(m.yaw + d * Math.min(1, dt * 6)); }
      if (ice && moved > 0) {                       // little skate marks, left and right
        F.markD += moved;
        if (F.markD > 0.45) {
          F.markD = 0; F.markSide = -F.markSide;
          var a = Math.atan2(S.vx, S.vz), ox = Math.cos(a) * 0.14 * F.markSide, oz = -Math.sin(a) * 0.14 * F.markSide;
          put(MARKS, marks % MARKS.n, m.x + ox, 0.125, m.z + oz, 1, a); marks++;
          if (sp > 3 && Math.random() < 0.4) bit(m.x, 0.15, m.z, -S.vx * 0.2, 0.8, -S.vz * 0.2, 0.12, 0.35);
        }
      }
      return true;
    }
    CT.funMarks = function () { return marks; };

    // app.js asks every frame (after the vehicles): true = this moved her (no walking this frame)
    CT.funControl = function (it, dt, m) {
      if (F.ride) return rideStep(it, dt, m);
      return skateStep(it || { mx: 0, mz: 0 }, dt, m);
    };

    // ----- snowballs -----
    function throwBall() {
      if (!here() || F.ride) return false;
      var b = null; for (var i = 0; i < balls.length; i++) if (!balls[i].on) { b = balls[i]; break; }
      if (!b) b = balls.reduce(function (a, c) { return c.t > a.t ? c : a; });    // all in the air: reuse the oldest
      var m = me(), fx = Math.sin(m.yaw), fz = Math.cos(m.yaw), y0 = 1.6 + F.lift;
      b.on = true; b.t = 0; b.x = m.x + fx * 0.6; b.y = y0; b.z = m.z + fz * 0.6; b.vx = fx * 9; b.vy = 5.5; b.vz = fz * 9;
      var c = R.charOf && R.charOf('me'); if (c && c.av && c.av.swing) c.av.swing();
      F.throws++; emit({ type: 'fun_throw' });
      return true;
    }
    CT.funThrow = throwBall;
    function ballsStep(dt) {
      var os = opts.others();
      balls.forEach(function (b, i) {
        if (!b.on) return;
        b.t += dt; b.vy -= 14 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
        var l = L(b.x, b.z), g = CT.funHeight(l.x, l.z), hit = null, land = b.y <= g + 0.15 || b.t > 4;
        if (!land && b.y < 3.5 && g < 0.05 && CT.blocked(opts.world, b.x, b.z, 0.15)) land = true;   // a wall, a tree
        for (var s in os) {
          var o = os[s]; if (o.room || o.x == null) continue;
          var fs = CT.funFriendSled(L(o.x, o.z).x, L(o.x, o.z).z, o.speed), oy = fs ? fs.h : 0;
          if (CT.dist(b.x, b.z, o.x, o.z) < 0.8 && b.y > oy && b.y < oy + 2.3) { hit = s; break; }
        }
        if (hit !== null || land) {
          b.on = false; put(BALLS, i, 0, 0, 0, 0);
          puff(b.x, Math.max(b.y, g), b.z, hit !== null); poofSound(); F.puffs++;
          if (hit !== null) { giggle(); F.hits++; emit({ type: 'fun_poof', seat: +hit }); if (R.wave) R.wave(+hit); }
          else emit({ type: 'fun_puff' });
          return;
        }
        put(BALLS, i, b.x, b.y, b.z, 1);
      });
    }

    // ----- catching snowflakes with her tongue -----
    var tongueMesh = B.MeshBuilder.CreateSphere('fun_tongue', { diameter: 0.16, segments: 4 }, scene);
    var tm = new B.StandardMaterial('fun_tongue_m', scene); tm.diffuseColor = new B.Color3(0.95, 0.42, 0.55); tm.specularColor = new B.Color3(0, 0, 0);
    tongueMesh.material = tm; tongueMesh.scaling.set(1, 0.45, 1.2); tongueMesh.isPickable = false; tongueMesh.setEnabled(false);
    // the happy face (drawn here: a yellow circle, two eyes, a big smile) over her head at 10 flakes
    var faceTex = new B.DynamicTexture('fun_face', { width: 128, height: 128 }, scene, false), fg = faceTex.getContext();
    fg.clearRect(0, 0, 128, 128); fg.fillStyle = '#ffd43b'; fg.beginPath(); fg.arc(64, 64, 58, 0, 6.2832); fg.fill(); fg.lineWidth = 6; fg.strokeStyle = '#e0a800'; fg.stroke();
    fg.fillStyle = '#3d3350'; fg.beginPath(); fg.arc(44, 50, 8, 0, 6.2832); fg.fill(); fg.beginPath(); fg.arc(84, 50, 8, 0, 6.2832); fg.fill();
    fg.lineWidth = 8; fg.strokeStyle = '#3d3350'; fg.beginPath(); fg.arc(64, 68, 30, 0.25, Math.PI - 0.25); fg.stroke(); faceTex.update(); faceTex.hasAlpha = true;
    var fm = new B.StandardMaterial('fun_face_m', scene); fm.diffuseTexture = faceTex; fm.emissiveColor = new B.Color3(1, 1, 1); fm.disableLighting = true; fm.useAlphaFromDiffuseTexture = true; fm.backFaceCulling = false;
    var face = B.MeshBuilder.CreatePlane('fun_face', { size: 1.1 }, scene); face.material = fm; face.billboardMode = B.Mesh.BILLBOARDMODE_ALL; face.isPickable = false; face.setEnabled(false);
    var faceT = 0;
    function flakes() {
      var u = opts.uid ? opts.uid() : null;
      if (!F.flakes || F.flakesUid !== u) { F.flakesUid = u; F.flakes = CT.funFlakesLoad(opts.store, u || 'me'); }
      return F.flakes;
    }
    function tongue(on) {
      if (on && !here()) return false;
      F.tongue = !!on; F.tongueT = on ? 14 : 0; F.grab = null;
      emit({ type: 'fun_tongue', on: F.tongue });
      if (on && ctx) ctx.say(fallingSnow() ? 'Tongue out! Catch the falling snowflakes.' : 'Tongue out! Wait for the snow to fall.');
      return true;
    }
    CT.funTongue = tongue;
    function fallingSnow() {   // the Snow Place's own falling snow (or the Christmas snow when it is on): its flakes are caught, none are added
      var list = scene.particleSystems || [];
      for (var i = 0; i < list.length; i++) { var ps = list[i]; if ((ps.name === 'snow_place_snow' || ps.name === 'xmas_snow') && ps.isStarted && ps.isStarted()) return ps; }
      return null;
    }
    function mouth() { var m = me(); return { x: m.x + Math.sin(m.yaw) * 0.38, y: 1.5 + F.lift, z: m.z + Math.cos(m.yaw) * 0.38 }; }
    function flakesStep(dt) {
      var m = me(), on = F.tongue && here();
      if (F.tongue && !here()) tongue(false);
      tongueMesh.setEnabled(on);
      if (on) { var q = mouth(); tongueMesh.position.set(q.x, q.y - 0.04, q.z); tongueMesh.rotation.y = m.yaw; F.tongueT -= dt; if (F.tongueT <= 0) tongue(false); }
      faceT = Math.max(0, faceT - dt); face.setEnabled(faceT > 0 && !R.isInside());
      if (faceT > 0) face.position.set(m.x, 3.4 + F.lift + Math.sin(faceT * 4) * 0.1, m.z);
      if (!on) { F.grab = null; return; }
      var ps = fallingSnow(), parts = ps && ps.particles; if (!parts) return;
      var q2 = mouth();
      // one of the falling flakes drifts down to her (a flake already in the sky: none are added)
      if (F.grab && (parts.indexOf(F.grab.p) < 0 || F.grab.p.age >= F.grab.p.lifeTime)) F.grab = null;
      F.grabT -= dt;
      if (!F.grab && F.grabT <= 0 && parts.length) {
        var p = null; for (var j = 0; j < parts.length && !p; j++) { var c = parts[(j * 7 + Math.floor(Math.random() * parts.length)) % parts.length]; if (c.age < c.lifeTime * 0.6) p = c; }
        if (p) { F.grab = { p: p }; F.grabT = 0.5; p.position.set(q2.x + (Math.random() - 0.5) * 1.2, q2.y + 2.2, q2.z + (Math.random() - 0.5) * 1.2); }
      }
      if (F.grab) {
        var gp = F.grab.p, dx = q2.x - gp.position.x, dy = q2.y - gp.position.y, dz = q2.z - gp.position.z, d = Math.sqrt(dx * dx + dy * dy + dz * dz);
        var sp = 1.7 * (ps.updateSpeed ? 0.016 / ps.updateSpeed : 1) / Math.max(d, 0.001);
        gp.direction.set(dx * sp, dy * sp, dz * sp);
        if (d < 0.3 || gp.position.y < q2.y - 0.05) {
          gp.age = gp.lifeTime; F.grab = null; F.caught++;
          var f = flakes(), happy = CT.funFlakeCaught(f); CT.funFlakesSave(opts.store, F.flakesUid || 'me', f);
          bit(q2.x, q2.y + 0.05, q2.z, 0, 0.8, 0, 0.1, 0.25);
          tone(1200, 1500, 0.08, 0, 0.06);
          emit({ type: 'fun_flake', n: f.n });
          if (happy) { faceT = 4; if (ctx) ctx.say(CT.FUN_HAPPY + ' snowflakes caught today! Yum!'); emit({ type: 'fun_happy' }); }
        }
      }
    }
    CT.funFlakes = function () { return flakes().n; };

    // ----- friends on a sled -----
    var raise = {};
    function friendsStep() {
      raise = {};
      var os = opts.others(), n = 0;
      for (var s in os) {
        var o = os[s]; if (o.room || o.x == null) continue;
        var l = L(o.x, o.z), fs = CT.funFriendSled(l.x, l.z, o.speed); if (!fs) continue;
        if (!friendSleds[n]) friendSleds[n] = makeSled('fun_sled_friend' + n, 'sled');
        var sn = friendSleds[n++]; sn.setEnabled(!R.isInside()); sn.position.set(o.x, fs.h, o.z); sn.rotation.y = o.yaw || 0;
        raise[s] = fs.h;
      }
      for (; n < friendSleds.length; n++) friendSleds[n].setEnabled(false);
    }
    CT.funFriendsOnSleds = function () { return Object.keys(raise).length; };

    // after render.js has put everybody on the ground: lift sledders onto their sleds and the camera with me
    scene.onBeforeRenderObservable.add(function () {
      var r = F.ride, m = me();
      var want = r ? r.h : 0; F.lift = F.lift + (want - F.lift) * 0.35; if (Math.abs(F.lift) < 0.01) F.lift = 0;
      var c = R.charOf && R.charOf('me');
      if (r && c && c.av) {
        c.av.animate(0, { speed: 0, emote: r.phase === 'slide' ? 'cheer' : null, emoteT: 1 });
        c.av.root.position.y = F.lift + 0.32; c.blob.setEnabled(false);
        if (c.tag) c.tag.position.y = 2.87 + F.lift;
        mySled.position.set(m.x, F.lift, m.z); mySled.rotation.y = m.yaw; mySled.rotation.x = r.pitch || 0; mySled.setEnabled(!R.isInside());
      }
      if (F.lift > 0) {
        var cam = scene.activeCamera, t = cam.getTarget(); cam.position.y += F.lift; cam.setTarget(new V3(t.x, t.y + F.lift, t.z));
      }
      for (var s in raise) {
        var o = R.charOf && R.charOf(+s); if (!o || !o.av || !o.av.root.isEnabled()) continue;
        o.av.animate(0, { speed: 0, emote: 'cheer', emoteT: 1 });
        o.av.root.position.y = raise[s] + 0.32; o.blob.setEnabled(false); if (o.tag) o.tag.position.y = 2.87 + raise[s];
      }
    });

    // ----- tap the sled itself (a short tap on the screen, near a sled you stand by) -----
    var cv = opts.canvas || (typeof document !== 'undefined' && document.getElementById('game')), tap = null;
    if (cv && cv.addEventListener) {
      cv.addEventListener('pointerdown', function (e) { tap = { x: e.clientX, y: e.clientY, t: Date.now() }; });
      cv.addEventListener('pointerup', function (e) {
        if (!tap || Date.now() - tap.t > 350 || Math.abs(e.clientX - tap.x) + Math.abs(e.clientY - tap.y) > 12) { tap = null; return; }
        tap = null;
        if (!here() || F.ride) return;
        var pk = scene.pick(e.clientX, e.clientY); if (!pk || !pk.hit || !pk.pickedPoint) return;
        CT.funTapAt(pk.pickedPoint.x, pk.pickedPoint.z);
      });
    }
    CT.funTapAt = function (x, z) {        // a tap on the ground at world (x, z): the sled there, if she stands by it
      var l = L(x, z), k = CT.funSledNear(l.x, l.z), ml = me2l();
      if (k && CT.funSledNear(ml.x, ml.z) === k) return startSled(k);
      return false;
    };

    // ----- every frame -----
    CT.kitOn('tick', function (dt) {
      var m = me(), at = here(), l = L(m.x, m.z);
      if (F.ride && !at && !CT.funInHill(l.x, l.z)) endSled();
      if (F.ride) { m.speed = 0; }                   // drawn sitting still on the sled (friends got the real speed already)
      friendsStep(); ballsStep(dt); flakesStep(dt);
      bits.forEach(function (b, i) {
        if (!b.on) return;
        b.t += dt; if (b.t >= b.life) { b.on = false; put(BITS, i, 0, 0, 0, 0); return; }
        b.vy -= 6 * dt; b.x += b.vx * dt; b.y = Math.max(0.05, b.y + b.vy * dt); b.z += b.vz * dt;
        put(BITS, i, b.x, b.y, b.z, b.s * (1 - b.t / b.life * 0.7));
      });
      flush(BITS); flush(BALLS); flush(MARKS);
      var sledK = at && !F.ride ? CT.funSledNear(l.x, l.z) : null, ice = at && !F.ride && CT.funOnRink(l.x, l.z);
      show(btn.sled, !!sledK, sledK ? '\u{1F6F7} Sled the ' + CT.FUN_HILLS[sledK].name + '!' : null);
      show(btn.spin, ice, '\u{1F300} Spin');
      show(btn.throwB, at && !F.ride, '\u2744\uFE0F Throw');
      var fl = flakes().n;
      show(btn.tongue, at, (F.tongue ? '\u{1F61B} Tongue in \u00B7 ' : '\u{1F61B} Catch snowflakes \u00B7 ') + fl + (fl >= CT.FUN_HAPPY ? ' \u{1F604}' : ''));
      if (btn.tongue) { btn.tongue.classList.toggle('on', F.tongue); btn.tongue.classList.toggle('happy', fl >= CT.FUN_HAPPY && !F.tongue); }
    });
    CT.kitOn('reset', function () {
      if (F.ride) { F.ride = null; mySled.setEnabled(false); }
      F.skate = null; F.spinT = 0; F.tongue = false; F.grab = null; faceT = 0;
      balls.forEach(function (b, i) { b.on = false; put(BALLS, i, 0, 0, 0, 0); }); flush(BALLS);
      ['sled', 'spin', 'throwB', 'tongue'].forEach(function (k) { show(btn[k], false); });
    });
  });

  if (typeof module !== 'undefined' && module.exports) module.exports = CT;
})(typeof globalThis !== 'undefined' ? globalThis : this);
