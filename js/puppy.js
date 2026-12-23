/* Cutesy Town - puppy.js (a puppy of her own: a little black-and-white terrier that follows her around town)
   What it holds:
     1. DATA: the names to pick from (tap, never typed), the collar colors, three black-and-white coats, the record kept on
        this tablet (one per player: cutesy_town_puppy_<uid>), and the tiny code friends see on the end of her look string.
     2. on the page (placekit's attach / every frame hooks, so app.js needs no new lines for it):
        a. adopt: the first time she comes to Your House, a puppy runs up and asks for a name and a collar color.
        b. follow: it trots at her heels (the town's own walls keep it out of buildings), sits when she stops, hops into the
           trolley, the camper or the buggy with her, and catches up if it is left far behind.
        c. tricks: the paw button opens Sit, Spin, Roll over, Fetch (a ball flies, it brings it back), Beg; and Treat
           (once a day). Hearts and a happy bark.
        d. care: tap it to pet it. In her own house it has a water bowl and a dog bed: it has a drink, then naps.
        e. friends: friends' tablets read her puppy (coat, collar, name) from the end of her look string and draw it at
           her heels. If the database ever says no to that string, the puppy stays on her own tablet only.
   No credits, no new database place, no typing. Original art: simple boxes. Section 1 loads in Node for the checks. */
