/* Little Lions: how somebody looks. One short description of anybody (a "look"), one way to draw it, the
 * tibbie designer, and playing as somebody else once that has been earned. */
(function () {
  "use strict";
  var TB = window.TB, D = TB.data, ui = TB.ui, view = TB.view, input = TB.input;
  var look = (TB.look = {});

  // A look is [animal, coat, marks, neck, hat], and a sixth number for the eyes if anything is worn there (older copies
  // of the game do not know of it, and take no notice). Whole numbers only. The shared parts of the game send it to
  // other people, so these lists are APPEND ONLY (and never longer than LIMITS in server/worker.js).
  look.ANIMALS = ["", "gonpo", "braxton", "fluff", "hana", "sam", "mochi", "kiko", "leo", "sprinkles", "calpurnia", "frenchie", "booda"];
  var KINDS = ["Tibbie", "Tibetan mastiff", "English mastiff", "Pekingese", "Japanese Chin", "Rough collie", "Poodle", "Tortie cat", "Dark tabby cat", "Light tabby cat", "White cat", "Frenchie", "Labrador"];
  // (a frenchie is dressed just as a tibbie is, on a sheet of its own. Anybody else has marks 1 and a coat, or 0: their own colours)
  look.PLAYABLE = look.ANIMALS.filter(function (id) { return id && id !== "frenchie"; });
  // the kinds of close-up face a player can choose (a pup's round face and François's own are not on the list)
  look.FACES = ["silky", "sunny", "fluffy", "grand", "ruff"];
  var FACE_NAMES = ["Silky ears", "Bright eyes", "Fluffy ears", "Very grand", "Big ruff"];
  look.COATS = ["gold", "red", "sable", "cream", "white", "black", "blacktan", "parti", "silver", "chocolate", "fox", "brindle"];   // (new ones go on the end: the number is what is sent to other players)
  look.MARKS = [["mask", 1], ["socks", 2], ["bib", 4], ["belly", 8]];
  look.NECKS = ["", "green", "red", "blue", "gold", "purple", "pink", "black", "b_red", "b_blue", "b_gold", "b_green", "b_white"];
  look.HATS = ["", "bow", "ribbon", "leaf", "knit", "flower", "crown", "headphones"];   // the last two are earned, not chosen
  var NECK_NAMES = ["None", "Green collar", "Red collar", "Blue collar", "Gold collar", "Purple collar", "Pink collar", "Black collar", "Red kerchief", "Blue kerchief", "Gold kerchief", "Green kerchief", "White kerchief"];
  var HAT_NAMES = ["None", "Red bow", "Blue bow", "Leaf", "Knitted hat", "Flower", "Flower crown", "Headphones"];

  look.EYES = ["", "black", "red", "blue", "green", "pink", "purple", "white"];   // sunglasses. (Tortoiseshell is François's alone: never on this list)
  var EYE_NAMES = ["None", "Black", "Red", "Blue", "Green", "Pink", "Purple", "White"];
  // where a colour is found, if not in the caves and by digging. Black is the pair the trader sells
  look.EYE_FROM = { black: "trader" };

  look.of = function (st) {
    var mk = st.markings || {}, bits = 0, worn = st.flags && st.flags.wearing;
    if (st.as && look.PLAYABLE.indexOf(st.as) >= 0) return [look.ANIMALS.indexOf(st.as), Math.max(0, look.COATS.indexOf(st.tint)), look.COATS.indexOf(st.tint) >= 0 ? 1 : 0, Math.max(0, look.NECKS.indexOf(mk.collar || "")), Math.max(0, look.HATS.indexOf(mk.hat || ""))];
    look.MARKS.forEach(function (m) { if (mk[m[0]]) bits |= m[1]; });
    var l = [mk.breed === "frenchie" ? look.ANIMALS.indexOf("frenchie") : 0, Math.max(0, look.COATS.indexOf(st.coat)), bits, Math.max(0, look.NECKS.indexOf(mk.collar || "")), Math.max(0, look.HATS.indexOf(worn || mk.hat || ""))], eyes = look.EYES.indexOf(mk.shades || "");
    if (eyes > 0) l.push(eyes);
    return l;
  };
  // Before 2.4.2 another look could be chosen for the Far Meadow and the boards (st.online). Now the others see you just as
  // you are. This puts such a save right, once, when the valley opens: what was worn there comes home only where nothing is worn.
  function okOnline(l) { return Array.isArray(l) && l.length === 5 && [look.ANIMALS.length, look.COATS.length, 16, look.NECKS.length, look.HATS.length].every(function (n, i) { return typeof l[i] === "number" && l[i] >= 0 && l[i] < n && l[i] % 1 === 0; }); }
  look.settle = function (st) {
    var l = st.online, mk = st.markings || (st.markings = {}), was, neck, hat;
    if (l === undefined) return;
    delete st.online;
    if (okOnline(l)) {
      was = look.of(st); neck = look.NECKS[l[3]]; hat = look.HATS[l[4]];
      if (!mk.collar && neck && !(st.coat === "fox" && neck === "green" && !st.as)) mk.collar = neck;
      if (!mk.hat && hat && !(st.flags && st.flags.wearing)) {
        if (l[4] <= 5) mk.hat = hat;
        else if (!st.as && TB.inv.count(EARNED[hat])) st.flags.wearing = hat;
      }
      if (l.some(function (v, i) { return v !== was[i]; })) TB.toast("You look the same everywhere now. You can still change what you wear.", "items/bandana", 7);
    }
    freshen();
    TB.store.write();
  };
  var EARNED = { crown: "flower_crown", headphones: "headphones" };   // hats that are things in the bag
  // the player in the valley, drawn again with whatever they now wear
  function freshen() {
    var pl = TB.player, st = TB.state;
    if (!pl) return;
    pl.markings = st.markings; pl.img = null;
    pl.accessory = st.as ? null : st.flags.wearing || null;
  }
  // the player in their own valley, ready to draw
  look.mine = function (st) { return look.dog(look.of(st || TB.state)); };
  look.dog = function (l) {
    var mk = {}, hat = look.HATS[l[4]], kind = look.ANIMALS[l[0]];
    if (kind && kind !== "frenchie") return { as: kind, coat: look.COATS[l[1]] || "cream", tint: l[2] & 1 ? look.COATS[l[1]] : null, neck: kind === "booda" && l[2] & 1 && look.COATS[l[1]] === "fox" && look.NECKS[l[3]] === "green" ? "" : look.NECKS[l[3]] || "", hat: look.HATS[l[4]] || "", markings: {}, phones: false };
    look.MARKS.forEach(function (m) { mk[m[0]] = !!(l[2] & m[1]); });
    if (l[3] && !(look.COATS[l[1]] === "fox" && look.NECKS[l[3]] === "green")) mk.collar = look.NECKS[l[3]];   // (his collar is not sent, whatever a visitor claims)
    if (typeof l[5] === "number" && look.EYES[l[5]]) mk.shades = look.EYES[l[5]];   // (a colour this game does not have yet: none)
    if (hat === "crown") mk.crown = true; else if (hat && hat !== "headphones") mk.hat = hat;
    if (kind) mk.breed = kind;
    return { as: null, coat: look.COATS[l[1]] || "cream", markings: mk, phones: hat === "headphones" };
  };

  // One frame of a friend or a cat, for any of the things a tibbie does: { key, flip, hop }.
  // (They have fewer pictures than a tibbie. Digging is a quick shuffle, dancing a wag, a cat's a hop.)
  look.animalFrame = function (id, state, dir, t, left) {
    var def = D.friends[id], cat = def && def.cat, side = dir !== "down", hop = 0, f = 0, key;
    function k(name) { return TB.friendSpr(id, name); }
    var go = state === "walk" || state === "run" || state === "dig";
    if (go) f = Math.floor(t * (state === "walk" ? (cat ? 8 : 6) : state === "run" ? (cat ? 13 : 10) : 12));
    if (state === "bark") hop = 2;
    if (state === "happy" || state === "dance") hop = cat ? Math.abs(Math.sin(t * 7)) * 3 : 0;
    var way = dir === "up" ? "walkup_" : dir === "down" ? "walkdown_" : "";
    if (cat && state === "idle") { go = true; f = 1; }   // (standing still, as the dogs do: it sits when told to)
    if (cat && go && way && state !== "dig" && TB.has(k(way + "0"))) { key = k(way + (f % 2)); go = false; }   // (from behind, or from in front: never mirrored)
    else if (cat) key = go ? k("walk_" + (f % 4)) : state === "sleep" || state === "sploot" ? k("sleep_" + (Math.floor(t * 0.7) % 2)) : k("sit_" + (Math.floor(t * 1.3) % 5 === 0 ? 1 : 0));
    else if (state === "sleep" || state === "sploot") key = k("lie_" + (Math.floor(t * 0.7) % 2));
    else if (state === "sit" || state === "scared") key = k("sit_" + (Math.floor(t * 1.1) % 2));
    else if (state === "happy" || state === "dance") key = k("wag_" + (Math.floor(t * 7) % 2));
    else if (dir === "up" && state !== "dig" && TB.has(k("walkup_0"))) key = k("walkup_" + (f % 2));
    else key = side || state === "dig" ? k("walkside_" + (f % 2)) : k("walk_" + (f % 2));
    return { key: key, flip: !!left && (cat ? go : /walkside/.test(key)), hop: hop };
  };

  // The frames of any look, through the one place that knows the tibbies' (Dog.frame)
  var puppet = null;
  look.frame = function (d, state, dir, t, left) {
    if (d.as) { var af = look.animalFrame(d.as, state, dir, t, left); af.img = TB.friendImage(d.as, d.tint, d.neck); return af; }
    if (!puppet) puppet = new TB.Dog({ id: "look", coat: "cream" });
    puppet.state = state; puppet.dir = dir; puppet.t = t; puppet.wag = puppet.blep = puppet.tilt = false;
    var f = puppet.frame();
    f.img = TB.coatImage(d.coat, d.markings);
    f.hop = 0;
    return f;
  };
  var TABLE = { gonpo: 1, braxton: 1 };   // (TABLE in tools/tibbies/art_friends.py)
  // d: look.dog(...). Feet at x, y. o: { shadow: false } leaves the shadow out, { table: true } is
  // at the ping pong table: two of them are wider than the bat, and have a picture of their own there
  look.draw = function (ctx, d, state, dir, t, x, y, left, o) {
    var f = look.frame(d, state, dir, t, left), low = o && o.table && TABLE[d.as] && f.key.replace("_walkup_", "_table_"), fr, hw;
    if (low && TB.has(low)) f.key = low;
    fr = TB.frame(f.key); hw = d.as && fr ? Math.max(6, Math.floor(fr.w / 2) - 3) : 7;
    if (!o || o.shadow !== false) { ctx.fillStyle = "rgba(28,20,32,0.28)"; ctx.fillRect(x - hw, y - 1, hw * 2, 3); }
    TB.spr(ctx, f.key, x, y + 2 - Math.round(f.hop || 0), { flip: f.flip, img: f.img });
    if (d.as && d.hat) TB.friendHat(ctx, d.as, f.key, d.hat, x, y + 2 - Math.round(f.hop || 0), f.flip);
    if (d.phones && !d.as && dir !== "up" && TB.drawPhones) TB.drawPhones(ctx, state, x, y);
    return fr ? fr.h : 20;
  };

  // the close-up of anybody who is not a tibbie, in their coat and whatever they wear
  look.portrait = function (ctx, d, x, y) {
    var k = TB.friendSpr(d.as, "portrait");
    TB.spr(ctx, k, x, y, { tl: true, img: TB.friendImage(d.as, d.tint, d.neck) });
    if (d.hat) TB.friendHat(ctx, d.as, k, d.hat, x, y, false, true);
  };

  // ---------------------------------------------------------------- the two things that open, each by its own road
  //   the caves done (The Cone shooed)      go down as anybody in this game's pack (this game only)
  //   the wall full (every tibbie home)     start a new game as any dog or cat (kept in this browser, through a new game)
  // Before 2.3.5 either one opened both. A game that was told so then (st.flags.wonTold) keeps both.
  var WON = "tibbies.won.v1";
  function told(st) { return !!(st.flags && st.flags.wonTold); }
  TB.cavesDone = function (st) { return !!(st && ((st.delve && st.delve.bosses && st.delve.bosses.boss_cone > 0) || told(st))); };
  TB.wallFull = function (st) { return !!(st && (st.seenEnding || Object.keys(st.pack || {}).length >= TB.TOTAL || told(st))); };
  // (st: a game that has just come in from a file. Left out: the one being played)
  TB.won = function (st) {
    st = st || TB.state;
    var now = TB.wallFull(st);
    try {
      if (now && !window.localStorage.getItem(WON)) window.localStorage.setItem(WON, "1");
      if (window.localStorage.getItem(WON)) return true;
    } catch (e) {}
    return now || !!(st && st.flags && st.flags.testOpen && TB.localTest);
  };

  // ---------------------------------------------------------------- the designer
  // start: { coat, markings }. done({ coat, markings }) or cancel()
  // start.any: any kind of animal at all, for a new game (start.as and start.tint: the one it is now). A friend's kind
  // comes back as { as, tint: a coat or null for their own colours, markings: { collar, hat } }
  // worn: for a game that has begun. Who you are stays as it is; only the neck, the head and the eyes can change.
  look.design = function (start, done, cancel, worn) {
    var mk = start.markings || {}, v = { name: start.name, coat: start.coat || "cream", neck: mk.collar || "", hat: start.wearing || mk.hat || "", eyes: mk.shades || "", face: look.FACES.indexOf(mk.face) >= 0 ? mk.face : "silky" };
    look.MARKS.forEach(function (m) { v[m[0]] = !!mk[m[0]]; });
    var any = !!start.any && !worn, kinds = any || start.as;
    function beast() { return !!kinds && look.PLAYABLE.indexOf(v.kind) >= 0; }
    v.kind = start.as || (mk.breed === "frenchie" ? "frenchie" : ""); v.fur = start.tint || "";
    function result() {
      var out = {};
      if (!beast()) look.MARKS.forEach(function (m) { out[m[0]] = v[m[0]]; });
      if (v.neck) out.collar = v.neck;
      if (v.hat) out.hat = v.hat;   // (worn: the flower crown and the headphones come back here too. look.redesign knows)
      if (v.eyes) out.shades = v.eyes;
      if (beast()) return { as: v.kind, tint: v.fur || null, coat: "cream", markings: out, name: v.name };
      if (v.kind === "frenchie") { out.breed = out.face = "frenchie"; return { coat: v.coat, markings: out, name: v.name }; }
      if (v.face !== "silky") out.face = v.face;
      return { coat: v.coat, markings: out, name: v.name };
    }
    // Anybody may be fox red. The green collar on a fox red coat is François's, and his alone; any other is fine.
    // (A Labrador is near enough his size and shape to be taken for him from across the meadow, so not on one of those either)
    function his(neck) { return neck === "green" && (beast() ? v.kind === "booda" && v.fur === "fox" : v.coat === "fox"); }
    function onlyHis() { if (his(v.neck)) v.neck = ""; }
    function turn(list, now, d) { return list[(list.indexOf(now) + d + list.length) % list.length]; }
    var hats = look.HATS.slice(0, 6);
    if (worn && !beast()) look.HATS.slice(6).forEach(function (h) { if (TB.inv.count(EARNED[h]) || v.hat === h) hats.push(h); });
    // the sunglasses found so far, in the order of the list
    var found = worn ? look.EYES.filter(function (c) { return c && (TB.state.shades || []).indexOf(c) >= 0; }) : [];
    var rows = [
      { label: "Coat", text: function () { return D.coats[v.coat].name; }, go: function (d) { v.coat = turn(look.COATS, v.coat, d); onlyHis(); } },
      { label: "Face", text: function () { return FACE_NAMES[look.FACES.indexOf(v.face)]; }, go: function (d) { v.face = turn(look.FACES, v.face, d); } },
      { label: "Mask", yes: "mask" }, { label: "White feet", yes: "socks" }, { label: "White chest", yes: "bib" }, { label: "White belly", yes: "belly" },
      { label: "Neck", text: function () { return !v.neck && v.kind === "gonpo" ? "His red collar" : NECK_NAMES[look.NECKS.indexOf(v.neck)]; }, go: function (d) { do { v.neck = turn(look.NECKS, v.neck, d); } while (his(v.neck)); } },
      { label: "Head", text: function () { return HAT_NAMES[look.HATS.indexOf(v.hat)]; }, go: function (d) { v.hat = turn(hats, v.hat, d); } },
    ];
    // (cats and the friends' kinds have no glasses that fit them yet. What they find is kept)
    var EYES = { label: "Eyes", still: beast() || !found.length, text: function () { return beast() ? "Not yet" : found.length ? EYE_NAMES[look.EYES.indexOf(v.eyes)] : "None yet"; }, go: function (d) { if (!this.still) v.eyes = turn([""].concat(found), v.eyes, d); } };
    // (a new tibbie is named afterwards, on a card of its own, and keeps that name)
    rows.forEach(function (r) { if (r.yes) { r.text = function () { return v[r.yes] ? "Yes" : "No"; }; r.go = function () { v[r.yes] = !v[r.yes]; }; } });
    var all = rows.slice(), most = worn ? 3 : any ? 9 : rows.length;
    var NECK = all[all.length - 2], HEAD = all[all.length - 1];
    var bare = all.filter(function (r) { return r.label !== "Face"; });   // (a frenchie has a face of its own)
    var who = { label: "Who", text: function () { return KINDS[look.ANIMALS.indexOf(v.kind)]; }, go: function (d) { v.kind = turn(look.ANIMALS, v.kind, d); onlyHis(); fill(); } };
    var fur = { label: "Coat", text: function () { return v.fur ? D.coats[v.fur].name : D.friends[v.kind].fur || D.friends[v.kind].name; }, go: function (d) { v.fur = turn([""].concat(look.COATS), v.fur, d); onlyHis(); } };
    function fill() {
      rows.length = 0;
      if (any) rows.push(who);
      rows.push.apply(rows, worn ? [NECK, HEAD, EYES] : beast() ? [fur, NECK, HEAD] : v.kind === "frenchie" ? bare : all);
    }
    fill();
    var POSES = [["idle", "down"], ["walk", "right"], ["sit", "down"], ["walk", "up"], ["happy", "down"], ["walk", "left"], ["sleep", "down"]];
    function surprise() {
      v.neck = TB.pick(look.NECKS); v.hat = Math.random() < 0.5 ? "" : TB.pick(hats);
      if (worn && !EYES.still) v.eyes = TB.pick([""].concat(found));
      if (!worn) {
        v.coat = TB.pick(look.COATS); v.face = TB.pick(look.FACES);
        look.MARKS.forEach(function (m) { v[m[0]] = Math.random() < 0.5; });
        if (any) v.kind = TB.pick(look.ANIMALS);
        v.fur = Math.random() < 0.3 ? "" : TB.pick(look.COATS);
      }
      onlyHis(); fill(); m.sel = rows.length;
      TB.sfx("select");
    }
    function press(r, d) { if (r.still) { TB.sfx("nope"); return; } r.go(d); TB.sfx("move"); }   // (nothing to choose there yet)
    var m = {
      kind: "design", sel: 0, t: 0, hideUnder: true, value: v, rows: rows,
      finish: function () { TB.sfx("heart"); ui.pop(m); done(result()); },
      cancel: function () { TB.sfx("back"); ui.pop(m); if (cancel) cancel(); },
      surprise: surprise,
      update: function (dt) {
        m.t += dt;
        var n = rows.length + 2;
        if (input.pressed("down")) { m.sel = (m.sel + 1) % n; TB.sfx("move"); }
        if (input.pressed("up")) { m.sel = (m.sel + n - 1) % n; TB.sfx("move"); }
        var d = (input.pressed("right") ? 1 : 0) - (input.pressed("left") ? 1 : 0);
        if (d && rows[m.sel]) press(rows[m.sel], d);
        if (input.pressed("confirm")) { input.consume("confirm"); if (rows[m.sel]) press(rows[m.sel], 1); else if (m.sel === rows.length) surprise(); else m.finish(); }
        else if (input.pressed("cancel") || input.pressed("menu")) { input.consume("cancel"); input.consume("menu"); m.cancel(); }
      },
      draw: function (ctx) {
        var wide = view.w >= (view.h < 200 ? 250 : 290), w = Math.min(view.w - 6, wide ? 300 : 206), rh = Math.min(18, Math.floor((view.h - (wide ? 58 : worn ? 104 : 126)) / most)), top = 22;
        // (a new game: what is chosen here is for good, and it says so under the picture)
        var pv = wide ? 92 : 0, note = TB.wrap(worn ? look.shadesHint(TB.state) : "You can change what you wear later. The rest stays.", wide ? pv - 8 : w - 18), nh = note.length * 10 + (note.length ? 2 : 0), ph = wide ? 0 : 50 + nh, h = Math.max(top + ph + most * rh + 28, wide ? (worn ? Math.min(150, view.h - 6) : 120) : 0), x = Math.round((view.w - w) / 2), y = Math.max(2, Math.round((view.h - h) / 2));
        TB.box(ctx, "ui/panel", x, y, w, h);
        TB.text(ctx, any ? "Who will you be?" : start.as || v.kind === "frenchie" ? "Your look" : "Your tibbie", x + 9, y + 6, { font: "b" });
        // the preview: a face, and the whole of them, going about their day
        var now = result(), pose = POSES[Math.floor(m.t / 1.6) % POSES.length], dog = now.as ? { as: now.as, tint: now.tint, neck: now.markings.collar || "", hat: now.markings.hat || "", markings: {} } : { coat: now.coat, markings: now.markings };
        if (now.markings.hat === "crown") now.markings.crown = true;
        dog.phones = now.markings.hat === "headphones";
        if (found.length) { var have = found.length + " of " + (look.EYES.length - 1); TB.text(ctx, have, x + w - 22, y + 7, { align: "right", color: TB.COL.inkSoft }); TB.spr(ctx, "items/sunglasses", x + w - 40 - TB.measure(have), y + 2, { tl: true }); }
        function face(fx, fy) {
          if (dog.as) look.portrait(ctx, dog, fx, fy);
          else TB.drawPortrait(ctx, dog.coat, dog.markings, fx, fy, "happy", null, dog.markings.breed === "frenchie" ? "frenchie" : undefined);
        }
        var bx = x + 8, by = y + top, bw = wide ? pv - 8 : w - 16, bh = wide ? h - top - 28 - nh : ph - 4 - nh;
        note.forEach(function (s, i) { TB.text(ctx, s, bx + Math.round(bw / 2), by + bh + 3 + i * 10, { align: "center", color: TB.COL.inkSoft }); });
        ctx.fillStyle = "#8ccc6a"; ctx.fillRect(bx, by, bw, bh); ctx.fillStyle = "#7abb5c"; ctx.fillRect(bx, by + bh - 9, bw, 9);
        if (wide && bh < 88) { face(bx + 6, by + Math.round(bh / 2) - 16); look.draw(ctx, dog, pose[0], pose[1], m.t, bx + bw - 22, by + bh - 6); }   // (a small phone on its side: no room to walk about)
        else if (wide) { face(bx + Math.round(bw / 2) - 16, by + 5); look.draw(ctx, dog, "walk", Math.floor(m.t / 3) % 2 ? "left" : "right", m.t, bx + Math.round(bw / 2) + Math.round((Math.floor(m.t / 3) % 2 ? 1.5 - m.t % 3 : m.t % 3 - 1.5) * 16), by + bh - 32); look.draw(ctx, dog, pose[0], pose[1], m.t, bx + Math.round(bw / 2), by + bh - 6); }
        else { face(bx + Math.round(bw * 0.3) - 16, by + 8); look.draw(ctx, dog, pose[0], pose[1], m.t, bx + Math.round(bw * 0.7), by + bh - 6); }
        var rx = x + (wide ? pv + 4 : 7), rw = w - (wide ? pv + 4 : 7) - 8, ry = y + top + ph;
        rows.forEach(function (r, i) {
          var yy = ry + i * rh, ty = yy + Math.round((rh - 8) / 2);
          if (m.sel === i) TB.hilite(ctx, rx, yy, rw, rh - 1);
          TB.text(ctx, r.label, rx + 4, ty);
          var vx = rx + (worn ? 44 : wide ? 66 : 68), vw = rx + rw - vx;
          if (!r.still) { TB.spr(ctx, "ui/i_arrow_l", vx, ty, { tl: true }); TB.spr(ctx, "ui/i_arrow_r", vx + vw - 10, ty, { tl: true }); }
          TB.text(ctx, r.text(), vx + Math.round(vw / 2) - 1, ty, { align: "center", color: r.still ? TB.COL.dim : TB.COL.goldDark });
          ui.hot(rx, yy, vx + Math.round(vw / 2) - rx, rh, function () { m.sel = i; press(r, -1); });
          ui.hot(vx + Math.round(vw / 2), yy, Math.round(vw / 2), rh, function () { m.sel = i; press(r, 1); });
        });
        var yb = y + h - 23, half = Math.floor((w - 22) / 2);
        if (m.sel >= rows.length) TB.hilite(ctx, x + 6 + (m.sel - rows.length) * (half + 6), yb - 2, half + 4, 20);
        TB.button(ctx, "Surprise me", x + 8, yb, half, function () { m.sel = rows.length; surprise(); });
        TB.button(ctx, "Done", x + 14 + half, yb, half, m.finish);
        ui.closeBox(ctx, x + w - 17, y + 4, m.cancel);
      },
    };
    ui.push(m);
    return m;
  };

  // for the player who is already here: from the pause menu, the Far Meadow and the score board alike. Only what is worn.
  // then(look): once it is chosen. heard(answer): what the server said to it, if it was told
  look.redesign = function (then, heard) {
    var st = TB.state, fl = st.flags, old = st.markings, was = st.as ? null : fl.wearing;
    return look.design({ coat: st.coat, markings: old, as: st.as, tint: st.tint, wearing: was }, function (r) {
      var mk = {}, hat = r.markings.hat || "";
      Object.keys(old).forEach(function (k) { mk[k] = old[k]; });
      if (r.markings.collar) mk.collar = r.markings.collar; else delete mk.collar;
      if (r.markings.shades) mk.shades = r.markings.shades; else delete mk.shades;
      if (hat !== (was || old.hat || "")) {   // (left as it was: so is a hat that is under the headphones)
        delete mk.hat;
        if (EARNED[hat]) fl.wearing = hat;
        else { if (!st.as) fl.wearing = null; if (hat) mk.hat = hat; }
      }
      st.markings = mk;
      freshen();
      TB.store.write();
      if (TB.net) TB.net.score(heard);
      if (typeof then === "function") then(look.of(st));
    }, null, true);
  };
  // the row in the pause menu that opens it
  look.title = function (st) { return st.as || (st.markings && st.markings.breed) ? "Your look" : "Your tibbie"; };

  // ---------------------------------------------------------------- sunglasses, found one colour at a time
  // Where the colours not found yet may be: a line for the wardrobe. (Before the caves have been spoken of, they are not named)
  look.shadesHint = function (st) {
    var have = st.shades || [], left = look.EYES.filter(function (c) { return c && have.indexOf(c) < 0; });
    if (look.PLAYABLE.indexOf(st.as) >= 0 || !left.length) return "";
    if (!left.some(function (c) { return !look.EYE_FROM[c]; })) return "The trader sells black ones.";
    if (!st.flags.cavesTold && !(st.delve && (st.delve.runs || st.delve.best)) && !(st.pack && st.pack.jampa)) return "Sunglasses are dug up now and then.";
    return "Big dreams in the caves leave sunglasses now and then. So does digging.";
  };
  // The colour is the player's from now on. True if it is a new one.
  look.gotShades = function (id) {
    var st = TB.state;
    if (!Array.isArray(st.shades)) st.shades = [];
    if (look.EYES.indexOf(id) < 1 || st.shades.indexOf(id) >= 0) return false;
    st.shades.push(id);
    var beast = look.PLAYABLE.indexOf(st.as) >= 0;
    TB.toast((id === "black" ? "Black sunglasses to wear." : "You found " + id + " sunglasses!") + (beast ? " They are kept for you." : " Put them on in " + look.title(st) + "."), "items/sunglasses", 6);
    return true;
  };

  // ---------------------------------------------------------------- being somebody else
  // the valley's player, drawn as an animal who is not a tibbie (st.as)
  look.dress = function (dog, id) {
    if (!id || !D.friends[id]) return;
    dog.as = id; dog.accessory = null;
    dog.voice = D.friends[id].voice || dog.voice;
    dog.draw = function (ctx, cam) {
      if (this.dir === "left") this.left = true; else if (this.dir === "right") this.left = false;
      var sx = Math.round(this.x - cam.x), sy = Math.round(this.y - cam.y) - Math.round(this.z);
      var h = look.draw(ctx, look.mine(), this.state, this.dir, this.t, sx, sy, this.left);
      if (this.emote) TB.spr(ctx, "items/" + this.emote, sx, sy - h + 1 + Math.round(Math.sin(this.t * 6)), { alpha: TB.clamp(this.emoteT * 4, 0, 1) });
    };
  };
  // everybody there is to be, for the list at the cave door (ids; "" is yourself)
  // who the player may go down the caves as: François, and whoever is in this game's pack (a brother comes with his brother)
  look.goers = function () {
    var out = TB.game.cavers();
    out.slice().forEach(function (id) { var d = TB.game.dogDef(id); if (d && d.twin && out.indexOf(d.twin) < 0) out.push(d.twin); });
    return out;
  };
  // and who they have chosen to be: an id, or null for themselves. Only once the caves are done in this very game
  look.goAs = function (st) {
    var as = st && st.delve && st.delve.as;
    return as && (TB.cavesDone(st) || (st.flags && st.flags.testOpen && TB.localTest)) && look.goers().indexOf(as) >= 0 ? as : null;
  };
  look.everybody = function () {
    return ["", "francois"].concat((D.roster || []).map(function (r) { return r.id; }), D.friendIds || []);
  };
})();
