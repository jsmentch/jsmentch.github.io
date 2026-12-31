#!/usr/bin/env python3
"""Write the listening page: every new tune beside the one that played there before, three at a time.

  python3 tools/tibbies/tunes_page.py DIR      writes DIR/index.html

One file with everything in it (the game's own audio.js and tunes.js are copied in whole), so it opens from the disk
with no network. It is for choosing, and is never part of the site: write it somewhere outside the repo.
"""
import json, os, sys
HERE = os.path.dirname(os.path.abspath(__file__))
JS = os.path.join(os.path.dirname(os.path.dirname(HERE)), "assets", "tibbies", "js")
# (id, version, name, where it is heard, what it is like). `now` is what plays there today: (track, words)
BATCHES = [
    [("shelter", "a", "Storm shelter A", "Thunder and fireworks in the valley", "A slow music box, rocking."),
     ("shelter", "b", "Storm shelter B", "Thunder and fireworks in the valley", "A music box that keeps turning, with a few long notes over it."),
     ("meadow", "a", "Far Meadow", "The Far Meadow, where other tibbies walk", "Open and friendly. A bell answers the tune.")],
    [("wild", "a", "Wild places A", "The meadow, the forest and the lake, by day", "One long, easy walk with a flute."),
     ("wild", "b", "Wild places B", "The meadow, the forest and the lake, by day", "The flute calls and the hills answer."),
     ("pingpong_lift", "a", "Ping-pong lift", "The ping-pong table, as a rally grows", "Today's tune, note for note, with a faster shaker from 4 hits and a high bell from 8.")],
    [("booda", "a", "Booda A", "After six seconds beside Booda, by day or night", "Very slow. A flute, with a playful part in the middle."),
     ("booda", "b", "Booda B", "After six seconds beside Booda, by day or night", "Very slow. A bell has the tune, with a playful part in the middle.")],
    [("heights", "a", "High places", "The pass and the hilltop, by day", "Thin air, and a horn a long way off."),
     ("cave_deep", "a", "Deeper caves", "Cave floors 6 to 10", "Today's cave tune, note for note, with a second bell and a busier shaker."),
     ("festival", "a", "Festival night", "Cave floors 11 to 15", "Lanterns and a dance.")],
    [("waiting", "a", "The Waiting Room", "Cave floors 16 to 20", "Very polite, with a clock ticking."),
     ("morning", "a", "Quiet morning", "One time only, on the morning after The Cone", "First light. It plays once and stops."),
     ("shades", "a", "New sunglasses", "A short sound when you find a new color", "Three cool notes.")],
    [("boss_vacuum", "a", "The Hoover King", "The big dream on floor 10", "Stern. It only wants the floor clean."),
     ("boss_storm", "a", "The Thunderhead", "The big dream on floor 15", "Slow and heavy."),
     ("boss_cone", "a", "The Cone", "The big dream on floor 20", "A little sad.")],
]
NOW = {"shelter": [["valley", "valley, by day"], ["night", "night"]], "meadow": [["valley", "valley"]], "wild": [["valley", "valley"]], "booda": [["valley", "valley, by day"], ["night", "night"]],
       "heights": [["valley", "valley"]], "festival": [["cave", "caves"]], "waiting": [["cave", "caves"]], "morning": [["valley", "valley"]],
       "boss_vacuum": [["boss", "big dream"]], "boss_storm": [["boss", "big dream"]], "boss_cone": [["boss", "big dream"]]}
