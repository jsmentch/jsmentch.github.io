# Plan: cave gear you choose, chests worth opening, and a harder dream

Status: built 2026-12-28 (v1.20). Where a number here differs from the code, the code is right: gear is in `D.gear` and `D.gearCost` (data.js), chests in `CHEST` and depth in `TUNE.loop` (delve.js). The trader's prices came out much lower than below (80, 200, 500, 1200, 3000 biscuits, and 0, 1, 3, 8, 20 moonstones), because biscuits are scarcer. The clicks on deep floors were the sharp hiss at the start of the pop, coin and hurt sounds, heard about once a second (audio.js, FX.pop).

Changed after the owner played it (2026-12-28): a chest draws its three cards from about a dozen finds (`FINDS`), sometimes two pieces of gear; one heart comes back after every floor; three cheeses (20, 45, 90 seconds) and no biscuits with them; boosts still add up, but never past two minutes; a 15th piece, the picnic basket, makes boosts last longer; somebody from home joins after every tenth floor (it was 15, 20, then every fifth).

Then (same day): deep floors were long and harmless (floors past 36 took a circling player 150 seconds each, with a bump every third floor). Past the bottom every small Jitter now keeps up a pace that rises with the floor (`TUNE.loop.pace`), and toughness climbs more gently (`loopUp`). Speed is what decides it: past floor 36, 1.3 bumps a floor with a level 10 red collar on, 6 without. Owner's asks: the caves are too easy (floor 42 on a first try, no
gear), bosses fall too fast, biscuits are far too easy to come by, permanent upgrades should be rarer and
more wanted, and cave gear should be a loadout you choose and level up almost without end.

## What was measured (bots, new save, no gear, greedy card picks)

| | Good dodger | Clumsy player |
|---|---|---|
| Floor reached | 45 (the stop) in 2 of 4, else 36 and 41 | 4 to 15 |
| Same, with every charm full | 45 in 4 of 4 | 27 to 45 |
| Boss fights | 8 to 56 s (floor 25: 8 s) | |
| Bumps per floor | 1 to 2 | 2 to 3 |
| Hearts back per floor | 2 (1 chest, 1 rest) | |
| Biscuits banked | 530 by floor 20, 2,900 by floor 45 | |
| Charm levels picked up in one run | 20 of the 40 there are | |

Valley income: the wall pays about 12 a minute with a full pack while the page is closed, 4 hours at most:
up to about 2,900 per absence. Digging: 27 spots a day at 2 to 6 each. Dearest item: 40. Best gear: 400.

Why it is easy: (1) every charm owned is on at once, and they rain down; (2) hearts come back as fast as
they are lost; (3) boss bars do not keep up with a growing pack; (4) past floor 20 toughness grows in a
straight line while the pack gains a dog every five floors.

## 1. Loadout: four slots, one piece each

Bag > Cave gear shows your tibbie with four slots round the picture. Tap a slot, pick a piece.

| Slot | Pieces (pick one) |
|---|---|
| Charm | Bell, Lion, Moon, Sun, Snow |
| Collar | Red, Blue, Gold |
| Carried | Tennis ball, Squeaky toy, Butter lamp |
| Worn | Wool coat, Khata, Bean pouch |

The 14 pieces already exist: 8 charms (all on at once today) and 6 gear (already one per slot). Nothing new
to learn, only a choice to make. A new piece goes on by itself only when its slot is empty.
Drawing the pieces on the sprite itself is new art: sketches go to the owner first.

## 2. Levels without a top

- Every piece has a level, from 1 up. No top level.
- Five of the same make one of the next level. It happens by itself, with a fanfare (no crafting screen).
  Stored as points: Good 1, Great 5, Super 25, Golden 125. Level L needs 5^(L-1) points.
- The card shows "Level 3, 2 of 5" and a bar.
- Each level adds the same plain amount, so each level costs five times the last for the same gain.

Starting numbers (level 1, then per level). To be tuned with the bots.

| Piece | Level 1 | Each level after |
|---|---|---|
| Bell charm | bark reaches 4% further | +4% |
| Lion charm | half a heart more | +half a heart |
| Moon charm | 5% more courage | +5% |
| Sun charm | shoo 4% harder | +4% |
| Snow charm | Jitters 3% slower | +3% (stops at 30%) |
| Red collar | 2% quicker paws | +2% (stops at 30%) |
| Blue collar | pick up from 10% further | +10% |
| Gold collar | 8% more biscuits | +8% |
| Tennis ball | hits 1 Jitter | bounces to 1 more |
| Squeaky toy | every 10 s, freezes 1 s | +0.3 s frozen (stops at 4 s) |
| Butter lamp | small circle of light | 6% wider, fades them faster |
| Wool coat | 1 bump free every 5 floors | 1 more |
| Khata | once a dream, back up with 1 heart | +half a heart |
| Bean pouch | a bean per 60 shooed | 4 fewer (stops at 20) |

