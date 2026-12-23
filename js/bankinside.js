/* Cutesy Town - bankinside.js (inside the Clock Tower Bank: her coin jar, her wish, and the teller)
   What it holds:
     1. more of the lobby (data): a teller window on the counter with Miss Penny (an original teller), two more plants by
        the doors, a sign for the coin jar at the big round vault door, and a Wish Window on the left wall.
     2. today's earnings in kid words (CT.bankEarnings): fun jobs out of CT.DAILY_CREDIT_CAP, and every EXTRA stamp
        (CT.EXTRA_STAMPS, read when asked, so new letters such as music 'm' or Korean School 'h' show up by themselves).
     3. her wish (CT.wishGet / CT.wishSet): one shop item she is saving for, kept on THIS device only (localStorage).
     4. on the page: the coin jar (her real balance as coins in a glass jar), the wish window (pick + progress bar),
        and teller talk (tips, "How did I earn today?").
   Reads only. No database writes, no new rule, no change to any pay or to the bank rule: the balance comes from the
   bank object app.js already opened (cutesy/bank/<uid>, read). Sections 1-3 load in Node for the checks. */
(function (G) {
  'use strict';
  var CT = G.CT = G.CT || (typeof require === 'function' ? require('./core.js') : {});

  // ---------- 1. the lobby ----------
  // Room coordinates as bank.js uses them (+x is on your LEFT as you come in, the counter is at z -5).
  CT.BANK_IN = {
    teller: { x: -3, z: -6.3, talk: 2.6 },           // Miss Penny, at her window on the counter
    jar: { x: -10, z: -6.2, talk: 1.9 },             // stand at the big round vault door to see your coin jar
    wish: { x: 10.9, z: 3, talk: 1.9 },              // the Wish Window, on the left wall near the doors
    plants: [[4.4, 3.9], [-4.4, 3.9]]
  };
  var BI = CT.BANK_IN;
  CT.NPC_NAMES = CT.NPC_NAMES || {};
  CT.NPC_NAMES.penny = 'Miss Penny';
  CT.NPC_NAMES.jar = 'Coin Jar'; CT.NPC_NAMES.wishwin = 'Wish Window';
  CT.BIG_ASK = CT.BIG_ASK || {}; CT.BIG_ASK.penny = 1;
  CT.PENNY_LOOK = { skin: '#d39a6a', eyes: 'sparkle', eyeColor: '#3f9d5a', facePaint: 'blush', hair: 'curly', hairColor: '#b23a1e', hat: 'none', hatColor: '#f2c12e',
    outfit: 'vest', outfitColor: '#2bb3a3', pantsColor: '#2e3a52', backpack: 'none', packColor: '#5cb85c', scarf: 'bandana', scarfColor: '#f7c928', boots: 'sneakers', bootsColor: '#f4f1e8', glasses: 'round', emote: 'wave' };
  if (CT.ROOMS && CT.ROOMS.bank) {
    BI.plants.forEach(function (p) { CT.ROOMS.bank.cols.push([p[0], p[1], 1.1, 1.1]); });
  }
  var baseParts = CT.bankRoomParts;
  if (baseParts) CT.bankRoomParts = function () {
    var P = baseParts(), T = BI.teller;
    function box(w, h, d, x, y, z, c) { P.push({ k: 'box', w: w, h: h, d: d, x: x, y: y, z: z, c: c }); }
    function text(t, w, h, x, y, z, ry) { P.push({ k: 'text', t: t, w: w, h: h, x: x, y: y, z: z, ry: ry || 0 }); }
    // the teller window: two posts and a top board on the counter, a little bell, and a sign
    box(0.22, 2.2, 0.22, T.x - 1.5, 2.3, -4.6, '#7a5232'); box(0.22, 2.2, 0.22, T.x + 1.5, 2.3, -4.6, '#7a5232');
    box(3.3, 0.3, 0.3, T.x, 3.45, -4.6, '#7a5232');
    box(3.0, 0.08, 0.06, T.x, 1.7, -4.55, '#e8c46a'); box(3.0, 0.08, 0.06, T.x, 2.6, -4.55, '#e8c46a');   // two brass rails, so you can see her
    text('Teller', 2.2, 0.55, T.x, 3.95, -4.5, 0);
    P.push({ k: 'ball', d: 0.32, x: T.x + 0.9, y: 1.32, z: -4.5, c: '#f7c928', sx: 1, sy: 0.7, sz: 1 });
    // the coin jar sign at the vault door
    text('Your coin jar\nis in here!', 2.2, 0.8, -6.9, 2.5, -7.0, 0);
    // two more plants by the doors
    BI.plants.forEach(function (p) {
      P.push({ k: 'cone', h: 0.8, db: 1.0, dt: 0.8, tess: 10, x: p[0], y: 0, z: p[1], c: '#c97a4c' });
      P.push({ k: 'ball', d: 1.6, x: p[0], y: 1.5, z: p[1], c: '#5cae5e', sx: 1, sy: 1.2, sz: 1 });
    });
    // the Wish Window: a frame on the left wall with a star over it
    P.push({ k: 'wallIn', x: 12.92, z: BI.wish.z, w: 3.0, h: 2.4, ry: -Math.PI / 2, c: '#8b5cf6' });
    P.push({ k: 'wallIn', x: 12.88, z: BI.wish.z, w: 2.6, h: 2.0, ry: -Math.PI / 2, c: '#cfe6ff' });
    text('Wish Window', 3, 0.6, 12.84, 3.2, BI.wish.z, -Math.PI / 2);
    P.push({ k: 'ball', d: 0.5, x: 12.8, y: 3.8, z: BI.wish.z, c: '#f7c928', sx: 0.4, sy: 1, sz: 1 });
    return P;
  };

  // ---------- 2. today's earnings ----------
  CT.EXTRA_NAMES = { p: 'Korean Phrase Booth', w: 'Grocery time card', m: 'Music practice', h: 'Korean School' };
  function num(v) { return typeof v === 'number' && isFinite(v); }
  // acct = the bank record, now = the server's time. Returns { fun: {got, cap, jobs: [{name, pay, done}]}, extra: [{st, name, pay, done}], total }
  CT.bankEarnings = function (acct, now) {
    var ds = CT.dayStart(now), jobs = CT.stampJobs ? CT.stampJobs() : [], seen = {};
    function done(st) { return !!acct && num(acct[st]) && acct[st] >= ds; }
    var fun = { got: 0, cap: CT.DAILY_CREDIT_CAP, jobs: [] }, extra = [];
    jobs.forEach(function (j) {
      if (seen[j.stamp] || CT.isExtraStamp(j.stamp)) return;
      seen[j.stamp] = 1;
      var d = done(j.stamp); fun.jobs.push({ st: j.stamp, name: j.name, pay: j.pay, done: d });
      if (d) fun.got += j.pay;
    });
    fun.got = Math.min(fun.got, fun.cap);          // exact: a fun job only pays less when it fills the purse
    (CT.EXTRA_STAMPS || []).forEach(function (st) {
      var j = null; for (var i = 0; i < jobs.length; i++) if (jobs[i].stamp === st) { j = jobs[i]; break; }
      extra.push({ st: st, name: CT.EXTRA_NAMES[st] || (j && j.name) || 'Extra job', pay: j ? j.pay : null, done: done(st) });
    });
    var total = fun.got + extra.reduce(function (a, e) { return a + (e.done && e.pay ? e.pay : 0); }, 0);
    return { fun: fun, extra: extra, total: total };
  };
  // the same in short kid sentences
  CT.bankEarnWords = function (e) {
    var out = [];
    out.push(e.fun.got >= e.fun.cap ? 'Fun jobs: ' + e.fun.got + ' out of ' + e.fun.cap + '. Your fun purse is full today!' : 'Fun jobs: ' + e.fun.got + ' out of ' + e.fun.cap + ' today.');
    var x = e.extra.filter(function (s) { return s.done; });
    out.push(x.length ? 'Extra today: ' + x.map(function (s) { return s.name + (s.pay ? ' +' + s.pay : ''); }).join(', ') + '.' : 'Extra jobs pay on top of the 5. You have not done one yet today.');
    return out;
  };
  CT.PENNY_TIPS = [
    'Learning games pay extra every day, on top of your 5 fun credits!',
    'Fun jobs can fill your purse with 5 credits a day. Then come back tomorrow!',
    'The robber hides in a new spot every day. Look behind things!',
    'Pick a wish at the Wish Window, and watch your jar get closer to it.',
    'Saving a little every day adds up to a lot!'
  ];
  CT.PENNY_ASK = [
    { id: 'tip', face: '\u{1F4A1}', word: 'A tip, please!' },
    { id: 'earn', face: '\u{1F4CB}', word: 'How did I earn today?' },
    { id: 'jar', face: '\u{1FAD9}', word: 'My coin jar' },
    { id: 'bye', face: '\u{1F44B}', word: 'Bye!' }
  ];

  // ---------- 3. her wish, on this device only ----------
  CT.WISH_KEY = 'cutesy_town_wish';
  CT.wishItems = function (acct) {
    var it = CT.SHOP_ITEMS || {};
    return Object.keys(it).filter(function (id) { return !(it[id].keep && CT.ownsItem && CT.ownsItem(acct, id)); })
      .sort(function (a, b) { return it[b].price - it[a].price; });
  };
  CT.wishGet = function (store, uid) {
    try { var m = JSON.parse((store && store.getItem(CT.WISH_KEY)) || '{}'), id = m && m[uid || 'me']; return CT.SHOP_ITEMS && CT.SHOP_ITEMS[id] ? id : null; } catch (e) { return null; }
  };
  CT.wishSet = function (store, uid, id) {
    if (id !== null && !(CT.SHOP_ITEMS && CT.SHOP_ITEMS[id])) return false;
    try {
      var m = {}; try { m = JSON.parse(store.getItem(CT.WISH_KEY) || '{}') || {}; } catch (e) { m = {}; }
      if (id === null) delete m[uid || 'me']; else m[uid || 'me'] = id;
      store.setItem(CT.WISH_KEY, JSON.stringify(m)); return true;
    } catch (e) { return false; }
  };
  // how close: { have, price, need, frac }
  CT.wishProgress = function (credits, id) {
    var it = CT.SHOP_ITEMS && CT.SHOP_ITEMS[id]; if (!it) return null;
    var have = Math.max(0, Math.floor(+credits || 0));
    return { have: have, price: it.price, need: Math.max(0, it.price - have), frac: Math.min(1, have / it.price) };
  };
  CT.ITEM_FACES = { gala: '\u2728', arctic: '\u2744\uFE0F', rocker: '\u{1F3B8}', cookie: '\u{1F36A}', berries: '\u{1F353}', cake: '\u{1F370}' };
  CT.JAR_MAX = 60;                                   // coins drawn; more than that and the jar is full to the top

  // ---------- 4. on the page ----------
  var S = { said: {}, tip: 0, view: null };
  CT.bankInSession = function () { return S; };
  function near(a, b, d) { var dx = a.x - b.x, dz = a.z - b.z; return dx * dx + dz * dz < d * d; }

  if (!CT.kitOn) { if (typeof module !== 'undefined' && module.exports) module.exports = CT; return; }
  CT.kitOn('attach', function (opts, ctx) {
    var R = opts.R, doc = typeof document !== 'undefined' ? document : null, r = CT.ROOMS.bank;
    var penny = CT.kitNpc(R, CT.PENNY_LOOK, CT.NPC_NAMES.penny, 'bank_in');
    penny.place(r.cx + BI.teller.x, r.cz + BI.teller.z, 0);
    var store = opts.store || null;
    function bank() { return opts.bank ? opts.bank() : null; }
    function uid() { return opts.uid ? opts.uid() : null; }
    function acct() { var b = bank(); return b && b.ready ? b.account() : null; }
    function credits() { var b = bank(); return b && b.ready ? b.credits() : 0; }
    function $(id) { return doc.getElementById(id); }
    var panel = null;
    function build() {
      var st = doc.createElement('style');
      st.textContent = '.card.bankin{max-width:600px;text-align:center}.bankin h2{margin:4px 0 8px}' +
        '.bankin canvas.jar{width:240px;height:280px;max-height:42vh;max-width:60vw}' +
        '.bankin .bigcount{font-size:26px;font-weight:bold;margin:4px 0}.bankin .earn{list-style:none;padding:0;margin:6px 0;text-align:left;font-size:17px}' +
        '.bankin .earn li{padding:4px 8px;border-radius:12px;margin:3px 0;background:#fff}.bankin .earn li.done{background:#e6f7e6}' +
        '.bankin .bar{height:26px;border-radius:13px;background:#eee3fb;border:3px solid #d8c4f5;overflow:hidden;margin:8px 4px}' +
        '.bankin .bar i{display:block;height:100%;background:linear-gradient(90deg,#f7c928,#f08a24)}' +
        '.bankin .premcard.on{border-color:#c23f86;box-shadow:0 0 0 3px #ffe08a}.bankin .row{display:flex;flex-wrap:wrap;gap:10px;justify-content:center;align-items:center}' +
        '@media (max-height:460px){.bankin canvas.jar{width:150px;height:175px}.bankin .bigcount{font-size:20px}.bankin .earn{font-size:14px}.bankin .premcard{width:120px}}';
      doc.head.appendChild(st);
      panel = doc.createElement('div'); panel.id = 'bankInPanel'; panel.className = 'panel hidden';
      panel.innerHTML = '<div class="card dress bankin"><button class="xbtn" type="button" aria-label="Close" data-x="1">&#10005;</button><div id="bankInBody"></div>' +
        '<div class="center"><button class="btn primary" data-x="1">Done</button></div></div>';
      doc.body.appendChild(panel);
      panel.addEventListener('click', function (ev) {
        var el = ev.target.closest('[data-x],[data-wish],[data-go]'); if (!el) return; ev.preventDefault();
        if (el.hasAttribute('data-x')) { close(); return; }
        if (el.hasAttribute('data-go')) { show(el.getAttribute('data-go')); return; }
        var id = el.getAttribute('data-wish');
        CT.wishSet(store, uid(), id === 'none' ? null : id);
        opts.emit({ type: 'wish', item: id === 'none' ? null : id });
        draw();
      });
    }
    function earnList() {
      var e = CT.bankEarnings(acct(), bank() ? bank().serverNow() : Date.now()), h = '';
      h += '<p><b>Fun jobs: ' + e.fun.got + ' out of ' + e.fun.cap + '</b>' + (e.fun.got >= e.fun.cap ? ' &#127881; Full for today!' : '') + '</p><ul class="earn">';
      e.fun.jobs.forEach(function (j) { h += '<li class="' + (j.done ? 'done' : '') + '">' + (j.done ? '\u2705 ' : '\u2B1C ') + esc(j.name) + (j.done ? '' : ' (+' + j.pay + ')') + '</li>'; });
      h += '</ul><p><b>Extra (learning and job stamps, on top of the 5)</b></p><ul class="earn">';
      e.extra.forEach(function (x) { h += '<li class="' + (x.done ? 'done' : '') + '">' + (x.done ? '\u2B50 ' : '\u2B1C ') + esc(x.name) + (x.pay ? (x.done ? ' +' + x.pay : ' (+' + x.pay + ')') : '') + (x.done ? '' : ' : not yet today') + '</li>'; });
      return h + '</ul>';
    }
    function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
    function wishLine() {
      var w = CT.wishGet(store, uid()); if (!w) return '<p>No wish yet. <button class="btn" data-go="wish">Pick a wish</button></p>';
      var pr = CT.wishProgress(credits(), w), it = CT.SHOP_ITEMS[w];
      return '<p>Saving for: <b>' + (CT.ITEM_FACES[w] || '') + ' ' + esc(it.name) + '</b></p><div class="bar"><i style="width:' + Math.round(pr.frac * 100) + '%"></i></div>' +
        '<p>' + (pr.need ? pr.have + ' of ' + pr.price + '. Just ' + pr.need + ' more to go!' : 'You have enough! \u{1F389} Visit the ' + esc((CT.placeById(it.place) || {}).name || 'shop') + '.') + '</p>';
    }
    function draw() {
      if (!panel) return;
      var c = credits(), h = '', b = bank();
      if (S.view === 'jar') {
        h = '<h2>\u{1FAD9} Your Coin Jar</h2><canvas class="jar" id="jarCanvas" width="240" height="280"></canvas>' +
          '<div class="bigcount" id="jarCount">' + (b && b.ready ? 'You have ' + c + ' ' + CT.CREDIT_WORD + (c === 1 ? '' : 's') + '!' : 'Counting your coins...') + '</div>' +
          wishLine() + '<p class="small">Today: ' + CT.bankEarnWords(CT.bankEarnings(acct(), b ? b.serverNow() : Date.now())).join(' ') + '</p>' +
          '<div class="row"><button class="btn" data-go="earn">How did I earn today?</button><button class="btn" data-go="wish">Wish Window</button></div>';
      } else if (S.view === 'wish') {
        var w = CT.wishGet(store, uid());
        h = '<h2>\u2B50 Wish Window</h2><p>What are you saving for? Pick one!</p>' + (w ? wishLine() : '') + '<div class="dressprem" id="wishList">';
        CT.wishItems(acct()).forEach(function (id) {
          var it = CT.SHOP_ITEMS[id];
          h += '<div class="premcard' + (id === w ? ' on' : '') + '"><div class="premface">' + (CT.ITEM_FACES[id] || '\u{1F381}') + '</div><div class="premname">' + esc(it.name) + '</div>' +
            '<div class="premprice">' + it.price + ' credit' + (it.price > 1 ? 's' : '') + '</div><button class="btn' + (id === w ? ' primary' : '') + '" data-wish="' + id + '">' + (id === w ? 'My wish!' : 'Wish') + '</button></div>';
        });
        h += '</div>' + (w ? '<p><button class="btn ghost" data-wish="none">Clear my wish</button></p>' : '') + '<p class="small">Your wish is kept on this tablet.</p>';
      } else {
        h = '<h2>\u{1F4CB} How did I earn today?</h2>' + earnList() + '<div class="row"><button class="btn" data-go="jar">My coin jar</button></div>';
      }
      $('bankInBody').innerHTML = h;
      if (S.view === 'jar') drawJar($('jarCanvas'), c);
    }
    function show(view) { if (!doc) return; if (!panel) build(); S.view = view; draw(); panel.classList.remove('hidden'); if (opts.cover) opts.cover(true); opts.emit({ type: 'bank_view', view: view }); }
    function close() { if (panel) panel.classList.add('hidden'); S.view = null; if (opts.cover) opts.cover(false); }
    CT.bankInShow = show; CT.bankInClose = close;
    if (opts.bus) opts.bus.on('credits', function () { if (S.view) draw(); });

    // teller talk: tap a choice
    function pennyAsk() {
      ctx.talk('penny', 'Hello! I am Miss Penny, the teller. How can I help you today?', CT.PENNY_ASK, function (id) {
        S.said.penny = 'done';
        if (id === 'tip') { ctx.talk('penny', CT.PENNY_TIPS[S.tip++ % CT.PENNY_TIPS.length], [{ id: 'more', face: '\u{1F4A1}', word: 'Another tip!' }, { id: 'bye', face: '\u{1F44B}', word: 'Thanks!' }], more); }
        else if (id === 'earn') { ctx.hush('penny'); show('earn'); }
        else if (id === 'jar') { ctx.hush('penny'); show('jar'); }
        else ctx.talk('penny', 'Bye! Come back soon!');
        opts.emit({ type: 'teller', ask: id });
      });
    }
    function more(id) { if (id === 'more') ctx.talk('penny', CT.PENNY_TIPS[S.tip++ % CT.PENNY_TIPS.length], [{ id: 'more', face: '\u{1F4A1}', word: 'Another tip!' }, { id: 'bye', face: '\u{1F44B}', word: 'Thanks!' }], more); else ctx.talk('penny', 'You are welcome!'); }
    CT.bankInTeller = pennyAsk;

    // what happens where you stand (wrapped around bank.js's own room tick, which stays as it is)
    var baseTick = CT.areas.bank_in.tick, baseLeave = CT.areas.bank_in.leave;
    CT.areas.bank_in.tick = function (c2, dt) {
      baseTick(c2, dt);
      if (CT.areaAt(c2.me().x, c2.me().z) !== 'bank_in') return;   // went out the door this frame
      var m = c2.me(), me = { x: m.x - r.cx, z: m.z - r.cz };
      if (near(me, BI.teller, BI.teller.talk)) { if (!S.said.penny) { S.said.penny = 1; pennyAsk(); } }
      else if (!near(me, BI.teller, BI.teller.talk + 1.5) && S.said.penny) { delete S.said.penny; c2.hush('penny'); }
      [['jar', 'jar'], ['wish', 'wish']].forEach(function (a) {
        var spot = BI[a[0]];
        if (near(me, spot, spot.talk)) { if (!S.said[a[0]]) { S.said[a[0]] = 1; show(a[1]); } }
        else if (!near(me, spot, spot.talk + 1.2)) delete S.said[a[0]];
      });
    };
    CT.areas.bank_in.leave = function (c2) { baseLeave(c2); if (S.said.penny) c2.hush('penny'); S.said = {}; close(); };
    CT.kitOn('tick', function (dt) {
      var m = opts.me();
      if (R.isInside() === 'bank_in' && CT.dist(m.x, m.z, penny.x, penny.z) < 6) penny.face(m.x, m.z); else penny.yaw = 0;
      penny.frame(dt);
    });
    CT.kitOn('reset', function () { close(); S.said = {}; });
    CT.bankInStats = function () { var n = 0, v = 0; penny.meshes().forEach(function (mm) { n++; v += mm.getTotalVertices(); }); return { meshes: n, vertices: v }; };
  });

  // the jar: a glass jar, coins piled from the bottom (one coin a credit, up to CT.JAR_MAX)
  function drawJar(cv, credits) {
    var g = cv && cv.getContext && cv.getContext('2d'); if (!g) return;
    var W = cv.width, H = cv.height, n = Math.min(CT.JAR_MAX, Math.max(0, Math.floor(credits || 0)));
    g.clearRect(0, 0, W, H);
    var jx = 30, jy = 50, jw = W - 60, jh = H - 70, rr = 26;
    // lid and neck
    g.fillStyle = '#c9a46a'; g.fillRect(jx + 30, jy - 34, jw - 60, 20); g.fillStyle = '#9a6a43'; g.fillRect(jx + 30, jy - 16, jw - 60, 8);
    // glass body
    g.fillStyle = 'rgba(200,230,255,0.45)'; rrect(g, jx, jy, jw, jh, rr); g.fill();
    // coins: rows from the bottom, little ovals, a bit wobbly (always the same)
    var cw = 26, ch = 12, per = Math.floor((jw - 16) / cw), rowH = (jh - 20) / Math.ceil(CT.JAR_MAX / per);
    g.save(); rrect(g, jx + 3, jy + 3, jw - 6, jh - 6, rr - 3); g.clip();
    for (var i = 0; i < n; i++) {
      var row = Math.floor(i / per), col = i % per, off = row % 2 ? cw / 2 : 0;
      var x = jx + 10 + off + col * cw + cw / 2 - (row % 2 ? 4 : 0), y = jy + jh - 14 - row * rowH + ((i * 37) % 5) - 2;
      g.fillStyle = '#b8860b'; g.beginPath(); g.ellipse(x, y + 2, cw / 2 - 1, ch / 2, 0, 0, 6.2832); g.fill();
      g.fillStyle = '#f7c928'; g.beginPath(); g.ellipse(x, y, cw / 2 - 1, ch / 2, 0, 0, 6.2832); g.fill();
      g.strokeStyle = '#8a6100'; g.lineWidth = 1.5; g.beginPath(); g.ellipse(x, y, cw / 4, ch / 4, 0, 0, 6.2832); g.stroke();
    }
    g.restore();
    // glass edge and a shine
    g.strokeStyle = '#7fa9cf'; g.lineWidth = 4; rrect(g, jx, jy, jw, jh, rr); g.stroke();
    g.strokeStyle = 'rgba(255,255,255,0.8)'; g.lineWidth = 6; g.beginPath(); g.moveTo(jx + 18, jy + 24); g.lineTo(jx + 18, jy + jh * 0.55); g.stroke();
    if (credits > CT.JAR_MAX) { g.fillStyle = '#c23f86'; g.font = 'bold 20px "Trebuchet MS", sans-serif'; g.textAlign = 'center'; g.fillText('Full to the top!', W / 2, jy + 30); }
    if (!n) { g.fillStyle = '#7a6a8a'; g.font = 'bold 18px "Trebuchet MS", sans-serif'; g.textAlign = 'center'; g.fillText('Empty for now', W / 2, jy + jh / 2); }
  }
  function rrect(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.lineTo(x + w - r, y); g.quadraticCurveTo(x + w, y, x + w, y + r); g.lineTo(x + w, y + h - r); g.quadraticCurveTo(x + w, y + h, x + w - r, y + h); g.lineTo(x + r, y + h); g.quadraticCurveTo(x, y + h, x, y + h - r); g.lineTo(x, y + r); g.quadraticCurveTo(x, y, x + r, y); g.closePath(); }
  CT.drawCoinJar = drawJar;

  if (typeof module !== 'undefined' && module.exports) module.exports = CT;
})(typeof globalThis !== 'undefined' ? globalThis : this);
