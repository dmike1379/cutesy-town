/* Cutesy Town - grocery.js (the Grocery Store opens)
   What it holds:
     1. the Grocery Store in color (CT.OPEN_SHAPES.grocery: her store with the big "Groceries" sign and the parking lines),
        and the room behind the doors (CT.ROOMS.grocery, 300 m away like the Bank): 3 aisles of shelves, fruit and veggie
        bins, a checkout with a register, a Help Wanted sign, the time clock, and Mr. Basil the grocer.
     2. the fun job "Find the stolen food": strawberries, cookies and carrots hide in and around the store, new spots every day
        (the same for everybody). Pays 2, once a day (bank stamp f).
     3. a real job (Mike 12/19: "She should be able to go get a job"): the Help Wanted sign offers a shift cleaning up the
        aisles. Punch IN at the time clock, sweep up 3 spills and stack 2 piles of cans, then punch OUT: the time card must be
        punched out to get paid. One paid shift a day (3 credits, bank stamp w); more shifts are just for fun. Nobody is ever
        fired: leaving in the middle just leaves the card punched in until she comes back.
     4. buying food at the checkout: an apple and water are always free; a cookie, a strawberry cup and a carrot cake slice
        cost a little (spend.js). Eating shows a happy face.
   Mike 12/23: the time card (stamp w) is EXTRA (CT.EXTRA_STAMPS): it pays 3 once a day outside the daily most of 5 for fun jobs. Sections 1-3 load in Node for the checks. */
