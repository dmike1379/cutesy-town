/* Cutesy Town - presents.js (Christmas morning: wrapped presents under the town tree and in her own house)
   What it holds:
     1. the days, on this device's date: the presents come out on Christmas Eve (Dec 24) and stay until Jan 6. Before
        Dec 25 they shake and wiggle but stay shut ("Not yet! Come back on Christmas morning."); from Dec 25 they open.
        ?presents=open shows them and lets them open on any day (for the checks, and for Mike on a test page);
        ?presents=show shows them shut on any day; ?presents=off hides them; ?presents=reset forgets this device's opened
        presents and gifts (for trying it again).
     2. four presents for each player (each player sees and opens only HER OWN, on her own device):
        a note from her elf (in her elf's color, from elf.js: CT.elfColorFor), an elf suit for dress-up (pointy hat,
        zigzag collar, suit in her elf's color; free, hers to keep), four Christmas blocks for the Block-Block Builder
        (candy cane, gingerbread, sparkly snow, present wrap), and a snow globe for her house that she can shake.
     3. saved on this device only (localStorage, one key per player uid): which presents are open, and her gifts.
        No database, no credits, nothing sent to friends (except that friends see the elf suit when she wears it,
        through the look string they already get).
     4. on the page: the presents (under the big tree in the Town Center, and in the back left corner of Your House),
        a bow that pops, sparkles and a jingle when one opens, what was inside rising out of the box, a talk card with a
        picture, the snow globe on its little table, and a round chip ("Open a present!").
   Original art made of simple shapes, sounds made in code. Sections 1-3 load in Node for the checks. */
