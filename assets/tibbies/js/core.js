/* Little Lions: core. Canvas, assets, coat recolouring, input, save.
   Everything hangs off window.TB. Plain scripts, no build step. */
(function () {
  "use strict";

  var TB = (window.TB = {});
  TB.VERSION = "2.4.7";   // shown on the title screen and in Settings. Goes up with every version put live: big change . new things . fixes only
  TB.TILE = 16;

  // ---------------------------------------------------------------- utils
  TB.clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };
  TB.lerp = function (a, b, t) { return a + (b - a) * t; };
  TB.dist = function (ax, ay, bx, by) { var dx = ax - bx, dy = ay - by; return Math.sqrt(dx * dx + dy * dy); };
  TB.now = function () { return Date.now(); };

  // Seeded generator (mulberry32) so the valley is the same every visit.
  TB.rng = function (seed) {
    var a = seed >>> 0;
    var f = function () {
      a = (a + 0x6d2b79f5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    f.int = function (n) { return Math.floor(f() * n); };
    f.range = function (lo, hi) { return lo + f() * (hi - lo); };
    f.pick = function (arr) { return arr[Math.floor(f() * arr.length)]; };
    f.chance = function (p) { return f() < p; };
    return f;
  };
  TB.rand = function () { return Math.random(); };
  TB.pick = function (arr) { return arr[Math.floor(Math.random() * arr.length)]; };
  TB.randInt = function (n) { return Math.floor(Math.random() * n); };
  TB.hash = function (str) {
    var h = 2166136261;
    for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  };
  TB.shuffle = function (arr, rnd) {
    rnd = rnd || Math.random;
    for (var i = arr.length - 1; i > 0; i--) {
      var j = Math.floor(rnd() * (i + 1));
      var t = arr[i]; arr[i] = arr[j]; arr[j] = t;
    }
    return arr;
  };

  // ---------------------------------------------------------------- view
  var view = (TB.view = { w: 320, h: 200, scale: 3, canvas: null, ctx: null });

  TB.initView = function (canvas) {
    view.canvas = canvas;
    view.ctx = canvas.getContext("2d", { alpha: false });
    TB.resize();
    window.addEventListener("resize", TB.resize);
    window.addEventListener("orientationchange", TB.resize);
    // a phone reports its new notch and home-bar insets a beat after it has turned: measure once more
    window.addEventListener("orientationchange", function () { setTimeout(TB.resize, 350); });
  };

  // The room the canvas may fill, in CSS px: the window, less whatever the page has set aside around the
  // canvas. tibbies.css pads the stage by the notch and home-bar insets (env(safe-area-inset-*)), so the
  // game and its buttons are never under them. On a desktop the padding is nothing and this is the window.
  function room() {
    var W = window.innerWidth, H = window.innerHeight;
    try {
      var stage = view.canvas && view.canvas.parentNode;
      var cs = stage && window.getComputedStyle ? window.getComputedStyle(stage) : null;
      if (cs) {
        W -= (parseFloat(cs.paddingLeft) || 0) + (parseFloat(cs.paddingRight) || 0);
        H -= (parseFloat(cs.paddingTop) || 0) + (parseFloat(cs.paddingBottom) || 0);
      }
    } catch (e) {}
    return { w: Math.max(200, W), h: Math.max(200, H) };
  }

  TB.resize = function () {
    var rm = room(), W = rm.w, H = rm.h;
    var fit = Math.min(W / 280, H / 190);
    var s = Math.max(2, Math.floor(fit));
    if (W < 520 && H > W) s = 2; // phones held upright: keep the room wide enough for text
    // One game pixel must be a whole number of device pixels, or columns come out uneven on screens
    // with a fractional ratio (Windows at 125% or 150%, many Android phones, browser zoom). Round to
    // the nearest, but never up past what the whole-number scale was chosen to fit.
    var dpr = window.devicePixelRatio || 1;
    if (!(dpr > 0) || !isFinite(dpr)) dpr = 1;
    var sd = Math.round(s * dpr);
    if (sd > s * dpr && sd / dpr > fit) sd = Math.floor(s * dpr);
    if (sd < 1) sd = 1;
    if (sd < 0.75 * s * dpr) sd = s * dpr;   // no whole number of device pixels is close: keep the size, accept uneven pixels
    s = sd / dpr;
    view.scale = s; // CSS pixels per game pixel; the pointer code divides by this
    view.w = Math.ceil((W * dpr) / sd - 1e-6);
    view.h = Math.ceil((H * dpr) / sd - 1e-6);
    var c = view.canvas;
    c.width = view.w;
    c.height = view.h;
    c.style.width = (view.w * sd) / dpr + "px";
    c.style.height = (view.h * sd) / dpr + "px";
    view.ctx.imageSmoothingEnabled = false;
  };

  // ---------------------------------------------------------------- assets
  var sheets = (TB.sheets = {});
  var MISSING = {};

  function loadImage(src) {
    return new Promise(function (resolve) {
      var img = new Image();
      img.onload = function () { resolve(img); };
      img.onerror = function () { resolve(null); };
      img.src = src;
    });
  }

  function loadJSON(src) {
    return fetch(src).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; });
  }

  TB.loadSheets = function (base, names, bust, onProgress) {
    var done = 0;
    return Promise.all(names.map(function (name) {
      var q = bust ? "?v=" + bust : "";
      return Promise.all([loadImage(base + name + ".png" + q), loadJSON(base + name + ".json" + q)]).then(function (r) {
        done++;
        if (onProgress) onProgress(done / names.length);
        if (!r[0] || !r[1]) { console.warn("[tibbies] sheet missing:", name); return; }
        sheets[name] = { img: r[0], frames: r[1].frames, meta: r[1].meta || {} };
      });
    }));
  };

  // key is "sheet/name". Returns {img,x,y,w,h,ax,ay} or null.
  var frameCache = {};
  TB.frame = function (key) {
    var f = frameCache[key];
    if (f !== undefined) return f;
    var i = key.indexOf("/");
    var sh = sheets[key.slice(0, i)];
    var fr = sh && sh.frames[key.slice(i + 1)];
    if (!fr) {
      if (!MISSING[key]) { MISSING[key] = 1; if (sh) console.warn("[tibbies] sprite missing:", key); }
      frameCache[key] = null;
      return null;
    }
    f = { img: sh.img, x: fr.x, y: fr.y, w: fr.w, h: fr.h, ax: fr.ax, ay: fr.ay };
    frameCache[key] = f;
    return f;
  };
  TB.has = function (key) { return !!TB.frame(key); };
  TB.missing = MISSING;

  // Draw a sprite with its anchor (default bottom-centre) at x,y.
  // opts: flip, tl (x,y is the top-left instead), img (alternate source image with the same layout), alpha
  TB.spr = function (ctx, key, x, y, opts) {
    var f = TB.frame(key);
    x = Math.round(x); y = Math.round(y);
    if (!f) {
      ctx.fillStyle = "#d13ad1";
      ctx.fillRect(x - 4, y - 8, 8, 8);
      return;
    }
    var img = (opts && opts.img) || f.img;
    var dx = opts && opts.tl ? x : x - f.ax;
    var dy = opts && opts.tl ? y : y - f.ay;
    var a = opts && opts.alpha;
    if (a !== undefined && a !== null) { if (a <= 0) return; ctx.globalAlpha = a; }
    if (opts && opts.flip) {
      ctx.save();
      ctx.translate(dx + f.w, dy);
      ctx.scale(-1, 1);
      ctx.drawImage(img, f.x, f.y, f.w, f.h, 0, 0, f.w, f.h);
      ctx.restore();
    } else {
      ctx.drawImage(img, f.x, f.y, f.w, f.h, dx, dy, f.w, f.h);
    }
    if (a !== undefined && a !== null) ctx.globalAlpha = 1;
  };

  // Stretch a sprite into a rectangle (bars, beams).
  TB.sprRect = function (ctx, key, x, y, w, h) {
    var f = TB.frame(key);
    if (!f) { ctx.fillStyle = "#d13ad1"; ctx.fillRect(x, y, w, h); return; }
    ctx.drawImage(f.img, f.x, f.y, f.w, f.h, Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  };

  function hexToRgb(hex) {
    var h = hex.replace("#", "");
    return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
  }
  TB.hexToRgb = hexToRgb;

  // A copy of a sheet image with exact colours swapped: mapping {fromHex: toHex}.
  TB.recolorImage = function (img, mapping) {
    var c = document.createElement("canvas");
    c.width = img.width; c.height = img.height;
    var x = c.getContext("2d");
    x.drawImage(img, 0, 0);
    var id;
    try { id = x.getImageData(0, 0, c.width, c.height); } catch (e) { return img; }
    var d = id.data, map = {};
    Object.keys(mapping).forEach(function (k) {
      var a = hexToRgb(k);
      map[(a[0] << 16) | (a[1] << 8) | a[2]] = hexToRgb(mapping[k]);
    });
    for (var i = 0; i < d.length; i += 4) {
      if (d[i + 3] === 0) continue;
      var m = map[(d[i] << 16) | (d[i + 1] << 8) | d[i + 2]];
      if (m) { d[i] = m[0]; d[i + 1] = m[1]; d[i + 2] = m[2]; }
    }
    x.putImageData(id, 0, 0);
    return c;
  };

  // A copy of a sheet where every opaque pixel is one colour (font tinting, flashes, silhouettes).
  var tintCache = {};
  // A sheet with every colour turned round the wheel by so many degrees (greys stay grey): the same drawing
  // in another colour, for something that has come back. Made once and kept.
  TB.hued = function (sheetName, deg) {
    var k = sheetName + "|h" + deg;
    if (tintCache[k]) return tintCache[k];
    var sh = sheets[sheetName];
    if (!sh) return null;
    var c = document.createElement("canvas");
    c.width = sh.img.width; c.height = sh.img.height;
    var x = c.getContext("2d"), id;
    x.drawImage(sh.img, 0, 0);
    try { id = x.getImageData(0, 0, c.width, c.height); } catch (e) { return null; }
    var d = id.data, a = (deg * Math.PI) / 180, cs = Math.cos(a), sn = Math.sin(a);
    // (the usual hue matrix: a turn about the grey axis)
    var m = [0.213 + cs * 0.787 - sn * 0.213, 0.715 - cs * 0.715 - sn * 0.715, 0.072 - cs * 0.072 + sn * 0.928,
      0.213 - cs * 0.213 + sn * 0.143, 0.715 + cs * 0.285 + sn * 0.14, 0.072 - cs * 0.072 - sn * 0.283,
      0.213 - cs * 0.213 - sn * 0.787, 0.715 - cs * 0.715 + sn * 0.715, 0.072 + cs * 0.928 + sn * 0.072];
    for (var i = 0; i < d.length; i += 4) {
      if (!d[i + 3]) continue;
      var r = d[i], g = d[i + 1], b = d[i + 2];
      d[i] = Math.max(0, Math.min(255, r * m[0] + g * m[1] + b * m[2]));
      d[i + 1] = Math.max(0, Math.min(255, r * m[3] + g * m[4] + b * m[5]));
      d[i + 2] = Math.max(0, Math.min(255, r * m[6] + g * m[7] + b * m[8]));
    }
    x.putImageData(id, 0, 0);
    tintCache[k] = c;
    return c;
  };
  TB.tinted = function (sheetName, color) {
    var k = sheetName + "|" + color;
    if (tintCache[k]) return tintCache[k];
    var sh = sheets[sheetName];
    if (!sh) return null;
    var c = document.createElement("canvas");
    c.width = sh.img.width; c.height = sh.img.height;
    var x = c.getContext("2d");
    x.drawImage(sh.img, 0, 0);
    x.globalCompositeOperation = "source-in";
    x.fillStyle = color;
    x.fillRect(0, 0, c.width, c.height);
    tintCache[k] = c;
    return c;
  };

  // ---------------------------------------------------------------- input
  var input = (TB.input = {
    down: {}, pressedNow: {}, taps: [], touch: false,
    // run: the stick is pushed past its rim (valley sprint). d: how far the finger is from the base, game px.
    joy: { active: false, x: 0, y: 0, sx: 0, sy: 0, id: -1, run: false, d: 0 },
    pointer: { x: -1, y: -1, down: false },
    locked: false,
  });

  var KEYMAP = {
    ArrowUp: "up", ArrowDown: "down", ArrowLeft: "left", ArrowRight: "right",
    w: "up", s: "down", a: "left", d: "right", W: "up", S: "down", A: "left", D: "right",
    Enter: "confirm", " ": "confirm", e: "confirm", E: "confirm", z: "confirm", Z: "confirm",
    Escape: "cancel", Backspace: "cancel",
    b: "bark", B: "bark", q: "sniff", Q: "sniff", f: "sniff", F: "sniff",
    x: "sit", X: "sit", c: "sit", C: "sit",
    Tab: "menu", i: "menu", I: "menu", m: "menu", M: "menu", p: "photo", P: "photo",
    Shift: "run",
  };
  // The same letters by where the key sits, for layouts that do not type Latin letters at all
  // (Russian, Greek, Hebrew, Arabic, Thai, Korean...). The typed character wins whenever it is plain
  // ASCII, so AZERTY and Dvorak keep working by the letter printed on the key.
  var CODEMAP = {
    KeyW: "up", KeyA: "left", KeyS: "down", KeyD: "right", KeyE: "confirm", KeyZ: "confirm",
    KeyB: "bark", KeyQ: "sniff", KeyF: "sniff", KeyX: "sit", KeyC: "sit",
    KeyI: "menu", KeyM: "menu", KeyP: "photo"
  };
  function keyAction(e) {
    var k = e.key, a = KEYMAP[k];
    if (a) return a;
    if (e.code && !(typeof k === "string" && k.length === 1 && k.charCodeAt(0) < 128)) return CODEMAP[e.code];
    return undefined;
  }

  input.pressed = function (action) { return !!input.pressedNow[action]; };
  input.held = function (action) { return !!input.down[action]; };
  input.consume = function (action) { input.pressedNow[action] = false; };
  input.endFrame = function () { input.pressedNow = {}; input.taps.length = 0; };
  // Movement vector from keys or the drag joystick, length <= 1.
  input.axis = function () {
    var x = 0, y = 0;
    if (input.down.left) x -= 1;
    if (input.down.right) x += 1;
    if (input.down.up) y -= 1;
    if (input.down.down) y += 1;
    if (x || y) { var l = Math.sqrt(x * x + y * y); return { x: x / l, y: y / l }; }
    if (input.joy.active) return { x: input.joy.x, y: input.joy.y };
    return { x: 0, y: 0 };
  };
  input.press = function (action) { input.pressedNow[action] = true; };

  TB.initInput = function (canvas) {
    window.addEventListener("keydown", function (e) {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      var t = e.target;
      // a focused form control or link keeps its own keys (Enter on the name box's OK button, Tab back to the field)
      var tag = t && t.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "BUTTON" || tag === "SELECT" || tag === "A") return;
      var a = keyAction(e);
      if (!a) return;
      e.preventDefault();
      if (!input.down[a] || e.repeat) {
        // menus use key repeat for directions only
        if (!e.repeat || a === "up" || a === "down" || a === "left" || a === "right") input.pressedNow[a] = true;
      }
      input.down[a] = true;
      if (TB.audio && TB.audio.unlock) TB.audio.unlock();
    });
    window.addEventListener("keyup", function (e) {
      var a = keyAction(e);
      if (a) input.down[a] = false;
    });
    window.addEventListener("blur", function () { input.down = {}; input.joy.active = false; });

    function pos(e) {
      var r = canvas.getBoundingClientRect();
      return { x: (e.clientX - r.left) / view.scale, y: (e.clientY - r.top) / view.scale };
    }
    // a phone or tablet: show the touch buttons from the first frame
    try { if (window.matchMedia("(pointer: coarse)").matches && !window.matchMedia("(any-pointer: fine)").matches) input.touch = true; } catch (e0) {}
    // Two fingers at once: one may steer (start) while another presses a button or a dialog (uiId).
    var start = null, uiId = null;
    function joyOff() { var j = input.joy; j.active = false; j.x = 0; j.y = 0; j.run = false; j.d = 0; }
    // Running with the stick: full walking speed is at JOY_MAX game px from where the finger came down.
    // Push on past RUN_ON and the dog runs; it keeps running until the finger comes back inside RUN_OFF,
    // so a thumb resting on the line does not flicker between the two.
    var JOY_MAX = 22, RUN_ON = 34, RUN_OFF = 28;
    // Double-tap: a second tap this soon after the last one, this close to it (game px), is marked dbl.
    var DOUBLE_MS = 380, DOUBLE_PX = 16, lastTap = null;
    // The press that shut the last open menu. Another at the same spot straight after it is still about the menu: nobody walks there.
    var SHUT_MS = 500, shutTap = null;
    function near(a, p, now, ms) { return !!a && now - a.t < ms && Math.abs(p.x - a.x) < DOUBLE_PX && Math.abs(p.y - a.y) < DOUBLE_PX; }
    canvas.addEventListener("pointerdown", function (e) {
      e.preventDefault();
      if (e.pointerType === "touch") input.touch = true;
      if (TB.audio && TB.audio.unlock) TB.audio.unlock();
      var p = pos(e);
      input.pointer.x = p.x; input.pointer.y = p.y; input.pointer.down = true;
      // a pointer that comes down again without having lifted (a lost pointerup) starts afresh
      if (e.pointerId === uiId) uiId = null;
      if (start && e.pointerId === start.id) { start = null; joyOff(); }
      // A press on a UI hot region never starts the joystick, and never disturbs the finger that is steering.
      if (TB.ui && TB.ui.hitTest && TB.ui.hitTest(p.x, p.y, true)) {
        uiId = e.pointerId;
        try { canvas.setPointerCapture(e.pointerId); } catch (err0) {}
        return;
      }
      if (start) return; // one joystick at a time
      start = { x: p.x, y: p.y, t: performance.now(), moved: false, id: e.pointerId };
      try { canvas.setPointerCapture(e.pointerId); } catch (err) {}
    });
    canvas.addEventListener("pointermove", function (e) {
      var p = pos(e);
      input.pointer.x = p.x; input.pointer.y = p.y;
      if (e.pointerId === uiId) { if (TB.ui && TB.ui.dragMove) TB.ui.dragMove(p.x, p.y); return; }
      if (!start || e.pointerId !== start.id) return;
      var dx = p.x - start.x, dy = p.y - start.y;
      var d = Math.sqrt(dx * dx + dy * dy);
      if (d > 5) start.moved = true;
      if (start.moved) {
        var j = input.joy, max = JOY_MAX;
        j.active = true; j.sx = start.x; j.sy = start.y;
        var m = Math.min(1, d / max);
        j.x = d > 0 ? (dx / d) * m : 0; j.y = d > 0 ? (dy / d) * m : 0;
        if (m < 0.25) { j.x = 0; j.y = 0; }
        j.d = d;
        // A stick that began close to the edge of the screen has no room to be pushed past its rim that
        // way: a finger at full tilt and hard against that edge counts as past it.
        // (only when the push is mainly toward that edge: steering along an edge is not running)
        var adx = Math.abs(dx), ady = Math.abs(dy);
        var pinned = m >= 1 && ((dx < 0 && adx >= ady && p.x < 4) || (dx > 0 && adx >= ady && p.x > view.w - 4) || (dy < 0 && ady >= adx && p.y < 4) || (dy > 0 && ady >= adx && p.y > view.h - 4));
        if (j.run) { if (d < RUN_OFF && !pinned) j.run = false; }
        else if (d > RUN_ON || pinned) j.run = true;
      }
    });
    // cancelled: the browser took the touch away (edge gesture, palm, a call). Nothing is pressed, nobody walks.
    function end(e, cancelled) {
      if (e.pointerId === uiId) {
        uiId = null;
        if (TB.ui && cancelled) { if (TB.ui.cancelPress) TB.ui.cancelPress(); }
        else if (TB.ui && TB.ui.hitTest) {
          var q = pos(e), open = TB.ui.busy();
          TB.ui.hitTest(q.x, q.y, false);
          if (open && !TB.ui.busy()) { shutTap = { x: q.x, y: q.y, t: performance.now() }; lastTap = null; }
        }
      } else if (start && e.pointerId === start.id) {
        var now = performance.now();
        if (!cancelled && !start.moved && now - start.t < 600) {
          var p = pos(e), tap = { x: p.x, y: p.y, t: now, dbl: false };
          if (near(shutTap, p, now, SHUT_MS)) shutTap = tap;
          else {
            tap.dbl = near(lastTap, p, now, DOUBLE_MS);
            lastTap = tap;
            input.taps.push(tap);
          }
        } else lastTap = null;   // a drag in between: the next tap starts afresh
        joyOff();
        start = null;
      }
      input.pointer.down = !!start || uiId !== null;
    }
    canvas.addEventListener("pointerup", function (e) { end(e, false); });
    canvas.addEventListener("pointercancel", function (e) { end(e, true); });
    window.addEventListener("blur", function () {
      start = null; lastTap = null; joyOff();
      if (uiId !== null) { uiId = null; if (TB.ui && TB.ui.cancelPress) TB.ui.cancelPress(); }
      input.pointer.down = false;
    });
    // the wheel turns whichever list is on top
    canvas.addEventListener("wheel", function (e) {
      if (!TB.ui || !TB.ui.wheel) return;
      var p = pos(e);
      var dy = (e.deltaY || 0) * (e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? 200 : 1);
      if (TB.ui.wheel(p.x, p.y, dy) && e.preventDefault) e.preventDefault();
    });
    canvas.addEventListener("contextmenu", function (e) { e.preventDefault(); });
  };

  // ---------------------------------------------------------------- save
  var SAVE_KEY = "tibbies.save.v1";
  var store = (TB.store = {});

  store.fresh = function () {
    return {
      v: 1,
      mode: "normal",    // or "story": chosen at New game and never again (TB.mode)
      created: Date.now(),
      lastSeen: Date.now(),
      started: false,
      name: "Pup",
      coat: "cream",
      as: null,          // a friend's id, when the player is not a tibbie (look.js)
      markings: { mask: true, socks: false, bib: true },
      x: 0, y: 0, dir: "down",
      biscuits: 0,
      given: 0, gave: 0, owed: [],       // left in the offering bowl: in your own name, altogether, and for causes not yet told to the others
      inv: {},
      pack: {},          // id -> {hearts, joined}
      met: {},           // id -> timestamp of first meeting
      followers: [],
      flags: {},
      stats: { balloons: 0, barks: 0, digs: 0, harvests: 0, wheels: 0, pingpongWins: 0, pongPlayed: 0, pongLost: 0, pongBestRally: 0, pongSweet: 0, steps: 0, pets: 0 },   // (pongLost: finished games lost in a row)
      clock: 7 * 60,     // minutes since midnight, in-game
      day: 1,
      garden: [],
      decor: [],
      forage: {},        // node id -> day picked
      dug: {},           // spot id -> day dug
      wheels: {},        // wheel id -> day spun
      // bosses: kind -> times shooed. brave: id (or "you") -> 1, there when The Cone was shooed.
      // deep20: id -> 1, had their heart for quieting floor 20 or deeper (2: their hearts were all full already).
      // runs: cave runs come back from. from: the start floor last chosen (1, 6, 11 or 16).
      delve: { best: 0, runs: 0, gear: [], banked: 0, bosses: {}, brave: {}, deep20: {}, from: 1 },
      settings: { sound: true, music: true },
      facts: [],
      shades: [],        // the colours of sunglasses found so far (look.EYES). The pair that is worn: markings.shades
      tunes: {},         // the tunes really heard so far (tunes.js): the Tunes list in Settings
      seenEnding: false,
    };
  };

  // store.failed is true while the browser refuses to keep the save (storage blocked or full).
  // The valley then lives in memory only: never swap it for whatever older save is on disk.
  store.failed = false;
  function unsaved() { return !!(store.failed && TB.state && TB.state.started); }

  // Bring an older save up to date. Safe to run on every load: each step only moves what is still
  // under an old name, or fills in what is still missing.
  var RENAMED = { bao: "fluff", kiku: "hana" };   // placeholder friend ids -> the real ones
  function renameKeys(o) {
    if (!o || typeof o !== "object" || Array.isArray(o)) return;
    Object.keys(o).forEach(function (k) {
      // "fq_bao", "friend_bao", "bao_something", or the bare id
      var k2 = k.split("_").map(function (p) { return RENAMED.hasOwnProperty(p) ? RENAMED[p] : p; }).join("_");
      if (k2 === k) return;
      if (o[k2] === undefined || o[k2] === null || (typeof o[k] === "number" && typeof o[k2] === "number" && o[k] > o[k2])) o[k2] = o[k];
      delete o[k];
    });
  }
  function renameIds(list) {
    if (!Array.isArray(list)) return list;
    var out = [];
    list.forEach(function (id) {
      if (typeof id === "string" && RENAMED.hasOwnProperty(id)) id = RENAMED[id];
      if (out.indexOf(id) < 0) out.push(id);
    });
    return out;
  }
  store.migrate = function (s) {
    if (!s || typeof s !== "object") return s;
    if (TB.mode.ON || s.mode !== "story") s.mode = TB.mode.story(s) ? "story" : "normal";   // (every game from before there were two kinds is a Normal one)
    if (!s.flags || typeof s.flags !== "object") s.flags = {};
    if (!s.delve || typeof s.delve !== "object") s.delve = store.fresh().delve;
    var d = s.delve, fl = s.flags;
    // Bao became Fluff and Kiku became Hana
    renameKeys(fl); renameKeys(d.seen); renameKeys(d.brave); renameKeys(s.met);
    if (Array.isArray(s.followers)) s.followers = renameIds(s.followers);
    if (Array.isArray(d.team)) d.team = renameIds(d.team);
    if (Array.isArray(s.facts)) s.facts = renameIds(s.facts);
    // the big dreams already quieted, worked out from how deep this save has been
    if (!d.bosses || typeof d.bosses !== "object" || Array.isArray(d.bosses)) d.bosses = {};
    if (!d.brave || typeof d.brave !== "object" || Array.isArray(d.brave)) d.brave = {};
    if (!d.deep20 || typeof d.deep20 !== "object" || Array.isArray(d.deep20)) d.deep20 = {};
    var best = d.best || 0, b = d.bosses;
    if (best >= 6 && !b.boss_balloon) b.boss_balloon = 1;
    if (best >= 11 && !b.boss_vacuum) b.boss_vacuum = 1;
    if (best >= 16 && !b.boss_storm) b.boss_storm = 1;
    if ((best >= 21 || d.treats > 0) && !b.boss_cone) b.boss_cone = 1;
    // whoever shooed The Cone was there: the player's own brave sticker (who came along is not known)
    if (b.boss_cone > 0 && !d.brave.you) d.brave.you = 1;
    if (typeof d.runs !== "number") d.runs = 0;
    // a pair of dark glasses in the bag, or given to Nyima: the black ones are yours to wear
    if (!Array.isArray(s.shades)) s.shades = [];
    if (((s.inv && (s.inv.sunglasses || s.inv.sun_kit)) || (s.pack && s.pack.nyima)) && s.shades.indexOf("black") < 0) s.shades.push("black");
    if (d.from !== 6 && d.from !== 11 && d.from !== 16) d.from = 1;
    // Calpurnia goes where Braxton goes
    if (fl.fq_braxton >= 2 && !(fl.fq_calpurnia >= 2)) fl.fq_calpurnia = 2;
    return s;
  };

  // ---------------------------------------------------------------- Normal and Story games
  // Two kinds of game. Normal is the game as it always was. Story is a lot easier, and its scores stay off the
  // boards. It is chosen once, on the first card of a new game (screens.js), and nothing else ever sets st.mode.
  // EASE holds every number Story changes, a row for each part of the game, and no other file has one of its own.
  // Each part works out its Normal numbers first and then has them eased: TB.mode.apply("pong", cfg).
  // A plain value takes the place of the Normal one; { x: n } is so many times the Normal one.
  var mode = (TB.mode = {});
  // The switch for all of Story. While it is false nobody is offered it, nothing speaks of it, and every game plays
  // as a Normal one (a Story save keeps its mark, and is one again when this is true).
  mode.ON = true;
  mode.EASE = {
    cave: {
      hearts: 7,                  // to start a dream with (Normal: 5)
      hurt: 1,                    // half-hearts less for a bump, wherever it is
      safe: 3, up: 3,             // seconds of blinking after a bump, and after getting back up: the same on every floor
      spd: 0.75, hp: 0.7,         // Jitters: how fast, and how much shooing each one takes
      crowd: 0.6, wait: 1.5,      // how many at once, and how long between them
      quota: 0.6,                 // how many to shoo before the stairs open
      xp: 1.67,                   // fewer Jitters, so each is worth more courage: a pack is as strong on each floor as in Normal
      boss: 0.5, bossSecs: 0.5,   // big dreams: how much shooing, and the shortest one can last
      tire: 0.5,                  // how soon the Jitters of a long floor begin to tire
      rest: 4, heartP: 2,         // half-hearts a quiet floor gives back, and how much oftener one is dropped
      // out of hearts: once on each floor the pup gets back up with all of them. Switched off: a clumsy test player got to
      // floor 20 just as surely without it (2.4.0). true brings it back, and nothing else needs to change.
      wind: false,
      keep: true,                 // every biscuit comes home, however the dream ends
      helpAfter: 2,               // so many dreams in a row out of hearts, and somebody comes down to help from the start
    },
    // what the valley gives (against game.js FINDS). Everybody asks for as much as in Normal: there is just more of it about.
    // least, three, knack: how many a find is, how often it is three, and how often with a tibbie who has the knack.
    // wish: how often a dig turns up something that somebody is still waiting for. crop, coins: harvests, and biscuits dug up
    finds: { least: 2, three: 0.3, knack: 0.6, wish: 0.6, crop: { x: 2 }, coins: { x: 2 } },
    // (against pingpong.js newMatch. How often he has lost never makes him any better: k is 0)
    pong: { R: { x: 1.5 }, grace: { x: 2 }, pace0: { x: 0.7 }, paceMax: { x: 0.6 }, growth: 1.03, e0: { x: 1.7 }, e1: { x: 1.5 }, react: { x: 1.6 }, vmax: { x: 0.75 } },
    lead: { most: 4 },            // points up at the start: one for each finished game lost in a row, up to this many
    balloon: { hp: 3, hpLoud: 2, vx: 8, reach: 160, hurry: 1 },
    fright: { storm: 120, fireworks: 90, near: 44, sit: 3 },
    booda: { comeOver: 12, wait: 4, speed: { x: 0.65 }, tease: false },   // (against chase.js tune)
  };
  mode.apply = function (row, cfg) {
    var E = mode.EASE[row];
    Object.keys(E).forEach(function (k) { cfg[k] = E[k] && typeof E[k] === "object" ? cfg[k] * E[k].x : E[k]; });
    return cfg;
  };
  // the numbers for a part of the game being played: n in a Normal game, those eased in a Story one
  mode.pick = function (row, n) { return mode.story() ? mode.apply(row, n) : n; };
  // This browser remembers which games were begun as Story ones (by when each was begun), so that a file with the word taken out of it is one still.
  var TALES = "tibbies.story.v1";
  function tales() {
    var l = null;
    try { l = JSON.parse(window.localStorage.getItem(TALES) || "[]"); } catch (e) {}
    return Array.isArray(l) ? l : [];
  }
  function remember(st) {
    var l = tales();
    if (l.indexOf(st.created) >= 0) return;
    l.push(st.created);
    try { window.localStorage.setItem(TALES, JSON.stringify(l)); } catch (e) {}
  }
  // For a new game only, just after store.reset
  mode.begin = function (st, kind) { if (kind === "story") { st.mode = "story"; remember(st); } };
  // Is it a Story game? (No game given: the one being played.) Every save is stamped as it is loaded or brought in, so
  // the list is only looked at for one that has not been yet.
  mode.story = function (st) {
    if (!mode.ON) return false;
    if (!st) return !!TB.state && TB.state.mode === "story";
    if (st.mode !== "story" && tales().indexOf(st.created) >= 0) st.mode = "story";
    return st.mode === "story";
  };
  mode.label = function (st) { return mode.story(st) ? "Story game" : "Normal game"; };

  // The save as this tab last read or wrote it. If it is anything else by the time of the next write, another tab
  // has been playing: this one is stale, and must not put its old valley over the newer one (main.js: gone).
  var kept, UNREAD = {};
  kept = UNREAD;
  store.stale = false;
  store.check = function () {
    var now;
    if (store.stale || kept === UNREAD || store.failed) return;
    try { now = window.localStorage.getItem(SAVE_KEY); } catch (e) { return; }
    if (now !== kept) store.stale = true;
  };
  store.load = function () {
    if (unsaved()) return true;
    var s = null, raw = null;
    try { raw = window.localStorage.getItem(SAVE_KEY); s = JSON.parse(raw || "null"); } catch (e) { s = null; }
    kept = raw; store.stale = false;
    var f = store.fresh();
    if (s && s.v === 1) {
      // fill in anything a newer build added
      Object.keys(f).forEach(function (k) {
        if (s[k] === undefined) s[k] = f[k];
        else if (f[k] && typeof f[k] === "object" && !Array.isArray(f[k]) && s[k] && typeof s[k] === "object") {
          Object.keys(f[k]).forEach(function (k2) { if (s[k][k2] === undefined) s[k][k2] = f[k][k2]; });
        }
      });
      try { store.migrate(s); } catch (e) { if (window.console) console.error("[tibbies] save migration", e); }
      TB.state = s;
      return true;
    }
    TB.state = f;
    return false;
  };

  store.write = function () {
    if (!TB.state) return;
    store.check();
    if (store.stale) return;
    TB.state.lastSeen = Date.now();
    try {
      var text = JSON.stringify(TB.state);
      window.localStorage.setItem(SAVE_KEY, text);
      kept = text;
      store.failed = false;
    } catch (e) {
      store.failed = true;
      // say so once, so nobody plays for an hour believing it is being kept
      if (!store.warned && TB.state.started && TB.toast) {
        store.warned = true;
        TB.toast("This browser will not let the valley be saved. Nothing will be kept when you leave.", null, 8);
      }
    }
  };

  // A new game forgets the valley, not the sound and music switches.
  store.reset = function () {
    var keep = TB.state && TB.state.settings;
    try { window.localStorage.removeItem(SAVE_KEY); } catch (e) {}
    kept = null; store.stale = false;
    TB.state = store.fresh();
    if (keep) TB.state.settings = keep;
  };

  // ---- the other saved games. The one being played is always under SAVE_KEY; the rest wait on a shelf of their own:
  // a list of { s: the save as text } (bn: the name typed for the boards, from before 2.3.5: see net.js). A game is known by when it was begun.
  // Every step here writes the new copy before the old one goes, so a full or stubborn browser loses nothing.
  var SHELF = "tibbies.saves.v1";
  store.MOST = 6;   // games in all
  function shelf() {
    var list = [], cur = null;
    try { list = JSON.parse(window.localStorage.getItem(SHELF) || "[]"); } catch (e) {}
    try { cur = JSON.parse(window.localStorage.getItem(SAVE_KEY) || "null"); } catch (e) {}
    var seen = {};
    if (cur && cur.started) seen[cur.created] = 1;
    return (Array.isArray(list) ? list : []).filter(function (e) {
      try { e.st = JSON.parse(e.s); } catch (err) { return false; }
      if (!e.st || !e.st.started || seen[e.st.created]) return false;
      return (seen[e.st.created] = 1);
    });
  }
  function putShelf(list) {
    try { window.localStorage.setItem(SHELF, JSON.stringify(list.map(function (e) { return { s: e.s, bn: e.bn }; }))); return true; } catch (e) { return false; }
  }
  // the one being played, as an entry for the shelf (null: there is none, or this browser keeps nothing)
  function current() {
    var s = null, st = null;
    if (store.failed) return null;
    try { s = window.localStorage.getItem(SAVE_KEY); st = JSON.parse(s || "null"); } catch (e) {}
    return st && st.started ? { s: s, st: st } : null;
  }
  // every game there is, the one being played first: [{ id, st, now }]
  store.games = function () {
    var c = current();
    return (c ? [{ id: c.st.created, st: c.st, now: true }] : []).concat(shelf().map(function (e) { return { id: e.st.created, st: e.st, now: false, bn: e.bn }; })
      .sort(function (a, b) { return (b.st.lastSeen || 0) - (a.st.lastSeen || 0); }));
  };
  // before a new game: the old one goes on the shelf. False if it could not be kept.
  store.keep = function () { var c = current(); return !!c && putShelf(shelf().concat([c])); };
  // play another: the one being played goes on the shelf, and that one comes off it
  store.swap = function (id) {
    var list = shelf(), e = list.filter(function (q) { return q.st.created === id; })[0], c = current();
    if (!e || (c && !putShelf(list.concat([c])))) return false;
    var keep = TB.state && TB.state.settings;
    try { window.localStorage.setItem(SAVE_KEY, e.s); } catch (err) { return false; }
    store.failed = false;
    store.load();
    putShelf(shelf());
    var st = TB.state;
    if (keep) st.settings = keep;
    if (TB.net) { TB.net.want = null; if (st.flags.testOpen) TB.net.URL = ""; }   // (each game has its own row on the boards: net.js)
    var seen = st.lastSeen;
    store.write();
    st.lastSeen = seen;   // (what the lookouts earned meanwhile is counted from here when the valley opens)
    return true;
  };
  store.letGo = function (id) {
    var c = current();
    if (c && c.st.created === id) { store.reset(); return true; }   // (the one being played)
    return putShelf(shelf().filter(function (e) { return e.st.created !== id; }));
  };

  // ---- a saved game as a file, to keep somewhere safe or carry to another computer or phone. It holds the game and
  // nothing else: not the key or the name used on the boards. sum: to tell a file that was cut short or changed.
  var FILE = "little-lions-save";
  store.toFile = function (st) {
    var s = JSON.stringify(st), who = String(st.name || "Pup").replace(/[^A-Za-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "Pup";
    return { name: "little-lions-" + who + "-day-" + (st.day || 1) + ".json", text: JSON.stringify({ file: FILE, version: TB.VERSION, sum: TB.hash(s), save: s }) };
  };
  // Does a hold what the game expects wherever b (a fresh game) has something? (left out is fine: load fills it in)
  function shaped(a, b, deep) {
    return Object.keys(b).every(function (k) {
      var x = a[k], y = b[k];
      if (x === undefined || y === null) return true;
      if (Array.isArray(y)) return Array.isArray(x);
      if (typeof x !== typeof y || x === null || Array.isArray(x) || (typeof x === "number" && !isFinite(x))) return false;
      return !deep || typeof y !== "object" || shaped(x, y, false);
    });
  }
  // Puts the game in a file's text on the shelf, beside the others: nothing there is ever written over.
  // Returns { ok: true, st } or { why: "file" (not one of ours, or damaged), "full" (six already), "room" (no space) }
  store.fromFile = function (text) {
    var f = null, st = null, ids = {}, list;
    try {
      f = JSON.parse(text);
      if (!f || f.file !== FILE || typeof f.save !== "string" || f.sum !== TB.hash(f.save)) return { why: "file" };
      st = JSON.parse(f.save, function (k, v) { return k === "__proto__" ? undefined : v; });
    } catch (e) { return { why: "file" }; }
    if (!st || typeof st !== "object" || st.v !== 1 || st.started !== true || typeof st.created !== "number" || !shaped(st, store.fresh(), true)) return { why: "file" };
    if (st.mode !== undefined && st.mode !== "story" && st.mode !== "normal") return { why: "file" };
    var tale = TB.mode.story(st);   // (asked before a second copy gets a number of its own)
    st.name = TB.cleanName(st.name) || "Pup";
    list = store.games();
    if (list.length >= store.MOST) return { why: "full" };
    list.forEach(function (g) { ids[g.id] = 1; });
    while (ids[st.created] || (!tale && tales().indexOf(st.created) >= 0)) st.created++;   // (the same game twice: a copy of its own)
    if (!putShelf(shelf().concat([{ s: JSON.stringify(st) }]))) return { why: "room" };
    if (tale) remember(st);
    return { ok: true, st: st };
  };

  store.exists = function () {
    if (unsaved()) return true;
    try { var s = JSON.parse(window.localStorage.getItem(SAVE_KEY) || "null"); return !!(s && s.started); } catch (e) { return false; }
  };

  // "1 biscuit", "12 biscuits"
  TB.biscuits = function (n) { return n + (n === 1 ? " biscuit" : " biscuits"); };

  // inventory helpers
  TB.inv = {
    count: function (id) { return TB.state.inv[id] || 0; },
    add: function (id, n) {
      n = n === undefined ? 1 : n;
      TB.state.inv[id] = (TB.state.inv[id] || 0) + n;
      if (id === "sunglasses" && n > 0 && TB.look) TB.look.gotShades("black");   // (to wear, from now on, even when this pair is given away)
      if (TB.state.inv[id] <= 0) {
        delete TB.state.inv[id];
        // the last one left the bag (given, sold, used) while it was being worn: it comes off
        var worn = id === "flower_crown" ? "crown" : id === "headphones" ? "headphones" : null;
        if (worn && TB.state.flags && TB.state.flags.wearing === worn) {
          TB.state.flags.wearing = null;
          if (TB.player) TB.player.accessory = null;
        }
      }
    },
    take: function (id, n) {
      n = n === undefined ? 1 : n;
      if ((TB.state.inv[id] || 0) < n) return false;
      TB.inv.add(id, -n);
      return true;
    },
    list: function () { return Object.keys(TB.state.inv); },
  };
  TB.packSize = function () { return Object.keys(TB.state.pack).length; };

  // ---------------------------------------------------------------- scenes
  TB.scene = null;
  TB.setScene = function (scene, arg) {
    if (TB.scene && TB.scene.exit) TB.scene.exit();
    TB.scene = scene;
    // the "jeffmentch.com" link sits where a left thumb starts a drag: show it on the title only
    var root = typeof document !== "undefined" && document.documentElement;
    if (root && root.classList) {
      if (scene && scene !== TB.title) root.classList.add("tb-in-game");
      else root.classList.remove("tb-in-game");
    }
    if (scene && scene.enter) scene.enter(arg);
  };

  // tiny event bus: systems talk to each other without knowing each other
  var listeners = {};
  TB.on = function (evt, fn) { (listeners[evt] = listeners[evt] || []).push(fn); };
  TB.emit = function (evt, a, b, c) {
    var l = listeners[evt];
    if (!l) return;
    for (var i = 0; i < l.length; i++) {
      try { l[i](a, b, c); } catch (e) { console.error("[tibbies] " + evt, e); }
    }
  };
})();