(function (G) {
  'use strict';
  var CT = G.CT = G.CT || (typeof require === 'function' ? require('./core.js') : {});
  if (!CT.KIT && typeof require === 'function') require('./placekit.js');
  var K = CT.KIT, place = CT.placeById('grocery');
  place.open = true;

  // ---------- 1. the outside, and the room ----------
  CT.OPEN_COLORS.grocery = { wall: '#e8dcc0', roof: '#4f9a52', trim: '#ffffff', dark: '#3a4a3a', door: '#5aa9e6', sign: '#fffdf5', wood: '#8a5a35',
    leaf: '#4f9a52', snow: '#eef4fb', ground: '#a9abaf', tent2: '#4f9a52', awn: '#e2574c', awn2: '#ffffff' };
  CT.GROCERY_DOOR = { maxZ: 1.0, minZ: -0.3, halfW: 1.8, outZ: 3.4 };    // drawing coordinates (the front wall is at z 0.06)
  CT.OPEN_SHAPES.grocery = function () {
    var P = [], w = 20, h = 7, d = 10, bz = -5, f = bz + d / 2 + 0.06;
    P.push(K.box(w, h, d, 0, h / 2, bz), K.box(w + 0.4, 0.5, d + 0.4, 0, h + 0.25, bz, 'roof'));
    P.push(K.box(14, 2.2, 0.3, 0, 5.4, f + 0.12, 'trim'), K.text('Groceries', 13, 2, 0, 5.4, f + 0.3, 0, true));
    P.push(K.door(1.6, 3.4, -0.85, f), K.door(1.6, 3.4, 0.85, f));
    P.push(K.win(3.6, 2.2, -6, 2.2, f), K.win(3.6, 2.2, 6, 2.2, f));
    for (var i = 0; i < 10; i++) P.push(K.box(2.0, 0.12, 1.3, -9 + i * 2, 4.0, f + 0.6, i % 2 ? 'awn2' : 'awn'));     // a striped awning
    P.push(K.box(1.4, 1.0, 1.0, -3.6, 0.5, f + 1.2, 'wood'), K.ball(0.9, -3.6, 1.25, f + 1.2, 'awn', 1, 0.5, 1));       // a crate of apples by the door
    P.push(K.box(1.4, 1.0, 1.0, 3.6, 0.5, f + 1.2, 'wood'), K.ball(0.9, 3.6, 1.25, f + 1.2, 'leaf', 1, 0.5, 1));        // and one of greens
    for (var j = 0; j < 6; j++) P.push(K.box(0.18, 0.04, 4.4, -7.5 + j * 3, 0.03, f + 6.2, 'trim'));                     // parking lines
    return { parts: P, cols: [[0, bz, w, d], [-3.6, f + 1.2, 1.4, 1.0], [3.6, f + 1.2, 1.4, 1.0]], front: f };
  };
  var RX = -300, RZ = -300, HW = 11, HD = 8, WH = 5;
  function wall(x, z, w, ry) { return { x: x, z: z, w: w, h: WH, ry: ry }; }
  // aisles: 3 long shelves running front to back (room x positions), with a walkway between each
  CT.GROCERY_AISLES = [-5.5, 0, 5.5];
  CT.ROOMS = CT.ROOMS || {};
  CT.ROOMS.grocery = {
    id: 'grocery_in', place: 'grocery', cx: RX, cz: RZ, minX: -HW, maxX: HW, minZ: -HD, maxZ: HD,
    spawn: { x: 0, z: 6.4 }, exit: { minX: -1.6, maxX: 1.6, minZ: 7.3 },
    grocer: { x: 8.2, z: 4.6, talk: 2.8 },               // behind the checkout (on your left as you come in)
    checkout: { x: 8.2, z: 3.2, talk: 2.4 },             // where she stands to buy food
    help: { x: -9.0, z: 5.6, talk: 2.4 },                // the Help Wanted sign (on your right)
    clock: { x: -10.2, z: 1.0, talk: 1.9 },              // the time clock on the right wall
    spills: [{ x: -2.8, z: -2.5 }, { x: 2.8, z: 1.5 }, { x: 8.3, z: -4.5 }],
    cans: [{ x: -8.2, z: -5.8 }, { x: 2.8, z: -6.4 }],
    walls: [wall(0, -HD, 2 * HW, Math.PI), wall(HW, 0, 2 * HD, Math.PI / 2), wall(-HW, 0, 2 * HD, -Math.PI / 2), wall(0, HD, 2 * HW, 0)],
    cols: [[0, -HD - 0.2, 2 * HW + 0.8, 0.4], [HW + 0.2, 0, 0.4, 2 * HD + 0.8], [-HW - 0.2, 0, 0.4, 2 * HD + 0.8], [0, HD + 0.2, 2 * HW + 0.8, 0.4],
      [-5.5, -2.0, 1.4, 8.0], [0, -2.0, 1.4, 8.0], [5.5, -2.0, 1.4, 8.0],     // the 3 aisles
      [8.2, 4.0, 3.2, 1.0],                                                  // the checkout counter
      [-10.0, -6.5, 1.4, 2.6]                                                // the fruit bins in the back corner
    ]
  };
  CT.ROOMS.grocery.colors = { wall: '#f8f3e6', roof: '#4f9a52', trim: '#ffffff', dark: '#3a4a3a', door: '#5aa9e6', sign: '#fffdf5', wood: '#9a6a43' };
  CT.ROOMS.grocery.parts = function () {
    var r = CT.ROOMS.grocery, P = [];
    function box(w, h, d, x, y, z, c, ry) { P.push({ k: 'box', w: w, h: h, d: d, x: x, y: y, z: z, c: c, ry: ry || 0 }); }
    function text(t, w, h, x, y, z, ry, big) { P.push({ k: 'text', t: t, w: w, h: h, x: x, y: y, z: z, ry: ry || 0, big: !!big }); }
    function panel(w, h, x, y, z, ry, c) { P.push({ k: 'wallIn', w: w, h: h, x: x, y: y, z: z, ry: ry, c: c }); }
    box(2 * HW + 0.8, 0.1, 2 * HD + 0.8, 0, -0.05, 0, '#e9e4d6');
    for (var t = -10; t <= 10; t += 4) box(0.06, 0.012, 2 * HD, t, 0.006, 0, '#d8d2c2');                       // floor tile lines
    box(80, 0.1, 80, 0, -0.14, 0, '#bfae90');
    r.walls.forEach(function (w) { P.push({ k: 'wallIn', x: w.x, z: w.z, w: w.w, h: w.h, ry: w.ry, c: '#f8f3e6' }); });
    panel(3.6, 3.4, 0, 1.7, HD - 0.03, 0, '#ffffff'); panel(3.2, 3.2, 0, 1.6, HD - 0.05, 0, '#5aa9e6');
    text('Way out', 2.2, 0.5, 0, 3.9, HD - 0.1, Math.PI);
    text('Grocery Store', 7, 0.9, 0, 4.2, -HD + 0.08, 0);
    // 3 aisles: a long shelf unit each, with colorful boxes and cans on 3 levels, and a sign hanging over it
    var GOODS = ['#d9534f', '#f2c12e', '#5cb85c', '#3b82f6', '#e75ea8', '#f08a24', '#8b5cf6', '#2bb3a3'], names = ['Cereal & Bread', 'Cans & Pasta', 'Snacks & Drinks'];
    CT.GROCERY_AISLES.forEach(function (ax, ai) {
      box(1.2, 2.2, 8, ax, 1.1, -2, '#c9c2b0');
      for (var lv = 0; lv < 3; lv++) {
        box(1.4, 0.06, 8, ax, 0.45 + lv * 0.7, -2, '#ffffff');
        for (var g = 0; g < 10; g++) [-1, 1].forEach(function (sd) { box(0.34, 0.42, 0.55, ax + sd * 0.55, 0.7 + lv * 0.7, -5.6 + g * 0.8, GOODS[(g + lv * 3 + ai) % 8]); });
      }
      box(3.4, 0.6, 0.08, ax, 3.6, 2.2, '#4f9a52'); text(names[ai], 3.2, 0.5, ax, 3.6, 2.26, Math.PI);
    });
    // the checkout: a counter, the register, a little belt
    box(3.2, 1.0, 1.0, 8.2, 0.5, 4.0, '#4f9a52'); box(3.4, 0.1, 1.2, 8.2, 1.05, 4.0, '#ffffff');
    box(0.7, 0.5, 0.5, 9.2, 1.35, 4.0, '#3a4a3a'); box(0.6, 0.3, 0.06, 9.2, 1.75, 3.8, '#9be58a');
    box(1.6, 0.04, 0.7, 7.6, 1.12, 4.0, '#2f2d33');
    text('Checkout', 2.4, 0.5, 8.2, 3.2, 4.6, Math.PI);
    // fruit and veggie bins in the back corner
    box(1.4, 0.8, 2.6, -10.0, 0.4, -6.5, '#8a5a35');
    [['#e2574c', -7.4], ['#f2c12e', -6.5], ['#5cb85c', -5.6]].forEach(function (f) { P.push({ k: 'ball', d: 0.9, x: -10.0, y: 0.85, z: f[1], c: f[0], sx: 1.2, sy: 0.5, sz: 0.9 }); });
    // the Help Wanted sign (a board on a stand) and the time clock on the right wall
    P.push({ k: 'cone', h: 1.6, db: 0.12, dt: 0.12, tess: 6, x: r.help.x, y: 0.8, z: r.help.z, c: '#8a5a35', ctr: true });
    P.push({ k: 'board', t1: 'Help Wanted!', t2: 'Ask about a shift', x: r.help.x, y: 2.2, z: r.help.z });
    box(0.2, 1.0, 0.8, -HW + 0.12, 1.6, r.clock.z, '#3a4a3a'); box(0.22, 0.5, 0.6, -HW + 0.13, 1.75, r.clock.z, '#fff6b0');
    box(0.3, 0.35, 0.1, -HW + 0.25, 1.1, r.clock.z - 0.15, '#f2c12e');
    text('Time clock', 1.8, 0.4, -HW + 0.1, 2.5, r.clock.z, Math.PI / 2);
    return P;
  };

  // ---------- 2. the stolen food (data and steps) ----------
  CT.JOBS.forEach(function (j) { if (j.id === 'food') { j.state = 'live'; j.stamp = 'f'; j.pay = 2; j.name = 'Find the stolen food'; } });
  CT.JOBS.push({ id: 'shift', place: 'grocery', name: 'Work a shift (time card)', pay: 3, daily: true, state: 'live', stamp: 'w' });
  CT.FOOD_KINDS = [{ id: 'berries', name: 'strawberries', c: '#e2574c' }, { id: 'cookies', name: 'cookies', c: '#c98a55' }, { id: 'carrots', name: 'carrots', c: '#f08a24' }];
  CT.FOOD_SPOTS = [
    { id: 'aisle1', room: true, x: -2.8, z: -6.4 }, { id: 'aisle2', room: true, x: 2.8, z: 3.0 }, { id: 'bins', room: true, x: -8.6, z: -3.6 },
    { id: 'checkout', room: true, x: 10.0, z: 6.6 }, { id: 'front', room: true, x: -6.0, z: 6.8 }, { id: 'back', room: true, x: 8.6, z: -7.0 },
    { id: 'cart', room: false, x: -7.5, z: 3.8 }, { id: 'side', room: false, x: 11.4, z: -3.0 }, { id: 'lot', room: false, x: 4.5, z: 8.2 },
    { id: 'crate', room: false, x: 5.2, z: 2.0 }
  ];
  CT.FOOD_FIND = 1.4;
  CT.foodWorld = function (s) { return s.room ? CT.roomToWorld(CT.ROOMS.grocery, s.x, s.z) : CT.kitWorld('grocery', s.x, s.z); };
  CT.foodToday = function (day) { return CT.kitDailyPick(CT.FOOD_SPOTS, 3, day, 83).map(function (s, i) { return { spot: s, kind: CT.FOOD_KINDS[i], got: false }; }); };

  // ---------- 3. the shift and the time card (data and steps) ----------
  // card = { inAt: tablet time punched in (0 = out), tasks: { spill: [bool x3], cans: [bool x2] }, outAt }
  CT.shiftNew = function () { return { inAt: 0, outAt: 0, spill: [false, false, false], cans: [false, false] }; };
  CT.shiftDone = function (c) { return c.spill.every(Boolean) && c.cans.every(Boolean); };
  CT.shiftLeft = function (c) { return c.spill.filter(function (x) { return !x; }).length + c.cans.filter(function (x) { return !x; }).length; };
  CT.SHIFT_NEAR = 1.3;
  CT.shiftWork = function (c, q) {      // q = room coordinates: sweeps a spill or stacks a pile right here (returns what, or null)
    if (!c.inAt) return null;
    var r = CT.ROOMS.grocery, i;
    for (i = 0; i < r.spills.length; i++) if (!c.spill[i] && CT.kitNear(q, r.spills[i], CT.SHIFT_NEAR)) { c.spill[i] = true; return { what: 'spill', i: i }; }
    for (i = 0; i < r.cans.length; i++) if (!c.cans[i] && CT.kitNear(q, r.cans[i], CT.SHIFT_NEAR)) { c.cans[i] = true; return { what: 'cans', i: i }; }
    return null;
  };
  CT.FOOD_FREE = { apple: { name: 'Apple', face: '\u{1F34E}' }, water: { name: 'Water', face: '\u{1F4A7}' } };
  CT.FOOD_FACES = { cookie: '\u{1F36A}', berries: '\u{1F353}', cake: '\u{1F370}' };
  CT.NPC_NAMES = CT.NPC_NAMES || {};
  CT.NPC_NAMES.basil = 'Mr. Basil'; CT.NPC_NAMES.helpwanted = 'Help Wanted'; CT.NPC_NAMES.timeclock = 'Time clock'; CT.NPC_NAMES.checkout = 'Checkout';
  CT.BASIL_LOOK = { skin: '#b57a4e', eyes: 'happy', eyeColor: '#5a3a22', facePaint: 'none', hair: 'short', hairColor: '#2a1a10', hat: 'cap', hatColor: '#4f9a52',
    outfit: 'overalls', outfitColor: '#4f9a52', pantsColor: '#2e3a52', backpack: 'none', packColor: '#5cb85c', scarf: 'bandana', scarfColor: '#e2574c', boots: 'sneakers', bootsColor: '#2b2b2b', glasses: 'none', emote: 'wave' };
  CT.BIG_ASK = CT.BIG_ASK || {}; CT.BIG_ASK.basil = 1; CT.BIG_ASK.helpwanted = 1; CT.BIG_ASK.timeclock = 1; CT.BIG_ASK.checkout = 1;

  // ---------- the store as areas ----------
  var S = { day: -1, food: null, active: false, paying: false, paid: false, said: {}, held: {}, card: CT.shiftNew(), shiftPaying: false, ui: null };
  CT.grocerySession = function () { return S; };
  function room() { return CT.ROOMS.grocery; }
  function inRoom(m) { var r = room(); return { x: m.x - r.cx, z: m.z - r.cz }; }
  function freshDay(ctx) {
    var d = ctx.bank && ctx.bank.ready ? ctx.bank.today() : -1; if (d < 0 || d === S.day) return;
    S.day = d; S.food = CT.foodToday(d); S.active = false; S.paid = false;
    if (S.ui) S.ui.food();
  }
  function ask(ctx, key, who, text, choices, cb, pic) { if (S.said[key] || S.held[key]) return; S.said[key] = 1; ctx.talk(who, text, choices, cb, pic); }
  function unask(ctx, key, who) { if (S.said[key]) ctx.hush(who); delete S.said[key]; delete S.held[key]; }
  CT.areas.grocery = {
    enter: function (ctx) { ctx.say('The Grocery Store: open! Walk in the big doors.'); },
    leave: function () {},
    tick: function (ctx) {
      var m = ctx.me(), l = CT.kitLocal('grocery', m.x, m.z), D = CT.GROCERY_DOOR;
      if (l.z < D.maxZ && l.z > D.minZ && Math.abs(l.x) < D.halfW) {
        var r = room(), w = CT.roomToWorld(r, r.spawn.x, r.spawn.z);
        ctx.emit({ type: 'door', place: 'grocery', to: 'in' });
        ctx.teleport(w.x, w.z, Math.PI, 0);
      }
    }
  };
  function payFood(ctx) {
    if (S.paying || !ctx.bank) return;
    S.paying = true;
    ctx.bank.payJob('food').then(function (res) {
      S.paying = false;
      if (res === 'error') { ctx.say('Oops! The bank could not save that. Try again in a moment.'); return; }
      S.paid = true; S.active = false;
      ctx.emit({ type: 'food_done', pay: res });
      ctx.talk('basil', res === 'paid' ? 'You found all the stolen food! Here are your credits. Thank you!' : res === 'full' ? 'You found it all! Thank you! ' + CT.PURSE_FULL : 'You found it all! Thank you! (You already earned this one today.)');
      if (res === 'paid') ctx.say('Stolen food found! +' + ctx.bank.lastAmount + ' ' + CT.CREDIT_WORD);
    });
  }
  CT.groceryFoodTick = function (ctx, m) {
    if (!S.active || !S.food) return -1;
    var hit = -1;
    S.food.forEach(function (it, i) { if (it.got || hit >= 0) return; var w = CT.foodWorld(it.spot); if (CT.dist(m.x, m.z, w.x, w.z) < CT.FOOD_FIND) hit = i; });
    if (hit < 0) return -1;
    S.food[hit].got = true;
    var left = S.food.filter(function (it) { return !it.got; }).length;
    ctx.emit({ type: 'food_found', kind: S.food[hit].kind.id, left: left });
    ctx.say('You found the ' + S.food[hit].kind.name + '! ' + (left ? left + ' more to go.' : 'That\'s all of it!'));
    if (S.ui) S.ui.food();
    if (!left) payFood(ctx);
    return hit;
  };
  CT.punchIn = function (ctx) {
    if (S.card.inAt) return false;
    S.card = CT.shiftNew(); S.card.inAt = Date.now();
    ctx.emit({ type: 'timecard', what: 'in' });
    ctx.talk('timeclock', 'Punched IN! Sweep up the 3 spills and stack the 2 piles of cans. Then come back and punch OUT to get paid.');
    if (S.ui) S.ui.shift();
    return true;
  };
  CT.punchOut = function (ctx) {
    var c = S.card; if (!c.inAt || !CT.shiftDone(c) || S.shiftPaying) return false;
    c.outAt = Date.now();
    ctx.emit({ type: 'timecard', what: 'out' });
    var finish = function (res) {
      S.shiftPaying = false; S.lastCard = { inAt: c.inAt, outAt: c.outAt }; S.card = CT.shiftNew();
      if (S.ui) S.ui.shift();
      ctx.talk('basil', res === 'paid' ? 'Great work today! Here is your pay: ' + ctx.bank.lastAmount + ' ' + CT.CREDIT_WORD + 's.' :
        res === 'full' ? 'Great work today! ' + CT.PURSE_FULL : res === 'already' ? 'Great work! You already got paid for a shift today. Thank you for the extra help!' : 'Great work! The bank is busy, so punch in and out again later to get paid.');
      if (res === 'paid') ctx.say('Shift done! +' + ctx.bank.lastAmount + ' ' + CT.CREDIT_WORD);
    };
    if (!ctx.bank || !ctx.bank.ready) { finish('error'); return true; }
    S.shiftPaying = true;
    ctx.bank.payJob('shift').then(finish);
    return true;
  };
  CT.areas.grocery_in = {
    enter: function (ctx) { ctx.say('Inside the Grocery Store'); },
    leave: function (ctx) { ['basil', 'helpwanted', 'timeclock', 'checkout'].forEach(function (w) { ctx.hush(w); }); S.said = {}; S.held = {}; if (S.ui) S.ui.left(); },
    tick: function (ctx) {
      var r = room(), m = ctx.me(), q = inRoom(m);
      if (q.z > r.exit.minZ && q.x > r.exit.minX && q.x < r.exit.maxX) {
        var o = CT.kitWorld('grocery', 0, CT.GROCERY_DOOR.outZ);
        ctx.emit({ type: 'door', place: 'grocery', to: 'out' });
        ctx.teleport(o.x, o.z, CT.kitWrap(place.face), CT.kitWrap(place.face + Math.PI));
        return;
      }
      freshDay(ctx);
      // Mr. Basil and the stolen food
      if (CT.kitNear(q, r.grocer, r.grocer.talk) && S.food) {
        var done = S.paid || (ctx.bank && ctx.bank.ready && ctx.bank.paidToday('food'));
        if (done) ask(ctx, 'basil', 'basil', 'Thanks again for finding the stolen food! Want a snack? Stand at the checkout.');
        else if (S.active) ask(ctx, 'basil', 'basil', 'Keep looking! ' + S.food.filter(function (it) { return !it.got; }).length + ' more to find.');
        else ask(ctx, 'basil', 'basil', 'Hi, I\'m Mr. Basil! Oh no, someone took the strawberries, the cookies and the carrots! Can you find them? Look in the store and outside.',
          [{ id: 'yes', face: '\u{1F50D}', word: 'Yes, I\'ll find them!' }, { id: 'no', face: '\u{1F44B}', word: 'Not now' }], function (id) {
            if (id !== 'yes') { S.held.basil = 1; ctx.talk('basil', 'Okay! Come back if you want to help.'); return; }
            S.active = true; ctx.emit({ type: 'food_start' }); ctx.talk('basil', 'Thank you! Look all around!'); if (S.ui) S.ui.food();
          });
      } else if (!CT.kitNear(q, r.grocer, r.grocer.talk + 2)) unask(ctx, 'basil', 'basil');
      // the checkout: buy food (or get the free apple and water)
      if (CT.kitNear(q, r.checkout, r.checkout.talk)) ask(ctx, 'checkout', 'checkout', 'Want something to eat?', [{ id: 'menu', face: '\u{1F6D2}', word: 'Show me the food' }, { id: 'no', face: '\u{1F44B}', word: 'No, thanks' }],
        function (id) { ctx.hush('checkout'); if (id === 'menu' && S.ui) S.ui.menu(); else S.held.checkout = 1; });
      else if (!CT.kitNear(q, r.checkout, r.checkout.talk + 1.5)) unask(ctx, 'checkout', 'checkout');
      // the Help Wanted sign
      if (CT.kitNear(q, r.help, r.help.talk)) {
        var paidShift = ctx.bank && ctx.bank.ready && ctx.bank.paidToday('shift');
        ask(ctx, 'help', 'helpwanted', S.card.inAt ? 'You are working a shift! ' + CT.shiftLeft(S.card) + ' jobs left, then punch out at the time clock.' :
          paidShift ? 'Help Wanted! You already worked your paid shift today. You can help again just for fun!' : 'Help Wanted! Work a shift cleaning up the aisles and earn 3 credits. Punch in at the time clock by the wall to start.');
      } else if (!CT.kitNear(q, r.help, r.help.talk + 1.5)) unask(ctx, 'help', 'helpwanted');
      // the time clock: punch in, or punch out when the work is done
      if (CT.kitNear(q, r.clock, r.clock.talk + 0.8)) {
        if (!S.card.inAt) ask(ctx, 'clock', 'timeclock', 'Time clock. Start a shift?', [{ id: 'in', face: '\u{1F552}', word: 'Punch IN' }, { id: 'no', face: '\u{1F44B}', word: 'Not now' }],
          function (id) { ctx.hush('timeclock'); if (id === 'in') { delete S.said.clock; S.held.clock = 1; CT.punchIn(ctx); } else S.held.clock = 1; });
        else if (CT.shiftDone(S.card)) ask(ctx, 'clockout', 'timeclock', 'All done! Punch out to get paid.', [{ id: 'out', face: '\u{1F552}', word: 'Punch OUT' }],
          function () { CT.punchOut(ctx); });
        else ask(ctx, 'clockbusy', 'timeclock', 'You are punched in. ' + CT.shiftLeft(S.card) + ' jobs left: sweep the spills and stack the cans.');
      } else if (!CT.kitNear(q, r.clock, r.clock.talk + 2)) { unask(ctx, 'clock', 'timeclock'); unask(ctx, 'clockout', 'timeclock'); unask(ctx, 'clockbusy', 'timeclock'); }
      // the work itself: walk to a spill to sweep it, walk to a pile of cans to stack it
      var did = CT.shiftWork(S.card, q);
      if (did) {
        ctx.emit({ type: 'shift_task', what: did.what, i: did.i, left: CT.shiftLeft(S.card) });
        ctx.say((did.what === 'spill' ? 'Swept up!' : 'Stacked!') + ' ' + (CT.shiftLeft(S.card) ? CT.shiftLeft(S.card) + ' more.' : 'All done! Punch out at the time clock.'));
        if (S.ui) S.ui.shift();
      }
    }
  };

  // ---------- 4. on the page ----------
  CT.kitOn('attach', function (opts, ctx) {
    var B = G.BABYLON; if (!B || !opts.R) return;
    var R = opts.R, scene = R.scene, r = room(), doc = typeof document !== 'undefined' ? document : null;
    var basil = CT.kitNpc(R, CT.BASIL_LOOK, CT.NPC_NAMES.basil, 'grocery_in');
    basil.place(r.cx + r.grocer.x, r.cz + r.grocer.z, Math.PI);
    // the stolen food pieces
    var foodNodes = [];
    function foodMesh(kind) {
      var nd = new B.TransformNode('food_' + kind.id, scene), P = [];
      if (kind.id === 'berries') { P.push(K.box(0.6, 0.25, 0.45, 0, 0.13, 0, 'box')); [[-0.15, -0.08], [0.12, 0.05], [0, -0.1], [-0.05, 0.1]].forEach(function (b) { P.push(K.ball(0.18, b[0], 0.33, b[1], 'c')); }); }
      else if (kind.id === 'cookies') { [0, 1, 2].forEach(function (i) { P.push(K.cyl(0.07, 0.42, 12, 0, 0.05 + i * 0.08, 0, 'c')); }); }
      else { [-0.15, 0, 0.15].forEach(function (x) { P.push({ k: 'cone', h: 0.55, db: 0.12, dt: 0, tess: 8, x: x, y: 0.08, z: 0, c: 'c', rx: Math.PI / 2 }, K.ball(0.14, x, 0.08, -0.32, 'leaf')); }); }
      R.buildParts(P, nd, { c: kind.c, box: '#ffffff', leaf: '#5cb85c' });
      return nd;
    }
    function drawFood() {
      foodNodes.forEach(function (n) { n.dispose(); }); foodNodes = [];
      if (!S.food) return;
      S.food.forEach(function (it) { var nd = foodMesh(it.kind), w = CT.foodWorld(it.spot); nd.position.set(w.x, 0.02, w.z); nd.metadata = { room: it.spot.room, it: it }; foodNodes.push(nd); });
    }
    // the shift's spills (blue puddles) and the piles of cans (a jumble, then a neat stack)
    var spillNodes = r.spills.map(function (s, i) { var nd = new B.TransformNode('spill' + i, scene); R.buildParts([K.cyl(0.03, 1.1, 14, 0, 0.02, 0, 'w'), K.cyl(0.03, 0.6, 10, 0.4, 0.025, 0.3, 'w')], nd, { w: '#7fc4ec' }); nd.position.set(r.cx + s.x, 0, r.cz + s.z); return nd; });
    var canNodes = r.cans.map(function (s, i) {
      var messy = new B.TransformNode('cansMessy' + i, scene), neat = new B.TransformNode('cansNeat' + i, scene);
      R.buildParts([K.cyl(0.3, 0.22, 10, -0.3, 0.15, 0, 'c', 0, 1.57), K.cyl(0.3, 0.22, 10, 0.1, 0.15, 0.3, 'c'), K.cyl(0.3, 0.22, 10, 0.35, 0.12, -0.2, 'c', 1.57, 0), K.cyl(0.3, 0.22, 10, 0, 0.12, -0.35, 'd', 0, 1.2)], messy, { c: '#d9534f', d: '#3b82f6' });
      var P = []; [[-0.25, 0, 0], [0, 0, 0], [0.25, 0, 0], [-0.12, 1, 0], [0.12, 1, 0], [0, 2, 0]].forEach(function (p, k) { P.push(K.cyl(0.3, 0.22, 10, p[0], 0.15 + p[1] * 0.3, p[2], k % 2 ? 'd' : 'c')); });
      R.buildParts(P, neat, { c: '#d9534f', d: '#3b82f6' });
      messy.position.set(r.cx + s.x, 0, r.cz + s.z); neat.position.set(r.cx + s.x, 0, r.cz + s.z);
      return { messy: messy, neat: neat };
    });
    // the time card: a little card on screen while punched in (IN time, jobs left)
    var cardEl = null;
    function showCard() {
      if (!doc) return;
      if (!cardEl) { cardEl = doc.createElement('div'); cardEl.id = 'timeCard'; cardEl.className = 'timecard hidden'; (doc.getElementById('hud') || doc.body).appendChild(cardEl); }
      var c = S.card, on = !!c.inAt && R.isInside() === 'grocery_in';
      cardEl.classList.toggle('hidden', !on);
      if (!on) return;
      var t = new Date(c.inAt), hh = t.getHours() % 12 || 12, mm = ('0' + t.getMinutes()).slice(-2);
      cardEl.innerHTML = '<b>TIME CARD</b><div>IN: ' + hh + ':' + mm + '</div><div>OUT: ' + (CT.shiftDone(c) ? 'punch out!' : '--') + '</div>' +
        '<div>' + c.spill.map(function (x) { return x ? '\u2705' : '\u{1F4A7}'; }).join('') + ' ' + c.cans.map(function (x) { return x ? '\u2705' : '\u{1F96B}'; }).join('') + '</div>';
    }
    // the food window at the checkout (big buttons)
    var menu = null, happy = null;
    function buildMenu() {
      menu = doc.createElement('div'); menu.id = 'foodPanel'; menu.className = 'panel hidden';
      menu.innerHTML = '<div class="card dress"><button class="xbtn" type="button" aria-label="Close" data-x="1">&#10005;</button><h2>Checkout</h2><div class="dressprem" id="foodList"></div><p class="small center" id="foodMsg">The apple and the water are always free.</p><div class="center"><button class="btn primary" data-x="1">Done</button></div></div>';
      doc.body.appendChild(menu);
      menu.addEventListener('click', function (ev) {
        var el = ev.target.closest('[data-x],[data-free],[data-buy]'); if (!el) return; ev.preventDefault();
        if (el.hasAttribute('data-x')) { closeMenu(); return; }
        if (el.hasAttribute('data-free')) { eat(CT.FOOD_FREE[el.getAttribute('data-free')].face, CT.FOOD_FREE[el.getAttribute('data-free')].name); opts.emit({ type: 'eat', item: el.getAttribute('data-free'), free: true }); return; }
        var id = el.getAttribute('data-buy'), db = opts.db ? opts.db() : null, uid = opts.uid ? opts.uid() : null;
        if (opts.fake && G.__townFakeStore) db = G.__townFakeStore.client({ uid: uid });
        $('foodMsg').textContent = 'One moment...';
        CT.shopBuy(db, uid, id, opts.TS ? opts.TS() : null).then(function (res) {
          opts.emit({ type: 'buy', item: id, res: res });
          if (res === 'bought') { eat(CT.FOOD_FACES[id], CT.SHOP_ITEMS[id].name); $('foodMsg').textContent = 'Yum! You bought a ' + CT.SHOP_ITEMS[id].name.toLowerCase() + '.'; }
          else { $('foodMsg').textContent = CT.SHOP_WORDS[res] || CT.SHOP_WORDS.error; opts.toast(CT.SHOP_WORDS[res] || CT.SHOP_WORDS.error); }
        });
      });
    }
    function $(id) { return doc.getElementById(id); }
    function drawMenu() {
      var h = '';
      Object.keys(CT.FOOD_FREE).forEach(function (k) { var f = CT.FOOD_FREE[k]; h += '<div class="premcard"><div class="premface">' + f.face + '</div><div class="premname">' + f.name + '</div><div class="premprice">Free</div><button class="btn primary" data-free="' + k + '">Eat</button></div>'; });
      ['cookie', 'berries', 'cake'].forEach(function (k) { var it = CT.SHOP_ITEMS[k]; h += '<div class="premcard"><div class="premface">' + CT.FOOD_FACES[k] + '</div><div class="premname">' + it.name + '</div><div class="premprice">' + it.price + ' credit' + (it.price > 1 ? 's' : '') + '</div><button class="btn" data-buy="' + k + '">Buy</button></div>'; });
      $('foodList').innerHTML = h;
    }
    function openMenu() { if (!doc) return; if (!menu) buildMenu(); drawMenu(); $('foodMsg').textContent = 'The apple and the water are always free.'; menu.classList.remove('hidden'); if (opts.cover) opts.cover(true); opts.emit({ type: 'food_menu' }); }
    function closeMenu() { if (menu) menu.classList.add('hidden'); if (opts.cover) opts.cover(false); }
    // eating: a happy face over her head for a moment, and she cheers
    function eat(face, name) {
      if (!doc) return;
      if (!happy) { happy = doc.createElement('div'); happy.id = 'happyFace'; happy.className = 'happyface hidden'; (doc.getElementById('hud') || doc.body).appendChild(happy); }
      happy.textContent = face + ' \u{1F60A}'; happy.classList.remove('hidden');
      clearTimeout(happy.t); happy.t = setTimeout(function () { happy.classList.add('hidden'); }, 2200);
      if (R.wave) R.wave('me');
      opts.toast('Yum! ' + name + '!');
    }
    S.ui = { food: drawFood, shift: showCard, menu: openMenu, left: function () { closeMenu(); showCard(); }, happy: function () { return happy; } };
    CT.groceryStats = function () {
      var n = 0, v = 0;
      basil.meshes().forEach(function (mm) { n++; v += mm.getTotalVertices(); });
      spillNodes.concat(canNodes.map(function (c) { return c.messy; }), canNodes.map(function (c) { return c.neat; })).forEach(function (nd) { nd.getChildMeshes().forEach(function (mm) { n++; v += mm.getTotalVertices(); }); });
      return { meshes: n, vertices: v };
    };
    CT.kitOn('tick', function (dt) {
      var ins = R.isInside(), here = ins === 'grocery_in', m = opts.me(), c = S.card;
      basil.frame(dt);
      if (here && CT.dist(m.x, m.z, basil.x, basil.z) < 5) basil.face(m.x, m.z); else basil.yaw = Math.PI;
      foodNodes.forEach(function (nd) { var it = nd.metadata.it, show = S.active && !it.got && (nd.metadata.room ? here : !ins); nd.setEnabled(show); if (show) nd.rotation.y += dt; });
      if (S.active && ctx && !(CT.vehBusy && CT.vehBusy())) CT.groceryFoodTick(ctx, m);
      spillNodes.forEach(function (nd, i) { nd.setEnabled(here && !(c.inAt && c.spill[i])); });
      canNodes.forEach(function (cn, i) { var neat = here && !!c.inAt && c.cans[i]; cn.neat.setEnabled(neat); cn.messy.setEnabled(here && !neat); });
      if (cardEl || c.inAt) showCard();
    });
    CT.kitOn('reset', function () { closeMenu(); S.said = {}; S.held = {}; });
  });

  if (typeof module !== 'undefined' && module.exports) module.exports = CT;
})(typeof globalThis !== 'undefined' ? globalThis : this);
