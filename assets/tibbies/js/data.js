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

  var coatSheets = {};
  // The tibbie sheet recoloured for a coat. Returns an image usable as opts.img in TB.spr.
  TB.coatImage = function (coatId, markings) {
    var mk = markings || {};
    var k = coatId + (mk.mask ? "m" : "") + (mk.socks ? "s" : "") + (mk.bib ? "b" : "") + (mk.belly ? "y" : "");
    if (coatSheets[k]) return coatSheets[k];
    var sh = TB.sheets.tibbie;
    if (!sh) return null;
    coatSheets[k] = TB.recolorImage(sh.img, D.coatMapping(coatId, mk));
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
    tennis_ball: it("Tennis ball", "Slightly fuzzy. Extremely important.", "toy", 30, 10),
    pingpong_ball: it("Ping-pong ball", "Small, fast, hard to hold in the mouth.", "toy", 12, 4),
    stick: it("Stick", "A good stick.", "find", 0, 2),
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
    flower: it("Flower", "Three make a flower crown.", "find", 0, 2),
    flower_crown: it("Flower crown", "Wear it and feel distinguished.", "gift", 0, 12),
    khata: it("Khata", "A white silk scarf, given with good wishes.", "gift", 50, 15),
    prayer_flag: it("Prayer flags", "A string of five colours. Place in the courtyard.", "decor", 45, 12, { decor: "flags" }),
    lantern: it("Stone lantern", "Glows at night. Place in the courtyard.", "decor", 60, 15, { decor: "lantern" }),
    cushion: it("Cushion", "A tibbie will sit on it within the hour.", "decor", 40, 10, { decor: "cushion" }),
    blanket: it("Blanket", "Soft. Smells like home.", "gift", 40, 10),
    dog_bed: it("Shaggy bed", "The good bed. Place in the courtyard.", "decor", 80, 20, { decor: "dog_bed" }),
    rug: it("Rug", "A woven rug for the courtyard.", "decor", 70, 18, { decor: "rug" }),
    flowerpot: it("Flower pot", "A pot of mountain flowers.", "decor", 30, 8, { decor: "flowerpot" }),
    squeaky_toy: it("Squeaky toy", "It squeaks. That is the whole point.", "toy", 25, 8),
    sock: it("Sock", "Just the one. Stolen, probably.", "find", 0, 5),
    headphones: it("Headphones", "For an executive producer.", "gear", 0, 0),
    sunglasses: it("Sunglasses", "Very cool. Very dignified.", "gear", 45, 0),
    snowflake: it("Snowflake", "It has not melted, somehow.", "find", 0, 6),
    star: it("Fallen star", "Still warm. Found deep down.", "find", 0, 40),
    letter: it("Old letter", "The ink has run, but it ends with a paw print.", "find", 0, 10),
  };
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
    digger: { name: "Digger", desc: "Digging turns up an extra find." },
    nose: { name: "Good nose", desc: "Sniffing reaches much further." },
    barker: { name: "Big bark", desc: "Balloons flee after fewer barks." },
    charmer: { name: "Charmer", desc: "Shopkeepers knock a fifth off the price." },
    gardener: { name: "Green paw", desc: "Crops grow a third faster." },
    lookout: { name: "Sharp eyes", desc: "The wall earns more biscuits." },
    napper: { name: "Champion napper", desc: "The wall keeps earning for longer while you are away." },
    forager: { name: "Forager", desc: "Foraging finds two instead of one." },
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
