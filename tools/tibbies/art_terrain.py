"""Little Lions: the `terrain` sheet (16x16 ground tiles, fringes, banks).

Run:  python3 tools/tibbies/art_terrain.py
Writes assets/tibbies/img/terrain.png + .json and previews in the scratchpad.

Ground tiles are most of the screen, so everything here is deliberately calm:
a flat base colour, a little soft mottling one small step away from it, and a
few chunky marks. Every base tile wraps (all drawing goes through `P`, which
wraps coordinates), so tiles are seamless by construction. Variants of one
terrain keep their marks inside the tile (or share their joints, for stone,
cobble and wood), so they can be mixed at random.

How the overlays are meant to be used (see `map_scene` below, a small
autotiler that the previews use; the game's is world.renderGround):
  <set>_n/_e/_s/_w   on a tile whose neighbour on that side is <set>'s terrain
  <set>_ne/.../_sw   on a tile where only the diagonal neighbour is that terrain
  <set>_in_ne/.../_in_sw   inside corner: BOTH neighbours at that corner are the
                     terrain. Drawn after the two side overlays; it rounds the
                     corner and tidies the lips. (The game uses these on water
                     tiles only.)
  sets: grassf, snowf, pinef, sandf (the ground running over lower ground),
        dirtf (a path spilling onto cobbles or flagstones),
        bank (earth bank, on a water tile next to land that is not sand or ice;
              the land's own fringe is drawn over it),
        surf (on a water tile next to sand, under the sand fringe),
        shoalf (shallow water, on a DEEP water tile next to a shallow one)

Tiles the game picks by rule rather than at random:
  grass_0..7         0..1 quiet, 2..3 sparse, 4..7 busy; busy ones in drifts
  grassb_<k>_<i><j>  big patch k, two tiles by two (i = column, j = row)
  water_<f>, water_deep_<f>   four frames; each tile runs at its own phase
  wood_0..3          0 no butt joint, 1..3 a joint in the 1st, 2nd, 3rd board
  deck_n/e/s/w       the deck's own edge, on the deck tile at that side
  stone_0..3, stone_edge_0..1 (border course), stone_worn_0..1 (the lane)
  cliff_<c>_<r>      the rock face: c = x % 6, r = 2 - tiles above the foot
  cliff_lip_g<v> / cliff_lip_s<v>   16x20 overlay for the tile ABOVE a cliff
                     (turf / snow), v = x % 3; its last 4 rows lie on the rock
  cliff_foot_g/p/s<v>   overlay for the lowest cliff tile, by the ground below
                     (grass / pine floor / snow)
  cliff_end_w/e      dark edge at the outer end of a cliff
"""
import os
import random
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from px import *  # noqa: E402,F403

sh = Sheet("terrain")
PREV = PREVIEW_DIR
T = TILE


# ---------------------------------------------------------------------------
# helpers
# ---------------------------------------------------------------------------
def mix(a, b, t):
    """Blend two hex colours; t=0 gives a, t=1 gives b."""
    ra, rb = rgba(a), rgba(b)
    return "#%02x%02x%02x" % tuple(int(round(ra[i] + (rb[i] - ra[i]) * t)) for i in range(3))


def P(img, pts, color):
    """Put pixels with wrap-around so the tile stays seamless."""
    c = rgba(color)
    for x, y in pts:
        img.putpixel((x % T, y % T), c)


def hline(img, x, y, n, color):
    P(img, [(x + i, y) for i in range(n)], color)


def vline(img, x, y, n, color):
    P(img, [(x, y + i) for i in range(n)], color)


def blob(img, x, y, rows, color):
    """rows: list of (dx, length) per row, starting at y."""
    for j, (dx, n) in enumerate(rows):
        hline(img, x + dx, y + j, n, color)


def txt(img, x, y, text, pal):
    """Stamp a small text pattern with wrap. '.' is skipped."""
    for j, row in enumerate(text.split("/")):
        for i, ch in enumerate(row):
            if ch != ".":
                P(img, [(x + i, y + j)], pal[ch])


# ---------------------------------------------------------------------------
# GRASS
# ---------------------------------------------------------------------------
G = C["g2"]
G_SOFT = mix(C["g2"], C["g1"], 0.20)   # soft mottling, barely darker
G_DARK = mix(C["g2"], C["g1"], 0.50)   # blade shadow
G_LITE = mix(C["g2"], C["g3"], 0.50)   # blade tip
G_SUN = mix(C["g2"], C["g3"], 0.18)    # soft lighter mottling


def tuft(img, x, y):
    """A little two-blade tuft: light tips, darker base."""
    P(img, [(x, y), (x + 2, y - 1)], G_LITE)
    P(img, [(x, y + 1), (x + 1, y + 1), (x + 2, y)], G_DARK)


def blade(img, x, y):
    P(img, [(x, y)], G_LITE)
    P(img, [(x, y + 1)], G_DARK)


GRASS_MOTTLE = [
    # (dark blobs, sunny blobs); nothing crosses the tile edge, so variants mix freely
    ([(1, 2, [(1, 3), (0, 5), (1, 3)]), (9, 9, [(0, 4), (-1, 6), (0, 3)])],
     [(10, 1, [(0, 3), (1, 3)]), (2, 11, [(0, 4), (1, 2)])]),
    ([(8, 2, [(0, 4), (-1, 6), (1, 3)]), (2, 10, [(1, 3), (0, 5)])],
     [(2, 4, [(0, 3), (0, 4)]), (10, 12, [(0, 4), (1, 2)])]),
    ([(3, 5, [(0, 5), (1, 5), (2, 3)]), (10, 12, [(0, 4), (0, 3)])],
     [(10, 3, [(0, 4), (1, 2)]), (2, 12, [(0, 3)])]),
    ([(2, 1, [(0, 4), (1, 4)]), (8, 7, [(1, 3), (0, 5), (0, 4)])],
     [(11, 2, [(0, 3), (-1, 4)]), (2, 8, [(0, 3), (1, 3)])]),
]


def grass_rich(variant):
    """The four busy tiles: two soft dark patches, two sunny ones, a few blades."""
    img = blank(T, T, G)
    dark, sun = GRASS_MOTTLE[variant]
    for x, y, rows in dark:
        blob(img, x, y, rows, G_SOFT)
    for x, y, rows in sun:
        blob(img, x, y, rows, G_SUN)
    if variant == 0:
        blade(img, 7, 5)
        blade(img, 13, 5)
        blade(img, 5, 13)
    elif variant == 1:
        tuft(img, 4, 7)
        blade(img, 13, 8)
        blade(img, 7, 13)
    elif variant == 2:
        tuft(img, 10, 8)
        blade(img, 3, 3)
        blade(img, 6, 11)
    else:
        tuft(img, 3, 12)
        tuft(img, 11, 5)
        blade(img, 6, 5)
        blade(img, 13, 12)
    return img


def grass(variant):
    """Eight tiles, from quiet to busy. If every tile carried the same number of marks in the same places the
    lawn would show a 16 px lattice, so most of the lawn is nearly plain (0..3) and the busy tiles (4..7) are
    laid in drifts by the game.
      0, 1  quiet: one blade, or one faint patch
      2, 3  sparse: one patch and a blade or a tuft
      4..7  rich: the full mottling"""
    if variant >= 4:
        return grass_rich(variant - 4)
    img = blank(T, T, G)
    if variant == 0:
        blade(img, 11, 6)
    elif variant == 1:
        blob(img, 3, 8, [(1, 3), (0, 5), (1, 3)], G_SOFT)
    elif variant == 2:
        blob(img, 8, 3, [(0, 4), (-1, 6), (1, 2)], G_SUN)
        blade(img, 4, 11)
    else:
        blob(img, 8, 9, [(0, 4), (-1, 6), (0, 3)], G_SOFT)
        tuft(img, 3, 4)
    return img


GRASS_N = 8
for i in range(GRASS_N):
    sh.add_img("grass_%d" % i, grass(i))


# Big patches, two tiles by two: a drift of longer grass, a sunny patch, a clump of tufts. They are larger than
# a tile and the game lays them on a staggered grid, which is what really hides the tile lattice.
def ragged_ellipse(img, cx, cy, rx, ry, color, seed):
    rnd = random.Random(seed)
    for y in range(int(cy - ry), int(cy + ry) + 1):
        k = (y - cy) / float(ry)
        if abs(k) > 1:
            continue
        half = rx * (1 - k * k) ** 0.5
        x0 = int(round(cx - half)) + rnd.choice([-1, 0, 0, 1])
        x1 = int(round(cx + half)) + rnd.choice([-1, 0, 0, 1])
        for x in range(x0, x1 + 1):
            if 0 <= x < img.width and 0 <= y < img.height:
                img.putpixel((x, y), rgba(color))


def grass_big(kind):
    img = blank(2 * T, 2 * T, G)

    def bl(x, y):
        img.putpixel((x, y), rgba(G_LITE))
        img.putpixel((x, y + 1), rgba(G_DARK))

    def tf(x, y):
        for (px_, py_) in ((x, y), (x + 2, y - 1)):
            img.putpixel((px_, py_), rgba(G_LITE))
        for (px_, py_) in ((x, y + 1), (x + 1, y + 1), (x + 2, y)):
            img.putpixel((px_, py_), rgba(G_DARK))

    if kind == 0:      # a drift of longer, darker grass
        ragged_ellipse(img, 15, 15, 11, 6, G_SOFT, 3)
        ragged_ellipse(img, 22, 20, 6, 3, G_SOFT, 4)
        ragged_ellipse(img, 7, 8, 4, 2, G_SUN, 5)
        tf(9, 14)
        tf(19, 17)
        bl(14, 11)
        bl(24, 21)
        bl(5, 24)
    elif kind == 1:    # a sunny patch
        ragged_ellipse(img, 16, 14, 10, 5, G_SUN, 6)
        ragged_ellipse(img, 9, 19, 5, 3, G_SUN, 7)
        ragged_ellipse(img, 24, 24, 4, 2, G_SOFT, 8)
        bl(12, 12)
        bl(21, 15)
        tf(25, 6)
    else:              # a clump of tufts close together, plain grass round it
        ragged_ellipse(img, 14, 17, 7, 4, G_SOFT, 9)
        tf(9, 16)
        tf(14, 13)
        tf(15, 19)
        tf(20, 16)
        bl(12, 20)
        bl(26, 8)
    return img


