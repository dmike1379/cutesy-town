/* Cutesy Town - music.js (the Music School opens, with a real room and the swirl to Note Ninjas)
   What it holds:
     1. the Music School in color (CT.OPEN_SHAPES.music): her big building in lavender, music notes on the front, the sign
        "Open!" (Claude's colors).
     2. the room behind the front door (CT.ROOMS.music): 300 m away from the town and out of sight, drawn like the Bank's.
        A piano, instruments on stands (guitar, drum, xylophone, violin, trumpet), music notes on the walls, chairs and
        music stands, Ms. Viola the teacher, and a purple swirl.
     3. the swirl: walking into it asks "Go to Note Ninjas?" (Go / Stay), like the Forest's swirl. Go = leave the town
        cleanly and open Note Ninjas in the SAME tab, with ?from=town so a later Note Ninjas can show a Back to town button.
        Coming back lands her outside the Music School's door (a note on this tablet says which door she used).
   No credits, no jobs, no database writes. Sections 1-3 load in Node for the checks. */
(function (G) {
  'use strict';
  var CT = G.CT = G.CT || (typeof require === 'function' ? require('./core.js') : {});
  if (!CT.KIT && typeof require === 'function') require('./placekit.js');
  var K = CT.KIT;

  // ---------- 1. the Music School, open ----------
  var place = CT.placeById('music');
  place.open = true;
  CT.OPEN_COLORS.music = { wall: '#c9b8e8', roof: '#7d5bb5', trim: '#ffffff', dark: '#4a3f62', door: '#f2c12e', sign: '#fffdf5', wood: '#9a6a43', leaf: '#4f9a52', snow: '#eef4fb', ground: '#a9abaf', tent2: '#7d5bb5', note: '#7d5bb5' };
  CT.MUSIC_DOOR = { maxZ: 3.3, halfW: 1.15, outZ: 6.0 };          // the front door (drawing coordinates; the front wall is at z 2.5)
  CT.OPEN_SHAPES.music = function () {
    var w = 16, h = 9, d = 11, zc = -3, f = zc + d / 2 + 0.06, P = [];
    P.push(K.box(w, h, d, 0, h / 2, zc), K.prism(w + 0.8, 6, d + 0.8, 0, h, zc, 'roof'));
    P.push(K.round(2.4, 0, 11.6, f + 0.05));
    P.push(K.win(3, 2.6, -5, 2.4, f), K.win(3, 2.6, 5, 2.4, f), K.win(3, 2.6, -5, 6.2, f), K.win(3, 2.6, 5, 6.2, f));
    P.push(K.door(2, 3.2, 0, f));
    P.push(K.text('Music School', 6, 1.0, 0, 7.6, f + 0.02));
    P.push(K.text('\u266A', 1.2, 1.2, -2.2, 4.4, f + 0.02, 0, true), K.text('\u266B', 1.2, 1.2, 2.2, 4.4, f + 0.02, 0, true));
    P.push(K.box(3.2, 0.25, 1.4, 0, 0.12, f + 0.7, 'trim'));                         // front step
    return { parts: P, cols: [[0, zc, w, d]], front: f };
  };

  // ---------- 2. the room ----------
  // Room coordinates are on the WORLD's axes (like the Bank): you come in at +z looking toward -z; +x is on your LEFT.
  // 20 m wide (x -10..10), 16 m deep (z -8..8), walls 5 m tall.
  var RX = -300, RZ = 0, HW = 10, HD = 8, WH = 5;
  function wall(x, z, w, ry) { return { x: x, z: z, w: w, h: WH, ry: ry }; }
  CT.ROOMS = CT.ROOMS || {};
  CT.ROOMS.music = {
    id: 'music_in', place: 'music', cx: RX, cz: RZ, minX: -HW, maxX: HW, minZ: -HD, maxZ: HD,
    spawn: { x: 0, z: 6.4 },
    exit: { minX: -1.2, maxX: 1.2, minZ: 7.3 },
    teacher: { x: 4.5, z: -3.2, talk: 3.0 },          // by the piano, on your left as you come in
    piano: { x: 6.5, z: -5.2 },
    swirl: { x: -6.5, z: -5.6, d: 3.4, y: 2.0 },      // the purple swirl, on your right at the back
    walls: [wall(0, -HD, 2 * HW, Math.PI), wall(HW, 0, 2 * HD, Math.PI / 2), wall(-HW, 0, 2 * HD, -Math.PI / 2), wall(0, HD, 2 * HW, 0)],
    cols: [[0, -HD - 0.2, 2 * HW + 0.8, 0.4], [HW + 0.2, 0, 0.4, 2 * HD + 0.8], [-HW - 0.2, 0, 0.4, 2 * HD + 0.8], [0, HD + 0.2, 2 * HW + 0.8, 0.4],
      [6.5, -5.4, 3.6, 2.6],                          // the piano
      [-8.6, 1.5, 1.2, 9.0],                          // the instruments along the right wall
      [-6.5, -5.6, 3.6, 0.5]                          // the swirl's ring (you walk up to its front)
    ]
  };
  CT.ROOMS.music.colors = { wall: '#efe6fb', roof: '#7d5bb5', trim: '#ffffff', dark: '#3a3142', door: '#f2c12e', sign: '#fffdf5', wood: '#9a6a43' };
  CT.ROOMS.music.parts = function () {
    var r = CT.ROOMS.music, P = [];
    function box(w, h, d, x, y, z, c, ry) { P.push({ k: 'box', w: w, h: h, d: d, x: x, y: y, z: z, c: c, ry: ry || 0 }); }
    function cyl(h, dd, x, y, z, c, rx, rz, tess) { P.push({ k: 'cone', h: h, db: dd, dt: dd, tess: tess || 14, x: x, y: y, z: z, c: c, rx: rx || 0, rz: rz || 0 }); }
    function text(t, w, h, x, y, z, ry, big) { P.push({ k: 'text', t: t, w: w, h: h, x: x, y: y, z: z, ry: ry || 0, big: !!big }); }
    function panel(w, h, x, y, z, ry, c) { P.push({ k: 'wallIn', w: w, h: h, x: x, y: y, z: z, ry: ry, c: c }); }
    box(2 * HW + 0.8, 0.1, 2 * HD + 0.8, 0, -0.05, 0, '#c9a57a');                          // a warm wood floor
    box(70, 0.1, 70, 0, -0.14, 0, '#bfae90');                                              // under everything (a camera behind a wall sees ground)
    box(10, 0.03, 7, 0, 0.016, 0.5, '#8b6fc0');                                             // a big purple rug
    r.walls.forEach(function (w) { P.push({ k: 'wallIn', x: w.x, z: w.z, w: w.w, h: w.h, ry: w.ry, c: '#efe6fb' }); });
    // the door you came in, with a "Way out" sign
    panel(2.3, 3.3, 0, 1.65, HD - 0.03, 0, '#ffffff'); panel(2.0, 3.1, 0, 1.55, HD - 0.05, 0, '#f2c12e'); text('Way out', 2.2, 0.5, 0, 3.8, HD - 0.1, Math.PI);
    // the piano: a black body, a lid, white keys with black keys, a bench
    box(3.2, 1.0, 2.2, 6.5, 0.9, -5.6, '#1f1c24'); box(3.2, 0.1, 2.2, 6.5, 1.45, -5.6, '#2c2833');
    P.push({ k: 'prism', w: 3.0, h: 1.0, d: 0.1, x: 6.5, y: 1.5, z: -6.6, c: '#1f1c24' });
    box(3.0, 0.12, 0.5, 6.5, 1.0, -4.3, '#ffffff');
    for (var i = 0; i < 9; i++) if (i % 7 !== 2 && i % 7 !== 6) box(0.14, 0.12, 0.3, 5.3 + i * 0.3, 1.08, -4.4, '#1f1c24');
    [5.2, 7.8].forEach(function (x) { cyl(0.9, 0.18, x, 0.45, -4.9, '#1f1c24'); });
    box(1.8, 0.45, 0.6, 6.5, 0.45, -3.3, '#5a3a5a');
    // instruments on stands along the right wall: guitar, drum, xylophone, violin, trumpet
    var IX = -8.6;
    function stand(z) { cyl(1.0, 0.08, IX, 0.5, z, '#4a3f52'); box(0.7, 0.06, 0.7, IX, 0.03, z, '#4a3f52'); }
    stand(-2.2); P.push({ k: 'ball', d: 1.0, x: IX, y: 1.45, z: -2.2, c: '#c98a55', sx: 0.35, sy: 1, sz: 0.85 }, { k: 'ball', d: 0.75, x: IX, y: 2.1, z: -2.2, c: '#c98a55', sx: 0.35, sy: 1, sz: 0.85 });
    box(0.12, 1.1, 0.16, IX, 2.85, -2.2, '#6b4226'); box(0.14, 0.05, 0.1, IX + 0.12, 1.6, -2.2, '#1f1c24');            // guitar
    cyl(0.8, 1.2, IX, 0.4, 0.4, '#e2574c', 0, 0, 18); cyl(0.04, 1.24, IX, 0.82, 0.4, '#ffffff', 0, 0, 18);                 // drum
    cyl(0.6, 0.06, IX + 0.3, 1.0, 0.1, '#9a6a43', 0, 0.6, 6); cyl(0.6, 0.06, IX + 0.3, 1.0, 0.7, '#9a6a43', 0, -0.6, 6);   // drum sticks
    box(0.9, 0.7, 2.2, IX, 0.35, 2.8, '#6b4a3a');                                                                           // xylophone stand
    ['#e2574c', '#f08a24', '#f2c12e', '#5cb85c', '#3b82f6', '#8b5cf6'].forEach(function (c, k) { box(0.9 - k * 0.08, 0.06, 0.28, IX, 0.74, 1.95 + k * 0.34, c); });
    stand(4.8); P.push({ k: 'ball', d: 0.6, x: IX, y: 1.3, z: 4.8, c: '#a85a2a', sx: 0.3, sy: 1, sz: 0.7 }, { k: 'ball', d: 0.45, x: IX, y: 1.68, z: 4.8, c: '#a85a2a', sx: 0.3, sy: 1, sz: 0.7 });
    box(0.06, 0.6, 0.08, IX, 2.2, 4.8, '#3a2a1a');                                                                         // violin
    cyl(0.9, 0.12, IX, 1.1, 5.9, '#f2c12e', Math.PI / 2, 0, 10); P.push({ k: 'cone', h: 0.4, db: 0.5, dt: 0.12, tess: 14, x: IX, y: 1.1, z: 6.55, c: '#f2c12e', rx: Math.PI / 2 });   // trumpet
    // chairs and music stands facing the piano
    [[-1.5, -0.5], [1.0, -0.5], [-1.5, 2.0], [1.0, 2.0]].forEach(function (c) {
      box(0.7, 0.08, 0.7, c[0], 0.5, c[1], '#f2c12e'); box(0.7, 0.6, 0.08, c[0], 0.85, c[1] + 0.34, '#f2c12e');
      [[-0.3, -0.3], [0.3, -0.3], [-0.3, 0.3], [0.3, 0.3]].forEach(function (l) { box(0.06, 0.5, 0.06, c[0] + l[0], 0.25, c[1] + l[1], '#4a3f52'); });
      cyl(1.1, 0.05, c[0], 0.55, c[1] - 0.9, '#4a3f52'); box(0.6, 0.45, 0.04, c[0], 1.2, c[1] - 0.9, '#ffffff', 0);
    });
    // music notes on the walls, and a sign
    text('Music School', 7, 0.9, 0, 4.2, -HD + 0.08, 0);
    [[-6, 2.8], [-2.5, 3.2], [2.5, 3.0]].forEach(function (n, k) { text(k % 2 ? '\u266B' : '\u266A', 1.4, 1.4, n[0], n[1], -HD + 0.08, 0, true); });
    [[-4, 3.4], [0.5, 2.6], [4.5, 3.2]].forEach(function (n, k) { text(k % 2 ? '\u266A' : '\u266B', 1.3, 1.3, HW - 0.08, n[1], n[0], -Math.PI / 2, true); });
    [[-1.5, 3.0], [3.5, 3.4]].forEach(function (n, k) { text(k ? '\u266A' : '\u266C', 1.3, 1.3, -HW + 0.08, n[1], n[0], Math.PI / 2, true); });
    text('Note Ninjas \u2192', 3.2, 0.6, -6.5, 4.2, -HD + 0.08, 0);
    // the swirl and its ring are added on the page (they turn)
    return P;
  };

  // ---------- the front door, the room, the swirl (each its own area) ----------
  CT.NOTE_NINJAS_URL = 'https://dmike1379.github.io/note-ninjas/';
  CT.noteNinjasUrl = function () { return CT.NOTE_NINJAS_URL + '?from=town&back=music'; };
  CT.NPC_NAMES = CT.NPC_NAMES || {};
  CT.NPC_NAMES.viola = 'Ms. Viola'; CT.NPC_NAMES.musicPortal = 'Magic swirl';
  CT.BIG_ASK = CT.BIG_ASK || {}; CT.BIG_ASK.musicPortal = 1;
  CT.MUSIC_PORTAL_TEXT = 'Go to Note Ninjas?';
  CT.MUSIC_PORTAL_CHOICES = [{ id: 'go', face: '\u{1F3B5}', word: 'Go!' }, { id: 'stay', face: '\u{1F3EB}', word: 'Stay' }];
  CT.MUSIC_TEACHER_LOOK = { skin: '#d39a6a', eyes: 'happy', eyeColor: '#5a3a22', facePaint: 'none', hair: 'curly', hairColor: '#2a1a10', hat: 'none', hatColor: '#8b5cf6',
    outfit: 'tunic', outfitColor: '#8b5cf6', pantsColor: '#2e3a52', backpack: 'none', packColor: '#5cb85c', scarf: 'scarf', scarfColor: '#f2c12e', boots: 'sneakers', bootsColor: '#8b5cf6', glasses: 'round', emote: 'wave' };
  CT.MUSIC_TEXT = {
    hi: 'Welcome to the Music School! I\'m Ms. Viola. Look at our piano and all the instruments! Want to play a music game? Walk into the purple swirl.'
  };
  CT.SWIRL_NEAR = { x: 2.0, z: 1.8 };    // walk this close to the swirl's front (room coordinates) to be asked
  CT.SWIRL_AWAY = { x: 3.2, z: 3.4 };
  var M = { asking: false, held: false, going: false, said: false };
  CT.musicSession = function () { return M; };
  CT.musicReset = function () { M = { asking: false, held: false, going: false, said: false }; };
  CT.kitOn('reset', function () { CT.musicReset(); });
  function room() { return CT.ROOMS.music; }
  function inRoom(m) { var r = room(); return { x: m.x - r.cx, z: m.z - r.cz }; }
  CT.musicGoIn = function (ctx) {
    var r = room(), w = CT.roomToWorld(r, r.spawn.x, r.spawn.z);
    ctx.emit({ type: 'door', place: 'music', to: 'in' });
    ctx.teleport(w.x, w.z, Math.PI, 0);
  };
  CT.musicGoOut = function (ctx) {
    var o = CT.kitWorld('music', 0, CT.MUSIC_DOOR.outZ), y = place.face;
    ctx.emit({ type: 'door', place: 'music', to: 'out' });
    ctx.teleport(o.x, o.z, CT.kitWrap(y), CT.kitWrap(y + Math.PI));
  };
  CT.areas.music = {
    enter: function (ctx) { ctx.say('The Music School: open! Walk in the front door.'); },
    leave: function () {},
    tick: function (ctx) {
      var m = ctx.me(), l = CT.kitLocal('music', m.x, m.z), D = CT.MUSIC_DOOR;
      if (l.z < D.maxZ && l.z > 2.0 && Math.abs(l.x) < D.halfW) CT.musicGoIn(ctx);
    }
  };
  function swirlLocal(m) { var s = room().swirl, q = inRoom(m); return { x: q.x - s.x, z: q.z - (s.z + 0.9) }; }
  function cancel(ctx, why) { if (!M.asking) return; M.asking = false; ctx.hush('musicPortal'); ctx.emit({ type: 'portal_cancel', to: 'noteninjas', why: why }); }
  CT.musicPortalAnswer = function (ctx, id) {
    if (!M.asking || M.going) return false;
    if (id === 'go') {
      M.asking = false; M.going = true; ctx.hush('musicPortal');
      var url = CT.noteNinjasUrl();
      ctx.emit({ type: 'portal_go', to: 'noteninjas', url: url });
      ctx.go(url, { back: 'music', toast: 'Off to Note Ninjas!' });
      return true;
    }
    M.held = true; cancel(ctx, 'stay');
    return true;
  };
  CT.areas.music_in = {
    enter: function (ctx) { ctx.say('Inside the Music School'); },
    leave: function (ctx) { cancel(ctx, 'away'); M.held = false; if (M.said) { M.said = false; ctx.hush('viola'); } },
    tick: function (ctx) {
      var r = room(), m = ctx.me(), q = inRoom(m);
      if (q.z > r.exit.minZ && q.x > r.exit.minX && q.x < r.exit.maxX) { CT.musicGoOut(ctx); return; }
      // the teacher says hi when you walk up
      if (CT.kitNear(q, r.teacher, r.teacher.talk)) { if (!M.said) { M.said = true; ctx.talk('viola', CT.MUSIC_TEXT.hi); } }
      else if (M.said && !CT.kitNear(q, r.teacher, r.teacher.talk + 2)) { M.said = false; ctx.hush('viola'); }
      // the swirl
      if (M.going) return;
      var s = swirlLocal(m);
      if (Math.abs(s.x) > CT.SWIRL_AWAY.x || Math.abs(s.z) > CT.SWIRL_AWAY.z) { cancel(ctx, 'away'); M.held = false; return; }
      if (M.asking || M.held || Math.abs(s.x) > CT.SWIRL_NEAR.x || Math.abs(s.z) > CT.SWIRL_NEAR.z) return;
      M.asking = true;
      ctx.emit({ type: 'portal_ask', to: 'noteninjas' });
      ctx.talk('musicPortal', CT.MUSIC_PORTAL_TEXT, CT.MUSIC_PORTAL_CHOICES, function (id) { CT.musicPortalAnswer(ctx, id); }, 'notes');
    }
  };
  // coming back from Note Ninjas: outside the Music School's door, facing the street
  CT.BACK_SPOTS = CT.BACK_SPOTS || {};
  CT.BACK_SPOTS.music = function () { var w = CT.kitWorld('music', 0, CT.MUSIC_DOOR.outZ + 0.5); return { x: w.x, z: w.z, yaw: place.face }; };
  // the question's picture: music notes and stars on purple (drawn here, nothing copied from the game)
  CT.ASK_PICS = CT.ASK_PICS || {};
  CT.ASK_PICS.notes = function (g, W, H) {
    var gr = g.createLinearGradient(0, 0, W, H); gr.addColorStop(0, '#5a2f9a'); gr.addColorStop(1, '#2b1e5a');
    g.fillStyle = gr; g.fillRect(0, 0, W, H);
    g.fillStyle = '#ffffff';
    [[0.08, 0.2], [0.3, 0.1], [0.52, 0.18], [0.9, 0.12], [0.7, 0.3], [0.15, 0.7], [0.88, 0.8]].forEach(function (s) { g.fillRect(W * s[0], H * s[1], 3, 3); });
    g.textAlign = 'center'; g.textBaseline = 'middle';
    var notes = [['\u266A', 0.2, 0.5, '#ffd34d', 56], ['\u266B', 0.45, 0.42, '#7fe0ff', 66], ['\u266A', 0.68, 0.58, '#ff9ad0', 52], ['\u266C', 0.86, 0.4, '#b6f28a', 48]];
    notes.forEach(function (n) { g.font = 'bold ' + n[4] + 'px sans-serif'; g.fillStyle = n[3]; g.fillText(n[0], W * n[1], H * n[2]); });
    g.strokeStyle = 'rgba(255,255,255,0.55)'; g.lineWidth = 2;
    for (var i = 0; i < 5; i++) { g.beginPath(); g.moveTo(10, H * 0.78 + i * 6); g.lineTo(W - 10, H * 0.78 + i * 6); g.stroke(); }
  };

  // ---------- on the page: the turning swirl in the room, and Ms. Viola ----------
  CT.kitOn('attach', function (opts) {
    var B = G.BABYLON; if (!B || !opts.R || !CT.drawSwirl) return;
    var R = opts.R, scene = R.scene, C3 = B.Color3, r = room(), s = r.swirl;
    var node = new B.TransformNode('music_swirl', scene);
    node.position.set(r.cx + s.x, 0, r.cz + s.z);
    var fr = [];
    fr.push({ k: 'ring', d: s.d, t: 0.36, x: 0, y: s.y, z: 0 });
    var ringNode = new B.TransformNode('music_ring', scene); ringNode.parent = node; ringNode.rotation.x = Math.PI / 2; ringNode.position.y = s.y; ringNode.rotation.z = 0;
    R.buildParts([{ k: 'ring', d: s.d, t: 0.36, x: 0, y: 0, z: 0 }], ringNode, { trim: '#8b5cf6' });
    var feet = new B.TransformNode('music_feet', scene); feet.parent = node;
    R.buildParts([K.cyl(0.5, 0.9, 8, -s.d / 2 + 0.1, 0.25, 0, 'base'), K.cyl(0.5, 0.9, 8, s.d / 2 - 0.1, 0.25, 0, 'base'),
      K.ball(0.4, 0, s.y + s.d / 2, 0, 'gold'), K.ball(0.3, -s.d / 2, s.y, 0, 'gold'), K.ball(0.3, s.d / 2, s.y, 0, 'gold')], feet, { base: '#4a3f62', gold: '#f2c12e' });
    void fr;
    var tex = new B.DynamicTexture('mswirlt', { width: 256, height: 256 }, scene, true);
    CT.drawSwirl(tex.getContext(), 256); tex.update(); tex.hasAlpha = true;
    var sm = new B.StandardMaterial('mswirlm', scene);
    sm.diffuseTexture = tex; sm.useAlphaFromDiffuseTexture = true; sm.emissiveColor = new C3(1, 1, 1); sm.disableLighting = true; sm.backFaceCulling = false; sm.specularColor = new C3(0, 0, 0);
    var discs = [];
    [0, 1].forEach(function (k) {
      var d = B.MeshBuilder.CreateDisc('mswirl' + k, { radius: s.d / 2 - 0.12, tessellation: 40 }, scene);
      d.material = sm; d.isPickable = false; d.parent = node; d.position.set(0, s.y, k ? 0.03 : -0.03);
      if (k) d.visibility = 0.55;
      discs.push({ m: d, sp: k ? -0.9 : 1.6 });
    });
    var t = r.teacher, vi = CT.kitNpc(R, CT.MUSIC_TEACHER_LOOK, CT.NPC_NAMES.viola, 'music_in');
    vi.place(r.cx + t.x, r.cz + t.z, 0);
    CT.musicStats = function () {
      var n = 0, v = 0;
      node.getChildMeshes().concat(vi.meshes()).forEach(function (mm) { n++; v += mm.getTotalVertices(); });
      return { meshes: n, vertices: v };
    };
    CT.musicSwirlTurn = function () { return discs[0].m.rotation.z; };
    CT.kitOn('tick', function (dt) {
      var here = R.isInside() === 'music_in';
      node.setEnabled(here);
      if (here) {
        discs.forEach(function (d) { d.m.rotation.z += d.sp * dt; });
        var m = opts.me(); if (CT.dist(m.x, m.z, vi.x, vi.z) < 5) vi.face(m.x, m.z); else vi.yaw = 0;
      }
      vi.frame(dt);
    });
  });

  if (typeof module !== 'undefined' && module.exports) module.exports = CT;
})(typeof globalThis !== 'undefined' ? globalThis : this);
