/* Little Lions: core. Canvas, assets, coat recolouring, input, save.
   Everything hangs off window.TB. Plain scripts, no build step. */
(function () {
  "use strict";

  var TB = (window.TB = { VERSION: 1 });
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
  };

  TB.resize = function () {
    var W = Math.max(200, window.innerWidth), H = Math.max(200, window.innerHeight);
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
    joy: { active: false, x: 0, y: 0, sx: 0, sy: 0, id: -1 },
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
    function joyOff() { input.joy.active = false; input.joy.x = 0; input.joy.y = 0; }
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
        var j = input.joy, max = 22;
        j.active = true; j.sx = start.x; j.sy = start.y;
        var m = Math.min(1, d / max);
        j.x = d > 0 ? (dx / d) * m : 0; j.y = d > 0 ? (dy / d) * m : 0;
        if (m < 0.25) { j.x = 0; j.y = 0; }
      }
    });
    // cancelled: the browser took the touch away (edge gesture, palm, a call). Nothing is pressed, nobody walks.
    function end(e, cancelled) {
      if (e.pointerId === uiId) {
        uiId = null;
        if (TB.ui && cancelled) { if (TB.ui.cancelPress) TB.ui.cancelPress(); }
        else if (TB.ui && TB.ui.hitTest) { var q = pos(e); TB.ui.hitTest(q.x, q.y, false); }
      } else if (start && e.pointerId === start.id) {
        if (!cancelled && !start.moved && performance.now() - start.t < 600) { var p = pos(e); input.taps.push({ x: p.x, y: p.y }); }
        joyOff();
        start = null;
      }
      input.pointer.down = !!start || uiId !== null;
    }
    canvas.addEventListener("pointerup", function (e) { end(e, false); });
    canvas.addEventListener("pointercancel", function (e) { end(e, true); });
    window.addEventListener("blur", function () {
      start = null;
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
      created: Date.now(),
      lastSeen: Date.now(),
      started: false,
      name: "Pup",
      coat: "cream",
      markings: { mask: true, socks: false, bib: true },
      x: 0, y: 0, dir: "down",
      biscuits: 0,
      inv: {},
      pack: {},          // id -> {hearts, joined}
      met: {},           // id -> timestamp of first meeting
      followers: [],
      flags: {},
      stats: { balloons: 0, barks: 0, digs: 0, harvests: 0, wheels: 0, pingpongWins: 0, steps: 0, pets: 0 },
      clock: 7 * 60,     // minutes since midnight, in-game
      day: 1,
      garden: [],
      decor: [],
      forage: {},        // node id -> day picked
      dug: {},           // spot id -> day dug
      wheels: {},        // wheel id -> day spun
      delve: { best: 0, runs: 0, gear: [], charms: {}, banked: 0 },
      settings: { sound: true, music: true },
      facts: [],
      seenEnding: false,
    };
  };

  // store.failed is true while the browser refuses to keep the save (storage blocked or full).
  // The valley then lives in memory only: never swap it for whatever older save is on disk.
  store.failed = false;
  function unsaved() { return !!(store.failed && TB.state && TB.state.started); }

  store.load = function () {
    if (unsaved()) return true;
    var s = null;
    try { s = JSON.parse(window.localStorage.getItem(SAVE_KEY) || "null"); } catch (e) { s = null; }
    var f = store.fresh();
    if (s && s.v === 1) {
      // fill in anything a newer build added
      Object.keys(f).forEach(function (k) {
        if (s[k] === undefined) s[k] = f[k];
        else if (f[k] && typeof f[k] === "object" && !Array.isArray(f[k]) && s[k] && typeof s[k] === "object") {
          Object.keys(f[k]).forEach(function (k2) { if (s[k][k2] === undefined) s[k][k2] = f[k][k2]; });
        }
      });
      TB.state = s;
      return true;
    }
    TB.state = f;
    return false;
  };

  store.write = function () {
    if (!TB.state) return;
    TB.state.lastSeen = Date.now();
    try {
      window.localStorage.setItem(SAVE_KEY, JSON.stringify(TB.state));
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
    TB.state = store.fresh();
    if (keep) TB.state.settings = keep;
  };

  store.exists = function () {
    if (unsaved()) return true;
    try { var s = JSON.parse(window.localStorage.getItem(SAVE_KEY) || "null"); return !!(s && s.started); } catch (e) { return false; }
  };

  // inventory helpers
  TB.inv = {
    count: function (id) { return TB.state.inv[id] || 0; },
    add: function (id, n) {
      n = n === undefined ? 1 : n;
      TB.state.inv[id] = (TB.state.inv[id] || 0) + n;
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
