/* Little Lions: the Dream Caves. An action mode under the monastery: you and up to three pack tibbies
   go down floor by floor and shoo away swarms of Jitters (bad dreams of things dogs hate). Attacks are
   automatic; you move, and you have one Big Bark. Nobody is hurt: Jitters pop into stars, and a tibbie
   who runs out of courage wakes up in bed.
   TB.delve.start({party: [rosterIds], onExit: function (result) {}}) runs it. */
(function () {
  "use strict";
  var TB = window.TB;
  var view = TB.view, input = TB.input, ui = TB.ui;
  var clamp = TB.clamp;

  var T = 16, AW = 40, AH = 28, PW = AW * T, PH = AH * T;   // the arena, in tiles and pixels
  var CS = 24, GW = Math.ceil(PW / CS), GH = Math.ceil(PH / CS); // spatial grid
  var MAXE = 300;
  var TAU = Math.PI * 2;
  // where a ground point may stand
  var X0 = T + 5, X1 = PW - T - 5, Y0 = 2 * T + 4, Y1 = PH - T - 2;

  var delve = (TB.delve = { autopilot: null, autoPick: null });
  var R = null; // the current run

  var gHead = new Int16Array(GW * GH), gNext = new Int16Array(MAXE), gCount = new Uint8Array(GW * GH);
  gHead.fill(-1); // an unbuilt grid must read as empty, never as a chain of zeroes
  var Q = new Array(MAXE), Qn = 0;     // result of the last queryCircle
  var O = { flip: false, img: null, alpha: null, tl: false }; // reused sprite options
  var tmpX = 0, tmpY = 0;

  function rnd() { return Math.random(); }
  function rr(a, b) { return a + Math.random() * (b - a); }
  function sfx(name, pitch, vol) { TB.sfx(name, { pitch: pitch || 1, vol: vol === undefined ? 1 : vol }); }
  function music(name) { if (TB.audio && TB.audio.music) { try { TB.audio.music(name); } catch (e) {} } }
  // the tune of a floor: each part of the caves has its own, and so has each big dream (tunes.js; without it, the old one)
  function floorTune(n, boss) {
    var t = themeFloor(n), A = TB.audio;
    if (!A || !A.first) return boss ? "boss" : "cave";
    A.layer("cave", "deep", t > 5 && t <= 10);
    return boss ? A.first([bossKind(n), "boss"]) : A.first([t > 15 ? "waiting" : t > 10 ? "festival" : "cave", "cave"]);
  }

  // ---------------------------------------------------------------- cave gear and stats
  // What the charm or collar that is on gives (data.js, D.gear: at), or 0 when it is another one, or none
  function worth(id) { var g = R.gear, slot = TB.data.gear[id].slot; return g && g[slot] === id ? TB.data.gear[id].at(g[slot + "T"]).v : 0; }

  // How far along a general card is: its levels, and whatever its colours added (see RARITY).
  function eff(id) { return (R.up[id] || 0) + (R.boon[id] || 0); }
  var HEARTS = 8;
  function recalc() {
    var s = R.s, u = { bark: eff("bark"), paws: eff("paws"), nose: eff("nose"), lucky: eff("lucky"), heart: eff("heart") };
    s.barkSize = 1 + 0.12 * u.bark + worth("charm_bell");
    s.barkDmg = (9 + 2.5 * u.bark) * (R.bm.little ? 1.2 * (1 + 0.08 * R.bp.little) : 1);
    s.speed0 = 64 * (1 + 0.07 * u.paws + worth("collar_red"));
    s.speed = s.speed0 * (R.boost && R.boost.tea > 0 ? 1.35 : 1);
    s.pickup = 26 * (1 + 0.3 * u.nose + worth("collar_blue"));
    s.xp = 1 + worth("charm_moon");
    s.dmg = 1 + worth("charm_sun");
    s.slow = 1 - worth("charm_snow");
    s.bisc = 1 + 0.1 * u.lucky + worth("collar_gold");
    var lion = worth("charm_lion");   // (half-hearts)
    // Eight hearts is all there is room for. Whatever comes after that is armor, over the last of them.
    var all = (R.ease ? R.ease.hearts : 5) + u.heart + lion / 2, mh = 2 * Math.min(HEARTS, all), ma = Math.min(HEARTS, Math.max(0, Math.floor(all - HEARTS)));
    R.armor = clamp((R.armor || 0) + Math.max(0, ma - (R.maxArmor || 0)), 0, ma); // a new plate arrives whole
    R.maxArmor = ma;
    if (mh > R.maxHp) R.hp += mh - R.maxHp; // a new heart arrives full
    R.maxHp = mh;
    if (R.hp > mh) R.hp = mh;
  }

  // the numbers that set how hard the caves are
  var TUNE = {
    xpA: 8, xpB: 8, xpC: 2,                 // courage needed per level
    deepXp: 0.04, deepXpMax: 2.5,           // from floor 6: a quiet floor gives this much of a level per floor of depth (see clearFloor)
    hp: 1, hpA: 0.15, hpB: 0.01,              // Jitter toughness, and how it grows over floors 1 to 5
    hpD: 0.2, hpVet: 7, hpLoop: 0.6, hpStep: 1,   // past floor 5: growth per floor, the Waiting Room's step up; past the bottom: growth per floor, and the step every five floors (see hpMult)
    spd: 1.15, spdF: 0.015, spdMax: 1.4,         // Jitter speed, and how it grows (floors 1 to 5)
    capA: 18, capB: 12, capMax: 66,           // how many may be up at once (floor 4 reaches capMax, and it stays there)
    intA: 0.6, intB: 0.05, intMin: 0.2,      // seconds between trickle groups
    waveEvery: 7, waveA: 6, waveB: 3,         // the big waves
    bossSecs: [22, 26, 32, 36, 40, 44, 48],     // the least a big dream can last, from floor 10 on (see hit)
    biscP: 0.04,                              // odds that a shooed Jitter leaves a biscuit
    loopUp: 1.06, loopBase: 2.2, bossUp: 1.5,                  // past the bottom toughness also grows by this much a floor, on top of the rest; and a big dream's own share
    // How kind a band of floors is, one number each for floors 1 to 5, 6 to 10, 11 to 15, 16 to 20 and past the
    // bottom (see kindOf). Floors 1 to 5 are as they always were. Below them a pack that is still learning to
    // dodge was losing three or four hearts a floor and finding one: these give it room to learn.
    safe: 2,                                // seconds nothing can bump the pup after a bump (it blinks all the while). The same on every floor, always
    rest: 2,                                  // half-hearts that come back when a floor goes quiet: one heart, the same on every floor
    heartP: [0.015, 0.03, 0.045, 0.015, 0.015], // odds that a shooed Jitter leaves a heart behind, when one is missing
    // Jitters tire. From floor 5 down, a floor that has gone on this many seconds (a boss floor: tireBoss) starts
    // to give: every shoo counts for a little more each second after, up to tireMax times. A pack with gentle
    // moves always gets down in the end, and an ordinary floor is over long before any of this begins.
    // (tireFirst: the first big dream, on floor 5, which a new pack could be at for minutes.)
    tireAt: 70, tireBoss: 170, tireFirst: 60, tireK: 0.05, tireMax: 8,
  };
  // Past the bottom the dream climbs a step every five floors (stepOf: 0 for floors 21 to 25, 1 for 26 to 30...),
  // and at each step somebody else joins the pack. The first step is gentler than the bottom was; after that the
  // crowds, their pace and what a bump costs all grow, or a big pack would find it easier the further it went.
  // (Fewer Jitters than it once was, and much tougher ones. With the floor always full, a trip ended in one bad
  // moment however strong the pack was; now a stronger pack clears a floor sooner and is bumped less for it. What
  // is meant to catch a strong pack is pace: see pace, below.)
  TUNE.loop = {
    wave: 6, waveK: 3,                        // the big waves are as big as on this floor of the caves, and so many floors more each step
    cap: 40, capK: 4, capMax: 80,             // how many may be up at once
    spd: 0.05, spdMax: 1.7,                   // Jitter speed, added each step
    // Past the bottom nobody may simply be run round for ever: every Jitter keeps at least this share of the pace a
    // pup starts with (64), a little more each floor. From floor 25 on the plodders keep up with a pup who has not got
    // any faster: Quick Paws, the red collar and butter tea are what outruns them. The big ones (they pull) stay slow.
    // Toughness climbs more gently to make up for it (loopUp): tough and harmless was only a long way round.
    pace: 0.75, paceK: 0.05, paceMax: 1.7,
    grit: 0.6,                                // each step they shrug off shoves and wake from being stopped that much sooner
    hurt: [2, 2, 2, 3, 3],                    // half-hearts a bump costs, by step (the last one from there on)
  };
  // From the Waiting Room down it is meant to be dangerous, not long: quicker Jitters, more of them at once,
  // sturdier (hpVet), and the big waves closer together. The pup's own rules (see safe) do not change with depth.
  TUNE.deep = { from: 16, spd: 1.35, cap: 26, wave: 20, every: 4 };
  // The first four floors take their time (they were over in a quarter of a minute each, with a card every few
  // seconds): more to shoo, in smaller crowds and more slowly, and each counts for less courage (xp). The first big dream gives more courage than it did, so that a pack still comes
  // to floor 6 as strong as it always was: the owner asked for the first few to be slower and the rest left alone. From floor 6 down nothing here applies.
  TUNE.early = { quota: [46, 50, 56, 58], wave: 0.35, slow: 2.7, cap: 0.36, xp: [0.6, 0.55, 0.65, 0.75, 2.2] };
  function early(f) { return f <= TUNE.early.quota.length; }
  function stepOf(f) { return f <= 20 ? -1 : Math.floor((f - 21) / 5); }
  delve.tune = TUNE;

  function xpNeed(level) { var n = level - 1; return Math.floor(TUNE.xpA + TUNE.xpB * n + TUNE.xpC * n * n); }

  // ---------------------------------------------------------------- floors
  // floors 1-15 are caves, 16-20 the Waiting Room, then it all comes round again, tougher.
  function themeFloor(f) { return ((f - 1) % 20) + 1; }
  function isVet(f) { return themeFloor(f) >= 16; }
  function isBoss(f) { return f % 5 === 0; }
  function kindOf(f) { return f <= 5 ? 0 : f <= 10 ? 1 : f <= 15 ? 2 : f <= 20 ? 3 : 4; } // which of TUNE's five bands a floor is in (see rest, heartP)
  // A boss met again, the second and third time the dream comes round, is a new colour, quicker, and takes more
  // shooing still than the floor alone would ask (round(f): 0 the first time down).
  function round(f) { return Math.floor((f - 1) / 20); }
  var BOSS_HUE = [0, 150, 265, 60, 205, 320], BOSS_AGAIN = ["", ", back again", ", a third time", ", a fourth time", ", and again"];
  function bossHue(f) { var n = round(f); return n ? BOSS_HUE[1 + ((n - 1) % (BOSS_HUE.length - 1))] : 0; }
  function bossKind(f) { var t = themeFloor(f); return t === 5 ? "boss_balloon" : t === 10 ? "boss_vacuum" : t === 15 ? "boss_storm" : "boss_cone"; }
  // Jitter toughness. Floors 1 to 5 climb as they always have. Past the first big dream the climb is a slow
  // straight line carried on from floor 4, the last ordinary floor before it (hpD a floor, about as fast as a
  // pack's moves grow): a deep floor is hard for who is on it, not for how long each of them takes. The Waiting
  // Room is a step up (hpVet): its Jitters are easier to walk round, so they can stand more shooing. Past the
  // bottom, in the dream that comes round again, it climbs for ever, and faster every five floors: somebody else
  // joins the pack every ten (see helperArrives), and the dream has to get harder than the pack gets strong.
  // (Measured with bots over a few thousand runs: see CHECKPOINTS for what a pack has by then. The growth from
  // floor 6 down also pays for the colours on the cards, which make a pack about a third stronger: see RARITY.)
  function hpEarly(f) { var n = f - 1; return 1 + TUNE.hpA * n + TUNE.hpB * n * n; }
  function hpMult(f) {
    var t = Math.min(f, 20), m = t <= 5 ? hpEarly(t) : hpEarly(4) + TUNE.hpD * (t - 4) + (isVet(f) ? TUNE.hpVet : 0);
    var d = Math.max(0, f - 20), k = Math.max(0, stepOf(f));
    return TUNE.hp * (m + TUNE.hpLoop * d + TUNE.hpStep * k * (k + 1)) * (d ? TUNE.loopBase * Math.pow(TUNE.loopUp, d) : 1);
  }
  // (the second time round a big dream is as big as the biggest was: the pack that meets it is no longer a small one)
  function bossHp(hp) { return (R.floor > 20 ? Math.max(hp, 0.75 * KINDS.boss_cone.hp) : hp) * R.bossMult; }
  function quotaFor(f) { return early(f) ? TUNE.early.quota[f - 1] : f <= 20 ? 18 + 7 * f : 158 + 2 * (f - 20); } // (past the bottom: harder, not longer)

  // which Jitters walk a floor: [kind, weight, first cave floor]
  var CAVE_POOL = [
    ["spark", 10, 1], ["cracker", 4, 1], ["mini_balloon", 4, 2], ["squirrel", 2, 2], ["fly", 3, 2], ["bathdrop", 4, 3],
    ["skate", 2.5, 3], ["doorbell", 1.5, 4], ["vacuum", 1.5, 6], ["umbrella", 2.5, 6], ["cloud", 2.2, 7], ["mailbag", 2, 8],
    ["hairdryer", 2, 9],
    // Festival night, floors 11 to 14: somebody else's party has come too close. A sparkler brings its string with it.
    ["sparkler", 1.2, 11], ["rocket", 2.2, 12], ["fountain", 1.6, 13],
  ];
  var VET_POOL = [["cone", 5, 16], ["pill", 4, 16], ["thermo", 4, 17], ["clipper", 4, 18], ["scale", 1.5, 19]];
  var BOSS_ADDS = {
    boss_balloon: [["spark", 5, 0], ["cracker", 1, 0], ["fly", 1.5, 0]],
    boss_vacuum: [["spark", 4, 0], ["bathdrop", 3, 0], ["doorbell", 1, 0], ["skate", 1, 0]],
    boss_storm: [["spark", 4, 0], ["cracker", 3, 0], ["squirrel", 1, 0], ["rocket", 1.2, 0]],
    boss_cone: [["cone", 3, 0], ["pill", 3, 0]],
  };

  function buildPool(f) {
    var t = themeFloor(f), loop = f > 25, src, out = [], total = 0, i;
    if (isBoss(f)) src = BOSS_ADDS[bossKind(f)];
    else src = t >= 16 ? VET_POOL : CAVE_POOL;
    for (i = 0; i < src.length; i++) {
      var k = src[i], w = k[1];
      if (!loop && k[2] > (f > 20 ? t + 8 : t)) continue; // (just past the bottom: most of them, not yet all)
      if (k[2] === t && t > 1) w *= 2.2;          // the newcomer gets the floor
      if (k[0] === "spark" && t > 4) w *= 0.6;
      out.push({ kind: k[0], w: w });
      total += w;
    }
    R.pool = out; R.poolTotal = total;
  }
  function rollKind() {
    var r = rnd() * R.poolTotal, p = R.pool;
    for (var i = 0; i < p.length; i++) { r -= p[i].w; if (r <= 0) return p[i].kind; }
    return p[0].kind;
  }

  // ---------------------------------------------------------------- art
  // The Waiting Room sheet may not be there: every key falls back to cave art.
  function has2(name) { return !!TB.sheets.delve2 && TB.has("delve2/" + name); }
  function art2(name, fallback) { return has2(name) ? "delve2/" + name : fallback; }

  function resolveArt() {
    Object.keys(KINDS).forEach(function (id) {
      var k = KINDS[id], base = "delve/" + (k.spr || id);
      if (k.vet && has2(k.vet + "_0")) base = "delve2/" + k.vet;
      else if (k.vet) base = "delve/" + k.alt;
      k.f0 = base + "_0"; k.f1 = base + "_1";
      if (!TB.has(k.f1)) k.f1 = k.f0;
      // a second pair of frames for a Jitter that opens up
      k.o0 = k.open && TB.has("delve/" + k.open + "_0") ? "delve/" + k.open + "_0" : null;
      k.o1 = k.o0 && TB.has("delve/" + k.open + "_1") ? "delve/" + k.open + "_1" : k.o0;
      k.sheet = base.slice(0, base.indexOf("/"));
      var f = TB.frame(k.f0);
      k.h = f ? f.h : 16; k.w = f ? f.w : 16;
      k.white = null;
    });
    var half = KINDS.pill;
    half.h0 = art2("pill_half_0", half.f0); half.h1 = art2("pill_half_1", half.f1);
  }
  function whiteOf(k) {
    if (k.white === null) { var img = null; try { img = TB.tinted(k.sheet, "#ffffff"); } catch (e) { img = null; } k.white = img || false; }
    return k.white || null;
  }

  // late-load the second sheet if the boot list does not have it yet
  var triedSheet2 = false;
  function ensureSheet2() {
    if (TB.sheets.delve2 || triedSheet2) return;
    triedSheet2 = true;
    try {
      var c = view.canvas;
      var base = ((c && c.getAttribute && c.getAttribute("data-base")) || "/assets/tibbies/") + "img/";
      var bust = (c && c.getAttribute && c.getAttribute("data-v")) || "";
      var p = TB.loadSheets(base, ["delve2"], bust);
      if (p && p.then) p.then(function () { if (R && TB.sheets.delve2) { resolveArt(); if (R.map && isVet(R.floor)) renderMap(); } });
    } catch (e) {}
  }

  // ---------------------------------------------------------------- the map
  function solidAt(x, y) {
    var tx = x >> 4, ty = (y - 1) >> 4;
    if (tx < 0 || ty < 0 || tx >= AW || ty >= AH) return true;
    return R.map[ty * AW + tx] !== 0;
  }
  function boxBlocked(x, y) {
    return solidAt(x - 4, y - 3) || solidAt(x + 4, y - 3) || solidAt(x - 4, y) || solidAt(x + 4, y);
  }

  function buildMap() {
    var f = R.floor, vet = isVet(f), boss = isBoss(f);
    var rng = TB.rng(TB.hash("dream" + f) ^ R.seed);
    var m = R.map, x, y, i;
    for (y = 0; y < AH; y++) for (x = 0; x < AW; x++) m[y * AW + x] = (x === 0 || x === AW - 1 || y <= 1 || y === AH - 1) ? 1 : 0;
    R.props.length = 0;
    // pillars: a few blocks of rock, never near the middle where the pack arrives
    var want = boss ? 4 : 5 + rng.int(3), tries = 0, placed = [];
    while (placed.length < want && tries++ < 200) {
      var w = boss ? 2 : 1 + rng.int(3), h = boss ? 2 : 2 + rng.int(2);
      var px = 4 + rng.int(AW - 8 - w), py = 5 + rng.int(AH - 9 - h);
      if (boss) { // four corners of a square, so a charge has something to run into
        var q = placed.length;
        px = q % 2 ? AW - 9 - w : 8; py = q < 2 ? 7 : AH - 8 - h;
      }
      if (Math.abs(px + w / 2 - AW / 2) < 6 && Math.abs(py + h / 2 - AH / 2) < 5) continue;
      var ok = true;
      for (i = 0; i < placed.length; i++) {
        var o = placed[i];
        if (px < o.x + o.w + 3 && px + w + 3 > o.x && py < o.y + o.h + 3 && py + h + 3 > o.y) { ok = false; break; }
      }
      if (!ok) continue;
      placed.push({ x: px, y: py, w: w, h: h });
      for (y = py; y < py + h; y++) for (x = px; x < px + w; x++) m[y * AW + x] = 1;
    }
    // floor tiles
    var tiles = R.tiles;
    var f0 = vet ? art2("vet_floor_0", "delve/floor_0") : "delve/floor_0";
    var f1 = vet ? art2("vet_floor_1", "delve/floor_1") : "delve/floor_1";
    var f2 = vet ? art2("vet_floor_2", "delve/floor_2") : "delve/floor_2";
    var wf = vet ? art2("vet_wall_face", "delve/wall_face") : "delve/wall_face";
    var wt = vet ? art2("vet_wall_top", "delve/wall_top") : "delve/wall_top";
    for (y = 0; y < AH; y++) for (x = 0; x < AW; x++) {
      var idx = y * AW + x, key;
      if (m[idx]) key = (y + 1 < AH && !m[idx + AW]) ? wf : wt;
      else {
        var r = rng();
        key = r < 0.55 ? f0 : r < 0.82 ? f1 : f2;
        if (!vet && r > 0.955) key = r > 0.985 ? "delve/floor_crystal" : "delve/floor_moss";
      }
      tiles[idx] = key;
    }
    // dressing: things on the top wall, and a few solid things on the floor near the walls
    for (x = 3; x < AW - 2; x += 5 + rng.int(3)) {
      if (vet) { if (has2("vet_poster")) R.props.push({ dk: 2, key: "delve2/vet_poster", key2: null, x: x * T + 8, y: 2 * T - 1, back: true }); }
      else R.props.push({ dk: 2, key: "delve/torch_0", key2: "delve/torch_1", x: x * T + 8, y: 2 * T, back: true });
    }
    var dress = vet ? ["vet_plant", "vet_plant", "vet_bench", "vet_scale_prop", "vet_cone"] : ["crystal", "stalagmite", "stalagmite", "crystal"];
    var nd = boss ? 4 : 9;
    for (i = 0, tries = 0; i < nd && tries < 120; tries++) {
      var side = rng.int(4), tx, ty;
      if (side === 0) { tx = 2 + rng.int(AW - 4); ty = 2; }
      else if (side === 1) { tx = 2 + rng.int(AW - 4); ty = AH - 2; }
      // (the side walls keep off rows 3 and AH-3: a thing there and one beside it on the top or bottom wall would seal the corner tile)
      else if (side === 2) { tx = 1; ty = 4 + rng.int(AH - 7); }
      else { tx = AW - 2; ty = 4 + rng.int(AH - 7); }
      if (m[ty * AW + tx] || m[ty * AW + tx - 1] === 2 || m[ty * AW + tx + 1] === 2 || m[(ty - 1) * AW + tx] === 2 || m[(ty + 1) * AW + tx] === 2) continue;
      var name = dress[rng.int(dress.length)], pk, pk2 = null;
      if (vet) { if (!has2(name)) continue; pk = "delve2/" + name; }
      else if (name === "crystal") { pk = "delve/crystal_0"; pk2 = "delve/crystal_1"; }
      else pk = "delve/stalagmite";
      var fr = TB.frame(pk), wide = fr && fr.w > 16;
      if (wide && (tx + 1 >= AW - 1 || m[ty * AW + tx + 1])) continue;
      m[ty * AW + tx] = 2;
      if (wide) m[ty * AW + tx + 1] = 2;
      R.props.push({ dk: 2, key: pk, key2: pk2, x: tx * T + (wide ? 16 : 8), y: ty * T + 15, back: false });
      i++;
    }
    renderMap();
  }

  // paint the floor once; the frame loop then blits it
  function renderMap() {
    var c = R.mapCanvas;
    try {
      if (!c) { c = document.createElement("canvas"); c.width = PW; c.height = PH; }
      var g = c.getContext("2d");
      g.imageSmoothingEnabled = false;
      for (var y = 0; y < AH; y++) for (var x = 0; x < AW; x++) TB.spr(g, R.tiles[y * AW + x], x * T, y * T, { tl: true });
      if (isVet(R.floor) && !has2("vet_floor_0")) { g.fillStyle = "rgba(196,240,222,0.42)"; g.fillRect(0, 0, PW, PH); }
      R.mapCanvas = c;
    } catch (e) { R.mapCanvas = null; }
  }

  // a free spot about `dist` from x,y (tmpX, tmpY)
  function freeSpot(x, y, dist) {
    for (var i = 0; i < 40; i++) {
      var a = rnd() * TAU, d = dist * (i < 20 ? 1 : 0.6);
      var nx = clamp(x + Math.cos(a) * d, X0 + 8, X1 - 8), ny = clamp(y + Math.sin(a) * d, Y0 + 10, Y1 - 6);
      if (!boxBlocked(nx, ny) && !boxBlocked(nx, ny - 8) && TB.dist(nx, ny, x, y) > dist * 0.45) { tmpX = nx; tmpY = ny; return; }
    }
    tmpX = x; tmpY = y;
  }

  // ---------------------------------------------------------------- effects, floating text
  var FX_POP = 0, FX_RING = 1, FX_CONE = 2, FX_SPR = 3, FX_TRAIL = 4, FX_BEAM = 5, FX_BOLT = 6, FX_CIRC = 7, FX_FW = 8, FX_GOLD = 9,
    FX_SHOCK = 10, FX_ARC = 11, FX_LION = 12, FX_PILLAR = 13;
  var GOLD = "#f8c838", PALE = "#fff6d0";
  var LION = [
    ".....MM...MM.....",
    "...MMmmMMMmmMM...",
    "..MmmmmmmmmmmmM..",
    ".MmmFFmmmmmFFmmM.",
    ".MmmFFFFFFFFFmmM.",
    "MmmFFFFFFFFFFFmmM",
    "MmmFEEFFFFFEEFmmM",
    "MmmFFEFFFFFEFFmmM",
    "MmmFFFFNNNFFFFmmM",
    "MmmmFFFFNFFFFmmmM",
    ".MmmFTOOOOOTFmmM.",
    ".MmmmFOOOOOFmmmM.",
    "..MmmFTOOOTFmmM..",
    "..MMmmFFFFFmmMM..",
    "...MMmmmmmmmMM...",
    ".....MMMMMMM.....",
  ], LIONC = { M: "#c98a20", m: "#f8c838", F: "#fff0c0", E: "#4a2c3c", N: "#8a4a3a", O: "#a8483c", T: "#ffffff" };
  // Sparks: little squares that fly, fall and shrink. They have a pool of their own, so a busy floor never
  // crowds the other effects out (and the other way round). list: R.sparks on the floor, R.cardSparks on the screen.
  var MAXSP = 260;
  function spark(list, x, y, vx, vy, life, c, s, g) {
    if (list.length >= MAXSP) return;
    list.push({ x: x, y: y, vx: vx, vy: vy, t: 0, life: life, c: c, s: s || 2, g: g === undefined ? 120 : g });
  }
  // n sparks thrown out all round; up: how much they are thrown upward as well
  function shower(list, x, y, n, speed, cols, up, life, g) {
    for (var i = 0; i < n; i++) {
      var a = rnd() * TAU, v = speed * rr(0.35, 1);
      spark(list, x, y, Math.cos(a) * v, Math.sin(a) * v * 0.8 - (up || 0) * rr(0.5, 1), (life || 0.6) * rr(0.6, 1.1), cols[i % cols.length], i % 3 ? 2 : 3, g);
    }
  }
  function stepSparks(list, dt) {
    for (var i = list.length - 1; i >= 0; i--) {
      var q = list[i];
      q.t += dt;
      if (q.t >= q.life) { list[i] = list[list.length - 1]; list.length--; continue; }
      q.vy += q.g * dt; q.x += q.vx * dt; q.y += q.vy * dt;
    }
  }
  function drawSparks(ctx, list, cx, cy) {
    for (var i = 0; i < list.length; i++) {
      var q = list[i], z = q.t > q.life * 0.65 ? Math.max(1, q.s - 1) : q.s;
      ctx.fillStyle = q.c;
      ctx.fillRect(Math.round(q.x - cx), Math.round(q.y - cy), z, z);
    }
  }
  // light in straight lines, made of squares that get smaller as they go
  function rays(ctx, x, y, r0, r1, n, phase, c) {
    ctx.fillStyle = c;
    for (var i = 0; i < n; i++) {
      var a = phase + i * TAU / n, ca = Math.cos(a), sa = Math.sin(a);
      for (var r = r0; r < r1; r += 5) { var z = r < r0 + (r1 - r0) * 0.4 ? 3 : r < r0 + (r1 - r0) * 0.75 ? 2 : 1; ctx.fillRect(Math.round(x + ca * r), Math.round(y + sa * r), z, z); }
    }
  }

  function addFx(type, x, y, life, a, b, c, key) {
    var fx = R.fx;
    if (fx.length > 160) return;
    var f = R.fxFree.pop() || {};
    f.type = type; f.x = x; f.y = y; f.t = 0; f.life = life; f.a = a || 0; f.b = b || 0; f.c = c || 0; f.key = key || null;
    fx.push(f);
  }
  function addText(str, x, y, color) {
    var ts = R.texts;
    if (ts.length > 24) ts.shift();
    ts.push({ s: str, x: x, y: y, t: 0, c: color || TB.COL.cream });
  }
  function shake(n) { if (R.shake < n) R.shake = n; }
  function popSfx() { if (R.time - R.popAt > 0.05) { R.popAt = R.time; sfx("pop", rr(0.9, 1.3), 0.5); } }
  // A firework going up: a soft burst of coloured lights (delve2/fw_burst_0..3) and nothing else. No flash, no
  // shake, no bang. look: 0 gold, pink and teal together, 1 pink and violet, 2 teal and blue.
  var FW_BURST = [[], [], []], FW_SPARK = ["delve2/fw_spark_0", "delve2/fw_spark_1"], FW_FLY = [];
  (function () {
    var tags = ["", "_b", "_c"], i, j;
    for (i = 0; i < 3; i++) for (j = 0; j < 4; j++) FW_BURST[i].push("delve2/fw_burst" + tags[i] + "_" + j);
    for (i = 0; i < 8; i++) FW_FLY.push(["delve2/rocket_fly" + i + "_0", "delve2/rocket_fly" + i + "_1"]);
  })();
  function fwBurst(x, y, look, life) { addFx(FX_FW, x, y, life || 0.5, 0, 0, look || 0); }
  function softPop() { if (R.time - R.popAt > 0.09) { R.popAt = R.time; sfx("pop", rr(1.3, 1.6), 0.26); } }

  // ---------------------------------------------------------------- hazards and shots (the only things besides touch that cost courage)
  function addHazard(x, y, r, wait, delay, track) {
    if (R.haz.length > 60) return;
    var h = R.hazFree.pop() || {};
    h.x = clamp(x, X0, X1); h.y = clamp(y, Y0, Y1); h.r = r; h.wait = wait; h.delay = delay; h.t = 0; h.track = !!track;
    R.haz.push(h);
  }
  function addShot(x, y, ux, uy, speed) {
    if (R.shots.length > 50) return;
    var s = R.shotFree.pop() || {};
    s.x = x; s.y = y; s.vx = ux * speed; s.vy = uy * speed; s.t = 0; s.life = 5; s.fw = false;
    R.shots.push(s);
    return s;
  }

  function updateHazards(dt) {
    var hz = R.haz, pl = R.pl;
    for (var i = hz.length - 1; i >= 0; i--) {
      var h = hz[i];
      if (h.wait > 0) {
        h.wait -= dt;
        if (h.track) { h.x = clamp(pl.x, X0, X1); h.y = clamp(pl.y, Y0, Y1); }
        continue;
      }
      h.t += dt;
      if (h.t >= h.delay) {
        addFx(FX_BOLT, h.x, h.y, 0.28);
        if (R.time - R.thunderAt > 0.12) { R.thunderAt = R.time; sfx("thunder", rr(0.9, 1.2), 0.6); }
        shake(2);
        var dx = pl.x - h.x, dy = pl.y - h.y;
        if (dx * dx + dy * dy < (h.r + 2) * (h.r + 2)) R.hurtQ = true;
        R.hazFree.push(h);
        hz[i] = hz[hz.length - 1]; hz.length--;
      }
    }
  }

  function updateShots(dt) {
    var sh = R.shots, pl = R.pl;
    for (var i = sh.length - 1; i >= 0; i--) {
      var s = sh[i], gone = false;
      s.t += dt; s.x += s.vx * dt; s.y += s.vy * dt;
      var dx = pl.x - s.x, dy = pl.y - 5 - s.y;
      if (dx * dx + dy * dy < 30) { R.hurtQ = true; gone = true; }
      else if (s.t > s.life || s.x < X0 - 4 || s.x > X1 + 4 || s.y < Y0 - 12 || s.y > Y1 + 4) gone = true;
      if (gone) { addFx(FX_POP, s.x, s.y + 6, 0.2, 0, 0, 1); R.shotFree.push(s); sh[i] = sh[sh.length - 1]; sh.length--; }
    }
  }
  function clearShots(x, y, r) {
    var sh = R.shots;
    for (var i = sh.length - 1; i >= 0; i--) {
      var s = sh[i], dx = s.x - x, dy = s.y - y;
      if (dx * dx + dy * dy < r * r) { addFx(FX_POP, s.x, s.y + 6, 0.2, 0, 0, 1); R.shotFree.push(s); sh[i] = sh[sh.length - 1]; sh.length--; }
    }
  }

  // ---------------------------------------------------------------- the Jitters
  function aiWalk(e, dt, ux, uy) { e.mx = ux * e.spd; e.my = uy * e.spd; }

  function aiSpark(e, dt, ux, uy) {
    var w = Math.sin(e.t * 6 + e.ph) * 0.9;
    e.mx = (ux - uy * w) * e.spd; e.my = (uy + ux * w) * e.spd;
    e.z = Math.abs(Math.sin(e.t * 9 + e.ph)) * 3;
  }

  function aiCracker(e, dt, ux, uy, d) {
    if (e.state === 0) {
      aiWalk(e, dt, ux, uy);
      if (d < 34 && e.spawnT <= 0) { e.state = 1; e.st = 1.15; }
      return;
    }
    e.mx = 0; e.my = 0; e.st -= dt;
    if (e.st <= 0) {
      e.dead = true;
      addFx(FX_POP, e.x, e.y, 0.3);
      popSfx(); shake(1.2);
      for (var i = 0; i < 4; i++) {
        var a = Math.PI / 4 + i * Math.PI / 2, s = spawnEnemy("spark", e.x + Math.cos(a) * 4, e.y + Math.sin(a) * 4);
        if (s) { s.vx = Math.cos(a) * 150; s.vy = Math.sin(a) * 150; s.spawnT = 0.2; }
      }
    }
  }

  function aiBalloon(e, dt, ux, uy) { e.mx = ux * e.spd; e.my = uy * e.spd; }

  function aiSquirrel(e, dt, ux, uy, d) {
    if (e.state === 1) { // making off with a biscuit
      e.mx = -ux * e.spd * 1.25; e.my = -uy * e.spd * 1.25;
      e.st -= dt;
      if (e.st <= 0 || d > R.fleeDist) { e.dead = true; addFx(FX_SPR, e.x, e.y - 4, 0.4, 0, 0, -10, "delve/snow_puff_0"); }
      return;
    }
    var w = Math.sin(e.t * 7 + e.ph) > 0 ? 0.95 : -0.95;
    e.mx = (ux - uy * w) * e.spd * 0.78; e.my = (uy + ux * w) * e.spd * 0.78;
  }

  function aiDoorbell(e, dt, ux, uy, d) {
    e.st -= dt;
    if (e.state === 1) { e.mx = 0; e.my = 0; if (e.st <= 0) { e.state = 0; e.st = rr(4, 6); } return; }
    if (d > 38) aiWalk(e, dt, ux, uy); else { e.mx = 0; e.my = 0; }
    if (e.st <= 0 && d < 170 && e.spawnT <= 0) {
      e.state = 1; e.st = 0.8;
      addFx(FX_CIRC, e.x, e.y - 6, 0.5, 0, 70, 0, "#f2c040");
      sfx("bell", rr(0.95, 1.1), 0.5);
      var en = R.en;
      for (var i = 0; i < en.length; i++) {
        var o = en[i], dx = o.x - e.x, dy = o.y - e.y;
        if (!o.k.boss && o !== e && dx * dx + dy * dy < 4900) o.haste = 3;
      }
    }
  }

  function pullPlayer(e, ux, uy, d, range, force) {
    if (d < range && e.spawnT <= 0 && e.stun <= 0 && !(e.turned > 0)) { var f = force * (1 - (d / range) * 0.6); R.pullX -= ux * f; R.pullY -= uy * f; }
  }
  function aiVacuum(e, dt, ux, uy, d) { aiWalk(e, dt, ux, uy); pullPlayer(e, ux, uy, d, 95, 20); }

  function aiCloud(e, dt, ux, uy, d) {
    var s = e.spd, side = e.ph > Math.PI ? 1 : -1;
    if (d > 86) { e.mx = ux * s; e.my = uy * s; }
    else if (d < 56) { e.mx = -ux * s; e.my = -uy * s; }
    else { e.mx = -uy * s * 0.6 * side; e.my = ux * s * 0.6 * side; }
    e.st -= dt;
    if (e.st <= 0 && d < 150 && e.spawnT <= 0) {
      e.st = rr(3.2, 4.4);
      var pl = R.pl;
      addHazard(pl.x + pl.vx * 0.35, pl.y + pl.vy * 0.35, 11, 0, 0.95, false);
      e.flash = 0.2;
    }
  }

  function aiMailbag(e, dt, ux, uy, d) {
    aiWalk(e, dt, ux, uy);
    e.st -= dt;
    if (e.st <= 0 && d < 140 && e.spawnT <= 0) { e.st = rr(2.6, 3.4); addShot(e.x, e.y - 8, ux, uy, 44); e.flash = 0.12; }
  }

  // the fly circles just out of reach, then darts straight through where the pack is standing
  function aiFly(e, dt, ux, uy, d) {
    e.st -= dt;
    if (e.state === 1) {
      e.mx = e.dx * e.spd * 2.6; e.my = e.dy * e.spd * 2.6;
      if (e.st <= 0) { e.state = 0; e.st = rr(1.8, 3.2); }
      return;
    }
    var side = e.ph > Math.PI ? 1 : -1, pull = d > 54 ? 1 : d < 38 ? -0.8 : 0;
    e.mx = (ux * pull - uy * side) * e.spd; e.my = (uy * pull + ux * side) * e.spd;
    if (e.st <= 0 && d < 80 && e.spawnT <= 0) { e.state = 1; e.st = 0.55; e.dx = ux; e.dy = uy; }
  }

  // the skateboard never walks: it lines up, rattles, then rolls a long way in a straight line and bounces off the rock
  function aiSkate(e, dt, ux, uy) {
    e.st -= dt;
    if (e.state === 0) {
      e.mx = 0; e.my = 0; e.dx = ux; e.dy = uy;
      if (e.st <= 0 && e.spawnT <= 0) { e.state = 1; e.st = 1.5; }
      return;
    }
    var s = e.spd * 3.2, nx = e.x + e.dx * s * dt, ny = e.y + e.dy * s * dt;
    if (nx <= X0 || nx >= X1 || solidAt(nx, e.y)) e.dx = -e.dx;
    if (ny <= Y0 || ny >= Y1 || solidAt(e.x, ny)) e.dy = -e.dy;
    e.mx = e.dx * s; e.my = e.dy * s;
    if (e.st <= 0) { e.state = 0; e.st = rr(0.7, 1.2); }
  }

  // the umbrella walks furled. Near the pack it snaps open, and an open umbrella shrugs off most of a bark until it tires
  function aiUmbrella(e, dt, ux, uy, d) {
    e.st -= dt;
    if (e.state === 1) {
      e.mx = ux * e.spd * 0.45; e.my = uy * e.spd * 0.45;
      if (e.st <= 0) { e.state = 2; e.st = 2.8; }
      return;
    }
    aiWalk(e, dt, ux, uy);
    if (e.state === 2 && e.st <= 0) e.state = 0;
    if (e.state === 0 && d < 58 && e.spawnT <= 0) { e.state = 1; e.st = 2.2; addFx(FX_POP, e.x, e.y - 8, 0.2, 0, 0, 1); sfx("pop", 0.6, 0.4); }
  }

  // the hair dryer keeps its distance and blows: the pack is pushed away from it, into whatever is behind
  function aiDryer(e, dt, ux, uy, d) {
    var s = e.spd, side = e.ph > Math.PI ? 1 : -1;
    if (d > 78) { e.mx = ux * s; e.my = uy * s; }
    else if (d < 50) { e.mx = -ux * s * 0.8; e.my = -uy * s * 0.8; }
    else { e.mx = -uy * s * 0.5 * side; e.my = ux * s * 0.5 * side; }
    e.st -= dt;
    if (e.state === 1) {
      pullPlayer(e, -ux, -uy, d, 110, 26);
      if (((e.st * 9) | 0) !== (((e.st + dt) * 9) | 0)) addFx(FX_SPR, e.x + ux * 12, e.y - 6, 0.35, 0, ux * 80, uy * 80, "delve/snow_puff_0");
      if (e.st <= 0) { e.state = 0; e.st = rr(2.2, 3.2); }
    } else if (e.st <= 0 && d < 110 && e.spawnT <= 0) { e.state = 1; e.st = 1.6; }
  }

  // the Waiting Room
  function aiCone(e, dt, ux, uy) {
    e.st -= dt;
    if (e.state === 0) {
      e.mx = 0; e.my = 0; e.z = 0;
      if (e.st <= 0) { e.state = 1; e.st = 0.34; e.dx = ux; e.dy = uy; }
    } else {
      var s = e.spd * 2.4;
      e.mx = e.dx * s; e.my = e.dy * s;
      e.z = Math.sin(clamp(1 - e.st / 0.34, 0, 1) * Math.PI) * 5;
      if (e.st <= 0) { e.state = 0; e.st = 0.3; }
    }
  }

  function aiClipper(e, dt, ux, uy, d) {
    e.st -= dt;
    if (e.state === 0) { aiWalk(e, dt, ux, uy); if (d < 66 && e.spawnT <= 0) { e.state = 1; e.st = 0.45; e.dx = ux; e.dy = uy; } }
    else if (e.state === 1) { e.mx = 0; e.my = 0; if (e.st <= 0) { e.state = 2; e.st = 0.32; } }
    else if (e.state === 2) { e.mx = e.dx * 175; e.my = e.dy * 175; if (e.st <= 0) { e.state = 3; e.st = 0.7; } }
    else { e.mx = 0; e.my = 0; if (e.st <= 0) e.state = 0; }
  }

  function aiThermo(e, dt, ux, uy) {
    e.st -= dt;
    if (e.state === 0) { e.mx = 0; e.my = 0; e.dx = ux; e.dy = uy; if (e.st <= 0) { e.state = 1; e.st = 0.5; } }
    else { e.mx = e.dx * 135; e.my = e.dy * 135; if (e.st <= 0) { e.state = 0; e.st = 0.65; } }
  }

  function aiScale(e, dt, ux, uy) {
    var drag = 1 - 0.4 * dt;
    e.dx = e.dx * drag + ux * 70 * dt; e.dy = e.dy * drag + uy * 70 * dt;
    var v = Math.sqrt(e.dx * e.dx + e.dy * e.dy), max = e.spd * 1.7;
    if (v > max) { e.dx *= max / v; e.dy *= max / v; }
    e.mx = e.dx; e.my = e.dy;
  }

  // ---- Festival night (theme floors 11 to 14): fireworks. They are loud and they do not know it.
  // The rule for all three: nothing strikes where you stand. What is coming is drawn on the floor for at
  // least 0.6 s first (drawFwTells), its line is fixed from the first moment of the tell, and a walk takes
  // you off it. A shooed firework goes up in lights (fwBurst), without a sound.
  var FW = {
    stringMin: 2, stringMax: 3,             // sparkler: how many follow the first
    aim: 0.8, fly: 0.85, flySpd: 150,       // rocket: seconds of tell, seconds of flight, pixels a second
    tell: 0.9, fan: 5, gap: 0.42,           // fountain: seconds of tell, sparks in a fan, radians between two sparks
    sparkSpd: 40, sparkLife: 2.7,           // its sparks are slower than a walk and fizzle out after about 108 px
    aimGap: 0.5, fanGap: 0.9,               // never a volley: at least this long between two rockets' tells, and two fountains'
  };
  var fwSerial = 0;
  // is there room to fly? A rocket with rock in its face waddles round it first.
  function fwClear(e, ux, uy) {
    for (var q = 8; q <= 32; q += 8) {
      var x = e.x + ux * q, y = e.y + uy * q;
      if (x <= X0 || x >= X1 || y <= Y0 || y >= Y1 || solidAt(x, y)) return false;
    }
    return true;
  }

  // the sparkler is light and quick and never alone: the first one weaves in, the rest keep to its heels
  function aiSparkler(e, dt, ux, uy, d) {
    var L = e.lead;
    if (e.c === 0) { // just lit: the rest of the string lights behind it
      e.c = 1;
      if (!L && !R.cleared) {
        var n = FW.stringMin + ((rnd() * (FW.stringMax - FW.stringMin + 1)) | 0), prev = e;
        for (var i = 1; i <= n; i++) {
          var f = spawnEnemy("sparkler", e.x - ux * 11 * i, e.y - uy * 11 * i);
          if (!f) break;
          f.c = 1; f.lead = prev; f.b = prev.a; f.t = e.t - i * 0.22; f.ph = e.ph; f.spd = e.spd; f.spawnT = e.spawnT;
          prev = f;
        }
      }
    }
    // the one in front was shooed (or its body has been handed to another Jitter): lead on alone
    if (L && (L.dead || L.kind !== "sparkler" || L.a !== e.b)) L = e.lead = null;
    var w = Math.sin(e.t * 5 + e.ph), s = e.spd;
    if (L) {
      var lx = L.x - e.x, ly = L.y - e.y, ld = Math.sqrt(lx * lx + ly * ly) || 1;
      if (ld > 120) e.lead = null; // lost the string
      else { ux = lx / ld; uy = ly / ld; s *= ld > 15 ? 1.3 : ld < 9 ? 0.5 : 1; w *= 0.35; }
    } else w *= 1.15;
    e.mx = (ux - uy * w) * s; e.my = (uy + ux * w) * s;
    e.z = Math.abs(Math.sin(e.t * 8 + e.ph)) * 2;
  }

  // The rocket waddles in on its fins, then fizzes where it stands with its whole path dotted on the floor.
  // It flies that line and no other, goes up in harmless lights where it stops, and has to sit a while.
  function aiRocket(e, dt, ux, uy, d) {
    e.st -= dt;
    if (e.state === 0) { // waddling closer
      e.z = 0;
      var ready = e.st <= 0 && d < 140 && e.spawnT <= 0 && onScreen(e, -6), room = ready && fwClear(e, ux, uy);
      if (d > 64 || (ready && !room)) aiWalk(e, dt, ux, uy); else { e.mx = 0; e.my = 0; }
      if (room && R.time - (R.fwAim || -9) > FW.aimGap) {
        R.fwAim = R.time;
        e.state = 1; e.st = FW.aim; e.dx = ux; e.dy = uy; e.face = ux < 0 ? -1 : 1;
        e.a = ((Math.round(Math.atan2(uy, ux) / (Math.PI / 4)) % 8) + 8) % 8; // which of its eight pictures in flight
        sfx("sniff", 1.5, 0.3);
      }
    } else if (e.state === 1) { // fizzing: the line does not move again
      e.mx = 0; e.my = 0; e.haste = 0;
      if (e.st <= 0) { e.state = 2; e.st = FW.fly; sfx("sniff", 0.75, 0.35); }
    } else if (e.state === 2) { // away, as far as the dots said and no further (a doorbell cannot hurry it)
      var nx = e.x + e.dx * 7, ny = e.y + e.dy * 7;
      e.mx = e.dx * FW.flySpd; e.my = e.dy * FW.flySpd; e.z = 4; e.haste = 0;
      if (((e.st * 16) | 0) !== (((e.st + dt) * 16) | 0)) addFx(FX_SPR, e.x - e.dx * 9, e.y - 4 - e.dy * 9, 0.3, 0, -e.dx * 24, -e.dy * 24 - 8, "delve/snow_puff_1");
      if (e.st <= 0 || nx <= X0 || nx >= X1 || ny <= Y0 || ny >= Y1 || solidAt(nx, ny)) {
        e.state = 3; e.st = rr(1.6, 2.2); e.mx = 0; e.my = 0; e.z = 0;
        fwBurst(e.x + e.dx * 5, e.y - 10 + e.dy * 3, 1, 0.55);
        softPop();
      }
    } else { // spent, for a moment
      e.mx = 0; e.my = 0;
      if (e.st <= 0) { e.state = 0; e.st = rr(0.5, 1.2); }
    }
  }

  // The fountain finds a place to stand and stays there. Every few seconds the cone shakes, the lines of its
  // fan grow on the floor, and then it throws: slow sparks, far enough apart to walk between. The fan is
  // aimed where you stood when the shaking began. The Big Bark puts the sparks out.
  function fwShot(x, y, ux, uy) {
    var s = addShot(x, y, ux, uy, FW.sparkSpd);
    if (s) { s.life = FW.sparkLife; s.fw = has2("fw_spark_0"); }
  }
  function fountainTell(e, ux, uy) { // one fountain at a time starts to shake
    if (R.time - (R.fwFan || -9) < FW.fanGap) return;
    R.fwFan = R.time;
    e.state = 1; e.st = FW.tell; e.dx = ux; e.dy = uy;
  }
  function aiFountain(e, dt, ux, uy, d) {
    e.st -= dt;
    if (e.state === 0) { // walking in
      if (d > 88 || !onScreen(e, -6)) aiWalk(e, dt, ux, uy); else { e.mx = 0; e.my = 0; } // on a narrow screen 88 px is at the very edge: it comes in until it can be seen to shake
      if (e.st <= 0 && d < 112 && e.spawnT <= 0 && onScreen(e, -6)) fountainTell(e, ux, uy);
      return;
    }
    e.mx = 0; e.my = 0; // planted
    if (e.state === 1) { // the tell: the fan is fixed now
      if (e.st <= 0) {
        e.state = 2; e.st = rr(3.0, 3.8); e.flash = 0.12;
        var a0 = Math.atan2(e.dy, e.dx), half = (FW.fan - 1) / 2;
        for (var i = 0; i < FW.fan; i++) {
          var a = a0 + (i - half) * FW.gap;
          fwShot(e.x + Math.cos(a) * 6, e.y - 8 + Math.sin(a) * 5, Math.cos(a), Math.sin(a));
        }
        softPop();
      }
    } else if (e.st <= 0) { // rested
      if (d > 130 || !onScreen(e, 10)) { e.state = 0; e.st = 0.4; } // the pack has moved on: pull up and follow
      else fountainTell(e, ux, uy);
    }
  }

  // what the fireworks are about to do, on the floor under everything: the rocket's whole flight dot by dot as
  // far as the rock, and the fountain's fan, growing. Drawn from the first frame of the tell to the last.
  function drawFwTells(ctx, cx, cy) {
    var en = R.en, bl = (R.tick >> 2) & 1, i, q;
    for (i = 0; i < en.length; i++) {
      var e = en[i];
      if (e.dead || e.state !== 1 || !e.k.fw || e.spawnT > 0) continue;
      var x = e.x - cx, y = e.y - cy;
      if (x < -160 || y < -160 || x > view.w + 160 || y > view.h + 160) continue;
      if (e.k.fw === 2) {
        var reach = FW.flySpd * FW.fly + 6, ex = x, ey = y;
        ctx.fillStyle = bl ? "#fff4dc" : "#f2c040";
        for (q = 10; q <= reach; q += 9) {
          var px = e.x + e.dx * q, py = e.y + e.dy * q;
          if (px <= X0 || px >= X1 || py <= Y0 || py >= Y1 || solidAt(px, py)) break;
          ex = px - cx; ey = py - cy;
          ctx.fillRect(Math.round(ex) - 1, Math.round(ey) - 3, 2, 2);
        }
        dots(ctx, ex, ey - 2, 5, 0.7, 8, R.time * 3, bl ? "#fff4dc" : "#f2c040"); // where it will stop
      } else if (e.k.fw === 3) {
        var a0 = Math.atan2(e.dy, e.dx), half = (FW.fan - 1) / 2, far = 12 + 38 * (0.3 + 0.7 * clamp(1 - e.st / FW.tell, 0, 1));
        ctx.fillStyle = bl ? "#fff4dc" : "#f29ab0";
        for (var j = 0; j < FW.fan; j++) {
          var a = a0 + (j - half) * FW.gap, ca = Math.cos(a), sa = Math.sin(a);
          for (q = 12; q <= far; q += 7) ctx.fillRect(Math.round(x + ca * q) - 1, Math.round(y - 2 + sa * q) - 1, 2, 2);
        }
      }
    }
  }

  function countKind(kind) {
    var en = R.en, n = 0;
    for (var i = 0; i < en.length; i++) if (en[i].kind === kind && !en[i].dead) n++;
    return n;
  }

  // bosses
  function aiBossBalloon(e, dt, ux, uy, d) {
    e.mx = ux * e.spd; e.my = uy * e.spd;
    if (e.spawnT > 0) return;
    var low = e.hp < e.mhp / 2;
    e.st -= dt;
    if (e.st <= 0) {
      e.st = low ? 3.3 : 4.5;
      if (countKind("mini_balloon") < 12) {
        var n = low ? 3 : 2;
        for (var i = 0; i < n; i++) {
          var a = rnd() * TAU, m = spawnEnemy("mini_balloon", e.x + Math.cos(a) * 14, e.y + Math.sin(a) * 10);
          if (m) { m.vx = Math.cos(a) * 130; m.vy = Math.sin(a) * 130; m.spawnT = 0.25; }
        }
        e.flash = 0.15; popSfx();
      }
    }
    e.b -= dt;
    if (e.b <= 0) { // a gust of hot air: a shove, not a hit
      e.b = 7.5;
      addFx(FX_CIRC, e.x, e.y - 8, 0.6, 0, 90, 0, "#fff4dc");
      sfx("boss", 1.3, 0.5);
      if (d < 92) { R.pl.kx += ux * 230; R.pl.ky += uy * 230; }
    }
  }

  function aiBossVacuum(e, dt, ux, uy, d) {
    if (e.spawnT > 0) { e.mx = 0; e.my = 0; return; }
    var low = e.hp < e.mhp / 2;
    e.st -= dt;
    if (e.state === 0) { // lines up
      if (e.st > 0.45) { e.mx = ux * e.spd; e.my = uy * e.spd; e.dx = ux; e.dy = uy; } else { e.mx = 0; e.my = 0; }
      pullPlayer(e, ux, uy, d, 130, 26);
      if (e.st <= 0) { e.state = 1; e.st = 1.15; sfx("boss", 1, 0.7); }
    } else if (e.state === 1) { // charges in a straight line
      e.mx = e.dx * 180; e.my = e.dy * 180;
      var fx = e.x + e.dx * 14, fy = e.y + e.dy * 14;
      if (fx < X0 || fx > X1 || fy < Y0 || fy > Y1 || solidAt(fx, fy)) {
        e.state = 2; e.st = 1.3; e.mx = 0; e.my = 0;
        shake(4); sfx("thunder", 0.7, 0.6);
        addFx(FX_POP, fx, fy, 0.3);
      } else if (e.st <= 0) { e.state = 0; e.st = low ? 0.6 : 1.2; }
    } else { // sees stars
      e.mx = 0; e.my = 0;
      if (e.st <= 0) { e.state = 0; e.st = low ? 0.7 : 1.3; }
    }
  }

  function aiBossStorm(e, dt, ux, uy, d) {
    var s = e.spd, side = Math.sin(e.t * 0.4) > 0 ? 1 : -1;
    if (d > 110) { e.mx = ux * s; e.my = uy * s; }
    else if (d < 70) { e.mx = -ux * s; e.my = -uy * s; }
    else { e.mx = -uy * s * 0.7 * side; e.my = ux * s * 0.7 * side; }
    if (e.spawnT > 0) return;
    var low = e.hp < e.mhp / 2, pl = R.pl, i, a;
    e.st -= dt;
    if (e.st <= 0) {
      // a pattern every four and a half seconds (three and a half once it is half shooed), and room to walk out
      // of each: four bolts that follow (six later on), a ring of six with one in the middle, a line of seven
      e.st = low ? 3.5 : 4.5;
      var pat = e.c++ % 3;
      e.flash = 0.2; sfx("boss", 0.8, 0.6);
      if (pat === 0) { for (i = 0; i < (low ? 6 : 4); i++) addHazard(pl.x, pl.y, 12, 0.42 * i, 0.8, true); }
      else if (pat === 1) {
        for (i = 0; i < 6; i++) { a = i * TAU / 6; addHazard(pl.x + Math.cos(a) * 44, pl.y + Math.sin(a) * 44, 11, 0, 1.0, false); }
        addHazard(pl.x, pl.y, 12, 0.6, 0.9, false);
      } else {
        a = rnd() * Math.PI;
        for (i = -3; i <= 3; i++) addHazard(pl.x + Math.cos(a) * i * 22, pl.y + Math.sin(a) * i * 22, 11, Math.abs(i) * 0.08, 1.0, false);
      }
    }
    e.b -= dt;
    if (e.b <= 0) {
      e.b = 9;
      if (countKind("cloud") < 3) { var m = spawnEnemy("cloud", e.x + rr(-20, 20), e.y + rr(-10, 20)); if (m) m.spawnT = 0.6; }
    }
  }

  function aiBossCone(e, dt, ux, uy, d) {
    if (e.spawnT > 0) { e.mx = 0; e.my = 0; return; }
    var low = e.hp < e.mhp / 2;
    e.st -= dt;
    if (e.state === 0) { // shuffles after you
      e.mx = ux * e.spd; e.my = uy * e.spd; e.z = 0;
      if (e.st <= 0) {
        var hop = Math.min(d + 8, 140);
        e.state = 1; e.st = low ? 0.6 : 0.78;
        e.dx = clamp(e.x + ux * hop, X0 + 12, X1 - 12); e.dy = clamp(e.y + uy * hop, Y0 + 10, Y1 - 4);
      }
    } else if (e.state === 1) { // crouches: the landing spot is marked
      e.mx = 0; e.my = 0;
      if (e.st <= 0) { e.state = 2; e.st = 0.6; e.a = e.x; e.b = e.y; }
    } else { // the scoop
      var k = clamp(1 - e.st / 0.6, 0, 1);
      e.x = TB.lerp(e.a, e.dx, k); e.y = TB.lerp(e.b, e.dy, k);
      e.mx = 0; e.my = 0; e.z = Math.sin(k * Math.PI) * 42;
      if (e.st <= 0) {
        e.z = 0; e.state = 0; e.st = low ? 0.7 : 1.15;
        shake(4); sfx("thunder", 0.6, 0.6);
        addFx(FX_CIRC, e.x, e.y - 2, 0.4, 0, 40, 0, "#fff4dc");
        var pl = R.pl, dx = pl.x - e.x, dy = pl.y - e.y;
        if (dx * dx + dy * dy < 26 * 26) R.hurtQ = true;
        e.c++;
        if (e.c % 2 === 0 && countKind("thermo") < 8) {
          for (var i = 0; i < 2; i++) { var m = spawnEnemy("thermo", e.x + (i ? 18 : -18), e.y + 4); if (m) { m.spawnT = 0.4; m.st = 0.9; } }
        }
      }
    }
  }

  // hp, speed, radius, courage motes, how much knockback it takes
  var KINDS = {
    spark:        { hp: 8, spd: 44, r: 4, xp: 1, kb: 1, cy: 5, fps: 8, ai: aiSpark },
    cracker:      { hp: 26, spd: 30, r: 5, xp: 2, kb: 0.9, cy: 7, fps: 6, ai: aiCracker },
    mini_balloon: { hp: 70, spd: 17, r: 6, xp: 3, kb: 0.5, cy: 12, fps: 2, float: true, hover: 3, ai: aiBalloon },
    squirrel:     { hp: 20, spd: 62, r: 5, xp: 2, kb: 1, cy: 7, fps: 10, ai: aiSquirrel },
    bathdrop:     { hp: 34, spd: 28, r: 5, xp: 2, kb: 0.9, cy: 7, fps: 4, split: true, ai: aiWalk },
    doorbell:     { hp: 44, spd: 24, r: 5, xp: 3, kb: 0.8, cy: 7, fps: 5, ai: aiDoorbell, init: function (e) { e.st = rr(1.5, 4); } },
    vacuum:       { hp: 170, spd: 15, r: 8, xp: 6, kb: 0.25, cy: 11, fps: 4, big: true, ai: aiVacuum },
    cloud:        { hp: 56, spd: 26, r: 7, xp: 4, kb: 0.7, cy: 7, fps: 3, float: true, hover: 12, big: true, ai: aiCloud, init: function (e) { e.st = rr(1.5, 3.5); } },
    mailbag:      { hp: 95, spd: 16, r: 6, xp: 5, kb: 0.5, cy: 11, fps: 4, ai: aiMailbag, init: function (e) { e.st = rr(1.5, 3); } },
    fly:          { hp: 12, spd: 46, r: 4, xp: 2, kb: 1, cy: 6, fps: 14, float: true, hover: 5, ai: aiFly, init: function (e) { e.st = rr(1.2, 3); } },
    skate:        { hp: 30, spd: 40, r: 5, xp: 3, kb: 0.6, cy: 6, fps: 10, ai: aiSkate, init: function (e) { e.st = rr(0.5, 1.2); } },
    umbrella:     { hp: 60, spd: 24, r: 6, xp: 4, kb: 0.7, cy: 8, fps: 4, open: "umbrella_open", ai: aiUmbrella },
    hairdryer:    { hp: 50, spd: 30, r: 6, xp: 4, kb: 0.8, cy: 8, fps: 6, ai: aiDryer, init: function (e) { e.st = rr(1, 2.5); } },
    cone:         { hp: 48, spd: 30, r: 5, xp: 3, kb: 0.8, cy: 7, fps: 4, vet: "cone", alt: "doorbell", ai: aiCone, init: function (e) { e.st = rr(0, 0.4); } },
    clipper:      { hp: 36, spd: 34, r: 5, xp: 3, kb: 0.9, cy: 7, fps: 8, vet: "clipper", alt: "squirrel", ai: aiClipper },
    thermo:       { hp: 28, spd: 30, r: 4, xp: 2, kb: 0.9, cy: 7, fps: 6, vet: "thermo", alt: "spark", ai: aiThermo, init: function (e) { e.st = rr(0.2, 0.9); } },
    pill:         { hp: 40, spd: 38, r: 4, xp: 2, kb: 1, cy: 5, fps: 8, split: true, vet: "pill", alt: "bathdrop", ai: aiWalk },
    scale:        { hp: 150, spd: 26, r: 9, xp: 6, kb: 0.25, cy: 7, fps: 3, big: true, vet: "scale", alt: "vacuum", ai: aiScale },
    // Festival night. fw marks a firework: 1 sparkler, 2 rocket, 3 fountain (it also picks the colours it goes up in).
    // Their pictures are on the second sheet (delve2/<kind>_0 and _1), with a cave Jitter's to fall back on.
    sparkler:     { hp: 10, spd: 46, r: 4, xp: 2, kb: 1, cy: 8, fps: 8, fw: 1, vet: "sparkler", alt: "spark", ai: aiSparkler, init: function (e) { e.a = ++fwSerial; e.lead = null; } },
    rocket:       { hp: 46, spd: 22, r: 5, xp: 3, kb: 0.7, cy: 9, fps: 6, fw: 2, vet: "rocket", alt: "cracker", ai: aiRocket, init: function (e) { e.st = rr(0.6, 1.6); } },
    fountain:     { hp: 80, spd: 20, r: 6, xp: 5, kb: 0.4, cy: 9, fps: 5, fw: 3, vet: "fountain", alt: "doorbell", ai: aiFountain, init: function (e) { e.st = rr(0.4, 1.2); } },
    boss_balloon: { hp: 520, spd: 13, r: 14, xp: 40, kb: 0.04, cy: 30, fps: 2, boss: true, big: true, float: true, hover: 4, name: "The Grand Balloon", ai: aiBossBalloon, init: function (e) { e.st = 3; e.b = 5; } },
    boss_vacuum:  { hp: 1500, spd: 12, r: 15, xp: 70, kb: 0.03, cy: 20, fps: 5, boss: true, big: true, name: "The Hoover King", ai: aiBossVacuum, init: function (e) { e.st = 2; } },
    boss_storm:   { hp: 1900, spd: 30, r: 16, xp: 100, kb: 0.03, cy: 16, fps: 3, boss: true, big: true, float: true, hover: 20, noTouch: true, name: "The Thunderhead", ai: aiBossStorm, init: function (e) { e.st = 2.5; e.b = 6; } },
    boss_cone:    { hp: 2800, spd: 10, r: 18, xp: 150, kb: 0.02, cy: 26, fps: 3, boss: true, big: true, vet: "boss_cone", alt: "boss_vacuum", name: "The Cone", ai: aiBossCone, init: function (e) { e.st = 2; } },
  };

  function paceAt(f) { var L = TUNE.loop; return L.pace ? 64 * Math.min(L.paceMax, L.pace + L.paceK * (f - BOTTOM)) : 0; }
  function spawnEnemy(kind, x, y) {
    if (R.en.length >= MAXE - 2) return null;
    var k = KINDS[kind], e = R.free.pop() || { it: new Float32Array(16) };
    e.dk = 0; e.kind = kind; e.k = k;
    e.x = clamp(x, X0, X1); e.y = clamp(y, Y0, Y1);
    e.vx = 0; e.vy = 0; e.mx = 0; e.my = 0;
    var again = k.boss ? round(R.floor) : 0;
    e.hp = e.mhp = Math.max(1, Math.round(k.boss ? bossHp(k.hp) * (1 + 0.2 * again) : k.hp * R.hpMult));
    e.r = k.r; e.spd = k.spd * R.spdMult * (k.boss ? Math.min(1.6, 1 + 0.14 * again) : rr(0.9, 1.1));
    if (!k.boss && R.floor > BOTTOM) e.spd = Math.max(e.spd, paceAt(R.floor) * (R.ease ? R.ease.spd : 1) * (k.big ? 0.6 : 1) * rr(0.85, 1.1));
    e.t = rnd() * 10; e.ph = rnd() * TAU;
    e.flash = 0; e.stun = 0; e.dizzy = 0; e.blinkT = 0; e.lull = 0; e.lullK = 1; e.pit = 0; e.chill = 0; e.haste = 0; e.turned = 0;
    e.spawnT = 0.45; e.dead = false; e.state = 0; e.st = 0; e.a = 0; e.b = 0; e.c = 0; e.dx = 0; e.dy = 0;
    e.scale = 1; e.small = false; e.carry = 0; e.z = 0; e.counts = !k.boss; e.face = 1; e.xp = k.xp;
    e.sx = e.x; e.sy = e.y; // where it stood before the crowd shoved it (see separate)
    for (var i = 0; i < 16; i++) e.it[i] = 0;
    if (k.init) k.init(e);
    R.en.push(e);
    return e;
  }

  function hit(e, dmg, kx, ky, kb) {
    if (e.dead) return false;
    dmg *= R.s.dmg;
    if (R.boost.cheese > 0) dmg *= 1.6;
    if (R.dance > R.time) dmg *= Math.max(R.danceK, R.rally > R.time ? 1.35 : 1); // François has just danced (POW.f_dance)
    else if (R.rally > R.time) dmg *= 1.35; // the Big Bark, once it has learned to rally
    if (e.lull > 0) dmg *= 1.2;
    if (e.dizzy > R.time) dmg *= 1.3;
    if (e.blinkT > R.time) dmg *= 1.25; // under Kiko's slow blink: easier still
    if (R.tire > 1) dmg *= R.tire; // a long floor: the Jitters are tiring (TUNE.tireAt)
    if (e.state === 1 && e.k.open) { dmg *= 0.3; kb *= 0.3; } // an open umbrella
    if (e.k.boss && R.floor > 5) {
      // A big dream takes its time: however strong the pack is, only so much can be knocked off it in a second
      // (TUNE.bossSecs: the shortest a fight can be).
      var rate = e.mhp / (TUNE.bossSecs[Math.min(TUNE.bossSecs.length - 1, Math.ceil(R.floor / 5) - 2)] * (R.ease ? R.ease.bossSecs : 1));
      e.give = Math.min(rate * 2, (e.give || 0) + (R.time - (e.giveAt || R.time)) * rate); e.giveAt = R.time;
      if (dmg > e.give) dmg = e.give;
      e.give -= dmg;
    }
    e.hp -= dmg; e.flash = 0.1;
    if (kb) {
      var f = kb * e.k.kb / (R.grit || 1);
      e.vx += kx * f; e.vy += ky * f;
      var v = e.vx * e.vx + e.vy * e.vy;
      if (v > 102400) { v = 320 / Math.sqrt(v); e.vx *= v; e.vy *= v; }
    }
    if (e.hp <= 0) { shoo(e); return true; }
    return false;
  }

  // a Jitter is shooed: it pops into stars and leaves its courage behind
  function shoo(e) {
    var k = e.k, i;
    e.dead = true;
    if (k.fw) fwBurst(e.x, e.y - e.z - (k.h >> 1), k.fw - 1); // a firework goes up in lights, without a sound
    else { addFx(FX_POP, e.x, e.y - e.z - (k.hover || 0), 0.3, 0, 0, k.big ? 2 : 0); popSfx(); }
    if (e.counts) R.kills++;
    R.shooed++;
    beanCount();
    dropPick(0, e.x, e.y, e.xp);
    var r = rnd();
    if (r < TUNE.biscP) dropPick(1, e.x, e.y, 1);
    else if (r < TUNE.biscP + TUNE.heartP[kindOf(R.floor)] * (R.ease ? R.ease.heartP : 1) && R.hp < R.maxHp) dropPick(2, e.x, e.y, 1);
    else if (r > 0.994) dropPick(3, e.x, e.y, 1);
    if (e.carry) dropPick(1, e.x, e.y, e.carry + 1);
    if (!k.boss && !R.cleared && R.goodCd <= 0 && rnd() < GOOD_CHANCE && dropGood(e.x, e.y)) R.goodCd = GOOD_GAP;
    if (k.split && !e.small) {
      for (i = 0; i < 2; i++) {
        var c = spawnEnemy(e.kind, e.x + (i ? 5 : -5), e.y);
        if (c) {
          c.small = true; c.scale = 0.65; c.r = 3; c.hp = c.mhp = Math.max(1, Math.round(e.mhp * 0.35));
          c.spd *= 1.35; c.xp = 1; c.vx = (i ? 1 : -1) * 90; c.vy = rr(-40, 40); c.spawnT = 0;
        }
      }
    }
    if (k.boss) bossDown(e);
  }

  // ---------------------------------------------------------------- the grid
  function buildGrid() {
    var en = R.en, n = en.length, i;
    gHead.fill(-1); gCount.fill(0);
    for (i = 0; i < n; i++) {
      var e = en[i];
      var c = ((e.y / CS) | 0) * GW + ((e.x / CS) | 0);
      gNext[i] = gHead[c]; gHead[c] = i;
      if (gCount[c] < 250) gCount[c]++;
    }
  }

  // every live Jitter whose body reaches into the circle: fills Q[0..Qn)
  function queryCircle(x, y, r) {
    var en = R.en, reach = r + 20;
    var cx0 = Math.max(0, ((x - reach) / CS) | 0), cx1 = Math.min(GW - 1, ((x + reach) / CS) | 0);
    var cy0 = Math.max(0, ((y - reach) / CS) | 0), cy1 = Math.min(GH - 1, ((y + reach) / CS) | 0);
    Qn = 0;
    for (var cy = cy0; cy <= cy1; cy++) {
      for (var cx = cx0; cx <= cx1; cx++) {
        var i = gHead[cy * GW + cx];
        while (i >= 0) {
          var e = en[i];
          if (e && !e.dead) {
            var dx = e.x - x, dy = e.y - y, rr2 = r + e.r;
            if (dx * dx + dy * dy <= rr2 * rr2) Q[Qn++] = e;
          }
          i = gNext[i];
        }
      }
    }
    return Qn;
  }

  function nearest(x, y, maxR) {
    var en = R.en, best = null, bd = maxR * maxR;
    for (var i = 0; i < en.length; i++) {
      var e = en[i];
      if (e.dead || (e.kind === "squirrel" && e.state === 1 && !e.carry)) continue;
      var dx = e.x - x, dy = e.y - y, d = dx * dx + dy * dy;
      if (d < bd) { bd = d; best = e; }
    }
    return best;
  }

  function onScreen(e, margin) {
    var c = R.cam;
    return e.x > c.x - margin && e.x < c.x + view.w + margin && e.y > c.y - margin && e.y < c.y + view.h + margin + 10;
  }

  // the thickest knot of Jitters within reach of x,y: one of them, or null
  function densest(x, y, reach) {
    var cx0 = Math.max(0, ((x - reach) / CS) | 0), cx1 = Math.min(GW - 1, ((x + reach) / CS) | 0);
    var cy0 = Math.max(0, ((y - reach) / CS) | 0), cy1 = Math.min(GH - 1, ((y + reach) / CS) | 0);
    var best = -1, bn = 0;
    for (var cy = cy0; cy <= cy1; cy++) for (var cx = cx0; cx <= cx1; cx++) {
      var c = cy * GW + cx, n = gCount[c];
      if (cx > cx0 && cx < cx1) n += (gCount[c - 1] + gCount[c + 1]) * 0.5;
      if (n > bn) { bn = n; best = c; }
    }
    if (best < 0) return null;
    var i = gHead[best], en = R.en;
    while (i >= 0) { if (en[i] && !en[i].dead) return en[i]; i = gNext[i]; }
    return null;
  }

  // push everything in a circle away from its centre, with optional damage
  function burst(x, y, r, dmg, kb) {
    var n = queryCircle(x, y, r), any = false;
    for (var i = 0; i < n; i++) {
      var e = Q[i], dx = e.x - x, dy = e.y - y, d = Math.sqrt(dx * dx + dy * dy) || 1;
      if (dmg > 0) hit(e, dmg, dx / d, dy / d, kb);
      else { var f = kb * e.k.kb / (R.grit || 1); e.vx += (dx / d) * f; e.vy += (dy / d) * f; }
      any = true;
    }
    return any;
  }

  function coneHit(x, y, a, range, half, dmg, kb) {
    var n = queryCircle(x, y, range), ca = Math.cos(a), sa = Math.sin(a), ch2 = Math.cos(half), any = false;
    for (var i = 0; i < n; i++) {
      var e = Q[i], dx = e.x - x, dy = e.y - y, d = Math.sqrt(dx * dx + dy * dy) || 1;
      if (d < 12 || (dx * ca + dy * sa) / d >= ch2) { hit(e, dmg, dx / d, dy / d, kb); any = true; }
    }
    return any;
  }

  // ---------------------------------------------------------------- enemies: move, crowd, touch
  function updateEnemies(dt) {
    var en = R.en, pl = R.pl, n = en.length, slowAll = R.s.slow, decay = Math.exp(-7 * dt);
    for (var i = 0; i < n; i++) {
      var e = en[i];
      if (e.dead) continue;
      var k = e.k;
      e.t += dt;
      if (e.flash > 0) e.flash -= dt;
      if (e.spawnT > 0) e.spawnT -= dt;
      var dx = pl.x - e.x, dy = pl.y - e.y, d = Math.sqrt(dx * dx + dy * dy) || 0.001;
      if (e.stun > 0) {
        e.stun -= dt * (e.stun < 50 ? R.grit || 1 : 1); e.mx = 0; e.my = 0;
        // a rocket stopped in the air has flown as far as it is going to: it goes up in lights where it is, and
        // must fizz and show its line again before it flies (no flight without its dots: see drawFwTells)
        if (k.fw === 2 && e.state === 2) {
          e.state = 3; e.st = rr(1.6, 2.2); e.z = 0;
          fwBurst(e.x + e.dx * 5, e.y - 10 + e.dy * 3, 1, 0.55);
          if (e.stun < 50) softPop(); // (not as the player faints: startFall stills everybody at once)
        }
      } else {
        k.ai(e, dt, dx / d, dy / d, d);
        if (e.dead) continue;
        // breathed on by Booda: it has forgotten what it was after, and wanders off the other way (not a slow, so it adds to them)
        if (e.turned > 0) { e.turned -= dt; e.mx = -dx / d * e.spd * 0.6; e.my = -dy / d * e.spd * 0.6; }
        var sm = slowAll;
        if (e.lull > 0) { e.lull -= dt; sm *= e.lullK; }
        if (e.pit > 0) { e.pit -= dt; sm *= 0.45; }
        if (e.chill > 0) { e.chill -= dt; sm *= 0.7; }
        if (e.haste > 0) { e.haste -= dt; sm *= 1.6; }
        e.mx *= sm; e.my *= sm;
      }
      if (e.mx > 1) e.face = 1; else if (e.mx < -1) e.face = -1;
      var mvx = e.mx + e.vx, mvy = e.my + e.vy;
      if (e.vx !== 0 || e.vy !== 0) {
        e.vx *= decay; e.vy *= decay;
        if (e.vx * e.vx + e.vy * e.vy < 4) { e.vx = 0; e.vy = 0; }
      }
      var nx = e.x + mvx * dt, ny = e.y + mvy * dt;
      // floaters go over the rock; anything that finds itself inside it (a spawn, a split, a hop) walks out
      if (k.float || solidAt(e.x, e.y)) { e.x = nx; e.y = ny; }
      else {
        var side = e.ph > Math.PI ? 1 : -1, step = e.spd * dt;
        if (!solidAt(nx, e.y)) e.x = nx;
        else if (!k.boss && Math.abs(mvy) < e.spd * 0.4) ny = e.y + side * step; // feel a way round the rock
        if (!solidAt(e.x, ny)) e.y = ny;
        else if (!k.boss && Math.abs(mvx) < e.spd * 0.4 && !solidAt(e.x + side * step, e.y)) e.x += side * step;
      }
      if (e.x < X0) e.x = X0; else if (e.x > X1) e.x = X1;
      if (e.y < Y0) e.y = Y0; else if (e.y > Y1) e.y = Y1;
      e.sx = e.x; e.sy = e.y;
    }
  }

  // soft separation so a swarm is a crowd, not a stack
  function separate() {
    var en = R.en, n = en.length;
    for (var i = 0; i < n; i++) {
      var e = en[i];
      if (e.dead) continue;
      var cx = (e.x / CS) | 0, cy = (e.y / CS) | 0;
      var x0 = cx > 0 ? cx - 1 : 0, x1 = cx < GW - 1 ? cx + 1 : GW - 1, y0 = cy > 0 ? cy - 1 : 0, y1 = cy < GH - 1 ? cy + 1 : GH - 1;
      for (var gy = y0; gy <= y1; gy++) {
        for (var gx = x0; gx <= x1; gx++) {
          var j = gHead[gy * GW + gx];
          while (j >= 0) {
            if (j > i) {
              var o = en[j];
              if (!o.dead && o.k.float === e.k.float) {
                var dx = o.x - e.x, dy = o.y - e.y, min = e.r + o.r, d2 = dx * dx + dy * dy;
                if (d2 < min * min) {
                  var d = Math.sqrt(d2);
                  if (d < 0.01) { dx = (i & 1) ? 0.5 : -0.5; dy = (j & 1) ? 0.5 : -0.5; d = 0.7; }
                  var push = (min - d) * 0.5 / d, px = dx * push, py = dy * push;
                  if (e.k.boss) { o.x += px * 1.6; o.y += py * 1.6; }
                  else if (o.k.boss) { e.x -= px * 1.6; e.y -= py * 1.6; }
                  else { e.x -= px * 0.5; e.y -= py * 0.5; o.x += px * 0.5; o.y += py * 0.5; }
                }
              }
            }
            j = gNext[j];
          }
        }
      }
    }
    // the crowd must not squeeze anybody into the rock: they cannot walk back out of it
    for (i = 0; i < n; i++) {
      e = en[i];
      if (e.dead || e.k.float || !solidAt(e.x, e.y)) continue;
      if (!solidAt(e.sx, e.y)) e.x = e.sx;
      else if (!solidAt(e.x, e.sy)) e.y = e.sy;
      else if (!solidAt(e.sx, e.sy)) { e.x = e.sx; e.y = e.sy; }
    }
  }

  function touchPlayer() {
    var pl = R.pl, n = queryCircle(pl.x, pl.y, 3.5);
    for (var i = 0; i < n; i++) {
      var e = Q[i];
      if (e.spawnT > 0 || e.stun > 0 || e.z > 8 || e.k.noTouch) continue;
      if (e.kind === "squirrel") {
        if (e.state === 0 && pl.inv <= 0) {
          var take = Math.min(R.biscuits, 2 + ((R.floor / 4) | 0));
          R.biscuits -= take; e.carry = take; e.state = 1; e.st = 5;
          addText(take ? "-" + take : "pfft!", pl.x, pl.y - 22, take ? TB.COL.red : TB.COL.cream);
          sfx("hurt", 1.6, 0.4);
          pl.inv = 0.3;
        }
        continue;
      }
      R.hurtQ = true;
    }
  }

  // ---------------------------------------------------------------- spawning
  // a point just past the edge of the screen, inside the arena
  function edgePoint() {
    var c = R.cam, m = 14;
    for (var i = 0; i < 8; i++) {
      var side = (rnd() * 4) | 0, x, y;
      if (side === 0) { x = c.x - m; y = c.y + rnd() * view.h; }
      else if (side === 1) { x = c.x + view.w + m; y = c.y + rnd() * view.h; }
      else if (side === 2) { x = c.x + rnd() * view.w; y = c.y - m; }
      else { x = c.x + rnd() * view.w; y = c.y + view.h + m + 10; }
      if (x >= X0 && x <= X1 && y >= Y0 && y <= Y1 && !solidAt(x, y)) { tmpX = x; tmpY = y; return; }
    }
    // hemmed in against a wall: come from the far side of the room
    var pl = R.pl, a = rnd() * TAU;
    tmpX = clamp(pl.x + Math.cos(a) * 130, X0, X1); tmpY = clamp(pl.y + Math.sin(a) * 130, Y0, Y1);
    if (TB.dist(tmpX, tmpY, pl.x, pl.y) < 70) { tmpX = clamp(PW - pl.x, X0, X1); tmpY = clamp(PH - pl.y, Y0, Y1); }
  }

  function spawnGroup(n, kind) {
    edgePoint();
    var bx = tmpX, by = tmpY;
    for (var i = 0; i < n; i++) {
      var k = kind || rollKind();
      var e = spawnEnemy(k, bx + rr(-16, 16), by + rr(-16, 16));
      if (!e) return;
      if (!KINDS[k].float && solidAt(e.x, e.y)) { e.x = bx; e.y = by; }
    }
  }

  function updateSpawner(dt) {
    var S = R.sp;
    if (R.cleared || R.falling) return;
    S.t += dt;
    if (S.t < 1.1) return;
    // a small crowd (TUNE.early) of slow ones nobody goes near must not hold a floor up: after a while with
    // nobody shooed, more may come than that
    if (R.kills !== S.seen) { S.seen = R.kills; S.still = 0; } else S.still += dt;
    var alive = R.en.length, cap = S.still > 6 ? Math.max(S.cap, S.full || 0) : S.cap;
    S.next -= dt;
    if (S.next <= 0) {
      S.next = S.interval * rr(0.7, 1.3);
      if (alive < cap) spawnGroup(1 + ((rnd() * S.group) | 0));
    }
    S.wave -= dt;
    if (S.wave <= 0) {
      S.wave = S.waveEvery;
      if (alive < cap && S.waveSize > 0) {
        var n = Math.min(S.waveSize, cap - alive);
        S.waves++;
        // every other wave comes from all sides at once
        if (S.waves % 2 === 0 && R.floor > 1) { for (var q = 0; q < n; q += 2) spawnGroup(Math.min(2, n - q)); }
        else spawnGroup(n);
      }
    }
  }

  // ---------------------------------------------------------------- pickups: 0 courage, 1 biscuit, 2 heart, 3 magnet
  function dropPick(type, x, y, v) {
    var ps = R.picks;
    if (type === 0 && ps.length > 220) {
      var o = ps[(rnd() * ps.length) | 0];
      if (o.type === 0) { o.v += v; return; }
    }
    var p = R.pickFree.pop() || {}, a = rnd() * TAU, sp = rr(20, 60);
    p.type = type; p.x = x; p.y = y; p.vx = Math.cos(a) * sp; p.vy = Math.sin(a) * sp; p.v = v; p.mag = R.cleared && type !== 4; p.t = rnd(); p.age = 0; p.mt = 0;
    ps.push(p);
    return p;
  }
  // a good thing stays where it fell: it is for whoever walks over to it
  function magnetAll() { var ps = R.picks; for (var i = 0; i < ps.length; i++) if (ps[i].type !== 4) ps[i].mag = true; }

  // ---------------------------------------------------------------- good things: now and then a shooed Jitter leaves one behind
  var GOOD = {
    cheese: { name: "Cheese", icon: "items/cheese", secs: 10, say: "shoo harder!", tell: "For # seconds the whole pack shoos much harder." },
    tea: { name: "Butter tea", icon: "items/butter_tea", secs: 9, say: "quick paws!", tell: "For # seconds the pack runs a good deal faster." },
    bone: { name: "A good bone", icon: "items/bone", secs: 9, say: "twice the barking!", tell: "For # seconds every move comes round twice as fast." },
    bell: { name: "Little bell", icon: "items/bell", secs: 0, say: "everything holds still", tell: "It rings once, and every Jitter in sight holds still for three seconds." },
    blanket: { name: "Blanket", icon: "items/blanket", secs: 0, say: "one bump covered", tell: "It takes the next bump for you, and keeps until it is needed. You can carry three." },
  };
  var GOOD_IDS = Object.keys(GOOD);
  var GOOD_GAP = 13, GOOD_CHANCE = 0.06; // seconds between two of them at the least, and the odds per shoo after that

  // Cheese, tea and bones add their time to what is left, longer with a picnic basket along, but never past
  // two minutes: a deep floor hands out so many that they would otherwise never run out.
  var BOOST_MAX = 120;
  function snackSecs(secs) { return Math.min(BOOST_MAX, Math.round(secs * (1 + worth("picnic")))); }
  // what a card or a find adds just now, for its words: never more than there is room for
  function adds(id, secs) { return Math.max(1, Math.min(snackSecs(secs), Math.round(BOOST_MAX - Math.max(0, R.boost[id] || 0)))); }
  function boostUp(id, secs) { R.boost[id] = Math.min(BOOST_MAX, Math.max(0, R.boost[id] || 0) + snackSecs(secs)); }
  function goodTell(g) { return g.tell.replace("#", snackSecs(g.secs)); }
  function plenty(id) { return R.boost[id] > 45; }   // (enough of it for now: no more cards of it)

  var BLANKETS = 3;   // as many as you can carry
  function dropGood(x, y, id) {
    var ps = R.picks, n = 0, i;
    for (i = 0; i < ps.length; i++) if (ps[i].type === 4) n++;
    if (n >= 2) return null;
    var ids = GOOD_IDS.filter(function (g) { return g !== "blanket" || R.blanket < BLANKETS; });
    var p = dropPick(4, x, y, 1);
    p.kind = id || TB.pick(ids);
    return p;
  }

  function takeGood(id) {
    var g = GOOD[id], pl = R.pl, st = TB.state, en = R.en, i;
    if (!g) return;
    var more = g.secs && R.boost[id] > 0 && adds(id, g.secs);
    if (g.secs) boostUp(id, g.secs);   // another one while the first still works: its time goes on top
    else if (id === "blanket") R.blanket = Math.min(BLANKETS, R.blanket + 1);
    else {
      for (i = 0; i < en.length; i++) {
        var e = en[i];
        if (e.dead || !onScreen(e, 8)) continue;
        var d = e.k.boss ? 1 : 3;
        if (e.stun < d) e.stun = d;
      }
      addFx(FX_RING, pl.x, pl.y - 4, 0.5, 0, 110, 1);
    }
    sfx(id === "bell" ? "chest" : "levelup", 1.4, 0.6);
    addFx(FX_CIRC, pl.x, pl.y - 5, 0.5, 0, 34, 0, "#f2c040");
    addText(g.name + ": " + (more ? "+" + more + (more === 1 ? " second!" : " seconds!") : g.say), pl.x, pl.y - 26, TB.COL.gold);
    // the first one of each kind says what it is
    var seen = st.delve.seen || (st.delve.seen = {});
    if (!seen[id]) { seen[id] = 1; TB.toast(g.name + ". " + goodTell(g), g.icon, 5); TB.store.write(); }
  }

  function heal(halves) {
    if (R.hp >= R.maxHp) return false;
    R.hp = Math.min(R.maxHp, R.hp + halves);
    R.healPulse = 0.5;
    return true;
  }

  // half a heart from whoever looks after you: one heart a floor between them, however quick they get
  function nursed() { return (R.nursed || 0) < 2 && heal(1) && !!(R.nursed = (R.nursed || 0) + 1); }

  function gainXp(v) {
    R.xp += v * R.s.xp * (TUNE.early.xp[R.floor - 1] || 1) * (R.ease ? R.ease.xp : 1);
    while (R.xp >= R.xpNeed) { R.xp -= R.xpNeed; R.level++; R.xpNeed = xpNeed(R.level); R.pendingLevels++; }
  }

  function gainBiscuits(n, x, y) {
    n = Math.floor(n * R.s.bisc + rnd());
    if (n <= 0) n = 1;
    R.biscuits += n; R.biscPulse = 0.3;
    if (x !== undefined && n > 1) addText("+" + n, x, y, TB.COL.gold);
    return n;
  }

  function updatePicks(dt) {
    var ps = R.picks, pl = R.pl, pr = R.s.pickup, pr2 = pr * pr, damp = Math.exp(-5 * dt);
    for (var i = ps.length - 1; i >= 0; i--) {
      var p = ps[i];
      p.t += dt; p.age += dt;
      if (p.vx !== 0 || p.vy !== 0) {
        p.x = clamp(p.x + p.vx * dt, X0, X1); p.y = clamp(p.y + p.vy * dt, Y0, Y1);
        p.vx *= damp; p.vy *= damp;
        if (p.vx * p.vx + p.vy * p.vy < 9) { p.vx = 0; p.vy = 0; }
      }
      var dx = pl.x - p.x, dy = pl.y - 4 - p.y, d2 = dx * dx + dy * dy;
      if (!p.mag) {
        // a good thing waits to be walked onto, and a blanket more than you can carry waits until one is used
        if (p.age > 0.25 && d2 < (p.type === 4 ? 169 : pr2) && !(p.type === 4 && p.kind === "blanket" && R.blanket >= BLANKETS)) p.mag = true; else continue;
      }
      p.mt += dt;
      var d = Math.sqrt(d2) || 1, step = (110 + 420 * p.mt) * dt;
      if (d < 6 || step >= d) {
        if (p.type === 0) {
          gainXp(p.v);
          if (R.time - R.tickAt > 0.045) { R.tickAt = R.time; R.combo = Math.min(12, R.combo + 1); R.comboT = 0.6; sfx("coin", 1.3 + R.combo * 0.05, 0.22); }
        } else if (p.type === 1) { gainBiscuits(p.v, pl.x, pl.y - 20); sfx("coin", 1, 0.6); }
        else if (p.type === 2) { heal(2); sfx("heart", 1, 0.8); addFx(FX_SPR, pl.x, pl.y - 18, 0.7, 0, 0, -14, "ui/i_heart"); }
        else if (p.type === 4) takeGood(p.kind);
        else { magnetAll(); sfx("coin", 0.6, 0.8); addFx(FX_CIRC, pl.x, pl.y - 5, 0.5, 0, 120, 0, "#f2c040"); }
        R.pickFree.push(p);
        ps[i] = ps[ps.length - 1]; ps.length--;
      } else { p.x += (dx / d) * step; p.y += (dy / d) * step; }
    }
    if (R.comboT > 0) { R.comboT -= dt; if (R.comboT <= 0) R.combo = 0; }
  }

  // ---------------------------------------------------------------- dogs
  // Whose frames somebody is drawn with: a friend's or a cat's own id once that art is in the sheets,
  // null for a tibbie. Until a new friend's art lands, a cat borrows Calpurnia's frames and a dog is
  // drawn as a plain tibbie, so nobody ever shows up as a missing sprite.
  function artOf(def) {
    if (!def.friend) return null;
    if (TB.has(TB.friendSpr(def.id, "sit_0"))) return def.id;
    if (def.cat && TB.has(TB.friendSpr("calpurnia", "sit_0"))) return "calpurnia";
    return null;
  }
  // friend: the id whose own frames are drawn (null = tibbie frames, recoloured by img). cat: walk/sit/sleep
  // frames only. big: a mastiff (medium shadow, more room on the trail). mid: Sam (medium shadow, a little
  // more room). spins: has a spin cycle of his own (Sam). faceL: which way a cat last went sideways.
  // hopD, hopH: the length and height of a hop that is not the usual small one (see leap).
  function makeDog(def, x, y) {
    var art = artOf(def);
    return {
      dk: 1, def: def, id: def.id, name: def.name, coat: def.coat, markings: def.markings, pup: def.age === "pup",
      friend: art, cat: !!(art && def.cat), big: !!art && !def.small && !def.mid, mid: !!(art && def.mid),
      spins: !!(art && def.spins && TB.has(TB.friendSpr(art, "spin_0"))), spinIn: rr(7, 14), spinFps: 0,
      img: def.friend ? null : TB.coatImage(def.coat, def.markings),
      voice: def.voice !== undefined ? def.voice : 0.8 + (TB.hash(def.id || "x") % 60) / 100,
      x: x, y: y, dir: "down", state: "", t: rnd() * 5, moving: false, busy: null, hidden: false, faceL: false,
      barkT: 0, spin: 0, hop: 0, hopD: 0, hopH: 0, poseT: 0, vx: 0, vy: 0, kx: 0, ky: 0, inv: 0, hurtT: 0,
      power: null, twin: null, twinOf: null, hx: 0, hy: 0, walkT: 0, going: false,
    };
  }
  // a higher, slower hop than the usual one. drawDog reads hopD and hopH; they clear when it lands
  function leap(d, secs, high) { d.hop = secs; d.hopD = secs; d.hopH = high; }
  function faceAngle(d, a) {
    var c = Math.cos(a), s = Math.sin(a);
    if (Math.abs(c) >= Math.abs(s) * 0.8) d.dir = c < 0 ? "left" : "right"; else d.dir = s < 0 ? "up" : "down";
  }
  function pose(d, state, secs) { d.state = state; d.poseT = secs; }
  var SPIN = ["down", "side", "up", "side"];

  // a pup has its own, smaller frames: it must not grow up for the length of a bark
  function pupFrame(base, st, t, moving, bark, spin) {
    var key;
    if (spin > 0) { var q = Math.floor(spin * 22) % 4; O.flip = q === 3; key = "tibbie/pup_" + SPIN[q] + "_idle"; }
    else if (st === "sleep") { O.flip = false; key = "tibbie/pup_sleep"; }
    else if (st === "sit" || st === "happy" || st === "dance" || st === "scared") { O.flip = false; key = "tibbie/pup_sit"; }
    else if (bark) { O.flip = false; key = "tibbie/pup_bark"; }
    else if (moving || st === "run") key = "tibbie/pup_" + base + "_walk_" + (Math.floor(t * (st === "run" ? 12 : 7)) % 2);
    else key = "tibbie/pup_" + base + "_idle";
    return TB.has(key) ? key : "tibbie/pup_down_idle";
  }
  function sitKey(d) { return d.pup && TB.has("tibbie/pup_sit") ? "tibbie/pup_sit" : "tibbie/sit_down"; }
  function danceKey(t) { var key = "tibbie/dance_" + (Math.floor(t * 4) % 4); return TB.has(key) ? key : "tibbie/dance_" + (Math.floor(t * 4) % 2); }

  // a friend (a dog who is not a tibbie) has a smaller set of frames of its own: trot, sit, wag, lie.
  // Sam alone has a spin cycle (right, front, left, away); for anybody else "spin" is a shake of the coat.
  function friendFrame(d, base, st, t, moving, bark, spin) {
    var who = d.friend, key;
    O.flip = false;
    if (st === "sleep") return TB.friendSpr(who, "lie_0");
    // (spin counts down, and the pictures are drawn for 0, 1, 2, 3: the same way round as in the valley)
    if (spin > 0 && d.spins) return TB.friendSpr(who, "spin_" + (3 - (Math.floor(spin * (d.spinFps || 16)) % 4)));
    if (st === "happy" || st === "dance" || bark || spin > 0) {
      if (spin > 0) O.flip = (Math.floor(spin * 14) & 1) === 1;
      return TB.friendSpr(who, "wag_" + (Math.floor(t * 7) % 2));
    }
    if (st === "sit" || st === "scared") return TB.friendSpr(who, "sit_0");
    if (moving || st === "run") {
      var f = Math.floor(t * (st === "run" ? 10 : 7)) % 2;
      if (base === "up" && TB.has(TB.friendSpr(who, "walkup_0"))) return TB.friendSpr(who, "walkup_" + f);
      if (base !== "down" && TB.has(TB.friendSpr(who, "walkside_0"))) { O.flip = !!d.faceL; return TB.friendSpr(who, "walkside_" + f); }
      key = TB.friendSpr(who, "walk_" + f);
      if (TB.has(key)) return key;
    }
    return TB.friendSpr(who, "sit_" + (Math.floor(t * 1.1) % 2));
  }

  // a cat has walk (across, away and toward you), sit and sleep frames and no others. It walks for any kind of
  // movement, across the way it last went sideways (d.faceL), and sits for everything else.
  function catFrame(d, base, st, t, moving) {
    var who = d.friend, key;
    O.flip = false;
    if (st === "sleep") return TB.friendSpr(who, "sleep_" + (Math.floor(t * 0.7) % 2));
    if (moving || st === "run") {
      var way = base === "up" ? "walkup_" : base === "down" ? "walkdown_" : "";
      if (way && TB.has(TB.friendSpr(who, way + "0"))) return TB.friendSpr(who, way + (Math.floor(t * (st === "run" ? 10 : 7)) % 2));
      key = TB.friendSpr(who, "walk_" + (Math.floor(t * (st === "run" ? 13 : 8)) % 4));
      if (TB.has(key)) { O.flip = !!d.faceL; return key; }
    }
    if (st === "happy" || st === "dance") return TB.friendSpr(who, "sit_" + (Math.floor(t * 3) % 2));
    return TB.friendSpr(who, "sit_" + (Math.floor(t * 1.3) % 5 === 0 ? 1 : 0));
  }

  // THE frame helper. Everything that draws somebody from the pack asks here, so that tibbies, pups,
  // friend dogs and cats all come out right everywhere: the world, the start card, level-up cards, the end card.
  //   dogFrame(d)           the live frame in the world, from d.state, d.moving, d.dir, d.barkT, d.spin and d.t
  //   dogFrame(d, pose, t)  a still for a card, whatever d happens to be doing: pose is "sit", "sleep", "happy",
  //                         "dance" or "portrait"; t is the clock to animate by (d.t if left out)
  // It sets O.flip and returns the sprite key; the caller sets O.img = d.img before drawing (a tibbie's
  // recoloured sheet, null for friends and cats). "portrait" gives a friend's or a cat's 32x32 face, and null
  // for a tibbie, whose face TB.drawPortrait puts together from its coat (see facePortrait).
  function dogFrame(d, pose, t) {
    var live = !pose, st = pose || d.state, moving = live && d.moving, bark = live && d.barkT > 0, spin = live ? d.spin : 0, key;
    var base = d.dir === "left" || d.dir === "right" ? "side" : d.dir;
    if (t === undefined) t = d.t;
    if (live && !st && moving && d.running) st = "run";
    O.flip = false;
    if (pose === "portrait") { key = d.friend ? TB.friendSpr(d.friend, "portrait") : null; return key && TB.has(key) ? key : null; }
    if (d.friend) { if (d.dir === "left") d.faceL = true; else if (d.dir === "right") d.faceL = false; }
    // (a friend or a cat who has just stopped stands a moment before sitting)
    if (d.friend && live) {
      if (moving) d.movedAt = R.time;
      else if (!st && !bark && !(spin > 0) && R.time - d.movedAt < 2.4) { moving = true; t = d.cat ? 0.15 : 0; }
    }
    if (d.cat) return catFrame(d, base, st, t, moving);
    if (d.friend) return friendFrame(d, base, st, t, moving, bark, spin);
    if (live) O.flip = d.dir === "left";
    if (d.pup && TB.has("tibbie/pup_down_idle")) return pupFrame(base, st, t, moving, bark, spin);
    if (spin > 0) { var q = Math.floor(spin * 22) % 4; O.flip = q === 3; return "tibbie/" + SPIN[q] + "_idle"; }
    if (st === "sit") { O.flip = false; return "tibbie/sit_down"; }
    if (st === "sleep") { O.flip = false; return "tibbie/sleep_0"; }
    if (st === "dance") { O.flip = false; key = danceKey(t); if (TB.has(key)) return key; st = "happy"; }
    if (st === "happy") { O.flip = false; key = "tibbie/happy_" + (Math.floor(t * 6) % 2); return TB.has(key) ? key : "tibbie/sit_down"; }
    if (st === "scared") { O.flip = false; return TB.has("tibbie/scared") ? "tibbie/scared" : "tibbie/sit_down"; }
    if (bark) { key = "tibbie/bark_" + base; if (TB.has(key)) return key; }
    if (st === "run") {
      if (base === "side") { key = "tibbie/run_side_" + (Math.floor(t * 14) % 4); if (TB.has(key)) return key; }
      return "tibbie/" + base + "_walk_" + (Math.floor(t * 14) % 4);
    }
    if (moving) return "tibbie/" + base + "_walk_" + (Math.floor(t * 10) % 4);
    return "tibbie/" + base + "_idle";
  }

  // the trail the companions follow: a ring of the player's last positions, 2px apart
  var TN = 320, trailX = new Float32Array(TN), trailY = new Float32Array(TN), trailH = 0;
  function trailReset(x, y) { for (var i = 0; i < TN; i++) { var k = (trailH - i + TN * 2) % TN; trailX[k] = x - Math.min(i, 40) * 1.6; trailY[k] = y; } }
  function trailPush(x, y) {
    var dx = x - trailX[trailH], dy = y - trailY[trailH];
    if (dx * dx + dy * dy < 4) return;
    trailH = (trailH + 1) % TN; trailX[trailH] = x; trailY[trailH] = y;
  }

  var joy = { id: -1, type: "", sx: 0, sy: 0, cx: 0, cy: 0, x: 0, y: 0, on: false, d: 0, run: false };
  var RUN = 1.55; // as in the valley

  // Running is for a quiet floor only: once it is clear, hold Shift, or push the stick to its rim (it keeps
  // running until the finger comes well back, so a thumb on the line does not flicker). While there are
  // Jitters about, the pack goes at its own pace: the floors are balanced for it.
  function wantsRun() {
    var keys = input.down.left || input.down.right || input.down.up || input.down.down;
    if (joy.on && !keys) {
      // hard against the edge of the screen the stick cannot be pushed any further: that counts
      // (only when the push is mainly toward that edge: steering along an edge is not running)
      var ax = Math.abs(joy.x), ay = Math.abs(joy.y), px = ax >= ay ? joy.x : 0, py = ay >= ax ? joy.y : 0;
      var pinned = joy.d >= 17 && ((px < 0 && joy.cx < 4) || (px > 0 && joy.cx > view.w - 4) || (py < 0 && joy.cy < 4) || (py > 0 && joy.cy > view.h - 4));
      joy.run = pinned || joy.d >= (joy.run ? 21 : 26);
    } else joy.run = false;
    if (!R.cleared || R.falling) { joy.run = false; return false; }
    return !!input.held("run") || joy.run;
  }

  function updatePlayer(dt) {
    var pl = R.pl, s = R.s, ax = 0, ay = 0, l;
    if (delve.autopilot) { var v = delve.autopilot(R) || pl; ax = v.x || 0; ay = v.y || 0; l = Math.sqrt(ax * ax + ay * ay); if (l > 1) { ax /= l; ay /= l; } }
    else {
      if (input.down.left) ax -= 1;
      if (input.down.right) ax += 1;
      if (input.down.up) ay -= 1;
      if (input.down.down) ay += 1;
      if (ax || ay) { l = Math.sqrt(ax * ax + ay * ay); ax /= l; ay /= l; }
      else if (joy.on) { ax = joy.x; ay = joy.y; }
      else if (joy.id === -1 && !joy.bound && input.joy.active) { ax = input.joy.x; ay = input.joy.y; }
      l = Math.sqrt(ax * ax + ay * ay);
      if (l > 0.01 && l < 1) { var g = Math.min(1, l * 1.7) / l; ax *= g; ay *= g; } // a thumb rarely reaches the rim
    }
    pl.running = wantsRun() && !!(ax || ay);
    var go = s.speed * (pl.running ? RUN : 1);
    pl.vx = ax * go; pl.vy = ay * go;
    var px = R.pullX, py = R.pullY, pm = Math.sqrt(px * px + py * py), cap = s.speed * 0.6;
    if (pm > cap) { px *= cap / pm; py *= cap / pm; }
    R.pullX = 0; R.pullY = 0;
    var dx = (pl.vx + px + pl.kx) * dt, dy = (pl.vy + py + pl.ky) * dt;
    if (pl.kx !== 0 || pl.ky !== 0) {
      var dec = Math.exp(-6 * dt);
      pl.kx *= dec; pl.ky *= dec;
      if (pl.kx * pl.kx + pl.ky * pl.ky < 4) { pl.kx = 0; pl.ky = 0; }
    }
    if (dx && !boxBlocked(pl.x + dx, pl.y)) pl.x += dx;
    if (dy && !boxBlocked(pl.x, pl.y + dy)) pl.y += dy;
    pl.x = clamp(pl.x, X0, X1); pl.y = clamp(pl.y, Y0, Y1);
    pl.moving = !!(ax || ay);
    if (pl.moving && pl.barkT <= 0) {
      pl.dir = TB.faceFor(pl.dir, ax, ay);
    }
    pl.t += dt;
    if (pl.inv > 0) pl.inv -= dt;
    if (pl.hurtT > 0) pl.hurtT -= dt;
    if (pl.barkT > 0) pl.barkT -= dt;
    if (pl.poseT > 0) { pl.poseT -= dt; if (pl.poseT <= 0) pl.state = ""; }
    trailPush(pl.x, pl.y);
  }

  // Each companion has a place on the trail, so far behind the player. The place is measured from where the
  // player is now, not from the last point laid (frac: how far the player has come since), so it glides
  // along the line and does not move in steps: a companion who has caught up keeps walking with it, and
  // never stops for a frame. That matters most for the friends and the cats, whose standing-still picture
  // is a sit. walkT keeps the walk going for a moment after the last step, and the facing is taken from a
  // smoothed heading with a margin either side of the diagonal, so neither flickers.
  // The pack may stay close (st.delve.close, picked in the pause menu or at the door): while there are Jitters about
  // everybody is where the player is, faint, so that every move comes from there. On a quiet floor they walk behind.
  function staysClose() { return !!TB.state.delve.close && !R.cleared && !(R.falling > 0); }
  delve.closeRow = function () {
    var d = TB.state.delve, on = !!d.close;
    return { label: "The pack", right: on ? "stays close" : "follows you", keep: true, quick: true,
      desc: on ? "They stay right with you, faint, and their moves come from where you are. On a quiet floor they walk behind you." : "They walk behind you in a line, and their moves come from where they are.",
      onPick: function () { d.close = on ? 0 : 1; TB.sfx("move"); TB.store.write(); } };
  };
  function updateComps(dt) {
    updateEchoes(dt);
    var close = staysClose();
    var cs = R.comps, pl = R.pl, sp = R.s.speed * (pl.running && pl.moving ? RUN : 1);
    var fx = pl.x - trailX[trailH], fy = pl.y - trailY[trailH], frac = Math.min(1, Math.sqrt(fx * fx + fy * fy) / 2);
    for (var i = 0; i < cs.length; i++) {
      var c = cs[i];
      c.t += dt;
      if (c.barkT > 0) c.barkT -= dt;
      if (c.spin > 0) c.spin -= dt;
      if (c.hop > 0) { c.hop -= dt; if (c.hop <= 0) { c.hopD = 0; c.hopH = 0; } }
      if (c.poseT > 0) { c.poseT -= dt; if (c.poseT <= 0) c.state = ""; }
      if (c.busy) continue;
      if (close) {
        // (a hair behind the player, so nobody is drawn on top of anybody they should be under)
        var hx = pl.x - c.x, hy = pl.y - 0.1 - c.y, hd = Math.sqrt(hx * hx + hy * hy), hs = Math.max(260, sp * 2.5) * dt;
        if (hd <= hs) { c.x = pl.x; c.y = pl.y - 0.1; } else { c.x += hx / hd * hs; c.y += hy / hd * hs; }
        c.dir = pl.dir; c.moving = pl.moving; c.running = false; c.going = false; c.walkT = pl.moving ? 0.2 : 0; c.spin = 0;
        continue;
      }
      // Sam turns a few quick circles on the spot now and then, and carries on. It is simply what Sam does.
      if (c.spins) {
        if (c.spin > 0) { c.moving = false; continue; }
        c.spinIn -= dt;
        if (c.spinIn <= 0 && !c.state) { c.spinIn = rr(9, 18); c.spin = 0.7; c.spinFps = 17; c.moving = false; continue; }
      }
      var k = (trailH - (c.lag || (i + 1) * 8) + TN * 2) % TN, k1 = (k + 1) % TN;
      var tx = trailX[k] + (trailX[k1] - trailX[k]) * frac, ty = trailY[k] + (trailY[k1] - trailY[k]) * frac;
      var dx = tx - c.x, dy = ty - c.y, d = Math.sqrt(dx * dx + dy * dy);
      if (d > 150) { c.x = tx; c.y = ty; c.moving = false; c.going = false; c.walkT = 0; continue; }
      // walking with the player: no dead zone. The player has stopped: finish the step you are on, and
      // otherwise stay put unless you have been left well behind.
      if (pl.moving ? d > 0.4 : c.going ? d > 1.5 : d > 9) {
        var ux = dx / d, uy = dy / d, far = clamp((d - 8) / 24, 0, 1);
        var step = Math.min(d, sp * (1.02 + 0.8 * far) * dt);
        c.x += ux * step; c.y += uy * step;
        c.going = true; c.walkT = 0.2;
        var hk = Math.min(1, dt * 12);
        c.hx += (ux - c.hx) * hk; c.hy += (uy - c.hy) * hk;
        if (c.barkT <= 0) {
          var ax = Math.abs(c.hx), ay = Math.abs(c.hy), side = c.dir === "left" || c.dir === "right";
          if (side ? ax >= ay * 0.7 : ax >= ay * 1.15) c.dir = c.hx < 0 ? "left" : "right"; else c.dir = c.hy < 0 ? "up" : "down";
        }
      } else { c.going = false; if (c.walkT > 0) c.walkT -= dt; }
      c.moving = c.walkT > 0;
      c.running = c.moving && !!pl.running;
    }
  }

  // ---------------------------------------------------------------- powers
  function barkSfx(o, vol) { if (R.time - R.barkAt > 0.14) { R.barkAt = R.time; sfx("bark", o ? o.voice : 1, vol); } }
  // A move has levels only on the way to Master: what a card does is raise ONE thing about it (see WAYS).
  // far: how much further it reaches. fast: how much sooner it comes round. lasts: how much longer what it does stays.
  function far(p) { return 1 + p.rg; }
  function fast(p) { return 1 + p.sp; }
  // a bubble is never back sooner than half its first rest, or two of them would let nothing through
  var BUBBLE = 1;
  function rest(p) { return POW[p.id].recharge(1) / (1 + Math.min(BUBBLE, p.sp)); }
  function lasts(p) { return 1 + p.lo; }
  function slowTo(p, k) { return 1 - Math.min(0.85, (1 - k) * (1 + p.dp)); }

  var POW = {};

  // the player's own bark: a short cone at whatever is nearest
  // It has tricks of its own to learn (cards: see GENERIC): Quick Bark, Wide Bark, Double Bark, Startling Bark.
  function barkCone(a, again) {
    var pl = R.pl, s = R.s, up = R.up, gold = !again && R.bm.little && (R.barkN = (R.barkN || 0) + 1) % 3 === 0,
      range = 44 * s.barkSize * (gold ? 1.5 : 1), half = Math.min(1.9, 0.66 + 0.24 * eff("wide"));   // mastered, every third bark is a golden one
    if (up.startle) {   // whatever it catches is dizzy for a moment, and easier to shoo (hit() reads e.dizzy)
      var n = queryCircle(pl.x, pl.y, range), ca = Math.cos(a), sa = Math.sin(a), ch = Math.cos(half);
      for (var i = 0; i < n; i++) {
        var e = Q[i], dx = e.x - pl.x, dy = e.y - pl.y, d = Math.sqrt(dx * dx + dy * dy) || 1;
        if ((d < 12 || (dx * ca + dy * sa) / d >= ch) && !(e.dizzy > R.time + 1)) e.dizzy = R.time + 1.4;
      }
    }
    coneHit(pl.x, pl.y, a, range, half, s.barkDmg * (again ? 0.6 : gold ? 1.5 : 1), again ? 70 : gold ? 170 : 110);
    if (gold) { addFx(FX_ARC, pl.x, pl.y - 6, 0.34, a, range, half); for (var g = 0; g < 10; g++) { var ga = a + rr(-half, half) * 0.8, gv = rr(90, 190); spark(R.sparks, pl.x, pl.y - 6, Math.cos(ga) * gv, Math.sin(ga) * gv, rr(0.25, 0.45), g & 1 ? PALE : GOLD, 2, 0); } sfx("bark", pl.voice * 0.85, 0.35); }
    else if (R.bm.little) addFx(FX_ARC, pl.x, pl.y - 6, 0.2, a, range * 0.8, half * 0.7);
    addFx(FX_CONE, pl.x, pl.y - 6, 0.24, a, range, s.barkSize);
    if (up.wide) { addFx(FX_CONE, pl.x, pl.y - 6, 0.2, a - 0.3 * up.wide, range * 0.92, s.barkSize); addFx(FX_CONE, pl.x, pl.y - 6, 0.2, a + 0.3 * up.wide, range * 0.92, s.barkSize); }
    pl.barkT = 0.18; faceAngle(pl, a);
    barkSfx(pl, again ? 0.2 : 0.3);
  }
  POW.bark = {
    cd: function () { return Math.max(0.42, 0.9 - 0.12 * eff("quick")) * (R.bm.little ? 0.85 : 1); },
    fire: function (p) {
      var pl = R.pl, range = 44 * R.s.barkSize;
      var e = nearest(pl.x, pl.y, range * 1.2 + 8);
      if (!e) return false;
      var a = Math.atan2(e.y - pl.y, e.x - pl.x);
      barkCone(a, false);
      if (R.up.twice) { p.againT = 0.17; p.againA = a; }   // Double Bark: and once more, a little softer
      return true;
    },
    tick: function (p, dt) {
      if (!(p.againT > 0)) return;
      p.againT -= dt;
      if (p.againT > 0) return;
      var pl = R.pl, e = nearest(pl.x, pl.y, 44 * R.s.barkSize * 1.2 + 8);
      barkCone(e ? Math.atan2(e.y - pl.y, e.x - pl.x) : p.againA, true);
    },
  };

  // Eight moves come in two kinds, one for each of two tibbies: the same idea, but one is quick and close and
  // the other slow and wide, or something of the sort, and they do not look alike. v holds what differs, and
  // kin() makes the second out of the first. kind says which idea it is (the shield is asked after by kind).
  function kin(id, base, over) {
    var a = POW[base], b = {}, k;
    for (k in a) b[k] = a[k];
    for (k in over) b[k] = over[k];
    a.kind = b.kind = base;
    POW[id] = b;
  }
  function moveKind(p) { return POW[p.id].kind || p.id; }

  // Yak: seldom, and enormous
  POW.ring = {
    desc: "One huge bark. It goes far, all around you.",
    best: "Good when they come from everywhere.",
    v: { rad: 56, radL: 9, dmg: 8, dmgL: 3, kb: 170, grow: 0.42 },
    cd: function (l) { return 4.3 - 0.3 * l; },
    fire: function (p) {
      var pl = R.pl, v = POW[p.id].v, i;
      p.rad = (v.rad + v.radL) * far(p);
      if (!nearest(pl.x, pl.y, p.rad * 0.95)) return false;
      p.wave = 0.0001; p.wx = pl.x; p.wy = pl.y;
      if (v.flags) {
        // five thin rings, one after another, in the colours of the prayer flags
        for (i = 0; i < 5; i++) addFx(FX_CIRC, pl.x, pl.y - 4, 0.4 + i * 0.08, 2, p.rad * (1 - i * 0.13), 0, v.flags[i]);
        if (!p.o.busy) p.o.hop = 0.2;
        sfx("heart", 1.3, 0.16);
      } else {
        addFx(FX_RING, pl.x, pl.y - 4, 0.46, 0, p.rad, 1);
        addFx(FX_CIRC, pl.x, pl.y - 4, 0.6, 0, p.rad, 0, "#fff4dc");
        p.o.barkT = 0.3; p.o.hop = 0.25; shake(1.2);
        barkSfx(p.o, 0.5);
      }
      return true;
    },
    tick: function (p, dt) {
      if (!p.wave) return;
      var v = POW[p.id].v;
      p.wave += dt;
      var k = Math.min(1, p.wave / v.grow), r = p.rad * (1 - (1 - k) * (1 - k)), dmg = (v.dmg + v.dmgL) * p.mult;
      var n = queryCircle(p.wx, p.wy, r), now = R.time;
      for (var i = 0; i < n; i++) {
        var e = Q[i];
        if (now < e.it[p.pid]) continue;
        e.it[p.pid] = now + 0.6;
        var dx = e.x - p.wx, dy = e.y - p.wy, d = Math.sqrt(dx * dx + dy * dy) || 1;
        hit(e, dmg, dx / d, dy / d, v.kb);
      }
      if (k >= 1) p.wave = 0;
    },
  };
  // Tsering: soft, close and often
  kin("prayer", "ring", {
    desc: "A rainbow ring grows around you. It shoos Jitters close by.",
    best: "Good for whatever gets close.",
    v: { rad: 34, radL: 5, dmg: 6, dmgL: 2.6, kb: 100, grow: 0.3, flags: ["#5b8fd6", "#fff4dc", "#d9574a", "#6fbf5f", "#f2c040"] },
    cd: function (l) { return 2.2 - 0.18 * l; },
  });

  // Sengé: short and broad, and often
  POW.cone = {
    desc: "A short, wide bark at the closest Jitters.",
    best: "Good for a crowd in front.",
    v: { range: 58, rangeL: 8, half: 0.72, halfL: 0.04, dmg: 11, dmgL: 4.5, kb: 190, size: 2.3, life: 0.3 },
    cd: function (l) { return 2.3 - 0.17 * l; },
    fire: function (p) {
      var o = p.o, v = POW[p.id].v, range = (v.range + v.rangeL) * far(p), last;
      var e = nearest(o.x, o.y, range * 0.95);
      if (!e) return false;
      var a = Math.atan2(e.y - o.y, e.x - o.x), dmg = (v.dmg + v.dmgL) * p.mult;
      if (v.counts) {
        // one, two, three, four, FIVE
        p.count = (p.count || 0) % 5 + 1; last = p.count === 5;
        if (last) dmg *= 2.5;
        addText(last ? "Five!" : COUNTS[p.count], o.x, o.y - 24, last ? TB.COL.gold : TB.COL.cream);
        if (last) { addFx(FX_CONE, o.x, o.y - 6, v.life + 0.12, a, range, v.size * 1.7); shake(1.2); }
      } else {
        // the edges of it, so that you can see how broad it is
        addFx(FX_CONE, o.x, o.y - 6, v.life, a - 0.5, range * 0.85, v.size * 0.6);
        addFx(FX_CONE, o.x, o.y - 6, v.life, a + 0.5, range * 0.85, v.size * 0.6);
      }
      p.fa = a; p.fr = range; p.fh = Math.max(0.45, v.half);
      coneHit(o.x, o.y, a, range, v.half + v.halfL, dmg, v.kb);
      addFx(FX_CONE, o.x, o.y - 6, v.life, a, range, v.size);
      o.barkT = 0.25; faceAngle(o, a);
      barkSfx(o, last ? 0.5 : 0.35);
      return true;
    },
  };
  var COUNTS = ["", "One", "Two", "Three", "Four"];
  // Brenda: long and narrow, and she counts
  kin("count", "cone", {
    desc: "A long bark in a straight line. Every fifth bark is extra loud.",
    best: "Good from far off.",
    v: { range: 94, rangeL: 13, half: 0.3, halfL: 0, dmg: 13, dmgL: 5.5, kb: 210, size: 1.2, life: 0.38, counts: true },
    cd: function (l) { return 2.7 - 0.2 * l; },
  });

  // Tashi: bones, close in and quick
  POW.bones = {
    desc: "Bones spin fast around you. They never stop.",
    best: "Good for keeping a small space clear.",
    v: { n: 1, rad: 27, spin: 4.1, dmg: 6, dmgL: 2, size: 6.5, kb: 80, again: 0.4, key: "delve/bone_spin_", fps: 12 },
    tick: function (p, dt) {
      var pl = R.pl, v = POW[p.id].v, n = v.n + 1 + p.ct, dmg = (v.dmg + v.dmgL) * p.mult, now = R.time;
      p.ang += v.spin * fast(p) * dt;
      for (var b = 0; b < n; b++) {
        var a = p.ang + b * TAU / n, bx = pl.x + Math.cos(a) * v.rad * far(p), by = pl.y - 3 + Math.sin(a) * v.rad * far(p) * 0.82;
        var m = queryCircle(bx, by, v.size * (1 + p.sz));
        for (var i = 0; i < m; i++) {
          var e = Q[i];
          if (now < e.it[p.pid]) continue;
          e.it[p.pid] = now + v.again / fast(p);
          var dx = e.x - pl.x, dy = e.y - pl.y, d = Math.sqrt(dx * dx + dy * dy) || 1;
          hit(e, dmg, dx / d, dy / d, v.kb);
        }
      }
    },
    draw: function (p, ctx, cx, cy) {
      var pl = R.pl, v = POW[p.id].v, n = v.n + 1 + p.ct, f = v.key + (Math.floor(R.time * v.fps) % 4);
      O.flip = false; O.img = null; O.alpha = null;
      if (p.master) for (var b2 = 0; b2 < n; b2++) for (var q = 1; q < 9; q++) {
        // mastered: each one draws a tail of gold behind it
        var ta = p.ang + b2 * TAU / n - (v.spin > 0 ? 1 : -1) * q * 0.085, tz = q < 3 ? 3 : q < 6 ? 2 : 1;
        ctx.fillStyle = q < 3 ? PALE : GOLD;
        ctx.fillRect(Math.round(pl.x + Math.cos(ta) * v.rad * far(p) - cx) - 1, Math.round(pl.y - 3 + Math.sin(ta) * v.rad * far(p) * 0.82 - cy) - 1, tz, tz);
      }
      for (var b = 0; b < n; b++) {
        var a = p.ang + b * TAU / n;
        sprS(ctx, f, pl.x + Math.cos(a) * v.rad * far(p) - cx, pl.y - 3 + Math.sin(a) * v.rad * far(p) * 0.82 - cy + 5 + 6 * p.sz, 1 + p.sz);   // (about its middle)
      }
    },
  };
  // Pickle: pinecones, further out, slower and heavier, and the other way round
  kin("pinecones", "bones", {
    desc: "Pinecones swing around you. They are slow, but they hit hard.",
    best: "Good for keeping them away.",
    v: { n: 1, rad: 45, spin: -2.3, dmg: 8, dmgL: 3.6, size: 7, kb: 150, again: 0.6, key: "delve/pinecone_spin_", fps: 7 },
  });

  POW.zoomies = {
    desc: "Zooms right through the biggest crowd.",
    best: "Good for opening a way out.",
    cd: function (l) { return 4.4 - 0.35 * l; },
    fire: function (p) {
      var o = p.o;
      if (o.busy) return false;
      var e = densest(o.x, o.y, 110) || nearest(o.x, o.y, 150);
      if (!e) return false;
      var dx = e.x - o.x, dy = e.y - o.y, d = Math.sqrt(dx * dx + dy * dy) || 1;
      if (d > 170) return false;
      p.ux = dx / d; p.uy = dy / d; p.left = Math.min(d + 46, 146) * far(p); p.gap = 0;
      p.ang2 = Math.atan2(dy, dx);
      o.busy = "dash"; o.state = "run"; o.poseT = 0; faceAngle(o, p.ang2);
      barkSfx(o, 0.25);
      return true;
    },
    tick: function (p, dt) {
      var o = p.o;
      if (o.busy !== "dash") return;
      var step = Math.min(p.left, 310 * dt), now = R.time, dmg = 17 * p.mult;
      o.x = clamp(o.x + p.ux * step, X0, X1); o.y = clamp(o.y + p.uy * step, Y0, Y1);
      p.left -= step; p.gap -= step;
      if (p.gap <= 0) { p.gap = 10; addFx(FX_TRAIL, o.x, o.y - 5, 0.3, p.ang2); if (p.master) for (var g = 0; g < 4; g++) spark(R.sparks, o.x, o.y - 4, -p.ux * 50 + rr(-40, 40), -p.uy * 50 + rr(-40, 20), rr(0.3, 0.6), g & 1 ? PALE : GOLD, 3, 60); }
      var n = queryCircle(o.x, o.y, 12 * far(p));
      for (var i = 0; i < n; i++) {
        var e = Q[i];
        if (now < e.it[p.pid]) continue;
        e.it[p.pid] = now + 0.7;
        // thrown aside, to the left or right of the run
        var side = (e.x - o.x) * -p.uy + (e.y - o.y) * p.ux >= 0 ? 1 : -1;
        hit(e, dmg, -p.uy * side * 0.8 + p.ux * 0.4, p.ux * side * 0.8 + p.uy * 0.4, 180);
      }
      if (p.left <= 0) { o.busy = null; o.state = ""; }
    },
  };

  POW.dig = {
    desc: "Pops up under a crowd. The hole slows Jitters down.",
    best: "Good for big crowds.",
    cd: function (l) { return 5.4 - 0.4 * l; },
    fire: function (p) {
      var o = p.o, pl = R.pl;
      if (o.busy) return false;
      var e = densest(pl.x, pl.y, 120) || nearest(pl.x, pl.y, 130);
      if (!e) return false;
      o.busy = "dig"; p.ph = 0.45; p.up = 0; p.tx = e.x; p.ty = e.y; o.hidden = true;
      addFx(FX_SPR, o.x, o.y, 0.35, 0, 0, -8, "delve/snow_puff_0");
      return true;
    },
    tick: function (p, dt) {
      var o = p.o;
      if (o.busy !== "dig") return;
      if (p.ph > 0) {
        p.ph -= dt;
        if (p.ph > 0) return;
        o.x = clamp(p.tx, X0, X1); o.y = clamp(p.ty, Y0, Y1); o.hidden = false; o.hop = 0.3; o.dir = "down";
        pose(o, "happy", 0.6); p.up = 0.6;
        var rad = 26 * far(p);
        burst(o.x, o.y, rad, 22 * p.mult, 170);
        R.zones.push({ x: o.x, y: o.y, r: 19 * far(p), t: 4.6 * lasts(p) });
        if (R.zones.length > 6) R.zones.shift();
        for (var i = 0; i < 4; i++) addFx(FX_SPR, o.x + rr(-10, 10), o.y + rr(-4, 4), 0.4, 0, 0, -16, "delve/snow_puff_" + (i & 1));
        shake(1.2); popSfx();
        if (p.master) { shower(R.sparks, o.x, o.y - 4, 26, 60, [GOLD, PALE, "#c98a4a"], 150, 0.9, 320); addFx(FX_SHOCK, o.x, o.y, 0.45, 0, rad + 16, 0); }
      } else { p.up -= dt; if (p.up <= 0) o.busy = null; }
    },
  };

  // Waffles: quick swipes, close in
  POW.whirl = {
    desc: "Quick little paw swipes at Jitters close by.",
    best: "Good for making room.",
    v: { rad: 26, radL: 3.5, dmg: 6, dmgL: 2.5, kb: 230, show: 0.34, hop: 0.2 },
    cd: function (l) { return 2.1 - 0.17 * l; },
    fire: function (p) {
      var o = p.o, v = POW[p.id].v, rad = (v.rad + v.radL) * far(p);
      if (o.busy || !nearest(o.x, o.y, rad + 8)) return false;
      burst(o.x, o.y, rad, (v.dmg + v.dmgL) * p.mult, v.kb);
      o.hop = v.hop; o.barkT = 0.3; p.rad = rad; p.show = v.show; // a flourish and a hop: only Sam turns circles
      return true;
    },
    tick: function (p, dt) { if (p.show > 0) p.show -= dt; },
    draw: function (p, ctx, cx, cy) {
      if (!(p.show > 0)) return;
      var o = p.o, v = POW[p.id].v, k = 1 - p.show / v.show, rad = p.rad * (0.5 + 0.5 * k), i, a;
      O.flip = false; O.img = null; O.alpha = 1 - k * 0.7;
      if (v.plume) {
        // one long sweep of white plume, with the tip leading and the rest of it following
        for (i = 0; i < 9; i++) {
          a = k * 7.2 - i * 0.24;
          if (a > 0 || i === 0) sprRot(ctx, "delve/plume", o.x + Math.cos(a) * rad - cx, o.y - 4 + Math.sin(a) * rad * 0.8 - cy, a + Math.PI / 2, 1, (1 - k * 0.6) * (1 - i * 0.09));
        }
      } else for (i = 0; i < 3; i++) {
        a = k * 9 + i * TAU / 3;
        TB.spr(ctx, "delve/pawstrike", o.x + Math.cos(a) * rad - cx, o.y - 4 + Math.sin(a) * rad * 0.8 - cy + 7, O);
      }
      O.alpha = null;
    },
  };
  // Pema: one great sweep of the plume, seldom
  kin("plume", "whirl", {
    desc: "One big tail swish. It sends Jitters flying!",
    best: "Good for a big crowd.",
    v: { rad: 40, radL: 5, dmg: 9, dmgL: 3.6, kb: 320, show: 0.62, hop: 0.25, plume: true },
    cd: function (l) { return 3.6 - 0.25 * l; },
  });

  // Gary: close by, short, and often. He says nothing at all
  POW.howl = {
    desc: "Gary goes quiet. Jitters near him stop.",
    best: "Good for small breathers.",
    v: { rad: 46, radL: 5, dur: 1.0, durL: 0.12, dmg: 1.4, show: 1.1 },
    cd: function (l) { return 5.6 - 0.35 * l; },
    fire: function (p) {
      var en = R.en, o = p.o, v = POW[p.id].v, dur = (v.dur + v.durL) * lasts(p), rad = v.rad ? (v.rad + v.radL) * far(p) : 0, any = false, i;
      function heard(e, m) { return !e.dead && onScreen(e, m) && (!rad || TB.dist(e.x, e.y, o.x, o.y) < rad); }
      for (i = 0; i < en.length; i++) if (heard(en[i], 0)) { any = true; break; }
      if (!any) return false;
      for (i = en.length - 1; i >= 0; i--) {
        var e = en[i];
        if (!heard(e, 8)) continue;
        var d = e.k.boss ? dur * 0.35 : dur;
        if (e.stun < d) e.stun = d;
        hit(e, v.dmg * p.mult, 0, 0, 0);
      }
      p.show = v.show;
      pose(o, "sit", 0.7);
      if (v.moon) {
        for (i = 0; i < 6; i++) addFx(FX_SPR, o.x + rr(-8, 8), o.y - 14 - i * 2, 0.9 + i * 0.1, 0, rr(-8, 8), -22, "delve/howl_note_" + (i & 1));
        addFx(FX_CIRC, o.x, o.y - 6, 0.9, 0, 170, 0, "#9ad0f2");
        addFx(FX_CIRC, o.x, o.y - 6, 0.7, 0, 120, 0, "#dfeaf7");
        sfx("bark", o.voice * 0.55, 0.5);
      } else {
        addFx(FX_CIRC, o.x, o.y - 6, 0.6, 0, rad, 0, "#b9b2c4");
        sfx("nope", 0.7, 0.18);
      }
      return true;
    },
    tick: function (p, dt) { if (p.show > 0) p.show -= dt; },
    draw: function (p, ctx, cx, cy) {
      if (!(p.show > 0) || p.o.hidden) return;
      var v = POW[p.id].v, k = 1 - p.show / v.show, x = Math.round(p.o.x - cx), y = Math.round(p.o.y - cy), i;
      ctx.globalAlpha = clamp(p.show / 0.3, 0, 1);
      if (v.moon) {
        // a small moon comes up over her
        var my = y - 26 - Math.round(10 * Math.min(1, k * 2));
        disc(ctx, x, my, 9, "rgba(154,208,242,0.28)");
        disc(ctx, x, my, 6, "#f4f0dc");
        ctx.fillStyle = "#cfc9b4"; ctx.fillRect(x - 3, my - 2, 2, 2); ctx.fillRect(x + 1, my + 1, 3, 2);
      } else {
        // three dots, one after another
        for (i = 0; i < 3; i++) if (k > i * 0.16) { ctx.fillStyle = "#2c1e2e"; ctx.fillRect(x - 8 + i * 6, y - 27, 4, 4); ctx.fillStyle = "#fff4dc"; ctx.fillRect(x - 7 + i * 6, y - 26, 2, 2); }
      }
      ctx.globalAlpha = 1;
    },
  };
  // Dawa: everybody on the screen, for a good while, and seldom
  kin("moonsong", "howl", {
    desc: "A little moon comes up. Every Jitter you can see stops to listen.",
    best: "Good for a proper breather.",
    v: { rad: 0, radL: 0, dur: 1.9, durL: 0.25, dmg: 2, show: 1.7, moon: true },
    cd: function (l) { return 10.6 - 0.5 * l; },
  });

  POW.snowball = {
    desc: "Rolls a snowball. It gets bigger, and it slows Jitters down.",
    best: "Good for long lines of Jitters.",
    cd: function (l) { return 3.7 - 0.3 * l; },
    fire: function (p) {
      var o = p.o;
      if (p.bt) return false;
      var e = nearest(o.x, o.y, 150);
      if (!e) return false;
      var dx = e.x - o.x, dy = e.y - o.y, d = Math.sqrt(dx * dx + dy * dy) || 1;
      p.bx = o.x; p.by = o.y; p.ux = dx / d; p.uy = dy / d; p.bt = 0.0001; p.puff = 0; p.br = 5;
      o.barkT = 0.2; faceAngle(o, Math.atan2(dy, dx));
      return true;
    },
    tick: function (p, dt) {
      if (!p.bt) return;
      p.bt += dt;
      var g = Math.min(1, p.bt / 1.5), r = (5 + 8 * g) * far(p), dmg = 13 * p.mult, now = R.time, i;
      p.br = r;
      p.bx += p.ux * 105 * dt; p.by += p.uy * 105 * dt;
      p.puff -= dt;
      if (p.puff <= 0) { p.puff = 0.12; if (p.master) shower(R.sparks, p.bx, p.by - r, 3, 40, [GOLD, "#ffffff"], 10, 0.4, 40); addFx(FX_SPR, p.bx - p.ux * r, p.by - p.uy * r, 0.35, 0, 0, -6, "delve/snow_puff_" + ((R.tick >> 3) & 1)); }
      var n = queryCircle(p.bx, p.by, r);
      for (i = 0; i < n; i++) {
        var e = Q[i];
        if (now < e.it[p.pid]) continue;
        e.it[p.pid] = now + 0.5;
        e.chill = 1.8;
        hit(e, dmg * (0.7 + 0.6 * g), p.ux, p.uy, 160);
      }
      if (g >= 1 || p.bx < X0 || p.bx > X1 || p.by < Y0 || p.by > Y1 || solidAt(p.bx, p.by)) {
        burst(p.bx, p.by, r + 12, dmg * 0.6, 120);
        for (i = 0; i < 5; i++) addFx(FX_SPR, p.bx + rr(-r, r), p.by + rr(-r, r) * 0.6, 0.45, 0, rr(-20, 20), -14, "delve/snow_puff_" + (i & 1));
        popSfx();
        if (p.master) { shower(R.sparks, p.bx, p.by - r, 22, 130, [GOLD, "#ffffff", "#9ad0f2"], 40, 0.7, 200); addFx(FX_SHOCK, p.bx, p.by, 0.4, 0, r + 22, 0); }
        p.bt = 0;
      }
    },
    draw: function (p, ctx, cx, cy) {
      if (!p.bt) return;
      var r = Math.round(p.br), x = Math.round(p.bx - cx), y = Math.round(p.by - cy) - r;
      ctx.fillStyle = "rgba(28,20,32,0.25)";
      ctx.fillRect(x - r, y + r, r * 2, 2);
      disc(ctx, x, y, r, "#c9d6ea");
      disc(ctx, x - 1, y - 1, r - 1, "#ffffff");
      ctx.fillStyle = "#c9d6ea";
      var a = p.bt * 9;
      ctx.fillRect(Math.round(x + Math.cos(a) * r * 0.5), Math.round(y + Math.sin(a) * r * 0.5), 2, 1);
      ctx.fillRect(Math.round(x - Math.cos(a) * r * 0.5), Math.round(y - Math.sin(a) * r * 0.4), 1, 2);
    },
  };

  // Metok: everything on one Jitter, which wilts
  POW.sunbeam = {
    desc: "A hard stare at the toughest Jitter. It slows down.",
    best: "Good for big ones and bosses.",
    v: { dmg: 38, dmgL: 18, wide: 7, wideL: 1.5, splash: 0.4, wilt: 2.2, col: "rgba(236,130,170," },
    cd: function (l) { return 2.9 - 0.28 * l; },
    fire: function (p) {
      var en = R.en, best = null, bh = 0, v = POW[p.id].v;
      for (var i = 0; i < en.length; i++) {
        var e = en[i];
        if (e.dead || e.spawnT > 0.2 || !onScreen(e, -4)) continue;
        var h = e.hp + (e.k.boss ? 1e6 : 0);
        if (h > bh) { bh = h; best = e; }
      }
      // the patch goes where most of them are, unless there is a boss to lie on
      if (best && v.patch && !best.k.boss) { var crowd = densest(R.pl.x, R.pl.y, 90); if (crowd && onScreen(crowd, -4)) best = crowd; }
      if (!best) return false;
      p.fx = best.x; p.fy = best.y;
      var dmg = (v.dmg + v.dmgL) * p.mult, x = best.x, y = best.y;
      addFx(FX_BEAM, x, y, v.patch ? 0.6 : 0.38, 0, (v.wide + v.wideL) * far(p), 0, v.col);
      if (v.wilt) best.chill = Math.max(best.chill || 0, v.wilt);
      hit(best, dmg, 0, 0, 0);
      if (v.splash) burst(x, y, 16 * far(p), dmg * v.splash, 50);
      if (v.patch) {
        // (a new one does not put out the last)
        p.suns = p.suns || [];
        if (p.suns.length > 3) p.suns.shift();
        p.suns.push({ x: x, y: y, t: (v.patch + 0.3) * lasts(p), r: (v.r + v.rL) * far(p) });
      }
      else for (i = 0; i < 4; i++) addFx(FX_SPR, x + rr(-8, 8), y - 6 - i * 3, 0.7, 0, rr(-10, 10), 16, "delve/petal_" + (i & 1));
      p.o.hop = 0.25;
      sfx("heart", v.patch ? 1.1 : 1.5, 0.25);
      return true;
    },
    tick: function (p, dt) {
      var zs = p.suns, v = POW[p.id].v, now = R.time;
      for (var j = zs ? zs.length - 1 : -1; j >= 0; j--) {
        var z = zs[j];
        z.t -= dt;
        if (z.t <= 0) { zs.splice(j, 1); continue; }
        var n = queryCircle(z.x, z.y, z.r);
        for (var i = 0; i < n; i++) {
          var e = Q[i];
          if (now < e.it[p.pid]) continue;
          e.it[p.pid] = now + 0.5;
          hit(e, (v.warm + v.warmL) * p.mult, 0, 0, 0);
        }
      }
    },
    ground: function (p, ctx, cx, cy) {
      for (var i = 0; p.suns && i < p.suns.length; i++) {
        var z = p.suns[i], al = clamp(z.t / 0.5, 0, 1), x = z.x - cx, y = z.y - cy, r = Math.round(z.r + Math.sin(R.time * 3));
        oval(ctx, x, y, r, Math.round(r * 0.72), "rgba(255,196,84," + (0.42 * al).toFixed(2) + ")");
        oval(ctx, x, y, Math.round(r * 0.66), Math.round(r * 0.47), "rgba(255,232,150," + (0.4 * al).toFixed(2) + ")");
      }
    },
  };
  // Nyima: a warm patch on the floor that stays
  kin("sunpatch", "sunbeam", {
    desc: "A warm patch of sun lands on a crowd and shoos it.",
    best: "Good for crowds.",
    v: { dmg: 14, dmgL: 6, wide: 18, wideL: 3, splash: 0.5, wilt: 0, col: "rgba(255,226,120,", patch: 2, r: 22, rL: 2, warm: 3, warmL: 1.3 },
    cd: function (l) { return 4.4 - 0.28 * l; },
  });

  // Norbu: a small blue bubble that is soon back
  POW.shield = {
    desc: "A blue bubble. It blocks one bump and pushes Jitters back.",
    best: "Good for staying on your paws.",
    v: { push: 36, dmg: 5, dmgL: 5, kb: 240, col: "#9ad0f2" },
    init: function (p) { p.charge = true; p.cd = 0; },
    tick: function (p, dt) {
      if (p.charge || R.pl.inv > 0) return;   // (it gets its breath back once the bump it took is over, or two of them would let nothing through)
      p.cd -= dt;
      if (p.cd <= 0) { p.charge = true; addFx(FX_CIRC, R.pl.x, R.pl.y - 6, 0.4, 0, 18, 0, POW[p.id].v.col); sfx("heart", 1.8, 0.25); }
    },
    recharge: function (l) { return 13.5 - 1.5 * l; },
  };
  // Jampa: a big rose one that takes longer, and that goes off like a hug
  kin("company", "shield", {
    desc: "A big pink bubble. It blocks one bump and pushes Jitters away.",
    best: "Good when surrounded.",
    v: { push: 58, pushL: 5, dmg: 8, dmgL: 6, kb: 300, stun: 1.2, col: "#f2a0b4" },
    recharge: function (l) { return 17 - 1.7 * l; },
  });

  POW.fetch = {
    desc: "Brings you everything on the floor. Brings half a heart if you are hurt, up to twice a floor.",
    best: "Good for long dreams.",
    cd: function (l) { return 13 - 1.2 * l; },
    init: function (p) { p.cd = 6; },
    fire: function (p) {
      var o = p.o, pl = R.pl;
      if (!R.picks.length && R.hp >= R.maxHp) return false;
      magnetAll();
      if (nursed()) { addFx(FX_SPR, pl.x, pl.y - 18, 0.7, 0, 0, -14, "ui/i_heart"); sfx("heart", 1.2, 0.5); }
      o.hop = 0.3; pose(o, "happy", 0.6);
      return true;
    },
  };

  // Dolma: a small circle, and nothing in it gets far
  POW.lullaby = {
    desc: "Jitters near Dolma slow down and shrink. They are easier to shoo.",
    best: "Good for helping every other move.",
    v: { rad: 28, radL: 5, k: 0.5, kL: 0.05, dots: 18, spin: 0.9, col: "rgba(150,226,190,0.7)" },
    tick: function (p, dt) {
      var o = p.o, v = POW[p.id].v, rad = (v.rad + v.radL) * far(p), k = slowTo(p, v.k - v.kL);
      p.rad = rad;
      if (o.hidden) return;
      var n = queryCircle(o.x, o.y, rad);
      for (var i = 0; i < n; i++) { var e = Q[i]; lullTo(e, e.k.boss ? 1 - (1 - k) * 0.4 : k); }
      p.note = (p.note || 0) - dt;
      if (p.note <= 0 && n) {
        p.note = 0.7;
        addFx(FX_SPR, o.x + rr(-rad, rad) * 0.6, o.y - 8 + rr(-rad, rad) * 0.4, 0.9, 0, 0, -12, v.bed ? "items/bubble_zzz" : "delve/howl_note_" + ((R.tick >> 4) & 1));
      }
    },
    ground: function (p, ctx, cx, cy) {
      var o = p.o, v = POW[p.id].v, r = p.rad || 40;
      if (o.hidden) return;
      if (v.bed) oval(ctx, o.x - cx, o.y - 3 - cy, Math.round(r), Math.round(r * 0.82), "rgba(242,150,90,0.10)");
      dots(ctx, o.x - cx, o.y - 3 - cy, r, 0.82, v.dots, R.time * v.spin, v.col, 2);
      if (!v.bed) dots(ctx, o.x - cx, o.y - 3 - cy, r * 0.7, 0.82, 12, -R.time * v.spin, v.col, 2);
    },
  };
  // Lhamo: a wide, warm bed of a circle, and everything in it is drowsy
  kin("warmbed", "lullaby", {
    desc: "Jitters in a big circle get sleepy. They slow down and are easier to shoo.",
    best: "Good for a whole crowd.",
    v: { rad: 50, radL: 9, k: 0.8, kL: 0.05, dots: 34, spin: 0.25, col: "rgba(246,176,110,0.6)", bed: true },
  });

  // François's own move. He gets up on his hind legs and dances, which he rarely does, and everybody takes
  // heart: every other move in the team is ready again at once, all of you shoo harder for a few seconds
  // (R.dance, read in hit()), and the Jitters close by stop where they are to watch.
  function cheer(p) { return 0.35 * (1 + p.pw) * (p.master ? 1.2 : 1); }
  POW.f_dance = {
    desc: "François dances! Everyone is stronger, and your other moves are ready right away.",
    best: "Good in a bad moment.",
    cd: function (l) { return 15 - l; },
    init: function (p) { p.cd = 5; },
    fire: function (p) {
      var o = p.o, pl = R.pl, rad = 60, i;
      if (o.busy || o.hidden || R.falling || !nearest(pl.x, pl.y, 96)) return false;
      var dur = 1.65;
      o.busy = "dance"; p.bt = dur; p.rad = rad; o.moving = false;
      pose(o, "dance", dur);
      R.dance = R.time + 3.6 * lasts(p); R.danceK = 1 + cheer(p);
      // everybody else's move comes round again, one after another
      var ps = R.powers, k = 0;
      for (i = 0; i < ps.length; i++) {
        var q = ps[i];
        if (q === p || q.id === "bark") continue;
        if (moveKind(q) === "shield") { if (!q.charge) q.cd = Math.min(q.cd, 0.2); continue; }   // a bubble that was used comes back
        if (!POW[q.id].cd) continue;                                                       // (the ones that never rest: bones, a lullaby)
        q.cd = Math.min(q.cd, 0.15 + 0.14 * k++);
      }
      // and whatever is close stops to watch
      var n = queryCircle(o.x, o.y, rad), stare = 1.15 * lasts(p);
      for (i = 0; i < n; i++) { var e = Q[i]; if (!e.dead) { var d = e.k.boss ? stare * 0.3 : stare; if (e.stun < d) e.stun = d; } }
      addFx(FX_CIRC, o.x, o.y - 6, 0.7, 0, rad, 0, "#f6c6d8");
      for (i = 0; i < 5; i++) addFx(FX_SPR, o.x + rr(-10, 10), o.y - 10, 0.7 + i * 0.1, 0, rr(-14, 14), -22, "items/heart");
      addText("The tibbie dance!", o.x, o.y - 44, TB.COL.gold);
      sfx("heart", 1.2, 0.5);
      return true;
    },
    tick: function (p, dt) {
      var o = p.o;
      if (o.busy !== "dance") return;
      p.bt -= dt; o.moving = false;
      p.note = (p.note || 0) - dt;
      if (p.note <= 0) { p.note = 0.3; addFx(FX_SPR, o.x + rr(-12, 12), o.y - 12, 0.6, 0, rr(-10, 10), -20, "items/heart"); }
      if (p.bt <= 0) { o.busy = null; p.bt = 0; if (o.state === "dance") { o.state = ""; o.poseT = 0; } }
    },
  };

  // ---- the friends' moves
  POW.f_guard = {
    desc: "One huge, deep bark. It knocks Jitters back and stuns them.",
    best: "Good for when you are surrounded.",
    cd: function (l) { return 5.4 - 0.35 * l; },
    fire: function (p) {
      var o = p.o, rad = 60 * far(p), i;
      if (o.busy || !nearest(o.x, o.y, rad * 0.8)) return false;
      burst(o.x, o.y, rad, 17 * p.mult, 320);
      var n = queryCircle(o.x, o.y, rad + 30), dur = lasts(p);
      for (i = 0; i < n; i++) { var e = Q[i]; if (!e.dead) { var d = e.k.boss ? dur * 0.3 : dur; if (e.stun < d) e.stun = d; } }
      addFx(FX_RING, o.x, o.y - 4, 0.42, 0, rad, 1);
      addFx(FX_CIRC, o.x, o.y - 6, 0.5, 0, rad * 0.6, 0, "#f2c040");
      o.barkT = 0.35; o.hop = 0.3;
      R.shake = Math.max(R.shake || 0, 2.5);
      sfx("bark", o.voice, 0.6);
      return true;
    },
  };

  POW.f_wall = {
    desc: "He walks behind you like a wall. Jitters bounce off him.",
    best: "Good for keeping your back covered.",
    tick: function (p, dt) {
      var o = p.o, rad = 27 * far(p), dmg = 9 * p.mult, now = R.time;
      p.rad = rad;
      if (o.busy || o.hidden) return;
      var n = queryCircle(o.x, o.y - 4, rad), any = false;
      for (var i = 0; i < n; i++) {
        var e = Q[i];
        if (now < e.it[p.pid]) continue;
        e.it[p.pid] = now + 0.55 / fast(p);
        var dx = e.x - o.x, dy = e.y - o.y, d = Math.sqrt(dx * dx + dy * dy) || 1;
        hit(e, dmg, dx / d, dy / d, 240);
        any = true;
      }
      if (any && !(p.show > 0)) { p.show = 0.3; addFx(FX_CIRC, o.x, o.y - 6, 0.3, 0, rad, 0, "#e9d9b0"); }
      if (p.show > 0) p.show -= dt;
    },
    ground: function (p, ctx, cx, cy) {
      var o = p.o;
      if (o.hidden) return;
      dots(ctx, o.x - cx, o.y - 3 - cy, p.rad || 27, 0.8, 16, -R.time * 0.3, "rgba(233,217,176,0.5)");
    },
  };

  POW.f_mane = {
    desc: "A big shake! Fluff flies out all around and shoos Jitters.",
    best: "Good for all directions at once.",
    cd: function (l) { return 3.4 - 0.2 * l; },
    init: function (p) { p.tufts = []; },
    fire: function (p) {
      var o = p.o, n = 8 + 2 * p.ct, reach = 63 * far(p);
      if (o.busy || !nearest(o.x, o.y, reach)) return false;
      p.ang += 0.4;
      for (var i = 0; i < n; i++) { var a = p.ang + i * TAU / n; p.tufts.push({ x: o.x, y: o.y - 5, ux: Math.cos(a), uy: Math.sin(a) * 0.82, left: reach, n: 0 }); }
      o.spin = 0.35; o.hop = 0.2;
      sfx("bark", o.voice, 0.3);
      return true;
    },
    tick: function (p, dt) {
      var ts = p.tufts, dmg = 11.5 * p.mult, now = R.time, step = 120 * dt;
      for (var i = ts.length - 1; i >= 0; i--) {
        var t = ts[i];
        t.x += t.ux * step; t.y += t.uy * step; t.left -= step;
        var m = queryCircle(t.x, t.y + 4, 7);
        for (var j = 0; j < m; j++) {
          var e = Q[j];
          if (now < e.it[p.pid]) continue;
          e.it[p.pid] = now + 0.5;
          hit(e, dmg, t.ux, t.uy, 120);
        }
        if (t.left <= 0) { ts[i] = ts[ts.length - 1]; ts.length--; }
      }
    },
    draw: function (p, ctx, cx, cy) {
      var ts = p.tufts;
      O.flip = false; O.img = null;
      for (var i = 0; i < ts.length; i++) {
        var t = ts[i];
        O.alpha = t.left < 16 ? Math.max(0.2, t.left / 16) : null;
        TB.spr(ctx, "delve/snow_puff_" + ((i + (R.tick >> 3)) & 1 && TB.has("delve/snow_puff_1") ? 1 : 0), t.x - cx, t.y - cy + 7, O);
      }
      O.alpha = null;
    },
  };

  // Hana's move: straight up, and down on the same spot. What it does to the Jitters happens as she lands.
  POW.f_pounce = {
    desc: "A big, high hop. Jitters close by get dizzy and stop.",
    best: "Good for setting up every other move.",
    cd: function (l) { return 6.2 - 0.4 * l; },
    fire: function (p) {
      var o = p.o, rad = 52 * far(p);
      if (o.busy || !nearest(o.x, o.y, rad * 0.85)) return false;
      o.busy = "hop"; p.bt = 0.42; p.rad = rad;
      leap(o, 0.42, 13); o.barkT = 0.42; o.moving = false;
      return true;
    },
    tick: function (p, dt) {
      var o = p.o, i;
      if (o.busy !== "hop") return;
      p.bt -= dt;
      if (p.bt > 0) return;
      o.busy = null; p.bt = 0;
      var rad = p.rad, dur = 1.85 * lasts(p), n = queryCircle(o.x, o.y, rad);
      for (i = 0; i < n; i++) {
        var e = Q[i], d = e.k.boss ? dur * 0.35 : dur;
        if (e.stun < d) e.stun = d;
        e.dizzy = R.time + d + 1.5;
        hit(e, 3 * p.mult, 0, 0, 0);
      }
      for (i = 0; i < 4; i++) addFx(FX_SPR, o.x + rr(-9, 9), o.y + 1, 0.45 + i * 0.08, 0, rr(-22, 22), -10, "delve/snow_puff_" + (i & 1));
      addFx(FX_CIRC, o.x, o.y - 6, 0.6, 0, rad, 0, "#f6c6d8");
      sfx("heart", 1.6, 0.35);
      if (p.master) { shower(R.sparks, o.x, o.y, 22, 90, [GOLD, PALE, "#f6c6d8"], 90, 0.8, 260); addFx(FX_SHOCK, o.x, o.y, 0.45, 0, rad, 0); }
    },
  };

  // Sam's move. Sam turns on the spot, very fast, and whatever is close goes round with the turn.
  POW.f_round = {
    desc: "Sam spins very fast. Jitters close by get dizzy and fly away.",
    best: "Good for making room.",
    cd: function (l) { return 6.4 - 0.4 * l; },
    fire: function (p) {
      var o = p.o, rad = 45 * far(p);
      if (o.busy || !nearest(o.x, o.y, rad * 0.8)) return false;
      o.busy = "round"; p.bt = 1; p.rad = rad;
      o.spin = 1; o.spinFps = 22; o.spinIn = Math.max(o.spinIn || 0, 2.5); o.moving = false; o.state = ""; o.poseT = 0;
      addFx(FX_CIRC, o.x, o.y - 6, 0.5, 0, rad, 0, "#f0d8a0");
      return true;
    },
    tick: function (p, dt) {
      var o = p.o, i, n, e, dx, dy, d;
      if (o.busy !== "round") return;
      p.bt -= dt;
      if (p.bt > 0) {
        // swept round: whatever is close turns about Sam, and can think of nothing else meanwhile
        n = queryCircle(o.x, o.y, p.rad);
        for (i = 0; i < n; i++) {
          e = Q[i];
          if (e.k.boss) continue;
          dx = e.x - o.x; dy = e.y - o.y; d = Math.sqrt(dx * dx + dy * dy) || 1;
          var v = Math.min(150, 40 + d * 3.2) * Math.min(1, e.k.kb || 0), pull = d > p.rad * 0.6 ? 0.35 : 0;
          e.vx = (-dy / d - (dx / d) * pull) * v; e.vy = (dx / d - (dy / d) * pull) * v;
          if (e.stun < 0.12) e.stun = 0.12;
        }
        return;
      }
      // and out they go
      o.busy = null; p.bt = 0;
      burst(o.x, o.y, p.rad, 14.5 * p.mult, 230);
      n = queryCircle(o.x, o.y, p.rad + 4);
      var until = R.time + 2.3 * lasts(p);
      for (i = 0; i < n; i++) if (Q[i].dizzy < until) Q[i].dizzy = until;
      addFx(FX_CIRC, o.x, o.y - 6, 0.45, 0, p.rad + 10, 0, "#f0d8a0");
      barkSfx(o, 0.3);
    },
    ground: function (p, ctx, cx, cy) {
      var o = p.o;
      if (o.busy !== "round" || o.hidden) return;
      var k = clamp(1 - p.bt, 0, 1);
      dots(ctx, o.x - cx, o.y - 3 - cy, p.rad * (0.6 + 0.4 * k), 0.8, 14, R.time * 7, "rgba(240,216,160,0.6)");
      dots(ctx, o.x - cx, o.y - 3 - cy, p.rad * 0.4, 0.8, 8, R.time * 9 + 1, "rgba(240,216,160,0.4)");
    },
  };

  // Mochi's move shoos nothing. She comes over to see that you are all right.
  // every(l): seconds between visits that gave half a heart. A visit that found you at full courage uses
  // nothing up, and the next one comes after 35% of that.
  POW.f_check = {
    desc: "Mochi comes to check on you. Brings half a heart if you are hurt, up to twice a floor.",
    best: "Good for long dreams.",
    every: function (l) { return 22 - 2.2 * l; },
    init: function (p) { p.wait = 9; },
    tick: function (p, dt) {
      var o = p.o, pl = R.pl, every = POW.f_check.every(1) / fast(p);
      if (o.busy === "check") {
        // on her way over to you
        var dx = pl.x - o.x, dy = pl.y - o.y, d = Math.sqrt(dx * dx + dy * dy) || 1;
        p.bt -= dt;
        if (d > 13 && p.bt > 0) {
          var step = Math.min(d - 12, R.s.speed * 1.9 * dt);
          o.x += (dx / d) * step; o.y += (dy / d) * step; o.moving = true;
          faceAngle(o, Math.atan2(dy, dx));
          return;
        }
        o.busy = null; o.moving = false; p.bt = 0;
        if (!R.falling && nursed()) {
          addFx(FX_SPR, pl.x, pl.y - 18, 0.7, 0, 0, -14, "ui/i_heart");
          sfx("heart", 1.3, 0.45);
          o.hop = 0.3; pose(o, "happy", 0.8);
          p.wait = every;
        } else { pose(o, "sit", 0.5); p.wait = every * 0.35; }
        return;
      }
      p.wait -= R.boost.bone > 0 ? dt * 2 : dt;
      if (p.wait > 0) return;
      if (o.busy || R.falling) { p.wait = 0.5; return; }
      o.busy = "check"; p.bt = 1.6; o.state = ""; o.poseT = 0;
    },
  };

  // Slow a Jitter for a moment: it also shrinks, and is easier to shoo. When two such moves reach the same
  // Jitter in the same step, the stronger one counts, whichever order they ran in.
  function lullTo(e, k) {
    if (e.lullAt === R.tick && e.lullK <= k) return;
    e.lullAt = R.tick; e.lull = 0.3; e.lullK = k;
  }

  // Kiko's move: a long, slow blink, a short rest with eyes open, and again
  POW.f_blink = {
    desc: "A long, slow blink. Jitters near Kiko slow down and shrink.",
    best: "Good against a crowd.",
    tick: function (p, dt) {
      var o = p.o, rad = 46 * far(p), k = slowTo(p, 0.37), hold = 2.5 * lasts(p);
      p.rad = rad; p.hold = hold;
      p.ph = (p.ph || 0) + dt;
      if (p.ph >= hold + 1.6) p.ph = 0;
      p.on = p.ph < hold && !o.busy && !o.hidden;
      if (!p.on) return;
      var n = queryCircle(o.x, o.y, rad);
      for (var i = 0; i < n; i++) { var e = Q[i]; lullTo(e, e.k.boss ? 1 - (1 - k) * 0.4 : k); e.blinkT = R.time + 0.3; }
    },
    ground: function (p, ctx, cx, cy) {
      var o = p.o;
      if (!p.on) return;
      // the ring comes up as the eyes close and goes as they open
      var a = clamp(Math.min(p.ph, p.hold - p.ph) / 0.35, 0.15, 1) * 0.55;
      dots(ctx, o.x - cx, o.y - 3 - cy, p.rad || 46, 0.82, 20, -R.time * 0.25, "rgba(214,186,240," + a.toFixed(2) + ")");
    },
    draw: function (p, ctx, cx, cy) {
      var o = p.o;
      if (!p.on) return;
      // two closed eyes, over Kiko's head
      var x = Math.round(o.x - cx), y = Math.round(o.y - cy) - 22;
      ctx.fillStyle = "rgba(246,232,176,0.9)";
      ctx.fillRect(x - 4, y, 3, 1); ctx.fillRect(x + 2, y, 3, 1);
    },
  };

  // Leo's move, and his brother's. Each of the two pounces a Jitter near him: where he can, Sprinkles
  // picks a different one from Leo's.
  function nearestBut(x, y, maxR, not) {
    var en = R.en, best = null, bd = maxR * maxR;
    for (var i = 0; i < en.length; i++) {
      var e = en[i];
      if (e === not || e.dead || (e.kind === "squirrel" && e.state === 1 && !e.carry)) continue;
      var dx = e.x - x, dy = e.y - y, d = dx * dx + dy * dy;
      if (d < bd) { bd = d; best = e; }
    }
    return best;
  }
  function spring(p, c, e) {
    var dx = e.x - c.x, dy = e.y - c.y, d = Math.sqrt(dx * dx + dy * dy) || 1, T = clamp(d / 260, 0.16, 0.32);
    c.busy = "pounce"; c.state = "run"; c.poseT = 0; c.moving = true;
    faceAngle(c, Math.atan2(dy, dx));
    leap(c, T, 7);
    p.jumps.push({ c: c, sx: c.x, sy: c.y, tx: e.x, ty: e.y, ux: dx / d, uy: dy / d, t: 0, T: T });
  }
  POW.f_twins = {
    desc: "Leo and Sprinkles both pounce at the same time!",
    best: "Good for picking them off one by one.",
    cd: function (l) { return 3 - 0.2 * l; },
    init: function (p) { p.jumps = []; },
    fire: function (p) {
      var o = p.o, b = o.twin, reach = 66 * far(p);
      var e1 = o.busy ? null : nearest(o.x, o.y, reach);
      var e2 = !b || b.busy || b.hidden ? null : nearestBut(b.x, b.y, reach, e1) || nearest(b.x, b.y, reach);
      if (!e1 && !e2) return false;
      if (e1) spring(p, o, e1);
      if (e2) spring(p, b, e2);
      return true;
    },
    tick: function (p, dt) {
      var js = p.jumps, dmg = 18.5 * p.mult, rad = 18 * far(p);
      for (var i = js.length - 1; i >= 0; i--) {
        var j = js[i], c = j.c;
        if (c.busy !== "pounce") { js.splice(i, 1); continue; } // the floor changed under him
        j.t += dt;
        var k = Math.min(1, j.t / j.T);
        c.x = clamp(j.sx + (j.tx - j.sx) * k, X0, X1); c.y = clamp(j.sy + (j.ty - j.sy) * k, Y0, Y1); c.moving = true;
        if (k < 1) continue;
        js.splice(i, 1);
        c.busy = null; c.state = ""; c.moving = false;
        var n = queryCircle(c.x, c.y, rad);
        for (var q = 0; q < n; q++) hit(Q[q], dmg, j.ux, j.uy, 150);
        addFx(FX_SPR, c.x, c.y + 3, 0.3, 0, 0, 0, "delve/pawstrike");
        if (p.master) { addFx(FX_ARC, c.x - j.ux * 8, c.y - 4, 0.3, Math.atan2(j.uy, j.ux), rad + 12, 0.9); shower(R.sparks, c.x, c.y - 4, 8, 90, [GOLD, PALE], 30, 0.45); }
      }
    },
  };

  // Calpurnia's move: she looks at the biggest Jitter near her, and it thinks better of moving
  POW.f_look = {
    desc: "Calpurnia stares at the biggest Jitters. They stop and are easier to shoo.",
    best: "Good for big ones.",
    cd: function (l) { return 7 - 0.5 * l; },
    fire: function (p) {
      var o = p.o, en = R.en, found = [], i, e;
      if (o.busy) return false;
      for (i = 0; i < en.length; i++) {
        e = en[i];
        if (e.dead || e.spawnT > 0.2 || e.stun > 0.6) continue; // not one that is already standing still
        var dx = e.x - o.x, dy = e.y - o.y;
        if (dx * dx + dy * dy <= 6400) found.push(e);
      }
      if (!found.length) return false;
      // the biggest first, and as many of them as she has learned to look at
      found.sort(function (a, b) { return b.mhp + (b.k.boss ? 1e6 : 0) - a.mhp - (a.k.boss ? 1e6 : 0); });
      if (found.length > 1 + p.ct) found.length = 1 + p.ct;
      var best = found[0];
      p.at = []; p.show = 0.7;
      for (i = 0; i < found.length; i++) {
        e = found[i];
        var dur = 3 * lasts(p) * (e.k.boss ? 0.2 : 1);
        if (e.stun < dur) e.stun = dur;
        if (e.dizzy < R.time + dur + 1) e.dizzy = R.time + dur + 1;
        p.at.push(e.x, e.y - (e.k.cy || 6) - (e.k.hover || 0));
        addFx(FX_CIRC, e.x, e.y - 4, 0.5, 0, e.r + 9, 0, "#e8e4f0");
      }
      p.tx = p.at[0]; p.ty = p.at[1];
      faceAngle(o, Math.atan2(best.y - o.y, best.x - o.x));
      pose(o, "sit", 0.7);
      sfx("heart", 0.9, 0.22);
      return true;
    },
    tick: function (p, dt) { if (p.show > 0) p.show -= dt; },
    draw: function (p, ctx, cx, cy) {
      if (!(p.show > 0)) return;
      // a thin dotted line from her eyes to what she is looking at
      var o = p.o, x0 = o.x - cx, y0 = o.y - 11 - cy;
      ctx.fillStyle = "rgba(232,228,240," + (clamp(p.show / 0.3, 0, 1) * 0.75).toFixed(2) + ")";
      for (var j = 0; j < p.at.length; j += 2) {
        var x1 = p.at[j] - cx, y1 = p.at[j + 1] - cy, n = Math.floor(Math.sqrt((x1 - x0) * (x1 - x0) + (y1 - y0) * (y1 - y0)) / 5);
        for (var i = 1; i < n; i++) ctx.fillRect(Math.round(x0 + (x1 - x0) * i / n), Math.round(y0 + (y1 - y0) * i / n), 1, 1);
      }
    },
  };

  // Booda's move: he sits, and breathes out, long and slow. What is near him turns round and wanders away. The big
  // dreams do not turn, they only slow a little; and a rocket goes where it is going.
  POW.f_breath = {
    desc: "Booda breathes out, long and slow. Jitters near him turn and wander away.",
    best: "Good when you are crowded.",
    cd: function (l) { return 8.5 - 0.5 * l; },
    fire: function (p) {
      var o = p.o, rad = 48 * far(p), dur = 2 * lasts(p), n, i, e, any = false;
      if (o.busy) return false;
      n = queryCircle(o.x, o.y, rad);
      for (i = 0; i < n; i++) {
        e = Q[i];
        if (e.dead || e.spawnT > 0.2 || e.k.fw || (e.stun > 0 && !e.k.boss)) continue;   // (nor one that is standing still already)
        if (e.k.boss) e.chill = Math.max(e.chill, dur); else e.turned = Math.max(e.turned, dur);
        any = true;
      }
      if (!any) return false;
      p.rad = rad;
      pose(o, "sit", 1.2);
      addFx(FX_SHOCK, o.x, o.y - 4, 0.9, 0, rad, 0, "#cfe8f4"); addFx(FX_SHOCK, o.x, o.y - 4, 1.2, 0.2, rad * 0.75, 0, PALE);
      sfx("heart", 0.6, 0.22);
      return true;
    },
  };

  var MASTER = 5;
  // The ways a move can get better, and which of them mean anything to which move. A card raises one.
  var WAYS = {
    power: { name: "Power", key: "pw", by: 0.6, col: 1 },
    range: { name: "Range", key: "rg", by: 0.25, col: 0.4, top: 1.5 },
    speed: { name: "Speed", key: "sp", by: 0.4, col: 0.66, top: 3 },
    longer: { name: "Longer", key: "lo", by: 0.35, col: 0.6, top: 2 },
    deeper: { name: "Slower Jitters", key: "dp", by: 0.15, col: 0.3, top: 0.5 },
    size: { name: "Size", key: "sz", by: 0.55, col: 0.8, top: 3 },   // (bones: the bigger, the more it touches at once)
    cheer: { name: "Cheer", key: "pw", by: 0.6, col: 1 },
    more: { name: "More", key: "ct", by: 1, col: 0, top: 8 },
  };
  var CAN = {
    ring: ["power", "range", "speed"], cone: ["power", "range", "speed"], bones: ["power", "size", "range", "speed", "more"],
    zoomies: ["power", "range", "speed"], dig: ["power", "range", "speed", "longer"], whirl: ["power", "range", "speed"],
    howl: ["range", "speed", "longer"], snowball: ["power", "range", "speed"], sunbeam: ["power", "range", "speed"],
    shield: ["range", "speed"], fetch: ["speed"], lullaby: ["range", "deeper"], f_dance: ["cheer", "speed", "longer"],
    f_guard: ["power", "range", "speed", "longer"], f_wall: ["power", "range", "speed"], f_mane: ["power", "range", "speed", "more"],
    f_pounce: ["range", "speed", "longer"], f_round: ["power", "range", "speed"], f_check: ["speed"],
    f_blink: ["range", "deeper", "longer"], f_twins: ["power", "range", "speed"], f_look: ["more", "speed", "longer"],
    f_breath: ["range", "speed", "longer"],
  };
  // where a move's range is really the size of something, its card says so
  function wayName(p, w) { var k = moveKind(p); return w === "range" && (k === "snowball" || k === "sunbeam") ? "Size" : WAYS[w].name; }
  // and where it is not plain what the raise is good for, the card says that instead of what the move does
  var GOOD_FOR = {
    bones: { size: "Bigger bones hit more Jitters at once.", range: "The bones spin farther out." },
    pinecones: { size: "Bigger pinecones hit more Jitters at once.", range: "The pinecones spin farther out." },
    f_dance: { cheer: "After the dance, everyone is even stronger.", longer: "Everyone stays strong for longer." },
    f_look: { more: "She can stop more Jitters at once." },
    f_breath: { longer: "Jitters stay turned away for longer." },
    snowball: { range: "A bigger snowball hits more Jitters." },
    sunbeam: { range: "A bigger splash hits more Jitters nearby." },
    sunpatch: { range: "A bigger sunny spot warms more Jitters." },
  };
  function wayDesc(p, w) { return (GOOD_FOR[p.id] && GOOD_FOR[p.id][w]) || POW[p.id].desc; }
  function ways(p, past) {
    var l = CAN[moveKind(p)] || ["speed"];
    if (p.id === "sunpatch") l = l.concat("longer");
    if (p.id === "moonsong") l = ["speed", "longer"];   // (it is heard everywhere already)
    return l.filter(function (w) { var y = WAYS[w]; return !(y.top && p[y.key] >= (w === "speed" && moveKind(p) === "shield" ? BUBBLE : y.top)) && !(past && w === "more"); });
  }
  // how much a card raises it by: its colour adds to that, and past Master a step is a small one
  function wayBy(c) {
    var y = WAYS[c.way], q = RARITY[c.rar || 0];
    if (c.way === "more") return c.rar >= 3 ? 2 : 1;
    return y.by * (c.kind === "plus" ? 0.25 : 1) + q.add * y.col;
  }
  function setMult(p) { p.mult = p.base * (p.master ? 1.2 : 1) * (1 + p.pw); }
  function every(p) { var d = POW[p.id]; return p.gear ? d.cd(p.lvl) : d.cd(1) * (p.master ? 0.85 : 1) / fast(p); }

  // A mastered move's own flourish, on top of the gold ring they all have. Some do theirs where the move lands
  // (see dig, zoomies, snowball, bones, the pounces); the rest are here.
  function flourish(p, gr) {
    var o = p.o, x = o.x, y = o.y - 5, k = moveKind(p), sp = R.sparks, i, a;
    if (k === "cone") { addFx(FX_ARC, x, y, 0.36, p.fa || 0, (p.fr || 60) * 1.05, p.fh || 0.7); for (i = 0; i < 10; i++) { a = (p.fa || 0) + rr(-0.5, 0.5); spark(sp, x, y, Math.cos(a) * rr(90, 200), Math.sin(a) * rr(90, 200), rr(0.25, 0.5), i & 1 ? PALE : GOLD, 2, 0); } }
    else if (k === "ring" || k === "f_guard") { var big = p.rad || 90; addFx(FX_SHOCK, R.pl.x, R.pl.y - 4, 0.5, 0, big, 0); addFx(FX_SHOCK, R.pl.x, R.pl.y - 4, 0.65, 0.1, big * 0.75, 0, PALE); shower(sp, x, y, 12, 130, [GOLD, PALE], 0, 0.5, 0); }
    else if (k === "whirl" || k === "f_round") { for (i = 0; i < 18; i++) { a = i * TAU / 18; spark(sp, x + Math.cos(a) * 12, y + Math.sin(a) * 10, Math.cos(a + 1.1) * 110, Math.sin(a + 1.1) * 90, rr(0.3, 0.5), i & 1 ? PALE : GOLD, 3, 0); } }
    else if (k === "howl") { for (i = 0; i < 16; i++) spark(sp, x + rr(-90, 90), y - rr(30, 90), rr(-6, 6), rr(20, 60), rr(0.7, 1.3), i % 3 ? PALE : "#9ad0f2", 2, 10); }
    else if (k === "sunbeam" || k === "f_look") { var tx = p.fx || p.tx || x, ty = p.fy || p.ty || y; addFx(FX_PILLAR, tx, ty, 0.45, 0, 7, 0); shower(sp, tx, ty, 16, 90, [GOLD, PALE, "#ffffff"], 60, 0.6); }
    else if (k === "f_dance") shower(sp, x, y - 8, 34, 90, [GOLD, "#f2a0b4", "#9ad0f2", "#8fd67f", PALE], 130, 1.2, 160);
    else if (k === "f_mane") shower(sp, x, y, 20, 150, [GOLD, PALE], 0, 0.5, 0);
    else if (k === "fetch" || k === "f_check") shower(sp, x, y - 6, 14, 40, [GOLD, "#f2a0b4"], 90, 0.8, 140);
    else if (k === "shield") { for (i = 0; i < 12; i++) { a = i * TAU / 12; spark(sp, R.pl.x + Math.cos(a) * 15, R.pl.y - 6 + Math.sin(a) * 13, Math.cos(a) * 12, -20, 0.7, i & 1 ? PALE : GOLD, 2, 0); } }
    else if (k === "f_breath") { addFx(FX_SHOCK, x, y + 1, 1, 0.15, (p.rad || 48) * 1.35, 0, GOLD); shower(sp, x, y, 10, 60, [GOLD, PALE], 20, 0.8, 0); }
    else if (k === "lullaby" || k === "f_blink" || k === "f_wall") addFx(FX_SHOCK, x, y + 4, 0.7, 0, Math.max(gr, p.rad || 0), 0);
  }
  function goldEcho(p) {
    var o = p.o;
    if (!o || o.hidden || R.en.length === 0) return;
    var gr = Math.min(60, 34 + 3 * (p.plus || 0));
    addFx(FX_GOLD, o.x, o.y - 4, 0.5, p.pid, gr, 0);
    flourish(p, gr);
    burst(o.x, o.y, gr, 5 * p.mult, 150);
  }

  // ---- the moment a move is mastered: everything holds its breath, a light comes down on whoever it is, and
  // then it goes out as one big gold ring that sends whatever is close a good way off.
  // The two barks are mastered by learning five of their own tricks (they have no levels: see GENERIC).
  var LITTLE = ["quick", "wide", "twice", "startle"], BIG = ["echo", "breath", "still", "rally"], NEED = { little: 5, big: 6 };
  function tricks(list) { var n = 0; for (var i = 0; i < list.length; i++) n += R.up[list[i]] || 0; return n; }
  function mastered(name, o, line) { R.mastQ.push({ t: 0, name: name, o: o, line: line }); }
  function beginMast() {
    var m = R.mast = R.mastQ.shift();
    m.life = R.mastQ.length ? 0.9 : 1.5;
    if (!m.o.busy && !m.o.cat) pose(m.o, "happy", 1.6);
    sfx("master", 1, 1);
    shower(R.sparks, m.o.x, m.o.y - 6, 30, 70, [GOLD, PALE], 120, 1.2, 150);
    if (delve.autoPick) endMast();
  }
  function endMast() {
    var o = R.mast.o;
    R.mast = null;
    input.consume("confirm"); input.consume("bark");
    addFx(FX_SHOCK, o.x, o.y - 4, 0.6, 0, 120, 0); addFx(FX_SHOCK, o.x, o.y - 4, 0.8, 0.2, 90, 0, PALE); addFx(FX_GOLD, o.x, o.y - 4, 0.8, 0, 105, 0);
    shower(R.sparks, o.x, o.y - 6, 40, 190, [GOLD, PALE, "#ffffff"], 0, 0.8, 0);
    burst(o.x, o.y, 100, 12, 300); clearShots(o.x, o.y - 4, 100);
    shake(3);
    if (R.pl.inv < 1) R.pl.inv = 1;
  }
  function updateMast(dt) {
    var m = R.mast, o = m.o;
    m.t += dt; o.t += dt;
    stepSparks(R.sparks, dt);
    if (rnd() < 0.5) spark(R.sparks, o.x + rr(-14, 14), o.y + 2, 0, rr(-90, -50), rr(0.5, 0.9), rnd() < 0.5 ? PALE : GOLD, 2, 0);
    if (m.t >= m.life || (m.t > 0.45 && (input.pressed("confirm") || input.pressed("bark")))) endMast();
  }
  function drawMast(ctx) {
    var m = R.mast, o = m.o, cx = Math.round(R.cam.x), cy = Math.round(R.cam.y), x = Math.round(o.x - cx), y = Math.round(o.y - cy), k = Math.min(1, m.t / 0.3), i;
    ctx.fillStyle = "rgba(28,20,32," + (0.62 * k).toFixed(2) + ")"; ctx.fillRect(0, 0, view.w, view.h);
    // the light: wide and faint, narrow and bright
    for (i = 0; i < 3; i++) { var w = Math.round((26 - i * 8) * k); ctx.fillStyle = "rgba(255,232,150," + (0.14 + i * 0.07).toFixed(2) + ")"; ctx.fillRect(x - w, 0, w * 2, y + 3); }
    rays(ctx, x, y - 8, 22, 22 + 50 * k, 10, m.t * 0.7, GOLD);
    rays(ctx, x, y - 8, 18, 18 + 32 * k, 10, -m.t * 0.5 + 0.3, PALE);
    oval(ctx, x, y + 1, Math.round(26 * k), Math.round(9 * k), "rgba(248,200,56,0.5)");
    var keep = o.hidden; o.hidden = false; drawDog(ctx, o, cx, cy); o.hidden = keep;
    drawSparks(ctx, R.sparks, cx, cy);
    var ty = Math.max(24, Math.round(view.h * 0.2) - Math.round((1 - k) * 16));
    if (Math.abs(ty + 16 - y) < 44) ty = Math.min(view.h - 60, y + 26);   // never over the one it is about
    TB.text(ctx, m.name, view.w / 2, ty, { font: "b", align: "center", color: TB.COL.cream, shadow: TB.COL.plum });
    TB.text(ctx, "MASTERED", view.w / 2, ty + 14, { font: "b", align: "center", color: TB.COL.gold, shadow: TB.COL.plum });
    var ls = TB.wrap(m.line, Math.min(view.w - 16, 240));
    for (i = 0; i < ls.length; i++) TB.text(ctx, ls[i], view.w / 2, ty + 29 + i * 10, { align: "center", color: TB.COL.cream, shadow: TB.COL.plum });
    if (m.t > 0.45) ui.hot(0, 0, view.w, view.h, function () { if (R && R.mast) endMast(); });
    plain();
  }

  // (as soon as the last trick is learned, so that a card already waiting behind it counts from there)
  function masterBarks() {
    if (!R.bm.little && tricks(LITTLE) >= NEED.little) { R.bm.little = true; recalc(); mastered("Your Bark", R.pl, "Stronger, sooner, and every third one is golden."); }
    if (!R.bm.big && tricks(BIG) >= NEED.big) { R.bm.big = true; mastered("Big Bark", R.pl, "The little lion. Bigger, stronger, and ready sooner."); }
  }
  function updatePowers(dt) {
    var ps = R.powers;
    masterBarks();
    for (var i = 0; i < ps.length; i++) {
      var p = ps[i], def = POW[p.id];
      // A move taken all the way to level 5 is mastered: it hits harder, comes round sooner, and every time
      // it goes off a ring of gold goes out from whoever did it and shoos what is close (see goldEcho).
      if (p.lvl >= MASTER && !p.master && !p.gear && p.id !== "bark") { p.master = true; setMult(p); mastered(p.name, p.o, "Stronger, sooner, and every one ends in gold."); }
      if (def.tick) def.tick(p, dt);
      if (def.cd) {
        p.cd -= R.boost.bone > 0 ? dt * 2 : dt;
        if (p.cd <= 0) {
          if (def.fire(p)) {
            p.cd = every(p);
            if (p.master) goldEcho(p);
            else if (p.lvl > 1 && !p.gear && !p.o.hidden) shower(R.sparks, p.o.x, p.o.y - 6, (p.lvl - 1) * 3, 40 + 18 * p.lvl, ["#fff4dc", "#f6d98a"], 20, 0.4, 60);   // a little more to see with every level
          }
          else p.cd = 0.2;
        }
      } else if (p.master) {
        // a move that is always on has no moment it goes off: its gold comes round every few seconds
        p.gold = (p.gold === undefined ? 1 : p.gold) - dt;
        if (p.gold <= 0) { p.gold = 3; goldEcho(p); }
      }
    }
    // slowing holes
    var zs = R.zones;
    for (i = zs.length - 1; i >= 0; i--) {
      var z = zs[i];
      z.t -= dt;
      if (z.t <= 0) { zs.splice(i, 1); continue; }
      var n = queryCircle(z.x, z.y, z.r);
      for (var j = 0; j < n; j++) if (!Q[j].k.float && !Q[j].k.boss) Q[j].pit = 0.25;
    }
    if (R.bigCd > 0) R.bigCd -= dt;
    // Big Bark: Echo. The bark comes back off the walls a moment later, wider and softer.
    if (R.bigEcho) {
      R.bigEcho.t -= dt;
      if (R.bigEcho.t <= 0) {
        var be = R.bigEcho; R.bigEcho = null;
        burst(be.x, be.y, be.rad, be.dmg, 160);
        clearShots(be.x, be.y - 4, be.rad + 6);
        addFx(FX_RING, be.x, be.y - 4, 0.42, 0, be.rad, 0);
        addFx(FX_GOLD, be.x, be.y - 4, 0.5, 0, be.rad, 0);
        sfx("bark", R.pl.voice * 0.8, 0.4);
      }
    }
  }

  // the one thing you press: a burst all round you
  function bigNow() {
    var bm = R.bm.big;
    return { rad: 46 * R.s.barkSize * (bm ? 1.2 : 1), dmg: (10 + 3 * eff("bark")) * (bm ? 1.2 * (1 + 0.08 * R.bp.big) : 1), cd: Math.max(1.7, 3.5 - 0.6 * eff("breath")) * (bm ? 0.85 : 1), hold: R.up.still ? 0.2 + 0.6 * eff("still") : 0 };
  }
  function bigBark() {
    if (R.bigCd > 0 || R.falling) return;
    var pl = R.pl, now = bigNow(), bm = R.bm.big, rad = now.rad;
    var up = R.up, dmg = now.dmg;
    R.bigCd = R.bigCdMax = now.cd;
    burst(pl.x, pl.y, rad, dmg, 250);
    clearShots(pl.x, pl.y - 4, rad + 6);
    // the Big Bark's own tricks (cards: see GENERIC)
    if (up.still) {   // Stopping Bark: whatever it reached stands where it is for a moment
      var hold = now.hold, sn = queryCircle(pl.x, pl.y, rad);
      for (var si = 0; si < sn; si++) { var se = Q[si], sh = se.k.boss ? 0.3 : hold; if (se.stun < sh) se.stun = sh; }
    }
    if (up.echo) R.bigEcho = { t: 0.45, x: pl.x, y: pl.y, rad: rad * 1.45, dmg: dmg * 0.5 };
    if (up.rally) { R.rally = Math.max(R.rally || 0, R.time + 2.5); addFx(FX_GOLD, pl.x, pl.y - 4, 0.6, 0, rad * 0.6, 0); }
    addFx(FX_RING, pl.x, pl.y - 4, 0.3, 0, rad, 1);
    addFx(FX_SHOCK, pl.x, pl.y - 4, 0.36, 0, rad, 0, bm ? GOLD : "#fff4dc");
    var learnt = tricks(BIG);
    shower(R.sparks, pl.x, pl.y - 6, bm ? 34 : 8 + learnt * 3, bm ? 210 : 130, bm ? [GOLD, PALE, "#ffffff"] : ["#fff4dc", "#f6d98a"], 0, 0.45, 0);
    if (bm) {
      addFx(FX_LION, pl.x, pl.y, 0.7);
      addFx(FX_SHOCK, pl.x, pl.y - 4, 0.5, 0.1, rad * 0.8, 0, PALE); addFx(FX_SHOCK, pl.x, pl.y - 4, 0.64, 0.2, rad * 1.05, 0);
      sfx("bark", pl.voice * 0.6, 0.6);
    }
    pl.barkT = 0.25; pl.hop = 0.25;
    shake(bm ? 3 : 1.5 + learnt * 0.2);
    R.barkAt = R.time; sfx("bark", pl.voice, 0.9);
    // everybody with you who is a dog barks too (the cats do not). It adds nothing to the shoo: it is company.
    // The big ones can be heard under yours: Braxton's bark is very low.
    for (var i = 0; i < R.comps.length; i++) {
      var c = R.comps[i];
      if (c.cat || c.hidden || c.busy) continue;
      c.barkT = 0.28; c.hop = 0.22;
      if (c.big) sfx("bark", c.voice, 0.7);
    }
  }

  function addPower(id, owner, mult, name) {
    if (!POW[id]) return null;
    var slot = 0;
    for (var i = 0; i < R.powers.length; i++) if (R.powers[i].id === id) slot++;
    var p = { id: id, lvl: 1, mult: mult || 1, base: mult || 1, pw: 0, rg: 0, sp: 0, lo: 0, dp: 0, ct: 0, sz: 0, o: owner, name: name || id, pid: R.powers.length % 16, slot: slot, cd: 0, ang: rnd() * TAU, wave: 0, bt: 0, show: 0, charge: false };
    p.cd = POW[id].cd ? 0.6 + R.powers.length * 0.35 : 0;
    if (POW[id].init) POW[id].init(p);
    R.powers.push(p);
    return p;
  }

  function hurtPlayer() {
    var pl = R.pl;
    if (pl.inv > 0 || R.falling || R.cleared) return;
    var ps = R.powers;
    for (var i = 0; i < ps.length; i++) {
      var p = ps[i];
      if (moveKind(p) === "shield" && p.charge) {
        var v = POW[p.id].v, push = (v.push + (v.pushL || 0)) * far(p);
        p.charge = false; p.cd = rest(p);
        if (v.stun) for (var q = queryCircle(pl.x, pl.y, push), j = 0; j < q; j++) { var st = Q[j].k.boss ? v.stun * 0.3 : v.stun; if (Q[j].stun < st) Q[j].stun = st; }
        burst(pl.x, pl.y, push, (v.dmg + v.dmgL) * p.mult, v.kb);
        addFx(FX_RING, pl.x, pl.y - 4, 0.3, 0, push, 0);
        addFx(FX_CIRC, pl.x, pl.y - 4, 0.45, 0, push, 0, v.col);
        pl.inv = R.safe; shake(1.5);
        sfx("pop", 0.7, 0.8);
        addText("blocked", pl.x, pl.y - 24, v.col);
        return;
      }
    }
    if (R.blanket) {
      R.blanket--;
      pl.inv = R.safe; shake(1.5);
      burst(pl.x, pl.y, 36, 0, 220);
      sfx("pop", 0.6, 0.8);
      addText(R.blanket ? "a blanket took it. " + R.blanket + " left." : "the blanket took it", pl.x, pl.y - 24, TB.COL.cream);
      return;
    }
    if (R.coat > 0) {
      // the coat takes it
      R.coat--;
      pl.inv = R.safe; shake(1.5);
      burst(pl.x, pl.y, 36, 0, 220);
      sfx("pop", 0.6, 0.8);
      addText(R.coat ? "the coat took it" : "the coat took it. That was the last.", pl.x, pl.y - 24, TB.COL.cream);
      return;
    }
    if (R.armor > 0) {
      // a plate of armor takes a whole bump, however hard, and is gone until the next big dream is shooed
      R.armor--; R.armorT = 0.5;
      pl.inv = R.safe; shake(2);
      burst(pl.x, pl.y, 36, 0, 220);
      sfx("clank", 1, 1);
      addText("armor!", pl.x, pl.y - 24, "#c9d6ea");
      shower(R.sparks, pl.x, pl.y - 8, 10, 90, ["#c9d6ea", "#ffffff", "#8a97b4"], 60, 0.5, 200);
      return;
    }
    R.hp -= R.bump || 2; R.hits++;
    pl.inv = R.safe; pl.hurtT = 0.35; R.redFlash = 0.25;
    shake(3.5);
    sfx("hurt", 1, 1);
    burst(pl.x, pl.y, 36, 0, 220);
    if (R.hp <= 0 && R.khata) {
      // the khata: once a dream, you get back up
      R.khata = false; R.khataUsed = true;
      upAgain(gearAt("khata", wearing("khata")).hp, "the khata holds");
      return;
    }
    if (R.hp <= 0 && R.ease && R.ease.wind && R.wind !== R.floor) {
      // a Story game: once on each floor, with every heart
      R.wind = R.floor;
      upAgain(R.maxHp, "up you get");
      return;
    }
    if (R.hp <= 0) { R.hp = 0; startFall(); }
  }

  function upAgain(hp, says) {
    var pl = R.pl;
    R.hp = Math.min(R.maxHp, hp); R.healPulse = 0.8;
    pl.inv = R.ease ? R.ease.up : 2.5;
    burst(pl.x, pl.y, 76, 30, 320);
    clearShots(pl.x, pl.y - 4, 84);
    addFx(FX_RING, pl.x, pl.y - 4, 0.4, 0, 76, 1);
    addFx(FX_CIRC, pl.x, pl.y - 6, 0.6, 0, 34, 0, "#f2c040");
    addText(says, pl.x, pl.y - 26, TB.COL.gold);
    sfx("heart", 0.9, 1);
  }

  // ---------------------------------------------------------------- the run
  var FR_LINES = [
    "Bark first. Explain later.",
    "Steady, mon ami. It is only a dream. A loud one.",
    "I do not care for balloons. Say so on my behalf.",
    "A lookout looks out. Down here, one looks around.",
    "Courage is like lunch. Keep some for later.",
  ];
  var FR_VET = [
    "The waiting room. I never liked it either. Courage.",
    "They will say it does not hurt. Bark anyway.",
    "Nobody has ever needed a cone. I maintain this.",
  ];
  // Festival night (theme floors 11 to 14). The script has these under francois.fireworks.
  var FR_FIREWORKS = [
    "Fireworks. I am not hiding. I am leading from behind you.",
    "Somebody else's party. They have no idea how loud they are. We shall let them know.",
  ];
  function isFest(n) { var t = themeFloor(n); return t >= 11 && t <= 14; }
  function frFireworks() {
    var l = TB.game && TB.game.S ? TB.game.S("francois.fireworks", FR_FIREWORKS) : FR_FIREWORKS;
    if (typeof l === "string") return l;
    return TB.pick(l && l.length ? l : FR_FIREWORKS);
  }
  // what François says on an ordinary floor: the band's own lines where there is a band. Festival night has only
  // two, so after its first floor he mixes them with his usual ones.
  function frLine(n) {
    if (isVet(n)) return TB.pick(FR_VET);
    if (isFest(n) && (themeFloor(n) === 11 || rnd() < 0.5)) return frFireworks();
    return TB.pick(FR_LINES);
  }
  var FR_BOSS = {
    boss_balloon: "That one. That is the one I told you about. Loudly, now.",
    boss_vacuum: "It eats crumbs for a living. Do not let it tell you otherwise.",
    boss_storm: "Thunder. I would rather it didn't. Stay close to me.",
    boss_cone: "The Cone. Chin up, mon ami. It cannot get us all.",
  };

  // ---- the caves have a bottom (floor 20), and a way to start part of the way down
  var BOTTOM = 20;
  // Checkpoints: [start floor, the boss that opens it, level-up picks handed over before the first wave].
  // The picks come from playing it: bots that walked down from floor 1 (a few hundred dreams, four different
  // packs) stood on floor 6 at level 9, on floor 11 at level 14 and on floor 16 between level 17 and 18. That
  // is 8, 13 and a little over 16 picks. A checkpoint gives 7, 12 and 16, about one fewer: the short cut should
  // always cost a little. (Any change to quotas, to capMax or to what the Jitters are worth moves these.)
  var CHECKPOINTS = [
    [1, null, 0],
    [6, "boss_balloon", 7],
    [11, "boss_vacuum", 12],
    [16, "boss_storm", 16],
  ];
  function scr(path, fallback) { return TB.game && TB.game.S ? TB.game.S(path, fallback) : fallback; }
  function bossesQuiet() {
    var b = TB.state.delve.bosses || {}, n = 0;
    ["boss_balloon", "boss_vacuum", "boss_storm", "boss_cone"].forEach(function (k) { if (b[k] > 0) n++; });
    return n;
  }
  function braveCount() { var b = TB.state.delve.brave || {}, n = 0; for (var k in b) if (b[k]) n++; return n; }
  // The floors a dream may start from. Jampa waits on floor 5: until he is home there is no way past him.
  function startFloors() {
    var st = TB.state, b = st.delve.bosses || {}, out = [1];
    if (!(st.pack && st.pack.jampa)) return out;
    for (var i = 1; i < CHECKPOINTS.length; i++) { if (b[CHECKPOINTS[i][1]] > 0) out.push(CHECKPOINTS[i][0]); else break; }
    return out;
  }
  function startFrom(list, want) { var f = 1; for (var i = 0; i < list.length; i++) if (list[i] <= (want || 1)) f = list[i]; return f; }
  function startPicks(f) { for (var i = 0; i < CHECKPOINTS.length; i++) if (CHECKPOINTS[i][0] === f) return CHECKPOINTS[i][2]; return 0; }
  function setFrom(dir) {
    if (!R || R.phase !== "card" || ui.busy()) return;
    var l = R.froms, i = l.indexOf(R.from), j = clamp((i < 0 ? 0 : i) + dir, 0, l.length - 1);
    if (l[j] === R.from) return;
    R.from = l[j];
    TB.state.delve.from = R.from; // written to the save when the dream begins
    sfx("move", 1, 1);
  }

  // The small ones in front, then Sam, then the mastiffs (each kind in the order it was asked): the trail adds up
  // (see joinPack), and a cat put behind two big dogs would walk off a phone's screen, and the cat's move would go too.
  function bySize(defs) {
    var out = [];
    [0, 1, 2].forEach(function (size) {
      defs.forEach(function (def) { if ((!artOf(def) || def.small ? 0 : def.mid ? 1 : 2) === size) out.push(def); });
    });
    return out;
  }
  // has the player ever chosen an order: at the door or down here (delve.own), or in the valley (flags.ownOrder)?
  function ownOrder() { var st = TB.state; return !!((st.delve && st.delve.own) || (st.flags && st.flags.ownOrder)); }
  // the order these ids would walk in (for the menu at the door)
  delve.line = function (ids) { return ownOrder() ? ids.slice() : bySize(ids.map(TB.game.dogDef)).map(function (d) { return d.id; }); };
  // how far behind the one before (prev) this one walks: a mastiff needs more room, in front of him and behind,
  // and Sam a little more than the small ones
  function gapFor(c, prev) { return (c.big ? 19 : c.mid ? 12 : 8) + (c.big || !prev ? 0 : prev.big ? 7 : prev.mid && !c.mid ? 3 : 0); }
  // Room for everybody in an order of the player's own: the line is never longer than it would be by size
  // (closer together if need be), so nobody walks off a phone's screen.
  function spaceOut() {
    function total(line) { var n = 0; line.forEach(function (c, i) { n += gapFor(c, line[i - 1]); }); return n; }
    var cs = R.comps, most = total([0, 1, 2].reduce(function (o, z) { return o.concat(cs.filter(function (c) { return (c.big ? 2 : c.mid ? 1 : 0) === z; })); }, []));
    var k = Math.min(1, most / (total(cs) || 1)), at = 0;
    cs.forEach(function (c, i) { at += gapFor(c, cs[i - 1]); c.lag = Math.round(at * k); });
  }
  // Who walks behind you down here, first to last (a twin goes with his brother and is not listed). set: a new
  // order, at once, and for the next dream too.
  function packOrder(set) {
    var st = TB.state, ids = R.comps.filter(function (c) { return !c.twinOf; });
    if (!set) return ids.map(function (c) { return c.id; });
    ids.sort(function (a, b) { return set.indexOf(a.id) - set.indexOf(b.id); });
    R.comps = [];
    ids.forEach(function (c) { R.comps.push(c); if (c.twin) R.comps.push(c.twin); });
    spaceOut();
    st.delve.own = 1;
    TB.game.teamOrder(set);
    TB.store.write();
  }

  function newRun(opts) {
    var st = TB.state, party = [], seen = {};
    if (!st.delve) st.delve = { best: 0, runs: 0, gear: [], banked: 0, bosses: {}, brave: {}, deep20: {}, from: 1 };
    if (!st.delve.bosses) st.delve.bosses = {};
    if (!st.delve.brave) st.delve.brave = {};
    (opts.party || []).forEach(function (id) {
      var def = TB.game && TB.game.dogDef ? TB.game.dogDef(id) : null;
      // a twin is not asked by himself: he comes with his brother (see joinPack) and takes no place of his own
      if (def && def.twinOf && (opts.party || []).indexOf(def.twinOf) >= 0) return;
      if (def && !seen[id] && party.length < 3) { seen[id] = 1; party.push(def); }
    });
    // in the order the player chose; or if they never did, by size
    if (!ownOrder()) party = bySize(party);
    R = {
      phase: "card", onExit: opts.onExit, exited: false, committed: false, party: party,
      time: 0, tick: 0, cardT: 0, sel: 0,
      floor: 0, seed: (Math.random() * 0x7fffffff) | 0, bestBefore: st.delve.best || 0,
      map: new Uint8Array(AW * AH), tiles: new Array(AW * AH), mapCanvas: null, props: [],
      pl: null, comps: [], powers: [],
      en: [], free: [], picks: [], pickFree: [], fx: [], fxFree: [], haz: [], hazFree: [], shots: [], shotFree: [],
      zones: [], texts: [], dl: [],
      s: {}, up: { bark: 0, paws: 0, nose: 0, heart: 0, lucky: 0, echo: 0, breath: 0, still: 0, rally: 0, quick: 0, wide: 0, twice: 0, startle: 0 }, bigCdMax: 3.5, bigEcho: null,
      boon: {}, bm: { little: false, big: false }, bp: { little: 0, big: 0 }, sparks: [], cardSparks: [], cardOut: null, mast: null, mastQ: [], promise: 0,
      hp: 10, maxHp: 10, armor: 0, maxArmor: 0, armorT: 0, xp: 0, level: 1, xpNeed: xpNeed(1), pendingLevels: 0,
      biscuits: 0, items: [], gearGot: [], rescued: null, treats: 0, triumph: false,
      boost: { cheese: 0, tea: 0, bone: 0 }, blanket: 0, goodCd: 6,
      kills: 0, quota: 0, shooed: 0, hits: 0, cleared: false, boss: null,
      stairs: null, chest: null, jar: null, jampa: null,
      cam: { x: 0, y: 0 }, shake: 0, redFlash: 0, fade: 0, fadeOut: 0, banner: null, quip: null,
      pullX: 0, pullY: 0, hurtQ: false, falling: 0, bigCd: 0,
      popAt: -1, barkAt: -1, tickAt: -1, thunderAt: -1, combo: 0, comboT: 0, biscPulse: 0, healPulse: 0, waveFlash: 0,
      sp: { t: 0, next: 0, wave: 0, waves: 0, interval: 1, cap: 20, group: 2, waveEvery: 9, waveSize: 6 },
      hpMult: 1, bossMult: 1, spdMult: 1, fleeDist: 220,
      cards: null, cardLock: 0, cardHeld: null, end: null, onStairs: false, hint: 0,
      gear: { toy: null, toyT: 0, wear: null, wearT: 0, charm: null, charmT: 0, collar: null, collarT: 0 }, coat: 0, khata: false, khataUsed: false, beans: 0,
      // a Story game: what makes it easier (TB.mode.EASE), or null. wind: the floor the pup last got back up on
      ease: TB.mode.story(st) ? TB.mode.EASE.cave : null, safe: TUNE.safe, wind: 0,
      from: 1, froms: [1], grant: 0, gearTold: false, bossesDown: [], firstCone: false,
      hearts: { got: [], gold: [], full: [], fr: false },   // floor 20 and deeper: see deepHearts
    };
    if (R.ease) R.safe = R.ease.safe;
    R.froms = startFloors();
    R.from = startFrom(R.froms, st.delve.from);
    R.cardHeld = heldDirs();
    recalc();
    R.hp = R.maxHp;
    // you are yourself, or (once the caves are done) anybody in the pack: st.delve.as, chosen with the team
    var as = playingAs(), being = as || st.as, bd = being && TB.game && TB.game.dogDef ? TB.game.dogDef(being) : null;
    R.asId = as || "";
    R.pl = makeDog(bd ? bd : { id: "you", name: st.name || "Pup", coat: st.coat, markings: TB.playerMarkings ? TB.playerMarkings() : st.markings, voice: 1 }, PW / 2, PH / 2);
    R.pl.id = "you"; R.pl.spins = false;
    if (!as && st.as) { var mine = TB.look.mine(st); R.pl.img = TB.friendImage(st.as, mine.tint, mine.neck) || null; R.pl.hat = mine.hat; }   // (in the coat they chose)
    if (!as) { R.pl.name = st.name || "Pup"; if (bd) { var own = {}; for (var dk in bd) own[dk] = bd[dk]; own.name = R.pl.name; R.pl.def = own; } }
    addPower("bark", R.pl, 1, "Bark");
    if (as) addEcho(bd);
    party.forEach(function (def) { if (def.id !== as && def.id !== (bd && as && bd.twinOf)) joinPack(def); });
    // a gold heart (five hearts, up in the valley): the first step of their move is learnt already. Not for whoever turns up later
    R.comps.concat(R.echoes || []).forEach(function (c) { var p = c.power; if (p && TB.game && TB.game.gold && TB.game.gold(c.id)) { p.lvl = 2; p.pw += WAYS.power.by; setMult(p); } });
    wearGear();
    resolveArt();
  }

  // Cave gear: a piece for each slot, as it is on just now. Asked again when the dream begins (it can be changed
  // from the card before it) and when a chest has made something better in the middle of one.
  function wearGear() {
    var G = TB.game, D = TB.data, g = R.gear, coatWas = wearing("coat");
    if (!G || !G.gearWorn || !D || !D.gear) return;
    D.gearSlotIds.forEach(function (slot) { var id = G.gearWorn(slot); g[slot] = id; g[slot + "T"] = id ? G.gearTier(id) : 0; });
    var i, has = null;
    for (i = R.powers.length - 1; i >= 0; i--) if (R.powers[i].gear) { if (g.toy && R.powers[i].id === "g_" + g.toy) has = R.powers[i]; else R.powers.splice(i, 1); }
    if (g.toy && POW["g_" + g.toy]) {
      if (!has) { has = addPower("g_" + g.toy, R.pl, 1, D.gear[g.toy].power || D.gear[g.toy].name); has.gear = true; }
      has.lvl = g.toyT;
    }
    R.coat = Math.max(0, wearing("coat") ? R.coat + wearing("coat") - coatWas : 0);   // (a better coat is one bump more, at once)
    R.khata = !!wearing("khata") && !R.khataUsed;
    if (R.s) recalc();
  }

  // who the player is being, down here: an id, or null for themselves
  function playingAs() {
    return TB.look && TB.look.goAs ? TB.look.goAs(TB.state) : null;
  }
  // Whoever you are being brings their own move. Many moves fling, bury or pose whoever makes them, and nothing
  // may do that to the player: so the move belongs to an echo, who stands exactly where you stand, unseen, and
  // is only there (thinly) while the move is under way. An echo is nobody: not in the trail, the party or the cards.
  function addEcho(def) {
    var c = makeDog(def, R.pl.x, R.pl.y), P = POW[def.power] ? def.power : null;
    c.echo = true; c.name = "You";
    R.echoes = [c];
    if (def.id === "francois") c.power = addPower("f_dance", c, 1, "The Tibbie Dance");
    else if (def.twin || def.twinOf) {
      // the brothers: whichever one you are, the other is there for the move
      var b = makeDog(TB.game.dogDef(def.twin || def.twinOf), R.pl.x, R.pl.y), lead = TB.game.dogDef(def.twinOf || def.id);
      b.echo = true; b.twinOf = c; c.twin = b; R.echoes.push(b);
      c.power = addPower(lead.power, c, 1, lead.powerName);
    } else c.power = addPower(P || "ring", c, 1, def.powerName || "Bark");
  }
  function updateEchoes(dt) {
    var es = R.echoes, pl = R.pl;
    for (var i = 0; es && i < es.length; i++) {
      var c = es[i];
      c.t += dt;
      if (c.barkT > 0) { c.barkT -= dt; if (!c.busy && pl.barkT < c.barkT) pl.barkT = Math.min(0.18, c.barkT); }
      if (c.spin > 0) c.spin -= dt;
      if (c.hop > 0) { c.hop -= dt; if (c.hop <= 0) { c.hopD = 0; c.hopH = 0; } }
      if (c.poseT > 0) { c.poseT -= dt; if (c.poseT <= 0) c.state = ""; }
      if (!c.busy) { c.x = pl.x; c.y = pl.y; c.dir = pl.dir; c.moving = pl.moving; c.hidden = false; }
    }
  }

  function joinPack(def) {
    var pl = R.pl, c = makeDog(def, pl.x - 10 - R.comps.length * 8, pl.y);
    // how far back along the trail this one walks
    var prev = R.comps[R.comps.length - 1];
    c.lag = (prev ? prev.lag : 0) + gapFor(c, prev);
    R.comps.push(c);
    if (ownOrder()) spaceOut();
    if (def.id === "francois") c.power = addPower("f_dance", c, 1, "The Tibbie Dance");
    else if (!def.twinOf) c.power = addPower(POW[def.power] ? def.power : "ring", c, 1, def.powerName || "Bark");
    // Leo never comes down without his brother: a second body one step behind him on the trail, with no
    // move of his own (the one move, Two of Them, uses them both: see POW.f_twins)
    var bro = def.twin && TB.game && TB.game.dogDef ? TB.game.dogDef(def.twin) : null;
    if (bro) { var b = joinPack(bro); b.twinOf = c; c.twin = b; }
    return c;
  }

  function recycle(list, pool) { for (var i = 0; i < list.length; i++) pool.push(list[i]); list.length = 0; }

  function startFloor(n) {
    var st = TB.state, boss = isBoss(n), S = R.sp, pl = R.pl, i;
    R.floor = n; R.nursed = 0; R.floorT0 = R.time || 0; R.tire = 1;
    if (n > (st.delve.best || 0)) { st.delve.best = n; TB.store.write(); }
    R.hpMult = hpMult(n) * (boss ? 0.55 : 1); // a boss's hangers-on are flimsier
    // speed climbs over floors 1 to 5, holds from there to the bottom, and climbs again, a step at a time, past it
    R.spdMult = TUNE.spd * Math.min(TUNE.spdMax, 1 + TUNE.spdF * (Math.min(n, 5) - 1));
    var step = stepOf(n), LP = TUNE.loop;
    if (step > 0) R.spdMult = Math.min(TUNE.spd * LP.spdMax, R.spdMult + TUNE.spd * LP.spd * step);
    if (n >= TUNE.deep.from) R.spdMult = Math.min(TUNE.spd * LP.spdMax, R.spdMult * TUNE.deep.spd);
    R.grit = step > 0 ? 1 + LP.grit * step : 1;
    R.bump = step < 0 ? 2 : LP.hurt[Math.min(step, LP.hurt.length - 1)];
    R.bossMult = n > 20 ? TUNE.bossUp * Math.pow(hpMult(n) / TUNE.loopBase / hpMult(20), 0.7) : 1;   // (they grow more gently: a long fight is not a better one)
    var cost = R.bump, E = R.ease;
    if (E) {
      R.bump = Math.max(1, cost - E.hurt);
      R.spdMult *= E.spd; R.hpMult *= E.hp; R.bossMult *= E.boss;
    }
    buildPool(n);
    resolveArt();
    buildMap();
    if (n > BOTTOM && !R.toldPace) { R.toldPace = true; TB.toast("The Jitters get faster and faster from here. Get faster too, if you can!", "items/paw", 6); }
    recycle(R.en, R.free); recycle(R.picks, R.pickFree); recycle(R.fx, R.fxFree); recycle(R.haz, R.hazFree); recycle(R.shots, R.shotFree);
    buildGrid(); // nothing stale left to find
    R.zones.length = 0; R.texts.length = 0;
    R.kills = 0; R.quota = E ? Math.round(quotaFor(n) * E.quota) : quotaFor(n); R.cleared = false; R.boss = null;
    R.stairs = null; R.chest = null; R.jar = null; R.jampa = null; R.onStairs = false;
    R.pullX = 0; R.pullY = 0; R.hurtQ = false;
    if (n % 5 === 1) R.coat = wearing("coat");   // (good as new after each boss)
    pl.x = PW / 2; pl.y = PH / 2 + 8; pl.kx = 0; pl.ky = 0; pl.dir = "down"; pl.state = ""; pl.inv = 1.5;
    trailReset(pl.x, pl.y);
    for (i = 0; R.echoes && i < R.echoes.length; i++) { R.echoes[i].busy = null; R.echoes[i].hidden = false; R.echoes[i].state = ""; }
    for (i = 0; i < R.comps.length; i++) {
      var c = R.comps[i];
      c.busy = null; c.hidden = false; c.state = ""; c.x = pl.x - Math.min(c.lag || (i + 1) * 8, 40) * 1.6; c.y = pl.y; c.dir = "right";
    }
    for (i = 0; i < R.powers.length; i++) { var p = R.powers[i]; p.wave = 0; p.bt = 0; p.show = 0; p.suns = null; }
    S.t = 0; S.next = 0.3; S.seen = 0; S.still = 0; S.full = 0;
    if (boss) {
      S.interval = Math.max(1.2, 2.6 - 0.04 * n); S.cap = 8 + Math.min(30, n); S.group = 2; S.waveSize = 0; S.wave = 99; S.waveEvery = 99;
      var b = spawnEnemy(bossKind(n), PW / 2, PH / 2 - Math.min(84, Math.max(52, view.h * 0.3)));
      if (b) { b.spawnT = 1.6; R.boss = b; }
    } else {
      S.interval = Math.max(TUNE.intMin, TUNE.intA - TUNE.intB * n);
      S.cap = Math.min(TUNE.capMax, TUNE.capA + TUNE.capB * n);
      S.group = 2 + Math.min(3, n / 3);
      S.waveEvery = TUNE.waveEvery; S.wave = 2.5; S.waves = 0;
      S.waveSize = Math.round(TUNE.waveA + TUNE.waveB * n);
      if (early(n)) { S.waveSize = Math.round(S.waveSize * TUNE.early.wave); S.interval *= TUNE.early.slow; S.full = S.cap; S.cap = Math.round(S.cap * TUNE.early.cap); }
      if (step >= 0) {
        S.waveSize = Math.round(TUNE.waveA + TUNE.waveB * (LP.wave + LP.waveK * step));
        S.cap = Math.min(LP.capMax, LP.cap + LP.capK * step);
      }
      if (n >= TUNE.deep.from) {
        S.waveSize += TUNE.deep.wave; S.waveEvery = TUNE.deep.every;
        S.cap = Math.min(LP.capMax, S.cap + TUNE.deep.cap);
      }
    }
    if (E) {
      S.interval *= E.wait;
      S.cap = Math.max(4, Math.round(S.cap * E.crowd)); S.full = Math.round(S.full * E.crowd); S.waveSize = Math.round(S.waveSize * E.crowd);
    }
    snapCam();
    // the first few dreams with a piece of gear say that it looks after itself
    if (!R.gearTold && R.gear && TB.data && TB.data.gear) { // on the floor the dream starts from, whichever that is
      R.gearTold = true;
      var seenG = st.delve.seen || (st.delve.seen = {});
      TB.data.gearSlotIds.forEach(function (slot) {
        var gid = R.gear[slot];
        if (!gid || seenG["gear_" + gid]) return;
        seenG["gear_" + gid] = 1;
        TB.toast(TB.game.gearName(gid) + ". " + TB.data.gear[gid].tell(R.gear[slot + "T"]) + " It works by itself.", TB.data.gear[gid].icon, 6);
      });
    }
    var t = themeFloor(n);
    // the banner: how far down this is, the name of a new band of the caves, and what there is to do
    var usual = "Shoo " + R.quota + " Jitters" + (n <= 2 ? " to open the stairs" : "");
    var band = t === 11 ? "Festival night" : t === 16 ? "The Waiting Room" : "";
    R.banner = {
      title: n > BOTTOM ? "Floor " + n : n === BOTTOM ? "Floor " + n + ", the bottom" : "Floor " + n + " of " + BOTTOM,
      sub: boss ? KINDS[bossKind(n)].name + BOSS_AGAIN[Math.min(round(n), BOSS_AGAIN.length - 1)] : n === BOTTOM + 1 ? "The dream comes round again"
        : step > 0 && n % 5 === 1 ? (cost > LP.hurt[Math.min(step, LP.hurt.length) - 1] ? "Harder again. A bump costs more now" : "Harder again") : band ? band + ". " + usual : usual,
      t: 0,
    };
    R.quip = null;
    quipFor(n);
    hold();
    music(floorTune(n, boss));
    if (boss) sfx("boss", 1, 0.8); else if (n > 1) sfx("stairs", 1, 0.8);
    R.fade = 1; R.fadeOut = 0;
  }

  // now and then somebody in the pack has something to say
  function quipFor(n) {
    var cs = R.comps, boss = isBoss(n);
    if (!cs.length) return;
    var fr = null, i;
    for (i = 0; i < cs.length; i++) if (cs[i].id === "francois") fr = cs[i];
    if (fr && (boss || themeFloor(n) === 16 || themeFloor(n) === 11 || rnd() < 0.3)) {
      R.quip = { who: fr.name, text: boss ? FR_BOSS[bossKind(n)] : frLine(n), t: 0 };
      return;
    }
    if (!boss && n > 1 && rnd() > 0.45) return;
    var c = TB.pick(cs), lines = c.def.lines && c.def.lines.cave;
    // a friend's lines are in the script (friends.<id>.cave). A cat's are told, not spoken, under the cat's name.
    if (!lines && c.def.friend && TB.game && TB.game.S) lines = TB.game.S("friends." + c.id + ".cave", null);
    if (typeof lines === "string") lines = [lines];
    if (c === fr) R.quip = { who: fr.name, text: frLine(n), t: 0 };
    else if (lines && lines.length) R.quip = { who: c.name, text: TB.pick(lines), t: 0 };
  }

  function snapCam() {
    var pl = R.pl, c = R.cam;
    c.x = view.w >= PW ? (PW - view.w) / 2 : clamp(pl.x - view.w / 2, 0, PW - view.w);
    c.y = view.h >= PH ? (PH - view.h) / 2 : clamp(pl.y - 8 - view.h / 2, 0, PH - view.h);
  }
  function updateCam(dt) {
    var pl = R.pl, c = R.cam, k = Math.min(1, dt * 9);
    var tx = view.w >= PW ? (PW - view.w) / 2 : clamp(pl.x - view.w / 2, 0, PW - view.w);
    var ty = view.h >= PH ? (PH - view.h) / 2 : clamp(pl.y - 8 - view.h / 2, 0, PH - view.h);
    c.x += (tx - c.x) * k; c.y += (ty - c.y) * k;
    R.fleeDist = Math.max(view.w, view.h) * 0.5 + 60;
  }

  // Floor 20 or a deeper one has gone quiet: everybody who is here for it gets one heart for that, once in a game
  // (deeds.js). Kept at once, whatever becomes of the rest of the dream. Told only when somebody gains.
  function deepHearts() {
    var G = TB.game, H = R.hearts, all = R.comps.concat(R.echoes || []).map(function (c) { return c.id; }).filter(Boolean), n;
    if (!G || !G.deepHearts) return;
    if (all.indexOf("francois") >= 0) H.fr = true;   // (he has no hearts to fill: a kind line on the last card)
    n = G.deepHearts(all);
    ["got", "gold", "full"].forEach(function (k) { H[k] = H[k].concat(n[k]); });
    if (n.got.length || n.full.length) TB.store.write();
    if (!n.got.length) return;
    TB.toast(G.deepSay("quiet", n.got, R.floor) + (n.gold.length ? " " + G.deepSay("quiet_gold", n.gold) : ""), n.gold.length ? G.goldKey() : "items/heart", 6);
    sfx(n.gold.length ? "levelup" : "heart", 1, 1);
  }

  // the floor goes quiet: what is left loses its nerve, and the way down appears
  function clearFloor() {
    var en = R.en, pl = R.pl, i;
    if (R.cleared) return;
    R.cleared = true;
    if (R.floor >= 20) deepHearts();
    for (i = 0; i < en.length; i++) {
      var e = en[i];
      if (e.dead) continue;
      e.dead = true;
      if (e.k.fw) fwBurst(e.x, e.y - e.z - (e.k.h >> 1), e.k.fw - 1, 0.45 + rnd() * 0.25);
      else addFx(FX_POP, e.x, e.y - e.z - (e.k.hover || 0), 0.3 + rnd() * 0.2);
      if (!e.k.boss) dropPick(0, e.x, e.y, e.xp);
      if (e.carry) dropPick(1, e.x, e.y, e.carry);
    }
    recycle(R.haz, R.hazFree); recycle(R.shots, R.shotFree);
    magnetAll();
    shake(2.5);
    sfx("stairs", 1.2, 0.9);
    var t = themeFloor(R.floor), reach = clamp(Math.min(view.w, view.h) * 0.3, 40, 72);
    freeSpot(pl.x, pl.y, reach);
    var sx = (tmpX >> 4) * T + 8, sy = ((tmpY - 1) >> 4) * T + 15; // the tile the free spot stands on, counted as solidAt counts it
    if (t === 20) R.jar = { dk: 3, x: sx, y: sy, open: false, t: 0 };
    else R.stairs = { x: sx, y: sy, t: 0 };
    for (i = 0; i < 12; i++) { freeSpot(pl.x, pl.y, reach * 0.8); if (TB.dist(tmpX, tmpY, sx, sy) > 30) break; }
    R.chest = { dk: 4, x: tmpX, y: tmpY, open: false, t: 0 };
    R.banner = { title: isBoss(R.floor) ? "Shooed!" : "All quiet", sub: t === 20 ? "Somebody left a jar out." : "The stairs are open.", t: 0, small: true };
    pl.inv = Math.max(pl.inv, 1);
    // said once, the first time a floor goes quiet
    var fl = TB.state && TB.state.flags;
    if (fl && !fl.caveRun) { fl.caveRun = 1; TB.toast(input.touch ? "It is quiet now, so you can run. Drag a little further." : "It is quiet now, so you can run. Hold Shift.", "ui/i_paw", 5); }
    // The deeper the floor, the more courage there is in having quietened it: a share of a level that grows with
    // depth (a quarter of one on floor 6, most of one at the bottom, two by floor 50). A level costs more and
    // more, and without this the cards would come slower the further down a pack went.
    if (R.floor >= 6) { R.xp += R.s.xp * R.xpNeed * Math.min(TUNE.deepXpMax, TUNE.deepXp * R.floor); gainXp(0); }
    // a breath on the quiet floor: one heart comes back, the same on every floor
    var rest = R.ease ? R.ease.rest : TUNE.rest;
    if (rest && heal(rest)) { addFx(FX_SPR, pl.x, pl.y - 18, 0.7, 0, 0, -14, "ui/i_heart"); sfx("heart", 1, 0.8); }
    if (isBoss(R.floor)) music(floorTune(R.floor));
  }

  function bossDown(e) {
    var i, st = TB.state;
    R.boss = null;
    for (i = 0; i < 7; i++) addFx(FX_POP, e.x + rr(-22, 22), e.y - rr(0, e.k.h * 0.8), 0.3 + i * 0.07, 0, 0, 2);
    for (i = 0; i < 10; i++) dropPick(0, e.x + rr(-14, 14), e.y + rr(-10, 10), Math.ceil(e.xp / 10));
    for (i = 0; i < 4; i++) dropPick(1, e.x + rr(-14, 14), e.y + rr(-10, 10), 1 + ((R.floor / 10) | 0));
    shake(6);
    sfx("boss", 1.4, 1);
    if (R.armor < R.maxArmor) { R.armor = R.maxArmor; R.armorT = 0.5; addText("armor mended", R.pl.x, R.pl.y - 34, "#c9d6ea"); }
    var x = e.x, y = e.y, kind = e.kind;
    // An old dream is quiet, and stays quiet: this is kept at once, whatever becomes of the rest of the run.
    var D = st.delve, tally = D.bosses || (D.bosses = {}), first = !(tally[kind] > 0);
    tally[kind] = (tally[kind] || 0) + 1;
    R.bossesDown.push(kind);
    if (kind === "boss_cone") {
      // a brave sticker for everybody who was there
      var brave = D.brave || (D.brave = {});
      brave.you = 1;
      for (i = 0; i < R.comps.length; i++) if (R.comps[i].id) brave[R.comps[i].id] = 1;
      for (i = 0; R.echoes && i < R.echoes.length; i++) brave[R.echoes[i].id] = 1;
      if (first) R.firstCone = true;
    }
    TB.store.write();
    clearFloor();
    if (first && R.banner) {
      // the first time each one goes, the banner counts them off
      var quiet = bossesQuiet(), jarLine = R.banner.sub;
      var COUNT = ["One old dream quiet. Three to go.", "Two quiet. Two to go.", "Three quiet. One to go.", jarLine];
      var told = scr("story.boss_quiet." + (quiet - 1), COUNT[quiet - 1]);
      // the way on from the bottom opens after the jar (see doorDown), so The Cone's line must go on pointing at it
      R.banner.sub = kind === "boss_cone" && quiet < 4 ? jarLine : typeof told === "string" && told ? told : jarLine;
      R.banner.small = false;
      // and the way down is shorter from now on (once Jampa is home: see startFloors)
      for (i = 1; i < CHECKPOINTS.length; i++) {
        if (CHECKPOINTS[i][1] === kind) TB.toast((st.pack && st.pack.jampa ? "If you like, your next dream can start on floor " + CHECKPOINTS[i][0] + ". Pick it on the card before you go down." : "Once Jampa is home, you can choose to start on floor " + CHECKPOINTS[i][0] + "."), "ui/i_paw", 5);
      }
    }
    for (i = 0; i < R.comps.length; i++) { R.comps[i].hop = 0.35; if (!R.comps[i].busy) pose(R.comps[i], "happy", 1.2); }
    // a long way down, somebody from home who was not asked along has come anyway: after every
    // tenth floor (after The Cone it is on the way on: see askStairs)
    if (R.floor % 10 === 0 && kind !== "boss_cone") helperArrives(x, y);
    // somebody has been sitting down here with the bad dreams (the first time only: after that he is up at the door)
    if (kind === "boss_balloon" && first && !st.pack.jampa && TB.game && TB.game.dogDef) {
      var def = TB.game.dogDef("jampa");
      if (def) {
        freeSpot(x, y, 26);
        R.jampa = { dk: 5, def: def, x: tmpX, y: tmpY, t: 0, img: TB.coatImage(def.coat, def.markings), talking: false };
      }
    }
  }

  // already in the bag at home, or picked up earlier in this dream
  function holding(id) { return (TB.inv && TB.inv.count && TB.inv.count(id) > 0) || R.items.indexOf(id) >= 0; }

  // A chest holds one good thing, and which one is up to you: three cards, one pick, and seldom the same three.
  // FINDS is everything there can be in one. Cave gear to keep is in every boss chest and a plain one in three, and
  // now and then there are two pieces to choose between. Things people in the valley have asked for come on top.
  // then: what happens once it is picked (going down the stairs, when the chest was left till then).
  var CHEST = {
    gearP: 1 / 3,
    // odds of a Good, Great, Super and Golden piece, for floors 1 to 10, 11 to 20, 21 to 30, 31 to 40 and on. worth: in points (D.gearNeed)
    plain: [[92, 8, 0, 0], [74, 24, 2, 0], [55, 38, 7, 0], [40, 45, 14, 1], [28, 47, 22, 3]],
    boss: [[70, 30, 0, 0], [40, 54, 6, 0], [15, 67, 17, 1], [0, 65, 31, 4], [0, 50, 42, 8]],
    worth: [0, 1, 5, 25, 125],
    two: 0.3,                                // and how often a chest with gear in it has two pieces
    mine: 0.5,                               // how often it is a piece you have on
    hearts: [0.5, 0.85],                     // 1 heart, 2 hearts, and above that 3
  };
  delve.chest = CHEST;
  function rollWorth(boss) {
    var w = (boss ? CHEST.boss : CHEST.plain)[Math.min(4, ((R.floor - 1) / 10) | 0)], t = 0, i, r;
    for (i = 0; i < 4; i++) t += w[i];
    r = rnd() * t;
    for (i = 0; i < 4; i++) { r -= w[i]; if (r <= 0 && w[i]) return i + 1; }
    return 1;
  }
  function gearCard(boss, not) {
    var G = TB.game, D = TB.data, GD = D.gear;
    var on = D.gearSlotIds.map(function (sl) { return G.gearWorn(sl); }).filter(function (id) { return id && id !== not; });
    var id = on.length && rnd() < CHEST.mine ? TB.pick(on) : TB.pick(D.gearIds.filter(function (g) { return g !== not; }));
    var rar = rollWorth(boss), pts = CHEST.worth[rar], was = G.gearTier(id), have = G.gearPts(id) + pts, now = D.gearLevel(have), worn = G.gearWorn(GD[id].slot) === id;
    return { kind: "c_gear", id: id, pts: pts, title: GD[id].name, sub: D.gearSlots[GD[id].slot] + ". " + (worn ? "You have it on." : G.gearWorn(GD[id].slot) ? "For your Bag." : "Goes on now."), icon: GD[id].icon, rar: rar,
      desc: GD[id].tell(now),
      gain: [!was ? "New! Level " + now : now > was ? "Level " + was + " > " + now : G.gearProgress(id, have)] };
  }
  // w: how likely (0: not just now). card: what it says. take: what it does.
  // Two kinds of heart card, and the words never mix them up: NEW hearts (you can have more of them, for the whole
  // dream) and hearts that are FILLED (ones you had and lost). The number is always what you really get.
  function hearts(n) { return n === 0.5 ? "half a heart" : num(n) + (n === 1 ? " heart" : " hearts"); }
  function newHearts(n) { return n === 0.5 ? "Half a new heart" : "+" + num(n) + (n === 1 ? " new heart" : " new hearts"); }
  function fills(n) { return "Fills " + hearts(n); }
  function moreHearts(a, b) { return "You go from " + num(a) + " hearts to " + num(b) + ". " + (b - a > 1 ? "They last" : "It lasts") + " this whole dream."; }
  var FINDS = {
    heart: { w: function (miss) { return miss > 0 ? 1.6 + miss * 0.2 : 0; },
      card: function (miss) {
        var r = rnd(), n = Math.min(r < CHEST.hearts[0] ? 1 : r < CHEST.hearts[1] ? 2 : 3, miss / 2);   // (never more than you have lost)
        return { n: n, title: "Heart Refill", desc: n === miss / 2 ? "Fills up all the hearts you lost." : "Fills up hearts you lost.", icon: "items/heart", rar: n >= 2 ? Math.floor(n) : 0, gain: [fills(n)] };
      }, take: function (c) { heal(c.n * 2); } },
    bisc: { w: function () { return 1.8; },
      card: function (miss, boss) { var b = Math.round((10 + 90 * Math.pow(rnd(), 3)) * (boss ? 2 : 1) * R.s.bisc); return { n: b, title: b + " Biscuits", desc: "To take home.", icon: "items/biscuit", rar: b >= 120 ? 3 : b >= 60 ? 2 : 0, gain: ["Biscuits +" + b] }; },
      take: function (c) { R.biscuits += c.n; R.biscPulse = 0.5; addText("+" + c.n, R.pl.x, R.pl.y - 22, TB.COL.gold); } },
    cheese: { w: function () { return plenty("cheese") ? 0 : 1.5; },
      card: function () { var ch = rollCheese(); return { n: ch.secs, title: ch.name, desc: "Yum! The whole pack gets much stronger.", icon: ch.icon, rar: ch.rar, gain: ["+60% power for " + adds("cheese", ch.secs) + "s"] }; },
      take: function (c) { boostUp("cheese", c.n); } },
    tea: { w: function () { return plenty("tea") ? 0 : 1.3; },
      card: function () { return { title: "Butter Tea", desc: "Warm paws! The whole pack runs faster.", icon: "items/butter_tea", rar: 0, gain: ["+35% speed for " + adds("tea", 60) + "s"] }; },
      take: function () { boostUp("tea", 60); } },
    bone: { w: function () { return plenty("bone") ? 0 : 1.1; },
      card: function () { return { title: "A Good Bone", desc: "Every move comes round twice as fast.", icon: "items/bone", rar: 2, gain: ["Twice as fast for " + adds("bone", 20) + "s"] }; },
      take: function () { boostUp("bone", 20); } },
    blanket: { w: function () { return R.blanket < BLANKETS ? 1.3 / (1 + R.blanket) : 0; },
      card: function () { return { title: "Blanket", desc: R.blanket ? "You have " + R.blanket + ". You can carry " + BLANKETS + "." : "It keeps until you need it.", icon: "items/blanket", rar: 0, gain: ["Blocks 1 bump"] }; },
      take: function () { R.blanket = Math.min(BLANKETS, R.blanket + 1); } },
    level: { w: function () { return 0.5; },
      card: function () { return { title: "Brave Idea", desc: "Pick a level-up card right now!", icon: "items/star", rar: 2, gain: ["Courage level +1"] }; },
      take: function () { R.level++; R.xpNeed = xpNeed(R.level); R.pendingLevels++; } },
    lucky: { w: function () { return R.promise > 0 ? 0 : 0.6; },
      card: function () { return { title: "Lucky Paw", desc: "Your next 2 level-ups have only great cards.", icon: "items/paw", rar: 2, gain: ["Great or better, 2 times"] }; },
      take: function () { R.promise = 2; } },
    brave: { w: function () { return R.maxHp <= 2 * HEARTS - 4 ? 0.25 : 0; },
      card: function () { return { title: "Bigger Heart", desc: moreHearts(R.maxHp / 2, R.maxHp / 2 + 2), icon: "items/bubble_heart", rar: 3, gain: [newHearts(2)] }; },
      take: function () { R.boon.heart = (R.boon.heart || 0) + 2; recalc(); R.healPulse = 0.5; } },
    turkey: { w: function (miss) { return miss >= 5 ? 0.6 : 0; },
      card: function (miss) { return { title: "Turkey Dinner", desc: "Yum! Fills up all the hearts you lost.", icon: art2("turkey", "items/momo"), rar: 3, gain: [fills(miss / 2)] }; },
      take: function () { heal(99); } },
    stone: { w: function () { return R.floor >= 3 ? 0.5 : 0; },
      card: function () { return { title: "Moonstone", desc: "The trader works these into cave gear.", icon: "items/moonstone", rar: 2, gain: ["Moonstones +1"] }; },
      take: function () { R.items.push("moonstone"); } },
  };
  function chestCards(boss) {
    var out = [], miss = R.maxHp - R.hp, ids = Object.keys(FINDS), last = R.lastFinds || {};
    var none = !TB.data.gearIds.some(function (g) { return TB.game.gearTier(g); });
    if (boss || none || rnd() < CHEST.gearP) { out.push(gearCard(boss)); if (rnd() < CHEST.two) out.push(gearCard(boss, out[0].id)); }
    // (what was in the last chest is less likely to be in this one)
    var pool = ids.map(function (id) { return { id: id, w: FINDS[id].w(miss) * (last[id] && id !== "heart" ? 0.35 : 1) }; }), now = {};
    while (out.length < 3) {
      var t = 0, i, r;
      for (i = 0; i < pool.length; i++) t += pool[i].w;
      r = rnd() * t;
      for (i = 0; i < pool.length - 1; i++) { r -= pool[i].w; if (r <= 0 && pool[i].w > 0) break; }
      var id = pool.splice(i, 1)[0].id, c = FINDS[id].card(miss, boss);
      c.kind = "c_" + id; now[id] = 1; out.push(c);
    }
    R.lastFinds = now;
    for (var k = out.length - 1; k > 0; k--) { var j = (rnd() * (k + 1)) | 0, q = out[k]; out[k] = out[j]; out[j] = q; }   // (in no order)
    out.chest = true;
    return out;
  }
  delve.finds = FINDS;
  function takeChest(c) {
    if (c.kind !== "c_gear") { FINDS[c.kind.slice(2)].take(c); return; }
    var res = TB.game.gearAdd(c.id, c.pts), g = TB.data.gear[c.id];
    R.gearGot.push(c.id);
    if (res.on) wearGear();
    if (!res.was) TB.toast(g.name + (res.on ? " is on. You had nothing else there." : " is in your Bag. You have your " + TB.data.gear[TB.game.gearWorn(g.slot)].name.toLowerCase() + " on. You can swap them at home."), g.icon, 5);
    else if (res.now > res.was) { TB.toast(g.name + " is level " + res.now + " now! " + g.tell(res.now), g.icon, 5); sfx("levelup", 1.1, 0.8); }
    TB.store.write();
  }
  function openChest(then) {
    var c = R.chest, st = TB.state, boss = isBoss(R.floor), i;
    if (!c || c.open) { if (typeof then === "function") then(); return; }   // (true: waking up, and nothing left in it)
    c.open = true; c.t = 0;
    sfx("chest", 1, 1);
    for (i = 0; i < 5; i++) addFx(FX_SPR, c.x + rr(-8, 8), c.y - 8, 0.5 + i * 0.06, 0, rr(-24, 24), -30, "delve/pick_biscuit");
    if (boss && themeFloor(R.floor) >= 10) { R.items.push("star"); TB.toast("A fallen star, still warm.", "items/star", 3.5); }
    if (boss) R.promise = Math.max(R.promise, 1);   // (the next cards are Great at least)
    // moonstones: every boss chest holds one, and two at the bottom and below it. A plain chest now and then
    var stones = boss ? (R.floor >= 20 ? 2 : 1) : R.floor >= 3 && rnd() < 0.05 ? 1 : 0;
    if (stones) {
      for (i = 0; i < stones; i++) R.items.push("moonstone");
      TB.toast((stones > 1 ? stones + " moonstones." : "A moonstone.") + " The trader works these into cave gear.", "items/moonstone", 4);
    }
    // the first boss chest holds the dark glasses Nyima asks about, until she has them
    if (boss && !(st.pack && st.pack.nyima) && !holding("sunglasses")) {
      R.items.push("sunglasses"); TB.toast("A pair of dark glasses. Very dignified.", "items/sunglasses", 3.5);
    }
    if (boss) TB.game.findShades(1 / 8);
    var cards = chestCards(boss);
    if (then === true) {   // waking up with the chest still shut: the treasure if there is one, or the biscuits
      var keep = null;
      ["c_bisc", "c_stone", "c_gear"].forEach(function (k) { cards.forEach(function (q) { if (q.kind === k && (!keep || keep.kind !== k || q.rar > keep.rar)) keep = q; }); });
      if (keep) takeChest(keep); else gainBiscuits(10, c.x, c.y - 18);
      return;
    }
    R.chestThen = then || null;
    layCards(cards);
  }

  // Whoever is at home and was not asked along: one of them, at random, turns up after every
  // tenth floor and walks with you for the rest of this dream. François, a tibbie of the pack, or a friend.
  // Up to PARTY_MAX in all.
  var PARTY_MAX = 10;
  function helpersLeft() {
    var G = TB.game, here = {}, pool = [], i;
    if (!G || !G.cavers || !G.dogDef || R.comps.length >= PARTY_MAX) return pool;
    for (i = 0; i < R.comps.length; i++) { here[R.comps[i].id] = 1; }
    for (i = 0; R.echoes && i < R.echoes.length; i++) here[R.echoes[i].id] = 1; // (you are being them)
    G.cavers().forEach(function (id) {
      var def = G.dogDef(id);
      if (!def || here[id] || def.twinOf) return;   // (Sprinkles comes with Leo, never by himself)
      if (def.twin && R.comps.length + 2 > PARTY_MAX) return;
      pool.push(def);
    });
    return pool;
  }
  function helperArrives(x, y, quiet) {
    var pool = helpersLeft(), i;
    if (!pool.length) return null;
    var def = pool[(rnd() * pool.length) | 0];
    freeSpot(x, y, 30);
    var c = joinPack(def);
    c.x = tmpX; c.y = tmpY; c.hop = 0.35;
    if (c.twin) { c.twin.x = tmpX + 8; c.twin.y = tmpY; }
    // (their move starts at level 1, however far down they arrive: it is yours to bring on)
    R.helper = def.id;
    for (i = 0; i < 5; i++) addFx(FX_SPR, c.x + rr(-8, 8), c.y - 12, 0.7 + i * 0.08, 0, rr(-14, 14), -20, "ui/i_heart");
    sfx("heart", 1, 1);
    if (!quiet) TB.toast(def.name + " came down to find you, and is staying." + (c.power ? " A new move: " + c.power.name + "." : ""), "ui/i_paw", 5.5);
    return c;
  }
  // Begun from a checkpoint, the catching up goes in the order the way down would have gone: the cards of the floors
  // before a helper comes, then the helper (everything waits while you say hello), then the rest of the cards.
  // R.meets: how many cards are still to come when each one arrives. True while somebody is arriving.
  function meeting(dt) {
    var c, i;
    if (R.meet > 0) {
      R.meet -= dt;
      updateFx(dt);   // (the banner with it)
      for (i = 0; i < R.comps.length; i++) if (R.comps[i].hop > 0) R.comps[i].hop -= dt;
      if (R.meet < 2.1 && input.pressed("confirm")) { input.consume("confirm"); R.meet = 0; }
      if (R.meet <= 0) { R.meet = 0; R.banner = null; }
      return true;
    }
    if (R.pendingLevels || !R.meets) return false;
    if (!R.meets.length && !R.grant && R.floorBanner) { R.banner = R.floorBanner; R.floorBanner = null; }   // all caught up: now the floor begins
    if (!R.meets.length || R.grant > R.meets[0]) return false;
    R.meets.shift();
    c = helperArrives(R.pl.x, R.pl.y, true);
    if (!c) return false;
    R.meet = 2.6;
    R.banner = { title: c.twin ? c.name + " and " + c.twin.name + " are here!" : c.name + " is here!", sub: "Come down to find you." + (c.power ? " New move: " + c.power.name + "." : ""), t: 0 };
    return true;
  }

  // Jampa does not walk with you down here: he goes up, now that somebody has come, and waits by the cave door.
  // (He used to come along for the rest of the dream, which was a reason to leave him unasked.) He joins the
  // pack at the door, and from then on he can be chosen like anybody else.
  function jampaUp(quiet) {
    var j = R.jampa;
    if (!j) return;
    R.jampa = null;
    R.rescued = "jampa";
    if (quiet) return;
    for (var i = 0; i < 6; i++) addFx(FX_SPR, j.x + rr(-8, 8), j.y - 12, 0.7 + i * 0.08, 0, rr(-14, 14), -26, "ui/i_heart");
    sfx("heart", 1, 1);
    TB.toast("Jampa knows the way up now. He will be waiting by the cave door.", "ui/i_paw", 5);
  }

  function talkJampa() {
    var j = R.jampa;
    if (!j || j.talking) return;
    j.talking = true;
    var lines = (j.def.lines && j.def.lines.meet) || ["Oh. Hello. You came all the way down.", "I came to sit with the bad dreams. Then I lost the stairs."];
    TB.say(lines.slice(0, 4), { who: TB.whoDog(j.def, "happy"), onDone: function () { if (R) jampaUp(false); } });
  }

  // These menus open under a player who is walking: an arrow key still held would spin the choice with
  // the browser's key repeat, and the Space meant as a Big Bark would then take whichever row it stopped on
  // ("Wake up now" ends the run). Held arrows count again once let go; confirm waits `wait` seconds.
  var DIRS = ["up", "down", "left", "right"];
  function heldDirs() { var h = {}; for (var i = 0; i < 4; i++) h[DIRS[i]] = !!input.down[DIRS[i]]; return h; }
  function quietHeld(h) {
    if (!h) return;
    for (var i = 0; i < 4; i++) { var d = DIRS[i]; if (h[d]) { if (input.down[d]) input.consume(d); else h[d] = false; } }
  }
  function calmMenu(cfg, wait) {
    var m = TB.menu(cfg), held = heldDirs(), update = m && m.update;
    if (update) m.update = function (dt) {
      quietHeld(held);
      if (wait > 0) { wait -= dt; input.consume("confirm"); }
      update(dt);
    };
    return m;
  }

  function touchJar() {
    var j = R.jar, st = TB.state;
    if (!j || j.open) return;
    j.open = true;
    sfx("chest", 1.2, 1);
    for (var i = 0; i < R.comps.length; i++) if (!R.comps[i].busy) pose(R.comps[i], R.comps[i].id === "francois" ? "dance" : "happy", 60);
    // The first jar is the bottom of the caves: a word about the room.
    var treatLine = "You were very brave. You get a treat.";
    var bottom = R.firstCone || !((st.delve.treats || 0) + R.treats), lines = [treatLine];
    if (bottom) {
      var told = scr("story.bottom", null);
      if (typeof told === "string") told = [told];
      if (!Array.isArray(told) || !told.length) told = ["The Waiting Room is empty. It is only a room."];
      // the script may hold the whole speech or only what follows the treat
      lines = told.join(" ").indexOf("treat") >= 0 ? told.slice() : lines.concat(told);
    }
    // first treat: sunglasses; second: headphones. Never a pair the dog already has.
    var n = (st.delve.treats || 0) + R.treats, a = n === 0 ? "sunglasses" : "headphones", b = n === 0 ? "headphones" : "sunglasses";
    var gift = n > 1 ? null : !holding(a) ? a : !holding(b) ? b : null;
    if (gift) lines = lines.concat(gift === "headphones" ? "There is a pair of headphones beside the jar. You can wear them from your Bag." : "There is a pair of dark glasses beside the jar. Very dignified.");
    TB.say(lines, {
      onDone: function () {
        if (!R) return;
        R.treats++; R.triumph = true;
        R.items.push("star");
        if (gift) R.items.push(gift);
        R.biscuits += 40; R.biscPulse = 0.5;
        addText("+40", R.pl.x, R.pl.y - 22, TB.COL.gold);
        sfx("levelup", 1, 1);
        doorDown();
      },
    });
  }

  // The jar is not the end of the floor: the way down opens near by, and it (or the chest) can wait.
  function doorDown() {
    var pl = R.pl, c = R.chest, j = R.jar, best = -1, x = 0, y = 0;
    for (var i = 0; i < 24; i++) {
      freeSpot(pl.x, pl.y, 52);
      var sx = (tmpX >> 4) * T + 8, sy = ((tmpY - 1) >> 4) * T + 15;
      var room = Math.min(TB.dist(sx, sy, pl.x, pl.y), TB.dist(sx, sy, j.x, j.y), c ? TB.dist(sx, sy, c.x, c.y) : 99);
      if (room > best) { best = room; x = sx; y = sy; }
      if (room > 30) break;
    }
    R.stairs = { x: x, y: y, t: 0 }; R.onStairs = false;
    R.banner = { title: "The Waiting Room is empty", sub: "The stairs are open. Take your time.", t: 0, small: true };
    sfx("stairs", 1.2, 0.9);
  }

  function askStairs() {
    var next = R.floor + 1, wait = R.chest && !R.chest.open ? " The chest is still shut." : "";
    if (R.jar) {
      calmMenu({
        title: "The Waiting Room is empty.", width: 196,
        items: [
          { label: "Dream on", right: "floor " + next, desc: "It all comes round again, harder every five floors." + (helpersLeft().length ? " Somebody else from home comes down to help." : "") + wait, onPick: function () { helperArrives(R.pl.x, R.pl.y); goDeeper(); } },
          { label: "Wake up now", desc: "Home, with the treat and everything else." + wait, onPick: function () { endRun("triumph"); } },
          { label: "Not yet", desc: "Stay and look around." },
        ],
        onCancel: function () {},
      }, 0.35);
      return;
    }
    calmMenu({
      title: "Floor " + R.floor + " is quiet.", width: 190,
      items: [
        { label: "Go deeper", right: "floor " + next, desc: isBoss(next) ? "Something big is waiting on floor " + next + "." : themeFloor(next) === 16 ? "It smells of disinfectant down there." : "More Jitters, more biscuits, a longer way up.", onPick: goDeeper },
        { label: "Wake up now", desc: "Keep everything: " + R.biscuits + " biscuit" + (R.biscuits === 1 ? "" : "s") + ".", onPick: function () { endRun("woke"); } },
      ],
      onCancel: function () {},
    }, 0.35);
  }

  function goDeeper() {
    openChest(function () { jampaUp(true); R.fadeOut = 0.32; });
  }

  // Who went down and with what, as numbers into fixed lists (net.js goodRun, the server's okRun).
  function snapshot() {
    var who = TB.look.everybody(), gs = TB.net ? TB.net.gears() : [""], ups = TB.net ? TB.net.UPS : [];
    function mv(c) { var p = c.power, i = who.indexOf(c.id); return [i < 0 ? 0 : i, p ? Math.min(5, p.lvl) : 0, p ? Math.min(499, p.plus || 0) : 0]; }
    var out = { f: R.floor, t: R.comps.slice(0, 8).map(mv), g: [Math.max(0, gs.indexOf(R.gear.toy || "")), Math.min(99, R.gear.toyT || 0), Math.max(0, gs.indexOf(R.gear.wear || "")), Math.min(99, R.gear.wearT || 0)],
      c: [Math.max(0, gs.indexOf(R.gear.charm || "")), Math.min(99, R.gear.charmT || 0), Math.max(0, gs.indexOf(R.gear.collar || "")), Math.min(99, R.gear.collarT || 0)],
      u: ups.map(function (k) { return Math.min(9, R.up[k] || 0); }) };
    if (R.echoes && R.echoes[0]) { out.a = mv(R.echoes[0]); out.a[0] = Math.max(0, who.indexOf(R.asId || "")); }
    return out;
  }
  // Is this the trip to keep? One that went deeper, or as deep, when nothing is known of the one that got there first
  // (floors from before trips were kept: their row on the board had none to show until a deeper one)
  function tripCounts() { var b = TB.state.delve.bestRun; return R.floor > R.bestBefore || (R.floor === R.bestBefore && !(b && b.f >= R.floor)); }
  // the general cards by name, for the score board's card
  delve.upNames = function () { var o = {}; for (var k in GENERIC) o[k] = GENERIC[k].title; return o; };

  // what everybody's move does: to read before a dream, or in the middle of one
  function pct(b) { return Math.round(b * 100) + "%"; }
  function barkRight(w) { return R.bm[w] ? "Master" + (R.bp[w] ? " +" + R.bp[w] : "") : tricks(w === "big" ? BIG : LITTLE) + " of " + NEED[w]; }
  function barkSays(w) {
    var a = w === "big" ? "The one you press: it shoos everything close to you, all round." : "Your own bark, at whatever is nearest.";
    return a + (R.bm[w] ? (w === "big" ? " Mastered." : " Mastered: every third one is golden.") : " Learn " + (w === "big" ? "all six" : "five") + " of its tricks from the cards to master it.");
  }
  function movesMenu() {
    if (R.phase === "card") wearGear();   // (it may just have been changed)
    var GD = TB.data && TB.data.gear;
    var items = R.powers.map(function (p) {
      var P = POW[p.id], who = p.o === R.pl || p.o.echo ? "You" : p.o.name, d, right = p.master || (p.lvl >= MASTER && !p.gear && p.id !== "bark") ? "Master" + (p.plus ? " +" + p.plus : "") : "Lv " + p.lvl;
      if (p.id === "bark") { d = barkSays("little"); right = barkRight("little"); }
      else if (p.gear) { var g = GD && GD[p.id.slice(2)]; d = g ? g.tell(p.lvl) : ""; who = "Carried"; }
      else d = (P.desc || "") + (P.best ? " " + P.best : "") + (p.base > 1 ? " His is twice as loud." : "") + " " + moveStats(p).map(function (q) { return q[0] + " " + num(q[1], q[2]); }).join(", ") + ".";
      return { label: p.name, right: right, desc: who + ". " + d, keep: true };
    });
    items.splice(1, 0, { label: "Big Bark", right: barkRight("big"), desc: "You. " + barkSays("big"), keep: true });
    items.push({ label: "Back" });
    calmMenu({ title: "The pack's moves", width: 214, descLines: 7, items: items, onCancel: function () {} }, 0);
  }

  // what is on, in the middle of a dream: to read, not to change
  function gearMenu() {
    var G = TB.game, D = TB.data, items = D.gearSlotIds.map(function (slot) {
      var id = R.gear[slot], l = R.gear[slot + "T"];
      if (!id) return { label: D.gearSlots[slot] + ": nothing", desc: "Nothing on. Find some in chests, or ask the trader.", keep: true, hint: "" };
      var now = id === "coat" ? (R.coat ? " " + R.coat + " left." : " Used up till the next boss.") : id === "khata" && !R.khata ? " Used up for this dream." : "";
      return { label: D.gear[id].name, icon: D.gear[id].icon, right: "Lv " + l, desc: D.gearSlots[slot] + ". " + D.gear[id].tell(l) + now, keep: true, hint: "" };
    });
    items.push({ label: "Back" });
    calmMenu({ title: "Your cave gear", width: 200, sub: "One in each place. You can swap at home, in your Bag.", items: items, onCancel: function () {} }, 0);
  }
  function goodMenu() {
    var items = GOOD_IDS.map(function (id) { var g = GOOD[id]; return { label: g.name, icon: g.icon, desc: goodTell(g) + " Walk over it to take it.", keep: true }; });
    items.push({ label: "Back" });
    calmMenu({ title: "Good things to find", width: 200, descLines: 4, items: items, sub: "Now and then a shooed Jitter leaves one.", onCancel: function () {} }, 0);
  }

  function pauseMenu() {
    // (the rows are asked for again after each pick: "The pack" says which way it is now)
    input.consume("cancel"); input.consume("menu");
    var togo = Math.max(0, R.quota - R.kills);
    var half = !R.cleared && !(R.ease && R.ease.keep), left = R.boss ? KINDS[R.boss.kind].name + " is still up." : togo + (togo === 1 ? " Jitter to go." : " Jitters to go.");
    calmMenu({
      title: "Paused", width: 190,
      items: function () { return [
        { label: "Keep going", desc: "Floor " + R.floor + ". " + (R.cleared ? (R.jar && !R.jar.open ? "Somebody left a jar out." : "The way down is open.") : left + (R.boss ? "" : " Then the stairs open.")) },
        { label: "The pack's moves", keep: true, desc: "What each move does, and how far along it is.", onPick: movesMenu },
        packOrder().length > 1 ? { label: "Change the order", keep: true, desc: "Who walks right behind you, and who comes last.", onPick: function () { TB.screens.order(packOrder, packOrder); } } : null,
        R.comps.length ? delve.closeRow() : null,
        { label: "Your cave gear", keep: true, desc: "What you have on, and what it does.", onPick: gearMenu },
        { label: "Good things to find", keep: true, desc: "What the cheese, the bell and the rest do.", onPick: goodMenu },
        { label: "Wake up now", desc: half ? "Mid-floor you keep half your biscuits. The stairs keep them all." : "Keep everything: " + R.biscuits + " biscuit" + (R.biscuits === 1 ? "" : "s") + ".", onPick: function () { endRun(R.cleared ? "woke" : "bail"); } },
      ].filter(Boolean); },
      onCancel: function () {},
    }, 0);
  }

  function startFall() {
    var en = R.en, pl = R.pl;
    R.falling = 1.7;
    pl.state = "scared"; pl.poseT = 0; pl.kx = 0; pl.ky = 0;
    for (var i = 0; i < en.length; i++) en[i].stun = 99;
    recycle(R.haz, R.hazFree); recycle(R.shots, R.shotFree);
    R.cards = null;
  }

  // bank the run. Done as the end card opens, so closing the tab on it loses nothing.
  function endRun(outcome) {
    if (R.phase === "end") return;
    var st = TB.state, i;
    if (outcome !== "faint" && outcome !== "bail") openChest(true);
    jampaUp(true); // (found is found, however the dream ends)
    if (R.triumph && outcome === "woke") outcome = "triumph";
    var got = R.biscuits, kept = (outcome === "faint" || outcome === "bail") && !(R.ease && R.ease.keep) ? Math.ceil(got / 2) : got;
    R.end = { outcome: outcome, floor: R.floor, got: got, kept: kept, best: R.floor > R.bestBefore, items: R.items.slice(), gear: R.gearGot.slice(), rescued: R.rescued, level: R.level, shooed: R.shooed, from: R.from, bosses: R.bossesDown.slice(), firstCone: !!R.firstCone, hearts: R.hearts };
    R.phase = "end"; R.cardT = 0; R.cards = null; R.cardOut = null; R.mast = null; R.mastQ.length = 0;
    ui.toasts.length = 0; // the card says it all
    if (!R.committed) {
      R.committed = true;
      delete st.delve.held;
      st.delve.best = Math.max(st.delve.best || 0, R.floor);
      if (tripCounts()) st.delve.bestRun = snapshot();   // for the score board, if they put it there
      st.delve.runs = (st.delve.runs || 0) + 1;
      if (R.ease) st.delve.soft = R.floor > R.bestBefore ? 0 : Math.min(3, (st.delve.soft || 0) + (outcome === "faint" ? 1 : 0));   // (see begin)
      st.delve.banked = (st.delve.banked || 0) + kept;
      if (R.treats) st.delve.treats = (st.delve.treats || 0) + R.treats;
      st.biscuits = (st.biscuits || 0) + kept;
      for (i = 0; i < R.items.length; i++) TB.inv.add(R.items[i], 1);
      TB.store.write();
      if (TB.won) TB.won();               // (remembers it, if this was the first time)
      if (TB.net) { if (R.floor > R.bestBefore && !R.ease) TB.net.want = "floor"; else TB.net.score(); }
    }
    for (i = 0; i < R.comps.length; i++) { var c = R.comps[i]; c.busy = null; c.hidden = false; }
    for (i = 0; R.echoes && i < R.echoes.length; i++) { R.echoes[i].busy = null; R.echoes[i].hidden = false; }
    sfx(outcome === "faint" ? "back" : "levelup", 1, 0.9);
  }

  // A page can be closed, or dropped by the phone, in the middle of a dream. What waking there and then would bring
  // home (see endRun) is kept in the save at each new floor and whenever the page is hidden; the valley pays it out
  // the next time it opens (play.enter), and a dream that ends as it should strikes it out.
  function hold() {
    if (!R || R.phase !== "play" || R.committed) return;
    TB.state.delve.held = { b: R.ease && R.ease.keep ? R.biscuits : Math.ceil(R.biscuits / 2), items: R.items.slice(), treats: R.treats, run: tripCounts() ? snapshot() : null };
    TB.store.write();
  }
  delve.hold = hold;
  function finish() {
    if (!R || R.exited) return;
    R.exited = true;
    var e = R.end, cb = R.onExit;
    var result = e ? { floor: e.floor, biscuits: e.kept, rescued: e.rescued || null, items: e.items, outcome: e.outcome, gear: e.gear, from: e.from, bosses: e.bosses, firstCone: !!e.firstCone, hearts: e.hearts.got, gold: e.hearts.gold } : null;
    if (cb) cb(result);
  }

  // ---------------------------------------------------------------- cave gear
  // What the player carries. A gear power's level is the level of the piece: it comes from chests and the
  // trader's stall, so level-up cards never offer it.
  // (What it does to a Jitter grows a little with the floor as well, or by floor 20 nobody would feel it: deepPaw.)
  function gearAt(id, l) { return TB.data.gear[id].at(l); }
  function deepPaw() { return Math.sqrt(R.hpMult || 1); }
  function ballNext(p) {
    var en = R.en, best = null, bd = 96 * 96, now = R.time;
    for (var i = 0; i < en.length; i++) {
      var e = en[i];
      if (e.dead || e.spawnT > 0.2 || now < e.it[p.pid]) continue;
      var dx = e.x - p.bx, dy = e.y - 4 - p.by, d = dx * dx + dy * dy;
      if (d < bd) { bd = d; best = e; }
    }
    return best;
  }
  POW.g_ball = {
    cd: function () { return 2; },
    fire: function (p) {
      var pl = R.pl, e = nearest(pl.x, pl.y, 120);
      if (!e) return false;
      p.fly = true; p.bx = pl.x; p.by = pl.y - 6; p.tgt = e; p.left = gearAt("ball", p.lvl).hits; p.life = 4;
      sfx("pop", 1.5, 0.35);
      return true;
    },
    tick: function (p, dt) {
      if (!p.fly) return;
      p.life -= dt;
      var t = p.tgt;
      if (!t || t.dead) t = p.tgt = ballNext(p);
      if (!t || p.life <= 0) { p.fly = false; return; }
      var dx = t.x - p.bx, dy = t.y - 4 - p.by, d = Math.sqrt(dx * dx + dy * dy) || 1, step = 250 * dt;
      if (d > step + 5) { p.bx += (dx / d) * step; p.by += (dy / d) * step; return; }
      p.bx = t.x; p.by = t.y - 4;
      t.it[p.pid] = R.time + 1.2;
      hit(t, gearAt("ball", p.lvl).dmg * deepPaw(), dx / d, dy / d, 90);
      if (--p.left <= 0) { p.fly = false; return; }
      p.tgt = ballNext(p);
      if (!p.tgt) p.fly = false;
    },
    draw: function (p, ctx, cx, cy) {
      if (!p.fly) return;
      ctx.fillStyle = "rgba(28,20,32,0.3)";
      ctx.fillRect(Math.round(p.bx - cx) - 3, Math.round(p.by - cy) + 9, 6, 1);
      sprS(ctx, "items/tennis_ball", p.bx - cx, p.by - cy + 3 - Math.abs(Math.sin(R.time * 14)) * 3, 0.6, false, null, 1);
    },
  };

  POW.g_squeak = {
    cd: function (l) { return gearAt("squeak", l).cd; },
    init: function (p) { p.cd = 3; },
    fire: function (p) {
      var pl = R.pl, sq = gearAt("squeak", p.lvl), rad = sq.rad, n = queryCircle(pl.x, pl.y, rad), any = false;
      for (var i = 0; i < n; i++) {
        var e = Q[i];
        if (e.spawnT > 0.2) continue;
        var hold = e.k.boss ? 0.5 : sq.hold;
        if (e.stun < hold) e.stun = hold;
        e.flash = 0.12;
        any = true;
      }
      if (!any) return false;
      addFx(FX_RING, pl.x, pl.y - 4, 0.32, 0, rad, 0);
      addFx(FX_CIRC, pl.x, pl.y - 6, 0.4, 0, rad * 0.6, 0, "#f29ab0");
      addText("squeak!", pl.x, pl.y - 24, "#f29ab0");
      sfx("pop", 2.3, 0.8); sfx("pop", 1.9, 0.5);
      return true;
    },
  };

  POW.g_lamp = {
    tick: function (p, dt) {
      var pl = R.pl, la = gearAt("lamp", p.lvl), rad = la.rad, n = queryCircle(pl.x, pl.y, rad), now = R.time, dmg = la.dmg * deepPaw();
      p.rad = rad;
      for (var i = 0; i < n; i++) {
        var e = Q[i];
        if (e.spawnT > 0.2) continue;
        e.chill = 0.3;
        if (now < e.it[p.pid]) continue;
        e.it[p.pid] = now + 0.5;
        hit(e, dmg, 0, 0, 0);
      }
    },
    ground: function (p, ctx, cx, cy) {
      var pl = R.pl, rad = Math.round((p.rad || 30) + Math.sin(R.time * 5) * 1.2);
      if (R.falling) return;
      oval(ctx, pl.x - cx, pl.y - 3 - cy, rad, Math.round(rad * 0.82), "rgba(248,216,96,0.13)");
      dots(ctx, pl.x - cx, pl.y - 3 - cy, rad, 0.82, 26, R.time * 0.35, "rgba(250,200,120,0.6)");
    },
  };

  // what the player wears: a coat that takes the first bumps of a floor, a khata that gets you back
  // up once, a pouch of green beans
  function wearing(id) { return R.gear && R.gear.wear === id ? R.gear.wearT : 0; }
  function beanCount() {
    var t = wearing("pouch"), pl = R.pl;
    if (!t || R.falling || ++R.beans < gearAt("pouch", t).every) return;
    R.beans = 0;
    if (heal(1)) {
      addFx(FX_SPR, pl.x, pl.y - 18, 0.8, 0, 0, -14, "items/green_bean");
      addText("a green bean", pl.x, pl.y - 26, "#8cc956");
      sfx("heart", 1.3, 0.5);
    }
  }

  // ---------------------------------------------------------------- level-up cards
  // Three cheeses: the finer it is, the longer the pack is strong on it. (The crumbs on the floor: GOOD.cheese.)
  var CHEESES = [
    { name: "Soft Cheese", secs: 20, icon: "items/cheese_soft", w: 55, rar: 0 },
    { name: "Mountain Cheese", secs: 45, icon: "items/cheese", w: 32, rar: 2 },
    { name: "Old Blue Cheese", secs: 90, icon: "items/cheese_blue", w: 13, rar: 3 },
  ];
  function rollCheese(least) { var r = rnd() * (least ? 45 : 100), i = least ? 1 : 0; while (i < 2 && (r -= CHEESES[i].w) > 0) i++; return CHEESES[i]; }
  var GENERIC = {
    bark: { title: "Bigger Bark", desc: "A bigger, stronger bark.", icon: "delve/bark_cone", max: 6, w: 2 },
    // the bark you do by yourself has four tricks to learn (barkCone, POW.bark)
    quick: { title: "Bark: Quick Bark", desc: "You bark more often.", icon: "delve/bark_cone", max: 3, w: 1.3 },
    wide: { title: "Bark: Wide Bark", desc: "Your bark is wider. It hits more Jitters.", icon: "delve/bark_cone", max: 2, w: 1.3 },
    twice: { title: "Bark: Double Bark", desc: "You bark two times in a row!", icon: "delve/bark_cone", max: 1, w: 1.3, say: "Second bark: 60% power", fix: 2 },
    startle: { title: "Bark: Startling Bark", desc: "Your bark makes Jitters dizzy.", icon: "delve/bark_cone", max: 1, w: 1.3, say: "+30% power for 1.4s", fix: 2 },
    // the Big Bark (Space, B, the red button) has tricks of its own to learn
    echo: { title: "Big Bark: Echo", desc: "Your Big Bark bounces back and hits again.", icon: "delve/bark_cone", max: 1, w: 1.3, say: "Echo: 50% power, +45% range", fix: 2, big: true },
    breath: { title: "Big Bark: Deep Breath", desc: "You can use your Big Bark more.", icon: "delve/bark_cone", max: 2, w: 1.3, big: true },
    still: { title: "Big Bark: Stopping Bark", desc: "Your Big Bark makes Jitters freeze.", icon: "delve/bark_cone", max: 2, w: 1.3, big: true },
    rally: { title: "Big Bark: Rallying Bark", desc: "After your Big Bark, the whole pack is stronger.", icon: "delve/bark_cone", max: 1, w: 1.3, say: "+35% power for 2.5s", fix: 2, big: true },
    paws: { title: "Quick Paws", desc: "The whole pack runs faster.", icon: "items/paw", max: 5, w: 1.6 },
    nose: { title: "Good Nose", desc: "Grab things from farther away.", icon: "delve/pick_magnet", max: 4, w: 1.4 },
    heart: { title: "Brave Heart", desc: "You can have more hearts.", icon: "items/heart", max: 6, w: 1.6 },
    lucky: { title: "Lucky Tail", desc: "Find more biscuits. Get better cards.", icon: "items/biscuit", max: 5, w: 1.2 },
    wind: { title: "Second Wind", desc: "Green bean snack! Fills up hearts you lost.", icon: "items/green_bean", w: 1 },
    turkey: { title: "Turkey Dinner", desc: "Yum! Fills up all the hearts you lost.", icon: "items/turkey", w: 0.5, fix: 2 },
    cheese: { title: "Cheese", desc: "Yum! The whole pack gets much stronger for a while.", icon: "items/cheese", w: 0.5 },
  };

  // How good a card came up. Its colour says how much it adds on top of what it always does: strength to a
  // move that shoos, and so on (see setMult), or part of a level to a general card. up: that part.
  // Lucky Tail and the depth of the floor both make the colours likelier, and the first card after a big dream
  // is shooed is Great at least. fix (GENERIC): a card that has only one of itself to give is always the same colour.
  var RARITY = [
    { name: "", col: "#d9c79a", w: 60, luck: 0, add: 0, up: 0 },
    { name: "Good", col: "#5fae52", dark: "#3f7d3a", w: 26, luck: 0.3, add: 0.08, up: 0.25 },
    { name: "Great", col: "#4f8fdc", dark: "#2f62a4", w: 10, luck: 0.8, add: 0.16, up: 0.5 },
    { name: "Super", col: "#a06ad8", dark: "#7443aa", w: 3.2, luck: 1.3, add: 0.28, up: 0.75 },
    { name: "Golden", col: "#f2b820", dark: "#9a6a10", w: 0.8, luck: 2, add: 0.45, up: 1 },
  ];
  var ROLLS = { bark: 1, quick: 1, wide: 1, breath: 1, still: 1, paws: 1, nose: 1, lucky: 1 };
  function luckNow() { return 0.35 * eff("lucky") + Math.min(1.5, R.floor / 25); }
  function rareOdds() { var l = luckNow(), t = 0, g = 0; for (var i = 0; i < RARITY.length; i++) { var w = RARITY[i].w * (1 + RARITY[i].luck * l); t += w; if (i >= 2) g += w; } return 100 * g / t; }
  // Brave Heart: one heart, or two (Super), or three (Golden). There is no half of a heart to give, so it is
  // never Good or Great.
  function heartsOf(rar) { return rar > 3 ? 3 : rar > 2 ? 2 : 1; }
  function rollHeart() { var l = luckNow(), w = function (i) { return RARITY[i].w * (1 + RARITY[i].luck * l); }, r = rnd() * (w(0) + w(1) + w(2) + w(3) + w(4)); return r < w(4) ? 4 : r < w(4) + w(3) ? 3 : 0; }
  function rollRarity(least) {
    var luck = luckNow(), total = 0, i, r;
    for (i = least; i < RARITY.length; i++) total += RARITY[i].w * (1 + RARITY[i].luck * luck);
    r = rnd() * total;
    for (i = least; i < RARITY.length; i++) { r -= RARITY[i].w * (1 + RARITY[i].luck * luck); if (r <= 0) return i; }
    return least;
  }
  delve.rarity = RARITY;
  // ---- what a card changes, in numbers
  // What a move is worth just now: [what, how much, unit]. The sums are the ones in POW, word for word; if one
  // changes there it must change here (follow/nums.js measures them against what the Jitters really feel).
  var STATS = {
    ring: function (p, v) { return [["Power", v.dmg + v.dmgL], ["Range", v.rad + v.radL]]; },
    cone: function (p, v) { return [["Power", v.dmg + v.dmgL], ["Range", v.range + v.rangeL]]; },
    bones: function (p, v) { return [["Power", v.dmg + v.dmgL], ["Hits every", v.again / fast(p), "s"], ["Size", v.size * (1 + p.sz)], ["Range", v.rad], [p.id === "bones" ? "Bones" : "Pinecones", v.n + 1 + p.ct]]; },
    zoomies: function () { return [["Power", 17], ["Range", 146]]; },
    dig: function (p) { return [["Power", 22], ["Range", 26], ["Hole lasts", 4.6 * lasts(p), "s"]]; },
    whirl: function (p, v) { return [["Power", v.dmg + v.dmgL], ["Range", v.rad + v.radL]]; },
    howl: function (p, v) { return [["Stops for", (v.dur + v.durL) * lasts(p) / (R.grit || 1), "s"], v.rad ? ["Range", v.rad + v.radL] : null]; },
    snowball: function (p) { return [["Power", 13], ["Size", 13 * far(p)]]; },
    sunbeam: function (p, v) { return [["Power", (v.dmg + v.dmgL) * (1 + v.splash)], [v.patch ? "Size" : "Splash", (v.patch ? v.r + v.rL : 16) * far(p)], v.patch ? ["Lasts", (v.patch + 0.3) * lasts(p), "s"] : null]; },
    shield: function (p, v) { return [["Back in", rest(p), "s"], ["Range", v.push + (v.pushL || 0)]]; },
    lullaby: function (p, v) { return [["Slows by", 100 * (1 - slowTo(p, v.k - v.kL)), "%"], ["Range", v.rad + v.radL]]; },
    f_dance: function (p) { return [["Cheer", 100 * cheer(p), "%"], ["Lasts", 3.6 * lasts(p), "s"]]; },
    f_guard: function (p) { return [["Power", 17], ["Range", 60], ["Stuns for", lasts(p) / (R.grit || 1), "s"]]; },
    f_wall: function (p) { return [["Power", 9], ["Hits every", 0.55 / fast(p), "s"], ["Range", 27]]; },
    f_mane: function (p) { return [["Power", 11.5], ["Range", 63], ["Tufts", 8 + 2 * p.ct]]; },
    f_pounce: function (p) { return [["Stops for", 1.85 * lasts(p), "s"], ["Range", 52]]; },
    f_round: function () { return [["Power", 14.5], ["Range", 45]]; },
    f_check: function (p) { return [["Every", POW.f_check.every(1) / fast(p), "s"]]; },
    f_blink: function (p) { return [["Slows by", 100 * (1 - slowTo(p, 0.37)), "%"], ["Range", 46], ["Lasts", 2.5 * lasts(p), "s"]]; },
    f_twins: function () { return [["Power", 18.5], ["Range", 66]]; },
    f_look: function (p) { return [["Stops for", 3 * lasts(p), "s"], ["Looks at", 1 + p.ct]]; },
    f_breath: function (p) { return [["Turns away for", 2 * lasts(p), "s"], ["Range", 48]]; },
  };
  function moveStats(p) {
    var def = POW[p.id], f = STATS[moveKind(p)], out = f ? f(p, def.v || {}).filter(Boolean) : [];
    out.forEach(function (q) { if (q[0] === "Power") q[1] *= p.mult * R.s.dmg; else if (q[0] === "Range") q[1] *= far(p); });
    if (def.cd) out.splice(1, 0, ["Every", every(p), "s"]);
    return out;
  }
  delve.moveStats = moveStats;
  // the same for you: the two barks, your paws, your nose, your luck
  function packStats() {
    var s = R.s, b = bigNow();
    return [
      ["Power", s.barkDmg * s.dmg], ["Every", POW.bark.cd(1), "s"], ["Range", 44 * s.barkSize], ["Opens", Math.min(1.9, 0.66 + 0.24 * eff("wide")) * 360 / Math.PI, "\u00b0"],
      ["Big Bark", b.dmg * s.dmg], ["Big range", b.rad], ["Ready in", b.cd, "s"], ["Stops for", b.hold / (R.grit || 1), "s"],
      ["Speed", s.speed0], ["Pick up from", s.pickup], ["Biscuits", 100 * s.bisc, "%"], ["Great cards", rareOdds(), "%"], ["Hearts", R.maxHp / 2], ["Armor", R.maxArmor || 0],
    ];
  }
  delve.packStats = packStats;
  function num(v, u) { return (v >= 20 ? String(Math.round(v)) : String(+v.toFixed(u === "s" ? 2 : 1))) + (u || ""); }
  var COUNTED = { Hearts: 1, Armor: 1, Bones: 1, Pinecones: 1, Tufts: 1, "Looks at": 1 };
  // Try a card on, read everything before and after, and take it off again. Only what changed is worth saying.
  function gains(c) {
    var g = GENERIC[c.kind];
    if (c.kind === "wind" || c.kind === "turkey") return [fills(Math.min(c.kind === "wind" ? 2 : 99, (R.maxHp - R.hp) / 2))];
    if (c.kind === "cheese") return ["+60% power for " + adds("cheese", c.cheese.secs) + "s"];
    var p = c.p, read = function () { return p ? moveStats(p) : packStats(); }, was = read(), now, out = [], k;
    var keep = { up: R.up, boon: R.boon, bm: R.bm, bp: R.bp, hp: R.hp, maxHp: R.maxHp, armor: R.armor, maxArmor: R.maxArmor }, pk = p && { lvl: p.lvl, plus: p.plus, mult: p.mult, master: p.master, pw: p.pw, rg: p.rg, sp: p.sp, lo: p.lo, dp: p.dp, ct: p.ct, sz: p.sz };
    ["up", "boon", "bm", "bp"].forEach(function (n) { var o = {}; for (var q in keep[n]) o[q] = keep[n][q]; R[n] = o; });
    learn(c);
    if (p && p.lvl >= MASTER) { p.master = true; setMult(p); }
    if (tricks(LITTLE) >= NEED.little) R.bm.little = true;
    if (tricks(BIG) >= NEED.big) R.bm.big = true;
    recalc();
    now = read();
    for (k in keep) R[k] = keep[k];
    if (p) for (k in pk) p[k] = pk[k];
    recalc();
    R.hp = keep.hp; R.armor = keep.armor;
    c.raw = [];
    now.forEach(function (n, i) {
      var a = was[i][1], b = n[1];
      if (Math.abs(b - a) > 1e-6) c.raw.push([n[0], a, b, n[2] || ""]);
    });
    c.raw.forEach(function (q) {
      var n = q[0], a = q[1], b = q[2], u = q[3];
      if (c.kind === "heart") { if (n === "Hearts") { out.push(newHearts(b - a)); c.desc = moreHearts(a, b); } else out.push("+" + num(b - a) + " armor"); return; }
      // (hearts, bones and other things one can count need no percentage, and neither does a percentage)
      var d = u === "%" || !a || COUNTED[n] || c.way === "speed" && u === "s" ? "" : " (" + (b > a ? "+" : "-") + Math.round(Math.abs(n === "Speed" ? (b - a) / 64 : b / a - 1) * 100) + "%)";   // (your paws: so much of the speed you began with)
      out.push(a ? n + " " + num(a, u) + " > " + num(b, u) + d : n + " " + num(b, u));
    });
    if (c.way === "speed") out.unshift("Speed +" + Math.round(wayBy(c) * 100) + "%");   // what the card adds, and then what that does to the wait
    if (g && g.say) out.unshift(g.say);
    return out.slice(0, 3);
  }
  function dress(c, least, heartRar) {
    var rolls = c.kind === "power" || c.kind === "plus" || c.kind === "barkplus" || ROLLS[c.kind];
    c.rar = c.kind === "heart" ? heartRar : rolls ? rollRarity(least) : (GENERIC[c.kind] && GENERIC[c.kind].fix) || 0;
    if (c.kind === "cheese") { c.cheese = rollCheese(least); c.title = c.cheese.name; c.icon = c.cheese.icon; c.rar = c.cheese.rar; }
    c.gain = gains(c);
    if (c.kind === "heart" && c.raw.some(function (q) { return q[0] === "Armor"; })) { c.armor = true; c.title = "Brave Heart: Armor"; c.desc = "Armor blocks one whole bump. Shoo a boss to fix it."; }
  }

  function openLevelCards() {
    var pool = [], i, id, g;
    R.pendingLevels--;
    for (i = 0; i < R.powers.length; i++) {
      var p = R.powers[i];
      // One card for each way it can get better; between them they are as likely as one card for the move.
      // Past Master there is always a little more, in smaller steps.
      if (p.id === "bark" || p.gear) continue;
      var wl = ways(p, p.master);
      for (g = 0; g < wl.length; g++) {
        var wn = wayName(p, wl[g]);
        if (p.master) pool.push({ kind: "plus", way: wl[g], p: p, w: 1.5 / wl.length, title: p.name + ": " + wn, sub: p.o.name + "  Master +" + ((p.plus || 0) + 1), desc: "A Master move gets even better.", dog: p.o });
        else if (p.lvl < MASTER) pool.push({ kind: "power", way: wl[g], p: p, w: 3 / wl.length, title: p.name + ": " + wn, sub: p.o.name + "  Lv " + p.lvl + " > " + (p.lvl + 1 >= MASTER ? "Master" : p.lvl + 1), desc: p.lvl + 1 >= MASTER ? "The top level! Better in every way, with a gold ring." : wayDesc(p, wl[g]), dog: p.o });
      }
    }
    var least = R.promise > 0 ? 2 : 0, heartRar = rollHeart();
    if (R.promise > 0) R.promise--;
    for (id in GENERIC) {
      g = GENERIC[id];
      if (least && (id === "wind" || (id === "heart" && !heartRar))) continue;   // (neither has a Great one: only the better kind of heart will do)
      var w = g.w, missing = R.maxHp - R.hp;
      if (g.max && R.up[id] >= g.max) continue;
      if (id === "heart" && R.maxHp >= 2 * HEARTS) w = 0.9;   // (armor is a treat, not something to live on)
      if (id === "wind") { if (missing < 2) continue; w = 0.8 + missing * 0.35; }
      if (id === "turkey") { if (missing < 5) continue; }
      if (id === "cheese" && R.boost.cheese > 0) continue;   // (not while the last one still works)
      // a bark somebody has begun to teach is worth finishing
      var tl = LITTLE.indexOf(id) >= 0 ? "little" : BIG.indexOf(id) >= 0 ? "big" : null, tn = tl ? tricks(tl === "big" ? BIG : LITTLE) : 0;
      if (tl && tn >= 2 && !R.bm[tl]) w *= 1.6;
      pool.push({ kind: id, w: w, title: g.title, sub: tl && !R.bm[tl] ? (tn + 1 >= NEED[tl] ? "Master!" : "Trick " + (tn + 1) + " of " + NEED[tl]) : g.max ? "Lv " + R.up[id] + " > " + (R.up[id] + 1) : "", desc: g.desc, icon: g.icon === "items/turkey" && !(TB.sheets.items && TB.sheets.items.frames.turkey) ? art2("turkey", "items/momo") : g.icon });
    }
    ["little", "big"].forEach(function (w) {
      if (R.bm[w]) pool.push({ kind: "barkplus", which: w, w: 1.5, title: w === "big" ? "Big Bark" : "Your Bark", sub: "Master +" + (R.bp[w] + 1), desc: "A Master bark gets even stronger.", icon: "delve/bark_cone" });
    });
    var out = [];
    while (out.length < 3 && pool.length) {
      var total = 0, r;
      for (i = 0; i < pool.length; i++) total += pool[i].w;
      r = rnd() * total;
      for (i = 0; i < pool.length; i++) { r -= pool[i].w; if (r <= 0) break; }
      if (i >= pool.length) i = pool.length - 1;
      out.push(pool.splice(i, 1)[0]);
      if (out[out.length - 1].p) for (i = 0; i < pool.length; i++) if (pool[i].p === out[out.length - 1].p) pool[i].w *= 0.5;   // (seldom three of one move)
    }
    for (i = 0; i < out.length; i++) dress(out[i], least, heartRar);
    if (R.grants && R.floor === R.from && !R.kills && !R.cleared) out.nth = R.grants - R.grant;
    sfx("levelup", 1, 0.9);
    layCards(out);
  }
  // three cards on the table: from a level gained, or out of a chest
  function layCards(out) {
    var best = 0, i;
    R.cards = out; R.sel = 0; R.cardLock = 0.45; R.cardT = 0;
    R.cardHeld = heldDirs(); // an arrow held from walking must not spin the choice
    for (i = 0; i < out.length; i++) best = Math.max(best, out[i].rar);
    R.cardSparks.length = 0;
    if (best >= 3) sfx("rare", best > 3 ? 1.2 : 1, 0.8);
    if (delve.autoPick) pickCard(clamp(delve.autoPick(out, R) | 0, 0, out.length - 1));
  }

  // what a card does to the numbers, and nothing else (gains() tries this on to see)
  function learn(c) {
    var q = RARITY[c.rar || 0];
    if (c.p) {
      c.p[WAYS[c.way].key] += wayBy(c);
      if (c.kind === "power") c.p.lvl++; else c.p.plus = (c.p.plus || 0) + 1;   // (a step each, not a step on a step)
      setMult(c.p);
    } else if (c.kind === "barkplus") R.bp[c.which] += 1 + Math.round(q.add / 0.08);   // (its colour is worth so many steps more)
    else if (R.up[c.kind] !== undefined) {
      R.up[c.kind]++;
      if (c.kind === "heart") R.boon.heart = (R.boon.heart || 0) + heartsOf(c.rar) - 1;
      if (ROLLS[c.kind]) R.boon[c.kind] = (R.boon[c.kind] || 0) + q.up;
    }
  }
  function pickCard(i) {
    var c = R.cards && R.cards[i], pl = R.pl;
    if (!c) return;
    var q = RARITY[c.rar || 0];
    var chest = R.cards.chest, then = chest ? R.chestThen : null;
    if (chest) takeChest(c); else { learn(c); masterBarks(); }
    if (c.kind === "power") { c.p.o.hop = 0.35; if (!c.p.o.busy) pose(c.p.o, "happy", 0.8); }
    else if (c.kind === "plus") { c.p.o.hop = 0.35; if (!c.p.o.busy) pose(c.p.o, "happy", 0.8); }
    else if (c.kind === "wind") heal(4);
    else if (c.kind === "turkey") heal(99);
    else if (c.kind === "cheese") boostUp("cheese", c.cheese.secs);
    recalc();
    // the one you took stays a moment and goes off in its own colour, and the others fall away
    if (!delve.autoPick) R.cardOut = { cards: R.cards, i: i, t: 0, life: R.grant > 0 || R.pendingLevels > 0 ? 0.24 : 0.36 };
    R.cards = null;
    if (pl.inv < 0.7) pl.inv = 0.7;
    sfx(c.rar ? "card" + c.rar : "select", 1, 1);   // each colour has a sound of its own
    // and on the floor it goes into whoever it was for
    var to = c.p ? c.p.o : pl, col = c.rar ? q.col : GOLD;
    addFx(FX_PILLAR, to.x, to.y, 0.5, 0, 5 + 2 * (c.rar || 0), 0, col);
    addFx(FX_SHOCK, to.x, to.y - 4, 0.5, 0, 26 + 8 * (c.rar || 0), 0, col);
    shower(R.sparks, to.x, to.y - 6, 10 + 8 * (c.rar || 0), 90, [col, PALE], 70, 0.8, 160);
    R.chestThen = null;
    if (then) then();
  }

  function updateCards(dt) {
    var n = R.cards.length;
    quietHeld(R.cardHeld);
    if (R.cardLock > 0) { R.cardLock -= dt; return; }
    if (input.pressed("right") || input.pressed("down")) { R.sel = (R.sel + 1) % n; sfx("move", 1, 1); }
    if (input.pressed("left") || input.pressed("up")) { R.sel = (R.sel + n - 1) % n; sfx("move", 1, 1); }
    if (input.pressed("confirm")) { input.consume("confirm"); pickCard(R.sel); }
  }

  // ---------------------------------------------------------------- one step of the game
  function step(dt) {
    var pl = R.pl, i;
    R.time += dt; R.tick++;
    if (R.floor >= 5) {
      var over = R.cleared ? 0 : R.time - R.floorT0 - (R.floor === 5 ? TUNE.tireFirst : isBoss(R.floor) ? TUNE.tireBoss : TUNE.tireAt) * (R.ease ? R.ease.tire : 1);
      R.tire = over > 0 ? Math.min(TUNE.tireMax, 1 + over * TUNE.tireK) : 1;
    }
    if (R.falling > 0) {
      R.falling -= dt;
      pl.t += dt;
      updateFx(dt);
      updateSee(dt); // nothing is close any more: the pack comes back solid
      if (R.falling <= 0) { R.falling = 0; endRun("faint"); }
      return;
    }
    // good things wear off
    var bo = R.boost;
    if (R.goodCd > 0) R.goodCd -= dt;
    if (bo.cheese > 0) bo.cheese -= dt;
    if (bo.bone > 0) bo.bone -= dt;
    if (bo.tea > 0) bo.tea -= dt;
    R.s.speed = R.s.speed0 * (bo.tea > 0 ? 1.35 : 1);
    updatePlayer(dt);
    updateComps(dt);
    updateSpawner(dt);
    updateEnemies(dt);
    buildGrid();
    separate();
    if (!R.cleared) touchPlayer();
    updateSee(dt); // how crowded it is round the player: the pack goes thin so the player shows (the grid is fresh here)
    updatePowers(dt);
    updateHazards(dt);
    updateShots(dt);
    updatePicks(dt);
    updateFx(dt);
    if (R.hurtQ) { R.hurtQ = false; hurtPlayer(); }
    // sweep out everything that was shooed this frame
    var en = R.en, n = 0;
    for (i = 0; i < en.length; i++) { var e = en[i]; if (e.dead) R.free.push(e); else en[n++] = e; }
    if (n !== en.length) { en.length = n; buildGrid(); } // the sweep renumbers everyone: keep the grid honest for next frame's bark
    if (R.boss && R.boss.dead) R.boss = null;
    if (!R.cleared && !R.falling && !isBoss(R.floor) && R.kills >= R.quota) clearFloor();

    // things to walk into
    if (R.cleared) {
      var c = R.chest, s = R.stairs, j = R.jar, jp = R.jampa;
      if (c) { c.t += dt; if (!c.open && TB.dist(pl.x, pl.y, c.x, c.y) < 12) openChest(); }
      if (jp) { jp.t += dt; if (!jp.talking && TB.dist(pl.x, pl.y, jp.x, jp.y) < 16) talkJampa(); }
      if (j) { j.t += dt; if (!j.open && TB.dist(pl.x, pl.y, j.x, j.y - 2) < 12) touchJar(); }
      if (s) {
        s.t += dt;
        var on = s.t > 0.5 && Math.abs(pl.x - s.x) < 7 && pl.y > s.y - 14 && pl.y < s.y + 3;
        if (on && !R.onStairs) askStairs();
        R.onStairs = on;
      }
    }
    updateCam(dt);
  }

  function updateFx(dt) {
    var fx = R.fx, i;
    for (i = fx.length - 1; i >= 0; i--) {
      var f = fx[i];
      f.t += dt;
      if (f.t >= f.life) { R.fxFree.push(f); fx[i] = fx[fx.length - 1]; fx.length--; }
    }
    stepSparks(R.sparks, dt);
    var ts = R.texts;
    for (i = ts.length - 1; i >= 0; i--) { ts[i].t += dt; if (ts[i].t > 0.9) ts.splice(i, 1); }
    if (R.shake > 0) R.shake = Math.max(0, R.shake - dt * 14);
    if (R.redFlash > 0) R.redFlash -= dt;
    if (R.biscPulse > 0) R.biscPulse -= dt;
    if (R.healPulse > 0) R.healPulse -= dt;
    if (R.armorT > 0) R.armorT -= dt;
    if (R.banner) { R.banner.t += dt; if (R.banner.t > (R.banner.small ? 2.2 : 2.6)) R.banner = null; }
    if (R.quip) { R.quip.t += dt; if (R.quip.t > 4.2) R.quip = null; }
    if (R.pl.hop > 0) R.pl.hop -= dt;
  }

  // ---------------------------------------------------------------- drawing helpers
  function oval(ctx, x, y, rx, ry, color) {
    ctx.fillStyle = color;
    x = Math.round(x); y = Math.round(y);
    for (var dy = -ry; dy <= ry; dy++) {
      var w = Math.round(rx * Math.sqrt(Math.max(0, 1 - (dy * dy) / (ry * ry + 0.01))));
      if (w > 0) ctx.fillRect(x - w, y + dy, w * 2, 1);
    }
  }
  function disc(ctx, x, y, r, color) { if (r > 0) oval(ctx, x, y, r, r, color); }
  function dots(ctx, x, y, r, squash, n, phase, color, size) {
    ctx.fillStyle = color;
    for (var i = 0; i < n; i++) {
      var a = phase + i * TAU / n;
      ctx.fillRect(Math.round(x + Math.cos(a) * r), Math.round(y + Math.sin(a) * r * squash), size || 1, size || 1);
    }
  }
  function sprRot(ctx, key, x, y, ang, sc, alpha) {
    var f = TB.frame(key);
    if (!f || alpha <= 0) return;
    ctx.save();
    ctx.translate(Math.round(x), Math.round(y));
    ctx.rotate(ang);
    if (sc !== 1) ctx.scale(sc, sc);
    if (alpha < 1) ctx.globalAlpha = alpha;
    ctx.drawImage(f.img, f.x, f.y, f.w, f.h, -f.w / 2, -f.h / 2, f.w, f.h);
    ctx.restore();
  }
  // a sprite scaled about its feet
  function sprS(ctx, key, x, y, sc, flip, img, alpha) {
    var f = TB.frame(key);
    if (!f) return;
    var w = Math.max(1, Math.round(f.w * sc)), h = Math.max(1, Math.round(f.h * sc));
    var dx = Math.round(x - w / 2), dy = Math.round(y - h + 1);
    if (alpha < 1) { if (alpha <= 0) return; ctx.globalAlpha = alpha; }
    if (flip) {
      ctx.save(); ctx.translate(dx + w, dy); ctx.scale(-1, 1);
      ctx.drawImage(img || f.img, f.x, f.y, f.w, f.h, 0, 0, w, h);
      ctx.restore();
    } else ctx.drawImage(img || f.img, f.x, f.y, f.w, f.h, dx, dy, w, h);
    ctx.globalAlpha = 1;
  }
  function plain() { O.flip = false; O.img = null; O.alpha = null; O.tl = false; return O; }
  function byY(a, b) { return a.y - b.y; }

  // ---------------------------------------------------------------- the world
  function drawEnemy(ctx, e, cx, cy) {
    var k = e.k, sx = Math.round(e.x - cx), sy = Math.round(e.y - cy);
    var alpha = e.spawnT > 0 ? clamp(1 - e.spawnT / 0.45, 0.1, 1) : 1;
    var lift = Math.round(e.z + (k.hover ? k.hover + Math.sin(e.t * 3 + e.ph) * 1.5 : 0));
    plain();
    if (k.boss) { ctx.globalAlpha = 0.6 * alpha; TB.sprRect(ctx, "delve/shadow_m", sx - k.r - 6, sy - 4, k.r * 2 + 12, 8); ctx.globalAlpha = 1; }
    else { O.alpha = alpha < 1 ? alpha : null; TB.spr(ctx, k.big ? "delve/shadow_m" : "delve/shadow_s", sx, sy + 1, O); }
    var f1 = (Math.floor(e.t * k.fps) & 1) === 1, key = f1 ? k.f1 : k.f0;
    if (e.small && e.kind === "pill") key = f1 ? k.h1 : k.h0;
    if (e.state === 1 && k.o0) key = f1 ? k.o1 : k.o0;
    if (e.kind === "hairdryer") key = e.state === 1 && f1 ? k.f1 : k.f0; // the puff of air only while it blows
    if (e.kind === "skate" && e.state === 0 && e.st < 0.45 && e.spawnT <= 0) sx += (R.tick & 2) ? 1 : -1;
    var white = e.flash > 0;
    if (e.kind === "cracker" && e.state === 1) white = white || ((e.st * (e.st < 0.5 ? 16 : 8)) | 0) % 2 === 0;
    if (e.state === 1 && (e.kind === "doorbell" || e.kind === "clipper")) sx += (R.tick & 2) ? 1 : -1;
    if (e.kind === "boss_vacuum" && e.state === 0 && e.st < 0.45) sx += (R.tick & 2) ? 1 : -1;
    if (k.fw && e.state === 1 && e.spawnT <= 0) sx += (R.tick & 2) ? 1 : -1; // a rocket fizzing, a fountain about to throw (see drawFwTells)
    var fly = k.fw === 2 && e.state === 2 && k.sheet === "delve2" && has2("rocket_fly0_0"); // the rocket has eight pictures of itself in flight
    var img = white ? whiteOf(k) : k.boss && bossHue(R.floor) ? TB.hued(k.sheet, bossHue(R.floor)) : null;
    var sc = e.scale, flip = e.kind === "hairdryer" ? R.pl.x < e.x : e.face < 0;
    if (e.lull > 0 && !k.boss) sc *= 0.76;
    if (fly) { O.flip = false; O.img = img; O.alpha = alpha < 1 ? alpha : null; TB.spr(ctx, FW_FLY[e.a & 7][f1 ? 1 : 0], sx, sy - lift - 8, O); }
    else if (sc !== 1 && !(e.small && e.kind === "pill" && k.h0 !== k.f0)) sprS(ctx, key, sx, sy - lift, sc, flip, img, alpha);
    else { O.flip = flip; O.img = img; O.alpha = alpha < 1 ? alpha : null; TB.spr(ctx, key, sx, sy - lift, O); }
    plain();
    if (e.carry) TB.spr(ctx, "delve/pick_biscuit", sx, sy - lift - k.h + 4, O);
    if (e.stun > 0 && e.stun < 50) TB.spr(ctx, "delve/howl_note_" + ((R.tick >> 4) & 1), sx + 3, sy - lift - Math.round(k.h * sc) - 1 + ((R.tick >> 3) & 1), O);
    if (e.kind === "boss_vacuum" && e.state === 2) {
      for (var i = 0; i < 3; i++) { var a = R.time * 5 + i * TAU / 3; TB.spr(ctx, "delve/courage_" + (i & 1), sx + Math.cos(a) * 14, sy - k.h - 2 + Math.sin(a) * 4, O); }
    }
  }

  // ---------------------------------------------------------------- seeing where you are
  // Three things keep the player easy to find in a crowd, and all the numbers for them are here:
  //   1. the pack goes thin: while Jitters are close to the player, a companion standing near or over the player
  //      fades toward SEE.alpha. Each keeps an eased amount of its own (c.see, 0 solid .. 1 thinnest), worked out
  //      once a step in updateSee and turned into an alpha in drawDog. Shadows and the moves' effects stay solid.
  //   2. the player is drawn after everybody else who stands up (drawWorld), inside a thin pale rim (rimOf).
  //   3. a small pool of pale light with three slow arcs lies under the player's feet (drawYou). Every other
  //      ring in the caves is dotted and gold, amber or a companion's colour; this one is solid arcs, flat and cool.
  var SEE = {
    far: 60, near: 34,       // a Jitter's edge this many px from the player: the fade begins at far, is whole at near
    compIn: 30, compOut: 52, // a companion this close to the player fades fully (compIn), or not at all (compOut)
    big: 10,                 // a mastiff counts as this much nearer than his feet are: there is more of him
    alpha: 0.45,             // how thin a companion gets
    rateIn: 6, rateOut: 2.5, // per second: thin in about 0.17 s, solid again 0.4 s after it is calm
    propAlpha: 0.4,          // a crystal or a plant standing in front of the player goes this thin
  };
  var YOU = {
    rx: 13, ry: 6,           // the ring, a flat ellipse on the ground
    turn: 0.7,               // radians a second: once round in nine seconds
    arcs: 3, seg: 14, step: 0.085, // three arcs of fourteen 1px steps, 0.085 rad apart
    arc: "rgba(190,232,255,0.86)", glow: "rgba(190,232,255,0.17)", glow2: "rgba(190,232,255,0.09)",
    rim: "#fff4dc",          // the outline round the player's sprite
    // The Waiting Room's floor is pale green, and pale on pale is not seen. Down there the rim is the dark plum
    // every sprite is outlined in (TB.COL.plum: the player's outline is twice as thick as anybody's), and the
    // ring and its pool are a deep blue: a shade on the floor where the caves have a light.
    vArc: "rgba(36,62,150,0.92)", vGlow: "rgba(36,62,150,0.24)", vGlow2: "rgba(36,62,150,0.12)",
    vRim: "#2b1d2a",
  };

  // how crowded it is round the player (R.crowd, 0..1), and from that how thin each companion should be
  function updateSee(dt) {
    var pl = R.pl, cs = R.comps, crowd = 0, i, d, dx, dy;
    if (!R.cleared && !(R.falling > 0)) {
      var best = SEE.far, n = queryCircle(pl.x, pl.y, SEE.far), sh = R.shots;
      for (i = 0; i < n; i++) {
        var e = Q[i];
        dx = e.x - pl.x; dy = e.y - pl.y;
        d = Math.sqrt(dx * dx + dy * dy) - e.r;
        if (d < best) best = d;
      }
      // things in the air are to be dodged too
      for (i = 0; i < sh.length; i++) {
        dx = sh[i].x - pl.x; dy = sh[i].y - pl.y;
        if (dx > -best && dx < best && dy > -best && dy < best) { d = Math.sqrt(dx * dx + dy * dy); if (d < best) best = d; }
      }
      crowd = clamp((SEE.far - best) / (SEE.far - SEE.near), 0, 1);
    }
    R.crowd = crowd;
    var close = staysClose(), faint = close ? (1 - Math.max(0.2, 0.64 / Math.sqrt(cs.length || 1))) / (1 - SEE.alpha) : 0; // (the more of them, the fainter each)
    var party = R.cleared && isBoss(R.floor); // a big one has just been shooed: everybody is plain to see at once
    for (i = 0; i < cs.length; i++) {
      var c = cs[i], s = c.see || 0, want = 0;
      if (crowd > 0 && !c.hidden) {
        dx = c.x - pl.x; dy = c.y - pl.y;
        d = Math.sqrt(dx * dx + dy * dy) - (c.big ? SEE.big : 0);
        want = crowd * clamp((SEE.compOut - d) / (SEE.compOut - SEE.compIn), 0, 1);
      }
      if (close && !c.busy) want = faint;
      if (party) s = 0;
      else if (s < want) s = Math.min(want, s + dt * SEE.rateIn);
      else if (s > want) s = Math.max(want, s - dt * SEE.rateOut);
      c.see = s;
    }
  }

  // the pale rim round the player: the pixels just outside one frame's shape, made once for each frame (and once
  // more mirrored) and kept. It follows the shape, not the colours, so it is the same for every coat, and it is
  // a rim only, with nothing behind the body, so the body can blink or flash white inside it.
  // (Pale in the caves, dark in the Waiting Room: each is kept under its colour as well as its frame.)
  var rimN = {}, rimF = {}, RIM_DX = [-1, 1, 0, 0], RIM_DY = [0, 0, -1, 1];
  // (sheetOf: which sheet a dog is on. A Frenchie stands on his own, laid out like the tibbies'.)
  function sheetOf(d, key) { var s = key.slice(0, key.indexOf("/")), b = d.markings && d.markings.breed; return s === "tibbie" && b && TB.sheets[b] ? b : s; }
  function rimOf(key, flip, sheet) {
    var col = isVet(R.floor) ? YOU.vRim : YOU.rim, ck = col + sheet + key, cache = flip ? rimF : rimN, c = cache[ck];
    if (c !== undefined) return c;
    c = null;
    try {
      var f = TB.frame(key), tint = f ? TB.tinted(sheet, col) : null;
      if (tint) {
        c = document.createElement("canvas");
        c.width = f.w + 2; c.height = f.h + 2;
        var x = c.getContext("2d");
        if (flip) { x.translate(f.w + 2, 0); x.scale(-1, 1); }
        for (var i = 0; i < 4; i++) x.drawImage(tint, f.x, f.y, f.w, f.h, 1 + RIM_DX[i], 1 + RIM_DY[i], f.w, f.h);
        x.globalCompositeOperation = "destination-out";
        x.drawImage(tint, f.x, f.y, f.w, f.h, 1, 1, f.w, f.h);
      }
    } catch (err) { c = null; }
    cache[ck] = c;
    return c;
  }

  // the light under the player's feet, and the player's shadow in it. On the ground, under everybody.
  function drawYou(ctx, cx, cy) {
    var pl = R.pl;
    if (pl.hidden) return;
    var x = Math.round(pl.x - cx), y = Math.round(pl.y - cy) + 1, a0 = R.time * YOU.turn, lx = -999, ly = -999;
    var vet = isVet(R.floor); // a pale floor: the ring and its pool go dark (see YOU)
    oval(ctx, x, y, YOU.rx + 2, YOU.ry + 2, vet ? YOU.vGlow2 : YOU.glow2);
    oval(ctx, x, y, YOU.rx - 1, YOU.ry - 1, vet ? YOU.vGlow : YOU.glow);
    ctx.fillStyle = vet ? YOU.vArc : YOU.arc;
    for (var i = 0; i < YOU.arcs; i++) {
      for (var j = 0; j < YOU.seg; j++) {
        var a = a0 + i * TAU / YOU.arcs + j * YOU.step;
        var px = x + Math.round(Math.cos(a) * YOU.rx), py = y + Math.round(Math.sin(a) * YOU.ry);
        if (px === lx && py === ly) continue; // the same pixel twice would be twice as bright
        ctx.fillRect(px, py, 1, 1);
        lx = px; ly = py;
      }
    }
    plain();
    TB.spr(ctx, pl.big || pl.mid ? "delve/shadow_m" : "delve/shadow_s", x, y, O);
  }

  // a tall thing by the wall (a crystal, a plant) that stands in front of the player and over them: how much, 0..1.
  // drawWorld draws such a thing after the player and thin, so the player is behind it and still plain to see.
  function propOver(a, pl) {
    var dy = a.y - pl.y;
    if (dy <= 0) return 0;
    var f = TB.frame(a.key), hw = f ? f.w / 2 : 8, h = f ? f.h : 24, dx = Math.abs(a.x - pl.x);
    if (dy >= h + 2 || dx >= hw + 9) return 0;
    return clamp((hw + 9 - dx) / 5, 0, 1) * clamp((h + 2 - dy) / 5, 0, 1);
  }

  function drawDog(ctx, d, cx, cy) {
    if (d.hidden) return;
    var sx = Math.round(d.x - cx), sy = Math.round(d.y - cy), me = d === R.pl;
    plain();
    // (the player's own shadow is on the ground already, under everybody: see drawYou)
    if (d.echo) O.alpha = 0.55;
    if (!me && !d.echo && !(d.see > 1)) TB.spr(ctx, d.big || d.mid ? "delve/shadow_m" : "delve/shadow_s", sx, sy + 1, O);
    var key = dogFrame(d); // tibbie, pup, friend dog or cat: the one frame helper
    O.img = d.img;
    var z = d.hop > 0 ? Math.round(Math.sin(clamp(d.hop / (d.hopD || 0.3), 0, 1) * Math.PI) * (d.hopH || 4)) : 0;
    if (me) {
      var rim = rimOf(key, O.flip, sheetOf(d, key)), f = rim ? TB.frame(key) : null;
      if (f) ctx.drawImage(rim, sx - f.ax - 1, sy + 2 - z - f.ay - 1);
      if (d.inv > 0 && !R.falling && !R.cleared && ((R.tick >> 2) & 1)) O.alpha = 0.4;
      if (d.hurtT > 0) { var w = null; try { w = TB.tinted(sheetOf(d, key), "#ffffff"); } catch (err) {} if (w) { O.img = w; O.alpha = null; } }
    } else if (d.see > 0.004 && R.phase === "play") {
      // Jitters are close and this one is in the way: thin, so the player and the Jitters show through.
      // The shadow above stays whole, and so do the effects of the moves. Never on the cards (see updateSee too).
      O.alpha = 1 - d.see * (1 - SEE.alpha);
      if (d.see > 1) {
        // staying close: a faint outline as well, or a dark coat would not be seen at all on a dark floor
        var r2 = rimOf(key, O.flip, sheetOf(d, key)), f2 = r2 ? TB.frame(key) : null;
        if (f2) { ctx.save(); ctx.globalAlpha = O.alpha; ctx.drawImage(r2, sx - f2.ax - 1, sy + 2 - z - f2.ay - 1); ctx.restore(); }
      }
    }
    TB.spr(ctx, key, sx, sy + 2 - z, O);
    if (d.hat && d.friend && !(O.alpha < 1 && O.alpha !== null)) TB.friendHat(ctx, d.friend, key, d.hat, sx, sy + 2 - z, O.flip);
    plain();
  }

  function drawGround(ctx, cx, cy) {
    var i, zs = R.zones, hz = R.haz;
    for (i = 0; i < zs.length; i++) {
      var z = zs[i];
      ctx.globalAlpha = clamp(z.t, 0, 1);
      if (TB.has("delve/pit")) TB.sprRect(ctx, "delve/pit", z.x - z.r - cx, z.y - z.r * 0.72 - cy, z.r * 2, z.r * 1.44);
      else oval(ctx, z.x - cx, z.y - cy, z.r, Math.round(z.r * 0.7), "#1c1420");
      ctx.globalAlpha = 1;
    }
    for (i = 0; i < R.powers.length; i++) { var p = R.powers[i], def = POW[p.id]; if (def.ground) def.ground(p, ctx, cx, cy); }
    var s = R.stairs;
    if (s) {
      plain();
      TB.spr(ctx, "delve/stairs_down", s.x - cx, s.y - cy, O);
      dots(ctx, s.x - cx, s.y - 7 - cy, 11 + Math.sin(R.time * 4) * 1.5, 0.8, 14, R.time, "rgba(242,192,64,0.8)");
    }
    // where you are: over the stairs, under the warnings that follow
    drawYou(ctx, cx, cy);
    // where the lightning will land
    for (i = 0; i < hz.length; i++) {
      var h = hz[i];
      if (h.wait > 0) continue;
      var k = h.t / h.delay, x = h.x - cx, y = h.y - cy, blink = (R.tick >> (k > 0.6 ? 1 : 3)) & 1;
      oval(ctx, x, y, h.r, Math.round(h.r * 0.7), blink ? "rgba(255,236,150,0.38)" : "rgba(242,160,64,0.24)");
      dots(ctx, x, y, h.r, 0.7, 14, R.time * 3, blink ? "#fff4dc" : "#f2c040");
      ctx.fillStyle = "#fff4dc";
      ctx.fillRect(Math.round(x), Math.round(y) - 3, 1, 4); ctx.fillRect(Math.round(x), Math.round(y) + 2, 1, 1);
    }
    drawFwTells(ctx, cx, cy);
    // boss tells
    var b = R.boss;
    if (b && !b.dead && b.spawnT <= 0) {
      if (b.kind === "boss_cone" && b.state >= 1) {
        var bl = (R.tick >> 2) & 1;
        oval(ctx, b.dx - cx, b.dy - cy, 25, 17, bl ? "rgba(255,236,150,0.34)" : "rgba(242,160,64,0.22)");
        dots(ctx, b.dx - cx, b.dy - cy, 25, 0.68, 22, R.time * 2, "#fff4dc");
      } else if (b.kind === "boss_vacuum" && b.state === 0 && b.st < 0.45) {
        ctx.fillStyle = (R.tick >> 2) & 1 ? "#fff4dc" : "#f2c040";
        for (var q = 2; q < 12; q++) ctx.fillRect(Math.round(b.x + b.dx * q * 12 - cx) - 1, Math.round(b.y - 6 + b.dy * q * 12 - cy) - 1, 2, 2);
      }
    }
  }

  function drawPicks(ctx, cx, cy) {
    var ps = R.picks, w = view.w + 8, h = view.h + 8, vet = isVet(R.floor) && has2("turkey");
    plain();
    for (var i = 0; i < ps.length; i++) {
      var p = ps[i], x = p.x - cx, y = p.y - cy;
      if (x < -8 || y < -8 || x > w || y > h) continue;
      var bob = Math.sin(p.t * 5) > 0 ? 1 : 0, key;
      if (p.type === 0) key = p.v >= 5 ? "delve/courage_big" : ((p.t * 6) | 0) & 1 ? "delve/courage_1" : "delve/courage_0";
      else if (p.type === 1) key = "delve/pick_biscuit";
      else if (p.type === 2) key = vet ? "delve2/turkey" : "delve/pick_heart";
      else if (p.type === 4) {
        // a good thing sits in a little pool of light, so it reads as something to walk over to
        var gl = Math.sin(p.t * 4) > 0 ? 10 : 9;
        disc(ctx, Math.round(x), Math.round(y) - 4, gl + 1, "rgba(242,192,64,0.28)");
        disc(ctx, Math.round(x), Math.round(y) - 4, gl - 3, "rgba(255,244,220,0.3)");
        key = GOOD[p.kind].icon; bob *= 2;
      }
      else key = "delve/pick_magnet";
      TB.spr(ctx, key, x, y + 3 - bob, O);
    }
  }

  function drawFx(ctx, cx, cy) {
    var fx = R.fx, i;
    plain();
    for (i = 0; i < fx.length; i++) {
      var f = fx[i], k = f.t / f.life, x = f.x - cx, y = f.y - cy, r;
      switch (f.type) {
        case FX_POP:
          if (f.c === 2) sprS(ctx, "delve/hit_" + Math.min(2, (k * 3) | 0), x, y + 6, 2, false, null, 1);
          else { O.alpha = f.c === 1 ? 0.7 : null; TB.spr(ctx, "delve/hit_" + Math.min(2, (k * 3) | 0), x, y, O); O.alpha = null; }
          break;
        case FX_GOLD:
          // a mastered move: a ring of gold and white sparks, turning as it opens
          r = f.b * (1 - (1 - k) * (1 - k));
          ctx.globalAlpha = clamp(1.3 - k * 1.3, 0, 1);
          for (var gi = 0; gi < 22; gi++) {
            var ga = gi * TAU / 22 + f.a + k * 1.6, gs = gi % 2 ? 2 : k < 0.6 ? 3 : 2;
            ctx.fillStyle = gi % 2 ? "#fff6d0" : "#f8c838";
            ctx.fillRect(Math.round(x + Math.cos(ga) * r) - 1, Math.round(y + Math.sin(ga) * r * 0.82) - 1, gs, gs);
          }
          ctx.globalAlpha = 1;
          break;
        case FX_RING:
          r = f.b * (1 - (1 - k) * (1 - k));
          ctx.globalAlpha = clamp(1.15 - k, 0, 1);
          TB.sprRect(ctx, "delve/bark_ring_" + Math.min(2, (k * 3) | 0), x - r, y - r * 0.82, r * 2, r * 1.64);
          if (f.c) { r *= 0.72; TB.sprRect(ctx, "delve/bark_ring_" + Math.min(2, (k * 3) | 0), x - r, y - r * 0.82, r * 2, r * 1.64); }
          ctx.globalAlpha = 1;
          break;
        case FX_CONE:
          sprRot(ctx, "delve/bark_cone", x + Math.cos(f.a) * (10 + k * (f.b - 14)), y + Math.sin(f.a) * (10 + k * (f.b - 14)), f.a, f.c * (0.7 + 0.7 * k), 1 - k * k);
          if (k > 0.3) sprRot(ctx, "delve/bark_cone", x + Math.cos(f.a) * (10 + (k - 0.3) * (f.b - 14)), y + Math.sin(f.a) * (10 + (k - 0.3) * (f.b - 14)), f.a, f.c * (0.5 + 0.6 * k), 0.7 - k * 0.6);
          break;
        case FX_SPR:
          O.alpha = k > 0.6 ? clamp((1 - k) / 0.4, 0, 1) : null;
          TB.spr(ctx, f.key, x + f.b * f.t, y + f.c * f.t, O);
          O.alpha = null;
          break;
        case FX_TRAIL:
          sprRot(ctx, "delve/zoom_trail", x, y, f.a, 1, 1 - k);
          break;
        case FX_BEAM:
          ctx.globalAlpha = clamp(1.2 - k * 1.2, 0, 1);
          TB.sprRect(ctx, f.key && f.key.indexOf("236,130") > 0 ? "delve/glare_beam" : "delve/sun_beam", x - f.b / 2, Math.min(0, y - 32), f.b, y - Math.min(0, y - 32));
          ctx.globalAlpha = 1;
          oval(ctx, x, y, Math.round(f.b * (1 + k)), Math.round(f.b * 0.6 * (1 + k)), (f.key || "rgba(255,226,120,") + (0.5 * (1 - k)).toFixed(2) + ")");
          break;
        case FX_BOLT:
          if (k < 0.25) { ctx.fillStyle = "rgba(255,255,255,0.10)"; ctx.fillRect(0, 0, view.w, view.h); }
          O.alpha = clamp(1.3 - k * 1.3, 0, 1);
          for (var yy = y; yy > -32; yy -= 31) TB.spr(ctx, "delve/lightning", x + (((yy | 0) >> 3) & 1 ? 1 : -1), yy, O);
          O.alpha = null;
          oval(ctx, x, y, 10, 6, "rgba(255,255,255," + (0.6 * (1 - k)).toFixed(2) + ")");
          break;
        case FX_FW: // a firework going up: coloured lights that open and drift. No flash.
          if (has2("fw_burst_0")) { O.alpha = k > 0.8 ? 0.6 : null; TB.spr(ctx, FW_BURST[f.c > 2 ? 0 : f.c][Math.min(3, (k * 4) | 0)], x, y, O); }
          else { O.alpha = 0.7; TB.spr(ctx, "delve/hit_" + Math.min(2, (k * 3) | 0), x, y, O); }
          O.alpha = null;
          break;
        case FX_SHOCK: // a ring you can feel: thick to begin with, thin by the end
          r = f.b * (1 - (1 - k) * (1 - k) * (1 - k));
          ctx.globalAlpha = clamp(1.4 - k * 1.4, 0, 1);
          dots(ctx, x, y, r, 0.82, clamp((r * 1.5) | 0, 12, 90), f.a, f.key || GOLD, k < 0.35 ? 3 : k < 0.7 ? 2 : 1);
          ctx.globalAlpha = 1;
          break;
        case FX_ARC: // a crescent thrown along a direction: a is where to, b how far, c half how wide
          r = f.b * (1 - (1 - k) * (1 - k));
          ctx.globalAlpha = clamp(1.4 - k * 1.4, 0, 1);
          for (var row = 0; row < 3; row++) {
            ctx.fillStyle = row === 0 ? PALE : f.key || GOLD;
            var rad = r - row * 4, na = Math.max(5, (rad * f.c * 0.5) | 0);
            if (rad > 4) for (var ai = -na; ai <= na; ai++) {
              var aa = f.a + f.c * ai / na, az = Math.abs(ai) > na * 0.7 ? 1 : 3 - row;
              if (az > 0) ctx.fillRect(Math.round(x + Math.cos(aa) * rad), Math.round(y + Math.sin(aa) * rad * 0.9), az, az);
            }
          }
          ctx.globalAlpha = 1;
          break;
        case FX_LION: // the little lion, as it feels from inside: a face of light that comes up over the pup and roars
          var lz = k < 0.12 ? 2 : 3, lw2 = LION[0].length * lz / 2, ly = Math.round(y - 16 - LION.length * lz - k * 8);
          ctx.globalAlpha = clamp(k < 0.15 ? k * 5 : 1.4 - k * 1.4, 0, 0.62);
          for (var lr = 0; lr < LION.length; lr++) for (var lc = 0; lc < LION[lr].length; lc++) {
            var lp = LIONC[LION[lr].charAt(lc)];
            if (lp) { ctx.fillStyle = lp; ctx.fillRect(Math.round(x - lw2) + lc * lz, ly + lr * lz, lz, lz); }
          }
          ctx.globalAlpha = 1;
          break;
        case FX_PILLAR:
          ctx.globalAlpha = clamp(1.1 - k * 1.1, 0, 1) * 0.55;
          var pw2 = Math.max(1, Math.round(f.b * (1 - k * 0.6)));
          ctx.fillStyle = f.key || GOLD; ctx.fillRect(Math.round(x) - pw2, -8, pw2 * 2, Math.round(y) + 8);
          ctx.fillStyle = PALE; ctx.fillRect(Math.round(x) - (pw2 >> 1), -8, pw2 & ~1, Math.round(y) + 8);
          ctx.globalAlpha = 1;
          break;
        case FX_CIRC:
          r = f.b * (1 - (1 - k) * (1 - k));
          ctx.globalAlpha = clamp(1.2 - k, 0, 1);
          dots(ctx, x, y, r, 0.82, clamp((r * 0.9) | 0, 10, 56), f.t, f.key || "#fff4dc", f.a);
          ctx.globalAlpha = 1;
          break;
      }
    }
    plain();
  }

  function drawWorld(ctx) {
    var c = R.cam, sh = R.shake, vet = isVet(R.floor), i;
    var cx = Math.round(c.x + (sh > 0 ? rr(-sh, sh) : 0)), cy = Math.round(c.y + (sh > 0 ? rr(-sh, sh) : 0));
    ctx.fillStyle = vet ? "#27414a" : "#1c1420";
    ctx.fillRect(0, 0, view.w, view.h);
    if (R.mapCanvas) {
      var sx = Math.max(0, cx), sy = Math.max(0, cy), ex = Math.min(PW, cx + view.w), ey = Math.min(PH, cy + view.h);
      if (ex > sx && ey > sy) ctx.drawImage(R.mapCanvas, sx, sy, ex - sx, ey - sy, sx - cx, sy - cy, ex - sx, ey - sy);
    } else {
      var tx0 = Math.max(0, cx >> 4), ty0 = Math.max(0, cy >> 4), tx1 = Math.min(AW - 1, (cx + view.w) >> 4), ty1 = Math.min(AH - 1, (cy + view.h) >> 4);
      O.flip = false; O.img = null; O.alpha = null; O.tl = true;
      for (var ty = ty0; ty <= ty1; ty++) for (var tx = tx0; tx <= tx1; tx++) TB.spr(ctx, R.tiles[ty * AW + tx], tx * T - cx, ty * T - cy, O);
    }
    plain();
    var props = R.props, dl = R.dl, flick = (R.tick >> 3) & 1;
    dl.length = 0;
    for (i = 0; i < props.length; i++) {
      var p = props[i];
      if (p.x - cx < -20 || p.x - cx > view.w + 20) continue;
      if (p.back) TB.spr(ctx, p.key2 && flick ? p.key2 : p.key, p.x - cx, p.y - cy, O);
      else dl.push(p);
    }
    drawGround(ctx, cx, cy);
    drawPicks(ctx, cx, cy);

    // everything that stands up, back to front
    var en = R.en, mx = view.w + 40, my = view.h + 90;
    for (i = 0; i < en.length; i++) {
      var e = en[i], ex2 = e.x - cx, ey2 = e.y - cy;
      if (ex2 < -40 || ey2 < -20 || ex2 > mx || ey2 > my) continue;
      dl.push(e);
    }
    for (i = 0; i < R.comps.length; i++) dl.push(R.comps[i]);
    for (i = 0; R.echoes && i < R.echoes.length; i++) if (R.echoes[i].busy) dl.push(R.echoes[i]);
    // (the player is not in this list: the player is drawn after it, so that nobody stands in front of them.
    // A Jitter on top of the player is still drawn, whole, and the player over it.)
    if (R.chest) dl.push(R.chest);
    if (R.jar) dl.push(R.jar);
    if (R.jampa) dl.push(R.jampa);
    dl.sort(byY);
    var me = R.pl, inFront = 0, over;
    for (i = 0; i < dl.length; i++) {
      var a = dl[i];
      if (a.dk === 0) drawEnemy(ctx, a, cx, cy);
      else if (a.dk === 1) drawDog(ctx, a, cx, cy);
      else if (a.dk === 2) {
        if (propOver(a, me) > 0) { inFront++; continue; } // in front of the player: after the player, and thin
        plain(); TB.spr(ctx, a.key2 && ((R.tick >> 4) & 1) ? a.key2 : a.key, a.x - cx, a.y - cy, O);
      }
      else if (a.dk === 3) {
        plain();
        TB.spr(ctx, "delve/shadow_s", a.x - cx, a.y - cy + 1, O);
        TB.spr(ctx, a.open ? art2("treat_jar_open", art2("treat_jar", "delve/chest_open")) : art2("treat_jar", "delve/chest"), a.x - cx, a.y - cy, O);
        if (!a.open) dots(ctx, a.x - cx, a.y - 10 - cy, 13 + Math.sin(R.time * 4) * 2, 0.9, 12, -R.time, "rgba(242,192,64,0.9)");
      } else if (a.dk === 4) {
        plain();
        var drop = a.t < 0.3 ? Math.round((1 - a.t / 0.3) * 20) : 0;
        TB.spr(ctx, "delve/shadow_s", a.x - cx, a.y - cy + 1, O);
        TB.spr(ctx, a.open ? "delve/chest_open" : "delve/chest", a.x - cx, a.y - cy - drop, O);
      } else if (a.dk === 5) {
        plain();
        TB.spr(ctx, "delve/shadow_s", a.x - cx, a.y - cy + 1, O);
        O.img = a.img;
        TB.spr(ctx, "tibbie/sit_down", a.x - cx, a.y - cy + 2, O);
        plain();
        if (!a.talking) TB.spr(ctx, "items/bubble_exclaim", a.x - cx, a.y - cy - 20 + Math.round(Math.sin(R.time * 5)), O);
      }
    }
    // the player, after everybody: no Jitter, companion or boss is ever drawn over them
    drawDog(ctx, me, cx, cy);
    // and the few things by the walls that really are in front of the player, thin enough to see through
    for (i = 0; inFront > 0 && i < dl.length; i++) {
      var pr = dl[i];
      if (pr.dk !== 2) continue;
      over = propOver(pr, me);
      if (!(over > 0)) continue;
      inFront--;
      plain(); O.alpha = 1 - over * (1 - SEE.propAlpha);
      TB.spr(ctx, pr.key2 && ((R.tick >> 4) & 1) ? pr.key2 : pr.key, pr.x - cx, pr.y - cy, O);
      plain();
    }
    // powers and sparks on top
    for (i = 0; i < R.powers.length; i++) { var pw = R.powers[i], def = POW[pw.id]; if (def.draw) def.draw(pw, ctx, cx, cy); }
    var pl = R.pl, blue = R.blanket > 0;
    if (!R.falling) {
      // each bubble in its own colour, the big rose one outside the small blue one
      for (i = 0; i < R.powers.length; i++) {
        var sp = R.powers[i];
        if (moveKind(sp) !== "shield" || !sp.charge) continue;
        if (sp.id === "shield") blue = true;
        else { plain(); O.alpha = 0.75; TB.spr(ctx, "delve/shield_rose_" + ((R.tick >> 4) & 1), pl.x - cx, pl.y - cy + 11, O); O.alpha = null; }
      }
      if (blue) { plain(); O.alpha = 0.75; TB.spr(ctx, "delve/shield_" + ((R.tick >> 4) & 1), pl.x - cx, pl.y - cy + 8, O); O.alpha = null; }
    }
    if (R.falling > 0) { plain(); TB.spr(ctx, "items/bubble_zzz", pl.x - cx, pl.y - cy - 20 - Math.round((1.7 - R.falling) * 3), O); }
    // the mailbag's slow purple post
    var sh2 = R.shots;
    plain();
    for (i = 0; i < sh2.length; i++) {
      var s2 = sh2[i], wob = (R.tick >> 2) & 1;
      ctx.fillStyle = "rgba(28,20,32,0.3)";
      ctx.fillRect(Math.round(s2.x - cx) - 2, Math.round(s2.y - cy) + 7, 4, 1);
      if (s2.fw) TB.spr(ctx, FW_SPARK[(R.tick >> 3) & 1], s2.x - cx, s2.y - cy, O); // a fountain's spark: its own colour, centred where it counts
      else TB.spr(ctx, "delve/enemy_shot", s2.x - cx, s2.y - cy + 2 + wob, O);
    }
    drawFx(ctx, cx, cy);
    drawSparks(ctx, R.sparks, cx, cy);
    var ts = R.texts;
    for (i = 0; i < ts.length; i++) {
      var t = ts[i];
      TB.text(ctx, t.s, t.x - cx, t.y - cy - t.t * 16, { align: "center", color: t.c, shadow: TB.COL.plum, alpha: clamp(1.6 - t.t * 1.8, 0, 1) });
    }
    // which way to the stairs, the chest, the dog
    if (R.cleared) {
      if (R.stairs) pointer(ctx, R.stairs.x - cx, R.stairs.y - 8 - cy);
      if (R.jar && !R.jar.open) pointer(ctx, R.jar.x - cx, R.jar.y - 10 - cy);
      if (R.chest && !R.chest.open) pointer(ctx, R.chest.x - cx, R.chest.y - 8 - cy);
      if (R.jampa) pointer(ctx, R.jampa.x - cx, R.jampa.y - 10 - cy);
    } else if (R.boss && !R.boss.dead) pointer(ctx, R.boss.x - cx, R.boss.y - 16 - cy);
  }

  // an arrow on the rim of the screen toward something that is off it
  function pointer(ctx, x, y) {
    var top = (view.w < 300 ? 30 : 18) + (R.boss && !R.boss.dead ? 22 : 0), m = 7;
    if (x >= 0 && x < view.w && y >= top && y < view.h - 8) return;
    var px = clamp(x, m, view.w - m), py = clamp(y, top + m, view.h - 12 - m);
    var dx = x - px, dy = y - py, key = Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? "ui/i_arrow_l" : "ui/i_arrow_r") : (dy < 0 ? "ui/i_arrow_u" : "ui/i_arrow_d");
    var bob = (R.tick >> 3) & 1;
    plain(); O.tl = true;
    ctx.fillStyle = "rgba(43,29,42,0.7)"; ctx.fillRect(Math.round(px) - 6, Math.round(py) - 6, 12, 12);
    TB.spr(ctx, key, Math.round(px) - 4 + (key.slice(-1) === "l" ? -bob : key.slice(-1) === "r" ? bob : 0), Math.round(py) - 4 + (key.slice(-1) === "u" ? -bob : key.slice(-1) === "d" ? bob : 0), O);
    plain();
  }

  // ---------------------------------------------------------------- HUD
  // a plate of armor over a small heart: steel round the edge, a glint, and the heart still showing in the middle
  var PLATE = [".oo..oo.", "oSsoosdo", "oSrssrdo", "osrrrrdo", ".osrrdo.", "..osdo..", "...oo...", "........"], STEEL = { o: "#3a3f55", s: "#a9b6cf", S: "#ffffff", d: "#74819e", r: "#d9574a" };
  function plate(ctx, x, y, z) {
    for (var j = 0; j < 8; j++) for (var i = 0; i < 8; i++) { var c = STEEL[PLATE[j].charAt(i)]; if (c) { ctx.fillStyle = c; ctx.fillRect(x + i * z, y + j * z, z, z); } }
  }
  function drawHud(ctx) {
    var narrow = view.w < 300, i, live = R.phase === "play" && !R.cards && !R.cardOut && !R.mast && !ui.busy() && !R.falling && R.fadeOut <= 0;
    ctx.fillStyle = "rgba(43,29,42,0.6)";
    ctx.fillRect(0, 0, view.w, narrow ? 26 : 14);
    // courage
    var n = R.maxHp / 2, pulse = R.healPulse > 0 && ((R.tick >> 2) & 1);
    plain(); O.tl = true;
    for (i = 0; i < n; i++) {
      var v = R.hp - i * 2, x = 3 + i * 9, y = 3 - (pulse && v > 0 ? 1 : 0);
      TB.spr(ctx, v >= 2 ? "ui/i_heart" : "ui/i_heart_empty", x, y, O);
      if (v === 1) { var f = TB.frame("ui/i_heart"); if (f) ctx.drawImage(f.img, f.x, f.y, 4, f.h, x, y, 4, f.h); }
    }
    // armor, over the last of the hearts that are left
    if (R.armor > 0) { var a0 = Math.max(0, Math.min(n, Math.ceil(R.hp / 2)) - R.armor); for (i = 0; i < R.armor; i++) plate(ctx, 3 + (a0 + i) * 9, 3 - (R.armorT > 0 && ((R.tick >> 2) & 1) ? 1 : 0), 1); }
    // cave gear, under the hearts: what is carried, what is worn and how much of it is left
    var bossUp = isBoss(R.floor) && R.boss && !R.boss.dead; // the boss's name and bar hang where these would go
    var gy = bossUp ? (narrow ? 52 : 38) : narrow ? 28 : 16, gx = 3;
    if (R.gear && TB.data && TB.data.gear) TB.data.gearSlotIds.forEach(function (slot) {
      var wid = R.gear[slot];
      if (!wid) return;
      var spent = (wid === "coat" && R.coat <= 0) || (wid === "khata" && !R.khata);
      O.alpha = spent ? 0.35 : null;
      TB.spr(ctx, TB.data.gear[wid].icon, gx, gy, O);
      O.alpha = null;
      var left = wid === "coat" ? (R.coat > 0 ? String(R.coat) : "") : wid === "pouch" ? String(gearAt("pouch", R.gear.wearT).every - R.beans) : "";
      if (left) TB.text(ctx, left, gx + 17, gy + 5, { color: TB.COL.cream, shadow: TB.COL.plum });
      gx += 18 + (left ? TB.measure(left) + 4 : 0);
    });
    if (gx > 3 && narrow) { gx = 3; gy += 17; }   // (on a phone the food has a row of its own)
    // good things at work, and how long each has left
    for (i = 0; i < GOOD_IDS.length; i++) {
      var gid = GOOD_IDS[i], gt = R.boost[gid] || 0;
      if (!(gt > 0) && !(gid === "blanket" && R.blanket)) continue;
      O.alpha = gt > 0 && gt < 2.5 && ((R.tick >> 3) & 1) ? 0.45 : null; // blinks as it runs out
      TB.spr(ctx, GOOD[gid].icon, gx, gy, O);
      O.alpha = null;
      if (gt > 0) { var gs = String(Math.ceil(gt)); TB.text(ctx, gs, gx + 17, gy + 5, { color: TB.COL.gold, shadow: TB.COL.plum }); gx += TB.measure(gs) + 4; }
      else if (R.blanket > 1) { TB.text(ctx, String(R.blanket), gx + 17, gy + 5, { color: TB.COL.cream, shadow: TB.COL.plum }); gx += TB.measure(String(R.blanket)) + 4; }
      gx += 18;
    }
    // biscuits and the pause button, top right
    var bs = String(R.biscuits), bx = view.w - 17 - TB.measure(bs);
    TB.text(ctx, bs, bx, 3, { color: R.biscPulse > 0 ? TB.COL.gold : TB.COL.cream });
    TB.spr(ctx, "ui/i_biscuit", bx - 10, 3 - (R.biscPulse > 0 ? 1 : 0), O);
    ctx.fillStyle = TB.COL.cream;
    ctx.fillRect(view.w - 11, 3, 2, 7); ctx.fillRect(view.w - 7, 3, 2, 7);
    if (live) ui.hot(view.w - 24, 0, 24, 20, pauseMenu);
    // floor and quota, or the boss
    var cx = Math.round(view.w / 2), fy = narrow ? 15 : 3, label = "Floor " + R.floor, lw = TB.measure(label), bw = 44;
    var boss = R.boss && !R.boss.dead ? R.boss : null;
    if (isBoss(R.floor)) {
      TB.text(ctx, label, cx, fy, { align: "center", color: TB.COL.cream });
      if (boss) {
        var by = narrow ? 30 : 18, bbw = Math.min(170, view.w - 24), nm = KINDS[boss.kind].name;
        TB.text(ctx, nm, cx, by, { align: "center", color: TB.COL.cream, shadow: TB.COL.plum, font: "b" });
        TB.bar(ctx, cx - Math.round(bbw / 2), by + 13, bbw, boss.hp / boss.mhp, "ui/bar_fill_red");
      }
    } else {
      // the floor's count: shoo that many and the stairs open
      var cnt = R.cleared ? "open" : Math.min(R.kills, R.quota) + "/" + R.quota, cw = TB.measure(cnt);
      var x0 = cx - Math.round((lw + 5 + bw + 4 + cw) / 2);
      TB.text(ctx, label, x0, fy, { color: TB.COL.cream });
      TB.bar(ctx, x0 + lw + 5, fy + 2, bw, R.cleared ? 1 : R.kills / R.quota, "ui/bar_fill_green");
      TB.text(ctx, cnt, x0 + lw + 5 + bw + 4, fy, { color: R.cleared ? TB.COL.gold : TB.COL.cream });
    }
    // courage motes along the bottom
    TB.bar(ctx, 0, view.h - 5, view.w, R.xp / R.xpNeed, "ui/bar_fill_blue");
    TB.text(ctx, "Lv " + R.level, 3, view.h - 15, { color: TB.COL.cream, shadow: TB.COL.plum });
    plain();

    // banner
    var b = R.banner;
    if (b && !R.cards && !R.cardOut && !R.mast && R.phase === "play") {
      var a = b.t < 0.25 ? b.t / 0.25 : clamp(((b.small ? 2.2 : 2.6) - b.t) / 0.5, 0, 1), yy = Math.round(view.h * 0.26);
      TB.text(ctx, b.title, cx, yy, { font: "b", align: "center", color: TB.COL.cream, shadow: TB.COL.plum, alpha: a });
      if (b.sub) {
        // a long line (a band's name, an old dream counted off) takes a second row on a narrow screen
        if (b.subFor !== b.sub || b.subW !== view.w) { b.subFor = b.sub; b.subW = view.w; b.subL = TB.wrap(b.sub, view.w - 12); }
        for (var bsl = 0; bsl < b.subL.length && bsl < 2; bsl++) TB.text(ctx, b.subL[bsl], cx, yy + 14 + bsl * 10, { align: "center", color: TB.COL.gold, shadow: TB.COL.plum, alpha: a });
      }
    }
    // somebody speaks up
    var q = R.quip;
    if (q && !R.cards && R.phase === "play") {
      var qa = q.t < 0.25 ? q.t / 0.25 : clamp((4.2 - q.t) / 0.5, 0, 1);
      var maxW = Math.min(view.w - 12, 230), lines = TB.wrap(q.who + ": " + q.text, maxW - 12), qh = lines.length * 10 + 7, qw = 0;
      for (i = 0; i < lines.length; i++) qw = Math.max(qw, TB.measure(lines[i]));
      qw += 12;
      var qx = Math.round((view.w - qw) / 2), qy = view.h - 22 - qh;
      if (qx + qw > view.w - 40) qy = view.h - 48 - qh; // clear of the bark button
      ctx.globalAlpha = qa;
      TB.box(ctx, "ui/panel_dark", qx, qy, qw, qh);
      ctx.globalAlpha = 1;
      for (i = 0; i < lines.length; i++) TB.text(ctx, lines[i], qx + 6, qy + 4 + i * 10, { color: TB.COL.cream, alpha: qa });
    }
    // the Big Bark button: for thumbs, and a reminder for keys
    var btx = view.w - 33, bty = view.h - 41;
    var down = ui.isPressed(btx, bty, 28, 28) || R.bigCd > (R.bigCdMax || 3.5) - 0.2;
    plain(); O.tl = true; O.alpha = R.bigCd > 0 ? 0.55 : 0.92;
    TB.spr(ctx, down ? "ui/btn_bark_down" : "ui/btn_bark", btx, bty, O);
    plain();
    if (R.bigCd > 0) {
      var hh = Math.round(24 * (R.bigCd / (R.bigCdMax || 3.5)));
      ctx.fillStyle = "rgba(43,29,42,0.5)";
      ctx.fillRect(btx + 3, bty + 2 + (24 - hh), 22, hh);
    } else if (!input.touch && R.floor === 1 && R.time < 12) TB.text(ctx, "B", btx + 14, bty - 9, { align: "center", color: TB.COL.cream, shadow: TB.COL.plum });
    if (live) ui.hot(btx - 4, bty - 4, 36, 36, null, function (isDown) { if (isDown && R && R.phase === "play" && !R.cards && !ui.busy()) bigBark(); });
    // the thumb stick, where the thumb is
    if (joy.on && live) {
      dots(ctx, joy.sx, joy.sy, 16, 1, 20, 0, "rgba(255,244,220,0.5)");
      // (it lights up when you run, as the valley's does)
      disc(ctx, Math.round(joy.sx + joy.x * (joy.run ? 19 : 14)), Math.round(joy.sy + joy.y * (joy.run ? 19 : 14)), 5, joy.run ? "rgba(255,236,170,0.95)" : "rgba(255,244,220,0.45)");
    }
    if (R.redFlash > 0) {
      ctx.fillStyle = "rgba(210,79,64," + (R.redFlash * 1.1).toFixed(2) + ")";
      ctx.fillRect(0, 0, view.w, 3); ctx.fillRect(0, view.h - 3, view.w, 3); ctx.fillRect(0, 0, 3, view.h); ctx.fillRect(view.w - 3, 0, 3, view.h);
    }
  }

  // ---------------------------------------------------------------- cards: start, level up, the end
  function frame1(ctx, x, y, w, h, color) {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, 1); ctx.fillRect(x, y + h - 1, w, 1); ctx.fillRect(x, y, 1, h); ctx.fillRect(x + w - 1, y, 1, h);
  }
  function backdrop(ctx) {
    plain(); O.tl = true;
    for (var y = 0; y < view.h; y += T) for (var x = 0; x < view.w; x += T) TB.spr(ctx, ((x * 7 + y * 13) >> 4) % 5 === 0 ? "delve/floor_1" : "delve/floor_0", x, y, O);
    plain();
    ctx.fillStyle = "rgba(28,20,32,0.62)";
    ctx.fillRect(0, 0, view.w, view.h);
  }

  function begin() {
    if (R.phase !== "card") return;
    // (in a Story game somebody turns up at once, if the last few dreams all ended out of hearts)
    var help = !!R.ease && (TB.state.delve.soft || 0) >= R.ease.helpAfter && helpersLeft().length > 0;
    var st = TB.state, from = startFrom(startFloors(), R.from), picks = startPicks(from);
    R.from = from;
    st.delve.from = from; // remembered for next time
    TB.store.write();
    wearGear();   // (it may have been changed from the card)
    R.phase = "play";
    sfx("select", 1, 1);
    if (from > R.bestBefore) R.bestBefore = from; // the floor a dream starts on is not a new best: one floor further is
    startFloor(from);
    if (picks > 0) {
      // a dream that starts deeper starts a little grown: the cards come up one by one before the first wave
      R.grant = R.grants = picks;
    }
    // and whoever would have come down after a tenth floor turns up when the cards have got that far (see meeting)
    R.meets = [];
    if (picks > 0 || help) { R.floorBanner = R.banner; R.banner = null; }   // (the floor's own banner waits until then)
    if (help) R.meets.push(picks);
    for (var i = 10; i < from; i += 10) R.meets.push(Math.max(0, picks - startPicks(i + 1)));
  }
  function back() {
    if (R.phase !== "card" || R.exited) return;
    R.exited = true;
    sfx("back", 1, 1);
    var cb = R.onExit;
    if (cb) cb(null);
  }

  function updateStartCard() {
    quietHeld(R.cardHeld); // an arrow still held from the walk to the cave door
    if (R.cardT < 0.3 || ui.busy()) return;
    // with a floor to choose, Up and Down choose it (down is deeper) and Left and Right keep the buttons
    var deep = R.froms.length > 1;
    if (input.pressed("menu") && TB.data.gearIds.some(function (id) { return TB.game.gearTier(id); })) { input.consume("menu"); TB.screens.bag(1); return; }
    if (deep && input.pressed("down")) setFrom(1);
    else if (deep && input.pressed("up")) setFrom(-1);
    if (input.pressed("right") || (!deep && input.pressed("down"))) { R.sel = (R.sel + 1) % 3; sfx("move", 1, 1); }
    if (input.pressed("left") || (!deep && input.pressed("up"))) { R.sel = (R.sel + 2) % 3; sfx("move", 1, 1); }
    if (input.pressed("confirm")) { input.consume("confirm"); if (R.sel === 0) begin(); else if (R.sel === 1) movesMenu(); else back(); }
    else if (input.pressed("cancel")) { input.consume("cancel"); back(); }
  }

  // A face for a card slot (32 by 32, top-left at x,y), for d as makeDog made it: a friend's or a cat's own
  // portrait, a tibbie's put together from its coat. Leo's brother is tucked in at the corner of Leo's.
  function facePortrait(ctx, d, x, y) {
    var def = d.def, key;
    plain();
    key = dogFrame(d, "portrait");
    if (key) { TB.spr(ctx, key, x, y, { tl: true, img: d.img || undefined }); if (d.hat) TB.friendHat(ctx, d.friend, key, d.hat, x, y, false, true); }
    else if (!def.friend) TB.drawPortrait(ctx, def.coat, def.markings, x, y, "happy", def.age === "pup" ? "pup" : null, TB.faceStyle(def));
    else { key = dogFrame(d, "sit"); O.img = d.img; TB.spr(ctx, key, x + 16, y + 28, O); } // a friend whose art is still on its way
    if (d.twin) { plain(); key = dogFrame(d.twin, "sit", R.cardT); O.img = d.twin.img; TB.spr(ctx, key, x + 29, y + 34, O); }
    plain();
  }

  // one of the two arrows beside "Start from floor": a 20 by 20 button (the tap target is a little bigger)
  function fromArrow(ctx, bx, by, dir, on) {
    var down = on && ui.isPressed(bx, by, 20, 20);
    var key = input.touch ? (dir < 0 ? "ui/i_arrow_l" : "ui/i_arrow_r") : dir < 0 ? "ui/i_arrow_u" : "ui/i_arrow_d"; // on a keyboard they are the keys to press
    TB.box(ctx, down ? "ui/button_down" : "ui/button", bx, by, 20, 20);
    TB.spr(ctx, key, bx + 6, by + 6 + (down ? 1 : 0), { tl: true, alpha: on ? 1 : 0.3 });
    if (on) ui.hot(bx - 1, by - 2, 22, 24, function () { setFrom(dir); });
  }
  // "Brave stickers: n", right-aligned at rx, with the sticker itself where there is room for both
  function drawStickers(ctx, rx, ty, n, room) {
    var art = has2("sticker"), full = "Brave stickers: " + n;
    var label = (art ? 19 : 0) + TB.measure(full) <= room ? full : art ? String(n) : "Stickers: " + n;
    var tw = TB.text(ctx, label, rx, ty, { align: "right", color: TB.COL.goldDark });
    if (typeof tw !== "number") tw = TB.measure(label);
    if (art) TB.spr(ctx, "delve2/sticker", rx - tw - 19, ty - 4, { tl: true });
  }

  function drawStartCard(ctx) {
    var st = TB.state, i, members = [{ def: R.pl.def, dog: R.pl, power: R.echoes ? R.echoes[0].power.name : "Bark", note: "you" }];
    for (i = 0; i < R.comps.length; i++) {
      var mc = R.comps[i];
      if (!mc.twinOf) members.push({ def: mc.def, dog: mc, power: mc.power ? mc.power.name : "" });
    }
    // Leo and his brother share a slot (see facePortrait) and a name line, as long a one as there is room for
    for (i = 0; i < members.length; i++) {
      var bro = members[i].dog.twin;
      if (!bro) continue;
      var room = view.w >= 270 ? Math.floor((Math.min(view.w - 8, 304) - 12) / members.length) - 2 : Math.min(view.w - 8, 214) - 60;
      var both = members[i].def.name + " and " + bro.name;
      members[i].def = { name: TB.measure(both) <= room ? both : members[i].def.name + ", " + bro.name };
    }
    backdrop(ctx);
    var n = members.length, cols = view.w >= 270;
    var w = Math.min(view.w - 8, cols ? 304 : 214);
    var owned = TB.data.gearSlotIds.map(function (sl) { return TB.game.gearWorn(sl); }).filter(Boolean);
    var tip = TB.wrap((n > 1 ? "You only move. The pack barks by itself. " + (input.touch ? "The red button" : "B or Space") + " is your Big Bark." : "You only move, and you bark by yourself. " + (input.touch ? "The red button" : "B or Space") + " is your Big Bark.") + " Shoo enough Jitters and the stairs to the next floor open.", w - 18);
    var big = view.h >= 330, rowH = big ? 38 : 20;
    var bodyH = cols ? 72 : n * rowH;
    var charmH = owned.length ? 20 : 12;
    var h = 22 + (cols ? 0 : 11) + bodyH + charmH + tip.length * 10 + 4 + 22 + 6;
    // starting part of the way down (once a big dream has been quieted), and the stickers from the bottom
    var froms = R.froms, stick = braveCount(), fromL = [], fromLab = 0, fromH = 0;
    if (froms.length > 1) {
      var fromPicks = startPicks(R.from), fromW = w - 18 - 74;
      var fromHint = "Start from floor (Up or Down)"; // keyboards get the keys spelt out where the line has room (the arrows show them too)
      fromL = TB.wrap(!input.touch && TB.measure(fromHint) <= fromW ? fromHint : "Start from floor", fromW);
      fromLab = fromL.length;
      fromL = fromL.concat(TB.wrap(fromPicks ? fromPicks + (R.from > 10 && helpersLeft().length ? " cards and a helper to catch up." : " cards to catch up.") : "The whole way down.", fromW));
      fromH = Math.max(24, fromL.length * 10 + 4);
    }
    if (h + fromH > view.h - 4) { h -= tip.length * 10; tip = []; } // a short screen: the choice and the buttons matter more than the reminder
    h += fromH;
    var oneLine = cols && h > view.h; // a shorter one still: one line of each move
    if (oneLine) { h -= 10; bodyH -= 10; }
    var x = Math.round((view.w - w) / 2), y = Math.max(2, Math.round((view.h - h) / 2));
    if (y + h > view.h) y = view.h - h; // whatever else does not fit, the buttons must: they are the only way on by touch
    TB.box(ctx, "ui/panel", x, y, w, h);
    TB.text(ctx, "The Dream Caves", x + 9, y + 5, { font: "b" });
    var best = st.delve.best ? "Best: floor " + st.delve.best : "First time down";
    if (cols) TB.text(ctx, best, x + w - 9, y + 7, { align: "right", color: TB.COL.inkSoft });
    else TB.text(ctx, best, x + 9, y + 19, { color: TB.COL.inkSoft });
    if (stick > 0 && !cols) drawStickers(ctx, x + w - 9, y + 19, stick, w - 18 - TB.measure(best) - 8);
    var cy = y + 22 + (cols ? 0 : 11);
    if (cols) {
      var colW = Math.floor((w - 12) / n);
      for (i = 0; i < n; i++) {
        var m = members[i], mx = x + 6 + i * colW + Math.floor(colW / 2);
        TB.box(ctx, "ui/slot", mx - 18, cy, 36, 36, 4);
        facePortrait(ctx, m.dog, mx - 16, cy + 2);
        TB.text(ctx, m.def.name, mx, cy + 38, { align: "center", color: TB.COL.ink });
        var pl2 = TB.wrap(m.power, colW - 4);
        for (var q = 0; q < pl2.length && q < (oneLine ? 1 : 2); q++) TB.text(ctx, pl2[q], mx, cy + 49 + q * 10, { align: "center", color: TB.COL.blue });
      }
    } else {
      for (i = 0; i < n; i++) {
        var mm = members[i], ry = cy + i * rowH;
        if (big) {
          TB.box(ctx, "ui/slot", x + 8, ry, 36, 36, 4);
          facePortrait(ctx, mm.dog, x + 10, ry + 2);
          TB.text(ctx, mm.def.name, x + 50, ry + 7, { color: TB.COL.ink });
          TB.text(ctx, mm.power, x + 50, ry + 19, { color: TB.COL.blue });
        } else {
          TB.spr(ctx, "ui/i_paw", x + 9, ry + 1, { tl: true });
          TB.text(ctx, mm.def.name, x + 20, ry + 1, { color: TB.COL.ink });
          TB.text(ctx, mm.power, x + 20, ry + 10, { color: TB.COL.blue });
        }
      }
    }
    cy += bodyH + 2;
    // the cave gear that is going down with you. On a wide card the stickers share its row, at the right-hand end
    var stickRoom = stick > 0 && cols ? Math.max(40, w - 18 - Math.max(1, owned.length) * 26 - 6 - TB.measure("Change") - 6) : 0;
    if (owned.length) {
      for (i = 0; i < owned.length; i++) {
        TB.spr(ctx, TB.data.gear[owned[i]].icon, x + 9 + i * 26, cy, { tl: true });
        TB.text(ctx, String(TB.game.gearTier(owned[i])), x + 9 + i * 26 + 16, cy + 8, { color: TB.COL.inkSoft });
      }
    } else TB.text(ctx, "No cave gear on.", x + 9, cy + 1, { color: TB.COL.dim });
    // (a tap on it opens the bag at the cave gear, to change it)
    if (TB.data.gearIds.some(function (id) { return TB.game.gearTier(id); })) {
      // (at the right-hand end, or straight after the pieces when the stickers have that)
      var chw = TB.measure("Change"), chx = stickRoom ? x + 9 + (owned.length ? owned.length * 26 + 2 : TB.measure("No cave gear on.") + 6) : x + w - 9 - chw;
      TB.text(ctx, "Change", chx, cy + (owned.length ? 6 : 1), { color: TB.COL.blue });
      ui.hot(x + 6, cy - 2, chx + chw + 3 - (x + 6), charmH, function () { if (R && R.phase === "card" && !ui.busy()) TB.screens.bag(1); });
    }
    if (stickRoom) drawStickers(ctx, x + w - 9, cy + (owned.length ? 4 : 1), stick, stickRoom);
    cy += charmH;
    for (i = 0; i < tip.length; i++) TB.text(ctx, tip[i], x + 9, cy + i * 10, { color: TB.COL.inkSoft });
    cy += tip.length * 10 + 4;
    if (froms.length > 1) {
      // "Start from floor": the words on the left, [<] n [>] on the right
      var fi = froms.indexOf(R.from), fax = x + w - 9 - 68, fay = cy + Math.floor((fromH - 4 - 20) / 2);
      var fty = cy + Math.max(0, Math.floor((fromH - 4 - fromL.length * 10) / 2)) + 1;
      for (i = 0; i < fromL.length; i++) TB.text(ctx, fromL[i], x + 9, fty + i * 10, { color: i < fromLab ? TB.COL.ink : TB.COL.inkSoft });
      fromArrow(ctx, fax, fay, -1, fi > 0);
      TB.text(ctx, String(R.from), fax + 34, fay + 6, { font: "b", align: "center" });
      fromArrow(ctx, fax + 48, fay, 1, fi < froms.length - 1);
      cy += fromH;
    }
    var bw = Math.floor((w - 28) / 3);
    if (!input.touch && !ui.busy()) TB.box(ctx, "ui/selector", x + 8 + R.sel * (bw + 6) - 2, cy - 2, bw + 4, 20, 4);
    TB.button(ctx, "Begin", x + 8, cy, bw, begin);
    TB.button(ctx, "Moves", x + 14 + bw, cy, bw, function () { if (R.phase === "card" && !ui.busy()) movesMenu(); });
    TB.button(ctx, "Back", x + 20 + 2 * bw, cy, bw, back);
  }

  // one star for Good, up to four for Golden, so nobody has to know which word is better
  var STAR = ["..#..", "#####", ".###.", "##.##"];
  function stars(ctx, x, y, n, col) {
    ctx.fillStyle = col;
    for (var k = 0; k < n; k++) for (var j = 0; j < STAR.length; j++) for (var i = 0; i < 5; i++) if (STAR[j].charAt(i) === "#") ctx.fillRect(x + k * 7 + i, y + 2 + j, 1, 1);
  }

  // how tall a level-up card is: side by side (horiz) the picture is above the words, stacked it is beside them
  function cardH(c, horiz) {
    var h = (horiz ? 32 : 6) + c.tl.length * 12 + (c.rl ? c.rl.length * 10 : 0) + (c.sl ? c.sl.length * 10 : 0) + (c.gl ? c.gl.length * 10 : 0) + c.dn * 10 + 7;
    return !horiz && h < 36 ? 36 : h;
  }
  function drawCards(ctx) {
    var out = R.cards ? null : R.cardOut, cards = R.cards || out.cards, n = cards.length, i, j, ok2 = out ? out.t / out.life : 0;
    ctx.fillStyle = "rgba(28,20,32," + (0.6 * (out ? 1 - ok2 : Math.min(1, R.cardT / 0.15))).toFixed(2) + ")";
    ctx.fillRect(0, 0, view.w, view.h);
    var cw = Math.floor((view.w - 12 - (n - 1) * 4) / n), horiz = cw >= 86 && view.h < 300;
    if (horiz) cw = Math.min(cw, 112); else cw = Math.min(view.w - 10, 214);
    var tw = horiz ? cw - 16 : cw - 46, hs = R.cardHs || (R.cardHs = []), maxH = 0, c, hh;
    // The text is laid out once for this size of screen (c.dn: how many lines of the description are shown).
    // Three long descriptions, one above the other, are taller than a small phone: then the tallest cards lose
    // their last lines and end in an ellipsis, until all three fit. Every move is told in full under "The pack's
    // moves" in the pause menu.
    var fitKey = (tw * 4096 + view.h) * (horiz ? -1 : 1);
    if (cards.fit !== fitKey) {
      cards.fit = fitKey;
      for (i = 0; i < n; i++) { c = cards[i]; c.tw = tw; c.tl = TB.wrap(c.title, tw, "b"); c.dl = TB.wrap(c.desc, tw); c.sl = c.sub ? TB.wrap(c.sub, tw) : null; c.rl = c.rar ? [RARITY[c.rar].name] : null; c.dn = c.dl.length; c.dcut = null;
        c.gl = []; for (j = 0; j < c.gain.length; j++) c.gl = c.gl.concat(TB.wrap(c.gain[j], tw)); }
      for (var room = view.h - 28, tries = 0; tries < 40; tries++) {
        var all = 0, tall = -1, tallH = 0;
        for (i = 0; i < n; i++) {
          hh = cardH(cards[i], horiz);
          all = horiz ? Math.max(all, hh) : all + hh + (i ? 4 : 0);
          if (cards[i].dn > (cards[i].gl.length ? 0 : 2) && hh > tallH) { tall = i; tallH = hh; }
        }
        if (all <= room || tall < 0) break;
        cards[tall].dn--;
      }
      for (i = 0; i < n; i++) {
        c = cards[i];
        if (c.dn && c.dn < c.dl.length) c.dcut = TB.fit ? TB.fit(c.dl[c.dn - 1], tw, undefined, true) : c.dl[c.dn - 1] + "\u2026";
      }
    }
    hs.length = 0;
    for (i = 0; i < n; i++) { hh = cardH(cards[i], horiz); hs.push(hh); if (hh > maxH) maxH = hh; }
    var totalH = horiz ? maxH : 0;
    if (!horiz) for (i = 0; i < n; i++) totalH += hs[i] + 4;
    var top = Math.max(22, Math.round((view.h - totalH) / 2) + 6);
    TB.text(ctx, cards.chest ? "Pick one" : cards.nth ? "To catch up: card " + cards.nth + " of " + R.grants : "Courage level " + R.level, view.w / 2, top - 19, { font: "b", align: "center", color: TB.COL.gold, shadow: TB.COL.plum });
    var x = horiz ? Math.round((view.w - (cw * n + 4 * (n - 1))) / 2) : Math.round((view.w - cw) / 2), y = top;
    var ready = R.cardLock <= 0 && !out;
    for (i = 0; i < n; i++) {
      var cd = cards[i], ch2 = horiz ? maxH : hs[i], sel = i === (out ? out.i : R.sel) && (out || !input.touch), q = RARITY[cd.rar || 0], taken = out && i === out.i;
      // in: one after another from below, a little past and back. out: the rest drop away.
      var ka = out ? 1 : clamp((R.cardT - i * 0.07) / 0.24, 0, 1), y0 = y, ks = 1 - ka;
      y += out ? (taken ? 0 : Math.round(ok2 * ok2 * (view.h - y + 20))) : Math.round(ks * ks * ks * (view.h - y) - Math.sin(ka * Math.PI) * 5 * ka);
      var mx2 = x + cw / 2, my2 = y + ch2 / 2;
      if (cd.rar >= 4 && !out) rays(ctx, mx2, my2, Math.min(cw, ch2) * 0.4, Math.max(cw, ch2) * 0.5 + 22, 16, R.cardT * 0.5, q.col);
      TB.box(ctx, sel ? "ui/panel_light" : "ui/panel", x, y, cw, ch2);
      if (cd.rar) {
        // its colour: a wash, a border two pixels thick, and from Super up a gleam that goes across
        ctx.globalAlpha = 0.13; ctx.fillStyle = q.col; ctx.fillRect(x + 3, y + 3, cw - 6, ch2 - 6); ctx.globalAlpha = 1;
        frame1(ctx, x + 1, y + 1, cw - 2, ch2 - 2, q.col); frame1(ctx, x + 2, y + 2, cw - 4, ch2 - 4, q.col);
        if (cd.rar >= 3) {
          var gl = ((R.cardT * 0.55 + i * 0.3) % 1.6) * (cw + ch2);
          ctx.fillStyle = "rgba(255,255,255,0.35)";
          for (var gy = 3; gy < ch2 - 3; gy += 1) { var gx = Math.round(gl - gy * 0.6); if (gx > 3 && gx < cw - 9) ctx.fillRect(x + gx, y + gy, 5, 1); }
          if (!out && rnd() < (cd.rar > 3 ? 0.35 : 0.15)) spark(R.cardSparks, x + rnd() * cw, y + (rnd() < 0.5 ? 0 : ch2), rr(-12, 12), rr(-30, -8), rr(0.5, 1), rnd() < 0.5 ? PALE : q.col, 2, 0);
        }
      }
      if (sel) frame1(ctx, x - 1, y - 1, cw + 2, ch2 + 2, TB.COL.gold);
      if (sel && cd.rar) frame1(ctx, x - 2, y - 2, cw + 4, ch2 + 4, TB.COL.cream);
      if (taken) {
        if (!out.lit) { out.lit = true; for (j = 0; j < 14 + 12 * (cd.rar || 0); j++) { var sa = rnd() * TAU; spark(R.cardSparks, mx2 + Math.cos(sa) * cw * 0.45, my2 + Math.sin(sa) * ch2 * 0.45, Math.cos(sa) * rr(60, 170), Math.sin(sa) * rr(60, 170), rr(0.3, 0.6), j & 1 ? PALE : cd.rar ? q.col : GOLD, j % 3 ? 2 : 3, 60); } }
        for (j = 0; j < 3; j++) { var gw = Math.round(ok2 * (10 + 8 * j)) + 1; frame1(ctx, x - gw, y - gw, cw + gw * 2, ch2 + gw * 2, j === 1 ? PALE : cd.rar ? q.col : GOLD); }
      }
      var ix = horiz ? x + Math.floor(cw / 2) : x + 20, iy = horiz ? y + 29 : y + Math.floor(ch2 / 2) + 12;
      if (cd.dog) {
        // whoever's move it is, sitting: a tibbie, a friend or a cat. One too big for the card shows a face instead.
        plain();
        var dkey = dogFrame(cd.dog, "sit"), dfr = TB.frame(dkey), dface = dfr && (dfr.w > 30 || dfr.h > 26) ? dogFrame(cd.dog, "portrait") : null;
        if (dface) TB.spr(ctx, dface, ix - 16, horiz ? y + 1 : y + Math.floor((ch2 - 32) / 2), { tl: true });
        else { O.img = cd.dog.img; TB.spr(ctx, dkey, ix, iy, O); }
        plain();
      }
      else { var fr = TB.frame(cd.icon); plain(); if (cd.armor) plate(ctx, ix - 7, iy - 20, 2); else if (fr) TB.spr(ctx, cd.icon, ix, iy - 4 - Math.floor((16 - fr.h) / 2), O); }
      var tx = horiz ? x + 8 : x + 38, ty = horiz ? y + 32 : y + 5;
      for (j = 0; j < cd.tl.length; j++) { TB.text(ctx, cd.tl[j], tx, ty, { font: "b" }); ty += 12; }
      if (cd.rl) for (j = 0; j < cd.rl.length; j++) { TB.text(ctx, cd.rl[j], tx, ty, { color: q.dark }); stars(ctx, tx + TB.measure(cd.rl[j]) + 4, ty + 1, cd.rar, q.dark); ty += 10; }
      if (cd.sl) for (j = 0; j < cd.sl.length; j++) { TB.text(ctx, cd.sl[j], tx, ty, { color: TB.COL.goldDark }); ty += 10; }
      for (j = 0; j < cd.gl.length; j++) { TB.text(ctx, cd.gl[j], tx, ty, { color: "#2f6b33" }); ty += 10; }
      for (j = 0; j < cd.dn; j++) { TB.text(ctx, cd.dcut && j === cd.dn - 1 ? cd.dcut : cd.dl[j], tx, ty, { color: TB.COL.inkSoft }); ty += 10; }
      if (ready) (function (idx) { ui.hot(x, y, cw, ch2, function () { if (R && R.cards && R.cardLock <= 0) { R.sel = idx; pickCard(idx); } }); })(i);
      y = y0;
      if (horiz) x += cw + 4; else y += ch2 + 4;
    }
    drawSparks(ctx, R.cardSparks, 0, 0);
    if (!input.touch && ready && !out) TB.text(ctx, "Arrows to choose, Space to take it", view.w / 2, Math.min(view.h - 16, (horiz ? top + maxH : y) + 3), { align: "center", color: TB.COL.cream, shadow: TB.COL.plum });
  }

  var END_TITLE = { faint: "You wake in the good bed.", bail: "You wake with a start.", woke: "You wake up, rested.", triumph: "You were very brave." };

  // what was brought home, one picture of each thing with how many, right-aligned at rx in `room`; the last found first,
  // and "+n" for the kinds there is no room for
  function haul(ctx, ids, icon, rx, y, room) {
    var kinds = [], many = {}, i, n, t, wide, left;
    for (i = ids.length - 1; i >= 0; i--) { if (!many[ids[i]]) { many[ids[i]] = 0; kinds.push(ids[i]); } many[ids[i]]++; }
    for (i = 0; i < kinds.length; i++) {
      n = many[kinds[i]]; t = n > 1 ? "\u00d7" + n : ""; wide = 17 + (t ? TB.measure(t) + 2 : 0); left = kinds.length - i;
      if (room < wide + (left > 1 ? 16 : 0)) { TB.text(ctx, "+" + left, rx, y + 5, { align: "right", color: TB.COL.inkSoft }); return; }
      if (t) TB.text(ctx, t, rx, y + 7, { align: "right", color: TB.COL.inkSoft });
      TB.spr(ctx, icon(kinds[i]), rx - wide + 1, y + 1, { tl: true });
      rx -= wide + 1; room -= wide + 1;
    }
  }
  function drawEndCard(ctx) {
    var e = R.end, i, lines = [], hasFr = false;
    ctx.fillStyle = "rgba(28,20,32," + clamp(R.cardT * 2, 0, 0.72).toFixed(2) + ")";
    ctx.fillRect(0, 0, view.w, view.h);
    if (R.cardT < 0.35) return;
    for (i = 0; i < R.comps.length; i++) if (R.comps[i].id === "francois") hasFr = true;
    var w = Math.min(view.w - 8, 224), tw = w - 18;
    var title = TB.wrap(END_TITLE[e.outcome] || END_TITLE.woke, tw, "b");
    var note = e.outcome === "faint" ? "It was only a dream. You were quite brave in it."
      : e.outcome === "bail" ? (R.ease && R.ease.keep ? scr("mode.bail", "You woke early. Every biscuit came too.") : "Half the biscuits rolled under the bed.")
      : e.outcome === "triumph" ? (hasFr ? "François stood on his hind legs. He rarely does." : "You get a treat. Everybody gets a treat.")
      : "Everything you found came up with you.";
    var noteL = TB.wrap(note, tw);
    lines.push(["Deepest floor", String(e.floor), R.ease ? "(Story game)" : e.best ? "new best!" : ""]);
    lines.push(["Jitters shooed", String(e.shooed), ""]);
    lines.push(["Biscuits", "+" + e.kept, e.kept < e.got ? "half of " + e.got : ""]);
    // hearts from a deep floor: how many, and whose. told: those lines (on a short screen the last of them goes first)
    var hs = e.hearts, G = TB.game, told = [], toldH = 0;
    if (hs.got.length) lines.push(["Hearts", "+" + hs.got.length, ""]);
    function tell(s, col) { var l = TB.wrap(s, tw); told.push({ l: l, col: col }); toldH += l.length * 10 + 2; }
    var warmed = hs.got.filter(function (id) { return hs.gold.indexOf(id) < 0; });
    if (warmed.length) tell(G.deepSay("trust", warmed), TB.COL.green);
    if (hs.gold.length) tell(G.deepSay("gold", hs.gold), TB.COL.goldDark);
    if (hs.fr) tell(scr("deep.francois", "François was glad to be there."), TB.COL.inkSoft);
    if (hs.full.length) tell(G.deepSay("full", hs.full), TB.COL.inkSoft);
    var resL = e.rescued ? TB.wrap("Jampa is up, and waiting by the cave door.", tw) : []; // one line is wider than a phone
    var extra = (e.items.length ? 20 : 0) + (e.gear.length ? 20 : 0) + (resL.length ? resL.length * 10 + 2 : 0) + toldH;
    var h = 8 + 26 + title.length * 12 + noteL.length * 10 + 6 + lines.length * 11 + extra + 6 + 18 + 7;
    if (h > view.h - 4) { h -= noteL.length * 10; noteL = []; } // a short screen: the numbers matter more than the aside
    while (h > view.h - 4 && told.length) h -= told.pop().l.length * 10 + 2;   // (the row of hearts stays, and the valley tells it again)
    var x = Math.round((view.w - w) / 2), y = Math.max(2, Math.round((view.h - h) / 2));
    if (y + h > view.h) y = view.h - h; // whatever else does not fit, the button must: it is the only way out by touch
    TB.box(ctx, "ui/panel", x, y, w, h);
    // the pack, asleep or pleased with itself: everybody through the one frame helper, each with the room its size asks for
    var dogs = [R.pl].concat(R.comps), sleepy = e.outcome === "faint" || e.outcome === "bail", keys = [], slot = [], total = 0;
    for (i = 0; i < dogs.length; i++) {
      var d = dogs[i];
      keys[i] = dogFrame(d, sleepy ? "sleep" : e.outcome === "triumph" && d.id === "francois" ? "dance" : "happy", R.cardT + i / 6);
      var ef = TB.frame(keys[i]);
      slot[i] = clamp((ef ? ef.w : 24) + 2, 22, 50); total += slot[i];
    }
    var squeeze = Math.min(1, (w - 16) / total), px = x + Math.round(w / 2) - (total * squeeze) / 2; // a big party on a phone stands closer together
    for (i = 0; i < dogs.length; i++) {
      plain(); O.img = dogs[i].img;
      TB.spr(ctx, keys[i], Math.round(px + (slot[i] * squeeze) / 2), y + 31, O);
      px += slot[i] * squeeze;
    }
    plain();
    if (e.outcome === "triumph" && has2("sticker_brave")) TB.spr(ctx, "delve2/sticker_brave", x + w - 14, y + 22, O);
    var cy = y + 34;
    for (i = 0; i < title.length; i++) { TB.text(ctx, title[i], x + w / 2, cy, { font: "b", align: "center" }); cy += 12; }
    for (i = 0; i < noteL.length; i++) { TB.text(ctx, noteL[i], x + w / 2, cy, { align: "center", color: TB.COL.inkSoft }); cy += 10; }
    cy += 6;
    for (i = 0; i < lines.length; i++) {
      var L = lines[i];
      TB.text(ctx, L[0], x + 10, cy, { color: TB.COL.ink });
      var rx = x + w - 10;
      if (L[2]) rx -= TB.text(ctx, L[2], rx, cy, { align: "right", color: L[2] === "new best!" ? TB.COL.red : TB.COL.dim }) + 5;
      TB.text(ctx, L[1], rx, cy, { align: "right", color: TB.COL.goldDark });
      cy += 11;
    }
    if (e.items.length) {
      TB.text(ctx, "In your bag", x + 10, cy + 5, { color: TB.COL.ink });
      haul(ctx, e.items, function (id) { return TB.has("items/" + id) ? "items/" + id : "items/star"; }, x + w - 10, cy, w - 20 - TB.measure("In your bag") - 6);
      cy += 20;
    }
    if (e.gear.length) {
      TB.text(ctx, "Cave gear found", x + 10, cy + 5, { color: TB.COL.ink });
      haul(ctx, e.gear, function (id) { return TB.data.gear[id].icon; }, x + w - 10, cy, w - 20 - TB.measure("Cave gear found") - 6);
      cy += 20;
    }
    for (i = 0; i < resL.length; i++) TB.text(ctx, resL[i], x + w / 2, cy + i * 10, { align: "center", color: TB.COL.green });
    if (resL.length) cy += resL.length * 10 + 2;
    told.forEach(function (t) { t.l.forEach(function (s, k) { TB.text(ctx, s, x + w / 2, cy + k * 10, { align: "center", color: t.col }); }); cy += t.l.length * 10 + 2; });
    cy += 6;
    if (R.cardT > 0.9) TB.button(ctx, "Good dog", x + Math.round(w / 2) - 40, cy, 80, finish);
  }

  function updateEndCard() {
    if (R.cardT < 0.9 || ui.busy()) return;
    if (input.pressed("confirm") || input.pressed("cancel")) { input.consume("confirm"); input.consume("cancel"); finish(); }
  }

  // ---------------------------------------------------------------- a thumb stick of our own
  // The valley's drag stick drops out when a second finger lands on a button; down here that would
  // cost a heart, so the caves track their own pointer.
  var evX = 0, evY = 0;
  function evPos(e) {
    var c = view.canvas, r = c.getBoundingClientRect();
    evX = (e.clientX - r.left) / view.scale; evY = (e.clientY - r.top) / view.scale;
  }
  function hotAt(x, y) {
    var hs = ui.hots;
    for (var i = 0; i < hs.length; i++) { var h = hs[i]; if (x >= h.x && x < h.x + h.w && y >= h.y && y < h.y + h.h) return true; }
    return false;
  }
  function pDown(e) {
    // A finger that went away without a pointerup must not steer for ever: the same pointer coming down
    // again, or a new first finger of the same kind, means the old one is gone.
    if (joy.id !== -1 && (e.pointerId === joy.id || (e.isPrimary && e.pointerType === joy.type))) joyReset();
    if (!R || R.phase !== "play" || joy.id !== -1 || ui.busy() || R.cards) return;
    evPos(e);
    if (hotAt(evX, evY)) return;
    joy.id = e.pointerId; joy.type = e.pointerType; joy.sx = joy.cx = evX; joy.sy = joy.cy = evY; joy.x = 0; joy.y = 0; joy.on = false; joy.d = 0; joy.run = false;
  }
  function pMove(e) {
    if (e.pointerId !== joy.id) return;
    evPos(e);
    var dx = evX - joy.sx, dy = evY - joy.sy, d = Math.sqrt(dx * dx + dy * dy);
    joy.cx = evX; joy.cy = evY;
    if (d > 4) joy.on = true;
    if (!joy.on) return;
    if (d > 28) { joy.sx = evX - (dx / d) * 28; joy.sy = evY - (dy / d) * 28; d = 28; } // the base follows a long drag
    joy.d = d;
    var m = Math.min(1, d / 18);
    if (m < 0.22 || d === 0) { joy.x = 0; joy.y = 0; } else { joy.x = (dx / d) * m; joy.y = (dy / d) * m; }
  }
  function pUp(e) { if (e.pointerId === joy.id) joyReset(); }
  function joyReset() { joy.id = -1; joy.x = 0; joy.y = 0; joy.on = false; joy.d = 0; joy.run = false; }
  function bind() {
    var c = view.canvas;
    if (joy.bound || !c || !c.addEventListener) return;
    c.addEventListener("pointerdown", pDown);
    c.addEventListener("pointermove", pMove);
    c.addEventListener("pointerup", pUp);
    c.addEventListener("pointercancel", pUp);
    if (window.addEventListener) window.addEventListener("blur", joyReset);
    joy.bound = true;
  }
  function unbind() {
    var c = view.canvas;
    joyReset();
    if (!joy.bound || !c || !c.removeEventListener) return;
    c.removeEventListener("pointerdown", pDown);
    c.removeEventListener("pointermove", pMove);
    c.removeEventListener("pointerup", pUp);
    c.removeEventListener("pointercancel", pUp);
    if (window.removeEventListener) window.removeEventListener("blur", joyReset);
    joy.bound = false;
  }

  // ---------------------------------------------------------------- the scene
  var scene = {
    enter: function (opts) {
      newRun(opts || {});
      bind();
      ensureSheet2();
      music(floorTune(1));
    },
    update: function (dt) {
      if (!R) return;
      R.cardT += dt;
      if (R.phase === "card") { updateStartCard(); return; }
      if (R.phase === "end") { updateEndCard(); return; }
      if (ui.busy()) return;
      if (R.fadeOut > 0) { R.fadeOut -= dt; if (R.fadeOut <= 0) startFloor(R.floor + 1); return; }
      if (R.fade > 0) R.fade -= dt * 2.5;
      if (R.cards) { stepSparks(R.cardSparks, dt); updateCards(dt); return; }
      if (R.cardOut) { stepSparks(R.cardSparks, dt); updateFx(dt); R.cardOut.t += dt; if (R.cardOut.t >= R.cardOut.life) R.cardOut = null; return; }
      if (R.mast) { updateMast(dt); return; }
      if (R.mastQ.length && !R.falling) { beginMast(); return; }
      if (meeting(dt)) return;
      // a run begun from a checkpoint is handed its level-ups one at a time, before anything moves
      if (R.grant > 0 && !R.pendingLevels) { R.grant--; R.level++; R.xpNeed = xpNeed(R.level); R.pendingLevels++; }
      if (R.pendingLevels > 0 && !R.falling) { openLevelCards(); if (R.cards) return; }
      if (!R.falling) {
        if (input.pressed("cancel") || input.pressed("menu")) { pauseMenu(); return; }
        if (input.pressed("bark") || input.pressed("confirm")) bigBark();
      }
      step(dt);
    },
    draw: function (ctx) {
      if (!R) { ctx.fillStyle = "#1c1420"; ctx.fillRect(0, 0, view.w, view.h); return; }
      if (R.phase === "card") { drawStartCard(ctx); return; }
      drawWorld(ctx);
      drawHud(ctx);
      var dark = 0;
      if (R.fade > 0) dark = R.fade;
      if (R.fadeOut > 0) dark = Math.max(dark, 1 - R.fadeOut / 0.32);
      if (R.falling > 0) dark = Math.max(dark, (1 - R.falling / 1.7) * 0.7);
      if (dark > 0) { ctx.fillStyle = "rgba(28,20,32," + clamp(dark, 0, 1).toFixed(2) + ")"; ctx.fillRect(0, 0, view.w, view.h); }
      if (R.mast) drawMast(ctx);
      if (R.cards || R.cardOut) drawCards(ctx);
      if (R.phase === "end") drawEndCard(ctx);
    },
    exit: function () {
      unbind();
      R = null;
      if (TB.audio && TB.audio.layer) TB.audio.layer("cave", "deep", false);   // (picked from the Tunes list later, it is the plain tune)
    },
  };

  delve.scene = scene;
  delve.start = function (opts) { TB.setScene(scene, opts || {}); };
  // for tests
  delve.run = function () { return R; };
  delve.end = function (how) { if (R && R.phase === "play") endRun(how || "faint"); };
  delve.goto = function (n) { if (R && R.phase === "play") startFloor(n); };
  // shoo whichever big dream is up, as the last bark would
  delve.bossNow = function () { if (!R || R.phase !== "play" || !R.boss || R.boss.dead) return false; shoo(R.boss); return true; };
  delve.checkpoints = CHECKPOINTS;
  delve.spawn = function (kind, dx, dy) { return R && KINDS[kind] ? spawnEnemy(kind, R.pl.x + (dx || 0), R.pl.y + (dy || 0)) : null; };
  delve.openChest = function () { if (R) openChest(); };   // (for tests)
  delve.kinds = KINDS; delve.powers = POW; delve.good = GOOD;
  delve.dropGood = function (id, dx, dy) { return R && dropGood(R.pl.x + (dx || 0), R.pl.y + (dy || 0), id); };
})();
