# Little Lions: online features, tibbie designer, play as anybody

A handover plan. It assumes you (Gemini, or anybody) have the repo and nothing else. Read all of
"Rules" and "How the game is built" before touching code. Update the status table as you go.

## Status

| # | Piece | State |
|---|---|---|
| 0 | This plan | written |
| 1 | Server (`assets/tibbies/server/`) | done and published in the repo; attack test passed again on 2026-12-27 after the coat list grew to 11. Not yet run on Cloudflare itself |
| 2 | Client connection + practice server (`js/net.js`, `server/dev-hall.js`) | done; two pages met on the practice server |
| 3 | Score board and guest book (`js/board.js`) | done |
| 4 | Tibbie designer (`js/look.js`) | done |
| 5 | Play as anybody after winning (`delve.js` echo, `play.js` whoMenu, `screens.js` newGame) | done; every character tried |
| 6 | The Far Meadow (`js/meadow.js`) | done |
| 7 | Tests, a look on phone and desktop, review | done: two reviews, 22 findings, all fixed except one that only the optional domain step can fix |
| 8 | Owner sets up Cloudflare, URL goes in `net.js`, publish | needs the owner |
| 9 | Close-up portraits | done and published: seven kinds of face on their own sheet (`faces`), see `tools/tibbies/art_faces.py` |

Everything above is published (commit `be9cad4` and later). The online parts stay hidden on the live site until `TB.net.URL` in `js/net.js` is given the Worker's address: step 8 is the only thing left.
Check `git status` and `git diff` for what has been done since: trust the code over this table.

## What the owner asked for

1. A score board and a guest book first, then all the rest.
2. A tibbie designer.
3. A shared place where everybody's tibbies can be together.
4. **No approving, filtering, reporting, blocking or watching of messages.**
5. **It must switch itself off if it gets too many requests. The owner must never be charged.**
6. Recent visitors' tibbies nap in the shared place. **François is always napping there.**
7. After beating the game: play as any character in the caves, and start a new game as any type of
   dog (or cat).

What follows from 4: players never send text. The server accepts only numbers that point into fixed
lists: names, phrases, looks. This includes the player's name, which they type freely for their own
save: **the typed name is never sent.** Do not add a free-text field anywhere online. There is no open chat.

**Changed since, at the owner's asking:** the boards show the tibbie's own typed name (12 letters), and in the
guest book people type whatever they want (one line each, 80 characters, `okNote` in the worker). Nothing is
filtered or approved; `board_admin.py unsign <id>` takes a line out. The meadow still has set phrases only.

## Rules

- **Publishing:** do not commit or push unless the owner says so for that change. When they do, commit
  only `assets/tibbies`, `tools/tibbies` and (if changed) `tibbies/index.html`. Other files in the repo
  may be mid-edit by somebody else. Publish with
  `git push origin home-cortex-radio home-cortex-radio:master`; GitHub Pages takes about a minute.
- **The repo is public.** No keys, tokens, account ids or personal details in it.
- **Tone:** cozy and non-violent. Jitters are "shooed", never killed. François is dry and dignified,
  no baby talk. The game is a memorial to him.
- **Pixel art only.** No photographs anywhere.
- **Real pets:** Braxton, Calpurnia, Kiko, Leo, Sprinkles, Fluff, Sam and Mochi belong to real friends.
  Kind and dignified, no jokes at their expense. Sam's spinning is simply what Sam does: affectionate,
  never a punchline, never something to fix, no clinical words. Calpurnia is not a Scottish fold.
- **Pronouns:** he: François, Braxton, Sam, Leo, Sprinkles, Gonpo, Jampa. She: Calpurnia, Mochi, Hana.
  Fluff and Kiko get none (use the name).
- **Player-facing text:** plain and short, no em or en dashes.
- No reward may depend on leaving somebody unbefriended.
- **Do not play in the owner's own save.** They play at `http://localhost:4000`. Test at
  `http://127.0.0.1:4000` (a separate save) and clear what you leave there.
- The game must work exactly as before when offline, when the server is off, and when the player has not
  joined. Nothing is sent before they choose to join.

## How the game is built

- Jekyll page `tibbies/index.html` loads plain ES5 scripts in a fixed order from `assets/tibbies/js/`:
  core, ui, data, data-roster, world, entities, game, play, screens, audio, pingpong, delve, main.
  Everything hangs off `window.TB`. No modules, no build step, no dependencies. Add new scripts to the
  list in `index.html`, before `main`.
