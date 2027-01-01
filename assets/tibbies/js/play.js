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
  // where the cat likes to sit (tiles): the garden fence, the blossom tree, the path, the foot of the wall
  var CAT_SPOTS = [[30, 28], [21, 29], [33, 31], [36, 27], [28, 31], [19, 26]];
  var FRIENDS = (D.friendIds || []).map(function (id) { return D.friends[id]; });
  // The newer animals are placed from these tables when the valley is entered, not from world.spots:
  // a new key there would reserve ground before the seeded scatter runs and move every tree after it.
  // Dogs (one solid tile each). at: the tile; alt: spare tiles, should something have been put on the first.
  var POSTS = {
    sam: { at: [21, 48] },                                           // open meadow, east of the yak, clear all round
    // Fluff lies out on the lake shore, west of the beach towel. (world.spots still has the old place in the
    // courtyard: taking that key out would move the valley's seeded scatter. `move` puts this table first.)
    fluff: { at: [42, 55], alt: [[43, 55], [42, 54], [41, 55]], move: true },
    // by the campfire, far out in the forest: as far from the cave door as she could get. North-east of the
    // fire: the tile south-east of it is Noodle's, once Noodle is out of the bramble and home.
    // (and no pine on the tile south of her, which would stand in front of her)
    mochi: { at: [86, 50], alt: [[85, 53], [86, 53], [87, 53]] },
    // Booda sits at the water's edge, east of Fluff, clear of the towel and of Pema's place (47, 53)
    booda: { at: [50, 56], alt: [[51, 56], [50, 55], [49, 55]] },
  };
  // The bramble Noodle is caught in: [tx, ty], the first that is open ground with room either side.
  // (each has open ground for two tiles south of it too: a pine standing there would hide the bush)
  var BRAMBLE = { id: "noodle", tiles: [[89, 44], [89, 45], [87, 41], [86, 34]] };
  function brambleSpot() {
    var i, c, found = null;
    play.bramble = null;
    for (i = 0; i < BRAMBLE.tiles.length && !found; i++) {
      c = BRAMBLE.tiles[i];
      if (!world.isSolid(c[0], c[1]) && !world.isSolid(c[0] - 1, c[1]) && !world.isSolid(c[0] + 1, c[1])) found = c;
    }
    if (!found) return null;
    clearScatter(found[0] - 1, found[1]); clearScatter(found[0], found[1]); clearScatter(found[0] + 1, found[1]);
    play.bramble = { tx: found[0], ty: found[1], x: found[0] * T + 8, y: found[1] * T + 12 };
    return { tx: found[0], ty: found[1] };
  }
  // Cats (solid to nobody). spots: the tiles of a routine, home first. px: the exact place of a cat who stays put.
  var CATS = {
    kiko: { spots: [[65, 44], [61, 44], [66, 45], [60, 45]], homeBias: 0.6 },   // either end of the ping-pong table
    leo: { spots: [[36, 39]], px: { x: 580, y: 630 } },                          // Granny's step, by the road
  };
  // Sprinkles has gone a long way. He is seen at the far west end of the meadow (a pack of 3), then right
  // across the valley at the top of the forest, and last in its far south-east corner (a pack of 5). He is
  // nowhere at all until Leo has asked after him. Home is the place Leo keeps beside him.
  var SPRINKLES = { spots: [[5, 55], [86, 34], [90, 62]], home: { x: 568, y: 630 } };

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
    play.jukebox = null; by = {}; dawn = 0; lookT = 0;
    if (!francoisWalking()) play.walkZones = null;
    TB.actors = [];

    game.syncWorn();
    if (TB.net) TB.net.me();   // (which player this game is to the others)

    // the player
    var sp = world.spots.player;
    if (!st.x) { st.x = sp.tx * T + 8; st.y = sp.ty * T + 11; }
    if (TB.localTest) TB.debugUnlock = !!st.flags.testOpen;   // the test save has the whole valley open (main.js: ?testsave)
    var pl = new TB.Dog({ id: "player", name: st.name, coat: st.coat, markings: st.markings, x: st.x, y: st.y, mode: "player", voice: 1.05 });
    pl.dir = st.dir || "down";
    pl.ignoreLock = false;
    if ((st.flags.wearing === "crown" && !TB.inv.count("flower_crown")) || (st.flags.wearing === "headphones" && !TB.inv.count("headphones"))) st.flags.wearing = null;
    pl.accessory = st.flags.wearing || null;
    if (st.markings && st.markings.shades && (TB.look.EYES.indexOf(st.markings.shades) < 1 || (st.shades || []).indexOf(st.markings.shades) < 0)) delete st.markings.shades;   // (only what has been found, and never François's)
    if (st.as) TB.look.dress(pl, st.as);   // a new game as somebody who is not a tibbie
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
      if (spot) dog.born = { tx: spot.tx, ty: spot.ty };   // where you first met (game.dayOut)
      // Noodle is not at home: caught in the bramble at the far east edge of the forest, until somebody
      // comes with shears (play.bramble; the gardener lends hers)
      var ownSpot = spot;
      if (def.id === BRAMBLE.id && spot && !st.pack[def.id]) spot = brambleSpot() || spot;
      if (spot) { dog.x = spot.tx * T + 8; dog.y = spot.ty * T + 11; dog.home = { x: dog.x, y: dog.y, r: 26 }; }
      dog.wild = !st.pack[def.id];
      if (def.id === BRAMBLE.id && spot && play.bramble) { dog.tangled = dog.wild; dog.frozen = dog.wild; if (dog.wild) { dog.dir = "down"; dog.y = play.bramble.y; dog.home = { x: dog.x, y: dog.y, r: 0 }; dog.ownHome = { x: ownSpot.tx * T + 8, y: ownSpot.ty * T + 11, r: 26 }; } }
      // Jampa waits in the caves until he is brought up (if the caves never loaded, he waits by the door instead)
      // (he is at the door once The Grand Balloon has been shooed, or if an older save has met him there already)
      if (dog.wild && ((def.zone === "caves" && !game.bossBeaten("boss_balloon") && !st.met[def.id] && TB.delve && TB.delve.start) || !spot)) dog.hidden = dog.stowed = true;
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
    makeOldMonk();   // the old monk on his cushion: one of the pack keeps his feet warm (see "the old monk" below)

    // the dogs who are not tibbies. The mastiffs are two tiles wide, the rest take one, and nobody walks
    // through any of them. (Posts from the last visit are freed first: a post can move if something was put on it.)
    Object.keys(play.posts || {}).forEach(function (id) { postSolid(play.posts[id], false); });
    play.posts = {};
    FRIENDS.forEach(function (f) {
      if (f.cat || !game.friendHere(f.id)) return;
      var s = postFor(f.id);
      if (!s || !TB.has(TB.friendSpr(f, "sit_0"))) return;
      var wide = !f.small && !f.mid;
      var friend = new TB.Friend({
        id: f.id, name: f.name, key: f.id, voice: f.voice, naps: f.naps, small: f.small, mid: f.mid, spins: f.spins,
        prop: null,   // (Fluff's toy used to lie here for good: now it is the squeaky duck, out now and then: keepTick)
        x: wide ? (s.tx + 1) * T : s.tx * T + 8, y: s.ty * T + 13,
      });
      friend.post = { tx: s.tx, ty: s.ty, wide: wide, x: friend.x, y: friend.y };
      play.posts[f.id] = friend.post;
      if (POSTS[f.id]) clearScatter(s.tx, s.ty);
      // somebody who is out walking with you leaves no solid place behind (game.assignRoles, below, gets them
      // up through play.walkWith, which also fills the post again should they turn out not to be coming)
      if (st.followers.indexOf(f.id) >= 0 && game.friendIn(f.id)) friend.away = true;
      else postSolid(friend.post, true);
      play.friends[f.id] = friend;
      play.people.push(friend);
      TB.actors.push(friend);
    });

    // Calpurnia the cat: her places are near the cave and the garden, and the last of them is Braxton's side
    play.cat = null; play.cats = {};
    if (TB.Cat && game.friendHere("calpurnia") && TB.has(TB.friendSpr("calpurnia", "sit_0"))) {
      var bx = play.friends.braxton, places = [];
      // (never on a garden bed: she would be sitting on the carrots)
      function onBed(f) { return (world.plots || []).some(function (p) { return p.tx === f.tx && p.ty === f.ty; }); }
      CAT_SPOTS.forEach(function (c) { var f = world.nearestFree(c[0], c[1], 3); if (f && !onBed(f)) places.push(f); });
      // she settles against his left side, the far one from the path and the cave door: whoever comes up
      // the path finds Braxton first (if that tile is ever built on, by his right paw as before)
      var side = null;
      if (bx) {
        side = { x: bx.x - 25, y: bx.y + 1 };
        if (world.isSolid(Math.floor(side.x / T), Math.floor(bx.y / T))) { side = { x: bx.x + 11, y: bx.y + 4 }; places.push({ tx: Math.floor(bx.x / T), ty: Math.floor(bx.y / T) + 1 }); }
        else { places.push({ tx: Math.floor(side.x / T), ty: Math.floor(bx.y / T) }); clearScatter(Math.floor(side.x / T), Math.floor(bx.y / T)); }
      }
      if (places.length > 1) {
        var cat = new TB.Cat({ id: "calpurnia", name: "Calpurnia", spots: places, pal: bx || null, side: side });
        play.cat = cat; play.cats.calpurnia = cat;
        TB.actors.push(cat);
      }
    }
    // the other cats: Kiko by the ping-pong table, Leo on Granny's step, and Sprinkles wherever the story has him
    if (TB.Cat) {
      Object.keys(CATS).forEach(function (id) {
        var c = CATS[id], cdef = D.friends[id];
        if (!cdef || !game.friendHere(id) || !TB.has(TB.friendSpr(id, "sit_0"))) return;
        var kit = new TB.Cat({ id: id, name: cdef.name, voice: cdef.voice, naps: cdef.naps, homeBias: c.homeBias, quest: true, reach: 26, spots: c.spots.map(function (p) { return { tx: p[0], ty: p[1] }; }) });
        c.spots.forEach(function (p) { clearScatter(p[0], p[1]); });
        if (c.px) kit.pin(c.px.x, c.px.y);
        play.cats[id] = kit;
        play.people.push(kit);
        TB.actors.push(kit);
      });
      if (D.friends.sprinkles && play.cats.leo && TB.has(TB.friendSpr("sprinkles", "sit_0"))) {
        var lost = new TB.Cat({ id: "sprinkles", name: D.friends.sprinkles.name, voice: D.friends.sprinkles.voice, quest: true, reach: 26, spots: SPRINKLES.spots.map(function (p) { return { tx: p[0], ty: p[1] }; }) });
        SPRINKLES.spots.forEach(function (p) { clearScatter(p[0], p[1]); });
        lost.hidden = true; lost.pin();
        play.cats.sprinkles = lost;
        play.people.push(lost);
        TB.actors.push(lost);
      }
    }
    play.reuniting = false; play.digSeen = null;
    syncSprinkles();
    // nobody starts out standing inside somebody who has just sat down here
    if (pl.blockedAt(pl.x, pl.y)) { var out = world.nearestFree(Math.floor(pl.x / T), Math.floor(pl.y / T), 12); pl.x = out.tx * T + 8; pl.y = out.ty * T + 11; TB.trailReset(pl.x, pl.y); }

    // decorations saved from earlier (clear the last visit's first: their objects, solid tiles, lights and acts)
    world.objects = world.objects.filter(function (o) {
      if (!o.decorRef) return true;
      if (o.layer === 1) world.setSolid(o.tx, o.ty, false);
      return false;
    });
    world.lights = world.lights.filter(function (l) { return !(l.obj && l.obj.decorRef); });
    world.acts = world.acts.filter(function (a) { return a.type !== "decor"; });
    // something saved on a tile that has since been built on (the courtyard signpost moved) could never be
    // picked up again: it goes back in the bag
    var handed = null;
    st.decor = st.decor.filter(function (d) {
      if (!world.isSolid(d.tx, d.ty)) return true;
      TB.inv.add(d.item, 1); handed = d.item;
      return false;
    });
    if (handed) TB.toast("Something you had put out was in the way of something new. It is back in your bag.", D.itemIcon(handed), 6);
    st.decor.forEach(function (d) { play.addDecor(d); });
    world.objects.sort(function (a, b) { return a.sy - b.sy; });

    game.ribbonHearts();
    if (TB.sticks) TB.sticks.enter();
    if (TB.wall) TB.wall.enter();
    if (TB.chase) TB.chase.enter();
    play.newDay(true);
    game.pursePay();
    game.assignRoles(true);
    game.updateFrancois();
    Object.keys(play.dogs).forEach(function (id) {
      var d = play.dogs[id];
      if (d.mode === "post" && d.post) { d.x = d.post.tx * T + 8; d.y = d.post.ty * T + 11; d.setState("sit"); }
    });
    // whoever is walking with you stands in a short line beside or behind you, not on top of you
    syncSprinkles();
    play.lineUp();
    keepHours();
    play.cam.x = pl.x - view.w / 2; play.cam.y = pl.y - view.h / 2;
    clampCam();
    play.started = true;
    play.zoneId = world.zoneAtPx(pl.x, pl.y).id;
    play.balloonT = st.flags.intro ? 50 + Math.random() * 60 : 1e9;
    musicNow();

    // The Cone was shooed and the game was closed before the morning after it: it is this morning.
    // (Coming up from the caves, the cave's own way out sees to it: play.waking.)
    var owed = morningOwed() && !play.waking;
    if (!st.flags.intro) play.intro();
    else {
      var away = game.awayEarnings();
      if (away.earned > 0 && away.mins > 2) {
        st.biscuits += away.earned;
        var hrs = away.mins >= 90 ? Math.round(away.mins / 60) + " hours" : Math.max(1, Math.round(away.mins)) + " minutes";
        if (owed) TB.toast("While you were away (" + hrs + "), the lookouts earned " + TB.biscuits(away.earned) + "." + (away.capped ? " Then they fell asleep." : ""), "ui/i_biscuit", 7);
        else TB.say(["While you were away (" + hrs + "), the pack kept watch.", "The lookouts earned " + TB.biscuits(away.earned) + "." + (away.capped ? " Then they fell asleep." : "")], { who: TB.whoDog(fr, "happy") });
      }
      if (owed) { sunsetBack(); wakeByBed(); quietMorning(); }
      // a save from before cave gear had levels: once, what is different
      game.gearWorn("charm");
      if (st.flags.gearNews === 1) { st.flags.gearNews = 2; TB.toast("Cave gear has changed. You take one charm, one collar, one thing carried and one worn. Pick them in your Bag, under Cave gear.", "items/moonstone", 10); }
    }
    payHeld();
    TB.look.settle(st);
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
  // The roof (the top 16 rows) lies on the wall-top tile row. Anybody going through passes under it; only at the sunset,
  // when the cats sit up there, is it left behind them ("low": the front without its roof).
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
    TB.sheets.gatefront = { img: c, frames: { front: { x: 0, y: 0, w: 48, h: 64, ax: src.ax, ay: src.ay }, low: { x: 0, y: T, w: 48, h: 64 - T, ax: src.ax, ay: src.ay - T } } };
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

  play.exit = function () { play.jukebox = null; play.save(); };

  // ---------------------------------------------------------------- the music of the valley
  // What should be playing: a tune picked from the Tunes list (screens.js); thunder and fireworks; the quiet morning;
  // somebody you have been beside for a while; the night; and by day, the part of the valley you are in. Any that is
  // left out of tunes.js falls back to what played there before it.
  var LINGER = 6, BESIDE = 32, LOOK = 0.25;   // seconds before a place or a friend changes the tune, pixels, and how often to look
  var OUT = { meadow: "wild", forest: "wild", lake: "wild", pass: "heights", hilltop: "heights" };   // (home: the village, the courtyard and the garden)
  var by = {}, zone = {}, dawn = 0, lookT = 0;
  play.jukebox = null;
  // the answer has to be the same for a while before it counts, so that walking to and fro over a border changes nothing
  function settle(o, v, dt) {
    if (v === o.is || v !== o.next) { o.next = v; o.t = 0; }
    else if ((o.t += dt) >= LINGER) { o.is = v; o.t = 0; }
  }
  // the tune of whoever you are beside, if they have one. (Not when they are out walking with you: it would never stop)
  function besideTune() {
    var pl = TB.player, best = null, bd = BESIDE;
    Object.keys(play.friends).forEach(function (id) {
      var a = play.friends[id], tune = (D.friends[id] || {}).tune, d;
      if (!tune || a.hidden || a.mode === "follow") return;
      d = TB.dist(pl.x, pl.y, a.x, a.y);
      if (d <= bd) { bd = d; best = tune; }
    });
    return best;
  }
  function tuneNow() {
    var A = TB.audio;
    if (play.jukebox) return play.jukebox;
    if (play.fright && A.has("shelter")) return "shelter";
    if (dawn > 0 && A.has("morning")) return "morning";
    if (by.is && A.has(by.is)) return by.is;
    if (TB.time.isNight()) return "night";
    return A.first(zone.is === "heights" ? ["heights", "wild", "valley"] : zone.is ? ["wild", "valley"] : ["valley"]);
  }
  // at once, wherever you have just been put
  function musicNow() {
    if (!TB.audio || !TB.audio.music) return;
    zone = { is: OUT[world.zoneAtPx(TB.player.x, TB.player.y).id] || null };
    TB.audio.music(tuneNow());
  }
  play.musicNow = musicNow;
  function musicTick(dt, busy) {
    var A = TB.audio, want;
    if (!A || !A.music || play.cutscene || play.gathering || (lookT += dt) < LOOK) return;
    dt = lookT; lookT = 0;
    if (!busy) { settle(by, besideTune(), dt); settle(zone, OUT[play.zoneId] || null, dt); dawn -= dt; }
    if (A.wanted() !== "morning") dawn = 0;   // (played to its end, or something else came first: it is not begun again)
    want = tuneNow();
    if (want !== A.wanted()) A.music(want);
  }

  // The page was closed in the middle of a dream (delve.hold): what waking up there would have brought home
  function payHeld() {
    var st = TB.state, d = st.delve, h = d && d.held, i, b;
    if (!h) return;
    delete d.held;
    if (typeof h !== "object") return;
    b = Math.max(0, Math.floor(+h.b) || 0);
    st.biscuits += b;
    d.runs = (d.runs || 0) + 1; d.banked = (d.banked || 0) + b; d.treats = (d.treats || 0) + (+h.treats || 0);
    var items = (Array.isArray(h.items) ? h.items : []).filter(function (id) { return !!D.items[id]; });
    for (i = 0; i < items.length; i++) TB.inv.add(items[i], 1);
    if (h.run && h.run.f === d.best && !(d.bestRun && d.bestRun.f >= h.run.f)) d.bestRun = h.run;
    if (b || items.length) TB.toast("Your last dream was cut short. You woke with " + (b ? TB.biscuits(b) : "") + (b && items.length ? " and " : "") + (items.length ? "what you had found" : "") + ".", "ui/i_biscuit", 7);
  }

  play.save = function () {
    var st = TB.state, pl = TB.player;
    if (pl) { st.x = pl.x; st.y = pl.y; st.dir = pl.dir; }
    TB.store.write();
  };

  play.newDay = function () {
    var st = TB.state;
    var spots = world.digSpotsFor(st.day);
    play.digSpots = spots.filter(function (s) { return !st.dug[s.id]; });
    if (world.offering) world.offering.key = game.offeringKey();
    // the finds lie somewhere else each morning
    if (!st.flags.finds) st.flags.finds = 1 + TB.randInt(1e9);
    world.scatter(st.day, st.flags.finds, function (tx, ty) {
      return !!postAt(tx, ty) || st.decor.some(function (d) { return d.tx === tx && d.ty === ty; }) || spots.some(function (s) { return s.tx === tx && s.ty === ty; });
    });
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
    if (postAt(tx, ty)) { TB.toast("Somebody sits there.", null, 2); TB.sfx("nope"); return false; }   // (and is out walking with you just now)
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

  // ---------------------------------------------------------------- nobody stands on top of you
  // Whoever is walking with you is put on your own pixel when nobody can see them arrive (the valley is
  // entered, you wake by the bed, a scene is set behind a fade), and whoever is drawn last then hides you.
  // This lays a short trail over free ground leading away from you (behind you first, then to either side;
  // never a solid tile, the mist, or a bed) and stands each of them on it at their own distance (followGap),
  // so you are in plain view and the line simply walks on from there.
  //   soft  for when it can be seen (somebody asked along from the Pack Book, a tibbie who has just come
  //         home): a trail you have already walked is kept, and only those standing on you are moved
  //   sit   they wait sitting down
  var STANDOFF = 6;   // a little further off than they walk, so that sprites standing still do not overlap (nobody stirs for anything under 14)
  play.lineUp = function (soft, sit) {
    var pl = TB.player, need = 0, tp;
    if (!pl) return;
    var list = TB.actors.filter(function (a) { return a !== pl && a.mode === "follow" && !a.hidden; });
    if (!list.length) return;
    list.forEach(function (a) { need = Math.max(need, (a.followGap || 18) + STANDOFF); });
    tp = TB.trailPoint(14);
    var walked = TB.dist(tp.x, tp.y, pl.x, pl.y) > 8;
    if (!(soft && walked)) layTrail(Math.min(12, Math.ceil(need / T) + 1), list);
    list.forEach(function (a) {
      if (soft && walked && TB.dist(a.x, a.y, pl.x, pl.y) > 6) return;
      var p = TB.trailPoint((a.followGap || 18) + STANDOFF);
      a.x = p.x; a.y = p.y; a.path = null;
      if (a.walkT) a.walkT = 0;
      if (!sit) return;
      if (a.cat) a.state = "sit";
      else if (a.setState) { a.setState("sit"); a.dir = "down"; a.thinkT = 8; }   // (thinkT: not up again at once)
    });
  };
  // a trail of up to n tiles from where the player stands, newest point at the player's feet
  function layTrail(n, walkers) {
    var pl = TB.player, tx = Math.floor(pl.x / T), ty = Math.floor((pl.y - 3) / T), i, k;
    var DIRS = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
    // behind you, then either side, and in front of you last. (Facing up, the sides come before behind:
    // whoever stands south of you is drawn across your feet.)
    var order = pl.dir === "up" ? ["left", "right", "down", "up"] : pl.dir === "left" ? ["right", "up", "down", "left"] : pl.dir === "right" ? ["left", "up", "down", "right"] : ["up", "left", "right", "down"];
    var used = {}, beds = {}, taken = {};
    used[tx + "," + ty] = 1;
    world.objects.forEach(function (o) { if (o.id === "bed" || o.bed) beds[o.tx + "," + o.ty] = 1; });
    TB.actors.forEach(function (a) { if (a !== pl && !a.hidden && walkers.indexOf(a) < 0) taken[Math.floor(a.x / T) + "," + Math.floor((a.y - 3) / T)] = 1; });
    // strict: not where somebody else already is, either
    function free(x, y, strict) { var key = x + "," + y; return !used[key] && !beds[key] && !world.blocked(x, y) && !(strict && taken[key]); }
    function run(d) { var c = 0; while (c < n && free(tx + DIRS[d][0] * (c + 1), ty + DIRS[d][1] * (c + 1), true)) c++; return c; }
    var dir = null, best = -1;
    for (i = 0; i < order.length && best < n; i++) { k = run(order[i]); if (k > best) { best = k; dir = order[i]; } }
    var pts = [{ x: pl.x, y: pl.y }], cx = tx, cy = ty, tries = [dir].concat(order), strict, c, moved;
    for (i = 0; i < n; i++) {
      moved = false;
      for (strict = 1; strict >= 0 && !moved; strict--) {
        for (k = 0; k < tries.length && !moved; k++) {
          c = DIRS[tries[k]];
          if (free(cx + c[0], cy + c[1], !!strict)) { cx += c[0]; cy += c[1]; moved = true; tries = [tries[k]].concat(order); }
        }
      }
      if (!moved) break;
      used[cx + "," + cy] = 1;
      pts.push({ x: cx * T + 8, y: cy * T + 11 });
    }
    if (pts.length < 2) return;   // walled in: they stay as they are
    var end = pts[pts.length - 1];
    TB.trailReset(end.x, end.y);
    for (i = pts.length - 1; i > 0; i--) {
      var a = pts[i], b = pts[i - 1], d = TB.dist(a.x, a.y, b.x, b.y), steps = Math.max(1, Math.floor(d));
      for (k = 1; k <= steps; k++) TB.trailPush(a.x + (b.x - a.x) * k / steps, a.y + (b.y - a.y) * k / steps);
    }
  }
  // it was a dream: you wake up beside the good bed in the courtyard
  function wakeByBed() {
    var pl = TB.player, bedAt = world.nearestFree(37, 20, 4);
    if (!bedAt) return;
    pl.x = bedAt.tx * T + 8; pl.y = bedAt.ty * T + 11; pl.dir = "down";
    TB.trailReset(pl.x, pl.y);
    play.cam.x = pl.x - view.w / 2; play.cam.y = pl.y - view.h / 2;
  }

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
      if (TB.scene !== play || TB.state !== st || play.francois !== fr) return;   // (left again already: he says it next time)
      TB.say(lines, {
        who: TB.whoDog(fr), onDone: function () {
          st.flags.intro = 1;
          play.cutscene = false;
          play.balloonT = 16;
          TB.toast(input.touch ? "Drag to walk. Tap a thing to use it. Tap twice to run there." : "Arrows or WASD to walk, Shift to run. E or Space to talk.", "ui/i_paw", 6);
          setTimeout(function () { TB.toast(input.touch ? "The buttons bark, sniff and sit." : "B barks, Q sniffs for buried things, X sits, Tab opens the menu.", "ui/i_paw", 7); }, 6500);
          TB.store.write();
        },
      });
    }, 900);
  };

  // ---- the parts of the story
  // Every frame (from play.update). When a new part has begun it is announced by a toast ("Part II: Under
  // the Monastery"), once the screen is clear: the intro heard, no scene, nothing being said, and no other
  // toast for a moment. A save from before the parts had names takes up the part it is in without a word.
  function storyTick(dt) {
    var st = TB.state;
    if (!play.gathering) {
      // a sunset that was left in the middle (the game was closed, or the valley entered afresh)
      if (play.sunset) play.sunset = null;
      if (play.camDy) play.camDy = 0;
      if (st.flags.sunsetBack) { sunsetBack(); game.assignRoles(true); syncSprinkles(); play.lineUp(); }
    } else if (play.sunset && play.sunset.set) play.camDy = sunsetCamDy();   // the phone may be turned in the middle of it
    if (!st.flags.intro || play.cutscene || play.fadeDir || ui.busy() || ui.toasts.length) { play.actQuiet = 0; return; }
    play.actQuiet = (play.actQuiet || 0) + dt;
    if (play.actQuiet < 1.5) return;
    play.actQuiet = 0;
    if (TB.net && TB.net.want && TB.board) { TB.board.offer(); return; }
    if (st.flags.act === undefined && TB.packSize() > 0) { st.flags.act = game.actNumber(); return; }
    var news = game.actNews();
    if (news) { TB.toast(news, "ui/i_star", 6); TB.sfx("unlock"); play.save(); return; }
    var set = game.newlyReady();
    if (set.length) { TB.toast("You have everything for " + (set.length > 2 ? set.slice(0, 2).join(", ") + " and others" : set.join(" and ")) + ".", "ui/i_paw", 4); play.save(); return; }
    // somebody new has turned up in the valley: said once, and they are at their place from the next time you come out
    var came = game.friendArrivals();
    if (came.length) {
      var hint = { braxton: "Somebody big has come to keep the cave mouth.", fluff: "Somebody small is lying out on the lake shore.", hana: "Somebody small is waiting by the café.", sam: "Somebody has turned up in the meadow.", mochi: "Somebody small is by a campfire, a long way out in the forest.", kiko: "Somebody is watching the ping-pong table.", leo: "Somebody is sitting near Granny's house, looking down the road.", booda: "Somebody gentle is sitting by the lake." };
      // (a game from before the friends came one by one may find several at once: no need to announce a crowd)
      if (came.length <= 2) came.forEach(function (id) { if (hint[id]) TB.toast("A new face in the valley. " + hint[id], "ui/i_paw", 6); });
      play.save();
    }
  }

  // ---- the sunset on the wall
  // Everybody who has come home is there. The pack takes the wall, as it does for any gathering. The cats
  // sit on it among the lions: the brothers side by side on the gatehouse roof, next to you, and Kiko and
  // Calpurnia each on a stone the lions clear by moving up one. The dogs who are not tibbies sit along the
  // foot of the wall, on the road side: the mastiffs at the ends, Sam beside Gonpo, the small ones in the
  // middle before the gate, and Booda in the midst of them. All of it is inside what an upright phone shows (about tiles 41 to 53).
  var SUNSET_ROW = ["gonpo", "sam", "mochi", "booda", "fluff", "hana", "braxton"];   // west to east along the foot of the wall
  var SUNSET_CATS = { kiko: -2, calpurnia: 5 };   // a stone of the wall top each, in tiles from François's: Calpurnia's is the one above Braxton

  // puts the friends and the cats in their places; returns { dogs: [ids], cats: [ids] }
  function sunsetCast() {
    var pl = TB.player, fs = world.spots.francois.wall, cast = { dogs: [], cats: [] }, wallY = fs.ty * T + 13;
    var lo = 1e9, hi = -1e9;
    world.slots.forEach(function (s) { lo = Math.min(lo, s.tx); hi = Math.max(hi, s.tx); });
    function there(id) { return game.friendIn(id) && !!play.animal(id) && TB.has(TB.friendSpr(id, "sit_0")); }   // (and drawn: no picture, no place)
    function put(id, x, y) {
      var a = play.placeAnimal(id, Math.round(x), Math.round(y));
      if (a) (a.cat ? cast.cats : cast.dogs).push(id);
      return a;
    }
    Object.keys(SUNSET_CATS).forEach(function (id) {
      if (!there(id)) return;
      var off = SUNSET_CATS[id], tx = fs.tx + off, step = off < 0 ? -1 : 1, movers = [], room = true;
      Object.keys(play.dogs).forEach(function (k) {
        var d = play.dogs[k];
        if (d === play.francois || d.mode !== "post" || !d.post || d.post.ty !== fs.ty || (d.post.tx - tx) * step < 0) return;
        movers.push(d);
        if (d.post.tx + step < lo || d.post.tx + step > hi) room = false;
      });
      if (room) movers.forEach(function (d) { d.post.tx += step; d.x = d.post.tx * T + 8; d.path = null; });
      put(id, tx * T + 8, wallY);
    });
    if (there("leo")) {
      put("leo", (fs.tx + 2) * T + 11, wallY);
      if (there("sprinkles")) put("sprinkles", (fs.tx + 3) * T + 7, wallY);
    } else if (play.cats && play.cats.sprinkles && play.cats.sprinkles.where === "follow") put("sprinkles", (fs.tx + 2) * T + 11, wallY);   // on his way home behind you: he sits in what will be Leo's place (sunsetOver sends him "home", which is at your heels again)
    // the foot of the wall: each takes the room its picture needs (Fluff's toy lies to the right of the paws),
    // closed up a little if a narrow screen asks for it
    var row = SUNSET_ROW.filter(there), n = row.length, total = 0;
    var ext = row.map(function (id) {
      var a = play.friends[id], f = TB.frame(TB.friendSpr(id, "sit_0")) || { w: 26, ax: 13 };
      var e = { l: f.ax - 2, r: f.w - f.ax - 2 + (a && a.prop && TB.has(a.prop) ? 8 : 0) };
      total += e.l + e.r;
      return e;
    });
    var gap = n > 1 ? TB.clamp((Math.min(view.w, 190) - 6 - total) / (n - 1), -5, 8) : 0;
    var x = pl.x - (total + gap * (n - 1)) / 2, footY = (fs.ty + 4) * T + 16;
    row.forEach(function (id, i) {
      var a = play.friends[id];
      put(id, x + ext[i].l, footY + (a && a.small ? 6 : 0));   // the small ones a step forward, on the road
      x += ext[i].l + ext[i].r + gap;
    });
    return cast;
  }

  // On a low, wide screen the foot of the wall would be under the words: look a little further down. Never
  // so far that the top of the wall, which is what the scene is about, leaves the top of the screen.
  function sunsetCamDy() { return Math.max(0, Math.min(Math.round(153 - view.h / 2), Math.floor(view.h / 2) - 36)); }

  // the bark that answers François: the pack on the wall, the friends at its foot (a wag and a heart each,
  // and Sam turns his three quick circles), and the cats, who do not bark, pleased all the same
  function sunsetChorus(scene) {
    function live() { return play.sunset === scene && play.gathering; }
    Object.keys(play.dogs).forEach(function (id, i) {
      var d = play.dogs[id];
      if (!d.wild) setTimeout(function () { if (!live()) return; d.setState("happy"); d.say("bubble_heart", 3); TB.sfx("bark", { pitch: d.voice }); }, i * 120);
    });
    scene.cast.dogs.forEach(function (id, i) {
      var a = play.animal(id);
      setTimeout(function () {
        if (!live() || !a) return;
        a.greet(); a.say("bubble_heart", 3);
        if (a.spins && a.spin) a.spin();
      }, 400 + i * 220);
    });
    scene.cast.cats.forEach(function (id, i) {
      var a = play.animal(id);
      setTimeout(function () { if (!live() || !a) return; a.greet(); a.say("bubble_heart", 3); }, 700 + i * 260);
    });
  }

  // after "Watch the sunset" (or a game closed in the middle of one): whoever was walking with you is
  // walking with you again, and the clock goes back to where it was
  function sunsetBack() {
    var st = TB.state, b = st.flags.sunsetBack;
    if (!b) return false;
    delete st.flags.sunsetBack;
    if (typeof b.clock === "number") st.clock = b.clock;
    if (Array.isArray(b.followers)) st.followers = b.followers.slice();
    return true;
  }

  // the dedication has been read: everybody goes back to their own places behind it, where nobody sees them go
  function sunsetOver(scene) {
    var st = TB.state, fr = play.francois, pl = TB.player, first = !st.seenEnding;
    if (play.sunset !== scene) return;
    play.sunset = null;
    st.seenEnding = true;
    scene.cast.dogs.concat(scene.cast.cats).forEach(function (id) { play.sendHome(id); });
    play.cutscene = false; play.gathering = false; play.camDy = 0;
    sunsetBack();
    Object.keys(play.dogs).forEach(function (id) { var d = play.dogs[id]; if (d.state === "happy") d.setState("sit"); });
    pl.setState("idle");
    // (a step back into the courtyard: the seat was under the end of the gatehouse roof)
    pl.x = 47 * T + 8; pl.y = 21 * T + 11; TB.trailReset(pl.x, pl.y);
    fr.place = null;   // wherever the hour says he should be
    game.assignRoles(true); game.updateFrancois(); keepHours();
    // (the lions who had moved up a stone for a cat are back on their own)
    Object.keys(play.dogs).forEach(function (id) {
      var d = play.dogs[id];
      if (d !== fr && d.mode === "post" && d.post) { d.x = d.post.tx * T + 8; d.y = d.post.ty * T + 11; d.path = null; }
    });
    // and whoever is walking with you again is beside you, not on top of you
    syncSprinkles();
    play.lineUp();
    play.fade = 1; play.fadeDir = -1; play.fadeCb = null;
    if (first) TB.toast("François will walk as far as you like now. Just ask him.", "items/heart", 7);
    musicNow();
    play.save();
  }

  // The first time (a full wall, from talkFrancois) it is the ending. again: asked for afterwards, with
  // whoever has come home since. That one takes nothing away: it is evening for as long as it lasts, and
  // then the hour is what it was and whoever was walking with you still is.
  play.ending = function (again) {
    var st = TB.state, fr = play.francois, pl = TB.player;
    if (play.cutscene || play.gathering) return;
    again = !!again && !!st.seenEnding;
    var scene = play.sunset = { again: again, cast: { dogs: [], cats: [] } };
    function live() { return play.sunset === scene && play.gathering; }
    play.cutscene = true; play.gathering = true;
    pl.auto = null; pl.path = null;
    play.fadeTo(function () {
      if (!live()) return;
      var fs = world.spots.francois.wall;
      // whoever was walking with you is walking with you again afterwards (sunsetBack); the hour is only
      // put back when the sunset was asked for again
      st.flags.sunsetBack = again ? { clock: st.clock, followers: st.followers.slice() } : { followers: st.followers.slice() };
      st.followers = [];
      // the first time it is the next sunset there is; asked for again, it is only borrowed
      if (!again && st.clock >= 18.9 * 60) TB.time.skipTo(18.9); else st.clock = 18.9 * 60;
      // the first time the clock really has moved: a storm that was due earlier this evening is passed over
      // (it would break the moment the dedication closed). Fireworks later tonight still come.
      if (!again) { var fp = frightPlan(st.day); if (fp && fp.at <= st.clock) st.flags.frightDay = st.day; }
      // no balloon drifts through the scene (and none sets off: nobody could bark at it)
      play.balloons = []; play.balloonT = Math.max(play.balloonT, 60);
      game.assignRoles(true);
      fr.mode = "post"; fr.post = { tx: fs.tx, ty: fs.ty, dir: "down" }; fr.x = fs.tx * T + 8; fr.y = fs.ty * T + 11; fr.setState("sit"); fr.path = null;
      Object.keys(play.dogs).forEach(function (id) {
        var d = play.dogs[id];
        if (d.post && d.mode === "post") { d.x = d.post.tx * T + 8; d.y = d.post.ty * T + 11; d.path = null; d.setState("sit"); d.dir = "down"; d.emote = null; }
      });
      pl.x = (fs.tx + 1) * T + 8; pl.y = fs.ty * T + 11; pl.dir = "down"; pl.setState("sit");
      TB.trailReset(pl.x, pl.y);
      scene.cast = sunsetCast();
      play.camDy = sunsetCamDy(); scene.set = true;   // (storyTick keeps it right from here on)
      play.cam.x = pl.x - view.w / 2; play.cam.y = pl.y - 10 - view.h / 2 + play.camDy;
      clampCam();
      if (TB.audio && TB.audio.music) TB.audio.music("ending");
      setTimeout(function () {
        if (!live()) return;
        var lines = again ? S("story.sunset_again", [
          "Again? Good. It is different every time. I checked.",
          "Same wall. Same stone. Sit close, mon ami.",
          "Hush, now. This is the good part.",
        ]) : S("francois.sunset", [
          "Look at that. A full wall.",
          "Every little lion, home. I counted twice.",
          "You did this, {name}. I only pointed.",
          "The valley is in good paws now.",
          "As for me, I will be right here. I keep watch. Always.",
          "Now sit. The light is good. Watch with me a while.",
        ]);
        lines = [].concat(lines).map(function (l) { return game.fmt(l, { name: st.name }); });
        // once, at whichever sunset comes first after The Cone was shooed: a word about the quiet nights.
        // It goes after "the valley is in good paws" if he says that, and otherwise before his last line.
        if (game.bossBeaten("boss_cone") && !st.flags.coneSaid) {
          var cone = one(S("francois.cone_done", ["The valley sleeps well these nights. That was you, down in the dark. I noticed."])), at = -1;
          lines.forEach(function (l, i) { if (at < 0 && /good paws/.test(l)) at = i + 1; });
          if (cone) { lines.splice(at > 0 ? at : Math.max(0, lines.length - 1), 0, cone); scene.cone = true; }
        }
        TB.say(lines, {
          who: TB.whoDog(fr, "happy"), onDone: function () {
            if (!live()) return;
            if (scene.cone) st.flags.coneSaid = 1;   // said and heard: not when the lines were put together
            sunsetChorus(scene);
            setTimeout(function () {
              if (!live()) return;
              TB.screens.dedication(function () { sunsetOver(scene); });
            }, 3600);
          },
        });
      }, 1200);
    });
  };

  // "Come up to the wall at sunset." Asked once, when the wall is full; after that it is a row in his menu.
  function offerSunset() {
    TB.state.flags.sunsetAsked = 1;
    TB.confirm("Watch the sunset?", "Yes", "Not yet", function (yes) { if (yes) play.ending(); });
  }

  // The morning after The Cone was shooed for the first time. The bottom of the caves is quiet, and so was
  // the night: you wake at a quarter past six, beside the good bed. (Called when the valley has just been
  // entered again from the caves, with the player already put by the bed.)
  // It is kept count of in the save, so that a game closed between The Cone and the morning still gets it,
  // the next time the valley is entered (play.enter):
  //   st.flags.morningDue   this save was seen in the valley before The Cone was shooed: the morning is owed
  //   st.flags.morningSeen  it has been told (or the bottom was quiet before any of this was kept: nothing is owed)
  // What has just opened (look.js: TB.cavesDone, TB.wallFull). Each is told once in each game, when all is quiet again
  function tellWon() {
    var st = TB.state, fl = st.flags, lines = null;
    if (fl.wonTold || play.gathering || play.fright || play.waking || ui.busy() || morningOwed()) return;   // (wonTold: told of both, before 2.3.5)
    if (!fl.downTold && TB.cavesDone(st)) {
      fl.downTold = 1;
      lines = ["You beat the Dream Caves! Something new is open.",
        "Now you can go down as any friend in your pack, and use their move.",
        "At the cave door, pick \"Go down as\"."];
    } else if (!fl.newTold && TB.wallFull(st)) {
      fl.newTold = 1;
      TB.won();   // (remembered in this browser from here on)
      lines = ["Every tibbie is home! Something new is open.",
        "Now you can start a new game as any dog or cat, in any color you like!",
        "To do that, save and quit, then pick New game. This game is kept under Saved games."];
    }
    if (!lines) return;
    TB.sfx("levelup");
    TB.say(lines);
    TB.store.write();
  }
  function morningOwed() {
    var fl = TB.state.flags;
    if (fl.morningSeen) return false;
    if (!game.bossBeaten("boss_cone")) { fl.morningDue = 1; return false; }
    if (!fl.morningDue) { fl.morningSeen = 1; return false; }
    return true;
  }
  function quietMorning() {
    var st = TB.state, pl = TB.player, token = (play.morning = {});
    function live() { return play.morning === token && TB.scene === play; }
    play.cutscene = true;
    play.fade = 1; play.fadeDir = 0; play.fadeCb = null;   // dark until the first words are up
    TB.time.skipTo(6.25);
    // François is on the wall this morning, as the telling says: a walk he was on is over, without a word
    var wi = st.followers.indexOf("francois");
    if (wi >= 0) { st.followers.splice(wi, 1); play.francois.place = null; }
    game.assignRoles(true); game.updateFrancois(); keepHours();
    Object.keys(play.dogs).forEach(function (id) {
      var d = play.dogs[id];
      if (d.mode === "post" && d.post) { d.x = d.post.tx * T + 8; d.y = d.post.ty * T + 11; d.path = null; d.setState("sit"); }
    });
    pl.dir = "down";
    // whoever is walking with you spent the night by the bed too: sitting in a row next to you, not on you
    syncSprinkles();
    play.lineUp(false, true);
    pl.setState("sleep");
    dawn = 90;
    musicNow();
    setTimeout(function () { if (live() && play.fade >= 1) play.fadeDir = -1; }, 700);
    TB.say([].concat(S("story.morning", [
      "Nobody in the valley had a bad dream last night.",
      "On the wall, François kept watch anyway.",
      "It is morning. Somebody has left a biscuit by the bed.",
    ])), { onDone: function () {
      if (!live()) return;
      play.morning = null;
      play.cutscene = false;
      st.flags.morningSeen = 1;   // told to the end (saved just below)
      if (play.fade > 0) play.fadeDir = -1;
      pl.setState("idle");
      game.earn(1, false, pl.x, pl.y - 18);   // the biscuit by the bed
      TB.toast(S("story.morning_quiet", "The night was quiet."), "ui/i_sun", 5);
      // Braxton's wish is done (talkFriend). He stays where he is, by the cave door, until you have been to see him
      if (play.friends.braxton && !game.friendIn("braxton")) {
        setTimeout(function () { if (TB.scene === play && !game.friendIn("braxton")) TB.toast(S("story.morning_braxton", "Braxton is looking your way from the cave door. He would like a word."), "items/bubble_heart", 7); }, 4200);
      }
      play.save();
    } });
  }

  // ---------------------------------------------------------------- talking
  var TREATS = [["green_bean", "bean", 8], ["cheese", "cheese", 6], ["turkey", "turkey", 10], ["boiled_egg", "egg", 5]];

  function francoisWalking() { return TB.state.followers.indexOf("francois") >= 0; }

  function talkFrancois(fr) {
    var st = TB.state, who = TB.whoDog(fr);
    if (!st.flags.intro || fr.danceT > 0) return;   // (let him finish)
    if (play.fright && !play.fright.comforted) {
      // (francois.fireworks is what he says about the sparks down in the caves; the valley has its own lines)
      var frightLines = play.fright.kind === "storm" ? S("francois.storm", null) : S("francois.fireworks_valley", null) || S("francois.fireworks", null);
      TB.say([one(frightLines || ["I don't care for this. Sit with me."])], {
        who: TB.whoDog(fr, "worried"), onDone: function () { TB.toast("Sit beside him for a while.  (" + (input.touch ? "the sit button" : "X") + ")", "items/heart", 4); },
      });
      return;
    }
    // the wall is full and the sunset has not been watched yet (never in the middle of thunder or fireworks)
    var full = TB.packSize() >= TB.TOTAL, due = full && !st.seenEnding && !play.fright;
    if (st.flags.milestone) {
      var n = st.flags.milestone;
      st.flags.milestone = 0;
      var lines = (S("francois.pack_milestones." + n, []) || []).slice();
      // "find me before you go down": not once he has already stopped you at the cave door and said it all (enterCave)
      if (n === 4 && st.flags.cavesTold) lines = [];
      // the caves briefing, once, even when the pack went past four between two talks
      // (if you walk into the cave without it, enterCave has him say it there)
      if (n >= 4 && !st.flags.cavesTold && !st.delve.runs && !st.pack.jampa && st.delve.best < 5) { st.flags.cavesTold = 1; lines = lines.concat(game.cavesIntro()); }
      // what he has to say about the pack comes first, the twentieth home included: then the sunset is offered
      if (lines.length) { TB.say(lines, { who: who, onDone: due ? offerSunset : null }); return; }
    }
    if (due && !st.flags.sunsetAsked) { offerSunset(); return; }
    // one-time remarks about the bottom of the caves: the waiting room once The Thunderhead is shooed, a biscuit once The Cone is
    if (game.bossBeaten("boss_cone") && !st.flags.vetDone) { st.flags.vetDone = 1; st.flags.vetTold = 1; TB.say([one(S("francois.vet_done", ["You went all the way through. Here."]))], { who: TB.whoDog(fr, "happy"), onDone: function () { game.earn(40, false, fr.x, fr.y - 18); } }); return; }
    if (game.bossBeaten("boss_storm") && !st.flags.vetTold) { st.flags.vetTold = 1; TB.say([one(S("francois.vet", ["There is a waiting room down there. Bark at everything in it."]))], { who: TB.whoDog(fr, "worried") }); return; }

    var opts = [{ label: "Chat", onPick: function () { chatFrancois(fr); } }];
    // the sunset he asked you up for, until it has been watched
    if (due) opts.unshift({ label: "Watch the sunset", icon: "ui/i_sun", onPick: function () { play.ending(); } });
    TREATS.forEach(function (t) {
      if (TB.inv.count(t[0]) > 0) opts.push({ label: "Give " + D.items[t[0]].name.toLowerCase(), right: "×" + TB.inv.count(t[0]), icon: D.itemIcon(t[0]), onPick: function () { giveTreat(fr, t); } });
    });
    if (francoisWalking()) opts.push({ label: "Back to the wall", onPick: function () { endWalk(true); } });
    else opts.push({ label: "Walk?", onPick: function () { startWalk(fr); } });
    if (pongReady()) opts.push({ label: "Ping pong", onPick: askPingPong });
    // and again whenever you like, with whoever has come home since (play.ending: nothing is changed by it)
    if (st.seenEnding && !play.fright) opts.push({ label: "Watch the sunset", icon: "ui/i_sun", onPick: function () { play.ending(true); } });
    TB.menu({ title: "François", items: opts, width: 150, desc: false });
  }

  // the lines of a pool that speak only of friends who have come to the valley (all of them, if that leaves none)
  // (A name must stand by itself: "Sam" and "Sam's", but not "Same")
  var SPOKEN = { Braxton: "braxton", Sam: "sam", collie: "sam", "ping-pong table": "kiko", Fluff: "fluff", Booda: "booda" }, NAMED = {};
  function names(x, w) {
    if (!/^[A-Z]/.test(w)) return String(x).indexOf(w) >= 0;
    return (NAMED[w] = NAMED[w] || new RegExp(w + "(?![a-z])")).test(x);
  }
  function present(pool, me) {
    if (!Array.isArray(pool)) return pool;
    var l = pool.filter(function (x) { return !Object.keys(SPOKEN).some(function (w) { return SPOKEN[w] !== me && names(x, w) && !game.friendHere(SPOKEN[w]); }); });
    return l.length ? l : pool;
  }
  // On about one bright day in nine, around noon, he has his own sunglasses on: tortoiseshell, and nobody else has any.
  // Never on a day with thunder or fireworks in it, and not at the sunset.
  play.francoisShades = function () {
    var st = TB.state, h = TB.time.hour();
    return h >= 11 && h < 15 && !play.gathering && !play.sunset && !play.fright && !play.forceFright && TB.hash("shades" + st.day) % 9 === 0 && !frightPlan(st.day);
  };
  function dressFrancois() {
    var fr = play.francois, on, k, mk = TB.FRANCOIS.markings;
    if (!fr) return;
    on = play.francoisShades();
    if (on === !!fr.markings.shades) return;
    if (on) { mk = { shades: "tortoise" }; for (k in TB.FRANCOIS.markings) mk[k] = TB.FRANCOIS.markings[k]; }
    fr.markings = mk; fr.img = null;
  }

  function chatFrancois(fr) {
    var st = TB.state;
    // (what he has to say about them comes first, and now and then again)
    if (fr.markings.shades && (st.flags.shadesDay !== st.day || Math.random() < 0.25)) {
      st.flags.shadesDay = st.day;
      TB.say([one(S("francois.shades", ["The sun is bright today. One must be prepared."]))], { who: TB.whoDog(fr) });
      return;
    }
    var pool = francoisWalking() ? S("francois.idle_walk", ["Lead on. I'm right behind you."]) : fr.place === "cafe" ? S("francois.idle_cafe", ["Outdoor dining. The only civilised way to eat."]) : S("francois.idle_wall", ["Nothing to report. That is the best kind of report."]);
    if (st.seenEnding && !francoisWalking() && Math.random() < 0.5) pool = S("francois.after", pool);
    TB.say([one(present(pool))], { who: TB.whoDog(fr) });
  }

  function giveTreat(fr, t) {
    var st = TB.state, id = t[0];
    if (st.flags["treat_" + id] === st.day) { TB.say([one(S("francois.treat_full", ["Ask me tomorrow."]))], { who: TB.whoDog(fr, "sleepy") }); return; }
    TB.inv.take(id);
    st.flags["treat_" + id] = st.day;
    st.flags.treats = (st.flags.treats || 0) + 1;
    if (id === "green_bean") st.flags.beans = (st.flags.beans || 0) + 1;
    // the tibbie dance: up on his hind legs. For turkey, always; for anything else, rarely.
    var turkey = id === "turkey", dance = turkey || st.flags.treats % 5 === 0;
    fr.frozen = true;
    fr.setState("happy"); fr.say("bubble_heart", 2.5);
    TB.sfx("heart");
    TB.say([one(present(S("francois." + t[1], ["For me? You understand me completely."])))], {
      who: TB.whoDog(fr, "happy"), onDone: function () {
        game.earn(t[2] + (dance ? 10 : 0), false, fr.x, fr.y - 18);
        if (!dance) { fr.frozen = !!play.fright; if (fr.state === "happy") fr.setState("sit"); return; }
        // with the box out of the way, so that it can be seen
        TB.sfx("heart");
        fr.dance(4.2, function (whole) {
          fr.frozen = !!play.fright;   // (thunder holds him where he is; nothing else does)
          if (!whole) return;
          if (st.flags.danced) return;
          st.flags.danced = 1;
          TB.toast("François did the tibbie dance. He doesn't do that for just anyone.", "items/star", 6);
        });
      },
    });
  }
  // each hop of a dance: a note or a heart goes up
  play.dancing = function (d) {
    var heart = Math.random() < 0.5, side = Math.random() < 0.5 ? -1 : 1;
    play.fx.push({ kind: "spr", key: heart ? "ui/i_heart" : "ui/i_note", x: d.x + side * 9, y: d.y - 14, vx: side * 7, vy: -20, g: 0, life: 1.3, t: 0 });
    TB.sfx("select", { vol: 0.25, pitch: 1.2 });
  };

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

  // how long each lasts, how near is near enough, and how long to sit there (seconds, pixels)
  function frightRules() { return TB.mode.pick("fright", { storm: 80, fireworks: 60, near: 30, sit: 5 }); }

  function updateFright(dt) {
    var st = TB.state, fr = play.francois, pl = TB.player, f = play.fright;
    if (!f) {
      if (play.cutscene || !st.flags.intro || TB.packSize() < 1 || st.flags.frightDay === st.day) return;
      var plan = play.forceFright || frightPlan(st.day);
      if (!plan || st.clock < plan.at || st.clock > plan.at + 90) return;
      play.forceFright = null;
      st.flags.frightDay = st.day;
      f = play.fright = { kind: plan.kind, t: 0, dur: frightRules()[plan.kind], next: 2.5, flash: 0, comfortT: 0, bursts: [] };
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
    if (!f.comforted && pl.state === "sit" && TB.dist(pl.x, pl.y, fr.x, fr.y) < frightRules().near) {
      f.comfortT += dt;
      if (Math.floor(f.comfortT) !== Math.floor(f.comfortT - dt)) fr.say("bubble_dots", 0.9);
      if (f.comfortT > frightRules().sit) {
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

  // Is there a game to be had? He is at the table (afternoons), or he is out on a walk with you and you are both by it.
  function pongReady() {
    var fr = play.francois, pl = TB.player, at = world.spots.francois.pingpong, x = at.tx * T + 8, y = at.ty * T + 11;
    if (!fr) return false;
    if (francoisWalking()) return TB.dist(pl.x, pl.y, x, y) < 72 && TB.dist(fr.x, fr.y, pl.x, pl.y) < 120;
    return fr.place === "pingpong" && TB.dist(fr.x, fr.y, x, y) < 20;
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
            onDone: function (won, forfeit, tale) {
              TB.state.lastSeen = Date.now(); // a long match is not time away from the valley
              TB.setScene(play);
              // (a game given up is neither played nor lost: it cannot be used to start the next one ahead)
              if (!forfeit) { st.stats.pongPlayed = (st.stats.pongPlayed || 0) + 1; st.stats.pongLost = won ? 0 : (st.stats.pongLost || 0) + 1; }
              if (won) { st.stats.pingpongWins++; if (TB.net && !TB.mode.story()) TB.net.want = "pong"; }
              if (tale && !forfeit) { st.stats.pongBestRally = Math.max(st.stats.pongBestRally || 0, tale.rally); st.stats.pongSweet = (st.stats.pongSweet || 0) + tale.sweet; }
              var due = (won ? 15 : 0) + (tale ? tale.bonus : 0);
              if (due) game.earn(due, false, TB.player.x, TB.player.y - 20);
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
        // Jampa, found on floor five and waiting by the cave door, has nothing left to ask for. The hello was
        // said down there, and so was the wish (to be found): up here it is the thanks, and home.
        if (def.zone === "caves" && game.wantMet(def)) {
          TB.say((def.lines.thanks || ["I will come home."]).slice(), {
            who: TB.whoDog(dog, "happy"), onDone: function () {
              dog.wild = false;
              game.befriend(dog);
              if (def.fact) setTimeout(function () { TB.toast((def.markings && def.markings.breed === "frenchie" ? "Frenchie fact: " : "Tibbie fact: ") + def.fact, "items/book", 7); }, 2400);
            },
          });
          return;
        }
        // he wants to see a balloon chased off: one chased before this hello does not count, so send the next one soon
        if (def.want && def.want.deed === "balloon" && !TB.time.isNight()) play.balloonT = Math.min(play.balloonT, 25);
        // the first hello says the whole of the wish: what it is made of, and that you make it yourself
        lines = (def.lines.meet || []).concat(def.lines.hint || []);
        TB.say(lines, { who: who, onDone: function () { TB.toast(def.name + " wants: " + game.wantText(def), "items/bubble_question", 4.5); } });
        return;
      }
      if (game.wantMet(def)) {
        // what you brought is made up in front of them first, and then come the thanks
        var wish = def.want && def.want.type === "item" && D.recipes[def.want.item] ? def.want.item : null;
        (wish ? play.making : function (a, b, go) { go(); })(dog, wish, function () { TB.say((def.lines.thanks || ["I will come home."]).slice(), {
          who: TB.whoDog(dog, "happy"), onDone: function () {
            dog.wild = false;
            if (dog.tangled) { dog.tangled = false; dog.frozen = false; if (dog.ownHome) dog.home = dog.ownHome; play.burst(dog.x, dog.y - 6, "nature/dust_0", 6); TB.sfx("dig"); }
            game.befriend(dog);
            if (def.fact) setTimeout(function () { TB.toast((def.markings && def.markings.breed === "frenchie" ? "Frenchie fact: " : "Tibbie fact: ") + def.fact, "items/book", 7); }, 2400);
          },
        }); });
        return;
      }
      TB.say([one(def.lines.hint)], { who: who, onDone: function () { TB.toast(def.name + " wants: " + game.wantText(def), "items/bubble_question", 4); } });
      return;
    }
    game.nuzzle(dog);
    TB.sfx("heart");
    var pool = dog.mode === "post" && def.lines.wall ? def.lines.wall.concat(def.lines.pack || []) : def.lines.pack || ["..."];
    TB.say([one(pool)], { who: TB.whoDog(dog, "happy"), quick: true });
  }

  // ---------------------------------------------------------------- the friends' posts and the cats' places
  function postSolid(post, v) {
    if (!post) return;
    world.setSolid(post.tx, post.ty, v);
    if (post.wide) world.setSolid(post.tx + 1, post.ty, v);
  }
  // where a friend sits: world.spots for the four who were always there, the POSTS table for the rest
  function postFor(id) {
    var s = world.spots[id], p = POSTS[id], decor = TB.state.decor || [], i;
    if (s && s.tx !== undefined && !(p && p.move)) return { tx: s.tx, ty: s.ty };
    if (!p) return null;
    var list = [p.at].concat(p.alt || []);
    function taken(c) { return world.isSolid(c[0], c[1]) || decor.some(function (d) { return d.tx === c[0] && d.ty === c[1]; }); }
    for (i = 0; i < list.length; i++) if (!taken(list[i])) return { tx: list[i][0], ty: list[i][1] };
    return null;
  }
  // whose post is this tile, if anybody's
  function postAt(tx, ty) {
    var ids = Object.keys(play.posts || {}), i, p;
    for (i = 0; i < ids.length; i++) { p = play.posts[ids[i]]; if (p.ty === ty && (p.tx === tx || (p.wide && p.tx + 1 === tx))) return ids[i]; }
    return null;
  }
  // Is this tile so close to where somebody sits that the action there is always them? (Where a tap on the
  // tile walks you to, tested against the seat's reach: the friends' posts, Leo's step and his brother's
  // place beside it, Calpurnia's place by Braxton. The seats, not where anybody happens to be just now.)
  function sitterNear(tx, ty) {
    var x = tx * T + 8, y = ty * T + 11, ids = Object.keys(play.posts || {}), i, p, a, c;
    for (i = 0; i < ids.length; i++) { p = play.posts[ids[i]]; a = play.friends[ids[i]]; if (a && TB.dist(x, y, p.x, p.y) < (a.reach || 26)) return true; }
    ids = Object.keys(CATS);
    for (i = 0; i < ids.length; i++) { c = CATS[ids[i]].px; if (c && play.cats && play.cats[ids[i]] && TB.dist(x, y, c.x, c.y) < 26) return true; }
    if (play.cat && play.cat.side && TB.dist(x, y, play.cat.side.x, play.cat.side.y) < (play.cat.reach || 26)) return true;
    return !!(play.cats && play.cats.sprinkles) && TB.dist(x, y, SPRINKLES.home.x, SPRINKLES.home.y) < 26;
  }
  // flowers and long grass on a sitting place, or just south of it, would be drawn over whoever sits there
  function clearScatter(tx, ty) {
    world.objects = world.objects.filter(function (o) {
      return !(o.tx === tx && (o.ty === ty || o.ty === ty + 1) && o.layer === 1 && !o.act && !o.decorRef && !world.isSolid(o.tx, o.ty) && /^nature\/(flower_|tallgrass|bush_|rock_)/.test(o.key || ""));
    });
  }

  // ---- for whoever moves the animals about (walking with you, the sunset on the wall)
  // the actor for a D.friends id: a TB.Friend (the dogs) or a TB.Cat
  play.animal = function (id) { return play.friends[id] || (play.cats && play.cats[id]) || null; };
  // a dog gets up from its post: its tiles stop being solid. It does not go anywhere by itself.
  play.leavePost = function (id) {
    var a = play.friends[id];
    if (!a) return null;
    if (a.post && !a.away) postSolid(a.post, false);
    a.away = true;
    return a;
  };
  // put a friend or a cat at a pixel and keep it there: a dog leaves its post, a cat is pinned (sitting, or
  // asleep in the hours it keeps) and Sprinkles's part of the story stops moving him until sendHome
  play.placeAnimal = function (id, x, y) {
    var a = play.animal(id);
    if (!a) return null;
    if (a.cat) { a.held = true; a.fleeing = null; a.alpha = 1; a.hidden = false; a.mirror = null; a.pin(x, y); }
    else { play.leavePost(id); if (a.stay) a.stay(); a.x = x; a.y = y; }   // (stay: not walking anywhere any more)
    return a;
  };
  // back where it belongs: a dog to its post (solid again), a cat to its own place and routine
  // (Sprinkles: wherever st.flags.sprinkles says)
  play.sendHome = function (id) {
    var a = play.animal(id), c = CATS[id], s;
    if (!a) return null;
    if (a.cat) {
      a.held = false; a.mode = null;
      if (id === "sprinkles") { a.where = null; a.pin(); syncSprinkles(); }
      else if (c && c.px) a.pin(c.px.x, c.px.y);
      else { s = a.spots[0]; a.unpin(); a.path = null; a.exact = null; a.onArrive = null; a.state = "sit"; a.at = 0; a.x = s.tx * T + 8; a.y = s.ty * T + 11; }
      return a;
    }
    if (a.stay) a.stay();
    if (a.post) {
      a.x = a.post.x; a.y = a.post.y; a.away = false;
      postSolid(a.post, true);
      // whoever was standing where he sits down (the player included) steps aside
      TB.actors.forEach(function (o) {
        if (o.person || o.hidden || !world.boxBlocked(o.x, o.y - 3, 4, 3, true)) return;
        var f = world.nearestFree(Math.floor(o.x / T), Math.floor((o.y - 3) / T));
        o.x = f.tx * T + 8; o.y = f.ty * T + 11; o.path = null; o.auto = null;
      });
    }
    return a;
  };

  // Walking with you. Ask with game.follow(id, on), which keeps st.followers; game.assignRoles then calls
  // this for every friend, whenever the list changes and every few seconds besides.
  //   on    a dog gets up from its post (the tiles are free to walk on), a cat leaves off its routine, and
  //         either one walks the trail behind you (TB.Friend / TB.Cat follow(), in entities.js)
  //   off   it walks home, and there a dog's post is solid again (sendHome)
  //   snap  no walking about it: it is simply there. (Left out, that is so only when nobody could see it
  //         happen: the valley has just been entered, a scene is being set, or it is off the screen.)
  // Leo's brother goes wherever Leo goes. Returns the actor, or null if nobody by that id is in the valley.
  // where a cat goes home to, in pixels
  play.catHome = function (id) {
    var c = CATS[id], s = play.animal(id).spots[0];
    return id === "sprinkles" ? SPRINKLES.home : c && c.px ? c.px : { x: s.tx * T + 8, y: s.ty * T + 11 };
  };
  play.walkWith = function (id, on, snap) {
    var a = play.animal(id), def = D.friends[id] || {}, pl = TB.player, c = CATS[id];
    var bro = def.twin && play.cats ? play.cats[def.twin] : null;
    if (!a) return null;
    snap = !!snap || !play.started || !!play.cutscene;
    if (bro && (bro.where !== "home" || bro.held)) bro = null;   // (lost, or on his way home behind you: that is his own story)
    // out of the player's sight, or a long way off
    function unseen(o) { return !pl || TB.dist(o.x, o.y, pl.x, pl.y) > 140 || o.x < play.cam.x - 16 || o.x > play.cam.x + view.w + 16 || o.y < play.cam.y - 4 || o.y > play.cam.y + view.h + 30; }
    function start(o) {
      if (o.mode === "follow") return;
      if (o.cat) { o.held = false; o.hidden = false; o.alpha = 1; o.fleeing = null; }
      else play.leavePost(o.id);
      o.follow();
      // asked from close by, it gets up and comes over; from anywhere else it is at your heels when you look round
      if (pl && (snap || unseen(o))) { o.x = pl.x; o.y = pl.y; }
    }
    function stop(o, to) {
      var walking = o.mode === "follow", homing = o.cat ? !!o.homing : o.mode === "home";
      if (!walking && !homing) {
        // entering the valley, a post kept free for somebody who turns out not to be coming is filled again
        if (!o.cat && o.away && !play.started) play.sendHome(o.id);
        return;
      }
      if (snap || unseen(o)) { if (walking || snap) play.sendHome(o.id); return; }   // (on the way home and off the screen: it sees to that itself)
      if (homing) return;   // already on the way
      if (o.cat) o.goHome(to.x, to.y, function () { play.sendHome(o.id); });
      else o.goHome(function () { play.sendHome(o.id); });
    }
    if (on) { start(a); if (bro) start(bro); return a; }
    stop(a, a.cat ? play.catHome(id) : null);
    if (bro) stop(bro, SPRINKLES.home);
    return a;
  };

  // ---------------------------------------------------------------- Sprinkles
  // Where he is follows st.flags.sprinkles (0 not seen, 1 and 2 slipped away, 3 walking home with you,
  // 4 home), so a reload, a night in the caves or a test hook all leave him in the right place.
  // sp.where: "hide" (nobody has asked after him), "spot0".."spot2", "flee", "follow", "reunion", "home".
  function syncSprinkles() {
    var st = TB.state, sp = play.cats && play.cats.sprinkles, leo = play.cats && play.cats.leo, pl = TB.player;
    if (!sp || sp.fleeing || sp.held || play.reuniting) return;
    var n = st.flags.sprinkles || 0, was = sp.where, want, s;
    if (game.friendIn("leo")) n = 4;
    want = !leo ? "hide" : n >= 4 ? "home" : n === 3 ? "follow" : game.friendStage("leo") >= 1 ? "spot" + n : "hide";
    if (want === "follow") sp.followGap = (play.followEnd || 7.5) + 10.5;   // behind everybody walking with you, not among them (game.assignRoles measures the line: 18 with nobody, 15 more for each tibbie)
    if (was === want) return;
    sp.where = want; sp.alpha = 1; sp.hidden = want === "hide";
    if (want === "home") { sp.pin(SPRINKLES.home.x, SPRINKLES.home.y); sp.mirror = leo; }   // asleep when Leo is
    else if (want === "follow") {
      sp.unpin(); sp.mode = "follow"; sp.state = "sit";
      if (was !== "spot2" && pl) { sp.x = pl.x; sp.y = pl.y; }
    } else if (want === "hide") sp.pin();
    else {
      s = SPRINKLES.spots[n]; sp.mirror = null; sp.pin(s[0] * T + 8, s[1] * T + 11);
      if (was === "hide") sp.alpha = 0;   // should the place be in view when Leo asks, he is not there and then there: he comes up softly
    }
  }

  // walking up to him: twice he looks at you and is gone, the third time he stays
  function seeSprinkles() {
    var st = TB.state, sp = play.cats && play.cats.sprinkles, pl = TB.player, L = S("friends.sprinkles", null) || {};
    var n = st.flags.sprinkles || 0;
    if (!sp || sp.fleeing || sp.hidden || n > 2 || !sp.where || sp.where.indexOf("spot") !== 0) return;
    pl.auto = null; pl.path = null;
    if (n < 2) {
      sp.say("bubble_question", 1.8);
      TB.say((L["seen_" + (n + 1)] || ["A brown tabby looks at you for a moment. Then he is gone, tail up."]).slice(), {
        who: whoOf(sp), onDone: function () {
          st.flags.sprinkles = n + 1;
          fleeSprinkles(n);
          play.save();
        },
      });
      return;
    }
    TB.say((L.found || ["Sprinkles watches you come all the way up. This time he stays.", "He falls in beside you. He is ready to go home."]).slice(), {
      who: whoOf(sp), onDone: function () {
        st.flags.sprinkles = 3;
        syncSprinkles();
        sp.say("bubble_heart", 2.4); TB.sfx("heart");
        TB.toast(S("friends.leo.hint_home", "Sprinkles is walking with you. Take him home to Leo."), "items/heart", 5);
        play.save();
      },
    });
  }
  // off he trots towards the next place, quicker than you can run, until he is out of sight
  function fleeSprinkles(from) {
    var sp = play.cats && play.cats.sprinkles, to = SPRINKLES.spots[from + 1];
    if (!sp || !to) return;
    sp.where = "flee"; sp.fleeing = { t: 0, out: 0 };
    sp.walkTo(to[0] * T + 8, to[1] * T + 11, 124);
  }

  // Sprinkles is home: the brothers sit down side by side and Leo is a friend
  function reunion() {
    var st = TB.state, leo = play.cats && play.cats.leo, sp = play.cats && play.cats.sprinkles, pl = TB.player;
    var L = S("friends.leo", null) || {};
    if (!leo || play.reuniting || game.friendIn("leo")) return;
    play.reuniting = true;
    pl.auto = null; pl.path = null;
    leo.awakeT = 120;                 // he is up before he can possibly have seen anything
    leo.say("bubble_exclaim", 1.8);
    if (sp) {
      sp.fleeing = null; sp.alpha = 1; sp.hidden = false; sp.where = "reunion";
      sp.walkTo(SPRINKLES.home.x, SPRINKLES.home.y, 56, function () { this.pin(SPRINKLES.home.x, SPRINKLES.home.y); this.mirror = leo; });
    }
    var lines = (L.reunion || ["Sprinkles trots the last few steps and sits down in the place beside Leo. The brothers touch noses."]).concat(L.thanks || []);
    TB.say(lines, {
      who: whoOf(leo), onDone: function () {
        st.flags.sprinkles = 4;
        st.flags.friend_leo = (st.flags.friend_leo || 0) + 1;
        play.reuniting = false;
        game.friendJoin("leo");
        syncSprinkles();
        leo.greet(); if (sp) sp.greet();
        TB.sfx("heart");
        play.burst(leo.x - 6, leo.y - 10, "items/heart", 6);
        play.save();
      },
    });
  }

  // every frame: Sprinkles's part of the story. Also, a buried thing never lies under a dog who is sitting on it,
  // or so close to somebody's seat that it could not be dug for (sitterNear).
  function updateAnimals(dt) {
    var st = TB.state, pl = TB.player, sp = play.cats && play.cats.sprinkles, leo = play.cats && play.cats.leo, busy = ui.busy();
    if (play.digSpots !== play.digSeen) {
      play.digSpots = play.digSpots.filter(function (s) { return !postAt(s.tx, s.ty) && !sitterNear(s.tx, s.ty); });
      play.digSeen = play.digSpots;
    }
    if (!sp || !pl) return;
    if (sp.fleeing) {
      var fl = sp.fleeing;
      fl.t += dt;
      // out of sight: off the screen, or into the mist
      if (sp.x < play.cam.x - 14 || sp.x > play.cam.x + view.w + 14 || sp.y < play.cam.y - 4 || sp.y > play.cam.y + view.h + 16 || world.locked(Math.floor(sp.x / T), Math.floor((sp.y - 2) / T))) fl.out += dt;
      // he runs a good way before he is gone: well past the edge of the screen, and for up to seven seconds
      // when somebody keeps up with him
      if (fl.t > 6.4) sp.alpha = Math.max(0, 1 - (fl.t - 6.4) / 0.6);   // chased all the way: he slips into the grass
      if (fl.out > 0.6 || fl.t > 7 || sp.state !== "walk" || (st.flags.sprinkles || 0) > 2 || game.friendIn("leo")) {
        sp.fleeing = null; sp.alpha = 1; sp.where = null; sp.hidden = true; sp.pin();
        syncSprinkles();
      }
      return;
    }
    syncSprinkles();
    if (sp.alpha < 1) sp.alpha = Math.min(1, sp.alpha + dt * 1.2);
    // a place still under the mist: he is not to be seen, tapped or walked up to through it, and is there the moment it lifts
    if (sp.where && sp.where.indexOf("spot") === 0) sp.hidden = world.locked(Math.floor(sp.x / T), Math.floor((sp.y - 2) / T));
    if (busy || play.cutscene || play.reuniting || sp.held || sp.hidden) return;
    if (sp.where === "follow") { if (leo && !leo.held && TB.dist(pl.x, pl.y, leo.x, leo.y) < 44) reunion(); }
    else if (sp.where && sp.where.indexOf("spot") === 0 && TB.dist(pl.x, pl.y, sp.x, sp.y) < 34) seeSprinkles();
  }

  // ---------------------------------------------------------------- talking to the friends and the cats
  // A cat does not speak. What she does is told, with her face and her name beside it.
  function whoOf(f) {
    if (!f.cat) return TB.whoFriend(f);
    var w = TB.whoCat(f);
    return { name: w.name, portrait: w.portrait };
  }

  // What somebody can sensibly be talking about just now: "walk" (out with you), "wall" (sitting up on the wall),
  // "out" (on the way somewhere, or on the way home), or "home". The lines are kept under the same names.
  function whereabouts(a) {
    if (a.mode === "follow") return "walk";
    if (a.outing) return a.outing.rest > 0 ? "wall" : "out";
    return (a.cat ? a.homing || a.state === "walk" : a.mode === "home" || a.mode === "errand") ? "out" : "home";
  }
  play.whereabouts = whereabouts;
  play.talkTo = function (a) { if (a.cat) petCat(a); else if (a.id === "booda") talkBooda(a); else if (a.friend) talkFriend(a); else talkPerson(a); };
  // the brothers, side by side on Granny's step or walking with you: only then are the lines about the two of them
  function brothersTogether() {
    var a = play.cats.leo, b = play.cats.sprinkles, w;
    if (!a || !b) return false;
    w = whereabouts(a);
    return w === whereabouts(b) && (w === "walk" || (w === "home" && TB.dist(a.x, a.y, b.x, b.y) < 24));
  }

  // Calpurnia: you find out what she thinks of you by what she does. (The cats who have something to ask
  // are talked to the way the friends are.)
  function petCat(c) {
    if (c.quest) { talkFriend(c); return; }
    var L = S("cat", null) || {}, bx = c.pal, pool;
    if (c.mode === "follow" && L.follow) pool = L.follow;
    else if (whereabouts(c) === "wall" && L.wall) pool = L.wall;
    else if (c.withPal()) pool = c.asleep() ? L.asleep_with : bx && bx.asleep() ? L.with_asleep : L.with;
    else if (c.state === "walk") pool = L.walking;
    else pool = c.asleep() ? L.asleep : L.pet;
    var line = one(pool || ["Calpurnia allows it."]);
    TB.say([line], { onDone: function () {
      if (c.asleep()) c.say("bubble_zzz", 2.2); else { c.pet(); TB.sfx("heart"); game.fond(c.id); }
      if (c.withPal() && bx && !bx.asleep()) bx.wagT = 2;
    } });
  }

  // Booda: once he has asked, there is a game to play as well as a talk to have, and an egg to share, once a day
  function talkBooda(f) {
    var st = TB.state, stage = game.friendStage("booda"), L = S("friends.booda", null) || {}, opts = [], C = TB.chase;
    if (stage < 1 || (stage === 1 && game.friendWantMet("booda")) || f.asleep() || !C || C.round()) { talkFriend(f); return; }
    if (C.ready()) opts.push({ label: "Play chase", onPick: function () {
      TB.say([one(L.chase_go || ["You want it? Come and get it!"])], { who: TB.whoFriend(f), onDone: function () {
        if (C.start()) TB.toast("Walk up to Booda and touch him.", "ui/i_paw", 4);
      } });
    } });
    if (stage >= 2 && TB.inv.count("boiled_egg") > 0 && st.flags.booda_egg !== st.day) opts.push({ label: "Share an egg", right: "×" + TB.inv.count("boiled_egg"), icon: D.itemIcon("boiled_egg"), onPick: function () {
      if (!TB.inv.take("boiled_egg")) return;
      st.flags.booda_egg = st.day;
      f.greet(); TB.sfx("heart");
      TB.say([one(L.egg || ["A boiled egg. This is the best thing there is."])], { who: TB.whoFriend(f), onDone: function () { game.warmBooda(); play.save(); } });
    } });
    if (!opts.length) { talkFriend(f); return; }
    opts[stage < 2 ? "push" : "unshift"]({ label: "Chat", onPick: function () { talkFriend(f); } });
    TB.menu({ title: "Booda", items: opts, width: 150, desc: false });
  }

  // a friend says what suits the hour and how things stand: first hello and what they would like, the
  // moment you bring it (or have done it), then news of the pack or the caves, then small talk.
  // f is a TB.Friend or one of the cats; a cat's lines are all narration. face: whose name and picture
  // go beside the words, when it is not f's own (Sprinkles, petted at home: the lines are the brothers').
  function talkFriend(f, face) {
    var st = TB.state, id = f.id, who = whoOf(face || f), L = S("friends." + id, null) || {}, lines = null, def = D.friends[id] || {};
    var seen = st.flags["friend_" + id] || 0, stage = game.friendStage(id), after = null, w = def.want || null;
    var runs = (st.delve && st.delve.runs) || 0, told = 0, at = whereabouts(f);
    if (id === "booda" && TB.chase && TB.chase.round()) { TB.chase.touch(f); return; }   // (right beside him, in the middle of a game: caught)
    function said(flag) { if (st.flags[flag]) return true; st.flags[flag] = 1; return false; }
    // small talk never says the same thing twice running
    function fresh(pool) {
      pool = present(pool, id);
      if (!Array.isArray(pool) || pool.length < 2) return one(pool);
      var l = one(pool.filter(function (x) { return x !== f.lastLine; }));
      f.lastLine = l;
      return l;
    }
    function hint() {
      var t = (game.friendWantText ? game.friendWantText(id) : def.wantText) || def.wantText || "a little time";
      return "(" + f.name + " would like: " + t.replace(/^./, function (c) { return c.toLowerCase(); }) + ".)";
    }
    // they have said what they would like
    function asked() {
      st.flags["fq_" + id] = 1;
      if (w && w.returns) { st.flags[id + "_runs"] = runs; st.flags[id + "_n"] = st.flags[id + "_n"] || 0; }   // Mochi starts counting from here
    }
    function thanks() { return (L.thanks || [f.cat ? f.name + " blinks at you, slowly. In cat, that is a great deal." : "Thank you. I will come when you ask."]).slice(); }
    function joined() {
      // whoever goes where this one goes (Calpurnia, with Braxton) makes up her own mind, and is seen to
      var also = (D.friendIds || []).filter(function (c) { return D.friends[c].comesWith === id && !game.friendIn(c); });
      f.greet();
      game.friendJoin(id);
      also.forEach(function (c) {
        var kit = play.cats && play.cats[c], JL = S("friends." + c + ".joined", null);
        if (!kit) return;
        var there = kit.withPal();   // already sitting beside him: then nobody "gets up and goes over"
        if (kit.pal === f && !kit.pinned && !kit.held && kit.mode !== "follow" && !there) kit.goToSpot(kit.spots.length - 1);
        if (JL && JL.length) TB.say(there && JL.length > 1 ? JL.slice(1) : [].concat(JL), { who: whoOf(kit) });
      });
      play.save();
    }
    // Braxton's small talk: the cat, when she is at his side; a word about the bottom of the caves and one
    // about Jampa, once each; otherwise the day's lines, with what he says before and after your trips down
    function braxtonSays() {
      if (play.cat && play.cat.withPal() && L.cat && Math.random() < 0.6) return fresh(L.cat);
      if (game.bossBeaten("boss_cone") && !said("braxton_deep")) return one(L.deep);
      if (st.pack.jampa && !said("braxton_jampa")) return one(L.jampa);
      if (L[at]) return fresh(L[at]);   // not at the cave door just now
      if (!st.delve.runs) return fresh(Math.random() < 0.6 ? L.before : L.day);
      return fresh(Math.random() < 0.4 ? L.after : L.day);
    }
    // Booda's: about a cat, when one is why he has moved over; to you, if you are one; now and then about the other
    // dogs; and otherwise the hour's
    function boodaSays() {
      var you = D.friends[st.as] || {}, r = Math.random();
      if (L[at]) return fresh(L[at]);
      if (f.mode === "aside" && L.cats) return L.cats[0];
      if (you.cat && L.cat_you && (!said("booda_cat") || r < 0.35)) return fresh(L.cat_you);
      if (r < 0.25 && L.dogs) return fresh(L.dogs);
      if (r < 0.33 && L.cats && Object.keys(play.cats || {}).some(function (c) { return !play.cats[c].hidden; })) return L.cats[1];
      return fresh(TB.time.isNight() ? L.night : L.day);
    }

    // the brothers, one of them off on a walk of his own: each has his own lines then
    if (play.cats && (id === "sprinkles" || def.twin) && game.friendIn("leo") && !brothersTogether()) {
      var own = f.asleep() ? L.asleep || [f.name + " is asleep."] : L[at === "home" ? "alone" : at] || [f.name + " blinks at you, slowly."];
      TB.say([fresh(own)], { who: who, onDone: function () {
        if (f.asleep()) { f.say("bubble_zzz", 2.4); return; }
        game.fond("leo"); f.greet(); TB.sfx("heart");
      } });
      return;
    }
    // Sprinkles has no errand of his own: lost, he is found by walking up to him; home, he is half of Leo
    if (id === "sprinkles") {
      if (f.where === "home" && play.cats.leo) { talkFriend(play.cats.leo, f); return; }
      if (f.where === "follow") { TB.say([fresh(L.follow || ["Sprinkles is close behind you, tail up like a small flag."])], { who: who, onDone: function () { f.greet(); TB.sfx("heart"); } }); return; }
      seeSprinkles();
      return;
    }
    // asleep, but you have brought what was asked for (or there is news of the caves): they wake for that
    if (f.asleep() && stage === 1 && w && !w.found && (game.friendWantMet(id) || game.friendNews(id))) { f.awakeT = 120; if (f.cat) f.state = "sit"; }
    if (f.asleep()) {
      TB.say([one((def.twin && stage >= 2 && L.together_asleep) || L.asleep || [f.name + " is asleep."])], f.cat ? { who: who } : null);
      f.say("bubble_zzz", 2.4);
      return;
    }
    // Leo, with his brother walking behind you: there is only one thing to do
    if (def.twin && stage < 2 && (st.flags[def.twin] || 0) === 3) { reunion(); return; }
    // Mochi: every trip down the caves she has not heard about is news. The third time, she comes too.
    if (w && w.returns && stage === 1) {
      if (game.friendNews(id)) { told = st.flags[id + "_n"] = (st.flags[id + "_n"] || 0) + 1; st.flags[id + "_runs"] = runs; }
      if (game.friendWantMet(id)) {
        st.flags["friend_" + id] = seen + 1;
        TB.say(thanks(), { who: who, onDone: joined });
        return;
      }
      if (told) { lines = (L["back_" + told] || L.back_1 || ["You are back. Thank you for telling me."]).slice(); after = hint(); }
    }
    if (!lines && stage < 2 && (stage === 1 || seen) && w && !w.returns && !w.found && game.friendWantMet(id)) {
      if (stage < 1) st.flags["fq_" + id] = 1;
      if (!w.item) {
        // nothing to hand over (Braxton: the bottom of the caves is quiet): thanks, and that is that
        st.flags["friend_" + id] = seen + 1;
        TB.say(thanks(), { who: who, onDone: joined });
        return;
      }
      // you have what they asked for
      var thing = ((D.items[w.item] || {}).name || w.item).toLowerCase();
      // (something made of several finds, and not made up already: what is handed over is the makings)
      var makings = !!D.recipes[w.item] && TB.inv.count(w.item) < (w.qty || 1);
      TB.confirm("Give " + f.name + " " + (makings ? "everything for the " + thing : w.qty > 1 ? w.qty + " " + thing + "s" : "the " + thing) + "?", "Yes", "Not yet", function (yes) {
        if (!yes) return;
        // it leaves the bag when the thanks have been said, in the same step as the joining: a save made
        // while the thanks are up (the autosave, a phone put down) holds neither or both
        // (the making is only the picture of it: see play.making)
        var say = function () { TB.say(thanks(), { who: who, onDone: function () { if (game.takeWish(w.item, w.qty)) joined(); } }); };
        if (D.recipes[w.item]) play.making(f, w.item, say); else say();
      });
      return;
    }
    if (lines) { /* Mochi has been told */ }
    // Braxton, out after a stick or bringing one home: that is what is on his mind
    else if (seen && stage >= 1 && TB.sticks && TB.sticks.mind(f) && L[TB.sticks.mind(f)]) lines = [fresh(L[TB.sticks.mind(f)])];
    else if (!seen) {
      lines = (L.meet || [f.cat ? f.name + " looks you over, and goes on looking." : "Hello, little one."]).slice();
      // the one time anybody mentions it: the first line of Sam's hello is told, not spoken, and he shows you. (Booda's is told as well)
      if ((def.spins || id === "booda") && !f.cat && lines.length > 1) { lines[0] = { text: lines[0], who: null }; if (def.spins && f.spin) f.spin(); }
      // Braxton, first greeted when the bottom of the caves is already quiet: there is nothing left to ask for
      if (w && !w.item && !w.returns && !w.found && game.friendWantMet(id)) {
        asked();
        st.flags["friend_" + id] = seen + 1;
        TB.say(lines.concat(thanks()), { who: who, onDone: joined });
        return;
      }
      if (w) { lines = lines.concat(L.ask || []); after = hint(); asked(); }
    } else if (stage < 1 && w) { lines = (L.ask || []).slice(); after = hint(); asked(); }
    else if (stage === 1) {
      // Braxton waits a long time (until the bottom of the caves is quiet). Most of the time he simply talks,
      // as he will when he is a friend; what he is waiting for comes up the first time you speak to him on a
      // visit (a new one after a minute and a half away) and about one time in three after that.
      var visit = !(play.time - f.talkedAt < 90);
      f.talkedAt = play.time;
      if (id === "braxton" && !visit && Math.random() >= 0.34) lines = [braxtonSays()];
      else {
        lines = [fresh((runs && L.waiting_after && Math.random() < 0.4 ? L.waiting_after : L.waiting) || L.day)];
        // Leo: where his brother was last seen
        if (w && w.found) {
          var gone = st.flags[w.found] || 0;
          after = "(" + (gone >= 2 ? S("friends." + id + ".hint_3", "Sprinkles went further on, past the meadow.") : gone === 1 ? S("friends." + id + ".hint_2", "Sprinkles was seen in the meadow.") : S("friends." + id + ".hint_1", "Sprinkles was seen near the garden.")) + ")";
        } else after = hint();
      }
    } else if (id !== "braxton" && id !== "booda" && !def.twin && L[at]) lines = [fresh(L[at])];   // walking with you, up on the wall, or on the way
    else if (id === "gonpo") {
      if (st.seenEnding && !said("gonpo_all")) lines = [one(L.all_home)];
      else if (TB.packSize() >= 10 && !said("gonpo_ten")) lines = [one(L.pack)];
      else lines = [fresh(TB.time.isNight() ? L.night : L.day)];
    } else if (id === "braxton") lines = [braxtonSays()];
    else if (id === "booda") lines = [boodaSays()];
    // the brothers, out walking with you: not the lines about sitting by the road
    else if (def.twin && f.mode === "follow") lines = [fresh(L.walk || [
      "Leo walks behind you with his tail straight up. Sprinkles walks beside Leo.",
      "The brothers trot along shoulder to shoulder. Neither of them gets ahead.",
      "Leo looks round to see that Sprinkles is there. He is. Leo walks on.",
    ])];
    else if (def.twin && L.together) lines = [fresh(L.together)];   // the brothers, home
    else lines = [fresh(TB.time.isNight() && L.night ? L.night : L.day)];
    st.flags["friend_" + id] = seen + 1;
    lines = (lines || []).filter(function (l) { return !!l; });
    if (!lines.length) lines = ["..."];
    TB.say(lines, { who: who, onDone: function () {
      // a dog is glad to be greeted; a cat lets herself be petted once she is a friend
      if (stage >= 2) game.fond(id);
      if (!f.cat || stage >= 2) { f.greet(); TB.sfx("heart"); if (def.twin && play.cats && play.cats[def.twin] && play.cats[def.twin].where === "home") play.cats[def.twin].greet(); }
      else f.say("bubble_dots", 1.6);
      if (after) TB.say([after]);
    } });
  }

  // ---------------------------------------------------------------- the old monk
  // He sits on a cushion in the courtyard, and from a pack of two one of the little lions sleeps on his feet
  // (Tibetan spaniels really were the monks' foot and bed warmers). game.assignRoles chooses who and sends them
  // over; his own tick tucks the dog in and keeps it asleep. He is made here at runtime and is not in
  // world.spots: a new spot there would shift the valley's seeded scatter.
  //
  // Where he sits: [tx, ty] of his cushion. The first pair that is free, the tile south of it included (the dog's), wins.
  var OLD_MONK_TILES = [[43, 18], [45, 16], [55, 18], [53, 16]];
  // Where the foot-warmer lies, in px from the anchor of the monk's sprite (bottom centre, between his feet).
  // The dog's y has to stay below his (it is drawn over his feet) and inside the tile south of him: 5 to 20.
  var FOOT_DX = 0, FOOT_DY = 9;
  // His own y (what taps, reach and draw order go by) is this far below the sprite's anchor, so a tap on the
  // sleeping dog's back is a tap on him. TB.Person draws the sprite that much higher.
  var OLD_MONK_LIFT = 4;
  var oldMonkAt = null;   // his tile on the last visit: it is still solid from then

  function makeOldMonk() {
    var st = TB.state, key = TB.has("chars/oldmonk_0") ? "oldmonk" : TB.has("chars/monk_0") ? "monk" : null, at = null, i;
    play.oldmonk = null;
    if (oldMonkAt) { world.setSolid(oldMonkAt[0], oldMonkAt[1], false); oldMonkAt = null; }
    if (!key) return;
    // soft: a cushion, rug or bed saved on the dog's tile is welcome; a lantern or a flower pot is not
    function taken(tx, ty, soft) {
      if (world.isSolid(tx, ty)) return true;
      if (world.acts.some(function (a) { return a.type !== "decor" && a.tx === tx && a.ty === ty; })) return true;
      var spot = false;
      Object.keys(world.spots).forEach(function (k) {
        var s = world.spots[k];
        (Array.isArray(s) ? s : s.tx !== undefined ? [s] : Object.keys(s).map(function (q) { return s[q]; })).forEach(function (q) { if (q.tx === tx && q.ty === ty) spot = true; });
      });
      if (spot) return true;
      return (st.decor || []).some(function (d) { return d.tx === tx && d.ty === ty && !(soft && DECOR[d.type] && !DECOR[d.type].solid); });
    }
    for (i = 0; i < OLD_MONK_TILES.length && !at; i++) {
      if (!taken(OLD_MONK_TILES[i][0], OLD_MONK_TILES[i][1]) && !taken(OLD_MONK_TILES[i][0], OLD_MONK_TILES[i][1] + 1, true)) at = OLD_MONK_TILES[i];
    }
    if (!at) return;
    // nothing scattered grows through him or the dog (the courtyard is paved and bare; this is for a list changed later)
    world.objects = world.objects.filter(function (o) {
      return !(o.tx === at[0] && (o.ty === at[1] || o.ty === at[1] + 1) && !o.act && !o.decorRef && !o.id && /^nature\//.test(o.key || ""));
    });
    var seated = key === "oldmonk", lift = seated ? OLD_MONK_LIFT : 0, ay = at[1] * T + 13;
    var p = new TB.Person({ id: "oldmonk", name: "The old monk", key: key, x: at[0] * T + 8, y: ay + lift, lift: lift, seated: seated, voice: 0.5, reach: 30, tapW: 12, tapH: seated ? 30 : 24 });
    p.foot = { tx: at[0], ty: at[1] + 1 };                // the tile the foot-warmer walks to
    p.feet = { x: p.x + FOOT_DX, y: ay + FOOT_DY };       // where it lies down, in px
    p.warmer = null;                                      // the dog game.assignRoles has sent
    p.warm = false;                                       // true once that dog is in place
    p.callT = 0; p.calls = 0;
    p.tick = oldMonkTick;
    // with warm feet, at night, he nods off too
    p.dozing = function () { return this.warm && !!this.warmer && this.warmer.state === "sleep" && TB.time.isNight(); };
    world.setSolid(at[0], at[1], true);
    oldMonkAt = at;
    play.oldmonk = p;
    play.people.push(p);
    TB.actors.push(p);
  }

  // every frame (this is the old monk): see the foot-warmer onto his feet and keep it asleep there
  function oldMonkTick(dt) {
    var d = this.warmer, f = this.feet;
    if (d && (!d.warming || d.mode !== "script")) d = this.warmer = null;   // called away
    if (!d) { this.warm = false; return; }
    if (world.isSolid(this.foot.tx, this.foot.ty)) { game.unwarm(d); return; }   // somebody stood a lantern there
    if (d.path) { this.warm = false; return; }   // on the way over
    var dist = TB.dist(d.x, d.y, f.x, f.y);
    if (dist > 14) {
      // not here and not walking (stuck, or nudged aside): call again, and after a few tries just be here
      this.warm = false;
      this.callT -= dt;
      if (this.callT <= 0) {
        this.callT = 2;
        if (++this.calls > 3) { d.x = f.x; d.y = f.y; }
        else d.goTo(this.foot.tx, this.foot.ty, null, { teleport: true, ignoreLock: true });
      }
      return;
    }
    this.calls = 0; this.callT = 0;
    if (dist > 0.5) {
      // the last few steps, up onto his feet
      var step = Math.min(dist, 20 * dt);
      d.x += ((f.x - d.x) / dist) * step; d.y += ((f.y - d.y) / dist) * step; d.dir = "up";
      this.warm = false;
      return;
    }
    d.x = f.x; d.y = f.y;
    this.warm = true;
    // the two of them are one thing to talk to now: the dog is out of reach of the action button and of taps,
    // and gets its nuzzle when he has had his say (game.unwarm gives both back)
    d.reach = 0.5; d.tapW = -1;
    if (d.state === "scared" || d.state === "happy" || d.state === "bark") return;   // a balloon may wake the dog. Not for long
    if (d.state !== "sleep") { d.setState("sleep"); d.dir = "down"; }
  }

  // his lines come in order, round and round (st.flags[flag] counts them): he is telling it, not making small talk
  function nextLine(pool, flag) {
    var st = TB.state, n = st.flags[flag] || 0;
    st.flags[flag] = n + 1;
    return Array.isArray(pool) ? pool[n % pool.length] : pool;
  }

  function talkOldMonk(p) {
    var st = TB.state, who = TB.whoPerson(p), dog = p.warm && p.warmer ? p.warmer : null, line;
    if (!dog) {
      TB.say([nextLine(S("humans.oldmonk_cold", ["My feet are cold. I mention it to anybody small and warm who is passing."]), "om_cold")], { who: who });
      return;
    }
    if (p.dozing()) {
      // asleep sitting up, the pair of them
      line = one(S("humans.oldmonk_asleep", ["The old monk is asleep, sitting up. {dog} is asleep on his feet. Nobody here is cold."]));
      TB.say([game.fmt(line, { dog: dog.name })], { onDone: function () { p.say("bubble_zzz", 2.4); nuzzleWarmer(dog, true); } });
      return;
    }
    // with Lhamo on his feet he talks about her and about the old days, turn and turn about
    var turn = st.flags.om_turn || 0;
    if (dog.id === "lhamo" && turn % 2 === 0) line = nextLine(S("humans.oldmonk_lhamo", ["This is Lhamo. Twelve winters she kept my feet warm. She is back at work, and I have missed it."]), "om_lhamo");
    else line = nextLine(S("humans.oldmonk", ["Ah. Warm feet. That is all an old man needs: one small dog, well placed."]), "om_warm");
    if (dog.id === "lhamo") st.flags.om_turn = turn + 1;
    TB.say([line], { who: who, onDone: function () { nuzzleWarmer(dog); } });
  }

  // The foot-warmer cannot be greeted apart from him, so a visit ends with a nuzzle for the dog, who does not get up:
  // a sleepy line about them, or one of their own from the pack, said without opening an eye.
  function nuzzleWarmer(dog, quiet) {
    var def = dog.def || {}, pack = def.lines && def.lines.pack;
    if (!dog.warming) return;
    game.nuzzle(dog);
    TB.sfx("heart");
    if (quiet) return;
    if (pack && pack.length && Math.random() < 0.5) { TB.say([one(pack)], { who: TB.whoDog(dog, "sleepy") }); return; }
    TB.say([game.fmt(one(S("humans.oldmonk_nuzzle", [
      "{dog} opens one eye, sees it is you, and closes it again.",
      "{dog} does not get up. A tail thumps once against the old monk's ankle.",
      "{dog} sighs, long and warm. The old monk's toes are doing well.",
    ])), { dog: dog.name })]);
  }

  function talkPerson(p) {
    var st = TB.state, who = TB.whoPerson(p), lines = S("humans." + p.id, null);
    if (p.id === "oldmonk") { talkOldMonk(p); return; }
    if (p.id === "cook") {
      TB.say([one(lines || ["Sit anywhere. The terrace is open."])], { who: who, onDone: function () { game.openShop("cafe"); } });
    } else if (p.id === "trader") {
      TB.say([one(lines || ["Seeds, toys, comforts. Biscuits accepted."])], { who: who, onDone: function () { game.openShop("stall"); } });
    } else if (p.id === "gardener") {
      if (!st.flags.gardenerGift) {
        st.flags.gardenerGift = 2;
        TB.inv.add("bean_seeds", 3); TB.inv.add("carrot_seeds", 3);
        TB.say(["A new little lion! Here, three bean seeds and three carrot seeds to start you off.", "Plant them in the soil, water them, and wait. Neither takes long. Now and then a crop leaves you a seed or two for next time."], { who: who, onDone: function () { TB.toast("Got 3 × Bean seeds and 3 × Carrot seeds.", "items/bean_seeds"); } });
      } else if (st.flags.gardenerGift === 1) {
        // a game from before she gave carrots as well: she makes it up
        st.flags.gardenerGift = 2;
        TB.inv.add("carrot_seeds", 3);
        TB.say(["There you are. I never gave you your carrots, did I? Three carrot seeds. Quick growers.", "And mind the crops when you pick them: now and then one leaves you a seed or two for next time."], { who: who, onDone: function () { TB.toast("Got 3 × Carrot seeds.", "items/carrot_seeds"); } });
      } else if (st.met[BRAMBLE.id] && !st.pack[BRAMBLE.id] && !TB.inv.count("garden_shears")) {
        // somebody is caught in the bramble: she lends her shears
        TB.say((S("humans.gardener_shears", ["Tangled in the bramble? Take my shears. Bring them back sharp."]) || []).slice(), { who: who, onDone: function () {
          TB.inv.add("garden_shears", 1); TB.sfx("pick"); TB.toast("Got the gardener's shears.", D.itemIcon("garden_shears"), 3.5);
        } });
      } else if (st.met[BRAMBLE.id] && !st.pack[BRAMBLE.id]) TB.say((S("humans.gardener_shears_out", ["You have my shears. Cut low."]) || []).slice(), { who: who });
      else TB.say([one(lines || ["Beans like sun, water, and being talked to."])], { who: who });
    } else if (p.id === "monk") {
      var unmet = (D.roster || []).filter(function (d) { return !st.met[d.id] && !st.pack[d.id] && d.zone !== "caves" && world.zoneById[d.zone].need <= TB.packSize() && !(play.dogs[d.id] && play.dogs[d.id].hidden); });
      var l = [one(lines || ["The wall is glad of every lookout."])];
      if (unmet.length) l.push("I believe I saw a tibbie in " + (D.zoneNames[unmet[0].zone] || "the valley") + " this morning.");
      TB.say(l, { who: who });
    } else if (p.id === "granny" && game.friendStage("leo") >= 1 && (!st.flags.grannyTabbies || Math.random() < 0.3)) {
      // once Leo has asked after his brother, she has something to say about the two of them
      var tab = S("humans.granny_tabbies", ["Two tabbies sleep on my step. Brothers. You rarely see one without the other."]);
      var first = !st.flags.grannyTabbies;
      st.flags.grannyTabbies = 1;
      TB.say(first ? [].concat(tab) : [one(tab)], { who: who });
    } else TB.say([one(lines || ["Hello, little lion."])], { who: who });
  }

  function doAct(a) {
    var st = TB.state, pl = TB.player;
    switch (a.type) {
      case "sign":
        if (a.id === "farmeadow") { TB.say(["The Far Meadow. Through the trees, under the flags. Other tibbies walk there, from other valleys."]); break; }
        TB.say([S("signs." + a.id, "A signpost.")].concat(a.id === "courtyard" && TB.net && TB.net.available() ? ["Somebody has added, in smaller letters: The Far Meadow, north, behind the great hall."] : []));
        break;
      case "wheel": game.spinWheel(a); break;
      case "plot": game.usePlot(a.plot); break;
      case "forage": game.forage(a); a.obj.key = a.emptyKey || null; a.obj.hidden = !a.obj.key; break;
      case "cave": enterCave(); break;
      case "pingpong":
        if (francoisWalking() && pongReady()) { if (play.fright && !play.fright.comforted) talkFrancois(play.francois); else if (!(play.francois.danceT > 0)) askPingPong(); }   // (not in the middle of thunder)
        else if (play.francois.place === "pingpong" && !francoisWalking() && TB.dist(play.francois.x, play.francois.y, pl.x, pl.y) < 60) askPingPong();
        else TB.say(["A ping-pong table. It needs a second player. François comes by in the afternoon, or bring him here on a walk."]);
        break;
      case "radio":
        TB.say([one(S("francois.music", ["More low end. Less everything else."]))], { who: { name: "François, Executive Producer", voice: 0.62, portrait: function (c, x, y) { TB.drawPortrait(c, TB.FRANCOIS.coat, TB.FRANCOIS.markings, x, y, "neutral", null, "francois"); } } });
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
      case "sticks": TB.sticks.look(); break;
      case "towel": pl.setState("sploot"); pl.sat = true; TB.toast("A striped towel in the sun. Perfect for a sploot.", null, 3); break;
      case "yak": TB.say(["The yak looks at you for a long time. It has met tibbies before."]); break;
      case "temple": TB.say(["The great hall. Butter lamps flicker inside. It smells of juniper and old wood."]); break;
      case "offering":
        if (st.flags.offerTold || TB.mode.story()) { game.offering(); break; }
        st.flags.offerTold = 1;
        TB.say(["A brass bowl for offerings. You can leave biscuits here, for somebody or something you care about.", "They are gone once they are given. The bowl remembers how many."], { onDone: game.offering });
        break;
      case "farmeadow":
        if (!(TB.net && TB.net.available())) { TB.say(["A lane into the trees, under a string of flags. It is quiet up there today."]); break; }
        TB.confirm("Go through to the Far Meadow?", "Go through", "Not now", function (yes) { if (yes) TB.board.door(); });
        break;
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
      musicNow();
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

  // Who comes down: up to three, each bringing a move. The choice is remembered for next time.
  function chooseTeam(done) {
    var st = TB.state, MAX = 3, all = game.cavers(), P = (TB.delve && TB.delve.powers) || {};
    var won = TB.cavesDone(st) || !!(st.flags.testOpen && TB.localTest);   // (this game, and not some other one played here before it)
    function being() { return TB.look.goAs(st) || ""; }
    // nobody goes down twice over: whoever you are being cannot also come along (nor can the brother of one)
    function isYou(id) { var b = being(), d = b && game.dogDef(b); return !!b && (id === b || id === d.twinOf); }
    function ok(id) { return all.indexOf(id) >= 0 && !isYou(id); }
    // once the caves are done you may go down as anybody in your pack, and bring their move
    function whoMenu() {
      var ids = [""].concat(TB.look.goers());
      var wm = TB.menu({
        title: "Go down as", width: 220, side: 390,
        items: ids.map(function (id) {
          var d = id && game.dogDef(id), lead = d && d.twinOf ? game.dogDef(d.twinOf) : d, mv = d && moveOf(lead), pw = mv ? P[mv.id] || {} : {};
          return { label: d ? d.name : st.name + " (you)", right: mv ? mv.name : "", icon: being() === id ? "ui/i_check" : "ui/i_paw", iconDx: 3, iconDy: 4,
            desc: d ? (d.breed ? d.breed + ". " : "") + "Your own bark, and " + mv.name + ": " + (pw.desc || "A bark.") : "Yourself, and your own bark.",
            onPick: function () { st.delve.as = id || null; team = team.filter(ok); TB.sfx("heart"); } };
        }),
      });
      wm.sel = Math.max(0, ids.indexOf(being()));
    }
    var team = (st.delve && st.delve.team ? st.delve.team : game.lineOrder()).filter(ok).slice(0, MAX);
    function moveOf(def) {
      if (def.id === "francois") return { id: "f_dance", name: "The Tibbie Dance", more: "" };
      return { id: P[def.power] ? def.power : "ring", name: def.powerName || "Bark", more: "" };
    }
    // Leo's brother comes with him: one choice, two cats
    function broOf(def) { return def.twin ? game.dogDef(def.twin) : null; }
    function nameOf(def) { var bro = broOf(def); return bro ? def.name + " and " + bro.name : def.name; }
    function lined() { return TB.delve && TB.delve.line ? TB.delve.line(team) : team; }
    // the heart for quieting floor 20 or deeper: had, or still to be had. Nothing for François, or for a heart that was gold without it
    function deepWords(id) {
      var had = ((st.delve && st.delve.deep20) || {})[id];
      return had === 1 ? " " + S("deep.earned", "Deep cave heart: earned.") : had || !game.bond(id) || game.gold(id) ? "" : " " + (view.h < 180 ? S("deep.to_earn_short", "Deep cave heart: still to earn.") : S("deep.to_earn", "Deep cave heart: still to earn. Quiet floor 20 or deeper together."));   // (the smallest phone, sideways: four lines are all there is)
    }
    function names() { return lined().map(function (id) { return nameOf(game.dogDef(id)); }).join(", "); }
    function go() {
      if (st.delve) st.delve.team = team.slice();
      done(team.slice());
    }
    var m = TB.menu({
      title: view.w < 230 ? "Who comes?" : "Who comes down?", width: 220, side: 390,
      titleRight: function () { return team.length + " of " + MAX; },
      sub: view.h < 200 ? "" : "Each one brings a move. Pick up to " + MAX + ".", // (a phone held sideways: the room goes to the list and the words)
      // the way down is one big button under the list, always in view: no scrolling back up to find it
      button: {
        label: function () { return team.length ? "Descend" : "Descend alone"; }, focus: true, onPick: go,
        desc: function () { return team.length ? "With " + names() + ". You bark by yourself, and each of them uses their own move." : "Just you and your own bark. Pick somebody above to bring them along."; },
      },
      items: function () {
        var rows = [];
        if (won) rows.push({ label: "Go down as", right: being() ? game.dogDef(being()).name : "yourself", keep: true, icon: "ui/i_star", iconDx: 3, iconDy: 4, desc: "You beat the caves. Go down as any friend in your pack.", onPick: whoMenu });
        // a brave sticker marks whoever was at the bottom of the caves when The Cone was shooed
        var brave = (st.delve && st.delve.brave) || {}, rib = TB.has("ui/i_ribbon") ? "ui/i_ribbon" : "ui/i_star";
        all.forEach(function (id) {
          if (isYou(id)) return;
          var def = game.dogDef(id), mv = moveOf(def), pw = P[mv.id] || {}, on = team.indexOf(id) >= 0, bro = broOf(def);
          // (a small blue ribbon, the size of the paw it replaces: the big sticker crowded the row)
          rows.push({
            label: nameOf(def), right: mv.name, keep: true, quick: true, icon: on ? "ui/i_check" : game.gold(id) ? game.goldKey() : brave[id] ? rib : "ui/i_paw", iconDx: 3, iconDy: 4,
            desc: (def.friend ? def.breed + (bro ? ", with " + bro.name : "") + ". " : "") + mv.name + ": " + (pw.desc || "A bark.") + mv.more + (pw.best ? " " + pw.best : "") + (game.gold(id) ? " Gold heart: starts at level 2." : "") + (brave[id] ? " Has a brave ribbon." : "") + deepWords(id),
            onPick: function () {
              var i = team.indexOf(id);
              if (i >= 0) { team.splice(i, 1); TB.sfx("move"); }
              else if (team.length >= MAX) { TB.sfx("nope"); TB.toast("Three is the most. Leave somebody at home first.", null, 3); }
              else { if (id === "francois") team.unshift(id); else team.push(id); TB.sfx("heart"); }
            },
          });
        });
        if (team.length > 1) rows.push({ label: "Change the order", keep: true, icon: "ui/i_star", iconDx: 3, iconDy: 4, desc: "Walking in this order: " + names() + ".", onPick: function () { TB.screens.order(lined, function (l) { team = l; if (st.delve) st.delve.own = 1; }); } });
        if (team.length && TB.delve && TB.delve.closeRow) { var cr = TB.delve.closeRow(); cr.icon = "ui/i_star"; cr.iconDx = 3; cr.iconDy = 4; rows.push(cr); }
        rows.push({ label: "Not yet" });
        return rows;
      },
    });
    return m;
  }

  function enterCave() {
    var st = TB.state;
    if (TB.packSize() < 4 && !TB.debugUnlock) { TB.say([thought("too_scary", "It is very dark in there. Not alone.") , "(The cave opens when the pack has 4 tibbies.)"]); return; }
    if (!TB.delve || !TB.delve.start) { TB.toast("The cave is still being dug out. Come back soon.", null, 3); return; }
    // Nobody goes down without having heard what is down there. If François has not told you on the wall
    // (talkFrancois, with the pack of four), he tells you now, once, from wherever he is.
    if (!st.flags.cavesTold && !st.delve.runs && !st.pack.jampa && (st.delve.best || 0) < 5) {
      var fr = play.francois, brief = game.cavesIntro();
      st.flags.cavesTold = 1;
      if (fr && brief.length) {
        var near = TB.dist(fr.x, fr.y, TB.player.x, TB.player.y) < 70;
        var lead = near ? S("story.caves_stop", "François stops you at the cave door.") : S("story.caves_call", "François has seen where you are going. He calls after you. A lookout's voice carries a long way.");
        TB.say([{ text: lead, who: null }].concat(brief), { who: TB.whoDog(fr), onDone: goDown });
        return;
      }
    }
    goDown();
    function goDown() {
      chooseTeam(function (party) {
        play.save();
        TB.delve.start({
          party: party,
          onExit: function (result) {
            TB.state.lastSeen = Date.now(); // nor is a trip down the caves
            play.waking = true;   // (the quiet morning, if it is due, is this function's to begin: see play.enter)
            try { TB.setScene(play); } finally { play.waking = false; }
            if (result) {
              // it was a dream: you wake up beside the good bed in the courtyard
              wakeByBed();
              if (result.rescued && play.dogs[result.rescued]) { var d = play.dogs[result.rescued]; d.hidden = false; }
              // the run in which The Cone was shooed for the first time ends in the quiet morning
              // (and so does the next one, if the game was closed before that morning could be told)
              if (result.firstCone || morningOwed()) quietMorning();
              else {
                syncSprinkles();
                play.lineUp();   // whoever is walking with you is by the bed as well, next to you
                TB.say([thought("cave_wake", "You wake in the good bed. It was only a dream. Mostly.")]);
                // hearts from floor 20 and deeper (after the quiet morning there is enough being said: the caves have told it)
                var warmed = result.hearts.filter(function (id) { return result.gold.indexOf(id) < 0; });
                if (warmed.length) TB.toast(game.deepSay("home", warmed), "items/heart", 5);
                if (result.gold.length) game.goldTold(result.gold);
                if (game.friendNews("mochi")) TB.toast("Mochi would like to know you are back. She is by the campfire in the pine forest.", "items/heart", 6);
              }
            }
          },
        });
      });
    }
  }

  play.interact = function (target) {
    if (!target) return;
    if (TB.player.state === "sit" || TB.player.state === "sploot") TB.player.setState("idle");
    if (target.kind === "dog") talkDog(target.ref);
    else if (target.kind === "person") { play.talkTo(target.ref); }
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
  function targetOf(a) {
    return { kind: a.person ? "person" : "dog", ref: a, x: a.x, y: a.y - (a.markY || 20), label: a.cat ? (a.quest && a.id !== "sprinkles" && !game.friendIn(a.id) ? "Greet " : "Pet ") + a.name : a.friend ? "Greet " + a.name : a.person ? "Talk to " + a.name.replace(/^The /, "the ") : a.wild ? (TB.state.met[a.id] ? "Talk to " + a.name : "Say hello") : a.id === "francois" ? "Talk to François" : "Nuzzle " + a.name };
  }
  function findTarget() {
    var pl = TB.player, best = null, bs = 1e9, eager = null, es = 1e9, i, dig = digHere();
    // standing right on a place to dig: that comes before anybody sitting beside it. (Dug up, it is gone, and
    // the button is for them again. Step off it, or tap them, and they are greeted first)
    if (dig) return dig;
    var fx = pl.dir === "left" ? -1 : pl.dir === "right" ? 1 : 0, fy = pl.dir === "up" ? -1 : pl.dir === "down" ? 1 : 0;
    for (i = 0; i < TB.actors.length; i++) {
      var a = TB.actors[i];
      if (a === pl || a.hidden) continue;
      var d = TB.dist(pl.x, pl.y, a.x, a.y);
      if (d >= (a.reach || 26)) continue; // 26, not 24: from a diagonal tile a person is 24.1 away, and that is where a tap walks you
      var ahead = (a.x - pl.x) * fx + (a.y - pl.y) * fy;
      // The pack at your heels is not what the action button is for while you are running about: whoever
      // is following is only offered once you have stopped and turned to face them. (A tap on them still
      // works from anywhere.)
      if (a.mode === "follow" && (pl.moving || (play.stillT || 0) < 0.3 || ahead < d * 0.3)) continue;
      // the dog you are facing wins; a follower only counts when nothing else is near
      var sc = d - (ahead > d * 0.6 ? 7 : 0) + (a.mode === "follow" ? 60 : 0);
      // a cat settled against her big dog does not come between you and him: with both in reach he is the
      // one, unless she is plainly the nearer or the one you are facing
      if (a.cat && a.pal && a.withPal() && TB.dist(pl.x, pl.y, a.pal.x, a.pal.y) < (a.pal.reach || 26)) sc += 8;
      if (sc < bs) { bs = sc; best = a; }
      // a dog with something to tell you: what was asked for is done or in the bag, or there is news of the caves
      if (a.friend && !a.cat && a.mode !== "follow" && sc < es && game.friendStage(a.id) < 2 && (game.friendWantMet(a.id) || game.friendNews(a.id))) { es = sc; eager = a; }
    }
    // ... and that dog is greeted before any cat within reach is petted (a tap on the cat herself still pets her)
    if (best && best.cat && eager) best = eager;
    // a cat sitting in the garden does not keep you from it: the bed you are standing at is tended first
    // (step away from the soil, or tap her, and she is petted as before)
    if (best && best.cat) { var bed = findThing(); if (bed && bed.ref && bed.ref.type === "plot") return bed; }
    if (best) best = targetOf(best);
    if (best && best.ref.mode !== "follow") return best;
    var other = findThing();
    return other || best;
  }

  // the place to dig under your paws, if there is one
  function digHere() {
    var pl = TB.player, i;
    for (i = 0; i < play.digSpots.length; i++) {
      var s = play.digSpots[i];
      if (TB.dist(pl.x, pl.y - 3, s.tx * T + 8, s.ty * T + 8) < 13) return { kind: "dig", ref: s, x: s.tx * T + 8, y: s.ty * T, label: "Dig" };
    }
    return null;
  }

  function findThing() {
    var pl = TB.player, dig = digHere();
    if (dig) return dig;
    var act = world.actNear(pl.x, pl.y - 3, 24); // a thing on a solid tile is 22.6 away from the diagonal tile
    if (act) {
      if (act.type === "forage" && !game.forageReady(act)) return null;
      var labels = { sign: "Read", wheel: "Spin", plot: "Tend", forage: "Pick up", cave: "Enter", pingpong: "Ping pong", radio: "Listen", bed: "Rest", table: "Dine", well: "Drink", notice: "Read", towel: "Sploot", yak: "Greet", temple: "Look", offering: "Give", farmeadow: "Go through", stupa: "Look", campfire: "Warm up", snowtibbie: "Look", decor: "Pick up" };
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
      if (dist < 70 && !d.wild && Math.random() < 0.5 && d.state !== "sleep" && !(d.danceT > 0)) {
        setTimeout(function () { if (d.state === "sleep" || d.danceT > 0) return; var was = d.state === "dance" ? "sit" : d.state; d.setState("bark"); TB.sfx("bark", { pitch: d.voice, vol: 0.5 }); play.fx.push({ kind: "ring", x: d.x, y: d.y - 8, life: 0.4, t: 0 }); setTimeout(function () { if (d.state === "bark") d.setState(was === "walk" || was === "run" ? "idle" : was); }, 300); }, 150 + Math.random() * 400);
      } else if (dist < 50 && d.wild) d.say("bubble_exclaim", 1.2);
    });
    // the dogs among your friends, when they are out walking with you: every one of them joins in, each in its
    // own voice, a moment after you (Braxton's is very low)
    Object.keys(play.friends || {}).forEach(function (id, n) {
      var f = play.friends[id];
      if (!f || f.hidden || f.mode !== "follow") return;
      setTimeout(function () {
        if (f.mode !== "follow" || TB.scene !== play) return;
        f.barkT = 0.28;
        TB.sfx("bark", { pitch: f.voice, vol: 0.7 });
        play.fx.push({ kind: "ring", x: f.x, y: f.y - (f.small ? 8 : f.mid ? 14 : 20), life: 0.4, t: 0 });
      }, 170 + n * 120);
    });
    // balloons
    var br = balloonRules();
    play.balloons.forEach(function (b) {
      if (b.fleeing) return;
      if (TB.dist(b.x, b.y, pl.x, pl.y) < br.reach) {
        b.hp--; b.shake = 0.4; b.vx *= br.hurry;   // (five barks now, so each one hurries it a little less)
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

  TB.on("clickaway", function () {
    var pl = TB.player;
    if (TB.scene === play && pl && !play.cutscene) { pl.auto = null; pl.path = null; }
  });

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
    // Running: hold Shift (keyboards), push the stick past its rim (input.joy.run, kept by core.js),
    // or double-tap somewhere (pl.auto.run: run all the way there).
    var stick = input.joy.active && !input.down.left && !input.down.right && !input.down.up && !input.down.down;
    pl.running = input.held("run") || (stick && !!input.joy.run) || !!(pl.auto && pl.auto.run && !ax.x && !ax.y);
    if (pl.running) speed *= 1.55;
    // said once, the first quiet moment a thumb is steering
    if (input.touch && stick && (ax.x || ax.y) && !st.flags.runTip && !ui.toasts.length) {
      st.flags.runTip = 1;
      TB.toast("Drag further to run.", "ui/i_paw", 5);
    }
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
          // whoever you tapped wins over a neighbour the action button would have chosen (the cat beside the big dog), within reach
          else if (TB.actors.indexOf(ref) >= 0 && !ref.hidden && TB.dist(pl.x, pl.y, ref.x, ref.y) < (ref.reach || 26)) play.interact(targetOf(ref));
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
    play.stillT = pl.moving ? 0 : (play.stillT || 0) + dt;   // how long you have stood still (findTarget)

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

  // A tap walks; a double-tap (tap.dbl, marked by core.js) runs. The second tap of a pair does not choose
  // a new place: it turns the walk the first tap began into a run, so a thing tapped twice is run to and used.
  // Unless the second tap is on some other thing than the first (a dog, a place to dig, a thing to use: a
  // near miss put right): then that is what was meant, and it is run to. Open ground under the second tap
  // changes nothing. The second tap is read where the finger was when the first one landed (tapCam): the
  // camera has slid on since, and a finger that has not moved is still on the same thing.
  var tapAuto = null;   // the auto-walk the last tap began, if it began one
  var tapCam = null;    // where the camera was at that tap
  function handleTap(tap) {
    var pl = TB.player, was = pl.auto, at = tap, thing;
    var second = !!(tap.dbl && was && was === tapAuto);
    if (second && tapCam) {
      at = { x: tap.x + tapCam.x - play.cam.x, y: tap.y + tapCam.y - play.cam.y, t: tap.t, dbl: true };
      thing = tapThing(at);
      if (thing && thing !== (was.then && was.then.ref)) second = false;
    }
    if (!second) {
      tapAt(at);
      tapAuto = pl.auto && pl.auto !== was ? pl.auto : null;
      tapCam = { x: play.cam.x, y: play.cam.y };
    }
    var a = tapAuto;
    if (tap.dbl && a && a === pl.auto && !a.run) {
      a.run = true;
      play.fx.push({ kind: "tap", x: a.tx * T + 8, y: a.ty * T + 8, life: 0.7, t: 0 });   // a second, slower ripple: running there
    }
  }

  // what a tap is on: somebody, a place to dig or a thing to use; null for open ground (and for yourself).
  // tapAt's own lookups in tapAt's order, changing nothing.
  function tapThing(tap) {
    var pl = TB.player, wx = tap.x + play.cam.x, wy = tap.y + play.cam.y, i;
    for (i = 0; i < TB.actors.length; i++) {
      var a = TB.actors[i];
      if (a === pl || a.hidden) continue;
      if (Math.abs(wx - a.x) < (a.tapW || 10) && wy > a.y - (a.tapH || 24) && wy < a.y + 4) return a;
    }
    if (Math.abs(wx - pl.x) < 9 && wy > pl.y - 22 && wy < pl.y + 4) return null;
    var tx = Math.floor(wx / T), ty = Math.floor(wy / T);
    for (i = 0; i < play.digSpots.length; i++) if (play.digSpots[i].tx === tx && play.digSpots[i].ty === ty) return play.digSpots[i];
    var best = null, bd = 14;
    for (i = 0; i < world.acts.length; i++) {
      var act = world.acts[i], d = TB.dist(wx, wy, act.tx * T + 8, act.ty * T + 8), o = act.obj;
      if (o && Math.abs(wx - o.x) < 12 && wy < o.y + 2 && wy > o.y - 34) d = 0;
      if (d < bd) { bd = d; best = act; }
    }
    return best;
  }

  function tapAt(tap) {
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
    pl.auto = { then: then, run: false, tx: tx, ty: ty };   // run: set by a double-tap (handleTap)
    if (!pl.goTo(tx, ty)) { pl.auto = null; TB.sfx("nope"); }
    else if (!pl.path.length && then) { pl.path = null; }
  }

  // ---------------------------------------------------------------- balloons
  // hp: barks it takes (hpLoud: with a good barker along). reach: how near to be. hurry: what a bark does to its speed
  function balloonRules() { return TB.mode.pick("balloon", { hp: 5, hpLoud: 3, vx: 11, reach: 120, hurry: 1.14 }); }
  function spawnBalloon() {
    var pl = TB.player;
    var kinds = ["chars/balloon_red", "chars/balloon_blue", "chars/balloon_stripe"];
    var fromLeft = Math.random() < 0.5, br = balloonRules();
    play.balloons.push({
      key: TB.pick(kinds), x: pl.x + (fromLeft ? -1 : 1) * (view.w / 2 + 50), y: pl.y - 10 + (Math.random() * 60 - 30),
      vx: (fromLeft ? 1 : -1) * br.vx, alt: 64, hp: TB.hasTalent("barker") ? br.hpLoud : br.hp, t: 0, shake: 0, fleeing: false,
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
  // ---------------------------------------------------------------- keepsakes (D.keeps)
  // Whoever was brought something has it out now and then: when they are home (in the pack, or a friend), at
  // rest, and not out walking with you. It comes out for a quarter of a minute or so, then is put away again.
  function keepMine(a) { return a.friend || a.cat ? game.friendIn(a.id) : !!TB.state.pack[a.id]; }
  function keepStill(a, k) {
    if (a.hidden || a.mode === "follow" || a.frozen || a.warming) return false;
    if (a.cat) return a.state === "sit" || (k.style === "under" && a.state === "sleep");
    if (a.friend) return !a.mode && !(a.spinT > 0) && (k.style === "under" || !a.asleep());
    return !a.moving && (a.state === "sit" || a.state === "idle" || a.state === "sploot" || (k.style === "under" && a.state === "sleep"));
  }
  function keepTick(dt) {
    var K = D.keeps || {}, off = !!(play.gathering || play.cutscene || play.fright);
    for (var i = 0; i < TB.actors.length; i++) {
      var a = TB.actors[i], k = a.id && K[a.id];
      if (!k || a === TB.player) continue;
      // just made for them (play.making): it stays out for a good while, joined yet or not, until they walk off
      if (a.keepHold > 0) {
        a.keepHold -= dt;
        if (!a.hidden && a.mode !== "follow" && !a.moving) {
          a.keepOut = true; a.keepAge = (a.keepAge || 0) + dt; a.keepT = 8 + Math.random() * 8;
          if (a.wagT !== undefined) a.wagT = Math.max(a.wagT, 0.4); else if (!a.cat) a.wag = true;
          continue;
        }
        a.keepHold = 0;
      }
      if (off || !keepMine(a) || !keepStill(a, k)) { a.keepOut = false; a.keepT = 2 + Math.random() * 6; continue; }
      if (a.keepT === undefined) a.keepT = 1 + Math.random() * 12;
      a.keepT -= dt;
      if (a.keepOut) a.keepAge += dt;
      if (a.keepT <= 0) {
        // it needs clear ground beside them: not shoulder to shoulder on the wall, not up against a rock
        if (!a.keepOut && k.style !== "under") { a.keepSide = keepSide(a); if (!a.keepSide) { a.keepT = 4 + Math.random() * 4; continue; } }
        a.keepOut = !a.keepOut; a.keepAge = 0;
        a.keepT = a.keepOut ? 14 + Math.random() * 10 : 12 + Math.random() * 18;
        if (a.keepOut && a.say && Math.abs(a.x - TB.player.x) < view.w && Math.abs(a.y - TB.player.y) < view.h) a.say("bubble_heart", 1.6);
      }
      if (a.keepOut) { if (a.wagT !== undefined) a.wagT = Math.max(a.wagT, 0.4); else if (!a.cat) a.wag = true; }
    }
  }
  function keepGap(a) { return a.friend ? (a.small ? 15 : a.mid ? 18 : 25) : 12; }
  // which side of them it lies: the way they face if that is clear, else the other, else nowhere (0)
  function keepSide(a) {
    var first = a.dir === "left" ? -1 : a.dir === "right" ? 1 : TB.hash(a.id) % 2 ? 1 : -1, gap = keepGap(a);
    for (var n = 0; n < 2; n++) {
      var side = n ? -first : first, x = a.x + side * gap, ok = !world.isSolid(Math.floor(x / T), Math.floor((a.y - 3) / T));
      for (var i = 0; ok && i < TB.actors.length; i++) {
        var b = TB.actors[i];
        if (b !== a && !b.hidden && Math.abs(b.x - x) < 14 && Math.abs(b.y - a.y) < 12) ok = false;
      }
      if (ok) return side;
    }
    return 0;
  }
  // where it is drawn: [x, y, sort line]
  function keepPlace(a, k) {
    var age = a.keepAge || 0, drop = age < 0.2 ? Math.round((1 - age / 0.2) * -4) : 0;
    if (k.style === "under") return [a.x, a.y + 3, a.y - 0.5];
    var side = a.keepSide || 1, gap = keepGap(a), jx = 0, jy = 0;
    if (k.style === "bat") {
      // a pat every three seconds or so: it skips away and back
      var ph = age % 3;
      if (ph < 0.9) { jx = Math.round(Math.sin(ph / 0.9 * Math.PI) * 4) * side; jy = -Math.round(Math.abs(Math.sin(ph / 0.9 * Math.PI * 3)) * 2); }
    }
    return [a.x + side * gap + jx, a.y + 1 + jy + drop + (a.friend && a.mode ? 2 : 0), a.y + 0.5];
  }

  // ---------------------------------------------------------------- the making
  // Handing over the makings of something. They go across one by one, there is a puff, and the finished thing
  // is held up for a moment at twice its size, with its name. Then it settles beside whoever it is for (on
  // Metok's head), who keeps it out for a good while (keepHold). Nothing leaves the bag here: this is only the
  // picture, and then() runs when it is over. A press hurries it along.
  var MK_FLY = 0.4, MK_GAP = 0.11, MK_MIX = 0.3, MK_SHOW = 1.7, MK_SET = 0.32;
  play.making = function (a, item, then) {
    var r = D.recipes[item], pl = TB.player, k = D.keeps[a.id];
    if (!r || !D.items[item]) { then(); return; }
    var kinds = TB.inv.count(item) > 0 ? [[item, 1]] : Object.keys(r.from).map(function (id) { return [id, r.from[id]]; });   // (made in an older game: it goes across as it is)
    var parts = [], i, n;
    // up to three of each, dealt out in turn so that the kinds are mixed
    for (n = 0; n < 3; n++) for (i = 0; i < kinds.length; i++) if (n < kinds[i][1] && parts.length < 9) parts.push({ key: D.itemIcon(kinds[i][0]), went: false });
    var top = a.friend && !a.cat ? (a.small ? 18 : a.mid ? 28 : 38) : 18;
    var def = a.def || {}, worn = !k && def.wears;
    var side = k && k.style !== "under" ? (keepSide(a) || (pl.x > a.x ? -1 : 1)) : 0;
    var m = {
      kind: "making", t: 0, done: false,
      gx: a.x, gy: a.y - top - 16,
      tMix: (parts.length - 1) * MK_GAP + MK_FLY, puffed: false,
      // where it comes to rest: beside them, under them, or on the head of somebody who wears it
      tx: worn ? a.x : k && k.style === "under" ? a.x : a.x + side * keepGap(a), ty: worn ? a.y - 9 : k && k.style === "under" ? a.y - 4 : a.y - 6,
      hurry: function () {
        var tPuff = m.tMix + MK_MIX;
        if (m.t < tPuff) m.t = tPuff;                                                  // straight to the puff
        else if (m.t > tPuff + 0.5 && m.t < tPuff + MK_SHOW) m.t = tPuff + MK_SHOW;    // seen it: down it comes
      },
      tapOutside: function () { m.hurry(); },
      update: function (dt) {
        var tPuff = m.tMix + MK_MIX, tSet = tPuff + MK_SHOW;
        if (TB.input.pressed("confirm") || TB.input.pressed("cancel")) { TB.input.consume("confirm"); TB.input.consume("cancel"); m.hurry(); }
        m.t += dt;
        parts.forEach(function (p, i) { if (!p.went && m.t >= i * MK_GAP) { p.went = true; if (m.t < tPuff) TB.sfx("pop", { pitch: 0.9 + i * 0.07, vol: 0.5 }); } });
        if (!m.puffed && m.t >= tPuff) {
          m.puffed = true;
          play.burst(m.gx, m.gy + 4, DUST[0], 5);
          play.fx.push({ kind: "ring", x: m.gx, y: m.gy, life: 0.5, t: 0 });
          TB.sfx("chest");
          if (a.wagT !== undefined) a.wagT = Math.max(a.wagT, MK_SHOW + 1); else if (a.setState && !a.cat) a.setState("happy");
        }
        if (!m.done && m.t >= tSet + MK_SET) {
          m.done = true;
          ui.pop(m);
          TB.sfx("pick");
          if (a.say) a.say("bubble_heart", 2.6);   // (now that the thing is no longer in front of it)
          if (k) { a.keepHold = 45; a.keepOut = true; a.keepAge = 1; a.keepSide = side || 1; }
          // (Metok has the crown on from here; game.syncWorn keeps it there once Metok is in the pack)
          else if (worn && def.markings && !def.markings[worn]) { def.markings[worn] = true; a.img = null; }
          then();
        }
      },
      draw: function (ctx) {
        var cam = play.cam, t = m.t, tPuff = m.tMix + MK_MIX, tSet = tPuff + MK_SHOW, i;
        if (t < tPuff) {
          // on their way over, each in an arc; once there they turn about each other and close in
          var close = t > m.tMix ? 1 - (t - m.tMix) / MK_MIX : 1;
          for (i = 0; i < parts.length; i++) {
            var u = TB.clamp((t - i * MK_GAP) / MK_FLY, 0, 1);
            if (t < i * MK_GAP) continue;
            var e = 1 - (1 - u) * (1 - u), ang = i * 2.4 + t * 5, rad = (u >= 1 ? 7 : 7 * e) * close;
            var x = pl.x + (m.gx - pl.x) * e + Math.cos(ang) * rad * (u >= 1 ? 1 : e), y = pl.y - 10 + (m.gy - (pl.y - 10)) * e - Math.sin(u * Math.PI) * 16 + Math.sin(ang) * rad * 0.6 * (u >= 1 ? 1 : e);
            TB.spr(ctx, parts[i].key, x - cam.x, y + 8 - cam.y);
          }
          return;
        }
        var f = TB.frame(D.itemIcon(item)), s, cx = m.gx, cy = m.gy;
        if (!f) return;
        if (t < tSet) {
          // held up: a pop to a little over twice its size, then a slow bob, with a turning ring of light behind
          var v = (t - tPuff) / 0.2;
          s = v < 1 ? 2.5 * v : v < 1.6 ? 2.5 - 0.5 * (v - 1) / 0.6 : 2;
          cy += Math.round(Math.sin((t - tPuff) * 3.2) * 1.5);
          var glow = Math.min(1, (t - tPuff) / 0.25) * Math.min(1, (tSet - t) / 0.2);
          for (i = 0; i < 8; i++) {
            var ra = i * Math.PI / 4 + t * 1.1;
            for (var d = 0; d < 3; d++) {
              ctx.fillStyle = (i % 2 ? "rgba(255,236,170," : "rgba(255,250,235,") + (glow * (0.85 - d * 0.22)) + ")";
              ctx.fillRect(Math.round(cx - cam.x + Math.cos(ra) * (19 + d * 3)) - 1, Math.round(cy - cam.y + Math.sin(ra) * (19 + d * 3)) - 1, 2, 2);
            }
          }
          for (i = 0; i < 4; i++) {
            var sa = i * 1.7 + 0.6, sf = Math.floor(t * 7 + i * 1.5) % 4;
            if (TB.has("nature/sparkle_" + sf)) TB.spr(ctx, "nature/sparkle_" + sf, cx - cam.x + Math.cos(sa) * 21, cy - cam.y + Math.sin(sa) * 15 + 4);
          }
          if (glow > 0.4) {
            // (on a dark strip, so that it can be read over flowers and floorboards)
            var tw = TB.measure(D.items[item].name + "!");
            ctx.fillStyle = "rgba(44,30,46,0.72)";
            ctx.fillRect(Math.round(cx - cam.x - tw / 2) - 4, Math.round(m.gy - cam.y) - 33, tw + 8, 12);
          }
          if (glow > 0.4) TB.text(ctx, D.items[item].name + "!", Math.round(cx - cam.x), Math.round(m.gy - cam.y) - 31, { align: "center", color: TB.COL.gold, shadow: TB.COL.plum });
        } else {
          // and down it comes, to where it will stay
          var w = TB.clamp((t - tSet) / MK_SET, 0, 1), ew = w * w;
          s = 2 - ew;
          cx = m.gx + (m.tx - m.gx) * ew; cy = m.gy + (m.ty - m.gy) * ew;
        }
        var sw = Math.round(f.w * s), sh = Math.round(f.h * s);
        ctx.drawImage(f.img, f.x, f.y, f.w, f.h, Math.round(cx - cam.x - sw / 2), Math.round(cy - cam.y - sh / 2), sw, sh);
      },
    };
    pl.dir = Math.abs(a.x - pl.x) > Math.abs(a.y - pl.y) ? (a.x > pl.x ? "right" : "left") : (a.y > pl.y ? "down" : "up");
    ui.push(m);
  };

  play.update = function (dt) {
    var st = TB.state, pl = TB.player;
    play.time += dt;
    play.hudPulse = Math.max(0, play.hudPulse - dt);
    dressFrancois();
    if (play.fadeDir) {
      play.fade += play.fadeDir * dt * 2.2;
      if (play.fade >= 1 && play.fadeDir > 0) { play.fade = 1; play.fadeDir = -1; if (play.fadeCb) { var cb = play.fadeCb; play.fadeCb = null; cb(); } }
      else if (play.fade <= 0 && play.fadeDir < 0) { play.fade = 0; play.fadeDir = 0; }
    }
    var busy = ui.busy();
    if (!busy && !play.cutscene) {
      TB.time.advance(dt);
      game.updateWatch(dt);
    }
    updatePlayer(dt);
    pl.t += dt; pl.stateT += dt;
    if (pl.emoteT > 0) { pl.emoteT -= dt; if (pl.emoteT <= 0) pl.emote = null; }

    for (var i = 0; i < TB.actors.length; i++) { var a = TB.actors[i]; if (a !== pl && !a.hidden) a.update(dt); }
    keepTick(dt);
    if (TB.sticks) TB.sticks.tick(dt);
    if (TB.wall) TB.wall.tick(dt);
    if (TB.chase) TB.chase.tick(dt);
    updateAnimals(dt);
    updateBalloons(dt);
    if (!busy) updateFright(dt);

    play.roleT -= dt;
    if (play.roleT <= 0) { play.roleT = 4; if (!play.cutscene && !busy) { game.checkStickers(); tellWon(); } if (!play.cutscene) { walkTick(4); game.assignRoles(false); game.updateFrancois(); } keepHours(); }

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
    var tx = pl.x - view.w / 2, ty = pl.y - 10 - view.h / 2 + (play.camDy || 0);   // camDy: the sunset scene looks a little further down (play.ending)
    play.cam.x = TB.lerp(play.cam.x, tx, Math.min(1, dt * 7));
    play.cam.y = TB.lerp(play.cam.y, ty, Math.min(1, dt * 7));
    clampCam();

    // zone banner
    var z = world.zoneAtPx(pl.x, pl.y).id;
    if (z !== play.zoneId) { play.zoneId = z; play.banner = { text: cap(D.zoneNames[z] || z), t: 0 }; walkZone(z); }
    if (play.banner) { play.banner.t += dt; if (play.banner.t > 3) play.banner = null; }

    play.target = !busy && !play.cutscene ? findTarget() : null;
    musicTick(dt, busy);
    storyTick(dt);   // a new part of the story is announced when the screen is clear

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
      if (ps && ps.wet) {
        TB.spr(ctx, "terrain/soil_wet", p.tx * T - cam.x, p.ty * T - cam.y, { tl: true });
        // the wet tile is opaque and has just covered the fence's shadow, which is baked into the ground: lay
        // this plot's piece of it back on (world.plotShade: one tile of the shadow mask per plot, in plot order)
        if (world.plotShade && world.shadeAlpha) {
          ctx.globalAlpha = world.shadeAlpha(p.tx, p.ty);
          ctx.drawImage(world.plotShade, i * T, 0, T, T, p.tx * T - cam.x, p.ty * T - cam.y, T, T);
          ctx.globalAlpha = 1;
        }
      }
    }
    // paw prints left in snow and sand, fading (under the holes: a print never lies on top of one)
    var live = lifeReady(time);
    if (live && lifeOk.paw) { stampPaws(pl, time); drawPaws(ctx, cam, time); }
    // holes, dig spots, flat things
    if (play.holes) play.holes.forEach(function (h) { TB.spr(ctx, "nature/hole", h.tx * T + 8 - cam.x, h.ty * T + 15 - cam.y, { alpha: Math.min(1, h.t / 4) }); });
    // the marmots' burrows in the snow of the pass: there whether or not anybody is at home
    if (live && lifeOk.burrow) world.life.marmots.forEach(function (m) {
      if (m.need <= lifePack && m.x > cam.x - 10 && m.x < cam.x + view.w + 10 && m.y > cam.y - 4 && m.y < cam.y + view.h + 10) TB.spr(ctx, "nature/burrow", m.x - cam.x, m.y + 1 - cam.y);
    });
    play.digSpots.forEach(function (s) {
      var near = TB.dist(pl.x, pl.y, s.tx * T + 8, s.ty * T + 8) < 34;
      if (s.reveal > 0 || near) {
        TB.spr(ctx, "nature/dig_spot", s.tx * T + 8 - cam.x, s.ty * T + 15 - cam.y);
        if (s.reveal > 0) TB.spr(ctx, "nature/sparkle_" + (Math.floor(time * 6) % 4), s.tx * T + 8 - cam.x, s.ty * T + 12 - cam.y);
      }
    });
    var objs = world.visibleObjects(cam), sortables = [], tops = [];
    // shadows of the things that come and go (forage, decorations, the December tree); the rest are baked into the ground
    if (world.drawShadows) world.drawShadows(ctx, objs, cam);
    // and of the butterflies: on the grass, under everything that stands on it
    if (live) drawLifeShadows(ctx, cam, time, dark);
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
    for (i = 0; i < TB.actors.length; i++) {
      var a = TB.actors[i];
      if (a.hidden) continue;
      sortables.push({ y: a.y, a: a });
      // what they were brought, out beside them (keepTick)
      if (a.keepOut && D.keeps[a.id]) {
        var kp = keepPlace(a, D.keeps[a.id]), kk = D.itemIcon(D.keeps[a.id].item);
        if (TB.has(kk)) sortables.push({ y: kp[2], bramble: kk, x: kp[0], yy: kp[1], shade: D.keeps[a.id].style !== "under" });
      }
    }
    // the gatehouse front sorts at its foot line: a dog in the passage goes under it, a dog south of the door over it
    var gate = play.gate;
    if (gate && gate.x + 24 > cam.x && gate.x - 24 < cam.x + view.w && gate.y >= cam.y && gate.y - 64 < cam.y + view.h) sortables.push({ y: gate.y + 1, gate: gate });
    // the bramble at the forest's edge: the bush behind whoever is in it, and its thorny front over them
    // (only the bush, with its hollow, once Noodle is out)
    var br = play.bramble;
    if (br && TB.has("nature/bramble") && br.x > cam.x - 24 && br.x < cam.x + view.w + 24 && br.y > cam.y - 8 && br.y < cam.y + view.h + 30) {
      var caught = play.dogs[BRAMBLE.id] && play.dogs[BRAMBLE.id].tangled;
      sortables.push({ y: br.y - 2, bramble: "nature/bramble", x: br.x, yy: br.y + 3 });
      if (caught) sortables.push({ y: br.y + 2, bramble: "nature/bramble_front", x: br.x, yy: br.y + 3 });
    }
    // the birds on the parapet and the marmots of the pass stand on the ground like everybody else
    if (live) lifeSort(sortables, pl, time, dark);
    sortables.sort(function (m, n) { return m.y - n.y; });
    for (i = 0; i < sortables.length; i++) {
      var q = sortables[i];
      if (q.a) q.a.draw(ctx, cam);
      else if (q.gate) TB.spr(ctx, play.sunset ? "gatefront/low" : "gatefront/front", q.gate.x - cam.x, q.gate.y - cam.y);
      else if (q.bramble) {
        if (q.shade) { ctx.fillStyle = "rgba(28,20,32,0.22)"; ctx.fillRect(Math.round(q.x - cam.x) - 5, Math.round(q.y - cam.y) + 1, 10, 2); }
        TB.spr(ctx, q.bramble, q.x - cam.x, q.yy - cam.y);
      }
      else if (q.life) drawCritter(ctx, q, cam, time);
      else if (q.crop) {
        TB.spr(ctx, q.crop.crop.sprite + q.crop.stage, q.p.tx * T + 8 - cam.x, q.p.ty * T + 14 - cam.y);
        if (q.crop.ready && Math.floor(time * 2) % 2 === 0) TB.spr(ctx, "nature/sparkle_" + (Math.floor(time * 6) % 4), q.p.tx * T + 8 - cam.x, q.p.ty * T + 4 - cam.y);
      } else {
        var ob = q.o, key = world.objKey(ob, time);
        if (ob.id === "lantern" && dark > 0.35) key = "structures/lantern_on";
        TB.spr(ctx, key, ob.x - cam.x, ob.y - cam.y);
        // lamplight in the windows after dark: an overlay of just the panes, laid over the building
        if (ob.lit && dark > ob.litAt) TB.spr(ctx, ob.lit, ob.x - cam.x, ob.y - cam.y);
      }
    }
    for (i = 0; i < tops.length; i++) TB.spr(ctx, world.objKey(tops[i], time), tops[i].x - cam.x, tops[i].y - cam.y);

    // prompt marker over the thing you would use
    if (play.target && !input.touch) {
      var tg = play.target;
      TB.spr(ctx, "ui/more_" + (Math.floor(time * 3) % 2), tg.x - cam.x - 4, tg.y - cam.y - 8 + Math.round(Math.sin(time * 5)), { tl: true });
    }

    // butterflies, chimney smoke, a bird on the wing
    if (live) drawLifeAir(ctx, cam, time, dark);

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
    // fireflies come after the dark is laid on, so they shine through it
    if (live && dark > 0.55) drawFireflies(ctx, cam, time, dark);

    drawFright(ctx);
    if (play.fade > 0) { ctx.fillStyle = "rgba(20,14,24," + play.fade + ")"; ctx.fillRect(0, 0, view.w, view.h); }
    if (!play.cutscene || ui.busy()) drawHud(ctx);
    void st;
  };

  function drawFx(ctx, f, cam) {
    var x = Math.round(f.x - cam.x), y = Math.round(f.y - cam.y), k = f.t / f.life;
    if (f.kind === "text") TB.text(ctx, f.text, x, y, { align: "center", color: f.color, shadow: TB.COL.plum, alpha: k > 0.7 ? (1 - k) / 0.3 : 1 });
    // a puff of dust swells and comes apart as it goes (dust_0, 1, 2); everything else keeps its one sprite
    else if (f.kind === "spr") spr2(ctx, f.key === DUST[0] ? DUST[k < 0.3 ? 0 : k < 0.62 ? 1 : 2] : f.key, x, y, k > 0.6 ? (1 - k) / 0.4 : 1, false);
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
    var pl = TB.player, pack = TB.debugUnlock ? 99 : TB.packSize();
    g.globalAlpha = 0.55;
    g.drawImage(glowCanvas, pl.x - cam.x - 34, pl.y - cam.y - 44, 68, 68);
    for (var i = 0; i < world.lights.length; i++) {
      var l = world.lights[i], x = l.x - cam.x, y = l.y - cam.y;
      if (x < -60 || y < -60 || x > view.w + 60 || y > view.h + 60) continue;
      // a light in a place still under the mist stays dark: it would cut a bright round hole in the mist.
      // (A window is placed by where its light falls; a lantern or a fire by the tile it stands on: its light sits a tile higher.)
      if (l.need === undefined) l.need = (l.steady || !l.obj ? world.zoneAtPx(l.x, l.y) : world.zoneAt(l.obj.tx, l.obj.ty)).need || 0;
      if (l.need > pack) continue;
      // a window throws its light only once that house has lit its lamps (world.js finish(): litAt)
      if (l.obj && l.obj.litAt && dark <= l.obj.litAt) continue;
      // lanterns and fires flicker and cut right through the dark (0.9); `a` is a softer light, `steady` a still one
      var r = l.steady ? l.r : l.r * (1 + Math.sin(play.time * 3 + i) * 0.04);
      g.globalAlpha = l.a || 0.9;
      g.drawImage(glowCanvas, x - r, y - r, r * 2, r * 2);
    }
    g.globalAlpha = 1;
    ctx.drawImage(lightCanvas, 0, 0);
    // warm the lit spots a touch: a soft disc of the light's own colour (it was a square, which showed)
    ctx.globalCompositeOperation = "lighter";
    for (i = 0; i < world.lights.length; i++) {
      var l2 = world.lights[i], x2 = l2.x - cam.x, y2 = l2.y - cam.y, r2 = l2.r * 0.8;
      if (x2 < -60 || y2 < -60 || x2 > view.w + 60 || y2 > view.h + 60) continue;
      if (l2.need > pack) continue;   // (worked out in the loop above)
      if (l2.obj && l2.obj.litAt && dark <= l2.obj.litAt) continue;
      ctx.globalAlpha = 0.14 * dark * ((l2.a || 0.9) / 0.9);
      ctx.drawImage(tintGlow(l2.color), Math.round(x2 - r2), Math.round(y2 - r2), Math.round(r2 * 2), Math.round(r2 * 2));
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";
  }

  // the round glow in one colour, made once per colour
  var tints = {};
  function tintGlow(color) {
    var c = tints[color], g;
    if (c) return c;
    if (!glowCanvas) makeGlow();
    c = tints[color] = document.createElement("canvas");
    c.width = c.height = 64;
    g = c.getContext("2d");
    g.drawImage(glowCanvas, 0, 0);
    g.globalCompositeOperation = "source-in";
    g.fillStyle = color; g.fillRect(0, 0, 64, 64);
    return c;
  }

  // ---------------------------------------------------------------- ambient life
  // Butterflies over the meadow by day, fireflies after dark, two birds on the parapet, marmots among the rocks
  // of the pass, smoke from Granny's chimney, paw prints in snow and sand. All of it is for show: nothing here is
  // solid, nothing is saved, and nothing is made while the game runs. The lists are built once by world.js
  // (placeLife), each thing moves as a function of the clock, and the option object below is reused.
  var SO = { alpha: 1, flip: false };
  function spr2(ctx, key, x, y, alpha, flip) { SO.alpha = alpha; SO.flip = flip; TB.spr(ctx, key, x, y, SO); }
  var DUST = ["nature/dust_0", "nature/dust_1", "nature/dust_2"];
  var SMOKE = ["structures/smoke_0", "structures/smoke_1", "structures/smoke_2"];
  var BFLY = [["nature/butterfly_0", "nature/butterfly_1"], ["nature/butterfly_w_0", "nature/butterfly_w_1"], ["nature/butterfly_b_0", "nature/butterfly_b_1"]];
  var PAW_SAND = ["nature/paw_sand_up", "nature/paw_sand_down", "nature/paw_sand_side"];
  var PAW_SNOW = ["nature/paw_snow_up", "nature/paw_snow_down", "nature/paw_snow_side"];
  var lifeOk = null, lifePack = 0, lifePackT = -9;
  function lifeReady(time) {
    if (!world.life) return false;
    if (!lifeOk) {
      lifeOk = { bfly: TB.has(BFLY[2][1]), bird: TB.has("nature/bird_sit_1"), marmot: TB.has("nature/marmot_1"), burrow: TB.has("nature/burrow_lip"), smoke: TB.has(SMOKE[2]), fly: TB.has("nature/firefly"), paw: TB.has(PAW_SNOW[2]) };
    }
    // which zones are still under the mist depends on how many are home: counted once a second, not per critter
    if (time < lifePackT || time - lifePackT > 1) { lifePackT = time; lifePack = TB.debugUnlock ? 99 : TB.packSize(); }
    return true;
  }

  // paw prints: a ring of 28, written as the player walks on snow or sand
  var PAWS = [], pawN = 0, pawX = 0, pawY = 0, pawSide = 1, pawT = 0;
  (function () { for (var n = 0; n < 28; n++) PAWS.push({ x: 0, y: 0, t: -99, key: PAW_SAND[0], flip: false, life: 1 }); })();
  function stampPaws(pl, time) {
    var n, dx = pl.x - pawX, dy = pl.y - pawY, d2 = dx * dx + dy * dy;
    if (time < pawT) for (n = 0; n < PAWS.length; n++) PAWS[n].t = -99;   // the valley was entered again: a clean slate
    pawT = time;
    if (d2 < 49) return;
    pawX = pl.x; pawY = pl.y;
    if (d2 > 900) return;   // carried somewhere else (a door, a fade): no print, and no trail across the map
    var t = world.terrainAt(Math.floor(pl.x / T), Math.floor(pl.y / T)), snow = t === world.T.SNOW;
    if (!snow && t !== world.T.SAND) return;
    // not on something flat that lies on the sand or the snow (the beach towel): world.flatBoxes, [{x, y, w, h}] in pixels
    var fb = world.flatBoxes || [];
    for (n = 0; n < fb.length; n++) if (pl.x > fb[n].x - 3 && pl.x < fb[n].x + fb[n].w + 3 && pl.y - 1 > fb[n].y - 3 && pl.y - 1 < fb[n].y + fb[n].h + 3) return;
    var p = PAWS[pawN], wide = Math.abs(dx) > Math.abs(dy), set = snow ? PAW_SNOW : PAW_SAND;
    pawN = (pawN + 1) % PAWS.length; pawSide = -pawSide;
    p.x = pl.x + (wide ? 0 : pawSide * 2); p.y = pl.y - 1 + (wide ? pawSide : 0);
    p.key = wide ? set[2] : dy < 0 ? set[0] : set[1]; p.flip = wide && dx < 0;
    p.t = time; p.life = snow ? 10 : 6;
  }
  function drawPaws(ctx, cam, time) {
    for (var n = 0; n < PAWS.length; n++) {
      var p = PAWS[n], age = time - p.t;
      if (age < 0 || age >= p.life) continue;
      spr2(ctx, p.key, p.x - cam.x, p.y - cam.y, 0.8 * (1 - age / p.life), p.flip);
    }
  }

  // A bird sits on the parapet, looks about, pecks. Come close and it is off over the wall; it comes back when you
  // have gone. At night it is away at roost.
  function birdTick(b, pl, time, dark) {
    var d = TB.dist(pl.x, pl.y, b.hx, b.hy + 2);
    if (time < b.t) { b.state = dark > 0.5 ? "away" : "sit"; b.t = time; }   // a new visit to the valley
    if (b.state === "sit") {
      if (d < 30 || dark > 0.7) { b.state = "off"; b.t = time; b.dir = pl.x < b.hx ? 1 : -1; }
    } else if (b.state === "off") {
      if (time - b.t > 1.4) { b.state = "away"; b.t = time; }
    } else if (b.state === "away") {
      if (time - b.t > 9 + b.ph * 2 && d > 70 && dark < 0.5) { b.state = "back"; b.t = time; }
    } else if (time - b.t > 1.2) { b.state = "sit"; b.t = time; }
  }
  // A marmot stands up in the mouth of its burrow, beside its rock. A dog within three tiles and it drops
  // down the hole (m.sink: how many pixels of it are under, 0 to 16), and stays down a while. When the coast
  // is clear it puts its head out first, has a look, and only then stands up again.
  var MARMOT_PEEK = 8;
  function marmotTick(m, pl, time, dark) {
    if (time < m.seen) { m.hideT = 0; m.sink = 0; }
    var dt = TB.clamp(time - (m.seen || time), 0, 0.1);
    m.seen = time;
    var was = m.sink || 0;
    if (TB.dist(pl.x, pl.y, m.x, m.y) < 46) m.hideT = time + 3 + m.ph * 0.5;
    if (time <= m.hideT || dark >= 0.6) m.sink = Math.min(16, was + dt * 70);              // down, quick
    else {
      var to = time < m.hideT + 1.3 ? MARMOT_PEEK : 0;                                      // a look round, then up
      m.sink = was > to ? Math.max(to, was - dt * 26) : Math.min(to, was + dt * 26);
    }
    // gone under this moment: a little snow is kicked up where it went
    if (was < 15 && m.sink >= 15 && dt > 0 && play.fx) play.fx.push({ kind: "spr", key: DUST[0], x: m.x, y: m.y - 2, vx: 0, vy: -6, g: 0, life: 0.4, t: 0 });
    m.up = m.sink < 15 && m.need <= lifePack;
  }
  function lifeSort(list, pl, time, dark) {
    var L = world.life, n;
    for (n = 0; n < L.birds.length; n++) { birdTick(L.birds[n], pl, time, dark); if (lifeOk.bird && L.birds[n].state === "sit") list.push(L.birds[n].item); }
    for (n = 0; n < L.marmots.length; n++) { marmotTick(L.marmots[n], pl, time, dark); if (lifeOk.marmot && L.marmots[n].up) list.push(L.marmots[n].item); }
  }
  function drawCritter(ctx, q, cam, time) {
    var c = q.life;
    if (q.bird) spr2(ctx, (time * 0.9 + c.ph) % 5 < 0.35 ? "nature/bird_sit_1" : "nature/bird_sit_0", c.hx - cam.x, c.hy - cam.y, 1, Math.sin(time * 0.23 + c.ph * 2) > 0);
    else {
      // the marmot stands in its burrow: whatever of it is below the mouth is not drawn, and the near lip
      // of the hole goes over its feet
      var f = TB.frame(c.sink > 0.5 || Math.sin(time * 0.8 + c.ph) > 0.75 ? "nature/marmot_1" : "nature/marmot_0");
      var sink = Math.round(c.sink || 0), hh = f ? f.h - 1 - sink : 0, mx = Math.round(c.x - cam.x), my = Math.round(c.y - cam.y);
      if (!lifeOk.burrow) { hh = sink ? 0 : f.h; }   // (no burrow art: as before, there or not there)
      if (f && hh > 0) ctx.drawImage(f.img, f.x, f.y, f.w, hh, mx - f.ax, my - f.ay + sink, f.w, hh);
      if (lifeOk.burrow) TB.spr(ctx, "nature/burrow_lip", mx, my + 1);
    }
  }
  // a butterfly's shadow on the grass: drawn before whatever stands on the grass, so it never lies across
  // a tree, a dog or the yak (the same gates and the same wander as the butterfly itself, in drawLifeAir)
  function drawLifeShadows(ctx, cam, time, dark) {
    var L = world.life, n, b, t, x, y;
    if (!lifeOk.bfly || dark >= 0.55) return;
    ctx.fillStyle = "rgba(28,20,32,0.2)";
    for (n = 0; n < L.butterflies.length; n++) {
      b = L.butterflies[n];
      if (b.need > lifePack || dark > 0.25 + b.shy) continue;
      t = time * b.sp + b.ph;
      x = b.x + Math.sin(t * 0.37) * 26 + Math.sin(t * 1.31) * 7 - cam.x;
      y = b.y + Math.sin(t * 0.29 + 1.7) * 13 + Math.sin(t * 1.87) * 4 - cam.y;
      if (x < -8 || y < -8 || x > view.w + 8 || y > view.h + 16) continue;
      ctx.fillRect(Math.round(x) - 1, Math.round(y) + 1, 3, 1);
    }
  }
  function drawLifeAir(ctx, cam, time, dark) {
    var L = world.life, n, k, b, s, t, u, p, x, y;
    // butterflies keep each to its own patch of meadow: a slow wander with a quicker wobble on top
    if (lifeOk.bfly && dark < 0.55) {
      for (n = 0; n < L.butterflies.length; n++) {
        b = L.butterflies[n];
        if (b.need > lifePack || dark > 0.25 + b.shy) continue;   // under the mist, or gone in as the light goes
        t = time * b.sp + b.ph;
        x = b.x + Math.sin(t * 0.37) * 26 + Math.sin(t * 1.31) * 7 - cam.x;
        y = b.y + Math.sin(t * 0.29 + 1.7) * 13 + Math.sin(t * 1.87) * 4 - cam.y;
        if (x < -8 || y < -8 || x > view.w + 8 || y > view.h + 16) continue;
        spr2(ctx, BFLY[b.kind][Math.floor(time * 9 + b.ph * 3) & 1], x, y - 7 - Math.sin(t * 3.1) * 2, 1, false);
      }
    }
    // smoke: three puffs in a row, each swelling, thinning and leaning east as it climbs
    if (lifeOk.smoke) {
      for (n = 0; n < L.smoke.length; n++) {
        s = L.smoke[n]; x = s.x - cam.x; y = s.y - cam.y;
        if (x < -20 || y < -4 || x > view.w + 20 || y > view.h + 30) continue;
        for (k = 0; k < 3; k++) {
          p = (time * 0.2 + k / 3 + s.ph) % 1;
          if (s.thin && p > 0.7) continue;
          spr2(ctx, SMOKE[s.thin ? (p < 0.4 ? 0 : 1) : p < 0.3 ? 0 : p < 0.65 ? 1 : 2], x + p * p * 7 + Math.sin(time * 1.1 + k * 2.1) * 1.3, y - p * s.rise,
            (p < 0.12 ? p * 8 : 1 - p) * (s.thin ? 0.5 : 0.85), false);
        }
      }
    }
    // a bird leaving the wall, or coming back to it
    if (lifeOk.bird) {
      for (n = 0; n < L.birds.length; n++) {
        b = L.birds[n];
        if (b.state !== "off" && b.state !== "back") continue;
        u = b.state === "off" ? (time - b.t) / 1.4 : 1 - (time - b.t) / 1.2;
        u = TB.clamp(u, 0, 1);
        spr2(ctx, Math.floor(time * 10) & 1 ? "nature/bird_1" : "nature/bird_0", b.hx + b.dir * u * 72 - cam.x, b.hy - (u * 0.6 + u * u * 0.4) * 66 - cam.y,
          u > 0.75 ? (1 - u) * 4 : 1, (b.state === "off") !== (b.dir > 0));
      }
    }
  }
  function drawFireflies(ctx, cam, time, dark) {
    var L = world.life.fireflies, n, f, t, b, x, y, up = Math.min(1, (dark - 0.55) * 4), halo;
    if (up <= 0 || !lifeOk.fly) return;
    halo = tintGlow("#f4f08a");
    ctx.globalCompositeOperation = "lighter";
    for (n = 0; n < L.length; n++) {
      f = L[n];
      if (f.need > lifePack) continue;
      x = f.x - cam.x; y = f.y - cam.y;
      if (x < -24 || y < -24 || x > view.w + 24 || y > view.h + 40) continue;
      t = time * f.sp + f.ph;
      b = Math.sin(t * 1.3);
      if (b < 0.15) continue;   // dark between blinks
      b = Math.min(1, b * 1.4) * up;
      x += Math.sin(t * 0.31) * 12 + Math.sin(t * 0.83 + f.ph) * 4;
      y += Math.sin(t * 0.41 + 2) * 6 - 9;
      ctx.globalAlpha = 0.45 * b;
      ctx.drawImage(halo, Math.round(x) - 6, Math.round(y) - 7, 13, 13);
      spr2(ctx, "nature/firefly", x, y, b, false);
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

    // the lane to the Far Meadow has its name over it, for anybody near enough to wonder
    var fg = world.farGate, fgx = fg.tx * 16 + 16 - play.cam.x, fgy = fg.ty * 16 + 30 - play.cam.y;
    if (!busy && fgy > -12 && fgy < view.h && fgx > -60 && fgx < view.w + 60) TB.text(ctx, "The Far Meadow", Math.round(fgx), Math.round(Math.max(22, fgy)), { align: "center", color: TB.COL.cream, shadow: TB.COL.plum });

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
      var jx = Math.round(j.sx), jy = Math.round(j.sy), run = !!j.run;
      ctx.fillStyle = "rgba(255,244,220,0.18)"; ctx.fillRect(jx - 12, jy - 12, 24, 24);
      // the rim: push the knob out past it to run. It lights up when you do.
      ctx.fillStyle = run ? "rgba(255,226,140,0.55)" : "rgba(255,244,220,0.16)";
      ctx.fillRect(jx - 20, jy - 20, 40, 1); ctx.fillRect(jx - 20, jy + 19, 40, 1);
      ctx.fillRect(jx - 20, jy - 19, 1, 38); ctx.fillRect(jx + 19, jy - 19, 1, 38);
      // the knob: 12 px out at full walking tilt, creeping on to 16 as the finger nears the rim, 22 and bright when running
      var jl = Math.sqrt(j.x * j.x + j.y * j.y), kr = jl * 12;
      if (run) kr = 22;
      else if (jl >= 0.999) kr = 12 + Math.max(0, Math.min(1, ((j.d || 0) - 22) / 12)) * 4;
      var kx = jl > 0 ? Math.round(jx + (j.x / jl) * kr) : jx, ky = jl > 0 ? Math.round(jy + (j.y / jl) * kr) : jy;
      ctx.fillStyle = run ? "rgba(255,236,170,0.95)" : "rgba(255,244,220,0.5)";
      ctx.fillRect(kx - 4, ky - 4, 8, 8);
      if (run) { ctx.fillStyle = "rgba(255,255,255,0.9)"; ctx.fillRect(kx - 2, ky - 2, 4, 4); }
    }
  }
})();
