/* Cutesy Town - airport.js (night 3: the Airport to Korea opens)
   What it holds:
     1. the inside room (CT.ROOMS.airport): the check-in desk with the helper, 4 waiting lines, the baggage belt, benches,
        a big window with a plane outside, and the gate (the plane ride is "coming soon")
     2. the black suitcase: a man lost it and cannot fly without it. It sits in one of the waiting lines, a new spot every
        day, and nobody says where. 2 Cute-C-Credits, once a day (same hide-and-find as the Bank's robber)
     3. the girl from Korea: she waves and says hi in Korean. Talking to her is a CHOICE (a button), never forced
     4. the learning game (help her find her bag): she says clue words in Korean, and pictures pop up in a bubble above her
        head. No written words. Tap the bubble to hear it again. A word she has learned shows its picture later, then only
        when she taps for help. One clue, then two, then three. 5 Cute-C-Credits once a day (within the daily most)
     5. the kindness moment (plan In-8): a little boy scared of his first flight. Hidden, no score, no credits
     6. the voice: the tablet's own free Korean computer voice (Mike 12/20: "We're just going to have to use free voice to
        text. I can't find a good source"). No recorded clips. If the tablet has no Korean voice, she waves and shows the
        pictures (plan In-4). The word list stays swappable: a sound file per word can still be added later.
        NOT YET CHECKED by a Korean speaker: the words or the voice.
   DATA and LOGIC only (no drawing, no page), so the Node checks can load it. */
