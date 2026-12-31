"""Little Lions: the `friends` sheet (the dogs of the valley who are not tibbies).

Two mastiffs, each about twice the size of a tibbie:

    gonpo    a Tibetan mastiff: black and tan, a heavy mane, the red wool collar
    braxton  an English mastiff: full brindle, a black mask, jowls

and three small friends, each about the size of a tibbie:

    fluff    a Pekingese: a low wide mop of cream-white, warmer cream ears, a small dark muzzle, a big plume
    hana     a Japanese Chin: white, black ears and eye patches, a white blaze

    mochi    a miniature poodle: white and curly, a round topknot, long ears, slim legs, a pom of a tail

and two in between, medium dogs on one tile:

    sam      a rough collie: sable and white, a long narrow muzzle, a big white ruff, a plume carried low
    booda    a yellow Labrador: broad, square headed, a thick tail, a grey muzzle (drawn in booda.py)

Frames per dog (anchor: bottom centre):

    <dog>_sit_0, _sit_1            sitting, facing the camera (breathing)
    <dog>_look                     sitting, head turned to the left (flip for right)
    <dog>_wag_0, _wag_1            sitting, pleased: tail going, mouth open
    <dog>_lie_0, _lie_1            lying down, asleep
    <dog>_walk_0, _walk_1          on four legs, trotting towards the camera; same size as the sit frames
    <dog>_walkside_0, _walkside_1  trotting, seen from the side, facing right (flip for left)
    <dog>_walkup_0, _walkup_1      trotting away from the camera, seen from behind (drawn in behind/)
    <dog>_portrait                 32x32 head for the talk box (anchor: top-left)

Sam also has a spin cycle, on the same canvas and anchor as his side trot:

    sam_spin_0 .. sam_spin_3       turning on the spot: facing right, the viewer, left, away (play fast, 16 fps)

the two mastiffs from behind at the ping pong table, no wider than the bat:

    gonpo_table_0, _1, braxton_table_0, _1

and two props:

    fluff_toy                      9x8, Fluff's squeaky toy: a small blue bird with a yellow beak
    booda_toy                      10x10, the soft ball Booda is chased for

The mastiffs and Sam are painted from ellipses and pixel patches, the small dogs from text grids.
The game recolours them for players (FUR in data.js), so the colours of each are a fixed handful.

Run:  python3 tools/tibbies/art_friends.py
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from px import *  # noqa: E402,F401
import behind  # noqa: E402
import booda  # noqa: E402

sh = Sheet("friends")
PV = os.path.join(PREVIEW_DIR, "friends_%s.png")

EYE, GLINT, NOSE, TONGUE = "#1f1418", "#fffdf8", "#1a1216", "#f08a9a"


class Paint:
    """A small canvas with filled ellipses, boxes and clipped strokes."""

    def __init__(self, w, h):
        self.w, self.h = w, h
        self.im = blank(w, h)

    def _ok(self, x, y, clip, only):
        if not (0 <= x < self.w and 0 <= y < self.h):
            return False
        p = self.im.getpixel((x, y))
        if clip and p[3] == 0:
            return False
        if only is not None and (p[3] == 0 or p not in only):
            return False
        return True

    def px(self, x, y, col, clip=False, only=None):
        if self._ok(x, y, clip, only):
            self.im.putpixel((x, y), rgba(col))

    def ell(self, cx, cy, rx, ry, col, clip=False, only=None):
        only = None if only is None else [rgba(c) for c in only]
        for y in range(int(cy - ry - 1), int(cy + ry + 2)):
            for x in range(int(cx - rx - 1), int(cx + rx + 2)):
                if ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1.0:
                    self.px(x, y, col, clip, only)

    def box(self, x0, y0, x1, y1, col, clip=False, only=None):
        only = None if only is None else [rgba(c) for c in only]
        for y in range(y0, y1 + 1):
            for x in range(x0, x1 + 1):
                self.px(x, y, col, clip, only)

    def dots(self, pts, col, clip=True, only=None):
        only = None if only is None else [rgba(c) for c in only]
        for x, y in pts:
            self.px(x, y, col, clip, only)

    def line(self, x, y, n, dx, dy, col, only=None):
        """n pixels from x,y stepping dx,dy: a brindle stripe, a wrinkle."""
        only = None if only is None else [rgba(c) for c in only]
        for i in range(n):
            self.px(x + i * dx, y + i * dy, col, True, only)

    def streak(self, x, y, n, d, col, only=None):
        """A brindle stripe: n pixels running down, leaning one way, with no gaps in it."""
        only = None if only is None else [rgba(c) for c in only]
        for i in range(n):
            self.px(x + d * (i // 2), y + i, col, True, only)

    def clear(self, x0, y0, x1, y1):
        for y in range(y0, y1 + 1):
            for x in range(x0, x1 + 1):
                if 0 <= x < self.w and 0 <= y < self.h:
                    self.im.putpixel((x, y), (0, 0, 0, 0))

    def done(self):
        return outline(self.im)


# ---------------------------------------------------------------------------
# Braxton: English mastiff, full brindle (dark tiger stripes over the whole coat, fawn showing between)
# ---------------------------------------------------------------------------
BX = {"L": "#dfaa6e", "M": "#c1864b", "D": "#96592f", "S": "#4a2b21",   # coat light, mid, dark, stripe
      "k": "#40302f", "K": "#281d21", "g": "#5f4b47"}                    # mask, mask dark, mask sheen
# what each shade of the coat becomes: the dark of a full brindle, and the fawn that shows through it in streaks
BX_DARK = {"L": "#6e4530", "M": "#553424", "D": "#3b241b"}
BX_FAWN = {"L": "#d8a468", "M": "#bd864c", "D": "#8f5c33"}


def brindle(p, cx, dip=0):
    """Turn every coat pixel painted so far into full brindle: a dark coat with thin fawn streaks
    showing through, slanting down and outwards from the middle of the dog. The streaks are short
    and broken, a few pixels each, so they read as hair and not as ruled lines; the three shades
    of the coat stay three shades, so the legs and chest keep their shape.
    dip: how far this frame's body has sunk. The streaks sink with it, or they would jump about at every step."""
    shade = {rgba(BX[k]): k for k in ("L", "M", "D")}
    for y in range(p.h):
        for x in range(p.w):
            k = shade.get(p.im.getpixel((x, y)))
            if k is None:
                continue
            ax = abs(x - int(cx))
            yy = y - dip
            u = yy - (ax * 2) // 3 + ((x // 6 + yy // 5) % 2)      # the rows wander a little
            row = u // 3
            fawn = u % 3 == 0 and ((ax + row * 5) % 7) < 4       # every third row; dashes four long, gaps of three, staggered row to row
            p.im.putpixel((x, y), rgba((BX_FAWN if fawn else BX_DARK)[k]))


def braxton_sit(breath=0, turn=0, wag=None):
    c = BX
    W, H = 38, 38
    p = Paint(W, H)
    coat = [c["L"], c["M"], c["D"]]
    hy = breath                      # the head and chest sink a pixel on the out-breath
    hx = -2 * turn                   # turn=1: looking left
    # tail, behind everything: long, tapering, swept round on the ground
    if wag is None:
        p.box(31, 34, 36, 35, c["M"]); p.box(35, 33, 37, 34, c["D"])
    elif wag == 0:
        p.box(31, 32, 35, 33, c["M"]); p.box(34, 30, 36, 31, c["M"]); p.box(36, 28, 37, 29, c["D"])
    else:
        p.box(31, 33, 36, 34, c["M"]); p.box(35, 31, 37, 32, c["D"])
    # haunches
    p.ell(8.5, 29, 6, 6.5, c["M"])
    p.ell(28.5, 29, 6, 6.5, c["M"])
    p.ell(8.5, 32.5, 6, 3.5, c["D"], clip=True)
    p.ell(28.5, 32.5, 6, 3.5, c["D"], clip=True)
    p.ell(7, 26.5, 3, 2.5, c["L"], clip=True)
    p.ell(30, 26.5, 3, 2.5, c["L"], clip=True)
    # hind paws peeking out, a little further back
    p.box(2, 33, 8, 35, c["M"]); p.box(29, 33, 35, 35, c["M"])
    p.box(3, 33, 7, 33, c["L"]); p.box(30, 33, 34, 33, c["L"])
    p.dots([(4, 35), (6, 35), (31, 35), (33, 35)], c["D"], clip=True)
    # chest: a barrel, in shadow below so the legs stand clear of it
    p.ell(18.5, 23 + hy, 10.5, 10.5, c["M"])
    p.ell(18.5, 19.5 + hy, 8, 5, c["L"], clip=True, only=[c["M"]])
    p.box(9, 28, 28, 35, c["D"], clip=True, only=[c["M"]])
    # front legs, thick as posts, a little apart
    p.box(10, 24, 16, 35, c["L"]); p.box(21, 24, 27, 35, c["L"])
    p.box(15, 25, 16, 35, c["M"]); p.box(26, 25, 27, 35, c["M"])
    p.box(10, 24, 16, 24, c["M"]); p.box(21, 24, 27, 24, c["M"])
    p.box(17, 26, 20, 34, c["D"])                     # the dark between the legs
    p.box(9, 33, 16, 36, c["L"]); p.box(21, 33, 28, 36, c["L"])    # paws
    p.box(9, 36, 16, 36, c["M"]); p.box(21, 36, 28, 36, c["M"])
    p.dots([(11, 35), (13, 35), (23, 35), (25, 35)], c["D"])       # toes
    p.clear(17, 34, 20, 37)                           # daylight between the paws
    braxton_head(p, 18.5 + hx, 10 + hy, turn, wag is not None)
    return p.done()


def braxton_head(p, cx, cy, turn=0, mouth=False, asleep=False, dip=0):
    c = BX
    coat = [c["L"], c["M"], c["D"]]
    hx = -2 * turn
    # ---- head: a big square block
    for s in (-1, 1):                                    # ears: small dark triangles, lying close
        ex = cx + s * (8.6 - (turn if s * turn < 0 else 0))
        p.ell(ex, cy - 1.5, 2.6, 3.2, c["K"])
        p.ell(ex + s * 0.4, cy + 1.5, 1.8, 3, c["K"])
    p.ell(cx, cy, 8.6, 8, c["M"])
    p.box(int(cx - 7), int(cy - 6), int(cx + 7), int(cy + 5), c["M"])
    p.ell(cx - 1, cy - 4.5, 6, 3, c["L"], clip=True, only=[c["M"]])
    for s in (-1, 1):
        p.ell(cx + s * 8.8, cy - 0.5, 1.4, 3.4, c["k"], clip=True, only=[c["K"]])
    ix = int(round(cx))
    brindle(p, cx, dip)
    # the black mask: the muzzle, the bridge of the nose, and the hanging jowls
    mx = cx + hx * 0.5
    im = int(round(mx))
    p.ell(mx, cy + 3.6, 5.6, 4, c["k"])
    p.box(im - 2, int(cy), im + 2, int(cy + 3), c["k"])
    p.ell(mx - 3.6, cy + 6.4, 3.3, 3.2, c["k"])
    p.ell(mx + 3.6, cy + 6.4, 3.3, 3.2, c["k"])
    p.ell(mx - 3.8, cy + 8, 3, 1.8, c["K"], clip=True, only=[c["k"]])
    p.ell(mx + 3.8, cy + 8, 3, 1.8, c["K"], clip=True, only=[c["k"]])
    p.ell(mx, cy + 2.4, 3, 1.4, c["g"], clip=True, only=[c["k"]])     # sheen on top of the muzzle
    p.box(im - 1, int(cy + 3), im + 1, int(cy + 4), NOSE)
    p.px(im, int(cy + 5), NOSE)
    p.box(im, int(cy + 6), im, int(cy + 8), c["K"])                    # the split of the lips
    if mouth:
        p.box(im - 1, int(cy + 8), im + 1, int(cy + 10), TONGUE)
        p.px(im, int(cy + 10), "#c85a70")
    # eyes: small, kind, under a heavy brow, with the mask reaching up to them
    for s in (-1, 1):
        ex = int(round(cx + s * 4.6)) - (1 if s > 0 else 0)
        ey = int(cy - 1)
        p.box(ex - 1, ey - 1, ex + 2, ey + 2, c["k"], clip=True)
        if asleep:
            p.box(ex - 1, ey + 1, ex + 2, ey + 1, EYE)
        else:
            p.box(ex, ey, ex + 1, ey + 1, EYE)
            p.px(ex if (s < 0 or turn) else ex + 1, ey, GLINT)
        p.line(ex - 1, ey - 2, 4, 1, 0, c["K"])                         # brow
    # forehead: a worried crease
    p.dots([(ix, int(cy - 4)), (ix, int(cy - 3)), (ix - 1, int(cy - 5)), (ix + 1, int(cy - 5))], c["K"])


def braxton_lie(breath=0):
    """Down on his elbows, chin on his paws, asleep."""
    c = BX
    p = Paint(44, 28)
    coat = [c["L"], c["M"], c["D"]]
    up = 1 - breath
    # the bulk of him, behind
    p.ell(21.5, 16 - up * 0.6, 19.5, 9 + up * 0.6, c["M"])
    p.ell(21.5, 11, 14, 4, c["L"], clip=True, only=[c["M"]])
    p.ell(5.5, 20, 5, 6, c["M"]); p.ell(37.5, 20, 5, 6, c["M"])     # haunches either side
    p.box(1, 22, 42, 26, c["D"], clip=True)
    p.box(39, 23, 43, 24, c["M"]); p.box(42, 22, 43, 22, c["D"])     # tail
    # forelegs stretched out in front
    p.box(9, 21, 18, 26, c["L"]); p.box(25, 21, 34, 26, c["L"])
    p.box(9, 26, 18, 26, c["M"]); p.box(25, 26, 34, 26, c["M"])
    p.dots([(10, 25), (12, 25), (14, 25), (29, 25), (31, 25), (33, 25)], c["D"])
    p.ell(21.5, 16, 10.5, 9.5, c["D"], clip=True)
    braxton_head(p, 21.5, 14, 0, False, True)
    return p.done()


