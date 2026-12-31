/* Little Lions: the later tunes, as notes for the player in audio.js (the first seven are in there). All of them are
 * our own. PICK is the one place that says which are in the game:
 *   a letter   that version is the one that plays
 *   ""         left out: that moment keeps the tune it had before, and nothing else has to change
 * A tune is written as in audio.js: sixteen bars, "NOTE:LEN" in sixteenths. tools/tibbies/check_tunes.py reads them
 * all over for wrong notes and loudness, and makes the listening page. */
(function () {
  "use strict";
  var TB = window.TB, audio = TB.audio, R = "-:16", NONE = "................";
  var PICK = {
    shelter: "a",        // thunder and fireworks (a or b)
    meadow: "a",         // the Far Meadow
    wild: "a",           // the meadow, forest and lake by day (a or b)
    pingpong_lift: "a",  // two layers on the ping-pong tune: a rally of 4, then of 8
    booda: "a",          // beside Booda (a or b)
    heights: "a",        // the pass and the hilltop by day
    cave_deep: "a",      // a layer on the cave tune: floors 6 to 10
    festival: "a",       // floors 11 to 15
    waiting: "a",        // floors 16 to 20
    morning: "a",        // once, on the morning after The Cone
    boss_vacuum: "a", boss_storm: "a", boss_cone: "a",
    shades: "a",         // the little sound for a new pair of sunglasses
  };
  // what each is called in the Tunes list (screens.js), in the order they stand there
  var NAMES = [["valley", "Our Valley"], ["night", "Quiet Night"], ["wild", "Out Walking"], ["heights", "High Places"], ["shelter", "Safe and Dry"], ["booda", "Beside Booda"],
    ["meadow", "The Far Meadow"], ["pingpong", "Ping-Pong"], ["cave", "Dream Caves"], ["festival", "Festival Night"], ["waiting", "The Waiting Room"], ["boss", "The Grand Balloon"],
    ["boss_vacuum", "The Hoover King"], ["boss_storm", "The Thunderhead"], ["boss_cone", "The Cone"], ["morning", "Quiet Morning"], ["ending", "For François"]];
  var A = {};

  // "shelter": C major, a music box while it thunders. Slow and close: nothing jumps, nothing knocks.
  // a: a rocking tune over a rocking pair of notes.
  (function () {
    var b = { C: "C3:16", Am: "A2:16", F: "F2:16", G: "G2:16", Dm: "D3:16", CE: "E2:16", Cq: "C3:8 G2:8" };
    var p = { C: "G3+C4+E4:16", Am: "A3+C4+E4:16", F: "A3+C4+F4:16", G: "G3+B3+D4:16", Dm: "A3+D4+F4:16", CE: "G3+C4+E4:16" };
    var r = { C: "C4:4 G4:4 E4:4 G4:4", Am: "A3:4 E4:4 C4:4 E4:4", F: "A3:4 F4:4 C4:4 F4:4", G: "B3:4 G4:4 D4:4 G4:4", Dm: "A3:4 F4:4 D4:4 F4:4", CE: "G3:4 E4:4 C4:4 E4:4" };
    A.shelter = { a: {
      bpm: 66, bars: 16, key: "C major", vol: 0.8, echo: { steps: 3, fb: 0.36, wet: 0.34 },
      chords: "C Am F G | C Am Dm G | F C/E Dm G | F G C C",
      parts: [
        { i: "pluck", v: 0.3, gate: 1, lp: 2300, send: 0.4, bars: [
          "E5:6 D5:2 E5:4 G5:4", "E5:6 D5:2 C5:8", "A4:4 C5:4 F5:6 E5:2", "D5:12 -:4",
          "E5:6 D5:2 E5:4 G5:4", "A5:6 G5:2 E5:8", "F5:4 E5:4 D5:4 A4:4", "B4:4 D5:4 G5:4 -:4",
          "A5:6 G5:2 F5:4 C5:4", "G5:6 F5:2 E5:8", "F5:6 E5:2 D5:4 F5:4", "D5:4 B4:4 G4:4 -:4",
          "A4:4 C5:4 F5:4 A5:4", "G5:6 F5:2 D5:8", "E5:6 D5:2 C5:8", "-:8 G4:4 C5:4"] },
        { i: "pluck", v: 0.12, gate: 1, bars: [r.C, r.Am, r.F, r.G, r.C, r.Am, r.Dm, r.G, r.F, r.CE, r.Dm, r.G, r.F, r.G, r.C, r.C] },
        { i: "pad", v: 0.05, bars: [p.C, p.Am, p.F, p.G, p.C, p.Am, p.Dm, p.G, p.F, p.CE, p.Dm, p.G, p.F, p.G, p.C, p.C] },
        { i: "bass", v: 0.13, gate: 1, bars: [b.C, b.Am, b.F, b.G, b.C, b.Am, b.Dm, b.G, b.F, b.CE, b.Dm, b.G, b.F, b.G, b.C, b.Cq] }
      ]
    } };
  })();
  // b: the music box turns the whole time, and the tune is a few long notes over a bass that walks down the stairs
  (function () {
    function box(lo, mid, hi) { return [lo, mid, hi, mid, lo, mid, hi, mid].join(":2 ") + ":2"; }
    var r = { C: box("C4", "E4", "G4"), GB: box("B3", "D4", "G4"), Am: box("A3", "C4", "E4"), CG: box("G3", "C4", "E4"), F: box("A3", "C4", "F4"), Dm: box("A3", "D4", "F4"), Em: box("G3", "B3", "E4"),
      end: "C4:4 G4:4 E4:8" };
    var p = { C: "G3+C4+E4:16", GB: "G3+B3+D4:16", Am: "A3+C4+E4:16", F: "A3+C4+F4:16", Dm: "A3+D4+F4:16", Em: "G3+B3+E4:16" };
    A.shelter.b = {
      bpm: 66, bars: 16, key: "C major", vol: 0.8, echo: { steps: 3, fb: 0.34, wet: 0.3 },
      chords: "C G/B Am C/G | F C/E Dm G | C G/B Am Em | F G C C",
      parts: [
        { i: "pluck", v: 0.3, gate: 1, lp: 2300, send: 0.4, bars: [
          "G5:8 E5:8", "D5:8 -:4 D5:4", "E5:8 C5:8", "G4:8 -:4 G4:4",
          "A4:4 C5:4 A5:8", "G5:8 E5:8", "F5:4 E5:4 D5:8", "D5:4 -:4 G4:4 B4:4",
          "G5:8 E5:4 G5:4", "D5:8 B4:4 D5:4", "C5:4 E5:4 A5:8", "G5:8 -:4 E5:4",
          "F5:4 A5:4 G5:4 F5:4", "D5:4 G5:4 F5:4 D5:4", "E5:8 C5:8", R] },
        { i: "pluck", v: 0.12, gate: 1, bars: [r.C, r.GB, r.Am, r.CG, r.F, r.CG, r.Dm, r.GB, r.C, r.GB, r.Am, r.Em, r.F, r.GB, r.C, r.end] },
        { i: "pad", v: 0.05, bars: [p.C, p.GB, p.Am, p.C, p.F, p.C, p.Dm, p.GB, p.C, p.GB, p.Am, p.Em, p.F, p.GB, p.C, p.C] },
        { i: "bass", v: 0.13, gate: 1, bars: ["C3:16", "B2:16", "A2:16", "G2:16", "F2:16", "E2:16", "D3:16", "G2:16", "C3:16", "B2:16", "A2:16", "E2:16", "F2:16", "G2:16", "C3:16", "C3:16"] }
      ]
    };
  })();

  // "meadow": C major pentatonic, open and friendly: one voice asks and the bell says yes. No held chords, so that it
  // is never taken for the title.
  (function () {
    var b = { C: "C3:6 G2:2 C3:4 E3:4", Am: "A2:6 E3:2 A2:4 G2:4", F: "F2:6 C3:2 F2:4 A2:4", G: "G2:6 D3:2 G2:4 B2:4", end: "C3:6 G2:2 C3:8" };
    function st(x) { return "-:4 " + x + ":2 " + x + ":2 -:4 " + x + ":4"; }
    var p = { C: st("G3+E4"), Am: st("A3+E4"), F: st("A3+C4"), G: st("B3+D4"), end: "-:4 G3+E4:4 -:8" };
    var d = "h...h.h.h...h.h.";
    A.meadow = { a: {
      bpm: 92, bars: 16, key: "C major pentatonic", echo: { steps: 3, fb: 0.26, wet: 0.22 },
      chords: "C Am F G | C Am F C | F C F G | Am F G C",
      parts: [
        { i: "pluck", v: 0.25, gate: 1, lp: 2400, send: 0.3, bars: [
          "G4:2 C5:2 E5:2 C5:2 G5:4 E5:4", "A5:2 G5:2 E5:4 C5:4 -:4", "A4:2 C5:2 D5:2 C5:2 A5:4 G5:4", "D5:4 E5:2 D5:2 G4:4 -:4",
          "G4:2 C5:2 E5:2 C5:2 G5:4 E5:4", "A5:2 C6:2 A5:4 E5:4 -:4", "C6:2 A5:2 G5:2 A5:2 C5:4 D5:4", "C5:4 -:4 E5:2 D5:2 C5:4",
          "A5:4 C5:2 -:2 A5:2 G5:2 A5:4", "G5:4 E5:2 -:2 G5:2 E5:2 C5:4", "A5:4 C6:4 A5:2 G5:2 E5:4", "D5:4 G4:2 A4:2 D5:4 -:4",
          "E5:4 A4:2 C5:2 E5:4 G5:4", "A5:4 G5:2 E5:2 C5:4 A4:4", "D5:2 E5:2 G5:2 E5:2 D5:4 A4:4", "C5:4 -:2 G4:2 C5:4 -:4"] },
        { i: "bell", v: 0.06, ring: 0.4, bars: [R, "-:12 E6:2 C6:2", R, "-:12 D6:2 G5:2", R, "-:12 A5:2 E6:2", R, "-:4 G5:2 C6:2 -:8", R, R, R, "-:12 G5:2 D6:2", R, R, R, "-:12 E6:4"] },
        { i: "pluck", v: 0.11, bars: [p.C, p.Am, p.F, p.G, p.C, p.Am, p.F, p.C, p.F, p.C, p.F, p.G, p.Am, p.F, p.G, p.end] },
        { i: "bass", v: 0.17, bars: [b.C, b.Am, b.F, b.G, b.C, b.Am, b.F, b.C, b.F, b.C, b.F, b.G, b.Am, b.F, b.G, b.end] },
        { i: "drum", v: 0.7, bars: [d, d, d, d, d, d, d, d, d, d, d, d, d, d, d, "h...h.h.h......."] }
      ]
    } };
  })();

  // "wild": D major, straight and unhurried, with a flute that takes wide steps. a: one long walk.
  (function () {
    function fig(lo, hi) { return "-:4 " + lo + ":2 " + hi + ":2 -:4 " + lo + ":2 " + hi + ":2"; }
    var p = { D: fig("F#4", "A4"), G: fig("D4", "B4"), A: fig("E4", "A4"), Bm: fig("D4", "F#4"), Em: fig("E4", "G4"), end: "-:4 F#4:2 A4:2 D5:8" };
    var b = { D: "D3:10 A2:6", G: "G2:10 D3:6", A: "A2:10 E3:6", Bm: "B2:10 F#2:6", Em: "E2:10 B2:6", DF: "F#2:10 A2:6", end: "D3:16" };
    var d = "h.......h...h...";
    A.wild = { a: {
      bpm: 84, bars: 16, key: "D major", echo: { steps: 3, fb: 0.3, wet: 0.24 },
      chords: "D G A D | Bm G A A | G D/F# Em A | Bm G A D",
      parts: [
        { i: "flute", v: 0.158, bars: [
          "A4:6 D5:2 F#5:8", "G5:4 F#5:2 E5:2 D5:4 B4:4", "C#5:4 E5:4 A5:6 G5:2", "F#5:12 -:4",
          "D5:6 E5:2 F#5:4 B5:4", "B5:2 A5:2 G5:4 D5:8", "E5:6 F#5:2 E5:4 C#5:4", "A4:12 -:4",
          "B4:4 D5:4 G5:6 A5:2", "F#5:6 E5:2 D5:4 A4:4", "G4:4 B4:4 E5:6 F#5:2", "E5:8 C#5:4 -:4",
          "F#5:6 E5:2 D5:4 F#5:4", "B5:6 A5:2 G5:4 D5:4", "E5:6 D5:2 C#5:4 E5:4", "D5:12 -:4"] },
        { i: "pluck", v: 0.14, gate: 0.9, bars: [p.D, p.G, p.A, p.D, p.Bm, p.G, p.A, p.A, p.G, p.D, p.Em, p.A, p.Bm, p.G, p.A, p.end] },
        { i: "bass", v: 0.18, bars: [b.D, b.G, b.A, b.D, b.Bm, b.G, b.A, b.A, b.G, b.DF, b.Em, b.A, b.Bm, b.G, b.A, b.end] },
        { i: "drum", v: 0.7, bars: [d, d, d, d, d, d, d, d, d, d, d, d, d, d, d, "h..............."] }
      ]
    } };
    // b: the flute calls, and the hills (the pluck) answer
    var B = { D: "D3:6 D3:2 A2:8", G: "G2:6 G2:2 D3:8", Em: "E2:6 E2:2 B2:8", A: "A2:6 A2:2 E3:8", Bm: "B2:6 B2:2 F#2:8", DF: "F#2:6 F#2:2 A2:8", end: "D3:16" };
    A.wild.b = {
      bpm: 84, bars: 16, key: "D major", echo: { steps: 3, fb: 0.34, wet: 0.28 },
      chords: "D D G D | Em G A A | D Bm G D/F# | Em A D D",
      parts: [
        { i: "flute", v: 0.15, bars: [
          "D5:2 F#5:2 A5:4 -:8", "A5:2 F#5:2 D5:4 -:8", "B4:2 D5:2 G5:4 -:8", "F#5:2 E5:2 D5:4 A4:4 -:4",
          "E5:4 G5:4 B5:6 A5:2", "G5:4 D5:4 B4:4 D5:4", "E5:6 D5:2 C#5:4 A4:4", "E5:12 -:4",
          "A5:6 F#5:2 D5:4 F#5:4", "B5:6 A5:2 F#5:4 D5:4", "G5:4 B5:4 A5:2 G5:2 D5:4", "F#5:8 A4:4 -:4",
          "G5:6 F#5:2 E5:4 B4:4", "C#5:4 E5:4 A5:4 G5:4", "F#5:6 E5:2 D5:8", R] },
        { i: "pluck", v: 0.2, gate: 1, send: 0.4, bars: [
          "-:8 D4:2 F#4:2 A4:4", "-:8 A4:2 F#4:2 D4:4", "-:8 B3:2 D4:2 G4:4", "-:12 F#4:2 D4:2",
          "-:4 G4:4 -:4 E4:4", "-:4 D4:4 -:4 G4:4", "-:4 E4:4 -:4 A4:4", "-:4 C#4:2 E4:2 A4:4 G4:4",
          "-:4 A4:4 -:4 F#4:4", "-:4 F#4:4 -:4 D4:4", "-:4 D4:4 -:4 B4:4", "-:12 D4:2 F#4:2",
          "-:4 G4:4 -:4 E4:4", "-:4 E4:4 -:4 C#4:4", "-:4 A4:4 -:4 F#4:4", "D4:2 F#4:2 A4:4 D5:8"] },
        { i: "bass", v: 0.165, bars: [B.D, B.D, B.G, B.D, B.Em, B.G, B.A, B.A, B.D, B.Bm, B.G, B.DF, B.Em, B.A, B.D, B.end] },
        { i: "drum", v: 0.7, bars: [d, d, d, d, d, d, d, d, d, d, d, d, d, d, d, NONE] }
      ]
    };
  })();

  // "booda": F major, very slow. One held F and C under all of it, like a singing bowl, so nothing ever has to go
  // anywhere. For four bars in the middle he remembers his ball. a: the flute has the tune.
  (function () {
    var held = "F3+C4:16";
    var b = { F: "F2:16", Dm: "D3:16", FA: "A2:16", Cs: "C3:16", Bb: "Bb2:16" };
    var play = ["F2:6 -:2 C3:4 -:4", "Bb2:6 -:2 F2:4 -:4", "D3:6 -:2 A2:4 -:4", "C3:6 -:2 G2:4 -:4"];
    var under = [b.F, b.Dm, b.FA, b.Cs, b.F, b.Bb, b.Dm, b.Cs].concat(play, [b.F, b.Bb, b.FA, b.F]);
    var pads = [held, held, held, held, held, held, held, held, held, held, held, held, held, held, held, held];
    A.booda = { a: {
      bpm: 60, bars: 16, key: "F major", echo: { steps: 3, fb: 0.34, wet: 0.28 },
      chords: "F Dm7 F/A Csus4 | F Bbadd9 Dm7 Csus4 | F Bbadd9 Dm7 Csus4 | F Bbadd9 F/A F",
      parts: [
        { i: "flute", v: 0.14, bars: [
          "-:8 C5:4 D5:4", "F5:12 D5:4", "C5:12 A4:4", "G4:12 -:4",
          "-:8 C5:4 D5:4", "F5:6 D5:2 F5:4 G5:4", "A5:8 G5:4 F5:4", "G5:4 F5:4 C5:4 -:4",
          R, R, R, R,
          "C5:4 D5:4 F5:8", "D5:4 F5:4 G5:8", "A5:6 G5:2 F5:8", R] },
        { i: "bell", v: 0.08, ring: 1.1, bars: ["F4+C5:16", R, R, "-:12 C5:4", "F4+C5:16", R, R, "-:12 F5:4", R, R, R, "-:12 G4:4", "F4+C5:16", R, R, "F4+A4:8 F5:8"] },
        { i: "pluck", v: 0.24, gate: 1, bars: [R, R, R, R, R, R, R, R,
          "C5:2 F5:2 -:2 C5:2 D5:2 F5:2 -:4", "D5:2 F5:2 G5:2 F5:2 D5:4 -:4", "D5:2 F5:2 -:2 D5:2 F5:2 G5:2 A5:4", "G5:2 F5:2 D5:2 F5:2 C5:4 -:4", R, R, R, R] },
        { i: "bass", v: 0.135, gate: 1, bars: under },
        { i: "pad", v: 0.05, bars: pads }
      ]
    } };
    // b: the bell has the tune, and the flute only takes it up at the end
    var under2 = [b.F, b.Bb, b.Dm, b.Cs, b.F, b.Bb, b.Dm, b.Cs].concat(play, [b.F, b.Bb, b.Dm, b.F]);
    A.booda.b = {
      bpm: 60, bars: 16, key: "F major", echo: { steps: 3, fb: 0.34, wet: 0.28 },
      chords: "F Bbadd9 Dm7 Csus4 | F Bbadd9 Dm7 Csus4 | F Bbadd9 Dm7 Csus4 | F Bbadd9 Dm7 F",
      parts: [
        { i: "bell", v: 0.125, ring: 0.9, bars: [
          "A4:4 C5:4 F5:8", "D5:4 C5:4 F4:8", "F4:4 G4:4 A4:4 C5:4", "G4:12 -:4",
          "A4:4 C5:4 F5:8", "G5:4 F5:4 D5:8", "C5:4 D5:4 F5:4 A5:4", "G5:12 -:4",
          "F4:16", R, R, R, R, "-:12 F4:4", R, "F4+C5:16"] },
        { i: "flute", v: 0.135, bars: [R, R, R, "-:8 C5:4 D5:4", R, R, R, "-:8 D5:4 C5:4", R, R, R, R, "A4:4 C5:4 F5:8", "D5:4 C5:4 F5:8", "D5:4 C5:4 A4:4 G4:4", "F4:12 -:4"] },
        { i: "pluck", v: 0.24, gate: 1, bars: [R, R, R, R, R, R, R, R,
          "F5:2 -:2 F5:2 A5:2 -:2 C5:2 F5:4", "D5:2 -:2 D5:2 F5:2 -:2 G5:2 F5:4", "A5:2 -:2 A5:2 G5:2 F5:2 D5:2 A4:4", "C5:2 D5:2 F5:2 D5:2 G5:4 -:4", R, R, R, R] },
        { i: "bass", v: 0.11, gate: 1, bars: under2 },
        { i: "pad", v: 0.05, bars: pads }
      ]
    };
  })();

  // "heights": A minor turning to C, thin air, and a horn a long way off
  (function () {
    var b = { Am: "A2:16", Em: "E2:16", F: "F2:16", C: "C3:16", Dm: "D3:16", G: "G2:16" };
    var p = { Am: "A3+C4+E4:16", Em: "G3+B3+E4:16", F: "A3+C4+F4:16", C: "G3+C4+E4:16", Dm: "A3+D4+F4:16", G: "G3+B3+D4:16" };
    var d = "k.......k.......";
    A.heights = { a: {
      bpm: 76, bars: 16, key: "A minor to C major", echo: { steps: 4, fb: 0.4, wet: 0.32 },
      chords: "Am Em F C | Dm Am F G | Am Em F C | F G C C",
      parts: [
        { i: "nasal", v: 0.26, gate: 0.95, lp: 1900, send: 0.42, bars: [
          "A4:4 E5:12", "-:4 D5:4 B4:8", "C5:4 A4:12", "G4:12 -:4",
          "A4:4 D5:4 F5:8", "E5:12 C5:4", "C5:4 D5:4 A4:8", "B4:4 D5:8 -:4",
          "A4:4 E5:8 G5:4", "G5:6 E5:2 B4:8", "A4:4 C5:4 F5:8", "E5:12 -:4",
          "A5:6 G5:2 F5:4 C5:4", "D5:8 G5:4 D5:4", "E5:6 D5:2 C5:8", R] },
        { i: "bell", v: 0.05, ring: 0.7, bars: [R, "E6:4 -:12", R, "-:8 E6:4 G5:4", R, R, R, "-:12 G5:4", R, R, R, "-:8 G5:4 C6:4", R, R, R, "-:4 G5:4 C6:4 E6:4"] },
        { i: "pad", v: 0.04, bars: [p.Am, p.Em, p.F, p.C, p.Dm, p.Am, p.F, p.G, p.Am, p.Em, p.F, p.C, p.F, p.G, p.C, p.C] },
        { i: "bass", v: 0.12, gate: 1, bars: [b.Am, b.Em, b.F, b.C, b.Dm, b.Am, b.F, b.G, b.Am, b.Em, b.F, b.C, b.F, b.G, b.C, b.C] },
        { i: "drum", v: 0.6, bars: [d, d, d, d, d, d, d, d, d, d, d, d, d, d, d, "k..............."] }
      ]
    } };
  })();

  // "festival": G major pentatonic, lanterns and a dance. The Jitters down here came for the party.
  (function () {
    function hop(a, c) { return a + ":2 -:2 " + a + ":2 " + c + ":2 " + a + ":2 -:2 " + c + ":4"; }
    function off(x) { return "-:2 " + x + ":2 -:2 " + x + ":2 -:2 " + x + ":2 -:2 " + x + ":2"; }
    var b = { G: hop("G2", "D3"), C: hop("C3", "G2"), D: hop("D3", "A2"), Em: hop("E2", "B2"), Am: hop("A2", "E3"), end: "G2:2 -:2 G2:2 D3:2 G2:4 -:4" };
    var p = { G: off("B3+D4"), C: off("C4+E4"), D: off("D4+F#4"), Em: off("B3+E4"), Am: off("C4+E4"), end: "-:2 B3+D4:2 -:2 B3+D4:2 -:8" };
    var d = "k..hs.h.k.k.s.h.", f = "k..hs.h.k.s.s.hh";
    A.festival = { a: {
      bpm: 112, bars: 16, key: "G major pentatonic", swing: 0.08, echo: { steps: 3, fb: 0.24, wet: 0.16 },
      chords: "G G C D | Em G C D | C G Am D | C D G G",
      parts: [
        { i: "reed", v: 0.085, gate: 0.8, bars: [
          "G4:2 B4:2 D5:4 E5:2 D5:2 B4:4", "D5:2 E5:2 G5:4 E5:2 D5:2 -:4", "E5:4 G5:2 E5:2 D5:2 E5:2 G4:4", "A4:4 D5:4 A4:4 -:4",
          "B4:2 E5:2 G5:4 A5:2 G5:2 E5:4", "D5:2 G5:2 B5:4 A5:2 G5:2 -:4", "E5:2 G5:2 A5:2 G5:2 E5:4 G5:4", "D5:4 E5:2 D5:2 A4:4 -:4",
          "G5:4 -:2 G5:2 E5:2 -:2 E5:4", "D5:4 -:2 D5:2 B4:2 -:2 B4:4", "A4:2 E5:2 -:2 E5:2 A5:4 E5:4", "D5:4 A4:4 D5:4 -:4",
          "E5:2 G5:2 E5:2 D5:2 E5:4 G5:4", "A5:2 G5:2 A5:2 B5:2 A5:4 D5:4", "B5:4 A5:2 G5:2 D5:4 B4:4", "G4:4 -:4 G5:4 -:4"] },
        { i: "pluck", v: 0.12, bars: [p.G, p.G, p.C, p.D, p.Em, p.G, p.C, p.D, p.C, p.G, p.Am, p.D, p.C, p.D, p.G, p.end] },
        { i: "pulsebass", v: 0.15, bars: [b.G, b.G, b.C, b.D, b.Em, b.G, b.C, b.D, b.C, b.G, b.Am, b.D, b.C, b.D, b.G, b.end] },
        { i: "drum", v: 0.85, bars: [d, d, d, f, d, d, d, f, d, d, d, f, d, d, d, "k..hs.h.k......."] }
      ]
    } };
  })();

  // "waiting": D minor, very polite. A clock, a small bell at the desk, and a tune that never likes to interrupt.
  (function () {
    function bs(a, c) { return a + ":6 " + c + ":2 " + a + ":4 " + c + ":4"; }
    var b = { Dm: bs("D3", "A2"), Gm: bs("G2", "D3"), C: bs("C3", "G2"), F: bs("F2", "C3"), Bb: bs("Bb2", "F2"), FA: bs("A2", "C3"), A: bs("A2", "E3"), end: "D3:6 A2:2 D3:8" };
    var d = "t...t...t...t...";
    A.waiting = { a: {
      bpm: 92, bars: 16, key: "D minor", echo: { steps: 3, fb: 0.24, wet: 0.18 },
      chords: "Dm Gm C F | Bb F/A Gm A | Dm Gm C F | Gm A Dm Dm",
      parts: [
        { i: "nasal", v: 0.26, gate: 0.75, bars: [
          "-:2 A4:2 D5:2 F5:2 E5:2 D5:2 -:4", "-:2 G4:2 Bb4:2 D5:2 C5:2 Bb4:2 -:4", "-:2 G4:2 C5:2 E5:2 G5:4 E5:2 -:2", "F5:4 C5:2 -:2 A4:4 -:4",
          "-:2 F4:2 Bb4:2 D5:2 F5:4 D5:2 -:2", "C5:4 A4:2 -:2 F4:2 A4:2 C5:2 -:2", "Bb4:2 -:2 D5:2 -:2 G5:4 F5:2 D5:2", "E5:6 C#5:2 A4:4 -:4",
          "-:2 A4:2 D5:2 F5:2 E5:2 D5:2 -:4", "-:2 G4:2 Bb4:2 D5:2 G5:4 D5:2 -:2", "E5:2 -:2 G5:2 E5:2 C5:4 -:4", "F5:2 -:2 A5:2 F5:2 C5:4 -:4",
          "D5:4 Bb4:2 -:2 G4:2 Bb4:2 D5:4", "C#5:4 E5:2 -:2 G5:2 E5:2 C#5:4", "D5:6 F5:2 D5:4 A4:4", "D5:4 -:12"] },
        { i: "bell", v: 0.06, ring: 0.5, bars: [R, R, R, "-:12 A5:2 F5:2", R, R, R, "-:12 E5:2 A5:2", R, R, R, "-:12 A5:2 F5:2", R, R, R, "-:8 A5:4 D5:4"] },
        { i: "bass", v: 0.18, gate: 0.7, bars: [b.Dm, b.Gm, b.C, b.F, b.Bb, b.FA, b.Gm, b.A, b.Dm, b.Gm, b.C, b.F, b.Gm, b.A, b.Dm, b.end] },
        { i: "drum", v: 0.7, bars: [d, d, d, d, d, d, d, d, d, d, d, d, d, d, d, d] }
      ]
    } };
  })();

  // The other three big dreams. One frame for all of them (the same bass figure and drums as each other, and the same
  // shape), and each has a tune and a temper of its own. They always start from the top.
  function big(o) {
    function rf(n) { var lo = n[0], hi = n[1]; return lo + ":2 " + lo + ":2 -:2 " + lo + ":2 " + hi + ":2 -:2 " + lo + ":2 " + hi + ":2"; }
    var c = o.chords.split(/[ |]+/), d = o.drum || "k.h.s.hkk.h.s.h.", f = o.fill || "k.h.s.hkk.s.s.h.", dr = [];
    for (var i = 0; i < 16; i++) dr.push(i % 8 === 7 ? f : d);
    return { a: { bpm: o.bpm, bars: 16, key: o.key, top: true, echo: { steps: 2, fb: 0.22, wet: 0.16 }, chords: o.chords, parts: [
      { i: o.voice || "lead", v: o.v, gate: o.gate || 0.85, bars: o.tune },
      { i: "pulsebass", v: 0.15, bars: c.map(function (k) { return rf(o.bass[k]); }) },
      { i: "pad", v: 0.034, bars: c.map(function (k) { return o.pad[k] + ":16"; }) },
      { i: "drum", v: o.dv, bars: dr }
    ] } };
  }
  // stern: it only wants the floor clean
  A.boss_vacuum = big({ bpm: 116, key: "E minor", v: 0.15, dv: 0.95, gate: 0.8,
    chords: "Em Em G Am | Em Em C D | C D Em G | C D Em Em",
    bass: { Em: ["E2", "E3"], G: ["G2", "G3"], Am: ["A2", "A3"], C: ["C3", "C4"], D: ["D3", "D4"] },
    pad: { Em: "G3+B3+E4", G: "B3+D4", Am: "A3+C4+E4", C: "G3+E4", D: "A3+F#4" },
    tune: ["B4:2 -:2 E5:2 E5:2 -:2 F#5:2 G5:4", "F#5:2 E5:2 -:2 B4:2 E5:4 -:4", "D5:2 -:2 G5:2 G5:2 -:2 A5:2 B5:4", "A5:2 G5:2 -:2 E5:2 C5:4 -:4",
      "B4:2 -:2 E5:2 E5:2 -:2 F#5:2 G5:4", "G5:2 F#5:2 -:2 E5:2 B5:4 -:4", "C5:2 E5:2 G5:4 E5:2 G5:2 -:4", "D5:2 F#5:2 A5:4 F#5:2 D5:2 -:4",
      "G5:6 E5:2 C5:4 E5:4", "A5:6 F#5:2 D5:4 F#5:4", "B5:4 -:2 G5:2 E5:4 -:4", "B5:4 -:2 G5:2 D5:4 -:4",
      "E5:2 E5:2 -:2 G5:2 E5:4 C5:4", "F#5:2 F#5:2 -:2 A5:2 F#5:4 D5:4", "E5:4 B4:4 G5:4 F#5:4", "E5:4 -:4 B4:2 D5:2 -:4"] });
  // heavy, and slower: weather has all day
  A.boss_storm = big({ bpm: 100, key: "D minor", v: 0.105, dv: 1, voice: "reed", drum: "k...s..kk.h.s...", fill: "k...s..kk.s.s.h.",
    chords: "Dm Dm F Gm | Dm Dm Bb C | Bb C Dm F | Bb C Dm Dm",
    bass: { Dm: ["D3", "D4"], F: ["F2", "F3"], Gm: ["G2", "G3"], Bb: ["Bb2", "Bb3"], C: ["C3", "C4"] },
    pad: { Dm: "A3+D4+F4", F: "A3+C4+F4", Gm: "Bb3+D4", Bb: "Bb3+D4+F4", C: "G3+E4" },
    tune: ["D5:6 A4:2 D5:4 F5:4", "F5:2 E5:2 D5:4 A4:4 -:4", "C5:6 A4:2 C5:4 F5:4", "D5:6 C5:2 Bb4:4 -:4",
      "D5:6 A4:2 D5:4 F5:4", "A5:6 G5:2 F5:4 D5:4", "F5:6 D5:2 Bb4:4 D5:4", "E5:6 G5:2 E5:4 -:4",
      "D5:4 -:4 F5:4 -:4", "E5:4 -:4 G5:4 -:4", "A5:8 F5:4 D5:4", "C5:8 A4:4 -:4",
      "D5:4 F5:4 Bb5:6 A5:2", "G5:6 E5:2 C5:4 E5:4", "F5:6 E5:2 D5:4 A4:4", "D5:8 -:8"] });
  // The Cone: a little sad. Nobody ever liked it, and it knows
  A.boss_cone = big({ bpm: 96, key: "A minor", v: 0.15, dv: 0.7, gate: 0.95, drum: "k...s.h.k...s.h.", fill: "k...s.h.k.k.s.h.",
    chords: "Am Am C Dm | Am Am F G | F G Am C | F G Am Am",
    bass: { Am: ["A2", "A3"], C: ["C3", "C4"], Dm: ["D3", "D4"], F: ["F2", "F3"], G: ["G2", "G3"] },
    pad: { Am: "A3+C4+E4", C: "G3+C4+E4", Dm: "A3+D4+F4", F: "A3+C4+F4", G: "G3+B3+D4" },
    tune: ["E5:6 D5:2 C5:4 A4:4", "C5:2 B4:2 A4:8 -:4", "G5:6 F5:2 E5:4 C5:4", "F5:4 D5:8 -:4",
      "E5:6 D5:2 C5:4 E5:4", "A5:6 G5:2 E5:4 -:4", "F5:4 C5:4 A4:4 C5:4", "D5:6 E5:2 D5:4 -:4",
      "A5:8 F5:4 C5:4", "G5:8 D5:4 B4:4", "C5:4 E5:4 A5:8", "G5:6 E5:2 C5:4 -:4",
      "A4:4 C5:4 F5:6 E5:2", "D5:4 G5:4 F5:2 D5:2 B4:4", "C5:6 B4:2 A4:8", "-:8 A4:4 C5:4"] });

  // "morning": C major, played one time. First light, nobody hurrying, and then it is simply day.
  A.morning = { a: {
    bpm: 60, bars: 10, key: "C major", once: true, echo: { steps: 3, fb: 0.34, wet: 0.28 },
    chords: "C F C Am F | G C/E F,G C C",
    parts: [
      { i: "flute", v: 0.15, bars: ["-:8 E5:4 G5:4", "A5:8 G5:4 F5:4", "E5:12 -:4", "-:4 C5:4 E5:4 D5:4", "C5:8 A4:8", "B4:4 D5:4 G5:8", "E5:8 G5:4 -:4", "F5:4 A5:4 G5:4 D5:4", "E5:4 C5:12", R] },
      { i: "pad", v: 0.05, bars: ["G3+C4+E4:16", "A3+C4+F4:16", "G3+C4+E4:16", "A3+C4+E4:16", "A3+C4+F4:16", "G3+B3+D4:16", "G3+C4+E4:16", "A3+C4+F4:8 G3+B3+D4:8", "G3+C4+E4:16", "G3+C4+E4:8 -:8"] },
      { i: "bass", v: 0.165, gate: 1, bars: ["C3:16", "F2:16", "C3:16", "A2:16", "F2:16", "G2:16", "E2:16", "F2:8 G2:8", "C3:16", "C3:8 -:8"] }
    ]
  } };

  // ---------------------------------------------------------------- layers: more of a tune there is already
  // a rally of 4: the shaker doubles. Of 8: a high bell joins in, in the gaps the tune leaves
  A.pingpong_lift = { a: { track: "pingpong", layers: [
    ["shaker", (function () { var s = "h.h.h...h.h.h...", a = []; for (var i = 0; i < 16; i++) a.push(i < 15 ? s : "h.h.h...h......."); return { i: "drum", v: 0.8, bars: a }; })()],
    ["bells", { i: "bell", v: 0.075, ring: 0.3, bars: [
      "-:4 C6:2 F6:2 -:8", "-:8 A5:2 C6:2 F6:4", "-:4 D6:2 F6:2 -:8", "-:8 C6:2 E6:2 G6:4", "-:4 C6:2 F6:2 -:8", "-:8 A5:2 D6:2 F6:4", "-:4 D6:4 -:4 E6:4", "F6:4 -:4 C6:2 A5:2 F6:4",
      "-:6 F6:2 D6:4 Bb5:4", "-:6 F6:2 C6:4 A5:4", "-:6 G6:2 D6:4 Bb5:4", "-:8 E6:4 G6:4", "-:6 F6:2 D6:4 Bb5:4", "-:6 F6:2 C6:4 A5:4", "-:4 D6:4 -:4 E6:4", "F6:4 A5:2 C6:2 F6:4 -:4"] }],
  ] } };
  // floors 6 to 10: somebody else is humming down here
  A.cave_deep = { a: { track: "cave", layers: [
    ["deep", { i: "bell", v: 0.07, ring: 0.4, bars: [
      "-:4 E6:4 -:4 C6:4", "C6:4 A5:4 -:8", "-:4 G6:4 -:4 E6:4", "D6:4 A5:4 -:8", "-:4 E6:4 -:4 C6:4", "C6:4 A5:4 -:8", "-:4 C6:4 -:4 A5:4", "D6:4 G5:4 -:8",
      "-:4 E6:4 -:4 C6:4", "C6:4 A5:4 -:8", "-:4 G6:4 -:4 E6:4", "D6:4 A5:4 -:8", "-:4 A5:4 C6:4 -:4", "G5:4 D6:4 -:8", "-:8 E6:4 C6:4", "A5:4 -:12"] }],
    ["deep", (function () { var a = []; for (var i = 0; i < 16; i++) a.push(".h...h.h.h...h.h"); return { i: "drum", v: 0.6, bars: a }; })()],
  ] } };

  // ---------------------------------------------------------------- handing them over
  var tunes = (TB.tunes = { PICK: PICK, NAMES: NAMES, all: A });
  tunes.on = function (id) { return !!PICK[id]; };
  Object.keys(A).forEach(function (id) {
    var t = A[id][PICK[id]];
    if (!t) return;
    if (t.track) t.layers.forEach(function (l) { audio.addLayer(t.track, l[0], l[1]); });
    else audio.addTrack(id, t);
  });
  // A tune goes on the Tunes list once it has really been heard in a game. (The title's is not on it)
  audio.onHeard = function (name) {
    var st = TB.state;
    if (!st || !st.started || TB.scene === TB.title) return;
    if (!st.tunes || typeof st.tunes !== "object") st.tunes = {};
    st.tunes[name] = 1;
  };
  tunes.heard = function (st) { return NAMES.filter(function (n) { return st.tunes && st.tunes[n[0]] && audio.has(n[0]); }); };
})();
