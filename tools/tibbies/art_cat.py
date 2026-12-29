"""Little Lions: the `cat` sheet. Four cats, none of whom is a dog or pretends to be.

    calpurnia   white with grey tabby stripes and amber eyes. Her ears are folded down flat
                like a little cap. That is only how her ears sit: she is not a fold of any breed.
    kiko        a tortoiseshell: mostly black, flecked with orange and tan, an orange blaze
                down the forehead and beside the nose, a cream patch on the chest, pale green eyes.
    leo         a brown mackerel tabby: grey-brown with darker stripes, ginger on the face and
                legs, a white chin and muzzle, a pink nose, green eyes, a ringed tail.
    sprinkles   Leo's brother, a shade lighter and warmer, with one more white toe.

All four are drawn from the same pose grids. A grid is written in ROLE letters (coat, stripe,
muzzle, chest, near leg, toe ...); each cat has a palette that gives every role a colour, and a
coat function that dabs on whatever a palette cannot say (tortie flecks, ginger patches).
Calpurnia's folded cap and the others' upright ears are two versions of the top of each grid.

Frames, for each <id> above (anchor: bottom centre unless noted):

    <id>_sit_0, _sit_1         17x17  sitting, facing the camera (the tail tip flicks)
    <id>_walk_0 .. _walk_3     25x12  slinking, low to the ground, facing RIGHT (flip for left)
    <id>_sleep_0, _sleep_1     19x10  curled up asleep (breathing)
    <id>_portrait              32x32  head for the talk box (anchor: top-left)

The old unprefixed names (sit_0 ... portrait) are kept as copies of Calpurnia's frames.

Run:  python3 tools/tibbies/art_cat.py
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from px import *  # noqa: E402,F401
import behind  # noqa: E402

sh = Sheet("cat", max_width=216)     # one cat to a row

CATS = ("calpurnia", "kiko", "leo", "sprinkles")
POSES = ("sit_0", "sit_1", "walk_0", "walk_1", "walk_2", "walk_3", "sleep_0", "sleep_1", "portrait")
SIZES = {"sit": (17, 17), "walk": (25, 12), "sleep": (19, 10), "portrait": (32, 32)}
ANCHORS = {"sit": (8, 16), "walk": (12, 11), "sleep": (9, 9), "portrait": (0, 0)}

UP_ANCHOR = (12, 19)                                # <id>_walkup_0/1, 25x20: from behind, with room for a tail held up

GLINT = "#fffdf8"
WHITE = "#f8f5ee"


def mix(a, b, t):
    """A colour t of the way from a to b."""
    a, b = rgba(a), rgba(b)
    return "#%02x%02x%02x" % tuple(int(round(a[i] + (b[i] - a[i]) * t)) for i in range(3))


# ---------------------------------------------------------------------------------------------
# Roles. Every pose grid is written with these letters:
#
#   W coat            w coat in shadow      g stripe          G dark stripe
#   E ear (upright)   i inside of the ear   m muzzle, chin    u corner of the mouth
#   c chest           z closed eye          L near foreleg    H near hind leg
#   f far legs        t front toes          h hind toes
#   e eye             k pupil               p nose
# ---------------------------------------------------------------------------------------------
_W, _w, _g, _G = WHITE, "#dcd5cc", "#a3a8b2", "#737986"
CALPURNIA = {
    "W": _W, "w": _w, "g": _g, "G": _G,
    "e": "#e0a233", "k": "#1f1418", "p": "#e9a0aa",
    # on her, every other role is plain white coat or plain grey stripe
    "E": _G, "i": _g, "m": _W, "u": _w, "c": _W, "z": _G,
    "L": _W, "H": _W, "f": _W, "t": _W, "h": _W,
}

K_BLACK, K_DEEP, K_SHEEN = "#443840", "#33282f", "#5e4f59"
K_ORANGE, K_RUST, K_TAN, K_CREAM = "#e0872f", "#a85a22", "#e8b877", "#f5e4be"
KIKO = {
    "W": K_BLACK, "w": K_DEEP, "g": K_BLACK, "G": K_BLACK,       # no stripes: her pattern is dabbed on
    "e": "#c9dc8e", "k": "#1f1418", "p": "#1a1216",
    "E": K_BLACK, "i": "#7a5a60", "m": K_BLACK, "u": K_DEEP, "c": K_CREAM, "z": "#8a7880",
    "L": K_BLACK, "H": K_BLACK, "f": K_DEEP, "t": K_BLACK, "h": K_BLACK,
}

LEO = {
    "W": "#8e7c68", "w": "#6e5e4e", "g": "#554538", "G": "#342926",
    "e": "#b2d25c", "k": "#1f1418", "p": "#e08f8a",
    "E": "#8e7c68", "i": "#dba79c", "m": WHITE, "u": "#d3c9bc", "c": "#a89783", "z": "#342926",
    "L": "#8e7c68", "H": "#c4854a", "f": "#6e5e4e", "t": WHITE, "h": "#8e7c68",
    "ginger": "#c4854a", "pale": "#b9a78e",
}
SPRINKLES = dict(LEO, **{                                         # a shade lighter and warmer
    "W": "#b59870", "w": "#917754", "g": "#74593d", "G": "#49352a",
    "E": "#b59870", "c": "#d3bd95", "z": "#49352a", "L": "#b59870", "H": "#e09f58", "f": "#917754",
    "h": WHITE,                                                   # ... and one more white toe
    "ginger": "#e09f58", "pale": "#dcc8a6",
})


def dab(im, pts):
    """Single-pixel touches in GRID coordinates (the sprite has a one-pixel margin), on the coat only."""
    for x, y, col in pts:
        x, y = x + 1, y + 1
        if 0 <= x < im.width and 0 <= y < im.height and im.getpixel((x, y))[3]:
            im.putpixel((x, y), rgba(col))


def sheen(im, x0, x1, col, only):
    """Light from above: recolour the topmost coat pixel of grid columns x0..x1 (if it is `only`)."""
    for x in range(x0 + 1, x1 + 2):
        for y in range(im.height):
            if im.getpixel((x, y))[3]:
                if im.getpixel((x, y)) == rgba(only):
                    im.putpixel((x, y), rgba(col))
                break


def spr(rows, pal, coat=None, pose=None):
    """Role rows -> a sprite: a one-pixel margin, the cat's colours, its coat dabs, then the outline."""
    w = max(len(r) for r in rows)
    rows = ["." * (w + 2)] + ["." + r.ljust(w, ".") + "." for r in rows] + ["." * (w + 2)]
    im = grid("\n".join(rows), {k: v for k, v in pal.items() if len(k) == 1})
    if coat:
        coat(im, pose)
    return outline(im)


