/* Little Lions: the chase game with Booda. He trots off along the lake with his soft ball, stops, looks back and
 * wags, and a catch is always the player walking up and touching him. A round is one catch and lives in memory only:
 * leave, sleep, or put the game away, and he is simply back at his place. (It keeps its own time and has nothing to
 * do with the music.) Also here: the polite distance he keeps from a cat who comes by his place. */
(function () {
  "use strict";
  var TB = window.TB, T = 16;
  // speed: pixels a second (you walk at 66). wait: seconds he stands at a stop, one more for each ten the round has
  // lasted. comeOver: when he walks over to you instead. A Story game has easier ones (core.js, TB.mode.EASE.booda)
  // He is off first, at twice the speed: until he has stopped once nobody can catch him, or the game would be over
  // before it began (you are standing right beside him when you ask)
  function tune() { return TB.mode.pick("booda", { speed: 58, wait: 1.5, comeOver: 40, tease: true }); }
  var TOUCH = 15, DASH = 2, NEAR = 170, FAR = 300;   // how near is touching him, how far from you he will run at most, and how far off you may go before the game is over (pixels)
  // where he runs to, all of it along the near shore. (Whatever is built on, or cannot be walked to, is left out)
  var SHORE = [[36, 56], [39, 56], [43, 51], [44, 56], [49, 51], [51, 54], [54, 56], [57, 54], [58, 56], [61, 55]];
  // where he goes to sit when a cat comes by
  var ASIDE = [[54, 56], [51, 54], [57, 54], [47, 55]];
  // where the ball is, in each picture of him: its top left corner. (From behind it cannot be seen)
  var MOUTH = { sit_0: [10, 13], sit_1: [10, 14], wag_0: [10, 13], wag_1: [10, 14], look: [4, 13], walk_0: [10, 13], walk_1: [10, 14], walkside_0: [32, 10], walkside_1: [32, 11] };
  var TOY = "friends/booda_toy";
  var chase = (TB.chase = { tune: tune, SHORE: SHORE });
  var R = null, away = null, near = 0, clear = 0;   // the round; his few steps out of a cat's way; how often to look for cats; how long since one was about

  function him() { return TB.play.friends && TB.play.friends.booda; }
  function says(k, or) { var L = ((TB.data.script || {}).friends || {}).booda || {}; return L[k] || or; }
  function path(a, tx, ty) { return TB.world.findPath(Math.floor(a.x / T), Math.floor((a.y - 2) / T), tx, ty, { ignoreLock: true, limit: 9000 }); }
  chase.round = function () { return R; };
  chase.enter = function () { R = null; near = 0; clear = 0; };

  // may it be offered? He is at his place, awake, and nothing else is going on
  chase.ready = function () {
    var a = him(), p = TB.play;
    return !!a && !R && !a.mode && !a.away && !a.asleep() && !p.fright && !p.cutscene && !p.gathering;
  };
  chase.start = function () {
    var a = him();
    if (!chase.ready()) return false;
    TB.play.leavePost("booda");
    a.y -= 2; a.mode = "chase";
    return begin(a);
  };
  function begin(a) {
    a.wagT = 0;
    R = { t: 0, wait: 0, to: null, path: null, i: 0, off: false, over: false, teased: false, reach: a.reach };
    a.reach = 20;   // (a tap on him walks you right up to his side)
    if (!run(a, 80) && !run(a, 40)) { home(a); return false; }
    a.running = true;
    TB.sfx("bark", { pitch: a.voice });
    return true;
  }
  // over, however it ended: back to his place, unless somebody has already put him elsewhere
  function done(a) { if (a && R) a.reach = R.reach; R = null; }
  function home(a) {
    done(a);
    if (a.mode === "chase" || a.mode === "aside") a.goHome(function () { TB.play.sendHome("booda"); });
  }
  chase.stop = function () { var a = him(); if (R && a) home(a); };

  // the next stop: at least `least` pixels from where he is, not too far, and rather away from you than towards you
  function run(a, least) {
    var pl = TB.player, from = TB.dist(a.x, a.y, pl.x, pl.y), best = null, top = -1e9;
    SHORE.forEach(function (c) {
      var x = c[0] * T + 8, y = c[1] * T + 11, d = TB.dist(a.x, a.y, x, y), s;
      if (d < least || d > 190 || TB.dist(pl.x, pl.y, x, y) > NEAR || TB.world.blocked(c[0], c[1])) return;
      s = Math.min(TB.dist(pl.x, pl.y, x, y), 130) - from * 0.2 + Math.random() * 50;
      if (s > top) { s = { c: c, s: s, p: path(a, c[0], c[1]) }; if (s.p && s.p.length) { best = s; top = s.s; } }
    });
    if (!best) return false;
    R.path = best.p; R.i = 0; R.to = best.c;
    return true;
  }
  // over to you, to sit one step away. The last step is always yours
  function comeOver(a) {
    var pl = TB.player, px = Math.floor(pl.x / T), py = Math.floor((pl.y - 3) / T), best = null, bd = 1e9;
    [[2, 0], [-2, 0], [2, 1], [-2, 1], [2, -1], [-2, -1], [0, 2], [0, -2]].forEach(function (o) {
      var tx = px + o[0], ty = py + o[1], d = TB.dist(a.x, a.y, tx * T + 8, ty * T + 11);
      if (d < bd && !TB.world.blocked(tx, ty)) { bd = d; best = [tx, ty]; }
    });
    R.over = true;
    if (best && TB.dist(a.x, a.y, pl.x, pl.y) < 38) best = null;   // (he is as good as there)
    R.path = best ? path(a, best[0], best[1]) : null; R.i = 0; R.to = best;
    if (!R.path || !R.path.length) R.path = null;
  }
  function halt(a) {
    var pl = TB.player;
    R.path = null; R.wait = tune().wait + Math.floor(R.t / 10);
    a.walkT = 0; a.running = false; a.dir = "down"; a.left = pl.x < a.x;
    R.off = true;
    // (only once he is really beside you: you may have walked on meanwhile)
    if (R.over && !R.told && TB.dist(a.x, a.y, pl.x, pl.y) < 64) { R.told = true; TB.toast("Booda: " + says("chase_over", ["I came to you this time."])[0], "ui/i_paw", 5); }
  }

  // (called by TB.Friend.update while he is playing, or keeping his distance)
  chase.step = function (a, dt) {
    var pl = TB.player, n, d, cfg;
    if (a.mode === "aside") { aside(a, dt); return; }
    if (!R) { a.goHome(function () { TB.play.sendHome("booda"); }); return; }
    if (TB.ui.busy()) return;   // (nothing moves on while you read)
    if (R.caught) { home(a); return; }     // (caught, and all that was said about it is over)
    d = TB.dist(a.x, a.y, pl.x, pl.y);
    // Touched. It has to be you who moved: he may trot right past you, and that is no catch
    if (R.off && pl.moving && d < TOUCH) { caught(a); return; }
    if (d > FAR) { TB.toast("Booda has gone back to his place by the lake.", "ui/i_paw", 4); home(a); return; }
    cfg = tune(); R.t += dt;
    if (R.path) {
      n = R.path[R.i];
      if (!n) halt(a);
      else if (a.stride(n.tx * T + 8, n.ty * T + 11, cfg.speed * (R.off ? 1 : DASH) * dt, false)) R.i++;
      return;
    }
    a.wagT = Math.max(a.wagT, 0.1);
    if (R.over) { R.wait -= dt; if (d > 64 && R.wait <= 0) { comeOver(a); R.wait = 1; } return; }   // (you walked off: he comes after you)
    if (R.t >= cfg.comeOver) { comeOver(a); if (!R.path) halt(a); return; }
    R.wait -= dt;
    if (R.wait > 0) return;
    if (cfg.tease && !R.teased && d < 70) { R.teased = true; TB.toast("Booda: " + says("chase_slow", ["Too slow! I say that with love."])[0], "ui/i_paw", 3); }
    a.wagT = 0;
    if (!run(a, 40)) halt(a);
  };
  // tapped, or spoken to, with you right beside him: that is a paw on his side
  chase.touch = function (a) { if (R && R.off && !R.caught && a.mode === "chase") caught(a); };

  function caught(a) {
    var st = TB.state, fl = st.flags, first = fl.booda_play !== st.day, wish = TB.game.friendStage("booda") === 1, n = 0, pl = TB.player;
    R.caught = true;
    pl.auto = null; pl.path = null;
    a.walkT = 0; a.dir = "down"; a.greet();
    TB.sfx("heart");
    st.stats.chases = (st.stats.chases || 0) + 1;
    if (wish) n = fl.booda_n = Math.min(3, (fl.booda_n || 0) + 1);
    if (first) { fl.booda_play = st.day; TB.game.earn(2, false, a.x, a.y - 18); }
    TB.store.write();
    // (the third time there is something he would like to say, so he does not ask for another game)
    TB.say(wish && n >= 3 ? ["(You caught Booda 3 times! Talk to him.)"] : says("chase_got", ["You got me. Well done. Again?"]), { who: wish && n >= 3 ? null : TB.whoFriend(a), onDone: function () {
      if (first) TB.game.warmBooda();
      if (!R || a.mode !== "chase") return;
      if (wish && n >= 3) { home(a); return; }
      TB.confirm(wish ? "Play again?  (" + n + " / 3)" : "Play again?", "Yes", "Not now", function (yes) {
        if (!R || a.mode !== "chase") return;
        done(a);
        if (yes) begin(a); else home(a);
      });
    } });
  }

  // ---- the polite distance: only at his own place, and only for a cat of the valley going about its own day. Never
  // for you, whoever you are, and never for a cat who is out walking with you
  function catBy(x, y) {
    var cats = TB.play.cats || {};
    return Object.keys(cats).some(function (id) {
      var c = cats[id];
      return !c.hidden && !c.held && c.mode !== "follow" && TB.state.followers.indexOf(id) < 0 && TB.dist(c.x, c.y, x, y) < 2.5 * T;
    });
  }
  function aside(a, dt) {
    var n = away.path[away.i];
    if (n) { if (a.stride(n.tx * T + 8, n.ty * T + 11, 40 * dt, false)) away.i++; return; }
    clear = catBy(a.post.x, a.post.y) ? 0 : clear + dt;
    if (clear > 6) home(a);
  }
  chase.tick = function (dt) {
    var a = him(), p = TB.play, i, c, w;
    if (!a) return;
    if (R && a.mode !== "chase") done(a);   // asked along, or put somewhere by the story
    if ((R || a.mode === "aside") && (p.fright || p.cutscene || p.gathering || p.fadeDir > 0)) { home(a); return; }
    near -= dt;
    if (near > 0) return;
    near = 0.5;
    if (a.mode || a.away || a.asleep() || p.fright || p.cutscene || p.gathering || (TB.ui.busy && TB.ui.busy()) || !catBy(a.post.x, a.post.y)) return;
    for (i = 0; i < ASIDE.length; i++) {
      c = ASIDE[i];
      if (TB.world.blocked(c[0], c[1]) || catBy(c[0] * T + 8, c[1] * T + 11)) continue;
      TB.play.leavePost("booda");
      w = path(a, c[0], c[1]);
      if (w && w.length) { a.y -= 2; a.mode = "aside"; away = { path: w, i: 0 }; clear = 0; return; }
      TB.play.sendHome("booda");
    }
  };

  // ---- drawn with him (TB.Friend.draw). The small ring under him when he has stopped, and the ball in his mouth
  chase.under = function (ctx, a, sx, sy) {
    var k;
    if (!R || a.mode !== "chase" || R.path || R.caught) return;
    k = Math.floor(a.t * 3) % 2;
    [[-17, 0], [-13, 3], [-6, 5], [3, 5], [10, 3], [14, 0]].forEach(function (p, i) { ctx.fillStyle = i % 2 === k ? "rgba(248,216,96,0.9)" : "rgba(255,244,220,0.85)"; ctx.fillRect(sx + p[0], sy + p[1], 3, 1); });
  };
  chase.carry = function (ctx, a, key, sx, sy) {
    var f = TB.frame(key), m = f && a.mode === "chase" && MOUTH[key.slice(key.indexOf("booda_") + 6)];
    if (m && TB.has(TOY)) TB.spr(ctx, TOY, sx - f.ax + (a.flip ? f.w - m[0] - 10 : m[0]), sy - f.ay + m[1], { tl: true });
  };
})();
