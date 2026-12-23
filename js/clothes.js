/* Cutesy Town - clothes.js (the Clothes Shop opens)
   What it holds:
     1. the Clothes Shop in color (CT.OPEN_SHAPES.clothes): her purple shop with a striped awning, and the room behind the
        door (CT.ROOMS.clothes, 300 m away like the Bank): racks of clothes, shelves, a tall mirror, a counter, Ms. Stitch
        the shopkeeper, and a red carpet runway with lights.
     2. the fun job "Find the lost clothes": 3 to 5 pieces hide in and around the shop, new spots every day (the same for
        everybody). Pays 2, once a day (bank stamp l), through the town's bank like every job (CT.DAILY_CREDIT_CAP still 5).
     3. dress-up at the mirror: hats, tops, pants, shoes and their colors, all from the town's own character pieces, so what
        she wears is the same look string friends already see (and the rules already allow). Free to try on.
        3 premium outfits (15, 18, 20 credits): Try on in the shop for free; Buy to keep (spend.js). Leaving the shop puts
        her old look back on unless she owns it.
     4. the runway: step onto the red carpet's star and walk to the end: the crowd cheers and the cameras flash.
   Sections 1-2 load in Node for the checks; the rest runs on the page (CT.kitOn attach). */
(function (G) {
  'use strict';
  var CT = G.CT = G.CT || (typeof require === 'function' ? require('./core.js') : {});
  if (!CT.KIT && typeof require === 'function') require('./placekit.js');
  var K = CT.KIT, place = CT.placeById('clothes');
  place.open = true;

  // ---------- 1. the outside, and the room ----------
  CT.OPEN_COLORS.clothes = { wall: '#9b6fd0', roof: '#e75ea8', trim: '#ffffff', dark: '#3f3352', door: '#f2c12e', sign: '#fffdf5', wood: '#8a5a35',
    leaf: '#4f9a52', snow: '#eef4fb', ground: '#a9abaf', tent2: '#e75ea8', stripeA: '#ffffff', stripeB: '#e75ea8' };
  CT.CLOTHES_DOOR = { maxZ: 2.9, minZ: 1.6, halfW: 1.0, outZ: 5.0 };     // drawing coordinates (the front wall is at z 2)
  CT.OPEN_SHAPES.clothes = function () {
    var w = 9, h = 6, d = 8, zc = -2, f = zc + d / 2 + 0.06, P = [];
    P.push(K.box(w, h, d, 0, h / 2, zc), K.prism(w + 0.8, 5, d + 0.8, 0, h, zc, 'roof'));
    P.push(K.round(1.8, 0, 7.7, f + 0.05), K.win(2, 1.8, -2.8, 2.4, f), K.win(2, 1.8, 2.8, 2.4, f), K.door(1.6, 2.8, 0, f));
    P.push(K.text('Clothes Shop', 5, 0.9, 0, 5.05, f + 0.02));
    for (var i = 0; i < 9; i++) P.push(K.box(1.0, 0.12, 1.4, -4 + i, 3.95, f + 0.65, i % 2 ? 'stripeB' : 'stripeA'));   // the striped awning
    P.push(K.box(9.2, 0.12, 0.12, 0, 3.92, f + 1.35, 'trim'));
    P.push(K.box(2.6, 0.2, 1.2, 0, 0.1, f + 0.6, 'trim'));                                                               // front step
    return { parts: P, cols: [[0, zc, w, d]], front: f };
  };
  var RX = -300, RZ = 300, HW = 9, HD = 7, WH = 4.6;
  function wall(x, z, w, ry) { return { x: x, z: z, w: w, h: WH, ry: ry }; }
  CT.ROOMS = CT.ROOMS || {};
  CT.ROOMS.clothes = {
    id: 'clothes_in', place: 'clothes', cx: RX, cz: RZ, minX: -HW, maxX: HW, minZ: -HD, maxZ: HD,
    spawn: { x: 0, z: 5.3 }, exit: { minX: -1.1, maxX: 1.1, minZ: 6.2 },
    keeper: { x: 0.5, z: -4.6, talk: 2.8 },             // Ms. Stitch behind the counter
    mirror: { x: 6.2, z: -5.6, talk: 2.0 },             // the tall mirror (left back, as you come in)
    carpet: { x: -5.5, z0: 3.6, z1: -5.2, w: 2.2 },     // the runway, on your right: start (the star) near the door, end at the back
    walls: [wall(0, -HD, 2 * HW, Math.PI), wall(HW, 0, 2 * HD, Math.PI / 2), wall(-HW, 0, 2 * HD, -Math.PI / 2), wall(0, HD, 2 * HW, 0)],
    cols: [[0, -HD - 0.2, 2 * HW + 0.8, 0.4], [HW + 0.2, 0, 0.4, 2 * HD + 0.8], [-HW - 0.2, 0, 0.4, 2 * HD + 0.8], [0, HD + 0.2, 2 * HW + 0.8, 0.4],
      [0.5, -5.6, 4.2, 0.9],                            // the counter
      [7.9, -0.5, 1.2, 7.0],                            // the racks along the left wall
      [-8.3, -1.5, 1.0, 5.0],                           // the shelves along the right wall (beside the runway)
      [6.2, -6.6, 1.6, 0.4]                             // the mirror stands against the back wall
    ]
  };
  CT.ROOMS.clothes.colors = { wall: '#f6ecfb', roof: '#e75ea8', trim: '#ffffff', dark: '#3f3352', door: '#f2c12e', sign: '#fffdf5', wood: '#9a6a43' };
  CT.ROOMS.clothes.parts = function () {
    var r = CT.ROOMS.clothes, P = [], cp = r.carpet;
    function box(w, h, d, x, y, z, c, ry) { P.push({ k: 'box', w: w, h: h, d: d, x: x, y: y, z: z, c: c, ry: ry || 0 }); }
    function cyl(h, dd, x, y, z, c, rx, rz) { P.push({ k: 'cone', h: h, db: dd, dt: dd, tess: 10, x: x, y: y, z: z, c: c, rx: rx || 0, rz: rz || 0 }); }
    function panel(w, h, x, y, z, ry, c) { P.push({ k: 'wallIn', w: w, h: h, x: x, y: y, z: z, ry: ry, c: c }); }
    box(2 * HW + 0.8, 0.1, 2 * HD + 0.8, 0, -0.05, 0, '#e8d6c4');
    box(70, 0.1, 70, 0, -0.14, 0, '#bfae90');
    r.walls.forEach(function (w) { P.push({ k: 'wallIn', x: w.x, z: w.z, w: w.w, h: w.h, ry: w.ry, c: '#f6ecfb' }); });
    panel(2.0, 3.0, 0, 1.5, HD - 0.03, 0, '#ffffff'); panel(1.7, 2.8, 0, 1.4, HD - 0.05, 0, '#f2c12e');
    P.push({ k: 'text', t: 'Way out', w: 2.0, h: 0.45, x: 0, y: 3.4, z: HD - 0.1, ry: Math.PI });
    P.push({ k: 'text', t: 'Clothes Shop', w: 6, h: 0.8, x: 0, y: 3.8, z: -HD + 0.08, ry: 0 });
    // the counter, with a little cash box
    box(4.2, 1.0, 0.9, 0.5, 0.5, -5.6, '#9b6fd0'); box(4.4, 0.1, 1.1, 0.5, 1.05, -5.6, '#ffffff'); box(0.7, 0.4, 0.5, -0.8, 1.3, -5.6, '#3f3352');
    // racks of clothes along the left wall: a rail, and shirts of every color hanging on it
    var COLS = ['#d9534f', '#f08a24', '#f2c12e', '#5cb85c', '#2bb3a3', '#3b82f6', '#8b5cf6', '#e75ea8'];
    [-3, 2].forEach(function (z0) {
      cyl(2.2, 0.08, 7.9, 1.1, z0 - 1.4, '#c0c0c8'); cyl(2.2, 0.08, 7.9, 1.1, z0 + 1.4, '#c0c0c8');
      cyl(2.9, 0.07, 7.9, 2.2, z0, '#c0c0c8', Math.PI / 2, 0);
      for (var k = 0; k < 6; k++) box(0.5, 0.9, 0.08, 7.9, 1.6, z0 - 1.2 + k * 0.48, COLS[(k + (z0 > 0 ? 3 : 0)) % 8], Math.PI / 2);
    });
    // shelves with folded clothes along the right wall
    box(0.8, 2.6, 5, -8.3, 1.3, -1.5, '#9a6a43');
    for (var s = 0; s < 3; s++) for (var t = 0; t < 4; t++) box(0.6, 0.18, 0.9, -8.1, 0.55 + s * 0.8, -3.4 + t * 1.25, COLS[(s * 4 + t) % 8]);
    // the tall mirror: a gold frame and silver glass
    box(1.6, 3.0, 0.15, 6.2, 1.6, -6.7, '#f2c12e'); box(1.3, 2.7, 0.18, 6.2, 1.6, -6.66, '#cfe3f2');
    P.push({ k: 'text', t: 'Dress up!', w: 1.6, h: 0.4, x: 6.2, y: 3.4, z: -6.6, ry: 0 });
    // the runway: a red carpet, a star where it starts, little lights along both sides, a sign
    box(cp.w, 0.04, cp.z0 - cp.z1, cp.x, 0.02, (cp.z0 + cp.z1) / 2, '#c0392b');
    box(1.0, 0.05, 1.0, cp.x, 0.045, cp.z0 - 0.6, '#f2c12e', Math.PI / 4);
    for (var l = 0; l < 6; l++) { var lz = cp.z0 - 0.5 - l * (cp.z0 - cp.z1 - 1) / 5; P.push({ k: 'ball', d: 0.22, x: cp.x - cp.w / 2 - 0.25, y: 0.15, z: lz, c: '#fff6b0', sx: 1, sy: 1, sz: 1 }, { k: 'ball', d: 0.22, x: cp.x + cp.w / 2 + 0.25, y: 0.15, z: lz, c: '#fff6b0', sx: 1, sy: 1, sz: 1 }); }
    P.push({ k: 'text', t: 'Runway \u2605', w: 2.4, h: 0.5, x: cp.x, y: 3.6, z: -HD + 0.08, ry: 0 });
    return P;
  };

  // ---------- 2. the lost clothes (data and steps) ----------
  CT.JOBS.forEach(function (j) { if (j.id === 'clothes') { j.state = 'live'; j.stamp = 'l'; j.pay = 2; } });
  CT.LOST_KINDS = [
    { id: 'sock', name: 'sock', c: '#e75ea8' }, { id: 'hat', name: 'hat', c: '#3b82f6' }, { id: 'scarf', name: 'scarf', c: '#f2c12e' },
    { id: 'shirt', name: 'shirt', c: '#5cb85c' }, { id: 'shoe', name: 'shoe', c: '#d9534f' }
  ];
  // in = room coordinates; out = drawing coordinates around the shop (outside, never inside a wall)
  CT.LOST_SPOTS = [
    { id: 'rack', room: true, x: 6.8, z: -3.9 }, { id: 'shelf', room: true, x: -7.3, z: 1.9 }, { id: 'mirror', room: true, x: 4.4, z: -6.2 },
    { id: 'corner', room: true, x: -8.2, z: -6.2 }, { id: 'door', room: true, x: 3.4, z: 6.2 }, { id: 'counter', room: true, x: -2.6, z: -4.6 },
    { id: 'runway', room: true, x: -3.5, z: -5.8 },
    { id: 'side', room: false, x: 6.2, z: -1.5 }, { id: 'back', room: false, x: 0, z: -8.0 }, { id: 'awning', room: false, x: -3.8, z: 4.4 },
    { id: 'sign', room: false, x: 4.1, z: 7.8 }, { id: 'tree', room: false, x: -7.2, z: 3.0 }
  ];
  CT.LOST_FIND = 1.4;
  CT.lostWorld = function (s) { return s.room ? CT.roomToWorld(CT.ROOMS.clothes, s.x, s.z) : CT.kitWorld('clothes', s.x, s.z); };
  // today's lost pieces: 3 to 5 of them, at different spots, the same for everybody
  CT.lostToday = function (day) {
    var n = 3 + ((day % 3) + 3) % 3, spots = CT.kitDailyPick(CT.LOST_SPOTS, n, day, 61), kinds = CT.kitDailyPick(CT.LOST_KINDS, n, day, 7);
    return spots.map(function (s, i) { return { spot: s, kind: kinds[i % kinds.length], got: false }; });
  };

  // ---------- 3. dress-up pieces and the premium outfits ----------
  CT.DRESS_TABS = [['Hats', ['hat', 'hatColor']], ['Tops', ['outfit', 'outfitColor']], ['Pants', ['pantsColor']], ['Shoes', ['boots', 'bootsColor']], ['More', ['scarf', 'scarfColor', 'glasses']]];
  CT.PREMIUM = {
    gala:   { look: { outfit: 'tunic', outfitColor: '#8b5cf6', hat: 'leafcrown', hatColor: '#f2c12e', scarf: 'scarf', scarfColor: '#f2c12e', boots: 'fuzzy', bootsColor: '#e75ea8', pantsColor: '#8b5cf6', glasses: 'star' }, face: '\u2728' },
    arctic: { look: { outfit: 'parka', outfitColor: '#f4f1e8', hat: 'foxhood', hatColor: '#f4f1e8', scarf: 'scarf', scarfColor: '#3b82f6', boots: 'fuzzy', bootsColor: '#f4f1e8', pantsColor: '#2e3a52', glasses: 'goggles', backpack: 'hiking', packColor: '#3b82f6' }, face: '\u2744\uFE0F' },
    rocker: { look: { outfit: 'vest', outfitColor: '#3a3f4a', hat: 'none', scarf: 'bandana', scarfColor: '#d9534f', boots: 'hiking', bootsColor: '#2b2b2b', pantsColor: '#2b2b2b', glasses: 'shades' }, face: '\u{1F3B8}' }
  };
  CT.premiumLook = function (base, id) { var a = G.EH.normalizeAvatar(base), p = CT.PREMIUM[id].look; for (var k in p) a[k] = p[k]; return G.EH.normalizeAvatar(a); };
  CT.NPC_NAMES = CT.NPC_NAMES || {};
  CT.NPC_NAMES.stitch = 'Ms. Stitch'; CT.NPC_NAMES.mirror = 'Mirror'; CT.NPC_NAMES.runway = 'Runway';
  CT.STITCH_LOOK = { skin: '#ffe0c7', eyes: 'happy', eyeColor: '#8b5cf6', facePaint: 'blush', hair: 'bun', hairColor: '#e75ea8', hat: 'none', hatColor: '#e75ea8',
    outfit: 'tunic', outfitColor: '#e75ea8', pantsColor: '#3a3f4a', backpack: 'none', packColor: '#5cb85c', scarf: 'scarf', scarfColor: '#8b5cf6', boots: 'sneakers', bootsColor: '#8b5cf6', glasses: 'round', emote: 'wave' };
  CT.CLOTHES_ASK = [{ id: 'yes', face: '\u{1F9E6}', word: 'Yes, I\'ll find them!' }, { id: 'later', face: '\u{1F44B}', word: 'Not now' }];
  CT.MIRROR_ASK = [{ id: 'dress', face: '\u{1F457}', word: 'Dress up!' }, { id: 'no', face: '\u{1F44B}', word: 'Not now' }];
  CT.BIG_ASK = CT.BIG_ASK || {}; CT.BIG_ASK.stitch = 1; CT.BIG_ASK.mirror = 1;

  // ---------- the shop as areas ----------
  var S = { day: -1, lost: null, active: false, asked: false, held: false, paying: false, paid: false, mirror: false, mirrorHeld: false, tryOn: null, run: null, ui: null };
  CT.clothesSession = function () { return S; };
  function room() { return CT.ROOMS.clothes; }
  function inRoom(m) { var r = room(); return { x: m.x - r.cx, z: m.z - r.cz }; }
  function today(ctx) { return ctx.bank && ctx.bank.ready ? ctx.bank.today() : -1; }
  function freshDay(ctx) {
    var d = today(ctx); if (d < 0 || d === S.day) return;
    S.day = d; S.lost = CT.lostToday(d); S.active = false; S.paid = false;
    if (S.ui) S.ui.lost();
  }
  CT.areas.clothes = {
    enter: function (ctx) { ctx.say('The Clothes Shop: open! Walk in the front door.'); },
    leave: function () {},
    tick: function (ctx) {
      var m = ctx.me(), l = CT.kitLocal('clothes', m.x, m.z), D = CT.CLOTHES_DOOR;
      if (l.z < D.maxZ && l.z > D.minZ && Math.abs(l.x) < D.halfW) {
        var r = room(), w = CT.roomToWorld(r, r.spawn.x, r.spawn.z);
        ctx.emit({ type: 'door', place: 'clothes', to: 'in' });
        ctx.teleport(w.x, w.z, Math.PI, 0);
      }
    }
  };
  CT.clothesAnswer = function (ctx, id) {
    if (id !== 'yes') { S.held = true; ctx.talk('stitch', 'Okay! Come back if you want to help.'); return false; }
    S.active = true; ctx.emit({ type: 'lost_start', n: S.lost.length });
    ctx.talk('stitch', 'Thank you! Look all around the shop, and outside it too.');
    if (S.ui) S.ui.lost();
    return true;
  };
  function payLost(ctx) {
    if (S.paying || !ctx.bank) return;
    S.paying = true;
    ctx.bank.payJob('clothes').then(function (res) {
      S.paying = false;
      if (res === 'error') { ctx.say('Oops! The bank could not save that. Try again in a moment.'); S.retry = Date.now() + 4000; return; }
      S.paid = true; S.active = false;
      ctx.emit({ type: 'lost_done', pay: res });
      ctx.talk('stitch', res === 'paid' ? 'You found them all! Here are your credits. Thank you!' : res === 'full' ? 'You found them all! Thank you! ' + CT.PURSE_FULL : 'You found them all! Thank you! (You already earned this one today.)');
      if (res === 'paid') ctx.say('Lost clothes found! +' + ctx.bank.lastAmount + ' ' + CT.CREDIT_WORD);
    });
  }
  // lost pieces outside the shop can be picked up from the street too (the page calls this every frame)
  CT.clothesLostTick = function (ctx, m) {
    if (!S.active || !S.lost) return -1;
    var hit = -1;
    S.lost.forEach(function (it, i) { if (it.got || hit >= 0) return; var w = CT.lostWorld(it.spot); if (CT.dist(m.x, m.z, w.x, w.z) < CT.LOST_FIND) hit = i; });
    if (hit < 0) return -1;
    S.lost[hit].got = true;
    var left = S.lost.filter(function (it) { return !it.got; }).length;
    ctx.emit({ type: 'lost_found', kind: S.lost[hit].kind.id, left: left });
    ctx.say('You found a ' + S.lost[hit].kind.name + '! ' + (left ? left + ' more to go.' : 'That\'s all of them!'));
    if (S.ui) S.ui.lost();
    if (!left) payLost(ctx);
    return hit;
  };
  CT.areas.clothes_in = {
    enter: function (ctx) { ctx.say('Inside the Clothes Shop'); },
    leave: function (ctx) {
      ['stitch', 'mirror', 'runway'].forEach(function (w) { ctx.hush(w); });
      S.asked = false; S.held = false; S.mirror = false; S.mirrorHeld = false; S.run = null;
      if (S.ui) S.ui.left();
    },
    tick: function (ctx) {
      var r = room(), m = ctx.me(), q = inRoom(m);
      if (q.z > r.exit.minZ && q.x > r.exit.minX && q.x < r.exit.maxX) {
        var o = CT.kitWorld('clothes', 0, CT.CLOTHES_DOOR.outZ);
        ctx.emit({ type: 'door', place: 'clothes', to: 'out' });
        ctx.teleport(o.x, o.z, CT.kitWrap(place.face), CT.kitWrap(place.face + Math.PI));
        return;
      }
      freshDay(ctx);
      // Ms. Stitch and the lost clothes
      if (CT.kitNear(q, r.keeper, r.keeper.talk)) {
        if (!S.asked && !S.held && S.lost) {
          S.asked = true;
          var done = S.paid || (ctx.bank && ctx.bank.ready && ctx.bank.paidToday('clothes'));
          if (done) ctx.talk('stitch', 'Thank you for finding my lost clothes today! Try on something fun at the mirror, or walk the runway!');
          else if (S.active) ctx.talk('stitch', 'Keep looking! ' + S.lost.filter(function (it) { return !it.got; }).length + ' more to find.');
          else ctx.talk('stitch', 'Welcome to the Clothes Shop! Oh dear, I lost ' + S.lost.length + ' pieces of clothing. Can you find them? Look in the shop and outside.', CT.CLOTHES_ASK, function (id) { CT.clothesAnswer(ctx, id); }, null);
        }
      } else if (!CT.kitNear(q, r.keeper, r.keeper.talk + 2)) { if (S.asked) ctx.hush('stitch'); S.asked = false; S.held = false; }
      // the mirror
      if (CT.kitNear(q, r.mirror, r.mirror.talk)) {
        if (!S.mirror && !S.mirrorHeld) { S.mirror = true; ctx.talk('mirror', 'Want to dress up? Trying on is free!', CT.MIRROR_ASK, function (id) { if (id === 'dress' && S.ui) S.ui.dress(); else S.mirrorHeld = true; ctx.hush('mirror'); }); }
      } else if (!CT.kitNear(q, r.mirror, r.mirror.talk + 1.5)) { if (S.mirror) ctx.hush('mirror'); S.mirror = false; S.mirrorHeld = false; }
      // the runway: step on the star, walk to the end
      var cp = r.carpet, onCarpet = Math.abs(q.x - cp.x) < cp.w / 2 + 0.2 && q.z < cp.z0 && q.z > cp.z1 - 0.3;
      if (!onCarpet) { if (S.run && S.run.done) S.run = null; else if (S.run && q.z > cp.z0) S.run = null; }
      if (onCarpet && !S.run && q.z > cp.z0 - 1.4) { S.run = { t: 0, done: false }; ctx.emit({ type: 'runway', what: 'start' }); ctx.talk('runway', 'Strike a pose! Walk all the way down the red carpet!'); }
      if (S.run && !S.run.done && onCarpet && q.z < cp.z1 + 1.0) { S.run.done = true; ctx.emit({ type: 'runway', what: 'end' }); ctx.talk('runway', 'Bravo! What a fabulous look!'); ctx.say('\u{1F44F} The crowd cheers!'); }
    }
  };

  // ---------- 4. on the page ----------
  CT.kitOn('attach', function (opts, ctx) {
    var B = G.BABYLON; if (!B || !opts.R) return;
    var R = opts.R, scene = R.scene, C3 = B.Color3, r = room(), doc = typeof document !== 'undefined' ? document : null;
    function $(id) { return doc.getElementById(id); }
    var keeper = CT.kitNpc(R, CT.STITCH_LOOK, CT.NPC_NAMES.stitch, 'clothes_in');
    keeper.place(r.cx + r.keeper.x, r.cz + r.keeper.z, 0);
    // the crowd by the runway: 3 town helpers who cheer and wave
    var crowd = [];
    [['tully', -2.2, -1.5], ['skye', -2.4, 1.0], ['bramble', -2.0, -3.8]].forEach(function (c) {
      var look = R.npcLook ? R.npcLook(c[0]) : null, n = CT.kitNpc(R, look || G.EH.randomAvatar(), CT.NPC_NAMES[c[0]] || 'Fan', 'clothes_in');
      n.place(r.cx + c[1], r.cz + c[2], -Math.PI / 2); crowd.push(n);
    });
    // camera flashes: little bright discs that blink while she walks the runway
    var fm = new B.StandardMaterial('flashm', scene); fm.emissiveColor = new C3(1, 1, 1); fm.disableLighting = true;
    var flashes = [0, 1, 2, 3].map(function (i) {
      var d = B.MeshBuilder.CreateDisc('flash' + i, { radius: 0.28, tessellation: 10 }, scene);
      d.material = fm; d.isPickable = false; d.billboardMode = B.Mesh.BILLBOARDMODE_ALL; d.setEnabled(false);
      d.position.set(r.cx - 2.6 + (i % 2) * 0.3, 1.9 + (i % 3) * 0.2, r.cz + 1.6 - i * 1.8);
      return d;
    });
    // the lost pieces (a small simple shape each, in its own color)
    var lostNodes = [];
    function lostMesh(kind) {
      var nd = new B.TransformNode('lost_' + kind.id, scene), P = [], c = 'c';
      if (kind.id === 'sock') P.push(K.box(0.18, 0.4, 0.18, 0, 0.25, 0, c), K.box(0.18, 0.15, 0.36, 0, 0.08, 0.1, c));
      else if (kind.id === 'hat') P.push(K.cyl(0.06, 0.7, 12, 0, 0.05, 0, c), K.cyl(0.3, 0.42, 12, 0, 0.22, 0, c));
      else if (kind.id === 'scarf') P.push({ k: 'ring', d: 0.6, t: 0.14, x: 0, y: 0.08, z: 0 }, K.box(0.16, 0.06, 0.6, 0.2, 0.06, 0.35, c));
      else if (kind.id === 'shirt') P.push(K.box(0.7, 0.08, 0.6, 0, 0.05, 0, c), K.box(0.25, 0.08, 0.3, -0.45, 0.05, 0.12, c), K.box(0.25, 0.08, 0.3, 0.45, 0.05, 0.12, c));
      else P.push(K.box(0.3, 0.22, 0.55, 0, 0.12, 0, c), K.box(0.3, 0.06, 0.58, 0, 0.03, 0, 'trim'));
      R.buildParts(P, nd, { c: kind.c, trim: kind.id === 'scarf' ? kind.c : '#ffffff' });
      return nd;
    }
    function drawLost() {
      lostNodes.forEach(function (n) { n.dispose(); }); lostNodes = [];
      if (!S.lost) return;
      S.lost.forEach(function (it) {
        var nd = lostMesh(it.kind), w = CT.lostWorld(it.spot);
        nd.position.set(w.x, 0.02, w.z); nd.rotation.y = (w.x * 7 + w.z * 3) % 6.28;
        nd.metadata = { room: it.spot.room, it: it };
        lostNodes.push(nd);
      });
    }

    // --- the dress-up window (no typing: big buttons) ---
    var panel = null, tab = 0;
    function look() { return G.EH.normalizeAvatar((ctx && ctx.card && ctx.card.look) || G.EH.defaultAvatar()); }
    function wear(a) { if (CT.applyLook) CT.applyLook(a); }
    function acct() { var b = ctx && ctx.bank; return b && b.account ? b.account() : null; }
    function buildPanel() {
      panel = doc.createElement('div'); panel.id = 'dressPanel'; panel.className = 'panel hidden';
      panel.innerHTML = '<div class="card dress"><button class="xbtn" type="button" aria-label="Close" data-x="1">&#10005;</button><h2>Dress up</h2>' +
        '<div class="dresstabs" id="dressTabs"></div><div id="dressOpts"></div><h3 class="dressh">Special outfits</h3><div class="dressprem" id="dressPrem"></div>' +
        '<p class="small center" id="dressMsg">Trying on is free. Friends in town see what you wear.</p><div class="center"><button class="btn primary" data-x="1">Done</button></div></div>';
      doc.body.appendChild(panel);
      panel.addEventListener('click', function (ev) {
        var el = ev.target.closest('[data-x],[data-tab],[data-k],[data-try],[data-buy],[data-wear]'); if (!el) return;
        ev.preventDefault();
        if (el.hasAttribute('data-x')) { closeDress(); return; }
        if (el.hasAttribute('data-tab')) { tab = +el.getAttribute('data-tab'); drawPanel(); return; }
        if (el.hasAttribute('data-k')) { var a = look(); a[el.getAttribute('data-k')] = el.getAttribute('data-v'); S.tryOn = null; wear(a); drawPanel(); opts.emit({ type: 'dress', k: el.getAttribute('data-k') }); return; }
        if (el.hasAttribute('data-try')) { var id = el.getAttribute('data-try'); if (!S.tryOn) S.tryOn = { id: id, before: look() }; else S.tryOn.id = id; wear(CT.premiumLook(S.tryOn.before, id)); msg('Trying on the ' + CT.SHOP_ITEMS[id].name + '. Buy it to keep it!'); opts.emit({ type: 'dress_try', item: id }); drawPanel(); return; }
        if (el.hasAttribute('data-wear')) { var wid = el.getAttribute('data-wear'); S.tryOn = null; wear(CT.premiumLook(look(), wid)); drawPanel(); return; }
        if (el.hasAttribute('data-buy')) { buy(el.getAttribute('data-buy')); }
      });
    }
    function msg(t) { var m = $('dressMsg'); if (m) m.textContent = t; }
    function buy(id) {
      var db = opts.db ? opts.db() : null, uid = opts.uid ? opts.uid() : null;
      if (opts.fake && G.__townFakeStore) db = G.__townFakeStore.client({ uid: uid });       // the pretend bank checks who is buying
      msg('One moment...');
      CT.shopBuy(db, uid, id, opts.TS ? opts.TS() : null).then(function (res) {
        opts.emit({ type: 'buy', item: id, res: res });
        if (res === 'bought') { S.tryOn = null; wear(CT.premiumLook(look(), id)); msg('You bought the ' + CT.SHOP_ITEMS[id].name + '! It\'s yours to keep.'); opts.toast('You bought the ' + CT.SHOP_ITEMS[id].name + '!'); }
        else { msg(CT.SHOP_WORDS[res] || CT.SHOP_WORDS.error); opts.toast(CT.SHOP_WORDS[res] || CT.SHOP_WORDS.error); }
        drawPanel();
      });
    }
    function drawPanel() {
      if (!panel) return;
      var a = look(), T = CT.DRESS_TABS, A = G.EH.AVATAR, h = '';
      $('dressTabs').innerHTML = T.map(function (t, i) { return '<button class="tab' + (i === tab ? ' sel' : '') + '" data-tab="' + i + '">' + t[0] + '</button>'; }).join('');
      T[tab][1].forEach(function (k) {
        var d = A[k];
        h += '<div class="lbl">' + d.label + '</div><div class="chips">';
        if (d.colors) d.colors.forEach(function (c) { h += '<button class="csw' + (a[k] === c ? ' sel' : '') + '" style="background:' + c + '" data-k="' + k + '" data-v="' + c + '" aria-label="' + d.label + '"></button>'; });
        else d.options.forEach(function (o) { h += '<button class="opt' + (a[k] === o.id ? ' sel' : '') + '" data-k="' + k + '" data-v="' + o.id + '">' + o.name + '</button>'; });
        h += '</div>';
      });
      $('dressOpts').innerHTML = h;
      var ac = acct();
      $('dressPrem').innerHTML = Object.keys(CT.PREMIUM).map(function (id) {
        var it = CT.SHOP_ITEMS[id], own = CT.ownsItem(ac, id), on = S.tryOn && S.tryOn.id === id;
        return '<div class="premcard' + (on ? ' on' : '') + '"><div class="premface">' + CT.PREMIUM[id].face + '</div><div class="premname">' + it.name + '</div>' +
          (own ? '<button class="btn primary" data-wear="' + id + '">Wear</button>' :
            '<div class="premprice">' + it.price + ' credits</div><button class="btn" data-try="' + id + '">Try on</button><button class="btn primary" data-buy="' + id + '">Buy</button>') + '</div>';
      }).join('');
    }
    function openDress() { if (!doc) return; if (!panel) buildPanel(); drawPanel(); panel.classList.remove('hidden'); if (opts.cover) opts.cover(true); opts.emit({ type: 'dress_open' }); }
    function closeDress() { if (panel) panel.classList.add('hidden'); if (opts.cover) opts.cover(false); }
    // leaving the shop: a premium outfit she only tried on goes back on the rack
    function leftShop() {
      if (panel && !panel.classList.contains('hidden')) closeDress();
      if (S.tryOn && !CT.ownsItem(acct(), S.tryOn.id)) { wear(S.tryOn.before); opts.toast('You gave the special outfit back to Ms. Stitch.'); }
      S.tryOn = null;
    }
    S.ui = { lost: drawLost, dress: openDress, left: leftShop, panel: function () { return panel; } };
    CT.clothesStats = function () {
      var n = 0, v = 0;
      [keeper].concat(crowd).forEach(function (o) { o.meshes().forEach(function (mm) { n++; v += mm.getTotalVertices(); }); });
      flashes.forEach(function (f) { n++; v += f.getTotalVertices(); });
      return { meshes: n, vertices: v };
    };
    var flashT = 0;
    CT.kitOn('tick', function (dt) {
      var ins = R.isInside(), here = ins === 'clothes_in', m = opts.me();
      keeper.frame(dt); crowd.forEach(function (c) { c.frame(dt); });
      if (here && CT.dist(m.x, m.z, keeper.x, keeper.z) < 5) keeper.face(m.x, m.z); else keeper.yaw = 0;
      lostNodes.forEach(function (nd) {
        var it = nd.metadata.it, show = S.active && !it.got && (nd.metadata.room ? here : !ins);
        nd.setEnabled(show); if (show) nd.rotation.y += dt * 1.2;
      });
      if (S.active && ctx && !(CT.vehBusy && CT.vehBusy())) CT.clothesLostTick(ctx, m);
      var running = here && S.run && !S.run.done, cheering = here && S.run;
      crowd.forEach(function (c) { if (cheering && c.emT <= 0) c.wave(); if (here) c.face(m.x, m.z); });
      flashT += dt;
      flashes.forEach(function (f, i) { f.setEnabled(!!running && ((flashT * 5 + i * 1.7) % 3) < 0.35); });
    });
    CT.kitOn('reset', function () { leftShop(); S.asked = false; S.held = false; S.run = null; });
  });

  if (typeof module !== 'undefined' && module.exports) module.exports = CT;
})(typeof globalThis !== 'undefined' ? globalThis : this);