## 3. Chests: pick one of three

Every quiet floor still has a chest. It opens to three cards (the same cards as a level-up):

1. Hearts: 1, 2 or 3 back (odds 50 / 35 / 15).
2. Biscuits: 10 to 100, mostly low. A boss chest doubles it.
3. Treasure: a piece of gear in its rarity colour, in every boss chest and 1 plain chest in 3.
   Otherwise a blanket (takes the next bump).

Nothing is free any more: the heart and the biscuits every chest gave today become choices.
Half the gear offered is a piece you have on, so a build grows. Rarity by depth (plain chest; a boss chest
is one step better):

| Floors | Good | Great | Super | Golden |
|---|---|---|---|---|
| 1 to 10 | 90 | 10 | | |
| 11 to 20 | 70 | 25 | 5 | |
| 21 to 30 | 50 | 35 | 13 | 2 |
| 31 to 40 | 35 | 38 | 22 | 5 |
| 41 on | 25 | 35 | 30 | 10 |

Quest things (dark glasses, the star, moonstones from bosses) still come on top, as now.
Aim: level 2 on what you wear in an evening, level 3 in a week, level 4 and up a long road.

## 4. The trader

Sells all 14 at level 1 and raises a piece you own. You pay for the points you are missing.
Starting prices: 200 biscuits a point (level 1: 200, to 2: 800, to 3: 4,000, to 4: 20,000, to 5: 100,000),
plus moonstones for each level (2, 5, 12, 30), so power cannot be bought with valley biscuits alone.
Today: 50, 150, 400.

## 5. Biscuits

| Source | Now | Planned |
|---|---|---|
| Jitters dropping one | 9 in 100 | 3 in 100 |
| Chest | 4 + floor, always | only the Biscuits card |
| A run to floor 20 | about 530 | about 150 to 200 |
| The wall while away | about 12 a minute, 4 hours | about 3 a minute, 2 hours |
| Digging | 2 to 6 a spot | 1 to 3 a spot |

Valley prices and quest rewards stay. Saves keep the biscuits they have.

## 6. Harder, where it was too easy

- Bosses: bigger bars from floor 25 on, growing each visit, and no boss can lose more than a set share of
  its bar each second. Aim: 45 to 90 s a fight, never under 35.
- Past floor 20: toughness compounds per floor (about 7%) so it outruns a pack that gains a dog every five.
- Hearts: only the rest between floors is free (1 heart). The chest heart is a choice.
- Floors 1 to 20 stay about as they are for a clumsy player, who can now take up to 3 hearts from a chest.
- Recovery after a bump stays 2 s on every floor.

Targets (bots): no gear, good dodger ends near floor 20 to 25; clumsy near 8 to 12 (no worse than now).
All four at level 3: about 30. Level 5: about 40. Each five floors past 20 asks about one more level.

## 7. Saves made before this

- Charm levels 1 to 5 become levels 1, 2, 2, 3, 3. Gear makes 1 to 3 become levels 1 to 3.
- The best piece of each slot is put on. One notice says what changed.
- The score board's record of what a pack carried gains charm and collar and their levels (worker change).

## 8. Sound clicks (found by reading the code; to be proved by measuring before and after)

- Other window: the sound engine is frozen and woken in the middle of a sound, a hard cut. Music is booked
  only 0.12 s ahead on a timer that browsers slow to once a second in the background. Fix: a 30 ms fade
  round the freeze, and book further ahead when the timer runs slow.
- Busy floors: up to 22 sounds at once can add up past full volume before the compressor reacts (5 ms).
  Fix: a limiter at the very end, a loudness budget for pops, softer starts.
- Proof: render 22 sounds at once offline and check the peak stays under full volume.

## Order of work

1. Sound clicks (small, stands alone).
2. Harder dream: bosses, deep floors, hearts. Tune with bots.
3. Gear data, old saves, the loadout screen.
4. Chest cards.
5. Biscuits and trader prices.
6. Balance every piece at levels 1, 3 and 5 with the bots; tests; score board field.

## Version 2.0: what the full audit changed (2026-12-28)

- Helpers (Kevin's fetch, Mochi's visit) bring back one heart a floor between them. Fetch pays no biscuits.
- A shield bubble (Norbu, Jampa) is never back sooner than half its first rest. Every block gives the same 2 s.
- Big dreams tire from floor 5. A dream cut off by closing the page is paid out on the next visit.
- A second tab cannot save over a newer valley: the older one stops and says so.
- Scores carry on into a new game. The Worker has to be live before, or with, the game files.
- Bots, good dodger: no gear ends near floor 24; level 4 gear near 28; the two shield dogs 33 to 43.

