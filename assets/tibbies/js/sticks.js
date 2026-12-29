/* Little Lions: Braxton's sticks. Now and then he walks out to the meadow or the forest, comes back with a stick
 * (small, middling or very big), sits with it for a while, and lays it on his pile beside the cave mouth.
 * Out walking with you he finds one too, once in a long while, and asks you to help him bring it home (st.flags.stickHelp:
 * its size, and one). Do, and he thanks you: that is worth a whole heart. st.sticks: the pile, a size (0, 1, 2) each. */
(function () {
  "use strict";
  var TB = window.TB, T = 16;
  var LEN = [13, 23, 35], MOST = 14, W = 44, H = 36, PLACE = [[31, 27], [32, 27], [31, 26], [27, 27], [22, 27]];
  var OUT = { meadow: [[17, 38], [22, 45], [12, 42], [26, 36]], forest: [[73, 40], [76, 46], [72, 34]] };
  var ART = { d: "#8a5630", m: "#c48a54", h: "#ecc890", k: "#2b1d2a", l: "#6cc05c", e: "#3a8a3c" };
  // where his mouth is, in each picture of him: [x, y], and how the stick lies: "f" across (from in front), "s" from the side, "b" from behind
  var MOUTH = { sit_0: [18, 17, "f"], sit_1: [18, 18, "f"], wag_0: [18, 17, "f"], wag_1: [18, 18, "f"], look: [16, 17, "f"], walk_0: [18, 17, "f"], walk_1: [18, 18, "f"],
    walkside_0: [45, 17, "s"], walkside_1: [44, 18, "s"], walkup_0: [19, 14, "b"], walkup_1: [19, 15, "b"] };
  var sticks = (TB.sticks = { LEN: LEN, MOST: MOST });

  // one stick, lying level or a little askew. paint(x, y, colour) is asked for each pixel
  function lay(paint, x, y, size, lean, flip) {
    var n = LEN[size], thick = size === 2 ? 3 : 2, i, j, yy;
    function at(a) { return y + Math.round(lean * (a / n - 0.5) * 2) + (size && a > n * 0.7 ? -1 : 0); }
    function px(a, b, c) { paint(x + (flip ? n - 1 - a : a), b, c); }
    for (i = -1; i <= n; i++) { yy = at(Math.max(0, Math.min(n - 1, i))); for (j = -1; j <= thick; j++) px(i, yy + j, (i === -1 || i === n) && (j === -1 || j === thick) ? null : ART.k); }
    for (i = 0; i < n; i++) { yy = at(i); px(i, yy, i === 0 || i === n - 1 || i % 7 === 3 ? ART.h : ART.m); px(i, yy + 1, i === 0 || i === n - 1 || thick < 3 ? ART.d : ART.m); if (thick > 2) px(i, yy + 2, ART.d); }
    // a side twig, and on the big one a leaf that is still holding on
    if (size) { j = Math.round(n * 0.62); yy = at(j); px(j + 1, yy - 1, ART.m); px(j + 2, yy - 2, ART.m); if (size === 2) { px(j + 3, yy - 3, ART.l); px(j + 4, yy - 3, ART.l); px(j + 3, yy - 4, ART.l); px(j + 4, yy - 4, ART.e); } }
  }
  function brush(ctx, clip) { return function (x, y, c) { if (c && (!clip || clip(x, y))) { ctx.fillStyle = c; ctx.fillRect(x, y, 1, 1); } }; }

  // the stick in his mouth. From behind it is drawn before he is, so that only its ends show
  sticks.behind = function (key) { return /walkup/.test(key); };
  sticks.carry = function (ctx, size, key, sx, sy, flip) {
    var f = TB.frame(key), m = f && MOUTH[key.slice(key.indexOf("braxton_") + 8)];
    if (!m) return;
    var n = LEN[size], len = m[2] === "s" ? 0 : n, x0 = sx - f.ax, y0 = sy - f.ay, mx = flip ? f.w - 1 - m[0] : m[0];
    if (m[2] === "s") lay(brush(ctx), x0 + mx - Math.round(n / 2), y0 + m[1], size, size === 2 ? 1 : 0, !flip);
    else lay(brush(ctx), x0 + mx - Math.floor(len / 2), y0 + m[1], size, m[2] === "f" ? 1 : 0, false);
  };

  // ---- the pile: one picture, painted again whenever a stick is added
  function repaint() {
    var st = TB.state, sh = TB.sheets.sticks, list = st.sticks || [], g;
    if (!sh) { g = document.createElement("canvas"); g.width = W; g.height = H; sh = TB.sheets.sticks = { img: g, frames: { pile: { x: 0, y: 0, w: W, h: H, ax: W / 2, ay: H - 2 } } }; }
    g = sh.img.getContext("2d"); g.clearRect(0, 0, W, H);
    // the long ones at the bottom, whatever order they came in: he is particular about it
    list.slice().sort(function (a, b) { return b - a; }).forEach(function (s, i) {
      var row = Math.floor(i / 2), k = TB.hash("stick" + i) >>> 0, slack = Math.max(0, W - 4 - LEN[s]);
      lay(brush(g, function (x, y) { return x >= 0 && y >= 0 && x < W && y < H; }), 2 + Math.round(slack * (s === 2 ? (k % 10) / 10 : i % 2 ? 0.62 : 0.3)), H - 6 - row * 4 + (i % 2 ? -1 : 0), s, (k >> 4) % 3 - 1, !!(k & 1));
    });
  }
  sticks.paint = repaint;
  function spot() { return PLACE.filter(function (c) { return !TB.world.isSolid(c[0], c[1]); })[0] || PLACE[0]; }
  function show() {
    var w = TB.world, st = TB.state;
    w.objects = w.objects.filter(function (o) { return !o.stickPile; });
    w.acts = w.acts.filter(function (a) { return a.type !== "sticks"; });
    sticks.pile = null;
    if (!(st.sticks || []).length) return;
    repaint();
    var p = spot();
    sticks.pile = w.addObject("sticks/pile", p[0], p[1], { layer: 1, solid: false, reserve: false, act: { type: "sticks" } });
    sticks.pile.stickPile = true; sticks.pile.dynamic = true;
    w.objects.sort(function (a, b) { return a.sy - b.sy; });
  }
  sticks.add = function (size) {
    var st = TB.state, list = (st.sticks = st.sticks || []);
    list.push(size); st.flags.stickCount = (st.flags.stickCount || 0) + 1;
    if (list.length > MOST) list.splice(list.indexOf(Math.min.apply(null, list)), 1);   // (a full pile: the smallest makes room)
    show();
  };
  sticks.look = function () {
    var n = TB.state.flags.stickCount || 0, big = (TB.state.sticks || []).indexOf(2) >= 0;
    TB.say([n === 1 ? "One stick, set down very neatly. It smells of Braxton." : "Braxton's sticks. He has brought home " + n + " so far.", big ? "The longest ones are at the bottom. He is particular about that." : "He seems to be looking for a longer one."].slice(0, n === 1 ? 1 : 2));
  };

  // ---- him
  function size() { var r = Math.random(); return r < 0.4 ? 0 : r < 0.75 ? 1 : 2; }
  var wait = 0, held = 0, found = 0;
  function between(a, b) { return a + Math.random() * (b - a); }
  sticks.enter = function () { wait = between(35, 80); held = 0; found = between(150, 420);
    // (a stick he was bringing home with you: he still has it, or, if he is not with you any more, it is on the pile)
    var f = TB.state.flags, b = him();
    if (f.stickHelp && b && TB.state.followers.indexOf("braxton") >= 0) b.stick = f.stickHelp;
    else if (f.stickHelp) { sticks.add(f.stickHelp - 1); f.stickHelp = 0; }
    show(); };
  function him() { return TB.play.friends && TB.play.friends.braxton; }
  sticks.helping = function () { var b = him(); return !!(b && b.mode === "follow" && b.stick && TB.state.flags.stickHelp); };
  function words(k, or) { var L = ((TB.data.script || {}).friends || {}).braxton || {}; return L[k] && L[k].length ? L[k] : or; }
  // out with you: he has found one, and says so
  sticks.find = function () {
    var b = him(), st = TB.state;
    if (!b || b.mode !== "follow" || b.stick) return false;
    b.stick = size() + 1; b.wagT = 1.2; b.say("bubble_exclaim", 2); st.flags.stickHelp = b.stick; st.flags.stickDay = st.day;
    TB.sfx("heart");
    TB.say([TB.pick(words("stick_found", ["I have found a stick."])), TB.pick(words("stick_help", ["Would you help me bring it back to my pile? It is by the cave."]))],
      { who: TB.whoFriend(b), onDone: function () { TB.toast("Walk with Braxton to his pile, by the cave.", "ui/i_paw", 6); } });
    return true;
  };
  // and there you are, the two of you
  function home(b) {
    var st = TB.state, big = b.stick - 1;
    b.stick = 0; st.flags.stickHelp = 0; sticks.add(big); b.wagT = 2.5; b.say("bubble_heart", 2.4);
    TB.say([TB.pick(words("stick_thanks", ["Thank you."]))], { who: TB.whoFriend(b), onDone: function () { if (!TB.game.heartUp("braxton")) TB.sfx("heart"); TB.store.write(); } });
  }
  // off he goes. where: "meadow" or "forest", or left out. True if there is a way there
  sticks.go = function (where) {
    var b = him(), w = TB.world, open = TB.packSize() >= 5;
    if (!b || b.mode || !b.post) return false;
    var c = TB.pick(OUT[where || (open && Math.random() < 0.4 ? "forest" : "meadow")]), to = w.nearestFree(c[0], c[1], 6);
    TB.play.leavePost("braxton");
    var path = to && w.findPath(b.post.tx, b.post.ty + 1, to.tx, to.ty, { ignoreLock: true, limit: 9000 });
    if (!path || !path.length) { TB.play.sendHome("braxton"); return false; }
    b.y -= 2; b.mode = "errand"; b.errand = { path: path, i: 0, back: false, rest: 0 };
    return true;
  };
  // (called by TB.Friend.update while he is on his way)
  sticks.step = function (b, dt) {
    var e = b.errand, n;
    if (!e) { TB.play.sendHome("braxton"); return; }
    if (e.rest > 0) {
      e.rest -= dt; b.wagT = Math.max(b.wagT, 0.1);
      if (e.rest <= 0) { b.wagT = 0; b.stick = size() + 1; e.back = true; e.i = e.path.length - 1; }
      return;
    }
    if (!e.back) {
      n = e.path[e.i];
      if (!n) { e.rest = 1.6; return; }
      if (b.stride(n.tx * T + 8, n.ty * T + 11, b.speed * dt, false)) e.i++;
    } else if (e.i >= 0) {
      n = e.path[e.i];
      if (b.stride(n.tx * T + 8, n.ty * T + 11, b.speed * dt, false)) e.i--;
    } else if (b.stride(b.post.x, b.post.y - 2, b.speed * dt, false)) { b.errand = null; held = between(14, 26); TB.play.sendHome("braxton"); }
  };
  // what he talks about just now: the stick he is looking for, or the one he has (which of his lines: play.js, talkFriend)
  sticks.mind = function (a) { return a !== him() || a.outing ? null : a.stick ? "stick_carry" : a.mode === "errand" ? "stick_look" : null; };
  sticks.tick = function (dt) {
    var b = him(), h, z;
    if (!b || TB.play.cutscene || TB.play.gathering) return;
    if (b.mode === "follow") {
      b.errand = null;
      if (TB.play.fright || (TB.ui.busy && TB.ui.busy())) return;
      if (sticks.helping()) {
        z = spot(); h = TB.player; z = { x: z[0] * T + 8, y: z[1] * T + 11 };
        if (TB.dist(h.x, h.y, z.x, z.y) < 60 && TB.dist(b.x, b.y, z.x, z.y) < 84) home(b);
        return;
      }
      if (b.stick || b.walkT <= 0 || TB.state.flags.stickDay === TB.state.day) return;
      // only out where sticks are, a good way from his pile, and once a day at most
      z = TB.world.zoneAtPx(b.x, b.y).id;
      if (z === "courtyard" || z === "garden" || TB.dist(b.x, b.y, 31 * T, 27 * T) < 200) return;
      found -= dt;
      if (found <= 0) { found = between(300, 700); sticks.find(); }
      return;
    }
    if (b.mode || b.away) return;
    if (b.stick) {
      held -= dt;
      if (held <= 0 || b.asleep()) { sticks.add(b.stick - 1); b.stick = 0; TB.state.flags.stickHelp = 0; b.wagT = 1.6; wait = between(130, 260); }
      return;
    }
    wait -= dt;
    if (wait > 0) return;
    h = TB.time.hour(); wait = 20;
    // (not at night, not from under your nose while you talk, and not while he has something to say to you)
    if (h < 7 || h > 19 || b.asleep() || b.awakeT > 0 || (TB.ui.busy && TB.ui.busy())) return;
    if (TB.game.friendStage("braxton") < 2 && TB.game.friendWantMet("braxton")) return;
    sticks.go();
  };
})();
