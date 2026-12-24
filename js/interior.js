/* Cutesy Town - interior.js (Your House: walk in the front door, and decorate your own room)
   What it holds:
     1. the room behind Your House's front door (CT.ROOMS.house): one big room, 300 m east of the town and out of sight,
        drawn like the Bank and the Airport rooms (the town hides while you are inside).
     2. the things you can put in it (CT.HOME_ITEMS: bed, sofa, table, chair, rug, lamp, plant, shelf, picture, teddy, ball,
        blocks), all simple shapes drawn here, and the paint colors for the walls and the floor.
     3. each player's room is saved in the database at cutesy/house/<uid> (owner writes, friends on the town list may look).
        If the database says no (its rule is not published yet) the room is still kept on this tablet.
     4. the front door: walk into it to go in. With friends in town, it asks whose house (yours, or a friend's to look at).
     5. design mode (page only): Decorate button, a drawer of big buttons, tap to add, drag to move, Turn, Color, Remove,
        paint walls and floor. Works with fingers (Android, iPad) and the mouse.
   The pink elevator to the dollhouse stays where it is, outside by the front door (house.js).
   No credits, no jobs. Sections 1-4 are DATA and LOGIC (the Node checks can load them); section 5 runs only on the page and
   is started by app.js (CT.interiorAttach) once the 3D view exists. */
