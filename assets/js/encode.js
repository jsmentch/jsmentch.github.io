/* "Build an encoding model": a simulated two-minute movie described by five
   feature tracks, a simulated brain region that follows a hidden mix of them,
   and a ridge regression fit on the first minute and tested on the second.
   Everything is recomputed synchronously on each change. Markup in
   _includes/encode-test.html. */
(function () {
  "use strict";

  var root = document.querySelector("[data-encode]");
  if (!root) return;

  var DT = 0.5; // seconds per sample
  var N = 240; // two minutes
  var HALF = N / 2; // fit on the first half, test on the second
  var LAMBDA = 3; // ridge penalty, on z-scored features
  var TOLERANCE = 0.03;
  var NOISE_GAIN = 2; // noise sd, in signal sds, at the top of the slider
  var SEED = 1372;

  var FEATURES = [
    { id: "faces", name: "faces", steps: true },
    { id: "speech", name: "speech", steps: true },
    { id: "motion", name: "motion", steps: false },
    { id: "music", name: "music", steps: false },
    { id: "brightness", name: "brightness", steps: false }
  ];
  var F = FEATURES.length;
  var ALL = (1 << F) - 1;

  // The hidden weights, in response units per standard deviation of each
  // feature (after the hemodynamic blur).
  var REGIONS = [
    { id: "social", name: "the region that follows faces and voices", weights: [0.8, 0.6, 0.45, 0, 0] },
    { id: "visual", name: "the early visual region", weights: [0.1, 0, 0.5, 0, 0.9] },
    { id: "auditory", name: "the auditory region", weights: [0, 0.8, 0, 0.6, 0] }
  ];

  // Math -----------------------------------------------------------------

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

  function clamp(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  }

  function stats(x, from, to) {
    var n = to - from, mean = 0, i;
    for (i = from; i < to; i++) mean += x[i] / n;
    var ss = 0;
    for (i = from; i < to; i++) ss += (x[i] - mean) * (x[i] - mean);
    return { mean: mean, sd: Math.sqrt(ss / n) || 1 };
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
    return saa > 1e-12 && sbb > 1e-12 ? sab / Math.sqrt(saa * sbb) : 0;
  }

  // A slow random wobble with unit variance.
  function wobble(rand, keep) {
    var out = new Float64Array(N), v = 0, i;
    for (i = -40; i < N; i++) {
      v = keep * v + gaussian(rand);
      if (i >= 0) out[i] = v;
    }
    var s = stats(out, 0, N);
    for (i = 0; i < N; i++) out[i] = (out[i] - s.mean) / s.sd;
    return out;
  }

  // The movie: scenes made of shots. Faces come and go with the shots, speech
  // is likelier while a face is on screen, busy scenes move more and are
  // likelier to have music, and brightness steps at each cut.
  function makeMovie(seed) {
    var rand = mulberry(seed);
    var raw = [];
    var j, i;
    for (j = 0; j < F; j++) raw.push(new Float64Array(N));
    var action = new Float64Array(N);
    var cut = new Float64Array(N);
    var t = 0;
    while (t < N) {
      var sceneEnd = Math.min(N, t + Math.round((6 + rand() * 9) / DT));
      var sceneAction = rand();
      var sceneLight = 0.3 + rand() * 0.45;
      while (t < sceneEnd) {
        var shotEnd = Math.min(sceneEnd, t + Math.round((2 + rand() * 3.5) / DT));
        var face = rand() < 0.5 ? 1 : 0;
        var light = clamp(sceneLight + (rand() - 0.5) * 0.6, 0.05, 1);
        var shotAction = 0.5 * sceneAction + 0.5 * rand();
        cut[t] = 1;
        for (i = t; i < shotEnd; i++) {
          raw[0][i] = face;
          raw[4][i] = light;
          action[i] = shotAction;
        }
        t = shotEnd;
      }
    }
    var talking = 0, left = 0;
    for (i = 0; i < N; i++) {
      if (left <= 0) {
        talking = rand() < (raw[0][i] ? 0.75 : 0.2) ? 1 : 0;
        left = Math.round((1 + rand() * 3) / DT);
      }
      raw[1][i] = talking;
      left--;
    }
    var jitter = wobble(rand, 0.8);
    var drift = wobble(rand, 0.9);
    var burst = 0;
    for (i = 0; i < N; i++) {
      burst = cut[i] ? 0.35 : burst * 0.5;
      raw[2][i] = clamp(0.1 + 0.6 * action[i] + 0.12 * jitter[i] + burst, 0, 1);
      raw[4][i] = clamp(raw[4][i] + 0.05 * drift[i], 0, 1);
    }
    var score = new Float64Array(N);
    t = 0;
    while (t < N) {
      var cueEnd = Math.min(N, t + Math.round((7 + rand() * 10) / DT));
      var playing = rand() < 0.3 + 0.4 * action[t] ? 0.55 + rand() * 0.45 : 0;
      for (i = t; i < cueEnd; i++) score[i] = playing;
      t = cueEnd;
    }
    var fade = Math.round(2 / DT);
    for (i = 0; i < N; i++) {
      var sum = 0, count = 0;
      for (var k = -fade; k <= fade; k++) {
        if (i + k < 0 || i + k >= N) continue;
        sum += score[i + k];
        count++;
      }
      raw[3][i] = sum / count;
    }
    return raw;
  }

  // A double-gamma hemodynamic response: peaks about five seconds after the
  // event, with a small undershoot, sampled every DT seconds and summing to 1.
  function makeHrf() {
    var h = [], sum = 0, i;
    for (i = 0; i * DT <= 24; i++) {
      var s = i * DT;
      var v = (Math.pow(s, 5) * Math.exp(-s)) / 120 - (Math.pow(s, 15) * Math.exp(-s)) / (6 * 1307674368000);
      h.push(v);
      sum += v;
    }
    for (i = 0; i < h.length; i++) h[i] /= sum;
    return h;
  }

  function convolve(x, h) {
    var out = new Float64Array(x.length);
    for (var i = 0; i < x.length; i++) {
      var sum = 0;
      for (var k = 0; k < h.length && k <= i; k++) sum += h[k] * x[i - k];
      out[i] = sum;
    }
    return out;
  }

  // Solve A x = b by Gaussian elimination with partial pivoting.
  function solve(A, b) {
    var n = b.length, M = [], i, j, k;
    for (i = 0; i < n; i++) M.push(A[i].concat([b[i]]));
    for (i = 0; i < n; i++) {
      var pivot = i;
      for (k = i + 1; k < n; k++) if (Math.abs(M[k][i]) > Math.abs(M[pivot][i])) pivot = k;
      var swap = M[i];
      M[i] = M[pivot];
      M[pivot] = swap;
      var d = M[i][i] || 1e-12;
      for (k = i + 1; k < n; k++) {
        var f = M[k][i] / d;
        if (f === 0) continue;
        for (j = i; j <= n; j++) M[k][j] -= f * M[i][j];
      }
    }
    var x = [];
    for (i = n - 1; i >= 0; i--) {
      var v = M[i][n];
      for (j = i + 1; j < n; j++) v -= M[i][j] * x[j];
      x[i] = v / (M[i][i] || 1e-12);
    }
    return x;
  }

  // The movie and its design matrix are fixed; only the region, the noise
  // and the choice of columns change.
  var raw = makeMovie(SEED);
  var hrf = makeHrf();
  var blurred = []; // features after the hemodynamic response
  var whole = []; // the same, z-scored over the whole movie (used to simulate)
  var wholeSd = [];
  var fitSd = [];
  var Xfit = []; // z-scored with first-half statistics only
  var Xtest = [];
  var gramX = []; // Xfit' Xfit

  (function buildDesign() {
    var j, i, q;
    for (j = 0; j < F; j++) {
      var c = convolve(raw[j], hrf);
      var all = stats(c, 0, N);
      var first = stats(c, 0, HALF);
      var w = new Float64Array(N);
      var a = new Float64Array(HALF);
      var b = new Float64Array(HALF);
      for (i = 0; i < N; i++) w[i] = (c[i] - all.mean) / all.sd;
      for (i = 0; i < HALF; i++) {
        a[i] = (c[i] - first.mean) / first.sd;
        b[i] = (c[HALF + i] - first.mean) / first.sd;
      }
      blurred.push(c);
      whole.push(w);
      wholeSd.push(all.sd);
      fitSd.push(first.sd);
      Xfit.push(a);
      Xtest.push(b);
    }
    for (j = 0; j < F; j++) {
      gramX.push([]);
      for (q = 0; q < F; q++) {
        var sum = 0;
        for (i = 0; i < HALF; i++) sum += Xfit[j][i] * Xfit[q][i];
        gramX[j][q] = sum;
      }
    }
  })();

  var regionData = REGIONS.map(function (region, index) {
    var signal = new Float64Array(N);
    for (var j = 0; j < F; j++) {
      if (!region.weights[j]) continue;
      for (var i = 0; i < N; i++) signal[i] += region.weights[j] * whole[j][i];
    }
    return {
      signal: signal,
      signalSd: stats(signal, 0, N).sd,
      noise: wobble(mulberry(SEED + 7919 * (index + 1)), 0.3)
    };
  });

  // The simulated measurement for one region at one noise level, z-scored
  // with first-half statistics, plus the pieces every fit needs.
  function measure(regionIndex, noiseLevel) {
    var d = regionData[regionIndex];
    var y = new Float64Array(N);
    var sigma = noiseLevel * NOISE_GAIN * d.signalSd;
    var i, j;
    for (i = 0; i < N; i++) y[i] = d.signal[i] + sigma * d.noise[i];
    var first = stats(y, 0, HALF);
    var yFit = new Float64Array(HALF);
    var yTest = new Float64Array(HALF);
    var clean = new Float64Array(HALF);
    for (i = 0; i < HALF; i++) {
      yFit[i] = (y[i] - first.mean) / first.sd;
      yTest[i] = (y[HALF + i] - first.mean) / first.sd;
      clean[i] = d.signal[HALF + i];
    }
    var xy = [];
    for (j = 0; j < F; j++) {
      var sum = 0;
      for (i = 0; i < HALF; i++) sum += Xfit[j][i] * yFit[i];
      xy.push(sum);
    }
    return { yTest: yTest, ySd: first.sd, xy: xy, ceiling: corr(clean, yTest) };
  }

  // Ridge regression on the chosen columns: (X'X + lambda I) beta = X'y on the
  // first half, then predict the second half and correlate.
  function fit(data, mask) {
    var cols = [], j, i, p, q;
    for (j = 0; j < F; j++) if (mask & (1 << j)) cols.push(j);
    var weights = [];
    for (j = 0; j < F; j++) weights.push(0);
    var pred = new Float64Array(HALF);
    if (!cols.length) return { weights: weights, pred: pred, r: 0 };
    var A = [], b = [];
    for (p = 0; p < cols.length; p++) {
      A.push([]);
      for (q = 0; q < cols.length; q++) A[p][q] = gramX[cols[p]][cols[q]] + (p === q ? LAMBDA : 0);
      b.push(data.xy[cols[p]]);
    }
    var x = solve(A, b);
    for (p = 0; p < cols.length; p++) {
      j = cols[p];
      // Back to the units the hidden weights are written in.
      weights[j] = (x[p] * data.ySd * wholeSd[j]) / fitSd[j];
      for (i = 0; i < HALF; i++) pred[i] += x[p] * Xtest[j][i];
    }
    return { weights: weights, pred: pred, r: corr(pred, data.yTest) };
  }

  // The game's rule is applied to r as it is shown, in hundredths, so the
  // caption never disagrees with the two numbers printed above it.
  function cents(v) {
    return Math.round(v * 100);
  }

  function closeEnough(r, best) {
    return cents(r) >= cents(best) - cents(TOLERANCE);
  }

  function sizeOf(mask) {
    var n = 0;
    for (var j = 0; j < F; j++) if (mask & (1 << j)) n++;
    return n;
  }

  // Try all 31 feature sets: the best held-out r, and the smallest set that
  // gets within TOLERANCE of it.
  function survey(data) {
    var rs = [0], best = -2, bestMask = 0, mask;
    for (mask = 1; mask <= ALL; mask++) {
      rs.push(fit(data, mask).r);
      if (rs[mask] > best) {
        best = rs[mask];
        bestMask = mask;
      }
    }
    var minSize = F, minMask = ALL;
    for (mask = 1; mask <= ALL; mask++) {
      if (!closeEnough(rs[mask], best)) continue;
      var size = sizeOf(mask);
      if (size < minSize || (size === minSize && rs[mask] > rs[minMask])) {
        minSize = size;
        minMask = mask;
      }
    }
    return { rs: rs, best: best, bestMask: bestMask, minSize: minSize, minMask: minMask };
  }

  // State ----------------------------------------------------------------

  var regionIndex = 0;
  var mask = ALL;
  var noise = 0.2;
  var revealed = false;
  var data = null;
  var table = null;
  var model = null;
  var lastMs = 0;
  var captionText = "";

  function now() {
    return window.performance && performance.now ? performance.now() : Date.now();
  }

  function recompute() {
    var start = now();
    data = measure(regionIndex, noise);
    table = survey(data);
    model = fit(data, mask);
    lastMs = now() - start;
  }

  function within() {
    return mask !== 0 && closeEnough(model.r, table.best);
  }

  function found() {
    return within() && sizeOf(mask) === table.minSize;
  }

  // Is some smaller part of the current set good enough on its own?
  function hasGoodSubset() {
    for (var m = 1; m <= ALL; m++) {
      if ((m & mask) === m && closeEnough(table.rs[m], table.best)) return true;
    }
    return false;
  }

  // Words ----------------------------------------------------------------

  function fmt(v) {
    var c = cents(v);
    if (c === 0) return "0.00";
    return (c < 0 ? "\u2212" : "") + (Math.abs(c) / 100).toFixed(2);
  }

  function namesOf(m) {
    var out = [];
    for (var j = 0; j < F; j++) if (m & (1 << j)) out.push(FEATURES[j].name);
    return out;
  }

  function list(words) {
    if (words.length < 2) return words.join("");
    if (words.length === 2) return words[0] + " and " + words[1];
    return words.slice(0, -1).join(", ") + ", and " + words[words.length - 1];
  }

  var COUNT = ["no", "one", "two", "three", "four", "five"];

  function capital(text) {
    return text.charAt(0).toUpperCase() + text.slice(1);
  }

  function status() {
    var best = fmt(table.best);
    if (mask === 0) return "Nothing is in the model, so there is nothing to predict from. Switch on at least one feature.";
    if (table.best < 0.3) {
      return "At this noise level no feature set predicts the held-out minute well: the best possible r is " + best + ". Turn the noise down.";
    }
    if (found()) return "You have found the smallest feature set that gets within 0.03 of the best possible r (" + best + ").";
    if (within()) {
      return "That is within 0.03 of the best possible r (" + best + "), but a smaller set does as well: " +
        (table.minSize === 1 ? "one feature is enough." : COUNT[table.minSize] + " features are enough.");
    }
    if (hasGoodSubset()) {
      return "The best possible r is " + best + ", and part of this set gets there on its own: the extra features are hurting on the held-out minute. Try switching some off.";
    }
    return "The best possible r is " + best + ", so the model is still missing a feature that helps predict this region.";
  }

  function describe(event) {
    var r = fmt(model.r);
    var lead = "";
    if (event.type === "feature" && mask !== 0) {
      var feature = FEATURES[event.index];
      var truth = REGIONS[regionIndex].weights[event.index];
      var name = feature.name + (revealed ? " (true weight " + fmt(truth) + ")" : "");
      var before = fmt(event.before);
      var change = model.r - event.before;
      var same = before === r;
      if (event.on) {
        if (event.wasEmpty) lead = "With only " + name + " in the model, held-out r is " + r + ".";
        else if (same) lead = "Adding " + name + " left held-out r at " + r + ".";
        else if (change > 0.1) lead = "Adding " + name + " lifted held-out r from " + before + " to " + r + ".";
        else if (change > TOLERANCE) lead = "Adding " + name + " helped a little: held-out r went from " + before + " to " + r + ".";
        else if (change >= -TOLERANCE) lead = "Adding " + name + " barely changed held-out r (" + before + " to " + r + ").";
        else lead = "Adding " + name + " lowered held-out r from " + before + " to " + r + ": more features give the model more ways to fit noise.";
      } else if (same) lead = "Dropping " + name + " left held-out r at " + r + ".";
      else if (change < -0.1) lead = "Dropping " + name + " took held-out r from " + before + " to " + r + ".";
      else if (change < -TOLERANCE) lead = "Dropping " + name + " cost a little: held-out r went from " + before + " to " + r + ".";
      else if (change <= TOLERANCE) lead = "Dropping " + name + " barely changed held-out r (" + before + " to " + r + ").";
      else lead = "Dropping " + name + " raised held-out r from " + before + " to " + r + ": it was hurting more than helping on the held-out minute.";
    } else if (event.type === "region" && mask !== 0) {
      lead = capital(REGIONS[regionIndex].name) + ": with " + list(namesOf(mask)) + " in the model, held-out r is " + r + ".";
    } else if (event.type === "noise" && mask !== 0) {
      lead = "With the noise at " + Math.round(noise * 100) + "%, held-out r is " + r + ".";
    } else if (event.type === "reveal") {
      lead = revealed
        ? "The amber marks show the weights used to simulate this region."
        : "The true weights are hidden again.";
      if (mask !== 0) lead += " Held-out r is still " + r + ".";
    } else if (mask === ALL) {
      lead = "All five features are in the model and held-out r is " + r + ".";
    } else if (mask !== 0) {
      lead = "With " + list(namesOf(mask)) + " in the model, held-out r is " + r + ".";
    }
    return (lead ? lead + " " : "") + status();
  }

  // Page -----------------------------------------------------------------

  var regionButtons = Array.prototype.slice.call(root.querySelectorAll("[data-encode-region]"));
  var featureButtons = FEATURES.map(function (feature) {
    return root.querySelector('[data-encode-feature="' + feature.id + '"]');
  });
  var trackCanvases = FEATURES.map(function (feature) {
    return root.querySelector('[data-encode-track="' + feature.id + '"]');
  });
  var weightRows = FEATURES.map(function (feature) {
    return root.querySelector('[data-encode-weight="' + feature.id + '"]');
  });
  var noiseInput = root.querySelector("[data-encode-noise]");
  var revealButton = root.querySelector("[data-encode-reveal]");
  var resultCanvas = root.querySelector("[data-encode-result]");
  var rOut = root.querySelector("[data-encode-r]");
  var bestOut = root.querySelector("[data-encode-best]");
  var countOut = root.querySelector("[data-encode-count]");
  var caption = root.querySelector("[data-encode-caption]");

  var MINT = "110, 231, 183";
  var CREAM = "244, 240, 232";
  var GRAY = "150, 150, 142";
  var BAR_ZERO = 20; // percent of the bar track left of zero
  var BAR_FULL = 1.25; // weight that fills the track to the right edge

  // Size the canvas to its box on the page and draw in CSS pixels, so lines
  // keep their weight at any width. The width and height attributes in the
  // markup are only the fallback.
  function surface(canvas, fallbackWidth, fallbackHeight) {
    if (!canvas || !canvas.getContext) return null;
    var box = canvas.getBoundingClientRect ? canvas.getBoundingClientRect() : null;
    var w = box && box.width > 0 ? box.width : fallbackWidth;
    var h = box && box.height > 0 ? box.height : fallbackHeight;
    var ratio = Math.min(window.devicePixelRatio || 1, 2);
    var pw = Math.max(1, Math.round(w * ratio));
    var ph = Math.max(1, Math.round(h * ratio));
    if (canvas.width !== pw) canvas.width = pw;
    if (canvas.height !== ph) canvas.height = ph;
    var ctx = canvas.getContext("2d");
    ctx.setTransform(pw / w, 0, 0, ph / h, 0, 0);
    ctx.clearRect(0, 0, w, h);
    return { ctx: ctx, w: w, h: h };
  }

  // One feature: shaded where it happens in the movie, with a line for the
  // same feature after the hemodynamic response. The right half is held out.
  function drawTrack(j) {
    var s = surface(trackCanvases[j], 560, 44);
    if (!s) return;
    var ctx = s.ctx, W = s.w, H = s.h;
    var on = (mask & (1 << j)) !== 0;
    var pad = 3;
    var span = H - 2 * pad;
    var step = W / N;
    var i;
    ctx.fillStyle = "rgba(" + CREAM + ", 0.05)";
    ctx.fillRect(W / 2, 0, W / 2, H);
    ctx.fillStyle = on ? "rgba(" + MINT + ", 0.5)" : "rgba(" + GRAY + ", 0.26)";
    ctx.beginPath();
    ctx.moveTo(0, H - pad);
    for (i = 0; i < N; i++) {
      var y = H - pad - raw[j][i] * span;
      if (FEATURES[j].steps) {
        ctx.lineTo(i * step, y);
        ctx.lineTo((i + 1) * step, y);
      } else {
        if (i === 0) ctx.lineTo(0, y);
        ctx.lineTo((i + 0.5) * step, y);
        if (i === N - 1) ctx.lineTo(W, y);
      }
    }
    ctx.lineTo(W, H - pad);
    ctx.closePath();
    ctx.fill();
    var max = 1e-9;
    for (i = 0; i < N; i++) if (blurred[j][i] > max) max = blurred[j][i];
    ctx.strokeStyle = on ? "rgba(" + CREAM + ", 0.9)" : "rgba(" + CREAM + ", 0.3)";
    ctx.lineWidth = 1.5;
    ctx.lineJoin = "round";
    ctx.beginPath();
    for (i = 0; i < N; i++) {
      var x = (i + 0.5) * step;
      var yy = H - pad - (Math.max(0, blurred[j][i]) / max) * span;
      if (i === 0) ctx.moveTo(x, yy);
      else ctx.lineTo(x, yy);
    }
    ctx.stroke();
    ctx.fillStyle = "rgba(" + CREAM + ", 0.4)";
    ctx.fillRect(W / 2 - 0.5, 0, 1, H);
  }

  // The held-out minute: the simulated measurement and the model's prediction,
  // both in the z-scored units the model was fit in.
  function drawResult() {
    var s = surface(resultCanvas, 720, 200);
    if (!s) return;
    var ctx = s.ctx, W = s.w, H = s.h;
    var pad = 8;
    var i;
    var range = 2.2;
    for (i = 0; i < HALF; i++) {
      range = Math.max(range, Math.abs(data.yTest[i]), Math.abs(model.pred[i]));
    }
    var mid = H / 2;
    var gain = (H / 2 - pad) / range;
    ctx.fillStyle = "rgba(" + CREAM + ", 0.12)";
    ctx.fillRect(0, mid - 0.5, W, 1);
    function line(values, style, width) {
      ctx.strokeStyle = style;
      ctx.lineWidth = width;
      ctx.lineJoin = "round";
      ctx.lineCap = "round";
      ctx.beginPath();
      for (var k = 0; k < HALF; k++) {
        var x = pad + ((W - 2 * pad) * k) / (HALF - 1);
        var y = mid - values[k] * gain;
        if (k === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    line(data.yTest, "rgba(" + CREAM + ", 0.6)", 1.5);
    if (mask !== 0) line(model.pred, "rgb(" + MINT + ")", 2.5);
  }

  function barPercent(weight) {
    return clamp(BAR_ZERO + (weight / BAR_FULL) * (100 - BAR_ZERO), 0, 100);
  }

  function renderWeights() {
    var truth = REGIONS[regionIndex].weights;
    for (var j = 0; j < F; j++) {
      var row = weightRows[j];
      if (!row) continue;
      var on = (mask & (1 << j)) !== 0;
      var bar = row.querySelector("[data-encode-fit]");
      var mark = row.querySelector("[data-encode-true]");
      var value = row.querySelector("[data-encode-value]");
      var edge = barPercent(on ? model.weights[j] : 0);
      row.className = "encode-weight" + (on ? "" : " is-off");
      bar.style.left = Math.min(edge, BAR_ZERO).toFixed(2) + "%";
      bar.style.width = Math.abs(edge - BAR_ZERO).toFixed(2) + "%";
      mark.hidden = !revealed;
      mark.style.left = barPercent(truth[j]).toFixed(2) + "%";
      value.textContent = on ? fmt(model.weights[j]) : "off";
      if (revealed) {
        var answer = document.createElement("span");
        answer.className = "encode-weight-true";
        answer.textContent = " \u00b7 true " + fmt(truth[j]);
        value.appendChild(answer);
      }
    }
  }

  function draw() {
    for (var j = 0; j < F; j++) drawTrack(j);
    drawResult();
  }

  function render(event) {
    var j;
    regionButtons.forEach(function (button) {
      button.setAttribute("aria-pressed", String(button.getAttribute("data-encode-region") === REGIONS[regionIndex].id));
    });
    for (j = 0; j < F; j++) {
      if (featureButtons[j]) featureButtons[j].setAttribute("aria-pressed", String((mask & (1 << j)) !== 0));
    }
    revealButton.setAttribute("aria-pressed", String(revealed));
    noiseInput.setAttribute("aria-valuetext", Math.round(noise * 100) + " percent");
    rOut.textContent = mask === 0 ? "\u2013" : fmt(model.r);
    rOut.className = found() && table.best >= 0.3 ? "is-found" : "";
    bestOut.textContent = fmt(table.best);
    countOut.textContent = sizeOf(mask) + " of " + F;
    resultCanvas.setAttribute(
      "aria-label",
      mask === 0
        ? "The simulated response during the held-out minute. No model prediction yet"
        : "The simulated response during the held-out minute and the model\u2019s prediction of it. They correlate at r = " + fmt(model.r)
    );
    renderWeights();
    captionText = describe(event);
    caption.textContent = captionText;
    draw();
  }

  function update(event) {
    recompute();
    render(event);
  }

  function setFeature(index, on) {
    var bit = 1 << index;
    if (((mask & bit) !== 0) === on) return;
    var event = { type: "feature", index: index, on: on, before: model.r, wasEmpty: mask === 0 };
    mask = on ? mask | bit : mask & ~bit;
    update(event);
  }

  function setRegion(index) {
    if (index < 0 || index >= REGIONS.length || index === regionIndex) return;
    regionIndex = index;
    update({ type: "region" });
  }

  function regionIndexOf(value) {
    if (typeof value === "number") return value === Math.floor(value) ? value : -1;
    for (var i = 0; i < REGIONS.length; i++) if (REGIONS[i].id === value) return i;
    return -1;
  }

  function featureIndexOf(id) {
    for (var j = 0; j < F; j++) if (FEATURES[j].id === id) return j;
    return -1;
  }

  regionButtons.forEach(function (button) {
    button.addEventListener("click", function () {
      setRegion(regionIndexOf(button.getAttribute("data-encode-region")));
    });
  });

  featureButtons.forEach(function (button, index) {
    if (!button) return;
    button.addEventListener("click", function () {
      setFeature(index, (mask & (1 << index)) === 0);
    });
  });

  function readNoise() {
    var value = Number(noiseInput.value);
    if (isFinite(value)) noise = clamp(value / 100, 0, 1);
  }

  noiseInput.addEventListener("input", function () {
    readNoise();
    update({ type: "noise" });
  });

  revealButton.addEventListener("click", function () {
    revealed = !revealed;
    update({ type: "reveal" });
  });

  // The canvases follow the width of the page, so repaint when it changes.
  if ("ResizeObserver" in window) {
    new ResizeObserver(function () {
      draw();
    }).observe(resultCanvas);
  } else {
    window.addEventListener("resize", draw);
  }

  readNoise(); // a reloaded page can come back with the slider already moved
  update({ type: "start" });

  // Test hook ------------------------------------------------------------

  function round3(v) {
    return Number(v.toFixed(3));
  }

  function idsOf(m) {
    var out = [];
    for (var j = 0; j < F; j++) if (m & (1 << j)) out.push(FEATURES[j].id);
    return out;
  }

  function maskOf(features) {
    var m = 0, j;
    if (typeof features === "string") features = [features];
    if (Object.prototype.toString.call(features) === "[object Array]") {
      features.forEach(function (id) {
        j = featureIndexOf(id);
        if (j >= 0) m |= 1 << j;
      });
    } else {
      for (j = 0; j < F; j++) if (features[FEATURES[j].id]) m |= 1 << j;
    }
    return m;
  }

  window.encodeTest = {
    // set({ region: "social" | "visual" | "auditory" | 0-2, features: ["faces", ...],
    //       noise: 0-1, reveal: true | false }) -> state()
    set: function (next) {
      next = next || {};
      if (next.region !== undefined) {
        var index = regionIndexOf(next.region);
        if (index >= 0 && index < REGIONS.length) regionIndex = index;
      }
      if (next.features && typeof next.features !== "number") mask = maskOf(next.features);
      if (next.noise !== undefined && next.noise !== null && isFinite(Number(next.noise))) {
        noise = clamp(Number(next.noise), 0, 1);
        noiseInput.value = String(Math.round(noise * 100));
      }
      if (next.reveal !== undefined) revealed = !!next.reveal;
      update({ type: "set" });
      return this.state();
    },
    // toggle("faces") behaves like a click on that feature's button.
    toggle: function (id) {
      var j = featureIndexOf(id);
      if (j >= 0) setFeature(j, (mask & (1 << j)) === 0);
      return this.state();
    },
    // Held-out r for every one of the 31 feature sets, best first.
    subsets: function () {
      var out = [];
      for (var m = 1; m <= ALL; m++) out.push({ features: idsOf(m), r: round3(table.rs[m]) });
      out.sort(function (a, b) {
        return b.r - a.r;
      });
      return out;
    },
    // The five feature tracks: as they happen, and after the hemodynamic blur.
    tracks: function () {
      var out = {};
      FEATURES.forEach(function (feature, j) {
        out[feature.id] = {
          raw: Array.prototype.map.call(raw[j], round3),
          blurred: Array.prototype.map.call(blurred[j], round3)
        };
      });
      return out;
    },
    // The held-out minute as drawn: the simulated measurement and the prediction.
    series: function () {
      return {
        measured: Array.prototype.map.call(data.yTest, round3),
        predicted: Array.prototype.map.call(model.pred, round3)
      };
    },
    // Correlations between the five blurred feature tracks over the movie.
    featureCorrelations: function () {
      return whole.map(function (a) {
        return whole.map(function (b) {
          return Number(corr(a, b).toFixed(2));
        });
      });
    },
    state: function () {
      return {
        region: REGIONS[regionIndex].id,
        featureOrder: FEATURES.map(function (feature) {
          return feature.id;
        }),
        features: idsOf(mask),
        noise: noise,
        revealed: revealed,
        r: round3(model.r),
        weights: model.weights.map(round3),
        trueWeights: REGIONS[regionIndex].weights.slice(),
        bestR: round3(table.best),
        bestFeatures: idsOf(table.bestMask),
        minSize: table.minSize,
        smallestFeatures: idsOf(table.minMask),
        within: within(),
        found: found(),
        ceilingR: round3(data.ceiling),
        samples: { fit: HALF, test: HALF, seconds: N * DT },
        ms: Number(lastMs.toFixed(2)),
        caption: captionText
      };
    }
  };
})();
