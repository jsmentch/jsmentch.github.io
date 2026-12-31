"""Braxton and Gonpo seen from behind, walking away: the drawings only (art_friends.py and art_cat.py put them on the sheets).
Two were drawn of each, A and B; which one is used is in PICK (__init__.py)."""
from PIL import Image

OUT = "#2b1d2a"


def rgba(h):
    h = h.lstrip("#")
    return (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16), 255)


# ---- copied from tools/tibbies (px.outline, art_friends.Paint / palettes / brindle)
def outline(img, color=OUT):
    src, out = img.load(), img.copy()
    dst = out.load()
    for y in range(img.height):
        for x in range(img.width):
            if src[x, y][3]:
                continue
            for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                nx, ny = x + dx, y + dy
                if 0 <= nx < img.width and 0 <= ny < img.height and src[nx, ny][3]:
                    dst[x, y] = rgba(color)
                    break
    return out


class Paint:
    def __init__(self, w, h):
        self.w, self.h = w, h
        self.im = Image.new("RGBA", (w, h), (0, 0, 0, 0))

    def px(self, x, y, col, clip=False, only=None):
        if not (0 <= x < self.w and 0 <= y < self.h):
            return
        p = self.im.getpixel((x, y))
        if clip and not p[3]:
            return
        if only is not None and p not in [rgba(c) for c in only]:
            return
        self.im.putpixel((x, y), rgba(col))

    def ell(self, cx, cy, rx, ry, col, clip=False, only=None):
        for y in range(int(cy - ry - 1), int(cy + ry + 2)):
            for x in range(int(cx - rx - 1), int(cx + rx + 2)):
                if ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1.0:
                    self.px(x, y, col, clip, only)

    def box(self, x0, y0, x1, y1, col, clip=False, only=None):
        for y in range(y0, y1 + 1):
            for x in range(x0, x1 + 1):
                self.px(x, y, col, clip, only)

    def dots(self, pts, col, clip=True, only=None):
        for x, y in pts:
            self.px(x, y, col, clip, only)

    def rows(self, y0, spans, col):
        """Hand-placed silhouette: one (x0, x1) per row, from y0 down."""
        for i, (a, b) in enumerate(spans):
            self.box(a, y0 + i, b, y0 + i, col)

    def add(self, part, dx=0, dy=0, edge=None):
        """Lay another layer on top, moved; edge = draw that layer's own dark line round it first."""
        moved = Image.new("RGBA", self.im.size, (0, 0, 0, 0))
        moved.paste(part.im, (dx, dy))
        if edge:                                   # only inside the dog: the silhouette gets its one line at the end
            line = outline(moved, edge)
            for y in range(self.h):
                for x in range(self.w):
                    if self.im.getpixel((x, y))[3] or moved.getpixel((x, y))[3]:
                        self.im.putpixel((x, y), line.getpixel((x, y)) if line.getpixel((x, y))[3] else self.im.getpixel((x, y)))
        else:
            self.im.alpha_composite(moved)


BX = {"L": "#dfaa6e", "M": "#c1864b", "D": "#96592f", "S": "#4a2b21", "k": "#40302f", "K": "#281d21", "g": "#5f4b47"}
BX_DARK = {"L": "#6e4530", "M": "#553424", "D": "#3b241b"}
BX_FAWN = {"L": "#d8a468", "M": "#bd864c", "D": "#8f5c33"}
GP = {"K": "#282029", "M": "#3c333f", "L": "#5a4d5d", "H": "#75677a", "t": "#96562a", "T": "#c8813c", "U": "#e6aa62",
      "r": "#8a2030", "R": "#c8323a", "Q": "#ee6e52"}


def brindle(p, cx):
    shade = {rgba(BX[k]): k for k in ("L", "M", "D")}
    for y in range(p.h):
        for x in range(p.w):
            k = shade.get(p.im.getpixel((x, y)))
            if k is None:
                continue
            ax = abs(x - int(cx))
            u = y - (ax * 2) // 3 + ((x // 6 + y // 5) % 2)
            row = u // 3
            fawn = u % 3 == 0 and ((ax + row * 5) % 7) < 4
            p.im.putpixel((x, y), rgba((BX_FAWN if fawn else BX_DARK)[k]))


# ---------------------------------------------------------------------------
# Braxton
# ---------------------------------------------------------------------------
def bx_layer():
    return Paint(38, 38)


