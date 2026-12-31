"""Booda, the yellow Labrador: every drawing of him, as functions that give back an image.

An older dog: broad, square headed, thick in the neck and the tail, soft ears hanging, a pink-brown nose,
a grey muzzle. The arguments are the same as the other friends' in art_friends.py, which puts him on its sheet:

    booda_sit(breath, turn, wag)  30x30     booda_side(f)  42x28, facing right
    booda_walk(f)  toward you     30x30     booda_lie(breath)  40x18, asleep
    booda_up(f)    away from you  30x30     booda_portrait()   32x32
    booda_toy()    what he is chased for    booda_egg()    his egg (art_items.py)

Everything the owner may still choose is in PICK, and nowhere else. (A different toy also moves in his mouth:
MOUTH in assets/tibbies/js/chase.js.)
Colours: L M D are his coat, H its palest part, E e F his ears, G g the grey of his muzzle, k his lips, N n o his nose.
The grey is his alone. It has colours of its own, so that a player's Labrador can go without it (FUR.booda in data.js).
"""
from px import blank, outline, rgba

# sit, face: "A" eyes soft and open, "B" half shut. stand: "A" head up, "B" head low, eyes half shut.
# front: the same two when he walks toward you. toy: "A" a knotted rope, "B" a soft ball. egg: "A" cut in half, "B" a whole one behind it.
PICK = {"sit": "A", "face": "A", "stand": "B", "front": "A", "toy": "B", "egg": "A"}

EYE, GLINT, TONGUE, TONGUE2 = "#1f1418", "#fffdf8", "#f08a9a", "#c85a70"
BO = {"H": "#fff0cc", "L": "#f8dda6", "M": "#e6bf80", "D": "#bd8f56",       # yellow: cream, pale, honey, shade
      "E": "#dda05a", "e": "#c08045", "F": "#94592f",                       # ears: lit, body, shade
      "G": "#f1eeee", "g": "#c9c4c8", "k": "#75686c",                       # the grey: frost, under-shade, lips
      "N": "#b97a72", "n": "#8a5250", "o": "#5d3538"}                       # nose: lit, body, nostril
INK = dict(BO, W=EYE, w=GLINT, T=TONGUE, t=TONGUE2)
SIT, SIDE, LIE = (30, 30), (42, 28), (40, 18)


class Paint:
    """The game's own little painter: hard pixels only. Colours are the letters above."""

    def __init__(self, w, h):
        self.w, self.h, self.im = w, h, blank(w, h)

    def px(self, x, y, k, only=None):
        x, y = int(x), int(y)
        if 0 <= x < self.w and 0 <= y < self.h:
            if only is None or self.im.getpixel((x, y)) in [rgba(INK[o]) for o in only]:
                self.im.putpixel((x, y), rgba(INK[k]))

    def ell(self, cx, cy, rx, ry, k, only=None):
        for y in range(int(cy - ry - 1), int(cy + ry + 2)):
            for x in range(int(cx - rx - 1), int(cx + rx + 2)):
                if ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1.0:
                    self.px(x, y, k, only)

    def box(self, x0, y0, x1, y1, k, only=None):
        for y in range(int(y0), int(y1) + 1):
            for x in range(int(x0), int(x1) + 1):
                self.px(x, y, k, only)

    def dots(self, pts, k, only=None):
        for x, y in pts:
            self.px(x, y, k, only)

    def rows(self, x, y, text, only=None):
        """a patch of pixels as text; '.' leaves what is there"""
        for j, row in enumerate(text.split()):
            for i, ch in enumerate(row):
                if ch != ".":
                    self.px(x + i, y + j, ch, only)

    def clear(self, x0, y0, x1, y1):
        for y in range(y0, y1 + 1):
            for x in range(x0, x1 + 1):
                self.im.putpixel((x, y), (0, 0, 0, 0))

    def done(self):
        return outline(self.im)


def mirror(text):
    return "\n".join(r + r[::-1] for r in text.split())


