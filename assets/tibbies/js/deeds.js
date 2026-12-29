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
  // n more towards the next heart. True when that made one
  game.warm = function (id, n) {
    var b = game.bond(id), h = b && (b.hearts || 1), two;
    if (!b || h >= MOST) return false;
    b.pets = (b.pets || 0) + n;
    if (b.pets < h * 2) return false;
    b.pets = 0; b.hearts = h + 1; two = / and /.test(nameOf(id));
    TB.sfx(b.hearts >= MOST ? "levelup" : "heart");
    if (b.hearts >= MOST) TB.toast("A gold heart! " + nameOf(id) + (two ? " are" : " is") + " your friend for good. In the caves, their move starts at level 2.", game.goldKey(), 7);
    else TB.toast(nameOf(id) + (two ? " trust" : " trusts") + " you more.  " + b.hearts + " / 5 hearts", "items/heart", 3);
    return true;
  };
  // a whole heart at once, for something out of the ordinary. False if theirs is gold already
  game.heartUp = function (id) {
    var b = game.bond(id);
    if (!b || (b.hearts || 1) >= MOST) return false;
    b.pets = 0;
    return game.warm(id, (b.hearts || 1) * 2);
  };
  // petted or greeted: it counts once a day
  game.fond = function (id) {
    var st = TB.state, b = game.bond(id);
    if (!b || b.petDay === st.day) return;
    b.petDay = st.day;
    game.warm(id, 1);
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