def bx_head(cy):
    """The back of the big square skull, the dark ears folded and hanging either side. No mask from here."""
    c = BX
    cx = 18.5
    p = bx_layer()
    p.ell(cx, cy, 8.6, 8, c["M"])
    p.box(12, int(cy - 6), 25, int(cy + 6), c["M"])
    p.ell(cx - 1, cy - 4.5, 6, 3, c["L"], clip=True, only=[c["M"]])
    p.box(9, int(cy + 5), 28, int(cy + 9), c["D"], clip=True, only=[c["M"]])
    brindle(p, cx)
    for s in (-1, 1):                              # ears: set high, folding over and lying against the cheek
        ex = cx + s * 8.4
        p.ell(ex, cy - 1.5, 2.8, 3.4, c["K"])
        p.ell(ex + s * 0.5, cy + 1.7, 2.1, 3.6, c["K"])
        p.ell(ex + s * 0.3, cy - 1.2, 1.5, 2.9, c["k"], clip=True, only=[c["K"]])
    p.dots([(9, int(cy - 3)), (10, int(cy - 4))], c["g"])      # a little light on the fold of the left ear
    return p


def bx_far_leg(x0):
    """A foreleg, seen beyond the hindquarters."""
    c = BX
    p = bx_layer()
    p.box(x0, 25, x0 + 4, 34, c["D"])
    p.box(x0, 32, x0 + 4, 33, c["M"])
    brindle(p, 18.5)
    return p


def bx_hind_leg(side, y0=22):
    """A hind leg from behind: heavy thigh, in at the hock, the big paw. side -1 left, 1 right."""
    c = BX
    p = bx_layer()
    if side < 0:
        a, b = 9, 16
        thigh = [(a, b)] * (28 - y0) + [(a, b)] + [(a + 1, b)] * 2 + [(a + 1, b - 1)] * 3
        paw = (a, b)
    else:
        a, b = 21, 28
        thigh = [(a, b)] * (28 - y0) + [(a, b)] + [(a, b - 1)] * 2 + [(a + 1, b - 1)] * 3
        paw = (a, b)
    p.rows(y0, thigh, c["L"])
    p.box(b - 2, y0, b, 33, c["M"], clip=True)
    p.box(paw[0], 34, paw[1], 36, c["L"])
    p.box(paw[1] - 1, 34, paw[1], 36, c["M"])
    p.box(paw[0], 36, paw[1], 36, c["M"])
    brindle(p, 18.5)
    return p


def bx_tail(pts, r0=2.3, r1=1.1):
    """Smooth and thick at the root, tapering to a darker tip; pts = the line down its middle, root first."""
    p = bx_layer()
    n = len(pts) - 1
    beads = []
    for i in range(n):
        for k in range(4):
            t = k / 4.0
            beads.append((pts[i][0] + (pts[i + 1][0] - pts[i][0]) * t, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * t))
    beads.append(pts[-1])
    m = float(len(beads) - 1)
    for i, (x, y) in enumerate(beads):
        r = r0 + (r1 - r0) * i / m
        p.ell(x, y, r, r, BX_DARK["M"] if i / m < 0.84 else BX_DARK["D"])
    for i, (x, y) in enumerate(beads):             # lit along its upper left side
        r = r0 + (r1 - r0) * i / m
        if i / m < 0.74:
            p.ell(x - 0.7, y - 0.3, max(0.6, r - 0.9), max(0.6, r - 0.9), BX_DARK["L"], clip=True)
    return p


def bx_streaks(p, pts):
    """The tail's own few brindle streaks, placed by hand: two pixels each, slanting."""
    for x, y in pts:
        p.px(x, y, BX_FAWN["M"], clip=True)
        p.px(x + 1, y + 1, BX_FAWN["D"], clip=True)


def bx_walk(f, head_y, rump, tail):
    """The order of the parts, far to near, shared by both options."""
    p = bx_layer()
    lift = (3, 0) if f == 0 else (0, 3)
    p.add(bx_far_leg(6), 0, -lift[1])
    p.add(bx_far_leg(27), 0, -lift[0])
    p.add(bx_head(head_y), 0, f)
    under = bx_layer()                             # the dark between the legs
    under.box(15, 24, 22, 31, BX["D"])
    brindle(under, 18.5)
    p.add(under, 0, f)
    p.add(bx_hind_leg(-1, 23), 0, -lift[0], edge=BX["K"])
    p.add(bx_hind_leg(1, 23), 0, -lift[1], edge=BX["K"])
    p.add(rump, 0, f, edge=BX["K"])
    for side, up in ((-1, lift[0]), (1, lift[1])):      # the thigh runs into the haunch with no line across it
        leg = bx_hind_leg(side, 23)
        a, b = (10, 15) if side < 0 else (22, 27)
        for y in range(28, 32):
            for x in range(a, b + 1):
                if not rump.im.getpixel((x, y - f))[3]:
                    q = leg.im.getpixel((x, min(37, y + up)))
                    if q[3]:
                        p.im.putpixel((x, y), q)
    plain = p.im.copy()
    p.add(tail, 0, f, edge=BX["K"])
    for y in range(20 + f):                        # the tail grows out of the croup: no line across its root
        for x in range(p.w):
            if y < f or not tail.im.getpixel((x, y - f))[3]:
                p.im.putpixel((x, y), plain.getpixel((x, y)))
    return outline(p.im)


