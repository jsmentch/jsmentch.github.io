/* Little Lions: the rules. Time, the pack, befriending, garden, shops, balloons, the wall. */
(function () {
  "use strict";
  var TB = window.TB;
  var T = TB.TILE;
  var D = TB.data;
  var game = (TB.game = {});

  TB.FRANCOIS = { id: "francois", name: "François", coat: "fox", markings: { mask: true, socks: true, bib: true, belly: true, collar: "green" }, age: "elder", voice: 0.62 };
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
  game.dogDef = function (id) { return id === "francois" ? TB.FRANCOIS : (D.rosterById || {})[id]; };
  game.inPack = function (id) { return !!TB.state.pack[id]; };
  game.hearts = function (id) { var p = TB.state.pack[id]; return p ? p.hearts || 1 : 0; };

  game.wantText = function (def) {
    var w = def.want;
    if (!w) return "";
    if (w.type === "item") return (w.qty > 1 ? w.qty + " × " : "") + ((D.items[w.item] || {}).name || w.item);
    var deed = w.deed;
    if (deed === "balloon") return "See a balloon chased off";
    if (deed === "pingpong") return "Beat François at ping pong";
    if (deed === "night") return "Visit at night";
    if (deed === "sit") return "Sit quietly beside them";
    if (deed === "wheel") return "Spin every courtyard prayer wheel in one day";
    if (deed === "crown") return "Wear a flower crown";
    if (deed.indexOf("delve") === 0) return "Reach floor " + deed.slice(5) + " of the Dream Caves";
    if (deed.indexOf("friend:") === 0) { var f = game.dogDef(deed.slice(7)); return "Bring " + (f ? f.name : "a friend") + " along"; }
    return deed;
  };

  // can this dog's wish be granted right now?
  game.wantMet = function (def) {
    var st = TB.state, w = def.want;
    if (!w) return true;
    if (w.type === "item") return TB.inv.count(w.item) >= (w.qty || 1);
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
    if (def.want && def.want.type === "item") TB.inv.take(def.want.item, def.want.qty || 1);
    crownCheck();
    var before = TB.packSize();
    st.pack[def.id] = { hearts: 1, joined: Date.now(), n: before + 1 };
    game.syncWorn();
    if (def.fact && st.facts.indexOf(def.id) < 0) st.facts.push(def.id);
    var n = TB.packSize();
    TB.sfx("join");
    dog.setState("happy"); dog.say("bubble_heart", 3);
    if (TB.play) TB.play.burst(dog.x, dog.y - 10, "items/heart", 8);
    TB.toast(def.name + " joined the pack!  " + n + " / " + TB.TOTAL, "ui/i_paw", 4.5);
    if (st.followers.length < 3) st.followers.push(def.id);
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
    TB.store.write();
    TB.emit("befriend", def.id, n);
  };

  // ---------------------------------------------------------------- who is where
  // Everyone in the pack is walking with you, on the wall, or pottering in the courtyard.
  game.assignRoles = function (now) {
    var st = TB.state, play = TB.play;
    if (!play || !play.dogs) return;
    var hour = Math.floor(st.clock / 60), night = time.isNight();
    var ids = Object.keys(st.pack).sort(function (a, b) { return (st.pack[a].n || 0) - (st.pack[b].n || 0); });
    var fi = 0;
    st.followers = st.followers.filter(function (id) { return st.pack[id] || id === "francois"; });
    ids.forEach(function (id, order) {
      var dog = play.dogs[id];
      if (!dog) return;
      var fidx = st.followers.indexOf(id);
      if (fidx >= 0) {
        if (dog.mode !== "follow") { dog.mode = "follow"; dog.path = null; if (now && TB.player) { dog.x = TB.player.x; dog.y = TB.player.y; } }
        dog.followIndex = fi++; dog.ignoreLock = true; dog.lazy = false;
        return;
      }
      var slot = TB.world.slots[order + 1] || TB.world.slots[TB.world.slots.length - 1];
      var onWall = play.gathering || (night ? (TB.hash(id) + st.day) % 4 === 0 : (TB.hash(id) + hour) % 3 !== 0);
      dog.ignoreLock = true;
      if (onWall) {
        if (dog.mode !== "post" || !dog.post || dog.post.tx !== slot.tx) { dog.mode = "post"; dog.post = { tx: slot.tx, ty: slot.ty, dir: "down" }; dog.thinkT = 0; dog.path = null; }
      } else if (dog.mode !== "home" || !dog.roam) {
        dog.mode = "home"; dog.roam = true; dog.path = null;
        var hx = 37 + (TB.hash(id + "x") % 24), hy = 15 + (TB.hash(id + "y") % 6);
        var f = TB.world.nearestFree(hx, hy);
        dog.home = { x: f.tx * T + 8, y: f.ty * T + 11, r: 40 };
        dog.seatSeeker = true;
        dog.goTo(f.tx, f.ty, null, { teleport: true, ignoreLock: true });
      }
      if (now && dog.mode === "post" && !play.started) { dog.x = slot.tx * T + 8; dog.y = slot.ty * T + 11; }
    });
    // François may come along after the ending
    var fr = play.francois;
    if (fr && !fr.frozen) {
      var ff = st.followers.indexOf("francois");
      if (ff >= 0) { fr.mode = "follow"; fr.followIndex = fi++; fr.path = null; }
      else if (fr.mode === "follow") { fr.mode = "post"; fr.post = null; }
    }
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
    var r = n * 0.9 + hearts * 0.25;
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
    var cap = TB.hasTalent("napper") ? 8 * 60 : 4 * 60;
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
            desc: crop.name + ": ready in about " + Math.round(crop.time / 60) + " min. Gives " + crop.yield + ".",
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
      var n = ps.crop.yield;
      TB.inv.add(ps.crop.item, n);
      st.garden[i] = null;
      st.stats.harvests += n;
      TB.sfx("harvest");
      TB.toast("Picked " + n + " × " + D.items[ps.crop.item].name + ".", D.itemIcon(ps.crop.item));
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
  function kit() {
    var d = TB.state.delve;
    if (!d.kit) d.kit = {};
    if (!d.worn) d.worn = { toy: null, wear: null };
    return d;
  }
  game.gearTier = function (id) { return D.gear[id] ? kit().kit[id] || 0 : 0; };
  game.gearName = function (id, tier) { return D.gear[id].names[TB.clamp((tier || game.gearTier(id) || 1) - 1, 0, 2)]; };
  game.gearWorn = function (slot) { var d = kit(), id = d.worn[slot]; return id && D.gear[id] && d.kit[id] ? id : null; };
  // what the next make costs, or null when it is already the best there is
  game.gearCost = function (id) {
    var t = game.gearTier(id);
    if (t >= 3) return null;
    var c = D.gearCost[t];
    return { b: TB.hasTalent("charmer") ? Math.round(c.b * 0.8) : c.b, m: c.m };
  };
  game.gearCanBuy = function (id) {
    var c = game.gearCost(id);
    return !!c && TB.state.biscuits >= c.b && TB.inv.count("moonstone") >= c.m;
  };
  game.gearBuy = function (id) {
    var st = TB.state, d = kit(), c = game.gearCost(id), g = D.gear[id];
    if (!c || !game.gearCanBuy(id)) { TB.sfx("nope"); return false; }
    st.biscuits -= c.b;
    if (c.m) TB.inv.take("moonstone", c.m);
    d.kit[id] = game.gearTier(id) + 1;
    if (!game.gearWorn(g.slot)) d.worn[g.slot] = id;
    TB.sfx(d.kit[id] > 1 ? "levelup" : "coin");
    TB.toast(game.gearName(id) + ". " + g.tiers[d.kit[id] - 1], g.icon, 5);
    TB.store.write();
    return true;
  };
  game.gearToggle = function (id) {
    var d = kit(), g = D.gear[id];
    if (!g || !d.kit[id]) return;
    d.worn[g.slot] = d.worn[g.slot] === id ? null : id;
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
        title: shop.title, width: 190, titleRight: function () { return st.biscuits + " biscuits"; },
        items: function () {
          return shop.stock.map(function (id) {
            var item = D.items[id], p = game.price(id);
            return {
              label: item.name, icon: D.itemIcon(id), right: p, desc: item.desc + (TB.inv.count(id) ? "  (You have " + TB.inv.count(id) + ".)" : ""),
              disabled: st.biscuits < p, keep: true,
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
        title: "Sell", width: 190, titleRight: function () { return st.biscuits + " biscuits"; },
        items: function () {
          var ids = TB.inv.list().filter(function (id) { return D.items[id] && D.items[id].sell > 0; });
          if (!ids.length) return [{ label: "Nothing to sell", disabled: true }];
          return ids.map(function (id) {
            var item = D.items[id];
            return {
              label: item.name, icon: D.itemIcon(id), right: "×" + TB.inv.count(id) + "  +" + item.sell, desc: item.desc, keep: true,
              onPick: function () { if (TB.inv.take(id)) { st.biscuits += item.sell; TB.sfx("coin"); crownCheck(); } },
            };
          });
        },
      });
    }
    if (shopId === "stall") {
      TB.menu({ title: shop.title, desc: false, width: 130, items: [
        { label: "Buy", onPick: buyMenu }, { label: "Sell", onPick: sellMenu },
        { label: "Cave gear", onPick: function () { TB.screens.gear(true); } }, { label: "Never mind" },
      ] });
    } else buyMenu();
  };

  // ---------------------------------------------------------------- foraging, digging, wheels
  game.forageReady = function (act) { return (TB.state.forage[act.id] || 0) < TB.state.day; };
  game.forage = function (act) {
    var st = TB.state;
    if (!game.forageReady(act)) { TB.toast("Picked clean. It will be back tomorrow.", null, 2); return; }
    st.forage[act.id] = st.day;
    var n = TB.hasTalent("forager") ? 2 : 1;
    TB.inv.add(act.item, n);
    TB.sfx("pick");
    TB.toast("Found " + (n > 1 ? n + " × " : "") + D.items[act.item].name + ".", D.itemIcon(act.item), 2.2);
    if (TB.play) TB.play.burst(act.obj.x, act.obj.y - 6, D.itemIcon(act.item), 1);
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
    var n = TB.hasTalent("digger") ? 2 : 1;
    var coins = 2 + TB.randInt(5) + (lucky ? 3 : 0);
    TB.inv.add(item, n);
    game.earn(coins, false, spot.tx * T + 8, spot.ty * T);
    TB.toast("Dug up " + (n > 1 ? n + " × " : "") + D.items[item].name + " and " + coins + " biscuits.", D.itemIcon(item), 3);
    TB.emit("dig", item);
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
  game.weaveCrown = function () {
    if (TB.inv.count("flower") < 3) return false;
    TB.inv.take("flower", 3);
    TB.inv.add("flower_crown", 1);
    TB.sfx("pick");
    TB.toast("You wove a flower crown.", "items/flower_crown");
    return true;
  };
  game.wear = function (what) {
    var st = TB.state;
    st.flags.wearing = st.flags.wearing === what ? null : what;
    if (TB.player) TB.player.accessory = st.flags.wearing;
    TB.sfx("select");
  };

  // ---------------------------------------------------------------- hearts
  game.nuzzle = function (dog) {
    var st = TB.state, p = st.pack[dog.id];
    dog.say("bubble_heart", 1.6);
    dog.wag = true;
    st.stats.pets++;
    if (p && p.petDay !== st.day && (p.hearts || 1) < 5) {
      p.petDay = st.day;
      p.pets = (p.pets || 0) + 1;
      if (p.pets >= (p.hearts || 1) * 2) {
        p.pets = 0; p.hearts = (p.hearts || 1) + 1;
        TB.sfx("heart");
        TB.toast(dog.name + " trusts you more.  " + p.hearts + " / 5 hearts", "items/heart", 3);
      }
    }
  };
  // a treat from the bag raises hearts faster
  game.giveTreat = function (dog, itemId) {
    var st = TB.state, p = st.pack[dog.id];
    if (!p || !TB.inv.take(itemId)) return;
    dog.setState("happy"); dog.say("bubble_heart", 2);
    TB.sfx("heart");
    p.pets = (p.pets || 0) + 2;
    if ((p.hearts || 1) < 5 && p.pets >= (p.hearts || 1) * 2) {
      p.pets = 0; p.hearts = (p.hearts || 1) + 1;
      TB.toast(dog.name + " trusts you more.  " + p.hearts + " / 5 hearts", "items/heart", 3);
    }
  };

  // ---------------------------------------------------------------- to-do list (what the notice board and menu show)
  game.todo = function () {
    var st = TB.state, out = [], n = TB.packSize();
    if (!st.flags.intro) return ["Talk to François on the wall."];
    if (n >= TB.TOTAL && !st.seenEnding) out.push("Everyone is home. Find François on the wall.");
    (D.roster || []).forEach(function (def) {
      if (st.pack[def.id] || !st.met[def.id]) return;
      out.push(def.name + ": " + game.wantText(def) + (game.wantMet(def) ? "  (ready!)" : ""));
    });
    var next = null;
    TB.world.zones.forEach(function (z) { if (z.need > n && (!next || z.need < next.need)) next = z; });
    if (next) out.push("Pack of " + next.need + ": the mist lifts from " + (D.zoneNames[next.id] || next.id) + ".");
    if (n < 4) out.push("Pack of 4: the cave below the wall opens.");
    else if (!st.pack.jampa && !st.met.jampa && (D.rosterById || {}).jampa) {
      // Jampa is not on the list above until he has been met at the cave door
      var jd = TB.play && TB.play.dogs && TB.play.dogs.jampa;
      var waiting = jd ? !jd.hidden : st.delve.best >= 5;
      out.push(waiting ? "Someone is waiting by the cave door." : !st.delve.runs ? "Try the Dream Caves, west of the gate." : "Someone is lost on floor 5 of the Dream Caves.");
    }
    var open = (D.roster || []).filter(function (d) { return !st.met[d.id] && !st.pack[d.id] && d.zone !== "caves" && TB.world.zoneById[d.zone] && TB.world.zoneById[d.zone].need <= n; });
    open.forEach(function (d) { if (d.when === "night") out.push("Someone in " + (D.zoneNames[d.zone] || d.zone) + " only comes out after dark."); });
    var unmet = open.filter(function (d) { return d.when !== "night"; });
    if (unmet.length) out.push(unmet.length + " tibbie" + (unmet.length > 1 ? "s" : "") + " nearby you have not met.");
    if (!st.stats.balloons) out.push("Bark at a hot-air balloon to chase it off.");
    return out;
  };

  // ---------------------------------------------------------------- new day
  TB.on("newday", function () {
    var st = TB.state;
    // tidy old records
    Object.keys(st.dug).forEach(function (k) { if (st.dug[k] < st.day - 1) delete st.dug[k]; });
    if (TB.play) TB.play.newDay();
  });
})();