def rows_of(text):
    return [r.strip() for r in text.split("\n") if r.strip()]


# ---- sitting, facing the camera: a round head, the tail wrapped round the paws ------------------
# The top four rows are the ears: folded down flat (two grey corners on a round skull), or upright
# (two points standing clear of a flatter skull, with a notch between each ear and the head).
SIT_TOP = {
    "fold": rows_of("""
        .Gg..WWWWW..gG.
        gggWWGWGWGWWggg
        WgWWWgWgWgWWWgW
        WWWWWWWWWWWWWWW
    """),
    "up": rows_of("""
        .E...........E.
        EiE.WWWWWWW.EiE
        EiiWWGWGWGWWiiE
        WWWWWgWgWgWWWWW
    """),
}
SIT = rows_of("""
    WWWekWWWWWkeWWW
    WWWekWWWWWkeWWW
    WWWWWWmpmWWWWWW
    .WWWWWumuWWWWW.
    ..wWWWmmmWWWw..
    ...gWWWWWWWg...
    ..WWWWcccWWWW..
    ..GWWWcccWWWG..
    ..WWWWWcWWWWW.g
    ..gWWwWWWwWWgGg
    ..WhWw.t.wWWgg.
""")
SIT_B = SIT[:-3] + rows_of("""
    ..WWWWWcWWWWW..
    ..gWWwWWWwWWgg.
    ..WhWw.t.wWWGgg
""")

