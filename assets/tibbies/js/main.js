/* Little Lions: boot and main loop. */
(function () {
  "use strict";
  var TB = window.TB;
  var SHEETS = ["tibbie", "terrain", "nature", "structures", "items", "ui", "font", "chars", "friends", "cat", "delve", "delve2", "faces", "frenchie"];

  var canvas = document.getElementById("tb-canvas");
  var loading = document.getElementById("tb-loading");
  var base = (canvas.getAttribute("data-base") || "/assets/tibbies/") + "img/";
  var bust = canvas.getAttribute("data-v") || "";

  TB.initView(canvas);
  TB.initInput(canvas);
  testSaves();
  TB.store.load();

  // On this computer only (never on the live site), for trying things out:
  //   /tibbies/?testsave      a new save with plenty of everything, every animal still to be befriended, and the
  //                           whole valley open to walk in. Your own save is put aside first.
  //   /tibbies/?testsave=pack every tibbie home, plenty of things, and no cave gear, charms or moonstones at all
  //   /tibbies/?restoresave   your own save, put back
  // A test save only ever talks to the practice server: nothing from it reaches the real boards.
  function testSaves() {
    var loc = window.location || {}, host = loc.hostname, q = loc.search || "", KEY = "tibbies.save.v1", ASIDE = "tibbies.save.aside", D = TB.data;
    TB.localTest = host === "localhost" || host === "127.0.0.1";
    function practise() { try { if (TB.localTest && TB.net && (window.localStorage.getItem(KEY) || "").indexOf('"testOpen"') >= 0) TB.net.URL = ""; } catch (e) {} }
    if (!TB.localTest || !/[?&](testsave|restoresave)\b/.test(q)) { practise(); return; }
    try {
      var ls = window.localStorage, cur = ls.getItem(KEY), isTest = !!(cur && cur.indexOf('"testOpen"') >= 0);
      if (/[?&]restoresave\b/.test(q)) {
        var old = ls.getItem(ASIDE);
        if (old) { ls.setItem(KEY, old); ls.removeItem(ASIDE); }
      } else {
        if (cur && !isTest) ls.setItem(ls.getItem(ASIDE) ? ASIDE + ".later" : ASIDE, cur);   // (never over one already put aside)
        var pack = /[?&]testsave=pack\b/.test(q);
        var s = TB.store.fresh();
        s.started = true; s.name = "Tester"; s.day = 2; s.clock = 9 * 60; s.biscuits = 9999;
        s.flags = { intro: 1, runTip: 1, testOpen: 1 };
        // everything but what is made for somebody (so that you see it made), and the gardener's shears
        Object.keys(D.items).forEach(function (id) { if (!D.recipes[id] && id !== "garden_shears" && id !== "headphones") s.inv[id] = 99; });
        s.delve.pts = {}; s.delve.on = {};
        if (pack) {
          delete s.inv.moonstone;
          (D.roster || []).forEach(function (r, i) {
            s.pack[r.id] = { hearts: 1, joined: Date.now(), n: i + 1 };
            s.met[r.id] = { t: Date.now(), balloons: 0 };
            if (r.fact) s.facts.push(r.id);
          });
          s.flags.purse = (D.roster || []).length; s.flags.cavesTold = 1;
          s.delve.best = 5; s.delve.runs = 1;   // (Jampa was found on floor five)
        } else Object.keys(D.gear || {}).forEach(function (id) { s.delve.pts[id] = D.gearNeed(3); });
        if (!pack) s.delve.on = { charm: "charm_sun", collar: "collar_red", toy: "ball", wear: "coat" };
        ls.setItem(KEY, JSON.stringify(s));
      }
    } catch (e) { if (window.console) console.error("[tibbies] test save", e); }
    practise();
    // a reload carries on with the save instead of making it again
    if (window.history && window.history.replaceState) window.history.replaceState(null, "", loc.pathname);
  }

  var last = 0, acc = 0;
  function frame(dt) {
    var ctx = TB.view.ctx;
    if (TB.store.stale === true && TB.scene !== TB.title) gone();
    TB.ui.beginFrame();
    if (TB.scene) {
      if (TB.scene.update) TB.scene.update(dt);
      TB.ui.update(dt);
      ctx.imageSmoothingEnabled = false;
      if (TB.scene.draw) TB.scene.draw(ctx);
      TB.ui.draw(ctx);
    }
    TB.input.endFrame();
  }
  function loop(ts) {
    var dt = Math.min(0.05, (ts - last) / 1000 || 0.016);
    last = ts;
    try { frame(dt); } catch (e) {
      acc++;
      if (acc < 5) console.error("[tibbies] frame error", e);
    }
    window.requestAnimationFrame(loop);
  }

  // test hooks: the loop does not run in a hidden tab, so tests step it by hand
  TB.debug = {
    step: function (n, dt) { for (var i = 0; i < (n || 1); i++) frame(dt || 1 / 60); return TB.scene === TB.play ? "play" : TB.scene === TB.title ? "title" : "other"; },
    key: function (action) { TB.input.press(action); frame(1 / 60); },
    tap: function (x, y) { TB.input.taps.push({ x: x, y: y }); frame(1 / 60); },
    give: function (id, n) { TB.inv.add(id, n || 1); },
    warp: function (tx, ty) { TB.player.x = tx * 16 + 8; TB.player.y = ty * 16 + 11; TB.trailReset(TB.player.x, TB.player.y); TB.play.cam.x = TB.player.x - TB.view.w / 2; TB.play.cam.y = TB.player.y - TB.view.h / 2; },
    join: function (id) { var d = TB.play.dogs[id]; if (d && d.wild) { d.wild = false; d.hidden = false; TB.game.befriend(d); } },
    // befriend the dogs who are not tibbies (all of them, or one by id), skipping their quests
    // (every id in TB.data.friends works: "sprinkles" joins Leo, Calpurnia comes with Braxton)
    friends: function (id) {
      var D = TB.data, st = TB.state;
      (id ? [id] : D.friendIds || []).forEach(function (f) {
        var def = (D.friends || {})[f];
        if (!def) return;
        st.flags["friend_" + f] = st.flags["friend_" + f] || 1;
        if (def.want && def.want.returns) { st.flags[f + "_n"] = def.want.returns; st.flags[f + "_runs"] = st.delve.runs || 0; }
        if (def.want && def.want.chase) st.flags[f + "_n"] = def.want.chase;
        TB.game.friendJoin(f, true);
      });
      return TB.game.cavers();
    },
    // mark a big dream as shooed: "boss_balloon" | "boss_vacuum" | "boss_storm" | "boss_cone" (or without
    // the "boss_"); no argument marks all four. Returns st.delve.bosses.
    boss: function (kind) {
      var st = TB.state, d = st.delve, all = TB.data.bossKinds || ["boss_balloon", "boss_vacuum", "boss_storm", "boss_cone"];
      if (!d.bosses) d.bosses = {};
      if (kind && String(kind).indexOf("boss_") !== 0) kind = "boss_" + kind;
      (kind ? [kind] : all).forEach(function (k) { d.bosses[k] = (d.bosses[k] || 0) + 1; });
      TB.store.write();
      return d.bosses;
    },
    // where the lost brother has got to: 0 not seen, 1 and 2 slipped away, 3 following you, 4 home
    sprinkles: function (n) { TB.state.flags.sprinkles = n === undefined ? 0 : n; TB.store.write(); return TB.state.flags.sprinkles; },
    joinAll: function (n) { (TB.data.roster || []).slice(0, n || 99).forEach(function (r) { TB.debug.join(r.id); }); },
    hour: function (h) { TB.state.clock = h * 60; },
    // stand next to a dog, person or tile and face it
    near: function (who) {
      var t = typeof who === "string" ? (TB.play.dogs[who] || (TB.play.animal && TB.play.animal(who)) || TB.play.people.filter(function (p) { return p.id === who; })[0]) : who;   // (Calpurnia is not one of play.people)
      if (!t) return "no such target";
      var tx = Math.floor(t.x / 16), ty = Math.floor(t.y / 16), opts = [[0, 1], [0, -1], [1, 0], [-1, 0]];
      for (var i = 0; i < opts.length; i++) {
        var x = tx + opts[i][0], y = ty + opts[i][1];
        if (!TB.world.isSolid(x, y)) { TB.debug.warp(x, y); TB.player.dir = ["up", "down", "left", "right"][i]; frame(1 / 60); frame(1 / 60); return TB.play.target ? TB.play.target.label : "no target"; }
      }
      return "no free tile";
    },
    // describe what is on top of the UI stack
    ui: function () {
      var t = TB.ui.top();
      if (!t) return null;
      if (t.kind === "dialogue") { var c = t.cur(); return { kind: "dialogue", who: c.who && c.who.name, line: c.text, left: t.lines.length - t.i - 1 }; }   // (a line may be {text, who})
      if (t.kind === "menu") { var items = typeof t.cfg.items === "function" ? t.cfg.items() : t.cfg.items; return { kind: "menu", title: t.cfg.title, sel: t.sel, items: items.map(function (it) { return (it.disabled ? "(x) " : "") + it.label + (it.right ? " | " + it.right : ""); }) }; }
      return { kind: t.kind };
    },
    // read through dialogue until a menu or nothing is left; returns the lines seen
    skip: function (max) {
      var seen = [];
      for (var i = 0; i < (max || 60); i++) {
        var t = TB.ui.top();
        if (!t || t.kind !== "dialogue") { frame(1 / 60); t = TB.ui.top(); if (!t || t.kind !== "dialogue") break; }
        var c = t.cur(), said = (c.who ? c.who.name + ": " : "") + c.text;   // (a line may be {text, who})
        if (seen[seen.length - 1] !== said) seen.push(said);
        TB.input.press("confirm"); frame(1 / 60);
        var t2 = TB.ui.top();
        if (t2 === t && t2.i < t2.lines.length && t2.cur().text === c.text) { TB.input.press("confirm"); frame(1 / 60); }
        for (var k = 0; k < 4; k++) frame(1 / 60);
      }
      return seen;
    },
    // choose a menu item by (part of) its label
    pick: function (label) {
      var t = TB.ui.top();
      if (!t || t.kind !== "menu") return "no menu";
      var items = typeof t.cfg.items === "function" ? t.cfg.items() : t.cfg.items;
      for (var i = 0; i < items.length; i++) if (items[i].label.toLowerCase().indexOf(label.toLowerCase()) >= 0) { t.onBtn = false; t.sel = i; TB.input.press("confirm"); frame(1 / 60); frame(1 / 60); return items[i].label; }
      // the menu's big button (the team screen's Descend; "go down" still finds it)
      var b = t.cfg.button, bl = b ? String(typeof b.label === "function" ? b.label() : b.label) : "";
      if (b && (bl.toLowerCase().indexOf(label.toLowerCase()) >= 0 || /^go down/i.test(label))) { t.onBtn = true; TB.input.press("confirm"); frame(1 / 60); frame(1 / 60); return bl; }
      return "no item " + label;
    },
    talk: function (who) { var l = TB.debug.near(who); TB.input.press("confirm"); frame(1 / 60); frame(1 / 60); return l; },
    errors: [],
  };
  window.addEventListener("error", function (e) { TB.debug.errors.push(String(e.message) + " @" + (e.filename || "").split("/").pop() + ":" + e.lineno); });

  // A tab that was only hidden (another app on a phone, another tab on a laptop) never reloads, so
  // the valley scene never gets to pay the "while you were away" biscuits. Pay them on the way back.
  // The save made when the tab was hidden stamped lastSeen; the write below stamps it again, so the
  // same stretch of time is never paid twice.
  var hiddenAt = 0;
  function welcomeBack() {
    var st = TB.state, since = hiddenAt;
    hiddenAt = 0;
    if (TB.scene !== TB.play || !st || !st.started || !st.flags.intro || TB.play.cutscene) return;
    // a frame (and its autosave) that slipped in ahead of this event must not swallow the absence
    if (since && st.lastSeen > since) st.lastSeen = since;
    var away = TB.game.awayEarnings();
    if (!(away.earned > 0 && away.mins > 2)) return; // same threshold as the valley's own greeting
    st.biscuits += away.earned;
    var span = away.mins >= 90 ? Math.round(away.mins / 60) + " hours" : Math.max(1, Math.round(away.mins)) + " minutes";
    TB.toast("While you were away (" + span + "), the lookouts earned " + TB.biscuits(away.earned) + "." + (away.capped ? " Then they fell asleep." : ""), "ui/i_biscuit", 7);
    TB.store.write();
  }
  function leaving() { if (TB.scene === TB.play) TB.play.save(); else if (TB.delve && TB.delve.hold) TB.delve.hold(); }
  document.addEventListener("visibilitychange", function () {
    if (document.hidden) { leaving(); if (TB.scene === TB.play) hiddenAt = Date.now(); }
    else { TB.store.check(); welcomeBack(); }
  });
  window.addEventListener("pagehide", leaving);
  // Another tab has the valley now: this one stops, and saves nothing more over it
  window.addEventListener("storage", function () { TB.store.check(); });
  function gone() {
    TB.store.stale = "told"; TB.setScene(TB.title);
    TB.say(["The valley was opened in another tab, so this one has stopped.", "Continue picks up from there."]);
  }
  // a page brought back whole from the back/forward cache
  window.addEventListener("pageshow", function (e) { if (e && e.persisted) welcomeBack(); });

  TB.loadSheets(base, SHEETS, bust, function (p) {
    if (loading) loading.textContent = "Fetching the pack… " + Math.round(p * 100) + "%";
  }).then(function () {
    if (loading) loading.parentNode.removeChild(loading);
    if (TB.dressFriends) TB.dressFriends();
    if (TB.audio && TB.audio.init) TB.audio.init();
    TB.ready = true;
    TB.setScene(TB.title);
    window.requestAnimationFrame(loop);
  });
})();
