/* Cutesy Town: the Design Room door at the Building Department (W3).
   A second, smaller door on the right of the Building Dept. front, with a "Design Room" sign. Walk up to it: a card asks
   "Plan your block with the AI helper. Grown-up says go before anything is built." Go! leaves the town (like the other doors)
   and opens Napkin Sketch in the SAME tab, in kid mode (from=town): each signed-in account gets her OWN private room there
   (Napkin keeps the code in her record), first name only, and each trip through this door starts a fresh-looking page
   (visit=<token>; older ideas are kept, not shown). The old shared room TOWN is no longer used by the door. Napkin's
   "Back to town" button brings her back here (?back=design). Planning only: nothing here builds or changes anything in the town. */
(function (G) {
  'use strict';
  var CT = G.CT = G.CT || {};
  var DEPT_ID = 'west_3';

  // ---------- 1. the address ----------
  CT.NAPKIN_URL = 'https://dmike1379.github.io/napkin-sketch/';
  // on a local copy (not github.io) the sibling folder ../napkin-sketch/, like the dollhouses (dollvisit.js CT.SITE)
  CT.napkinBase = function () { return CT.SITE ? CT.SITE + 'napkin-sketch/' : CT.NAPKIN_URL; };
  // no room code: Napkin opens her own room for whoever is signed in. visit = this trip through the door (a reload keeps it).
  CT.designVisit = function () { return Date.now().toString(36) + Math.floor(Math.random() * 1296).toString(36); };
  CT.designRoomUrl = function () { return CT.napkinBase() + '?from=town&back=design&visit=' + CT.designVisit(); };

  // ---------- 2. the words and the door (West Block local coordinates, +z out of the front) ----------
  CT.DESIGN_DOOR = { x: 4, halfW: 1.0, minZ: 3.6, maxZ: 6.0, awayZ: 7.2, outZ: 7.6 };
  CT.DESIGN_ROOM_TEXT = 'Plan your block with the AI helper. Grown-up says go before anything is built.';
  CT.DESIGN_ROOM_CHOICES = [{ id: 'go', face: '\u270F\uFE0F', word: 'Go!' }, { id: 'stay', face: '\u{1F9F1}', word: 'Stay' }];
  CT.NPC_NAMES = CT.NPC_NAMES || {};
  CT.NPC_NAMES.designRoom = 'Design Room';
  CT.BIG_ASK = CT.BIG_ASK || {}; CT.BIG_ASK.designRoom = 1;

  // the Building Dept. shape gets the second door + sign where its right window was
  if (CT.westShapeOf && CT.westById && CT.westById(DEPT_ID)) {
    var baseShape = CT.westShapeOf;
    CT.westShapeOf = function (w) {
      var s = baseShape(w);
      if (w.id !== DEPT_ID || !s || !s.parts) return s;
      var f = 3.06, D = CT.DESIGN_DOOR;
      s.parts = s.parts.filter(function (p) { return !(p.k === 'win' && p.x === D.x); });
      s.parts.push({ k: 'door', w: 1.5, h: 2.6, x: D.x, z: f, ry: 0 });
      s.parts.push({ k: 'box', w: 3.4, h: 0.9, d: 0.12, x: D.x, y: 3.25, z: f + 0.06, c: '#9b6fd0', ry: 0 });
      s.parts.push({ k: 'text', t: 'Design Room', w: 3.2, h: 0.62, x: D.x, y: 3.25, z: f + 0.14, ry: 0 });
      s.parts.push({ k: 'box', w: 2, h: 0.2, d: 1.6, x: D.x, y: 0.1, z: f + 0.9, c: '#ffffff', ry: 0 });
      return s;
    };
  }

  function westLocal(w, x, z) { var c = Math.cos(w.face), s = Math.sin(w.face), dx = x - w.x, dz = z - w.z; return { x: dx * c - dz * s, z: dx * s + dz * c }; }
  function local(x, z) { var w = CT.westById && CT.westById(DEPT_ID); return w ? westLocal(w, x, z) : null; }
  CT.designAtDoor = function (x, z) {
    var l = local(x, z), D = CT.DESIGN_DOOR; if (!l) return false;
    return Math.abs(l.x - D.x) <= D.halfW && l.z >= D.minZ && l.z <= D.maxZ;
  };
  function away(x, z) {
    var l = local(x, z), D = CT.DESIGN_DOOR; if (!l) return true;
    return Math.abs(l.x - D.x) > D.halfW + 1.2 || l.z > D.awayZ || l.z < D.minZ - 1;
  }

  // ---------- 3. the card, and Go ----------
  var S = { asking: false, held: false, going: false };
  CT.designSession = function () { return S; };
  CT.designReset = function () { S = { asking: false, held: false, going: false }; };
  function cancel(ctx, why) { if (!S.asking) return; S.asking = false; ctx.hush('designRoom'); ctx.emit({ type: 'portal_cancel', to: 'napkin', why: why }); }
  CT.designAnswer = function (ctx, id) {
    if (!S.asking || S.going) return false;
    if (id === 'go') {
      S.asking = false; S.going = true; ctx.hush('designRoom');
      var url = CT.designRoomUrl();
      ctx.emit({ type: 'portal_go', to: 'napkin', url: url });
      ctx.go(url, { back: 'design', toast: 'Off to the Design Room!' });
      return true;
    }
    S.held = true; cancel(ctx, 'stay');
    return true;
  };
  CT.designTick = function (ctx) {
    if (S.going) return;
    if (CT.bbSession && CT.bbSession.open) return;               // the block builder is open
    if (CT.vehBusy && CT.vehBusy()) return;
    var m = ctx.me();
    if (away(m.x, m.z)) { cancel(ctx, 'away'); S.held = false; return; }
    if (S.asking || S.held || !CT.designAtDoor(m.x, m.z)) return;
    S.asking = true;
    ctx.emit({ type: 'portal_ask', to: 'napkin' });
    ctx.talk('designRoom', CT.DESIGN_ROOM_TEXT, CT.DESIGN_ROOM_CHOICES, function (id) { CT.designAnswer(ctx, id); }, 'design');
  };
  // the Building Dept. area runs the door every frame while she is on its lot
  if (CT.areas && CT.areas[DEPT_ID]) {
    var A = CT.areas[DEPT_ID], baseTick = A.tick, baseLeave = A.leave;
    A.enter = function (ctx) { ctx.say('The Building Department! Walk in the big door to build with blocks, or the Design Room door to plan with the AI helper.'); };
    A.tick = function (ctx) { baseTick.call(A, ctx); CT.designTick(ctx); };
    A.leave = function (ctx) { cancel(ctx, 'away'); S.held = false; baseLeave.call(A, ctx); };
  }
  if (CT.kitOn) CT.kitOn('reset', function () { CT.designReset(); });

  // coming back from Napkin: in front of the Design Room door, facing the street
  CT.BACK_SPOTS = CT.BACK_SPOTS || {};
  CT.BACK_SPOTS.design = function () { var w = CT.westById(DEPT_ID), o = CT.toWorld(w, CT.DESIGN_DOOR.x, CT.DESIGN_DOOR.outZ); return { x: o.x, z: o.z, yaw: w.face }; };

  // the card's picture: grid paper, a pencil line and three toy blocks (drawn here)
  CT.ASK_PICS = CT.ASK_PICS || {};
  CT.ASK_PICS.design = function (g, W, H) {
    g.fillStyle = '#fbfaf4'; g.fillRect(0, 0, W, H);
    g.strokeStyle = '#cfe3f2'; g.lineWidth = 1;
    for (var x = 0; x <= W; x += 16) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke(); }
    for (var y = 0; y <= H; y += 16) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
    g.strokeStyle = '#3d3f47'; g.lineWidth = 3; g.beginPath(); g.moveTo(W * 0.1, H * 0.75); g.lineTo(W * 0.1, H * 0.35); g.lineTo(W * 0.25, H * 0.2); g.lineTo(W * 0.4, H * 0.35); g.lineTo(W * 0.4, H * 0.75); g.closePath(); g.stroke();
    [['#e8475a', 0.55, 0.55], ['#f7cf3b', 0.72, 0.55], ['#6fb3ee', 0.635, 0.3]].forEach(function (b) { g.fillStyle = b[0]; g.fillRect(W * b[1], H * b[2], W * 0.15, H * 0.25); g.strokeStyle = 'rgba(0,0,0,0.25)'; g.lineWidth = 2; g.strokeRect(W * b[1], H * b[2], W * 0.15, H * 0.25); });
    g.save(); g.translate(W * 0.46, H * 0.18); g.rotate(0.7); g.fillStyle = '#f2c12e'; g.fillRect(0, 0, 70, 12); g.fillStyle = '#f59ac6'; g.fillRect(-12, 0, 12, 12);
    g.fillStyle = '#e9c9a0'; g.beginPath(); g.moveTo(70, 0); g.lineTo(86, 6); g.lineTo(70, 12); g.closePath(); g.fill(); g.restore();
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = CT;
})(typeof globalThis !== 'undefined' ? globalThis : this);