(function (G) {
  'use strict';
  var CT = G.CT = G.CT || (typeof require === 'function' ? require('./core.js') : {});

  // ---------- 1. data ----------
  CT.PUP_NAMES = ['Biscuit', 'Pepper', 'Patches', 'Domino', 'Pip', 'Waffles', 'Jellybean', 'Sprinkles', 'Noodle', 'Button', 'Muffin', 'Bean'];
  CT.PUP_COLLARS = [
    { id: 'red', name: 'Red', face: '\u2764\uFE0F', c: '#e0434b' }, { id: 'pink', name: 'Pink', face: '\u{1F497}', c: '#f27bb5' },
    { id: 'purple', name: 'Purple', face: '\u{1F49C}', c: '#8b5cf6' }, { id: 'blue', name: 'Blue', face: '\u{1F499}', c: '#3b82f6' },
    { id: 'green', name: 'Green', face: '\u{1F49A}', c: '#34b36b' }, { id: 'yellow', name: 'Yellow', face: '\u{1F49B}', c: '#f2c12e' }
  ];
  // three black-and-white coats: which parts are black (b) and which white (w)
  CT.PUP_COATS = [
    { id: 'patches', name: 'White with black patches', body: 'w', saddle: 'b', head: 'w', eye: 'b', ears: 'b', legs: 'w', tail: 'b', snout: 'w' },
    { id: 'tuxedo', name: 'Black with a white bib', body: 'b', saddle: 'b', head: 'b', eye: 'b', ears: 'b', legs: 'w', tail: 'b', snout: 'w' },
    { id: 'blackhead', name: 'White with a black head', body: 'w', saddle: 'w', head: 'b', eye: 'b', ears: 'b', legs: 'w', tail: 'w', snout: 'w' }
  ];
  CT.PUP_TRICKS = [
    { id: 'sit', face: '\u{1FA91}', word: 'Sit' }, { id: 'spin', face: '\u{1F300}', word: 'Spin' }, { id: 'roll', face: '\u{1F504}', word: 'Roll over' },
    { id: 'fetch', face: '\u26BE', word: 'Fetch' }, { id: 'beg', face: '\u{1F64F}', word: 'Beg' }
  ];
  CT.PUP_KEY = 'cutesy_town_puppy_';
  CT.pupDay = function (t) { var d = new Date(t || Date.now()); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); };   // this tablet's own day
  function idx(v, n) { v = Math.floor(+v); return v >= 0 && v < n ? v : -1; }
  // the record: { v: 1, n: name number, c: collar number, k: coat number, treat: day of the last treat }
  CT.pupClean = function (r) {
    if (!r || typeof r !== 'object') return null;
    var n = idx(r.n, CT.PUP_NAMES.length), c = idx(r.c, CT.PUP_COLLARS.length), k = idx(r.k, CT.PUP_COATS.length);
    if (n < 0 || c < 0 || k < 0) return null;
    return { v: 1, n: n, c: c, k: k, treat: typeof r.treat === 'string' ? r.treat.slice(0, 12) : '' };
  };
  CT.pupLoad = function (store, uid) { try { return CT.pupClean(JSON.parse(store.getItem(CT.PUP_KEY + (uid || 'me')) || 'null')); } catch (e) { return null; } };
  CT.pupSave = function (store, uid, rec) { try { store.setItem(CT.PUP_KEY + (uid || 'me'), JSON.stringify(rec)); } catch (e) { /* private mode */ } };
  // friends see it as a short code on the END of the look string: "|P" + name (base 36) + collar + coat, e.g. "|Pa31".
  // Older pages read only the look's own parts and never see it.
  CT.pupPack = function (rec) { rec = CT.pupClean(rec); return rec ? '|P' + rec.n.toString(36) + rec.c + rec.k : ''; };
  CT.pupUnpack = function (l) {
    var m = /\|P([0-9a-z])([0-9])([0-9])$/.exec(String(l || ''));
    return m ? CT.pupClean({ n: parseInt(m[1], 36), c: +m[2], k: +m[3] }) : null;
  };
  CT.pupName = function (rec) { return rec ? CT.PUP_NAMES[rec.n] : ''; };
  CT.pupTreatReady = function (rec, now) { return !!rec && rec.treat !== CT.pupDay(now); };
  // where the bed and the bowl stand in her house (room coordinates: right of the front door, out of the doorway)
  CT.PUP_BED = { x: -4.9, z: 3.9 };
  CT.PUP_BOWL = { x: -3.3, z: 4.9 };

  if (typeof document === 'undefined' || !CT.kitOn) { if (typeof module !== 'undefined' && module.exports) module.exports = CT; return; }

  // ---------- 2. on the page ----------
  var S = CT.pupSession = { rec: null, uid: null, me: null, stray: null, friends: {}, state: 'none', trick: null, share: true, sent: '', petN: 0, hearts: [], barks: 0 };
  var opts = null, ctx = null, B = null, scene = null, mats = {}, ball = null, bed = null, bowl = null, btn = null;

  function col(hex) {
    if (mats[hex]) return mats[hex];
    var m = new B.StandardMaterial('pup_' + hex, scene); m.diffuseColor = B.Color3.FromHexString(hex); m.specularColor = new B.Color3(0, 0, 0); m.freeze();
    return (mats[hex] = m);
  }
  var HIP_Y = 0.3, HIP_Z = -0.2, WHITE = '#f6f3ee', BLACK = '#26242a', PINK = '#f49ab0', NOSE = '#1a1a1e';
  // one mesh out of a few colored boxes (vertex colors), so a puppy is only a handful of meshes
  function boxes(name, list, parent) {
    var parts = list.map(function (q) {
      var c = B.Color4.FromHexString(q[6] + 'ff'), fc = [c, c, c, c, c, c];
      var m = B.MeshBuilder.CreateBox('pp', { width: q[0], height: q[1], depth: q[2], faceColors: fc }, scene);
      m.position.set(q[3], q[4], q[5]); if (q[7]) m.rotation.x = q[7]; if (q[8]) m.rotation.z = q[8];
      m.bakeCurrentTransformIntoVertices(); return m;
    });
    var m = parts.length > 1 ? B.Mesh.MergeMeshes(parts, true, true) : parts[0];
    m.name = name; m.material = col('#ffffff'); m.isPickable = false; m.parent = parent;
    return m;
  }
  function makePup(rec, tagName) {
    var k = CT.PUP_COATS[rec.k], C = function (w) { return w === 'b' ? BLACK : WHITE; }, collar = CT.PUP_COLLARS[rec.c].c;
    // the hip node turns at her back hips (for sitting and begging); everything but the back legs hangs from it
    var root = new B.TransformNode('puppy', scene), hipP = new B.TransformNode('pup_hip', scene), hip = new B.TransformNode('pup_hipin', scene);
    hipP.parent = root; hipP.position.set(0, HIP_Y, HIP_Z); hip.parent = hipP; hip.position.set(0, -HIP_Y, -HIP_Z);
    // the body (the hip node tips it for sitting and begging): wiry terrier, a squarish body, a beard and eyebrows
    var body = boxes('pup_body', [
      [0.3, 0.26, 0.5, 0, 0.38, 0, C(k.body)], [0.31, 0.08, 0.32, 0, 0.5, -0.04, C(k.saddle)],
      [0.24, 0.2, 0.12, 0, 0.35, 0.22, WHITE],                                   // the bib
      [0.32, 0.05, 0.13, 0, 0.53, 0.25, collar], [0.06, 0.06, 0.03, 0, 0.45, 0.32, '#f2c12e']   // the collar and its tag
    ], hip);
    var head = new B.TransformNode('pup_headpivot', scene); head.parent = hip; head.position.set(0, 0.55, 0.27);
    boxes('pup_head', [
      [0.26, 0.24, 0.24, 0, 0.1, 0.04, C(k.head)], [0.16, 0.12, 0.16, 0, 0.03, 0.22, C(k.snout)],
      [0.14, 0.08, 0.06, 0, -0.04, 0.27, WHITE],                                 // the beard
      [0.06, 0.05, 0.04, 0, 0.08, 0.31, NOSE], [0.05, 0.03, 0.03, 0, -0.01, 0.31, PINK],
      [0.05, 0.05, 0.02, 0.07, 0.15, 0.17, NOSE], [0.05, 0.05, 0.02, -0.07, 0.15, 0.17, NOSE],
      [0.1, 0.1, 0.02, 0.07, 0.15, 0.162, C(k.eye)],                             // a patch round one eye
      [0.07, 0.025, 0.03, 0.07, 0.21, 0.165, WHITE], [0.07, 0.025, 0.03, -0.07, 0.21, 0.165, WHITE],   // eyebrows
      [0.08, 0.1, 0.04, 0.12, 0.25, 0.0, C(k.ears), 0, -0.5], [0.08, 0.1, 0.04, -0.12, 0.25, 0.0, C(k.ears), 0, 0.5]   // folded ears
    ], head);
    var legs = [[0.1, 0.2], [-0.1, 0.2], [0.1, -0.18], [-0.1, -0.18]].map(function (p, i) {
      var piv = new B.TransformNode('pup_legpivot', scene); piv.parent = i < 2 ? hip : root; piv.position.set(p[0], 0.3, p[1]);
      boxes('pup_leg', [[0.08, 0.28, 0.08, 0, -0.14, 0, C(k.legs)], [0.09, 0.05, 0.11, 0, -0.27, 0.02, WHITE]], piv);
      return piv;
    });
    var tailP = new B.TransformNode('pup_tailpivot', scene); tailP.parent = hip; tailP.position.set(0, 0.48, -0.25);
    boxes('pup_tail', [[0.06, 0.2, 0.06, 0, 0.09, -0.02, C(k.tail), -0.4]], tailP);
    var blob = B.MeshBuilder.CreateDisc('pup_blob', { radius: 0.32, tessellation: 12 }, scene);
    var bm = mats.blob || (mats.blob = new B.StandardMaterial('pup_blobm', scene)); bm.diffuseColor = new B.Color3(0, 0, 0); bm.specularColor = new B.Color3(0, 0, 0); bm.alpha = 0.2; bm.disableLighting = true;
    blob.rotation.x = Math.PI / 2; blob.material = bm; blob.isPickable = false; blob.parent = root; blob.position.y = 0.03;
    var p = { rec: rec, root: root, hip: hipP, head: head, legs: legs, tail: tailP, x: 0, z: 0, y: 0, yaw: 0, speed: 0, ph: 0, wag: 1, sitT: 0, pose: 'stand', room: false };
    if (tagName) p.tag = nameTag(tagName, collar);
    return p;
  }
  function nameTag(name, collar) {
    var tex = new B.DynamicTexture('pup_tag', { width: 256, height: 64 }, scene, false); tex.hasAlpha = true;
    var g = tex.getContext(); g.clearRect(0, 0, 256, 64);
    g.font = 'bold 34px "Trebuchet MS", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    var tw = Math.min(250, g.measureText(name).width + 30);
    g.fillStyle = collar; g.fillRect((256 - tw) / 2, 8, tw, 48); g.fillStyle = '#ffffff'; g.fillText(name, 128, 33); tex.update();
    var tm = new B.StandardMaterial('pup_tagm', scene); tm.diffuseTexture = tex; tm.emissiveColor = new B.Color3(1, 1, 1); tm.disableLighting = true; tm.useAlphaFromDiffuseTexture = true; tm.backFaceCulling = false;
    var tag = B.MeshBuilder.CreatePlane('pup_tagp', { width: 1.1, height: 0.28 }, scene);
    tag.material = tm; tag.billboardMode = B.Mesh.BILLBOARDMODE_ALL; tag.isPickable = false; tag.renderingGroupId = 1;
    return tag;
  }
  function dropPup(p) { if (!p) return; p.root.dispose(false, false); if (p.tag) { p.tag.material.diffuseTexture.dispose(); p.tag.material.dispose(); p.tag.dispose(); } }
  function show(p, on) { p.root.setEnabled(on); if (p.tag) p.tag.setEnabled(on); }

  // poses: stand / walk (legs swing), sit, beg, lie (nap), with tricks on top (spin, roll)
  function pose(p, dt) {
    var moving = p.speed > 0.3;
    p.ph += dt * (moving ? Math.min(16, 5 + p.speed * 2.2) : 0);
    var sw = moving ? Math.sin(p.ph) * 0.6 : 0, want = p.pose;
    var hipX = 0, hipY = 0, front = 0, back = 0, headX = 0;
    if (want === 'sit') { hipX = -0.55; hipY = -0.08; back = 1.3; front = 0.15; headX = 0.45; }
    else if (want === 'beg') { hipX = -1.05; hipY = -0.02; back = 1.3; front = -1.3; headX = 0.7; }
    else if (want === 'lie') { hipY = -0.22; front = -1.45; back = 1.45; headX = 0.25; }
    p.hip.rotation.x += (hipX - p.hip.rotation.x) * Math.min(1, dt * 10);
    p.hip.position.y += (HIP_Y + hipY - p.hip.position.y) * Math.min(1, dt * 10);
    p.head.rotation.x = headX + (want === 'lie' ? 0 : Math.sin(p.ph * 0.5) * 0.05);
    p.legs[0].rotation.x = front + sw; p.legs[1].rotation.x = front - sw;
    p.legs[2].rotation.x = (want === 'stand' || want === 'walk' ? 0 : back) - sw; p.legs[3].rotation.x = (want === 'stand' || want === 'walk' ? 0 : back) + sw;
    if (want === 'lie') { p.legs[2].position.y = 0.3; p.legs[3].position.y = 0.3; }
    p.tail.rotation.z = want === 'lie' ? 0 : Math.sin(G.performance.now() / 1000 * 12 * p.wag) * 0.6;
    p.root.position.set(p.x, p.y, p.z); p.root.rotation.y = p.yaw;
    if (p.tag) p.tag.position.set(p.x, p.y + (want === 'lie' ? 0.6 : 0.95), p.z);
  }
  function ang(a) { return CT.kitWrap(a); }
  // trot toward (tx, tz); the town's walls keep it out of buildings. Returns how far it still is.
  function trot(p, tx, tz, dt, fast) {
    var dx = tx - p.x, dz = tz - p.z, d = Math.hypot(dx, dz);
    if (d < 0.08) { p.speed = 0; return d; }
    var sp = Math.min(fast || 12, Math.max(1.5, d * 3.2)), st = Math.min(d, sp * dt);
    var n = opts.world ? CT.moveCircle(opts.world, p.x, p.z, dx / d * st, dz / d * st, 0.22) : { x: p.x + dx / d * st, z: p.z + dz / d * st };
    p.speed = Math.hypot(n.x - p.x, n.z - p.z) / Math.max(dt, 0.001);
    if (p.speed < 0.2 && d > 1.2) { p.stuck = (p.stuck || 0) + dt; } else p.stuck = 0;
    p.x = n.x; p.z = n.z;
    var dy = ang(Math.atan2(dx, dz) - p.yaw); p.yaw = ang(p.yaw + dy * Math.min(1, dt * 10));
    return d;
  }
  function roomOf(x, z) { var r = CT.roomAt ? CT.roomAt(x, z) : null; return r ? r.id : false; }
  // at someone's heels: a little behind and to the side
  function heel(x, z, yaw) { return { x: x - Math.sin(yaw) * 0.9 + Math.cos(yaw) * 0.55, z: z - Math.cos(yaw) * 0.9 - Math.sin(yaw) * 0.55 }; }
  function follow(p, who, dt) {
    var h = heel(who.x, who.z, who.yaw || 0), d = Math.hypot(h.x - p.x, h.z - p.z);
    if (d > 14 || (p.stuck > 1.5) || roomOf(p.x, p.z) !== roomOf(who.x, who.z)) { p.x = h.x; p.z = h.z; p.yaw = who.yaw || 0; p.stuck = 0; d = 0; }   // left far behind, or through a door: catches up
    if (d > 0.35) { trot(p, h.x, h.z, dt); p.pose = 'walk'; p.sitT = 0; }
    else { p.speed = 0; p.sitT += dt; var dy = ang(Math.atan2(who.x - p.x, who.z - p.z) - p.yaw); p.yaw = ang(p.yaw + dy * Math.min(1, dt * 6)); p.pose = p.sitT > 0.6 && !(who.speed > 0.3) ? 'sit' : 'stand'; }
  }
  // in a vehicle: it hops on beside her, or hides with her inside the camper
  function ridePup(p, char) {
    var r = char && char.av && char.av.root;
    if (!r || !r.isEnabled()) { show(p, false); return false; }
    var yw = r.rotation.y; p.x = r.position.x + Math.cos(yw) * 0.45; p.z = r.position.z - Math.sin(yw) * 0.45; p.yaw = yw; p.y = r.position.y + 0.2;
    p.speed = 0; p.pose = 'sit'; return true;
  }

  // ---------- hearts, the bark, the ball, the bed and the bowl ----------
  function heart() {
    var a = B.MeshBuilder.CreateSphere('h', { diameter: 0.12, segments: 4 }, scene), b = B.MeshBuilder.CreateSphere('h', { diameter: 0.12, segments: 4 }, scene);
    var c = B.MeshBuilder.CreateBox('h', { size: 0.12 }, scene);
    a.position.set(-0.04, 0.03, 0); b.position.set(0.04, 0.03, 0); c.rotation.z = Math.PI / 4; c.position.y = -0.02;
    [a, b, c].forEach(function (m) { m.bakeCurrentTransformIntoVertices(); });
    var m = B.Mesh.MergeMeshes([a, b, c], true); m.name = 'pup_heart'; m.material = col('#f2558f'); m.isPickable = false;
    m.billboardMode = B.Mesh.BILLBOARDMODE_Y;
    return m;
  }
  function hearts(p, n) {
    for (var i = 0; i < (n || 3); i++) {
      var h = heart(); h.position.set(p.x + (Math.random() - 0.5) * 0.4, p.y + 0.8 + i * 0.12, p.z + (Math.random() - 0.5) * 0.4);
      S.hearts.push({ m: h, t: 1.4 + i * 0.25 });
    }
  }
  var audio = null;
  function bark(happy) {
    S.barks++;
    try {
      var AC = G.AudioContext || G.webkitAudioContext; if (!AC || CT.kitQuiet) return;
      audio = audio || new AC(); var t = audio.currentTime;
      [0, happy ? 0.16 : 99].forEach(function (d) {
        if (d > 5) return;
        var o = audio.createOscillator(), g = audio.createGain(); o.type = 'square';
        o.frequency.setValueAtTime(820, t + d); o.frequency.exponentialRampToValueAtTime(380, t + d + 0.11);
        g.gain.setValueAtTime(0.0001, t + d); g.gain.exponentialRampToValueAtTime(0.12, t + d + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, t + d + 0.13);
        o.connect(g); g.connect(audio.destination); o.start(t + d); o.stop(t + d + 0.15);
      });
    } catch (e) { /* no sound here */ }
  }
  function makeHome() {
    var r = CT.ROOMS.house, bx = r.cx + CT.PUP_BED.x, bz = r.cz + CT.PUP_BED.z;
    var cush = B.MeshBuilder.CreateCylinder('pup_bed', { height: 0.14, diameter: 1.1, tessellation: 16 }, scene); cush.scaling.z = 0.8; cush.position.set(bx, 0.07, bz); cush.material = col('#b38be0');
    var pad = B.MeshBuilder.CreateCylinder('pup_bedpad', { height: 0.06, diameter: 0.85, tessellation: 16 }, scene); pad.scaling.z = 0.75; pad.position.set(bx, 0.16, bz); pad.material = col('#f6d9ec');
    var rim = B.MeshBuilder.CreateTorus('pup_bedrim', { diameter: 0.98, thickness: 0.18, tessellation: 18 }, scene); rim.scaling.z = 0.8; rim.position.set(bx, 0.2, bz); rim.material = col('#9a72d0');
    var wx = r.cx + CT.PUP_BOWL.x, wz = r.cz + CT.PUP_BOWL.z;
    var bw = B.MeshBuilder.CreateCylinder('pup_bowl', { height: 0.12, diameterTop: 0.42, diameterBottom: 0.32, tessellation: 14 }, scene); bw.position.set(wx, 0.06, wz); bw.material = col('#3b82f6');
    var wt = B.MeshBuilder.CreateCylinder('pup_water', { height: 0.02, diameter: 0.34, tessellation: 14 }, scene); wt.position.set(wx, 0.115, wz); wt.material = col('#bfe3f7');
    bed = [cush, pad, rim]; bowl = [bw, wt];
    bed.concat(bowl).forEach(function (m) { m.isPickable = false; m.setEnabled(false); });
  }
  function myHouse() { return opts.R.isInside() === 'house_in' && CT.homeShown && CT.homeShown.mine; }

  // ---------- adopting ----------
  function rand(n) { return Math.floor(Math.random() * n); }
  function strayStart() {
    var k = rand(CT.PUP_COATS.length), w = CT.kitWorld('house', 4.5, 9);
    S.stray = makePup({ n: 0, c: 0, k: k }, null); S.stray.coat = k; S.stray.x = w.x; S.stray.z = w.z; S.stray.yaw = CT.placeById('house').face;
    S.state = 'stray';
  }
  function adoptAsk() {
    S.state = 'naming';
    CT.NPC_NAMES.puppy = 'A puppy!';
    var names = CT.PUP_NAMES.map(function (n, i) { return { id: String(i), face: '\u{1F436}', word: n }; });
    bark(true); hearts(S.stray, 2);
    ctx.talk('puppy', 'Woof woof! A little puppy ran up to you. It wants to be YOUR puppy! What is its name?', names, function (id) {
      var n = +id; S.state = 'collar';
      CT.NPC_NAMES.puppy = CT.PUP_NAMES[n];
      ctx.talk('puppy', CT.PUP_NAMES[n] + '! What color collar?', CT.PUP_COLLARS.map(function (c, i) { return { id: String(i), face: c.face, word: c.name }; }), function (cid) {
        adopt({ n: n, c: +cid, k: S.stray.coat });
      });
    });
  }
  function adopt(rec) {
    rec = CT.pupClean(rec); if (!rec) return;
    var at = S.stray || { x: opts.me().x, z: opts.me().z, yaw: 0 };
    S.rec = rec; CT.pupSave(opts.store, S.uid, rec);
    dropPup(S.stray); S.stray = null;
    S.me = makePup(rec, CT.pupName(rec)); S.me.x = at.x; S.me.z = at.z; S.me.yaw = at.yaw;
    S.state = 'follow'; S.sent = ''; bark(true); hearts(S.me, 4);
    CT.NPC_NAMES.puppy = CT.pupName(rec);
    ctx.talk('puppy', CT.pupName(rec) + ' loves you! ' + CT.pupName(rec) + ' will follow you everywhere. Tap the paw for tricks.', null, null);
    setTimeout(function () { ctx.hush('puppy'); }, 6000);
    paw();
  }

  // ---------- tricks and care ----------
  CT.pupDo = function (id) {
    var p = S.me; if (!p || S.state === 'none') return false;
    if (id === 'treat') {
      if (!CT.pupTreatReady(S.rec)) { ctx.say(CT.pupName(S.rec) + ' already had a treat today. More tomorrow!'); return false; }
      S.rec.treat = CT.pupDay(); CT.pupSave(opts.store, S.uid, S.rec);
      S.trick = { id: 'treat', t: 0, len: 1.6 }; bark(true); hearts(p, 5); ctx.say('Yum! ' + CT.pupName(S.rec) + ' loves the treat.');
      return true;
    }
    if (!CT.PUP_TRICKS.some(function (t) { return t.id === id; })) return false;
    var len = { sit: 1.8, spin: 1.0, roll: 1.4, beg: 2.0, fetch: 9 }[id];
    S.trick = { id: id, t: 0, len: len, yaw0: p.yaw };
    if (id === 'fetch') {
      var m = opts.me(), yaw = m.yaw, to = opts.world ? CT.moveCircle(opts.world, m.x, m.z, Math.sin(yaw) * 6, Math.cos(yaw) * 6, 0.2) : { x: m.x + Math.sin(yaw) * 6, z: m.z + Math.cos(yaw) * 6 };
      S.trick.from = { x: m.x, z: m.z }; S.trick.to = to; S.trick.phase = 'fly';
      if (!ball) { ball = B.MeshBuilder.CreateSphere('pup_ball', { diameter: 0.18, segments: 6 }, scene); ball.material = col('#f27bb5'); ball.isPickable = false; }
      ball.setEnabled(true); ball.position.set(m.x, 1.1, m.z);
    }
    return true;
  };
  function trickStep(p, dt) {
    var T = S.trick; T.t += dt;
    var f = Math.min(1, T.t / T.len), me = opts.me();
    p.speed = 0; p.wag = 2;
    if (T.id === 'sit') p.pose = 'sit';
    else if (T.id === 'beg') p.pose = T.t > 0.3 ? 'beg' : 'sit';
    else if (T.id === 'spin') { p.pose = 'stand'; p.yaw = ang(T.yaw0 + f * Math.PI * 2); }
    else if (T.id === 'roll') { p.pose = 'lie'; p.root.rotation.z = f * Math.PI * 2; p.y = Math.sin(f * Math.PI) * 0.12; }
    else if (T.id === 'treat') { p.pose = 'stand'; p.y = Math.abs(Math.sin(T.t * 7)) * 0.18; }
    else if (T.id === 'fetch') {
      if (T.phase === 'fly') {
        var a = Math.min(1, T.t / 0.8); ball.position.set(T.from.x + (T.to.x - T.from.x) * a, 1.1 + Math.sin(a * Math.PI) * 1.6 - a * 1.0, T.from.z + (T.to.z - T.from.z) * a);
        trot(p, T.to.x, T.to.z, dt, 7); p.pose = 'walk';
        if (a >= 1) T.phase = 'run';
      } else if (T.phase === 'run') {
        p.pose = 'walk'; if (trot(p, T.to.x, T.to.z, dt, 7) < 0.3 || T.t > 5) { T.phase = 'back'; bark(false); }
      } else if (T.phase === 'back') {
        p.pose = 'walk'; var h = heel(me.x, me.z, me.yaw);
        if (trot(p, h.x, h.z, dt, 7) < 0.4 || T.t > 8.5) { T.phase = 'drop'; T.t = T.len - 0.8; }
      } else { p.pose = 'sit'; p.speed = 0; }
      if (T.phase !== 'fly') { var hy = p.yaw; ball.position.set(p.x + Math.sin(hy) * 0.5, p.y + 0.5, p.z + Math.cos(hy) * 0.5); }
      if (T.phase === 'drop') ball.position.y = 0.09;
    }
    if (T.t >= T.len) {
      p.root.rotation.z = 0; p.y = 0; p.wag = 1;
      if (T.id === 'fetch' && ball) ball.setEnabled(false);
      if (T.id !== 'treat') { hearts(p, 3); bark(true); }
      S.trick = null; S.lastTrick = T.id; p.sitT = 0;
    }
  }
  CT.pupPet = function () {
    var p = S.me; if (!p) return false;
    S.petN++; p.wag = 2.5; setTimeout(function () { if (S.me) S.me.wag = 1; }, 1500);
    hearts(p, S.state === 'nap' ? 1 : 3); if (S.state !== 'nap') bark(true);
    return true;
  };
  function paw() {
    if (!btn) {
      btn = document.createElement('button'); btn.id = 'pawBtn'; btn.type = 'button'; btn.className = 'hidden'; btn.setAttribute('aria-label', 'Puppy tricks');
      btn.textContent = '\u{1F43E}';
      btn.style.cssText = 'position:absolute;left:calc(16px + var(--sl, 0px));bottom:calc(18px + var(--sb, 0px));width:64px;height:64px;border-radius:50%;border:3px solid #fff;background:rgba(255,255,255,0.75);font-size:32px;z-index:6;box-shadow:0 3px 8px rgba(0,0,0,0.25);touch-action:none;';
      btn.addEventListener('pointerdown', function (ev) { ev.stopPropagation(); });
      btn.addEventListener('click', function (ev) { ev.preventDefault(); ev.stopPropagation(); CT.pupMenu(); });
      (document.getElementById('hud') || document.body).appendChild(btn);
    }
    return btn;
  }
  CT.pupMenu = function () {
    if (!S.me || !S.rec) return;
    var ch = CT.PUP_TRICKS.slice();
    if (CT.pupTreatReady(S.rec)) ch = ch.concat([{ id: 'treat', face: '\u{1F9B4}', word: 'Treat' }]);
    CT.NPC_NAMES.puppy = CT.pupName(S.rec);
    if (S.state === 'nap') { ctx.talk('puppy', CT.pupName(S.rec) + ' is napping in the dog bed. Shh! Tap ' + CT.pupName(S.rec) + ' to pet.', null, null); setTimeout(function () { ctx.hush('puppy'); }, 4000); return; }
    ctx.talk('puppy', 'Woof! What should ' + CT.pupName(S.rec) + ' do?', ch, function (id) { CT.pupDo(id); });
  };
  // a tap on the puppy (not a drag): pet it
  function onTap(x, y) {
    var p = S.me; if (!p || !p.root.isEnabled() || !opts.R.screenXY) return false;
    var s = opts.R.screenXY(p.x, p.y + 0.35, p.z), W = G.innerWidth, H = G.innerHeight;
    if (!s.front) return false;
    var dx = s.x * W - x, dy = s.y * H - y, near = Math.max(44, 140 / Math.max(1, Math.hypot(p.x - opts.me().x, p.z - opts.me().z) * 0.5 + 1));
    if (dx * dx + dy * dy > near * near) return false;
    return CT.pupPet();
  }
  CT.pupScreen = function () { var p = S.me, s = opts.R.screenXY(p.x, p.y + 0.35, p.z); return { x: s.x * G.innerWidth, y: s.y * G.innerHeight, front: s.front }; };

  // ---------- friends' puppies (from the end of their look string) ----------
  function friendSet(seat, l) {
    var rec = CT.pupUnpack(l), f = S.friends[seat];
    if (f && (!rec || JSON.stringify(f.rec) !== JSON.stringify(rec))) { dropPup(f); delete S.friends[seat]; f = null; }
    if (rec && !f) { S.friends[seat] = makePup(rec, CT.pupName(rec)); S.friends[seat].fresh = true; }
  }
  CT.seatLook = function (look) { return CT.packLook(look) + (S.share && S.rec ? CT.pupPack(S.rec) : ''); };
  function sendLook() {
    var seat = opts.seat ? opts.seat() : -1, db = opts.db ? opts.db() : null;
    if (!S.rec || seat < 0 || !db || !ctx.card || !S.share) return;
    var key = seat + CT.pupPack(S.rec) + CT.packLook(ctx.card.look);
    if (key === S.sent) return;
    S.sent = key;
    Promise.resolve(db.ref(CT.SEAT_PATH + '/' + seat + '/l').set(CT.seatLook(ctx.card.look))).catch(function () {
      S.share = false;   // the database said no: the puppy stays on this tablet only (her look as before)
      if (G.console) console.warn('puppy: friends cannot see the puppy (the database said no); it stays on this tablet');
    });
  }

  // ---------- attach and every frame ----------
  CT.kitOn('attach', function (o, c) {
    opts = o; ctx = c; B = G.BABYLON; scene = o.R.scene;
    CT.NPC_NAMES = CT.NPC_NAMES || {};
    makeHome(); paw();
    if (o.bus) {
      o.bus.on('join', function (e) { friendSet(e.seat, e.l); });
      o.bus.on('restyle', function (e) { friendSet(e.seat, e.l); });
      o.bus.on('leave', function (e) { friendSet(e.seat, null); });
      o.bus.on('reseated', function () { S.sent = ''; });
    }
    var cv = document.getElementById('game'), down = null;
    if (cv) {
      cv.addEventListener('pointerdown', function (ev) { down = { x: ev.clientX, y: ev.clientY, t: Date.now() }; });
      cv.addEventListener('pointerup', function (ev) {
        if (!down) return; var d = down; down = null;
        if (Math.hypot(ev.clientX - d.x, ev.clientY - d.y) < 14 && Date.now() - d.t < 600 && o.playing()) onTap(ev.clientX, ev.clientY);
      });
    }
  });
  CT.kitOn('reset', function () { for (var k in S.friends) dropPup(S.friends[k]); S.friends = {}; S.sent = ''; });
  CT.kitOn('tick', function (dt) {
    if (!opts) return;
    var uid = opts.uid ? opts.uid() : null;
    if (uid !== S.uid) {   // a new player on this tablet: her own puppy (or none yet)
      S.uid = uid; dropPup(S.me); S.me = null; dropPup(S.stray); S.stray = null; S.trick = null;
      S.rec = uid ? CT.pupLoad(opts.store, uid) : null; S.state = 'none'; S.sent = '';
      if (S.rec) { var m0 = opts.me(), h0 = heel(m0.x, m0.z, m0.yaw); S.me = makePup(S.rec, CT.pupName(S.rec)); S.me.x = h0.x; S.me.z = h0.z; S.me.yaw = m0.yaw; S.state = 'follow'; }
    }
    var me = opts.me(), inside = opts.R.isInside(), home = myHouse();
    if (btn) btn.classList.toggle('hidden', !S.me || !opts.playing());
    if (btn) btn.style.display = btn.classList.contains('hidden') ? 'none' : '';
    if (bed) bed.concat(bowl).forEach(function (m) { m.setEnabled(home && !!S.rec); });
    // not adopted yet: a puppy waits by Your House
    if (!S.rec && uid) {
      var area = CT.areaAt(me.x, me.z);
      if (!S.stray && area === 'house' && !inside) strayStart();
      if (S.stray) {
        var sp = S.stray, dm = Math.hypot(me.x - sp.x, me.z - sp.z);
        if (S.state === 'stray' && dm < 7 && !(CT.vehBusy && CT.vehBusy()) && opts.playing()) S.state = 'greet';
        if (S.state === 'greet') { var h = heel(me.x, me.z, me.yaw); sp.pose = 'walk'; if (trot(sp, h.x, h.z, dt, 6) < 0.6) { sp.pose = 'sit'; sp.speed = 0; adoptAsk(); } }
        else if (S.state === 'naming' || S.state === 'collar') { if (dm > 1.6) follow(sp, me, dt); else { sp.speed = 0; sp.pose = 'sit'; } }
        else { sp.speed = 0; sp.pose = 'sit'; sp.wag = 1.6; }
        show(sp, roomOf(sp.x, sp.z) === inside); pose(sp, dt);
        if (area !== 'house' && S.state === 'stray') { dropPup(S.stray); S.stray = null; S.state = 'none'; }
      }
    }
    // her puppy
    var p = S.me;
    if (p) {
      var riding = CT.vehBusy && CT.vehBusy();
      if (S.trick && (riding || (S.trick.id !== 'fetch' && me.speed > 0.5))) { p.root.rotation.z = 0; p.y = 0; if (ball) ball.setEnabled(false); S.trick = null; }
      if (riding) { var vis = ridePup(p, opts.R.charOf && opts.R.charOf('me')); S.state = 'ride'; if (vis) { show(p, true); pose(p, dt); } }
      else {
        if (S.state === 'ride') { S.state = 'follow'; p.y = 0; var hh = heel(me.x, me.z, me.yaw); p.x = hh.x; p.z = hh.z; }
        if (home && !S.trick) {   // in her own house: a drink at the bowl, then a nap in the dog bed
          var r = CT.ROOMS.house;
          if (S.state !== 'drink' && S.state !== 'nap' && S.state !== 'tobed') { S.state = 'drink'; S.drinkT = 0; if (roomOf(p.x, p.z) !== 'house_in') { var hp = heel(me.x, me.z, me.yaw); p.x = hp.x; p.z = hp.z; } }
          if (S.state === 'drink') {
            var bwx = r.cx + CT.PUP_BOWL.x + 0.45, bwz = r.cz + CT.PUP_BOWL.z;
            if (trot(p, bwx, bwz, dt, 4) < 0.15) { p.pose = 'stand'; p.speed = 0; p.yaw = -Math.PI / 2; p.head.rotation.x = 0.6; S.drinkT += dt; if (S.drinkT > 1.5) S.state = 'tobed'; } else p.pose = 'walk';
          } else if (S.state === 'tobed') {
            if (trot(p, r.cx + CT.PUP_BED.x, r.cz + CT.PUP_BED.z, dt, 4) < 0.12) { S.state = 'nap'; p.y = 0.12; p.yaw = Math.PI * 0.75; } else p.pose = 'walk';
          }
          if (S.state === 'nap') { p.pose = 'lie'; p.speed = 0; p.y = 0.12; p.x = r.cx + CT.PUP_BED.x; p.z = r.cz + CT.PUP_BED.z; }
        } else if (S.trick) trickStep(p, dt);
        else { if (S.state === 'nap' || S.state === 'tobed' || S.state === 'drink') { p.y = 0; } S.state = 'follow'; follow(p, me, dt); }
        show(p, roomOf(p.x, p.z) === inside);
        pose(p, dt);
        if (S.state === 'nap') p.head.rotation.x = 0.25 + Math.sin(G.performance.now() / 1000 * 1.5) * 0.04;   // sleepy breathing
      }
      sendLook();
    }
    // friends' puppies at their heels
    var others = opts.others ? opts.others() : {};
    for (var k in S.friends) {
      var f = S.friends[k], o = others[k];
      if (!o) { dropPup(f); delete S.friends[k]; continue; }
      var who = { x: o.x, z: o.z, yaw: o.yaw, speed: o.speed };
      if (f.fresh) { var h2 = heel(o.x, o.z, o.yaw || 0); f.x = h2.x; f.z = h2.z; f.fresh = false; }
      var rc = R2char(k);
      if (rc && rc.av && rc.av.root.position.y > 0.3) { if (ridePup(f, rc)) { show(f, (o.room || false) === inside); pose(f, dt); } continue; }
      f.y = 0; follow(f, who, dt);
      show(f, (o.room || false) === inside && roomOf(f.x, f.z) === inside);
      pose(f, dt);
    }
    // hearts float up
    for (var i = S.hearts.length - 1; i >= 0; i--) {
      var hq = S.hearts[i]; hq.t -= dt; hq.m.position.y += dt * 0.6;
      if (hq.t <= 0) { hq.m.dispose(); S.hearts.splice(i, 1); }
    }
  });
  function R2char(seat) { return opts.R.charOf ? opts.R.charOf(+seat) : null; }

  // for the checks (and a peek from the console)
  CT.pupStats = function () {
    var p = S.me;
    return { state: S.state, adopted: !!S.rec, name: CT.pupName(S.rec), rec: S.rec ? JSON.parse(JSON.stringify(S.rec)) : null, share: S.share,
      shown: !!(p && p.root.isEnabled()), at: p ? { x: p.x, z: p.z, y: p.y, pose: p.pose } : null, stray: !!S.stray, trick: S.trick ? S.trick.id : null,
      lastTrick: S.lastTrick || null, pets: S.petN, barks: S.barks, hearts: S.hearts.length, home: !!(bed && bed[0].isEnabled()),
      friends: Object.keys(S.friends).map(function (k) { var f = S.friends[k]; return { seat: +k, name: CT.pupName(f.rec), rec: f.rec, shown: f.root.isEnabled(), x: f.x, z: f.z }; }),
      paw: !!(btn && !btn.classList.contains('hidden')) };
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = CT;
})(typeof globalThis !== 'undefined' ? globalThis : this);