GRASS_BIG_N = 3
for _k in range(GRASS_BIG_N):
    _big = grass_big(_k)
    for _j in range(2):
        for _i in range(2):
            sh.add_img("grassb_%d_%d%d" % (_k, _i, _j), _big.crop((_i * T, _j * T, _i * T + T, _j * T + T)))


# ---------------------------------------------------------------------------
# MEADOW: grass with tiny wildflowers
# ---------------------------------------------------------------------------
def flower(img, x, y, petal, centre=None):
    """Plus-shaped 3px flower with a stem shadow below."""
    P(img, [(x, y - 1), (x - 1, y), (x + 1, y), (x, y + 1)], petal)
    P(img, [(x, y)], centre or petal)
    P(img, [(x, y + 2)], G_DARK)


def bud(img, x, y, petal):
    P(img, [(x, y)], petal)
    P(img, [(x, y + 1)], G_DARK)


def meadow(variant):
    img = grass(0)
    if variant == 0:      # white daisies
        flower(img, 4, 4, C["cream"], C["y2"])
        bud(img, 11, 9, C["cream"])
        bud(img, 6, 12, C["cream"])
    elif variant == 1:    # yellow buttercups
        flower(img, 11, 5, C["y3"], C["y1"])
        bud(img, 3, 9, C["y3"])
        bud(img, 8, 13, C["y3"])
    else:                 # pink and blue
        flower(img, 5, 10, C["k2"], C["y3"])
        bud(img, 12, 4, C["b3"])
        bud(img, 10, 13, C["b3"])
        bud(img, 2, 3, C["k2"])
    return img


for i in range(3):
    sh.add_img("meadow_%d" % i, meadow(i))


# ---------------------------------------------------------------------------
# DIRT PATH
# ---------------------------------------------------------------------------
D = mix(C["d2"], C["d3"], 0.62)
D_SOFT = mix(D, C["d2"], 0.45)
D_DARK = mix(C["d2"], C["d1"], 0.25)
D_LITE = mix(D, C["d4"], 0.40)


def dirt(variant):
    img = blank(T, T, D)
    if variant == 0:
        blob(img, 2, 3, [(0, 4), (-1, 6), (1, 3)], D_SOFT)
        blob(img, 10, 10, [(0, 3), (-1, 5), (0, 4)], D_SOFT)
        blob(img, 9, 2, [(0, 3), (-1, 5)], D_LITE)
        blob(img, 3, 11, [(0, 3), (0, 4)], D_LITE)
        # two small pebbles
        P(img, [(12, 6), (13, 6)], D_DARK)
        P(img, [(12, 5), (13, 5)], D_LITE)
        P(img, [(6, 14)], D_DARK)
        P(img, [(6, 13)], D_LITE)
    elif variant == 1:
        blob(img, 8, 2, [(1, 3), (0, 5), (0, 4)], D_SOFT)
        blob(img, 2, 9, [(0, 4), (0, 6), (2, 3)], D_SOFT)
        blob(img, 2, 3, [(0, 4), (1, 4)], D_LITE)
        blob(img, 10, 11, [(0, 4), (0, 3)], D_LITE)
        P(img, [(5, 7), (6, 7)], D_DARK)
        P(img, [(5, 6), (6, 6)], D_LITE)
        P(img, [(13, 8)], D_DARK)
        P(img, [(13, 7)], D_LITE)
    else:
        # the quiet one: trodden smooth, one soft patch and a single pebble
        blob(img, 4, 6, [(1, 4), (0, 7), (1, 5)], D_SOFT)
        blob(img, 10, 12, [(0, 3), (-1, 4)], D_LITE)
        P(img, [(11, 4)], D_DARK)
        P(img, [(11, 3)], D_LITE)
    return img


sh.add_img("dirt_0", dirt(0))
sh.add_img("dirt_1", dirt(1))
sh.add_img("dirt_2", dirt(2))


# ---------------------------------------------------------------------------
# FLAGSTONES (monastery courtyard)
# ---------------------------------------------------------------------------
S_FACE = C["s4"]
S_ALT = mix(C["s4"], C["s3"], 0.22)
S_GROUT = mix(C["s4"], C["s3"], 0.85)
S_HI = mix(C["s4"], C["s5"], 0.70)
S_LOW = mix(C["s4"], C["s3"], 0.45)


def slab(img, x0, y0, x1, y1, face=S_FACE, round_corners="", hi=S_HI, grout=S_GROUT, hi_left=False):
    """Stone slab x0..x1, y0..y1 inclusive (may run past 15: it wraps)."""
    for y in range(y0, y1 + 1):
        hline(img, x0, y, x1 - x0 + 1, face)
    if hi:
        hline(img, x0, y0, x1 - x0 + 1, hi)      # lit top edge
        if hi_left:
            vline(img, x0, y0, y1 - y0 + 1, hi)
    corners = {"a": (x0, y0), "b": (x1, y0), "c": (x0, y1), "d": (x1, y1)}
    for k in round_corners:
        P(img, [corners[k]], grout)


def stone(variant):
    """Two courses per tile (rows 0-7 and 9-14, joints on rows 8 and 15), so
    any stone tile sits next to any other; the upright joints differ."""
    img = blank(T, T, S_GROUT)
    if variant in (0, 2):
        slab(img, 0, 0, 8, 7, round_corners="d")
        slab(img, 10, 0, 14, 7, face=S_ALT, hi=S_FACE)
        slab(img, 3, 9, 10, 14, round_corners="a")
        slab(img, 12, 9, 17, 14)
        P(img, [(6, 5), (7, 5), (7, 4)], S_LOW)         # a worn chip
        P(img, [(14, 12), (15, 12)], S_LOW)
    else:
        slab(img, 13, 0, 21, 7, round_corners="c")
        slab(img, 7, 0, 11, 7)
        slab(img, 5, 9, 13, 14, face=S_ALT, hi=S_FACE, round_corners="b")
        slab(img, 15, 9, 19, 14)
        P(img, [(1, 3), (2, 3)], S_LOW)
        P(img, [(9, 5)], S_LOW)
    if variant == 2:
        # a hairline crack across the big slab and moss in the joints
        crack = mix(C["s4"], C["s2"], 0.55)
        P(img, [(2, 1), (3, 2), (3, 3), (4, 4), (5, 4)], crack)
        moss = mix(C["g1"], C["s2"], 0.30)
        moss_l = mix(C["g2"], C["s3"], 0.30)
        P(img, [(9, 6), (9, 7), (9, 8), (10, 8), (8, 8)], moss)
        P(img, [(9, 7)], moss_l)
        P(img, [(2, 14), (2, 15), (1, 15), (3, 15)], moss)
        P(img, [(2, 15)], moss_l)
        P(img, [(14, 8), (15, 8), (15, 7)], moss)
    return img


def stone_tall():
    """Like stone_0, but the big slab is two courses high: it breaks the joint on row 8."""
    img = blank(T, T, S_GROUT)
    slab(img, 0, 0, 8, 14, round_corners="d")
    slab(img, 10, 0, 14, 7, face=S_ALT, hi=S_FACE)
    slab(img, 10, 9, 17 - 3, 14)
    vline(img, 15, 9, 6, S_FACE)                         # the slab that runs on into the next tile
    hline(img, 15, 9, 1, S_HI)
    P(img, [(12, 12), (13, 12)], S_LOW)
    return img


SB_FACE = mix(C["s4"], C["s3"], 0.42)
SB_HI = mix(C["s4"], C["s3"], 0.12)
SB_GROUT = mix(C["s3"], C["s2"], 0.35)


def stone_border(variant):
    """The border course round the courtyard: four square setts a tile, a step darker than the field.
    Joints on rows 7 and 15 and columns 7 and 15, so it lines up with the field's joint on row 15."""
    img = blank(T, T, SB_GROUT)
    for (x0, y0) in ((0, 0), (8, 0), (0, 8), (8, 8)):
        slab(img, x0, y0, x0 + 6, y0 + 6, face=SB_FACE, hi=SB_HI, grout=SB_GROUT, round_corners="")
    if variant == 0:
        P(img, [(3, 4), (4, 4)], mix(SB_FACE, C["s3"], 0.5))
        P(img, [(11, 12)], mix(SB_FACE, C["s3"], 0.5))
    else:
        P(img, [(12, 3), (12, 4)], mix(SB_FACE, C["s3"], 0.5))
        moss = mix(C["g1"], C["s2"], 0.30)
        P(img, [(7, 6), (7, 7), (6, 7), (8, 7)], moss)
    return img


SW_FACE = mix(C["s4"], C["s5"], 0.50)
SW_HI = C["s5"]
SW_GROUT = mix(C["s4"], C["s3"], 0.50)


def stone_worn(variant):
    """The lane from the gate to the temple door: the same courses, polished pale by feet and paws."""
    img = blank(T, T, SW_GROUT)
    if variant == 0:
        slab(img, 0, 0, 8, 7, face=SW_FACE, hi=SW_HI, grout=SW_GROUT, round_corners="d")
        slab(img, 10, 0, 14, 7, face=SW_FACE, hi=SW_HI, grout=SW_GROUT)
        slab(img, 3, 9, 10, 14, face=SW_FACE, hi=SW_HI, grout=SW_GROUT, round_corners="a")
        slab(img, 12, 9, 17, 14, face=SW_FACE, hi=SW_HI, grout=SW_GROUT)
        P(img, [(5, 4), (6, 4), (6, 5)], S_FACE)
    else:
        slab(img, 13, 0, 21, 7, face=SW_FACE, hi=SW_HI, grout=SW_GROUT, round_corners="c")
        slab(img, 7, 0, 11, 7, face=SW_FACE, hi=SW_HI, grout=SW_GROUT)
        slab(img, 5, 9, 13, 14, face=SW_FACE, hi=SW_HI, grout=SW_GROUT, round_corners="b")
        slab(img, 15, 9, 19, 14, face=SW_FACE, hi=SW_HI, grout=SW_GROUT)
        P(img, [(8, 12), (9, 12)], S_FACE)
    return img


