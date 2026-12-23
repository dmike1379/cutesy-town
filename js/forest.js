/* Cutesy Town - forest.js (the Forest opens, with the portal to Emberlight Hollow)
   What it holds:
     1. the Forest's open colors (bright and colorful: green leaves, two bright tents, a cream camper). Claude's picks.
     2. the portal: a green, leafy ring with a purple swirl that turns around and around, standing between the tents
        and the camper, in front of the tall trees. It is outdoors, so there is no inside room and no new area.
     3. walking into the swirl asks "Go to Emberlight Hollow?" with a picture of Emberlight and two big buttons.
        Yes = leave the town cleanly (give up the seat, like closing the tab), then open Emberlight in the SAME tab,
        so Back comes home. Stay = nothing happens; it asks again only after you step away and come back.
        Stepping away while it is asking closes the question.
     4. the address: one constant, the live Emberlight page, also in test mode on the home network.
   No credits, no jobs, no database writes. DATA and LOGIC only (no drawing of the 3D scene, no page), so the Node checks
   can load it. render.js draws the swirl; app.js does the leaving and the going. */
(function (G) {
  'use strict';
  var CT = G.CT = G.CT || (typeof require === 'function' ? require('./core.js') : {});

  // ---------- 1. the address (the same tab, the same site: Back comes home) ----------
  CT.EMBERLIGHT_URL = 'https://dmike1379.github.io/emberlight-hollow/';
  // ?from=town shows Emberlight's "Back to town" portal and buttons; back=forest tells it which door to send her home to
  CT.emberlightUrl = function () { return CT.EMBERLIGHT_URL + '?from=town&back=forest'; };
  CT.PORTAL_LEAVE_MS = 1500;          // the most it waits for the seat to be given up before going anyway

  // ---------- 2. the Forest's colors (Claude's picks: bright and colorful, green leaves) ----------
  CT.OPEN_COLORS = CT.OPEN_COLORS || {};
  CT.OPEN_COLORS.forest = { wall: '#ffe7b3', roof: '#f08a5d', tent2: '#9b6fd0', trim: '#ffffff', dark: '#5a4a52', door: '#5aa9e6',
    leaf: '#3cb44b', wood: '#8a5a35', sign: '#fffdf5', ground: '#86c96f', snow: '#eef4fb' };

  // ---------- 3. where the portal stands ----------
  // In the Forest's own coordinates AS STORED (after town.js mirrors her drawing): +z is toward the street.
  // town.js puts a marker part and a wall here (written in drawing coordinates, x flipped), and the checks make sure
  // the mirrored marker lands on this spot.
  CT.FOREST_PORTAL = { x: -1.5, z: -7.5, w: 3.4, y: 2.15, ring: 3.4 };
  // walk within this box of the swirl's middle to be asked; go past the bigger box to cancel (or to be asked again)
  CT.PORTAL_NEAR = { x: 2.3, z: 1.5 };
  CT.PORTAL_AWAY = { x: 3.6, z: 3.2 };
  // where you land when you come back from Emberlight: a few steps in front of the swirl, facing the street
  CT.PORTAL_BACK = { x: -1.5, z: -3.2 };
  function forestPlace() { return CT.placeById('forest'); }
  CT.portalWorld = function () { var p = forestPlace(); return CT.toWorld(p, CT.FOREST_PORTAL.x, CT.FOREST_PORTAL.z); };
  CT.portalBackSpot = function () {
    var p = forestPlace(), w = CT.toWorld(p, CT.PORTAL_BACK.x, CT.PORTAL_BACK.z);
    return { x: w.x, z: w.z, yaw: p.face };          // facing out of the Forest, toward the street
  };
  // where a point is, measured from the swirl's middle (in the Forest's own coordinates)
  CT.portalLocal = function (x, z) {
    var p = forestPlace(), l = CT.placeLocal(p, x, z);
    return { x: l.x - CT.FOREST_PORTAL.x, z: l.z - CT.FOREST_PORTAL.z };
  };
  CT.portalNear = function (x, z) { var l = CT.portalLocal(x, z); return Math.abs(l.x) < CT.PORTAL_NEAR.x && Math.abs(l.z) < CT.PORTAL_NEAR.z; };
  CT.portalAway = function (x, z) { var l = CT.portalLocal(x, z); return Math.abs(l.x) > CT.PORTAL_AWAY.x || Math.abs(l.z) > CT.PORTAL_AWAY.z; };

  // ---------- 4. the question: big picture buttons ----------
  CT.NPC_NAMES = CT.NPC_NAMES || {};
  CT.NPC_NAMES.portal = 'Magic swirl';
  CT.PORTAL_TEXT = 'Go to Emberlight Hollow?';
  CT.PORTAL_CHOICES = [{ id: 'go', face: '\u2728', word: 'Yes, let\'s go!' }, { id: 'stay', face: '\u{1F3E1}', word: 'Stay in town' }];

  // ---------- 5. the Forest as an area (plan Base-2), with the portal's steps ----------
  // ctx: the same as the Bank's (me, say, talk, hush, emit) plus go(url): leave the town, then open the url (app.js).
  // state: asking = the question is showing; held = she said Stay (asks again only after stepping away); going = Yes.
  var F = { asking: false, held: false, going: false };
  CT.forestReset = function () { F = { asking: false, held: false, going: false }; };
  CT.forestSession = function () { return F; };
  function cancel(ctx, why) {
    if (!F.asking) return;
    F.asking = false;
    ctx.hush('portal');
    ctx.emit({ type: 'portal_cancel', why: why });
  }
  CT.portalTick = function (ctx) {
    if (F.going) return;
    var m = ctx.me();
    if (CT.portalAway(m.x, m.z)) { cancel(ctx, 'away'); F.held = false; return; }
    if (F.asking || F.held || !CT.portalNear(m.x, m.z)) return;
    F.asking = true;
    ctx.emit({ type: 'portal_ask', to: 'emberlight' });
    ctx.talk('portal', CT.PORTAL_TEXT, CT.PORTAL_CHOICES, function (id) { CT.portalAnswer(ctx, id); }, 'ember');
  };
  CT.portalAnswer = function (ctx, id) {
    if (!F.asking || F.going) return false;
    if (id === 'go') {
      F.asking = false; F.going = true;
      ctx.hush('portal');
      var url = CT.emberlightUrl();
      ctx.emit({ type: 'portal_go', to: 'emberlight', url: url });
      ctx.go(url);
      return true;
    }
    F.held = true;
    cancel(ctx, 'stay');
    return true;
  };
  // leave first (give up the seat), then go. If leaving takes too long (no signal), go anyway: the database also
  // removes the seat by itself when the page goes away.
  CT.portalLeave = function (leave, nav, url, ms) {
    var left = Promise.resolve().then(leave).then(function () { return 'left'; }, function () { return 'left_failed'; });
    var wait = new Promise(function (ok) { setTimeout(function () { ok('timeout'); }, ms == null ? CT.PORTAL_LEAVE_MS : ms); });
    return Promise.race([left, wait]).then(function (how) { nav(url); return how; });
  };

  CT.areas.forest = {
    enter: function (ctx) { ctx.say('The Forest: open! Find the purple swirl by the tall trees.'); },
    leave: function (ctx) { cancel(ctx, 'away'); F.held = false; },
    tick: function (ctx) { CT.portalTick(ctx); }
  };

  // ---------- 6. the picture on the question: Emberlight at night (drawn here, nothing copied from the game) ----------
  // A dark blue sky, a moon and stars, pine trees, and a campfire glowing. W x H canvas.
  CT.drawEmberPic = function (g, W, H) {
    var sky = g.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, '#1b2350'); sky.addColorStop(1, '#3b3f7a');
    g.fillStyle = sky; g.fillRect(0, 0, W, H);
    g.fillStyle = '#fff6c8'; g.beginPath(); g.arc(W * 0.82, H * 0.22, H * 0.1, 0, 6.2832); g.fill();
    g.fillStyle = '#1b2350'; g.beginPath(); g.arc(W * 0.85, H * 0.19, H * 0.09, 0, 6.2832); g.fill();
    g.fillStyle = '#ffffff';
    [[0.1, 0.15], [0.25, 0.3], [0.4, 0.1], [0.55, 0.25], [0.68, 0.12], [0.33, 0.18], [0.6, 0.38], [0.15, 0.4]].forEach(function (s) { g.fillRect(W * s[0], H * s[1], 2, 2); });
    g.fillStyle = '#2c5a3a'; g.fillRect(0, H * 0.8, W, H * 0.2);
    function pine(x, h) {
      g.fillStyle = '#1f4a2e';
      for (var i = 0; i < 3; i++) { var y = H * 0.82 - h * (0.3 + i * 0.28), w = h * (0.5 - i * 0.12); g.beginPath(); g.moveTo(x, y - h * 0.32); g.lineTo(x - w / 2, y + h * 0.1); g.lineTo(x + w / 2, y + h * 0.1); g.closePath(); g.fill(); }
    }
    pine(W * 0.12, H * 0.6); pine(W * 0.26, H * 0.48); pine(W * 0.78, H * 0.55); pine(W * 0.92, H * 0.45);
    var glow = g.createRadialGradient(W * 0.52, H * 0.78, 2, W * 0.52, H * 0.78, H * 0.45);
    glow.addColorStop(0, 'rgba(255,190,90,0.75)'); glow.addColorStop(1, 'rgba(255,190,90,0)');
    g.fillStyle = glow; g.fillRect(0, 0, W, H);
    g.fillStyle = '#6b4226'; g.fillRect(W * 0.45, H * 0.84, W * 0.14, H * 0.05);
    g.fillStyle = '#ff8c2a'; g.beginPath(); g.moveTo(W * 0.46, H * 0.85); g.quadraticCurveTo(W * 0.5, H * 0.55, W * 0.52, H * 0.62); g.quadraticCurveTo(W * 0.56, H * 0.5, W * 0.58, H * 0.85); g.closePath(); g.fill();
    g.fillStyle = '#ffd34d'; g.beginPath(); g.moveTo(W * 0.49, H * 0.85); g.quadraticCurveTo(W * 0.52, H * 0.66, W * 0.55, H * 0.85); g.closePath(); g.fill();
  };
  // the swirl's own picture (a texture on the turning disc): purple arms going around, with little green leaf specks
  CT.drawSwirl = function (g, S) {
    var c = S / 2, i;
    var bg = g.createRadialGradient(c, c, 4, c, c, c);
    bg.addColorStop(0, '#f3e3ff'); bg.addColorStop(0.35, '#a56be0'); bg.addColorStop(0.8, '#6a2fb0'); bg.addColorStop(1, '#4a1e86');
    g.fillStyle = bg; g.beginPath(); g.arc(c, c, c, 0, 6.2832); g.fill();
    g.lineCap = 'round';
    for (var arm = 0; arm < 5; arm++) {
      g.strokeStyle = arm % 2 ? 'rgba(236,200,255,0.85)' : 'rgba(200,140,255,0.8)'; g.lineWidth = S * 0.035;
      g.beginPath();
      for (i = 0; i <= 40; i++) { var t = i / 40, a = arm * 1.2566 + t * 4.2, r = c * (0.08 + t * 0.88); g.lineTo(c + Math.cos(a) * r, c + Math.sin(a) * r); }
      g.stroke();
    }
    var seed = 11;
    function rnd() { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }
    for (i = 0; i < 26; i++) {
      var aa = rnd() * 6.2832, rr = c * (0.2 + rnd() * 0.75);
      g.fillStyle = i % 3 ? '#5fd068' : '#9be58a';
      g.beginPath(); g.ellipse(c + Math.cos(aa) * rr, c + Math.sin(aa) * rr, S * 0.022, S * 0.01, aa, 0, 6.2832); g.fill();
    }
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = CT;
})(typeof globalThis !== 'undefined' ? globalThis : this);
