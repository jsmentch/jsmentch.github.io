/* Little Lions: ping pong against François. One game, first to five.
   TB.pingpong.start({onDone: function (won) {}}) switches to its own scene, plays the game and
   calls onDone exactly once. Everything is kept in table units (x: -1..1 across, y: 0 at his edge
   to 1 at yours) and turned into pixels when drawn, so a resize or a rotation mid-rally is harmless.
   The one exception is the hit itself. The rule is the picture: a ball is hit exactly when the ball you
   see touches the bat you see (batBox, ballBox, touching), for him just as for you.
   What the hit does is one rule too (aimed), the same for both: the middle of a bat sends the ball straight and
   its ends send it wide, the light stripe sends it faster, and sliding through the ball makes it kick after the
   bounce. None of it is needed: a dog who only stands on the mark sends back plain shots and does as well as ever. */
(function () {
  "use strict";
  var TB = window.TB;
  var view = TB.view;
  var clamp = TB.clamp;

  var WIN = 5;          // first to five, no deuce: games stay short
  var XMAX = 1.04;      // how far a dog's centre may slide (1 = the table's side edge)
  var OUT = 0.3;        // seconds a missed ball takes to drop onto the deck, while the dog who missed it stands still
  var FREEZE = 0.045;   // the ball sits on the bat this long when it is hit
  var BAT_H = 6;        // how thick a bat is, in pixels
  var LOW = 4;          // a bat held low is this far above the table's height (pixels). It lifts to meet the ball
  var SWING = 0.2;
  var GRAV = 300;       // fake gravity for the ball's arcs

  var COL = {
    out: "#2b1d2a", top: "#2b6f4c", topHi: "#3f8f57", face: "#173a33", faceHi: "#1f5142",
    line: "#e8decb", wood: "#b5804c", woodDk: "#8f5e3a", bat: "#d24f40", batHi: "#f08060", batLo: "#a83238",
    stripe: "#ffdc9c", stripeLo: "#e8a868", spin: "#f2c040", spinLo: "#c48422",
    ball: "#ffffff", ballLo: "#b9cee6", bubble: "#fff4dc", bubbleEdge: "#8f5f3d",
  };

  // How a spinning ball looks behind: "a" is a corkscrew, "b" a curl. (Sketch in the plan, round B. Nothing else changes with it.)
  var TAIL = "a";

  // One of these is on the card at the end of each of the first few games.
  var TIPS = ["The light stripe hits it faster.", "The ends of the bat send it wide.", "Slide as you hit. The ball will kick."];

  // Hits of a rally climb a scale: you a little above him, up to the sixth. Half steps from the C of "ping".
  var LADDER = [-5, -3, 0, 2, 4, 7, 9, 12];
  function step(side, n) {
    var i = clamp(n, 1, 6) - 1;
    return Math.pow(2, (side === "p" ? LADDER[i + 2] : LADDER[i] + 5) / 12);   // (the note of "pong" is a G)
  }

  // François between points. Short, dry, dignified. At most 60 characters each.
  var SPUN = "That one had spin. Who taught you spin?";   // (only said of a ball that did)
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
      SPUN,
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
      // never narrower than on a phone held upright, so a phone on its side has the same table to cover, and the same bat
      var maxW = Math.max(40, w - 44), tw = Math.max(Math.min(124, maxW), Math.round(th * 0.6));
      if (tw > maxW) { tw = maxW; th = Math.round(tw / 0.6); }
      return { th: th, tw: tw, topM: topM, botM: botM };
    }
    // Where his one-liners go decides how much room the top needs:
    // beside the table (wide views), over his head (upright phones), or, when a small squarish
    // window leaves room for neither, across the top of the table between points.
    var a = fit(38, 32), g = a, quipAt;
    if ((w - a.tw) / 2 >= 96) quipAt = "side";
    else {
      var b = fit(78, 62);   // (with a strip under your dog for the thumb, so that it hides nothing)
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
    L.lineF = -4 / L.th;                          // where his bat meets the ball
    L.lineP = 1 + 10 / L.th;                      // and yours
    L.fFeet = L.top - 3;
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
    // the rally count goes over their heads, or under their feet where his words would come down onto it
    L.rallyY = L.netY + (quipAt === "side" && L.netY < 101 && h >= 170 ? 20 : -48);
    layCache = L;
    return L;
  }

  // ---------------------------------------------------------------- match state
  function newDog() { return { x: 0, v: 0, vs: 0, swing: 0, swingZ: 0, hop: 0, joy: 0 }; }

  function newMatch() {
    var stats = (TB.state && TB.state.stats) || {}, wins = stats.pingpongWins || 0, story = TB.mode.story();
    var k = story ? 0 : clamp(wins, 0, 12) / 12; // he takes you more seriously the more you beat him (not in a Story game)
    // a Story game: every game lost in a row starts the next one a point further ahead. A win sets it back
    var lead = story ? clamp(stats.pongLost || 0, 0, TB.mode.EASE.lead.most) : 0;
    var ptr = TB.input.pointer;
    var g = {
      cfg: {
        R: 0.26, Rf: 0.26,                 // how far from your middle your bat meets the middle of a ball, and his (each bat is drawn from it)
        move: 5, ease: 24,                 // how fast you go (half tables a second), by key, mouse or finger
        grace: 0.07, past: 3,              // a ball nobody is there for waits this long at the bat line, creeping on this many pixels
        vmax: TB.lerp(2.1, 2.8, k),        // his top speed
        react: TB.lerp(0.28, 0.18, k),     // seconds before he starts after your hit
        e0: TB.lerp(0.42, 0.23, k),        // his aiming error, in halves of his bat...
        e1: TB.lerp(0.07, 0.03, k),        // ...and how it grows with every hit of the rally
        attack: TB.lerp(0.45, 0.72, k),    // how often he places the ball away from you
        distract: TB.lerp(0.08, 0.04, k),  // was that a balloon?
        pace0: TB.lerp(0.88, 0.96, k),     // table lengths per second at the serve
        paceMax: TB.lerp(2.0, 2.25, k),
        growth: 1.075,
        carry: 0.3, wide: 1,               // where a hit sends the ball: this much of where it came in, and this much for a hit on the very end of the bat
        stripe: 0.25, zip: 1.1,            // the light stripe: how much of the bat it is, and how much faster it sends the ball
        run: 0.14, top: 2.6,               // a hit on the run is up to this much faster too, and nothing is ever faster than this
        slow: 0.56, fast: 0.8,             // a dog sliding at less than this much of its top speed hits a plain shot; at this much it is all the spin there is
        twitch: 0.025,                     // (evened out over so many seconds)
        kick: 0.34, curve: 0.12,           // all the spin there is: how far the ball kicks after the bounce, and how far it bends before it
        kickF: TB.lerp(0, 0.24, k),        // his kicks. He saves them for somebody who has won a few games, so a new player and a Story one never meet any
        fix: TB.lerp(0.22, 0.15, k),       // he cannot see a kick coming: so long after the bounce he sets off for where it is really going
      },
      phase: "serve", t: 0, clock: 0, serveLen: 1.95, count: 0, intro: true,
      score: { p: 0, f: 0 }, pop: { p: 0, f: 0 },
      points: 0, server: "p", rally: 0, pace: 0, final: false,
      P: newDog(), F: newDog(),
      ball: { live: false, dir: 1, p: 0, T: 1, wait: 0, out: -1, roll: 0, x0: 0, xe: 0, xa: 0, kick: 0, sweet: false, curve: 0, pm: 0.95, pb: 0.7, pEnd: 1.2, h0: 7, HA: 12, HB: 8, x: 0, y: 0.5, z: 0 },
      hold: 0, land: null, whiff: null, away: false,
      long: 0, sweets: 0, best: stats.pongBestRally || 0, played: stats.pongPlayed || 0,   // (this game's longest rally and stripe hits; the longest ever before it)
      ai: { rest: 0, aim: 0, off: 0, fix: 0, react: 0, distract: 0, lookDir: 1, wasDistracted: false, distractShot: false },
      ctrl: "keys", ptrX: ptr.x, ptrY: ptr.y, ptrWasDown: ptr.down, ptrBlocked: ptr.down,
      steer: 0, keyX: ptr.x, // where the pointer last asked the dog to stand (table units); where it was when the keys last steered
      quip: null, emote: null, marks: [], trail: [], spark: null, cheer: 0,
      dance: false, crowd: [],
    };
    if (story) TB.mode.apply("pong", g.cfg);
    if (lead) {
      g.score.p = lead;
      var kind = TB.game && TB.game.S ? TB.game.S("mode.pong_lead", []) : [];
      if (kind[lead - 1]) g.quip = { text: kind[lead - 1], t: 3, life: 3 };
    }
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

  // forfeit: it was given up, not played out
  function finish(won, forfeit) {
    if (finished) return;
    finished = true;
    var cb = onDone;
    onDone = null;
    if (cb) cb(!!won, !!forfeit, { rally: G.long, sweet: G.sweets, bonus: forfeit ? 0 : bonus() });
  }
  // a longest rally ever: a biscuit for every hit above the old one, up to five
  function bonus() { return clamp(G.long - G.best, 0, 5); }

  function askForfeit() {
    // (once the last point is scored the match is decided: no throwing away a win by accident)
    if (finished || !G || G.phase === "over" || G.final || TB.ui.busy()) return;
    away();
    // "Keep playing" comes first, so a stray key press never throws the match
    TB.menu({
      title: "Forfeit the match?", desc: false, width: Math.max(120, TB.measure("Forfeit the match?", "b") + 24),
      items: [
        { label: "Keep playing" },
        { label: "Forfeit", onPick: function () { finish(false, true); } },
      ],
    });
  }

  // ---------------------------------------------------------------- the ball
  // A shot is one curve from the hitter's edge (p = 0) to the receiver's (p = 1), bouncing once
  // on the receiver's half at p = pb. A plain one is a straight line across the table. One with spin bends a little,
  // and at the bounce it turns and kicks off to the side (from the line to xe, to the line to xa). It never goes past p = 1, the line where the bats are.
  function ballAt(b, p, L, out) {
    var from = b.dir > 0 ? L.lineF : L.lineP, to = b.dir > 0 ? L.lineP : L.lineF, u = Math.min(1, p / b.pm), z;
    // (all the way across just before the bat, so it meets it right at its mark)
    if (p < b.pb) out.x = across(b, u);
    else { z = b.pb / b.pm; out.x = TB.lerp(across(b, z), b.xa, (u - z) / (1 - z)); }
    out.y = from + (to - from) * p;
    if (p < b.pb) { u = p / b.pb; z = b.h0 * (1 - u) + b.HA * 4 * u * (1 - u); }
    else { u = (p - b.pb) / (b.pEnd - b.pb); z = b.HB * 4 * u * (1 - u); }
    out.z = z;
    return out;
  }

  function across(b, u) { return b.x0 + (b.xe - b.x0) * u + b.curve * Math.sin(Math.PI * u); }

  // Where the ball is on the screen: the rectangle ballSquare() fills, rim and all.
  var BALL = 4;
  function ballBox(b, L, o) {
    var z = Math.round(b.z * L.zs), sx = Math.round(L.cx + b.x * L.half), sy = Math.round(L.top + b.y * L.th);
    var size = BALL + (z > Math.round(14 * L.zs) ? 1 : 0);   // (bigger at the top of a high ball. A bounce never goes above 14, so at a bat it is always the same)
    if (b.wait > 0) sy += b.dir * Math.round(G.cfg.past * Math.min(1, b.wait / G.cfg.grace));
    if (b.out >= 0) {
      // missed: down onto the deck, one little hop, rolling away from whoever missed it
      var k = b.out / (OUT * 0.7), u = clamp((k - 1) / 0.43, 0, 1);
      z = Math.round(k < 1 ? z * (1 - k * k) : 8 * u * (1 - u));
      sx += b.roll * Math.round(5 * Math.min(1, b.out / OUT));
    }
    o.size = size; o.sy = sy;
    o.x = sx - (size >> 1) - 1; o.y = sy - z - size; o.w = o.h = size + 2;
    return o;
  }

  // Where a bat is on the screen: exactly what drawBat() fills. It is always in the middle of its dog. It only
  // moves up to the height of a ball that is coming, and gives a small push when it hits.
  function batBox(side, L, o) {
    var dog = side === "p" ? G.P : G.F, b = G.ball, lift = LOW, push = 0, q;
    var hw = Math.max(3, Math.floor((side === "p" ? G.cfg.R : G.cfg.Rf) * L.half) - (BALL + 2) / 2);
    if (b.live && (b.dir > 0) === (side === "p") && b.p >= b.pb) {
      q = b.out >= 0 ? 1 - Math.min(1, b.out / OUT) : Math.min(1, (b.p - b.pb) / (1 - b.pb) / 0.7);
      lift = TB.lerp(LOW, Math.round(ballAt(b, 1, L, tmp).z * L.zs), q);
    } else if (dog.swing > 0) {
      q = dog.swing / SWING;
      lift = TB.lerp(LOW, dog.swingZ, q);
      push = 3 * Math.sin(Math.min(1, (1 - q) * 1.6 + 0.2) * Math.PI);
    }
    if (dog.hop > 0) lift += hopOf(dog);
    o.w = hw * 2; o.h = BAT_H; o.stripe = stripeOf(side, L);
    o.x = Math.round(L.cx + dog.x * L.half) - hw;
    o.y = Math.round(L.top + (side === "p" ? L.lineP : L.lineF) * L.th) - 1 - BAT_H / 2 - Math.round(lift) + Math.round(push) * (side === "p" ? -1 : 1);
    return o;
  }
  // the light stripe, from the middle of the bat to each side of it, in pixels: what is drawn is what counts
  function stripeOf(side, L) { return Math.max(3, Math.floor(G.cfg.stripe * (side === "p" ? G.cfg.R : G.cfg.Rf) * L.half)); }
  function hopOf(dog) { return Math.sin((dog.hop / 0.35) * Math.PI) * 4; }

  // The whole rule. Side by side with no gap is a touch; one clear pixel between them is not.
  var boxA = {}, boxB = {};
  function touching(side, L) {
    var a = batBox(side, L, boxA), b = ballBox(G.ball, L, boxB);
    return b.x <= a.x + a.w && b.x + b.w >= a.x && b.y <= a.y + a.h && b.y + b.h >= a.y;
  }

  // How hard a dog is brushing the ball: -1 to 1, 0 for one that is standing still or only shuffling.
  function brush(dog) {
    var c = G.cfg, most = dog === G.P ? c.move : c.vmax, s = clamp((Math.abs(dog.vs) / most - c.slow) / (c.fast - c.slow), 0, 1);
    return dog === G.F && !c.kickF ? 0 : dog.vs < 0 ? -s : s;
  }

  // What a hit does, for a ball met at x0 by this side's bat where it is now. The one rule, for the hit itself and
  // for the dot that shows you where yours will go. xe: where it is heading. xa: where it gets to, kick and all.
  function aimed(side, x0, L) {
    var dog = side === "p" ? G.P : G.F, off = clamp((x0 - dog.x) / (side === "p" ? G.cfg.R : G.cfg.Rf), -1, 1), s = brush(dog), kick = (side === "p" ? G.cfg.kick : G.cfg.kickF) * s;
    var xa = clamp(x0 * G.cfg.carry + off * G.cfg.wide + kick, -0.95, 0.95);   // (a kick is never cut short: near the edge the ball heads further in, and kicks out to it)
    return { off: off, spin: s, kick: kick, xe: xa - kick, xa: xa, sweet: Math.abs(Math.round(L.cx + x0 * L.half) - Math.round(L.cx + dog.x * L.half)) <= stripeOf(side, L) };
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
    var x0, xe, a = null, h0 = 7;
    if (serve) {
      // yours goes where you stand, with nothing left to chance
      x0 = clamp(dog.x, -0.94, 0.94);
      xe = side === "f" ? awayFromPlayer(0.25, 0.75) : serveTo(dog);
    } else {
      x0 = b.x;
      h0 = b.z; // the height it arrived at
      a = aimed(side, x0, L);
      xe = a.xe;
      G.pace = Math.min(cfg.paceMax, G.pace * cfg.growth);
    }
    // (the stripe and a run speed up this one shot, not the rally)
    var speed = G.pace * (serve ? 0.88 : (a.sweet ? cfg.zip : 1) * (1 + cfg.run * Math.min(1, Math.abs(dog.vs) / 2.6)));
    if (!serve) speed = Math.min(Math.max(cfg.top, G.pace), speed);
    b.live = true; b.dir = side === "p" ? -1 : 1; b.T = 1 / speed;
    b.p = 5 / ((L.lineP - L.lineF) * L.th); b.wait = 0; b.out = -1;   // (it leaves from the front of the bat, not from inside it)
    b.x0 = x0; b.xe = xe; b.kick = a ? a.kick : 0; b.xa = xe + b.kick; b.sweet = !!a && a.sweet; b.pm = 1 - 10 / ((L.lineP - L.lineF) * L.th);
    b.pb = 0.69 + Math.random() * 0.08 + clamp((speed - 0.8) * 0.03, 0, 0.03);
    b.pEnd = b.pb + (1 - b.pb) * 1.5;
    var tA = b.pb * b.T, tB = (b.pEnd - b.pb) * b.T;
    b.h0 = h0;
    b.HA = clamp(GRAV * tA * tA / 8, 8, 24);   // slow balls loop, fast ones skim
    b.HB = clamp(GRAV * tB * tB / 8, 6, 14);
    // (keep the bounce on the table)
    var ub = b.pb / b.pm, xb = x0 + (xe - x0) * ub, s = Math.sin(Math.PI * ub);
    b.curve = b.kick ? clamp(cfg.curve * b.kick / cfg.kick, (-0.93 - xb) / s, (0.93 - xb) / s) : 0;
    G.trail.length = 0;
    ballAt(b, b.pb, L, tmp);
    G.land = { x: tmp.x, y: tmp.y, xa: b.xa, t: 0 };
    ballAt(b, b.p, L, b);

    dog.swing = SWING;
    dog.swingZ = serve ? LOW : h0 * L.zs;
    G.rally++; lift(G.rally);
    G.long = Math.max(G.long, G.rally);
    if (b.sweet && side === "p") G.sweets++;
    if (!b.sweet) G.spark = { x: x0, side: side, z: h0, t: 0.1 };   // (a star is already there, and stays)
    TB.sfx(side === "p" ? "ping" : "pong", { pitch: step(side, G.rally), jit: 0 });
    if (b.sweet) TB.sfx("sweet", { pitch: step("p", G.rally) });
    if (G.crowd.length && (G.rally === 8 || G.rally === 12)) TB.sfx("ooh", { pitch: G.rally === 8 ? 1 : 1.122 });

    var ai = G.ai;
    if (side === "p") {
      // François reads the shot. He means to meet it a little off-centre to send it where he
      // wants, and his aim wanders more the longer the rally goes on.
      ai.react = cfg.react * rnd(0.85, 1.25);
      var want = Math.random() < cfg.attack ? awayFromPlayer(0.45, 0.95) : b.xa * cfg.carry + rnd(-0.3, 0.3);
      var wantOff = clamp((want - b.xa * cfg.carry) / cfg.wide, -0.6, 0.6);
      var err = rnd(-1, 1) * (cfg.e0 + cfg.e1 * G.rally);
      ai.off = (wantOff + err) * cfg.Rf;
      ai.aim = clamp(xe - ai.off, -XMAX, XMAX);
      ai.fix = cfg.fix;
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

  // The ball has waited, and nobody was there. It ends here, at the line, and never goes on through a dog.
  function miss(recv, L) {
    var scorer = recv === "p" ? "f" : "p", b = G.ball, dog = recv === "p" ? G.P : G.F;
    b.out = 0; b.roll = b.x >= dog.x ? 1 : -1;
    G.land = null; G.trail.length = 0;
    dog.v = dog.vs = 0;
    if (recv === "p") {
      TB.sfx("whiff");
      var a = batBox("p", L, boxA), o = ballBox(b, L, boxB), gap = b.roll > 0 ? o.x - a.x - a.w : a.x - o.x - o.w;
      G.whiff = { x: o.x, y: o.y, size: o.size, bx: b.roll > 0 ? a.x + a.w : a.x, by: a.y, s: b.roll, t: 0, close: gap < 0.5 * G.cfg.R * L.half };
    }
    G.score[scorer]++;
    G.pop[scorer] = 0.5;
    G.final = G.score[scorer] >= WIN;
    G.phase = "point"; G.t = 0;
    if (scorer === "f") { G.F.joy = 1.1; TB.sfx("point", { pitch: 0.7 }); }
    else { G.cheer = 1; G.P.hop = 0.35; TB.sfx("point"); }
    G.emote = null;
    if (!G.final) {
      var kind = scorer === "f" ? "heScores" : G.ai.distractShot ? "balloon" : "youScore";
      var said = quip(kind);
      if (said === SPUN && !b.kick) said = quip(kind);
      G.quip = { text: said, t: 2.1, life: 2.1 };
    } else if (scorer === "f") {
      // the tibbie dance: up on his hind legs. He rarely does it. A shutout earns it.
      G.dance = G.score.p === 0 || Math.random() < 0.3;
    }
  }

  // the tune brightens as a rally grows (layers in tunes.js), and settles again before the next serve
  function lift(n) {
    if (!TB.audio || !TB.audio.layer) return;
    TB.audio.layer("pingpong", "shaker", n >= 4);
    TB.audio.layer("pingpong", "bells", n >= 8);
  }

  function nextServe() {
    G.points++;
    G.server = G.points % 2 === 0 ? "p" : "f";
    G.phase = "serve"; G.t = 0; G.serveLen = 1.05; G.count = 0; G.intro = false;
    G.rally = 0; G.pace = G.cfg.pace0; lift(0);
    G.ball.live = false; G.trail.length = 0; G.land = null;
    G.ai.wasDistracted = false; G.ai.distractShot = false; G.ai.distract = 0;
    G.ai.rest = G.server === "f" ? rnd(-0.4, 0.4) : rnd(-0.12, 0.12);
  }

  function stepBall(dt, L) {
    var b = G.ball;
    if (!b.live) return;
    if (b.out >= 0) {
      var was = b.out;
      b.out += dt;
      if (was < OUT * 0.7 && b.out >= OUT * 0.7) TB.sfx("bounce", { pitch: 0.8, vol: 0.5 });
      if (b.out >= OUT) b.live = false;
      return;
    }
    // Ball and dog are walked across the frame together in small steps, so nothing can slip by between two
    // frames, however slow the frames are. The last step is the picture that is about to be drawn.
    var recv = b.dir > 0 ? "p" : "f", dog = recv === "p" ? G.P : G.F, to = dog.x, from = dog.from, n = Math.max(1, Math.ceil(dt * 240 - 0.001)), s = dt / n, i, p;
    for (i = 1; i <= n; i++) {
      p = b.p + s / b.T;
      if (p > 1) { b.wait += (p - Math.max(1, b.p)) * b.T; p = 1; }
      if (b.p < b.pb && p >= b.pb) {
        ballAt(b, b.pb, L, tmp);
        G.marks.push({ x: tmp.x, y: tmp.y, t: 0 });
        TB.sfx("bounce", { pitch: 0.95 + Math.random() * 0.1 });
      }
      b.p = p;
      ballAt(b, p, L, b);
      if (p < b.pb) continue;
      dog.x = TB.lerp(from, to, i / n);
      if (touching(recv, L)) {
        G.hold = FREEZE; G.land = null; G.trail.length = 0;
        i = aimed(recv, b.x, L).sweet;
        G.spark = { x: b.x, side: recv, z: b.z, t: i ? 0.3 : 0.1, star: i };
        return;
      }
      if (b.wait >= G.cfg.grace) { miss(recv, L); return; }
    }
    if ((G.pace > 1.05 || b.kick || b.sweet) && b.p < 1) {
      G.trail.push(b.x, b.y, b.z);
      if (G.trail.length > (b.kick ? 21 : b.sweet ? 15 : 9)) G.trail.splice(0, 3);
    } else if (G.trail.length) G.trail.splice(0, 3);
  }

  // ---------------------------------------------------------------- the dogs
  // how fast a dog has been going just now, evened out a little: one twitch is not a slide
  function slide(dog, dt) { dog.vs += (dog.v - dog.vs) * (1 - Math.exp(-dt / G.cfg.twitch)); }

  function inRect(p, r) { return p.x >= r.x && p.x < r.x + r.w && p.y >= r.y && p.y < r.y + r.h; }

  // (still: the steering is listened to, but nobody moves)
  function updatePlayer(dt, L, still) {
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
    P.from = P.x;
    if (still) return;
    // one speed, whatever it is steered with
    var top = G.cfg.move, want = kx * top, bot = TB.pingpong.autopilot && TB.pingpong.autopilot(G, L);
    if (bot) { kx = clamp(bot.v || 0, -1, 1); want = kx * top; }
    if (bot ? typeof bot.x === "number" : G.ctrl === "ptr") want = clamp((clamp(bot ? bot.x : G.steer, -XMAX, XMAX) - P.x) * 16, -top, top);
    P.v += (want - P.v) * Math.min(1, dt * G.cfg.ease);
    if (Math.abs(P.v) < 0.01) P.v = 0;
    P.x += P.v * dt;
    if (P.x > XMAX) { P.x = XMAX; if (P.v > 0) P.v = 0; }
    if (P.x < -XMAX) { P.x = -XMAX; if (P.v < 0) P.v = 0; }
    slide(P, dt);
  }

  function updateFrancois(dt, still) {
    var F = G.F, ai = G.ai, b = G.ball, cfg = G.cfg;
    F.from = F.x;
    if (still) return;
    var target = ai.rest, top = cfg.vmax * 0.55;
    if (ai.distract > 0) {
      ai.distract -= dt; target = F.x; top = 0;          // frozen, listening
    } else if (G.phase === "rally" && b.live && b.dir < 0) {
      if (b.kick && b.p >= b.pb && ai.fix > 0 && (ai.fix -= dt) <= 0) ai.aim = clamp(b.xa - ai.off, -XMAX, XMAX);
      if (ai.react > 0) ai.react -= dt;
      else { target = ai.aim; top = cfg.vmax; }
    } else if (G.phase === "over" || F.joy > 0) {
      target = F.x; top = 0;
    }
    var want = clamp((target - F.x) * 9, -top, top);
    F.v += (want - F.v) * Math.min(1, dt * 14);
    if (Math.abs(F.v) < 0.01) F.v = 0;
    F.x = clamp(F.x + F.v * dt, -XMAX, XMAX);
    slide(F, dt);
  }

  function tickDog(d, dt) {
    if (d.swing > 0) d.swing = Math.max(0, d.swing - dt);
    if (d.hop > 0) d.hop = Math.max(0, d.hop - dt);
    if (d.joy > 0) d.joy = Math.max(0, d.joy - dt);
  }

  // ---------------------------------------------------------------- update
  var BACK = 1.2;   // the three, two, one after a pause
  function countDown(len) {
    var left = len - G.t, n = Math.ceil(left / (len / 3));
    if (n !== G.count && n >= 1) { G.count = n; TB.sfx("move", { pitch: 0.9 }); }
    return left <= 0;
  }
  // your serve lands where you stand (a touch nearer the middle)
  function serveTo(dog) { return clamp(dog.x * 0.9, -0.95, 0.95); }
  function away() { if (G && !finished) G.away = true; }
  document.addEventListener("visibilitychange", function () { if (document.hidden) away(); });

  function update(dt) {
    if (!G || finished) return;
    var ptr = TB.input.pointer;
    if (TB.ui.busy()) { G.ptrX = ptr.x; G.ptrY = ptr.y; G.ptrWasDown = ptr.down; G.ptrBlocked = ptr.down; G.away = true; return; }
    var L = layout(), i;
    if (TB.input.pressed("cancel") && G.phase !== "over") { TB.input.consume("cancel"); askForfeit(); return; }

    // back from a menu, or from another tab: three, two, one before the ball moves again
    if (G.away) {
      G.away = false;
      if (G.phase === "rally" || G.phase === "paused") { G.phase = "paused"; G.t = 0; G.count = 0; G.P.v = G.F.v = G.P.vs = G.F.vs = 0; }
      else if (G.phase === "serve") { G.t = 0; G.count = 0; }   // (a serve counts from three again)
    }

    G.clock += dt; G.t += dt;
    if (G.phase === "paused") {
      updatePlayer(dt, L, true);
      if (countDown(BACK)) { G.phase = "rally"; G.t = 0; }
      return;
    }
    // a hit: everything stops for a blink with the ball on the bat, then off it goes
    if (G.hold > 0) {
      updatePlayer(dt, L, true);
      if ((G.hold -= dt) > 0) return;
      dt = -G.hold; G.hold = 0;
      strike(G.ball.dir > 0 ? "p" : "f", false, L);
      if (dt < 0.0001) return;
    }
    tickDog(G.P, dt); tickDog(G.F, dt);
    if (G.pop.p > 0) G.pop.p -= dt;
    if (G.pop.f > 0) G.pop.f -= dt;
    if (G.cheer > 0) G.cheer -= dt;
    if (G.quip && (G.quip.t -= dt) <= 0) G.quip = null;
    if (G.emote && (G.emote.t -= dt) <= 0) G.emote = null;
    if (G.spark && (G.spark.t -= dt) <= 0) G.spark = null;
    if (G.land) G.land.t += dt;
    if (G.whiff && (G.whiff.t += dt) > 0.6) G.whiff = null;
    for (i = G.marks.length - 1; i >= 0; i--) if ((G.marks[i].t += dt) > 0.3) G.marks.splice(i, 1);

    // (whoever missed stands still while the ball drops beside them)
    var out = G.ball.live && G.ball.out >= 0;
    if (G.phase !== "over") updatePlayer(dt, L, out && G.ball.dir > 0);
    updateFrancois(dt, out && G.ball.dir < 0);

    if (G.phase === "serve") {
      if (countDown(G.serveLen)) { G.phase = "rally"; G.t = 0; strike(G.server, true, L); }
    } else if (G.phase === "rally") {
      stepBall(dt, L);
    } else if (G.phase === "point") {
      stepBall(dt, L);
      if (G.t > (G.final ? 1.25 : 0.95)) {
        if (G.final) {
          G.phase = "over"; G.t = 0; G.quip = null; G.emote = null; lift(0);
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
      if (G.crowd.length && fx > D.x + D.w && fy > Math.min(L.rallyY - 18, L.netY - 30) && fy < Math.max(L.rallyY + 32, L.netY + 26)) continue;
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

  // A bat, held in the mouth and sticking out both sides (sketch A). It fills its box to the last pixel,
  // because the box is what hits the ball: a new picture has to do the same. (Used by nothing but drawHeld.)
  // The light stripe is just as true: o.stripe to each side of the middle. spin: -1 to 1, marks that way along the bat.
  function drawBat(ctx, o, spin) {
    ctx.fillStyle = COL.out; ctx.fillRect(o.x, o.y, o.w, o.h);
    ctx.fillStyle = COL.bat; ctx.fillRect(o.x + 1, o.y + 1, o.w - 2, o.h - 2);
    ctx.fillStyle = COL.batHi; ctx.fillRect(o.x + 1, o.y + 1, o.w - 2, 1);
    ctx.fillStyle = COL.batLo; ctx.fillRect(o.x + 1, o.y + o.h - 2, o.w - 2, 1);
    for (var i = 0; i < 2; i++) {
      var x = i ? o.x + o.w - 3 : o.x + 1;
      ctx.fillStyle = COL.wood; ctx.fillRect(x, o.y + 1, 2, o.h - 2);
      ctx.fillStyle = COL.woodDk; ctx.fillRect(x, o.y + o.h - 2, 2, 1);
    }
    var cx = o.x + o.w / 2, s = Math.min(o.stripe || 0, o.w / 2 - 1), d = spin < 0 ? -1 : 1, n = !spin ? 0 : Math.abs(spin) < 0.5 ? 1 : 2;
    ctx.fillStyle = COL.stripe; ctx.fillRect(cx - s, o.y + 1, s * 2, o.h - 2);
    ctx.fillStyle = COL.stripeLo; ctx.fillRect(cx - s, o.y + o.h - 2, s * 2, 1);
    // brush marks: little arrows on the side it is sliding to, two of them for all the spin there is
    ctx.fillStyle = COL.bubble;
    for (i = 0; i < n; i++) {
      x = cx + d * (s + 2 + i * 3) - (d < 0 ? 1 : 0);
      if (Math.abs(x + d - cx) > o.w / 2 - 1) break;
      ctx.fillRect(x, o.y + 1, 1, 1); ctx.fillRect(x + d, o.y + 2, 1, 2); ctx.fillRect(x, o.y + 4, 1, 1);
    }
  }

  // a dog's bat, and the ball waiting on the front of it if they are about to serve
  function drawHeld(ctx, side, L) {
    var o = batBox(side, L, boxA), b = G.ball;
    drawBat(ctx, o, b.live && b.out < 0 && (b.dir > 0) === (side === "p") ? brush(side === "p" ? G.P : G.F) : 0);
    if (G.phase !== "serve" || G.server !== side) return;
    var bob = Math.sin(G.clock * 7) > 0 ? 1 : 0;
    ballSquare(ctx, o.x + o.w / 2 - 2, side === "p" ? o.y - BALL - 1 - bob : o.y + o.h + 1 + bob, BALL, BALL);
  }

  // the ball itself: a small white square with a soft dark rim. bx,by is its top-left.
  function ballSquare(ctx, bx, by, w, h) {
    ctx.fillStyle = "rgba(43,29,42,0.6)";
    ctx.fillRect(bx - 1, by, w + 2, h); ctx.fillRect(bx, by - 1, w, h + 2);
    ctx.fillStyle = COL.ball; ctx.fillRect(bx, by, w, h);
    ctx.fillStyle = COL.ballLo; ctx.fillRect(bx, by + h - 1, w, 1);
  }

  function drawFrancois(ctx, L) {
    var F = G.F, x = Math.round(L.cx + F.x * L.half), y = L.fFeet, key, flip = false, z = 0;
    var over = G.phase === "over", heWon = G.score.f > G.score.p;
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
    if (!over) drawHeld(ctx, "f", L);
    return x;
  }

  // How far each kind's head is above its feet, seen from behind. The bigger they are the further back they
  // stand, so that the bat is in front of their head, not across their back (as far as the screen has room).
  var TALL = { gonpo: 31, braxton: 34, sam: 27, booda: 27, mochi: 21, kiko: 18, leo: 18, calpurnia: 15, sprinkles: 15, hana: 17, fluff: 17, frenchie: 23 };
  function feetOf(L) {
    var lk = TB.look, id = lk ? lk.ANIMALS[lk.of(TB.state)[0]] : "";
    return Math.min(L.bottom + 7 + (TALL[id] || 19), Math.max(L.bottom + 24, view.h - 4));
  }

  function drawPlayer(ctx, L) {
    var P = G.P, x = Math.round(L.cx + P.x * L.half), y = feetOf(L), key, z = 0;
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
    if (P.hop > 0) z = hopOf(P);
    drawShadow(ctx, x, y);
    if (st.as) TB.look.draw(ctx, TB.look.mine(st), over ? (won ? "happy" : "sit") : Math.abs(P.v) > 0.3 ? "walk" : "idle", over ? "down" : "up", G.clock, x, y - Math.round(z), P.v < 0, { shadow: false, table: !over });
    else TB.spr(ctx, key, x, y + 2 - Math.round(z), { img: img });
    if (!over) drawHeld(ctx, "p", L);
  }

  function drawCrowd(ctx, L) {
    var n = Math.min(G.crowd.length, L.specN);
    for (var i = 0; i < n; i++) {
      var c = G.crowd[i], x = L.specX + i * 20, y = L.netY + 2 + (i % 2) * 12, z = 0;
      var up = G.cheer > 0 || (G.rally >= 8 && G.phase === "rally");   // (a long rally has them on their feet)
      if (up) z = Math.abs(Math.sin((G.cheer > 0 ? G.cheer + c.phase : G.clock * 0.6 + c.phase) * 9)) * 3;
      var key = firstKey(up ? ["tibbie/happy_" + (Math.floor(G.clock * 6 + i) % 2), "tibbie/sit_down"] : ["tibbie/sit_down"], "tibbie/down_idle");
      drawShadow(ctx, x, y);
      TB.spr(ctx, key, x, y + 2 - Math.round(z), { img: TB.coatImage(c.coat, c.markings) });
    }
  }

  function drawBall(ctx, L) {
    var b = G.ball;
    if (!b.live) return;
    var o = ballBox(b, L, boxB), i;
    if (G.hold > 0) {
      // squashed flat on the front of the bat
      var a = batBox(b.dir > 0 ? "p" : "f", L, boxA), qx = clamp(o.x, a.x - 4, a.x + a.w - 4);
      ballSquare(ctx, qx + 1, b.dir > 0 ? a.y - 2 : a.y + a.h, 6, 2);
      return;
    }
    if (b.out >= 0) {
      ctx.fillStyle = "rgba(28,20,32,0.3)";
      ctx.fillRect(o.x + 1, o.sy, o.w - 1, 2);
    } else if (b.y >= 0 && b.y <= 1 && Math.abs(b.x) <= 1) {
      ctx.fillStyle = "rgba(12,28,28,0.6)";
      ctx.fillRect(o.x + 1, o.sy, o.w - 1, 2);
    }
    // speed streak, or the tail of a spinning ball: a shape of its own, not only a colour
    if (b.kick && b.out < 0) drawTail(ctx, b, L);
    else for (i = 0; i + 2 < G.trail.length - 3; i += 3) {
      ctx.fillStyle = i === 0 && G.trail.length > 6 ? "rgba(255,255,255,0.18)" : "rgba(255,255,255,0.32)";
      ctx.fillRect(Math.round(L.cx + G.trail[i] * L.half) - 1, Math.round(L.top + G.trail[i + 1] * L.th - G.trail[i + 2] * L.zs) - 2, 2, 2);
    }
    // long and thin for a moment as it leaves the bat
    if (b.p * b.T < 0.06) ballSquare(ctx, o.x + 1, o.y, 3, 5);
    else ballSquare(ctx, o.x + 1, o.y + 1, o.size, o.size);
  }

  function drawTail(ctx, b, L) {
    var n = G.trail.length / 3 - 1, d = b.kick < 0 ? -1 : 1, i, k, x, y;
    for (i = 0; i < n; i++) {
      k = n - i;   // (1: just behind the ball)
      x = Math.round(L.cx + G.trail[i * 3] * L.half); y = Math.round(L.top + G.trail[i * 3 + 1] * L.th - G.trail[i * 3 + 2] * L.zs) - 2;
      if (TAIL === "a") x += [0, 3, 0, -3][(k + Math.floor(G.clock * 20)) & 3];
      else x -= d * Math.round(k * k * 0.25);
      ctx.fillStyle = k > 4 ? COL.spinLo : COL.spin;
      ctx.fillRect(x - 1, y, k > 4 ? 1 : 2, k > 4 ? 1 : 2);
    }
  }

  // Where the ball will bounce (a ring), and where it will get to (a tick on the edge of whoever it is going to).
  function drawLanding(ctx, L) {
    var d = G.land, x, y;
    if (d) {
      x = Math.round(L.cx + d.x * L.half); y = Math.round(L.top + d.y * L.th);
      ctx.fillStyle = "rgba(255,244,220,0.85)";
      if (G.ball.p < G.ball.pb) {
        ctx.fillRect(x - 3, y - 3, 5, 1); ctx.fillRect(x - 3, y + 2, 5, 1);
        ctx.fillRect(x - 4, y - 2, 1, 4); ctx.fillRect(x + 2, y - 2, 1, 4);
      }
      // a spinning one: dots from the ring to the tick, the way it will kick
      if (G.ball.kick) for (var j = 1; j < 5; j++) {
        var q = TB.lerp(G.ball.pb, G.ball.pm, j / 5);
        if (q < G.ball.p) continue;
        ballAt(G.ball, q, L, tmp);
        ctx.fillStyle = COL.spin;
        ctx.fillRect(Math.round(L.cx + tmp.x * L.half) - 1, Math.round(L.top + tmp.y * L.th), 2, 2);
      }
      ctx.fillStyle = "rgba(255,244,220,0.85)";
      x = Math.round(L.cx + d.xa * L.half);
      ctx.fillStyle = G.ball.dir > 0 ? TB.COL.gold : "rgba(255,244,220,0.7)";
      ctx.fillRect(x - 1, G.ball.dir > 0 ? L.bottom - 5 : L.top, 2, 5);
    }
    if (G.phase === "serve" && G.server === "p") {
      // your serve goes this way
      for (var i = 0; i < 3; i++) {
        var p = 0.1 + i * 0.09;
        x = Math.round(L.cx + TB.lerp(G.P.x, serveTo(G.P), p) * L.half); y = Math.round(L.bottom - p * L.th);
        if (y < L.netY + (L.th >= 150 ? 18 : 12) + 14) continue;   // (a low table: not through "Your serve")
        ctx.fillStyle = Math.floor(G.clock * 6) % 3 === i ? TB.COL.gold : "rgba(255,244,220,0.6)";
        ctx.fillRect(x - 1, y, 2, 1); ctx.fillRect(x - 2, y + 1, 4, 1); ctx.fillRect(x - 3, y + 2, 2, 1); ctx.fillRect(x + 1, y + 2, 2, 1);
      }
    }
  }

  // Will your bat, where it is now, be on the ball when it gets to you? (batBox and ballBox, side to side)
  function onIt(L) {
    var a = batBox("p", L, boxA), x = Math.round(L.cx + G.ball.xa * L.half), r = (BALL + 2) / 2;
    return x - r <= a.x + a.w && x + r >= a.x;
  }
  // A dot on his edge: where your shot will get to if you hit it from where you are. No dot, and you are not on the ball yet.
  function drawAim(ctx, L) {
    var b = G.ball, x, y;
    if (G.phase !== "rally" || !b.live || b.dir < 0 || b.out >= 0 || !onIt(L)) return;
    x = Math.round(L.cx + aimed("p", G.hold > 0 ? b.x : b.xa, L).xa * L.half); y = L.top + 3;
    ctx.fillStyle = COL.face; ctx.fillRect(x - 3, y, 6, 4); ctx.fillRect(x - 2, y - 1, 4, 6);
    ctx.fillStyle = b.p < b.pb ? COL.stripeLo : COL.spin; ctx.fillRect(x - 2, y, 4, 4);
  }

  // A miss, shown for what it was: where the ball crossed, and which end of the bat it went by.
  function drawWhiff(ctx, L) {
    var w = G.whiff;
    if (!w) return;
    var a = clamp((0.6 - w.t) * 4, 0, 1), s = w.s, d = w.size + 2, i;
    ctx.fillStyle = "rgba(255,255,255," + (0.8 * a).toFixed(2) + ")";
    ctx.fillRect(w.x + 1, w.y, d - 2, 1); ctx.fillRect(w.x + 1, w.y + d - 1, d - 2, 1);
    ctx.fillRect(w.x, w.y + 1, 1, d - 2); ctx.fillRect(w.x + d - 1, w.y + 1, 1, d - 2);
    for (i = 0; i < 2; i++) {
      var ax = w.bx + s * (2 + i * 3) - (s < 0 ? 1 : 0), ay = w.by - 4 - i * 2;
      ctx.fillRect(ax, ay, 1, 3); ctx.fillRect(ax - s, ay - 1, 1, 1);
    }
    if (w.close) {
      var hw = Math.ceil(TB.measure("So close") / 2) + 2;
      TB.text(ctx, "So close", Math.round(clamp(w.x + 3, hw, view.w - hw)), L.bottom - 18, { align: "center", color: TB.COL.cream, shadow: TB.COL.plum });
    }
  }

  function drawMarks(ctx, L) {
    for (var i = 0; i < G.marks.length; i++) {
      var m = G.marks[i], k = m.t / 0.3;
      var sx = Math.round(L.cx + m.x * L.half), sy = Math.round(L.top + m.y * L.th), r = 2 + Math.round(k * 5);
      ctx.fillStyle = "rgba(255,255,255," + (0.6 * (1 - k)).toFixed(2) + ")";
      ctx.fillRect(sx - r - 1, sy, 2, 1); ctx.fillRect(sx + r, sy, 2, 1);
      ctx.fillRect(sx - 1, sy - Math.round(r / 2) - 1, 2, 1); ctx.fillRect(sx - 1, sy + Math.round(r / 2) + 1, 2, 1);
    }
  }

  // a twinkle on the front of the bat, where it met the ball
  function drawSpark(ctx, L) {
    var s = G.spark;
    if (s) {
      var px = Math.round(L.cx + s.x * L.half), py = Math.round(L.top + (s.side === "p" ? L.lineP : L.lineF) * L.th - s.z * L.zs) + (s.side === "p" ? -5 : 3);
      if (s.star) {
        // off the light stripe: a gold star, opening out
        var r = s.t > 0.24 ? 4 : s.t > 0.1 ? 6 : 3, q = r >> 1;
        ctx.fillStyle = TB.COL.gold;
        ctx.fillRect(px - r, py, r * 2 + 1, 1); ctx.fillRect(px, py - r, 1, r * 2 + 1);
        ctx.fillRect(px - 1, py - 1, 3, 3);
        ctx.fillRect(px - q, py - q, 1, 1); ctx.fillRect(px + q, py - q, 1, 1); ctx.fillRect(px - q, py + q, 1, 1); ctx.fillRect(px + q, py + q, 1, 1);
        return;
      }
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

  // The rally, from the fourth hit: across the net from the scores, clear of anybody watching. (Small, if it is so long that it would cover the table.) Gold: your longest ever.
  function drawRally(ctx, L) {
    if (G.rally < 4 || (G.phase !== "rally" && G.phase !== "point" && G.phase !== "paused")) return;
    var tw = TB.measure(G.rally, "b"), big = tw * 2 + 6 > view.w - L.right ? 1 : 2, x = Math.min(view.w - L.scx, view.w - 1 - Math.ceil(tw * big / 2)), y = L.specN && G.crowd.length ? L.rallyY : L.netY - 9, hit = Math.max(G.P.swing, G.F.swing) > SWING - 0.08;
    bigText(ctx, G.rally, x, y - (hit ? 2 : 0), G.rally > G.best ? TB.COL.gold : TB.COL.cream, big, TB.COL.plum);
    if (L.names) TB.text(ctx, "Rally", x, y + 21, { align: "center", color: TB.COL.cream, shadow: TB.COL.plum });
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
    var cx = Math.round(L.cx), ny = L.netY, sc = L.th >= 150 ? 3 : 2, back = G.phase === "paused", len = back ? BACK : G.serveLen;
    var left = len - G.t, step = len / 3, n = clamp(Math.ceil(left / step), 1, 3);
    var k = 1 - (left - (n - 1) * step) / step; // 0..1 through this number
    bigText(ctx, n, cx + 1, ny - 6 * sc - 1 - (k < 0.15 ? 1 : 0), TB.COL.cream, sc, TB.COL.plum);
    if (back) return;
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
    // (the longest rally and the stripe hits, and for the first few games a tip, as far as there is room for them)
    var more = view.h >= 124, tip = more && view.h >= 160 && G.played < TIPS.length * 2 ? TIPS[G.played % TIPS.length] : "";
    var add = bonus(), long = "Longest rally " + G.long + (G.long > G.best ? "  New best!" + (add ? " +" + add : "") : "");
    if (TB.measure(long) + (add ? 10 : 0) + 22 > view.w - 10) long = long.replace("Longest rally", "Rally");   // (the narrowest phones)
    if (more) w = Math.round(clamp(Math.max(tip ? TB.measure(tip) : 0, TB.measure(long) + (add ? 10 : 0)) + 22, w, Math.max(w, view.w - 10)));
    var h = (more ? 114 : 88) + (tip ? 14 : 0), x = Math.round((view.w - w) / 2), y = Math.round((view.h - h) / 2 + (1 - k) * 8);
    var cx = x + Math.floor(w / 2);
    ctx.globalAlpha = k;
    TB.box(ctx, "ui/panel", x, y, w, h);
    TB.text(ctx, title, cx, y + 9, { font: "b", align: "center", color: TB.COL.ink });
    bigText(ctx, G.score.p + " - " + G.score.f, cx, y + 21, won ? TB.COL.goldDark : TB.COL.red, 2);
    TB.text(ctx, sub, cx, y + 48, { align: "center", color: TB.COL.inkSoft });
    if (more) {
      var lx = add ? cx - 5 : cx;   // (and a biscuit after the +5, so it is plain what it is five of)
      if (add) TB.spr(ctx, "ui/i_biscuit", Math.round(lx + TB.measure(long) / 2) + 2, y + 62, { tl: true });
      TB.text(ctx, long, lx, y + 62, { align: "center", color: G.long > G.best ? TB.COL.goldDark : TB.COL.ink });
      TB.text(ctx, "Stripe hits " + G.sweets, cx, y + 73, { align: "center", color: TB.COL.ink });
      if (tip) TB.text(ctx, tip, cx, y + 87, { align: "center", color: TB.COL.inkSoft });
    }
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
    var fx = drawFrancois(ctx, L);
    drawTable(ctx, L);
    drawLanding(ctx, L);
    drawAim(ctx, L);
    drawMarks(ctx, L);
    // (a ball you missed drops between the table and you: anybody wider than the bat is in front of it, never under it)
    var dropped = G.ball.out >= 0 && G.ball.dir > 0;
    if (dropped) drawBall(ctx, L);
    drawPlayer(ctx, L);
    if (!dropped) drawBall(ctx, L);
    drawSpark(ctx, L);
    drawWhiff(ctx, L);

    drawScores(ctx, L);
    drawRally(ctx, L);
    if (G.emote && TB.has(G.emote.key)) {
      TB.spr(ctx, G.emote.key, fx, L.fFeet - 19 + Math.round(Math.sin(G.clock * 6)), { alpha: clamp(G.emote.t * 4, 0, 1) });
    }
    if (G.phase === "serve" || G.phase === "paused") drawServe(ctx, L);
    drawQuip(ctx, L, fx);
    if (G.phase === "over") drawCard(ctx);
    else if (!finished && !G.final) TB.button(ctx, "Forfeit", L.forfeit.x, L.forfeit.y, L.forfeit.w, askForfeit);
  }

  // ---------------------------------------------------------------- scene
  var scene = {
    enter: function () {
      layCache = null;
      G = newMatch();
      lift(0);
      if (TB.audio && TB.audio.music) TB.audio.music("pingpong");
    },
    update: update,
    draw: draw,
    exit: function () { finished = true; onDone = null; },
  };

  TB.pingpong = {
    scene: scene,
    // For tests: a function (G, L) called in place of the keys and the pointer. It gives { x: where to stand }, as a
    // finger does, or { v: -1 to 1 }, as the keys do.
    autopilot: null,
    _test: { state: function () { return G; }, layout: layout, batBox: batBox, ballBox: ballBox, touching: touching, drawBat: drawBat, drawBall: drawBall, strike: strike, feet: feetOf, away: away, ballAt: ballAt, shot: aimed, brush: brush, onIt: onIt, tail: function (t) { TAIL = t; } },
    // opts.onDone(won, forfeit, { rally: the longest, sweet: your stripe hits, bonus: biscuits for a longest ever }) is called exactly once: after the final card, or on a forfeit (a loss).
    start: function (opts) {
      TB.setScene(scene); // (leaving a previous match, if any, drops its callback)
      onDone = (opts && opts.onDone) || null;
      finished = false;
    },
  };
})();