def bx_haunches(r):
    """Broad and heavy: the two round haunches, the widest part of him from here."""
    c = BX
    r.ell(18.5, 23, 12.9, 6.6, c["M"])
    r.ell(11.5, 24.5, 5.4, 5.4, c["M"])
    r.ell(25.5, 24.5, 5.4, 5.4, c["M"])
    r.ell(11, 22.2, 3.8, 3.4, c["L"], clip=True)
    r.ell(25.5, 22.2, 3, 3, c["L"], clip=True)
    r.box(30, 19, 32, 31, c["D"], clip=True)
    r.box(17, 24, 21, 31, c["D"], clip=True)


def braxton_a(f):
    c = BX
    r = bx_layer()                                 # the rump: broad, heavy, square
    r.ell(18.5, 19.5, 10, 4.4, c["M"])
    bx_haunches(r)
    r.ell(16.5, 17.6, 7, 2.4, c["L"], clip=True)
    brindle(r, 18.5)
    t = bx_tail([(18.5, 20.5), (18.5, 23), (18.5, 27), (18.5, 31)], 2.3, 1.2)
    bx_streaks(t, [(18, 20), (17, 23), (18, 26), (18, 29)])
    return bx_walk(f, 10, r, t)


def braxton_b(f):
    """From a little higher up: head carried low beyond the shoulders, the long back in view, the tail swaying."""
    c = BX
    r = bx_layer()
    r.ell(18.5, 15.5, 8.6, 4, c["M"])              # shoulders
    r.box(11, 15, 26, 20, c["M"])                  # loin
    bx_haunches(r)
    r.box(10, 14, 11, 18, c["D"], clip=True)
    r.box(25, 13, 27, 18, c["D"], clip=True)
    r.ell(17, 13.8, 6.5, 2.2, c["L"], clip=True)
    r.box(15, 13, 20, 19, c["L"], clip=True)       # the light along his spine
    brindle(r, 18.5)
    pts = [(18.5, 20.5), (18, 23), (16.5, 25.5), (13.9, 27.3), (10.6, 27.4)]
    st = [(17, 21), (16, 24), (13, 26)]
    if f:
        pts = [(37 - x, y) for x, y in pts]
        st = [(18, 21), (19, 24), (22, 26)]
    t = bx_tail(pts, 2.3, 1.2)
    bx_streaks(t, st)
    return bx_walk(f, 11, r, t)


# ---------------------------------------------------------------------------
# Gonpo
# ---------------------------------------------------------------------------
def gp_layer():
    return Paint(44, 42)


def gp_ball(p, cx, cy, rx, ry, col):
    for y in range(p.h):
        for x in range(p.w):
            if abs((x - cx) / (rx + 0.6)) ** 2.3 + abs((y - cy) / (ry + (1.6 if y < cy else 0.6))) ** 2.3 <= 1.0:
                p.px(x, y, col)


def gp_mane(cx, cy, rx, ry):
    """The front walk's ball of mane, turned round, with its loose strands."""
    c = GP
    p = gp_layer()
    gp_ball(p, cx, cy, rx, ry, c["M"])
    p.ell(cx, cy + ry * 0.55, rx * 0.95, ry * 0.5, c["K"], clip=True, only=[c["M"]])
    for dx, dy, s in ((-rx + 2, -1, 1), (-rx + 3, 3, 1), (rx - 2, -1, -1), (rx - 3, 3, -1)):
        for i in range(3):
            p.px(int(cx + dx + s * i), int(cy + dy - i), c["L"], clip=True)
    return p


