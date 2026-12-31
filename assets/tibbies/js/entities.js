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

  TB.drawPhones = function (ctx, state, sx, sy) { drawAccessory(ctx, { dir: "down", accessory: "headphones", state: state }, sx, sy); };

  // feet box against the world
  Dog.prototype.blockedAt = function (x, y) {
    return TB.world.boxBlocked(x, y - 3, 4, 3, this.ignoreLock);
  };

  // Which way to face when moving by (dx, dy): it leans toward the way already faced, so that a diagonal does
  // not flicker between side and front.
  TB.faceFor = function (dir, dx, dy) {
    var ax = Math.abs(dx), ay = Math.abs(dy), side = dir === "left" || dir === "right";
    if (!ax && !ay) return dir;
    return (side ? ax * 1.5 >= ay : ax > ay * 1.5) ? (dx < 0 ? "left" : "right") : dy < 0 ? "up" : "down";
  };

  // move by a vector (px), sliding along walls. Returns true if it moved at all.
  Dog.prototype.moveBy = function (dx, dy) {
    var moved = false;
    if (dx && !this.blockedAt(this.x + dx, this.y)) { this.x += dx; moved = true; }
    if (dy && !this.blockedAt(this.x, this.y + dy)) { this.y += dy; moved = true; }
    this.dir = TB.faceFor(this.dir, dx, dy);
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
    var p = w.findPath(Math.floor(this.x / T), Math.floor((this.y - 2) / T), tx, ty, { ignoreLock: this.ignoreLock || (opts && opts.ignoreLock), limit: opts && opts.limit });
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
    if (this.danceT > 0) { danceOn(this, dt); return; }
    var fn = MODES[this.mode];
    if (fn) fn.call(this, dt);
    if ((this.state === "walk" || this.state === "run") && !this.moving) this.setState("idle");
    if (this.moving) this.setState(this.running ? "run" : "walk");
  };

  // Up on the hind legs for a while, wherever he is and whatever else he was doing: the tibbie dance.
  // done(true) at the end of it, done(false) if something broke it off (thunder, say).
  Dog.prototype.dance = function (secs, done) {
    this.danceT = secs; this.danced = done; this.path = null; this.running = false; this.hopIn = 0.5;
    this.setState("dance"); this.t = 0;
  };
  function danceOn(d, dt) {
    var done = d.danced, whole = d.state === "dance";
    d.danceT -= dt; d.hopIn -= dt;
    if (whole && d.danceT > 0) {
      if (d.hopIn <= 0) { d.hopIn = 1; d.hop = 0.3; if (TB.play && TB.play.dancing) TB.play.dancing(d); }
      return;
    }
    d.danceT = 0; d.danced = null;
    if (whole) d.setState("sit");
    if (done) done(whole);
  }

  var MODES = {};

  // wander near home: stand, sit, nap, potter about
  MODES.home = function (dt) {
    if (this.frozen) return;
    if (this.path) { this.followPath(dt, this.speed * 0.7); return; }
    this.thinkT -= dt;
    if (this.thinkT > 0) return;
    // no settling down on top of somebody: whoever notices first gets up and finds a place of their own
    if (!TB.roomAt(this.x, this.y, this)) {
      var to = TB.roomNear(Math.floor(this.x / T), Math.floor((this.y - 2) / T), this);
      this.thinkT = 1;
      if (to && this.goTo(to.tx, to.ty)) return;
    }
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
      if (!TB.world.blocked(tx, ty) && TB.roomAt(tx * T + 8, ty * T + 11, this)) this.goTo(tx, ty);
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
        this.goTo(p.tx, p.ty, null, { teleport: true, exact: { x: px, y: py }, ignoreLock: true, limit: 9000 });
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
    // how far back along the trail: game.assignRoles works it out (followGap), so that a mastiff in the line gets its room
    var gap = this.followGap || (this.followIndex + 1) * 15;
    var target = TB.trailPoint(gap);
    var d = TB.dist(this.x, this.y, pl.x, pl.y);
    if (d > Math.max(150, gap + 60)) { // lost: catch up out of sight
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
  // def.seated: somebody sitting on a cushion (the old monk). The sprite is drawn def.lift px above this.y, so
  // that this.y (what taps, reach and draw order go by) sits a little way down the legs, toward whoever is
  // asleep on the feet. A seated person breathes slowly, may doze (this.dozing(), given by whoever made them),
  // and may be given a tick(dt) to run every frame. def.voice: pitch of the talk blips (default 0.6).
  function Person(def) {
    this.id = def.id; this.name = def.name; this.key = def.key;
    this.x = def.x; this.y = def.y; this.t = Math.random() * 3;
    this.person = true;
    if (def.voice) this.voice = def.voice;
    if (def.reach) this.reach = def.reach;
    if (def.tapW) this.tapW = def.tapW;
    if (def.tapH) this.tapH = def.tapH;
    this.seated = !!def.seated; this.lift = def.lift || 0;
    this.emote = null; this.emoteT = 0; this.zT = 3;
  }
  Person.prototype.say = function (key, secs) { this.emote = key; this.emoteT = secs || 2; };
  Person.prototype.update = function (dt) {
    this.t += dt;
    if (this.emoteT > 0) { this.emoteT -= dt; if (this.emoteT <= 0) this.emote = null; }
    if (this.tick) this.tick(dt);
    if (this.dozing && this.dozing()) { this.zT -= dt; if (this.zT <= 0) { this.zT = 6 + Math.random() * 4; this.say("bubble_zzz", 2.4); } }
  };
  Person.prototype.draw = function (ctx, cam) {
    var sx = Math.round(this.x - cam.x), sy = Math.round(this.y - cam.y) - this.lift, n;
    ctx.fillStyle = "rgba(28,20,32,0.28)";
    if (this.seated) {
      // a wide shadow under the cushion and a small one under the feet
      ctx.fillRect(sx - 11, sy - 5, 22, 2);
      ctx.fillRect(sx - 5, sy - 1, 10, 2);
      // awake: a slow breath. Dozing: the head stays down and comes up now and then
      n = this.dozing && this.dozing() ? (this.t % 5 < 4.2 ? 1 : 0) : Math.floor(this.t * 0.8) % 2;
    } else {
      ctx.fillRect(sx - 7, sy - 1, 14, 2);
      n = Math.floor(this.t * 1.5) % 2;
    }
    var key = "chars/" + this.key + "_" + n, f = TB.frame(key);
    TB.spr(ctx, key, sx, sy);
    if (this.emote) TB.spr(ctx, "items/" + this.emote, sx + (this.emote === "bubble_zzz" ? 6 : 0), sy - (f ? f.h - personTop(key, f) : 24) - 2 + Math.round(Math.sin(this.t * 6)), { alpha: TB.clamp(this.emoteT * 4, 0, 1) });
  };
  TB.Person = Person;

  // ---------------------------------------------------------------- the big dogs
  // The mastiffs who guard the valley, and the other dogs who are not tibbies. Friends: they stay at
  // their posts, sitting up when they are on duty and lying down for the hours in def.naps, and they
  // are glad to be greeted. Three sizes: small (one tile), mid (one tile, a longer reach: the collie)
  // and big (two tiles). Once they are friends they can be asked to walk with you (see below).
  var SPIN_FPS = 16, SPIN_FRAMES = 12;   // three turns of four frames: three quarters of a second
  function Friend(def) {
    this.id = def.id; this.name = def.name; this.key = def.key; this.voice = def.voice;
    this.x = def.x; this.y = def.y; this.t = Math.random() * 3;
    this.naps = def.naps || null;       // [from, to) in hours
    this.person = true; this.friend = true;
    this.small = !!def.small;                            // a Pekingese is not a mastiff
    this.mid = !!def.mid && !this.small;                 // and a collie is somewhere in between
    // markY: how far above the feet the "you can talk to me" marker floats
    if (this.small) { this.reach = 26; this.tapW = 11; this.tapH = 22; this.markY = 20; }
    else if (this.mid) { this.reach = 30; this.tapW = 14; this.tapH = 28; this.markY = 30; }
    else { this.reach = 36; this.tapW = 20; this.tapH = 38; this.markY = 40; }   // twice the dog, twice the reach
    this.wagT = 0; this.emote = null; this.emoteT = 0; this.zT = 2;
    this.spins = !!def.spins;            // Sam: a few quick circles on the spot, every so often
    this.spinT = 0; this.spinIn = 20 + Math.random() * 20;
    this.prop = def.prop || null;        // a sprite key drawn beside the paws once this one is a friend (Fluff's toy)
    // walking with you (see "walking with the player" below). mode: null at the post, "follow" on the
    // player's trail, "home" on the way back to the post.
    this.mode = null; this.followGap = 30; this.trailHalf = this.small ? 10 : this.mid ? 16 : 22;
    this.dir = "down"; this.left = false; this.walkT = 0; this.running = false;
    this.path = null; this.pathI = 0; this.homing = null; this.speed = 44;
    this.awakeT = 0;                     // seconds it stays up, woken in its napping hours for something it asked for (play.js, talkFriend)
  }
  Friend.prototype.asleep = function () {
    if (this.mode || this.awakeT > 0) return false;   // nobody naps on a walk
    if (!this.naps || !TB.time) return false;
    var h = TB.time.hour(), a = this.naps[0], b = this.naps[1];
    return a <= b ? h >= a && h < b : h >= a || h < b;
  };
  Friend.prototype.say = function (key, secs) { this.emote = key; this.emoteT = secs || 2; };
  Friend.prototype.greet = function () { this.wagT = 3; this.say("bubble_heart", 2); };
  // three quick tight circles, then carry on. Nothing happens until the frames are in the sheet.
  Friend.prototype.spin = function () {
    this.spinIn = 20 + Math.random() * 20;
    if (!TB.has(TB.friendSpr(this.key, "spin_0"))) return false;
    this.spinT = SPIN_FRAMES / SPIN_FPS;
    return true;
  };
  Friend.prototype.update = function (dt) {
    this.t += dt;
    if (this.wagT > 0) this.wagT -= dt;
    if (this.awakeT > 0) this.awakeT -= dt;
    if (this.emoteT > 0) { this.emoteT -= dt; if (this.emoteT <= 0) this.emote = null; }
    if (this.asleep() && this.wagT <= 0) { this.zT -= dt; if (this.zT <= 0) { this.zT = 5 + Math.random() * 3; this.say("bubble_zzz", 2.4); } }
    if (this.spins) {
      if (this.spinT > 0) this.spinT -= dt;
      // every 20 to 40 seconds, while he is awake, standing still, and nobody is talking to him
      else if (!this.asleep() && this.wagT <= 0 && this.walkT <= 0 && !(TB.ui && TB.ui.busy && TB.ui.busy())) {
        this.spinIn -= dt;
        if (this.spinIn <= 0) this.spin();
      }
    }
    if (this.walkT > 0) this.walkT -= dt;
    if (this.barkT > 0) this.barkT -= dt;   // barking along with you (play.bark): a small jump with it
    // out walking with you, and stopped: how long for (it stands a while before it sits: see frame)
    this.stillT = this.mode === "follow" && this.walkT <= 0 ? (this.stillT || 0) + dt : 0;
    if (this.mode === "follow") this.followStep(dt);
    else if (this.mode === "home") this.homeStep(dt);
    else if (this.mode === "errand" && this.outing) TB.wall.step(this, dt);   // up on the wall (wall.js)
    else if ((this.mode === "chase" || this.mode === "aside") && TB.chase) TB.chase.step(this, dt);   // Booda, at play by the lake (chase.js)
    else if (this.mode === "errand" && TB.sticks) TB.sticks.step(this, dt);   // Braxton, off to find a stick
  };

  // ---- walking with the player
  // A friend who has been asked along (TB.play.walkWith, from game.assignRoles) gets up from the post and
  // walks the trail the pack walks, followGap pixels back: side frames (mirrored for left), the front trot when
  // coming toward the viewer, seen from behind when going away, sitting whenever you
  // stop. It keeps your pace, runs when you run, does not nap, and can still be greeted. Told to stay,
  // it walks back to the post (goHome) and whoever sent it makes the post solid again.
  Friend.prototype.follow = function () {
    if (!this.mode) this.y -= 2;   // from the post's way of counting to a tibbie's (see draw)
    this.mode = "follow"; this.path = null; this.homing = null; this.walkT = 0; this.running = false; this.spinT = 0;
    return this;
  };
  // stop where it stands: no longer following, no longer on the way home. (Nothing is called back.)
  Friend.prototype.stay = function () {
    this.mode = null; this.path = null; this.homing = null; this.walkT = 0; this.running = false;
    return this;
  };
  // one stride toward a point. solid: walls stop the feet (the box a tibbie's feet use), and somebody
  // wedged against one is put on the point, which on the trail is always clear ground. True when there.
  Friend.prototype.stride = function (tx, ty, step, solid) {
    var dx = tx - this.x, dy = ty - this.y, d = Math.sqrt(dx * dx + dy * dy), ax = Math.abs(dx), ay = Math.abs(dy);
    this.walkT = 0.15;
    if (d <= Math.max(1, step)) { this.x = tx; this.y = ty; return true; }
    this.dir = TB.faceFor(this.dir, dx, dy);
    if (ax > 1 && ax * 3 > ay) this.left = dx < 0;
    var mx = (dx / d) * step, my = (dy / d) * step, bx = this.x, by = this.y, w = TB.world;
    if (!solid) { this.x += mx; this.y += my; return false; }
    if (!w.boxBlocked(this.x + mx, this.y - 3, 4, 3, true)) this.x += mx;
    if (!w.boxBlocked(this.x, this.y + my - 3, 4, 3, true)) this.y += my;
    if (TB.dist(bx, by, this.x, this.y) < 0.05) { this.x = tx; this.y = ty; }
    return false;
  };
  Friend.prototype.followStep = function (dt) {
    var pl = TB.player;
    if (!pl || this.spinT > 0) return;   // Sam finishes his circles first, and then catches up
    var g = trailGoal(this);
    if (!g) { if (!pl.moving || g === false) { this.running = false; this.walkT = 0; } return; }   // you stopped (or it was put back on the trail): it sits
    this.running = !!pl.running && pl.moving;   // friends run when you run
    this.stride(g.x, g.y, g.speed * dt, true);
  };
  // back to the post: a tile path, then the exact place, then then() is called (it makes the post solid).
  // With no way back, or once out of the player's sight, it is simply there.
  Friend.prototype.goHome = function (then) {
    var p = this.post;
    this.mode = "home"; this.running = false; this.homing = then || null; this.pathI = 0;
    this.path = p ? TB.world.findPath(Math.floor(this.x / T), Math.floor((this.y - 2) / T), p.tx, p.ty, { ignoreLock: true, limit: 9000 }) : null;
    if (!this.path) this.arrive();
    return this;
  };
  Friend.prototype.arrive = function () {
    var cb = this.homing;
    this.stay();
    if (cb) cb.call(this);
  };
  Friend.prototype.homeStep = function (dt) {
    var p = this.post, step = this.speed * dt;
    if (this.spinT > 0) return;
    if (!p || !this.path || outOfSight(this, 30, 46)) { this.arrive(); return; }
    if (this.pathI < this.path.length) {
      var n = this.path[this.pathI];
      if (this.stride(n.tx * T + 8, n.ty * T + 11, step, false)) this.pathI++;
    } else if (this.stride(p.x, p.y - 2, step, false)) this.arrive();   // two up: see draw
  };

  // which frame, and whether it is mirrored
  var STAND_SECS = 6;
  Friend.prototype.frame = function () {
    var who = this.key, pl = TB.player;
    this.flip = false;
    if (this.mode && this.walkT > 0) {
      // two-frame walks: toward the viewer, away, or the side walk
      var n = Math.floor(this.t * (this.running ? 9 : 6)) % 2;
      if (this.dir === "down" && TB.has(TB.friendSpr(who, "walk_0"))) return TB.friendSpr(who, "walk_" + n);
      if (this.dir === "up" && TB.has(TB.friendSpr(who, "walkup_0"))) return TB.friendSpr(who, "walkup_" + n);
      if (TB.has(TB.friendSpr(who, "walkside_0"))) { this.flip = this.left; return TB.friendSpr(who, "walkside_" + n); }
      if (TB.has(TB.friendSpr(who, "walk_0"))) return TB.friendSpr(who, "walk_" + n);
    }
    if (this.spinT > 0) return TB.friendSpr(who, "spin_" + (Math.floor((SPIN_FRAMES / SPIN_FPS - this.spinT) * SPIN_FPS) % 4));
    if (this.wagT > 0) return TB.friendSpr(who, "wag_" + (Math.floor(this.t * 7) % 2));
    // walking with you, and you have only just stopped: it stands where it is, the way the tibbies do, and
    // sits down after a few seconds (at once if you sit). There is no standing frame of its own: the first
    // frame of the walk has all four feet down.
    if (this.mode === "follow" && this.stillT < STAND_SECS && !(pl && pl.state === "sit")) {
      if (this.dir === "up" && TB.has(TB.friendSpr(who, "walkup_0"))) return TB.friendSpr(who, "walkup_0");
      if (this.dir !== "down" && TB.has(TB.friendSpr(who, "walkside_0"))) { this.flip = this.left; return TB.friendSpr(who, "walkside_0"); }
      if (this.dir === "down" && TB.has(TB.friendSpr(who, "walk_0"))) return TB.friendSpr(who, "walk_0");
    }
    if (this.asleep()) return TB.friendSpr(who, "lie_" + (Math.floor(this.t * 0.7) % 2));
    // somebody small is coming up on one side: he looks, without getting up
    if (pl && pl !== this) {
      var dx = pl.x - this.x, dy = pl.y - this.y;
      if (Math.abs(dx) > (this.small ? 10 : this.mid ? 13 : 18) && Math.abs(dx) < 70 && Math.abs(dy) < 44 && TB.has(TB.friendSpr(who, "look"))) { this.flip = dx > 0; return TB.friendSpr(who, "look"); }
    }
    return TB.friendSpr(who, "sit_" + (Math.floor(this.t * 1.1) % 2));
  };
  Friend.prototype.draw = function (ctx, cam) {
    // off the post its place is counted the way a tibbie's is (the feet two pixels higher up the tile), so it is drawn two lower
    var sx = Math.round(this.x - cam.x), sy = Math.round(this.y - cam.y) + (this.mode ? 2 : 0), key = this.frame(), f = TB.frame(key);
    var hw = f ? Math.floor(f.w / 2) - 3 : 16;
    ctx.fillStyle = "rgba(28,20,32,0.28)";
    ctx.fillRect(sx - hw, sy - 1, hw * 2, 3);
    ctx.fillRect(sx - hw + 3, sy + 2, hw * 2 - 6, 1);
    if (this.mode === "chase") TB.chase.under(ctx, this, sx, sy);
    if (this.barkT > 0.1) sy -= 2;   // (the shadow stays on the ground)
    // what a friend was given stays beside the paws (drawn first, so the dog overlaps it and not the other way round)
    if (this.prop && !this.mode && TB.has(this.prop) && TB.game && TB.game.friendIn(this.id)) {
      ctx.fillRect(sx + hw + 3, sy, 7, 1);
      TB.spr(ctx, this.prop, sx + hw + 6, sy);
    }
    var held = this.stick && TB.sticks, rear = held && TB.sticks.behind(key);   // (stick: its size, and one)
    if (rear) TB.sticks.carry(ctx, this.stick - 1, key, sx, sy, this.flip);
    TB.spr(ctx, key, sx, sy, { flip: this.flip });
    if (held && !rear) TB.sticks.carry(ctx, this.stick - 1, key, sx, sy, this.flip);
    if (this.mode === "chase") TB.chase.carry(ctx, this, key, sx, sy);
    if (this.emote) TB.spr(ctx, "items/" + this.emote, sx + (this.emote === "bubble_zzz" ? (this.small ? 6 : this.mid ? 8 : 12) : 0), sy - (f ? f.h : 38) - 2 + Math.round(Math.sin(this.t * 6)), { alpha: TB.clamp(this.emoteT * 4, 0, 1) });
  };
  TB.Friend = Friend;

  // ---------------------------------------------------------------- the cats
  // Calpurnia goes where she likes. She sits for a while at one of her places, slinks to the next,
  // and some of the time (most of the night) the place she picks is Braxton's side. Nothing is
  // solid to a cat and a cat is solid to nobody.
  // Any number of cats: each has its own id (and so its own frames, through TB.friendSpr), its own
  // spots and, if it has one, its own pal. On top of Calpurnia's routine a cat can
  //   keep hours     def.naps [from, to): asleep at its first spot for those hours, awake otherwise
  //   prefer home    def.homeBias 0..1: how often the next place is its first spot
  //   be pinned      pin(x, y) keeps it sitting (or asleep, by its hours or its mirror's) at one exact
  //                  place until unpin()
  //   be led         walk(path, exact, pace, then) / walkTo(x, y, pace, then)
  //   follow you     follow() (or mode = "follow"): it walks the player's trail, followGap pixels back;
  //                  goHome(x, y, then) trots it back afterwards
  function Cat(def) {
    this.id = def.id; this.name = def.name; this.voice = def.voice || 1.9;
    this.spots = def.spots;            // [{tx, ty}]; with a pal, the last one is beside the big dog
    this.pal = def.pal || null;        // the Friend she keeps company with
    this.side = def.side || null;      // {x, y} in pixels: exactly where she settles beside him
    this.naps = def.naps || null;      // [from, to) in hours
    this.homeBias = def.homeBias || 0;
    this.quest = !!def.quest;          // talked to like the friends (in narration), not only petted
    this.person = true; this.cat = true;
    this.reach = def.reach || 30; this.tapW = 11; this.tapH = 16; this.markY = 20;
    this.t = Math.random() * 5; this.state = "sit"; this.stateT = 4 + Math.random() * 6;
    this.at = 0; this.goal = -1; this.path = null; this.pathI = 0; this.flip = false; this.exact = null;
    this.emote = null; this.emoteT = 0; this.petT = 0;
    this.pace = 24;                    // pixels a second: a slink, not a trot
    this.pinned = false; this.mirror = null; this.mode = null; this.followGap = 18;
    this.onArrive = null; this.awakeT = 0; this.alpha = 1;
    this.homing = false; this.trailHalf = 10.5;   // on its way home from a walk with you; half its room in the line behind you
    var s = this.spots[0];
    this.x = s.tx * T + 8; this.y = s.ty * T + 11;
  }
  Cat.prototype.say = function (key, secs) { this.emote = key; this.emoteT = secs || 2; };
  // beside the big dog: at his place, and he is there too (not out walking with the player)
  Cat.prototype.withPal = function () { return this.mode !== "follow" && this.state !== "walk" && this.at === this.spots.length - 1 && !!this.pal && !this.pal.mode && TB.dist(this.x, this.y, this.pal.x, this.pal.y) < 48; };   // (and not up on the wall, or put somewhere by the story)
  Cat.prototype.asleep = function () { return this.state === "sleep"; };
  Cat.prototype.pet = function () { this.petT = 4; this.say("bubble_heart", 2); if (this.state !== "sleep") this.stateT = Math.max(this.stateT, 5); };
  Cat.prototype.greet = function () { this.pet(); };
  // is it one of the hours this cat keeps for sleeping?
  Cat.prototype.napping = function () {
    if (!this.naps || !TB.time || this.awakeT > 0) return false;
    var h = TB.time.hour(), a = this.naps[0], b = this.naps[1];
    return a <= b ? h >= a && h < b : h >= a || h < b;
  };
  // stay exactly here (x, y in pixels; left out, where it is now), sitting or asleep, until unpin()
  Cat.prototype.pin = function (x, y) {
    this.pinned = true; this.mode = null; this.path = null; this.exact = null; this.onArrive = null; this.pace = 24; this.homing = false;
    if (x !== undefined) { this.x = x; this.y = y; }
    if (this.state === "walk") this.state = "sit";
    return this;
  };
  Cat.prototype.unpin = function () { this.pinned = false; this.mirror = null; if (this.state !== "walk") { this.state = "sit"; this.stateT = 4 + Math.random() * 6; } return this; };
  // walk a tile path and then to an exact pixel, at pace pixels a second; then() is called on arrival
  // (without it the cat settles as it does after any walk of its own)
  Cat.prototype.walk = function (path, exact, pace, then) {
    this.pinned = false; this.mode = null; this.homing = false;
    this.path = path || []; this.pathI = 0; this.exact = exact || null; this.goal = -1;
    this.pace = pace || 24; this.onArrive = then || null; this.state = "walk";
  };
  Cat.prototype.walkTo = function (x, y, pace, then) {
    var p = TB.world.findPath(Math.floor(this.x / T), Math.floor((this.y - 2) / T), Math.floor(x / T), Math.floor((y - 2) / T), { ignoreLock: true, limit: 9000 });
    this.walk(p, { x: x, y: y }, pace, then);
  };
  // set off for one of its own spots. False (and a short wait) if there is no way there.
  Cat.prototype.goToSpot = function (to) {
    var last = this.spots.length - 1, s = this.spots[to];
    var p = TB.world.findPath(Math.floor(this.x / T), Math.floor((this.y - 2) / T), s.tx, s.ty, { ignoreLock: true });
    if (!p || !p.length) { this.stateT = 8; return false; }
    this.path = p; this.pathI = 0; this.goal = to; this.state = "walk"; this.pace = 24; this.onArrive = null; this.homing = false;
    this.exact = to === last && this.side ? this.side : null;
    return true;
  };
  // where next: his side more often than anywhere else, and nearly always after dark
  Cat.prototype.choose = function () {
    var n = this.spots.length, last = n - 1, night = TB.time && TB.time.isNight(), to;
    if (this.pal && !this.pal.mode && this.at !== last && Math.random() < (night ? 0.8 : 0.4)) to = last;   // (not while he is out on a walk)
    else if (this.homeBias && this.at !== 0 && Math.random() < this.homeBias) to = 0;
    else { do { to = Math.floor(Math.random() * (this.pal ? last : n)); } while (to === this.at && n > 2); }
    if (to === this.at) { this.stateT = 6; return; }
    this.goToSpot(to);
  };
  Cat.prototype.settle = function () {
    var night = TB.time && TB.time.isNight(), by = this.goal === this.spots.length - 1 && !!this.pal && !this.pal.mode;
    if (this.goal >= 0) this.at = this.goal;
    this.path = null; this.exact = null; this.onArrive = null; this.pace = 24;
    if (this.naps) {
      // a cat that keeps hours sleeps by the clock, not by chance
      this.state = "sit"; this.stateT = 12 + Math.random() * 22;
      return;
    }
    // she sleeps at night, and beside him whenever he is asleep or she has had a long morning
    this.state = night || (by && (this.pal.asleep() || Math.random() < 0.5)) || Math.random() < 0.2 ? "sleep" : "sit";
    this.stateT = (by ? 40 : 14) + Math.random() * (by ? 50 : 22) + (night ? 60 : 0);
    if (by) { this.flip = false; if (!this.pal.asleep()) this.pal.say("bubble_heart", 2.2); }
  };
  Cat.prototype.stepTo = function (tx, ty, dt, pace) {
    var dx = tx - this.x, dy = ty - this.y, d = Math.sqrt(dx * dx + dy * dy), step = (pace || this.pace || 24) * dt;
    if (Math.abs(dx) > 0.3) this.flip = dx < 0;   // straight up or down keeps the way it was facing
    if (d > 0.3) this.dir = TB.faceFor(this.dir, dx, dy);
    if (d <= Math.max(1, step)) { this.x = tx; this.y = ty; return true; }
    this.x += (dx / d) * step; this.y += (dy / d) * step;
    return false;
  };
  // walking with the player: the trail the pack uses, a little way back. Nothing is solid to a cat,
  // so there is nothing to get stuck on; left far behind, it catches up out of sight.
  Cat.prototype.followStep = function (dt) {
    var pl = TB.player;
    if (!pl) return;
    var g = trailGoal(this);
    if (g) {
      this.pace = g.speed; this.state = "walk";   // above 40 a second the walk frames go at a trot: it runs when you run
      this.stepTo(g.x, g.y, dt, g.speed);
    } else if (this.state === "walk" && (g === false || !pl.moving)) { this.state = "sit"; this.pace = 24; }   // it was put back on the trail, or you stopped
  };
  // leave off whatever it was doing (its routine, its pinned place, a walk of its own) and walk with the
  // player, followGap pixels back along the trail. A following cat does not nap and can still be petted.
  Cat.prototype.follow = function () {
    this.pinned = false; this.mirror = null; this.homing = false;
    this.path = null; this.exact = null; this.onArrive = null; this.goal = -1; this.at = -1;
    this.mode = "follow"; this.state = "sit"; this.pace = 24;
    return this;
  };
  // trot to a place of its own (x, y in pixels) and call then() there; once out of the player's sight
  // it is simply there. Whoever calls this puts it back into its routine, or pins it, in then().
  Cat.prototype.goHome = function (x, y, then) {
    this.walkTo(x, y, 52, then || function () { this.settle(); });
    this.homing = true;
    return this;
  };
  Cat.prototype.update = function (dt) {
    this.t += dt;
    if (this.state === "walk") this.standT = 2.4; else if (this.standT > 0) this.standT -= dt;
    if (this.petT > 0) this.petT -= dt;
    if (this.awakeT > 0) this.awakeT -= dt;
    if (this.emoteT > 0) { this.emoteT -= dt; if (this.emoteT <= 0) this.emote = null; }
    if (this.mode === "follow") { this.followStep(dt); return; }
    if (this.state === "walk") {
      if (this.homing && this.exact && outOfSight(this, 16, 16)) { this.path = null; this.x = this.exact.x; this.y = this.exact.y; }   // nobody is looking: home
      if (this.path && this.pathI < this.path.length) {
        var n = this.path[this.pathI];
        if (this.stepTo(n.tx * T + 8, n.ty * T + 11, dt)) this.pathI++;
      } else if (!this.exact || this.stepTo(this.exact.x, this.exact.y, dt)) {
        var cb = this.onArrive;
        this.homing = false;
        if (cb) { this.onArrive = null; this.path = null; this.exact = null; this.pace = 24; this.state = "sit"; cb.call(this); }
        else this.settle();
      }
      return;
    }
    if (this.pinned) {
      // asleep when its brother is, or by its own hours
      this.state = (this.mirror ? this.mirror.state === "sleep" : this.napping()) ? "sleep" : "sit";
      return;
    }
    if (this.petT > 0) return;
    if (this.naps) {
      if (this.napping()) {
        // home first, then sleep
        if (this.at !== 0 && !this.goToSpot(0)) { var h = this.spots[0]; this.x = h.tx * T + 8; this.y = h.ty * T + 11; this.at = 0; }
        if (this.state !== "walk") this.state = "sleep";
        return;
      }
      if (this.state === "sleep") { this.state = "sit"; this.stateT = 3 + Math.random() * 6; }
    }
    this.stateT -= dt;
    if (this.stateT <= 0) this.choose();
  };
  Cat.prototype.frame = function () {
    var who = this.id || "calpurnia";
    var n = Math.floor(this.t * (this.pace > 40 ? 11 : 6));
    var way = this.dir === "up" ? "walkup_" : this.dir === "down" ? "walkdown_" : "";
    // just stopped: it stands as it was a moment, and then sits (so it does not spring up under your nose)
    this.stands = this.state === "sit" && this.standT > 0 && !(this.petT > 0);
    if (this.stands) n = 1;
    var up = this.state === "walk" || this.stands;
    this.back = !!way && up && TB.has(TB.friendSpr(who, way + "0"));   // from behind, or from in front: never mirrored
    if (this.back) return TB.friendSpr(who, way + (n % 2));
    if (up) return TB.friendSpr(who, "walk_" + (n % 4));
    if (this.state === "sleep") return TB.friendSpr(who, "sleep_" + (Math.floor(this.t * 0.7) % 2));
    return TB.friendSpr(who, "sit_" + (Math.floor(this.t * 1.3) % 5 === 0 ? 1 : 0));
  };
  Cat.prototype.draw = function (ctx, cam) {
    var sx = Math.round(this.x - cam.x), sy = Math.round(this.y - cam.y), key = this.frame(), f = TB.frame(key);
    var hw = f && !this.back ? Math.floor(f.w / 2) - 2 : 7, al = this.alpha === undefined ? 1 : this.alpha;
    if (al <= 0) return;
    ctx.fillStyle = "rgba(28,20,32," + (0.25 * al) + ")";
    ctx.fillRect(sx - hw, sy - 1, hw * 2, 2);
    TB.spr(ctx, key, sx, sy, { flip: this.flip && (this.state === "walk" || this.stands) && !this.back, alpha: al < 1 ? al : undefined });
    if (this.emote) TB.spr(ctx, "items/" + this.emote, sx + (this.emote === "bubble_zzz" ? 6 : 0), sy - (f ? f.h : 14) - 2 + Math.round(Math.sin(this.t * 6)), { alpha: TB.clamp(this.emoteT * 4, 0, 1) });
  };
  TB.Cat = Cat;

  // ---------------------------------------------------------------- the trail the pack follows
  // A point for every pixel or so the player has walked, newest first. 280 of them: three friends the size
  // of a mastiff, François on his walk and a cat at the back need about 190 pixels of it between them.
  var trail = [], TRAIL_MAX = 280;
  TB.trailReset = function (x, y) { trail.length = 0; for (var i = 0; i < 80; i++) trail.push({ x: x, y: y }); };
  TB.trailPush = function (x, y) {
    var last = trail[0];
    if (!last || TB.dist(last.x, last.y, x, y) >= 1) {
      trail.unshift({ x: x, y: y });
      if (trail.length > TRAIL_MAX) trail.pop();
    }
  };
  // Where somebody who is not a tibbie should be heading this frame when walking with the player (the
  // friends and the cats; the tibbies' own MODES.follow keeps the same rules): the point a.followGap
  // pixels back along the trail, and how fast, as { x, y, speed }. null: stay as you are (close enough,
  // or the player has stopped and you are nearly there). false: it was left far behind and has just been
  // put back on the trail, out of sight.
  function trailGoal(a) {
    var pl = TB.player, gap = a.followGap || 18;
    if (!pl) return null;
    var p = TB.trailPoint(gap);
    if (TB.dist(a.x, a.y, pl.x, pl.y) > Math.max(150, gap + 60)) { a.x = p.x; a.y = p.y; return false; }
    var td = TB.dist(a.x, a.y, p.x, p.y);
    if (td <= 3 || !(pl.moving || td > 14)) return null;
    // no trail to speak of yet (you have only just arrived, or turned on the spot): beside you is near enough,
    // and somebody the size of a mastiff does not come and stand on top of you
    var room = (a.trailHalf || 7.5) + 7.5;
    if (!pl.moving && TB.dist(p.x, p.y, pl.x, pl.y) < room && TB.dist(a.x, a.y, pl.x, pl.y) <= room + 4) return null;
    var sp = pl.speedNow ? Math.max(pl.speedNow, 30) : 40;   // your pace, and half as fast again to make up ground
    return { x: p.x, y: p.y, speed: td > 30 ? sp * 1.5 : sp };
  }
  // has it left the screen (by more than mx to either side or above, my below)?
  function outOfSight(a, mx, my) {
    var p = TB.play, v = TB.view;
    if (!p || !p.cam || !v) return false;
    return a.x < p.cam.x - mx || a.x > p.cam.x + v.w + mx || a.y < p.cam.y - 4 || a.y > p.cam.y + v.h + my;
  }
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

  // Is there room to settle at (x, y), clear of everybody else? Somebody on the way somewhere counts at the place they
  // are going to. (Two asleep on one spot cannot be told apart, or tapped apart. The player does not count.)
  TB.roomAt = function (x, y, self) {
    var list = TB.actors || [];
    for (var i = 0; i < list.length; i++) {
      var a = list[i], ax = a.x, ay = a.y;
      if (a === self || a === TB.player || a.hidden || a.mode === "follow") continue;
      if (a.path && a.path.length) {
        var e = a.exact || null, n = a.path[a.path.length - 1];
        ax = e ? e.x : n.tx * T + 8; ay = e ? e.y : n.ty * T + 11;
      }
      if (Math.abs(ax - x) < 11 + (a.tapW || 10) && Math.abs(ay - y) < 14) return false;
    }
    return true;
  };
  // the nearest free tile to (tx, ty) with room to settle on it, or null
  TB.roomNear = function (tx, ty, self, maxR) {
    for (var r = 0; r <= (maxR || 5); r++) for (var dy = -r; dy <= r; dy++) for (var dx = -r; dx <= r; dx++) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
      if (!TB.world.blocked(tx + dx, ty + dy) && TB.roomAt((tx + dx) * T + 8, (ty + dy) * T + 11, self)) return { tx: tx + dx, ty: ty + dy };
    }
    return null;
  };

  // draw a dog's portrait (32x32) at x,y top-left. mood: neutral, happy, blep, tilt, sleepy, worried
  // mood: neutral, happy, blep, tilt, sleepy, worried, proud, bark; age "pup" or "elder" swaps in that face when calm
  // face: which kind of face (TB.faceStyle(dog)); a pup has the round one whatever is asked
  TB.drawPortrait = function (ctx, coat, markings, x, y, mood, age, face) {
    var style = age === "pup" ? "chibi" : face || (markings && markings.face) || "silky", key = "faces/" + style + "_" + (mood || "neutral");
    if (age === "elder" && (!mood || mood === "neutral") && TB.has("faces/" + style + "_elder")) key = "faces/" + style + "_elder";
    if (!TB.has(key)) key = "faces/" + style + "_neutral";
    if (!TB.has(key)) key = "faces/silky_neutral";
    if (!TB.has(key)) {
      // fall back to the sitting sprite
      TB.spr(ctx, "tibbie/sit_down", x + 16, y + 28, { img: TB.coatImage(coat, markings) });
      return;
    }
    TB.spr(ctx, key, x, y, { tl: true, img: TB.faceImage(coat, markings, age === "elder" && style !== "francois") });
  };

  // A small face (16 by 16, top-left at x,y) for a list: the head of their small sprite, or failing that the
  // 32 by 32 portrait at half size. id: a tibbie, François, a friend or a cat. Made once each and
  // kept. Returns false, having drawn nothing, for somebody with no portrait.
  var FACES = {};
  TB.drawFace = function (ctx, id, x, y) {
    var c = FACES[id];
    if (c === undefined) {
      c = null;
      var def = TB.game && TB.game.dogDef ? TB.game.dogDef(id) : null, key = def && def.friend ? TB.friendSpr(id, "portrait") : null;
      // first choice: the head of their own small sitting sprite, pixel for pixel, so it is as crisp as the rest
      var small = !def ? null : def.friend ? ["sit_0", "sit", "look"].map(function (f) { return TB.friendSpr(id, f); }).filter(function (k) { return k && TB.has(k); })[0] : "tibbie/" + (def.age === "pup" ? "pup_sit" : "sit_down");
      if (small && TB.has(small)) {
        var sf = TB.frame(small), sc = document.createElement("canvas"), sx, sy, top = -1, lo = 99, hi = -1;
        sc.width = sf.w; sc.height = sf.h;
        var sg = sc.getContext("2d");
        TB.spr(sg, small, 0, 0, { tl: true, img: def.friend ? undefined : TB.coatImage(def.coat, def.markings) });
        var px = sg.getImageData(0, 0, sf.w, sf.h).data;
        for (sy = 0; sy < sf.h && (top < 0 || sy < top + 6); sy++) for (sx = 0; sx < sf.w; sx++) if (px[(sy * sf.w + sx) * 4 + 3] > 0) { if (top < 0) top = sy; if (sx < lo) lo = sx; if (sx > hi) hi = sx; }
        if (top >= 0) {
          c = document.createElement("canvas"); c.width = c.height = 16;
          c.getContext("2d").drawImage(sc, Math.max(0, Math.min(sf.w - 16, Math.round((lo + hi + 1) / 2) - 8)), Math.max(0, Math.min(sf.h - 16, top - 1)), 16, 16, 0, 0, 16, 16);
        }
      }
      if (!c && def && (key ? TB.has(key) : !def.friend && TB.has("faces/silky_neutral"))) {
        var big = document.createElement("canvas"), bc;
        big.width = big.height = 32; bc = big.getContext("2d");
        if (key) TB.spr(bc, key, 0, 0, { tl: true });
        else TB.drawPortrait(bc, def.coat, def.markings, 0, 0, "neutral", id === "francois" ? null : def.age, TB.faceStyle(def));
        c = document.createElement("canvas"); c.width = c.height = 16;
        var cc = c.getContext("2d");
        cc.imageSmoothingEnabled = true; cc.imageSmoothingQuality = "high";
        cc.drawImage(big, 0, 0, 32, 32, 0, 0, 16, 16);
      }
      FACES[id] = c;
    }
    if (!c) return false;
    ctx.drawImage(c, Math.round(x), Math.round(y));
    return true;
  };

  TB.whoDog = function (dog, mood) {
    return {
      name: dog.name, voice: dog.voice,
      portrait: function (ctx, x, y) { TB.drawPortrait(ctx, dog.coat, dog.markings, x, y, mood, dog.id === "francois" ? null : dog.age, TB.faceStyle(dog)); },
    };
  };
  TB.whoCat = function (c) {
    return { name: c.name, voice: c.voice, portrait: function (ctx, x, y) { TB.spr(ctx, TB.friendSpr(c.id || "calpurnia", "portrait"), x, y, { tl: true }); } };
  };
  TB.whoFriend = function (f) {
    return {
      name: f.name, voice: f.voice,
      portrait: function (ctx, x, y) { TB.spr(ctx, TB.friendSpr(f.key || f.id, "portrait"), x, y, { tl: true }); },
    };
  };
  // the first row of a sprite with anything drawn on it (a child stands low in the same frame as the grown-ups)
  var TOPS = {};
  function personTop(key, f) {
    if (TOPS[key] !== undefined) return TOPS[key];
    var c = document.createElement("canvas"), g, d, y, x, top = 0;
    c.width = f.w; c.height = f.h; g = c.getContext("2d");
    TB.spr(g, key, 0, 0, { tl: true });
    try { d = g.getImageData(0, 0, f.w, f.h).data; scan: for (y = 0; y < f.h; y++) for (x = 0; x < f.w; x++) if (d[(y * f.w + x) * 4 + 3]) { top = y; break scan; } } catch (e) { top = 0; }
    return (TOPS[key] = top);
  }
  TB.whoPerson = function (p) {
    return {
      name: p.name, voice: p.voice || 0.6,
      // A seated one (the old monk, 24x25) fits the 32x32 box whole. A standing grown-up is taller than the
      // box: head and shoulders, then, with the top of the head just under the frame and the rest cut off.
      portrait: function (ctx, x, y) {
        var key = "chars/" + p.key + "_0", f = TB.frame(key), top = f ? personTop(key, f) : 0, tall = f ? f.h - top : 0;
        if (tall <= 29) { TB.spr(ctx, key, x + 16, y + 29); return; }
        ctx.save(); ctx.beginPath(); ctx.rect(x, y, 32, 32); ctx.clip();
        TB.spr(ctx, key, x + 16, y + 2 - top + f.ay);
        ctx.restore();
      },
    };
  };
})();