# ---- slinking: long and low, the tail out behind with its tip curled up -------------------------
# The body up to the shoulders is shared. The folded-ear head is carried level with the back; the
# upright head sits a row lower so the two ear points fit above it.
WALK_REAR = rows_of("""
    ................
    G...............
    gG..............
    .Wg...GWGWGWGWGW
    ..WgWWgWgWgWgWgW
    ...WWWgWWWgWWWgW
    ....WWWWWWWWWWWW
    ....WWWwwwwwwwwW
""")
WALK_HEAD = {
    "fold": rows_of("""
        ..gGg..
        .WWWWW.
        WGWGWWW
        WWWWekW
        WWWWWWp
        WWWWWW.
        WWww...
        WWW....
    """),
    "up": rows_of("""
        ..E.E..
        .EiEE..
        .WWWWW.
        WGWgWWW
        WWWWekW
        WWWWWmp
        WWwmmm.
        WWW....
    """),
}
# In each pair the leg further back is the far one; the toes are on the leading paw.
LEGS = [
    ("....ff.HH.....ff.LL....", "...ff...hh...ff...tt..."),   # stretched: reaching fore and aft
    ("....ff.HH.....ff.LL....", "....ff.hh.....ff.tt...."),   # gathered
    ("....fHHH......fLLL.....", ".....fhh.......ftt....."),   # passing under
    ("....ff.HH.....ff.LL....", "....f...hh....f...tt..."),   # reaching again, the back paws lifting
]

# ---- asleep: a loaf with a face at one end and the tail tucked along the front -------------------
# Upright ears stand up beside the back as two small points; the back sinks behind them with each breath.
SLEEP_TOP = {
    "fold": (rows_of("""
        .....GWGWGWGWW...
        ...WWgWgWgWgWWWW.
        .gGWWgWWgWWgWWWWW
        gwWWWWWWWWWWWWWgW
    """), rows_of("""
        .................
        ....WGWGWGWGWWW..
        .gGWWgWgWgWgWWWWW
        gwWWWWWWWWWWWWWgW
    """)),
    "up": (rows_of("""
        .E...E.GWGWGWW...
        EiE.EiEWgWgWWWWW.
        WWWWWWWWgWWgWWWWW
        WWWWWWWWWWWWWWWgW
    """), rows_of("""
        .E...E...........
        EiE.EiEWGWGWGWW..
        WWWWWWWgWgWgWWWWW
        WWWWWWWWWWWWWWWgW
    """)),
}
SLEEP = rows_of("""
    WzzWzzWWWWWWWWgWg
    WWmpmWWWWWWWWgWgW
    .WmmmWWWgWgWgWgW.
    ..wWWWgWgWgWgWw..
""")


# ---------------------------------------------------------------------------------------------
# Coats: what a palette cannot say. Coordinates are grid coordinates of the pose.
# ---------------------------------------------------------------------------------------------
def coat_kiko(im, pose):
    """Tortoiseshell: a few small patches (orange, a rust edge, a tan fleck), never an even scatter."""
    O, R, T, S = K_ORANGE, K_RUST, K_TAN, K_SHEEN
    if pose == "sit":
        sheen(im, 4, 6, S, K_BLACK)
        dab(im, [
            (7, 2, O), (7, 3, O), (6, 4, O), (7, 4, T),            # the blaze, down the forehead ...
            (6, 5, O), (6, 6, O), (5, 7, R),                       # ... and beside the nose
            (12, 3, O),                                            # a patch over the other eye
            (1, 6, O), (2, 7, T), (12, 7, O), (13, 6, R),          # flecked cheeks
            (3, 10, O), (2, 11, O), (3, 11, R),                    # one flank
            (12, 11, T), (11, 12, O), (11, 13, R),                 # the other, lower down
            (13, 13, O),                                           # and one on the tail
        ])
    elif pose == "walk":
        sheen(im, 7, 12, S, K_BLACK)
        sheen(im, 17, 19, S, K_BLACK)
        dab(im, [
            (1, 2, O), (3, 4, R),                                  # tail
            (5, 5, O), (6, 5, O), (5, 6, O), (6, 6, R), (4, 6, T),   # a big patch on the haunch
            (10, 4, O), (11, 5, R),                                # a small one high on the flank
            (13, 6, O), (14, 6, O), (14, 5, R), (12, 7, T),        # one low on the shoulder
            (21, 2, O), (22, 3, O), (22, 4, T), (18, 5, O), (17, 4, R),   # blaze and cheek
            (17, 6, K_CREAM), (17, 7, K_CREAM), (18, 7, K_CREAM),  # the cream patch, under the chin
        ])
    elif pose == "sleep":
        sheen(im, 8, 11, S, K_BLACK)
        dab(im, [
            (3, 2, O), (3, 3, O), (3, 4, O), (2, 5, O), (0, 5, T), (5, 6, R),   # the blaze; a cheek
            (8, 2, O), (9, 2, R), (9, 3, O),                       # shoulder
            (12, 3, O), (13, 4, T), (12, 4, R),                    # back
            (9, 5, O), (10, 6, O), (10, 5, R), (14, 6, O),         # flank and tail
            (4, 7, K_CREAM), (5, 7, K_CREAM),                      # a peep of the cream chest
        ])


