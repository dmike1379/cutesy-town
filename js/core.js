/* Cutesy Town - core.js
   The town as DATA: the 3x3 grid, the 8 places (each its own area), the jobs list (data, not code),
   the one event bus every move and event passes through, and the character options (shared with avatar.js).
   No drawing here and no network here, so the Node checks can load it. */
(function (G) {
  'use strict';
  var CT = G.CT = G.CT || {};
  var EH = G.EH = G.EH || {};          // avatar.js (from the forest game) reads its options from EH

  CT.VERSION = 'house1';
  CT.C = {
    CELL: 40,            // one square of the 3x3 map, meters
    STEP: 52,            // center to center of two squares (40 m square + 12 m street)
    EDGE: 84,            // you can walk this far from the middle
    WALK: 5.2, RUN: 8.5, // meters a second
    RADIUS: 0.45,        // a character's size for bumping into walls
    MAX_PLAYERS: 6,      // Mike 12/19: cap the town at 6
    ZOOM_MIN: 0.6, ZOOM_FP: 1.0, ZOOM_MAX: 34,
    NICK_MAX: 24
  };
  var C = CT.C;

  // ---------- the 8 places, in her numbered spots (her map, 12/19) ----------
  // spot 1-3 top row, 4 + gazebo + 5 middle row, 6-8 bottom row. "Top" of her map is north (-z), so you
  // start at the gazebo looking at the top row. color = her color, used when the place opens (it is grey until then).
  // face = which way the front door looks (radians, 0 = toward +z / south).
  CT.PLACES = [
    { id: 'music',   spot: 1, name: 'Music School',      col: 0, row: 0, color: '#c9b8e8', open: false },
    { id: 'snow',    spot: 2, name: 'Snow Place',        col: 1, row: 0, color: '#eef4fb', open: false },
    { id: 'house',   spot: 3, name: 'Your House',        col: 2, row: 0, color: '#f3e6c8', open: true },    // house night: open, in her cream, with the elevator
    { id: 'forest',  spot: 4, name: 'Forest',            col: 0, row: 1, color: '#4f9a52', open: true },   // portal night: open, with the swirl to Emberlight
    { id: 'bank',    spot: 5, name: 'Clock Tower Bank',  col: 2, row: 1, color: '#f3e6c8', open: true },   // night 2: open, in her cream
    { id: 'clothes', spot: 6, name: 'Clothes Shop',      col: 0, row: 2, color: '#9b6fd0', open: false },
    { id: 'airport', spot: 7, name: 'Airport to Korea',  col: 1, row: 2, color: '#f3e6c8', open: true },    // night 3: open, in her cream
    { id: 'grocery', spot: 8, name: 'Grocery Store',     col: 2, row: 2, color: '#e8dcc0', open: false }
  ];
  CT.CENTER = { id: 'center', name: 'Town Center', col: 1, row: 1 };
  CT.PLACES.forEach(function (p) {
    // Babylon's x runs to the LEFT when you look at the top row (from the start spot), so her left column is +x
    p.x = (1 - p.col) * C.STEP; p.z = (p.row - 1) * C.STEP;
    // fronts look at the street toward the middle row; the middle row looks at the gazebo
    p.face = p.row === 0 ? 0 : p.row === 2 ? Math.PI : (p.col === 0 ? -Math.PI / 2 : Math.PI / 2);
  });
  CT.placeById = function (id) { for (var i = 0; i < CT.PLACES.length; i++) if (CT.PLACES[i].id === id) return CT.PLACES[i]; return null; };

  // which square a point is in: a place id, 'center', or 'street'
  CT.areaAt = function (x, z) {
    var room = CT.roomAt ? CT.roomAt(x, z) : null;          // inside a building (bank.js, airport.js)
    if (room) return room.id;
    var h = C.CELL / 2;
    for (var col = 0; col < 3; col++) for (var row = 0; row < 3; row++) {
      var cx = (1 - col) * C.STEP, cz = (row - 1) * C.STEP;
      if (Math.abs(x - cx) <= h && Math.abs(z - cz) <= h) {
        if (col === 1 && row === 1) return 'center';
        for (var i = 0; i < CT.PLACES.length; i++) if (CT.PLACES[i].col === col && CT.PLACES[i].row === row) return CT.PLACES[i].id;
      }
    }
    return 'street';
  };
  CT.AREA_IDS = ['street', 'center'].concat(CT.PLACES.map(function (p) { return p.id; })).concat(['bank_in', 'airport_in']);   // keep the order (add at the end): the number is sent to friends

  // local (building) coordinates -> world. Local +z is out of the front door.
  CT.toWorld = function (p, lx, lz) {
    var c = Math.cos(p.face), s = Math.sin(p.face);
    return { x: p.x + lx * c + lz * s, z: p.z - lx * s + lz * c };
  };

  // ---------- jobs: a LIST, not code (plan Base-3). 2 slots a place, retire and swap, 5 credits a day at most ----------
  // Night 2: the robber is live (bank.js). Night 3: the black suitcase and the bag-finding learning game (airport.js).
  // Pay numbers are Mike's (12/19). stamp = the letter in the player's bank record that says "paid today" for that job
  // (admin/make_rules.py has the same letters, pays and cap). DAILY_CREDIT_CAP = the most a player earns in one day across
  // the whole town (plan Base-3); a job that would go over it pays only what is left (maybe 0) and still counts as done.
  CT.DAILY_CREDIT_CAP = 5;
  // Mike 12/23: the cap of 5 is for FUN jobs only. These stamps are EXTRA: once a day, their own pay, never counted toward
  // the cap and never cut by it (p = the Korean Phrase Booth, a learning stamp; w = the grocery time card, the job she chose;
  // h = the Korean School practice stamp, korean_lessons.js).
  // A new learning stamp goes in this list too (and in EXTRA in the rules' build_merged.py).
  CT.EXTRA_STAMPS = ['p', 'w', 'h', 'm'];   // m = music practice (musicpractice.js), a learning stamp
  CT.isExtraStamp = function (st) { return CT.EXTRA_STAMPS.indexOf(st) >= 0; };
  CT.JOB_SLOTS = 2;
  CT.JOBS = [
    { id: 'robber',    place: 'bank',    name: 'Find the robber',       pay: 1, daily: true, state: 'live', stamp: 'r' },
    { id: 'suitcase',  place: 'airport', name: 'Find the black suitcase', pay: 2, daily: true, state: 'live', stamp: 's' },
    { id: 'luggage',   place: 'airport', name: 'Help her find her bag',  pay: 5, daily: true, state: 'live', stamp: 'k', learn: true },
    { id: 'snowman',   place: 'snow',    name: 'Snowman quest',          pay: 0, daily: false, state: 'later' },
    { id: 'clothes',   place: 'clothes', name: 'Find the lost clothes',  pay: 2, daily: true, state: 'later' },
    { id: 'food',      place: 'grocery', name: 'Find the missing food',  pay: 2, daily: true, state: 'later' },
    { id: 'litter',    place: 'forest',  name: 'Clean up litter',        pay: 2, daily: true, state: 'later' }
  ];
  // the jobs a place shows today: live ones only, at most JOB_SLOTS
  CT.jobsFor = function (placeId, jobs) {
    return (jobs || CT.JOBS).filter(function (j) { return j.place === placeId && j.state === 'live'; }).slice(0, CT.JOB_SLOTS);
  };
  CT.checkJobs = function (jobs) {
    var bad = [], per = {};
    (jobs || CT.JOBS).forEach(function (j) {
      if (!CT.placeById(j.place)) bad.push(j.id + ': no such place');
      if (!(j.pay >= 0 && j.pay <= CT.DAILY_CREDIT_CAP)) bad.push(j.id + ': pay out of range');
      if (['later', 'live', 'retired'].indexOf(j.state) < 0) bad.push(j.id + ': bad state');
      if (j.state === 'live' && !j.extra) per[j.place] = (per[j.place] || 0) + 1;   // extra: not one of the place's slots (the Phrase Booth)
    });
    for (var k in per) if (per[k] > CT.JOB_SLOTS) bad.push(k + ': more than ' + CT.JOB_SLOTS + ' live jobs');
    return bad;
  };

  // ---------- the one place every move and event passes through (plan Base-1) ----------
  // CT.bus.emit({type, ...}) -> every '*' listener (a recorder), then every listener for that type.
  // Later the movie maker can listen to '*' and replay a day; places listen for 'area' to wake up.
  CT.createBus = function () {
    var subs = {}, count = 0, last = [];
    var bus = {
      on: function (type, fn) { (subs[type] = subs[type] || []).push(fn); return function () { subs[type] = subs[type].filter(function (f) { return f !== fn; }); }; },
      emit: function (e) {
        if (!e || typeof e.type !== 'string') throw new Error('an event needs a type');
        count++;
        last.push(e); if (last.length > 50) last.shift();
        (subs['*'] || []).slice().forEach(function (f) { f(e); });     // the recorder first, so it sees things in the order they happen
        (subs[e.type] || []).slice().forEach(function (f) { f(e); });
        return e;
      },
      count: function () { return count; },
      recent: function () { return last.slice(); }
    };
    return bus;
  };

  // ---------- each place is its own area (plan Base-2) ----------
  // Night 1: every place is "Opening soon". A later night replaces one entry, e.g. CT.areas.bank = {enter, leave, tick}.
  CT.areas = {};
  CT.PLACES.forEach(function (p) {
    CT.areas[p.id] = {
      enter: function (ctx) { ctx.say(p.name + ': opening soon!'); },
      leave: function () {},
      tick: function () {}
    };
  });
  CT.areas.center = { enter: function (ctx) { ctx.say('Town Center'); }, leave: function () {}, tick: function () {} };
  CT.areas.street = { enter: function () {}, leave: function () {}, tick: function () {} };
  // watches 'move' events and fires 'area' events when you step into another square
  CT.trackAreas = function (bus, ctx) {
    var cur = null;
    bus.on('move', function (e) {
      if (!e.self) return;
      var a = CT.areaAt(e.x, e.z);
      if (a === cur) return;
      var was = cur; cur = a;
      if (was && CT.areas[was]) CT.areas[was].leave(ctx);
      bus.emit({ type: 'area', self: true, from: was, to: a });
      if (CT.areas[a]) CT.areas[a].enter(ctx);
    });
    return { current: function () { return cur; } };
  };

  // ---------- this tablet's player card (plan Base-4: saves stay on the tablet) ----------
  // kind: a place to remember kind acts (plan In-8). Nothing writes to it on night 1.
  // words: how many times each Korean clue word was solved WITH its sound playing (the learning game, airport.js)
  CT.newCard = function () { return { v: 1, nick: '', look: null, credits: 0, kind: [], words: {}, made: Date.now() }; };
  CT.cleanCard = function (c) {
    var out = CT.newCard();
    if (c && typeof c === 'object') {
      out.nick = CT.cleanNick(c.nick);
      out.look = c.look ? EH.normalizeAvatar(c.look) : null;
      out.credits = Math.max(0, Math.floor(+c.credits || 0));
      out.kind = Array.isArray(c.kind) ? c.kind.slice(-200) : [];
      if (c.words && typeof c.words === 'object') for (var w in c.words) if (/^[a-z]{1,16}$/.test(w) && +c.words[w] > 0) out.words[w] = Math.min(999, Math.floor(+c.words[w]));
      out.made = +c.made || out.made;
    }
    return out;
  };

  // ---------- nicknames: picked from words, never typed, so no real name ends up in the town ----------
  CT.NICK_A = ['Sparkly', 'Happy', 'Sunny', 'Snowy', 'Cozy', 'Bouncy', 'Twinkle', 'Giggly', 'Brave', 'Sleepy', 'Fluffy', 'Jolly', 'Starry', 'Minty', 'Rosy', 'Zippy'];
  CT.NICK_B = ['Fox', 'Bunny', 'Kitty', 'Panda', 'Owl', 'Penguin', 'Puppy', 'Unicorn', 'Otter', 'Koala', 'Dragon', 'Llama', 'Hedgehog', 'Duckling', 'Bear', 'Robin'];
  CT.randomNick = function (rand) {
    rand = rand || Math.random;
    return CT.NICK_A[Math.floor(rand() * CT.NICK_A.length)] + ' ' + CT.NICK_B[Math.floor(rand() * CT.NICK_B.length)];
  };
  // only "Word Word" from the two lists is kept; anything else becomes ''
  CT.cleanNick = function (n) {
    var m = /^([A-Za-z]+) ([A-Za-z]+)$/.exec(String(n || ''));
    return m && CT.NICK_A.indexOf(m[1]) >= 0 && CT.NICK_B.indexOf(m[2]) >= 0 ? m[0] : '';
  };

  // ---------- character options (copied from the forest game's core.js so avatar.js works unchanged) ----------
  function opts(list) { return list.map(function (x) { return { id: x[0], name: x[1] }; }); }
  var FUN = ['#d9534f', '#f08a24', '#f2c12e', '#5cb85c', '#2bb3a3', '#3b82f6', '#8b5cf6', '#e75ea8', '#f4f1e8', '#6b4a2e', '#3a3f4a', '#1f6f4a'];
  EH.AVATAR = {
    skin: { label: 'Skin', colors: ['#ffe0c7', '#f6caa0', '#e8b58b', '#d39a6a', '#b57a4e', '#8d5a36', '#6b4226', '#4a2c18'] },
    eyes: { label: 'Eyes', options: opts([['dots', 'Dots'], ['big', 'Big'], ['happy', 'Happy'], ['sleepy', 'Sleepy'], ['wink', 'Wink'], ['sparkle', 'Sparkle']]) },
    eyeColor: { label: 'Eye color', colors: ['#5a3a22', '#3b82f6', '#3f9d5a', '#9a7b3c', '#8b5cf6', '#2b2b2b'] },
    facePaint: { label: 'Face', options: opts([['none', 'Plain'], ['freckles', 'Freckles'], ['blush', 'Rosy cheeks'], ['whiskers', 'Whiskers'], ['stripes', 'Stripes'], ['star', 'Star'], ['leaf', 'Leaf']]) },
    hair: { label: 'Hair', options: opts([['short', 'Short'], ['long', 'Long'], ['ponytail', 'Ponytail'], ['braids', 'Braids'], ['bun', 'Bun'], ['curly', 'Curly'], ['pigtails', 'Pigtails'], ['buzz', 'Buzz'], ['none', 'None']]) },
    hairColor: { label: 'Hair color', colors: ['#2a1a10', '#5a3418', '#8a5a2b', '#c98b3c', '#e8c46a', '#b23a1e', '#e8e3d8', '#e75ea8', '#2bb3a3', '#8b5cf6', '#3b82f6'] },
    hat: { label: 'Hat', options: opts([['none', 'No hat'], ['beanie', 'Beanie'], ['ranger', 'Big hat'], ['foxhood', 'Fox-ear hood'], ['bearhood', 'Bear-ear hood'], ['cap', 'Cap'], ['leafcrown', 'Leaf crown'], ['mushroom', 'Mushroom hat'], ['feather', 'Feather band']]) },
    hatColor: { label: 'Hat color', colors: FUN },
    outfit: { label: 'Outfit', options: opts([['parka', 'Puffy coat'], ['flannel', 'Stripes'], ['vest', 'Vest'], ['raincoat', 'Raincoat'], ['overalls', 'Overalls'], ['tunic', 'Tunic']]) },
    outfitColor: { label: 'Outfit color', colors: FUN },
    pantsColor: { label: 'Pants color', colors: ['#3a2e24', '#2e3a52', '#4a4f2e', '#5a5a5a', '#7a2e2e', '#2b2b2b', '#8b5cf6', '#e75ea8'] },
    backpack: { label: 'Backpack', options: opts([['none', 'None'], ['daypack', 'Daypack'], ['hiking', 'Big pack'], ['satchel', 'Satchel'], ['acorn', 'Acorn pack']]) },
    packColor: { label: 'Pack color', colors: FUN },
    scarf: { label: 'Neck', options: opts([['none', 'None'], ['scarf', 'Scarf'], ['bandana', 'Bandana']]) },
    scarfColor: { label: 'Neck color', colors: FUN },
    boots: { label: 'Shoes', options: opts([['hiking', 'Boots'], ['sneakers', 'Sneakers'], ['rain', 'Rain boots'], ['fuzzy', 'Fuzzy boots']]) },
    bootsColor: { label: 'Shoe color', colors: ['#5a3a22', '#2b2b2b', '#f2c12e', '#d9534f', '#3b82f6', '#e75ea8', '#f4f1e8', '#5cb85c'] },
    glasses: { label: 'Glasses', options: opts([['none', 'None'], ['round', 'Round'], ['star', 'Star'], ['goggles', 'Goggles'], ['shades', 'Shades']]) },
    emote: { label: 'Favorite move', options: opts([['wave', 'Wave'], ['cheer', 'Cheer'], ['dance', 'Dance'], ['bow', 'Bow']]) }
  };
  EH.AVATAR_KEYS = Object.keys(EH.AVATAR);
  EH.AVATAR_GIFTS = { hat: ['elfhat'], scarf: ['elfcollar'] };   // gift pieces (presents.js): worn and seen by everyone, not in the pickers
  EH.defaultAvatar = function (color) {
    return { skin: '#e8b58b', eyes: 'big', eyeColor: '#5a3a22', facePaint: 'blush', hair: 'pigtails', hairColor: '#5a3418',
      hat: 'none', hatColor: '#e75ea8', outfit: 'overalls', outfitColor: color || '#8b5cf6', pantsColor: '#2e3a52',
      backpack: 'none', packColor: '#5cb85c', scarf: 'none', scarfColor: '#f2c12e', boots: 'sneakers', bootsColor: '#e75ea8',
      glasses: 'none', emote: 'wave' };
  };
  EH.randomAvatar = function (rand) {
    rand = rand || Math.random;
    var a = {};
    EH.AVATAR_KEYS.forEach(function (k) {
      var d = EH.AVATAR[k], list = d.colors || d.options;
      var pick = list[Math.floor(rand() * list.length)];
      a[k] = d.colors ? pick : pick.id;
    });
    if (rand() < 0.4) a.glasses = 'none';
    if (rand() < 0.3) a.facePaint = 'none';
    return a;
  };
  EH.normalizeAvatar = function (a, color) {
    var d = EH.defaultAvatar(color), out = {};
    a = a || {};
    EH.AVATAR_KEYS.forEach(function (k) {
      var def = EH.AVATAR[k], v = a[k];
      var ok = def.colors ? (typeof v === 'string' && /^#[0-9a-fA-F]{6}$/.test(v)) : (def.options.some(function (o) { return o.id === v; }) || (EH.AVATAR_GIFTS[k] || []).indexOf(v) >= 0);
      out[k] = ok ? v : d[k];
    });
    return out;
  };
  // a look as a short string for the network (option ids and colors only), and back
  CT.packLook = function (a) { a = EH.normalizeAvatar(a); return EH.AVATAR_KEYS.map(function (k) { return a[k]; }).join('|'); };
  CT.unpackLook = function (s) {
    var parts = String(s || '').split('|'), a = {};
    EH.AVATAR_KEYS.forEach(function (k, i) { a[k] = parts[i]; });
    return EH.normalizeAvatar(a);
  };

  EH.clamp = CT.clamp = function (v, a, b) { return v < a ? a : (v > b ? b : v); };
  CT.dist = function (ax, az, bx, bz) { var dx = ax - bx, dz = az - bz; return Math.sqrt(dx * dx + dz * dz); };
  EH.C = EH.C || { ZOOM_MIN: C.ZOOM_MIN, ZOOM_FP: C.ZOOM_FP, ZOOM_MAX: C.ZOOM_MAX };

  // a small X in the corner of any message, tip or banner, so she can close it (Mike 12/25). Text goes in a span, so
  // setting new words keeps the X.
  CT.addX = function (box, onClose) {
    if (typeof document === 'undefined' || !box) return null;
    var x = null; for (var i = 0; i < box.children.length; i++) if (box.children[i].className === 'xmini') x = box.children[i];
    if (!x) {
      x = document.createElement('button'); x.type = 'button'; x.className = 'xmini'; x.setAttribute('aria-label', 'Close'); x.innerHTML = '&#10005;';
      x.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); if (x._close) x._close(); else box.classList.add('hidden'); });
      x.addEventListener('pointerdown', function (e) { e.stopPropagation(); });
      x.addEventListener('touchstart', function (e) { e.stopPropagation(); }, { passive: true });
      box.appendChild(x);
    }
    x._close = onClose || null; return x;
  };
  CT.setMsg = function (box, text, onClose) {
    if (typeof document === 'undefined' || !box) return box;
    var s = null; for (var i = 0; i < box.children.length; i++) if (box.children[i].className === 'msgtxt') s = box.children[i];
    if (!s) { box.textContent = ''; s = document.createElement('span'); s.className = 'msgtxt'; box.appendChild(s); }
    s.textContent = text; CT.addX(box, onClose); return box;
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = CT;
})(typeof globalThis !== 'undefined' ? globalThis : this);