def gp_skull(p, cx, cy, rx, ry, clip=False, drop=0.0):
    """The back of the head: the crown lit from the upper left, a small dark ear hanging either side."""
    c = GP
    if clip:                                       # inside the ball of mane: the shade that sets the head off from it
        p.ell(cx, cy + 1, rx + 1.2, ry + 1.2, c["K"], clip=True)
        p.ell(cx, cy - 1, rx + 1.2, ry + 1.2, c["M"], clip=True)
    p.ell(cx, cy, rx, ry, c["M"], clip=clip)
    p.ell(cx - 1.5, cy - ry * 0.4, rx * 0.66, ry * 0.46, c["L"], clip=True)
    p.ell(cx - 2.5, cy - ry * 0.6, rx * 0.36, ry * 0.2, c["H"], clip=True)
    for s in (-1, 1):
        ex = cx + s * (rx + 0.4)
        p.ell(ex, cy - 0.8 + drop, 2.3, 3.6, c["K"], clip=clip)
        p.ell(ex + s * 0.4, cy + 2 + drop, 1.6, 3.2, c["K"], clip=clip)
        p.ell(ex + s * 0.2, cy - 1 + drop, 0.9, 2, c["M"], clip=True)


def gp_red(p, pts):
    """What shows of the wool collar: a few strands of red through the coat."""
    for x, y in pts:
        p.px(x, y, GP["Q"] if (x * 2 + y) % 4 == 0 else GP["R"], clip=True)


def gp_far_leg(x0):
    c = GP
    p = gp_layer()
    p.box(x0, 28, x0 + 5, 38, c["K"])
    p.box(x0, 35, x0 + 5, 38, c["t"])
    return p


def gp_hind_leg(side):
    """Black feathered thigh, tan from the hock down."""
    c = GP
    p = gp_layer()
    x0 = 11 if side < 0 else 25
    p.box(x0, 27, x0 + 7, 33, c["M"])
    p.box(x0 + 6, 27, x0 + 7, 33, c["K"])
    p.box(x0 + 1, 33, x0 + 6, 39, c["T"])
    p.box(x0 + 1, 33, x0 + 6, 33, c["M"])
    p.dots([(x0 + 2, 34), (x0 + 5, 34)], c["M"])                       # the coat hangs over the tan
    p.box(x0 + 2, 35, x0 + 3, 38, c["U"])
    p.box(x0 + 6, 34, x0 + 6, 38, c["t"], only=[c["T"]])
    p.box(x0, 37, x0 + 7, 40, c["T"])
    p.box(x0 + 1, 37, x0 + 4, 38, c["U"])
    p.box(x0, 40, x0 + 7, 40, c["t"])
    return p


PLUME = """
.....LLLLLL.....
...LLHHHLLLLM...
..LHHHLLLLLLMM..
.LHHLLLLLLKMMMM.
.LHLLLLLLLMKMMM.
LLLLLLLLLLLKMMMM
LLLLLLLLLLLKMMMM
LLLLLMLLLLMKMMMM
LMLLLLMLLLKMMMMK
MLLMLLLMLKMMMMMK
.MLLMLLMKMMMMMK.
.MMLLMMKMMMMMMK.
..KMMMKMMMMMKK..
...KKMMMMKKKK...
.....KKKKKK.....
"""


def gp_plume(x0, y0):
    """The tail: a thick round plume curled over the back, its curl drawn in the hair. 16x15, placed by hand."""
    p = gp_layer()
    for y, row in enumerate(PLUME.strip().split("\n")):
        for x, ch in enumerate(row):
            if ch != ".":
                p.px(x0 + x, y0 + y, GP[ch])
    return p


def gp_haunches(b):
    c = GP
    b.ell(21.5, 27.5, 14.6, 9, c["K"])
    for y in range(31, b.h):                       # the legs show below this
        for x in range(b.w):
            b.im.putpixel((x, y), (0, 0, 0, 0))
    b.ell(15.2, 25.2, 6.6, 6.6, c["M"], clip=True)
    b.ell(26.6, 25.2, 6.4, 6.6, c["M"], clip=True)
    b.box(15, 19, 27, 25, c["M"], clip=True)
    b.ell(12.5, 24, 3, 2.6, c["L"], clip=True)


def gp_walk(f, mane, back, plume):
    c = GP
    p = gp_layer()
    lift = (3, 0) if f == 0 else (0, 3)
    p.add(gp_far_leg(7), 0, -lift[1])
    p.add(gp_far_leg(31), 0, -lift[0])
    gap = gp_layer()
    gap.box(18, 28, 25, 35, c["K"])
    p.add(gap, 0, f)
    p.add(mane, 0, f)
    p.add(gp_hind_leg(-1), 0, -lift[0], edge=c["K"])
    p.add(gp_hind_leg(1), 0, -lift[1], edge=c["K"])
    p.add(back, 0, f, edge=c["K"])
    p.add(plume, 0, f, edge=c["K"])
    return outline(p.im)


