/* Cutesy Town - westhouse.js (a PLACEHOLDER house on the West Block, until its owner designs her own)
   What it holds:
     1. the West House on spot W7 (CT.WEST_HOUSE.lot): the SAME model as Your House (town.js SHAPES.house, without the
        elevator), in its own colors, with a "West House" sign. PLACEHOLDER: a later design replaces this whole file
        (look for CT.WEST_HOUSE.placeholder).
     2. its front door. Walking into it:
        a. the West Block's owner goes straight into HER own house (the same room as her "Your House": cutesy/house/<uid>,
           so her elf hides there as always);
        b. anybody else is asked "Visit <owner>?" and visits her house exactly like visiting from Your House (look only);
        c. while nobody owns the West Block yet, it asks "Whose house?" just like Your House's door.
        Coming out, you come out of the door you went in.
     3. who owns the West Block: CT.WEST_HOUSE.owner when it is set (a uid), else every player who picked the West Block
        as hers in Christmas decorate mode (xmas.js, cutesy/xmas/<uid>.blk = 'west'). No new database paths, no writes.
   No credits, no jobs, no names. Load after westblock.js, interior.js and moviestudio.js. */
(function (G) {
  'use strict';
  var CT = G.CT = G.CT || (typeof require === 'function' ? require('./core.js') : {});
  if (!CT.westById || !CT.ROOMS || !CT.ROOMS.house || !CT.shapeOf) return;

  CT.WEST_HOUSE = { lot: 'west_7', placeholder: true, owner: 'JpTi5oUm54WoK2PKmirxwWY0Oy53' };        // owner: a uid, or null = ask xmas.js
  var LOT = CT.WEST_HOUSE.lot, w = CT.westById(LOT);
  if (!w) return;
  w.name = 'West House'; w.kind = 'house';

  // ---------- 1. the shape: Your House's model, closed elevator-less copy, in lilac and mint ----------
  var PAL = { wall: '#f3eafc', roof: '#a98ad9', trim: '#ffffff', dark: '#5b4a56', door: '#5fb59a', sign: '#fffdf5', wood: '#8a6a4a' };
  function houseShape() {
    var s = CT.shapeOf({ id: 'house', name: 'West House', open: false });      // open: false = no elevator
    s.parts.forEach(function (q) { if (q.k === 'board') q.t2 = 'Home sweet home'; });
    return { parts: s.parts, cols: s.cols, pal: PAL };
  }
  var baseWestShape = CT.westShapeOf;
  CT.westShapeOf = function (q) { return q.id === LOT ? houseShape() : baseWestShape(q); };

  // ---------- 2. who owns the West Block ----------
  function okUid(u) { return typeof u === 'string' && /^[A-Za-z0-9_-]{1,128}$/.test(u); }
  CT.westHouseOwners = function () {
    if (okUid(CT.WEST_HOUSE.owner)) return [CT.WEST_HOUSE.owner];
    return (CT.xmasBlockOwners ? CT.xmasBlockOwners('west') : []).filter(okUid);
  };
  function myUid() { return CT.homeHooks && CT.homeHooks.uid ? CT.homeHooks.uid() : null; }
  function nickOf(uid) {
    var lists = [].concat(CT.homeHooks.friends ? CT.homeHooks.friends() : [], CT.homeHooks.saved ? CT.homeHooks.saved() : []);
    for (var i = 0; i < lists.length; i++) if (lists[i].uid === uid && lists[i].nick) return lists[i].nick;
    return (CT.shownName && CT.shownName(uid, '')) || 'a friend';
  }

  // ---------- 3. the front door ----------
  function westLocal(x, z) { var c = Math.cos(w.face), s = Math.sin(w.face), dx = x - w.x, dz = z - w.z; return { x: dx * c - dz * s, z: dx * s + dz * c }; }
  CT.westHouseDoorLocal = westLocal;
  function wrap(a) { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; }
  var S = { asking: false, held: false, from: null };
  CT.NPC_NAMES = CT.NPC_NAMES || {}; CT.NPC_NAMES.westHouseDoor = 'Front door';
  CT.BIG_ASK = CT.BIG_ASK || {}; CT.BIG_ASK.westHouseDoor = 1;
  var baseGoIn = CT.homeGoIn;
  CT.homeGoIn = function (ctx, who) { S.from = null; baseGoIn(ctx, who); };       // Your House's door: come out there
  function goIn(ctx, who) { S.asking = false; S.held = false; ctx.hush('westHouseDoor'); CT.homeGoIn(ctx, who); S.from = LOT; }
  function ask(ctx, title, list, withMine) {
    S.asking = true;
    var choices = withMine ? [{ id: 'me', face: '\u{1F3E0}', word: 'My house' }] : [];
    list.forEach(function (f, i) { choices.push({ id: 'f' + i, face: '\u{1F440}', word: 'Visit ' + f.nick }); });
    choices.push({ id: 'stay', face: '\u{1F333}', word: 'Stay outside' });
    ctx.talk('westHouseDoor', title, choices, function (id) {
      if (!S.asking) return;
      if (id === 'me') goIn(ctx, null);
      else if (id === 'stay') { S.asking = false; S.held = true; ctx.hush('westHouseDoor'); }
      else goIn(ctx, list[+id.slice(1)]);
    });
  }
  function doorTick(ctx) {
    var m = ctx.me(), l = westLocal(m.x, m.z), H = CT.HOUSE_DOOR;
    if (l.z > H.awayZ || Math.abs(l.x) > H.awayX) { if (S.asking) { S.asking = false; ctx.hush('westHouseDoor'); } S.held = false; return; }
    if (S.asking || S.held || !(l.z < H.maxZ && l.z > 0 && Math.abs(l.x) < H.halfW)) return;
    if (CT.homeHooks.refreshSaved) CT.homeHooks.refreshSaved();
    var me = myUid(), owners = CT.westHouseOwners();
    if (me && owners.indexOf(me) >= 0) { goIn(ctx, null); return; }                 // her own block: straight into her house
    var theirs = owners.filter(function (u) { return u !== me; }).slice(0, CT.HOME_VISIT_MAX || 5).map(function (u) { return { uid: u, nick: nickOf(u) }; });
    if (theirs.length) { ask(ctx, theirs.length === 1 ? 'Visit ' + theirs[0].nick + '\'s house?' : 'Whose house?', theirs, false); return; }
    // nobody owns the West Block yet: the same question as Your House's door
    var friends = CT.homeHooks.friends ? CT.homeHooks.friends() : [], saved = CT.homeHooks.saved ? CT.homeHooks.saved() : [], seen = {};
    friends.forEach(function (f) { seen[f.uid] = 1; });
    friends = friends.concat(saved.filter(function (f) { return !seen[f.uid]; })).slice(0, CT.HOME_VISIT_MAX || 5);
    if (!friends.length) { goIn(ctx, null); return; }
    ask(ctx, 'Whose house?', friends, true);
  }
  CT.westHouseState = function () { return { asking: S.asking, held: S.held, from: S.from }; };
  CT.areas = CT.areas || {};
  CT.areas[LOT] = {
    enter: function (ctx) { ctx.say('The West House: walk in the front door!'); if (CT.homeHooks.refreshSaved) CT.homeHooks.refreshSaved(); },
    leave: function (ctx) { if (S.asking) ctx.hush('westHouseDoor'); S.asking = false; S.held = false; },
    tick: function (ctx) { doorTick(ctx); }
  };
  // coming out: back through the door she went in (Your House's own exit handles everything else)
  var inside = CT.areas.house_in, baseTick = inside.tick;
  inside.tick = function (ctx, dt) {
    if (S.from === LOT && !(CT.homeHooks.designing && CT.homeHooks.designing())) {
      var r = CT.ROOMS.house, m = ctx.me(), x = m.x - r.cx, z = m.z - r.cz;
      if (z > r.exit.minZ && x > r.exit.minX && x < r.exit.maxX) {
        var o = CT.toWorld(w, 0, CT.HOUSE_DOOR.outZ);
        S.from = null; S.held = true;                // standing outside the door does not ask again until she steps away
        ctx.emit({ type: 'door', place: 'house', to: 'out' });
        ctx.teleport(o.x, o.z, wrap(w.face), wrap(w.face + Math.PI));
        return;
      }
    }
    return baseTick.call(inside, ctx, dt);
  };
  var oldReset = CT.houseReset;
  CT.houseReset = function () { if (oldReset) oldReset(); S.asking = false; S.held = false; S.from = null; };

  // the map (map.js) reads w.name and w.kind ('house'), so it shows "West House" with the house icon

  if (typeof module !== 'undefined' && module.exports) module.exports = CT;
})(typeof globalThis !== 'undefined' ? globalThis : this);
