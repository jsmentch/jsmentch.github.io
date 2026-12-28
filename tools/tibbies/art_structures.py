"""Little Lions: `structures` sheet (monastery, village, cozy props).

Run:  python3 tools/tibbies/art_structures.py
Writes assets/tibbies/img/structures.png + .json and previews under the
scratchpad preview dir.
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from px import *  # noqa: E402,F401
from PIL import ImageDraw  # noqa: E402

sh = Sheet("structures")
PV = PREVIEW_DIR


# ---------------------------------------------------------------------------
# small drawing helpers (palette keys or hex accepted everywhere)
# ---------------------------------------------------------------------------
def K(c):
    return C.get(c, c)


def pal(spec):
    """'o=outline a=wd1' -> {'o': '#..', 'a': '#..'}"""
    out = {}
    for kv in spec.split():
        k, v = kv.split("=")
        out[k] = K(v)
    return out


def P(im, x, y, c):
    put(im, x, y, K(c))


def R(im, x0, y0, x1, y1, c):
    rect(im, x0, y0, x1, y1, K(c))


def Hl(im, x0, x1, y, c):
    rect(im, x0, y, x1, y, K(c))


def Vl(im, x, y0, y1, c):
    rect(im, x, y0, x, y1, K(c))


def ell(im, cx, cy, rx, ry, c):
    """Filled ellipse, centre may be .5 for even sizes."""
    for y in range(int(cy - ry - 1), int(cy + ry + 2)):
        for x in range(int(cx - rx - 1), int(cx + rx + 2)):
            if ((x - cx) / float(rx)) ** 2 + ((y - cy) / float(ry)) ** 2 <= 1.0:
                P(im, x, y, c)


def poly(im, pts, c):
    ImageDraw.Draw(im).polygon(pts, fill=rgba(K(c)))


def line(im, x0, y0, x1, y1, c):
    ImageDraw.Draw(im).line((x0, y0, x1, y1), fill=rgba(K(c)))


def opaque(im, x, y):
    return 0 <= x < im.width and 0 <= y < im.height and im.getpixel((x, y))[3] != 0


def paste(dst, src, x, y):
    sx, sy = max(-x, 0), max(-y, 0)
    if sx < src.width and sy < src.height:
        dst.alpha_composite(src, (max(x, 0), max(y, 0)), (sx, sy))


def G(text, spec, w=None, h=None):
    return grid(text, pal(spec), w, h)


def ol(im, c="outline"):
    return outline(im, K(c))


def ground_shadow(im, x0, x1, y=None, c="outline_soft"):
    """Replace the bottom outline row between x0..x1 with a soft contact line."""
    y = im.height - 1 if y is None else y
    for x in range(x0, x1 + 1):
        P(im, x, y, c)


# ---------------------------------------------------------------------------
# shared little motifs
# ---------------------------------------------------------------------------
LION = G("""
..mmmmm..
.mfmmmfm.
mmfffffmm
mfefffefm
mmfffffmm
mmfwnwfmm
.mmwwwmm.
..mmmmm..
""", "m=o1 f=y3 e=r0 n=r0 w=y4")

LION_BIG = G("""
...mmmmm...
.mmmmmmmmm.
.mffmmmffm.
mmfffffffmm
mmfefffefmm
mmfffffffmm
mmffwnwffmm
.mmfwwwfmm.
.mmmfffmmm.
...mmmmm...
""", "m=o1 f=y3 e=r0 n=r0 w=y4")


def medallions(im, x0, x1, y, step=6, c="y2", hi="y4"):
    """Row of 2x2 gold dots (the white/gold circles of a Tibetan frieze)."""
    x = x0
    while x + 1 <= x1:
        R(im, x, y, x + 1, y + 1, c)
        P(im, x, y, hi)
        x += step


def maroon_band(im, x0, x1, y0, y1, dots=True, step=4, phase=1):
    R(im, x0, y0, x1, y1, "r1")
    Hl(im, x0, x1, y0, "r2")
    Hl(im, x0, x1, y1, "r0")
    if dots:
        ym = (y0 + y1) // 2
        for x in range(x0 + phase, x1, step):
            R(im, x, ym, x + 1, ym + 1, "y2")
            P(im, x, ym, "y4")


# ---------------------------------------------------------------------------
# MONASTERY WALL (tiles; no outline, they repeat left-right)
# ---------------------------------------------------------------------------
def plaster_courses(im, y0, y1, phase=0):
    """Whitewashed block courses, 8px tall. phase 0: course starting at a
    multiple of 16 has its joint at x=15, the next at x=7."""
    for y in range(y0, y1 + 1):
        for x in range(16):
            P(im, x, y, "pl2")
    for y in range(y0, y1 + 1):
        cy = (y + phase * 8) % 16
        course = cy // 8          # 0 or 1
        row = cy % 8
        jx = 15 if course == 0 else 7
        if row == 7:
            for x in range(16):
                P(im, x, y, "pl1")
        elif row == 0:
            for x in range(16):
                if x != jx:
                    P(im, x, y, "pl3")
        else:
            P(im, jx, y, "pl1")


def make_wall_face():
    im = blank(16, 16)
    plaster_courses(im, 0, 15)
    # whitewash: break up the lines a bit so it is plaster, not brick
    for x, y in ((3, 7), (4, 7), (11, 15), (12, 15), (13, 15)):
        P(im, x, y, "pl2")
    for x, y in ((15, 2), (7, 12)):
        P(im, x, y, "pl2")
    for x, y in ((5, 3), (10, 11), (2, 12)):
        P(im, x, y, "pl3")
    for x, y in ((12, 4), (3, 10)):
        P(im, x, y, "pl1")
    return im


def make_wall_face_top():
    im = blank(16, 16)
    plaster_courses(im, 0, 15)
    # lip under the parapet
    Hl(im, 0, 15, 0, "pl3")
    Hl(im, 0, 15, 1, "pl1")
    # maroon trim band with gold dots
    maroon_band(im, 0, 15, 2, 8, step=4, phase=1)
    Hl(im, 0, 15, 9, "y1")
    Hl(im, 0, 15, 10, "pl0")
    for x in range(16):
        P(im, x, 11, "pl1" if x % 16 in (7,) else "pl2")
    return im


def make_wall_face_base():
    im = blank(16, 16)
    plaster_courses(im, 0, 15)
    # footing: darker fitted stones
    Hl(im, 0, 15, 7, "pl0")
    R(im, 0, 8, 15, 15, "s2")
    # stones: row 1 (y8..11) joints at x=5, 11 ; row 2 (y12..15) joints at x=2, 9
    Hl(im, 0, 15, 8, "s3")
    Hl(im, 0, 15, 11, "s1")
    Hl(im, 0, 15, 12, "s2")
    Hl(im, 0, 15, 15, "s0")
    R(im, 0, 13, 15, 14, "s1")
    Hl(im, 0, 15, 12, "s2")
    for x in (5, 11):
        Vl(im, x, 8, 10, "s1")
    for x in (2, 9):
        Vl(im, x, 12, 14, "s0")
    for x, y in ((1, 9), (7, 9), (13, 9)):
        P(im, x, y, "s3")
    for x, y in ((5, 13), (12, 13)):
        P(im, x, y, "s2")
    return im


def make_wall_top():
    """The lookout walk along the top of the wall: big flags of the wall's own warm stone, a step darker than
    its plaster, so it does not read as more of the grey courtyard paving beside it."""
    im = blank(16, 16, C["pl1"])
    # big flagstones, two rows, offset joints
    for y in (7, 15):
        Hl(im, 0, 15, y, "pl0")
    Vl(im, 15, 0, 6, "pl0")
    Vl(im, 7, 8, 14, "pl0")
    for x in range(0, 15):
        P(im, x, 0, "pl2")
    for x in list(range(0, 7)) + list(range(8, 16)):
        P(im, x, 8, "pl2")
    for x, y in ((4, 3), (11, 4), (2, 11), (12, 12)):
        P(im, x, y, "pl2")
    for x, y in ((9, 2), (5, 12), (13, 10)):
        P(im, x, y, "pl0")
    return im


def make_wall_crenel():
    im = blank(16, 8)
    # low parapet all along: top face + front
    Hl(im, 0, 15, 4, "outline_soft")
    Hl(im, 0, 15, 5, "pl3")
    R(im, 0, 6, 15, 7, "pl2")
    # merlon x3..12
    R(im, 3, 0, 12, 7, "pl2")
    Hl(im, 3, 12, 0, "outline_soft")
    R(im, 3, 1, 12, 2, "pl3")
    Vl(im, 2, 0, 4, "outline_soft")
    Vl(im, 13, 0, 4, "outline_soft")
    Hl(im, 3, 12, 3, "pl1")
    Vl(im, 12, 3, 7, "pl1")
    return im


sh.add_img("wall_top", make_wall_top())
sh.add_img("wall_crenel", make_wall_crenel())
sh.add_img("wall_face_top", make_wall_face_top())
sh.add_img("wall_face", make_wall_face())
sh.add_img("wall_face_base", make_wall_face_base())


def make_wall_stairs():
    im = blank(16, 48)
    R(im, 0, 0, 15, 47, "s3")
    # 8 steps of 6px: 3 tread + 3 riser
    for i in range(8):
        y = i * 6
        R(im, 2, y, 13, y + 3, "s4")
        Hl(im, 2, 13, y, "s5")
        R(im, 2, y + 4, 13, y + 5, "s2")
        Hl(im, 2, 13, y + 5, "s1")
        # shadow from the left cheek
        R(im, 2, y + 1, 3, y + 3, "s3")
        R(im, 2, y + 4, 3, y + 5, "s1")
    # cheeks
    for x in (0, 15):
        Vl(im, x, 0, 47, "outline_soft")
    Vl(im, 1, 0, 47, "pl1")
    Vl(im, 14, 0, 47, "pl3")
    Hl(im, 0, 15, 47, "s0")
    return im


sh.add_img("wall_stairs", make_wall_stairs())


def make_gate():
    im = blank(48, 64)
    # tower body
    R(im, 0, 8, 47, 63, "pl2")
    for y in range(22, 64):
        cy = y % 16
        row = cy % 8
        jx = 15 if cy // 8 == 0 else 7
        for x in range(48):
            if row == 7:
                P(im, x, y, "pl1")
            elif row == 0 and x % 16 != jx:
                P(im, x, y, "pl3")
            elif x % 16 == jx and row not in (0, 7):
                P(im, x, y, "pl1")
    # roof slab seen from above + eave
    R(im, 0, 6, 47, 8, "s3")
    Hl(im, 0, 47, 6, "s5")
    Hl(im, 0, 47, 9, "wd0")
    Hl(im, 0, 47, 10, "wd1")
    for x in range(1, 48, 3):
        P(im, x, 10, "pl3")
    maroon_band(im, 0, 47, 11, 18, step=4, phase=3)
    Hl(im, 0, 47, 19, "y2")
    Hl(im, 0, 47, 20, "y0")
    Hl(im, 0, 47, 21, "pl0")
    # footing stones on the piers
    for x0 in (0, 32):
        base = make_wall_face_base()
        im.paste(base.crop((0, 7, 16, 16)), (x0, 55))
    # arch: opening x16..31, top y32 (radius 8 about y=40)
    cx, cy = 23.5, 42.0
    for y in range(28, 64):
        for x in range(10, 38):
            if y >= cy:
                inside = 16 <= x <= 31
                ring = 14 <= x <= 33
            else:
                d = math.hypot(x - cx, y - cy)
                inside = d <= 8.2
                ring = d <= 10.4
            if inside:
                if y < 47:
                    c = C["shadow"]
                elif y < 54:
                    c = "#2f2236"
                elif y < 60:
                    c = "#453a52"
                else:
                    c = C["s0"]
                P(im, x, y, c)
            elif ring:
                P(im, x, y, "s4")
    # voussoir joints + ring shading
    for a in range(0, 181, 30):
        ra = math.radians(a)
        x = int(round(cx - 9.3 * math.cos(ra)))
        y = int(round(cy - 9.3 * math.sin(ra)))
        P(im, x, y, "s2")
    for y in range(42, 64, 6):
        Hl(im, 14, 15, y + 5, "s2")
        Hl(im, 32, 33, y + 5, "s2")
    Vl(im, 33, 42, 63, "s3")
    Vl(im, 15, 42, 63, "s3")
    # floor inside: a couple of flagstone lines
    Hl(im, 16, 31, 60, "s1")
    Hl(im, 16, 31, 63, "s1")
    P(im, 22, 61, "s1"); P(im, 22, 62, "s1"); P(im, 27, 62, "s1")
    # lion emblem
    paste(im, LION_BIG, 19, 22)
    # open doors, swung flat against the piers
    for side in (0, 1):
        x0, x1 = (4, 12) if side == 0 else (35, 43)
        R(im, x0, 37, x1, 62, "wd2")
        for x in range(x0, x1 + 1, 3):
            Vl(im, x + 2, 38, 61, "wd1")
        Vl(im, x0 + 1, 38, 61, "wd3")
        for y in (42, 56):
            R(im, x0, y, x1, y + 1, "grey0")
            for x in range(x0 + 1, x1, 3):
                P(im, x, y, "y3")
        # ring handle on the inner edge
        hx = x1 - 2 if side == 0 else x0 + 2
        P(im, hx, 49, "y3"); P(im, hx, 50, "y1")
        for y in range(36, 64):
            P(im, x0 - 1, y, "outline")
            P(im, x1 + 1, y, "outline")
        Hl(im, x0 - 1, x1 + 1, 36, "outline")
        Hl(im, x0, x1, 63, "outline")
    # roof ornaments: centre finial and two victory banners
    fin = G("""
    ..yy..
    .yhhy.
    .yhmy.
    ..mm..
    .yhhy.
    yhhmmy
    """, "y=y1 h=y3 m=y2")
    paste(im, fin, 21, 0)
    for x0 in (4, 40):
        ban = G("""
        .yy.
        yhmy
        rrrr
        yhmy
        yhmy
        """, "y=y1 h=y3 m=y2 r=r1")
        paste(im, ban, x0, 1)
    out = ol(im)
    # the tower's side edges are flush with the wall: outline them inside
    for y in range(6, 64):
        P(out, 0, y, "outline")
        P(out, 47, y, "outline")
    Hl(out, 0, 47, 63, "outline")
    # keep the walkable opening floor open at the bottom
    Hl(out, 16, 31, 63, "s0")
    return out


sh.add_img("gate", make_gate())


# extra: low kerb along the back (north) edge of the walkway, drawn at the top of a wall_top tile
def make_wall_rim_n():
    im = blank(16, 4)
    Hl(im, 0, 15, 0, "outline_soft")
    Hl(im, 0, 15, 1, "pl3")
    Hl(im, 0, 15, 2, "pl2")
    Hl(im, 0, 15, 3, "s2")
    P(im, 7, 2, "pl1")
    P(im, 15, 2, "pl1")
    return im


sh.add_img("wall_rim_n", make_wall_rim_n())


# the same kerb closing the two ends of the walkway (drawn over a wall_top tile, tile-aligned)
def make_wall_rim_side(side):
    im = blank(16, 16)
    if side == "w":
        Vl(im, 0, 0, 15, "outline_soft"); Vl(im, 1, 0, 15, "pl3"); Vl(im, 2, 0, 15, "pl2"); Vl(im, 3, 3, 15, "s2")
        P(im, 2, 7, "pl1"); P(im, 2, 15, "pl1")
    else:
        Vl(im, 15, 0, 15, "outline_soft"); Vl(im, 14, 0, 15, "pl1"); Vl(im, 13, 0, 15, "pl2"); Vl(im, 12, 1, 15, "pl3")
        P(im, 13, 7, "pl1"); P(im, 13, 15, "pl1")
    return im


sh.add_img("wall_rim_w", make_wall_rim_side("w"))
sh.add_img("wall_rim_e", make_wall_rim_side("e"))


# ---------------------------------------------------------------------------
# TEMPLE
# ---------------------------------------------------------------------------
# Night. With LIT[0] set the window helpers paint lamplight behind the glass instead of the day's dark blue.
# lit_overlay() draws a building both ways and keeps only the pixels that differ: a small sprite the game lays
# over the building after dark (<name>_lit, anchored so it is drawn at the building's own position).
LIT = [False]
LAMP = ("y2", "y3", "y4")  # low in the pane, the pane, the bright spot


def lit_overlay(make):
    day = make()
    LIT[0] = True
    try:
        night = make()
    finally:
        LIT[0] = False
    ov = blank(day.width, day.height)
    for y in range(day.height):
        for x in range(day.width):
            if night.getpixel((x, y)) != day.getpixel((x, y)):
                ov.putpixel((x, y), night.getpixel((x, y)))
    box = ov.getbbox()
    return ov.crop(box), (day.width // 2 - box[0], day.height - 1 - box[1])


def tib_window(im, x0, y0, w, h, frame="r1", glass="b0", val=("y3", "r2"), glint="b2"):
    """Tibetan window: black surround flaring at the bottom, coloured frame,
    pleated cloth valance above."""
    x1, y1 = x0 + w - 1, y0 + h - 1
    if LIT[0]:
        glass, glint = LAMP[1], LAMP[2]
    for y in range(y0 - 1, y1 + 2):
        flare = 1 if y > y0 + h * 0.5 else 0
        Hl(im, x0 - 1 - flare, x1 + 1 + flare, y, "outline")
    R(im, x0, y0, x1, y1, frame)
    R(im, x0 + 1, y0 + 1, x1 - 1, y1 - 1, glass)
    mx = (x0 + x1) // 2
    Vl(im, mx, y0 + 1, y1 - 1, frame)
    if w % 2 == 0:
        Vl(im, mx + 1, y0 + 1, y1 - 1, frame)
    Hl(im, x0 + 1, x1 - 1, y0 + h // 2 - 1, frame)
    if LIT[0]:
        # lamplight: brightest in the upper panes, a shade deeper along the bottom
        for x in range(x0 + 1, x1):
            if im.getpixel((x, y1 - 1)) == rgba(K(glass)):
                P(im, x, y1 - 1, LAMP[0])
        R(im, x0 + 1, y0 + 1, mx - 1, y0 + 1, glint)
    P(im, x0 + 1, y0 + 1, glint)
    P(im, x0 + 2, y0 + 1, glint)
    P(im, x0 + 1, y0 + 2, glint)
    # valance
    for x in range(x0 - 2, x1 + 3):
        P(im, x, y0 - 3, "outline")
        P(im, x, y0 - 2, val[0] if ((x - x0) // 2) % 2 == 0 else val[1])
    P(im, x0 - 3, y0 - 2, "outline")
    P(im, x1 + 3, y0 - 2, "outline")
    # sill
    Hl(im, x0 - 2, x1 + 2, y1 + 2, "pl3")


def stone_footing(im, x0, x1, y0, y1):
    R(im, x0, y0, x1, y1, "s2")
    Hl(im, x0, x1, y0, "s3")
    Hl(im, x0, x1, y1, "s0")
    mid = (y0 + y1) // 2
    Hl(im, x0, x1, mid, "s1")
    for x in range(x0 + 4, x1, 7):
        Vl(im, x, y0 + 1, mid - 1, "s1")
    for x in range(x0 + 1, x1, 7):
        Vl(im, x, mid + 1, y1 - 1, "s0")
    if y1 - mid > 2:
        R(im, x0, mid + 1, x1, y1 - 1, "s1")
        for x in range(x0 + 1, x1, 7):
            Vl(im, x, mid + 1, y1 - 1, "s0")


def plaster_hints(im, x0, x1, y0, y1, seed=1, n=10):
    """Sparse mortar dashes so a big whitewashed wall is not flat."""
    rnd = random.Random(seed)
    for _ in range(n):
        x = rnd.randrange(x0 + 2, x1 - 5)
        y = rnd.randrange(y0 + 2, y1 - 2)
        ln = rnd.choice((3, 4, 5))
        ok = all(im.getpixel((xx, yy)) == rgba(C["pl2"]) for xx in range(x - 1, x + ln + 1) for yy in (y - 1, y, y + 1))
        if not ok:
            continue
        Hl(im, x, x + ln - 1, y, "pl1")
        Hl(im, x, x + ln - 2, y + 1, "pl3")


DEER_L = G("""
....h.
...hy.
yyyyy.
yyyy..
y..y..
""", "y=y2 h=y4")

WHEEL = G("""
..yhy..
.yhyhy.
yh.y.hy
hyyhyyh
yh.y.hy
.yhyhy.
..yyy..
...y...
..yyy..
""", "y=y2 h=y4")


def gold_cylinder(im, x0, y0, h):
    """Victory banner (dhvaja): little gold drum on the roof."""
    P(im, x0 + 1, y0, "y3"); P(im, x0 + 2, y0, "y2")
    for y in range(y0 + 1, y0 + h):
        P(im, x0, y, "y3"); P(im, x0 + 1, y, "y3"); P(im, x0 + 2, y, "y2"); P(im, x0 + 3, y, "y1")
    for y in (y0 + 3, y0 + h - 3):
        Hl(im, x0, x0 + 3, y, "r1")
    Hl(im, x0 - 1, x0 + 4, y0 + 1, "y1")
    P(im, x0, y0 + 1, "y3")


def make_temple():
    W, HH = 112, 96
    im = blank(W, HH)
    top, bot = 42, 95

    def xl(y):
        return 3 + int(round((bot - y) * 4.0 / (bot - top)))

    def xr(y):
        return W - 1 - xl(y)

    # ---- lower block ----
    for y in range(top, bot + 1):
        Hl(im, xl(y), xr(y), y, "pl2")
        P(im, xl(y), y, "pl3"); P(im, xl(y) + 1, y, "pl3")
        P(im, xr(y), y, "pl1"); P(im, xr(y) - 1, y, "pl1"); P(im, xr(y) - 2, y, "pl1")
    # flat roof terrace seen from above
    R(im, 6, 37, 105, 41, "s3")
    Hl(im, 6, 105, 37, "s5")
    Hl(im, 6, 105, 38, "s4")
    Hl(im, 6, 105, 41, "pl3")
    # eave: dark timber with white rafter ends
    Hl(im, 6, 105, 42, "wd0")
    Hl(im, 6, 105, 43, "wd1")
    for x in range(7, 105, 3):
        P(im, x, 43, "pl3")
    # maroon frieze
    R(im, 7, 44, 104, 52, "r1")
    Hl(im, 7, 104, 44, "r2")
    Hl(im, 7, 104, 52, "r0")
    for x in range(8, 104, 2):
        P(im, x + (1 if x % 4 == 0 else 0), 46, "r0")
        P(im, x, 50, "r0")
    for x in range(11, 102, 8):
        R(im, x, 47, x + 2, 49, "y2")
        P(im, x, 47, "y4"); P(im, x + 1, 47, "y3"); P(im, x + 2, 49, "y1")
        P(im, x + 1, 48, "r1")
    Hl(im, 7, 104, 53, "y2")
    Hl(im, 7, 104, 54, "y0")
    for x in range(xl(55), xr(55) + 1):
        P(im, x, 55, "pl0")
        P(im, x, 56, "pl1")
    plaster_hints(im, 8, 103, 57, 88, seed=4, n=16)
    # footing
    stone_footing(im, 3, 108, 89, 95)
    # windows (two each side)
    for cx in (20, 36, 75, 91):
        tib_window(im, cx - 4, 65, 9, 13)
    # ---- portico ----
    # lintel
    R(im, 41, 58, 70, 62, "outline")
    Hl(im, 42, 69, 59, "b1")
    for x in range(43, 69, 3):
        P(im, x, 59, "y3")
    Hl(im, 42, 69, 60, "r2")
    Hl(im, 42, 69, 61, "y2")
    for x in range(42, 70, 2):
        P(im, x, 61, "g2")
    # dark doorway
    R(im, 46, 63, 65, 92, "outline")
    R(im, 48, 63, 63, 92, C["shadow"])
    R(im, 51, 80, 60, 92, "#2f1f33")
    R(im, 52, 88, 59, 92, "#4a2f3a")
    # warm butter-lamp glow deep inside
    R(im, 54, 84, 57, 86, "y1"); R(im, 55, 84, 56, 85, "y3"); P(im, 55, 83, "y4")
    if LIT[0]:
        # after dark the lamps fill the hall: a warm floor, light climbing the back wall, a row of flames
        R(im, 51, 80, 60, 92, "y0"); R(im, 52, 86, 59, 92, "y1"); R(im, 53, 89, 58, 92, "y2")
        R(im, 51, 71, 60, 79, "#5a2f2a"); R(im, 52, 75, 59, 79, "#7a3f28")
        for x in (52, 55, 58):
            P(im, x, 84, "y3"); P(im, x, 83, "y4"); P(im, x, 85, "o2")
    # open door leaves
    for x0 in (48, 61):
        R(im, x0, 69, x0 + 2, 92, "r1")
        Vl(im, x0 if x0 < 56 else x0 + 2, 69, 92, "r2")
        for y in (72, 78, 84, 90):
            P(im, x0 + 1, y, "y3")
    # door curtain: white cloth with a blue stripe
    R(im, 48, 63, 63, 68, "pl3")
    Hl(im, 48, 63, 64, "b1")
    Hl(im, 48, 63, 67, "pl1")
    for x in range(48, 64):
        if (x // 2) % 2 == 0:
            P(im, x, 69, "pl3")
            P(im, x, 70, "pl1")
    R(im, 54, 65, 57, 66, "b1"); P(im, 55, 65, "b3"); P(im, 56, 66, "b3")
    # columns
    for x0 in (43, 66):
        R(im, x0, 63, x0 + 2, 92, "r2")
        Vl(im, x0, 63, 92, "r3")
        Vl(im, x0 + 2, 63, 92, "r1")
        Hl(im, x0 - 1, x0 + 3, 63, "y2"); Hl(im, x0 - 1, x0 + 3, 64, "y1")
        Hl(im, x0 - 1, x0 + 3, 92, "y1"); Hl(im, x0 - 1, x0 + 3, 91, "y2")
        Vl(im, x0 - 1, 65, 90, "outline"); Vl(im, x0 + 3, 65, 90, "outline")
    # steps
    R(im, 40, 93, 71, 95, "s3")
    Hl(im, 40, 71, 93, "s5")
    Hl(im, 40, 71, 95, "s1")
    P(im, 39, 93, "outline"); P(im, 72, 93, "outline")
    Vl(im, 39, 93, 95, "outline"); Vl(im, 72, 93, 95, "outline")

    # ---- upper tier ----
    R(im, 31, 22, 80, 36, "r1")
    Vl(im, 31, 22, 36, "r2"); Vl(im, 32, 22, 36, "r2")
    R(im, 78, 22, 80, 36, "r0")
    for y in range(24, 36, 3):
        for x in range(34, 78, 4):
            P(im, x + (y % 2) * 2, y, "r0")
    Hl(im, 31, 80, 36, "r0")
    Hl(im, 31, 80, 20, "wd0")
    Hl(im, 31, 80, 21, "wd1")
    for x in range(32, 80, 3):
        P(im, x, 21, "pl3")
    for x0 in (36, 69):
        tib_window(im, x0, 27, 7, 7, frame="y1", glass="v0", val=("pl3", "b2"), glint="v2")
        Hl(im, x0 - 2, x0 + 8, 35, "y2")
    # ---- golden roof ----
    for y in range(8, 20):
        t = (y - 8) / 11.0
        x0 = int(round(42 - t * 16))
        x1 = W - 1 - x0
        Hl(im, x0, x1, y, "y2")
        P(im, x0, y, "y3"); P(im, x0 + 1, y, "y3")
        P(im, x1, y, "y1"); P(im, x1 - 1, y, "y1")
    for x in range(30, 82, 4):
        for y in range(9, 19):
            t = (y - 8) / 11.0
            lean = int(round((x - 55.5) * t * 0.22))
            if opaque(im, x + lean, y) and im.getpixel((x + lean, y)) == rgba(C["y2"]):
                P(im, x + lean, y, "y1")
    Hl(im, 42, 69, 8, "y4")
    Hl(im, 41, 70, 7, "y1")
    # flared eave with upturned tips
    Hl(im, 25, 86, 19, "y0")
    Hl(im, 24, 87, 18, "y3")
    for x, y in ((23, 17), (22, 16), (88, 17), (89, 16)):
        P(im, x, y, "y3"); P(im, x, y + 1, "y1")
    P(im, 21, 15, "y4"); P(im, 90, 15, "y4")
    # finial
    fin = G("""
    ..yy..
    .yhhy.
    .yhmy.
    ..mm..
    .yhhy.
    yhhmmy
    yhhmmy
    """, "y=y1 h=y4 m=y2")
    paste(im, fin, 53, 0)
    # ---- roof ornaments ----
    gold_cylinder(im, 11, 27, 11)
    gold_cylinder(im, 97, 27, 11)
    paste(im, WHEEL, 52, 29)
    paste(im, DEER_L, 44, 33)
    paste(im, flip_h(DEER_L), 62, 33)
    out = ol(im)
    Hl(out, 3, 108, 95, "outline")
    Hl(out, 40, 71, 95, "s1")
    return out


sh.add_img("temple", make_temple())


# ---------------------------------------------------------------------------
# STUPA
# ---------------------------------------------------------------------------
def make_stupa(snow=False):
    im = blank(32, 48)
    cx = 15.5

    def band(y0, y1, half, c="pl2", hi="pl3", lo="pl1"):
        x0, x1 = int(cx - half + 0.5), int(cx + half - 0.5)
        R(im, x0, y0, x1, y1, c)
        Hl(im, x0, x1, y0, hi)
        Vl(im, x0, y0, y1, hi)
        R(im, x1 - 1, y0 + 1, x1, y1, lo)
        return x0, x1

    # steps
    x0, x1 = band(41, 46, 14)
    Hl(im, x0, x1, 46, "pl0")
    band(37, 40, 11)
    x0, x1 = band(33, 36, 8)
    Hl(im, x0, x1, 35, "r1"); Hl(im, x0, x1, 34, "r2")
    for x in range(x0 + 1, x1, 3):
        P(im, x, 35, "y2")
    # dome: inverted bell, wider at the top
    prof = {21: 4, 22: 6, 23: 7, 24: 7.5, 25: 7.5, 26: 7.5, 27: 7, 28: 7, 29: 6.5, 30: 6, 31: 5.5, 32: 5}
    for y, half in prof.items():
        x0, x1 = int(cx - half + 0.5), int(cx + half - 0.5)
        Hl(im, x0, x1, y, "pl2")
        P(im, x0, y, "pl3"); P(im, x0 + 1, y, "pl3")
        if y > 21:
            P(im, x0 + 2, y, "pl3")
        P(im, x1, y, "pl1"); P(im, x1 - 1, y, "pl1")
        if y > 26:
            P(im, x1 - 2, y, "pl1")
    Hl(im, 12, 19, 21, "pl3")
    # niche
    R(im, 14, 25, 17, 30, "r1")
    P(im, 14, 25, "pl2"); P(im, 17, 25, "pl2")
    R(im, 15, 27, 16, 30, "y2"); P(im, 15, 27, "y4")
    # harmika
    R(im, 12, 17, 19, 20, "pl2")
    Hl(im, 12, 19, 17, "pl3")
    Vl(im, 19, 18, 20, "pl1")
    Hl(im, 12, 19, 19, "r1")
    # spire: gold rings tapering
    widths = [2, 2, 3, 3, 4, 4, 5, 5, 6, 6]
    for i, wd in enumerate(widths):
        y = 7 + i
        x0 = int(cx - wd / 2.0 + 0.5)
        for k in range(wd):
            if i % 2:
                c = "y1" if k else "y2"
            else:
                c = "y4" if k == 0 else ("y3" if k < max(1, wd // 2) else "y2")
            P(im, x0 + k, y, c)
    # crescent moon cradling the sun
    top = G("""
    ..hh..
    ..hy..
    y....y
    yy..yy
    .yyyy.
    ..yy..
    """, "y=y2 h=y4")
    paste(im, top, 13, 1)
    P(im, 13, 3, "y3"); P(im, 13, 4, "y3")
    out = ol(im)
    if snow:
        # snow on every ledge (laid over the outline row above it, so it sits ON the step), on the dome's
        # shoulders and the harmika, and drifted against the foot. Bluish under-edges keep it apart from the
        # whitewash.
        def ledge(y, xa, xb, inner_a, inner_b):
            for x in range(xa, xb + 1):
                if inner_a <= x <= inner_b:
                    continue
                P(out, x, y - 1, "sn3")
                P(out, x, y, "sn2" if (x * 5 + y) % 4 else "sn3")
            P(out, xa, y, "sn1"); P(out, xb, y, "sn1")
        ledge(41, 2, 29, 5, 26)
        ledge(37, 5, 26, 8, 23)
        ledge(33, 8, 23, 11, 20)
        # dome cap
        for x in range(11, 21):
            P(out, x, 20, "sn3")
        for x in range(9, 23):
            P(out, x, 21, "sn3")
        for x in range(9, 23):
            P(out, x, 22, "sn3" if x < 17 else "sn2")
        for x in (9, 10, 12, 13, 16, 19, 21, 22):
            P(out, x, 23, "sn2" if x < 15 else "sn1")
        P(out, 8, 22, "sn2"); P(out, 23, 22, "sn1")
        # harmika
        for x in range(12, 20):
            P(out, x, 16, "sn3")
        P(out, 12, 17, "sn3"); P(out, 13, 17, "sn3"); P(out, 19, 17, "sn2")
        # drift at the foot
        for x, h in ((1, 1), (2, 2), (3, 2), (4, 3), (5, 2), (6, 1), (7, 1), (24, 1), (25, 2), (26, 2), (27, 3), (28, 2), (29, 2), (30, 1)):
            for k in range(h):
                P(out, x, 47 - k, "sn3" if k == h - 1 and h > 1 else "sn2")
        for x in range(8, 24):
            P(out, x, 47, "sn1" if x % 3 else "sn2")
    return out


sh.add_img("stupa", make_stupa())
sh.add_img("stupa_snow", make_stupa(True))


# ---------------------------------------------------------------------------
# PRAYER WHEEL (4 frames)
# ---------------------------------------------------------------------------
def make_prayer_wheel(f):
    im = blank(16, 32)
    # post and foot
    R(im, 7, 22, 8, 28, "wd2")
    Vl(im, 8, 22, 28, "wd1")
    R(im, 4, 28, 11, 30, "wd2")
    Hl(im, 4, 11, 28, "wd3")
    Hl(im, 4, 11, 30, "wd1")
    # little roof / hanger
    R(im, 7, 3, 8, 6, "wd2")
    R(im, 3, 1, 12, 2, "r1")
    Hl(im, 3, 12, 1, "r2")
    P(im, 7, 1, "y3"); P(im, 8, 1, "y2")
    # drum x3..12, y7..21
    shade = ["y1", "y3", "y4", "y3", "y2", "y2", "y2", "y1", "y1", "y0"]
    for i, c in enumerate(shade):
        Vl(im, 3 + i, 8, 20, c)
    Hl(im, 4, 11, 7, "y3"); Hl(im, 5, 9, 7, "y4")
    Hl(im, 4, 11, 21, "y0")
    # red bands
    for y in (9, 19):
        for i in range(10):
            P(im, 3 + i, y, "r3" if i in (1, 2, 3) else ("r2" if i < 7 else "r1"))
    # embossed script scrolling sideways (period 4)
    for i in range(1, 9):
        ph = (i - f) % 4
        x = 3 + i
        if ph == 0:
            for y in range(11, 18):
                P(im, x, y, "y0")
        elif ph == 1:
            for y in (11, 14, 17):
                P(im, x, y, "y0")
            for y in (12, 15):
                P(im, x, y, "y1")
        elif ph == 3:
            for y in range(11, 18):
                if im.getpixel((x, y)) == rgba(C["y2"]):
                    P(im, x, y, "y3")
    return ol(im)


for f in range(4):
    sh.add_img("prayer_wheel_%d" % f, make_prayer_wheel(f))


# ---------------------------------------------------------------------------
# PRAYER FLAGS (string of five) and FLAGPOLE
# ---------------------------------------------------------------------------
FLAG_COLS = [("b1", "b2", "b3"), ("pl1", "pl3", "white"), ("r1", "r3", "r4"), ("g0", "g2", "g3"), ("y1", "y2", "y3")]


def make_flags(f):
    im = blank(48, 16)

    def sy(x):  # the string sags a little
        return 1 + int(round(2.0 * math.sin(math.pi * x / 47.0)))

    for i, (lo, mid, hi) in enumerate(FLAG_COLS):
        x0 = 4 + i * 8
        for k in range(6):
            x = x0 + k
            top = sy(x) + 1
            a = k * 1.0 + i * 1.9 + f * math.pi
            bottom = top + 8 + int(round(1.3 * math.sin(a)))
            for y in range(top, bottom + 1):
                c = mid
                if math.cos(a) < -0.45 and y > top + 1:
                    c = lo
                elif k == 0 or (math.cos(a) > 0.8 and y > top + 2):
                    c = hi
                P(im, x, y, c)
            P(im, x, top, mid if k else hi)
    out = ol(im)
    for x in range(48):
        for y in range(0, sy(x)):
            out.putpixel((x, y), (0, 0, 0, 0))
        P(out, x, sy(x), "outline")
    return out


sh.add_img("flags_0", make_flags(0))
sh.add_img("flags_1", make_flags(1))


def make_flagpole(f=0, flags=True):
    """f: flutter frame (the ripple travels down the cloth). flags=False: the bare post a flag string ties to."""
    im = blank(16, 48)
    # pole
    R(im, 4, 3, 5, 45, "wd2")
    Vl(im, 4, 3, 45, "wd3")
    for y in range(8, 45, 9):
        P(im, 5, y, "wd1")
    # finial
    R(im, 3, 1, 6, 2, "y2"); P(im, 3, 1, "y4"); P(im, 6, 2, "y1")
    # stone footing
    R(im, 2, 43, 8, 46, "s3"); Hl(im, 2, 8, 43, "s5"); Hl(im, 2, 8, 46, "s1"); Vl(im, 8, 44, 46, "s2")
    if not flags:
        # a turn of cord under the finial, where the string is tied
        P(im, 4, 4, "pl1"); P(im, 5, 4, "pl0"); P(im, 6, 4, "pl0")
        return ol(im)
    # vertical flags down the pole
    for i, (lo, mid, hi) in enumerate(FLAG_COLS):
        y0 = 5 + i * 7
        for k in range(7):
            y = y0 + k
            ph = (k + i * 2 - (0, 2, 5)[f]) % 7
            wd = 7 + (1 if ph in (2, 3, 4) else 0) + (1 if ph == 3 else 0)
            for x in range(6, 6 + wd):
                c = mid
                if x - 6 in (2,) :
                    c = hi
                if x - 6 >= wd - 2:
                    c = lo
                P(im, x, y, c)
        Hl(im, 6, 11, y0 + 6, lo)
    return ol(im)


sh.add_img("flagpole", make_flagpole())
sh.add_img("flagpole_1", make_flagpole(1))
sh.add_img("flagpole_2", make_flagpole(2))
sh.add_img("flag_post", make_flagpole(flags=False))


# ---------------------------------------------------------------------------
# LION BANNER
# ---------------------------------------------------------------------------
def make_banner():
    im = blank(16, 32)
    # rod
    R(im, 1, 2, 14, 3, "wd2"); Hl(im, 1, 14, 2, "wd3")
    for x in (1, 14):
        R(im, x, 1, x, 4, "y2")
    P(im, 1, 1, "y4"); P(im, 14, 1, "y4")
    # cloth
    R(im, 3, 4, 12, 26, "r2")
    Vl(im, 3, 4, 26, "r3")
    R(im, 11, 4, 12, 26, "r1")
    Hl(im, 3, 12, 4, "r0")
    # gold border stripes
    Hl(im, 3, 12, 6, "y2"); Hl(im, 3, 12, 22, "y2")
    P(im, 3, 6, "y3"); P(im, 3, 22, "y3"); P(im, 12, 6, "y1"); P(im, 12, 22, "y1")
    # swallow tail
    for i in range(4):
        Hl(im, 3, 6 - i, 27 + i, "r2"); P(im, 3, 27 + i, "r3")
        Hl(im, 9 + i, 12, 27 + i, "r1")
    # lion face
    paste(im, LION, 3, 10)
    # tassels
    P(im, 3, 30, "y2"); P(im, 12, 30, "y2")
    out = ol(im)
    return out


sh.add_img("banner_lion", make_banner())


# ---------------------------------------------------------------------------
# STONE LANTERN, BRAZIER, flames
# ---------------------------------------------------------------------------
def make_lantern(on):
    im = blank(16, 32)
    # base
    R(im, 2, 28, 13, 30, "s3"); Hl(im, 2, 13, 28, "s5"); Hl(im, 2, 13, 30, "s1"); Vl(im, 13, 29, 30, "s2")
    R(im, 4, 25, 11, 27, "s3"); Hl(im, 4, 11, 25, "s4"); Vl(im, 11, 26, 27, "s2")
    # post
    R(im, 6, 18, 9, 24, "s3"); Vl(im, 6, 18, 24, "s4"); Vl(im, 9, 18, 24, "s2")
    # shelf
    R(im, 3, 16, 12, 17, "s4"); Hl(im, 3, 12, 16, "s5"); Hl(im, 3, 12, 17, "s2")
    # light box
    R(im, 4, 9, 11, 15, "s3"); Vl(im, 4, 9, 15, "s4"); Vl(im, 11, 9, 15, "s2")
    if on:
        R(im, 6, 10, 9, 14, "y3")
        R(im, 7, 11, 8, 13, "y4")
        Hl(im, 6, 9, 14, "o2")
        P(im, 6, 10, "o2"); P(im, 9, 10, "o2")
        # warm light on the stone
        Vl(im, 5, 10, 14, "y4"); Vl(im, 10, 10, 14, "o3")
        Hl(im, 4, 11, 16, "y4")
        Hl(im, 5, 10, 8, "o3")
    else:
        R(im, 6, 10, 9, 14, "s0")
        R(im, 7, 11, 8, 13, "grey0")
        P(im, 6, 10, "s1")
    # roof cap
    rows = [(7, 8), (6, 9), (5, 10), (3, 12), (2, 13), (1, 14)]
    for i, (a, b) in enumerate(rows):
        y = 3 + i
        Hl(im, a, b, y, "s3")
        P(im, a, y, "s5"); P(im, a + 1, y, "s4")
        P(im, b, y, "s2")
    Hl(im, 2, 13, 8, "s1")
    if on:
        Hl(im, 5, 10, 8, "o3")
    R(im, 7, 1, 8, 2, "s4"); P(im, 8, 2, "s2")
    return ol(im)


sh.add_img("lantern_off", make_lantern(False))
sh.add_img("lantern_on", make_lantern(True))

FLAME_SPEC = "r=r3 o=o2 Y=y3 W=y4"
FLAMES = [G("""
....r.....
....rr....
...rror...
...roor...
..rrooor..
..roYYor.r
.rroYYoorr
.rooYWYoor
.roYYWWYor
.roYWWWYor
..rYYWWYr.
""", FLAME_SPEC), G("""
.....r....
..r..rr...
..rr.ror..
..rorroor.
...roooor.
r.rooYYor.
rrooYYYor.
roYYWWYoor
roYWWWYYor
roYWWWWYor
.rYYWWYYr.
""", FLAME_SPEC), G("""
...r......
...rr..r..
...ror.r..
..rroorr..
..rooYor..
.rroYYoor.
.roYYWYor.
rroYWWYorr
roYYWWYYor
roYWWWWYor
.rYYWWYYr.
""", FLAME_SPEC)]


def flame(i):
    """12x13 flame with a dark red outline."""
    im = blank(12, 13)
    paste(im, FLAMES[i], 1, 1)
    out = outline(im, C["r1"])
    Hl(out, 0, 11, 12, "#00000000")
    return out.crop((0, 0, 12, 12))


def make_brazier(f):
    im = blank(16, 24)
    # legs
    for x in (3, 11):
        R(im, x, 17, x + 1, 22, "grey0")
        P(im, x, 17, "grey1")
    R(im, 7, 18, 8, 21, "grey0")
    Hl(im, 2, 5, 22, "grey0"); Hl(im, 10, 13, 22, "grey0")
    # bowl
    rows = {12: (1, 14), 13: (1, 14), 14: (2, 13), 15: (3, 12), 16: (4, 11), 17: (5, 10)}
    for y, (a, b) in rows.items():
        Hl(im, a, b, y, "grey1")
        P(im, a, y, "grey2"); P(im, a + 1, y, "grey2")
        P(im, b, y, "grey0"); P(im, b - 1, y, "grey0")
    Hl(im, 1, 14, 11, "y2"); P(im, 1, 11, "y4"); P(im, 2, 11, "y3"); P(im, 13, 11, "y1"); P(im, 14, 11, "y1")
    Hl(im, 3, 12, 13, "y1")
    for x in range(4, 12, 3):
        P(im, x, 15, "y2")
    out = ol(im)
    # coals + flame on top
    Hl(out, 3, 12, 10, "r1")
    for x in (4, 7, 10):
        P(out, x, 10, "o2")
    fl = flame(f)
    paste(out, fl, 2, -1)
    Hl(out, 1, 14, 11, "y2"); P(out, 1, 11, "y4"); P(out, 2, 11, "y3"); P(out, 13, 11, "y1"); P(out, 14, 11, "y1")
    return out


sh.add_img("brazier_0", make_brazier(0))
sh.add_img("brazier_1", make_brazier(1))


# ---------------------------------------------------------------------------
# VILLAGE BUILDINGS
# ---------------------------------------------------------------------------
PLASTER = ("pl1", "pl2", "pl3", "pl0")          # lo, mid, hi, shadow
SANDSTONE = ("d2", "d3", "d4", "d1")
GREYSTONE = ("s2", "s3", "s4", "s1")
OCHRE = ("o1", "o2", "o3", "o0")


def wall_hints(im, x0, x1, y0, y1, wall, seed=1, n=10):
    lo, mid, hi, _ = wall
    rnd = random.Random(seed)
    for _i in range(n):
        if x1 - 6 <= x0 + 2 or y1 - 2 <= y0 + 2:
            return
        x = rnd.randrange(x0 + 2, x1 - 6)
        y = rnd.randrange(y0 + 2, y1 - 2)
        ln = rnd.choice((3, 4, 5))
        ok = all(opaque(im, xx, yy) and im.getpixel((xx, yy)) == rgba(K(mid))
                 for xx in range(x - 1, x + ln + 1) for yy in (y - 1, y, y + 1))
        if not ok:
            continue
        Hl(im, x, x + ln - 1, y, lo)
        Hl(im, x, x + ln - 2, y + 1, hi)


def stone_courses(im, x0, x1, y0, y1, wall, ch=5, bw=9):
    """Fitted stone blocks drawn only over the wall's mid colour."""
    lo, mid, hi, _ = wall
    m = rgba(K(mid))
    for y in range(y0, y1 + 1):
        r = (y - y0) % ch
        course = (y - y0) // ch
        for x in range(x0, x1 + 1):
            if not opaque(im, x, y) or im.getpixel((x, y)) != m:
                continue
            jx = (x + (course % 2) * (bw // 2) + course * 2) % bw
            if r == ch - 1:
                P(im, x, y, lo)
            elif jx == 0:
                P(im, x, y, lo)
            elif r == 0 and jx not in (bw - 1,):
                if (x * 7 + course * 3) % 5 != 0:
                    P(im, x, y, hi)


def block(im, x0, x1, yr, yf, yb, wall, roof, band=None, batter=2, footing=5, stone=False, seed=0):
    """Flat-roofed building block seen 3/4: roof top yr..yf-1, face yf..yb."""
    lo, mid, hi, shd = wall

    def xl(y):
        return x0 + int(round((yb - y) * batter / float(yb - yf)))

    def xr(y):
        return x1 - (xl(y) - x0)

    ra, rb = xl(yf) - 1, xr(yf) + 1
    R(im, ra, yr, rb, yf - 1, roof[1])
    Hl(im, ra, rb, yr, roof[2])
    Hl(im, ra + 1, rb - 1, yr + 1, roof[0])
    Vl(im, ra, yr, yf - 1, roof[2])
    Vl(im, rb, yr + 1, yf - 1, roof[0])
    Hl(im, ra, rb, yf - 1, roof[2])
    for y in range(yf, yb + 1):
        Hl(im, xl(y), xr(y), y, mid)
        P(im, xl(y), y, hi)
        P(im, xr(y), y, lo)
        P(im, xr(y) - 1, y, lo)
    Hl(im, ra, rb, yf, "wd0")
    Hl(im, ra, rb, yf + 1, "wd1")
    for x in range(ra + 1, rb, 3):
        P(im, x, yf + 1, "pl3")
    y = yf + 2
    if band:
        R(im, xl(y), y, xr(y), y + 3, band[1])
        Hl(im, xl(y), xr(y), y, band[2])
        Hl(im, xl(y), xr(y), y + 3, band[0])
        y += 4
    Hl(im, xl(y), xr(y), y, shd)
    Hl(im, xl(y) + 1, xr(y) - 2, y + 1, lo)
    top = y + 2
    bot = yb - footing
    if stone:
        stone_courses(im, x0, x1, top, bot, wall)
    else:
        wall_hints(im, x0 + 2, x1 - 2, top, bot, wall, seed=seed, n=12)
    if footing:
        stone_footing(im, x0, x1, yb - footing + 1, yb)
    return xl, xr


def door(im, cx, yb, w=12, h=20, wood=("wd1", "wd2", "wd3"), lintel=("b1", "y3"), step=True, knob="y3"):
    x0 = cx - w // 2
    x1 = x0 + w - 1
    y0 = yb - h + 1
    R(im, x0 - 1, y0 - 1, x1 + 1, yb, "outline")
    R(im, x0, y0, x1, yb, wood[1])
    Vl(im, x0, y0, yb, wood[2])
    for x in range(x0 + 3, x1, 3):
        Vl(im, x, y0, yb, wood[0])
    Vl(im, x1, y0, yb, wood[0])
    for y in (y0 + 3, yb - 5):
        Hl(im, x0, x1, y, "wd0")
    P(im, x1 - 2, y0 + h // 2, knob)
    P(im, x1 - 2, y0 + h // 2 + 1, "y1")
    if lintel:
        R(im, x0 - 3, y0 - 5, x1 + 3, y0 - 2, "outline")
        Hl(im, x0 - 2, x1 + 2, y0 - 4, lintel[0])
        Hl(im, x0 - 2, x1 + 2, y0 - 3, lintel[1])
        for x in range(x0 - 1, x1 + 2, 3):
            P(im, x, y0 - 4, lintel[1])
    if step:
        R(im, x0 - 3, yb - 1, x1 + 3, yb, "s4")
        Hl(im, x0 - 3, x1 + 3, yb - 1, "s5")
        Hl(im, x0 - 3, x1 + 3, yb, "s2")
        Vl(im, x0 - 4, yb - 1, yb, "outline")
        Vl(im, x1 + 4, yb - 1, yb, "outline")
        Hl(im, x0 - 3, x1 + 3, yb - 2, "outline")
        R(im, x0, yb - 2, x1, yb - 2, wood[0])


def firewood(im, x0, x1, yb, rows=2):
    for r in range(rows):
        off = 1 if r % 2 else 0
        for x in range(x0 + off, x1 - 1, 3):
            y = yb - 2 - r * 3
            R(im, x, y, x + 2, y + 2, "wd2")
            P(im, x + 1, y + 1, "wd4")
            P(im, x, y, "wd3")
            P(im, x + 2, y + 2, "wd0")


def mini_flags(im, x0, x1, y, sag=2):
    cols = ["b2", "pl3", "r3", "g2", "y2"]
    n = x1 - x0
    for i in range(n + 1):
        x = x0 + i
        yy = y + int(round(sag * math.sin(math.pi * i / float(n))))
        P(im, x, yy, "outline_soft")
        if i % 4 == 2 and 1 < i < n - 1:
            c = cols[(i // 4) % 5]
            R(im, x - 1, yy + 1, x, yy + 3, c)


def pole(im, x, y0, y1, c=("wd1", "wd3")):
    Vl(im, x, y0, y1, c[1])
    Vl(im, x + 1, y0, y1, c[0])


def flower_box(im, x0, x1, y, flowers=("k1", "y3")):
    R(im, x0 - 1, y - 1, x1 + 1, y + 3, "outline")
    R(im, x0, y, x1, y + 2, "r2")
    Hl(im, x0, x1, y, "r3")
    Hl(im, x0, x1, y + 2, "r1")
    for x in range(x0, x1 + 1):
        P(im, x, y - 1, "g1" if x % 3 == 0 else "g2")
        P(im, x, y - 2, "g2" if x % 2 else "g3")
    for i, x in enumerate(range(x0 + 1, x1, 3)):
        c = flowers[i % len(flowers)]
        P(im, x, y - 3, c); P(im, x, y - 2, c); P(im, x + 1, y - 2 - (i % 2), c)


def finish_building(im, x0, x1):
    out = ol(im)
    Hl(out, x0, x1, im.height - 1, "outline")
    return out


def make_house_0():
    """Whitewashed one-storey house, blue frames, firewood on the roof."""
    im = blank(64, 64)
    block(im, 4, 59, 15, 27, 63, PLASTER, ("d1", "d2", "d3"), band=("r0", "r1", "r2"), seed=3)
    tib_window(im, 10, 42, 9, 10, frame="b1", glass="b0", val=("y3", "b2"))
    tib_window(im, 45, 42, 9, 10, frame="b1", glass="b0", val=("y3", "b2"))
    door(im, 32, 63, w=12, h=19, wood=("r1", "r2", "r3"), lintel=("b1", "y3"))
    # roof: firewood along the near parapet, prayer flags between two poles
    firewood(im, 8, 30, 26, rows=2)
    R(im, 44, 17, 52, 23, "s3"); Hl(im, 44, 52, 17, "s5"); R(im, 44, 21, 52, 23, "s2"); R(im, 46, 18, 50, 19, "s0")
    pole(im, 9, 3, 16); pole(im, 53, 5, 16)
    P(im, 9, 2, "y3"); P(im, 53, 4, "y3")
    out = finish_building(im, 4, 59)
    mini_flags(out, 11, 52, 5, sag=3)
    return out


def make_house_1():
    """Two-storey sandstone house with a wooden balcony and green frames."""
    im = blank(64, 64)
    block(im, 7, 56, 3, 11, 63, SANDSTONE, ("s1", "s2", "s3"), band=("wd0", "wd1", "wd2"), stone=True, batter=3)
    for x0 in (14, 28, 42):
        tib_window(im, x0, 22, 7, 8, frame="g1", glass="b0", val=("pl3", "r3"))
    # balcony
    R(im, 9, 35, 54, 36, "wd2"); Hl(im, 9, 54, 35, "wd4"); Hl(im, 9, 54, 37, "wd0")
    Hl(im, 10, 53, 38, "d1")
    Hl(im, 9, 54, 31, "wd3")
    for x in range(9, 55, 3):
        Vl(im, x, 32, 34, "wd2")
    for x in (9, 54):
        Vl(im, x, 30, 36, "wd1")
    for x in (13, 49):
        R(im, x, 28, x + 2, 30, "g2"); P(im, x, 28, "k1"); P(im, x + 2, 29, "k2"); P(im, x + 1, 27, "g1")
    tib_window(im, 12, 45, 8, 9, frame="g1", glass="b0", val=("pl3", "r3"))
    tib_window(im, 44, 45, 8, 9, frame="g1", glass="b0", val=("pl3", "r3"))
    door(im, 32, 63, w=12, h=19, wood=("wd1", "wd2", "wd3"), lintel=("g1", "y3"))
    # chimney
    R(im, 42, 1, 47, 6, "s3"); Hl(im, 42, 47, 1, "s5"); Vl(im, 47, 2, 6, "s2"); R(im, 43, 2, 46, 2, "s0")
    return finish_building(im, 7, 56)


def make_house_2():
    """Grey stone house with a whitewashed upper room and a roof terrace."""
    im = blank(64, 64)
    block(im, 26, 59, 7, 15, 40, PLASTER, ("d1", "d2", "d3"), band=("o0", "o1", "o2"), footing=0, batter=1, seed=7)
    tib_window(im, 37, 26, 11, 8, frame="y1", glass="b0", val=("r3", "pl3"))
    block(im, 3, 60, 30, 37, 63, GREYSTONE, ("d1", "d2", "d3"), stone=True, batter=2, footing=4)
    # re-draw the upper room's base where the terrace meets it
    Hl(im, 27, 58, 36, "pl0")
    tib_window(im, 9, 47, 8, 8, frame="y1", glass="b0", val=("r3", "pl3"))
    tib_window(im, 47, 47, 8, 8, frame="y1", glass="b0", val=("r3", "pl3"))
    door(im, 32, 63, w=12, h=18, wood=("b0", "b1", "b2"), lintel=("y1", "r3"))
    # terrace things: flowerpots and a drying line
    for x, c in ((7, "r3"), (12, "y3"), (18, "k1")):
        R(im, x, 33, x + 2, 35, "o1"); Hl(im, x, x + 2, 33, "o2"); P(im, x + 2, 35, "o0")
        R(im, x, 30, x + 2, 32, "g2"); P(im, x, 31, "g1"); P(im, x + 1, 30, c); P(im, x + 2, 31, c)
    pole(im, 5, 18, 29)
    out = finish_building(im, 3, 60)
    mini_flags(out, 7, 26, 20, sag=2)
    return out


sh.add_img("house_0", make_house_0())
sh.add_img("house_1", make_house_1())
sh.add_img("house_2", make_house_2())


def awning(im, x0, x1, y0, h, c1=("r2", "r3", "r4"), c2=("pl1", "pl3", "white"), stripe=4, wall_shadow="pl0"):
    # shadow it casts on the wall
    R(im, x0 + 1, y0 + h, x1 - 1, y0 + h + 2, wall_shadow)
    for x in range(x0, x1 + 1):
        k = ((x - x0) // stripe) % 2
        lo, mid, hi = c1 if k == 0 else c2
        for y in range(y0, y0 + h):
            c = mid
            if y == y0:
                c = hi
            elif y >= y0 + h - 2:
                c = lo
            P(im, x, y, c)
        # scalloped valance
        pos = (x - x0) % stripe
        drop = 2 if 0 < pos < stripe - 1 else 1
        for y in range(y0 + h, y0 + h + drop):
            P(im, x, y, mid)
        P(im, x, y0 + h + drop, "outline")
    Hl(im, x0, x1, y0 - 1, "outline")
    Vl(im, x0 - 1, y0, y0 + h + 1, "outline")
    Vl(im, x1 + 1, y0, y0 + h + 1, "outline")
    Hl(im, x0, x1, y0 + h - 1, c1[0])


FONT35 = {
    "C": ["111", "100", "100", "100", "111"],
    "A": ["010", "101", "111", "101", "101"],
    "F": ["111", "100", "110", "100", "100"],
    "E": ["111", "100", "110", "100", "111"],
}


def text35(im, x, y, s, c):
    for ch in s:
        for j, row in enumerate(FONT35[ch]):
            for i, b in enumerate(row):
                if b == "1":
                    P(im, x + i, y + j, c)
        x += 4


def shop_window(im, x0, y0, w, h, frame=("b0", "b1", "b2")):
    x1, y1 = x0 + w - 1, y0 + h - 1
    R(im, x0 - 1, y0 - 1, x1 + 1, y1 + 1, "outline")
    R(im, x0, y0, x1, y1, frame[1])
    Hl(im, x0, x1, y0, frame[2])
    R(im, x0 + 1, y0 + 1, x1 - 1, y1 - 1, LAMP[1] if LIT[0] else "b0")
    # warm interior + reflections
    R(im, x0 + 1, y0 + h // 2, x1 - 1, y1 - 1, LAMP[0] if LIT[0] else "#3b3a78")
    if LIT[0]:
        Hl(im, x0 + 1, x1 - 1, y0 + 1, LAMP[2])
        Hl(im, x0 + 1, x1 - 1, y1 - 1, "o2")
    for i in range(3):
        P(im, x0 + 2 + i, y0 + 3 - i, LAMP[2] if LIT[0] else "b2")
        P(im, x0 + 3 + i, y0 + 3 - i, LAMP[2] if LIT[0] else "b3")
    mx = (x0 + x1) // 2
    Vl(im, mx, y0 + 1, y1 - 1, frame[1])


def make_cafe():
    im = blank(80, 72)
    block(im, 2, 77, 9, 20, 71, PLASTER, ("wd1", "wd2", "wd3"), band=("b0", "b1", "b2"), batter=2, seed=11)
    # lower wall: timber panelling under the windows
    R(im, 3, 58, 76, 66, "wd3")
    Hl(im, 3, 76, 58, "wd4")
    for x in range(5, 76, 4):
        Vl(im, x, 59, 66, "wd2")
    P(im, 3, 58, "wd4")
    # windows + door
    shop_window(im, 8, 44, 21, 13)
    shop_window(im, 51, 44, 21, 13)
    # goodies on the sill inside
    for x, c in ((11, "y3"), (14, "k2"), (17, "o2"), (22, "pl3"), (25, "k1")):
        R(im, x, 53, x + 1, 55, c); P(im, x, 53, "white")
    for x, c in ((54, "pl3"), (58, "o2"), (62, "y3"), (66, "k2"), (69, "pl3")):
        R(im, x, 54, x + 1, 55, c); P(im, x, 53, c)
    flower_box(im, 8, 28, 60, flowers=("k1", "y3", "k3"))
    flower_box(im, 51, 71, 60, flowers=("y3", "k1", "k3"))
    door(im, 40, 71, w=12, h=25, wood=("b0", "b1", "b2"), lintel=None)
    # door glass
    R(im, 36, 49, 44, 58, "outline")
    R(im, 37, 50, 43, 57, "b0"); P(im, 38, 51, "b3"); P(im, 39, 51, "b2"); P(im, 38, 52, "b2")
    if LIT[0]:
        R(im, 37, 50, 43, 57, LAMP[1]); Hl(im, 37, 43, 57, LAMP[0]); Hl(im, 37, 43, 50, LAMP[2])
    Vl(im, 40, 50, 57, "b1")
    # awning
    awning(im, 5, 74, 32, 8)
    # string lights under the eave
    for i, x in enumerate(range(6, 75, 5)):
        P(im, x, 27, "outline_soft"); P(im, x + 1, 28, "outline_soft"); P(im, x + 2, 28, "outline_soft")
        P(im, x + 3, 27, "outline_soft"); P(im, x + 4, 27, "outline_soft")
        P(im, x + 2, 29, "y4" if i % 2 == 0 else "y3")
        P(im, x + 2, 30, "y2" if i % 2 == 0 else "o2")
    # sign on the roof edge
    R(im, 24, 3, 55, 17, "wd1")
    R(im, 25, 4, 54, 16, "cream")
    Hl(im, 25, 54, 16, "pl1")
    Hl(im, 25, 54, 4, "white")
    text35(im, 37, 8, "CAFE", "r1")
    cup = G("""
    .s.s...
    ..s.s..
    .......
    wwwww..
    wbbbwww
    wbbbw.w
    wwwwwww
    .www...
    """, "s=s2 w=r2 b=wd1")
    paste(im, cup, 28, 6)
    for x in (27, 51):
        Vl(im, x, 17, 19, "wd1")
    out = finish_building(im, 2, 77)
    return out


sh.add_img("cafe", make_cafe())


def make_stall():
    im = blank(48, 48)
    # posts (back pair shorter, drawn first)
    for x in (4, 42):
        R(im, x, 14, x + 1, 44, "wd2"); Vl(im, x, 14, 44, "wd3")
    # counter
    R(im, 3, 30, 44, 45, "wd2")
    R(im, 2, 27, 45, 30, "wd3"); Hl(im, 2, 45, 27, "wd4"); Hl(im, 2, 45, 30, "wd1")
    for x in range(6, 44, 5):
        Vl(im, x, 31, 45, "wd1")
    Hl(im, 3, 44, 45, "wd0")
    # cloth draped over the counter front
    for x in range(14, 34):
        k = ((x - 14) // 4) % 2
        for y in range(31, 40 + (1 if (x - 14) % 4 in (1, 2) else 0)):
            P(im, x, y, "y2" if k == 0 else "pl3")
        P(im, x, 31, "y1" if k == 0 else "pl1")
    # crates of goods on the counter
    def goods(x0, cols):
        R(im, x0, 23, x0 + 10, 28, "wd2"); Hl(im, x0, x0 + 10, 28, "wd0")
        Hl(im, x0, x0 + 10, 25, "wd1")
        for x in range(x0, x0 + 11, 5):
            Vl(im, x, 23, 28, "wd3")
        for i in range(5):
            cx_ = x0 + 1 + i * 2
            R(im, cx_, 20 + (i % 2), cx_ + 1, 22, cols[0])
            P(im, cx_, 20 + (i % 2), cols[1])
        Hl(im, x0 + 1, x0 + 9, 22, cols[2])
    goods(5, ("o2", "o3", "o1"))
    goods(19, ("g2", "g4", "g1"))
    goods(33, ("r3", "r4", "r2"))
    # canopy: striped, sloping toward the viewer
    for y in range(2, 15):
        t = (y - 2) / 12.0
        x0 = int(round(5 - 4 * t))
        x1 = 47 - x0
        for x in range(x0, x1 + 1):
            u = (x - 23.5) / max(1.0, (x1 - x0) / 2.0)   # -1..1 across the canopy
            k = int(math.floor((u + 1) * 3.0 + 0.0001)) % 2
            lo, mid, hi = ("b1", "b2", "b3") if k == 0 else ("pl1", "pl3", "white")
            c = mid
            if y == 2:
                c = hi
            elif y >= 13:
                c = lo
            P(im, x, y, c)
    for x in range(1, 47):
        pos = (x - 1) % 5
        drop = 3 if 0 < pos < 4 else 2
        u = (x - 23.5) / 23.0
        k = int(math.floor((u + 1) * 3.0 + 0.0001)) % 2
        mid = "b2" if k == 0 else "pl3"
        for y in range(15, 15 + drop):
            P(im, x, y, mid)
    Hl(im, 1, 46, 15, "b0")
    for x in range(1, 47):
        if im.getpixel((x, 15)) == rgba(C["b0"]):
            u = (x - 23.5) / 23.0
            k = int(math.floor((u + 1) * 3.0 + 0.0001)) % 2
            P(im, x, 15, "b1" if k == 0 else "pl1")
    out = ol(im)
    ground_shadow(out, 3, 44)
    return out


sh.add_img("stall", make_stall())


# ---------------------------------------------------------------------------
# VILLAGE PROPS
# ---------------------------------------------------------------------------
def make_table_umbrella():
    im = blank(32, 48)
    # table foot and leg
    ell(im, 15.5, 44.5, 5.5, 1.6, "wd1")
    R(im, 14, 38, 17, 44, "wd2"); Vl(im, 14, 38, 44, "wd3"); Vl(im, 17, 38, 44, "wd1")
    # round table top
    ell(im, 15.5, 36.0, 11.5, 4.0, "wd1")
    ell(im, 15.5, 34.5, 11.5, 4.0, "wd3")
    ell(im, 14.5, 34.0, 9.0, 2.6, "wd4")
    # the parasol shades the far (east) side of the table top: one step down the wood ramp
    step = {rgba(K("wd4")): "wd3", rgba(K("wd3")): "wd2"}
    for y in range(30, 39):
        for x in range(19, 28):
            c = step.get(im.getpixel((x, y)))
            if c and (x >= 21 or (x + y) % 2 == 0):
                P(im, x, y, c)
    # pole
    R(im, 15, 16, 16, 33, "wd2"); Vl(im, 15, 16, 33, "wd4")
    # a cup and a plate with a biscuit
    R(im, 7, 32, 9, 34, "white"); P(im, 10, 33, "white"); Hl(im, 7, 9, 32, "wd1"); Hl(im, 7, 9, 35, "pl1")
    Hl(im, 20, 24, 35, "pl3"); Hl(im, 21, 23, 34, "d2"); P(im, 21, 34, "d3")
    # parasol
    for y in range(3, 17):
        t = (y - 3) / 13.0
        hw = 15.5 * math.sqrt(max(0.0, 1 - (1 - t) ** 2 * 0.92))
        x0, x1 = int(round(15.5 - hw)), int(round(15.5 + hw))
        for x in range(x0, x1 + 1):
            u = (x - 15.5) / max(1.0, hw)
            k = int(math.floor((u + 1) * 2.999)) % 2
            lo, mid, hi = ("r2", "r3", "r4") if k == 0 else ("pl1", "pl3", "white")
            c = mid
            if u < -0.2 and t < 0.75 and (x - x0) in (1, 2):
                c = hi
            if y >= 15 or u > 0.72:
                c = lo
            P(im, x, y, c)
    # scalloped hem
    for x in range(0, 32):
        u = (x - 15.5) / 15.5
        k = int(math.floor((u + 1) * 2.999)) % 2
        seg = (u + 1) * 2.999 % 1.0
        if 0.2 < seg < 0.8:
            P(im, x, 17, "r3" if k == 0 else "pl3")
    R(im, 15, 1, 16, 2, "y2"); P(im, 15, 1, "y4")
    out = ol(im)
    return out


sh.add_img("table_umbrella", make_table_umbrella())


def make_table():
    im = blank(16, 16)
    R(im, 3, 9, 4, 14, "wd2"); Vl(im, 3, 9, 14, "wd3")
    R(im, 11, 9, 12, 14, "wd2"); Vl(im, 12, 9, 14, "wd1")
    R(im, 7, 9, 8, 12, "wd1")
    ell(im, 7.5, 6.8, 6.6, 3.6, "wd1")
    ell(im, 7.5, 5.5, 6.6, 3.6, "wd3")
    ell(im, 7.0, 5.0, 4.8, 2.0, "wd4")
    return ol(im)


def make_stool():
    im = blank(16, 16)
    R(im, 4, 9, 5, 14, "wd2"); Vl(im, 4, 9, 14, "wd3")
    R(im, 10, 9, 11, 14, "wd2"); Vl(im, 11, 9, 14, "wd1")
    ell(im, 7.5, 8.2, 5.0, 2.8, "r1")
    ell(im, 7.5, 7.0, 5.0, 2.8, "r2")
    ell(im, 7.0, 6.4, 3.2, 1.4, "r3")
    P(im, 5, 6, "r4"); P(im, 6, 5, "r4")
    return ol(im)


sh.add_img("table", make_table())
sh.add_img("stool", make_stool())


def make_pingpong():
    im = blank(48, 32)
    # legs (back pair first)
    for x in (9, 37):
        R(im, x, 23, x + 1, 27, "grey0")
    for x in (4, 42):
        R(im, x, 23, x + 1, 30, "grey1"); Vl(im, x, 23, 30, "grey2")
    Hl(im, 6, 41, 27, "grey0")
    # top
    R(im, 2, 5, 45, 21, "p2")
    R(im, 2, 22, 45, 23, "p0")
    Hl(im, 2, 45, 22, "p1")
    # lighter sheen toward the top-left
    R(im, 3, 6, 22, 12, "p3")
    R(im, 25, 6, 44, 9, "p3")
    for x, y in ((21, 12), (22, 12), (22, 11), (20, 12), (44, 9), (43, 9), (44, 8)):
        P(im, x, y, "p2")
    # white lines
    Hl(im, 2, 45, 5, "white"); Hl(im, 2, 45, 21, "pl2")
    Vl(im, 2, 5, 21, "white"); Vl(im, 45, 5, 21, "pl2")
    Hl(im, 3, 44, 13, "sn1")
    # paddle and ball
    ell(im, 10.0, 16.5, 3.0, 2.2, "r2"); Hl(im, 8, 11, 15, "r3"); R(im, 13, 17, 15, 18, "wd3"); P(im, 15, 18, "wd2")
    R(im, 34, 9, 35, 10, "o2"); P(im, 34, 9, "o3"); P(im, 36, 11, "p1"); P(im, 35, 11, "p1")
    # net, edge-on
    R(im, 23, 2, 24, 21, "s4")
    for y in range(3, 22, 2):
        P(im, 23, y, "s2"); P(im, 24, y + 1, "s2")
    Hl(im, 23, 24, 2, "white")
    R(im, 23, 20, 24, 23, "grey1"); R(im, 23, 1, 24, 1, "grey1")
    Vl(im, 22, 2, 21, "p0")
    return ol(im)


sh.add_img("pingpong_table", make_pingpong())


def make_bench():
    im = blank(32, 16)
    # legs
    for x in (3, 26):
        R(im, x, 9, x + 2, 14, "wd2"); Vl(im, x, 9, 14, "wd3"); Vl(im, x + 2, 9, 14, "wd1")
    # back rest
    R(im, 2, 1, 29, 5, "wd3"); Hl(im, 2, 29, 1, "wd4"); Hl(im, 2, 29, 3, "wd2"); Hl(im, 2, 29, 5, "wd1")
    for x in (2, 29):
        Vl(im, x, 1, 8, "wd2")
    # seat
    R(im, 1, 7, 30, 10, "wd3"); Hl(im, 1, 30, 7, "wd4"); Hl(im, 1, 30, 8, "wd4"); Hl(im, 1, 30, 11, "wd1")
    for x in range(8, 30, 8):
        P(im, x, 9, "wd2"); P(im, x, 10, "wd2")
    Hl(im, 1, 30, 6, "wd0")
    return ol(im)


sh.add_img("bench", make_bench())


def make_well():
    im = blank(32, 32)
    # posts
    for x in (4, 26):
        R(im, x, 6, x + 1, 22, "wd2"); Vl(im, x, 6, 22, "wd3")
    # stone drum: top ellipse cy=20, bottom cy=26
    for cy in range(26, 19, -1):
        ell(im, 15.5, cy, 12.5, 5.0, "s3")
    for y in range(21, 31):
        for x in range(3, 29):
            if opaque(im, x, y) and im.getpixel((x, y)) == rgba(C["s3"]):
                u = (x - 15.5) / 12.5
                if (y - 21) % 4 == 3:
                    P(im, x, y, "s1")
                elif (x + ((y - 21) // 4) * 3) % 6 == 0:
                    P(im, x, y, "s1")
                elif u > 0.55:
                    P(im, x, y, "s2")
                elif u < -0.6:
                    P(im, x, y, "s4")
    ell(im, 15.5, 20.0, 12.5, 5.0, "s4")
    ell(im, 15.5, 20.0, 12.5, 5.0, "s4")
    for a in range(0, 360, 4):
        ra = math.radians(a)
        x, y = 15.5 + 11.6 * math.cos(ra), 20.0 + 4.3 * math.sin(ra)
        if 200 < a < 330:
            P(im, int(round(x)), int(round(y)), "s5")
    ell(im, 15.5, 20.0, 9.0, 3.2, "s0")
    ell(im, 15.5, 21.0, 8.0, 2.2, "w0")
    Hl(im, 11, 14, 21, "w2"); P(im, 16, 22, "w2")
    # rope + bucket
    Vl(im, 15, 7, 13, "sa0"); Vl(im, 16, 7, 13, "d2")
    R(im, 13, 13, 18, 18, "wd3"); Vl(im, 13, 13, 18, "wd4"); Vl(im, 18, 13, 18, "wd1")
    Hl(im, 13, 18, 15, "grey2"); Hl(im, 13, 18, 13, "wd1"); P(im, 13, 15, "grey3")
    # little shingled roof
    for y in range(1, 8):
        t = (y - 1) / 6.0
        x0 = int(round(7 - 6 * t))
        Hl(im, x0, 31 - x0, y, "r2" if y % 2 else "r1")
        P(im, x0, y, "r3"); P(im, x0 + 1, y, "r3")
        P(im, 31 - x0, y, "r0")
    for y in range(2, 8, 2):
        for x in range(4 + (y % 4), 28, 4):
            if opaque(im, x, y):
                P(im, x, y, "r0")
    Hl(im, 7, 24, 1, "r4")
    Hl(im, 1, 30, 7, "r0")
    return ol(im)


sh.add_img("well", make_well())


def make_signpost(foot="grass"):
    """foot: "grass" (a tuft at the post), "bare" (paving, dirt), "snow" (caps of snow and a drift)."""
    im = blank(16, 24)
    R(im, 7, 2, 8, 22, "wd2"); Vl(im, 7, 2, 22, "wd3")
    P(im, 7, 1, "wd4"); P(im, 8, 1, "wd3")
    # board pointing right
    R(im, 3, 4, 12, 8, "wd4"); Hl(im, 3, 12, 8, "wd3")
    for i in range(3):
        Vl(im, 13 + i, 4 + i, 8 - i, "wd4")
    P(im, 13, 8, "wd3"); P(im, 14, 7, "wd3")
    Hl(im, 5, 10, 6, "wd1"); P(im, 8, 6, "wd4")
    # board pointing left
    R(im, 3, 12, 12, 16, "wd4"); Hl(im, 3, 12, 16, "wd3")
    for i in range(3):
        Vl(im, 2 - i, 12 + i, 16 - i, "wd4")
    P(im, 2, 16, "wd3"); P(im, 1, 15, "wd3")
    Hl(im, 5, 10, 14, "wd1"); P(im, 7, 14, "wd4")
    if foot == "grass":
        # tuft of grass at the foot
        P(im, 5, 22, "g1"); P(im, 6, 21, "g2"); P(im, 6, 22, "g2"); P(im, 9, 22, "g2"); P(im, 10, 21, "g2"); P(im, 10, 22, "g1")
    elif foot == "bare":
        # a couple of setts wedging the post
        P(im, 6, 22, "s2"); P(im, 9, 22, "s3"); P(im, 9, 21, "s3")
    if foot != "snow":
        return ol(im)
    out = ol(im)
    # snow lying on the boards and the post top, and a little drift round the foot (painted over the outline,
    # so the caps sit ON the wood)
    for x in range(3, 14):
        P(out, x, 3, "sn3" if x < 11 else "sn2")
    P(out, 13, 4, "sn2"); P(out, 6, 2, "sn3"); P(out, 7, 2, "sn3"); P(out, 4, 4, "sn2")
    P(out, 7, 0, "sn3"); P(out, 8, 0, "sn3"); P(out, 7, 1, "sn3"); P(out, 8, 1, "sn2")
    for x in range(2, 13):
        P(out, x, 11, "sn3" if x < 9 else "sn2")
    P(out, 2, 12, "sn2"); P(out, 11, 12, "sn2")
    for x, y, c in ((4, 23, "sn1"), (5, 23, "sn2"), (6, 23, "sn2"), (7, 23, "sn2"), (8, 23, "sn2"), (9, 23, "sn1"), (10, 23, "sn1"), (11, 23, "sn1"),
                    (5, 22, "sn3"), (6, 22, "sn3"), (9, 22, "sn2"), (10, 22, "sn2"), (6, 21, "sn3"), (9, 21, "sn3")):
        P(out, x, y, c)
    return out


sh.add_img("signpost", make_signpost())
sh.add_img("signpost_bare", make_signpost("bare"))
sh.add_img("signpost_snow", make_signpost("snow"))


# The garden fence. Two rails with air between them (the grass shows through), a post in the middle of every
# tile, and proper ends: a run starts and stops on a post instead of on a sawn-off rail. Rails are edged with
# dark wood rather than the plum outline, so a 16px fence is not half ink; posts keep the outline.
# The game lays the cast shadow on the ground itself (world.js, SHADOWS), so none is drawn here.
FENCE_RAILS = (5, 11)  # top row of each two-pixel rail; rows 8 and 9 between them stay clear


def fence_post_img(im):
    R(im, 6, 3, 9, 14, "wd3")
    Vl(im, 6, 3, 14, "wd4")
    Vl(im, 9, 3, 14, "wd1")
    Hl(im, 6, 9, 3, "wd4")
    P(im, 9, 3, "wd3")
    P(im, 7, 8, "wd2"); P(im, 8, 12, "wd2"); P(im, 8, 6, "wd2")


def fence_rails(im, x0, x1, cap_l=False, cap_r=False):
    """Two rails from x0 to x1, each with a lit top, a shaded underside and a dark edge above and below."""
    for y in FENCE_RAILS:
        Hl(im, x0, x1, y - 1, "outline")
        Hl(im, x0, x1, y, "wd4")
        Hl(im, x0, x1, y + 1, "wd2")
        Hl(im, x0, x1, y + 2, "wd0")
        for x in range(x0 + 3, x1, 7):  # a little grain
            P(im, x, y, "wd3")


def fence_piece(x0, x1):
    im = blank(16, 16)
    fence_rails(im, x0, x1)
    post = blank(16, 16)
    fence_post_img(post)
    paste(im, ol(post), 0, 0)
    return im


def make_fence_h():
    return fence_piece(0, 15)


def make_fence_h_l():
    """West end of a run: the rails start at the post."""
    return fence_piece(8, 15)


def make_fence_h_r():
    """East end of a run: the rails stop at the post."""
    return fence_piece(0, 8)


def fence_v_img(rail_from):
    """A fence running north-south, seen end on: one post per tile and the rails as a narrow strip behind it.
    The sprite is 20 tall and anchored on row 15, so the strip hangs 4px below the tile and meets the top of
    the post in the tile to the south (another fence_v, a corner piece, or a lone fence_post)."""
    im = blank(16, 20)
    Vl(im, 6, rail_from, 19, "outline")
    Vl(im, 7, rail_from, 19, "wd4")
    Vl(im, 8, rail_from, 19, "wd2")
    Vl(im, 9, rail_from, 19, "wd0")
    post = blank(16, 20)
    fence_post_img(post)
    paste(im, ol(post), 0, 0)
    return im


def make_fence_v():
    return fence_v_img(0)


def make_fence_v_n():
    """North end of a north-south run: nothing above the post."""
    return fence_v_img(14)


def make_fence_post():
    im = blank(16, 16)
    fence_post_img(im)
    return ol(im)


sh.add_img("fence_h", make_fence_h())
sh.add_img("fence_h_l", make_fence_h_l())
sh.add_img("fence_h_r", make_fence_h_r())
sh.add_img("fence_v", make_fence_v(), anchor=(8, 15))
sh.add_img("fence_v_n", make_fence_v_n(), anchor=(8, 15))
sh.add_img("fence_post", make_fence_post())


def make_bridge_h():
    im = blank(16, 16)
    # deck: boards run north-south
    for x in range(16):
        k = x % 4
        c = "wd4" if k == 0 else ("wd1" if k == 3 else "wd3")
        Vl(im, x, 3, 12, c)
    for x, y in ((1, 6), (5, 10), (9, 5), (13, 9), (6, 7)):
        P(im, x, y, "wd2")
    # rails along the far and near edges
    for y0, cols in ((0, ("outline", "wd4", "wd2", "wd0")), (12, ("wd0", "wd4", "wd2", "outline"))):
        for i, c in enumerate(cols):
            Hl(im, 0, 15, y0 + i, c)
    for y0 in (0, 12):
        R(im, 5, y0 - 1, 10, y0 + 3, "outline")
        R(im, 6, y0, 9, y0 + 2, "wd3"); Hl(im, 6, 9, y0, "wd4"); P(im, 6, y0 + 1, "wd4"); P(im, 9, y0 + 2, "wd2")
    return im


def make_bridge_shadow():
    """The bridge's shadow on the river: a short band of darkened water for the top of the water tile south
    of the bridge. Opaque (the game draws it over the animated water as a water decoration), ragged below."""
    im = blank(16, 4)
    c = "#%02x%02x%02x" % tuple(int(round(a * 0.72 + b * 0.28)) for a, b in zip(rgba(K("w2"))[:3], rgba(K("shadow"))[:3]))
    R(im, 0, 0, 15, 2, c)
    for x in range(16):
        if x % 4 in (0, 1):
            P(im, x, 3, c)
    return im


sh.add_img("bridge_shadow", make_bridge_shadow())


def make_bridge_v():
    im = blank(16, 16)
    # deck: boards run east-west
    for y in range(16):
        k = y % 4
        c = "wd4" if k == 0 else ("wd1" if k == 3 else "wd3")
        Hl(im, 3, 12, y, c)
    for x, y in ((5, 1), (9, 6), (6, 10), (10, 13), (8, 2)):
        P(im, x, y, "wd2")
    # rails
    for x0, cols in ((0, ("outline", "wd4", "wd2", "wd0")), (12, ("wd0", "wd4", "wd2", "outline"))):
        for i, c in enumerate(cols):
            Vl(im, x0 + i, 0, 15, c)
    # posts
    for x0 in (0, 12):
        R(im, x0, 5, x0 + 3, 10, "outline")
        R(im, x0 + 1, 5, x0 + 2, 9, "wd3"); P(im, x0 + 1, 5, "wd4"); P(im, x0 + 2, 5, "wd4"); P(im, x0 + 1, 6, "wd4")
        Hl(im, x0, x0 + 3, 4, "outline")
    return im


sh.add_img("bridge_h", make_bridge_h())
sh.add_img("bridge_v", make_bridge_v())


def make_crate():
    im = blank(16, 16)
    R(im, 2, 2, 13, 5, "wd4")
    Hl(im, 2, 13, 2, "cream"); Vl(im, 6, 3, 5, "wd3"); Vl(im, 10, 3, 5, "wd3")
    R(im, 2, 6, 13, 14, "wd3")
    Hl(im, 2, 13, 6, "wd2"); Hl(im, 2, 13, 14, "wd1"); Vl(im, 2, 6, 14, "wd2"); Vl(im, 13, 6, 14, "wd1")
    Hl(im, 3, 12, 7, "wd4")
    line(im, 3, 13, 12, 8, "wd2")
    line(im, 3, 12, 11, 8, "wd4")
    for x, y in ((3, 8), (12, 13)):
        P(im, x, y, "grey1")
    return ol(im)


def make_barrel():
    im = blank(16, 16)
    prof = {3: 5, 4: 5.5, 5: 6, 6: 6, 7: 6, 8: 6, 9: 6, 10: 6, 11: 6, 12: 5.5, 13: 5.5, 14: 5}
    for y, hw in prof.items():
        x0, x1 = int(7.5 - hw + 0.5), int(7.5 + hw - 0.5)
        for x in range(x0, x1 + 1):
            i = x - x0
            c = "wd3"
            if i == 1:
                c = "wd4"
            elif x >= x1 - 1:
                c = "wd1"
            elif (x - 2) % 3 == 0:
                c = "wd2"
            P(im, x, y, c)
        if y in (7, 12):
            for x in range(x0, x1 + 1):
                P(im, x, y, "grey3" if x - x0 in (1, 2) else ("grey1" if x >= x1 - 1 else "grey2"))
    # lid
    ell(im, 7.5, 3.3, 5.0, 2.2, "wd2")
    ell(im, 7.5, 2.9, 5.0, 2.0, "wd4")
    Hl(im, 4, 11, 3, "wd3"); Hl(im, 5, 10, 2, "cream"); P(im, 7, 3, "wd2"); P(im, 8, 3, "wd2")
    return ol(im)


def make_basket_beans():
    im = blank(16, 16)
    # wicker body
    prof = {7: 6.5, 8: 6.5, 9: 6, 10: 6, 11: 5.5, 12: 5.5, 13: 5, 14: 4.5}
    for y, hw in prof.items():
        x0, x1 = int(7.5 - hw + 0.5), int(7.5 + hw - 0.5)
        for x in range(x0, x1 + 1):
            c = "d3" if (x + y) % 2 == 0 else "d2"
            if x - x0 < 2:
                c = "d4" if (x + y) % 2 == 0 else "d3"
            if x1 - x < 2:
                c = "d1"
            P(im, x, y, c)
    Hl(im, 1, 14, 7, "d4"); Hl(im, 1, 14, 8, "d2"); P(im, 1, 7, "sa3"); P(im, 2, 7, "sa3")
    # heap of green beans
    ell(im, 7.5, 5.0, 5.5, 2.6, "g1")
    pods = [((3, 5), (7, 3)), ((5, 6), (10, 4)), ((8, 3), (12, 5)), ((4, 3), (6, 2)), ((9, 6), (12, 6)), ((6, 4), (9, 2))]
    for i, ((xa, ya), (xb, yb)) in enumerate(pods):
        line(im, xa, ya, xb, yb, "g3" if i % 2 == 0 else "g2")
    P(im, 7, 3, "g4"); P(im, 10, 4, "g4"); P(im, 6, 2, "g4"); P(im, 12, 5, "g3")
    P(im, 13, 4, "g2"); P(im, 2, 5, "g2")
    return ol(im)


sh.add_img("crate", make_crate())
sh.add_img("barrel", make_barrel())
sh.add_img("basket_beans", make_basket_beans())


SCARECROW = G("""
................
................
.....yyyyyy.....
....yhhhhyyd....
....yhyyyyyd....
....rrrrrrrr....
..yyhhyyyyyyyd..
.yyhyyyyyyyyydd.
....sssssssS....
....sesssseS....
....sssssssS....
....sksssksS....
.....skkksS.....
....rrrrrrrR....
.tLbbbbrrbbbbBt.
.tLbBbbbRbbBbBt.
.t.LbbbbbbbbB.t.
....LbBbbBbB....
....LbbbbbbB....
....LbBbbBbB....
....LbbbobbB....
....LbbbbbbB....
...tttttttttt...
...t.tt.td.td...
.......wW.......
.......wW.......
.......wW.......
.......wW.......
.......wW.......
.......wW.......
......gwWg......
""", "y=y2 h=y3 d=y1 r=r3 R=r1 s=sa2 S=sa0 e=black k=r1 t=y3 L=b3 b=b2 B=b1 o=o2 w=wd3 W=wd1 g=g1", 16, 32)


def make_scarecrow(bare=False):
    im = blank(16, 32)
    paste(im, SCARECROW, 0, 0)
    if bare:
        # standing on the path: no tuft, a little heaped earth instead
        for y in range(28, 32):
            for x in range(16):
                if im.getpixel((x, y)) == rgba(C["g1"]):
                    P(im, x, y, "d1")
    return ol(im)


sh.add_img("scarecrow", make_scarecrow())
sh.add_img("scarecrow_bare", make_scarecrow(True))


def make_noticeboard():
    im = blank(32, 32)
    for x in (4, 26):
        R(im, x, 6, x + 1, 30, "wd2"); Vl(im, x, 6, 30, "wd3")
    R(im, 2, 8, 29, 24, "wd2")
    Hl(im, 2, 29, 8, "wd3"); Hl(im, 2, 29, 24, "wd1"); Vl(im, 29, 9, 24, "wd1")
    R(im, 4, 10, 27, 22, "d3")
    Hl(im, 4, 27, 10, "d2")
    for x, y in ((6, 20), (13, 12), (22, 21), (18, 17), (9, 15)):
        P(im, x, y, "d4")
    # papers
    R(im, 5, 11, 11, 19, "cream"); Hl(im, 5, 11, 19, "pl1")
    for y in (13, 15, 17):
        Hl(im, 6, 10 - (y % 3), y, "s2")
    P(im, 8, 11, "r3")
    R(im, 13, 12, 19, 17, "y3"); Hl(im, 13, 19, 17, "y1"); P(im, 16, 12, "b2")
    Hl(im, 14, 18, 14, "y0"); Hl(im, 14, 17, 15, "y0")
    R(im, 21, 11, 26, 20, "white"); Hl(im, 21, 26, 20, "pl1"); P(im, 23, 11, "r3")
    # a paw print on the right-hand note
    R(im, 23, 16, 24, 17, "r2"); P(im, 22, 15, "r2"); P(im, 23, 14, "r2"); P(im, 24, 14, "r2"); P(im, 25, 15, "r2")
    R(im, 13, 19, 18, 22, "k3"); Hl(im, 14, 17, 20, "k1"); P(im, 15, 19, "g2")
    # little roof
    for y in range(2, 7):
        x0 = max(0, 5 - y)
        Hl(im, x0, 31 - x0, y, "r1" if y % 2 else "r2")
        P(im, x0, y, "r3")
    Hl(im, 3, 28, 2, "r4")
    Hl(im, 0, 31, 6, "r0")
    out = ol(im)
    return out


sh.add_img("noticeboard", make_noticeboard())


def make_mailbox(bare=False):
    im = blank(16, 24)
    R(im, 7, 12, 8, 22, "wd2"); Vl(im, 7, 12, 22, "wd3")
    # box with an arched top
    R(im, 3, 5, 12, 12, "r2")
    Hl(im, 4, 11, 4, "r2"); Hl(im, 5, 10, 3, "r3")
    Hl(im, 4, 6, 4, "r3"); Vl(im, 3, 5, 12, "r3"); P(im, 4, 5, "r4"); P(im, 5, 4, "r4")
    R(im, 11, 5, 12, 12, "r1"); Hl(im, 3, 12, 12, "r0")
    # slot + label
    Hl(im, 5, 9, 7, "r0"); R(im, 5, 9, 9, 10, "cream"); P(im, 7, 9, "r1")
    # little flag, up: there is mail
    Vl(im, 13, 3, 8, "y1"); R(im, 13, 2, 14, 4, "y3"); P(im, 14, 4, "y1")
    if not bare:
        P(im, 6, 22, "g2"); P(im, 9, 22, "g1"); P(im, 5, 22, "g1")
    else:
        P(im, 6, 22, "s2"); P(im, 9, 22, "s3")
    return ol(im)


sh.add_img("mailbox", make_mailbox())
sh.add_img("mailbox_bare", make_mailbox(True))


# ---------------------------------------------------------------------------
# COZY PROPS
# ---------------------------------------------------------------------------
def make_dog_bed():
    """Shaggy cream donut bed (the one Francois slept in)."""
    im = blank(32, 24)
    cx, cy = 15.5, 12.6
    RX, RY = 13.6, 9.2

    def edge(a):
        # scalloped, tufty rim
        return 1.0 + 0.055 * math.sin(a * 13) + 0.03 * math.sin(a * 7 + 1.0)

    for y in range(24):
        for x in range(32):
            dx, dy = (x - cx) / RX, (y - cy) / RY
            a = math.atan2(dy, dx)
            if math.hypot(dx, dy) <= edge(a):
                lit = -(dx * 0.5 + dy * 0.85)
                c = "cream"
                if lit > 0.45:
                    c = "white"
                elif lit < -0.72:
                    c = "pl1"
                elif lit < -0.42:
                    c = "pl2"
                P(im, x, y, c)
    # hollow: shaded inner wall at the back, soft pad below
    hx, hy = 15.5, 10.6
    ell(im, hx, hy, 8.6, 4.6, "pl0")
    ell(im, hx + 0.3, hy + 0.9, 8.2, 3.9, "pl1")
    ell(im, hx + 0.6, hy + 1.6, 7.2, 3.0, "pl2")
    ell(im, hx + 1.6, hy + 2.0, 4.6, 1.5, "pl3")
    # fur strokes radiating round the rim
    rnd = random.Random(8)
    for i in range(30):
        a = i * (2 * math.pi / 30) + rnd.uniform(-0.06, 0.06)
        for rr, kind in ((0.80, 0), (0.90, 1)):
            x = int(round(cx + math.cos(a) * RX * rr))
            y = int(round(cy + math.sin(a) * RY * rr))
            if not opaque(im, x, y):
                continue
            if math.hypot((x - hx) / 9.2, (y - hy) / 5.2) <= 1.0:
                continue
            c = im.getpixel((x, y))
            if (i + kind) % 2:
                continue
            if c == rgba(C["white"]):
                P(im, x, y, "cream")
            elif c == rgba(C["cream"]):
                P(im, x, y, "pl2")
            elif c == rgba(C["pl2"]):
                P(im, x, y, "pl1")
            elif c == rgba(C["pl1"]):
                P(im, x, y, "pl0")
    # a few bright tufts on the front rim
    for x, y in ((8, 17), (12, 19), (17, 19), (22, 18), (5, 13), (26, 14)):
        if opaque(im, x, y):
            P(im, x, y, "white")
    return ol(im)


sh.add_img("dog_bed", make_dog_bed())


def make_cushion(ramp):
    lo, mid, hi, hh = ramp
    im = blank(16, 12)
    R(im, 2, 2, 13, 9, mid)
    Hl(im, 3, 12, 1, mid); Hl(im, 3, 12, 10, lo)
    Hl(im, 3, 12, 2, hi); Hl(im, 4, 9, 1, hi)
    R(im, 2, 8, 13, 9, lo)
    Vl(im, 13, 3, 9, lo)
    Vl(im, 2, 3, 6, hi)
    P(im, 3, 3, hh); P(im, 4, 2, hh); P(im, 4, 3, hi); P(im, 5, 2, hh)
    # embroidered diamond in the middle
    for x, y in ((7, 4), (8, 4), (6, 5), (9, 5), (7, 6), (8, 6)):
        P(im, x, y, "y3" if mid != K("y1") and mid != "y1" else "r2")
    out = ol(im)
    # tassels on the corners
    for x, y in ((1, 1), (14, 1), (1, 10), (14, 10)):
        P(out, x, y, "y3" if mid != "y1" else "r3")
    for x, y in ((0, 0), (15, 0), (0, 11), (15, 11), (1, 11), (14, 11), (0, 10), (15, 10), (0, 1), (15, 1), (1, 0), (14, 0)):
        P(out, x, y, "outline")
    return out


sh.add_img("cushion_red", make_cushion(("r1", "r2", "r3", "r4")))
sh.add_img("cushion_blue", make_cushion(("b0", "b1", "b2", "b3")))
sh.add_img("cushion_gold", make_cushion(("y0", "y1", "y2", "y3")))


def make_bowl(kind):
    im = blank(16, 12)
    lo, mid, hi = ("r1", "r2", "r3") if kind == "food" else ("b0", "b1", "b2")
    prof = {4: 7, 5: 7, 6: 7, 7: 6.5, 8: 6, 9: 5.5, 10: 5}
    for y, hw in prof.items():
        x0, x1 = int(7.5 - hw + 0.5), int(7.5 + hw - 0.5)
        Hl(im, x0, x1, y, mid)
        P(im, x0, y, hi); P(im, x0 + 1, y, hi)
        P(im, x1, y, lo); P(im, x1 - 1, y, lo)
    Hl(im, 3, 12, 10, lo)
    ell(im, 7.5, 3.5, 7.0, 2.6, hi)
    if kind == "food":
        ell(im, 7.5, 3.4, 5.6, 1.7, "wd2")
        for x, y, c in ((4, 3, "wd3"), (6, 2, "d3"), (8, 3, "wd3"), (10, 2, "d3"), (11, 4, "wd1"), (7, 4, "wd1"), (5, 4, "d2"), (9, 4, "d3")):
            P(im, x, y, c)
        Hl(im, 5, 10, 1, "wd3"); P(im, 6, 1, "d3"); P(im, 9, 1, "d3"); Hl(im, 6, 8, 0, "wd2")
        # bone mark
        Hl(im, 6, 9, 7, "cream"); P(im, 5, 6, "cream"); P(im, 5, 8, "cream"); P(im, 10, 6, "cream"); P(im, 10, 8, "cream")
    else:
        ell(im, 7.5, 3.6, 5.6, 1.7, "w2")
        Hl(im, 4, 7, 3, "w4"); P(im, 9, 4, "w3"); Hl(im, 3, 12, 5, "w1") if False else None
        # paw mark
        R(im, 7, 8, 8, 8, "cream"); P(im, 6, 7, "cream"); P(im, 9, 7, "cream"); P(im, 7, 6, "cream"); P(im, 8, 6, "cream")
    return ol(im)


sh.add_img("food_bowl", make_bowl("food"))
sh.add_img("water_bowl", make_bowl("water"))


def make_offering(n):
    """The brass bowl by the great hall's door, on its stand. n: 0 empty, 1 some biscuits, 2 heaped."""
    im = blank(16, 22)
    # the stand: a low table with a red cloth over it
    R(im, 3, 17, 4, 20, "wd2"); R(im, 11, 17, 12, 20, "wd1")
    R(im, 2, 14, 13, 16, "r2"); Hl(im, 2, 13, 14, "r3"); Hl(im, 2, 13, 16, "r1")
    for x in (3, 6, 9, 12):
        P(im, x, 16, "y2")
    # the bowl
    for y, (x0, x1) in {9: (2, 13), 10: (2, 13), 11: (3, 12), 12: (4, 11), 13: (5, 10)}.items():
        Hl(im, x0, x1, y, "y2"); P(im, x0, y, "y3"); P(im, x0 + 1, y, "y3"); P(im, x1, y, "y1"); P(im, x1 - 1, y, "y1")
    ell(im, 7.5, 8.2, 6.0, 1.8, "y3")
    ell(im, 7.5, 8.2, 4.8, 1.0, "wd1")
    if n == 2:
        Hl(im, 3, 12, 8, "wd3"); Hl(im, 4, 11, 9, "wd2")
    if n:
        heap = [(4, 7), (7, 7), (9, 6)] if n == 1 else [(3, 6), (6, 6), (9, 6), (4, 3), (8, 3), (6, 1)]
        for x, y in heap:      # round biscuits, lit from the upper left
            R(im, x, y, x + 3, y + 2, "d3"); P(im, x + 3, y + 2, "wd2"); P(im, x + 3, y + 1, "wd3"); P(im, x + 2, y + 2, "wd3"); P(im, x + 1, y + 1, "wd2")
    return ol(im)


for _n in (0, 1, 2):
    sh.add_img("offering_%d" % _n, make_offering(_n))


def make_towel():
    im = blank(32, 16)
    bands = ["cream", "w2", "w2", "cream", "o2", "o2", "cream", "w2", "w2", "cream", "y3", "y3"]
    for x in range(3, 29):
        c = bands[(x - 3) % len(bands)]
        for y in range(2, 14):
            P(im, x, y, c)
    # soft shading along the bottom edge and a wrinkle
    for x in range(3, 29):
        c = im.getpixel((x, 13))
        dark = {rgba(C["cream"]): "pl1", rgba(C["w2"]): "w1", rgba(C["o2"]): "o1", rgba(C["y3"]): "y2"}[c]
        P(im, x, 13, dark)
    for (x, y) in ((9, 5), (10, 6), (11, 7), (20, 9), (21, 10), (22, 10)):
        c = im.getpixel((x, y))
        dark = {rgba(C["cream"]): "pl1", rgba(C["w2"]): "w1", rgba(C["o2"]): "o1", rgba(C["y3"]): "y2"}[c]
        P(im, x, y, dark)
    # fringe at both ends
    for y in range(2, 14):
        if y % 2 == 0:
            P(im, 2, y, "cream"); P(im, 1, y, "pl1"); P(im, 29, y, "cream"); P(im, 30, y, "pl1")
        else:
            P(im, 2, y, "pl1"); P(im, 29, y, "pl1")
    return ol(im)


sh.add_img("towel_striped", shift(make_towel(), 0, 1))


def make_rug():
    im = blank(32, 24)
    R(im, 3, 2, 28, 21, "b1")
    R(im, 4, 3, 27, 20, "y2")
    R(im, 5, 4, 26, 19, "r2")
    R(im, 6, 5, 25, 18, "r1")
    # key-pattern dashes in the blue border
    for x in range(4, 28, 3):
        P(im, x, 2, "b3"); P(im, x, 21, "b0")
    for y in range(4, 20, 3):
        P(im, 3, y, "b3"); P(im, 28, y, "b0")
    # centre medallion
    for i, (hw, c) in enumerate(((1, "y2"), (3, "y2"), (5, "y2"), (6, "y2"), (5, "y2"), (3, "y2"), (1, "y2"))):
        Hl(im, int(15.5 - hw + 0.5), int(15.5 + hw - 0.5), 8 + i + 0, c)
    Hl(im, 12, 19, 11, "b1"); Hl(im, 13, 18, 10, "b1"); Hl(im, 13, 18, 12, "b1")
    Hl(im, 14, 17, 11, "cream"); P(im, 15, 10, "cream"); P(im, 16, 12, "cream")
    # corner flowers
    for x, y in ((8, 7), (23, 7), (8, 16), (23, 16)):
        P(im, x, y, "y3"); P(im, x - 1, y, "k2"); P(im, x + 1, y, "k2"); P(im, x, y - 1, "k2"); P(im, x, y + 1, "k2")
    Hl(im, 6, 25, 18, "r0")
    # fringes
    for y in range(2, 22):
        if y % 2 == 0:
            P(im, 2, y, "cream"); P(im, 1, y, "pl1"); P(im, 29, y, "cream"); P(im, 30, y, "pl1")
        else:
            P(im, 2, y, "pl1"); P(im, 29, y, "pl1")
    return ol(im)


sh.add_img("rug", shift(make_rug(), 0, 1))


RADIO = G("""
................
...........a....
..........a.....
....hhhhhha.....
...h......h.....
.rrrrrrrrrrrrrr.
.RRRRRRRRRRRRRR.
.gdssdgyybgdssdG
.gsDDsgccCgsDDsG
.gsDDsgccCgsDDsG
.gdssdgkpkgdssdG
.gGGGGgGGGgGGGGG
.GGGGGGGGGGGGGG.
................
................
................
""", "a=s3 h=grey1 r=r3 R=r2 g=grey3 G=grey2 d=grey1 s=grey0 D=grey1 y=y3 b=b2 c=pl3 C=pl1 k=r3 p=g2", 16, 16)


def make_radio():
    im = blank(16, 16)
    paste(im, RADIO, 0, 2)
    P(im, 15, 9, "#00000000"); P(im, 15, 10, "#00000000"); P(im, 15, 11, "#00000000"); P(im, 15, 12, "#00000000"); P(im, 15, 13, "#00000000")
    for y in range(9, 14):
        P(im, 14, y, "grey1")
    return ol(im)


sh.add_img("radio", make_radio())


def make_campfire(f):
    im = blank(16, 24)
    # stone ring
    stones = [(1, 18, 3), (4, 20, 3), (8, 20, 3), (11, 18, 3), (3, 16, 2), (10, 16, 2)]
    for x, y, wd in stones:
        R(im, x, y, x + wd, y + 2, "s3")
        Hl(im, x, x + wd - 1, y, "s5"); Hl(im, x, x + wd, y + 2, "s1"); P(im, x + wd, y + 1, "s2")
    # logs
    line(im, 3, 19, 11, 15, "wd2"); line(im, 3, 18, 11, 14, "wd3")
    line(im, 12, 19, 4, 15, "wd1"); line(im, 12, 18, 4, 14, "wd2")
    P(im, 3, 18, "wd4"); P(im, 12, 18, "wd4")
    for x in (6, 8, 9):
        P(im, x, 16, "o2")
    out = ol(im)
    fl = flame(f)
    paste(out, fl, 2, 4 if f != 1 else 4)
    return out


for f in range(3):
    sh.add_img("campfire_%d" % f, make_campfire(f))


def make_tent():
    im = blank(32, 32)
    apex_x, apex_y, base_y = 15.5, 3, 29
    for y in range(apex_y, base_y + 1):
        t = (y - apex_y) / float(base_y - apex_y)
        hw = 0.8 + t * 13.2
        x0, x1 = int(round(apex_x - hw)), int(round(apex_x + hw))
        for x in range(x0, x1 + 1):
            c = "o2"
            if x - x0 <= 1:
                c = "o3"
            if x1 - x <= 2:
                c = "o1"
            P(im, x, y, c)
    # cream stripe near the hem
    for y in (24, 25):
        for x in range(32):
            if opaque(im, x, y):
                P(im, x, y, "pl3" if y == 24 else "pl1")
    # opening with folded-back flaps
    for y in range(11, base_y + 1):
        t = (y - 11) / float(base_y - 11)
        hw = 0.6 + t * 5.6
        x0, x1 = int(round(apex_x - hw)), int(round(apex_x + hw))
        for x in range(x0, x1 + 1):
            P(im, x, y, C["shadow"] if y < 24 else "#3a2a3a")
        # flaps
        fw = int(round(t * 2.2))
        for k in range(fw + 1):
            P(im, x0 - 1 - k, y, "pl2" if k < fw else "pl1")
            P(im, x1 + 1 + k, y, "pl1" if k < fw else "pl0")
    # seam down from the apex
    for y in range(apex_y + 1, 11):
        P(im, 15, y, "o1"); P(im, 16, y, "o3")
    # sleeping mat peeking out
    Hl(im, 12, 19, 28, "b2"); Hl(im, 12, 19, 29, "b1"); Hl(im, 13, 18, 27, "b1")
    # pole tip + guy lines with pegs
    R(im, 15, 1, 16, 2, "wd3"); P(im, 16, 2, "wd1")
    out = ol(im)
    for x, y in ((1, 27), (0, 29), (30, 27), (31, 29)):
        P(out, x, y, "outline_soft")
    P(out, 0, 30, "wd2"); P(out, 31, 30, "wd2"); P(out, 0, 31, "outline"); P(out, 31, 31, "outline")
    return out


sh.add_img("tent", make_tent())


SNOW_TIBBIE = G("""
................
....wwwwwwww....
...wWWWWWWWWs...
..ewWWWWWWWWse..
.eewWcWWWWcWsee.
.eEwWWWWWWWWsEe.
.eEsWWmnnmWWsEe.
.EE.sWmtmmss.EE.
..E..ssssss..E..
...rrrrrrrrrr...
...RrrrrrrrRR...
..wWWWWWWrRss...
.wWWWWcWWrrWs.b.
.wWWWWWWWWRWssb.
.wWWWWcWWWWWWsbb
.wWWWWWWWWWWWsb.
.wWWWWWWWWWWWss.
.wWWWsWWWsWWsss.
wwWWWsWWWsWWssss
wWWWWsWWWsWsssss
wWWWWWsWWWssssss
.ssssssssssssss.
""", "w=sn2 W=sn3 s=sn1 e=sn2 E=sn1 c=black n=black m=sn2 t=k1 r=r3 R=r1 b=wd2", 16, 22)


def make_snow_tibbie():
    im = blank(16, 24)
    paste(im, SNOW_TIBBIE, 0, 1)
    out = ol(im)
    return out


sh.add_img("snow_tibbie", make_snow_tibbie())


def make_flowerpot(kind):
    im = blank(16, 16)
    # pot
    R(im, 3, 8, 12, 9, "o2"); Hl(im, 3, 12, 8, "o3"); P(im, 12, 9, "o1"); P(im, 11, 9, "o1")
    prof = {10: (4, 11), 11: (4, 11), 12: (5, 10), 13: (5, 10), 14: (5, 10)}
    for y, (a, b) in prof.items():
        Hl(im, a, b, y, "o1")
        P(im, a, y, "o2"); P(im, a + 1, y, "o2")
        P(im, b, y, "o0")
    Hl(im, 4, 11, 10, "o0")
    if kind == 0:
        # red blooms
        for x, y in ((4, 6), (5, 5), (6, 7), (9, 7), (10, 5), (11, 6), (7, 4), (8, 6), (7, 7), (5, 7), (10, 7)):
            P(im, x, y, "g2")
        for x, y in ((4, 7), (11, 7), (8, 5), (6, 6)):
            P(im, x, y, "g1")
        for cx_, cy_ in ((4, 3), (8, 2), (11, 3)):
            R(im, cx_ - 1, cy_ - 1, cx_ + 1, cy_ + 1, "r3")
            P(im, cx_, cy_, "y3"); P(im, cx_ - 1, cy_ - 1, "r4"); P(im, cx_ + 1, cy_ + 1, "r2")
        P(im, 4, 5, "g1"); P(im, 8, 4, "g1"); P(im, 11, 5, "g1")
    else:
        # leafy plant with small pink flowers
        ell(im, 7.5, 4.5, 4.6, 3.4, "g2")
        for x, y in ((4, 3), (6, 2), (9, 2), (11, 4), (5, 5), (8, 4)):
            P(im, x, y, "g3")
        for x, y in ((10, 6), (11, 5), (7, 7), (9, 7), (4, 6), (6, 6)):
            P(im, x, y, "g1")
        for x, y in ((5, 3), (9, 3), (7, 5), (11, 3), (3, 5)):
            P(im, x, y, "k2")
        P(im, 7, 1, "g2"); P(im, 8, 1, "g3"); P(im, 3, 4, "g2"); P(im, 12, 5, "g2")
        P(im, 5, 2, "k3"); P(im, 9, 4, "k1"); P(im, 7, 4, "k3")
    return ol(im)


sh.add_img("flowerpot_0", make_flowerpot(0))
sh.add_img("flowerpot_1", make_flowerpot(1))


def boulder(im, cx, cy, rx, ry, ramp=("s0", "s1", "s2", "s3", "s4")):
    ell(im, cx, cy, rx + 1, ry + 1, ramp[0])
    for y in range(int(cy - ry - 1), int(cy + ry + 2)):
        for x in range(int(cx - rx - 1), int(cx + rx + 2)):
            dx, dy = (x - cx) / float(rx), (y - cy) / float(ry)
            if dx * dx + dy * dy > 1.0:
                continue
            lit = -(dx * 0.55 + dy * 0.8)
            c = ramp[4] if lit > 0.62 else ramp[3] if lit > 0.15 else ramp[2] if lit > -0.45 else ramp[1]
            P(im, x, y, c)


def make_cave():
    im = blank(48, 48)
    rocks = [
        (24, 12, 13, 7), (10, 20, 8, 8), (38, 20, 8, 8), (16, 10, 7, 5), (33, 10, 7, 5),
        (7, 34, 6, 9), (41, 34, 6, 9), (13, 30, 5, 7), (35, 30, 5, 7), (24, 7, 6, 4),
        (5, 42, 4, 4), (43, 42, 4, 4), (12, 41, 4, 5), (36, 41, 4, 5),
    ]
    for cx_, cy_, rx, ry in rocks:
        boulder(im, cx_, cy_, rx, ry)
    # cave mouth
    mcx, mcy = 23.5, 27.0
    for y in range(14, 47):
        for x in range(10, 38):
            if y >= mcy:
                inside = 14 <= x <= 33
            else:
                inside = ((x - mcx) / 10.0) ** 2 + ((y - mcy) / 11.0) ** 2 <= 1.0
            if inside:
                P(im, x, y, C["shadow"])
    # rim of the mouth
    for y in range(14, 47):
        for x in range(10, 38):
            if im.getpixel((x, y)) == rgba(C["shadow"]):
                for dx, dy in ((-1, 0), (1, 0), (0, -1)):
                    q = im.getpixel((x + dx, y + dy))
                    if q != rgba(C["shadow"]) and q != rgba(C["s0"]) and q[3]:
                        P(im, x + dx, y + dy, "s0")
    # steps going down into the dark: nearest is lowest and lightest
    steps = [(41, 46, 14, 33, "s2", "s4", "s1"), (36, 40, 15, 32, "s1", "s2", "s0"), (32, 35, 16, 31, "s0", "s1", "#2f2236"),
             (29, 31, 17, 30, "#2f2236", "s0", C["shadow"])]
    for y0, y1, x0, x1, mid, hi, lo in steps:
        R(im, x0, y0, x1, y1, mid)
        Hl(im, x0, x1, y0, hi)
        Hl(im, x0, x1, y1, lo)
        Vl(im, x0, y0, y1, lo)
    # moss on the rocks and hanging over the mouth
    for x, y, c in ((18, 6, "g2"), (19, 6, "g2"), (20, 5, "g3"), (21, 5, "g2"), (22, 6, "g1"), (17, 7, "g1"),
                    (30, 7, "g2"), (31, 7, "g3"), (32, 8, "g1"), (5, 14, "g2"), (6, 13, "g3"), (7, 13, "g2"), (8, 14, "g1"),
                    (40, 13, "g2"), (41, 13, "g3"), (42, 14, "g1"), (3, 27, "g2"), (4, 26, "g2"), (44, 28, "g1"),
                    (16, 17, "g1"), (17, 16, "g2"), (18, 16, "g2"), (19, 17, "g1"), (18, 18, "g1"),
                    (27, 15, "g2"), (28, 15, "g2"), (29, 16, "g1"), (28, 17, "g1"), (22, 15, "g1"),
                    (9, 28, "g1"), (38, 25, "g2"), (39, 25, "g1")):
        P(im, x, y, c)
    for x in (2, 3, 9, 10, 37, 38, 44, 45):
        P(im, x, 46, "g1"); P(im, x, 45, "g2") if x % 2 else None
    out = ol(im)
    # lantern on a hook beside the mouth
    lan = G("""
    .oooo.
    oowwoo
    .oyyo.
    oyYYyo
    oyYYyo
    owwwwo
    .oooo.
    """, "o=outline w=wd2 y=o2 Y=y4")
    paste(out, lan, 35, 21)
    P(out, 37, 20, "outline"); P(out, 38, 20, "outline"); P(out, 38, 19, "outline")
    # warm light falling on the rock next to it
    for x, y in ((34, 24), (34, 25), (41, 24), (41, 25), (36, 28), (37, 28), (38, 28), (39, 28)):
        if out.getpixel((x, y)) in (rgba(C["s2"]), rgba(C["s1"]), rgba(C["s3"])):
            P(out, x, y, "o3")
    Hl(out, 14, 33, 47, "outline")
    Hl(out, 15, 32, 46, "s1")
    return out


sh.add_img("cave_entrance", make_cave())


# extras: finished ends for a free-standing run of wall (walkway + crenel + 3 face rows)
def make_wall_end(side):
    im = blank(16, 64)
    paste(im, sh.get("wall_top"), 0, 0)
    paste(im, sh.get("wall_rim_n"), 0, 0)
    paste(im, sh.get("wall_crenel"), 0, 8)
    paste(im, sh.get("wall_face_top"), 0, 16)
    paste(im, sh.get("wall_face"), 0, 32)
    paste(im, sh.get("wall_face_base"), 0, 48)
    x = 0 if side == "l" else 15
    inner = 1 if side == "l" else 14
    for y in range(64):
        c = im.getpixel((inner, y))
        P(im, x, y, "outline")
    if side == "l":
        for y in range(18, 56):
            if im.getpixel((1, y)) in (rgba(C["pl2"]), rgba(C["pl1"])):
                P(im, 1, y, "pl3")
    else:
        for y in range(18, 56):
            if im.getpixel((14, y)) in (rgba(C["pl2"]), rgba(C["pl3"])):
                P(im, 14, y, "pl1")
            if im.getpixel((13, y)) == rgba(C["pl3"]):
                P(im, 13, y, "pl2")
    Hl(im, 0, 15, 63, "s0")
    return im


sh.add_img("wall_end_l", make_wall_end("l"))
sh.add_img("wall_end_r", make_wall_end("r"))


# ---------------------------------------------------------------------------
# LIFE AND FINISH: windows after dark, chimney smoke
# ---------------------------------------------------------------------------
# <building>_lit: only the pixels that change at night (lamplit glass, the temple's hall), cropped, with the
# anchor moved so the game draws it at the building's own x,y on top of the day sprite.
LIT_NAMES = []
for _n, _f in (("house_0", make_house_0), ("house_1", make_house_1), ("house_2", make_house_2),
               ("cafe", make_cafe), ("temple", make_temple)):
    _im, _a = lit_overlay(_f)
    sh.add_img(_n + "_lit", _im, anchor=_a)
    LIT_NAMES.append(_n + "_lit")


def make_smoke(f):
    """Chimney smoke: three puffs, small to large and thinning. The game fades and lifts them."""
    grids = ("""
    ........
    ........
    ........
    ........
    ...hm...
    ..hmmd..
    ..mmdd..
    ...dd...
    """, """
    ........
    ........
    ..hhm...
    .hmmmm..
    .hmmmdd.
    .mmmddd.
    ..mdd...
    ........
    """, """
    ..hm....
    .hmm..m.
    .mm..mmd
    ..d.hmdd
    ....mmd.
    .hm..d..
    .md.....
    ........
    """)
    return G(grids[f], "h=s5 m=s4 d=s3", 8, 8)


for f in range(3):
    sh.add_img("smoke_%d" % f, make_smoke(f), anchor=(4, 4))


# === PREVIEWS ===
def grass_tile():
    ter = load_sheet("terrain")
    if "grass_0" in ter:
        return ter["grass_0"]
    return noise_tile([C["g2"], C["g1"], C["g3"]], [14, 1, 1], seed=3)


def load_tibbie():
    for nm in ("tibbie", "tibbie_a", "tibbie_b", "tibbie_c"):
        t = load_sheet(nm)
        if t:
            return t
    return {}


def scene(path, w_tiles, h_tiles, layers, scale=4, ground=None):
    """layers: (image, x_centre, y_bottom) drawn in the given order."""
    g = ground or grass_tile()
    out = blank(w_tiles * 16, h_tiles * 16)
    for ty in range(h_tiles):
        for tx in range(w_tiles):
            out.paste(g, (tx * 16, ty * 16))
    for im, cx, by in layers:
        paste(out, im, int(cx - im.width // 2), int(by - im.height + 1))
    out = out.resize((out.width * scale, out.height * scale), Image.NEAREST)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    out.convert("RGB").save(path)
    return path


def wall_scene(path, scale=5):
    S = sh.get
    tib = load_tibbie()
    L = []
    cols = range(1, 11)
    L.append((S("wall_end_l"), 8, 95))
    L.append((S("wall_end_r"), 11 * 16 + 8, 95))
    for tx in cols:
        L.append((S("wall_top"), tx * 16 + 8, 47))
    if "wall_rim_n" in sh.names():
        for tx in cols:
            L.append((S("wall_rim_n"), tx * 16 + 8, 35))
    if "sit_down" in tib:
        L.append((tib["sit_down"], 4 * 16 + 8, 45))
        L.append((tib["sit_down"], 9 * 16 + 8, 45))
    for tx in cols:
        cxp = tx * 16 + 8
        if tx in (5, 6, 7):
            continue
        if tx == 2:
            L.append((S("wall_stairs"), cxp, 95))
            continue
        L.append((S("wall_crenel"), cxp, 47))
        L.append((S("wall_face_top"), cxp, 63))
        L.append((S("wall_face"), cxp, 79))
        L.append((S("wall_face_base"), cxp, 95))
    L.append((S("gate"), 6 * 16 + 8, 95))
    if "down_idle" in tib:
        L.append((tib["down_idle"], 6 * 16 + 8, 7 * 16 + 8))
    return scene(path, 12, 9, L, scale=scale)


def group(names, fname, scale=4, cols=None):
    names = [n for n in names if n in sh.names()]
    if names:
        sh.preview(names=names, path=os.path.join(PV, fname), scale=scale, cols=cols)


def ysorted(parts):
    return sorted(parts, key=lambda p: p[2])


def monastery_scene(path, scale=4):
    """Courtyard: temple behind, the lookout wall in front, props around."""
    S = sh.get
    tib = load_tibbie()
    L = []
    back = [(S("temple"), 112, 111), (S("stupa"), 28, 108), (S("flagpole"), 190, 110),
            (S("prayer_wheel_0"), 46, 140), (S("prayer_wheel_2"), 62, 140), (S("prayer_wheel_1"), 162, 140),
            (S("prayer_wheel_3"), 178, 140), (S("lantern_on"), 84, 132), (S("lantern_off"), 140, 132),
            (S("brazier_0"), 200, 140), (S("banner_lion"), 20, 150), (S("dog_bed"), 112, 150),
            (S("cushion_red"), 150, 152), (S("food_bowl"), 80, 152)]
    if "sleep_0" in tib:
        back.append((tib["sleep_0"], 112, 150))
    L += ysorted(back)
    L.append((S("flags_0"), 60, 60)); L.append((S("flags_1"), 166, 60))
    wy = 10  # tile row of the walkway
    cols = range(0, 14)
    for tx in cols:
        L.append((S("wall_top"), tx * 16 + 8, wy * 16 + 15))
        L.append((S("wall_rim_n"), tx * 16 + 8, wy * 16 + 3))
    if "sit_down" in tib:
        L.append((tib["sit_down"], 3 * 16 + 8, wy * 16 + 13))
        L.append((tib["sit_down"], 10 * 16 + 8, wy * 16 + 13))
    for tx in cols:
        cxp = tx * 16 + 8
        if tx in (6, 7, 8):
            continue
        if tx == 12:
            L.append((S("wall_stairs"), cxp, (wy + 3) * 16 + 15))
            continue
        L.append((S("wall_crenel"), cxp, wy * 16 + 15))
        L.append((S("wall_face_top"), cxp, (wy + 1) * 16 + 15))
        L.append((S("wall_face"), cxp, (wy + 2) * 16 + 15))
        L.append((S("wall_face_base"), cxp, (wy + 3) * 16 + 15))
    L.append((S("gate"), 7 * 16 + 8, (wy + 3) * 16 + 15))
    L.append((S("banner_lion"), 4 * 16 + 8, (wy + 3) * 16 + 6))
    L.append((S("banner_lion"), 10 * 16 + 8, (wy + 3) * 16 + 6))
    front = [(S("lantern_on"), 5 * 16 + 14, 15 * 16), (S("lantern_on"), 9 * 16 + 2, 15 * 16),
             (S("cave_entrance"), 190, 16 * 16 + 10), (S("signpost"), 40, 16 * 16)]
    if "down_idle" in tib:
        front.append((tib["down_idle"], 7 * 16 + 8, 16 * 16 + 6))
    L += ysorted(front)
    stone = None
    ter = load_sheet("terrain")
    g = grass_tile()
    return scene(path, 14, 17, L, scale=scale)


def village_scene(path, scale=4):
    S = sh.get
    tib = load_tibbie()
    parts = [(S("house_0"), 36, 70), (S("house_1"), 104, 70), (S("house_2"), 172, 70), (S("cafe"), 44, 160),
             (S("stall"), 120, 150), (S("well"), 172, 140), (S("table_umbrella"), 30, 200), (S("stool"), 12, 200),
             (S("stool"), 50, 202), (S("table"), 76, 196), (S("stool"), 92, 198), (S("pingpong_table"), 140, 200),
             (S("bench"), 190, 176), (S("noticeboard"), 200, 222), (S("mailbox"), 90, 76), (S("signpost"), 222, 150),
             (S("crate"), 150, 152), (S("barrel"), 96, 152), (S("basket_beans"), 104, 158), (S("scarecrow"), 232, 208),
             (S("radio"), 62, 214), (S("towel_striped"), 110, 236), (S("rug"), 30, 236), (S("tent"), 236, 96),
             (S("campfire_0"), 212, 104), (S("snow_tibbie"), 166, 236), (S("flowerpot_0"), 8, 160), (S("flowerpot_1"), 84, 160),
             (S("water_bowl"), 70, 232), (S("cushion_blue"), 140, 232), (S("cushion_gold"), 30, 232), (S("dog_bed"), 200, 250),
             (S("lantern_on"), 136, 76)]
    for i in range(5):
        parts.append((S("fence_h_l" if i == 0 else "fence_h_r" if i == 4 else "fence_h"), 8 + i * 16, 100))
    # a north-south run: the sprites hang 4px below their tile, so each meets the post south of it
    parts.append((S("fence_v_n"), 248, 150 + 4))
    parts.append((S("fence_v"), 248, 166 + 4))
    parts.append((S("fence_post"), 248, 182))
    if "down_idle" in tib:
        parts.append((tib["down_idle"], 70, 180))
    if "side_idle" in tib:
        parts.append((tib["side_idle"], 160, 216))
    if "sleep_0" in tib:
        parts.append((tib["sleep_0"], 200, 249))
    L = ysorted(parts)
    # bridge tiles laid flat first
    flat = []
    for i in range(3):
        flat.append((S("bridge_h"), 200 + i * 16, 255 - 16 * 0 + 0 - 240 + 16 * 0 + 4))
    return scene(path, 16, 16, L, scale=scale)


def bridge_scene(path, scale=6):
    S = sh.get
    water = blank(16, 16, C["w2"])
    ter = load_sheet("terrain")
    if "water_0" in ter:
        water = ter["water_0"]
    L = []
    for i in range(1, 6):
        L.append((S("bridge_h"), i * 16 + 8, 2 * 16 + 15))
    for j in range(4, 8):
        L.append((S("bridge_v"), 3 * 16 + 8, j * 16 + 15))
    return scene(path, 7, 8, L, scale=scale, ground=water)


REQUIRED = {
    "temple": (112, 96), "wall_top": (16, 16), "wall_crenel": (16, 8), "wall_face_top": (16, 16),
    "wall_face": (16, 16), "wall_face_base": (16, 16), "wall_stairs": (16, 48), "gate": (48, 64),
    "banner_lion": (16, 32), "stupa": (32, 48),
    "prayer_wheel_0": (16, 32), "prayer_wheel_1": (16, 32), "prayer_wheel_2": (16, 32), "prayer_wheel_3": (16, 32),
    "flags_0": (48, 16), "flags_1": (48, 16), "flagpole": (16, 48),
    "lantern_off": (16, 32), "lantern_on": (16, 32), "brazier_0": (16, 24), "brazier_1": (16, 24),
    "house_0": (64, 64), "house_1": (64, 64), "house_2": (64, 64), "cafe": (80, 72), "stall": (48, 48),
    "table_umbrella": (32, 48), "table": (16, 16), "stool": (16, 16), "pingpong_table": (48, 32),
    "bench": (32, 16), "well": (32, 32), "signpost": (16, 24), "fence_h": (16, 16), "fence_h_l": (16, 16),
    "fence_h_r": (16, 16), "fence_v": (16, 20), "fence_v_n": (16, 20), "fence_post": (16, 16), "bridge_h": (16, 16), "bridge_v": (16, 16), "crate": (16, 16), "barrel": (16, 16),
    "basket_beans": (16, 16), "scarecrow": (16, 32), "noticeboard": (32, 32), "mailbox": (16, 24),
    "dog_bed": (32, 24), "cushion_red": (16, 12), "cushion_blue": (16, 12), "cushion_gold": (16, 12),
    "food_bowl": (16, 12), "offering_0": (16, 22), "offering_1": (16, 22), "offering_2": (16, 22), "water_bowl": (16, 12), "towel_striped": (32, 16), "rug": (32, 24), "radio": (16, 16),
    "campfire_0": (16, 24), "campfire_1": (16, 24), "campfire_2": (16, 24), "tent": (32, 32),
    "snow_tibbie": (16, 24), "flowerpot_0": (16, 16), "flowerpot_1": (16, 16), "cave_entrance": (48, 48),
}


def check():
    have = {n: im for n, im, _ in sh.sprites}
    for n, size in REQUIRED.items():
        assert n in have, "missing sprite: " + n
        assert have[n].size == size, "%s is %s, wanted %s" % (n, have[n].size, size)
    for n, im in have.items():
        alphas = set(im.getchannel("A").tobytes())
        assert alphas <= {0, 255}, "%s has semi-transparent pixels" % n
        if n not in ("flags_0", "flags_1", "smoke_0", "smoke_1", "smoke_2"):
            bottom = [im.getpixel((x, im.height - 1))[3] for x in range(im.width)]
            assert any(bottom), "%s has an empty row under its base" % n
    for n in LIT_NAMES + ["signpost_bare", "signpost_snow", "mailbox_bare", "scarecrow_bare", "stupa_snow",
                          "flagpole_1", "flagpole_2", "flag_post", "smoke_0", "smoke_1", "smoke_2"]:
        assert n in have, "missing sprite: " + n
    for n, like in (("signpost_bare", "signpost"), ("signpost_snow", "signpost"), ("mailbox_bare", "mailbox"),
                    ("scarecrow_bare", "scarecrow"), ("stupa_snow", "stupa"), ("flagpole_1", "flagpole"),
                    ("flagpole_2", "flagpole"), ("flag_post", "flagpole")):
        assert have[n].size == have[like].size, "%s must be the size of %s" % (n, like)
    extras = sorted(set(have) - set(REQUIRED))
    print("check ok: %d required sprites, extras: %s" % (len(REQUIRED), ", ".join(extras) or "none"))


if __name__ == "__main__":
    check()
    sh.save(scale=3)
    wall_scene(os.path.join(PV, "structures_wall.png"))
    monastery_scene(os.path.join(PV, "structures_scene_monastery.png"))
    village_scene(os.path.join(PV, "structures_scene_village.png"))
    bridge_scene(os.path.join(PV, "structures_scene_bridge.png"))
    group(["temple", "stupa", "gate"], "structures_big.png", scale=5)
    group(["banner_lion", "prayer_wheel_0", "prayer_wheel_1", "prayer_wheel_2", "prayer_wheel_3",
           "flagpole", "lantern_off", "lantern_on", "brazier_0", "brazier_1", "wall_stairs"],
          "structures_mon.png", scale=6)
    group(["flags_0", "flags_1"], "structures_flags.png", scale=8, cols=1)
    group(["house_0", "house_1", "house_2", "cafe", "stall"], "structures_village.png", scale=5, cols=3)
    group(["table_umbrella", "pingpong_table", "well", "noticeboard", "bench", "scarecrow", "signpost", "mailbox"],
          "structures_props1.png", scale=6, cols=4)
    group(["table", "stool", "fence_h", "fence_h_l", "fence_h_r", "fence_v", "fence_v_n", "fence_post", "bridge_h",
           "bridge_v", "bridge_shadow", "crate", "barrel", "basket_beans"], "structures_props2.png", scale=10, cols=7)
    group(["dog_bed", "towel_striped", "rug", "tent", "cave_entrance"], "structures_cozy1.png", scale=6, cols=3)
    group(["cushion_red", "cushion_blue", "cushion_gold", "food_bowl", "water_bowl", "radio", "campfire_0",
           "campfire_1", "campfire_2", "snow_tibbie", "flowerpot_0", "flowerpot_1"], "structures_cozy2.png",
          scale=9, cols=6)
    group(["signpost_bare", "signpost_snow", "mailbox_bare", "scarecrow_bare", "flag_post", "flagpole", "flagpole_1",
           "flagpole_2", "stupa_snow", "wall_rim_n", "wall_rim_w", "wall_rim_e", "smoke_0", "smoke_1", "smoke_2"],
          "structures_finish.png", scale=6, cols=8)
    group(LIT_NAMES, "structures_lit.png", scale=5, cols=5)
    print("ok", len(sh.names()))
