# Little Lions: what comes next (plan, written at 2.3.5)

This is the plan for seven things, in the order they would ship. Each part has a plain section for the owner first, then the programmer's notes, the build steps and what was and was not checked in the code. Every design was read against the real code by two reviewers, twice, and rewritten to answer what they found. Nothing was run: numbers are starting values to tune by play and by the test players.

**This top section is the latest word. Where a part below says something else (a version number, renaming, Story and the causes, Waffles), this section wins.**

## Decided

- **The Big Park is on hold (part 7).** It was built and the owner played it: too easy, no real rival, not exciting. It is not in the game. The other dog only barked when you missed, the water bowl was no game, and a good player never felt any danger. If it comes back, it is as separate quests that each unlock one particular dog, not as a park of small games. Until then blue and pink sunglasses are found like the others.
- **New idea, not planned yet: an adventure mode, a roguelike.** You go out into a world that is made new each time, try to last out there, and bring supplies home that unlock more for the mode. Like the late part of A Dark Room. How far to go before turning back is the player's choice. The dog quests above could be things found out there. To be planned with the owner before anything is built.
- Ping-pong stays one game at one table. No 3D version. It gets a bat you can see that is the whole rule, then spin and aim you choose. The small side paddle becomes a wide bat held in front, picked from A/B sketches. On sideways phones the table gets wider so the bat is the same size as on upright ones.
- Two kinds of game, picked at New game and never changed: Normal (balanced, can go on the score board) and Story (a lot easier, never on the score board). Games saved before this are Normal.
- Story: the blinking time after a bump is 3 seconds on every floor. Normal stays 2 seconds on every floor.
- Story caves: you start with 7 hearts, on top of the other Story helps. The aim: a poor player can get to floor 20. (Winning the main game needs floor 5, where Jampa is lost.) Checked with a clumsy test player.
- Story: once on each floor the pup gets back up with full hearts, kept only if the clumsy test player needs it to get to floor 20.
- Waffles' wish is the same in both kinds of game: win once. No two-games shortcut; the ping-pong fix and the head start are enough.
- Story ping-pong: each game lost in a row starts the next one a point further ahead. Lose one, start 1 up. Lose three in a row, start 3 up. (Planned top: 4 up, since a game is first to 5. A win sets it back to 0.)
- Story can visit the Far Meadow and sign the guest book. That is all: it gives no biscuits to causes or to players, and posts no scores.
- Once a game begins, the name, face and colors are locked, in the Far Meadow too. Only what is worn on the head, neck and eyes can change. No renaming.
- Sunglasses can be worn, with colors found rarely. Tortoiseshell is François's alone, and he wears his now and then.
- Quieting floor 20 or deeper with somebody, or as them, gives them one heart, once each. Animals who already have a brave ribbon get theirs the next time the save loads, once.
- Booda is a friend who lives in the valley and a kind you can play as. His grey muzzle is shown and is his alone. His line "I had a hard winter once. Then spring came. I am still sitting in it." stays.
- None of this is a first-number update. Deep cave hearts, the locked look and sunglasses, Booda and music are third-number updates. The Big Park moves the middle number.

## The order

| Order | Version | What | Waits on you for |
|---|---|---|---|
| 0 | server | One server update that raises every list limit at once, so no later step needs another | nothing |
| 1 | 2.3.6 | Ping-pong clean hit: the bat is the rule, a landing mark, the same game on every screen | bat sketch A/B |
| 2 | 2.4.0 | Normal and Story games (to confirm: middle number, since it adds a new kind of game) | nothing |
| 3 | 2.4.1 | Deep cave hearts | nothing |
| 4 | 2.4.2 | Locked look and sunglasses, François's tortoiseshell pair | sunglasses sketches |
| 5 | 2.4.3 | Booda | sketches, lines |
| 6 | 2.4.4 | Music: storm shelter, wild places, Far Meadow, then Booda's tune and the ping-pong lift | drafts, three at a time |
| 7 | 2.4.5 | Ping-pong depth: aim, sweet spot, spin, rally counter | spin trail sketch |
| 8 | 2.5.0 | The Big Park, first small slice: map, four kinds of place, one Best dog | park dog sketches |
| 9 | 2.5.1 | The Pond, gifts for dogs at home, the stall | gift list for the real pets |
| 10 | 2.5.2 | The Top Field and Dorje, the tibbie who sits apart | his name, look and lines |

## Still open

1. **The name on the score board.** Today, posting a score asks for a name, which can differ from the tibbie's. With no renaming, the plan is to drop that question and always use the tibbie's own name. Say so if you want the board name kept.
2. **Version numbers for ping-pong and Story.** You did not say. Planned: clean hit 2.3.6, Story and Normal 2.4.0, ping-pong depth 2.4.5.

The rest of the questions sit at the end of each part. None of them holds up a step before its own.

## One thing to know

