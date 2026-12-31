#!/usr/bin/env python3
"""Read the tunes over: wrong notes, clashes, seams and loudness. Changes nothing in the game.

  python3 tools/tibbies/check_tunes.py            every tune, one paragraph each
  python3 tools/tibbies/check_tunes.py wild_a     only these
  python3 tools/tibbies/check_tunes.py --page DIR also writes DIR/index.html, the listening page

It runs the real audio.js and tunes.js (with osascript, so on a Mac) to get the notes as the game would book them,
and then plays them with numpy and scipy through a copy of the same voices, filters, echo and compressor. That is
near the browser, not the same as it: use it to compare one tune with another. It cannot say if a tune is any good.
"""
import json, os, re, subprocess, sys, tempfile
HERE = os.path.dirname(os.path.abspath(__file__))
JS = os.path.join(os.path.dirname(os.path.dirname(HERE)), "assets", "tibbies", "js")
SR = 32000
DUMP = """
ObjC.import("Foundation");
function rd(p) { return $.NSString.stringWithContentsOfFileEncodingError(p, 4, null).js; }
function run(a) {
  var warns = [], w = { TB: { state: null }, console: { warn: function (x, y) { warns.push(y); } } };
  new Function("window", "console", rd(a[0]))(w, w.console);
  new Function("window", "console", rd(a[1]))(w, w.console);
  var au = w.TB.audio, T = w.TB.tunes, first = ["title", "valley", "night", "cave", "boss", "pingpong", "ending"], base = au.dev.tracks();
  first = first.map(function (n) {
    var t = {}, k, src = base[n].track;
    for (k in src) t[k] = src[k];
    t.parts = src.parts.filter(function (p) { return !p.layer; });
    au.addTrack("old_" + n, t);
    return "old_" + n;
  });
  var names = first.slice();
  Object.keys(T.all).forEach(function (id) {
    Object.keys(T.all[id]).forEach(function (v) {
      var t = T.all[id][v], k, o = {};
      if (!t.track) { au.addTrack(id + "_" + v, t); names.push(id + "_" + v); return; }
      var src = au.dev.tracks()["old_" + t.track].track, seen = [];
      t.layers.forEach(function (l) { if (seen.indexOf(l[0]) < 0) seen.push(l[0]); });
      seen.forEach(function (key, i) {       // each step of the lift is a tune of its own here
        o = {}; for (k in src) o[k] = src[k];
        o.parts = src.parts.concat(t.layers.filter(function (l) { return seen.indexOf(l[0]) <= i; }).map(function (l) { return l[1]; }));
        o.from = src.parts.length;
        var nm = id + "_" + v + (seen.length > 1 ? i + 1 : "");
        au.addTrack(nm, o); names.push(nm);
      });
    });
  });
  var all = au.dev.tracks(), out = {};
  names.forEach(function (n) { out[n] = all[n]; });
  return JSON.stringify({ tracks: out, inst: au.dev.inst, warns: warns, pick: T.PICK });
}
"""

def dump():
    with tempfile.NamedTemporaryFile("w", suffix=".js", delete=False) as f:
        f.write(DUMP)
    try:
        return json.loads(subprocess.check_output(["osascript", "-l", "JavaScript", f.name, os.path.join(JS, "audio.js"), os.path.join(JS, "tunes.js")]))
    finally:
        os.unlink(f.name)