STEPS = {"pingpong_lift": ["pingpong", [["Today's tune", []], ["Rally of 4", ["shaker"]], ["Rally of 8", ["shaker", "bells"]]]], "cave_deep": ["cave", [["Today's tune", []], ["Floors 6 to 10", ["deep"]]]]}
CSS = """
:root{color-scheme:light dark;--bg:#fbf5e9;--card:#fffdf8;--ink:#3a2a38;--soft:#75626f;--line:#dfd2c0;--go:#8a3f2a;--on:#fff8ec}
@media(prefers-color-scheme:dark){:root{--bg:#231a26;--card:#2f2433;--ink:#f7ecd9;--soft:#bfaebb;--line:#4b3b50;--go:#f0b45c;--on:#2b1d2a}}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.5 system-ui,sans-serif}
main{max-width:720px;margin:0 auto;padding:28px 16px 110px}h1{font-size:26px;margin:0 0 6px}h2{font-size:18px;margin:34px 0 10px}h3{font-size:17px;margin:0}p{margin:4px 0}
.soft{color:var(--soft);font-size:15px}.card{background:var(--card);border:1px solid var(--line);border-radius:6px;padding:14px 16px;margin:0 0 10px}
.row{display:flex;flex-wrap:wrap;gap:8px;margin-top:10px}button{font:inherit;font-size:15px;min-height:44px;padding:8px 14px;border-radius:5px;border:1px solid var(--go);background:none;color:var(--go);cursor:pointer}
button.main{background:var(--go);color:var(--on);font-weight:600}button.old{border-color:var(--line);color:var(--ink)}button[aria-pressed=true]{outline:3px solid var(--ink);outline-offset:2px}
button:focus-visible{outline:3px solid var(--ink);outline-offset:2px}.tag{font-size:13px;color:var(--soft)}
#bar{position:fixed;left:0;right:0;bottom:0;background:var(--card);border-top:1px solid var(--line);padding:10px 16px;display:flex;gap:12px;align-items:center;justify-content:center}#say{font-variant-numeric:tabular-nums}
"""
RUN = """
(function () {
  var A = TB.audio, T = TB.tunes, box = document.getElementById("list"), on = null, btns = [];
  function el(tag, cls, text, to) { var e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; if (to) to.appendChild(e); return e; }
  // every version under a name of its own, whichever is picked for the game
  Object.keys(T.all).forEach(function (id) { Object.keys(T.all[id]).forEach(function (v) {
    var t = T.all[id][v];
    if (!t.track) A.addTrack(id + "_" + v, t); else if (T.PICK[id] !== v) t.layers.forEach(function (l) { A.addLayer(t.track, l[0], l[1]); });
  }); });
  function layers(id, want) { T.all[id].a.layers.forEach(function (l) { A.layer(T.all[id].a.track, l[0], want.indexOf(l[0]) >= 0); }); }
  function mark() { btns.forEach(function (b) { b.el.setAttribute("aria-pressed", String(b === on)); b.el.textContent = (b === on ? "Stop: " : "Play: ") + b.label; }); }
  function stop() { on = null; A.music(null); mark(); }
  function button(row, label, cls, track, id, want, name) {
    var b = { label: label, el: el("button", cls, "", row), track: track, name: name };
    b.el.type = "button"; btns.push(b);
    b.el.onclick = function () {
      A.unlock();
      if (on === b) { stop(); return; }
      if (!on || on.track !== track) A.dev.forget();   // from the first bar (but a layer comes in over the tune that is playing)
      on = b;
      Object.keys(STEPS).forEach(function (k) { layers(k, k === id ? want : []); });   // (today's cave tune has no extra bell, whatever was tried before)
      A.music(track); mark();
    };
  }
  BATCHES.forEach(function (list, i) {
    el("h2", "", "Batch " + (i + 1), box);
    list.forEach(function (t) {
      var id = t[0], c = el("section", "card", "", box), row;
      el("h3", "", t[2], c); el("p", "", t[4], c); el("p", "soft", "Heard: " + t[3] + ".", c);
      if (T.all[id] && T.all[id].b) el("p", "tag", T.PICK[id] === t[1] ? "This is the one in the test copy of the game now." : "Not in the test copy now.", c);
      row = el("div", "row", "", c);
      if (id === "shades") {
        [["Play: the new sound", "main", "shades"], ["Play: today's sound", "old", "chest"]].forEach(function (s) { var b = el("button", s[1], s[0], row); b.type = "button"; b.onclick = function () { A.unlock(); A.play(s[2]); }; });
      } else if (STEPS[id]) STEPS[id][1].forEach(function (s) { button(row, s[0], s[1].length ? "main" : "old", STEPS[id][0], id, s[1], t[2] + ", " + s[0]); });
      else {
        button(row, t[2], "main", id + "_" + t[1], null, null, t[2]);
        NOW[id].forEach(function (n) { button(row, "today's tune (" + n[1] + ")", "old", n[0], null, null, "Today's tune (" + n[1] + ")"); });
      }
    });
  });
  el("h2", "", "Game sounds over the music", box);
  var c = el("section", "card", "", box); el("p", "", "Start a tune, then tap these to hear if they get along.", c);
  var row = el("div", "row", "", c);
  [["Bark", "bark"], ["Thunder", "thunder"], ["Firework", "pop"], ["Coin", "coin"], ["Bat", "ping"], ["Heart", "heart"]].forEach(function (s) { var b = el("button", "old", s[0], row); b.type = "button"; b.onclick = function () { A.unlock(); A.play(s[1]); }; });
  document.getElementById("stop").onclick = stop;
  A.init(); mark();
  setInterval(function () {
    var s = A.dev.state(), p = s.players[s.players.length - 1], say = document.getElementById("say");
    if (on && A.wanted() === null) { on = null; mark(); }   // (the morning tune has come to its end)
    if (!on || !p || !s.ctx) { say.textContent = "Nothing is playing."; return; }
    var at = (s.ctx.currentTime - p.origin) % p.c.dur; if (at < 0) at = 0;
    say.textContent = on.name + ", bar " + (Math.floor(at / (16 * p.c.step)) + 1) + " of " + p.c.bars;
  }, 200);
})();
"""

def write(where, js=JS):
    rd = lambda n: open(os.path.join(js, n), encoding="utf-8").read()
    code = "window.TB = { state: { settings: { sound: true, music: true } } };\n" + rd("audio.js") + "\n" + rd("tunes.js") + "\nvar BATCHES = %s, NOW = %s, STEPS = %s;\n" % tuple(json.dumps(x, ensure_ascii=False) for x in (BATCHES, NOW, STEPS)) + RUN
    assert "</script" not in code.lower()
    html = """<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Little Lions: tunes to choose from</title>
<style>%s</style></head><body><main>
<h1>Little Lions: tunes to choose from</h1>
<p>Say yes, no, or A or B for each one. A no means that moment keeps today's tune.</p>
<p class="soft">Headphones and a phone speaker both count. If an iPhone is silent, check its ring switch. To point at a spot, say the bar number shown below.</p>
<div id="list"></div></main>
<div id="bar"><span id="say" aria-live="off">Nothing is playing.</span><button type="button" id="stop" class="old">Stop</button></div>
<script>
%s
</script></body></html>
""" % (CSS, code)
    os.makedirs(where, exist_ok=True)
    p = os.path.join(where, "index.html")
    open(p, "w", encoding="utf-8").write(html)
    return p

if __name__ == "__main__":
    if len(sys.argv) != 2: sys.exit(__doc__)
    print("wrote", write(sys.argv[1]))
