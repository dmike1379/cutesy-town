/* Cutesy Town - movieflow.js (the Movie Studio's one path, and Pop the guide)
   What it holds:
     1. the path as DATA (loads in Node for the checks): 7 steps in order (Film, My Clips, Edit, Voice, Music & Titles,
        Make Movie, Watch), what each one needs, which are done, where she was last time, the words on each Next button,
        the "Did you know?" tips, and what Pop says at each step and which button Pop points at.
     2. on the page: Pop, a little popcorn who explains each step in a speech bubble, points at the button to press and
        reads it aloud with the device's own voice. She can skip Pop, turn the talking off, or call Pop back any time.
   Her place on the path is saved with her project; "Pop is finished" and "talking off" are saved on this device only.
   moviestudio.js draws the screens and uses this file. No uploads, no database, no outside addresses. */
(function (G) {
  'use strict';
  var CT = G.CT = G.CT || (typeof require === 'function' ? require('./core.js') : {});

  // ---------- 1. the path ----------
  var STEPS = CT.MS_STEPS = [
    { id: 'film', name: 'Film', next: 'Next: put your clips in order' },
    { id: 'clips', name: 'My Clips', next: 'Next: edit your clips' },
    { id: 'edit', name: 'Edit', next: 'Next: add your voice' },
    { id: 'voice', name: 'Voice', next: 'Next: music and titles' },
    { id: 'music', name: 'Music & Titles', next: 'Next: make your movie' },
    { id: 'make', name: 'Make Movie', next: 'Next: watch your movie' },
    { id: 'watch', name: 'Watch', next: 'Next: start a new movie' }
  ];
  function num(id) { for (var i = 0; i < STEPS.length; i++) if (STEPS[i].id === id) return i; return -1; }
  CT.msStepNum = num;
  function hasClip(p) { return p.clips.some(function (c) { return c.kind === 'video'; }); }
  // the saved place, always in good shape. An older project (made before the path) with clips starts at My Clips.
  CT.msFlow = function (p) {
    var f = p.flow;
    if (!f || typeof f !== 'object' || num(f.step) < 0) f = p.flow = { step: hasClip(p) ? 'clips' : 'film', done: {}, far: 0 };
    if (!f.done || typeof f.done !== 'object') f.done = {};
    f.far = Math.max(num(f.step), Math.min(STEPS.length - 1, f.far > 0 ? Math.floor(f.far) : 0));
    return f;
  };
  // a short code of what is in the movie: when it changes, the made movie is an old one
  CT.msSig = function (p) {
    var t = JSON.stringify([p.clips.map(function (c) { var a = [c.id, c.kind, c.in, c.out, c.audio, c.voice, c.stk, c.text, c.font, c.color]; if (c.fx && c.fx.length) a.push(c.fx); return a; }), p.music]), h = 5381;
    for (var i = 0; i < t.length; i++) h = ((h * 33) ^ t.charCodeAt(i)) >>> 0;
    return h.toString(36);
  };
  CT.msMadeNow = function (p) { var f = CT.msFlow(p); return !!(f.movie && f.sig === CT.msSig(p) && hasClip(p)); };
  // can she be on this step? Film always; the others need a clip; Watch needs a movie she made from this project
  CT.msStepOk = function (p, id) {
    if (num(id) < 0) return false;
    if (id === 'film') return true;
    if (id === 'watch') return hasClip(p) && !!CT.msFlow(p).movie;
    return hasClip(p);
  };
  // is this step finished enough for its Next button?
  CT.msStepReady = function (p, id) { return id === 'film' ? hasClip(p) : id === 'make' ? CT.msMadeNow(p) : CT.msStepOk(p, id); };
  // for the step bar: 'now', 'done' (a check, tap to go there), 'open' (she has been there, tap to go there) or 'later'
  CT.msStepState = function (p, id) {
    var f = CT.msFlow(p), n = num(id);
    if (f.step === id) return 'now';
    if (!CT.msStepOk(p, id)) return 'later';
    if (id === 'make' ? CT.msMadeNow(p) : id === 'film' ? f.far > 0 : f.done[id]) return 'done';
    return n <= f.far ? 'open' : 'later';
  };
  // go to a step; where it can't open yet she lands on the last step that can. Returns the step she is on.
  CT.msGoStep = function (p, id) {
    var f = CT.msFlow(p), n = Math.max(0, num(id));
    while (n > 0 && !CT.msStepOk(p, STEPS[n].id)) n--;
    f.step = STEPS[n].id; f.far = Math.max(f.far, n);
    return f.step;
  };
  // Next: the step gets its check and she moves on. False when the step still needs something (or it is the last one).
  CT.msNextStep = function (p) {
    var f = CT.msFlow(p), n = num(f.step);
    if (!CT.msStepReady(p, f.step) || n >= STEPS.length - 1) return false;
    f.done[f.step] = 1;
    return CT.msGoStep(p, STEPS[n + 1].id);
  };
  CT.msBackStep = function (p) { var n = num(CT.msFlow(p).step); return n > 0 ? CT.msGoStep(p, STEPS[n - 1].id) : false; };
  CT.msMarkMade = function (p, movieId) { var f = CT.msFlow(p); f.movie = movieId; f.sig = CT.msSig(p); delete f.done.watch; };
  CT.msMarkWatched = function (p) { CT.msFlow(p).done.watch = 1; };
  // where she starts when she opens the studio again
  CT.msResume = function (p) { return CT.msGoStep(p, CT.msFlow(p).step); };

  CT.MS_TIPS = {
    film: ['A movie is lots of still pictures, shown so fast that they look like they move!', 'Short clips are fun to watch. Try 5 to 10 seconds.', 'Movie makers often film the same thing a few times, then pick the best one.'],
    clips: ['Movies are often filmed out of order. The clips get put in order later!', 'Start with a clip that shows where you are. Then people know the place.', 'Hold a clip, then drag it to a new spot.'],
    edit: ['The person who cuts a movie is called an editor. Today that is you!', 'Cutting out the slow parts makes a movie more exciting.', 'If you change your mind, tap Undo.'],
    voice: ['The people who talk for cartoons are called voice actors.', 'Smile while you talk. People can hear it!', 'You do not need a voice on every clip. Quiet parts are nice too.'],
    music: ['The first movies had no sound. Someone played music in the theater!', 'Slow music feels sleepy. Fast music feels silly!', 'The words at the end of a movie are called the credits.'],
    make: ['Making a movie puts your clips, voice and music into one video.', 'Your movie stays on this device. Nobody else sees it unless you show them.'],
    watch: ['The first time people see a new movie is called the premiere.', 'Get some popcorn and watch it on the big screen in the Movie Theater!', 'You can go back to any step, change something, and make it again.']
  };
  // what Pop says: t = 1 or 2 short sentences, at = the button Pop points at. rec = while filming the town, play = the
  // My Play Video screen.
  CT.MS_GUIDE = {
    film: [{ t: "Hi, I'm Pop! Let's make a movie together. First we need a clip." , at: '#msSteps' },
      { t: 'Tap the big red button to start filming the town!', at: '#msGoFilm' },
      { t: 'Or film yourself playing with My Play Video. You can bring in a video from your phone too.', at: '#msGoPlay,#msGoImport' },
      { t: 'When you have a clip, tap the green Next button.', at: '#msNext' }],
    rec: [{ t: 'You are filming! Walk around, then tap Stop.', at: '#msRecStop' }],
    play: [{ t: 'Tap here to turn on your camera. Then you can see yourself!', at: '#pvCamOn' },
      { t: 'Pick where your face goes and where you start.', at: '#pvMode_corner' },
      { t: 'Then tap Start filming. Play and talk!', at: '#pvGo' }],
    clips: [{ t: 'Here are all your clips! They play in this order.', at: '#msGrid .msclip' },
      { t: 'Hold a clip and drag it to move it. Tap the X to take one out.', at: '#msGrid .msclip' },
      { t: 'Want more? Tap here to film again.', at: '#msMore' },
      { t: 'All in order? Tap Next!', at: '#msNext' }],
    edit: [{ t: 'Drag the orange ends to cut off the parts you do not want.', at: '#msTrim' },
      { t: 'Tap Split to cut a clip in two at the white line.', at: '#msSplit' },
      { t: 'Tap a sticker to put it on your clip!', at: '#msStickers' },
      { t: 'Tap Play my movie to see how it looks. Then tap Next.', at: '#msPlayAll' }],
    voice: [{ t: 'Now add your voice! Tap the red button. After 3, 2, 1, talk while your clip plays.', at: '#msVoRec' },
      { t: 'Your takes show up here. Listen, then tap the star on the best one.', at: '#msTakes' },
      { t: 'No voice today? That is okay! Tap Next.', at: '#msNext' }],
    music: [{ t: 'Give your movie a name! Tap Title card.', at: '#msAddTitle' },
      { t: 'Tap a song to hear it. It plays under your whole movie.', at: '#msMusic' },
      { t: 'Ready? Tap Next to make your movie!', at: '#msNext' }],
    make: [{ t: 'Tap Make my movie! It plays one time while I put it all together.', at: '#msMakeGo' },
      { t: 'Keep this screen open until it is done. Then tap Next.', at: '#msNext' }],
    watch: [{ t: 'You made a movie! Tap here to watch it.', at: '#msWatchNow' },
      { t: 'See it on the big screen in the Movie Theater!', at: '#msToTheater' },
      { t: 'Tap Save to Photos to keep it. Now you know how to make movies!', at: '.msphotos' }]
  };

  // ---------- 2. Pop on the page ----------
  var GKEY = CT.MS_GKEY = 'cutesy_town_studio_guide';
  CT.msGuideLoad = function (text) {
    var g = null; try { g = JSON.parse(text); } catch (e) { /* first time */ }
    g = g && typeof g === 'object' ? g : {};
    return { done: !!g.done, mute: !!g.mute, seen: g.seen && typeof g.seen === 'object' ? g.seen : {} };
  };
  CT.msGuideAllSeen = function (g) { return STEPS.every(function (s) { return g.seen[s.id]; }); };

  var CSS = '#msPop{position:fixed;z-index:36;width:min(400px,46vw);background:#fff8ec;color:#3d3f47;border-radius:22px;border:4px solid #f7a928;padding:10px 12px;font-family:"Trebuchet MS",sans-serif;box-shadow:0 8px 24px rgba(0,0,0,.45);display:flex;gap:10px;align-items:center;user-select:none;-webkit-user-select:none}' +
    '#msPop svg{width:64px;height:64px;flex:none}#msPop .say{font-weight:bold;font-size:18px;line-height:1.25;cursor:pointer}#msPop .r{display:flex;gap:8px;margin-top:8px}' +
    '#msPop button{min-height:48px;border-radius:14px;border:0;font:bold 17px "Trebuchet MS",sans-serif;padding:2px 16px;cursor:pointer;background:#5cb85c;color:#fff}#msPop button.skip{background:#e4dccb;color:#5a5348}' +
    '#msRing{position:fixed;box-sizing:border-box;z-index:35;border:5px solid #ffe28a;border-radius:22px;pointer-events:none;box-shadow:0 0 0 4px rgba(247,169,40,.6),0 0 24px #ffe28a;animation:mspopring 1s infinite}@keyframes mspopring{50%{transform:scale(1.03);opacity:.7}}' +
    '#msHand{position:fixed;z-index:37;pointer-events:none;width:0;height:0;border-left:18px solid transparent;border-right:18px solid transparent;border-top:28px solid #f7a928;filter:drop-shadow(0 2px 2px rgba(0,0,0,.6));animation:mspophand .7s infinite}#msHand.up{border-top:0;border-bottom:28px solid #f7a928}@keyframes mspophand{50%{transform:translateY(-6px)}}' +
    '#msPop.hidden,#msRing.hidden,#msHand.hidden{display:none!important}' +
    '@media (max-height:500px){#msPop{width:min(330px,44vw);padding:6px 8px;gap:6px}#msPop svg{width:44px;height:44px}#msPop .say{font-size:15px}#msPop .r{margin-top:4px}#msPop button{min-height:44px;font-size:15px;padding:2px 12px}}';
  // Pop: a puff of popcorn with a face and little arms (our own drawing)
  var POP = '<svg viewBox="0 0 100 100" aria-hidden="true"><g fill="#fff3c4" stroke="#e8b84a" stroke-width="3"><circle cx="30" cy="38" r="20"/><circle cx="70" cy="38" r="20"/><circle cx="50" cy="26" r="20"/><circle cx="32" cy="64" r="20"/><circle cx="68" cy="64" r="20"/></g><circle cx="50" cy="50" r="27" fill="#fff3c4"/><circle cx="41" cy="46" r="4.5" fill="#3d3f47"/><circle cx="59" cy="46" r="4.5" fill="#3d3f47"/><circle cx="34" cy="56" r="5" fill="#ffb3b3"/><circle cx="66" cy="56" r="5" fill="#ffb3b3"/><path d="M41 57q9 11 18 0" fill="none" stroke="#3d3f47" stroke-width="3.5" stroke-linecap="round"/><path d="M36 84v10M64 84v10" stroke="#e8b84a" stroke-width="5" stroke-linecap="round"/></svg>';

  // o = { store, where() -> the key of CT.MS_GUIDE she is at (or null), blocked() -> true while a question or a count is up, onDone() }
  CT.msMakeGuide = function (o) {
    var doc = G.document, g = CT.msGuideLoad(o.store && o.store.getItem(GKEY));
    var on = !g.done, key = null, k = 0, list = null, timer = 0, shown = '';
    var st = doc.createElement('style'); st.textContent = CSS; doc.head.appendChild(st);
    function add(id, html) { var e = doc.createElement('div'); e.id = id; e.className = 'hidden'; if (html) e.innerHTML = html; doc.body.appendChild(e); return e; }
    var ring = add('msRing'), hand = add('msHand'), box = add('msPop', POP + '<div><div class="say" id="msPopSay"></div><div class="r"><button type="button" id="msPopOk">Got it!</button><button type="button" class="skip" id="msPopSkip">Skip</button></div></div>');
    function $(id) { return doc.getElementById(id); }
    function save() { try { o.store.setItem(GKEY, JSON.stringify(g)); } catch (e) { /* full: Pop just shows again */ } }
    function speak(t) { if (g.mute || !CT.kitSpeak) return false; return CT.kitSpeak(t); }
    function hush() { try { if (G.speechSynthesis) G.speechSynthesis.cancel(); } catch (e) { /* no voice */ } }
    function hide() { [ring, hand, box].forEach(function (e) { e.classList.add('hidden'); }); }
    function finish() { on = false; list = null; key = null; g.done = true; save(); hide(); clearInterval(timer); timer = 0; }
    function saw(id) { if (id && !g.seen[id]) { g.seen[id] = 1; save(); } }
    function target(sel) {
      var r = null;
      sel.split(',').some(function (s) { var e = doc.querySelector(s); if (e && e.isConnected && !e.closest('.hidden')) r = e; return !!r; });
      return r;
    }
    function place(e) {
      var W = G.innerWidth, H = G.innerHeight, b = box.getBoundingClientRect(), bw = b.width || 380, bh = b.height || 130, m = 10;
      if (!e) { ring.classList.add('hidden'); hand.classList.add('hidden'); box.style.left = Math.round((W - bw) / 2) + 'px'; box.style.top = Math.round((H - bh) / 2) + 'px'; return; }
      var r = e.getBoundingClientRect(), pad = 6, far = 40;     // far: room for the arrow
      var L = Math.max(4, r.left - pad), T = Math.max(4, r.top - pad), Rr = Math.min(W - 4, r.right + pad), Bb = Math.min(H - 4, r.bottom + pad), cx = (L + Rr) / 2, cy = (T + Bb) / 2;
      ring.style.left = L + 'px'; ring.style.top = T + 'px'; ring.style.width = Math.max(0, Rr - L) + 'px'; ring.style.height = Math.max(0, Bb - T) + 'px'; ring.classList.remove('hidden');
      var clampX = function (x) { return Math.max(m, Math.min(W - bw - m, x)); }, clampY = function (y) { return Math.max(m, Math.min(H - bh - m, y)); };
      // above or below with the arrow between; else beside it; else over the corner farthest from it
      var spots = [{ x: clampX(cx - bw / 2), y: T - far - bh, up: false }, { x: clampX(cx - bw / 2), y: Bb + far, up: true }, { x: Rr + 14, y: clampY(cy - bh / 2) }, { x: L - 14 - bw, y: clampY(cy - bh / 2) }];
      var s = spots.filter(function (q) { return q.x >= m - 1 && q.x + bw <= W - m + 1 && q.y >= m - 1 && q.y + bh <= H - m + 1; })[0] || { x: cx > W / 2 ? m : W - bw - m, y: cy > H / 2 ? m : H - bh - m };
      box.style.left = Math.round(s.x) + 'px'; box.style.top = Math.round(s.y) + 'px';
      var up = s.up !== undefined ? s.up : T < 36;
      hand.classList.toggle('up', !!up); hand.style.left = Math.round(cx - 18) + 'px'; hand.style.top = Math.round(up ? Math.min(H - 30, Bb + 6) : Math.max(2, T - 34)) + 'px'; hand.classList.remove('hidden');
    }
    function tick() {
      if (!on) return;
      var w = o.where();
      if (w !== key) { if (key) saw(key); key = w; k = 0; list = w && CT.MS_GUIDE[w] && !g.seen[w] ? CT.MS_GUIDE[w] : null; shown = ''; if (CT.msGuideAllSeen(g)) { finish(); return; } }
      if (!list || o.blocked()) { hide(); return; }
      var it = list[k], e = target(it.at), id = key + k;
      if (shown !== id) {
        shown = id; $('msPopSay').textContent = it.t; box.classList.remove('hidden');
        if (e && e.scrollIntoView) try { e.scrollIntoView({ block: 'nearest', inline: 'nearest' }); } catch (x) { /* old */ }
        speak(it.t);
      }
      box.classList.remove('hidden'); place(e);
    }
    function start() { if (on && !timer) timer = setInterval(tick, 200); tick(); }
    $('msPopOk').addEventListener('click', function (e) {
      e.preventDefault(); e.stopPropagation(); if (!list) return;
      k++;
      if (k >= list.length) { saw(key); list = null; hush(); hide(); if (CT.msGuideAllSeen(g)) { finish(); if (o.onDone) o.onDone(); } } else tick();
    });
    $('msPopSkip').addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); hush(); finish(); });
    if (CT.addX) CT.addX(box, function () { hush(); if (key) saw(key); list = null; hide(); if (CT.msGuideAllSeen(g)) { finish(); if (o.onDone) o.onDone(); } });     // the X: Pop goes away for this step (? brings Pop back)
    $('msPopSay').addEventListener('click', function (e) { e.stopPropagation(); if (list) speak(list[k].t); });
    ['pointerdown', 'touchstart', 'mousedown'].forEach(function (t) { box.addEventListener(t, function (e) { e.stopPropagation(); }); });
    return {
      start: start, tick: tick, hush: hush, speak: speak,
      // "Show me how": Pop comes back, from this step on
      again: function () { g.seen = {}; g.done = false; save(); on = true; key = null; shown = ''; start(); },
      mute: function (m) { if (m !== undefined) { g.mute = !!m; save(); if (m) hush(); } return g.mute; },
      busy: function () { return !!(on && list); },
      stats: function () { return { on: on, done: g.done, mute: g.mute, key: key, k: k, seen: Object.keys(g.seen), text: list ? list[k].t : null, up: !box.classList.contains('hidden') }; }
    };
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = CT;
})(typeof globalThis !== 'undefined' ? globalThis : this);