# ---------------------------------------------------------------------------
# Gonpo: Tibetan mastiff, black and tan, the red wool collar
# ---------------------------------------------------------------------------
GP = {"K": "#282029", "M": "#3c333f", "L": "#5a4d5d", "H": "#75677a",     # coat dark, mid, sheen, top light
      "t": "#96562a", "T": "#c8813c", "U": "#e6aa62",                      # tan dark, mid, light
      "r": "#8a2030", "R": "#c8323a", "Q": "#ee6e52"}                      # the collar


def gonpo_collar(p, cx, cy, rx, ry):
    """The kekhor: a thick ruff of red yak wool framing the face, ear to ear under the chin."""
    c = GP
    for y in range(int(cy - 3), int(cy + ry + 4)):
        for x in range(int(cx - rx - 4), int(cx + rx + 5)):
            d = ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2
            if 0.78 <= d <= 1.5 and y >= cy - 2:
                col = c["R"]
                if d > 1.3 and y > cy + 2:
                    col = c["r"]
                elif (x * 2 + y) % 4 == 0:
                    col = c["Q"]
                p.px(x, y, col)


def gonpo_head(p, cx, cy, turn=0, mouth=False, asleep=False):
    c = GP
    hx = -2 * turn
    for s in (-1, 1):                                   # ears: small, set low, lost in the mane
        p.ell(cx + s * 7.6, cy - 0.5, 2.4, 4, c["K"])
    p.ell(cx, cy, 7.6, 7, c["M"])
    p.box(int(cx - 6), int(cy - 5), int(cx + 6), int(cy + 4), c["M"])
    p.ell(cx - 1, cy - 4.5, 5, 2.2, c["L"], clip=True, only=[c["M"]])
    p.ell(cx - 2, cy - 5.5, 2.5, 1, c["H"], clip=True, only=[c["L"]])
    mx = cx + hx * 0.5
    im = int(round(mx))
    # tan cheeks and muzzle, black on top
    p.ell(mx, cy + 4, 5.2, 3.8, c["T"])
    p.ell(mx - 3.2, cy + 6, 2.8, 2.6, c["T"]); p.ell(mx + 3.2, cy + 6, 2.8, 2.6, c["T"])
    p.ell(mx - 3.4, cy + 7.2, 2.6, 1.4, c["t"], clip=True, only=[c["T"]])
    p.ell(mx + 3.4, cy + 7.2, 2.6, 1.4, c["t"], clip=True, only=[c["T"]])
    p.ell(mx - 2, cy + 3, 2, 1.2, c["U"], clip=True, only=[c["T"]])
    p.box(im - 2, int(cy + 1), im + 2, int(cy + 3), c["M"])           # the black bridge of the nose
    p.box(im - 1, int(cy + 3), im + 1, int(cy + 4), NOSE)
    p.px(im, int(cy + 5), NOSE)
    p.box(im, int(cy + 6), im, int(cy + 7), c["K"])
    if mouth:
        p.box(im - 1, int(cy + 7), im + 1, int(cy + 9), TONGUE)
        p.px(im, int(cy + 9), "#c85a70")
    for s in (-1, 1):
        ex = int(round(cx + s * 4.2)) - (1 if s > 0 else 0)
        ey = int(cy - 1)
        if asleep:
            p.box(ex - 1, ey + 1, ex + 2, ey + 1, c["K"])
        else:
            p.box(ex, ey, ex + 1, ey + 1, EYE)
            p.px(ex if (s < 0 or turn) else ex + 1, ey, GLINT)
            p.px(ex + 1 if (s < 0 or turn) else ex, ey + 1, "#a8642c")   # an amber eye, so it shows in black fur
        p.box(ex, ey - 3, ex + 1, ey - 2, c["T"])                      # the tan spots over the eyes
        p.px(ex + (0 if s < 0 else 1), ey - 3, c["U"])


def gonpo_mane(p, cx, cy, rx, ry):
    c = GP
    # one smooth round mass, a little fuller than an ellipse and with no tufts on its edge: the head is a ball
    for y in range(int(cy - ry - 2), int(cy + ry + 3)):
        for x in range(int(cx - rx - 2), int(cx + rx + 3)):
            if abs((x - cx) / (rx + 0.6)) ** 2.3 + abs((y - cy) / (ry + (1.6 if y < cy else 0.6))) ** 2.3 <= 1.0:   # a pixel taller on top
                p.px(x, y, c["M"])
    p.ell(cx, cy + ry * 0.55, rx * 0.95, ry * 0.5, c["K"], clip=True, only=[c["M"]])
    p.ell(cx - 3, cy - ry * 0.6, rx * 0.6, ry * 0.3, c["L"], clip=True, only=[c["M"]])
    # strands
    for dx, dy, n, sx in [(-rx + 2, -3, 3, 1), (-rx + 4, -6, 3, 1), (rx - 2, -3, 3, -1), (rx - 4, -6, 3, -1), (-rx + 1, 2, 3, 1), (rx - 1, 2, 3, -1)]:
        p.line(int(cx + dx), int(cy + dy), n, sx, -1, c["L"], only=[c["M"]])
    for dx, dy, n, sx in [(-rx + 3, 7, 3, 1), (rx - 3, 7, 3, -1), (-rx + 6, 10, 2, 1), (rx - 6, 10, 2, -1)]:
        p.line(int(cx + dx), int(cy + dy), n, sx, 1, c["M"], only=[c["K"]])


def gonpo_sit(breath=0, turn=0, wag=None):
    c = GP
    p = Paint(44, 42)
    hy = breath
    hx = -2 * turn
    # the tail: a big plume curled over the back
    tx, ty = (37, 24) if not wag else (39, 22)
    p.ell(tx, ty, 5, 6.5, c["M"]); p.ell(tx + 1, ty - 3, 3.5, 3, c["L"], clip=True, only=[c["M"]])
    p.ell(tx, ty + 4, 4, 3, c["K"], clip=True, only=[c["M"]])
    # haunches
    p.ell(9.5, 32, 7, 7, c["M"]); p.ell(33.5, 32, 7, 7, c["M"])
    p.ell(9.5, 35.5, 7, 4, c["K"], clip=True); p.ell(33.5, 35.5, 7, 4, c["K"], clip=True)
    p.ell(8, 29, 3, 2, c["L"], clip=True, only=[c["M"]]); p.ell(35, 29, 3, 2, c["L"], clip=True, only=[c["M"]])
    p.box(3, 37, 9, 39, c["T"]); p.box(34, 37, 40, 39, c["T"])        # hind paws
    p.box(3, 39, 9, 39, c["t"]); p.box(34, 39, 40, 39, c["t"])
    # body
    p.ell(21.5, 27 + hy, 12, 11, c["M"])
    p.box(10, 31, 33, 39, c["K"], clip=True, only=[c["M"]])
    # front legs: black above, tan below
    p.box(12, 28, 18, 39, c["M"]); p.box(25, 28, 31, 39, c["M"])
    p.box(13, 28, 15, 33, c["L"]); p.box(26, 28, 28, 33, c["L"])
    p.box(12, 34, 18, 39, c["T"]); p.box(25, 34, 31, 39, c["T"])
    p.box(13, 34, 15, 38, c["U"]); p.box(26, 34, 28, 38, c["U"])
    p.box(11, 37, 18, 40, c["T"]); p.box(25, 37, 32, 40, c["T"])       # paws
    p.box(12, 37, 16, 38, c["U"]); p.box(26, 37, 30, 38, c["U"])
    p.box(11, 40, 18, 40, c["t"]); p.box(25, 40, 32, 40, c["t"])
    p.dots([(13, 39), (15, 39), (27, 39), (29, 39)], c["t"])
    p.box(19, 30, 24, 38, c["K"])
    p.clear(19, 38, 24, 41)
    # the mane, the collar under it, then the head
    cx, cy = 21.5, 15 + hy
    gonpo_mane(p, cx, cy + 2, 15, 12.5)
    # tan on the chest, either side, showing under the mane
    p.ell(16, 29 + hy, 2.6, 2.4, c["T"], clip=True); p.ell(27, 29 + hy, 2.6, 2.4, c["T"], clip=True)
    gonpo_collar(p, cx, cy - 3, 8.6, 8.4)
    gonpo_head(p, cx + hx, cy - 4, turn, wag is not None)
    return p.done()


def gonpo_lie(breath=0):
    c = GP
    p = Paint(48, 30)
    up = 1 - breath
    p.ell(23.5, 18 - up * 0.6, 21, 9.5 + up * 0.6, c["M"])
    p.ell(6, 22, 5.5, 6, c["M"]); p.ell(41, 22, 5.5, 6, c["M"])
    p.ell(23.5, 11, 15, 3.5, c["L"], clip=True, only=[c["M"]])
    p.box(0, 23, 47, 28, c["K"], clip=True)
    p.ell(43.5, 16, 4, 5, c["M"]); p.ell(44, 14, 2.5, 2.5, c["L"], clip=True, only=[c["M"]])    # tail plume
    # forelegs, tan
    p.box(10, 23, 19, 28, c["T"]); p.box(28, 23, 37, 28, c["T"])
    p.box(11, 23, 17, 24, c["U"]); p.box(29, 23, 35, 24, c["U"])
    p.box(10, 28, 19, 28, c["t"]); p.box(28, 28, 37, 28, c["t"])
    p.dots([(11, 27), (13, 27), (15, 27), (32, 27), (34, 27), (36, 27)], c["t"])
    gonpo_mane(p, 23.5, 15, 14, 10.5)
    gonpo_collar(p, 23.5, 14, 8.6, 8.4)
    gonpo_head(p, 23.5, 13, 0, False, True)
    return p.done()


# ---------------------------------------------------------------------------
# the mastiffs on their feet: the front trot for the Dream Caves
# ---------------------------------------------------------------------------
def braxton_walk(f=0):
    """Up on four legs, coming towards the camera. The two frames swap which legs are lifted,
    and the body dips a pixel on the second beat."""
    c = BX
    p = Paint(38, 38)
    by = f
    lift = (3, 0) if f == 0 else (0, 3)          # how far the left and right front paws are off the ground
    # hind legs, behind and a little outside the front ones; each moves with the opposite front leg
    for x0, up in ((6, lift[1]), (27, lift[0])):
        p.box(x0, 22 + by, x0 + 4, 34 - up, c["D"])
        p.box(x0, 32 - up, x0 + 4, 34 - up, c["M"])
        p.box(x0, 34 - up, x0 + 4, 34 - up, c["D"])
    # chest: a barrel, in shadow underneath
    p.ell(18.5, 20 + by, 10, 8.5, c["M"])
    p.ell(18.5, 17 + by, 8, 4.5, c["L"], clip=True, only=[c["M"]])
    p.box(9, 25 + by, 28, 30, c["D"], clip=True, only=[c["M"]])
    # front legs
    for x0, up in ((10, lift[0]), (21, lift[1])):
        p.box(x0, 22 + by, x0 + 6, 35 - up, c["L"])
        p.box(x0 + 5, 23 + by, x0 + 6, 35 - up, c["M"])
        p.box(x0, 22 + by, x0 + 6, 22 + by, c["M"])
        px0 = x0 - 1 if x0 < 19 else x0
        p.box(px0, 33 - up, px0 + 7, 36 - up, c["L"])
        p.box(px0, 36 - up, px0 + 7, 36 - up, c["M"])
        p.dots([(px0 + 2, 35 - up), (px0 + 4, 35 - up)], c["D"])
    p.box(17, 24 + by, 20, 30, c["D"])            # the dark between the legs
    braxton_head(p, 18.5, 10 + by, 0, False, dip=by)
    return p.done()


def gonpo_walk(f=0):
    """Gonpo on his feet, coming towards the camera, the plume swaying over his back."""
    c = GP
    p = Paint(44, 42)
    by = f
    lift = (3, 0) if f == 0 else (0, 3)
    # the tail: carried high over the back, swaying
    tx, ty = (36, 16 + by) if f == 0 else (35, 15 + by)
    p.ell(tx, ty, 4.5, 6, c["M"]); p.ell(tx + 1, ty - 3, 3, 2.6, c["L"], clip=True, only=[c["M"]])
    # hind legs behind, outside the front ones: black, tan feet
    for x0, up in ((7, lift[1]), (31, lift[0])):
        p.box(x0, 26 + by, x0 + 5, 38 - up, c["K"])
        p.box(x0, 35 - up, x0 + 5, 38 - up, c["T"])
        p.box(x0, 38 - up, x0 + 5, 38 - up, c["t"])
    # body
    p.ell(21.5, 25 + by, 11.5, 9, c["M"])
    p.box(10, 28 + by, 33, 35, c["K"], clip=True, only=[c["M"]])
    # front legs: black above, tan below
    for x0, up in ((12, lift[0]), (25, lift[1])):
        p.box(x0, 27 + by, x0 + 6, 39 - up, c["M"])
        p.box(x0 + 1, 27 + by, x0 + 3, 33 - up, c["L"])
        p.box(x0, 34 - up, x0 + 6, 39 - up, c["T"])
        p.box(x0 + 1, 34 - up, x0 + 3, 38 - up, c["U"])
        px0 = x0 - 1 if x0 < 20 else x0
        p.box(px0, 37 - up, px0 + 7, 40 - up, c["T"])
        p.box(px0 + 1, 37 - up, px0 + 5, 38 - up, c["U"])
        p.box(px0, 40 - up, px0 + 7, 40 - up, c["t"])
        p.dots([(px0 + 2, 39 - up), (px0 + 4, 39 - up)], c["t"])
    p.box(19, 29 + by, 24, 35, c["K"])
    cx, cy = 21.5, 15 + by
    gonpo_mane(p, cx, cy + 2, 15, 12.5)
    p.ell(16, 29 + by, 2.6, 2.4, c["T"], clip=True); p.ell(27, 29 + by, 2.6, 2.4, c["T"], clip=True)
    gonpo_collar(p, cx, cy - 3, 8.6, 8.4)
    gonpo_head(p, cx, cy - 4, 0, False)
    return p.done()


