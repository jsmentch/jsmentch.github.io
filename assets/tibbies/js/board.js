/* Little Lions: the other tibbies. Joining, the score board and the guest book. */
(function () {
  "use strict";
  var TB = window.TB, ui = TB.ui, view = TB.view, input = TB.input, net = TB.net;
  var board = (TB.board = {});

  function narrate(t) { TB.say([].concat(t)); }

  board.open = function () {
    if (!net.on()) { invite(); return; }
    TB.menu({
      title: "Other tibbies", width: 180, hideUnder: true,
      items: function () {
        return [
          { label: "The Far Meadow", icon: "items/flower", desc: "Walk about with whoever else is there today. The lane north of the great hall leads there too.", onPick: function () { board.toMeadow(); } },
          { label: "Score board", icon: "items/star", keep: true, desc: "The deepest floors, and the most wins at ping-pong.", onPick: function () { board.show(0); } },
          { label: "Guest book", icon: "items/book", keep: true, desc: "Everybody who has signed it. You can too.", onPick: function () { board.show(2); } },
          { label: "Name on the boards", icon: "items/paw", desc: "You are " + net.myName() + ". Your tibbie's own name, unless you type another.", onPick: function () {
            TB.askName("Name on the boards", net.myName(), function (v) { net.setName(v); net.score(); board.open(); }, board.open);
          } },
          net.due("floor") || net.due("pong") ? { label: "Post my scores", icon: "items/letter", desc: "Put your deepest floor or your ping-pong wins on the score board.", onPick: function () { net.want = net.due("floor") ? "floor" : "pong"; board.offer(); } } : null,
          { label: "Leave and be forgotten", icon: "items/key", desc: "Takes your name and scores off the boards, for good.", onPick: function () {
            TB.confirm("Leave the others?", "Leave", "Stay", function (yes) {
              if (yes) net.leave(function (ok) { narrate(ok ? "Done. Nothing of yours is kept there any more." : "Nobody answered, so you are still on the boards. Try again in a while."); });
            });
          } },
        ].filter(Boolean);
      },
    });
  };

  // After a cave trip that went deeper, or a win at ping-pong: would they like it on the board, and under what name?
  board.offer = function () {
    var kind = net.want, st = TB.state;
    net.want = null;
    if (!net.due(kind)) { net.score(); return; }
    var title = kind === "floor" ? "Put floor " + st.delve.best + " on the score board?" : "Put your ping-pong wins on the score board?";
    TB.confirm(title, "Yes", "Not now", function (yes) {
      if (!yes) { if (kind === "pong") net.noPong = true; return; }
      function name() {
        TB.askName("Name on the score board", net.myName(), function (v) {
          net.approve(kind, v);
          net.score(function (r) {
            var n = r && r.ok && r.rank ? r.rank[kind] : 0;
            TB.toast(r && r.ok ? "On the score board" + (n ? ", at number " + n : "") + "." : net.trouble(r && r.why), "items/star", 4);
          });
        }, function () {});
      }
      if (net.on()) name(); else TB.say(["Other people who play here would see your tibbie, the name you give next, and the score. Nothing else."], { onDone: name });
    });
  };

  // what is shared, said before anything is
  function invite(then) {
    TB.say([
      "Other people play here too. You can join them, if you like.",
      "They would see your tibbie and a name: " + net.myName() + ", unless you choose another. A score goes on the board only when you say so.",
      "Nobody can type to anybody. There are set things to say, and barking.",
    ], { onDone: function () {
      TB.confirm("Join the others?", "Yes, join", "Not now", function (yes) {
        if (yes) { net.join(); (then || board.open)(); }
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

  // ---------------------------------------------------------------- the boards: 0 floors, 1 ping-pong, 2 guest book
  var PAGES = ["Deepest floor", "Ping-pong wins", "Guest book"];
  board.show = function (page) {
    var data = null, why = null, mine = "", m;
    function fetchIt() { data = null; why = null; net.call("/board", null, function (r) { if (r.ok) data = net.board(r); else why = r.why; }); }
    net.score(function (r) { if (r && r.ok && r.board) data = net.board(r.board); else fetchIt(); });   // your own first, so that you see yourself
    idTag(function (id) { mine = id; });
    function list() { return !data ? [] : page === 0 ? data.floors : page === 1 ? data.pong : data.book; }
    function sign() {
      TB.menu({ title: "What shall it say?", width: 200, desc: false, hideUnder: true, items: net.NOTES.map(function (t, i) {
        return { label: t, onPick: function () {
          net.call("/book", { key: net.me().key, name: net.myName(), look: TB.look.of(TB.state), note: i }, function (r) {
            if (r.ok) { TB.sfx("heart"); TB.toast("Your paw print is in the book.", "items/heart", 3); if (r.board) data = net.board(r.board); else fetchIt(); } else narrate(net.trouble(r.why));
          });
        } };
      }) });
    }
    m = {
      kind: "board", scroll: 0, max: 0, t: 0, hideUnder: true,
      page: function () { return page; }, data: function () { return data; },
      scrollBy: function (d) { var to = TB.clamp(m.scroll + d, 0, m.max); if (to === m.scroll) return false; m.scroll = to; return true; },
      turn: function (d) { page = (page + d + 3) % 3; m.scroll = 0; TB.sfx("move"); },
      update: function (dt) {
        m.t += dt;
        if (input.pressed("down")) m.scrollBy(1);
        if (input.pressed("up")) m.scrollBy(-1);
        if (input.pressed("left")) m.turn(-1);
        if (input.pressed("right")) m.turn(1);
        if (input.pressed("confirm")) { input.consume("confirm"); if (page === 2 && data) sign(); else m.close2(); }
        else if (input.pressed("cancel") || input.pressed("menu")) { input.consume("cancel"); input.consume("menu"); m.close2(); }
      },
      close2: function () { TB.sfx("back"); ui.pop(m); },
      tapOutside: function () { m.close2(); },
      draw: function (ctx) {
        var w = Math.min(view.w - 6, 250), h = Math.min(view.h - 6, 250), x = Math.round((view.w - w) / 2), y = Math.round((view.h - h) / 2);
        TB.box(ctx, "ui/panel", x, y, w, h);
        TB.text(ctx, PAGES[page], x + w / 2, y + 7, { font: "b", align: "center" });
        TB.spr(ctx, "ui/i_arrow_l", x + 10, y + 8, { tl: true }); TB.spr(ctx, "ui/i_arrow_r", x + w - 34, y + 8, { tl: true });
        ui.hot(x + 2, y + 2, 34, 20, function () { m.turn(-1); }); ui.hot(x + w - 46, y + 2, 26, 20, function () { m.turn(1); });
        ui.closeBox(ctx, x + w - 17, y + 4, m.close2);
        var top = y + 25, foot = page === 2 ? 24 : 6, rowH = 26, L = list(), n = Math.max(1, Math.floor((h - 25 - foot) / rowH));
        if (!data) TB.wrap(why ? net.trouble(why) : "Asking" + "...".slice(0, 1 + (Math.floor(m.t * 3) % 3)), w - 30).forEach(function (s, i) { TB.text(ctx, s, x + w / 2, top + 30 + i * 11, { align: "center", color: TB.COL.inkSoft }); });
        else if (!L.length) TB.text(ctx, "Nobody yet. You could be the first.", x + w / 2, top + 30, { align: "center", color: TB.COL.inkSoft });
        m.max = Math.max(0, L.length - n); m.scroll = TB.clamp(m.scroll, 0, m.max);
        ui.scrollZone(x, top, w, n * rowH, rowH, m.scrollBy);
        for (var i = 0; i < n && m.scroll + i < L.length; i++) {
          var e = L[m.scroll + i], ry = top + i * rowH, d = TB.look.dog(e.l), big = d.as && TB.frame(TB.friendSpr(d.as, "sit_0")).h > 28;
          if (mine && e.id === mine) { ctx.fillStyle = "rgba(242,192,64,0.3)"; ctx.fillRect(x + 6, ry, w - 12, rowH - 1); }
          else if ((m.scroll + i) % 2) { ctx.fillStyle = "rgba(120,80,40,0.07)"; ctx.fillRect(x + 6, ry, w - 12, rowH - 1); }
          var tx = x + 40;
          if (page < 2) { TB.text(ctx, String(m.scroll + i + 1), x + 21, ry + 9, { align: "right", color: m.scroll + i < 3 ? TB.COL.goldDark : TB.COL.dim }); tx = x + 54; }
          // (a mastiff is taller than a row: clipped to it, and nobody is shrunk)
          ctx.save(); ctx.beginPath(); ctx.rect(tx - 32, ry, 32, rowH - 1); ctx.clip();
          TB.look.draw(ctx, d, "sit", "down", m.t + i, tx - 16, ry + (big ? 38 : 22), false, { shadow: false });
          ctx.restore();
          var right = page < 2 ? String(e.v) : "", rw = right ? TB.measure(right, "b") + 14 : 0;
          if (page < 2) { TB.text(ctx, TB.fit(net.nameOf(e.n), x + w - 18 - rw - tx), tx + 4, ry + 9); TB.text(ctx, right, x + w - 20, ry + 8, { font: "b", align: "right", color: TB.COL.goldDark }); }
          else { TB.text(ctx, TB.fit(net.nameOf(e.n), x + w - 12 - tx), tx + 4, ry + 3, { color: TB.COL.goldDark }); TB.text(ctx, TB.fit(net.NOTES[e.w] || "", x + w - 12 - tx), tx + 4, ry + 14); }
        }
        if (m.max) ui.scrollArrows(ctx, x + w - 15, top + 1, top + n * rowH - 9, m.scroll > 0, m.scroll < m.max, function (dd) { m.scrollBy(dd * n); });
        if (page === 2 && data) TB.button(ctx, "Sign the book", x + Math.round(w / 2) - 50, y + h - 22, 100, sign);
      },
    };
    ui.push(m);
    return m;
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
