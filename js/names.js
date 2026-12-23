/* Cutesy Town - names.js (players' own names, set only by Mike)
   What it holds:
     1. the rule for a name that may be shown: plain letters, spaces, hyphens and apostrophes, at most 20 characters.
        Anything else is ignored and the town nickname shows instead. There is NO box to type a name anywhere: names are
        set only by Mike with the admin tool (admin/names_admin.py), which writes cutesy/names/<uid> = { n, at }.
     2. reading them: only once signed in AND let into the town (the database rule lets only town-list members read
        cutesy/names; no page may write it). If the read is refused or nothing is there, every player shows her nickname.
     3. CT.shownName(uid, nickname): the name to show for a player (her name if Mike set one, else her nickname). app.js
        uses it for everything that shows other players (name tags, friend lists, visit questions, games, ride-along,
        toasts); interior.js and dollvisit.js use it for their lists.
   Names are read at run time only: no real name is ever in this file, the code, the tests or the screenshots. */
(function (G) {
  'use strict';
  var CT = G.CT = G.CT || (typeof require === 'function' ? require('./core.js') : {});

  CT.NAMES_PATH = 'cutesy/names';
  CT.NAME_MAX = 20;
  // a name that may be shown: words of letters, joined by one space, hyphen or apostrophe; trimmed; 1 to 20 characters
  CT.nameClean = function (n) {
    if (typeof n !== 'string') return '';
    var s = n.replace(/\s+/g, ' ').trim();
    if (!s || s.length > CT.NAME_MAX) return '';
    return /^[A-Za-z]+(?:[ '\-][A-Za-z]+)*$/.test(s) ? s : '';
  };
  var names = {}, live = null, listeners = [];
  CT.namesGet = function (uid) { var r = uid && names[uid]; return r ? CT.nameClean(r.n) : ''; };
  CT.shownName = function (uid, nick) { return CT.namesGet(uid) || nick; };
  CT.namesOn = function (fn) { listeners.push(fn); };
  CT.namesSet = function (map) {          // what the database holds (or {} when refused); tells the page to redraw
    names = {};
    if (map && typeof map === 'object') for (var u in map) if (/^[A-Za-z0-9_-]{1,128}$/.test(u) && map[u] && typeof map[u] === 'object') names[u] = { n: map[u].n };
    listeners.forEach(function (f) { try { f(); } catch (e) { /* ignore */ } });
  };
  // start listening (app.js calls this once she is in town); stop() on leaving. A refused read = no names.
  CT.namesListen = function (db) {
    CT.namesStop();
    if (!db) return;
    var ref = db.ref(CT.NAMES_PATH), fn = function (sn) { CT.namesSet(sn.val()); };
    live = { ref: ref, fn: fn };
    try {
      ref.on('value', fn, function () { CT.namesSet({}); });
      if (ref.once) Promise.resolve(ref.once('value')).catch(function () { CT.namesSet({}); });   // the fake database reports a refusal here
    } catch (e) { CT.namesSet({}); }
  };
  CT.namesStop = function () {
    if (live) { try { live.ref.off('value', live.fn); } catch (e) { /* ignore */ } live = null; }
    if (Object.keys(names).length) CT.namesSet({});
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = CT;
})(typeof globalThis !== 'undefined' ? globalThis : this);