# ------------------------------------------------------------------ the notes
NAMES = "C C# D Eb E F F# G G# A Bb B".split()
SCALE = {"major": [0, 2, 4, 5, 7, 9, 11], "minor": [0, 2, 3, 5, 7, 8, 10]}
LEADS = ("lead", "reed", "nasal", "flute")
def nn(n): return NAMES[n % 12] + str(n // 12 - 1)

def notes(t):
    """what is written, in sixteenths: (start, length, notes, part)"""
    return [(e["s"], e["d"], e["n"], e["p"]) for e in t["events"] if "n" in e]

def read_over(name, t):
    out, parts, ev, steps = [], t["track"]["parts"], notes(t), t["bars"] * 16
    m = re.match(r"([A-G][#b]?) (major|minor)", t["key"])
    root = {"C": 0, "D": 2, "E": 4, "F": 5, "G": 7, "A": 9, "B": 11}[m.group(1)[0]] + (1 if "#" in m.group(1) else 0)
    scale = {(root + x) % 12 for x in SCALE[m.group(2)]}
    odd = sorted({nn(n) for s, d, ns, p in ev for n in ns if n % 12 not in scale})
    if odd: out.append("outside the key: " + " ".join(odd))
    melody = [i for i, p in enumerate(parts) if p["i"] in LEADS or (p["i"] == "pluck" and p["v"] > 0.2) or (p["i"] == "bell" and p["v"] >= 0.12)]
    low = [i for i, p in enumerate(parts) if p["i"] in ("bass", "pulsebass")]
    for i, p in enumerate(parts):
        ns = [n for s, d, x, q in ev if q == i for n in x]
        if not ns: continue
        lo, hi = {"bass": (28, 57), "pulsebass": (28, 62), "pad": (50, 70), "bell": (53, 93)}.get(p["i"], (50, 86))
        if min(ns) < lo or max(ns) > hi: out.append("part %d %s goes out of range: %s to %s" % (i, p["i"], nn(min(ns)), nn(max(ns))))
    # a semitone (or a ninth of one) held against anything else for an eighth or more, and a tune on the beat a tritone from the bass
    seen = set()
    for a in range(len(ev)):
        for b in range(a + 1, len(ev)):
            (s1, d1, n1, p1), (s2, d2, n2, p2) = ev[a], ev[b]
            if s2 >= s1 + d1: break
            lap = min(s1 + d1, s2 + d2) - max(s1, s2)
            if lap < 2 or p1 == p2: continue
            for x in n1:
                for y in n2:
                    gap = abs(x - y) % 12
                    if gap in (1, 11) and abs(x - y) in (1, 13) : seen.add((max(s1, s2), "%s against %s for %d" % (nn(min(x, y)), nn(max(x, y)), lap)))
                    if gap == 6 and lap >= 4 and (p1 in low) != (p2 in low) and (p1 in melody or p2 in melody): seen.add((max(s1, s2), "tritone %s over %s for %d" % (nn(max(x, y)), nn(min(x, y)), lap)))
    for s, w in sorted(seen): out.append("bar %d step %d: %s" % (s // 16 + 1, s % 16, w))
    line = sorted((s, d, x[0]) for s, d, x, p in ev if p in melody)
    if line:
        sung = sum(d for s, d, n in line); leaps = [abs(line[i + 1][2] - line[i][2]) for i in range(len(line) - 1)]
        run = best = 0; at = 0
        for s, d, n in line:
            run = run + d if s <= at else d
            at = max(at, s + d); best = max(best, run)
        seam = steps - at + line[0][0]
        out.append("tune: %s to %s, sounding %d%% of the time, longest go without a breath %.1f bars, widest leap %d semitones, over the seam: %d sixteenths of rest then %+d semitones" % (
            nn(min(n for s, d, n in line)), nn(max(n for s, d, n in line)), 100 * sung / steps, best / 16, max(leaps), seam, line[0][2] - line[-1][2]))
    starts = {}
    for e in t["events"]:
        starts[e["s"] // 16] = starts.get(e["s"] // 16, 0) + len(e.get("n", [0]))
    out.append("notes begun in a second: %.0f at most" % (max(starts.values()) / (16 * t["step"])))
    return out

# ------------------------------------------------------------------ playing it
def play(t, INST, loops=2, seed=1):
    import numpy as np
    from scipy.signal import lfilter
    rng = np.random.default_rng(seed)
    n = int((t["dur"] * loops + 0.5) * SR); tr = t["track"]
    def biquad(x, kind, f, q):
        w = 2 * np.pi * f / SR; c, s = np.cos(w), np.sin(w)
        if kind == "lowpass": al = s / (2 * 10 ** (q / 20)); b = [(1 - c) / 2, 1 - c, (1 - c) / 2]
        else: al = s / (2 * q); b = [al, 0, -al]
        return lfilter(np.array(b) / (1 + al), np.array([1, -2 * c / (1 + al), (1 - al) / (1 + al)]), x)
    def pulse(duty, soft):
        k = np.arange(1, 21); a = (2 / (k * np.pi)) * np.sin(k * np.pi * duty) / (1 + (k / soft) ** 2)
        x = np.arange(4096) / 4096; y = (a[:, None] * np.cos(2 * np.pi * k[:, None] * x)).sum(0)
        return y / np.abs(y).max()
    TAB = {"pulse": pulse(.25, 9), "square": pulse(.5, 9), "thin": pulse(.125, 10)}
    def osc(kind, f, m, vib=0, on=0):
        ph = np.arange(m) / SR * f
        if vib:
            tt = np.arange(m) / SR; dep = np.clip((tt - 0.16) / 0.26, 0, 1) * vib * f
            ph = np.cumsum(f + dep * np.sin(2 * np.pi * 5.1 * tt)) / SR
        ph = ph % 1
        if kind == "sine": return np.sin(2 * np.pi * ph)
        if kind == "triangle": return 2 / np.pi * np.arcsin(np.sin(2 * np.pi * ph))
        return TAB[kind][(ph * 4096).astype(int) % 4096]
    def env(m, a, peak, sus, dtau, off, rtau):
        x = np.arange(m) / SR; e = np.where(x < a, peak * x / a, peak * (sus + (1 - sus) * np.exp(-np.maximum(x - a, 0) / dtau)))
        at = np.interp(off, x, e); return np.where(x >= off, at * np.exp(-np.maximum(x - off, 0) / rtau), e)
    def put(buf, t0, x):
        i = int(t0 * SR); x = x[:max(0, n - i)]; buf[i:i + len(x)] += x
    def hz(k): return 440 * 2 ** ((k - 69) / 12)
    def ktrack(f): return min(1.18, max(0.72, (523.25 / f) ** 0.3))
    noise = rng.uniform(-1, 1, SR * 2)
    def hiss(dur, vol, f, q, a):
        tau = max(.004, (dur - a) / 4.5); m = int((dur + tau) * SR); o = rng.integers(0, SR)
        return biquad(noise[o:o + m], "bandpass", f, q) * env(m, a, vol, 1, 1, a, tau)
    dry = np.zeros(n); send = np.zeros(n)
    for pi, part in enumerate(tr["parts"]):
        I = INST[part["i"]]; buf = np.zeros(n)
        for e in t["events"]:
            if e["p"] != pi: continue
            for L in range(loops):
                t0 = e["t"] + L * t["dur"]; base = part["v"] * e["v"]
                if I.get("drum"):
                    k = e["k"]
                    if k == "k":
                        m = int(.32 * SR); x = np.arange(m) / SR; f = np.where(x < .09, 160 * (47 / 160) ** (x / .09), 47)
                        put(buf, t0, np.sin(2 * np.pi * np.cumsum(f) / SR) * env(m, .004, .24 * base, 1, 1, .02, .045))
                    elif k == "s":
                        put(buf, t0, hiss(.08, .12 * base, 1700, .9, .002)); m = int(.055 * SR)
                        put(buf, t0, osc("triangle", 175, m) * env(m, .002, .07 * base, 1, 1, .002, .0096))
                    elif k == "h": put(buf, t0, hiss(.035, .0555 * base, 5200, 1.1, .003))
                    elif k == "o": put(buf, t0, hiss(.11, .05 * base, 4600, 1, .012))
                    elif k == "t":
                        m = int(.043 * SR); put(buf, t0, osc("sine", 920, m) * env(m, .002, .05 * base, 1, 1, .002, .0073))
                    continue
                for k in e["n"]:
                    f = hz(k)
                    if I.get("bell"):
                        for r, lv, rg in ((1, 1, 1), (2, .26, .5), (3, .09, .28)):
                            tau = part.get("ring", .45) * rg; m = int((.01 + tau * 6) * SR)
                            put(buf, t0, osc("sine", f * r, m) * env(m, .005, base * ktrack(f) * lv, 1, 1, .005, tau))
                        continue
                    on = max(e["len"] * part.get("gate", I["gate"]), .03); off = max(on, I["a"] + .01); m = int((off + I["r"] * 2 + .02) * SR)
                    peak = base * (ktrack(f) if I.get("kt") else 1) * (.55 if I.get("chorus") else 1)
                    x = osc(I["wave"], f, m, I.get("vib", 0) if on >= .42 else 0)
                    if I.get("chorus"):
                        c = 2 ** (I["chorus"] / 1200); x = osc(I["wave"], f / c, m) + osc(I["wave"], f * c, m)
                    if I.get("sub"): x = x + I["sub"] * osc("square", f * 2, m)
                    put(buf, t0, x * env(m, I["a"], peak, I["s"], I["d"], off, I["r"] / 3))
        buf = biquad(buf, "lowpass", part.get("lp", I["lp"]), .6)
        dry += buf; send += buf * part.get("send", I["send"])
    e = tr.get("echo") or {"steps": 3, "fb": .25, "wet": .2}
    D = int(min(1.4, e["steps"] * t["step"]) * SR); wet = np.zeros(n + D)
    x = send
    for _ in range(8):
        x = biquad(np.concatenate([np.zeros(D), x])[:n], "lowpass", 1900, 0); wet[:n] += x; x = x * e["fb"]
    out = (dry + wet[:n] * e["wet"]) * tr.get("vol", 1) * .62
    out = biquad(out, "lowpass", 5200, .5)
    # the compressor: threshold -16, knee 12, ratio 6, with the browser's own make-up gain
    def curve(db): return np.where(db < -16, db, np.where(db < -4, db + (1 / 6 - 1) * (db + 16) ** 2 / 24, -9 + (db + 4) / 6))
    hop = 32; lev = np.abs(out[:n // hop * hop]).reshape(-1, hop).max(1); g = np.empty(len(lev)); cur = 1.0
    want = 10 ** ((curve(20 * np.log10(lev + 1e-9)) - 20 * np.log10(lev + 1e-9)) / 20)
    up, dn = 1 - np.exp(-hop / SR / .25), 1 - np.exp(-hop / SR / .005)
    for i, w in enumerate(want):
        cur += (w - cur) * (dn if w < cur else up); g[i] = cur
    make = (1 / 10 ** (float(curve(np.array(0.0))) / 20)) ** .6
    return out[:len(g) * hop] * np.repeat(g, hop) * make * .7

def loud(x, t):
    """peak, rms, rms of what a phone speaker gives (above 250 Hz), and the quietest and loudest bar"""
    import numpy as np
    from scipy.signal import butter, sosfilt
    db = lambda v: 20 * np.log10(max(1e-9, v)); rms = lambda y: db(np.sqrt(np.mean(y ** 2)))
    n = int(t["dur"] * SR); two = x[n:2 * n] if len(x) >= 2 * n else x[:n]; bar = n // t["bars"]
    bars = [rms(two[i * bar:(i + 1) * bar]) for i in range(t["bars"])]
    return db(np.abs(two).max()), rms(two), rms(sosfilt(butter(4, 250, "high", fs=SR, output="sos"), two)), min(bars), max(bars)

if __name__ == "__main__":
    args = sys.argv[1:]
    if "--page" in args:
        i = args.index("--page"); where = args[i + 1]; del args[i:i + 2]
        import tunes_page
        print("wrote", tunes_page.write(where, JS))
        if not args: sys.exit()
    d = dump()
    if d["warns"]: print("WARNINGS:", d["warns"])
    for name, t in d["tracks"].items():
        if args and name not in args: continue
        one = bool(t["track"].get("once"))
        r = loud(play(t, d["inst"], 1 if one else 2), t)
        print("%-18s %3d bpm %4.0f s  peak %5.1f  rms %5.1f  phone %5.1f  bars %5.1f to %5.1f" % ((name, t["bpm"], t["dur"]) + r))
        if not name.startswith("old_") or args:
            for l in t["problems"] + read_over(name, t): print("     " + l)
