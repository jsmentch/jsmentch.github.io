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
  var ui = (TB.ui = { stack: [], toasts: [], hots: [], zones: [], pressedHot: null, drag: null, wheelAcc: 0, t: 0 });

  // the press that opens a dialog must not also act on it
  ui.push = function (modal) { ui.stack.push(modal); ui.swallow = true; if (modal.open) modal.open(); return modal; };
  ui.pop = function (modal) {
    var i = modal ? ui.stack.indexOf(modal) : ui.stack.length - 1;
    if (i >= 0) { var m = ui.stack.splice(i, 1)[0]; if (m.close) m.close(); }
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
      ui.hot(ax - 14, upY - 6, 26, 16, function () { page(-1); });
    }
    if (canDown) {
      TB.spr(ctx, "ui/i_arrow_d", ax, downY, { tl: true });
      ui.hot(ax - 14, downY - 3, 26, 16, function () { page(1); });
    }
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
      ui.pressedHot = h;
      var z = findIn(ui.zones, x, y);
      ui.drag = z ? { zone: z, y: y, steps: 0, moved: false } : null;
      if (h && h.hold) h.hold(true);
      return true;
    }
    var was = ui.pressedHot, d = ui.drag;
    ui.drag = null;
    dropPress();
    if (d && d.moved) return true; // the finger was scrolling a list: not a tap on anything
    if (h && was && h.x === was.x && h.y === was.y) { if (h.fn) h.fn(); return true; }
    if (!h && !was) {
      var top = ui.top();
      if (top && top.tapOutside) top.tapOutside(x, y);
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
  ui.cancelPress = function () { ui.drag = null; dropPress(); };

  // Wheel or two-finger scroll, dy in pixels. Returns true if a list took it.
  ui.wheel = function (x, y, dy) {
    var z = findIn(ui.zones, x, y) || ui.zones[ui.zones.length - 1];
    if (!z) { ui.wheelAcc = 0; return false; }
    ui.wheelAcc += dy;
    var n = ui.wheelAcc > 0 ? Math.floor(ui.wheelAcc / 50) : Math.ceil(ui.wheelAcc / 50);
    if (n) { ui.wheelAcc -= n * 50; z.fn(n); }
    return true;
  };

  ui.update = function (dt) {
    ui.t += dt;
    if (ui.swallow) {
      ui.swallow = false;
      ["confirm", "cancel", "menu"].forEach(function (k) { TB.input.consume(k); });
      TB.input.taps.length = 0; ui.clicked = null;
    }
    var top = ui.top();
    if (top && top.update) top.update(dt);
    for (var i = ui.toasts.length - 1; i >= 0; i--) {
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
      if (ui.stack[i].draw) ui.stack[i].draw(ctx, isTop);
    }
    drawToasts(ctx);
  };

  // ---------------------------------------------------------------- toasts
  TB.toast = function (text, icon, life) {
    for (var i = 0; i < ui.toasts.length; i++) if (ui.toasts[i].text === text) { ui.toasts[i].t = Math.min(ui.toasts[i].t, 0.3); return; }
    ui.toasts.push({ text: text, icon: icon, t: 0, life: life || 3.2 });
    if (ui.toasts.length > 4) ui.toasts.shift();
  };

  function drawToasts(ctx) {
    var y = 22;
    for (var i = 0; i < ui.toasts.length; i++) {
      var t = ui.toasts[i];
      var maxW = Math.min(view.w - 16, 220);
      var lines = TB.wrap(t.text, maxW - 16 - (t.icon ? 18 : 0));
      var tw = 0;
      lines.forEach(function (l) { tw = Math.max(tw, TB.measure(l)); });
      var w = tw + 14 + (t.icon ? 18 : 0), h = Math.max(lines.length * 10 + 8, t.icon ? 22 : 0);
      var slide = Math.min(1, t.t / 0.18), out = Math.min(1, (t.life - t.t) / 0.25);
      var x = Math.round((view.w - w) / 2), yy = Math.round(y - (1 - slide) * 10);
      ctx.globalAlpha = Math.max(0, Math.min(slide, out));
      TB.box(ctx, "ui/panel_light", x, yy, w, h);
      var tx = x + 7;
      if (t.icon) { TB.spr(ctx, t.icon, x + 4, yy + Math.floor((h - 16) / 2), { tl: true }); tx += 18; }
      for (var j = 0; j < lines.length; j++) TB.text(ctx, lines[j], tx, yy + 5 + j * 10 + Math.floor((h - 8 - lines.length * 10) / 2));
      ctx.globalAlpha = 1;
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
    // a line too long for the box (narrow phones) is split into pages of four rows
    var roomW = Math.min(view.w - 8, 300) - 18 - (opts.who && opts.who.portrait ? 40 : 0);
    var paged = [];
    lines.forEach(function (l) {
      var text = typeof l === "string" ? l : l.text;
      var rows = TB.wrap(text, roomW);
      if (rows.length <= 4) { paged.push(l); return; }
      for (var r = 0; r < rows.length; r += 4) {
        var chunk = rows.slice(r, r + 4).join(" ");
        paged.push(typeof l === "string" ? chunk : { text: chunk, who: l.who });
      }
    });
    lines = paged;
    var m = {
      kind: "dialogue", i: 0, shown: 0, lines: lines, who: opts.who || null, onDone: opts.onDone, blink: 0,
      cur: function () {
        var l = m.lines[m.i];
        return typeof l === "string" ? { text: l, who: m.who } : { text: l.text, who: l.who === undefined ? m.who : l.who };
      },
      advance: function () {
        var c = m.cur();
        if (m.shown < c.text.length) { m.shown = c.text.length; return; }
        m.i++; m.shown = 0;
        TB.sfx("next");
        if (m.i >= m.lines.length) {
          ui.pop(m);
          if (m.onDone) m.onDone();
        }
      },
      tapOutside: function () { m.advance(); },
      update: function (dt) {
        var c = m.cur(), before = Math.floor(m.shown);
        m.shown = Math.min(c.text.length, m.shown + dt * 55);
        if (Math.floor(m.shown) > before && Math.floor(m.shown) % 3 === 0) TB.sfx("talk", c.who && c.who.voice);
        m.blink += dt;
        if (TB.input.pressed("confirm") || TB.input.pressed("cancel")) { TB.input.consume("confirm"); m.advance(); }
      },
      draw: function (ctx) {
        if (m.i >= m.lines.length) return;
        var c = m.cur();
        var w = Math.min(view.w - 8, 300), h = 50;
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
          var nw = TB.measure(who.name, "b") + 12;
          TB.box(ctx, "ui/panel_dark", x + 6, y - 11, nw, 16);
          TB.text(ctx, who.name, x + 12, y - 9, { font: "b", color: TB.COL.gold });
        }
        var linesW = TB.wrap(c.text, tw);
        var left = Math.floor(m.shown);
        for (var i = 0; i < linesW.length && i < 4; i++) {
          var s = linesW[i];
          var part = s.slice(0, Math.max(0, left));
          left -= s.length + 1;
          TB.text(ctx, part, tx, y + 8 + i * 10);
        }
        if (m.shown >= c.text.length && Math.floor(m.blink * 3) % 2 === 0) {
          TB.spr(ctx, "ui/more_0", x + w - 14, y + h - 13, { tl: true });
        }
        ui.hot(x, y - 12, w, h + 12, m.advance);
      },
    };
    return ui.push(m);
  };

  // ---------------------------------------------------------------- menu
  // cfg: {title, items: [{label, right, icon, desc, disabled, onPick, keep}], onCancel, width, sub, x, y, cancelLabel, descLines}
  TB.menu = function (cfg) {
    var m = {
      kind: "menu", sel: 0, scroll: 0, cfg: cfg,
      items: function () { return typeof cfg.items === "function" ? cfg.items() : cfg.items; },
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
      update: function () {
        var n = m.items().length, inp = TB.input;
        if (!n) { if (inp.pressed("cancel") || inp.pressed("confirm")) m.cancel(); return; }
        if (m.sel >= n) m.sel = n - 1;
        if (inp.pressed("down")) { m.sel = (m.sel + 1) % n; TB.sfx("move"); }
        if (inp.pressed("up")) { m.sel = (m.sel + n - 1) % n; TB.sfx("move"); }
        if (inp.pressed("confirm")) { inp.consume("confirm"); m.pick(m.sel); }
        else if (inp.pressed("cancel") || inp.pressed("menu")) { inp.consume("cancel"); inp.consume("menu"); if (!cfg.noCancel) m.cancel(); }
      },
      tapOutside: function () { if (!cfg.noCancel) m.cancel(); },
      // move the list by d rows (touch drag, wheel, the arrow buttons); the selection stays in view
      scrollBy: function (d) { return ui.scrollList(m, d, m.items().length, m.rows || 1); },
      draw: function (ctx, isTop) {
        var items = m.items();
        var rowH = cfg.rowH || 14;
        var w = Math.min(view.w - 8, cfg.width || 170);
        // a title too long for the panel (a confirm question on a phone) wraps instead of running off it
        var tl = cfg.title ? TB.wrap(cfg.title, w - 18 - (cfg.titleRight ? 64 : 0), "b") : [];
        var titleH = tl.length ? 4 + tl.length * 12 : 4;
        var descLines = cfg.descLines || 2;
        var descH = cfg.desc === false ? 0 : 4 + descLines * 10;
        var subH = cfg.sub ? 11 : 0;
        var maxRows = Math.max(3, Math.floor((view.h - 16 - titleH - descH - subH - 10) / rowH));
        if (cfg.maxRows) maxRows = Math.max(3, Math.min(maxRows, cfg.maxRows));
        var rows = Math.min(items.length, maxRows);
        var h = titleH + subH + rows * rowH + descH + 10;
        var x = cfg.x !== undefined ? cfg.x : Math.round((view.w - w) / 2);
        var y = cfg.y !== undefined ? cfg.y : Math.round((view.h - h) / 2);
        if (y < 4) y = 4;
        if (m.sel >= items.length) m.sel = Math.max(0, items.length - 1);
        m.rows = rows;
        if (m.scroll > Math.max(0, items.length - rows)) m.scroll = Math.max(0, items.length - rows);
        if (m.sel < m.scroll) m.scroll = m.sel;
        if (rows > 0 && m.sel >= m.scroll + rows) m.scroll = m.sel - rows + 1;
        TB.box(ctx, "ui/panel", x, y, w, h);
        // more entries than fit: a finger dragged anywhere on the panel, or the wheel, moves the list
        if (items.length > rows) ui.scrollZone(x, y, w, h, rowH, m.scrollBy);
        var cy = y + 6;
        if (tl.length) {
          for (var ti = 0; ti < tl.length; ti++) TB.text(ctx, tl[ti], x + 9, cy - 1 + ti * 12, { font: "b", color: TB.COL.ink });
          if (cfg.titleRight) TB.text(ctx, typeof cfg.titleRight === "function" ? cfg.titleRight() : cfg.titleRight, x + w - 9, cy + 1, { align: "right", color: TB.COL.inkSoft });
          cy += titleH - 1;
        }
        if (cfg.sub) { TB.text(ctx, typeof cfg.sub === "function" ? cfg.sub() : cfg.sub, x + 9, cy - 2, { color: TB.COL.inkSoft }); cy += subH; }
        for (var r = 0; r < rows; r++) {
          var i = m.scroll + r, it = items[i];
          var ry = cy + r * rowH;
          if (i === m.sel && isTop) TB.hilite(ctx, x + 4, ry - 2, w - 8, rowH + 1);
          var lx = x + 10;
          if (it.icon) { TB.spr(ctx, it.icon, lx - 2, ry - 3, { tl: true }); lx += 17; }
          var col = it.disabled ? TB.COL.dim : TB.COL.ink;
          TB.text(ctx, it.label, lx, ry + 2, { color: col });
          if (it.right !== undefined) TB.text(ctx, String(it.right), x + w - 10, ry + 2, { align: "right", color: it.disabled ? TB.COL.dim : TB.COL.goldDark });
          (function (idx) {
            ui.hot(x + 4, ry - 2, w - 8, rowH, function () {
              if (m.sel === idx) { m.pick(idx); return; }
              m.sel = idx; TB.sfx("move");
              // a tap on the first or last visible row also brings the next one into view
            });
          })(i);
        }
        // the arrows are buttons: each tap turns the list by one page, less a row so the place is not lost
        ui.scrollArrows(ctx, x + w - 12, cy - 6, cy + rows * rowH - 3, m.scroll > 0, m.scroll + rows < items.length, function (dir) {
          if (m.scrollBy(dir * Math.max(1, rows - 1))) TB.sfx("move");
        });
        if (descH) {
          var d = items[m.sel] && items[m.sel].desc;
          var dy = cy + rows * rowH + 3;
          ctx.fillStyle = "rgba(107,68,48,0.35)";
          ctx.fillRect(x + 8, dy - 2, w - 16, 1);
          if (d) {
            var dl = TB.wrap(typeof d === "function" ? d() : d, w - 18);
            for (var k = 0; k < dl.length && k < descLines; k++) TB.text(ctx, dl[k], x + 9, dy + 1 + k * 10, { color: TB.COL.inkSoft });
          }
        }
      },
    };
    return ui.push(m);
  };

  TB.confirm = function (title, yes, no, cb) {
    return TB.menu({
      title: title, desc: false, width: Math.max(120, TB.measure(title, "b") + 24),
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

  TB.askName = function (title, initial, cb) {
    var wrap = document.createElement("div");
    wrap.className = "tb-ask";
    wrap.innerHTML =
      '<form class="tb-ask-card"><label for="tb-ask-input"></label>' +
      '<input id="tb-ask-input" type="text" maxlength="12" autocomplete="off" autocapitalize="words" spellcheck="false">' +
      '<button type="submit">OK</button></form>';
    wrap.querySelector("label").textContent = title;
    var inputEl = wrap.querySelector("input");
    inputEl.value = initial || "";
    document.body.appendChild(wrap);
    var blocker = { kind: "ask", update: function () {}, draw: function () {} };
    ui.push(blocker);
    setTimeout(function () { inputEl.focus(); inputEl.select(); }, 30);
    wrap.querySelector("form").addEventListener("submit", function (e) {
      e.preventDefault();
      var typed = String(inputEl.value || ""), v = TB.cleanName(typed);
      if (!v && typed.replace(/\s/g, "")) {
        // a name the font cannot write at all (Cyrillic, kanji, emoji): say so, do not quietly call them Pup
        wrap.querySelector("label").textContent = "The wall ledger only takes Latin letters. Try another spelling.";
        inputEl.value = "";
        inputEl.focus();
        return;
      }
      v = v || initial || "Pup";
      document.body.removeChild(wrap);
      ui.pop(blocker);
      TB.input.down = {};
      cb(v);
    });
  };

  // ---------------------------------------------------------------- small drawing helpers
  TB.button = function (ctx, label, x, y, w, fn, opts) {
    var h = (opts && opts.h) || 16;
    var down = ui.isPressed(x, y, w, h);
    TB.box(ctx, down ? "ui/button_down" : "ui/button", x, y, w, h);
    TB.text(ctx, label, x + Math.floor(w / 2), y + 4 + (down ? 1 : 0), { align: "center", color: (opts && opts.color) || TB.COL.ink });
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