## Version 2.2.0 (2026-12-28)

- The order the player picks (valley, cave door, or the pause menu below) is the order they walk in below. By size only if none was ever picked.
- A dream that starts on floor 11 or 16 begins with the helper who would have come after floor 10.
- Up to three blankets (`BLANKETS`); a chest offers another less often the more are held.
- Floor 20: the jar gives its treat, then stairs open. No menu until the stairs are stepped on.
- "The pack: follows you / stays close" (`st.delve.close`). Close: bodies sit on the player, faint, while there are Jitters. Bots: fewer bumps, slower floors, about the same depth.
- The cats have a view from in front (`<id>_walkdown_0/1`, drawn in `behind/front.py`; the owner picked B for all four).
- Dogs at home settle only where there is room (`TB.roomAt`, `TB.roomNear`): no two asleep on one spot.

Next, as a version of its own: be anyone in the valley (friends and cats too), unlocked by beating the game. The start stays a tibbie.
Today that is only for a new game (`st.as`, picked under New game once won) and for one dream (`st.delve.as`); what is missing is changing in the middle of a game, and dressing them up.

## Version 2.2.1 (2026-12-28)

- Fixed: cats stand a moment before they sit, as the dogs do (valley and caves).
- Fixed: leaving right after starting a new game no longer brings François's welcome up on the title screen.

## Version 2.3.0 (2026-12-28)

- **Saved games.** A new game no longer wipes the old one. The game being played is still under `tibbies.save.v1`; the
  others wait in `tibbies.saves.v1` (core.js: `store.games`, `keep`, `swap`, `letGo`), six in all. The title screen has
  "Saved games" once there are two. Scores count one player, whichever game is on.
- **Your look online** (`st.online`, look.js `look.change`, `look.shown`): from the Far Meadow's menu and the score board's
  "Your look". A tibbie, a frenchie or any of the ten friends, in any coat. The valley does not change. A friend's look is
  `[animal, coat, 1, 0, 0]`, or marks 0 for their own colours. The server takes 12 kinds and a `["look", look]` message.
- **Coats for the friends**: `FUR` and `TB.friendImage` in data.js, a plain swap of colours.
- **Collars and kerchiefs on the close-ups** go round the neck (`WRAP` in data.js; the owner picked B). The small sprites and
  François's own collar are as they were.
- **Worn in the valley** (`TB.dressFriends`, data.js): Calpurnia purple, Sam green, Hana red, Gonpo his own red. Braxton, Mochi
  and the other cats wear nothing there (the owner's rule); players may dress any of them. Five tibbies have something on:
  Tashi, Tsampa, Pickle, Pema, Brenda (roster.json).
- **A new game as anybody** once the valley's story is finished (`look.design` with `any`); any tibbie before that.
- **Braxton's sticks** (sticks.js): he fetches them from the meadow or the forest, in three sizes, and piles them by the
  cave (`st.sticks`, 14 at most).
- **A stick to bring home together** (2.3.2, `sticks.find`): with Braxton walking beside you, once in a long while (2.5 to 7
  minutes of walking, once a day at most) he finds one and asks for help. Walk him to the pile: thanks, and one whole heart.
- **Hearts for the friends, gold hearts, stickers** (deeds.js): one hello a day counts. Five hearts make a gold heart, and
  that companion starts a dream with their move at level 2. In simulated runs that is worth 1 to 3 floors. Twelve stickers in the Pack Book.
- **Send feedback** (Settings): `POST /letter`, 300 letters at most, no name or key kept with it. Six a day from one place, 60 a
  day in all, the last 150 kept. Read with `board_admin.py letters`, throw away with `bin <number>`.
- **Days out** (`game.dayOut`): by day about one tibbie in five goes back for up to three hours to where you met, or to a
  favorite place (`FOND`). It goes by the day and hour, so nothing is saved. All home by evening; packs under five stay together.
- **Walks along the wall** (wall.js): friends at home stroll along the lookouts' wall now and then. Fluff and Mochi go most,
  the cats sometimes, the others once in a while (`KEEN`); three at once at most. They give up a seat when its lookout comes back.
- **Saved games** are always on the first screen. A game can be exported to a file and uploaded anywhere (`store.toFile`,
  `store.fromFile`: checked before it is used, never written over another game, and with nothing of the boards in it), or deleted.
- **What opens after beating the game** is said once in each game (`tellWon` in play.js, `st.flags.wonTold`), older saves included.
- Saves made by 2.2.1 were opened in 2.3.0 and compared before release: nothing lost. Everything new in a save is optional.
- **Finds move** (`world.scatter`): what lies about in the valley is somewhere else each day, and differs between saves
  (`st.flags.finds`). Berry bushes stay. Dig spots already moved daily, and the caves are dealt afresh each run.