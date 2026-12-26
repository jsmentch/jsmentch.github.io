/*
 * "Hold the balance" (markup in play.md).
 *
 * A branching model of cortical activity. About fifty excitatory cells sit on
 * a jittered lattice. When one fires it tries to set off each neighbor with
 * probability sigma / (number of neighbors), so sigma is the number of cells
 * each spike tries to recruit. Below about one, activity dies out; above, it
 * grows until refractoriness caps it. Sigma creeps up through a run.
 *
 * The player is the inhibition, and there are two kinds. A tap silences the
 * cells around it for a moment (fast and local, a cartoon of GABA-A). Keeping
 * the press down a little longer also sends a slow wave: it reaches further
 * and lasts longer, but only makes cells harder to fire (a cartoon of GABA-B).
 * Each costs one slowly refilling charge. Stability drains while the fraction
 * of recently active cells is outside the healthy band.
 *
 * Two modes. Free play draws a new network and new chance events every run.
 * "Today's network" seeds the layout and every chance event from the local
 * calendar date and steps the model in fixed ticks, so everyone who plays that
 * day gets the same network and the same outside input, and two people who tap
 * the same places at the same moments get the same run. Every random draw in
 * the model goes through rng().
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
  var modeBtns = root.querySelectorAll("[data-balance-mode]");
  var dateEl = el("date");
  var bestLabel = el("best-label");
  var copyBtn = el("copy");
  var copiedEl = el("copied");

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
  var SLOW_RADIUS = 2.5; // lattice spacings the slow wave reaches
  var SLOW_TIME = 3; // seconds the slow wave lasts
  var SLOW_BLOCK = 0.4; // share of incoming signals a cell under it ignores
  var HOLD = 0.4; // seconds a press is held before the slow wave goes out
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

  var TICK = 1 / 60; // the fixed step of a run on today's network
  var DAILY_ASPECT = 4 / 3; // today's network is always laid out at this shape
  var DAILY_KEY = "balance-daily-"; // localStorage key for a day's best, plus YYYYMMDD
  var MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

  // ---- State ----
  var forced = null; // a seeded generator while measure() or bot() is running
  var mode = "free"; // or "daily"
  var daily = null; // today's three generators: layout, spontaneous drive, spread
  var dailyDate = ""; // YYYYMMDD of the network in play
  var dailySeed = 0;
  var dailyBest = null;
  var pinned = ""; // a date set through the test hook in place of today
  var turned = false; // today's network drawn on its side to fit a tall stage
  var acc = 0; // time waiting to be stepped in fixed ticks
  var lastResult = null;
  var copiedTimer = 0;
  var nodes = [];
  var spacing = 0.1;
  var aspect = 4 / 3;
  var pulses = [];
  var rings = [];
  var waves = []; // slow waves, drawn like rings
  var hold = null; // a press that is still down: { x, y, id, t0, timer }
  var taps = 0; // fast taps this run
  var slows = 0; // slow waves this run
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

  // A separate, well-mixed seed for each stream of one day.
  function mix(seed, k) {
    var h = (seed ^ Math.imul(k + 1, 0x9e3779b9)) | 0;
    h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
    h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
    return (h ^ (h >>> 16)) >>> 0;
  }

  // The only source of chance in the model. Free play uses Math.random.
  // Today's network has one seeded stream per kind of draw (0 layout and
  // opening spikes, 1 spontaneous drive, 2 spread), so the drive stream is
  // used once per cell per tick whatever the player does, and the same cells
  // get the same outside input at the same moments for everyone.
  function rng(kind) {
    if (forced) return forced();
    if (daily) return daily[kind]();
    return Math.random();
  }

  function isDaily() {
    return mode === "daily" && !forced;
  }

  function pad(n) {
    return (n < 10 ? "0" : "") + n;
  }

  // A Date (local calendar day) or a string such as "2026-12-24" to "20261224".
  function dateKey(d) {
    if (d && typeof d.getFullYear === "function") return d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate());
    var digits = String(d == null ? "" : d).replace(/\D/g, "");
    return digits.length >= 8 ? digits.slice(0, 8) : dateKey(new Date());
  }

  function dateLabel(key) {
    return +key.slice(6, 8) + " " + (MONTHS[+key.slice(4, 6) - 1] || "");
  }

  function seedFor(d) {
    return +dateKey(d == null ? new Date() : d);
  }

  // Point the daily mode at today (or the pinned date) and rewind its streams.
  function openDay() {
    var key = pinned || dateKey(new Date());
    if (key !== dailyDate) {
      dailyDate = key;
      dailySeed = seedFor(key);
      dailyBest = null;
      try {
        var saved = JSON.parse(window.localStorage.getItem(DAILY_KEY + key) || "null");
        if (saved && typeof saved.time === "number") dailyBest = saved;
      } catch (e) {}
      if (dateEl) dateEl.textContent = dateLabel(key);
    }
    daily = [seeded(mix(dailySeed, 0)), seeded(mix(dailySeed, 1)), seeded(mix(dailySeed, 2))];
  }

  function saveDaily() {
    try {
      var store = window.localStorage;
      if (!pinned) {
        // Earlier days' bests are no use to anyone.
        for (var i = store.length - 1; i >= 0; i--) {
          var k = store.key(i);
          if (k && k.indexOf(DAILY_KEY) === 0 && k !== DAILY_KEY + dailyDate) store.removeItem(k);
        }
      }
      store.setItem(DAILY_KEY + dailyDate, JSON.stringify(dailyBest));
    } catch (e) {}
  }

  // Cells on a jittered hexagonal lattice; coordinates in units of stage height.
  function build() {
    var rect = stage.getBoundingClientRect();
    aspect = rect.height > 0 ? rect.width / rect.height : 4 / 3;
    turned = false;
    if (isDaily()) {
      // The same cells whatever the screen: a fixed shape, turned on its side
      // where the stage is taller than it is wide, and the layout stream
      // rewound so a rebuild gives the same network.
      turned = aspect < 1;
      aspect = DAILY_ASPECT;
      if (!daily) openDay();
      daily[0] = seeded(mix(dailySeed, 0));
    }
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
          x: margin + c * dx + (r % 2 ? spacing / 2 : 0) + (rng(0) - 0.5) * spacing * 0.36,
          y: margin + r * dy + (rng(0) - 0.5) * spacing * 0.36,
          nb: [],
          ref: 0,
          inh: 0,
          slow: 0,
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
    waves = [];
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
      if (rng(2) < p) {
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
      if (n.slow > 0) n.slow -= dt;
      n.flash *= fade;
      // One draw per cell per tick whatever the player has done.
      if (rng(1) < (n.slow > 0 ? input * (1 - SLOW_BLOCK) : input)) fire(i);
    }
    var keep = 0;
    for (i = 0; i < pulses.length; i++) {
      var p = pulses[i];
      if (T >= p.t1) {
        // A cell under the slow wave ignores part of what reaches it.
        if (!(nodes[p.b].slow > 0 && rng(2) < SLOW_BLOCK)) fire(p.b);
      } else pulses[keep++] = p;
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
    taps++;
    if (!headless && window.siteAudio && window.siteAudio.tick) window.siteAudio.tick();
    return true;
  }

  // The slow kind: wider and longer, and it damps cells instead of silencing them.
  function soothe(x, y) {
    if (!running || charge < 1) return false;
    charge -= 1;
    var r = SLOW_RADIUS * spacing;
    for (var i = 0; i < nodes.length; i++) {
      if (Math.hypot(nodes[i].x - x, nodes[i].y - y) < r) nodes[i].slow = SLOW_TIME;
    }
    waves.push({ x: x, y: y, t: T });
    slows++;
    if (!headless && window.siteAudio && window.siteAudio.tick) window.siteAudio.tick();
    return true;
  }

  // A press that stays down for HOLD seconds sends the slow wave from the same spot.
  function dropHold(id) {
    if (!hold || (id != null && hold.id !== id)) return;
    window.clearTimeout(hold.timer);
    hold = null;
  }

  function beginHold(x, y, id) {
    dropHold();
    hold = {
      x: x,
      y: y,
      id: id,
      t0: window.performance.now(),
      timer: window.setTimeout(function () {
        var h = hold;
        hold = null;
        if (h) soothe(h.x, h.y);
      }, HOLD * 1000)
    };
  }

  // ---- Run control ----

  var promptText = prompt.textContent;
  var startText = startBtn.textContent;

  function lockModes(on) {
    for (var i = 0; i < modeBtns.length; i++) modeBtns[i].disabled = on;
  }

  // Switch between free play and today's network. Ends any run in progress
  // without a result and goes back to the opening screen.
  function setMode(next, date) {
    mode = next === "daily" ? "daily" : "free";
    pinned = mode === "daily" && date ? dateKey(date) : "";
    if (mode === "daily") openDay();
    else daily = null;
    for (var i = 0; i < modeBtns.length; i++) {
      modeBtns[i].setAttribute("aria-pressed", modeBtns[i].getAttribute("data-balance-mode") === mode ? "true" : "false");
    }
    if (dateEl) dateEl.hidden = mode !== "daily";
    if (bestLabel) bestLabel.textContent = mode === "daily" ? "Best today" : "Best";
    running = false;
    dropHold();
    T = 0;
    runT = 0;
    acc = 0;
    sigma = SIGMA_IDLE;
    stability = 1;
    charge = MAX_CHARGE;
    score = 0;
    taps = 0;
    slows = 0;
    cause = "";
    lastResult = null;
    said("");
    stage.classList.remove("is-running");
    stage.classList.remove("is-seizing");
    results.hidden = true;
    prompt.textContent = promptText;
    startBtn.textContent = startText;
    overlay.hidden = false;
    lockModes(false);
    build();
    paintHud(true);
    return mode;
  }

  function start() {
    if (isDaily()) {
      openDay(); // picks up a new day if the page was left open overnight
      activity = 0; // nothing carried over from the idle network or the last run
    }
    acc = 0;
    build();
    T = 0;
    runT = 0;
    sigma = sigmaAt(0);
    stability = 1;
    charge = MAX_CHARGE;
    score = 0;
    taps = 0;
    slows = 0;
    cause = "";
    running = true;
    // A few cells already talking, so the run does not open on silence.
    for (var k = 0; k < 5; k++) fire(Math.floor(rng(0) * nodes.length));
    overlay.hidden = true;
    results.hidden = true;
    lockModes(true);
    stage.classList.add("is-running");
    stage.classList.remove("is-seizing");
  }

  function finish() {
    running = false;
    dropHold();
    stage.classList.remove("is-running");
    var time = runT;
    var level = sigma;
    var day = isDaily();
    var record = day ? dailyBest : best;
    // Today's best is kept to a tenth of a second, and an untouched run on
    // today's network comes out the same every time, so compare it as stored.
    var isBest = !headless && (!record || (day ? +time.toFixed(1) : time) > record.time);
    if (isBest && day) {
      dailyBest = { time: +time.toFixed(1), score: score };
      saveDaily();
    } else if (isBest) {
      best = { time: +time.toFixed(1), score: score };
      try {
        window.localStorage.setItem("balance-best", JSON.stringify(best));
      } catch (e) {}
    }
    lastResult = {
      mode: day ? "daily" : "free",
      date: day ? dailyDate : "",
      label: day ? dateLabel(dailyDate) : "",
      time: +time.toFixed(1),
      score: score,
      taps: taps,
      slows: slows
    };
    said("");
    lockModes(false);
    var secs = time.toFixed(0);
    var seizure = cause === "seizure";
    if (seizure) stage.classList.add("is-seizing");
    el("headline").textContent = seizure
      ? "Seizure after " + secs + " seconds."
      : "The network went silent after " + secs + " seconds.";
    el("r-time").textContent = time.toFixed(1) + " s";
    el("r-score").textContent = String(score);
    el("r-level").textContent = level.toFixed(2);
    var used = el("r-used");
    if (used) used.textContent = taps + " fast, " + slows + " slow";
    el("note").textContent =
      (seizure
        ? "Excitation outran inhibition. By the end each spike was trying to set off " +
          level.toFixed(1) +
          " others, faster than your GABA could refill."
        : "Too much inhibition, or too little going on: the signals died before they could be passed along. Leave some activity alive, and save your charges for when it spreads.") +
      (isBest && time > 20
        ? day
          ? " That is your longest run on today’s network on this device."
          : " That is your longest run on this device."
        : "");
    results.hidden = false;
    prompt.textContent = seizure ? "It ran away from you." : "It went quiet.";
    startBtn.textContent = "Play again";
    overlay.hidden = false;
    sigma = SIGMA_IDLE;
    paintHud(true);
    if (!headless) startBtn.focus({ preventScroll: true });
  }

  // ---- Sharing ----

  function resultLine() {
    var r = lastResult;
    if (!r) return "";
    return (
      "Hold the balance · " +
      (r.label ? r.label + " · " : "") +
      "held " +
      r.time.toFixed(1) +
      " s, carried " +
      r.score +
      (r.score === 1 ? " signal" : " signals") +
      " · jeffmentch.com/play"
    );
  }

  function said(text, keep) {
    window.clearTimeout(copiedTimer);
    if (!copiedEl) return;
    copiedEl.textContent = text;
    if (text && !keep) {
      copiedTimer = window.setTimeout(function () {
        copiedEl.textContent = "";
      }, 4000);
    }
  }

  // For browsers without the clipboard API, or pages it refuses.
  function copyByHand(line) {
    var done = false;
    var box = document.createElement("textarea");
    box.value = line;
    box.setAttribute("readonly", "");
    box.setAttribute("aria-hidden", "true");
    box.style.cssText = "position:fixed;top:0;left:0;width:1px;height:1px;padding:0;border:0;opacity:0;";
    try {
      root.appendChild(box);
      box.focus({ preventScroll: true });
      box.select();
      box.setSelectionRange(0, line.length);
      done = document.execCommand("copy");
    } catch (e) {}
    if (box.parentNode) box.parentNode.removeChild(box);
    if (copyBtn) copyBtn.focus({ preventScroll: true });
    // If nothing worked, leave the line on the page to select.
    if (done) said("Copied");
    else said("Could not copy. Your result: " + line, true);
  }

  function copyResult() {
    var line = resultLine();
    if (!line) return "";
    var clip = window.navigator && window.navigator.clipboard;
    if (clip && clip.writeText) {
      try {
        clip.writeText(line).then(
          function () {
            said("Copied");
          },
          function () {
            copyByHand(line);
          }
        );
      } catch (e) {
        copyByHand(line);
      }
    } else {
      copyByHand(line);
    }
    return line;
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
    var record = mode === "daily" ? dailyBest : best;
    el("best").textContent = record ? record.time.toFixed(1) + " s" : "–";
    var kids = chargesEl.children;
    for (var i = 0; i < kids.length; i++) {
      var fill = Math.max(0, Math.min(1, charge - i));
      kids[i].style.background = fill >= 1 ? "" : "transparent";
      kids[i].style.opacity = String(0.35 + 0.65 * fill);
    }
  }

  // Model coordinates to the stage and back. Free play fills the stage;
  // today's network keeps its own shape and may be turned on its side.
  function across(x, y) {
    return turned ? y : x;
  }
  function down(x, y) {
    return turned ? x : y;
  }
  function fit(w, h) {
    var vw = turned ? 1 : aspect;
    var vh = turned ? aspect : 1;
    var s = Math.min(w / vw, h / vh);
    return { s: s, ox: (w - vw * s) / 2, oy: (h - vh * s) / 2 };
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
    var view = fit(w, h);
    var s = view.s; // pixels per unit of stage height
    var ox = view.ox;
    var oy = view.oy;
    // Between fixed ticks, pulses and rings are drawn a fraction of a tick ahead.
    var Td = T + (running && isDaily() ? acc : 0);
    ctx.clearRect(0, 0, w, h);
    var i;

    ctx.lineWidth = Math.max(1, dpr * 0.8);
    ctx.strokeStyle = "rgba(244, 240, 232, 0.08)";
    ctx.beginPath();
    for (i = 0; i < nodes.length; i++) {
      for (var k = 0; k < nodes[i].nb.length; k++) {
        var j = nodes[i].nb[k].j;
        if (j < i) continue;
        ctx.moveTo(ox + across(nodes[i].x, nodes[i].y) * s, oy + down(nodes[i].x, nodes[i].y) * s);
        ctx.lineTo(ox + across(nodes[j].x, nodes[j].y) * s, oy + down(nodes[j].x, nodes[j].y) * s);
      }
    }
    ctx.stroke();

    for (i = rings.length - 1; i >= 0; i--) {
      var age = (Td - rings[i].t) / INHIBIT_TIME;
      if (age >= 1) {
        rings.splice(i, 1);
        continue;
      }
      var grow = Math.min(1, age * 6);
      ctx.beginPath();
      ctx.arc(ox + across(rings[i].x, rings[i].y) * s, oy + down(rings[i].x, rings[i].y) * s, INHIBIT_RADIUS * spacing * s * grow, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(143, 180, 217, " + (0.16 * (1 - age)).toFixed(3) + ")";
      ctx.fill();
      ctx.strokeStyle = "rgba(143, 180, 217, " + (0.6 * (1 - age)).toFixed(3) + ")";
      ctx.stroke();
    }

    for (i = waves.length - 1; i >= 0; i--) {
      var wage = (Td - waves[i].t) / SLOW_TIME;
      if (wage >= 1) {
        waves.splice(i, 1);
        continue;
      }
      ctx.beginPath();
      ctx.arc(
        ox + across(waves[i].x, waves[i].y) * s,
        oy + down(waves[i].x, waves[i].y) * s,
        SLOW_RADIUS * spacing * s * Math.min(1, 0.75 + wage * 1.5),
        0,
        Math.PI * 2
      );
      ctx.fillStyle = "rgba(180, 160, 232, " + (0.1 * (1 - wage)).toFixed(3) + ")";
      ctx.fill();
      ctx.strokeStyle = "rgba(180, 160, 232, " + (0.5 * (1 - wage)).toFixed(3) + ")";
      ctx.stroke();
    }

    if (hold && running) {
      // The press so far: a ring swelling toward the size of the slow wave.
      var held = Math.min(1, (window.performance.now() - hold.t0) / (HOLD * 1000));
      ctx.beginPath();
      ctx.arc(
        ox + across(hold.x, hold.y) * s,
        oy + down(hold.x, hold.y) * s,
        (INHIBIT_RADIUS + (SLOW_RADIUS * 0.75 - INHIBIT_RADIUS) * held) * spacing * s,
        0,
        Math.PI * 2
      );
      ctx.strokeStyle = "rgba(180, 160, 232, " + (0.25 + 0.5 * held).toFixed(3) + ")";
      ctx.stroke();
    }

    ctx.fillStyle = "rgba(247, 178, 103, 0.85)";
    var pr = Math.max(1.5, spacing * s * 0.035);
    for (i = 0; i < pulses.length; i++) {
      var p = pulses[i];
      var f = Math.min(1, (Td - p.t0) / (p.t1 - p.t0));
      var a = nodes[p.a];
      var b = nodes[p.b];
      var qx = a.x + (b.x - a.x) * f;
      var qy = a.y + (b.y - a.y) * f;
      ctx.beginPath();
      ctx.arc(ox + across(qx, qy) * s, oy + down(qx, qy) * s, pr, 0, Math.PI * 2);
      ctx.fill();
    }

    var base = spacing * s * 0.12;
    for (i = 0; i < nodes.length; i++) {
      var n = nodes[i];
      var x = ox + across(n.x, n.y) * s;
      var y = oy + down(n.x, n.y) * s;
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
      else if (n.slow > 0) ctx.fillStyle = "rgba(180, 160, 232, 0.7)";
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
    if (running && isDaily()) {
      // Fixed ticks, so a run does not depend on the display's frame rate.
      acc += dt;
      while (acc >= TICK && running) {
        acc -= TICK;
        step(TICK);
      }
    } else {
      step(dt);
    }
    draw();
  }

  // ---- Input ----

  stage.addEventListener("pointerdown", function (e) {
    if (!running) return;
    var rect = canvas.getBoundingClientRect();
    var view = fit(rect.width, rect.height);
    var x = (e.clientX - rect.left - view.ox) / view.s;
    var y = (e.clientY - rect.top - view.oy) / view.s;
    if (inhibit(across(x, y), down(x, y))) beginHold(across(x, y), down(x, y), e.pointerId);
    e.preventDefault();
  });

  function liftPointer(e) {
    dropHold(e.pointerId);
  }
  window.addEventListener("pointerup", liftPointer);
  window.addEventListener("pointercancel", liftPointer);
  window.addEventListener("blur", function () {
    dropHold();
  });

  document.addEventListener("keydown", function (e) {
    if (!running || (e.key !== " " && e.code !== "Space")) return;
    var t = e.target;
    if (t && /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)) return;
    e.preventDefault();
    if (e.repeat) return; // a held key is one press, not many taps
    var spot = hottest();
    if (inhibit(spot.x, spot.y)) beginHold(spot.x, spot.y, "key");
  });

  document.addEventListener("keyup", function (e) {
    if (e.key === " " || e.code === "Space") dropHold("key");
  });

  startBtn.addEventListener("click", function () {
    start();
    stage.scrollIntoView({ block: "nearest" });
  });

  for (var m = 0; m < modeBtns.length; m++) {
    modeBtns[m].addEventListener("click", function () {
      var next = this.getAttribute("data-balance-mode");
      if (running || next === mode) return;
      setMode(next);
    });
  }

  if (copyBtn) copyBtn.addEventListener("click", copyResult);

  var resizeTimer = 0;
  window.addEventListener("resize", function () {
    window.clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(function () {
      if (!running) build();
      else if (isDaily()) {
        // Today's network can turn to suit the new shape without being rebuilt.
        var rect = stage.getBoundingClientRect();
        turned = rect.height > 0 && rect.width < rect.height;
      }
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

  // Every number the model carries, folded into one short string, so two runs
  // can be compared exactly.
  function fingerprint() {
    var h = 2166136261;
    function add(v) {
      h = Math.imul(h ^ Math.round(v * 1e6), 16777619);
    }
    var i;
    add(T);
    add(runT);
    add(score);
    add(stability);
    add(charge);
    add(activity);
    add(nodes.length);
    for (i = 0; i < nodes.length; i++) {
      add(nodes[i].x);
      add(nodes[i].y);
      add(nodes[i].ref);
      add(nodes[i].inh);
      add(nodes[i].slow);
      add(nodes[i].last);
      add(nodes[i].nb.length);
    }
    add(pulses.length);
    for (i = 0; i < pulses.length; i++) {
      add(pulses[i].a);
      add(pulses[i].b);
      add(pulses[i].t1);
    }
    return ("0000000" + (h >>> 0).toString(16)).slice(-8);
  }

  window.balanceGame = {
    start: start,
    // "daily" or "free". A date such as "2026-12-24" stands in for today.
    setMode: setMode,
    seedFor: seedFor,
    fingerprint: fingerprint,
    resultLine: resultLine,
    copy: copyResult,
    tap: function (fx, fy) {
      return inhibit(fx * aspect, fy);
    },
    // The slow wave on its own, without the tap that normally comes first.
    wave: function (fx, fy) {
      return soothe(fx * aspect, fy);
    },
    hottest: hottest,
    set: function (name, value) {
      if (name === "drive") DRIVE = value;
      if (name === "lo") LO = value;
      if (name === "start") SIGMA_START = value;
      if (name === "slowRadius") SLOW_RADIUS = value;
      if (name === "slowTime") SLOW_TIME = value;
      if (name === "slowBlock") SLOW_BLOCK = value;
    },
    advance: function (seconds) {
      run(seconds);
      draw();
    },
    state: function () {
      var record = mode === "daily" ? dailyBest : best;
      return {
        running: running,
        time: +runT.toFixed(2),
        sigma: +sigma.toFixed(3),
        activity: +activity.toFixed(3),
        stability: +stability.toFixed(3),
        charge: +charge.toFixed(2),
        score: score,
        taps: taps,
        slows: slows,
        holding: !!hold,
        slowed: nodes.reduce(function (a, n) {
          return a + (n.slow > 0 ? 1 : 0);
        }, 0),
        cause: cause,
        cells: nodes.length,
        links: nodes.reduce(function (a, n) {
          return a + n.nb.length;
        }, 0) / 2,
        mode: mode,
        date: mode === "daily" ? dailyDate : "",
        label: mode === "daily" ? dateLabel(dailyDate) : "",
        seed: mode === "daily" ? dailySeed : null,
        best: record ? record.time : null,
        turned: turned,
        copied: copiedEl ? copiedEl.textContent : ""
      };
    },
    // Mean and peak activity at a fixed sigma with nobody playing.
    measure: function (fixed, seconds, seed) {
      forced = seeded(seed || 1);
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
      forced = null;
      sigma = SIGMA_IDLE;
      return { mean: +(sum / count).toFixed(3), peak: +peak.toFixed(3) };
    },
    // Play a whole run with a simple policy: "none", "spam", a number (tap the
    // busiest spot whenever activity is above that level), or { fast: level,
    // slow: level } to add a slow wave there whenever activity is above the
    // second level and two charges are in hand.
    bot: function (policy, seed) {
      forced = seeded(seed || 1);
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
        } else if (policy && typeof policy === "object") {
          if (charge >= 2 && activity > policy.slow) {
            var c = hottest();
            inhibit(c.x, c.y);
            soothe(c.x, c.y);
          } else if (charge >= 1 && activity > policy.fast) {
            var d = hottest();
            inhibit(d.x, d.y);
          }
        }
      }
      headless = false;
      forced = null;
      draw();
      return {
        time: +runT.toFixed(1),
        score: score,
        taps: taps,
        slows: slows,
        cause: cause,
        sigma: +sigma.toFixed(2),
        inBand: +(inBand / steps).toFixed(2),
        quiet: +quiet.toFixed(1)
      };
    }
  };
})();
