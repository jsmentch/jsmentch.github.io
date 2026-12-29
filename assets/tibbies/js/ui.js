/* Little Lions: bitmap text, 9-slice panels, dialogue, menus, toasts. */
(function () {
  "use strict";
  var TB = window.TB;
  var view = TB.view;

  TB.COL = {
    ink: "#3a2530", inkSoft: "#6b4a4a", cream: "#fff4dc", gold: "#f2c040", goldDark: "#c48422",
    red: "#d24f40", green: "#3f8f45", blue: "#3a55b0", dim: "#a8997f", white: "#ffffff", plum: "#2b1d2a",
    pink: "#f29ab0",
  };

  TB.sfx = function (name, opt) { if (TB.audio && TB.audio.play) { try { TB.audio.play(name, opt); } catch (e) {} } };

  // ---------------------------------------------------------------- text
  function fontMeta(font) {
    var sh = TB.sheets.font;
    var m = sh && sh.meta && sh.meta.font;
    if (font === "b") return (m && m.bold) || { h: 12, base: 10 };
    return (m && m.body) || { h: 9, base: 7 };
  }
  TB.fontH = function (font) { return fontMeta(font).h; };

  function glyph(font, cp) {
    var sh = TB.sheets.font;
    if (!sh) return null;
    return sh.frames[font + "_" + cp] || sh.frames[font + "_63"] || null;
  }

  TB.measure = function (str, font) {
    font = font || "f";
    str = String(str);
    if (!TB.sheets.font) return str.length * 5;
    var w = 0;
    for (var i = 0; i < str.length; i++) {
      var g = glyph(font, str.charCodeAt(i));
      w += (g ? g.w : 3) + 1;
    }
    return Math.max(0, w - 1);
  };

  // opts: color, font ("f" body, "b" bold), align, shadow (colour), alpha
  TB.text = function (ctx, str, x, y, opts) {
    opts = opts || {};
    str = String(str);
    var font = opts.font || "f";
    var color = opts.color || TB.COL.ink;
    var w = TB.measure(str, font);
    if (opts.align === "center") x -= Math.floor(w / 2);
    else if (opts.align === "right") x -= w;
    x = Math.round(x); y = Math.round(y);
    if (!TB.sheets.font) {
      ctx.font = (font === "b" ? "bold 9px" : "8px") + " monospace";
      ctx.textBaseline = "top";
      ctx.fillStyle = color;
      ctx.fillText(str, x, y);
      return w;
    }
    if (opts.alpha !== undefined) ctx.globalAlpha = opts.alpha;
    if (opts.shadow) run(ctx, str, x + 1, y + 1, font, opts.shadow);
    run(ctx, str, x, y, font, color);
    if (opts.alpha !== undefined) ctx.globalAlpha = 1;
    return w;
  };

  function run(ctx, str, x, y, font, color) {
    var img = TB.tinted("font", color);
    for (var i = 0; i < str.length; i++) {
      var g = glyph(font, str.charCodeAt(i));
      if (!g) { x += 4; continue; }
      if (g.w > 0) ctx.drawImage(img, g.x, g.y, g.w, g.h, x, y, g.w, g.h);
      x += g.w + 1;
    }
  }

  TB.wrap = function (str, maxW, font) {
    var out = [];
    String(str).split("\n").forEach(function (para) {
      var words = para.split(" "), line = "";
      for (var i = 0; i < words.length; i++) {
        // a word nobody writes (a long howl in the guest book) is cut where the line ends
        while (words[i].length > 16 && maxW > 20 && TB.measure(words[i], font) > maxW) {
          var k = words[i].length - 1;
          while (k > 1 && TB.measure(words[i].slice(0, k), font) > maxW) k--;
          if (line) { out.push(line); line = ""; }
          out.push(words[i].slice(0, k)); words[i] = words[i].slice(k);
        }
        var test = line ? line + " " + words[i] : words[i];
        if (TB.measure(test, font) <= maxW || !line) line = test;
        else { out.push(line); line = words[i]; }
      }
      out.push(line);
    });
    return out;
  };

  // ---------------------------------------------------------------- panels
  // 9-slice: key is a square frame, c = corner size.
  // the selected row in a list: a soft gold bar with a darker rim
  TB.hilite = function (ctx, x, y, w, h) {
    x = Math.round(x); y = Math.round(y); w = Math.round(w); h = Math.round(h);
    ctx.fillStyle = "#f6d98a"; ctx.fillRect(x + 1, y, w - 2, h); ctx.fillRect(x, y + 1, w, h - 2);
    ctx.fillStyle = "#c48422"; ctx.fillRect(x + 1, y + h - 1, w - 2, 1);
    ctx.fillStyle = "#fff0c0"; ctx.fillRect(x + 1, y, w - 2, 1);
  };

  TB.box = function (ctx, key, x, y, w, h, c) {
    x = Math.round(x); y = Math.round(y); w = Math.round(w); h = Math.round(h);
    var f = TB.frame(key);
    if (!f) {
      ctx.fillStyle = key.indexOf("dark") >= 0 ? "#2b1d2a" : "#e8decb";
      ctx.fillRect(x, y, w, h);
      ctx.strokeStyle = "#6b4430"; ctx.lineWidth = 1;
      ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
      return;
    }
    c = c || Math.floor(f.w / 3);
    var m = f.w - 2 * c, mh = f.h - 2 * c;
    var cw = Math.min(c, Math.floor(w / 2)), ch = Math.min(c, Math.floor(h / 2));
    var i = f.img, sx = f.x, sy = f.y;
    // centre and edges (stretched), then corners
    if (w > 2 * cw && h > 2 * ch) ctx.drawImage(i, sx + c, sy + c, m, mh, x + cw, y + ch, w - 2 * cw, h - 2 * ch);
    if (w > 2 * cw) {
      ctx.drawImage(i, sx + c, sy, m, c, x + cw, y, w - 2 * cw, ch);
      ctx.drawImage(i, sx + c, sy + f.h - c, m, c, x + cw, y + h - ch, w - 2 * cw, ch);
    }
    if (h > 2 * ch) {
      ctx.drawImage(i, sx, sy + c, c, mh, x, y + ch, cw, h - 2 * ch);
      ctx.drawImage(i, sx + f.w - c, sy + c, c, mh, x + w - cw, y + ch, cw, h - 2 * ch);
    }
    ctx.drawImage(i, sx, sy, c, c, x, y, cw, ch);
    ctx.drawImage(i, sx + f.w - c, sy, c, c, x + w - cw, y, cw, ch);
    ctx.drawImage(i, sx, sy + f.h - c, c, c, x, y + h - ch, cw, ch);
    ctx.drawImage(i, sx + f.w - c, sy + f.h - c, c, c, x + w - cw, y + h - ch, cw, ch);
  };

  // ---------------------------------------------------------------- manager
  var ui = (TB.ui = { stack: [], toasts: [], hots: [], zones: [], pressedHot: null, drag: null, wheelAcc: 0, t: 0, shownAt: -1, dead: false });

  // the press that opens a dialog must not also act on it
  ui.push = function (modal) { ui.stack.push(modal); ui.swallow = true; ui.shownAt = ui.t; if (modal.open) modal.open(); return modal; };
  ui.pop = function (modal) {
    var i = modal ? ui.stack.indexOf(modal) : ui.stack.length - 1;
    if (i >= 0) { var m = ui.stack.splice(i, 1)[0]; if (i === ui.stack.length) ui.shownAt = ui.t; if (m.close) m.close(); }
  };
  ui.top = function () { return ui.stack[ui.stack.length - 1] || null; };
  ui.busy = function () { return ui.stack.length > 0; };
  ui.clear = function () { while (ui.stack.length) ui.pop(); };

  // Clickable rectangle for this frame. Registered while drawing; the last one registered is on top.
  // fn may be null: the rectangle then only swallows the tap (a panel's blank area, so a tap there
  // is not a "tap outside").
  ui.hot = function (x, y, w, h, fn, hold) { ui.hots.push({ x: x, y: y, w: w, h: h, fn: fn, hold: hold }); };
  ui.isPressed = function (x, y, w, h) {
    var p = TB.input.pointer;
    return p.down && p.x >= x && p.x < x + w && p.y >= y && p.y < y + h;
  };

  function findIn(list, x, y) {
    for (var i = list.length - 1; i >= 0; i--) {
      var h = list[i];
      if (x >= h.x && x < h.x + h.w && y >= h.y && y < h.y + h.h) return h;
    }
    return null;
  }
  function findHot(x, y) { return findIn(ui.hots, x, y); }

  // ---- lists that scroll by touch
  // A rectangle whose list can be dragged up and down with a finger or the mouse, or turned with the
  // wheel. Registered while drawing, like ui.hot. fn(n) must move the list by n rows (n is a whole
  // number, positive = further down the list) and may ignore what does not fit.
  ui.scrollZone = function (x, y, w, h, rowH, fn) { ui.zones.push({ x: x, y: y, w: w, h: h, rowH: rowH || 12, fn: fn }); };

  // Move a list object {sel, scroll} by d rows: n entries, rows of them visible. The selection is
  // carried along so that it stays in view. Returns true if the list moved.
  ui.scrollList = function (m, d, n, rows) {
    var max = Math.max(0, n - rows);
    var to = TB.clamp((m.scroll || 0) + d, 0, max);
    if (to === m.scroll) return false;
    m.scroll = to;
    m.sel = TB.clamp(m.sel, to, Math.max(to, Math.min(n, to + rows) - 1));
    return true;
  };

  // The two little arrows of a list, drawn and made tappable (the tap target is much bigger than the
  // 8x8 sprite). ax is the left edge of the sprites, upY and downY their top edges. page(dir) is
  // called with -1 (up) or 1 (down). Call it AFTER the rows' ui.hot calls so the arrows win where they overlap.
  ui.scrollArrows = function (ctx, ax, upY, downY, canUp, canDown, page) {
    if (canUp) {
      TB.spr(ctx, "ui/i_arrow_u", ax, upY, { tl: true });
      ui.hot(ax - 14, upY - 8, 28, 20, function () { page(-1); });
    }
    if (canDown) {
      TB.spr(ctx, "ui/i_arrow_d", ax, downY, { tl: true });
      ui.hot(ax - 14, downY - 4, 28, 20, function () { page(1); });
    }
  };

  // How tall a list row is: a finger needs more room than a cursor does.
  ui.rowH = function () { return TB.input.touch ? 18 : 14; };

  // a small red cross, 7 x 5
  ui.cross = function (ctx, x, y) {
    ctx.fillStyle = TB.COL.red;
    for (var i = 0; i < 5; i++) { ctx.fillRect(x + i, y + i, 2, 1); ctx.fillRect(x + 5 - i, y + i, 2, 1); }
  };
  // The close box in the top right corner of a panel: a 13x13 drawing with its top-left at x,y. The
  // tap target is 22x22 and reaches a little past the drawing (and past the panel's corner).
  // Call it AFTER everything it may overlap, so that it wins.
  ui.closeBox = function (ctx, x, y, fn) {
    x = Math.round(x); y = Math.round(y);
    var hx = x - 4, hy = y - 8, down = ui.isPressed(hx, hy, 22, 22);
    ctx.fillStyle = "#6b4430"; ctx.fillRect(x + 1, y, 11, 13); ctx.fillRect(x, y + 1, 13, 11);
    ctx.fillStyle = down ? "#e6d2ac" : "#fff4dc"; ctx.fillRect(x + 1, y + 1, 11, 11);
    if (!down) { ctx.fillStyle = "#ecdcb8"; ctx.fillRect(x + 1, y + 10, 11, 2); }
    ui.cross(ctx, x + 3, y + 4);
    ui.hot(hx, hy, 22, 22, fn);
  };

  // A line cut to fit maxW, ending in an ellipsis when something had to go.
  // more: something was cut off already, so it ends in an ellipsis whether it fits or not.
  TB.fit = function (str, maxW, font, more) {
    str = String(str);
    if (!more && TB.measure(str, font) <= maxW) return str;
    while (str.length > 1 && TB.measure(str + "\u2026", font) > maxW) str = str.slice(0, -1);
    return str.replace(/[ ,.:;]+$/, "") + "\u2026";
  };

  function dropPress() {
    var was = ui.pressedHot;
    ui.pressedHot = null;
    if (was && was.hold) was.hold(false);
  }

  // Called by the pointer code. On press: is this a UI press? On release: fire.
  ui.hitTest = function (x, y, isDown) {
    var h = findHot(x, y);
    if (isDown) {
      // not ours: leave alone whatever another finger is holding down
      if (!h && !ui.busy()) return false;
      dropPress();
      // A menu that has only just appeared (or been uncovered) does not take a press yet: the second
      // tap of a double tap must not choose a row of the menu the first tap opened. Dialogue is exempt.
      var fresh = ui.top();
      ui.dead = !!(fresh && fresh.kind !== "dialogue" && ui.t - ui.shownAt < 0.35);
      if (ui.dead) { ui.pressedHot = null; ui.drag = null; return true; }
      ui.pressedHot = h;
      var z = findIn(ui.zones, x, y);
      ui.drag = z ? { zone: z, y: y, steps: 0, moved: false } : null;
      if (h && h.hold) h.hold(true);
      return true;
    }
    var was = ui.pressedHot, d = ui.drag;
    ui.drag = null;
    dropPress();
    if (ui.dead) { ui.dead = false; return true; }
    if (d && d.moved) return true; // the finger was scrolling a list: not a tap on anything
    if (h && was && h.x === was.x && h.y === was.y) { if (h.fn) h.fn(); return true; }
    if (!h && !was) {
      var top = ui.top();
      if (top && top.tapOutside) {
        top.tapOutside(x, y);
        // a menu clicked away: whatever walk was under way when it opened is off too
        if (top.kind !== "dialogue" && !ui.busy()) TB.emit("clickaway");
      }
    }
    return true;
  };

  // The pressing finger moved. Over a scroll zone this drags the list, one row at a time.
  ui.dragMove = function (x, y) {
    var d = ui.drag;
    if (!d) return;
    var total = Math.round((d.y - y) / d.zone.rowH);
    var n = total - d.steps;
    if (!n) return;
    d.steps = total;
    if (!d.moved) { d.moved = true; dropPress(); }
    d.zone.fn(n);
  };

  // The press was taken away (pointercancel, window blur): nothing fires.
  ui.cancelPress = function () { ui.drag = null; ui.dead = false; dropPress(); };

  // Wheel or two-finger scroll, dy in pixels. Returns true if a list took it.
  ui.wheel = function (x, y, dy) {
    var z = findIn(ui.zones, x, y) || ui.zones[ui.zones.length - 1];
    if (!z) { ui.wheelAcc = 0; return false; }
    ui.wheelAcc += dy;
    var n = ui.wheelAcc > 0 ? Math.floor(ui.wheelAcc / 50) : Math.ceil(ui.wheelAcc / 50);
    if (n) { ui.wheelAcc -= n * 50; z.fn(n); }
    return true;
  };

  // Cards are laid out in the caves, or more are on their way: toasts wait until they are picked, or they would lie on top of them
  function cardsUp() { var R = TB.delve && TB.delve.run && TB.delve.run(); return !!(R && R.phase === "play" && (R.cards || R.cardOut || R.grant > 0 || R.pendingLevels > 0 || R.meet > 0 || (R.meets && R.meets.length))); }
  ui.update = function (dt) {
    ui.t += dt;
    if (ui.swallow) {
      ui.swallow = false;
      ["confirm", "cancel", "menu"].forEach(function (k) { TB.input.consume(k); });
      TB.input.taps.length = 0; ui.clicked = null;
    }
    var top = ui.top();
    if (top && top.update) top.update(dt);
    for (var i = cardsUp() ? -1 : ui.toasts.length - 1; i >= 0; i--) {
      ui.toasts[i].t += dt;
      if (ui.toasts[i].t > ui.toasts[i].life) ui.toasts.splice(i, 1);
    }
  };

  ui.beginFrame = function () { ui.hots.length = 0; ui.zones.length = 0; };

  ui.draw = function (ctx) {
    for (var i = 0; i < ui.stack.length; i++) {
      var isTop = i === ui.stack.length - 1;
      // Only the top dialog takes presses: whatever is under it (other dialogs, the scene's own
      // buttons) is drawn but inert, so a tap beside a small menu closes it instead of falling through.
      if (isTop) { ui.hots.length = 0; ui.zones.length = 0; }
      // a menu that only leads to other screens (pause, the trader's first menu) steps aside while one is open over it
      else if (ui.stack[i].hideUnder) continue;
      if (ui.stack[i].draw) ui.stack[i].draw(ctx, isTop);
    }
    drawToasts(ctx);
  };

  // ---------------------------------------------------------------- toasts
  TB.toast = function (text, icon, life) {
    for (var i = 0; i < ui.toasts.length; i++) if (ui.toasts[i].text === text) { ui.toasts[i].t = Math.min(ui.toasts[i].t, 0.3); return; }
    ui.toasts.push({ text: text, icon: icon, t: 0, life: life || 3.2 });
    if (ui.toasts.length > (cardsUp() ? 6 : 4)) ui.toasts.shift();
  };

  function drawToasts(ctx) {
    if (cardsUp()) return;
    var y = 22;
    for (var i = 0; i < ui.toasts.length; i++) {
      var t = ui.toasts[i];
      var maxW = Math.min(view.w - 16, 220);
      var lines = TB.wrap(t.text, maxW - 27 - (t.icon ? 18 : 0));
      var tw = 0;
      lines.forEach(function (l) { tw = Math.max(tw, TB.measure(l)); });
      var w = tw + 25 + (t.icon ? 18 : 0), h = Math.max(lines.length * 10 + 8, t.icon ? 22 : 0);
      var slide = Math.min(1, t.t / 0.18), out = Math.min(1, (t.life - t.t) / 0.25);
      var x = Math.round((view.w - w) / 2), yy = Math.round(y - (1 - slide) * 10);
      ctx.globalAlpha = Math.max(0, Math.min(slide, out));
      TB.box(ctx, "ui/panel_light", x, yy, w, h);
      var tx = x + 7;
      if (t.icon) { TB.spr(ctx, t.icon, x + 4, yy + Math.floor((h - 16) / 2), { tl: true }); tx += 18; }
      for (var j = 0; j < lines.length; j++) TB.text(ctx, lines[j], tx, yy + 5 + j * 10 + Math.floor((h - 8 - lines.length * 10) / 2));
      ui.cross(ctx, x + w - 13, yy + 5);
      ctx.globalAlpha = 1;
      // They go by themselves in a while. Any of them can be put away sooner, with a tap on its cross or anywhere on it, once it has been up a moment (so a toast that pops
      // up under a finger is not gone before it was seen). The target is a little taller than the toast.
      if (t.t > 0.3 && t.life - t.t > 0.25) {
        (function (toast) { ui.hot(x - 2, yy - 2, w + 4, Math.max(h + 4, 20), function () { toast.t = Math.max(toast.t, toast.life - 0.25); }); })(t);
      }
      y += h + 3;
    }
  }

  // ---------------------------------------------------------------- dialogue
  // lines: ["text", {text, who}] ; opts: {who: {name, portrait(ctx,x,y)}, onDone}
  // who.portrait draws a 32x32 portrait with its top-left at x,y.
  TB.say = function (lines, opts) {
    opts = opts || {};
    if (!Array.isArray(lines)) lines = [lines];
    lines = lines.filter(function (l) { return l !== undefined && l !== null && l !== ""; });
    if (!lines.length) { if (opts.onDone) opts.onDone(); return null; }
    // a line too long for the box (narrow phones) is split into pages of at most four rows: at the end of
    // a sentence where there is one, and measured for the box that line is drawn in (its own speaker's)
    var boxW = Math.min(view.w - 8, 300) - 18;
    var paged = [];
    lines.forEach(function (l) {
      var isObj = typeof l !== "string", text = isObj ? l.text : l;
      var lw = isObj && l.who !== undefined ? l.who : opts.who;
      var roomW = boxW - (lw && lw.portrait ? 40 : 0);
      if (TB.wrap(text, roomW).length <= 4) { paged.push(l); return; }
      // whole sentences (a full stop, ! or ? and a space; not when a small letter follows, as after "...")
      var parts = [], from = 0, i, nx;
      for (i = 0; i < text.length - 2; i++) {
        nx = text.charAt(i + 2);
        if (".!?".indexOf(text.charAt(i)) >= 0 && text.charAt(i + 1) === " " && !(nx >= "a" && nx <= "z")) { parts.push(text.slice(from, i + 1)); from = i + 2; }
      }
      parts.push(text.slice(from));
      var pages = [], cur = [];
      function fits(a) { return TB.wrap(a.join(" "), roomW).length <= 4; }
      parts.forEach(function (p) {
        p = p.replace(/^ +/, "");
        if (!p) return;
        if (fits(cur.concat(p))) { cur.push(p); return; }
        if (cur.length) pages.push(cur);
        var rows = TB.wrap(p, roomW);
        // one sentence longer than the box: even pages, so the last is never a word on its own
        while (rows.length > 4) { var take = Math.min(4, Math.ceil(rows.length / 2)); pages.push([rows.slice(0, take).join(" ")]); rows = rows.slice(take); }
        cur = [rows.join(" ")];
      });
      if (cur.length) pages.push(cur);
      // a last page of a few words takes the sentence before it along, when the page before can spare it
      var last = pages[pages.length - 1], prev = pages[pages.length - 2];
      if (prev && prev.length > 1 && TB.wrap(last.join(" "), roomW).length < 2 && TB.wrap(prev.slice(0, -1).join(" "), roomW).length > 1 && fits([prev[prev.length - 1]].concat(last))) last.unshift(prev.pop());
      pages.forEach(function (pg) { paged.push(isObj ? { text: pg.join(" "), who: l.who } : pg.join(" ")); });
    });
    lines = paged;
    var m = {
      kind: "dialogue", i: 0, shown: 0, lines: lines, who: opts.who || null, onDone: opts.onDone, blink: 0,
      // quick: a passing word (a nuzzle). It writes itself out twice as fast and, left alone, goes away by itself
      // once there has been time to read it: no second press needed.
      quick: !!opts.quick, restT: 0,
      cur: function () {
        var l = m.lines[m.i];
        return typeof l === "string" ? { text: l, who: m.who } : { text: l.text, who: l.who === undefined ? m.who : l.who };
      },
      advance: function () {
        var c = m.cur();
        if (m.shown < c.text.length && !m.quick) { m.shown = c.text.length; return; }   // (a quick one: one press and it is gone)
        m.i++; m.shown = 0; m.restT = 0;
        TB.sfx("next");
        if (m.i >= m.lines.length) {
          ui.pop(m);
          if (m.onDone) m.onDone();
        }
      },
      // the cross: that is enough talking. Whatever comes after the last line still happens
      skip: function () { TB.sfx("back"); m.i = m.lines.length; ui.pop(m); if (m.onDone) m.onDone(); },
      tapOutside: function () { m.advance(); },
      update: function (dt) {
        var c = m.cur(), before = Math.floor(m.shown);
        m.shown = Math.min(c.text.length, m.shown + dt * (m.quick ? 110 : 55));
        if (m.quick && m.shown >= c.text.length) { m.restT += dt; if (m.restT > 0.9 + c.text.length * 0.03) { m.restT = 0; m.advance(); return; } }
        if (Math.floor(m.shown) > before && Math.floor(m.shown) % 3 === 0) TB.sfx("talk", c.who && c.who.voice);
        m.blink += dt;
        if (TB.input.pressed("confirm") || TB.input.pressed("cancel")) { TB.input.consume("confirm"); m.advance(); }
      },
      draw: function (ctx) {
        if (m.i >= m.lines.length) return;
        var c = m.cur();
        var w = Math.min(view.w - 8, 300), linesW = TB.wrap(c.text, w - 18 - (c.who && c.who.portrait ? 40 : 0));
        var h = 50 + 10 * Math.max(0, linesW.length - 4);   // (a line more when the phone was turned since it was laid out)
        var x = Math.round((view.w - w) / 2), y = view.h - h - 4;
        if (TB.input.touch) y -= 2;
        TB.box(ctx, "ui/panel", x, y, w, h);
        var tx = x + 9, tw = w - 18;
        var who = c.who;
        if (who && who.portrait) {
          TB.box(ctx, "ui/slot", x + 7, y + 7, 36, 36, 4);
          who.portrait(ctx, x + 9, y + 9);
          tx += 40; tw -= 40;
        }
        if (who && who.name) {
          // a long title on a narrow phone: the smaller letters, and if it must, an ellipsis, so the plate stays on the box
          var nf = TB.measure(who.name, "b") > w - 46 ? "f" : "b", nm = TB.fit(who.name, w - 46, nf);
          var nw = TB.measure(nm, nf) + 12;
          TB.box(ctx, "ui/panel_dark", x + 6, y - 11, nw, 16);
          TB.text(ctx, nm, x + 12, y - (nf === "b" ? 9 : 7), { font: nf, color: TB.COL.gold });
        }
        var left = Math.floor(m.shown);
        for (var i = 0; i < linesW.length; i++) {
          var s = linesW[i];
          var part = s.slice(0, Math.max(0, left));
          left -= s.length + 1;
          TB.text(ctx, part, tx, y + 8 + i * 10);
        }
        if (m.shown >= c.text.length && Math.floor(m.blink * 3) % 2 === 0) {
          TB.spr(ctx, "ui/more_0", x + w - 14, y + h - 13, { tl: true });
        }
        ui.hot(x, y - 12, w, h + 12, m.advance);
        ui.closeBox(ctx, x + w - 18, y - 8, m.skip);
      },
    };
    return ui.push(m);
  };

  // ---------------------------------------------------------------- menu
  // cfg: {title, titleRight, sub, items: [..] or function, onCancel, noCancel, width, x, y, rowH, maxRows,
  //       desc: false (no description area), twoTap (every row is selected by the first tap and chosen by
  //       the second: for a menu whose selection itself shows something), hideUnder (not drawn while
  //       another dialog is open over it)}
  // item: {label, right, icon, iconDx, iconDy, desc, disabled, keep, quick, onPick(it, m), hint}
  //
  // By touch or mouse: a row with nothing to read is chosen by one tap. A row with a description is
  // selected by the first tap (which shows the description) and chosen by the second; on touch the
  // panel says so ("Tap again to choose", or the item's own hint; hint: "" for none). A tap on the panel
  // itself does nothing. The close box in the corner, a tap outside the panel, or Escape cancels,
  // unless noCancel.
  //
  // The panel sizes itself: the title and the sub line wrap, a label that would run into its right-hand
  // text wraps or sends that text to a line of its own (such a row is taller), and the description area
  // is as tall as the longest description needs, as long as three rows still fit on the screen (a
  // description that still does not fit ends in an ellipsis). A list too long for the screen scrolls:
  // by the arrow keys, a dragging finger, the wheel, or the arrows beside it.
  // a row of tabs, as wide as their words need, on a line; turn(i) for a tap on one
  ui.tabs = function (ctx, names, now, x, y, w, h, turn) {
    var C = TB.COL, ws = names.map(function (t) { return TB.measure(t); }), spare = (w - ws.reduce(function (a, b) { return a + b; }, 0)) / names.length, at = 0;
    names.forEach(function (t, i) {
      var a = Math.round(x + at), b = Math.round(x + (at += ws[i] + spare)) - (i < names.length - 1 ? 1 : 0), on = i === now;
      ctx.fillStyle = on ? C.goldDark : "rgba(120,80,40,0.16)"; ctx.fillRect(a, y + (on ? 0 : 1), b - a, h - (on ? 0 : 1));
      if (on) { ctx.fillStyle = C.gold; ctx.fillRect(a, y, b - a, 2); }
      TB.text(ctx, t, Math.round((a + b) / 2), y + Math.floor(h / 2) - 3, { align: "center", color: on ? C.cream : C.inkSoft });
      ui.hot(a, y - 2, b - a, h + 3, function () { turn(i); });
    });
    ctx.fillStyle = C.goldDark; ctx.fillRect(x, y + h, w, 1);
  };

  function menuLayout(items, w, rowH, gutter) {
    var rows = [], hts = [], total = 0;
    for (var i = 0; i < items.length; i++) {
      var it = items[i], label = String(it.label === undefined ? "" : it.label);
      var right = it.right !== undefined && it.right !== null ? String(it.right) : "";
      var avail = w - 20 - gutter - (it.icon ? 17 : 0);
      var rw = right ? TB.measure(right) + 6 : 0;
      var lines = [label], rline = 0;
      if (TB.measure(label) + rw > avail) {
        lines = TB.wrap(label, avail);
        if (lines.length > 2) { lines = lines.slice(0, 2); lines[1] = TB.fit(lines[1], avail, "f", true); }
        for (var k = 0; k < lines.length; k++) lines[k] = TB.fit(lines[k], avail);
        rline = lines.length - 1;
        if (right && TB.measure(lines[rline]) + rw > avail) rline++;
      }
      var h = rowH + Math.max(lines.length - 1, rline) * 10;
      rows.push({ lines: lines, right: right, rline: rline }); hts.push(h); total += h;
    }
    return { rows: rows, hts: hts, total: total, room: total, maxScroll: 0 };
  }

  TB.menu = function (cfg) {
    var m = {
      kind: "menu", sel: 0, scroll: 0, cfg: cfg, hideUnder: !!cfg.hideUnder, rows: 1, lay: null, need: 0,
      // cfg.tabs: names of pages along the top; items and titleRight are then asked with the number of the page
      tab: cfg.tab || 0,
      items: function (p) { return typeof cfg.items === "function" ? cfg.items(p === undefined ? m.tab : p) : cfg.items; },
      turn: function (p) {
        var n = cfg.tabs.length;
        p = (p + n) % n;
        if (p === m.tab) return;
        m.tab = p; m.sel = 0; m.scroll = 0; m.armed = undefined; m.lay = null; TB.sfx("move");
      },
      // armed: the label of the row the player chose to look at (the row shown when the menu opened, a
      // tapped row, or one reached with the arrow keys). Only that row is chosen by the next tap: not a
      // row that slid under the finger when the one above it left the list, or that a drag carried along.
      armed: undefined,
      // cfg.button: one big button under the list, always in view however far the list has turned
      // ({ label, desc, onPick, keep, focus }: label and desc may be functions; focus starts the menu on it).
      // onBtn: the keys are on the button, not on a row. Down from the last row and up from the first reach it.
      onBtn: !!(cfg.button && cfg.button.focus),
      arm: function () { m.shrunk = false; var a = m.items()[m.sel]; m.armed = a && !m.onBtn ? String(a.label) : null; },
      pickBtn: function () {
        var b = cfg.button;
        if (!b) return;
        TB.sfx("select");
        if (!b.keep) ui.pop(m);
        if (b.onPick) b.onPick(b, m);
      },
      close: function () {},
      cancel: function () { TB.sfx("back"); ui.pop(m); if (cfg.onCancel) cfg.onCancel(); },
      pick: function (i) {
        var it = m.items()[i];
        if (!it) return;
        if (it.disabled) { TB.sfx("nope"); return; }
        TB.sfx("select");
        if (!it.keep) ui.pop(m);
        if (it.onPick) it.onPick(it, m);
      },
      // a tap or click on row i
      tap: function (i) {
        var it = m.items()[i];
        if (!it) return;
        var wasBtn = m.onBtn;
        m.onBtn = false;
        if (m.armed === undefined) m.arm();
        if ((wasBtn || m.sel !== i || m.armed !== String(it.label)) && (cfg.twoTap || (cfg.desc !== false && it.desc))) { m.sel = i; m.arm(); TB.sfx("move"); return; }
        m.sel = i;
        m.pick(i);
      },
      update: function () {
        var inp = TB.input;
        if (cfg.tabs && (inp.pressed("left") || inp.pressed("right"))) m.turn(m.tab + (inp.pressed("right") ? 1 : -1));
        var n = m.items().length;
        if (!n) { if (inp.pressed("cancel") || inp.pressed("confirm")) m.cancel(); return; }
        if (m.sel >= n) m.sel = n - 1;
        if (m.armed === undefined) m.arm();
        // the row that was chosen has gone (the last of a thing sold): the next Enter only chooses what took its place
        if (n < m.had && m.armed && String(m.items()[m.sel].label) !== m.armed) m.shrunk = true;
        m.had = n;
        if (m.shrunk && inp.pressed("confirm")) { inp.consume("confirm"); m.arm(); TB.sfx("move"); return; }
        var btn = cfg.button;
        if (inp.pressed("down")) {
          if (btn && m.onBtn) { m.onBtn = false; m.sel = 0; } else if (btn && m.sel === n - 1) m.onBtn = true; else m.sel = (m.sel + 1) % n;
          m.arm(); TB.sfx("move");
        }
        if (inp.pressed("up")) {
          if (btn && m.onBtn) { m.onBtn = false; m.sel = n - 1; } else if (btn && m.sel === 0) m.onBtn = true; else m.sel = (m.sel + n - 1) % n;
          m.arm(); TB.sfx("move");
        }
        if (inp.pressed("confirm")) { inp.consume("confirm"); if (m.onBtn) m.pickBtn(); else m.pick(m.sel); }
        else if (inp.pressed("cancel") || inp.pressed("menu")) { inp.consume("cancel"); inp.consume("menu"); if (!cfg.noCancel) m.cancel(); }
      },
      tapOutside: function () { if (!cfg.noCancel) m.cancel(); },
      // how many rows fit, starting at row s (rows are not all the same height)
      vis: function (s) {
        var L = m.lay, n = 0, used = 0;
        if (!L) return 1;
        for (var i = s; i < L.hts.length; i++) {
          if (n && used + L.hts[i] > L.room) break;
          used += L.hts[i]; n++;
        }
        return Math.max(1, n);
      },
      // move the list by d rows (touch drag, wheel, the arrow buttons); the selection stays in view
      scrollBy: function (d) {
        var L = m.lay;
        if (!L) return false;
        var to = TB.clamp(m.scroll + d, 0, L.maxScroll);
        if (to === m.scroll) return false;
        m.scroll = to;
        var keepSel = m.sel;
        m.sel = TB.clamp(m.sel, to, to + m.vis(to) - 1);
        if (m.sel !== keepSel) m.armed = null;
        return true;
      },
      draw: function (ctx, isTop) {
        var items = m.items(), n = items.length, touch = TB.input.touch;
        var rowH = cfg.rowH || ui.rowH(), pad = Math.max(0, Math.floor((rowH - 14) / 2));
        // cfg.side: on a screen wide enough, the description and the button stand beside the list, not under
        // it, so that the list has the whole height (lw: how wide the list is; the same as w when it is not so)
        var side = !!cfg.side && view.w >= 296;
        var w = Math.min(view.w - 8, side ? cfg.side : cfg.width || 170);
        var lw = side ? Math.max(178, Math.round(w * 0.55)) : w;
        var closable = !cfg.noCancel, edge = closable ? 19 : 0;
        // a title too long for the panel (a confirm question on a phone) wraps instead of running off it
        var tr = cfg.titleRight ? String(typeof cfg.titleRight === "function" ? cfg.titleRight(m.tab) : cfg.titleRight) : "";
        var tl = cfg.title ? TB.wrap(cfg.title, w - 18 - edge - (tr ? TB.measure(tr) + 8 : 0), "b") : [];
        var titleH = tl.length ? 4 + tl.length * 12 : closable ? 16 : 4;
        var subText = cfg.sub ? String(typeof cfg.sub === "function" ? cfg.sub(m.tab) : cfg.sub) : "";
        var sl = subText ? TB.wrap(subText, w - 18) : [];
        // cfg.art(page): a picture over the list ({ h, draw(ctx, x, y, w) }), or nothing for a page without one
        var art = cfg.art ? cfg.art(m.tab) : null, artH = art ? art.h : 0;
        var tabH = cfg.tabs ? 20 : 0, textH = tabH + (sl.length ? sl.length * 10 + 1 : 0), subH = textH + artH;
        // (with tabs, the panel hangs from where its longest page would start: the tabs stay put as they are turned)
        var pages = cfg.tabs ? cfg.tabs.map(function (_, p) { return m.items(p); }) : [items], every = pages.length > 1 ? [].concat.apply([], pages) : items;
        // the description area: as many lines as the longest description wants (it only ever grows, so
        // the panel does not twitch as the selection moves), while three rows still fit above it
        var hasDesc = cfg.desc !== false, dw = side ? w - lw - 14 : w - 18;
        var hintH = touch && (hasDesc || cfg.twoTap) ? 10 : 0;
        var btn = cfg.button, btnH = btn ? (touch ? 32 : 28) : 0;   // the big button and the gap above it
        if (hasDesc) {
          if (m.dcW !== dw) { m.dcW = dw; m.dc = {}; m.need = 0; }
          for (var q = 0; q < every.length + (btn ? 1 : 0); q++) {
            var dq = q < every.length ? every[q].desc : btn.desc;
            if (!dq) continue;
            dq = String(typeof dq === "function" ? dq() : dq);
            var cnt = m.dc[dq];
            if (cnt === undefined) cnt = m.dc[dq] = TB.wrap(dq, dw).length;
            if (cnt > m.need) m.need = cnt;
          }
        }
        var dMax = Math.max(1, Math.floor((view.h - 16 - titleH - subH - 10 - btnH - (side ? 0 : Math.min(Math.max(n, 1), 3) * rowH) - 4 - hintH) / 10));
        var dLines = hasDesc ? Math.min(Math.max(m.need, 1), dMax) : 0;
        m.dLines = dLines;
        var descH = hasDesc || hintH ? 4 + dLines * 10 + hintH : 0;
        // the list
        var maxRows = Math.max(3, Math.floor((view.h - 16 - titleH - subH - 10 - (side ? 0 : descH + btnH)) / rowH));
        if (cfg.maxRows) maxRows = Math.max(3, Math.min(maxRows, cfg.maxRows));
        var room = maxRows * rowH, gutter = 0;
        var L = menuLayout(items, lw, rowH, 0);
        if (L.total > room) { gutter = 12; L = menuLayout(items, lw, rowH, gutter); }   // a scrolling list keeps a gutter for its arrows
        L.room = room;
        for (var b = n - 1, tail = 0; b >= 0; b--) { tail += L.hts[b]; if (tail > room) { L.maxScroll = Math.min(b + 1, n - 1); break; } }
        m.lay = L;
        if (m.sel >= n) m.sel = Math.max(0, n - 1);
        if (m.scroll > L.maxScroll) m.scroll = L.maxScroll;
        if (m.sel < m.scroll) m.scroll = m.sel;
        while (m.scroll < L.maxScroll && m.sel >= m.scroll + m.vis(m.scroll)) m.scroll++;
        var rows = n ? m.vis(m.scroll) : 0;
        m.rows = rows;
        var listH = Math.min(L.total, room);
        var tallest = listH;
        pages.forEach(function (its, p) {
          if (pages.length < 2) return;
          var ar = cfg.art ? cfg.art(p) : null, more = (ar ? ar.h : 0) - artH;   // (how much more picture that page has than this one)
          tallest = Math.max(tallest, Math.min(room - Math.max(0, more), menuLayout(its, lw, rowH, 0).total) + more);
        });
        if (pages.length > 1) listH = Math.min(tallest, Math.max(listH, rowH * 3));
        var h = titleH + subH + 10 + (side ? Math.max(listH, descH + btnH) : listH + descH + btnH);
        var x = cfg.x !== undefined ? cfg.x : Math.round((view.w - w) / 2);
        var y = cfg.y !== undefined ? cfg.y : Math.round((view.h - h - (side ? 0 : tallest - listH)) / 2);
        if (x + w > view.w - 4) x = view.w - 4 - w;
        if (y + h > view.h - 4) y = view.h - 4 - h;
        if (x < 4) x = 4;
        if (y < 4) y = 4;
        TB.box(ctx, "ui/panel", x, y, w, h);
        // the panel's own title, description and padding: a tap there is not a tap outside the menu
        ui.hot(x, y, w, h, null);
        // more entries than fit: a finger dragged anywhere on the panel, or the wheel, moves the list
        if (gutter) ui.scrollZone(x, y, w, h, rowH, m.scrollBy);
        var cy = y + 6;
        if (tl.length) {
          for (var ti = 0; ti < tl.length; ti++) TB.text(ctx, tl[ti], x + 9, cy - 1 + ti * 12, { font: "b", color: TB.COL.ink });
          if (tr) TB.text(ctx, tr, x + w - 9 - edge, cy + 1, { align: "right", color: TB.COL.inkSoft });
        }
        if (titleH > 4) cy += titleH - 1;
        if (cfg.tabs) ui.tabs(ctx, cfg.tabs, m.tab, x + 7, cy - 1, w - 14, 16, m.turn);
        for (var si = 0; si < sl.length; si++) TB.text(ctx, sl[si], x + 9, cy + tabH - 2 + si * 10, { color: TB.COL.inkSoft });
        if (art) art.draw(ctx, x + 6, cy + textH - 2, w - 12, isTop);
        cy += subH;
        var rw = lw - 8 - gutter, ry = cy;
        for (var r = 0; r < rows; r++) {
          var i = m.scroll + r, it = items[i], row = L.rows[i], rh = L.hts[i];
          if (i === m.sel && isTop && !m.onBtn) TB.hilite(ctx, x + 4, ry - 2, rw, rh + 1);
          var lx = x + 10;
          if (it.icon) { TB.spr(ctx, it.icon, lx - 2 + (it.iconDx || 0), ry - 3 + pad + (it.iconDy || 0), { tl: true }); lx += 17; }
          var col = it.disabled ? TB.COL.dim : TB.COL.ink;
          for (var k = 0; k < row.lines.length; k++) TB.text(ctx, row.lines[k], lx, ry + 2 + pad + k * 10, { color: col });
          if (row.right) TB.text(ctx, row.right, x + lw - 10 - gutter, ry + 2 + pad + row.rline * 10, { align: "right", color: it.disabled ? TB.COL.dim : TB.COL.goldDark });
          (function (idx) { ui.hot(x + 4, ry - 2, rw, rh, function () { m.tap(idx); }); })(i);
          // a row marked quick: its mark on the left is a tick box. One tap there picks it straight away
          // (the rest of the row still shows what it is first, and picks on the second tap)
          if (it.quick && it.icon && !it.disabled) (function (idx) { ui.hot(x + 4, ry - 2, 22, rh, function () { m.onBtn = false; m.sel = idx; m.arm(); m.pick(idx); }); })(i);
          ry += rh;
        }
        if (gutter) {
          // the gutter: two arrows (each tap turns the list by a page, less a row so the place is not
          // lost) and between them a mark that shows how far down the list is
          var gx = x + lw - 13, up = m.scroll > 0, dn = m.scroll < L.maxScroll;
          var t0 = cy + 9, tlen = Math.max(4, listH - 22);
          var th = Math.max(4, Math.min(tlen, Math.round(tlen * room / L.total)));
          var tp = t0 + Math.round((tlen - th) * (L.maxScroll ? m.scroll / L.maxScroll : 0));
          ctx.fillStyle = "rgba(107,68,48,0.25)"; ctx.fillRect(gx + 3, t0, 2, tlen);
          ctx.fillStyle = TB.COL.goldDark; ctx.fillRect(gx + 3, tp, 2, th);
          TB.spr(ctx, "ui/i_arrow_u", gx, cy - 1, { tl: true, alpha: up ? 1 : 0.3 });
          TB.spr(ctx, "ui/i_arrow_d", gx, cy + listH - 11, { tl: true, alpha: dn ? 1 : 0.3 });
          var page = function (dir) { if (m.scrollBy(dir * Math.max(1, rows - 1))) TB.sfx("move"); };
          if (up) ui.hot(x + lw - 19, cy - 3, 22, 22, function () { page(-1); });
          if (dn) ui.hot(x + lw - 19, cy + listH - 21, 22, 22, function () { page(1); });
        }
        if (descH) {
          var cur = m.onBtn ? btn : items[m.sel], d = hasDesc && cur && cur.desc;
          var dy = side ? cy - 1 : cy + listH + 3, dx = side ? x + lw + 5 : x + 9;
          ctx.fillStyle = "rgba(107,68,48,0.35)";
          if (side) ctx.fillRect(x + lw, cy, 1, y + h - 8 - cy);
          else ctx.fillRect(x + 8, dy - 2, w - 16, 1);
          if (d) {
            var dl = TB.wrap(String(typeof d === "function" ? d() : d), dw);
            if (dl.length > dLines) { dl = dl.slice(0, dLines); dl[dLines - 1] = TB.fit(dl[dLines - 1], dw, "f", true); }
            for (var j = 0; j < dl.length; j++) TB.text(ctx, dl[j], dx, dy + 1 + j * 10, { color: TB.COL.inkSoft });
          }
          if (hintH && cur && isTop) {
            var hint = cur.hint !== undefined ? cur.hint : cur.disabled ? "" : (cfg.twoTap || d) ? "Tap again to choose" : "";
            if (m.onBtn || (m.armed !== undefined && m.armed !== String(cur.label))) hint = "";   // not armed: this tap only selects (and the button needs no second tap)
            if (hint) TB.text(ctx, hint, x + w - 9, dy + 1 + dLines * 10, { align: "right", color: TB.COL.goldDark });
          }
        }
        if (btn) {
          // one tap is enough: it is a button, and it says what it does
          var bh = btnH - 6, bx = side ? x + lw + 5 : x + 8, bw = side ? w - lw - 13 : w - 16, by = y + h - 6 - bh;
          if (m.onBtn && isTop) TB.hilite(ctx, bx - 2, by - 2, bw + 4, bh + 4);
          TB.button(ctx, String(typeof btn.label === "function" ? btn.label() : btn.label), bx, by, bw, function () { m.onBtn = true; m.pickBtn(); }, { h: bh, font: "b" });
        }
        if (closable) ui.closeBox(ctx, x + w - 19, y + 5, m.cancel);
      },
    };
    return ui.push(m);
  };

  TB.confirm = function (title, yes, no, cb) {
    return TB.menu({
      title: title, desc: false, width: Math.max(120, TB.measure(title, "b") + 43),
      items: [
        { label: yes || "Yes", onPick: function () { cb(true); } },
        { label: no || "No", onPick: function () { cb(false); } },
      ],
      onCancel: function () { cb(false); },
    });
  };

  // ---------------------------------------------------------------- name entry (a real input, so phones get a keyboard)
  // Letters the bitmap font has no glyph for (it would draw "?"), spelled with ones it has:
  // A-ring, AE, Eth, O-slash, Y-acute, Thorn and y-diaeresis, capital and small.
  var FOLD = {
    "\u00c5": "A", "\u00c6": "Ae", "\u00d0": "D", "\u00d8": "O", "\u00dd": "Y", "\u00de": "Th",
    "\u00e5": "a", "\u00e6": "ae", "\u00f0": "d", "\u00f8": "o", "\u00fd": "y", "\u00fe": "th", "\u00ff": "y"
  };
  // What is left of a typed name once everything the font cannot draw is gone. May be "".
  TB.cleanName = function (raw) {
    var fr = TB.sheets.font && TB.sheets.font.frames;
    var s = String(raw || "").replace(/[^\w \-'’À-ÿ]/g, ""), out = "";
    for (var i = 0; i < s.length; i++) {
      var ch = s.charAt(i), sub = FOLD.hasOwnProperty(ch) ? FOLD[ch] : ch;
      for (var k = 0; k < sub.length; k++) if (!fr || fr["f_" + sub.charCodeAt(k)]) out += sub.charAt(k);
    }
    return out.trim().slice(0, 12).trim();
  };

  // onBack (optional): the card then has a Back button (and Escape) that closes it and calls onBack instead of cb.
  // What somebody wrote in the guest book, in letters the font has: hearts are kept, other pictures are not. May be "".
  TB.NOTE_MAX = 80;
  TB.cleanNote = function (raw, most) {
    var fr = TB.sheets.font && TB.sheets.font.frames, out = "";
    var s = String(raw || "").replace(/\u2764|\ud83d[\udc93-\udc9f\udda4]|\ud83e[\udd0d\udd0e\udde1]/g, "\u2665").replace(/\s+/g, " ");
    for (var i = 0; i < s.length; i++) {
      var ch = s.charAt(i), sub = FOLD.hasOwnProperty(ch) ? FOLD[ch] : ch;
      for (var k = 0; k < sub.length; k++) if (sub === " " || !fr || fr["f_" + sub.charCodeAt(k)]) out += sub.charAt(k);
    }
    return out.replace(/ +/g, " ").trim().slice(0, most || TB.NOTE_MAX).trim();
  };
  // note: a longer box, for a few words of one's own (TB.cleanNote) in place of a name. { max: n, ok: "Send" }: longer still
  TB.askName = function (title, initial, cb, onBack, note) {
    var wrap = document.createElement("div");
    wrap.className = "tb-ask";
    wrap.innerHTML =
      '<form class="tb-ask-card"><label for="tb-ask-input"></label>' +
      (note ? '<textarea id="tb-ask-input" rows="4" maxlength="' + (note.max || TB.NOTE_MAX) + '" autocapitalize="sentences"></textarea>'
        : '<input id="tb-ask-input" type="text" maxlength="12" autocomplete="off" autocapitalize="words" spellcheck="false">') +
      '<button type="submit">' + ((note && note.ok) || "OK") + '</button>' +
      (onBack ? '<button type="button" class="tb-ask-back" style="background:#e8decb;font-weight:400">Back</button>' : '') +
      '</form>';
    wrap.querySelector("label").textContent = title;
    var inputEl = wrap.querySelector("#tb-ask-input");
    inputEl.value = initial || "";
    document.body.appendChild(wrap);
    var blocker = { kind: "ask", update: function () {}, draw: function () {} };
    ui.push(blocker);
    setTimeout(function () { inputEl.focus(); inputEl.select(); }, 30);
    function shut() {
      if (!wrap.parentNode) return false;
      document.body.removeChild(wrap);
      ui.pop(blocker);
      TB.input.down = {};
      return true;
    }
    if (onBack) {
      var back = function (e) { if (e && e.preventDefault) e.preventDefault(); if (shut()) onBack(); };
      wrap.querySelector(".tb-ask-back").addEventListener("click", back);
      inputEl.addEventListener("keydown", function (e) { if (e.key === "Escape" || e.key === "Esc") back(e); });
    }
    if (note) inputEl.addEventListener("keydown", function (e) { if (e.key === "Enter" && !e.isComposing) { e.preventDefault(); wrap.querySelector("button[type=submit]").click(); } });
    wrap.querySelector("form").addEventListener("submit", function (e) {
      e.preventDefault();
      var typed = String(inputEl.value || ""), v = note ? TB.cleanNote(typed, note.max) : TB.cleanName(typed);
      if (note && !v) {
        wrap.querySelector("label").textContent = typed.replace(/\s/g, "") ? "Only Latin letters work here. Try other words." : "Write something first.";
        inputEl.focus();
        return;
      }
      if (!v && typed.replace(/\s/g, "")) {
        // a name the font cannot write at all (Cyrillic, kanji, emoji): say so, do not quietly call them Pup
        wrap.querySelector("label").textContent = "The wall ledger only takes Latin letters. Try another spelling.";
        inputEl.value = "";
        inputEl.focus();
        return;
      }
      v = v || initial || "Pup";
      if (shut()) cb(v);
    });
  };

  // ---------------------------------------------------------------- files
  // hands the player a file to keep. False if this browser cannot
  TB.giveFile = function (name, text) {
    try {
      var url = window.URL.createObjectURL(new Blob([text], { type: "application/json" })), a = document.createElement("a");
      a.href = url; a.download = name; a.style.display = "none";
      document.body.appendChild(a); a.click(); document.body.removeChild(a);
      setTimeout(function () { window.URL.revokeObjectURL(url); }, 60000);
      return true;
    } catch (e) { return false; }
  };
  // asks for one: a real button, as browsers only open their file picker for a real press. cb(text, or null: unreadable)
  TB.askFile = function (title, cb, onBack) {
    var wrap = document.createElement("div"), blocker = { kind: "ask", update: function () {}, draw: function () {} };
    wrap.className = "tb-ask";
    wrap.innerHTML = '<form class="tb-ask-card"><label for="tb-ask-file"></label><input id="tb-ask-file" type="file" accept=".json,application/json" style="display:none">' +
      '<button type="submit">Choose a file</button><button type="button" class="tb-ask-back" style="background:#e8decb;font-weight:400">Back</button></form>';
    wrap.querySelector("label").textContent = title;
    var file = wrap.querySelector("#tb-ask-file"), go = wrap.querySelector("button[type=submit]");
    document.body.appendChild(wrap); ui.push(blocker);
    function shut() { if (!wrap.parentNode) return false; document.body.removeChild(wrap); ui.pop(blocker); TB.input.down = {}; return true; }
    function back() { if (shut()) onBack(); }
    setTimeout(function () { go.focus(); }, 30);
    wrap.querySelector(".tb-ask-back").addEventListener("click", back);
    wrap.addEventListener("keydown", function (e) { if (e.key === "Escape" || e.key === "Esc") { e.preventDefault(); back(); } });
    wrap.querySelector("form").addEventListener("submit", function (e) { e.preventDefault(); file.click(); });
    file.addEventListener("change", function () {
      var f = file.files && file.files[0], r;
      if (!f) return;
      if (f.size > 2e6) { if (shut()) cb(null); return; }   // (a saved game is far smaller than this)
      r = new FileReader();
      r.onload = function () { if (shut()) cb(String(r.result || "")); };
      r.onerror = function () { if (shut()) cb(null); };
      r.readAsText(f);
    });
  };

  // ---------------------------------------------------------------- small drawing helpers
  TB.button = function (ctx, label, x, y, w, fn, opts) {
    var h = (opts && opts.h) || 16;
    var down = ui.isPressed(x, y, w, h);
    TB.box(ctx, down ? "ui/button_down" : "ui/button", x, y, w, h);
    TB.text(ctx, label, x + Math.floor(w / 2), y + 4 + Math.floor((h - 16) / 2) + (down ? 1 : 0), { align: "center", color: (opts && opts.color) || TB.COL.ink, font: (opts && opts.font) || undefined });
    ui.hot(x, y, w, h, fn);
  };

  TB.bar = function (ctx, x, y, w, frac, fillKey) {
    ctx.fillStyle = "#2b1d2a"; ctx.fillRect(x, y, w, 5);
    ctx.fillStyle = "#4a3038"; ctx.fillRect(x + 1, y + 1, w - 2, 3);
    var fw = Math.round((w - 2) * TB.clamp(frac, 0, 1));
    if (fw > 0) {
      if (TB.has(fillKey || "ui/bar_fill")) TB.sprRect(ctx, fillKey || "ui/bar_fill", x + 1, y + 1, fw, 3);
      else { ctx.fillStyle = "#f2c040"; ctx.fillRect(x + 1, y + 1, fw, 3); }
    }
  };
})();
