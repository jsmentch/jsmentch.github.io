/* Little Lions: the valley scene. Player control, camera, drawing, interactions, balloons, HUD. */
(function () {
  "use strict";
  var TB = window.TB;
  var T = TB.TILE;
  var D = TB.data;
  var game = TB.game, world = TB.world, view = TB.view, ui = TB.ui, input = TB.input;
  var S = game.S;

  var play = (TB.play = {
    cam: { x: 0, y: 0 }, time: 0, fx: [], balloons: [], dogs: {}, people: [], friends: {}, digSpots: [], revealT: 0,
    hudPulse: 0, banner: null, target: null, started: false, saveT: 0, roleT: 0, balloonT: 40, bumpT: 0,
    cutscene: false, gathering: false, fade: 0, fadeDir: 0, fadeCb: null, sniff: null, weather: null,
  });

  function one(a) { return Array.isArray(a) ? TB.pick(a) : a; }
  function thought(key, fallback) { return one(S("thoughts." + key, fallback)); }

  // The mastiffs. Gonpo has the gate and takes the night; he dozes through the middle of the day.
  // Braxton minds the mouth of the Dream Caves and sleeps, lightly, at night.
  var FRIENDS = [
    { id: "gonpo", name: "Gonpo", voice: 0.42, naps: [11, 15] },
    { id: "braxton", name: "Braxton", voice: 0.38, naps: [21.5, 5.5] },
  ];

  // ---------------------------------------------------------------- setup
  play.enter = function () {
    var st = TB.state;
    if (!world.ground) { world.build(); world.renderGround(); }
    seasonal();
    gateFront();
    play.fx = []; play.balloons = []; play.dogs = {}; play.people = []; play.friends = {}; play.started = false;
    play.cutscene = false; play.gathering = false; play.time = 0;
    // nothing from the last visit (or the last game) carries over: no storm in progress, no fade, no stale timers
    play.fright = null; play.forceFright = null; play.holes = []; play.sniff = null; play.banner = null; play.target = null;
    play.fade = 0; play.fadeDir = 0; play.fadeCb = null;
    play.saveT = 0; play.roleT = 0; play.bumpT = 0; play.hudPulse = 0;
    if (!francoisWalking()) play.walkZones = null;
    TB.actors = [];

    game.syncWorn();

    // the player
    var sp = world.spots.player;
    if (!st.x) { st.x = sp.tx * T + 8; st.y = sp.ty * T + 11; }
    var pl = new TB.Dog({ id: "player", name: st.name, coat: st.coat, markings: st.markings, x: st.x, y: st.y, mode: "player", voice: 1.05 });
    pl.dir = st.dir || "down";
    pl.ignoreLock = false;
    if ((st.flags.wearing === "crown" && !TB.inv.count("flower_crown")) || (st.flags.wearing === "headphones" && !TB.inv.count("headphones"))) st.flags.wearing = null;
    pl.accessory = st.flags.wearing || null;
    if (pl.blockedAt(pl.x, pl.y)) { var f = world.nearestFree(Math.floor(pl.x / T), Math.floor(pl.y / T), 12); pl.x = f.tx * T + 8; pl.y = f.ty * T + 11; }
    TB.player = pl;
    TB.actors.push(pl);
    TB.trailReset(pl.x, pl.y);

    // François
    var fs = world.spots.francois.wall;
    var fr = new TB.Dog({ id: "francois", name: "François", coat: TB.FRANCOIS.coat, markings: TB.FRANCOIS.markings, age: "elder", x: fs.tx * T + 8, y: fs.ty * T + 11, mode: "post", voice: 0.62, speed: 34 });
    fr.post = { tx: fs.tx, ty: fs.ty, dir: "down" }; fr.place = "wall"; fr.ignoreLock = true;
    fr.def = TB.FRANCOIS;
    play.francois = fr; play.dogs.francois = fr;
    TB.actors.push(fr);

    // the roster
    var zoneCount = {};
    (D.roster || []).forEach(function (def) {
      var list = world.spots[def.zone];
      var k = zoneCount[def.zone] || 0; zoneCount[def.zone] = k + 1;
      var spot = list && list[k % list.length];
      var dog = new TB.Dog({ id: def.id, name: def.name, coat: def.coat, markings: def.markings, age: def.age, x: 0, y: 0, mode: "home" });
      dog.def = def;
      if (spot) { dog.x = spot.tx * T + 8; dog.y = spot.ty * T + 11; dog.home = { x: dog.x, y: dog.y, r: 26 }; }
      dog.wild = !st.pack[def.id];
      // Jampa waits in the caves until he is brought up (if the caves never loaded, he waits by the door instead)
      if (dog.wild && ((def.zone === "caves" && st.delve.best < 5 && TB.delve && TB.delve.start) || !spot)) dog.hidden = dog.stowed = true;
      if (def.age === "elder") { dog.speed = 28; }
      if (def.age === "pup") { dog.speed = 48; }
      play.dogs[def.id] = dog;
      TB.actors.push(dog);
    });

    // people
    [["monk", "The monk"], ["cook", "The cook"], ["trader", "The trader"], ["gardener", "The gardener"], ["kid", "The village kid"], ["granny", "Granny"]].forEach(function (p) {
      var s = world.spots[p[0]];
      if (!s || !TB.has("chars/" + p[0] + "_0")) return;
      var person = new TB.Person({ id: p[0], name: p[1], key: p[0], x: s.tx * T + 8, y: s.ty * T + 13 });
      world.setSolid(s.tx, s.ty, true);
      play.people.push(person);
      TB.actors.push(person);
    });

    // the big dogs: two tiles wide, and nobody walks through them
    FRIENDS.forEach(function (f) {
      var s = world.spots[f.id];
      if (!s || !TB.has("friends/" + f.id + "_sit_0")) return;
      var friend = new TB.Friend({ id: f.id, name: f.name, key: f.id, voice: f.voice, naps: f.naps, x: (s.tx + 1) * T, y: s.ty * T + 13 });
      world.setSolid(s.tx, s.ty, true); world.setSolid(s.tx + 1, s.ty, true);
      play.friends[f.id] = friend;
      play.people.push(friend);
      TB.actors.push(friend);
    });

    // decorations saved from earlier (clear the last visit's first: their objects, solid tiles, lights and acts)
    world.objects = world.objects.filter(function (o) {
      if (!o.decorRef) return true;
      if (o.layer === 1) world.setSolid(o.tx, o.ty, false);
      return false;
    });
    world.lights = world.lights.filter(function (l) { return !(l.obj && l.obj.decorRef); });
    world.acts = world.acts.filter(function (a) { return a.type !== "decor"; });
    st.decor.forEach(function (d) { play.addDecor(d); });
    world.objects.sort(function (a, b) { return a.sy - b.sy; });

    play.newDay(true);
    game.assignRoles(true);
    game.updateFrancois();
    Object.keys(play.dogs).forEach(function (id) {
      var d = play.dogs[id];
      if (d.mode === "post" && d.post) { d.x = d.post.tx * T + 8; d.y = d.post.ty * T + 11; d.setState("sit"); }
      if (d.mode === "follow") { d.x = pl.x; d.y = pl.y; }
    });
    keepHours();
    play.cam.x = pl.x - view.w / 2; play.cam.y = pl.y - view.h / 2;
    clampCam();
    play.started = true;
    play.zoneId = world.zoneAtPx(pl.x, pl.y).id;
    play.balloonT = st.flags.intro ? 50 + Math.random() * 60 : 1e9;
    if (TB.audio && TB.audio.music) TB.audio.music(TB.time.isNight() ? "night" : "valley");

    if (!st.flags.intro) play.intro();
    else {
      var away = game.awayEarnings();
      if (away.earned > 0 && away.mins > 2) {
        st.biscuits += away.earned;
        var hrs = away.mins >= 90 ? Math.round(away.mins / 60) + " hours" : Math.max(1, Math.round(away.mins)) + " minutes";
        TB.say(["While you were away (" + hrs + "), the pack kept watch.", "The lookouts earned " + away.earned + " biscuits." + (away.capped ? " Then they fell asleep." : "")], { who: TB.whoDog(fr, "happy") });
      }
    }
    st.started = true;
    TB.store.write();
  };

  // In December a tree goes up in the courtyard, on a red quilt. (The real François slept on the tree skirt.)
  function seasonal() {
    var now = new Date(), m = now.getMonth(), day = now.getDate();
    if (!(m === 11 || (m === 0 && day <= 6))) return;
    if (world.objects.some(function (o) { return o.id === "xmas"; })) return;
    var src = TB.frame("nature/pine_0");
    if (!src) return;
    var c = document.createElement("canvas");
    c.width = 32; c.height = 64;
    var x = c.getContext("2d");
    // the quilt: a red ellipse with a stitched rim
    var rows = [[9, 14], [5, 22], [3, 26], [2, 28], [2, 28], [3, 26], [5, 22], [9, 14]];
    rows.forEach(function (r, i) {
      x.fillStyle = "#2b1d2a"; x.fillRect(r[0] - 1, 52 + i, r[1] + 2, 1);
      x.fillStyle = i < 2 ? "#e0685a" : i > 5 ? "#9c2f36" : "#c8423c"; x.fillRect(r[0], 52 + i, r[1], 1);
    });
    x.fillStyle = "#f6d98a";
    for (var q = 4; q < 28; q += 4) x.fillRect(q, 55 + (q % 8 === 0 ? 0 : 1), 1, 1);
    x.drawImage(src.img, src.x, src.y, 32, 48, 0, 8, 32, 48);
    // ornaments, only where there is tree
    var data = x.getImageData(0, 0, 32, 64).data, cols = ["#f2c040", "#e0483e", "#6fb6ff", "#fff4dc"], rr = TB.rng(1225), n = 0;
    for (var tries = 0; tries < 400 && n < 16; tries++) {
      var ox = 5 + rr.int(22), oy = 16 + rr.int(30), k = (oy * 32 + ox) * 4;
      if (data[k + 3] < 255 || data[k + 1] < 60 || data[k + 1] < data[k]) continue;
      x.fillStyle = "#2b1d2a"; x.fillRect(ox - 1, oy, 3, 1); x.fillRect(ox, oy - 1, 1, 3);
      x.fillStyle = cols[n % cols.length]; x.fillRect(ox, oy, 1, 1);
      n++;
    }
    var star = TB.frame("items/star");
    if (star) x.drawImage(star.img, star.x, star.y, 16, 16, 10, 0, 12, 12);
    TB.sheets.season = { img: c, frames: { tree: { x: 0, y: 0, w: 32, h: 64, ax: 16, ay: 58 } } };
    // open courtyard either side of the middle; the last two are spares (there the tree stands in front of a brazier)
    var spots = [[53, 17], [45, 17], [44, 15], [52, 15]], at = null;
    for (var i = 0; i < spots.length && !at; i++) if (treeFits(spots[i][0], spots[i][1])) at = spots[i];
    if (!at) return;
    world.addObject("season/tree", at[0], at[1], { id: "xmas", act: { type: "sign", id: "xmas", tx: at[0], ty: at[1] + 1 }, light: { r: 30, h: 24 } });
    world.setSolid(at[0], at[1], true);
  }

  // The tree wants open ground with room to stand in front of it, clear of signs and wheels, of every home spot
  // (it is solid: a dog whose spot it took could never move) and of decorations saved earlier, which are not in the world yet.
  function treeFits(tx, ty) {
    if (world.isSolid(tx, ty) || world.isSolid(tx, ty + 1) || world.actNear(tx * T + 8, ty * T + 8, 24)) return false;
    var ok = true;
    Object.keys(world.spots).forEach(function (k) {
      var s = world.spots[k];
      (Array.isArray(s) ? s : s.tx !== undefined ? [s] : Object.keys(s).map(function (q) { return s[q]; })).forEach(function (p) {
        if (Math.abs(p.tx - tx) <= 1 && Math.abs(p.ty - ty) <= 1) ok = false;
      });
    });
    (TB.state.decor || []).forEach(function (d) { if (d.tx === tx && (d.ty === ty || d.ty === ty + 1)) ok = false; });
    return ok;
  }

  // The gatehouse is baked into the ground, so a dog in its passage would be painted across the lion and the roof.
  // This is its front again with the archway cut out; it is drawn in the y-sorted pass, so whoever is in the passage
  // shows only through the arch, and rises from behind the front as they come up onto the wall.
  // The cut is read off structures/gate (48x64): the opening is columns 16 to 31 from row 39 down, and narrows above that.
  // The top 16 rows lie on the wall-top tile row, where dogs sit and walk in front of the roof: those are left alone.
  var GATE_ARCH = [[34, 22, 4], [35, 20, 8], [36, 18, 12], [37, 18, 12], [38, 17, 14]]; // row, first column, width
  function gateFront() {
    var i, src;
    if (play.gate !== undefined) return;
    play.gate = null;
    src = TB.frame("structures/gate");
    if (!src || src.w !== 48 || src.h !== 64) return;
    for (i = 0; i < world.objects.length; i++) if (world.objects[i].key === "structures/gate") play.gate = world.objects[i];
    if (!play.gate) return;
    var c = document.createElement("canvas");
    c.width = 48; c.height = 64;
    var x = c.getContext("2d");
    x.drawImage(src.img, src.x, src.y, 48, 64, 0, 0, 48, 64);
    for (i = 0; i < GATE_ARCH.length; i++) x.clearRect(GATE_ARCH[i][1], GATE_ARCH[i][0], GATE_ARCH[i][2], 1);
    x.clearRect(16, 39, 16, 25);
    x.clearRect(0, 0, 48, T);
    TB.sheets.gatefront = { img: c, frames: { front: { x: 0, y: 0, w: 48, h: 64, ax: src.ax, ay: src.ay } } };
  }

  // Some tibbies keep their own hours. A wild one marked "night" stays out of sight while the sun is up,
  // so it cannot be seen, tapped or talked to, and is back on its spot when night falls.
  function keepHours() {
    var night = TB.time.isNight();
    Object.keys(play.dogs).forEach(function (id) {
      var d = play.dogs[id], away;
      if (!d.def || d.def.when !== "night" || d.stowed) return;
      away = !!d.wild && !night;
      if (d.hidden && !away && d.home) { d.x = d.home.x; d.y = d.home.y; d.path = null; }
      d.hidden = away;
    });
  }

  play.exit = function () { play.save(); };

  play.save = function () {
    var st = TB.state, pl = TB.player;
    if (pl) { st.x = pl.x; st.y = pl.y; st.dir = pl.dir; }
    TB.store.write();
  };

  play.newDay = function () {
    var st = TB.state;
    play.digSpots = world.digSpotsFor(st.day).filter(function (s) { return !st.dug[s.id]; });
    world.forage.forEach(function (o) { o.key = game.forageReady(o.act) ? o.act.fullKey : (o.act.emptyKey || null); o.hidden = !o.key; });
  };

  // ---------------------------------------------------------------- decor
  var DECOR = {
    cushion: { keys: ["structures/cushion_red", "structures/cushion_blue", "structures/cushion_gold"], layer: 0, seat: true, oy: 12 },
    dog_bed: { keys: ["structures/dog_bed"], layer: 0, seat: true, bed: true, oy: 13 },
    rug: { keys: ["structures/rug"], layer: 0, oy: 14 },
    flowerpot: { keys: ["structures/flowerpot_0", "structures/flowerpot_1"], layer: 1, solid: true },
    lantern: { keys: ["structures/lantern_off"], layer: 1, solid: true, light: true },
    flags: { keys: ["structures/flags_0"], layer: 2, oy: -18, anim: ["structures/flags_0", "structures/flags_1"] },
  };
  play.addDecor = function (d) {
    var def = DECOR[d.type];
    if (!def) return;
    var o = world.addObject(def.keys[(d.v || 0) % def.keys.length], d.tx, d.ty, {
      layer: def.layer, solid: !!def.solid, oy: def.oy, reserve: false, frames: def.anim, fps: 3,
      act: { type: "decor", decor: d }, light: def.light ? { r: 40 } : null, id: def.light ? "lantern" : null,
    });
    o.decorRef = d; o.dynamic = true; o.seat = def.seat; o.bed = def.bed;
    return o;
  };
  play.placeDecor = function (itemId) {
    var st = TB.state, pl = TB.player, type = D.items[itemId].decor;
    var dx = pl.dir === "left" ? -1 : pl.dir === "right" ? 1 : 0, dy = pl.dir === "up" ? -1 : pl.dir === "down" ? 1 : 0;
    var tx = Math.floor(pl.x / T) + dx, ty = Math.floor((pl.y - 3) / T) + dy;
    var z = world.zoneAt(tx, ty), t = world.terrainAt(tx, ty);
    if (z.id !== "courtyard" || world.isSolid(tx, ty) || ty > 21 || ty < 12 || (t !== world.T.STONE && t !== world.T.GRASS && t !== world.T.MEADOW)) {
      TB.toast("Not here. Decorations go on open ground in the monastery courtyard.", null, 3); TB.sfx("nope"); return false;
    }
    if (st.decor.some(function (d) { return d.tx === tx && d.ty === ty; })) { TB.toast("Something is already there.", null, 2); TB.sfx("nope"); return false; }
    if (!TB.inv.take(itemId)) return false;
    var d = { type: type, item: itemId, tx: tx, ty: ty, v: TB.randInt(3) };
    st.decor.push(d);
    play.addDecor(d);
    // a lantern or flower pot makes its tile solid: nudge whoever is standing in it (the player included) onto free ground
    TB.actors.forEach(function (a) {
      if (a.person || a.hidden || !world.boxBlocked(a.x, a.y - 3, 4, 3, true)) return;
      var f = world.nearestFree(Math.floor(a.x / T), Math.floor((a.y - 3) / T));
      a.x = f.tx * T + 8; a.y = f.ty * T + 11; a.path = null; a.auto = null;
    });
    world.objects.sort(function (a, b) { return a.sy - b.sy; });
    TB.sfx("plant");
    play.burst(tx * T + 8, ty * T + 8, "nature/sparkle_0", 4);
    return true;
  };
  play.removeDecor = function (d) {
    var st = TB.state;
    st.decor = st.decor.filter(function (x) { return x !== d; });
    world.objects = world.objects.filter(function (o) {
      if (o.decorRef !== d) return true;
      if (o.layer === 1) world.setSolid(o.tx, o.ty, false);
      return false;
    });
    world.lights = world.lights.filter(function (l) { return !l.obj || l.obj.decorRef !== d; });
    world.acts = world.acts.filter(function (a) { return a.decor !== d; });
    TB.inv.add(d.item, 1);
    TB.sfx("pick");
  };
  play.freeSeat = function (dog) {
    var seats = world.objects.filter(function (o) { return (o.seat || o.id === "bed") && !o.taken; });
    if (!seats.length) return null;
    var o = TB.pick(seats);
    if (TB.occupied(o.tx, o.ty, dog)) return null;
    return { tx: o.tx, ty: o.ty, x: o.x, y: o.y - 2, bed: o.bed || o.id === "bed" };
  };

  // ---------------------------------------------------------------- effects
  play.floater = function (text, x, y, color) { play.fx.push({ kind: "text", text: text, x: x, y: y, vy: -14, life: 1.2, t: 0, color: color || TB.COL.cream }); };
  play.burst = function (x, y, key, n, kind) {
    if (kind === "water") { for (var k = 0; k < 6; k++) play.fx.push({ kind: "drop", x: x - 5 + Math.random() * 10, y: y - 6, vx: 0, vy: 30 + Math.random() * 20, life: 0.4, t: 0 }); return; }
    for (var i = 0; i < n; i++) {
      var a = Math.random() * Math.PI * 2, s = 14 + Math.random() * 22;
      play.fx.push({ kind: "spr", key: key, x: x, y: y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 26, g: 60, life: 0.8 + Math.random() * 0.4, t: 0 });
    }
  };
  play.wallCoin = function (n) {
    // a little "+n" over one of the lookouts, if any are on screen
    var ids = Object.keys(play.dogs).filter(function (id) { var d = play.dogs[id]; return d.mode === "post" && !d.wild && onScreen(d.x, d.y); });
    if (!ids.length) return;
    var d = play.dogs[TB.pick(ids)];
    play.floater("+" + n, d.x, d.y - 20, TB.COL.gold);
  };
  function onScreen(x, y) { return x > play.cam.x - 10 && x < play.cam.x + view.w + 10 && y > play.cam.y - 10 && y < play.cam.y + view.h + 20; }
  play.fadeTo = function (cb) { play.fadeDir = 1; play.fadeCb = cb; };

  function clampCam() {
    var c = play.cam;
    c.x = TB.clamp(c.x, 0, Math.max(0, world.W * T - view.w));
    c.y = TB.clamp(c.y, 0, Math.max(0, world.H * T - view.h));
    if (world.W * T < view.w) c.x = Math.round((world.W * T - view.w) / 2);
    if (world.H * T < view.h) c.y = Math.round((world.H * T - view.h) / 2);
  }

  // ---------------------------------------------------------------- intro and ending
  play.intro = function () {
    var st = TB.state, fr = play.francois, pl = TB.player;
    play.cutscene = true;
    var fs = world.spots.francois.wall;
    pl.x = (fs.tx + 1) * T + 8; pl.y = (fs.ty - 2) * T + 11; pl.dir = "down";
    var lines = S("francois.intro", [
      "Ah. You made it up the hill. Good.",
      "I am François. Head Lookout. I keep watch on this wall.",
      "Tibbies have always kept watch here. We see far. We bark. The big dogs do the rest.",
      "But the wall is nearly empty now. The little lions are scattered across the valley.",
      "Find them, {name}. Bring them home.",
    ]).map(function (l) { return game.fmt(l, { name: st.name }); });
    setTimeout(function () {
      TB.say(lines, {
        who: TB.whoDog(fr), onDone: function () {
          st.flags.intro = 1;
          play.cutscene = false;
          play.balloonT = 16;
          TB.toast(input.touch ? "Drag to walk. Tap things to use them." : "Arrows or WASD to walk, Shift to run. E or Space to talk.", "ui/i_paw", 6);
          setTimeout(function () { TB.toast(input.touch ? "The buttons bark, sniff and sit." : "B barks, Q sniffs for buried things, X sits, Tab opens the menu.", "ui/i_paw", 7); }, 6500);
          TB.store.write();
        },
      });
    }, 900);
  };

  play.ending = function () {
    var st = TB.state, fr = play.francois, pl = TB.player;
    play.cutscene = true; play.gathering = true;
    play.fadeTo(function () {
      st.followers = [];
      st.clock = 18.9 * 60;
      game.assignRoles(true);
      var fs = world.spots.francois.wall;
      fr.mode = "post"; fr.post = { tx: fs.tx, ty: fs.ty, dir: "down" }; fr.x = fs.tx * T + 8; fr.y = fs.ty * T + 11; fr.setState("sit"); fr.path = null;
      Object.keys(play.dogs).forEach(function (id) {
        var d = play.dogs[id];
        if (d.post && d.mode === "post") { d.x = d.post.tx * T + 8; d.y = d.post.ty * T + 11; d.path = null; d.setState("sit"); d.dir = "down"; }
      });
      pl.x = (fs.tx + 1) * T + 8; pl.y = fs.ty * T + 11; pl.dir = "down"; pl.setState("sit");
      if (TB.audio && TB.audio.music) TB.audio.music("ending");
      setTimeout(function () {
        var lines = S("francois.sunset", [
          "Look at that. A full wall.",
          "Every little lion, home. I counted twice.",
          "You did this, {name}. I only pointed.",
          "The valley is in good paws now.",
          "As for me, I will be right here. I keep watch. Always.",
          "Now sit. The light is good. Watch with me a while.",
        ]).map(function (l) { return game.fmt(l, { name: st.name }); });
        TB.say(lines, {
          who: TB.whoDog(fr, "happy"), onDone: function () {
            Object.keys(play.dogs).forEach(function (id, i) { var d = play.dogs[id]; if (!d.wild) setTimeout(function () { d.setState("happy"); d.say("bubble_heart", 3); TB.sfx("bark", { pitch: d.voice }); }, i * 120); });
            setTimeout(function () { TB.screens.dedication(function () {
              st.seenEnding = true;
              play.cutscene = false; play.gathering = false;
              Object.keys(play.dogs).forEach(function (id) { var d = play.dogs[id]; if (d.state === "happy") d.setState("sit"); });
              pl.setState("idle");
              TB.toast("François will walk as far as you like now. Just ask him.", "items/heart", 7);
              if (TB.audio && TB.audio.music) TB.audio.music("valley");
              TB.store.write();
            }); }, 3200);
          },
        });
      }, 1200);
    });
  };

  // ---------------------------------------------------------------- talking
  var TREATS = [["green_bean", "bean", 8], ["cheese", "cheese", 6], ["turkey", "turkey", 10]];

  function francoisWalking() { return TB.state.followers.indexOf("francois") >= 0; }

  function talkFrancois(fr) {
    var st = TB.state, who = TB.whoDog(fr);
    if (!st.flags.intro) return;
    if (TB.packSize() >= TB.TOTAL && !st.seenEnding) { play.ending(); return; }
    if (play.fright && !play.fright.comforted) {
      TB.say([one(S("francois." + (play.fright.kind === "storm" ? "storm" : "fireworks"), ["I don't care for this. Sit with me."]))], {
        who: TB.whoDog(fr, "worried"), onDone: function () { TB.toast("Sit beside him for a while.  (" + (input.touch ? "the sit button" : "X") + ")", "items/heart", 4); },
      });
      return;
    }
    if (st.flags.milestone) {
      var n = st.flags.milestone;
      st.flags.milestone = 0;
      var lines = (S("francois.pack_milestones." + n, []) || []).slice();
      // the caves briefing, once, even when the pack went past four between two talks
      if (n >= 4 && !st.flags.cavesTold && !st.delve.runs && !st.pack.jampa && st.delve.best < 5) { st.flags.cavesTold = 1; lines = lines.concat(S("francois.caves_intro", [])); }
      if (lines.length) { TB.say(lines, { who: who }); return; }
    }
    // one-time remarks about the bottom of the caves
    if (st.delve.best >= 20 && !st.flags.vetDone) { st.flags.vetDone = 1; st.flags.vetTold = 1; TB.say([one(S("francois.vet_done", ["You went all the way through. Here."]))], { who: TB.whoDog(fr, "happy"), onDone: function () { game.earn(40, false, fr.x, fr.y - 18); } }); return; }
    if (st.delve.best >= 12 && !st.flags.vetTold) { st.flags.vetTold = 1; TB.say([one(S("francois.vet", ["There is a waiting room down there. Bark at everything in it."]))], { who: TB.whoDog(fr, "worried") }); return; }

    var opts = [{ label: "Chat", onPick: function () { chatFrancois(fr); } }];
    TREATS.forEach(function (t) {
      if (TB.inv.count(t[0]) > 0) opts.push({ label: "Give " + D.items[t[0]].name.toLowerCase(), right: "×" + TB.inv.count(t[0]), icon: D.itemIcon(t[0]), onPick: function () { giveTreat(fr, t); } });
    });
    if (francoisWalking()) opts.push({ label: "Back to the wall", onPick: function () { endWalk(true); } });
    else opts.push({ label: "Walk?", onPick: function () { startWalk(fr); } });
    if (fr.place === "pingpong" && TB.dist(fr.x, fr.y, world.spots.francois.pingpong.tx * T + 8, world.spots.francois.pingpong.ty * T + 11) < 20) opts.push({ label: "Ping pong", onPick: askPingPong });
    TB.menu({ title: "François", items: opts, width: 150, desc: false });
  }

  function chatFrancois(fr) {
    var st = TB.state;
    var pool = fr.place === "cafe" && !francoisWalking() ? S("francois.idle_cafe", ["Outdoor dining. The only civilised way to eat."]) : S("francois.idle_wall", ["Nothing to report. That is the best kind of report."]);
    if (st.seenEnding && Math.random() < 0.5) pool = S("francois.after", pool);
    TB.say([one(pool)], { who: TB.whoDog(fr) });
  }

  function giveTreat(fr, t) {
    var st = TB.state, id = t[0];
    if (st.flags["treat_" + id] === st.day) { TB.say([one(S("francois.treat_full", ["Ask me tomorrow."]))], { who: TB.whoDog(fr, "sleepy") }); return; }
    TB.inv.take(id);
    st.flags["treat_" + id] = st.day;
    st.flags.treats = (st.flags.treats || 0) + 1;
    if (id === "green_bean") st.flags.beans = (st.flags.beans || 0) + 1;
    // the tibbie dance: up on his hind legs. He rarely does it.
    var dance = st.flags.treats % 5 === 0 || (id === "turkey" && !st.flags.danced);
    var wasFrozen = fr.frozen;
    fr.frozen = true;
    fr.setState(dance ? "dance" : "happy"); fr.say("bubble_heart", 2.5);
    TB.sfx("heart");
    var lines = [one(S("francois." + t[1], ["For me? You understand me completely."]))];
    if (dance) lines.push(one(S("francois.dance", ["I don't do that often."])));
    TB.say(lines, {
      who: TB.whoDog(fr, "happy"), onDone: function () {
        fr.frozen = wasFrozen;
        game.earn(t[2] + (dance ? 10 : 0), false, fr.x, fr.y - 18);
        if (fr.state === "happy" || fr.state === "dance") fr.setState("sit");
        if (dance && !st.flags.danced) { st.flags.danced = 1; TB.toast("François did the tibbie dance. He doesn't do that for just anyone.", "items/star", 6); }
      },
    });
  }

  function startWalk(fr) {
    var st = TB.state;
    if (!st.seenEnding && TB.packSize() < 2) { TB.say([one(S("francois.walk_no", ["Someone must stay on the wall. Bring one more home first."]))], { who: TB.whoDog(fr) }); return; }
    if (!st.seenEnding && st.flags.walkDay === st.day) { TB.say([one(S("francois.walk_done", ["One walk a day. Ask me tomorrow."]))], { who: TB.whoDog(fr) }); return; }
    st.flags.walkDay = st.day; st.flags.walkLeft = 330;
    st.stats.walks = (st.stats.walks || 0) + 1;
    play.walkZones = {}; play.walkZones[play.zoneId] = 1;
    fr.tilt = true;
    TB.say([one(S("francois.walk_start", ["A walk? Yes. Yes, I'll come."]))], {
      who: TB.whoDog(fr, "tilt"), onDone: function () {
        fr.tilt = false;
        st.followers.push("francois");
        fr.say("bubble_heart", 2);
        game.assignRoles(false);
        TB.toast("François is walking with you.", "items/heart", 3.5);
      },
    });
  }

  function endWalk(spoken) {
    var st = TB.state, fr = play.francois, i = st.followers.indexOf("francois");
    if (i < 0) return;
    st.followers.splice(i, 1);
    fr.place = null;
    game.assignRoles(false); game.updateFrancois();
    // the walk pays once a day, however often he is asked after the ending
    if (st.flags.walkPaid !== st.day) { st.flags.walkPaid = st.day; game.earn(10, false, fr.x, fr.y - 18); }
    var line = one(S("francois.walk_end", ["That was a proper walk. Back to work."]));
    if (spoken) TB.say([line], { who: TB.whoDog(fr, "happy") });
    else TB.toast("François: " + line, "items/bubble_heart", 5.5);
  }

  function walkTick(secs) {
    var st = TB.state;
    if (!francoisWalking() || play.fright) return;
    if (st.seenEnding) return;
    st.flags.walkLeft = (st.flags.walkLeft || 0) - secs * TB.time.perSecond;
    if (st.flags.walkLeft <= 0 || TB.time.isNight()) endWalk(false);
  }

  function walkZone(z) {
    if (!francoisWalking() || !play.walkZones || play.walkZones[z]) return;
    play.walkZones[z] = 1;
    var l = S("francois.walk_zone." + z, null);
    if (l) { play.francois.say("bubble_note", 2.5); TB.toast("François: " + l, "items/bubble_note", 6); }
  }

  // ---------------------------------------------------------------- thunder and fireworks
  // François does not care for either. Sit beside him until it passes.
  function frightPlan(day) {
    if (day < 2) return null;
    var r = TB.rng(TB.hash("fright" + day));
    if (day % 4 === 0) return { kind: "fireworks", at: 20.4 * 60 };
    if (r() < 0.45) return { kind: "storm", at: (13.6 + r() * 5) * 60 };
    return null;
  }

  function updateFright(dt) {
    var st = TB.state, fr = play.francois, pl = TB.player, f = play.fright;
    if (!f) {
      if (play.cutscene || !st.flags.intro || TB.packSize() < 1 || st.flags.frightDay === st.day) return;
      var plan = play.forceFright || frightPlan(st.day);
      if (!plan || st.clock < plan.at || st.clock > plan.at + 90) return;
      play.forceFright = null;
      st.flags.frightDay = st.day;
      f = play.fright = { kind: plan.kind, t: 0, dur: plan.kind === "storm" ? 80 : 60, next: 2.5, flash: 0, comfortT: 0, bursts: [] };
      fr.frozen = true; fr.path = null; fr.setState("scared"); fr.say("bubble_exclaim", 3);
      TB.toast(plan.kind === "storm" ? "Thunder rolls down the valley." : "Festival night. Somebody in the village has fireworks.", "items/bubble_exclaim", 4.5);
      return;
    }
    f.t += dt; f.flash = Math.max(0, f.flash - dt * 2.4);
    f.next -= dt;
    var live = f.t < f.dur - 6;
    if (f.next <= 0 && live) {
      if (f.kind === "storm") {
        f.next = 5 + Math.random() * 8; f.flash = 1; TB.sfx("thunder");
        Object.keys(play.dogs).forEach(function (id) { var d = play.dogs[id]; if (d !== fr && !d.hidden && Math.random() < 0.4) d.say("bubble_exclaim", 1.2); });
      } else {
        f.next = 0.7 + Math.random() * 1.6; TB.sfx("pop", { pitch: 0.6 + Math.random() * 0.5 });
        f.bursts.push({ x: 0.1 + Math.random() * 0.8, y: 0.08 + Math.random() * 0.3, t: 0 });
      }
      if (!f.comforted && fr.state !== "scared") fr.setState("scared");
    }
    for (var i = f.bursts.length - 1; i >= 0; i--) { f.bursts[i].t += dt; if (f.bursts[i].t > 0.7) f.bursts.splice(i, 1); }
    // comfort: sit close and say nothing
    if (!f.comforted && pl.state === "sit" && TB.dist(pl.x, pl.y, fr.x, fr.y) < 30) {
      f.comfortT += dt;
      if (Math.floor(f.comfortT) !== Math.floor(f.comfortT - dt)) fr.say("bubble_dots", 0.9);
      if (f.comfortT > 5) {
        f.comforted = true;
        st.stats.comforts = (st.stats.comforts || 0) + 1;
        fr.setState("sit"); fr.wag = true; fr.say("bubble_heart", 3); TB.sfx("heart");
        TB.toast("François: " + one(S("francois.comforted", ["There. It's passing. Thank you for sitting."])), "items/bubble_heart", 6);
        game.earn(12, false, fr.x, fr.y - 18);
      }
    }
    if (f.t >= f.dur) {
      play.fright = null;
      fr.frozen = false; fr.wag = false;
      if (fr.state === "scared") fr.setState("sit");
      fr.place = null;
      game.assignRoles(false); game.updateFrancois();
    }
  }

  function drawFright(ctx) {
    var f = play.fright, w = view.w, h = view.h, i;
    if (!f) return;
    var a = Math.min(1, f.t / 3, Math.max(0, (f.dur - f.t) / 5));
    if (f.kind === "storm") {
      ctx.fillStyle = "rgba(30,38,70," + 0.34 * a + ")"; ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = "rgba(190,210,255," + 0.5 * a + ")";
      for (i = 0; i < Math.floor(w * h / 520); i++) {
        var rx = (i * 97 + Math.floor(play.time * 90)) % (w + 40) - 20, ry = (i * 53 + Math.floor(play.time * 260) + (i % 7) * 31) % (h + 20) - 10;
        ctx.fillRect(Math.round(rx - (ry % 9) * 0.3), ry, 1, 4);
      }
      if (f.flash > 0) { ctx.fillStyle = "rgba(255,255,255," + 0.75 * f.flash + ")"; ctx.fillRect(0, 0, w, h); }
    } else {
      f.bursts.forEach(function (b) {
        var k = "chars/firework_" + Math.min(3, Math.floor(b.t * 6));
        TB.spr(ctx, k, Math.round(b.x * w), Math.round(b.y * h) + 16);
        ctx.fillStyle = "rgba(255,230,180," + 0.12 * Math.max(0, 1 - b.t * 2) + ")"; ctx.fillRect(0, 0, w, h);
      });
    }
  }

  function askPingPong() {
    var fr = play.francois, st = TB.state;
    TB.say([one(S("francois.pingpong_challenge", ["Ping pong? I warn you. I am very good."]))], {
      who: TB.whoDog(fr), onDone: function () {
        TB.confirm("Play ping pong with François?", "Serve!", "Later", function (yes) {
          if (!yes) return;
          if (!TB.pingpong || !TB.pingpong.start) { TB.toast("The paddles have gone missing. Try again later.", null, 3); return; }
          play.save();
          TB.pingpong.start({
            onDone: function (won) {
              TB.state.lastSeen = Date.now(); // a long match is not time away from the valley
              TB.setScene(play);
              if (won) { st.stats.pingpongWins++; game.earn(15, false, TB.player.x, TB.player.y - 20); }
              TB.say([one(S(won ? "francois.pingpong_lose" : "francois.pingpong_win", [won ? "Well played. I let you have that one." : "Experience. It counts for something."]))], { who: TB.whoDog(play.francois, won ? "neutral" : "happy") });
            },
          });
        });
      },
    });
  }

  function talkDog(dog) {
    var st = TB.state, def = dog.def, lines;
    if (dog.id === "francois") { talkFrancois(dog); return; }
    var who = TB.whoDog(dog);
    dog.dir = "down";
    if (dog.wild) {
      if (!st.met[def.id]) {
        st.met[def.id] = { t: Date.now(), balloons: st.stats.balloons };
        // he wants to see a balloon chased off: one chased before this hello does not count, so send the next one soon
        if (def.want && def.want.deed === "balloon" && !TB.time.isNight()) play.balloonT = Math.min(play.balloonT, 25);
        lines = (def.lines.meet || []).concat([one(def.lines.hint)]);
        TB.say(lines, { who: who, onDone: function () { TB.toast(def.name + " wants: " + game.wantText(def), "items/bubble_question", 4.5); } });
        return;
      }
      if (game.wantMet(def)) {
        TB.say((def.lines.thanks || ["I will come home."]).slice(), {
          who: TB.whoDog(dog, "happy"), onDone: function () {
            dog.wild = false;
            game.befriend(dog);
            if (def.fact) setTimeout(function () { TB.toast("Tibbie fact: " + def.fact, "items/book", 7); }, 2400);
          },
        });
        return;
      }
      TB.say([one(def.lines.hint)], { who: who, onDone: function () { TB.toast(def.name + " wants: " + game.wantText(def), "items/bubble_question", 4); } });
      return;
    }
    game.nuzzle(dog);
    TB.sfx("heart");
    var pool = dog.mode === "post" && def.lines.wall ? def.lines.wall.concat(def.lines.pack || []) : def.lines.pack || ["..."];
    TB.say([one(pool)], { who: TB.whoDog(dog, "happy") });
  }

  // a big dog says what suits the hour and how things stand: first hello, asleep, news of the pack or the caves, then small talk
  function talkFriend(f) {
    var st = TB.state, who = TB.whoFriend(f), L = S("friends." + f.id, null) || {}, lines;
    var seen = st.flags["friend_" + f.id] || 0;
    function said(flag) { if (st.flags[flag]) return true; st.flags[flag] = 1; return false; }
    // small talk never says the same thing twice running
    function fresh(pool) {
      if (!Array.isArray(pool) || pool.length < 2) return one(pool);
      var l = one(pool.filter(function (x) { return x !== f.lastLine; }));
      f.lastLine = l;
      return l;
    }
    if (f.asleep()) {
      TB.say([one(L.asleep || [f.name + " is asleep."])]);
      f.say("bubble_zzz", 2.4);
      return;
    }
    if (!seen) lines = (L.meet || ["Hello, little one."]).slice();
    else if (f.id === "gonpo") {
      if (st.seenEnding && !said("gonpo_all")) lines = [one(L.all_home)];
      else if (TB.packSize() >= 10 && !said("gonpo_ten")) lines = [one(L.pack)];
      else lines = [fresh(TB.time.isNight() ? L.night : L.day)];
    } else {
      if (st.delve.best >= 20 && !said("braxton_deep")) lines = [one(L.deep)];
      else if (st.pack.jampa && !said("braxton_jampa")) lines = [one(L.jampa)];
      else if (!st.delve.runs) lines = [fresh(Math.random() < 0.6 ? L.before : L.day)];
      else lines = [fresh(Math.random() < 0.4 ? L.after : L.day)];
    }
    st.flags["friend_" + f.id] = seen + 1;
    lines = (lines || []).filter(function (l) { return !!l; });
    if (!lines.length) lines = ["..."];
    TB.say(lines, { who: who, onDone: function () { f.greet(); TB.sfx("heart"); } });
  }

  function talkPerson(p) {
    var st = TB.state, who = TB.whoPerson(p), lines = S("humans." + p.id, null);
    if (p.id === "cook") {
      TB.say([one(lines || ["Sit anywhere. The terrace is open."])], { who: who, onDone: function () { game.openShop("cafe"); } });
    } else if (p.id === "trader") {
      TB.say([one(lines || ["Seeds, toys, comforts. Biscuits accepted."])], { who: who, onDone: function () { game.openShop("stall"); } });
    } else if (p.id === "gardener") {
      if (!st.flags.gardenerGift) {
        st.flags.gardenerGift = 1;
        TB.inv.add("bean_seeds", 3);
        TB.say(["A new little lion! Here, three bean seeds to start you off.", "Plant them in the soil, water them, and wait. Beans are quick."], { who: who, onDone: function () { TB.toast("Got 3 × Bean seeds.", "items/bean_seeds"); } });
      } else TB.say([one(lines || ["Beans like sun, water, and being talked to."])], { who: who });
    } else if (p.id === "monk") {
      var unmet = (D.roster || []).filter(function (d) { return !st.met[d.id] && !st.pack[d.id] && d.zone !== "caves" && world.zoneById[d.zone].need <= TB.packSize() && !(play.dogs[d.id] && play.dogs[d.id].hidden); });
      var l = [one(lines || ["The wall is glad of every lookout."])];
      if (unmet.length) l.push("I believe I saw a tibbie in " + (D.zoneNames[unmet[0].zone] || "the valley") + " this morning.");
      TB.say(l, { who: who });
    } else TB.say([one(lines || ["Hello, little lion."])], { who: who });
  }

  function doAct(a) {
    var st = TB.state, pl = TB.player;
    switch (a.type) {
      case "sign": TB.say([S("signs." + a.id, "A signpost.")]); break;
      case "wheel": game.spinWheel(a); break;
      case "plot": game.usePlot(a.plot); break;
      case "forage": game.forage(a); a.obj.key = a.emptyKey || null; a.obj.hidden = !a.obj.key; break;
      case "cave": enterCave(); break;
      case "pingpong":
        if (play.francois.place === "pingpong" && TB.dist(play.francois.x, play.francois.y, pl.x, pl.y) < 60) askPingPong();
        else TB.say(["A ping-pong table. It needs a second player. François comes by in the afternoon."]);
        break;
      case "radio":
        TB.say([one(S("francois.music", ["More low end. Less everything else."]))], { who: { name: "François, Executive Producer", voice: 0.62, portrait: function (c, x, y) { TB.drawPortrait(c, TB.FRANCOIS.coat, TB.FRANCOIS.markings, x, y, "neutral"); } } });
        break;
      case "bed":
        TB.menu({ title: "The good bed", desc: false, width: 150, items: [
          { label: "Nap until the afternoon", onPick: function () { nap(15); } },
          { label: "Nap until evening", onPick: function () { nap(19); } },
          { label: "Sleep until morning", onPick: function () { nap(7); } },
          { label: "Not sleepy" },
        ] });
        break;
      case "table": dine(); break;
      case "well": TB.sfx("splash"); TB.say([thought("water", "Cold, clear water. You drink until your ears are wet.")]); break;
      case "notice": TB.screens.todo(); break;
      case "towel": pl.setState("sploot"); pl.sat = true; TB.toast("A striped towel in the sun. Perfect for a sploot.", null, 3); break;
      case "yak": TB.say(["The yak looks at you for a long time. It has met tibbies before."]); break;
      case "temple": TB.say(["The great hall. Butter lamps flicker inside. It smells of juniper and old wood."]); break;
      case "stupa": TB.say(["A white stupa. The wind turns the flags, and the whole valley is laid out below."]); break;
      case "campfire": TB.say(["Somebody keeps this fire going. It is very warm on the nose."]); break;
      case "snowtibbie": TB.say(["Somebody built a tibbie out of snow. The ears are quite good."]); break;
      case "decor":
        TB.confirm("Pick this up?", "Pick up", "Leave it", function (yes) { if (yes) play.removeDecor(a.decor); });
        break;
    }
  }

  function nap(hour) {
    var pl = TB.player;
    play.cutscene = true;
    play.fadeTo(function () {
      TB.time.skipTo(hour);
      game.assignRoles(true); game.updateFrancois();
      keepHours();
      pl.setState("idle");
      play.cutscene = false;
      TB.toast(hour === 7 ? "Morning. The wall is gold with early light." : hour === 15 ? "Afternoon. François plays ping pong about now." : "Evening. The lanterns are being lit.", hour === 19 ? "ui/i_moon" : "ui/i_sun", 3);
      if (TB.audio && TB.audio.music) TB.audio.music(TB.time.isNight() ? "night" : "valley");
    });
  }

  function dine() {
    var foods = TB.inv.list().filter(function (id) { return D.items[id] && (D.items[id].kind === "food" || D.items[id].kind === "crop"); });
    if (!foods.length) { TB.say(["A table in the sun. It wants something from the café on it."]); return; }
    TB.menu({ title: "Outdoor dining", width: 180, items: foods.map(function (id) {
      return { label: D.items[id].name, icon: D.itemIcon(id), right: "×" + TB.inv.count(id), desc: D.items[id].desc, onPick: function () {
        TB.inv.take(id);
        TB.state.flags.dined = (TB.state.flags.dined || 0) + 1;
        TB.player.setState("happy"); TB.player.say("bubble_heart", 2); TB.sfx("heart");
        setTimeout(function () { if (TB.player.state === "happy") TB.player.setState("idle"); }, 1500);
        TB.toast("Outdoor dining. The only way to eat.", D.itemIcon(id), 3);
      } };
    }) });
  }

  function enterCave() {
    var st = TB.state;
    if (TB.packSize() < 4 && !TB.debugUnlock) { TB.say([thought("too_scary", "It is very dark in there. Not alone.") , "(The cave opens when the pack has 4 tibbies.)"]); return; }
    if (!TB.delve || !TB.delve.start) { TB.toast("The cave is still being dug out. Come back soon.", null, 3); return; }
    var party = st.followers.filter(function (id) { return st.pack[id] || id === "francois"; });
    party.sort(function (x, y) { return (y === "francois") - (x === "francois"); });
    party = party.slice(0, 3);
    TB.confirm("Go down into the Dream Caves?", party.length ? "Go, with " + party.length + " friend" + (party.length > 1 ? "s" : "") : "Go alone", "Not yet", function (yes) {
      if (!yes) return;
      play.save();
      TB.delve.start({
        party: party,
        onExit: function (result) {
          TB.state.lastSeen = Date.now(); // nor is a trip down the caves
          TB.setScene(play);
          if (result) {
            // it was a dream: you wake up beside the good bed in the courtyard
            var bedAt = TB.world.nearestFree(37, 20, 4);
            if (bedAt) {
              TB.player.x = bedAt.tx * 16 + 8; TB.player.y = bedAt.ty * 16 + 11; TB.player.dir = "down";
              if (TB.trailReset) TB.trailReset(TB.player.x, TB.player.y);
              play.cam.x = TB.player.x - TB.view.w / 2; play.cam.y = TB.player.y - TB.view.h / 2;
            }
            if (result.rescued && play.dogs[result.rescued]) { var d = play.dogs[result.rescued]; d.hidden = false; }
            TB.say([thought("cave_wake", "You wake in the good bed. It was only a dream. Mostly.")]);
          }
        },
      });
    });
  }

  play.interact = function (target) {
    if (!target) return;
    if (TB.player.state === "sit" || TB.player.state === "sploot") TB.player.setState("idle");
    if (target.kind === "dog") talkDog(target.ref);
    else if (target.kind === "person") { if (target.ref.friend) talkFriend(target.ref); else talkPerson(target.ref); }
    else if (target.kind === "dig") startDig(target.ref);
    else if (target.kind === "act") doAct(target.ref);
  };

  function startDig(spot) {
    var pl = TB.player;
    pl.setState("dig"); pl.digging = { spot: spot, t: 0 };
    pl.dir = pl.dir === "left" ? "left" : "right";
    TB.sfx("dig");
  }

  // what would the action button do right now?
  function findTarget() {
    var pl = TB.player, best = null, bs = 1e9, i;
    var fx = pl.dir === "left" ? -1 : pl.dir === "right" ? 1 : 0, fy = pl.dir === "up" ? -1 : pl.dir === "down" ? 1 : 0;
    for (i = 0; i < TB.actors.length; i++) {
      var a = TB.actors[i];
      if (a === pl || a.hidden) continue;
      var d = TB.dist(pl.x, pl.y, a.x, a.y);
      if (d >= (a.reach || 26)) continue; // 26, not 24: from a diagonal tile a person is 24.1 away, and that is where a tap walks you
      // the dog you are facing wins; the pack trotting at your heels only counts when nothing else is near
      var sc = d - ((a.x - pl.x) * fx + (a.y - pl.y) * fy > d * 0.6 ? 7 : 0) + (a.mode === "follow" ? 60 : 0);
      if (sc < bs) { bs = sc; best = { kind: a.person ? "person" : "dog", ref: a, x: a.x, y: a.y - (a.friend ? 40 : 20), label: a.friend ? "Greet " + a.name : a.person ? "Talk to " + a.name.replace(/^The /, "the ") : a.wild ? (TB.state.met[a.id] ? "Talk to " + a.name : "Say hello") : a.id === "francois" ? "Talk to François" : "Nuzzle " + a.name }; }
    }
    if (best && best.ref.mode !== "follow") return best;
    var other = findThing();
    return other || best;
  }

  function findThing() {
    var pl = TB.player, i;
    for (i = 0; i < play.digSpots.length; i++) {
      var s = play.digSpots[i];
      if (TB.dist(pl.x, pl.y - 3, s.tx * T + 8, s.ty * T + 8) < 13) return { kind: "dig", ref: s, x: s.tx * T + 8, y: s.ty * T, label: "Dig" };
    }
    var act = world.actNear(pl.x, pl.y - 3, 24); // a thing on a solid tile is 22.6 away from the diagonal tile
    if (act) {
      if (act.type === "forage" && !game.forageReady(act)) return null;
      var labels = { sign: "Read", wheel: "Spin", plot: "Tend", forage: "Pick up", cave: "Enter", pingpong: "Ping pong", radio: "Listen", bed: "Rest", table: "Dine", well: "Drink", notice: "Read", towel: "Sploot", yak: "Greet", temple: "Look", stupa: "Look", campfire: "Warm up", snowtibbie: "Look", decor: "Pick up" };
      var lab = labels[act.type] || "Look";
      if (act.type === "plot") { var ps = game.plotState(act.plot.i); lab = !ps ? "Plant" : ps.ready ? "Harvest" : ps.wet ? "Check" : "Water"; }
      return { kind: "act", ref: act, x: act.tx * T + 8, y: act.ty * T - 6, label: lab };
    }
    return null;
  }

  // ---------------------------------------------------------------- player verbs
  play.bark = function () {
    var pl = TB.player, st = TB.state;
    if (pl.barkCd > 0 || play.cutscene) return;
    pl.barkCd = 0.42;
    if (pl.state === "sit" || pl.state === "sploot") pl.setState("idle");
    pl.setState("bark");
    st.stats.barks++;
    TB.sfx("bark", { pitch: pl.voice });
    play.fx.push({ kind: "ring", x: pl.x, y: pl.y - 8, life: 0.4, t: 0 });
    // tibbies set each other off
    Object.keys(play.dogs).forEach(function (id) {
      var d = play.dogs[id];
      if (d.hidden) return;
      var dist = TB.dist(d.x, d.y, pl.x, pl.y);
      if (dist < 70 && !d.wild && Math.random() < 0.5 && d.state !== "sleep") {
        setTimeout(function () { if (d.state === "sleep") return; var was = d.state; d.setState("bark"); TB.sfx("bark", { pitch: d.voice, vol: 0.5 }); play.fx.push({ kind: "ring", x: d.x, y: d.y - 8, life: 0.4, t: 0 }); setTimeout(function () { if (d.state === "bark") d.setState(was === "walk" || was === "run" ? "idle" : was); }, 300); }, 150 + Math.random() * 400);
      } else if (dist < 50 && d.wild) d.say("bubble_exclaim", 1.2);
    });
    // balloons
    play.balloons.forEach(function (b) {
      if (b.fleeing) return;
      if (TB.dist(b.x, b.y, pl.x, pl.y) < 120) {
        b.hp--; b.shake = 0.4; b.vx *= 1.25;
        TB.sfx("balloon");
        if (b.hp <= 0) balloonFlee(b);
      }
    });
    TB.emit("bark");
  };

  play.sniffNow = function () {
    var pl = TB.player;
    if (play.cutscene || pl.sniffCd > 0) return;
    pl.sniffCd = 1.2;
    TB.sfx("sniff");
    var reach = (TB.hasTalent("nose") ? 18 : 9) * T, best = null, bd = 1e9;
    play.digSpots.forEach(function (s) {
      var d = TB.dist(pl.x, pl.y, s.tx * T + 8, s.ty * T + 8);
      if (d < reach) { s.reveal = 10; if (d < bd) { bd = d; best = s; } }
    });
    pl.say(best ? "bubble_exclaim" : "bubble_dots", 1.2);
    if (best) play.sniff = { spot: best, t: 6 };
    else {
      play.sniff = null;
      // nothing in reach: a faint trail points at the nearest spot you could walk to
      var far = null, fd = 40 * T;
      play.digSpots.forEach(function (s) {
        if (world.locked(s.tx, s.ty)) return;
        var d = TB.dist(pl.x, pl.y, s.tx * T + 8, s.ty * T + 8);
        if (d < fd) { fd = d; far = s; }
      });
      if (far) {
        var ang = Math.atan2(far.ty * T + 8 - pl.y, far.tx * T + 8 - pl.x), oct = Math.round(ang / (Math.PI / 4));
        var names = { "0": "east", "1": "south-east", "2": "south", "3": "south-west", "4": "west", "-4": "west", "-3": "north-west", "-2": "north", "-1": "north-east" };
        TB.toast("Nothing right here. A faint smell, off to the " + names[oct] + ".", null, 2.6);
      } else TB.toast(thought("dig_nothing", "Nothing buried near here. Try somewhere else."), null, 2.2);
    }
  };

  play.sitToggle = function () {
    var pl = TB.player;
    if (play.cutscene) return;
    if (pl.state === "sit" || pl.state === "sploot") pl.setState("idle");
    else { pl.setState("sit"); pl.dir = "down"; pl.auto = null; TB.sfx("move"); }
  };

  function updatePlayer(dt) {
    var pl = TB.player, st = TB.state;
    pl.barkCd = Math.max(0, (pl.barkCd || 0) - dt);
    pl.sniffCd = Math.max(0, (pl.sniffCd || 0) - dt);
    pl.moving = false;
    if (pl.digging) {
      pl.digging.t += dt;
      if (Math.floor(pl.digging.t * 6) !== Math.floor((pl.digging.t - dt) * 6)) play.burst(pl.x + (pl.dir === "left" ? -6 : 6), pl.y - 2, "nature/dust_0", 1);
      if (pl.digging.t > 1.1) {
        var spot = pl.digging.spot;
        pl.digging = null; pl.setState("idle");
        play.digSpots = play.digSpots.filter(function (s) { return s !== spot; });
        play.holes = play.holes || [];
        play.holes.push({ tx: spot.tx, ty: spot.ty, t: 40 });
        if (play.sniff && play.sniff.spot === spot) play.sniff = null;
        game.dig(spot);
      }
      return;
    }
    if (pl.state === "bark") { if (pl.stateT > 0.28) pl.setState("idle"); return; }
    if (play.cutscene || ui.busy()) { if (pl.state === "walk" || pl.state === "run") pl.setState("idle"); return; }

    // taps: walk there, or walk to a thing and use it
    for (var i = 0; i < input.taps.length; i++) handleTap(input.taps[i]);

    var ax = input.axis();
    var speed = 66 * (TB.hasTalent("speedy") ? 1.2 : 1);
    pl.running = input.held("run");   // hold Shift to run
    if (pl.running) speed *= 1.55;
    pl.speedNow = 0;
    if (ax.x || ax.y) {
      pl.auto = null;
      if (pl.state === "sit" || pl.state === "sploot") pl.setState("idle");
      var bx = pl.x, by = pl.y;
      pl.moveBy(ax.x * speed * dt, ax.y * speed * dt);
      var movedD = TB.dist(bx, by, pl.x, pl.y);
      pl.moving = movedD > 0.01;
      pl.speedNow = speed;
      if (!pl.moving) bump(pl, ax);
    } else if (pl.auto) {
      pl.speed = speed; pl.speedNow = speed;
      if (!pl.path) {
        var a = pl.auto; pl.auto = null;
        if (a.then) {
          // close enough to use it?
          var tg = findTarget(), ref = a.then.ref;
          if (tg && tg.ref === ref) play.interact(tg);
          // the thing you tapped wins a tie with a neighbour when it is within reach
          else if (world.acts.indexOf(ref) >= 0 && !ref.disabled && TB.dist(pl.x, pl.y - 3, ref.tx * T + 8, ref.ty * T + 8) < 24 && !(ref.type === "forage" && !game.forageReady(ref))) play.interact({ kind: "act", ref: ref });
        }
      } else { pl.followPath(dt, speed); pl.moving = !!pl.path; }
    }
    if (pl.moving) {
      st.stats.steps += dt;
      TB.trailPush(pl.x, pl.y);
      pl.setState(pl.running ? "run" : "walk");
      pl.stepT = (pl.stepT || 0) + dt;
      if (pl.stepT > (pl.running ? 0.17 : 0.26)) { pl.stepT = 0; TB.sfx("step"); }
    } else if (pl.state === "walk" || pl.state === "run") pl.setState("idle");

    if (input.pressed("confirm")) { var t = findTarget(); if (t) play.interact(t); else if (pl.state === "sit") pl.setState("idle"); }
    if (input.pressed("bark")) play.bark();
    if (input.pressed("sniff")) play.sniffNow();
    if (input.pressed("sit")) play.sitToggle();
    if (input.pressed("menu") || input.pressed("cancel")) TB.screens.pause();
    if (input.pressed("photo")) TB.screens.postcard();

    // sitting quietly beside a shy dog
    if (pl.state === "sit") {
      Object.keys(play.dogs).forEach(function (id) {
        var d = play.dogs[id];
        if (!d.wild || d.hidden || !d.def.want || d.def.want.deed !== "sit" || !st.met[id] || st.flags["sat_" + id]) return;
        if (TB.dist(d.x, d.y, pl.x, pl.y) < 30) {
          d.satT = (d.satT || 0) + dt;
          if (d.satT > 6) { st.flags["sat_" + id] = 1; d.say("bubble_heart", 3); TB.sfx("heart"); TB.toast(d.name + " has shuffled a little closer.", "items/heart", 3); }
          else if (Math.floor(d.satT) !== Math.floor(d.satT - dt)) d.say("bubble_dots", 0.9);
        }
      });
    }
  }

  function bump(pl, ax) {
    // walked into the mist?
    play.bumpT -= 1 / 60;
    var tx = Math.floor((pl.x + ax.x * 10) / T), ty = Math.floor((pl.y - 3 + ax.y * 10) / T);
    if (!world.isSolid(tx, ty) && world.locked(tx, ty) && play.bumpT <= 0) {
      play.bumpT = 3;
      var z = world.zoneAt(tx, ty);
      TB.toast(thought("too_scary", "Too misty to go alone.") + "  (Pack of " + z.need + ")", "ui/i_lock", 3);
      TB.sfx("nope");
    }
  }

  function handleTap(tap) {
    var pl = TB.player, wx = tap.x + play.cam.x, wy = tap.y + play.cam.y, i;
    // tapped a dog or person?
    for (i = 0; i < TB.actors.length; i++) {
      var a = TB.actors[i];
      if (a === pl || a.hidden) continue;
      if (Math.abs(wx - a.x) < (a.tapW || 10) && wy > a.y - (a.tapH || 24) && wy < a.y + 4) { walkTo(Math.floor(a.x / T), Math.floor((a.y - 3) / T), { ref: a }); return; }
    }
    var tx = Math.floor(wx / T), ty = Math.floor(wy / T);
    if (pl.state === "sit" || pl.state === "sploot") pl.setState("idle");
    // tapped yourself: act on what is next to you
    if (Math.abs(wx - pl.x) < 9 && wy > pl.y - 22 && wy < pl.y + 4) { var t = findTarget(); if (t) play.interact(t); else play.bark(); return; }
    for (i = 0; i < play.digSpots.length; i++) { var s = play.digSpots[i]; if (s.tx === tx && s.ty === ty) { walkTo(tx, ty, { ref: s }); return; } }
    var best = null, bd = 14;
    for (i = 0; i < world.acts.length; i++) {
      var act = world.acts[i];
      var d = TB.dist(wx, wy, act.tx * T + 8, act.ty * T + 8);
      var o = act.obj;
      if (o && Math.abs(wx - o.x) < 12 && wy < o.y + 2 && wy > o.y - 34) d = 0;
      if (d < bd) { bd = d; best = act; }
    }
    if (best) { walkTo(best.tx, best.ty, { ref: best }); return; }
    if (world.locked(tx, ty) && !world.isSolid(tx, ty)) { play.bumpT = 0; bump(pl, { x: (wx - pl.x) / 1000, y: (wy - pl.y) / 1000 }); var z = world.zoneAt(tx, ty); if (play.bumpT <= 0) TB.toast("Too misty to go alone.  (Pack of " + z.need + ")", "ui/i_lock", 3); play.bumpT = 3; return; }
    walkTo(tx, ty, null);
    play.fx.push({ kind: "tap", x: tx * T + 8, y: ty * T + 8, life: 0.4, t: 0 });
  }

  function walkTo(tx, ty, then) {
    var pl = TB.player;
    pl.auto = { then: then };
    if (!pl.goTo(tx, ty)) { pl.auto = null; TB.sfx("nope"); }
    else if (!pl.path.length && then) { pl.path = null; }
  }

  // ---------------------------------------------------------------- balloons
  function spawnBalloon() {
    var pl = TB.player;
    var kinds = ["chars/balloon_red", "chars/balloon_blue", "chars/balloon_stripe"];
    var fromLeft = Math.random() < 0.5;
    play.balloons.push({
      key: TB.pick(kinds), x: pl.x + (fromLeft ? -1 : 1) * (view.w / 2 + 50), y: pl.y - 10 + (Math.random() * 60 - 30),
      vx: (fromLeft ? 1 : -1) * 11, alt: 64, hp: TB.hasTalent("barker") ? 2 : 3, t: 0, shake: 0, fleeing: false,
    });
    TB.sfx("balloon");
    var line = one(S("francois.balloon_spotted", ["A balloon. Over MY valley. Bark at it!"]));
    TB.toast("François: " + line, "items/bubble_exclaim", 4.5);
    if (!TB.state.stats.balloons) setTimeout(function () { TB.toast(input.touch ? "Get close and press the bark button." : "Get close and press B to bark.", "ui/i_paw", 5); }, 2500);
  }

  function balloonFlee(b) {
    var st = TB.state;
    b.fleeing = true;
    st.stats.balloons++;
    var n = 6 + TB.randInt(6);
    TB.sfx("pop");
    game.earn(n, false, b.x, b.y - 10);
    play.burst(b.x, b.y - 8, "items/biscuit", 5);
    var line = one(S("francois.balloon_gone", ["And stay out."]));
    setTimeout(function () { TB.toast("François: " + line, "items/bubble_heart", 4); }, 900);
    Object.keys(play.dogs).forEach(function (id) { var d = play.dogs[id]; if (d.state === "scared") { d.setState("happy"); setTimeout(function () { if (d.state === "happy") d.setState("sit"); }, 1800); } });
    TB.emit("balloon");
  }

  function updateBalloons(dt) {
    var st = TB.state;
    if (!play.cutscene && !ui.busy()) play.balloonT -= dt;
    if (play.balloonT <= 0 && !play.balloons.length) {
      play.balloonT = 170 + Math.random() * 140;
      if (!TB.time.isNight()) spawnBalloon();
    }
    for (var i = play.balloons.length - 1; i >= 0; i--) {
      var b = play.balloons[i];
      b.t += dt; b.shake = Math.max(0, b.shake - dt);
      if (b.fleeing) { b.alt += 90 * dt; b.x += b.vx * 3 * dt; if (b.alt > 400) play.balloons.splice(i, 1); continue; }
      b.x += b.vx * dt;
      // dogs under it do not like it
      if (Math.floor(b.t * 2) !== Math.floor((b.t - dt) * 2)) {
        Object.keys(play.dogs).forEach(function (id) {
          var d = play.dogs[id];
          if (d.hidden || d.mode === "follow") return;
          if (TB.dist(d.x, d.y, b.x, b.y) < 90 && (d.state === "sit" || d.state === "idle" || d.state === "sleep" || d.state === "sploot")) { d.setState("scared"); d.say("bubble_exclaim", 2); d.scaredT = 5; }
        });
      }
      if (Math.abs(b.x - TB.player.x) > view.w + 200) play.balloons.splice(i, 1);
    }
    Object.keys(play.dogs).forEach(function (id) {
      var d = play.dogs[id];
      // François stays scared through a storm or fireworks until he is comforted: that one is not on a timer
      if (d.state === "scared" && !(d === play.francois && play.fright && !play.fright.comforted)) { d.scaredT = (d.scaredT || 0) - dt; if (d.scaredT <= 0 && !play.weather) d.setState("sit"); }
    });
    void st;
  }

  // ---------------------------------------------------------------- update
  play.update = function (dt) {
    var st = TB.state, pl = TB.player;
    play.time += dt;
    play.hudPulse = Math.max(0, play.hudPulse - dt);
    if (play.fadeDir) {
      play.fade += play.fadeDir * dt * 2.2;
      if (play.fade >= 1 && play.fadeDir > 0) { play.fade = 1; play.fadeDir = -1; if (play.fadeCb) { var cb = play.fadeCb; play.fadeCb = null; cb(); } }
      else if (play.fade <= 0 && play.fadeDir < 0) { play.fade = 0; play.fadeDir = 0; }
    }
    var busy = ui.busy();
    if (!busy && !play.cutscene) {
      var wasNight = TB.time.isNight();
      TB.time.advance(dt);
      if (wasNight !== TB.time.isNight() && TB.audio && TB.audio.music) TB.audio.music(TB.time.isNight() ? "night" : "valley");
      game.updateWatch(dt);
    }
    updatePlayer(dt);
    pl.t += dt; pl.stateT += dt;
    if (pl.emoteT > 0) { pl.emoteT -= dt; if (pl.emoteT <= 0) pl.emote = null; }

    for (var i = 0; i < TB.actors.length; i++) { var a = TB.actors[i]; if (a !== pl && !a.hidden) a.update(dt); }
    updateBalloons(dt);
    if (!busy) updateFright(dt);

    play.roleT -= dt;
    if (play.roleT <= 0) { play.roleT = 4; if (!play.cutscene) { walkTick(4); game.assignRoles(false); game.updateFrancois(); } keepHours(); }

    // wheels spin down, holes fill in, reveals fade
    world.wheels.forEach(spinWheel);
    world.objects.forEach(function (o) { if (o.act && o.act.type === "wheel" && world.wheels.indexOf(o) < 0) spinWheel(o); });
    function spinWheel(o) { if (o.spin > 0) { o.spin -= dt; o.fa = (o.fa || 0) + dt * (3 + o.spin * 5); o.frameIndex = Math.floor(o.fa); } }
    if (play.holes) for (i = play.holes.length - 1; i >= 0; i--) { play.holes[i].t -= dt; if (play.holes[i].t <= 0) play.holes.splice(i, 1); }
    play.digSpots.forEach(function (s) { if (s.reveal > 0) s.reveal -= dt; });
    if (play.sniff) { play.sniff.t -= dt; if (play.sniff.t <= 0) play.sniff = null; }

    // effects
    for (i = play.fx.length - 1; i >= 0; i--) {
      var f = play.fx[i];
      f.t += dt;
      if (f.vx) f.x += f.vx * dt;
      if (f.vy) f.y += f.vy * dt;
      if (f.g) f.vy += f.g * dt;
      if (f.t >= f.life) play.fx.splice(i, 1);
    }

    // camera
    var tx = pl.x - view.w / 2, ty = pl.y - 10 - view.h / 2;
    play.cam.x = TB.lerp(play.cam.x, tx, Math.min(1, dt * 7));
    play.cam.y = TB.lerp(play.cam.y, ty, Math.min(1, dt * 7));
    clampCam();

    // zone banner
    var z = world.zoneAtPx(pl.x, pl.y).id;
    if (z !== play.zoneId) { play.zoneId = z; play.banner = { text: cap(D.zoneNames[z] || z), t: 0 }; walkZone(z); }
    if (play.banner) { play.banner.t += dt; if (play.banner.t > 3) play.banner = null; }

    play.target = !busy && !play.cutscene ? findTarget() : null;

    play.saveT += dt;
    if (play.saveT > 15) { play.saveT = 0; play.save(); }
  };

  function cap(s) { return s.charAt(0).toUpperCase() + s.slice(1); }

  // ---------------------------------------------------------------- draw
  var lightCanvas = null, glowCanvas = null;
  function makeGlow() {
    glowCanvas = document.createElement("canvas");
    glowCanvas.width = glowCanvas.height = 64;
    var g = glowCanvas.getContext("2d");
    var gr = g.createRadialGradient(32, 32, 2, 32, 32, 32);
    gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(0.5, "rgba(255,255,255,0.55)"); gr.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  }

  play.draw = function (ctx) {
    // The whole-pixel camera is taken from the player's rounded position, so the player keeps the same screen pixel while
    // the camera trails behind (floor(cam) against round(dog - cam) made the hero twitch a pixel many times a second).
    var pl = TB.player, time = play.time, st = TB.state, i;
    var cam = { x: Math.round(pl.x) - Math.round(pl.x - play.cam.x), y: Math.round(pl.y) - Math.round(pl.y - play.cam.y) };
    var dark = TB.time.darkness();
    world.drawGround(ctx, cam, time);

    // garden
    for (i = 0; i < world.plots.length; i++) {
      var p = world.plots[i], ps = game.plotState(i);
      if (ps && ps.wet) TB.spr(ctx, "terrain/soil_wet", p.tx * T - cam.x, p.ty * T - cam.y, { tl: true });
    }
    // holes, dig spots, flat things
    if (play.holes) play.holes.forEach(function (h) { TB.spr(ctx, "nature/hole", h.tx * T + 8 - cam.x, h.ty * T + 15 - cam.y, { alpha: Math.min(1, h.t / 4) }); });
    play.digSpots.forEach(function (s) {
      var near = TB.dist(pl.x, pl.y, s.tx * T + 8, s.ty * T + 8) < 34;
      if (s.reveal > 0 || near) {
        TB.spr(ctx, "nature/dig_spot", s.tx * T + 8 - cam.x, s.ty * T + 15 - cam.y);
        if (s.reveal > 0) TB.spr(ctx, "nature/sparkle_" + (Math.floor(time * 6) % 4), s.tx * T + 8 - cam.x, s.ty * T + 12 - cam.y);
      }
    });
    var objs = world.visibleObjects(cam), sortables = [], tops = [];
    for (i = 0; i < objs.length; i++) {
      var o = objs[i];
      if (o.layer === 0) TB.spr(ctx, world.objKey(o, time), o.x - cam.x, o.y - cam.y);
      else if (o.layer === 2) tops.push(o);
      else sortables.push({ y: o.sy, o: o });
    }
    // balloon shadows
    play.balloons.forEach(function (b) { TB.spr(ctx, "chars/balloon_shadow", b.x - cam.x, b.y + 4 - cam.y, { alpha: TB.clamp(1 - (b.alt - 64) / 200, 0, 0.6) }); });
    // scent trail
    if (play.sniff) {
      var sx = play.sniff.spot.tx * T + 8, sy = play.sniff.spot.ty * T + 8;
      var dd = TB.dist(pl.x, pl.y, sx, sy), steps = Math.min(8, Math.floor(dd / 12));
      for (i = 1; i <= steps; i++) {
        var fr2 = ((i / (steps + 1)) + (time * 0.6) % (1 / (steps + 1))) ;
        var qx = TB.lerp(pl.x, sx, fr2), qy = TB.lerp(pl.y - 4, sy, fr2);
        ctx.fillStyle = "rgba(255,244,220," + (0.75 - 0.5 * fr2) + ")";
        ctx.fillRect(Math.round(qx - cam.x), Math.round(qy - cam.y + Math.sin(time * 5 + i) * 1.5), 2, 2);
      }
    }
    // crops
    for (i = 0; i < world.plots.length; i++) {
      var pp = world.plots[i], s2 = game.plotState(i);
      if (s2) sortables.push({ y: pp.ty * T + 12, crop: s2, p: pp });
    }
    for (i = 0; i < TB.actors.length; i++) { var a = TB.actors[i]; if (!a.hidden) sortables.push({ y: a.y, a: a }); }
    // the gatehouse front sorts at its foot line: a dog in the passage goes under it, a dog south of the door over it
    var gate = play.gate;
    if (gate && gate.x + 24 > cam.x && gate.x - 24 < cam.x + view.w && gate.y >= cam.y && gate.y - 64 < cam.y + view.h) sortables.push({ y: gate.y + 1, gate: gate });
    sortables.sort(function (m, n) { return m.y - n.y; });
    for (i = 0; i < sortables.length; i++) {
      var q = sortables[i];
      if (q.a) q.a.draw(ctx, cam);
      else if (q.gate) TB.spr(ctx, "gatefront/front", q.gate.x - cam.x, q.gate.y - cam.y);
      else if (q.crop) {
        TB.spr(ctx, q.crop.crop.sprite + q.crop.stage, q.p.tx * T + 8 - cam.x, q.p.ty * T + 14 - cam.y);
        if (q.crop.ready && Math.floor(time * 2) % 2 === 0) TB.spr(ctx, "nature/sparkle_" + (Math.floor(time * 6) % 4), q.p.tx * T + 8 - cam.x, q.p.ty * T + 4 - cam.y);
      } else {
        var ob = q.o, key = world.objKey(ob, time);
        if (ob.id === "lantern" && dark > 0.35) key = "structures/lantern_on";
        TB.spr(ctx, key, ob.x - cam.x, ob.y - cam.y);
      }
    }
    for (i = 0; i < tops.length; i++) TB.spr(ctx, world.objKey(tops[i], time), tops[i].x - cam.x, tops[i].y - cam.y);

    // prompt marker over the thing you would use
    if (play.target && !input.touch) {
      var tg = play.target;
      TB.spr(ctx, "ui/more_" + (Math.floor(time * 3) % 2), tg.x - cam.x - 4, tg.y - cam.y - 8 + Math.round(Math.sin(time * 5)), { tl: true });
    }

    // effects
    for (i = 0; i < play.fx.length; i++) drawFx(ctx, play.fx[i], cam);

    world.drawMist(ctx, cam, time);

    // balloons float over everything, the mist included
    play.balloons.forEach(function (b) {
      var sh = b.shake > 0 ? Math.round(Math.sin(b.t * 60) * 2) : 0;
      TB.spr(ctx, b.key, b.x - cam.x + sh, b.y - b.alt - cam.y + Math.round(Math.sin(b.t * 1.4) * 2));
    });

    // night
    if (dark > 0.02 || TB.time.glow() > 0.02) drawLight(ctx, cam, dark);

    drawFright(ctx);
    if (play.fade > 0) { ctx.fillStyle = "rgba(20,14,24," + play.fade + ")"; ctx.fillRect(0, 0, view.w, view.h); }
    if (!play.cutscene || ui.busy()) drawHud(ctx);
    void st;
  };

  function drawFx(ctx, f, cam) {
    var x = Math.round(f.x - cam.x), y = Math.round(f.y - cam.y), k = f.t / f.life;
    if (f.kind === "text") TB.text(ctx, f.text, x, y, { align: "center", color: f.color, shadow: TB.COL.plum, alpha: k > 0.7 ? (1 - k) / 0.3 : 1 });
    else if (f.kind === "spr") TB.spr(ctx, f.key, x, y, { alpha: k > 0.6 ? (1 - k) / 0.4 : 1 });
    else if (f.kind === "ring") {
      var r = 5 + k * 14;
      ctx.fillStyle = "rgba(255,250,235," + (1 - k) + ")";
      for (var i = 0; i < 10; i++) { var a = (i / 10) * Math.PI * 2; ctx.fillRect(Math.round(x + Math.cos(a) * r), Math.round(y + Math.sin(a) * r * 0.7), 2, 2); }
    } else if (f.kind === "tap") {
      ctx.fillStyle = "rgba(255,244,220," + (1 - k) * 0.8 + ")";
      var rr = 2 + k * 5;
      ctx.fillRect(x - rr, y, 2, 1); ctx.fillRect(x + rr - 1, y, 2, 1); ctx.fillRect(x, y - rr * 0.7, 1, 2); ctx.fillRect(x, y + rr * 0.7 - 1, 1, 2);
    } else if (f.kind === "drop") { ctx.fillStyle = "#7cc4ea"; ctx.fillRect(x, y, 1, 2); }
  }

  function drawLight(ctx, cam, dark) {
    var glow = TB.time.glow();
    if (glow > 0.02) { ctx.fillStyle = "rgba(255,150,70," + 0.16 * glow + ")"; ctx.fillRect(0, 0, view.w, view.h); }
    if (dark <= 0.02) return;
    if (!glowCanvas) makeGlow();
    if (!lightCanvas) lightCanvas = document.createElement("canvas");
    if (lightCanvas.width !== view.w || lightCanvas.height !== view.h) { lightCanvas.width = view.w; lightCanvas.height = view.h; }
    var g = lightCanvas.getContext("2d");
    g.globalCompositeOperation = "source-over";
    g.clearRect(0, 0, view.w, view.h);
    g.fillStyle = "rgba(16,18,58," + 0.66 * dark + ")";
    g.fillRect(0, 0, view.w, view.h);
    g.globalCompositeOperation = "destination-out";
    var pl = TB.player;
    g.globalAlpha = 0.55;
    g.drawImage(glowCanvas, pl.x - cam.x - 34, pl.y - cam.y - 44, 68, 68);
    g.globalAlpha = 0.9;
    for (var i = 0; i < world.lights.length; i++) {
      var l = world.lights[i], x = l.x - cam.x, y = l.y - cam.y;
      if (x < -60 || y < -60 || x > view.w + 60 || y > view.h + 60) continue;
      var r = l.r * (1 + Math.sin(play.time * 3 + i) * 0.04);
      g.drawImage(glowCanvas, x - r, y - r, r * 2, r * 2);
    }
    g.globalAlpha = 1;
    ctx.drawImage(lightCanvas, 0, 0);
    // warm the lit spots a touch
    ctx.globalCompositeOperation = "lighter";
    ctx.globalAlpha = 0.1 * dark;
    for (i = 0; i < world.lights.length; i++) {
      var l2 = world.lights[i], x2 = l2.x - cam.x, y2 = l2.y - cam.y;
      if (x2 < -60 || y2 < -60 || x2 > view.w + 60 || y2 > view.h + 60) continue;
      ctx.fillStyle = l2.color;
      ctx.fillRect(Math.round(x2 - l2.r * 0.5), Math.round(y2 - l2.r * 0.5), Math.round(l2.r), Math.round(l2.r));
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";
  }

  // ---------------------------------------------------------------- HUD
  function drawHud(ctx) {
    var st = TB.state, busy = ui.busy();
    // biscuits and pack
    var bw = 26 + TB.measure(String(st.biscuits)) + 22 + TB.measure(TB.packSize() + "/" + TB.TOTAL);
    TB.box(ctx, "ui/panel_dark", 3, 3, bw, 15);
    TB.spr(ctx, "ui/i_biscuit", 8, 6 - (play.hudPulse > 0 ? 1 : 0), { tl: true });
    var x = 18 + TB.text(ctx, String(st.biscuits), 18, 6, { color: play.hudPulse > 0 ? TB.COL.gold : TB.COL.cream });
    TB.spr(ctx, "ui/i_paw", x + 6, 6, { tl: true });
    TB.text(ctx, TB.packSize() + "/" + TB.TOTAL, x + 16, 6, { color: TB.COL.cream });
    // clock
    var label = TB.time.label(), cw = TB.measure(label) + 22;
    var rx = view.w - cw - 3 - (input.touch ? 22 : 0);
    TB.box(ctx, "ui/panel_dark", rx, 3, cw, 15);
    TB.spr(ctx, TB.time.isNight() ? "ui/i_moon" : "ui/i_sun", rx + 5, 6, { tl: true });
    TB.text(ctx, label, rx + 16, 6, { color: TB.COL.cream });

    if (play.banner) {
      var k = play.banner.t, alpha = k < 0.3 ? k / 0.3 : k > 2.4 ? Math.max(0, (3 - k) / 0.6) : 1;
      TB.text(ctx, play.banner.text, view.w / 2, 26, { font: "b", align: "center", color: TB.COL.cream, shadow: TB.COL.plum, alpha: alpha });
    }

    if (busy) return;
    if (play.target && !input.touch) {
      var txt = "E  " + play.target.label, w = TB.measure(txt) + 14;
      TB.box(ctx, "ui/panel_dark", Math.round((view.w - w) / 2), view.h - 20, w, 15);
      TB.text(ctx, txt, view.w / 2, view.h - 17, { align: "center", color: TB.COL.cream });
    }
    if (input.touch) drawTouch(ctx);
    else {
      // small menu button for mouse users
      ui.hot(rx, 3, cw, 15, function () { TB.screens.pause(); });
    }
  }

  function touchBtn(ctx, key, x, y, fn) {
    var down = ui.isPressed(x, y, 28, 28);
    TB.spr(ctx, "ui/" + key + (down ? "_down" : ""), x, y, { tl: true, alpha: 0.92 });
    ui.hot(x, y, 28, 28, fn);
  }
  function drawTouch(ctx) {
    var bx = view.w - 33, by = view.h - 36;
    touchBtn(ctx, "btn_a", bx, by, function () { var t = findTarget(); if (t) play.interact(t); else play.bark(); });
    touchBtn(ctx, "btn_bark", bx - 31, by + 4, function () { play.bark(); });
    touchBtn(ctx, "btn_sniff", bx, by - 31, function () { play.sniffNow(); });
    touchBtn(ctx, "btn_sit", bx - 31, by - 27, function () { play.sitToggle(); });
    var down = ui.isPressed(view.w - 23, 2, 20, 18);
    TB.spr(ctx, "ui/btn_menu" + (down ? "_down" : ""), view.w - 26, 0, { tl: true, alpha: 0.9 });
    ui.hot(view.w - 26, 0, 26, 24, function () { TB.screens.pause(); });
    if (play.target) {
      var txt = play.target.label, w = TB.measure(txt) + 12;
      TB.box(ctx, "ui/panel_dark", bx + 14 - Math.round(w / 2) - (bx + 14 + w / 2 > view.w ? (bx + 14 + w / 2 - view.w + 2) : 0), by - 46, w, 14);
      TB.text(ctx, txt, bx + 14 - (bx + 14 + w / 2 > view.w ? (bx + 14 + w / 2 - view.w + 2) : 0), by - 43, { align: "center", color: TB.COL.cream });
    }
    // joystick ghost
    var j = input.joy;
    if (j.active) {
      ctx.fillStyle = "rgba(255,244,220,0.18)"; ctx.fillRect(Math.round(j.sx - 12), Math.round(j.sy - 12), 24, 24);
      ctx.fillStyle = "rgba(255,244,220,0.5)"; ctx.fillRect(Math.round(j.sx + j.x * 12 - 4), Math.round(j.sy + j.y * 12 - 4), 8, 8);
    }
  }
})();
