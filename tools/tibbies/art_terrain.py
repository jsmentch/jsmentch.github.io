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
autotiler that the previews use):
  <set>_n/_e/_s/_w   on a tile whose neighbour on that side is <set>'s terrain
  <set>_ne/.../_sw   on a tile where only the diagonal neighbour is that terrain
  bank_*             same rules, drawn on a water tile next to land; draw the
                     grass fringe over it if the land is grass
Extras beyond the brief:
  <set>_in_ne/_in_nw/_in_se/_in_sw   (grassf, snowf, pinef, sandf, bank)
      inside corner: BOTH neighbours at that corner are the terrain. Draw
      after the two side overlays; it rounds the corner and tidies the lips.
  cliff_base         bottom row of a cliff, darkening toward the ground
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


def grass(variant):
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


for i in range(4):
    sh.add_img("grass_%d" % i, grass(i))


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
    else:
        blob(img, 8, 2, [(1, 3), (0, 5), (0, 4)], D_SOFT)
        blob(img, 2, 9, [(0, 4), (0, 6), (2, 3)], D_SOFT)
        blob(img, 2, 3, [(0, 4), (1, 4)], D_LITE)
        blob(img, 10, 11, [(0, 4), (0, 3)], D_LITE)
        P(img, [(5, 7), (6, 7)], D_DARK)
        P(img, [(5, 6), (6, 6)], D_LITE)
        P(img, [(13, 8)], D_DARK)
        P(img, [(13, 7)], D_LITE)
    return img


sh.add_img("dirt_0", dirt(0))
sh.add_img("dirt_1", dirt(1))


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


for i in range(3):
    sh.add_img("stone_%d" % i, stone(i))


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


def water(f):
    img = blank(T, T, W)
    # slow soft swells that slide one pixel back and forth
    s = (0, 1, 1, 0)[f]
    blob(img, 1 + s, 7, [(1, 5), (0, 7)], W_SOFT)
    blob(img, 9 - s, 14, [(0, 6), (1, 4)], W_SOFT)
    blob(img, 10 + s, 3, [(0, 4)], W_SOFT)
    # darker troughs under the highlights
    hline(img, 3 + s, 4, 4, W_DARK)
    hline(img, 10 - s, 11, 4, W_DARK)
    # highlights: two groups in opposite phase
    dash(img, 2, 3, 4, f, W_LITE, W_GLINT)
    dash(img, 10, 10, 5, f, W_LITE, W_GLINT)
    dash(img, 9, 6, 4, f + 2, W_LITE)
    dash(img, 1, 13, 4, f + 2, W_LITE, W_GLINT)
    return img


for i in range(4):
    sh.add_img("water_%d" % i, water(i))


# ---------------------------------------------------------------------------
# WOOD DECK (planks run left-right)
# ---------------------------------------------------------------------------
WD = C["wd3"]
WD_HI = mix(C["wd3"], C["wd4"], 0.30)
WD_GRAIN = mix(C["wd3"], C["wd2"], 0.35)
WD_GAP = mix(C["wd3"], C["wd2"], 0.90)
WD_END = mix(C["wd2"], C["wd1"], 0.30)


def wood(variant):
    img = blank(T, T, WD)
    planks = [(0, 4), (5, 9), (10, 15)]          # y0..y1, last row is the gap
    joints = [4, None, 11] if variant == 0 else [None, 9, 2]
    for (y0, y1), jx in zip(planks, joints):
        hline(img, 0, y0, T, WD_HI)
        hline(img, 0, y1, T, WD_GAP)
        if jx is not None:
            vline(img, jx, y0, y1 - y0, WD_END)
    grains = [(8, 2, 4), (3, 7, 4), (12, 12, 3)] if variant == 0 else \
             [(3, 2, 4), (11, 7, 3), (5, 13, 4)]
    for x, y, n in grains:
        hline(img, x, y, n, WD_GRAIN)
    return img


sh.add_img("wood_0", wood(0))
sh.add_img("wood_1", wood(1))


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

# Fractured rock. One wrap-around Voronoi of big uneven facets is laid over a
# 3x3 block of tiles (Manhattan distance gives clean 45-degree pixel edges, and
# weighting it makes the facets taller than wide, like a rock face). Each facet
# is lit along its top and left and falls into a dark crack below and to the
# right. Because the pattern only repeats every 48 pixels, it reads as craggy
# stone, not as paving. The game picks the tile from (x % 3, rows down from the lip).
CLIFF_N = 3
CLIFF_PX = CLIFF_N * T