# the wool collar at the nape: one thin line hanging under the back of the head, hair falling over it in places
GP_COLLAR = [(13, 14), (14, 15), (15, 16), (16, 16), (17, 17), (18, 17), (20, 17), (21, 17), (22, 17), (23, 17),
             (24, 17), (26, 17), (27, 16), (28, 16), (29, 15), (30, 14)]


def gonpo_a(f):
    m = gp_mane(21.5, 17, 15, 12.5)
    gp_skull(m, 21.5, 9.6, 7.6, 6.2, clip=True)
    gp_red(m, GP_COLLAR)
    b = gp_layer()                                 # the haunches, either side of the tail
    gp_haunches(b)
    return gp_walk(f, m, b, gp_plume(14, 20))


def gonpo_b(f):
    """Head carried lower and clear of the mane, the back in view; the plume falls over the hip (the same
    side as in the front walk, so the left from here) and sways."""
    c = GP
    m = gp_mane(21.5, 17, 14, 8)
    h = gp_layer()
    gp_skull(h, 21.5, 10, 8, 5.8, drop=1.6)
    m.add(h, 0, 0, edge=c["K"])
    gp_red(m, GP_COLLAR)
    b = gp_layer()
    b.ell(21.5, 22.6, 10.5, 3.6, c["M"])             # the back
    gp_haunches(b)
    b.ell(23, 21.2, 7, 1.8, c["L"], clip=True)
    return gp_walk(f, m, b, gp_plume(4 + f, 17))


# ---------------------------------------------------------------------------
# At the ping pong table nobody may be wider than the bat (26 px, see check_table.py), and these two are.
def braxton_table(f):
    """The same walk, drawn in by one pixel each side: a column out of the flat of either haunch."""
    im = braxton_b(f)
    out = im.copy()
    for a, b, step in ((9, 0, -1), (28, im.width - 1, 1)):
        for x in range(a, b, step):
            out.paste(im.crop((x + step, 0, x + step + 1, im.height)), (x, 0))
        out.paste((0, 0, 0, 0), (b, 0, b + 1, im.height))
    return out


def gonpo_table(f):
    """Sitting up, the mane and the plume pulled in close. f 1: a breath, and the plume a pixel over."""
    c = GP
    p = gp_layer()
    p.ell(21.5, 25, 12, 8.2, c["K"])
    p.ell(14.8, 25.5, 4.9, 6, c["M"])
    p.ell(28.2, 25.5, 4.9, 6, c["M"])
    p.ell(13.6, 23.4, 2.4, 2.4, c["L"], clip=True)
    m = gp_layer()
    gp_ball(m, 21.5, 16.5, 10.8, 7, c["M"])
    m.ell(21.5, 20.5, 10.4, 4, c["K"], clip=True, only=[c["M"]])
    for x, y in ((11, 15), (12, 14), (13, 13), (11, 16), (12, 15), (12, 18), (13, 17), (11, 19), (14, 20),
                 (31, 15), (30, 14), (30, 18), (29, 17), (31, 19)):
        m.px(x, y, c["L"], clip=True)
    p.add(m)
    h = gp_layer()
    gp_skull(h, 21.5, 9.4, 6, 5.8, drop=1.6)
    h.dots([(14, 9), (14, 10), (28, 9), (28, 10), (15, 8), (28, 11)], c["L"])
    p.add(h, 0, f, edge=c["K"])
    gp_red(p, [(x, y + 1 + f) for x, y in GP_COLLAR])
    for x0 in (11, 27):                              # a tan foot either side
        p.box(x0, 31, x0 + 5, 33, c["T"])
        p.box(x0, 31, x0 + 3, 31, c["U"])
        p.box(x0, 33, x0 + 5, 33, c["t"])
    t = gp_layer()
    rows = [r for i, r in enumerate(PLUME.strip().split("\n")) if i not in (4, 7, 10)]
    for y, row in enumerate(rows):                   # the plume, three rows and two columns smaller
        for x, ch in enumerate(q for i, q in enumerate(row) if i not in (3, 9)):
            if ch != ".":
                t.px(15 + f + x, 21 + y, c[ch])
    p.add(t, edge=c["K"])
    out = gp_layer().im
    out.alpha_composite(outline(p.im), (0, 7))       # down to the ground the walk stands on
    return out


DOGS = {"braxton": (braxton_a, braxton_b), "gonpo": (gonpo_a, gonpo_b)}
TABLE = {"braxton": braxton_table, "gonpo": gonpo_table}
