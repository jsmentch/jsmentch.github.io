/* Little Lions: sound. Everything here is synthesized with Web Audio; there are no audio files.
 *
 *   TB.audio.init()               called once at boot (never makes sound, never creates the AudioContext)
 *   TB.audio.unlock()             called on every key / pointer press; the first one creates the context
 *   TB.audio.play(name, opts)     a sound effect; opts is {pitch, vol} or just a pitch number
 *   TB.audio.music(track | null)  crossfade to a looping track, or stop
 *   TB.audio.first(names)         the first of these tracks there is (so a tune that is left out falls back)
 *   TB.audio.layer(track, key, on)  bring an extra part of a track in or out, softly
 *   TB.audio.apply()              re-read TB.state.settings.sound / .music
 *
 * Signal path:  voices -> part filter -> track gain (+ a tempo-synced feedback delay) -> music bus \
 *               sfx voices (+ a short feedback delay) ---------------------------------> sfx bus   +-> compressor -> master
 * Music is note data (see TRACKS) played by a lookahead scheduler: a timer wakes every 25ms and books
 * every note that falls in the next quarter second on the audio clock, so timing never depends on frame rate.
 * The first seven tunes are here. The later ones are in tunes.js, which hands them over with addTrack and addLayer.
 */
(function () {
  "use strict";
  var TB = window.TB = window.TB || {};
  var AC = window.AudioContext || window.webkitAudioContext;

  // ------------------------------------------------------------------ levels and timing
  var MASTER = 0.7;        // after the compressor
  var MUSIC = 0.62;        // music bus
  var SFX = 0.8;           // sound-effect bus
  var LOOKAHEAD = 0.25;    // seconds of music booked ahead of the audio clock
  var TICK_MS = 25;
  var FADE = 0.9;          // seconds for an old track to fade out
  var GAP = 0.45;          // the new track starts this long into the old one's fade

  var ctx = null, dead = false, unlocked = false, hidden = false, fresh = false, asleep = false;
  var soundOn = true, musicOn = true;
  var master, comp, musicBus, sfxBus, sfxDry, sfxEcho, noiseBuf;
  var waves = {};
  var players = [], timer = null;
  var want = null;         // the track the game asked for
  var playing = null;      // the track that is actually sounding
  var askedAt = -1e9;      // when we last asked the context to resume (ms)
  var lastAt = {};         // sfx name -> audio time it last played
  var live = [];           // end times of sfx still sounding (a rough voice budget)
  var cache = {};          // compiled tracks
  var memo = {};           // track -> {pos, at}: how far in it was when it last stopped (makePlayer)
  var MEMO_MS = 180000;    // a tune asked for again within three minutes carries on from there
  var FROM_TOP = { title: 1, ending: 1, boss: 1 };   // always from the first bar (and so is a track with `once` or `top`)
  var LOCKED = { title: 1, ending: 1 };              // nothing is ever added to these two
  var layersOn = {};       // "track/key" -> true while that layer is wanted
  var LAYER_S = 1.5;       // seconds for a layer to come in or go out
  var dev = { errors: [], notes: 0 };
  function oops(what) { if (dev.errors.length < 20) dev.errors.push(String(what)); }
  function warn(what) { if (window.console && console.warn) console.warn("[tibbies] audio:", what); }

  function nowMs() { return Date.now(); }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function own(o, k) { return typeof k === "string" && Object.prototype.hasOwnProperty.call(o, k); }
  function rnd(a, b) { return a + Math.random() * (b - a); }

  // ------------------------------------------------------------------ notes
  var SEMI = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  function midi(name) {
    var m = /^([A-G])([#b]?)(\d)$/.exec(name);
    if (!m) return NaN;
    return SEMI[m[1]] + (m[2] === "#" ? 1 : m[2] === "b" ? -1 : 0) + 12 * (+m[3] + 1);
  }
  function mtof(n) { return 440 * Math.pow(2, (n - 69) / 12); }
  function hz(name) { return mtof(midi(name)); }

  // ------------------------------------------------------------------ the tracks
  // A bar is a string of tokens "NOTE:LEN"; LEN is in sixteenths (16 to the bar), "-" is a rest,
  // "C4+E4" is a chord, a trailing ' plays softer and ^ louder. Drum bars are 16 characters:
  // k kick, s rim, h shaker, o long shaker, t tick, "." nothing (capitals are accents).
  // `chords` is documentation for humans and for the test harness; the players do not read it.
  // Also: vol (0.6 to 1) turns a whole track down, once plays it one time only, top always starts it at bar 1, and
  // a part with layer: "key" is silent until audio.layer(track, key, true).
  var NONE = "................";
  var R = "-:16";
  var TRACKS = {};

  // "title": C major, the theme: G C D E, held on the major seventh of F. It asks a question and never
  // quite lands (the last bar hangs on Gsus). The answer is in "ending".
  (function () {
    var b = { F: "F2:6 F2:2 C3:8", CE: "E2:6 E2:2 C3:8", G: "G2:6 G2:2 D3:8", Am: "A2:6 A2:2 E3:8", Dm: "D3:6 D3:2 A2:8" };
    var p = { F: "A3+C4+E4:16", CE: "G3+C4+E4:16", G: "G3+D4:16", Am: "G3+C4+E4:16", Dm: "A3+C4+F4:16", Gs: "G3+C4+D4:16" };
    var d = "k.....h.k.....h.";
    TRACKS.title = {
      bpm: 84, bars: 16, key: "C major", echo: { steps: 3, fb: 0.3, wet: 0.22 },
      chords: "Fmaj7 C/E G Am7 | Fmaj7 C/E Dm7 Gsus | Fmaj7 C/E G Am | Fmaj7 C/E Dm7 Gsus",
      parts: [
        { i: "lead", v: 0.16, bars: [
          "G4:2 C5:2 D5:2 E5:10", "-:2 E5:2 D5:2 C5:2 G4:8", "G4:2 C5:2 D5:2 E5:6 D5:4", "C5:12 -:4",
          "A4:2 C5:2 D5:2 E5:6 G5:4", "E5:6 D5:2 C5:8", "D5:6 C5:2 A4:8", "G4:2 A4:2 C5:4 D5:8",
          "G4:2 C5:2 D5:2 E5:10", "-:2 E5:2 G5:2 E5:2 D5:4 C5:4", "D5:6 E5:2 D5:4 B4:4", "A4:4 C5:4 E5:8",
          "A5:6 G5:2 E5:4 C5:4", "D5:6 E5:2 G4:8", "A4:2 C5:2 D5:4 C5:4 A4:4", "D5:12 -:4"] },
        { i: "bell", v: 0.07, bars: [R, R, R, "-:8 E6:4 C6:4", R, R, R, R, R, R, R, "-:12 A5:4'", R, R, R, "-:8 G5:4 D6:4"] },
        { i: "bass", v: 0.14, bars: [b.F, b.CE, b.G, b.Am, b.F, b.CE, b.Dm, b.G, b.F, b.CE, b.G, b.Am, b.F, b.CE, b.Dm, b.G] },
        { i: "pad", v: 0.036, bars: [p.F, p.CE, p.G, p.Am, p.F, p.CE, p.Dm, p.Gs, p.F, p.CE, p.G, p.Am, p.F, p.CE, p.Dm, p.Gs] },
        { i: "drum", v: 0.8, bars: [NONE, NONE, NONE, NONE, NONE, NONE, NONE, NONE, d, d, d, d, d, d, d, d] }
      ]
    };
  })();

  // "valley": G major pentatonic, a walking tune with a little swing. Bass on the beats, a soft
  // two-note pluck on 2 and 4, and the tune strolls over the top.
  (function () {
    var b = { G: "G2:6 D3:2 G2:4 D3:4", Em: "E2:6 B2:2 E2:4 B2:4", C: "C3:6 G2:2 C3:4 G2:4", D: "D3:6 A2:2 D3:4 A2:4",
      GB: "B2:6 D3:2 B2:4 D3:4", Am: "A2:6 E3:2 A2:4 E3:4", AmD: "A2:4 E3:4 D3:4 A2:4", end: "G2:6 D3:2 G2:8" };
    function pl(x) { return "-:4 " + x + ":4 -:4 " + x + ":4"; }
    var p = { G: pl("B3+D4"), Em: pl("B3+E4"), C: pl("C4+E4"), D: pl("D4+F#4"), GB: pl("D4+G4"), Am: pl("C4+E4"),
      AmD: "-:4 C4+E4:4 -:4 D4+F#4:4", end: "-:4 B3+D4:4 -:8" };
    var d = "k...s.h.k...s.h.";
    TRACKS.valley = {
      bpm: 96, bars: 16, key: "G major", swing: 0.14, echo: { steps: 3, fb: 0.24, wet: 0.16 },
      chords: "G Em C D | G Em C D | C G/B Am D | C G/B Am7,D G",
      parts: [
        { i: "reed", v: 0.12, bars: [
          "D5:4 B4:2 D5:2 E5:4 D5:4", "B4:4 G4:2 A4:2 B4:8", "E5:4 D5:2 E5:2 G5:4 E5:4", "D5:6 E5:2 D5:4 A4:4",
          "D5:4 B4:2 D5:2 E5:4 G5:4", "A5:4 G5:2 E5:2 D5:8", "E5:4 D5:2 B4:2 A4:4 G4:4", "A4:12 -:4",
          "E5:6 G5:2 E5:8", "D5:6 E5:2 D5:8", "C5:6 E5:2 C5:4 A4:4", "A4:4 B4:4 D5:8",
          "E5:6 G5:2 E5:4 D5:4", "D5:4 B4:4 G4:8", "A4:2 B4:2 C5:2 E5:2 D5:4 A4:4", "G4:8 -:4 G4:2 B4:2"] },
        { i: "bass", v: 0.14, bars: [b.G, b.Em, b.C, b.D, b.G, b.Em, b.C, b.D, b.C, b.GB, b.Am, b.D, b.C, b.GB, b.AmD, b.end] },
        { i: "pluck", v: 0.085, bars: [p.G, p.Em, p.C, p.D, p.G, p.Em, p.C, p.D, p.C, p.GB, p.Am, p.D, p.C, p.GB, p.AmD, p.end] },
        { i: "drum", v: 0.85, bars: [d, d, d, d, d, d, d, d, d, d, d, d, d, d, d, "k...s.h.k......."] }
      ]
    };
  })();

  // "night": E minor, the valley's relative. Bells, long bass notes, and one chord (G B E) that the
  // bass turns from Em into Cmaj7 by moving underneath it. Nothing happens in the last bar on purpose.
  (function () {
    var p = { Em: "G3+B3+E4:16", Am: "G3+C4+E4:16", D: "A3+D4+F#4:16" };
    TRACKS.night = {
      bpm: 72, bars: 16, key: "E minor", echo: { steps: 3, fb: 0.38, wet: 0.3 },
      chords: "Em Em Cmaj7 Cmaj7 | Am7 Am7 D D | Em Em Cmaj7 Cmaj7 | Am7 D Em Em",
      parts: [
        { i: "bell", v: 0.14, ring: 0.6, bars: [
          "E5:6 D5:2 B4:8", "-:4 G4:4 A4:4 B4:4", "G5:6 E5:2 B4:8", "-:8 A4:4 B4:4",
          "A4:4 C5:4 E5:8", "-:4 G5:4 E5:8", "D5:6 E5:2 A4:8", "-:4 F#4:4 A4:4 D5:4",
          "E5:6 D5:2 B4:8", "-:4 G4:4 B4:4 D5:4", "B5:6 G5:2 E5:8", "-:8 D5:4 E5:4",
          "E5:6 C5:2 A4:8", "-:4 D5:4 A4:4 F#4:4", "G4:4 B4:4 E5:8", R] },
        { i: "bass", v: 0.105, gate: 1, bars: [
          "E3:16", "E3:12 B2:4", "C3:16", "C3:12 G3:4", "A2:16", "A2:12 E3:4", "D3:16", "D3:16",
          "E3:16", "E3:12 B2:4", "C3:16", "C3:16", "A2:16", "D3:16", "E3:16", "E3:8 B2:8"] },
        { i: "pad", v: 0.034, bars: [p.Em, p.Em, p.Em, p.Em, p.Am, p.Am, p.D, p.D, p.Em, p.Em, p.Em, p.Em, p.Am, p.D, p.Em, p.Em] }
      ]
    };
  })();

  // "cave": A minor pentatonic. An eighth-note bass in 3+3+2, a tune that tiptoes, and a drip.
  (function () {
    function os(lo, hi) { return [lo, lo, hi, lo, lo, hi, lo, hi].join(":2 ") + ":2"; }
    var b = { Am: os("A2", "A3"), C: os("C3", "C4"), D: os("D3", "D4"), F: os("F2", "F3"), G: os("G2", "G3"),
      turn: "A2:2 A2:2 A3:2 A2:2 E3:2 E3:2 G3:2 G3:2" };
    var d = "k.h.s.h.k.k.s.h.", f = "k.h.s.h.k.k.s.ss";
    var drip = "-:10 E6:2 A5:4";
    TRACKS.cave = {
      bpm: 104, bars: 16, key: "A minor pentatonic", echo: { steps: 3, fb: 0.34, wet: 0.24 },
      chords: "Am Am C D | Am Am F G | Am Am C D | F G Am Am",
      parts: [
        { i: "nasal", v: 0.21, bars: [
          "A4:2 -:2 C5:2 A4:2 E5:4 D5:2 C5:2", "A4:6 -:2 G4:2 A4:2 -:4", "C5:2 -:2 E5:2 C5:2 G5:4 E5:2 D5:2", "D5:6 -:2 A4:2 C5:2 D5:4",
          "A4:2 -:2 C5:2 A4:2 E5:4 G5:2 E5:2", "A5:6 -:2 G5:2 E5:2 -:4", "C5:2 -:2 A4:2 C5:2 E5:4 C5:4", "D5:4 -:2 D5:2 E5:2 G5:2 -:4",
          "E4:2 -:2 A4:2 -:2 C5:2 -:2 A4:2 -:2", "E4:2 -:2 A4:2 -:2 D5:2 C5:2 A4:4", "G4:2 -:2 C5:2 -:2 E5:2 -:2 C5:2 -:2", "A4:2 -:2 D5:2 -:2 G5:2 E5:2 D5:4",
          "A5:6 G5:2 E5:4 C5:4", "G5:6 E5:2 D5:4 -:4", "C5:2 D5:2 E5:2 G5:2 A5:8", "-:4 E5:2 E5:2 -:2 C5:2 -:2 G4:2"] },
        { i: "bell", v: 0.05, ring: 0.3, bars: [R, drip, R, R, R, drip, R, R, R, drip, R, R, R, "-:12 D6:4", R, R] },
        { i: "pulsebass", v: 0.135, bars: [b.Am, b.Am, b.C, b.D, b.Am, b.Am, b.F, b.G, b.Am, b.Am, b.C, b.D, b.F, b.G, b.Am, b.turn] },
        { i: "drum", v: 0.9, bars: [d, d, d, d, d, d, d, f, d, d, d, d, d, d, d, f] }
      ]
    };
  })();

  // "boss": E minor pentatonic, quicker, with gaps in the bass so it punches. The bosses are a vet's
  // waiting room and a vacuum cleaner, so it is stern, not frightening.
  (function () {
    function rf(lo, hi) { return lo + ":2 " + lo + ":2 -:2 " + lo + ":2 " + hi + ":2 -:2 " + lo + ":2 " + hi + ":2"; }
    var b = { Em: rf("E2", "E3"), G: rf("G2", "G3"), A: rf("A2", "A3"), C: rf("C3", "C4"), D: rf("D3", "D4") };
    var p = { Em: "G3+B3+E4:16", G: "B3+D4:16", A: "A3+E4:16", C: "G3+E4:16", D: "A3+F#4:16" };
    var d = "k.h.s.hkk.h.s.h.", f = "k.h.s.hkk.s.s.ss";
    var m1 = "E5:2 E5:2 -:2 G5:2 E5:2 -:2 D5:2 B4:2";
    TRACKS.boss = {
      bpm: 110, bars: 16, key: "E minor pentatonic", echo: { steps: 2, fb: 0.2, wet: 0.14 },
      chords: "Em Em G A5 | Em Em C D | C D Em G | C D Em Em",
      parts: [
        { i: "lead", v: 0.15, gate: 0.8, bars: [
          m1, "E5:6 -:2 B4:2 D5:2 E5:4", "G5:2 G5:2 -:2 A5:2 G5:2 -:2 E5:2 D5:2", "E5:6 -:2 A4:2 B4:2 E5:4",
          m1, "D5:2 E5:2 -:2 G5:2 -:2 A5:2 -:4", "G5:6 E5:2 G5:4 E5:4", "A5:6 B5:2 A5:4 D5:4",
          "G5:2 E5:2 -:4 G5:2 E5:2 -:4", "A5:2 D5:2 -:4 A5:2 D5:2 -:4", "B4:2 D5:2 E5:2 G5:2 E5:4 -:4", "D5:2 E5:2 G5:2 A5:2 G5:4 -:4",
          "G5:2 E5:2 -:4 G5:2 E5:2 -:2 G5:2", "A5:2 D5:2 -:4 A5:2 D5:2 -:2 A5:2", "B5:8 A5:4 G5:4", "E5:2 -:2 E5:2 -:2 D5:2 B4:2 D5:2 -:2"] },
        { i: "pulsebass", v: 0.155, bars: [b.Em, b.Em, b.G, b.A, b.Em, b.Em, b.C, b.D, b.C, b.D, b.Em, b.G, b.C, b.D, b.Em, b.Em] },
        { i: "pad", v: 0.034, bars: [p.Em, p.Em, p.G, p.A, p.Em, p.Em, p.C, p.D, p.C, p.D, p.Em, p.G, p.C, p.D, p.Em, p.Em] },
        { i: "drum", v: 1, bars: [d, d, d, d, d, d, d, f, d, d, d, d, d, d, d, f] }
      ]
    };
  })();

  // "pingpong": F major, oom-pah with a swing. The G sharp is François cheating.
  (function () {
    function oom(a, c) { return a + ":4 -:4 " + c + ":4 -:4"; }
    function pah(x, y) { return "-:4 " + x + ":4 -:4 " + (y || x) + ":4"; }
    var b = { F: oom("F2", "C3"), Bb: oom("Bb2", "F2"), C: "C3:4 -:4 G2:4 D3:2 E3:2", Dm: oom("D3", "A2"), GmC: oom("G2", "C3"),
      FA: oom("A2", "C3"), Gm: oom("G2", "D3"), end: "F2:4 -:4 C3:2 F2:2 -:4" };
    var p = { F: pah("A3+C4"), Bb: pah("Bb3+D4"), C: pah("C4+E4"), Dm: pah("D4+F4"), GmC: pah("Bb3+D4", "Bb3+E4"), FA: pah("C4+F4"),
      Gm: pah("Bb3+D4"), end: "-:4 A3+C4:4 -:8" };
    var d = "k...s.h.k...s.h.";
    var m1 = "C5:2 -:2 F5:2 -:2 G#5:1 A5:1 F5:2 -:4";
    TRACKS.pingpong = {
      bpm: 108, bars: 16, key: "F major", swing: 0.16, echo: { steps: 2, fb: 0.16, wet: 0.1 },
      chords: "F F Bb C | F Dm Gm7,C7 F | Bb F/A Gm C | Bb F/A Gm,C F",
      parts: [
        { i: "reed", v: 0.12, gate: 0.72, bars: [
          m1, "G5:2 A5:2 G5:2 F5:2 D5:4 C5:4", "D5:2 -:2 F5:2 -:2 G5:2 F5:2 -:4", "E5:2 -:2 G5:2 -:2 E5:2 D5:2 C5:4",
          m1, "A5:2 G5:2 F5:2 D5:2 F5:4 D5:4", "Bb4:2 D5:2 F5:2 D5:2 C5:2 E5:2 G5:2 -:2", "F5:4 -:2 C5:2 F5:4 -:4",
          "D5:6 F5:2 D5:4 Bb4:4", "C5:6 F5:2 C5:4 A4:4", "Bb4:2 -:2 D5:2 -:2 G5:2 -:2 D5:2 -:2", "E5:2 -:2 G5:2 -:2 C5:2 D5:2 E5:2 G5:2",
          "F5:6 D5:2 F5:4 G5:4", "A5:6 F5:2 C5:4 -:4", "G5:2 F5:2 D5:2 Bb4:2 C5:2 D5:2 E5:2 G5:2", "F5:2 -:2 A5:2 -:2 F5:2 -:6"] },
        { i: "bass", v: 0.15, gate: 0.6, bars: [b.F, b.F, b.Bb, b.C, b.F, b.Dm, b.GmC, b.F, b.Bb, b.FA, b.Gm, b.C, b.Bb, b.FA, b.GmC, b.end] },
        { i: "pluck", v: 0.09, bars: [p.F, p.F, p.Bb, p.C, p.F, p.Dm, p.GmC, p.F, p.Bb, p.FA, p.Gm, p.C, p.Bb, p.FA, p.GmC, p.end] },
        { i: "drum", v: 0.9, bars: [d, d, d, d, d, d, d, d, d, d, d, d, d, d, d, "k...s.h.k.k....."] }
      ]
    };
  })();

  // "ending": C major, slow. The title theme again, twice as broad, and this time it comes home:
  // a scale down from the top (A G F, E D C), then mi re do. One soft voice, bass, a held chord,
  // and a few bell notes when the tune rests. For François.
  (function () {
    var p = { C: "G3+C4+E4:16", GB: "G3+B3+D4:16", Am: "A3+C4+E4:16", F: "A3+C4+F4:16", G: "G3+B3+D4:16", DmG: "A3+C4+F4:8 G3+B3+D4:8" };
    TRACKS.ending = {
      bpm: 72, bars: 16, key: "C major", echo: { steps: 3, fb: 0.3, wet: 0.24 },
      chords: "C G/B Am F | C/E F C/G G | C G/B Am F | C/E Dm7,G C C",
      parts: [
        { i: "flute", v: 0.16, bars: [
          "G4:4 C5:4 D5:4 E5:4", "D5:12 G4:4", "C5:8 D5:4 E5:4", "A4:12 -:4",
          "G4:4 C5:4 D5:4 E5:4", "A5:8 G5:4 F5:4", "E5:8 D5:4 C5:4", "D5:12 -:4",
          "G4:4 C5:4 D5:4 E5:4", "G5:12 D5:4", "E5:8 D5:4 C5:4", "A4:8 C5:4 D5:4",
          "G5:8 E5:4 C5:4", "D5:8 E5:4 D5:4", "C5:16", R] },
        { i: "bell", v: 0.06, ring: 0.5, bars: [R, R, R, "-:8 C6:4 A5:4", R, R, R, "-:8 G5:4 B5:4", R, R, R, R, R, R, "-:4 E5:4 G5:4 C6:4", "E6:8 -:8"] },
        { i: "bass", v: 0.13, gate: 1, bars: [
          "C3:16", "B2:16", "A2:16", "F2:16", "E2:16", "F2:16", "G2:16", "G2:12 B2:4",
          "C3:8 G3:8", "B2:8 G3:8", "A2:8 E3:8", "F2:8 C3:8", "E2:8 C3:8", "D3:8 G2:8", "C3:16", "C3:16"] },
        { i: "pad", v: 0.038, bars: [p.C, p.GB, p.Am, p.F, p.C, p.F, p.C, p.G, p.C, p.GB, p.Am, p.F, p.C, p.DmG, p.C, p.C] }
      ]
    };
  })();

  var TRACK_ALIAS = { delve: "cave", caves: "cave", dream: "cave", day: "valley", town: "valley", village: "valley",
    menu: "title", sunset: "ending", credits: "ending", ping: "pingpong", ping_pong: "pingpong" };

  // ------------------------------------------------------------------ instruments
  // a attack (s), d decay time constant, s sustain (of peak), r release, gate (part of the note that
  // sounds), lp part filter, send (how much reaches the delay), vib (vibrato depth as a fraction of
  // the pitch, on long notes only), kt (play high notes a little softer), sub (an octave-up layer so
  // the bass still reads on a phone speaker), chorus (a second oscillator this many cents away, for
  // a slow warm beat in held chords)
  var INST = {
    lead:      { wave: "pulse", a: 0.012, d: 0.16, s: 0.62, r: 0.1, gate: 0.92, lp: 2600, send: 0.26, vib: 0.0038, kt: true },
    reed:      { wave: "square", a: 0.014, d: 0.14, s: 0.6, r: 0.09, gate: 0.9, lp: 2200, send: 0.22, vib: 0.0035, kt: true },
    nasal:     { wave: "thin", a: 0.008, d: 0.1, s: 0.5, r: 0.07, gate: 0.82, lp: 2400, send: 0.3, vib: 0.0035, kt: true },
    flute:     { wave: "triangle", a: 0.045, d: 0.3, s: 0.9, r: 0.24, gate: 1, lp: 3200, send: 0.3, vib: 0.0042, kt: true },
    bass:      { wave: "triangle", a: 0.008, d: 0.25, s: 0.75, r: 0.07, gate: 0.86, lp: 900, send: 0, sub: 0.26 },
    pulsebass: { wave: "triangle", a: 0.006, d: 0.09, s: 0.55, r: 0.05, gate: 0.62, lp: 1000, send: 0, sub: 0.3 },
    pad:       { wave: "triangle", a: 0.32, d: 1, s: 1, r: 0.55, gate: 1, lp: 1500, send: 0.12, chorus: 5 },
    pluck:     { wave: "pulse", a: 0.005, d: 0.09, s: 0.12, r: 0.07, gate: 0.5, lp: 1900, send: 0.2 },
    bell:      { bell: true, lp: 6000, send: 0.4, kt: true },
    drum:      { drum: true, lp: 6500, send: 0 }
  };

  function compile(name) {
    if (cache[name]) return cache[name];
    var tr = TRACKS[name], spb = 16, step = 60 / tr.bpm / 4;
    var sw = (tr.swing || 0) * step * 2;
    var evs = [], problems = [];
    tr.parts.forEach(function (part, pi) {
      var inst = INST[part.i];
      if (!inst) { problems.push(name + ": part " + pi + " has no instrument " + part.i); return; }
      if (part.bars.length !== tr.bars) problems.push(name + ": part " + pi + " has " + part.bars.length + " bars, wants " + tr.bars);
      for (var b = 0; b < tr.bars; b++) {
        var src = part.bars[b] || "", s, at;
        if (inst.drum) {
          if (src.length !== spb) problems.push(name + ": drum bar " + (b + 1) + " is " + src.length + " steps");
          for (s = 0; s < src.length && s < spb; s++) {
            var ch = src.charAt(s);
            if (ch === ".") continue;
            var low = ch.toLowerCase();
            if ("kshot".indexOf(low) < 0) { problems.push(name + ": drum bar " + (b + 1) + " has '" + ch + "'"); continue; }
            evs.push({ s: b * spb + s, d: 1, k: low, v: ch === low ? 1 : 1.3, p: pi });
          }
          continue;
        }
        var toks = src.split(/\s+/), pos = 0;
        for (var ti = 0; ti < toks.length; ti++) {
          if (!toks[ti]) continue;
          var m = /^([^:'^]+)(?::(\d+))?(['^])?$/.exec(toks[ti]);
          if (!m) { problems.push(name + ": part " + pi + " bar " + (b + 1) + " cannot read '" + toks[ti] + "'"); continue; }
          var len = m[2] ? +m[2] : 4;
          if (m[1] !== "-") {
            var ns = m[1].split("+").map(midi), ok = true;
            for (var ni = 0; ni < ns.length; ni++) if (!(ns[ni] === ns[ni])) ok = false;
            if (!ok) problems.push(name + ": part " + pi + " bar " + (b + 1) + " has a bad note in '" + toks[ti] + "'");
            else evs.push({ s: b * spb + pos, d: len, n: ns, v: m[3] === "'" ? 0.6 : m[3] === "^" ? 1.25 : 1, p: pi });
          }
          pos += len;
        }
        if (pos !== spb) problems.push(name + ": part " + pi + " (" + part.i + ") bar " + (b + 1) + " adds up to " + pos + " of " + spb);
      }
    });
    for (var i = 0; i < evs.length; i++) {
      var e = evs[i], swung = e.s % 4 === 2;
      e.t = e.s * step + (swung ? sw : 0);        // the off-beat eighths lean back a little
      e.len = Math.max(0.03, e.d * step - (swung ? sw : 0));
    }
    evs.sort(function (a, b) { return a.t - b.t || a.p - b.p; });
    if (problems.length) warn(problems.join("; "));
    cache[name] = { name: name, bpm: tr.bpm, bars: tr.bars, key: tr.key, chords: tr.chords, step: step, dur: tr.bars * spb * step,
      events: evs, problems: problems, track: tr };
    return cache[name];
  }

  // ------------------------------------------------------------------ the graph
  function softWave(duty, soft) {
    // a band-limited pulse with the top harmonics rolled off: a chip voice heard through a blanket
    var n = 20, re = new Float32Array(n + 1), im = new Float32Array(n + 1);
    for (var k = 1; k <= n; k++) re[k] = (2 / (k * Math.PI)) * Math.sin(k * Math.PI * duty) / (1 + Math.pow(k / soft, 2));
    return ctx.createPeriodicWave(re, im);
  }
  function setWave(osc, kind) {
    if (waves[kind]) { osc.setPeriodicWave(waves[kind]); return; }
    osc.type = kind === "pulse" || kind === "thin" ? "square" : kind;
  }

  // straight up to 0.7, then an easy bend that never reaches 1
  var LIMIT_IN = 4, KNEE = 0.7;
  function softTop(x) { var a = Math.abs(x); return a <= KNEE ? x : (x < 0 ? -1 : 1) * (KNEE + (0.98 - KNEE) * Math.tanh((a - KNEE) / (0.98 - KNEE))); }
  var gate = null, sleepT = null;
  function openGate() {
    var now = ctx.currentTime;
    try { var g0 = gate.gain.value; gate.gain.cancelScheduledValues(now); gate.gain.setValueAtTime(g0, now); gate.gain.linearRampToValueAtTime(1, now + 0.04); } catch (e) {}
  }
  function build() {
    // (a slightly deeper buffer than the least there is: a heavy frame must not starve the speakers)
    try { ctx = new AC({ latencyHint: "balanced" }); } catch (e) { ctx = new AC(); }
    master = ctx.createGain();
    master.gain.value = MASTER;
    // The gate is shut, softly, before the clock is stopped and opened, softly, after it runs again: a sound
    // cut in the middle of a wave is a click. The limiter is the last thing before the speakers: whatever a
    // busy floor adds up to, it bends over instead of being chopped off flat at the top.
    gate = ctx.createGain(); gate.gain.value = 1;
    var top = gate;
    if (ctx.createWaveShaper) {
      var lim = ctx.createWaveShaper(), cv = new Float32Array(2049), li, lx;
      for (li = 0; li < cv.length; li++) { lx = (li / 1024 - 1) * LIMIT_IN; cv[li] = softTop(lx); }
      lim.curve = cv;
      var pre = ctx.createGain(); pre.gain.value = 1 / LIMIT_IN;
      gate.connect(pre); pre.connect(lim); lim.connect(ctx.destination);
    } else gate.connect(ctx.destination);
    master.connect(top);
    var head = master;
    if (ctx.createDynamicsCompressor) {
      comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -16; comp.knee.value = 12; comp.ratio.value = 6;
      comp.attack.value = 0.005; comp.release.value = 0.25;
      comp.connect(master);
      head = comp;
    }
    var mlp = ctx.createBiquadFilter();           // the whole band sits under a soft lid
    mlp.type = "lowpass"; mlp.frequency.value = 5200; mlp.Q.value = 0.5;
    mlp.connect(head);
    musicBus = ctx.createGain(); musicBus.gain.value = 0; musicBus.connect(mlp);

    var slp = ctx.createBiquadFilter();
    slp.type = "lowpass"; slp.frequency.value = 7000; slp.Q.value = 0.5;
    slp.connect(head);
    sfxBus = ctx.createGain(); sfxBus.gain.value = 0; sfxBus.connect(slp);
    sfxDry = ctx.createGain(); sfxDry.connect(sfxBus);
    sfxEcho = ctx.createGain(); sfxEcho.connect(sfxBus);
    var send = ctx.createGain(), dl = ctx.createDelay(1), dlp = ctx.createBiquadFilter(), fb = ctx.createGain(), wet = ctx.createGain();
    send.gain.value = 0.5; dl.delayTime.value = 0.21; fb.gain.value = 0.3; wet.gain.value = 0.45;
    dlp.type = "lowpass"; dlp.frequency.value = 2400;
    sfxEcho.connect(send); send.connect(dl); dl.connect(dlp); dlp.connect(wet); wet.connect(sfxBus);
    dlp.connect(fb); fb.connect(dl);

    var len = Math.floor(ctx.sampleRate * 1.5);
    noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
    var data = noiseBuf.getChannelData(0);
    for (var i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;

    waves = {};
    if (ctx.createPeriodicWave) {
      try {
        waves.pulse = softWave(0.25, 9);
        waves.square = softWave(0.5, 9);
        waves.thin = softWave(0.125, 10);
      } catch (e) { waves = {}; }
    }
  }

  // ------------------------------------------------------------------ voices
  function ktrack(f) { return clamp(Math.pow(523.25 / f, 0.3), 0.72, 1.18); }

  function vibrato(osc, f, t, end, depth, rate) {
    var l = ctx.createOscillator(), lg = ctx.createGain();
    l.frequency.setValueAtTime(rate, t);
    lg.gain.setValueAtTime(0, t);
    lg.gain.setValueAtTime(0, t + 0.16);
    lg.gain.linearRampToValueAtTime(f * depth, t + 0.42);
    l.connect(lg); lg.connect(osc.frequency);
    l.start(t); l.stop(end);
  }

  function voiceTone(bus, part, inst, ev, t) {
    var gate = part.gate !== undefined ? part.gate : inst.gate;
    var on = Math.max(ev.len * gate, 0.03);
    var base = part.v * ev.v * rnd(0.94, 1.04);
    for (var i = 0; i < ev.n.length; i++) {
      var f = mtof(ev.n[i]);
      var peak = base * (inst.kt ? ktrack(f) : 1) * (inst.chorus ? 0.55 : 1);
      var osc = ctx.createOscillator(), g = ctx.createGain(), gp = g.gain;
      setWave(osc, inst.wave);
      osc.frequency.setValueAtTime(f, t);
      var off = t + Math.max(on, inst.a + 0.01), end = off + inst.r * 2 + 0.02;
      gp.setValueAtTime(0, t);
      gp.linearRampToValueAtTime(peak, t + inst.a);
      if (inst.s < 1) gp.setTargetAtTime(peak * inst.s, t + inst.a, inst.d);
      gp.setTargetAtTime(0, off, inst.r / 3);
      if (inst.vib && on >= 0.42) vibrato(osc, f, t, end, inst.vib, 5.1);
      osc.connect(g); g.connect(bus);
      osc.start(t); osc.stop(end);
      if (inst.chorus) {
        var oc = ctx.createOscillator(), cents = Math.pow(2, inst.chorus / 1200);
        setWave(oc, inst.wave);
        osc.frequency.setValueAtTime(f / cents, t);
        oc.frequency.setValueAtTime(f * cents, t);
        oc.connect(g);
        oc.start(t); oc.stop(end);
      }
      if (inst.sub) {
        var o2 = ctx.createOscillator(), g2 = ctx.createGain();
        setWave(o2, "square");
        o2.frequency.setValueAtTime(f * 2, t);
        g2.gain.setValueAtTime(inst.sub, t);
        o2.connect(g2); g2.connect(g);
        o2.start(t); o2.stop(end);
      }
    }
  }

  var BELL = [[1, 1, 1], [2, 0.26, 0.5], [3, 0.09, 0.28]];   // partial: ratio, level, how long it rings
  function voiceBell(bus, part, inst, ev, t) {
    var ring = part.ring || 0.45;
    var base = part.v * ev.v * rnd(0.92, 1.04);
    for (var i = 0; i < ev.n.length; i++) {
      var f = mtof(ev.n[i]), peak = base * ktrack(f);
      for (var k = 0; k < BELL.length; k++) {
        var osc = ctx.createOscillator(), g = ctx.createGain(), tau = ring * BELL[k][2];
        osc.frequency.setValueAtTime(f * BELL[k][0], t);
        g.gain.setValueAtTime(0, t);
        g.gain.linearRampToValueAtTime(peak * BELL[k][1], t + 0.005);
        g.gain.setTargetAtTime(0, t + 0.005, tau);
        osc.connect(g); g.connect(bus);
        osc.start(t); osc.stop(t + 0.01 + tau * 6);
      }
    }
  }

  function voiceDrum(bus, part, ev, t) {
    var v = part.v * ev.v, k = ev.k;
    if (k === "k") {            // a soft felt kick
      var o = ctx.createOscillator(), g = ctx.createGain();
      o.frequency.setValueAtTime(160, t);
      o.frequency.exponentialRampToValueAtTime(47, t + 0.09);
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(0.24 * v, t + 0.004);
      g.gain.setTargetAtTime(0, t + 0.02, 0.045);
      o.connect(g); g.connect(bus);
      o.start(t); o.stop(t + 0.32);
    } else if (k === "s") {     // a rim tap: a breath of noise and a small knock
      hiss(bus, t, 0.08, 0.12 * v, { type: "bandpass", f: 1700, q: 0.9, a: 0.002 });
      blip(bus, "triangle", t, 196, 0.045, 0.07 * v, { to: 150, a: 0.002 });
    } else if (k === "h") {     // shaker
      hiss(bus, t, 0.035, 0.06 * v * rnd(0.75, 1.1), { type: "bandpass", f: 5200, q: 1.1, a: 0.003 });
    } else if (k === "o") {
      hiss(bus, t, 0.11, 0.05 * v, { type: "bandpass", f: 4600, q: 1, a: 0.012 });
    } else if (k === "t") {
      blip(bus, "sine", t, 920, 0.035, 0.05 * v, { a: 0.002 });
    }
  }

  // The two building blocks of every effect: a pitched blip and a breath of filtered noise.
  // Each rises to `vol` in `a` seconds, optionally holds, and has died away by `dur`.
  function shape(gp, t, dur, vol, a, hold) {
    var tau = Math.max(0.004, (dur - a - hold) / 4.5);
    gp.setValueAtTime(0, t);
    gp.linearRampToValueAtTime(vol, t + a);
    gp.setTargetAtTime(0, t + a + hold, tau);
    return t + dur + tau;
  }
  function fq(f) { return clamp(f, 24, 11000); }

  function blip(dest, wave, t, f, dur, vol, o) {
    o = o || {};
    var osc = ctx.createOscillator(), g = ctx.createGain();
    setWave(osc, wave);
    osc.frequency.setValueAtTime(fq(f), t);
    if (o.to) osc.frequency.exponentialRampToValueAtTime(fq(o.to), t + (o.slide || dur));
    var end = shape(g.gain, t, dur, vol, o.a || 0.005, o.hold || 0);
    if (o.vib) vibrato(osc, f, t, end, o.vib, o.rate || 5.5);
    osc.connect(g); g.connect(dest);
    osc.start(t); osc.stop(end);
    return osc;
  }

  function hiss(dest, t, dur, vol, o) {
    o = o || {};
    var src = ctx.createBufferSource(), flt = ctx.createBiquadFilter(), g = ctx.createGain();
    src.buffer = noiseBuf; src.loop = true;
    flt.type = o.type || "bandpass";
    flt.frequency.setValueAtTime(fq(o.f || 1000), t);
    if (o.to) flt.frequency.exponentialRampToValueAtTime(fq(o.to), t + (o.slide || dur));
    flt.Q.setValueAtTime(o.q || 0.8, t);
    var end = shape(g.gain, t, dur, vol, o.a || 0.004, o.hold || 0);
    src.connect(flt); flt.connect(g); g.connect(dest);
    src.start(t, Math.random()); src.stop(end);
  }

  // ------------------------------------------------------------------ the music player
  function makePlayer(name, when) {
    var c = compile(name), tr = c.track, e = tr.echo || { steps: 3, fb: 0.25, wet: 0.2 };
    // booked: it has put at least one note on the clock. lay: key -> {g: the gains of its parts, off: when it falls silent}
    var p = { name: name, c: c, i: 0, loop: 0, origin: when, dying: false, endAt: 0, spent: false, buses: [], nodes: [], booked: false, lay: {} };
    // heard a moment ago: on it goes, from the next bar line after the place where it stopped
    var m = memo[name], bar = 16 * c.step;
    if (m && nowMs() - m.at < MEMO_MS && !fromTop(name)) {
      var b = Math.ceil(m.pos / bar - 1e-6) % tr.bars;
      while (p.i < c.events.length && c.events[p.i].s < b * 16) p.i++;
      if (p.i >= c.events.length) p.i = b = 0;   // (nothing after that line: round to the top)
      p.origin = when - b * bar;
    }
    p.out = ctx.createGain();
    p.out.gain.setValueAtTime(tr.vol ? clamp(tr.vol, 0.6, 1) : 1, ctx.currentTime);
    p.out.connect(musicBus);
    var send = ctx.createGain(), dl = ctx.createDelay(1.5), lp = ctx.createBiquadFilter(), fb = ctx.createGain(), wet = ctx.createGain();
    dl.delayTime.value = Math.min(1.4, e.steps * c.step);      // echoes land on the grid (3 steps = a dotted eighth)
    lp.type = "lowpass"; lp.frequency.value = 1900;
    fb.gain.value = e.fb; wet.gain.value = e.wet;
    send.connect(dl); dl.connect(lp); lp.connect(wet); wet.connect(p.out);
    lp.connect(fb); fb.connect(dl);
    p.nodes.push(p.out, send, dl, lp, fb, wet);
    for (var i = 0; i < tr.parts.length; i++) {
      var part = tr.parts[i], inst = INST[part.i], bus = ctx.createBiquadFilter();
      bus.type = "lowpass"; bus.frequency.value = part.lp || inst.lp; bus.Q.value = 0.6;
      p.nodes.push(bus);
      p.buses.push(bus);
      if (part.layer) {
        // (the echo is taken after this gain, or a silent layer would still be heard in it)
        var on = !!layersOn[name + "/" + part.layer], lg = ctx.createGain(), lay = p.lay[part.layer] || (p.lay[part.layer] = { g: [], off: on ? Infinity : 0 });
        lg.gain.setValueAtTime(on ? 1 : 0, ctx.currentTime);
        lay.g.push(lg.gain);
        bus.connect(lg); p.nodes.push(lg);
        bus = lg;
      }
      bus.connect(p.out);
      var amt = part.send !== undefined ? part.send : inst.send;
      if (amt > 0) {
        var sg = ctx.createGain();
        sg.gain.value = amt;
        bus.connect(sg); sg.connect(send);
        p.nodes.push(sg);
      }
    }
    return p;
  }
  function fromTop(name) { return own(FROM_TOP, name) || !!TRACKS[name].top || !!TRACKS[name].once; }

  function dispose(p) {
    for (var i = 0; i < p.nodes.length; i++) { try { p.nodes[i].disconnect(); } catch (e) {} }
    p.nodes = []; p.buses = [];
  }

  function tick() {
    if (!ctx || !players.length) { stopTimer(); return; }
    var now = ctx.currentTime, horizon = now + LOOKAHEAD;
    for (var pi = players.length - 1; pi >= 0; pi--) {
      var p = players[pi], evs = p.c.events;
      if (!evs.length || (p.dying && now > p.endAt + 0.6)) { dispose(p); players.splice(pi, 1); continue; }
      if (p.spent) {
        // played its one time to the end: from here nothing is wanted, until the game asks for the next tune
        if (!p.dying && now >= p.origin + p.c.dur) { p.dying = true; p.endAt = now; playing = null; if (want === p.name) want = null; }
        continue;
      }
      for (var guard = 0; guard < 300; guard++) {
        var ev = evs[p.i];
        var t = p.origin + p.loop * p.c.dur + ev.t;
        if (t >= horizon || (p.dying && t >= p.endAt)) break;
        // If the timer stalled (a long frame, a throttled tab) never book a note in the past and
        // never play catch-up: the whole tune simply slips later by however long we were away.
        if (t < now + 0.004) { var slip = now + 0.03 - t; p.origin += slip; t += slip; }
        var part = p.c.track.parts[ev.p], inst = INST[part.i], bus = p.buses[ev.p];
        // a layer that has gone quiet (or has not come in) costs nothing: its notes are passed over
        var mute = part.layer && t >= p.lay[part.layer].off;
        // a note that cannot be made is skipped: it must not throw out of the timer every 25ms
        if (!mute) try {
          if (inst.drum) voiceDrum(bus, part, ev, t);
          else if (inst.bell) voiceBell(bus, part, inst, ev, t);
          else voiceTone(bus, part, inst, ev, t);
        } catch (e) { oops(e); }
        if (!mute) {
          dev.notes++;
          if (!p.booked) { p.booked = true; if (audio.onHeard && !p.dying) try { audio.onHeard(p.name); } catch (e2) { oops(e2); } }
        }
        if (++p.i >= evs.length) { p.i = 0; p.loop++; if (p.c.track.once) { p.spent = true; break; } }
      }
    }
    if (!players.length) stopTimer();
  }

  function startTimer() { if (timer === null && players.length && !hidden) timer = window.setInterval(tick, TICK_MS); }
  function stopTimer() { if (timer !== null) { window.clearInterval(timer); timer = null; } }

  // Make what is sounding match what is wanted.
  function sync() {
    if (!ctx) return;
    var target = musicOn && unlocked ? want : null;
    if (target === playing) return;
    var now = ctx.currentTime, i;
    // A player that has not booked a note yet is silent, so it can go at once. (Otherwise tracks
    // swapped faster than they fade, or swapped while the clock stands still, would pile up.)
    for (i = players.length - 1; i >= 0; i--) {
      if (!players[i].booked) { dispose(players[i]); players.splice(i, 1); }
    }
    var had = players.length > 0;
    for (i = 0; i < players.length; i++) {
      var p = players[i];
      if (p.dying) continue;
      p.dying = true; p.endAt = now + FADE;
      memo[p.name] = { pos: Math.max(0, now - p.origin) % p.c.dur, at: nowMs() };
      p.out.gain.setTargetAtTime(0, now, FADE / 4);
    }
    playing = target;
    if (target) {
      players.push(makePlayer(target, now + (had ? GAP : 0.08)));
      startTimer();
      if (!hidden) tick();
    }
  }

  function resume() {
    askedAt = nowMs();
    try { var pr = ctx.resume(); if (pr && pr.catch) pr.catch(function () {}); } catch (e) {}
  }

  // Run the context only while there is something to hear: not in a hidden tab, not with both
  // switches off. A suspended context freezes its clock, so music picks up exactly where it stopped.
  function power() {
    if (!ctx) return;
    if (unlocked && !hidden && (soundOn || musicOn)) {
      // a suspend we asked for a moment ago may not have landed yet: the state still reads
      // "running" and would go quiet behind our back, so after a sleep always ask
      var was = asleep;
      asleep = false;
      if (sleepT !== null) { window.clearTimeout(sleepT); sleepT = null; }
      if (was || ctx.state !== "running") { openGate(); resume(); }
      startTimer();
    } else {
      stopTimer();
      if (!asleep && ctx.suspend) {           // asked once, even if a resume is still on its way
        asleep = true;
        var t0 = ctx.currentTime;
        try { var g1 = gate.gain.value; gate.gain.cancelScheduledValues(t0); gate.gain.setValueAtTime(g1, t0); gate.gain.linearRampToValueAtTime(0, t0 + 0.03); } catch (e) {}
        sleepT = window.setTimeout(function () {
          sleepT = null;
          if (!asleep) return;
          try { var pr = ctx.suspend(); if (pr && pr.catch) pr.catch(function () {}); } catch (e) {}
        }, 60);
      }
    }
  }

  function setBus(node, v, instant) {
    var now = ctx.currentTime;
    try { node.gain.cancelScheduledValues(now); } catch (e) {}
    if (instant) node.gain.setValueAtTime(v, now);       // from silence there is nothing to click
    else node.gain.setTargetAtTime(v, now, 0.03);
  }

  function onVisibility() {
    var h = !!document.hidden;
    if (h === hidden) return;
    hidden = h;
    if (!ctx) return;
    if (hidden && !ctx.suspend) setBus(musicBus, 0);            // very old browsers: just mute
    else if (!hidden && !ctx.suspend) setBus(musicBus, musicOn ? MUSIC : 0);
    power();
    if (!hidden && players.length) tick();
  }

  // ------------------------------------------------------------------ sound effects
  // Each is fn(t, p, v): start time, pitch multiplier, volume multiplier. D is the dry bus, E the
  // bus with a little echo. gap is the least time between two plays, jit the random pitch spread,
  // len roughly how long it rings, low marks sounds that are dropped first when a lot is going on.
  // snap keeps tuned effects in tune with the music whatever pitch the game asks for: "key" moves
  // them only by fourths, fifths and octaves (a C arpeggio becomes an F or a G one), "semi" rounds
  // to the nearest semitone.
  var D, E;
  var NOTE = {};
  ["C4", "E4", "G4", "A4", "C5", "D5", "E5", "G5", "A5", "C6", "D6", "E6"].forEach(function (n) { NOTE[n] = hz(n); });

  var FX = {
    // The signature. A voiced chirp that lifts for an instant and then falls ("wu"), sung through a
    // moving vowel filter, with a puff of breath on the end ("f"). Low pitch is slower and rounder.
    bark: { gap: 0.05, jit: 0.035, len: 0.25, fn: function (t, p, v) {
      var k = Math.pow(p, -0.4), L = 0.105 * k, f = 470 * p, vow = Math.sqrt(p);
      var flt = ctx.createBiquadFilter(), g = ctx.createGain();
      flt.type = "bandpass"; flt.Q.setValueAtTime(1.1, t);
      flt.frequency.setValueAtTime(fq(520 * vow), t);
      flt.frequency.linearRampToValueAtTime(fq(1150 * vow), t + L * 0.3);
      flt.frequency.linearRampToValueAtTime(fq(600 * vow), t + L);
      var end = shape(g.gain, t, L, 0.42 * v, 0.007, L * 0.3);
      flt.connect(g); g.connect(D);
      var a = ctx.createOscillator(), b = ctx.createOscillator();
      setWave(a, "pulse");
      b.type = "triangle";
      a.frequency.setValueAtTime(fq(f * 0.82), t);
      a.frequency.linearRampToValueAtTime(fq(f * 1.22), t + L * 0.18);
      a.frequency.exponentialRampToValueAtTime(fq(f * 0.52), t + L);
      b.frequency.setValueAtTime(fq(f * 0.41), t);
      b.frequency.linearRampToValueAtTime(fq(f * 0.61), t + L * 0.18);
      b.frequency.exponentialRampToValueAtTime(fq(f * 0.26), t + L);
      a.connect(flt); b.connect(flt);
      a.start(t); b.start(t); a.stop(end); b.stop(end);
      hiss(D, t, 0.03, 0.04 * v, { f: 1500 * vow, q: 1, a: 0.009 });
      hiss(D, t + L * 0.55, 0.065 * k, 0.13 * v, { f: 1500 * vow, to: 850 * vow, q: 0.8, a: 0.012 });
    } },
    // typewriter chatter: one soft blip per few letters, at the speaker's pitch
    talk: { gap: 0.045, jit: 0.07, len: 0.06, low: true, fn: function (t, p, v) {
      blip(D, "square", t, 430 * p, 0.045, 0.06 * v, { a: 0.004 });
    } },
    next: { gap: 0.05, jit: 0.02, len: 0.15, snap: "key", fn: function (t, p, v) {
      blip(D, "triangle", t, 660 * p, 0.05, 0.15 * v);
      blip(D, "triangle", t + 0.05, 990 * p, 0.08, 0.13 * v);
    } },
    select: { gap: 0.04, jit: 0.015, len: 0.2, snap: "key", fn: function (t, p, v) {
      blip(D, "pulse", t, NOTE.G5 * p, 0.05, 0.13 * v);
      blip(D, "pulse", t + 0.055, NOTE.C6 * p, 0.11, 0.12 * v);
    } },
    move: { gap: 0.03, jit: 0.02, len: 0.05, low: true, fn: function (t, p, v) {
      blip(D, "triangle", t, 880 * p, 0.032, 0.1 * v, { a: 0.003 });
    } },
    back: { gap: 0.04, jit: 0.015, len: 0.2, snap: "key", fn: function (t, p, v) {
      blip(D, "triangle", t, NOTE.E5 * p, 0.05, 0.15 * v);
      blip(D, "triangle", t + 0.055, NOTE.C5 * p, 0.1, 0.15 * v);
    } },
    // a polite "uh-uh"
    nope: { gap: 0.12, jit: 0.02, len: 0.25, fn: function (t, p, v) {
      blip(D, "square", t, 165 * p, 0.07, 0.1 * v, { hold: 0.03 });
      blip(D, "square", t + 0.1, 156 * p, 0.09, 0.1 * v, { hold: 0.03 });
    } },
    coin: { gap: 0.04, jit: 0.004, len: 0.3, snap: "semi", fn: function (t, p, v) {
      blip(D, "triangle", t, NOTE.A5 * p, 0.06, 0.14 * v, { a: 0.01 });
      blip(D, "triangle", t + 0.05, NOTE.E6 * p, 0.24, 0.13 * v, { a: 0.01 });
    } },
    pick: { gap: 0.04, jit: 0.03, len: 0.12, fn: function (t, p, v) {
      blip(D, "triangle", t, 520 * p, 0.085, 0.16 * v, { to: 1040 * p, slide: 0.06 });
    } },
    dig: { gap: 0.08, jit: 0.06, len: 0.25, fn: function (t, p, v) {
      hiss(D, t, 0.075, 0.17 * v, { f: 950 * p, to: 380 * p, q: 1.2, a: 0.008 });
      hiss(D, t + 0.095, 0.085, 0.15 * v, { f: 820 * p, to: 320 * p, q: 1.2, a: 0.008 });
      blip(D, "sine", t + 0.095, 110 * p, 0.07, 0.14 * v, { to: 62 * p });
    } },
    plant: { gap: 0.06, jit: 0.04, len: 0.2, fn: function (t, p, v) {
      blip(D, "sine", t, 200 * p, 0.09, 0.18 * v, { to: 95 * p });
      hiss(D, t, 0.04, 0.05 * v, { type: "lowpass", f: 700 });
      blip(D, "triangle", t + 0.06, 620 * p, 0.07, 0.06 * v, { to: 930 * p });
    } },
    water: { gap: 0.1, jit: 0.04, len: 0.4, fn: function (t, p, v) {
      hiss(D, t, 0.3, 0.05 * v, { type: "highpass", f: 2600, a: 0.05, hold: 0.1 });
      for (var i = 0; i < 5; i++) {
        var f = rnd(900, 1600) * p;
        blip(D, "sine", t + 0.02 + i * 0.05 + rnd(0, 0.015), f, 0.04, 0.075 * v, { to: f * 1.5, a: 0.004 });
      }
    } },
    harvest: { gap: 0.06, jit: 0.012, len: 0.4, snap: "key", fn: function (t, p, v) {
      hiss(D, t, 0.025, 0.06 * v, { f: 2200, q: 1 });
      blip(D, "pulse", t, NOTE.C5 * p, 0.07, 0.11 * v);
      blip(D, "pulse", t + 0.055, NOTE.E5 * p, 0.07, 0.11 * v);
      blip(D, "pulse", t + 0.11, NOTE.G5 * p, 0.2, 0.11 * v);
    } },
    splash: { gap: 0.1, jit: 0.05, len: 0.5, fn: function (t, p, v) {
      hiss(D, t, 0.34, 0.24 * v, { type: "lowpass", f: 2600 * p, to: 480 * p, q: 0.7, a: 0.012 });
      for (var i = 0; i < 3; i++) {
        var f = rnd(700, 1300) * p;
        blip(D, "sine", t + 0.13 + i * 0.07 + rnd(0, 0.02), f, 0.045, 0.07 * v, { to: f * 1.6, a: 0.004 });
      }
    } },
    heart: { gap: 0.08, jit: 0.005, len: 0.6, snap: "key", fn: function (t, p, v) {
      blip(E, "triangle", t, NOTE.G5 * p, 0.13, 0.1 * v, { a: 0.012 });
      blip(E, "triangle", t + 0.12, NOTE.C6 * p, 0.36, 0.095 * v, { a: 0.012, hold: 0.08, vib: 0.005 });
      blip(E, "sine", t + 0.12, NOTE.E5 * p, 0.3, 0.05 * v, { a: 0.02, hold: 0.06 });
    } },
    // a tibbie comes home: da da da DAAA
    join: { gap: 0.3, jit: 0, len: 1.2, snap: "key", fn: function (t, p, v) {
      var ns = [NOTE.C5, NOTE.E5, NOTE.G5, NOTE.C6], i;
      for (i = 0; i < 4; i++) {
        var last = i === 3, at = t + i * 0.105;
        blip(E, "pulse", at, ns[i] * p, last ? 0.55 : 0.1, 0.085 * v, last ? { hold: 0.2, vib: 0.005 } : null);
        blip(E, "triangle", at, ns[i] * p / 2, last ? 0.55 : 0.1, 0.1 * v, last ? { hold: 0.2 } : null);
      }
      blip(E, "triangle", t + 0.315, NOTE.E5 * p, 0.5, 0.06 * v, { a: 0.02, hold: 0.18 });
      blip(E, "triangle", t + 0.315, NOTE.G5 * p, 0.5, 0.05 * v, { a: 0.02, hold: 0.18 });
    } },
    // new land opens: a soft run up the pentatonic scale with the notes left ringing
    unlock: { gap: 0.3, jit: 0, len: 1.3, snap: "key", fn: function (t, p, v) {
      var ns = [NOTE.C5, NOTE.D5, NOTE.E5, NOTE.G5, NOTE.A5, NOTE.C6, NOTE.D6, NOTE.E6];
      for (var i = 0; i < ns.length; i++) {
        blip(E, "sine", t + i * 0.052, ns[i] * p, 0.5, 0.05 * v, { a: 0.008 });
        blip(E, "triangle", t + i * 0.052, ns[i] * p, 0.12, 0.03 * v, { a: 0.006 });
      }
      hiss(E, t, 0.55, 0.02 * v, { type: "bandpass", f: 2400, to: 5200, q: 1.2, a: 0.3 });
    } },
    step: { gap: 0.1, jit: 0.12, len: 0.05, low: true, fn: function (t, p, v) {
      hiss(D, t, 0.03, 0.08 * v, { type: "lowpass", f: 620 * p, a: 0.003 });
      blip(D, "sine", t, 170 * p, 0.03, 0.05 * v, { to: 100 * p, a: 0.003 });
    } },
    // a prayer wheel: a small low bell, slightly out of tune with itself, left to ring
    spin: { gap: 0.12, jit: 0.004, len: 3, wheel: true, fn: function (t, p, v) {
      var f = p, parts = [[1, 0.11, 3.2], [1.006, 0.05, 3.2], [2, 0.05, 2], [2.76, 0.04, 1.2], [5.4, 0.016, 0.4]];
      for (var i = 0; i < parts.length; i++) blip(E, "sine", t, f * parts[i][0], parts[i][2], parts[i][1] * v, { a: 0.006 });
      hiss(D, t, 0.03, 0.02 * v, { f: 1200, q: 1 });
    } },
    sniff: { gap: 0.15, jit: 0.06, len: 0.25, fn: function (t, p, v) {
      hiss(D, t, 0.075, 0.13 * v, { f: 2200 * p, q: 0.8, a: 0.022 });
      hiss(D, t + 0.105, 0.085, 0.15 * v, { f: 2700 * p, q: 0.8, a: 0.022 });
    } },
    // the burner of a hot-air balloon somewhere overhead
    balloon: { gap: 0.6, jit: 0.05, len: 1.2, fn: function (t, p, v) {
      hiss(D, t, 1.05, 0.24 * v, { type: "lowpass", f: 170 * p, to: 520 * p, slide: 0.4, q: 0.9, a: 0.2, hold: 0.35 });
      hiss(D, t + 0.1, 0.8, 0.03 * v, { type: "bandpass", f: 2600, q: 0.6, a: 0.25, hold: 0.2 });
      // a low hum under it, fluttering the way a flame does
      var o = ctx.createOscillator(), g = ctx.createGain(), trem = ctx.createGain(), l = ctx.createOscillator(), lg = ctx.createGain();
      o.frequency.setValueAtTime(fq(60 * p), t);
      o.frequency.linearRampToValueAtTime(fq(52 * p), t + 1);
      var end = shape(g.gain, t, 1.05, 0.13 * v, 0.22, 0.35);
      trem.gain.setValueAtTime(0.75, t);
      l.frequency.setValueAtTime(11, t);
      lg.gain.setValueAtTime(0.25, t);
      l.connect(lg); lg.connect(trem.gain);
      o.connect(g); g.connect(trem); trem.connect(D);
      o.start(t); l.start(t); o.stop(end); l.stop(end);
    } },
    // (heard several times a second on a deep floor: it starts softly and has no sharp hiss on it, or it is a click)
    pop: { gap: 0.06, jit: 0.08, len: 0.1, fn: function (t, p, v) {
      blip(D, "sine", t, 820 * p, 0.085, 0.19 * v, { to: 230 * p, slide: 0.06, a: 0.009 });
      hiss(D, t, 0.05, 0.05 * v, { type: "lowpass", f: 1100, a: 0.012 });
    } },
    // a clap and a short roll, not a storm: in the caves it can come often
    thunder: { gap: 0.45, jit: 0.08, len: 1.2, fn: function (t, p, v) {
      hiss(D, t, 1, 0.28 * v, { type: "lowpass", f: 900 * p, to: 90, slide: 0.7, q: 0.6, a: 0.014 });
      hiss(D, t + 0.08, 1, 0.2 * v, { type: "lowpass", f: 150 * p, q: 0.7, a: 0.2, hold: 0.15 });
      blip(D, "sine", t, 52 * p, 0.6, 0.1 * v, { to: 38 * p, a: 0.03, hold: 0.12 });
    } },
    // courage knocked: a bonk, not an ouch
    hurt: { gap: 0.12, jit: 0.04, len: 0.2, fn: function (t, p, v) {
      blip(D, "triangle", t, 392 * p, 0.16, 0.15 * v, { to: 196 * p, slide: 0.13 });
      hiss(D, t, 0.04, 0.05 * v, { type: "lowpass", f: 700, a: 0.01 });
    } },
    levelup: { gap: 0.3, jit: 0, len: 1.2, snap: "key", fn: function (t, p, v) {
      var ns = [NOTE.C5, NOTE.E5, NOTE.G5, NOTE.C6, NOTE.E6], i;
      for (i = 0; i < ns.length; i++) blip(E, "pulse", t + i * 0.058, ns[i] * p, 0.09, 0.08 * v);
      var at = t + ns.length * 0.058;
      blip(E, "triangle", at, NOTE.G5 * p, 0.6, 0.07 * v, { a: 0.01, hold: 0.2, vib: 0.004 });
      blip(E, "triangle", at, NOTE.C6 * p, 0.6, 0.07 * v, { a: 0.01, hold: 0.2, vib: 0.004 });
      blip(E, "sine", at, NOTE.E6 * p, 0.6, 0.05 * v, { a: 0.01, hold: 0.2 });
    } },
    // a good card has come up: a quick run of high bells
    rare: { gap: 0.12, jit: 0, len: 0.8, snap: "key", fn: function (t, p, v) {
      var ns = [NOTE.G5, NOTE.C6, NOTE.E6], i;
      for (i = 0; i < 3; i++) blip(E, "sine", t + 0.05 + i * 0.06, ns[i] * p, 0.35, 0.09 * v, { a: 0.004, hold: 0.05 });
      blip(E, "triangle", t + 0.23, NOTE.C6 * 2 * p, 0.5, 0.05 * v, { a: 0.006, hold: 0.1, vib: 0.004 });
    } },
    // a plate of armor takes a bump: a small bright clank
    clank: { gap: 0.1, jit: 0.02, len: 0.35, fn: function (t, p, v) {
      blip(D, "square", t, 1480 * p, 0.05, 0.06 * v, { to: 1180 * p });
      blip(E, "triangle", t, 2210 * p, 0.22, 0.09 * v, { a: 0.002 });
      hiss(D, t, 0.03, 0.12 * v, { f: 3200, q: 1.4, a: 0.002 });
    } },
    // taking a card, by its colour. Good: a soft pop with a note on it
    card1: { gap: 0.1, jit: 0.01, len: 0.3, snap: "key", fn: function (t, p, v) {
      blip(D, "sine", t, 300 * p, 0.09, 0.2 * v, { to: 620 * p, slide: 0.05 });
      blip(D, "triangle", t + 0.05, NOTE.G5 * p, 0.16, 0.12 * v, { a: 0.006 });
    } },
    // Great: two notes of a chime, left to ring
    card2: { gap: 0.1, jit: 0, len: 0.8, snap: "key", fn: function (t, p, v) {
      blip(E, "sine", t, NOTE.C6 * p, 0.5, 0.13 * v, { a: 0.004, hold: 0.04 });
      blip(E, "sine", t + 0.1, NOTE.G5 * 2 * p, 0.6, 0.12 * v, { a: 0.004, hold: 0.06 });
      blip(E, "triangle", t + 0.1, NOTE.C5 * p, 0.4, 0.08 * v, { a: 0.01 });
    } },
    // Super: a run of little bells, quick, going up
    card3: { gap: 0.1, jit: 0, len: 1.1, snap: "key", fn: function (t, p, v) {
      var ns = [NOTE.C5, NOTE.E5, NOTE.G5, NOTE.C6, NOTE.E6, NOTE.G5 * 2, NOTE.C6 * 2], i;
      for (i = 0; i < ns.length; i++) blip(E, "sine", t + i * 0.045, ns[i] * p, 0.3 + i * 0.05, 0.09 * v, { a: 0.003, hold: 0.03 });
      blip(E, "triangle", t + 0.3, NOTE.C6 * p, 0.6, 0.06 * v, { a: 0.01, hold: 0.15, vib: 0.004 });
    } },
    // Golden: a small fanfare. Ta, ta, ta, taa, and bells over the top of it
    card4: { gap: 0.1, jit: 0, len: 1.8, snap: "key", fn: function (t, p, v) {
      var i, last = [NOTE.C5, NOTE.E5, NOTE.G5, NOTE.C6];
      for (i = 0; i < 3; i++) { blip(E, "pulse", t + i * 0.1, NOTE.G5 * p, 0.08, 0.09 * v); blip(E, "triangle", t + i * 0.1, NOTE.C5 * p, 0.08, 0.1 * v); }
      for (i = 0; i < 4; i++) blip(E, i & 1 ? "triangle" : "pulse", t + 0.32, last[i] * p, 0.9, 0.06 * v, { a: 0.01, hold: 0.4, vib: 0.004 });
      blip(E, "triangle", t + 0.32, NOTE.C5 / 2 * p, 1, 0.12 * v, { a: 0.01, hold: 0.4 });
      for (i = 0; i < 3; i++) blip(E, "sine", t + 0.5 + i * 0.07, [NOTE.E6, NOTE.G5 * 2, NOTE.C6 * 2][i] * p, 0.4, 0.06 * v, { a: 0.003, hold: 0.04 });
    } },
    // a move is mastered: a low note underneath, a climb, and a chord that stays
    master: { gap: 0.4, jit: 0, len: 2, snap: "key", fn: function (t, p, v) {
      var ns = [NOTE.C5, NOTE.G5, NOTE.C6, NOTE.E6], i;
      blip(E, "triangle", t, NOTE.C5 / 4 * p, 1.5, 0.16 * v, { a: 0.02, hold: 0.8 });
      for (i = 0; i < 4; i++) blip(E, "pulse", t + i * 0.09, ns[i] * p, 0.14, 0.08 * v);
      for (i = 0; i < 4; i++) blip(E, "triangle", t + 0.38, ns[i] * p, 1.1, 0.06 * v, { a: 0.015, hold: 0.5, vib: 0.004 });
    } },
    chest: { gap: 0.3, jit: 0, len: 1, snap: "key", fn: function (t, p, v) {
      blip(D, "sine", t, 160 * p, 0.1, 0.2 * v, { to: 72 * p });
      hiss(D, t, 0.05, 0.07 * v, { type: "lowpass", f: 800 });
      blip(D, "square", t + 0.02, 92 * p, 0.14, 0.04 * v, { to: 150 * p, a: 0.02 });
      var ns = [NOTE.E5, NOTE.G5, NOTE.C6];
      for (var i = 0; i < 3; i++) {
        var last = i === 2, at = t + 0.17 + i * 0.09;
        blip(E, "pulse", at, ns[i] * p, last ? 0.5 : 0.09, 0.075 * v, last ? { hold: 0.15, vib: 0.005 } : null);
        blip(E, "triangle", at, ns[i] * p / 2, last ? 0.5 : 0.09, 0.08 * v, last ? { hold: 0.15 } : null);
      }
    } },
    stairs: { gap: 0.3, jit: 0.01, len: 0.5, snap: "key", fn: function (t, p, v) {
      var ns = [NOTE.E5, NOTE.C5, NOTE.A4, NOTE.G4];
      for (var i = 0; i < 4; i++) {
        blip(D, "triangle", t + i * 0.08, ns[i] * p, 0.07, 0.14 * v);
        hiss(D, t + i * 0.08, 0.03, 0.04 * v, { type: "lowpass", f: 600 });
      }
    } },
    // Something large and domestic does something. The delve calls this at many pitches (the boss
    // arriving, winding up, being shooed), so it is a growl that slides rather than a tune: ba-DUMM.
    boss: { gap: 0.25, jit: 0.03, len: 0.9, fn: function (t, p, v) {
      var f = 98 * p, at = t + 0.14;
      blip(D, "triangle", t, f, 0.12, 0.17 * v, { to: f * 0.92, hold: 0.04 });
      blip(D, "pulse", t, f * 2, 0.11, 0.1 * v, { to: f * 1.84, hold: 0.04 });
      blip(D, "triangle", at, f * 0.84, 0.62, 0.15 * v, { to: f * 0.6, slide: 0.55, hold: 0.16, vib: 0.012, rate: 6.5 });
      blip(E, "pulse", at, f * 1.68, 0.55, 0.11 * v, { to: f * 1.2, slide: 0.5, hold: 0.12, vib: 0.012, rate: 6.5 });
      hiss(D, at, 0.55, 0.07 * v, { type: "lowpass", f: 340 * p, to: 150 * p, q: 0.8, a: 0.03, hold: 0.1 });
    } },
    // a new pair of sunglasses: three cool notes going up, the last one held (tunes.js can switch it off)
    shades: { gap: 0.4, jit: 0, len: 0.7, snap: "key", fn: function (t, p, v) {
      blip(E, "pulse", t, NOTE.G4 * p, 0.09, 0.09 * v, { a: 0.008 });
      blip(E, "pulse", t + 0.11, NOTE.C5 * p, 0.09, 0.09 * v, { a: 0.008 });
      blip(E, "pulse", t + 0.27, NOTE.E5 * p, 0.42, 0.08 * v, { a: 0.008, hold: 0.1, vib: 0.006 });
    } },
    // a doorbell Jitter: ding, dong
    bell: { gap: 0.25, jit: 0.006, len: 1.2, snap: "semi", fn: function (t, p, v) {
      var ns = [NOTE.E5 * p, NOTE.C5 * p];
      for (var i = 0; i < 2; i++) {
        var at = t + i * 0.24, f = ns[i];
        blip(E, "sine", at, f, 0.75, 0.13 * v, { a: 0.004 });
        blip(E, "sine", at, f * 2, 0.4, 0.04 * v, { a: 0.004 });
        blip(E, "sine", at, f * 3.01, 0.22, 0.018 * v, { a: 0.004 });
      }
    } },
    // table tennis: ping is your paddle, pong is theirs, bounce is the table
    ping: { gap: 0.04, jit: 0.025, len: 0.08, fn: function (t, p, v) {
      blip(D, "triangle", t, NOTE.C6 * p, 0.06, 0.17 * v, { a: 0.002 });
      blip(D, "sine", t, NOTE.C6 * 2 * p, 0.025, 0.03 * v, { a: 0.002 });
      hiss(D, t, 0.012, 0.06 * v, { f: 3000, q: 1, a: 0.001 });
    } },
    pong: { gap: 0.04, jit: 0.025, len: 0.08, fn: function (t, p, v) {
      blip(D, "triangle", t, NOTE.G5 * p, 0.065, 0.17 * v, { a: 0.002 });
      blip(D, "sine", t, NOTE.G5 * 2 * p, 0.025, 0.03 * v, { a: 0.002 });
      hiss(D, t, 0.012, 0.06 * v, { f: 2500, q: 1, a: 0.001 });
    } },
    bounce: { gap: 0.04, jit: 0.03, len: 0.06, fn: function (t, p, v) {
      blip(D, "sine", t, 587 * p, 0.04, 0.13 * v, { to: 500 * p, a: 0.002 });
      hiss(D, t, 0.01, 0.05 * v, { f: 1800, q: 1, a: 0.001 });
    } },
    // off the light stripe, on top of the ping: warm below, a shimmer above
    sweet: { gap: 0.04, jit: 0, len: 0.4, fn: function (t, p, v) {
      blip(E, "triangle", t, NOTE.C5 * p, 0.3, 0.1 * v, { a: 0.006, hold: 0.03 });
      blip(E, "sine", t + 0.03, NOTE.C6 * p, 0.26, 0.05 * v, { a: 0.006 });
      blip(E, "sine", t + 0.06, NOTE.C6 * 2 * p, 0.2, 0.022 * v, { a: 0.006 });
    } },
    // a bat with no ball on it: a breath of air, nothing sharp
    whiff: { gap: 0.2, jit: 0.04, len: 0.25, fn: function (t, p, v) {
      hiss(D, t, 0.2, 0.09 * v, { type: "bandpass", f: 700 * p, to: 1300 * p, slide: 0.1, q: 0.9, a: 0.05 });
    } },
    // everybody watching, softly: ooh
    ooh: { gap: 0.5, jit: 0, len: 0.9, fn: function (t, p, v) {
      var ns = [NOTE.A4, NOTE.C5, NOTE.A4 / 1.2599], i;
      for (i = 0; i < 3; i++) blip(E, "triangle", t + i * 0.03, ns[i] * p * 0.94, 0.7, 0.045 * v, { to: ns[i] * p, slide: 0.2, a: 0.09, hold: 0.25 });
      hiss(E, t, 0.6, 0.012 * v, { type: "bandpass", f: 700, q: 1.5, a: 0.12, hold: 0.2 });
    } },
    point: { gap: 0.2, jit: 0, len: 0.6, snap: "key", fn: function (t, p, v) {
      blip(E, "pulse", t, NOTE.G5 * p, 0.07, 0.1 * v);
      blip(E, "pulse", t + 0.075, NOTE.C6 * p, 0.07, 0.1 * v);
      blip(E, "pulse", t + 0.15, NOTE.E6 * p, 0.26, 0.085 * v, { hold: 0.05 });
    } },
    win: { gap: 1, jit: 0, len: 2.2, snap: "key", fn: function (t, p, v) {
      var seq = [[NOTE.C5, 0, 0.11], [NOTE.E5, 0.13, 0.11], [NOTE.G5, 0.26, 0.11], [NOTE.C6, 0.39, 0.34], [NOTE.A5, 0.78, 0.11], [NOTE.C6, 0.91, 0.11], [NOTE.E6, 1.04, 0.8]];
      for (var i = 0; i < seq.length; i++) {
        var s = seq[i], long = s[2] > 0.3, last = i === seq.length - 1;
        blip(E, "pulse", t + s[1], s[0] * p, s[2], (last ? 0.07 : 0.08) * v, long ? { hold: s[2] * 0.4, vib: 0.005 } : null);
        blip(E, "triangle", t + s[1], s[0] * p / 2, s[2], 0.1 * v, long ? { hold: s[2] * 0.4 } : null);
      }
      blip(E, "triangle", t + 1.04, NOTE.G5 * p, 0.8, 0.06 * v, { a: 0.02, hold: 0.3 });
      blip(E, "triangle", t + 1.04, NOTE.C6 * p, 0.8, 0.05 * v, { a: 0.02, hold: 0.3 });
    } },
    // lost the match: three notes sitting down
    lose: { gap: 1, jit: 0, len: 1.4, snap: "key", fn: function (t, p, v) {
      var seq = [[NOTE.G4, 0, 0.24], [NOTE.E4, 0.25, 0.24], [NOTE.C4, 0.5, 0.75]];
      for (var i = 0; i < 3; i++) {
        var s = seq[i], last = i === 2;
        blip(E, "triangle", t + s[1], s[0] * p, s[2], 0.12 * v, { to: s[0] * p * (last ? 0.955 : 0.98), a: 0.015, hold: s[2] * 0.35, vib: last ? 0.006 : 0, rate: 4.2 });
        blip(E, "sine", t + s[1], s[0] * p / 2, s[2], 0.06 * v, { a: 0.015, hold: s[2] * 0.35 });
      }
    } }
  };
  var FX_ALIAS = { confirm: "select", ok: "select", cancel: "back", error: "nope", deny: "nope", cursor: "move", tick: "move",
    woof: "bark", biscuit: "coin", pickup: "pick", wheel: "spin", doorbell: "bell", ding: "bell", rain: "water", star: "pop", hit: "pop",
    fanfare: "join", level: "levelup", gear: "chest", descend: "stairs", score: "point", paw: "step", love: "heart", nuzzle: "heart" };
  var KEYS = [-24, -19, -17, -12, -7, -5, 0, 5, 7, 12, 17, 19, 24];
  var WHEEL = ["G3", "A3", "C4", "D4", "E4"];   // prayer wheels each pick a note, so a row of them is a tune

  // ------------------------------------------------------------------ the public face
  var audio = TB.audio = {};

  audio.init = function () {
    if (audio._inited) return;
    audio._inited = true;
    if (!AC) dead = true;
    try {
      hidden = !!document.hidden;
      document.addEventListener("visibilitychange", onVisibility);
      window.addEventListener("pagehide", function () { if (!hidden) { hidden = true; power(); } });
      window.addEventListener("pageshow", onVisibility);
      // A touch only counts as "the user asked for sound" when the finger lifts, and the engine
      // calls unlock() on the press, so listen for the release here as well.
      var opts = { capture: true, passive: true };
      ["pointerup", "touchend", "mouseup", "click", "keyup"].forEach(function (ev) { window.addEventListener(ev, audio.unlock, opts); });
    } catch (e) {}
    audio.apply();
  };

  audio.unlock = function () {
    if (dead) return;
    if (!ctx) {
      try { build(); } catch (e) { dead = true; ctx = null; return; }
      D = sfxDry; E = sfxEcho;
    }
    if (!unlocked) {
      unlocked = true; fresh = true;
      try {                                   // old iOS wants to hear one buffer inside the gesture
        var s = ctx.createBufferSource();
        s.buffer = ctx.createBuffer(1, 1, 22050);
        s.connect(ctx.destination);
        s.start(0);
      } catch (e) {}
      audio.apply();
      return;
    }
    if (ctx.state !== "running") power();
  };

  audio.apply = function () {
    var s = (TB.state && TB.state.settings) || {};
    soundOn = s.sound !== false;
    musicOn = s.music !== false;
    if (!ctx) return;
    try {
      setBus(sfxBus, soundOn ? SFX : 0, fresh);
      setBus(musicBus, musicOn ? MUSIC : 0, fresh);
      fresh = false;
      power();
      sync();
    } catch (e) { oops(e); }
  };

  // The switches live in the save, and a new game or a reloaded save swaps the whole save without
  // telling us (store.reset, store.load). Notice, so "Music: on" in the menu is never a fib.
  function stale() {
    var s = (TB.state && TB.state.settings) || {};
    return (s.sound !== false) !== soundOn || (s.music !== false) !== musicOn;
  }

  audio.music = function (name) {
    if (name === undefined || name === false || name === "") name = null;
    if (name !== null) {
      name = String(name);
      if (!own(TRACKS, name)) {
        if (!own(TRACK_ALIAS, name)) { warn("there is no tune called " + name); return; }
        name = TRACK_ALIAS[name];
      }
    }
    var changed = stale();
    if (name === want && !changed) return;
    want = name;
    if (changed) { audio.apply(); return; }       // re-reads the switches, then syncs
    try { sync(); } catch (e) { oops(e); }
  };

  audio.has = function (name) { return own(TRACKS, name); };
  audio.wanted = function () { return want; };
  audio.first = function (names) { for (var i = 0; i < names.length; i++) if (own(TRACKS, names[i])) return names[i]; return null; };
  // A new tune. (Never in place of one there is: the first seven stay as they are.)
  audio.addTrack = function (name, def) {
    if (own(TRACKS, name) || !def) return false;
    delete cache[name]; delete memo[name];
    TRACKS[name] = def;
    return true;
  };
  // One more part for a tune there is, silent until it is asked for. What was there already is not touched.
  audio.addLayer = function (name, key, part) {
    if (!own(TRACKS, name) || own(LOCKED, name) || !part) return false;
    var o = {}, k;
    for (k in part) o[k] = part[k];
    o.layer = key;
    TRACKS[name].parts.push(o);
    delete cache[name];
    return true;
  };
  audio.layer = function (name, key, on) {
    var id = name + "/" + key, i, j, lay, now;
    on = !!on;
    if (on === !!layersOn[id] || (on && own(LOCKED, want))) return;
    layersOn[id] = on;
    if (!ctx) return;
    now = ctx.currentTime;
    for (i = 0; i < players.length; i++) {
      lay = players[i].name === name && players[i].lay[key];
      if (!lay) continue;
      lay.off = on ? Infinity : now + LAYER_S;
      for (j = 0; j < lay.g.length; j++) {
        try { var g0 = lay.g[j].value; lay.g[j].cancelScheduledValues(now); lay.g[j].setValueAtTime(g0, now); lay.g[j].linearRampToValueAtTime(on ? 1 : 0, now + LAYER_S); } catch (e) { oops(e); }
      }
    }
  };
  // audio.onHeard(name), if the game sets it: a tune has really begun to sound (never with Music off, or out of sight)

  audio.play = function (name, opts) {
    if (ctx && stale()) audio.apply();
    if (!ctx || !soundOn || !unlocked || hidden) return;
    var def = own(FX, name) ? FX[name] : own(FX_ALIAS, name) ? FX[FX_ALIAS[name]] : null;
    if (!def) return;
    // a context that is not running has a frozen clock; anything booked on it would burst out
    // together later. (The grace period lets the very first tap be heard.)
    if (ctx.state !== "running" && nowMs() - askedAt > 500) return;
    var pitch = 1, vol = 1, jit = def.jit;
    if (typeof opts === "number") pitch = opts;
    else if (opts) {
      if (typeof opts.pitch === "number") pitch = opts.pitch;
      if (typeof opts.vol === "number") vol = opts.vol;
      if (typeof opts.jit === "number") jit = opts.jit;   // (0: the very note that was asked for)
    }
    if (!(pitch > 0) || !isFinite(pitch)) pitch = 1;
    if (!(vol >= 0) || !isFinite(vol)) vol = 1;
    if (vol === 0) return;
    pitch = clamp(pitch, 0.25, 4);
    vol = Math.min(vol, 1.5);
    var now = ctx.currentTime, last = lastAt[name];
    if (last !== undefined && now >= last && now - last < def.gap) return;
    for (var i = live.length - 1; i >= 0; i--) if (live[i] <= now) live.splice(i, 1);
    if (live.length >= (def.low ? 8 : 22)) return;
    lastAt[name] = now;
    live.push(now + def.len);
    if (def.snap && pitch !== 1) {
      var semis = 12 * Math.log(pitch) / Math.LN2;
      if (def.snap === "key") { var best = 0; for (var k = 0; k < KEYS.length; k++) if (Math.abs(KEYS[k] - semis) < Math.abs(best - semis)) best = KEYS[k]; semis = best; }
      pitch = Math.pow(2, Math.round(semis) / 12);
    }
    if (def.wheel) pitch *= hz(WHEEL[Math.floor(Math.random() * WHEEL.length)]);
    if (jit) pitch *= 1 + (Math.random() * 2 - 1) * jit;
    // (a little ahead of the clock: on a busy frame a sound booked for right now begins late, with its soft start
    // already over, and that is a click)
    try { def.fn(now + 0.02, pitch, vol); } catch (e) { oops(name + ": " + e); }
  };

  // for the test harness and for the curious
  dev.tracks = function () { var o = {}; for (var k in TRACKS) o[k] = compile(k); return o; };
  dev.fx = function () { return Object.keys(FX); };
  dev.tick = tick;
  dev.master = function () { return master; };
  dev.inst = INST;
  dev.forget = function () { memo = {}; };   // (the listening page: every tune from its first bar)
  dev.state = function () {
    return { ctx: ctx, dead: dead, unlocked: unlocked, hidden: hidden, soundOn: soundOn, musicOn: musicOn, want: want, playing: playing,
      players: players, timer: timer, live: live.length };
  };
  audio.dev = dev;
})();