def cliff_block(seed=11, count=24, wy=0.62):
    rnd = random.Random(seed)
    seeds = []
    tries = 0
    while len(seeds) < count and tries < 4000:
        tries += 1
        sx, sy = rnd.randrange(CLIFF_PX), rnd.randrange(CLIFF_PX)
        ok = True
        for (ox, oy, _, _) in seeds:
            dx = min(abs(sx - ox), CLIFF_PX - abs(sx - ox))
            dy = min(abs(sy - oy), CLIFF_PX - abs(sy - oy))
            if dx + wy * dy < 7:
                ok = False
                break
        if ok:
            seeds.append((sx, sy, rnd.choice([0, 0, 0, 1, 1, 2]), rnd.uniform(-1.5, 1.5)))

    def cell(x, y):
        best, bi = 1e9, 0
        for i_, (sx, sy, _, wgt) in enumerate(seeds):
            dx = min(abs(x - sx), CLIFF_PX - abs(x - sx))
            dy = min(abs(y - sy), CLIFF_PX - abs(y - sy))
            d = dx + wy * dy + wgt + i_ * 1e-3
            if d < best:
                best, bi = d, i_
        return bi

    n = CLIFF_PX
    g = [[cell(x, y) for x in range(n)] for y in range(n)]
    img = blank(n, n)
    face = {0: CF12, 1: mix(CF12, CF2, 0.7), 2: mix(CF1, CF12, 0.45)}
    for y in range(n):
        for x in range(n):
            me = g[y][x]
            tone = seeds[me][2]
            below, right = g[(y + 1) % n][x], g[y][(x + 1) % n]
            above, left = g[(y - 1) % n][x], g[y][(x - 1) % n]
            below2, right2 = g[(y + 2) % n][x], g[y][(x + 2) % n]
            c = face[tone]
            if right2 != me or below2 != me:
                c = mix(CF1, CF12, 0.35) if tone != 1 else CF12      # the facet turns away from the light
            if left != me:
                c = CF2                                             # lit left edge
            if above != me:
                c = CF23 if tone != 2 else CF2                      # lit top edge
            if right != me or below != me:
                c = CF01 if (x + 2 * y) % 7 else CF0                # the crack
            img.putpixel((x, y), rgba(c))
    return img


CLIFF_BLOCK = cliff_block()


def cliff_tile(col, row):
    return CLIFF_BLOCK.crop((col * T, row * T, col * T + T, row * T + T))


def cliff_foot(col, row):
    """The bottom row of a cliff: the same rock, settling into shadow where it meets the ground."""
    img = cliff_tile(col, row).copy()
    px_ = img.load()
    for y in range(6, T):
        t = 0.14 if y < 10 else 0.3 if y < 13 else 0.5
        for x in range(T):
            if y < 10 and (x + y) % 2:
                continue
            px_[x, y] = rgba(mix("#%02x%02x%02x" % px_[x, y][:3], CF0, t))
    hline(img, 0, 15, T, mix(CF0, C["outline"], 0.5))
    for x, n in ((1, 2), (6, 3), (12, 2)):
        hline(img, (x + 5 * col) % T, 14, n, mix(CF0, C["g0"], 0.6))
    return img


def cliff_top():
    img = grass(0)
    # the rock's lit top edge along the bottom, grass hanging over it
    hline(img, 0, 15, T, CF3)
    hline(img, 0, 14, T, CF3)
    hline(img, 0, 13, T, CF23)
    for x, n in ((1, 3), (8, 2), (12, 3)):
        hline(img, x, 15, n, CF23)
    prof = [11, 11, 12, 11, 10, 11, 10, 11, 11, 12, 12, 11, 10, 11, 12, 11]
    for x in range(T):
        for y in range(8, prof[x] + 1):
            P(img, [(x, y)], G)
        P(img, [(x, prof[x])], C["g1"])
        P(img, [(x, prof[x] + 1)], C["g0"])                 # the dark underside of the turf
        for y in range(prof[x] + 2, 13):
            P(img, [(x, y)], mix(CF2, C["g0"], 0.45))       # shadow under the turf
    return img