def leg(p, x, y0, y1, w, lean, col, edge=None, paw=None, toe=None):
    """A leg seen from the side: from x,y0 at the body down to the ground at y1, leaning `lean` pixels
    forwards by the bottom, ending in a paw that points forwards."""
    n = max(1, y1 - y0)
    for i in range(n + 1):
        xx = x + int(round(lean * i / float(n)))
        p.box(xx, y0 + i, xx + w - 1, y0 + i, col)
        if edge:
            p.px(xx + w - 1, y0 + i, edge)
    xx = x + lean
    p.box(xx, y1 - 1, xx + w + 1, y1, paw or col)
    if toe:
        p.box(xx, y1, xx + w + 1, y1, toe)


def braxton_side(f=0):
    """Trotting, seen from the side, facing right. Diagonal pairs of legs reach and gather;
    the far legs are a shade darker."""
    c = BX
    p = Paint(48, 38)
    by = f
    a, b = (3, -3) if f == 0 else (-3, 3)        # lean of the near-front / far-hind pair, and of the other pair
    g = 36                                         # the ground
    # tail: long, hanging, swinging
    p.box(3, 14 + by, 5, 16 + by, c["M"]); p.box(2 - f, 16 + by, 4 - f, 24 + by, c["M"]); p.box(2 - 2 * f, 24 + by, 3 - 2 * f, 27 + by, c["D"])
    # far legs
    leg(p, 34, 24 + by, g - 1, 4, b, c["D"])
    leg(p, 12, 24 + by, g - 1, 4, a, c["D"])
    # body: hindquarters, barrel, deep chest, neck
    p.ell(11, 19 + by, 7, 7.5, c["M"])
    p.ell(21, 19.5 + by, 11, 7, c["M"])
    p.ell(30, 20 + by, 7.5, 8.5, c["M"])
    p.ell(35.5, 15 + by, 5.5, 7, c["M"])
    p.ell(20, 14 + by, 12, 2.2, c["L"], clip=True, only=[c["M"]])
    p.ell(30, 16 + by, 4.5, 3.5, c["L"], clip=True, only=[c["M"]])
    p.box(4, 24 + by, 38, 29 + by, c["D"], clip=True, only=[c["M"]])
    # near legs, with the thigh
    p.ell(10, 22 + by, 5, 6, c["M"])
    p.ell(9, 20 + by, 3, 3, c["L"], clip=True, only=[c["M"]])
    leg(p, 7, 25 + by, g, 5, b, c["M"], edge=c["D"], paw=c["L"], toe=c["M"])
    leg(p, 29, 24 + by, g, 5, a, c["L"], edge=c["M"], paw=c["L"], toe=c["M"])
    # head: a square block carried a little above the back
    hx, hy = 39, 11 + by
    p.ell(hx, hy, 6, 5.8, c["M"])
    p.box(hx - 4, hy - 5, hx + 4, hy + 4, c["M"])
    p.ell(hx - 1, hy - 4, 4, 2, c["L"], clip=True, only=[c["M"]])
    brindle(p, 22, by)
    # ear: a dark triangle lying against the cheek
    p.ell(hx - 4, hy - 1.5, 2.4, 3, c["K"]); p.ell(hx - 3.6, hy + 1.5, 1.8, 3, c["K"])
    p.px(hx - 4, hy - 2, c["k"]); p.px(hx - 4, hy - 1, c["k"])
    # the mask: muzzle and hanging jowl
    p.box(hx + 2, hy - 1, hx + 7, hy + 5, c["k"])
    p.box(hx + 1, hy - 2, hx + 4, hy + 3, c["k"], clip=True)
    p.ell(hx + 4.5, hy + 5.5, 3, 2.2, c["K"])
    p.box(hx + 3, hy - 1, hx + 6, hy - 1, c["g"])
    p.box(hx + 6, hy - 1, hx + 7, hy, NOSE)
    p.line(hx + 3, hy + 3, 4, 1, 0, c["K"])
    # eye and brow
    p.box(hx + 1, hy - 3, hx + 2, hy - 2, EYE); p.px(hx + 1, hy - 3, GLINT)
    p.line(hx, hy - 4, 4, 1, 0, c["K"])
    return p.done()