def coat_tabby(pal):
    W, g, G, N = pal["W"], pal["g"], pal["G"], pal["ginger"]

    def coat(im, pose):
        if pose == "sit":
            dab(im, [
                (0, 5, G), (1, 6, g), (14, 5, G), (13, 6, g),      # cheek stripes
                (7, 4, N), (7, 5, N), (5, 7, N), (9, 7, N),        # ginger: the bridge of the nose, the cheeks
                (3, 10, g), (11, 10, g), (2, 12, g), (3, 12, G), (11, 12, G), (12, 12, g),   # ribs
                (6, 12, g), (8, 12, g),                            # a bar across each foreleg
                (3, 13, N), (11, 13, N),                           # ginger hocks
                (14, 12, G), (14, 13, W), (13, 13, G), (13, 14, G), (12, 13, W), (12, 14, g),   # tail rings
            ])
        elif pose == "walk":
            dab(im, [
                (22, 4, N), (18, 5, N),                            # ginger on the bridge of the nose and the cheek
                (17, 6, pal["c"]), (17, 7, pal["c"]),
                (8, 6, g), (12, 6, g),                             # stripes carried down the flank
                (5, 6, N), (5, 7, N), (6, 7, N),                   # a ginger haunch
            ])
        elif pose == "sleep":
            dab(im, [(3, 4, N), (0, 5, g), (6, 4, g), (6, 5, G)])
    return coat


CAT = {
    "calpurnia": {"pal": CALPURNIA, "ears": "fold", "coat": None},
    "kiko": {"pal": KIKO, "ears": "up", "coat": coat_kiko},
    "leo": {"pal": LEO, "ears": "up", "coat": coat_tabby(LEO)},
    "sprinkles": {"pal": SPRINKLES, "ears": "up", "coat": coat_tabby(SPRINKLES)},
}


def sit(cat, f=0):
    c = CAT[cat]
    return spr(SIT_TOP[c["ears"]] + (SIT_B if f else SIT), c["pal"], c["coat"], "sit")


def walk(cat, f=0):
    c = CAT[cat]
    body = [a + b for a, b in zip(WALK_REAR, WALK_HEAD[c["ears"]])]
    return spr(body + list(LEGS[f]), c["pal"], c["coat"], "walk")


def sleep(cat, f=0):
    c = CAT[cat]
    return spr(SLEEP_TOP[c["ears"]][f] + SLEEP, c["pal"], c["coat"], "sleep")


# ---------------------------------------------------------------------------------------------
# The portraits: painted, not gridded, so the faces have room.
# ---------------------------------------------------------------------------------------------
class Paint:
    def __init__(self, w=32, h=32):
        self.im = blank(w, h)
        self.w, self.h = w, h

    def px(self, x, y, col, only=None):
        x, y = int(x), int(y)
        if 0 <= x < self.w and 0 <= y < self.h:
            if only is None or self.im.getpixel((x, y)) in [rgba(c) for c in only]:
                self.im.putpixel((x, y), rgba(col))

    def ell(self, cx, cy, rx, ry, col, only=None):
        for y in range(int(cy - ry - 1), int(cy + ry + 2)):
            for x in range(int(cx - rx - 1), int(cx + rx + 2)):
                if ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1.0:
                    self.px(x, y, col, only)

    def span(self, y, x0, x1, col, only=None, mirror=False):
        for x in range(x0, x1 + 1):
            self.px(x, y, col, only)
            if mirror:
                self.px(31 - x, y, col, only)

    def dots(self, pts, col, only=None):
        for x, y in pts:
            self.px(x, y, col, only)