def cliff_end(side):
    """Overlay for the outer end of a cliff: a dark edge and a lit corner."""
    img = blank(T, T)
    x = 0 if side == "w" else T - 1
    inner = 1 if side == "w" else T - 2
    for y in range(T):
        img.putpixel((x, y), rgba(mix(CF0, C["outline"], 0.4)))
        img.putpixel((inner, y), rgba(CF2 if side == "w" else CF01))
    return img


sh.add_img("cliff_face", cliff_tile(0, 0))
for _r in range(CLIFF_N):
    for _c in range(CLIFF_N):
        sh.add_img("cliff_%d_%d" % (_c, _r), cliff_tile(_c, _r))
sh.add_img("cliff_top", cliff_top())
sh.add_img("cliff_base", cliff_foot(0, 1))
for _r in range(1, CLIFF_N):
    for _c in range(CLIFF_N):
        sh.add_img("cliff_%d_%db" % (_c, _r), cliff_foot(_c, _r))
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

SAND_PROFS = {
    "n": [3, 3, 3, 2, 2, 3, 4, 4, 4, 3, 3, 2, 2, 3, 3, 3],
    "s": [3, 3, 4, 4, 4, 3, 3, 2, 2, 3, 3, 4, 4, 3, 3, 3],
    "w": [3, 3, 3, 4, 4, 3, 2, 2, 3, 3, 4, 4, 3, 3, 3, 3],
    "e": [3, 3, 2, 2, 3, 3, 4, 4, 4, 3, 2, 2, 3, 3, 3, 3],
}
sh.add_set(make_fringes("sandf", sh.get("sand_0"), mix(C["sa1"], C["sa0"], 0.45), SAND_PROFS, 3))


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


