"""Little Lions: the `nature` sheet (trees, bushes, rocks, flowers, crops, critters).

Run:  python3 tools/tibbies/art_nature.py
Writes assets/tibbies/img/nature.png + .json and previews in the scratchpad.
"""
import math
import os
import random
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from px import *  # noqa: E402,F401

sh = Sheet("nature")
PV = PREVIEW_DIR

# One shared character -> colour legend for every hand-pixelled grid in this file.
P = {
    "o": C["outline"], "O": C["outline_soft"],
    "a": C["p0"], "b": C["p1"], "c": C["p2"], "d": C["p3"],
    "e": C["g0"], "f": C["g1"], "g": C["g2"], "h": C["g3"], "i": C["g4"],
    "j": C["d0"], "k": C["d1"], "l": C["d2"], "m": C["d3"], "n": C["d4"],
    "p": C["s0"], "q": C["s1"], "r": C["s2"], "s": C["s3"], "t": C["s4"], "u": C["s5"],
    "v": C["wd0"], "w": C["wd1"], "x": C["wd2"], "y": C["wd3"], "z": C["wd4"],
    "A": C["r0"], "B": C["r1"], "C": C["r2"], "D": C["r3"], "E": C["r4"],
    "F": C["y0"], "G": C["y1"], "H": C["y2"], "I": C["y3"], "J": C["y4"],
    "K": C["k0"], "L": C["k1"], "M": C["k2"], "N": C["k3"],
    "Q": C["o0"], "R": C["o1"], "S": C["o2"], "X": C["o3"],
    "T": C["sn0"], "U": C["sn1"], "V": C["sn2"], "W": C["white"],
    "1": C["b0"], "2": C["b1"], "3": C["b2"], "4": C["b3"],
    "5": C["v0"], "6": C["v1"], "7": C["v2"], "8": C["v3"],
    "9": C["cream"], "0": C["black"],
}


def G(text, w=None, h=None, pal=None):
    """Text grid with the shared legend. Rows must all be the same length (catches typos)."""
    rows = [r.strip() for r in text.strip("\n").split("\n") if r.strip() != ""]
    lens = [len(r) for r in rows]
    if len(set(lens)) != 1:
        raise ValueError("ragged grid: %s\n%s" % (lens, "\n".join(rows)))
    p = dict(P)
    if pal:
        p.update(pal)
    return grid(text, p, w, h)


def B(text, w=16, h=16, pal=None):
    """Tight grid seated bottom-centre in a w x h frame."""
    return bottom_align(G(text, pal=pal), w, h)


