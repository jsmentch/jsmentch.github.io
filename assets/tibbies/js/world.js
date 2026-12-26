/* Little Lions: the valley. Terrain, objects, zones, collision, pathfinding, ground rendering.
   The map is built in code from a fixed seed, so it is identical on every visit. */
(function () {
  "use strict";
  var TB = window.TB;
  var T = TB.TILE;
  var W = 96, H = 80;

  var GRASS = 0, MEADOW = 1, DIRT = 2, STONE = 3, COBBLE = 4, SAND = 5, SNOW = 6, WATER = 7, WOOD = 8,
    SOIL = 9, PINE = 10, CLIFF = 11, ICE = 12, WALLFACE = 13, WALLTOP = 14, BRIDGE = 15;

  var world = (TB.world = {
    W: W, H: H, terrain: new Uint8Array(W * H), solid: new Uint8Array(W * H), zone: new Uint8Array(W * H),
    objects: [], acts: [], waterDeco: {}, ground: null, spots: {}, plots: [], wheels: [], lights: [],
    digCandidates: {}, slots: [], reserved: new Uint8Array(W * H),
  });
  world.T = { GRASS: GRASS, MEADOW: MEADOW, DIRT: DIRT, STONE: STONE, COBBLE: COBBLE, SAND: SAND, SNOW: SNOW, WATER: WATER, WOOD: WOOD, SOIL: SOIL, PINE: PINE, CLIFF: CLIFF, ICE: ICE };

  // zone index -> def. Later rects win.
  var ZONES = (world.zones = [
    { id: "village", need: 1, rects: [[36, 26, 68, 46], [22, 26, 35, 31]] },
    { id: "courtyard", need: 0, rects: [[22, 2, 74, 25]] },
    { id: "garden", need: 2, rects: [[30, 27, 43, 31]] },
    { id: "meadow", need: 3, rects: [[3, 32, 35, 62], [3, 26, 21, 31]] },
    { id: "forest", need: 5, rects: [[69, 26, 95, 64]] },
    { id: "lake", need: 7, rects: [[36, 47, 68, 79], [0, 63, 35, 79], [69, 65, 95, 79]] },
    { id: "pass", need: 10, rects: [[75, 0, 95, 25]] },
    { id: "hilltop", need: 14, rects: [[0, 0, 21, 25]] },
  ]);
  world.zoneById = {};
  ZONES.forEach(function (z, i) { z.index = i; world.zoneById[z.id] = z; });

  function idx(x, y) { return y * W + x; }
  function inb(x, y) { return x >= 0 && y >= 0 && x < W && y < H; }
  world.idx = idx;
  world.inb = inb;

  var rnd = TB.rng(20250918);
  var ter = world.terrain, solid = world.solid, reserved = world.reserved;
  // tiles kept clear for one particular thing (a building, a tree, a path, a home spot), as opposed to the
  // wholesale reservation of the terrace and the garden
  var firm = new Uint8Array(W * H);

  function setT(x, y, t) { if (inb(x, y)) ter[idx(x, y)] = t; }
  function getT(x, y) { return inb(x, y) ? ter[idx(x, y)] : GRASS; }
  function fillRect(x0, y0, x1, y1, t) { for (var y = y0; y <= y1; y++) for (var x = x0; x <= x1; x++) setT(x, y, t); }
  function reserve(x0, y0, x1, y1, wholesale) {
    for (var y = y0; y <= y1; y++) for (var x = x0; x <= x1; x++) if (inb(x, y)) { reserved[idx(x, y)] = 1; if (!wholesale) firm[idx(x, y)] = 1; }
  }
  function block(x0, y0, x1, y1) { for (var y = y0; y <= y1; y++) for (var x = x0; x <= x1; x++) if (inb(x, y)) solid[idx(x, y)] = 1; }

  // noisy blob of terrain
  function blob(cx, cy, rx, ry, t, rough, only) {
    for (var y = Math.floor(cy - ry - 2); y <= cy + ry + 2; y++) {
      for (var x = Math.floor(cx - rx - 2); x <= cx + rx + 2; x++) {
        if (!inb(x, y)) continue;
        var dx = (x - cx) / rx, dy = (y - cy) / ry;
        var d = dx * dx + dy * dy;
        var n = (Math.sin(x * 1.7 + y * 0.6) + Math.sin(y * 1.3 - x * 0.4) + Math.sin((x + y) * 0.9)) * (rough || 0.06);
        if (d + n <= 1) {
          if (only && only.indexOf(getT(x, y)) < 0) continue;
          setT(x, y, t);
        }
      }
    }
  }

  // path through a list of points, `w` tiles wide
  function path(points, t, w, only) {
    w = w || 1;
    for (var i = 0; i < points.length - 1; i++) {
      var x0 = points[i][0], y0 = points[i][1], x1 = points[i + 1][0], y1 = points[i + 1][1];
      var steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) * 2 + 1;
      for (var s = 0; s <= steps; s++) {
        var px = Math.round(x0 + ((x1 - x0) * s) / steps), py = Math.round(y0 + ((y1 - y0) * s) / steps);
        for (var oy = 0; oy < w; oy++) for (var ox = 0; ox < w; ox++) {
          var tx = px + ox - Math.floor((w - 1) / 2), ty = py + oy - Math.floor((w - 1) / 2);
          if (!inb(tx, ty)) continue;
          var cur = getT(tx, ty);
          if (only ? only.indexOf(cur) >= 0 : (cur !== WATER && cur !== STONE && cur !== COBBLE && cur !== WOOD && cur !== CLIFF && cur !== WALLFACE && cur !== WALLTOP)) setT(tx, ty, t);
          reserved[idx(tx, ty)] = 1; firm[idx(tx, ty)] = 1;
        }
      }
    }
  }

  // ---------------------------------------------------------------- objects
  // layer 0: flat on the ground (drawn before dogs); 1: y-sorted with dogs; 2: always on top
  function obj(key, tx, ty, o) {
    o = o || {};
    var ob = {
      key: key,
      x: tx * T + (o.ox === undefined ? 8 : o.ox),
      y: ty * T + (o.oy === undefined ? 15 : o.oy),
      layer: o.layer === undefined ? 1 : o.layer,
      tx: tx, ty: ty,
    };
    if (o.frames) { ob.frames = o.frames; ob.fps = o.fps || 4; ob.phase = o.phase || 0; }
    if (o.act) { ob.act = o.act; ob.act.obj = ob; ob.act.tx = o.act.tx === undefined ? tx : o.act.tx; ob.act.ty = o.act.ty === undefined ? ty : o.act.ty; world.acts.push(ob.act); }
    if (o.id) ob.id = o.id;
    if (o.sy !== undefined) ob.sy = o.sy; else ob.sy = ob.y;
    if (o.light) world.lights.push({ x: ob.x, y: ob.y - (o.light.h || 20), r: o.light.r || 40, color: o.light.color || "#ffd27a", obj: ob });
    world.objects.push(ob);
    if (o.solid !== false && ob.layer === 1) {
      var sw = o.sw || 1, sh = o.sh || 1;
      var sx0 = tx - Math.floor((sw - 1) / 2);
      if (o.sx0 !== undefined) sx0 = o.sx0;
      block(sx0, ty - sh + 1, sx0 + sw - 1, ty);
    }
    if (o.reserve !== false) reserve(tx - (o.rw || 0), ty - (o.rh || 0), tx + (o.rw || 0), ty);
    return ob;
  }
  world.addObject = obj;

  function free(x, y) { return inb(x, y) && !solid[idx(x, y)] && !reserved[idx(x, y)]; }
  // the same question on the terrace and in the garden, which are reserved wholesale: not kept for a
  // particular thing, and not tucked behind one
  function clearGround(x, y) { return inb(x, y) && inb(x, y + 1) && !solid[idx(x, y)] && !firm[idx(x, y)] && !solid[idx(x, y + 1)]; }

  // ---------------------------------------------------------------- build
  world.build = function () {
    var x, y, i;
    // ---- base terrain
    fillRect(0, 0, W - 1, H - 1, GRASS);

    // meadow patches
    blob(16, 44, 13, 10, MEADOW, 0.12);
    blob(24, 56, 8, 5, MEADOW, 0.12);
    blob(8, 34, 5, 4, MEADOW, 0.1);
    blob(52, 44, 5, 3, MEADOW, 0.1);
    blob(40, 9, 3, 2, MEADOW, 0.1);
    blob(60, 8, 4, 2, MEADOW, 0.1);

    // pine forest floor
    blob(88, 44, 9, 20, PINE, 0.1);
    blob(74, 46, 3, 8, PINE, 0.1);
    blob(84, 30, 9, 4, PINE, 0.1);

    // snow: the pass, and a cap on the hilltop
    blob(86, 8, 13, 13, SNOW, 0.08);
    fillRect(75, 0, 95, 6, SNOW);
    blob(88, 20, 9, 5, SNOW, 0.1);
    blob(10, 3, 9, 4, SNOW, 0.1);
    blob(84, 9, 3, 2, ICE, 0.05, [SNOW]);

    // lake, beach, river
    blob(50, 52, 12, 4, SAND, 0.08);
    blob(50, 65, 15, 8, WATER, 0.05);
    blob(44, 55.5, 7, 1.6, SAND, 0.05, [GRASS, MEADOW]);
    path([[78, 28], [78, 44], [77, 56], [72, 61], [65, 64]], WATER, 2, [GRASS, MEADOW, PINE, SAND]);
    blob(78, 28, 2.2, 1.6, WATER, 0.04);
    blob(90, 58, 3, 2, WATER, 0.04); // forest pond

    // ---- the monastery terrace
    fillRect(34, 13, 62, 21, STONE);
    fillRect(32, 22, 64, 22, WALLTOP);
    fillRect(32, 23, 64, 25, WALLFACE);
    fillRect(22, 23, 31, 25, CLIFF);
    fillRect(65, 23, 74, 25, CLIFF);
    // hilltop and pass sit on low cliffs with a gap for the trail
    fillRect(0, 24, 9, 25, CLIFF); fillRect(15, 24, 21, 25, CLIFF);
    fillRect(75, 24, 83, 25, CLIFF); fillRect(89, 24, 95, 25, CLIFF);
    reserve(22, 2, 74, 25, true);
    for (y = 0; y < H; y++) for (x = 0; x < W; x++) {
      var t0 = getT(x, y);
      if (t0 === WATER || t0 === CLIFF || t0 === WALLFACE) solid[idx(x, y)] = 1;
    }
    // the gate: a stair through the wall
    for (y = 22; y <= 25; y++) solid[idx(48, y)] = 0;

    // ---- paths
    path([[48, 26], [48, 33]], DIRT, 2);
    path([[48, 40], [48, 50]], DIRT, 2);
    path([[40, 36], [26, 38], [12, 40], [12, 26], [12, 15]], DIRT, 2);
    path([[56, 36], [76, 36]], DIRT, 2);
    path([[80, 36], [86, 36], [86, 26], [86, 20], [84, 12]], DIRT, 2);
    path([[86, 36], [86, 50]], DIRT, 1);
    path([[47, 29], [32, 29], [28, 27]], DIRT, 1);
    path([[56, 34], [58, 34]], DIRT, 1);
    path([[63, 40], [63, 42]], DIRT, 1);
    // bridge over the river
    for (x = 77; x <= 79; x++) for (y = 36; y <= 37; y++) {
      if (getT(x, y) === WATER) { setT(x, y, BRIDGE); solid[idx(x, y)] = 0; reserved[idx(x, y)] = 1; firm[idx(x, y)] = 1; }
    }

    // ---- village
    fillRect(41, 33, 55, 40, COBBLE);
    reserve(40, 32, 56, 41);
    fillRect(58, 34, 67, 39, WOOD);
    reserve(57, 33, 68, 40);

    // ---- garden
    world.plots = [];
    for (y = 28; y <= 30; y += 2) for (x = 33; x <= 38; x++) {
      setT(x, y, SOIL);
      world.plots.push({ tx: x, ty: y, i: world.plots.length });
    }
    reserve(30, 27, 42, 31, true);

    // ---- structures
    obj("structures/temple", 48, 12, { sw: 7, sh: 3, rw: 4, rh: 6, act: { type: "temple", tx: 48, ty: 13 } });
    // lookout slots along the walkway: François first, then alternating sides
    world.slots = [];
    for (i = 0; i < 14; i++) {
      world.slots.push({ tx: 46 - i, ty: 22 });
      world.slots.push({ tx: 50 + i, ty: 22 });
    }
    obj("structures/gate", 48, 25, { layer: 0, solid: false, oy: 15 });
    // lion banners on the wall
    [36, 42, 54, 60].forEach(function (bx) { obj("structures/banner_lion", bx, 24, { layer: 0, oy: 15, solid: false }); });
    // prayer wheels along the north side of the courtyard
    world.wheels = [];
    [36, 38, 40, 56, 58, 60].forEach(function (wx, n) {
      var wob = obj("structures/prayer_wheel_0", wx, 13, {
        frames: ["structures/prayer_wheel_0", "structures/prayer_wheel_1", "structures/prayer_wheel_2", "structures/prayer_wheel_3"], fps: 0,
        act: { type: "wheel", id: "w" + n, ty: 14 },
      });
      world.wheels.push(wob);
    });
    obj("structures/lantern_off", 34, 14, { id: "lantern", light: { r: 44 } });
    obj("structures/lantern_off", 62, 14, { id: "lantern", light: { r: 44 } });
    obj("structures/lantern_off", 46, 21, { id: "lantern", light: { r: 40 } });
    obj("structures/lantern_off", 50, 21, { id: "lantern", light: { r: 40 } });
    obj("structures/flagpole", 33, 21, {});
    obj("structures/flagpole", 63, 21, {});
    obj("structures/flags_0", 42, 14, { layer: 2, oy: -20, solid: false, frames: ["structures/flags_0", "structures/flags_1"], fps: 3 });
    obj("structures/flags_0", 54, 14, { layer: 2, oy: -20, solid: false, frames: ["structures/flags_0", "structures/flags_1"], fps: 3, phase: 1 });
    obj("structures/brazier_0", 44, 13, { frames: ["structures/brazier_0", "structures/brazier_1"], fps: 6, light: { r: 36, color: "#ffb060", h: 14 } });
    obj("structures/brazier_0", 52, 13, { frames: ["structures/brazier_0", "structures/brazier_1"], fps: 6, light: { r: 36, color: "#ffb060", h: 14 } });
    obj("structures/dog_bed", 37, 19, { solid: false, layer: 0, oy: 12, act: { type: "bed" }, id: "bed" });
    obj("structures/radio", 60, 19, { act: { type: "radio" } });
    obj("structures/signpost", 50, 20, { act: { type: "sign", id: "courtyard" } });
    obj("structures/stupa", 12, 12, { sw: 2, sh: 1, sx0: 11, ox: 0, rw: 2, rh: 3, act: { type: "stupa", tx: 12, ty: 13 } });
    obj("structures/prayer_wheel_0", 15, 13, { frames: ["structures/prayer_wheel_0", "structures/prayer_wheel_1", "structures/prayer_wheel_2", "structures/prayer_wheel_3"], fps: 0, act: { type: "wheel", id: "wh", ty: 14 } });
    obj("structures/flagpole", 9, 12, {});
    obj("structures/flags_0", 12, 8, { layer: 2, oy: 0, solid: false, frames: ["structures/flags_0", "structures/flags_1"], fps: 3 });
    obj("structures/signpost", 14, 23, { act: { type: "sign", id: "hilltop" } });
    obj("structures/bench", 8, 15, { sw: 2, sx0: 7, ox: 0 });

    // cave mouth in the cliff, west of the wall
    obj("structures/cave_entrance", 28, 25, { layer: 0, solid: false, rw: 2, rh: 3, act: { type: "cave", tx: 28, ty: 26 } });
    obj("structures/signpost", 30, 26, { act: { type: "sign", id: "caves" } });
    obj("structures/lantern_off", 26, 26, { id: "lantern", light: { r: 36 } });

    // village
    obj("structures/house_0", 45, 31, { ox: 0, sw: 4, sh: 3, sx0: 43, rw: 3, rh: 4 });
    obj("structures/house_1", 37, 38, { ox: 0, sw: 4, sh: 3, sx0: 35, rw: 3, rh: 4 });
    obj("structures/house_2", 54, 31, { ox: 0, sw: 4, sh: 3, sx0: 52, rw: 3, rh: 4 });
    obj("structures/house_0", 53, 46, { ox: 0, sw: 4, sh: 3, sx0: 51, rw: 3, rh: 4 });
    obj("structures/cafe", 62, 33, { sw: 5, sh: 3, rw: 3, rh: 5 });
    obj("structures/well", 48, 37, { ox: 0, sw: 2, sx0: 47, act: { type: "well", ty: 38 } });
    obj("structures/noticeboard", 45, 34, { ox: 0, sw: 2, sx0: 44, act: { type: "notice", ty: 35 } });
    obj("structures/stall", 42, 40, { sw: 3, sh: 2, rw: 2, rh: 3 });
    obj("structures/signpost", 50, 33, { act: { type: "sign", id: "village" } });
    obj("structures/lantern_off", 41, 36, { id: "lantern", light: { r: 44 } });
    obj("structures/lantern_off", 55, 39, { id: "lantern", light: { r: 44 } });
    obj("structures/lantern_off", 47, 30, { id: "lantern", light: { r: 40 } });
    obj("structures/crate", 39, 41, {}); obj("structures/barrel", 45, 41, {});
    obj("structures/mailbox", 42, 32, {});
    obj("structures/bench", 52, 40, { sw: 2, sx0: 51, ox: 0 });
    obj("structures/flowerpot_0", 47, 32, {}); obj("structures/flowerpot_1", 56, 32, {});
    // café terrace
    obj("structures/table_umbrella", 60, 36, { ox: 0, sw: 1, sx0: 59, act: { type: "table" } });
    obj("structures/table_umbrella", 64, 36, { ox: 0, sw: 1, sx0: 63, act: { type: "table" } });
    obj("structures/table_umbrella", 62, 39, { ox: 0, sw: 1, sx0: 61, act: { type: "table" } });
    obj("structures/stool", 66, 38, { solid: false });
    obj("structures/flowerpot_0", 58, 34, {}); obj("structures/flowerpot_1", 67, 34, {});
    obj("structures/lantern_off", 68, 39, { id: "lantern", light: { r: 44 } });
    reserve(59, 41, 67, 47);
    obj("structures/pingpong_table", 63, 44, { sw: 3, sh: 1, rw: 2, rh: 2, act: { type: "pingpong", tx: 63, ty: 45 } });
    obj("structures/signpost", 57, 41, { act: { type: "sign", id: "lake" } });

    // garden: fence with gaps, scarecrow, baskets
    for (x = 31; x <= 41; x++) {
      if (x !== 36 && x !== 37) obj("structures/fence_h", x, 27, { reserve: false });
      if (x < 34 || x > 39) obj("structures/fence_h", x, 31, { reserve: false });
    }
    obj("structures/scarecrow", 40, 29, {});
    obj("structures/basket_beans", 32, 30, {});
    obj("structures/signpost", 42, 30, { act: { type: "sign", id: "garden" } });
    world.plots.forEach(function (p) {
      p.act = { type: "plot", plot: p, tx: p.tx, ty: p.ty };
      world.acts.push(p.act);
    });

    // meadow
    obj("structures/signpost", 34, 37, { act: { type: "sign", id: "meadow" } });
    obj("nature/yak_0", 18, 46, { frames: ["nature/yak_0", "nature/yak_1"], fps: 1, sw: 2, sx0: 17, act: { type: "yak" } });
    obj("nature/yak_0", 7, 53, { frames: ["nature/yak_0", "nature/yak_1"], fps: 1, phase: 1, sw: 2, sx0: 6, act: { type: "yak" } });
    obj("nature/boulder", 22, 50, { ox: 0, sw: 2, sx0: 21 });
    obj("structures/bench", 28, 44, { sw: 2, sx0: 27, ox: 0 });

    // lake and beach
    obj("structures/towel_striped", 45, 53, { layer: 0, ox: 0, solid: false, act: { type: "towel" } });
    obj("structures/table_umbrella", 54, 52, { ox: 0, sw: 1, sx0: 53 });
    [[40, 57], [58, 57], [36, 62], [64, 60], [38, 70], [62, 70], [50, 74]].forEach(function (p) {
      if (getT(p[0], p[1]) !== WATER) obj("nature/reeds_0", p[0], p[1], { frames: ["nature/reeds_0", "nature/reeds_1"], fps: 2, solid: false });
    });
    [[46, 62], [54, 66], [50, 69], [43, 67], [58, 63]].forEach(function (p, n) {
      // not baked into the ground: the animated water is drawn over that every frame
      if (getT(p[0], p[1]) === WATER) obj(n % 2 ? "nature/lilypad_flower" : "nature/lilypad", p[0], p[1], { layer: 0, solid: false, reserve: false }).dynamic = true;
    });

    // forest
    obj("structures/signpost", 80, 35, { act: { type: "sign", id: "forest" } });
    obj("structures/tent", 88, 49, { ox: 0, sw: 2, sx0: 87, rw: 2, rh: 2 });
    obj("structures/campfire_0", 85, 51, { frames: ["structures/campfire_0", "structures/campfire_1", "structures/campfire_2"], fps: 6, light: { r: 48, color: "#ffb060", h: 8 }, act: { type: "campfire" } });
    obj("nature/log", 83, 52, { ox: 0, sw: 2, sx0: 82 });

    // pass
    obj("structures/signpost", 88, 23, { act: { type: "sign", id: "pass" } });
    obj("structures/snow_tibbie", 82, 14, { act: { type: "snowtibbie" } });
    obj("structures/stupa", 90, 6, { sw: 2, sh: 1, sx0: 89, ox: 0, rw: 2, rh: 3 });
    obj("structures/flags_0", 87, 10, { layer: 2, oy: 0, solid: false, frames: ["structures/flags_0", "structures/flags_1"], fps: 3 });

    // ---- homes for dogs and people (tile coords). Order within a zone = roster order.
    world.spots = {
      player: { tx: 48, ty: 18 },
      francois: { wall: { tx: 46, ty: 22 }, cafe: { tx: 61, ty: 37 }, pingpong: { tx: 63, ty: 43 } },
      monk: { tx: 41, ty: 16 }, cook: { tx: 63, ty: 34 }, trader: { tx: 42, ty: 41 }, gardener: { tx: 31, ty: 29 },
      kid: { tx: 50, ty: 38 }, granny: { tx: 38, ty: 39 },
      // the big dogs sit across two tiles: tx is the left one
      gonpo: { tx: 45, ty: 26 }, braxton: { tx: 24, ty: 26 },
      courtyard: [{ tx: 39, ty: 18 }, { tx: 57, ty: 16 }],
      village: [{ tx: 45, ty: 38 }, { tx: 53, ty: 37 }, { tx: 65, ty: 38 }],
      garden: [{ tx: 42, ty: 28 }],
      meadow: [{ tx: 22, ty: 41 }, { tx: 10, ty: 48 }, { tx: 26, ty: 55 }],
      forest: [{ tx: 83, ty: 38 }, { tx: 86, ty: 52 }, { tx: 73, ty: 50 }],
      lake: [{ tx: 47, ty: 53 }, { tx: 57, ty: 54 }, { tx: 31, ty: 66 }],
      pass: [{ tx: 81, ty: 16 }, { tx: 88, ty: 9 }, { tx: 91, ty: 20 }],
      hilltop: [{ tx: 13, ty: 14 }],
      caves: [{ tx: 30, ty: 27 }],
    };
    Object.keys(world.spots).forEach(function (k) {
      var s = world.spots[k];
      (Array.isArray(s) ? s : s.tx !== undefined ? [s] : Object.keys(s).map(function (q) { return s[q]; })).forEach(function (p) {
        reserve(p.tx - 1, p.ty - 1, p.tx + 1, p.ty + 1);
        for (var yy = p.ty - 1; yy <= p.ty + 1; yy++) for (var xx = p.tx - 1; xx <= p.tx + 1; xx++) {
          var tt = getT(xx, yy);
          if (inb(xx, yy) && tt !== WATER && tt !== CLIFF && tt !== WALLFACE) { /* keep clear */ }
        }
      });
    });

    // ---- zones
    world.zone.fill(0);
    ZONES.forEach(function (z, zi) {
      z.rects.forEach(function (r) {
        for (var yy = r[1]; yy <= r[3]; yy++) for (var xx = r[0]; xx <= r[2]; xx++) if (inb(xx, yy)) world.zone[idx(xx, yy)] = zi;
      });
    });

    // ---- scatter nature
    scatter();

    // edge of the world
    for (y = 0; y < H; y++) for (x = 0; x < W; x++) if (x < 1 || y < 1 || x > W - 2 || y > H - 2) solid[idx(x, y)] = 1;
    // nothing may be placed in, or path-searched towards, a pocket nobody can walk into
    sealPockets();

    // ---- forage nodes and dig candidates
    placeForage();
    collectDigCandidates();

    world.objects.sort(function (a, b) { return a.sy - b.sy; });
  };

  // Tiles that cannot be walked to from the courtyard (closed in by trees, fences, signs) become solid, so a
  // tap beside one never sends the path search across the whole map. Uses no random numbers.
  function sealPockets() {
    var seen = new Uint8Array(W * H), stack = [idx(world.spots.player.tx, world.spots.player.ty)], c, cx, cy, ox, oy, ni;
    seen[stack[0]] = 1;
    while (stack.length) {
      c = stack.pop(); cx = c % W; cy = (c - cx) / W;
      for (oy = -1; oy <= 1; oy++) for (ox = -1; ox <= 1; ox++) {
        if ((!ox && !oy) || !inb(cx + ox, cy + oy)) continue;
        ni = idx(cx + ox, cy + oy);
        if (seen[ni] || solid[ni]) continue;
        if (ox && oy && (solid[idx(cx + ox, cy)] || solid[idx(cx, cy + oy)])) continue; // no corner cutting, as in findPath
        seen[ni] = 1; stack.push(ni);
      }
    }
    for (c = 0; c < W * H; c++) if (!seen[c]) solid[c] = 1;
  }

  function zoneIdAt(x, y) { return ZONES[world.zone[idx(TB.clamp(x, 0, W - 1), TB.clamp(y, 0, H - 1))]].id; }

  function scatter() {
    var x, y;
    // rings of trees close the map and the terrace sides
    function tryTree(tx, ty, force) {
      if (!inb(tx, ty) || solid[idx(tx, ty)]) return false;
      if (!force && reserved[idx(tx, ty)]) return false;
      var t = getT(tx, ty);
      if (t !== GRASS && t !== MEADOW && t !== PINE && t !== SNOW) return false;
      var key;
      if (t === SNOW) key = "nature/snow_pine";
      else if (t === PINE) key = rnd.chance(0.5) ? "nature/pine_0" : "nature/pine_1";
      else {
        var z = zoneIdAt(tx, ty);
        if (z === "forest" || z === "pass" || z === "hilltop") key = rnd.chance(0.7) ? "nature/pine_0" : "nature/pine_1";
        else if (z === "meadow") key = rnd.chance(0.25) ? "nature/tree_blossom" : rnd.chance(0.5) ? "nature/tree_0" : "nature/tree_1";
        else key = rnd.chance(0.12) ? "nature/tree_blossom" : rnd.chance(0.5) ? "nature/tree_0" : rnd.chance(0.5) ? "nature/tree_1" : "nature/pine_0";
      }
      obj(key, tx, ty, { ox: 8 + rnd.int(3) - 1, rw: 0 });
      reserve(tx - 1, ty - 1, tx + 1, ty);
      return true;
    }
    // map border: two rows of trees
    for (x = 0; x < W; x += 1) {
      if (rnd.chance(0.75)) tryTree(x, 1, true);
      if (rnd.chance(0.55)) tryTree(x, 2, true);
      if (rnd.chance(0.75)) tryTree(x, H - 2, true);
      if (rnd.chance(0.55)) tryTree(x, H - 3, true);
    }
    for (y = 3; y < H - 3; y += 1) {
      if (rnd.chance(0.75)) tryTree(1, y, true);
      if (rnd.chance(0.5)) tryTree(2, y, true);
      if (rnd.chance(0.75)) tryTree(W - 2, y, true);
      if (rnd.chance(0.5)) tryTree(W - 3, y, true);
    }
    // sides and back of the terrace
    for (y = 3; y <= 22; y++) {
      [22, 23, 24, 25, 71, 72, 73, 74].forEach(function (cx) { if (rnd.chance(0.7)) tryTree(cx, y, true); });
    }
    for (x = 26; x <= 70; x++) { if (rnd.chance(0.7)) tryTree(x, 3, true); if (rnd.chance(0.5) && (x < 43 || x > 53)) tryTree(x, 4, true); }
    [[28, 8], [30, 16], [29, 20], [67, 9], [68, 17], [66, 20], [31, 11], [65, 13]].forEach(function (p) { tryTree(p[0], p[1], true); });
    // make sure the side rows really block
    for (y = 3; y <= 22; y++) { solid[idx(22, y)] = 1; solid[idx(74, y)] = 1; }

    // general scatter by zone
    var density = { courtyard: 0, village: 0.035, garden: 0, meadow: 0.03, forest: 0.2, lake: 0.045, pass: 0.07, hilltop: 0.06 };
    for (y = 3; y < H - 3; y++) for (x = 3; x < W - 3; x++) {
      if (y <= 25 && x >= 22 && x <= 74) continue;
      var z = zoneIdAt(x, y);
      var d = density[z] || 0;
      if (getT(x, y) === PINE) d = 0.24;
      if (rnd() < d) tryTree(x, y, false);
    }
    // small things
    for (y = 3; y < H - 3; y++) for (x = 3; x < W - 3; x++) {
      if (!free(x, y)) continue;
      var t = getT(x, y), z2 = zoneIdAt(x, y), r = rnd();
      if (z2 === "courtyard") {
        if (t === GRASS && r < 0.05) obj(rnd.pick(["nature/bush_0", "nature/flower_white", "nature/flower_red", "nature/rock_0"]), x, y, { solid: false, reserve: false });
        continue;
      }
      if (t === GRASS || t === MEADOW) {
        if (r < 0.018) obj(rnd.pick(["nature/bush_0", "nature/bush_1"]), x, y, {});
        else if (r < 0.03) obj(rnd.pick(["nature/rock_0", "nature/rock_1"]), x, y, {});
        else if (r < (t === MEADOW ? 0.2 : 0.06)) obj(rnd.pick(["nature/flower_red", "nature/flower_blue", "nature/flower_yellow", "nature/flower_white", "nature/flower_pink"]), x, y, { solid: false, reserve: false, decor: true });
        else if (r < (t === MEADOW ? 0.3 : 0.11)) obj("nature/tallgrass_0", x, y, { solid: false, reserve: false, frames: ["nature/tallgrass_0", "nature/tallgrass_1"], fps: 1.5, phase: rnd.int(2) });
        else if (r < 0.118 && z2 === "forest") obj("nature/fern", x, y, { solid: false, reserve: false });
      } else if (t === PINE) {
        if (r < 0.04) obj("nature/fern", x, y, { solid: false, reserve: false });
        else if (r < 0.06) obj("nature/stump", x, y, {});
        else if (r < 0.075) obj("nature/rock_1", x, y, {});
      } else if (t === SNOW) {
        if (r < 0.03) obj("nature/snow_rock", x, y, {});
      } else if (t === SAND) {
        if (r < 0.03) obj("nature/rock_0", x, y, { solid: false, reserve: false });
      }
    }
  }

  // forage nodes: things lying about to pick up; they come back each morning
  function placeForage() {
    world.forage = [];
    var n = 0;
    function node(item, key, tx, ty, emptyKey, wholesale) {
      if (!wholesale && !free(tx, ty)) {
        // look nearby
        var found = false;
        for (var r = 1; r <= 2 && !found; r++) for (var dy = -r; dy <= r && !found; dy++) for (var dx = -r; dx <= r && !found; dx++) {
          if (free(tx + dx, ty + dy)) { tx += dx; ty += dy; found = true; }
        }
        if (!found) return;
      }
      var id = "f" + n++;
      var o = obj(key, tx, ty, { solid: false, act: { type: "forage", item: item, id: id, emptyKey: emptyKey, fullKey: key } });
      o.forageId = id;
      world.forage.push(o);
    }
    var fr = TB.rng(77);
    // `wholesale`: the zone is reserved as a whole (the terrace), so ask clearGround() instead of free()
    function many(count, zoneId, item, key, emptyKey, terrains, wholesale) {
      var z = world.zoneById[zoneId], tries = 0, placed = 0;
      while (placed < count && tries++ < 400) {
        var r = fr.pick(z.rects);
        var tx = r[0] + fr.int(r[2] - r[0] + 1), ty = r[1] + fr.int(r[3] - r[1] + 1);
        if (tx < 3 || ty < 3 || tx > W - 4 || ty > H - 4) continue;
        if (wholesale ? !clearGround(tx, ty) : !free(tx, ty)) continue;
        if (terrains && terrains.indexOf(getT(tx, ty)) < 0) continue;
        node(item, key, tx, ty, emptyKey, wholesale);
        placed++;
      }
    }
    many(2, "village", "stick", "items/stick");
    many(2, "village", "apple", "items/apple", null, [GRASS]);
    // flowers to pick are drawn as the item, so they do not look like the decorative ones
    many(5, "meadow", "flower", "items/flower", null, [GRASS, MEADOW]);
    many(3, "meadow", "feather", "items/feather");
    many(3, "meadow", "berries", "nature/berry_bush", "nature/berry_bush_empty");
    many(2, "meadow", "stick", "items/stick");
    many(5, "forest", "pinecone", "nature/pinecone_ground");
    many(4, "forest", "mushroom", "nature/mushroom");
    many(3, "forest", "berries", "nature/berry_bush", "nature/berry_bush_empty");
    many(3, "forest", "stick", "items/stick");
    many(5, "lake", "river_stone", "items/river_stone", null, [SAND, GRASS]);
    many(2, "lake", "feather", "items/feather");
    many(3, "lake", "flower", "items/flower", null, [GRASS, MEADOW]);
    many(5, "pass", "snowflake", "items/snowflake", null, [SNOW]);
    many(2, "pass", "pinecone", "nature/pinecone_ground");
    many(3, "hilltop", "flower", "items/flower");
    many(2, "hilltop", "feather", "items/feather");
    many(2, "courtyard", "flower", "items/flower", null, [GRASS, MEADOW], true);
    // new nodes go last, so the ones above keep their places and ids. Two windfalls for Pickle's apple tree:
    // one by the bridge, one by the camp.
    node("apple", "items/apple", 77, 40);
    node("apple", "items/apple", 81, 51);
  }

  function collectDigCandidates() {
    world.digCandidates = {};
    ZONES.forEach(function (z) { world.digCandidates[z.id] = []; });
    for (var y = 4; y < H - 4; y++) for (var x = 4; x < W - 4; x++) {
      if (solid[idx(x, y)]) continue;
      var t = getT(x, y);
      if (t !== GRASS && t !== MEADOW && t !== SAND && t !== SNOW && t !== PINE) continue;
      // not on top of something (the terrace and the garden are reserved wholesale: see clearGround())
      var z = zoneIdAt(x, y), i = idx(x, y);
      if (t !== SAND && (z === "courtyard" || z === "garden" ? !clearGround(x, y) : reserved[i])) continue;
      world.digCandidates[z].push(i);
    }
  }

  // Today's dig spots: a fixed handful per zone, different each day.
  world.digSpotsFor = function (day) {
    var out = [];
    var counts = { courtyard: 2, village: 3, garden: 1, meadow: 5, forest: 5, lake: 4, pass: 4, hilltop: 3 };
    ZONES.forEach(function (z) {
      var c = world.digCandidates[z.id];
      if (!c || !c.length) return;
      var r = TB.rng(TB.hash(z.id) + day * 7919);
      var n = counts[z.id] || 2;
      for (var i = 0; i < n; i++) {
        var id = c[r.int(c.length)];
        out.push({ id: z.id + ":" + day + ":" + i, tx: id % W, ty: Math.floor(id / W), zone: z.id });
      }
    });
    return out;
  };

  // ---------------------------------------------------------------- queries
  world.zoneAt = function (tx, ty) { return ZONES[world.zone[idx(TB.clamp(tx, 0, W - 1), TB.clamp(ty, 0, H - 1))]]; };
  world.zoneAtPx = function (px, py) { return world.zoneAt(Math.floor(px / T), Math.floor(py / T)); };
  world.locked = function (tx, ty) {
    if (TB.debugUnlock) return false;
    return world.zoneAt(tx, ty).need > TB.packSize();
  };
  world.isSolid = function (tx, ty) { return !inb(tx, ty) || solid[idx(tx, ty)] === 1; };
  world.blocked = function (tx, ty) { return world.isSolid(tx, ty) || world.locked(tx, ty); };
  world.terrainAt = function (tx, ty) { return getT(tx, ty); };
  world.setSolid = function (tx, ty, v) { if (inb(tx, ty)) solid[idx(tx, ty)] = v ? 1 : 0; };

  // box (px) against solid tiles and locked zones; hw/hh are half extents
  world.boxBlocked = function (px, py, hw, hh, ignoreLock) {
    var x0 = Math.floor((px - hw) / T), x1 = Math.floor((px + hw - 0.01) / T);
    var y0 = Math.floor((py - hh) / T), y1 = Math.floor((py + hh - 0.01) / T);
    for (var y = y0; y <= y1; y++) for (var x = x0; x <= x1; x++) {
      if (world.isSolid(x, y)) return true;
      if (!ignoreLock && world.locked(x, y)) return true;
    }
    return false;
  };

  // nearest free tile to tx,ty (spiral), for spawning
  world.nearestFree = function (tx, ty, maxR) {
    if (!world.blocked(tx, ty)) return { tx: tx, ty: ty };
    for (var r = 1; r <= (maxR || 6); r++) for (var dy = -r; dy <= r; dy++) for (var dx = -r; dx <= r; dx++) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
      if (!world.blocked(tx + dx, ty + dy)) return { tx: tx + dx, ty: ty + dy };
    }
    return { tx: tx, ty: ty };
  };

  // A* on tiles (8-way, no corner cutting). Returns [{tx,ty}...] excluding the start, or null.
  var gScore = new Float32Array(W * H), came = new Int32Array(W * H), stamp = new Uint32Array(W * H), closed = new Uint32Array(W * H), curStamp = 1;
  world.findPath = function (sx, sy, gx, gy, opts) {
    opts = opts || {};
    if (!inb(sx, sy) || !inb(gx, gy)) return null;
    var ignoreLock = !!opts.ignoreLock;
    function bad(x, y) { return world.isSolid(x, y) || (!ignoreLock && world.locked(x, y)); }
    if (bad(gx, gy)) {
      // walk to the nearest reachable neighbour instead (talking to something solid)
      var best = null, bd = 1e9;
      for (var r = 1; r <= 2 && !best; r++) for (var dy = -r; dy <= r; dy++) for (var dx = -r; dx <= r; dx++) {
        var nx = gx + dx, ny = gy + dy;
        if (!inb(nx, ny) || bad(nx, ny)) continue;
        var dd = Math.abs(nx - sx) + Math.abs(ny - sy) + (dy < 0 ? 0.5 : 0);
        if (dd < bd) { bd = dd; best = [nx, ny]; }
      }
      if (!best) return null;
      gx = best[0]; gy = best[1];
    }
    if (sx === gx && sy === gy) return [];
    curStamp++;
    var open = [idx(sx, sy)], goal = idx(gx, gy), limit = opts.limit || 4000, n = 0;
    gScore[open[0]] = 0; stamp[open[0]] = curStamp; came[open[0]] = -1;
    var fOf = function (i) { var x = i % W, y = (i - x) / W; var ddx = Math.abs(x - gx), ddy = Math.abs(y - gy); return gScore[i] + Math.max(ddx, ddy) + 0.41 * Math.min(ddx, ddy); };
    while (open.length && n++ < limit) {
      var bi = 0, bf = fOf(open[0]);
      for (var k = 1; k < open.length; k++) { var f = fOf(open[k]); if (f < bf) { bf = f; bi = k; } }
      var cur = open.splice(bi, 1)[0];
      if (cur === goal) {
        var out = [], c = cur;
        while (came[c] !== -1) { out.push({ tx: c % W, ty: Math.floor(c / W) }); c = came[c]; }
        return out.reverse();
      }
      closed[cur] = curStamp;
      var cx = cur % W, cy = (cur - cx) / W;
      for (var oy = -1; oy <= 1; oy++) for (var ox = -1; ox <= 1; ox++) {
        if (!ox && !oy) continue;
        var x2 = cx + ox, y2 = cy + oy;
        if (!inb(x2, y2) || bad(x2, y2)) continue;
        if (ox && oy && (bad(cx + ox, cy) || bad(cx, cy + oy))) continue;
        var ni = idx(x2, y2);
        if (closed[ni] === curStamp) continue;
        var g = gScore[cur] + (ox && oy ? 1.41 : 1);
        if (stamp[ni] !== curStamp || g < gScore[ni]) {
          if (stamp[ni] !== curStamp) open.push(ni);
          stamp[ni] = curStamp; gScore[ni] = g; came[ni] = cur;
        }
      }
    }
    return null;
  };

  // ---------------------------------------------------------------- ground rendering
  var PRIO = {};
  PRIO[SNOW] = 6; PRIO[GRASS] = 5; PRIO[MEADOW] = 5; PRIO[PINE] = 4; PRIO[SAND] = 3; PRIO[ICE] = 2;
  PRIO[DIRT] = 1; PRIO[COBBLE] = 1; PRIO[STONE] = 1; PRIO[SOIL] = 1; PRIO[WOOD] = 0; PRIO[WATER] = -1; PRIO[BRIDGE] = -1;
  PRIO[CLIFF] = 9; PRIO[WALLFACE] = 9; PRIO[WALLTOP] = 9;
  var FRINGE = {};
  FRINGE[SNOW] = "snowf"; FRINGE[GRASS] = "grassf"; FRINGE[MEADOW] = "grassf"; FRINGE[PINE] = "pinef"; FRINGE[SAND] = "sandf";

  function variant(x, y, n) { return (TB.hash(x + "," + y) >>> 3) % n; }

  function baseKey(t, x, y) {
    var v = variant(x, y, 100);
    switch (t) {
      case GRASS: return "terrain/grass_" + (v < 55 ? 0 : v < 75 ? 1 : v < 90 ? 2 : 3);
      case MEADOW: return v < 45 ? "terrain/grass_" + (v % 4) : "terrain/meadow_" + (v % 3);
      case DIRT: return "terrain/dirt_" + (v % 2);
      case STONE: return "terrain/stone_" + (v < 45 ? 0 : v < 88 ? 1 : 2);
      case COBBLE: return "terrain/cobble_" + (v % 2);
      case SAND: return "terrain/sand_" + (v % 2);
      case SNOW: return "terrain/snow_" + (v % 2);
      case ICE: return "terrain/ice_0";
      case WOOD: return "terrain/wood_" + (y % 2);
      case SOIL: return "terrain/soil_dry";
      case PINE: return "terrain/pine_" + (v % 2);
      case CLIFF: return "terrain/cliff_face";
      case WATER: case BRIDGE: return "terrain/water_0";
      case WALLTOP: return "structures/wall_top";
      case WALLFACE: return "structures/wall_face";
    }
    return "terrain/grass_0";
  }

  world.renderGround = function () {
    var c = document.createElement("canvas");
    c.width = W * T; c.height = H * T;
    var g = c.getContext("2d");
    g.imageSmoothingEnabled = false;
    var x, y, t;
    for (y = 0; y < H; y++) for (x = 0; x < W; x++) {
      t = getT(x, y);
      var key = baseKey(t, x, y);
      if (t === WALLFACE) key = y === 23 ? "structures/wall_face_top" : y === 25 ? "structures/wall_face_base" : "structures/wall_face";
      if (t === CLIFF) {
        // the rock pattern spans a 3x3 block of tiles: pick by column and by rows down from the lip, with a darker foot
        var down = 0;
        while (down < 2 && getT(x, y - down - 1) === CLIFF) down++;
        var foot = getT(x, y + 1) !== CLIFF;
        var ck = "terrain/cliff_" + (x % 3) + "_" + down + (foot && down ? "b" : "");
        if (TB.has(ck)) key = ck;
      }
      if (!TB.has(key)) { g.fillStyle = FALLBACK[t] || "#5fb04a"; g.fillRect(x * T, y * T, T, T); }
      else TB.spr(g, key, x * T, y * T, { tl: true });
    }
    // fringes and banks
    var DIRS = [["n", 0, -1], ["e", 1, 0], ["s", 0, 1], ["w", -1, 0]];
    var DIAG = [["ne", 1, -1], ["nw", -1, -1], ["se", 1, 1], ["sw", -1, 1]];
    world.waterDeco = {};
    for (y = 0; y < H; y++) for (x = 0; x < W; x++) {
      t = getT(x, y);
      var p = PRIO[t];
      if (p === 9) continue;
      var deco = [];
      var isWater = t === WATER || t === BRIDGE;
      var i, d, nt;
      if (isWater) {
        for (i = 0; i < 4; i++) {
          d = DIRS[i]; nt = getT(x + d[1], y + d[2]);
          if (nt !== WATER && nt !== BRIDGE) deco.push("terrain/bank_" + d[0]);
        }
        for (i = 0; i < 4; i++) {
          d = DIAG[i]; nt = getT(x + d[1], y + d[2]);
          var a = getT(x + d[1], y), b = getT(x, y + d[2]);
          if (nt !== WATER && nt !== BRIDGE && (a === WATER || a === BRIDGE) && (b === WATER || b === BRIDGE)) deco.push("terrain/bank_" + d[0]);
        }
        if (deco.length) world.waterDeco[idx(x, y)] = deco;
        continue;
      }
      for (i = 0; i < 4; i++) {
        d = DIRS[i]; nt = getT(x + d[1], y + d[2]);
        if (PRIO[nt] > p && FRINGE[nt] && PRIO[nt] !== 9) TB.spr(g, "terrain/" + FRINGE[nt] + "_" + d[0], x * T, y * T, { tl: true });
      }
      for (i = 0; i < 4; i++) {
        d = DIAG[i]; nt = getT(x + d[1], y + d[2]);
        if (PRIO[nt] > p && FRINGE[nt] && PRIO[nt] !== 9 && !(PRIO[getT(x + d[1], y)] > p) && !(PRIO[getT(x, y + d[2])] > p)) {
          TB.spr(g, "terrain/" + FRINGE[nt] + "_" + d[0], x * T, y * T, { tl: true });
        }
      }
    }
    // lips above cliffs, parapet, deck edge shadow
    for (y = 1; y < H; y++) for (x = 0; x < W; x++) {
      t = getT(x, y);
      if (t === CLIFF && getT(x, y - 1) !== CLIFF && TB.has("terrain/cliff_top")) TB.spr(g, "terrain/cliff_top", x * T, (y - 1) * T, { tl: true });
      if (t === WALLFACE && getT(x, y - 1) === WALLTOP && x !== 48) TB.spr(g, "structures/wall_crenel", x * T, y * T - 4, { tl: true });
      if (t !== WOOD && getT(x, y - 1) === WOOD) { g.fillStyle = "rgba(43,29,42,0.35)"; g.fillRect(x * T, y * T, T, 3); }
      if ((t === CLIFF || t === WALLFACE) && getT(x, y + 1) !== CLIFF && getT(x, y + 1) !== WALLFACE) { g.fillStyle = "rgba(43,29,42,0.28)"; g.fillRect(x * T, (y + 1) * T, T, 3); }
      // the outer ends of a cliff get a dark edge, so a step in the rock reads as a corner
      if (t === CLIFF) {
        var lt = getT(x - 1, y), rt = getT(x + 1, y);
        if (x > 0 && lt !== CLIFF && lt !== WALLFACE && TB.has("terrain/cliff_end_w")) TB.spr(g, "terrain/cliff_end_w", x * T, y * T, { tl: true });
        if (x < W - 1 && rt !== CLIFF && rt !== WALLFACE && TB.has("terrain/cliff_end_e")) TB.spr(g, "terrain/cliff_end_e", x * T, y * T, { tl: true });
      }
    }
    // the gate and its stair
    if (TB.has("structures/wall_stairs")) TB.spr(g, "structures/wall_stairs", 48 * T, 23 * T, { tl: true });
    else { g.fillStyle = "#908c96"; g.fillRect(48 * T, 22 * T, T, 4 * T); }
    world.gateTop = TB.has("structures/gate");
    // bridge planks
    for (y = 0; y < H; y++) for (x = 0; x < W; x++) if (getT(x, y) === BRIDGE) TB.spr(g, "structures/bridge_h", x * T, y * T, { tl: true });
    // flat things never change: bake them in
    world.objects.forEach(function (o) {
      if (o.layer === 0 && !o.frames && !o.dynamic) { TB.spr(g, o.key, o.x, o.y); o.baked = true; }
    });
    world.ground = c;
  };

  var FALLBACK = {};
  FALLBACK[GRASS] = "#5fb04a"; FALLBACK[MEADOW] = "#6fba50"; FALLBACK[DIRT] = "#b6824f"; FALLBACK[STONE] = "#b6b2b8";
  FALLBACK[COBBLE] = "#a8997f"; FALLBACK[SAND] = "#f0dca6"; FALLBACK[SNOW] = "#dde9f5"; FALLBACK[WATER] = "#4b9bd8";
  FALLBACK[WOOD] = "#b5804c"; FALLBACK[SOIL] = "#6e452f"; FALLBACK[PINE] = "#2b6f4c"; FALLBACK[CLIFF] = "#6b6876";
  FALLBACK[ICE] = "#b9cee6"; FALLBACK[WALLFACE] = "#e8decb"; FALLBACK[WALLTOP] = "#b6b2b8"; FALLBACK[BRIDGE] = "#8f5e3a";

  // draw the visible ground. cam: {x,y} top-left in px. time in seconds.
  world.drawGround = function (ctx, cam, time) {
    var vw = TB.view.w, vh = TB.view.h;
    var sx = Math.max(0, Math.floor(cam.x)), sy = Math.max(0, Math.floor(cam.y));
    var sw = Math.min(vw, W * T - sx), sh = Math.min(vh, H * T - sy);
    if (cam.x < 0 || cam.y < 0 || sw < vw || sh < vh) { ctx.fillStyle = "#2f6b3a"; ctx.fillRect(0, 0, vw, vh); }
    if (sw > 0 && sh > 0) ctx.drawImage(world.ground, sx, sy, sw, sh, sx - Math.floor(cam.x), sy - Math.floor(cam.y), sw, sh);
    // animated water
    var x0 = Math.max(0, Math.floor(cam.x / T)), x1 = Math.min(W - 1, Math.floor((cam.x + vw) / T));
    var y0 = Math.max(0, Math.floor(cam.y / T)), y1 = Math.min(H - 1, Math.floor((cam.y + vh) / T));
    var frame = Math.floor(time * 2.5) % 4;
    var wkey = "terrain/water_" + frame;
    var cx = Math.floor(cam.x), cy = Math.floor(cam.y);
    for (var y = y0; y <= y1; y++) for (var x = x0; x <= x1; x++) {
      var t = ter[idx(x, y)];
      if (t !== WATER) continue;
      TB.spr(ctx, wkey, x * T - cx, y * T - cy, { tl: true });
      var deco = world.waterDeco[idx(x, y)];
      if (deco) for (var i = 0; i < deco.length; i++) TB.spr(ctx, deco[i], x * T - cx, y * T - cy, { tl: true });
    }
  };

  // mist over places you cannot go yet
  world.drawMist = function (ctx, cam, time) {
    var vw = TB.view.w, vh = TB.view.h;
    var x0 = Math.max(0, Math.floor(cam.x / T)), x1 = Math.min(W - 1, Math.floor((cam.x + vw) / T));
    var y0 = Math.max(0, Math.floor(cam.y / T)), y1 = Math.min(H - 1, Math.floor((cam.y + vh) / T));
    var cx = Math.floor(cam.x), cy = Math.floor(cam.y);
    for (var y = y0; y <= y1; y++) for (var x = x0; x <= x1; x++) {
      if (!world.locked(x, y)) continue;
      var edge = !world.locked(x - 1, y) || !world.locked(x + 1, y) || !world.locked(x, y - 1) || !world.locked(x, y + 1);
      var n = Math.sin(x * 0.9 + time * 0.5) * Math.cos(y * 0.8 - time * 0.35);
      ctx.fillStyle = edge ? "rgba(214,226,240,0.55)" : (n > 0.2 ? "rgba(226,236,246,0.92)" : "rgba(206,220,236,0.9)");
      ctx.fillRect(x * T - cx, y * T - cy, T, T);
      if (edge) {
        ctx.fillStyle = "rgba(226,236,246,0.5)";
        var o = Math.floor((Math.sin(time * 0.8 + x + y * 2) + 1) * 3);
        ctx.fillRect(x * T - cx + o, y * T - cy + 4, 8, 3);
        ctx.fillRect(x * T - cx + 8 - o, y * T - cy + 10, 7, 2);
      }
    }
  };

  // objects whose box is near the view. Returns a fresh array (layer 1 and 2 and dynamic layer 0).
  world.visibleObjects = function (cam) {
    var out = [], vw = TB.view.w, vh = TB.view.h, objs = world.objects;
    var x0 = cam.x - 64, x1 = cam.x + vw + 64, y0 = cam.y - 16, y1 = cam.y + vh + 100;
    for (var i = 0; i < objs.length; i++) {
      var o = objs[i];
      if (o.baked || o.hidden) continue;
      if (o.x < x0 || o.x > x1 || o.y < y0 || o.y > y1) continue;
      out.push(o);
    }
    return out;
  };

  world.objKey = function (o, time) {
    if (o.frames) {
      if (o.fps > 0) return o.frames[(Math.floor(time * o.fps) + (o.phase || 0)) % o.frames.length];
      return o.frames[(o.frameIndex || 0) % o.frames.length];
    }
    return o.key;
  };

  // the nearest thing to act on from tile tx,ty (within reach)
  world.actNear = function (px, py, reach) {
    var best = null, bd = reach || 22;
    for (var i = 0; i < world.acts.length; i++) {
      var a = world.acts[i];
      if (a.disabled) continue;
      var ax = a.tx * T + 8, ay = a.ty * T + 8;
      var d = TB.dist(px, py, ax, ay);
      if (d < bd) { bd = d; best = a; }
    }
    return best;
  };
})();
