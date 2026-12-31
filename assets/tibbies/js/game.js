/* Little Lions: the rules. Time, the pack, befriending, garden, shops, balloons, the wall. */
(function () {
  "use strict";
  var TB = window.TB;
  var T = TB.TILE;
  var D = TB.data;
  var game = (TB.game = {});

  TB.FRANCOIS = { id: "francois", name: "François", coat: "fox", markings: { mask: true, socks: true, bib: true, belly: true, collar: "green" }, age: "elder", voice: 0.62, face: "francois" };
  TB.TOTAL = 20;

  // script lookup with a fallback so missing text never breaks a scene
  function S(path, fallback) {
    var o = D.script || {}, parts = path.split(".");
    for (var i = 0; i < parts.length; i++) { if (o == null) break; o = o[parts[i]]; }
    return o == null ? fallback : o;
  }
  game.S = S;
  function one(arr) { return Array.isArray(arr) ? TB.pick(arr) : arr; }
  function fmt(str, vars) { return String(str).replace(/\{(\w+)\}/g, function (m, k) { return vars[k] !== undefined ? vars[k] : m; }); }
  game.fmt = fmt;

  // ---------------------------------------------------------------- time
  var DAY_SECONDS = 14 * 60;
  var time = (TB.time = {
    perSecond: 1440 / DAY_SECONDS,
    hour: function () { return TB.state.clock / 60; },
    isNight: function () { var h = TB.state.clock / 60; return h < 5.5 || h >= 20.5; },
    // 0 = full day, 1 = deep night
    darkness: function () {
      var h = TB.state.clock / 60;
      if (h >= 7 && h < 18) return 0;
      if (h >= 18 && h < 20.5) return (h - 18) / 2.5;
      if (h >= 20.5 || h < 5) return 1;
      return 1 - (h - 5) / 2; // 5..7 dawn
    },
    // warm tint strength at dusk and dawn
    glow: function () {
      var h = TB.state.clock / 60;
      if (h >= 17 && h < 20.5) return 1 - Math.abs(h - 18.75) / 1.75;
      if (h >= 5 && h < 7.5) return 1 - Math.abs(h - 6.25) / 1.25;
      return 0;
    },
    label: function () {
      var m = Math.floor(TB.state.clock), h = Math.floor(m / 60), mm = Math.floor((m % 60) / 10) * 10;
      var ap = h >= 12 ? "pm" : "am", hh = h % 12 === 0 ? 12 : h % 12;
      return hh + ":" + (mm < 10 ? "0" : "") + mm + ap;
    },
    advance: function (dt) {
      var st = TB.state;
      st.clock += dt * time.perSecond;
      if (st.clock >= 1440) { st.clock -= 1440; st.day++; TB.emit("newday", st.day); }
    },
    skipTo: function (hour) {
      var st = TB.state, target = hour * 60;
      if (target <= st.clock) { st.day++; st.clock = target; TB.emit("newday", st.day); } else st.clock = target;
    },
  });

  // ---------------------------------------------------------------- roster helpers
  // A tibbie who was given something to wear (roster "wears") has it on from the day they join.
  game.syncWorn = function () {
    var st = TB.state;
    (D.roster || []).forEach(function (r) {
      if (!r.wears) return;
      var on = !!(st && st.pack && st.pack[r.id]);
      if (!!r.markings[r.wears] === on) return;
      r.markings[r.wears] = on;
      var d = TB.play && TB.play.dogs && TB.play.dogs[r.id];
      if (d) d.img = null;
    });
  };
  // the player's markings, with the flower crown if they have it on
  TB.playerMarkings = function () {
    var st = TB.state, mk = st.markings || {};
    if (!st.flags || st.flags.wearing !== "crown") return mk;
    var out = {};
    Object.keys(mk).forEach(function (k) { out[k] = mk[k]; });
    out.crown = true;
    return out;
  };
  game.dogDef = function (id) { return id === "francois" ? TB.FRANCOIS : (D.rosterById || {})[id] || (D.friends || {})[id]; };
  // ---- friends: 0 not asked yet, 1 they have said what they would like, 2 a friend (comes to the caves)
  // A twin has no stage of his own: Sprinkles is "in" when Leo is.
  function stageId(id) { var f = (D.friends || {})[id]; return f && f.twinOf ? f.twinOf : id; }
  game.friendStage = function (id) { return TB.state.flags["fq_" + stageId(id)] || 0; };
  game.friendIn = function (id) { return game.friendStage(id) >= 2; };
  // ---- who has turned up in the valley yet. The friends do not all stand waiting from the first morning:
  // they arrive one by one as the pack grows, and the two by the cave only once Jampa is out of it.
  // (Anybody already met stays: an old save loses nobody. Once here, always here: the flag "fa_<id>".)
  var ARRIVES = { gonpo: 0, leo: 2, hana: 4, sam: 6, fluff: 8, booda: 9, kiko: 10 };   // by the size of the pack
  game.friendHere = function (id) {
    var st = TB.state, f = (D.friends || {})[id];
    if (!f) return false;
    if (f.twinOf) return game.friendHere(f.twinOf);
    if (f.comesWith) return game.friendHere(f.comesWith);
    if (st.flags["fa_" + id] || game.friendStage(id) > 0) return true;
    var runs = (st.delve && st.delve.runs) || 0;
    if (id === "braxton") return !!st.pack.jampa;                       // he comes to keep the cave mouth after Jampa is out
    if (id === "mochi") return runs > 0 && TB.packSize() >= 6;          // she wants news of the caves: there has to be some
    return TB.packSize() >= (ARRIVES[id] === undefined ? 0 : ARRIVES[id]);
  };
  // Whose wish has just become possible: everything asked for is in the bag, or all its parts are. Said once
  // each (the flag "rd_<id>"), quietly, so nobody has to keep opening the To do list to find out.
  game.newlyReady = function () {
    var st = TB.state, out = [];
    function check(id, name, item, ok) {
      if (!item) return;
      var k = "rd_" + id;
      if (ok && !st.flags[k]) { st.flags[k] = 1; out.push(name); }
      else if (!ok && st.flags[k]) delete st.flags[k];   // (the things were used for something else: it may be said again)
    }
    (D.roster || []).forEach(function (d) {
      if (st.pack[d.id] || !st.met[d.id] || !d.want || d.want.type !== "item") return;
      check(d.id, d.name, d.want.item, game.wantMet(d) || (D.recipes[d.want.item] && game.canCraft(d.want.item)));
    });
    (D.friendList || []).forEach(function (id) {
      var f = D.friends[id];
      if (game.friendStage(id) !== 1 || !f.want || !f.want.item) return;
      check(id, f.name, f.want.item, game.friendWantMet(id) || (D.recipes[f.want.item] && game.canCraft(f.want.item)));
    });
    return out;
  };
  // the friends who have come since this was last asked (each is marked as here from now on)
  game.friendArrivals = function () {
    var st = TB.state, out = [];
    (D.friendList || []).forEach(function (id) {
      if (st.flags["fa_" + id] || !game.friendHere(id)) return;
      if (TB.scene === TB.play && TB.play.animal && !TB.play.animal(id)) return;   // (they take their place the next time you come out: said then, not before)
      st.flags["fa_" + id] = 1;
      if (game.friendStage(id) === 0 && id !== "gonpo" && !D.friends[id].comesWith) out.push(id);
    });
    return out;
  };
  // ---- the four big dreams at the bottom of each band of the caves
  // kind: "boss_balloon" | "boss_vacuum" | "boss_storm" | "boss_cone" (the "boss_" may be left off)
  game.bossBeaten = function (kind) {
    var d = TB.state.delve, b = (d && d.bosses) || {};
    kind = String(kind || "");
    if (kind.indexOf("boss_") !== 0) kind = "boss_" + kind;
    return (b[kind] || 0) > 0;
  };
  game.bossCount = function () {
    var n = 0;
    (D.bossKinds || []).forEach(function (k) { if (game.bossBeaten(k)) n++; });
    return n;
  };
  // how many of the friends who count (D.friendList) are friends now
  game.friendCount = function () {
    var n = 0;
    (D.friendList || []).forEach(function (id) { if (game.friendIn(id)) n++; });
    return n;
  };
  // Mochi: has anyone come back up from the caves since she was last told?
  game.friendNews = function (id) {
    var f = (D.friends || {})[id], st = TB.state;
    if (!f || !f.want || !f.want.returns || game.friendStage(id) !== 1) return false;
    return ((st.delve && st.delve.runs) || 0) > (st.flags[id + "_runs"] || 0);
  };
  // Is what they asked for done or in the bag? item wants are given (and taken); boss, returns, chase and
  // found wants take nothing.
  game.friendWantMet = function (id) {
    var f = (D.friends || {})[id], w = f && f.want, st = TB.state;
    if (!w) return true;
    if (w.item && !game.hasWish(w.item, w.qty)) return false;
    if (w.night && !time.isNight()) return false;
    if (w.floor && (st.delve.best || 0) < w.floor && TB.delve && TB.delve.start) return false;
    // if the caves failed to load, their wishes are waived so nobody is left out for good
    var caves = !!(TB.delve && TB.delve.start);
    if (w.boss && caves && !game.bossBeaten(w.boss)) return false;
    if (w.returns && caves && (st.flags[id + "_n"] || 0) < w.returns) return false;   // told often enough (mochi_n)
    if (w.chase && (st.flags[id + "_n"] || 0) < w.chase) return false;                // caught often enough (booda_n)
    if (w.found && (st.flags[w.found] || 0) < 3) return false;                        // found, and with you or home (sprinkles 3 or 4)
    return true;
  };
  // what a friend would like, as the To do list words it
  game.friendWantText = function (id) {
    var f = (D.friends || {})[id], w = f && f.want;
    if (!f) return "";
    var t = f.wantText || "";
    // something made out of finds: how far along the finding is, until the thing itself is in the bag
    if (w && w.item) t += game.madeNote(w.item);
    var times = w && (w.returns || w.chase);
    if (times) t = t.replace(/,?\s*\d+ times\.?$/, "") + " (" + Math.min(times, TB.state.flags[id + "_n"] || 0) + " / " + times + ")";
    return t;
  };
  game.friendJoin = function (id, quiet) {
    var st = TB.state;
    id = stageId(id);
    var f = (D.friends || {})[id];
    if (!f || game.friendIn(id)) return false;
    st.flags["fq_" + id] = 2;
    // the brother who was lost is home for good
    var twin = f.twin && D.friends[f.twin];
    if (twin) st.flags[f.twin] = 4;
    if (!quiet) {
      TB.sfx("levelup");
      if (twin) TB.toast(f.name + " and " + twin.name + " are friends. Ask for them at the cave mouth: " + (f.powerName || "they come as one") + ".", "ui/i_heart", 6);
      else TB.toast(f.name + " is a friend. Ask for " + f.name + " at the cave mouth" + (f.powerName ? ": " + f.powerName : "") + ".", "ui/i_heart", 6);
    }
    // somebody who goes wherever this one goes (Calpurnia, with Braxton)
    (D.friendIds || []).forEach(function (cid) {
      var c = D.friends[cid];
      if (c.comesWith !== id || game.friendIn(cid)) return;
      st.flags["fq_" + cid] = 2;
      if (!quiet) TB.toast(c.name + " will come down too. She goes where " + f.name + " goes.", "ui/i_heart", 6);
    });
    TB.store.write();
    return true;
  };
  // everyone who can be asked down into the caves: François, the pack in roster order, then friends
  game.cavers = function () {
    var st = TB.state, out = ["francois"];
    (D.roster || []).forEach(function (r) { if (st.pack[r.id]) out.push(r.id); });
    (D.friendList || D.friendIds || []).forEach(function (id) { if (game.friendIn(id)) out.push(id); });
    return out;
  };
  game.inPack = function (id) { return !!TB.state.pack[id]; };

  game.wantText = function (def) {
    var w = def.want;
    if (def.friend) return game.friendWantText(def.id);
    if (!w) return "";
    if (w.type === "item" && w.item === "garden_shears") return "Cut free with shears" + (TB.inv.count(w.item) ? "" : " (ask the gardener)");
    if (w.type === "item") {
      // (how many are in the bag so far, for a plain thing wanted in numbers: a made thing says its own parts)
      var have = TB.inv.count(w.item), some = w.qty > 1 && !D.recipes[w.item] && have > 0 && have < w.qty ? " (" + have + " so far)" : "";
      return (w.qty > 1 ? w.qty + " × " : "") + ((D.items[w.item] || {}).name || w.item) + some + game.madeNote(w.item);
    }
    var deed = w.deed;
    if (deed === "balloon") return "See a balloon chased off";
    if (deed === "pingpong") return "Beat François at ping pong";
    if (deed === "night") return "Visit at night";
    if (deed === "sit") return "Sit quietly beside them";
    if (deed === "wheel") return "Spin every courtyard prayer wheel in one day";
    if (deed === "crown") return "Wear a flower crown";
    if (deed.indexOf("delve") === 0) return "To be found, on floor " + deed.slice(5) + " of the Dream Caves";
    if (deed.indexOf("friend:") === 0) { var f = game.dogDef(deed.slice(7)); return "Bring " + (f ? f.name : "a friend") + " along"; }
    return deed;
  };

  // can this dog's wish be granted right now?
  game.wantMet = function (def) {
    var st = TB.state, w = def.want;
    if (!w) return true;
    if (w.type === "item") return game.hasWish(w.item, w.qty);
    var deed = w.deed, met = st.met[def.id] || {};
    if (deed === "balloon") return st.stats.balloons > (met.balloons || 0);
    // if a mini-game failed to load, its wish is waived so the pack can still be completed
    if (deed === "pingpong") return st.stats.pingpongWins > 0 || !(TB.pingpong && TB.pingpong.start);
    if (deed === "night") return time.isNight();
    if (deed === "sit") return !!st.flags["sat_" + def.id];
    if (deed === "wheel") return !!st.flags.wheelsAll;
    if (deed === "crown") return st.flags.wearing === "crown";
    if (deed.indexOf("delve") === 0) return st.delve.best >= parseInt(deed.slice(5), 10) || !(TB.delve && TB.delve.start);
    if (deed.indexOf("friend:") === 0) return st.followers.indexOf(deed.slice(7)) >= 0;
    return false;
  };

  // a crown that has left the bag (given away, sold) cannot stay on the head
  function crownCheck() {
    var st = TB.state;
    if (st.flags.wearing === "crown" && !TB.inv.count("flower_crown")) {
      st.flags.wearing = null;
      if (TB.player) TB.player.accessory = null;
    }
  }

  game.befriend = function (dog) {
    var st = TB.state, def = dog.def;
    if (st.pack[def.id]) return;
    if (def.want && def.want.type === "item") game.takeWish(def.want.item, def.want.qty);
    crownCheck();
    var before = TB.packSize();
    if (dog.tangled) { dog.tangled = false; dog.frozen = false; if (dog.ownHome) dog.home = dog.ownHome; }   // (out of the bramble, however it came about)
    st.pack[def.id] = { hearts: 1, joined: Date.now(), n: before + 1 };
    game.syncWorn();
    if (def.fact && st.facts.indexOf(def.id) < 0) st.facts.push(def.id);
    var n = TB.packSize();
    TB.sfx("join");
    dog.setState("happy"); dog.say("bubble_heart", 3);
    if (TB.play) TB.play.burst(dog.x, dog.y - 10, "items/heart", 8);
    // nobody comes home empty-pawed: each little lion brings biscuits (st.flags.purse counts who has paid in)
    st.flags.purse = (st.flags.purse || before) + 1;
    game.earn(game.HOME_PURSE, true, dog.x, dog.y - 22);
    TB.toast(def.name + " joined the pack!  " + n + " / " + TB.TOTAL + "  (+" + game.HOME_PURSE + " biscuits)", "ui/i_paw", 4.5);
    if (game.followerCount() < game.FOLLOW_MAX) st.followers.push(def.id);   // three at most, friends included; François on his walk is extra
    // new places
    TB.world.zones.forEach(function (z) {
      if (z.need > before && z.need <= n) {
        setTimeout(function () { TB.toast("The mist lifts from " + (D.zoneNames[z.id] || z.id) + ".", "ui/i_star", 5); TB.sfx("unlock"); }, 1400);
      }
    });
    if (before < 4 && n >= 4) setTimeout(function () { TB.toast("Something stirs in the cave below the wall.", "ui/i_moon", 5); }, 3000);
    if (before < 2 && n >= 2) setTimeout(function () { TB.toast("The pack takes turns on the wall. Lookouts earn biscuits.", "ui/i_biscuit", 5); }, 4600);
    if (S("francois.pack_milestones." + n)) st.flags.milestone = n;
    game.assignRoles(true);
    if (TB.play && TB.play.lineUp && TB.scene === TB.play) TB.play.lineUp(true);   // walking with you from here: beside you, not on top of you
    TB.store.write();
    TB.emit("befriend", def.id, n);
  };

  // ---------------------------------------------------------------- who is where
  // Everyone in the pack is walking with you, on the wall, or pottering in the courtyard. And one of them,
  // from a pack of two, is asleep on the old monk's feet (play.oldmonk, made in play.enter).

  // Who has the old monk's feet: a pack dog who is neither walking with you nor taking a turn on the wall.
  // Whoever has the job keeps it for the day (st.flags.warmer, st.flags.warmerDay), wall turns included, until
  // asked along on a walk. Once Lhamo, the retired bed-warmer, is home it is always hers, unless she is out
  // walking with you. Nobody has it while the pack gathers for the sunset (play.gathering): the ending gets everybody.
  function footWarmer(ids, wallTurn) {
    var st = TB.state, play = TB.play, om = play.oldmonk;
    if (!om || !om.foot || !om.feet || play.gathering || ids.length < 2 || TB.world.isSolid(om.foot.tx, om.foot.ty)) return null;
    function free(id) { var d = play.dogs[id]; return !!d && !d.hidden && !!st.pack[id] && st.followers.indexOf(id) < 0; }
    if (free("lhamo")) return "lhamo";
    var cur = st.flags.warmer, best = null, bh = 0;
    if (cur && free(cur) && st.flags.warmerDay === st.day) return cur;
    ids.forEach(function (id) {
      if (!free(id) || wallTurn(id)) return;
      var h = TB.hash(id + "feet" + st.day);   // a different one most days
      if (best === null || h < bh) { best = id; bh = h; }
    });
    if (!best && cur && free(cur)) best = cur;   // everybody else is on the wall: the same one carries on
    if (best) { st.flags.warmer = best; st.flags.warmerDay = st.day; }
    return best;
  }

  // Up from the old monk's feet. assignRoles does this itself when the job changes paws; with no argument it frees
  // whoever has the job now. The dog is left awake where it is: the next assignRoles gives it somewhere to be.
  game.unwarm = function (dog) {
    var play = TB.play, om = play && play.oldmonk;
    dog = dog || (om && om.warmer);
    if (!dog) return;
    if (dog.warming) {
      dog.warming = false; delete dog.reach; delete dog.tapW;
      if (dog.state === "sleep") dog.setState("idle");
    }
    if (om && om.warmer === dog) { om.warmer = null; om.warm = false; }
  };

  // ---- who may walk with you
  // st.followers holds ids: pack tibbies, friends (the dogs who are not tibbies, and the cats) and, while he
  // is out on his walk, "francois". Three at most, tibbies and friends together; François is not counted,
  // and neither is Sprinkles on his way home to Leo (he is not in the list at all).
  // A friend's id is one of D.friendList (so never "sprinkles": he goes where Leo goes) and counts once that
  // friend is a friend (game.friendIn). game.assignRoles drops everything else from the list, the Pack Book's
  // button offers the same ids, and "Who comes down?" starts from them (every one is in game.cavers()).
  game.FOLLOW_MAX = 3;
  game.followerCount = function () {
    return TB.state.followers.filter(function (id) { return id !== "francois"; }).length;
  };
  game.canFollow = function (id) {
    var st = TB.state, play = TB.play;
    if (id === "francois") return true;   // whether he feels like a walk is his own affair (play.js, startWalk)
    if (st.pack[id]) return true;
    if (!D.friendList || D.friendList.indexOf(id) < 0 || !game.friendIn(id)) return false;
    // somebody whose pictures are not in the sheets yet is not in the valley to walk with
    return !(play && TB.scene === play && play.animal && !play.animal(id));
  };
  // Ask somebody to walk with you (on left out, or true) or to stay home (on false): what the Pack Book's
  // button does, for code and for the console. Tibbies and friends alike ("sprinkles" means Leo, who brings
  // him); not François, whose walks are started by talking to him. True if it was done or already so.
  game.follow = function (id, on) {
    var st = TB.state, i;
    id = stageId(id);
    if (id === "francois") return false;
    i = st.followers.indexOf(id);
    if (on === false) { if (i >= 0) st.followers.splice(i, 1); }
    else if (i < 0) {
      if (!game.canFollow(id) || game.followerCount() >= game.FOLLOW_MAX) return false;
      st.followers.push(id);
    }
    game.assignRoles(true);
    if (on !== false && TB.play && TB.play.lineUp && TB.scene === TB.play) TB.play.lineUp(true);   // beside you, not on top of you
    return on === false || st.followers.indexOf(id) >= 0;
  };

  // the team that goes down into the caves lines up by the same order (whoever is not in it goes last)
  game.teamOrder = function (set) {
    var d = TB.state.delve;
    function place(id) { var i = set.indexOf(id); return i < 0 ? 99 : i; }
    if (d && d.team) d.team = d.team.slice().sort(function (a, b) { return place(a) - place(b); });
  };
  // Who walks behind you, first to last. set: a new order, kept from then on (somebody asked along later goes last).
  game.lineOrder = function (set) {
    var st = TB.state;
    if (set) { st.followers = set.slice(); st.flags.ownOrder = 1; game.teamOrder(set); game.assignRoles(); TB.store.write(); }
    var line = (game.line || []).filter(function (id) { return st.followers.indexOf(id) >= 0; });
    return line.concat(st.followers.filter(function (id) { return line.indexOf(id) < 0; }));
  };
  var TRAIL_HALF = 7.5;   // half a tibbie's room on the trail: two tibbies walk 15 pixels apart

  // ---- days out. By day a tibbie who lives here may go back for a few hours to where you first met, or to a place it
  // is fond of. Which ones, and where to, goes by the day and the hour, so a reload finds them where they were. Towards
  // evening they all come home. (A small pack stays together.)
  var FOND = [[60, 39], [61, 46], [20, 45], [84, 52], [46, 55], [10, 16], [41, 31], [26, 36], [55, 46]];   // the cafe, the ping-pong table, the yak's meadow, the campfire, the beach, the hilltop bench, the garden, the path west, the village green
  game.dayOut = function (id, clock) {
    var st = TB.state, dog = TB.play.dogs[id], hour = Math.floor((clock === undefined ? st.clock : clock) / 60), k, h, at;
    if (!dog || !dog.born || hour < 8 || hour >= 17 || TB.play.gathering || Object.keys(st.pack).length < 5) return null;
    k = Math.floor((hour + TB.hash(id + "turn") % 3) / 3);
    h = TB.hash("out" + k + id + st.day * 31);
    if ((h >>> 5) % 5) return null;
    at = (h >>> 12) % 2 ? FOND[TB.hash(id + "fond") % FOND.length] : [dog.born.tx, dog.born.ty];
    return { key: st.day + ":" + k, tx: at[0], ty: at[1] };
  };
  function goOut(dog, out, there) {
    var f = TB.world.nearestFree(out.tx, out.ty);
    f = (f && TB.roomNear(f.tx, f.ty, dog)) || f;
    if (!f) return false;
    dog.out = out.key; dog.mode = "home"; dog.roam = true; dog.post = null; dog.path = null; dog.ignoreLock = true;
    dog.home = { x: f.tx * T + 8, y: f.ty * T + 11, r: 30 };
    if (there) { dog.x = dog.home.x; dog.y = dog.home.y; } else dog.goTo(f.tx, f.ty, null, { teleport: true, ignoreLock: true, limit: 9000 });
    return true;
  }

  game.assignRoles = function (now) {
    var st = TB.state, play = TB.play;
    if (!play || !play.dogs) return;
    var hour = Math.floor(st.clock / 60), night = time.isNight();
    var ids = Object.keys(st.pack).sort(function (a, b) { return (st.pack[a].n || 0) - (st.pack[b].n || 0); });
    var fi = 0;
    // only those who may walk with you, each once, and no more than three besides François
    var kept = [], count = 0;
    st.followers.forEach(function (id) {
      id = stageId(id);
      if (kept.indexOf(id) >= 0 || !game.canFollow(id)) return;
      if (id !== "francois" && ++count > game.FOLLOW_MAX) return;
      kept.push(id);
    });
    st.followers = kept;
    // The line behind you: everybody gets room according to size (trailHalf: half the room one takes; a
    // mastiff's is about three times a tibbie's). followGap is how far back along the trail each one walks.
    // They line up as they are met below, or in the order the player put them in (game.lineOrder).
    var back = 0, prev = TRAIL_HALF, line = [];
    function fallIn(a, id, bro) { line.push({ a: a, id: id, bro: bro }); }
    function wallTurn(id) { return night ? (TB.hash(id) + st.day) % 4 === 0 : (TB.hash(id) + hour) % 3 !== 0; }
    var om = play.oldmonk || null, warmId = footWarmer(ids, wallTurn);
    ids.forEach(function (id, order) {
      var dog = play.dogs[id];
      if (!dog) return;
      if (dog.warming && id !== warmId) game.unwarm(dog);
      var fidx = st.followers.indexOf(id);
      if (fidx >= 0) {
        dog.out = null;
        if (dog.mode !== "follow") { dog.mode = "follow"; dog.path = null; if (now && TB.player) { dog.x = TB.player.x; dog.y = TB.player.y; } }
        dog.followIndex = fi++; dog.ignoreLock = true; dog.lazy = false;
        fallIn(dog, id);
        return;
      }
      if (id === warmId) {
        dog.out = null;
        // to the old monk's feet. Walking there is "script" mode (follow the path, then stay put); the monk's
        // own tick (play.js) tucks the dog in at om.feet and keeps it asleep.
        if (!dog.warming || dog.mode !== "script") {
          dog.warming = true; dog.mode = "script"; dog.roam = false; dog.post = null; dog.path = null; dog.running = false;
          if (now && !play.started) { dog.x = om.feet.x; dog.y = om.feet.y; dog.dir = "down"; dog.setState("sleep"); }
          else dog.goTo(om.foot.tx, om.foot.ty, null, { teleport: true, ignoreLock: true });
        }
        dog.ignoreLock = true; dog.lazy = false;
        om.warmer = dog;
        return;
      }
      var out = game.dayOut(id);
      if (out && (dog.out === out.key || (!dog.warming && goOut(dog, out, now && !play.started)))) return;
      if (dog.out) { dog.out = null; dog.roam = false; dog.path = null; }   // time to go home
      var slot = TB.world.slots[order + 1] || TB.world.slots[TB.world.slots.length - 1];
      var onWall = play.gathering || wallTurn(id);
      dog.ignoreLock = true;
      if (onWall) {
        if (dog.mode !== "post" || !dog.post || dog.post.tx !== slot.tx) { dog.mode = "post"; dog.post = { tx: slot.tx, ty: slot.ty, dir: "down" }; dog.thinkT = 0; dog.path = null; }
      } else if (dog.mode !== "home" || !dog.roam) {
        dog.mode = "home"; dog.roam = true; dog.path = null;
        var hx = 37 + (TB.hash(id + "x") % 24), hy = 15 + (TB.hash(id + "y") % 6);
        var f = TB.world.nearestFree(hx, hy);
        if (om && om.foot && f.tx === om.foot.tx && f.ty === om.foot.ty) f = TB.world.nearestFree(f.tx + 2, f.ty + 1);   // not the old monk's feet: that place is spoken for
        f = TB.roomNear(f.tx, f.ty, dog) || f;   // (and not on top of anybody)
        dog.home = { x: f.tx * T + 8, y: f.ty * T + 11, r: 40 };
        dog.seatSeeker = true;
        dog.goTo(f.tx, f.ty, null, { teleport: true, ignoreLock: true, limit: 9000 });
      }
      if (now && dog.mode === "post" && !play.started) { dog.x = slot.tx * T + 8; dog.y = slot.ty * T + 11; }
    });
    // François may come along after the ending
    var fr = play.francois;
    if (fr && !fr.frozen) {
      var ff = st.followers.indexOf("francois");
      if (ff >= 0) { fr.mode = "follow"; fr.followIndex = fi++; fr.path = null; fallIn(fr, "francois"); }
      else if (fr.mode === "follow") { fr.mode = "post"; fr.post = null; }
    }
    // The friends who are not tibbies, and the cats (play.walkWith gets them up from their posts and sends
    // them home again). They walk behind the tibbies, the small ones first, so that nobody is hidden
    // behind a mastiff. Leo's brother comes one step behind Leo.
    if (play.walkWith) {
      var F = D.friends || {}, walkers = [];
      st.followers.forEach(function (id, i) {
        var a = F[id] && play.animal(id);
        if (a) walkers.push({ id: id, half: a.trailHalf || TRAIL_HALF, i: i });
      });
      walkers.sort(function (p, q) { return p.half - q.half || p.i - q.i; });
      (D.friendList || []).forEach(function (id) { if (st.followers.indexOf(id) < 0) play.walkWith(id, false); });
      walkers.forEach(function (w) {
        var a = play.walkWith(w.id, true), bro = F[w.id].twin && play.animal(F[w.id].twin);
        if (!a) return;
        fallIn(a, w.id, bro && bro.mode === "follow" ? bro : null);
      });
    }
    if (st.flags.ownOrder) line.sort(function (p, q) { return st.followers.indexOf(p.id) - st.followers.indexOf(q.id); });
    line.forEach(function (w) {
      var h = w.a.trailHalf || TRAIL_HALF;
      back += prev + h; prev = h; w.a.followGap = back;
      if (w.bro) { back += 16; prev = w.bro.trailHalf || TRAIL_HALF; w.bro.followGap = back; }
    });
    game.line = line.map(function (w) { return w.id; });
    // where the line ends: Sprinkles, on his way home to Leo, walks behind everybody
    play.followEnd = back + prev;
  };

  // François keeps a schedule: the wall, lunch on the terrace, ping pong in the afternoon.
  game.francoisPlace = function () {
    var st = TB.state, h = st.clock / 60;
    if (!st.flags.intro || TB.packSize() < 1 || (TB.play && TB.play.gathering)) return "wall";
    if (h >= 11.5 && h < 13.5) return "cafe";
    if (h >= 14 && h < 18.5) return "pingpong";
    return "wall";
  };

  game.updateFrancois = function () {
    var fr = TB.play && TB.play.francois;
    if (!fr || fr.mode === "follow" || fr.frozen) return;
    var place = game.francoisPlace();
    if (fr.place !== place) {
      fr.place = place;
      var sp = TB.world.spots.francois[place];
      fr.mode = "post"; fr.post = { tx: sp.tx, ty: sp.ty, dir: "down" }; fr.thinkT = 0; fr.path = null;
    }
  };

  // ---------------------------------------------------------------- the wall earns biscuits
  game.watchRate = function () { // biscuits per real minute
    var st = TB.state, n = 0, hearts = 0;
    Object.keys(st.pack).forEach(function (id) { n++; hearts += st.pack[id].hearts || 1; });
    if (n < 2) return 0;
    var r = 1 + n * 0.12 + hearts * 0.03;   // (the 1.5 is so that a pack of two is not a long wait for a wedge of cheese)
    if (TB.hasTalent("lookout")) r *= 1.3;
    if (st.flags.blessedDay === st.day) r *= 1.2;
    return r;
  };
  var watchAcc = 0;
  game.updateWatch = function (dt) {
    var rate = game.watchRate();
    if (!rate) return;
    watchAcc += (rate / 60) * dt;
    if (watchAcc >= 1) {
      var n = Math.floor(watchAcc);
      watchAcc -= n;
      game.earn(n, true);
    }
  };
  game.earn = function (n, quiet, x, y) {
    TB.state.biscuits += n;
    if (TB.play) {
      if (!quiet) TB.sfx("coin");
      if (x !== undefined) TB.play.floater("+" + n, x, y, TB.COL.gold);
      else if (quiet) TB.play.wallCoin(n);
      TB.play.hudPulse = 0.4;
    }
  };
  // what the wall earned while the page was closed
  game.awayEarnings = function () {
    var st = TB.state;
    var mins = Math.max(0, (Date.now() - (st.lastSeen || Date.now())) / 60000);
    var cap = TB.hasTalent("napper") ? 4 * 60 : 2 * 60;
    var counted = Math.min(mins, cap);
    var earned = Math.floor(game.watchRate() * counted * 0.5);
    return { mins: mins, earned: earned, capped: mins > cap };
  };

  // ---------------------------------------------------------------- garden
  game.plotState = function (i) {
    var g = TB.state.garden[i];
    if (!g || !g.crop) return null;
    var crop = D.crops[g.crop];
    var grown = (Date.now() - g.planted) / 1000 + (g.bonus || 0);
    var total = crop.time * (g.fast ? 0.75 : 1);
    var frac = TB.clamp(grown / total, 0, 1);
    var stage = Math.min(crop.stages - 1, Math.floor(frac * (crop.stages - 1) + 0.0001));
    if (frac >= 1) stage = crop.stages - 1;
    return { crop: crop, id: g.crop, frac: frac, ready: frac >= 1, stage: stage, wet: (g.wetUntil || 0) > Date.now(), left: Math.max(0, total - grown) };
  };

  game.usePlot = function (plot) {
    var st = TB.state, i = plot.i, ps = game.plotState(i);
    if (!ps) {
      var seeds = Object.keys(D.items).filter(function (id) { return D.items[id].kind === "seed" && TB.inv.count(id) > 0; });
      if (!seeds.length) {
        TB.say(st.flags.gardenTip ? "Bare soil. The trader in the village sells seeds." : "Soft, dark soil. It wants seeds. The gardener or the trader will have some.");
        st.flags.gardenTip = 1;
        return;
      }
      TB.menu({
        title: "Plant what?", width: 170,
        items: seeds.map(function (id) {
          var crop = D.crops[D.items[id].crop];
          return {
            label: D.items[id].name, icon: D.itemIcon(id), right: "×" + TB.inv.count(id),
            desc: crop.name + ": ready in about " + Math.round(crop.time / 60) + " min. Gives " + crop.yield * finds().crop + ".",
            onPick: function () {
              if (!TB.inv.take(id)) return;
              st.garden[i] = { crop: D.items[id].crop, planted: Date.now(), bonus: 0, fast: TB.hasTalent("gardener") };
              TB.sfx("plant");
              if (TB.play) TB.play.burst(plot.tx * T + 8, plot.ty * T + 8, "nature/dust_0", 3);
            },
          };
        }),
      });
      return;
    }
    if (ps.ready) {
      var n = ps.crop.yield * finds().crop;
      TB.inv.add(ps.crop.item, n);
      st.garden[i] = null;
      st.stats.harvests += n;
      TB.sfx("harvest");
      // now and then a crop leaves seed behind for next time: one seed three times in ten, two one time in ten
      var roll = Math.random(), back = roll < game.SEED_BACK[1] ? 2 : roll < game.SEED_BACK[0] ? 1 : 0, sd = ps.crop.seed;
      if (back && sd && D.items[sd]) TB.inv.add(sd, back); else back = 0;
      TB.toast("Picked " + n + " × " + D.items[ps.crop.item].name + (back ? ", and it left " + back + " × " + D.items[sd].name : "") + ".", D.itemIcon(ps.crop.item));
      if (TB.play) TB.play.burst(plot.tx * T + 8, plot.ty * T + 4, D.itemIcon(ps.crop.item), n);
      TB.emit("harvest", ps.crop.item, n);
      return;
    }
    if (!ps.wet) {
      var g = st.garden[i];
      g.wetUntil = Date.now() + 60000;
      g.bonus = (g.bonus || 0) + ps.crop.time * 0.15;
      TB.sfx("water");
      if (TB.play) TB.play.burst(plot.tx * T + 8, plot.ty * T + 2, "ui/i_note", 0, "water");
      TB.toast("Watered. " + ps.crop.name + " will be along sooner.", "items/watering_can", 2.2);
    } else {
      var s = Math.ceil(ps.left);
      TB.toast(ps.crop.name + ": about " + (s > 90 ? Math.round(s / 60) + " min" : s + " s") + " to go.", null, 2);
    }
  };

  // ---------------------------------------------------------------- cave gear
  // st.delve.pts: how much of each piece you have, in points. st.delve.on: what is on, a piece for each slot.
  function kit() {
    var st = TB.state, d = st.delve;
    if (!d.on) d.on = {};
    if (d.pts) return d;
    // A save from before there were levels: charms went to 5 and were all on at once, gear came in three makes.
    // Everything is kept, and the best of each slot is put on (what was already on stays on).
    d.pts = {};
    var had = false, ch = d.charms || {}, old = d.kit || {}, on = d.worn || {};
    Object.keys(ch).forEach(function (id) { if (D.gear[id] && ch[id] > 0) { had = true; d.pts[id] = D.gearNeed([1, 2, 2, 3, 3][Math.min(ch[id], 5) - 1]); } });
    Object.keys(old).forEach(function (id) { if (D.gear[id] && old[id] > 0) { had = true; d.pts[id] = D.gearNeed(Math.min(old[id], 3)); } });
    D.gearSlotIds.forEach(function (slot) {
      var best = on[slot] && d.pts[on[slot]] ? on[slot] : null;
      if (!best && !(slot in on)) D.gearIds.forEach(function (id) { if (D.gear[id].slot === slot && d.pts[id] && (!best || d.pts[id] > d.pts[best])) best = id; });
      d.on[slot] = best;
    });
    if (had) st.flags.gearNews = 1;
    delete d.kit; delete d.worn; delete d.charms;
    return d;
  }
  game.gearPts = function (id) { return D.gear[id] ? kit().pts[id] || 0 : 0; };
  game.gearTier = function (id) { return D.gearLevel(game.gearPts(id)); };   // its level: 0 when there is none
  game.gearName = function (id) { return D.gear[id].name; };
  game.gearTell = function (id, l) { return D.gear[id].tell(l || Math.max(1, game.gearTier(id))); };
  game.gearWorn = function (slot) { var d = kit(), id = d.on[slot]; return id && D.gear[id] && d.pts[id] ? id : null; };
  // how far along to the next level, in words
  // (pts: with this many points, if not what there is now). A bit of the way is never told as none of it
  game.gearFar = function (id, pts) {
    var p = pts === undefined ? game.gearPts(id) : pts, l = D.gearLevel(p), a = l ? D.gearNeed(l) : 0;
    return p > a ? Math.max(1, Math.floor(100 * (p - a) / (D.gearNeed(l + 1) - a))) : 0;
  };
  game.gearProgress = function (id, pts) {
    var l = D.gearLevel(pts === undefined ? game.gearPts(id) : pts);
    return l ? game.gearFar(id, pts) + "% of the way to level " + (l + 1) : "";
  };
  // more of a piece: found in a chest or bought. It goes on by itself only when nothing else is in its place
  game.gearAdd = function (id, pts) {
    var d = kit(), slot = D.gear[id].slot, was = game.gearTier(id);
    d.pts[id] = (d.pts[id] || 0) + pts;
    if (!game.gearWorn(slot)) d.on[slot] = id;
    return { was: was, now: game.gearTier(id), on: d.on[slot] === id };
  };
  // what the trader asks for the next level: less, the more of the way there you have found yourself
  game.gearCost = function (id) {
    var l = game.gearTier(id), c = D.gearCost(l + 1), from = l ? D.gearNeed(l) : 0, to = D.gearNeed(l + 1);
    var left = (to - game.gearPts(id)) / (to - from), b = c.b * left * (TB.hasTalent("charmer") ? 0.8 : 1);
    return { b: Math.max(5, Math.round(b / 5) * 5), m: Math.ceil(c.m * left) };
  };
  game.gearCanBuy = function (id) {
    var c = game.gearCost(id);
    return TB.state.biscuits >= c.b && TB.inv.count("moonstone") >= c.m;
  };
  game.gearBuy = function (id) {
    var st = TB.state, c = game.gearCost(id), g = D.gear[id];
    if (!game.gearCanBuy(id)) { TB.sfx("nope"); return false; }
    st.biscuits -= c.b;
    if (c.m) TB.inv.take("moonstone", c.m);
    var r = game.gearAdd(id, D.gearNeed(game.gearTier(id) + 1) - game.gearPts(id));
    TB.sfx(r.now > 1 ? "levelup" : "coin");
    TB.toast(g.name + ", level " + r.now + ". " + g.tell(r.now) + (r.was ? "" : r.on ? " It is on." : " It is in your bag."), g.icon, 5);
    TB.store.write();
    return true;
  };
  game.gearWear = function (slot, id) {
    kit().on[slot] = id && D.gear[id] && D.gear[id].slot === slot && game.gearPts(id) ? id : null;
    TB.sfx("select");
    TB.store.write();
  };

  // ---------------------------------------------------------------- shops
  game.price = function (id) {
    var p = D.items[id].buy;
    return TB.hasTalent("charmer") ? Math.max(1, Math.round(p * 0.8)) : p;
  };

  game.openShop = function (shopId) {
    var shop = D.shops[shopId], st = TB.state;
    function buyMenu() {
      TB.menu({
        title: shop.title, width: 190, titleRight: function () { return TB.biscuits(st.biscuits); },
        items: function () {
          return shop.stock.map(function (id) {
            var item = D.items[id], p = game.price(id);
            return {
              label: item.name, icon: D.itemIcon(id), right: p, desc: item.desc + (TB.inv.count(id) ? "  (You have " + TB.inv.count(id) + ".)" : ""),
              disabled: st.biscuits < p, keep: true, hint: st.biscuits < p ? "Not enough biscuits" : "Tap again to buy",
              onPick: function () {
                if (st.biscuits < p) return;
                st.biscuits -= p;
                TB.inv.add(id, 1);
                TB.sfx("coin");
                TB.emit("buy", id);
              },
            };
          });
        },
      });
    }
    function sellMenu() {
      TB.menu({
        title: "Sell", width: 190, titleRight: function () { return TB.biscuits(st.biscuits); },
        items: function () {
          var ids = TB.inv.list().filter(function (id) { return D.items[id] && D.items[id].sell > 0; });
          if (!ids.length) return [{ label: "Nothing to sell", disabled: true }];
          return ids.map(function (id) {
            var item = D.items[id];
            return {
              label: item.name, icon: D.itemIcon(id), right: "×" + TB.inv.count(id) + "  +" + item.sell, desc: item.desc, keep: true, hint: "Tap again to sell one",
              onPick: function () { if (TB.inv.take(id)) { st.biscuits += item.sell; TB.sfx("coin"); crownCheck(); } },
            };
          });
        },
      });
    }
    if (shopId === "stall") {
      // Buy, Sell and Cave gear open over this menu (keep), which steps out of sight meanwhile (hideUnder):
      // closing one of them comes back to the stall, not to the valley.
      TB.menu({ title: shop.title, desc: false, width: 130, hideUnder: true, items: [
        { label: "Buy", keep: true, onPick: buyMenu }, { label: "Sell", keep: true, onPick: sellMenu },
        { label: "Cave gear", keep: true, onPick: function () { TB.screens.gear(); } }, { label: "Never mind" },
      ] });
    } else buyMenu();
  };

  // ---------------------------------------------------------------- foraging, digging, wheels
  // How many of a thing a forage or a dig turns up: one as a rule, two now and then, three rarely.
  // Walking with a tibbie who has the knack (Forager, Digger) makes two and three a good deal likelier.
  // A Story game has more of everything (core.js, TB.mode.EASE.finds).
  function finds() { return TB.mode.pick("finds", { least: 1, three: 0, knack: 0, wish: 0, crop: 1, coins: 1 }); }
  game.findCount = function (knack) {
    var r = Math.random(), F = finds();
    if (F.least > 1) return r < (knack ? F.knack : F.three) ? 3 : F.least;
    return knack ? (r < 0.12 ? 3 : r < 0.55 ? 2 : 1) : (r < 0.03 ? 3 : r < 0.2 ? 2 : 1);
  };
  game.forageReady = function (act) { return (TB.state.forage[act.id] || 0) < TB.state.day; };
  game.forage = function (act) {
    var st = TB.state;
    if (!game.forageReady(act)) { TB.toast("Picked clean. It will be back tomorrow.", null, 2); return; }
    st.forage[act.id] = st.day;
    var n = game.findCount(TB.hasTalent("forager"));
    TB.inv.add(act.item, n);
    TB.sfx("pick");
    TB.toast("Found " + (n > 1 ? n + " × " : "") + D.items[act.item].name + ".", D.itemIcon(act.item), 2.2);
    if (TB.play) TB.play.burst(act.obj.x, act.obj.y - 6, D.itemIcon(act.item), 1);
  };

  // What is still missing for everybody who is not home yet: { item: 1 }
  game.stillWanted = function () {
    var out = {};
    function ask(w) {
      if (!w || !w.item || game.hasWish(w.item, w.qty)) return;
      if (!D.recipes[w.item]) out[w.item] = 1;
      else game.recipeParts(w.item).forEach(function (p) { if (p.have < p.need) out[p.item] = 1; });
    }
    (D.roster || []).forEach(function (r) { if (!game.inPack(r.id)) ask(r.want); });
    (D.friendIds || []).forEach(function (id) { if (!game.friendIn(id)) ask(D.friends[id].want); });
    return out;
  };
  function lootWeight(zone, id) {
    var table = D.loot[zone] || D.loot.village;
    for (var k = 0; k < table.length; k++) if (table[k][0] === id) return table[k][1];
    return 99;
  }
  game.dig = function (spot) {
    var st = TB.state;
    st.dug[spot.id] = st.day;
    st.stats.digs++;
    var lucky = TB.hasTalent("lucky") || st.flags.blessedDay === st.day;
    var item = D.rollLoot(spot.zone);
    // luck: sometimes a second draw, and the rarer of the two is kept
    if (lucky && Math.random() < 0.35) {
      var alt = D.rollLoot(spot.zone);
      if (lootWeight(spot.zone, alt) < lootWeight(spot.zone, item)) item = alt;
    }
    var F = finds();
    if (F.wish && item !== "letter" && Math.random() < F.wish) {   // (an old letter is never swapped for anything)
      var want = game.stillWanted(), here = want[item] ? [] : (D.loot[spot.zone] || D.loot.village).filter(function (l) { return want[l[0]]; });
      if (here.length) item = TB.pick(here)[0];
    }
    var n = game.findCount(TB.hasTalent("digger"));
    var coins = (1 + TB.randInt(3) + (lucky ? 1 : 0)) * F.coins;
    TB.inv.add(item, n);
    game.earn(coins, false, spot.tx * T + 8, spot.ty * T);
    TB.toast("Dug up " + (n > 1 ? n + " × " : "") + D.items[item].name + " and " + TB.biscuits(coins) + ".", D.itemIcon(item), 3);
    TB.emit("dig", item);
    game.findShades(1 / 150);
  };
  // Sunglasses of a colour the player has not got, once in so many times. Every way of finding them comes through here.
  // from: "wild" (the caves and digging) if left out: look.EYE_FROM says which colours are somewhere else.
  // Kept at once, so that a dream cut short cannot lose them. Returns the colour, or null.
  game.findShades = function (chance, from) {
    var L = TB.look, have = TB.state.shades || [];
    if (Math.random() >= chance) return null;
    var left = L.EYES.filter(function (c) { return c && have.indexOf(c) < 0 && (L.EYE_FROM[c] || "wild") === (from || "wild"); });
    if (!left.length) return null;
    var got = TB.pick(left);
    L.gotShades(got);
    TB.sfx(TB.tunes && TB.tunes.on("shades") ? "shades" : "chest");
    TB.store.write();
    return got;
  };

  // The offering bowl by the great hall. Biscuits go to a cause, to your own name, or to another tibbie on the
  // boards. What is given is gone; the totals are kept.
  game.OFFER_MAX = 999999;
  game.offeringKey = function () { var n = TB.state.gave || 0; return "structures/offering_" + (n >= 500 ? 2 : n > 0 ? 1 : 0); };
  // n biscuits have been given (to whom is the board's business: see board.show)
  game.gave = function (n) {
    var st = TB.state;
    st.biscuits -= n;
    st.gave = Math.min(game.OFFER_MAX, (st.gave || 0) + n);
    if (TB.world.offering) TB.world.offering.key = game.offeringKey();
    TB.sfx("coin"); TB.sfx("heart");
    TB.store.write();
  };
  game.offering = function () {
    if (TB.mode.story()) { TB.say(S("mode.bowl", ["A brass bowl for offerings.", "In a Story game your biscuits stay with you. Share them with your friends."])); return; }
    TB.board.show("given");
  };
  // what François says of the caves before the first time down (in a Story game every biscuit comes home)
  game.cavesIntro = function () {
    var own = TB.mode.story() ? S("mode.caves_wake", null) : null;
    return [].concat(S("francois.caves_intro", []) || []).map(function (l) { return own && /half your biscuits/.test(l) ? own : l; });
  };

  game.spinWheel = function (act) {
    var st = TB.state, o = act.obj;
    o.spin = 3.5;
    TB.sfx("spin");
    if (st.wheels[act.id] === st.day) return;
    st.wheels[act.id] = st.day;
    st.stats.wheels++;
    game.earn(1, true, o.x, o.y - 30);
    var all = TB.world.wheels.every(function (w) { return st.wheels[w.act.id] === st.day; });
    if (all && st.flags.blessedDay !== st.day) {
      st.flags.blessedDay = st.day;
      st.flags.wheelsAll = 1;
      TB.sfx("unlock");
      TB.toast("Every wheel is turning. The valley feels lucky today.", "ui/i_star", 4.5);
    }
  };

  // ---------------------------------------------------------------- crafting and wearing
  // Things made out of several finds (D.recipes). Each is somebody's wish, and nobody has to make it up
  // beforehand: bring what it takes and hand that over (game.hasWish, game.takeWish), and it is put together
  // there and then. Only a thing with no asker (the flower crown, which you can wear yourself) is made in the Bag.
  game.recipeKnown = function (id) {
    var r = D.recipes[id];
    return !!r && !r.who;
  };
  // is a wish for `item` in the bag: the thing itself (shears; a crown woven to wear; something made in an
  // older game) or everything it is made of
  game.hasWish = function (item, qty) { return TB.inv.count(item) >= (qty || 1) || game.canCraft(item); };
  // hand it over: the thing itself if it is there, otherwise what it is made of. Says what became of the parts.
  game.takeWish = function (item, qty) {
    if (TB.inv.count(item) >= (qty || 1)) return TB.inv.take(item, qty || 1);
    var r = D.recipes[item];
    if (!r || !game.canCraft(item)) return false;
    Object.keys(r.from).forEach(function (k) { TB.inv.take(k, r.from[k]); });   // (play.making has shown it being made)
    return true;
  };
  game.recipeParts = function (id) {
    var r = D.recipes[id];
    return Object.keys((r && r.from) || {}).map(function (k) { return { item: k, need: r.from[k], have: TB.inv.count(k) }; });
  };
  game.canCraft = function (id) { return !!D.recipes[id] && game.recipeParts(id).every(function (p) { return p.have >= p.need; }); };
  // "Stick 3/6, Feather 8/8"
  game.recipeProgress = function (id) {
    return game.recipeParts(id).map(function (p) { return ((D.items[p.item] || {}).name || p.item) + " " + Math.min(p.have, p.need) + "/" + p.need; }).join(", ");
  };
  // for the To do list and the hints: what a wish that is made by paw still needs (nothing once it is in the bag)
  game.madeNote = function (item) {
    if (!D.recipes[item] || TB.inv.count(item)) return "";
    return " (" + (game.canCraft(item) ? "all found: bring it over" : game.recipeProgress(item)) + ")";
  };
  game.craft = function (id) {
    var r = D.recipes[id];
    if (!r || !game.canCraft(id)) return false;
    Object.keys(r.from).forEach(function (k) { TB.inv.take(k, r.from[k]); });
    TB.inv.add(id, 1);
    TB.sfx("pick");
    TB.toast(r.done, D.itemIcon(id));
    return true;
  };
  game.HOME_PURSE = 10;          // biscuits each tibbie brings home on joining the pack
  // A game from before tibbies brought biscuits home: the pack turns out its pockets, once, for everyone already in.
  game.pursePay = function () {
    var st = TB.state, n = TB.packSize(), owed = n - (st.flags.purse || 0);
    st.flags.purse = n;
    if (owed <= 0) return 0;
    game.earn(owed * game.HOME_PURSE, true);
    TB.toast("The pack turned out its pockets: " + owed * game.HOME_PURSE + " biscuits.", "ui/i_biscuit", 5);
    return owed * game.HOME_PURSE;
  };
  game.SEED_BACK = [0.4, 0.1];   // a harvest gives back at least one seed below the first, two below the second
  game.CROWN_FLOWERS = D.recipes.flower_crown.from.flower;
  game.GREAT_STICKS = D.recipes.great_stick.from.stick;
  game.weaveCrown = function () { return game.craft("flower_crown"); };
  game.bindStick = function () { return game.craft("great_stick"); };
  game.wear = function (what) {
    var st = TB.state;
    st.flags.wearing = st.flags.wearing === what ? null : what;
    if (TB.player) TB.player.accessory = st.as ? null : st.flags.wearing;
    TB.sfx("select");
  };

  // ---------------------------------------------------------------- hearts
  // (the counting is in deeds.js: game.fond, once a day, and game.warm)
  game.nuzzle = function (dog) {
    dog.say("bubble_heart", 1.6);
    dog.wag = true;
    TB.state.stats.pets++;
    game.fond(dog.id);
  };
  // a treat from the bag raises hearts faster
  game.giveTreat = function (dog, itemId) {
    if (!game.bond(dog.id)) return;
    // (Booda: one egg a day, however it is given, and nothing else is taken that could not warm him any more today)
    if (dog.id === "booda") {
      var fl = TB.state.flags, egg = itemId === "boiled_egg";
      if (egg ? fl.booda_egg === TB.state.day : game.boodaFull()) { TB.sfx("nope"); TB.toast(egg ? "Booda has had his egg today." : "Booda has had enough today.", "ui/i_paw", 3); return; }
      if (egg && TB.inv.count(itemId) > 0) fl.booda_egg = TB.state.day;
    }
    if (!TB.inv.take(itemId)) return;
    if (dog.friend || dog.cat) { if (dog.awakeT !== undefined) dog.awakeT = Math.max(dog.awakeT || 0, 20); dog.greet(); } else dog.setState("happy");
    dog.say("bubble_heart", 2);
    TB.sfx("heart");
    if (dog.id === "booda") game.warmBooda(); else game.warm(dog.id, 2);
  };

  // ---------------------------------------------------------------- the spine: five parts
  // Derived from the save, never stored (only st.flags.act, the last part announced, is kept).
  // Text comes from script key story.acts ([{title, goal}] with {n} pack, {k} old dreams quiet,
  // {f} friends; optional goal_up for part 2, goal_quiet for part 3 and goal_done for part 5), with these as fallback.
  var ACTS = [
    { title: "The Empty Wall", goal: "Bring four little lions home to the wall. {n} / 4" },
    { title: "Under the Monastery", goal: "Go down to floor 5 of the Dream Caves. Bring Jampa home.", goal_up: "Jampa is by the cave door. Bring him home." },
    { title: "The Old Dreams", goal: "Fill the wall: {n} / {total}. Quiet the old dreams: {k} / {bosses}.", goal_quiet: "The caves are quiet. Fill the wall: {n} / {total}." },
    { title: "Sunset", goal: "Everyone is home. Find François on the wall." },
    { title: "Keeping Watch", goal: "Keep watch. Old dreams quiet: {k} / {bosses}. Friends: {f} / {friends}.", goal_done: "All is well. Keep watch." },
  ];
  var ROMAN = ["", "I", "II", "III", "IV", "V"];
  game.actNumber = function () {
    var st = TB.state, n = TB.packSize();
    if (!st || !st.flags || !st.flags.intro) return 0;
    if (st.seenEnding) return 5;
    if (n >= TB.TOTAL) return 4;
    if (n < 4) return 1;
    if (!st.pack.jampa && (D.rosterById || {}).jampa) return 2;
    return 3;
  };
  // { n: 1..5, roman, title, goal } or null before the intro has been heard
  game.act = function () {
    var num = game.actNumber();
    if (!num) return null;
    var acts = S("story.acts", null), fb = ACTS[num - 1], a = (Array.isArray(acts) && acts[num - 1]) || {};
    var kMax = (D.bossKinds || []).length || 4, fMax = (D.friendList || []).length;
    var vars = { n: TB.packSize(), k: game.bossCount(), f: game.friendCount(), total: TB.TOTAL, bosses: kMax, friends: fMax };
    var goal = a.goal || fb.goal;
    // part 2, once Jampa has been brought up and is waiting by the cave door (the test game.todo uses)
    if (num === 2) { var jd = TB.play && TB.play.dogs && TB.play.dogs.jampa; if (jd ? !jd.hidden : game.bossBeaten("boss_balloon")) goal = a.goal_up || fb.goal_up; }
    if (num === 3 && vars.k >= kMax) goal = a.goal_quiet || a.goal_done || fb.goal_quiet;   // the script calls it goal_done
    if (num === 5 && vars.k >= kMax && vars.f >= fMax) goal = a.goal_done || fb.goal_done;
    return { n: num, roman: ROMAN[num], title: a.title || fb.title, goal: fmt(goal, vars) };
  };
  // When a new part has begun: remembers it and returns the line to show ("Part II: Under the
  // Monastery"). Otherwise null. The valley toasts what this returns.
  game.actNews = function () {
    var st = TB.state, a = game.act();
    if (!a || a.n <= (st.flags.act || 0)) return null;
    st.flags.act = a.n;
    return "Part " + a.roman + ": " + a.title;
  };

  // ---------------------------------------------------------------- to-do list (what the notice board and menu show)
  // one row for a friend who has said what they would like
  function friendRow(id) {
    var st = TB.state, f = D.friends[id], w = f.want || {}, text, ready = game.friendWantMet(id);
    if (w.found) {
      // Leo: where his brother was last seen
      var s = st.flags[w.found] || 0;
      text = s >= 3 ? S("friends." + id + ".hint_home", "Sprinkles is walking with you. Take him home to Leo.")
        : s === 2 ? S("friends." + id + ".hint_3", "Sprinkles went further on, past the meadow.")
        : s === 1 ? S("friends." + id + ".hint_2", "Sprinkles was seen in the meadow.")
        : S("friends." + id + ".hint_1", "Sprinkles was seen near the garden.");
      text = String(one(text));
      return text.indexOf(f.name + ":") === 0 ? text : f.name + ": " + text;
    }
    if (w.returns) {
      ready = game.friendNews(id);   // there is a trip down she has not heard about: any time will do
      if (ready) return f.name + ": You are back from the caves. Go and tell her (" + (st.flags[id + "_n"] || 0) + " / " + w.returns + ")  (ready!)";
    }
    return f.name + ": " + game.friendWantText(id) + (ready ? "  (ready!)" : "");
  }
  // The To do list as plain lines (game.todoRows has, for each, whose line it is)
  game.todo = function () { return game.todoRows().map(function (r) { return r.s; }); };
  // [{ s: the line, who: the animal it is about, or nothing }]: the list draws a small face for who
  game.todoRows = function () {
    var st = TB.state, rows = [], n = TB.packSize(), who = null;
    var out = { push: function (s) { rows.push({ s: s, who: who }); who = null; } };
    if (!st.flags.intro) return [{ s: "Talk to François on the wall.", who: "francois" }];
    var act = game.act();
    // (Jampa's face only once Jampa has been found and is up at the cave door)
    if (act) { who = act.n === 2 && play_jampaUp() ? "jampa" : null; out.push(act.goal); }
    if (st.flags.stickHelp && TB.sticks && TB.sticks.helping()) { who = "braxton"; out.push("Walk with Braxton to his stick pile, by the cave."); }
    (D.roster || []).forEach(function (def) {
      if (st.pack[def.id] || !st.met[def.id]) return;
      who = def.id;
      out.push(def.name + ": " + game.wantText(def) + (game.wantMet(def) ? "  (ready!)" : ""));
    });
    (D.friendList || D.friendIds || []).forEach(function (id) {
      if (game.friendStage(id) === 1) { who = id; out.push(friendRow(id)); }
    });
    var next = null;
    TB.world.zones.forEach(function (z) { if (z.need > n && (!next || z.need < next.need)) next = z; });
    if (next) out.push("Pack of " + next.need + ": the mist lifts from " + (D.zoneNames[next.id] || next.id) + ".");
    if (n < 4) out.push("Pack of 4: the cave below the wall opens.");
    else if (!st.pack.jampa && !st.met.jampa && (D.rosterById || {}).jampa) {
      // Jampa is not on the list above until he has been met at the cave door
      var jd = TB.play && TB.play.dogs && TB.play.dogs.jampa;
      var waiting = jd ? !jd.hidden : game.bossBeaten("boss_balloon");
      out.push(waiting ? "Someone is waiting by the cave door." : !st.delve.runs ? "Try the Dream Caves, west of the gate." : "Someone is lost on floor 5 of the Dream Caves.");
    }
    var open = (D.roster || []).filter(function (d) { return !st.met[d.id] && !st.pack[d.id] && d.zone !== "caves" && TB.world.zoneById[d.zone] && TB.world.zoneById[d.zone].need <= n; });
    open.forEach(function (d) { if (d.when === "night") out.push("Someone in " + (D.zoneNames[d.zone] || d.zone) + " only comes out after dark."); });
    var unmet = open.filter(function (d) { return d.when !== "night"; });
    if (unmet.length) out.push(unmet.length + " tibbie" + (unmet.length > 1 ? "s" : "") + " nearby you have not met.");
    if (!st.stats.balloons) out.push("Bark at a hot-air balloon to chase it off.");
    return rows;
  };
  function play_jampaUp() { var jd = TB.play && TB.play.dogs && TB.play.dogs.jampa; return jd ? !jd.hidden : game.bossBeaten("boss_balloon"); }

  // ---------------------------------------------------------------- new day
  TB.on("newday", function () {
    var st = TB.state;
    // tidy old records
    Object.keys(st.dug).forEach(function (k) { if (st.dug[k] < st.day - 1) delete st.dug[k]; });
    if (TB.play) TB.play.newDay();
  });
})();