def portrait_calpurnia():
    pal = CALPURNIA
    p = Paint()
    W, w, g, G = pal["W"], pal["w"], pal["g"], pal["G"]
    p.ell(15.5, 31, 12, 8, W)                       # shoulders
    p.ell(15.5, 33, 12, 6, w, only=[W])
    for s in (-1, 1):                               # a stripe on each shoulder
        for i in range(4):
            p.px(int(15.5 + s * (8 + i * 0.5)), 26 + i, g)
    p.ell(15.5, 15.5, 13, 11.5, W)                  # the head: very round
    p.ell(15.5, 23, 9, 4, w, only=[W])              # under the chin
    p.ell(15.5, 19.5, 10, 6, W)                     # cheeks
    for s in (-1, 1):                               # ears: folded forward and down, lying on the head like a cap
        ex = 15.5 + s * 9
        p.ell(ex, 5.5, 3.6, 2.6, g)
        p.ell(ex + s * 0.6, 6.6, 2.8, 1.6, G, only=[g])
        p.ell(ex - s * 1.2, 5, 1.6, 1.2, W, only=[g])
    for dx, n in ((-3, 4), (0, 5), (3, 4)):         # the tabby M on the forehead
        for i in range(n):
            p.px(15 + dx, 5 + i, g); p.px(16 + dx, 5 + i, g if dx else G)
    for s in (-1, 1):                               # cheek stripes, out to the sides
        for i in range(3):
            p.px(int(15.5 + s * (10.5 + i)), 14 + (i > 1), g)
            p.px(int(15.5 + s * (10.5 + i)), 17 + (i > 1), g)
    for ex in (10.5, 20.5):                         # eyes: big, round, amber
        p.ell(ex, 14.5, 3.1, 3.1, pal["k"])
        p.ell(ex, 14.5, 2.4, 2.4, pal["e"])
        for y in (13, 14, 15, 16):
            p.px(int(ex), y, pal["k"]); p.px(int(ex) + 1, y, pal["k"])
        p.px(int(ex), 13, GLINT)
    p.px(15, 18, pal["p"]); p.px(16, 18, pal["p"])
    p.px(15, 19, G); p.px(16, 19, G)
    p.dots(((13, 20), (14, 20), (17, 20), (18, 20)), G)      # a small pleased mouth
    for s in (-1, 1):                               # whisker dots
        for x, y in ((4, 19), (5, 20), (4, 21)):
            p.px(int(15.5 + s * (x + 1.5)), y, w)
    return outline(p.im)


# An upright ear, left side, as row spans: (y, x0, x1). The right ear is its mirror image.
EAR = [(2, 5, 6), (3, 5, 7), (4, 4, 8), (5, 4, 9), (6, 4, 10), (7, 3, 11), (8, 3, 11), (9, 3, 11),
       (10, 3, 9), (11, 3, 7), (12, 4, 6)]
EAR_IN = [(4, 6, 6), (5, 6, 7), (6, 6, 8), (7, 5, 9), (8, 5, 9), (9, 6, 9), (10, 6, 8)]
EYES_UP = (10, 21)                                  # eye centres of the upright-eared cats, on row 15.5


def upright_head(pal, ear, ear_in):
    """Shoulders, two upright ears, and a head set a little lower than Calpurnia's to leave them room."""
    p = Paint()
    W, w = pal["W"], pal["w"]
    p.ell(15.5, 31.5, 13, 8, W)                     # shoulders
    p.ell(15.5, 33.5, 13, 6, w, only=[W])
    for y, x0, x1 in EAR:
        p.span(y, x0, x1, ear, mirror=True)
    for y, x0, x1 in EAR_IN:
        p.span(y, x0, x1, ear_in, mirror=True)
    p.ell(15.5, 17, 13, 10.3, W)                    # the skull
    p.ell(15.5, 24.5, 8, 3.6, w, only=[W])          # under the chin
    p.ell(15.5, 20.5, 10.5, 6, W)                   # cheeks
    return p


def face(p, pal, mouth, whisker):
    """Eyes a little wider than Calpurnia's, with a fine slit, so the green shows; nose; mouth."""
    for ex in EYES_UP:
        p.ell(ex, 15.5, 3.4, 3.0, pal["k"])
        p.ell(ex, 15.5, 2.5, 2.2, pal["e"])
        for y in (14, 15, 16, 17):
            p.px(ex, y, pal["k"])
        p.px(ex - 1, 14, GLINT)
    p.px(15, 19, pal["p"]); p.px(16, 19, pal["p"])
    p.px(15, 20, mouth); p.px(16, 20, mouth)
    p.dots(((13, 21), (14, 21), (17, 21), (18, 21)), mouth)
    for s in (-1, 1):
        for x, y in ((4, 20), (5, 21), (4, 22)):
            p.px(int(15.5 + s * (x + 1.5)), y, whisker)