# ---------------------------------------------------------------- the head, from in front: 20 wide, 15 deep
LOOK = """
    ....LLLLLLLLLL......
    ..LLLLLLLLLLLLLL....
    .ELLHHLLLLLLLLEE....
    EELLHHLLLLLLLEEEE...
    EEMMHHLLMMMLLEEEEE..
    eEWWHHHLwWLLLEEEEE..
    eEWWHHHLWWDLLEEEEe..
    eeLGHHHHLGLLLeEEEe..
    .eNNNNNGGGLLLeEEEe..
    .GnonnonGGGLLeEEee..
    .GGnnnnGGGGMMeeEee..
    .kGGkkGGGGkMMFeeeF..
    .gkkGGkGGkgMMMFFF...
    ..gGGGGkkgMMMM......
    ...ggGGGgg.MM.......
"""
HEAD = """
    .....LLLLL
    ...LLLLLLL
    ..ELLLLLLH
    .EEELLLLLH
    EEEEMMMLLH
    EEEELWWLHH
    eEEEDWWLHH
    eEEELGLLHH
    eEEeLGGNNN
    eEeMGGGnon
    FeeMGGGGnn
    .FFkGGGGGk
    ...gkGGGkG
    ....gkkkGG
    .....gGGGG
"""


def head(p, x, y, opt="A", turn=0, mouth=False, asleep=False):
    """x, y: the top left of the 20x15 head. turn 1: looking to the left."""
    if turn:
        p.rows(x, y, LOOK)
        eyes = (x + 2, x + 8)
        if opt == "A":
            p.px(x + 2, y + 5, "w")
    else:
        p.rows(x, y, mirror(HEAD))
        for r in range(2, 11):                          # one light, from the upper left: the far cheek and ear are a tone down
            p.px(x + 15, y + r, "M", "L")
        p.box(x + 17, y + 3, x + 19, y + 9, "e", "E")
        p.box(x + 19, y + 6, x + 19, y + 10, "F", "e")
        p.dots([(x + 14, y + 10), (x + 15, y + 10), (x + 15, y + 9), (x + 14, y + 11)], "g", "G")
        eyes = (x + 5, x + 13)
    for ex in eyes:
        ey = y + 5
        if asleep or opt == "B":
            p.box(ex, ey, ex + 1, ey, "M"); p.box(ex, ey + 1, ex + 1, ey + 1, "W")
        else:
            p.px(ex, ey, "w")
    if mouth:
        mx = x + (4 if turn else 9)
        p.box(mx, y + 13, mx + 1, y + 14, "T"); p.box(mx, y + 15, mx + 1, y + 15, "t")


def tail(p, pts):
    """Thick at the root and all the way along, like an otter's: (x, y, r), root first."""
    m = set()
    for cx, cy, r in pts:
        for y in range(int(cy - r - 1), int(cy + r + 2)):
            for x in range(int(cx - r - 1), int(cx + r + 2)):
                if (x - cx) ** 2 + (y - cy) ** 2 <= r * r:
                    m.add((x, y))
    for x, y in m:
        p.px(x, y, "D" if (x, y + 1) not in m else "L" if (x, y - 1) not in m else "M")


def booda_sit(breath=0, turn=0, wag=None, opt=PICK["sit"]):
    p = Paint(*SIT)
    hy = breath + (1 if opt == "B" else 0)
    # the tail, round on the ground, or going
    if wag == 0:
        tail(p, [(24, 25, 1.8), (26, 23.4, 1.8), (27, 21, 1.6)])
    elif wag == 1:
        tail(p, [(24, 26, 1.8), (26, 25.4, 1.8), (27.2, 24, 1.6)])
    else:
        tail(p, [(24, 25.4, 1.8), (26, 26, 1.8), (27, 26.8, 1.7)])
    # haunches, wide
    for s in (-1, 1):
        x = 14 + s * 7.6
        p.ell(x, 23, 4.8, 5.4, "M")
        p.ell(x, 26.4, 5, 2.2, "D", "M")
        p.ell(x - 1, 20.8, 2.6, 2, "L", "M")
    for x0 in (1, 21):                                  # hind feet
        p.box(x0, 27, x0 + 5, 28, "L"); p.box(x0, 28, x0 + 5, 28, "M")
    # the barrel of him, and the pale chest
    p.ell(14.5, 19 + hy * 0.5, 9.4, 9, "M")
    p.ell(13.6, 18 + hy, 7, 6.2, "L", "M")
    p.ell(14, 19.5 + hy, 4.4, 4.6, "H", "L")
    p.box(5, 25, 24, 28, "D", "M")
    # forelegs, thick and straight
    for x0 in (8, 16):
        p.box(x0, 21, x0 + 4, 28, "L"); p.box(x0 + 4, 22, x0 + 4, 28, "M")
    p.box(8, 21, 9, 21, "M"); p.box(19, 21, 20, 21, "M")
    p.box(13, 23, 15, 27, "D")
    p.box(7, 27, 12, 28, "L"); p.box(16, 27, 21, 28, "L")
    p.dots([(9, 28), (11, 28), (18, 28), (20, 28)], "D")
    p.clear(13, 27, 15, 29)
    # the loose skin under his jaw, a fold of shade so the head stands off the chest
    p.ell(14.5 - turn, 15 + hy, 7, 2, "D", "LMH")
    head(p, 5 - 2 * turn, 1 + hy, opt, turn, wag is not None)
    return p.done()


