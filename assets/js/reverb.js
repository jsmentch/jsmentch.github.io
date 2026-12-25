/*
 * "Hear what an impulse response does" (markup in _includes/reverb-test.html).
 *
 * A dry sound is convolved with an impulse response to place it in a space.
 * The impulse responses are synthesized here: decaying noise shaped by a target
 * decay time (RT60), a few early reflections, and high frequencies that die
 * away faster than low ones. They illustrate the idea; they are not outputs of
 * Image2Reverb.
 */
(function () {
  "use strict";

  var root = document.querySelector("[data-reverb]");
  if (!root) return;
  var AC = window.AudioContext || window.webkitAudioContext;
  var spacesEl = root.querySelector("[data-reverb-spaces]");
  var wave = root.querySelector("[data-reverb-wave]");
  var caption = root.querySelector("[data-reverb-caption]");
  var recordBtn = root.querySelector("[data-reverb-record]");
  var wctx = wave.getContext("2d");

  var SPACES = [
    { id: "dry", name: "No room", rt: 0, note: "The dry sound on its own, as if recorded with no walls at all." },
    { id: "closet", name: "Closet", rt: 0.25, size: 0.004, note: "Small and soft: the sound is gone almost at once." },
    { id: "room", name: "Living room", rt: 0.6, size: 0.012, note: "A short, warm tail, the sound of most rooms you talk in." },
    { id: "stairs", name: "Stairwell", rt: 1.6, size: 0.02, note: "Hard walls close together: a bright, ringing tail." },
    { id: "hall", name: "Concert hall", rt: 2.4, size: 0.045, note: "A long, smooth decay built to flatter music." },
    { id: "cathedral", name: "Cathedral", rt: 6, size: 0.09, note: "Stone and volume: the sound hangs for seconds." }
  ];

  var ctx = null;
  var sounds = {};
  var irs = {};
  var playing = [];
  var outs = [];
  var recording = false;
  var sound = "clap";
  var space = null;

  if (!AC || !wctx) {
    caption.textContent = "This browser cannot play the demo.";
    return;
  }

  // iOS Safari mutes Web Audio when the ring switch is on silent unless the
  // page says this is playback the visitor asked for. "auto" is restored
  // before the microphone is used, since recording needs a different session.
  function session(type) {
    try {
      if (navigator.audioSession) navigator.audioSession.type = type;
    } catch (e) {}
  }

  function ensure() {
    if (!ctx) {
      ctx = new AC();
      sounds.clap = clap();
      sounds.knock = knock();
      sounds.notes = notes();
    }
    if (ctx.state === "suspended") ctx.resume();
    return ctx;
  }

  // ---- Dry sounds ----

  function mono(seconds, fill) {
    var buf = ctx.createBuffer(1, Math.ceil(seconds * ctx.sampleRate), ctx.sampleRate);
    fill(buf.getChannelData(0), ctx.sampleRate);
    return buf;
  }

  function clap() {
    return mono(0.12, function (d, sr) {
      var lp = 0;
      for (var i = 0; i < d.length; i++) {
        var t = i / sr;
        // Three quick bursts, like palms meeting slightly out of time.
        var env = Math.exp(-t * 90) + 0.7 * Math.exp(-Math.abs(t - 0.011) * 160) + 0.5 * Math.exp(-Math.abs(t - 0.021) * 160);
        var n = Math.random() * 2 - 1;
        lp += 0.35 * (n - lp);
        d[i] = (n - lp) * env * 0.6;
      }
    });
  }

  function knock() {
    return mono(0.25, function (d, sr) {
      for (var i = 0; i < d.length; i++) {
        var t = i / sr;
        d[i] = Math.sin(2 * Math.PI * (190 - 60 * t) * t) * Math.exp(-t * 28) * 0.9 + (Math.random() * 2 - 1) * Math.exp(-t * 400) * 0.3;
      }
    });
  }

  // Four plucked notes (Karplus-Strong strings).
  function notes() {
    var freqs = [220, 277.18, 329.63, 440];
    return mono(1.5, function (d, sr) {
      freqs.forEach(function (f, k) {
        var n = Math.round(sr / f);
        var line = new Float32Array(n);
        for (var j = 0; j < n; j++) line[j] = Math.random() * 2 - 1;
        var start = Math.round(k * 0.24 * sr);
        var len = Math.round(0.5 * sr);
        for (var i = 0; i < len && start + i < d.length; i++) {
          var a = line[i % n];
          var b = line[(i + 1) % n];
          line[i % n] = (a + b) * 0.497;
          d[start + i] += a * 0.4;
        }
      });
    });
  }

  // ---- Impulse responses ----

  function makeIR(s) {
    var sr = ctx.sampleRate;
    var len = Math.ceil(Math.min(7.5, s.rt * 1.25 + 0.1) * sr);
    var buf = ctx.createBuffer(2, len, sr);
    for (var ch = 0; ch < 2; ch++) {
      var d = buf.getChannelData(ch);
      var lp = 0;
      var pre = Math.round(s.size * sr); // first reflection arrives later in a bigger space
      for (var i = pre; i < len; i++) {
        var t = (i - pre) / sr;
        // -60 dB after RT60 seconds.
        var env = Math.exp((-6.91 * t) / (s.rt * 1.18)); // the darkening tail loses energy too
        // Air and soft surfaces swallow the highs first.
        var k = Math.max(0.06, 0.75 * Math.exp((-2.2 * t) / s.rt));
        lp += k * (Math.random() * 2 - 1 - lp);
        d[i] = lp * env;
      }
      // A handful of distinct early reflections.
      for (var r = 1; r <= 6; r++) {
        var at = Math.round((s.size * (1 + r * (0.9 + 0.5 * Math.random())) + 0.002 * ch) * sr);
        if (at < len) d[at] += (r % 2 ? 1 : -1) * 0.5 / r;
      }
      // Even out loudness between spaces.
      var sum = 0;
      for (var j = 0; j < len; j++) sum += d[j] * d[j];
      var gain = 0.9 / Math.sqrt(sum || 1);
      for (var m = 0; m < len; m++) d[m] *= gain;
    }
    return buf;
  }

  function drawWave(s) {
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var w = (wave.width = Math.round(wave.clientWidth * dpr));
    var h = (wave.height = Math.round(wave.clientHeight * dpr));
    wctx.clearRect(0, 0, w, h);
    wctx.fillStyle = "rgba(244, 240, 232, 0.25)";
    wctx.fillRect(0, h / 2, w, 1);
    if (!s || !s.rt) {
      // The dry "room": one click and nothing after it.
      wctx.fillStyle = "#6ee7b7";
      wctx.fillRect(2 * dpr, h * 0.1, 2 * dpr, h * 0.8);
      return;
    }
    var d = irs[s.id].getChannelData(0);
    var span = 7.5 * ctx.sampleRate; // every space on the same time axis
    var peak = 0;
    for (var i = 0; i < d.length; i++) peak = Math.max(peak, Math.abs(d[i]));
    wctx.fillStyle = "#6ee7b7";
    for (var x = 0; x < w; x++) {
      var a = Math.floor((x / w) * span);
      var b = Math.min(d.length, Math.floor(((x + 1) / w) * span));
      var top = 0;
      for (var k = a; k < b; k++) top = Math.max(top, Math.abs(d[k]));
      if (!top) continue;
      // A square-root scale keeps the quiet tail visible.
      var y = Math.sqrt(top / peak) * h * 0.46;
      wctx.fillRect(x, h / 2 - y, 1, y * 2);
    }
  }

  // ---- Playback ----

  function stop() {
    playing.forEach(function (n) {
      try {
        n.stop();
      } catch (e) {}
    });
    playing = [];
    // A room's tail outlives its source: fade the last output out and drop it.
    outs.forEach(function (g) {
      g.gain.setTargetAtTime(0, ctx.currentTime, 0.02);
      window.setTimeout(function () {
        g.disconnect();
      }, 250);
    });
    outs = [];
  }

  function play() {
    session("playback");
    ensure();
    var s = space || SPACES[0];
    var buf = sounds[sound];
    if (!buf) return;
    stop();
    var src = ctx.createBufferSource();
    src.buffer = buf;
    var out = ctx.createGain();
    out.gain.value = 0.9;
    out.connect(ctx.destination);
    outs.push(out);
    if (s.rt) {
      if (!irs[s.id]) irs[s.id] = makeIR(s);
      var conv = ctx.createConvolver();
      conv.normalize = false;
      conv.buffer = irs[s.id];
      var wet = ctx.createGain();
      wet.gain.value = 1.6;
      var dry = ctx.createGain();
      dry.gain.value = 0.55;
      src.connect(conv);
      conv.connect(wet);
      wet.connect(out);
      src.connect(dry);
      dry.connect(out);
    } else {
      src.connect(out);
    }
    src.start();
    playing.push(src);
    drawWave(s);
    caption.textContent = s.note + (s.rt ? " Its impulse response is drawn above: " + s.rt + " seconds to fade away." : "");
  }

  function press(group, attr, value) {
    var buttons = root.querySelectorAll("[" + attr + "]");
    for (var i = 0; i < buttons.length; i++) {
      buttons[i].setAttribute("aria-pressed", buttons[i].getAttribute(attr) === value ? "true" : "false");
    }
  }

  SPACES.forEach(function (s) {
    var b = document.createElement("button");
    b.type = "button";
    b.setAttribute("data-reverb-space", s.id);
    b.setAttribute("aria-pressed", "false");
    b.innerHTML = s.name + (s.rt ? "<small>" + s.rt + " s</small>" : "");
    b.addEventListener("click", function () {
      space = s;
      press(spacesEl, "data-reverb-space", s.id);
      play();
    });
    spacesEl.appendChild(b);
  });

  // ---- Your own voice ----

  function record() {
    if (!navigator.mediaDevices || !window.MediaRecorder) {
      caption.textContent = "This browser cannot record here. The other sounds still work.";
      return;
    }
    ensure();
    stop();
    session("auto");
    recording = true;
    navigator.mediaDevices
      .getUserMedia({ audio: true })
      .then(function (stream) {
        var chunks = [];
        var rec = new MediaRecorder(stream);
        rec.ondataavailable = function (e) {
          chunks.push(e.data);
        };
        rec.onstop = function () {
          stream.getTracks().forEach(function (t) {
            t.stop();
          });
          recordBtn.classList.remove("is-recording");
          new Blob(chunks, { type: rec.mimeType })
            .arrayBuffer()
            .then(function (ab) {
              return new Promise(function (ok, fail) {
                ctx.decodeAudioData(ab, ok, fail);
              });
            })
            .then(function (buf) {
              recording = false;
              sounds.voice = buf;
              recordBtn.textContent = "Your voice (press again to redo)";
              play();
            })
            .catch(function () {
              recording = false;
              recordBtn.textContent = "Record your voice";
              caption.textContent = "That recording could not be read. Try again.";
            });
        };
        recordBtn.classList.add("is-recording");
        recordBtn.textContent = "Recording 3 seconds…";
        caption.textContent = "Say something short.";
        rec.start();
        window.setTimeout(function () {
          if (rec.state !== "inactive") rec.stop();
        }, 3000);
      })
      .catch(function () {
        recording = false;
        if (!sounds.voice) recordBtn.textContent = "Record your voice";
        caption.textContent = "No microphone access, so nothing was recorded. The other sounds still work.";
        sound = "clap";
        press(root, "data-reverb-sound", "clap");
      });
  }

  var soundButtons = root.querySelectorAll("[data-reverb-sound]");
  for (var i = 0; i < soundButtons.length; i++) {
    soundButtons[i].addEventListener("click", function (e) {
      var id = e.currentTarget.getAttribute("data-reverb-sound");
      // Pressing "Your voice" while it is already chosen records a new take.
      var again = id === "voice" && sound === "voice" && !!sounds.voice;
      sound = id;
      press(root, "data-reverb-sound", id);
      if (id === "voice" && recording) return;
      if (again) sounds.voice = null;
      if (id === "voice" && !sounds.voice) record();
      else play();
    });
  }

  window.addEventListener("resize", function () {
    if (ctx) drawWave(space || SPACES[0]);
  });

  // For checking without listening.
  window.reverbTest = {
    state: function () {
      return {
        sound: sound,
        space: space && space.id,
        context: ctx && ctx.state,
        irSeconds: space && irs[space.id] ? +(irs[space.id].duration).toFixed(2) : 0,
        playing: playing.length
      };
    },
    // Measured decay: seconds until the tail stays 60 dB below its peak.
    decay: function (id) {
      ensure();
      var s = SPACES.filter(function (x) {
        return x.id === id;
      })[0];
      if (!irs[id]) irs[id] = makeIR(s);
      var d = irs[id].getChannelData(0);
      var sr = ctx.sampleRate;
      var win = Math.round(sr * 0.02);
      var e = [];
      for (var i = 0; i + win < d.length; i += win) {
        var sum = 0;
        for (var j = 0; j < win; j++) sum += d[i + j] * d[i + j];
        e.push(sum / win);
      }
      var peak = Math.max.apply(null, e);
      var last = 0;
      for (var k = 0; k < e.length; k++) if (e[k] > peak * 1e-6) last = k;
      return +((last * win) / sr).toFixed(2);
    }
  };
})();
