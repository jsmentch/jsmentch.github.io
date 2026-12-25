/* "What an AUROC of 0.97 means": 200 simulated model scores, half from each of
   two stand-in groups, split by a threshold you can move. The separation
   between the groups is solved so the sample's exact AUROC (rank-sum method)
   lands on a chosen target. Markup in _includes/screen-test.html. */
(function () {
  "use strict";

  var root = document.querySelector("[data-screen]");
  if (!root) return;

  var histCanvas = root.querySelector("[data-screen-hist]");
  var rocCanvas = root.querySelector("[data-screen-roc]");
  var thresholdInput = root.querySelector("[data-screen-threshold]");
  var thresholdValue = root.querySelector("[data-screen-tvalue]");
  var caption = root.querySelector("[data-screen-caption]");
  var pairLine = root.querySelector("[data-screen-pair]");
  var qualityButtons = Array.prototype.slice.call(root.querySelectorAll("[data-screen-quality]"));
  var out = {
    auroc: root.querySelector("[data-screen-auroc]"),
    caught: root.querySelector("[data-screen-caught]"),
    missed: root.querySelector("[data-screen-missed]"),
    alarms: root.querySelector("[data-screen-alarms]"),
    passes: root.querySelector("[data-screen-passes]"),
    sens: root.querySelector("[data-screen-sens]"),
    spec: root.querySelector("[data-screen-spec]")
  };

  var N = 100; // recordings per group
  var BINS = 50; // score columns; the threshold moves in the same 0.02 steps
  var QUALITIES = [0.97, 0.85, 0.7, 0.5];
  var SEED = 20240315;
  var GAIN = 1.2; // slope of the squash from a latent value to a 0..1 score

  var POS = "#f7b267";
  var NEG = "#7dd3fc";
  var MINT = "#6ee7b7";
  var RED = "#ef6f6c";
  var INK = "#f4f0e8";
  var FAINT = "rgba(244, 240, 232, 0.5)";
  var HAIR = "rgba(244, 240, 232, 0.16)";

  // Model -----------------------------------------------------------------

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

  // One fixed draw of noise for all 200 recordings: the first N belong to the
  // positives. Each group's draw is shifted and scaled to mean 0 and spread 1,
  // so neither group starts with a head start. Changing the quality only
  // slides the two groups apart.
  var noise = (function () {
    var rand = mulberry(SEED);
    var list = [];
    var i;
    for (i = 0; i < 2 * N; i++) list.push(gaussian(rand));
    for (var g = 0; g < 2; g++) {
      var mean = 0;
      var spread = 0;
      for (i = 0; i < N; i++) mean += list[g * N + i] / N;
      for (i = 0; i < N; i++) spread += Math.pow(list[g * N + i] - mean, 2) / N;
      spread = Math.sqrt(spread);
      for (i = 0; i < N; i++) list[g * N + i] = (list[g * N + i] - mean) / spread;
    }
    return list;
  })();

  function scoresFor(separation) {
    var pos = [];
    var neg = [];
    for (var i = 0; i < N; i++) {
      pos.push(1 / (1 + Math.exp(-GAIN * (separation / 2 + noise[i]))));
      neg.push(1 / (1 + Math.exp(-GAIN * (-separation / 2 + noise[N + i]))));
    }
    return { pos: pos, neg: neg };
  }

  // Exact AUROC by the rank-sum (Mann-Whitney) method: rank all the scores
  // together, giving ties their average rank, add up the positives' ranks and
  // subtract the smallest sum they could have had.
  function auroc(pos, neg) {
    var all = [];
    var i;
    for (i = 0; i < pos.length; i++) all.push({ v: pos[i], p: 1 });
    for (i = 0; i < neg.length; i++) all.push({ v: neg[i], p: 0 });
    all.sort(function (a, b) {
      return a.v - b.v;
    });
    var sum = 0;
    i = 0;
    while (i < all.length) {
      var j = i;
      while (j + 1 < all.length && all[j + 1].v === all[i].v) j++;
      var rank = (i + j) / 2 + 1;
      for (var k = i; k <= j; k++) if (all[k].p) sum += rank;
      i = j + 1;
    }
    return (sum - (pos.length * (pos.length + 1)) / 2) / (pos.length * neg.length);
  }

  // With the noise held fixed the AUROC can only rise as the groups move
  // apart, so a bisection finds the smallest separation that reaches a level.
  function firstReaching(level) {
    var lo = -1;
    var hi = 8;
    for (var n = 0; n < 48; n++) {
      var mid = (lo + hi) / 2;
      var s = scoresFor(mid);
      if (auroc(s.pos, s.neg) < level) lo = mid;
      else hi = mid;
    }
    return hi;
  }

  // The AUROC of 200 scores moves in steps of 1/10000, each step being one
  // positive passing one negative. Take the middle of the stretch of
  // separations that sits exactly on the target, not its edge, where that one
  // pair would be a near tie and a rounding difference could tip it.
  function solve(target) {
    var from = firstReaching(target);
    var to = firstReaching(target + 0.25 / (N * N));
    return (from + to) / 2;
  }

  function ascending(a, b) {
    return a - b;
  }

  function binOf(score) {
    return Math.min(BINS - 1, Math.max(0, Math.floor(score * BINS)));
  }

  // For each threshold step, how many scores sit at or above it.
  function atOrAbove(scores) {
    var counts = [];
    var i;
    for (i = 0; i <= BINS; i++) counts.push(0);
    for (i = 0; i < scores.length; i++) counts[binOf(scores[i])]++;
    for (i = BINS - 1; i >= 0; i--) counts[i] += counts[i + 1];
    return counts;
  }

  // The empirical ROC curve: lower the threshold past one score at a time.
  function rocOf(pos, neg) {
    var all = [];
    var i;
    for (i = 0; i < pos.length; i++) all.push({ v: pos[i], p: 1 });
    for (i = 0; i < neg.length; i++) all.push({ v: neg[i], p: 0 });
    all.sort(function (a, b) {
      return b.v - a.v;
    });
    var points = [[0, 0]];
    var tp = 0;
    var fp = 0;
    i = 0;
    while (i < all.length) {
      var j = i;
      while (j < all.length && all[j].v === all[i].v) {
        if (all[j].p) tp++;
        else fp++;
        j++;
      }
      points.push([fp / neg.length, tp / pos.length]);
      i = j;
    }
    return points;
  }

  var cache = {};

  function build(index) {
    if (cache[index]) return cache[index];
    var target = QUALITIES[index];
    var separation = solve(target);
    var s = scoresFor(separation);
    s.pos.sort(ascending);
    s.neg.sort(ascending);
    var posAbove = atOrAbove(s.pos);
    var negAbove = atOrAbove(s.neg);
    var tallest = 1;
    for (var b = 0; b < BINS; b++) {
      tallest = Math.max(tallest, posAbove[b] - posAbove[b + 1], negAbove[b] - negAbove[b + 1]);
    }
    // The strictest threshold that still catches a given share of the positives.
    function catching(share) {
      for (var t = BINS; t >= 0; t--) {
        if (posAbove[t] >= share * N) return { caught: posAbove[t], falseAlarms: negAbove[t], threshold: t / BINS };
      }
      return { caught: N, falseAlarms: N, threshold: 0 };
    }
    cache[index] = {
      target: target,
      separation: separation,
      auroc: auroc(s.pos, s.neg),
      pos: s.pos,
      neg: s.neg,
      posAbove: posAbove,
      negAbove: negAbove,
      tallest: tallest,
      roc: rocOf(s.pos, s.neg),
      catch90: catching(0.9),
      catch95: catching(0.95)
    };
    return cache[index];
  }

  // State -------------------------------------------------------------------

  var quality = 0; // index into QUALITIES
  var step = BINS / 2; // threshold = step / BINS
  var data = build(quality);
  var tally = { pairs: 0, correct: 0 };
  var lastPair = null; // { pos, neg, positive, negative, correct }
  var pairRand = mulberry(Math.floor(Math.random() * 4294967296));
  var dragging = false;

  function counts() {
    var caught = data.posAbove[step];
    var alarms = data.negAbove[step];
    return {
      caught: caught,
      missed: N - caught,
      falseAlarms: alarms,
      correctPasses: N - alarms,
      positives: N,
      negatives: N
    };
  }

  function drawPair() {
    var i = Math.min(N - 1, Math.floor(pairRand() * N));
    var j = Math.min(N - 1, Math.floor(pairRand() * N));
    var correct = data.pos[i] > data.neg[j];
    tally.pairs++;
    if (correct) tally.correct++;
    lastPair = { pos: i, neg: j, positive: data.pos[i], negative: data.neg[j], correct: correct };
    return correct;
  }

  // Words -------------------------------------------------------------------

  function fixed(value, digits) {
    return value.toFixed(digits);
  }

  function percent(part, whole) {
    return Math.round((part / whole) * 100) + "%";
  }

  function plural(n, word) {
    return n + " " + word + (n === 1 ? "" : "s");
  }

  function describeQuality() {
    var m = data.catch90;
    var c = m.caught + " of the " + N + " positives";
    var f = plural(m.falseAlarms, "false alarm");
    if (data.target >= 0.95) {
      return "At 0.97 the two groups overlap only a little. You can catch " + c + " with " + f + ", or " +
        data.catch95.caught + " with " + data.catch95.falseAlarms + ".";
    }
    if (data.target >= 0.8) {
      return "At 0.85 the groups overlap. Catching " + c + " now costs " + f + " among the " + N + " negatives.";
    }
    if (data.target >= 0.6) {
      return "At 0.70 every threshold is a painful trade. Catching " + c + " means " + f + " among the " + N + " negatives.";
    }
    return "At 0.50 the score says nothing about the group, so any threshold flags about the same share of both. Catching " + c + " means " + f + " among the " + N + " negatives.";
  }

  function describeTally() {
    return "Tally: " + tally.correct + " of " + plural(tally.pairs, "pair") + " ranked correctly (" + percent(tally.correct, tally.pairs) + ").";
  }

  function describePair(drawn, right) {
    if (!lastPair) {
      return "The AUROC is the chance the model scores a random positive above a random negative. Draw some pairs to check.";
    }
    var head;
    if (drawn > 1) {
      head = "Drew " + drawn + " pairs: the positive scored higher in " + right + ".";
    } else {
      var digits = fixed(lastPair.positive, 2) === fixed(lastPair.negative, 2) ? 4 : 2;
      head = "Positive scored " + fixed(lastPair.positive, digits) + ", negative scored " + fixed(lastPair.negative, digits) + ": " +
        (lastPair.correct ? "ranked correctly." : "ranked the wrong way around.");
    }
    return head + " " + describeTally() + " With more pairs this settles near the AUROC, " + fixed(data.auroc, 3) + ".";
  }

  // Drawing -----------------------------------------------------------------

  // Draw in the canvas's own coordinate space (its width and height
  // attributes), backed by enough pixels for the size it is shown at. Returns
  // how many CSS pixels one unit covers, so labels can stay a readable size.
  function prepare(canvas, W, H) {
    var shown = canvas.clientWidth || W;
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var bw = Math.max(1, Math.round(shown * dpr));
    var bh = Math.max(1, Math.round((shown * dpr * H) / W));
    if (canvas.width !== bw) canvas.width = bw;
    if (canvas.height !== bh) canvas.height = bh;
    var ctx = canvas.getContext("2d");
    ctx.setTransform(bw / W, 0, 0, bw / W, 0, 0);
    ctx.clearRect(0, 0, W, H);
    return { ctx: ctx, unit: shown / W };
  }

  var HW = 720;
  var HH = 360;
  var HPAD = 24;

  function mark(ctx, isPositive, x, y, r, filled, hair) {
    ctx.beginPath();
    if (isPositive) ctx.arc(x, y, r, 0, Math.PI * 2);
    else ctx.rect(x - r * 0.9, y - r * 0.9, r * 1.8, r * 1.8);
    if (filled) {
      ctx.fillStyle = isPositive ? POS : NEG;
      ctx.fill();
    } else {
      ctx.lineWidth = Math.max(hair, r * 0.32);
      ctx.strokeStyle = isPositive ? POS : NEG;
      ctx.stroke();
    }
  }

  function drawHist() {
    var p = prepare(histCanvas, HW, HH);
    var ctx = p.ctx;
    var font = Math.min(30, Math.max(11, 11 / p.unit));
    var top = font * 2.1;
    var bottom = font * 1.8;
    var mid = top + (HH - top - bottom) / 2;
    var gap = 9;
    var room = mid - gap - top;
    var colW = (HW - 2 * HPAD) / BINS;
    var pitch = Math.min(colW * 0.86, room / data.tallest);
    var r = Math.min(colW * 0.38, pitch * 0.46);
    var tx = HPAD + step * colW;
    var hair = 1 / p.unit; // one CSS pixel

    // The flagged side.
    ctx.fillStyle = "rgba(110, 231, 183, 0.07)";
    ctx.fillRect(tx, top, HW - HPAD - tx, HH - top - bottom);

    // Score axis.
    ctx.strokeStyle = HAIR;
    ctx.lineWidth = hair;
    ctx.beginPath();
    ctx.moveTo(HPAD, mid);
    ctx.lineTo(HW - HPAD, mid);
    ctx.stroke();
    ctx.font = font + "px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";
    ctx.fillStyle = FAINT;
    ctx.textBaseline = "alphabetic";
    var ticks = [0, 0.25, 0.5, 0.75, 1];
    for (var t = 0; t < ticks.length; t++) {
      var x = HPAD + ticks[t] * (HW - 2 * HPAD);
      ctx.textAlign = t === 0 ? "left" : t === ticks.length - 1 ? "right" : "center";
      ctx.fillText(String(ticks[t]), t === 0 ? HPAD - font * 0.3 : t === ticks.length - 1 ? HW - HPAD + font * 0.3 : x, HH - font * 0.45);
      ctx.fillRect(x - hair / 2, mid - 3 * hair, hair, 6 * hair);
    }

    // The dots: positives stack up from the axis as circles, negatives stack
    // down as squares. A hollow mark is one the threshold gets wrong.
    var where = { pos: [], neg: [] };
    var heights = [];
    var b, i;
    for (b = 0; b < BINS; b++) heights.push(0);
    for (i = 0; i < N; i++) {
      b = binOf(data.pos[i]);
      var px = HPAD + (b + 0.5) * colW;
      var py = mid - gap - r - heights[b] * pitch;
      heights[b]++;
      where.pos.push([px, py]);
      mark(ctx, true, px, py, r, b >= step, hair);
    }
    for (b = 0; b < BINS; b++) heights[b] = 0;
    for (i = 0; i < N; i++) {
      b = binOf(data.neg[i]);
      var nx = HPAD + (b + 0.5) * colW;
      var ny = mid + gap + r + heights[b] * pitch;
      heights[b]++;
      where.neg.push([nx, ny]);
      mark(ctx, false, nx, ny, r, b < step, hair);
    }

    // The last pair drawn.
    if (lastPair) {
      var a = where.pos[lastPair.pos];
      var z = where.neg[lastPair.neg];
      ctx.strokeStyle = lastPair.correct ? INK : RED;
      ctx.lineWidth = 1.5 * hair;
      ctx.globalAlpha = 0.55;
      ctx.setLineDash(lastPair.correct ? [] : [5 * hair, 4 * hair]);
      ctx.beginPath();
      ctx.moveTo(a[0], a[1]);
      ctx.lineTo(z[0], z[1]);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.globalAlpha = 1;
      ctx.beginPath();
      ctx.arc(a[0], a[1], r + 3.5 * hair, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(z[0], z[1], r + 3.5 * hair, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Threshold line, its handle, and the two sides' names.
    ctx.fillStyle = MINT;
    ctx.fillRect(tx - hair, top - font * 0.2, 2 * hair, HH - top - bottom + font * 0.2);
    ctx.beginPath();
    ctx.arc(tx, mid, 5 * hair, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#0c0d0b";
    ctx.fillRect(tx - 0.75 * hair, mid - 2.5 * hair, 1.5 * hair, 5 * hair);
    var passed = "passed";
    var flagged = "flagged";
    var pad = font * 0.5;
    ctx.textBaseline = "alphabetic";
    if (tx - pad - ctx.measureText(passed).width > 0) {
      ctx.textAlign = "right";
      ctx.fillStyle = FAINT;
      ctx.fillText(passed, tx - pad, font * 1.25);
    }
    if (tx + pad + ctx.measureText(flagged).width < HW) {
      ctx.textAlign = "left";
      ctx.fillStyle = MINT;
      ctx.fillText(flagged, tx + pad, font * 1.25);
    }
  }

  var RW = 260;
  var RH = 260;

  function drawRoc() {
    var p = prepare(rocCanvas, RW, RH);
    var ctx = p.ctx;
    var font = Math.min(16, Math.max(10, 10 / p.unit));
    var left = font * 2;
    var bottom = font * 2;
    var x0 = left;
    var y0 = RH - bottom;
    var w = RW - left - 8;
    var h = RH - bottom - 8;
    var i;

    function px(v) {
      return x0 + v * w;
    }
    function py(v) {
      return y0 - v * h;
    }

    // Area under the curve.
    ctx.beginPath();
    ctx.moveTo(px(0), py(0));
    for (i = 0; i < data.roc.length; i++) ctx.lineTo(px(data.roc[i][0]), py(data.roc[i][1]));
    ctx.lineTo(px(1), py(0));
    ctx.closePath();
    ctx.fillStyle = "rgba(110, 231, 183, 0.1)";
    ctx.fill();

    // Frame and the chance diagonal.
    ctx.strokeStyle = HAIR;
    ctx.lineWidth = 1;
    ctx.strokeRect(x0, y0 - h, w, h);
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(px(0), py(0));
    ctx.lineTo(px(1), py(1));
    ctx.stroke();
    ctx.setLineDash([]);

    // The curve.
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.lineJoin = "round";
    ctx.beginPath();
    for (i = 0; i < data.roc.length; i++) {
      if (i === 0) ctx.moveTo(px(data.roc[i][0]), py(data.roc[i][1]));
      else ctx.lineTo(px(data.roc[i][0]), py(data.roc[i][1]));
    }
    ctx.stroke();

    // Where the current threshold sits on it.
    var c = counts();
    var mx = px(c.falseAlarms / N);
    var my = py(c.caught / N);
    ctx.strokeStyle = "rgba(110, 231, 183, 0.45)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(mx, y0);
    ctx.lineTo(mx, my);
    ctx.lineTo(x0, my);
    ctx.stroke();
    ctx.fillStyle = MINT;
    ctx.strokeStyle = "#0c0d0b";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(mx, my, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Axis names.
    ctx.font = font + "px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";
    ctx.fillStyle = FAINT;
    ctx.textBaseline = "alphabetic";
    ctx.textAlign = "center";
    ctx.fillText("false alarms", x0 + w / 2, RH - font * 0.5);
    ctx.save();
    ctx.translate(font * 1.1, y0 - h / 2);
    ctx.rotate(-Math.PI / 2);
    ctx.fillText("caught", 0, 0);
    ctx.restore();
  }

  function draw() {
    drawHist();
    drawRoc();
  }

  // Updating ------------------------------------------------------------------

  function render() {
    var c = counts();
    var threshold = fixed(step / BINS, 2);
    thresholdInput.value = String(step);
    thresholdInput.setAttribute(
      "aria-valuetext",
      threshold + ": " + c.caught + " of " + N + " caught, " + plural(c.falseAlarms, "false alarm")
    );
    thresholdValue.textContent = threshold;
    out.auroc.textContent = fixed(data.auroc, 3);
    out.caught.textContent = c.caught + " of " + N;
    out.missed.textContent = c.missed + " of " + N;
    out.alarms.textContent = c.falseAlarms + " of " + N;
    out.passes.textContent = c.correctPasses + " of " + N;
    out.sens.textContent = percent(c.caught, N);
    out.spec.textContent = percent(c.correctPasses, N);
    histCanvas.setAttribute(
      "aria-label",
      "Dot histogram of 200 simulated scores from 0 to 1. Positives are circles above the axis, negatives are squares below it. " +
        "With the threshold at " + threshold + ", " + c.caught + " of " + N + " positives are caught and " +
        c.falseAlarms + " of " + N + " negatives are false alarms."
    );
    rocCanvas.setAttribute(
      "aria-label",
      "ROC curve for these scores, with area " + fixed(data.auroc, 3) + " under it. The current threshold sits at " +
        percent(c.caught, N) + " caught and " + percent(c.falseAlarms, N) + " false alarms."
    );
    draw();
  }

  function setStep(next) {
    if (next !== next) return; // not a number: keep the current threshold
    next = Math.min(BINS, Math.max(0, Math.round(next)));
    if (next === step) return;
    step = next;
    render();
  }

  // The caption and the pair line are live regions: write to them only when
  // the words change, so a screen reader is not told the same thing twice.
  function say(element, words) {
    if (element.textContent !== words) element.textContent = words;
  }

  function setQuality(index) {
    quality = index;
    data = build(quality);
    tally = { pairs: 0, correct: 0 };
    lastPair = null;
    qualityButtons.forEach(function (button, n) {
      button.setAttribute("aria-pressed", String(n === quality));
    });
    say(caption, describeQuality());
    say(pairLine, describePair(0, 0));
    render();
  }

  function pick(count) {
    var right = 0;
    for (var n = 0; n < count; n++) if (drawPair()) right++;
    say(pairLine, describePair(count, right));
    draw();
  }

  // Controls ------------------------------------------------------------------

  qualityButtons.forEach(function (button, index) {
    button.addEventListener("click", function () {
      setQuality(index);
    });
  });

  thresholdInput.addEventListener("input", function () {
    setStep(Number(thresholdInput.value));
  });

  function stepAt(event) {
    var rect = histCanvas.getBoundingClientRect();
    if (!rect.width) return step;
    var x = ((event.clientX - rect.left) / rect.width) * HW;
    return ((x - HPAD) / (HW - 2 * HPAD)) * BINS;
  }

  histCanvas.addEventListener("pointerdown", function (event) {
    if (event.button) return;
    dragging = true;
    try {
      histCanvas.setPointerCapture(event.pointerId);
    } catch (error) {
      // No capture (an old browser, or a pointer that is already gone): the
      // drag still works while the pointer stays over the canvas.
    }
    setStep(stepAt(event));
    event.preventDefault();
  });

  histCanvas.addEventListener("pointermove", function (event) {
    // A mouse that comes back with no button held let go somewhere else.
    if (dragging && event.pointerType === "mouse" && event.buttons === 0) dragging = false;
    if (dragging) setStep(stepAt(event));
  });

  function endDrag() {
    dragging = false;
  }

  histCanvas.addEventListener("pointerup", endDrag);
  histCanvas.addEventListener("pointercancel", endDrag);
  histCanvas.addEventListener("lostpointercapture", endDrag);

  root.querySelector("[data-screen-pick]").addEventListener("click", function () {
    pick(1);
  });

  root.querySelector("[data-screen-pick-many]").addEventListener("click", function () {
    pick(100);
  });

  // Labels are sized in CSS pixels, so repaint when the canvases change size.
  if ("ResizeObserver" in window) {
    var watcher = new ResizeObserver(draw);
    watcher.observe(histCanvas);
    watcher.observe(rocCanvas);
  } else {
    window.addEventListener("resize", draw);
  }

  setQuality(0);

  window.screenTest = {
    qualities: QUALITIES.slice(),
    // set({ quality: 0.97 | 0.85 | 0.7 | 0.5, threshold: 0..1 }). The threshold
    // snaps to the nearest 0.02. Changing the quality clears the pair tally.
    set: function (next) {
      next = next || {};
      if (next.quality !== undefined) {
        var index = -1;
        for (var q = 0; q < QUALITIES.length; q++) {
          if (Math.abs(QUALITIES[q] - Number(next.quality)) < 1e-9) index = q;
        }
        if (index >= 0) setQuality(index);
      }
      if (next.threshold !== undefined) setStep(Number(next.threshold) * BINS);
      return this.state();
    },
    // Draw n pairs (default 1), one from each group.
    pick: function (n) {
      pick(Math.max(1, Math.floor(n || 1)));
      return this.state();
    },
    // Restart the pair generator from a known seed and clear the tally.
    seed: function (value) {
      pairRand = mulberry(value | 0);
      tally = { pairs: 0, correct: 0 };
      lastPair = null;
      say(pairLine, describePair(0, 0));
      draw();
      return this.state();
    },
    scores: function () {
      return { positives: data.pos.slice(), negatives: data.neg.slice() };
    },
    state: function () {
      var c = counts();
      return {
        quality: data.target,
        auroc: Number(data.auroc.toFixed(4)),
        separation: Number(data.separation.toFixed(4)),
        threshold: step / BINS,
        counts: c,
        sensitivity: c.caught / N,
        specificity: c.correctPasses / N,
        tally: { pairs: tally.pairs, correct: tally.correct },
        lastPair: lastPair
          ? { positive: lastPair.positive, negative: lastPair.negative, correct: lastPair.correct }
          : null,
        rocPoints: data.roc.length,
        catch90: { caught: data.catch90.caught, falseAlarms: data.catch90.falseAlarms, threshold: data.catch90.threshold },
        caption: caption.textContent,
        pair: pairLine.textContent
      };
    }
  };
})();
