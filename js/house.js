/* Cutesy Town - house.js (Your House opens, with the elevator to Thimblewink House; the Airport's gate flies to Korea)
   What it holds:
     1. Your House's open colors: her cream ("more like a creamy color"), the rest are Claude's picks.
     2. the elevator: a pink elevator by the front door, with silver doors and a little up-arrow light. It stands outside,
        so there is no inside room and no new area (the same as the Forest's swirl).
     3. walking up to the elevator doors asks "Go to Thimblewink House?" with a picture and two big buttons.
     4. the Airport's gate (inside the Airport, on the right wall): it used to say "coming soon". Now walking up to it asks
        "Fly to Korea?". Yes opens the dollhouse straight into its Korea trip (a placeholder until a real Korea place is built).
     Both work exactly like the Forest's swirl (forest.js): Yes = leave the town cleanly (give up the seat, like closing the
     tab), then open the page in the SAME tab, so Back comes home. Stay = nothing happens; it asks again only after you step
     away and come back. Stepping away while it is asking closes the question.
   No credits, no jobs, no database writes. DATA and LOGIC only (no drawing of the 3D scene, no page), so the Node checks
   can load it. town.js builds the elevator from the marker here; app.js does the leaving and the going. */
(function (G) {
  'use strict';
  var CT = G.CT = G.CT || (typeof require === 'function' ? require('./core.js') : {});

  // ---------- 1. the addresses (the same tab: Back comes home) ----------
  // from=town puts a "Back to town" button in the dollhouse; trip=korea goes straight onto its plane to Korea.
  CT.DOLLHOUSE_URL = 'https://dmike1379.github.io/thimblewink-house/?from=town';
  CT.KOREA_URL = 'https://dmike1379.github.io/thimblewink-house/?trip=korea&from=town';

  // ---------- 2. Your House's colors (her cream; the roof, trim and door are Claude's picks) ----------
  CT.OPEN_COLORS = CT.OPEN_COLORS || {};
  CT.OPEN_COLORS.house = { wall: '#fbefd5', roof: '#e8879f', trim: '#ffffff', dark: '#5b4a56', door: '#9a6a43', sign: '#fffdf5',
    wood: '#8a6a4a', lift: '#f49ac1', liftDoor: '#dfe3ea', liftLamp: '#ffd34d' };

  // ---------- 3. where the elevator stands ----------
  // In Your House's own coordinates AS STORED (after town.js mirrors her drawing): +z is toward the street.
  // The elevator's middle is at x, its doors face the street at z = door; you are asked while you stand in front of them.
  CT.HOUSE_LIFT = { x: 6.9, z: 0.9, w: 2.8, d: 2.6, h: 6.4, door: 2.2 };
  CT.LIFT_ASK = { x: 6.9, z: 3.1 };          // the middle of the spot in front of the doors
  CT.LIFT_NEAR = { x: 1.5, z: 1.0 };
  CT.LIFT_AWAY = { x: 3.4, z: 3.0 };
  CT.LIFT_BACK = { x: 6.9, z: 6.6 };         // where you land when you come back: a few steps in front of the elevator
  function housePlace() { return CT.placeById('house'); }
  CT.liftWorld = function () { var p = housePlace(); return CT.toWorld(p, CT.HOUSE_LIFT.x, CT.HOUSE_LIFT.z); };
  CT.liftLocal = function (x, z) { var l = CT.placeLocal(housePlace(), x, z); return { x: l.x - CT.LIFT_ASK.x, z: l.z - CT.LIFT_ASK.z }; };
  CT.liftNear = function (x, z) { var l = CT.liftLocal(x, z); return Math.abs(l.x) < CT.LIFT_NEAR.x && Math.abs(l.z) < CT.LIFT_NEAR.z; };
  CT.liftAway = function (x, z) { var l = CT.liftLocal(x, z); return Math.abs(l.x) > CT.LIFT_AWAY.x || Math.abs(l.z) > CT.LIFT_AWAY.z; };

  // ---------- 4. the Airport's gate (room coordinates, airport.js: CT.ROOMS.airport.gate is on the right wall) ----------
  CT.GATE_NEAR = { x: 2.2, z: 1.6 };
  CT.GATE_AWAY = { x: 3.8, z: 3.2 };
  CT.GATE_BACK = { x: -13.2, z: -5 };        // back from Korea: inside the Airport, a few steps from the gate
  function gateLocal(x, z) { var r = CT.ROOMS.airport, g = r.gate; return { x: x - r.cx - g.x, z: z - r.cz - g.z }; }
  CT.gateNear = function (x, z) { var l = gateLocal(x, z); return Math.abs(l.x) < CT.GATE_NEAR.x && Math.abs(l.z) < CT.GATE_NEAR.z; };
  CT.gateAway = function (x, z) { var l = gateLocal(x, z); return Math.abs(l.x) > CT.GATE_AWAY.x || Math.abs(l.z) > CT.GATE_AWAY.z; };

  // ---------- 5. the questions: big picture buttons ----------
  CT.NPC_NAMES = CT.NPC_NAMES || {};
  CT.NPC_NAMES.lift = 'Elevator';
  CT.NPC_NAMES.gate = 'Gate 1';      // was 'Sign' while the plane ride was coming soon
  CT.LIFT_TEXT = 'Go to Thimblewink House?';
  CT.LIFT_CHOICES = [{ id: 'go', face: '\u2728', word: 'Yes, let\'s go!' }, { id: 'stay', face: '\u{1F3E1}', word: 'Stay in town' }];
  CT.GATE_TEXT = 'Fly to Korea?';
  CT.GATE_CHOICES = [{ id: 'go', face: '\u2708\uFE0F', word: 'Yes, let\'s fly!' }, { id: 'stay', face: '\u{1F3E1}', word: 'Stay in town' }];
  // who asks with the big buttons (app.js), and the picture on each question
  CT.BIG_ASK = CT.BIG_ASK || {}; CT.BIG_ASK.portal = 1; CT.BIG_ASK.lift = 1; CT.BIG_ASK.gate = 1;
  // where you land when you come back through each door (app.js reads the note it left on this tablet)
  CT.BACK_SPOTS = CT.BACK_SPOTS || {};
  CT.BACK_SPOTS.forest = function () { return CT.portalBackSpot(); };
  CT.BACK_SPOTS.house = function () {
    var p = housePlace(), w = CT.toWorld(p, CT.LIFT_BACK.x, CT.LIFT_BACK.z);
    return { x: w.x, z: w.z, yaw: p.face };          // facing out, toward the street; the camera looks at her, the elevator behind
  };
  CT.BACK_SPOTS.gate = function () {
    var r = CT.ROOMS.airport, w = CT.roomToWorld(r, CT.GATE_BACK.x, CT.GATE_BACK.z);
    return { x: w.x, z: w.z, yaw: -Math.PI / 2 };    // facing away from the gate, into the room; the camera looks at her, the gate behind
  };
  CT.backSpot = function (where) { var f = CT.BACK_SPOTS[where] || CT.BACK_SPOTS.forest; return f(); };

  // ---------- 6. one asking door (the same steps as the Forest's swirl) ----------
  // o: who (the talker), text, choices, pic, url, back (which landing spot), toast, near(x, z), away(x, z), to (event name)
  // text, choices, url and toast may be functions (asked each time: dollvisit.js adds friends' houses and Bring a friend).
  // pick(ctx, id, door): a choice of the door's own: { url, toast } = go there, 'ask' = it asked a second question, 'wait' = waiting on a friend.
  function val(v, ctx) { return typeof v === 'function' ? v(ctx) : v; }
  function door(o) {
    var S = { asking: false, held: false, going: false };
    function cancel(ctx, why) {
      if (!S.asking) return;
      S.asking = false;
      ctx.hush(o.who);
      ctx.emit({ type: 'portal_cancel', to: o.to, why: why });
    }
    var D = {
      reset: function () { S = { asking: false, held: false, going: false }; },
      state: function () { return S; },
      leave: function (ctx) { cancel(ctx, 'away'); S.held = false; },
      tick: function (ctx) {
        if (S.going) return;
        var m = ctx.me();
        if (o.away(m.x, m.z)) { cancel(ctx, 'away'); S.held = false; return; }
        if (S.asking || S.held || !o.near(m.x, m.z)) return;
        S.asking = true;
        ctx.emit({ type: 'portal_ask', to: o.to });
        ctx.talk(o.who, val(o.text, ctx), val(o.choices, ctx), function (id) { D.answer(ctx, id); }, o.pic);
      },
      answer: function (ctx, id) {
        if (!S.asking || S.going) return false;
        var how = o.pick ? o.pick(ctx, id, D) : null;
        if (how === 'ask') return true;                       // a second question is on screen: still asking
        if (how === 'wait') { S.asking = false; S.held = true; ctx.hush(o.who); return true; }   // asking a friend: walk away and back to ask again
        if (id === 'go' || (how && how.url)) {
          var url = how && how.url ? how.url : val(o.url, ctx);
          S.asking = false; S.going = true;
          ctx.hush(o.who);
          ctx.emit({ type: 'portal_go', to: o.to, url: url });
          ctx.go(url, { back: o.back, toast: how && how.toast ? how.toast : val(o.toast, ctx) });
          return true;
        }
        S.held = true;
        cancel(ctx, 'stay');
        return true;
      },
      ask: function (ctx, text, choices) { ctx.talk(o.who, text, choices, function (id) { D.answer(ctx, id); }, o.pic); }
    };
    return D;
  }
  // dollvisit.js (when loaded): HER dollhouse, and friends' houses to visit; without it, Thimblewink House as before
  CT.lift = door({ who: 'lift', pic: 'dollhouse', back: 'house', to: 'thimblewink',
    text: function () { return CT.liftText ? CT.liftText() : CT.LIFT_TEXT; }, choices: function () { return CT.liftChoices ? CT.liftChoices() : CT.LIFT_CHOICES; },
    url: function () { return CT.myDollUrl ? CT.myDollUrl() : CT.DOLLHOUSE_URL; }, toast: function () { return CT.liftToast ? CT.liftToast() : 'Up to Thimblewink House!'; },
    pick: function (ctx, id, d) { return CT.liftPick ? CT.liftPick(ctx, id, d) : null; }, near: function (x, z) { return CT.liftNear(x, z); }, away: function (x, z) { return CT.liftAway(x, z); } });
  CT.gate = door({ who: 'gate', text: CT.GATE_TEXT, pic: 'korea', back: 'gate', toast: 'Off to Korea!', to: 'korea',
    choices: function () { return CT.gateChoices ? CT.gateChoices() : CT.GATE_CHOICES; }, url: function () { return CT.gateUrl ? CT.gateUrl() : CT.KOREA_URL; },
    pick: function (ctx, id, d) { return CT.gatePick ? CT.gatePick(ctx, id, d) : null; }, near: function (x, z) { return CT.gateNear(x, z); }, away: function (x, z) { return CT.gateAway(x, z); } });
  CT.houseReset = function () { CT.lift.reset(); CT.gate.reset(); };

  // ---------- 7. the areas ----------
  CT.areas.house = {
    enter: function (ctx) { ctx.say('Your House: open! Take the pink elevator by the door.'); },
    leave: function (ctx) { CT.lift.leave(ctx); },
    tick: function (ctx) { CT.lift.tick(ctx); }
  };
  // the Airport's room keeps everything it had (airport.js); the gate is added on top
  var air = CT.areas.airport_in;
  if (air) {
    CT.areas.airport_in = {
      enter: function (ctx) { air.enter(ctx); },
      leave: function (ctx) { CT.gate.leave(ctx); air.leave(ctx); },
      tick: function (ctx, dt) { air.tick(ctx, dt); if (CT.roomAt && CT.roomAt(ctx.me().x, ctx.me().z) === CT.ROOMS.airport) CT.gate.tick(ctx); }
    };
  }

  // ---------- 8. the pictures on the questions (drawn here, nothing copied from either game) ----------
  // the dollhouse: a pink and cream house cut open, with rooms in it and a little heart
  CT.drawDollhousePic = function (g, W, H) {
    var sky = g.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, '#bfe7f8'); sky.addColorStop(1, '#fdeaf0');
    g.fillStyle = sky; g.fillRect(0, 0, W, H);
    g.fillStyle = '#9fd68a'; g.fillRect(0, H * 0.86, W, H * 0.14);
    var x0 = W * 0.3, x1 = W * 0.7, y0 = H * 0.3, y1 = H * 0.88;
    g.fillStyle = '#f3849f'; g.beginPath(); g.moveTo(x0 - W * 0.04, y0); g.lineTo(W / 2, H * 0.06); g.lineTo(x1 + W * 0.04, y0); g.closePath(); g.fill();
    g.fillStyle = '#fff3e2'; g.fillRect(x0, y0, x1 - x0, y1 - y0);
    var cols = ['#ffd9e4', '#fff1b8', '#d6ecff', '#e3f6d8'], rh = (y1 - y0) / 3, rw = (x1 - x0) / 2;
    for (var i = 0; i < 6; i++) {
      var cx = x0 + (i % 2) * rw, cy = y0 + Math.floor(i / 2) * rh;
      g.fillStyle = cols[i % 4]; g.fillRect(cx + 4, cy + 4, rw - 8, rh - 8);
    }
    g.fillStyle = '#f3849f'; g.fillRect(x0 + rw * 0.2, y0 + rh * 2 + rh * 0.45, rw * 0.6, rh * 0.35);     // a little sofa
    g.fillStyle = '#c6b4f2'; g.fillRect(x0 + rw + rw * 0.15, y0 + rh * 0.45, rw * 0.7, rh * 0.3);       // a little bed
    g.fillStyle = '#f3738a'; g.beginPath(); var hx = W / 2, hy = H * 0.2, s = H * 0.05;
    g.moveTo(hx, hy + s); g.bezierCurveTo(hx - s * 2, hy - s * 0.5, hx - s * 0.6, hy - s * 1.6, hx, hy - s * 0.4);
    g.bezierCurveTo(hx + s * 0.6, hy - s * 1.6, hx + s * 2, hy - s * 0.5, hx, hy + s); g.fill();
    g.strokeStyle = '#c86f8a'; g.lineWidth = 3; g.strokeRect(x0, y0, x1 - x0, y1 - y0);
  };
  // Korea: an evening sky, a white plane, a lantern and a few flowers (no lettering)
  CT.drawKoreaPic = function (g, W, H) {
    var sky = g.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, '#8f7fd6'); sky.addColorStop(1, '#f6b3c8');
    g.fillStyle = sky; g.fillRect(0, 0, W, H);
    g.fillStyle = '#fff6c8'; g.beginPath(); g.arc(W * 0.84, H * 0.22, H * 0.1, 0, 6.2832); g.fill();
    g.fillStyle = '#7a5a9a'; g.beginPath(); g.moveTo(0, H * 0.8); g.lineTo(W * 0.2, H * 0.58); g.lineTo(W * 0.42, H * 0.8); g.lineTo(W * 0.6, H * 0.62); g.lineTo(W, H * 0.8); g.lineTo(W, H); g.lineTo(0, H); g.fill();
    g.save(); g.translate(W * 0.42, H * 0.36); g.rotate(-0.18);
    g.fillStyle = '#ffffff'; g.beginPath(); g.ellipse(0, 0, W * 0.2, H * 0.08, 0, 0, 6.2832); g.fill();
    g.fillStyle = '#f3849f'; g.beginPath(); g.moveTo(-W * 0.16, -H * 0.02); g.lineTo(-W * 0.22, -H * 0.17); g.lineTo(-W * 0.12, -H * 0.15); g.lineTo(-W * 0.08, -H * 0.04); g.closePath(); g.fill();
    g.fillStyle = '#a9d8f5'; g.beginPath(); g.moveTo(0, H * 0.02); g.lineTo(-W * 0.08, H * 0.2); g.lineTo(W * 0.0, H * 0.2); g.lineTo(W * 0.08, H * 0.03); g.closePath(); g.fill();
    g.fillStyle = '#8fcdf0'; for (var i = -2; i <= 2; i++) { g.beginPath(); g.arc(i * W * 0.045, -H * 0.01, H * 0.018, 0, 6.2832); g.fill(); }
    g.restore();
    g.strokeStyle = '#5a4a3a'; g.lineWidth = 2; g.beginPath(); g.moveTo(W * 0.12, 0); g.lineTo(W * 0.12, H * 0.2); g.stroke();
    g.fillStyle = '#e8463c'; g.beginPath(); g.ellipse(W * 0.12, H * 0.3, W * 0.04, H * 0.1, 0, 0, 6.2832); g.fill();
    g.fillStyle = '#ffd34d'; g.fillRect(W * 0.1, H * 0.39, W * 0.04, H * 0.03);
    [[0.7, 0.9, '#ffffff'], [0.78, 0.86, '#f9b3c8'], [0.88, 0.92, '#ffffff'], [0.25, 0.9, '#f9b3c8']].forEach(function (f) {
      g.fillStyle = f[2]; g.beginPath(); g.arc(W * f[0], H * f[1], H * 0.035, 0, 6.2832); g.fill();
    });
  };
  CT.ASK_PICS = CT.ASK_PICS || {};
  CT.ASK_PICS.ember = function (g, W, H) { CT.drawEmberPic(g, W, H); };
  CT.ASK_PICS.dollhouse = CT.drawDollhousePic;
  CT.ASK_PICS.korea = CT.drawKoreaPic;

  if (typeof module !== 'undefined' && module.exports) module.exports = CT;
})(typeof globalThis !== 'undefined' ? globalThis : this);