def centred(img, w=16, h=16, dy=0):
    box = img.getbbox()
    c = img.crop(box)
    out = blank(w, h)
    out.alpha_composite(c, ((w - c.width) // 2, (h - c.height) // 2 + dy))
    return out


def ellipse(img, cx, cy, rx, ry, col):
    for y in range(int(cy - ry - 1), int(cy + ry + 2)):
        for x in range(int(cx - rx - 1), int(cx + rx + 2)):
            nx, ny = (x + 0.5 - cx) / rx, (y + 0.5 - cy) / ry
            if nx * nx + ny * ny <= 1.0:
                put(img, x, y, col)


def is_col(img, x, y, col):
    return 0 <= x < img.width and 0 <= y < img.height and img.getpixel((x, y)) == rgba(col)


def opaque(img, x, y):
    return 0 <= x < img.width and 0 <= y < img.height and img.getpixel((x, y))[3] != 0


def paste(dst, src, x=0, y=0):
    dst.alpha_composite(src, (x, y))
    return dst


def under(top, bottom):
    out = bottom.copy()
    out.alpha_composite(top)
    return out


def bottom_align(img, w, h):
    """Crop to content and re-seat it bottom-centre in a w x h canvas."""
    box = img.getbbox()
    c = img.crop(box)
    out = blank(w, h)
    out.alpha_composite(c, ((w - c.width) // 2, h - c.height))
    return out


# ---------------------------------------------------------------------------
# Foliage: clustered sphere shading (light from the top-left)
# ---------------------------------------------------------------------------
LIGHT = (-0.52, -0.68, 0.52)


def _hash(x, y, seed=0):
    n = (x * 374761393 + y * 668265263 + seed * 1442695041) & 0xFFFFFFFF
    n = ((n ^ (n >> 13)) * 1274126177) & 0xFFFFFFFF
    return ((n ^ (n >> 16)) & 0xFFFF) / 65535.0


def blob_levels(w, h, blobs, thresholds=(0.04, 0.38, 0.66, 0.9), crevice=1.0, glob=0.0, jitter=0.0, seed=0, globx=0.0):
    """blobs: (cx, cy, rx, ry[, zbias[, tag]]). Each clump is lit as a little sphere.
    Returns {(x,y): (level 0..4, tag)}."""
    lv, hz, tg = {}, {}, {}
    ys = [b[1] for b in blobs]
    y0, y1 = min(ys) - 6, max(ys) + 6
    xs = [b[0] for b in blobs]
    x0, x1 = min(xs) - 6, max(xs) + 6
    for y in range(h):
        for x in range(w):
            best = None
            for b in blobs:
                cx, cy, rx, ry = b[:4]
                zb = b[4] if len(b) > 4 else 0.0
                nx, ny = (x + 0.5 - cx) / rx, (y + 0.5 - cy) / ry
                d = nx * nx + ny * ny
                if d <= 1.0:
                    nz = math.sqrt(1.0 - d)
                    z = nz * min(rx, ry) + zb
                    if best is None or z > best[0]:
                        best = (z, nx, ny, nz, b[5] if len(b) > 5 else 0)
            if best is None:
                continue
            z, nx, ny, nz, tag = best
            lum = nx * LIGHT[0] + ny * LIGHT[1] + nz * LIGHT[2]
            lum += glob * (0.5 - (y - y0) / float(y1 - y0))
            lum += globx * (0.5 - (x - x0) / float(x1 - x0))
            if jitter:
                lum += jitter * (_hash(x // 2, y, seed) - 0.5)
            level = 0
            for t in thresholds:
                if lum >= t:
                    level += 1
            lv[(x, y)] = level
            hz[(x, y)] = z
            tg[(x, y)] = tag
    out = {}
    for (x, y), level in lv.items():
        z = hz[(x, y)]
        drop = 0
        for dx, dy in ((-1, -1), (0, -1), (-1, 0)):
            n = hz.get((x + dx, y + dy))
            if n is not None and n - z > crevice:
                drop = max(drop, 2 if n - z > crevice * 2.2 else 1)
        level = max(0, level - drop)
        out[(x, y)] = (level, tg[(x, y)])
    return out


def paint_levels(img, lv, ramps):
    """ramps: one ramp, or {tag: ramp}."""
    for (x, y), (level, tag) in lv.items():
        ramp = ramps[tag] if isinstance(ramps, dict) else ramps
        put(img, x, y, ramp[min(level, len(ramp) - 1)])


TRUNK = G("""
...ovwwvvo..
...ovwwvvo..
...owxwwvo..
...oyxxwvo..
...oyxxwvo..
...oyyxwvo..
...oyxxwvo..
...oyxwwvo..
...oyxxwvo..
...oyxxwvo..
..oyyxxwvo..
..oyxxxwvvo.
.oyyxxwwwvo.
oyyxoxwovvvo
oyxo.oxo.ovo
.oo...o...o.
""")

TRUNK_BIRCH = G("""
...oqrrqqo..
...oqrrqqo..
...orssrqo..
...outtsro..
...oupttro..
...outtsro..
...outtpqo..
...outtsro..
...ouptsro..
...outtsro..
...outtsro..
..ouuttppo..
..outttsrro.
.ouuttsssro.
ouutotsorrro
outo.oto.oro
.oo...o...o.
""")


def broadleaf(blobs, ramps, trunk, seed, ol=None, glob=0.62, jitter=0.16, post=None):
    img = blank(32, 48)
    lv = blob_levels(32, 48, blobs, glob=glob, jitter=jitter, seed=seed, globx=0.4)
    can = blank(32, 48)
    paint_levels(can, lv, ramps)
    if post:
        post(can, lv)
    can = outline(can, ol or C["p0"])
    img.alpha_composite(trunk, (16 - trunk.width // 2, 48 - trunk.height))
    img.alpha_composite(can)
    return img


G_RAMP = [C["p1"], C["g0"], C["g1"], C["g2"], C["g3"]]
G_RAMP_LIGHT = [C["g0"], C["g1"], C["g2"], C["g3"], C["g4"]]
G_RAMP_DARK = [C["p0"], C["p1"], C["g0"], C["g1"], C["g2"]]

tree0_blobs = [
    (16, 18, 11.5, 13, -4),
    (16, 7.5, 6.5, 6),
    (9.5, 10, 6, 5.5), (22.5, 10, 6, 5.5),
    (6.5, 16.5, 5.5, 5.5), (25.5, 16.5, 5.5, 5.5), (13, 14.5, 6, 5.5, 2), (20, 15.5, 6, 5.5, 1.5),
    (6, 23.5, 5, 5), (26, 23.5, 5, 5), (11, 22, 6, 5.5, 2), (17.5, 23, 6, 5.5, 2.5), (23, 23, 5.5, 5, 1.5),
    (9.5, 29, 5.5, 4.5), (16, 30.5, 6, 4.5, 1), (22.5, 29, 5.5, 4.5),
]
sh.add_img("tree_0", broadleaf(tree0_blobs, G_RAMP, TRUNK, seed=3))

tree1_blobs = [
    (16, 17, 9.5, 14, -4),
    (16, 6, 5.5, 5),
    (11, 9.5, 5.5, 5), (21, 9.5, 5.5, 5),
    (8, 15.5, 5, 5.5), (24, 15.5, 5, 5.5), (14, 14, 5.5, 5.5, 2), (19.5, 15, 5.5, 5, 1.5),
    (7.5, 22, 5, 5), (24.5, 22, 5, 5), (12, 21, 5.5, 5, 2), (18, 22, 5.5, 5.5, 2.5),
    (10, 28, 5.5, 4.5), (16, 30, 5.5, 4.5, 1), (22, 28, 5.5, 4.5),
]
sh.add_img("tree_1", broadleaf(tree1_blobs, G_RAMP_LIGHT, TRUNK_BIRCH, seed=11, ol=C["p1"]))

K_RAMP = [C["k0"], C["k1"], C["k2"], C["k3"], C["k3"]]
blossom_blobs = [
    (16, 18, 11.5, 12.5, -4),
    (16, 8, 6.5, 6), (9.5, 11, 6, 5.5), (22.5, 11, 6, 5.5),
    (6.5, 17.5, 5.5, 5.5), (25.5, 17.5, 5.5, 5.5), (16, 17, 7, 6, 1),
    (6.5, 24, 5, 5), (25.5, 24, 5, 5), (12, 24, 6, 5.5, 1), (20, 24.5, 6, 5.5, 1),
    (10, 29.5, 5.5, 4.5), (16, 31, 6, 4, 1), (22, 29.5, 5.5, 4.5),
    # flower trusses (tag 1)
    (16, 5.5, 3.6, 3.2, 5, 1), (9, 8.5, 3.4, 3.0, 5, 1), (22.5, 8.5, 3.6, 3.2, 5, 1),
    (12.5, 12.5, 3.6, 3.2, 6, 1), (19.5, 13, 3.4, 3.0, 6, 1), (5.5, 15, 3.2, 3.0, 5, 1),
    (26.5, 15.5, 3.2, 3.0, 5, 1), (16, 19, 3.8, 3.4, 6, 1), (9.5, 20, 3.4, 3.0, 6, 1),
    (23, 20.5, 3.4, 3.0, 6, 1), (5.5, 23.5, 3.0, 2.8, 5, 1), (13, 26, 3.4, 3.0, 6, 1),
    (20, 27, 3.4, 3.0, 6, 1), (26.5, 25.5, 3.0, 2.8, 5, 1), (9, 30, 3.0, 2.6, 5, 1), (16.5, 31.5, 3.0, 2.4, 5, 1),
    (23, 30.5, 3.0, 2.6, 5, 1),
]
sh.add_img("tree_blossom", broadleaf(blossom_blobs, {0: G_RAMP_DARK, 1: K_RAMP}, TRUNK, seed=5, jitter=0.1))


# ---------------------------------------------------------------------------
# Pines: stacked drooping tiers
# ---------------------------------------------------------------------------
PINE_HI = "#5aa864"  # the pine ramp stops at a mid tone; this is its lit tip


def pine(tiers, seed, snow=False, trunk_top=40, cx=16, ol=None):
    """tiers: top to bottom, (apex_y, base_y, half_width)."""
    rnd = random.Random(seed)
    w, h = 32, 48
    img = blank(w, h)
    DK, SH, MID, LT, HI = C["p0"], C["p1"], C["p2"], C["p3"], PINE_HI
    for y in range(trunk_top, h):
        for x in range(cx - 2, cx + 2):
            put(img, x, y, (C["wd3"], C["wd2"], C["wd1"], C["wd0"])[x - cx + 2])
    put(img, cx - 3, h - 1, C["wd2"])
    put(img, cx + 2, h - 1, C["wd0"])

    def tier_mask(apex, base, hw, phase):
        m = {}
        for x in range(w):
            dx = x + 0.5 - cx
            if abs(dx) > hw + 0.5:
                continue
            edge = abs(dx) / hw
            tooth = (2, 2, 1, 0, 0, 1)[int(x + phase) % 6]
            yb = base - 2.5 * (1 - edge) + tooth
            for y in range(apex, base + 4):
                t = (y - apex + 1.0) / (base - apex + 1.0)
                half = hw * min(1.0, t) ** 0.85 + 0.5
                if abs(dx) <= half and y <= yb:
                    m[(x, y)] = (dx / hw, yb - y)
        return m

    masks = [tier_mask(a, b, hw, i * 3 + seed) for i, (a, b, hw) in enumerate(tiers)]
    for i in range(len(tiers) - 1, -1, -1):
        m = masks[i]
        above = masks[i - 1] if i > 0 else {}
        for (x, y), (u, e) in m.items():
            if (x, y) in above:
                continue
            # depth below the tier above (its shadow)
            d = 99
            for k in (1, 2, 3):
                if (x, y - k) in above:
                    d = k
                    break
            if d <= 2 or (d == 3 and u > 0):
                col = DK
            elif u > 0.75:
                col = DK
            elif u > 0.33:
                col = DK if e < 1.5 else SH
            elif u > -0.12:
                col = SH if e < 1.5 else MID
            else:
                col = HI if e < 2.0 else LT
            put(img, x, y, col)
        # needle strokes, kept sparse
        vis = sorted(k for k in m if k not in above)
        for _ in range(len(vis) // 14):
            x, y = rnd.choice(vis)
            u, e = m[(x, y)]
            cur = img.getpixel((x, y))
            if cur == rgba(LT):
                col = MID
            elif cur == rgba(MID):
                col = LT if u < 0.15 else SH
            elif cur == rgba(SH):
                col = MID
            else:
                continue
            d = -1 if u < 0 else 1
            for k in range(2):
                p = (x + d * k, y + k)
                if p in m and p not in above and img.getpixel(p) == cur:
                    put(img, p[0], p[1], col)
        # lit tips on the upper-left rim
        for (x, y), (u, e) in m.items():
            if (x, y) in above:
                continue
            if u < -0.2 and (x - 1, y) not in m and (x, y - 1) not in m:
                put(img, x, y, HI)
                if (x + 1, y) in m and u < -0.4:
                    put(img, x + 1, y, HI)
        if snow:
            for (x, y), (u, e) in m.items():
                if (x, y) in above:
                    continue
                top = 0
                while (x, y - top - 1) in m and (x, y - top - 1) not in above:
                    top += 1
                wob = (0, 1, 1, 0, -1, 0, 1)[(x * 3 + i) % 7]
                depth = 4 + wob - (2 if u > 0.45 else 0)
                if top < depth and u < 0.78 and e >= 1.5:
                    col = C["sn3"]
                    if u > 0.0:
                        col = C["sn2"]
                    if u > 0.4:
                        col = C["sn1"]
                    if top == depth - 1:
                        col = C["sn1"] if u < 0.4 else C["sn0"]
                    put(img, x, y, col)
    # The needles are edged in the darkest pine green, as the broadleaf canopies are edged in green: a plum line
    # round every pine made the forest look inked beside the other trees. The trunk keeps the plum outline.
    out = outline(img, ol or C["p0"])
    wood = [rgba(C[k]) for k in ("wd0", "wd1", "wd2", "wd3")]
    for y in range(h):
        for x in range(w):
            if img.getpixel((x, y))[3] or not out.getpixel((x, y))[3]:
                continue
            for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                if 0 <= x + dx < w and 0 <= y + dy < h and img.getpixel((x + dx, y + dy)) in wood:
                    put(out, x, y, C["outline"])
                    break
    return out


sh.add_img("pine_0", pine([(2, 12, 5.5), (8, 21, 8.5), (15, 31, 11.5), (24, 41, 14)], seed=1))
sh.add_img("pine_1", pine([(3, 13, 4.5), (9, 20, 7), (15, 28, 9), (22, 36, 11), (30, 43, 12.5)], seed=4,
                          trunk_top=42))
sh.add_img("snow_pine", pine([(2, 12, 5.5), (8, 21, 8.5), (15, 31, 11.5), (24, 41, 14)], seed=2, snow=True))


# ---------------------------------------------------------------------------
# Stump, log
# ---------------------------------------------------------------------------
sh.add_img("stump", B("""
....oooooooo....
..oozzzzzzzzoo..
.ozzzyyyyyyzzyo.
.ozyyxzzzzxyyyo.
.oyzyyxxxxyyzxo.
.owyzzyyyyzyxwo.
.owwxyyyyyxxwvo.
.oxwxxwxxwxwwvo.
.oyxwxxwxwxwvvo.
.oyxwxxwxwwwvvo.
oyyxwxowxwwovvvo
.ooooo.oooo.ooo.
"""))

log = B("""
..ooooooooooooooooooooooooooo.
.ozzzoyyyyyyyyyzyyyyyyyyzyyyyo
ozyyyzoyyxxxxyyyyxxxxxyyyyxxxo
ozyxyyzoxxxxxxxxxxxxxxxxxxxxwo
ozxzxyzoxxwwwxxxxxwwwwxxxxxwwo
oyyxyyzoxxxxxxxwwxxxxxxwwxxxwo
oyzyyyyowwwxxwwwwwwxxwwwwwwwvo
.oyyyyowwwwwwwwwvvwwwwwwvvwvvo
..ooooovvvvvvvvvvvvvvvvvvvvvo.
......ooooooooooooooooooooooo.
""", 32, 16)
# a patch of moss and a knot
for x, y, c in ((18, 7, "g2"), (19, 7, "g3"), (20, 7, "g2"), (21, 7, "g1"), (19, 8, "g1"), (20, 8, "g2"), (21, 8, "g0"),
                (17, 8, "g1"), (13, 10, "wd0"), (14, 10, "wd0"), (13, 11, "wd0"), (26, 7, "g2"), (27, 7, "g1")):
    put(log, x, y, C[c])
sh.add_img("log", log)


# ---------------------------------------------------------------------------
# Bushes
# ---------------------------------------------------------------------------
def bush(blobs, ramp, seed, ol=None, jitter=0.12, glob=0.5):
    img = blank(16, 16)
    lv = blob_levels(16, 16, blobs, glob=glob, jitter=jitter, seed=seed)
    paint_levels(img, lv, ramp)
    return bottom_align(outline(img, ol or C["p0"]), 16, 16)


bush0_blobs = [(8, 9.5, 6.5, 5, -2), (5, 8, 3.6, 3.4), (10.5, 7, 4, 3.6), (7.5, 11, 4.2, 3.2, 1), (12, 10.5, 3, 3)]
bush_a = bush(bush0_blobs, G_RAMP, seed=2)
sh.add_img("bush_0", bush_a)
bush1_blobs = [(8, 10, 6.8, 4.5, -2), (4.5, 9.5, 3.4, 3.2), (8, 7.5, 3.6, 3.4, 1), (11.8, 9.5, 3.4, 3.2),
               (6.5, 11.5, 3.4, 2.8, 1.5), (10, 11.8, 3.2, 2.6, 1)]
sh.add_img("bush_1", bush(bush1_blobs, G_RAMP_DARK, seed=7))

berry_blobs = [(8, 9, 6.8, 5.6, -2), (4.8, 7.5, 3.6, 3.4), (10.5, 6.5, 4, 3.6), (7.5, 11, 4.4, 3.4, 1),
               (12, 10.5, 3.2, 3.2), (7.5, 6, 3.4, 3, 0.5)]
berry_empty = bush(berry_blobs, G_RAMP, seed=9)
sh.add_img("berry_bush_empty", berry_empty)
berry = berry_empty.copy()
for bx, by in ((4, 6), (9, 4), (12, 8), (6, 10), (10, 11), (3, 11)):
    put(berry, bx, by, C["r4"])
    put(berry, bx + 1, by, C["r3"])
    put(berry, bx, by + 1, C["r3"])
    put(berry, bx + 1, by + 1, C["r1"])
sh.add_img("berry_bush", berry)

# ---------------------------------------------------------------------------
# Rocks
# ---------------------------------------------------------------------------
ROCK0 = """
....oooooo....
..oouuuuutoo..
.outttttttsqo.
outtttttssrqqo
osttttsssrrqqo
ossssssrrrrqpo
orsssrrrrrqqpo
.oqrrrrqqqppo.
..oooooooooo..
"""
sh.add_img("rock_0", B(ROCK0))
sh.add_img("rock_1", B("""
......ooo.....
.....outso....
....ouutsro...
....outtsrqo..
...outtssrqo..
...otttsrrqqo.
.oootssrrqqpo.
ouutosrrqqqpo.
ottsroqqqqppo.
.oooooooooooo.
"""))
sh.add_img("snow_rock", B("""
....oooooo....
..ooWWWWWWoo..
.oWWWWWWWWVVo.
oWWWWWWWVVVUUo
oVWWVVUVUUTTqo
ottUssrUTrrqqo
orsssrrrrrqqpo
.oqrrrrqqqppo.
..oooooooooo..
"""))


def boulder():
    from PIL import ImageDraw
    img = blank(32, 24)
    d = ImageDraw.Draw(img)
    top = [(4, 9), (10, 3), (19, 1), (26, 5), (21, 9), (11, 11)]
    left = [(1, 17), (4, 9), (11, 11), (9, 22), (3, 22)]
    front = [(11, 11), (21, 9), (24, 22), (9, 22)]
    right = [(21, 9), (26, 5), (30, 13), (29, 20), (25, 22), (24, 22)]
    d.polygon(left, fill=rgba(C["s3"]))
    d.polygon(front, fill=rgba(C["s2"]))
    d.polygon(right, fill=rgba(C["s1"]))
    d.polygon(top, fill=rgba(C["s4"]))
    # darker foot
    step = {rgba(C["s3"]): C["s2"], rgba(C["s2"]): C["s1"], rgba(C["s1"]): C["s0"]}
    for y in (20, 21, 22):
        for x in range(32):
            c = img.getpixel((x, y))
            if c in step and (y > 20 or x % 3):
                put(img, x, y, step[c])
    # lit ridges where the top plane meets the sides
    d.line([(5, 9), (11, 11)], fill=rgba(C["s5"]))
    d.line([(11, 11), (20, 9)], fill=rgba(C["s5"]))
    d.line([(10, 4), (18, 2)], fill=rgba(C["s5"]))
    # cracks and chips
    for x, y in ((15, 12), (15, 13), (14, 14), (14, 15), (15, 16), (13, 15)):
        put(img, x, y, C["s1"])
    for x, y in ((6, 14), (6, 15), (5, 16), (25, 12), (26, 13), (26, 14), (18, 5), (19, 5), (14, 7)):
        put(img, x, y, C["s2"] if x < 20 else C["s0"])
    for x, y in ((19, 15), (20, 15), (7, 18), (22, 18)):
        put(img, x, y, C["s3"] if x < 21 else C["s2"])
    # moss creeping over the top-left shoulder and the foot
    for x, y, c in ((6, 7, "g2"), (7, 6, "g3"), (8, 5, "g3"), (7, 7, "g2"), (8, 6, "g2"), (9, 5, "g2"), (8, 7, "g1"),
                    (9, 6, "g1"), (6, 8, "g1"), (5, 9, "g1"), (9, 7, "g0"), (10, 5, "g1"),
                    (3, 21, "g1"), (4, 21, "g2"), (5, 22, "g1"), (4, 22, "g0"), (3, 22, "g0"), (6, 22, "g1"),
                    (22, 22, "g0"), (23, 21, "g1"), (23, 22, "g1"), (24, 22, "g0")):
        put(img, x, y, C[c])
    return img


sh.add_img("boulder", bottom_align(outline(boulder()), 32, 24))


# ---------------------------------------------------------------------------
# Flowers
# ---------------------------------------------------------------------------
def fpal(dark, shade, mid, light, centre):
    return {"1": dark, "2": shade, "3": mid, "4": light, "c": centre}


F_DAISY = """
...111.....
..13431....
.1344331...
.134c321...
.1332221...
..12221.11.
...111.1341
....e..14c1
.ff.e..1321
..fee...11.
...e.fg.e..
...eff.fe..
...e...e...
"""
F_TULIP = """
....1.1....
...13131...
...13431...
.1.13331.1.
131.121.131
1341.1.1341
1331.e.1331
.11..e..11.
..e..ef.e..
..ef.e.fe..
.fe.fe..ef.
..e..e..e..
"""
F_CLUSTER = """
.....111....
....13431...
.11.14c41...
1341.321.11.
14c41.e.1341
1321..e.14c1
.11.f.e.1321
..e.fee..11.
..ef.e.f.e..
...e.effe...
...e.e..e...
"""
F_SPIRE = """
...1......
..131.....
..1341....
.13421.1..
.1331.131.
..1341341.
.13421331.
.1331.11..
..11e..e..
.f..e.fe..
.fe.eff...
..feef.e..
...ee..e..
"""
sh.add_img("flower_red", B(F_DAISY, pal=fpal(C["r0"], C["r2"], C["r3"], C["r4"], C["black"])))
sh.add_img("flower_blue", B(F_CLUSTER, pal=fpal(C["b0"], C["b1"], C["b2"], C["b3"], C["y3"])))
sh.add_img("flower_yellow", B(F_TULIP, pal=fpal(C["y0"], C["y2"], C["y3"], C["y4"], C["o1"])))
sh.add_img("flower_white", flip_h(B(F_DAISY, pal=fpal(C["s1"], C["s4"], C["s5"], C["white"], C["y2"]))))
sh.add_img("flower_pink", B(F_SPIRE, pal=fpal(C["k0"], C["k1"], C["k2"], C["k3"], C["y3"])))

# ---------------------------------------------------------------------------
# Tall grass, reeds, lily pads, mushroom, pinecone, fern
# ---------------------------------------------------------------------------
def sway(img, rows):
    """Second frame of a 2-frame sway: every row above each y in `rows` leans 1px further right."""
    out = blank(*img.size)
    for y in range(img.height):
        dx = sum(1 for r in rows if y < r)
        for x in range(img.width):
            c = img.getpixel((x, y))
            if c[3] and 0 <= x + dx < img.width:
                out.putpixel((x + dx, y), c)
    return out


tg = B("""
....i.....i.....
...ih..i..ih..i.
.i.ih.ih.ihh.ih.
.ihihgihgihgihh.
ihhihghhghhghhgi
ihghhghgghgghghh
hhghgghgghgghggh
hgghggfggfgggfgg
.gfggfggffgffgg.
..fff.ffff.fff..
""", 16, 15)
tg0 = blank(16, 16)
tg0.alpha_composite(tg, (0, 0))
tg1 = sway(tg0, [9, 12])
tg1.alpha_composite(tg0.crop((0, 12, 16, 16)), (0, 12))
sh.add_img("tallgrass_0", bottom_align(outline(tg0, C["g0"]), 16, 16))
sh.add_img("tallgrass_1", bottom_align(outline(tg1, C["g0"]), 16, 16))

rd = B("""
....o..........
...oxo....o....
...oxo...oxo...
...owo...oxo.h.
...owo.h.owo.g.
....f..g.owo.g.
.h..f..g..f.hg.
.g..f.hg..f.gf.
.g..f.gf..f.gf.
.gf.f.g..hf.gf.
..g.f.g..gf.g..
..gff.gf.gffg..
..gff.gf.gfgf..
..gffegfegfef..
...eeeeeeeee...
....ee.ee.ee...
""")
sh.add_img("reeds_0", rd)
sh.add_img("reeds_1", sway(rd, [6, 10]))

LILY = """
...eeeeee...
.eeghhhggee.
eghhhggggfee
eghhgggfe...
egggggffee..
efggffffffee
.eeffffffea.
...aaaaaa...
"""
sh.add_img("lilypad", centred(G(LILY), dy=1))
lf = centred(G(LILY), dy=1)
lf.alpha_composite(G("""
..K.K..
.KNKNK.
KNNINMK
.KMMMK.
..KKK..
"""), (3, 3))
sh.add_img("lilypad_flower", lf)

sh.add_img("mushroom", B("""
...oooo.....
..oDEWDo....
.oEDDDDWo...
oDWDDCDDCo..
oCDDCCWCCo..
.ooo99ooo...
...o9no.oo..
...o9noDWCo.
...o99oo9oo.
....oo.oo...
"""))
sh.add_img("pinecone_ground", B("""
...ov...
..ooxoo.
.oyzyxwo
oyxwxwvo
ozyzyxwo
owxwxwvo
.oyzyxvo
..owxvo.
...ooo..
"""))


def fern():
    img = G("""
    ................
    .......hh.......
    ......hggf......
    .......gf.......
    .hh...hggf...hh.
    hggh...gf...hgff
    .hggh.hggf.hgff.
    hhgfgh.gf.hgfgff
    .hggfghggfhgfff.
    ..hgffggfffgff..
    ...hgfggffgff...
    ....gfgfefff....
    .....ffeeff.....
    ......eeee......
    """)
    return bottom_align(outline(img, C["p1"]), 16, 16)


sh.add_img("fern", fern())


# ---------------------------------------------------------------------------
# Crops
# ---------------------------------------------------------------------------
def mound(img, cx=8, w=10, base=31, tall=3):
    """A little heap of garden soil at the foot of a plant."""
    for i in range(tall):
        y = base - i
        half = w / 2.0 - i * 1.2
        for x in range(int(cx - half), int(cx + half)):
            col = C["d1"]
            if i == tall - 1 or x < cx - half + 2:
                col = C["d2"]
            if x >= cx + half - 2 or i == 0:
                col = C["d0"]
            put(img, x, y, col)
    return img


def bean_pole(img, top=1):
    for y in range(top, 31):
        put(img, 7, y, C["wd3"])
        put(img, 8, y, C["wd1"])
    put(img, 7, top, C["wd4"])


BEAN_RAMP = [C["p1"], C["g0"], C["g1"], C["g1"], C["g2"]]
BEAN_BLOBS = [
    (8, 15, 3, 11, -2),
    (8, 4.5, 3.2, 3), (6, 8, 3.2, 3.2), (10.2, 9.5, 3.2, 3.2), (5.8, 13, 3.2, 3.2), (10.4, 15, 3.4, 3.4),
    (5.6, 18, 3.4, 3.4), (10.4, 20.5, 3.4, 3.4), (6, 23, 3.2, 3.2), (9.8, 25.5, 3.2, 2.8),
]


BEAN_RAMP_DEEP = [C["p1"], C["p1"], C["g0"], C["g0"], C["g1"]]


def bean_foliage(blobs, seed=1, ramp=None, jitter=0.12):
    img = blank(16, 32)
    lv = blob_levels(16, 32, blobs, glob=0.3, jitter=jitter, seed=seed)
    paint_levels(img, lv, ramp or BEAN_RAMP)
    return outline(img, C["p0"])


def pod(img, x, y, n, dx=1):
    """A long hanging green bean: 2px wide, bending gently one way, with a 1px tip."""
    D, M, L, HI = C["p0"], C["g2"], C["g3"], C["g4"]
    fill = {}
    bend = int(n * 0.45)
    for i in range(n - 1):
        off = dx if i >= bend else 0
        fill[(x + off, y + i)] = HI if i < (n - 1) * 0.7 else L
        fill[(x + off + 1, y + i)] = L if i < (n - 1) * 0.7 else M
    fill[(x + dx + (1 if dx > 0 else 0), y + n - 1)] = L
    for (px_, py_) in fill:
        for ox, oy in ((-1, 0), (1, 0), (0, 1), (0, -1)):
            put(img, px_ + ox, py_ + oy, D)
    for (px_, py_), c in fill.items():
        put(img, px_, py_, c)
    put(img, x + (0 if dx > 0 else 1), y - 1, C["g1"])
    return img


LEAF = """
.aaa.
aggfa
agffa
.afa.
..a..
"""


def bean(stage):
    img = blank(16, 32)
    if stage == 0:
        mound(img, w=10, tall=3)
        put(img, 6, 29, C["cream"])
        put(img, 9, 30, C["cream"])
        put(img, 7, 28, C["d3"])
        return outline(img, C["wd0"])
    if stage == 1:
        mound(img, w=10, tall=3)
        img = outline(img, C["wd0"])
        img.alpha_composite(G("""
        .aa...aa.
        ahha.ahga
        ahgfaggfa
        .affefea.
        ..aaeaa..
        ...afa...
        ...afa...
        """), (4, 22))
        return img
    mound(img, w=10, tall=2)
    img = outline(img, C["wd0"])
    pole = blank(16, 32)
    bean_pole(pole)
    img.alpha_composite(outline(pole))
    if stage == 2:
        fol = bean_foliage([(8, 20, 1.8, 8, -2), (6, 12.5, 2.5, 2.3), (10, 15.5, 2.7, 2.5), (5.8, 18.5, 2.9, 2.7),
                            (10.2, 21.5, 3.1, 2.9), (6, 25, 3.1, 2.8)], seed=3)
        img.alpha_composite(fol)
        # tendril reaching up the pole
        for x, y in ((8, 9), (9, 8), (9, 7), (8, 6), (7, 5)):
            put(img, x, y, C["g2"])
        put(img, 6, 5, C["g3"])
        put(img, 6, 4, C["g3"])
        return img
    img.alpha_composite(bean_foliage(BEAN_BLOBS, ramp=BEAN_RAMP if stage == 3 else BEAN_RAMP_DEEP,
                                     jitter=0.12 if stage == 3 else 0.0))
    # the pole pokes out above the leaves
    for y in range(0, 4):
        put(img, 6, y, C["outline"])
        put(img, 7, y, C["wd3"] if y else C["wd4"])
        put(img, 8, y, C["wd1"])
        put(img, 9, y, C["outline"])
    put(img, 7, 0, C["outline"])
    put(img, 8, 0, C["outline"])
    put(img, 9, 3, C["g2"])
    put(img, 10, 2, C["g3"])
    if stage == 3:
        for fx, fy in ((5, 7), (11, 9), (7, 12), (4, 14), (11, 15), (8, 18), (4, 19), (11, 21), (7, 24)):
            put(img, fx, fy, C["white"])
            put(img, fx + 1, fy, C["v3"])
            put(img, fx, fy + 1, C["v3"])
            put(img, fx + 1, fy + 1, C["v2"])
        return img
    for x, y, n, dx in ((2, 8, 9, -1), (7, 12, 9, 1), (12, 7, 9, 1), (4, 20, 8, -1), (10, 19, 8, 1)):
        pod(img, x, y, n, dx)
    for lx, ly in ((1, 4), (6, 8), (10, 3), (3, 16), (9, 15)):
        img.alpha_composite(G(LEAF), (lx, ly))
    return img


for i in range(5):
    sh.add_img("bean_%d" % i, bean(i))

def carrot(stage):
    img = blank(16, 16)
    tops = [None, """
    .h...h.
    .gh.hg.
    ..gfg..
    ..fgf..
    ...f...
    """, """
    ..h...h..
    .hg.h.gh.
    h.ghghg.h
    gh.gfg.hg
    .gfgfgfg.
    ..gffgf..
    ...fff...
    """, """
    ..h...h..
    .hg.h.gh.
    h.ghghg.h
    gh.gfg.hg
    .gfgfgfg.
    ..gffgf..
    ...fff...
    """][stage]
    soil = G("""
    .kkk.kkk.
    jkllllkkj
    .jjjjjjj.
    """)
    if stage == 0:
        img.alpha_composite(soil, (3, 13))
        for x, y, c in ((7, 11, "g3"), (9, 11, "g3"), (7, 12, "g2"), (8, 12, "g1"), (9, 12, "g2"), (8, 13, "g1")):
            put(img, x, y, C[c])
        return img
    top = outline(bottom_align(G(tops), 16, 11 if stage == 3 else 13), C["p0"])
    if stage == 3:
        img.alpha_composite(G("""
        .ooooo.
        oXSSRQo
        oSSRRQo
        oSRRQQo
        """), (4, 11))
        img.alpha_composite(G("""
        kk.......kk
        jkk.ooo.kkj
        """), (2, 14))
        img.alpha_composite(top.crop((0, 0, 16, 11)), (0, 1))
    else:
        img.alpha_composite(soil, (3, 13))
        img.alpha_composite(top.crop((0, 0, 16, 13)), (0, 1))
    return img


for i in range(4):
    sh.add_img("carrot_%d" % i, carrot(i))

sh.add_img("pumpkin_0", B("""
.aa...aa.
ahha.ahga
ahgfaggfa
.affefea.
..aaeaa..
.kkkekkk.
jkllllkkj
.jjjjjjj.
"""))
sh.add_img("pumpkin_1", B("""
....aaa.......
...ahhga.aaa..
..ahhggfahhga.
..aggffaahggfa
.aaaffeafgffa.
ahhgaeeeaaffa.
ahggfaeaaeaa..
agffeaea.e....
.aaeeaeeee....
...aaaeaa.....
"""))
sh.add_img("pumpkin_2", B("""
....aaa.......
...ahhga.aaa..
..ahhggfahhga.
..aggffaahggfa
.aaaffeafgffa.
ahhgaeeaoooa..
ahggfaooiIhoo.
agffeaoiIIhhgo
.aaeeaoIIhhgfo
...aaaohhhgffo
.......oooooo.
"""))
sh.add_img("pumpkin_3", B("""
......oo......
..aaa.oeo.....
.ahhgaoeo.....
ahggfaoeooo...
agffaooeoSSoo.
.ooXSSXSSSRRoo
oXXSSXSSSRSRRo
oXSSSXSSRSSRQo
oXSSSXSSRSRRQo
oSSSSRSSRSRQQo
.oSSRRSRRRQQo.
..oooooooooo..
"""))


# sunflowers ---------------------------------------------------------------
def sunflower(stage):
    img = blank(16, 32)
    if stage == 0:
        img.alpha_composite(G("""
        .aa...aa.
        ahha.ahga
        ahgfaggfa
        .affefea.
        ..aaeaa..
        ...afa...
        .kkkfkkk.
        jkllllkkj
        .jjjjjjj.
        """), (4, 23))
        return img
    if stage == 1:
        return bottom_align(G("""
        .....aa.....
        ....ahha....
        ....ahga....
        .aa.afga.aa.
        ahhaafa.ahga
        ahggafaaggfa
        .affefeeffa.
        ..aaafeaaa..
        ....afa.....
        .aaaafa.....
        ahhgafa.aaa.
        ahggfeaahgga
        .afffeaeffa.
        ..aaafeaaa..
        ....afa.....
        ....afa.....
        ..kkkfkkk...
        .jkllllkkj..
        ..jjjjjjj...
        """), 16, 32)
    stem = """
    ....afa.....
    ....afa.....
    .aaaafa.....
    ahhgafa.aaa.
    ahggfea.hgga
    .afffeaaggfa
    ..aaafeeffa.
    ....afeaaa..
    ....afa.....
    .aa.afa.....
    ahhaafa..aa.
    ahggfea.ahga
    .afffeaaggfa
    ..aaafeeffa.
    ....afeaa...
    ....afa.....
    ....afa.....
    ..kkkfkkk...
    .jkllllkkj..
    ..jjjjjjj...
    """
    if stage == 2:
        head = """
        ....aaaa....
        ...aghhga...
        ..aghhgffa..
        ..aghgfgfa..
        ..afgfgfea..
        ...affeea...
        ....aeea....
        """
    else:
        img = bottom_align(G(stem), 16, 32)
        cx, cy = 7.5, 7.0
        hd = blank(16, 32)
        for y in range(0, 15):
            for x in range(0, 16):
                dx, dy = x + 0.5 - cx, y + 0.5 - cy
                r = math.hypot(dx, dy)
                if r > 6.6:
                    continue
                if r <= 3.3:
                    col = C["wd1"]
                    if r > 2.4:
                        col = C["wd0"]
                    if dx + dy < -1.0:
                        col = C["wd2"] if r > 2.4 else C["wd3"]
                    put(hd, x, y, col)
                    continue
                ang = math.atan2(dy, dx)
                frac = (ang / (2 * math.pi) * 12 + 0.5) % 1.0
                if r > 4.6 and (frac < 0.16 or frac > 0.84):
                    continue
                col = C["y2"]
                if dx + dy < -3.0:
                    col = C["y3"]
                if dx + dy < -6.0:
                    col = C["y4"]
                if dx + dy > 4.0:
                    col = C["y1"]
                if r < 4.2:
                    col = C["o1"] if dx + dy > 0 else C["y1"]
                put(hd, x, y, col)
        img.alpha_composite(outline(hd))
        return img
    return bottom_align(G(head + stem), 16, 32)


for i in range(4):
    sh.add_img("sunflower_%d" % i, sunflower(i))

# ---------------------------------------------------------------------------
# Ground marks and little effects
# ---------------------------------------------------------------------------
sh.add_img("dig_spot", centred(G("""
....k.lk.....
..klllkllk.l.
.kllmllkmllk.
kjlkllmlljlk.
.kkljkkljkk..
...kk.jk.....
"""), dy=2))
sh.add_img("hole", centred(G("""
...kllllllk....
.klmmmmmmmmlk..
klmjvvvvvvjmlk.
lmjvoooooovjml.
lmjvoooooovjmlk
klmjvvvvvjjmlkk
.klmmmmmmmlkkk.
...kkkkkkk.k...
"""), dy=2))

SPARK = ["""
.......
.......
...I...
..IWI..
...I...
.......
.......
""", """
...I...
...J...
..IWI..
IJWWWJI
..IWI..
...J...
...I...
""", """
....H....
....I....
.I..J..I.
..J.W.J..
HIJWWWJIH
..J.W.J..
.I..J..I.
....I....
....H....
""", """
.......
.I...I.
..J.J..
...W...
..J.J..
.I...I.
.......
"""]
for i, t in enumerate(SPARK):
    sh.add_img("sparkle_%d" % i, centred(G(t)))

PAW = """
.k.k.
k...k
.kkk.
kkkkk
.kkk.
"""
paws = blank(16, 16)
paws.alpha_composite(G(PAW), (9, 1))
paws.alpha_composite(G(PAW), (2, 9))
sh.add_img("pawprints", paws)
# One small print, for the trail a dog leaves behind: pressed into sand (a shade darker than the sand) and into
# snow (the blue of a snow shadow). up: toes to the north; side: toes to the east (the game flips it for west).
PAW_UP = """
.k.k.
k...k
.kkk.
.kkk.
"""
PAW_SIDE = """
.k.k
kk..
kk.k
.k..
"""
for _n, _c in (("sand", C["sa0"]), ("snow", C["sn0"])):
    up = G(PAW_UP, pal={"k": _c})
    sh.add_img("paw_%s_up" % _n, up, anchor=(2, 2))
    sh.add_img("paw_%s_down" % _n, up.transpose(Image.FLIP_TOP_BOTTOM), anchor=(2, 1))
    sh.add_img("paw_%s_side" % _n, flip_h(G(PAW_SIDE, pal={"k": _c})), anchor=(2, 2))

sh.add_img("dust_0", G("""
................
................
................
................
................
................
................
................
................
................
.....mm.........
....m99m..mm....
...m9nn9mm99m...
...mnnnnmn9nm...
....mmmm.mmm....
................
"""))
sh.add_img("dust_1", G("""
................
................
................
................
................
................
.....mmm........
....m999m..mm...
...m99nn9mm99m..
..m9nnnnnm9nnm..
..mnnnnmmnnnnm..
...mmmm.mmnnm...
.....mm...mm....
...m.......m....
................
................
"""))
sh.add_img("dust_2", G("""
................
................
................
....mm..........
...m99m....mm...
...mnnm...m99m..
....mm....mnnm..
...........mm...
..mm............
.m9nm....m......
.mnnm.......mm..
..mm...m...m9m..
............m...
................
................
................
"""))

# ---------------------------------------------------------------------------
# Critters
# ---------------------------------------------------------------------------
sh.add_img("butterfly_0", G("""
........
.QQ..QQ.
QSXooXSQ
QSSooSSQ
.QXooXQ.
.QQ..QQ.
........
........
"""))
sh.add_img("butterfly_1", G("""
........
..Q..Q..
.QXooXQ.
.QSooSQ.
..QooQ..
..Q..Q..
........
........
"""))
sh.add_img("bird_0", G("""
........
...11...
...121..
..1222..
1222232o
.133333H
..1331..
........
"""))
sh.add_img("bird_1", G("""
........
........
........
1222232o
.133333H
..12221.
...121..
...11...
"""))
sh.add_img("firefly", G("""
.I.
IJI
.I.
"""))
# butterflies in two more colours (same wings): a cabbage white and a little blue
for _n, _pal in (("w", {"Q": C["s3"], "S": C["white"], "X": C["s5"]}), ("b", {"Q": C["b1"], "S": C["b3"], "X": C["b2"]})):
    sh.add_img("butterfly_%s_0" % _n, G("""
    ........
    .QQ..QQ.
    QSXooXSQ
    QSSooSSQ
    .QXooXQ.
    .QQ..QQ.
    ........
    ........
    """, pal=_pal))
    sh.add_img("butterfly_%s_1" % _n, G("""
    ........
    ..Q..Q..
    .QXooXQ.
    .QSooSQ.
    ..QooQ..
    ..Q..Q..
    ........
    ........
    """, pal=_pal))
# the bird at rest (facing right; bird_0/1 are its two wing beats): perched, and dipping to peck
sh.add_img("bird_sit_0", G("""
........
........
....22..
...1232o
..12233H
.122333.
1.1331..
...G.G..
"""))
sh.add_img("bird_sit_1", G("""
........
........
........
...12...
..1222..
.122322o
1.1333H.
...G.G..
"""))

MARMOT_HEAD = """
...oo......oo...
..owwoooooowwo..
..owkllllllkwo..
..oklmmmmmmlko..
..olm0mmmm0mlo..
..olm0mnnm0mlo..
..olmnn00nnmlo..
..oklnnWWnnlko..
...oklnnnnlko...
"""
MARMOT_BODY = """
.okllnn99nnllko.
.oklonn99nnolko.
.okllnn99nnllko.
.okklnn99nnlkko.
.ookklnnnnlkkoo.
..oooooooooooo..
"""
m0 = blank(16, 16)
m0.alpha_composite(G(MARMOT_BODY), (0, 10))
m0.alpha_composite(G(MARMOT_HEAD), (0, 1))
sh.add_img("marmot_0", m0)
m1 = blank(16, 16)
m1.alpha_composite(G(MARMOT_BODY), (0, 10))
m1.alpha_composite(G(MARMOT_HEAD), (0, 2))
sh.add_img("marmot_1", m1)

# The marmot's burrow, in the snow beside its rock: a ring of dug earth round a dark mouth, wider than the
# marmot, so that the earth shows either side of it. `burrow` lies on the ground; `burrow_lip` is its near edge alone, drawn again over the marmot so
# that it stands in the mouth and drops down behind the lip.
BURROW = """
......VmmmmmmmmmmmmV....
....VmmllllllllllllmmV..
...VmlkooooooooooooklmV.
..VmllkooooooooooookllmV
..VmllkooooooooooookllmV
..VmmllkkkkkkkkkkkkllmmV
...VVmmmVmmmmmmmmVmmmVV.
"""
bw = blank(24, 16)
bw.alpha_composite(G(BURROW), (0, 9))
sh.add_img("burrow", bw)
bl = blank(24, 16)
bl.alpha_composite(G("\n".join(BURROW.strip("\n").split("\n")[5:])), (0, 14))
sh.add_img("burrow_lip", bl)

# The bramble at the far edge of the forest, with somebody caught in it. `bramble` is the bush, with a dark
# hollow in the middle where a small dog fits; `bramble_front` is the thorny canes that cross in front of
# whoever is in the hollow (drawn over them, and gone once they are cut).
def _bramble():
    import random
    from PIL import ImageDraw
    rnd = random.Random(11)
    W_, H_ = 32, 24
    K = {k: rgba(C[k]) for k in ("g0", "g1", "g2", "g3", "g4", "v0", "v1", "wd0", "wd1", "wd3", "outline")}
    def outline(img):
        px = img.load(); out = img.copy(); po = out.load()
        for y in range(H_):
            for x in range(W_):
                if px[x, y][3]:
                    continue
                for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                    xx, yy = x + dx, y + dy
                    if 0 <= xx < W_ and 0 <= yy < H_ and px[xx, yy][3]:
                        po[x, y] = K["outline"]; break
        return out
    bush = blank(W_, H_)
    d = ImageDraw.Draw(bush)
    blobs = [(2, 9, 13, 22), (8, 3, 22, 22), (18, 8, 29, 22)]
    for b in blobs:
        d.ellipse(b, fill=K["g1"])
    for (x0, y0, x1, y1) in blobs:
        d.ellipse((x0 + 1, y0 + 1, x1 - 3, y1 - 5), fill=K["g2"])
    px = bush.load()
    for _ in range(70):   # leaves catching the light, top and left
        x, y = rnd.randrange(3, 29), rnd.randrange(3, 17)
        if px[x, y][3] and px[x, y] == K["g2"]:
            px[x, y] = K["g3"]
            if rnd.random() < 0.3 and px[x - 1, y][3]:
                px[x - 1, y] = K["g4"]
    for (x, y) in ((6, 13), (24, 12), (12, 6), (19, 7), (27, 17), (4, 18)):   # blackberries
        if px[x, y][3]:
            px[x, y] = K["v1"]; px[x + 1, y] = K["v0"] if px[x + 1, y][3] else px[x + 1, y]
    # the hollow
    d.ellipse((10, 8, 21, 26), fill=K["outline"])
    d.ellipse((11, 10, 20, 26), fill=K["wd1"])
    for (x, y) in ((12, 12), (19, 14), (13, 17), (18, 19)):
        px[x, y] = K["wd0"]
    bush = outline(bush)
    sh.add_img("bramble", bush)
    front = blank(W_, H_)
    fp = front.load()
    def cane(pts, thorn):
        for i in range(len(pts) - 1):
            (x0, y0), (x1, y1) = pts[i], pts[i + 1]
            n = max(abs(x1 - x0), abs(y1 - y0), 1)
            for k in range(n + 1):
                x = round(x0 + (x1 - x0) * k / n); y = round(y0 + (y1 - y0) * k / n)
                fp[x, y] = K["wd1"]
                if y + 1 < H_ and not fp[x, y + 1][3]:
                    fp[x, y + 1] = K["wd0"]
                if thorn and k % 4 == 2 and y - 1 >= 0:
                    fp[x, y - 1] = K["wd3"]
    cane([(7, 22), (11, 17), (16, 15), (21, 16), (25, 21)], True)
    cane([(9, 14), (13, 18), (18, 20), (23, 18)], True)
    cane([(20, 12), (17, 16), (14, 21), (12, 23)], False)
    for (x, y) in ((10, 16), (22, 15), (15, 19), (19, 21), (12, 21), (24, 19)):   # a leaf or two on the canes
        fp[x, y] = K["g2"]; fp[x + 1, y] = K["g1"]
    sh.add_img("bramble_front", front)
_bramble()


YAK_HEAD = """
......oooooooo..
.....oxxxxxwwwo.
....oxyyxxxxwwwo
...oxxyxxxxwwwwo
..oxxxxxxxwwwwwo
..oxxxxxxxwwwwvo
.oxxW0xxxwwwwwvo
.oxx00xxxwwwwvvo
oxxxxxxxwwwwwvvo
oxxxxxxwwwwwvvo.
oxxxxxwwwwwvvvo.
otsxxxwwwwvvvo..
ottsxxwwwvvvo...
otptssxwwvvo....
otttssswvvo.....
ottttssvoo......
.ooooooo........
"""


def yak(frame):
    """48x36: as tall at the hump as a grown person, and the biggest animal in the valley."""
    V, W_, X_, Y_ = C["wd0"], C["wd1"], C["wd2"], C["wd3"]
    YW, YH = 48, 36
    body = blank(YW, YH)
    for lx in (15, 21, 33, 39):
        rect(body, lx, 24, lx + 3, 32, V)
        rect(body, lx, 33, lx + 3, 34, C["s0"])
        rect(body, lx, 29, lx, 31, W_)
    ellipse(body, 27.5, 14.5, 16, 10.5, W_)
    ellipse(body, 18.5, 9.5, 8.5, 7.5, W_)
    ellipse(body, 37.5, 14.5, 7.5, 9.5, W_)
    for x in range(12, 44):
        bottom = 27 + (1, 3, 2, 0, 2, 3, 1, 0, 2, 3, 1)[x % 11]
        for y in range(15, bottom + 1):
            put(body, x, y, W_)
    # light along the back, a dark hanging skirt, loose strands between
    for y in range(YH):
        for x in range(10, YW):
            if not is_col(body, x, y, W_):
                continue
            hsh = _hash(x, 0, 5)
            top = 0
            while opaque(body, x, y - top - 1):
                top += 1
            if y >= 20 + int(hsh * 4):
                put(body, x, y, V)
            elif top < 3 + int(hsh * 4) and x < 38:
                put(body, x, y, X_)
            elif x > 37 + int(_hash(y, 3, 5) * 3) and y > 11 + (x % 3):
                put(body, x, y, V)
    for x in range(12, 44):
        if _hash(x, 1, 9) > 0.6:
            for y in range(20, 26 + int(_hash(x, 2, 9) * 4)):
                if is_col(body, x, y, V):
                    put(body, x, y, W_)
    for x in range(14, 37):                      # a few shaggy locks on the flank
        if _hash(x, 7, 3) > 0.78:
            y0 = 11 + int(_hash(x, 8, 3) * 6)
            for y in range(y0, y0 + 3):
                if is_col(body, x, y, W_):
                    put(body, x, y, V)
    for x, y in ((14, 5), (15, 4), (16, 3), (17, 3), (18, 3), (19, 3), (16, 4), (22, 4), (23, 4), (24, 5), (13, 6)):
        if opaque(body, x, y):
            put(body, x, y, Y_)
    # saddle blanket, monastery colours
    for x in range(24, 33):
        top = 0
        while not opaque(body, x, top):
            top += 1
        for i in range(9):
            col = C["r2"]
            if i == 0 or x in (24, 32):
                col = C["y2"]
            elif i == 4:
                col = C["y3"] if x % 2 else C["b2"]
            elif i == 8:
                col = C["y2"] if x % 2 else C["r1"]
            elif x > 29:
                col = C["r1"]
            put(body, x, top + i, col)
    # tail with a swishing tuft
    for y in range(12, 21):
        put(body, 45, y, W_)
    tx = 45 + frame
    for y in range(21, 29):
        put(body, tx - 1, y, V)
        put(body, tx, y, W_ if y < 26 else V)
    img = outline(body)
    hd = frame
    far = blank(YW, YH)
    for x, y in ((11, 14), (12, 14), (12, 13), (13, 13), (13, 12), (14, 12), (14, 11), (14, 10), (15, 10), (15, 9),
                 (15, 8), (15, 7), (14, 6), (13, 5)):
        put(far, x, y + hd, C["d4"])
    img.alpha_composite(outline(far))
    img.alpha_composite(G(YAK_HEAD), (0, 14 + hd))
    near = blank(YW, YH)
    for x, y in ((6, 13), (5, 13), (5, 12), (4, 12), (4, 11), (3, 11), (3, 10), (2, 10), (3, 9), (2, 9), (2, 8),
                 (2, 7), (3, 6), (4, 5)):
        put(near, x, y + hd, C["cream"])
    for x, y in ((6, 14), (7, 14), (7, 13)):
        put(near, x, y + hd, C["d4"])
    img.alpha_composite(outline(near))
    return img


sh.add_img("yak_0", yak(0))
sh.add_img("yak_1", yak(1))


# ---------------------------------------------------------------------------
REQUIRED = {}


def need(names, w, h):
    for n in names.split():
        REQUIRED[n] = (w, h)


need("pine_0 pine_1 tree_0 tree_1 tree_blossom snow_pine", 32, 48)
need("stump", 16, 16)
need("log", 32, 16)
need("bush_0 bush_1 berry_bush berry_bush_empty rock_0 rock_1 snow_rock", 16, 16)
need("boulder", 32, 24)
need("flower_red flower_blue flower_yellow flower_white flower_pink tallgrass_0 tallgrass_1 reeds_0 reeds_1 "
     "lilypad lilypad_flower mushroom pinecone_ground fern", 16, 16)
need("bean_0 bean_1 bean_2 bean_3 bean_4", 16, 32)
need("carrot_0 carrot_1 carrot_2 carrot_3 pumpkin_0 pumpkin_1 pumpkin_2 pumpkin_3", 16, 16)
need("sunflower_0 sunflower_1 sunflower_2 sunflower_3", 16, 32)
need("dig_spot hole sparkle_0 sparkle_1 sparkle_2 sparkle_3 pawprints dust_0 dust_1 dust_2", 16, 16)
need("butterfly_0 butterfly_1 bird_0 bird_1", 8, 8)
need("butterfly_w_0 butterfly_w_1 butterfly_b_0 butterfly_b_1 bird_sit_0 bird_sit_1", 8, 8)
need("paw_sand_up paw_sand_down paw_snow_up paw_snow_down", 5, 4)
need("paw_sand_side paw_snow_side", 4, 4)
need("firefly", 3, 3)
need("yak_0 yak_1", 48, 36)
need("marmot_0 marmot_1", 16, 16)
need("burrow burrow_lip", 24, 16)
need("bramble bramble_front", 32, 24)


def check():
    have = {n: im.size for n, im, _ in sh.sprites}
    missing = [n for n in REQUIRED if n not in have]
    wrong = ["%s is %dx%d, want %dx%d" % ((n,) + have[n] + REQUIRED[n]) for n in REQUIRED
             if n in have and have[n] != REQUIRED[n]]
    bad_alpha = []
    for n, im, _ in sh.sprites:
        a = im.getchannel("A").getextrema()
        hist = im.getchannel("A").histogram()
        if sum(hist[1:255]) != 0:
            bad_alpha.append(n)
    assert not missing, "missing sprites: %s" % missing
    assert not wrong, "wrong sizes: %s" % wrong
    assert not bad_alpha, "semi-transparent pixels in: %s" % bad_alpha
    print("check ok: %d required sprites present, %d total" % (len(REQUIRED), len(have)))


GROUPS = {
    "trees": ["pine_0", "pine_1", "snow_pine", "tree_0", "tree_1", "tree_blossom"],
    "props": ["stump", "log", "bush_0", "bush_1", "berry_bush", "berry_bush_empty", "rock_0", "rock_1", "snow_rock",
              "boulder", "yak_0", "yak_1"],
    "small": ["flower_red", "flower_blue", "flower_yellow", "flower_white", "flower_pink", "tallgrass_0",
              "tallgrass_1", "reeds_0", "reeds_1", "lilypad", "lilypad_flower", "mushroom", "pinecone_ground", "fern",
              "marmot_0", "marmot_1", "burrow", "burrow_lip", "bramble", "bramble_front", "dig_spot", "hole", "pawprints", "dust_0", "dust_1", "dust_2", "sparkle_0",
              "sparkle_1", "sparkle_2", "sparkle_3", "butterfly_0", "butterfly_1", "bird_0", "bird_1", "firefly",
              "butterfly_w_0", "butterfly_w_1", "butterfly_b_0", "butterfly_b_1", "bird_sit_0", "bird_sit_1",
              "paw_sand_up", "paw_sand_down", "paw_sand_side", "paw_snow_up", "paw_snow_down", "paw_snow_side"],
    "crops": ["bean_0", "bean_1", "bean_2", "bean_3", "bean_4", "sunflower_0", "sunflower_1", "sunflower_2",
              "sunflower_3", "carrot_0", "carrot_1", "carrot_2", "carrot_3", "pumpkin_0", "pumpkin_1", "pumpkin_2",
              "pumpkin_3"],
}


def scene():
    ter = load_sheet("terrain")
    rnd = random.Random(7)
    fallback = noise_tile([C["g2"], C["g1"], C["g3"]], [14, 1, 1], seed=1)

    def ground(tx, ty):
        if 8 <= tx <= 14 and 6 <= ty <= 8:
            return ter.get("soil_wet" if (tx + ty) % 2 else "soil_dry", blank(16, 16, C["d1"]))
        if tx >= 15 and ty <= 3:
            return ter.get("pine_0", blank(16, 16, C["p1"]))
        if tx >= 15 and ty >= 7:
            return ter.get("water_0", blank(16, 16, C["w2"]))
        if tx <= 3 and ty >= 7:
            return ter.get("snow_0", blank(16, 16, C["sn2"]))
        k = (tx * 7 + ty * 13) % 9
        return ter.get("grass_%d" % (k if k < 4 else 0), fallback)

    g = sh.get
    T = 16
    parts = [
        (g("tree_0"), 1.5 * T, 3 * T), (g("tree_1"), 3.6 * T, 2.6 * T), (g("tree_blossom"), 5.8 * T, 3.2 * T),
        (g("tree_0"), 8 * T, 2.4 * T), (g("pine_0"), 16 * T, 3 * T), (g("pine_1"), 17.6 * T, 3.6 * T),
        (g("pine_0"), 19 * T, 2.6 * T), (g("fern"), 15.5 * T, 3.8 * T), (g("mushroom"), 18.5 * T, 3.9 * T),
        (g("pinecone_ground"), 16.8 * T, 3.9 * T),
        (g("snow_pine"), 1.4 * T, 9.6 * T), (g("snow_rock"), 3 * T, 9.9 * T), (g("snow_pine"), 2.8 * T, 8 * T),
        (g("bush_0"), 0.6 * T, 4.4 * T), (g("bush_1"), 4.6 * T, 4.2 * T), (g("berry_bush"), 7 * T, 4.4 * T),
        (g("berry_bush_empty"), 10 * T, 3.4 * T), (g("rock_0"), 11.5 * T, 3.5 * T), (g("rock_1"), 12.8 * T, 4.3 * T),
        (g("boulder"), 13 * T, 2.6 * T), (g("stump"), 2.6 * T, 4.6 * T), (g("log"), 5.6 * T, 5.5 * T),
        (g("flower_red"), 1.5 * T, 5.8 * T), (g("flower_blue"), 2.6 * T, 6.2 * T), (g("flower_yellow"), 3.7 * T, 5.7 * T),
        (g("flower_white"), 7.6 * T, 5.9 * T), (g("flower_pink"), 8.5 * T, 5.3 * T),
        (g("tallgrass_0"), 11 * T, 5 * T - 1), (g("tallgrass_1"), 12 * T, 5 * T - 1), (g("tallgrass_0"), 11.5 * T, 5.5 * T),
        (g("yak_0"), 6 * T, 8.4 * T), (g("yak_1"), 5.6 * T, 10.8 * T), (g("marmot_0"), 8.2 * T, 10 * T),
        (g("dig_spot"), 10.5 * T, 10 * T - 1), (g("hole"), 11.5 * T, 10 * T - 1), (g("pawprints"), 12.5 * T, 10 * T - 1),
        (g("sparkle_2"), 10.5 * T, 9.6 * T), (g("dust_1"), 13.5 * T, 10 * T - 1), (g("butterfly_0"), 8 * T, 5 * T),
        (g("bird_0"), 10 * T, 1 * T), (g("firefly"), 14.2 * T, 4.5 * T),
        (g("reeds_0"), 15.5 * T, 8 * T - 1), (g("reeds_1"), 15.5 * T, 9 * T - 1), (g("lilypad"), 17.5 * T, 9 * T - 1),
        (g("lilypad_flower"), 18.5 * T, 10 * T - 1), (g("lilypad"), 16.5 * T, 11 * T - 1),
    ]
    rows = [["bean_0", "bean_1", "bean_2", "bean_3", "bean_4", "pumpkin_0", "pumpkin_1"],
            ["sunflower_0", "sunflower_1", "sunflower_2", "sunflower_3", "pumpkin_2", "pumpkin_3", "bean_4"],
            ["carrot_0", "carrot_1", "carrot_2", "carrot_3", "bean_4", "bean_4", "bean_3"]]
    for j, row in enumerate(rows):
        for i, n in enumerate(row):
            parts.append((g(n), (8.5 + i) * T, (7 + j) * T - 1))
    scene_preview(os.path.join(PV, "nature_scene.png"), 20, 11, ground, parts, scale=4)


def previews():
    sh.preview(names=GROUPS["trees"], path=os.path.join(PV, "nature_trees.png"), scale=6, cols=6)
    sh.preview(names=GROUPS["props"], path=os.path.join(PV, "nature_props.png"), scale=7, cols=4)
    sh.preview(names=GROUPS["small"], path=os.path.join(PV, "nature_small.png"), scale=8, cols=7)
    sh.preview(names=GROUPS["crops"], path=os.path.join(PV, "nature_crops.png"), scale=6, cols=9, bg="#8f5f3d")


if __name__ == "__main__":
    strict = "--wip" not in sys.argv
    sh.save(preview=False)
    previews()
    scene()
    if strict:
        check()
