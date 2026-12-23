/* Cutesy Town - map.js (the big town map, tap a place to go there, and the Games menu)
   What it holds:
     1. the spots: every place and block on the map, with its icon, its name, and its DOOR (where she lands when she
        goes there). The doors are the same spots the places already use when she walks out of them (BANK_DOOR.outZ,
        the Forest's back spot, the Music School's back spot...), so she never lands inside a door or a swirl.
     2. the big map (CT.drawTownMap): the ground on a canvas, the names as big buttons on top (16 px, an icon each),
        her spot marked "You". Drag to move it, pinch or the wheel or + and - to zoom. The names stay the same size.
        games.js wraps CT.drawTownMap during a round (players hidden), so this file only REPLACES the West Block's
        map and the labels builder.js and moviestudio.js painted on it; the games wrapper still lands on top.
     3. tap a place: "Go there?" -> a short fade -> she stands at its door. Not while riding, sledding, in a game round,
        decorating, recording, or in the bag game (a friendly message instead). It moves her only through the page's
        own teleport (the same move every door uses), so her seat in the database is written the usual way.
     4. the Games menu: big tiles for every place (go to its door) and the games outside the town (they open exactly as
        their swirl or elevator does: same address, ?from=town, same way home). Hide and seek and Tag open the town games.
   No database reads or writes of its own, no new database paths. Section 1 loads in Node for the checks. */