def portrait_kiko():
    pal = KIKO
    B, D, S = K_BLACK, K_DEEP, K_SHEEN
    O, R, T = K_ORANGE, K_RUST, K_TAN
    p = upright_head(pal, B, pal["i"])
    coat = [B, D]
    for y, x0, x1 in EAR[:6]:                       # light on the outer edge of the near ear, a touch on the far one
        p.span(y, x0, x0, S, only=[B])
    p.dots(((26, 2), (26, 3), (27, 4)), S, only=[B])
    p.ell(15.5, 30, 5, 3, K_CREAM, only=coat)       # the cream patch on the chest
    p.dots(((11, 30), (20, 29), (12, 28)), T, only=[K_CREAM])
    # the blaze: from the middle of the forehead, between the eyes, then down beside the nose
    p.dots(((15, 8), (16, 8), (15, 9), (16, 9), (14, 10), (15, 10), (16, 10), (14, 11), (15, 11),
            (14, 12), (15, 12), (14, 13), (15, 13), (15, 14), (14, 15), (15, 15), (14, 16),
            (14, 17), (13, 18), (14, 18), (12, 19), (13, 19), (14, 19), (12, 20), (13, 20)), O, only=coat)
    p.dots(((16, 11), (14, 14), (13, 17), (12, 21), (13, 21)), T, only=coat + [O])
    p.dots(((16, 12), (15, 16), (15, 17), (11, 20), (12, 22), (15, 7), (16, 7), (17, 9), (13, 11),
            (16, 13), (13, 16)), R, only=coat)
    # brindled brows: short strokes that follow the fur, up and out from the eyes
    p.dots(((21, 9), (22, 10), (23, 11), (19, 10), (20, 11)), O, only=coat)
    p.dots(((20, 9), (24, 11), (25, 12)), R, only=coat)
    p.dots(((22, 11),), T, only=coat)
    p.dots(((9, 10), (8, 11), (11, 10)), R, only=coat)
    p.dots(((10, 10), (7, 12)), T, only=coat)
    # and cheeks: strokes down and out from under each eye
    p.dots(((24, 19), (25, 20), (26, 21), (21, 22), (22, 23), (26, 18)), O, only=coat)
    p.dots(((23, 21), (24, 22)), T, only=coat)
    p.dots(((25, 21), (20, 23), (23, 24)), R, only=coat)
    p.dots(((6, 19), (5, 20), (9, 22), (8, 23)), O, only=coat)
    p.dots(((7, 21), (6, 22)), T, only=coat)
    p.dots(((4, 19), (10, 23), (7, 24)), R, only=coat)
    p.dots(((17, 24), (18, 25)), T, only=coat)      # chin
    p.dots(((5, 28), (6, 29), (25, 29), (26, 30), (9, 30)), O, only=coat)       # shoulders
    p.dots(((7, 29), (24, 28), (10, 31)), R, only=coat)
    p.dots(((8, 30), (23, 30)), T, only=coat)
    face(p, pal, mouth="#73626b", whisker=S)
    p.px(15, 19, "#17100f"); p.px(16, 19, "#17100f")           # a dark nose, a little light above it
    p.dots(((15, 18), (16, 18)), S, only=coat)
    return outline(p.im)