def booda_walk(f=0, opt=PICK["front"]):
    """Coming toward you: slow, wide, one paw at a time."""
    p = Paint(*SIT)
    by = f
    lift = (2, 0) if f == 0 else (0, 2)
    tail(p, [(23.5, 16, 1.9), (25.4, 14.8, 1.8), (26.8, 13, 1.6)] if f == 0 else [(23.5, 17, 1.9), (25.6, 16.6, 1.8), (27, 15.4, 1.6)])
    for x0, up in ((4, lift[1]), (22, lift[0])):        # hind legs, behind and outside
        p.box(x0, 18 + by, x0 + 3, 27 - up, "D"); p.box(x0, 26 - up, x0 + 3, 27 - up, "M")
    p.ell(14.5, 17 + by, 10.4, 7.2, "M")
    p.ell(13.6, 16.5 + by, 7.4, 5.6, "L", "M")
    p.ell(14, 18.5 + by, 4.4, 4, "H", "L")
    p.box(5, 21 + by, 24, 25, "D", "M")
    p.box(21, 20, 22, 24, "D")
    for x0, up in ((8, lift[0]), (16, lift[1])):
        p.box(x0, 20 + by, x0 + 4, 28 - up, "L"); p.box(x0 + 4, 21 + by, x0 + 4, 28 - up, "M")
        px0 = x0 - 1 if x0 < 14 else x0
        p.box(px0, 27 - up, px0 + 5, 28 - up, "L"); p.box(px0, 28 - up, px0 + 5, 28 - up, "M")
        p.dots([(px0 + 2, 28 - up), (px0 + 4, 28 - up)], "D")
    p.box(13, 21 + by, 15, 24, "D")
    p.ell(14.5, 14.5 + by, 7, 2, "D", "LMH")
    head(p, 5, 1 + by, opt)
    return p.done()


def booda_up(f=0):
    """Going away from you: the broad back, the thick tail swinging, the back of a square head."""
    p = Paint(*SIT)
    by = f
    lift = (0, 2) if f == 0 else (2, 0)
    for x0 in (8, 18):                                  # forelegs, seen past the hind ones
        p.box(x0, 20, x0 + 3, 26, "D")
    # head first: it is the far end of him
    p.rows(5, 3 + by, mirror("""
        .....LLLLL
        ...LLLLLLL
        .eELLLLLLL
        eEEMLLLLLL
        eEEMLLLLLL
        eEEMLLLLLL
        eEEMMLLLLL
        eEEMMMLLLL
        Fee.MMMMMM
        .FF.MMMMMM"""))
    p.box(22, 6 + by, 23, 10 + by, "e", "E")
    p.ell(14.5, 14.5 + by, 8, 3.4, "M")                 # the neck, as wide as the head
    p.ell(14, 13 + by, 6, 1.4, "D", "M")                # a fold of it
    p.ell(14.5, 19 + by, 10.4, 6.4, "M")
    p.ell(13.4, 17 + by, 7, 3.6, "L", "M")
    for x0, foot, up in ((5, -1, lift[0]), (19, 1, lift[1])):
        p.ell(x0 + 2.5, 21.5 + by, 4, 4, "M")
        p.ell(x0 + 1.5, 20 + by, 2, 1.8, "L", "M")
        p.box(x0, 23, x0 + 4, 28 - up, "M"); p.box(x0 + 4, 23, x0 + 4, 28 - up, "D")
        p.box(min(x0, x0 + foot), 27 - up, max(x0 + 4, x0 + 4 + foot), 28 - up, "L")
        p.box(min(x0, x0 + foot), 28 - up, max(x0 + 4, x0 + 4 + foot), 28 - up, "M")
    p.box(11, 23 + by, 17, 25, "D", "M")
    q = Paint(*SIT)
    s = -1 if f == 0 else 1
    tail(q, [(14.5, 16.5 + by, 2), (14.5 + .5 * s, 18.5 + by, 2.1), (14.5 + 1.4 * s, 20.6 + by, 2.1), (14.5 + 2.6 * s, 22.6 + by, 1.9), (14.5 + 4 * s, 24.2 + by, 1.5)])
    t = outline(q.im, INK["F"])                         # a soft line of its own, but none where it grows out of the back
    for y in range(30):
        for x in range(30):
            if t.getpixel((x, y)) == rgba(INK["F"]) and y <= 16 + by:
                t.putpixel((x, y), (0, 0, 0, 0))
    out = p.done()
    out.alpha_composite(t)
    return out


