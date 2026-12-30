/* Little Lions: how somebody looks. One short description of anybody (a "look"), one way to draw it, the
 * tibbie designer, and playing as somebody else once that has been earned. */
(function () {
  "use strict";
  var TB = window.TB, D = TB.data, ui = TB.ui, view = TB.view, input = TB.input;
  var look = (TB.look = {});

  // A look is [animal, coat, marks, neck, hat], whole numbers only. The shared parts of the game send it to
  // other people, so these lists are APPEND ONLY (and their lengths are in server/worker.js as LIMITS).
  look.ANIMALS = ["", "gonpo", "braxton", "fluff", "hana", "sam", "mochi", "kiko", "leo", "sprinkles", "calpurnia", "frenchie"];
  var KINDS = ["Tibbie", "Tibetan mastiff", "English mastiff", "Pekingese", "Japanese Chin", "Rough collie", "Poodle", "Tortie cat", "Dark tabby cat", "Light tabby cat", "White cat", "Frenchie"];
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

  look.of = function (st) {
    var mk = st.markings || {}, bits = 0, worn = st.flags && st.flags.wearing;
    if (st.as && look.PLAYABLE.indexOf(st.as) >= 0) return [look.ANIMALS.indexOf(st.as), Math.max(0, look.COATS.indexOf(st.tint)), look.COATS.indexOf(st.tint) >= 0 ? 1 : 0, Math.max(0, look.NECKS.indexOf(mk.collar || "")), Math.max(0, look.HATS.indexOf(mk.hat || ""))];
    look.MARKS.forEach(function (m) { if (mk[m[0]]) bits |= m[1]; });
    return [mk.breed === "frenchie" ? look.ANIMALS.indexOf("frenchie") : 0, Math.max(0, look.COATS.indexOf(st.coat)), bits, Math.max(0, look.NECKS.indexOf(mk.collar || "")), Math.max(0, look.HATS.indexOf(worn || mk.hat || ""))];
  };
  // how the others see you: as in the valley, unless something else was chosen for the Far Meadow and the boards (st.online)
  function okOnline(l) { return Array.isArray(l) && l.length === 5 && [look.ANIMALS.length, look.COATS.length, 16, look.NECKS.length, look.HATS.length].every(function (n, i) { return typeof l[i] === "number" && l[i] >= 0 && l[i] < n && l[i] % 1 === 0; }); }
  look.shown = function (st) { return okOnline(st.online) ? st.online.slice() : look.of(st); };
  // the player in their own valley, ready to draw
  look.mine = function (st) { return look.dog(look.of(st || TB.state)); };
  look.dog = function (l) {
    var mk = {}, hat = look.HATS[l[4]], kind = look.ANIMALS[l[0]];
    if (kind && kind !== "frenchie") return { as: kind, coat: look.COATS[l[1]] || "cream", tint: l[2] & 1 ? look.COATS[l[1]] : null, neck: look.NECKS[l[3]] || "", hat: look.HATS[l[4]] || "", markings: {}, phones: false };
    look.MARKS.forEach(function (m) { mk[m[0]] = !!(l[2] & m[1]); });
    if (l[3] && !(look.COATS[l[1]] === "fox" && look.NECKS[l[3]] === "green")) mk.collar = look.NECKS[l[3]];   // (his collar is not sent, whatever a visitor claims)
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
  // d: look.dog(...). Feet at x, y. o: { shadow: false } leaves the shadow out
  look.draw = function (ctx, d, state, dir, t, x, y, left, o) {
    var f = look.frame(d, state, dir, t, left), fr = TB.frame(f.key), hw = d.as && fr ? Math.max(6, Math.floor(fr.w / 2) - 3) : 7;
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
  // online: { look } to choose how the others see you instead: any kind, any coat. done(a look, or null: as in the valley)
  look.design = function (start, done, cancel, online) {
    var mk = start.markings || {}, v = { name: start.name, coat: start.coat || "cream", neck: mk.collar || "", hat: mk.hat || "", face: look.FACES.indexOf(mk.face) >= 0 ? mk.face : "silky" };
    look.MARKS.forEach(function (m) { v[m[0]] = !!mk[m[0]]; });
    var IN_GAME = "game", any = !!start.any, kinds = online || any || start.as;
    function beast() { return !!kinds && look.PLAYABLE.indexOf(v.kind) >= 0; }
    v.kind = start.as || (mk.breed === "frenchie" ? "frenchie" : ""); v.fur = start.tint || "";
    if (online) {
      var ol = okOnline(online.look) ? online.look : null, od = ol || look.of(TB.state);
      v.kind = ol ? look.ANIMALS[ol[0]] : IN_GAME; v.fur = ol && look.PLAYABLE.indexOf(v.kind) >= 0 && ol[2] & 1 ? look.COATS[ol[1]] : "";
      v.neck = look.NECKS[od[3]]; v.hat = look.HATS[od[4]];
      if (od[0] === 0 || look.ANIMALS[od[0]] === "frenchie") { v.coat = look.COATS[od[1]]; look.MARKS.forEach(function (m) { v[m[0]] = !!(od[2] & m[1]); }); }
    }
    function chosen() {   // (online) the look, in numbers
      var bits = 0;
      if (v.kind === IN_GAME) return null;
      if (beast()) return [look.ANIMALS.indexOf(v.kind), v.fur ? look.COATS.indexOf(v.fur) : 0, v.fur ? 1 : 0, look.NECKS.indexOf(v.neck), Math.max(0, hats.slice(0, 6).indexOf(v.hat))];
      look.MARKS.forEach(function (m) { if (v[m[0]]) bits |= m[1]; });
      return [look.ANIMALS.indexOf(v.kind), look.COATS.indexOf(v.coat), bits, look.NECKS.indexOf(v.neck), look.HATS.indexOf(v.hat)];
    }
    function result() {
      var out = {};
      if (online) return chosen();
      if (!beast()) look.MARKS.forEach(function (m) { out[m[0]] = v[m[0]]; });
      if (v.neck) out.collar = v.neck;
      if (v.hat) out.hat = v.hat;
      if (beast()) return { as: v.kind, tint: v.fur || null, coat: "cream", markings: out, name: v.name };
      if (v.kind === "frenchie") { out.breed = out.face = "frenchie"; return { coat: v.coat, markings: out, name: v.name }; }
      if (v.face !== "silky") out.face = v.face;
      return { coat: v.coat, markings: out, name: v.name };
    }
    // Anybody may be fox red. The green collar on a fox red coat is François's, and his alone; any other is fine.
    function his(neck) { return !beast() && v.coat === "fox" && neck === "green"; }
    function onlyHis() { if (his(v.neck)) v.neck = ""; }
    function turn(list, now, d) { return list[(list.indexOf(now) + d + list.length) % list.length]; }
    var hats = look.HATS.slice(0, 6);
    if (online) { if (TB.inv.count("flower_crown") || v.hat === "crown") hats.push("crown"); if (TB.inv.count("headphones") || v.hat === "headphones") hats.push("headphones"); }
    function hatRow() { return beast() ? hats.slice(0, 6) : hats; }
    var rows = [
      { label: "Coat", text: function () { return D.coats[v.coat].name; }, go: function (d) { v.coat = turn(look.COATS, v.coat, d); onlyHis(); } },
      { label: "Face", text: function () { return FACE_NAMES[look.FACES.indexOf(v.face)]; }, go: function (d) { v.face = turn(look.FACES, v.face, d); } },
      { label: "Mask", yes: "mask" }, { label: "White feet", yes: "socks" }, { label: "White chest", yes: "bib" }, { label: "White belly", yes: "belly" },
      { label: "Neck", text: function () { return !v.neck && v.kind === "gonpo" ? "His red collar" : NECK_NAMES[look.NECKS.indexOf(v.neck)]; }, go: function (d) { do { v.neck = turn(look.NECKS, v.neck, d); } while (his(v.neck)); } },
      { label: "Head", text: function () { return HAT_NAMES[look.HATS.indexOf(v.hat)]; }, go: function (d) { v.hat = turn(hatRow(), v.hat, d); } },
    ];
    // (a new tibbie is named afterwards, on a card of its own)
    if (start.name) rows.unshift({ label: "Name", ask: true, text: function () { return v.name; }, go: function () { TB.askName("What is your name, little lion?", v.name, function (n) { v.name = n; }, function () {}); } });
    rows.forEach(function (r) { if (r.yes) { r.text = function () { return v[r.yes] ? "Yes" : "No"; }; r.go = function () { v[r.yes] = !v[r.yes]; }; } });
    // online: who first, then whatever there is to choose for them
    var named = start.name ? rows[0] : null, all = rows.slice(named ? 1 : 0), most = online ? 8 : any ? 9 : rows.length;
    var NECK = all[all.length - 2], HEAD = all[all.length - 1];
    var bare = all.filter(function (r) { return r.label !== "Face"; });   // (the kind of face is only seen in close-ups, which the others never see; a frenchie has one of its own)
    var who = { label: "Who", text: function () { return v.kind === IN_GAME ? "As in my game" : KINDS[look.ANIMALS.indexOf(v.kind)]; }, go: function (d) { v.kind = turn((online ? [IN_GAME] : []).concat(look.ANIMALS), v.kind, d); if (beast() && hats.indexOf(v.hat) > 5) v.hat = ""; onlyHis(); fill(); } };
    var fur = { label: "Coat", text: function () { return v.fur ? D.coats[v.fur].name : D.friends[v.kind].name; }, go: function (d) { v.fur = turn([""].concat(look.COATS), v.fur, d); } };
    function fill() {
      rows.length = 0;
      if (named) rows.push(named);
      if (online || any) rows.push(who);
      if (v.kind !== IN_GAME) rows.push.apply(rows, beast() ? [fur, NECK, HEAD] : online || v.kind === "frenchie" ? bare : all);
    }
    fill();
    var POSES = [["idle", "down"], ["walk", "right"], ["sit", "down"], ["walk", "up"], ["happy", "down"], ["walk", "left"], ["sleep", "down"]];
    function surprise() {
      v.coat = TB.pick(look.COATS); v.face = TB.pick(look.FACES); v.neck = TB.pick(look.NECKS); v.hat = Math.random() < 0.5 ? "" : TB.pick(hats);
      look.MARKS.forEach(function (m) { v[m[0]] = Math.random() < 0.5; });
      if (online || any) v.kind = TB.pick(look.ANIMALS);
      v.fur = Math.random() < 0.3 ? "" : TB.pick(look.COATS);
      if (beast() && hats.indexOf(v.hat) > 5) v.hat = "";
      onlyHis(); fill(); m.sel = rows.length;
      TB.sfx("select");
    }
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
        if (d && rows[m.sel] && !rows[m.sel].ask) { rows[m.sel].go(d); TB.sfx("move"); }
        if (input.pressed("confirm")) { input.consume("confirm"); if (rows[m.sel]) { rows[m.sel].go(1); TB.sfx("move"); } else if (m.sel === rows.length) surprise(); else m.finish(); }
        else if (input.pressed("cancel") || input.pressed("menu")) { input.consume("cancel"); input.consume("menu"); m.cancel(); }
      },
      draw: function (ctx) {
        var wide = view.w >= 290, w = Math.min(view.w - 6, wide ? 300 : 206), rh = Math.min(18, Math.floor((view.h - (wide ? 58 : 104)) / most)), top = 22;
        var pv = wide ? 92 : 0, ph = wide ? 0 : 50, h = Math.max(top + ph + most * rh + 28, wide ? 120 : 0), x = Math.round((view.w - w) / 2), y = Math.max(2, Math.round((view.h - h) / 2));
        TB.box(ctx, "ui/panel", x, y, w, h);
        TB.text(ctx, online ? "How others see you" : any ? "Who will you be?" : start.as || v.kind === "frenchie" ? "Your look" : "Your tibbie", x + 9, y + 6, { font: "b" });
        // the preview: a face, and the whole of them, going about their day
        var now = result(), pose = POSES[Math.floor(m.t / 1.6) % POSES.length], dog = online ? look.dog(now || look.of(TB.state)) : now.as ? { as: now.as, tint: now.tint, neck: now.markings.collar || "", hat: now.markings.hat || "", markings: {} } : { coat: now.coat, markings: now.markings };
        function face(fx, fy) {
          if (dog.as) look.portrait(ctx, dog, fx, fy);
          else TB.drawPortrait(ctx, dog.coat, dog.markings, fx, fy, "happy", null, dog.markings.breed === "frenchie" ? "frenchie" : undefined);
        }
        var bx = x + 8, by = y + top, bw = wide ? pv - 8 : w - 16, bh = wide ? h - top - 28 : ph - 4;
        ctx.fillStyle = "#8ccc6a"; ctx.fillRect(bx, by, bw, bh); ctx.fillStyle = "#7abb5c"; ctx.fillRect(bx, by + bh - 9, bw, 9);
        if (wide) { face(bx + Math.round(bw / 2) - 16, by + 5); look.draw(ctx, dog, "walk", Math.floor(m.t / 3) % 2 ? "left" : "right", m.t, bx + Math.round(bw / 2) + Math.round((Math.floor(m.t / 3) % 2 ? 1.5 - m.t % 3 : m.t % 3 - 1.5) * 16), by + bh - 32); look.draw(ctx, dog, pose[0], pose[1], m.t, bx + Math.round(bw / 2), by + bh - 6); }
        else { face(bx + Math.round(bw * 0.3) - 16, by + 8); look.draw(ctx, dog, pose[0], pose[1], m.t, bx + Math.round(bw * 0.7), by + bh - 6); }
        var rx = x + (wide ? pv + 4 : 7), rw = w - (wide ? pv + 4 : 7) - 8, ry = y + top + ph;
        rows.forEach(function (r, i) {
          var yy = ry + i * rh, ty = yy + Math.round((rh - 8) / 2);
          if (m.sel === i) TB.hilite(ctx, rx, yy, rw, rh - 1);
          TB.text(ctx, r.label, rx + 4, ty);
          var vx = rx + (wide ? 66 : 68), vw = rx + rw - vx;
          if (!r.ask) { TB.spr(ctx, "ui/i_arrow_l", vx, ty, { tl: true }); TB.spr(ctx, "ui/i_arrow_r", vx + vw - 10, ty, { tl: true }); }
          TB.text(ctx, r.text(), vx + Math.round(vw / 2) - 1, ty, { align: "center", color: r.ask ? TB.COL.blue : TB.COL.goldDark });
          ui.hot(rx, yy, vx + Math.round(vw / 2) - rx, rh, function () { m.sel = i; r.go(-1); TB.sfx("move"); });
          ui.hot(vx + Math.round(vw / 2), yy, Math.round(vw / 2), rh, function () { m.sel = i; r.go(1); TB.sfx("move"); });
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

  // from the pause menu: the same, for the player who is already here
  look.rename = function (name) {
    var st = TB.state;
    if (!name || name === st.name) return;
    st.name = name;
    if (TB.player) TB.player.name = name;
    if (TB.net) { TB.net.setName(""); TB.net.score(); }   // (the boards go by the tibbie's name again)
    TB.store.write();
  };
  look.redesign = function () {
    var st = TB.state;
    look.design({ coat: st.coat, markings: st.markings, name: st.name, as: st.as, tint: st.tint }, function (r) {
      st.coat = r.coat; st.markings = r.markings; st.tint = r.tint || null;
      if (TB.player) { TB.player.coat = r.coat; TB.player.markings = r.markings; TB.player.img = null; }
      look.rename(r.name);
      TB.store.write();
    });
  };

  // from the Far Meadow and the score board: how the others see you. The valley does not change.
  look.change = function (then) {
    var st = TB.state;
    return look.design({}, function (l) {
      if (l) st.online = l; else delete st.online;
      TB.store.write();
      if (TB.net) TB.net.score();
      if (then) then(look.shown(st));
    }, null, { look: st.online });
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
