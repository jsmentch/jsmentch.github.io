/* Little Lions: static data. Coats, items, crops, shops, loot.
   The roster and the script live in data-roster.js. */
(function () {
  "use strict";
  var TB = window.TB;
  var D = (TB.data = TB.data || {});

  // ---------------------------------------------------------------- coats
  // Default role colours of the tibbie sheet (tools/tibbies/px.py TIB). Do not edit one without the other.
  var ROLE = {
    A: "#f2b868", B: "#dc8f43", D: "#b0622a",
    V: "#dd8f43", v: "#b1622a",   // belly: body mid and dark unless the dog has a white belly
    H: "#f0b666", I: "#da8d42", J: "#ae6029",
    E: "#a8542b", F: "#78371f",
    M: "#75605a", N: "#3e3032",
    W: "#fff4dc", X: "#e6d0a8",
    S: "#fff3db", s: "#e5cfa7",
    T: "#f8dca4", U: "#e2b676",
    n: "#1a1216",
  };
  D.ROLE = ROLE;

  // body/head: [light, mid, dark]; ears, mask, white, tail, plain (muzzle when there is no mask): [light, shade]
  D.coats = {
    gold:      { name: "Gold",          body: ["#f2b868", "#dc8f43", "#b0622a"], ears: ["#a8542b", "#78371f"], mask: ["#75605a", "#3e3032"], white: ["#fff4dc", "#e6d0a8"], tail: ["#f8dca4", "#e2b676"], plain: ["#f6d39a", "#e0a863"] },
    red:       { name: "Red",           body: ["#e8935a", "#c8642f", "#8f3f1e"], ears: ["#8a3a1c", "#5e2414"], mask: ["#6a4a44", "#3a2628"], white: ["#fff0d8", "#e8cba4"], tail: ["#f0c08a", "#d99a5c"], plain: ["#f0b888", "#d68a54"] },
    sable:     { name: "Sable",         body: ["#dba566", "#b0763e", "#74462a"], ears: ["#5a3a2c", "#372420"], mask: ["#54423e", "#2c2224"], white: ["#fbeccd", "#dcc39b"], tail: ["#e6c58c", "#96673f"], plain: ["#e4bd88", "#b98a55"] },
    cream:     { name: "Cream",         body: ["#fff1d2", "#f0d8a8", "#d2ae78"], ears: ["#e2b67c", "#ba8c58"], mask: ["#b8a08c", "#7a6660"], white: ["#fffaf0", "#f0e2c4"], tail: ["#fffaf0", "#f0dcb4"], plain: ["#fff6e0", "#f0dcb4"] },
    white:     { name: "White",         body: ["#ffffff", "#ebe7e6", "#c6c2cc"], ears: ["#efe2d2", "#cbbcae"], mask: ["#c9c2c8", "#8e8690"], white: ["#ffffff", "#e6e2e6"], tail: ["#ffffff", "#e2dee4"], plain: ["#ffffff", "#e6e2e6"] },
    black:     { name: "Black",         body: ["#6c6676", "#48434f", "#2e2a35"], ears: ["#3a3542", "#221e28"], mask: ["#3a3542", "#221e28"], white: ["#fff4dc", "#e6d0a8"], tail: ["#7c7686", "#48434f"], plain: ["#5a5564", "#3a3542"], nose: "#120d12" },
    blacktan:  { name: "Black and tan", body: ["#6c6676", "#48434f", "#2e2a35"], ears: ["#3a3542", "#221e28"], mask: ["#e0a25c", "#b97436"], white: ["#eab06a", "#c4803e"], tail: ["#7c7686", "#48434f"], plain: ["#e0a25c", "#b97436"] },
    parti:     { name: "Parti-colour",  body: ["#ffffff", "#ebe7e6", "#c6c2cc"], head: ["#f2b868", "#dc8f43", "#b0622a"], ears: ["#a8542b", "#78371f"], mask: ["#75605a", "#3e3032"], white: ["#ffffff", "#e6e2e6"], tail: ["#ffffff", "#e2dee4"], plain: ["#ffffff", "#e6e2e6"] },
    silver:    { name: "Silver sable",  body: ["#dedade", "#aeaab4", "#7c7884"], ears: ["#625c68", "#3c3742"], mask: ["#5a5460", "#34303a"], white: ["#fbf8fb", "#dcd8de"], tail: ["#f4f0f4", "#bcb8c0"], plain: ["#eeeaee", "#c4c0c8"] },
    chocolate: { name: "Chocolate",     body: ["#b47c54", "#8c5838", "#603a26"], ears: ["#603a26", "#40261a"], mask: ["#5a3a2c", "#3a241c"], white: ["#fbe8c8", "#dcc098"], tail: ["#cc9c6c", "#9c6c46"], plain: ["#c8946a", "#a06e48"], nose: "#4a2c20" },
    // François's own coat, from his photos: fox red, with a white chest, belly and feet. Not in the coat picker.
    fox:       { name: "Fox red",       body: ["#f0a253", "#d67b33", "#a3521f"], ears: ["#bf682b", "#8b431e"], mask: ["#7d6d69", "#40332f"], white: ["#fffaf2", "#e8dccb"], tail: ["#f4bd7e", "#d9823c"], plain: ["#f4c08a", "#dc9354"], hidden: true },
  };
  D.coatIds = Object.keys(D.coats).filter(function (id) { return !D.coats[id].hidden; });

  // role -> colour mapping for one dog
  D.coatMapping = function (coatId, markings) {
    var c = D.coats[coatId] || D.coats.gold;
    var mk = markings || {};
    var head = c.head || c.body;
    var m = {};
    m[ROLE.A] = c.body[0]; m[ROLE.B] = c.body[1]; m[ROLE.D] = c.body[2];
    m[ROLE.H] = head[0]; m[ROLE.I] = head[1]; m[ROLE.J] = head[2];
    m[ROLE.E] = c.ears[0]; m[ROLE.F] = c.ears[1];
    var mz = mk.mask ? c.mask : c.plain;
    m[ROLE.M] = mz[0]; m[ROLE.N] = mz[1];
    var bib = mk.bib ? c.white : [c.body[0], c.body[1]];
    m[ROLE.W] = bib[0]; m[ROLE.X] = bib[1];
    var socks = mk.socks ? c.white : [c.body[0], c.body[1]];
    m[ROLE.S] = socks[0]; m[ROLE.s] = socks[1];
    var belly = mk.belly ? c.white : [c.body[1], c.body[2]];
    m[ROLE.V] = belly[0]; m[ROLE.v] = belly[1];
    m[ROLE.T] = c.tail[0]; m[ROLE.U] = c.tail[1];
    if (c.nose) m[ROLE.n] = c.nose;
    return m;
  };

  // ---------------------------------------------------------------- things a dog wears
  // A collar and a flower crown are painted straight onto the dog's own sheet, so they follow the
  // head through every pose. Where they go is read off the role colours of each frame: the crown
  // sits along the top of the skull, the collar on the fur just under the outline of the head.
  var OUTLINE = "#2b1d2a";
  var COLLARS = { green: ["#4db257", "#2f7d3d"], red: ["#d24f40", "#9a3028"], blue: ["#4a8fd0", "#2f5f9a"] };
  var TAG = "#f8d860";
  var CROWN = { P: ["#f6a8bc", "#e0708e"], Y: ["#fbe27a", "#e9b93c"], g: ["#4a9f4c", "#4a9f4c"] };
  var roleData = null;
  function rgbKey(hex) { return parseInt(hex.slice(1), 16); }
  function wornPixels() {
    if (roleData) return roleData;
    var sh = TB.sheets.tibbie, c = document.createElement("canvas");
    c.width = sh.img.width; c.height = sh.img.height;
    var x = c.getContext("2d");
    x.drawImage(sh.img, 0, 0);
    var d;
    try { d = x.getImageData(0, 0, c.width, c.height).data; } catch (e) { return null; }
    // 1 outline, 2 skull, 3 rest of the head, 4 body fur, 0 anything else
    var cls = {}, n = c.width * c.height, map = new Uint8Array(n), i;
    cls[rgbKey(OUTLINE)] = 1;
    ["H", "I", "J"].forEach(function (r) { cls[rgbKey(ROLE[r])] = 2; });
    ["E", "F", "M", "N", "n"].forEach(function (r) { cls[rgbKey(ROLE[r])] = 3; });
    cls[rgbKey("#1f1418")] = 3; cls[rgbKey("#fffdf8")] = 3; cls[rgbKey("#f08a9a")] = 3; // eye, its glint, tongue
    ["A", "B", "D", "W", "X"].forEach(function (r) { cls[rgbKey(ROLE[r])] = 4; });
    var shade = {};
    ["B", "D", "X"].forEach(function (r) { shade[rgbKey(ROLE[r])] = 1; });
    var dark = new Uint8Array(n);
    for (i = 0; i < n; i++) {
      if (!d[i * 4 + 3]) continue;
      var k = (d[i * 4] << 16) | (d[i * 4 + 1] << 8) | d[i * 4 + 2];
      map[i] = cls[k] || 0;
      if (shade[k]) dark[i] = 1;
    }
    roleData = { map: map, dark: dark, w: c.width, h: c.height };
    return roleData;
  }

  function paintWorn(canvas, mk) {
    var rd = wornPixels(), sh = TB.sheets.tibbie;
    if (!rd || !canvas.getContext) return;
    var g = canvas.getContext("2d"), W = rd.w, map = rd.map;
    function at(x, y, f) { return x < f.x || y < f.y || x >= f.x + f.w || y >= f.y + f.h ? 0 : map[y * W + x]; }
    function dot(x, y, color) { g.fillStyle = color; g.fillRect(x, y, 1, 1); }
    Object.keys(sh.frames).forEach(function (name) {
      var f = sh.frames[name], big = f.w >= 32, x, y, i;
      if (mk.collar) {
        var col = COLLARS[mk.collar] || COLLARS.green, run = null, best = null, hits = [];
        for (y = f.y + 2; y < f.y + f.h; y++) {
          run = null;
          for (x = f.x; x <= f.x + f.w; x++) {
            var up2 = at(x, y - 2, f), on = at(x, y, f) === 4 && at(x, y - 1, f) === 1 && (up2 === 2 || up2 === 3 || (up2 === 1 && at(x, y - 3, f) >= 2 && at(x, y - 3, f) <= 3));
            if (on) {
              hits.push(x, y);
              if (!run) run = { x: x, y: y, n: 0 };
              run.n++;
            } else if (run) { if (!best || run.n > best.n) best = run; run = null; }
          }
        }
        if (big && best) {
          // a portrait: one straight band across the neck, under the chin, from ear to ear
          var a = best.x, b = best.x + best.n - 1;
          while (at(a - 1, best.y, f) === 4) a--;
          while (at(b + 1, best.y, f) === 4) b++;
          for (x = a; x <= b; x++) { dot(x, best.y, col[0]); if (at(x, best.y + 1, f) === 4) dot(x, best.y + 1, col[1]); }
        } else {
          for (i = 0; i < hits.length; i += 2) dot(hits[i], hits[i + 1], col[rd.dark[hits[i + 1] * W + hits[i]] ? 1 : 0]);
        }
        // a little gold tag hangs from the middle of a collar seen from the front
        if (best && best.n >= 6) {
          var tx = best.x + (best.n >> 1) - 1, ty = best.y + (big ? 2 : 1);
          for (x = tx; x < tx + 2; x++) for (y = ty; y < ty + (big ? 2 : 1); y++) if (at(x, y, f) === 4) dot(x, y, TAG);
        }
      }
      if (mk.crown) {
        var top = -1, cols = [], x0 = -1, x1 = -1;
        for (y = f.y; y < f.y + f.h && top < 0; y++) for (x = f.x; x < f.x + f.w; x++) if (map[y * W + x] === 2) { top = y; break; }
        if (top < 0) return;
        var reach = big ? 2 : 1;
        for (x = f.x; x < f.x + f.w; x++) {
          var yc = -1;
          for (y = top; y <= top + reach; y++) if (map[y * W + x] === 2) { yc = y; break; }
          cols.push(yc);
          if (yc >= 0) { if (x0 < 0) x0 = x; x1 = x; }
        }
        var cx = (x0 + x1) / 2, PAT = ["Y", "g", "P", "P", "g", "Y", "g", "P"];
        for (x = x0; x <= x1; x++) {
          var yy = cols[x - f.x];
          if (yy < 0) continue;
          var k = Math.floor(Math.abs(x - cx) / (big ? 2 : 1)), kind = PAT[Math.min(k, PAT.length - 1)], c2 = CROWN[kind];
          if (big) dot(x, yy, c2[1]);
          dot(x, yy - 1, kind === "g" ? c2[0] : c2[big ? 0 : 1]);
          if (kind !== "g") { dot(x, yy - 2, c2[0]); if (big) dot(x, yy - 3, c2[0]); }
        }
      }
    });
  }

  var coatSheets = {};
  // The tibbie sheet recoloured for a coat. Returns an image usable as opts.img in TB.spr.
  TB.coatImage = function (coatId, markings) {
    var mk = markings || {};
    var k = coatId + (mk.mask ? "m" : "") + (mk.socks ? "s" : "") + (mk.bib ? "b" : "") + (mk.belly ? "y" : "") + (mk.crown ? "c" : "") + (mk.collar ? "k" + mk.collar : "");
    if (coatSheets[k]) return coatSheets[k];
    var sh = TB.sheets.tibbie;
    if (!sh) return null;
    coatSheets[k] = TB.recolorImage(sh.img, D.coatMapping(coatId, mk));
    if (mk.crown || mk.collar) paintWorn(coatSheets[k], mk);
    return coatSheets[k];
  };

  // ---------------------------------------------------------------- items
  // kind: food, toy, find, seed, crop, decor, gear, gift
  function it(name, desc, kind, buy, sell, extra) {
    var o = { name: name, desc: desc, kind: kind, buy: buy || 0, sell: sell || 0 };
    if (extra) Object.keys(extra).forEach(function (k) { o[k] = extra[k]; });
    return o;
  }
  D.items = {
    green_bean: it("Green bean", "Crisp. François's favourite thing in the world.", "crop", 0, 6),
    carrot: it("Carrot", "Crunchy, and fun to carry.", "crop", 0, 5),
    pumpkin: it("Pumpkin", "Bigger than a tibbie.", "crop", 0, 30),
    sunflower: it("Sunflower", "Follows the sun, like a dog on a windowsill.", "crop", 0, 18),
    bean_seeds: it("Bean seeds", "Plant in the garden. Ready in a few minutes.", "seed", 5, 1, { crop: "bean" }),
    carrot_seeds: it("Carrot seeds", "Quick to grow.", "seed", 4, 1, { crop: "carrot" }),
    pumpkin_seeds: it("Pumpkin seeds", "Slow, but worth it.", "seed", 10, 2, { crop: "pumpkin" }),
    sunflower_seeds: it("Sunflower seeds", "Tall and cheerful.", "seed", 8, 2, { crop: "sunflower" }),
    biscuit: it("Biscuit", "The currency of the valley.", "food"),
    bone: it("Bone", "A classic. Somebody buried it for a reason.", "find", 0, 8),
    tennis_ball: it("Tennis ball", "Slightly fuzzy. Extremely important. A toy to share with a tibbie; the one for the caves is on the trader's Cave gear shelf.", "toy", 30, 10),
    pingpong_ball: it("Ping-pong ball", "Small, fast, hard to hold in the mouth.", "toy", 12, 4),
    stick: it("Stick", "A good stick. Six, bound together, make a great stick.", "find", 0, 2),
    great_stick: it("Great stick", "Six good sticks bound into one. It sticks out both sides of anybody.", "gift", 0, 20),
    feather: it("Feather", "It tickles the nose.", "find", 0, 3),
    pinecone: it("Pinecone", "Crunchy and resinous.", "find", 0, 3),
    river_stone: it("River stone", "Smooth and cool from the water.", "find", 0, 4),
    old_boot: it("Old boot", "It smells of many adventures.", "find", 0, 6),
    bell: it("Bell", "A small brass bell with a clear voice.", "find", 35, 12),
    butter_tea: it("Butter tea", "Warm, salty, and good on a cold wall.", "food", 8, 2),
    momo: it("Momo", "A steamed dumpling. Disappears quickly.", "food", 12, 4),
    cheese: it("Cheese", "A wedge of hard mountain cheese.", "food", 15, 5),
    turkey: it("Roast turkey", "A whole plate of it. All meats are good meats.", "food", 25, 8),
    iced_coffee: it("Slomo coffee", "Iced and swirling. For the people, mostly.", "food", 18, 5),
    apple: it("Apple", "Fell from a tree. Finders keepers.", "find", 0, 3),
    berries: it("Berries", "Sweet, a bit tart.", "find", 0, 3),
    mushroom: it("Mushroom", "Smells like the forest floor.", "find", 0, 4),
    flower: it("Flower", "Eight make a flower crown.", "find", 0, 2),
    flower_crown: it("Flower crown", "Eight flowers, woven. Wear it and feel distinguished.", "gift", 0, 25),
    khata: it("Khata", "A white silk scarf, given with good wishes.", "gift", 30, 10),
    prayer_flag: it("Prayer flags", "A string of five colours. Place in the courtyard.", "decor", 45, 12, { decor: "flags" }),
    lantern: it("Stone lantern", "Glows at night. Place in the courtyard.", "decor", 60, 15, { decor: "lantern" }),
    cushion: it("Cushion", "A tibbie will sit on it within the hour.", "decor", 40, 10, { decor: "cushion" }),
    blanket: it("Blanket", "Soft. Smells like home.", "gift", 40, 10),
    dog_bed: it("Shaggy bed", "The good bed. Place in the courtyard.", "decor", 80, 20, { decor: "dog_bed" }),
    rug: it("Rug", "A woven rug for the courtyard.", "decor", 70, 18, { decor: "rug" }),
    flowerpot: it("Flower pot", "A pot of mountain flowers.", "decor", 30, 8, { decor: "flowerpot" }),
    squeaky_toy: it("Squeaky toy", "It squeaks. That is the whole point. A toy to share with a tibbie; the one for the caves is on the trader's Cave gear shelf.", "toy", 25, 8),
    sock: it("Sock", "Just the one. Stolen, probably.", "find", 0, 5),
    headphones: it("Headphones", "For an executive producer.", "gear", 0, 0),
    sunglasses: it("Sunglasses", "Very cool. Very dignified.", "gear", 45, 0),
    snowflake: it("Snowflake", "It has not melted, somehow.", "find", 0, 6),
    star: it("Fallen star", "Still warm. Found deep down.", "find", 0, 40),
    moonstone: it("Moonstone", "Cool to the paw. The trader works these into cave gear.", "find", 0, 0),
    letter: it("Old letter", "The ink has run, but it ends with a paw print.", "find", 0, 10),
    // things made by paw, out of finds and shopping, for somebody who asked (D.recipes)
    watch_supper: it("Watchman's supper", "Two butter teas, three momos and two bones, packed for a long night at a gate.", "gift", 0, 30),
    squeaky_duck: it("Squeaky duck", "A squeaky toy in a coat of four feathers. It squeaks. It also, very nearly, floats.", "gift", 0, 20),
    dream_catcher: it("Dream catcher", "A hoop of four sticks hung with six feathers. Bat one and they all swing.", "gift", 0, 20),
    rattle_sock: it("Rattle sock", "Three ping-pong balls knotted into a sock. It rolls, and it rattles.", "gift", 0, 20),
    cheese_board: it("Cheese board", "A wedge of cheese and two apples, set out as if for company.", "gift", 0, 25),
    wrapped_gift: it("Wrapped gift", "A bone and two flowers, folded into a white khata. The folding is half of it.", "gift", 0, 30),
    garden_basket: it("Crudités", "Four carrots and three green beans, raw, cut and laid out on a plate. Grown on purpose and come by honestly.", "gift", 0, 25),
    round_things: it("Bag of round things", "A tennis ball, two ping-pong balls, three apples and three lots of berries. Everything in it rolls.", "gift", 0, 30),
    bell_pole: it("Bell pole", "Two brass bells on a stick. Shake it and the whole valley has to know.", "gift", 0, 40),
    apple_basket: it("Apple basket", "Four apples, three lots of berries and three pinecones. Worth coming down a tree for.", "gift", 0, 20),
    sun_kit: it("Sunbathing kit", "Dark glasses, a blanket to lie on and a cold coffee. A full day's equipment.", "gift", 0, 40),
    stone_seat: it("Stone seat", "Eight river stones, dried and stacked flat. Somewhere clean to sit.", "gift", 0, 25),
    snow_coffee: it("Mountain coffee", "Two iced coffees packed in five snowflakes, so the ice lasts the climb.", "gift", 0, 25),
    warm_nest: it("Warm nest", "A blanket, a cushion and two socks, arranged. Turn round three times before use.", "gift", 0, 30),
    momo_lunch: it("Dumpling lunch", "Five hot momos and a butter tea. Count them before you set off.", "gift", 0, 25),
    garden_shears: it("Garden shears", "The gardener's own, lent for one job. Sharp. To be brought back.", "gift", 0, 0),
  };
  // ---------------------------------------------------------------- keepsakes
  // What each one was brought, they keep. Now and then, at rest and not out walking with you, they have it
  // out (play.js, keepTick): beside them, batted about (style "bat"), or sat on (style "under").
  // Metok is not here: the crown is on Metok's head for good.
  D.keeps = {
    gary: { item: "cheese_board" }, tashi: { item: "wrapped_gift" }, tsampa: { item: "garden_basket" },
    kevin: { item: "round_things", style: "bat" }, senge: { item: "bell_pole" }, pickle: { item: "apple_basket" },
    noodle: { item: "old_boot", style: "bat" }, nyima: { item: "sun_kit" }, pema: { item: "stone_seat", style: "under" },
    pekka: { item: "snow_coffee" }, lhamo: { item: "warm_nest", style: "under" }, brenda: { item: "momo_lunch" },
    hana: { item: "dream_catcher", style: "bat" }, fluff: { item: "squeaky_duck", style: "bat" }, sam: { item: "great_stick" },
    kiko: { item: "rattle_sock", style: "bat" }, gonpo: { item: "watch_supper" },
  };

  // ---------------------------------------------------------------- things made by paw
  // from: what it takes out of the bag. label: the row in the Bag (under any of the things it is made of).
  // done: what is said when it is made. who: whose wish it is; the row is there from when they have been met
  // until they have what they asked for (no `who`: always there).
  D.recipes = {
    flower_crown: { from: { flower: 8 }, label: "Weave a flower crown", done: "You wove a flower crown." },
    great_stick: { from: { stick: 6 }, label: "Bind a great stick", done: "You bound a great stick.", who: "sam" },
    dream_catcher: { from: { stick: 4, feather: 6 }, label: "Weave a dream catcher", done: "You wove a dream catcher.", who: "hana" },
    squeaky_duck: { from: { squeaky_toy: 1, feather: 4 }, label: "Make a squeaky duck", done: "You made a squeaky duck. It squeaked.", who: "fluff" },
    watch_supper: { from: { butter_tea: 2, momo: 3, bone: 2 }, label: "Pack a watchman's supper", done: "You packed a watchman's supper.", who: "gonpo" },
    rattle_sock: { from: { sock: 1, pingpong_ball: 3 }, label: "Knot a rattle sock", done: "You knotted a rattle sock.", who: "kiko" },
    cheese_board: { from: { cheese: 1, apple: 2 }, label: "Set out a cheese board", done: "You set out a cheese board.", who: "gary" },
    wrapped_gift: { from: { khata: 1, bone: 1, flower: 2 }, label: "Wrap a gift", done: "You wrapped a gift in the khata.", who: "tashi" },
    garden_basket: { from: { carrot: 4, green_bean: 3 }, label: "Arrange the crudités", done: "You arranged the crudités.", who: "tsampa" },
    round_things: { from: { tennis_ball: 1, pingpong_ball: 2, apple: 3, berries: 3 }, label: "Bag up the round things", done: "You bagged up the round things.", who: "kevin" },
    bell_pole: { from: { bell: 2, stick: 1 }, label: "Hang a bell pole", done: "You hung two bells on a pole.", who: "senge" },
    apple_basket: { from: { apple: 4, berries: 3, pinecone: 3 }, label: "Fill an apple basket", done: "You filled an apple basket.", who: "pickle" },
    sun_kit: { from: { sunglasses: 1, blanket: 1, iced_coffee: 1 }, label: "Pack a sunbathing kit", done: "You packed a sunbathing kit.", who: "nyima" },
    stone_seat: { from: { river_stone: 8 }, label: "Stack a stone seat", done: "You stacked a stone seat.", who: "pema" },
    snow_coffee: { from: { iced_coffee: 2, snowflake: 5 }, label: "Pack a mountain coffee", done: "You packed the coffee in snow.", who: "pekka" },
    warm_nest: { from: { blanket: 1, cushion: 1, sock: 2 }, label: "Make up a warm nest", done: "You made up a warm nest.", who: "lhamo" },
    momo_lunch: { from: { momo: 5, butter_tea: 1 }, label: "Pack a dumpling lunch", done: "You packed a dumpling lunch.", who: "brenda" },
  };
  // ---------------------------------------------------------------- cave gear
  // Things to take down into the Dream Caves. One is carried (it gives a power of its own) and one is
  // worn (it looks after you). Each comes in three makes: the trader sells the first and works
  // moonstones from the caves into the next two. `tiers` is what each make does.
  D.gear = {
    ball: {
      slot: "toy", icon: "items/tennis_ball", power: "Fetch",
      names: ["Old tennis ball", "Bouncy tennis ball", "Golden tennis ball"],
      tiers: ["Flies at the nearest Jitter, then bounces on to 2 more.", "Flies at the nearest Jitter, then bounces on to 4 more. Lands harder.", "Flies at the nearest Jitter, then bounces on to 7 more. Lands hardest."],
    },
    squeak: {
      slot: "toy", icon: "items/squeaky_toy", power: "Squeak",
      names: ["Squeaky toy", "Loud squeaky toy", "Legendary squeaky toy"],
      tiers: ["A squeak every 8 seconds. Jitters nearby freeze, startled.", "A squeak every 7 seconds. It carries further and Jitters stay frozen longer.", "A squeak every 6 seconds. It carries furthest and Jitters stay frozen longest."],
    },
    lamp: {
      slot: "toy", icon: "items/lantern", power: "Lamplight",
      names: ["Butter lamp", "Bright butter lamp", "Everlasting butter lamp"],
      tiers: ["A small circle of warm light. Jitters inside it slow down and fade.", "A wider circle of warm light. Jitters inside it slow down and fade faster.", "The widest circle of warm light. Jitters inside it slow down and fade fastest."],
    },
    coat: {
      slot: "wear", icon: "items/wool_coat",
      names: ["Wool coat", "Yak-wool coat", "Snow lion coat"],
      tiers: ["The first bump on every floor costs no courage.", "The first 2 bumps on every floor cost no courage.", "The first 3 bumps on every floor cost no courage."],
    },
    khata: {
      slot: "wear", icon: "items/khata",
      names: ["Lucky khata", "Blessed khata", "Golden khata"],
      tiers: ["Once a dream, when your courage runs out, you get back up with 2 hearts.", "Once a dream, when your courage runs out, you get back up with 3 hearts.", "Once a dream, when your courage runs out, you get back up with every heart."],
    },
    pouch: {
      slot: "wear", icon: "items/bean_pouch",
      names: ["Bean pouch", "Big bean pouch", "Bottomless bean pouch"],
      tiers: ["A green bean for every 45 Jitters shooed: half a heart back.", "A green bean for every 32 Jitters shooed: half a heart back.", "A green bean for every 22 Jitters shooed: half a heart back."],
    },
  };
  D.gearIds = Object.keys(D.gear);
  // ---------------------------------------------------------------- friends
  // Dogs who are not tibbies, and the cats. They keep their own posts in the valley; once befriended
  // they can be asked down into the Dream Caves, each with a move of their own.
  // want: what they ask for first ({item, qty} is given; {boss}, {returns}, {found} take nothing). Most of
  // the things asked for are made by paw from finds (D.recipes).
  // Sizes: small (one tile, small shadow), mid (one tile, medium shadow), neither = big (two tiles).
  // Order here is display order.
  D.friends = {
    gonpo: { id: "gonpo", name: "Gonpo", breed: "Tibetan mastiff", friend: true, voice: 0.42, naps: [11, 15],
      power: "f_guard", powerName: "The Gate Bark", want: { item: "watch_supper", qty: 1, night: true }, wantText: "A watchman's supper, brought after dark" },
    braxton: { id: "braxton", name: "Braxton", breed: "English mastiff", friend: true, voice: 0.38, naps: [21.5, 5.5],
      power: "f_wall", powerName: "Stands Between", want: { boss: "boss_cone" }, wantText: "Shoo The Cone at the bottom of the Dream Caves" },
    fluff: { id: "fluff", name: "Fluff", breed: "Pekingese", friend: true, small: true, voice: 1.25, naps: [13, 16],
      power: "f_mane", powerName: "Mane Shake", want: { item: "squeaky_duck", qty: 1 }, wantText: "A squeaky duck" },
    hana: { id: "hana", name: "Hana", breed: "Japanese Chin", friend: true, small: true, voice: 1.5, naps: [22, 6],
      power: "f_pounce", powerName: "Feather Pounce", want: { item: "dream_catcher", qty: 1 }, wantText: "A dream catcher to pounce at" },
    sam: { id: "sam", name: "Sam", breed: "Rough collie", friend: true, mid: true, voice: 0.8, naps: [22, 6], spins: true,
      power: "f_round", powerName: "Round and Round", want: { item: "great_stick", qty: 1 }, wantText: "A great stick" },
    mochi: { id: "mochi", name: "Mochi", breed: "Miniature poodle", friend: true, small: true, voice: 1.35, naps: [23, 6],
      power: "f_check", powerName: "Checking In", want: { returns: 3 }, wantText: "To be told each time you are back from the caves, 3 times" },
    kiko: { id: "kiko", name: "Kiko", breed: "Tortoiseshell cat", friend: true, cat: true, small: true, voice: 1.6, naps: [10, 14],
      power: "f_blink", powerName: "Slow Blink", want: { item: "rattle_sock", qty: 1 }, wantText: "A rattle sock to bat about" },
    leo: { id: "leo", name: "Leo", breed: "Tabby cat", friend: true, cat: true, small: true, voice: 1.55, naps: [11, 15], twin: "sprinkles",
      power: "f_twins", powerName: "Two of Them", want: { found: "sprinkles" }, wantText: "Find his brother Sprinkles and bring him home" },
    sprinkles: { id: "sprinkles", name: "Sprinkles", breed: "Tabby cat", friend: true, cat: true, small: true, voice: 1.65, twinOf: "leo" },
    calpurnia: { id: "calpurnia", name: "Calpurnia", breed: "Cat", friend: true, cat: true, small: true, voice: 1.5, naps: [12, 15], comesWith: "braxton",
      power: "f_look", powerName: "The Look" },
  };
  // every id, and the ones that count and can be chosen (a twin comes with his brother)
  D.friendIds = Object.keys(D.friends);
  D.friendList = D.friendIds.filter(function (id) { return !D.friends[id].twinOf; });
  // the four big dreams at the bottom of each band of the caves, top to bottom
  D.bossKinds = ["boss_balloon", "boss_vacuum", "boss_storm", "boss_cone"];

  // The sprite key of one frame of a friend: "cat/<id>_<frame>" for cats, "friends/<id>_<frame>" for dogs.
  // idOrDef: an id, a D.friends entry, or anything with .id (a valley Friend, a cave companion's def).
  // Calpurnia's frames are in the cat sheet under both names (prefixed and, as they first were, plain).
  TB.friendSpr = function (idOrDef, frame) {
    var id = typeof idOrDef === "string" ? idOrDef : (idOrDef && (idOrDef.id || idOrDef.key)) || "";
    var def = D.friends[id], key;
    if (def && def.cat) {
      key = "cat/" + id + "_" + frame;
      if (id === "calpurnia" && TB.sheets && TB.sheets.cat && !TB.sheets.cat.frames[id + "_" + frame] && TB.sheets.cat.frames[frame]) return "cat/" + frame;
      return key;
    }
    key = "friends/" + id + "_" + frame;
    return key;
  };
  D.gearSlots = { toy: "Carried", wear: "Worn" };
  // what each make costs: biscuits and moonstones
  D.gearCost = [{ b: 50, m: 0 }, { b: 150, m: 2 }, { b: 400, m: 5 }];

  D.itemIcon = function (id) {
    if (id === "dog_bed") return "items/cushion";
    if (id === "rug") return "items/blanket";
    if (id === "flowerpot") return "items/flower";
    if (id === "turkey" && !TB.has("items/turkey")) return TB.has("delve2/turkey") ? "delve2/turkey" : "items/momo";
    return "items/" + id;
  };

  // ---------------------------------------------------------------- crops (seconds of real time)
  D.crops = {
    bean: { name: "Green beans", item: "green_bean", yield: 3, time: 240, stages: 5, sprite: "nature/bean_", seed: "bean_seeds" },
    carrot: { name: "Carrots", item: "carrot", yield: 2, time: 150, stages: 4, sprite: "nature/carrot_", seed: "carrot_seeds" },
    pumpkin: { name: "Pumpkin", item: "pumpkin", yield: 1, time: 420, stages: 4, sprite: "nature/pumpkin_", seed: "pumpkin_seeds" },
    sunflower: { name: "Sunflower", item: "sunflower", yield: 1, time: 300, stages: 4, sprite: "nature/sunflower_", seed: "sunflower_seeds" },
  };

  // ---------------------------------------------------------------- shops
  D.shops = {
    cafe: { title: "Café terrace", keeper: "cook", stock: ["butter_tea", "momo", "cheese", "turkey", "iced_coffee"] },
    stall: {
      title: "Trader's stall", keeper: "trader",
      stock: ["bean_seeds", "carrot_seeds", "sunflower_seeds", "pumpkin_seeds", "tennis_ball", "pingpong_ball", "squeaky_toy", "blanket", "bell", "khata", "sunglasses", "cushion", "flowerpot", "prayer_flag", "lantern", "rug", "dog_bed"],
    },
  };

  // ---------------------------------------------------------------- digging loot per zone: [item, weight]
  D.loot = {
    courtyard: [["bone", 5], ["sock", 3], ["bell", 1], ["letter", 1]],
    village: [["bone", 4], ["sock", 4], ["old_boot", 3], ["pingpong_ball", 2], ["letter", 1]],
    garden: [["bone", 3], ["carrot", 3], ["bean_seeds", 3], ["old_boot", 2]],
    meadow: [["bone", 4], ["feather", 3], ["flower", 3], ["old_boot", 2], ["bell", 1]],
    forest: [["bone", 3], ["pinecone", 4], ["mushroom", 3], ["old_boot", 2], ["letter", 1]],
    lake: [["river_stone", 5], ["bone", 3], ["old_boot", 3], ["sock", 1], ["letter", 1]],
    pass: [["snowflake", 5], ["bone", 3], ["bell", 2], ["star", 1]],
    hilltop: [["bell", 3], ["star", 2], ["bone", 3], ["letter", 2]],
  };

  D.rollLoot = function (zone, rnd) {
    var table = D.loot[zone] || D.loot.village;
    var total = 0, i;
    for (i = 0; i < table.length; i++) total += table[i][1];
    var r = (rnd || Math.random)() * total;
    for (i = 0; i < table.length; i++) { r -= table[i][1]; if (r <= 0) return table[i][0]; }
    return table[0][0];
  };

  // ---------------------------------------------------------------- talents
  D.talents = {
    digger: { name: "Digger", desc: "Digging more often turns up two, and now and then three." },
    nose: { name: "Good nose", desc: "Sniffing reaches much further." },
    barker: { name: "Big bark", desc: "Balloons flee after fewer barks." },
    charmer: { name: "Charmer", desc: "Shopkeepers knock a fifth off the price." },
    gardener: { name: "Green paw", desc: "Crops grow a third faster." },
    lookout: { name: "Sharp eyes", desc: "The wall earns more biscuits." },
    napper: { name: "Champion napper", desc: "The wall keeps earning for longer while you are away." },
    forager: { name: "Forager", desc: "Foraging more often finds two, and now and then three." },
    lucky: { name: "Lucky", desc: "Rare finds come up more often." },
    speedy: { name: "Zoomer", desc: "You walk faster." },
  };
  // Is this talent active (someone walking with you has it)?
  TB.hasTalent = function (id) {
    var st = TB.state, roster = D.rosterById || {};
    for (var i = 0; i < st.followers.length; i++) {
      var d = roster[st.followers[i]];
      if (d && d.talent === id) return true;
    }
    return false;
  };

  // unlock thresholds: zone -> pack size
  D.zoneNames = {
    courtyard: "the monastery", village: "the village", garden: "the bean garden", meadow: "the meadow",
    forest: "the pine forest", lake: "the lake", pass: "the snowy pass", hilltop: "the hilltop", caves: "the Dream Caves",
  };
})();
