/* Little Lions: the others who play. Joining them, and one board for all of it: scores, biscuits, the guest book. */
(function () {
  "use strict";
  var TB = window.TB, ui = TB.ui, view = TB.view, input = TB.input, net = TB.net;
  var board = (TB.board = {});

  function narrate(t) { TB.say([].concat(t)); }

  // off the boards for good (from Settings)
  board.leave = function () {
    TB.confirm("Take this game's name, scores and note off the boards?", "Take them off", "Keep them", function (yes) {
      if (yes) net.leave(function (ok) { narrate(ok ? "Done. Nothing from this game is kept there any more." : "Nobody answered, so you are still on the boards. Try again in a while."); });
    });
  };

  // After a cave trip that went deeper, or a win at ping-pong: would they like it on the board? (Always under the tibbie's own name.)
  // (asked for: from the board's own button, so without the question first. cb(answer), when there is one)
  board.offer = function (cb) {
    var kind = net.want, st = TB.state;
    net.want = null;
    if (!cb && !net.due(kind)) { net.score(); return; }
    var title = kind === "floor" ? "Put floor " + st.delve.best + " on the score board?" : kind === "given" ? "Put your biscuits given on the score board?" : "Put your ping-pong wins on the score board?";
    function go(yes) {
      if (!yes) { if (kind === "pong") net.noPong = true; else if (kind === "given") net.noGiven = true; return; }
      function post() {
        net.approve(kind);
        net.score(function (r) {
          var n = r && r.ok && r.rank ? r.rank[kind] : 0;
          TB.toast(r && r.ok ? "On the score board" + (n ? ", at number " + n : "") + "." : net.trouble(r && r.why), "items/star", 4);
          if (cb) cb(r);
        });
      }
      if (net.on()) post(); else TB.say(["Other people who play here will see your tibbie, your name, " + net.myName() + ", and the score. Nothing else."], { onDone: function () { TB.confirm("Put it on the board?", "Yes", "Not now", function (y) { if (y) post(); }); } });
    }
    if (cb) go(true); else TB.confirm(title, "Yes", "Not now", go);
  };

  // what is shared, said before anything is
  function invite(then) {
    TB.say([
      "Other people play here too. You can join them, if you like.",
      "They would see your tibbie and your name, " + net.myName() + ". " + (TB.mode.story() ? "This is a Story game, so no scores go on the board." : "A score goes on the board only when you say so."),
      "In the Far Meadow there are set things to say, and barking. In the guest book you can write what you like.",
    ], { onDone: function () {
      TB.confirm("Join the others?", "Yes, join", "Not now", function (yes) {
        if (yes) { net.join(); net.tell(); then(); }
      });
    } });
  }

  // the lane north of the great hall (world.farGate): open to everybody from the first day
  board.door = function () { if (net.on()) board.toMeadow(); else invite(board.toMeadow); };

  board.toMeadow = function () {
    if (TB.scene === TB.play) TB.play.save();
    ui.clear();
    TB.setScene(TB.meadow);
  };

  // ---------------------------------------------------------------- the score board
  // One screen: three tabs, everybody in order, and your own standing along the bottom. Tap a name (or a cause)
  // and the bottom is about them. On the Biscuits tab, and only there, that is "Give to ...", with the amounts: everybody on any
  // of the boards is in that list, so biscuits can go to anybody.
  // The last tab is the guest book: one line each, in their own words.
  // Looking is open to all; nothing about you goes out until you post a score, give to another player or sign.
  var TABS = [{ id: "floors", kind: "floor", label: "Floors" }, { id: "pong", kind: "pong", label: "Ping-pong" }, { id: "given", kind: "given", label: "Biscuits" }, { id: "book", kind: "book", label: "Guest book" }], BOOK = 3;
  var MEDAL = [["#f2c040", "#fff0a8", "#9a6414"], ["#c9d0dc", "#ffffff", "#6d7688"], ["#d08a52", "#f2bd8c", "#84492a"]];
  function medal(ctx, i, x, y) {   // 13 x 13
    var c = MEDAL[i];
    ctx.fillStyle = TB.COL.ink; ctx.fillRect(x + 4, y, 5, 13); ctx.fillRect(x, y + 4, 13, 5); ctx.fillRect(x + 2, y + 1, 9, 11); ctx.fillRect(x + 1, y + 2, 11, 9);
    ctx.fillStyle = c[0]; ctx.fillRect(x + 4, y + 1, 5, 11); ctx.fillRect(x + 1, y + 4, 11, 5); ctx.fillRect(x + 2, y + 2, 9, 9);
    ctx.fillStyle = c[1]; ctx.fillRect(x + 4, y + 1, 4, 1); ctx.fillRect(x + 2, y + 2, 2, 1); ctx.fillRect(x + 1, y + 4, 1, 3);
    TB.text(ctx, String(i + 1), x + 7, y + 3, { align: "center", color: c[2] });
  }
  var FR_DOG = function () { return { coat: TB.FRANCOIS.coat, markings: TB.FRANCOIS.markings }; };

  board.show = function (tab) {
    var data = null, why = null, mine = "", m, busy = false, st = TB.state, page = 2, story = TB.mode.story(st);
    TABS.forEach(function (t, i) { if (t.id === tab || i === tab) page = i; });
    if (tab === undefined) page = 0;
    function take(r) { if (r && r.ok && (r.board || r.floors)) { data = net.board(r.board || r); why = null; build(); return true; } return false; }
    function fetchIt() { net.call("/board", null, function (r) { if (!take(r)) why = r.why; }); }

    // the rows of a tab: { key, id | cause, me, n, l, v (undefined: not known yet), r }
    var lists = [[], [], [], []];
    function myRow(v) { return { key: "me", me: true, n: net.myName(), l: TB.look.of(st), v: v }; }
    function build() {
      TABS.forEach(function (t, p) {
        var got = data ? data[t.id] : [], seen = {}, out = [], own = null;
        if (p === BOOK) { lists[p] = got.map(function (e) { var me = !!mine && e.id === mine; return { key: me ? "me" : e.id, me: me, n: e.n, l: e.l, w: net.noteOf(e.w) }; }); return; }
        got.forEach(function (e) {
          if (e.cause !== undefined) return;
          var me = !!mine && e.id === mine;
          seen[e.id] = 1;
          e = { key: me ? "me" : e.id, id: e.id, me: me, n: e.n, l: e.l, v: e.v, r: e.r };
          if (me) own = e;
          out.push(e);
        });
        if (t.id === "given") {
          var here = {}, extra = net.unsent();
          got.forEach(function (e) { if (e.cause !== undefined) here[e.cause] = e.v; });
          net.CAUSES.forEach(function (c, i) { if (c) out.push({ key: "c" + i, cause: i, v: data ? (here[i] || 0) + ((st.owed || [])[i] || 0) : undefined }); });
          // everybody else on the boards can be given to as well
          if (data) data.floors.concat(data.pong).forEach(function (e) { if (seen[e.id] || (mine && e.id === mine)) return; seen[e.id] = 1; out.push({ key: e.id, id: e.id, n: e.n, l: e.l, v: 0 }); });
          if (own) own.v += extra; else if (!story) out.push(own = myRow(net.mine("given")));
          out.forEach(function (e, i) { e.i = i; });
          out.sort(function (a, b) { return (b.v || 0) - (a.v || 0) || a.i - b.i; });
        }
        lists[p] = out;
      });
    }
    function list() { return lists[page]; }
    function find(key) { var L = list(); for (var i = 0; i < L.length; i++) if (L[i].key === key) return i; return -1; }
    function name(e) { return e.cause !== undefined ? net.CAUSES[e.cause] : net.nameOf(e.n); }
    function chosen() { var i = m.sel === null || page === BOOK ? -1 : find(m.sel); return i < 0 ? null : list()[i]; }
    function pickRow(key) { m.sel = m.sel === key ? null : key; m.chip = -1; TB.sfx(m.sel ? "select" : "move"); }

    // ---- giving
    var SUMS = [10, 50, 250];
    function giving() { return page === 2 && !story; }
    function most() { return Math.min(st.biscuits, 10000); }
    function give(e, n) {
      if (busy || !e || !giving()) return;
      if (n < 1 || st.biscuits < n) { TB.sfx("nope"); return; }
      function done(r) { busy = false; take(r); build(); }
      function spent() { TB.game.gave(n); sparkle(e.key); }
      if (e.me) { st.given = Math.min(TB.game.OFFER_MAX, (st.given || 0) + n); spent(); if (net.want === null) net.want = "given"; build(); return; }
      if (e.cause !== undefined) {
        if (!Array.isArray(st.owed)) st.owed = [];
        st.owed[e.cause] = (st.owed[e.cause] || 0) + n; spent(); build();
        net.tell(function (r) { if (r) take(r); });
        return;
      }
      if (!net.on()) { invite(function () { give(e, n); }); return; }
      busy = true;
      net.give(e.id, n, function (r) {
        if (r.ok && TB.state === st && st.biscuits >= n) spent();
        else if (!r.ok) { TB.toast((r.why ? net.trouble(r.why) + " " : "") + "Your biscuits are still yours.", "ui/i_heart", 4); if (r.why === "gone") { busy = false; fetchIt(); } }
        done(r);
      });
    }
    function giveAll(e) {
      var n = most();
      if (n < 1) { TB.sfx("nope"); return; }
      TB.confirm("Give " + TB.biscuits(n) + "?", "Give them", "Keep them", function (yes) { if (yes) give(e, n); });
    }
    function post() { net.want = TABS[page].kind; board.offer(function (r) { if (!take(r)) build(); if (net.on()) idTag(function (id) { mine = id; build(); }); }); }
    var bits = [];
    function sparkle(key) { for (var i = 0; i < 7; i++) bits.push({ key: key, x: 20 + Math.random() * 90, y: Math.random() * 10, t: -i * 0.05 }); }

    // ---- signing the guest book
    function signed() { return lists[BOOK].filter(function (e) { return e.me; })[0]; }
    function sign() {
      if (busy) return;
      if (!net.on()) { invite(function () { idTag(function (id) { mine = id; build(); }); sign(); }); return; }
      var had = signed();
      TB.askName("Write what you like. Anybody can read it.", had ? had.w : "", function (v) {
        busy = true;
        net.call("/book", { key: net.me().key, name: net.myName(), look: TB.look.of(st), note: v, story: net.tale() }, function (r) {
          busy = false;
          if (!r.ok) { TB.toast(net.trouble(r.why), "items/book", 4); return; }
          net.signed();
          TB.sfx("heart"); TB.toast("Your paw print is in the book.", "items/heart", 3);
          if (!take(r)) fetchIt();
          idTag(function (id) { mine = id; build(); });
          m.scroll = 0;
        });
      }, function () {}, true);
    }

    // ---- what the bottom can do just now, for fingers and keys alike
    function tripOf(e) { return { label: e.me ? "Your trip" : "Their trip", trip: true, fn: function () { TB.sfx("select"); board.trip(e); } }; }
    function buttons() {
      var e = chosen(), out = [], kind = TABS[page].kind, own = e ? null : list()[find("me")];
      if (page === BOOK) { if (data) out.push({ label: signed() ? "Change yours" : "Sign it", fn: sign }); }
      else if (e && !giving()) {
        if (e.me && net.unposted(kind)) out.push({ label: "Post it", fn: post });
        if (e.r) out.push(tripOf(e));
      }
      else if (e) {
        SUMS.forEach(function (n) { out.push({ label: String(n), off: st.biscuits < n, fn: function () { give(e, n); } }); });
        out.push({ label: "All", off: st.biscuits < 1, fn: function () { giveAll(e); } });
        if (e.r) out.push(tripOf(e));
      } else {
        if (net.unposted(kind)) out.push({ label: "Post it", fn: post });
        else if (own && own.r) out.push(tripOf(own));   // (your own, without having to pick your own name first. Never three buttons: a small phone has no room)
        else if (page === 2) out.push({ label: "Give", fn: function () { pickRow("me"); m.reveal(); } });
      }
      if (!e) out.push({ label: "Your look", fn: function () { TB.sfx("select"); TB.look.redesign(build, function (r) { if (r) take(r); }); } });
      return out;
    }
    function press(b) { if (b.off) TB.sfx("nope"); else b.fn(); }

    // ---- the guest book's page
    function bookTops(L, room) {
      var at = 0, out = L.map(function (e) {
        var y0 = at;
        if (e.fit !== room) { e.fit = room; e.lines = TB.wrap(e.w, room); }
        at += Math.max(26, 17 + e.lines.length * 10);
        return y0;
      });
      return out.concat([at]);
    }
    function drawBook(ctx, L, tops, x, w, top, lh) {
      var s = TB.clamp(m.slide, 0, Math.max(0, L.length - 1)), f = Math.floor(s), off = L.length ? tops[f] + (tops[f + 1] - tops[f]) * (s - f) : 0;
      L.forEach(function (e, j) {
        var ry = Math.round(top + tops[j] - off), rh = tops[j + 1] - tops[j], d = TB.look.dog(e.l), tall = d.as ? TB.frame(TB.friendSpr(d.as, "sit_0")).h : 0, big = tall > 28;
        if (ry > top + lh || ry + rh < top) return;
        ctx.fillStyle = e.me ? "rgba(242,192,64,0.26)" : j % 2 ? "rgba(120,80,40,0.05)" : "rgba(120,80,40,0.11)"; ctx.fillRect(x + 7, ry, w - 14, rh - 1);
        ctx.save(); ctx.beginPath(); ctx.rect(x + 9, ry, 32, rh - 1); ctx.clip();
        TB.look.draw(ctx, d, "sit", "down", m.t + j, x + 25, ry + (big ? Math.min(38, tall + 2) : 22), false, { shadow: false });
        ctx.restore();
        TB.text(ctx, TB.fit(net.nameOf(e.n), w - 65), x + 45, ry + 3, { color: TB.COL.goldDark });
        e.lines.forEach(function (t, q) { TB.text(ctx, t, x + 45, ry + 14 + q * 10); });
      });
    }

    m = {
      kind: "board", scroll: 0, max: 0, rows: 1, t: 0, hideUnder: true, sel: null, chip: -1, slide: 0, at: {}, sums: {},
      page: function () { return page; }, data: function () { return data; }, list: list, buttons: buttons, press: press, choose: pickRow,
      scrollBy: function (d) { var to = TB.clamp(m.scroll + d, 0, m.max); if (to === m.scroll) return false; m.scroll = to; return true; },
      reveal: function () { var i = find(m.sel); if (i >= 0) m.scroll = TB.clamp(m.scroll, Math.max(0, i - m.rows + 1), i); },
      turn: function (p) { p = (p + TABS.length) % TABS.length; if (p === page) return; page = p; m.scroll = 0; m.slide = 0; m.at = {}; m.sums = {}; m.max = 0; if (!chosen()) m.sel = null; m.chip = -1; m.reveal(); TB.sfx("move"); },
      update: function (dt) {
        var L = list(), i = find(m.sel), B = buttons(), k = Math.min(1, dt * 12);
        m.t += dt;
        // rows glide to where they belong, and numbers count up to what they are
        m.slide += (m.scroll - m.slide) * k; if (Math.abs(m.scroll - m.slide) < 0.02) m.slide = m.scroll;
        L.forEach(function (e, j) {
          var a = m.at[e.key], s = m.sums[e.key];
          m.at[e.key] = a === undefined || Math.abs(j - a) < 0.02 ? j : a + (j - a) * Math.min(1, dt * 7);
          if (e.v !== undefined) m.sums[e.key] = s === undefined || Math.abs(e.v - s) < 1 ? e.v : s + (e.v - s) * Math.min(1, dt * 6);
        });
        bits.forEach(function (b) { b.t += dt; }); bits = bits.filter(function (b) { return b.t < 0.9; });
        if (!B.length) m.chip = -1;   // (a Story game has nothing to do with some rows)
        if (m.chip >= 0) {   // the keys are on the buttons along the bottom
          if (m.chip >= B.length) m.chip = B.length - 1;
          if (input.pressed("left")) { m.chip = Math.max(0, m.chip - 1); TB.sfx("move"); }
          if (input.pressed("right")) { m.chip = Math.min(B.length - 1, m.chip + 1); TB.sfx("move"); }
          if (input.pressed("confirm")) { input.consume("confirm"); press(B[m.chip]); }
          else if (input.pressed("cancel") || input.pressed("up")) { input.consume("cancel"); m.chip = -1; TB.sfx("back"); }
          return;
        }
        if (page === BOOK) { if (input.pressed("down")) m.scrollBy(1); if (input.pressed("up")) m.scrollBy(-1); }
        else if (L.length && input.pressed("down")) { m.sel = L[Math.min(L.length - 1, i + 1)].key; m.reveal(); TB.sfx("move"); }
        else if (L.length && input.pressed("up")) { m.sel = L[Math.max(0, i - 1)].key; m.reveal(); TB.sfx("move"); }
        if (input.pressed("left")) m.turn(page - 1);
        if (input.pressed("right")) m.turn(page + 1);
        if (input.pressed("confirm")) { input.consume("confirm"); if (B.length) { m.chip = 0; TB.sfx("select"); } }
        else if (input.pressed("cancel") || input.pressed("menu")) { input.consume("cancel"); input.consume("menu"); m.close2(); }
      },
      close: function () { if (net.on()) net.score(); },   // (what you gave in your own name, if it is on the board already)
      close2: function () { TB.sfx("back"); ui.pop(m); },
      tapOutside: function () { m.close2(); },
      draw: function (ctx) {
        var C = TB.COL, w = Math.min(view.w - 6, 268), h = Math.min(view.h - 6, 292), low = h < 210, L = list(), rowH = low ? 23 : 26, slim = w < 170 && !low, foot = low ? 34 : slim ? 52 : 42;   // (slim: the smallest phone upright. The words go over the buttons there, not beside them)
        h -= (h - 41 - foot - 3) % rowH;   // (a whole number of rows, and no gap under them)
        var x = Math.round((view.w - w) / 2), y = Math.round((view.h - h) / 2), sel = chosen(), B = buttons(), i, k;
        TB.box(ctx, "ui/panel", x, y, w, h);
        // the head: a title, and what is in your pocket
        TB.text(ctx, "Score board", x + 9, y + 6, { font: "b" });
        ui.closeBox(ctx, x + w - 17, y + 4, m.close2);
        var purse = String(st.biscuits), px = x + w - 22 - TB.measure(purse);
        TB.text(ctx, purse, px, y + 7, { color: C.inkSoft }); TB.spr(ctx, "ui/i_biscuit", px - 11, y + 7, { tl: true });
        // the tabs
        var ty = y + 21, th = 17;
        ui.tabs(ctx, TABS.map(function (t, p) { return w >= 230 ? t.label : ["Floors", "Pong", "Biscuits", "Guests"][p]; }), page, x + 7, ty, w - 14, th, m.turn);
        // the rows
        var top = ty + th + 3, n = Math.max(1, Math.floor((y + h - foot - 3 - top) / rowH)), lh = n * rowH, right = x + w - 9;
        // (the guest book's rows are as tall as what is written in them: tops says where each one starts)
        var tops = page === BOOK ? bookTops(L, x + w - 20 - (x + 45)) : null;
        m.rows = n; m.max = Math.max(0, L.length - n);
        if (tops) { m.max = 0; while (m.max < L.length - 1 && tops[L.length] - tops[m.max] > lh) m.max++; }
        m.scroll = TB.clamp(m.scroll, 0, m.max);
        if (m.max) right -= 11;
        ui.scrollZone(x, top, w, lh, rowH, m.scrollBy);
        ctx.save(); ctx.beginPath(); ctx.rect(x + 6, top, w - 12, lh); ctx.clip();
        if (tops) drawBook(ctx, L, tops, x, w, top, lh);
        else L.forEach(function (e, j) {
          var ry = Math.round(top + ((m.at[e.key] === undefined ? j : m.at[e.key]) - m.slide) * rowH), on = m.sel === e.key;
          if (ry > top + lh || ry < top - rowH) return;
          ctx.fillStyle = on ? "rgba(242,192,64,0.6)" : e.me ? "rgba(242,192,64,0.26)" : j % 2 ? "rgba(120,80,40,0.05)" : "rgba(120,80,40,0.11)";
          ctx.fillRect(x + 7, ry, w - 14, rowH - 1);
          if (on) { ctx.fillStyle = C.goldDark; ctx.fillRect(x + 7, ry, 2, rowH - 1); }
          var mid = ry + Math.floor((rowH - 1) / 2);
          if (e.v && j < 3) medal(ctx, j, x + 11, mid - 6);
          else TB.text(ctx, e.v ? String(j + 1) : "-", x + 18, mid - 4, { align: "center", color: C.dim });
          if (e.cause > 0) TB.spr(ctx, net.CAUSE_ICONS[e.cause], x + 34, mid - 8, { tl: true });
          else {
            var d = e.cause === 0 ? FR_DOG() : TB.look.dog(e.l), tall = d.as ? TB.frame(TB.friendSpr(d.as, "sit_0")).h : 0, big = tall > 28;
            // (a mastiff is taller than a row: clipped to it, and nobody is shrunk)
            ctx.save(); ctx.beginPath(); ctx.rect(x + 26, ry, 32, rowH - 1); ctx.clip();
            TB.look.draw(ctx, d, "sit", "down", m.t + j, x + 42, ry + (big ? Math.min(38, tall + 2) : rowH - 4), false, { shadow: false });
            ctx.restore();
          }
          var v = e.v === undefined ? "..." : String(Math.round(m.sums[e.key] === undefined ? e.v : m.sums[e.key])), vw = TB.measure(v, "b"), tx = x + 61, room = right - vw - 5 - tx;
          TB.text(ctx, v, right, mid - 5, { font: "b", align: "right", color: e.v ? C.goldDark : C.dim });
          var says = e.cause !== undefined ? TB.wrap(name(e), room).slice(0, 2) : [TB.fit(name(e), room)];
          if (e.me) says = [TB.fit(name(e), room), "You"];
          says.forEach(function (s, q) { TB.text(ctx, s, tx, says.length > 1 ? mid - 9 + q * 10 : mid - 4, { color: e.me && q ? C.goldDark : e.cause !== undefined ? C.red : C.ink }); });
          bits.forEach(function (b) { if (b.key === e.key && b.t > 0) TB.spr(ctx, "ui/i_heart", tx + b.x, mid - 4 + b.y - 6 - b.t * 22, { tl: true, alpha: Math.min(1, (0.9 - b.t) * 3) }); });
        });
        ctx.restore();
        if (!tops) for (i = 0; i < n && m.scroll + i < L.length; i++) (function (e, ry) { ui.hot(x + 7, ry, right - x - 7, rowH, function () { pickRow(e.key); }); })(L[m.scroll + i], top + i * rowH);
        if (m.max) ui.scrollArrows(ctx, x + w - 17, top + 1, top + lh - 9, m.scroll > 0, m.scroll < m.max, function (dd) { m.scrollBy(dd * (tops ? 3 : n)); });
        if (!L.length || (why && page !== 2)) {
          var t1 = data ? "Nobody yet. You could be the first." : why ? net.trouble(why) : "Asking" + "...".slice(0, 1 + (Math.floor(m.t * 3) % 3));
          if (!L.length) TB.wrap(t1, w - 40).forEach(function (s, q) { TB.text(ctx, s, x + w / 2, top + 22 + q * 11, { align: "center", color: C.inkSoft }); });
        }
        // the foot: you, or whoever you are giving to
        var fy = y + h - foot, by = y + h - 22;
        ctx.fillStyle = "rgba(120,80,40,0.16)"; ctx.fillRect(x + 7, fy - 1, w - 14, foot - 5);
        ctx.fillStyle = C.goldDark; ctx.fillRect(x + 7, fy - 2, w - 14, 1);
        function button(b, q, bx, yy, bw) {
          TB.button(ctx, b.label, bx, yy, bw, function () { press(b); }, { color: b.off || busy ? C.dim : C.ink });
          if (m.chip === q) { ctx.strokeStyle = C.red; ctx.lineWidth = 1; ctx.strokeRect(bx - 0.5, yy - 0.5, bw + 1, 17); }
        }
        if (sel && giving()) {
          var trip = B[4], tripW = trip ? TB.measure(trip.label) + 12 : 0, cw = (w - 19) / 4, ly = low ? fy + 1 : fy + 5;
          TB.text(ctx, TB.fit("Give to " + (sel.me ? "your own name" : name(sel)), w - 22 - tripW), x + 11, ly, {});
          if (trip) {   // (words, not a button box: there is no room for two rows of those on a phone held sideways)
            TB.text(ctx, trip.label, x + w - 12, ly, { align: "right", color: m.chip === 4 ? C.red : C.blue });
            ui.hot(x + w - 14 - tripW, ly - 5, tripW + 6, 15, trip.fn);
          }
          for (k = 0; k < 4; k++) button(B[k], k, x + 11 + Math.round(k * cw), low ? by + 1 : by - 1, Math.floor(cw - 3));
        } else {
          var kind = TABS[page].kind, me = net.mine(kind), at = find("me"), pile = B.length > 1 && w < 240 && !low && !slim, bws = B.map(function (b) { return TB.measure(b.label) + (pile ? 12 : 16); }), bw = pile ? Math.max.apply(null, bws) : bws.reduce(function (s, v) { return s + v + 3; }, -3), my = slim ? fy + 1 : low ? fy + 3 : fy + 6, room = slim ? w - 22 : w - 26 - bw;
          var line = sel && !tops && (story || !sel.me) ? name(sel) : story && !tops ? "Story game" : kind === "floor" ? (me ? "Best floor: " + me : "Try the Dream Caves") : kind === "pong" ? (me ? "Your wins: " + me : "Play ping-pong") : tops ? (signed() ? "You signed it" : "Leave a note") : "You gave " + me;
          TB.text(ctx, TB.fit(line, room), x + 11, my, {});
          var hint = page !== 2 ? "" : input.touch ? "Tap a name to give" : "Pick a name to give";
          if (tops) hint = "Say anything you like"; else if (story) hint = page === 2 ? "Biscuits stay home." : "Scores stay home."; else if (sel && !sel.me) hint = kind === "floor" ? "Best floor: " + sel.v : "Wins: " + sel.v; else if (net.unposted(kind) && kind !== "given") hint = "Not posted yet"; else if (at >= 0 && kind !== "given") hint = "You are number " + (at + 1) + ".";
          TB.text(ctx, TB.fit(hint, room), x + 11, my + 11, { color: C.inkSoft });
          for (k = 0, i = x + w - 11 - bw; k < B.length; k++) { button(B[k], k, i, pile ? fy + 1 + k * 18 : slim ? by - 1 : low ? by - 2 : by - 6, pile ? bw : bws[k]); if (!pile) i += bws[k] + 3; }
        }
      },
    };
    build();
    ui.push(m);
    net.tell(function () { net.score(function (r) { if (!take(r)) fetchIt(); }); });   // your own first, so that you see yourself
    if (net.on()) idTag(function (id) { mine = id; build(); });
    return m;
  };

  // Who went down on somebody's deepest trip, and with what (a row of the floors page that has a paw on it).
  board.trip = function (e) {
    var r = e.r, who = TB.look.everybody(), gs = net.gears(), GD = TB.data.gear || {}, names = TB.delve && TB.delve.upNames ? TB.delve.upNames() : {}, items = [];
    function lvl(m) { return !m[1] ? "" : m[1] >= 5 ? "Master" + (m[2] ? " +" + m[2] : "") : "Lv " + m[1]; }
    function def(i) { return who[i] && TB.game.dogDef ? TB.game.dogDef(who[i]) : null; }
    if (r.a) { var ad = def(r.a[0]); items.push({ label: ad ? "Went as " + ad.name : e.me ? "Your own move" : "Their own move", right: lvl(r.a), desc: ad ? (ad.id === "francois" ? "The Tibbie Dance" : ad.powerName || "Bark") + "." : "", keep: true, icon: "items/paw" }); }
    r.t.forEach(function (m) {
      var d = def(m[0]);
      if (d) items.push({ label: d.name, right: lvl(m), desc: m[1] ? (d.id === "francois" ? "The Tibbie Dance" : d.powerName || "Bark") + "." : "Came along.", keep: true, icon: "items/heart" });
    });
    [[r.g[0], r.g[1], "Carried."], [r.g[2], r.g[3], "Worn."]].concat(r.c ? [[r.c[0], r.c[1], "Charm."], [r.c[2], r.c[3], "Collar."]] : []).forEach(function (g) {
      var id = gs[g[0]], gd = id && GD[id];
      if (gd && g[1]) items.push({ label: gd.name, right: "Lv " + g[1], desc: g[2] + " " + gd.tell(g[1]), keep: true, icon: gd.icon });
    });
    net.UPS.forEach(function (k, i) { if (r.u[i] && names[k]) items.push({ label: names[k], right: "Lv " + r.u[i], desc: "A card taken on the way down.", keep: true, icon: "items/star" }); });
    if (!items.length) items.push({ label: "Went down alone", keep: true });
    TB.menu({ title: TB.fit(net.nameOf(e.n), 110) + ", floor " + e.v, width: 190, hideUnder: true, items: items });
  };

  // the first letters of what the server knows you by, to mark your own row
  function idTag(cb) {
    try {
      window.crypto.subtle.digest("SHA-256", new window.TextEncoder().encode("little-lions:" + net.me().key)).then(function (b) {
        var a = new Uint8Array(b), s = "";
        for (var i = 0; i < 4; i++) s += (a[i] < 16 ? "0" : "") + a[i].toString(16);
        cb(s);
      });
    } catch (e) {}
  }
})();