for i in range(3):
    sh.add_img("stone_%d" % i, stone(i))
sh.add_img("stone_3", stone_tall())
sh.add_img("stone_edge_0", stone_border(0))
sh.add_img("stone_edge_1", stone_border(1))
sh.add_img("stone_worn_0", stone_worn(0))
sh.add_img("stone_worn_1", stone_worn(1))


# ---------------------------------------------------------------------------
# COBBLES (village, warmer)
# ---------------------------------------------------------------------------
CB = mix(C["pl1"], C["d3"], 0.42)
CB_ALT = mix(CB, C["d2"], 0.16)
CB_GROUT = mix(CB, mix(C["pl0"], C["d1"], 0.5), 0.50)
CB_HI = mix(CB, C["pl3"], 0.35)


def cobble_stone(img, x0, y0, x1, y1, face=CB, corners="abcd"):
    slab(img, x0, y0, x1, y1, face=face, round_corners=corners, hi=None, grout=CB_GROUT)
    # a small catch-light, top-left
    P(img, [(x0 + 1, y0), (x0 + 2, y0), (x0, y0 + 1)], CB_HI)


def cobble(variant):
    img = blank(T, T, CB_GROUT)
    if variant == 0:
        cobble_stone(img, 0, 0, 5, 3)
        cobble_stone(img, 7, 0, 10, 3, CB_ALT)
        cobble_stone(img, 12, 0, 14, 3)
        cobble_stone(img, 3, 5, 7, 9, CB_ALT)
        cobble_stone(img, 9, 5, 13, 9)
        cobble_stone(img, 15, 5, 17, 9)
        cobble_stone(img, 0, 11, 3, 14)
        cobble_stone(img, 5, 11, 10, 14)
        cobble_stone(img, 12, 11, 14, 14, CB_ALT)
    else:
        cobble_stone(img, 0, 0, 3, 3, CB_ALT)
        cobble_stone(img, 5, 0, 9, 3)
        cobble_stone(img, 11, 0, 14, 3)
        cobble_stone(img, 2, 5, 6, 9)
        cobble_stone(img, 8, 5, 11, 9, CB_ALT)
        cobble_stone(img, 13, 5, 16, 9)
        cobble_stone(img, 0, 11, 5, 14)
        cobble_stone(img, 7, 11, 10, 14, CB_ALT)
        cobble_stone(img, 12, 11, 14, 14)
    return img


sh.add_img("cobble_0", cobble(0))
sh.add_img("cobble_1", cobble(1))


# ---------------------------------------------------------------------------
# SAND
# ---------------------------------------------------------------------------
SA = C["sa2"]
SA_SOFT = mix(C["sa2"], C["sa1"], 0.35)
SA_DARK = mix(C["sa2"], C["sa1"], 0.80)
SA_LITE = mix(C["sa2"], C["sa3"], 0.70)


def sand(variant):
    img = blank(T, T, SA)
    if variant == 0:
        blob(img, 1, 1, [(0, 4), (1, 5)], SA_LITE)
        blob(img, 9, 8, [(0, 5), (1, 3)], SA_LITE)
        # wind ripples: short soft arcs
        txt(img, 8, 3, ".aaa/a...a", {"a": SA_SOFT})
        txt(img, 2, 11, ".aaaa/a....a", {"a": SA_SOFT})
        P(img, [(13, 13), (5, 7)], SA_DARK)
    else:
        blob(img, 8, 2, [(0, 5), (1, 3)], SA_LITE)
        blob(img, 2, 9, [(0, 4), (1, 5)], SA_LITE)
        txt(img, 2, 4, ".aaaa/a....a", {"a": SA_SOFT})
        txt(img, 9, 12, ".aaa/a...a", {"a": SA_SOFT})
        P(img, [(13, 8), (4, 13)], SA_DARK)
        # a tiny shell
        P(img, [(10, 7), (11, 7)], C["cream"])
        P(img, [(10, 8), (11, 8)], SA_DARK)
    return img


sh.add_img("sand_0", sand(0))
sh.add_img("sand_1", sand(1))


# ---------------------------------------------------------------------------
# SNOW / ICE
# ---------------------------------------------------------------------------
SN = mix(C["sn2"], C["sn3"], 0.60)
SN_SOFT = mix(C["sn2"], C["sn3"], 0.20)
SN_DARK = mix(C["sn2"], C["sn1"], 0.35)
SN_LITE = C["sn3"]


def snow(variant):
    img = blank(T, T, SN)
    if variant == 0:
        blob(img, 2, 2, [(1, 3), (0, 5), (1, 4)], SN_SOFT)
        blob(img, 10, 10, [(0, 4), (-1, 6), (1, 3)], SN_SOFT)
        blob(img, 9, 2, [(0, 4), (1, 2)], SN_LITE)
        blob(img, 2, 11, [(0, 3), (0, 4)], SN_LITE)
        P(img, [(13, 6), (6, 14)], SN_DARK)
    else:
        blob(img, 9, 2, [(0, 4), (-1, 6)], SN_SOFT)
        blob(img, 2, 11, [(0, 5), (1, 4)], SN_SOFT)
        blob(img, 10, 11, [(0, 4), (1, 2)], SN_LITE)
        # a little wind-drift ridge
        txt(img, 2, 6, "..aaaa/aa....a", {"a": SN_DARK})
        txt(img, 2, 5, "..bbbb", {"b": SN_LITE})
    return img


sh.add_img("snow_0", snow(0))
sh.add_img("snow_1", snow(1))

ICE = mix(C["sn1"], C["sn2"], 0.30)
ICE_SOFT = mix(C["sn1"], C["sn0"], 0.22)
ICE_LITE = mix(C["sn2"], C["sn3"], 0.35)
ICE_CRACK = mix(C["sn1"], C["sn0"], 0.60)


def ice():
    img = blank(T, T, ICE)
    blob(img, 2, 10, [(0, 5), (1, 5)], ICE_SOFT)
    blob(img, 9, 2, [(0, 4), (-1, 5)], ICE_SOFT)
    # diagonal glints (down-left to up-right): solid strokes, well apart
    for (x, y, n) in ((2, 7, 4), (6, 7, 2), (11, 14, 3)):
        P(img, [(x + i, y - i) for i in range(n)], ICE_LITE)
    # a fine crack
    P(img, [(10, 8), (11, 9), (12, 9)], ICE_CRACK)
    return img


sh.add_img("ice_0", ice())


# ---------------------------------------------------------------------------
# WATER (4-frame loop)
# ---------------------------------------------------------------------------
W = C["w2"]
W_DARK = mix(C["w2"], C["w1"], 0.40)
W_SOFT = mix(C["w2"], C["w1"], 0.18)
W_LITE = mix(C["w2"], C["w3"], 0.70)
W_GLINT = mix(C["w3"], C["w4"], 0.35)


def dash(img, x, y, n, phase, color, tip=None):
    """A highlight that swells, drifts right and thins over the 4-frame loop
    (it never blinks out, so the water shimmers rather than flickers)."""
    x0, ln = {0: (0, 2), 1: (0, n), 2: (1, n), 3: (3, n - 2)}[phase % 4]
    hline(img, x + x0, y, ln, color)
    if tip and phase % 4 in (1, 2):
        P(img, [(x + x0 + 1, y)], tip)


# deep water, two tiles or more from any shore: a step darker and calmer
WDP = mix(C["w2"], C["w1"], 0.34)
WDP_SOFT = mix(C["w2"], C["w1"], 0.50)
WDP_DARK = mix(C["w2"], C["w1"], 0.68)
WDP_LITE = mix(C["w2"], C["w3"], 0.30)


def water(f, deep=False):
    """Every tile wraps on itself, so the game may show neighbouring tiles at different frames."""
    base, soft, dark, lite = (WDP, WDP_SOFT, WDP_DARK, WDP_LITE) if deep else (W, W_SOFT, W_DARK, W_LITE)
    img = blank(T, T, base)
    # slow soft swells that slide one pixel back and forth
    s = (0, 1, 1, 0)[f]
    blob(img, 1 + s, 7, [(1, 5), (0, 7)], soft)
    blob(img, 9 - s, 14, [(0, 6), (1, 4)], soft)
    blob(img, 10 + s, 3, [(0, 4)], soft)
    # darker troughs under the highlights
    hline(img, 3 + s, 4, 4, dark)
    hline(img, 10 - s, 11, 4, dark)
    # highlights: two groups in opposite phase (deep water keeps one of each, and no glint)
    dash(img, 2, 3, 4, f, lite, None if deep else W_GLINT)
    dash(img, 1, 13, 4, f + 2, lite, None if deep else W_GLINT)
    if not deep:
        dash(img, 10, 10, 5, f, lite, W_GLINT)
        dash(img, 9, 6, 4, f + 2, lite)
    return img


for i in range(4):
    sh.add_img("water_%d" % i, water(i))
for i in range(4):
    sh.add_img("water_deep_%d" % i, water(i, True))


# ---------------------------------------------------------------------------
# WOOD DECK (planks run left-right)
# ---------------------------------------------------------------------------
WD = C["wd3"]
WD_HI = mix(C["wd3"], C["wd4"], 0.30)
WD_GRAIN = mix(C["wd3"], C["wd2"], 0.35)
WD_GAP = mix(C["wd3"], C["wd2"], 0.90)
WD_END = mix(C["wd2"], C["wd1"], 0.30)


WD_B = mix(C["wd3"], C["wd2"], 0.16)       # every third board is a shade darker
WD_C = mix(C["wd3"], C["wd4"], 0.10)       # and one a shade paler


