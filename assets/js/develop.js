/* "Develop an infrared frame": white balance, a red/blue channel swap and a
   grade, applied to a raw frame in the browser, with a divider to compare.
   Markup in _includes/develop-test.html. */
(function () {
  "use strict";

  var root = document.querySelector("[data-develop]");
  if (!root) return;

  var canvas = root.querySelector("[data-develop-canvas]");
  var stage = root.querySelector("[data-develop-stage]");
  var ctx = canvas.getContext("2d", { willReadFrequently: true });
  var splitInput = root.querySelector("[data-develop-split]");
  var gradeInput = root.querySelector("[data-develop-grade]");
  var swapButton = root.querySelector("[data-develop-swap]");
  var mineButton = root.querySelector("[data-develop-mine]");
  var caption = root.querySelector("[data-develop-caption]");
  var tagRaw = root.querySelector("[data-develop-tag-raw]");
  var tagOut = root.querySelector("[data-develop-tag-out]");
  var wbButtons = Array.prototype.slice.call(root.querySelectorAll("[data-develop-wb]"));

  var W = canvas.width;
  var H = canvas.height;

  // Named places to white balance on, as fractions of the frame.
  var SPOTS = {
    sidewalk: [0.57, 0.9],
    grass: [0.19, 0.8],
    sky: [0.06, 0.1]
  };

  var state = { wb: null, wbName: "off", swap: false, grade: 0, split: 0.5, mine: false };
  var raw = null; // ImageData of the raw frame
  var out = null; // ImageData after the edits
  var rawCanvas = document.createElement("canvas");
  var outCanvas = document.createElement("canvas");
  var mineImage = null;
  var ready = false;

  rawCanvas.width = outCanvas.width = W;
  rawCanvas.height = outCanvas.height = H;

  function patchMean(fx, fy) {
    var cx = Math.round(fx * (W - 1));
    var cy = Math.round(fy * (H - 1));
    var r = 0, g = 0, b = 0, n = 0;
    for (var y = Math.max(0, cy - 8); y <= Math.min(H - 1, cy + 8); y++) {
      for (var x = Math.max(0, cx - 8); x <= Math.min(W - 1, cx + 8); x++) {
        var i = (y * W + x) * 4;
        r += raw.data[i];
        g += raw.data[i + 1];
        b += raw.data[i + 2];
        n++;
      }
    }
    return [r / n, g / n, b / n];
  }

  function develop() {
    var src = raw.data;
    var dst = out.data;
    var gr = 1, gg = 1, gb = 1;
    if (state.wb) {
      var m = patchMean(state.wb[0], state.wb[1]);
      var gray = (m[0] + m[1] + m[2]) / 3;
      gr = gray / Math.max(1, m[0]);
      gg = gray / Math.max(1, m[1]);
      gb = gray / Math.max(1, m[2]);
    }
    var k = state.grade;
    var sat = 1 + k;
    var con = 1 + 0.4 * k;
    for (var i = 0; i < src.length; i += 4) {
      var r = src[i] * gr;
      var g = src[i + 1] * gg;
      var b = src[i + 2] * gb;
      if (state.swap) {
        var t = r;
        r = b;
        b = t;
      }
      if (k > 0) {
        var lum = 0.299 * r + 0.587 * g + 0.114 * b;
        r = (lum + (r - lum) * sat - 128) * con + 128;
        g = (lum + (g - lum) * sat - 128) * con + 128;
        b = (lum + (b - lum) * sat - 128) * con + 128;
      }
      dst[i] = r;
      dst[i + 1] = g;
      dst[i + 2] = b;
      dst[i + 3] = 255;
    }
    outCanvas.getContext("2d").putImageData(out, 0, 0);
  }

  function draw() {
    if (!ready) return;
    ctx.clearRect(0, 0, W, H);
    if (state.mine && mineImage) {
      // Cover the canvas at the image's own shape, so it is not stretched.
      var iw = mineImage.naturalWidth;
      var ih = mineImage.naturalHeight;
      var scale = Math.max(W / iw, H / ih);
      ctx.drawImage(mineImage, (iw - W / scale) / 2, (ih - H / scale) / 2, W / scale, H / scale, 0, 0, W, H);
      return;
    }
    var x = Math.round(state.split * W);
    ctx.drawImage(outCanvas, 0, 0);
    if (x > 0) ctx.drawImage(rawCanvas, 0, 0, x, H, 0, 0, x, H);
    ctx.fillStyle = "rgba(255, 255, 255, 0.9)";
    ctx.fillRect(x - 1, 0, 2, H);
    if (state.wb) {
      ctx.beginPath();
      ctx.arc(state.wb[0] * W, state.wb[1] * H, 11, 0, Math.PI * 2);
      ctx.lineWidth = 2;
      ctx.strokeStyle = "rgba(255, 255, 255, 0.95)";
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(state.wb[0] * W, state.wb[1] * H, 13, 0, Math.PI * 2);
      ctx.lineWidth = 1;
      ctx.strokeStyle = "rgba(0, 0, 0, 0.7)";
      ctx.stroke();
    }
  }

  function describe() {
    if (state.mine) return "My finished edit, from another frame of the same scene.";
    var done = (state.wb ? 1 : 0) + (state.swap ? 1 : 0) + (state.grade > 0.05 ? 1 : 0);
    if (done === 0) return "You can also click anything in the photo to white balance on it.";
    if (state.wb && !state.swap) {
      return "White balance pulls the pink cast off. Whatever you picked is now gray, and everything else shifts with it.";
    }
    if (state.swap && !state.wb) {
      return "Swapping red and blue flips warm and cool: watch the sign. It works much better after a white balance.";
    }
    if (done === 2) {
      return "Balanced and swapped: the trees, the sky, and the sign now sit in different colors. Push the grade to pull them apart.";
    }
    return "That is the whole recipe. Try a different white balance point: the grass and the sky give very different pictures.";
  }

  function sync() {
    wbButtons.forEach(function (button) {
      button.setAttribute("aria-pressed", String(button.getAttribute("data-develop-wb") === state.wbName));
    });
    swapButton.setAttribute("aria-pressed", String(state.swap));
    mineButton.setAttribute("aria-pressed", String(state.mine));
    gradeInput.value = String(Math.round(state.grade * 100));
    splitInput.value = String(Math.round(state.split * 100));
    splitInput.disabled = state.mine;
    tagRaw.hidden = state.mine || state.split < 0.12;
    tagOut.hidden = !state.mine && state.split > 0.88;
    tagOut.textContent = state.mine ? "Mine" : "Yours";
    caption.textContent = describe();
  }

  function update(redevelop) {
    if (!ready) return;
    if (redevelop) develop();
    sync();
    draw();
  }

  function setWb(name, point) {
    state.wbName = name;
    state.wb = point;
    state.mine = false;
    update(true);
  }

  wbButtons.forEach(function (button) {
    button.addEventListener("click", function () {
      var name = button.getAttribute("data-develop-wb");
      setWb(name, name === "off" ? null : SPOTS[name]);
    });
  });

  swapButton.addEventListener("click", function () {
    state.swap = !state.swap;
    state.mine = false;
    update(true);
  });

  gradeInput.addEventListener("input", function () {
    state.grade = Number(gradeInput.value) / 100;
    state.mine = false;
    update(true);
  });

  splitInput.addEventListener("input", function () {
    state.split = Number(splitInput.value) / 100;
    update(false);
  });

  mineButton.addEventListener("click", function () {
    state.mine = !state.mine;
    update(false);
  });

  root.querySelector("[data-develop-auto]").addEventListener("click", function () {
    state.wbName = "sky";
    state.wb = SPOTS.sky;
    state.swap = true;
    state.grade = 0.6;
    state.mine = false;
    if (state.split > 0.6) state.split = 0.5;
    update(true);
  });

  root.querySelector("[data-develop-reset]").addEventListener("click", function () {
    state.wbName = "off";
    state.wb = null;
    state.swap = false;
    state.grade = 0;
    state.split = 0.5;
    state.mine = false;
    update(true);
  });

  // Click or tap the photo to white balance on that spot; drag near the
  // divider to move it.
  var dragging = false;
  var dragged = false; // the press began on the divider, so its click is not a pick

  function toFrame(event) {
    var rect = stage.getBoundingClientRect();
    return [
      Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width)),
      Math.min(1, Math.max(0, (event.clientY - rect.top) / rect.height))
    ];
  }

  stage.addEventListener("pointerdown", function (event) {
    if (!ready || state.mine || event.button !== 0) return;
    dragged = false;
    if (Math.abs(toFrame(event)[0] - state.split) < 0.04) {
      dragging = true;
      dragged = true;
      stage.setPointerCapture(event.pointerId);
      event.preventDefault();
    }
  });

  // The pick waits for the click, which a touch scroll never sends.
  stage.addEventListener("click", function (event) {
    if (!ready || state.mine) return;
    if (dragged) {
      dragged = false;
      return;
    }
    setWb("custom", toFrame(event));
  });

  stage.addEventListener("pointermove", function (event) {
    if (!dragging) return;
    state.split = toFrame(event)[0];
    update(false);
  });

  function endDrag() {
    dragging = false;
  }

  stage.addEventListener("pointerup", endDrag);
  stage.addEventListener("pointercancel", endDrag);

  function load(src, done) {
    var image = new Image();
    image.decoding = "async";
    image.onload = function () {
      done(image);
    };
    image.src = src;
  }

  load(root.getAttribute("data-develop-raw"), function (image) {
    var rctx = rawCanvas.getContext("2d", { willReadFrequently: true });
    rctx.drawImage(image, 0, 0, W, H);
    raw = rctx.getImageData(0, 0, W, H);
    out = new ImageData(W, H);
    ready = true;
    update(true);
  });

  load(root.getAttribute("data-develop-mine"), function (image) {
    mineImage = image;
    if (state.mine) update(false);
  });

  window.developTest = {
    state: function () {
      return {
        ready: ready,
        wb: state.wbName,
        swap: state.swap,
        grade: state.grade,
        split: state.split,
        mine: state.mine
      };
    },
    set: function (next) {
      if (next.wb !== undefined) {
        state.wbName = next.wb;
        state.wb = next.wb === "off" ? null : SPOTS[next.wb] || next.point || null;
      }
      if (next.swap !== undefined) state.swap = !!next.swap;
      if (next.grade !== undefined) state.grade = next.grade;
      if (next.split !== undefined) state.split = next.split;
      if (next.mine !== undefined) state.mine = !!next.mine;
      update(true);
    },
    mean: function (fx, fy) {
      var i = (Math.round(fy * (H - 1)) * W + Math.round(fx * (W - 1))) * 4;
      return [out.data[i], out.data[i + 1], out.data[i + 2]];
    }
  };
})();