Some lines in the game today say "beat" ("You beat the Dream Caves!", Waffles' "You BEAT him."). A reviewer suggested softer words ("win", "got through"). That is a taste call, not a rule you gave: nothing changes unless you want it.

---

# 1. Ping-pong: clean, skilful, joyful

### For the owner

**What was wrong (I read all 846 lines, drawing code too).** The game never tested the paddle you see. It tested an invisible zone around the middle of your dog, once, in a single frame.

- The paddle is drawn resting 15 px to one side, and its picture reaches about 20 px out. The real zone stops at 15 px on an upright phone and 13 px sideways. So a ball can pass through the drawn paddle and count as a miss.
- A ball on your empty side counts as a hit, and the paddle jumps across to it.
- If you arrive one frame late, the ball passes through a dog standing right on it.
- After a miss the ball keeps flying, right over your dog.
- The ball bends in the air by almost a whole paddle width, and nothing shows where it will arrive.
- The zone is about 60% bigger on a sideways phone than an upright one. Keys move at half the speed of a finger.

**What you get.**

1. **One thing hits the ball: the bat.** It is a wide bat held in front of your animal, centred, always in the same place. It only lifts up or down to the height of the ball. It never slides sideways by itself. If the ball touches the bat, you hit it. If not, you do not. François plays by the same rule.
2. **The bat is always wider than the animal behind it.** This is true for every kind you can play as, big dogs and cats too. So a ball that gets past the bat is also past your animal.
3. **A missed ball stops at the bat line.** It drops onto the deck in front of you and is gone. It never flies on through your dog.
4. **A landing mark.** As soon as he hits, a small ring shows where the ball will bounce and a tick on your edge shows where it will arrive.
5. **A little kindness, with nothing hidden.** The ball waits at the bat line for a blink (at most 0.07 s). If your bat gets there in that blink, it is a hit. The ball is never drawn past the bat and then counted as a hit.
6. **The same game everywhere.** Same bat size against the table, same speed for keys, mouse and finger. On an upright phone there is a thumb strip under your dog so your thumb does not hide it.
7. **Skill you choose and can see** (second release):
   - **Aim:** the middle of the bat sends it straight, the ends send it wide. A dot on his side shows where your shot will go.
   - **Sweet spot:** the middle of the bat has a lighter stripe you can see. A hit on the stripe is 10% faster, with a brighter ping and a star.
   - **Spin:** slide through the ball and it kicks sideways after the bounce. Stand still for a flat shot. Brush marks show on the bat before you hit.
   - **Serve:** it goes where you stand, with an arrow showing the spot. No random drift.
8. **Feel:** a tiny freeze and squash on every hit, the ping climbs a scale as the rally grows, a rally counter, a soft mark showing how close a miss was, the crowd stands up for long rallies, and a final card with your longest rally and sweet hits.
9. **Story mode** gets a bat you can see is wider, because the drawn bat is the rule there too.

**What stays the same.** The table by the cafe, afternoons only, first to five, no outs and no net faults, his dry lines, the balloon he thinks he hears, his dance, Forfeit, 15 biscuits for a win, Waffles' wish, the "Table champion" sticker, and the wins column on the score board. No Long Hall. He still gets harder as your wins grow (up to 12) and never secretly easier.

**Left out on purpose.** High balls and a smash. They put too many small zones on one bat. They can be a later, separate add-on once you have played the second release.

**Two lines of Waffles change**, because of the word rule: his hint becomes "I'd follow anyone who won a game against him. I just want to see his face. Once." and his thanks becomes "You WON. He said 'bon.' He said it through his teeth. I saw." His wish reads "Win a game of ping pong with François".

### For the programmer

All in `assets/tibbies/js/pingpong.js` unless noted. In the shared release order this is 2.3.6 (release 1, fixes only) and 2.9.0 (release 2).

**Review claims, checked**

| Claim | Verdict |
|---|---|
| Hit decided at one instant | Confirmed. Line 334-337: only on the frame `prev < 1 && b.p >= 1`, `Math.abs(b.xe - dog.x) <= L.reach`. |
| Invisible two-sided reach, paddle drawn on one side | Confirmed, and slightly worse. `paddlePos` 554-559 rests at `dogX + d.side*15`; `drawPaddle` 548-549 draws about 16 px wide, so 5 to 7 px of sprite is outside the reach. On a hit it jumps to the ball (`swingPx`, 269). |
| Reach differs by screen | Confirmed. Line 124 `clamp(15/L.half, 0.2, 0.36)`: 0.227 at 188x334 (half 66), 0.36 at 422x195 (half 37), 0.20 on a full-height table. |
| Keys half as fast | Confirmed. `KEY_SPEED` 3.2 vs `PTR_SPEED` 6.5 (13-14), ease 16 vs 30 (372-374). |
| Spin is decoration | Confirmed. `curve` (265) is times `sin(pi*p)`, zero at arrival. `mv` does add 0.3 to aim and 14% speed (248, 253), from raw one-frame velocity. |
| Landing fixed at strike, François reads it | Confirmed. `b.xe` set at 248-252; `ai.aim` built from it at 283. |
| The ball is seen passing through the dog after a miss | Confirmed. After `p = 1` the ball keeps going to `pStop` (about p 1.28, some 58 px past the line on a 194 px table) and `drawBall` 638-663 draws it in front of the player, whose sprite stands at `pFeet = bottom + 24` (126) and can still walk into it. The ball also keeps its sideways speed. |
| A bigger animal is wider than the bat | Confirmed as a risk. `drawPlayer` 620 uses `TB.look.draw` for `st.as`. Sprite canvases in `tools/tibbies/art_friends.py`: Gonpo walk and sit 44x42 (333, 426), Braxton walk 38x38 (397). |
| New | The curve is up to 0.2 half-widths against a reach of 0.227, with no marker. The player's serve has `rnd(-0.15, 0.15)` (242). Banned word in player text: `game.js:230` "Beat François at ping pong"; `tools/tibbies/roster.json:210` (Waffles, `lines.hint[1]`) and `:213` (`lines.thanks[0]`, "You BEAT him."), both built into `data-roster.js` 257 and 260. Outside ping-pong the same check finds `play.js:844` and `play.js:1964` ("You beat the Dream Caves", "You beat the caves"). |

**Release 1 of this feature: clean hit (fixes only)**

Rule in one line: a hit is given exactly when the drawn ball touches the drawn bat. Everything below serves that.

- **R per dog.** `L.reach` is deleted. `G.cfg.R` (player) and `G.cfg.Rf` (François) are the bat half-widths in table half-widths, both 0.26 in Normal. Line 247 (`off`) uses the hitter's own R; line 283 uses `cfg.Rf`. Each bat is drawn from its own R, so a Story bat is visibly wider.
- **Layout** (`layout()` 95-100): `tw = min(w - 44, max(124, round(th*0.6)))`. When `quipAt === "above"` use `fit(78, 62)`. Both phones get the same bat in pixels: upright 124x194 with a 28 px thumb strip under `pFeet`, sideways 124x125 (half 62 in both; today 132 and 74). `R*L.half` is 16.1 px. Windows narrower than 168 px cannot keep this and are not a target.
- **Drawn bat.** Centred on the dog: `paddlePos` returns `dogX`, always. Half-width drawn `floor(R*L.half) - 3` (13 px on phones, bat 26 px wide; 3 is half the ball with its dark rim, `ballSquare` 564). So any drawn overlap is inside the rule, and a hit is never more than a fraction of a pixel clear of the bat sideways. In y the bat sits on the contact line (`lineP` / `lineF`, 125-126) and, once the incoming ball has bounced, lifts over 0.1 s to that ball's arrival height (`ballAt(b, 1).z`, known at the bounce). `d.side` and `swingPx` (148, 250, 269) go. The swing becomes a 3 px forward nudge after contact.
- **Contact by distance, not time.** Replaces 334-337. Keep `dog.xPrev` each frame.
  - The window opens when the ball's leading edge reaches the table side of the bat (3 px before the line) and closes when the ball centre is `PAST = 4` px beyond the line, or after `GRACE = 0.07` s, whichever is later.
  - While the window is open `b.p` is clamped at the 4 px point, so the ball is drawn waiting at the bat and is never shown further past it. At serve pace the wait is about 0.05 s, at top pace about 0.06 s.
  - Inside the window, walk in slices of at most 1/240 s with dog x interpolated and ball x from `ballAt`. The first slice with `|bx - dogX| <= R` is the hit, with that `bx` as `x0`. Same code for both dogs.
  - Pure function `contact(b, R, x0, x1, t0, t1)`, exported on `_test` (838).
- **Miss ends at the line.** When the window closes with no hit: `miss()` (296) as today, plus the ball's x is frozen, it drops the existing 9 px onto the deck over 0.3 s (one soft `bounce`), then `b.live = false`. It no longer runs on to `pStop`. The receiving dog is held still for those 0.3 s (`v = 0`, steering ignored, ears-down frame if the sheet has one). At the moment of a miss the ball's near edge is more than 13 px from the dog's centre, and the body is at most 26 px wide (next item), so ball and animal never share a pixel.
- **Every kind fits behind the bat.** New rule for the pose drawn at the table: its opaque width, centred, is at most 26 px. A small read-only check in `tools/tibbies/build_meta.py` measures the "up" idle and walk frames of all kinds in `look.ANIMALS` (`look.js:10`) and prints any that fail. A kind that fails gets one new "at the table" frame (sitting upright, seen from behind, no wider than 26 px), added through sketch round A, never by changing its approved sprites. The bat is drawn after the animal, in front of it, with a dark outline and a 1 px gap of deck showing between bat and head, for every kind.
- `MOVE = 5.0` for keys and pointer, ease 24 for both (372-374).
- **Marker:** at `strike`, store arrival x. `drawMarks` (665) draws a 5 px ring at the bounce point and a 2x5 tick on the receiver's line, until contact.
- **Player serve:** `xe = dog.x * 0.9`, no random (242). An arrow on the table during "Your serve".
- **Whiff mark:** on a miss, a ghost ball outline where it crossed your line plus two short arcs on the nearer bat end, 0.6 s. Under `0.5*R` away it reads "So close".
- **New phase `paused`:** on `visibilitychange` and when a menu closes (409), hold ball and dogs, count 3-2-1 with the `move` tick, return to `rally`.
- **Contact freeze** 0.045 s (ball drawn on the bat face, 6x2), then 0.06 s of 3x5 stretch. `fillRect` only.
- **Words.** `game.js:230` becomes "Win a game of ping pong with François". `roster.json:210` and `:213` change as in the owner section, then `build_data.py` rebuilds `data-roster.js`. `build_data.py` gains a check that stops the build if "beat", "defeat" or "fight" (whole words, any case) appears in any string of `script.json` or `roster.json`; a second pass over quoted strings in `js/*.js` only prints a warning list, because it will also show the two cave lines in `play.js`, which belong to the combined plan.

**Release 2: skill and joy**

- Ball gets `b.xa = clamp(b.xe + b.kick, -0.95, 0.95)`. `ballAt` (216): unchanged to `pb`, then straight from the bounce point to `xa` at `p = 1`. Marker and contact use `xa`. XMAX 1.04 plus R always reaches it.
- **Brush:** `vs` = dog velocity averaged over 0.12 s. `s = sign(vs) * clamp((|vs| - 1.75)/2.5, 0, 1)`. `kick = 0.22*s`, `curve = 0.12*s`. The `mv` aim and speed terms (248, 253) are removed.
- **Aim:** `off = (bx - dogX)/R` with the hitter's R; `xe = x0*0.3 + off*1.0`. One smooth rule, no zones. Aim dot on the far edge once the incoming ball has bounced.
- **Sweet:** `|off| <= sweetW` (0.25) gives this shot pace x1.10, capped at 2.6 lengths/s. The stripe drawn on the bat is exactly that zone: `2*floor(sweetW*R*L.half)` = 8 px on phones, never under 6 px. It is the only zone on the bat.
- No tip rule, no high ball, no smash in this plan.
- `G.pace` growth 1.075 and `paceMax` (162-164) are unchanged. All of it applies to François too.
- **François and spin:** at your strike he aims at `xe + read*kick`, `read = lerp(0.3, 0.8, k)`. After the bounce plus `lerp(0.12, 0.06, k)` s he re-aims at `xa`. He misses spin by legs, not by dice. `k` stays `clamp(wins, 0, 12)/12` (152), never below 0.
- **Rally counter** from hit 4, scale 2, in the right margin at net height (mirror of `L.scx`).
- **Sounds,** `audio.js` 911-945: `ping` and `pong` pitch steps up C D E G A C per hit (inside the tune's F major), topping out one octave up at hit 6. New `sweet`, `ooh`, `whiff`. All new hiss with attack at least 0.01 s, to avoid the click found on cave floors. Nothing here is timed to music: ping-pong does not use or need `audio.beat()`.
- **Crowd** (`drawCrowd` 627): happy frames from rally 8, plus `ooh` at 8 and 12.
- **Card** (`drawCard` 776): height 88 to 112, adds "Longest rally N", "Sweet hits N", "New best!".

**Story mode hooks (numbers belong to the modes design).** Everything tunable lives in `G.cfg`: `R, Rf, past, grace, move, pace0, paceMax, growth, kick, sweetW, attack, e0, e1, react, vmax, distract, win`. `newMatch` (150) calls one function, `TB.game.ease && TB.game.ease("pong", cfg)`, and does nothing else by mode. Story widens the player by setting `cfg.R` (the modes design's x1.5 gives 0.39: a 42 px bat on phones, drawn that wide, sweet stripe 12 px). There is no `L.reach` any more, so the modes design must name `cfg.R` and drop its line 124 and 336 wording. Tests print `cfg` in Normal and check it equals the table.

**Save, stats, rewards.** `core.js:461` stats gain `pongBestRally: 0, pongPlayed: 0, pongSweet: 0`. Old saves fill them (second-level fill, `core.js:553-554`). `finish` (192) passes `onDone(won, {rally, sweet, forfeit})`; `play.js:1141-1146` reads it. Win stays 15. Record bonus: 1 biscuit per hit above the old best, at most 5 per match, only for a match played to the end. New sticker appended to `deeds.js` after line 76: "Long rally", "Keep a rally going for 20 hits.", gift 10. `pingpongWins`, `game.js:248`, `net.js:129` untouched.

**Server and the other plans.** Ping-pong asks for no server change: `worker.js:14` (`pong: 2000`) and line 241 stay, best rally is local only. It follows the shared decisions and adds nothing to them:
- The one worker spec in release 0 (animals 16, hats 16, necks 16, gear 24, eyes 16, `okLook` length 5 or 6, the story flag, `eyes: 1` in replies) is owned by the combined plan. Ping-pong wins from a Story save are held back by that flag, not by anything in `pingpong.js`.
- Sunglasses: ping-pong gives none. The player is drawn through `TB.look.draw`, so shades and hats show at the table; the bat art must leave the head rows clear.
- The park's Barking game keeps its own visual bar and clock. Nothing in this design depends on a music beat.

**Art and sketches.** Round A before release 1: the centred bat (A: wide red bat held in the mouth, sticking out both sides; B: today's paddle in both paws over a cream bar), each shown behind a tibbie, Gonpo and one cat, in Normal and Story widths; ring and tick; whiff mark; the missed ball on the deck; thumb strip; the wider sideways table; any "at the table" frame the width check asks for. Round B before release 2: brush marks, spin tail (shape as well as colour), the sweet stripe and star, counter, card. New frames go in `tools/tibbies/art_items.py` (icons near 170, `REQUIRED` at 1908). `items/paddle` stays for the valley table.

### Build steps

Release 1 (2.3.6):
1. Extract `contact()`; behaviour unchanged. Test: console script, 2,000 random shots, same hit or miss as line 336.
2. `cfg.R`, `cfg.Rf`, layout change, centred bat drawn from R. Test: `_test.layout()` at 188x334 and 422x195 gives half 62 and `R*half >= 16`; 640x360 gives the same R.
3. Width check in `build_meta.py`. Output: the list of kinds whose "up" pose is wider than 26 px. That list decides what sketch round A must hold.
4. Distance window with the wait, and the miss that ends at the line. Tests, 5,000 random shots each, stepped with `TB.debug.step(1, dt)` (`main.js:87`) at dt 1/60 and 1/20, on both phone sizes, in Normal and with `cfg.R = 0.39`:
   - a. Whenever the drawn ball and drawn bat rectangles overlap, the result is never a miss.
   - b. The reverse: no hit is ever given on a frame where the drawn ball is more than 4 px clear of the drawn bat in any direction.
   - c. From the window opening until the ball is removed, on any shot that ends as a miss, the ball rectangle never overlaps the player's sprite box. Run with a tibbie, with `st.as = "gonpo"` and with one cat.
   - d. A dog arriving 0.05 s late hits. A dog arriving 0.10 s or 0.15 s late misses, and test c still holds.
5. One `MOVE` speed. Test: a keys bot and a pointer bot chasing the tick with 0.12 s lag win within 5 points of each other over 300 matches.
6. Marker, serve arrow, deterministic serve. Test: tick x equals contact `bx` within 0.01.
7. Whiff mark, freeze, squash, `paused`. Test: hide and show the tab mid-rally; rally count and score unchanged.
8. Words: `game.js:230`, the two `roster.json` lines, rebuild, and the banned-word check in `build_data.py`. Test: the build fails if either old line is put back.
9. Sketch round A, then swap in the picked art. Owner plays on a phone both ways and says whether the short wait at the bat feels right.

Release 2 (2.9.0):
10. `xa`, kick, new `ballAt`. Test: x continuous at `pb`; `|xa| <= 0.95` over 10,000 shots.
11. Brush, aim, sweet, for both dogs. Test: a still dog gives `s = 0`; the drawn stripe width equals the sweet zone in pixels; every arrival is reachable from any x at `MOVE` within flight time plus the wait, in at least 99% of 10,000 shots. Rerun tests 4a to 4d.
12. François spin reading. Balance targets over 500 bot matches: the "stand on the tick" bot wins 35 to 50% at 0 wins and 10 to 20% at 12 wins; the "aims wide and brushes" bot wins 60 to 70% and 40 to 50%. Tune `e0, e1, attack` only.
13. Counter, pitch ladder, new sounds, crowd, card. Test: card fits 188x334; `pongBestRally` saves; bonus never over 5; forfeit pays 0.
14. `cfg` hook. Test: with no ease function, `cfg` equals the Normal table.
15. Sketch round B, sticker, banned-word check again, old-save load (a 2.3.5 export keeps every win).

### What I checked and did not check

Checked by reading: all of `pingpong.js` (layout 95-143, `newMatch` 150-165, `ballAt` 216, `strike` 237-293, `miss` 296, `stepBall` 325-345, `updatePlayer` 350-380, `paddlePos` 554, `drawPlayer` 607-624, `drawBall` 638-663, `_test` 838); `play.js` 1139-1147, 844, 1964; `game.js` 230; `look.js` 10, 78-85; `main.js` 87; `worker.js` 13-14, 32; `roster.json` 200-216; `data-roster.js` 257, 260; canvas sizes in `art_friends.py`. I found no check for banned words in `build_data.py` today. Layout and pixel numbers were worked by hand.

Not checked: nothing was run, so every balance number (R 0.26, kick 0.22, wait 0.07, speed 5.0, bot win rates) is a starting point, not a measured result. I did not measure any sprite's opaque width, only canvas sizes, so I do not know yet which kinds need an "at the table" frame; step 3 finds out. I did not find which roster kinds are cats. I found no existing test that uses `TB.pingpong._test`, so all tests are new console scripts. Crowd reactions on an upright phone are not solved (`L.specN` is 0 there), so that screen gets the sounds only. `dev-hall.js` is not at `assets/tibbies/js/dev-hall.js`; I did not look further, as it belongs to the worker spec.

On the reviews:
- The reviewer's "about 14 px later" is the ground distance. On screen the ball is drawn 5 to 13 px higher at the line, so it is already over the dog's head rows at p = 1. A longer window alone could not fix that, so I ended the miss at the line and made the bat wider than the body.
- Opening the window "until the ball passes the dog's feet" would clash with the other review's 4 px limit, so I kept the 4 px limit and removed the flight past the dog instead.
- The reviewer's "up to 42 px wide" is close: the canvases are 44 (Gonpo) and 38 (Braxton) wide for the pose used here; 42 is Gonpo's height.
- Three problems (the Barking game, sunglasses colours, the worker spec) are about other designs. This design only states that it follows them and needs nothing from them.
- The open question list below has only undecided things. The Waffles wording is a house rule, so it moved into the plan. The tap-to-smash question is gone with the smash.

### Questions for the owner (Ping-pong: clean, skilful, joyful)

- Wins pay 15 biscuits every time with no limit today, which is a lot next to cave prices. Change it? Recommended: 15 for the first win of each valley day, 3 for later wins that day.
- The paddle becomes a wide bat held in front of your animal, centred, instead of the small paddle at the side. Is that change to approved art fine if you pick from A/B sketches first? Recommended: yes.
- On a sideways phone the table gets much wider (124 wide instead of 74, almost square) so the bat is the same size as on an upright phone. OK? Recommended: yes.
- Some big friends (Gonpo, maybe Braxton) may be wider than the bat. May they get one new 'at the table' picture, sitting up and seen from behind, so they fit behind it? Their other pictures do not change. Recommended: yes, picked from sketches.
- A missed ball now drops on the deck at your bat and is gone, and your dog stands still for a third of a second. It no longer flies on past you. OK? Recommended: yes, this is what stops it going through you.
- Should the landing mark always show the true spot, even for his spin shots? Recommended: yes in both modes, since you asked for clean.
- Keep his 'was that a balloon?' pause in Normal? It is luck, not skill, but it is very him. Recommended: keep it as it is.
- Should longest rally go on the score board? Recommended: no, keep it on your own card and sticker only, so the board stays wins.
- On touch, the dog follows your finger. Keep that, with the new thumb strip on upright phones? Recommended: yes, and only try 'slide anywhere' dragging if your thumb still gets in the way.
- High balls and a smash are left out so the bat has one clear sweet stripe and nothing else. Look at them again after you have played the spin release? Recommended: yes, decide then.


---

# 2. Normal and Story games

### For the owner

**What the player gets.** When somebody picks New game, the first card asks one thing:

> **How do you want to play?**
> **Normal.** The full game. Your scores can go on the score board.
> **Story.** A lot easier. For anyone who is here for the tibbies and the tale. Scores stay off the score board.
> *You cannot change this later. To change it, start a new game.*

Then the look, then the name, as now. Every game saved before this release is Normal.

**The rules.**
- The choice is made once. No menu changes it. The Saved games list and Settings both say which kind a game is.
- A Story game never puts a floor, ping-pong wins or biscuits given on the boards. It can still visit the Far Meadow and sign the guest book. It gives no biscuits to causes or players.
- Story has the same valley, friends, lines, wishes, stickers and endings. Both unlocks ("go down as" and "new game as any dog or cat") work the same. So does the cave heart for floor 20.
- Nothing in Story can hold the story up. **After two tries at anything, the third try is helped.** This is true at every gate: the caves, ping-pong, and later the park's Best dogs and Dorje.

**What gets easier in Story.**

| Thing | Normal | Story |
|---|---|---|
| A bump in the caves | costs 1 heart (5 bumps) | costs half a heart (10 bumps) |
| Blinking time after a bump | 2 s on every floor | 3 s on every floor |
| Jitters | as now | a quarter slower, 40% fewer at once, 40% fewer to shoo, 30% less shooing each |
| Big dreams (all four, and The Cone) | as now | half the shooing, half the shortest time |
| A quiet floor gives back | 1 heart | 2 hearts, and hearts drop twice as often |
| Out of hearts | you wake up | once on each floor, you get back up with full hearts |
| Waking early, or waking out of hearts | half the biscuits | all the biscuits |
| After 2 wake-ups out of hearts in a row | nothing | a friend from home comes down to help at the start |
| Ping-pong | as designed in the clean-hit plan | slower ball, your bat is half as wide again (and drawn that wide), François is slower and misses more |
| After you lose a ping-pong game | François eases off a little | the next game starts 1 point to you for each game lost in a row (4 at most) |
| Waffles' wish | win once | win once |
| Hearts at the start of a dream | as now | 7 |
| Balloons | 5 barks, it speeds up | 3 barks, from further off, it does not speed up |
| Storms and fireworks | sit close for 5 s | sit near for 3 s, and they last half as long again |
| Booda's chase (planned) | he comes over after 40 s | he comes over after 12 s |
| The park (planned) | 3 hearts of pep, a lost game costs 1 | 5 hearts of pep, a lost game costs nothing, wide green parts, never carried home, and a pass after 2 tries at any one place |

**What stays the same in both:** Sprinkles' search, digging, night visits, Braxton's sticks and the prayer wheels. None needs quick hands. Normal is untouched: not one number in it moves.

**How we will know Story is easy enough.** A "clumsy" test player (slow to react, never dodges on purpose) must get through Story. The same clumsy player must do much worse in Normal. The numbers above are tuned until both are true (see Build steps 8 and 10).

### For the programmer

All paths under `assets/tibbies/`. Line numbers are 2.3.5.

**Save field.** `js/core.js` `store.fresh` (443): add top-level `mode: "normal"`. `store.load` (543-557) fills it into old saves, so they read Normal. In `store.migrate` (505): anything that is not `"story"` becomes `"normal"`; missing `stats.pongPlayed` and `stats.pongLost` become 0. Keep `v: 1`.

**One helper**, in `core.js` beside the store:
- `TB.mode.story(st)`: true when `st.mode === "story"`, or when `st.created` is in the ledger below (it then stamps `st.mode` again).
- `TB.mode.pick(normal, story)`: returns one of the two for the game being played.
- `TB.mode.label(st)`: `"Story game"` or `"Normal game"`.
- `TB.mode.EASE`: one table, one row per feature, holding every Story number in this plan. No other file writes its own. The Booda and park plans quote their rows from here word for word.
- `TB.mode.apply(row, cfg)`: writes the Story values of `EASE[row]` over a config object built for Normal. This is the one hook every mini-game uses: build the Normal cfg, then `if (TB.mode.story(st)) TB.mode.apply("pong", cfg)`. There is no `TB.game.ease`.

**Set once.**
- `js/screens.js` `newGame` (939): show a two-row `TB.menu` first (rows carry the `desc` text above), then `newLook` (944). Backing out of the designer returns to this card.
- Carry `set.mode` through `newLook` into `begin` (874). Write `st.mode` in `start()` right after `TB.store.reset()`.
- Nothing else ever assigns `st.mode`. The locked look (decision 3) belongs to the look plan and does not touch this card.

**Unswitchable.**
- Ledger: localStorage `tibbies.story.v1`, a list of `created` ids, written in `start()`. Same pattern as `WON` in `look.js`.
- `store.fromFile`: accept only `"story"`, `"normal"` or missing. Check the ledger against the file's own `created` before the copy bump. If it matches, stamp `"story"`. A Story import is added to the ledger.
- `store.swap` (630) calls `TB.mode.story(st)` after load.
- Limit, stated plainly: someone who edits the file by hand on a browser that never held the game can still flip it. That person can already type any floor into the file, so this is no new hole.

**Score boards, `js/net.js`.** The client rule is the real rule.
- `mine()` (129) returns `[0, 0, 0]` for a Story game, before the `carry` sums. With that, `net.unposted`, `net.due` and `net.score` (210) send no score: `f`, `p` and `g` are all 0, and the server keeps the larger of old and new, so a 0 can never lower a row.
- Early return in `net.approve` (143) for Story.
- `handOver()` (79-93): a Story game is never `own`. In the `games.forEach` at 86, skip any `g` where `TB.mode.story(g.st)`, in both branches (a Story game can also have a floor deeper than the old row's). If no Normal game qualifies, the old row stays as `"x..."` exactly as the code already does for a game that is gone, so it can still be taken off and is never renamed or hidden.
- `net.score`, `net.give` and the `/book` call add `story: 1` in a Story game.
- `net.join`, `net.connect`, `net.signed` and gifts to causes are unchanged.

**Score boards, `js/board.js`.**
- Hide the own row on the given tab and the "Give" to self path.
- Refuse giving to another player's row with "Story games give to the causes."
- Footer hint: "Story game. Scores stay home."
- `delve.js` 3742 and `play.js` 1144 may still set `net.want`; with `mine()` at 0 it falls through.

**Server: one worker spec, release 0, before any client change.** This is the single early worker release for all plans. Every plan quotes this list.
- `LIMITS` (worker.js:14): `animals: 16, hats: 16, necks: 16, gear: 24`, new `eyes: 16`.
- `okLook` (32): length 5 or 6. A sixth number must be `whole(l[5], LIMITS.eyes)`.
- Board replies carry `eyes: 1`, so a client knows it may send six numbers. A client sends five until it has seen that.
- Story flag, not sticky: `/score` accepts optional `story` of 0 or 1. When set, that one call ignores `floor`, `pong`, `given` and `run` (treated as 0, so the row's numbers stay as they were) and nothing about mode is stored on the row. `best()` is unchanged. `/give` to a player's row answers `{ok:false}` when `story` is set; gifts to causes pass.
- Comment at worker.js:13 becomes "LIMITS is at least each list's length (js/net.js, js/look.js). A test checks that."
- `server/dev-hall.js:102`: pretend looks stop using `LIMITS`. Add `const SHOWN = { animals: 12, coats: 12, necks: 13, hats: 8 }` (today's client list lengths, raised by hand when the client lists grow) and use it in `look(i)`. Otherwise practice visitors get numbers `net.good` (net.js:30-33) rejects and they vanish.
- Old clients send nothing new. Old workers ignore `story`. After release 0 the only later server change in any plan is the park board, if it is built.

**Showing it, `js/screens.js`.**
- `about(st)` (899): prefix "Story game. " for Story saves.
- Settings: a first row "Game" with right text "Story" or "Normal" and no action.
- Nothing is added to the pause menu.

**Caves, `js/delve.js`.** `EASE.cave`. Apply in `startFloor` (3122), after the Normal numbers are worked out.

| Change | Line | Story value |
|---|---|---|
| `R.bump` | 3133 | 1 to floor 20, then Normal minus 1 |
| Safe time | `TUNE.safe` 77, read at 2829, 2837, 2846, 2855, 2863 | those five sites read `R.safe`, set once at the start of a run: `TUNE.safe` (2) in Normal, 3 in Story. One value for every floor. Khata and second wind give 3 in Story (2.5 in Normal, as now) |
| `R.spdMult` | 3128-3131 | x0.75 |
| `S.cap`, `S.waveSize` | spawner setup in `startFloor` | x0.6 |
| `S.interval` | same | x1.5 |
| `R.quota` from `quotaFor` | 145 | x0.6 |
| `R.hpMult` | 3126 | x0.7 |
| `R.bossMult` | 3134 | x0.5 |
| `bossSecs` rate, tire times | boss code | halved |
| Rest on a quiet floor | rest code | 4 half-hearts |
| `heartP` | 999 | x2 |
| Courage per Jitter | level code | x1.67 |

- Courage is the one to watch. Fewer Jitters means fewer levels, so x1.67 keeps a pack as strong at each floor. `CHECKPOINTS` (2928) stay 7, 12 and 16.
- Second wind: in `hurtPlayer`, before `startFall` (2881), when `!R.wind[R.floor]`, reuse the khata block (2867-2879) with full hearts and the text "up you get". The khata goes first.
- Biscuits kept, three places. `endRun` (3726): `kept = got` in Story. `hold()` (3753): `b: R.biscuits` in Story, so a page the phone drops pays in full through `payHeld` (play.js 369). The wake menu (3704): in Story the `desc` is always the "Keep everything" form.
- End card (5178-5183): Story bail note from `script.json`: "You woke early. Every biscuit came too." The "half of N" text needs no change, it only shows when `kept < got`. Story shows "Story game" in place of "new best!".
- New `st.delve.soft`: +1 on a faint, 0 on a new best, capped at 3. At 2 or more, `startFloor` on the first floor of the run calls `helperArrives(x, y, true)` (3481). So the third try is the helped one.
- Jampa, start floors and the four boss kinds follow from the multipliers. No special cases.

**Ping-pong, `js/pingpong.js`.** `EASE.pong`. Written against the clean-hit cfg (ships first, 2.3.6), not today's `L.reach`.
- Hook: `newMatch` builds the Normal cfg, then `if (TB.mode.story(st)) TB.mode.apply("pong", cfg)`.
- cfg carries two widths: `R` (player) and `RF` (François). `contact()`, the landing tick, the whiff mark and the drawn bat all read the per-dog width, so the Story bat is really 1.5 times as wide on screen and in the rules.
- Story rows, as multiples of whatever Normal settles on, with `k = 0` (wins never raise it):

| Key | Story |
|---|---|
| `R` | x1.5 |
| `RF` | x1 (unchanged) |
| `grace` | x2 |
| `move` (player) | x1 (a wider bat already covers it) |
| `pace0` | x0.7 |
| `paceMax` | x0.6 |
| `growth` | 40% of the Normal step (1.075 becomes 1.03) |
| `kick` | 0 |
| `e0` | x1.7 |
| `e1` | x1.5 |
| `react` | x1.6 |
| `vmax` | x0.75 |

- `WIN` stays 5. Normal clamps `k >= 0`.
- Stat names, one set for all plans, owned by the ping-pong plan: `pongPlayed`, `pongLost`, `pongBestRally`, `pongSweet`. (`pongRally` is not used.) This release adds `pongPlayed: 0` and `pongLost: 0` to `store.fresh` stats (core.js 461); the ping-pong depth release adds the other two.
- `finish(won)` (193) passes a second argument: `onDone(won, { forfeit: true })` from `askForfeit` (204), `{ forfeit: false }` otherwise. In `play.js` 1141: when not a forfeit, `pongPlayed++`; on a win `pongLost = 0`; on a finished loss `pongLost++`. A forfeit changes neither.
- Head start: in Story, when `pongLost >= 1`, `newMatch` starts `score.p = 2`.

**Valley, `js/play.js`.** `EASE.balloon`, `EASE.fright`.
- Balloons: `hp` 3, or 2 with the barker talent, and `vx` 8 (2385). Radius 160 and no `vx *= 1.14` (2141-2142).
- Frights: `dur` 120 and 90 (1071), distance 44 (1092), `comfortT > 3` (1094).
- No change: Sprinkles' search, `startDig`, `sticks.js`, the night and wheel deeds.

**Later features: rows this plan owns, quoted by their plans.**
- `EASE.booda`: `{ comeOver: 12 }` (Normal 40). He still slows as it goes on. Nothing else differs.
- `EASE.park`: `{ pep: 5, lossCost: 0, wide: true, carriedHome: false, passAfter: 2 }`. `passAfter` is counted per place (each Best dog, each Dorje meeting): after 2 losses there, the next try is a pass with a kind line. `park.hold()` writes the full haul in Story, never the carried-home half. Bumps in the park use the same safe time as the caves (2 s Normal, 3 s Story).
- The park's Barking game is the bar game: a bar fills and empties on its own clock, let go in the green part. No tap is judged against music. `wide` makes the green part wider and the bar slower. Its tune is plain background music.
- Sunglasses found in the park go through the look plan's `game.findShades` and `st.shades`. Story changes nothing about them.

**Text, `tools/tibbies/script.json`, then `build_data.py`.**
- The new-game card.
- `help` line: "Story games are easier. Their scores stay off the score board."
- Story bail note: "You woke early. Every biscuit came too."
- François, head start: "Two points to you. I am feeling kind."

**Art and sounds.** None new. Two existing item icons go on the choice rows (`items/star` for Normal, `items/book` for Story). No sketch round is needed. Sounds reuse `select` and `heart`.

### Build steps

1. **Release 0, worker only.** The spec above, whole. Test in `dev-hall`: a five-number and a six-number look are both taken; a seventh is refused; a `/score` with `story: 1` and floor 30 leaves an existing row's numbers as they were and adds no row to any top list; a later `/score` without the flag from the same key works as before; `/give` to a row with `story: 1` is refused and to a cause is taken; practice visitors all still show; a board snapshot before and after is the same apart from `eyes: 1`.
2. **Field and helper.** `mode`, the two stats, the migrate lines, `TB.mode`. Test: load three old saves (early, mid, finished); each reads Normal and re-saves with nothing lost.
3. **New-game card and ledger.** Test on 376x668, 844x390 and desktop, with keys and touch. Back from the designer returns to the card. A Story start writes the field and the ledger.
4. **Show it.** Saved games and Settings. Test: both kinds side by side in the list.
5. **Files.** Export a Story game, delete its `mode` by hand, fix the sum and upload on the same browser: it is still Story. A bad `mode` value is refused.
6. **Boards off.** Story game: reach a new floor, win at ping-pong, give biscuits. No offer and no "Post it". Guest book, meadow and a cause gift all work. Normal behaves as before.
7. **Hand-over.** Put a pre-2.3.5 shared row (with ping-pong wins and no floor) in localStorage, start a Story game, open the boards. The old row keeps its numbers and name and is stored as `"x..."`. Repeat with a Normal game: it takes the row as today. Repeat with an old row that has a floor and a Story game deeper than it: the Story game does not take it.
8. **Caves.** `EASE.cave`, `R.safe`, the `startFloor` hooks. Add a clumsy bot to the `delve.autopilot` set: it steers toward the nearest Jitter-free spot only 0.6 s after a threat appears, never dodges shots on purpose, and presses bark at random. A few hundred runs each. Targets:
   - Clumsy bot, Story: quiets floor 10 in at least 8 runs of 10, and reaches the floor 20 ending within 6 runs of a new game.
   - Clumsy bot, Normal: quiets floor 10 in fewer than 3 runs of 10 (it ends near 8 to 12 today, per PLAN-cave-gear).
   - Skilled bot, Story: pack level at floors 6, 11 and 16 within one level of Normal.
   - Normal results for every bot match the last release exactly.
   Tune `EASE.cave` until all four hold.
9. **Second wind, soft helper, biscuits kept.** Test with `delve.end("faint")`, `delve.end("bail")` and `delve.goto`. Close the page mid-floor in Story: the valley pays every biscuit. In Normal it pays half, as now.
10. **Ping-pong and Waffles.** Add a test hook `TB.pingpong.autopilot` (none exists today) and a bot that walks to the landing tick 0.4 s late and stands there. Targets: it wins about 7 Story games in 10 (6 to 8), and fewer than 2 Normal games in 10. Tune `EASE.pong` until both hold. Also: four Story forfeits open nothing; two finished Story games open the wish; a finished loss gives 2-0 next time and a win clears it; in Normal none of this happens.
11. **Balloons and frights.** Test with `play.forceFright` and a forced balloon.
12. **Later features.** Booda's chase and the park ship reading `EASE.booda` and `EASE.park`. Park test: two losses at one Best dog in Story, the third try passes; a dropped page pays the full haul.

### What I checked and did not check

**Read in the real code for this revision:**
- `net.js` 25-35, 70-96 (`handOver`), 129-160, 205-232. Confirmed: with `mine()` at 0, `net.score` sends nothing unless a guest-book face changed, and then it sends zeros.
- `worker.js` 13-40 and 228-300 (`LIMITS`, `okLook` length 5, `/score` keeps the larger number, `/give`, `best`).
- `dev-hall.js` 102 (pretend looks use `LIMITS`).
- `delve.js` 77, 136-147, 2862-2882, 3122-3136, 3704, 3720-3760, 5155-5186. Confirmed `hold()` writes half, the wake menu says half, and `TUNE.safe` is read at five sites.
- `play.js` 366-380 (`payHeld`), 1066-1095, 1138-1150, 2138-2143, 2383-2386.
- `pingpong.js` 118-212. Confirmed `finish(false)` runs straight from Forfeit and `onDone` gets one argument today, and there is no bot hook.
- `game.js` 244-252, `core.js` 443-461 and the store function sites, `screens.js` 939-947.
- From the first round, not re-read: `core.js` `fromFile`, `board.js`, `look.js`, `sticks.js`, `deeds.js`.

**Not checked:**
- Nothing was run. Every Story number is a starting point until steps 8 and 10 pass.
- I did not have the second-round ping-pong text, only the cfg key names the reviewers listed. So the Story ping-pong rows are multiples of Normal, not fixed numbers, and what `kick`, `grace` and `move` mean exactly should be checked against that plan.
- I did not read `updateSpawner`, the rest and courage code, or the boss timers line by line; those rows of the cave table have no line number.
- The park and second-round Booda plans were read only for their Story numbers. Their rows here follow the reviewers' wording.
- Whether `store.load` fills missing keys inside `stats` (not just top-level) was not read; the migrate line covers it either way.

**Where I kept or changed course on a review point:**
- Blink time: the reviewer offered two choices; I took 3 s in Story as one value for every floor, and ask the owner to confirm it below.
- The server Story flag is kept but made non-sticky, as asked. It is a guard only; the client's `mine()` is the rule.
- The sunglasses colour count and the Barking game belong to the look and park plans. This plan only fixes the server limit (`eyes: 16`) and the park's Story row.

### Questions for the owner (Normal and Story games)

- In Story, should the blinking time after a bump be 3 seconds instead of 2 (the same on every floor)? Recommended: yes. It is the most direct help for slow hands, and Normal stays 2.
- May a Story game visit the Far Meadow, sign the guest book and give biscuits to the causes? Recommended: yes to all three, since none of them is a score.
- May a Story game give biscuits to another player's row on the board? Recommended: no, causes only, so easier biscuits never lift anybody's place.
- Do both unlocks, all stickers and the floor 20 cave heart work the same in Story? Recommended: yes. A Story full wall also opens 'new game as any dog or cat' for later Normal games on that browser.
- In Story, may Waffles' wish also count after two finished games, win or not (forfeits do not count)? Recommended: yes, with a kind line from Waffles. The player still has to talk to Waffles.
- In Story, should the pup get back up once on each floor with full hearts? Recommended: yes. It is what makes sure nobody gets stuck.
- In Story, after a lost ping-pong game, should the next game start 2 points to you? Recommended: yes, with one kind line from Francois.
- Should a Story game still show its own deepest floor in Saved games and on the end card? Recommended: yes, with the words Story game beside it.
- Should the easier kind be called Story (not Easy) on the card? Recommended: yes, Story.


---

# 3. Deep cave hearts, the biscuit budget and the release order

### For the owner

#### Questions for you (the whole list; nothing else in this plan waits on you)

1. **Treats.** Today a treat from the Bag gives two heart steps and can be given again and again the same day (petting counts once a day). Should a treat count once a day for each animal? Suggested: yes, for every treat at once, in both modes. Until you answer, nothing changes and the new egg and park gifts work like any other treat.
2. **Old brave ribbons.** Animals who were there when you shooed the Cone already have a brave ribbon. Should they get their deep cave heart the first time the save loads, with one toast? Suggested: yes, once.
3. **Story mode.** Should the deep cave heart be given in Story mode too? Suggested: yes. Hearts are not on any score board.
4. **Already five hearts.** Only a kind line, or a few biscuits too? Suggested: only a line.
5. **François.** He has no hearts. Is one end card line enough, and may I use "François was glad to be there."? Suggested: yes.
6. **Park sunglasses.** The park plan wanted to give two rare colours. Suggested: they are two of the six found colours (blue and pink), and the park is the only place those two turn up. The title stays "of 7".
7. **Park pay.** Is about 100 biscuits a walk the right top to start from? Suggested: yes, tuned last.

Already settled by you and not asked again: the heart is once for each animal, floor 20 or deeper, with a tibbie or as them. No Long Hall. Modes are picked at a new game. The look is locked. Tortoiseshell is François's alone.

#### A. The deep cave heart

**What the player gets.** The first time a floor numbered 20 or deeper goes quiet while an animal is with you, that animal gains one whole heart. It works for every tibbie and friend on the team, and for the one you went down "as". Each animal can get it once in a saved game.

**The rules.**
- "Completing" means the floor goes quiet: the old dream is shooed on a floor that has one (20, 25, 30 and so on), or the last Jitter on the floors between. The heart is saved at that moment. Fainting on floor 21, or closing the page, does not take it back. Fainting on floor 20 itself gives nothing.
- The start floor does not matter. Starting from 16 was earned by quieting three old dreams.
- Somebody who comes down to help part way counts if they were there when the floor went quiet. Somebody who arrives after that gets theirs on the next quiet floor.
- Leo and Sprinkles already share one set of hearts, so they get one heart between them, once.
- François has no hearts in the game and gets none. He gets a kind line on the end card.
- Somebody already at five hearts gets no heart and no biscuits, only a line. It never turns into a prize.
- Somebody who is with you but is not yet your friend gets nothing and loses nothing. They can still earn it later, once they are a friend.
- A heart that turns gold in the cave is told as a gold heart, there and at home. Their move starts at level 2 from the next dream, as with any gold heart.
- Story mode gives the heart too (question 3).

**How it is told.** The words use the real floor and the real names.
- In the cave, one toast, only when somebody gains: "Floor 23 is quiet. Pema and Leo trust you more." For one animal: "Floor 20 is quiet. Pema trusts you more." If a heart turned gold, it ends with "A gold heart for Pema!"
- On the end card: a row "Hearts +3" and a line "Pema, Leo and Sprinkles trust you more." If somebody was already full: "Dolma's heart is already gold." If one turned gold: "A gold heart! Pema is your friend for good."
- In the valley after waking: "Pema trusts you more after that dream." or "3 friends trust you more after that dream." A new gold heart gets the usual gold toast with the level 2 words.
- The team picker says "Deep cave heart: still to earn. Quiet floor 20 or deeper together." or "Deep cave heart: earned." It says nothing for François, for you, or for somebody already at five hearts who has no heart left to earn.

**What stays the same.** Five hearts is the top. Petting once a day, the stickers, the brave ribbon and biscuits from a run are untouched. Old saves load as they are.

#### B. One biscuit budget

Treat rules are not changed by this plan. The only treat matter is question 1.

**Rules for the new things.**
1. Nothing new pays more per minute than ping-pong does now (15 a win), which is well under a cave run.
2. All new one-time rewards together stay under 200 biscuits, which is one trader step.
3. Nothing pays on a forfeit or a loss, except a new personal best.
4. Ping-pong rally bonus: only for a new best rally, 1 biscuit for each hit over the old best, 5 at most.
5. Park: biscuits only, about 100 a walk at most, tuned last. No gear points, no moonstones, no park score board. The stall takes biscuits. The park's Barking game is the slow bar you watch, on its own clock. Its tune is plain background music and times nothing.
6. A park gift is a treat. It gives what any treat gives (two heart steps today), through the same code as the Bag. A gift to a gold heart gives 5 biscuits back at most.
7. Booda's boiled egg costs about 12 at the café and is a treat like any other (two heart steps). It pays no biscuits. Catching Booda pays 2 biscuits for the first catch of the day and nothing after. His sticker pays 20, once.
8. Sunglasses: the plain pair stays 45 in the shop. There are seven in all: plain black and six found colours (red, blue, green, pink, purple, white). Colours are found rarely, never sold, and sell for 0. Blue and pink come only from the park; the other four come only from old dream chests and digging. Tortoiseshell is never in any list or pool. It is drawn on François alone.
9. Whole hearts at once come from two places only: Braxton's stick thank-you and the deep cave heart.

#### Release order (numbers are a suggestion for the coordinator)

| Order | Suggested | What |
|---|---|---|
| 0 | worker | The one server release, before any client below. Everything in "Worker release 0" in the programmer part. The Booda, look, modes and park plans all point to it and add no server work of their own |
| 1 | 2.3.6 | Ping-pong clean hit |
| 2 | 2.4.0 | Normal and Story modes |
| 3 | 2.5.0 | Deep cave hearts (no new art, ships while sketches are out) |
| 4 | 2.6.0 | Locked look and sunglasses |
| 5 | 2.7.0 | Booda |
| 6 | 2.8.0 | Music engine and first three tunes (no beat timing, no latency work) |
| 7 | 2.9.0 | Ping-pong depth (spin, rally, best rally bonus) |
| 8 | 2.10.0 | Park slice 1, with gifts for dogs at home, as the park plan has it |
| 9 | 2.11.0 | Park slice 2 (Pond, stall) |
| 10 | 2.12.0 | Top Field and the rival |

Later music batches slot in between as each set of three tunes is approved. No later release needs a server change.

**Approval rounds, three things at most.**
1. Sunglasses on a tibbie A/B, the colour sheet, François in tortoiseshell.
2. Booda sitting A/B, Booda's coats with the grey muzzle question, Booda's lines (to you, then his people).
3. Egg icon, Booda's tune, and any new art the Booda plan's cave move needs.
4. First three tunes.
5. Ping-pong spin trail A/B and hit sounds.
6. Park dogs, map look.
7. Favourite gifts for the real pets, park knacks, stall wearables.
8. Rival sketches A/B, his lines, his tunes.

### For the programmer

#### A. Cave hearts (line numbers read in 2.3.5)

- `delve.js:3238` `clearFloor()` is the one place a floor goes quiet. Callers: `bossDown` (about 3300, on every floor where `isBoss(f)`, `f % 5 === 0`, `delve.js:121`) and the quota check at about 4164. After `R.cleared = true` add `if (R.floor >= 20) deepHearts();`.
- Precedent: `bossDown` writes the brave ribbon for `R.comps` and `R.echoes` into `st.delve.brave` and calls `TB.store.write()` at once. That write is before `clearFloor()`, so `deepHearts()` does its own write. `hold()` and `st.delve.held` need no change.
- `deepHearts()`:
  1. Collect ids from `R.comps` (skip entries with no `id`) and `R.echoes`. Map each through `D.friends[id].twinOf` so sprinkles becomes leo. Skip "francois" and "you". Skip keys already in `st.delve.deep20`.
  2. For each key read `b = TB.game.bond(key)` first.
     - `b` is null (not a friend yet; `deeds.js:12`): skip and do not mark. They can earn it later.
     - `(b.hearts || 1) >= 5`: set `deep20[key] = 1`, push to `R.heartsFull`.
     - else: `TB.game.heartUp(key, true)`, set `deep20[key] = 1`, push to `R.heartsGot`; if `TB.game.gold(key)` is now true, also push to `R.heartsGold`.
  3. If anything was marked, `TB.store.write()` once.
  4. If `R.heartsGot` grew this call: one toast built from `R.floor` and the names gained in this call, plus the gold words if any; `sfx("levelup")` if a gold, else `sfx("heart")`. No toast when nobody gained.
- Names: `nameOf` in `deeds.js:18` is private and already gives "Leo and Sprinkles". Export it as `game.bondName`. A small `nameList(keys)` in delve joins them ("A", "A and B", "A, B and C"; past four names "A, B and 3 more") and picks "trusts" for one single name, "trust" otherwise (a twin pair counts as two).
- `deeds.js`: `game.heartUp(id, quiet)` passes `quiet` on to `game.warm(id, n, quiet)`, which then skips `TB.sfx` and both `TB.toast` calls (lines 26 to 28). Its only caller today is `sticks.js:101`, which passes nothing and is unchanged.
- Save field: `st.delve.deep20 = { key: 1 }`. Add `deep20: {}` to the fresh save at `core.js:471` and to the fallback literal at `delve.js:2999`. In `store.migrate` (`core.js:505` to 529) add the same guard used for `brave`: `if (!d.deep20 || typeof d.deep20 !== "object" || Array.isArray(d.deep20)) d.deep20 = {};`. Migrate does not deep-fill `st.delve` by itself (read; it only repairs named keys), so this line is needed.
- If the owner says yes to question 2: in the same migrate block, once, for each key in `d.brave` except "you" (folded through `twinOf`), run the same three-way rule. Because `game.bond` needs `TB.state`, do it at first valley enter behind `st.flags.deep20_back = 1`, with one toast.
- Run state: add `heartsGot: [], heartsFull: [], heartsGold: []` to the R literal at `delve.js:3010`.
- `endRun` (about 3720): add `hearts`, `full`, `gold` (slices of the three lists) to `R.end`. `finish()` (about 3757): add `hearts` and `gold` to `result`.
- `drawEndCard` (about 5170): push `["Hearts", "+" + n, ""]` after the Biscuits row when `n > 0`. Add wrapped lines to `extra` the way `resL` is done: the names line, the gold line, the already-gold line, and François's line when `hasFr`. The card already drops the note on a short screen; if it is still too tall, drop the already-gold line, then the François line, before anything else.
- Valley: in the `onExit` in `play.js` (about 2014 to 2030), after the `cave_wake` line, toast when `result.hearts.length`; for each id in `result.gold` show the standing gold toast text from `deeds.js:27`. Skip both on the `quietMorning()` branch (the cave toast already told it).
- Picker: `play.js:1973` desc gets the "Deep cave heart" words, chosen from `st.delve.deep20[key]`, `game.bond(key)` and `game.gold(key)`: earned; still to earn with the help line; or nothing (no bond, gold without the mark, François, you). Pack Book: `screens.js` hearts help may add "Quiet floor 20 or deeper together for a heart."
- Text goes in `tools/tibbies/script.json` through `scr()`, with fallbacks in code, with `{f}` for the floor and `{names}` for the list.
- Mid-run gold: the level 2 start is applied only in `start()`. Leave it; the text says "from the next dream".
- Side effect: `game.watchRate` adds 0.03 a minute per tibbie heart, so twenty hearts add 0.6 a minute. Accepted.
- No server change, no art, no new sound.

#### B. Budget table (read from code)

| Source | Where | Rate |
|---|---|---|
| Lookouts, page open | `game.js:537` to 556 | 1 + 0.12 per tibbie + 0.03 per heart a minute; about 4 with a full pack, 6.4 all gold, up to about 10 with the talent and a blessed day |
| Lookouts, away | `game.js:567` | half rate, 2 h cap (4 h with napper); about 240 to 1,200 per absence |
| Cave run | `delve.js` `endRun` | about 530 by floor 20 and 2,900 by 45 (the cave plan's bots); half on a faint or bail |
| Jar on floor 20 | `delve.js:3587` | +40 a run |
| Ping-pong win | `play.js:1144` | 15 |
| Balloon | `play.js:2397` | 6 to 11 each |
| Digging | `game.js:805` | 1 to 3 (+1 lucky) plus an item; 27 spots a day per the cave plan |
| Prayer wheels | `game.js:833` | 1 each a day |
| François | `play.js:909`, 985, 1032, 1099, 940, 898 | treats 8, 6, 10 once a day each (+10 with a dance), walk 10 a day, comfort 12, 40 once, bed biscuit 1 |
| Joining purse | `game.js:885` | 10 per tibbie, 200 in all |
| Stickers | `deeds.js:68` to 79 | 385 in all, once |
| Selling | `data.js:448` | half the listed price, most things 1 to 15 |
| New: Booda | Booda plan | 2 for the first catch of a day; egg pays 0; sticker 20 once |
| New: rally bonus | ping-pong plan | 1 per hit over the old best, 5 at most, `st.stats.pongRally` |
| New: park | park plan | one capped pay function per walk, about 100 |

| Sink | Where | Price |
|---|---|---|
| Shops | `data.js` items | 4 to 80; sunglasses 45 (`data.js:493`); boiled egg about 12 |
| Trader | `data.js:645` | 80, 200, 500, 1,200, 3,000, then times 2.5 a level, plus moonstones 0, 1, 3, 8, 20 |
| Offering bowl | `game.js:816` | no limit; server gift at most 10,000 a time |

**Hearts today.** `game.fond` is once a day for 1 step. `game.giveTreat` (`game.js:916`, called from the Bag's "Share with" row at `screens.js:303`) gives `warm(id, 2)` with no day check. A heart costs twice the current hearts in steps, so 20 steps make gold from one heart.

**Treats in this plan.** Booda's "Share an egg" choice and park gifts both call `game.giveTreat(dog, itemId)`, the same function as the Bag, so an egg is worth the same from either place. There is no `flags.booda_egg`. `flags.booda_play` stays, for the 2 biscuits and one heart step of the first catch of a day. If the owner says yes to question 1, add `game.treatOnce(id)` (true and sets `b.giftDay = st.day` when `b.giftDay !== st.day`) and call it at the top of `giveTreat`, before `TB.inv.take`, so a second treat is not used up; the Bag row then reads "Share with Pema (tomorrow)" and is disabled. That one change covers the Bag, the egg and gifts together.

**Sunglasses hand-off.** The park calls the look plan's `game.findShades(colour)` and reads `st.shades`. It keeps no `st.park.wear` of its own. `look.EYES` is none, black, then red, blue, green, pink, purple, white, in that order, new ones on the end. Blue and pink are left out of the chest and dig pool. Tortoiseshell is not an entry in `look.EYES`.

**Worker release 0 (the one spec; `server/worker.js`).** Today line 14 has animals 12, necks 13, hats 8, gear 16 and no eyes; `okLook` at line 32 needs length exactly 5.
- `LIMITS`: animals 16, hats 16, necks 16, gear 24, eyes 16.
- `okLook`: length 5 or 6; the first five as now; when there is a sixth, `whole(l[5], LIMITS.eyes)`. This also covers the meadow hello and the "look" message (lines 426 and 451).
- Board, book and meadow replies carry `eyes: 1`. A client sends a six-number look only after it has seen `eyes: 1`; otherwise it sends five. This matters because a 400 makes `heard()` (`net.js:186` to 195) double the wait and answer "away".
- Story flag: `/score`, `/book` and `/give` accept `story: 1`. A row with it is never stored on a board and the answer is `{ ok: true }`, never 400. `best(k)` (line 293) also filters out any row marked story, as a second guard. The client does not post from Story saves either.
- Line 13 comment becomes "LIMITS is at least each list's length (js/look.js, js/net.js)."
- `server/dev-hall.js:102` builds pretend looks with `% LIMITS.animals`, `% LIMITS.necks`, `% LIMITS.hats`. Change it to a `SHOWN` table (animals 12, necks 13, hats 8 today) that tracks the real client lists, or pass the lengths in from the client. Otherwise practice visitors get numbers that `net.good` (`net.js:30` to 33) rejects.
- Old open copies: `net.good` reads only the first five numbers and does not check length, so a six-number look draws without glasses. A look whose animal, neck or hat number is past an old copy's list is dropped by that copy, as it is today.
- Nothing else. No park board.

### Build steps

1. `heartUp(id, quiet)`, `warm(..., quiet)` and `game.bondName`. Test: Braxton's stick thank-you still toasts; the quiet call gives a heart with no toast and no sound; false at five hearts; false for a friend not yet met.
2. `deep20` in the fresh save, the delve fallback and migrate. `deepHearts()` in `clearFloor`. Test with `TB.delve.goto(20)`: a tibbie, a friend, Leo with Sprinkles, and François on the team. After the Cone, the tibbie and friend are +1, Leo's bond is +1 once, François is unchanged. Reload the page on floor 21 and the hearts are still there.
3. Run it again with the same team: nothing changes and there is no toast. Add one new animal: only that one gains and only that name is in the toast.
4. No bond: put somebody with no bond in `R.comps` on floor 20. No heart, no mark, not on the "already gold" line. Befriend them, quiet floor 21 with them: they gain.
5. Already five hearts: marked, shown on the already-gold line, no heart, no biscuits.
6. Four hearts going to five: the cave toast ends with the gold words, the end card has the gold line, the valley shows the gold toast with the level 2 words, and the next dream starts their move at level 2.
7. Go "as" a tibbie and "as" Sprinkles: the right bond gains, once.
8. A helper who arrives after the floor went quiet (the jar on 20, or after the old dream on 30): no heart there, a heart when the next floor goes quiet. The toast names that floor (21 or 31), not 20.
9. End card rows and lines. Test at 188x334 and 422x195 with ten companions: the button still fits.
10. Valley toast and picker words. Test both wake branches, and the picker for earned, still to earn, gold without the mark, François.
11. Load a save from 2.3.5 with no `deep20`: no errors, hearts unchanged, sticker count unchanged.
12. Story mode, once modes exist: same hearts, nothing posted.
13. Worker release 0, on the practice hall first: a five-number and a six-number look both pass; a seven-number look is refused; `story: 1` answers ok and no board changes; practice visitors all draw; the test that compares lists now checks LIMITS is at least each length and SHOWN equals each length.
14. Text check: no dashes, none of the three banned words, short lines, the right verb for one name and for many.

### What I checked and did not check

Checked in code this round: `clearFloor` and both callers; `isBoss` (every fifth floor, so deeper floors also end with an old dream, and the owner text now says so); `bossDown`, its ribbon write and the helper call after it at 3317; `endRun`, `hold`, `finish`; `drawEndCard`; `deeds.js` `bond`, `hearts`, `gold`, `nameOf`, `warm`, `heartUp`, `fond`; `game.giveTreat` and the Bag row at `screens.js:303`; `store.fresh` and `store.migrate`; the `st.delve` fallback at `delve.js:2999`; the picker desc at `play.js:1973` and the wake branch; `worker.js` LIMITS, `okLook`, `best`, and where `okLook` is used; `server/dev-hall.js:102` (it is in `server/`, not `js/`); `net.good` and `heard()`; `look.ANIMALS` 12, `NECKS` 13, `HATS` 8; the sunglasses item, price and where a pair is found today.

Not checked: the revised park, look, Booda and modes plans. I could read only the first-round files, so "no park board", "no Bothers", `game.findShades` and `st.shades` are taken from the reviewers. In the first-round park plan gifts were already in slice 1, which agrees with the reviewer. Also not checked: where the worker's "lists agree" test lives; whether somebody without a bond can in fact reach `R.comps` (the fix is safe either way); how long a run to floor 20 takes in minutes; the budget rows carried over from the first round were not read again. Nothing was run.

All reviewer points were accepted. Two overlap: one asks for `game.treatOnce` now and one says not to change treat rules here. I kept both by making the egg and gifts ordinary treats today and adding `treatOnce` inside `giveTreat` only if the owner says yes to question 1.

Version numbers are a suggestion for the coordinator.

### Questions for the owner (Deep cave hearts, the biscuit budget and the release order)

- A treat from the Bag gives two heart steps and can be given many times a day. Should a treat count once a day for each animal, for every treat at once (Bag, Booda's egg, park gifts)? Recommended: yes, in both modes. Until you answer, nothing changes.
- Animals with a brave ribbon were there when you shooed the Cone. Should they get their deep cave heart at first load, with one toast? Recommended: yes, once.
- Should the deep cave heart also be given in Story mode? Recommended: yes, hearts are not on any score board.
- Somebody already at five hearts: only a kind line, or a few biscuits too? Recommended: only a line.
- Francois has no hearts. Is one end card line enough, and may I use "Francois was glad to be there."? Recommended: yes.
- Should the park's two rare sunglasses be two of the six found colours (blue and pink), found only in the park, so the title stays "of 7"? Recommended: yes.
- Is about 100 biscuits a park walk the right top to start from? Recommended: yes, and tune it last.


---

# 4. The locked look and sunglasses

### For the owner

**The locked look**

- You choose your animal, coat, face and white marks once, when you start a new game. On that screen a small line says: "You can change what you wear later. The rest stays."
- After that, "Your tibbie" (or "Your look") in the pause menu only has three rows: **Neck, Head, Eyes**. The moving preview stays. "Surprise me" only shuffles what you wear.
- The Far Meadow's "Change your look" and the score board's "Your look" open that same small screen. Others see you exactly as you are in your valley. There is no separate online look any more.
- Saves that had picked something else for the Far Meadow go back to their real valley tibbie there. **The valley tibbie is never changed by this.** The collar and hat it wears at home stay. Only if it wore no collar (or no hat) at home does the one from the Far Meadow move over, so nothing chosen is thrown away.
- Any save whose Far Meadow look was different in any way sees one line, once: "You look the same everywhere now. You can still change what you wear."
- Renaming is not allowed once a game begins (owner's decision). The name is locked with the look.
- "New game as any dog or cat" is unchanged: you pick who you are at the start, and then it is locked like everybody else.
- Old saves lose nothing. Story mode follows the same rules.

**Sunglasses**

- A third place to wear things: eyes. They go with any hat and any collar.
- Seven colours, and the list stays seven: black, red, blue, green, pink, purple, white. Lenses are always dark; the colour is the frame. Tortoiseshell is Francois's alone and can never be found or chosen.
- **Where each one comes from (decided once, here):**
  - Black is the pair the game already has (the trader sells it, and the first big cave chest holds one). The first time a pair is in your bag, black joins your wardrobe for good, even after Nyima gets her sunbathing kit.
  - Red, green, purple and white are rare finds in the caves and when digging.
  - Blue and pink are found only at the park. They never come from a chest or a dig. The park's "two rare sunglasses colours" are these two, not new ones.
- How rare (numbers for you to nudge): 1 in 8 from each big cave chest, 1 in 150 each time you dig in the valley. The aim is **one new colour about once a week of normal play**, so the four wild colours take about a month. You never find one you already have. Story mode has the same odds.
- A found colour is saved the moment you find it. Closing the page in the middle of a dream cannot lose it.
- They are kept in the Eyes row of the look screen, not in the bag. The title shows "3 of 7".
- From the front you see both lenses. From the side, one lens and a little arm. From behind, nothing. Asleep, they are off.
- Others see them in the Far Meadow and on the boards. People on an older copy of the game simply see you without them.
- At first only tibbies and frenchies wear them (the player, and Francois). Players who are a cat or a friend dog still collect colours and wear them in the release after.
- **Francois** comes with the first sunglasses release, not later. On about one bright day in nine, between 11 and 3, he sits in tortoiseshell sunglasses. Never at night, at the sunset, or on a day with thunder or fireworks. That is two or three times a month for somebody who plays daily. Talk to him then and he says something like "The sun is bright today. One must be prepared."

### For the programmer

**What exists (verified)**

- `look.js:8-22` lists; a look is `[animal, coat, marks, neck, hat]`. `look.of` 24-29 (hat is `flags.wearing || mk.hat`), `okOnline` 31 (length must be 5), `look.shown` 32, `look.dog` 35-43 (strips fox plus green at 39), `look.draw` 78-85, `look.portrait` 88-92, `look.design` 118-238, `look.rename` 241-248, `look.redesign` 249-257, `look.change` 260-268.
- The designer today: `redesign` passes `as`, so a friend kind gets rows `[fur, NECK, HEAD]` (175) and can still change fur; a tibbie gets all eight rows (156-161). Plain hats are `HATS.slice(0,6)` (152); crown and headphones are pushed by name only in online mode (153).
- Callers: pause row `screens.js:23`; new game `screens.js:940-948` (`was.any = TB.won()`), `begin/start` 874-891 writes `st.coat/markings/as/tint` at 886; meadow `meadow.js:132` (sends `["look", l]`); board `board.js:183`. `look.shown` is sent at `net.js:130, 218, 220, 232, 258`, `board.js:87, 159`, `meadow.js:20`.
- Worn things on tibbies are painted into the recoloured sheet: `paintWorn` `data.js:120` (collar 129-194, hat 196-208, crown 209+), cache keys `coatImage` 261 and `faceImage` 437, paint calls at 268 and 441. A frenchie uses its own sheet through the same path (264, 268). Eye and glint colours are known constants (`#1f1418`, `#fffdf8`, data.js:99). Faces carry anchors in sheet meta (`faces.json` meta has `collar` and `roles`; `tibbie.json` has only `roles`).
- Friends: `WORN` anchors `data.js:296-311`, `TB.friendHat` 356-362, `collarFriend` 314-354, `TB.friendImage` 380. Hat calls: `look.js:82, 91`, `delve.js:4430, 4923`; cave player set at `delve.js:3042-3044`.
- `flags.wearing` (crown or headphones, one at a time): `game.js:74-80, 900-904`, `play.js:87-88`, `core.js:704-708`, bag rows `screens.js:298-299`, headphones drawn by `drawAccessory` `entities.js:112-121`.
- Because `TB.playerMarkings()` feeds the caves (3042), ping-pong (`pingpong.js:608`), the postcard (`screens.js:664`) and the valley Dog (`play.js:85`), anything painted from `markings` shows in all of them with no extra code.
- An item `sunglasses` already exists: `data.js:493`, trader stock 671, Nyima's kit 509/546, cave chest `delve.js:3449-3451`, treat jar 3577-3580. Run items reach the bag at `delve.js:3739`.
- Cave saving: `hold()` `delve.js:3752-3756` keeps only `b, items, treats, run` in `st.delve.held`, paid by `payHeld` `play.js:369`. `bossDown` writes straight into `st.delve` and calls `TB.store.write()` at once (`delve.js:3287-3299`).
- Server: `LIMITS` `worker.js:14` (animals 12, necks 13, hats 8, gear 16; comment at 13 says a test checks the lists agree), `okLook` 32 (length exactly 5), used at 233, 426, 451; a bad look on `/score` is a 400 (233); a "hi" with a bad look is silently ignored (426). `net.heard` `net.js:186-195` turns any answer that is not ok/resting/tomorrow/gone into "away" and backs off. Client check `net.good` `net.js:30-33` reads `l[0..4]` and does **not** check length. `me.sum` (218) and `face()` (130) both include the look.
- `server/dev-hall.js` imports `LIMITS` from the worker itself (line 6), so local practice always runs the current worker code. Its pretend looks (102) use `% LIMITS.animals`, `% LIMITS.necks`, `% LIMITS.hats`. `start()` (38) takes no arguments; called at `net.js:178`.
- Saves: `store.fresh` `core.js:443`, load fills missing top-level keys (548-552), `store.migrate` 505-530 (called at 557, also on import), import `shaped` 660-668 passes when a key is missing.
- Francois: `TB.FRANCOIS` `game.js:9`, valley dog `play.js:97-99`, `talkFrancois` 913, `chatFrancois` 964-969, storms and fireworks fixed per day by `frightPlan(day)` `play.js:1055-1061`, portrait via `TB.whoDog` `entities.js:871`, image cache `Dog.prototype.image` `entities.js:35-41`. He is a tibbie, so he is drawn through `paintWorn` like the player.

**Release 0: the one worker release (deployed before any client change; shared by all plans)**

This is the single worker spec. Other plans point here and do not restate it.

- `LIMITS`: `animals: 16, hats: 16, necks: 16, gear: 24, eyes: 16` (coats and marks unchanged).
- `okLook`: length 5, or length 6 with `whole(l[5], LIMITS.eyes)`.
- Board replies carry `eyes: 1` (harmless marker; the client does not depend on it, see Online).
- The story flag, as the modes plan defines it.
- Comment at `worker.js:13` becomes: "LIMITS is at least each list's length in the game (js/net.js, js/look.js). The game checks what it draws against its own lists (net.good)."
- `dev-hall.js:102`: pretend looks stop using `LIMITS`. Add a small `SHOWN = { animals: 12, coats: 12, necks: 13, hats: 8, eyes: 8 }` at the top of `dev-hall.js`, overridden by `start(shown)`, and `net.js:178` passes the real lengths (`look.ANIMALS.length` and so on). Then a larger `LIMITS` can never make a practice visitor that `net.good` drops. Some pretend looks get a sixth number once the client can draw it (release 2).
- With `eyes: 16` and seven colours, later colours need no deploy. Rule: never roll the worker back below this release.

**Release 1: lock**

- `look.design(start, done, cancel, opts)`: replace the `online` argument with `opts.worn` (worn only). Rows: Name, Neck, Head, later Eyes. `most = 4`. Title unchanged (207). `surprise()` touches only neck, hat, eyes. `his()` (149) still skips green on fox.
- Head row in worn mode offers the six plain hats, plus "Flower crown" and "Headphones" by name when owned (reuse line 153; tibbies and frenchies only, as `hatRow` 154 does). Picking one sets `flags.wearing`; picking a plain hat clears it. The Bag rows stay.
- `look.redesign`: copy only `collar`, `hat`, (`shades`) and name into `st.markings`; never coat, face, marks, breed, `as`, `tint`.
- `look.change(then)`: calls the same worn screen, then `net.score()` and `then(look.of(st))`. `look.shown` becomes `look.of`, so a leftover `st.online` is ignored from the first frame.
- Settling `st.online` (new `look.settle(st)` in `look.js`, called once at valley entry beside `payHeld`, so it covers load and import and all lists are loaded):
  - If `okOnline(st.online)`: let `was = look.of(st)`.
  - Neck: only if `!st.markings.collar` and `online[3]` is not 0, set `markings.collar = NECKS[online[3]]`, unless that is green on a fox tibbie.
  - Hat: only if the valley wears nothing on the head (`!st.markings.hat && !st.flags.wearing`): hat 1 to 5 goes to `markings.hat`; hat 6 or 7 goes to `flags.wearing` only if the item is in `st.inv` and `!st.as`.
  - Never write over a valley collar or hat. Never touch animal, coat, marks.
  - If `st.online` differed from `was` in **any** of the five numbers, toast the one-time line.
  - `delete st.online`; `TB.store.write()`.
- New-game designer: add the one hint line under the preview.
- Server: nothing beyond release 0. The `["look"]` message stays.

**Release 2: sunglasses (tibbies, frenchie, wardrobe, finding, online, Francois)**

- Lists: `look.EYES = ["", "black", "red", "blue", "green", "pink", "purple", "white"]` (append only), `EYE_NAMES`. The title count is `EYES.length - 1`, never a typed 7. Tortoise is **not** in this list, so it cannot be sent or chosen; it lives only in a `SHADES` colour table in `data.js` (frames reuse the `COLLARS` pairs at 69; `tortoise` has its own mottled pair).
- Sources: `look.EYE_FROM = { blue: "park", pink: "park" }`; anything not listed is "wild".
- Save: `st.shades = []` in `store.fresh` (colours found); worn one is `st.markings.shades`. On entry (`play.js:87`) drop a worn id that is not in `st.shades`.
- Paint: a new block in `paintWorn` after the hat block, keyed `"g" + mk.shades` in both cache keys, and added to the conditions at 268 and 441. Position from new sheet meta `eyes` (per frame: row, left, right, `f`ront or `s`ide), written by the art tools, like `faces` meta `collar`. Frames with no entry (all `up_*`, `sit_up`, `bark_up`, `sleep_*`, pups) get nothing.
- `look.of` appends `EYES.indexOf(mk.shades)` only when it is above 0 (so a look with no glasses is byte for byte as today); `look.dog` reads `l[5]` into `mk.shades` (tibbie) or `d.shades` (friend kinds, release 3).
- Finding, one function for every plan: `game.findShades(chance, from)`; `from` is `"wild"` (default) or `"park"`. It rolls `chance`, picks evenly among colours of that source not in `st.shades`, pushes it to `st.shades`, **calls `TB.store.write()` at once**, toasts, and returns the colour or null. No `R.shades`, no change to `held`, `hold()` or `payHeld`.
  - Boss branch of the chest, `delve.js:3441-3451`: `game.findShades(1 / 8)` as the chest opens (same pattern as the brave ribbon at 3287-3299).
  - `game.dig` `game.js:791`: `game.findShades(1 / 150)`.
  - The park calls `game.findShades(itsChance, "park")` and reads `st.shades`. It keeps no `st.park.wear` of its own.
- Black: in `TB.inv.add` (`core.js:698`) when `id === "sunglasses"`, and in `migrate` when `s.inv.sunglasses`, `s.inv.sun_kit` or `s.pack.nyima`.
- Text: "You found red sunglasses. Put them on in Your tibbie." Sounds: existing `chest` for the find, `heart` on Done. No new sounds.
- Francois: `play.francoisShades()` true when `hour` is 11 to 15, `frightPlan(st.day)` is null, `TB.hash("shades" + st.day) % 9 === 0`, no `play.sunset`/`play.gathering`/`play.fright`. Swap `fr.markings` for a copy with `shades: "tortoise"` and set `fr.img = null`. New `francois.shades` lines in `script.json`, used first in `chatFrancois`. Valley only. Nothing from release 3 is needed.

**Online (no capability switch)**

- The worker goes out first: release 0 must be live (`GET /board` answers with `eyes: 1`) before the page is published, because the 2.3.5 worker turns away any look with sunglasses, a park hat or Booda in it, and must not be rolled back after. So the client simply sends the sixth number whenever glasses are worn, in `/score`, `/book`, `/give`, "hi" and `["look"]`. No in-memory flag, no waiting for a board reply, no extra `/score` at session start, no guest book row flipping.
- `net.good`: also accept a missing `l[5]`, or one inside `EYES.length`; a larger one is treated as no glasses, not a bad row.
- Old clients with the new server: `net.good` ignores a sixth number and `look.dog` never reads it, so they draw the player without glasses (`net.js:30-33`, `look.js:35-43`).
- Local practice uses the same `worker.js`, so it is always in step.

**Release 3: friend kinds**

- `WORN[id][frame].e` anchors for the ten kinds in `look.PLAYABLE` (and Booda when he arrives); `TB.friendShades(ctx, id, key, shades, x, y, flip, tl)` beside the four `friendHat` calls; `R.pl.shades` at `delve.js:3044`. Until then a friend-kind player still collects colours and the Eyes row reads "Not yet".

**Sketch rounds (owner approves before adoption)**

1. Tibbie small sprite, front: A one-row bar with two lens dots, B two-row wrap. Shown on cream, black and fox.
2. Tibbie side: A lens only, B lens plus arm to the ear. Back: A nothing, B two arm pixels.
3. Close-up face (five face kinds plus frenchie): A round lenses, B square. Seven colours in one strip.
4. Tortoiseshell on Francois's own face and sprite (release 2): A amber with dark flecks, B darker brown with amber flecks. Checked beside the seven player colours so none reads as his.
5. Sleep and sploot: A off for both, B on for sploot only.
6. Release 3 only: one sheet per friend kind (sit, walk, side, portrait), real pets shown to the owner by name.

### Build steps

0. Worker release 0 as specified above, plus the `dev-hall` `SHOWN` table and the reworded comment. Test: today's client against it (boards, guest book, giving, meadow all as before); practice visitors all appear; a 6-number look is accepted and a 7-number or out-of-range one is refused.
1. Worn-only designer mode and `redesign`. Test: an old tibbie save and a save started as Kiko show only Name, Neck, Head; coat, face, marks, fur and kind cannot change; fox still skips green.
2. Crown and headphones by name in the Head row. Test: owned ones appear, unowned do not; the Bag rows still agree.
3. `look.change` reuses it; `look.shown = look.of`. Test: change a collar in the Far Meadow with two tabs; the other tab sees it; the valley matches.
4. `look.settle`. Test saves: online mastiff plus blue kerchief over a valley red collar (valley keeps red, line shows); online blue kerchief over a bare valley neck (kerchief moves, line shows); online neck 0 over a valley collar (collar stays, line shows); online differing only in hat (hat stays, line shows); online fox plus green; online crown without the item; online equal to valley (no line). Each keeps everything else; line shows once; export and import of an old file.
5. New-game hint line; Back from the name card still returns to the full designer. Test at 376x668 and 844x390, touch and keys.
6. Art tools write `eyes` meta; sketch rounds 1 to 5 approved (round 4 is Francois).
7. `paintWorn` block and cache keys. Test: valley, caves, ping-pong, postcard, designer preview, every direction, with hat plus collar plus glasses, crown, headphones.
8. `st.shades`, Eyes row, black from the existing item. Test: old save holding the item or with Nyima home gets black; selling the item keeps it.
9. `game.findShades`. Test with forced odds: no repeats; wild never gives blue or pink; park never gives the other four; stops when a source is empty; title reads from the list length; open a boss chest, find a colour, close the tab at once, reopen: the colour is there and nothing is paid twice.
10. Client sixth number. Test: walk from the valley straight into the Far Meadow wearing glasses with two tabs (the other tab sees them at once); boards and guest book show them; an old client build against the server shows rows with no glasses; one session makes one `/score`, not two.
11. Francois with a forced day; check he never wears them in a storm, on a fireworks day, at night, or at the sunset; his portrait and line match.
12. Release 3: friend anchors and `friendShades`, after sketch round 6.

### What I checked and did not check

Checked by reading: all of `look.js`; every caller listed above; `paintWorn`, `WORN`, `friendHat`, `friendImage`; `net.good`, `net.heard`, `net.score`, `face()`, the "hi" at 258; `okLook`, `LIMITS`, the worker's 400 at 233 and the hall's hi and look messages; `dev-hall.js` 6, 38, 102 and its call at `net.js:178`; `store.fresh`, `migrate`, `shaped`; `begin`; `frightPlan`; `hold()`, `payHeld`, `bossDown`'s immediate write, the boss chest branch; the existing `sunglasses` item and its four sources.

All reviewer problems were right and are answered in place. The Barking game item belongs to the adventure and music plans; nothing in this plan touches audio timing, and no beat is used here.

Not checked: how the Python tools write sheet meta (`build_meta.py`), so the `eyes` meta step is a proposal; whether closed eyes in sleep frames use the eye colour; the pixel room for glasses on each friend portrait; the reviewer's "about 27 digs a day" and how many big chests a normal day holds, so "one colour a week" is an aim to confirm by playing, not a measured rate; the test that `worker.js:13` mentions (I found no such test file, only `dev-hall.js`); whether `game.dig` already writes the save (so `findShades` writes itself); the exact line where valley entry calls `payHeld`; the park plan's own chance for blue and pink; nothing was run.

### Questions for the owner (The locked look and sunglasses)

- Is renaming still allowed after a game begins? Recommended: yes, the name is not part of the look and each save is already its own player on the boards.
- Should the black pair be the dark glasses the game already has (trader, first big cave chest), joining the wardrobe for good the first time you hold a pair? Recommended: yes, so there is one kind of sunglasses and giving Nyima her kit does not take them away.
- Are these the seven colours, with blue and pink found only at the park and red, green, purple and white found in caves and digs? Recommended: yes. No gold or brown, so nothing can be mistaken for Francois's tortoiseshell.
- Until the park is built, blue and pink cannot be found. Should the title still read 'of 7'? Recommended: yes, it gives people something to look forward to.
- Are the odds right: 1 in 8 from each big cave chest and 1 in 150 from each dig, aiming at one new colour about a week? Recommended: start there and nudge after playing.
- Should the trader ever sell a coloured pair? Recommended: no, colours are only found.
- From behind, show nothing or two tiny arm pixels? Recommended: nothing (sketch round 2 shows both).
- Asleep: glasses off. Lying in the sun (sploot): on or off? Recommended: on for sploot, off for sleep (sketch round 5).
- A player who is a cat or a friend dog: wait one release to wear sunglasses (they still collect them), or hold the whole feature until every kind is drawn? Recommended: ship tibbies and Francois first.
- How often does Francois wear his tortoiseshell pair? Recommended: about one bright day in nine, from 11 to 3, valley only (not in the Far Meadow, ping-pong or the boards).
- May a fox red frenchie or a fox red friend kind wear a green collar? Today only fox red tibbies are stopped (look.js:149). Recommended: leave as is.


---

# 5. Booda

### For the owner

**Who he is.** Booda is a new friend who lives on the lake shore, and "Labrador" is a new kind you can pick at New game once you have earned "new game as any dog or cat". He is all new art (Braxton is an English mastiff, so nothing is shared). One tile, like Sam, but broader and lower: square head, soft drop ears, thick tail, calm soft eyes.

**Two things to check with Booda's people before any sketch is drawn.**
- The grey on his muzzle. Sketch round 1 shows him with it (A) and without it (B). If they say yes to grey, it is his alone: a player's Labrador in the 12 coats never has it.
- The line "I had a hard winter once. Then spring came. I am still sitting in it." It is kind, but it hints at something real. If they would rather not, the spare line is "I have seen a lot of springs. This one is good."
- Also show them "Slow is fine. We still get there." and the words "calm soft eyes" (the first draft said half-shut eyes; that is now a sketch choice, not a given).

**In the valley.** He comes when the pack is 9, so Fluff is always there first. He sits by the water, sleeps 21:00 to 6:00, and now and then strolls the wall.

**Sunset and dedication.** These are approved tribute pictures, so nothing changes until you pick from a sketch of the whole row with all seven dogs at 188 px wide:
- A: one row, Booda sitting in the middle between Mochi and Fluff, every gap about 2 px tighter than today. Gonpo and Braxton keep the ends.
- B: the six dogs stay exactly as they are today. Booda lies on the road in front of the row, in the middle.
(Lying down inside the row is not offered: his lying picture is wider than his sitting one, so it would make the squeeze worse.)

**Making friends.** Meet him, he shows his toy, and asks to be caught three times. After the third catch you talk to him and he joins. No item, no crafting, nothing joins by itself.

**Chase.** Pick "Play chase". He trots off with the toy, stays near the lake, stops, looks back and wags. A small paw ring shows under him when he is stopped. **A catch is always you touching him.** Each time he stops he waits a little longer, because he likes being caught. After 40 seconds he walks over and sits one step away, and you still step in and touch him. In Story mode he waits much longer from the start, comes over after 12 seconds, and never says the "Too slow" line. The chase runs on its own clock and has nothing to do with music. One round is one catch. If you leave, sleep or save in the middle, the round is simply over and he is back at his place. The first catch each day warms his heart one step and pays 2 biscuits.

**Boiled eggs.** The café sells them (12 biscuits). François takes one a day as a treat. Booda takes one a day too (one heart step).

**Hearts.** Petting, the first catch and an egg each give one step, but no more than 2 steps a day in all. Finishing cave floor 20 or deeper with him, or as a Labrador, gives one whole heart once, the same as every animal (that rule lives in the hearts plan and is outside the daily 2).

**Cats.** He keeps a polite distance from the valley cats at their own spots only. If one comes within two tiles of his place he gets up and sits at a spare spot. He never moves away from you, even if you are a cat, and never from anybody walking with you. A cat player gets two kind lines of their own. In the caves and at the sunset there is no rule at all. On the wall he does not start a stroll while a cat is up there, but he never leaves early.

**Cave move: The Long Breath.** Booda sits and breathes out. Jitters in the ring turn round and wander away for a while. It is not a slow and not a stop, so it adds to Kiko, Dolma and everybody else. Card: Range 48, Every 8 s, Turns away for 2 s. Cards can raise Range, Speed and Longer. At Master a second, wider gold ring follows the first. The old dreams (bosses) are not turned, only slowed a little. Recovery after a bump stays 2 s in both modes.

**Playable Labrador.** Chosen at New game, then locked like every look, in the Far Meadow too. The first color reads "Yellow" (Booda's own picture), then the 12 coats. Head and neck things still change, and sunglasses follow whatever the look plan gives the other dogs who are not tibbies. Booda the friend wears nothing. Tortoiseshell stays François's alone.

**People on an old copy of the game.** Somebody whose browser still holds 2.3.5 will not see a Labrador player on the boards, in the guest book or in the Far Meadow until their copy refreshes. Nothing breaks and nothing is lost; that player is just missing from their view. The plan accepts this (see the question list for the other choice).

**Finished games.** Stickers already earned stay earned. One toast: "A new face in the valley. Somebody gentle is sitting by the lake." The goal line reads Friends 10 / 11 until he joins.

**New sticker.** "Got you!": catch Booda 10 times. 20 biscuits. No sunglasses or other look things come from Booda; those have one source, the look plan.

#### His lines (35)
- **meet:** "Booda sits very still by the water. Then he opens one eye." / "Hello. I am Booda. I was sitting. I do a lot of that." / "Some here call me a guru. I just sit, and they feel better."
- **ask:** "I also like to run. Look. I have my toy." / "Catch me three times. Then we are friends. That is the rule."
- **waiting:** "You have not caught me yet. Come close and touch my side." / "I will wait. I am good at it."
- **thanks:** "Three times! You are quick, and you are kind." / "I will walk with you now. I will go down the caves too."
- **day:** "Sit with me. The water does the rest." / "I had a hard winter once. Then spring came. I am still sitting in it." (CHECK FIRST with his people; spare: "I have seen a lot of springs. This one is good.") / "Every day is a good day for a walk. I checked." / "Breathe in. Breathe out. Now, is there an egg?"
- **night:** "The lake is dark now. It is still the lake." / "Good night. You did enough today."
- **asleep:** "Booda is asleep on his side. His tail thumps once. It is a good dream."
- **chase:** "You want it? Come and get it!" / "Too slow! I say that with love." (Normal only, never when he came over) / "You got me. Well done. Again?" / "I came to you this time. Now you come to me. One step."
- **egg:** "A boiled egg. This is the best thing there is." / "François likes these too. He has good taste."
- **dogs:** "Braxton is big and quiet. We sit well together." / "Sam ran in circles. I watched. We both had fun." / "Fluff has a towel. I have the whole shore. We are both happy."
- **cats:** "A cat is coming. I will sit over there. No hard feelings." / "Cats like their room. I like mine. It works."
- **cat_you:** "You are a cat, and you came to say hello. Then hello. Stay as long as you like." / "I keep my room from most cats. Not from you. You asked nicely."
- **walk:** "A walk! I was hoping. I am always hoping." / "Slow is fine. We still get there." (show his people)
- **out:** "I am off to say hello to everybody."
- **wall:** "It is high up here. I can see my lake."
- **cave:** "Breathe out. See? They are only dreams." / "I am here. Go on."
- **Pack Book, not met:** "Somebody gentle sits by the lake, very still."

**François, egg:** "A boiled egg. Still warm. Now this is a lunch." / "Booda likes these too. He is a wise dog." / "Peel it for me? Thank you. Paws are not made for shells."
**François, wall:** "Booda sits by the lake all day. He says it is work. I believe him."

**Others about him** (hidden until he is here): Braxton: "Booda sits by the lake. I stand by the cave. We nod." Sam: "Booda does not run in circles. I asked. He said he would watch mine." Fluff: "Booda sits near my towel. He never steps on it. A gentleman." Mochi: "Booda told me to breathe out. I did. It helped a little." Gonpo: "Booda keeps a watch too, by the lake. A quiet kind." The cats say nothing new.

### For the programmer

Paths: JS = `assets/tibbies/js/`, tools = `tools/tibbies/`, server = `assets/tibbies/server/`.

**Data (`data.js`).** Add `booda` last in `D.friends` (after calpurnia, line 617): `mid:true, voice:0.6, naps:[21,6], power:"f_breath", powerName:"The Long Breath", want:{chase:3}, wantText:"To be caught, 3 times"`. Last place keeps `look.everybody()` indexes (`look.js:296`). Add `FUR.booda` (275) and `WORN.booda` (296), not `BIG`. Item near 474: `boiled_egg: it("Boiled egg", "Still warm. Peeled with care.", "food", 12, 4)`; add to `D.shops.cafe.stock` (668).

**Rules (`game.js`).** `ARRIVES.booda = 9` (91). `friendWantMet` (162) and `friendWantText` (176): treat `w.chase` like `w.returns`, counting `flags.booda_n` (same naming as `mochi_n`).

**Valley (`play.js`).**
- `POSTS.booda` (27) with `alt` tiles, east of Fluff [42,55]. Keep clear of Pema's lake spot [47,53] (`world.js:338`).
- Toast `hint.booda` (about 622).
- Sunset: nothing is edited until the owner picks A or B from the round 2 sketch.
  - A: `SUNSET_ROW` (635) becomes gonpo, sam, mochi, booda, fluff, hana, braxton. That is the same slot the dedication already gives him with no edit (see `screens.js` below), so the two pictures agree.
  - B: `SUNSET_ROW` is not touched. A new `SUNSET_FRONT = { booda: 1 }`: in `sunsetCast` (after the row loop, about 680) put him at `pl.x`, `footY + 10`, in his `lie` frame, and add him to `cast.dogs` so he joins the chorus.
- `SPOKEN` (958): add `Booda:"booda"` and `Sam:"sam"`. `present()` (959 to 963) matches by `indexOf`, and script.json line 269 ("Same wall. Same stone. Sit close, mon ami.", in `sunset_again`) contains "Sam". First change the test so that a key starting with a capital letter must not be followed by a lower-case letter (`new RegExp(w + "(?![a-z])")`), which keeps "Sam's" and "Sam." and lets "Same" through. Lower-case keys ("collie", "ping-pong table") keep `indexOf` so plurals still match.
- `TREATS` (909): `["boiled_egg","egg",5]`. The third number is the biscuits François gives back. In `giveTreat` (about 946 to 971) wrap the pool in `present()` so his Booda line is filtered.
- `talkFriend` (1501): a `boodaSays()` like `braxtonSays()` (1540) for the `dogs`, `cats`, `cat_you` pools, plus "Play chase" and "Share an egg" choices. `fresh()` at 1508 already passes his pools through `present(pool, id)`.

**New `chase.js`** (add to the scripts list in `tibbies/index.html` line 35, after `wall`). Holds: the round state (in memory only), a fixed list of shore tiles like `sticks.js` `OUT` (drop any that are solid or unreachable), the wait steps, the toy `MOUTH` table (pattern of `sticks.js:14`), and the polite-distance tick. Timing is `dt` only: no call into `audio.js` for timing, no `audio.beat()`, and the round plays the same with Music off.
- Normal: trot speed fixed; he waits 1.5 s at each stop, plus 1 s for every 10 s the round has run; at 40 s he walks over.
- Story (the save field belongs to the modes plan; read it through one helper, for example `game.story()`): gentler trot, waits start at 4 s, walks over at 12 s, the "Too slow" line is left out of the pool.
- The polite-distance tick looks only at `play.cats` actors that are not held, not hidden and not in `st.followers`; never `TB.player`.

**`entities.js`.** In `Friend.update` after line 422: `else if (this.mode === "chase" && TB.chase) TB.chase.step(this, dt);`. Draw the toy beside the stick overlay (532 to 535). Start with `play.leavePost`, end with `goHome` then `play.sendHome`, as `wall.js` `home()` does. Verified: `asleep()` returns false for any mode (387) and `wall.js` `free()` needs `!a.mode` (line 23), so chase blocks naps and wall walks with no new code. Stop the round in `play.ending`, on scene change and on fright.

**`wall.js`.** `KEEN.booda = 0.6`; in `free()` refuse Booda while `out()` holds a cat.

**`screens.js`.** `FOOT` (671) is NOT edited for sketch A. Verified at 672 to 674: any dog friend not in `FOOT` who is home is placed after the first three entries, so Booda lands between mochi and fluff by himself. With seven, `half = Math.ceil(7 / 2) = 4` (756), so the low-screen split is gonpo, sam, mochi, booda on the left and fluff, hana, braxton on the right; if a half does not `fit`, the code already falls back to one row above the credit (757). For sketch B only: filter `booda` out of that middle `concat` and draw his `lie` frame in front of the row, centred. `FRIEND_HINT.booda` (318). On the sticker page show an earned sticker as full.

**`delve.js`.** `POW.f_breath` after `f_look` (2540): `desc: "Booda breathes out, long and slow. Jitters near him turn and wander away."`, `best: "Good when you are crowded."`, `cd: 8.5 - 0.5 * l`. `fire`: sit pose, `queryCircle(o.x, o.y, 48 * far(p))`, set new `e.turned = 2 * lasts(p)` on Jitters that are not bosses, not rockets (`k.fw`) and not already stopped; bosses get the existing `e.chill`. (The field is `turned`, not `away`: `away` is already a Friend field read by `wall.js:23`, and neither name is used in delve.js today.) In `updateEnemies` after `k.ai` (1124): while `e.turned > 0`, point `mx, my` away from the player at 60% speed. Reset `e.turned` at 947. `CAN.f_breath = ["range","speed","longer"]` (2598). `STATS.f_breath: [["Turns away for", 2 * lasts(p), "s"], ["Range", 48]]` ("Every" and the range scale are added by `moveStats`, 3954). `GOOD_FOR.f_breath.longer`. A second ring in `flourish` (2638). No `lullTo`. `TUNE.safe` untouched in both modes.

**`deeds.js`.** Append sticker `chase10` (`stats.chases`). `game.warm(id, n)` (line 20) adds `n` pets toward the next heart. Add one small helper for Booda, `warmBooda()`: it keeps `flags.booda_day` and `flags.booda_steps` and calls `game.warm("booda", 1)` only while the day's steps are under 2. The pet, the first catch (`flags.booda_play`) and the egg (`flags.booda_egg`) all go through it. The floor 20 cave heart is the hearts plan's code and does not pass through this cap.

**`look.js`.** Append `"booda"` to `ANIMALS` (10; he becomes animal 12) and `"Labrador"` to `KINDS` (11). Line 170: the own-colors label reads `D.friends[v.kind].name`; add a small table so Booda's reads "Yellow". `his()` (149) is `!beast() && fox && green`, so today any animal that is not a tibbie may wear fox red with a green collar; see the question list.

**Server: nothing of Booda's own.** Booda needs only that release 0 of the combined plan is live first. For reference, the one worker spec (owned by the combined plan, deployed once, before any of these features):
- `worker.js:14` `LIMITS`: animals 16, hats 16, necks 16, gear 24, eyes 16.
- `okLook` (`worker.js:32`): length 5 or 6; when there is a sixth number it is checked against `LIMITS.eyes`.
- The story flag on `/score` (Story saves are not put on the boards), and `eyes: 1` in board replies.
- A version number `v` on `/board` calls and in the meadow "hi" message from now on (today only the letter box sends `v`, `worker.js:281`; "hi" is `net.js:258`).
- `worker.js:13` comment reworded to "LIMITS is at least each list's length".
- `dev-hall.js:102` builds pretend looks with `% LIMITS.animals`, `% LIMITS.necks`, `% LIMITS.hats`. Once LIMITS is larger than the client lists those visitors fail `net.good` (`net.js:30` to `33`) and vanish. dev-hall runs in Node and cannot read `look.js`, so give it its own `const SHOWN = { animals: 12, coats: 12, necks: 13, hats: 8 }` (today's real lengths) and use `SHOWN` in `look(i)`. The existing lengths test changes to: `SHOWN` equals each client list length, and `LIMITS` is at least that.
- Booda's client release then bumps only `SHOWN.animals` to 13. No worker deploy.

**Old copies of the game (accepted).** A 2.3.5 page left open through the update does not know Story games: one continued there can still be offered to the score board, with the usual question first. Reloading the page ends it. `net.good` in a cached 2.3.5 copy rejects any row with `l[0] >= 12`, and `meadow.js` `card()` (55) uses the same test. So on that copy a Labrador player is missing from the boards, the guest book and the Far Meadow; "in", "at" and "out" for an id it never accepted are ignored, so there is no error. This is tested (build step 10). If the owner wants them seen instead, the worker can answer requests that carry no `v` with animal 0 and hat 0 in place of numbers past the 2.3.5 lists; that is a release 0 change, not Booda's.

**Saves.** New fields only: `flags.booda_n`, `flags.booda_play`, `flags.booda_egg`, `flags.booda_day`, `flags.booda_steps`, `stats.chases`, plus the usual `fq_`, `fa_`, `bonds`. All start absent. No migration. `checkStickers` only tests stickers not yet in `st.stickers` (`deeds.js:83`), so earned ones stay.

**Art (`art_friends.py`, `behind/`, `art_items.py`).** Add to `DOGS` (1756), `REQUIRED` (sit 30x30, side 42x28, lie 40x18), `EXPECTED` (1797), `GROUNDS` (1870), `PROPS` (`booda_toy`, like `fluff_toy`). The toy is an overlay, so the playable Labrador's frames stay clean. No sketch is drawn until Booda's people have answered the grey muzzle question.
- Round 1: sit and portrait. A: grey on the muzzle. B: no grey, a paler yellow muzzle. Eyes A soft and open, B half shut.
- Round 2: stand, lie, wag, walk toward, walk away (A/B in `behind/`, then `PICK`), walk side (flipped for left). **Plus the full sunset row and the full dedication row, all seven dogs, at 188 px wide: A one tighter row, B Booda lying in front with the six untouched.** Nothing in `SUNSET_ROW` or the dedication changes before this pick.
- Round 3: toy A/B (rope, soft ball) in the mouth from front, side and behind; egg icon A/B; move ring A/B; coats sheet (Yellow, black, chocolate, cream, fox). The plan is that any grey lives in `FUR.booda.x` (his own-colors extras) so the 12 coats never carry it; the sheet shows that. Showing grey on every coat is drawn only if the owner asks for it.

**Sounds.** No new ones: his bark at voice 0.6, `heart` on a catch, a low soft `heart` for the breath. Nothing here needs the music plan; a Booda tune, if there is one, is plain background.

### Build steps
0. (Combined plan, not Booda's) Release 0 worker and the dev-hall `SHOWN` table are live. Test: a 2.3.5 copy still posts scores and still shows the practice visitors.
1. `present()` capital-key test plus `SPOKEN.Sam` and `SPOKEN.Booda`. Test: the "Same wall. Same stone." line still shows before Sam arrives; a line naming Sam is held back until he is here.
2. Booda's people answer: grey muzzle, the hard winter line, "Slow is fine", and all 35 lines. The other friends' people see their one new line each.
3. Sketch rounds 1 to 3, then art into the sheet. Test: `check()` passes.
4. Data, lines, `build_data.py`, post, toast, Pack Book. Test: saves at pack 0, 8, 9 and a finished one load; he appears at 9; sticker count unchanged.
5. Sunset and dedication, as picked (A or B). Test: all seven dogs home at 188 px wide, portrait 376x668 and landscape 844x390; with only six home the row is pixel-for-pixel what it is today.
6. Chase and the wish. Test: touch and keys, Normal and Story; Music on and off; reload mid-round; three catches then talk.
7. Egg, François's row, and the 2 steps a day cap. Test: once a day each; a third step the same day does nothing.
8. Cat rule. Test: play as Kiko and walk up; walk up with Sprinkles following; he stays.
9. Cave move. Test: cards show Range, Speed, Longer; stacks with Slow Blink; boss floors; bump recovery is 2 s.
10. Labrador kind. Test: New game shows "Yellow" and 12 coats; the look is locked after; `SHOWN.animals` is 13; old board rows unchanged; **a 2.3.5 copy open beside a new Labrador player shows no errors in the console and no row for that player on the boards, in the guest book or in the Far Meadow.**
Release 1 of this feature is steps 1 to 8; release 2 is 9 and 10. Its version number comes from the combined plan's one release table (after the modes release).

### What I checked and did not check
**Read in the code this round:** `worker.js:13` to `41` (`LIMITS` is animals 12, necks 13, hats 8, gear 16; `okLook` is length 5 only; no `eyes`); `net.js:30` to `33` (`net.good`) and 258 ("hi" carries no version); `meadow.js:55` (`card` uses `net.good`); `server/dev-hall.js:6` and `102` (the file is in `server/`, not `js/`; it takes `LIMITS` from `Hall.LIMITS`); `look.js:10`, `11`, `149`, `169` to `170`, `296`; `play.js:635`, `643`, `667` to `681` (row room is `min(view.w, 190) - 6`, gap clamped -5 to 8, small ones 6 px forward), `958` to `968`, `1502` to `1508`; `screens.js:671` to `707` and `756` to `802`; `game.js:91`; `deeds.js:20`; `entities.js:386` to `389`; `wall.js:20` to `23`; script.json 266 to 270; delve.js has no `.away` and no `.turned`.
**Corrections found:** the first draft said two script lines contain "Same"; it is one line (269) with the word twice. The first draft put Booda right after Sam and edited `FOOT`; the dedication code already places him between Mochi and Fluff, so the sunset row now matches that and `FOOT` is left alone. "Booda lying down" inside the row is dropped because lie (40) is wider than sit (30).
**Problems that are not in this design (one line each):** The Barking game clash is between the adventure and music plans; Booda's chase already ran on its own clock, and this text now says so and forbids `audio.beat()`. The sunglasses colour clash is between the look and adventure plans; Booda hands out no look things and this text now says so.
**Carried from the first round and not re-read:** the line numbers in `data.js`, `delve.js`, `art_friends.py`, `sticks.js`, `world.js`; what `FUR.booda.x` can hold; the sunset sum (six dogs 168 px, Booda 30, so about 194 against 184 and gaps near minus 2), which came from sprite sizes I could not find again (there is no `friends.json` in the tools folder).
**Not checked (nothing was run):** the real lake tiles for his post and chase points; whether sketch B's lying Booda stays on screen under `sunsetCamDy` in landscape; whether `sunset_again` or the roster lines pass through `present()`; whether every Jitter kind steers through `mx, my` so that `e.turned` works; where the "lists agree" test lives; whether the site makes browsers refetch the JS (how long old copies last); the Story save field, the look lock and the sixth look number, which belong to their own plans; "Every day is a good day for a walk. I checked." shares the "I checked" turn with a François line at script.json 268, which the owner may or may not want.

### Questions for the owner (Booda)

- Will you ask Booda's people about the grey muzzle before sketches? Recommended: yes; if they say yes it is Booda's alone and never on a player's Labrador in the 12 coats.
- Keep the line 'I had a hard winter once. Then spring came. I am still sitting in it.'? Recommended: only if Booda's people say yes; otherwise use 'I have seen a lot of springs. This one is good.'
- Sunset and dedication with seven dogs: one tighter row (A) or the six left as they are with Booda lying in front (B)? Recommended: pick from the round 2 sketch; B changes no approved art.
- People on an old cached copy will not see Labrador players until it refreshes. Accept that, or have the server show them as a plain tibbie to old copies? Recommended: accept it.
- Should a fox red Labrador be allowed a green collar? The code allows it today for any animal that is not a tibbie. Recommended: block it, so fox red with green stays Francois's alone.
- When does Booda arrive? Recommended: at a pack of 9, so Fluff (8) is already on the shore.
- Will Booda's people read all 35 lines, and Braxton's, Sam's, Fluff's and Mochi's people the one new line each says about him? Recommended: yes, before any line goes in.
- His toy: a knotted rope or a soft ball? Recommended: decide from the A/B sketch.
- Egg price 12 biscuits, Francois gives back 5, chase pays 2 biscuits once a day, the new sticker pays 20. Right? Recommended: yes, pending the shared biscuit budget.
- Cap Booda at 2 heart steps a day (pet, catch, egg), with the floor 20 cave heart outside the cap? Recommended: yes.
- Is the word guru used only in his one meeting line? Recommended: yes.
- The other playable friends' first coat still reads with the friend's name (Sam, Braxton). Change those too? Recommended: leave them; only Booda's reads Yellow.


---

# 6. More music

Design only. Nothing was built, run or listened to.

### For the owner

**What the player gets in the first set (five things)**

1. **Storm shelter.** Storms and fireworks get a soft, safe tune. When they end, the valley tune carries on from where it stopped.
2. **Wild places.** The meadow, forest, lake, pass and hilltop get their own daytime tune. Home keeps today's tune. Night stays one calm tune.
3. **Booda.** Sitting beside Booda for a few seconds brings in his theme, by day or night.
4. **Far Meadow.** It gets its own tune.
5. **Ping-pong lift.** The ping-pong tune gets brighter as a rally grows and settles after the point.

**Later options, only if you ask for them**

Each is its own small piece. None is built or drafted until you pick it.

- A second roaming tune for the high places (pass, hilltop).
- Cave bands: a fuller layer on floors 6 to 9, a lantern tune for 11 to 14, a waiting-room tune for 16 to 19.
- Own tunes for the vacuum, storm and cone bosses. The Grand Balloon keeps today's boss tune.
- A quiet morning tune, played once after The Cone.
- A tiny sting when a new sunglasses color is found.
- A park walking tune. The Barking game is a bar you watch, with no beat to follow, so it needs no tune of its own. It plays the park tune.
- A proud little march for the tibbie who sits apart, and the same melody played gently once he is home.
- A "Tunes" list inside Settings that plays any tune you have really heard.

Story mode needs no music of its own.

**The rules**

- The title tune and "For François" are never touched: no layer, no sting over them, no turning them down, no new version.
- A tune that is not approved does not ship. That moment keeps the tune it has today.
- You hear drafts in batches of at most three. The first set is 8 drafts in three batches:
  - Batch 1: storm shelter A and B, Far Meadow.
  - Batch 2: wild places A and B, ping-pong lift.
  - Batch 3: Booda A and B, after Booda's art has your yes.
- Drafts live on a private page that is never published.
- No sound effect you have approved is changed by this plan. That includes the ping-pong hit and bounce sounds.

**What stays the same**

The seven tunes we have, note for note. All sound effects we have. The Sound and Music switches. Old saved games load and lose nothing: the first set adds no save field. Nothing goes to the server.

### For the programmer

#### Track list

Keys stay in C, G, F, D, Am, Em, Dm so the C-based jingles fit. Voices are the ten in `INST` (audio.js:240).

**First set**

| Tune | Where it plays | Mood | bpm | Key | Voices | Length | Batch |
|---|---|---|---|---|---|---|---|
| shelter | storm, fireworks | music box lullaby | 66 | C major | pluck, pad, bass; no drums; vol 0.8 | 16 bars, 58 s | 1 (A/B) |
| meadow | Far Meadow | open, friendly | 92 | C pentatonic | pluck lead, bell, bass, shaker; no pad | 16 bars, 42 s | 1 |
| wild | meadow, forest, lake, pass, hilltop by day | wide, easy walk | 84, no swing | D major | flute lead, pluck, bass, shaker only | 16 bars, 46 s | 2 (A/B) |
| pingpong lift | rally of 4, then 8 | same tune, brighter | 108 | F major | layer 1 double shaker; layer 2 high bell line | two layers on `pingpong` | 2 |
| booda | beside Booda | calm, loving, playful middle | 60 | F major | pad drone F+C, bell with `ring`, flute; bars 9-12 pluck | 16 bars, 64 s | 3 (A/B) |

The Far Meadow has no night (meadow.js has no night code), so `meadow` is its only tune.

**Later options (not scheduled, not drafted)**

| Tune | Where it plays | Mood | bpm | Key | Voices | Needs |
|---|---|---|---|---|---|---|
| heights | pass, hilltop by day | thin air, far horn | 76 | A minor to C | nasal long notes, bell, pad, slow kick | a third zone group |
| cave deep | floors 6-9 | same tune, fuller | 104 | A minor pent. | layer: bell counter line, busier shaker | layers (built in the first set) |
| festival | floors 11-14 | lanterns, lively | 112 | G pentatonic | pluck, reed, pulsebass, drum | delve.js band pick |
| waiting | floors 16-19 | polite lobby, ticking clock | 92 | D minor | nasal, bell, bass, drum `t` | delve.js band pick |
| boss_vacuum, boss_storm, boss_cone | floors 10, 15, 20 | stern / heavy / a little sad | 116 / 100 / 96 | Em / Dm / Am | shared skeleton, own lead | delve.js boss pick |
| morning | once, after The Cone | dawn | 60 | C major | flute, pad | track field `once`, `audio.onDone` |
| shades (FX) | new sunglasses color found | cool, quick | n/a | C, `snap:"key"` | 3 `blip`s on the echo bus, 0.7 s | the look plan's `game.findShades` |
| park (+ "deep" layer) | park walk and every park game, the Barking game included | bouncy toy band | 116, no swing | C major | nasal lead, pluck, pulsebass, drum | the park |
| rival | meetings with him | proud small march | 100 | D minor | low reed lead, pulsebass, drum | the rival; A/B |
| rivalhome (FX) | first hello each day at the wall | his melody, gentle | n/a | F major | flute-like `blip`s, bell | duck and sting rules |
| Tunes list | a row in Settings | n/a | n/a | n/a | n/a | heard hook, `tunes` save field |

**Barking game.** The park plan owns it: a bar fills and empties on its own clock, and you let go in the wide green part. Music has no timing role there. There is no `audio.beat()`, no output latency work and no beat ring in this plan. If the owner later wants a separate `barkgame` tune it is an ordinary background loop like any other.

**Neighbour contrast (first set)**

- valley (G, 96, swing, reed) against wild (D, 84, straight, flute, no kit).
- night (E minor, bell, pad) against shelter (C major, plucked music box, no bell) against booda (F major, bowl ring and flute).
- meadow avoids lead plus pad so it never echoes the title.
- Later: heights (A minor, 76, horn and bell) against wild; park (C, straight, nasal) against valley; rival (D minor reed march) is heard only in the park.

#### Engine changes

**audio.js, first set**

1. **Booked flag (must-fix for resume).**
   - `makePlayer` (509): add `booked: false` to the object at 511.
   - `tick` (545): set `p.booked = true` beside `dev.notes++` (565).
   - `sync` (576): line 584 tests `!players[i].booked` in place of `i === 0 && loop === 0`.
2. **Resume.**
   - In the dying loop (587-592), for a booked player, store `memo[name] = {pos: (now - p.origin) % p.c.dur, at: nowMs()}`.
   - In `makePlayer`, if the memo is under 3 minutes old: `bar` = next bar line, `origin = when - bar * 16 * c.step`, `p.i` = first event with `s >= bar * 16`.
   - Never for title, ending or boss.
3. **Loud failures.** `console.warn` on an unknown name in `audio.music` (1017-1022, which returns silently today) and on a non-empty `problems` at the end of `compile` (253-300).
4. **`audio.has(name)`, `audio.wanted()`, `audio.addTrack(name, def)`.** `addTrack` clears `cache[name]` and refuses any name already in `TRACKS`, so title, ending and the other five cannot be replaced.
5. **Track field `vol`.** 0.6 to 1.0, never above 1, applied to `p.out` at 513.
6. **Layers.**
   - `audio.addLayer(trackName, key, part)` appends one part marked `layer: key` to an existing track and clears its cache. It never edits an existing part. Refused for title and ending.
   - In the part loop (522-535), a layered part gets a gain between its filter and `p.out`, starting at 0. Its echo send (528) is taken after that gain, so a silent layer sends nothing to the echo.
   - `audio.layer(name, key, on)` ramps over 1.5 s. `tick` skips notes of a layer whose gain is zero.
   - Refused when `want` is title or ending.
7. **`dev.master()`** returns the master node, for the test page.

**audio.js, only with a later option**

- `once` and `audio.onDone(name)`: for `morning`. At the wrap on line 566, mark the player dying with no ramp and clear `playing`.
- Duck and stings: for `rivalhome`. A gain `duckG` between `musicBus` and `mlp` (line 352), so it never fights `setBus`. `audio.duck(sec)` goes to 0.55 over 0.15 s and back over 0.6 s. Duck and stings do nothing while `want` is title or ending. Only stings of 1 s or longer duck, so `shades` does not.
- Heard hook: for the Tunes list. When `booked` first turns true, call `audio.onHeard(name)`. It cannot fire with Music off, before unlock, or in a hidden tab. game.js ignores it unless `TB.scene !== TB.title` and `st.started`, then sets `st.tunes[name] = 1` and lets the normal save write it.

**play.js**

- One `musicFor(now)` replaces the five copied calls at 251, 746, 885, 1899 and 2622. Line 787 (`ending`) is not touched.
- Order:
  1. If `audio.wanted()` is `ending`, or `play.cutscene`, do nothing.
  2. `play.fright`: `shelter`.
  3. Beside somebody: nearest friend whose roster entry has a `tune`, within 2 tiles.
  4. Night.
  5. Zone group: village, courtyard, garden to `valley`; meadow, forest, lake, pass, hilltop to `wild`.
- Steps 3 and 5 switch only after 6 s of the same answer. That is counted in a `musicTick(dt)` beside the zone check (2665-2666) and inside the not-busy block (2619-2624). The rest switch at once.
- Call it at fright start (after 1071) and end (after 1103).
- Fireworks can start just before night falls (`frightPlan`, 1055). Step 2 before step 4 keeps `shelter` playing across the change.
- **Fallback.** Every choice goes through `audio.has`: `wild` and `shelter` fall back to valley or night as today; `booda` to the zone tune; `meadow` to `valley`. A missing layer is a no-op. tunes.js holds only approved tunes, so a tune that was not approved falls back with no code change.
- Later options plug in the same way: `heights` splits pass and hilltop out of step 5; a `play.jukebox` override goes in front of step 1 and is cleared in `play.exit` (366); line 885 asks for `morning` if it exists.

**Other scenes, first set**

- `meadow.js:22`: asks for `meadow` in place of `valley`.
- pingpong.js: `audio.layer("pingpong", ...)` after `G.rally++` (271), on at 4 and at 8; both off at `G.rally = 0` (318). The enter call at 829 is unchanged. The base `pingpong` notes are not edited.

**Other scenes, later options**

- delve.js: 3200 picks by floor band and boss kind; 3274 and 5306 return to the band's tune. Fallbacks: festival and waiting to `cave`; `boss_*` to `boss`.
- Sunglasses: `TB.sfx("shades")` is called from one place only, the look plan's `game.findShades`, when a color is first added to `st.shades`. The park calls that same function, so it needs no sound code of its own. Which colors exist and where they are found is the look plan's decision. Tortoiseshell is François's and never triggers it.
- Park and rival: park to `valley`, rival to `park` when a tune is missing.

#### Rules shared by every feature plan

- **Frequent sounds (new sounds only).** Any new sound that can play more than once a second has:
  - attack of at least 0.008 s on every `blip` and 0.010 s on every `hiss`;
  - `gap` of at least 0.06 s;
  - a hiss filter at or under 3000 Hz;
  - `low: true` if it can pass four a second;
  - a pass on the peak check with 8 stacked.

  This covers the ping-pong curve sound and any new park sounds.
- **Approved sounds are left alone.** Today's `ping`, `pong` and `bounce` (audio.js 911-924) are sharper than this rule (attack 0.001 to 0.002, gap 0.04). The rule does not apply to them and this plan does not edit them. Any change to how they sound, including rally pitch steps in the ping-pong plan, is shown to the owner first as a before and after listen on the test page, and ships only after a yes.
- **Loudness.**
  - `valley` is the reference. A new tune's peak at the master, alone, is within 1 dB of valley's.
  - With bark, pop and ping looped over it, the level must stay under the limiter knee.
  - Sting notes stay at or under 0.10 volume per `blip`, like `rare` (829).
  - The owner's ear on a phone speaker at half volume is the final say.

#### Data, saves, server, art

- **New file** `assets/tibbies/js/tunes.js`, added after `audio` in the list at tibbies/index.html:35.
- **Save.** The first set adds nothing to the save. Only the Tunes list option adds `tunes: {}` to `store.fresh` (core.js:443), filled for old saves by `store.load`; `v` stays 1.
- **roster.json:** optional `tune` on a friend (used by Booda).
- **Server:** no change, now or with any later option. Music adds nothing to the one worker spec in release 0 and sends nothing.
- **Art:** no new art.
- **Test page:** `tools/tibbies/tunes-test.html` plus `tunes-drafts.js`. `tools` is in the Jekyll exclude list (_config.yml:54), so neither is published. It is opened as a local file.
  - A and B buttons.
  - Old-to-new crossfade.
  - Before and after buttons for any sound effect change another plan proposes.
  - The `problems` list.
  - Note starts per second per bar (target under 45).
  - The level row above.
  - A peak meter: an AnalyserNode on `dev.master()` over one full loop. This is the cheap version; there is no offline renderer.

### Build steps

**The music release in the shared order (engine and first set)**

1. Booked flag. Test: switch tunes 20 times in 2 s; `dev.state().players.length` never passes 2.
2. Loud failures, `has`, `wanted`, `addTrack`, tunes.js, test page. Test: a typo warns; `addTrack("title")` is refused; the built site has no test page.
3. Resume, `vol`. Test: valley, night, valley picks up at a bar line; title always starts at bar 1; step 1's test again.
4. `musicFor` with fright and night only. Test: a table of moments against `dev.state().want`, with fireworks running across nightfall; the sunset still plays `ending` from bar 1 and nothing interrupts it.
5. Batch 1 drafts to the owner. After a yes: shelter, meadow. Test: with a tune removed from tunes.js, each moment plays today's tune.
6. Zone groups, layers, `addLayer`. Batch 2 drafts to the owner. After a yes: wild, ping-pong lift. Test: walking back and forth on a border never switches; the lift comes in at rallies of 4 and 8 with no click and drops after the point; layer calls do nothing during title and ending.
7. Beside slot and `booda` (after Booda ships and his art is approved). Batch 3 drafts. Test: 6 s wait in and out, by day and night, never during a storm.

Steps 5, 6 and 7 can ship as separate small releases if a batch is waiting on the owner. Nothing in one blocks another.

**Later options.** Each ships alone, with its own draft batch of at most three, in the release of the feature it belongs to (caves, the look plan, the park, the rival). The Tunes list ships last if wanted, with its test: Music off marks nothing; an old save loads with an empty list; the row fits 376x668 and 844x390 by touch and keys; leaving the valley clears the override.

Every release: the frequent-sound check on new sounds, the loudness check, old save fixtures, and the owner listening on a phone.

### What I checked and did not check

**Checked by reading the code**

- audio.js: `TRACKS` and the seven tunes' bpm and keys (64-214), `INST` (240), `compile` and `problems` (253-300), bus wiring (349-352), `makePlayer` (509-537), `tick` (545-570, `dev.notes++` at 565, the wrap at 566), `sync` and its line 584 guard, `audio.music` (1017-1029, silent return on an unknown name), `audio.play` (1031), `dev` (1068-1075), and the FX entries `pop` (805), `rare` (829), `ping`, `pong`, `bounce` (911-924).
- play.js: the five music calls at 251, 746, 885, 1899, 2622 and `ending` at 787; `play.exit` (366); `frightPlan` (1055), fright start (1071) and end (1103); 2619-2624; 2665-2666.
- Other scenes: meadow.js:22 asks for `valley` and the file has no night code; pingpong.js 271, 318, 829; delve.js 31, 3200, 3274, 5306.
- Menus and site: screens.js 40-50; tibbies/index.html:35; _config.yml:52-54.

**Corrections to the last version from this reading**

- The last version said the Far Meadow reuses `night` at night. meadow.js has no night, so that line is gone.
- The last version had no way to add the ping-pong lift, since `addTrack` refuses names already in `TRACKS`. `addLayer` fills that gap.
- A layer's echo send must be taken after its gain, or a silent layer would still be heard in the echo.

**Reviewer points**

- All six are taken as written. The worker and sunglasses-color items belong to the look and release 0 plans; this plan only confirms it adds nothing to the server and hooks `game.findShades` instead of its own trigger.

**Not checked**

- How anything sounds.
- Phone CPU cost of layers.
- Whether build_data.py passes a new `tune` field through (a search of it for "tune" found nothing, so it likely needs a line).
- Whether opening the test page as a local file unlocks audio the same way as the site.
- Whether `audio.play` takes a pitch from its caller; that matters only to the ping-pong plan's rally pitch idea.
- `game.findShades`, the park and the rival do not exist yet; those names come from the other plans.
- core.js save loading, since the first set adds no save field.

### Questions for the owner (More music)

- Is this the right first set of five: storm shelter, wild places, Booda, Far Meadow, ping-pong lift? Recommended: yes; everything else waits until you ask for it.
- Should Booda's theme play whenever you sit beside him, or only the first time you meet? Recommended: whenever you are beside him for six seconds, since the wait keeps it from wearing thin.
- Until the high places have a tune of their own, should the pass and hilltop play the wild places tune or the home valley tune? Recommended: the wild places tune, so the music does not flip back to home as you climb.
- Is one draft with a yes or no enough for the Far Meadow tune and the ping-pong lift, with A and B only for storm shelter, wild places and Booda? Recommended: yes; a no means that moment keeps today's tune until a new draft.
- The ping-pong hit and bounce sounds stay exactly as they are in this plan. If the ping-pong work wants to change them (softer, or rising with the rally), do you want a before and after to listen to first? Recommended: yes, and no change ships without your yes.


---

# 7. The Big Park and the tibbie who sits apart

### For the owner

**What the player gets.** Past the forest is an old gate: The Big Park. You go in with two friends (cats may come). A paw-print map shows rows of places with paths that fork. You pick a place, play it for about a minute, then pick again. The caves are one big room and a crowd. The park is small places and a choice each time.

**The first park you will play is small on purpose.** It is the map, four kinds of place, one Best dog and biscuits. Everything else below is marked "planned" or "your pick later", so you choose after you have played it.

**Places (plain names)**

| Place | What you do | When |
|---|---|---|
| Sniff | Your nose pings warmer and colder. Dig in the right spot | First park |
| Barking game | A bar fills and empties slowly. Let go in the wide green part. It runs on its own clock. Music plays behind it but does not matter | First park |
| Water bowl | One heart of pep back | First park |
| Way home | Leave with everything | First park |
| Best dog | The best dog of that part of the park. Getting past them opens the next part | First park (the Lawn's) |
| Race | Run round the benches to the ball and back | Planned, the Pond |
| Tug | Pull when the rope is loose, hold when it is tight | Planned, the Pond |
| Picnic | A small choice: share, swap, or leave it | Planned, the Pond |
| Duck crossing | Sit and wait while the ducks cross. Patience gets a find. Nobody shoos them | Planned, the Pond |
| Staring game | Stay still while they look. Step when they blink | Planned, the Top Field |

There are no rooms with things to shoo. Park dogs who lose wag and say "Good game."

**Rules and numbers (starting values, to be tuned by bots)**
- Pep: 3 hearts. A lost game costs 1 heart and pays nothing. Out of pep: you are carried home with half your biscuits (the same rule as the caves).
- One part of the park is 5 places, about 6 minutes. The first way home comes after 2 or 3 places.
- Biscuits per paying place: Lawn 4 to 8, Pond 6 to 10, Top Field 8 to 12. Best dog: 15, 20, 25. A full Lawn walk brings about 35. Rule: the park never pays more per minute than a cave trip at the same stage (target about two thirds), and nothing pays on a loss.
- Biscuits are the only money.
- A timing window is wide the first time you meet a game and after any loss. Friends walking with you widen it a little more (the same for every friend).
- Best dog in Normal: you may try again as long as you have pep.

**Story mode (a lot easier).**
- 5 hearts of pep. A lost game costs nothing. Windows stay wide for good.
- You are never carried home. At zero pep you walk home with everything.
- A Best dog lets you past after 2 tries, win or not, and says "Good game" either way. So nobody is stuck before the Pond or the Top Field.
- The rival's three meetings work the same way: after 2 tries he says "You kept trying. That counts." and the meeting is done.
- The story and the rival's lines are the same in both modes. Bump recovery stays 2 s in both modes.

**The rival: Dorje.** He has looked after the Top Field alone for a long time. Proud, good at everything, never mean. Brindle with a dark mask, no collar. Never fox red, never green. (No wall tibbie is brindle, but a player may be. The sketches show him beside a brindle player tibbie so you can see they do not look alike.)
- Meeting 1, Barking game. Win: "Good bark. Now go home." Lose: "Again tomorrow. I will be here."
- Meeting 2, Barking game then Race. "You came back. Nobody comes back."
- Meeting 3, at dusk: Barking game, Race, then the Staring game. The Staring game ends when you sit down. So nobody has to guess: he says "You look tired. So am I." and a small "Sit" prompt shows, after about 20 s in Normal and at once in Story. He sits too. "You sat. Why did you sit?" "A wall, you say. With room on it?" "I will come and look. Only look."
- He comes to the far east end of the wall. You must walk over and say hello before he stays. "This stone will do. It is far from the noise."
- Later lines: "I am not lonely. I am busy looking." "They bark a lot over there. It is not bad." "You may sit. Do not talk." "I like the gap. But I can hear you all from here." "François nodded at me. I nodded back. That is enough." In the park, once home: "Mind the Top Field for me. I have a wall now."
- Fixed rule: he never joins the row. He starts on the last stone, moves one stone closer once, and there is always an empty stone between him and everybody. Two days in three he is alone in a courtyard corner by day.
- Warming counts only on a day you finished a park walk or sat beside him. After 3 he looks at you. After 7 he moves the one stone. After 10 François leaves a cushion on his stone.
- He is not counted. The Book says 20 / 20 and he has his own page after it. He has no hearts, cannot be petted, walked, given treats, played as, or taken to the caves, and never visits the Far Meadow or the ping-pong table.

**The sunset and the "For François" picture are not touched.** Dorje is not in the sunset scene and not in the dedication picture. Those belong to the real pack and friends. His moment comes after: when the sunset is over and you are back in the valley, one late bark comes from the east. That is all.

**When.** The gate opens at 8 tibbies home, the Top Field at 14. He can come home before or after the wall is full. The full wall, the sunset offer and the ending do not wait for him and do not change.

**What you bring home**
- First park: biscuits only.
- Next: gifts for tibbies already home (never for anybody not yet met). A gift is that friend's treat for the day: the same heart step as a treat, one gift per friend per day. The first gift of each kind writes a keepsake line in the Pack Book. A gold-heart friend gives 5 biscuits back instead.

**Favourite gifts** (park-only, none is a shop item, a wish or a quest thing)
- Ready for the first gift release, the twenty plus the game's own Gonpo and Hana: Yak a wool pom-pom. Norbu a smooth acorn. Gary a bottle cap. Tashi a blue marble. Waffles a paper cup. Tsampa a four-leaf clover. Metok a butterfly clip. Kevin a squeaky hot dog. Sengé a lion pinwheel. Jampa a glow stone. Pickle a jar lid. Noodle a long shoelace. Dawa a moon shell. Nyima a warm flat stone. Pema a lily pad. Dolma a tea tin. Pekka a snow globe. Lhamo a wind chime. Brenda a ball of wool. Tsering a lucky coin. Gonpo a brass key ring. Hana a paper star.
- Held back, a list for you to check with each pet's person before anything is drawn or written: Braxton a soft football. Calpurnia a checked napkin to sit on. Kiko a paper fan. Leo a long string. Sprinkles a little paper boat. Fluff a pressed daisy. Sam a kite tail. Mochi a bubble wand. Booda: chosen after his toy sketch is picked, so his gift is not the same thing as his toy. Until a pet's gift is approved, that pet simply has no park gift.

**Your pick later (none of these is in the first park)**
- A stall that takes biscuits, selling a 5th and 6th pocket, and pockets that carry finds.
- Sheds that need a key found on that walk.
- Weather shown at the gate (windy day, after rain, picnic day, quiet morning, fair day).
- Small events (a lost toy to carry on, a bench nap).
- Shortcuts kept for good (a side gate after each Best dog, a hole in the hedge).
- Knacks kept for good (Good nose, Deep pocket, Steady paws, Old friend), and a special knack for each friend.
- Two hats to earn: a straw hat and an acorn cap. (The daisy crown is dropped. It was too close to the Flower crown you weave.)
- Sunglasses: the park adds no colours of its own. If you want the park to give sunglasses, it gives two of the seven colours the looks plan already has (blue and pink), and those two then come only from the park. Tortoiseshell is never found: it is François's.
- Three cave gear pieces at level 1 only. Never gear points or moonstones.
- A "Busy lawn" room with things to shoo (sprinkler, kite, lawn robot, beach ball), and a park score board.

**What stays the same.** Saves, the count of 20, the caves, hearts from petting and treats, the sunset, the dedication, the eight pause menu rows (gifts are a Bag tab, Dorje a Book page). Your tibbie's face and colours stay locked; a park hat is a Head accessory like any other.

### For the programmer

Paths are under `assets/tibbies/js/` unless said.

**No second combat engine.** `delve.js` is 5363 lines in one closure with no mode switch. The park has no Field rooms. "Busy lawn" through `TB.delve.start({mode:"park"})` is on the owner's pick list only.

**Run.** New `park.js`: `TB.park.start({party, onExit})`, run object `P` `{seed, area, row, map, pep, biscuits, phase, tries}`. Map: seeded `TB.rng`, 5 rows of 2 or 3 nodes, a way home in row 2 or 3, no game kind twice running on any path, checker re-rolls. Games in `park-rooms.js` share `{enter, update, draw, done}`. Any bump or stumble uses `TB.delve.tune.safe` (`delve.js:77`, 2 s), never varied. Story reads the mode plan's save field (not in code today; name owned by that plan). In Story: `pep` 5, loss cost 0, wide windows always, Best dog and each rival meeting stage pass when `P.tries >= 2`, with the "Good game" line on both branches.

**Barking game.** Driven by its own `dt` clock and drawn bar. It never reads the audio clock. No `audio.beat()`, no `ctx.outputLatency`. The music key `barkgame` is an ordinary background tune (falls back to an existing tune) with no timing role, so there is no "Music on or off" test.

**Staring game, third meeting.** State `sitHint`: Dorje's line "You look tired. So am I." at the start; the "Sit" prompt (the existing sit button, highlighted, plus a key hint) after 20 s in Normal and 0 s in Story. Sitting at any time ends it.

**Rival holder.** `D.guests.dorje` (coat `brindle`, index 11 in `look.COATS`, unused by all 20 in `roster.json`; Norbu and Lhamo are sable with mask). `play.guest`: one actor built in `play.enter`, flagged `guest: true`, pushed to `TB.actors` with `mode:"post"` so `wall.js clear()` (38) keeps strollers off his stone. Never in `play.dogs`, `D.roster`, `D.friends`, `st.pack`.
- Targets: the builder at `play.js:2055` gives every actor that is not a person the kind "dog" and the label "Nuzzle <name>". Add a first test: `a.guest` returns `{kind:"guest", label: "Say hello"}` (later "Sit by Dorje"). In `play.interact` (2040) test `target.kind === "guest"` and call `talkGuest` before the `dog` branch. `talkGuest` offers talk and sit only: no pet, no walk-with, no treat, no `game.fond`, no `game.warm`.
- Guard: the function that adds to the pack is `game.befriend` (`game.js:267`; there is no `game.join`). Add `if (!(D.rosterById || {})[def.id]) return;` beside its `if (st.pack[def.id]) return;`. This protects `TB.packSize` (`core.js:719`), `TB.wallFull` (`look.js:101`), the "Full wall" sticker (`deeds.js:67`) and the act number.
- `game.dogDef` (`game.js:82`) falls through to `D.guests` last. `game.bond` returns null for him: no hearts, no stickers.
- Teach only: `talkGuest`, the Book page (`screens.js:348`), one To do line (`game.js:991`). Not `screens.dedication` (658): that function is not edited.
- Sunset: `play.ending`, `sunsetCast` (639), `sunsetChorus` (690) and their sounds are not edited. Set `play.guest.hidden = true` while the ending scene runs so the approved picture cannot change, and clear it in the valley afterwards. The late bark is one `TB.sfx` with a pan to the east, scheduled about 2 s after `sunsetOver(scene)` (called at `play.js:817`) has put the player back in the valley, only when `st.park.rival.home`.
- Post: tile 63, row 22 (`world.slots` runs 46 down to 33 and 50 up to 63), then 62 for good.

**Gifts (release after the first park).** Kept in `st.park.bag`, not `TB.inv`, so `game.hasWish` (reads `TB.inv.count`) can never see them. Ids `pg_<who>`. Giving calls `game.warm(id, 2)` (as `game.giveTreat` does) and sets `bond.giftDay`. The gift table is data: a pet with no approved row has no gift node and no Bag entry. No gift name reuses an item or a hat id (`ribbon` is a hat id, so no gift is called a ribbon; "cone" is avoided because of The Cone).

**Wearables (only if the owner picks them).** The park owns no look code and no look storage.
- Hats: `straw` and `acorn` are ordinary entries appended to `look.HATS` with `s` and `b` rows in `data.js` `HATS` (72), stored in `markings.hat` (not `flags.wearing`), painted by `paintWorn` for tibbies and `TB.friendHat` (`data.js:356`) for friend kinds. The looks plan owns the Head row: plain hats plus every id in its single owned list, for every kind with WORN `h` anchors. That replaces today's `hatRow()` (`look.js:154`), which cuts friend kinds to the six plain hats, and the online branch (`look.js:153`), which the locked look removes. The park only pushes an id into that owned list through the looks plan's call.
- Sunglasses: the park calls the looks plan's `game.findShades(colour)`, which writes `st.shades`. No `st.park.wear`. No colour is appended to `look.EYES` by the park. If the owner picks park sunglasses, `blue` and `pink` leave the chest and dig pool in that same release; anything already in `st.shades` stays.

**Save.** `st.park` added to `store.fresh` (`core.js:443`), `v` stays 1: `{runs, best, bag:{}, gifts:{}, seen:{}, held:null, told:0, rival:{met:0, wins:0, home:0, warm:0, lastDay:0, tile:63}}`. Fields for picked options (`perks`, `gates`, `hedge`, `pockets`) are added only when that option ships. `shaped()` (`core.js:660`) passes a missing key, so old saves and old exported files load as they are.

**Hold and pay.** `park.hold()` after every place and on page hide writes `held` with the carried-home rule (half the biscuits) in Normal and the full amount in Story, so closing the page is never better than playing on. Add park to `leaving()` (`main.js:188`) and `ui.cardsUp`; pay beside `payHeld` (`play.js:369`). A page hidden mid-game: if it comes back alive, that game restarts from its countdown at no cost and without counting a try; if not, `held` pays once.

**Entrance.** `obj(..., {act:{type:"park"}})` cut late like `farGate()` (`world.js:579`), a `doAct` case (`play.js:1838`), a verb in `labels` (`play.js:2099`), `signs.park`.

**Server.** The park needs no worker change of its own. It relies on the one worker spec in release 0 of the combined plan, which must be exactly: `LIMITS` animals 16, hats 16, necks 16, gear 24, eyes 16; `okLook` (`worker.js:32`) accepting length 5 or 6; the story flag; `eyes: 1` in board replies. Two things ride with it: `server/dev-hall.js:102` builds pretend looks with `% LIMITS.animals`, `% LIMITS.necks`, `% LIMITS.hats`, which must change to real list lengths passed from the client (or a separate SHOWN table), or practice visitors get numbers `net.good` (`net.js:30-33`) throws away; and the comment at `worker.js:13` becomes "LIMITS is at least each list's length". Why it matters here: `heard()` (`net.js:186`) turns any 400 into "away" with a back-off, so a park hat sent before the worker knows it would quiet that player's boards. No park board for now.

**Art and sketch rounds**
1. First park: gate and sign (2), map paper and 5 node icons, Lawn tile set (about 12) and 6 props, 1 park dog for the Lawn's Best dog (a basset, 8 frames, shown beside the real pets and the twenty to prove it looks like none), 2 HUD icons.
2. Gifts: 22 gift icons (the twenty, Gonpo, Hana). Real pets' icons only after each is approved.
3. The Pond: Pond tiles, 1 more park dog (a whippet), 4 picnic props, ducks.
4. Top Field and Dorje: Dorje A (standard sheet in brindle with mask, plus a 2-frame "sits turned away" pose) against B (own sheet with a folded ear, every tibbie frame redrawn), shown beside a brindle player tibbie with a mask and beside François; Top Field tiles; the cushion (the shop already has a cushion icon to start from).
5. Only if picked: stall, shed, key, 2 hats, gear icons.

**Sounds.** Bar tick with a gap of 0.12 s or more, soft attack, no bright hiss. Music keys `park` and `barkgame`, each falling back to an existing tune. One late bark sample for Dorje.

### Build steps

Release 1 of this feature (the Lawn: map, four places, one Best dog, biscuits)
1. `st.park` in `fresh`. Test: old save fixtures and an old exported file load, nothing lost, act number the same.
2. Gate cut. Test: forage and dig lists identical before and after.
3. Map builder. Test: checker over 5,000 seeds, every rule holds.
4. Run shell, map screen, HUD, end card, water bowl, way home. Test: both phone sizes, keys only, touch only.
5. Sniff, Barking game, the Lawn's Best dog. Test: a bot for each, win rates in Normal and Story; wide window after a loss; a Story bot that never wins still gets past the Best dog on its second try and sees "Good game"; the Barking game scores the same with sound muted.
6. Hold and pay. Test: hide the page mid-game and between places; paid once, never more than carried home in Normal, full in Story.
7. Haul bot. Test: biscuits per minute below a cave trip at the same pack size.
Then the owner plays it and picks from the "your pick later" list.

Release 2 (gifts): Bag tab and the 22 approved gifts. Test: one per friend per day; a gift never satisfies a wish; gold heart pays 5; a pet with no approved gift shows nothing.

Release 3 (the Pond): Race, Tug, Picnic, Duck crossing, the Pond's Best dog, plus any picked options. Test: each new game with a bot in both modes; if hats were picked, a tibbie, Kiko and a Labrador-kind player can each wear one and a second browser sees it after release 0 of the worker.

Release 4 (Top Field and Dorje): Staring game, three meetings, `play.guest`, `talkGuest`, hello, warming, late bark, Book page. Tests: after every interaction with him (talk, sit, each meeting, hello, each warming step) `Object.keys(st.pack).length` is unchanged; 20 / 20 in HUD, Book, To do, sticker, `TB.wallFull` with him home; the sunset and the dedication are pixel-identical with him home and not home; the late bark plays once after `sunsetOver`, both when he came home before 20 and after the ending; a Story bot that never wins finishes all three meetings; the Sit prompt shows at 20 s in Normal and at once in Story.

Order with other work: after the clean ping-pong, the modes, Booda and the first music; version numbers come from the combined plan's one table. The worker's release 0 is before all of it.

### What I checked and did not check

Checked in code: `worker.js:14` LIMITS (animals 12, necks 13, hats 8, gear 16, no eyes) and `okLook` length 5 at line 32; `server/dev-hall.js:102` uses `% LIMITS.*` (the file is under `server/`, not `js/`); `net.good` and `heard()` (any failure backs off as "away"); `look.HATS`, `hatRow()`, the online hat branch, `look.of` for friend kinds; `TB.friendHat` and the WORN `h` anchors for all ten friend kinds including the cats; the existing "Flower crown" name and item; `ribbon` as a hat id; `play.interact` and the target builder at `play.js:2055`; `game.befriend` at `game.js:267` (the reviewers' `game.join` does not exist; the guard goes in `befriend`); `TB.packSize`, `TB.wallFull`, the "Full wall" sticker; `screens.dedication` builds its row from `D.roster` and `st.pack` only; `sunsetOver(scene)` is called at `play.js:817` after the dedication; `world.slots`; `wall.js clear()`; `shaped()` passes a missing key; `sunglasses` and `cushion` already exist in `D.items`; `store.fresh`, `leaving()`, `payHeld`, `farGate`, `doAct`, `labels`, `TUNE.safe`; friend kinds from `look.js` KINDS (Braxton English mastiff, Fluff Pekingese, Sam rough collie, Mochi poodle, four cats).

Not checked: whether a gate tile is free of trees, forage and digs; a free courtyard corner tile; how far the wall row reaches east once Booda is added (the empty stone at 61 depends on it); whether the sunset scene draws valley actors at their posts (hence the `hidden` flag, which is safe either way); how long a cave trip takes in minutes (the haul rule needs a measured number); what the postcard draws; the tibbie frame count for sketch B; the mode plan's save field name; the looks plan's exact names for the owned hat list, `game.findShades` and `st.shades` (taken from the review, not in code today); whether each real pet's person likes the proposed gift. Nothing was run.

Reviewer points I kept my own text on: none. One correction to a reviewer's fix: it names `game.join`; the real function is `game.befriend`.

### Questions for the owner (The Big Park and the tibbie who sits apart)

- Is the rival's name Dorje? Recommended: yes (Zopa and Rinzen are also free).
- Rival's look: sketch A (brindle with a dark mask on the normal tibbie sheet, told apart by how and where he sits) or sketch B (his own sheet with a folded ear, every frame redrawn)? Recommended: A, with B only if A looks too much like a brindle player tibbie.
- Where is the gate and when does it open? Recommended: forest east edge, opens at 8 tibbies home, Top Field at 14; meadow west edge if the forest tile is not free.
- May cats come on a park walk as one of the two friends? Recommended: yes.
- Will you check the eight real pets' park gifts with their people (Braxton, Calpurnia, Kiko, Leo, Sprinkles, Fluff, Sam, Mochi), with Booda's chosen after his toy sketch? Recommended: yes; until then those pets have no park gift and the twenty tibbies' gifts ship first.
- At 10 warm days François leaves Dorje a cushion on his stone, so he stays without a collar. Is that right? Recommended: yes.
- Can Dorje be warmed by sitting beside him on a day with no park walk? Recommended: yes, so players who have finished the park can still warm him.
- After you have played the first small park, which extras do you want: stall and pockets, sheds and keys, weather, events, shortcuts, knacks, two hats (straw hat, acorn cap), park sunglasses (blue and pink, then found only in the park), cave gear at level 1, Busy lawn rooms, a park score board? Recommended: decide after playing; start with the stall and the two hats, and leave the score board and Busy lawn for last.
