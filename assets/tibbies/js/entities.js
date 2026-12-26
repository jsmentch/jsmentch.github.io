/* Little Lions: dogs and people. Animation, movement, simple behaviours. */
(function () {
  "use strict";
  var TB = window.TB;
  var T = TB.TILE;

  // ---------------------------------------------------------------- Dog
  function Dog(def) {
    this.id = def.id;
    this.name = def.name || "Tibbie";
    this.coat = def.coat || "gold";
    this.markings = def.markings || { mask: true, socks: true, bib: true };
    this.age = def.age || "adult";
    this.pup = def.age === "pup";
    this.elder = def.age === "elder";
    this.def = def;
    this.x = def.x || 0; this.y = def.y || 0;
    this.dir = def.dir || "down";
    this.state = "idle";       // idle, walk, sit, sleep, bark, dig, sploot, scared, happy, dance
    this.t = Math.random() * 10; // animation clock
    this.stateT = 0;
    this.mode = def.mode || "home"; // player, follow, home, post, script
    this.home = { x: this.x, y: this.y, r: def.homeR || 28 };
    this.speed = def.speed || 38;
    this.path = null; this.pathI = 0; this.onArrive = null;
    this.thinkT = Math.random() * 3;
    this.emote = null; this.emoteT = 0;
    this.blink = Math.random() * 4;
    this.voice = def.voice !== undefined ? def.voice : 0.8 + (TB.hash(this.id || "x") % 60) / 100;
    this.moving = false;
    this.img = null;
    this.z = 0; // hop height
  }

  Dog.prototype.image = function () {
    var crown = this.accessory === "crown";
    if (!this.img || this.imgCrown !== crown) {
      var mk = this.markings;
      if (crown && !mk.crown) { mk = {}; for (var k in this.markings) mk[k] = this.markings[k]; mk.crown = true; }
      this.img = TB.coatImage(this.coat, mk);
      this.imgCrown = crown;
    }
    return this.img;
  };

  Dog.prototype.setState = function (s) {
    if (this.state !== s) { this.state = s; this.stateT = 0; }
  };

  Dog.prototype.say = function (key, secs) { this.emote = key; this.emoteT = secs || 2; };

  function pickFrame(cands) {
    for (var i = 0; i < cands.length; i++) if (TB.has("tibbie/" + cands[i])) return "tibbie/" + cands[i];
    return "tibbie/down_idle";
  }

  Dog.prototype.frame = function () {
    var d = this.dir, base = d === "left" || d === "right" ? "side" : d;
    var flip = d === "left";
    var t = this.t, key;
    var pre = this.pup && TB.has("tibbie/pup_down_idle") ? "pup_" : "";
    switch (this.state) {
      case "walk":
        if (pre) { key = pickFrame([pre + base + "_walk_" + (Math.floor(t * 7) % 2), pre + base + "_idle", pre + "down_idle"]); break; }
        key = pickFrame([base + "_walk_" + (Math.floor(t * 8) % 4), base + "_idle"]);
        break;
      case "run":
        if (pre) { key = pickFrame([pre + base + "_walk_" + (Math.floor(t * 10) % 2), pre + base + "_idle", pre + "down_idle"]); break; }
        key = base === "side" ? pickFrame(["run_side_" + (Math.floor(t * 12) % 4), "side_walk_" + (Math.floor(t * 12) % 4)]) : pickFrame([base + "_walk_" + (Math.floor(t * 12) % 4)]);
        break;
      case "sit":
        if (pre) { key = pickFrame([pre + "sit", "sit_down"]); break; }
        if (base === "up") key = pickFrame(["sit_up", "up_idle"]);
        else if (base === "side") key = pickFrame(["sit_side", "sit_down"]);
        else if (this.wag) key = pickFrame(["sit_down_wag_" + (Math.floor(t * 6) % 2), "sit_down"]);
        else if (this.blep) key = pickFrame(["sit_down_blep", "sit_down"]);
        else if (this.tilt) key = pickFrame(["sit_tilt", "sit_down"]);
        else key = "tibbie/sit_down";
        if (base !== "side") flip = false;
        break;
      case "sleep": key = pre ? pickFrame(["pup_sleep", "sleep_0"]) : pickFrame(["sleep_" + (Math.floor(t * 0.8) % 2), "sleep_0"]); flip = false; break;
      case "bark": key = pre ? pickFrame(["pup_bark", "pup_down_idle"]) : pickFrame(["bark_" + base, base + "_idle"]); if (pre) flip = false; break;
      case "dig": key = pickFrame(["dig_" + (Math.floor(t * 8) % 2), "side_walk_" + (Math.floor(t * 8) % 4)]); flip = d === "left"; break;
      case "sploot": key = pickFrame(["sploot", "sleep_0"]); flip = false; break;
      case "scared": key = pickFrame(["scared", "sit_down"]); flip = false; break;
      case "happy": key = pickFrame(["happy_" + (Math.floor(t * 6) % 2), "sit_down"]); flip = false; break;
      case "dance": key = pickFrame(["dance_" + (Math.floor(t * 4) % 4), "dance_" + (Math.floor(t * 4) % 2), "happy_" + (Math.floor(t * 6) % 2), "sit_down"]); flip = false; break;
      default:
        key = pickFrame([pre + base + "_idle", base + "_idle"]);
    }
    return { key: key, flip: flip };
  };

  Dog.prototype.draw = function (ctx, cam) {
    var sx = Math.round(this.x - cam.x), sy = Math.round(this.y - cam.y);
    // ground shadow
    ctx.fillStyle = "rgba(28,20,32,0.28)";
    var sw = this.state === "sleep" || this.state === "sploot" ? 9 : 7;
    ctx.fillRect(sx - sw, sy - 1, sw * 2, 2);
    ctx.fillRect(sx - sw + 2, sy - 2, sw * 2 - 4, 4);
    var f = this.frame();
    var bob = 0;
    if (this.state === "bark" && this.stateT < 0.12) bob = -1;
    TB.spr(ctx, f.key, sx, sy + 2 - Math.round(this.z) + bob, { flip: f.flip, img: this.image() });
    if (this.accessory) drawAccessory(ctx, this, sx, sy - Math.round(this.z));
    if (this.emote) {
      var up = Math.min(1, (2 - Math.abs(this.emoteT - 1)) * 2);
      TB.spr(ctx, "items/" + this.emote, sx, sy - 19 - Math.round(this.z) - (this.emoteT > 0.2 ? 0 : 2) + Math.round(Math.sin(this.t * 6)), { alpha: TB.clamp(this.emoteT * 4, 0, 1) });
    }
  };

  function drawAccessory(ctx, dog, sx, sy) {
    // tiny worn things, drawn over the head when facing the camera (the flower crown is painted into the sheet instead)
    if (dog.dir === "up") return;
    var a = dog.accessory;
    var hy = dog.state === "sit" ? sy - 17 : dog.state === "sleep" || dog.state === "sploot" ? sy - 9 : sy - 16;
    if (a === "headphones") {
      ctx.fillStyle = "#2b1d2a"; ctx.fillRect(sx - 5, hy, 10, 1); ctx.fillRect(sx - 7, hy + 1, 2, 5); ctx.fillRect(sx + 5, hy + 1, 2, 5);
      ctx.fillStyle = "#d24f40"; ctx.fillRect(sx - 7, hy + 2, 1, 3); ctx.fillRect(sx + 6, hy + 2, 1, 3);
    }
  }

  // feet box against the world
  Dog.prototype.blockedAt = function (x, y) {
    return TB.world.boxBlocked(x, y - 3, 4, 3, this.ignoreLock);
  };

  // move by a vector (px), sliding along walls. Returns true if it moved at all.
  Dog.prototype.moveBy = function (dx, dy) {
    var moved = false;
    if (dx && !this.blockedAt(this.x + dx, this.y)) { this.x += dx; moved = true; }
    if (dy && !this.blockedAt(this.x, this.y + dy)) { this.y += dy; moved = true; }
    if (Math.abs(dx) > Math.abs(dy)) this.dir = dx < 0 ? "left" : "right";
    else if (dy) this.dir = dy < 0 ? "up" : "down";
    return moved;
  };

  // walk toward a point. Returns true when there.
  Dog.prototype.stepToward = function (tx, ty, dt, speed) {
    var dx = tx - this.x, dy = ty - this.y, d = Math.sqrt(dx * dx + dy * dy);
    var step = (speed || this.speed) * dt;
    if (d <= Math.max(1, step)) { this.x = tx; this.y = ty; return true; }
    var ok = this.moveBy((dx / d) * step, (dy / d) * step);
    this.moving = true;
    if (!ok) this.stuck = (this.stuck || 0) + dt; else this.stuck = 0;
    return false;
  };

  Dog.prototype.goTo = function (tx, ty, onArrive, opts) {
    var w = TB.world;
    var p = w.findPath(Math.floor(this.x / T), Math.floor((this.y - 2) / T), tx, ty, { ignoreLock: this.ignoreLock || (opts && opts.ignoreLock) });
    if (!p) { this.path = null; if (opts && opts.teleport) { this.x = tx * T + 8; this.y = ty * T + 11; if (onArrive) onArrive.call(this); } return false; }
    this.path = p; this.pathI = 0; this.onArrive = onArrive || null;
    this.exact = opts && opts.exact ? { x: opts.exact.x, y: opts.exact.y } : null;
    return true;
  };

  Dog.prototype.followPath = function (dt, speed) {
    if (!this.path) return false;
    if (this.pathI >= this.path.length) {
      if (this.exact && !this.stepToward(this.exact.x, this.exact.y, dt, speed)) return true;
      var cb = this.onArrive;
      this.path = null; this.onArrive = null; this.exact = null;
      if (cb) cb.call(this);
      return false;
    }
    var n = this.path[this.pathI];
    if (this.stepToward(n.tx * T + 8, n.ty * T + 11, dt, speed)) this.pathI++;
    if (this.stuck > 0.6) { this.path = null; this.stuck = 0; return false; }
    return true;
  };

  Dog.prototype.update = function (dt) {
    this.t += dt; this.stateT += dt;
    if (this.emoteT > 0) { this.emoteT -= dt; if (this.emoteT <= 0) this.emote = null; }
    if (this.hop > 0) { this.hop -= dt; this.z = Math.max(0, Math.sin((this.hop / 0.3) * Math.PI) * 5); } else this.z = 0;
    this.moving = false;
    var fn = MODES[this.mode];
    if (fn) fn.call(this, dt);
    if ((this.state === "walk" || this.state === "run") && !this.moving) this.setState("idle");
    if (this.moving) this.setState(this.running ? "run" : "walk");
  };

  var MODES = {};

  // wander near home: stand, sit, nap, potter about
  MODES.home = function (dt) {
    if (this.frozen) return;
    if (this.path) { this.followPath(dt, this.speed * 0.7); return; }
    this.thinkT -= dt;
    if (this.thinkT > 0) return;
    var night = TB.time && TB.time.isNight();
    var r = Math.random();
    if (this.lazy || (night && r < 0.7)) {
      this.setState(night ? "sleep" : r < 0.5 ? "sit" : "sleep");
      this.thinkT = 6 + Math.random() * 10;
      if (this.lazy) return;
    } else if (r < 0.45) {
      // stroll to a nearby free tile
      var a = Math.random() * Math.PI * 2, d = Math.random() * this.home.r;
      var tx = Math.floor((this.home.x + Math.cos(a) * d) / T), ty = Math.floor((this.home.y + Math.sin(a) * d) / T);
      if (!TB.world.blocked(tx, ty) && !TB.occupied(tx, ty, this)) this.goTo(tx, ty);
      this.thinkT = 2 + Math.random() * 4;
    } else if (r < 0.75) {
      this.setState("sit"); this.dir = "down";
      this.wag = Math.random() < 0.3; this.blep = !this.wag && Math.random() < 0.2; this.tilt = !this.wag && !this.blep && Math.random() < 0.15;
      this.thinkT = 3 + Math.random() * 6;
    } else if (r < 0.85) {
      this.setState("sploot"); this.thinkT = 4 + Math.random() * 5;
    } else {
      this.setState("idle");
      this.dir = TB.pick(["down", "left", "right", "down"]);
      this.thinkT = 1.5 + Math.random() * 3;
    }
  };

  // go to a post and sit there
  MODES.post = function (dt) {
    if (this.frozen) return;
    if (this.path) { this.followPath(dt, this.speed); return; }
    var p = this.post;
    if (!p) return;
    var px = p.tx * T + 8, py = p.ty * T + 11;
    if (TB.dist(this.x, this.y, px, py) > 3) {
      this.thinkT -= dt;
      if (this.thinkT <= 0) {
        this.thinkT = 2;
        this.goTo(p.tx, p.ty, null, { teleport: true, exact: { x: px, y: py }, ignoreLock: true });
      }
      return;
    }
    this.x = px; this.y = py;
    this.dir = p.dir || "down";
    if (this.state !== "sit" && this.state !== "bark" && this.state !== "scared" && this.state !== "happy" && this.state !== "dance" && this.state !== "sleep") this.setState("sit");
    this.thinkT -= dt;
    if (this.thinkT <= 0) {
      this.thinkT = 2 + Math.random() * 5;
      if (this.state === "sit") {
        var r = Math.random();
        this.wag = r < 0.2; this.blep = r >= 0.2 && r < 0.35; this.tilt = r >= 0.35 && r < 0.45;
      }
    }
  };

  // trail behind the player
  MODES.follow = function (dt) {
    var pl = TB.player;
    if (!pl) return;
    var target = TB.trailPoint((this.followIndex + 1) * 15);
    var d = TB.dist(this.x, this.y, pl.x, pl.y);
    if (d > 150) { // lost: catch up out of sight
      this.x = target.x; this.y = target.y; return;
    }
    var td = TB.dist(this.x, this.y, target.x, target.y);
    if (td > 3 && (pl.moving || td > 14)) {
      var sp = pl.speedNow ? Math.max(pl.speedNow, 30) : this.speed;
      this.running = !!pl.running && pl.moving;   // the pack runs when you run
      if (td > 30) sp *= 1.5;
      var before = { x: this.x, y: this.y };
      this.stepToward(target.x, target.y, dt, sp);
      if (TB.dist(before.x, before.y, this.x, this.y) < 0.05) { this.x = target.x; this.y = target.y; }
      if (this.state === "sit" || this.state === "sleep" || this.state === "sploot") this.setState("walk");
    } else if (!pl.moving) {
      this.running = false;
      this.thinkT -= dt;
      if (pl.state === "sit" && this.state !== "sit") { this.setState("sit"); this.dir = "down"; }
      else if (pl.state !== "sit" && this.state === "sit" && this.thinkT < 0) this.setState("idle");
      if (this.thinkT < -6 && this.state === "idle") { this.setState("sit"); this.dir = "down"; this.wag = Math.random() < 0.5; this.thinkT = 4; }
    }
  };

  MODES.script = function (dt) {
    if (this.path) this.followPath(dt, this.speed);
  };

  MODES.player = function () {};

  TB.Dog = Dog;

  // ---------------------------------------------------------------- people
  function Person(def) {
    this.id = def.id; this.name = def.name; this.key = def.key;
    this.x = def.x; this.y = def.y; this.t = Math.random() * 3;
    this.person = true;
  }
  Person.prototype.update = function (dt) { this.t += dt; };
  Person.prototype.draw = function (ctx, cam) {
    var sx = Math.round(this.x - cam.x), sy = Math.round(this.y - cam.y);
    ctx.fillStyle = "rgba(28,20,32,0.28)";
    ctx.fillRect(sx - 6, sy - 1, 12, 2);
    TB.spr(ctx, "chars/" + this.key + "_" + (Math.floor(this.t * 1.5) % 2), sx, sy);
  };
  TB.Person = Person;

  // ---------------------------------------------------------------- the big dogs
  // The mastiffs who guard the valley. Friends, not tibbies: they stay at their posts, sitting up
  // when they are on duty and lying down for the hours in def.naps, and they are glad to be greeted.
  function Friend(def) {
    this.id = def.id; this.name = def.name; this.key = def.key; this.voice = def.voice;
    this.x = def.x; this.y = def.y; this.t = Math.random() * 3;
    this.naps = def.naps || null;       // [from, to) in hours
    this.person = true; this.friend = true;
    this.reach = 36; this.tapW = 20; this.tapH = 38;   // twice the dog, twice the reach
    this.wagT = 0; this.emote = null; this.emoteT = 0; this.zT = 2;
  }
  Friend.prototype.asleep = function () {
    if (!this.naps || !TB.time) return false;
    var h = TB.time.hour(), a = this.naps[0], b = this.naps[1];
    return a <= b ? h >= a && h < b : h >= a || h < b;
  };
  Friend.prototype.say = function (key, secs) { this.emote = key; this.emoteT = secs || 2; };
  Friend.prototype.greet = function () { this.wagT = 3; this.say("bubble_heart", 2); };
  Friend.prototype.update = function (dt) {
    this.t += dt;
    if (this.wagT > 0) this.wagT -= dt;
    if (this.emoteT > 0) { this.emoteT -= dt; if (this.emoteT <= 0) this.emote = null; }
    if (this.asleep() && this.wagT <= 0) { this.zT -= dt; if (this.zT <= 0) { this.zT = 5 + Math.random() * 3; this.say("bubble_zzz", 2.4); } }
  };
  // which frame, and whether it is mirrored
  Friend.prototype.frame = function () {
    var k = "friends/" + this.key + "_", pl = TB.player;
    this.flip = false;
    if (this.wagT > 0) return k + "wag_" + (Math.floor(this.t * 7) % 2);
    if (this.asleep()) return k + "lie_" + (Math.floor(this.t * 0.7) % 2);
    // somebody small is coming up on one side: he looks, without getting up
    if (pl && pl !== this) {
      var dx = pl.x - this.x, dy = pl.y - this.y;
      if (Math.abs(dx) > 18 && Math.abs(dx) < 70 && Math.abs(dy) < 44) { this.flip = dx > 0; return k + "look"; }
    }
    return k + "sit_" + (Math.floor(this.t * 1.1) % 2);
  };
  Friend.prototype.draw = function (ctx, cam) {
    var sx = Math.round(this.x - cam.x), sy = Math.round(this.y - cam.y), key = this.frame(), f = TB.frame(key);
    var hw = f ? Math.floor(f.w / 2) - 3 : 16;
    ctx.fillStyle = "rgba(28,20,32,0.28)";
    ctx.fillRect(sx - hw, sy - 1, hw * 2, 3);
    ctx.fillRect(sx - hw + 3, sy + 2, hw * 2 - 6, 1);
    TB.spr(ctx, key, sx, sy, { flip: this.flip });
    if (this.emote) TB.spr(ctx, "items/" + this.emote, sx + (this.emote === "bubble_zzz" ? 12 : 0), sy - (f ? f.h : 38) - 2 + Math.round(Math.sin(this.t * 6)), { alpha: TB.clamp(this.emoteT * 4, 0, 1) });
  };
  TB.Friend = Friend;

  // ---------------------------------------------------------------- the trail the pack follows
  var trail = [];
  TB.trailReset = function (x, y) { trail.length = 0; for (var i = 0; i < 80; i++) trail.push({ x: x, y: y }); };
  TB.trailPush = function (x, y) {
    var last = trail[0];
    if (!last || TB.dist(last.x, last.y, x, y) >= 1) {
      trail.unshift({ x: x, y: y });
      if (trail.length > 120) trail.pop();
    }
  };
  TB.trailPoint = function (px) {
    // walk back along the trail by px pixels
    var acc = 0;
    for (var i = 0; i < trail.length - 1; i++) {
      acc += TB.dist(trail[i].x, trail[i].y, trail[i + 1].x, trail[i + 1].y);
      if (acc >= px) return trail[i + 1];
    }
    return trail[trail.length - 1] || { x: 0, y: 0 };
  };

  // is a dog standing on this tile?
  TB.occupied = function (tx, ty, except) {
    var list = TB.actors || [];
    for (var i = 0; i < list.length; i++) {
      var a = list[i];
      if (a === except) continue;
      if (Math.floor(a.x / T) === tx && Math.floor((a.y - 2) / T) === ty) return true;
    }
    return false;
  };

  // draw a dog's portrait (32x32) at x,y top-left. mood: neutral, happy, blep, tilt, sleepy, worried
  // mood: neutral, happy, blep, tilt, sleepy, worried, proud, bark; age "pup" or "elder" swaps in that face when calm
  TB.drawPortrait = function (ctx, coat, markings, x, y, mood, age) {
    var key = "tibbie/portrait_" + (mood || "neutral");
    if (age === "pup" && TB.has("tibbie/portrait_pup")) key = "tibbie/portrait_pup";
    else if (age === "elder" && (!mood || mood === "neutral") && TB.has("tibbie/portrait_elder")) key = "tibbie/portrait_elder";
    if (!TB.has(key)) key = "tibbie/portrait_neutral";
    if (!TB.has(key)) {
      // fall back to the sitting sprite
      TB.spr(ctx, "tibbie/sit_down", x + 16, y + 28, { img: TB.coatImage(coat, markings) });
      return;
    }
    TB.spr(ctx, key, x, y, { tl: true, img: TB.coatImage(coat, markings) });
  };

  TB.whoDog = function (dog, mood) {
    return {
      name: dog.name, voice: dog.voice,
      portrait: function (ctx, x, y) { TB.drawPortrait(ctx, dog.coat, dog.markings, x, y, mood, dog.id === "francois" ? null : dog.age); },
    };
  };
  TB.whoFriend = function (f) {
    return {
      name: f.name, voice: f.voice,
      portrait: function (ctx, x, y) { TB.spr(ctx, "friends/" + f.key + "_portrait", x, y, { tl: true }); },
    };
  };
  TB.whoPerson = function (p) {
    return {
      name: p.name, voice: 0.6,
      portrait: function (ctx, x, y) { TB.spr(ctx, "chars/" + p.key + "_0", x + 16, y + 29); },
    };
  };
})();