def portrait_tabby(pal):
    W, w, g, G = pal["W"], pal["w"], pal["g"], pal["G"]
    N, P, C = mix(pal["W"], pal["ginger"], 0.75), pal["pale"], pal["c"]
    p = upright_head(pal, W, pal["i"])
    coat = [W, w]
    for y, x0, x1 in EAR:                           # a dark rim on the outer edge of each ear
        p.span(y, x0, x0, g, only=[W], mirror=True)
    p.ell(15.5, 31.5, 6, 4, C, only=coat)           # a paler chest, with two necklaces
    for s in (-1, 1):
        for i in range(6):
            p.px(int(15.5 + s * (1 + i)), 28 + (i > 2) + (i > 4), G)
            p.px(int(15.5 + s * (7 + i * 0.8)), 29 + (i > 1) + (i > 3), g)
    p.dots(((15, 7), (16, 7), (15, 8), (16, 8), (15, 9), (16, 9), (15, 10)), G)        # the tabby M on the forehead
    for s in (-1, 1):
        x = lambda d: int(15.5 + s * d)             # noqa: E731
        for i in range(4):
            p.px(x(3.5), 8 + i, G)
        for i in range(3):                          # a finer line outside the M
            p.px(x(6.5), 10 + i, g)
        for i in range(4):                          # the line back from the corner of each eye
            p.px(x(9.5 + i), 16 + (i > 1), G, only=coat)
        for i in range(3):                          # and a cheek stripe below it
            p.px(x(9.5 + i), 19 + (i > 0), g, only=coat)
    for ex in EYES_UP:                              # pale fur round the eyes
        p.ell(ex, 15.5, 4.4, 4.0, P, only=coat)
    p.ell(15.5, 15.5, 1.3, 3.4, N, only=coat + [P])   # ginger down the bridge of the nose
    for s in (-1, 1):                               # and warming the cheeks
        p.ell(15.5 + s * 7, 21.5, 2.2, 1.4, N, only=coat)
    p.ell(15.5, 22, 5.2, 3.4, WHITE)                # the white muzzle and chin
    p.ell(15.5, 25.5, 3.4, 1.8, WHITE)
    p.ell(15.5, 26.6, 3.0, 1.0, pal["u"], only=[WHITE])
    face(p, pal, mouth=g, whisker=pal["u"])
    return outline(p.im)


PORTRAIT = {
    "calpurnia": portrait_calpurnia,
    "kiko": portrait_kiko,
    "leo": lambda: portrait_tabby(LEO),
    "sprinkles": lambda: portrait_tabby(SPRINKLES),
}


def frames_of(cat):
    out = [("sit_%d" % f, sit(cat, f)) for f in (0, 1)]
    out += [("walk_%d" % f, walk(cat, f)) for f in range(4)]
    out += [("sleep_%d" % f, sleep(cat, f)) for f in (0, 1)]
    out.append(("portrait", PORTRAIT[cat]()))
    return out


def anchor_of(pose):
    return ANCHORS[pose.split("_")[0]]


for _cat in CATS:
    for _pose, _im in frames_of(_cat):
        sh.add_img("%s_%s" % (_cat, _pose), _im, anchor=anchor_of(_pose))
for _cat in CATS:                                    # walking away, seen from behind (drawn in behind/)
    for _f in (0, 1):
        sh.add_img("%s_walkup_%d" % (_cat, _f), behind.frame(_cat, _f), anchor=UP_ANCHOR)
        sh.add_img("%s_walkdown_%d" % (_cat, _f), behind.toward(_cat, _f), anchor=UP_ANCHOR)   # and toward you
for _pose in POSES:                                  # the old names: Calpurnia
    sh.add_img(_pose, sh.get("calpurnia_" + _pose).copy(), anchor=anchor_of(_pose))