(function (G) {
  'use strict';
  var CT = G.CT = G.CT || (typeof require === 'function' ? require('./core.js') : {});

  // ---------- 1. the spots ----------
  var ICONS = { music: '\u{1F3B9}', snow: '\u26C4', house: '\u{1F3E0}', forest: '\u{1F332}', bank: '\u{1F3E6}', clothes: '\u{1F457}',
    airport: '\u2708\uFE0F', grocery: '\u{1F6D2}', center: '\u{1F3DB}\uFE0F', west_center: '\u26F2', west_forest: '\u{1F333}', dollhouse: '\u{1F3E1}',
    lot: '\u{1F331}', builder: '\u{1F9F1}', myspot: '\u{1F6A9}', studio: '\u{1F3AC}', theater: '\u{1F37F}' };
  var SHORT = { music: 'Music', snow: 'Snow', house: 'House', forest: 'Forest', bank: 'Bank', clothes: 'Clothes', airport: 'Airport',
    grocery: 'Grocery', center: 'Center', west_center: 'Fountain', west_forest: 'W. Forest', dollhouse: 'Dollhouse', lot: 'Empty',
    builder: 'Builder', myspot: 'My Spot', studio: 'Studio', theater: 'Theater' };
  function wrap(a) { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; }
  // a door spot from a place's own coordinates (+z out of the front): she stands there FACING the door, the camera behind her
  function front(p, lx, lz) { var w = CT.toWorld(p, lx || 0, lz); return { x: w.x, z: w.z, yaw: wrap(p.face + Math.PI), cam: wrap(p.face) }; }
  function faced(s, p) { return { x: s.x, z: s.z, yaw: wrap(p.face + Math.PI), cam: wrap(p.face) }; }
  var PLACE_DOOR = {
    house: function (p) { return front(p, 0, CT.HOUSE_DOOR ? CT.HOUSE_DOOR.outZ : 6); },
    bank: function (p) { return front(p, 0, CT.BANK_DOOR ? CT.BANK_DOOR.outZ : 8); },
    airport: function (p) { return CT.AIRPORT_DOOR ? front(p, CT.AIRPORT_DOOR.outX, CT.AIRPORT_DOOR.outZ) : front(p, 0, 8); },
    forest: function (p) { return CT.portalBackSpot ? faced(CT.portalBackSpot(), p) : front(p, 0, 14); },
    music: function (p) { return CT.BACK_SPOTS && CT.BACK_SPOTS.music ? faced(CT.BACK_SPOTS.music(), p) : front(p, 0, 14); },
    clothes: function (p) { return CT.CLOTHES_DOOR ? front(p, 0, CT.CLOTHES_DOOR.outZ) : front(p, 0, 14); },   // x = 0 is the same in drawing coordinates
    grocery: function (p) { return CT.GROCERY_DOOR ? front(p, 0, CT.GROCERY_DOOR.outZ) : front(p, 0, 14); },
    snow: function (p) { return front(p, 0, 16); }                    // an open square: its front edge, looking in at the cabin and the rink
  };
  var WEST_DOOR = {
    builder: function (w) { return front(w, 0, CT.BB_DOOR ? CT.BB_DOOR.outZ : 14); },
    studio: function (w) { return front(w, 0, CT.MS_DOOR ? CT.MS_DOOR.outZ : 14); },
    theater: function (w) { return front(w, 0, CT.MS_THEATER_DOOR ? CT.MS_THEATER_DOOR.outZ : 14); }
  };
  // every spot on the map, in map order (the main block, then the West Block)
  CT.mapSpots = function () {
    var out = [];
    (CT.PLACES || []).forEach(function (p) {
      out.push({ id: p.id, kind: p.id, name: p.name, short: SHORT[p.id] || p.name, icon: ICONS[p.id] || '\u2B50', x: p.x, z: p.z, open: !!p.open, block: 'main',
        door: function () { return (PLACE_DOOR[p.id] || function (q) { return front(q, 0, 16); })(p); } });
    });
    out.push({ id: 'center', kind: 'center', name: 'Town Center', short: 'Center', icon: ICONS.center, x: 0, z: 0, open: true, block: 'main',
      door: function () { return { x: 0, z: 11, yaw: Math.PI, cam: 0 }; } });   // by the gazebo, where she starts, looking at it
    (CT.WEST || []).forEach(function (w) {
      var k = w.kind === 'center' ? 'west_center' : w.kind === 'forest' ? 'west_forest' : w.kind;
      var name = w.kind === 'lot' ? 'Empty lot' : w.kind === 'center' ? 'West Center' : w.name;
      out.push({ id: w.id, kind: k, name: name, short: SHORT[k] || name, icon: ICONS[k] || ICONS.lot, x: w.x, z: w.z, open: true, block: 'west',
        door: function () { return (WEST_DOOR[w.kind] || function (q) { return front(q, 0, q.kind === 'center' ? 10 : q.kind === 'myspot' ? 22 : 15); /* My Spot: on the street edge, never inside her build */ })(w); } });
    });
    return out;
  };
  CT.mapSpot = function (id) { var a = CT.mapSpots(); for (var i = 0; i < a.length; i++) if (a[i].id === id) return a[i]; return null; };
  // which spot's square a world point is in (the map's tap test)
  CT.mapSpotAt = function (x, z) {
    var h = CT.C.CELL / 2, a = CT.mapSpots();
    for (var i = 0; i < a.length; i++) if (Math.abs(x - a[i].x) <= h && Math.abs(z - a[i].z) <= h) return a[i];
    return null;
  };

  // the Games menu: places in town (go to the door) and games outside the town (their own address, as the swirl opens it)
  CT.GAME_TILES = [
    { id: 'house', town: 'house' }, { id: 'bank', town: 'bank' }, { id: 'airport', town: 'airport' },
    { id: 'kschool', town: 'airport', name: 'Korean School', icon: '\uAC00', say: 'The Korean School is inside the Airport. Walk in the door!' },
    { id: 'snow', town: 'snow' }, { id: 'music', town: 'music' }, { id: 'clothes', town: 'clothes' }, { id: 'grocery', town: 'grocery' },
    { id: 'forest', town: 'forest' }, { id: 'studio', town: 'west_4' }, { id: 'theater', town: 'west_6' }, { id: 'builder', town: 'west_3', name: 'Block Builder' },
    { id: 'myspot', town: 'west_2' }, { id: 'center', town: 'center' },
    { id: 'townGames', name: 'Hide and seek + Tag', icon: '\u{1F648}', games: true },
    { id: 'emberlight', name: 'Emberlight Hollow', icon: '\u{1F525}', out: 'forest', to: 'emberlight', sub: 'through the Forest swirl' },
    { id: 'noteninjas', name: 'Note Ninjas', icon: '\u{1F3B5}', out: 'music', to: 'noteninjas', sub: 'through the Music School swirl' },
    { id: 'dollhouse', name: 'My dollhouse', icon: '\u{1F3E1}', out: 'house', to: 'thimblewink', sub: 'up the house elevator' },
    { id: 'design', name: 'Design Room', icon: '\u270F\uFE0F', out: 'design', to: 'napkin', sub: 'plan with the AI helper' }
  ];
  // the address and the way home for an outside game: exactly what its swirl or elevator does today
  CT.gameTileGo = function (t) {
    if (t.out === 'forest') return { url: CT.emberlightUrl ? CT.emberlightUrl() : null, how: { back: 'forest', toast: 'Off to Emberlight Hollow!' } };
    if (t.out === 'music') return { url: CT.noteNinjasUrl ? CT.noteNinjasUrl() : null, how: { back: 'music', toast: 'Off to Note Ninjas!' } };
    if (t.out === 'design') return { url: CT.designRoomUrl ? CT.designRoomUrl() : null, how: { back: 'design', toast: 'Off to the Design Room!' } };   // designroom.js
    if (t.out === 'house') return { url: CT.myDollUrl ? CT.myDollUrl() : CT.DOLLHOUSE_URL, how: { back: 'house', toast: CT.liftToast ? CT.liftToast() : 'Up to Thimblewink House!' } };
    return null;
  };
  CT.gameTileInfo = function (t) {
    var s = t.town ? CT.mapSpot(t.town) : null;
    return { name: t.name || (s ? s.name : t.id), icon: t.icon || (s ? s.icon : '\u2B50'), open: s ? s.open : true, sub: t.sub || '' };
  };

  // what stops a trip right now (null = she can go): the reason is what she is told
  CT.mapBusy = function () {
    if (CT.vehBusy && CT.vehBusy()) return 'Hop out of the ride first!';
    if (CT.vehNoDrive && CT.vehNoDrive()) return 'You are in a game. Tap "Leave game" first.';
    if (CT.funRide && CT.funRide()) return 'Get off the sled first!';
    if (CT.homeHooks && CT.homeHooks.designing && CT.homeHooks.designing()) return 'Finish decorating first!';
    if (CT.bbSession && CT.bbSession.open) return 'Close the builder first!';
    if (CT.msStats) { var m = CT.msStats(); if (m.open || m.theater || m.rec) return 'Finish your movie first!'; }
    if (CT.airSession) { var a = CT.airSession(); if (a && a.game && a.game.r) return 'Finish the bag game first!'; }
    return null;
  };

  // ---------- 2-4. on the page only ----------
  var doc = G.document;
  if (!doc || !doc.getElementById) { if (typeof module !== 'undefined' && module.exports) module.exports = CT; return; }
  function $(id) { return doc.getElementById(id); }
  var O = null;                        // what app.js gives (CT.mapAttach)
  var V = { s: 0, cx: 0, cz: 0, set: false, W: 0, H: 0 };   // the view: pixels per meter, the world point in the middle
  var last = { cv: null, me: null, others: null }, labels = {}, youTag = null, ask = null, dragged = false;
  var BOUND = { x0: -88, x1: 248, z0: -88, z1: 88 };          // world x -88 (east) to 248 (west), z -88 (top) to 88 (bottom)
  function viewSize() {
    var v = $('mapView'); var W = v ? v.clientWidth : 0, H = v ? v.clientHeight : 0;
    return { W: W > 0 ? W : 900, H: H > 0 ? H : 500 };
  }
  function fitScale(W, H) { return Math.min(W / (BOUND.x1 - BOUND.x0), H / (BOUND.z1 - BOUND.z0)); }
  function minScale() { return fitScale(V.W, V.H) * 0.95; }
  var MAX_S = 9;
  function clampView() {
    V.s = Math.max(minScale(), Math.min(MAX_S, V.s));
    var hw = V.W / 2 / V.s, hh = V.H / 2 / V.s, mx = (BOUND.x0 + BOUND.x1) / 2, mz = (BOUND.z0 + BOUND.z1) / 2;
    // world x runs right-to-left on the map: the screen's middle is world cx
    V.cx = (BOUND.x1 - BOUND.x0) / 2 <= hw ? mx : Math.max(BOUND.x0 + hw, Math.min(BOUND.x1 - hw, V.cx));
    V.cz = (BOUND.z1 - BOUND.z0) / 2 <= hh ? mz : Math.max(BOUND.z0 + hh, Math.min(BOUND.z1 - hh, V.cz));
  }
  function SX(x) { return V.W / 2 + (V.cx - x) * V.s; }
  function SY(z) { return V.H / 2 + (z - V.cz) * V.s; }
  function worldAt(px, py) { return { x: V.cx - (px - V.W / 2) / V.s, z: V.cz + (py - V.H / 2) / V.s }; }
  function placeOf(o) { var rm = CT.roomAt ? CT.roomAt(o.x, o.z) : null, pl = rm ? CT.placeById(rm.place) : null; return pl ? { x: pl.x, z: pl.z } : { x: o.x, z: o.z }; }
  // a new look at the map: the whole town if the names fit, else big around her
  function resetView(me) {
    var sz = viewSize(); V.W = sz.W; V.H = sz.H;
    var fit = fitScale(V.W, V.H), want = 118 / CT.C.CELL;       // a square about 118 px wide: full names fit
    if (fit * CT.C.CELL >= 110) { V.s = fit * 0.97; V.cx = (BOUND.x0 + BOUND.x1) / 2; V.cz = 0; }
    else { var m = placeOf(me || { x: 0, z: 0 }); V.s = want; V.cx = m.x; V.cz = m.z; }
    V.set = true; clampView();
  }

  CT.drawTownMap = function (cv, me, others) {
    last.cv = cv; last.me = me; last.others = others;
    var sz = viewSize();
    if (!V.set || sz.W !== V.W || sz.H !== V.H) { if (!V.set) resetView(me); else { V.W = sz.W; V.H = sz.H; clampView(); } }
    var dpr = Math.min(G.devicePixelRatio || 1, 2), pw = Math.round(V.W * dpr), ph = Math.round(V.H * dpr);
    if (cv.width !== pw || cv.height !== ph) { cv.width = pw; cv.height = ph; }
    var g = cv.getContext && cv.getContext('2d');
    if (g) drawGround(g, dpr, me, others);
    drawLabels(me);
  };
  function drawGround(g, dpr, me, others) {
    var C = CT.C, STEP = C.STEP, CELL = C.CELL, s = V.s, h = CELL / 2 * s;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.fillStyle = '#93b886'; g.fillRect(0, 0, V.W, V.H);
    g.fillStyle = '#a7c79a'; g.fillRect(SX(BOUND.x1 - 4), SY(-C.EDGE - 4), (BOUND.x1 - BOUND.x0 - 4) * s, (2 * C.EDGE + 8) * s);
    g.fillStyle = '#8f9196';
    var EW = C.EDGE_W || C.EDGE;
    [-STEP / 2, STEP / 2].forEach(function (z) { g.fillRect(SX(EW), SY(z) - 5 * s, (EW + C.EDGE) * s, 10 * s); });
    [-STEP / 2, STEP / 2].concat(C.EDGE_W ? [2.5 * STEP, 3.5 * STEP] : []).forEach(function (x) { g.fillRect(SX(x) - 5 * s, SY(-C.EDGE), 10 * s, 2 * C.EDGE * s); });
    if (CT.WEST_X0) { g.fillStyle = '#86c96f'; g.fillRect(SX(CT.WEST_X0), SY(-CELL / 2), (STEP - CELL) * s, CELL * s); }
    var FILL = { center: '#efe3c8', west_center: '#efe3c8', forest: '#b7dca9', west_forest: '#b7dca9', lot: '#cfd0d3', snow: '#eef4fb',
      studio: '#e3d6fb', theater: '#ffd0d5', builder: '#ffe7a8', myspot: '#ffd3ea', dollhouse: '#f6e3f0' };
    CT.mapSpots().forEach(function (sp) {
      var x = SX(sp.x), y = SY(sp.z);
      g.fillStyle = sp.open ? (FILL[sp.kind] || (CT.placeById(sp.id) && CT.placeById(sp.id).color) || '#e6ddca') : '#c9cacd';
      g.fillRect(x - h, y - h, 2 * h, 2 * h);
      g.strokeStyle = '#6e7078'; g.lineWidth = 2; g.strokeRect(x - h, y - h, 2 * h, 2 * h);
    });
    if (C.EDGE_W) { g.fillStyle = '#3d3f47'; g.font = 'bold 16px "Trebuchet MS", sans-serif'; g.textAlign = 'center'; g.fillText('West Block', SX(2 * STEP + STEP), SY(-C.EDGE) + 4 + 14); }
    if (CT.FOREST_PORTAL && CT.portalWorld && CT.placeById('forest') && CT.placeById('forest').open) {       // the one shared swirl
      var pw = CT.portalWorld();
      g.fillStyle = '#8b5cf6'; g.beginPath(); g.arc(SX(pw.x), SY(pw.z), 7, 0, 6.283); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 2; g.stroke();
    }
    for (var k in others) { var o = placeOf(others[k]); g.fillStyle = '#e75ea8'; g.strokeStyle = '#fff'; g.lineWidth = 2; g.beginPath(); g.arc(SX(o.x), SY(o.z), 9, 0, 6.283); g.fill(); g.stroke(); }
  }
  function drawLabels(me) {
    var box = $('mapLabels'); if (!box) return;
    var sq = CT.C.CELL * V.s, small = sq < 112, hide = sq < 46;
    CT.mapSpots().forEach(function (sp) {
      var el = labels[sp.id];
      if (!el) {
        el = labels[sp.id] = doc.createElement('button'); el.type = 'button'; el.className = 'mlab'; el.setAttribute('data-spot', sp.id);
        el.innerHTML = '<span class="mi"></span><span class="mn"></span>';
        box.appendChild(el);
      }
      el.firstChild.textContent = sp.icon;
      el.lastChild.textContent = small ? sp.short : sp.name;
      el.style.left = Math.round(SX(sp.x)) + 'px'; el.style.top = Math.round(SY(sp.z)) + 'px';
      el.style.maxWidth = Math.max(70, Math.round(sq - 6)) + 'px';
      el.classList.toggle('lot', sp.kind === 'lot');
      el.classList.toggle('small', small);
      el.classList.toggle('hidden', hide);
    });
    // her: a star and "You", on top of everything (inside a building: low on that building's square, under its name)
    if (!youTag) { youTag = doc.createElement('div'); youTag.className = 'myou'; youTag.innerHTML = '<span class="ms">\u2B50</span><span class="mt">You</span>'; box.appendChild(youTag); }
    if (me) {
      var m = placeOf(me), yx = SX(m.x), yy = SY(m.z), on = CT.mapSpotAt(m.x, m.z), lab = on && labels[on.id];
      if (lab && !hide) {        // never on top of a name: move just below it (or above it, at the bottom of the map)
        var lw = lab.offsetWidth || 90, lh = lab.offsetHeight || 50, lx = SX(on.x), ly = SY(on.z);
        if (Math.abs(yx - lx) < lw / 2 + 30 && Math.abs(yy - ly) < lh / 2 + 16) { yx = lx; yy = ly + lh / 2 + 17; if (yy > V.H - 16) yy = ly - lh / 2 - 17; }
      }
      youTag.style.left = Math.round(yx) + 'px'; youTag.style.top = Math.round(yy) + 'px';
    }
  }
  function redraw() { if (last.cv) CT.drawTownMap(last.cv, last.me, last.others); }   // the outside one (games.js may wrap it): hiders stay hidden
  function zoomAt(f, px, py) {
    var before = worldAt(px, py);
    V.s *= f; clampView();
    var after = worldAt(px, py);
    V.cx += before.x - after.x; V.cz += before.z - after.z; clampView();
    redraw();
  }
  function panBy(dx, dy) { V.cx += dx / V.s; V.cz -= dy / V.s; clampView(); redraw(); }   // move the picture by (dx, dy) screen pixels
  CT.mapView = function () { return { s: V.s, cx: V.cx, cz: V.cz, W: V.W, H: V.H, square: CT.C.CELL * V.s }; };
  CT.mapScreenOf = function (x, z) { return { x: SX(x), y: SY(z) }; };
  CT.mapZoom = function (f) { zoomAt(f, V.W / 2, V.H / 2); };
  CT.mapPan = panBy;

  // ---------- the map's own touch: drag, pinch, wheel, tap ----------
  function bindView() {
    var v = $('mapView'); if (!v || v.__mapBound) return; v.__mapBound = true;
    var pts = {}, gest = null;
    function rel(e) { var r = v.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }
    function two() { var k = Object.keys(pts); return k.length >= 2 ? [pts[k[0]], pts[k[1]]] : null; }
    v.addEventListener('pointerdown', function (e) {
      if (e.target.closest && e.target.closest('#mapAsk,.mapctl')) return;
      pts[e.pointerId] = rel(e);
      var t = two();
      if (t) gest = { pinch: Math.hypot(t[0].x - t[1].x, t[0].y - t[1].y) || 1, mid: { x: (t[0].x + t[1].x) / 2, y: (t[0].y + t[1].y) / 2 } };
      else { gest = { start: rel(e), moved: 0 }; dragged = false; }
    });
    v.addEventListener('pointermove', function (e) {
      if (!pts[e.pointerId] || !gest) return;
      var p = rel(e), q = pts[e.pointerId]; pts[e.pointerId] = p;
      var t = two();
      if (t) {
        var d = Math.hypot(t[0].x - t[1].x, t[0].y - t[1].y) || 1, mid = { x: (t[0].x + t[1].x) / 2, y: (t[0].y + t[1].y) / 2 };
        if (gest.pinch) { zoomAt(d / gest.pinch, mid.x, mid.y); panBy(mid.x - gest.mid.x, mid.y - gest.mid.y); }
        gest = { pinch: d, mid: mid }; dragged = true; return;
      }
      if (gest.pinch) return;
      gest.moved += Math.abs(p.x - q.x) + Math.abs(p.y - q.y);
      if (gest.moved > 8) dragged = true;
      if (dragged) panBy(p.x - q.x, p.y - q.y);
    });
    function end(e) { delete pts[e.pointerId]; if (!Object.keys(pts).length) gest = null; else if (gest && gest.pinch) gest = { start: null, moved: 99 }; }
    v.addEventListener('pointerup', end); v.addEventListener('pointercancel', end);
    v.addEventListener('wheel', function (e) { e.preventDefault(); var p = rel(e); zoomAt(Math.exp(-Math.max(-200, Math.min(200, e.deltaY)) * 0.0018), p.x, p.y); }, { passive: false });
    v.addEventListener('click', function (e) {
      if (e.target.closest && e.target.closest('#mapAsk,.mapctl')) return;
      if (dragged) { dragged = false; return; }
      var lab = e.target.closest && e.target.closest('.mlab'), sp = null;
      if (lab) sp = CT.mapSpot(lab.getAttribute('data-spot'));
      else { var p = rel(e), w = worldAt(p.x, p.y); sp = CT.mapSpotAt(w.x, w.z); }
      if (sp) askGo(sp);
    });
    $('mapZoomIn').addEventListener('click', function () { CT.mapZoom(1.4); });
    $('mapZoomOut').addEventListener('click', function () { CT.mapZoom(1 / 1.4); });
    $('mapMe').addEventListener('click', function () { if (!last.me) return; var m = placeOf(last.me); V.cx = m.x; V.cz = m.z; if (V.s * CT.C.CELL < 110) V.s = 118 / CT.C.CELL; clampView(); redraw(); });
    $('mapGoYes').addEventListener('click', function () { var sp = ask; closeAsk(); if (sp) goTo(sp); });
    $('mapGoNo').addEventListener('click', closeAsk);
  }
  function askGo(sp) {
    if (!sp.open) { if (O) O.toast(sp.name + ' is opening soon!'); return; }
    ask = sp;
    $('mapAskText').textContent = 'Go to ' + (/^(Your|My)\b/.test(sp.name) ? sp.name : 'the ' + sp.name) + '?';
    $('mapAskIcon').textContent = sp.icon;
    $('mapAsk').classList.remove('hidden');
  }
  function closeAsk() { ask = null; var a = $('mapAsk'); if (a) a.classList.add('hidden'); }
  CT.mapAskShown = function () { return ask ? ask.id : null; };

  // ---------- going there ----------
  var fading = false, lastTrip = null;
  CT.mapLastTrip = function () { return lastTrip; };
  function safeSpot(d, sp) {
    var w = O && O.world ? O.world() : null;
    if (!w || !CT.blocked || !CT.blocked(w, d.x, d.z, CT.C.RADIUS + 0.1)) return d;
    var ux = Math.sin(d.cam), uz = Math.cos(d.cam);               // step farther out of the front, a meter at a time
    for (var i = 1; i <= 6; i++) { var x = d.x + ux * i, z = d.z + uz * i; if (!CT.blocked(w, x, z, CT.C.RADIUS + 0.1)) return { x: x, z: z, yaw: d.yaw, cam: d.cam }; }
    void sp; return d;
  }
  function goTo(sp, sayAfter) {
    if (!O || !O.playing() || fading) return false;
    var why = CT.mapBusy() || (O.going && O.going() ? 'One moment...' : null);
    if (why) { O.closePanel(); O.toast(why); return false; }
    var d = safeSpot(sp.door(), sp);
    O.closePanel();
    fading = true;
    var f = $('tpFade'); if (f) f.classList.add('on');
    setTimeout(function () {
      fading = false;
      if (!O.playing()) { if (f) f.classList.remove('on'); return; }
      O.teleport(d.x, d.z, d.yaw, d.cam);
      lastTrip = { to: sp.id, x: d.x, z: d.z, at: Date.now() };
      O.emit({ type: 'map_go', to: sp.id });
      if (f) f.classList.remove('on');
      if (sayAfter) O.toast(sayAfter);                          // the place itself says hello when she arrives
    }, 220);
    return true;
  }
  CT.mapGo = function (id) { var sp = CT.mapSpot(id); return sp ? goTo(sp) : false; };

  // ---------- the Games menu ----------
  function drawTiles() {
    var a = $('gameTilesTown'), b = $('gameTilesOut'); if (!a || !b) return;
    a.innerHTML = ''; b.innerHTML = '';
    CT.GAME_TILES.forEach(function (t) {
      var info = CT.gameTileInfo(t), el = doc.createElement('button');
      el.type = 'button'; el.className = 'gtile' + (info.open ? '' : ' soon'); el.setAttribute('data-tile', t.id);
      el.innerHTML = '<span class="gi"></span><span class="gn"></span>' + (info.sub || !info.open ? '<span class="gs"></span>' : '');
      el.children[0].textContent = info.icon; el.children[1].textContent = info.name;
      if (el.children[2]) el.children[2].textContent = info.open ? info.sub : 'opening soon';
      (t.out || t.games ? b : a).appendChild(el);
    });
  }
  CT.gameTile = function (id) {
    var t = null; CT.GAME_TILES.forEach(function (x) { if (x.id === id) t = x; });
    if (!t || !O) return false;
    if (t.town) { var sp = CT.mapSpot(t.town); if (!sp || !sp.open) { O.toast('Opening soon!'); return false; } return goTo(sp, t.say); }
    if (t.games) { O.closePanel(); var gb = $('gamesBtn'); if (gb) gb.click(); else O.toast('Town games are not here yet.'); return true; }
    if (t.out) {
      var why = CT.mapBusy() || (O.going && O.going() ? 'One moment...' : null);
      if (why) { O.closePanel(); O.toast(why); return false; }
      var g = CT.gameTileGo(t); if (!g || !g.url) return false;
      O.closePanel();
      O.emit({ type: 'portal_go', to: t.to, url: g.url, from: 'games_menu' });
      O.go(g.url, g.how);
      return true;
    }
    return false;
  };

  // ---------- app.js hands over what the map needs ----------
  // o: playing(), paused(), openPanel(id), closePanel(), openWin(), teleport(x, z, yaw, camYaw), toast(t), go(url, how),
  //    going(), emit(e), world(), redrawMap() (draws with her and the others)
  CT.mapAttach = function (o) {
    O = o;
    bindView();
    var gp = $('gamesPanel');
    if (gp) gp.addEventListener('click', function (e) { var t = e.target.closest && e.target.closest('.gtile'); if (t) CT.gameTile(t.getAttribute('data-tile')); });
    var tick = null;
    CT.mapOpened = function () {
      closeAsk(); V.set = false;
      if (tick) clearInterval(tick);
      tick = setInterval(function () { if (O.openWin() !== 'mapPanel') { clearInterval(tick); tick = null; closeAsk(); return; } O.redrawMap(); }, 400);
    };
    CT.gamesOpened = function () { drawTiles(); };
    G.addEventListener('resize', function () { if (O.openWin() === 'mapPanel') O.redrawMap(); });
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = CT;
})(typeof globalThis !== 'undefined' ? globalThis : this);
