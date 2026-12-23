/* Cutesy Town - render.js
   Babylon.js scene. Draws the town from town.js data, the characters (avatar.js), name tags and the camera.
   Never changes the game; the page tells it where everybody is. Light on purpose (tablet speed, plan Risk-1):
   no fog, no glow, no real shadows (a soft dark spot under each character instead), one mesh per place. */
(function (G) {
  'use strict';
  var CT = G.CT = G.CT || {};
  var EH = G.EH;

  function rgb(h) {
    var n = parseInt(String(h || '#888888').replace('#', ''), 16);
    return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
  }

  CT.createRenderer = function (canvas, opts) {
    opts = opts || {};
    var B = BABYLON, V3 = B.Vector3, C3 = B.Color3, C4 = B.Color4;
    var C = CT.C, mobile = !!opts.mobile;
    var engine = new B.Engine(canvas, true, { stencil: true, preserveDrawingBuffer: !!opts.keepPixels, powerPreference: 'high-performance' }, false);
    var dpr = G.devicePixelRatio || 1;
    engine.setHardwareScalingLevel(mobile ? Math.max(1, 1 / Math.min(dpr, 1.5)) : 1 / Math.min(dpr, 1.5));
    var scene = new B.Scene(engine);
    scene.skipPointerMovePicking = true;
    if (scene.detachControl) scene.detachControl();
    scene.clearColor = new C4(0.72, 0.84, 0.95, 1);
    scene.ambientColor = new C3(0, 0, 0);

    var camera = new B.UniversalCamera('cam', new V3(0, 6, 20), scene);
    camera.inputs.clear();
    camera.minZ = 0.1; camera.maxZ = 500; camera.fov = 0.95;
    var camPos = new V3(0, 8, 22), camLook = new V3(0, 1, 0);

    var hemi = new B.HemisphericLight('hemi', new V3(0.2, 1, 0.1), scene);
    hemi.intensity = 0.78; hemi.diffuse = new C3(1, 0.98, 0.95); hemi.groundColor = new C3(0.42, 0.42, 0.46); hemi.specular = new C3(0, 0, 0);
    var sun = new B.DirectionalLight('sun', new V3(-0.45, -1, -0.35), scene);
    sun.intensity = 0.55; sun.specular = new C3(0.05, 0.05, 0.05);

    var mat = new B.StandardMaterial('vc', scene);
    mat.diffuseColor = new C3(1, 1, 1); mat.specularColor = new C3(0.03, 0.03, 0.03);
    mat.freeze();

    // ---------- mesh helpers (from the forest game's render.js) ----------
    var seedN = 7;
    function rnd() { seedN = (seedN * 16807) % 2147483647; return seedN / 2147483647; }
    function paint(mesh, col, jit) {
      var n = mesh.getTotalVertices(), cols = new Float32Array(n * 4);
      jit = jit == null ? 0.035 : jit;
      for (var i = 0; i < n; i += 3) {
        var j = 1 + (rnd() - 0.5) * 2 * jit;
        for (var k = 0; k < 3 && i + k < n; k++) {
          cols[(i + k) * 4] = Math.min(1, col[0] * j); cols[(i + k) * 4 + 1] = Math.min(1, col[1] * j);
          cols[(i + k) * 4 + 2] = Math.min(1, col[2] * j); cols[(i + k) * 4 + 3] = 1;
        }
      }
      mesh.setVerticesData(B.VertexBuffer.ColorKind, cols);
    }
    function finish(m, col, pos, rot, scl, jit) {
      if (scl) m.scaling = new V3(scl[0], scl[1], scl[2]);
      if (rot) m.rotation = new V3(rot[0], rot[1], rot[2]);
      if (pos) m.position = new V3(pos[0], pos[1], pos[2]);
      m.bakeCurrentTransformIntoVertices();
      m.convertToFlatShadedMesh();
      paint(m, col, jit);
      return m;
    }
    function prim(kind, o, col, pos, rot, scl, jit) { return finish(B.MeshBuilder[kind]('p', o, scene), col, pos, rot, scl, jit); }
    function merge(parts, name) {
      parts = parts.filter(Boolean);
      var m = B.Mesh.MergeMeshes(parts, true, true, undefined, false, false);
      m.name = name; m.material = mat; m.isPickable = false;
      return m;
    }
    // a triangle prism: the triangle faces the front (+z), like her pointy roofs; also tents
    function prismMesh(w, h, d, col, pos) {
      var hw = w / 2, hd = d / 2;
      var P = [-hw, 0, hd, hw, 0, hd, 0, h, hd, -hw, 0, -hd, hw, 0, -hd, 0, h, -hd];
      var I = [0, 1, 2, 5, 4, 3, 0, 2, 5, 0, 5, 3, 1, 4, 5, 1, 5, 2, 0, 3, 4, 0, 4, 1];
      var m = new B.Mesh('prism', scene), vd = new B.VertexData();
      vd.positions = P; vd.indices = I; var N = []; B.VertexData.ComputeNormals(P, I, N); vd.normals = N; vd.uvs = [0, 0, 1, 0, 0.5, 1, 0, 0, 1, 0, 0.5, 1];
      vd.applyToMesh(m, true);
      return finish(m, col, pos);
    }

    // ---------- text on a sign ----------
    var texts = [];
    function textPlane(t, w, h, big, bg, fg) {
      var W = 512, H = Math.max(64, Math.round(512 * h / w));
      var tex = new B.DynamicTexture('txt', { width: W, height: H }, scene, true);
      var ctx = tex.getContext();
      ctx.fillStyle = bg || '#efefe9'; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = fg || '#4a4c55'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      var lines = String(t).split('\n'), fs = Math.floor(H / (lines.length + 0.6) * (big ? 0.95 : 0.8));
      ctx.font = 'bold ' + fs + 'px "Trebuchet MS", sans-serif';
      while (fs > 10 && lines.some(function (l) { return ctx.measureText(l).width > W * 0.92; })) { fs -= 2; ctx.font = 'bold ' + fs + 'px "Trebuchet MS", sans-serif'; }
      lines.forEach(function (l, i) { ctx.fillText(l, W / 2, H * (i + 0.5 + 0.3 * 0) / lines.length + (lines.length > 1 ? (i === 0 ? H * 0.04 : -H * 0.02) : 0)); });
      tex.update(); tex.hasAlpha = false;
      var m = new B.StandardMaterial('txtm', scene);
      m.diffuseTexture = tex; m.emissiveColor = new C3(0.55, 0.55, 0.55); m.specularColor = new C3(0, 0, 0);
      var p = B.MeshBuilder.CreatePlane('txtp', { width: w, height: h }, scene);
      p.material = m; p.isPickable = false;
      texts.push(p);
      return p;
    }

    // ---------- the parts list -> meshes ----------
    var GREY = CT.GREY, PAL = GREY;
    function colOf(c) { return rgb(PAL[c] || GREY[c] || c || PAL.wall); }
    // her coin as a texture (bank.js draws it)
    var coinTex = null;
    function coinMat() {
      if (coinTex) return coinTex.mat;
      var t = new B.DynamicTexture('coin', { width: 256, height: 256 }, scene, true);
      CT.drawCoin(t.getContext(), 256); t.update(); t.hasAlpha = true;
      var m = new B.StandardMaterial('coinm', scene);
      m.diffuseTexture = t; m.useAlphaFromDiffuseTexture = true; m.emissiveColor = new C3(0.45, 0.4, 0.2); m.specularColor = new C3(0, 0, 0); m.backFaceCulling = false;
      coinTex = { tex: t, mat: m };
      return m;
    }
    var spinners = [];
    function buildParts(parts, root, pal) {
      var list = [], extra = [];
      PAL = pal || GREY;
      parts.forEach(function (q) {
        var c = colOf(q.c);
        switch (q.k) {
          case 'box': list.push(prim('CreateBox', { width: q.w, height: q.h, depth: q.d }, c, [q.x, q.y, q.z], [0, q.ry || 0, 0])); break;
          case 'prism': list.push(prismMesh(q.w, q.h, q.d, c, [q.x, q.y, q.z])); break;
          case 'tent': list.push(prismMesh(q.w, q.h, q.d, colOf(q.c || 'roof'), [q.x, 0, q.z]), prim('CreateBox', { width: q.w * 0.36, height: q.h * 0.55, depth: 0.05 }, colOf('dark'), [q.x, q.h * 0.27, q.z + q.d / 2 + 0.01])); break;
          case 'cone':
            var ctr = q.ctr || q.rx || q.rz || q.dt === q.db;
            list.push(prim('CreateCylinder', { height: q.h, diameterTop: q.dt, diameterBottom: q.db, tessellation: q.tess }, c,
              [q.x, ctr ? q.y : q.y + q.h / 2, q.z], [q.rx || 0, q.ry || 0, q.rz || 0])); break;
          case 'ball': list.push(prim('CreateIcoSphere', { radius: q.d / 2, subdivisions: q.d > 6 ? 3 : 2 }, c, [q.x, q.y, q.z], null, [q.sx, q.sy, q.sz], 0.02)); break;
          case 'ring': list.push(prim('CreateTorus', { diameter: q.d, thickness: q.t, tessellation: 32 }, colOf('trim'), [q.x, q.y, q.z])); break;
          case 'win':
            list.push(prim('CreateBox', { width: q.w + 0.3, height: q.h + 0.3, depth: 0.12 }, colOf('trim'), [q.x, q.y, q.z]));
            list.push(prim('CreateBox', { width: q.w, height: q.h, depth: 0.14 }, colOf('dark'), [q.x, q.y, q.z + 0.02]));
            list.push(prim('CreateBox', { width: 0.12, height: q.h, depth: 0.18 }, colOf('trim'), [q.x, q.y, q.z + 0.03]));     // the crossed lines
            list.push(prim('CreateBox', { width: q.w, height: 0.12, depth: 0.18 }, colOf('trim'), [q.x, q.y, q.z + 0.03]));
            break;
          case 'round':
            list.push(prim('CreateCylinder', { height: 0.12, diameter: q.d + 0.3, tessellation: 18 }, colOf('trim'), [q.x, q.y, q.z], [Math.PI / 2, 0, 0]));
            list.push(prim('CreateCylinder', { height: 0.14, diameter: q.d, tessellation: 18 }, colOf('dark'), [q.x, q.y, q.z + 0.02], [Math.PI / 2, 0, 0]));
            list.push(prim('CreateBox', { width: 0.12, height: q.d, depth: 0.18 }, colOf('trim'), [q.x, q.y, q.z + 0.03]));
            list.push(prim('CreateBox', { width: q.d, height: 0.12, depth: 0.18 }, colOf('trim'), [q.x, q.y, q.z + 0.03]));
            break;
          case 'tri':
            list.push(prim('CreateCylinder', { height: 0.1, diameter: q.s, tessellation: 3 }, colOf('dark'), [q.x, q.y, q.z], [Math.PI / 2, 0, Math.PI / 2]));
            break;
          case 'door':
            list.push(prim('CreateBox', { width: q.w + 0.25, height: q.h + 0.15, depth: 0.12 }, colOf('trim'), [q.x, (q.h + 0.15) / 2, q.z]));
            list.push(prim('CreateBox', { width: q.w, height: q.h, depth: 0.16 }, colOf('door'), [q.x, q.h / 2, q.z + 0.02]));
            if (q.dbl) {
              list.push(prim('CreateBox', { width: 0.07, height: q.h, depth: 0.2 }, colOf('dark'), [q.x, q.h / 2, q.z + 0.03]));
              list.push(prim('CreateIcoSphere', { radius: 0.09, subdivisions: 1 }, colOf('trim'), [q.x - 0.25, q.h * 0.45, q.z + 0.14]));
              list.push(prim('CreateIcoSphere', { radius: 0.09, subdivisions: 1 }, colOf('trim'), [q.x + 0.25, q.h * 0.45, q.z + 0.14]));
            } else list.push(prim('CreateIcoSphere', { radius: 0.1, subdivisions: 1 }, colOf('trim'), [q.x + q.w * 0.32, q.h * 0.45, q.z + 0.14]));
            break;
          case 'clock':
            list.push(prim('CreateCylinder', { height: 0.2, diameter: q.d + 0.4, tessellation: 24 }, colOf('roof'), [q.x, q.y, q.z], [Math.PI / 2, 0, 0]));
            list.push(prim('CreateCylinder', { height: 0.22, diameter: q.d, tessellation: 24 }, colOf('sign'), [q.x, q.y, q.z + 0.02], [Math.PI / 2, 0, 0]));
            list.push(prim('CreateBox', { width: 0.12, height: q.d * 0.36, depth: 0.1 }, colOf('dark'), [q.x, q.y + q.d * 0.16, q.z + 0.16]));
            list.push(prim('CreateBox', { width: q.d * 0.28, height: 0.12, depth: 0.1 }, colOf('dark'), [q.x + q.d * 0.12, q.y, q.z + 0.16]));
            for (var h = 0; h < 12; h++) { var a = h / 12 * 6.283; list.push(prim('CreateBox', { width: 0.1, height: 0.1, depth: 0.06 }, colOf('dark'), [q.x + Math.sin(a) * q.d * 0.4, q.y + Math.cos(a) * q.d * 0.4, q.z + 0.14])); }
            break;
          case 'wallIn':   // a wall seen only from inside the room (its back is see-through, so the camera can look in)
            var wp = B.MeshBuilder.CreatePlane('w', { width: q.w, height: q.h }, scene);
            list.push(finish(wp, c, [q.x, q.y != null ? q.y : q.h / 2, q.z], [0, q.ry || 0, 0], null, 0.015));
            break;
          case 'coin':
            var cd = B.MeshBuilder.CreateDisc('coin', { radius: q.d / 2, tessellation: 28 }, scene);
            cd.material = coinMat(); cd.position.set(q.x, q.y, q.z); cd.isPickable = false; extra.push(cd); spinners.push(cd);
            break;
          case 'text':
            var tp = textPlane(q.t, q.w, q.h, q.big);
            tp.rotation.y = Math.PI + (q.ry || 0); tp.position.set(q.x, q.y, q.z + 0.1); extra.push(tp);
            break;
          case 'board':
            list.push(prim('CreateBox', { width: 3.6, height: 1.7, depth: 0.16 }, colOf('roof'), [q.x, q.y, q.z]));
            var f1 = textPlane(q.t1 + '\n' + q.t2, 3.3, 1.45, false, '#fff7e0', '#5a4a3a');
            f1.rotation.y = Math.PI; f1.position.set(q.x, q.y, q.z + 0.09); extra.push(f1);
            var f2 = textPlane(q.t1 + '\n' + q.t2, 3.3, 1.45, false, '#fff7e0', '#5a4a3a');
            f2.position.set(q.x, q.y, q.z - 0.09); extra.push(f2);
            break;
        }
      });
      var m = merge(list, root.name + '_m');
      m.parent = root;
      extra.forEach(function (e) { e.parent = root; });
      PAL = GREY;
      return m;
    }

    // ---------- the ground: grass, 9 squares, streets ----------
    var gParts = [];
    gParts.push(prim('CreateGround', { width: 2 * C.EDGE + 60, height: 2 * C.EDGE + 60, subdivisions: 1 }, [0.62, 0.78, 0.55], null, null, null, 0));
    var half = C.STEP / 2;
    [-half, half].forEach(function (s) {
      gParts.push(prim('CreateBox', { width: 2 * C.EDGE, height: 0.04, depth: 10 }, [0.56, 0.57, 0.6], [0, 0.02, s], null, null, 0.01));
      gParts.push(prim('CreateBox', { width: 10, height: 0.04, depth: 2 * C.EDGE }, [0.56, 0.57, 0.6], [s, 0.021, 0], null, null, 0.01));
    });
    for (var col = 0; col < 3; col++) for (var row = 0; row < 3; row++) {
      var cx = (col - 1) * C.STEP, cz = (row - 1) * C.STEP, center = col === 1 && row === 1;
      gParts.push(prim('CreateBox', { width: C.CELL, height: 0.03, depth: C.CELL }, center ? [0.83, 0.8, 0.74] : [0.69, 0.7, 0.71], [cx, 0.015, cz], null, null, 0.01));
    }
    var ground = merge(gParts, 'ground');
    ground.freezeWorldMatrix();

    // ---------- the 8 places and the gazebo ----------
    var placeRoots = {};
    CT.PLACES.forEach(function (p) {
      var root = new B.TransformNode('place_' + p.id, scene);
      root.position.set(p.x, 0, p.z); root.rotation.y = p.face;
      buildParts(CT.shapeOf(p).parts, root, p.open && CT.OPEN_COLORS && CT.OPEN_COLORS[p.id]);   // open places in her colors
      placeRoots[p.id] = root;
    });
    var gz = new B.TransformNode('gazebo', scene);
    buildParts(CT.gazebo().parts, gz);
    // ---------- inside rooms (the Bank, night 2; the Airport, night 3): each drawn only while you are in it ----------
    var bankRoom = CT.ROOMS && CT.ROOMS.bank, roomRoots = {};
    Object.keys(CT.ROOMS || {}).forEach(function (rk) {
      var rr = CT.ROOMS[rk], rt = new B.TransformNode('room_' + rk, scene);
      rt.position.set(rr.cx, 0, rr.cz);
      buildParts(rr.parts ? rr.parts() : CT.bankRoomParts(), rt, rr.colors || CT.ROOM_COLORS);
      roomRoots[rr.id] = rt;
    });
    scene.meshes.forEach(function (m) { if (m !== ground && spinners.indexOf(m) < 0) { m.computeWorldMatrix(true); m.freezeWorldMatrix(); } });
    Object.keys(roomRoots).forEach(function (k) { roomRoots[k].setEnabled(false); });
    var townNodes = [ground, gz].concat(Object.keys(placeRoots).map(function (k) { return placeRoots[k]; }));

    // ---------- the Forest portal (forest.js): a green, leafy ring with a purple swirl that turns ----------
    // Built after the freeze above, so the swirl can turn. Its root is the Forest's, so it hides when you go inside a room.
    var swirls = [], portalNode = null;
    (function () {
      var fp = CT.placeById('forest');
      if (!fp || !fp.open || !CT.drawSwirl) return;
      var mk = CT.shapeOf(fp).parts.filter(function (q) { return q.k === 'portal'; })[0];
      if (!mk) return;
      portalNode = new B.TransformNode('portal', scene);
      portalNode.parent = placeRoots.forest; portalNode.position.set(mk.x, 0, mk.z);
      var R2 = mk.d / 2, cy = mk.y, fr = [];
      fr.push(prim('CreateTorus', { diameter: mk.d, thickness: 0.36, tessellation: 30 }, rgb('#3cb44b'), [0, cy, 0], [Math.PI / 2, 0, 0]));
      for (var i = 0; i < 16; i++) {     // leaves all around the ring, a few purple flowers between them
        var a = i / 16 * 6.2832, lx = Math.cos(a) * R2, ly = cy + Math.sin(a) * R2;
        var col = i % 4 === 1 ? '#b57ae8' : (i % 2 ? '#2f9a3e' : '#6fd36a');
        fr.push(prim('CreateIcoSphere', { radius: i % 4 === 1 ? 0.2 : 0.32, subdivisions: 1 }, rgb(col), [lx, ly, 0.05], [0, 0, a], i % 4 === 1 ? null : [1.5, 0.7, 0.6], 0.05));
      }
      fr.push(prim('CreateCylinder', { height: 0.5, diameter: 0.9, tessellation: 8 }, rgb('#8a5a35'), [-R2 + 0.1, 0.25, 0]));
      fr.push(prim('CreateCylinder', { height: 0.5, diameter: 0.9, tessellation: 8 }, rgb('#8a5a35'), [R2 - 0.1, 0.25, 0]));
      var frame = merge(fr, 'portal_frame'); frame.parent = portalNode;
      var tex = new B.DynamicTexture('swirlt', { width: 256, height: 256 }, scene, true);
      CT.drawSwirl(tex.getContext(), 256); tex.update(); tex.hasAlpha = true;
      var sm = new B.StandardMaterial('swirlm', scene);
      sm.diffuseTexture = tex; sm.useAlphaFromDiffuseTexture = true; sm.emissiveColor = new C3(1, 1, 1); sm.disableLighting = true; sm.backFaceCulling = false; sm.specularColor = new C3(0, 0, 0);
      [0, 1].forEach(function (k) {      // two discs turning opposite ways, so it goes around and around
        var d = B.MeshBuilder.CreateDisc('swirl' + k, { radius: R2 - 0.12, tessellation: 40 }, scene);
        d.material = sm; d.isPickable = false; d.parent = portalNode; d.position.set(0, cy, k ? 0.03 : -0.03);
        if (k) d.visibility = 0.55;
        swirls.push({ m: d, sp: k ? -0.9 : 1.6 });
      });
    })();

    // ---------- characters ----------
    var blobMat = new B.StandardMaterial('blob', scene);
    blobMat.diffuseColor = new C3(0, 0, 0); blobMat.specularColor = new C3(0, 0, 0); blobMat.alpha = 0.22; blobMat.disableLighting = true;
    function blob() {
      var b = B.MeshBuilder.CreateDisc('blob', { radius: 0.55, tessellation: 14 }, scene);
      b.rotation.x = Math.PI / 2; b.material = blobMat; b.isPickable = false;
      return b;
    }
    function nameTag(o, text, color) {
      var key = text + '|' + color;
      if (o.tagKey === key) return;
      o.tagKey = key;
      var ctx = o.tex.getContext(), W = 512, H = 128;
      ctx.clearRect(0, 0, W, H);
      ctx.font = 'bold 50px "Trebuchet MS", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      var tw = Math.min(W - 8, ctx.measureText(text).width + 40);
      ctx.fillStyle = 'rgba(40,30,60,0.6)';
      ctx.fillRect((W - tw) / 2, 20, tw, 76);
      ctx.fillStyle = color; ctx.fillText(text, W / 2, 59);
      o.tex.update();
    }
    function makeChar(look, nick) {
      var o = { av: EH.buildAvatar(scene, look, { material: mat }), blob: blob(), look: JSON.stringify(look), x: 0, z: 0, yaw: 0, emT: 0 };
      if (nick !== null) {
        o.tex = new B.DynamicTexture('tagt', { width: 512, height: 128 }, scene, false); o.tex.hasAlpha = true;
        var m = new B.StandardMaterial('tagm', scene);
        m.diffuseTexture = o.tex; m.emissiveColor = new C3(1, 1, 1); m.disableLighting = true; m.useAlphaFromDiffuseTexture = true; m.backFaceCulling = false;
        o.tag = B.MeshBuilder.CreatePlane('tag', { width: 3.2, height: 0.8 }, scene);
        o.tag.material = m; o.tag.billboardMode = B.Mesh.BILLBOARDMODE_ALL; o.tag.isPickable = false; o.tag.renderingGroupId = 1;
        o.tagMat = m;
        nameTag(o, nick, '#ffffff');
      }
      return o;
    }
    function dropChar(o) { if (!o) return; o.av.dispose(); o.blob.dispose(); if (o.tag) { o.tag.dispose(); o.tagMat.dispose(); o.tex.dispose(); } }

    var me = null, others = {}, inside = false;

    // ---------- the town's own people (night 2): the helper, Mrs. Maple, the robber, Pip; and the dropped letters ----------
    var NPC_LOOKS = {
      tock: { skin: '#f6caa0', eyes: 'happy', eyeColor: '#5a3a22', facePaint: 'none', hair: 'short', hairColor: '#8a5a2b', hat: 'cap', hatColor: '#3b82f6',
        outfit: 'vest', outfitColor: '#1f6f4a', pantsColor: '#2e3a52', backpack: 'none', packColor: '#5cb85c', scarf: 'none', scarfColor: '#f2c12e', boots: 'sneakers', bootsColor: '#2b2b2b', glasses: 'round', emote: 'wave' },
      maple: { skin: '#ffe0c7', eyes: 'happy', eyeColor: '#3b82f6', facePaint: 'blush', hair: 'bun', hairColor: '#e8e3d8', hat: 'none', hatColor: '#e75ea8',
        outfit: 'tunic', outfitColor: '#8b5cf6', pantsColor: '#5a5a5a', backpack: 'none', packColor: '#5cb85c', scarf: 'scarf', scarfColor: '#e75ea8', boots: 'fuzzy', bootsColor: '#e75ea8', glasses: 'round', emote: 'wave' },
      robber: { skin: '#e8b58b', eyes: 'wink', eyeColor: '#5a3a22', facePaint: 'none', hair: 'none', hairColor: '#2a1a10', hat: 'beanie', hatColor: '#2b2b2b',
        outfit: 'flannel', outfitColor: '#f4f1e8', pantsColor: '#2b2b2b', backpack: 'satchel', packColor: '#c9a46a', scarf: 'none', scarfColor: '#f2c12e', boots: 'sneakers', bootsColor: '#2b2b2b', glasses: 'shades', emote: 'wave' },
      pip: { skin: '#b57a4e', eyes: 'sparkle', eyeColor: '#5a3a22', facePaint: 'freckles', hair: 'curly', hairColor: '#2a1a10', hat: 'none', hatColor: '#e75ea8',
        outfit: 'overalls', outfitColor: '#f2c12e', pantsColor: '#3b82f6', backpack: 'none', packColor: '#5cb85c', scarf: 'none', scarfColor: '#f2c12e', boots: 'sneakers', bootsColor: '#e75ea8', glasses: 'none', emote: 'wave' },
      // night 3, the Airport (looks are Claude's picks; she can pick Min-ji's look and name)
      skye: { skin: '#d39a6a', eyes: 'happy', eyeColor: '#5a3a22', facePaint: 'none', hair: 'bun', hairColor: '#2a1a10', hat: 'cap', hatColor: '#3b82f6',
        outfit: 'vest', outfitColor: '#3b82f6', pantsColor: '#2e3a52', backpack: 'none', packColor: '#5cb85c', scarf: 'scarf', scarfColor: '#f2c12e', boots: 'sneakers', bootsColor: '#2b2b2b', glasses: 'none', emote: 'wave' },
      bramble: { skin: '#f6caa0', eyes: 'sleepy', eyeColor: '#5a3a22', facePaint: 'none', hair: 'short', hairColor: '#8a5a2b', hat: 'none', hatColor: '#3b82f6',
        outfit: 'flannel', outfitColor: '#2bb3a3', pantsColor: '#5a5a5a', backpack: 'none', packColor: '#5cb85c', scarf: 'none', scarfColor: '#f2c12e', boots: 'hiking', bootsColor: '#5a3a22', glasses: 'round', emote: 'wave' },
      minji: { skin: '#f6caa0', eyes: 'sparkle', eyeColor: '#2b2b2b', facePaint: 'blush', hair: 'long', hairColor: '#2a1a10', hat: 'none', hatColor: '#e75ea8',
        outfit: 'raincoat', outfitColor: '#e75ea8', pantsColor: '#2e3a52', backpack: 'daypack', packColor: '#f2c12e', scarf: 'none', scarfColor: '#f2c12e', boots: 'sneakers', bootsColor: '#f4f1e8', glasses: 'none', emote: 'wave' },
      tully: { skin: '#e8b58b', eyes: 'big', eyeColor: '#3f9d5a', facePaint: 'freckles', hair: 'short', hairColor: '#c98b3c', hat: 'beanie', hatColor: '#d9534f',
        outfit: 'parka', outfitColor: '#5cb85c', pantsColor: '#2e3a52', backpack: 'acorn', packColor: '#6b4a2e', scarf: 'none', scarfColor: '#f2c12e', boots: 'rain', bootsColor: '#f2c12e', glasses: 'none', emote: 'wave' },
      ruby: { skin: '#8d5a36', eyes: 'happy', eyeColor: '#5a3a22', facePaint: 'none', hair: 'ponytail', hairColor: '#2a1a10', hat: 'cap', hatColor: '#2e3a52',
        outfit: 'vest', outfitColor: '#2e3a52', pantsColor: '#2e3a52', backpack: 'none', packColor: '#5cb85c', scarf: 'scarf', scarfColor: '#f7c928', boots: 'sneakers', bootsColor: '#2b2b2b', glasses: 'shades', emote: 'wave' }
    };
    // which room each of the town's people stands in (null = outside, in town)
    var NPC_ROOM = { tock: 'bank_in', maple: 'bank_in', robber: 'bank_in', pip: null, skye: 'airport_in', bramble: 'airport_in', minji: 'airport_in', tully: 'airport_in', ruby: null };
    var npcs = {}, letterMeshes = [];
    function makeNpc(id, x, z, yaw, small) {
      var o = { av: EH.buildAvatar(scene, NPC_LOOKS[id], { material: mat, stripe: id === 'robber' ? '#2b2b2b' : null }), blob: blob(), x: x, z: z, yaw: yaw, emT: 0, low: false, on: true };
      if (small) o.av.root.scaling.set(0.8, 0.8, 0.8);
      if (id !== 'robber') {
        o.tex = new B.DynamicTexture('tagt', { width: 512, height: 128 }, scene, false); o.tex.hasAlpha = true;
        var m = new B.StandardMaterial('tagm', scene);
        m.diffuseTexture = o.tex; m.emissiveColor = new C3(1, 1, 1); m.disableLighting = true; m.useAlphaFromDiffuseTexture = true; m.backFaceCulling = false;
        o.tag = B.MeshBuilder.CreatePlane('tag', { width: 3.2, height: 0.8 }, scene);
        o.tag.material = m; o.tag.billboardMode = B.Mesh.BILLBOARDMODE_ALL; o.tag.isPickable = false; o.tag.renderingGroupId = 1; o.tagMat = m;
        nameTag(o, CT.NPC_NAMES[id], '#ffe28a');
      }
      npcs[id] = o;
      return o;
    }
    if (bankRoom) {
      var Rr = bankRoom;
      makeNpc('tock', Rr.cx + Rr.helper.x, Rr.cz + Rr.helper.z, Rr.helper.yaw);
      makeNpc('maple', Rr.cx + Rr.maple.x, Rr.cz + Rr.maple.z, Math.atan2(-Rr.maple.x, 5 - Rr.maple.z));
      makeNpc('robber', Rr.cx, Rr.cz, 0);
      makeNpc('pip', CT.PIP.x, CT.PIP.z, Math.atan2(-CT.PIP.x, 10 - CT.PIP.z), true);
      Rr.letters.forEach(function (l, i) {
        var env = prim('CreateBox', { width: 0.62, height: 0.05, depth: 0.44 }, [1, 1, 1], [0, 0.04, 0], null, null, 0);
        var seal = prim('CreateBox', { width: 0.16, height: 0.06, depth: 0.16 }, [0.91, 0.37, 0.66], [0, 0.07, 0], null, null, 0);
        var lm = merge([env, seal], 'letter' + i);
        lm.position.set(Rr.cx + l.x, 0, Rr.cz + l.z); lm.rotation.y = i * 1.1;
        lm.setEnabled(false);
        letterMeshes.push(lm);
      });
    }
    var airRoom = CT.ROOMS && CT.ROOMS.airport, suitcaseMesh = null, bagMeshes = [], bagKey = '', starMat = null;
    if (airRoom) {
      var Ar = airRoom;
      makeNpc('skye', Ar.cx + Ar.helper.x, Ar.cz + Ar.helper.z, 0);
      makeNpc('bramble', Ar.cx + Ar.owner.x, Ar.cz + Ar.owner.z, Math.atan2(-Ar.owner.x, -Ar.owner.z));
      makeNpc('minji', Ar.cx + Ar.girl.x, Ar.cz + Ar.girl.z, Math.atan2(10 - Ar.girl.x, 0 - Ar.girl.z));
      makeNpc('tully', Ar.cx + Ar.kid.x, Ar.cz + Ar.kid.z, Math.PI, true);
      makeNpc('ruby', CT.PIP.x, CT.PIP.z, Math.atan2(-CT.PIP.x, 10 - CT.PIP.z));
      npcs.ruby.on = false;
      // the black suitcase (with a handle and a little tag)
      var sb = prim('CreateBox', { width: 0.75, height: 1.0, depth: 0.38 }, [0.08, 0.08, 0.09], [0, 0.55, 0], null, null, 0.02);
      var sh = prim('CreateBox', { width: 0.36, height: 0.12, depth: 0.08 }, [0.25, 0.25, 0.27], [0, 1.12, 0], null, null, 0);
      var sw1 = prim('CreateCylinder', { height: 0.06, diameter: 0.12, tessellation: 8 }, [0.2, 0.2, 0.2], [-0.25, 0.04, 0], [0, 0, Math.PI / 2], null, 0);
      var sw2 = prim('CreateCylinder', { height: 0.06, diameter: 0.12, tessellation: 8 }, [0.2, 0.2, 0.2], [0.25, 0.04, 0], [0, 0, Math.PI / 2], null, 0);
      suitcaseMesh = merge([sb, sh, sw1, sw2], 'suitcase');
      suitcaseMesh.setEnabled(false);
    }
    function starMaterial() {
      if (starMat) return starMat;
      var t = new B.DynamicTexture('starT', { width: 128, height: 128 }, scene, true);
      CT.drawWordPic(t.getContext(), 'star', 128); t.update(); t.hasAlpha = true;
      starMat = new B.StandardMaterial('starM', scene);
      starMat.diffuseTexture = t; starMat.useAlphaFromDiffuseTexture = true; starMat.emissiveColor = new C3(0.5, 0.45, 0.2); starMat.specularColor = new C3(0, 0, 0); starMat.backFaceCulling = false;
      return starMat;
    }
    function buildBags(bags) {
      bagMeshes.forEach(function (m) { m.dispose(); }); bagMeshes = [];
      if (!bags || !airRoom) return;
      bags.forEach(function (bg, i) {
        var slot = airRoom.bagSlots[i], big = bg.size === 'big', w = big ? 0.85 : 0.5, h = big ? 1.1 : 0.62, d = big ? 0.42 : 0.3;
        var col = rgb(CT.BAG_COLORS[bg.color]);
        var body = prim('CreateBox', { width: w, height: h, depth: d }, col, [0, h / 2 + 0.06, 0], null, null, 0.02);
        var hdl = prim('CreateBox', { width: w * 0.45, height: 0.1, depth: 0.07 }, [0.25, 0.25, 0.27], [0, h + 0.12, 0], null, null, 0);
        var m = merge([body, hdl], 'bag' + i);
        m.position.set(airRoom.cx + slot.x, 0, airRoom.cz + slot.z); m.rotation.y = Math.PI / 2;
        if (bg.star) {
          [1, -1].forEach(function (sd) {
            var sp = B.MeshBuilder.CreatePlane('star', { size: Math.min(w, h) * 0.7 }, scene);
            sp.material = starMaterial(); sp.isPickable = false; sp.parent = m; sp.position.set(0, h / 2 + 0.06, sd * (d / 2 + 0.01));
            if (sd > 0) sp.rotation.y = Math.PI;
          });
        }
        bagMeshes.push(m);
      });
    }
    function npcRoom(id) { return NPC_ROOM[id] || false; }
    function placeChar(o, x, z, yaw, speed, dt) {
      o.av.root.position.set(x, 0, z); o.av.root.rotation.y = yaw;
      o.blob.position.set(x, 0.05, z);
      o.emT = Math.max(0, o.emT - dt);
      o.av.animate(dt, { speed: speed, emote: o.emT > 0 ? 'wave' : null, emoteT: o.emT });
      if (o.tag) o.tag.position.set(x, 2.55, z);
    }

    var api = {
      engine: engine, scene: scene, camera: camera, placeRoots: placeRoots,
      buildParts: function (parts, root, pal) { return buildParts(parts, root, pal); },   // westblock.js draws the West Block with it
      setMe: function (look, nick) { dropChar(me); me = makeChar(EH.normalizeAvatar(look), nick == null ? null : nick); },
      // others: { seat: {x, z, yaw, speed, nick, look} }
      syncOthers: function (list) {
        var keep = {};
        for (var k in list) {
          var q = list[k]; keep[k] = 1;
          var o = others[k], look = JSON.stringify(q.look);
          if (o && o.look !== look) { dropChar(o); o = null; }
          if (!o) o = others[k] = makeChar(q.look, q.nick);
          nameTag(o, q.nick, '#ffffff');
        }
        for (var j in others) if (!keep[j]) { dropChar(others[j]); delete others[j]; }
      },
      wave: function (who) { var o = who === 'me' ? me : (others[who] || npcs[who]); if (o) o.emT = 2.4; },
      // inside a room: draw only the room (and people in it); outside: only the town
      // on = the room id you are in ('bank_in', 'airport_in') or false (outside)
      setInside: function (on) {
        on = on || false; if (on === inside) return; inside = on;
        townNodes.forEach(function (n) { n.setEnabled(!on); });
        Object.keys(roomRoots).forEach(function (k) { roomRoots[k].setEnabled(k === on); });
      },
      isInside: function () { return inside; },
      // sc from CT.bankScene: robber (spot index or -1), robberLow, letters [3], mapleHappy, pip
      bankScene: function (sc) {
        if (!bankRoom) return;
        var rb = npcs.robber, s = sc.robber >= 0 ? CT.ROBBER_SPOTS[sc.robber] : null;
        rb.on = !!s;
        if (s) { rb.x = bankRoom.cx + s.x; rb.z = bankRoom.cz + s.z; rb.yaw = s.yaw; rb.low = !!s.low; }
        npcs.pip.on = sc.giver ? sc.giver === 'pip' : !!sc.pip;
        if (npcs.ruby) npcs.ruby.on = sc.giver === 'ruby';
        letterMeshes.forEach(function (m, i) { m.setEnabled(inside && !!(sc.letters && sc.letters[i])); });
      },
      // sc.air from CT.airScene: suitcase (spot index or -1), bags (her bags for the learning game, or null)
      airScene: function (sc) {
        if (!airRoom) return;
        var a = sc.air || {}, here = inside === 'airport_in', s = a.suitcase >= 0 ? CT.SUITCASE_SPOTS[a.suitcase] : null;
        suitcaseMesh.setEnabled(here && !!s);
        if (s) { suitcaseMesh.position.set(airRoom.cx + s.x, 0, airRoom.cz + s.z); suitcaseMesh.rotation.y = a.suitcase * 0.9; }
        var key = a.bags ? JSON.stringify(a.bags) : '';
        if (key !== bagKey) { bagKey = key; buildBags(a.bags); }
        bagMeshes.forEach(function (m) { m.setEnabled(here); });
      },
      // where a point lands on the screen, as fractions of the canvas (0..1), and whether it is in front of the camera
      screenXY: function (x, y, z) {
        var W = engine.getRenderWidth(), H = engine.getRenderHeight();
        var v = B.Vector3.Project(new V3(x, y, z), B.Matrix.Identity(), scene.getTransformMatrix(), camera.viewport.toGlobal(W, H));
        return { x: v.x / W, y: v.y / H, front: v.z > 0 && v.z < 1 };
      },
      portalShown: function () { return !!(portalNode && portalNode.isEnabled() && swirls.length && swirls[0].m.isEnabled()); },
      portalTurn: function () { return swirls.length ? swirls[0].m.rotation.z : null; },
      npcHead: function (id) { var o = npcs[id]; return o ? [o.x, o.z] : null; },
      shownOthers: function () { var n = 0; for (var k in others) if (others[k].av.root.isEnabled()) n++; return n; },
      npcState: function () { var o = {}; for (var k in npcs) o[k] = { on: npcs[k].on, x: npcs[k].x, z: npcs[k].z }; return o; },
      othersCount: function () { return Object.keys(others).length; },
      charOf: function (who) { return who === 'me' ? me : others[who] || null; },   // vehicles.js and games.js
      npcLook: function (id) { return NPC_LOOKS[id] ? JSON.parse(JSON.stringify(NPC_LOOKS[id])) : null; },
      screenX: function (x, y, z) {
        var v = B.Vector3.Project(new V3(x, y, z), B.Matrix.Identity(), scene.getTransformMatrix(), camera.viewport.toGlobal(engine.getRenderWidth(), engine.getRenderHeight()));
        return v.x / engine.getRenderWidth();
      },
      stats: function () { return { meshes: scene.meshes.length, active: scene.getActiveMeshes().length, vertices: scene.getTotalVertices(), fps: Math.round(engine.getFps()) }; },
      tagText: function (seat) { var o = others[seat]; return o ? o.tagKey.split('|')[0] : null; },
      // p = my player {x, z, yaw, speed}; list = others with smoothed x, z; c = camera {yaw, pitch, dist, want}
      frame: function (dt, p, list, c) {
        if (me && p) placeChar(me, p.x, p.z, p.yaw, p.speed, dt);
        for (var k in list) if (others[k]) {
          var vis = (list[k].room || false) === inside;   // friends in another space (town, another room) are not drawn
          others[k].av.root.setEnabled(vis); others[k].blob.setEnabled(vis); if (others[k].tag) others[k].tag.setEnabled(vis);
          if (vis) placeChar(others[k], list[k].x, list[k].z, list[k].yaw, list[k].speed, dt);
        }
        for (var n in npcs) {
          var q = npcs[n], show = q.on && npcRoom(n) === inside;
          q.av.root.setEnabled(show); q.blob.setEnabled(show); if (q.tag) q.tag.setEnabled(show);
          if (show) {
            q.av.root.position.set(q.x, 0, q.z); q.av.root.rotation.y = q.yaw; q.blob.position.set(q.x, 0.05, q.z);
            q.emT = Math.max(0, q.emT - dt);
            q.av.animate(dt, { speed: 0, emote: q.emT > 0 ? 'wave' : null, emoteT: q.emT, hidden: q.low });
            if (q.tag) q.tag.position.set(q.x, n === 'pip' || n === 'tully' ? 2.15 : 2.55, q.z);
          }
        }
        spinners.forEach(function (m) { m.rotation.y += dt * 1.2; });
        if (!inside) swirls.forEach(function (w) { w.m.rotation.z += dt * w.sp; });
        if (c.want != null) c.dist += (c.want - c.dist) * Math.min(1, dt * 8);
        if (inside) c = { yaw: c.yaw, pitch: c.pitch, dist: Math.min(c.dist, 6.5) };     // a short camera inside, so it stays in the room
        var fp = c.dist <= C.ZOOM_FP;
        if (me) { me.av.root.setEnabled(!fp); me.blob.setEnabled(!fp); }
        var tgt, want, k2 = Math.min(1, dt * 10);
        if (fp) {
          var head = new V3(p.x, 1.6, p.z), look = c.pitch - 0.42;
          want = head;
          tgt = head.add(new V3(-Math.sin(c.yaw) * Math.cos(look), -Math.sin(look), -Math.cos(c.yaw) * Math.cos(look)).scale(5));
          k2 = 1;
        } else {
          var over = CT.clamp((c.dist - 14) / 16, 0, 1), pit = c.pitch + (1.4 - c.pitch) * over * over * (3 - 2 * over);
          tgt = new V3(p.x, 1.5, p.z);
          var cp = Math.cos(pit);
          want = new V3(p.x + Math.sin(c.yaw) * cp * c.dist, 1.5 + Math.sin(pit) * c.dist, p.z + Math.cos(c.yaw) * cp * c.dist);
          if (want.y < 0.6) want.y = 0.6;
        }
        camPos = V3.Lerp(camPos, want, k2); camLook = fp ? tgt : V3.Lerp(camLook, tgt, Math.min(1, dt * 14));
        camera.position.copyFrom(camPos); camera.setTarget(camLook);
        scene.render();
      },
      snapCamera: function (p, c) {
        camPos = new V3(p.x + Math.sin(c.yaw) * c.dist, 1.5 + c.dist * 0.45, p.z + Math.cos(c.yaw) * c.dist); camLook = new V3(p.x, 1.5, p.z);
      },
      resize: function () { engine.resize(); },
      dispose: function () { engine.stopRenderLoop(); scene.dispose(); engine.dispose(); }
    };
    return api;
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