(function (G) {
  'use strict';
  var CT = G.CT = G.CT || (typeof require === 'function' ? require('./core.js') : {});

  // ---------- 1. the inside room ----------
  // 300 m north of the town (the Bank's room is 300 m south). Same axes as the Bank: you come in at +z looking toward -z,
  // and +x is on your LEFT. The room is x -18..18, z -14..12. The door is in the middle of the front wall.
  function wall(x, z, w, ry) { return { k: 'wallIn', x: x, z: z, w: w, h: 6, ry: ry }; }
  CT.ROOMS = CT.ROOMS || {};
  CT.ROOMS.airport = {
    id: 'airport_in', place: 'airport', cx: 0, cz: -300, minX: -18, maxX: 18, minZ: -14, maxZ: 12,
    spawn: { x: 0, z: 9.8 },
    exit: { minX: -1.7, maxX: 1.7, minZ: 11.2 },
    helper: { x: 0, z: -10.4, talk: 3.4 },                   // behind the check-in desk
    owner: { x: -13, z: 6.1, talk: 3.0 },                    // the man whose black suitcase is lost, by his bench
    girl: { x: 12.4, z: 7.6, talk: 3.0 },                    // the girl from Korea, at the end of the baggage belt
    kid: { x: -11.5, z: -11.6, talk: 2.4 },                  // the little boy at the big window (kindness)
    gate: { x: -17.2, z: -5, talk: 2.8 },                    // the gate on the right wall: the plane ride is coming soon
    // where her bags stand for the learning game (on the floor on both sides of the baggage belt)
    bagSlots: [{ x: 9.6, z: -3.2 }, { x: 9.6, z: 0.6 }, { x: 9.6, z: 4.4 }, { x: 16.4, z: -3.2 }, { x: 16.4, z: 0.6 }, { x: 16.4, z: 4.4 }],
    walls: [wall(0, -14, 36, Math.PI), wall(18, -1, 26, Math.PI / 2), wall(-18, -1, 26, -Math.PI / 2), wall(0, 12, 36, 0)],
    cols: [[0, -14.2, 36.8, 0.4], [18.2, -1, 0.4, 26.8], [-18.2, -1, 0.4, 26.8], [0, 12.2, 36.8, 0.4],
      [0, -9, 16.2, 1.4],                               // the check-in desk
      [13, 0.6, 3.2, 9.2],                              // the baggage belt
      [-13, 4.6, 3.2, 1.0],                             // the bench by the man
      [-6, 9, 3.2, 1.0], [6, 9, 3.2, 1.0],              // two benches by the door
      [-15.8, -9.5, 1.4, 1.4]                           // a big plant
    ]
  };
  CT.ROOMS.airport.parts = function () { return CT.airportRoomParts(); };
  // the 4 waiting lines in front of the desk: rope posts at these x, from z -6.6 to z 1.4 (you can duck under the ropes)
  CT.AIR_LINE_POSTS = [-8, -4, 0, 4, 8];
  CT.AIR_LINE_Z = [-6.6, 1.4];
  // other travelers' bags standing in the lines (props only, nothing to find). [x, z, w, h, d, color]
  CT.AIR_PROPS = [
    [-6.4, -5.6, 0.5, 0.75, 0.35, '#3a4a6a'], [-5.6, -1.6, 0.7, 1.0, 0.4, '#6a4a3a'], [-6.2, 0.6, 0.45, 0.6, 0.3, '#5a5a5a'],
    [-2.4, -4.4, 0.7, 0.95, 0.4, '#2f4f3f'], [-1.6, -0.6, 0.5, 0.7, 0.35, '#7a3a4a'],
    [1.6, -5.2, 0.55, 0.8, 0.35, '#4a4a58'], [2.5, -2.2, 0.7, 1.0, 0.4, '#5b4636'], [1.8, 0.9, 0.45, 0.6, 0.3, '#3a4a6a'],
    [5.6, -4.0, 0.7, 0.95, 0.4, '#555c66'], [6.4, -0.8, 0.5, 0.75, 0.35, '#6a3a6a']
  ];
  // the 7 spots the black suitcase can be in, all in the lines (a new one every day, the same for everybody)
  CT.SUITCASE_SPOTS = [
    { id: 'line1_front', x: -5.5, z: -5.3 }, { id: 'line1_back', x: -6.6, z: -0.6 },
    { id: 'line2_mid', x: -2.6, z: -2.6 }, { id: 'line2_back', x: -1.4, z: 0.7 },
    { id: 'line3_front', x: 2.6, z: -5.6 }, { id: 'line3_back', x: 2.4, z: 0.2 },
    { id: 'line4_mid', x: 6.5, z: -2.6 }
  ];
  CT.SUITCASE_FIND = 1.6;
  CT.SUITCASE_LINGER_MS = 2500;

  // her colors (12/19: "We should do it cream and the airplane white"). The roof and wing blue is Claude's pick.
  // The wall cream is a little lighter than the Bank's: the Airport's front faces away from the sun, so it is in the shade.
  CT.OPEN_COLORS = CT.OPEN_COLORS || {};
  CT.OPEN_COLORS.airport = { wall: '#fff7e6', roof: '#7fa7d6', trim: '#ffffff', dark: '#4a5a6a', door: '#9a6a43', sign: '#fffdf5', wood: '#8a6a4a' };
  CT.AIR_ROOM_COLORS = { wall: '#f6ecd6', roof: '#7fa7d6', trim: '#ffffff', dark: '#4a5a6a', door: '#9a6a43', sign: '#fffdf5', wood: '#9a6a43' };
  CT.ROOMS.airport.colors = CT.AIR_ROOM_COLORS;

  CT.airportRoomParts = function () {
    var r = CT.ROOMS.airport, P = [], W = '#f6ecd6', WOOD = '#9a6a43', CREAM = '#fffaf0', BLUE = '#7fa7d6';
    function box(w, h, d, x, y, z, c) { P.push({ k: 'box', w: w, h: h, d: d, x: x, y: y, z: z, c: c }); }
    function text(t, w, h, x, y, z, ry) { P.push({ k: 'text', t: t, w: w, h: h, x: x, y: y, z: z, ry: ry || 0 }); }
    function panel(w, h, x, z, ry, c, y) { P.push({ k: 'wallIn', x: x, z: z, w: w, h: h, ry: ry, c: c, y: y }); }
    box(36.8, 0.1, 26.8, 0, -0.05, -1, '#e3dccb');                                   // floor
    box(90, 0.1, 90, 0, -0.12, -1, '#bfb6a0');                                       // under everything
    r.walls.forEach(function (w) { P.push({ k: 'wallIn', x: w.x, z: w.z, w: w.w, h: w.h, ry: w.ry, c: W }); });
    panel(2.6, 3.2, 0, 11.9, 0, WOOD); text('Way out', 2.2, 0.5, 0, 3.6, 11.85, Math.PI);
    // the check-in desk ("the checkout table": they answer your questions and give you your luggage)
    box(16, 1.1, 1.2, 0, 0.55, -9, BLUE); box(16.4, 0.12, 1.5, 0, 1.16, -9, CREAM);
    text('Check-in', 4, 0.8, 0, 4.2, -13.9, 0);
    text('Airport to Korea', 9, 1.0, 0, 5.3, -13.9, 0);
    // the waiting lines: rope posts and ropes
    CT.AIR_LINE_POSTS.forEach(function (x) {
      CT.AIR_LINE_Z.forEach(function (z) { P.push({ k: 'cone', h: 1, db: 0.22, dt: 0.22, tess: 8, x: x, y: 0.5, z: z, c: '#c9a227' }); });
      box(0.06, 0.06, CT.AIR_LINE_Z[1] - CT.AIR_LINE_Z[0], x, 0.85, (CT.AIR_LINE_Z[0] + CT.AIR_LINE_Z[1]) / 2, '#b23a48');
    });
    CT.AIR_PROPS.forEach(function (q) { box(q[2], q[3], q[4], q[0], q[3] / 2, q[1], q[5]); });
    // the baggage belt, and its sign
    box(3, 0.7, 9, 13, 0.35, 0.6, '#5a5f66'); box(2.4, 0.06, 8.4, 13, 0.73, 0.6, '#2f3338');
    text('Baggage', 4, 0.8, 17.9, 4.2, 0.6, -Math.PI / 2);
    // benches
    function bench(x, z) { box(3, 0.5, 0.9, x, 0.25, z, WOOD); }
    bench(-13, 4.6); bench(-6, 9); bench(6, 9);
    // the big window with a white plane outside (back wall, on the right)
    panel(9, 3.6, -11, -13.95, Math.PI, '#a9d1f0', 1.4);
    box(4.2, 0.7, 0.05, -11, 2.9, -13.85, '#ffffff'); box(0.4, 1.0, 0.05, -12.9, 3.4, -13.85, '#ffffff'); box(1.6, 0.18, 0.05, -10.8, 2.7, -13.84, BLUE);
    // the gate on the right wall
    panel(2.8, 3.4, -17.95, -5, -Math.PI / 2, '#4a5a6a'); panel(2.4, 3.1, -17.92, -5, -Math.PI / 2, '#a9b0b8');
    text('Gate 1\nKorea', 2.6, 1.0, -17.88, 4.1, -5, Math.PI / 2);
    // a big plant
    P.push({ k: 'cone', h: 1, db: 1.2, dt: 0.9, tess: 10, x: -15.8, y: 0, z: -9.5, c: '#b5643c' });
    P.push({ k: 'ball', d: 2.4, x: -15.8, y: 2.0, z: -9.5, c: '#4f9a52', sx: 1, sy: 1, sz: 1 });
    return P;
  };

  // the airport's two front doors, outside, in the place's own coordinates after town.js mirrors her drawing (x = -1, -7)
  CT.AIRPORT_DOORS = [{ x: -1, halfW: 1.2 }, { x: -7, halfW: 1.2 }];
  CT.AIRPORT_DOOR = { maxZ: 0.95, outX: -1, outZ: 3.2 };

  // ---------- 2. today's suitcase spot (a new one every day, never the same two days running) ----------
  CT.daySpot = function (day, n, salt) {
    function seeded(k) { var s = (k * 2654435761 + 12345) % 2147483647; if (s <= 0) s += 2147483646; return function () { s = (s * 16807) % 2147483647; return s / 2147483647; }; }
    function order(w) { var a = [], rnd = seeded(w + salt), i; for (i = 0; i < n; i++) a.push(i); for (i = n - 1; i > 0; i--) { var j = Math.floor(rnd() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
    var w = Math.floor(day / n), d = day - w * n, a = order(w), prevLast = order(w - 1)[n - 1];
    if (a[0] === prevLast) { var t = a[0]; a[0] = a[1]; a[1] = t; }
    return a[d];
  };
  CT.suitcaseSpot = function (day) { return CT.daySpot(day, CT.SUITCASE_SPOTS.length, 5000); };

  // ---------- 6. the Korean words: ONE swappable sound file per word ----------
  // Which voice plays a word: 1) its clip, if file is set and the file loads; 2) else the tablet's Korean computer voice;
  // 3) else nothing, and the picture shows right away. file: a path inside the app folder (e.g. 'voice_ko/red.mp3'); ''
  // = no clip (today). credit: the clip's credit line (e.g. 'Speaker X, Lingua Libre, CC0'), shown under How to play.
  // ko: what the computer voice says. checked: false until a Korean speaker has listened to the word and the voice.
  // Nothing here is ever shown on screen: the screen only shows the picture (pic).
  CT.KO_WORDS = {
    hello:  { ko: '\uC548\uB155', file: '', credit: '', checked: false, pic: 'wave' },
    thanks: { ko: '\uAC10\uC0AC\uD569\uB2C8\uB2E4', file: '', credit: '', checked: false, pic: 'heart' },
    red:    { ko: '\uBE68\uAC04\uC0C9', file: '', credit: '', checked: false, pic: 'red', clue: 'color' },
    blue:   { ko: '\uD30C\uB780\uC0C9', file: '', credit: '', checked: false, pic: 'blue', clue: 'color' },
    yellow: { ko: '\uB178\uB780\uC0C9', file: '', credit: '', checked: false, pic: 'yellow', clue: 'color' },
    // big and small: the recordings say the dictionary forms (\uD06C\uB2E4, \uC791\uB2E4), so the computer voice says the same
    big:    { ko: '\uD06C\uB2E4', file: 'voice_ko/big.mp3', credit: 'HappyMidnight', url: 'https://commons.wikimedia.org/wiki/File:Ko-%ED%81%AC%EB%8B%A4.ogg', checked: false, pic: 'big', clue: 'size' },
    small:  { ko: '\uC791\uB2E4', file: 'voice_ko/small.mp3', credit: 'HappyMidnight', url: 'https://commons.wikimedia.org/wiki/File:Ko-%EC%9E%91%EB%8B%A4.ogg', checked: false, pic: 'small', clue: 'size' },
    star:   { ko: '\uBCC4', file: 'voice_ko/star.mp3', credit: '', checked: false, pic: 'star', clue: 'sticker' },        // CC0
    // not used by the game yet (ready for later clues): on top, flower, bag (clips), under and next to (computer voice)
    on_top: { ko: '\uC704', file: 'voice_ko/on_top.mp3', credit: 'HappyMidnight', url: 'https://commons.wikimedia.org/wiki/File:Ko-%EC%9C%84.ogg', checked: false, pic: '' },
    flower: { ko: '\uAF43', file: 'voice_ko/flower.mp3', credit: '', checked: false, pic: '' },                          // CC0
    bag:    { ko: '\uAC00\uBC29', file: 'voice_ko/bag.mp3', credit: '', checked: false, pic: '' },                       // CC0
    under:  { ko: '\uC544\uB798', file: '', credit: '', checked: false, pic: '' },
    next_to: { ko: '\uC606', file: '', credit: '', checked: false, pic: '' }
  };
  // the credit the game shows for the CC BY-SA recordings (the CC0 ones need none)
  CT.VOICE_CREDIT = { text: 'Korean audio: HappyMidnight, Wikimedia Commons, CC BY-SA 4.0', license: 'https://creativecommons.org/licenses/by-sa/4.0/', changed: 'small: silence trimmed' };
  // the computer voice: ON (Mike 12/20). Unchecked by a Korean speaker. On this PC or the home network, ?voice=off turns
  // it off, to try the pictures-only way.
  CT.VOICE = { computerVoice: true };
  // how a word's picture shows. heard = this word's sound really played; n = times she solved a clue with it (with sound).
  // 'now' = with the word; 'late' = a moment after the word; 'tap' = only when she taps the bubble for help.
  CT.LATE_MS = 2500;
  CT.picMode = function (n, heard) {
    if (!heard) return 'now';                // no sound: the picture is the only clue, so it always shows
    n = +n || 0;
    return n < 2 ? 'now' : n < 4 ? 'late' : 'tap';
  };

  // ---------- 4. the learning game: rounds of bags ----------
  CT.BAG_COLORS = { red: '#d9443f', blue: '#3b7be0', yellow: '#f2c12e' };
  // round 1 = 1 clue (color); round 2 = 2 (color, size); round 3 = 3 (color, size, star). Every clue is needed: drop one
  // and more than one bag fits. Seeded by the day and round, so a round looks the same after a reload that day.
  CT.ROUND_CLUES = [['color'], ['color', 'size'], ['color', 'size', 'sticker']];
  CT.bagFits = function (bag, want) {
    return want.every(function (w) { var k = CT.KO_WORDS[w].clue; return k === 'color' ? bag.color === w : k === 'size' ? bag.size === w : bag.star; });
  };
  CT.makeRound = function (day, round) {
    var s = (day * 7919 + round * 104729 + 17) % 2147483647; if (s <= 0) s += 2147483646;
    function rnd() { s = (s * 16807) % 2147483647; return s / 2147483647; }
    function pick(a) { return a[Math.floor(rnd() * a.length)]; }
    var kinds = CT.ROUND_CLUES[round], colors = ['red', 'blue', 'yellow'], n = CT.ROOMS.airport.bagSlots.length;
    for (var tries = 0; tries < 5000; tries++) {
      var bags = [];
      for (var i = 0; i < n; i++) bags.push({ color: pick(colors), size: pick(['big', 'small']), star: kinds.indexOf('sticker') >= 0 ? rnd() < 0.5 : false });
      var t = Math.floor(rnd() * n), tb = bags[t], want = [];
      if (kinds.indexOf('sticker') >= 0 && !tb.star) continue;
      kinds.forEach(function (k) { want.push(k === 'color' ? tb.color : k === 'size' ? tb.size : 'star'); });
      if (bags.filter(function (b) { return CT.bagFits(b, want); }).length !== 1) continue;
      var allNeeded = want.every(function (w, wi) { var less = want.filter(function (x, xi) { return xi !== wi; }); return bags.filter(function (b) { return CT.bagFits(b, less); }).length > 1; });
      if (!allNeeded) continue;
      return { round: round, bags: bags, target: t, want: want };
    }
    throw new Error('no round');
  };

  // ---------- 5. kindness: the little boy at the window (plan In-8) ----------
  CT.KID_STAY_S = 3;        // stand with him this long
  CT.KIND_GIVERS = CT.KIND_GIVERS || {};
  CT.KIND_GIVERS.company = { who: 'ruby', text: 'Hi! A little bird told me you are a good friend. Here are pilot wings, just for you!', pic: 'wings' };

  CT.NPC_NAMES = CT.NPC_NAMES || {};
  CT.NPC_NAMES.skye = 'Ms. Skye'; CT.NPC_NAMES.bramble = 'Mr. Bramble'; CT.NPC_NAMES.minji = 'Min-ji';
  CT.NPC_NAMES.tully = 'Tully'; CT.NPC_NAMES.ruby = 'Captain Ruby'; CT.NPC_NAMES.gate = 'Sign';

  // ---------- the Airport as areas (plan Base-2) ----------
  // ctx: the same as the Bank's (me, say, talk, hush, teleport, bank, card, saveCard, emit, scene) plus, from the page:
  //   voice(wordId) -> true if a sound really played; bubble(state or null) shows the picture bubble over Min-ji.
  // scene.air = { suitcase: spot index or -1, bags: [{color, size, star}] or null, game: 0 off / 1..3 round, kidHappy }
  function near(a, b, d) { var dx = a.x - b.x, dz = a.z - b.z; return dx * dx + dz * dz < d * d; }
  function wrap(a) { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; }
  function fresh() { return { said: {}, finding: false, found: false, game: null, kidT: 0, asked: false, retryAt: 0 }; }
  var A = fresh();
  CT.airReset = function () { A = fresh(); };
  CT.airSession = function () { return A; };
  function say1(ctx, key, who, text, choices, onChoice, pic) { if (A.said[key]) return; A.said[key] = 1; ctx.talk(who, text, choices, onChoice, pic); }
  function unsay(ctx, key, who) { if (A.said[key]) { delete A.said[key]; ctx.hush(who); } }

  CT.airScene = function (ctx) {
    var sc = ctx.scene, b = ctx.bank, ready = !!(b && b.ready), today = ready ? b.today() : null;
    if (ready && A.day !== today) { if (A.day != null) { CT.airReset(); ctx.bubble(null); } A.day = today; }
    var air = sc.air = sc.air || {};
    var lingering = A.found && Date.now() - A.foundAt < CT.SUITCASE_LINGER_MS;
    air.suitcase = ready && (lingering || (!b.paidToday('suitcase') && !A.found)) ? CT.suitcaseSpot(today) : -1;
    air.bags = A.game && A.game.r ? A.game.r.bags : null;
    air.game = A.game && A.game.r ? A.game.n : 0;
    air.kidHappy = !!(ready && CT.kindDoneToday(ctx.card, 'company', today));
    return sc;
  };

  // the bubble over Min-ji: which pictures show right now. pics: [{ pic, shown }]; help: a tap would show more.
  function bubbleState(g) {
    var now = Date.now(), pics = g.r.want.map(function (w, i) {
      var m = g.modes[i], shown = m === 'now' || g.help || (m === 'late' && now - g.saidAt >= CT.LATE_MS);
      return { pic: CT.KO_WORDS[w].pic, shown: shown };
    });
    return { pics: pics, help: pics.some(function (p) { return !p.shown; }), round: g.n };
  }
  // she says the clue words (one after another); remembers which really played, to know which pictures may wait
  function sayClues(ctx, g) {
    g.heard = g.r.want.map(function (w) { return !!ctx.voice(w); });
    g.modes = g.r.want.map(function (w, i) { return CT.picMode((ctx.card.words || {})[w], g.heard[i]); });
    g.saidAt = Date.now(); g.help = false; g.lateShown = false;
    ctx.emit({ type: 'clue', round: g.n, n: g.r.want.length, heard: g.heard.slice() });
  }
  function startRound(ctx, n) {
    var g = A.game;
    g.n = n; g.r = CT.makeRound(ctx.bank.today(), n - 1); g.wrong = {}; g.busy = false;
    sayClues(ctx, g);
    ctx.bubble(bubbleState(g));
  }
  // the page calls this when a word's sound could not play at all: that word's picture shows right away
  CT.airSilent = function (ctx, id) {
    var g = A.game; if (!g || !g.r || !g.modes) return;
    var changed = false;
    g.r.want.forEach(function (w, i) { if (w === id && g.modes[i] !== 'now') { g.modes[i] = 'now'; g.heard[i] = false; changed = true; } });
    if (changed) ctx.bubble(bubbleState(g));
  };
  // the page calls this when she taps the bubble: hear it again, and show every picture (help)
  CT.airTapBubble = function (ctx) {
    var g = A.game; if (!g || !g.r) return;
    var anyHidden = bubbleState(g).help;
    g.r.want.forEach(function (w) { ctx.voice(w); });
    if (anyHidden) { g.help = true; ctx.emit({ type: 'clue_help', round: g.n }); }
    ctx.emit({ type: 'clue_again', round: g.n });
    ctx.bubble(bubbleState(g));
  };
  CT.airBubble = function () { return A.game && A.game.r ? bubbleState(A.game) : null; };
  CT.PICK_DIST = 1.15;
  // the two choices when you meet her: pictures with short English words (never Korean)
  CT.GIRL_CHOICES = [{ id: 'help', face: '\u{1F9F3}', word: 'Help her' }, { id: 'bye', face: '\u{1F44B}', word: 'Just say hi' }];

  CT.areas.airport = {
    enter: function (ctx) { ctx.say('Airport to Korea: open! Walk in the doors.'); },
    leave: function () {},
    tick: function (ctx) {
      var m = ctx.me(), p = CT.placeById('airport'), l = CT.placeLocal(p, m.x, m.z), r = CT.ROOMS.airport;
      if (l.z < CT.AIRPORT_DOOR.maxZ && l.z > 0 && CT.AIRPORT_DOORS.some(function (d) { return Math.abs(l.x - d.x) < d.halfW; })) {
        var w = CT.roomToWorld(r, r.spawn.x, r.spawn.z);
        ctx.emit({ type: 'door', place: 'airport', to: 'in' });
        ctx.teleport(w.x, w.z, Math.PI, 0);
      }
    }
  };
  var TALKERS = { helper: 'skye', owner: 'bramble', girl: 'minji', kid: 'tully', gate: 'gate' };
  CT.areas.airport_in = {
    enter: function (ctx) { ctx.scene.inside = 'airport_in'; ctx.say('Inside the Airport'); },
    leave: function (ctx) {
      ctx.scene.inside = false;
      Object.keys(TALKERS).forEach(function (k) { delete A.said[k]; ctx.hush(TALKERS[k]); });
      if (A.game) { A.game = null; ctx.bubble(null); }
      A.kidT = 0;
      if (A.asked === 'open') A.asked = false;
    },
    tick: function (ctx, dt) {
      var r = CT.ROOMS.airport, m = ctx.me(), me = { x: m.x - r.cx, z: m.z - r.cz }, b = ctx.bank, sc = ctx.scene;
      if (me.z > r.exit.minZ && me.x > r.exit.minX && me.x < r.exit.maxX) {
        var p = CT.placeById('airport'), o = CT.toWorld(p, CT.AIRPORT_DOOR.outX, CT.AIRPORT_DOOR.outZ);
        ctx.emit({ type: 'door', place: 'airport', to: 'out' });
        ctx.teleport(o.x, o.z, wrap(p.face), wrap(p.face + Math.PI));
        return;
      }
      if (!b || !b.ready) return;
      var today = b.today(), found = b.paidToday('suitcase') || A.found;
      // the helper at the check-in desk
      if (near(me, r.helper, r.helper.talk)) {
        say1(ctx, 'helper', 'skye', found
          ? 'Thank you for finding Mr. Bramble\'s suitcase! Now he can fly to Korea. Come back tomorrow: bags get lost here every day!'
          : 'Welcome to the Airport! Oh no, Mr. Bramble lost his black suitcase. Without it he cannot fly to Korea and take a rest from work. It is somewhere in the airport. Can you find it? The girl by the baggage belt is from Korea, too. Say hi if you like!');
      } else if (!near(me, r.helper, r.helper.talk + 1.5)) unsay(ctx, 'helper', 'skye');
      // the man who lost his suitcase
      if (near(me, r.owner, r.owner.talk)) {
        say1(ctx, 'owner', 'bramble', found ? 'I have my suitcase! Thank you, thank you. Korea, here I come!' : 'I worked so hard all year. I just want my trip... but my black suitcase is lost!');
      } else if (!near(me, r.owner, r.owner.talk + 1.5)) unsay(ctx, 'owner', 'bramble');
      // the gate
      if (near(me, r.gate, r.gate.talk)) say1(ctx, 'gate', 'gate', 'Gate 1 to Korea: the plane ride is coming soon!');
      else if (!near(me, r.gate, r.gate.talk + 1)) unsay(ctx, 'gate', 'gate');
      // the black suitcase
      var air = sc.air || {};
      if (air.suitcase >= 0 && !A.finding && !A.found && !(A.retryAt > Date.now())) {
        var spot = CT.SUITCASE_SPOTS[air.suitcase];
        if (near(me, spot, CT.SUITCASE_FIND)) {
          A.finding = true;
          ctx.emit({ type: 'suitcase_found', spot: spot.id, day: today });
          b.payJob('suitcase').then(function (res) {
            A.finding = false;
            if (res === 'error') { A.retryAt = Date.now() + 4000; ctx.say('Oops! The airport could not save that. Try again in a moment.'); return; }
            A.found = true; A.foundAt = Date.now();
            ctx.talk('bramble', 'My suitcase! You found it! Now I can fly to Korea for my trip. Thank you!');
            ctx.say(res === 'paid' ? 'You found the black suitcase! +' + b.lastAmount + ' ' + CT.CREDIT_WORD : res === 'full' ? CT.PURSE_FULL : 'You found it! It already paid you today.');
          });
        }
      }
      // the girl from Korea: she waves and says hi. Helping her is a choice (two picture buttons).
      if (near(me, r.girl, r.girl.talk)) {
        if (!A.said.girl && !A.game) {
          A.said.girl = 1;
          var heard = ctx.voice('hello');
          ctx.emit({ type: 'hello', heard: heard });
          ctx.talk('minji', heard ? 'She waves and says hi in Korean! She lost her bag. Do you want to help her find it?' : 'She waves hello! She lost her bag. Do you want to help her find it?',
            CT.GIRL_CHOICES, function (id) {
              ctx.emit({ type: 'girl_choice', choice: id });
              if (id !== 'help') { ctx.talk('minji', 'She waves bye-bye. Come back any time!', null, null, 'wave'); return; }
              A.game = { n: 0 };
              ctx.talk('minji', 'Listen, and look at the bubble over her head. Then walk to the bag she means! Tap the bubble to hear it again.');
              startRound(ctx, 1);
            }, 'wave');
        }
      } else if (!near(me, r.girl, r.girl.talk + 2) && !A.game) unsay(ctx, 'girl', 'minji');
      // the learning game: walk to a bag
      var g = A.game;
      if (g && g.r) {
        if (g.modes.indexOf('late') >= 0 && !g.lateShown && Date.now() - g.saidAt >= CT.LATE_MS) { g.lateShown = true; ctx.bubble(bubbleState(g)); }
        // after a right bag, step away from the bags before the next pick counts (a new round may put its bag right there)
        if (g.hold && !r.bagSlots.some(function (q) { return near(me, q, CT.PICK_DIST + 0.6); })) g.hold = false;
        for (var i = 0; i < r.bagSlots.length && A.game === g && !g.busy && !g.hold; i++) {
          var s = r.bagSlots[i];
          if (!near(me, s, CT.PICK_DIST)) { if (g.wrong[i] === 'here' && !near(me, s, CT.PICK_DIST + 0.6)) g.wrong[i] = 1; continue; }
          if (i === g.r.target) {
            // she learned these words a little more (only words whose sound really played count)
            ctx.card.words = ctx.card.words || {};
            g.r.want.forEach(function (w, wi) { if (g.heard[wi]) ctx.card.words[w] = (ctx.card.words[w] || 0) + 1; });
            ctx.saveCard();
            ctx.voice('thanks');
            ctx.emit({ type: 'bag_right', round: g.n });
            if (g.n < 3) {
              ctx.talk('minji', g.n === 1 ? 'That is it! She hugs her bag. Oh no, she lost another one! Now listen for TWO clues.' : 'Yes! Now the last one: THREE clues!', null, null, 'heart');
              startRound(ctx, g.n + 1);
              g.hold = true;
            } else {
              g.busy = true;
              A.game = null; ctx.bubble(null);
              A.said.girl = 'done';
              ctx.emit({ type: 'learn_done', day: today });
              b.payJob('luggage').then(function (res) {
                ctx.talk('minji', 'You found all her bags! She is so happy, and she says thank you in Korean!', null, null, 'heart');
                ctx.say(res === 'paid' ? 'You helped her find her bags! +' + b.lastAmount + ' ' + CT.CREDIT_WORD : res === 'full' ? CT.PURSE_FULL
                  : res === 'already' ? 'You helped her again! (Credits for this one come once a day.)' : 'Oops! The airport could not save that.');
              });
            }
          } else if (g.wrong[i] !== 'here') {
            g.wrong[i] = 'here';
            ctx.emit({ type: 'bag_wrong', round: g.n });
            ctx.talk('minji', 'She shakes her head: not that one. Listen again!');
            sayClues(ctx, g);
            ctx.bubble(bubbleState(g));
          }
        }
      }
      // kindness: Tully is scared of his first flight. Stay with him a moment.
      var helped = CT.kindDoneToday(ctx.card, 'company', today);
      if (!helped) {
        if (near(me, r.kid, r.kid.talk)) {
          if (!A.said.kid) { A.said.kid = 1; ctx.talk('tully', 'This is my first time on a plane. I am a little bit scared...'); }
          A.kidT += dt || 0;
          if (A.kidT >= CT.KID_STAY_S && !A.asked) {
            A.asked = 'open';
            CT.kindRecord(ctx.card, 'company', today); ctx.saveCard();
            ctx.emit({ type: 'kind', what: 'company', day: today });
            ctx.talk('tully', 'It is not so scary with a friend here. Thank you for staying with me!');
            ctx.talk('skye', 'How do you think Tully feels now?', CT.FEEL_CHOICES, function (id) {
              A.asked = true;
              ctx.emit({ type: 'feel', what: 'company', feel: id });
              ctx.talk('skye', id === 'unsure' ? 'That is okay. Look, he is smiling now!' : 'I think so too. Being there for somebody can help a lot.');
            });
          }
        } else if (!near(me, r.kid, r.kid.talk + 1.5)) { A.kidT = 0; unsay(ctx, 'kid', 'tully'); }
      } else if (near(me, r.kid, r.kid.talk)) {
        if (A.asked !== 'open') say1(ctx, 'kid2', 'tully', 'I am not scared anymore. Look at the big plane!');
      } else if (!near(me, r.kid, r.kid.talk + 1.5)) unsay(ctx, 'kid2', 'tully');
    }
  };

  // ---------- the pictures (drawn, no letters): for the bubble and the talk box ----------
  CT.drawWordPic = function (g, id, S) {
    var c = S / 2;
    g.clearRect(0, 0, S, S);
    g.lineJoin = 'round'; g.lineCap = 'round';
    function suitcase(x, y, w, h, col) {
      g.fillStyle = col; g.strokeStyle = '#3a3030'; g.lineWidth = S * 0.03;
      g.beginPath(); g.rect(x - w / 2, y - h / 2, w, h); g.fill(); g.stroke();
      g.beginPath(); g.rect(x - w * 0.18, y - h / 2 - h * 0.18, w * 0.36, h * 0.18); g.stroke();
    }
    function star(x, y, R, col) {
      g.fillStyle = col; g.strokeStyle = '#b8860b'; g.lineWidth = S * 0.025; g.beginPath();
      for (var i = 0; i < 10; i++) { var a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? R * 0.45 : R; g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
      g.closePath(); g.fill(); g.stroke();
    }
    if (id === 'red' || id === 'blue' || id === 'yellow') {
      g.fillStyle = CT.BAG_COLORS[id]; g.beginPath(); g.arc(c, c, S * 0.36, 0, 6.2832); g.fill();
      g.strokeStyle = 'rgba(0,0,0,0.25)'; g.lineWidth = S * 0.03; g.stroke();
    } else if (id === 'big') {
      suitcase(c - S * 0.32, c + S * 0.24, S * 0.16, S * 0.14, '#e4ded4');
      suitcase(c + S * 0.08, c + S * 0.02, S * 0.56, S * 0.5, '#8a7a6a');
    } else if (id === 'small') {
      suitcase(c + S * 0.2, c + S * 0.02, S * 0.5, S * 0.46, '#e4ded4');
      suitcase(c - S * 0.26, c + S * 0.2, S * 0.2, S * 0.18, '#8a7a6a');
    } else if (id === 'star') star(c, c, S * 0.38, '#f7c928');
    else if (id === 'heart') {
      g.fillStyle = '#e75ea8'; g.beginPath(); g.moveTo(c, c + S * 0.3);
      g.bezierCurveTo(c - S * 0.45, c, c - S * 0.25, c - S * 0.35, c, c - S * 0.12);
      g.bezierCurveTo(c + S * 0.25, c - S * 0.35, c + S * 0.45, c, c, c + S * 0.3); g.fill();
    } else if (id === 'wave') {
      g.fillStyle = '#f6caa0'; g.strokeStyle = '#8a5a3a'; g.lineWidth = S * 0.025;
      g.beginPath(); g.ellipse(c, c + S * 0.08, S * 0.2, S * 0.24, 0, 0, 6.2832); g.fill(); g.stroke();
      for (var f = 0; f < 4; f++) { g.beginPath(); g.ellipse(c - S * 0.15 + f * S * 0.1, c - S * 0.2, S * 0.045, S * 0.13, 0, 0, 6.2832); g.fill(); g.stroke(); }
      g.beginPath(); g.arc(c + S * 0.36, c - S * 0.1, S * 0.08, -1, 1); g.stroke();
    } else if (id === 'wings') {
      g.fillStyle = '#f7c928'; g.strokeStyle = '#b8860b'; g.lineWidth = S * 0.025;
      [-1, 1].forEach(function (sd) { g.beginPath(); g.moveTo(c, c); g.lineTo(c + sd * S * 0.44, c - S * 0.14); g.lineTo(c + sd * S * 0.36, c + S * 0.04); g.lineTo(c + sd * S * 0.1, c + S * 0.1); g.closePath(); g.fill(); g.stroke(); });
      g.beginPath(); g.arc(c, c, S * 0.1, 0, 6.2832); g.fill(); g.stroke();
    } else if (id === 'ear') {   // a hidden picture: "tap to hear it again, or for help" (an ear and a question mark)
      g.strokeStyle = '#6a5a8a'; g.lineWidth = S * 0.06;
      g.beginPath(); g.arc(c, c - S * 0.05, S * 0.2, Math.PI * 0.9, Math.PI * 2.3); g.stroke();
      g.beginPath(); g.moveTo(c + S * 0.1, c + S * 0.13); g.quadraticCurveTo(c + S * 0.02, c + S * 0.35, c - S * 0.12, c + S * 0.28); g.stroke();
      g.beginPath(); g.arc(c + S * 0.3, c - S * 0.3, S * 0.07, Math.PI, Math.PI * 2.4); g.stroke();
      g.beginPath(); g.arc(c + S * 0.3, c - S * 0.08, S * 0.025, 0, 6.2832); g.fillStyle = '#6a5a8a'; g.fill();
    }
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = CT;
})(typeof globalThis !== 'undefined' ? globalThis : this);