# ---------------------------------------------------------------- from the side, facing right: 16 wide, 12 deep
PROFILE = """
    ....LLLLLL.......
    ..LLLLLLLLL......
    .EELLLLLLLLL.....
    EEEELLLLMMLHH....
    EEEELLLLwWLHHHNNN
    EEEELLLDWWGHHGNno
    EEEEMLLLGLGGGGGnn
    eEEEMLLLGGGGGGGGg
    eEEeMLLkGGGGGGGGg
    .eeeMMMGkkGGGkkg.
    .FFeMMMMMgkkkGg..
    ..FF.MMMMMgGGg...
"""


def profile(p, x, y, opt="A", shut=False):
    p.rows(x, y, PROFILE)
    if shut or opt == "B":
        p.box(x + 8, y + 4, x + 9, y + 4, "L" if shut else "M")
        p.box(x + 8, y + 5, x + 9, y + 5, "W")


def leg(p, x, y0, y1, lean, far=False):
    """Thick and straight, four wide, a big soft paw."""
    n = max(1, y1 - y0)
    a, b = ("D", "D") if far else ("L", "M")
    for i in range(n + 1):
        xx = x + int(round(lean * i / float(n)))
        p.box(xx, y0 + i, xx + 3, y0 + i, a); p.px(xx + 3, y0 + i, b)
    xx = x + lean
    p.box(xx, y1 - 1, xx + 5, y1, "M" if far else "L"); p.box(xx, y1, xx + 5, y1, "D" if far else "M")


def side(leans, by=0, opt="A", swing=0, low=0):
    p = Paint(*SIDE)
    a, b = leans
    g = 26
    tail(p, [(9, 11.5 + by, 2.3), (7, 12.4 + by, 2.3), (5.4, 14 + by, 2.2), (4.5 - swing, 16.5 + by, 2.2), (3.5 - swing, 18.5 + by, 1.8)])
    leg(p, 28, 18 + by, g - 1, b, True)
    leg(p, 12, 18 + by, g - 1, a, True)
    p.ell(12, 14 + by, 5.8, 6, "M")                     # hindquarters, a long deep barrel, the chest, the thick neck
    p.ell(19, 14.6 + by, 10, 6, "M")
    p.ell(26.5, 14.5 + by, 6.2, 6.8, "M")
    p.ell(29.5, 10.5 + by + low, 4.6, 5.4, "M")
    p.box(12, 9 + by, 26, 12 + by, "M")
    for x in range(8, 25):                              # a level back
        p.im.putpixel((x, 8 + by), (0, 0, 0, 0))
    p.ell(18.5, 11.6 + by, 11, 3, "L", "M")
    p.ell(19, 9 + by, 7.6, 1.2, "M", "LM")               # honey along the back
    p.ell(27, 15 + by, 4, 4.4, "L", "M")
    p.box(5, 19 + by, 31, 21 + by, "D", "M")
    p.ell(11.4, 16 + by, 4.6, 5, "M")                   # the near thigh
    p.ell(10.8, 13.6 + by, 3, 2.8, "L", "M")
    leg(p, 9, 18 + by, g, b)
    leg(p, 26, 18 + by, g, a)
    p.box(26, 18 + by, 27, 19 + by, "L")
    p.dots([(23, 10 + by), (24, 11 + by), (24, 12 + by), (25, 13 + by), (26, 14 + by)], "M")   # the fold of his neck
    profile(p, 24, 1 + by + low, opt)
    return p.done()


