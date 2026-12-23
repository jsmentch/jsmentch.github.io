/*
 * Home page: the small moving previews on the "Play" cards.
 * Each one runs only while it is on screen.
 */
(function () {
  "use strict";

  var reduceMotion = false;
  try {
    reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  } catch (e) {}

  function whileVisible(el, frame) {
    var raf = 0;
    var on = false;
    function loop(now) {
      raf = 0;
      frame(now / 1000);
      if (on && !reduceMotion) raf = window.requestAnimationFrame(loop);
    }
    function wake() {
      if (!raf) raf = window.requestAnimationFrame(loop);
    }
    if ("IntersectionObserver" in window) {
      new IntersectionObserver(function (entries) {
        on = entries[entries.length - 1].isIntersecting;
        if (on) wake();
      }).observe(el);
    } else {
      on = true;
      wake();
    }
    window.addEventListener("resize", wake);
    wake();
  }

  // The flip test in miniature: dots on a sphere with no depth cues.
  var canvas = document.querySelector("[data-mini-sphere]");
  if (canvas && canvas.getContext) {
    var ctx = canvas.getContext("2d");
    var dots = [];
    for (var i = 0; i < 150; i++) {
      var h = Math.random() * 2 - 1;
      dots.push({ h: h, r: Math.sqrt(1 - h * h), lon: Math.random() * Math.PI * 2 });
    }
    whileVisible(canvas, function (t) {
      var dpr = Math.min(window.devicePixelRatio || 1, 2);
      var w = Math.round(canvas.clientWidth * dpr);
      var hgt = Math.round(canvas.clientHeight * dpr);
      if (!w || !hgt) return;
      if (canvas.width !== w || canvas.height !== hgt) {
        canvas.width = w;
        canvas.height = hgt;
      }
      var R = Math.min(w, hgt) * 0.36;
      var d = Math.max(1.1, R * 0.022);
      ctx.clearRect(0, 0, w, hgt);
      ctx.fillStyle = "rgba(244, 240, 232, 0.9)";
      ctx.beginPath();
      for (var n = 0; n < dots.length; n++) {
        var p = dots[n];
        var x = w / 2 + R * p.r * Math.sin(p.lon + t * 1.2);
        var y = hgt / 2 + R * p.h;
        ctx.moveTo(x + d, y);
        ctx.arc(x, y, d, 0, Math.PI * 2);
      }
      ctx.fill();
    });
  }

  // The balance game in miniature: spikes spreading through a small network,
  // with a puff of inhibition now and then.
  var net = document.querySelector("[data-mini-balance]");
  if (net && net.getContext) {
    var nctx = net.getContext("2d");
    var cells = [];
    var COLS = 9;
    var ROWS = 4;
    for (var r = 0; r < ROWS; r++) {
      for (var c = 0; c < COLS; c++) {
        cells.push({
          x: (c + 0.5 + (r % 2 ? 0.25 : -0.25) + (Math.random() - 0.5) * 0.4) / COLS,
          y: (r + 0.5 + (Math.random() - 0.5) * 0.4) / ROWS,
          nb: [],
          rest: 0,
          quiet: 0,
          flash: 0
        });
      }
    }
    cells.forEach(function (a, i) {
      cells.forEach(function (b, j) {
        if (i !== j && Math.hypot((a.x - b.x) * COLS, (a.y - b.y) * ROWS) < 1.5) a.nb.push(j);
      });
    });
    var sparks = [];
    var puff = null;
    var lastT = 0;
    var nextPuff = 3;
    var spark = function (i, t) {
      var n = cells[i];
      if (n.rest > 0 || n.quiet > 0) return;
      n.rest = 0.45;
      n.flash = 1;
      n.nb.forEach(function (j) {
        if (Math.random() < 1.25 / n.nb.length) sparks.push({ to: j, at: t + 0.22 });
      });
    };
    whileVisible(net, function (t) {
      var dt = Math.min(0.05, t - lastT || 0);
      lastT = t;
      var dpr = Math.min(window.devicePixelRatio || 1, 2);
      var w = Math.round(net.clientWidth * dpr);
      var hgt = Math.round(net.clientHeight * dpr);
      if (!w || !hgt) return;
      if (net.width !== w || net.height !== hgt) {
        net.width = w;
        net.height = hgt;
      }
      var i;
      for (i = 0; i < cells.length; i++) {
        cells[i].rest -= dt;
        cells[i].quiet -= dt;
        cells[i].flash *= Math.exp(-dt * 5);
        if (Math.random() < 0.05 * dt) spark(i, t);
      }
      for (i = sparks.length - 1; i >= 0; i--) {
        if (t >= sparks[i].at) {
          spark(sparks[i].to, t);
          sparks.splice(i, 1);
        }
      }
      if (t > nextPuff) {
        // Inhibition lands on the busiest cell.
        var hot = 0;
        for (i = 1; i < cells.length; i++) if (cells[i].flash > cells[hot].flash) hot = i;
        puff = { x: cells[hot].x, y: cells[hot].y, t: t };
        cells.forEach(function (n) {
          if (Math.hypot((n.x - puff.x) * COLS, (n.y - puff.y) * ROWS) < 1.7) n.quiet = 1.1;
        });
        nextPuff = t + 2.5 + Math.random() * 2;
      }
      nctx.clearRect(0, 0, w, hgt);
      var pad = 0.08;
      var X = function (v) {
        return (pad + v * (1 - 2 * pad)) * w;
      };
      var Y = function (v) {
        return (pad + v * (1 - 2 * pad)) * hgt;
      };
      nctx.strokeStyle = "rgba(244, 240, 232, 0.08)";
      nctx.lineWidth = dpr;
      nctx.beginPath();
      cells.forEach(function (a, ai) {
        a.nb.forEach(function (j) {
          if (j > ai) {
            nctx.moveTo(X(a.x), Y(a.y));
            nctx.lineTo(X(cells[j].x), Y(cells[j].y));
          }
        });
      });
      nctx.stroke();
      if (puff && t - puff.t < 1.1) {
        var age = (t - puff.t) / 1.1;
        nctx.beginPath();
        nctx.ellipse(X(puff.x), Y(puff.y), ((1.7 / COLS) * w * (1 - 2 * pad)) * Math.min(1, age * 6), ((1.7 / ROWS) * hgt * (1 - 2 * pad)) * Math.min(1, age * 6), 0, 0, Math.PI * 2);
        nctx.fillStyle = "rgba(143, 180, 217, " + (0.16 * (1 - age)).toFixed(3) + ")";
        nctx.fill();
      }
      var rad = Math.max(2, Math.min(w, hgt) * 0.022);
      cells.forEach(function (n) {
        nctx.beginPath();
        nctx.arc(X(n.x), Y(n.y), rad * (1 + 0.7 * n.flash), 0, Math.PI * 2);
        nctx.fillStyle = n.quiet > 0 ? "rgba(143, 180, 217, 0.8)" : n.flash > 0.05 ? "rgba(255, 226, " + Math.round(160 + 80 * n.flash) + ", 1)" : "rgba(244, 240, 232, 0.4)";
        nctx.fill();
      });
    });
  }

  // The gaze demo in miniature: a sharp window wandering over a blurred scene,
  // or following the pointer while it is over the card.
  var gaze = document.querySelector("[data-mini-gaze]");
  if (gaze) {
    var held = false;
    var card = gaze.closest("a") || gaze;
    card.addEventListener("pointermove", function (e) {
      var box = gaze.getBoundingClientRect();
      var x = (e.clientX - box.left) / box.width;
      var y = (e.clientY - box.top) / box.height;
      held = x >= 0 && x <= 1 && y >= 0 && y <= 1;
      if (!held) return;
      gaze.style.setProperty("--gx", (x * 100).toFixed(1) + "%");
      gaze.style.setProperty("--gy", (y * 100).toFixed(1) + "%");
    });
    card.addEventListener("pointerleave", function () {
      held = false;
    });
    whileVisible(gaze, function (t) {
      if (held) return;
      gaze.style.setProperty("--gx", (50 + 30 * Math.sin(t * 0.7)).toFixed(1) + "%");
      gaze.style.setProperty("--gy", (50 + 26 * Math.sin(t * 1.1 + 1)).toFixed(1) + "%");
    });
  }
})();