def wood(variant):
    """Three boards a tile, running left to right. Long boards: a tile has at most ONE butt joint (variant 0
    has none; 1, 2, 3 have it in the first, second or third board), and the game lays the four variants so
    that each board runs four tiles between joints, staggered from board to board."""
    img = blank(T, T, WD)
    planks = [(0, 4, WD), (5, 9, WD_B), (10, 15, WD_C)]          # y0..y1 (the last row is the gap), face
    joint = {0: None, 1: (0, 5), 2: (1, 11), 3: (2, 8)}[variant]
    for k_, (y0, y1, face) in enumerate(planks):
        for y in range(y0, y1):
            hline(img, 0, y, T, face)
        hline(img, 0, y0, T, mix(face, C["wd4"], 0.30))
        hline(img, 0, y1, T, WD_GAP)
        if joint and joint[0] == k_:
            vline(img, joint[1], y0, y1 - y0, WD_END)
            vline(img, joint[1] + 1, y0 + 1, y1 - y0 - 1, mix(face, C["wd4"], 0.30))   # the next board's lit end
    grains = {0: [(8, 2, 5), (2, 7, 4), (10, 12, 4)], 1: [(9, 2, 4), (3, 13, 5)],
              2: [(2, 3, 4), (3, 7, 3)], 3: [(10, 2, 3), (6, 7, 5), (12, 13, 3)]}[variant]
    for x, y, n in grains:
        hline(img, x, y, n, WD_GRAIN)
    if variant == 0:
        P(img, [(13, 7)], WD_END)                               # a knot
        P(img, [(12, 7), (14, 7)], WD_GRAIN)
    return img


for i in range(4):
    sh.add_img("wood_%d" % i, wood(i))


# The deck stands a little off the ground, so nothing grows over its edge. Instead it has an edge of its own
# (overlays for the deck tile on that side): a fascia board along the front, a shaded side on the east, a lit
# end on the west, a thin dark line along the back.
def deck_edge(side):
    img = blank(T, T)
    fa, fb, fc = C["wd2"], mix(C["wd2"], C["wd1"], 0.55), mix(C["wd1"], C["wd0"], 0.55)
    if side == "s":
        for x in range(T):
            img.putpixel((x, 12), rgba(mix(WD_C, C["wd4"], 0.45)))   # the nosing catches the light
            img.putpixel((x, 13), rgba(fa))
            img.putpixel((x, 14), rgba(fb))
            img.putpixel((x, 15), rgba(fc))
        for x in (5, 13):
            img.putpixel((x, 13), rgba(fb))                     # joints in the fascia
            img.putpixel((x, 14), rgba(fc))
    elif side == "e":
        for y in range(T):
            img.putpixel((14, y), rgba(fa))
            img.putpixel((15, y), rgba(fb))
    elif side == "w":
        for y in range(T):
            img.putpixel((0, y), rgba(mix(C["wd2"], C["wd1"], 0.3)))
            img.putpixel((1, y), rgba(mix(WD, C["wd4"], 0.45)))
    else:
        for x in range(T):
            img.putpixel((x, 0), rgba(mix(C["wd2"], C["wd1"], 0.3)))
    return img


for _s in "nesw":
    sh.add_img("deck_" + _s, deck_edge(_s))


# ---------------------------------------------------------------------------
# TILLED SOIL
# ---------------------------------------------------------------------------
def soil(wet):
    if wet:
        mid = mix(C["d0"], C["wd0"], 0.45)
        ridge = mix(mid, C["d1"], 0.45)
        furrow = mix(mid, C["shadow"], 0.28)
    else:
        mid = mix(C["d1"], C["d0"], 0.25)
        ridge = mix(mid, C["d2"], 0.50)
        furrow = mix(mid, C["wd0"], 0.35)
    img = blank(T, T, mid)
    # four hoed rows: a lit crest in short lengths, a soft dark furrow below
    rows = (((0, 7), (9, 5)), ((3, 6), (11, 4)), ((1, 5), (8, 7)), ((5, 7), (14, 5)))
    for r, crests in enumerate(rows):
        y = r * 4
        hline(img, 0, y + 3, T, furrow)
        for x, n in crests:
            hline(img, x, y + 1, n, ridge)
    return img


sh.add_img("soil_dry", soil(False))
sh.add_img("soil_wet", soil(True))


# ---------------------------------------------------------------------------
# PINE FOREST FLOOR
# ---------------------------------------------------------------------------
PN = mix(C["p1"], C["p2"], 0.62)
PN_DARK = mix(C["p1"], C["p2"], 0.30)
PN_MOSS = mix(PN, C["p3"], 0.30)
PN_NEEDLE = mix(PN, C["d1"], 0.38)


def pine(variant):
    img = blank(T, T, PN)
    if variant == 0:
        blob(img, 1, 2, [(1, 4), (0, 6), (1, 3)], PN_DARK)
        blob(img, 9, 10, [(0, 4), (-1, 6), (0, 4)], PN_DARK)
        blob(img, 10, 2, [(0, 3), (0, 4)], PN_MOSS)
        blob(img, 3, 11, [(0, 3), (1, 3)], PN_MOSS)
        needles = [(4, 5, 1), (13, 10, -1)]
    else:
        blob(img, 8, 2, [(0, 5), (1, 5), (1, 3)], PN_DARK)
        blob(img, 2, 9, [(0, 4), (0, 6), (2, 3)], PN_DARK)
        blob(img, 2, 3, [(0, 4), (1, 3)], PN_MOSS)
        blob(img, 10, 11, [(0, 3), (-1, 4)], PN_MOSS)
        needles = [(7, 11, -1), (12, 5, 1)]
    for x, y, d in needles:
        P(img, [(x, y), (x + d, y + 1), (x + 2 * d, y + 2)], PN_NEEDLE)
    return img


sh.add_img("pine_0", pine(0))
sh.add_img("pine_1", pine(1))


# ---------------------------------------------------------------------------
# CLIFF
# ---------------------------------------------------------------------------
# Cool grey rock, well away from the warm browns of the dirt paths, so a cliff
# cannot be mistaken for a road.
CF0 = mix(C["s0"], C["d0"], 0.18)
CF1 = mix(C["s1"], C["d1"], 0.18)
CF2 = mix(C["s2"], C["d2"], 0.18)
CF3 = mix(C["s3"], C["d3"], 0.18)
CF12 = mix(CF1, CF2, 0.5)
CF23 = mix(CF2, CF3, 0.45)
CF01 = mix(CF0, CF1, 0.45)
# the rock ramp, dark to light: 0 deep crack, 1 crack, 2..3 the foot, 4..5 the face, 6..7 lit edges, 8 the rim
CR = [mix(CF0, C["outline"], 0.55), mix(CF0, C["outline"], 0.20), CF0, CF01, CF1, CF12, CF2, CF23, CF3]

# A rock FACE, seen from the front, three tiles high. What makes it a wall and not paving:
#   * it is built of upright ribs, split by cracks that run from the lip to the foot (the big ones) or part of
#     the way (the small ones); the cracks wander a pixel left and right as rock does
#   * each buttress (a group of ribs between two big cracks) is lit on its left rib and dark on its right
#   * it gets darker row by row toward the foot
#   * ledges step across single ribs only, lit on top and dark underneath, never in one line
# The strip is 6 tiles wide and wraps. The game picks the tile by (x % 6, 2 - tiles above the foot), so a cliff
# two tiles high is the lower two thirds of the same rock and lines up with a three-tile cliff beside it.
CLIFF_COLS = 6
CLIFF_ROWS = 3
CLIFF_W = CLIFF_COLS * T
CLIFF_H = CLIFF_ROWS * T