def booda_side(f=0, opt=PICK["stand"]):
    return side((2, -2) if f == 0 else (-2, 2), f, opt, f, 0 if opt == "A" else 2)


def booda_lie(breath=0):
    """Asleep, flat out, his chin on his paws and the tail straight out behind."""
    p = Paint(*LIE)
    up = 1 - breath
    tail(p, [(6.5, 13.5, 2.2), (4.5, 14.5, 1.8), (2.5, 14.5, 1.8)])
    p.ell(16.5, 10.6 - up * .5, 12.4, 6 + up * .5, "M")
    p.ell(15.5, 7.4 - up * .5, 10, 3, "L", "M")
    p.ell(15, 5.2 - up * .5, 7, 1.2, "M", "LM")
    p.box(4, 14, 30, 16, "D", "M")
    p.ell(9.6, 12, 5, 4.4, "M"); p.ell(8.8, 10.4, 3.2, 2.4, "L", "M")
    p.box(8, 15, 15, 16, "L"); p.box(8, 16, 15, 16, "M")
    p.box(24, 15, 37, 16, "L"); p.box(24, 16, 37, 16, "M"); p.dots([(35, 16), (33, 16)], "D")
    profile(p, 21, 4, "A", True)
    return p.done()


# ---------------------------------------------------------------- the talk box
def booda_portrait(opt=PICK["face"]):
    p = Paint(32, 32)
    c = 15.5
    low = 0
    # neck and shoulders, with the heavy fold of a Labrador's throat
    p.ell(c, 31, 15.4, 8, "M"); p.ell(c - 1, 30, 11, 6, "L", "M")
    p.ell(c, 27.5, 10, 2.6, "D", "LM")
    # skull: broad and square
    p.rows(4, 1 + low, mirror("""
        ......LLLLLL
        ....LLLLLLLL
        ..LLLLLLLLLL
        .LLLLLLLLLLL
        LLLLLLLLLLLL"""))
    p.box(4, 6, 27, 20, "L"); p.box(5, 21, 26, 23, "L"); p.box(7, 24, 24, 25, "M")
    p.box(24, 7, 26, 22, "M"); p.box(5, 19, 6, 23, "M")
    p.box(14, 6, 17, 14, "H"); p.box(13, 9, 18, 15, "H")
    p.box(15, 3, 15, 6, "M"); p.px(16, 7, "M")                            # the furrow down his brow
    # ears: they start behind the brow, fold over and hang to a soft point by the jaw
    ear = """
        ....EEE
        ..EEEEE
        .EEEEEE
        EEEEEEE
        EEEEEEe
        EEEEEEe
        EEEEEEe
        eEEEEEe
        eEEEEEe
        eEEEEe.
        eeEEEe.
        eeEEEe.
        FeeEe..
        FeeEe..
        .FeeF..
        ..FF..."""
    p.rows(1, 5, ear)
    p.rows(24, 5, "\n".join(r[::-1] for r in ear.split()))
    p.box(27, 8, 29, 16, "e", "E")
    # the frost of an old dog: over the muzzle, up beside the nose, round the eyes
    p.rows(7, 13, mirror("""
        .G...GG..
        .GG..GGG.
        ..GGGGGGG
        .GGGGGGGG
        GGGGGGGGG
        GGGGGGGGG
        GGGGGGGGG
        GGGGGGGGk
        kGGGGGGGk
        gkGGGGGGk
        ggkGGGGkG
        .ggkkkkGG
        ..gGGGGGG
        ...ggGGGG
        .....gggg"""))
    p.box(22, 18, 24, 22, "g", "G")
    p.rows(12, 13, """
        .NNNNNN.
        NNwNNNNn
        NNNNNNNn
        NonnnnoN
        noonnoon
        .nnnnnn.
        ...nn...""")
    p.px(14, 14, "N"); p.px(13, 14, "w")
    p.dots([(10, 19), (12, 20), (10, 21), (21, 19), (19, 20), (21, 21)], "g", "G")     # whisker spots
    # eyes: small, dark and soft, the outer corners a little down
    for s, ex in ((-1, 9), (1, 20)):
        out = ex if s < 0 else ex + 2
        p.box(ex, 10, ex + 2, 12, "W")
        p.box(ex, 9, ex + 2, 9, "D")
        p.px(out + s, 9, "M"); p.px(out + s, 10, "D"); p.px(out + s, 11, "D"); p.px(out + s, 12, "D")
        p.box(ex, 7, ex + 2, 7, "H")
        if opt == "A":
            p.px(ex, 10, "w"); p.px(ex + 1, 12, "F"); p.px(ex + 2, 12, "D")
        else:
            p.box(ex, 9, ex + 2, 9, "M"); p.box(ex, 10, ex + 2, 10, "D"); p.px(ex, 11, "w")
            p.px(out + s, 10, "M")
    return p.done()


