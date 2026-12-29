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
    // the cast shadow comes from the SHADOWS table by sprite key; `shadow: false` casts none, `shadow: [shapes]` its own
    if (o.shadow !== undefined) ob.shadow = o.shadow;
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
    // the offering bowl by the hall door: biscuits given here go on the boards (game.offering)
    world.offering = obj("structures/offering_0", 50, 13, { act: { type: "offering", ty: 14 }, id: "offering" });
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

    // garden: a fence on all four sides, every run ending on a post. Ways in: the gaps in the north and south
    // rows, and rows 28 and 29 of the east and west sides, where the path comes through (the gardener stands in
    // the west one and Tsampa sits by the east one, so both are two tiles wide). Then scarecrow, baskets.
    [[31, 35, 27], [38, 41, 27], [31, 33, 31], [40, 41, 31]].forEach(function (run) {
      for (var fx = run[0]; fx <= run[1]; fx++) obj("structures/fence_h" + (fx === run[0] ? "_l" : fx === run[1] ? "_r" : ""), fx, run[2], { reserve: false });
    });
    obj("structures/fence_v_n", 31, 30, { reserve: false });
    obj("structures/fence_v_n", 41, 30, { reserve: false });
    obj("structures/scarecrow", 40, 29, {});
    obj("structures/basket_beans", 32, 30, {});
    obj("structures/signpost", 42, 30, { act: { type: "sign", id: "garden" } });
    world.plots.forEach(function (p) {
      p.act = { type: "plot", plot: p, tx: p.tx, ty: p.ty };
      world.acts.push(p.act);
    });

    // meadow
    obj("structures/signpost", 34, 37, { act: { type: "sign", id: "meadow" } });
    obj("nature/yak_0", 18, 46, { frames: ["nature/yak_0", "nature/yak_1"], fps: 1, sw: 3, sx0: 17, act: { type: "yak" } });
    obj("nature/yak_0", 7, 53, { frames: ["nature/yak_0", "nature/yak_1"], fps: 1, phase: 1, sw: 3, sx0: 6, act: { type: "yak" } });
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
      // the small friends take one tile each: Fluff in the courtyard, Hana by the café
      fluff: { tx: 52, ty: 20 }, hana: { tx: 58, ty: 37 },
      courtyard: [{ tx: 39, ty: 18 }, { tx: 57, ty: 16 }],
      village: [{ tx: 45, ty: 38 }, { tx: 53, ty: 37 }, { tx: 65, ty: 38 }],
      garden: [{ tx: 42, ty: 28 }],
      meadow: [{ tx: 22, ty: 41 }, { tx: 10, ty: 48 }, { tx: 26, ty: 55 }],
      forest: [{ tx: 83, ty: 38 }, { tx: 86, ty: 52 }, { tx: 73, ty: 50 }],
      lake: [{ tx: 47, ty: 53 }, { tx: 52, ty: 75 }, { tx: 31, ty: 66 }],   // (the middle one, Pema, is on the far shore: right round the water she will not touch)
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
    farGate();

    // edge of the world
    for (y = 0; y < H; y++) for (x = 0; x < W; x++) if (x < 1 || y < 1 || x > W - 2 || y > H - 2) solid[idx(x, y)] = 1;
    // nothing may be placed in, or path-searched towards, a pocket nobody can walk into
    sealPockets();

    // ---- forage nodes and dig candidates
    placeForage();
    collectDigCandidates();

    // The rects above stop short of the edge in two places, and a tile in no rect counts as the village. The lane
    // to the Far Meadow runs through one of them. (Put right only now: the scatter goes by zone, and nothing in the
    // valley should move for it.)
    [["courtyard", 22, 0, 74, 1], ["meadow", 0, 26, 2, 62]].forEach(function (g) {
      for (var gy = g[2]; gy <= g[4]; gy++) for (var gx = g[1]; gx <= g[3]; gx++) world.zone[idx(gx, gy)] = world.zoneById[g[0]].index;
    });

    // last of all, and with no numbers from the generators above: props uncovered, signs dressed for their
    // ground, flag strings tied to something, windows that light up, and where the small wild things live
    finish();

    world.objects.sort(function (a, b) { return a.sy - b.sy; });
  };

  // ---------------------------------------------------------------- finishing touches
  // Runs at the very end of build(): after the seeded scatter, the forage and the dig candidates. It takes nothing
  // from their random generators and leaves `reserved` alone, so whatever it removes, moves or adds, every other
  // tree, flower, forage node and dig spot stays exactly where it was.
  function isTree(o) { return /^nature\/(tree_|pine_|snow_pine)/.test(o.key); }
  // where the lamplight falls from each building's windows and door: [dx, dy, radius] from the sprite's anchor
  var WINDOWS = {
    "structures/house_0": [[-17, -11, 22], [18, -11, 22]],
    "structures/house_1": [[-16, -11, 20], [16, -11, 20], [0, -36, 24]],
    "structures/house_2": [[-19, -9, 20], [19, -9, 20], [10, -32, 20]],
    "structures/cafe": [[-22, -15, 30], [22, -15, 30], [0, -10, 22]],
    "structures/temple": [[0, -14, 36], [-28, -22, 30], [28, -22, 30], [0, -62, 26]],
  };
  function finish() {
    var objs = world.objects, i, o, t, k;
    function at(key, tx, ty) {
      for (var n = 0; n < objs.length; n++) if (objs[n].tx === tx && objs[n].ty === ty && objs[n].key.indexOf(key) === 0) return objs[n];
      return null;
    }
    // take a scattered thing away. Its tile can be walked again, unless that would open a tile nobody can reach
    // (a pocket sealPockets() closed) or one of the rows that are kept shut on purpose
    function drop(ob) {
      var n = objs.indexOf(ob), x = ob.tx, y = ob.ty;
      if (n < 0) return;
      objs.splice(n, 1);
      if (ob.layer !== 1 || !solid[idx(x, y)] || x < 3 || y < 3 || x > W - 4 || y > H - 4) return;
      if ((x === 22 || x === 74) && y <= 22) return;
      if (!solid[idx(x - 1, y)] || !solid[idx(x + 1, y)] || !solid[idx(x, y - 1)] || !solid[idx(x, y + 1)]) solid[idx(x, y)] = 0;
    }
    // a tree planted one or two rows south of a prop stands in front of it: its crown is three tiles tall
    function reveal(tx0, tx1, ty, rows) {
      for (var n = objs.length - 1; n >= 0; n--) {
        var q = objs[n];
        if (isTree(q) && q.tx >= tx0 && q.tx <= tx1 && q.ty > ty && q.ty <= ty + (rows || 2)) drop(q);
      }
    }
    reveal(39, 39, 41);            // the crate by the stall
    reveal(21, 22, 50);            // the meadow boulder
    reveal(7, 9, 15, 3);           // the hilltop bench and its view
    reveal(17, 18, 46); reveal(6, 7, 53);   // the yaks
    reveal(87, 88, 49);            // the tent
    reveal(32, 64, 24, 3);         // nothing grows up in front of the monastery wall
    // the way between the caves' signpost and the garden fence: the corner post stood in it, and two tiles behind
    // it were still shut from when a tree grew there
    o = at("structures/fence_h_l", 31, 27); if (o) objs.splice(objs.indexOf(o), 1);
    o = at("structures/fence_h", 32, 27); if (o) o.key = "structures/fence_h_l";
    solid[idx(31, 27)] = solid[idx(31, 26)] = solid[idx(32, 26)] = 0;
    // forage has to be seen to be found; and a rock or bush nobody can see is only something to bump into
    for (i = objs.length - 1; i >= 0; i--) {
      o = objs[i];
      if (!isTree(o)) continue;
      var behind = null;
      for (k = 0; k < objs.length; k++) {
        var q = objs[k];
        if (q.tx === o.tx && q.ty === o.ty - 2 && q.layer === 1 && (q.forageId || /^nature\/(bush_|rock_|snow_rock|stump)/.test(q.key))) { behind = q; break; }
      }
      if (!behind) continue;
      if (behind.forageId) drop(o); else drop(behind);
      i = Math.min(i, objs.length);
    }

    // the courtyard signpost stood behind the gate lantern: one tile north, both can be read
    o = at("structures/signpost", 50, 20);
    if (o && !solid[idx(50, 19)] && getT(50, 19) === STONE) {
      solid[idx(50, 20)] = 0; solid[idx(50, 19)] = 1;
      o.ty = 19; o.y -= T; o.sy -= T;
      if (o.act && o.act.ty === 20) o.act.ty = 19;
    }

    // feet: the tuft of grass at the foot of a signpost, the mailbox and the scarecrow belongs on grass only.
    // On paving and dirt they stand bare; in the pass the signpost and the stupa carry snow.
    for (i = 0; i < objs.length; i++) {
      o = objs[i]; t = getT(o.tx, o.ty);
      var soft = t === GRASS || t === MEADOW || t === PINE, nk = null;
      if (o.key === "structures/signpost") nk = t === SNOW ? "structures/signpost_snow" : soft ? null : "structures/signpost_bare";
      else if (o.key === "structures/mailbox" || o.key === "structures/scarecrow") nk = soft || t === SNOW ? null : o.key + "_bare";
      else if (o.key === "structures/stupa" && t === SNOW) nk = "structures/stupa_snow";
      if (nk && TB.has(nk)) o.key = nk;
    }

    // prayer flags: no string hangs in mid-air. Each stupa's runs from its spire to a post; the two by the temple
    // run from the corners of the temple to posts in the grass behind the prayer wheels.
    function tie(tx, ty, x, y, ptx, pty, pox) {
      var f = at("structures/flags_", tx, ty);
      if (!f || !TB.has("structures/flag_post")) return;
      f.x = x; f.y = y; f.sy = y;
      obj("structures/flag_post", ptx, pty, { ox: pox, solid: false, reserve: false });
    }
    tie(12, 8, 216, 179, 15, 12, 0);         // hilltop: spire (x 192) east to a post
    tie(87, 10, 1416, 83, 87, 6, 0);         // pass: spire (x 1440) west to a post
    tie(42, 14, 703, 179, 42, 12, 7);        // temple, west corner (its wall begins at x 726)
    tie(54, 14, 849, 179, 54, 12, 9);        // temple, east corner (its wall ends at x 825)

    // the tall flags on their poles stir
    if (TB.has("structures/flagpole_2")) {
      for (i = 0; i < objs.length; i++) {
        o = objs[i];
        if (o.key !== "structures/flagpole") continue;
        o.frames = ["structures/flagpole", "structures/flagpole_1", "structures/flagpole_2"]; o.fps = 2.5; o.phase = o.tx % 3;
      }
    }

    // windows: after dark each building shows its <key>_lit overlay (play.draw) and throws a soft light. `litAt` is
    // how dark it has to be before this house lights its lamps, so the village does not come on like one switch.
    for (i = 0; i < objs.length; i++) {
      o = objs[i];
      var wl = WINDOWS[o.key];
      if (!wl || !TB.has(o.key + "_lit")) continue;
      o.lit = o.key + "_lit";
      o.litAt = 0.3 + ((TB.hash("lit" + o.tx + "," + o.ty) >>> 4) % 25) / 100;
      for (k = 0; k < wl.length; k++) world.lights.push({ x: o.x + wl[k][0], y: o.y + wl[k][1], r: wl[k][2], color: "#ffcf7a", a: 0.6, steady: true, obj: o });
    }

    placeLife();
  }

  // The small wild things, for show only: never solid, never saved. Fixed lists, made once here; play.js moves
  // and draws them (drawLife and friends) without making anything new while the game runs.
  function placeLife() {
    var life = (world.life = { butterflies: [], fireflies: [], birds: [], marmots: [], smoke: [] });
    var x, y, t, h, z, i, o;
    function nearWater(x0, y0) {
      for (var oy = -3; oy <= 3; oy++) for (var ox = -3; ox <= 3; ox++) if (getT(x0 + ox, y0 + oy) === WATER) return true;
      return false;
    }
    for (y = 4; y < H - 4; y++) for (x = 4; x < W - 4; x++) {
      t = getT(x, y); h = TB.hash("life" + x + "," + y) >>> 3; z = zoneIdAt(x, y);
      // butterflies: over the flower meadows, one to about forty tiles
      if (t === MEADOW && h % 40 === 0 && life.butterflies.length < 20) {
        life.butterflies.push({ x: x * T + 8, y: y * T + 8, ph: (h % 628) / 100, sp: 0.8 + (h % 5) * 0.1, kind: (h >>> 8) % 3, shy: ((h >>> 5) % 10) / 40, need: world.zoneAt(x, y).need });
      }
      // fireflies: the meadow, the forest floor, and the banks of the lake, the river and the pond
      var ff = z === "meadow" ? (t === MEADOW ? 13 : t === GRASS ? 40 : 0) : z === "forest" ? (t === PINE || t === GRASS ? 20 : 0) : z === "lake" && (t === GRASS || t === SAND) && nearWater(x, y) ? 7 : 0;
      if (ff && (h >>> 4) % ff === 0 && life.fireflies.length < 160) {
        // a firefly drifts a tile to either side and a tile up from here: it shows only when all of that is clear of the mist
        var fn = 0, fx, fy;
        for (fy = y - 1; fy <= y; fy++) for (fx = x - 1; fx <= x + 1; fx++) fn = Math.max(fn, world.zoneAt(fx, fy).need);
        life.fireflies.push({ x: x * T + 8, y: y * T + 8, ph: ((h >>> 2) % 628) / 100, sp: 0.7 + (h % 7) * 0.1, need: fn });
      }
    }
    // two birds on the parapet, at the two ends of the wall where no lookout sits (the slots are x 33..63)
    [32, 64].forEach(function (bx, n) {
      if (getT(bx, 23) !== WALLFACE) return;
      var b = { x: bx * T + 8, y: 23 * T - 3, hx: bx * T + 8, hy: 23 * T - 3, ph: n * 2.3, state: "sit", t: 1e9, dir: n ? 1 : -1 };
      b.item = { y: 23 * T + 2, life: b, bird: true };
      life.birds.push(b);
    });
    // marmots beside the rocks of the pass: up on their haunches until a dog comes close
    for (i = 0; i < world.objects.length && life.marmots.length < 4; i++) {
      o = world.objects[i];
      if (o.key !== "nature/snow_rock" || zoneIdAt(o.tx, o.ty) !== "pass" || o.tx < 77 || o.ty > 21) continue;
      if (o.ty < 8 && o.tx > 84 && o.tx < 93) continue;   // not under the stupa's string of flags
      var side = (TB.hash("m" + o.tx + "," + o.ty) & 1) ? 1 : -1, mx = o.tx + side;
      if (solid[idx(mx, o.ty)] || getT(mx, o.ty) !== SNOW) { mx = o.tx - side; if (solid[idx(mx, o.ty)] || getT(mx, o.ty) !== SNOW) continue; }
      var m = { x: mx * T + 8 + (mx < o.tx ? 4 : -4), y: o.ty * T + 14, ph: (i * 1.7) % 6.28, hideT: 0, out: 0, sink: 0, need: world.zoneAt(mx, o.ty).need };
      m.item = { y: m.y, life: m, marmot: true };
      life.marmots.push(m);
    }
    // smoke: Granny's chimney (house_1), and a thin thread from the campfire
    for (i = 0; i < world.objects.length; i++) {
      o = world.objects[i];
      if (o.key === "structures/house_1") life.smoke.push({ x: o.x + 13, y: o.y - 63, ph: 0, rise: 18 });
      else if (o.key === "structures/campfire_0") life.smoke.push({ x: o.x, y: o.y - 19, ph: 0.4, rise: 13, thin: true });
    }
  }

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

  // The way to the Far Meadow: straight north from the courtyard, round the great hall, a lane through the
  // trees with a string of flags over it. Cut after the scatter (and not by keeping trees out of it), so that
  // every other tree and flower in the valley stays where it has always been.
  world.farGate = { tx: 48, ty: 2 };
  function farGate() {
    var x, y, i, o;
    for (i = world.objects.length - 1; i >= 0; i--) {
      o = world.objects[i];
      if (o.key && o.key.indexOf("nature/") === 0 && o.tx >= 46 && o.tx <= 51 && o.ty >= 0 && o.ty <= 9 && (o.tx >= 48 && o.tx <= 49 || o.ty <= 4)) {
        world.objects.splice(i, 1);
        if (o.act) world.acts.splice(world.acts.indexOf(o.act), 1);
      }
    }
    for (y = 1; y <= 9; y++) for (x = 48; x <= 49; x++) { setT(x, y, DIRT); solid[idx(x, y)] = 0; reserved[idx(x, y)] = 1; firm[idx(x, y)] = 1; }
    for (y = 1; y <= 4; y++) for (x = 46; x <= 51; x++) if (x < 48 || x > 49) solid[idx(x, y)] = 0;
    obj("structures/flag_post", 47, 3, {});
    obj("structures/flag_post", 50, 3, {});
    obj("structures/flags_0", 48, 3, { layer: 2, ox: 16, oy: -20, solid: false, frames: ["structures/flags_0", "structures/flags_1"], fps: 3, act: { type: "farmeadow", tx: 48, ty: 2 } });
    obj("structures/lantern_off", 47, 6, { id: "lantern", light: { r: 36 } });
    obj("structures/lantern_off", 50, 6, { id: "lantern", light: { r: 36 } });
    obj("structures/signpost", 51, 5, { act: { type: "sign", id: "farmeadow" } });
  }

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
    function node(item, key, tx, ty, emptyKey, wholesale, roam) {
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
      // what is only lying there turns up somewhere else each day (world.scatter); a berry bush has roots
      if (!emptyKey) o.roam = roam || { zone: zoneIdAt(tx, ty) };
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
        node(item, key, tx, ty, emptyKey, wholesale, { zone: zoneId, on: terrains });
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
    node("apple", "items/apple", 77, 40, null, false, { near: [77, 40, 5] });
    node("apple", "items/apple", 81, 51, null, false, { near: [81, 51, 5] });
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

  // Where today's finds lie: the same all day, somewhere else tomorrow, and not the same in two saves (`salt`).
  // taken(tx, ty): tiles to leave alone (a dig spot, a decoration, where somebody sits)
  world.scatter = function (day, salt, taken) {
    var full = {}, put = [];
    world.objects.forEach(function (o) {
      if (o.roam) return;
      full[o.tx + "," + o.ty] = 1;
      // nothing lies hidden behind a trunk or a crown
      if (o.layer === 1 && /^nature\/(tree_|pine_|snow_pine)/.test(o.key)) { full[o.tx + "," + (o.ty - 1)] = 1; full[o.tx + "," + (o.ty - 2)] = 1; }
    });
    function fits(o, i, apart) {
      var x = i % W, y = Math.floor(i / W), k, m = o.roam.near;
      if (full[x + "," + y] || (taken && taken(x, y))) return false;
      if (m ? TB.dist(x, y, m[0], m[1]) > m[2] : o.roam.on && o.roam.on.indexOf(getT(x, y)) < 0) return false;
      for (k = 0; k < put.length; k++) if (TB.dist(x, y, put[k][0], put[k][1]) < apart) return false;
      return true;
    }
    world.forage.forEach(function (o) {
      if (!o.roam) return;
      // dice of its own, so one that has to look twice does not move the rest
      var r = TB.rng(((salt | 0) ^ TB.hash(o.forageId + ":" + day)) >>> 0), z = world.zoneById[o.roam.zone || zoneIdAt(o.roam.near[0], o.roam.near[1])], c = world.digCandidates[z.id].filter(function (i) {
        var x = i % W, y = Math.floor(i / W);
        return z.rects.some(function (q) { return x >= q[0] && x <= q[2] && y >= q[1] && y <= q[3]; });
      }), fit;
      fit = c.filter(function (i) { return fits(o, i, 4); });
      if (!fit.length) fit = c.filter(function (i) { return fits(o, i, 1); });
      if (!fit.length) { put.push([o.tx, o.ty]); return; }   // no room: it stays where it was
      var to = r.pick(fit), tx = to % W, ty = Math.floor(to / W), dx = (tx - o.tx) * T, dy = (ty - o.ty) * T;
      o.x += dx; o.y += dy; o.sy += dy; o.tx = o.act.tx = tx; o.ty = o.act.ty = ty;
      put.push([tx, ty]);
    });
    world.objects.sort(function (a, b) { return a.sy - b.sy; });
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
  // dirt spills a little over paving (1.5 over 1); tilled soil sits level with the path beside it (no fringe)
  PRIO[DIRT] = 1.5; PRIO[SOIL] = 1.5; PRIO[COBBLE] = 1; PRIO[STONE] = 1; PRIO[WATER] = -1; PRIO[BRIDGE] = -1;
  // 9: nothing grows over these. The deck is raised off the ground and has an edge of its own.
  PRIO[CLIFF] = 9; PRIO[WALLFACE] = 9; PRIO[WALLTOP] = 9; PRIO[WOOD] = 9;
  var FRINGE = {};
  FRINGE[SNOW] = "snowf"; FRINGE[GRASS] = "grassf"; FRINGE[MEADOW] = "grassf"; FRINGE[PINE] = "pinef"; FRINGE[SAND] = "sandf";
  FRINGE[DIRT] = "dirtf";

  function variant(x, y, n) { return (TB.hash(x + "," + y) >>> 3) % n; }

  // slow noise, 0..1: where the lawn is lush and where it is plain, and where the meadow flowers come in drifts
  function drift(x, y) {
    return 0.5 + (Math.sin(x * 0.31 + y * 0.17) + Math.sin(y * 0.29 - x * 0.11 + 2.1) + Math.sin((x + y) * 0.13 + 4.2)) / 6;
  }
  function grassy(x, y) { var t = getT(x, y); return inb(x, y) && (t === GRASS || t === MEADOW); }
  // Grass. If every tile carried the same marks the lawn would show a 16 px lattice, so:
  //   * here and there a big patch two tiles by two (terrain/grassb_<kind>_<i><j>), on a staggered grid
  //   * otherwise one of eight tiles: 0..1 nearly plain, 2..3 sparse, 4..7 busy, the busy ones laid in drifts
  function grassPatch(x, y) {
    var by = y >> 1, sx = x + (by & 1), i = sx & 1, j = y & 1, x0 = x - i, y0 = y - j;
    var h = (TB.hash("q" + (sx >> 1) + "," + by) >>> 5) % 100;
    if (h >= 8 + 22 * drift(x0, y0) || !TB.has("terrain/grassb_0_00")) return null;
    if (!grassy(x0, y0) || !grassy(x0 + 1, y0) || !grassy(x0, y0 + 1) || !grassy(x0 + 1, y0 + 1)) return null;
    return "terrain/grassb_" + (h % 3) + "_" + i + j;
  }
  function grassKey(x, y, v) {
    if (!TB.has("terrain/grass_7")) return "terrain/grass_" + (v % 4);
    var quiet = 62 - 44 * drift(x, y);
    return "terrain/grass_" + (v < quiet ? v & 1 : v < quiet + 28 ? 2 + (v & 1) : 4 + (v % 4));
  }

  // The courtyard. A border course of darker setts runs round its outer ring; a lane three tiles wide, worn
  // pale, runs from the gate (x = 48) up to the temple door; moss and cracks keep to the edges; and some slabs
  // are two courses high, which breaks up the long joint lines.
  function stoneDepth(x, y) {
    for (var k = 1; k <= 3; k++) {
      for (var oy = -k; oy <= k; oy++) for (var ox = -k; ox <= k; ox++) if (getT(x + ox, y + oy) !== STONE) return k;
    }
    return 4;
  }
  function stoneKey(x, y, v) {
    if (!TB.has("terrain/stone_edge_0")) return "terrain/stone_" + (v < 45 ? 0 : v < 88 ? 1 : 2);
    if ((x >= 47 && x <= 49) || ((x === 46 || x === 50) && v % 10 < 3)) return "terrain/stone_worn_" + (v & 1);
    var dep = stoneDepth(x, y);
    if (dep === 1) return "terrain/stone_edge_" + (v < 80 ? 0 : 1);
    if (v < (dep === 2 ? 26 : dep === 3 ? 10 : 2)) return "terrain/stone_2";
    return "terrain/stone_" + (v < 30 ? 3 : v < 66 ? 0 : 1);
  }

  function baseKey(t, x, y) {
    var v = variant(x, y, 100);
    switch (t) {
      case GRASS: return grassPatch(x, y) || grassKey(x, y, v);
      case MEADOW:
        // flowers in drifts: thick in some parts of a meadow, thin in others
        return grassPatch(x, y) || (v < 25 + 60 * drift(x + 40, y + 17) ? "terrain/meadow_" + (v % 3) : grassKey(x, y, (v * 7) % 100));
      case DIRT: return "terrain/dirt_" + (TB.has("terrain/dirt_2") ? v % 3 : v % 2);
      case STONE: return stoneKey(x, y, v);
      case COBBLE: return "terrain/cobble_" + (v % 2);
      case SAND: return "terrain/sand_" + (v % 2);
      case SNOW: return "terrain/snow_" + (v % 2);
      case ICE: return "terrain/ice_0";
      // long boards: each of the three boards in a tile row has a butt joint every fourth tile, staggered
      case WOOD: return "terrain/wood_" + (TB.has("terrain/wood_3") ? [0, 2, 1, 3][(x + 3 * y) & 3] : y % 2);
      case SOIL: return "terrain/soil_dry";
      case PINE: return "terrain/pine_" + (v % 2);
      case CLIFF: return "terrain/cliff_face";
      case WATER: case BRIDGE: return "terrain/water_0";
      case WALLTOP: return "structures/wall_top";
      case WALLFACE: return "structures/wall_face";
    }
    return "terrain/grass_0";
  }

  // ---------------------------------------------------------------- cast shadows
  // One shadow colour for the whole valley: the palette's "shadow" (#1c1420), the one that lies under the dogs.
  // The light comes from the top-left, so a thing throws a short shadow straight down and a touch to the right.
  // `a` is how dark it lies on ordinary ground, `snow` on snow and ice (bright ground: keep it gentle).
  var SHADE = (world.shade = { rgb: "28,20,32", a: 0.28, snow: 0.16 });
  // sprite key -> shapes, in pixels from the object's anchor (the middle of its foot line; +x east, +y south):
  //   ["e", cx, top, w, h]  a flat ellipse w wide and h tall, centred on cx, its first row at `top`
  //   ["r", x, y, w, h]     a rectangle
  //   ["b", x0, x1, d, up]  a box standing on x0..x1: a strip d px deep under its foot, pushed d px east,
  //                         and a wedge d px wide lying along the ground on its east side, `up` px long
  // A key that is not listed casts nothing (flowers, grass, ferns, reeds, things painted flat on the ground).
  var TREE = [["e", 2, -5, 26, 9]], CONIFER = [["e", 2, -5, 27, 8]], LOW = [["e", 2, -3, 16, 6]], FOOT = [["e", 2, -2, 10, 4]];
  var POT = [["e", 2, -2, 12, 4]], HOUSE = [["b", -29, 28, 3, 30]];
  // the fence: each rail throws its own line, with light between them, and each post a short slant
  var FPOST = [["r", -1, 1, 4, 1], ["r", 0, 2, 4, 1], ["r", 1, 3, 4, 1], ["r", 2, 4, 4, 1], ["r", 3, 5, 4, 1]];
  var SHADOWS = (world.shadows = {
    "nature/tree_0": TREE, "nature/tree_1": TREE, "nature/tree_blossom": TREE,
    "nature/pine_0": CONIFER, "nature/pine_1": CONIFER, "nature/snow_pine": CONIFER,
    "nature/bush_0": LOW, "nature/bush_1": LOW, "nature/berry_bush": LOW, "nature/berry_bush_empty": LOW,
    "nature/rock_0": LOW, "nature/rock_1": LOW, "nature/snow_rock": LOW, "nature/stump": [["e", 2, -3, 18, 6]],
    "nature/boulder": [["e", 3, -5, 32, 9]], "nature/log": [["e", 3, -4, 32, 7]], "nature/yak_0": [["e", 4, -4, 40, 8]],
    "nature/mushroom": [["e", 1, -1, 9, 3]], "nature/pinecone_ground": [["e", 1, -1, 9, 3]],
    "items/stick": [["e", 0, -2, 13, 3]], "items/apple": [["e", 1, -1, 13, 3]], "items/river_stone": [["e", 1, -4, 10, 3]],
    "structures/lantern_off": LOW, "structures/brazier_0": LOW, "structures/offering_0": LOW, "structures/barrel": LOW, "structures/snow_tibbie": [["e", 2, -3, 18, 6]],
    "structures/campfire_0": [["e", 0, -2, 16, 4]], "structures/radio": [["e", 2, -2, 18, 4]],
    "structures/dog_bed": [["e", 2, -7, 29, 10]], "structures/cushion_red": [["e", 1, -3, 15, 5]],
    "structures/cushion_blue": [["e", 1, -3, 15, 5]], "structures/cushion_gold": [["e", 1, -3, 15, 5]],
    "structures/crate": [["b", -6, 5, 2, 6]], "structures/basket_beans": [["e", 2, -2, 15, 4]],
    "structures/signpost": FOOT, "structures/mailbox": FOOT, "structures/scarecrow": [["e", 2, -2, 13, 4]],
    "structures/signpost_bare": FOOT, "structures/signpost_snow": FOOT, "structures/mailbox_bare": FOOT,
    "structures/scarecrow_bare": [["e", 2, -2, 13, 4]], "structures/flag_post": [["e", -1, -2, 11, 4], ["r", 4, 0, 5, 1]],
    "structures/flowerpot_0": POT, "structures/flowerpot_1": POT, "structures/prayer_wheel_0": POT, "structures/stool": POT,
    "structures/flagpole": [["e", -1, -2, 11, 4], ["r", 4, 0, 7, 1]],
    "structures/bench": [["r", -11, -1, 26, 3]], "structures/noticeboard": [["r", -10, -1, 25, 3]],
    "structures/pingpong_table": [["r", -18, -4, 41, 6]], "structures/table": POT, "structures/well": [["e", 3, -5, 28, 9]],
    "structures/table_umbrella": [["e", 3, -6, 30, 10]],
    "structures/house_0": HOUSE, "structures/house_1": [["b", -26, 25, 3, 30]], "structures/house_2": [["b", -30, 29, 3, 30]],
    "structures/cafe": [["b", -39, 38, 3, 30]], "structures/temple": [["b", -54, 53, 4, 38]],
    "structures/stall": [["b", -22, 21, 2, 12]], "structures/stupa": [["b", -15, 14, 2, 8]], "structures/stupa_snow": [["b", -15, 14, 2, 8]], "structures/tent": [["b", -15, 14, 2, 6]],
    "structures/fence_h": [["r", -8, 1, 16, 2], ["r", -8, 4, 16, 2]].concat(FPOST),
    "structures/fence_h_l": [["r", -2, 1, 10, 2], ["r", 1, 4, 7, 2]].concat(FPOST),
    "structures/fence_h_r": [["r", -8, 1, 7, 2], ["r", -8, 4, 12, 2]].concat(FPOST),
    "structures/fence_v": [["r", 2, -14, 2, 16]].concat(FPOST), "structures/fence_v_n": [["r", 2, 0, 2, 2]].concat(FPOST),
    "structures/fence_post": FPOST,
    "season/tree": [["e", 2, -5, 24, 8]],
  });

  // fill the shapes with whatever fillStyle the context has (fillRect only, so anything that can fill can take it)
  function castShapes(ctx, shapes, ox, oy) {
    var i, j, s, k, half, x0;
    for (i = 0; i < shapes.length; i++) {
      s = shapes[i];
      if (s[0] === "e") {
        for (j = 0; j < s[4]; j++) {
          k = ((j + 0.5) / s[4]) * 2 - 1;
          half = (s[3] / 2) * Math.sqrt(1 - k * k);
          x0 = Math.round(ox + s[1] - half);
          ctx.fillRect(x0, oy + s[2] + j, Math.max(1, Math.round(ox + s[1] + half) - x0), 1);
        }
      } else if (s[0] === "b") {
        ctx.fillRect(ox + s[1] + s[3], oy + 1, s[2] - s[1] + 1, s[3]);
        for (j = 0; j < s[3]; j++) ctx.fillRect(ox + s[2] + 1 + j, oy - s[4] + j + 1, 1, s[4] - j);
      } else ctx.fillRect(ox + s[1], oy + s[2], s[3], s[4]);
    }
  }
  function shadowOf(o) { return o.shadow === false ? null : o.shadow || SHADOWS[o.key] || null; }
  // Things that stay put for good have their shadow baked into the ground. Things that come and go (forage that
  // is picked up, decorations, the December tree) get theirs drawn each frame by world.drawShadows.
  function bakesShadow(o) { return !o.dynamic && !(o.forageId && !(o.act && o.act.emptyKey)); }
  // how dark a shadow lies on this tile: nothing on water (redrawn every frame) or up a rock face, less on snow
  world.shadeAlpha = function (tx, ty) {
    var t = getT(tx, ty);
    if (t === WATER || t === CLIFF || t === WALLFACE) return 0;
    return t === SNOW || t === ICE ? SHADE.snow : SHADE.a;
  };
  // Every baked shadow, filled solid. renderGround lays the result over the ground once, at one strength, so
  // shadows that overlap (a stand of trees, a fence beside a house) do not add up to a dark blot.
  world.shadowMask = function (ctx) {
    var x, y, t, i, o, s;
    ctx.fillStyle = "rgb(" + SHADE.rgb + ")";
    for (y = 1; y < H; y++) for (x = 0; x < W; x++) {
      t = getT(x, y);
      // the raised deck, and the foot of a cliff or of the wall
      if (t !== WOOD && getT(x, y - 1) === WOOD) ctx.fillRect(x * T, y * T, T, 3);
      if ((t === CLIFF || t === WALLFACE) && getT(x, y + 1) !== CLIFF && getT(x, y + 1) !== WALLFACE) ctx.fillRect(x * T, (y + 1) * T, T, 3);
    }
    for (i = 0; i < world.objects.length; i++) {
      o = world.objects[i]; s = shadowOf(o);
      if (!s || !bakesShadow(o)) continue;
      castShapes(ctx, s, o.x, o.y);
      o.shaded = true;
    }
  };
  // the shadows that are not baked: call before drawing the objects themselves. objs: world.visibleObjects(cam)
  world.drawShadows = function (ctx, objs, cam) {
    var i, o, s, a;
    for (i = 0; i < objs.length; i++) {
      o = objs[i];
      if (o.shaded || o.layer === 2) continue;
      s = shadowOf(o);
      if (!s) continue;
      a = world.shadeAlpha(o.tx, o.ty);
      if (!a) continue;
      ctx.fillStyle = "rgba(" + SHADE.rgb + "," + a + ")";
      castShapes(ctx, s, o.x - cam.x, o.y - cam.y);
    }
  };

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
        // the rock face is one strip 6 tiles wide and 3 high that darkens toward its foot: pick by column and by
        // how far above the foot this tile is, so a lower cliff is the lower part of the same rock
        var up = 0;
        while (up < 2 && getT(x, y + up + 1) === CLIFF) up++;
        var ck = "terrain/cliff_" + (x % 6) + "_" + (2 - up);
        if (TB.has(ck)) key = ck;
      }
      if (!TB.has(key)) { g.fillStyle = FALLBACK[t] || "#5fb04a"; g.fillRect(x * T, y * T, T, T); }
      else TB.spr(g, key, x * T, y * T, { tl: true });
    }
    // fringes and banks
    var DIRS = [["n", 0, -1], ["e", 1, 0], ["s", 0, 1], ["w", -1, 0]];
    var DIAG = [["ne", 1, -1], ["nw", -1, -1], ["se", 1, 1], ["sw", -1, 1]];
    var i, d, nt, fkey;
    // One set of edge pieces on the tile x,y, wherever test(neighbour terrain, nx, ny) holds: the four sides, a
    // nub where only the diagonal neighbour passes, and (if the sheet has it) a rounded inside corner where both
    // sides at a corner pass. emit(key) keeps the piece for drawGround.
    function edges(x, y, set, test, emit) {
      var n = [], k;
      for (k = 0; k < 4; k++) {
        n[k] = test(getT(x + DIRS[k][1], y + DIRS[k][2]), x + DIRS[k][1], y + DIRS[k][2]);
        if (n[k]) emit("terrain/" + set + "_" + DIRS[k][0]);
      }
      for (k = 0; k < 4; k++) {
        var dg = DIAG[k], a = n[dg[2] < 0 ? 0 : 2], b = n[dg[1] > 0 ? 1 : 3];
        if (a && b) { if (TB.has("terrain/" + set + "_in_" + dg[0])) emit("terrain/" + set + "_in_" + dg[0]); }
        else if (!a && !b && test(getT(x + dg[1], y + dg[2]), x + dg[1], y + dg[2])) emit("terrain/" + set + "_" + dg[0]);
      }
    }
    function wet(tt) { return tt === WATER || tt === BRIDGE; }
    // deep water: two tiles or more from any shore. Shown a step darker, with a soft outline.
    var deep = (world.waterDeep = new Uint8Array(W * H));
    var phase = (world.waterPhase = new Uint8Array(W * H));
    var hasDeep = TB.has("terrain/water_deep_0") && TB.has("terrain/shoalf_n");
    for (y = 0; y < H; y++) for (x = 0; x < W; x++) {
      if (getT(x, y) !== WATER) continue;
      var far = hasDeep;
      for (var oy = -2; oy <= 2 && far; oy++) for (var ox = -2; ox <= 2; ox++) if (ox * ox + oy * oy <= 5 && !wet(getT(x + ox, y + oy))) { far = false; break; }
      deep[idx(x, y)] = far ? 1 : 0;
      // each tile runs its four frames from its own starting point, in slow slanting bands with a little
      // disorder, so the glints travel across a lake and it does not blink as one sheet
      phase[idx(x, y)] = (Math.floor(x * 0.4 + y * 0.65 + 1.4 * Math.sin(x * 0.7 + y * 0.45)) + (variant(x, y, 4) === 0 ? 1 : 0)) & 3;
    }
    var SETS = ["sandf", "pinef", "grassf", "snowf"]; // low to high, so the higher ground lies over the lower
    world.waterDeco = {};
    for (y = 0; y < H; y++) for (x = 0; x < W; x++) {
      t = getT(x, y);
      var p = PRIO[t];
      if (p === 9) continue;
      if (wet(t)) {
        var deco = [];
        var push = function (key) { deco.push(key); };
        // the bridge's shadow on the river: a band of darker water, under the bank edges
        if (t === WATER && getT(x, y - 1) === BRIDGE && TB.has("structures/bridge_shadow")) deco.push("structures/bridge_shadow");
        if (deep[idx(x, y)]) edges(x, y, "shoalf", function (tt, nx, ny) { return tt === WATER && !deep[idx(nx, ny)]; }, push);
        // an earth bank against everything but sand and ice, which slope straight into the water: there, a line of surf
        edges(x, y, "bank", function (tt) { return !wet(tt) && tt !== SAND && tt !== ICE; }, push);
        if (TB.has("terrain/surf_n")) edges(x, y, "surf", function (tt) { return tt === SAND; }, push);
        // then the land itself runs a little way out over the bank
        for (i = 0; i < SETS.length; i++) edges(x, y, SETS[i], function (tt) { return FRINGE[tt] === SETS[i]; }, push);
        if (deco.length) world.waterDeco[idx(x, y)] = deco;
        continue;
      }
      for (i = 0; i < 4; i++) {
        d = DIRS[i]; nt = getT(x + d[1], y + d[2]);
        fkey = "terrain/" + FRINGE[nt] + "_" + d[0];
        if (PRIO[nt] > p && FRINGE[nt] && PRIO[nt] !== 9 && TB.has(fkey)) TB.spr(g, fkey, x * T, y * T, { tl: true });
      }
      for (i = 0; i < 4; i++) {
        d = DIAG[i]; nt = getT(x + d[1], y + d[2]);
        fkey = "terrain/" + FRINGE[nt] + "_" + d[0];
        if (PRIO[nt] > p && FRINGE[nt] && PRIO[nt] !== 9 && !(PRIO[getT(x + d[1], y)] > p) && !(PRIO[getT(x, y + d[2])] > p) && TB.has(fkey)) {
          TB.spr(g, fkey, x * T, y * T, { tl: true });
        }
      }
    }
    // lips above cliffs, the cliff's foot, the deck's edge, parapet (the deck edge and cliff foot SHADOWS are part
    // of the shadow pass below)
    for (y = 1; y < H; y++) for (x = 0; x < W; x++) {
      t = getT(x, y);
      if (t === CLIFF && getT(x, y - 1) !== CLIFF) {
        // the lip: turf hanging over the rock's edge, or snow where there is snow above (it is an overlay, 20 px
        // tall: the ground tile above shows through its upper part, and its last 4 rows shade the top of the face)
        var lip = "terrain/cliff_lip_" + (getT(x, y - 1) === SNOW ? "s" : "g") + (x % 3);
        if (!TB.has(lip)) lip = "terrain/cliff_top";
        if (TB.has(lip)) TB.spr(g, lip, x * T, (y - 1) * T, { tl: true });
      }
      if (t === CLIFF && getT(x, y + 1) !== CLIFF) {
        // the foot: the ground below climbs a few pixels up the rock, in the cliff's own shadow
        var below = getT(x, y + 1);
        var fk = below === GRASS || below === MEADOW ? "g" : below === PINE ? "p" : below === SNOW ? "s" : "";
        if (fk && TB.has("terrain/cliff_foot_" + fk + (x % 3))) TB.spr(g, "terrain/cliff_foot_" + fk + (x % 3), x * T, y * T, { tl: true });
      }
      if (t === WOOD && TB.has("terrain/deck_s")) {
        // the deck's own edge: a fascia board along the front, a shaded east side, a lit west end
        for (i = 0; i < 4; i++) if (getT(x + DIRS[i][1], y + DIRS[i][2]) !== WOOD) TB.spr(g, "terrain/deck_" + DIRS[i][0], x * T, y * T, { tl: true });
      }
      if (t === WALLFACE && getT(x, y - 1) === WALLTOP && x !== 48) TB.spr(g, "structures/wall_crenel", x * T, y * T - 4, { tl: true });
      // the lookout walk is the top of the wall, not more courtyard: a low plaster kerb runs along its back edge,
      // open where the worn lane comes through to the gate stair, and the walk's two ends are closed off
      if (t === WALLTOP && TB.has("structures/wall_rim_n")) {
        if (x < 47 || x > 49) TB.spr(g, "structures/wall_rim_n", x * T, y * T, { tl: true });
        if (getT(x - 1, y) !== WALLTOP && TB.has("structures/wall_rim_w")) TB.spr(g, "structures/wall_rim_w", x * T, y * T, { tl: true });
        if (getT(x + 1, y) !== WALLTOP && TB.has("structures/wall_rim_e")) TB.spr(g, "structures/wall_rim_e", x * T, y * T, { tl: true });
      }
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
    // cast shadows: all of them filled solid into a mask, then the mask laid over the ground tile by tile
    // (in runs of equal strength), before the flat things, which lie on top of any shadow
    var mask = document.createElement("canvas");
    mask.width = W * T; mask.height = H * T;
    world.shadowMask(mask.getContext("2d"));
    for (y = 0; y < H; y++) {
      for (x = 0; x < W; x++) {
        var sa = world.shadeAlpha(x, y), run = x;
        while (x + 1 < W && world.shadeAlpha(x + 1, y) === sa) x++;
        if (sa > 0) { g.globalAlpha = sa; g.drawImage(mask, run * T, y * T, (x - run + 1) * T, T, run * T, y * T, (x - run + 1) * T, T); }
      }
    }
    g.globalAlpha = 1;
    // one tile of the mask for each garden plot, in plot order: play.js lays it back over a watered plot, whose
    // wet tile covers the baked shadow
    var ps = (world.plotShade = document.createElement("canvas"));
    ps.width = Math.max(1, world.plots.length) * T; ps.height = T;
    var pg = ps.getContext("2d");
    world.plots.forEach(function (p) { pg.drawImage(mask, p.tx * T, p.ty * T, T, T, p.i * T, 0, T, T); });
    // flat things never change: bake them in. Those that lie on sand, snow or ice (the beach towel) are noted in
    // world.flatBoxes, in world pixels, so that no paw print is left on top of them.
    world.flatBoxes = [];
    world.objects.forEach(function (o) {
      if (o.layer === 0 && !o.frames && !o.dynamic) {
        TB.spr(g, o.key, o.x, o.y); o.baked = true;
        var ft = getT(o.tx, o.ty), ff = TB.frame(o.key);
        if (ff && (ft === SAND || ft === SNOW || ft === ICE)) world.flatBoxes.push({ x: Math.round(o.x) - ff.ax, y: Math.round(o.y) - ff.ay, w: ff.w, h: ff.h });
      }
    });
    world.ground = c;
  };

  var FALLBACK = {};
  FALLBACK[GRASS] = "#5fb04a"; FALLBACK[MEADOW] = "#6fba50"; FALLBACK[DIRT] = "#b6824f"; FALLBACK[STONE] = "#b6b2b8";
  FALLBACK[COBBLE] = "#a8997f"; FALLBACK[SAND] = "#f0dca6"; FALLBACK[SNOW] = "#dde9f5"; FALLBACK[WATER] = "#4b9bd8";
  FALLBACK[WOOD] = "#b5804c"; FALLBACK[SOIL] = "#6e452f"; FALLBACK[PINE] = "#2b6f4c"; FALLBACK[CLIFF] = "#6b6876";
  FALLBACK[ICE] = "#b9cee6"; FALLBACK[WALLFACE] = "#e8decb"; FALLBACK[WALLTOP] = "#b6b2b8"; FALLBACK[BRIDGE] = "#8f5e3a";

  var WATER_KEYS = ["terrain/water_0", "terrain/water_1", "terrain/water_2", "terrain/water_3"];
  var WATER_DEEP = ["terrain/water_deep_0", "terrain/water_deep_1", "terrain/water_deep_2", "terrain/water_deep_3"];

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
    var phase = world.waterPhase, deep = world.waterDeep;
    var cx = Math.floor(cam.x), cy = Math.floor(cam.y);
    for (var y = y0; y <= y1; y++) for (var x = x0; x <= x1; x++) {
      var k = idx(x, y);
      if (ter[k] !== WATER) continue;
      // every tile keeps its own time (world.waterPhase), and deep water is a step darker
      TB.spr(ctx, (deep && deep[k] ? WATER_DEEP : WATER_KEYS)[phase ? (frame + phase[k]) & 3 : frame], x * T - cx, y * T - cy, { tl: true });
      var deco = world.waterDeco[k];
      if (deco) for (var i = 0; i < deco.length; i++) TB.spr(ctx, deco[i], x * T - cx, y * T - cy, { tl: true });
    }
  };

  // mist over places you cannot go yet
  world.drawMist = function (ctx, cam, time) {
    if (TB.debugUnlock) return;
    // read the pack once a frame (not world.locked per tile: that counts the pack every call)
    var pack = TB.packSize();
    var vw = TB.view.w, vh = TB.view.h;
    var x0 = Math.max(0, Math.floor(cam.x / T)), x1 = Math.min(W - 1, Math.floor((cam.x + vw) / T));
    var y0 = Math.max(0, Math.floor(cam.y / T)), y1 = Math.min(H - 1, Math.floor((cam.y + vh) / T));
    var cx = Math.floor(cam.x), cy = Math.floor(cam.y);
    for (var y = y0; y <= y1; y++) for (var x = x0; x <= x1; x++) {
      if (!(world.zoneAt(x, y).need > pack)) continue;
      var edge = !(world.zoneAt(x - 1, y).need > pack) || !(world.zoneAt(x + 1, y).need > pack) || !(world.zoneAt(x, y - 1).need > pack) || !(world.zoneAt(x, y + 1).need > pack);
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
