/* Little Lions: walks along the wall. Friends who are at home now and then go up to the lookouts' wall, stroll along
 * it behind whoever is on watch, sit a while and look out, and go home. Fluff and Mochi go most, the cats sometimes
 * (after dark too), the others once in a while. Only friends who have joined, never one who is walking with you. */
(function () {
  "use strict";
  var TB = window.TB, T = 16, ROW = 22, LANE = ROW * T + 1, SIT = ROW * T + 11, WEST = 33, EAST = 63, GATE = 48 * T + 8;
  // how often each goes, next to the others
  var KEEN = { fluff: 4, mochi: 4, calpurnia: 1.6, kiko: 1.6, leo: 1.2, sprinkles: 1.2, hana: 1.2, sam: 1, booda: 0.6, gonpo: 0.3, braxton: 0.3 };
  var MOST = 3, wait = 0;
  var wall = (TB.wall = { KEEN: KEEN });
  function between(a, b) { return a + Math.random() * (b - a); }
  function half(a) { return a.cat || a.small ? 7 : a.mid ? 12 : 17; }
  function out() { return Object.keys(KEEN).map(function (id) { return TB.play.animal(id); }).filter(function (a) { return a && a.outing; }); }
  wall.out = out;
  wall.enter = function () { wait = between(12, 30); };

  // is this one at home, awake and free to go?
  function free(id) {
    var a = TB.play.animal(id), g = TB.game, h = TB.time.hour();
    if (!a || !g.friendIn(id === "sprinkles" ? "leo" : id) || a.outing || a.hidden || a.held || a.keepOut || a.stick || a.emoteT > 0) return false;
    if (TB.state.followers.indexOf(id) >= 0 || a.asleep()) return false;
    if (id === "booda" && out().some(function (o) { return o.cat; })) return false;   // (he lets the cats have it to themselves. Once up, he stays)
    if (a.cat) return a.mode === null && a.state === "sit" && !a.homing && !(a.petT > 0) && !a.fleeing && !a.napping() && (id !== "sprinkles" || a.where === "home");
    return !a.mode && !a.away && !!a.post && h >= 6.5 && h < 20;
  }
  // up they go. True if there is a way
  wall.go = function (id) {
    var a = TB.play.animal(id), path;
    if (!free(id)) return false;
    path = TB.world.findPath(Math.floor(a.x / T), Math.floor((a.y - 2) / T), 48, ROW, { ignoreLock: true, limit: 9000 });
    if (!path || !path.length) return false;
    a.outing = { legs: 3 + TB.randInt(4), rest: 0, path: path, i: 0, to: null, up: false, side: Math.random() < 0.5 ? -1 : 1 };
    if (a.cat) a.walk(path, { x: GATE, y: LANE }, 34, function () { arrived(a); });
    else { TB.play.leavePost(id); a.y -= 2; a.mode = "errand"; }
    return true;
  };

  // nobody sits at x on the wall's edge, or is about to
  function clear(a, x) {
    return TB.actors.every(function (o) {
      if (o === a || o.hidden || o === TB.player) return true;
      var to = o.outing && o.outing.to, post = o.mode === "post" && o.post, at = to ? to.x : post ? post.tx * T + 8 : o.x, y = to ? to.y : post ? SIT : o.y;
      return y < SIT - 4 || y > SIT + 12 || Math.abs(at - x) >= half(a) + (o.friend || o.cat ? half(o) : 7);
    });
  }
  // a place to sit where nobody else is, and not in front of the gate or beside François
  function place(a, side) {
    var tries, x;
    for (tries = 0; tries < 30; tries++) {
      x = (side < 0 ? between(WEST, 43) : between(53, EAST)) * T + 8;
      if (clear(a, x)) return { x: Math.round(x), y: SIT, sit: true };
    }
    return { x: Math.round((side < 0 ? between(WEST, 43) : between(53, EAST)) * T + 8), y: LANE, sit: false };   // a full wall: only strolling
  }
  function walkTo(a, x, y, then) {
    if (a.cat) a.walk([], { x: x, y: y }, 26, then);
    else { a.outing.at = { x: x, y: y }; a.outing.then = then; }
  }
  // along the lane at the back, and then forward to the edge
  function next(a) {
    var e = a.outing, p;
    e.up = true;
    if (e.legs-- <= 0) { e.to = null; walkTo(a, a.x, LANE, function () { walkTo(a, GATE, LANE, function () { home(a); }); }); return; }
    p = e.to = place(a, e.side);
    if (Math.random() < 0.45) e.side = -e.side;
    walkTo(a, a.x, LANE, function () { walkTo(a, p.x, LANE, function () { p.sit ? walkTo(a, p.x, p.y, function () { arrived(a); }) : next(a); }); });
  }
  function arrived(a) {
    var e = a.outing;
    if (!e) return;
    if (!e.to) { next(a); return; }   // (just up the stair)
    e.rest = between(5, 13);
    if (a.cat) { a.stateT = 99; a.dir = "down"; } else a.dir = "down";
    if (Math.random() < 0.3) a.say("bubble_heart", 1.8);
  }
  function home(a) {
    var id = a.id, s, done = function () { TB.play.sendHome(id); };
    a.outing = null;
    if (!a.cat) { a.goHome(done); return; }
    s = TB.play.catHome(id);
    a.goHome(s.x, s.y, done);
  }
  // (called by TB.Friend.update while one of the dogs is on the way)
  wall.step = function (a, dt) {
    var e = a.outing, n, f;
    if (a.spinT > 0 || e.rest > 0) return;
    if (!e.up && !e.at) {
      n = e.path[e.i];
      if (n) { if (a.stride(n.tx * T + 8, n.ty * T + 11, a.speed * dt, false)) e.i++; }
      else if (a.stride(GATE, LANE, a.speed * dt, false)) arrived(a);
      return;
    }
    if (e.at && a.stride(e.at.x, e.at.y, (e.up ? 30 : a.speed) * dt, false)) { f = e.then; e.at = null; e.then = null; if (f) f(); }
  };
  wall.tick = function (dt) {
    var i, sum = 0, ids, r;
    out().forEach(function (a) {
      var e = a.outing;
      // asked along, or put somewhere by the story: the walk is over
      if (a.mode === "follow" || (a.cat ? a.pinned || a.held || a.homing || a.goal >= 0 || a.state === "sleep" : a.mode !== "errand")) { a.outing = null; return; }
      if (!(e.rest > 0)) return;
      e.rest -= dt;
      if (!clear(a, a.x)) e.rest = 0;   // whoever has the watch here is coming back to it
      if (a.cat) a.stateT = 99;
      if (e.rest <= 0) { e.rest = 0; next(a); }
    });
    if (TB.play.cutscene || TB.play.gathering || TB.play.fright) return;
    wait -= dt;
    if (wait > 0) return;
    wait = between(40, 90);
    if (out().length >= MOST) return;
    ids = Object.keys(KEEN).filter(free);
    ids.forEach(function (id) { sum += KEEN[id]; });
    // (with few of them about, the wall is quiet more often)
    r = Math.random() * Math.max(sum, 6);
    for (i = 0; i < ids.length; i++) { r -= KEEN[ids[i]]; if (r < 0) { wall.go(ids[i]); return; } }
  };
})();
