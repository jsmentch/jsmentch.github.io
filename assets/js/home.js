/*
 * Home page: the two small moving previews on the "Play" cards.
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