FRINGE_PRIORITY = ["water", "ice", "dirt", "soil", "stone", "cobble", "wood", "sand", "pine", "grass", "snow"]
FRINGE_OF = {"grass": "grassf", "snow": "snowf", "pine": "pinef", "sand": "sandf"}
LEGEND = {
    "g": "grass", "m": "meadow", "d": "dirt", "w": "water", "s": "sand", "n": "snow", "p": "pine",
    "f": "stone", "c": "cobble", "k": "wood", "o": "soil", "i": "ice",
}
VARIANTS = {
    "grass": [("grass_0", 4), ("grass_1", 3), ("grass_2", 3), ("grass_3", 2)],
    "meadow": [("meadow_0", 1), ("meadow_1", 1), ("meadow_2", 1), ("grass_1", 2)],
    "dirt": [("dirt_0", 3), ("dirt_1", 1)],
    "water": [("water_0", 1)],
    "sand": [("sand_0", 3), ("sand_1", 1)],
    "snow": [("snow_0", 3), ("snow_1", 1)],
    "pine": [("pine_0", 2), ("pine_1", 1)],
    "stone": [("stone_0", 3), ("stone_1", 3), ("stone_2", 1)],
    "cobble": [("cobble_0", 1), ("cobble_1", 1)],
    "wood": [("wood_0", 1), ("wood_1", 1)],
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

    for y in range(h):
        for x in range(w):
            fam = VARIANTS[LEGEND[rows[y][x]]]
            nm = rnd.choices([n for n, _ in fam], [wt for _, wt in fam])[0]
            if nm.startswith("water"):
                nm = "water_%d" % water_frame
            out.alpha_composite(sh.get(nm), (x * T, y * T))
    dirs = {"n": (0, -1), "e": (1, 0), "s": (0, 1), "w": (-1, 0)}
    diag = {"ne": (1, -1), "nw": (-1, -1), "se": (1, 1), "sw": (-1, 1)}

    def overlays(x, y, prefix, test):
        for d, (dx, dy) in dirs.items():
            if test(at(x + dx, y + dy)):
                out.alpha_composite(sh.get("%s_%s" % (prefix, d)), (x * T, y * T))
        for d, (dx, dy) in diag.items():
            if test(at(x + dx, y + dy)) and not test(at(x + dx, y)) and not test(at(x, y + dy)):
                out.alpha_composite(sh.get("%s_%s" % (prefix, d)), (x * T, y * T))
            if inner and test(at(x + dx, y)) and test(at(x, y + dy)):
                out.alpha_composite(sh.get("%s_in_%s" % (prefix, d)), (x * T, y * T))

    for y in range(h):
        for x in range(w):
            me = at(x, y)
            if me == "water":
                overlays(x, y, "bank", lambda k: k not in ("water", "ice", "sand"))
            for terr in FRINGE_PRIORITY:
                if terr not in FRINGE_OF:
                    continue
                if FRINGE_PRIORITY.index(terr) <= FRINGE_PRIORITY.index(me):
                    continue
                if me == "water" and terr != "sand" and not bank_under_fringe:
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
    rnd = random.Random(2)
    w, h = 10, 7
    out = blank(w * T, h * T)
    rows = ["grass", "grass", "cliff_top", "cliff_face", "cliff_face", "cliff_base", "grass"]
    for y, r in enumerate(rows):
        for x in range(w):
            if r == "grass":
                fam = VARIANTS["grass"]
                nm = rnd.choices([n for n, _ in fam], [wt for _, wt in fam])[0]
            else:
                nm = r
                if r in ("cliff_face", "cliff_base"):
                    nm = "cliff_%d_%d%s" % (x % 3, y - 3, "b" if r == "cliff_base" else "")
            out.alpha_composite(sh.get(nm), (x * T, y * T))
    out.alpha_composite(sh.get("shade_0"), (2 * T, 0))
    out.alpha_composite(sh.get("shade_0"), (3 * T, 0))
    out.alpha_composite(sh.get("shade_0"), (2 * T + 8, 6))
    out = out.resize((out.width * scale, out.height * scale), Image.NEAREST)
    out.convert("RGB").save(path)
    return path


REQUIRED = {}
for _n in (["grass_%d" % i for i in range(4)] + ["meadow_%d" % i for i in range(3)] +
           ["dirt_0", "dirt_1", "stone_0", "stone_1", "stone_2", "cobble_0", "cobble_1",
            "sand_0", "sand_1", "snow_0", "snow_1", "ice_0"] +
           ["water_%d" % i for i in range(4)] +
           ["wood_0", "wood_1", "soil_dry", "soil_wet", "pine_0", "pine_1",
            "cliff_face", "cliff_top", "shade_0"] +
           ["%s_%s" % (p, s) for p in ("grassf", "snowf", "pinef", "sandf", "bank")
            for s in ("n", "e", "s", "w", "ne", "nw", "se", "sw")]):
    REQUIRED[_n] = (16, 16)

BASE_TILES = (["grass_%d" % i for i in range(4)] + ["meadow_%d" % i for i in range(3)] +
              ["dirt_0", "dirt_1", "stone_0", "stone_1", "stone_2", "cobble_0", "cobble_1",
               "sand_0", "sand_1", "snow_0", "snow_1", "ice_0"] +
              ["water_%d" % i for i in range(4)] +
              ["wood_0", "wood_1", "soil_dry", "soil_wet", "pine_0", "pine_1", "cliff_face"])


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
        if n in BASE_TILES or n == "cliff_top":
            assert alphas == {255}, "%s has holes" % n
    print("check ok: %d sprites (%d required)" % (len(names), len(REQUIRED)))


if __name__ == "__main__":
    sh.save(scale=4, cols=12)
    check()
    tiles_board(os.path.join(PREV, "terrain_tiles_a.png"),
                ["grass_0", "grass_1", "grass_2", "grass_3", "meadow_0", "meadow_1", "meadow_2",
                 "dirt_0", "dirt_1", "sand_0", "sand_1", "snow_0", "snow_1", "ice_0", "pine_0", "pine_1"],
                cols=4, n=4, scale=3)
    tiles_board(os.path.join(PREV, "terrain_tiles_b.png"),
                ["stone_0", "stone_1", "stone_2", "cobble_0", "cobble_1", "wood_0", "wood_1",
                 "soil_dry", "soil_wet", "water_0", "water_1", "water_2", "water_3", "cliff_face"],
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
    cliff_scene(os.path.join(PREV, "terrain_scene_cliff.png"))
    sh.preview(names=[n for n in sh.names() if "f_" in n or n.startswith("bank") or n == "shade_0"],
               path=os.path.join(PREV, "terrain_fringes.png"), scale=5, cols=12, bg="#8a6a8a")
    print(sh.preview_path)