# ---------------------------------------------------------------- his things
INK.update({"1": "#fff4dc", "2": "#d9bf92", "3": "#4f9fd0", "4": "#2f6fa6", "5": "#e2584f", "6": "#a83440", "7": "#f7a08c"})


def rope(w, h, pts, knots, frays):
    """A thick twisted rope along pts, a knot at each of `knots`, and loose threads: (x, y, dx, dy) at the ends."""
    p = Paint(w, h)
    for x, y, dx, dy in frays:
        for i in range(4):                              # a tassel, spreading a little
            for d in (-1, 0, 1):
                q = d
                p.px(x + dx * i + (q if dy else 0), y + dy * i + (q if dx and not dy else 0), "2" if d == 0 or i == 3 else "1")
    n = 0
    for (x0, y0), (x1, y1) in zip(pts, pts[1:]):
        k = int(max(abs(x1 - x0), abs(y1 - y0)))
        for i in range(k + 1):
            x, y = x0 + (x1 - x0) * i / float(k), y0 + (y1 - y0) * i / float(k)
            for d in (0, 1):                            # two strands, twisted: cream and red by turns
                a, b = (x, y + d) if abs(x1 - x0) >= abs(y1 - y0) else (x + d, y)
                p.px(round(a), round(b), "113"[(n + d) % 3] if d == 0 else "224"[(n + d) % 3])
            n += 1
    for x, y in knots:
        p.rows(x - 2, y - 2, """
            .131.
            11312
            13122
            31224
            .242.""")
    return p.done()


def booda_toy(which=PICK["toy"]):
    """A: a knotted rope, 24x9. B: a soft ball, 10x10."""
    if which == "A":
        return rope(24, 9, [(5, 3), (9, 5), (14, 5), (18, 3)], [(6, 4), (17, 4)], [(4, 4, -1, 0), (19, 4, 1, 0)])
    p = Paint(10, 10)
    p.rows(1, 1, """
        ..5555..
        .577555.
        57755511
        55555116
        55511556
        51155566
        .555566.
        ..6666..""")
    return p.done()


def booda_egg(which=PICK["egg"]):
    """A boiled egg, 16x16 like every item. A: cut in half, to show the yolk. B: a whole one behind the half."""
    INK.update({"1": "#fffaf0", "2": "#ddd0c6", "3": "#ffc53a", "4": "#e8952a", "5": "#ffe28a", "8": "#f0c9a0", "9": "#cf9d70", "7": "#fbe3c4"})
    if which == "A":
        p = Paint(16, 16)
        p.rows(2, 1, """
            ....1111....
            ...111111...
            ..11111111..
            ..11111111..
            .1111111111.
            .1115333111.
            .1153333311.
            .1133333411.
            .1133334421.
            .1113344221.
            ..11111121..
            ..21111122..
            ....2222....""")
        return p.done()
    b = Paint(16, 16)
    b.rows(6, 1, """
        ...888...
        ..87888..
        .8778888.
        .8788888.
        888888889
        888888889
        888888889
        888888899
        .8888899.
        ..99999..""")
    out = b.done()
    p = Paint(16, 16)
    p.rows(1, 6, """
        ..1111...
        .111111..
        11111111.
        11533311.
        15333341.
        13333441.
        .1334411.
        .2111122.
        ..2222...""")
    out.alpha_composite(p.done())
    return out