def cliff_strip(seed=5):
    rnd = random.Random(seed)
    W_, H_ = CLIFF_W, CLIFF_H
    ribs = []   # dict(x0, major, tone, off[y], open[y], ledges, jit)
    x = 0
    while x < W_:
        big = rnd.choice([14, 16, 18, 20, 23])
        if W_ - (x + big) < 12:
            big = W_ - x
        # split the buttress into ribs
        widths = []
        left = big
        while left > 0:
            w_ = rnd.choice([4, 5, 6, 6, 7, 8, 9])
            if left - w_ < 4:
                w_ = left
            widths.append(w_)
            left -= w_
        n = len(widths)
        rx = x
        for i_, w_ in enumerate(widths):
            if n == 1:
                tone = 0.0
            elif i_ == 0:
                tone = 0.55
            elif i_ == n - 1:
                tone = -0.6
            else:
                tone = rnd.choice([-0.15, 0.1, 0.3])
            ribs.append({"x0": rx, "major": i_ == 0, "tone": tone, "jit": rnd.randint(-3, 3)})
            rx += w_
        x += big
    for r in ribs:
        # the crack on this rib's left side: a slow random walk
        off, o = [], rnd.choice([-1, 0, 0, 1])
        seg = rnd.randint(3, 8)
        for y in range(H_):
            seg -= 1
            if seg <= 0:
                o = max(-1, min(1, o + rnd.choice([-1, 1])))
                seg = rnd.randint(4, 10)
            off.append(o)
        r["off"] = off
        # small cracks come and go; big ones run the whole height
        if r["major"]:
            r["open"] = [True] * H_
        else:
            op, y = [], 0
            on = rnd.random() < 0.6
            while y < H_:
                ln = rnd.randint(7, 18) if on else rnd.randint(4, 9)
                op += [on] * ln
                y += ln
                on = not on
            r["open"] = op[:H_]
        # ledges
        led, y = [], rnd.randint(4, 22)
        while y < H_ - 8:
            led.append((y, rnd.choice([-2, -1, 1, 2]), rnd.choice([(0.0, 1.0), (0.0, 1.0), (0.0, 0.62), (0.38, 1.0)])))
            y += rnd.randint(13, 26)
        r["ledges"] = led
        # a hairline or two down the rib
        r["hair"] = [(rnd.randint(2, 4), rnd.randint(2, H_ - 16), rnd.randint(5, 13)) for _ in range(rnd.choice([0, 1, 1, 2]))]
    # every pixel column changes tone at its own height, so the bands of the gradient break up into streaks
    colj = [rnd.choice([-2, -1, -1, 0, 0, 1, 1, 2]) for _ in range(W_)]

    def base(y):
        # 6.0 under the lip, 3.0 at the foot; a little faster at the two ends
        t = y / float(H_ - 1)
        return 6.4 - 3.6 * t

    img = blank(W_, H_)
    nrib = len(ribs)
    for y in range(H_):
        bs = [r["x0"] + r["off"][y] for r in ribs]
        for x in range(W_):
            k = -1
            for i_ in range(nrib):
                if bs[i_] <= x:
                    k = i_
            if k < 0:
                k = nrib - 1
                dl = x + W_ - bs[k]
            else:
                dl = x - bs[k]
            nxt = bs[(k + 1) % nrib] + (W_ if k == nrib - 1 or bs[(k + 1) % nrib] <= x else 0)
            dr = nxt - 1 - x
            wid = dl + dr + 1
            r = ribs[k]
            rn = ribs[(k + 1) % nrib]
            lvl = base(min(H_ - 1, max(0, y + r["jit"] + colj[x]))) + r["tone"]
            fixed = None
            # ledges: a step across this rib, a pixel lower on its right half
            for (ly, slope, (f0, f1)) in r["ledges"]:
                fx = dl / float(max(1, wid - 1))
                if fx < f0 or fx > f1:
                    continue                                    # some ledges stop part of the way across
                yy = ly + int(round(slope * fx))
                if y == yy:
                    fixed = 1
                elif y == yy + 1:
                    lvl += 1.3
                elif y == yy - 1:
                    lvl -= 0.7
                elif y == yy - 2:
                    lvl -= 0.3
            for (hx, hy, hn) in r["hair"]:
                if dl == hx and hy <= y < hy + hn and dr > 1:
                    lvl -= 0.9
            if r["open"][y]:
                if dl == 0:
                    fixed = 0 if r["major"] else 1
                elif dl == 1:
                    lvl += 1.0
            if dr == 0:
                lvl -= (1.5 if rn["major"] else 1.0) if rn["open"][y] else 0.5
            elif rn["open"][y] and dr == 1 and rn["major"]:
                lvl -= 0.5
            # the foot settles into shadow
            if y >= H_ - 5:
                lvl -= 0.45 * (y - (H_ - 6))
            idx_ = fixed if fixed is not None else int(round(min(7, max(2, lvl))))
            if y == H_ - 1:
                idx_ = min(idx_, 1)
            img.putpixel((x, y), rgba(CR[idx_]))
    # talus: a few fallen stones lying against the foot
    stones = [(7, 5), (22, 3), (38, 4), (51, 6), (69, 3), (83, 5), (90, 3)]
    for sx, sw in stones:
        sx = (sx + rnd.randint(-2, 2)) % W_
        top = H_ - (3 if sw < 5 else 4)
        for j, y in enumerate(range(top, H_)):
            last = y == H_ - 1
            first = j == 0
            for i_ in range(sw):
                if first and (i_ == 0 or i_ == sw - 1):
                    continue
                c = CR[5]
                if first:
                    c = CR[7]
                elif i_ == 0:
                    c = CR[6]
                elif i_ >= sw - 1:
                    c = CR[3]
                if last:
                    c = CR[2] if i_ < sw - 1 else CR[1]
                img.putpixel(((sx + i_) % W_, y), rgba(c))
            if not first:
                img.putpixel(((sx + sw) % W_, y), rgba(CR[1]))      # its own little shadow
    return img


CLIFF_STRIP = cliff_strip()


def cliff_tile(col, row):
    return CLIFF_STRIP.crop((col * T, row * T, col * T + T, row * T + T))


# The lip: an overlay for the ground tile above a cliff, 20 px tall so that its last four rows fall on the
# rock itself. Turf (or snow) hangs over the edge; where it draws back the bare lit rim of the rock shows;
# under the overhang the top of the face is in deep shadow.
LIP_PROFS = [
    [11, 11, 11, 12, 13, 13, 12, 11, 11, 10, 10, 11, 12, 12, 12, 11],
    [11, 12, 13, 13, 14, 13, 12, 12, 11, 11, 10, 10, 10, 11, 11, 11],
    [11, 10, 10, 10, 11, 12, 12, 13, 13, 12, 11, 11, 12, 13, 12, 11],
]
LIP_SNOW_PROFS = [
    [13, 13, 14, 14, 14, 14, 13, 12, 12, 12, 13, 14, 15, 15, 14, 13],
    [13, 14, 15, 15, 15, 14, 13, 13, 12, 12, 12, 13, 13, 14, 14, 13],
    [13, 12, 12, 12, 13, 14, 14, 15, 15, 15, 14, 13, 13, 14, 14, 13],
]


LIP_DROP = [
    [0, 0, 1, 1, 1, 0, 0, 0, 0, 1, 1, 0, 0, 0, 1, 1],
    [1, 0, 0, 0, 0, 0, 1, 1, 1, 1, 0, 0, 0, 1, 1, 0],
    [0, 1, 1, 1, 0, 0, 0, 0, 1, 1, 1, 0, 0, 0, 0, 0],
]


def cliff_lip(variant, snowy=False):
    img = blank(T, T + 4)
    prof = (LIP_SNOW_PROFS if snowy else LIP_PROFS)[variant]
    if snowy:
        body, edge, under = SN, SN_SOFT, C["sn1"]
        dark = mix(CR[2], C["sn0"], 0.30)
    else:
        body, edge, under = G, C["g1"], C["g0"]
        dark = mix(CR[2], C["g0"], 0.25)
    notch = {0: (5, 12), 1: (2, 9), 2: (7, 14)}[variant]
    for x in range(T):
        p = prof[x]
        # turf or snow: rows of body colour above the edge hide whatever lies under it
        col = [body] * (5 if snowy else 2) + [edge, under]
        if snowy:
            col = [body] * 4 + [SN_LITE if (x + variant) % 4 < 2 else body, edge, under, C["sn0"]]
        y = p + 2 - len(col) + (1 if snowy else 0)
        # the rim of the rock, where the turf leaves it bare
        end = y + len(col)
        nrim = max(0, 16 - end)
        for j in range(nrim):
            c = CR[8]
            if j == 0 and nrim > 1:
                c = mix(CR[5], under, 0.35)                 # shadow of the turf on the rim
            elif j == nrim - 1 and nrim > 2:
                c = CR[7]
            col.append(c)
        if x in notch and nrim >= 2:
            col[-1] = CR[4]                                 # a chip out of the rim
        elif nrim >= 2 and LIP_DROP[variant][x]:
            col.append(CR[7])                               # here the rim's edge sits a pixel lower: no ruled line
            end += 1
        # under the overhang, on the face: deep shadow where the turf hangs right over, thin under a bare rim
        depth = 1 if nrim >= 3 else 2 if nrim >= 1 else 3
        depth = max(1, 16 + depth - max(16, end))
        col += [CR[1]] * (depth - 1) + [CR[1] if depth == 1 else dark]
        if depth >= 2 and (x + variant) % 3 == 0:
            col.append(dark)
        for j, c in enumerate(col):
            if 0 <= y + j < T + 4:
                img.putpixel((x, y + j), rgba(c))
    return img


# The foot: an overlay for the bottom rows of the lowest cliff tile. The ground below climbs a little way up
# the rock, in the cliff's own cast shadow (the game shades the first rows of the tile below it the same).
def shaded(col, a=0.28):
    return mix(col, C["shadow"], a)


FOOT_PROFS = [
    [2, 2, 2, 3, 3, 3, 2, 2, 1, 1, 2, 2, 2, 3, 2, 2],
    [2, 2, 1, 1, 1, 2, 2, 3, 3, 2, 2, 2, 2, 1, 1, 2],
    [2, 3, 3, 3, 2, 2, 2, 2, 1, 1, 2, 3, 3, 2, 2, 2],
]
FOOT_BLADES = [[(3, 2), (10, 3)], [(5, 3)], [(1, 2), (13, 3)]]


def cliff_foot(variant, ground="grass"):
    img = blank(T, T)
    if ground == "grass":
        body, edge, blade, tip = shaded(G), shaded(C["g1"]), shaded(C["g0"], 0.15), shaded(G_LITE, 0.2)
    elif ground == "pine":
        body, edge, blade, tip = shaded(PN), shaded(PN_DARK), shaded(C["p0"], 0.1), shaded(PN_MOSS, 0.1)
    else:
        body, edge, blade, tip = shaded(SN, 0.16), shaded(C["sn1"], 0.16), shaded(C["sn1"], 0.16), shaded(SN_LITE, 0.10)
    prof = FOOT_PROFS[variant]
    for x in range(T):
        h = prof[x] if ground != "snow" else max(1, prof[x] - 1)
        for j in range(h):
            y = T - 1 - j
            img.putpixel((x, y), rgba(edge if j == h - 1 else body))
        img.putpixel((x, T - 1 - h), rgba(CR[1]))               # the dark line where ground meets rock
    if ground != "snow":
        for bx, bh in FOOT_BLADES[variant]:
            top = T - 1 - prof[bx] - bh
            for y in range(top, T - prof[bx]):
                img.putpixel((bx, y), rgba(blade))
            img.putpixel((bx, top), rgba(tip))
            img.putpixel((bx + 1, top + 1), rgba(blade))
    return img


def cliff_end(side):
    """Overlay for the outer end of a cliff: a dark edge and a lit corner."""
    img = blank(T, T)
    x = 0 if side == "w" else T - 1
    inner = 1 if side == "w" else T - 2
    for y in range(T):
        img.putpixel((x, y), rgba(CR[0]))
        img.putpixel((inner, y), rgba(CR[6] if side == "w" else CR[2]))
    return img


for _r in range(CLIFF_ROWS):
    for _c in range(CLIFF_COLS):
        sh.add_img("cliff_%d_%d" % (_c, _r), cliff_tile(_c, _r))
