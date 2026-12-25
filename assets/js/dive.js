/*
 * "Fly a light over the seafloor" (markup in _includes/dive-test.html).
 *
 * A light, in-page rebuild of the 2016 p5.js mosaic sonification. The picture
 * is the H1 survey mosaic; a second image of the same area holds the
 * scientists' annotations as one class per pixel. Whatever classes fall under
 * the light set the loudness of one synthesized voice each, so the visitor
 * hears the make-up of the patch they are looking at.
 *
 * The 2016 sketch looped recorded sounds. The voices here are synthesized by
 * default so the page stays small; the mapping idea (low steady tones for
 * coral and substrate, brighter pulses for animals that move) is the same.
 * The original loops, cut to eight bars each, load only if the visitor asks
 * for them.
 */
(function () {
  "use strict";

  var root = document.querySelector("[data-dive]");
  if (!root) return;

  var stage = root.querySelector("[data-dive-stage]");
  var canvas = root.querySelector("[data-dive-canvas]");
  var cover = root.querySelector("[data-dive-cover]");
  var coverText = root.querySelector("[data-dive-cover-text]");
  var startBtn = root.querySelector("[data-dive-start]");
  var endBtn = root.querySelector("[data-dive-end]");
  var soundBtn = root.querySelector("[data-dive-sound]");
  var marksBtn = root.querySelector("[data-dive-marks]");
  var voicesBtn = root.querySelector("[data-dive-voices]");
  var listEl = root.querySelector("[data-dive-list]");
  var foundEl = root.querySelector("[data-dive-found]");
  var surveyedEl = root.querySelector("[data-dive-surveyed]");
  var headline = root.querySelector("[data-dive-headline]");
  var ctx = canvas.getContext("2d");
  if (!ctx) return;

  // Order and colours follow the annotation image's palette index (1-based).
  // kind: "ground" covers areas, "animal" is marked as single points.
  var CLASSES = [
    { id: "urchin", name: "Sea urchin", kind: "animal", color: [80, 150, 255], hz: 1046.5, rate: 5.5 },
    { id: "fish", name: "Fish", kind: "animal", color: [255, 122, 110], hz: 880, rate: 1.6, glide: 1.35 },
    { id: "crab", name: "Crab", kind: "animal", color: [96, 208, 70], hz: 523.3, rate: 4.2, wave: "square" },
    { id: "lophelia_dead", name: "Coral skeleton", kind: "ground", color: [114, 178, 115], hz: 55, partner: 82.4, level: 0.5 },
    { id: "sponge", name: "Sponge", kind: "ground", color: [196, 136, 58], hz: 73.4, wave: "triangle", level: 0.7 },
    { id: "lophelia_live", name: "Live Lophelia coral", kind: "ground", color: [151, 219, 242], hz: 110, partner: 164.8, wave: "triangle", level: 0.6 },
    { id: "anemone", name: "Anemone", kind: "animal", color: [190, 96, 240], hz: 440, rate: 2.1 },
    { id: "seastar", name: "Sea star", kind: "animal", color: [209, 255, 115], hz: 587.3, rate: 1.2 },
    { id: "callogorgia", name: "Callogorgia sea fan", kind: "ground", color: [232, 190, 255], hz: 220, tremolo: 3.2, level: 0.45 },
    { id: "mussel", name: "Mussels", kind: "animal", color: [251, 211, 127], hz: 329.6, rate: 3 },
    { id: "paramuricea", name: "Paramuricea sea fan", kind: "ground", color: [252, 170, 0], hz: 146.8, tremolo: 1.7, level: 0.55 },
    { id: "tubeworms", name: "Tubeworms", kind: "ground", color: [253, 255, 115], hz: 98, wave: "sawtooth", lowpass: 420, level: 0.3 },
    { id: "brittlestar", name: "Brittle star", kind: "animal", color: [254, 70, 197], hz: 659.3, rate: 6.5 }
  ];

  var PHOTO = root.getAttribute("data-dive-photo");
  var MAP = root.getAttribute("data-dive-map");
  var SOUNDS = root.getAttribute("data-dive-sounds");

  // The 2016 recordings: one loop per class, all cut to the same eight bars
  // at 140 bpm so they stay in time, except the coral skeleton drone. Each
  // file has a quarter second of the loop repeated at both ends, so the loop
  // points sit inside audio that is already periodic. `gain` evens out how
  // loud the stems were recorded.
  var BARS = (8 * 4 * 60) / 140;
  var RECORDED = {
    urchin: { file: "urchin", gain: 0.9 },
    fish: { file: "fish", gain: 1.4 },
    crab: { file: "crab", gain: 2.5 },
    lophelia_dead: { file: "lophelia_dead", gain: 0.32, loop: 11.6223 },
    sponge: { file: "sponge", gain: 1.5 },
    lophelia_live: { file: "lophelia_live", gain: 0.44 },
    anemone: { file: "anemone", gain: 1.5 },
    callogorgia: { file: "callogorgia", gain: 0.31 },
    mussel: { file: "mussels", gain: 0.85 },
    paramuricea: { file: "paramuricea", gain: 0.34 },
    tubeworms: { file: "tubeworm", gain: 0.5 },
    brittlestar: { file: "brittlestar", gain: 1 }
  };
  var RADIUS = 0.12; // light radius as a share of the picture's width
  var FOLLOW = 7; // how quickly the light catches the pointer, per second
  var GROUND_FULL = 0.3; // share of the light a substrate must fill to be at full level
  var ANIMAL_FULL = 0.0035; // same for point-marked animals: a few dots
  var OWN_FULL = 0.6; // or this share of everything marked as that class, if that is less
  var FOUND_AT = 0.12;

  var photo = new Image();
  var mapImg = new Image();
  var GW = 0;
  var GH = 0;
  var grid = null; // class index per cell, 0 = nothing marked
  var inside = null; // 1 where the mosaic has picture
  var insideTotal = 0;
  var classTotal = new Float32Array(CLASSES.length);
  var seen = null;
  var seenCount = 0;
  var marksLayer = null; // annotation colours, grid sized
  var trail = document.createElement("canvas"); // where the light has been
  var scratch = document.createElement("canvas");
  var tctx = trail.getContext("2d");
  var sctx = scratch.getContext("2d");

  var ready = false;
  var diving = false;
  var showMarks = false;
  var soundOn = true;
  var light = { x: 0.5, y: 0.45 };
  var target = { x: 0.5, y: 0.45 };
  var levels = CLASSES.map(function () { return 0; });
  var found = CLASSES.map(function () { return false; });
  var present = CLASSES.map(function () { return false; });
  var rows = [];
  var raf = 0;
  var last = 0;
  var W = 0;
  var H = 0;

  // ---- Loading ----

  function load(img, src) {
    return new Promise(function (resolve, reject) {
      img.onload = resolve;
      img.onerror = reject;
      img.src = src;
    });
  }

  function readMap() {
    GW = mapImg.naturalWidth;
    GH = mapImg.naturalHeight;
    var c = document.createElement("canvas");
    c.width = GW;
    c.height = GH;
    var g = c.getContext("2d", { willReadFrequently: true });
    g.imageSmoothingEnabled = false;
    g.drawImage(mapImg, 0, 0);
    var px = g.getImageData(0, 0, GW, GH).data;
    grid = new Uint8Array(GW * GH);
    // The map stores each class in the colour the 2016 annotation used; match on
    // the red channel as that sketch did, with the others as a check.
    var RAW = [
      [1, 92, 230], [2, 0, 0], [56, 168, 0], [114, 178, 115], [115, 76, 0], [151, 219, 242], [169, 0, 230],
      [209, 255, 115], [232, 190, 255], [251, 211, 127], [252, 170, 0], [253, 255, 115], [254, 0, 197]
    ];
    for (var i = 0; i < grid.length; i++) {
      var r = px[i * 4];
      var gr = px[i * 4 + 1];
      var b = px[i * 4 + 2];
      if (r === 0 && gr === 0 && b === 0) continue;
      for (var k = 0; k < RAW.length; k++) {
        if (r === RAW[k][0] && gr === RAW[k][1] && b === RAW[k][2]) {
          grid[i] = k + 1;
          present[k] = true;
          classTotal[k]++;
          break;
        }
      }
    }

    // Where the photograph has picture at all (the mosaic is an irregular patch on black).
    g.clearRect(0, 0, GW, GH);
    g.imageSmoothingEnabled = true;
    g.drawImage(photo, 0, 0, GW, GH);
    var ph = g.getImageData(0, 0, GW, GH).data;
    inside = new Uint8Array(GW * GH);
    insideTotal = 0;
    for (var j = 0; j < inside.length; j++) {
      if (ph[j * 4] + ph[j * 4 + 1] + ph[j * 4 + 2] > 60 || grid[j]) {
        inside[j] = 1;
        insideTotal++;
      }
    }
    seen = new Uint8Array(GW * GH);

    marksLayer = document.createElement("canvas");
    marksLayer.width = GW;
    marksLayer.height = GH;
    var mg = marksLayer.getContext("2d");
    var out = mg.createImageData(GW, GH);
    for (var m = 0; m < grid.length; m++) {
      if (!grid[m]) continue;
      var col = CLASSES[grid[m] - 1].color;
      out.data[m * 4] = col[0];
      out.data[m * 4 + 1] = col[1];
      out.data[m * 4 + 2] = col[2];
      out.data[m * 4 + 3] = 255;
    }
    mg.putImageData(out, 0, 0);
  }

  // ---- The list beside the picture ----

  function buildList() {
    listEl.textContent = "";
    rows = [];
    CLASSES.forEach(function (c, i) {
      if (!present[i]) {
        rows.push(null);
        return;
      }
      var li = document.createElement("li");
      var sw = document.createElement("span");
      sw.className = "dive-swatch";
      sw.style.background = "rgb(" + c.color.join(",") + ")";
      var name = document.createElement("span");
      name.className = "dive-name";
      name.textContent = c.name;
      var bar = document.createElement("span");
      bar.className = "dive-bar";
      var fill = document.createElement("i");
      bar.appendChild(fill);
      li.appendChild(sw);
      li.appendChild(name);
      li.appendChild(bar);
      listEl.appendChild(li);
      rows.push({ li: li, fill: fill, shown: -1 });
    });
  }

  function total() {
    var n = 0;
    for (var i = 0; i < present.length; i++) if (present[i]) n++;
    return n;
  }

  function foundCount() {
    var n = 0;
    for (var i = 0; i < found.length; i++) if (found[i]) n++;
    return n;
  }

  function surveyed() {
    return insideTotal ? seenCount / insideTotal : 0;
  }

  function updatePanel() {
    for (var i = 0; i < rows.length; i++) {
      var row = rows[i];
      if (!row) continue;
      var v = Math.round(levels[i] * 20) / 20;
      if (v !== row.shown) {
        row.fill.style.transform = "scaleX(" + v + ")";
        row.shown = v;
      }
      if (found[i] && !row.li.classList.contains("is-found")) row.li.classList.add("is-found");
    }
    foundEl.textContent = foundCount() + " of " + total();
    surveyedEl.textContent = Math.round(surveyed() * 100) + "%";
  }

  // ---- What is under the light ----

  function sample() {
    var r = RADIUS * GW;
    var cx = light.x * GW;
    var cy = light.y * GH;
    var x0 = Math.max(0, Math.floor(cx - r));
    var x1 = Math.min(GW - 1, Math.ceil(cx + r));
    var y0 = Math.max(0, Math.floor(cy - r));
    var y1 = Math.min(GH - 1, Math.ceil(cy + r));
    var counts = new Float32Array(CLASSES.length);
    var area = 0;
    var r2 = r * r;
    for (var y = y0; y <= y1; y++) {
      for (var x = x0; x <= x1; x++) {
        var dx = x - cx;
        var dy = y - cy;
        var d2 = dx * dx + dy * dy;
        if (d2 > r2) continue;
        area++;
        var i = y * GW + x;
        if (d2 < r2 * 0.6 && inside[i] && !seen[i]) {
          seen[i] = 1;
          seenCount++;
        }
        if (grid[i]) counts[grid[i] - 1]++;
      }
    }
    for (var k = 0; k < CLASSES.length; k++) {
      // Rare classes could never fill the light, so they are also judged
      // against how much of that class exists on the mound at all.
      var full = Math.min((CLASSES[k].kind === "ground" ? GROUND_FULL : ANIMAL_FULL) * area, OWN_FULL * classTotal[k]);
      var v = area && full ? Math.min(1, counts[k] / full) : 0;
      levels[k] = v;
      if (v >= FOUND_AT) found[k] = true;
    }
  }

  // ---- Drawing ----

  function resize() {
    var rect = stage.getBoundingClientRect();
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var w = Math.max(1, Math.round(rect.width * dpr));
    var h = Math.max(1, Math.round(rect.height * dpr));
    if (w === W && h === H) return;
    // Keep the trail when the size changes.
    var old = null;
    if (trail.width && trail.height) {
      old = document.createElement("canvas");
      old.width = trail.width;
      old.height = trail.height;
      old.getContext("2d").drawImage(trail, 0, 0);
    }
    W = canvas.width = w;
    H = canvas.height = h;
    scratch.width = w;
    scratch.height = h;
    trail.width = Math.max(1, Math.round(w / 2));
    trail.height = Math.max(1, Math.round(h / 2));
    if (old) tctx.drawImage(old, 0, 0, trail.width, trail.height);
  }

  function spot(g, x, y, r, strength) {
    var grad = g.createRadialGradient(x, y, r * 0.25, x, y, r);
    grad.addColorStop(0, "rgba(255,255,255," + strength + ")");
    grad.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = grad;
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fill();
  }

  function draw() {
    if (!ready) return;
    resize();
    var x = light.x * W;
    var y = light.y * H;
    var r = RADIUS * W;

    ctx.globalCompositeOperation = "source-over";
    ctx.globalAlpha = 1;
    ctx.fillStyle = "#000";
    ctx.fillRect(0, 0, W, H);

    // The whole mound, barely visible, as it would be beyond the lights.
    ctx.globalAlpha = diving || seenCount ? 0.09 : 0.5;
    ctx.drawImage(photo, 0, 0, W, H);

    // Where the light has already been stays a little brighter.
    if (seenCount) {
      sctx.globalCompositeOperation = "source-over";
      sctx.clearRect(0, 0, W, H);
      sctx.drawImage(trail, 0, 0, W, H);
      sctx.globalCompositeOperation = "source-in";
      sctx.drawImage(photo, 0, 0, W, H);
      ctx.globalAlpha = 0.34;
      ctx.drawImage(scratch, 0, 0);
    }

    if (diving) {
      // The lit patch.
      sctx.globalCompositeOperation = "source-over";
      sctx.clearRect(0, 0, W, H);
      spot(sctx, x, y, r, 1);
      sctx.globalCompositeOperation = "source-in";
      sctx.drawImage(photo, 0, 0, W, H);
      ctx.globalAlpha = 1;
      ctx.drawImage(scratch, 0, 0);

      if (showMarks) {
        sctx.globalCompositeOperation = "source-over";
        sctx.clearRect(0, 0, W, H);
        spot(sctx, x, y, r, 1);
        sctx.globalCompositeOperation = "source-in";
        sctx.imageSmoothingEnabled = false;
        sctx.drawImage(marksLayer, 0, 0, W, H);
        sctx.imageSmoothingEnabled = true;
        ctx.globalAlpha = 0.5;
        ctx.drawImage(scratch, 0, 0);
      }

      ctx.globalAlpha = 0.5;
      ctx.strokeStyle = "rgba(255,255,255,0.5)";
      ctx.lineWidth = Math.max(1, W / 500);
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  function leaveTrail() {
    var s = trail.width / W;
    tctx.globalCompositeOperation = "lighter";
    spot(tctx, light.x * W * s, light.y * H * s, RADIUS * W * s * 0.95, 0.12);
  }

  // ---- Sound ----

  var AC = window.AudioContext || window.webkitAudioContext;
  var audio = null;
  var master = null;
  var voices = [];
  var nextBlip = CLASSES.map(function () { return 0; });
  var recorded = null; // per class: { gain } once the 2016 loops are playing
  var recordedState = "off"; // "off" | "loading" | "on" | "failed"

  function buildAudio() {
    if (audio || !AC) return;
    // Let the sound play on an iPhone whose ring switch is on silent.
    try {
      if (navigator.audioSession) navigator.audioSession.type = "playback";
    } catch (e) {}
    audio = new AC();
    master = audio.createGain();
    master.gain.value = 0;
    var comp = audio.createDynamicsCompressor();
    master.connect(comp);
    comp.connect(audio.destination);

    // Water: quiet low noise under everything.
    var len = audio.sampleRate * 2;
    var buf = audio.createBuffer(1, len, audio.sampleRate);
    var data = buf.getChannelData(0);
    var b = 0;
    for (var i = 0; i < len; i++) {
      b = 0.985 * b + 0.015 * (Math.random() * 2 - 1);
      data[i] = b * 6;
    }
    var noise = audio.createBufferSource();
    noise.buffer = buf;
    noise.loop = true;
    var ng = audio.createGain();
    ng.gain.value = 0.05;
    noise.connect(ng);
    ng.connect(master);
    noise.start();

    CLASSES.forEach(function (c, i) {
      var gain = audio.createGain();
      gain.gain.value = 0;
      gain.connect(master);
      voices[i] = { gain: gain };
      if (c.kind !== "ground") return;
      var into = gain;
      if (c.lowpass) {
        var lp = audio.createBiquadFilter();
        lp.type = "lowpass";
        lp.frequency.value = c.lowpass;
        lp.connect(gain);
        into = lp;
      }
      if (c.tremolo) {
        var trem = audio.createGain();
        trem.gain.value = 0.7;
        var lfo = audio.createOscillator();
        lfo.frequency.value = c.tremolo;
        var depth = audio.createGain();
        depth.gain.value = 0.3;
        lfo.connect(depth);
        depth.connect(trem.gain);
        lfo.start();
        trem.connect(into);
        into = trem;
      }
      [c.hz, c.partner, c.hz * 1.004].forEach(function (hz, n) {
        if (!hz) return;
        var o = audio.createOscillator();
        o.type = c.wave || "sine";
        o.frequency.value = hz;
        var og = audio.createGain();
        og.gain.value = n === 0 ? 0.5 : 0.28;
        o.connect(og);
        og.connect(into);
        o.start();
      });
    });
  }

  function blip(i, level, when) {
    var c = CLASSES[i];
    var o = audio.createOscillator();
    o.type = c.wave || "sine";
    o.frequency.setValueAtTime(c.hz, when);
    if (c.glide) o.frequency.exponentialRampToValueAtTime(c.hz * c.glide, when + 0.25);
    var g = audio.createGain();
    var peak = (c.wave === "square" ? 0.05 : 0.14) * (0.35 + 0.65 * level);
    var length = c.glide ? 0.32 : 0.16;
    g.gain.setValueAtTime(0.0001, when);
    g.gain.exponentialRampToValueAtTime(peak, when + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, when + length);
    o.connect(g);
    g.connect(master);
    o.start(when);
    o.stop(when + length + 0.02);
  }

  function decode(buffer) {
    return new Promise(function (resolve, reject) {
      var p = audio.decodeAudioData(buffer, resolve, reject);
      if (p && p.then) p.then(resolve, reject);
    });
  }

  function loadRecorded() {
    if (recordedState === "loading" || recordedState === "on") return Promise.resolve();
    buildAudio();
    if (!audio || !SOUNDS || !window.fetch) {
      recordedState = "failed";
      return Promise.resolve();
    }
    recordedState = "loading";
    syncVoicesButton();
    var jobs = CLASSES.map(function (c) {
      var spec = RECORDED[c.id];
      if (!spec) return Promise.resolve(null);
      return fetch(SOUNDS + spec.file + ".m4a")
        .then(function (response) {
          if (!response.ok) throw new Error("missing");
          return response.arrayBuffer();
        })
        .then(decode);
    });
    return Promise.all(jobs).then(
      function (buffers) {
        var when = audio.currentTime + 0.1;
        recorded = buffers.map(function (buffer, i) {
          if (!buffer) return null;
          var spec = RECORDED[CLASSES[i].id];
          var source = audio.createBufferSource();
          var gain = audio.createGain();
          source.buffer = buffer;
          source.loop = true;
          source.loopStart = 0.3;
          source.loopEnd = 0.3 + (spec.loop || BARS);
          gain.gain.value = 0;
          source.connect(gain);
          gain.connect(master);
          source.start(when, 0.3);
          return { gain: gain, weight: spec.gain };
        });
        recordedState = "on";
        syncVoicesButton();
        updateSound();
      },
      function () {
        recordedState = "failed";
        syncVoicesButton();
      }
    );
  }

  function syncVoicesButton() {
    if (!voicesBtn) return;
    voicesBtn.setAttribute("aria-pressed", recordedState === "on" ? "true" : "false");
    // Not `disabled`: that would drop keyboard focus while the files load.
    if (recordedState === "loading") voicesBtn.setAttribute("aria-disabled", "true");
    else voicesBtn.removeAttribute("aria-disabled");
    voicesBtn.textContent =
      recordedState === "loading"
        ? "Loading the recordings"
        : recordedState === "on"
          ? "2016 recordings on"
          : recordedState === "failed"
            ? "Recordings unavailable here"
            : "Use my 2016 recordings";
  }

  function updateSound() {
    if (!audio) return;
    var now = audio.currentTime;
    var on = diving && soundOn && !document.hidden;
    var useRecorded = recordedState === "on" && recorded;
    master.gain.setTargetAtTime(on ? 0.8 : 0, now, 0.15);
    for (var i = 0; i < CLASSES.length; i++) {
      var c = CLASSES[i];
      if (recorded && recorded[i]) {
        recorded[i].gain.gain.setTargetAtTime(useRecorded ? levels[i] * recorded[i].weight * 0.55 : 0, now, 0.25);
      }
      if (useRecorded && recorded[i]) {
        voices[i].gain.gain.setTargetAtTime(0, now, 0.25);
        continue;
      }
      if (c.kind === "ground") {
        voices[i].gain.gain.setTargetAtTime(levels[i] * (c.level || 0.5) * 0.3, now, 0.25);
      } else if (on && levels[i] > 0.02 && now >= nextBlip[i]) {
        blip(i, levels[i], now + 0.01);
        nextBlip[i] = now + (1 / c.rate) * (0.7 + Math.random() * 0.6);
      }
    }
  }

  // ---- Running ----

  function step(dt) {
    var k = 1 - Math.exp(-FOLLOW * dt);
    light.x += (target.x - light.x) * k;
    light.y += (target.y - light.y) * k;
    sample();
    leaveTrail();
  }

  function frame(t) {
    raf = 0;
    if (!diving) return;
    var dt = Math.min(0.05, (t - last) / 1000 || 0.016);
    last = t;
    step(dt);
    updateSound();
    draw();
    updatePanel();
    raf = window.requestAnimationFrame(frame);
  }

  function summary() {
    var missed = [];
    for (var i = 0; i < CLASSES.length; i++) if (present[i] && !found[i]) missed.push(CLASSES[i].name.toLowerCase());
    var s = "You surveyed " + Math.round(surveyed() * 100) + "% of the mound and found " + foundCount() + " of the " + total() + " things marked on it.";
    if (!missed.length) return s + " That is everything the annotators recorded here.";
    if (missed.length <= 3) return s + " Still out there: " + missed.join(", ") + ".";
    return s + " The animals marked only once or twice are the hard ones.";
  }

  function start() {
    if (!ready || diving) return;
    diving = true;
    stage.classList.add("is-diving");
    cover.hidden = true;
    endBtn.hidden = false;
    headline.textContent = "";
    if (soundOn) {
      buildAudio();
      if (audio && audio.state === "suspended") audio.resume();
    }
    resize();
    last = window.performance.now();
    if (!raf) raf = window.requestAnimationFrame(frame);
    // The canvas takes the arrow keys, and is a tab stop only during a dive.
    canvas.tabIndex = 0;
    canvas.focus({ preventScroll: true });
  }

  function stop() {
    if (!diving) return;
    var hadFocus = stage.contains(document.activeElement);
    diving = false;
    stage.classList.remove("is-diving");
    endBtn.hidden = true;
    cover.hidden = false;
    canvas.tabIndex = -1;
    // "Surface" is hidden and the canvas no longer takes keys, so focus goes to the button that is showing.
    if (hadFocus) startBtn.focus({ preventScroll: true });
    coverText.textContent = "Back at the surface.";
    startBtn.textContent = "Keep exploring";
    headline.textContent = summary();
    updateSound();
    draw();
    updatePanel();
  }

  function point(e) {
    var rect = stage.getBoundingClientRect();
    target.x = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
    target.y = Math.min(1, Math.max(0, (e.clientY - rect.top) / rect.height));
  }

  stage.addEventListener("pointermove", function (e) {
    if (diving) point(e);
  });
  stage.addEventListener("pointerdown", function (e) {
    if (diving) point(e);
  });
  stage.addEventListener("keydown", function (e) {
    if (!diving) return;
    var d = 0.04;
    if (e.key === "ArrowLeft") target.x = Math.max(0, target.x - d);
    else if (e.key === "ArrowRight") target.x = Math.min(1, target.x + d);
    else if (e.key === "ArrowUp") target.y = Math.max(0, target.y - d);
    else if (e.key === "ArrowDown") target.y = Math.min(1, target.y + d);
    else if (e.key === "Escape") stop();
    else return;
    e.preventDefault();
  });

  startBtn.addEventListener("click", start);
  startBtn.addEventListener("keydown", function (e) {
    // An Enter still held from "Surface" lands here, and must not start the next dive.
    if (e.repeat && e.key === "Enter") e.preventDefault();
  });
  endBtn.addEventListener("click", stop);
  soundBtn.addEventListener("click", function () {
    soundOn = !soundOn;
    soundBtn.setAttribute("aria-pressed", soundOn ? "true" : "false");
    soundBtn.textContent = soundOn ? "Sound on" : "Sound off";
    if (soundOn && diving) {
      buildAudio();
      if (audio && audio.state === "suspended") audio.resume();
    }
    updateSound();
  });
  if (voicesBtn) {
    voicesBtn.addEventListener("click", function () {
      if (recordedState === "loading") return;
      if (recordedState === "on") {
        recordedState = "off";
        syncVoicesButton();
        updateSound();
        return;
      }
      if (recorded) {
        recordedState = "on";
        syncVoicesButton();
        updateSound();
        return;
      }
      if (audio && audio.state === "suspended") audio.resume();
      loadRecorded();
    });
  }

  marksBtn.addEventListener("click", function () {
    showMarks = !showMarks;
    marksBtn.setAttribute("aria-pressed", showMarks ? "true" : "false");
    draw();
  });
  document.addEventListener("visibilitychange", updateSound);
  window.addEventListener("resize", draw);

  Promise.all([load(photo, PHOTO), load(mapImg, MAP)]).then(
    function () {
      readMap();
      buildList();
      ready = true;
      startBtn.disabled = false;
      draw();
      updatePanel();
    },
    function () {
      coverText.textContent = "The mosaic could not be loaded.";
    }
  );

  // For checking a run without a pointer.
  window.diveTest = {
    start: start,
    stop: stop,
    look: function (x, y, seconds) {
      target.x = x;
      target.y = y;
      for (var t = 0; t < seconds; t += 1 / 60) step(1 / 60);
      updateSound();
      draw();
      updatePanel();
    },
    state: function () {
      var lv = {};
      for (var i = 0; i < CLASSES.length; i++) if (levels[i] > 0) lv[CLASSES[i].id] = Math.round(levels[i] * 100) / 100;
      return {
        ready: ready,
        diving: diving,
        grid: [GW, GH],
        found: foundCount(),
        total: total(),
        surveyed: Math.round(surveyed() * 1000) / 1000,
        levels: lv,
        audio: audio ? audio.state : "none",
        recorded: recordedState,
        recordedGains: recorded
          ? recorded.map(function (r) { return r ? Math.round(r.gain.gain.value * 1000) / 1000 : null; })
          : null
      };
    },
    recordings: loadRecorded,
    where: function (id) {
      // Centre of the cells marked with one class, as picture fractions.
      var k = -1;
      for (var i = 0; i < CLASSES.length; i++) if (CLASSES[i].id === id) k = i + 1;
      for (var j = 0; j < grid.length; j++) if (grid[j] === k) return { x: (j % GW) / GW, y: Math.floor(j / GW) / GH };
      return null;
    }
  };
})();