(function (G) {
  'use strict';
  var CT = G.CT = G.CT || (typeof require === 'function' ? require('./core.js') : {});
  var EH = G.EH = G.EH || {};

  // ---------- 1. the days ----------
  CT.PRESENTS_FORCE = null;   // null = go by the date; 'open' | 'show' | 'off' (the ?presents= switch sets it)
  // 'none' (not out), 'wait' (out, shut: Christmas Eve), 'open' (Christmas morning until Jan 6)
  CT.presentsPhase = function (d, force) {
    if (force === undefined) force = CT.PRESENTS_FORCE;
    if (force === 'open') return 'open';
    if (force === 'show') return 'wait';
    if (force === 'off') return 'none';
    d = d instanceof Date ? d : new Date(d == null ? Date.now() : d);
    var m = d.getMonth(), day = d.getDate();
    if (m === 11 && day === 24) return 'wait';
    if ((m === 11 && day >= 25) || (m === 0 && day <= 6)) return 'open';
    return 'none';
  };
  // the season (the year of its December) the presents belong to; a forced phase outside the season uses the nearest
  CT.presentsSeason = function (d) {
    d = d instanceof Date ? d : new Date(d == null ? Date.now() : d);
    if (CT.xmasSeasonOf) { var s = CT.xmasSeasonOf(d); if (s != null) return s; }
    return d.getMonth() >= 6 ? d.getFullYear() : d.getFullYear() - 1;
  };

  // ---------- 2. the presents and what is inside ----------
  CT.PRESENTS = [
    { id: 'note',   w: 0.62, h: 0.34, d: 0.5,  wrap: '#d8343a', ribbon: '#f6c945', what: 'a note from your elf' },
    { id: 'suit',   w: 0.82, h: 0.5,  d: 0.62, wrap: '#2f9e55', ribbon: '#e8414b', what: 'an elf suit' },
    { id: 'blocks', w: 0.6,  h: 0.6,  d: 0.6,  wrap: '#4f8be8', ribbon: '#ffffff', what: 'Christmas blocks' },
    { id: 'globe',  w: 0.56, h: 0.72, d: 0.56, wrap: '#9b6fd0', ribbon: '#f6c945', what: 'a snow globe' }
  ];
  CT.presentDef = function (id) { for (var i = 0; i < CT.PRESENTS.length; i++) if (CT.PRESENTS[i].id === id) return CT.PRESENTS[i]; return null; };
  // the note from her elf: short and sweet, in her elf's own words
  CT.PRESENT_NOTES = {
    purple: 'Merry Christmas! Thank you for finding me every day. I hid my very best present just for you. Love, your purple elf',
    red: 'Merry Christmas! Hiding in your cozy house was my favorite job. I wrapped this with extra sparkles! Love, your red elf'
  };
  CT.presentNote = function (color) { return CT.PRESENT_NOTES[color] || CT.PRESENT_NOTES.red; };
  // the elf suit, in her elf's color (the elf looks in elf.js); everything else of her look stays
  CT.ELF_SUIT = {
    purple: { suit: '#6b3fa8', dark: '#55308a' },
    red: { suit: '#d8343a', dark: '#a8262b' }
  };
  CT.elfSuitLook = function (base, color) {
    var S = CT.ELF_SUIT[color] || CT.ELF_SUIT.red, a = EH.normalizeAvatar(base);
    a.hat = 'elfhat'; a.hatColor = S.suit; a.outfit = 'tunic'; a.outfitColor = S.suit; a.scarf = 'elfcollar'; a.scarfColor = '#f7f5fb';
    a.pantsColor = S.dark; a.boots = 'sneakers'; a.bootsColor = S.dark;
    return EH.normalizeAvatar(a);
  };
  CT.wearsElfSuit = function (look) { return !!look && look.hat === 'elfhat' && look.scarf === 'elfcollar'; };

  // the Christmas blocks: added to the end of the Block-Block Builder's list, so every saved build keeps its blocks
  CT.XMAS_BLOCKS_NEW = [
    { id: 'xcane', name: 'Candy cane', c: '#e23b46' }, { id: 'xginger', name: 'Gingerbread', c: '#b8733d' },
    { id: 'xsparkle', name: 'Sparkly snow', c: '#eef5fd' }, { id: 'xwrap', name: 'Present wrap', c: '#2f9e55' }
  ];
  CT.BB_PATTERNS = CT.BB_PATTERNS || {};
  CT.BB_PATTERNS.xcane = function (x, y, base) {          // thin red and white stripes on the slant, a little shine
    var k = (x + y) % 8; return [k < 3 ? base : k === 3 ? [250, 210, 214] : [255, 255, 255], 1];
  };
  CT.BB_PATTERNS.xginger = function (x, y, base, rnd) {   // cookie brown, a white icing squiggle and two candy dots
    var icing = (y === 3 || y === 12) && (x > 1 && x < 14) && ((x + (y === 3 ? 0 : 1)) % 4 !== 0);
    if (icing) return [[255, 252, 246], 1];
    if ((x === 5 && y === 7) || (x === 10 && y === 8)) return [[232, 65, 75], 1];
    if (y === 8 && x === 5) return [[47, 158, 85], 1];
    return [rnd() < 0.08 ? [152, 92, 46] : base, null];
  };
  CT.BB_PATTERNS.xsparkle = function (x, y, base, rnd) { // soft snow with tiny sparkles (white stars and a little gold)
    var star = (x * 5 + y * 11) % 23 === 0, gold = (x * 7 + y * 3) % 37 === 0, glint = star && (x > 0 && y > 0);
    if (gold) return [[255, 222, 120], 1];
    if (glint) return [[255, 255, 255], 1.08];
    return [rnd() < 0.15 ? [212, 228, 246] : base, null];
  };
  CT.BB_PATTERNS.xwrap = function (x, y, base) {          // green paper, a red ribbon cross, gold dots
    if (x === 7 || x === 8 || y === 7 || y === 8) return [[226, 52, 64], 1];
    if ((x % 4 === 1) && (y % 4 === 1)) return [[246, 201, 69], 1];
    return [base, null];
  };
  if (CT.BB && CT.BB.TYPES && CT.bbTypeIndex('xcane') < 0) {
    CT.XMAS_BLOCKS_NEW.forEach(function (m) { CT.BB.MATS.push(m); CT.BB.TYPES.push({ id: m.id, name: m.name, mat: m, gift: 'blocks' }); });
  }

  // ---------- 3. this device's record, one per player ----------
  // { o: { <season>: ['note', ...] }, got: { suit: 'red', blocks: 1, globe: 1 } }
  CT.PRESENTS_KEY = 'cutesy_presents_';
  CT.presentsLoad = function (store, uid) {
    var v = null, out = { o: {}, got: {} };
    try { v = JSON.parse((store && store.getItem(CT.PRESENTS_KEY + (uid || 'me'))) || 'null'); } catch (e) { v = null; }
    if (v && typeof v === 'object') {
      if (v.o && typeof v.o === 'object') Object.keys(v.o).forEach(function (s) {
        if (/^\d{4}$/.test(s) && Array.isArray(v.o[s])) out.o[s] = v.o[s].filter(function (id, i, a) { return !!CT.presentDef(id) && a.indexOf(id) === i; });
      });
      if (v.got && typeof v.got === 'object') {
        if (CT.ELF_SUIT[v.got.suit]) out.got.suit = v.got.suit;
        if (v.got.blocks) out.got.blocks = 1;
        if (v.got.globe) out.got.globe = 1;
      }
    }
    return out;
  };
  CT.presentsSave = function (store, uid, rec) {
    try { if (store) store.setItem(CT.PRESENTS_KEY + (uid || 'me'), JSON.stringify(rec)); return true; } catch (e) { return false; }
  };
  CT.presentIsOpen = function (rec, season, id) { var l = rec.o[season]; return !!l && l.indexOf(id) >= 0; };
  // open one: marks it open for the season and gives its gift. Returns false when it was already open.
  CT.presentOpen = function (rec, season, id, color) {
    if (!CT.presentDef(id) || CT.presentIsOpen(rec, season, id)) return false;
    (rec.o[season] = rec.o[season] || []).push(id);
    if (id === 'suit') rec.got.suit = CT.ELF_SUIT[color] ? color : 'red';
    if (id === 'blocks') rec.got.blocks = 1;
    if (id === 'globe') rec.got.globe = 1;
    return true;
  };

  // ---------- where they sit ----------
  // town: in a ring just outside the big tree's snowy base (xmas.js: CT.XMAS_TREE), on the side that faces the start
  CT.PRESENT_TOWN = [{ a: 0.2, r: 3.55, ry: 0.3 }, { a: 0.55, r: 3.75, ry: -0.4 }, { a: 0.9, r: 3.6, ry: 0.7 }, { a: 1.25, r: 3.7, ry: -0.2 }];
  CT.presentTownSpot = function (i) {
    var T = CT.XMAS_TREE || { x: -11, z: -11 }, s = CT.PRESENT_TOWN[i];
    return { x: T.x + Math.sin(s.a) * s.r, z: T.z + Math.cos(s.a) * s.r, ry: s.ry };
  };
  // Your House (room coordinates, x -7..7, z -6..6; +x is on your LEFT as you come in): the back left corner
  CT.PRESENT_HOUSE = [{ x: 5.9, z: -5.05, ry: 0.2 }, { x: 4.95, z: -5.15, ry: -0.3 }, { x: 6.05, z: -4.05, ry: 0.5 }, { x: 5.05, z: -4.15, ry: -0.1 }];
  CT.GLOBE_SPOT = { x: 6.05, z: -2.85, table: 0.72 };    // the snow globe's little round table, by the presents
  CT.PRESENT_NEAR = 6.5;   // town: this close to the tree, the chip offers to open one
  CT.NPC_NAMES = CT.NPC_NAMES || {};
  CT.NPC_NAMES.presents = 'Christmas Presents';
  CT.BIG_ASK = CT.BIG_ASK || {}; CT.BIG_ASK.presents = 1;

  // the shapes (simple boxes and balls; render.js buildParts), each present's bottom at y = 0
  CT.presentBodyParts = function (p) {
    return [{ k: 'box', w: p.w, h: p.h, d: p.d, x: 0, y: p.h / 2, z: 0, c: p.wrap },
      { k: 'box', w: p.w + 0.02, h: p.h, d: 0.1, x: 0, y: p.h / 2, z: 0, c: p.ribbon }, { k: 'box', w: 0.1, h: p.h, d: p.d + 0.02, x: 0, y: p.h / 2, z: 0, c: p.ribbon }];
  };
  CT.presentLidParts = function (p) {     // the lid and its bow, at the top of the box (y = 0 here)
    var L = [{ k: 'box', w: p.w + 0.06, h: 0.12, d: p.d + 0.06, x: 0, y: 0.06, z: 0, c: p.wrap },
      { k: 'box', w: p.w + 0.08, h: 0.125, d: 0.11, x: 0, y: 0.06, z: 0, c: p.ribbon }, { k: 'box', w: 0.11, h: 0.125, d: p.d + 0.08, x: 0, y: 0.06, z: 0, c: p.ribbon }];
    L.push({ k: 'ball', d: 0.2, x: -0.11, y: 0.19, z: 0, c: p.ribbon, sx: 1.3, sy: 0.75, sz: 0.55 }, { k: 'ball', d: 0.2, x: 0.11, y: 0.19, z: 0, c: p.ribbon, sx: 1.3, sy: 0.75, sz: 0.55 });
    L.push({ k: 'ball', d: 0.1, x: 0, y: 0.17, z: 0, c: p.ribbon, sx: 1, sy: 1, sz: 1 });
    return L;
  };
  // what rises out of each box when it opens
  CT.presentInsideParts = function (id, color) {
    var S = CT.ELF_SUIT[color] || CT.ELF_SUIT.red, P = [];
    if (id === 'note') {
      P.push({ k: 'box', w: 0.5, h: 0.36, d: 0.03, x: 0, y: 0, z: 0, c: '#fffaf0' }, { k: 'box', w: 0.5, h: 0.06, d: 0.035, x: 0, y: 0.13, z: 0, c: S.suit });
      for (var i = 0; i < 3; i++) P.push({ k: 'box', w: 0.34, h: 0.018, d: 0.036, x: -0.03, y: 0.04 - i * 0.07, z: 0, c: '#b9aec4' });
      P.push({ k: 'ball', d: 0.08, x: 0.17, y: -0.11, z: 0.02, c: '#e8414b', sx: 1, sy: 1, sz: 0.5 });
    } else if (id === 'suit') {
      P.push({ k: 'cone', h: 0.06, db: 0.4, dt: 0.4, tess: 14, x: 0, y: -0.02, z: 0, c: '#f7f5fb', ctr: true });
      P.push({ k: 'cone', h: 0.5, db: 0.38, dt: 0.02, tess: 12, x: 0, y: 0.01, z: 0, c: S.suit });
      P.push({ k: 'ball', d: 0.12, x: 0, y: 0.52, z: 0, c: '#f7f5fb', sx: 1, sy: 1, sz: 1 });
      for (var z = 0; z < 8; z++) { var a = z / 8 * Math.PI * 2; P.push({ k: 'cone', h: 0.12, db: 0.1, dt: 0, tess: 3, x: Math.sin(a) * 0.24, y: -0.2, z: Math.cos(a) * 0.24, c: '#f7f5fb' }); }
    } else if (id === 'blocks') {
      CT.XMAS_BLOCKS_NEW.forEach(function (m, k) { P.push({ k: 'box', w: 0.22, h: 0.22, d: 0.22, x: (k % 2 ? 0.13 : -0.13), y: (k < 2 ? 0.12 : -0.12), z: 0, c: m.c }); });
    } else {
      P.push({ k: 'cone', h: 0.12, db: 0.36, dt: 0.3, tess: 14, x: 0, y: -0.2, z: 0, c: '#8a5a35', ctr: true });
      P.push({ k: 'ball', d: 0.36, x: 0, y: 0.02, z: 0, c: '#cfe8fa', sx: 1, sy: 1, sz: 1 });
      P.push({ k: 'ball', d: 0.1, x: 0, y: -0.02, z: 0.1, c: '#ffffff', sx: 1, sy: 1, sz: 1 });
    }
    return P;
  };
  // the snow globe: a round table, a wooden base, a little snowy tree and snowman inside (the glass is its own mesh)
  CT.globeTableParts = function () {
    var t = CT.GLOBE_SPOT.table;
    return [{ k: 'cone', h: 0.05, db: 0.7, dt: 0.7, tess: 16, x: 0, y: t - 0.025, z: 0, c: '#c99a6a', ctr: true },
      { k: 'cone', h: t - 0.05, db: 0.1, dt: 0.1, tess: 8, x: 0, y: (t - 0.05) / 2, z: 0, c: '#a87b52', ctr: true },
      { k: 'cone', h: 0.04, db: 0.42, dt: 0.42, tess: 14, x: 0, y: 0.02, z: 0, c: '#a87b52', ctr: true }];
  };
  CT.globeBaseParts = function () {     // at the table top (y = 0)
    return [{ k: 'cone', h: 0.14, db: 0.42, dt: 0.34, tess: 16, x: 0, y: 0.07, z: 0, c: '#8a4a24', ctr: true },
      { k: 'cone', h: 0.03, db: 0.36, dt: 0.36, tess: 16, x: 0, y: 0.115, z: 0, c: '#f6c945', ctr: true },
      { k: 'cone', h: 0.03, db: 0.3, dt: 0.3, tess: 16, x: 0, y: 0.15, z: 0, c: '#f4f8fc', ctr: true },
      { k: 'cone', h: 0.04, db: 0.03, dt: 0.03, tess: 6, x: -0.06, y: 0.18, z: 0, c: '#7a4e2d', ctr: true },
      { k: 'cone', h: 0.1, db: 0.12, dt: 0, tess: 7, x: -0.06, y: 0.195, z: 0, c: '#2f9e55' }, { k: 'cone', h: 0.08, db: 0.09, dt: 0, tess: 7, x: -0.06, y: 0.25, z: 0, c: '#2f9e55' },
      { k: 'ball', d: 0.025, x: -0.06, y: 0.34, z: 0, c: '#f6c945', sx: 1, sy: 1, sz: 1 },
      { k: 'ball', d: 0.08, x: 0.07, y: 0.2, z: 0.01, c: '#ffffff', sx: 1, sy: 1, sz: 1 }, { k: 'ball', d: 0.06, x: 0.07, y: 0.26, z: 0.01, c: '#ffffff', sx: 1, sy: 1, sz: 1 },
      { k: 'box', w: 0.07, h: 0.012, d: 0.02, x: 0.07, y: 0.235, z: 0.03, c: '#e8414b' }];
  };
  CT.GLOBE_R = 0.2; CT.GLOBE_Y = 0.32;    // the glass ball: radius, and its middle above the table top

  // ---------- the pictures on the talk card (280 x 160, drawn in code) ----------
  CT.ASK_PICS = CT.ASK_PICS || {};
  function roundRect(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.lineTo(x + w - r, y); g.quadraticCurveTo(x + w, y, x + w, y + r); g.lineTo(x + w, y + h - r); g.quadraticCurveTo(x + w, y + h, x + w - r, y + h); g.lineTo(x + r, y + h); g.quadraticCurveTo(x, y + h, x, y + h - r); g.lineTo(x, y + r); g.quadraticCurveTo(x, y, x + r, y); g.closePath(); }
  function bg(g, W, H) { g.fillStyle = '#fff4e6'; g.fillRect(0, 0, W, H); g.fillStyle = '#ffffff'; for (var i = 0; i < 14; i++) { g.beginPath(); g.arc((i * 53) % W, (i * 37) % H, 2 + i % 3, 0, 7); g.fill(); } }
  function elfFace(g, x, y, s, suit, girl) {
    g.fillStyle = girl ? '#8a4a24' : '#3b2418'; if (girl) { g.beginPath(); g.arc(x - s * 0.95, y + s * 0.1, s * 0.35, 0, 7); g.arc(x + s * 0.95, y + s * 0.1, s * 0.35, 0, 7); g.fill(); }
    g.fillStyle = '#f5c9a6'; g.beginPath(); g.arc(x, y, s, 0, 7); g.fill();
    g.fillStyle = '#2a1d2e'; g.beginPath(); g.arc(x - s * 0.35, y, s * 0.15, 0, 7); g.arc(x + s * 0.35, y, s * 0.15, 0, 7); g.fill();
    g.fillStyle = '#f08aa0'; g.beginPath(); g.arc(x - s * 0.6, y + s * 0.35, s * 0.15, 0, 7); g.arc(x + s * 0.6, y + s * 0.35, s * 0.15, 0, 7); g.fill();
    g.strokeStyle = '#c24a6a'; g.lineWidth = Math.max(1.5, s * 0.08); g.beginPath(); g.arc(x, y + s * 0.3, s * 0.25, 0.3, Math.PI - 0.3); g.stroke();
    g.fillStyle = '#f7f5fb'; roundRect(g, x - s * 0.95, y - s * 0.95, s * 1.9, s * 0.35, s * 0.15); g.fill();
    g.fillStyle = suit; g.beginPath(); g.moveTo(x - s * 0.9, y - s * 0.9); g.lineTo(x + s * 0.9, y - s * 0.9); g.lineTo(x + s * 0.2, y - s * 2.6); g.closePath(); g.fill();
    g.fillStyle = '#f7f5fb'; g.beginPath(); g.arc(x + s * 0.2, y - s * 2.6, s * 0.22, 0, 7); g.fill();
  }
  function heart(g, x, y, s, c) { g.fillStyle = c; g.beginPath(); g.moveTo(x, y + s); g.bezierCurveTo(x - s * 1.6, y - s * 0.2, x - s * 0.6, y - s * 1.3, x, y - s * 0.4); g.bezierCurveTo(x + s * 0.6, y - s * 1.3, x + s * 1.6, y - s * 0.2, x, y + s); g.fill(); }
  ['purple', 'red'].forEach(function (col) {
    var L = CT.ELF_SUIT[col], girl = col === 'red';
    CT.ASK_PICS['pr_note_' + col] = function (g, W, H) {
      bg(g, W, H);
      g.save(); g.translate(W * 0.58, H * 0.52); g.rotate(-0.06);
      g.fillStyle = '#fffaf0'; g.strokeStyle = L.suit; g.lineWidth = 4; roundRect(g, -80, -56, 160, 112, 10); g.fill(); g.stroke();
      g.strokeStyle = '#d8cbe0'; g.lineWidth = 3; for (var i = 0; i < 4; i++) { g.beginPath(); g.moveTo(-60, -28 + i * 20); g.lineTo(i === 3 ? 10 : 60, -28 + i * 20); g.stroke(); }
      heart(g, 48, 28, 12, '#e8414b'); g.restore();
      elfFace(g, W * 0.17, H * 0.68, 26, L.suit, girl);
    };
    CT.ASK_PICS['pr_suit_' + col] = function (g, W, H) {
      bg(g, W, H);
      var x = W / 2;
      g.fillStyle = L.suit; roundRect(g, x - 46, 74, 92, 76, 22); g.fill();                         // the suit
      g.fillStyle = '#6b4530'; g.fillRect(x - 46, 112, 92, 10); g.fillStyle = '#f6c945'; g.fillRect(x - 8, 110, 16, 14);   // belt
      g.fillStyle = '#f7f5fb'; g.beginPath(); g.moveTo(x - 50, 72);                                       // the zigzag collar
      for (var k = 0; k < 8; k++) { g.lineTo(x - 50 + k * 12.5 + 6.25, 94); g.lineTo(x - 50 + (k + 1) * 12.5, 72); }
      g.closePath(); g.fill();
      g.fillStyle = '#f7f5fb'; roundRect(g, x - 44, 52, 88, 18, 8); g.fill();                         // the hat band
      g.fillStyle = L.suit; g.beginPath(); g.moveTo(x - 40, 54); g.lineTo(x + 40, 54); g.lineTo(x + 70, 10); g.closePath(); g.fill();
      g.fillStyle = '#f7f5fb'; g.beginPath(); g.arc(x + 72, 10, 9, 0, 7); g.fill();
      g.fillStyle = '#ffd34d'; [[40, 30], [236, 40], [60, 130], [222, 126]].forEach(function (s) { g.beginPath(); for (var j = 0; j < 10; j++) { var r = j % 2 ? 4 : 10, a = j / 10 * Math.PI * 2; g.lineTo(s[0] + Math.sin(a) * r, s[1] - Math.cos(a) * r); } g.fill(); });
    };
  });
  CT.ASK_PICS.pr_blocks = function (g, W, H) {
    bg(g, W, H);
    CT.XMAS_BLOCKS_NEW.forEach(function (m, k) {
      var px = CT.bbTexPixels ? CT.bbTexPixels(m.id) : null, x0 = 8 + (k % 2) * 138, y0 = 20 + (k >> 1) * 68, s = 3;
      for (var y = 0; y < 16; y++) for (var x = 0; x < 16; x++) {
        if (px) { var o = (y * 16 + x) * 4; g.fillStyle = 'rgb(' + px[o] + ',' + px[o + 1] + ',' + px[o + 2] + ')'; } else g.fillStyle = m.c;
        g.fillRect(x0 + x * s, y0 + y * s, s + 0.5, s + 0.5);
      }
      g.fillStyle = '#3d3f47'; g.font = 'bold 12px "Trebuchet MS", sans-serif'; g.textAlign = 'left'; g.fillText(m.name, x0 + 53, y0 + 28);
    });
  };
  CT.ASK_PICS.pr_globe = function (g, W, H) {
    bg(g, W, H);
    var x = W / 2, y = 70;
    g.fillStyle = '#8a4a24'; roundRect(g, x - 52, 112, 104, 34, 10); g.fill(); g.fillStyle = '#f6c945'; g.fillRect(x - 52, 112, 104, 6);
    g.fillStyle = '#cfe8fa'; g.beginPath(); g.arc(x, y, 56, 0, 7); g.fill();
    g.fillStyle = '#ffffff'; g.beginPath(); g.ellipse(x, y + 44, 44, 12, 0, 0, 7); g.fill();
    g.fillStyle = '#2f9e55'; g.beginPath(); g.moveTo(x - 30, y + 40); g.lineTo(x - 6, y + 40); g.lineTo(x - 18, y - 6); g.closePath(); g.fill();
    g.fillStyle = '#ffffff'; g.beginPath(); g.arc(x + 20, y + 34, 12, 0, 7); g.arc(x + 20, y + 16, 9, 0, 7); g.fill();
    g.fillStyle = '#e8414b'; g.fillRect(x + 12, y + 24, 16, 4);
    g.fillStyle = '#ffffff'; for (var i = 0; i < 16; i++) { g.beginPath(); g.arc(x - 40 + (i * 29) % 80, y - 40 + (i * 17) % 70, 2.4, 0, 7); g.fill(); }
    g.strokeStyle = 'rgba(255,255,255,0.9)'; g.lineWidth = 5; g.beginPath(); g.arc(x, y, 46, 3.6, 4.4); g.stroke();
  };

  // ---------- 4. on the page ----------
  if (CT.kitOn) CT.kitOn('attach', function (opts, ctx) {
    var B = G.BABYLON; if (!B || !opts.R || !opts.R.buildParts) return;
    var R = opts.R, scene = R.scene, C3 = B.Color3, room = CT.ROOMS.house, doc = typeof document !== 'undefined' ? document : null;
    var store = opts.store;
    try {
      var q = (G.location && G.location.search) || '', m = /[?&]presents=(open|show|off|reset)\b/.exec(q);
      if (m && m[1] === 'reset') { var u0 = opts.uid && opts.uid(); try { store.removeItem(CT.PRESENTS_KEY + (u0 || 'me')); } catch (e) { /* none */ } }
      else if (m) CT.PRESENTS_FORCE = m[1];
    } catch (e) { /* no address */ }
    function uid() { return (opts.uid && opts.uid()) || 'me'; }
    var S = CT.presentsSession = { scene: scene, uid: null, rec: { o: {}, got: {} }, color: 'red', season: null, phase: 'none', anim: null, globeT: 0, shook: {}, lastSay: 0 };
    function load() { S.uid = uid(); S.rec = CT.presentsLoad(store, S.uid); S.color = CT.elfColorFor ? CT.elfColorFor(S.uid) : 'red'; syncBlocks(); }
    function save() { CT.presentsSave(store, S.uid, S.rec); }

    // ---- the presents: one set under the tree, one in her house ----
    function makeSet(name) {
      return CT.PRESENTS.map(function (p, i) {
        var root = new B.TransformNode('pr_' + name + '_' + p.id, scene), body = new B.TransformNode('pr_body', scene), lid = new B.TransformNode('pr_lid', scene);
        body.parent = root; lid.parent = body; lid.position.y = p.h;
        R.buildParts(CT.presentBodyParts(p), body, {}); R.buildParts(CT.presentLidParts(p), lid, {});
        root.getChildMeshes().forEach(function (mm) { mm.isPickable = true; mm.metadata = { present: p.id }; });
        root.setEnabled(false);
        return { p: p, i: i, root: root, body: body, lid: lid, wig: (i * 0.77) % 3 };
      });
    }
    var town = makeSet('town'), house = makeSet('house');
    town.forEach(function (o, i) { var s = CT.presentTownSpot(i); o.root.position.set(s.x, 0, s.z); o.root.rotation.y = s.ry; });
    house.forEach(function (o, i) { var s = CT.PRESENT_HOUSE[i]; o.root.position.set(room.cx + s.x, 0, room.cz + s.z); o.root.rotation.y = s.ry; });
    // what is inside (rises out when it opens)
    var inside = {};
    function insideFor(id) {
      var key = id + '_' + S.color;
      if (!inside[key]) { var n = new B.TransformNode('pr_in_' + key, scene); R.buildParts(CT.presentInsideParts(id, S.color), n, {}); n.getChildMeshes().forEach(function (mm) { mm.isPickable = false; }); n.setEnabled(false); inside[key] = n; }
      return inside[key];
    }
    // sparkles (like the elf's)
    var sm = new B.StandardMaterial('prsparkm', scene); sm.emissiveColor = new C3(1, 0.88, 0.45); sm.disableLighting = true;
    var sm2 = new B.StandardMaterial('prsparkm2', scene); sm2.emissiveColor = new C3(1, 1, 1); sm2.disableLighting = true;
    var sparks = [];
    for (var i = 0; i < 16; i++) {
      var dd = B.MeshBuilder.CreateDisc('pr_spark' + i, { radius: 0.06 + (i % 3) * 0.02, tessellation: 4 }, scene);
      dd.material = i % 2 ? sm2 : sm; dd.billboardMode = B.Mesh.BILLBOARDMODE_ALL; dd.isPickable = false; dd.setEnabled(false);
      dd.metadata = { a: i / 16 * Math.PI * 2, up: 0.5 + (i % 4) * 0.3, out: 0.6 + (i % 3) * 0.25 };
      sparks.push(dd);
    }

    // ---- the snow globe (in her own house, once opened) ----
    var globe = new B.TransformNode('pr_globe', scene), gs = CT.GLOBE_SPOT;
    globe.position.set(room.cx + gs.x, 0, room.cz + gs.z);
    R.buildParts(CT.globeTableParts(), globe, {});
    var gTop = new B.TransformNode('pr_globe_top', scene); gTop.parent = globe; gTop.position.y = gs.table;
    R.buildParts(CT.globeBaseParts(), gTop, {});
    var glass = B.MeshBuilder.CreateSphere('pr_glass', { diameter: CT.GLOBE_R * 2, segments: 12 }, scene);
    var gm = new B.StandardMaterial('pr_glassm', scene); gm.diffuseColor = new C3(0.85, 0.94, 1); gm.alpha = 0.28; gm.specularColor = new C3(0.9, 0.9, 0.9); gm.backFaceCulling = false;
    glass.material = gm; glass.parent = gTop; glass.position.y = CT.GLOBE_Y;
    var fm = new B.StandardMaterial('pr_flakem', scene); fm.emissiveColor = new C3(1, 1, 1); fm.disableLighting = true;
    var flakes = [];
    for (var f = 0; f < 26; f++) {
      var fl = B.MeshBuilder.CreateDisc('pr_flake' + f, { radius: 0.011, tessellation: 5 }, scene);
      fl.material = fm; fl.billboardMode = B.Mesh.BILLBOARDMODE_ALL; fl.isPickable = false; fl.parent = gTop;
      var a0 = f * 2.4, r0 = 0.03 + (f % 5) * 0.025;
      fl.metadata = { x: Math.sin(a0) * r0, z: Math.cos(a0) * r0, y: 0.17, vx: 0, vy: 0, vz: 0, s: f };
      fl.position.set(fl.metadata.x, 0.17, fl.metadata.z);
      flakes.push(fl);
    }
    globe.getChildMeshes().forEach(function (mm) { mm.isPickable = true; mm.metadata = Object.assign(mm.metadata || {}, { globe: 1 }); });
    globe.setEnabled(false);

    // ---- the round chip ----
    var chip = CT.kitChip ? CT.kitChip('presentsChip', '', function () { chipTap(); }) : null;
    if (chip) chip.style.top = 'calc(116px + var(--st, 0px))';

    // ---- the builder's new blocks: their buttons show once the blocks present is open ----
    function syncBlocks() {
      if (!doc || !CT.BB) return;
      CT.BB.TYPES.forEach(function (t, ti) {
        if (t.gift !== 'blocks') return;
        var el = doc.querySelector('#bbBar [data-t="' + ti + '"]'); if (el) el.style.display = S.rec.got.blocks ? '' : 'none';
      });
    }

    // ---- sounds (made here): a pop for the bow, a jingle of bells, a soft swish for the globe ----
    function audio() { var A = G.AudioContext || G.webkitAudioContext; if (!A) return null; return (CT.__prAudio = CT.__prAudio || new A()); }
    function tone(ac, f, t, len, vol, type, f2) {
      var o = ac.createOscillator(), g = ac.createGain();
      o.type = type || 'sine'; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + len);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
      o.connect(g); g.connect(ac.destination); o.start(t); o.stop(t + len + 0.05);
    }
    function pop() { try { var ac = audio(); if (!ac) return; tone(ac, 700, ac.currentTime + 0.01, 0.12, 0.25, 'sine', 160); } catch (e) { /* no sound */ } }
    function jingle() {
      try {
        var ac = audio(); if (!ac) return; var t0 = ac.currentTime + 0.05;
        [1046.5, 1318.5, 1568, 2093, 1568, 2093, 2637].forEach(function (fq, k) { tone(ac, fq, t0 + k * 0.09, 0.5, 0.14, k % 2 ? 'triangle' : 'sine'); });
        for (var b = 0; b < 6; b++) tone(ac, 3800 + b * 410, t0 + 0.05 + b * 0.05, 0.12, 0.04, 'square');   // little sleigh bells
      } catch (e) { /* no sound */ }
    }
    function swish() { try { var ac = audio(); if (!ac) return; var t = ac.currentTime + 0.01; tone(ac, 1760, t, 0.6, 0.06, 'sine', 2637); tone(ac, 2349, t + 0.15, 0.6, 0.05, 'sine', 3136); } catch (e) { /* no sound */ } }

    // ---- where she is, and what shows ----
    function where() {
      var ins = R.isInside();
      if (ins === room.id) return CT.homeShown && CT.homeShown.mine === false ? 'visit' : 'house';
      return ins ? 'room' : 'town';
    }
    function townOn() { return !CT.xmasSeason || CT.xmasSeason(new Date(), CT.xmasForced ? CT.xmasForced() : null) != null || CT.PRESENTS_FORCE === 'open' || CT.PRESENTS_FORCE === 'show'; }
    function isOpen(id) { return CT.presentIsOpen(S.rec, S.season, id); }
    function setFor(w) { return w === 'house' ? house : w === 'town' ? town : null; }
    function unopened() { return CT.PRESENTS.filter(function (p) { return !isOpen(p.id); }); }

    // ---- opening ----
    function open(id, how) {
      var w = where(), set = setFor(w);
      if (!set || S.phase === 'none' || (w === 'town' && !townOn())) return false;
      if (isOpen(id) || S.anim) return false;
      var o = set[CT.PRESENTS.map(function (p) { return p.id; }).indexOf(id)];
      if (S.phase !== 'open') {            // Christmas Eve: a big wiggle, and a gentle "not yet"
        S.shook[id] = 0.9;
        var now = Date.now();
        if (now - S.lastSay > 2500) { S.lastSay = now; ctx.talk('presents', 'Not yet! Come back on Christmas morning.'); }
        if (opts.emit) opts.emit({ type: 'present_wait', id: id, how: how });
        return false;
      }
      CT.presentOpen(S.rec, S.season, id, S.color); save();
      if (id === 'blocks') syncBlocks();
      S.anim = { id: id, o: o, t: 0, said: false, popped: false, rang: false, how: how };
      if (ctx.hush) ctx.hush('presents');
      if (opts.emit) opts.emit({ type: 'present_open', id: id, how: how, where: w });
      return true;
    }
    CT.presentsOpen = open;                         // for the checks (and the chip)
    function reveal(id) {
      var col = S.color;
      if (id === 'note') ctx.talk('elf', CT.presentNote(col), [{ id: 'ok', face: col === 'purple' ? '\u{1F49C}' : '\u2764\uFE0F', word: 'Thank you, elf!' }], function () {}, 'pr_note_' + col);
      else if (id === 'suit') ctx.talk('presents', 'An elf suit, just like your elf\'s! It\'s yours to keep.', [{ id: 'wear', face: '\u{1F9DD}', word: 'Wear it now!' }, { id: 'later', face: '\u{1F44B}', word: 'Maybe later' }],
        function (c) { if (c === 'wear') wearSuit(); }, 'pr_suit_' + col);
      else if (id === 'blocks') ctx.talk('presents', 'New Christmas blocks for the Block-Block Builder: candy cane, gingerbread, sparkly snow and present wrap!', [{ id: 'ok', face: '\u{1F9F1}', word: 'Yay!' }], function () {}, 'pr_blocks');
      else ctx.talk('presents', 'A snow globe for your house! Tap it to shake the snow.', [{ id: 'ok', face: '\u2744\uFE0F', word: 'So pretty!' }], function () {}, 'pr_globe');
      if (!unopened().length) setTimeout(function () { ctx.say('Merry Christmas! You opened all your presents.'); }, 1600);
    }
    function wearSuit() {
      if (!S.rec.got.suit) return false;
      var look = CT.elfSuitLook((ctx.card && ctx.card.look) || EH.defaultAvatar(), S.rec.got.suit);
      if (CT.applyLook) CT.applyLook(look); else if (ctx.card) { ctx.card.look = look; if (ctx.saveCard) ctx.saveCard(); }
      if (opts.emit) opts.emit({ type: 'elf_suit_on' });
      return true;
    }
    CT.presentsWearSuit = wearSuit;
    function shakeGlobe() {
      if (!S.rec.got.globe || where() !== 'house') return false;
      S.globeT = 5; swish();
      flakes.forEach(function (fl, k) { var md = fl.metadata, a = k * 1.7 + Math.random() * 0.5; md.vx = Math.sin(a) * 0.22; md.vz = Math.cos(a) * 0.22; md.vy = 0.35 + (k % 4) * 0.08; });
      if (opts.emit) opts.emit({ type: 'globe_shake' });
      return true;
    }
    CT.presentsShakeGlobe = shakeGlobe;
    function chipTap() {
      var w = where(), list = unopened();
      if (setFor(w) && S.phase !== 'none' && list.length && (w === 'house' || townOn())) { open(list[0].id, 'chip'); return; }
      if (w === 'house' && S.rec.got.globe && nearGlobe()) { shakeGlobe(); return; }
      if (w === 'house' && S.rec.got.suit) wearSuit();
    }
    function nearGlobe() { var me = opts.me && opts.me(); return !!me && CT.dist(me.x, me.z, globe.position.x, globe.position.z) < 2.6; }

    // ---- taps (a short tap, not a camera drag) ----
    var cv = doc && doc.getElementById('game'), down = null;
    if (cv) {
      cv.addEventListener('pointerdown', function (ev) { down = { x: ev.clientX, y: ev.clientY, id: ev.pointerId }; });
      cv.addEventListener('pointerup', function (ev) {
        var d0 = down; down = null;
        if (!d0 || Math.abs(ev.clientX - d0.x) + Math.abs(ev.clientY - d0.y) > 14) return;
        var w = where(); if (w !== 'town' && w !== 'house') return;
        var r = cv.getBoundingClientRect(), hit = scene.pick(ev.clientX - r.left, ev.clientY - r.top, function (mm) { return !!(mm.metadata && (mm.metadata.present || mm.metadata.globe)) && mm.isEnabled(); });
        if (!hit || !hit.hit || !hit.pickedMesh) return;
        var md = hit.pickedMesh.metadata;
        if (md.present) open(md.present, 'tap'); else if (md.globe) shakeGlobe();
      });
    }

    CT.presentsStats = function () {
      var w = where(), vis = function (set) { return set.filter(function (o) { return o.root.isEnabled(); }).map(function (o) { return o.p.id; }); };
      var n = 0, v = 0;
      town.concat(house).forEach(function (o) { o.root.getChildMeshes().forEach(function (mm) { n++; v += mm.getTotalVertices(); }); });
      globe.getChildMeshes().forEach(function (mm) { n++; v += mm.getTotalVertices(); });
      return { phase: S.phase, season: S.season, where: w, color: S.color, opened: (S.rec.o[S.season] || []).slice(), got: JSON.parse(JSON.stringify(S.rec.got)),
        townShown: vis(town), houseShown: vis(house), globe: globe.isEnabled(), globeT: S.globeT, anim: S.anim ? S.anim.id : null,
        chip: chip && !chip.classList.contains('hidden') ? chip.textContent : null, meshes: n, vertices: v };
    };
    CT.presentsScreen = function (id, which) {      // where a present (or the globe) is on the screen, in pixels, for the checks
      var o = id === 'globe!' ? { root: gTop, p: { h: CT.GLOBE_Y } } : (which === 'town' ? town : house)[CT.PRESENTS.map(function (p) { return p.id; }).indexOf(id)];
      var wp = o.root.getAbsolutePosition(), s = R.screenXY(wp.x, wp.y + (id === 'globe!' ? CT.GLOBE_Y : o.p.h * 0.6), wp.z), cvs = doc.getElementById('game');
      return { x: s.x * (cvs.clientWidth || G.innerWidth), y: s.y * (cvs.clientHeight || G.innerHeight), front: s.front };
    };

    // ---- every frame ----
    var T = 0;
    CT.kitOn('tick', function (dt) {
      T += dt;
      if (S.uid !== uid()) load();
      var now = new Date(); S.phase = CT.presentsPhase(now); S.season = CT.presentsSeason(now);
      var w = where(), inTown = w === 'town' && townOn(), inHouse = w === 'house';
      // the presents
      [[town, inTown], [house, inHouse]].forEach(function (pair) {
        pair[0].forEach(function (o) {
          var animating = S.anim && S.anim.o === o, on = pair[1] && S.phase !== 'none' && (!isOpen(o.p.id) || animating);
          o.root.setEnabled(on);
          if (!on || animating) return;
          // a little wiggle now and then (a big one when she shook it on Christmas Eve)
          var sh = S.shook[o.p.id] || 0, k = (T + o.wig) % 3.2, amp = sh > 0 ? 0.22 * sh : (k < 0.5 ? 0.08 * Math.sin(k / 0.5 * Math.PI) : 0);
          o.body.rotation.z = Math.sin(T * (sh > 0 ? 34 : 26)) * amp; o.body.rotation.x = Math.cos(T * 21) * amp * 0.4;
          o.body.position.y = sh > 0 ? Math.abs(Math.sin(T * 17)) * 0.06 * sh : 0;
          o.lid.position.y = o.p.h + (amp > 0.03 ? Math.abs(Math.sin(T * 30)) * 0.02 : 0);
        });
      });
      Object.keys(S.shook).forEach(function (id) { S.shook[id] = Math.max(0, S.shook[id] - dt); });
      // opening: the bow pops, sparkles, a jingle, what is inside rises out
      var A = S.anim;
      if (A) {
        A.t += dt;
        var o = A.o, t = A.t, p = o.p, inn = insideFor(A.id);
        if (!o.root.isEnabled()) { A.t = Math.max(A.t, 3.0); }
        if (t < 0.35) { var sq = Math.sin(t / 0.35 * Math.PI); o.body.scaling.set(1 + sq * 0.12, 1 - sq * 0.16, 1 + sq * 0.12); }
        else o.body.scaling.setAll(Math.max(0.001, t < 0.9 ? 1 : 1 - (t - 0.9) / 0.6));
        if (t >= 0.35 && !A.popped) { A.popped = true; pop(); }
        if (t >= 0.35) { var lt = t - 0.35; o.lid.position.y = p.h + lt * 2.4 - lt * lt * 2.2; o.lid.position.x = lt * 0.5; o.lid.rotation.z = -lt * 3; o.lid.setEnabled(lt < 1.1); }
        if (t >= 0.45 && !A.rang) { A.rang = true; jingle(); }
        var sk = (t - 0.4) / 1.3, wp = o.root.position;
        sparks.forEach(function (sp) {
          var on = sk > 0 && sk < 1 && o.root.isEnabled(); sp.setEnabled(on); if (!on) return;
          var a = sp.metadata.a + sk * 2.5, rr = 0.15 + sk * sp.metadata.out;
          sp.position.set(wp.x + Math.sin(a) * rr, p.h + 0.2 + sk * sp.metadata.up, wp.z + Math.cos(a) * rr); sp.scaling.setAll(1.2 - sk);
        });
        var rk = Math.min(1, Math.max(0, (t - 0.6) / 1.0));
        inn.setEnabled(t > 0.6 && t < 3.0 && o.root.isEnabled());
        inn.position.set(wp.x, p.h * 0.5 + rk * 1.0 + Math.sin(t * 3) * 0.04, wp.z); inn.rotation.y = t * 2.2; inn.scaling.setAll(0.4 + rk * 0.8);
        if (t >= 1.2 && !A.said) { A.said = true; reveal(A.id); }
        if (t >= 3.0) {
          inn.setEnabled(false); sparks.forEach(function (sp) { sp.setEnabled(false); });
          o.body.scaling.setAll(1); o.lid.setEnabled(true); o.lid.position.set(0, p.h, 0); o.lid.rotation.z = 0;
          if (!A.said) reveal(A.id);
          S.anim = null;
        }
      }
      // the snow globe: shown in her own house once opened; shaken snow swirls and slowly settles
      var gOn = inHouse && !!S.rec.got.globe; globe.setEnabled(gOn);
      if (gOn && S.globeT > 0) {
        S.globeT = Math.max(0, S.globeT - dt);
        var wob = S.globeT > 4.2 ? Math.sin(T * 30) * 0.12 * (S.globeT - 4.2) / 0.8 : 0;
        gTop.rotation.z = wob; gTop.rotation.x = wob * 0.5;
        var Rr = CT.GLOBE_R - 0.025, cy = CT.GLOBE_Y;
        flakes.forEach(function (fl) {
          var md = fl.metadata;
          md.vy -= 0.25 * dt; md.vx *= 1 - 1.5 * dt; md.vz *= 1 - 1.5 * dt; if (md.vy < -0.05) md.vy = -0.05;     // falls slowly, like snow in water
          md.vx += Math.sin(T * 2 + md.s) * 0.02 * dt;
          md.x += md.vx * dt; md.y += md.vy * dt; md.z += md.vz * dt;
          var dx = md.x, dy = md.y - cy, dz = md.z, l = Math.sqrt(dx * dx + dy * dy + dz * dz);
          if (l > Rr) { md.x = dx / l * Rr; md.y = cy + dy / l * Rr; md.z = dz / l * Rr; md.vx *= -0.3; md.vz *= -0.3; }
          if (md.y < 0.17) { md.y = 0.17; md.vy = 0; }
          fl.position.set(md.x, md.y, md.z);
        });
      }
      // the chip
      if (chip) {
        var txt = null, list = unopened(), me = opts.me && opts.me();
        var nearTree = inTown && me && CT.XMAS_TREE && CT.dist(me.x, me.z, CT.XMAS_TREE.x, CT.XMAS_TREE.z) < CT.PRESENT_NEAR;
        if (!S.anim && S.phase !== 'none' && list.length && (inHouse || nearTree)) txt = S.phase === 'open' ? '\u{1F381} Open a present!' : '\u{1F381} Christmas morning!';
        else if (inHouse && S.rec.got.globe && nearGlobe()) txt = '\u2744\uFE0F Shake the snow globe';
        else if (inHouse && S.rec.got.suit && !S.anim && !CT.wearsElfSuit(ctx.card && ctx.card.look)) txt = '\u{1F9DD} Wear my elf suit';
        if (txt) chip.textContent = txt;
        chip.classList.toggle('hidden', !txt);
      }
    });
    CT.kitOn('reset', function () { if (S.anim) { S.anim.t = 3.0; } if (ctx && ctx.hush) ctx.hush('presents'); });
    load();
  });

  if (typeof module !== 'undefined' && module.exports) module.exports = CT;
})(typeof globalThis !== 'undefined' ? globalThis : this);