sh.add_img("cliff_face", cliff_tile(0, 1))
sh.add_img("cliff_base", cliff_tile(0, 2))
for _v in range(3):
    sh.add_img("cliff_lip_g%d" % _v, cliff_lip(_v), anchor=(0, 0))
    sh.add_img("cliff_lip_s%d" % _v, cliff_lip(_v, True), anchor=(0, 0))
    sh.add_img("cliff_foot_g%d" % _v, cliff_foot(_v, "grass"), anchor=(0, 0))
    sh.add_img("cliff_foot_p%d" % _v, cliff_foot(_v, "pine"), anchor=(0, 0))
    sh.add_img("cliff_foot_s%d" % _v, cliff_foot(_v, "snow"), anchor=(0, 0))
sh.add_img("cliff_top", cliff_lip(0), anchor=(0, 0))
sh.add_img("cliff_end_w", cliff_end("w"))
sh.add_img("cliff_end_e", cliff_end("e"))


# ---------------------------------------------------------------------------
# FRINGES
# ---------------------------------------------------------------------------
def side_mask(prof, side):
    """prof[i] = depth at position i along the edge."""
    mask = set()
    for i in range(T):
        for d in range(prof[i]):
            if side == "n":
                mask.add((i, d))
            elif side == "s":
                mask.add((i, T - 1 - d))
            elif side == "w":
                mask.add((d, i))
            else:
                mask.add((T - 1 - d, i))
    return mask


def is_edge(mask, x, y):
    for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
        nx, ny = x + dx, y + dy
        if 0 <= nx < T and 0 <= ny < T and (nx, ny) not in mask:
            return True
    return False


def paint_mask(base, mask, lip, clip=None):
    img = blank(T, T)
    for (x, y) in mask:
        if clip and not clip(x, y):
            continue
        img.putpixel((x, y), rgba(lip) if (lip and is_edge(mask, x, y)) else base.getpixel((x, y)))
    return img


def corner_xy(which, dx, dy):
    """(dx, dy) measured from the named corner -> tile pixel."""
    return (T - 1 - dx if "e" in which else dx, T - 1 - dy if "s" in which else dy)


def nub_mask(which, r):
    """Only the diagonal neighbour is this terrain: a rounded nub, r wide."""
    out = set()
    for dy in range(r):
        for dx in range(r):
            if dx + dy <= 2 * r - 3:        # knock off the far corner pixel
                out.add(corner_xy(which, dx, dy))
    return out


def inner_mask(which, masks, k):
    """Both sides meeting at this corner are this terrain: the two side
    overlays plus a diagonal fillet that rounds the inside corner."""
    m = set(masks[which[0]]) | set(masks[which[1]])
    for dy in range(k + 1):
        for dx in range(k + 1 - dy):
            m.add(corner_xy(which, dx, dy))
    return m


def in_region(which, r):
    def f(x, y):
        dx = T - 1 - x if "e" in which else x
        dy = T - 1 - y if "s" in which else y
        return dx < r and dy < r
    return f


def make_fringes(prefix, base, lip, profs, end):
    out = {}
    masks = {side: side_mask(profs[side], side) for side in "nesw"}
    for side in "nesw":
        assert profs[side][0] == end and profs[side][-1] == end, (prefix, side)
        out["%s_%s" % (prefix, side)] = paint_mask(base, masks[side], lip)
    for c in ("ne", "nw", "se", "sw"):
        out["%s_%s" % (prefix, c)] = paint_mask(base, nub_mask(c, end), lip)
        # extra: inside corner, drawn after the two side overlays
        k = 2 * end + 1
        out["%s_in_%s" % (prefix, c)] = paint_mask(base, inner_mask(c, masks, k), lip, in_region(c, k + 2))
    return out


# grass: a low lip with the odd blade poking further
GRASS_PROFS = {
    "n": [2, 2, 2, 3, 3, 2, 2, 2, 2, 3, 2, 2, 3, 3, 2, 2],
    "s": [2, 2, 3, 2, 2, 2, 3, 3, 2, 2, 2, 2, 3, 2, 2, 2],
    "w": [2, 2, 2, 3, 3, 2, 2, 2, 2, 2, 3, 2, 2, 3, 2, 2],
    "e": [2, 2, 3, 2, 2, 2, 2, 3, 3, 2, 2, 2, 3, 2, 2, 2],
}
sh.add_set(make_fringes("grassf", sh.get("grass_0"), C["g1"], GRASS_PROFS, 2))

# snow: soft scalloped drifts
SNOW_PROFS = {
    "n": [3, 3, 3, 4, 4, 4, 3, 2, 2, 3, 4, 4, 4, 3, 3, 3],
    "s": [3, 3, 4, 4, 3, 2, 2, 3, 3, 4, 4, 3, 2, 3, 3, 3],
    "w": [3, 3, 2, 2, 3, 4, 4, 4, 3, 3, 2, 3, 4, 4, 3, 3],
    "e": [3, 3, 4, 4, 4, 3, 2, 2, 3, 4, 4, 3, 3, 2, 3, 3],
}
sh.add_set(make_fringes("snowf", sh.get("snow_0"), C["sn1"], SNOW_PROFS, 3))

PINE_PROFS = {
    "n": [2, 2, 3, 3, 2, 2, 3, 2, 2, 2, 2, 3, 3, 2, 2, 2],
    "s": [2, 2, 2, 3, 2, 3, 2, 2, 3, 3, 2, 2, 2, 3, 2, 2],
    "w": [2, 2, 3, 2, 2, 3, 3, 2, 2, 2, 2, 3, 2, 2, 2, 2],
    "e": [2, 2, 2, 2, 2, 3, 3, 2, 2, 3, 2, 2, 2, 3, 2, 2],
}
sh.add_set(make_fringes("pinef", sh.get("pine_0"), C["p1"], PINE_PROFS, 2))

# dirt over paving: where a path runs onto the cobbles or the flagstones it spills a little way over them
DIRT_PROFS = {
    "n": [2, 2, 3, 3, 2, 2, 2, 3, 2, 2, 3, 3, 3, 2, 2, 2],
    "s": [2, 2, 2, 3, 3, 3, 2, 2, 2, 3, 2, 2, 3, 3, 2, 2],
    "w": [2, 2, 3, 3, 2, 2, 2, 3, 3, 2, 2, 2, 3, 2, 2, 2],
    "e": [2, 2, 2, 3, 2, 2, 3, 3, 2, 2, 2, 3, 3, 2, 2, 2],
}
sh.add_set(make_fringes("dirtf", blank(T, T, D), mix(D, C["d1"], 0.45), DIRT_PROFS, 2))

SAND_PROFS = {
    "n": [3, 3, 3, 2, 2, 3, 4, 4, 4, 3, 3, 2, 2, 3, 3, 3],
    "s": [3, 3, 4, 4, 4, 3, 3, 2, 2, 3, 3, 4, 4, 3, 3, 3],
    "w": [3, 3, 3, 4, 4, 3, 2, 2, 3, 3, 4, 4, 3, 3, 3, 3],
    "e": [3, 3, 2, 2, 3, 3, 4, 4, 4, 3, 2, 2, 3, 3, 3, 3],
}
sh.add_set(make_fringes("sandf", sh.get("sand_0"), mix(C["sa1"], C["sa0"], 0.45), SAND_PROFS, 3))

# shallow water over deep: the same rules, drawn on a deep tile beside a shallow one, so the deep part of the
# lake has a soft scalloped outline instead of tile corners. Flat colour: it lies still while the water moves.
SHOAL_PROFS = {
    "n": [3, 3, 4, 4, 5, 4, 3, 2, 2, 3, 4, 5, 4, 3, 3, 3],
    "s": [3, 3, 2, 2, 3, 4, 5, 4, 3, 3, 4, 4, 3, 2, 3, 3],
    "w": [3, 3, 4, 5, 4, 3, 2, 2, 3, 3, 4, 4, 3, 3, 3, 3],
    "e": [3, 3, 3, 2, 3, 4, 4, 3, 2, 3, 4, 5, 4, 3, 3, 3],
}
sh.add_set(make_fringes("shoalf", blank(T, T, W), mix(W, WDP, 0.55), SHOAL_PROFS, 3))

# surf: where sand meets water there is no earth bank. A pale line of shallow water and foam lies just off
# the sand; the game draws it on the water tile under the sand fringe (so it is two pixels deeper than that).
SURF_PROFS = {k_: [v_ + 2 for v_ in SAND_PROFS[k_]] for k_ in SAND_PROFS}
sh.add_set(make_fringes("surf", blank(T, T, C["w3"]), mix(C["w3"], C["w4"], 0.55), SURF_PROFS, 5))


# ---------------------------------------------------------------------------
# BANKS (shoreline drawn on the water tile)
# ---------------------------------------------------------------------------
BE2 = mix(C["d0"], C["d1"], 0.60)        # sunlit wet earth
BE1 = C["d0"]
BE0 = mix(C["wd0"], C["w0"], 0.22)       # the dark wet line at the waterline
FOAM = mix(C["w3"], C["w4"], 0.55)
FOAM_SOFT = C["w3"]

# the north bank shows its face (we look at it from the south), so it is
# taller; the others are a thin wet rim
BANK_PROFS = {
    "n": [5, 5, 5, 6, 6, 5, 5, 5, 6, 6, 6, 5, 4, 5, 5, 5],
    "s": [4, 4, 4, 5, 5, 4, 4, 4, 4, 3, 4, 4, 5, 4, 4, 4],
    "w": [4, 4, 4, 3, 3, 4, 4, 5, 4, 4, 3, 4, 4, 4, 4, 4],
    "e": [4, 4, 4, 4, 5, 4, 3, 3, 4, 4, 4, 5, 4, 4, 4, 4],
}
BANK_END = {"n": 5, "s": 4, "w": 4, "e": 4}
BANK_MASKS = {s_: side_mask(BANK_PROFS[s_], s_) for s_ in "nesw"}
# foam sits just inside the bank and stays in the middle of the tile, so a
# bank on the next side never crosses it
BANK_FOAM = {
    "n": ([(6, 7), (7, 7)], [(5, 7), (8, 7), (10, 8)]),
    "s": ([(8, 10), (9, 10)], [(7, 10), (10, 10), (5, 9)]),
    "w": ([(6, 8), (6, 9)], [(6, 7), (6, 10)]),
    "e": ([(9, 8), (9, 9)], [(9, 7), (9, 10)]),
}


