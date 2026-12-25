/* "See what a model hears": a live spectrogram, the twelve pitch classes,
   loudness and brightness for a few synthesized sounds or the microphone.
   Markup in _includes/hear-test.html. */
(function () {
  "use strict";

  var root = document.querySelector("[data-hear]");
  if (!root) return;

  var AC = window.AudioContext || window.webkitAudioContext;
  var canvas = root.querySelector("[data-hear-spectrum]");
  var ctx2d = canvas.getContext("2d");
  var notesBox = root.querySelector("[data-hear-notes]");
  var caption = root.querySelector("[data-hear-caption]");
  var stopButton = root.querySelector("[data-hear-stop]");
  var loudBar = root.querySelector("[data-hear-loud]");
  var loudText = root.querySelector("[data-hear-loud-text]");
  var brightBar = root.querySelector("[data-hear-bright]");
  var brightText = root.querySelector("[data-hear-bright-text]");
  var sourceButtons = Array.prototype.slice.call(root.querySelectorAll("[data-hear-source]"));

  var NAMES = ["C", "C♯", "D", "D♯", "E", "F", "F♯", "G", "G♯", "A", "A♯", "B"];
  var SPOKEN = ["C", "C sharp", "D", "D sharp", "E", "F", "F sharp", "G", "G sharp", "A", "A sharp", "B"];
  var F_LOW = 55;
  var F_HIGH = 7040;
  var W = canvas.width;
  var H = canvas.height;

  var audio = null;
  var analyser = null;
  var master = null;
  var freqDb = null;
  var freqByte = null;
  var timeBuf = null;
  var binClass = null; // pitch class for each FFT bin, or -1
  var rowBin = null; // FFT bin for each spectrogram row
  var noiseBuffer = null;
  var bus = null; // the current loop plays into this, so it can be cut cleanly

  var current = null; // "melody" | "chords" | "beat" | "mic" | null
  var loopTimer = null;
  var loopStart = 0;
  var loopNext = 0;
  var micStream = null;
  var micNode = null;
  var micRequest = 0; // goes up on every stop, so a late permission answer is dropped
  var frame = 0;
  var lastNoteAt = 0;

  var chroma = new Float32Array(12);
  var features = { loud: 0, centroid: 0, top: -1 };
  var noteButtons = [];

  // Color ramp for the spectrogram: black, deep green, mint, amber, white.
  var RAMP = (function () {
    var stops = [
      [0, [0, 0, 0]],
      [0.3, [10, 46, 38]],
      [0.6, [110, 231, 183]],
      [0.85, [247, 178, 103]],
      [1, [255, 250, 240]]
    ];
    var lut = [];
    for (var i = 0; i < 256; i++) {
      var v = i / 255;
      var k = 1;
      while (k < stops.length - 1 && v > stops[k][0]) k++;
      var a = stops[k - 1];
      var b = stops[k];
      var t = (v - a[0]) / (b[0] - a[0]);
      lut.push(
        "rgb(" +
          Math.round(a[1][0] + (b[1][0] - a[1][0]) * t) + "," +
          Math.round(a[1][1] + (b[1][1] - a[1][1]) * t) + "," +
          Math.round(a[1][2] + (b[1][2] - a[1][2]) * t) + ")"
      );
    }
    return lut;
  })();

  function midiToHz(m) {
    return 440 * Math.pow(2, (m - 69) / 12);
  }

  NAMES.forEach(function (name, pc) {
    var button = document.createElement("button");
    button.type = "button";
    button.setAttribute("aria-label", "Play " + SPOKEN[pc]);
    if (name.length > 1) button.className = "is-sharp";
    var label = document.createElement("span");
    label.textContent = name;
    button.appendChild(label);
    button.addEventListener("click", function () {
      playNote(pc);
    });
    notesBox.appendChild(button);
    noteButtons.push(button);
  });

  // iOS Safari mutes Web Audio when the ring switch is on silent unless the
  // page says this is playback the visitor asked for. "auto" is restored
  // before the microphone is used, since recording needs a different session.
  function session(type) {
    try {
      if (navigator.audioSession) navigator.audioSession.type = type;
    } catch (e) {}
  }

  function ensureAudio() {
    if (audio) {
      if (audio.state === "suspended") audio.resume();
      return true;
    }
    if (!AC) {
      caption.textContent = "This browser cannot play or analyze sound here.";
      return false;
    }
    audio = new AC();
    analyser = audio.createAnalyser();
    analyser.fftSize = 8192;
    analyser.smoothingTimeConstant = 0.55;
    analyser.minDecibels = -95;
    analyser.maxDecibels = -20;
    master = audio.createGain();
    master.gain.value = 0.5;
    master.connect(analyser);
    master.connect(audio.destination);

    var bins = analyser.frequencyBinCount;
    freqDb = new Float32Array(bins);
    freqByte = new Uint8Array(bins);
    timeBuf = new Float32Array(2048);
    var hzPerBin = audio.sampleRate / analyser.fftSize;
    binClass = new Int8Array(bins);
    for (var i = 0; i < bins; i++) {
      var f = i * hzPerBin;
      if (f < 120 || f > 2100) {
        binClass[i] = -1;
      } else {
        var midi = Math.round(69 + 12 * Math.log(f / 440) / Math.LN2);
        binClass[i] = ((midi % 12) + 12) % 12;
      }
    }
    rowBin = new Uint16Array(H);
    for (var y = 0; y < H; y++) {
      var hz = F_LOW * Math.pow(F_HIGH / F_LOW, 1 - y / (H - 1));
      rowBin[y] = Math.min(bins - 1, Math.round(hz / hzPerBin));
    }

    var length = audio.sampleRate;
    noiseBuffer = audio.createBuffer(1, length, audio.sampleRate);
    var data = noiseBuffer.getChannelData(0);
    for (var n = 0; n < length; n++) data[n] = Math.random() * 2 - 1;
    return true;
  }

  // Voices -------------------------------------------------------------

  function pluck(midi, when, length, level, out) {
    var f = midiToHz(midi);
    var gain = audio.createGain();
    gain.gain.setValueAtTime(0.0001, when);
    gain.gain.exponentialRampToValueAtTime(level, when + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, when + length);
    gain.connect(out || master);
    [[1, "triangle", 1], [2, "sine", 0.35], [3, "sine", 0.14]].forEach(function (partial) {
      var osc = audio.createOscillator();
      var g = audio.createGain();
      osc.type = partial[1];
      osc.frequency.value = f * partial[0];
      g.gain.value = partial[2];
      osc.connect(g);
      g.connect(gain);
      osc.start(when);
      osc.stop(when + length + 0.05);
    });
  }

  function pad(midis, when, length) {
    var filter = audio.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 1400;
    var gain = audio.createGain();
    gain.gain.setValueAtTime(0.0001, when);
    gain.gain.exponentialRampToValueAtTime(0.16, when + 0.08);
    gain.gain.setValueAtTime(0.16, when + length - 0.25);
    gain.gain.exponentialRampToValueAtTime(0.0001, when + length);
    filter.connect(gain);
    gain.connect(bus);
    midis.forEach(function (midi) {
      var osc = audio.createOscillator();
      osc.type = "sawtooth";
      osc.frequency.value = midiToHz(midi);
      osc.connect(filter);
      osc.start(when);
      osc.stop(when + length + 0.05);
    });
  }

  function kick(when) {
    var osc = audio.createOscillator();
    var gain = audio.createGain();
    osc.frequency.setValueAtTime(130, when);
    osc.frequency.exponentialRampToValueAtTime(45, when + 0.14);
    gain.gain.setValueAtTime(0.9, when);
    gain.gain.exponentialRampToValueAtTime(0.0001, when + 0.3);
    osc.connect(gain);
    gain.connect(bus);
    osc.start(when);
    osc.stop(when + 0.35);
  }

  function noiseHit(when, length, level, type, cutoff) {
    var source = audio.createBufferSource();
    var filter = audio.createBiquadFilter();
    var gain = audio.createGain();
    source.buffer = noiseBuffer;
    filter.type = type;
    filter.frequency.value = cutoff;
    gain.gain.setValueAtTime(level, when);
    gain.gain.exponentialRampToValueAtTime(0.0001, when + length);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(bus);
    source.start(when, Math.random() * 0.5);
    source.stop(when + length + 0.02);
  }

  // Loops: each returns its length in seconds after scheduling one pass.
  var LOOPS = {
    melody: function (t0) {
      var step = 0.3;
      var line = [57, 60, 64, 67, 69, 67, 64, 60, 62, 65, 69, 72, 69, 65, 64, 60];
      line.forEach(function (midi, i) {
        pluck(midi + 12, t0 + i * step, 0.9, 0.5, bus);
      });
      return line.length * step;
    },
    chords: function (t0) {
      var bar = 1.8;
      var chords = [
        [57, 60, 64],
        [53, 57, 60],
        [48, 52, 55],
        [55, 59, 62]
      ];
      chords.forEach(function (chord, i) {
        pad(chord, t0 + i * bar, bar);
      });
      return chords.length * bar;
    },
    beat: function (t0) {
      var step = 0.25;
      for (var i = 0; i < 16; i++) {
        var t = t0 + i * step;
        if (i % 8 === 0 || i === 10) kick(t);
        if (i % 8 === 4) noiseHit(t, 0.18, 0.5, "bandpass", 1800);
        if (i % 2 === 0) noiseHit(t, 0.05, 0.16, "highpass", 6500);
      }
      return 16 * step;
    }
  };

  var CAPTIONS = {
    melody: "One note at a time: a single ladder of stripes climbs and falls, and the tallest note bar follows the tune.",
    chords: "Three notes at once: several bars rise together, and the pattern changes with each chord.",
    beat: "Drums have almost no pitch: the stripes turn into vertical smears and no single note wins. Loudness does the talking.",
    mic: "Listening. Try humming one steady note, then whistling: the whistle is much brighter."
  };

  function scheduleLoop() {
    if (!current || !LOOPS[current]) return;
    while (loopNext < audio.currentTime + 0.25) {
      loopNext += LOOPS[current](Math.max(loopNext, audio.currentTime + 0.03));
    }
  }

  function stopSound() {
    micRequest++;
    if (loopTimer) {
      clearInterval(loopTimer);
      loopTimer = null;
    }
    if (micNode) {
      micNode.disconnect();
      micNode = null;
    }
    if (micStream) {
      micStream.getTracks().forEach(function (track) {
        track.stop();
      });
      micStream = null;
    }
    if (bus) {
      // Fade out everything the loop already scheduled, then drop it.
      var old = bus;
      old.gain.setTargetAtTime(0, audio.currentTime, 0.03);
      setTimeout(function () {
        old.disconnect();
      }, 400);
      bus = null;
    }
    current = null;
    syncButtons();
  }

  function syncButtons() {
    sourceButtons.forEach(function (button) {
      button.setAttribute("aria-pressed", String(button.getAttribute("data-hear-source") === current));
    });
    stopButton.disabled = !current;
  }

  function start(name) {
    if (!ensureAudio()) return;
    if (current === name) {
      stopSound();
      caption.textContent = "Stopped. Pick a sound, or tap a note.";
      return;
    }
    stopSound();
    if (name === "mic") {
      startMic();
      return;
    }
    session("playback");
    var now = audio.currentTime;
    bus = audio.createGain();
    bus.connect(master);
    current = name;
    loopNext = now + 0.2;
    loopStart = loopNext;
    scheduleLoop();
    loopTimer = setInterval(scheduleLoop, 60);
    caption.textContent = CAPTIONS[name];
    syncButtons();
    wake();
  }

  function startMic() {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      caption.textContent = "This browser does not offer a microphone here.";
      return;
    }
    caption.textContent = "Waiting for permission to use the microphone.";
    session("auto");
    var request = micRequest;
    navigator.mediaDevices
      .getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } })
      .then(function (stream) {
        if (request !== micRequest || document.hidden) {
          stream.getTracks().forEach(function (track) {
            track.stop();
          });
          if (request === micRequest) caption.textContent = "Stopped. Pick a sound, or tap a note.";
          return;
        }
        micStream = stream;
        micNode = audio.createMediaStreamSource(stream);
        micNode.connect(analyser); // analyzed, never played back
        current = "mic";
        caption.textContent = CAPTIONS.mic;
        syncButtons();
        wake();
      })
      .catch(function () {
        if (request !== micRequest) return;
        caption.textContent = "The microphone was not allowed, so there is nothing to listen to. The other sounds still work.";
        syncButtons();
      });
  }

  function playNote(pc) {
    if (!ensureAudio()) return;
    if (current && current !== "mic") stopSound();
    if (current !== "mic") session("playback");
    var now = audio.currentTime;
    pluck(60 + pc, now + 0.02, 1.6, 0.6, master);
    lastNoteAt = performance.now();
    caption.textContent =
      "You played " + SPOKEN[pc] + ". Its bar is tallest; the fainter bars beside it are its overtones.";
    wake();
  }

  // Analysis -----------------------------------------------------------

  function analyze() {
    analyser.getFloatFrequencyData(freqDb);
    analyser.getFloatTimeDomainData(timeBuf);

    var sum = 0;
    for (var i = 0; i < timeBuf.length; i++) sum += timeBuf[i] * timeBuf[i];
    var rms = Math.sqrt(sum / timeBuf.length);
    var db = rms > 0 ? 20 * Math.log(rms) / Math.LN10 : -100;
    features.loud = Math.min(1, Math.max(0, (db + 60) / 54));

    var raw = new Float32Array(12);
    var hzPerBin = audio.sampleRate / analyser.fftSize;
    var magSum = 0;
    var weighted = 0;
    var lo = Math.floor(50 / hzPerBin);
    var hi = Math.min(freqDb.length - 1, Math.ceil(8000 / hzPerBin));
    for (var b = lo; b <= hi; b++) {
      var power = Math.pow(10, freqDb[b] / 10);
      if (!isFinite(power)) continue;
      var mag = Math.sqrt(power);
      magSum += mag;
      weighted += mag * b * hzPerBin;
      if (binClass[b] >= 0) raw[binClass[b]] += power;
    }
    features.centroid = magSum > 0 && features.loud > 0.04 ? weighted / magSum : 0;

    var max = 0;
    var top = -1;
    for (var pc = 0; pc < 12; pc++) {
      if (raw[pc] > max) {
        max = raw[pc];
        top = pc;
      }
    }
    var audible = features.loud > 0.06 && max > 0;
    for (pc = 0; pc < 12; pc++) {
      var target = audible ? Math.sqrt(raw[pc] / max) : 0;
      chroma[pc] += (target - chroma[pc]) * 0.45;
    }
    features.top = audible ? top : -1;
  }

  function paint() {
    analyser.getByteFrequencyData(freqByte);
    ctx2d.drawImage(canvas, -2, 0);
    for (var y = 0; y < H; y++) {
      ctx2d.fillStyle = RAMP[freqByte[rowBin[y]]];
      ctx2d.fillRect(W - 2, y, 2, 1);
    }
    for (var pc = 0; pc < 12; pc++) {
      noteButtons[pc].style.setProperty("--level", chroma[pc].toFixed(3));
      noteButtons[pc].classList.toggle("is-top", pc === features.top && chroma[pc] > 0.5);
    }
    loudBar.style.transform = "scaleX(" + features.loud.toFixed(3) + ")";
    loudText.textContent = features.loud < 0.06 ? "quiet" : features.loud < 0.45 ? "soft" : features.loud < 0.75 ? "medium" : "loud";
    var bright = features.centroid > 0 ? Math.min(1, Math.max(0, Math.log(features.centroid / 150) / Math.log(4000 / 150))) : 0;
    brightBar.style.transform = "scaleX(" + bright.toFixed(3) + ")";
    brightText.textContent = features.centroid > 0 ? Math.round(features.centroid / 10) * 10 + " Hz" : "none";
  }

  function loop() {
    frame = 0;
    if (!audio) return;
    analyze();
    paint();
    var ringing = performance.now() - lastNoteAt < 2600;
    var settling = false; // keep going until the note bars have fallen back to zero
    for (var pc = 0; pc < 12; pc++) if (chroma[pc] >= 0.0005) settling = true;
    if (current || ringing || settling || features.loud > 0.02) frame = requestAnimationFrame(loop);
  }

  function wake() {
    if (!frame) frame = requestAnimationFrame(loop);
  }

  sourceButtons.forEach(function (button) {
    button.addEventListener("click", function () {
      start(button.getAttribute("data-hear-source"));
    });
  });

  stopButton.addEventListener("click", function () {
    // Stop disables itself, so hand keyboard focus to the sound that was playing.
    var was = document.activeElement === stopButton ? current : null;
    stopSound();
    caption.textContent = "Stopped. Pick a sound, or tap a note.";
    sourceButtons.forEach(function (button) {
      if (button.getAttribute("data-hear-source") === was) button.focus({ preventScroll: true });
    });
  });

  document.addEventListener("visibilitychange", function () {
    if (document.hidden && current) stopSound();
  });

  ctx2d.fillStyle = "#000";
  ctx2d.fillRect(0, 0, W, H);

  window.hearTest = {
    start: start,
    stop: stopSound,
    note: playNote,
    tick: function () {
      if (!audio) return null;
      analyze();
      paint();
      return this.state();
    },
    state: function () {
      return {
        current: current,
        audio: audio ? audio.state : "none",
        top: features.top >= 0 ? NAMES[features.top] : null,
        loud: Number(features.loud.toFixed(2)),
        centroid: Math.round(features.centroid),
        chroma: Array.prototype.map.call(chroma, function (v) {
          return Number(v.toFixed(2));
        })
      };
    }
  };
})();
