/*
 * "Hold the balance" (markup in play.md).
 *
 * A branching model of cortical activity. About fifty excitatory cells sit on
 * a jittered lattice. When one fires it tries to set off each neighbor with
 * probability sigma / (number of neighbors), so sigma is the number of cells
 * each spike tries to recruit. Below about one, activity dies out; above, it
 * grows until refractoriness caps it. Sigma creeps up through a run.
 *
 * The player is the inhibition: a tap silences the cells around it for a
 * moment, at the cost of one slowly refilling charge. Stability drains while
 * the fraction of recently active cells is outside the healthy band.
 */
(function () {
  "use strict";

  var root = document.querySelector("[data-balance]");
  if (!root) return;
  var canvas = root.querySelector("[data-balance-canvas]");
  var ctx = canvas.getContext && canvas.getContext("2d");
  if (!ctx) return;

  function el(name) {
    return root.querySelector("[data-balance-" + name + "]");
  }
  var stage = el("stage");
  var overlay = el("overlay");
  var prompt = el("prompt");
  var startBtn = el("start");
  var needle = el("needle");
  var band = el("band");
  var stabilityEl = el("stability");
  var chargesEl = el("charges");
  var results = el("results");

  // ---- Tuning ----
  var CELLS = 52;
  var REFRACTORY = 0.4; // seconds a cell rests after firing
  var DELAY = 0.2; // seconds for a pulse to cross one lattice spacing
  var DRIVE = 0.045; // spontaneous spikes per cell per second (input from elsewhere)
  var WINDOW = 0.5; // a cell counts as active if it fired this recently
  var LO = 0.06; // activity below this is silence
  var HI = 0.5; // activity above this is a seizure
  var SCALE = 0.85; // activity at the right-hand end of the meter
  var INHIBIT_RADIUS = 1.4; // in lattice spacings
  var INHIBIT_TIME = 1.2; // seconds a tap keeps cells quiet
  var MAX_CHARGE = 4;
  var RECHARGE = 0.8; // seconds per charge
  var GRACE = 4; // seconds at the start before stability can drain
  var DRAIN_HIGH = 2.6; // seconds of seizure that empty a full stability bar
  var DRAIN_LOW = 8; // seconds of silence that do the same
  var REGAIN = 14; // seconds in the band that refill it
  var SIGMA_IDLE = 1.0;
  var SIGMA_START = 1.25;
  function sigmaAt(t) {
    return SIGMA_START + 0.012 * t;
  }

  // ---- State ----
  var rand = Math.random;
  var nodes = [];
  var spacing = 0.1;
  var aspect = 4 / 3;
  var pulses = [];
  var rings = [];
  var T = 0;
  var runT = 0;
  var sigma = SIGMA_IDLE;
  var activity = 0;
  var shown = 0;
  var running = false;
  var stability = 1;
  var charge = MAX_CHARGE;
  var score = 0;
  var cause = "";
  var best = null;
  var headless = false;

  try {
    best = JSON.parse(window.localStorage.getItem("balance-best") || "null");
  } catch (e) {}

  function seeded(seed) {
    var a = seed >>> 0;
    return function () {
      a = (a + 0x6d2b79f5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // Cells on a jittered hexagonal lattice; coordinates in units of stage height.
  function build() {
    var rect = stage.getBoundingClientRect();
    aspect = rect.height > 0 ? rect.width / rect.height : 4 / 3;
    spacing = Math.sqrt(aspect / (CELLS * 0.866));
    nodes = [];
    var margin = spacing * 0.62;
    var rows = Math.max(2, Math.round((1 - 2 * margin) / (spacing * 0.866)) + 1);
    var cols = Math.max(2, Math.round((aspect - 2 * margin) / spacing) + 1);
    var dy = (1 - 2 * margin) / (rows - 1);
    var dx = (aspect - 2 * margin - spacing / 2) / (cols - 1);
    for (var r = 0; r < rows; r++) {
      for (var c = 0; c < cols; c++) {
        nodes.push({
          x: margin + c * dx + (r % 2 ? spacing / 2 : 0) + (rand() - 0.5) * spacing * 0.36,
          y: margin + r * dy + (rand() - 0.5) * spacing * 0.36,
          nb: [],
          ref: 0,
          inh: 0,
          flash: 0,
          last: -9
        });
      }
    }
    var reach = Math.max(dx, dy / 0.866) * 1.42;
    for (var i = 0; i < nodes.length; i++) {
      for (var j = i + 1; j < nodes.length; j++) {
        var d = Math.hypot(nodes[i].x - nodes[j].x, nodes[i].y - nodes[j].y);
        if (d < reach) {
          nodes[i].nb.push({ j: j, d: d });
          nodes[j].nb.push({ j: i, d: d });
        }
      }
    }
    pulses = [];
    rings = [];
  }

  function fire(i) {
    var n = nodes[i];
    if (n.ref > 0 || n.inh > 0) return;
    n.ref = REFRACTORY;
    n.flash = 1;
    n.last = T;
    if (running && activity >= LO && activity <= HI) score++;
    var p = Math.min(0.92, sigma / n.nb.length);
    for (var k = 0; k < n.nb.length; k++) {
      if (rand() < p) {
        var e = n.nb[k];
        pulses.push({ a: i, b: e.j, t0: T, t1: T + (DELAY * e.d) / spacing });
      }
    }
  }

  function step(dt) {
    T += dt;
    if (running) {
      runT += dt;
      sigma = sigmaAt(runT);
    }
    var fade = Math.exp(-dt * 6);
    var input = DRIVE * (1 + 0.5 * Math.sin(T * 0.9)) * dt;
    var i;
    for (i = 0; i < nodes.length; i++) {
      var n = nodes[i];
      if (n.ref > 0) n.ref -= dt;
      if (n.inh > 0) n.inh -= dt;
      n.flash *= fade;
      if (rand() < input) fire(i);
    }
    var keep = 0;
    for (i = 0; i < pulses.length; i++) {
      var p = pulses[i];
      if (T >= p.t1) fire(p.b);
      else pulses[keep++] = p;
    }
    pulses.length = keep;

    var active = 0;
    for (i = 0; i < nodes.length; i++) if (T - nodes[i].last < WINDOW) active++;
    activity = active / nodes.length;
    shown += (activity - shown) * Math.min(1, dt * 8);

    if (!running) return;
    charge = Math.min(MAX_CHARGE, charge + dt / RECHARGE);
    if (runT > GRACE) {
      if (activity > HI) {
        stability -= dt / DRAIN_HIGH;
        cause = "seizure";
      } else if (activity < LO) {
        stability -= dt / DRAIN_LOW;
        cause = "silence";
      } else {
        stability = Math.min(1, stability + dt / REGAIN);
      }
      if (stability <= 0) finish();
    }
  }

  // Where a tap would do the most: the cell with the most active cells around it.
  function hottest() {
    var bestI = 0;
    var bestN = -1;
    var r = INHIBIT_RADIUS * spacing;
    for (var i = 0; i < nodes.length; i++) {
      var c = 0;
      for (var j = 0; j < nodes.length; j++) {
        if (T - nodes[j].last < WINDOW && Math.hypot(nodes[i].x - nodes[j].x, nodes[i].y - nodes[j].y) < r) c++;
      }
      if (c > bestN) {
        bestN = c;
        bestI = i;
      }
    }
    return { x: nodes[bestI].x, y: nodes[bestI].y, count: bestN };
  }

  // x and y in units of stage height.
  function inhibit(x, y) {
    if (!running || charge < 1) return false;
    charge -= 1;
    var r = INHIBIT_RADIUS * spacing;
    for (var i = 0; i < nodes.length; i++) {
      if (Math.hypot(nodes[i].x - x, nodes[i].y - y) < r) nodes[i].inh = INHIBIT_TIME;
    }
    rings.push({ x: x, y: y, t: T });
    if (!headless && window.siteAudio && window.siteAudio.tick) window.siteAudio.tick();
    return true;
  }

  // ---- Run control ----

  function start() {
    build();
    T = 0;
    runT = 0;
    sigma = sigmaAt(0);
    stability = 1;
    charge = MAX_CHARGE;
    score = 0;
    cause = "";
    running = true;
    // A few cells already talking, so the run does not open on silence.
    for (var k = 0; k < 5; k++) fire(Math.floor(rand() * nodes.length));
    overlay.hidden = true;
    results.hidden = true;
    stage.classList.add("is-running");
    stage.classList.remove("is-seizing");
  }

  function finish() {
    running = false;
    stage.classList.remove("is-running");
    var time = runT;
    var level = sigma;
    var isBest = !headless && (!best || time > best.time);
    if (isBest) {
      best = { time: +time.toFixed(1), score: score };
      try {
        window.localStorage.setItem("balance-best", JSON.stringify(best));
      } catch (e) {}
    }
    var secs = time.toFixed(0);
    var seizure = cause === "seizure";
    if (seizure) stage.classList.add("is-seizing");
    el("headline").textContent = seizure
      ? "Seizure after " + secs + " seconds."
      : "The network went silent after " + secs + " seconds.";
    el("r-time").textContent = time.toFixed(1) + " s";
    el("r-score").textContent = String(score);
    el("r-level").textContent = level.toFixed(2);
    el("note").textContent =
      (seizure
        ? "Excitation outran inhibition. By the end each spike was trying to set off " +
          level.toFixed(1) +
          " others, faster than your GABA could refill."
        : "Too much inhibition, or too little going on: the signals died before they could be passed along. Leave some activity alive, and save your charges for when it spreads.") +
      (isBest && time > 20 ? " That is your longest run on this device." : "");
    results.hidden = false;
    prompt.textContent = seizure ? "It ran away from you." : "It went quiet.";
    startBtn.textContent = "Play again";
    overlay.hidden = false;
    sigma = SIGMA_IDLE;
    paintHud(true);
    if (!headless) startBtn.focus({ preventScroll: true });
  }

  // ---- Drawing ----

  var lastHud = "";
  function paintHud(force) {
    var key = runT.toFixed(1) + "|" + score + "|" + Math.floor(charge * 20);
    if (key === lastHud && !force) return;
    lastHud = key;
    if (running || force) {
      el("time").textContent = runT.toFixed(1) + " s";
      el("score").textContent = String(score);
      el("level").textContent = (running ? sigma : sigmaAt(runT)).toFixed(2);
    }
    el("best").textContent = best ? best.time.toFixed(1) + " s" : "–";
    var kids = chargesEl.children;
    for (var i = 0; i < kids.length; i++) {
      var fill = Math.max(0, Math.min(1, charge - i));
      kids[i].style.background = fill >= 1 ? "" : "transparent";
      kids[i].style.opacity = String(0.35 + 0.65 * fill);
    }
  }

  function draw() {
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var w = Math.round(canvas.clientWidth * dpr);
    var h = Math.round(canvas.clientHeight * dpr);
    if (!w || !h) return;
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    var s = Math.min(w / aspect, h); // pixels per unit of stage height
    var ox = (w - aspect * s) / 2;
    var oy = (h - s) / 2;
    ctx.clearRect(0, 0, w, h);
    var i;

    ctx.lineWidth = Math.max(1, dpr * 0.8);
    ctx.strokeStyle = "rgba(244, 240, 232, 0.08)";
    ctx.beginPath();
    for (i = 0; i < nodes.length; i++) {
      for (var k = 0; k < nodes[i].nb.length; k++) {
        var j = nodes[i].nb[k].j;
        if (j < i) continue;
        ctx.moveTo(ox + nodes[i].x * s, oy + nodes[i].y * s);
        ctx.lineTo(ox + nodes[j].x * s, oy + nodes[j].y * s);
      }
    }
    ctx.stroke();

    for (i = rings.length - 1; i >= 0; i--) {
      var age = (T - rings[i].t) / INHIBIT_TIME;
      if (age >= 1) {
        rings.splice(i, 1);
        continue;
      }
      var grow = Math.min(1, age * 6);
      ctx.beginPath();
      ctx.arc(ox + rings[i].x * s, oy + rings[i].y * s, INHIBIT_RADIUS * spacing * s * grow, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(143, 180, 217, " + (0.16 * (1 - age)).toFixed(3) + ")";
      ctx.fill();
      ctx.strokeStyle = "rgba(143, 180, 217, " + (0.6 * (1 - age)).toFixed(3) + ")";
      ctx.stroke();
    }

    ctx.fillStyle = "rgba(247, 178, 103, 0.85)";
    var pr = Math.max(1.5, spacing * s * 0.035);
    for (i = 0; i < pulses.length; i++) {
      var p = pulses[i];
      var f = (T - p.t0) / (p.t1 - p.t0);
      var a = nodes[p.a];
      var b = nodes[p.b];
      ctx.beginPath();
      ctx.arc(ox + (a.x + (b.x - a.x) * f) * s, oy + (a.y + (b.y - a.y) * f) * s, pr, 0, Math.PI * 2);
      ctx.fill();
    }

    var base = spacing * s * 0.12;
    for (i = 0; i < nodes.length; i++) {
      var n = nodes[i];
      var x = ox + n.x * s;
      var y = oy + n.y * s;
      if (n.flash > 0.04) {
        ctx.beginPath();
        ctx.arc(x, y, base * (1.4 + 2.4 * n.flash), 0, Math.PI * 2);
        ctx.fillStyle = "rgba(247, 178, 103, " + (0.28 * n.flash).toFixed(3) + ")";
        ctx.fill();
      }
      ctx.beginPath();
      ctx.arc(x, y, base * (1 + 0.5 * n.flash), 0, Math.PI * 2);
      if (n.inh > 0) ctx.fillStyle = "rgba(143, 180, 217, 0.85)";
      else if (n.flash > 0.04) ctx.fillStyle = "rgba(255, " + Math.round(214 + 30 * n.flash) + ", " + Math.round(150 + 90 * n.flash) + ", 1)";
      else ctx.fillStyle = "rgba(244, 240, 232, 0.42)";
      ctx.fill();
    }

    needle.style.left = (Math.min(1, shown / SCALE) * 100).toFixed(1) + "%";
    stabilityEl.style.transform = "scaleX(" + Math.max(0, stability).toFixed(3) + ")";
    stabilityEl.classList.toggle("is-low", stability < 0.35);
    paintHud(false);
  }

  var lastFrame = 0;
  var visible = true;
  function frame(now) {
    window.requestAnimationFrame(frame);
    var dt = Math.min(0.05, (now - lastFrame) / 1000 || 0);
    lastFrame = now;
    if (!visible || document.hidden) return;
    step(dt);
    draw();
  }

  // ---- Input ----

  stage.addEventListener("pointerdown", function (e) {
    if (!running) return;
    var rect = canvas.getBoundingClientRect();
    var s = Math.min(rect.width / aspect, rect.height);
    var x = (e.clientX - rect.left - (rect.width - aspect * s) / 2) / s;
    var y = (e.clientY - rect.top - (rect.height - s) / 2) / s;
    inhibit(x, y);
    e.preventDefault();
  });

  document.addEventListener("keydown", function (e) {
    if (!running || (e.key !== " " && e.code !== "Space")) return;
    var t = e.target;
    if (t && /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)) return;
    var spot = hottest();
    inhibit(spot.x, spot.y);
    e.preventDefault();
  });

  startBtn.addEventListener("click", function () {
    start();
    stage.scrollIntoView({ block: "nearest" });
  });

  var resizeTimer = 0;
  window.addEventListener("resize", function () {
    window.clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(function () {
      if (!running) build();
    }, 150);
  });

  if ("IntersectionObserver" in window) {
    new IntersectionObserver(function (entries) {
      visible = entries[0].isIntersecting;
    }).observe(stage);
  }

  // ---- Set up ----

  for (var c = 0; c < MAX_CHARGE; c++) chargesEl.appendChild(document.createElement("i"));
  band.style.left = ((LO / SCALE) * 100).toFixed(1) + "%";
  band.style.width = (((HI - LO) / SCALE) * 100).toFixed(1) + "%";
  build();
  paintHud(true);
  window.requestAnimationFrame(frame);

  // ---- For checking without playing ----

  function run(seconds) {
    for (var t = 0; t < seconds; t += 1 / 60) step(1 / 60);
  }

  window.balanceGame = {
    start: start,
    tap: function (fx, fy) {
      return inhibit(fx * aspect, fy);
    },
    hottest: hottest,
    set: function (name, value) {
      if (name === "drive") DRIVE = value;
      if (name === "lo") LO = value;
      if (name === "start") SIGMA_START = value;
    },
    advance: function (seconds) {
      run(seconds);
      draw();
    },
    state: function () {
      return {
        running: running,
        time: +runT.toFixed(2),
        sigma: +sigma.toFixed(3),
        activity: +activity.toFixed(3),
        stability: +stability.toFixed(3),
        charge: +charge.toFixed(2),
        score: score,
        cause: cause,
        cells: nodes.length,
        links: nodes.reduce(function (a, n) {
          return a + n.nb.length;
        }, 0) / 2
      };
    },
    // Mean and peak activity at a fixed sigma with nobody playing.
    measure: function (fixed, seconds, seed) {
      rand = seeded(seed || 1);
      build();
      running = false;
      sigma = fixed;
      T = 0;
      var sum = 0;
      var peak = 0;
      var count = 0;
      for (var t = 0; t < seconds; t += 1 / 60) {
        step(1 / 60);
        sigma = fixed;
        if (t > 3) {
          sum += activity;
          peak = Math.max(peak, activity);
          count++;
        }
      }
      rand = Math.random;
      sigma = SIGMA_IDLE;
      return { mean: +(sum / count).toFixed(3), peak: +peak.toFixed(3) };
    },
    // Play a whole run with a simple policy: "none", "spam", or a number
    // (tap the busiest spot whenever activity is above that level).
    bot: function (policy, seed) {
      rand = seeded(seed || 1);
      headless = true;
      start();
      var inBand = 0;
      var quiet = 0;
      var steps = 0;
      while (running && runT < 600) {
        step(1 / 60);
        steps++;
        if (activity >= LO && activity <= HI) inBand++;
        if (activity < LO && runT > GRACE) quiet += 1 / 60;
        if (!running) break;
        if (policy === "spam" && charge >= 1) {
          var a = hottest();
          inhibit(a.x, a.y);
        } else if (typeof policy === "number" && charge >= 1 && activity > policy) {
          var b = hottest();
          inhibit(b.x, b.y);
        }
      }
      headless = false;
      rand = Math.random;
      draw();
      return { time: +runT.toFixed(1), score: score, cause: cause, sigma: +sigma.toFixed(2), inBand: +(inBand / steps).toFixed(2), quiet: +quiet.toFixed(1) };
    }
  };
})();