def paint_bank(mask, face=None, clip=None):
    """face: set of pixels that are the south-facing earth face (darker);
    the rest is the flat mud rim seen from above (lighter)."""
    img = blank(T, T)
    face = face or set()
    for (x, y) in mask:
        if clip and not clip(x, y):
            continue
        c = BE1 if (x, y) in face else BE2
        if (x, y) in face and y == 0:
            c = BE2
        if is_edge(mask, x, y):
            c = BE0
        img.putpixel((x, y), rgba(c))
    return img


def bank_side(side):
    img = paint_bank(BANK_MASKS[side], BANK_MASKS["n"] if side == "n" else None)
    bright, soft = BANK_FOAM[side]
    for x, y in soft:
        img.putpixel((x, y), rgba(FOAM_SOFT))
    for x, y in bright:
        img.putpixel((x, y), rgba(FOAM))
    return img


def bank_nub(which):
    """Only the diagonal neighbour is land: a small rounded nub of bank."""
    v, h_ = which[0], which[1]
    mask = set()
    for dy in range(BANK_END[v]):
        for dx in range(BANK_END[h_]):
            if dx + dy <= BANK_END[v] + BANK_END[h_] - 4:
                mask.add(corner_xy(which, dx, dy))
    return paint_bank(mask, mask if v == "n" else None)


def bank_inner(which):
    """Extra: both sides are land. Rounds the inside corner of a pond."""
    k = BANK_END[which[0]] + BANK_END[which[1]] + 1
    mask = inner_mask(which, BANK_MASKS, k)
    face = None
    if "n" in which:
        face = set(BANK_MASKS["n"]) | (mask - set(BANK_MASKS[which[1]]))
    return paint_bank(mask, face, in_region(which, k + 2))


for s_ in "nesw":
    sh.add_img("bank_" + s_, bank_side(s_))
for c in ("ne", "nw", "se", "sw"):
    sh.add_img("bank_" + c, bank_nub(c))
for c in ("ne", "nw", "se", "sw"):
    sh.add_img("bank_in_" + c, bank_inner(c))


# ---------------------------------------------------------------------------
# TREE SHADE
# ---------------------------------------------------------------------------
def shade():
    """Checker dither, solid in the middle and thinning out at the rim.
    Opaque pixels only; the game draws it with its own alpha."""
    img = blank(T, T)
    cx, cy = 7.5, 7.5
    for y in range(T):
        for x in range(T):
            dx, dy = (x - cx) / 8.6, (y - cy) / 8.0
            d = dx * dx + dy * dy
            if (x + y) % 2:
                continue
            if d <= 0.80 or (d <= 1.02 and (x - y) % 4 == 0):
                img.putpixel((x, y), rgba(C["shadow"]))
    return img


sh.add_img("shade_0", shade())


