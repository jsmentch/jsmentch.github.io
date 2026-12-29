/* Little Lions: ping pong against François. One game, first to five.
   TB.pingpong.start({onDone: function (won) {}}) switches to its own scene, plays the game and
   calls onDone exactly once. Everything is kept in table units (x: -1..1 across, y: 0 at his edge
   to 1 at yours) and turned into pixels when drawn, so a resize or a rotation mid-rally is harmless. */
(function () {
  "use strict";
  var TB = window.TB;
  var view = TB.view;
  var clamp = TB.clamp;

  var WIN = 5;          // first to five, no deuce: games stay short
  var XMAX = 1.04;      // how far a dog's centre may slide (1 = the table's side edge)
  var KEY_SPEED = 3.2;  // half-table-widths per second
  var PTR_SPEED = 6.5;
  var MV_REF = 2.6;     // a dog moving this fast counts as "moving flat out" for spin
  var SWING = 0.2;
  var GRAV = 300;       // fake gravity for the ball's arcs

  var COL = {
    out: "#2b1d2a", top: "#2b6f4c", topHi: "#3f8f57", face: "#173a33", faceHi: "#1f5142",
    line: "#e8decb", wood: "#b5804c", woodDk: "#8f5e3a",
    ball: "#ffffff", ballLo: "#b9cee6", bubble: "#fff4dc", bubbleEdge: "#8f5f3d",
  };

  // François between points. Short, dry, dignified. At most 60 characters each.
  var QUIPS = {
    heScores: [
      "Voilà. That is how it is done.",
      "Do not chase it. It is gone.",
      "I was playing before you had teeth.",
      "A small lesson. No charge.",
      "You blinked. I noticed.",
      "The corner. Always the corner.",
      "Bon. We continue.",
      "I would apologise, but I am not sorry.",
      "Watch the ball. Not my ears. The ball.",
      "Experience, mon ami. It is unkind to the young.",
    ],
    youScore: [
      "Hm. Acceptable.",
      "The sun moved. I shall allow it.",
      "A lucky bounce. The table is old.",
      "Bien joué. Do not get used to it.",
      "I was thinking about lunch. It happens.",
      "You have been practising. How irritating.",
      "That one had spin. Who taught you spin?",
      "Noted. It will not happen twice.",
      "My paddle slipped. It is a paw. Paws slip.",
      "Good. Now do it while I am paying attention.",
    ],
    // he missed because he was sure he heard a hot-air balloon
    balloon: [
      "Pardon. I thought I heard a balloon.",
      "Was that a balloon? No? Stay alert anyway.",
      "Something hissed. Balloons hiss. I had to check.",
      "A lookout is never off duty. Even mid-rally.",
    ],
  };
  var bags = {};
  function quip(kind) {
    var bag = bags[kind];
    if (!bag || !bag.length) {
      bag = bags[kind] = TB.shuffle(QUIPS[kind].slice());
      // never the same line twice running
      if (bag.length > 1 && bag[bag.length - 1] === bags["last_" + kind]) bag.unshift(bag.pop());
    }
    return (bags["last_" + kind] = bag.pop());
  }

  var DOWN_WALK = ["tibbie/down_walk_0", "tibbie/down_walk_1", "tibbie/down_walk_2", "tibbie/down_walk_3"];
  var UP_WALK = ["tibbie/up_walk_0", "tibbie/up_walk_1", "tibbie/up_walk_2", "tibbie/up_walk_3"];
  var GRASS = ["terrain/grass_0", "terrain/grass_1", "terrain/grass_2", "terrain/grass_3"];
  var WOOD = ["terrain/wood_0", "terrain/wood_1"];
  var FLOWERS = ["nature/flower_white", "nature/flower_yellow", "nature/flower_pink", "nature/flower_blue", "nature/flower_red"];

  function firstKey(cands, fallback) {
    for (var i = 0; i < cands.length; i++) if (TB.has(cands[i])) return cands[i];
    return fallback;
  }
  function tileHash(tx, ty) {
    var h = Math.imul(tx * 374761393 + ty * 668265263 + 12345, 1274126177);
    return ((h ^ (h >>> 15)) >>> 0) % 997;
  }
  function rnd(lo, hi) { return lo + Math.random() * (hi - lo); }

  var G = null;          // the match in progress
  var onDone = null;
  var finished = true;   // onDone has been called (or there is no match)

  // ---------------------------------------------------------------- layout
  var layCache = null;
  function layout() {
    var w = view.w, h = view.h;
    if (layCache && layCache.vw === w && layCache.vh === h) return layCache;
    function fit(topM, botM) {
      var th = Math.min(320, Math.max(64, h - topM - botM));
      var tw = Math.round(th * 0.6);
      var maxW = Math.max(40, w - 44);
      if (tw > maxW) { tw = maxW; th = Math.round(tw / 0.6); }
      return { th: th, tw: tw, topM: topM, botM: botM };
    }
    // Where his one-liners go decides how much room the top needs:
    // beside the table (wide views), over his head (upright phones), or, when a small squarish
    // window leaves room for neither, across the top of the table between points.
    var a = fit(40, 30), g = a, quipAt;
    if ((w - a.tw) / 2 >= 96) quipAt = "side";
    else {
      var b = fit(78, 34);
      if (b.th >= a.th * 0.75) { g = b; quipAt = "above"; } else quipAt = "over";
    }
    var L = { vw: w, vh: h, quipAt: quipAt };
    L.tw = g.tw - (g.tw % 2);
    L.th = g.th;
    var spare = Math.max(0, h - g.topM - g.botM - L.th);
    // on a phone leave the spare room at the bottom, where the thumb is
    L.top = g.topM + Math.round(spare * (quipAt === "above" ? 0.35 : 0.5));
    L.bottom = L.top + L.th;
    L.left = Math.round((w - L.tw) / 2);
    L.right = L.left + L.tw;
    L.half = L.tw / 2;
    L.cx = L.left + L.half;
    L.netY = L.top + Math.round(L.th / 2);
    L.zs = clamp(L.th / 180, 0.7, 1.35);
    L.reach = clamp(15 / L.half, 0.2, 0.36);     // how far from a dog's centre the paddle gets
    L.lineF = -4 / L.th;                          // where his paddle meets the ball
    L.lineP = 1 + 10 / L.th;                      // and yours
    L.fFeet = L.top + 3;
    L.pFeet = L.bottom + 24;
    // the terrace the table stands on
    var dm = clamp(L.left - 4, 6, 20);
    L.deck = { x: L.left - dm, y: L.top - 27, w: L.tw + dm * 2, h: L.th + 27 + 33 };
    // scores flank the net in the left margin; names only where there is room for them
    L.names = L.left >= 76;
    L.scx = L.names ? L.deck.x - Math.round(Math.min(36, L.deck.x / 2)) : Math.max(8, Math.floor(L.left / 2));
    // forfeit: out of the thumb's way
    var fw = TB.measure("Forfeit") + 14;
    L.forfeit = quipAt === "side" ? { x: w - fw - 4, y: h - 20, w: fw, h: 16 } : { x: w - fw - 3, y: 3, w: fw, h: 16 };
    // pack tibbies watch from the grass on the right, if there is grass on the right
    var sx0 = L.deck.x + L.deck.w + 12;
    L.specX = sx0;
    L.specN = clamp(Math.floor((w - 8 - sx0) / 20) + 1, 0, 3);
    if (w - sx0 < 10) L.specN = 0;
    layCache = L;
    return L;
  }

  // ---------------------------------------------------------------- match state
  function newDog() { return { x: 0, v: 0, side: 1, swing: 0, swingPx: 0, swingZ: 0, hop: 0, joy: 0 }; }

  function newMatch() {
    var wins = (TB.state && TB.state.stats && TB.state.stats.pingpongWins) || 0;
    var k = clamp(wins, 0, 12) / 12; // he takes you more seriously the more you beat him
    var ptr = TB.input.pointer;
    var g = {
      cfg: {
        vmax: TB.lerp(2.1, 2.8, k),        // his top speed
        react: TB.lerp(0.28, 0.18, k),     // seconds before he starts after your hit
        e0: TB.lerp(0.42, 0.27, k),        // his aiming error, in paddle-reaches...
        e1: TB.lerp(0.07, 0.04, k),        // ...and how it grows with every hit of the rally
        attack: TB.lerp(0.45, 0.72, k),    // how often he places the ball away from you
        distract: TB.lerp(0.08, 0.04, k),  // was that a balloon?
        pace0: TB.lerp(0.88, 0.96, k),     // table lengths per second at the serve
        paceMax: TB.lerp(2.0, 2.25, k),
        growth: 1.075,
      },
      phase: "serve", t: 0, clock: 0, serveLen: 1.95, count: 0, intro: true,
      score: { p: 0, f: 0 }, pop: { p: 0, f: 0 },
      points: 0, server: "p", rally: 0, pace: 0, final: false,
      P: newDog(), F: newDog(),
      ball: { live: false, dir: 1, p: 0, T: 1, x0: 0, xe: 0, curve: 0, pb: 0.7, pEnd: 1.2, pStop: 1.3, h0: 7, HA: 12, HB: 8, x: 0, y: 0.5, z: 0 },
      ai: { rest: 0, aim: 0, react: 0, distract: 0, lookDir: 1, wasDistracted: false, distractShot: false },
      ctrl: "keys", ptrX: ptr.x, ptrY: ptr.y, ptrWasDown: ptr.down, ptrBlocked: ptr.down,
      steer: 0, keyX: ptr.x, // where the pointer last asked the dog to stand (table units); where it was when the keys last steered
      quip: null, emote: null, marks: [], trail: [], spark: null, cheer: 0,
      dance: false, crowd: [],
    };
    g.pace = g.cfg.pace0;
    // who is watching: the tibbies walking with you first, then the rest of the pack
    try {
      var st = TB.state, ids = (st.followers || []).concat(Object.keys(st.pack || {})), seen = {};
      for (var i = 0; i < ids.length && g.crowd.length < 3; i++) {
        var id = ids[i];
        if (seen[id] || id === "francois") continue;
        seen[id] = 1;
        var def = TB.game && TB.game.dogDef && TB.game.dogDef(id);
        if (def && def.coat) g.crowd.push({ coat: def.coat, markings: def.markings, phase: Math.random() * 6 });
      }
    } catch (e) { g.crowd = []; }
    return g;
  }

  function finish(won) {
    if (finished) return;
    finished = true;
    var cb = onDone;
    onDone = null;
    if (cb) cb(!!won);
  }

  function askForfeit() {
    // (once the last point is scored the match is decided: no throwing away a win by accident)
    if (finished || !G || G.phase === "over" || G.final || TB.ui.busy()) return;
    // "Keep playing" comes first, so a stray key press never throws the match
    TB.menu({
      title: "Forfeit the match?", desc: false, width: Math.max(120, TB.measure("Forfeit the match?", "b") + 24),
      items: [
        { label: "Keep playing" },
        { label: "Forfeit", onPick: function () { finish(false); } },
      ],
    });
  }

  // ---------------------------------------------------------------- the ball
  // A shot is one curve from the hitter's edge (p = 0) to the receiver's (p = 1), bouncing once
  // on the receiver's half at p = pb. Past p = 1 it has been missed and drops off the end.
  function ballAt(b, p, L, out) {
    var from = b.dir > 0 ? L.lineF : L.lineP, to = b.dir > 0 ? L.lineP : L.lineF, u, z;
    out.x = b.x0 + (b.xe - b.x0) * p + b.curve * Math.sin(Math.PI * p);
    out.y = from + (to - from) * p;
    if (p < b.pb) { u = p / b.pb; z = b.h0 * (1 - u) + b.HA * 4 * u * (1 - u); }
    else if (p < b.pEnd) { u = (p - b.pb) / (b.pEnd - b.pb); z = b.HB * 4 * u * (1 - u); }
    else if (p < b.pStop) { u = (p - b.pEnd) / (b.pStop - b.pEnd); z = b.HB * 1.2 * u * (1 - u); }
    else z = 0;
    out.z = z;
    return out;
  }

  var tmp = { x: 0, y: 0, z: 0 };
  var TL = { tl: true }; // shared options for the ground tiles

  function awayFromPlayer(lo, hi) {
    var px = G.P.x, s = px > 0.1 ? -1 : px < -0.1 ? 1 : Math.random() < 0.5 ? -1 : 1;
    return s * rnd(lo, hi);
  }

  // side "p" or "f" hits (or serves) the ball
  function strike(side, serve, L) {
    var b = G.ball, cfg = G.cfg, dog = side === "p" ? G.P : G.F;
    var mv = clamp(dog.v / MV_REF, -1, 1), x0, xe, off = 0, h0 = 7;
    if (serve) {
      x0 = clamp(dog.x + dog.side * (8 / L.half), -0.94, 0.94);
      xe = side === "f" ? awayFromPlayer(0.25, 0.75) : x0 * 0.4 + mv * 0.5 + rnd(-0.15, 0.15);
    } else {
      // where the ball meets the paddle sets the angle; a moving dog adds to it
      x0 = b.xe;
      h0 = ballAt(b, 1, L, tmp).z; // the height it arrived at
      off = clamp((x0 - dog.x) / L.reach, -1, 1);
      xe = x0 * 0.5 + off * 1.1 + mv * 0.3;
      G.pace = Math.min(cfg.paceMax, G.pace * cfg.growth);
      dog.side = x0 >= dog.x ? 1 : -1;
    }
    xe = clamp(xe, -0.95, 0.95);
    var speed = G.pace * (serve ? 0.88 : 1) * (1 + 0.14 * Math.abs(mv));
    b.live = true; b.dir = side === "p" ? -1 : 1; b.p = 0; b.T = 1 / speed;
    b.x0 = x0; b.xe = xe;
    b.pb = 0.69 + Math.random() * 0.08 + clamp((speed - 0.8) * 0.03, 0, 0.03);
    b.pEnd = b.pb + (1 - b.pb) * 1.5;
    b.pStop = b.pEnd + 0.14;
    var tA = b.pb * b.T, tB = (b.pEnd - b.pb) * b.T;
    b.h0 = h0;
    b.HA = clamp(GRAV * tA * tA / 8, 8, 24);   // slow balls loop, fast ones skim
    b.HB = clamp(GRAV * tB * tB / 8, 6, 14);
    // spin bends the flight but never moves where it lands; keep the bounce on the table
    var xb = x0 + (xe - x0) * b.pb, s = Math.sin(Math.PI * b.pb);
    b.curve = clamp(mv * 0.2 + off * 0.03, (-0.93 - xb) / s, (0.93 - xb) / s);
    G.trail.length = 0;

    dog.swing = SWING;
    dog.swingPx = serve ? dog.side * 8 : (x0 - dog.x) * L.half;
    dog.swingZ = h0 * L.zs;
    G.rally++;
    G.spark = { x: x0, side: side, z: h0, t: 0.1 };
    TB.sfx(side === "p" ? "ping" : "pong", { pitch: 0.92 + (speed - 0.8) * 0.22 });

    var ai = G.ai;
    if (side === "p") {
      // François reads the shot. He means to meet it a little off-centre to send it where he
      // wants, and his aim wanders more the longer the rally goes on.
      ai.react = cfg.react * rnd(0.85, 1.25);
      var want = Math.random() < cfg.attack ? awayFromPlayer(0.45, 0.95) : xe * 0.5 + rnd(-0.3, 0.3);
      var wantOff = clamp((want - xe * 0.5) / 1.1, -0.6, 0.6);
      var err = rnd(-1, 1) * (cfg.e0 + cfg.e1 * G.rally);
      ai.aim = clamp(xe - (wantOff + err) * L.reach, -XMAX, XMAX);
      ai.distractShot = false;
      if (!serve && G.rally >= 3 && !ai.wasDistracted && Math.random() < cfg.distract) {
        ai.distract = rnd(0.45, 0.85);
        ai.wasDistracted = true; ai.distractShot = true;
        ai.lookDir = Math.random() < 0.5 ? -1 : 1;
        G.emote = { key: Math.random() < 0.7 ? "items/bubble_exclaim" : "items/bubble_dots", t: ai.distract + 0.35 };
      }
    } else {
      ai.rest = clamp(x0 * 0.2 + rnd(-0.18, 0.18), -0.5, 0.5);
    }
  }

  function miss(recv) {
    var scorer = recv === "p" ? "f" : "p";
    G.score[scorer]++;
    G.pop[scorer] = 0.5;
    G.final = G.score[scorer] >= WIN;
    G.phase = "point"; G.t = 0;
    if (scorer === "f") { G.F.joy = 1.1; TB.sfx("point", { pitch: 0.7 }); }
    else { G.cheer = 1; G.P.hop = 0.35; TB.sfx("point"); }
    G.emote = null;
    if (!G.final) {
      var kind = scorer === "f" ? "heScores" : G.ai.distractShot ? "balloon" : "youScore";
      G.quip = { text: quip(kind), t: 2.1, life: 2.1 };
    } else if (scorer === "f") {
      // the tibbie dance: up on his hind legs. He rarely does it. A shutout earns it.
      G.dance = G.score.p === 0 || Math.random() < 0.3;
    }
  }

  function nextServe() {
    G.points++;
    G.server = G.points % 2 === 0 ? "p" : "f";
    G.phase = "serve"; G.t = 0; G.serveLen = 1.05; G.count = 0; G.intro = false;
    G.rally = 0; G.pace = G.cfg.pace0;
    G.ball.live = false; G.trail.length = 0;
    G.ai.wasDistracted = false; G.ai.distractShot = false; G.ai.distract = 0;
    G.ai.rest = G.server === "f" ? rnd(-0.4, 0.4) : rnd(-0.12, 0.12);
  }

  function stepBall(dt, L) {
    var b = G.ball;
    if (!b.live) return;
    var prev = b.p;
    b.p = Math.min(b.pStop, b.p + dt / b.T);
    if (prev < b.pb && b.p >= b.pb) {
      ballAt(b, b.pb, L, tmp);
      G.marks.push({ x: tmp.x, y: tmp.y, t: 0 });
      TB.sfx("bounce", { pitch: 0.95 + Math.random() * 0.1 });
    }
    if (G.phase === "rally" && prev < 1 && b.p >= 1) {
      var recv = b.dir > 0 ? "p" : "f", dog = recv === "p" ? G.P : G.F;
      if (Math.abs(b.xe - dog.x) <= L.reach) strike(recv, false, L);
      else miss(recv);
    } else if (prev < b.pEnd && b.p >= b.pEnd) {
      TB.sfx("bounce", { pitch: 0.8, vol: 0.5 });
    }
    ballAt(b, b.p, L, b);
    if (G.pace > 1.05 && b.p < 1) {
      G.trail.push(b.x, b.y, b.z);
      if (G.trail.length > 9) G.trail.splice(0, 3);
    } else if (G.trail.length) G.trail.splice(0, 3);
  }

  // ---------------------------------------------------------------- the dogs
  function inRect(p, r) { return p.x >= r.x && p.x < r.x + r.w && p.y >= r.y && p.y < r.y + r.h; }

  function updatePlayer(dt, L) {
    var P = G.P, inp = TB.input, ptr = inp.pointer;
    var kx = (inp.held("right") ? 1 : 0) - (inp.held("left") ? 1 : 0);
    var moved = Math.abs(ptr.x - G.ptrX) > 0.3 || Math.abs(ptr.y - G.ptrY) > 0.3;
    // a press that starts on the forfeit button is not steering, nor is anything else over it
    // (a second finger, or the frame the first one lets go)
    var onButton = inRect(ptr, L.forfeit), blocked = G.ptrBlocked || onButton;
    if (ptr.down && !G.ptrWasDown) blocked = G.ptrBlocked = onButton;
    else if (!ptr.down) G.ptrBlocked = false;
    G.ptrWasDown = ptr.down; G.ptrX = ptr.x; G.ptrY = ptr.y;
    if (kx) { G.ctrl = "keys"; G.keyX = ptr.x; }
    else if (ptr.x >= 0 && !blocked && (ptr.down || (moved && (G.ctrl === "ptr" || Math.abs(ptr.x - G.keyX) > 8)))) {
      // The dog goes where the pointer last steered it, not to wherever the pointer happens to be:
      // a tap on Forfeit or on the "Keep playing" row must not send it running there.
      // A mouse nudged while the keys are steering (a palm on the trackpad) is ignored too.
      G.ctrl = "ptr";
      G.steer = (ptr.x - L.cx) / L.half;
    }
    var want, ease;
    if (G.ctrl === "ptr") {
      var tx = clamp(G.steer, -XMAX, XMAX);
      want = clamp((tx - P.x) * 16, -PTR_SPEED, PTR_SPEED);
      ease = 30;
    } else { want = kx * KEY_SPEED; ease = 16; }
    P.v += (want - P.v) * Math.min(1, dt * ease);
    if (Math.abs(P.v) < 0.01) P.v = 0;
    P.x += P.v * dt;
    if (P.x > XMAX) { P.x = XMAX; if (P.v > 0) P.v = 0; }
    if (P.x < -XMAX) { P.x = -XMAX; if (P.v < 0) P.v = 0; }
  }

  function updateFrancois(dt) {
    var F = G.F, ai = G.ai, b = G.ball, cfg = G.cfg;
    var target = ai.rest, top = cfg.vmax * 0.55;
    if (ai.distract > 0) {
      ai.distract -= dt; target = F.x; top = 0;          // frozen, listening
    } else if (G.phase === "rally" && b.live && b.dir < 0) {
      if (ai.react > 0) ai.react -= dt;
      else { target = ai.aim; top = cfg.vmax; }
    } else if (G.phase === "over" || F.joy > 0) {
      target = F.x; top = 0;
    }
    var want = clamp((target - F.x) * 9, -top, top);
    F.v += (want - F.v) * Math.min(1, dt * 14);
    if (Math.abs(F.v) < 0.01) F.v = 0;
    F.x = clamp(F.x + F.v * dt, -XMAX, XMAX);
  }

  function tickDog(d, dt) {
    if (d.swing > 0) d.swing = Math.max(0, d.swing - dt);
    if (d.hop > 0) d.hop = Math.max(0, d.hop - dt);
    if (d.joy > 0) d.joy = Math.max(0, d.joy - dt);
  }

  // ---------------------------------------------------------------- update
  function update(dt) {
    if (!G || finished) return;
    var ptr = TB.input.pointer;
    if (TB.ui.busy()) { G.ptrX = ptr.x; G.ptrY = ptr.y; G.ptrWasDown = ptr.down; G.ptrBlocked = ptr.down; return; }
    var L = layout(), i;
    if (TB.input.pressed("cancel") && G.phase !== "over") { TB.input.consume("cancel"); askForfeit(); return; }

    G.clock += dt; G.t += dt;
    tickDog(G.P, dt); tickDog(G.F, dt);
    if (G.pop.p > 0) G.pop.p -= dt;
    if (G.pop.f > 0) G.pop.f -= dt;
    if (G.cheer > 0) G.cheer -= dt;
    if (G.quip && (G.quip.t -= dt) <= 0) G.quip = null;
    if (G.emote && (G.emote.t -= dt) <= 0) G.emote = null;
    if (G.spark && (G.spark.t -= dt) <= 0) G.spark = null;
    for (i = G.marks.length - 1; i >= 0; i--) if ((G.marks[i].t += dt) > 0.3) G.marks.splice(i, 1);

    if (G.phase !== "over") updatePlayer(dt, L);
    updateFrancois(dt);

    if (G.phase === "serve") {
      var left = G.serveLen - G.t, n = Math.ceil(left / (G.serveLen / 3));
      if (n !== G.count && n >= 1) { G.count = n; TB.sfx("move", { pitch: 0.9 }); }
      if (left <= 0) { G.phase = "rally"; G.t = 0; strike(G.server, true, L); }
    } else if (G.phase === "rally") {
      stepBall(dt, L);
    } else if (G.phase === "point") {
      stepBall(dt, L);
      if (G.t > (G.final ? 1.25 : 0.95)) {
        if (G.final) {
          G.phase = "over"; G.t = 0; G.quip = null; G.emote = null;
          TB.sfx(G.score.p > G.score.f ? "win" : "lose");
        } else nextServe();
      }
    } else if (G.phase === "over") {
      if (G.t > 0.8 && TB.input.pressed("confirm")) {
        TB.input.consume("confirm");
        finish(G.score.p > G.score.f);
      }
    }
  }

  // ---------------------------------------------------------------- drawing
  function rectsTouch(ax, ay, aw, ah, r) { return ax < r.x + r.w && ax + aw > r.x && ay < r.y + r.h && ay + ah > r.y; }

  function drawGround(ctx, L) {
    var w = view.w, h = view.h, tx, ty, r, key, D = L.deck;
    if (TB.has(GRASS[0])) {
      for (ty = 0; ty * 16 < h; ty++) for (tx = 0; tx * 16 < w; tx++) {
        r = tileHash(tx, ty) % 16;
        key = GRASS[r < 10 ? 0 : r < 12 ? 1 : r < 14 ? 2 : 3];
        TB.spr(ctx, TB.has(key) ? key : GRASS[0], tx * 16, ty * 16, TL);
      }
    } else { ctx.fillStyle = "#58a84a"; ctx.fillRect(0, 0, w, h); }
    // a few flowers, away from the terrace and from anything you need to read
    for (ty = 0; ty * 16 < h; ty++) for (tx = 0; tx * 16 < w; tx++) {
      r = tileHash(tx + 31, ty + 17);
      if (r % 9 !== 0) continue;
      var fx = tx * 16, fy = ty * 16;
      key = FLOWERS[r % FLOWERS.length];
      if (!TB.has(key)) continue;
      if (rectsTouch(fx - 2, fy - 2, 20, 20, D) || rectsTouch(fx, fy, 16, 16, L.forfeit)) continue;
      if (L.names && fx < D.x && fy > L.netY - 60 && fy < L.netY + 46) continue;
      if (L.quipAt === "side" && fx >= L.right && fy < L.top + 34) continue;
      if (G.crowd.length && fx > D.x + D.w && fy > L.netY - 30 && fy < L.netY + 26) continue;
      TB.spr(ctx, key, fx + 8, fy + 15);
    }
    // the terrace: planks, a lip along the front, a soft shadow on the grass
    ctx.fillStyle = "rgba(28,20,32,0.22)";
    ctx.fillRect(D.x + 2, D.y + D.h + 3, D.w, 2);
    ctx.fillStyle = COL.out;
    ctx.fillRect(D.x - 1, D.y - 1, D.w + 2, D.h + 5);
    if (TB.has(WOOD[0])) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(D.x, D.y, D.w, D.h);
      ctx.clip();
      for (ty = 0; ty * 16 < D.h; ty++) for (tx = 0; tx * 16 < D.w; tx++) {
        key = WOOD[tileHash(tx, ty + 7) % 2];
        TB.spr(ctx, TB.has(key) ? key : WOOD[0], D.x + tx * 16, D.y + ty * 16, TL);
      }
      ctx.restore();
    } else { ctx.fillStyle = COL.wood; ctx.fillRect(D.x, D.y, D.w, D.h); }
    ctx.fillStyle = COL.woodDk;
    ctx.fillRect(D.x, D.y + D.h, D.w, 3);
    ctx.fillStyle = "rgba(43,29,42,0.3)";
    ctx.fillRect(D.x, D.y + D.h + 2, D.w, 1);
  }

  function drawTable(ctx, L) {
    var x = L.left, y = L.top, w = L.tw, h = L.th, i;
    // legs
    for (i = 0; i < 2; i++) {
      var lx = i ? x + w - 9 : x + 5;
      ctx.fillStyle = COL.out; ctx.fillRect(lx - 1, y + h + 6, 6, 9);
      ctx.fillStyle = COL.wood; ctx.fillRect(lx, y + h + 6, 4, 8);
      ctx.fillStyle = COL.woodDk; ctx.fillRect(lx + 3, y + h + 6, 1, 8);
    }
    // top and front face
    ctx.fillStyle = COL.out; ctx.fillRect(x - 1, y - 1, w + 2, h + 8);
    ctx.fillStyle = COL.face; ctx.fillRect(x, y + h, w, 6);
    ctx.fillStyle = COL.faceHi; ctx.fillRect(x, y + h, w, 2);
    ctx.fillStyle = COL.top; ctx.fillRect(x, y, w, h);
    // light from the top-left
    ctx.fillStyle = COL.topHi;
    ctx.fillRect(x + 2, y + 2, w - 4, 1);
    ctx.fillRect(x + 2, y + 2, 1, h - 4);
    // lines
    ctx.fillStyle = COL.line;
    ctx.fillRect(x, y, w, 1); ctx.fillRect(x, y + h - 1, w, 1);
    ctx.fillRect(x, y, 1, h); ctx.fillRect(x + w - 1, y, 1, h);
    ctx.fillStyle = "rgba(232,222,203,0.55)";
    ctx.fillRect(Math.round(L.cx) - 1, y + 1, 1, h - 2);
    // net: a shadow on the table, the mesh, the white tape, a post each side
    var ny = L.netY;
    ctx.fillStyle = "rgba(23,58,51,0.75)"; ctx.fillRect(x, ny + 1, w, 2);
    ctx.fillStyle = "rgba(217,213,214,0.6)"; ctx.fillRect(x - 2, ny - 3, w + 4, 4);
    ctx.fillStyle = "#ffffff"; ctx.fillRect(x - 2, ny - 4, w + 4, 1);
    ctx.fillStyle = COL.out;
    ctx.fillRect(x - 4, ny - 5, 2, 7); ctx.fillRect(x + w + 2, ny - 5, 2, 7);
  }

  function drawShadow(ctx, x, y) {
    ctx.fillStyle = "rgba(28,20,32,0.28)";
    ctx.fillRect(x - 7, y - 1, 14, 2);
    ctx.fillRect(x - 5, y - 2, 10, 4);
  }

  // x,y is the centre of the paddle's face. The sheet's paddle has a ball tucked in its corner,
  // so it is drawn in two pieces that leave the ball out.
  function drawPaddle(ctx, x, y, flip) {
    var f = TB.frame("items/paddle");
    x = Math.round(x); y = Math.round(y);
    if (!f || f.w !== 16 || f.h !== 16) {
      ctx.fillStyle = COL.out; ctx.fillRect(x - 4, y - 4, 8, 8);
      ctx.fillStyle = "#d24f40"; ctx.fillRect(x - 3, y - 3, 6, 6);
      ctx.fillStyle = COL.wood; ctx.fillRect(x + (flip ? -5 : 3), y + 3, 2, 4);
      return;
    }
    ctx.save();
    ctx.translate(x, y);
    if (flip) ctx.scale(-1, 1);
    ctx.drawImage(f.img, f.x, f.y, 11, 7, -5, -6, 11, 7);
    ctx.drawImage(f.img, f.x, f.y + 7, 16, 9, -5, 1, 16, 9);
    ctx.restore();
  }

  // where a dog's paddle is right now: at rest by its side, or reaching for the ball
  function paddlePos(d, dogX, restY, lineY, out) {
    var k = d.swing / SWING;
    k *= k;
    out.x = TB.lerp(dogX + d.side * 15, dogX + d.swingPx, k);
    out.y = TB.lerp(restY, lineY - d.swingZ + 2, k);
    return out;
  }
  var pad = { x: 0, y: 0 };

  // the ball itself: a small white square with a soft dark rim. bx,by is its top-left.
  function ballSquare(ctx, bx, by, size) {
    ctx.fillStyle = "rgba(43,29,42,0.6)";
    ctx.fillRect(bx - 1, by, size + 2, size); ctx.fillRect(bx, by - 1, size, size + 2);
    ctx.fillStyle = COL.ball; ctx.fillRect(bx, by, size, size);
    ctx.fillStyle = COL.ballLo; ctx.fillRect(bx, by + size - 1, size, 1);
  }

  // waiting on the server's paddle
  function drawRestingBall(ctx, L, x, y) {
    var size = L.zs >= 1 ? 4 : 3;
    ballSquare(ctx, Math.round(x) - (size >> 1), Math.round(y + Math.sin(G.clock * 7) * 1.2) - size + 1, size);
  }

  function drawFrancois(ctx, L) {
    var F = G.F, x = Math.round(L.cx + F.x * L.half), y = L.fFeet, key, flip = false, z = 0;
    var over = G.phase === "over", heWon = G.score.f > G.score.p, lineY = Math.round(L.top + L.lineF * L.th);
    var img = TB.coatImage(TB.FRANCOIS.coat, TB.FRANCOIS.markings);
    var beat = Math.floor(G.clock * 6) % 2;
    if (G.ai.distract > 0) {
      key = "tibbie/side_idle"; flip = G.ai.lookDir < 0;
    } else if (G.final && heWon && G.dance && TB.has("tibbie/dance_0")) {
      // the tibbie dance: up on his hind legs
      key = firstKey(["tibbie/dance_" + (Math.floor(G.clock * 5) % (TB.has("tibbie/dance_3") ? 4 : 2))], "tibbie/dance_0");
    } else if (F.joy > 0 || (over && heWon)) {
      // a point for him: the happy hop if the sheet has it, a wag if it has that, a small bounce if not
      key = firstKey(["tibbie/happy_" + beat, "tibbie/sit_down_wag_" + beat], "");
      if (!key) { key = "tibbie/down_idle"; z = Math.abs(Math.sin(G.clock * 11)) * 3; }
    } else if (over) {
      key = firstKey(["tibbie/sit_down"], "tibbie/down_idle");
    } else if (Math.abs(F.v) > 0.3) {
      key = firstKey([DOWN_WALK[Math.floor(G.clock * 9) % 4]], "tibbie/down_idle");
    } else key = "tibbie/down_idle";
    drawShadow(ctx, x, y);
    TB.spr(ctx, key, x, y + 2 - Math.round(z), { img: img, flip: flip });
    paddlePos(F, x, y - 9 - Math.round(z), lineY, pad);
    drawPaddle(ctx, pad.x, pad.y, pad.x >= x);
    if (G.phase === "serve" && G.server === "f") drawRestingBall(ctx, L, pad.x + (pad.x >= x ? 1 : -1), pad.y - 7);
    return x;
  }

  function drawPlayer(ctx, L) {
    var P = G.P, x = Math.round(L.cx + P.x * L.half), y = L.pFeet, key, z = 0;
    var over = G.phase === "over", won = G.score.p > G.score.f;
    var st = TB.state || {};
    var img = TB.coatImage(st.coat || "cream", TB.playerMarkings ? TB.playerMarkings() : st.markings);
    if (over && won) {
      // turn round and take a bow
      key = firstKey(["tibbie/happy_" + (Math.floor(G.clock * 6) % 2)], "");
      if (!key) { key = "tibbie/down_idle"; z = Math.abs(Math.sin(G.clock * 10)) * 4; }
    } else if (over) {
      key = firstKey(["tibbie/sit_up"], "tibbie/up_idle");
    } else if (Math.abs(P.v) > 0.3) {
      key = firstKey([UP_WALK[Math.floor(G.clock * 10) % 4]], "tibbie/up_idle");
    } else key = "tibbie/up_idle";
    if (P.hop > 0) z = Math.sin((P.hop / 0.35) * Math.PI) * 4;
    drawShadow(ctx, x, y);
    if (st.as) TB.look.draw(ctx, TB.look.mine(st), over ? (won ? "happy" : "sit") : Math.abs(P.v) > 0.3 ? "walk" : "idle", over ? "down" : "up", G.clock, x, y - Math.round(z), P.v < 0, { shadow: false });
    else TB.spr(ctx, key, x, y + 2 - Math.round(z), { img: img });
    paddlePos(P, x, y - 11 - Math.round(z), Math.round(L.top + L.lineP * L.th), pad);
    drawPaddle(ctx, pad.x, pad.y, pad.x >= x);
    if (G.phase === "serve" && G.server === "p") drawRestingBall(ctx, L, pad.x + (pad.x >= x ? 1 : -1), pad.y - 7);
  }

  function drawCrowd(ctx, L) {
    var n = Math.min(G.crowd.length, L.specN);
    for (var i = 0; i < n; i++) {
      var c = G.crowd[i], x = L.specX + i * 20, y = L.netY + 2 + (i % 2) * 12, z = 0;
      if (G.cheer > 0) z = Math.abs(Math.sin((G.cheer + c.phase) * 9)) * 3;
      var key = firstKey(G.cheer > 0 ? ["tibbie/happy_" + (Math.floor(G.clock * 6 + i) % 2), "tibbie/sit_down"] : ["tibbie/sit_down"], "tibbie/down_idle");
      drawShadow(ctx, x, y);
      TB.spr(ctx, key, x, y + 2 - Math.round(z), { img: TB.coatImage(c.coat, c.markings) });
    }
  }

  function drawBall(ctx, L, behind) {
    var b = G.ball;
    if (!b.live) return;
    var past = b.p > 1, far = b.dir < 0;
    // a ball that has got past François is behind him; everything else is in front
    if ((past && far) !== behind) return;
    var sx = Math.round(L.cx + b.x * L.half), sy = Math.round(L.top + b.y * L.th);
    var z = Math.round(b.z * L.zs), drop = 0, i;
    var onTable = b.y >= 0 && b.y <= 1 && Math.abs(b.x) <= 1;
    if (past && !far) drop = Math.round(9 * clamp((b.p - 1) / (b.pEnd - 1), 0, 1)); // off the end, down to the terrace
    var size = (L.zs >= 1 ? 4 : 3) + (z > 12 * L.zs ? 1 : 0);
    if (onTable) {
      ctx.fillStyle = "rgba(12,28,28,0.6)";
      ctx.fillRect(sx - 2, sy, size + 1, 2);
    } else if (b.y > 1) {
      // past your end of the table: the shadow falls on the planks below
      ctx.fillStyle = "rgba(28,20,32,0.3)";
      ctx.fillRect(sx - 2, sy + 9, size + 1, 2);
    }
    // speed streak
    for (i = 0; i + 2 < G.trail.length - 3; i += 3) {
      ctx.fillStyle = i === 0 && G.trail.length > 6 ? "rgba(255,255,255,0.18)" : "rgba(255,255,255,0.32)";
      ctx.fillRect(Math.round(L.cx + G.trail[i] * L.half) - 1, Math.round(L.top + G.trail[i + 1] * L.th - G.trail[i + 2] * L.zs) - 2, 2, 2);
    }
    ballSquare(ctx, sx - (size >> 1), sy - z + drop - size + 1, size);
  }

  function drawMarks(ctx, L) {
    for (var i = 0; i < G.marks.length; i++) {
      var m = G.marks[i], k = m.t / 0.3;
      var sx = Math.round(L.cx + m.x * L.half), sy = Math.round(L.top + m.y * L.th), r = 2 + Math.round(k * 5);
      ctx.fillStyle = "rgba(255,255,255," + (0.6 * (1 - k)).toFixed(2) + ")";
      ctx.fillRect(sx - r - 1, sy, 2, 1); ctx.fillRect(sx + r, sy, 2, 1);
      ctx.fillRect(sx - 1, sy - Math.round(r / 2) - 1, 2, 1); ctx.fillRect(sx - 1, sy + Math.round(r / 2) + 1, 2, 1);
    }
    var s = G.spark;
    if (s) {
      var px = Math.round(L.cx + s.x * L.half), py = Math.round(L.top + (s.side === "p" ? L.lineP : L.lineF) * L.th - s.z * L.zs) - 1;
      ctx.fillStyle = "rgba(255,244,220,0.9)";
      ctx.fillRect(px - 4, py, 9, 1); ctx.fillRect(px, py - 4, 1, 9);
    }
  }

  function bigText(ctx, str, cx, y, color, scale, shadow) {
    str = String(str);
    var w = TB.measure(str, "b") * scale;
    ctx.save();
    ctx.translate(Math.round(cx - w / 2), Math.round(y));
    ctx.scale(scale, scale);
    TB.text(ctx, str, 0, 0, { font: "b", color: color, shadow: shadow });
    ctx.restore();
  }

  function drawRibbon(ctx, str, cx, y) {
    var w = TB.measure(str, "b") + 26, x = Math.round(cx - w / 2), f = TB.frame("ui/ribbon");
    y = Math.round(y);
    if (f && f.w >= 24) {
      ctx.drawImage(f.img, f.x, f.y, 8, f.h, x, y, 8, f.h);
      ctx.drawImage(f.img, f.x + 8, f.y, f.w - 16, f.h, x + 8, y, w - 16, f.h);
      ctx.drawImage(f.img, f.x + f.w - 8, f.y, 8, f.h, x + w - 8, y, 8, f.h);
    } else {
      ctx.fillStyle = COL.out; ctx.fillRect(x, y, w, 16);
      ctx.fillStyle = "#a83238"; ctx.fillRect(x + 1, y + 1, w - 2, 14);
    }
    TB.text(ctx, str, Math.round(cx), y + 2, { font: "b", color: TB.COL.cream, align: "center", shadow: "#7a2530" });
  }

  function drawScores(ctx, L) {
    var x = L.scx, ny = L.netY, fy = ny - 33, py = ny + 9, shadow = TB.COL.plum;
    var popF = G.pop.f > 0, popP = G.pop.p > 0;
    bigText(ctx, G.score.f, x, fy - (popF ? 2 : 0), popF ? TB.COL.gold : TB.COL.cream, 2, shadow);
    bigText(ctx, G.score.p, x, py - (popP ? 2 : 0), popP ? TB.COL.gold : TB.COL.cream, 2, shadow);
    if (L.names) {
      var mine = (TB.state && TB.state.name) || "You";
      if (TB.measure(mine, "b") > x * 2 - 6) mine = "You";
      TB.text(ctx, TB.FRANCOIS.name, x, fy - 10, { font: "b", align: "center", color: TB.COL.cream, shadow: shadow });
      TB.text(ctx, mine, x, py + 24, { font: "b", align: "center", color: TB.COL.cream, shadow: shadow });
    }
  }

  function drawQuip(ctx, L, fx) {
    var q = G.quip;
    if (!q) return;
    var a = clamp(Math.min((q.life - q.t) * 9, q.t * 5), 0, 1);
    var maxW = L.quipAt === "side" ? Math.min(150, view.w - L.right - 40) : L.quipAt === "over" ? L.deck.w - 18 : Math.min(176, view.w - 22);
    var lines = TB.wrap(q.text, Math.max(40, maxW)), tw = 0, i;
    for (i = 0; i < lines.length; i++) tw = Math.max(tw, TB.measure(lines[i]));
    var bw = tw + 14, bh = lines.length * 10 + 8, bx, by, head = L.fFeet - 9;
    ctx.globalAlpha = a;
    if (L.quipAt === "side") {
      bx = L.right + 22;
      by = clamp(head - Math.floor(bh / 2), 3, Math.max(3, view.h - bh - 3));
      TB.box(ctx, "ui/panel_light", bx, by, bw, bh);
      // tail pointing left, toward him
      var ty = clamp(head, by + 6, by + bh - 7);
      for (i = 0; i < 5; i++) {
        ctx.fillStyle = COL.bubbleEdge; ctx.fillRect(bx - i - 1, ty - (4 - i), 1, (4 - i) * 2 + 1);
        if (i < 4) { ctx.fillStyle = COL.bubble; ctx.fillRect(bx - i, ty - (3 - i), 1 + (i ? 0 : 1), (3 - i) * 2 + 1); }
      }
    } else {
      var lo = L.quipAt === "over" ? L.deck.x + 2 : 3, hi = L.quipAt === "over" ? L.deck.x + L.deck.w - 2 : view.w - 3;
      bx = Math.round(clamp(fx - bw / 2, lo, Math.max(lo, hi - bw)));
      var tx = clamp(fx, bx + 8, bx + bw - 9);
      if (L.quipAt === "above") {
        by = Math.max(21, L.fFeet - 21 - 7 - bh);
        TB.box(ctx, "ui/panel_light", bx, by, bw, bh);
        if (TB.has("ui/bubble_tail")) TB.spr(ctx, "ui/bubble_tail", tx, by + bh - 2);
      } else {
        by = L.top + 12;
        TB.box(ctx, "ui/panel_light", bx, by, bw, bh);
        // tail pointing up, toward him
        for (i = 0; i < 5; i++) {
          ctx.fillStyle = COL.bubbleEdge; ctx.fillRect(tx - (4 - i), by - i - 1, (4 - i) * 2 + 1, 1);
          if (i < 4) { ctx.fillStyle = COL.bubble; ctx.fillRect(tx - (3 - i), by - i, (3 - i) * 2 + 1, 1 + (i ? 0 : 1)); }
        }
      }
    }
    for (i = 0; i < lines.length; i++) TB.text(ctx, lines[i], bx + 7, by + 5 + i * 10, { color: TB.COL.ink });
    ctx.globalAlpha = 1;
  }

  function drawServe(ctx, L) {
    var cx = Math.round(L.cx), ny = L.netY, sc = L.th >= 150 ? 3 : 2;
    var left = G.serveLen - G.t, step = G.serveLen / 3, n = clamp(Math.ceil(left / step), 1, 3);
    var k = 1 - (left - (n - 1) * step) / step; // 0..1 through this number
    bigText(ctx, n, cx + 1, ny - 6 * sc - 1 - (k < 0.15 ? 1 : 0), TB.COL.cream, sc, TB.COL.plum);
    var label = G.intro ? "First to " + WIN : (G.score.p === WIN - 1 || G.score.f === WIN - 1) ? "Match point" : "";
    if (label) drawRibbon(ctx, label, cx, ny - 6 * sc - 24);
    var who = G.server === "p" ? "Your serve" : "His serve";
    TB.text(ctx, who, cx, ny + 6 * sc + 3, { align: "center", color: TB.COL.cream, shadow: TB.COL.plum });
  }

  function cardLine() {
    var p = G.score.p, f = G.score.f;
    if (p > f) return f === 0 ? "Not a point dropped." : f === WIN - 1 ? "By a whisker." : "Well played.";
    return p === 0 ? "He has had a lot of practice." : p === WIN - 1 ? "So close." : "He is here every afternoon.";
  }

  function drawCard(ctx) {
    var k = clamp((G.t - 0.35) / 0.2, 0, 1);
    if (k <= 0) return;
    var won = G.score.p > G.score.f;
    ctx.fillStyle = "rgba(43,29,42," + (0.42 * k).toFixed(2) + ")";
    ctx.fillRect(0, 0, view.w, view.h);
    var title = won ? "You win!" : TB.FRANCOIS.name + " wins.", sub = cardLine();
    var w = Math.round(clamp(Math.max(TB.measure(title, "b"), TB.measure(sub)) + 34, 124, Math.max(124, view.w - 10)));
    var h = 88, x = Math.round((view.w - w) / 2), y = Math.round((view.h - h) / 2 + (1 - k) * 8);
    var cx = x + Math.floor(w / 2);
    ctx.globalAlpha = k;
    TB.box(ctx, "ui/panel", x, y, w, h);
    TB.text(ctx, title, cx, y + 9, { font: "b", align: "center", color: TB.COL.ink });
    bigText(ctx, G.score.p + " - " + G.score.f, cx, y + 21, won ? TB.COL.goldDark : TB.COL.red, 2);
    TB.text(ctx, sub, cx, y + 48, { align: "center", color: TB.COL.inkSoft });
    ctx.globalAlpha = 1;
    if (G.t > 0.8) TB.button(ctx, "Done", cx - 30, y + h - 26, 60, function () { finish(G.score.p > G.score.f); });
    else {
      TB.box(ctx, "ui/button", cx - 30, y + h - 26, 60, 16);
      TB.text(ctx, "Done", cx, y + h - 22, { align: "center", color: TB.COL.dim });
    }
  }

  function draw(ctx) {
    if (!G) { ctx.fillStyle = COL.out; ctx.fillRect(0, 0, view.w, view.h); return; }
    var L = layout();
    drawGround(ctx, L);
    drawCrowd(ctx, L);
    // the table's shadow on the planks
    ctx.fillStyle = "rgba(28,20,32,0.28)";
    ctx.fillRect(L.left + 3, L.bottom + 7, L.tw, 10);
    drawBall(ctx, L, true);
    var fx = drawFrancois(ctx, L);
    drawTable(ctx, L);
    drawMarks(ctx, L);
    drawPlayer(ctx, L);
    drawBall(ctx, L, false);

    drawScores(ctx, L);
    if (G.emote && TB.has(G.emote.key)) {
      TB.spr(ctx, G.emote.key, fx, L.fFeet - 19 + Math.round(Math.sin(G.clock * 6)), { alpha: clamp(G.emote.t * 4, 0, 1) });
    }
    if (G.phase === "serve") drawServe(ctx, L);
    drawQuip(ctx, L, fx);
    if (G.phase === "over") drawCard(ctx);
    else if (!finished && !G.final) TB.button(ctx, "Forfeit", L.forfeit.x, L.forfeit.y, L.forfeit.w, askForfeit);
  }

  // ---------------------------------------------------------------- scene
  var scene = {
    enter: function () {
      layCache = null;
      G = newMatch();
      if (TB.audio && TB.audio.music) TB.audio.music("pingpong");
    },
    update: update,
    draw: draw,
    exit: function () { finished = true; onDone = null; },
  };

  TB.pingpong = {
    scene: scene,
    _test: { state: function () { return G; }, layout: layout }, // for the test harness
    // opts.onDone(won) is called exactly once: after the final card, or on a forfeit (a loss).
    start: function (opts) {
      TB.setScene(scene); // (leaving a previous match, if any, drops its callback)
      onDone = (opts && opts.onDone) || null;
      finished = false;
    },
  };
})();
