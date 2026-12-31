/* Little Lions: the Far Meadow. Whoever is here today, walking about together; whoever was here lately, asleep
 * where they lay down; and François, always, asleep on his cushion under the blossom tree. */
(function () {
  "use strict";
  var TB = window.TB, ui = TB.ui, view = TB.view, input = TB.input, net = TB.net;
  var W = 480, H = 320;                       // the same as ROOM in server/worker.js
  var DIRS = ["down", "up", "left", "right"], STATES = ["idle", "walk", "run", "sit", "dance", "sleep", "sploot"];   // sent by number: append only
  var FR = { x: 240, y: 196 }, POND = { x: 384, y: 236, rx: 46, ry: 26 }, SOLID = [[262, 176, 9, 5], [90, 150, 15, 6], [430, 130, 8, 5], [40, 196, 8, 5], [300, 112, 8, 5], [150, 104, 8, 5]];
  var DOZE = 240000;                          // this long without doing anything and you nod off (and your place is free)
  var PX = 208, PY = 160;                     // grass past the edges, for a screen bigger than the meadow
  // how far the view goes on past the bottom and the right, so that nobody who sleeps there is under the bar or the round buttons
  function foot() { return input.touch ? 72 : 26; }
  function side() { return input.touch ? 90 : 0; }
  var M = null, ground = null;
  var meadow = (TB.meadow = { kind: "meadow" });
  meadow._test = { state: function () { return M; }, FR: FR, SOLID: SOLID, POND: POND };

  function person(c) { return { no: c.id, sig: JSON.stringify([c.n, c.l]), name: net.nameOf(c.n), look: TB.look.dog(c.l), x: c.x, y: c.y, tx: c.x, ty: c.y, dir: DIRS[c.d] || "down", state: STATES[c.s] || "idle", t: Math.random() * 5, left: c.d === 2, say: null, sayT: 0, barkT: 0, heartT: 0 }; }

  meadow.enter = function () {
    var st = TB.state;
    M = { link: null, status: "coming", why: "", people: {}, naps: [], t: 0, acted: Date.now(), sentT: 0, last: "", petals: [], cx: 0, cy: 0, goal: null, frHeart: 0, frBlink: 0,
      me: { no: 0, name: net.myName(), look: TB.look.dog(TB.look.of(st)), x: 240, y: 250, dir: "down", state: "idle", t: 0, left: false, say: null, sayT: 0, barkT: 0, heartT: 0 } };
    for (var i = 0; i < 14; i++) M.petals.push({ x: Math.random() * W, y: Math.random() * H, s: 5 + Math.random() * 7, p: Math.random() * 6 });
    if (TB.audio && TB.audio.music) TB.audio.music(TB.audio.first(["meadow", "valley"]));
    link();
  };
  meadow.exit = function () { if (M && M.link) M.link.close(); if (M && M.doze) clearInterval(M.doze); M = null; ui.clear(); };

  function link() {
    var my = M;
    if (my.doze) clearInterval(my.doze);
    my.status = "coming"; my.people = {}; my.last = ""; my.acted = Date.now();
    my.link = net.connect(function (m) { if (M === my) heard(m); }, function (why) { if (M === my) lost(why); });
    // (a timer, not the game's clock: that stops when the page is out of sight)
    my.doze = setInterval(function () { if (M === my && my.status === "here" && Date.now() - my.acted > DOZE) { my.link.close(); lost("asleep"); } }, 5000);
  }
  function lost(why) {
    clearInterval(M.doze); M.doze = null;
    M.status = "gone"; M.why = why; M.people = {};
    if (why === "asleep") M.me.state = "sleep";
    var line = why === "asleep" ? "You nodded off in the grass." : why === "full" ? "The meadow is full just now. François has room for you, all the same." : why === "elsewhere" ? "You are in the meadow already, in another window." : net.trouble(why);
    var again = why !== "resting";
    ui.clear();
    TB.say([line], { onDone: function () {
      if (!M) return;
      TB.menu({ title: "The Far Meadow", width: 170, desc: false, onCancel: home, items: [
        again ? { label: why === "asleep" ? "Wake up" : "Try again", onPick: function () { M.me.state = "idle"; net.restUntil = net.wait ? 0 : net.restUntil; link(); } } : null,
        { label: "Sit with François a while", onPick: function () { M.me.state = "idle"; } },
        { label: "Go home", onPick: home },
      ].filter(Boolean) });
    } });
  }
  function home() { TB.state.lastSeen = Date.now(); /* the meadow is not time away from the valley */ TB.setScene(TB.play); }

  // everything from outside is looked at before it is used
  function num(v) { return typeof v === "number" && isFinite(v); }
  function card(c) { return net.good(c) && num(c.id) && num(c.x) && num(c.y); }
  function heard(m) {
    var p = M.people[m[1]], i;
    if (m[0] === "welcome") {
      M.status = "here"; M.me.no = m[1]; M.people = {};
      (Array.isArray(m[2]) ? m[2] : []).forEach(function (c) { if (card(c)) M.people[c.id] = person(c); });
      M.naps = (Array.isArray(m[3]) ? m[3] : []).filter(function (c) { return net.good(c) && num(c.x) && num(c.y); }).map(function (c, k) { var q = person(c); q.state = "sleep"; q.no = -1 - k; q.t = k * 1.3; return place(q); });
      if (num(m[4]) && num(m[5])) { M.me.x = m[4]; M.me.y = m[5]; }
      place(M.me);   // (beside the sleepers, not on them)
    } else if (m[0] === "in" && card(m[1]) && M.people[m[1].id]) {
      // somebody here has changed how they look
      var q = person(m[1]); p = M.people[m[1].id]; p.look = q.look; p.sig = q.sig; p.name = q.name; p.heartT = Math.max(p.heartT, 0.8);
    } else if (m[0] === "in" && card(m[1])) {
      p = M.people[m[1].id] = person(m[1]);
      M.naps = M.naps.filter(function (n) { return n.sig !== p.sig; });   // awake again
      TB.sfx("join");
    }
    else if (m[0] === "out" && p) {
      // gone home: a nap is left where they were
      delete M.people[m[1]];
      p.state = "sleep"; p.no = -100 - m[1]; p.say = null; M.naps.unshift(place(p)); M.naps.length = Math.min(M.naps.length, 12);
    } else if (m[0] === "at" && Array.isArray(m[1])) {
      for (i = 0; i < m[1].length; i++) {
        var a = m[1][i]; p = a && M.people[a[0]];
        if (p && num(a[1]) && num(a[2])) { p.tx = a[1]; p.ty = a[2]; p.dir = DIRS[a[3]] || "down"; p.state = STATES[a[4]] || "idle"; if (p.dir === "left") p.left = true; else if (p.dir === "right") p.left = false; }
      }
    } else if (m[0] === "say" && p && net.SAYS[m[2]]) { p.say = net.SAYS[m[2]]; p.sayT = 5; }
    else if (m[0] === "bark" && p) { p.barkT = 0.4; TB.sfx("bark", { pitch: 0.9 + (p.no % 5) * 0.08 }); }
    else if (m[0] === "pet" && p) { p.heartT = 1.6; if (m[2] === 0) M.frHeart = 2; else if (m[2] === M.me.no) { M.me.heartT = 2; TB.sfx("heart"); } else if (M.people[m[2]]) M.people[m[2]].heartT = 2; }
  }

  // ---- the ground
  function free(x, y) {
    if (x < 14 || x > W - 14 || y < 92 || y > H - 10) return false;
    var dx = (x - POND.x) / (POND.rx + 5), dy = (y - POND.y) / (POND.ry + 4);
    if (dx * dx + dy * dy < 1) return false;
    if (Math.abs(x - FR.x) < 13 && Math.abs(y - FR.y) < 7) return false;
    for (var i = 0; i < SOLID.length; i++) if (Math.abs(x - SOLID[i][0]) < SOLID[i][2] && Math.abs(y - SOLID[i][1]) < SOLID[i][3]) return false;
    return true;
  }
  // sleepers: not in the pond, not on François, not on top of each other
  function place(q) {
    for (var k = 0; k < 40; k++) {
      var a = k * 2.4, r = k * 5, x = Math.round(q.x + Math.cos(a) * r), y = Math.round(q.y + Math.sin(a) * r * 0.6);
      if (!free(x, y) || (Math.abs(x - FR.x) < 30 && Math.abs(y - FR.y) < 16)) continue;
      if (M.naps.some(function (o) { return o !== q && Math.abs(o.x - x) < 22 && Math.abs(o.y - y) < 13; })) continue;
      q.x = q.tx = x; q.y = q.ty = y; break;
    }
    return q;
  }

  function act() { M.acted = Date.now(); }
  function near() {
    var me = M.me, best = null, bd = 30, d = TB.dist(me.x, me.y, FR.x, FR.y);
    if (d < 32) { best = { fr: true, name: "François" }; bd = d; }
    Object.keys(M.people).map(function (k) { return M.people[k]; }).concat(M.naps).forEach(function (p) { var e = TB.dist(me.x, me.y, p.x, p.y); if (e < bd) { bd = e; best = p; } });
    return best;
  }
  function pet(w) {
    act(); M.me.heartT = 1.2; TB.sfx("heart");
    if (w.fr) { M.frHeart = 2; M.link.send(["pet", 0]); }
    else { w.heartT = 2; if (w.no > 0) M.link.send(["pet", w.no]); }
  }
  function bark() { if (M.me.barkT > 0) return; act(); M.me.barkT = 0.4; TB.sfx("bark"); M.link.send(["bark"]); }
  function pose(s) { act(); M.me.state = M.me.state === s ? "idle" : s; }
  function talk() {
    act();
    TB.menu({ title: "Say something", width: 180, desc: false, items: net.SAYS.map(function (t, i) {
      return { label: t, onPick: function () { act(); M.me.say = t; M.me.sayT = 5; M.link.send(["say", i]); } };
    }) });
  }
  function more() {
    act();
    TB.menu({ title: "The Far Meadow", width: 170, desc: false, items: [
      { label: "Say something", icon: "items/bubble_dots", onPick: talk },
      { label: "Dance", icon: "items/bubble_note", onPick: function () { pose("dance"); } },
      { label: "Take a nap", icon: "items/bubble_zzz", onPick: function () { pose("sleep"); } },
      { label: "Change your look", icon: "items/bandana", onPick: function () { TB.look.redesign(function (l) { if (!M) return; act(); M.me.look = TB.look.dog(l); M.me.heartT = 1; M.link.send(["look", l]); }); } },
      { label: "Go home", icon: "items/paw", onPick: home },
    ] });
  }

  TB.on("clickaway", function () { if (M) M.goal = null; });
  meadow.update = function (dt) {
    var me = M.me, k, p;
    M.t += dt; me.t += dt; M.frHeart = Math.max(0, M.frHeart - dt);
    function tick(q) { if (q.sayT > 0) { q.sayT -= dt; if (q.sayT <= 0) q.say = null; } q.barkT = Math.max(0, q.barkT - dt); q.heartT = Math.max(0, q.heartT - dt); }
    tick(me); M.naps.forEach(function (n) { n.t += dt; tick(n); });
    for (k in M.people) {
      p = M.people[k]; p.t += dt; tick(p);
      // a fifth of a second behind, and smooth
      var dx = p.tx - p.x, dy = p.ty - p.y, d = Math.sqrt(dx * dx + dy * dy), f = d > 90 ? 1 : Math.min(1, dt * 7);
      p.x += dx * f; p.y += dy * f; p.going = d > 1.5;
    }
    if (!ui.busy() && M.status !== "coming") {
      // a tap: walk there, and if it was on somebody, pet them on arrival
      input.taps.forEach(function (tap) {
        var gx = tap.x + M.cx, gy = tap.y + M.cy, who = null, bd = 20;
        [{ fr: true, name: "François", x: FR.x, y: FR.y }].concat(M.naps, Object.keys(M.people).map(function (q) { return M.people[q]; })).forEach(function (q) { var e = TB.dist(gx, gy, q.x, q.y - 8); if (e < bd) { bd = e; who = q; } });
        M.goal = { x: gx, y: gy, who: who, t: 0, run: !!tap.dbl };
      });
      var ax = input.axis(), g = M.goal, run = input.held("run") || (input.joy.active && input.joy.run), sp;
      if (ax.x || ax.y) g = M.goal = null;
      if (g) {
        var wx = (g.who ? g.who.x : g.x) - me.x, wy = (g.who ? g.who.y : g.y) - me.y, wd = Math.sqrt(wx * wx + wy * wy);
        g.t += dt; run = g.run;
        if (wd < (g.who ? 24 : 3) || g.t > 9 || g.stuck > 0.25) { if (g.who && wd < 30) pet(g.who); M.goal = g = null; }
        else ax = { x: wx / wd, y: wy / wd };
      }
      sp = 66 * (run ? 1.55 : 1);
      if (ax.x || ax.y) {
        act();
        var nx = me.x + ax.x * sp * dt, ny = me.y + ax.y * sp * dt, stuck = !free(me.x, me.y);
        var ox = me.x, oy = me.y;
        if (stuck || free(nx, me.y)) me.x = TB.clamp(nx, 14, W - 14);
        if (stuck || free(me.x, ny)) me.y = TB.clamp(ny, 92, H - 10);
        if (g) g.stuck = TB.dist(ox, oy, me.x, me.y) < sp * dt * 0.3 ? (g.stuck || 0) + dt : 0;
        me.dir = TB.faceFor(me.dir, ax.x, ax.y);
        if (me.dir === "left") me.left = true; else if (me.dir === "right") me.left = false;
        me.state = run ? "run" : "walk";
      } else if (me.state === "walk" || me.state === "run") me.state = "idle";
      if (input.pressed("confirm")) { input.consume("confirm"); var w = near(); if (w) pet(w); else talk(); }
      else if (input.pressed("bark")) bark();
      else if (input.pressed("sit")) pose("sit");
      else if (input.pressed("cancel") || input.pressed("menu")) { input.consume("cancel"); input.consume("menu"); more(); }
    } else {
      if (me.state === "walk" || me.state === "run") me.state = "idle";
      if (!ui.busy() && (input.pressed("cancel") || input.pressed("menu"))) { input.consume("cancel"); input.consume("menu"); more(); }
    }
    // where you are, five times a second and only when it has changed
    M.sentT += dt;
    if (M.status === "here" && M.sentT >= 0.2) {
      var msg = ["m", Math.round(me.x), Math.round(me.y), DIRS.indexOf(me.dir), Math.max(0, STATES.indexOf(me.state))], s = msg.join();
      // (and once a minute while you are busy with something else, so that the meadow knows you are awake)
      if (s !== M.last || (M.sentT > 60 && Date.now() - M.acted < 60000)) { M.last = s; M.sentT = 0; M.link.send(msg); }
    }
  };

  function paintGround() {
    ground = document.createElement("canvas"); ground.width = W + PX * 2; ground.height = H + PY * 2;
    var g = ground.getContext("2d"), r = TB.rng(47), x, y, i;
    g.translate(PX, PY);
    for (y = -PY; y < H + PY; y += 16) for (x = -PX; x < W + PX; x += 16) TB.spr(g, "terrain/" + (r() < 0.16 ? "meadow_" + Math.floor(r() * 3) : "grass_" + Math.floor(r() * 4)), x, y, { tl: true });
    // the pond, a ring of bank and then water, in steps of two pixels
    [[4, "#c8b070"], [2, "#a88c58"], [0, "#5ab0d8"], [-6, "#4a9cc8"]].forEach(function (c) {
      g.fillStyle = c[1];
      var a = POND.rx + c[0], b = POND.ry + c[0] * 0.8;
      for (var yy = -Math.ceil(b); yy < b; yy += 2) { var hw = Math.round(a * Math.sqrt(Math.max(0, 1 - (yy * yy) / (b * b))) / 2) * 2; g.fillRect(POND.x - hw, POND.y + yy, hw * 2, 2); }
    });
    for (i = 0; i < 46; i++) { x = 10 + Math.floor(r() * (W - 20)); y = 84 + Math.floor(r() * (H - 90)); if (free(x, y)) TB.spr(g, "nature/" + ["flower_white", "flower_yellow", "flower_pink", "flower_blue", "tallgrass_0"][i % 5], x, y); }
  }

  function say(ctx, p, cx, cy, up) {
    var L = TB.wrap(p.say, 96), w = 0;
    L.forEach(function (l) { w = Math.max(w, TB.measure(l)); });
    var x = TB.clamp(Math.round(p.x - cx - w / 2) - 6, 2, Math.max(2, view.w - w - 14)), h = L.length * 10 + 11, y = Math.max(2, Math.round(p.y - cy) - up - h - 2);
    TB.box(ctx, "ui/panel", x, y, w + 12, h);
    L.forEach(function (l, i) { TB.text(ctx, l, x + 6, y + 6 + i * 10); });
  }

  meadow.draw = function (ctx) {
    if (!M) return;
    if (!ground) paintGround();
    var me = M.me, endX = W + side() - view.w, endY = H + foot() - view.h;
    var cx = Math.round(view.w >= W ? (W - view.w) / 2 : TB.clamp(me.x - view.w / 2, 0, endX)), cy = Math.round(endY <= 0 ? Math.max((H - view.h) / 2, endY) : TB.clamp(me.y - view.h * 0.55, 0, endY));
    M.cx = cx; M.cy = cy;
    ctx.fillStyle = "#7cc05c"; ctx.fillRect(0, 0, view.w, view.h);
    ctx.drawImage(ground, -cx - PX, -cy - PY);
    var L = [], i;
    function thing(key, x, y, o) { L.push({ y: y, f: function () { TB.spr(ctx, key, x - cx, y - cy, o); } }); }
    // a row of trees and the far hills behind them
    for (var row = 0; row < 7; row++) {
      var ty = 74 - row * 24;
      if (ty < cy - 16) break;
      for (i = Math.floor(cx / 26) - 1; i < (cx + view.w) / 26 + 1; i++) { var v = (i * 5 + row * 3 + 700) % 12; thing("nature/" + (v % 4 === 1 ? "tree_0" : v % 3 === 0 ? "pine_1" : "pine_0"), i * 26 + 8 + (row % 2) * 13, ty + (v % 3) * 4); }
    }
    // the blossom tree, and who sleeps under it
    thing("nature/tree_blossom", 262, 178); thing("nature/tree_1", 430, 134); thing("nature/tree_blossom", 40, 200); thing("nature/pine_0", 300, 116); thing("nature/tree_0", 150, 108);
    thing("structures/stupa", 90, 154); thing("nature/reeds_" + (Math.floor(M.t * 1.5) % 2), 424, 254); thing("nature/reeds_" + (Math.floor(M.t * 1.5 + 0.5) % 2), 346, 222); thing("nature/lilypad_flower", 396, 246); thing("nature/lilypad", 370, 252);
    thing("structures/cushion_red", FR.x, FR.y + 1);
    var F = TB.FRANCOIS, fr = { coat: F.coat, markings: F.markings };
    L.push({ y: FR.y + 1.5, f: function () {
      TB.look.draw(ctx, fr, "sleep", "down", M.t, FR.x - cx, FR.y - 4 - cy, false, { shadow: false });
      if (M.frHeart > 0) TB.spr(ctx, "items/heart", FR.x - cx, FR.y - 18 - cy - Math.round((2 - M.frHeart) * 5), { alpha: TB.clamp(M.frHeart, 0, 1) });
      else if (M.t % 5 < 2.6) TB.spr(ctx, "items/bubble_zzz", FR.x + 9 - cx, FR.y - 15 - cy + Math.round(Math.sin(M.t * 2)));
    } });
    function body(p, asleep) {
      L.push({ y: p.y, f: function () {
        var st = p.barkT > 0.1 ? "bark" : p !== me && p.going && p.state !== "run" ? "walk" : p !== me && !p.going && (p.state === "walk" || p.state === "run") ? "idle" : p.state;
        var x = Math.round(p.x - cx), y = Math.round(p.y - cy);
        p.h = TB.look.draw(ctx, p.look, st, p.dir, p.t, x, y, p.left);
        if (p.heartT > 0) TB.spr(ctx, "items/heart", x, y - p.h + 4 - Math.round((2 - p.heartT) * 4), { alpha: TB.clamp(p.heartT, 0, 1) });
        else if (st === "sleep" && (p.t + p.x) % 7 < 2) TB.spr(ctx, "items/bubble_zzz", x + 8, y - (asleep ? 13 : 15));
      } });
    }
    M.naps.forEach(function (n) { body(n, true); });
    for (i in M.people) body(M.people[i]);
    body(me);
    L.sort(function (a, b) { return a.y - b.y; }).forEach(function (o) { o.f(); });
    // petals
    ctx.fillStyle = "#ffd0e0";
    M.petals.forEach(function (p) { var x = (p.x + M.t * p.s) % W, y = (p.y + M.t * p.s * 0.7) % H; ctx.fillRect(Math.round(x + Math.sin(M.t + p.p) * 4 - cx), Math.round(y - cy), 2, 1); });

    // the names of whoever is close, and what is being said
    var w = near(), all = Object.keys(M.people).map(function (k) { return M.people[k]; });
    if (!ui.busy()) {
      all.forEach(function (p) { if (!p.say && TB.dist(p.x, p.y, me.x, me.y) < 70) label(ctx, p.name, p.x - cx, p.y - cy + 4); });
      if (w && (w.fr || w.no < 0)) label(ctx, w.name, w.x === undefined ? FR.x - cx : w.x - cx, (w.y === undefined ? FR.y + 4 : w.y) - cy + 4);
    }
    all.concat([me]).forEach(function (p) { if (p.say) say(ctx, p, cx, cy, (p.h || 20) + 2); });

    // the corner: how many, and the way home
    var n = all.length, txt = M.status === "coming" ? "On the way..." : M.status === "gone" ? "Just you and François" : n ? (n + 1) + " here today" : "You are the first one here";
    TB.box(ctx, "ui/panel_dark", 4, 4, TB.measure(txt) + 14, 16);
    TB.text(ctx, txt, 11, 8, { color: TB.COL.cream });
    if (ui.busy()) return;
    if (input.touch) {
      var bx = view.w - 33, by = view.h - 36;
      btn(ctx, w ? "btn_a" : "btn_blank", bx, by, function () { var q = near(); if (q) pet(q); else talk(); }, w ? null : "items/bubble_dots");
      btn(ctx, "btn_bark", bx - 31, by + 4, bark);
      btn(ctx, "btn_sit", bx - 31, by - 27, function () { pose("sit"); });
      btn(ctx, "btn_blank", bx, by - 31, talk, "items/bubble_dots");
      TB.spr(ctx, "ui/btn_menu", view.w - 26, 0, { tl: true, alpha: 0.9 }); ui.hot(view.w - 26, 0, 26, 24, more);
      var j = input.joy;
      if (j.active) { ctx.fillStyle = "rgba(255,244,220,0.18)"; ctx.fillRect(Math.round(j.sx) - 12, Math.round(j.sy) - 12, 24, 24); ctx.fillStyle = "rgba(255,244,220,0.6)"; ctx.fillRect(Math.round(j.sx + j.x * (j.run ? 22 : 12)) - 4, Math.round(j.sy + j.y * (j.run ? 22 : 12)) - 4, 8, 8); }
    } else {
      var hint = (w ? "Enter: pet " + w.name : "Enter: say something") + "   B: bark   Esc: more";
      TB.box(ctx, "ui/panel_dark", Math.round(view.w / 2 - TB.measure(hint) / 2) - 7, view.h - 19, TB.measure(hint) + 14, 16);
      TB.text(ctx, hint, view.w / 2, view.h - 15, { align: "center", color: TB.COL.cream });
      TB.button(ctx, "More", view.w - 50, 3, 46, more);
    }
  };
  function label(ctx, t, x, y) { TB.text(ctx, t, TB.clamp(Math.round(x), TB.measure(t) / 2 + 2, view.w - TB.measure(t) / 2 - 2), Math.round(y), { align: "center", color: TB.COL.cream, shadow: TB.COL.plum }); }
  function btn(ctx, key, x, y, fn, icon) {
    TB.spr(ctx, "ui/" + key + (ui.isPressed(x, y, 28, 28) ? "_down" : ""), x, y, { tl: true, alpha: 0.92 });
    if (icon) TB.spr(ctx, icon, x + 6, y + 5, { tl: true });
    ui.hot(x, y, 28, 28, fn);
  }
})();