# ---------------------------------------------------------------------------
# previews
# ---------------------------------------------------------------------------
def tiles_board(path, names, n=4, scale=3, cols=6, gap=4, bg="#2b1d2a"):
    """Several tiles, each repeated n x n, on one board."""
    cell = n * T + gap
    rows = (len(names) + cols - 1) // cols
    out = blank(cols * cell + gap, rows * cell + gap, bg)
    for i, nm in enumerate(names):
        t = sh.get(nm)
        ox, oy = gap + (i % cols) * cell, gap + (i // cols) * cell
        for j in range(n):
            for k in range(n):
                out.alpha_composite(t, (ox + k * T, oy + j * T))
    out = out.resize((out.width * scale, out.height * scale), Image.NEAREST)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    out.convert("RGB").save(path)
    return path


def mixed_board(path, families, w=9, h=6, scale=3, cols=3, gap=4, bg="#2b1d2a", seed=3):
    """Each family is a list of (name, weight): random mix, as the game would lay them."""
    rnd = random.Random(seed)
    cw, ch = w * T + gap, h * T + gap
    rows = (len(families) + cols - 1) // cols
    out = blank(cols * cw + gap, rows * ch + gap, bg)
    for i, fam in enumerate(families):
        ox, oy = gap + (i % cols) * cw, gap + (i // cols) * ch
        names = [n for n, _ in fam]
        weights = [wt for _, wt in fam]
        for j in range(h):
            for k in range(w):
                nm = rnd.choices(names, weights)[0]
                out.alpha_composite(sh.get(nm), (ox + k * T, oy + j * T))
    out = out.resize((out.width * scale, out.height * scale), Image.NEAREST)
    out.convert("RGB").save(path)
    return path


# low to high, as world.js PRIO has it (the deck, "wood", takes no fringe at all: it has its own edge)
FRINGE_PRIORITY = ["water", "stone", "cobble", "dirt", "soil", "ice", "sand", "pine", "grass", "snow"]
FRINGE_OF = {"grass": "grassf", "snow": "snowf", "pine": "pinef", "sand": "sandf", "dirt": "dirtf"}
LEGEND = {
    "g": "grass", "m": "meadow", "d": "dirt", "w": "water", "s": "sand", "n": "snow", "p": "pine",
    "f": "stone", "c": "cobble", "k": "wood", "o": "soil", "i": "ice",
}
VARIANTS = {
    "grass": [("grass_0", 4), ("grass_1", 3), ("grass_2", 2), ("grass_3", 2),
              ("grass_4", 1), ("grass_5", 1), ("grass_6", 1), ("grass_7", 1)],
    "meadow": [("meadow_0", 1), ("meadow_1", 1), ("meadow_2", 1), ("grass_1", 2)],
    "dirt": [("dirt_0", 1), ("dirt_1", 1), ("dirt_2", 1)],
    "water": [("water_0", 1)],
    "sand": [("sand_0", 3), ("sand_1", 1)],
    "snow": [("snow_0", 3), ("snow_1", 1)],
    "pine": [("pine_0", 2), ("pine_1", 1)],
    "stone": [("stone_0", 3), ("stone_1", 3), ("stone_2", 1), ("stone_3", 2)],
    "cobble": [("cobble_0", 1), ("cobble_1", 1)],
    "wood": [("wood_0", 1), ("wood_1", 1), ("wood_2", 1), ("wood_3", 1)],
    "soil": [("soil_dry", 1)],
    "ice": [("ice_0", 1)],
}


def kind(ch):
    k = LEGEND[ch]
    return "grass" if k == "meadow" else k


def map_scene(path, rows, scale=4, seed=5, water_frame=0, bank_under_fringe=True, extra=None, inner=True):
    """Tiny autotiler for previews: base tiles, then banks on water, then
    fringes of every higher-priority terrain over its lower neighbours."""
    rnd = random.Random(seed)
    rows = [r.strip() for r in rows.strip().split("\n")]
    h, w = len(rows), len(rows[0])
    out = blank(w * T, h * T)

    def at(x, y):
        x = min(max(x, 0), w - 1)
        y = min(max(y, 0), h - 1)
        return kind(rows[y][x])

    def is_deep(x, y):
        return all(at(x + ox, y + oy) == "water" for oy in range(-2, 3) for ox in range(-2, 3) if ox * ox + oy * oy <= 5)

    for y in range(h):
        for x in range(w):
            fam = VARIANTS[LEGEND[rows[y][x]]]
            nm = rnd.choices([n for n, _ in fam], [wt for _, wt in fam])[0]
            if nm.startswith("water"):
                nm = "water_%s%d" % ("deep_" if is_deep(x, y) else "", (water_frame + x + 2 * y) % 4)
            if nm.startswith("wood"):
                nm = "wood_%d" % [0, 2, 1, 3][(x + 3 * y) & 3]
            out.alpha_composite(sh.get(nm), (x * T, y * T))
    dirs = {"n": (0, -1), "e": (1, 0), "s": (0, 1), "w": (-1, 0)}
    diag = {"ne": (1, -1), "nw": (-1, -1), "se": (1, 1), "sw": (-1, 1)}

    def overlays(x, y, prefix, test, xy=False):
        def ok(nx, ny):
            return test(nx, ny) if xy else test(at(nx, ny))
        for d, (dx, dy) in dirs.items():
            if ok(x + dx, y + dy):
                out.alpha_composite(sh.get("%s_%s" % (prefix, d)), (x * T, y * T))
        for d, (dx, dy) in diag.items():
            if ok(x + dx, y + dy) and not ok(x + dx, y) and not ok(x, y + dy):
                out.alpha_composite(sh.get("%s_%s" % (prefix, d)), (x * T, y * T))
            if inner and ok(x + dx, y) and ok(x, y + dy):
                out.alpha_composite(sh.get("%s_in_%s" % (prefix, d)), (x * T, y * T))

    for y in range(h):
        for x in range(w):
            me = at(x, y)
            if me == "wood":
                for d, (dx, dy) in dirs.items():
                    if at(x + dx, y + dy) != "wood":
                        out.alpha_composite(sh.get("deck_" + d), (x * T, y * T))
                continue
            if me == "water":
                if is_deep(x, y):
                    overlays(x, y, "shoalf", lambda nx, ny: at(nx, ny) == "water" and not is_deep(nx, ny), xy=True)
                overlays(x, y, "bank", lambda k: k not in ("water", "ice", "sand"))
                overlays(x, y, "surf", lambda k: k == "sand")
            for terr in FRINGE_PRIORITY:
                if terr not in FRINGE_OF:
                    continue
                if FRINGE_PRIORITY.index(terr) <= FRINGE_PRIORITY.index(me):
                    continue
                if me == "water" and (terr == "dirt" or (terr != "sand" and not bank_under_fringe)):
                    continue
                overlays(x, y, FRINGE_OF[terr], lambda k, t=terr: k == t)
    for im, px_, py_ in (extra or []):
        out.alpha_composite(im, (px_, py_))
    out = out.resize((out.width * scale, out.height * scale), Image.NEAREST)
    out.convert("RGB").save(path)
    return path


SCENE_POND = """
gggggggdddgggggg
ggmgggggddgggmgg
ggggggggddgggggg
gggwwwwgdddddddd
ggwwwwwwgddddddd
ggwwwwwwggggmggg
gggwwwwggggggggg
gggggwwggmgggggg
gggggggggggggggg
"""

SCENE_LAKE = """
ggggggggggssssssgggggg
gggggggsssssssssssgggg
ggggggsssssssssssggggg
gggggwwwwwwwwwwwwwwggg
ggggwwwwwwwwwwwwwwwwgg
gggwwwwwwwwwwwwwwwwwwg
gggwwwwwwwwwwwwwwwwwwg
ggggwwwwwwwwwwwwwwwwgg
ggggggwwwwwwwwwwwwpppp
gggggggggwwwwwwwpppppp
gggggggggggggggggppppp
"""

SCENE_MIX = """
nnnnnnggggggpppppp
nnnnngggggggpppppp
nniinggffffggppppp
nniingffffffgggppp
ggggggfffffffggggg
ggsssggccccgkkkggg
gsssssgccccgkkkgoo
wwsssswwcccggggooo
wwwwwwwwwggggggooo
"""

def cliff_scene(path, scale=5):
    """A cliff three tiles high stepping down to two, as the game lays it: grass and snow above, grass and
    pine floor below, with the lip and foot overlays and the cast shadow at the foot."""
    rnd = random.Random(2)
    w, h = 14, 7
    out = blank(w * T, h * T)

    def top_row(x):
        return 2 if x < 6 else 3

    for y in range(h):
        for x in range(w):
            if top_row(x) <= y <= 4:
                nm = "cliff_%d_%d" % (x % CLIFF_COLS, 2 - (4 - y))
            elif y < 2 and x >= 9:
                nm = "snow_%d" % rnd.choice([0, 0, 1])
            elif y >= 5 and x >= 10:
                nm = "pine_%d" % rnd.choice([0, 1])
            else:
                fam = VARIANTS["grass"]
                nm = rnd.choices([n for n, _ in fam], [wt for _, wt in fam])[0]
            out.alpha_composite(sh.get(nm), (x * T, y * T))
    for x in range(w):
        y = top_row(x)
        if y == 3 and x >= 9:
            out.alpha_composite(sh.get("snow_0"), (x * T, 2 * T))
        out.alpha_composite(sh.get("cliff_lip_%s%d" % ("s" if x >= 9 else "g", x % 3)), (x * T, (y - 1) * T))
        out.alpha_composite(sh.get("cliff_foot_%s%d" % ("p" if x >= 10 else "g", x % 3)), (x * T, 4 * T))
    out.alpha_composite(sh.get("cliff_end_e"), (5 * T, 2 * T))
    strip = Image.new("RGBA", (w * T, 3), rgba(C["shadow"], 71))
    out.alpha_composite(strip, (0, 5 * T))
    out = out.resize((out.width * scale, out.height * scale), Image.NEAREST)
    out.convert("RGB").save(path)
    return path


REQUIRED = {}
for _n in (["grass_%d" % i for i in range(GRASS_N)] + ["meadow_%d" % i for i in range(3)] +
           ["grassb_%d_%d%d" % (k_, i_, j_) for k_ in range(GRASS_BIG_N) for j_ in range(2) for i_ in range(2)] +
           ["dirt_0", "dirt_1", "stone_0", "stone_1", "stone_2", "cobble_0", "cobble_1",
            "dirt_2", "stone_3", "stone_edge_0", "stone_edge_1", "stone_worn_0", "stone_worn_1", "wood_2", "wood_3",
            "sand_0", "sand_1", "snow_0", "snow_1", "ice_0"] +
           ["water_%d" % i for i in range(4)] + ["water_deep_%d" % i for i in range(4)] +
           ["wood_0", "wood_1", "soil_dry", "soil_wet", "pine_0", "pine_1",
            "cliff_face", "shade_0"] +
           ["cliff_%d_%d" % (c_, r_) for c_ in range(CLIFF_COLS) for r_ in range(CLIFF_ROWS)] +
           ["cliff_foot_%s%d" % (k_, v_) for k_ in "gps" for v_ in range(3)] +
           ["%s_%s" % (p, s) for p in ("grassf", "snowf", "pinef", "sandf", "dirtf", "bank", "shoalf", "surf")
            for s in ("n", "e", "s", "w", "ne", "nw", "se", "sw", "in_ne", "in_nw", "in_se", "in_sw")]):
    REQUIRED[_n] = (16, 16)
for _n in ["deck_n", "deck_e", "deck_s", "deck_w"]:
    REQUIRED[_n] = (16, 16)
for _n in ["cliff_top"] + ["cliff_lip_%s%d" % (k_, v_) for k_ in "gs" for v_ in range(3)]:
    REQUIRED[_n] = (16, 20)

BASE_TILES = (["grass_%d" % i for i in range(GRASS_N)] + ["meadow_%d" % i for i in range(3)] +
              ["grassb_%d_%d%d" % (k_, i_, j_) for k_ in range(GRASS_BIG_N) for j_ in range(2) for i_ in range(2)] +
              ["dirt_0", "dirt_1", "stone_0", "stone_1", "stone_2", "cobble_0", "cobble_1",
            "dirt_2", "stone_3", "stone_edge_0", "stone_edge_1", "stone_worn_0", "stone_worn_1", "wood_2", "wood_3",
               "sand_0", "sand_1", "snow_0", "snow_1", "ice_0"] +
              ["water_%d" % i for i in range(4)] + ["water_deep_%d" % i for i in range(4)] +
              ["wood_0", "wood_1", "soil_dry", "soil_wet", "pine_0", "pine_1", "cliff_face"] +
              ["cliff_%d_%d" % (c_, r_) for c_ in range(CLIFF_COLS) for r_ in range(CLIFF_ROWS)])


def check():
    names = sh.names()
    missing = [n for n in REQUIRED if n not in names]
    assert not missing, "missing sprites: %s" % missing
    for n, size in REQUIRED.items():
        assert sh.get(n).size == size, "%s is %s, want %s" % (n, sh.get(n).size, size)
    # alpha must be 0 or 255; base tiles fully opaque
    for n in names:
        im = sh.get(n)
        alphas = set(im.getchannel('A').tobytes())
        assert alphas <= {0, 255}, "%s has soft alpha" % n
        if n in BASE_TILES:
            assert alphas == {255}, "%s has holes" % n
        if n == "cliff_top" or n.startswith("cliff_lip_"):
            # an overlay: the ground shows above the turf, but from the turf's highest edge down it is solid
            a_ = im.getchannel('A').load()
            for x_ in range(im.width):
                col_ = [a_[x_, y_] for y_ in range(im.height)]
                first = col_.index(255)
                assert first <= 13 and 0 not in col_[first:17], "%s has a hole in column %d" % (n, x_)
        if n.startswith("cliff_foot_"):
            a_ = im.getchannel('A').load()
            assert all(a_[x_, 15] == 255 for x_ in range(16)), "%s must cover the cliff's last row" % n
    print("check ok: %d sprites (%d required)" % (len(names), len(REQUIRED)))


if __name__ == "__main__":
    sh.save(scale=4, cols=12)
    check()
    tiles_board(os.path.join(PREV, "terrain_tiles_a.png"),
                ["grass_0", "grass_1", "grass_2", "grass_3", "grass_4", "grass_5", "grass_6", "grass_7",
                 "meadow_0", "meadow_1", "meadow_2",
                 "dirt_0", "dirt_1", "sand_0", "sand_1", "snow_0", "snow_1", "ice_0", "pine_0", "pine_1"],
                cols=4, n=4, scale=3)
    tiles_board(os.path.join(PREV, "terrain_tiles_b.png"),
                ["stone_0", "stone_1", "stone_2", "stone_3", "stone_edge_0", "stone_edge_1", "stone_worn_0", "stone_worn_1",
                 "cobble_0", "cobble_1", "wood_0", "wood_1", "wood_2", "wood_3",
                 "soil_dry", "soil_wet", "water_0", "water_1", "water_deep_0", "water_deep_1", "dirt_2", "cliff_face"],
                cols=4, n=4, scale=3)
    mixed_board(os.path.join(PREV, "terrain_mixed.png"),
                [VARIANTS["grass"], VARIANTS["meadow"], VARIANTS["dirt"], VARIANTS["stone"],
                 VARIANTS["cobble"], VARIANTS["sand"], VARIANTS["snow"], VARIANTS["pine"], VARIANTS["wood"]],
                w=8, h=5, scale=3, cols=3)
    map_scene(os.path.join(PREV, "terrain_scene_pond.png"), SCENE_POND, scale=5)
    # the same scene using only the 8 required pieces per set (no inside-corner extras)
    map_scene(os.path.join(PREV, "terrain_scene_pond_plain.png"), SCENE_POND, scale=5, inner=False, bank_under_fringe=False)
    map_scene(os.path.join(PREV, "terrain_scene_pond_plain2.png"), SCENE_POND, scale=5, inner=False)
    map_scene(os.path.join(PREV, "terrain_scene_mix.png"), SCENE_MIX, scale=3)
    map_scene(os.path.join(PREV, "terrain_scene_lake.png"), SCENE_LAKE, scale=3)
    cliff_scene(os.path.join(PREV, "terrain_scene_cliff.png"))
    sh.preview(names=[n for n in sh.names() if "f_" in n or n.startswith("bank") or n == "shade_0"],
               path=os.path.join(PREV, "terrain_fringes.png"), scale=5, cols=12, bg="#8a6a8a")
    print(sh.preview_path)