def gonpo_side(f=0):
    """Gonpo trotting, seen from the side, facing right: the mane, the red collar, the plume over his back."""
    c = GP
    p = Paint(52, 42)
    by = f
    a, b = (3, -3) if f == 0 else (-3, 3)
    g = 40

    def tan_leg(x, y0, w, lean, top, far):
        leg(p, x, y0, g - far, w, lean, top)
        n = g - far - y0
        for i in range(n // 2 + 1, n + 1):                      # tan from the knee down
            xx = x + int(round(lean * i / float(n)))
            p.box(xx, y0 + i, xx + w - 1, y0 + i, c["t"] if far else c["T"])
            if not far:
                p.px(xx + 1, y0 + i, c["U"])
        xx = x + lean
        p.box(xx, g - far - 1, xx + w + 1, g - far, c["t"] if far else c["T"])
        if not far:
            p.box(xx, g, xx + w + 1, g, c["t"])

    # the tail: a big plume curled over the back
    tx, ty = 8 + f, 12 + by
    p.ell(tx, ty, 6, 5.5, c["M"]); p.ell(tx - 1, ty - 2.5, 4, 2.2, c["L"], clip=True, only=[c["M"]])
    p.ell(tx + 1, ty + 3.5, 4.5, 2, c["K"], clip=True, only=[c["M"]])
    # far legs
    tan_leg(36, 27 + by, 5, b, c["K"], 1)
    tan_leg(13, 27 + by, 5, a, c["K"], 1)
    # body under a long coat
    p.ell(12, 22 + by, 8, 8.5, c["M"])
    p.ell(23, 22.5 + by, 12, 8, c["M"])
    p.ell(11, 17 + by, 5, 2.5, c["L"], clip=True, only=[c["M"]])
    p.ell(21, 16.5 + by, 8, 2, c["L"], clip=True, only=[c["M"]])
    p.box(3, 26 + by, 40, 33 + by, c["K"], clip=True, only=[c["M"]])
    # near legs
    tan_leg(7, 28 + by, 6, b, c["M"], 0)
    tan_leg(31, 28 + by, 6, a, c["M"], 0)
    # the mane, the collar round the neck, then the head out in front of it
    cx, cy = 33, 19 + by
    gonpo_mane(p, cx, cy, 9, 11.5)
    p.ell(37.5, 12.5 + by, 5.5, 6, c["M"])                      # the crest of the neck runs into the skull: one line, no notch
    p.ell(36, 8.5 + by, 3, 1.4, c["L"], clip=True, only=[c["M"]])
    for y in range(int(cy - 7), int(cy + 9)):                  # the kekhor, seen edge on: a red crescent, inside the coat
        t = (y - (cy - 2)) / 10.0
        x0 = int(round(cx + 5.5 - 3.5 * t * t))
        for x in range(x0, x0 + 3):
            p.px(x, y, c["Q"] if (x * 2 + y) % 4 == 0 else (c["r"] if x == x0 else c["R"]), clip=True)
    hx, hy = 42, 12 + by
    p.ell(hx - 4.5, hy + 0.5, 2.4, 4, c["K"])                        # ear
    p.ell(hx, hy, 6.2, 5.8, c["M"])
    p.ell(hx - 1, hy - 3.8, 4, 1.8, c["L"], clip=True, only=[c["M"]])
    p.ell(hx - 2, hy - 4.6, 2, 0.8, c["H"], clip=True, only=[c["L"]])
    p.ell(hx - 4.5, hy + 1, 1.6, 3.4, c["K"])
    # muzzle: black on top, tan below and on the cheek
    p.box(hx + 2, hy, hx + 8, hy + 5, c["T"])
    p.ell(hx + 2, hy + 4, 3.5, 2.6, c["T"])
    p.box(hx + 2, hy - 1, hx + 8, hy + 1, c["M"])
    p.box(hx + 3, hy + 5, hx + 7, hy + 5, c["t"])
    p.box(hx + 4, hy + 2, hx + 6, hy + 2, c["U"])
    p.box(hx + 7, hy - 1, hx + 8, hy, NOSE)
    p.line(hx + 4, hy + 4, 4, 1, 0, c["K"])
    p.box(hx + 2, hy - 2, hx + 3, hy - 1, EYE); p.px(hx + 2, hy - 2, GLINT); p.px(hx + 3, hy - 1, "#a8642c")
    p.box(hx + 2, hy - 4, hx + 3, hy - 4, c["T"])                    # the tan spot over the eye
    return p.done()


# ---------------------------------------------------------------------------
# the two small friends, drawn as text grids (at this size every pixel is placed by hand)
# ---------------------------------------------------------------------------
def G(text, pal, w):
    """A strict text grid: every row must be exactly w wide."""
    rows = [r.strip() for r in text.strip("\n").split("\n") if r.strip()]
    for i, r in enumerate(rows):
        assert len(r) == w, "row %d is %d wide, not %d: %s" % (i, len(r), w, r)
    return grid("\n".join(rows), pal, w, len(rows))


def half(text):
    """The left half of a face-on drawing, mirrored into the whole of it."""
    rows = [r.strip() for r in text.strip("\n").split("\n") if r.strip()]
    return "\n".join(r + r[::-1] for r in rows)


def dab(img, pts):
    """Touch up single pixels: [(x, y, hex)]. Returns the image."""
    for x, y, col in pts:
        put(img, x, y, col)
    return img


def build(w, h, parts, behind=()):
    """Layer the parts and outline them. Anything in `behind` (a tail) keeps a line between it and the dog."""
    out = outline(compose(w, h, list(behind)))
    out.alpha_composite(outline(compose(w, h, parts)))
    return out


# ---------------------------------------------------------------------------
# Fluff: Pekingese. Cream-white and long-coated, warmer cream ears, big dark eyes set wide,
# a small dark grey muzzle on a flat face, and a great plume of a tail carried over the back.
# White on pale ground has only its outline, so the shading is a warm cream and the face is three dark marks.
# ---------------------------------------------------------------------------
FLUFF = {"W": "#fffbf2", "C": "#f1e3c8", "c": "#d6c2a2", "s": "#ad9880",     # the coat: white, cream, warm shade, under-shade
         "E": "#f5e1bd", "F": "#e3c492", "G": "#c09a6a",                      # the ears, a warmer cream
         "K": "#4b4048", "k": "#2c2229", "g": "#8d7f80",                      # the muzzle: dark grey, its dark, its soft edge
         "e": EYE, "h": GLINT, "n": NOSE, "t": TONGUE, "T": "#c85a70", "o": C["outline"]}

FLUFF_HEAD = G(half("""
    ......WWWWWW
    ....WWWWWWWW
    ...EWWWWWWWW
    ...EECWeeWWW
    ...EFCWeeWgn
    ...EFCWWWgKK
    ...FGCCWWWKk
    ...FGoCCWWWW
    ....GoCCcooo
"""), FLUFF, 24)
FLUFF_HEAD_OPEN = dab(FLUFF_HEAD.copy(), [(11, 6, TONGUE), (12, 6, TONGUE), (11, 7, TONGUE), (12, 7, FLUFF["T"]),
                                          (10, 6, FLUFF["k"]), (13, 6, FLUFF["k"])])
FLUFF_HEAD_LOOK = G("""
    .....WWWWWWWWWWW........
    ...WWWWWWWWWWWWWWW......
    ...EWWWWWWWWWWWWWEE.....
    ..ECWeeWWWWWeeWWWCEE....
    ..FCWeegnnWWeeWWWCEFE...
    ..FCWWgKKKgWWWWWCCEFE...
    ..GECWWkttkWWWWCCEEFE...
    ...EoCWWtTWWWWCCoEFG....
    ...ooCCooooCCCCCooG.....
""", FLUFF, 24)
# sitting: a narrow ruff under the chin, widening to the haunches (16 wide under an 18 wide head: fluffy, not wide), the two front paws together
FLUFF_BODY = G(half("""
    ......cCWWWW
    ......cCWWWW
    .....cCCCWWW
    .....cCCCWWW
    ....scCCcCWW
    ....scCccWWW
    ....sscsWWW.
"""), FLUFF, 24)
# the plume, behind and to one side when sitting: two leans of it, for the wag
FLUFF_TAIL = (G("""
    ..WWWWW..
    .WWWWWWW.
    WWWWCWWWW
    WWWCWWCWW
    .WWWWCWWW
    ..WWCWWWW
    ...WWWWCc
    ...cWWWcc
    ....cccc.
""", FLUFF, 9), G("""
    ...WWWWW.
    ..WWWWWWW
    .WWWWCWWW
    WWWWCWWCW
    .WWWWWCWW
    ..WWWCWWW
    ...WWWWCc
    ...cWWWcc
    ....cccc.
""", FLUFF, 9))
# on four feet, coming towards you: the skirt of the coat, one paw planted and one lifted
FLUFF_STAND = G("""
    .....cCWWWWWWWWWWCc.....
    ....cCCWWWWWWWWWWCCc....
    ....cCWWWCWWWWCWWWCc....
    ....scCWWWWWWWWWWCcs....
    .....scWWWWccCWWCcs.....
    ......oWWWWo.oCWCo......
    ......WWWWW....ss.......
""", FLUFF, 24)
# the plume seen from the front, standing up behind one shoulder
FLUFF_CREST = G("""
    .WWWWW.
    WWWWWWW
    WWWCWWW
    WWCWWCW
    WWWCWWW
    .WWWCW.
    ..WWW..
""", FLUFF, 7)
FLUFF_LIE_HEAD = G(half("""
    ......WWWWWW
    ....WWWWWWWW
    ...EEWWWWWWW
    ..EEECWWWWWW
    .EEEFCkkkWgn
    .EEFFCCWWgKK
    .EFFGGCCWWKk
    ..FGGGccCWWW
"""), FLUFF, 24)
# side on, facing right: the plume over the rump, the ear, the flat face with its eye and dark muzzle at the front
FLUFF_SIDE = G("""
    ...WWWW.......WWWWWW....
    ..WWWWWWW...WWWWWWWWW...
    .WWWcWWWWW.WWWWWWWWWWW..
    .WWcWWcWWWoEEEWWWWeeWW..
    .WcWWcWWcWoEEEECWWeeWgn.
    .cWWcWWcWWoFEEECWWWWgKK.
    ..cWcWWcWWWoFFECWWWWWKk.
    ..CccWWcCWWoFFGCCWWWWW..
    ..CWWWWWWWWWoGGoCWWWoo..
    ..CWWWWWWWWWWooCCWWW....
    ..CCWWWWWWWWWCCWWWWW....
    ..cCCWWWWWWCCCCcWWWc....
    ..scCCCCCCCCCcccCWc.....
    ..sscccsccccsscccs......
""", FLUFF, 24)
FLUFF_SIDE_PAWS = (G("""
    ...sc....cs...WW..WWW...
    ..ss......ss.WW....WWW..
""", FLUFF, 24), G("""
    ....sc.cs.....WW.WW.....
""", FLUFF, 24))


def fluff_sit(breath=0, turn=0, wag=None):
    head = FLUFF_HEAD_LOOK if turn else (FLUFF_HEAD if wag is None else FLUFF_HEAD_OPEN)
    tail, tx, ty = {None: (0, 16, 1), 0: (0, 15, 1), 1: (1, 16, 2)}[wag]
    return build(26, 18, [(FLUFF_BODY, 1, 10), (head, 1, 2 + breath)], [(FLUFF_TAIL[tail], tx, ty)])


def fluff_walk(f=0):
    body = FLUFF_STAND if f == 0 else flip_h(FLUFF_STAND)
    return build(26, 18, [(body, 1, 10), (FLUFF_HEAD, 1, 3 + f)], [(FLUFF_CREST, 15 + f, 1)])


def fluff_side(f=0):
    if f == 0:      # legs reaching: the coat lifts off the ground
        return build(26, 18, [(FLUFF_SIDE, 1, 1), (FLUFF_SIDE_PAWS[0], 1, 15)])
    return build(26, 18, [(FLUFF_SIDE, 1, 2), (FLUFF_SIDE_PAWS[1], 1, 16)])


def fluff_lie(breath=0):
    """Flat out asleep: the mound of coat behind, the plume tucked round, chin on the floor."""
    c = FLUFF
    p = Paint(28, 14)
    top = 1 + breath                                                # the back rises and falls a whole pixel
    p.ell(11.5, (top + 12) / 2.0, 11, (12 - top) / 2.0 + 0.3, c["C"])
    p.box(0, 11, 27, 12, c["c"], clip=True)
    p.ell(7, top + 2.6, 7, 2.7, c["W"], clip=True)                  # the plume, laid along the back
    for x in range(1, 13):                                          # ... and the soft line under it
        for y in range(top + 2, 10):
            if p.im.getpixel((x, y)) == rgba(c["W"]) and p.im.getpixel((x, y + 1)) == rgba(c["C"]):
                p.px(x, y + 1, c["c"])
    p.dots([(4, top + 2), (7, top + 3), (10, top + 2)], c["C"])
    out = p.done()
    out.alpha_composite(outline(compose(28, 14, [(FLUFF_LIE_HEAD, 4, 5)])))
    return out


def fluff_portrait():
    im = G(half("""
        ................
        ...........WWWWW
        ........WWWWWWWW
        ......WWWWWWWWWW
        .....WWWWWWWWWWW
        ....WWWWWWWWWWWW
        ...EWWWWWWWWWWWW
        ..EEECWWWWWWWWWW
        .EEEECWWWWWWWWWW
        .EEFECWWWWWWWWWW
        .EFEECWWWWWWWWCC
        .EFEFCWWeeeWWWCW
        .EFEFCWeeeeeWWCW
        .FEEFCWeeeeeWWcn
        .FEFFCWeeeeeWgnn
        .FEFFECWeeeWgKnn
        .FFEFECWWWWgKKKK
        .FFEFFECWWgKKKKk
        .FEFFGECWWgKKkkk
        .FGFFGFECWWgKktt
        .GFFGGFECCWWgKtt
        ..GFGGGECCWWWgTt
        ..GGFGGEcCCWWWWW
        ...GG.GcCCWWWWWW
        ....GccCCWWWWWWW
        ...ccCCWWWWWWWWW
        ..cCCWWWWWWWWWWW
        ..cCWWWWCWWWWWWW
        .cCCWWWCWWWWCWWW
        .cCWWWCWWWWCWWWW
        .cCWWWWWWWCWWWWW
        ................
    """), FLUFF, 32)
    for x0 in (7, 20):
        dab(im, [(x0 + 1, 11, GLINT), (x0 + 1, 12, GLINT), (x0 + 2, 12, GLINT), (x0, 12, EYE), (x0 + 3, 15, "#4a3038")])
    return outline(im)


def fluff_toy():
    """Fluff's squeaky toy: a small blue bird with a yellow beak and crest, 9x8."""
    toy = G("""
        ..Yy...
        .BBBB..
        BBwkBYY
        BBBBBYy
        bBBBb..
        .y.y...
    """, {"B": "#3f8fe6", "b": "#2a62b8", "Y": "#fcd23c", "y": "#e09a1e", "w": "#ffffff", "k": "#1f1418"}, 7)
    return outline(compose(9, 8, [(toy, 1, 1)]))


# ---------------------------------------------------------------------------
# Hana: Japanese Chin. Dainty, white, black ears and eye patches, a white blaze.
# Her eyes are black on black, so each has a paler rim of fur above and outside it and no glint.
# ---------------------------------------------------------------------------
HANA = {"W": "#fbf7f0", "S": "#dfd7da", "s": "#b9afb8",        # the white coat
        "B": "#3d3345", "K": "#251d29", "b": "#6a5c73",        # the black
        "P": "#fbf7f0", "p": "#dcd3d7",                          # the tail plume
        "r": "#84768e",                                          # paler fur round the eyes, so that they show on the black
        "e": "#120b10", "i": "#9a5a28", "h": GLINT, "n": NOSE, "t": TONGUE, "o": C["outline"]}

HANA_HEAD = G(half("""
    .........BBW
    .......BBBBW
    .....BBBBBBW
    ....BBBBrrWW
    ....BBKreeWW
    ....BKKreeWW
    ....BKKBWWWn
    ....KKKoWWWs
    .....KKo.WWW
"""), HANA, 24)
HANA_HEAD_OPEN = dab(HANA_HEAD.copy(), [(11, 7, TONGUE), (12, 7, TONGUE), (11, 8, TONGUE), (12, 8, "#c85a70")])
HANA_HEAD_LOOK = G("""
    ........BWWBBB..........
    ......BBBWWBBBBB........
    ....BBBBBWWBBBBBBB......
    ...BBBrrWWWWrrBBBBB.....
    ...BKreeWWWWeerBKBBB....
    ...KKreeWWWWeerBKKBB....
    ...KKBWWnnWWWWBBKKKB....
    ...KKoWsWWsWWWoBKKKK....
    ....Ko.WWWWWW.oKKKK.....
""", HANA, 24)
HANA_BODY = dab(G(half("""
    .......WWWWW
    ......WWWWWW
    ......WSWWWW
    .....WWWSWWW
    .....WWSWWSW
    ....WWSSoWWs
    ....WSSSoWWs
    ....SSSooWWo
"""), HANA, 24), [(x, y, HANA[k]) for x, y, k in
                   [(16, 2, "B"), (17, 2, "B"), (16, 3, "B"), (17, 3, "B"), (18, 3, "B"), (17, 4, "K"), (18, 4, "K")]])
HANA_TAIL = G("""
    ..PPP.
    .PPPPP
    PPPpPP
    PPpPPP
    .PPpPP
    ..PPP.
""", HANA, 6)
HANA_STAND = (G("""
    .......WWWWWWWWWW.......
    ......WWWWWWWWWWWW......
    ......WSWWWWWWWBBW......
    ......WWSWWWWSBBBB......
    ......SSoWWssWWoSK......
    ......SSoWWooWWoSS......
    .........WW..WW.SS......
    ........WWW.............
""", HANA, 24), G("""
    .......WWWWWWWWWW.......
    ......WWWWWWWWWWWW......
    ......WSWWWWWWWBBW......
    ......WWSWWWWSBBBB......
    ......SSoWWssWWoSK......
    ......SSoWWooWWoSS......
    ......SS.WW..WW.........
    .............WWW........
""", HANA, 24))
HANA_LIE_HEAD = G(half("""
    .........BBW
    .......BBBBW
    .....BBBBBBW
    ....BBBBBBWW
    ....BBKBBBWW
    ....BKKssBWW
    ....BKKBBWWn
    ....KKWWWWWs
"""), HANA, 24)
# side on, facing right, built like the tibbies' own side view: plume over the rump, head high, the legs clear
HANA_SIDE = G("""
    .............BBBBWW.....
    ...........KKBBBBrWW....
    ....PPPPoooKKKBBreeW....
    ...PPPPPPPoKKKKBreeWn...
    ...PppPPPPoKKKKBBBWWW...
    ...pPPpPPPoKKKKKBWWWs...
    ....PPPpPPoKKKKKoWWW....
    .....pppPPWoKKKKoWo.....
    ...WWWWWWWWWooooWW......
    ...WWBBBBWWWWWWWWW......
    ...SWBBBBBWWWWWWWW......
    ...SSWBBBWWWWWWWSS......
    ...SSSSWWSSSSSWWS.......
""", HANA, 24)
HANA_SIDE_LEGS = (G("""
    ....WWoooSoooSoWW.......
    ..WWW.....S.S....WWW....
""", HANA, 24), G("""
    ....WWoooSoooSoWW.......
    ....WW...S...S.WWW......
    ....WWW..S...S..........
""", HANA, 24))


def hana_sit(breath=0, turn=0, wag=None):
    head = HANA_HEAD_LOOK if turn else (HANA_HEAD if wag is None else HANA_HEAD_OPEN)
    tx, ty = {None: (0, 0), 0: (-1, -1), 1: (0, 0)}[wag]
    return build(24, 18, [(HANA_BODY, 0, 9), (head, 0, 1 + breath)], [(HANA_TAIL, 17 + tx, 8 + ty)])


def hana_walk(f=0):
    return build(24, 18, [(HANA_STAND[f], 0, 9), (HANA_HEAD, 0, 1 + f)], [(HANA_TAIL, 17 - f, 7 + f)])


def hana_side(f=0):
    if f == 0:      # legs reaching out, the body down a pixel
        return build(24, 18, [(HANA_SIDE, 0, 2), (HANA_SIDE_LEGS[0], 0, 15)])
    return build(24, 18, [(HANA_SIDE, 0, 1), (HANA_SIDE_LEGS[1], 0, 14)])


def hana_lie(breath=0):
    c = HANA
    p = Paint(26, 14)
    p.ell(11, 7.6 - breath * 0.5, 10, 5.3 + breath * 0.5, c["W"])
    p.ell(7, 5.5 - breath, 3, 2.2, c["B"], clip=True)
    p.box(0, 10, 25, 12, c["S"], clip=True)
    p.ell(4, 9, 3.5, 3.5, c["P"]); p.ell(3.5, 10.5, 3, 2, c["p"], clip=True, only=[c["P"]])
    out = p.done()
    out.alpha_composite(outline(compose(26, 14, [(HANA_LIE_HEAD, 2, 5)])))
    return out


def hana_portrait():
    im = G(half("""
        ................
        ...........BBBWW
        ........BBBBBBWW
        ......BBBBBBBBWW
        ....BBBBBBBBBBWW
        ..BBBBbBBBBBBBWW
        .BBBBBbBBBBBBBWW
        .BBKBBBbBBBBBBWW
        .BBKBBBbBBBBBWWW
        .BKBBKBBBBBBBWWW
        .BKBBKBBBeeeBWWW
        .BKBKKBBeeeeeWWW
        .BKBKKBBeeeeeWWW
        .BBKKKBBeeeeeWWW
        .KBKKKBBBeeeWWWn
        .KBKKKKBBBWWWWnn
        .KKBKKKBBWWWWWWn
        .KKBKKKBSWWWWWWs
        .KKKBKKBSWWWWssW
        ..KKBKKK.SWWsWWW
        ..KKKKKK..SWWWWW
        ..KKKKKK.WWSSSSS
        ...KKKK.WWWWWWWW
        ...KKK.WWWWWWWWW
        ....K.SWWWWWWWWW
        ....WWWSWWWWWWWW
        ...WWWWSSWWWWSWW
        ..WWWWWWSWWSWWWW
        ..WWWSWWWSWWSWWW
        .WWWSSWWWWSWWSWW
        .WWSSsWSWWWSWWWs
        ................
    """), HANA, 32)
    for x0 in (8, 19):
        dab(im, [(x0 + 1, 11, GLINT), (x0 + 2, 11, GLINT), (x0 + 1, 12, GLINT),
                 (x0 + 3, 13, HANA["i"]), (x0 + 2, 14, HANA["i"]), (x0 + 3, 14, HANA["i"])])
    for y, x0, x1 in ((26, 26, 28), (27, 25, 29), (28, 25, 29), (29, 26, 30), (30, 27, 30)):     # the patch on her shoulder
        for x in range(x0, x1 + 1):
            put(im, x, y, HANA["K"] if (y == 30 or x == x1) else HANA["B"])
    return outline(im)


# ---------------------------------------------------------------------------
# Sam: rough collie, sable and white. A medium dog: clearly bigger than the small friends, lighter than the mastiffs.
# What makes him a collie at this size: the long narrow muzzle with the dark nose at the end of it, the big white
# ruff and collar, small tipped ears, white legs, and a long plume of a tail carried low with a white tip.
# The sable runs from gold on the face and flanks to mahogany, and darker again along the back.
# Painted like the mastiffs. He also has four spin frames: Sam turns tight circles, and that is simply Sam.
# ---------------------------------------------------------------------------
SAM = {"H": "#f9d490", "L": "#efb258", "M": "#d28838", "D": "#a95e2a", "K": "#783f28", "k": "#4e2c22",   # sable: gold to mahogany to the dark of the back
       "W": "#fffaf0", "S": "#e6dacb", "s": "#bbaa9e"}                                                   # the white: lit, shaded, under-shade
SAM_SIT, SAM_SIDE, SAM_LIE = (28, 30), (40, 28), (38, 18)        # canvases: sit / look / wag / front trot, side trot and spin, lie


def sam_plume(p, pts, r=2.3, tip=1):
    """The tail: a plume strung along pts, root first. Sable, lit on the upper edge and dark on the under
    edge, the last `tip` beads white."""
    c = SAM
    n = len(pts)

    def beads(i0, i1):
        m = set()
        for i in range(i0, i1):
            x, y = pts[i]
            rr = r if i < n - 1 else r * 0.8
            for yy in range(int(y - rr - 1), int(y + rr + 2)):
                for xx in range(int(x - rr - 1), int(x + rr + 2)):
                    if (xx - x) ** 2 + (yy - y) ** 2 <= rr * rr:
                        m.add((xx, yy))
        return m

    white = beads(n - tip, n)
    sable = beads(0, n - tip) - white
    whole = sable | white
    for x, y in sable:
        if (x, y + 1) not in whole or (x + 1, y) not in whole:
            p.px(x, y, c["D"])
        elif (x, y - 1) not in whole or (x - 1, y) not in whole:
            p.px(x, y, c["L"])
        else:
            p.px(x, y, c["M"])
    for x, y in white:
        p.px(x, y, c["S"] if (x, y + 1) not in whole else c["W"])


def sam_over(out, size, pts, r=2.1):
    """Lay the plume over a finished frame as its own outlined shape, so it keeps a line against the coat."""
    q = Paint(*size)
    sam_plume(q, pts, r)
    out.alpha_composite(q.done())
    return out


def sam_head(p, cx, cy, turn=0, mouth=False):
    """The head from the front: a narrow wedge. Small ears set high with the tips tipped over, a flat skull,
    and the long muzzle coming down the middle of the ruff to the dark nose. cx must end in .5."""
    c = SAM
    X = lambda s, d: int(cx + s * (d + 0.5))          # d pixels out from the middle pair, on side s
    for s in (-1, 1):                                   # ears
        for d, dy, col in ((2, -4, "D"), (3, -4, "M"), (4, -4, "D"), (5, -4, "K"),
                           (3, -5, "M"), (4, -5, "D"), (5, -5, "K"),
                           (3, -6, "D"), (4, -6, "D"), (5, -6, "K"),
                           (4, -7, "k"), (5, -7, "k"), (6, -6, "k")):
            p.px(X(s, d), int(cy + dy), c[col])
    p.ell(cx, cy, 5.5, 4.6, c["M"])
    p.ell(cx, cy - 3.6, 3.4, 1.3, c["D"], clip=True, only=[c["M"]])        # darker between the ears
    p.ell(cx - 1.5, cy - 1.4, 3, 1.5, c["L"], clip=True, only=[c["M"]])
    # the muzzle: long, narrow, lit along the ridge
    im = int(cx - 0.5)
    y0 = int(cy)
    for dy, hw in ((1, 3), (2, 3), (3, 2), (4, 2), (5, 2), (6, 2)):
        mx = im - (turn if dy >= 2 else 0) - (turn if dy >= 5 else 0)
        p.box(mx - hw + 1, y0 + dy, mx + hw, y0 + dy, c["L"])
        p.px(mx + hw, y0 + dy, c["M"])                                      # the side away from the light
        p.box(mx, y0 + dy, mx + (0 if turn else 1), y0 + dy, c["H"])
    p.box(im, y0 - 1, im + 1, y0, c["H"])
    mx = im - 2 * turn
    p.box(mx - 1, y0 + 7, mx + 2, y0 + 7, c["W"])                           # the white of the chin
    p.box(mx, y0 + 5, mx + 1, y0 + 6, NOSE)
    p.px(mx - 1, y0 + 6, c["M"])
    if mouth:
        p.box(mx, y0 + 7, mx + 1, y0 + 9, TONGUE)
        p.px(mx + 1, y0 + 9, "#c85a70")
    for s in (-1, 1):                                                       # eyes: small and dark, close above the muzzle
        ex = X(s, 2) - (1 if s < 0 else 0) - turn
        p.box(ex, y0 - 1, ex + 1, y0, EYE)
        p.px(ex, y0 - 1, GLINT)
        p.box(ex, y0 - 2, ex + 1, y0 - 2, c["D"])


def sam_ruff(p, lumps):
    """The white ruff from the front, built from lumps (cx, cy, rx, ry): a big bib standing out past the
    cheeks, ragged along the bottom. It throws a line of shadow on the white legs under it, and is shaded
    along its own under edge, or white on white the chest and the legs would be one slab."""
    c = SAM
    mask = set()
    for ex, ey, rx, ry in lumps:
        for y in range(int(ey - ry - 1), int(ey + ry + 2)):
            for x in range(int(ex - rx - 1), int(ex + rx + 2)):
                if ((x - ex) / rx) ** 2 + ((y - ey) / ry) ** 2 <= 1.0:
                    mask.add((x, y))
    white = [rgba(c["W"]), rgba(c["S"])]
    for x, y in mask:
        if (x, y + 1) not in mask:
            p.px(x, y + 1, c["s"], True, white)
    for x, y in mask:
        p.px(x, y, c["W"])
    for x, y in mask:
        if (x, y + 1) not in mask or ((x + 1, y) not in mask and (x, y + 2) not in mask):
            p.px(x, y, c["S"])


def sam_front_ruff(p, cx, cy):
    sam_ruff(p, [(cx, cy, 6.5, 5.5), (cx - 7, cy - 2, 2.6, 3), (cx + 7, cy - 2, 2.6, 3),
                 (cx - 4, cy + 4.2, 2.2, 2.2), (cx + 4, cy + 4.2, 2.2, 2.2), (cx, cy + 5.6, 2, 2)])
    for dx, dy, n in ((-5, -1, 3), (-1, 1, 2), (3, 0, 2)):                   # a few strands
        p.line(int(cx + dx), int(cy + dy), n, 1, 1, SAM["S"], only=[SAM["W"]])


def sam_sit(breath=0, turn=0, wag=None):
    c = SAM
    p = Paint(*SAM_SIT)
    hy = breath
    cx = 13.5
    # pleased: the plume is up and going behind him (at rest it lies round his feet, see below)
    if wag == 0:
        sam_plume(p, [(22, 24.5), (24, 22), (25, 19)], 2.2)
    elif wag == 1:
        sam_plume(p, [(22, 25), (24.5, 23.5), (25.4, 21)], 2.2)
    # haunches, sable, either side; white hind feet
    for s in (-1, 1):
        x = cx + s * 7.5
        p.ell(x, 23.5, 4.4, 4.6, c["M"])
        p.ell(x, 26.4, 4.4, 2.2, c["D"], clip=True, only=[c["M"]])
        p.ell(x - 1, 21, 2, 1.4, c["L"], clip=True, only=[c["M"]])
    p.box(2, 27, 6, 28, c["W"]); p.box(21, 27, 25, 28, c["W"])
    p.box(2, 28, 6, 28, c["S"]); p.box(21, 28, 25, 28, c["S"])
    # shoulders behind the ruff: sable, dark on top where the back shows
    p.ell(cx, 17 + hy, 8.8, 7.5, c["M"])
    p.ell(cx, 12 + hy, 8, 2.6, c["K"], clip=True, only=[c["M"]])
    p.ell(cx, 14.5 + hy, 8.8, 1.6, c["D"], clip=True, only=[c["M"]])
    # front legs: white, straight, slender, close together
    p.box(10, 20, 12, 28, c["W"]); p.box(15, 20, 17, 28, c["W"])
    p.box(12, 21, 12, 28, c["S"]); p.box(17, 21, 17, 28, c["S"])
    p.box(13, 20, 14, 26, c["s"])
    p.box(9, 27, 12, 28, c["W"]); p.box(15, 27, 18, 28, c["W"])
    p.dots([(12, 28), (18, 28)], c["S"])
    p.clear(13, 27, 14, 29)
    sam_front_ruff(p, cx, 16.5 + hy)
    sam_head(p, cx - 2 * turn, 8 + hy, turn, wag is not None)
    out = p.done()
    if wag is None:
        sam_over(out, SAM_SIT, [(24.4, 22.6), (24.6, 25.4), (22.6, 27.1), (20.4, 27.4)], 1.9)
    return out


def sam_walk(f=0):
    """On his feet, trotting towards the camera: white legs under the ruff, the plume swinging low behind."""
    c = SAM
    p = Paint(*SAM_SIT)
    by = f
    cx = 13.5
    lift = (2, 0) if f == 0 else (0, 2)
    tx = 22.5 + f
    sam_plume(p, [(tx - 1, 16 + by), (tx, 19.5 + by), (tx + 0.5, 23 + by)], 2.2)
    for x0, up in ((6, lift[1]), (19, lift[0])):         # hind legs, behind and outside: sable, white feet
        p.box(x0, 17 + by, x0 + 2, 27 - up, c["D"])
        p.box(x0, 24 - up, x0 + 2, 27 - up, c["S"])
    p.ell(cx, 16 + by, 9, 6.5, c["M"])                   # the barrel, behind the ruff
    p.ell(cx, 11.5 + by, 8, 2.4, c["K"], clip=True, only=[c["M"]])
    p.ell(cx, 13.5 + by, 9, 1.5, c["D"], clip=True, only=[c["M"]])
    p.ell(cx, 20.5 + by, 8.5, 2, c["D"], clip=True, only=[c["M"]])
    for x0, up in ((10, lift[0]), (15, lift[1])):        # front legs
        p.box(x0, 20 + by, x0 + 2, 28 - up, c["W"])
        p.box(x0 + 2, 21 + by, x0 + 2, 28 - up, c["S"])
        px0 = x0 - 1 if x0 < 13 else x0
        p.box(px0, 27 - up, px0 + 3, 28 - up, c["W"])
        p.px(px0 + 3, 28 - up, c["S"])
    p.box(13, 20 + by, 14, 24, c["s"])
    sam_front_ruff(p, cx, 16 + by)
    sam_head(p, cx, 8 + by, 0, False)
    return p.done()


def sam_leg(p, x, y0, y1, lean, far=False, white=False, sock=4):
    """A slender leg from the side, three wide, from x,y0 at the body to the ground at y1, leaning `lean`
    pixels forwards by the bottom. The front legs are white all the way; the hind legs are sable to the
    hock and white below it. The far legs are in shade."""
    c = SAM
    n = max(1, y1 - y0)
    for i in range(n + 1):
        xx = x + int(round(lean * i / float(n)))
        if white or i > n - sock:
            col, edge = (c["S"], c["S"]) if far else (c["W"], c["S"])
        else:
            col, edge = (c["D"], c["D"]) if far else (c["M"], c["D"])
        p.box(xx, y0 + i, xx + 2, y0 + i, col)
        p.px(xx + 2, y0 + i, edge)
    xx = x + lean
    p.box(xx, y1 - 1, xx + 4, y1, c["S"] if far else c["W"])
    p.box(xx, y1, xx + 4, y1, c["S"])


def sam_trunk(p, by=0, short=0):
    """The body from the side, facing right, without legs, ruff or head: a long coat, gold on the flank,
    mahogany above, dark along the back, feathered underneath. `short` pulls the rump in (the body bent in a turn)."""
    c = SAM
    r = short
    p.ell(12.5 + r, 12.5 + by, 5.5, 5, c["M"])
    p.ell(19.5 + r * 0.5, 12.5 + by, 8, 5, c["M"])
    p.ell(23, 14 + by, 5, 5, c["M"])
    for x in range(14 + r, 25):                                   # the skirt of feathering under the belly
        if x % 3:
            p.px(x, 18 + by, c["M"])
    m = 17 + r * 0.5
    p.ell(m, 15 + by, 9 - r * 0.5, 1.8, c["L"], clip=True, only=[c["M"]])
    p.ell(m, 9.6 + by, 11.5, 2.2, c["D"], clip=True, only=[c["M"]])
    p.ell(m, 8.1 + by, 10, 1.5, c["K"], clip=True, only=[c["M"], c["D"]])
    p.box(6, 18 + by, 28, 19 + by, c["D"], clip=True, only=[c["M"]])
    # each band of the coat hangs a little into the one below, so the bands are hair and not stripes
    for up, down in (("K", "D"), ("D", "M"), ("M", "L")):
        cu, cd = rgba(c[up]), rgba(c[down])
        for x in range(p.w):
            if (x * 5 + 1) % 4:
                continue
            for y in range(p.h - 1):
                if p.im.getpixel((x, y)) == cu and p.im.getpixel((x, y + 1)) == cd:
                    p.im.putpixel((x, y + 1), cu)
                    break


def sam_profile(p, hx, hy, shut=False, tilt=0):
    """The head from the side, facing right: one small tipped ear, a flat skull, and the long nose.
    `tilt` lowers the muzzle towards its tip."""
    c = SAM
    p.dots([(hx - 3, hy - 3), (hx - 2, hy - 3), (hx - 3, hy - 4), (hx - 2, hy - 4), (hx - 1, hy - 4), (hx - 2, hy - 5)], c["D"], clip=False)
    p.dots([(hx - 1, hy - 5), (hx, hy - 5)], c["k"], clip=False)
    p.ell(hx, hy, 4, 3.6, c["M"])
    p.ell(hx - 1.5, hy - 1.6, 2.6, 1.6, c["D"], clip=True, only=[c["M"]])
    dy = 0
    for k in range(1, 8):
        dy = ((k - 1) // 3) * tilt
        x = hx + k
        if k >= 2:
            p.box(x, hy - (1 if k <= 5 else 0) + dy, x, hy + 1 + dy, c["L"])
            if 3 <= k <= 6:
                p.px(x, hy + dy, c["H"])
        if k <= 6:
            p.px(x, hy + 2 + dy, c["W"])                           # the white under-jaw
    p.box(hx + 6, hy - 1 + dy, hx + 7, hy + dy, NOSE)
    if shut:
        p.box(hx, hy - 1, hx + 1, hy - 1, c["K"])
    else:
        p.px(hx + 1, hy - 1, EYE)
        p.px(hx + 1, hy - 2, c["K"])


def sam_chest(p, by=0):
    """The ruff from the side: white from the withers round the neck and down the whole chest."""
    c = SAM
    p.ell(27, 14 + by, 4.6, 6.2, c["W"])
    p.ell(28, 9 + by, 3.4, 4, c["W"])
    p.ell(25.8, 19.4 + by, 2.6, 2, c["W"])
    p.ell(24.4, 15 + by, 2, 5, c["S"], clip=True, only=[c["W"]])
    p.dots([(27, 13 + by), (28, 14 + by), (28, 17 + by), (29, 18 + by), (24, 21 + by), (25, 21 + by), (26, 21 + by), (27, 20 + by)], c["S"])


def sam_side(f=0):
    """Trotting, seen from the side, facing right: the long head out in front, the ruff, the plume low behind."""
    c = SAM
    p = Paint(*SAM_SIDE)
    by = f
    a, b = (3, -3) if f == 0 else (-3, 3)
    g = 26
    # the tail: long, carried low, trailing
    sam_plume(p, [(8.5, 12 + by), (5.8 - f * 0.5, 14 + by), (3.9 - f * 0.5, 17 + by), (3.2 - f * 0.5, 20.6 + by)], 2.3)
    # far legs
    sam_leg(p, 28, 16 + by, g - 1, b, far=True, white=True)
    sam_leg(p, 12, 16 + by, g - 1, a, far=True)
    sam_trunk(p, by)
    # near hind leg: the feathered thigh, then white from the hock down
    p.ell(11.5, 15 + by, 3.8, 4.2, c["M"])
    p.ell(10.6, 13.2 + by, 2.2, 1.6, c["L"], clip=True, only=[c["M"]])
    sam_leg(p, 9, 17 + by, g, b)
    sam_chest(p, by)
    # near front leg: white
    sam_leg(p, 26, 18 + by, g, a, white=True)
    p.box(23, 22 + by, 31, 22 + by, c["s"], clip=True, only=[c["W"], c["S"]])     # the shadow of the ruff on the legs
    sam_profile(p, 31, 6 + by)
    return p.done()


def sam_lie(breath=0):
    """Asleep in the meadow: the coat a long mound, the long nose laid out on his white paws, the plume brought round."""
    c = SAM
    p = Paint(*SAM_LIE)
    up = 1 - breath
    p.ell(15, 10.5 - up * 0.5, 13, 6 + up * 0.5, c["M"])
    p.ell(14, 7.6 - up * 0.5, 11, 2.4, c["D"], clip=True, only=[c["M"]])
    p.ell(13.5, 6.2 - up * 0.5, 9, 1.6, c["K"], clip=True, only=[c["M"], c["D"]])
    p.ell(16, 12.5, 8, 1.8, c["L"], clip=True, only=[c["M"]])
    p.box(1, 15, 30, 16, c["D"], clip=True, only=[c["M"]])
    for x, y in ((9, 9), (14, 10), (19, 9), (12, 12), (18, 13)):
        p.line(x, y, 2, 1, 1, c["D"], only=[c["M"], c["L"]])
    p.box(27, 15, 35, 16, c["W"]); p.box(27, 16, 35, 16, c["S"]); p.px(31, 15, c["S"])      # forepaws
    p.ell(24.5, 11.5, 5, 5.2, c["W"])                                       # the ruff
    p.ell(22.6, 13, 2.2, 3.2, c["S"], clip=True, only=[c["W"]])
    sam_profile(p, 28, 10, True, 1)
    out = p.done()
    return sam_over(out, SAM_LIE, [(3.2, 12.4), (5, 14.4), (8, 15), (11.6, 15)], 2.0)


def sam_spin(i):
    """Sam turning a tight circle on the spot, four views a quarter turn apart, on the side trot's canvas:
    0 facing right, 1 facing the viewer, 2 facing left, 3 facing away. He turns to his own right, so the
    body is bent like a C round the middle of the canvas: facing right the nose and the tail both come
    round towards the viewer; facing left they both curl away. Played fast it is a blur of a happy dog."""
    c = SAM
    p = Paint(*SAM_SIDE)
    g = 26
    if i == 0:
        sam_leg(p, 28, 17, g - 1, 2, far=True, white=True)
        sam_leg(p, 16, 17, g - 1, -2, far=True)
        sam_trunk(p, 1, 3)
        p.ell(14.5, 16, 3.8, 4.2, c["M"])
        p.ell(13.6, 14.2, 2.2, 1.6, c["L"], clip=True, only=[c["M"]])
        sam_leg(p, 13, 18, g, 3)
        sam_chest(p, 1)
        sam_leg(p, 26, 19, g, -2, white=True)
        p.box(23, 23, 31, 23, c["s"], clip=True, only=[c["W"], c["S"]])
        sam_profile(p, 31, 8, False, 1)                       # the head brought round and down, into the turn
        return sam_over(p.done(), SAM_SIDE, [(11.5, 15), (8.4, 17), (7.4, 20.6), (9.6, 23.4), (13, 24.5)], 2.1)
    if i == 1:
        # facing the viewer, the head leading round to the left, the hindquarters swinging out behind on the right
        sam_plume(p, [(27, 10), (28.5, 6.5), (27, 3.6), (23.5, 2.8)], 2.2)
        sam_leg(p, 28, 17, g - 1, 1, far=True)
        p.ell(24.5, 13.5, 7, 6.5, c["M"])
        p.ell(25, 9, 6, 2.2, c["K"], clip=True, only=[c["M"]])
        p.ell(25.5, 11.5, 6.6, 1.6, c["D"], clip=True, only=[c["M"]])
        p.ell(27, 18, 4, 2.2, c["D"], clip=True, only=[c["M"]])
        p.box(14, 19, 16, 26, c["W"]); p.box(19, 20, 21, 25, c["W"])
        p.box(16, 20, 16, 26, c["S"]); p.box(21, 21, 21, 25, c["S"])
        p.box(13, 25, 16, 26, c["W"]); p.box(19, 24, 22, 25, c["W"])
        p.box(17, 20, 18, 23, c["s"])
        sam_front_ruff(p, 17.5, 15.5)
        sam_head(p, 15.5, 8, 1, True)
        return p.done()
    if i == 2:
        # facing left, seen from outside the turn: the head and the tail both curling away. Drawn facing right, then mirrored.
        sam_plume(p, [(9.5, 12.5), (6.5, 11), (4.2, 8.6), (3.4, 5.4)], 2.2)
        sam_leg(p, 28, 16, g - 1, -2, far=True, white=True)
        sam_leg(p, 16, 16, g - 1, 2, far=True)
        # the head is beyond the ruff and turned away: the back of the skull, both ears, the nose shortened and lifted
        hx, hy = 30, 6
        p.box(hx + 2, hy - 2, hx + 6, hy - 1, c["L"]); p.box(hx + 2, hy, hx + 5, hy, c["L"])
        p.box(hx + 3, hy - 2, hx + 5, hy - 2, c["H"])
        p.box(hx + 6, hy - 2, hx + 7, hy - 1, NOSE)
        p.box(hx + 2, hy + 1, hx + 5, hy + 1, c["W"])
        for dx in (-3, 1):
            p.dots([(hx + dx, hy - 4), (hx + dx + 1, hy - 4), (hx + dx, hy - 5), (hx + dx + 1, hy - 5)], c["D"], clip=False)
            p.dots([(hx + dx + 1, hy - 6)], c["k"], clip=False)
        p.ell(hx, hy, 4.2, 3.8, c["M"])
        p.ell(hx - 1.2, hy - 0.5, 2.8, 3, c["D"], clip=True, only=[c["M"]])
        sam_trunk(p, 0, 3)
        p.ell(14.5, 15, 3.8, 4.2, c["M"])
        p.ell(13.6, 13.2, 2.2, 1.6, c["L"], clip=True, only=[c["M"]])
        sam_leg(p, 13, 17, g, -3)
        sam_chest(p, 0)
        p.ell(28.5, 9.6, 3.6, 3.6, c["W"])
        sam_leg(p, 26, 18, g, 2, white=True)
        p.box(23, 22, 31, 22, c["s"], clip=True, only=[c["W"], c["S"]])
        return flip_h(p.done())
    # facing away: the back of the head, the white collar right round the neck, the dark of the back,
    # the feathered breeches, and the tail coming round low in front
    hx, hy = 21.5, 6
    p.box(int(hx) + 3, hy - 1, int(hx) + 6, hy + 1, c["L"]); p.box(int(hx) + 4, hy - 1, int(hx) + 5, hy - 1, c["H"])
    p.box(int(hx) + 6, hy - 1, int(hx) + 7, hy, NOSE)
    for s in (-1, 1):
        ex = int(hx + s * 3.5)
        p.dots([(ex, hy - 3), (ex, hy - 4), (ex + s, hy - 3), (ex + s, hy - 4), (ex, hy - 5)], c["D"], clip=False)
        p.dots([(ex + s, hy - 5)], c["k"], clip=False)
    p.ell(hx, hy, 4.5, 4, c["D"])
    p.ell(hx - 1, hy - 1.5, 2.6, 1.6, c["M"], clip=True, only=[c["D"]])
    for x0 in (12, 22):
        p.box(x0, 20, x0 + 3, 26, c["W"]); p.box(x0 + 3, 21, x0 + 3, 26, c["S"])
    p.box(11, 25, 15, 26, c["W"]); p.box(22, 25, 26, 26, c["W"])
    p.ell(18.5, 16, 8.5, 7, c["M"])
    p.ell(12.5, 18.5, 3.4, 4.4, c["M"]); p.ell(24.5, 18.5, 3.4, 4.4, c["M"])        # the feathered breeches
    p.ell(18.5, 15, 5.5, 7, c["D"], clip=True, only=[c["M"]])
    p.ell(18.5, 15, 2.6, 6.5, c["K"], clip=True, only=[c["D"]])
    p.ell(12.6, 19.6, 2.2, 2, c["L"], clip=True, only=[c["M"]]); p.ell(24.6, 19.6, 2.2, 2, c["L"], clip=True, only=[c["M"]])
    p.ell(19.5, 10.5, 7.5, 3.2, c["W"])                                               # the collar
    p.ell(19.5, 12.2, 7, 1.6, c["S"], clip=True, only=[c["W"]])
    return sam_over(p.done(), SAM_SIDE, [(18.5, 20.5), (21, 23), (24.5, 24.4), (28, 24.4), (31, 23.6)], 2.0)


def sam_portrait():
    """Face on, filling the box like the other small portraits: the head one long wedge from the ears to
    the nose, no stop, the muzzle lit down its ridge; small tipped ears; the white ruff either side."""
    c = SAM
    p = Paint(32, 32)
    cx = 15.5
    X = lambda s, d: int(cx + s * (d + 0.5))
    p.ell(cx, 23, 15, 8.5, c["D"])                                 # the mane behind, sable
    p.ell(cx, 19.5, 15, 3.4, c["K"], clip=True, only=[c["D"]])
    for s in (-1, 1):                                              # the ruff
        p.ell(cx + s * 9.5, 24.5, 5.6, 6.6, c["W"])
        p.ell(cx + s * 12, 28, 3.4, 3, c["W"])
    p.ell(cx, 30, 12, 3.6, c["W"])
    for s in (-1, 1):                                              # ears: small, set high, the tips tipped over
        for y, d0, d1 in ((9, 4, 9), (8, 4, 9), (7, 5, 9), (6, 5, 9), (5, 5, 8), (4, 6, 8), (3, 6, 8)):
            for d in range(d0, d1 + 1):
                p.px(X(s, d), y, c["K"] if d == d1 else c["M"] if d == d0 + 1 and y > 4 else c["D"])
        p.dots([(X(s, 6), 1), (X(s, 7), 1), (X(s, 8), 1), (X(s, 6), 2), (X(s, 7), 2), (X(s, 8), 2), (X(s, 9), 2),
                (X(s, 9), 3), (X(s, 10), 3), (X(s, 10), 4)], c["k"], clip=False)
    wedge = {6: 5, 7: 7, 8: 8, 9: 9, 10: 9, 11: 9, 12: 9, 13: 9, 14: 9, 15: 8, 16: 8, 17: 7, 18: 7,
             19: 6, 20: 6, 21: 5, 22: 5, 23: 5, 24: 5, 25: 5, 26: 4, 27: 4}
    for y, n in wedge.items():
        p.box(X(-1, n - 1), y, X(1, n - 1), y, c["M"])
    p.ell(cx, 7.4, 5.4, 1.8, c["D"], clip=True, only=[c["M"]])      # darker on top, between the ears
    p.ell(cx - 1, 12.5, 7.4, 3.4, c["L"], clip=True, only=[c["M"]])  # gold round the eyes and down the cheeks
    for y in range(14, 28):                                         # the muzzle
        n = 4 if y < 26 else 3
        p.box(X(-1, n - 1), y, X(1, n - 1), y, c["L"])
        p.px(X(1, n - 1), y, c["M"])
    for y, n in wedge.items():                                      # the side of the face away from the light
        if y >= 14:
            p.px(X(1, n - 1), y, c["D"])
    p.box(15, 9, 16, 22, c["H"])
    p.box(14, 15, 14, 21, c["H"])
    p.box(13, 23, 18, 25, NOSE); p.box(14, 26, 17, 26, NOSE)
    p.px(14, 23, "#5a4a52"); p.px(15, 23, "#5a4a52")
    p.box(12, 28, 19, 29, c["W"]); p.box(13, 30, 18, 30, c["W"])    # the white chin
    p.box(15, 27, 16, 28, c["K"]); p.dots([(12, 28), (13, 29), (14, 29), (17, 29), (18, 29), (19, 28)], c["K"])
    for x0 in (9, 19):                                             # eyes: dark and round, a glint in each
        p.box(x0 + 1, 12, x0 + 2, 15, EYE); p.box(x0, 13, x0 + 3, 14, EYE)
        p.px(x0 + 1, 12, GLINT); p.px(x0 + 1, 13, GLINT)
        p.px(x0 + 3, 14, "#a8642c"); p.px(x0 + 2, 15, "#a8642c")
    for dx, dy, n in ((-11, 23, 3), (9, 24, 3), (-8, 27, 2), (7, 28, 2), (-12, 27, 2)):
        p.line(int(cx + dx), dy, n, 1, 1, c["S"], only=[c["W"]])
    return p.done()


# ---------------------------------------------------------------------------
# Mochi: white miniature poodle. About the size of a tibbie but up on slim legs, and all curls: a round
# topknot, long curly ears, a pom on the end of her tail, with a clean white face and a neat muzzle that
# has a small black nose at the end of it. Not to be mistaken for Fluff, who is cream, low, straight-coated
# and flat-faced: Mochi is whiter and cooler (her shadows are pale blue-greys, so that she still has a shape
# on stone, on grass and on the dark of the caves), taller, and her muzzle sticks out.
# She worries. At rest her head is tipped to one side and her ears hang low; when she is pleased they lift.
# Drawn as text grids. The coat is not drawn curl by curl: Q, q and r mark coat in the light, in shade and in
# deep shade, and mochi_curls() breaks each into small tufts.
# ---------------------------------------------------------------------------
MOCHI = {"W": "#fdfeff", "S": "#d3dbec", "s": "#a9b3cd", "d": "#7c86a6",     # white, and three cool greys under it
         "Q": "#ff00ff", "q": "#ff00fe", "r": "#ff00fd",                     # coat to be curled (never left on a sprite: see check)
         "k": "#5d566b",                                                     # the line of her mouth
         "e": EYE, "h": GLINT, "n": NOSE, "t": TONGUE, "T": "#c85a70", "o": C["outline"]}
MOCHI_CURL = {"Q": ("W", "S"), "q": ("S", "s"), "r": ("s", "d")}          # each: (the tuft, the shadow under it)
MOCHI_TUFT = ("WWWS", "WWSS")                                               # one tuft, 4x2: S is its shadow


def mochi_curls(img, ox=0, oy=0):
    """Turn the coat letters Q, q, r into curls: small round tufts, lit from the top left, each with the
    shadow of the next tucked under its lower right. Q is coat in the light, q in shade, r in deep shade.
    Every other row of tufts is set half a tuft along."""
    key = dict((rgba(MOCHI[k]), v) for k, v in MOCHI_CURL.items())
    px_ = img.load()
    for y in range(img.height):
        for x in range(img.width):
            v = key.get(px_[x, y])
            if v is None:
                continue
            yy = y + oy
            u = (x + ox + (2 if (yy // 2) % 2 else 0)) % 4
            px_[x, y] = rgba(MOCHI[v[MOCHI_TUFT[yy % 2][u] == "S"]])
    return img


def mochi_big_curls(img, sx=5.0, sy=4.0, lean=0.0):
    """The same for the portrait, where a curl is big enough to be round: the coat is cut into soft cells
    about sx by sy, a little out of line with each other, and each cell is shaded along its lower right."""
    key = dict((rgba(MOCHI[k]), v) for k, v in MOCHI_CURL.items())

    def cell(x, y):
        best, at = None, None
        j0, i0 = int(y // sy), int(x // sx)
        for j in range(j0 - 2, j0 + 3):
            for i in range(i0 - 2, i0 + 3):
                h = (i * 7 + j * 13 + i * j * 3) % 9
                cx = (i + (0.5 if j % 2 else 0.0)) * sx + (h % 3 - 1) * 0.9
                cy = j * sy + (h // 3 - 1) * 0.7
                d = (x - cx) ** 2 + ((y - cy) * 1.25) ** 2
                if best is None or d < best:
                    best, at = d, (i, j, cx, cy)
        return at

    px_ = img.load()
    out = {}
    for y in range(img.height):
        for x in range(img.width):
            v = key.get(px_[x, y])
            if v is not None:
                c = cell(x, y)
                edge = c != cell(x + 1, y) or c != cell(x, y + 1)
                out[(x, y)] = v[edge and (x - c[2]) + (y - c[3]) > lean]
    for (x, y), k in out.items():
        px_[x, y] = rgba(MOCHI[k])
    return img


def MG(text, w, ox=0, oy=0):
    """A strict grid in Mochi's palette, with the coat curled. ox, oy slide the tufts along."""
    return mochi_curls(G(text, MOCHI, w), ox, oy)


# face on, pleased: the ears lifted and a little out, the mouth open (the tongue is dabbed in)
MOCHI_HEAD = MG("""
    ........QQQQQ.......
    ......QQQQQQQQQ.....
    ....QQQQQQQQQQQq....
    ....QQQQQQQQQQqq....
    .QQ.QQQQQQQQQQqq.QQ.
    QQQQsWeeWWWWeeWSQQQq
    QQQQsWeeSWWSeeWSQQqq
    .QQQsSSSWnnWSSSSQQq.
    QQQqssSSWWWWSSssQQqr
    QQqq.sssWkkWsss.Qqqr
    .Qq.q..ssssss..q.qr.
""", 20)
MOCHI_HEAD_OPEN = dab(MOCHI_HEAD.copy(), [(9, 9, TONGUE), (10, 9, TONGUE), (9, 10, TONGUE), (10, 10, MOCHI["T"])])
# face on, at rest: a little worried. The head tipped to one side (topknot one way, chin the other, one eye
# lower), both ears hanging low and close, the brows up in the middle
MOCHI_HEAD_WORRY = dab(MG("""
    .......QQQQQ........
    .....QQQQQQQQQ......
    ...QQQQQQQQQQQq.....
    ....QQQQQQQQQqq.....
    ....QQQQQQQQQQqq....
    .QQQsWWWWWWWeeWSQQQ.
    QQQQsWeeWWWWeeWSQQqq
    QQQQsWeeSWWSSSSSQQqq
    .QQQsSSSWnnWSSssQQq.
    QQQqssSSWWWWSss.QQqr
    QQqq.sssWWkksss.Qqqr
    .QQq...ssssss...qqr.
    .q.q............r.r.
""", 20), [(6, 5, MOCHI["s"]), (7, 4, MOCHI["s"]), (13, 4, MOCHI["s"]), (12, 3, MOCHI["s"])])
# turned to the left: the muzzle out in front with the nose at the end of it, the near ear hanging behind
MOCHI_HEAD_LOOK = MG("""
    .......QQQQQ.........
    .....QQQQQQQQQ.......
    ...QQQQQQQQQQQq......
    ....QQQQQQQQQQqq.....
    ....QQQQQQQQQQQqq....
    ...sWeeWWWWeeWSQQQq..
    ...WWeeWWWWeeWsQQQQq.
    .nnWWWWWWSSWSSsQQQQq.
    .nWWWWWWSSSSSss.QQqq.
    ..SkkWWSSsss.s.QQqqr.
    ....sssss......QQqr..
    ...............q.r...
""", 21, 1, 0)
MOCHI_BODY = MG("""
    .....QQQQQQQQQq.....
    .....QQQQQQQQQq.....
    .....QQQQQQQQQq.....
    .....QQQQQQQQqq.....
    ....QQsWWsdWSsqq....
    ...QQQsWWsdWSsqqr...
    ...QQqsWWddWSsqqr...
    ...QQqsWWddWSsqrr...
    ...qqq.WWddWS.qrr...
    ..WWS.WWW..WWS.WWs..
""", 20, 1, 1)
MOCHI_TAIL = MG("""
    .QQ.
    QQQq
    QQqq
    .qq.
    S...
""", 4)


def mochi_plug(img):
    """A single clear pixel shut in between two tufts is a hole in her: close it with the outline."""
    px_ = img.load()
    for y in range(1, img.height - 1):
        for x in range(1, img.width - 1):
            if px_[x, y][3] == 0 and all(px_[x + dx, y + dy][3] for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1))):
                px_[x, y] = rgba(C["outline"])
    return img


def mochi_sit(breath=0, turn=0, wag=None):
    head, hx = (MOCHI_HEAD_LOOK, 1) if turn else (MOCHI_HEAD_WORRY if wag is None else MOCHI_HEAD_OPEN, 2)
    tx, ty = {None: (19, 15 + breath), 0: (19, 13), 1: (18, 14)}[wag]    # the pom tucks in under her ear: it wags side to side
    return mochi_plug(build(24, 22, [(MOCHI_BODY, 2, 11), (head, hx, 1 + breath)], [(MOCHI_TAIL, tx, ty)]))


# on four feet, coming towards you: a narrow chest, long straight legs, one front paw lifted
MOCHI_STAND = MG("""
    .....QQQQQQQQQq.....
    .....QQQQQQQQQq.....
    .....QQQQQQQQqq.....
    .....QQQQQQQQqq.....
    .....QsWWsdWSsq.....
    .....SsWWddWSss.....
    .....SsWWddWSsd.....
    .....SsWSd.WSs......
    .....Sd....WSs......
    ....SSd...WWWs......
""", 20, 1, 1)


def mochi_walk(f=0):
    body = MOCHI_STAND if f == 0 else flip_h(MOCHI_STAND)
    return mochi_plug(build(24, 22, [(body, 2, 11), (MOCHI_HEAD, 2, 1 + f)]))


# side on, facing right: the pom of a tail carried up, a short curly back, the long ear over the neck,
# the topknot, and the clean muzzle well out in front with the nose on the end of it. No legs: they are painted on.
MOCHI_SIDE = MG("""
    ..............QQQQQ.....
    .QQ..........QQQQQQQ....
    QQQq........QQQQQQQQq...
    QQqq........QQQQQQQQq...
    .qq........QQQQdWeeWW...
    ..S........QQQQdWeeWWWn.
    ...S......QQQQqdSWWWWWn.
    ...QQQQQQQQQQQqqdSSWss..
    ..QQQQQQQQQQqqqrdsss....
    ..QQQQQQQQQQdrrdqQq.....
    ..QQQQQQQQQQQQQQQQq.....
    ..qQQQQQQQqqqQQQQQq.....
    ..qqqr.....qqQQQq.......
""", 24)


def mochi_leg(im, x, y0, y1, lean, far=False):
    """A slim leg from the body at y0 down to the ground row y1, leaning `lean` px, with a small paw forward."""
    c = MOCHI
    a, b = (c["s"], c["d"]) if far else (c["W"], c["S"])
    n = y1 - y0
    for i in range(n + 1):
        xx = x + int(round(lean * i / float(n)))
        put(im, xx, y0 + i, a); put(im, xx + 1, y0 + i, b)
    xx = x + lean
    put(im, xx + 1, y1, a); put(im, xx + 2, y1, b)


def mochi_side(f=0):
    legs = blank(26, 22)
    by = 1 if f == 0 else 0
    if f == 0:      # reaching: near fore forward, near hind back
        for x, lean, far in ((7, 2, True), (15, -2, True), (4, -2, False), (16, 2, False)):
            mochi_leg(legs, x, 13, 20, lean, far)
    else:           # gathered under her
        for x, lean, far in ((5, -2, True), (17, 2, True), (5, 2, False), (16, -2, False)):
            mochi_leg(legs, x, 13, 20 - (1 if far else 0), lean, far)
    return mochi_plug(build(26, 22, [(legs, 0, 0), (MOCHI_SIDE, 1, 1 + by)]))


# asleep, face on: flat out with her chin on the floor between her front paws, the ears spread either side,
# the rest of her a curly mound behind, and the pom lying out at the end of it
MOCHI_LIE_HEAD = MG("""
    ......QQQQQ.......
    ....QQQQQQQQQ.....
    ...QQQQQQQQQQQq...
    ...QQQQQQQQQQqq...
    .QQsWWWWWWWWWWSQQ.
    QQQsWeeWWWWeeWSQQq
    QQQsSSWWnnWWSSSQQq
    QQQqsSSWWWWSSssQqr
    QQqq.ssssssss.qqrr
    .qq...WWS.WWS..rr.
""", 18)
MOCHI_LIE_BODY = MG("""
    ....QQQQQQ...
    ..QQQQQQQQQQ.
    .QQQQQQQQQQQq
    QQQQQQQQQQQQq
    QQQQQQQQQQQqq
    QQQQQQQQQQqqq
    qqQQQQQQqqqqr
    qqqqqqqqqqrr.
    .rrrrrrrrr...
""", 13)


def mochi_lie(breath=0):
    out = outline(compose(28, 14, [(MOCHI_TAIL, 23, 8)]))                 # the pom, lying out behind her
    back = [(MOCHI_LIE_BODY, 11, 4)]
    if breath:                                                           # her back rises a whole pixel
        back.insert(0, (MOCHI_LIE_BODY.crop((0, 0, 13, 3)), 11, 3))
    out.alpha_composite(outline(compose(28, 14, back)))
    out.alpha_composite(outline(compose(28, 14, [(MOCHI_LIE_HEAD, 1, 3)])))
    return mochi_plug(out)


def mochi_portrait():
    """Face on, filling the box: the topknot a little to one side (her head is tipped), the long ears hanging
    low, the brows up in the middle, a neat white muzzle with a small black nose."""
    top = ("..........QQQQ.QQQQ.............", "........QQQQQQQQQQQQQ...........", "......QQQQQQQQQQQQQQQQQ.........",
           ".....QQQQQQQQQQQQQQQQQQQq.......", "....QQQQQQQQQQQQQQQQQQQQQq......", ".....QQQQQQQQQQQQQQQQQQQqq......",
           "....QQQQQQQQQQQQQQQQQQQQqq......", ".....QQQQQQQQQQQQQQQQQQqqq......")
    left = ("..QQQ.", ".QQQQQ", "QQQQQQ", ".QQQQQ", "QQQQQQ", "QQQQQQ", ".QQQQQ", "QQQQQQ", "QQQQQQ", ".QQQQQ",
            "QQQQQq", "QQQQQq", ".QQQqq", "QQQQqq", ".QQqqq", "..qqq.")
    right = (".QQQ..", "QQQQq.", "QQQQQq", "QQQQq.", "QQQQqq", "QQQQqq", "QQQQq.", "QQQqqq", "QQQqqq", "QQQqq.",
             "QQQqqr", "QQqqqr", "QQqqr.", "Qqqqrr", "qqqrr.", ".qrr..")
    face = ("QQQQQQQQQQQQQQQQQqqq",            # the fringe of the topknot
            "sWWWddWWWWWWWWddWWWS",            # the brows: up in the middle ...
            "sWddWWWWWWWWWWWWddWS",            # ... and down at the outside
            "dWWeeeWWWWWWWWeeeWWS",
            "dWeeeeeWWWWWWeeeeeWS",
            "dWeeeeeWWWWWWeeeeeWS",
            "dWeeeeeWWWWWWeeeeeWS",
            "dWWeeeWSWWWWSWeeeWWS",            # the muzzle starts between the eyes and runs well down
            "dSWWWWSWWWWWWSWWWWSS",
            "dSSWWWSWnnnnWSWWWSSS",
            "dSSSWWSWWnnWWSWWSSSs",
            "dsSSSSSWWSSWWSSSSSss",
            "ssSSSSSWWkkWWSSSSSss",
            "sssSSSSSWWWWSSSSSsss",
            "dQQQssssssssssssQQqs",
            "QQQQQQQQQQQQQQQQQQqq")
    rows = ["." * 32] + list(top) + [l + f + r for l, f, r in zip(left, face, right)]
    rows += ["....QQQQQQQQQQQQQQQQQQQQQqqq....", "...QQQQQQQQQQQQQQQQQQQQQQQqqq...", "...QQQQQQQQQQQQQQQQQQQQQQqqqq...",
             "..QQQQQQQQQQQQQQQQQQQQQQQQqqqq..", "..QQQQQQQQQQQQQQQQQQQQQQQqqqqq..", "..QQQQQQQQQQQQQQQQQQQQQQQqqqqr.."]
    rows.append("." * 32)
    assert len(rows) == 32, len(rows)
    im = blank(32, 32)
    im.alpha_composite(G("\n".join(rows[1:-1]), MOCHI, 32), (0, 1))
    mochi_big_curls(im)
    for x0 in (8, 19):
        dab(im, [(x0 + 1, 13, GLINT), (x0 + 2, 13, GLINT), (x0 + 1, 14, GLINT)])
    return outline(im)


# ---------------------------------------------------------------------------
# the sheet
# ---------------------------------------------------------------------------
def portrait(sit, top):
    """32x32 for the talk box: the head and shoulders of the sitting dog."""
    x0 = (sit.width - 32) // 2
    out = blank(32, 32)
    out.alpha_composite(sit.crop((x0, top, x0 + 32, top + 32)), (0, 0))
    return out


# name: (sit, lie, front trot, side trot or None, portrait)
DOGS = {
    "braxton": (braxton_sit, braxton_lie, braxton_walk, braxton_side, lambda: portrait(braxton_sit(0), 0)),
    "gonpo": (gonpo_sit, gonpo_lie, gonpo_walk, gonpo_side, lambda: portrait(gonpo_sit(0), 0)),
    "fluff": (fluff_sit, fluff_lie, fluff_walk, fluff_side, fluff_portrait),
    "hana": (hana_sit, hana_lie, hana_walk, hana_side, hana_portrait),
    "sam": (sam_sit, sam_lie, sam_walk, sam_side, sam_portrait),
    "mochi": (mochi_sit, mochi_lie, mochi_walk, mochi_side, mochi_portrait),
    "booda": (booda.booda_sit, booda.booda_lie, booda.booda_walk, booda.booda_side, booda.booda_portrait),
}
for name, (sit, lie, walk, side, face) in DOGS.items():
    sh.add_img(name + "_sit_0", sit(0))
    sh.add_img(name + "_sit_1", sit(1))
    sh.add_img(name + "_look", sit(0, turn=1))
    sh.add_img(name + "_wag_0", sit(0, wag=0))
    sh.add_img(name + "_wag_1", sit(1, wag=1))
    sh.add_img(name + "_lie_0", lie(0))
    sh.add_img(name + "_lie_1", lie(1))
    sh.add_img(name + "_walk_0", walk(0))
    sh.add_img(name + "_walk_1", walk(1))
    if side:
        sh.add_img(name + "_walkside_0", side(0))
        sh.add_img(name + "_walkside_1", side(1))
    for i in (0, 1):
        sh.add_img("%s_walkup_%d" % (name, i), behind.frame(name, i))
    sh.add_img(name + "_portrait", face(), anchor=(0, 0))
sh.add_img("fluff_toy", fluff_toy())            # a prop: the squeaky bird that sits beside Fluff
sh.add_img("booda_toy", booda.booda_toy())      # and the toy Booda runs off with
TABLE = ("gonpo", "braxton")
for name in TABLE:
    for i in (0, 1):
        sh.add_img("%s_table_%d" % (name, i), behind.at_table(name, i))
# dogs with a spin cycle: <dog>_spin_0..3 (facing right, the viewer, left, away), on the side trot's canvas and anchor
SPINS = {"sam": sam_spin}
for name, spin in SPINS.items():
    for i in range(4):
        sh.add_img("%s_spin_%d" % (name, i), spin(i))

FRAMES = ("sit_0", "sit_1", "look", "wag_0", "wag_1", "lie_0", "lie_1", "walk_0", "walk_1",
          "walkside_0", "walkside_1", "walkup_0", "walkup_1", "portrait")
# canvas sizes the game was laid out around: dog -> (sit / look / wag / front trot, side trot, lie).
# Portraits are always 32x32. A dog that is not listed here is only checked for having every frame.
REQUIRED = {
    "fluff": ((26, 18), (26, 18), (28, 14)),
    "hana": ((24, 18), (24, 18), (26, 14)),
    "sam": (SAM_SIT, SAM_SIDE, SAM_LIE),
    "mochi": ((24, 22), (26, 22), (28, 14)),
    "booda": (booda.SIT, booda.SIDE, booda.LIE),
}
EXPECTED = ("gonpo", "braxton", "fluff", "hana", "sam", "mochi", "booda")     # every dog the game asks this sheet for
PROPS = {"fluff_toy": (9, 8), "booda_toy": (10, 10)}
OWNED = tuple(e + "_" for e in EXPECTED)        # every sprite belongs to one of them: no placeholder may come back


def check():
    names = sh.names()
    for n in names:
        assert n.startswith(OWNED), "%s: not one of the dogs this sheet is for" % n
    anchors = dict((n, a) for n, _, a in sh.sprites)
    for name in EXPECTED:
        assert name in DOGS, "%s is not on the sheet" % name
    for name in DOGS:
        for k in FRAMES:
            assert name + "_" + k in names, "missing %s_%s" % (name, k)
        assert sh.get(name + "_portrait").size == (32, 32), name + "_portrait is not 32x32"
        assert anchors[name + "_portrait"] == (0, 0), name + "_portrait is not anchored at its top left"
        for k in FRAMES[:-1]:
            assert anchors[name + "_" + k] is None, "%s_%s should stand on the default anchor, bottom centre" % (name, k)
        if name in REQUIRED:
            sit, side, lie = REQUIRED[name]
            for k in FRAMES[:-1]:
                want = lie if k.startswith("lie") else side if k.startswith("walkside") else sit
                got = sh.get(name + "_" + k).size
                assert got == want, "%s_%s is %dx%d, not %dx%d" % ((name, k) + got + want)
    for n, size in PROPS.items():
        assert n in names and sh.get(n).size == size, "%s should be %dx%d" % ((n,) + size)
    for n, im, _ in sh.sprites:
        px_ = im.load()
        solid = 0
        for y in range(im.height):
            for x in range(im.width):
                a = px_[x, y][3]
                assert a in (0, 255), "%s has a semi-transparent pixel at %d,%d" % (n, x, y)
                solid += a == 255
        assert solid > im.width * im.height * 0.3, "%s is nearly empty" % n      # the small dogs are small
    for name in DOGS:                                   # the trot must not change size or anchor against the sit
        for k in ("walk_0", "walk_1", "walkup_0", "walkup_1"):
            assert sh.get(name + "_" + k).size == sh.get(name + "_sit_0").size, name + "_" + k
    for name in TABLE:                                  # at the table: the walk's own canvas, and never wider than the bat
        for i in (0, 1):
            im = sh.get("%s_table_%d" % (name, i))
            x0, _, x1, _ = im.getbbox()
            assert im.size == sh.get(name + "_walkup_0").size and max(im.width // 2 - x0, x1 - im.width // 2) <= 13, name + "_table"
    for name in SPINS:                                  # a spin must sit exactly where the side trot does
        for i in range(4):
            k = "%s_spin_%d" % (name, i)
            assert k in names, "missing " + k
            assert sh.get(k).size == sh.get(name + "_walkside_0").size, k + " is not the size of the side trot"
            assert anchors[k] == anchors[name + "_walkside_0"], k + " has its own anchor"
    raw = [rgba(MOCHI[k]) for k in MOCHI_CURL]         # Mochi's coat letters must all have been curled away,
    inks = set(rgba(v) for v in MOCHI.values())        # and she is painted in her own palette and nothing else
    for n, im, _ in sh.sprites:
        if n.startswith("mochi_"):
            for p in set(im.getdata()):
                assert p not in raw, "%s still has uncurled coat in it" % n
                assert p[3] == 0 or p in inks, "%s has a colour that is not Mochi's: %r" % (n, p)
    print("check ok: %d sprites" % len(sh.sprites))


def demo(rows, path, scale=6, bg="#5fb04a"):
    """Rows of sprites standing on their own ground lines, for the artist's eyes."""
    w = max(sum(im.width + 4 for im in parts) for parts in rows) + 4
    hs = [max(im.height for im in parts) + 6 for parts in rows]
    out = blank(w, sum(hs), bg)
    y = 0
    for parts, h in zip(rows, hs):
        x = 4
        for im in parts:
            out.alpha_composite(im, (x, y + h - 3 - im.height))
            x += im.width + 4
        y += h
    out = out.resize((out.width * scale, out.height * scale), Image.NEAREST)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    out.convert("RGB").save(path)
    return path


GROUNDS = ("fluff", "hana", "sam", "mochi", "booda")      # pale coats (and Sam's white ruff and legs): also shown on the ground they will really stand on


def grounds(rows, path, scale=6):
    """The same rows on the courtyard cobbles, on grass and on the cave floor (the game's own tiles):
    does a pale coat keep its edge and its face on each? Written at `scale` and, beside it, at 2x."""
    ter, dl = load_sheet("terrain"), load_sheet("delve")
    tiles = [[t[k] for k in ks if k in t] for t, ks in
             ((ter, ("cobble_0", "cobble_1")), (ter, ("grass_0", "grass_1")), (dl, ("floor_0", "floor_1")))]
    tiles = [ts for ts in tiles if ts]
    if not tiles:
        return None
    w = max(sum(im.width + 4 for im in parts) for parts in rows) + 4
    hs = [max(im.height for im in parts) + 6 for parts in rows]
    band = sum(hs)
    out = blank(w, band * len(tiles))
    for i, ts in enumerate(tiles):
        for ty in range(0, band, TILE):
            for tx in range(0, w, TILE):
                t = ts[(tx // TILE + ty // TILE) % len(ts)]
                out.alpha_composite(t.crop((0, 0, min(TILE, w - tx), min(TILE, band - ty))), (tx, i * band + ty))
        y = i * band
        for parts, h in zip(rows, hs):
            x = 4
            for im in parts:
                out.alpha_composite(im, (x, y + h - 3 - im.height))
                x += im.width + 4
            y += h
    os.makedirs(os.path.dirname(path), exist_ok=True)
    out.resize((out.width * scale, out.height * scale), Image.NEAREST).convert("RGB").save(path)
    out.resize((out.width * 2, out.height * 2), Image.NEAREST).convert("RGB").save(path.replace(".png", "_2x.png"))
    return path


if __name__ == "__main__":
    check()
    sh.save(scale=4)
    tib = load_sheet("tibbie")
    for name in DOGS:
        has = lambda k: name + "_" + k in sh.names()
        get = lambda ks: [sh.get(name + "_" + k) for k in ks if has(k)]
        rows = [get(("sit_0", "sit_1", "look", "wag_0", "wag_1", "lie_0", "lie_1")),
                get(("walk_0", "walk_1", "walk_0", "walk_1", "walkside_0", "walkside_1", "portrait"))]
        if name == "fluff":
            rows[0].append(sh.get("fluff_toy"))
        if name in SPINS:
            spin = [sh.get("%s_spin_%d" % (name, i)) for i in range(4)]
            rows.append(spin + spin[:1] + [flip_h(sh.get(name + "_walkside_0"))])
        if tib:
            rows[0].append(tib["sit_down"])
            rows[1] += [tib["down_walk_0"], tib["side_walk_0"]]
        print(demo(rows, PV % name, bg="#d9d5d6" if name == "gonpo" else "#5fb04a"))
        if name in GROUNDS:
            print(grounds(rows, PV % (name + "_grounds")))
        if name in SPINS:                               # the spin cycle on its own, twice round, at 8x and at 2x
            print(demo([spin + spin], PV % (name + "_spin"), scale=8))
            print(demo([spin + spin], PV % (name + "_spin_2x"), scale=2))
        if name == "mochi":                             # white and curly: close up, and beside Fluff, whom she must not be taken for
            print(demo(rows, PV % "mochi_8x", scale=8))
            pair = [sh.get(d + "_" + k) for k in ("sit_0", "wag_0", "walkside_0", "lie_0", "portrait") for d in ("mochi", "fluff")]
            print(demo([pair], PV % "mochi_vs_fluff", scale=4))
            print(demo([pair], PV % "mochi_vs_fluff_2x", scale=2, bg="#342d4b"))
