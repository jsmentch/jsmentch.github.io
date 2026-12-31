/* Little Lions: hearts and stickers. How fond of you everybody is (tibbies in st.pack, the other animals in
 * st.bonds), the gold heart that five hearts make, and the page of stickers at the back of the Pack Book. */
(function () {
  "use strict";
  var TB = window.TB, D = TB.data, game = TB.game, MOST = 5;

  // ---- hearts. { hearts, pets, petDay }, or null for somebody who is not a friend yet
  game.bond = function (id) {
    var st = TB.state, f = D.friends[id];
    if (!f) return (st.pack && st.pack[id]) || null;
    if (f.twinOf) id = f.twinOf;                     // (the brothers share theirs)
    if (!game.friendIn(id)) return null;
    st.bonds = st.bonds || {};
    return st.bonds[id] || (st.bonds[id] = { hearts: 1 });
  };
  game.hearts = function (id) { var b = game.bond(id); return b ? b.hearts || 1 : 0; };
  game.gold = function (id) { return game.hearts(id) >= MOST; };
  function nameOf(id) { var d = game.dogDef(id), lead = d && d.twinOf ? game.dogDef(d.twinOf) : d, bro = lead && lead.twin && game.dogDef(lead.twin); return bro ? lead.name + " and " + bro.name : d ? d.name : ""; }
  // n more towards the next heart. True when that made one (quiet: without a word or a sound, for whoever tells it themselves)
  game.warm = function (id, n, quiet) {
    var b = game.bond(id), h = b && (b.hearts || 1);
    if (!b || h >= MOST) return false;
    b.pets = (b.pets || 0) + n;
    if (b.pets < h * 2) return false;
    b.pets = 0; b.hearts = h + 1;
    if (quiet) return true;
    TB.sfx(b.hearts >= MOST ? "levelup" : "heart");
    if (b.hearts >= MOST) game.goldTold([id]);
    else TB.toast(nameOf(id) + (/ and /.test(nameOf(id)) ? " trust" : " trusts") + " you more.  " + b.hearts + " / 5 hearts", "items/heart", 3);
    return true;
  };
  game.goldTold = function (ids) { TB.toast(game.deepSay("gold", ids) + " In the caves, their " + (ids.length > 1 ? "moves start" : "move starts") + " at level 2.", game.goldKey(), 7); };
  // a whole heart at once, for something out of the ordinary. False if theirs is gold already
  game.heartUp = function (id, quiet) {
    var b = game.bond(id);
    if (!b || (b.hearts || 1) >= MOST) return false;
    var had = b.pets || 0, up;   // (what was done towards the next one is kept. It is never enough for a second heart)
    b.pets = 0;
    up = game.warm(id, (b.hearts || 1) * 2, quiet);
    if (up && b.hearts < MOST) b.pets = had;
    return up;
  };

  // ---- the deep cave heart: one whole heart for everybody who was there when floor 20, or any deeper one, went
  // quiet, once each (st.delve.deep20). ids: who was there. Gives back who got one, whose heart that turned gold, and
  // whose was gold already. Somebody who is not a friend yet is left out, and can still earn theirs later on.
  game.deepHearts = function (ids) {
    var had = TB.state.delve.deep20 || (TB.state.delve.deep20 = {}), out = { got: [], gold: [], full: [] };
    ids.forEach(function (id) {
      var f = D.friends[id];
      if (f && f.twinOf) id = f.twinOf;              // (the brothers share theirs: one between them)
      if (had[id] || !game.bond(id)) return;         // (François and the player have no hearts to fill)
      if (game.heartUp(id, true)) { had[id] = 1; out.got.push(id); if (game.gold(id)) out.gold.push(id); }
      else { had[id] = 2; out.full.push(id); }
    });
    return out;
  };
  // everybody by name, the brothers as two: "Pema, Leo and Sprinkles"; past four of them, "Pema, Leo and 3 more"
  function namesOf(ids) { return ids.reduce(function (o, id) { return o.concat(nameOf(id).split(" and ")); }, []); }
  function listed(l) { return l.length < 2 ? l.join("") : l.length > 4 ? l[0] + ", " + l[1] + " and " + (l.length - 2) + " more" : l.slice(0, -1).join(", ") + " and " + l[l.length - 1]; }
  // What is said of it (script.json: deep), each line for one of them and for more than one
  var DEEP = {
    quiet: ["Floor {f} is quiet. {names} trusts you more.", "Floor {f} is quiet. {names} trust you more."],
    quiet_gold: ["A gold heart for {names}!", "Gold hearts for {names}!"],
    trust: ["{names} trusts you more.", "{names} trust you more."],
    gold: ["A gold heart! {names} is your friend for good.", "Gold hearts! {names} are your friends for good."],
    full: ["{names} already has a gold heart.", "{names} already have gold hearts."],
    home: ["{names} trusts you more after that dream.", "{n} friends trust you more after that dream."],
    ribbon: ["{names} was brave with you on floor 20. One more heart!", "{names} were brave with you on floor 20. One more heart each!"],
  };
  game.deepSay = function (k, ids, floor) {
    var l = namesOf(ids);
    return game.fmt(game.S("deep." + k, DEEP[k])[l.length > 1 ? 1 : 0], { names: listed(l), n: l.length, f: floor });
  };
  // Whoever has a brave ribbon was there when The Cone was shooed, in a game from before there were such hearts
  // (2.4.1). They get theirs once, the first time the valley is entered.
  game.ribbonHearts = function () {
    var st = TB.state, r;
    if (st.flags.deep20_back) return;
    st.flags.deep20_back = 1;
    r = game.deepHearts(Object.keys(st.delve.brave || {}).filter(function (id) { return st.delve.brave[id]; }));
    if (r.got.length) TB.toast(game.deepSay("ribbon", r.got) + (r.gold.length ? " " + game.deepSay("quiet_gold", r.gold) : ""), r.gold.length ? game.goldKey() : "items/heart", 8);
  };
  // petted or greeted: it counts once a day
  game.fond = function (id) {
    var st = TB.state, b = game.bond(id);
    if (!b || b.petDay === st.day) return;
    b.petDay = st.day;
    if (id === "booda") game.warmBooda(); else game.warm(id, 1);
  };
  // Booda has three things that warm him (a pet, the first catch, an egg), so together they count for two a day at most.
  // False if he has had his two. (The deep cave heart is a whole one, and does not come through here)
  game.boodaFull = function () { var fl = TB.state.flags; return fl.booda_day === TB.state.day && fl.booda_steps >= 2; };
  game.warmBooda = function () {
    var st = TB.state, fl = st.flags;
    if (!game.bond("booda")) return false;
    if (fl.booda_day !== st.day) { fl.booda_day = st.day; fl.booda_steps = 0; }
    if (game.boodaFull()) return false;
    fl.booda_steps++;
    game.warm("booda", 1);
    return true;
  };

  // the gold heart, made from the red one
  game.goldKey = function () {
    if (!TB.sheets.deeds) {
      var f = TB.frame("ui/i_heart");
      if (!f) return "ui/i_heart";
      TB.sheets.deeds = { img: TB.recolorImage(f.img, { "#f08060": "#fbe27a", "#d24f40": "#f2c040", "#a83238": "#c48422" }), frames: { gold: { x: f.x, y: f.y, w: f.w, h: f.h, ax: f.ax, ay: f.ay } } };
    }
    return "deeds/gold";
  };

  // ---- stickers. n: how far along; of: how far there is to go; gift: biscuits
  function stat(k) { return function (st) { return (st.stats && st.stats[k]) || 0; }; }
  function best(st) { return (st.delve && st.delve.best) || 0; }
  function golds() {
    var n = 0, st = TB.state;
    Object.keys(st.pack || {}).forEach(function (id) { if (game.gold(id)) n++; });
    (D.friendList || []).forEach(function (id) { if (game.gold(id)) n++; });
    return n;
  }
  game.STICKERS = [
    { id: "first", name: "First friend", desc: "Bring home your first tibbie.", icon: "items/bandana", of: 1, gift: 5, n: function () { return TB.packSize(); } },
    { id: "wall", name: "Full wall", desc: "Bring home all twenty tibbies.", icon: "items/bone", of: TB.TOTAL, gift: 50, n: function () { return TB.packSize(); } },
    { id: "all", name: "Everybody's friend", desc: "Make friends with all the other animals too.", icon: "items/heart", of: (D.friendList || []).length, gift: 50, n: function () { return game.friendCount(); } },
    { id: "gold", name: "Heart of gold", desc: "Earn somebody's gold heart. Pet them each day, or share a treat.", icon: "gold", of: 1, gift: 15, n: golds },
    { id: "golds", name: "Ten gold hearts", desc: "Earn ten gold hearts.", icon: "gold", of: 10, gift: 60, n: golds },
    { id: "ten", name: "Deep sleeper", desc: "Reach floor 10 of the Dream Caves.", icon: "items/feather", of: 10, gift: 15, n: best },
    { id: "bottom", name: "All the way down", desc: "Reach floor 20 of the Dream Caves.", icon: "items/bell", of: 20, gift: 30, n: best },
    { id: "deeper", name: "Deeper still", desc: "Reach floor 40 of the Dream Caves.", icon: "items/star", of: 40, gift: 60, n: best },
    { id: "quiet", name: "Sweet dreams", desc: "Quiet every one of the old dreams.", icon: "items/note", of: (D.bossKinds || []).length || 4, gift: 30, n: function () { return game.bossCount(); } },
    { id: "garden", name: "Green paws", desc: "Pick 50 things you grew in the garden.", icon: "items/green_bean", of: 50, gift: 20, n: stat("harvests") },
    { id: "pong", name: "Table champion", desc: "Win 10 games of ping pong.", icon: "items/pingpong_ball", of: 10, gift: 25, n: stat("pingpongWins") },
    { id: "sky", name: "Clear skies", desc: "Chase off 25 hot-air balloons.", icon: "items/bubble_exclaim", of: 25, gift: 25, n: stat("balloons") },
    { id: "chase10", name: "Got you!", desc: "Catch Booda 10 times when he runs off with his toy.", icon: "items/tennis_ball", of: 10, gift: 20, n: stat("chases") },
    { id: "rally", name: "Long rally", desc: "Keep a rally going for 20 hits at ping pong.", icon: "items/paddle", of: 20, gift: 10, n: stat("pongBestRally") },
  ];
  game.stickerIcon = function (s) { return s.icon === "gold" ? game.goldKey() : s.icon; };
  game.stickerCount = function () { var got = TB.state.stickers || {}; return game.STICKERS.filter(function (s) { return got[s.id]; }).length; };
  // whatever has been earned since the last look. Several at once (an older game, opened with this for the first time) are told as one
  game.checkStickers = function () {
    var st = TB.state, got = (st.stickers = st.stickers || {}), fresh = game.STICKERS.filter(function (s) { return !got[s.id] && s.of > 0 && s.n(st) >= s.of; }), sum = 0;
    if (!fresh.length) return 0;
    fresh.forEach(function (s) { got[s.id] = st.day; sum += s.gift; });
    game.earn(sum, true);
    TB.sfx("levelup");
    TB.toast(fresh.length === 1 ? "New sticker: " + fresh[0].name + "!  +" + sum + " biscuits" : fresh.length + " new stickers in the Pack Book!  +" + sum + " biscuits", fresh.length === 1 ? game.stickerIcon(fresh[0]) : "items/star", 6);
    return fresh.length;
  };
  // a sticker, 24 across: white edge, a colour of its own, the thing itself. Not earned yet: only its shape
  var BACK = ["#f6a8bc", "#a8d4f4", "#fbe27a", "#a8e088", "#d8b8f0"];
  game.drawSticker = function (ctx, s, x, y) {
    var on = !!(TB.state.stickers || {})[s.id], i = game.STICKERS.indexOf(s), key = game.stickerIcon(s), f = TB.frame(key), r, w;
    for (r = -12; r < 12; r++) { w = Math.round(Math.sqrt(144 - (r + 0.5) * (r + 0.5))); ctx.fillStyle = on ? "#ffffff" : "#c8b8a0"; ctx.fillRect(x + 12 - w, y + 12 + r, w * 2, 1); }
    for (r = -10; r < 10; r++) { w = Math.round(Math.sqrt(100 - (r + 0.5) * (r + 0.5))); ctx.fillStyle = on ? BACK[i % BACK.length] : "#e4d6be"; ctx.fillRect(x + 12 - w, y + 12 + r, w * 2, 1); }
    if (f) TB.spr(ctx, key, x + 12 - Math.round(f.w / 2), y + 12 - Math.round(f.h / 2), { tl: true, alpha: on ? undefined : 0.3 });
  };
})();
