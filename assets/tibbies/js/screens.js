/* Little Lions: menus and full screens. Pause menu, Pack Book, bag, to-do, postcard, dedication, title. */
(function () {
  "use strict";
  var TB = window.TB;
  var D = TB.data;
  var game = TB.game, view = TB.view, ui = TB.ui, input = TB.input;
  var screens = (TB.screens = {});

  // ---------------------------------------------------------------- pause
  screens.pause = function () {
    var st = TB.state;
    TB.sfx("select");
    // The screens opened from here are laid over this menu (keep), which steps out of sight meanwhile
    // (hideUnder): closing one of them comes back here, not to the valley.
    TB.menu({
      title: "Little Lions", width: 150, desc: false, hideUnder: true,
      titleRight: function () { return "Day " + st.day; },
      items: function () {
        return [
          { label: "To do", icon: "items/map", keep: true, onPick: screens.todo },
          { label: "Bag", icon: "items/bone", keep: true, onPick: function () { screens.bag(); } },
          { label: "Pack Book", icon: "items/book", keep: true, onPick: screens.book },
          { label: TB.look.title(st), icon: "items/bandana", keep: true, onPick: function () { TB.look.redesign(); } },
          TB.net && TB.net.available() ? { label: "Score board", icon: "items/star", keep: true, onPick: function () { TB.board.show(); } } : null,
          { label: "Postcard", icon: "items/camera", onPick: screens.postcard },
          { label: "Settings", icon: "items/bell", keep: true, onPick: screens.settings },
          { label: "Save and quit", icon: "items/key", onPick: function () { TB.play.save(); TB.setScene(TB.title); } },
        ].filter(Boolean);
      },
    });
  };

  // a saved game as a file on this computer or phone
  function exportGame(st) {
    var f = TB.store.toFile(st), ok = TB.giveFile(f.name, f.text);
    TB.toast(ok ? "Exported as " + f.name + ". To play it somewhere else, upload it under Saved games." : "This browser will not make a file.", "ui/i_paw", 7);
  }

  screens.settings = function () {
    var st = TB.state;
    function flip(k) { return function () { st.settings[k] = !st.settings[k]; if (TB.audio && TB.audio.apply) TB.audio.apply(); }; }
    TB.menu({
      title: "Settings", width: 170, desc: false, hideUnder: true, titleRight: "v" + TB.VERSION,
      items: function () {
        return (TB.mode.ON ? [
          { label: "Game", right: TB.mode.story(st) ? "Story" : "Normal", icon: TB.mode.story(st) ? "items/book" : "items/star", keep: true },   // (to read: it is never changed)
        ] : []).concat([
          { label: "Sound", right: st.settings.sound ? "on" : "off", icon: "items/bell", keep: true, onPick: flip("sound") },
          { label: "Music", right: st.settings.music ? "on" : "off", icon: "items/note", keep: true, onPick: flip("music") },
          TB.scene === TB.play && TB.tunes.heard(st).length ? { label: "Tunes", right: String(TB.tunes.heard(st).length), icon: "items/note", keep: true, onPick: screens.tunes } : null,
          { label: "How to play", icon: "items/bubble_question", keep: true, onPick: screens.help },
          { label: "Export this game", icon: "ui/i_paw", iconDx: 3, iconDy: 4, keep: true, onPick: function () { TB.play.save(); exportGame(st); } },
          TB.net && TB.net.available() ? { label: "Send feedback", icon: "items/letter", keep: true, onPick: screens.feedback } : null,
          TB.net && TB.net.onBoards() ? { label: "Take me off the boards", icon: "items/letter", keep: true, onPick: TB.board.leave } : null,
        ]).filter(Boolean);
      },
    });
  };

  // any tune heard so far, played for as long as you stay in the valley
  screens.tunes = function () {
    var st = TB.state, play = TB.play;
    function row(id, name) { return { label: name, right: (play.jukebox || null) === id ? "on" : "", icon: id ? "items/note" : "ui/i_paw", iconDx: id ? 0 : 3, iconDy: id ? 0 : 4, keep: true, onPick: function () { play.jukebox = id; play.musicNow(); } }; }
    TB.menu({
      title: "Tunes", width: 170, desc: false, hideUnder: true,
      sub: st.settings.music ? "These are the tunes you have heard. Pick one to hear it again." : "Music is off. Turn it on in Settings.",
      items: function () { return [row(null, "The valley picks")].concat(TB.tunes.heard(st).map(function (n) { return row(n[0], n[1]); })); },
    });
  };

  // a bug, an idea or a kind word, sent to the maker of the game. What was typed is kept until it has gone
  var draft = "";
  screens.feedback = function () {
    function write(kind, title) {
      return function () {
        TB.askName(title, draft, function (v) {
          draft = v;
          TB.toast("Sending...", "items/letter", 2);
          TB.net.letter(kind, v, function (r) {
            if (r && r.ok) { draft = ""; TB.sfx("heart"); TB.toast("Sent. Thank you for helping!", "items/letter", 4); }
            else TB.toast(r && r.why === "tomorrow" ? "The letter box is full for today. Your words are kept here: try tomorrow." : "It could not be sent just now. Your words are kept here: try again soon.", "items/letter", 6);
          });
        }, function () {}, { max: TB.net.LETTER_MAX, ok: "Send" });
      };
    }
    TB.menu({
      title: "Send feedback", width: 180, desc: false, hideUnder: true, sub: "Only the maker of the game reads it. Your name is not sent.",
      items: [
        { label: "Report a bug", icon: "items/bubble_exclaim", onPick: write(0, "What went wrong? Where were you, and what did you do just before?") },
        { label: "Share an idea", icon: "items/star", onPick: write(1, "What would make the game better?") },
        { label: "Say hello", icon: "items/heart", onPick: write(2, "What would you like to say?") },
        { label: "Back" },
      ],
    });
  };

  screens.help = function () {
    var friendsLine = game.S("help.friends", "Some of the valley are not tibbies. Each would like something. See to it, and they will walk with you, and come down into the caves when you ask.") + " The Pack Book keeps a Friends page.";
    // how menus work, said after the lines about the controls
    // (a string or a list of strings; short enough that each fits one page of the box on a phone)
    var menusLines = [].concat(input.touch
      ? game.S("help.menus_touch", ["In a menu, tap a row to choose it. A row with something to read shows it first: tap again to choose.", "Drag a long list up or down. The red cross in the corner closes a menu. So does a tap beside it."])
      : game.S("help.menus_keys", "In a menu: arrows to move, Enter to choose, Esc to go back. With a mouse, click a row, and click again if it has something to read. The red cross closes it."));
    var lines = input.touch
      ? ["Drag anywhere to walk. Drag further, until the little square lights up, to run.", "Tap a thing to walk to it and use it. Tap twice to run there.", "The paw button uses what is in front of you. The others bark, sniff and sit.", "Find tibbies, learn what each one wants, and bring them home to the wall.", "Sniff to find buried things. Bark at balloons. Grow beans. Sit with the shy ones.", "The cave under the wall opens at a pack of 4. The trader sells gear for it, and makes it better for moonstones from the caves.", "Down there, the count at the top is how many Jitters to shoo before the stairs open. Now and then one leaves something good behind: walk over it.", "A bump takes hearts. With none left you wake up in bed, with half your biscuits and all your gear.", "A chest lets you pick one of three things. Cave gear is yours to keep. One charm, one collar, one thing carried and one worn can be on: choose in your Bag. Find the same one again and it gets better.", friendsLine]
      : ["Walk: arrows or WASD, or click where you want to go. Hold Shift to run, or double-click to run there.", "E or Space: talk, use, dig.  B: bark.  Q: sniff.  X: sit.  Tab: menu.  P: postcard.", "Find tibbies, learn what each one wants, and bring them home to the wall.", "Sniff to find buried things. Bark at balloons. Grow beans. Sit with the shy ones.", "The cave under the wall opens at a pack of 4. The trader sells gear for it, and makes it better for moonstones from the caves.", "Down there, the count at the top is how many Jitters to shoo before the stairs open. Now and then one leaves something good behind: walk over it.", "A bump takes hearts. With none left you wake up in bed, with half your biscuits and all your gear.", "A chest lets you pick one of three things. Cave gear is yours to keep. One charm, one collar, one thing carried and one worn can be on: choose in your Bag. Find the same one again and it gets better.", friendsLine];
    if (TB.mode.story()) lines = lines.map(function (l) { return l.replace("with half your biscuits and all your gear", "with all your biscuits and all your gear"); });
    if (TB.mode.ON) lines.push(game.S("help.story", "Story games are easier. Their scores stay off the score board."));
    if (TB.net && TB.net.available()) lines.push("Other people play here too. Their tibbies walk in the Far Meadow: take the lane north of the great hall.");
    var at = 2;
    for (var i = 0; i < lines.length; i++) if (lines[i].indexOf("Find tibbies") === 0) { at = i; break; }
    lines = lines.slice(0, at).concat(menusLines, lines.slice(at));
    TB.say(lines);
  };

  // ---------------------------------------------------------------- to do
  screens.todo = function () {
    var tip = D.script && D.script.tips ? TB.pick(D.script.tips) : null;
    var rows = game.todoRows();
    var m = {
      kind: "todo", scroll: 0, max: 0,
      scrollBy: function (d) { var to = TB.clamp(m.scroll + d, 0, m.max); if (to === m.scroll) return false; m.scroll = to; return true; },
      update: function () {
        if (input.pressed("down") && m.scroll < m.max) { m.scroll++; TB.sfx("move"); }
        if (input.pressed("up") && m.scroll > 0) { m.scroll--; TB.sfx("move"); }
        if (input.pressed("confirm") || input.pressed("cancel") || input.pressed("menu")) { input.consume("confirm"); ui.pop(m); }
      },
      tapOutside: function () { ui.pop(m); },
      draw: function (ctx) {
        var w = Math.min(view.w - 8, 260), wrapped;
        // a line about somebody has that somebody's face beside it (16 high, so it is given two rows of text)
        var faces = rows.some(function (r) { return r.who; }), tx = faces ? 27 : 20;
        function wrapAll(tw) {
          var out = [];
          rows.forEach(function (r) {
            var ls = TB.wrap(r.s, tw - (tx - 20));
            ls.forEach(function (s, i) { out.push({ s: s, first: i === 0, who: i === 0 ? r.who : null, solo: !!r.who && ls.length < 2 }); });
            if (r.who && ls.length < 2) out.push({ s: "", first: false, who: null });
          });
          return out;
        }
        var tipLines = tip ? TB.wrap("Tip: " + tip, w - 20) : [];
        var maxRows = Math.max(3, Math.floor((view.h - 50 - tipLines.length * 10) / 10));
        wrapped = wrapAll(w - 30);
        // a list longer than the screen scrolls (arrow keys, or the arrows on the right) instead of losing its tail
        var tooLong = wrapped.length > maxRows;
        if (tooLong) wrapped = wrapAll(w - 42);
        m.max = tooLong ? wrapped.length - maxRows : 0;
        if (m.scroll > m.max) m.scroll = m.max;
        if (tooLong) wrapped = wrapped.slice(m.scroll, m.scroll + maxRows);
        var h = 28 + wrapped.length * 10 + (tipLines.length ? tipLines.length * 10 + 8 : 0);
        var x = Math.round((view.w - w) / 2), y = Math.round((view.h - h) / 2);
        TB.box(ctx, "ui/panel", x, y, w, h);
        TB.text(ctx, "To do", x + 9, y + 5, { font: "b" });
        TB.text(ctx, "Pack " + TB.packSize() + " / " + TB.TOTAL, x + w - 28, y + 7, { align: "right", color: TB.COL.inkSoft });
        wrapped.forEach(function (r, i) {
          if (r.who && TB.drawFace(ctx, r.who, x + 7, y + 19 + i * 10)) { /* the face is the bullet */ }
          else if (r.first) TB.spr(ctx, "ui/i_paw", x + (faces ? 12 : 9), y + 21 + i * 10, { tl: true });
          if (r.s) TB.text(ctx, r.s, x + tx, y + 21 + i * 10 + (r.solo ? 4 : 0));   // one line: level with the middle of the face
        });
        tipLines.forEach(function (s, i) { TB.text(ctx, s, x + 10, y + 26 + wrapped.length * 10 + i * 10, { color: TB.COL.inkSoft }); });
        ui.hot(x, y, w, h, null);   // a tap on the list itself is not a tap outside it: the close box, or a tap beside the panel, closes
        if (ui.scrollZone && m.max > 0) ui.scrollZone(x, y, w, h, 10, m.scrollBy);
        if (m.scroll > 0) {
          TB.spr(ctx, "ui/i_arrow_u", x + w - 17, y + 21, { tl: true });
          ui.hot(x + w - 30, y + 17, 28, 22, function () { if (m.scrollBy(1 - maxRows)) TB.sfx("move"); });
        }
        if (m.scroll < m.max) {
          var ay = y + 21 + maxRows * 10 - 9;
          TB.spr(ctx, "ui/i_arrow_d", x + w - 17, ay, { tl: true });
          ui.hot(x + w - 30, ay - 11, 28, 22, function () { if (m.scrollBy(maxRows - 1)) TB.sfx("move"); });
        }
        ui.closeBox(ctx, x + w - 19, y + 5, function () { TB.sfx("back"); ui.pop(m); });
      },
    };
    ui.push(m);
  };

  // ---------------------------------------------------------------- bag
  // Two pages: things, and everything that is for the Dream Caves (gear, charms, moonstones).
  screens.bag = function (page) {
    var st = TB.state;
    function thing(id) {
      var item = D.items[id];
      // nothing to do with it: no "Tap again to choose" under it (as for the charms)
      return { label: item.name, icon: D.itemIcon(id), right: "×" + TB.inv.count(id), desc: item.desc, keep: true, hint: itemActs(id).length ? undefined : "", onPick: function () { itemActions(id); } };
    }
    // The loadout: what is on in each of the four places. A row (or its square in the picture) opens the pieces for it
    function cave() {
      var rows = D.gearSlotIds.map(function (slot) {
        var id = game.gearWorn(slot), n = D.gearIds.filter(function (g) { return D.gear[g].slot === slot && game.gearTier(g); }).length;
        return {
          label: id ? D.gear[id].name : D.gearSlots[slot] + ": nothing", icon: id ? D.gear[id].icon : undefined, keep: true,
          right: id ? "Lv " + game.gearTier(id) : "", hint: n ? "Tap again to change" : "",
          desc: D.gearSlots[slot] + ". " + (id ? game.gearTell(id) + " " + game.gearProgress(id) + "." + (n > 1 ? " You have " + (n - 1) + " more to pick from." : "") : n ? "Nothing on. You have " + n + " to pick from." : "None yet. Look in cave chests, or ask the trader."),
          onPick: function () { screens.gearSlot(slot); },
        };
      });
      if (TB.inv.count("moonstone") > 0) rows.push(thing("moonstone"));
      return rows;
    }
    TB.menu({
      title: "Bag", width: 200, descLines: 3, art: function (p) { return p === 1 && view.h >= 210 ? loadout : null; }, tabs: ["Things", "Cave gear"], tab: page || 0,
      titleRight: function () { return TB.biscuits(st.biscuits); },
      items: function (p) {
        if (p === 1) return cave();
        var rows = TB.inv.list().filter(function (id) { return D.items[id] && id !== "moonstone"; }).map(thing);
        return rows.length ? rows : [{ label: "Empty", desc: "Sniff around. Something is always buried.", disabled: true }];
      },
    });
  };

  // ---------------------------------------------------------------- cave gear
  // The colour of a level is the colour of the card it would have come on: green, blue, purple, gold
  function levelCol(l) { var R = TB.delve && TB.delve.rarity; return R ? R[Math.min(R.length - 1, l)].col : TB.COL.gold; }
  // you, and the four places round you
  var loadout = {
    get h() { return (view.h < 260 ? 46 : 64) + 10; },
    draw: function (ctx, x, y, w, isTop) {
      TB.text(ctx, "One of each goes down with you.", x + Math.round(w / 2), y, { align: "center", color: TB.COL.inkSoft });
      y += 10;
      var st = TB.state, h = loadout.h - 10, cx = x + Math.round(w / 2), t = TB.now ? TB.now() / 1000 : 0;
      ctx.fillStyle = "rgba(120,84,60,0.12)"; ctx.fillRect(x + 4, y, w - 8, h - 6);
      var d = TB.look.dog ? TB.look.dog(TB.look.of(st)) : null;
      if (d) {
        // twice the size where there is room for it
        var big = h > 50 && !d.as ? 2 : 1;
        ctx.save(); ctx.translate(cx, y + h - 13); ctx.scale(big, big);
        TB.look.draw(ctx, d, "sit", "down", t, 0, 0, false);
        ctx.restore();
      }
      D.gearSlotIds.forEach(function (slot, i) {
        var id = game.gearWorn(slot), l = id ? game.gearTier(id) : 0, far = Math.min(74, Math.floor(w / 2) - 16), near = Math.min(44, far - 26);
        var sx = cx + [-far, -near, near, far][i] - 11, sy = y + Math.round((h - 6 - 32) / 2);
        TB.box(ctx, "ui/slot", sx, sy, 22, 22, 4);
        if (id) {
          TB.spr(ctx, D.gear[id].icon, sx + 3, sy + 3, { tl: true });
          var c = levelCol(l);
          ctx.fillStyle = c; ctx.fillRect(sx, sy, 22, 1); ctx.fillRect(sx, sy + 21, 22, 1); ctx.fillRect(sx, sy, 1, 22); ctx.fillRect(sx + 21, sy, 1, 22);
        }
        TB.text(ctx, id ? "Lv " + l : D.gearSlots[slot], sx + 11, sy + 24, { align: "center", color: id ? TB.COL.ink : TB.COL.dim });
        if (isTop) ui.hot(sx - 3, sy - 3, 28, 36, function () { TB.sfx("select"); screens.gearSlot(slot); });
      });
    },
  };
  // the pieces you have for one place: pick one and it is on
  screens.gearSlot = function (slot) {
    var mine = D.gearIds.filter(function (id) { return D.gear[id].slot === slot && game.gearTier(id); });
    if (!mine.length) { TB.sfx("nope"); return; }
    var on = game.gearWorn(slot);
    mine.sort(function (a, b) { return a === on ? -1 : b === on ? 1 : 0; });   // (what is on comes first)
    var rows = mine.map(function (id) {
      return { label: D.gear[id].name, icon: D.gear[id].icon, right: "Lv " + game.gearTier(id) + (on === id ? "  on" : ""), desc: game.gearTell(id) + " " + game.gearProgress(id) + ".",
        hint: "Tap again to put it on", onPick: function () { game.gearWear(slot, id); } };
    });
    if (on) rows.push({ label: "Take it off", desc: "Go down without one.", onPick: function () { game.gearWear(slot, null); } });
    TB.menu({ title: D.gearSlots[slot], width: 200, descLines: 3, sub: "Only one can be on at a time.", items: rows });
  };
  // what is still wanting, if anything
  function shortText(c) {
    var b = c.b - TB.state.biscuits, m = c.m - TB.inv.count("moonstone"), t = [];
    if (b > 0) t.push(b + " more biscuit" + (b > 1 ? "s" : ""));
    if (m > 0) t.push(m + " more moonstone" + (m > 1 ? "s" : ""));
    return t.length ? " You need " + t.join(" and ") + "." : "";
  }
  function costText(c) { return c.b + " biscuits" + (c.m ? " and " + c.m + " moonstone" + (c.m > 1 ? "s" : "") : ""); }
  // the trader's shelf: a first one of anything, or the next level of what you have
  screens.gear = function () {
    TB.menu({
      title: "Cave gear", width: 206, descLines: 4, sub: "Buying one you have makes it a level better.",
      titleRight: function () { var n = TB.inv.count("moonstone"); return n + (n === 1 ? " moonstone" : " moonstones"); },
      items: function () {
        return D.gearIds.slice().sort(function (a, b) { return D.gearSlotIds.indexOf(D.gear[a].slot) - D.gearSlotIds.indexOf(D.gear[b].slot); }).map(function (id) {
          var g = D.gear[id], l = game.gearTier(id), c = game.gearCost(id), can = game.gearCanBuy(id);
          return {
            label: g.name + (l ? "  Lv " + l + " > " + (l + 1) : ""), icon: g.icon, right: String(c.b), keep: true, disabled: !can,
            hint: can ? "Tap again to buy" : "Not enough yet", desc: costText(c) + "." + shortText(c) + " " + D.gearSlots[g.slot] + (game.gearWorn(g.slot) === id ? ", on now. " : ". ") + (l ? "Level " + (l + 1) + ": " : "") + g.tell(l + 1),
            onPick: function () { game.gearBuy(id); },
          };
        });
      },
    });
  };

  function nearestPackDog() {
    var pl = TB.player, best = null, bd = 40;
    Object.keys(TB.play.dogs).forEach(function (id) {
      var d = TB.play.dogs[id];
      if (d.wild || d.hidden || id === "francois") return;
      var dist = TB.dist(d.x, d.y, pl.x, pl.y);
      if (dist < bd) { bd = dist; best = d; }
    });
    // and the friends who are not tibbies
    (D.friendIds || []).forEach(function (id) {
      var d = TB.play.animal(id);
      if (!d || d.hidden || !game.bond(id) || d.asleep()) return;
      var dist = TB.dist(d.x, d.y, pl.x, pl.y);
      if (dist < bd) { bd = dist; best = d; }
    });
    return best;
  }

  // what can be done with a thing in the bag, as menu rows (none for most finds)
  function itemActs(id) {
    var item = D.items[id], st = TB.state, acts = [];
    // the one thing made here out of this one (D.recipes with no asker: the flower crown). The row is there
    // whether or not there is enough yet, so the bag says what it takes and how far along you are
    Object.keys(D.recipes || {}).forEach(function (rid) {
      var r = D.recipes[rid];
      if (!(id in r.from) || !game.recipeKnown(rid)) return;
      acts.push(game.canCraft(rid) ? { label: r.label, onPick: function () { game.craft(rid); } }
        : { label: r.label + " (" + game.recipeProgress(rid) + ")", disabled: true });
    });
    if (id === "flower_crown") acts.push({ label: st.flags.wearing === "crown" ? "Take it off" : "Wear it", onPick: function () { game.wear("crown"); } });
    if (id === "headphones") acts.push({ label: st.flags.wearing === "headphones" ? "Take them off" : "Wear them", onPick: function () { game.wear("headphones"); } });
    if (item.decor) acts.push({ label: "Place it in front of you", onPick: function () { ui.clear(); TB.play.placeDecor(id); } });
    if (item.kind === "food" || item.kind === "crop" || item.kind === "toy") {
      var dog = nearestPackDog();
      if (dog) acts.push({ label: "Share with " + dog.name, onPick: function () { ui.clear(); game.giveTreat(dog, id); } });
      if (item.kind !== "toy") acts.push({ label: "Eat it", onPick: function () { TB.inv.take(id); TB.player.say("bubble_heart", 1.5); TB.sfx("heart"); } });
    }
    return acts;
  }
  function itemActions(id) {
    var item = D.items[id], acts = itemActs(id);
    if (!acts.length) { TB.sfx("nope"); return; }
    acts.push({ label: "Never mind" });
    TB.menu({ title: item.name, desc: false, width: 180, items: acts });
  }

  // ---------------------------------------------------------------- pack book
  // The tibbies, then a Friends page: everybody in the valley who is not a tibbie.
  // Where a friend who has not been met yet may be looked for (the tibbies' pages name their zone the same way).
  var FRIEND_HINT = {
    gonpo: "Somebody big keeps the monastery gate.",
    braxton: "Somebody big keeps the cave mouth.",
    fluff: "Somebody small lies out on the lake shore.",
    hana: "Somebody small waits by the café.",
    sam: "Somebody is out in the meadow.",
    mochi: "Somebody small waits by a campfire, a long way out.",
    kiko: "Somebody is watching the ping-pong table.",
    leo: "Somebody sits near Granny's house, looking down the road.",
    calpurnia: "Somebody comes and goes as she pleases.",
    booda: "Somebody gentle sits by the lake, very still.",
  };
  // Put a line of dogs in order: a tap moves one a step nearer the front, and the first goes to the back.
  // get: the ids now, first to last. set: what to do with a new order.
  screens.order = function (get, set) {
    var m = TB.menu({
      title: "Change the order", width: 200, sub: "Tap one to move it forward. The first one goes to the back.",
      items: function () {
        return get().map(function (id, i) {
          var d = game.dogDef(id), bro = d.twin && game.dogDef(d.twin);
          return { label: (i + 1) + ". " + d.name + (bro ? " and " + bro.name : ""), right: i ? "" : "in front", icon: "ui/i_paw", iconDx: 3, iconDy: 4, keep: true, quick: true, onPick: function () {
            var l = get().slice(); l.splice(i, 1);
            var to = i ? i - 1 : l.length;
            l.splice(to, 0, id); set(l); m.sel = to; TB.sfx("move");
          } };
        }).concat([{ label: "Done" }]);
      },
    });
    return m;
  };

  screens.book = function () {
    var st = TB.state, F = D.friends || {};
    var friendIds = (D.friendList || []).filter(function (id) { return F[id]; });
    var SEP = { sep: true, id: "_friends" };   // the heading between the two parts of the list: never selected
    var entries = [TB.FRANCOIS].concat(D.roster || []);
    if (friendIds.length) entries = entries.concat([SEP], friendIds.map(function (id) { return F[id]; }));
    entries = entries.concat([{ sep: true, id: "_stickers", stickers: true }], game.STICKERS.map(function (s) { return { sticker: s, id: "sticker_" + s.id, name: s.name }; }));
    function friendCount() { return game.friendCount ? game.friendCount() : friendIds.filter(function (id) { return game.friendIn(id); }).length; }
    var m = {
      kind: "book", sel: 0, scroll: 0, rows: 1, armed: -1,   // armed: the row a tap or the arrow keys chose
      // move the list by d rows (the arrows, a dragging finger, the wheel); the selection is carried along so it stays in view
      scrollBy: function (d) {
        var to = TB.clamp(m.scroll + d, 0, Math.max(0, entries.length - m.rows));
        if (to === m.scroll) return false;
        m.scroll = to;
        var keepSel = m.sel;
        m.sel = TB.clamp(m.sel, to, Math.min(entries.length, to + m.rows) - 1);
        if (entries[m.sel].sep) m.sel += m.sel + 1 < Math.min(entries.length, to + m.rows) ? 1 : -1;
        if (m.sel !== keepSel) m.armed = -1;   // carried along by the list, not chosen: the next tap on it only selects
        return true;
      },
      // the selection steps over the heading
      step: function (dir) {
        var n = entries.length;
        m.sel = (m.sel + dir + n) % n;
        if (entries[m.sel].sep) m.sel = (m.sel + dir + n) % n;
        m.armed = m.sel;
        TB.sfx("move");
      },
      update: function () {
        if (input.pressed("down")) m.step(1);
        if (input.pressed("up")) m.step(-1);
        if (input.pressed("right") && m.textBy(1)) TB.sfx("move");
        if (input.pressed("left") && m.textBy(-1)) TB.sfx("move");
        if (input.pressed("confirm")) { input.consume("confirm"); m.toggle(); }
        if (input.pressed("sniff") && m.canOrder(entries[m.sel])) { input.consume("sniff"); m.order(); }
        if (input.pressed("cancel") || input.pressed("menu")) { input.consume("cancel"); input.consume("menu"); m.shut(); }
      },
      canOrder: function (d) { return st.followers.length > 1 && st.followers.indexOf(d.id) >= 0; },
      order: function () { TB.sfx("select"); screens.order(game.lineOrder, game.lineOrder); },
      shut: function () { TB.sfx("back"); ui.pop(m); },
      // the card's own text, when there is more of it than fits: left and right, the wheel, a dragging finger or its arrows
      dscroll: 0, dmax: 0, dfor: null,
      textBy: function (d) {
        var to = TB.clamp(m.dscroll + d, 0, m.dmax);
        if (to === m.dscroll) return false;
        m.dscroll = to;
        return true;
      },
      // 0 not met, 1 met, 2 home (a tibbie) or a friend. Somebody who simply comes along with another
      // friend (the cat, with Braxton) has been met once that friend has.
      known: function (def) {
        if (def.sep) return 0;
        if (def.sticker) return (st.stickers || {})[def.sticker.id] ? 2 : 3;   // 3: still to be earned (its name is no secret)
        if (def.friend) {
          if (game.friendIn(def.id)) return 2;
          if (game.friendStage(def.id) >= 1 || st.flags["friend_" + def.id]) return 1;
          return def.comesWith && (game.friendStage(def.comesWith) >= 1 || st.flags["friend_" + def.comesWith]) ? 1 : 0;
        }
        return def.id === "francois" || st.pack[def.id] ? 2 : st.met[def.id] ? 1 : 0;
      },
      canWalk: function (def) { return def.sep || def.sticker || def.id === "francois" ? false : def.friend ? game.friendIn(def.id) : !!st.pack[def.id]; },
      toggle: function () {
        var def = entries[m.sel];
        if (!m.canWalk(def)) { TB.sfx("nope"); return; }
        var i = st.followers.indexOf(def.id);
        if (i >= 0) st.followers.splice(i, 1);
        // three at most, tibbies and friends together; François on his walk is not counted
        else if (st.followers.filter(function (id) { return id !== "francois"; }).length >= 3) { TB.toast("Three is company. Ask someone to stay home first.", null, 2.5); TB.sfx("nope"); return; }
        else st.followers.push(def.id);
        TB.sfx("select");
        game.assignRoles(true);
      },
      tapOutside: function () { ui.pop(m); },
      draw: function (ctx) {
        var wide = view.w >= 300 || view.h < 200, touch = input.touch;
        var w = Math.min(view.w - 8, wide ? 310 : 240), h = Math.min(view.h - 8, wide ? 170 : 330);
        var x = Math.round((view.w - w) / 2), y = Math.round((view.h - h) / 2);
        TB.box(ctx, "ui/panel", x, y, w, h);
        ui.hot(x, y, w, h, null);   // a tap on the page itself (portrait, bio) is not a tap outside the book
        if (entries[m.sel].sep) m.sel = Math.min(entries.length - 1, m.sel + 1);
        var d = entries[m.sel], kn = m.known(d);
        TB.text(ctx, "Pack Book", x + 9, y + 5, { font: "b" });
        var count = d.sticker ? "Stickers " + game.stickerCount() + " / " + game.STICKERS.length : d.friend ? "Friends " + friendCount() + " / " + friendIds.length : TB.packSize() + " / " + TB.TOTAL + " home";
        if (TB.measure("Pack Book", "b") + TB.measure(count) + 6 > w - 35) count = count.replace(/^\D+|\D+$/g, "");   // (the narrowest phones: the numbers alone)
        TB.text(ctx, count, x + w - 26, y + 7, { align: "right", color: TB.COL.inkSoft });
        // rows a finger can hit; upright there is a gutter on the right for the scroll arrows
        var listW = wide ? 100 : w - 28, rowH = touch ? 16 : 12, pad = Math.floor((rowH - 12) / 2);
        var listH = wide ? Math.floor((h - 28) / rowH) * rowH : Math.max(5, Math.min(10, Math.floor((h - 190) / rowH))) * rowH;   // upright: five to ten rows, whatever leaves the card its room
        var rows = Math.max(1, Math.floor(listH / rowH));
        m.rows = rows;
        if (m.scroll > Math.max(0, entries.length - rows)) m.scroll = Math.max(0, entries.length - rows);
        if (m.sel < m.scroll) m.scroll = m.sel;
        if (m.sel >= m.scroll + rows) m.scroll = m.sel - rows + 1;
        var lx = x + 8, ly = y + 21;
        // a finger dragged on the list, or the wheel, moves it (where the dialog manager offers that)
        if (ui.scrollZone && entries.length > rows) ui.scrollZone(lx - 3, ly - 2, wide ? listW + 6 : w - 10, listH + 4, rowH, m.scrollBy);
        for (var r = 0; r < rows && m.scroll + r < entries.length; r++) {
          var i = m.scroll + r, def = entries[i], ry = ly + r * rowH;
          if (def.sep) {
            // the heading of the Friends page, with its own count
            ctx.fillStyle = "rgba(107,68,48,0.14)"; ctx.fillRect(lx - 2, ry - 1, listW + 2, rowH - 1);
            TB.text(ctx, def.stickers ? "Stickers" : "Friends", lx + 2, ry + 1 + pad, { color: TB.COL.inkSoft });
            TB.text(ctx, def.stickers ? game.stickerCount() + " / " + game.STICKERS.length : friendCount() + " / " + friendIds.length, lx + listW - 2, ry + 1 + pad, { align: "right", color: TB.COL.inkSoft });
            continue;
          }
          var k = m.known(def);
          if (i === m.sel) TB.hilite(ctx, lx - 3, ry - 2, listW + 4, rowH + 1);
          var walking = st.followers.indexOf(def.id) >= 0;
          TB.text(ctx, k ? def.name : "? ? ?", lx + 2, ry + 1 + pad, { color: k === 2 ? TB.COL.ink : TB.COL.dim });
          if (def.sticker) { if (k === 2) TB.spr(ctx, "ui/i_star", lx + listW - 10, ry + 1 + pad, { tl: true }); }
          else if (k === 2) { if (def.id !== "francois" && game.gold(def.id)) TB.spr(ctx, game.goldKey(), lx + listW - (walking ? 20 : 10), ry + 1 + pad, { tl: true }); if (walking) TB.spr(ctx, "ui/i_paw", lx + listW - 10, ry + 1 + pad, { tl: true }); }
          else if (k === 1) TB.spr(ctx, "ui/i_heart_empty", lx + listW - 10, ry + 1 + pad, { tl: true });
          // a tap selects; a second tap on the same row asks them to walk with you, or to stay home (as Enter does)
          (function (idx) {
            ui.hot(lx - 3, ry - 2, listW + 4, rowH, function () {
              if (m.sel === idx && m.armed === idx) { m.toggle(); return; }
              m.sel = idx; m.armed = idx; TB.sfx("move");
            });
          })(i);
        }
        // the arrows turn a page. Upright they sit in the gutter, under the close box.
        var ax = wide ? lx + listW - 2 : lx + listW + 3;
        var auy = wide ? ly - 8 : ly, ady = wide ? ly + rows * rowH - 4 : ly + rows * rowH - 9;
        if (m.scroll > 0) {
          TB.spr(ctx, "ui/i_arrow_u", ax, auy, { tl: true });
          ui.hot(ax - 10, wide ? auy - 4 : auy - 2, 22, wide ? 14 : 22, function () { if (m.scrollBy(1 - rows)) TB.sfx("move"); });
        }
        if (m.scroll + rows < entries.length) {
          TB.spr(ctx, "ui/i_arrow_d", ax, ady, { tl: true });
          ui.hot(ax - 10, wide ? ady - 3 : ady - 12, 22, wide ? 14 : 22, function () { if (m.scrollBy(rows - 1)) TB.sfx("move"); });
        }
        ui.closeBox(ctx, x + w - 19, y + 5, m.shut);
        // detail card
        var dx = wide ? x + 8 + listW + 8 : x + 8, dy = wide ? y + 21 : ly + listH + 6;
        var dw = wide ? w - listW - 24 : w - 16, dh = y + h - dy - 8;
        TB.box(ctx, "ui/panel_light", dx, dy, dw, dh);
        if (d.sticker) {
          var sk = d.sticker, far = Math.min(sk.of, sk.n(st)), sy2 = dy + 38;
          game.drawSticker(ctx, sk, dx + 10, dy + 7);
          TB.text(ctx, TB.fit(sk.name, dw - 48, "b"), dx + 41, dy + 8, { font: "b" });
          TB.text(ctx, kn === 2 ? "Earned!" : sk.of > 1 ? far + " / " + sk.of : "Not yet", dx + 41, dy + 22, { color: kn === 2 ? TB.COL.green : TB.COL.inkSoft });
          TB.wrap(sk.desc, dw - 16).forEach(function (s, i2) { TB.text(ctx, s, dx + 8, sy2 + i2 * 10); far = sy2 + i2 * 10; });
          TB.text(ctx, (kn === 2 ? "It came with " : "Comes with ") + sk.gift + " biscuits.", dx + 8, far + 14, { color: TB.COL.goldDark });
          return;
        }
        if (!kn) {
          TB.text(ctx, "Not met yet", dx + 8, dy + 7, { font: "b", color: TB.COL.inkSoft });
          var zone = D.zoneNames[d.zone] || "the monastery";
          var hint = d.friend && game.friendHere && (!game.friendHere(d.id) || (TB.play.animal && !TB.play.animal(d.id))) ? "Not a tibbie, and not in the valley yet. Somebody new turns up now and then, as the pack grows."
            : d.friend ? "Not a tibbie. " + game.S("friends." + d.id + ".where", FRIEND_HINT[d.id] || "Somebody lives in the valley.")
            : d.zone === "caves" ? "Lost somewhere in the Dream Caves." : "Lives somewhere in " + zone + ".";
          TB.wrap(hint, dw - 16).forEach(function (s, i2) { TB.text(ctx, s, dx + 8, dy + 24 + i2 * 10, { color: TB.COL.inkSoft }); });
          return;
        }
        // a brave sticker in the card's corner, for anybody who was at the bottom of the Dream Caves when it went quiet
        var brave = !!(st.delve && st.delve.brave && st.delve.brave[d.id]);
        // the name has the corner to itself when it needs it (the twins' title on an upright phone): the sticker then sits lower
        var twinF = d.friend && d.twin && F[d.twin];
        var cardName = twinF && kn === 2 ? d.name + " and " + twinF.name : d.name;
        var low = brave && TB.measure(cardName, "b") > dw - 53 - 18;
        var nameW = dw - 53 - (brave && !low ? 18 : 0);
        if (brave) TB.spr(ctx, TB.has("delve2/sticker") ? "delve2/sticker" : "ui/i_star", dx + dw - 22, dy + (low ? 28 : 4), { tl: true });
        TB.box(ctx, "ui/slot", dx + 6, dy + 6, 36, 36, 4);
        function heartsRow() { var n = game.hearts(d.id); for (var q = 0; q < 5; q++) TB.spr(ctx, n >= 5 ? game.goldKey() : q < n ? "ui/i_heart" : "ui/i_heart_empty", dx + 47 + q * 9, dy + 31, { tl: true }); }
        if (d.friend) {
          var pk = TB.friendSpr(d.id, "portrait");
          if (TB.has(pk)) TB.spr(ctx, pk, dx + 8, dy + 8, { tl: true });
          else TB.text(ctx, "?", dx + 24, dy + 18, { font: "b", align: "center", color: TB.COL.dim });   // the art is not in yet
          var twin = d.twin && F[d.twin], pal = d.comesWith && F[d.comesWith];
          var nf = TB.measure(cardName, "b") > nameW ? "f" : "b";   // too long even so (a narrower phone): the smaller letters, never a cut name
          TB.text(ctx, TB.fit(cardName, nameW, nf), dx + 47, dy + (nf === "b" ? 6 : 8), { font: nf });
          TB.text(ctx, TB.fit(d.breed || "", dw - 53), dx + 47, dy + 20, { color: TB.COL.inkSoft });
          if (kn === 2) heartsRow();
        } else {
          TB.drawPortrait(ctx, d.coat, d.markings, dx + 8, dy + 8, kn === 2 ? "happy" : "neutral", d.id === "francois" ? null : d.age, TB.faceStyle(d));
          TB.text(ctx, d.name, dx + 47, dy + 6, { font: "b" });
          var coat = (D.coats[d.coat] || {}).name || d.coat;
          TB.text(ctx, d.id === "francois" ? TB.fit(coat + " · Head Lookout", dw - 53) : coat + (d.age === "pup" ? " pup" : d.age === "elder" ? " · elder" : ""), dx + 47, dy + 20, { color: TB.COL.inkSoft });
          if (kn === 2 && d.id !== "francois") heartsRow();
          else if (d.trait) TB.text(ctx, d.trait, dx + 47, dy + 31, { color: TB.COL.inkSoft });
        }
        var cy = dy + 46, tw = dw - 16, lines = [];
        function para(s, color) { if (s) TB.wrap(s, tw).forEach(function (l) { lines.push({ s: l, c: color }); }); }
        // what this one does in the Dream Caves, in full
        function move(id, name) {
          var P = TB.delve && TB.delve.powers && TB.delve.powers[id];
          return "In the caves: " + name + "." + (P && P.desc ? " " + P.desc + (P.best ? " " + P.best : "") : "");
        }
        function fill() {
          lines = [];
          if (d.friend) {
            para(game.S("friends." + d.id + ".book", ""));
            if (kn === 1) {
              if (d.want) para("Would like: " + (game.friendWantText ? game.friendWantText(d.id) : d.wantText), TB.COL.goldDark);
              else if (pal) para("Goes where " + pal.name + " goes.", TB.COL.goldDark);
            } else {
              if (twin) para(d.name + " and " + twin.name + " go everywhere together.");
              if (pal) para("Goes where " + pal.name + " goes.");
              para(st.followers.indexOf(d.id) >= 0 ? "Walking with you." : "", TB.COL.green);
              if (d.powerName) para(move(d.power, d.powerName), TB.COL.blue);
            }
          } else if (d.id === "francois") {
            para("Head Lookout. Likes green beans, cheese, turkey, walks, outdoor dining and ping pong. Dislikes hot-air balloons, thunder, fireworks and the vet. Executive producer.");
            para(st.followers.indexOf("francois") >= 0 ? "Walking with you." : "Loves a walk. Ask him.", TB.COL.green);
            para(move("f_dance", "The Tibbie Dance"), TB.COL.blue);
          } else if (kn === 1) {
            para(d.bio || "");
            para("Wants: " + game.wantText(d), TB.COL.goldDark);
          } else {
            para(d.bio || "");
            var tal = D.talents[d.talent];
            if (tal) para("Talent: " + tal.name + ". " + tal.desc, TB.COL.green);
            if (d.powerName) para(move(d.power, d.powerName), TB.COL.blue);
            if (d.fact) para(d.fact, TB.COL.inkSoft);
          }
          if (kn === 2 && d.id !== "francois") para(game.gold(d.id) ? "Gold heart: in the caves, that move starts at level 2." : "Five hearts make a gold heart. Say hello each day, or share a treat." + ((st.delve.deep20 || {})[d.twinOf || d.id] ? "" : " Or quiet floor 20 or deeper of the caves together: that is one whole heart."), TB.COL.goldDark);
          if (brave) para("Has a brave sticker from the bottom of the Dream Caves.", TB.COL.goldDark);
        }
        var btnH = touch ? 22 : 16;   // "Walk with me": a proper target for a thumb
        var maxL = Math.max(1, Math.floor((dh - 46 - (m.canWalk(d) || m.canOrder(d) ? btnH + 4 : 4)) / 10));
        fill();
        if (lines.length > maxL) { tw -= 10; fill(); } // room for the arrows
        if (m.dfor !== d.id) { m.dfor = d.id; m.dscroll = 0; }
        m.dmax = Math.max(0, lines.length - maxL);
        if (m.dscroll > m.dmax) m.dscroll = m.dmax;
        for (var li = 0; li < maxL && m.dscroll + li < lines.length; li++) { var ln = lines[m.dscroll + li]; TB.text(ctx, ln.s, dx + 8, cy + li * 10, { color: ln.c || TB.COL.ink }); }
        if (m.dmax) {
          ui.scrollZone(dx, cy - 2, dw, maxL * 10 + 4, 10, m.textBy);
          ui.scrollArrows(ctx, dx + dw - 13, cy, cy + maxL * 10 - 9, m.dscroll > 0, m.dscroll < m.dmax, function (dir) {
            if (m.textBy(dir * Math.max(1, maxL - 1))) TB.sfx("move");
          });
        }
        if (m.canWalk(d)) {
          var on = st.followers.indexOf(d.id) >= 0;
          var two = m.canOrder(d), bw = two ? Math.floor((dw - 20) / 2) : dw - 16;
          TB.button(ctx, on ? "Stay home" : "Walk with me", dx + 8, dy + dh - btnH - 5, bw, m.toggle, { h: btnH });
          if (two) TB.button(ctx, touch ? "Order" : "Order (Q)", dx + 12 + bw, dy + dh - btnH - 5, bw, m.order, { h: btnH });
        } else if (m.canOrder(d)) TB.button(ctx, touch ? "Order" : "Order (Q)", dx + 8, dy + dh - btnH - 5, dw - 16, m.order, { h: btnH });   // (François, on his walk)
      },
    };
    ui.push(m);
  };

  // ---------------------------------------------------------------- postcard
  screens.postcard = function () {
    var src = view.canvas, scale = 4;
    var band = 14;
    var c = document.createElement("canvas");
    c.width = src.width * scale; c.height = (src.height + band) * scale;
    var small = document.createElement("canvas");
    small.width = src.width; small.height = src.height + band;
    var g = small.getContext("2d");
    // redraw the scene without the HUD
    var busy = TB.play.cutscene;
    TB.play.cutscene = true; ui.beginFrame();
    TB.play.draw(g);
    TB.play.cutscene = busy;
    g.fillStyle = "#2b1d2a"; g.fillRect(0, src.height, src.width, band);
    TB.text(g, "Little Lions", 5, src.height + 3, { color: TB.COL.gold });
    // the caption has to share the band with the title: drop the address, then the name, when the view is narrow
    var cap = TB.state.name + " · day " + TB.state.day, capRoom = src.width - TB.measure("Little Lions") - 18;
    if (TB.measure(cap + " · jeffmentch.com/tibbies") <= capRoom) cap += " · jeffmentch.com/tibbies";
    else if (TB.measure(cap) > capRoom) cap = "day " + TB.state.day;
    TB.text(g, cap, src.width - 5, src.height + 3, { align: "right", color: TB.COL.cream });
    var x = c.getContext("2d");
    x.imageSmoothingEnabled = false;
    x.drawImage(small, 0, 0, c.width, c.height);
    try {
      c.toBlob(function (blob) {
        if (!blob) return;
        var a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = "little-lions-postcard.png";
        document.body.appendChild(a); a.click(); document.body.removeChild(a);
        setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000);
        TB.toast("Postcard saved.", "items/camera", 2.5);
        TB.sfx("select");
      });
    } catch (e) { TB.toast("Could not save a postcard here.", null, 2.5); }
  };

  // ---------------------------------------------------------------- the Sunset Watch
  // The whole pack on the wall, seen from behind, watching the sun go down. The dedication fades in over it.
  function mixHex(a, b, t) {
    var pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16);
    var r = Math.round(TB.lerp(pa >> 16, pb >> 16, t)), g = Math.round(TB.lerp((pa >> 8) & 255, (pb >> 8) & 255, t)), bl = Math.round(TB.lerp(pa & 255, pb & 255, t));
    return "rgb(" + r + "," + g + "," + bl + ")";
  }
  var SKY_A = ["#5a6fb8", "#8a7fc0", "#c488b4", "#ee9a8c", "#f8b878", "#fcd890", "#fff0b8"];
  var SKY_B = ["#1e1c44", "#2c2658", "#46306c", "#6c3c78", "#9c4c78", "#cc6c6c", "#f09a68"];

  // One sprite as a flat silhouette on its own small canvas, recoloured in place when the colour changes.
  // (TB.tinted keeps a recoloured copy of the whole sheet for every colour, and the sunset passes through hundreds.)
  function silhouette(slot, key, color) {
    var f = TB.frame(key);
    if (!f) return null;
    if (!slot.c) { slot.c = document.createElement("canvas"); slot.c.width = f.w; slot.c.height = f.h; slot.color = null; }
    if (slot.color !== color) {
      var x = slot.c.getContext("2d");
      x.globalCompositeOperation = "source-over";
      x.clearRect(0, 0, f.w, f.h);
      x.drawImage(f.img, f.x, f.y, f.w, f.h, 0, 0, f.w, f.h);
      x.globalCompositeOperation = "source-in";
      x.fillStyle = color;
      x.fillRect(0, 0, f.w, f.h);
      slot.color = color;
    }
    return slot.c;
  }

  screens.dedication = function (onDone) {
    var lines = (D.script && D.script.dedication) || ["For François.", "He kept watch."];
    var st = TB.state;
    // who is on the wall: the pack, with François and you in the middle
    var pack = (D.roster || []).filter(function (r) { return st.pack[r.id]; }).map(function (r) { return { coat: r.coat, markings: r.markings, pup: r.age === "pup" }; });
    var left = pack.slice(0, Math.ceil(pack.length / 2)), right = pack.slice(Math.ceil(pack.length / 2));
    var row = left.concat([{ coat: TB.FRANCOIS.coat, markings: TB.FRANCOIS.markings, fr: true }, { coat: st.coat, markings: TB.playerMarkings(), me: true }], right);
    // The friends who have come home, in the pictures they already have, which face the viewer: the lions
    // watch the sun and the friends keep the road. The cats sit on the wall between lions (the brothers side
    // by side, Calpurnia at the end Braxton is under); the dogs sit in a row at the foot of the wall, the
    // mastiffs at the ends. Only those the player has, and only those whose pictures are in the sheets.
    var F = D.friends || {};
    function home(id) { return !!F[id] && game.friendIn(id) && TB.has(TB.friendSpr(id, "sit_0")); }
    var FOOT = ["gonpo", "sam", "mochi", "fluff", "hana", "braxton"];
    var foot = FOOT.slice(0, 3).filter(home)
      .concat((D.friendIds || []).filter(function (id) { return !F[id].cat && FOOT.indexOf(id) < 0 && home(id); }))
      .concat(FOOT.slice(3).filter(home))
      .map(function (id) {
        var f = TB.frame(TB.friendSpr(id, "sit_0")), toy = id === "fluff" && TB.has(TB.friendSpr(id, "toy"));
        return { id: id, l: f.ax - 2, r: f.w - f.ax - 2 + (toy ? 8 : 0), w: f.w, h: f.h, toy: toy, x: 0 };
      });
    var tallest = 0;
    foot.forEach(function (e) { tallest = Math.max(tallest, e.h); });
    var twins = ["leo", "sprinkles"].filter(home).map(function (id) { return { cat: id }; });
    var kiko = home("kiko") ? { cat: "kiko" } : null, cal = home("calpurnia") ? { cat: "calpurnia" } : null;
    // the cats take places in a row of lions (the front one, if there are two): the brothers a little left
    // of the middle, Kiko a little right of it, Calpurnia one from the right-hand end
    function seatCats(seg) {
      var L = seg.length, mid = Math.ceil(L / 2), i;
      for (i = 0; i < L; i++) if (seg[i].fr) mid = i + 1;
      // from the right, so that the places further left keep their numbers
      if (cal) seg.splice(Math.max(Math.min(1, L), L - 1), 0, cal);
      if (kiko) seg.splice(Math.max(Math.min(1, L), Math.min(L - 1, mid + 3)), 0, kiko);
      if (twins.length) Array.prototype.splice.apply(seg, [Math.max(Math.min(1, L), mid - 3), 0].concat(twins));
      return seg;
    }
    // lay a list of friends out between two x's. align: -1 from the left, 1 up to the right, 0 in the middle.
    // Each takes the room its picture needs; they close up (and overlap a little) if there is not enough.
    function spread(list, from, to, align) {
      var total = 0, n = list.length;
      list.forEach(function (e) { total += e.l + e.r; });
      var gap = n > 1 ? TB.clamp((to - from - total) / (n - 1), -5, 4) : 0, width = total + gap * (n - 1);
      var x = align < 0 ? from : align > 0 ? to - width : (from + to - width) / 2;
      list.forEach(function (e) { e.x = Math.round(x + e.l); x += e.l + e.r + gap; });
    }
    // would they fit in that much room, closed up as far as they will go?
    function fits(list, room) {
      var total = 0;
      list.forEach(function (e) { total += e.l + e.r; });
      return total - 5 * Math.max(0, list.length - 1) <= room;
    }
    var CREDIT = "@francois_xr";
    var stars = [];
    var sr = TB.rng(77);
    for (var i = 0; i < 46; i++) stars.push({ x: sr(), y: sr() * 0.5, k: sr() < 0.3 ? 1 : 0, tw: sr() * 6 });
    var total = 3.5 + lines.length * 2.3;
    var farSlot = {}, nearSlot = {};
    var m = {
      kind: "dedication", t: 0,
      update: function (dt) { m.t += dt; if (m.t > total && (input.pressed("confirm") || input.pressed("cancel"))) { input.consume("confirm"); input.consume("cancel"); m.done(); } },
      tapOutside: function () { if (m.t > total) m.done(); },
      done: function () { if (m.gone) return; m.gone = true; ui.pop(m); if (onDone) onDone(); },
      draw: function (ctx) {
        var w = view.w, h = view.h, t = m.t;
        var p = TB.clamp(t / 34, 0, 1);            // how far the sun has gone
        var horizon = Math.round(h * 0.66);
        // sky
        var bh = Math.ceil(horizon / SKY_A.length);
        for (var i = 0; i < SKY_A.length; i++) { ctx.fillStyle = mixHex(SKY_A[i], SKY_B[i], p); ctx.fillRect(0, i * bh, w, bh + 1); }
        // stars come out
        if (p > 0.25) stars.forEach(function (s) {
          var a = TB.clamp((p - 0.25) * 2.2, 0, 1) * (0.55 + 0.45 * Math.sin(t * 1.3 + s.tw));
          TB.spr(ctx, "chars/star_" + s.k, Math.round(s.x * w), Math.round(s.y * horizon), { tl: true, alpha: a });
        });
        // the sun, going down behind the far mountains
        var cx = Math.round(w / 2);
        var sy = Math.round(horizon - 58 + p * 62);
        ctx.fillStyle = "rgba(255,236,170,0.16)"; ctx.beginPath(); ctx.arc(cx, sy - 12, 26, 0, 6.3); ctx.fill();
        ctx.fillStyle = "rgba(255,236,170,0.2)"; ctx.beginPath(); ctx.arc(cx, sy - 12, 18, 0, 6.3); ctx.fill();
        TB.spr(ctx, "chars/sun", cx, sy);
        // mountains as dusk silhouettes
        var far = silhouette(farSlot, "chars/mountain_far", mixHex("#7a5a98", "#2a2250", p)), near = silhouette(nearSlot, "chars/mountain_near", mixHex("#4c3a70", "#191430", p));
        if (far) for (var mx = -40; mx < w; mx += 160) ctx.drawImage(far, mx, horizon - 64 + 14);
        if (near) for (mx = -110; mx < w; mx += 160) ctx.drawImage(near, mx, horizon - 48 + 12);
        ctx.fillStyle = mixHex("#3c3058", "#141026", p); ctx.fillRect(0, horizon + 10, w, h - horizon);
        // how the lookouts fall into rows (a narrow screen takes two or more), and so where the wall's stones end
        var n = row.length + twins.length + (kiko ? 1 : 0) + (cal ? 1 : 0), perRow = Math.max(3, Math.floor((w - 12) / 13));
        var rows = Math.ceil(n / perRow), per = Math.ceil(row.length / rows), segs = [], r;
        for (r = 0; r < rows; r++) {
          if (rows === 1) segs.push(row.slice());
          else if (rows === 2) segs.push(r === 0 ? row.filter(function (d, j) { return j % 2 === 1 || d.fr || d.me; }) : row.filter(function (d, j) { return j % 2 === 0 && !d.fr && !d.me; }));
          else segs.push(row.slice(r * per, (r + 1) * per));
        }
        seatCats(segs[rows - 1]);
        // the wall. With friends at its foot it has a foot: the grey base course, and a strip of grass for them to sit on.
        // They sit above the line the credit is written on if the screen is tall enough for that, and otherwise
        // on the bottom edge, in two groups either side of it.
        var wy = horizon + 8, lionsEnd = Math.max(wy + 20, wy + 12 + (rows - 1) * 9);   // under the crenels, and under the front row's feet
        var credit = TB.measure(CREDIT) / 2 + 7, hintW = TB.measure(input.touch ? "tap" : "Enter") + 10, half = Math.ceil(foot.length / 2);
        var above = h - 19 - tallest >= lionsEnd + 2 || !fits(foot.slice(0, half), cx - credit - 2) || !fits(foot.slice(half), w - hintW - cx - credit);
        var base = above ? h - 19 : h - 3, gy = base - 5;
        for (var x = 0; x < w; x += 16) {
          TB.spr(ctx, "structures/wall_top", x, wy, { tl: true });
          TB.spr(ctx, "structures/wall_face_top", x, wy + 16, { tl: true });
          for (var yy = wy + 32; yy < h; yy += 16) TB.spr(ctx, "structures/wall_face", x, yy, { tl: true });
          TB.spr(ctx, "structures/wall_crenel", x, wy + 12, { tl: true });
          if (foot.length) {
            if (TB.has("structures/wall_face_base") && gy - 16 >= wy + 20) TB.spr(ctx, "structures/wall_face_base", x, gy - 16, { tl: true });
            for (yy = gy; yy < h; yy += 16) TB.spr(ctx, "terrain/grass_" + ((x / 16 + (yy - gy) / 16) % 2 ? 1 : 0), x, yy, { tl: true });
          }
        }
        if (foot.length) { ctx.fillStyle = "rgba(43,29,42,0.28)"; ctx.fillRect(0, gy, w, 3); }
        // the lookouts, from behind, and the cats among them, looking wherever cats look
        var key = TB.has("tibbie/sit_up") ? "tibbie/sit_up" : "tibbie/up_idle";
        for (r = 0; r < rows; r++) {
          var seg = segs[r];
          var gap = Math.min(15, (w - 14) / Math.max(1, seg.length)), span = (seg.length - 1) * gap, c = (seg.length - 1) / 2;
          // François and you stay under the sun: the row is hung from the place between you, as far as the screen allows
          for (var j = 0; j < seg.length; j++) if (seg[j].fr) c = j + 0.5;
          var x0 = span > w - 14 ? cx - span / 2 : TB.clamp(cx - c * gap, 7, w - 7 - span);
          var dy = wy + 10 + r * 9, d, dx;
          for (j = 0; j < seg.length; j++) {
            d = seg[j]; dx = Math.round(x0 + j * gap);
            if (d.cat) continue;
            var hop = d.fr || d.me ? 0 : (Math.sin(t * 0.7 + j * 1.9 + r) > 0.985 ? -1 : 0);
            ctx.fillStyle = "rgba(28,20,32,0.3)"; ctx.fillRect(dx - 7, dy - 3, 14, 3);
            var k2 = d.pup && TB.has("tibbie/pup_up_idle") ? "tibbie/pup_up_idle" : key;
            if (d.me && st.as) TB.look.draw(ctx, TB.look.mine(st), "sit", "down", t, dx, dy, false, { shadow: false });
            else TB.spr(ctx, k2, dx, dy + hop, { img: TB.coatImage(d.coat, d.markings) });
          }
          // (a cat is narrower than a lion: drawn after the row, so that no lion's shoulder is across her)
          for (j = 0; j < seg.length; j++) {
            d = seg[j]; dx = Math.round(x0 + j * gap);
            if (!d.cat) continue;
            var ck = TB.friendSpr(d.cat, "sit_" + (Math.floor(t * 1.3 + j * 0.7) % 5 === 0 ? 1 : 0));
            ctx.fillStyle = "rgba(28,20,32,0.3)"; ctx.fillRect(dx - 5, dy - 2, 11, 2);
            TB.spr(ctx, TB.has(ck) ? ck : TB.friendSpr(d.cat, "sit_0"), dx, dy);
          }
        }
        // the friends at the foot of the wall, keeping the road
        if (foot.length) {
          if (above) spread(foot, 3, w - 3, 0);
          else {
            spread(foot.slice(0, half), 2, cx - credit, 1);
            spread(foot.slice(half), cx + credit, w - hintW, -1);
          }
          // the big ones first, so that where they have had to close up it is the small ones who are in front
          foot.slice().sort(function (a, b) { return b.h - a.h; }).forEach(function (e, j) {
            var hw = Math.floor(e.w / 2) - 3, fk = TB.friendSpr(e.id, "sit_" + (Math.floor(t * 1.1 + j * 0.6) % 2));
            ctx.fillStyle = "rgba(28,20,32,0.3)";
            ctx.fillRect(e.x - hw, base - 1, hw * 2, 3);
            if (e.toy) { ctx.fillRect(e.x + hw + 3, base, 7, 1); TB.spr(ctx, TB.friendSpr(e.id, "toy"), e.x + hw + 6, base); }
            TB.spr(ctx, TB.has(fk) ? fk : TB.friendSpr(e.id, "sit_0"), e.x, base);
          });
        }
        // dusk settles over everything
        ctx.fillStyle = "rgba(60,30,80," + (0.1 + p * 0.3) + ")"; ctx.fillRect(0, horizon + 4, w, h - horizon);
        ctx.fillStyle = "rgba(255,170,90," + 0.1 * (1 - p) + ")"; ctx.fillRect(0, 0, w, h);
        // fade in from black
        if (t < 2) { ctx.fillStyle = "rgba(20,12,24," + (1 - t / 2) + ")"; ctx.fillRect(0, 0, w, h); }
        // the dedication
        var y = Math.max(10, Math.round(h * 0.1));
        lines.forEach(function (l, i) {
          var la = TB.clamp((t - 3.5 - i * 2.3) / 1.6, 0, 1);
          if (la <= 0) return;
          var wl = TB.wrap(l, Math.min(w - 20, 250), i === 0 ? "b" : "f");
          wl.forEach(function (s2) {
            TB.text(ctx, s2, cx, y, { align: "center", font: i === 0 ? "b" : "f", color: i === 0 ? TB.COL.gold : TB.COL.cream, shadow: TB.COL.plum, alpha: la });
            y += i === 0 ? 17 : 11;
          });
          y += 3;
        });
        if (t > total) {
          TB.text(ctx, CREDIT, cx, h - 13, { align: "center", color: TB.COL.cream, shadow: TB.COL.plum, alpha: Math.min(0.8, (t - total) / 2) });
          if (Math.floor(t * 1.4) % 2 === 0) TB.text(ctx, input.touch ? "tap" : "Enter", w - 6, h - 13, { align: "right", color: TB.COL.dim, alpha: 0.8 });
        }
        ui.hot(0, 0, w, h, function () { if (m.t > total) m.done(); });
      },
    };
    ui.push(m);
  };

  // ---------------------------------------------------------------- title
  var title = (TB.title = { t: 0, clouds: [], dogs: [] });

  title.enter = function () {
    title.t = 0;
    // a valley that is still in memory counts, even when the browser refused to store it
    title.hasSave = TB.store.exists() || !!(TB.state && TB.state.started);
    title.clouds = [];
    for (var i = 0; i < 5; i++) title.clouds.push({ x: Math.random() * 400, y: 8 + Math.random() * 50, v: 3 + Math.random() * 4, k: i % 2 });
    if (TB.audio && TB.audio.music) TB.audio.music("title");
    ui.clear();
    title.menuOpen = false;
  };

  title.openMenu = function () {
    if (title.menuOpen || ui.busy()) return;
    title.menuOpen = true;
    var items = [];
    if (title.hasSave) items.push({ label: "Continue", onPick: function () { if (!TB.store.failed && TB.store.exists()) TB.store.load(); TB.setScene(TB.play); } });
    items.push({ label: "New game", onPick: function () {
      if (TB.store.games().length >= TB.store.MOST) { TB.say(["There is room for " + TB.store.MOST + " games. Delete one first, under Saved games."], { onDone: function () { title.menuOpen = false; savedGames(); } }); return; }
      newGame();   // (the old one is kept: see begin)
    } });
    items.push({ label: "Saved games", onPick: savedGames });
    items.push({ label: "About", onPick: function () {
      title.menuOpen = false;
      TB.say(["Little Lions is a small game about Tibetan spaniels.", "It was made for François, a tibbie who kept watch over his people for many years.", "If you have ever loved one of these little lions, this is for you too."]);
    } });
    // the title's own menu: there is nothing behind it to go back to, so it has no close box and a stray tap does not shut it
    TB.menu({ desc: false, width: 110, y: Math.round(view.h * 0.62), items: items, noCancel: true });
  };

  // Nothing is forgotten until the name has been given: the designer can be backed out of (to the title),
  // and the name card has a Back button (to the designer, as it was left).
  function begin(set, back) {
    TB.askName(set.as || (set.markings && set.markings.breed) ? "What is your name?" : "What is your name, little lion?", "", function (name) {
      set.named = name;
      if (!title.hasSave || TB.store.keep()) { start(!!title.hasSave); return; }
      // this browser would not keep the old one as well
      TB.confirm("No room to keep the old game too. Start over?", "Start over", "Keep it", function (yes) { title.menuOpen = false; if (yes) start(false); });
    }, back);
    function start(kept) {
      var name = set.named, was = TB.state && TB.state.name;
      TB.store.reset();
      var st = TB.state;
      TB.mode.begin(st, set.mode);
      if (TB.net) TB.net.want = null;   // (a new game is a new player on the boards: net.js)
      st.coat = set.coat || "cream"; st.markings = set.markings || {}; st.as = set.as || null; st.tint = set.tint || null;
      st.name = name || "Pup";
      st.started = true;
      title.menuOpen = false;
      TB.setScene(TB.play);
      if (kept) TB.toast((was || "Your old game") + (was ? "'s game" : "") + " is kept. Find it under Saved games on the title screen.", "ui/i_paw", 7);
    }
  }
  // the games there are: play another, export or upload one, or delete one
  function ago(t) {
    var a = new Date(t || 0), b = new Date(), d = Math.round((new Date(b.getFullYear(), b.getMonth(), b.getDate()) - new Date(a.getFullYear(), a.getMonth(), a.getDate())) / 86400000);
    return d <= 0 ? "today" : d === 1 ? "yesterday" : d + " days ago";
  }
  function about(st) {
    var n = Object.keys(st.pack || {}).length, best = (st.delve && st.delve.best) || 0;
    return (TB.mode.story(st) ? "Story game. " : "") + "Pack of " + n + ". " + (best ? "Deepest floor " + best + ". " : "") + "Last played " + ago(st.lastSeen) + ".";
  }
  function savedGames() {
    title.menuOpen = true;
    function back() { title.menuOpen = false; title.openMenu(); }
    function play() { title.menuOpen = false; TB.setScene(TB.play); }
    function upload() {
      if (TB.store.games().length >= TB.store.MOST) { TB.say(["There is room for " + TB.store.MOST + " games. Delete one first."], { onDone: savedGames }); return; }
      TB.askFile("Choose a game you exported before.", function (text) {
        var r = text === null ? { why: "file" } : TB.store.fromFile(text);
        if (r.ok) { TB.won(r.st); TB.sfx("heart"); TB.toast(r.st.name + "'s game is here. Pick it to play.", "ui/i_paw", 5); savedGames(); }
        else TB.say([r.why === "room" ? "This browser has no room for another game." : "That is not a Little Lions game, or the file is damaged. Nothing was changed."], { onDone: savedGames });
      }, savedGames);
    }
    var none = !TB.store.games().length;
    TB.menu({
      title: "Saved games", width: 186, onCancel: back, sub: none ? "No saved games yet." : null, titleRight: function () { return TB.store.games().length + " of " + TB.store.MOST; },
      items: TB.store.games().map(function (g) {
        var who = g.st.name || "Pup";
        return { label: who, right: "Day " + (g.st.day || 1), icon: g.now ? "ui/i_check" : "ui/i_paw", iconDx: 3, iconDy: 4, desc: about(g.st) + (g.now ? " This is the one Continue opens." : ""), onPick: function () {
          TB.menu({ title: who, width: 186, onCancel: savedGames, sub: about(g.st), items: [
            { label: "Play this one", desc: g.now ? "The one Continue opens." : "The game you have now is kept too.", onPick: function () {
              if (g.now) { if (!TB.store.failed) TB.store.load(); play(); return; }
              if (TB.store.swap(g.id)) play(); else TB.say(["This browser has no room to change games just now. Nothing is lost."], { onDone: back });
            } },
            { label: "Export", desc: "Saves a file to keep, or to play somewhere else.", keep: true, onPick: function () { exportGame(g.st); } },
            { label: "Delete", desc: "This game is gone for good.", onPick: function () {
              TB.confirm("Delete " + who + "'s game for good?", "Delete", "Keep it", function (yes) {
                if (yes) { TB.store.letGo(g.id); title.hasSave = TB.store.exists() || !!(TB.state && TB.state.started); }
                savedGames();
              });
            } },
            { label: "Back", onPick: savedGames },
          ] });
        } };
      }).concat([{ label: "Upload a game", icon: "items/letter", desc: "Bring in a game from a file you exported.", onPick: upload }, { label: "Back", onPick: back }]),
    });
  }
  function newGame() {
    title.menuOpen = true;
    if (TB.mode.ON) kindOfGame("normal");
    else newLook(null, function () { title.menuOpen = false; }, "normal");
  }
  // The first card of a new game: Normal or Story. It is said here, once, and is that game's for good.
  function kindOfGame(on) {
    var S = TB.game.S;
    function go(kind) {
      // (every tibbie has been brought home once: come back as anybody. The game you had is kept: see begin)
      return function () { newLook(null, function () { kindOfGame(kind); }, kind); };
    }
    var m = TB.menu({
      title: S("mode.ask", "How do you want to play?"), width: 210,
      sub: S("mode.keep", "You cannot change this later. To change it, start a new game."),
      items: [
        { label: "Normal", icon: "items/star", desc: S("mode.normal", "The full game. Your scores can go on the score board."), onPick: go("normal") },
        { label: "Story", icon: "items/book", desc: S("mode.story", "A lot easier, with more to find. For anyone who is here for the tibbies and the tale. Scores stay off the score board."), onPick: go("story") },
      ],
      onCancel: function () { title.menuOpen = false; },
    });
    if (on === "story") m.sel = 1;
  }
  function newLook(was, back, kind) {
    was = was || { coat: "cream", markings: { bib: true } };
    was.any = TB.won();
    TB.look.design(was, function (r) { r.mode = kind; begin(r, function () { newLook(r, back, kind); }); }, back);
  }

  title.exit = function () { ui.clear(); };

  title.update = function (dt) {
    title.t += dt;
    title.clouds.forEach(function (c) { c.x += c.v * dt; if (c.x > view.w + 60) { c.x = -60; c.y = 8 + Math.random() * 50; } });
    if (!ui.busy() && title.t > 0.6) {
      if (input.pressed("confirm") || input.taps.length) title.openMenu();
    }
  };

  title.draw = function (ctx) {
    var w = view.w, h = view.h, t = title.t;
    // sky
    var bands = ["#6cb6e8", "#84c4ee", "#a0d2f2", "#bfe0f5", "#dcecf4", "#f6ecd8"];
    var bh = Math.ceil((h * 0.62) / bands.length);
    for (var i = 0; i < bands.length; i++) { ctx.fillStyle = bands[i]; ctx.fillRect(0, i * bh, w, bh + 1); }
    TB.spr(ctx, "chars/sun", w - 40, 34);
    // mountains
    var horizon = Math.round(h * 0.62);
    for (var mx = -((t * 1.2) % 160); mx < w; mx += 160) TB.spr(ctx, "chars/mountain_far", mx, horizon - 64 + 12, { tl: true });
    title.clouds.forEach(function (c) { TB.spr(ctx, "chars/cloud_" + c.k, Math.round(c.x), Math.round(c.y), { tl: true }); });
    for (mx = -((t * 3) % 160); mx < w; mx += 160) TB.spr(ctx, "chars/mountain_near", mx, horizon - 48 + 8, { tl: true });
    // the wall
    ctx.fillStyle = "#5fb04a"; ctx.fillRect(0, horizon, w, h - horizon);
    var wy = horizon + 6;
    for (var x = 0; x < w; x += 16) {
      TB.spr(ctx, "structures/wall_top", x, wy, { tl: true });
      TB.spr(ctx, "structures/wall_face_top", x, wy + 16, { tl: true });
      for (var yy = wy + 32; yy < h; yy += 16) TB.spr(ctx, "structures/wall_face", x, yy, { tl: true });
      TB.spr(ctx, "structures/wall_crenel", x, wy + 12, { tl: true });
    }
    // lookouts on the wall: François and friends
    var coats = [[TB.FRANCOIS.coat, TB.FRANCOIS.markings], ["black", { bib: true }], ["cream", { bib: true }], ["parti", { mask: true }], ["sable", { mask: true, bib: true }], ["white", {}], ["blacktan", { socks: true }], ["gold", { mask: true, socks: true, bib: true }], ["red", { mask: true, bib: true }]];
    var n = Math.min(coats.length, Math.floor(w / 34));
    var cx = Math.round(w / 2);
    for (i = 0; i < n; i++) {
      var off = (i === 0 ? 0 : Math.ceil(i / 2) * 30 * (i % 2 ? -1 : 1));
      var key = i === 0 ? "tibbie/sit_down" : (Math.floor(t * 0.5 + i) % 5 === 0 && TB.has("tibbie/sit_down_wag_0") ? "tibbie/sit_down_wag_" + (Math.floor(t * 6) % 2) : "tibbie/sit_down");
      ctx.fillStyle = "rgba(28,20,32,0.25)"; ctx.fillRect(cx + off - 7, wy + 9, 14, 3);
      TB.spr(ctx, key, cx + off, wy + 12, { img: TB.coatImage(coats[i][0], coats[i][1]) });
    }
    // logo
    var ly = Math.round(h * 0.1 + Math.sin(t * 1.2) * 2);
    if (TB.has("ui/logo")) TB.spr(ctx, "ui/logo", cx - 88, ly, { tl: true });
    else TB.text(ctx, "LITTLE LIONS", cx, ly + 20, { font: "b", align: "center", color: TB.COL.gold, shadow: "#7a2530" });
    if (TB.has("ui/logo_sub")) TB.spr(ctx, "ui/logo_sub", cx - 60, ly + 66, { tl: true });
    else TB.text(ctx, "a Tibetan spaniel game", cx, ly + 66, { align: "center", color: TB.COL.cream, shadow: TB.COL.plum });
    if (!ui.busy() && Math.floor(t * 1.6) % 2 === 0) TB.text(ctx, input.touch ? "Tap to begin" : "Press Enter or click", cx, Math.round(h * 0.62) - 14, { align: "center", color: TB.COL.cream, shadow: TB.COL.plum });
    TB.text(ctx, "v" + TB.VERSION, w - 5, h - 23, { align: "right", color: TB.COL.cream, shadow: TB.COL.plum });
    TB.text(ctx, "for François", w - 5, h - 12, { align: "right", color: TB.COL.cream, shadow: TB.COL.plum });
    if (!ui.busy()) ui.hot(0, 0, w, h, function () { title.openMenu(); });
  };
})();
