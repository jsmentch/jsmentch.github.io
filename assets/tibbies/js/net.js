/* Little Lions: the line to the other players. Nothing here runs, and nothing is sent, until somebody chooses
 * to join. What goes out: a name, a look (whole numbers), scores, set phrases (by number), and what they write in
 * the guest book, the one place where anybody can type whatever they want. */
(function () {
  "use strict";
  var TB = window.TB, KEY = "tibbies.online.v2";
  // The address of the server (assets/tibbies/server, see tools/tibbies/PLAN-multiplayer.md). While it is empty
  // the live site shows nothing of all this; on localhost an empty address means the practice server.
  var net = (TB.net = { URL: "https://little-lions.jsmentch.workers.dev", restUntil: 0, wait: 0 });   // (empty: every online part is hidden)

  // APPEND ONLY, all of them: the server keeps places in these lists. LIMITS in worker.js is at least their lengths.
  net.NAMES = ["Biscuit", "Button", "Clover", "Pepper", "Maple", "Acorn", "Teacup", "Barley", "Juniper", "Marble", "Pebble", "Poppy", "Rusty", "Tuppence", "Walnut", "Willow",
    "Bramble", "Cinnamon", "Dumpling", "Ember", "Fern", "Ginger", "Hazel", "Honey", "Inky", "Jasper", "Kipper", "Lentil", "Mango", "Mittens", "Moss", "Nettle",
    "Nutmeg", "Oatcake", "Olive", "Parsnip", "Peanut", "Pip", "Plum", "Pudding", "Quill", "Radish", "Rhubarb", "Rosie", "Saffron", "Sesame", "Socks", "Sorrel",
    "Sparrow", "Toffee", "Truffle", "Tumble", "Turnip", "Twig", "Velvet", "Whistle", "Wren", "Zephyr", "Butters", "Custard", "Domino", "Figgy", "Marigold", "Snowdrop"];
  net.TITLES = ["", "the Brave", "the Small", "the Sleepy", "of the Wall", "the Fluffy", "the Loud", "the Quiet", "of the Pines", "the Quick", "the Patient", "the Hungry",
    "of the Meadow", "the Elder", "the Younger", "the Curious", "of the Snow", "the Kind", "the Bold", "the Dignified", "of the Garden", "the Watchful", "the Early", "the Late"];
  net.SAYS = ["Hello!", "Good morning.", "Good night.", "Follow me!", "Wait for me!", "Look at the view.", "I like your coat.", "I like your hat.", "Shall we dance?", "Time for a nap.", "Biscuits?", "Green beans!",
    "I smell cheese.", "Good dog.", "Thank you.", "You're welcome.", "Did you hear that?", "All quiet here.", "I'm on watch.", "The caves were scary.", "We were very brave.", "Let's sit a while.", "See you soon.", "Hello, François."];
  net.NOTES = ["I was here.", "Hello from me and my dog.", "Hello from me and my cat.", "Good dogs, all of you.", "Hello, François.", "Thank you, François.", "I kept watch today.", "I left you a biscuit.", "The view is lovely.", "I got to the bottom!",
    "It was only a balloon.", "I beat François at ping-pong.", "François beat me at ping-pong.", "I found every tibbie.", "Sending love.", "I miss my dog.", "I will come back.", "Stay for the sunset.", "More cheese, please.", "Sleep well."];
  // a name is a tibbie's own name (a string), or a pair into the lists above from an older copy of the game
  net.nameOf = function (n) { if (typeof n === "string") return TB.cleanName(n) || "Somebody"; if (!Array.isArray(n)) return "Somebody"; var t = net.TITLES[n[1]]; return (net.NAMES[n[0]] || "Somebody") + (t ? " " + t : ""); };

  // a line in the guest book: typed, or the number of a set phrase from an older copy of the game. "" if it is neither
  net.noteOf = function (w) { return typeof w === "string" ? TB.cleanNote(w) : (typeof w === "number" && net.NOTES[w]) || ""; };

  // what comes from outside is looked at before it is drawn: whole numbers, inside our own lists
  function within(v, n) { return typeof v === "number" && v >= 0 && v < n && Math.floor(v) === v; }
  net.good = function (e) {
    var L = TB.look, n = e && e.n, l = e && e.l;   // (l[5], the eyes, is not looked at: look.dog leaves out what it does not know)
    return !!e && typeof e === "object" && (typeof n === "string" ? n.length >= 1 && n.length <= 12 && !!TB.cleanName(n) : Array.isArray(n) && within(n[0], net.NAMES.length) && within(n[1], net.TITLES.length)) &&
      Array.isArray(l) && within(l[0], L.ANIMALS.length) && within(l[1], L.COATS.length) && within(l[2], 16) && within(l[3], L.NECKS.length) && within(l[4], L.HATS.length);
  };
  // what went down on a deepest trip (the server's okRun says what each part is). Lists others' numbers point into:
  net.UPS = ["bark", "paws", "nose", "heart", "lucky", "echo", "breath", "still", "rally", "quick", "wide", "twice", "startle"];   // (new ones go on the end)
  net.gears = function () { return [""].concat(Object.keys((TB.data && TB.data.gear) || {})); };
  net.goodRun = function (r) {
    var who = TB.look.everybody().length, gs = net.gears().length;
    function mv(m) { return Array.isArray(m) && m.length === 3 && within(m[0], who) && within(m[1], 6) && within(m[2], 500); }
    return !!r && typeof r === "object" && Array.isArray(r.t) && r.t.length <= 8 && r.t.every(mv) && (r.a === undefined || mv(r.a)) &&
      Array.isArray(r.g) && r.g.length === 4 && within(r.g[0], gs) && within(r.g[1], 100) && within(r.g[2], gs) && within(r.g[3], 100) &&
      (r.c === undefined || (Array.isArray(r.c) && r.c.length === 4 && within(r.c[0], gs) && within(r.c[1], 100) && within(r.c[2], gs) && within(r.c[3], 100))) &&
      Array.isArray(r.u) && r.u.length <= 16 && r.u.every(function (v) { return within(v, 10); });
  };
  // causes anybody can give biscuits to: only their number goes out (new ones go on the end, and LIMITS.causes with them)
  net.CAUSES = ["François", null, "Friends we miss"];   // (null: a cause taken off the list. Its number stays, so that the others keep theirs)
  net.CAUSE_ICONS = ["items/heart", "items/paw", "items/flower"];
  // the causes stand on the board among the players, by what they have been given
  function given(list, sums) {
    (Array.isArray(sums) ? sums : []).forEach(function (v, i) { if (net.CAUSES[i] && within(v, 1e9 + 1) && v > 0) list.push({ cause: i, v: v }); });
    return list.sort(function (a, b) { return b.v - a.v; });
  }
  net.board = function (r) {   // -> { floors, pong, given, book }, only the rows that make sense
    function rows(a, k, max) { return (Array.isArray(a) ? a : []).filter(function (e) { return net.good(e) && within(e[k], max); }); }
    (Array.isArray(r.floors) ? r.floors : []).forEach(function (e) { if (e && e.r !== undefined && !net.goodRun(e.r)) delete e.r; });
    return { floors: rows(r.floors, "v", 1e6), pong: rows(r.pong, "v", 1e6), given: given(rows(r.given, "v", 1e6), r.causes), book: (Array.isArray(r.book) ? r.book : []).filter(function (e) { return net.good(e) && net.noteOf(e.w); }) };
  };
  function later(until) { var t = Date.now(); net.restUntil = Math.min(+until > t ? +until : t + 3600000, t + 26 * 3600000); }

  // Who you are to the others. Each saved game is a player of its own, with its own key and its own row on the boards,
  // kept under when that game was begun: { "<created>": { on, key, name, sent, ... } }. Rows whose game is no longer here
  // are kept as "x...", so that they can still be taken off.
  // (Before 2.3.5 there was one for the whole browser, under OLD: whichever game was on wrote its name on the same row.)
  var OLD = "tibbies.online.v1", me = null, meId = null, practiceMe = {};
  function gameId() { var st = TB.state; return (net.URL ? "" : "p") + ((st && st.created) || 0); }
  function sound(e) { return !!e && typeof e === "object" && /^[0-9a-f]{32}$/.test(e.key || ""); }
  function people() {
    var all = null;
    if (!net.URL) return practiceMe;   // (the practice server: who you are there is not kept, and your real key is left alone)
    try { all = JSON.parse(window.localStorage.getItem(KEY) || "null"); } catch (e) {}
    return all && typeof all === "object" && !Array.isArray(all) ? all : {};
  }
  function keep(all) {
    if (!net.URL) return true;
    try { if (Object.keys(all).length) window.localStorage.setItem(KEY, JSON.stringify(all)); else window.localStorage.removeItem(KEY); return true; } catch (e) { return false; }
  }
  // The one from before goes to the game that made its floor. If that game is gone, the row stays as it is.
  function handOver() {
    var old = null, all, games, cur = TB.state, own = null, f;
    if (!net.URL || !cur || !TB.store) return;
    try { old = JSON.parse(window.localStorage.getItem(OLD) || "null"); } catch (e) {}
    if (!sound(old) || !old.on) return;
    all = people(); f = old.okF || 0;
    games = TB.store.games().map(function (g) { return g.id === cur.created ? { id: g.id, st: cur, now: true } : g; });
    function best(g) { return Math.min(120, (g.st.delve && g.st.delve.best) || 0); }
    // (a Story game has no scores to share, so the row was never its own, however deep it has been)
    games = games.filter(function (g) { return !TB.mode.story(g.st); });
    games.forEach(function (g) { if (f ? best(g) >= f && (!own || best(g) < best(own)) : g.now) own = g; });
    old.old = 1; delete old.sum;
    all[own && !all[own.id] ? own.id : "x" + old.key.slice(0, 8)] = old;
    // the others were never asked about their floors: they are, once, when they are next played
    games.forEach(function (g) { if (g !== own && best(g) > 0 && !all[g.id]) all[g.id] = { ask: 1 }; });
    if (!keep(all)) return;
    try { window.localStorage.removeItem(OLD); } catch (e) {}
  }
  function load() {
    var id = gameId();
    if (me && meId === id) return me;
    if (meId !== null && meId !== id) net.noPong = net.noGiven = false;
    handOver();
    me = people()[id]; meId = id;
    if (sound(me)) return me;
    var asked = !!me && me.ask;
    me = { on: false };
    if (asked) { store(); if (!net.want) net.want = "floor"; }
    return me;
  }
  function store() { var all = people(); if (me && me.on) all[meId] = me; else delete all[meId]; keep(all); }
  // rows of games that are not here any more
  function strays() {
    var all = people(), here = {};
    if (!net.URL) return [];
    TB.store.games().forEach(function (g) { here[g.id] = 1; }); here[gameId()] = 1;
    return Object.keys(all).filter(function (k) { return !here[k] && sound(all[k]); });
  }
  net.onBoards = function () { return net.available() && (net.on() || strays().length > 0); };
  // changed in another tab: read again here
  window.addEventListener("storage", function (e) { if (net.URL && (e.key === KEY || e.key === OLD || e.key === null)) me = null; });
  net.me = load;
  net.available = function () { return !!(net.URL || TB.localTest); };
  net.on = function () { return net.available() && !!load().on; };
  // the name others see is the tibbie's own, always. (Before 2.4.2 another could be typed for the boards: me.name, which
  // nothing reads any more. A row under one takes the tibbie's name the next time it is sent.)
  net.myName = function () { return TB.cleanName(TB.state && TB.state.name) || "Pup"; };
  // A score goes on the board only when its owner has said so: a floor each time it is beaten, ping-pong and
  // biscuits given once (they then keep counting). net.want is set where a score is made; the valley asks at a quiet moment.
  net.want = null; net.noPong = false; net.noGiven = false;
  // (carry: from when one row was shared by every game here. It counts only for the game that has that row now)
  // (a Story game has none, and this is what keeps them all at home: nothing is due, nothing can be posted, nothing goes out)
  function mine() { if (TB.mode.story()) return [0, 0, 0]; var st = TB.state, c = (load().old && st && st.carry) || {}; return [Math.min(120, (st && st.delve && st.delve.best) || 0), Math.min(2000, ((st && st.stats && st.stats.pingpongWins) || 0) + (c.p || 0)), Math.min(999999, ((st && st.given) || 0) + (c.g || 0))]; }
  function face() { return JSON.stringify([net.myName(), TB.look.of(TB.state)]); }
  net.signed = function () { if (load().on) { me.book = face(); store(); } };   // (their line in the guest book follows their name and coat)
  net.due = function (kind) {
    var st = TB.state, v = mine();
    if (!net.available() || !st || (st.flags && st.flags.testOpen && net.URL)) return false;
    load();
    return kind === "floor" ? v[0] > (me.okF || 0) : kind === "pong" ? v[1] > 0 && !me.okP && !net.noPong : kind === "given" ? v[2] > 0 && !me.okG && !net.noGiven : false;
  };
  net.tale = function () { return TB.mode.story() ? 1 : undefined; };   // (said with a call from a Story game: the server then keeps its scores out as well)
  // your own score of a kind; whether it is one the others cannot see yet; and what was given since they were last told
  net.mine = function (kind) { return mine()[kind === "floor" ? 0 : kind === "pong" ? 1 : 2]; };
  net.unposted = function (kind) { load(); return net.available() && net.mine(kind) > (kind === "floor" ? me.okF || 0 : 0) && !(kind === "pong" ? me.okP : kind === "given" && me.okG); };
  net.unsent = function () { return Math.max(0, mine()[2] - ((load().sent || [])[2] || 0)); };
  net.approve = function (kind) {
    if (TB.mode.story()) return;
    net.join();
    if (kind === "floor") me.okF = mine()[0]; else if (kind === "given") me.okG = true; else me.okP = true;
    store();
  };
  net.join = function () {
    var a = new Uint8Array(16), k = "";
    if (load().on) return;
    (window.crypto || {}).getRandomValues ? window.crypto.getRandomValues(a) : a.forEach(function (_, i) { a[i] = Math.floor(Math.random() * 256); });
    for (var i = 0; i < 16; i++) k += (a[i] < 16 ? "0" : "") + a[i].toString(16);
    me = { on: true, key: k, sent: [0, 0, 0] };
    store();
  };
  // this game's row comes off, and those of games that are gone. The other saved games keep theirs.
  net.leave = function (cb) {
    var key = load().key, id = meId, left = strays();
    function next(ok) {
      var k = left.shift(), all;
      if (!ok || !k) { if (cb) cb(ok); return; }
      net.call("/forget", { key: people()[k].key }, function (r) { if (r && r.ok) { all = people(); delete all[k]; keep(all); } next(!!(r && r.ok)); });
    }
    if (!key) { next(true); return; }
    net.call("/forget", { key: key }, function (r) {
      if (r && r.ok) { var all = people(); delete all[id]; keep(all); if (meId === id) me = { on: false }; }
      next(!!(r && r.ok));
    });
  };

  // ---- the practice server (localhost only, and only without an address)
  var dev = null, devWait = null;
  function practice(cb) {
    if (dev) { cb(dev); return; }
    if (devWait) { devWait.push(cb); return; }
    devWait = [cb];
    var c = document.getElementById("tb-canvas"), base = (c && c.getAttribute("data-base")) || "/assets/tibbies/";
    // (import() by way of Function, so that an old browser on the live site never has to read the word)
    new Function("u", "return import(u)")(new URL(base + "server/dev-hall.js", window.location.href).href).then(function (m) {
      var L = TB.look;   // (its pretend visitors wear only what this game can draw)
      return m.start({ animals: L.ANIMALS.length, coats: L.COATS.length, necks: L.NECKS.length, hats: L.HATS.length, eyes: L.EYES.length });
    }).then(function (d) {
      dev = d; devWait.forEach(function (f) { f(d); }); devWait = null;
    }).catch(function (e) { console.error("[tibbies] practice server", e); devWait.forEach(function (f) { f(null); }); devWait = null; });
  }

  // ---- calls. cb(answer) with { ok: false, why: "resting" | "away" } when there is none. Never throws.
  function shut() { return net.wait > 0 ? "away" : "resting"; }   // why nothing is sent just now: no answer lately, or it said so itself
  net.resting = function () { return net.restUntil > Date.now(); };
  function heard(r, cb) {
    if (r && r.resting) { net.wait = 0; later(r.until); cb({ ok: false, why: "resting" }); return; }
    if (r && r.ok) { net.wait = 0; cb(r); return; }
    if (r && r.tomorrow) { cb({ ok: false, why: "tomorrow" }); return; }
    if (r && r.gone) { net.wait = 0; cb({ ok: false, why: "gone" }); return; }   // (it answered: whoever that was has left)
    // something is wrong: leave it be for a while, longer each time, but never for long
    net.wait = Math.min(60000, (net.wait || 15000) * 2);
    net.restUntil = Date.now() + net.wait;
    cb({ ok: false, why: "away" });
  }
  net.call = function (path, body, cb) {
    if (!net.available()) { cb({ ok: false, why: "away" }); return; }
    if (net.resting()) { cb({ ok: false, why: shut() }); return; }
    if (!net.URL) { practice(function (d) { if (!d) { heard(null, cb); return; } d.call(path, body).then(function (r) { heard(r, cb); }, function () { heard(null, cb); }); }); return; }
    var over = false, t = setTimeout(function () { if (!over) { over = true; heard(null, cb); } }, 8000);
    function end(r) { if (over) return; over = true; clearTimeout(t); heard(r, cb); }
    try {
      window.fetch(net.URL + path, body ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : {})
        .then(function (r) { return r.json(); }).then(end, function () { end(null); });
    } catch (e) { end(null); }
  };
  net.trouble = function (why) { return why === "story" ? "Biscuits stay home in a Story game." : why === "gone" ? "They are not on the boards any more." : why === "tomorrow" ? "So many new faces today. Try again tomorrow." : why === "resting" ? "The far meadow is resting for now. Come back a little later." : "Nobody answers just now. Try again in a while."; };

  // best floor, ping-pong wins and biscuits given, as far as their owner has agreed (net.approve), sent when they have gone up
  net.score = function (cb) {
    var st = TB.state;
    if (!net.on() || !st || (st.flags && st.flags.testOpen && net.URL)) { if (cb) cb(null); return; }
    var f = Math.min(mine()[0], me.okF || 0), p = me.okP ? mine()[1] : 0, g = me.okG ? mine()[2] : 0, was = me.sent || [0, 0, 0], wasG = was[2] || 0;
    // the team and loadout of the deepest trip go with its floor (delve.js keeps them in the save)
    var br = st.delve && st.delve.bestRun, run = br && br.f === f && net.goodRun(br) ? { t: br.t, g: br.g, u: br.u } : undefined;
    if (run && br.a) run.a = br.a;
    if (run && br.c) run.c = br.c;
    var sum = JSON.stringify([Math.max(f, was[0]), Math.max(p, was[1]), Math.max(g, wasG), net.myName(), TB.look.of(st), run || 0]);
    if (me.sum === sum || (!f && !p && !g && (!me.book || me.book === face()))) { if (cb) cb(null); return; }
    net.call("/score", { key: me.key, name: net.myName(), look: TB.look.of(st), floor: f, pong: p, given: g, run: run, story: net.tale() }, function (r) {
      if (r.ok) { if (me.book) me.book = face(); me.sent = [Math.max(f, was[0]), Math.max(p, was[1]), Math.max(g, wasG)]; if (!g || (r.rank && r.rank.given)) me.sum = sum; store(); }   // (an older server says nothing of what was given: ask it again later)
      if (cb) cb(r);
    });
  };

  // A bug or a thought, for whoever made the game and nobody else. No name goes with it, and nobody has to join.
  // kind: 0 a bug, 1 an idea, 2 something kind
  net.LETTER_MAX = 300;
  net.letter = function (kind, text, cb) { net.call("/letter", { kind: kind, text: text, v: TB.VERSION, touch: TB.input && TB.input.touch ? 1 : 0 }, cb); };

  // Biscuits for somebody else. A player: cb(answer), and the biscuits are only spent on an ok.
  // (A Story game gives nothing, to players or to causes. It is not even asked: the server would only say no.)
  net.give = function (to, n, cb) { if (TB.mode.story()) { cb({ ok: false, why: "story" }); return; } net.call("/give", { key: me.key, name: net.myName(), look: TB.look.of(TB.state), to: to, n: n }, cb); };
  // A cause: kept in the save (owed) until the others can be told, which is once this player has joined them.
  var telling = false;
  net.tell = function (cb, last) {   // cb(the last answer, if there was one)
    var st = TB.state, o = st && st.owed, i, n;
    function done() { if (cb) cb(last); }
    if (telling || !net.on() || !o || TB.mode.story() || (st.flags && st.flags.testOpen && net.URL)) { done(); return; }
    for (i = 0; i < net.CAUSES.length && !(o[i] > 0); i++);
    if (i >= net.CAUSES.length) { done(); return; }
    n = Math.min(10000, o[i]); telling = true;
    net.give(i, n, function (r) {
      telling = false;
      if (!r.ok) { done(); return; }
      o[i] -= n; TB.store.write(); net.tell(cb, r);
    });
  };

  // ---- a live connection. on(message array), closed(why)
  net.connect = function (on, closed) {
    var link = { up: false, over: false }, ws = null, beat = null;
    // nobody says welcome: do not wait for ever
    var hush = setTimeout(function () { var w = ws; end("away"); if (w) { try { w.close(); } catch (e) {} } }, 9000);
    function end(why) { if (link.over) return; link.over = true; link.up = false; clearTimeout(hush); if (beat) clearInterval(beat); closed(why); }
    function wire(s) {
      if (link.over) { s.close(); return; }
      ws = s;
      s.onopen = function () { link.up = true; s.send(JSON.stringify(["hi", me.key, net.myName(), TB.look.of(TB.state)])); beat = setInterval(function () { try { if (ws.readyState === 1) ws.send("ping"); } catch (e) {} }, 45000); };
      s.onmessage = function (e) {
        var m = null;
        if (e.data === "pong") return;
        try { m = JSON.parse(e.data); } catch (x) {}
        if (!Array.isArray(m)) return;
        if (m[0] === "resting") { net.wait = 0; later(m[1]); end("resting"); s.close(); return; }
        if (m[0] === "full") { end("full"); s.close(); return; }
        if (m[0] === "slow" || m[0] === "away") { end("away"); s.close(); return; }
        if (m[0] === "welcome") clearTimeout(hush);
        if (!link.over) on(m);
      };
      s.onclose = function (e) { end(e && e.code === 4005 ? "elsewhere" : e && e.code === 4002 ? "asleep" : "away"); };
      s.onerror = function () { end("away"); };
    }
    link.send = function (m) { if (link.up && ws && ws.readyState === 1) { try { ws.send(JSON.stringify(m)); } catch (e) {} } };
    link.close = function () { var w = ws; link.over = true; link.up = false; clearTimeout(hush); if (beat) clearInterval(beat); if (w) { try { w.close(); } catch (e) {} } };
    if (!net.on() || net.resting()) { setTimeout(function () { end(net.resting() ? shut() : "away"); }, 0); return link; }
    if (!net.URL) practice(function (d) { if (d) wire(d.socket()); else end("away"); });
    else { try { wire(new window.WebSocket(net.URL.replace(/^http/, "ws") + "/meadow")); } catch (e) { setTimeout(function () { end("away"); }, 0); } }
    return link;
  };
})();
