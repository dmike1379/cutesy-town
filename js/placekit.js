/* Cutesy Town - placekit.js (the small tool box the newer places share: Snow Place, Music School, and the ones after)
   What it holds:
     1. part helpers for a place's shape, written as you see her drawing (left is left); town.js mirrors x like the rest.
        CT.OPEN_SHAPES[id] = function (place) -> { parts, cols, front }: the shape a place uses once it is open
        (town.js asks for it first, so the grey shape stays as it was until the place opens).
     2. drawing coordinates -> world, and back (CT.kitWorld, CT.kitLocal), and a tiny seeded picker for daily spots.
     3. one list of "attach / every frame / reset" hooks, so app.js needs only 3 lines for all the new places
        (CT.placesAttach, CT.placesTick, CT.placesReset).
     4. on the page only: a town helper character with a name tag (CT.kitNpc) and the tablet's own English voice
        (CT.kitSpeak) for clues read aloud.
   No credits, no database. Sections 1-3 load in Node for the checks. */
(function (G) {
  'use strict';
  var CT = G.CT = G.CT || (typeof require === 'function' ? require('./core.js') : {});

  // ---------- 1. part helpers (the same part kinds town.js and render.js use) ----------
  var K = CT.KIT = {
    box: function (w, h, d, x, y, z, c, ry) { return { k: 'box', w: w, h: h, d: d, x: x, y: y, z: z, c: c || 'wall', ry: ry || 0 }; },
    prism: function (w, h, d, x, y, z, c) { return { k: 'prism', w: w, h: h, d: d, x: x, y: y, z: z, c: c || 'roof' }; },
    cone: function (h, db, dt, tess, x, y, z, c, ry) { return { k: 'cone', h: h, db: db, dt: dt || 0, tess: tess || 4, x: x, y: y, z: z, c: c || 'roof', ry: ry || 0 }; },
    cyl: function (h, d, tess, x, y, z, c, rx, rz) { return { k: 'cone', h: h, db: d, dt: d, tess: tess || 12, x: x, y: y, z: z, c: c || 'wall', rx: rx || 0, rz: rz || 0 }; },
    ball: function (d, x, y, z, c, sx, sy, sz) { return { k: 'ball', d: d, x: x, y: y, z: z, c: c || 'snow', sx: sx || 1, sy: sy || 1, sz: sz || 1 }; },
    win: function (w, h, x, y, z, ry) { return { k: 'win', w: w, h: h, x: x, y: y, z: z, ry: ry || 0 }; },
    round: function (d, x, y, z) { return { k: 'round', d: d, x: x, y: y, z: z }; },
    door: function (w, h, x, z, dbl, ry) { return { k: 'door', w: w, h: h, x: x, z: z, dbl: !!dbl, ry: ry || 0 }; },
    text: function (t, w, h, x, y, z, ry, big) { return { k: 'text', t: t, w: w, h: h, x: x, y: y, z: z, ry: ry || 0, big: !!big }; },
    // a pine tree: trunk and three stacked cones, with a snowy tip if asked
    pine: function (P, cols, x, z, s, snowy) {
      P.push(K.cyl(1.4 * s, 0.5 * s, 6, x, 0.7 * s, z, 'wood'));
      for (var i = 0; i < 3; i++) P.push(K.cone(2.2 * s, (3.4 - i * 0.9) * s, 0, 7, x, (1.2 + i * 1.3) * s, z, 'leaf'));
      if (snowy) P.push(K.cone(0.9 * s, 1.0 * s, 0, 7, x, 4.9 * s, z, 'snow'));
      if (cols) cols.push([x, z, 0.8 * s, 0.8 * s]);
    }
  };
  CT.OPEN_SHAPES = CT.OPEN_SHAPES || {};
  CT.OPEN_COLORS = CT.OPEN_COLORS || {};

  // ---------- 2. coordinates ----------
  // "drawing" coordinates: a place's own, as you see her drawing (x to the right when you face the front door from the
  // street, +z out of the front door). town.js mirrors x before drawing, so the world point is toWorld(place, -x, z).
  CT.kitWorld = function (placeId, dx, dz) { return CT.toWorld(CT.placeById(placeId), -dx, dz); };
  CT.kitLocal = function (placeId, x, z) {
    var p = CT.placeById(placeId), c = Math.cos(p.face), s = Math.sin(p.face), wx = x - p.x, wz = z - p.z;
    return { x: -(wx * c - wz * s), z: wx * s + wz * c };
  };
  // the yaw that looks from a place's front door out to the street
  CT.kitOutYaw = function (placeId) { return CT.placeById(placeId).face; };
  CT.kitWrap = function (a) { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };
  CT.kitNear = function (a, b, d) { var dx = a.x - b.x, dz = a.z - b.z; return dx * dx + dz * dz < d * d; };
  // n different picks from a list, the same for everybody on a day (day = the bank's server day), shuffled by salt
  CT.kitDailyPick = function (list, n, day, salt) {
    var s = ((day + 1) * 2654435761 + (salt || 0) * 97 + 12345) % 2147483647; if (s <= 0) s += 2147483646;
    function rnd() { s = (s * 16807) % 2147483647; return s / 2147483647; }
    var a = list.slice();
    for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(rnd() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; }
    return a.slice(0, n);
  };

  // ---------- 3. the hooks app.js calls (attach once the 3D view exists, every frame, and on leaving the town) ----------
  var hooks = { attach: [], tick: [], reset: [] };
  CT.kitOn = function (what, fn) { hooks[what].push(fn); };
  CT.placesAttach = function (opts, ctx) { hooks.attach.forEach(function (f) { try { f(opts, ctx); } catch (e) { if (G.console) console.warn('place attach: ' + (e && e.stack || e)); } }); };
  CT.placesTick = function (dt) { for (var i = 0; i < hooks.tick.length; i++) hooks.tick[i](dt); };
  CT.placesReset = function () { hooks.reset.forEach(function (f) { f(); }); };

  // ---------- 4. on the page: helper characters and the English voice ----------
  // A town helper: her own look, a yellow name tag, a shadow. room = the room id she stands in (null = outside).
  CT.kitNpc = function (R, look, name, room) {
    var B = G.BABYLON, scene = R.scene, C3 = B.Color3;
    var o = { av: G.EH.buildAvatar(scene, look), x: 0, z: 0, yaw: 0, emT: 0, room: room || null, on: true, speed: 0 };
    var blob = B.MeshBuilder.CreateDisc('blob', { radius: 0.55, tessellation: 14 }, scene);
    var bm = new B.StandardMaterial('kitblob', scene); bm.diffuseColor = new C3(0, 0, 0); bm.specularColor = new C3(0, 0, 0); bm.alpha = 0.22; bm.disableLighting = true;
    blob.rotation.x = Math.PI / 2; blob.material = bm; blob.isPickable = false;
    var tex = new B.DynamicTexture('kittag', { width: 512, height: 128 }, scene, false); tex.hasAlpha = true;
    var g = tex.getContext(); g.clearRect(0, 0, 512, 128);
    g.font = 'bold 50px "Trebuchet MS", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    var tw = Math.min(504, g.measureText(name).width + 40);
    g.fillStyle = 'rgba(40,30,60,0.6)'; g.fillRect((512 - tw) / 2, 20, tw, 76); g.fillStyle = '#ffe28a'; g.fillText(name, 256, 59); tex.update();
    var tm = new B.StandardMaterial('kittagm', scene);
    tm.diffuseTexture = tex; tm.emissiveColor = new C3(1, 1, 1); tm.disableLighting = true; tm.useAlphaFromDiffuseTexture = true; tm.backFaceCulling = false;
    var tag = B.MeshBuilder.CreatePlane('tag', { width: 3.2, height: 0.8 }, scene);
    tag.material = tm; tag.billboardMode = B.Mesh.BILLBOARDMODE_ALL; tag.isPickable = false; tag.renderingGroupId = 1;
    o.place = function (x, z, yaw) { o.x = x; o.z = z; if (yaw != null) o.yaw = yaw; };
    o.face = function (x, z) { o.yaw = Math.atan2(x - o.x, z - o.z); };
    o.wave = function () { o.emT = 2.4; };
    o.frame = function (dt) {
      var show = o.on && (o.room ? R.isInside() === o.room : !R.isInside());
      o.av.root.setEnabled(show); blob.setEnabled(show); tag.setEnabled(show);
      if (!show) return;
      o.av.root.position.set(o.x, 0, o.z); o.av.root.rotation.y = o.yaw;
      blob.position.set(o.x, 0.05, o.z); tag.position.set(o.x, 2.55, o.z);
      o.emT = Math.max(0, o.emT - dt);
      o.av.animate(dt, { speed: o.speed, emote: o.emT > 0 ? 'wave' : null, emoteT: o.emT });
    };
    o.meshes = function () { return o.av.root.getChildMeshes().concat([blob, tag]); };
    return o;
  };
  // read a line aloud with the tablet's own English voice (nothing happens if it has none, or speech is off)
  CT.kitSpeak = function (text) {
    try {
      var S = G.speechSynthesis; if (!S || !G.SpeechSynthesisUtterance || CT.kitQuiet) return false;
      var vs = S.getVoices().filter(function (v) { return /^en/i.test(v.lang); });
      var v = vs.filter(function (x) { return /en[-_]US/i.test(x.lang) && x.localService; })[0] || vs.filter(function (x) { return x.localService; })[0] || vs[0];
      S.cancel();
      var u = new G.SpeechSynthesisUtterance(String(text).replace(/[\u{1F300}-\u{1FAFF}\u2600-\u27BF]/gu, ''));
      if (v) { u.voice = v; u.lang = v.lang; } else u.lang = 'en-US';
      u.rate = 0.9; S.speak(u);
      return true;
    } catch (e) { return false; }
  };
  // a small round button on the town screen (no typing): returns the element; tap calls fn
  CT.kitChip = function (id, text, fn) {
    if (typeof document === 'undefined') return null;
    var el = document.getElementById(id);
    if (!el) {
      el = document.createElement('button'); el.id = id; el.className = 'kitchip hidden'; el.type = 'button';
      el.addEventListener('click', function (ev) { ev.preventDefault(); ev.stopPropagation(); fn(); });
      el.addEventListener('pointerdown', function (ev) { ev.stopPropagation(); });
      var hud = document.getElementById('hud'); (hud || document.body).appendChild(el);
    }
    el.textContent = text;
    return el;
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = CT;
})(typeof globalThis !== 'undefined' ? globalThis : this);