def check():
    names = sh.names()
    for n, im, anchor in sh.sprites:
        p = im.load()
        for y in range(im.height):
            for x in range(im.width):
                assert p[x, y][3] in (0, 255), "%s has a semi-transparent pixel at %d,%d" % (n, x, y)
                assert p[x, y][:3] != (0, 0, 0) or p[x, y][3] == 0, "%s has a pure black pixel at %d,%d" % (n, x, y)
    for cat in CATS:
        for f in (0, 1):
            for way in ("walkup", "walkdown"):
                im = sh.get("%s_%s_%d" % (cat, way, f))
                assert im.size == (25, 20) and im.getbbox()[3] == 20, "%s_%s_%d" % (cat, way, f)
    for cat in CATS + ("",):
        for pose in POSES:
            n = (cat + "_" if cat else "") + pose
            assert n in names, "missing frame %s" % n
            im = sh.get(n)
            kind = pose.split("_")[0]
            assert im.size == SIZES[kind], "%s is %dx%d, wanted %dx%d" % ((n,) + im.size + SIZES[kind])
            anchor = [a for m, _, a in sh.sprites if m == n][0]
            assert anchor == ANCHORS[kind], "%s anchor %r, wanted %r" % (n, anchor, ANCHORS[kind])
            if kind != "portrait":                   # feet on the anchor row
                assert any(im.getpixel((x, im.height - 1))[3] for x in range(im.width)), "%s floats" % n
            if cat == "":
                assert im.tobytes() == sh.get("calpurnia_" + pose).tobytes(), "%s is not Calpurnia" % n
    assert len(names) == len(POSES) * (len(CATS) + 1) + 4 * len(CATS), "unexpected frames: %r" % names
    for pose in POSES:                               # no two cats may come out the same
        seen = {}
        for cat in CATS:
            key = sh.get(cat + "_" + pose).tobytes()
            assert key not in seen, "%s_%s is identical to %s_%s" % (cat, pose, seen.get(key), pose)
            seen[key] = cat
    for cat in CATS:                                 # frames of an animation must differ
        for a, b in (("sit_0", "sit_1"), ("sleep_0", "sleep_1"), ("walk_0", "walk_1"), ("walk_1", "walk_2"),
                     ("walk_2", "walk_3"), ("walk_3", "walk_0")):
            assert sh.get(cat + "_" + a).tobytes() != sh.get(cat + "_" + b).tobytes(), "%s %s = %s" % (cat, a, b)
    print("check ok: %d sprites" % len(sh.sprites))


# ---------------------------------------------------------------------------------------------
# Previews
# ---------------------------------------------------------------------------------------------
GRASS, CAVE, PALE = "#5fb04a", "#342d4b", "#d9d5d6"


def strip(rows, path, scale=8, bgs=(GRASS,), gap=4):
    """Rows of sprites, bottom-aligned, repeated once per background colour."""
    rows = [r for r in rows if r]
    w = max(sum(im.width + gap for im in r) for r in rows) + gap
    hs = [max(im.height for im in r) + 6 for r in rows]
    out = blank(w, sum(hs) * len(bgs))
    y = 0
    for bg in bgs:
        for r, h in zip(rows, hs):
            rect(out, 0, y, w - 1, y + h - 1, bg)
            x = gap
            for im in r:
                out.alpha_composite(im, (x, y + h - 3 - im.height))
                x += im.width + gap
            y += h
    out = out.resize((out.width * scale, out.height * scale), Image.NEAREST)
    os.makedirs(PREVIEW_DIR, exist_ok=True)
    out.convert("RGB").save(path)
    print(path)
    return path


def previews():
    pv = lambda n: os.path.join(PREVIEW_DIR, n)     # noqa: E731
    tib = load_sheet("tibbie")
    scale_dog = [tib["sit_down"]] if tib else []
    get = lambda cat, pose: sh.get(cat + "_" + pose)    # noqa: E731
    sits = [get(c, "sit_0") for c in CATS] + [get(c, "sit_1") for c in CATS] + scale_dog
    walks = [[get(c, "walk_%d" % f) for f in range(4)] for c in CATS]
    sleeps = [get(c, "sleep_%d" % f) for c in CATS for f in (0, 1)]
    faces = [get(c, "portrait") for c in CATS]
    strip([sits], pv("cat_sit.png"), 8, (GRASS, CAVE, PALE))
    strip(walks, pv("cat_walk.png"), 8, (GRASS,))
    strip(walks, pv("cat_walk_cave.png"), 8, (CAVE,))
    strip([sleeps], pv("cat_sleep.png"), 8, (GRASS, CAVE))
    strip([faces], pv("cat_portraits.png"), 8, (GRASS, "#f3e6c8"))
    # the old strip: Calpurnia's nine frames beside a tibbie
    strip([[sh.get(k) for k in POSES] + scale_dog], pv("cat_strip.png"), 6)
    # everything at game scale and at 2x, on grass, cave floor and pale stone
    everything = [[im for c in CATS for im in (get(c, "sit_0"), get(c, "walk_0"), get(c, "sleep_0"))] + scale_dog,
                  faces]
    strip(everything, pv("cat_all_1x.png"), 1, (GRASS, CAVE, PALE))
    strip(everything, pv("cat_all_2x.png"), 2, (GRASS, CAVE, PALE))


if __name__ == "__main__":
    check()
    sh.save(scale=4, bg=GRASS, cols=9)
    previews()