(function (G) {
  'use strict';
  var CT = G.CT = G.CT || (typeof require === 'function' ? require('./core.js') : {});

  // ---------- 1. the room ----------
  // Room coordinates are relative to the room's middle, on the WORLD's axes (like bank.js): you come in at +z looking
  // toward -z, and +x is on your LEFT. The room is 14 m wide (x -7..7) and 12 m deep (z -6..6), walls 4 m tall.
  var RX = 300, RZ = 0, HW = 7, HD = 6, WALL_H = 4;
  function wall(x, z, w, ry) { return { x: x, z: z, w: w, h: WALL_H, ry: ry }; }
  CT.HOUSE_PATH = 'cutesy/house';
  CT.HOUSE_DOOR = { maxZ: 3.0, halfW: 0.9, outZ: 4.6, awayZ: 4.4, awayX: 2.6 };   // the front door (on its step), in Your House's own coordinates
  CT.ROOMS = CT.ROOMS || {};
  CT.ROOMS.house = {
    id: 'house_in', place: 'house', cx: RX, cz: RZ, minX: -HW, maxX: HW, minZ: -HD, maxZ: HD,
    spawn: { x: 0, z: 4.3 },                         // where you appear coming in (facing into the room)
    exit: { minX: -1.0, maxX: 1.0, minZ: 5.0 },      // walk back into the door to go out
    doorZone: { halfW: 1.3, minZ: 4.0 },             // nothing big may stand here, so the way out stays open
    walls: [wall(0, -HD, 2 * HW, Math.PI), wall(HW, 0, 2 * HD, Math.PI / 2), wall(-HW, 0, 2 * HD, -Math.PI / 2), wall(0, HD, 2 * HW, 0)],
    cols: [[0, -HD - 0.2, 2 * HW + 0.8, 0.4], [HW + 0.2, 0, 0.4, 2 * HD + 0.8], [-HW - 0.2, 0, 0.4, 2 * HD + 0.8], [0, HD + 0.2, 2 * HW + 0.8, 0.4]]
  };
  CT.ROOMS.house.colors = { wall: '#fbefd5', roof: '#e8879f', trim: '#ffffff', dark: '#5b4a56', door: '#9a6a43', sign: '#fffdf5', wood: '#8a6a4a' };
  // what never changes (render.js draws it with the other rooms). The walls and floor are drawn in section 5, so they can
  // be painted.
  CT.ROOMS.house.parts = function () {
    var P = [];
    function box(w, h, d, x, y, z, c) { P.push({ k: 'box', w: w, h: h, d: d, x: x, y: y, z: z, c: c }); }
    box(60, 0.1, 60, 0, -0.14, 0, '#bfae90');                                       // under everything (a camera behind a wall sees ground)
    // white baseboards
    box(2 * HW, 0.22, 0.08, 0, 0.11, -HD + 0.04, '#ffffff'); box(0.08, 0.22, 2 * HD, HW - 0.04, 0.11, 0, '#ffffff'); box(0.08, 0.22, 2 * HD, -HW + 0.04, 0.11, 0, '#ffffff');
    // the front wall's baseboards and door are seen only from inside (like the walls), so the camera can look in from behind
    function panel(w, h, x, y, z, c) { P.push({ k: 'wallIn', w: w, h: h, x: x, y: y, z: z, ry: 0, c: c }); }
    panel(HW - 1.1, 0.22, (HW + 1.1) / 2, 0.11, HD - 0.03, '#ffffff'); panel(HW - 1.1, 0.22, -(HW + 1.1) / 2, 0.11, HD - 0.03, '#ffffff');
    // the front door (you came in here), with a welcome mat and a "Way out" sign
    panel(1.95, 2.85, 0, 1.425, HD - 0.03, '#ffffff'); panel(1.6, 2.7, 0, 1.35, HD - 0.05, '#9a6a43'); panel(0.16, 0.16, -0.5, 1.25, HD - 0.07, '#ffd34d');
    box(2, 0.03, 1, 0, 0.016, HD - 0.75, '#e8879f');
    // two windows on the back wall and one on each side: white frames, sky glass, crossed bars
    function win(x, z, ry, w, h) {
      var s = Math.sin(ry), c = Math.cos(ry), dx = s * 0.05, dz = c * 0.05;
      P.push({ k: 'box', w: w + 0.3, h: h + 0.3, d: 0.1, x: x, y: 2.2, z: z, ry: ry, c: '#ffffff' });
      P.push({ k: 'box', w: w, h: h, d: 0.12, x: x + dx * 0.2, y: 2.2, z: z + dz * 0.2, ry: ry, c: '#bfe3f7' });
      P.push({ k: 'box', w: 0.1, h: h, d: 0.16, x: x + dx * 0.4, y: 2.2, z: z + dz * 0.4, ry: ry, c: '#ffffff' });
      P.push({ k: 'box', w: w, h: 0.1, d: 0.16, x: x + dx * 0.4, y: 2.2, z: z + dz * 0.4, ry: ry, c: '#ffffff' });
    }
    win(-3.6, -HD + 0.06, 0, 2, 1.5); win(3.6, -HD + 0.06, 0, 2, 1.5);
    win(HW - 0.06, -1.5, Math.PI / 2, 2, 1.5); win(-HW + 0.06, -1.5, Math.PI / 2, 2, 1.5);
    return P;
  };

  // ---------- 2. the things, and the paint ----------
  // w, d = how much floor it takes (meters, before turning); block = you bump into it; onWall = it hangs on the nearest
  // wall; c = its starting color (a number in CT.HOME_COLORS). Simple shapes only, drawn in section 5.
  CT.HOME_ITEMS = [
    { t: 'bed',     name: 'Bed',     icon: '\u{1F6CF}\uFE0F', w: 1.6, d: 2.4, block: true, c: 0 },
    { t: 'sofa',    name: 'Sofa',    icon: '\u{1F6CB}\uFE0F', w: 2.4, d: 1.0, block: true, c: 1 },
    { t: 'table',   name: 'Table',   icon: '\u{1F37D}\uFE0F', w: 1.6, d: 1.0, block: true, c: 7 },
    { t: 'chair',   name: 'Chair',   icon: '\u{1FA91}', w: 0.6, d: 0.6, block: true, c: 6 },
    { t: 'rug',     name: 'Rug',     icon: '\u{1F9F6}', w: 3.0, d: 2.0, block: false, c: 2 },
    { t: 'lamp',    name: 'Lamp',    icon: '\u{1F4A1}', w: 0.6, d: 0.6, block: true, c: 4 },
    { t: 'plant',   name: 'Plant',   icon: '\u{1FAB4}', w: 0.8, d: 0.8, block: true, c: 5 },
    { t: 'shelf',   name: 'Shelf',   icon: '\u{1F4DA}', w: 1.4, d: 0.5, block: true, c: 6 },
    { t: 'picture', name: 'Picture', icon: '\u{1F5BC}\uFE0F', w: 1.2, d: 0.2, block: false, c: 7, onWall: true },
    { t: 'teddy',   name: 'Teddy',   icon: '\u{1F9F8}', w: 0.7, d: 0.6, block: false, c: 7 },
    { t: 'ball',    name: 'Ball',    icon: '\u26BD', w: 0.6, d: 0.6, block: false, c: 5 },
    { t: 'blocks',  name: 'Blocks',  icon: '\u{1F9F1}', w: 0.9, d: 0.8, block: false, c: 0 }
  ];
  CT.homeItemDef = function (t) { for (var i = 0; i < CT.HOME_ITEMS.length; i++) if (CT.HOME_ITEMS[i].t === t) return CT.HOME_ITEMS[i]; return null; };
  // colors for the things (pink, purple, blue, mint, yellow, coral, white, wood)
  CT.HOME_COLORS = ['#f49ac1', '#b38be0', '#7fb2e5', '#8fd6b0', '#f6d365', '#f4897b', '#fbf7f0', '#a8774e'];
  CT.HOME_WALLS = ['#fbefd5', '#f9c9d6', '#dccdf4', '#c9ecd9', '#c9e2f7', '#fbf0b0', '#fbd7bd', '#fffaf2'];
  CT.HOME_FLOORS = ['#c9935f', '#e3c194', '#f2b8c6', '#bfaee6', '#a9d9bd', '#a9cbe8', '#b9b3ad', '#8a6a4a'];
  CT.HOME_MAX = 40;                // at most 40 things in one room (the database rule says the same: i0..i39)

  // the saved room: { v: 1, wall, floor, items: { i0: { t, x, z, r, c } }, at }. x and z are in tenths of a meter (whole
  // numbers, room coordinates), r = turns of 45 degrees (0-7), c = a color number (0-7).
  CT.homeNew = function () { return { v: 1, wall: CT.HOME_WALLS[0], floor: CT.HOME_FLOORS[0], items: {} }; };
  function hexOk(s, list) { return typeof s === 'string' && list.indexOf(s) >= 0; }
  function intIn(v, a, b) { v = Math.round(+v); return isFinite(v) ? Math.max(a, Math.min(b, v)) : null; }
  CT.homeClean = function (rec) {
    var out = CT.homeNew();
    if (!rec || typeof rec !== 'object') return out;
    if (hexOk(rec.wall, CT.HOME_WALLS)) out.wall = rec.wall;
    if (hexOk(rec.floor, CT.HOME_FLOORS)) out.floor = rec.floor;
    var items = rec.items && typeof rec.items === 'object' ? rec.items : {};
    Object.keys(items).forEach(function (k) {
      var it = items[k], m = /^i(\d{1,2})$/.exec(k);
      if (!m || +m[1] >= CT.HOME_MAX || !it || !CT.homeItemDef(it.t)) return;
      var x = intIn(it.x, -HW * 10, HW * 10), z = intIn(it.z, -HD * 10, HD * 10), r = intIn(it.r, 0, 7), c = intIn(it.c, 0, CT.HOME_COLORS.length - 1);
      if (x === null || z === null || r === null || c === null) return;
      out.items[k] = { t: it.t, x: x, z: z, r: r, c: c };
    });
    return out;
  };
  CT.homeFreeKey = function (rec) { for (var i = 0; i < CT.HOME_MAX; i++) if (!rec.items['i' + i]) return 'i' + i; return null; };
  // the floor box an item covers, in room meters: [minX, minZ, maxX, maxZ] (turned by 45-degree steps)
  CT.homeItemBox = function (it) {
    var d = CT.homeItemDef(it.t), a = it.r * Math.PI / 4, c = Math.abs(Math.cos(a)), s = Math.abs(Math.sin(a));
    var hx = (d.w * c + d.d * s) / 2, hz = (d.w * s + d.d * c) / 2, x = it.x / 10, z = it.z / 10;
    return [x - hx, z - hz, x + hx, z + hz];
  };
  // where a picture hangs: on the wall nearest to (x, z) meters, facing into the room. Returns { x, z, r } (meters, turns).
  CT.homeWallSpot = function (x, z) {
    var half = 0.7, gap = 0.08, cand = [
      { d: HD + z, x: CT.clamp(x, -HW + half, HW - half), z: -HD + gap, r: 0 },       // back wall
      { d: HW - x, x: HW - gap, z: CT.clamp(z, -HD + half, HD - half), r: 6 },        // left wall (+x), facing -x
      { d: HW + x, x: -HW + gap, z: CT.clamp(z, -HD + half, HD - half), r: 2 },       // right wall (-x), facing +x
      { d: HD - z, x: CT.clamp(x, -HW + half, HW - half), z: HD - gap, r: 4 }         // front wall (by the door)
    ];
    cand.sort(function (a, b) { return a.d - b.d; });
    var w = cand[0];
    if (w.r === 4 && Math.abs(w.x) < 1.7) w.x = w.x < 0 ? -1.7 : 1.7;                  // not over the door
    return { x: w.x, z: w.z, r: w.r };
  };
  // keep an item inside the room (and big things out of the doorway). Changes it.x, it.z (and it.r for pictures).
  CT.homeKeepIn = function (it) {
    var def = CT.homeItemDef(it.t);
    if (def.onWall) { var s = CT.homeWallSpot(it.x / 10, it.z / 10); it.x = Math.round(s.x * 10); it.z = Math.round(s.z * 10); it.r = s.r; return it; }
    var b = CT.homeItemBox(it), x = it.x / 10, z = it.z / 10, m = 0.1;
    if (b[0] < -HW + m) x += -HW + m - b[0]; if (b[2] > HW - m) x -= b[2] - (HW - m);
    if (b[1] < -HD + m) z += -HD + m - b[1]; if (b[3] > HD - m) z -= b[3] - (HD - m);
    var dz = CT.ROOMS.house.doorZone;
    if (def.block) {
      var hx = (b[2] - b[0]) / 2, hz = (b[3] - b[1]) / 2;
      if (Math.abs(x) - hx < dz.halfW && z + hz > dz.minZ) z = dz.minZ - hz;           // the way out stays open
    }
    it.x = Math.round(x * 10); it.z = Math.round(z * 10);
    return it;
  };
  function overlap(a, b) { return a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3]; }
  // a new item: the first free spot near the middle of the room
  CT.homeAddItem = function (rec, t) {
    var def = CT.homeItemDef(t), key = CT.homeFreeKey(rec);
    if (!def || !key) return null;
    var it = { t: t, x: 0, z: 0, r: 0, c: def.c };
    if (def.onWall) { it.z = -50; return (rec.items[key] = CT.homeKeepIn(it)) && key; }
    var spots = [[0, 0], [0, -20], [-25, 0], [25, 0], [0, 20], [-25, -25], [25, -25], [-25, 20], [25, 20], [-45, 0], [45, 0], [0, -40], [-45, -35], [45, -35]];
    var others = Object.keys(rec.items).map(function (k) { return rec.items[k]; }).filter(function (o) { return t !== 'rug' && o.t !== 'rug' && !CT.homeItemDef(o.t).onWall; });   // a rug may go under things
    for (var i = 0; i < spots.length; i++) {
      it.x = spots[i][0]; it.z = spots[i][1]; CT.homeKeepIn(it);
      var bx = CT.homeItemBox(it);
      if (!others.some(function (o) { return overlap(bx, CT.homeItemBox(o)); })) break;
    }
    rec.items[key] = it;
    return key;
  };
  // the floor boxes you bump into, in WORLD coordinates
  CT.homeBlockBoxes = function (rec) {
    var r = CT.ROOMS.house, out = [];
    Object.keys(rec.items).forEach(function (k) {
      var it = rec.items[k]; if (!CT.homeItemDef(it.t).block) return;
      var b = CT.homeItemBox(it); out.push([r.cx + b[0], r.cz + b[1], r.cx + b[2], r.cz + b[3]]);
    });
    return out;
  };

  // ---------- 3. the room in the database (and a copy on this tablet) ----------
  // CT.homeShown = the room you see right now: { uid, mine, rec }. Section 5 draws it.
  CT.homeShown = { uid: null, mine: true, rec: CT.homeNew(), nick: '' };

  // ---------- 4. the front door, and the room as an area ----------
  function housePlace() { return CT.placeById('house'); }
  CT.homeDoorLocal = function (x, z) { return CT.placeLocal(housePlace(), x, z); };
  function wrap(a) { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; }
  var D = { asking: false, held: false };
  CT.NPC_NAMES = CT.NPC_NAMES || {};
  CT.NPC_NAMES.homeDoor = 'Front door';
  CT.BIG_ASK = CT.BIG_ASK || {}; CT.BIG_ASK.homeDoor = 1;
  CT.homeHooks = { friends: function () { return []; }, saved: function () { return []; }, enter: function () {}, leave: function () {} };   // section 5 fills these
  CT.HOME_VISIT_MAX = 5;           // at most 5 houses to visit on the question (the buttons must fit)
  CT.homeGoIn = function (ctx, who) {      // who = null (my house) or { uid, nick } (a friend's, to look at)
    var r = CT.ROOMS.house, w = CT.roomToWorld(r, r.spawn.x, r.spawn.z);
    D.asking = false; D.held = false; ctx.hush('homeDoor');
    CT.homeHooks.enter(who);
    ctx.emit({ type: 'door', place: 'house', to: 'in', visit: !!who });
    ctx.teleport(w.x, w.z, Math.PI, 0);
  };
  function doorTick(ctx) {
    var m = ctx.me(), l = CT.homeDoorLocal(m.x, m.z), H = CT.HOUSE_DOOR;
    if (l.z > H.awayZ || Math.abs(l.x) > H.awayX) { if (D.asking) { D.asking = false; ctx.hush('homeDoor'); } D.held = false; return; }
    if (D.asking || D.held || !(l.z < H.maxZ && l.z > 0 && Math.abs(l.x) < H.halfW)) return;
    if (CT.homeHooks.refreshSaved) CT.homeHooks.refreshSaved();      // at most once a minute
    // friends in town, then every other player with a saved house (online or not: Mike 12/22, look only)
    var friends = CT.homeHooks.friends(), saved = CT.homeHooks.saved ? CT.homeHooks.saved() : [], seen = {};
    friends.forEach(function (f) { seen[f.uid] = 1; });
    friends = friends.concat(saved.filter(function (f) { return !seen[f.uid]; })).slice(0, CT.HOME_VISIT_MAX);
    if (!friends.length) { CT.homeGoIn(ctx, null); return; }
    // whose house? (yours to decorate, or a friend's to look at)
    D.asking = true;
    var choices = [{ id: 'me', face: '\u{1F3E0}', word: 'My house' }];
    friends.forEach(function (f, i) { choices.push({ id: 'f' + i, face: '\u{1F440}', word: 'Visit ' + f.nick }); });
    choices.push({ id: 'stay', face: '\u{1F333}', word: 'Stay outside' });
    ctx.talk('homeDoor', 'Whose house?', choices, function (id) {
      if (!D.asking) return;
      if (id === 'me') CT.homeGoIn(ctx, null);
      else if (id === 'stay') { D.asking = false; D.held = true; ctx.hush('homeDoor'); }
      else CT.homeGoIn(ctx, friends[+id.slice(1)]);
    });
  }
  CT.homeDoorState = function () { return { asking: D.asking, held: D.held }; };
  // Your House keeps the elevator (house.js); the front door is added on top
  var outside = CT.areas.house;
  CT.areas.house = {
    enter: function (ctx) { ctx.say('Your House: walk in the front door, or take the pink elevator!'); if (CT.homeHooks.refreshSaved) CT.homeHooks.refreshSaved(); },
    leave: function (ctx) { if (D.asking) ctx.hush('homeDoor'); D.asking = false; D.held = false; if (outside) outside.leave(ctx); },
    tick: function (ctx, dt) { if (outside) outside.tick(ctx, dt); doorTick(ctx); }
  };
  CT.areas.house_in = {
    enter: function (ctx) { var s = CT.homeShown; if (CT.homeHooks.ui) CT.homeHooks.ui(); ctx.say(s.mine ? 'Your House! Tap Decorate to make it yours.' : 'Visiting ' + (s.nick || 'a friend') + '\'s house'); },
    leave: function () { CT.homeHooks.leave(); },
    tick: function (ctx) {
      var r = CT.ROOMS.house, m = ctx.me(), me = { x: m.x - r.cx, z: m.z - r.cz };
      if (CT.homeHooks.designing && CT.homeHooks.designing()) return;
      if (me.z > r.exit.minZ && me.x > r.exit.minX && me.x < r.exit.maxX) {
        var p = housePlace(), o = CT.toWorld(p, 0, CT.HOUSE_DOOR.outZ);
        D.held = true;                         // standing outside the door does not ask again until she steps away
        ctx.emit({ type: 'door', place: 'house', to: 'out' });
        ctx.teleport(o.x, o.z, wrap(p.face), wrap(p.face + Math.PI));
      }
    }
  };
  var oldReset = CT.houseReset;
  CT.houseReset = function () { if (oldReset) oldReset(); D.asking = false; D.held = false; if (CT.homeHooks.reset) CT.homeHooks.reset(); };
  // How to play / the area list: the room is NOT added to CT.AREA_IDS (that number goes to friends, and the database
  // rules may cap it). Inside your house you send 0 ("street"), and section 5 keeps friends in their own houses unseen.

  // ---------- 5. the page: drawing the room, design mode, saving ----------
  // opts: { R, input, canvas, db(), uid(), TS(), toast(t), fake, store (localStorage) }
  CT.interiorAttach = function (opts) {
    if (CT.homeAttached || typeof document === 'undefined' || !G.BABYLON) return;
    CT.homeAttached = true;
    var B = G.BABYLON, V3 = B.Vector3, C3 = B.Color3, R = opts.R, scene = R.scene, room = CT.ROOMS.house;
    function $(id) { return document.getElementById(id); }
    function rgb(h) { var n = parseInt(String(h).replace('#', ''), 16); return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]; }
    function c3(h) { var a = rgb(h); return new C3(a[0], a[1], a[2]); }

    // --- the room's root (only shown while you are inside), the paintable walls and floor ---
    var root = new B.TransformNode('home_root', scene);
    root.position.set(room.cx, 0, room.cz);
    var wallMat = new B.StandardMaterial('home_wall', scene); wallMat.specularColor = new C3(0, 0, 0);
    var floorMat = new B.StandardMaterial('home_floor', scene); floorMat.specularColor = new C3(0.04, 0.04, 0.04);
    var floorTex = new B.DynamicTexture('home_floort', { width: 512, height: 512 }, scene, true);
    floorTex.wrapU = floorTex.wrapV = B.Texture.WRAP_ADDRESSMODE;          // a DynamicTexture clamps unless told to repeat
    floorMat.diffuseTexture = floorTex;
    room.walls.forEach(function (w, i) {
      var p = B.MeshBuilder.CreatePlane('home_w' + i, { width: w.w, height: w.h }, scene);
      p.material = wallMat; p.parent = root; p.position.set(w.x, w.h / 2, w.z); p.rotation.y = w.ry; p.isPickable = false;
    });
    // the "Way out" sign over the door, seen only from inside
    (function () {
      var t = new B.DynamicTexture('home_wayt', { width: 512, height: 128 }, scene, true), g = t.getContext();
      g.fillStyle = '#fffdf5'; g.fillRect(0, 0, 512, 128); g.strokeStyle = '#e8879f'; g.lineWidth = 10; g.strokeRect(5, 5, 502, 118);
      g.fillStyle = '#5b4a56'; g.font = 'bold 70px "Trebuchet MS", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('Way out', 256, 68); t.update();
      var m = new B.StandardMaterial('home_waym', scene); m.diffuseTexture = t; m.emissiveColor = new C3(0.55, 0.55, 0.55); m.specularColor = new C3(0, 0, 0);
      var sp = B.MeshBuilder.CreatePlane('home_way', { width: 1.8, height: 0.45 }, scene);
      sp.material = m; sp.parent = root; sp.position.set(0, 3.25, HD - 0.06); sp.isPickable = false;
    })();
    var floor = B.MeshBuilder.CreateGround('home_f', { width: 2 * HW, height: 2 * HD }, scene);
    floor.material = floorMat; floor.parent = root; floor.position.y = 0.002; floor.isPickable = false;
    function paintFloor(hex) {
      var g = floorTex.getContext(), a = rgb(hex), S = 512;
      function shade(k) { return 'rgb(' + Math.round(a[0] * 255 * k) + ',' + Math.round(a[1] * 255 * k) + ',' + Math.round(a[2] * 255 * k) + ')'; }
      g.fillStyle = shade(1); g.fillRect(0, 0, S, S);
      g.strokeStyle = shade(0.86); g.lineWidth = 3;
      for (var y = 0; y <= S; y += 64) { g.beginPath(); g.moveTo(0, y); g.lineTo(S, y); g.stroke(); }          // planks
      for (var row = 0; row < 8; row++) for (var x = (row % 2) * 128; x < S; x += 256) { g.beginPath(); g.moveTo(x, row * 64); g.lineTo(x, row * 64 + 64); g.stroke(); }
      floorTex.update();
      floorTex.uScale = 2; floorTex.vScale = 2;
    }
    var shownWall = null, shownFloor = null;
    function paint(rec) {
      if (rec.wall !== shownWall) { shownWall = rec.wall; wallMat.diffuseColor = c3(rec.wall); wallMat.emissiveColor = c3(rec.wall).scale(0.18); }
      if (rec.floor !== shownFloor) { shownFloor = rec.floor; paintFloor(rec.floor); floorMat.emissiveColor = c3(rec.floor).scale(0.08); }
    }

    // --- the things: simple low-poly shapes (flat shading, painted vertex colors, like render.js) ---
    var vmat = new B.StandardMaterial('home_vc', scene); vmat.diffuseColor = new C3(1, 1, 1); vmat.specularColor = new C3(0.03, 0.03, 0.03);
    function finish(m, col, pos, rot, scl) {
      if (scl) m.scaling = new V3(scl[0], scl[1], scl[2]);
      if (rot) m.rotation = new V3(rot[0], rot[1], rot[2]);
      if (pos) m.position = new V3(pos[0], pos[1], pos[2]);
      m.bakeCurrentTransformIntoVertices(); m.convertToFlatShadedMesh();
      var n = m.getTotalVertices(), cols = new Float32Array(n * 4), c = typeof col === 'string' ? rgb(col) : col;
      for (var i = 0; i < n; i++) { cols[i * 4] = c[0]; cols[i * 4 + 1] = c[1]; cols[i * 4 + 2] = c[2]; cols[i * 4 + 3] = 1; }
      m.setVerticesData(B.VertexBuffer.ColorKind, cols);
      return m;
    }
    function lighter(hex, k) { var a = rgb(hex); return [a[0] + (1 - a[0]) * k, a[1] + (1 - a[1]) * k, a[2] + (1 - a[2]) * k]; }
    function darker(hex, k) { var a = rgb(hex); return [a[0] * k, a[1] * k, a[2] * k]; }
    var WOOD = '#a8774e', WHITE = '#fbf7f0';
    // each model, in its own coordinates (front = +z), built from boxes (b), cylinders (cy) and balls (bl)
    function model(t, main) {
      var L = [];
      function b(w, h, d, x, y, z, col, ry) { L.push(finish(B.MeshBuilder.CreateBox('p', { width: w, height: h, depth: d }, scene), col, [x, y, z], [0, ry || 0, 0])); }
      function cy(h, dt, db, tess, x, y, z, col) { L.push(finish(B.MeshBuilder.CreateCylinder('p', { height: h, diameterTop: dt, diameterBottom: db, tessellation: tess }, scene), col, [x, y + h / 2, z])); }
      function bl(r, x, y, z, col, sx, sy, sz) { L.push(finish(B.MeshBuilder.CreateIcoSphere('p', { radius: r, subdivisions: 2 }, scene), col, [x, y, z], null, [sx || 1, sy || 1, sz || 1])); }
      switch (t) {
        case 'bed':
          b(1.6, 0.4, 2.4, 0, 0.2, 0, WOOD); b(1.5, 0.26, 2.3, 0, 0.52, 0, WHITE);
          b(1.56, 0.12, 1.5, 0, 0.68, 0.4, main); b(1.56, 0.1, 0.25, 0, 0.7, -0.4, lighter(main, 0.45));
          b(1.0, 0.2, 0.5, 0, 0.74, -0.82, '#ffffff'); b(1.6, 1.3, 0.16, 0, 0.65, -1.14, lighter(main, 0.2)); b(1.6, 0.6, 0.12, 0, 0.3, 1.16, WOOD);
          bl(0.12, -0.5, 1.32, -1.14, '#ffd34d'); bl(0.12, 0.5, 1.32, -1.14, '#ffd34d');
          break;
        case 'sofa':
          b(2.4, 0.42, 1.0, 0, 0.27, 0, main); b(2.4, 0.85, 0.28, 0, 0.72, -0.36, main);
          b(0.26, 0.72, 1.0, 1.07, 0.42, 0, darker(main, 0.92)); b(0.26, 0.72, 1.0, -1.07, 0.42, 0, darker(main, 0.92));
          b(0.92, 0.18, 0.74, 0.46, 0.56, 0.08, lighter(main, 0.3)); b(0.92, 0.18, 0.74, -0.46, 0.56, 0.08, lighter(main, 0.3));
          b(0.45, 0.4, 0.14, 0.55, 0.85, -0.18, '#ffffff', 0.15);
          [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (s) { b(0.1, 0.08, 0.1, s[0] * 1.08, 0.04, s[1] * 0.4, WOOD); });
          break;
        case 'table':
          b(1.6, 0.1, 1.0, 0, 0.74, 0, main);
          [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (s) { b(0.1, 0.7, 0.1, s[0] * 0.68, 0.35, s[1] * 0.38, darker(main, 0.8)); });
          cy(0.16, 0.16, 0.12, 8, 0.4, 0.79, 0, '#ffffff'); bl(0.09, 0.4, 1.02, 0, '#f49ac1');   // a little vase with a flower
          break;
        case 'chair':
          b(0.6, 0.08, 0.6, 0, 0.46, 0, main); b(0.6, 0.62, 0.08, 0, 0.8, -0.26, main);
          [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (s) { b(0.07, 0.44, 0.07, s[0] * 0.25, 0.22, s[1] * 0.25, darker(main, 0.8)); });
          break;
        case 'rug':
          b(3.0, 0.03, 2.0, 0, 0.016, 0, main); b(2.5, 0.034, 1.5, 0, 0.018, 0, '#ffffff'); b(2.0, 0.038, 1.0, 0, 0.02, 0, lighter(main, 0.35));
          break;
        case 'lamp':
          cy(0.06, 0.46, 0.46, 12, 0, 0, 0, WOOD); cy(1.45, 0.06, 0.06, 8, 0, 0.06, 0, '#ffffff');
          bl(0.14, 0, 1.4, 0, '#fff2a8'); cy(0.5, 0.36, 0.62, 12, 0, 1.3, 0, main);
          break;
        case 'plant':
          cy(0.55, 0.62, 0.42, 10, 0, 0, 0, main); cy(0.06, 0.6, 0.6, 10, 0, 0.53, 0, '#6b4a2e');
          bl(0.42, 0, 1.0, 0, '#4f9a52'); bl(0.3, 0.22, 1.35, 0.08, '#5cae5e'); bl(0.28, -0.24, 1.25, -0.06, '#6fd36a');
          break;
        case 'shelf':
          b(0.08, 2.0, 0.46, 0.66, 1.0, 0, main); b(0.08, 2.0, 0.46, -0.66, 1.0, 0, main); b(1.4, 2.0, 0.05, 0, 1.0, -0.2, lighter(main, 0.1));
          [0.04, 0.7, 1.36, 1.98].forEach(function (y) { b(1.32, 0.06, 0.44, 0, y, 0, main); });
          ['#e75ea8', '#3b82f6', '#f2c12e', '#5cb85c', '#8b5cf6', '#f08a24'].forEach(function (c, i) { b(0.13, 0.42 + (i % 3) * 0.05, 0.3, -0.5 + i * 0.16, 0.95 + (i % 3) * 0.025, 0.02, c); });
          b(0.3, 0.3, 0.3, 0.35, 1.55, 0.02, '#f6d365'); bl(0.13, -0.35, 1.52, 0.02, '#f4897b');
          break;
        case 'picture':
          b(1.2, 0.9, 0.06, 0, 0, 0, main); b(1.0, 0.7, 0.07, 0, 0, 0.005, '#bfe7f8');
          b(1.0, 0.24, 0.075, 0, -0.23, 0.008, '#8fd18a'); bl(0.1, 0.28, 0.16, 0.05, '#ffd34d', 1, 1, 0.3);
          b(0.26, 0.2, 0.08, -0.22, -0.08, 0.012, '#fbf7f0'); b(0.3, 0.12, 0.085, -0.22, 0.06, 0.012, '#e8879f', Math.PI / 4 * 0);
          break;
        case 'teddy':
          bl(0.28, 0, 0.3, 0, main, 1, 1.05, 0.9); bl(0.21, 0, 0.72, 0.02, main);
          bl(0.08, 0.15, 0.89, 0, darker(main, 0.85)); bl(0.08, -0.15, 0.89, 0, darker(main, 0.85));
          bl(0.08, 0, 0.68, 0.19, '#fbf7f0'); bl(0.1, 0.22, 0.38, 0.08, main); bl(0.1, -0.22, 0.38, 0.08, main);
          bl(0.11, 0.13, 0.1, 0.16, main); bl(0.11, -0.13, 0.1, 0.16, main);
          bl(0.03, 0.07, 0.77, 0.19, '#3d3350'); bl(0.03, -0.07, 0.77, 0.19, '#3d3350'); bl(0.06, 0, 0.5, 0.25, '#e75ea8', 1, 1, 0.5);
          break;
        case 'ball':
          bl(0.3, 0, 0.3, 0, main); b(0.62, 0.08, 0.62, 0, 0.3, 0, '#ffffff', Math.PI / 4);
          break;
        case 'blocks':
          b(0.36, 0.36, 0.36, -0.2, 0.18, 0.05, main, 0.2); b(0.36, 0.36, 0.36, 0.2, 0.18, -0.05, '#f6d365', -0.15); b(0.34, 0.34, 0.34, 0, 0.54, 0, '#7fb2e5', 0.5);
          break;
      }
      var m = B.Mesh.MergeMeshes(L, true, true, undefined, false, false);
      m.material = vmat;
      return m;
    }
    var meshes = {}, meshKey = {};     // item key -> mesh, and what it was built from
    function placeMesh(k, it) {
      var m = meshes[k], def = CT.homeItemDef(it.t);
      m.position.set(it.x / 10, def.onWall ? 2.2 : 0, it.z / 10);
      m.rotation.y = it.r * Math.PI / 4;
    }
    function buildItem(k, it) {
      if (meshes[k]) meshes[k].dispose();
      var m = model(it.t, CT.HOME_COLORS[it.c]);
      m.name = 'home_' + k; m.parent = root; m.isPickable = true; m.metadata = { homeKey: k };
      meshes[k] = m; meshKey[k] = it.t + '|' + it.c;
      placeMesh(k, it);
    }
    function draw(rec) {
      paint(rec);
      Object.keys(meshes).forEach(function (k) { if (!rec.items[k]) { meshes[k].dispose(); delete meshes[k]; delete meshKey[k]; } });
      Object.keys(rec.items).forEach(function (k) {
        var it = rec.items[k];
        if (!meshes[k] || meshKey[k] !== it.t + '|' + it.c) buildItem(k, it); else placeMesh(k, it);
      });
      markSel();
    }

    // --- the pink ring under the thing you picked ---
    var selKey = null;
    var ringMat = new B.StandardMaterial('home_ring', scene);
    ringMat.diffuseColor = new C3(0.95, 0.4, 0.7); ringMat.emissiveColor = new C3(0.95, 0.4, 0.7); ringMat.disableLighting = true;
    var ring = B.MeshBuilder.CreateTorus('home_sel', { diameter: 1, thickness: 0.07, tessellation: 40 }, scene);
    ring.material = ringMat; ring.parent = root; ring.isPickable = false; ring.setEnabled(false);
    var frameSel = B.MeshBuilder.CreateBox('home_self', { width: 1.45, height: 1.15, depth: 0.03 }, scene);
    frameSel.material = ringMat; frameSel.parent = root; frameSel.isPickable = false; frameSel.setEnabled(false);
    function markSel() {
      var it = selKey && CT.homeShown.rec.items[selKey];
      ring.setEnabled(false); frameSel.setEnabled(false);
      if (!it) return;
      var def = CT.homeItemDef(it.t);
      if (def.onWall) {
        frameSel.setEnabled(true); frameSel.rotation.y = it.r * Math.PI / 4;
        var a = it.r * Math.PI / 4; frameSel.position.set(it.x / 10 - Math.sin(a) * 0.03, 2.2, it.z / 10 - Math.cos(a) * 0.03);
      } else {
        var bx = CT.homeItemBox(it), w = bx[2] - bx[0], d = bx[3] - bx[1];
        ring.setEnabled(true); ring.position.set(it.x / 10, 0.05, it.z / 10); ring.scaling.set(w + 0.4, 1, d + 0.4);
      }
    }

    // --- which room is shown: mine (to decorate) or a friend's (to look at) ---
    var me = { uid: null, ref: null, fn: null, dirty: false, saveT: null, saveWarned: false, denied: false };
    var view = { ref: null, fn: null };
    function localKey(uid) { return 'cutesy_town_house_' + uid; }
    function localGet(uid) { try { return opts.store ? JSON.parse(opts.store.getItem(localKey(uid)) || 'null') : null; } catch (e) { return null; } }
    function localPut(uid, rec) { try { if (opts.store) opts.store.setItem(localKey(uid), JSON.stringify(rec)); } catch (e) { /* full or private */ } }
    function stopView() { if (view.ref && view.fn) view.ref.off('value', view.fn); view.ref = null; view.fn = null; }
    function show(uid, mine, rec, nick) { CT.homeShown = { uid: uid, mine: mine, rec: CT.homeClean(rec), nick: nick || '' }; draw(CT.homeShown.rec); }
    function watchMine() {
      var uid = opts.uid(), db = opts.db();
      if (!uid || !db) return;
      if (me.uid === uid && me.ref) return;
      if (me.ref && me.fn) me.ref.off('value', me.fn);
      me = { uid: uid, ref: db.ref(CT.HOUSE_PATH + '/' + uid), fn: null, dirty: false, saveT: null, saveWarned: false, denied: false, got: false, rec: CT.homeClean(localGet(uid)) };
      var mine = me;
      mine.fn = function (sn) {
        if (me !== mine) return;
        var v = sn.val(); mine.got = true;
        if (v !== null && (!v.n || v.n !== (opts.nick ? CT.cleanNick(opts.nick()) : v.n))) sendNick(mine);
        if (v === null) { if (Object.keys(mine.rec.items).length || mine.rec.wall !== CT.HOME_WALLS[0] || mine.rec.floor !== CT.HOME_FLOORS[0]) save(); }   // only on this tablet so far: send it up
        else if (!mine.dirty && !drag) { mine.rec = CT.homeClean(v); localPut(uid, mine.rec); }
        if (CT.homeShown.mine && CT.homeShown.uid === uid && !drag && !mine.dirty) show(uid, true, mine.rec);
      };
      mine.ref.on('value', mine.fn, function () { mine.denied = true; });     // no rule yet: this tablet's copy is used
    }
    function save() {
      if (!me.uid) return;
      me.dirty = true;
      localPut(me.uid, me.rec);
      clearTimeout(me.saveT);
      var mine = me;
      mine.saveT = setTimeout(function () {
        var rec = CT.homeClean(mine.rec); rec.at = opts.TS();
        Promise.resolve(mine.ref.set(rec)).then(function () { mine.dirty = false; nickSent = ''; sendNick(mine); }, function () {
          mine.dirty = false;
          if (!mine.saveWarned) { mine.saveWarned = true; opts.toast('Your house is saved on this tablet for now.'); }
        });
      }, 600);
    }
    function openMine() {
      stopView(); watchMine();
      show(me.uid, true, me.rec);
    }
    function openFriend(f) {
      stopView();
      show(f.uid, false, CT.homeNew(), f.nick);
      var db = opts.db(); if (!db) return;
      view.ref = db.ref(CT.HOUSE_PATH + '/' + f.uid);
      view.fn = function (sn) { if (CT.homeShown.uid === f.uid && !CT.homeShown.mine) show(f.uid, false, sn.val(), f.nick); };
      view.ref.on('value', view.fn, function () { opts.toast(f.nick + '\'s house is closed for visits right now.'); });
    }

    // --- friends in town (for the "Whose house?" question): from the seats, without me ---
    var seats = {};
    (function () {
      var db = opts.db(); if (!db) return;
      db.ref(CT.SEAT_PATH).on('value', function (sn) { seats = sn.val() || {}; }, function () { seats = {}; });
    })();
    function friendsNow() {
      var uid = opts.uid(), seen = {}, out = [], now = Date.now();
      for (var i = 0; i < CT.C.MAX_PLAYERS; i++) {
        var s = seats[i];
        if (!s || !s.u || s.u === uid || seen[s.u]) continue;
        if (+s.at && Math.abs(now - s.at) > CT.STALE * 2) continue;
        seen[s.u] = 1; out.push({ uid: s.u, nick: (CT.namesGet && CT.namesGet(s.u)) || CT.cleanNick(s.n) || 'Friend', seat: i });
      }
      return out;
    }
    CT.homeHooks.friends = friendsNow;
    CT.homeHooks.uid = function () { return opts.uid ? opts.uid() : null; };     // who I am (westhouse.js: is the West House mine?)

    // --- every saved house (cutesy/house/<uid>), online or not, for the "Whose house?" question (look only) ---
    // Names: cutesy/xmas/names/<uid> (set by Mike) wins, then the town nickname she is using now (seat), then the nickname
    // saved with her house (n), then her dollhouse listing (cutesy/home/<uid>/n). One read of each, again at most once a minute.
    // Reading the whole of cutesy/house needs its rule to allow it; until then the houses of players listed in
    // cutesy/home or cutesy/xmas/names (and the friends in town) are read one by one.
    var savedList = [], savedAt = 0, savedBusy = false;
    function okUid(u) { return typeof u === 'string' && /^[A-Za-z0-9_-]{1,128}$/.test(u); }
    function onceVal(path) { var db = opts.db(); return db ? Promise.resolve(db.ref(path).once('value')).then(function (sn) { return sn.val(); }, function () { return null; }) : Promise.resolve(null); }
    function refreshSaved(force) {
      var db = opts.db(), uid = opts.uid();
      if (!db || !uid || savedBusy || (!force && Date.now() - savedAt < 60000)) return Promise.resolve(savedList);
      savedBusy = true;
      return Promise.all([onceVal('cutesy/xmas/names'), onceVal('cutesy/home')]).then(function (r) {
        var names = r[0] || {}, homes = r[1] || {};
        return Promise.resolve(db.ref(CT.HOUSE_PATH).once('value')).then(function (sn) { return sn.val() || {}; }, function () {
          var all = {}, ids = Object.keys(homes).concat(Object.keys(names)), i, s;
          for (i = 0; i < CT.C.MAX_PLAYERS; i++) { s = seats[i]; if (s && s.u) ids.push(s.u); }
          return Promise.all(ids.filter(function (u, k) { return okUid(u) && u !== uid && ids.indexOf(u) === k; }).map(function (u) {
            return onceVal(CT.HOUSE_PATH + '/' + u).then(function (v) { if (v) all[u] = v; });
          })).then(function () { return all; });
        }).then(function (houses) {
          var online = {}; friendsNow().forEach(function (f) { online[f.uid] = f.nick; });
          savedList = Object.keys(houses).filter(function (u) { return okUid(u) && u !== uid && houses[u] && typeof houses[u] === 'object'; }).map(function (u) {
            var h = houses[u], nm = typeof names[u] === 'string' && /^[A-Za-z][A-Za-z' ]{0,23}$/.test(names[u]) ? names[u] : '';
            var nick = (CT.namesGet && CT.namesGet(u)) || nm || online[u] || CT.cleanNick(h.n) || (homes[u] && typeof homes[u].n === 'string' && /^[A-Za-z][A-Za-z' ]{0,23}$/.test(homes[u].n) ? homes[u].n : '') || 'a friend';
            return { uid: u, nick: nick, saved: true };
          }).sort(function (a, b) { return a.nick < b.nick ? -1 : a.nick > b.nick ? 1 : 0; });
          savedAt = Date.now(); savedBusy = false; return savedList;
        });
      }).catch(function () { savedBusy = false; return savedList; });
    }
    CT.homeHooks.saved = function () { return savedList; };
    CT.homeHooks.refreshSaved = refreshSaved;
    // her town nickname goes with her house (n), so friends see whose it is when she is not in town. A separate small write:
    // until the rule knows n it is refused, and the house itself still saves as before.
    var nickSent = '';
    function sendNick(mine) {
      var n = opts.nick ? CT.cleanNick(opts.nick()) : '';
      if (!n || !mine || !mine.ref || nickSent === mine.uid + '|' + n) return;
      nickSent = mine.uid + '|' + n;
      Promise.resolve(mine.ref.child('n').set(n)).catch(function () { /* the rule does not know n yet */ });
    }
    CT.homeHooks.enter = function (who) { if (who) openFriend(who); else openMine(); refreshUi(); };
    CT.homeHooks.leave = function () { setDesign(false); stopView(); refreshUi(); };
    CT.homeHooks.reset = function () { setDesign(false); stopView(); };
    CT.homeHooks.designing = function () { return design.on; };
    CT.homeHooks.ui = function () { refreshUi(); };

    // --- walking: bump into the big things in your room (wraps CT.moveCircle; outside the room nothing changes) ---
    var moveCircle = CT.moveCircle;
    CT.moveCircle = function (world, x, z, dx, dz, r) {
      var n = moveCircle(world, x, z, dx, dz, r);
      if (CT.roomAt(x, z) !== room) return n;
      var boxes = CT.homeBlockBoxes(CT.homeShown.rec);
      if (!boxes.length) return n;
      var w2 = { boxes: boxes };
      if (CT.blocked(w2, x, z, r)) return n;                 // already in one (it was just put there): let her walk out
      if (!CT.blocked(w2, n.x, n.z, r)) return n;
      if (!CT.blocked(w2, n.x, z, r)) return { x: n.x, z: z };
      if (!CT.blocked(w2, x, n.z, r)) return { x: x, z: n.z };
      return { x: x, z: z };
    };

    // --- design mode: the camera looks down into the room like a dollhouse; drag things around ---
    var design = { on: false, yaw: 0, tab: 'things' };
    var cam = R.camera;
    var fullView = new B.Viewport(0, 0, 1, 1);
    scene.onBeforeRenderObservable.add(function () {
      if (!design.on) { if (cam.viewport.y !== 0 || cam.viewport.height !== 1) cam.viewport = fullView.clone(); return; }
      // the room is drawn in the part of the screen above the drawer, so nothing hides behind the buttons
      var dr = $('homeDrawer'), ch = Math.max(1, opts.canvas.clientHeight), low = dr ? Math.min(0.6, (dr.offsetHeight + 16) / ch) : 0;
      if (Math.abs(cam.viewport.y - low) > 0.002) cam.viewport = new B.Viewport(0, low, 1, 1 - low);
      var W = R.engine.getRenderWidth(), H = R.engine.getRenderHeight() * (1 - low), a = W / Math.max(1, H);
      var dist = a >= 1.25 ? 16 : a >= 0.9 ? 18 : 22, pitch = 0.98;
      var tx = room.cx, tz = room.cz + (a >= 1.25 ? 0.6 : 0.3);
      cam.position.set(tx + Math.sin(design.yaw) * Math.cos(pitch) * dist, Math.sin(pitch) * dist, tz + Math.cos(design.yaw) * Math.cos(pitch) * dist);
      cam.setTarget(new V3(tx, -1.2, tz));
    });
    // the frame: show the room only while inside; friends in their own houses are not seen in the town or in my room
    var frame = R.frame;
    R.frame = function (dt, p, list, c) {
      var here = R.isInside() === 'house_in';
      root.setEnabled(here);
      var l2 = {};
      for (var k in list) {
        var o = list[k], inHouse = CT.roomAt(o.x, o.z) === room;
        if (!inHouse || o.hv) { l2[k] = o; continue; }                       // o.hv: someone in this house, from her house note (housevisit.js)
        var s = seats[k], sameRoom = here && s && s.u === CT.homeShown.uid && !(CT.hvHas && CT.hvHas(s.u));    // a friend in the house I am looking at
        l2[k] = { x: o.x, z: o.z, yaw: o.yaw, speed: o.speed, nick: o.nick, look: o.look, room: sameRoom ? 'house_in' : 'nowhere' };
      }
      return frame(dt, p, l2, c);
    };

    // --- the buttons ---
    var css = document.createElement('style');
    css.textContent = [
      '#homeUi { position: absolute; inset: 0; pointer-events: none; }',
      '#homeUi .hbig { position: absolute; left: 50%; bottom: calc(18px + var(--sb)); transform: translateX(-50%); min-width: 190px; height: 72px; border-radius: 36px; border: 4px solid #fff; background: #e75ea8; color: #fff; font-size: 24px; font-weight: bold; box-shadow: 0 4px 14px rgba(60,40,90,0.3); pointer-events: auto; touch-action: manipulation; }',
      '#homeUi .hchip { position: absolute; left: 50%; bottom: calc(22px + var(--sb)); transform: translateX(-50%); background: rgba(255,248,236,0.95); border: 3px solid #f3c6de; border-radius: 22px; padding: 10px 20px; font-size: 19px; font-weight: bold; white-space: nowrap; }',
      '#homeTools { display: flex; gap: 8px; }',
      '#homeTabs.picked [data-tab] { display: none; }',
      '#homeTabs button { height: 64px; min-width: 64px; padding: 0 16px; border-radius: 20px; border: 3px solid #fff; background: #8b5cf6; color: #fff; font-size: 20px; font-weight: bold; box-shadow: 0 3px 10px rgba(60,40,90,0.25); touch-action: manipulation; }',

      '#homeDrawer { position: absolute; left: calc(8px + var(--sl)); right: calc(8px + var(--sr)); bottom: calc(8px + var(--sb)); background: rgba(255,248,236,0.96); border: 3px solid #f3c6de; border-radius: 24px; padding: 10px; pointer-events: auto; box-shadow: 0 4px 16px rgba(60,40,90,0.3); }',
      '#homeTabs { display: flex; gap: 8px; align-items: center; }',
      '#homeTabs button { background: #fff; color: #3d3350; border-color: #f3c6de; }',
      '#homeTabs button.sel { background: #fde3ef; border-color: #e75ea8; }',
      '#homeTabs button.done { margin-left: auto; background: #5cb85c; color: #fff; border-color: #fff; }',
      '#homeTabs #homeTools button { background: #8b5cf6; color: #fff; border-color: #fff; }',
      '#homeTabs #homeTools button[data-h="del"] { background: #f4897b; }',
      '#homeTiles { display: flex; gap: 10px; overflow-x: auto; padding: 10px 2px 2px; -webkit-overflow-scrolling: touch; touch-action: pan-x; }',
      '#homeTiles button { flex: 0 0 auto; width: 92px; height: 92px; border-radius: 22px; border: 3px solid #f3c6de; background: #fff; font-size: 40px; line-height: 1; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 4px; touch-action: manipulation; color: #3d3350; }',
      '#homeTiles button span { font-size: 15px; font-weight: bold; }',
      '#homeTiles button.sw { font-size: 0; }',
      '#homeTiles button.sw.sel { border-color: #e75ea8; border-width: 6px; }',
      '#homeHint { font-size: 15px; text-align: center; color: #5b4a56; padding-top: 6px; }',
      'body.homeDesign #touch, body.homeDesign #keyhint { display: none !important; }',
      '@media (max-height: 520px) { #homeTiles button { width: 72px; height: 72px; font-size: 30px; } #homeTiles button span { font-size: 13px; } #homeTools button, #homeTabs button { height: 52px; font-size: 17px; } #homeHint { display: none; } #homeUi .hbig { height: 60px; font-size: 21px; } }'
    ].join('\n');
    document.head.appendChild(css);
    var ui = document.createElement('div'); ui.id = 'homeUi';
    ui.innerHTML = '<button class="hbig hidden" id="homeDeco">\u{1F3A8} Decorate</button>' +
      '<div class="hchip hidden" id="homeVisit"></div>' +
      '<div id="homeDrawer" class="hidden"><div id="homeTabs"><button data-tab="things">\u{1FA91} Things</button><button data-tab="walls">\u{1F58C}\uFE0F Walls</button><button data-tab="floor">\u{1F7EB} Floor</button>' +
      '<span id="homeTools" class="hidden"><button data-h="turn">\u21BB Turn</button><button data-h="color">\u{1F3A8} Color</button><button data-h="del">\u{1F5D1}\uFE0F Remove</button></span>' +
      '<button class="done" data-h="done">\u2714 Done</button></div><div id="homeTiles"></div><div id="homeHint"></div></div>';
    ($('hud') || document.body).appendChild(ui);
    function stop(ev) { ev.stopPropagation(); }
    ['pointerdown', 'touchstart', 'mousedown'].forEach(function (t) { ui.addEventListener(t, stop, { passive: true }); });

    function refreshUi() {
      var m = CT.homeMe(), here = CT.roomAt(m.x, m.z) === room, s = CT.homeShown;
      $('homeDeco').classList.toggle('hidden', !here || !s.mine || design.on);
      $('homeVisit').classList.toggle('hidden', !here || s.mine);
      $('homeVisit').textContent = '\u{1F440} ' + (s.nick || 'A friend') + '\'s house (look only)';
      $('homeDrawer').classList.toggle('hidden', !design.on);
      var picked = design.on && !!selKey && !!s.rec.items[selKey];
      $('homeTools').classList.toggle('hidden', !picked); $('homeTabs').classList.toggle('picked', picked);
      if (design.on) $('homeHint').textContent = picked ? 'Drag it to move it. Tap the floor when you are done with it.' : hintFor(design.tab);
      document.body.classList.toggle('homeDesign', design.on);
      if (here) { var pc = $('placeChip'); if (pc) pc.textContent = s.mine ? 'Your House' : (s.nick || 'A friend') + '\'s house'; }
    }
    CT.homeMe = function () { return opts.me ? opts.me() : { x: 0, z: 0 }; };
    function hintFor(tab) { return tab === 'things' ? 'Tap a thing to add it. Drag things to move them. Drag the floor to turn the room.' : tab === 'walls' ? 'Tap a color to paint the walls.' : 'Tap a color for the floor.'; }
    function tiles() {
      var h = '', rec = CT.homeShown.rec;
      Array.prototype.forEach.call(document.querySelectorAll('#homeTabs [data-tab]'), function (b) { b.classList.toggle('sel', b.getAttribute('data-tab') === design.tab); });
      if (design.tab === 'things') {
        CT.HOME_ITEMS.forEach(function (d) { h += '<button data-add="' + d.t + '">' + d.icon + '<span>' + d.name + '</span></button>'; });

      } else {
        var list = design.tab === 'walls' ? CT.HOME_WALLS : CT.HOME_FLOORS, cur = design.tab === 'walls' ? rec.wall : rec.floor;
        list.forEach(function (c) { h += '<button class="sw' + (c === cur ? ' sel' : '') + '" data-paint="' + c + '" style="background:' + c + '" aria-label="' + c + '"></button>'; });

      }
      $('homeTiles').innerHTML = h;
      refreshUi();
    }
    function setDesign(on) {
      on = !!on && CT.homeShown.mine;
      if (on === design.on) { refreshUi(); return; }
      design.on = on; selKey = null; drag = null; markSel();
      if (opts.input) opts.input.setEnabled(!on);
      if (on) { design.yaw = 0; tiles(); }
      else if (opts.snap) opts.snap();
      refreshUi();
    }
    function changed() { me.rec = CT.homeShown.rec; save(); draw(CT.homeShown.rec); refreshUi(); }
    $('homeDeco').addEventListener('click', function () { setDesign(true); });
    $('homeTabs').addEventListener('click', function (ev) {
      var b = ev.target.closest('button'); if (!b) return;
      if (b.getAttribute('data-h') === 'done') { setDesign(false); return; }
      if (b.hasAttribute('data-tab')) { design.tab = b.getAttribute('data-tab'); tiles(); }
    });
    $('homeTiles').addEventListener('click', function (ev) {
      var b = ev.target.closest('button'); if (!b || !design.on) return;
      var rec = CT.homeShown.rec;
      if (b.hasAttribute('data-add')) {
        var k = CT.homeAddItem(rec, b.getAttribute('data-add'));
        if (!k) { opts.toast('Your house is full! Remove something first.'); return; }
        selKey = k; changed();
      } else if (b.hasAttribute('data-paint')) {
        if (design.tab === 'walls') rec.wall = b.getAttribute('data-paint'); else rec.floor = b.getAttribute('data-paint');
        changed(); tiles();
      }
    });
    $('homeTools').addEventListener('click', function (ev) {
      var b = ev.target.closest('button'), rec = CT.homeShown.rec, it = selKey && rec.items[selKey];
      if (!b || !it) return;
      var h = b.getAttribute('data-h');
      if (h === 'turn') { if (!CT.homeItemDef(it.t).onWall) { it.r = (it.r + 1) % 8; CT.homeKeepIn(it); } }
      else if (h === 'color') it.c = (it.c + 1) % CT.HOME_COLORS.length;
      else if (h === 'del') { delete rec.items[selKey]; selKey = null; }
      changed();
    });

    // --- touch and mouse on the room while designing ---
    var canvas = opts.canvas, drag = null;
    function floorAt(px, py) {
      var ray = scene.createPickingRay(px, py, B.Matrix.Identity(), cam);
      if (Math.abs(ray.direction.y) < 1e-4) return null;
      var t = -ray.origin.y / ray.direction.y; if (t < 0) return null;
      return { x: ray.origin.x + ray.direction.x * t - room.cx, z: ray.origin.z + ray.direction.z * t - room.cz };
    }
    function xy(ev) { var r = canvas.getBoundingClientRect(); return [ev.clientX - r.left, ev.clientY - r.top]; }
    canvas.addEventListener('pointerdown', function (ev) {
      if (!design.on) return;
      ev.preventDefault();
      var q = xy(ev), hit = scene.pick(q[0], q[1], function (m) { return !!(m.metadata && m.metadata.homeKey) && m.isEnabled(); });
      var k = hit && hit.hit ? hit.pickedMesh.metadata.homeKey : null, f = floorAt(q[0], q[1]), it = k && CT.homeShown.rec.items[k];
      if (it) {
        selKey = k;
        var def = CT.homeItemDef(it.t);
        drag = { id: ev.pointerId, key: k, ox: f && !def.onWall ? it.x / 10 - f.x : 0, oz: f && !def.onWall ? it.z / 10 - f.z : 0, moved: false };
      } else {
        selKey = null;
        drag = { id: ev.pointerId, spin: true, x0: q[0], yaw0: design.yaw, moved: false };
      }
      try { canvas.setPointerCapture(ev.pointerId); } catch (e) { /* ignore */ }
      markSel(); refreshUi();
    }, true);
    canvas.addEventListener('pointermove', function (ev) {
      if (!design.on || !drag || drag.id !== ev.pointerId) return;
      ev.preventDefault();
      var q = xy(ev);
      if (drag.spin) { design.yaw = drag.yaw0 - (q[0] - drag.x0) / Math.max(200, canvas.clientWidth) * Math.PI * 1.4; drag.moved = true; return; }
      var it = CT.homeShown.rec.items[drag.key], f = floorAt(q[0], q[1]);
      if (!it || !f) return;
      var def = CT.homeItemDef(it.t), snap = def.onWall ? 1 : 2.5;     // tenths of a meter: things snap to a 25 cm grid
      it.x = Math.round((f.x + drag.ox) * 10 / snap) * snap; it.z = Math.round((f.z + drag.oz) * 10 / snap) * snap;
      CT.homeKeepIn(it); placeMesh(drag.key, it); markSel(); drag.moved = true;
    }, true);
    function endDrag(ev) {
      if (!drag || drag.id !== ev.pointerId) return;
      var d = drag; drag = null;
      if (!d.spin && d.moved) changed();
    }
    canvas.addEventListener('pointerup', endDrag, true);
    canvas.addEventListener('pointercancel', endDrag, true);

    // fake mode on this PC: keep the pretend houses across reloads (in this browser only), like the pretend bank
    if (opts.fake && G.__townFakeStore && opts.store && !G.__townFakeStore.houseKept) {
      var fs = G.__townFakeStore; fs.houseKept = true;
      try { var saved = JSON.parse(opts.store.getItem('cutesy_town_fake_house') || 'null'); if (saved) fs._put(CT.HOUSE_PATH, saved); } catch (e) { /* ignore */ }
      fs.subs.push({ path: CT.HOUSE_PATH, type: 'value', fn: function (sn) { try { opts.store.setItem('cutesy_town_fake_house', JSON.stringify(sn.val())); } catch (e) { /* ignore */ } } });
    }
    watchMine();
    CT.homeDebug = {
      design: function (on) { setDesign(on); return design.on; }, select: function (k) { selKey = k; markSel(); refreshUi(); },
      add: function (t) { var k = CT.homeAddItem(CT.homeShown.rec, t); selKey = k; changed(); return k; },
      set: function (k, x, z, r, c) { var it = CT.homeShown.rec.items[k]; if (!it) return null; it.x = x; it.z = z; if (r != null) it.r = r; if (c != null) it.c = c; CT.homeKeepIn(it); changed(); return it; },
      paint: function (wallHex, floorHex) { var rec = CT.homeShown.rec; if (wallHex) rec.wall = wallHex; if (floorHex) rec.floor = floorHex; changed(); if (design.on) tiles(); },
      tab: function (t) { design.tab = t; tiles(); }, yaw: function (y) { design.yaw = y; },
      shown: function () { return JSON.parse(JSON.stringify(CT.homeShown)); }, mine: function () { return me.rec; },
      friends: friendsNow, ui: refreshUi,
      at: function (k, y) {     // where an item is on the screen, in page pixels (for the checks)
        var it = CT.homeShown.rec.items[k]; if (!it) return null;
        var W = R.engine.getRenderWidth(), H = R.engine.getRenderHeight(), cv = opts.canvas;
        var v = V3.Project(new V3(room.cx + it.x / 10, y == null ? 0.3 : y, room.cz + it.z / 10), B.Matrix.Identity(), scene.getTransformMatrix(), cam.viewport.toGlobal(W, H));
        var vp = cam.viewport, top = (1 - vp.y - vp.height) * H - vp.y * H;     // Project counts the viewport from the top, the screen from the bottom
        return [v.x * cv.clientWidth / W, (v.y + top) * cv.clientHeight / H];
      }
    };
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = CT;
})(typeof globalThis !== 'undefined' ? globalThis : this);
