/*
 * "Where did you look?" (markup in _includes/gaze-test.html).
 *
 * A moving-window stand-in for eye tracking: the scene is blurred and only a
 * small window around the pointer is sharp, so the pointer shows what the
 * visitor went looking for. After 8 seconds their dwell map is compared with
 * a simple bottom-up salience map computed here from the same picture
 * (centre-surround contrast in intensity and two colour-opponent channels,
 * plus edges). It is a teaching model, not the one used in the research.
 */
(function () {
  "use strict";

  var root = document.querySelector("[data-gaze]");
  if (!root) return;

  function $(sel) {
    return root.querySelector(sel);
  }

  var stage = $("[data-gaze-stage]");
  var canvas = $("[data-gaze-canvas]");
  var cover = $("[data-gaze-cover]");
  var hint = $("[data-gaze-hint]");
  var clockEl = $("[data-gaze-clock]");
  var startBtn = $("[data-gaze-start]");
  var views = $("[data-gaze-views]");
  var results = $("[data-gaze-results]");
  var ctx = canvas.getContext("2d");
  if (!ctx) return;

  var SCENES = [
    { file: "sign.jpg", label: "an infrared street scene with a road sign, a person, and a small dog" },
    { file: "house.jpg", label: "an infrared photograph of a house and garden" },
    { file: "daisies.jpg", label: "an infrared photograph of daisies" }
  ];
  var BASE = root.getAttribute("data-gaze-base") || "/assets/gaze/";
  var DURATION = 8;
  var GW = 96; // analysis grid
  var GH = 72;
  var WINDOW = 0.11; // window radius as a share of the picture width
  var TOP = 0.2; // the model's "hot spots": its top fifth
  var YOU = [110, 231, 183];
  var MODEL = [247, 178, 103];

  var state = "loading"; // loading | idle | running | done
  var scene = 0;
  var img = null;
  var blurred = document.createElement("canvas");
  var patch = document.createElement("canvas");
  var heat = document.createElement("canvas");
  heat.width = GW;
  heat.height = GH;
  var salience = null; // Float32Array, 0..1
  var hot = null; // Uint8Array: 1 where the model is in its top fifth
  var dwell = new Float32Array(GW * GH);
  var seen = new Uint8Array(GW * GH);
  var path = [];
  var pointer = null; // { x, y } as 0..1 of the picture
  var elapsed = 0;
  var view = "both";
  var W = 0;
  var H = 0;
  var raf = 0;
  var last = 0;
  var refocus = false; // "Next scene" was pressed while it held focus

  // ---- Salience ----

  // Separable box blur, run three times: close to a Gaussian.
  function blur(src, radius) {
    var a = new Float32Array(src);
    var b = new Float32Array(src.length);
    for (var pass = 0; pass < 3; pass++) {
      var x, y, k, sum, n;
      for (y = 0; y < GH; y++) {
        for (x = 0; x < GW; x++) {
          sum = 0;
          n = 0;
          for (k = -radius; k <= radius; k++) {
            if (x + k < 0 || x + k >= GW) continue;
            sum += a[y * GW + x + k];
            n++;
          }
          b[y * GW + x] = sum / n;
        }
      }
      for (y = 0; y < GH; y++) {
        for (x = 0; x < GW; x++) {
          sum = 0;
          n = 0;
          for (k = -radius; k <= radius; k++) {
            if (y + k < 0 || y + k >= GH) continue;
            sum += b[(y + k) * GW + x];
            n++;
          }
          a[y * GW + x] = sum / n;
        }
      }
    }
    return a;
  }

  function normalize(map) {
    var lo = Infinity;
    var hi = -Infinity;
    var i;
    for (i = 0; i < map.length; i++) {
      if (map[i] < lo) lo = map[i];
      if (map[i] > hi) hi = map[i];
    }
    var span = hi - lo || 1;
    for (i = 0; i < map.length; i++) map[i] = (map[i] - lo) / span;
    return map;
  }

  function centreSurround(channel) {
    var out = new Float32Array(channel.length);
    var pairs = [
      [1, 5],
      [2, 9]
    ];
    for (var p = 0; p < pairs.length; p++) {
      var c = blur(channel, pairs[p][0]);
      var s = blur(channel, pairs[p][1]);
      for (var i = 0; i < out.length; i++) out[i] += Math.abs(c[i] - s[i]);
    }
    return normalize(out);
  }

  function buildSalience() {
    var small = document.createElement("canvas");
    small.width = GW;
    small.height = GH;
    var sctx = small.getContext("2d");
    sctx.drawImage(img, 0, 0, GW, GH);
    var px = sctx.getImageData(0, 0, GW, GH).data;
    var n = GW * GH;
    var inten = new Float32Array(n);
    var rg = new Float32Array(n);
    var by = new Float32Array(n);
    var i;
    for (i = 0; i < n; i++) {
      var r = px[i * 4] / 255;
      var g = px[i * 4 + 1] / 255;
      var b = px[i * 4 + 2] / 255;
      inten[i] = (r + g + b) / 3;
      rg[i] = r - g;
      by[i] = b - (r + g) / 2;
    }
    var edges = new Float32Array(n);
    var soft = blur(inten, 1);
    for (var y = 1; y < GH - 1; y++) {
      for (var x = 1; x < GW - 1; x++) {
        var dx = soft[y * GW + x + 1] - soft[y * GW + x - 1];
        var dy = soft[(y + 1) * GW + x] - soft[(y - 1) * GW + x];
        edges[y * GW + x] = Math.sqrt(dx * dx + dy * dy);
      }
    }
    var maps = [centreSurround(inten), centreSurround(rg), centreSurround(by), normalize(blur(edges, 2))];
    var total = new Float32Array(n);
    for (i = 0; i < n; i++) total[i] = maps[0][i] + (maps[1][i] + maps[2][i]) / 2 + maps[3][i] * 0.6;
    // Fade the outer rim, where the blurs have less to average over.
    for (i = 0; i < n; i++) {
      var ex = Math.min(i % GW, GW - 1 - (i % GW));
      var ey = Math.min(Math.floor(i / GW), GH - 1 - Math.floor(i / GW));
      total[i] *= Math.min(1, (Math.min(ex, ey) + 1) / 4);
    }
    salience = normalize(blur(total, 1));

    var sorted = Array.prototype.slice.call(salience).sort(function (a, c) {
      return a - c;
    });
    var cut = sorted[Math.floor(n * (1 - TOP))];
    hot = new Uint8Array(n);
    for (i = 0; i < n; i++) hot[i] = salience[i] >= cut ? 1 : 0;
  }

  // ---- Drawing ----

  function resize() {
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var w = Math.min(1280, Math.round(stage.clientWidth * dpr));
    if (!w || w === W) return;
    W = w;
    H = Math.round((w * 3) / 4);
    canvas.width = W;
    canvas.height = H;
    buildBlur();
  }

  function buildBlur() {
    if (!img || !W) return;
    // Shrink to a thumbnail and scale back up: the gist survives, detail does not.
    var tiny = document.createElement("canvas");
    tiny.width = 36;
    tiny.height = 27;
    tiny.getContext("2d").drawImage(img, 0, 0, tiny.width, tiny.height);
    blurred.width = W;
    blurred.height = H;
    var bctx = blurred.getContext("2d");
    bctx.imageSmoothingEnabled = true;
    bctx.imageSmoothingQuality = "high";
    bctx.drawImage(tiny, 0, 0, W, H);
    bctx.fillStyle = "rgba(0, 0, 0, 0.3)";
    bctx.fillRect(0, 0, W, H);
  }

  function drawWindow() {
    var r = Math.round(W * WINDOW);
    var cx = pointer.x * W;
    var cy = pointer.y * H;
    var size = r * 2;
    if (patch.width !== size) {
      patch.width = size;
      patch.height = size;
    }
    var pctx = patch.getContext("2d");
    pctx.globalCompositeOperation = "source-over";
    pctx.clearRect(0, 0, size, size);
    var kx = img.naturalWidth / W;
    var ky = img.naturalHeight / H;
    pctx.drawImage(img, (cx - r) * kx, (cy - r) * ky, size * kx, size * ky, 0, 0, size, size);
    var fade = pctx.createRadialGradient(r, r, r * 0.55, r, r, r);
    fade.addColorStop(0, "rgba(0, 0, 0, 1)");
    fade.addColorStop(1, "rgba(0, 0, 0, 0)");
    pctx.globalCompositeOperation = "destination-in";
    pctx.fillStyle = fade;
    pctx.fillRect(0, 0, size, size);
    ctx.drawImage(patch, cx - r, cy - r);
  }

  function drawHeat(map, rgb, peak, gamma) {
    var hctx = heat.getContext("2d");
    var data = hctx.createImageData(GW, GH);
    for (var i = 0; i < map.length; i++) {
      var v = Math.min(1, map[i] / peak);
      data.data[i * 4] = rgb[0];
      data.data[i * 4 + 1] = rgb[1];
      data.data[i * 4 + 2] = rgb[2];
      data.data[i * 4 + 3] = 235 * Math.pow(v, gamma);
    }
    hctx.putImageData(data, 0, 0);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.globalCompositeOperation = "screen";
    ctx.drawImage(heat, 0, 0, W, H);
    ctx.globalCompositeOperation = "source-over";
  }

  function drawPath() {
    if (path.length < 2) return;
    ctx.strokeStyle = "rgba(244, 240, 232, 0.55)";
    ctx.lineWidth = Math.max(1, W * 0.0018);
    ctx.lineJoin = "round";
    ctx.beginPath();
    ctx.moveTo(path[0].x * W, path[0].y * H);
    for (var i = 1; i < path.length; i++) ctx.lineTo(path[i].x * W, path[i].y * H);
    ctx.stroke();
  }

  function draw() {
    if (!img || !W) return;
    if (state === "done") {
      ctx.drawImage(img, 0, 0, W, H);
      if (view === "photo") return;
      ctx.fillStyle = "rgba(0, 0, 0, 0.62)";
      ctx.fillRect(0, 0, W, H);
      if (view === "model" || view === "both") drawHeat(salience, MODEL, 1, 2.4);
      if (view === "you" || view === "both") {
        var peak = 0;
        for (var i = 0; i < dwell.length; i++) if (dwell[i] > peak) peak = dwell[i];
        if (peak) drawHeat(dwell, YOU, peak, 1.2);
        drawPath();
      }
      return;
    }
    ctx.drawImage(blurred, 0, 0);
    if (state === "running" && pointer) drawWindow();
  }

  // ---- The run ----

  function clock() {
    if (state !== "running") {
      clockEl.textContent = "";
      return;
    }
    var left = Math.max(0, Math.ceil(DURATION - elapsed));
    clockEl.textContent = "0:" + (left < 10 ? "0" : "") + left;
  }

  function track(dt) {
    var gx = pointer.x * GW;
    var gy = pointer.y * GH;
    var sigma = (GW * WINDOW) / 2.4;
    var reach = Math.ceil(GW * WINDOW);
    for (var y = Math.max(0, Math.floor(gy - reach)); y <= Math.min(GH - 1, Math.ceil(gy + reach)); y++) {
      for (var x = Math.max(0, Math.floor(gx - reach)); x <= Math.min(GW - 1, Math.ceil(gx + reach)); x++) {
        var d2 = (x + 0.5 - gx) * (x + 0.5 - gx) + (y + 0.5 - gy) * (y + 0.5 - gy);
        if (d2 > reach * reach) continue;
        dwell[y * GW + x] += dt * Math.exp(-d2 / (2 * sigma * sigma));
        seen[y * GW + x] = 1;
      }
    }
    var lastPoint = path[path.length - 1];
    if (!lastPoint || Math.abs(lastPoint.x - pointer.x) + Math.abs(lastPoint.y - pointer.y) > 0.006) {
      path.push({ x: pointer.x, y: pointer.y });
    }
  }

  function summarize() {
    var total = 0;
    var onHot = 0;
    var explored = 0;
    for (var i = 0; i < dwell.length; i++) {
      total += dwell[i];
      if (hot && hot[i]) onHot += dwell[i];
      explored += seen[i];
    }
    return {
      looked: total > 0,
      overlap: total ? onHot / total : 0,
      explored: explored / dwell.length
    };
  }

  function finish() {
    state = "done";
    stage.classList.remove("is-running");
    clock();
    var r = summarize();
    var pct = Math.round(r.overlap * 100);
    var headline;
    var note;
    if (!r.looked) {
      headline = "Nothing recorded.";
      note = "Move your pointer over the picture, or drag a finger across it, while the clock runs.";
    } else {
      headline = pct + "% of your looking landed on the model's hot spots.";
      if (r.overlap >= 0.45) {
        note =
          "That is well above the 20% expected by chance: in this scene, simple contrast and color predicted a good share of where you went.";
      } else if (r.overlap >= 0.27) {
        note =
          "That is above the 20% expected by chance, but most of your looking went somewhere the model did not rate highly.";
      } else {
        note =
          "That is close to the 20% expected by chance: whatever guided you here, it was not mainly contrast and color.";
      }
    }
    $("[data-gaze-headline]").textContent = headline;
    $("[data-gaze-note]").textContent = note;
    $('[data-gaze-stat="overlap"]').textContent = r.looked ? pct + "%" : "–";
    $('[data-gaze-stat="explored"]').textContent = Math.round(r.explored * 100) + "%";
    setView("both");
    views.hidden = false;
    results.hidden = false;
    canvas.setAttribute("aria-label", "Your looking and the model's prediction drawn over " + SCENES[scene].label);
    if (window.siteAudio && window.siteAudio.tick) window.siteAudio.tick();
  }

  function reset() {
    state = img ? "idle" : "loading";
    elapsed = 0;
    pointer = null;
    path = [];
    dwell = new Float32Array(GW * GH);
    seen = new Uint8Array(GW * GH);
    views.hidden = true;
    results.hidden = true;
    cover.hidden = false;
    startBtn.disabled = !img;
    stage.classList.remove("is-running");
    canvas.setAttribute("aria-label", "A blurred photograph: " + SCENES[scene].label);
    clock();
  }

  function start() {
    if (state !== "idle") return;
    state = "running";
    cover.hidden = true;
    stage.classList.add("is-running");
    clock();
    if (window.siteAudio && window.siteAudio.tick) window.siteAudio.tick();
    wake();
  }

  function step(dt) {
    if (state !== "running") return;
    // The clock only runs once the visitor has started looking.
    if (!pointer && !path.length) return;
    elapsed += dt;
    if (pointer) track(dt);
    clock();
    if (elapsed >= DURATION) finish();
  }

  function frame(now) {
    raf = 0;
    var dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    step(dt);
    draw();
    if (state === "running") raf = window.requestAnimationFrame(frame);
  }

  function wake() {
    if (raf) return;
    last = window.performance.now();
    raf = window.requestAnimationFrame(frame);
  }

  function load(index) {
    scene = index % SCENES.length;
    img = null;
    reset();
    var next = new Image();
    next.onload = function () {
      img = next;
      buildSalience();
      W = 0;
      resize();
      reset();
      draw();
      if (refocus) {
        refocus = false;
        var at = document.activeElement;
        if (!at || at === document.body || root.contains(at)) startBtn.focus();
      }
    };
    next.src = BASE + SCENES[scene].file;
  }

  function setView(v) {
    view = v;
    var buttons = views.querySelectorAll("[data-gaze-view]");
    for (var i = 0; i < buttons.length; i++) {
      buttons[i].setAttribute("aria-pressed", buttons[i].getAttribute("data-gaze-view") === v ? "true" : "false");
    }
    draw();
  }

  // ---- Input ----

  function place(e) {
    var box = stage.getBoundingClientRect();
    pointer = {
      x: Math.min(1, Math.max(0, (e.clientX - box.left) / box.width)),
      y: Math.min(1, Math.max(0, (e.clientY - box.top) / box.height))
    };
  }

  startBtn.addEventListener("click", function (e) {
    if (state !== "idle") return;
    start();
    // Start is hidden now: move focus to the picture so the arrow keys can steer.
    stage.focus({ preventScroll: true });
    // A keyboard press has no pointer to wait for, so the window opens in the middle.
    if (e.detail === 0) pointer = { x: 0.5, y: 0.5 };
  });

  stage.addEventListener("pointerdown", function (e) {
    if (state === "running") place(e);
  });
  stage.addEventListener("pointermove", function (e) {
    if (state === "running") place(e);
  });
  stage.addEventListener("pointerleave", function () {
    pointer = null;
  });
  stage.addEventListener("pointerup", function (e) {
    if (e.pointerType !== "mouse") pointer = null;
  });
  stage.addEventListener("pointercancel", function () {
    pointer = null;
  });
  stage.addEventListener("keydown", function (e) {
    if (state !== "running" || e.metaKey || e.ctrlKey || e.altKey) return;
    var p = pointer || { x: 0.5, y: 0.5 };
    var d = 0.05;
    if (e.key === "ArrowLeft") p.x = Math.max(0, p.x - d);
    else if (e.key === "ArrowRight") p.x = Math.min(1, p.x + d);
    else if (e.key === "ArrowUp") p.y = Math.max(0, p.y - d);
    else if (e.key === "ArrowDown") p.y = Math.min(1, p.y + d);
    else return;
    e.preventDefault();
    pointer = p;
  });

  views.addEventListener("click", function (e) {
    var btn = e.target.closest ? e.target.closest("button") : null;
    if (!btn) return;
    if (btn.hasAttribute("data-gaze-next")) {
      // This button is about to be hidden: Start takes its focus once the picture loads.
      refocus = views.contains(document.activeElement);
      load(scene + 1);
    } else if (btn.hasAttribute("data-gaze-view")) setView(btn.getAttribute("data-gaze-view"));
  });

  window.addEventListener("resize", function () {
    resize();
    draw();
  });

  try {
    if (window.matchMedia("(pointer: coarse)").matches) {
      hint.textContent = "Then drag a finger across the picture to look around.";
    }
  } catch (e) {}

  load(0);

  // For checking the run without waiting.
  window.gazeTest = {
    start: start,
    look: function (x, y, seconds) {
      pointer = { x: x, y: y };
      for (var t = 0; t < seconds; t += 1 / 60) step(1 / 60);
      resize();
      draw();
    },
    state: function () {
      return { state: state, scene: SCENES[scene].file, elapsed: elapsed, points: path.length, summary: summarize() };
    },
    hottest: function () {
      var best = 0;
      for (var i = 1; i < salience.length; i++) if (salience[i] > salience[best]) best = i;
      return { x: ((best % GW) + 0.5) / GW, y: (Math.floor(best / GW) + 0.5) / GH };
    }
  };
})();
