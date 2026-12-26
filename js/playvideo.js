/* Cutesy Town - playvideo.js ("My Play Video" in the Movie Studio)
   She plays the town while it records the game screen with her front camera in a round bubble in a corner (or side by side)
   and her voice, so she can talk while she plays.
   What it holds:
     1. DATA (loads in Node for the checks): the town places she can start filming at (only places that are open), each
        with the spot just outside its door and which way she faces.
     2. on the page: the setup screen (layout, corner, size, a camera preview, where to start), then she lands at the
        place, 3-2-1, and records while she keeps playing; a red REC dot, a timer and Stop stay on screen. The video goes
        into her Movie Studio (a clip she can trim or talk over, and in My movies to watch in the Movie Theater), with
        "Save to Photos".
   The recorder itself is playrec.js. Camera and microphone are asked only on her tap. Everything stays on this device:
   no uploads, no database, nothing sent to friends. */
(function (G) {
  'use strict';
  var CT = G.CT = G.CT || (typeof require === 'function' ? require('./core.js') : {});
  var PR = G.PlayRec || (typeof require === 'function' ? require('./playrec.js') : {});

  // the picture-in-picture icon for My Play Video: a game screen with her face in a round bubble in the corner
  CT.pvIcon = '<svg class="pvicon" viewBox="0 0 64 48" width="1.33em" height="1em" aria-hidden="true" style="vertical-align:-0.15em">' +
    '<rect x="2" y="2" width="60" height="40" rx="6" fill="#7fd0ff" stroke="#fff" stroke-width="4"/>' +
    '<path d="M4 34 L18 20 L28 30 L36 23 L52 36 L52 40 L4 40 Z" fill="#5bbf5b"/>' +
    '<circle cx="14" cy="12" r="4" fill="#ffe28a"/>' +
    '<circle cx="47" cy="33" r="13" fill="#ff9ec4" stroke="#fff" stroke-width="3.5"/>' +
    '<circle cx="47" cy="31" r="6" fill="#ffd7b0"/>' +
    '<circle cx="45" cy="30" r="1" fill="#3a2a4a"/><circle cx="49" cy="30" r="1" fill="#3a2a4a"/>' +
    '<path d="M44.5 33 Q47 35.5 49.5 33" fill="none" stroke="#3a2a4a" stroke-width="1.2" stroke-linecap="round"/>' +
    '<path d="M40.5 43 Q47 37 53.5 43" fill="#ffd7b0"/></svg>';

  // ---------- 1. where filming can start ----------
  // door: the place's own front door numbers (its js file), or a spot in front of the building
  var PV_DOORS = { house: 'HOUSE_DOOR', bank: 'BANK_DOOR', clothes: 'CLOTHES_DOOR', grocery: 'GROCERY_DOOR', music: 'MUSIC_DOOR' };
  var PV_NAMES = { house: 'My house', airport: 'Airport and Korean School', bank: 'Bank' };
  CT.pvSpots = function () {
    var out = [{ id: 'center', name: 'Town Center', x: 0, z: 10, yaw: Math.PI, cam: 0 }];
    (CT.PLACES || []).forEach(function (p) {
      if (!p.open) return;
      var D = CT[PV_DOORS[p.id]], lz = D && D.outZ ? D.outZ + 1.5 : 8, lx = 0;
      if (p.id === 'airport' && CT.AIRPORT_DOOR) { lx = CT.AIRPORT_DOOR.outX || 0; lz = CT.AIRPORT_DOOR.outZ + 1.5; }
      if (p.id === 'forest' && CT.portalBackSpot) { var f = CT.portalBackSpot(); out.push({ id: 'forest', name: 'Forest', x: f.x, z: f.z, yaw: f.yaw, cam: f.yaw + Math.PI }); return; }
      var w = CT.toWorld(p, lx, lz);
      out.push({ id: p.id, name: PV_NAMES[p.id] || p.name, x: w.x, z: w.z, yaw: p.face, cam: p.face + Math.PI });
    });
    if (CT.westById && CT.WEST) {
      var west = [['west_4', 'Movie Studio', CT.MS_DOOR], ['west_6', 'Movie Theater', CT.MS_THEATER_DOOR], ['west_3', 'Building Department', CT.BB_DOOR], ['west_center', 'West Block park', null]];
      west.forEach(function (q) {
        var w = CT.westById(q[0]); if (!w) return;
        if (q[2] === undefined) return;
        var o = q[2] ? CT.toWorld(w, 0, q[2].outZ + 1.5) : { x: w.x, z: w.z + 6 };
        out.push({ id: q[0], name: q[1], x: o.x, z: o.z, yaw: q[2] ? w.face : 0, cam: (q[2] ? w.face : 0) + Math.PI });
      });
    }
    out.forEach(function (s) { while (s.cam > Math.PI) s.cam -= 2 * Math.PI; while (s.cam < -Math.PI) s.cam += 2 * Math.PI; });
    return out;
  };

  // ---------- 2. on the page ----------
  var doc = typeof document !== 'undefined' ? document : null;
  if (!doc || !CT.kitOn) { if (typeof module !== 'undefined' && module.exports) module.exports = CT; return; }

  var CSS = '#pvPanel{position:fixed;inset:0;z-index:33;background:#2a2140;color:#fff;font-family:"Trebuchet MS",sans-serif;display:flex;flex-direction:column;padding:calc(8px + var(--st,0px)) calc(10px + var(--sr,0px)) calc(8px + var(--sb,0px)) calc(10px + var(--sl,0px));user-select:none;-webkit-user-select:none}' +
    '#pvPanel.hidden,.pvdlg.hidden{display:none!important}' +
    '#pvPanel .pvbody{flex:1;min-height:0;display:grid;grid-template-columns:minmax(0,1.1fr) minmax(0,1fr);gap:12px;margin-top:8px}' +
    '#pvPanel .pvcol{display:flex;flex-direction:column;gap:8px;min-height:0;overflow-y:auto}' +
    '#pvPanel canvas{width:100%;aspect-ratio:16/9;background:#000;border-radius:16px;display:block}' +
    '.pvlbl{font-weight:bold;color:#ffe28a;font-size:16px}.pvrow{display:flex;flex-wrap:wrap;gap:8px}' +
    '.pvspots{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}' +
    '.pvdlg{position:fixed;inset:0;z-index:41;background:rgba(10,6,20,.6);display:flex;align-items:center;justify-content:center;font-family:"Trebuchet MS",sans-serif}' +
    '.pvdlg .msb.ghost{color:#3d3f47;border-color:#c9bfae;box-shadow:none}.pvdlg>div{background:#fff8ec;color:#3d3f47;border-radius:24px;padding:18px;max-width:560px;text-align:center;font-size:20px;font-weight:bold}' +
    '@media (max-height:500px){#pvPanel .pvbody{grid-template-columns:minmax(0,0.9fr) minmax(0,1.1fr)}.pvlbl{font-size:14px}}';

  CT.kitOn('attach', function (opts, ctx) {
    if (!opts.R || !CT.msFiles) return;
    var R = opts.R, townCanvas = doc.getElementById('game');
    var S = CT.pvSession = { open: false, rec: null, recording: false, cam: null, lay: { mode: 'corner', corner: 'br', size: 'small' }, spot: 'center', last: null, saved: null, err: null, share: null };
    var st = doc.createElement('style'); st.textContent = CSS; doc.head.appendChild(st);
    function $(id) { return doc.getElementById(id); }
    function el(tag, cls, html) { var e = doc.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
    function btn(cls, html, fn, id) { var b = el('button', cls, html); b.type = 'button'; if (id) b.id = id; b.addEventListener('click', function (ev) { ev.preventDefault(); ev.stopPropagation(); fn(ev); }); return b; }
    function say(t) { S.last = t; var m = $('msMsg'); if (!m) { m = el('div', 'msmsg'); m.id = 'msMsg'; doc.body.appendChild(m); } CT.setMsg(m, t, function () { clearTimeout(say.t); m.classList.add('hidden'); }); m.classList.remove('hidden', 'mid'); clearTimeout(say.t); say.t = setTimeout(function () { m.classList.add('hidden'); }, 3500); if (CT.msSpeak) CT.msSpeak(t); }
    CT.pvBusy = function () { return S.open || S.recording; };

    var P = el('div'); P.id = 'pvPanel'; P.className = 'hidden'; doc.body.appendChild(P);
    var stopPrev = null;
    function closeCam() { if (stopPrev) { stopPrev(); stopPrev = null; } PR.closeCamera(S.cam); S.cam = null; }

    function paint() {
      P.innerHTML = '';
      var t = el('div', 'mstop');
      t.appendChild(btn('msb ghost', '&#8592; Back', function () { closeSetup(); }, 'pvBack'));
      t.appendChild(el('h2', null, CT.pvIcon + ' My Play Video'));
      t.appendChild(btn('msb purple', '&#128266;', function () { if (CT.msSpeak) CT.msSpeak('Turn on your camera. Pick where your face goes and where you start. Then tap Start filming, and play and talk!'); }));
      P.appendChild(t);
      var body = el('div', 'pvbody'), L = el('div', 'pvcol'), Rt = el('div', 'pvcol');
      var cv = el('canvas'); cv.width = 640; cv.height = 360; cv.id = 'pvPreview'; L.appendChild(cv);
      var camRow = el('div', 'pvrow');
      if (!S.cam) camRow.appendChild(btn('msb pink', '&#128247; Turn on my camera', turnOn, 'pvCamOn'));
      else camRow.appendChild(el('div', 'mstip', 'Camera and microphone are on. Wave hello!'));
      L.appendChild(camRow);
      Rt.appendChild(el('div', 'pvlbl', 'Where does my face go?'));
      var r1 = el('div', 'pvrow');
      [['corner', 'Corner bubble'], ['side', 'Side by side']].forEach(function (q) { r1.appendChild(btn('mschip' + (S.lay.mode === q[0] ? ' on' : ''), q[1], function () { S.lay.mode = q[0]; paint(); }, 'pvMode_' + q[0])); });
      Rt.appendChild(r1);
      if (S.lay.mode === 'corner') {
        var r2 = el('div', 'pvrow');
        [['tl', '&#8598; Top left'], ['tr', '&#8599; Top right'], ['bl', '&#8601; Bottom left'], ['br', '&#8600; Bottom right']].forEach(function (q) { r2.appendChild(btn('mschip' + (S.lay.corner === q[0] ? ' on' : ''), q[1], function () { S.lay.corner = q[0]; paint(); }, 'pvCorner_' + q[0])); });
        Rt.appendChild(r2);
        var r3 = el('div', 'pvrow');
        [['small', 'Small'], ['big', 'Big']].forEach(function (q) { r3.appendChild(btn('mschip' + (S.lay.size === q[0] ? ' on' : ''), q[1], function () { S.lay.size = q[0]; paint(); }, 'pvSize_' + q[0])); });
        Rt.appendChild(r3);
      }
      Rt.appendChild(el('div', 'pvlbl', 'Where do I start filming?'));
      var sp = el('div', 'pvspots'); sp.id = 'pvSpots';
      CT.pvSpots().forEach(function (s) { var b = btn('mschip' + (S.spot === s.id ? ' on' : ''), s.name, function () { S.spot = s.id; paint(); }); b.dataset.spot = s.id; sp.appendChild(b); });
      Rt.appendChild(sp);
      var go = btn('msb go', CT.pvIcon + ' Start filming!', startFilm, 'pvGo'); go.style.marginTop = '6px';
      if (!S.cam) go.disabled = true;
      Rt.appendChild(go);
      body.appendChild(L); body.appendChild(Rt); P.appendChild(body);
      if (stopPrev) stopPrev();
      stopPrev = PR.preview(cv, null, S.cam && S.cam.video, function () { return S.lay; });
    }
    function turnOn() {
      PR.openCamera().then(function (c) { S.cam = c; paint(); say('Hello! I can see you!'); })
        .catch(function (e) { S.err = String(e && e.name || e); say('The camera did not turn on. A grown-up can allow the camera for this game in the browser settings.'); });
    }
    function openSetup() {
      if (S.open || S.recording) return;
      if (!PR.canRecord || !PR.canRecord(townCanvas)) { say('This device cannot make a play video. You can still film the town!'); return; }
      S.open = true; P.classList.remove('hidden'); paint(); if (CT.msGuide) CT.msGuide.start();
    }
    function closeSetup() { S.open = false; P.classList.add('hidden'); closeCam(); }
    CT.pvOpen = openSetup; CT.pvClose = closeSetup;

    function startFilm() {
      if (!S.cam) { say('Turn on your camera first!'); return; }
      var s = CT.pvSpots().filter(function (q) { return q.id === S.spot; })[0] || CT.pvSpots()[0];
      if (stopPrev) { stopPrev(); stopPrev = null; }
      S.open = false; P.classList.add('hidden');
      S.recording = true;                         // the studio's doors stay shut while she films
      if (CT.msClose) CT.msClose();
      if (ctx && ctx.teleport) ctx.teleport(s.x, s.z, s.yaw, s.cam);
      var cam = S.cam;
      PR.countdown(3, function () {
        if (!S.recording) return;
        var r;
        try { r = S.rec = PR.create({ canvas: townCanvas, engine: R.engine, cam: cam, layout: S.lay }); r.start(); }
        catch (e) { S.err = String(e); S.recording = false; S.rec = null; closeCam(); say('Filming did not start on this device.'); return; }
        S.stopBar = PR.recBar(function () { return r.time(); }, stopFilm);
        say('Filming! Play and talk. Tap Stop when you are done.');
        r.onAutoStop = stopFilm;
      });
    }
    function stopFilm() {
      var r = S.rec; if (!r || r.state !== 'rec') return;
      if (S.stopBar) { S.stopBar(); S.stopBar = null; }
      r.stop().then(function (blob) {
        S.rec = null; S.recording = false; closeCam();
        S.saved = { size: blob ? blob.size : 0, type: blob ? blob.type : '', t: r.t, w: r.w, h: r.h, frames: r.frames, slowDown: r.slowDown };
        if (!blob || !blob.size || r.t < 1) { say('That video was too short. Try again!'); return; }
        say('Saving your play video...');
        (CT.msAddPlayVideo ? CT.msAddPlayVideo(blob, r.t) : Promise.resolve(null)).then(function (item) {
          S.saved.id = item && item.id;
          done(blob, item);
        });
      });
    }
    // after filming: Save to Photos, or keep playing
    function done(blob, item) {
      var d = el('div', 'pvdlg'), c = el('div', null, '<p>Your play video is saved! It is a clip in your movie now, and it is in the Movie Theater too.</p>'), row = el('div', 'msrow');
      d.id = 'pvDone';
      if (item && CT.msOpen) row.appendChild(btn('msb go', 'Next: see my clips &#8594;', function () { d.remove(); CT.msOpen(true, true); CT.msShow('clips'); }, 'pvNext'));
      row.appendChild(btn('msb', '&#128248; Save to Photos', function () {
        var name = PR.fileName(blob.type, Date.now());
        PR.saveToPhotos(blob, name).then(function (how) { S.share = how; say(how === 'shared' ? 'Sent! Pick Photos to keep it.' : how === 'cancelled' ? 'Okay, not now.' : 'Saved to this device! Look in Downloads or Files.'); });
      }, 'pvSave'));
      row.appendChild(btn('msb ghost', 'Keep playing', function () { d.remove(); }, 'pvKeep'));
      c.appendChild(row); d.appendChild(c); doc.body.appendChild(d);
      if (!item) say('Your device is full. Delete an old movie to make room.');
    }
    CT.pvStop = stopFilm;
    CT.kitOn('reset', function () { if (S.rec) { S.rec.cancel(); S.rec = null; } if (S.stopBar) { S.stopBar(); S.stopBar = null; } S.recording = false; closeSetup(); });
    CT.pvStats = function () { return { open: S.open, recording: S.recording, cam: !!S.cam, lay: S.lay, spot: S.spot, last: S.last, saved: S.saved, err: S.err, share: S.share, rec: S.rec ? { w: S.rec.w, h: S.rec.h, fps: S.rec.fps, mime: S.rec.mime, state: S.rec.state, frames: S.rec.frames } : null }; };
  });

  if (typeof module !== 'undefined' && module.exports) module.exports = CT;
})(typeof globalThis !== 'undefined' ? globalThis : this);
