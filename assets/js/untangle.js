/* "Untangle overlapping networks": a toy scan (space x time x people) built
   from three hidden networks, pulled apart by a small canonical polyadic
   decomposition (alternating least squares). Markup in
   _includes/untangle-test.html. */
(function () {
  "use strict";

  var root = document.querySelector("[data-untangle]");
  if (!root) return;

  var mixedCanvas = root.querySelector("[data-untangle-mixed]");
  var foundBox = root.querySelector("[data-untangle-found]");
  var truthBox = root.querySelector("[data-untangle-truth]");
  var caption = root.querySelector("[data-untangle-caption]");
  var noiseInput = root.querySelector("[data-untangle-noise]");
  var runButton = root.querySelector("[data-untangle-run]");
  var rankButtons = Array.prototype.slice.call(root.querySelectorAll("[data-untangle-rank]"));

  var G = 10; // the toy brain is a G x G grid
  var I = G * G;
  var T = 48;
  var S = 6;
  var K = 3;
  var MAX_ITER = 60;
  var COLORS = [
    [110, 231, 183],
    [247, 178, 103],
    [125, 211, 252]
  ];
  var GRAY = [150, 150, 142];

  var reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  var seed = 20230722;
  var truth = null; // { A, B, C } with K columns
  var clean = null; // noiseless scan
  var noiseField = null; // unit-variance noise, fixed per brain
  var scan = null; // clean + noise
  var scanMax = 1;
  var rank = 3;
  var noise = 0.35;
  var model = null; // { A, B, C, R }
  var result = null; // { fit, order, match, mean }
  var revealed = false;
  var running = null;
  var iteration = 0;
  var clock = 0;
  var playTimer = null;
  var inView = false;

  function mulberry(a) {
    return function () {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function gaussian(rand) {
    var u = Math.max(1e-9, rand());
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * rand());
  }

  function matrix(rows, cols) {
    var m = [];
    for (var r = 0; r < cols; r++) m.push(new Float64Array(rows));
    return m; // column-major: m[column][row]
  }

  // Data ---------------------------------------------------------------

  function makeBrain() {
    var rand = mulberry(seed);
    var A = matrix(I, K);
    var B = matrix(T, K);
    var C = matrix(S, K);
    var cx = 3 + rand() * 1.5;
    var cy = 3 + rand() * 1.5;
    var turn = rand() * Math.PI * 2;
    var shared = [];
    var k, t, i;
    for (t = 0; t < T; t++) shared.push(Math.sin((t / T) * Math.PI * 2 * 1.5 + turn));

    for (k = 0; k < K; k++) {
      var angle = turn + (k * Math.PI * 2) / K + (rand() - 0.5) * 0.6;
      var reach = 1.1 + rand() * 0.6;
      var px = cx + 1.2 + Math.cos(angle) * reach;
      var py = cy + 1.2 + Math.sin(angle) * reach;
      var sigma = 1.9 + rand() * 0.6;
      for (i = 0; i < I; i++) {
        var dx = (i % G) - px;
        var dy = Math.floor(i / G) - py;
        A[k][i] = Math.exp(-(dx * dx + dy * dy) / (2 * sigma * sigma));
      }
      var f1 = 1 + Math.floor(rand() * 3);
      var f2 = 3 + Math.floor(rand() * 4);
      var p1 = rand() * 6.28;
      var p2 = rand() * 6.28;
      var mean = 0;
      for (t = 0; t < T; t++) {
        var x = (t / T) * Math.PI * 2;
        B[k][t] = Math.sin(x * f1 + p1) + 0.7 * Math.sin(x * f2 + p2) + 0.9 * shared[t];
        mean += B[k][t] / T;
      }
      var norm = 0;
      for (t = 0; t < T; t++) {
        B[k][t] -= mean;
        norm += B[k][t] * B[k][t];
      }
      norm = Math.sqrt(norm / T);
      for (t = 0; t < T; t++) B[k][t] /= norm;
      for (var s = 0; s < S; s++) C[k][s] = 0.35 + rand() * 1.3;
    }
    truth = { A: A, B: B, C: C, R: K };
    clean = rebuild(truth);
    noiseField = new Float32Array(I * T * S);
    for (i = 0; i < noiseField.length; i++) noiseField[i] = gaussian(rand);
    mixScan();
  }

  function rebuild(m) {
    var out = new Float32Array(I * T * S);
    for (var r = 0; r < m.R; r++) {
      var a = m.A[r], b = m.B[r], c = m.C[r];
      for (var i = 0; i < I; i++) {
        if (a[i] === 0) continue;
        for (var t = 0; t < T; t++) {
          var ab = a[i] * b[t];
          var base = (i * T + t) * S;
          for (var s = 0; s < S; s++) out[base + s] += ab * c[s];
        }
      }
    }
    return out;
  }

  function mixScan() {
    var power = 0;
    var n = clean.length;
    for (var i = 0; i < n; i++) power += clean[i] * clean[i];
    var sigma = noise * 3 * Math.sqrt(power / n);
    scan = new Float32Array(n);
    scanMax = 1e-9;
    for (i = 0; i < n; i++) {
      scan[i] = clean[i] + sigma * noiseField[i];
      var v = Math.abs(scan[i]);
      if (v > scanMax) scanMax = v;
    }
  }

  // Decomposition --------------------------------------------------------

  function gram(M, R) {
    var g = [];
    for (var p = 0; p < R; p++) {
      g.push(new Float64Array(R));
      for (var q = 0; q < R; q++) {
        var sum = 0;
        for (var i = 0; i < M[p].length; i++) sum += M[p][i] * M[q][i];
        g[p][q] = sum;
      }
    }
    return g;
  }

  function invert(m, R) {
    var a = [];
    var i, j, k;
    var trace = 0;
    for (i = 0; i < R; i++) trace += m[i][i];
    for (i = 0; i < R; i++) {
      a.push(new Float64Array(2 * R));
      for (j = 0; j < R; j++) a[i][j] = m[i][j] + (i === j ? 1e-8 * trace + 1e-12 : 0);
      a[i][R + i] = 1;
    }
    for (i = 0; i < R; i++) {
      var pivot = i;
      for (k = i + 1; k < R; k++) if (Math.abs(a[k][i]) > Math.abs(a[pivot][i])) pivot = k;
      var swap = a[i];
      a[i] = a[pivot];
      a[pivot] = swap;
      var d = a[i][i] || 1e-12;
      for (j = 0; j < 2 * R; j++) a[i][j] /= d;
      for (k = 0; k < R; k++) {
        if (k === i) continue;
        var f = a[k][i];
        if (f === 0) continue;
        for (j = 0; j < 2 * R; j++) a[k][j] -= f * a[i][j];
      }
    }
    var out = [];
    for (i = 0; i < R; i++) out.push(a[i].slice(R));
    return out;
  }

  // One least-squares update of a factor: the "matricized tensor times
  // Khatri-Rao product", then a small R x R solve.
  function updateFactor(mode, m) {
    var R = m.R;
    var size = mode === 0 ? I : mode === 1 ? T : S;
    var M = matrix(size, R);
    for (var r = 0; r < R; r++) {
      var a = m.A[r], b = m.B[r], c = m.C[r], out = M[r];
      for (var i = 0; i < I; i++) {
        for (var t = 0; t < T; t++) {
          var base = (i * T + t) * S;
          for (var s = 0; s < S; s++) {
            var x = scan[base + s];
            if (mode === 0) out[i] += x * b[t] * c[s];
            else if (mode === 1) out[t] += x * a[i] * c[s];
            else out[s] += x * a[i] * b[t];
          }
        }
      }
    }
    var g1 = gram(mode === 0 ? m.B : m.A, R);
    var g2 = gram(mode === 2 ? m.B : m.C, R);
    var h = [];
    for (var p = 0; p < R; p++) {
      h.push(new Float64Array(R));
      for (var q = 0; q < R; q++) h[p][q] = g1[p][q] * g2[p][q];
    }
    var inv = invert(h, R);
    var next = matrix(size, R);
    for (r = 0; r < R; r++) {
      for (var q2 = 0; q2 < R; q2++) {
        var w = inv[q2][r];
        if (w === 0) continue;
        for (var n = 0; n < size; n++) next[r][n] += M[q2][n] * w;
      }
    }
    if (mode === 0) m.A = next;
    else if (mode === 1) m.B = next;
    else m.C = next;
  }

  function tidy(m) {
    for (var r = 0; r < m.R; r++) {
      var na = 0, nb = 0, i;
      for (i = 0; i < I; i++) na += m.A[r][i] * m.A[r][i];
      for (i = 0; i < T; i++) nb += m.B[r][i] * m.B[r][i];
      na = Math.sqrt(na) || 1;
      nb = Math.sqrt(nb / T) || 1;
      var sc = 0, sa = 0;
      for (i = 0; i < I; i++) {
        m.A[r][i] /= na;
        sa += m.A[r][i];
      }
      for (i = 0; i < T; i++) m.B[r][i] /= nb;
      for (i = 0; i < S; i++) {
        m.C[r][i] *= na * nb;
        sc += m.C[r][i];
      }
      if (sc < 0) {
        for (i = 0; i < S; i++) m.C[r][i] *= -1;
        for (i = 0; i < T; i++) m.B[r][i] *= -1;
      }
      if (sa < 0) {
        for (i = 0; i < I; i++) m.A[r][i] *= -1;
        for (i = 0; i < T; i++) m.B[r][i] *= -1;
      }
    }
  }

  function startModel() {
    var rand = mulberry((seed * 31 + Math.floor(Math.random() * 1e9)) | 0);
    var m = { A: matrix(I, rank), B: matrix(T, rank), C: matrix(S, rank), R: rank };
    for (var r = 0; r < rank; r++) {
      var i;
      for (i = 0; i < I; i++) m.A[r][i] = rand();
      for (i = 0; i < T; i++) m.B[r][i] = gaussian(rand);
      for (i = 0; i < S; i++) m.C[r][i] = 0.5 + rand();
    }
    return m;
  }

  function step(m) {
    updateFactor(0, m);
    updateFactor(1, m);
    updateFactor(2, m);
    tidy(m);
  }

  function fitOf(m) {
    var approx = rebuild(m);
    var err = 0, total = 0;
    for (var i = 0; i < scan.length; i++) {
      var d = scan[i] - approx[i];
      err += d * d;
      total += scan[i] * scan[i];
    }
    return 1 - err / total;
  }

  function corr(a, b) {
    var n = a.length, ma = 0, mb = 0, i;
    for (i = 0; i < n; i++) {
      ma += a[i] / n;
      mb += b[i] / n;
    }
    var sab = 0, saa = 0, sbb = 0;
    for (i = 0; i < n; i++) {
      sab += (a[i] - ma) * (b[i] - mb);
      saa += (a[i] - ma) * (a[i] - ma);
      sbb += (b[i] - mb) * (b[i] - mb);
    }
    return saa > 0 && sbb > 0 ? sab / Math.sqrt(saa * sbb) : 0;
  }

  // Pair each recovered network with its closest hidden one, best pairs first.
  function score(m) {
    var pairs = [];
    for (var r = 0; r < m.R; r++) {
      for (var k = 0; k < K; k++) {
        var where = Math.max(0, corr(m.A[r], truth.A[k]));
        var when = Math.max(0, corr(m.B[r], truth.B[k]));
        pairs.push({ r: r, k: k, value: (where + when) / 2 });
      }
    }
    pairs.sort(function (a, b) {
      return b.value - a.value;
    });
    var owner = {}; // recovered -> hidden
    var taken = {};
    var match = {};
    pairs.forEach(function (pair) {
      if (owner[pair.r] !== undefined || taken[pair.k]) return;
      owner[pair.r] = pair.k;
      taken[pair.k] = true;
      match[pair.r] = pair.value;
    });
    var order = [];
    for (r = 0; r < m.R; r++) order.push(r);
    order.sort(function (a, b) {
      var ka = owner[a] === undefined ? 99 : owner[a];
      var kb = owner[b] === undefined ? 99 : owner[b];
      return ka - kb;
    });
    var sum = 0, count = 0;
    for (r = 0; r < m.R; r++) {
      if (match[r] !== undefined) {
        sum += match[r];
        count++;
      }
    }
    return { fit: fitOf(m), order: order, owner: owner, match: match, mean: count ? sum / count : 0 };
  }

  // Drawing ----------------------------------------------------------------

  function shade(color, v) {
    var a = Math.min(1, Math.abs(v));
    var c = v >= 0 ? color : [120, 130, 255];
    return "rgb(" + Math.round(c[0] * a) + "," + Math.round(c[1] * a) + "," + Math.round(c[2] * a) + ")";
  }

  function drawRow(canvas, a, b, c, color) {
    var ctx = canvas.getContext("2d");
    var W = canvas.width, H = canvas.height;
    ctx.clearRect(0, 0, W, H);
    var i, max = 1e-9;
    for (i = 0; i < I; i++) max = Math.max(max, Math.abs(a[i]));
    var cell = 11.2;
    for (i = 0; i < I; i++) {
      ctx.fillStyle = shade(color, a[i] / max);
      ctx.fillRect(12 + (i % G) * cell, 12 + Math.floor(i / G) * cell, cell - 1, cell - 1);
    }
    var x0 = 150, x1 = 500, mid = H / 2;
    max = 1e-9;
    for (i = 0; i < T; i++) max = Math.max(max, Math.abs(b[i]));
    ctx.strokeStyle = "rgba(244, 240, 232, 0.12)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x0, mid);
    ctx.lineTo(x1, mid);
    ctx.stroke();
    ctx.strokeStyle = "rgb(" + color.join(",") + ")";
    ctx.lineWidth = 2.5;
    ctx.lineJoin = "round";
    ctx.beginPath();
    for (i = 0; i < T; i++) {
      var x = x0 + ((x1 - x0) * i) / (T - 1);
      var y = mid - (b[i] / max) * 46;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
    var cursor = x0 + ((x1 - x0) * clock) / (T - 1);
    ctx.fillStyle = "rgba(244, 240, 232, 0.5)";
    ctx.fillRect(cursor - 1, 14, 2, H - 28);
    max = 1e-9;
    for (i = 0; i < S; i++) max = Math.max(max, Math.abs(c[i]));
    for (i = 0; i < S; i++) {
      var h = (Math.abs(c[i]) / max) * 96;
      ctx.fillStyle = "rgba(" + color.join(",") + ",0.85)";
      ctx.fillRect(528 + i * 24, H - 18 - h, 16, h);
    }
  }

  function drawMixed() {
    var ctx = mixedCanvas.getContext("2d");
    ctx.clearRect(0, 0, mixedCanvas.width, mixedCanvas.height);
    var cell = 10;
    for (var s = 0; s < S; s++) {
      var ox = 16 + s * 118;
      for (var i = 0; i < I; i++) {
        var v = scan[(i * T + clock) * S + s] / scanMax;
        var a = Math.min(1, Math.abs(v) * 1.6);
        var c = v >= 0 ? [247, 178, 103] : [125, 211, 252];
        ctx.fillStyle = "rgb(" + Math.round(c[0] * a) + "," + Math.round(c[1] * a) + "," + Math.round(c[2] * a) + ")";
        ctx.fillRect(ox + (i % G) * cell, 16 + Math.floor(i / G) * cell, cell - 1, cell - 1);
      }
    }
  }

  function rowElement(label) {
    var row = document.createElement("div");
    row.className = "untangle-row";
    var canvas = document.createElement("canvas");
    canvas.width = 680;
    canvas.height = 136;
    canvas.setAttribute("role", "img");
    canvas.setAttribute("aria-label", label);
    var tag = document.createElement("span");
    row.appendChild(canvas);
    row.appendChild(tag);
    return row;
  }

  function placeholder(text) {
    var row = document.createElement("div");
    row.className = "untangle-row is-empty";
    row.textContent = text;
    return row;
  }

  var foundRows = [];
  var truthRows = [];

  function buildRows() {
    foundBox.textContent = "";
    truthBox.textContent = "";
    foundRows = [];
    truthRows = [];
    var k;
    if (model) {
      for (k = 0; k < model.R; k++) {
        var row = rowElement("A recovered network: its map, its time course, and its strength in each person");
        foundBox.appendChild(row);
        foundRows.push(row);
      }
    } else {
      for (k = 0; k < rank; k++) foundBox.appendChild(placeholder("not run yet"));
    }
    for (k = 0; k < K; k++) {
      if (revealed) {
        var answer = rowElement("A hidden network: its map, its time course, and its strength in each person");
        truthBox.appendChild(answer);
        truthRows.push(answer);
      } else {
        truthBox.appendChild(placeholder("hidden until you run it"));
      }
    }
  }

  function drawRows() {
    var k;
    if (model && foundRows.length === model.R) {
      var order = result ? result.order : null;
      for (k = 0; k < model.R; k++) {
        var r = order ? order[k] : k;
        var owner = result && result.owner[r] !== undefined ? result.owner[r] : -1;
        var color = running || owner < 0 ? GRAY : COLORS[owner];
        drawRow(foundRows[k].firstChild, model.A[r], model.B[r], model.C[r], color);
        foundRows[k].lastChild.textContent =
          running || !result
            ? "fitting"
            : owner < 0
              ? "no hidden network left to match"
              : "matches network " + (owner + 1) + " · " + Math.round(result.match[r] * 100) + "%";
      }
    }
    for (k = 0; k < truthRows.length; k++) {
      drawRow(truthRows[k].firstChild, truth.A[k], truth.B[k], truth.C[k], COLORS[k]);
      truthRows[k].lastChild.textContent = "network " + (k + 1);
    }
  }

  function draw() {
    drawMixed();
    drawRows();
  }

  // Running --------------------------------------------------------------

  function describe() {
    var fit = Math.round(result.fit * 100);
    var mean = Math.round(result.mean * 100);
    if (rank === 2) {
      return "Two slots for three networks: one is dropped or two are blended. The two it found match " + mean + "% on average and explain " + fit + "% of the scan.";
    }
    if (rank === 4) {
      if (result.mean >= 0.85) {
        return "Three of the four line up with the hidden networks (" + mean + "% average match). The fourth has no network of its own to find, so it soaks up noise or splits a real one.";
      }
      return "Four slots for three networks, and the fit is not clean: the best three match the hidden networks " + mean + "% on average. " + (noise > 0 ? "Turn the noise down, or run" : "Run") + " it again from a new starting guess.";
    }
    if (result.mean >= 0.9) {
      return "Found all three. The recovered networks match the hidden ones " + mean + "% on average and explain " + fit + "% of the scan, even though they overlap in space and share part of their timing.";
    }
    return "Close, but not clean: " + mean + "% average match. Turn the noise down, or run it again from a new starting guess.";
  }

  function finish() {
    running = null;
    result = score(model);
    revealed = true;
    buildRows();
    caption.textContent = describe();
    runButton.disabled = false;
    runButton.textContent = "Run it again";
    draw();
  }

  function run(instant) {
    if (running) {
      clearInterval(running);
      running = null;
    }
    model = startModel();
    tidy(model);
    result = null;
    iteration = 0;
    var last = -1;
    buildRows();
    function advance() {
      step(model);
      iteration++;
      var fit = fitOf(model);
      var done = iteration >= MAX_ITER || (iteration > 8 && fit - last < 1e-5);
      last = fit;
      return done;
    }
    if (instant || reduced) {
      while (!advance()) {}
      finish();
      return;
    }
    // The run button stays enabled, so it keeps keyboard focus; pressing it
    // again restarts the fit. The caption is a live region, so it is set once
    // here and once in finish(), not on every pass.
    caption.textContent = "Fitting: each pass re-estimates where, then when, then who.";
    running = setInterval(function () {
      if (advance()) {
        clearInterval(running);
        finish();
        return;
      }
      draw();
    }, 70);
    draw();
  }

  function reset(message) {
    if (running) {
      clearInterval(running);
      running = null;
    }
    model = null;
    result = null;
    runButton.disabled = false;
    runButton.textContent = "Untangle it";
    buildRows();
    if (message) caption.textContent = message;
    draw();
  }

  rankButtons.forEach(function (button) {
    button.addEventListener("click", function () {
      rank = Number(button.getAttribute("data-untangle-rank"));
      rankButtons.forEach(function (other) {
        other.setAttribute("aria-pressed", String(other === button));
      });
      if (revealed || running) run(false);
      else reset(null);
    });
  });

  noiseInput.addEventListener("input", function () {
    noise = Number(noiseInput.value) / 100;
    mixScan();
    drawMixed();
  });

  noiseInput.addEventListener("change", function () {
    if (revealed || running) run(false);
  });

  runButton.addEventListener("click", function () {
    run(false);
  });

  root.querySelector("[data-untangle-new]").addEventListener("click", function () {
    seed = (seed * 1103515245 + 12345) | 0;
    revealed = false;
    makeBrain();
    reset("A new brain with three new hidden networks. Press “Untangle it”.");
  });

  function tick() {
    clock = (clock + 1) % T;
    draw();
  }

  function play() {
    var should = inView && !reduced && !document.hidden;
    if (should && !playTimer) playTimer = setInterval(tick, 110);
    if (!should && playTimer) {
      clearInterval(playTimer);
      playTimer = null;
    }
  }

  if ("IntersectionObserver" in window) {
    new IntersectionObserver(function (entries) {
      inView = entries[0].isIntersecting;
      play();
    }).observe(root);
  } else {
    inView = true;
  }
  document.addEventListener("visibilitychange", play);

  makeBrain();
  buildRows();
  draw();
  play();

  window.untangleTest = {
    run: function () {
      run(true);
      return this.state();
    },
    set: function (next) {
      if (next.rank) {
        rank = next.rank;
        rankButtons.forEach(function (b) {
          b.setAttribute("aria-pressed", String(Number(b.getAttribute("data-untangle-rank")) === rank));
        });
      }
      if (next.noise !== undefined) {
        noise = next.noise;
        noiseInput.value = String(Math.round(noise * 100));
        mixScan();
      }
      if (next.seed !== undefined) {
        seed = next.seed;
        makeBrain();
      }
    },
    truthOverlap: function () {
      return [corr(truth.A[0], truth.A[1]), corr(truth.A[0], truth.A[2]), corr(truth.A[1], truth.A[2]),
        corr(truth.B[0], truth.B[1]), corr(truth.B[0], truth.B[2]), corr(truth.B[1], truth.B[2])].map(function (v) {
        return Number(v.toFixed(2));
      });
    },
    state: function () {
      return {
        rank: rank,
        noise: noise,
        iterations: iteration,
        fit: result ? Number(result.fit.toFixed(3)) : null,
        mean: result ? Number(result.mean.toFixed(3)) : null,
        revealed: revealed,
        caption: caption.textContent
      };
    }
  };
})();
