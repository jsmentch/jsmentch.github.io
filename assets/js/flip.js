/*
 * Perception flip test (markup in _includes/flip-test.html).
 *
 * Default: a sphere of dots drawn with no depth cues, so the front can be seen
 * moving left or right and the brain switches between the two on its own.
 * With red/cyan glasses: true binocular rivalry, one tilted grating per eye.
 *
 * The visitor reports what they see for one minute; we show how often it
 * flipped and how long each view held.
 */
(function () {
  "use strict";

  var root = document.querySelector("[data-flip]");
  if (!root) return;

  function $(sel) {
    return root.querySelector(sel);
  }

  var stage = $("[data-flip-stage]");
  var canvas = $("[data-flip-canvas]");
  var strip = $("[data-flip-strip]");
  var countEl = $("[data-flip-count]");
  var clockEl = $("[data-flip-clock]");
  var startBtn = $("[data-flip-start]");
  var glassesBox = $("[data-flip-glasses]");
  var stepReport = $("[data-flip-step-report]");
  var results = $("[data-flip-results]");
  var keys = {
    L: $('[data-flip-key="L"]'),
    R: $('[data-flip-key="R"]')
  };
  var ctx = canvas.getContext("2d");
  var sctx = strip.getContext("2d");
  if (!ctx || !sctx) return;

  var DURATION = 60;
  var DOTS = 380;
  var SPEED = 1.2; // radians per second, about 70 degrees
  var COLOR = { L: "#6ee7b7", R: "#f7b267" };

  var COPY = {
    sphere: {
      L: "Left",
      R: "Right",
      share: "Left / right",
      step: "Say which way the front of the sphere is moving: press <kbd>←</kbd> or <kbd>→</kbd>, or tap a button.",
      label: "A sphere of dots that can be seen turning left or right",
      note: "The dots never changed direction. Every flip was your brain changing its mind about the same picture.",
      caveat:
        "A turning sphere is a different test from binocular rivalry, so these numbers cannot be compared with the ones in the paper."
    },
    glasses: {
      L: "Leans left ╲",
      R: "Leans right ╱",
      share: "╲ / ╱",
      step: "Put the glasses on. Say which stripes you see: press <kbd>←</kbd> when they lean left (╲), <kbd>→</kbd> when they lean right (╱).",
      label: "Two overlapping striped patches, one red and one cyan, tilted in opposite directions",
      note: "Each eye saw a different pattern the whole time. Every switch was your brain choosing between them.",
      caveat:
        "This is real binocular rivalry, but on an uncalibrated screen with paper glasses, so the numbers are for fun and not for comparison with the paper."
    }
  };

  var reduceMotion = false;
  try {
    reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  } catch (e) {}

  var state = "idle"; // idle | counting | running | done
  var mode = "sphere";
  var elapsed = 0;
  var countdown = 0;
  var angle = 0;
  var current = null;
  var events = []; // { t: seconds into the run, v: "L" | "R" }
  var dots = [];
  var size = 0;
  var dpr = 1;
  var grating = null;
  var onScreen = true;
  var raf = 0;
  var last = 0;

  var i;
  for (i = 0; i < DOTS; i++) {
    // Uniform on a sphere: uniform height, uniform longitude.
    var h = Math.random() * 2 - 1;
    dots.push({ h: h, r: Math.sqrt(1 - h * h), lon: Math.random() * Math.PI * 2 });
  }

  // ---- Drawing ----

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    var w = Math.round(stage.clientWidth * dpr);
    if (w && w !== size) {
      size = w;
      canvas.width = size;
      canvas.height = size;
      grating = null;
    }
    var sw = Math.round(strip.clientWidth * dpr);
    var sh = Math.round(strip.clientHeight * dpr);
    if (sw && (strip.width !== sw || strip.height !== sh)) {
      strip.width = sw;
      strip.height = sh;
    }
  }

  function drawSphere() {
    var c = size / 2;
    var R = size * 0.36;
    var d = Math.max(1.2, size * 0.0058);
    ctx.fillStyle = "#000";
    ctx.fillRect(0, 0, size, size);
    // Every dot is the same size and brightness, front or back, and there is
    // no perspective: nothing on screen says which way the sphere turns.
    ctx.fillStyle = "rgba(244, 240, 232, 0.9)";
    ctx.beginPath();
    for (var n = 0; n < dots.length; n++) {
      var p = dots[n];
      var x = c + R * p.r * Math.sin(p.lon + angle);
      var y = c + R * p.h;
      ctx.moveTo(x + d, y);
      ctx.arc(x, y, d, 0, Math.PI * 2);
    }
    ctx.fill();
    fixation("#ef6f6c");
  }

  function fixation(color) {
    var c = size / 2;
    ctx.fillStyle = "#000";
    ctx.beginPath();
    ctx.arc(c, c, size * 0.022, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(c, c, size * 0.009, 0, Math.PI * 2);
    ctx.fill();
  }

  // Red stripes lean left, cyan stripes lean right. Through red/cyan glasses
  // each eye gets one of them.
  function buildGrating() {
    var img = ctx.createImageData(size, size);
    var data = img.data;
    var c = size / 2;
    var R = size * 0.25;
    var edge = Math.max(2, size * 0.02);
    var k = (Math.PI * 2) / (size * 0.052);
    var s = Math.SQRT1_2;
    for (var y = 0; y < size; y++) {
      for (var x = 0; x < size; x++) {
        var dx = x - c;
        var dy = y - c;
        var dist = Math.sqrt(dx * dx + dy * dy);
        var o = (y * size + x) * 4;
        data[o + 3] = 255;
        if (dist > R) continue;
        var win = Math.min(1, (R - dist) / edge);
        win = win * win * (3 - 2 * win);
        var left = 0.5 + 0.5 * Math.sin(k * (dx - dy) * s);
        var right = 0.5 + 0.5 * Math.sin(k * (dx + dy) * s);
        data[o] = 255 * win * left;
        data[o + 1] = 175 * win * right;
        data[o + 2] = 175 * win * right;
      }
    }
    grating = img;
  }

  function drawGlasses() {
    if (!grating) buildGrating();
    ctx.putImageData(grating, 0, 0);
    // A white ring and dot are seen by both eyes and keep them lined up.
    var c = size / 2;
    ctx.strokeStyle = "rgba(255, 255, 255, 0.8)";
    ctx.lineWidth = Math.max(1.5, size * 0.006);
    ctx.beginPath();
    ctx.arc(c, c, size * 0.33, 0, Math.PI * 2);
    ctx.stroke();
    fixation("#fff");
  }

  function drawStrip() {
    var w = strip.width;
    var hgt = strip.height;
    sctx.clearRect(0, 0, w, hgt);
    for (var n = 0; n < events.length; n++) {
      var a = events[n].t;
      var b = n + 1 < events.length ? events[n + 1].t : elapsed;
      sctx.fillStyle = COLOR[events[n].v];
      sctx.fillRect((a / DURATION) * w, 0, Math.max(1, ((b - a) / DURATION) * w), hgt);
    }
    if (state === "running") {
      sctx.fillStyle = "rgba(244, 240, 232, 0.9)";
      sctx.fillRect(Math.min(w - 2, (elapsed / DURATION) * w), 0, 2, hgt);
    }
  }

  function draw() {
    if (!size) return;
    if (mode === "glasses") drawGlasses();
    else drawSphere();
    drawStrip();
  }

  // ---- The run ----

  function clock() {
    var left = Math.max(0, Math.ceil(DURATION - elapsed));
    clockEl.textContent = Math.floor(left / 60) + ":" + (left % 60 < 10 ? "0" : "") + (left % 60);
  }

  function setKeys() {
    keys.L.disabled = keys.R.disabled = state !== "running";
    keys.L.classList.toggle("is-on", current === "L");
    keys.R.classList.toggle("is-on", current === "R");
    keys.L.setAttribute("aria-pressed", current === "L" ? "true" : "false");
    keys.R.setAttribute("aria-pressed", current === "R" ? "true" : "false");
  }

  function applyMode() {
    var copy = COPY[mode];
    root.querySelector('[data-flip-label="L"]').textContent = copy.L;
    root.querySelector('[data-flip-label="R"]').textContent = copy.R;
    root.querySelector('[data-flip-legend="L"]').textContent = copy.L;
    root.querySelector('[data-flip-legend="R"]').textContent = copy.R;
    stepReport.innerHTML = copy.step;
    canvas.setAttribute("aria-label", copy.label);
  }

  function reset() {
    state = "idle";
    elapsed = 0;
    current = null;
    events = [];
    results.hidden = true;
    countEl.classList.remove("is-shown");
    startBtn.textContent = "Start";
    startBtn.removeAttribute("aria-disabled");
    glassesBox.disabled = false;
    setKeys();
    clock();
  }

  function start() {
    if (state === "counting" || state === "running") return;
    reset();
    state = "counting";
    countdown = 3;
    countEl.textContent = "3";
    countEl.classList.add("is-shown");
    // Not the disabled property: that would drop keyboard focus from the button just pressed.
    startBtn.setAttribute("aria-disabled", "true");
    glassesBox.disabled = true;
    wake();
  }

  function report(v) {
    if (state !== "running" || v === current) return;
    current = v;
    events.push({ t: elapsed, v: v });
    setKeys();
    if (window.siteAudio && window.siteAudio.tick) window.siteAudio.tick();
  }

  function summarize() {
    var out = { flips: Math.max(0, events.length - 1), hold: 0, L: 0, R: 0, answered: events.length > 0 };
    var sum = 0;
    for (var n = 0; n < events.length; n++) {
      var end = n + 1 < events.length ? events[n + 1].t : DURATION;
      var len = end - events[n].t;
      out[events[n].v] += len;
      // The last view was cut off by the clock, so it stays out of the average.
      if (n + 1 < events.length) sum += len;
    }
    if (out.flips) out.hold = sum / out.flips;
    return out;
  }

  function finish() {
    state = "done";
    elapsed = DURATION;
    current = null;
    setKeys();
    clock();

    var r = summarize();
    var copy = COPY[mode];
    var headline;
    var note = copy.note;
    if (!r.answered) {
      headline = "No answers recorded.";
      note = "Press ← or → (or tap the buttons) while it runs to say what you see.";
    } else if (!r.flips) {
      headline = "It never flipped for you.";
      note =
        "That happens. Some people lock on to one view for a long time. Blinking, or looking away and back, often shakes it loose.";
    } else {
      headline =
        "It flipped " +
        r.flips +
        (r.flips === 1 ? " time" : " times") +
        ". Each view held for about " +
        r.hold.toFixed(1) +
        " seconds.";
    }
    var total = r.L + r.R;
    $("[data-flip-headline]").textContent = headline;
    $('[data-flip-stat="flips"]').textContent = r.flips;
    $('[data-flip-stat="hold"]').textContent = r.flips ? r.hold.toFixed(1) + " s" : "–";
    $('[data-flip-stat-label="share"]').textContent = copy.share;
    $('[data-flip-stat="share"]').textContent = total
      ? Math.round((r.L / total) * 100) + "% / " + Math.round((r.R / total) * 100) + "%"
      : "–";
    $("[data-flip-note]").textContent = note;
    $("[data-flip-caveat]").textContent = r.answered ? copy.caveat : "";
    results.hidden = false;
    startBtn.textContent = "Run again";
    startBtn.removeAttribute("aria-disabled");
    glassesBox.disabled = false;
  }

  function step(dt) {
    var moving = state === "counting" || state === "running" || !reduceMotion;
    if (moving) angle += SPEED * dt;
    if (state === "counting") {
      countdown -= dt;
      if (countdown <= 0) {
        state = "running";
        elapsed = 0;
        countEl.classList.remove("is-shown");
        setKeys();
      } else {
        countEl.textContent = String(Math.ceil(countdown));
      }
    } else if (state === "running") {
      elapsed += dt;
      clock();
      if (elapsed >= DURATION) finish();
    }
  }

  function busy() {
    return state === "counting" || state === "running";
  }

  function frame(now) {
    raf = 0;
    var dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    step(dt);
    draw();
    if (busy() || (onScreen && !reduceMotion && mode === "sphere")) {
      raf = window.requestAnimationFrame(frame);
    }
  }

  function wake() {
    if (raf) return;
    last = window.performance.now();
    raf = window.requestAnimationFrame(frame);
  }

  // ---- Input ----

  startBtn.addEventListener("click", start);

  keys.L.addEventListener("click", function () {
    report("L");
  });
  keys.R.addEventListener("click", function () {
    report("R");
  });

  // Tapping either half of the picture also answers.
  stage.addEventListener("click", function () {
    if (state === "idle") start();
  });

  stage.addEventListener("pointerdown", function (e) {
    if (state !== "running") return;
    var box = stage.getBoundingClientRect();
    report(e.clientX - box.left < box.width / 2 ? "L" : "R");
  });

  document.addEventListener("keydown", function (e) {
    if (state !== "running" || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    var tag = e.target && e.target.tagName;
    if (tag === "TEXTAREA" || tag === "SELECT" || (tag === "INPUT" && e.target.type !== "checkbox")) return;
    e.preventDefault();
    report(e.key === "ArrowLeft" ? "L" : "R");
  });

  glassesBox.addEventListener("change", function () {
    mode = glassesBox.checked ? "glasses" : "sphere";
    reset();
    applyMode();
    resize();
    draw();
    wake();
  });

  window.addEventListener("resize", function () {
    resize();
    draw();
  });

  if ("IntersectionObserver" in window) {
    new IntersectionObserver(function (entries) {
      onScreen = entries[entries.length - 1].isIntersecting;
      if (onScreen) wake();
    }).observe(stage);
  }

  applyMode();
  reset();
  resize();
  draw();
  wake();

  // For checking the run without waiting a minute.
  window.flipTest = {
    start: start,
    report: report,
    advance: function (seconds) {
      for (var t = 0; t < seconds; t += 1 / 60) step(1 / 60);
      resize();
      draw();
    },
    state: function () {
      return { state: state, mode: mode, elapsed: elapsed, events: events.slice(), summary: summarize() };
    }
  };
})();