- `_config.yml` excludes `tools/` from the site. The server source sits in `assets/tibbies/server/` so that a
  local copy of the game can run the very same file as a practice server. It holds no secrets.
- Text: `tools/tibbies/roster.json` and `script.json`, then `python3 tools/tibbies/build_data.py`.
- Art: `tools/tibbies/art_*.py` writes `assets/tibbies/img/*.png/.json`. Never hand-edit the images.
- There is no Node on the owner's Mac. Syntax check a file with JavaScriptCore:

```bash
osascript -l JavaScript -e 'ObjC.import("Foundation"); function run(a){ var s=$.NSString.stringWithContentsOfFileEncodingError(a[0],4,null).js; try{ new Function(s); return "ok" }catch(e){ return "FAIL "+e+" line "+e.line } }' assets/tibbies/js/play.js
```

- Local site: `bundle exec jekyll serve` on port 4000. `/tibbies/?testsave` gives a rich test save (the
  player's own is put aside), `/tibbies/?restoresave` puts it back; both only on localhost or 127.0.0.1.
- `TB.debug` drives the game without the frame loop: `step(n)`, `key(action)`, `pick(label)`, `ui()`,
  `skip()`, `warp(tx,ty)`, `joinAll()`, `friends()`, `boss()`. Caves: `TB.delve.start({party, onExit})`,
  `TB.delve.run()`, `.goto(floor)`, `.bossNow()`, `.autoPick`, `.autopilot`.

Useful places (line numbers drift, search for the names):

| What | Where |
|---|---|
| Save shape, `store.fresh`, `store.migrate`, `store.reset` | `core.js` |
| Menus `TB.menu`, `TB.confirm`, `TB.say`, `TB.toast`, `TB.button`, `ui.push` modals | `ui.js` |
| Coats `D.coats`, `D.coatIds` (10), `TB.coatImage`, `paintWorn` (collar and crown painted from role colours) | `data.js` |
| Friends `D.friends`, sprite names `TB.friendSpr(id, frame)` | `data.js` |
| `TB.playerMarkings`, `game.dogDef(id)`, `game.cavers()`, `game.bossBeaten`, `game.friendIn` | `game.js` |
| `Dog` (tibbie frames), `Friend`, `Cat` | `entities.js` |
| Player made in `play.enter`; moved in `updatePlayer`; cave party in `chooseTeam`, `enterCave` | `play.js` |
| Pause menu `screens.pause`, title and `newGame`, ending row `screens.dedication` | `screens.js` |
| Player's sprite at ping-pong: `drawPlayer` | `pingpong.js` |
| Run set-up, `makeDog`, `artOf`, `dogFrame`, `drawDog`, `joinPack`, `updateComps`, `POW`, end card | `delve.js` |

Frames: tibbies have the full set (idle, walk, run, sit, sleep, bark, dig, sploot, happy, dance, scared).
Friend dogs have only `sit_0/1, wag_0/1, look, lie_0/1, walk_0/1, walkside_0/1, portrait` (Sam also
`spin_0..3`). Cats have only `walk_0..3, sit_0/1, sleep_0/1, portrait`. Side frames face right.

## Design

### A "look"

One compact description of how somebody appears, used by the designer, boards, meadow and nappers.
An array of small whole numbers, so the server can check it completely:

`[animal, coat, marks, neck, head]`

- `animal`: 0 a designed tibbie, else 1 + index into the fixed list
  `gonpo, braxton, fluff, hana, sam, mochi, kiko, leo, sprinkles, calpurnia`. Never François: there is
  one François in the meadow.
- `coat`: index into `D.coatIds` (gold, red, sable, cream, white, black, blacktan, parti, silver, chocolate).
- `marks`: bits 1 mask, 2 socks, 4 bib, 8 belly.
- `neck`: 0 none, then collars and bandanas in fixed order. `head`: 0 none, then the hats in fixed order.
- `eyes`: an optional sixth number, for what is worn on the eyes. The server takes five numbers or six. The game
  sends it only while sunglasses are worn (`look.EYES`); an older game does not read it and draws none.

Since 2.4.2 the look sent is always the one in the valley (`look.of`), and the name is always the tibbie's own. Once a
game has begun only the neck, the head and the eyes can change, from the valley, the Far Meadow and the boards alike.

Every shared list is **append only**. Reordering changes what old entries say.

### 1. Server

`assets/tibbies/server/worker.js` and `wrangler.jsonc`. One Cloudflare Worker in front of one Durable
Object (class `Hall`, instance name `"main"`, SQLite-backed so it is allowed on the free plan). The Hall
holds the scores, the guest book, the visitors and the live connections. Written without
`import "cloudflare:workers"` (a plain class with `constructor(ctx, env)`) so that the same file also runs
in a browser or JavaScriptCore for testing. Uses only `ctx.storage.get/put/delete/list`, no SQL.

```jsonc
{
  "name": "little-lions",
  "main": "worker.js",
  "compatibility_date": "2026-10-01",
  "workers_dev": true,
  "durable_objects": { "bindings": [{ "name": "HALL", "class_name": "Hall" }] },
  "migrations": [{ "tag": "v1", "new_sqlite_classes": ["Hall"] }],
  "keep_vars": true
}
```

| Call | Body | Answer |
|---|---|---|
| `GET /board` | none | `{ok, floors:[...20], pong:[...20], book:[...60]}` |
| `POST /score` | `{key, name:[n,t], look, floor, pong}` | `{ok, rank, board}`. With `story: 1` no number is kept (and `/give` is refused) |
| `POST /book` | `{key, name, look, note}` | `{ok, board}` one entry each: a new one replaces the old |
| `POST /forget` | `{key}` | removes everything held for that key |
| `GET /meadow` | WebSocket | see below |

- `key`: 32 random hex characters made by the player's browser. Store only its SHA-256. Never store IP
  addresses: only a hash with a salt that changes every day (an IPv6 address counts as its first half).
- `name`: `[n, t]`, indexes into a list of names and a list of titles ("Biscuit", "the Brave").
- Check every field: whole number, in range, body under 1 KB, unknown fields ignored. Floor 0 to 120, pong
  0 to 2000. A score only ever goes up. Scores can be faked by a determined person; that is accepted.
- Allowed origins: `https://jeffmentch.com`, `https://www.jeffmentch.com`, `http://localhost:4000`,
  `http://127.0.0.1:4000`.
- Keep the best 1,500 scores, the newest 1,000 guest book entries and the newest 60 visitors.
- Storage is four values (`day`, `scores`, `book`, `visits`), because the Hall sleeps after some ten quiet
  seconds and every waking reads them again: one row each, not one per player.
- People never seen before: 8 a day from one address, 300 a day in all (`{ok:false, tomorrow:true}`), so that a
  script with a new key each time cannot push the real entries out.
- One address: 40 calls a minute, 2,000 calls and 60,000 meadow messages a day. Refusals (`{slow:true}`) are not
  charged to the shared budget. The Worker reads at most 1 KB of a body and remembers the board for 30 seconds.

**Meadow messages** are JSON arrays. Client to server: `["hi", key, name, look]`, `["m", x, y, dir, state]`,
`["say", phrase]`, `["bark"]`, `["pet", id]` (id 0 is François). Server to client:
`["welcome", myId, players, nappers]`, `["in", player]`, `["out", id]`, `["at", [[id,x,y,dir,state],...]]`,
`["say", id, phrase]`, `["bark", id]`, `["pet", from, to]`, `["full"]`, `["slow"]`, `["resting", untilMs]`. Refusals are said by the Worker over a short-lived socket, because a
browser cannot see why a socket was refused. No "hi" within 10 seconds and the seat is given away.

- At most 24 people, 4 connections per address. Collect moves and send them on every 200 ms.
- Client sends a move at most 5 times a second and only when something changed. Server drops more than 12
  messages a second from one connection and closes it if that goes on.
- Use the hibernation API: `ctx.acceptWebSocket`, `serializeAttachment` for each player's state,
  `webSocketMessage/Close/Error`. Use `setWebSocketAutoResponse` for ping and pong. On waking, rebuild the
  player list from `ctx.getWebSockets()`.
- Leaving (or doing nothing: the game lets go after 4 minutes, the Hall after 5 and a half; a ping does not count) turns a player into a napper where they last stood.

**Switching itself off.** Two layers:

1. The Cloudflare account stays on the **Workers Free** plan, which cannot be billed: past its daily limits
   calls simply fail until 00:00 UTC. This is the real guarantee.
2. The Hall counts its own work per UTC day and closes early: 40,000 calls, 600,000 meadow messages (billed
   20 to 1, so 30,000), 40,000 stored rows. When closed it answers `{ok:false, resting:true, until}`, closes
   the sockets with `["resting", until]`, and the Worker remembers `until` so it stops asking the Hall.
   The count is stored within 10 seconds of a change. A variable `OPEN` set to `0` closes everything by hand.
   What this cannot stop: Cloudflare counts refused calls too, so one stubborn script can still use up a day, and then the shared
   parts rest until midnight UTC. The game itself is never touched and nobody is billed.

The client, told it is resting or getting errors, says so kindly once ("The far meadow is resting. Come
back tomorrow.") and does not call again before `until` (or 5 minutes, doubling, after a plain failure).

### 2. Client connection: `net.js`

- `TB.net.URL = ""`. **While it is empty nothing online shows on the live site**, so the code can be
  published before the server exists. On localhost an empty URL uses the practice server.
- Practice server: `assets/tibbies/server/dev-hall.js`, loaded only when `TB.localTest` and the URL is empty. It
  runs the real `worker.js` in the page with a pretend `ctx`, plus a few pretend visitors who walk about. Tabs of
  the same browser share it (BroadcastChannel). Its storage is `localStorage["tibbies.practice.v2"]`.
- Online identity in `localStorage["tibbies.online.v1"]`: `{on, key, name:[n,t]}`, kept across new games.
- Joining is a choice, on a short card saying what is shared: look, chosen name, best cave floor, ping-pong
  wins and set phrases. "Leave and be forgotten" calls `/forget` and deletes the key.

### 3. Score board and guest book: `board.js`

- Pause menu entry "Other tibbies" with: The Far Meadow, Score board, Guest book, Your visiting name, Leave.
- Score board: two pages (deepest cave floor, ping-pong wins), each row a small picture of the look, the name
  and the number; your own row marked. Fits 188 by 334 (phone upright) and 334 by 188 (phone sideways).
- Guest book: small tibbies, each with a set phrase. "Sign the book" picks a phrase from a list.
- Scores go up by themselves after a cave trip or a ping-pong win, only if joined, only if improved.

### 4. Tibbie designer

- A modal: big preview that turns and wags, rows for coat, mask, socks, bib, belly, neck, head, plus
  "Surprise me" and "Done". Left and right change a row; a tap on either arrow does the same.
- Used at New game (after or instead of the coat list) and from the pause menu ("Your look").
- Stored in `st.coat` and `st.markings` (`collar`, new `neck`, `hat`). `TB.coatImage`'s cache key must
  include every new field, or two dogs will share one picture.
- New neckwear and hats are painted by `paintWorn` in the same way as the collar and crown (they are placed
  from the role colours of each frame, so they follow the head through every pose). Collars in more colours,
  bandanas, a bow, a leaf, a knitted hat. **The flower crown and headphones stay things that are earned.**
  The green collar on fox-red fur is François's own look: fox red stays out of the picker.

### 5. Play as anybody

- `TB.won()`: true once The Cone is shooed (`game.bossBeaten("boss_cone")`) or the sunset has been seen
  (`st.seenEnding`). Remember it in `localStorage["tibbies.won.v1"]`, because a new game wipes the save.
  The test save counts as won.
- **In the caves:** a row "Playing as" at the top of the "Who comes down?" list, opening a list of everybody:
  you, François, all the tibbies, all the friends. Remember the choice in `st.delve.as`.
  - `R.pl = makeDog(def)` with the chosen def, then `R.pl.id = "you"`.
  - The character's own move comes along. **Several moves fling, bury or pose their owner**
    (`o.busy`, `o.x =`, `o.hidden`), which must never happen to the player. So the move belongs to an "echo":
    a companion made with `makeDog(def)`, flagged `echo`, that stands exactly where the player is each frame
    (in `updateComps`, when not busy) and is drawn only while busy. Leave it out of the party count
    (`PARTY_MAX`), `helpersLeft`'s limit, trail spacing, the end card and the pause list.
  - Whoever is being played cannot also be picked as a companion or arrive as a helper. If your own tibbie is
    not the one being played, that is fine: it is a dream.
  - Leo brings Sprinkles (`twin`) as usual. Playing as Sprinkles: give him the move with Leo as the twin.
- **A new game as any animal:** New game asks "A tibbie" or "Somebody else" (only once won). Store
  `st.as = "<friend id>"`; the player names themselves. It is a new animal of that breed, so the friend is
  still met in the valley.
  - One helper, `TB.lookFrame(look, state, dir, t)`, returns `{key, flip, img}` for tibbies, friend dogs and
    cats, and is used by the valley player, ping-pong, the ending row, the boards and the meadow.
  - States a friend or cat has no frames for: dig and sploot use lie or sit; happy and dance use wag (cats:
    sit with a small hop); bark uses the standing frame with a hop.
  - Feet box and speed stay a tibbie's, so no path in the valley becomes impassable.
  - Hide worn items that cannot be drawn on them.

### 6. The Far Meadow: `meadow.js`

- A scene (`enter`, `exit`, `update(dt)`, `draw(ctx)`, set with `TB.setScene`), one map of about 30 by 20
  tiles built from existing art: grass, flowers, a pond, trees, a stupa, prayer flags, a prayer wheel.
- **François naps on a red cushion under the blossom tree, always**, even with nobody else there and even if
  the server is resting. Say hello and he shows a heart, or opens one eye and says something dry. He never
  gets up. No line may say or hint that he is gone; the game never does.
- Recent visitors (up to 12) nap around him with their names; petting one shows a heart.
- Live players: walk (arrows, stick, tap), run, bark, sit, dance, nap, say a set phrase (a list of about 24).
  Names float above, phrases in bubbles. Other players glide between updates (about 200 ms behind).
- Buttons on touch: the bark and sit buttons the valley uses, "Say", and a way out. Hidden tab: disconnect.
- Everything still works with the connection down: François, the nappers last seen, and you.

### 7. Checks before calling it done

1. All scripts pass the syntax check. The whole old game still plays: intro, a quest, ping-pong, a cave trip
   to the end card, the ending, saving and loading an **old save** made before these changes.
2. Server logic, run in JavaScriptCore with a pretend `ctx`: every bad field refused (strings, floats,
   negatives, NaN, huge, missing, extra); a score never goes down; one guest book entry each; `/forget`
   really removes all; the 25th person gets `full`; flooding is cut off; **each daily budget closes it, and
   it opens again after midnight UTC**; waking from hibernation keeps players.
3. The lengths of the client's lists equal the limits in the server.
4. With `TB.net.URL = ""` on a host that is not localhost: no online entry in any menu and no network calls.
5. Before joining: no network calls. After "resting": no calls until the time given.
6. Two tabs see each other walk, sit, bark, speak and leave a napper behind.
7. Play as every character for some floors: nobody is flung about, the move fires, no missing sprites.
8. New game as each breed: walk, sit, dig, bark, cave trip, ping-pong, postcard, ending.
9. Look at every new screen at 375 by 812, 844 by 390 and 1280 by 720. No cut text.

### 8. What the owner has to do (nobody else can)

1. Sign in at dash.cloudflare.com with the account that already holds jeffmentch.com's DNS. Check under
   Workers & Pages that the plan is **Free**, and do not add Workers Paid. If the account is already on
   Workers Paid, stop: overage could then be billed, and only layer 2 above protects from it.
2. Workers & Pages, Create, import the GitHub repository `jsmentch/jsmentch.github.io`, branch `master`, root
   directory `assets/tibbies/server`, deploy command `npx wrangler deploy`. Limit builds to that folder.
3. Copy the address it gives (`https://little-lions.<name>.workers.dev`), put it in `TB.net.URL`, publish.
4. Check `<address>/board` answers `{"ok":true,...}`, then join from the live game on two devices.

Optional, if somebody ever does pester it: give the Worker an address on the owner's own domain instead (Settings,
Domains, for example `lions.jeffmentch.com`), turn `workers_dev` off, and add one rate limiting rule for that name
under Security. Calls blocked there never reach the Worker. Check first that the rule is free on the plan.

To fix or remove one entry: set a secret called `ADMIN` (16 letters or more) under the Worker's Settings,
Variables and Secrets, then run `python3 tools/tibbies/board_admin.py list` (also `remove`, `rename`, `bar`, `unbar`).
Without that secret the door answers "no such page" to everybody.

To switch it off at any time: add a variable `OPEN` with the value `0` in the Worker's settings, or empty `TB.net.URL` and publish.

Reference: Cloudflare's pages for Durable Objects pricing, limits and "Use WebSockets", and Workers Builds
configuration, all under developers.cloudflare.com. The free limits used here (100,000 calls and 100,000
stored rows a day, meadow messages billed 20 to 1) were read there on 2026-12-27; check them again.
