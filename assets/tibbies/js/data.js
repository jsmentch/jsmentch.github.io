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
    black:     { name: "Black",         body: ["#6c6676", "#48434f", "#2e2a35"], ears: ["#3a3542", "#221e28"], mask: ["#3a3542", "#221e28"], white: ["#fff4dc", "#e6d0a8"], tail: ["#7c7686", "#48434f"], plain: ["#5a5564", "#3a3542"], nose: "#120d12", fhead: ["#7e7889", "#5a5562", "#3b3642"], paleT: [0.14, 0.27] },
    blacktan:  { name: "Black and tan", body: ["#6c6676", "#48434f", "#2e2a35"], ears: ["#3a3542", "#221e28"], mask: ["#e0a25c", "#b97436"], white: ["#eab06a", "#c4803e"], tail: ["#7c7686", "#48434f"], plain: ["#e0a25c", "#b97436"], fhead: ["#7e7889", "#5a5562", "#3b3642"], paleT: [0.14, 0.27] },
    parti:     { name: "Parti-colour",  body: ["#ffffff", "#ebe7e6", "#c6c2cc"], head: ["#f2b868", "#dc8f43", "#b0622a"], ears: ["#a8542b", "#78371f"], mask: ["#75605a", "#3e3032"], white: ["#ffffff", "#e6e2e6"], tail: ["#ffffff", "#e2dee4"], plain: ["#ffffff", "#e6e2e6"] },
    silver:    { name: "Silver sable",  body: ["#dedade", "#aeaab4", "#7c7884"], ears: ["#625c68", "#3c3742"], mask: ["#5a5460", "#34303a"], white: ["#fbf8fb", "#dcd8de"], tail: ["#f4f0f4", "#bcb8c0"], plain: ["#eeeaee", "#c4c0c8"] },
    chocolate: { name: "Chocolate",     body: ["#b47c54", "#8c5838", "#603a26"], ears: ["#603a26", "#40261a"], mask: ["#5a3a2c", "#3a241c"], white: ["#fbe8c8", "#dcc098"], tail: ["#cc9c6c", "#9c6c46"], plain: ["#c8946a", "#a06e48"], nose: "#4a2c20" },
    // François's own coat, from his photos: fox red, with a white chest, belly and feet. Anybody may choose it; his face and his green collar are his alone.
    fox:       { name: "Fox red",       body: ["#f0a253", "#d67b33", "#a3521f"], ears: ["#bf682b", "#8b431e"], mask: ["#7d6d69", "#40332f"], white: ["#fffaf2", "#e8dccb"], tail: ["#f4bd7e", "#d9823c"], plain: ["#f4c08a", "#dc9354"], pale: ["#f6c283", "#fbdcae"], deep: "#86421f", earTint: 0, fmask: ["#8f807d", "#5d4e4f"], frost: "#c4b6ac" },
    // dark, with streaks of gold through it, a gold plume of a tail and tan cheeks (streak: see streaks() below)
    brindle:   { name: "Brindle",       body: ["#6e4c36", "#4a3124", "#2c1c16"], ears: ["#3c2a22", "#241713"], mask: ["#40302c", "#231819"], white: ["#fbf3e4", "#dccbb0"], tail: ["#dba866", "#a8743c"], plain: ["#cd9558", "#a46e3a"], streak: ["#cf9450", "#a46c36"], fhead: ["#7a563e", "#573c2c", "#3a271d"], pale: ["#a87646", "#cf9a58"] },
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
  var COLLARS = { green: ["#4db257", "#2f7d3d"], red: ["#d24f40", "#9a3028"], blue: ["#4a8fd0", "#2f5f9a"],
    gold: ["#f2c040", "#b98222"], purple: ["#a878d0", "#6f4a9a"], pink: ["#f08aa8", "#c05878"], black: ["#5a5262", "#36303e"], white: ["#fff8ec", "#d8cbb8"] };
  // hats: rows of pixels, the bottom row sitting on the top of the skull. ".": nothing. Small, and big for the portraits
  var HATS = {
    bow: { c: { r: "#e0607c", d: "#a83a58", h: "#ffa8bc" }, s: ["rr.rr", "rhdhr", "rr.rr"], b: ["rrr...rrr", "rhrr.rrhr", "rrrrdrrrr", "rhrr.rrhr", "rrr...rrr"] },
    ribbon: { c: { r: "#4a8fd0", d: "#2f5f9a", h: "#a8d4f4" }, s: ["rr.rr", "rhdhr", "rr.rr"], b: ["rrr...rrr", "rhrr.rrhr", "rrrrdrrrr", "rhrr.rrhr", "rrr...rrr"] },
    leaf: { c: { r: "#6cc05c", d: "#3a8a3c", h: "#a8e088" }, s: ["..rr", ".hrr", "d..."], b: ["....rrrr", "..rrhhrr", ".rhhrrr.", ".drrrr..", "d......."] },
    knit: { c: { r: "#d24f40", d: "#9a3028", h: "#fff4dc" }, s: ["..hh..", ".rrrr.", "rrrrrr", "hdhdhd"], b: ["....hhh....", "....hhh....", "...rrrrr...", "..rrrrrrr..", ".rrdrrrdrr.", ".rrrrrrrrr.", "hhhhhhhhhhh", "hdhdhdhdhdh"] },
    flower: { c: { r: "#fff4dc", d: "#e8b8c8", h: "#f2c040" }, s: [".r.", "rhr", ".r."], b: ["..rr..", ".drrd.", "rrhhrr", "rrhhrr", ".drrd.", "..rr.."] },
  };
  // Sunglasses: the frame's colour, and its shade. The lenses are dark whatever the frame is. The ones a player can have
  // are look.EYES; tortoiseshell is François's alone, so it is only here (flecks: one dot in so many is in the second colour).
  var SHADES = { black: ["#5a5262", "#36303e"], red: ["#e0503f", "#9a3028"], blue: ["#4a8fd0", "#2f5f9a"], green: ["#4db257", "#2f7d3d"],
    pink: ["#f08aa8", "#c05878"], purple: ["#a878d0", "#6f4a9a"], white: ["#fff8ec", "#d8cbb8"], tortoise: ["#6e3c1c", "#d99a44"] };
  // One lens, over an eye. at: where its corner goes, from the corner of the eye (the sheet's meta says where the eyes are:
  // tools/tibbies/shades.py). f frame, d its shade, l lens, g a glint on it. bar, arm: the row the bridge and the arms are
  // on. arms: how far an arm shows. s the small sprites, b the close-ups, w those with the widest eyes (a frenchie's)
  // To change how sunglasses look, change this and nothing else.
  var SPECS = {
    s: { at: [-1, -1], lens: ["ffff", "lgll", "llll", ".ll."], bar: 0, arm: 0, arms: 2 },
    b: { at: [-1, 0], lens: [".fffff.", "fgllllf", "flglllf", "fllllld", "fllllld", ".ddddd."], bar: 1, arm: 1, arms: 2 },
    w: { at: [-1, -1], lens: [".fffffff.", "fggllllllf", "fgllllllf", "flllllllf", "flllllllf", "fllllllld", ".dllllld.", "..ddddd.."], bar: 2, arm: 2, arms: 1 },
  };
  var LENS = "#1c1624", GLINT = "#8a86a8";
  var TAG = "#f8d860";
  var CROWN = { P: ["#f6a8bc", "#e0708e"], Y: ["#fbe27a", "#e9b93c"], g: ["#4a9f4c", "#4a9f4c"] };
  var roleData = {};
  function rgbKey(hex) { return parseInt(hex.slice(1), 16); }
  // name: "tibbie" (the small sprites) or "faces" (the close-ups, whose role colours come with the sheet)
  function wornPixels(name) {
    name = name || "tibbie";
    if (roleData[name]) return roleData[name];
    var sh = TB.sheets[name], c = document.createElement("canvas"), face = name === "faces", RC = face ? (sh.meta && sh.meta.roles) || {} : ROLE;
    c.width = sh.img.width; c.height = sh.img.height;
    var x = c.getContext("2d");
    x.drawImage(sh.img, 0, 0);
    var d;
    try { d = x.getImageData(0, 0, c.width, c.height).data; } catch (e) { return null; }
    // 1 outline, 2 skull, 3 rest of the head, 4 body fur, 0 anything else
    var cls = {}, n = c.width * c.height, map = new Uint8Array(n), i;
    cls[rgbKey(OUTLINE)] = 1;
    function put(roles, n) { roles.split("").forEach(function (r) { if (RC[r]) cls[rgbKey(RC[r])] = n; }); }
    put(face ? "HIJpPK" : "HIJ", 2);
    put(face ? "RrEFQqMNfuynehbjtT" : "EFMNn", 3);
    cls[rgbKey("#1f1418")] = 3; cls[rgbKey("#fffdf8")] = 3; cls[rgbKey("#f08a9a")] = 3; // eye, its glint, tongue
    put(face ? "ABDlLWX" : "ABDWX", 4);
    var shade = {};
    ["B", "D", "X"].forEach(function (r) { if (RC[r]) shade[rgbKey(RC[r])] = 1; });
    var dark = new Uint8Array(n);
    for (i = 0; i < n; i++) {
      if (!d[i * 4 + 3]) continue;
      var k = (d[i * 4] << 16) | (d[i * 4 + 1] << 8) | d[i * 4 + 2];
      map[i] = cls[k] || 0;
      if (shade[k]) dark[i] = 1;
    }
    roleData[name] = { map: map, dark: dark, w: c.width, h: c.height };
    return roleData[name];
  }

  // The close-ups' collars: a band under the jaw that climbs round the neck and sinks into the ruff in shade.
  // kind of face -> [row at the middle, how far it goes each side, how far it climbs, rows deep]. (François's own is
  // painted from the sheet's meta, a little thinner, and stays his.)
  var WRAP = { silky: [24, 8, 2, 3], sunny: [24, 12, 4, 3], fluffy: [24, 9, 2, 3], grand: [24, 11, 3, 3], ruff: [23, 12, 3, 3], chibi: [26, 8, 1, 2], frenchie: [28, 10, 1, 2] };
  var DISC = [".yy.", "yhyy", "yyyd", ".dd."];   // its round gold tag

  // e: the corners of the eyes in this picture, [x, y] from the side (looking right), [x, y, x, y] from in front, and how
  // wide they are if that is not as usual. Pictures without any (from behind, asleep, pups) have no glasses.
  function paintShades(e, f, face, id, dot) {
    var S = SPECS[!face ? "s" : e[4] ? "w" : "b"], C = SHADES[id], w = S.lens[0].length, side = e.length === 2, i, x, y;
    function put(x, y, dark) {   // (never outside its own picture)
      if (x < 0 || y < 0 || x >= f.w || y >= f.h) return;
      dot(f.x + x, f.y + y, id === "tortoise" ? C[(x * 2 + y * 3) % 5 === 0 ? 1 : 0] : C[dark ? 1 : 0]);
    }
    function lens(ex, ey) {
      S.lens.forEach(function (row, r) {
        for (var c = 0; c < row.length; c++) {
          var k = row.charAt(c), px = ex + S.at[0] + c, py = ey + S.at[1] + r;
          if (k === "f" || k === "d") put(px, py, k === "d");
          else if (k !== "." && px >= 0 && py >= 0 && px < f.w && py < f.h) dot(f.x + px, f.y + py, k === "g" ? GLINT : LENS);
        }
      });
    }
    var x0 = e[0] + S.at[0], y0 = e[1] + S.at[1];
    lens(e[0], e[1]);
    if (side) { for (i = 1; i <= S.arms; i++) put(x0 - i, y0 + S.arm, true); return; }
    lens(e[2], e[3]);
    var x1 = e[2] + S.at[0], y1 = e[3] + S.at[1];
    for (x = x0 + w; x < x1; x++) { y = x < (x0 + w + x1) / 2 ? y0 : y1; put(x, y + S.bar); }   // (a tilted head: the bridge takes a step)
    if (face) for (i = 1; i <= S.arms; i++) { put(x0 - i, y0 + S.arm, true); put(x1 + w - 1 + i, y1 + S.arm, true); }
  }

  function paintWorn(canvas, mk, name) {
    name = name || "tibbie";
    var rd = wornPixels(name), sh = TB.sheets[name], spots = name === "faces" ? (sh.meta && sh.meta.collar) || {} : null;
    if (!rd || !canvas.getContext) return;
    var g = canvas.getContext("2d"), W = rd.w, map = rd.map, face = name === "faces", eyes = (sh.meta && sh.meta.eyes) || {};
    function at(x, y, f) { return x < f.x || y < f.y || x >= f.x + f.w || y >= f.y + f.h ? 0 : map[y * W + x]; }
    function dot(x, y, color) { g.fillStyle = color; g.fillRect(x, y, 1, 1); }
    Object.keys(sh.frames).forEach(function (name) {
      var f = sh.frames[name], big = f.w >= 32, x, y, i;
      if (mk.collar && spots) {
        // a close-up: the sheet says where the neck is (row, from, to, how deep), under the chin and half lost in the ruff
        var fc = spots[name.split("_")[0]], ker = mk.collar.slice(0, 2) === "b_", cc = COLLARS[ker ? mk.collar.slice(2) : mk.collar] || COLLARS.green;
        if (fc) {
          var cy = f.y + fc[0], ca = f.x + fc[1], cb = f.x + fc[2], deep = fc[3] || 2, wr = WRAP[name.split("_")[0]], lit = mixHex(cc[0], "#ffffff", 0.38);
          if (wr) {
            cy = f.y + wr[0];
            deep = ker ? 2 : wr[3];
            for (x = Math.ceil(15.5 - wr[1]); x <= 15.5 + wr[1]; x++) {
              var off = Math.abs(x - 15.5), ry = f.y + wr[0] - Math.round(wr[2] * off * off / (wr[1] * wr[1]));
              for (i = 0; i < deep; i++) if (at(f.x + x, ry + i, f) === 4) dot(f.x + x, ry + i, off > wr[1] - 2 ? cc[1] : i === 0 && (ker || deep > 2) ? lit : i === deep - 1 && !ker ? cc[1] : cc[0]);
            }
          } else for (x = ca; x <= cb; x++) for (i = 0; i < deep; i++) if (at(x, cy + i, f) === 4) dot(x, cy + i, cc[deep > 1 && i ? 1 : 0]);
          // then it climbs round the neck under the jaw, two along and one up, and the last step sinks into the ruff in shade
          for (var s = 1, rise = wr ? 0 : fc[4] || 0; s <= rise; s++) for (i = 0; i < 2; i++) [ca - 2 * s + i, cb + 2 * s - i].forEach(function (ex) {
            for (var k = 0; k < deep; k++) if (at(ex, cy - s + k, f) > 1 && !(s === rise && k === 0)) dot(ex, cy - s + k, cc[s === rise || k ? 1 : 0]);
          });
          if (ker) {
            // a kerchief: cloth folded cornerwise and tied behind. The fold is a rolled band with a lit top; below it the
            // cloth hangs in a soft curve to a point on the chest, dark at the hem, with a pale stripe just inside it
            var top = cy + deep, D = Math.min(7, f.y + f.h - 1 - top), mid = (ca + cb + 1) / 2, kw = Math.min((cb - ca + 1) / 2, D + 1), ka = Math.round(mid - kw), kb = Math.round(mid + kw) - 1, lt = mixHex(cc[0], "#ffffff", 0.5);
            if (!wr) for (x = ca; x <= cb; x++) if (at(x, cy, f) === 4) dot(x, cy, x > ca && x < cb ? lt : cc[0]);
            for (y = 0; y < D; y++) for (x = ka + y; x <= kb - y; x++) {
              if (at(x, top + y, f) !== 4) continue;
              var e = Math.min(x - ka, kb - x) - y;   // how far in from the hem
              dot(x, top + y, e === 0 || (kb - ka - 2 * y < 3) ? cc[1] : e === 2 && y < D - 3 ? lt : cc[0]);
            }
          } else if (wr) {
            DISC.forEach(function (row, r) { for (var c = 0; c < 4; c++) if (row.charAt(c) !== "." && at(f.x + 14 + c, cy + deep - 1 + r, f) === 4) dot(f.x + 14 + c, cy + deep - 1 + r, { y: TAG, h: "#fff0a8", d: "#c08a20" }[row.charAt(c)]); });
          } else {
            var mx = (ca + cb) >> 1;
            for (x = mx; x < mx + 2; x++) for (y = cy + deep; y < cy + deep + 2; y++) if (at(x, y, f) === 4) dot(x, y, TAG);
          }
        }
      } else if (mk.collar) {
        var kerchief = mk.collar.slice(0, 2) === "b_", col = COLLARS[kerchief ? mk.collar.slice(2) : mk.collar] || COLLARS.green, run = null, best = null, hits = [];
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
        if (kerchief) {
          // a kerchief: a deeper band, and seen from the front it comes to a point on the chest
          for (i = 0; i < hits.length; i += 2) if (at(hits[i], hits[i + 1] + 1, f) === 4) dot(hits[i], hits[i + 1] + 1, col[1]);
          if (best && best.n >= 5) for (y = 1; y < (big ? 8 : 4); y++) for (x = best.x + y - 1; x <= best.x + best.n - y; x++) if (at(x, best.y + y, f) === 4) dot(x, best.y + y, col[x === best.x + y - 1 || x === best.x + best.n - y ? 1 : 0]);
        }
        // a little gold tag hangs from the middle of a collar seen from the front
        if (best && best.n >= 6 && !kerchief) {
          var tx = best.x + (best.n >> 1) - 1, ty = best.y + (big ? 2 : 1);
          for (x = tx; x < tx + 2; x++) for (y = ty; y < ty + (big ? 2 : 1); y++) if (at(x, y, f) === 4) dot(x, y, TAG);
        }
      }
      if (mk.hat && HATS[mk.hat] && !mk.crown) {
        var H = HATS[mk.hat], rows = big ? H.b : H.s, hx0 = -1, hx1 = -1, hy = -1;
        for (y = f.y; y < f.y + f.h && hy < 0; y++) for (x = f.x; x < f.x + f.w; x++) if (map[y * W + x] === 2) { if (hy < 0) { hy = y; hx0 = x; } hx1 = x; }
        if (hy >= 0 && (mk.breed === "frenchie" || /^frenchie_/.test(name))) {
          // ears that stand up are not the top of the head: it goes between them, down where the head begins
          for (y = hy; y < hy + (big ? 9 : 4); y++) for (x = f.x; x < f.x + f.w; x++) if (map[y * W + x] === 2) { hx0 = Math.min(hx0, x); hx1 = Math.max(hx1, x); }
          for (x = Math.floor((hx0 + hx1) / 2), y = hy; y < hy + (big ? 12 : 6); y++) if (at(x, y, f) === 2 || at(x, y, f) === 3) { hy = y; break; }
        }
        if (hy >= 0) {
          var hl = Math.round((hx0 + hx1 + 1) / 2 - rows[0].length / 2), ht = Math.max(f.y, hy - rows.length + (mk.hat === "knit" ? 1 : big ? 2 : 1));   // (a portrait has no room above the head: pulled down over it)
          rows.forEach(function (row, r) {
            for (var c = 0; c < row.length; c++) {
              var px = hl + c, py = ht + r;   // (never outside its own frame: the next picture on the sheet is right there)
              if (row.charAt(c) !== "." && px >= f.x && px < f.x + f.w && py >= f.y && py < f.y + f.h) dot(px, py, H.c[row.charAt(c)]);
            }
          });
        }
      }
      if (mk.shades && SHADES[mk.shades] && eyes[name]) paintShades(eyes[name], f, face, mk.shades, dot);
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
          if (yy - 1 >= f.y) dot(x, yy - 1, kind === "g" ? c2[0] : c2[big ? 0 : 1]);   // (never outside its own frame)
          if (kind !== "g") { if (yy - 2 >= f.y) dot(x, yy - 2, c2[0]); if (big && yy - 3 >= f.y) dot(x, yy - 3, c2[0]); }
        }
      }
    });
  }

  var coatSheets = {};
  // A brindle coat: thin slanting streaks of the coat's "streak" colours through the lit and middle tones of
  // the body and head, a frame at a time. In the frames of one movement (side_walk_0, _1 ...) they go with the body as it
  // bobs (see slid): held still in the frame, they jumped about on the fur at every step and the dog looked blurred.
  // slid: how far the body in frame f has moved since frame a, by where the most pixels are the same.
  function slid(d, W, a, f) {
    var best = -1, at = [0, 0], sx, sy, x, y, n, p, q;
    [0, 1, -1, 2, -2, 3, -3].forEach(function (yy) { [0, 1, -1, 2, -2, 3, -3].forEach(function (xx) {
      n = 0; sx = xx; sy = yy;
      for (y = Math.max(0, -sy); y < Math.min(a.h, a.h - sy); y++) for (x = Math.max(0, -sx); x < Math.min(a.w, a.w - sx); x++) {
        p = ((a.y + y) * W + a.x + x) * 4; q = ((f.y + y + sy) * W + f.x + x + sx) * 4;
        if (d[p + 3] && d[q + 3] && d[p] === d[q] && d[p + 1] === d[q + 1] && d[p + 2] === d[q + 2]) n++;
      }
      if (n > best) { best = n; at = [sx, sy]; }
    }); });
    return at;
  }
  function streaks(cv, sh, coatId, face) {
    var c = D.coats[coatId], x, id;
    if (!c || !c.streak || !cv || !cv.getContext || !sh.frames) return;
    var hd = (face && c.fhead) || c.head || c.body, from = {};
    [[c.body[0], 0], [c.body[1], 1], [hd[0], 0], [hd[1], 1]].forEach(function (p) { var a = TB.hexToRgb(p[0]); from[(a[0] << 16) | (a[1] << 8) | a[2]] = TB.hexToRgb(c.streak[p[1]]); });
    x = cv.getContext("2d");
    try { id = x.getImageData(0, 0, cv.width, cv.height); } catch (e) { return; }
    var d = id.data, W = cv.width;
    var moved = {};   // (all of them measured before any is painted)
    if (!face) Object.keys(sh.frames).forEach(function (name) {
      var m = /^(.*_)[1-9]$/.exec(name), a = m && sh.frames[m[1] + "0"], f = sh.frames[name];
      if (a && a.w === f.w && a.h === f.h) moved[name] = slid(d, W, a, f);
    });
    Object.keys(sh.frames).forEach(function (name) {
      var f = sh.frames[name], mv = moved[name] || [0, 0], fx, fy, i, to, n, px, py;
      for (fy = 0; fy < f.h; fy++) for (fx = 0; fx < f.w; fx++) {
        px = fx - mv[0]; py = fy - mv[1];
        n = px + ((py * 3) >> 1) + ((py >> 2) & 1);
        if (n % 5 !== 0 || ((px >> 1) * 7 + (py >> 1) * 13) % 4 === 0) continue;   // (broken here and there, so it is fur and not a fence)
        i = ((f.y + fy) * W + f.x + fx) * 4;
        if (!d[i + 3]) continue;
        to = from[(d[i] << 16) | (d[i + 1] << 8) | d[i + 2]];
        if (to) { d[i] = to[0]; d[i + 1] = to[1]; d[i + 2] = to[2]; }
      }
    });
    x.putImageData(id, 0, 0);
  }

  // The tibbie sheet recoloured for a coat. Returns an image usable as opts.img in TB.spr.
  TB.coatImage = function (coatId, markings) {
    var mk = markings || {};
    var k = coatId + (mk.mask ? "m" : "") + (mk.socks ? "s" : "") + (mk.bib ? "b" : "") + (mk.belly ? "y" : "") + (mk.crown ? "c" : "") + (mk.collar ? "k" + mk.collar : "") + (mk.hat ? "h" + mk.hat : "") + (mk.shades ? "g" + mk.shades : "") + (mk.breed ? "/" + mk.breed : "");
    if (coatSheets[k]) return coatSheets[k];
    // (a frenchie has a sheet of its own, laid out exactly as the tibbies' is: tools/tibbies/art_frenchie.py)
    var sh = (mk.breed && TB.sheets[mk.breed]) || TB.sheets.tibbie;
    if (!sh) return null;
    coatSheets[k] = TB.recolorImage(sh.img, D.coatMapping(coatId, mk));
    streaks(coatSheets[k], sh, coatId, false);
    if (mk.crown || mk.collar || mk.hat || mk.shades) paintWorn(coatSheets[k], mk, sh === TB.sheets.tibbie ? "tibbie" : mk.breed);
    return coatSheets[k];
  };

  // The friends and the cats in any coat. Each is drawn in a handful of colours, so a coat is a plain swap: m the main
  // fur (light, middle, dark), a their second colour (points, flecks, long ears), k mask, ear tips and stripes, x more of
  // the main fur (colour -> which tone). White patches, eyes, nose and Gonpo's collar stay as they are.
  // Booda alone has g, the grey of his muzzle and his lips, n, a pink nose, and own: what a player's Labrador has with no
  // coat chosen. The grey is his and nobody else's, so a player's is a plain yellow one.
  var FUR = {
    gonpo: { m: ["#5a4d5d", "#3c333f", "#282029"], x: { "#75677a": 0 }, a: ["#e6aa62", "#c8813c", "#96562a"] },
    braxton: { m: ["#6e4530", "#553424", "#3b241b"], a: ["#d8a468", "#bd864c", "#8f5c33"], k: ["#5f4b47", "#40302f", "#281d21"] },
    fluff: { m: ["#fffbf2", "#f1e3c8", "#d6c2a2"], x: { "#ad9880": 2 }, a: ["#f5e1bd", "#e3c492", "#c09a6a"] },
    hana: { m: ["#6a5c73", "#3d3345", "#251d29"], x: { "#84768e": 0 } },   // (not #120b10: that is her eyes)
    sam: { m: ["#efb258", "#d28838", "#a95e2a"], x: { "#f9d490": 0 }, k: [null, "#783f28", "#4e2c22"] },
    mochi: { m: ["#fdfeff", "#d3dbec", "#a9b3cd"], x: { "#7c86a6": 2 } },
    kiko: { m: ["#5e4f59", "#443840", "#33282f"], a: ["#e8b877", "#e0872f", "#a85a22"] },
    leo: { m: ["#a89783", "#8e7c68", "#6e5e4e"], x: { "#b9a78e": 0 }, k: [null, "#554538", "#342926"] },
    sprinkles: { m: ["#d3bd95", "#b59870", "#917754"], x: { "#dcc8a6": 0 }, k: [null, "#74593d", "#49352a"] },
    calpurnia: { m: [null, "#a3a8b2", "#737986"] },
    booda: { m: ["#f8dda6", "#e6bf80", "#bd8f56"], x: { "#fff0cc": 0 }, k: ["#dda05a", "#c08045", "#94592f"], g: ["#f1eeee", "#c9c4c8", "#75686c"], n: ["#b97a72", "#8a5250", "#5d3538"],
      own: { "#f1eeee": "#fff0cc", "#c9c4c8": "#e6bf80", "#75686c": "#94592f" } },
  };
  var NOSES = { dark: ["#5a4a52", "#2a1f26", "#120d12"], "#4a2c20": ["#7a5040", "#4a2c20", "#2c1812"] };   // (brown for chocolate)
  // Where a friend's collar and hat go, frame by frame. n, the neck: from in front [row at the middle, middle, half its
  // width, how far it climbs, rows deep], the same with "b" last from behind, or from the side ["s", x, y, x, y, thick], nape to
  // throat. h, the hat: [middle, the row it sits on]. Nothing said: nothing seen there. (Gonpo has a collar of his own.)
  function up1(a) { var o = {}, k, q, n, h; for (k in a) { o[k + "_0"] = a[k]; q = a[k]; n = q.n && q.n.slice(); h = q.h && [q.h[0], q.h[1] + 1]; if (n) { if (n[0] === "s") { n[2]++; n[4]++; } else n[0]++; } o[k + "_1"] = { n: n, h: h }; } return o; }
  function also(a, b) { for (var k in b) a[k] = b[k]; return a; }
  var CAT = { sit_0: { n: [10, 8, 5, 0, 1], h: [8, 2] }, sit_1: { n: [10, 8, 5, 0, 1], h: [8, 2] }, sleep_0: { h: [4, 3] }, sleep_1: { h: [4, 3] },
    walk_0: { n: ["s", 17, 5, 18, 8, 1], h: [20, 2] }, walk_1: { n: ["s", 17, 5, 18, 8, 1], h: [20, 2] }, walk_2: { n: ["s", 17, 5, 18, 8, 1], h: [20, 2] }, walk_3: { n: ["s", 17, 5, 18, 8, 1], h: [20, 2] },
    walkdown_0: { n: [14, 12, 4, 0, 1], h: [12, 6] }, walkdown_1: { n: [14, 12, 4, 0, 1], h: [12, 6] }, walkup_0: { n: [12, 12, 4, 0, 1, "b"], h: [12, 6] }, walkup_1: { n: [12, 12, 4, 0, 1, "b"], h: [12, 6] },
    portrait: { n: [26, 15.5, 9, 1, 2], h: [15.5, 7] } };
  var WORN = {
    gonpo: also(up1({ sit: { n: [21, 22, 0, 0, 1], h: [22, 3] }, wag: { n: [21, 22, 0, 0, 1], h: [22, 3] }, walk: { n: [21, 21.5, 0, 0, 1], h: [21.5, 3] }, lie: { h: [23.5, 3] }, walkside: { h: [41, 7] }, walkup: { h: [21, 5] }, table: { h: [21.5, 11] } }), { look: { n: [21, 21, 0, 0, 1], h: [20.5, 3] }, portrait: { n: [24, 15.5, 0, 0, 1], h: [15.5, 3] } }),
    braxton: also(up1({ sit: { n: [19, 18, 9, 1, 2], h: [18, 3] }, wag: { n: [19, 18, 9, 1, 2], h: [18, 3] }, walk: { n: [19, 18, 9, 1, 2], h: [18, 3] }, lie: { h: [22, 6] }, walkside: { n: ["s", 32, 13, 39, 21, 2], h: [40, 6] }, walkup: { n: [18, 18.5, 9, 1, 2, "b"], h: [19, 4] }, table: { n: [18, 18.5, 9, 1, 2, "b"], h: [19, 4] } }),
      { look: { n: [19, 17, 9, 1, 2], h: [17, 3] }, portrait: { n: [20, 15.5, 10, 1, 3], h: [15.5, 3] } }),
    fluff: also(up1({ sit: { n: [11, 12, 6, 0, 1], h: [11, 2] }, wag: { n: [11, 12, 6, 0, 1], h: [11, 2] }, walk: { n: [11, 12, 6, 0, 1], h: [11, 3] }, lie: { h: [16, 5] }, walkside: { n: ["s", 15, 11, 21, 12, 1], h: [18, 1] }, walkup: { h: [12, 1] } }),
      { look: { n: [11, 11, 6, 0, 1], h: [10, 2] }, portrait: { n: [24, 15.5, 10, 1, 3], h: [15.5, 2] } }),
    hana: also(up1({ sit: { n: [10, 12, 5, 1, 1], h: [12, 1] }, wag: { n: [10, 12, 5, 1, 1], h: [12, 1] }, walk: { n: [10, 12, 5, 1, 1], h: [12, 1] }, lie: { h: [14, 4] }, walkside: { n: ["s", 15, 10, 20, 9, 1], h: [16, 1] }, walkup: { h: [12, 1] } }),
      { look: { n: [10, 11, 5, 1, 1], h: [10, 1] }, portrait: { n: [23, 15.5, 9, 1, 3], h: [15.5, 2] } }),
    sam: also(up1({ sit: { n: [15, 13.5, 6, 1, 2], h: [13.5, 4] }, wag: { n: [15, 13.5, 6, 1, 2], h: [13.5, 4] }, walk: { n: [15, 13.5, 6, 1, 2], h: [13.5, 4] }, lie: { n: ["s", 24, 8, 22, 15, 1], h: [29, 5] }, walkside: { n: ["s", 25, 9, 31, 13, 1], h: [33, 4] }, walkup: { n: [11, 13.5, 9, 0, 1, "b"], h: [14, 6] } }),
      { look: { n: [15, 12, 6, 1, 2], h: [11.5, 4] }, spin_0: { n: ["s", 25, 10, 32, 14, 1], h: [32, 4] }, spin_1: { n: [16, 15, 6, 1, 1], h: [14.5, 4] }, spin_2: { n: ["s", 15, 8, 8, 12, 1], h: [10, 3] }, spin_3: { n: [10, 20.5, 7, 0, 1, "b"], h: [22, 3] },
        portrait: { n: [28, 15.5, 15, 6, 3], h: [15.5, 6] } }),
    mochi: also(up1({ sit: { n: [12, 11, 4, 0, 1], h: [11.5, 1] }, wag: { n: [12, 11, 4, 0, 1], h: [11.5, 1] }, walk: { n: [12, 11.5, 4, 0, 1], h: [12, 1] }, lie: { h: [10, 3] }, walkside: { n: ["s", 14, 9, 19, 11, 1], h: [17, 1] }, walkup: { n: [11, 11, 5, 0, 1, "b"], h: [12, 1] } }),
      { look: { n: [12, 10, 4, 0, 1], h: [10, 1] }, portrait: { n: [24, 15.5, 8, 1, 3], h: [14.5, 2] } }),
    booda: also(up1({ sit: { n: [16, 14.5, 6, 1, 2], h: [14.5, 2] }, wag: { n: [16, 14.5, 6, 1, 2], h: [14.5, 2] }, walk: { n: [16, 14.5, 6, 1, 2], h: [14.5, 2] }, lie: { h: [28, 5] }, walkside: { n: ["s", 24, 10, 29, 16, 2], h: [31, 4] }, walkup: { n: [14, 14.5, 7, 0, 1, "b"], h: [14.5, 3] } }),
      { look: { n: [16, 12.5, 6, 1, 2], h: [11.5, 2] }, portrait: { n: [28, 15.5, 11, 1, 3], h: [15.5, 3] } }),
    kiko: CAT, leo: CAT, sprinkles: CAT, calpurnia: also(also({}, CAT), { portrait: { n: [26, 15.5, 10, 1, 2], h: [15.5, 5] } }),
  };
  var BIG = { gonpo: 1, braxton: 1 }, HARD = {};
  ["#2b1d2a", "#1a1216", "#1f1418", "#f08a9a", "#c85a70", "#fffdf8"].forEach(function (h) { HARD[rgbKey(h)] = 1; });   // outline, nose, eyes, tongue: nothing is painted over these
  function ownFrame(id, n) { return n.indexOf(id + "_") === 0 ? n.slice(id.length + 1) : id === "calpurnia" && !/^(kiko|leo|sprinkles)_/.test(n) ? n : null; }
  function collarFriend(cv, sh, raw, id, neck) {
    var ker = neck.slice(0, 2) === "b_", c = COLLARS[ker ? neck.slice(2) : neck], g = cv.getContext && cv.getContext("2d"), W = sh.img.width, d, q = document.createElement("canvas"), x, y, i;
    if (!c || !g) return;
    q.width = W; q.height = sh.img.height; g = q.getContext("2d"); g.drawImage(raw, 0, 0);
    try { d = g.getImageData(0, 0, W, q.height).data; } catch (e) { return; }
    g = cv.getContext("2d");
    var lit = mixHex(c[0], "#ffffff", 0.38), red = {};
    red[rgbKey("#c8323a")] = c[0]; red[rgbKey("#8a2030")] = c[1]; red[rgbKey("#ee6e52")] = lit;   // Gonpo's own collar takes the colour
    if (id === "gonpo") Object.keys(sh.frames).forEach(function (name) {
      var f = sh.frames[name], px, py, k, o;
      if (ownFrame(id, name) === null) return;
      for (py = f.y; py < f.y + f.h; py++) for (px = f.x; px < f.x + f.w; px++) { k = (py * W + px) * 4; o = d[k + 3] && red[(d[k] << 16) | (d[k + 1] << 8) | d[k + 2]]; if (o) { g.fillStyle = o; g.fillRect(px, py, 1, 1); } }
    });
    Object.keys(sh.frames).forEach(function (name) {
      var fn = ownFrame(id, name), a = fn && WORN[id] && WORN[id][fn], n = a && a.n, f = sh.frames[name], face = fn === "portrait", big = face || BIG[id];
      if (!n || (id === "gonpo" && !ker)) return;
      function dot(px, py, col) {
        if (px < 0 || py < 0 || px >= f.w || py >= f.h) return;
        var k = ((f.y + py) * W + f.x + px) * 4;
        if (!d[k + 3] || HARD[(d[k] << 16) | (d[k + 1] << 8) | d[k + 2]]) return;
        if (id === "sam" && face && !(d[k] > 180 && d[k + 2] > 150)) return;   // (his long nose is in front of it)
        g.fillStyle = col; g.fillRect(f.x + px, f.y + py, 1, 1);
      }
      if (n[0] === "s") {
        var len = Math.max(Math.abs(n[3] - n[1]), Math.abs(n[4] - n[2]));
        for (i = 0; i <= len; i++) { x = Math.round(n[1] + (n[3] - n[1]) * i / len); y = Math.round(n[2] + (n[4] - n[2]) * i / len); dot(x, y, c[0]); if (n[5] > 1) dot(x, y + 1, c[1]); }
        if (ker) for (i = 0; i < (big ? 5 : 3); i++) for (x = 0; x < (big ? 5 : 3) - i; x++) dot(n[3] - x, n[4] + 1 + i, x === 0 ? c[1] : c[0]);
        else dot(n[3], n[4] + n[5], TAG);
        return;
      }
      var row = n[0], mid = n[1], half = n[2], deep = ker && n[4] > 2 ? 2 : n[4], back = n[5] === "b";
      for (x = Math.ceil(mid - half); x <= mid + half; x++) {
        var u = Math.abs(x - mid), y0 = row - Math.round(n[3] * u * u / (half * half));
        for (i = 0; i < deep; i++) dot(x, y0 + i, (big && u > half - 1.5) || (deep > 1 && i === deep - 1) ? c[1] : deep > 2 && i === 0 ? lit : c[0]);
      }
      if (back) return;
      if (ker) { var D = big ? 6 : 3; for (y = 0; y < D; y++) for (x = Math.ceil(mid - D + y); x <= mid + D - y; x++) dot(x, row + deep + y, Math.abs(x - mid) > D - y - 1 || y === D - 1 ? c[1] : c[0]); }
      else if (big) DISC.forEach(function (r, j) { for (var m = 0; m < 4; m++) if (r.charAt(m) !== ".") dot(Math.round(mid - 1.5) + m, row + deep - 1 + j, { y: TAG, h: "#fff0a8", d: "#c08a20" }[r.charAt(m)]); });
      else { dot(Math.floor(mid), row + deep, TAG); dot(Math.floor(mid) + 1, row + deep, TAG); }
    });
  }
  // A friend's hat, over the sprite just drawn with the same key, place and flip (tl: x, y is the corner, as in TB.spr)
  TB.friendHat = function (ctx, id, key, hat, x, y, flip, tl) {
    var f = TB.frame(key), H = HATS[hat], a = f && H && WORN[id] && WORN[id][ownFrame(id, key.split("/")[1])], h = a && a.h;
    if (!h) return;
    var big = BIG[id] || /portrait$/.test(key), rows = big ? H.b : H.s, w = rows[0].length, l = Math.round(h[0] + 0.5 - w / 2), t = h[1] - rows.length + (big ? 2 : 1);
    x = Math.round(x) - (tl ? 0 : f.ax); y = Math.round(y) - (tl ? 0 : f.ay);
    rows.forEach(function (r, j) { for (var c = 0; c < w; c++) if (r.charAt(c) !== ".") { ctx.fillStyle = H.c[r.charAt(c)]; ctx.fillRect(x + (flip ? f.w - 1 - l - c : l + c), y + t + j, 1, 1); } });
  };
  var furSheets = {}, plainImg = {};
  function sheetFor(id) { return D.friends[id] && TB.sheets && (D.friends[id].cat ? TB.sheets.cat : TB.sheets.friends); }
  // What three of them wear in the valley. Painted onto the sheets once, when they have loaded.
  TB.dressFriends = function () {
    [["calpurnia", "purple"], ["sam", "green"], ["hana", "red"]].forEach(function (w) {
      var sh = sheetFor(w[0]), k = D.friends[w[0]] && D.friends[w[0]].cat ? "cat" : "friends", cv;
      if (!sh) return;
      if (plainImg[k]) { collarFriend(sh.img, sh, plainImg[k], w[0], w[1]); return; }
      plainImg[k] = sh.img; cv = document.createElement("canvas"); cv.width = sh.img.width; cv.height = sh.img.height;
      if (!cv.getContext) return;
      cv.getContext("2d").drawImage(sh.img, 0, 0);
      collarFriend(cv, sh, plainImg[k], w[0], w[1]);
      sh.img = cv;
      Object.keys(sh.frames).forEach(function (n) { if (sh.frames[n].img) sh.frames[n].img = cv; });
    });
  };
  // the whole sheet with a player of this kind in this coat and collar, for opts.img in TB.spr (undefined: as they are)
  TB.friendImage = function (id, coatId, neck) {
    var F = FUR[id], c = D.coats[coatId], sh = sheetFor(id), k = id + "/" + (c ? coatId : "") + "/" + (neck || ""), m = {}, own = {}, raw = sh && (plainImg[D.friends[id].cat ? "cat" : "friends"] || sh.img);
    if (!F || !sh) return undefined;
    if (!c && !neck && !F.own) return raw === sh.img ? undefined : raw;
    if (furSheets[k]) return furSheets[k];
    if (!c) { furSheets[k] = TB.recolorImage(raw, F.own || {}); if (neck) collarFriend(furSheets[k], sh, raw, id, neck); return furSheets[k]; }
    F.m.forEach(function (h, i) { if (h) m[h] = c.body[i]; });
    Object.keys(F.x || {}).forEach(function (h) { m[h] = c.body[F.x[h]]; });
    (F.a || []).forEach(function (h, i) { m[h] = [c.plain[0], c.plain[1], c.ears[0]][i]; });
    (F.k || []).forEach(function (h, i) { if (h) m[h] = [c.ears[0], c.ears[0], c.ears[1]][i]; });
    (F.g || []).forEach(function (h, i) { m[h] = [c.plain[0], c.plain[1], c.ears[1]][i]; });
    (F.n || []).forEach(function (h, i) { m[h] = (NOSES[c.nose] || NOSES.dark)[i]; });
    furSheets[k] = TB.recolorImage(raw, m);
    Object.keys(sh.frames).forEach(function (n) { if (ownFrame(id, n) !== null) own[n] = sh.frames[n]; });
    streaks(furSheets[k], { frames: own }, coatId, false);
    if (neck) collarFriend(furSheets[k], sh, raw, id, neck);
    return furSheets[k];
  };

  // ---------------------------------------------------------------- the close-up faces
  // The "faces" sheet: seven kinds of face, each in every mood, drawn in role colours of its own (they come
  // with the sheet, in meta.roles, so there is nothing here to keep in step). A coat gives the head, ears and
  // body their own run of tones; tools/tibbies/facekit.py face_mapping does the same sums for the previews.
  function mixHex(a, b, t) {
    var p = TB.hexToRgb(a), q = TB.hexToRgb(b), s = "#", i, v;
    for (i = 0; i < 3; i++) { v = Math.floor(p[i] + (q[i] - p[i]) * t + 0.5).toString(16); s += v.length < 2 ? "0" + v : v; }
    return s;
  }
  D.faceMapping = function (coatId, markings, old) {
    var sh = TB.sheets.faces, R = sh && sh.meta && sh.meta.roles, m = {};
    if (!R) return m;
    var c = D.coats[coatId] || D.coats.gold, mk = markings || {}, head = c.fhead || c.head || c.body, pt = c.paleT || [0.32, 0.58];   // (fhead: a dark coat is a step lighter close up, so the eyes show)
    function pale(col) { return [mixHex(col, "#ffffff", pt[0]), mixHex(col, "#ffffff", pt[1])]; }
    var hp = c.pale || pale(head[0]), bp = (c.head ? null : c.pale) || pale(c.body[0]);
    var K = c.deep || mixHex(head[2], "#1a1216", 0.22), et = c.earTint === undefined ? 0.45 : c.earTint, e0 = c.ears[0], e1 = c.ears[1];
    var mz = mk.mask ? c.fmask || c.mask : c.plain, frost = (mk.mask && c.frost) || mixHex(mz[0], "#ffffff", 0.45);
    var chin = mk.bib ? c.white : mk.mask ? [frost, mz[0]] : [hp[1], hp[0]], bib = mk.bib ? c.white : c.body;
    var v = { A: c.body[0], B: c.body[1], D: c.body[2], l: bp[0], L: bp[1], H: head[0], I: head[1], J: head[2], p: hp[0], P: hp[1], K: K,
      q: mixHex(hp[1], e0, et * 0.6), Q: mixHex(hp[0], e0, et * 0.6), R: mixHex(head[0], e0, et), r: mixHex(head[1], e0, et), E: mixHex(head[2], e1, et), F: mixHex(K, e1, et),
      M: mz[0], N: mz[1], f: frost, u: chin[0], y: chin[1], W: bib[0], X: bib[1] };
    if (old) {
      // an old dog has gone grey round the mouth, in every mood: frost through the muzzle, a pale chin
      var G = "#e2dcd8";
      v.M = mixHex(v.M, G, 0.55); v.N = mixHex(v.N, G, 0.38); v.f = mixHex(v.f, "#ffffff", 0.4); v.u = mixHex(v.u, "#ffffff", 0.5); v.y = mixHex(v.y, G, 0.5);
    }
    if (c.nose) v.n = c.nose;
    Object.keys(v).forEach(function (k) { if (R[k]) m[R[k]] = v[k]; });
    return m;
  };
  // which face a dog has: its own (the roster says), François's for François, the long silky ears for anybody else
  TB.faceStyle = function (def) {
    if (typeof def === "string") def = TB.game && TB.game.dogDef ? TB.game.dogDef(def) : null;
    var own = def && D.rosterById && D.rosterById[def.id];   // (a dog out in the valley knows its name; the roster knows its face)
    return (def && def.face) || (def && def.markings && def.markings.face) || (own && own.face) || (def && def.id === "francois" ? "francois" : "silky");
  };
  var faceSheets = {};
  TB.faceImage = function (coatId, markings, old) {
    var mk = markings || {}, sh = TB.sheets.faces;
    if (!sh) return null;
    var k = coatId + (mk.mask ? "m" : "") + (mk.bib ? "b" : "") + (mk.crown ? "c" : "") + (mk.collar ? "k" + mk.collar : "") + (mk.hat ? "h" + mk.hat : "") + (mk.shades ? "g" + mk.shades : "") + (old ? "o" : "");
    if (faceSheets[k]) return faceSheets[k];
    faceSheets[k] = TB.recolorImage(sh.img, D.faceMapping(coatId, mk, old));
    streaks(faceSheets[k], sh, coatId, true);
    if (mk.crown || mk.collar || mk.hat || mk.shades) paintWorn(faceSheets[k], mk, "faces");
    return faceSheets[k];
  };

  // ---------------------------------------------------------------- items
  // kind: food, toy, find, seed, crop, decor, gear, gift
  function it(name, desc, kind, buy, sell, extra) {
    var o = { name: name, desc: desc, kind: kind, buy: buy || 0, sell: Math.ceil((sell || 0) / 2) };   // (the shops give half of what is written in the list below: biscuits are not to be had by the sackful)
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
    boiled_egg: it("Boiled egg", "Still warm. Peeled with care.", "food", 12, 4),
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
  // Things to take down into the Dream Caves: one charm, one collar, one thing carried and one thing worn at a
  // time (D.gearSlots). Every piece has a level, and there is no top one: five of the same make one of the next
  // level (kept as points: level L is 5 to the power L-1 of them). `at` is what a level gives, in numbers, and the
  // caves use the same sums (delve.js), so what a card says is what happens. Each level adds the same again.
  function upTo(v, top) { return Math.min(v, top); }
  function pc(v) { return Math.round(v * 100) + "%"; }
  function half(n) { return n === 1 ? "half a heart" : n % 2 ? (n >> 1) + " and a half hearts" : n / 2 + (n === 2 ? " heart" : " hearts"); }
  D.gear = {
    // (the first six keep their places in this list, and new ones go on the end: the score board knows them by number)
    ball: { slot: "toy", icon: "items/tennis_ball", power: "Fetch", name: "Tennis ball",
      at: function (l) { return { hits: l, dmg: 20 + 10 * (l - 1) }; },
      tell: function (l) { return l === 1 ? "Flies out and bonks 1 Jitter." : "Bounces and bonks " + l + " Jitters."; } },
    squeak: { slot: "toy", icon: "items/squeaky_toy", power: "Squeak", name: "Squeaky toy",
      at: function (l) { return { cd: Math.max(6, 10 - 0.25 * (l - 1)), rad: upTo(44 + 5 * (l - 1), 90), hold: upTo(1 + 0.3 * (l - 1), 4) }; },
      tell: function (l) { var a = D.gear.squeak.at(l); return "Squeaks every " + +a.cd.toFixed(1) + "s. Jitters nearby freeze for " + +a.hold.toFixed(1) + "s, less on deep floors."; } },
    lamp: { slot: "toy", icon: "items/lantern", power: "Lamplight", name: "Butter lamp",
      at: function (l) { return { rad: upTo(30 + 3 * (l - 1), 72), dmg: 2 + 2 * (l - 1) }; },
      tell: function (l) { return (l === 1 ? "A small light" : "A light " + pc(D.gear.lamp.at(l).rad / 30 - 1) + " wider") + " around you. It slows Jitters and wears them out."; } },
    coat: { slot: "wear", icon: "items/wool_coat", name: "Wool coat",
      at: function (l) { return { bumps: l }; },
      tell: function (l) { return "Takes " + (l === 1 ? "1 bump" : l + " bumps") + " for you. Good as new after each boss."; } },
    khata: { slot: "wear", icon: "items/khata", name: "Lucky khata",
      at: function (l) { return { hp: 1 + l }; },
      tell: function (l) { return "Out of hearts? Once a dream you get back up with " + half(1 + l) + "."; } },
    pouch: { slot: "wear", icon: "items/bean_pouch", name: "Bean pouch",
      at: function (l) { return { every: Math.max(20, 64 - 4 * l) }; },
      tell: function (l) { return "Shoo " + D.gear.pouch.at(l).every + " Jitters and get half a heart back."; } },
    charm_bell: { slot: "charm", icon: "items/charm_bell", name: "Bell charm", at: function (l) { return { v: 0.08 * l }; }, tell: function (l) { return "Your barks reach " + pc(0.08 * l) + " farther."; } },
    charm_lion: { slot: "charm", icon: "items/charm_lion", name: "Lion charm", at: function (l) { return { v: l }; }, tell: function (l) { return "You have " + half(l) + " more."; } },
    charm_moon: { slot: "charm", icon: "items/charm_moon", name: "Moon charm", at: function (l) { return { v: 0.05 * l }; }, tell: function (l) { return "You get " + pc(0.05 * l) + " more courage, so you level up sooner."; } },
    charm_sun: { slot: "charm", icon: "items/charm_sun", name: "Sun charm", at: function (l) { return { v: 0.1 * l }; }, tell: function (l) { return "The whole pack is " + pc(0.1 * l) + " stronger."; } },
    charm_snow: { slot: "charm", icon: "items/charm_snow", name: "Snow charm", at: function (l) { return { v: upTo(0.04 * l, 0.4) }; }, tell: function (l) { return "Jitters are " + pc(upTo(0.04 * l, 0.4)) + " slower."; } },
    collar_red: { slot: "collar", icon: "items/collar_red", name: "Red collar", at: function (l) { return { v: upTo(0.04 * l, 0.4) }; }, tell: function (l) { return "You run " + pc(upTo(0.04 * l, 0.4)) + " faster."; } },
    collar_blue: { slot: "collar", icon: "items/collar_blue", name: "Blue collar", at: function (l) { return { v: 0.12 * l }; }, tell: function (l) { return "Pick things up from " + pc(0.12 * l) + " farther away."; } },
    collar_gold: { slot: "collar", icon: "items/collar_gold", name: "Gold collar", at: function (l) { return { v: 0.2 * l }; }, tell: function (l) { return "Find " + pc(0.2 * l) + " more biscuits in the caves."; } },
    picnic: { slot: "toy", icon: "items/picnic", name: "Picnic basket", at: function (l) { return { v: upTo(0.25 * l, 2) }; }, tell: function (l) { return "Cheese, tea and bones last " + pc(upTo(0.25 * l, 2)) + " longer, up to 2 minutes."; } },
  };
  D.gearIds = Object.keys(D.gear);
  // ---------------------------------------------------------------- friends
  // Dogs who are not tibbies, and the cats. They keep their own posts in the valley; once befriended
  // they can be asked down into the Dream Caves, each with a move of their own.
  // want: what they ask for first ({item, qty} is given; {boss}, {returns}, {chase}, {found} take nothing). Most of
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
    // (fur: what the colours he was born with are called, where a player chooses a coat)
    booda: { id: "booda", name: "Booda", breed: "Labrador", friend: true, mid: true, voice: 0.6, tune: "booda", naps: [21, 6], fur: "Yellow",
      power: "f_breath", powerName: "The Long Breath", want: { chase: 3 }, wantText: "To be caught, 3 times" },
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
  D.gearSlots = { charm: "Charm", collar: "Collar", toy: "Carried", wear: "Worn" };
  D.gearSlotIds = Object.keys(D.gearSlots);
  D.gearNeed = function (l) { return Math.pow(5, l - 1); };   // points for level l
  D.gearLevel = function (pts) { var l = 0; while (l < 40 && pts >= D.gearNeed(l + 1)) l++; return l; };
  // What the trader asks to bring a piece to a level: biscuits and moonstones. (A busy day in the valley and a
  // good trip down the caves bring in 200 to 400 biscuits, and a trip to floor 20 four or five moonstones.)
  D.gearCost = function (l) {
    var B = [80, 200, 500, 1200, 3000], M = [0, 1, 3, 8, 20], over = Math.max(0, l - 5), k = Math.pow(2.5, over), i = Math.min(l, 5) - 1;
    return { b: Math.round(B[i] * k), m: Math.round(M[i] * k) };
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
    cafe: { title: "Café terrace", keeper: "cook", stock: ["butter_tea", "momo", "cheese", "turkey", "boiled_egg", "iced_coffee"] },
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
    lake: [["river_stone", 5], ["pingpong_ball", 2], ["bone", 3], ["old_boot", 3], ["sock", 1], ["letter", 1]],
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
