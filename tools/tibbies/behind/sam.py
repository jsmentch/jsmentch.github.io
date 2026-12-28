"""Sam seen from behind, walking away: the drawings only (art_friends.py and art_cat.py put them on the sheets).
Two were drawn of each, A and B; which one is used is in PICK (__init__.py)."""
from PIL import Image

OUT = "#2b1d2a"
c = {"H": "#f9d490", "L": "#efb258", "M": "#d28838", "D": "#a95e2a", "K": "#783f28", "k": "#4e2c22",
     "W": "#fffaf0", "S": "#e6dacb", "s": "#bbaa9e"}
W, H = 28, 30


def rgba(h):
    return tuple(int(h[i:i + 2], 16) for i in (1, 3, 5)) + (255,)


class Paint:
    """The game's own little painter, copied: hard pixels only."""
    def __init__(self):
        self.im = Image.new("RGBA", (W, H), (0, 0, 0, 0))

    def px(self, x, y, k, only=None):
        if 0 <= x < W and 0 <= y < H:
            if only and self.im.getpixel((x, y)) not in [rgba(c[o]) for o in only]:
                return
            self.im.putpixel((x, y), rgba(c[k]))

    def box(self, x0, y0, x1, y1, k, only=None):
        for y in range(y0, y1 + 1):
            for x in range(x0, x1 + 1):
                self.px(x, y, k, only)

    def rows(self, x, y, text):
        """a patch of pixels as text; '.' leaves what is there"""
        for j, row in enumerate(text.split()):
            for i, ch in enumerate(row):
                if ch != ".":
                    self.px(x + i, y + j, ch)

    def done(self):
        src, out = self.im.load(), self.im.copy()
        for y in range(H):
            for x in range(W):
                if src[x, y][3] == 0 and any(
                        0 <= x + a < W and 0 <= y + b < H and src[x + a, y + b][3]
                        for a, b in ((1, 0), (-1, 0), (0, 1), (0, -1))):
                    out.putpixel((x, y), rgba(OUT))
        return out


def over(out, q, root):
    """Lay the tail over the frame with its own outline, but none round the root (x, y): it grows out of the back."""
    t = q.done()
    for y in range(H):
        for x in range(W):
            if t.getpixel((x, y)) == rgba(OUT) and y <= root[1] and abs(x - root[0]) < 4:
                t.putpixel((x, y), (0, 0, 0, 0))
    out.alpha_composite(t)
    return out


def plume(pts, white):
    """The tail strung from beads (x, y, r), root first; the last `white` beads are the white tip."""
    q = Paint()
    m, tip = set(), set()
    for i, (cx, cy, r) in enumerate(pts):
        for y in range(H):
            for x in range(W):
                if (x - cx) ** 2 + (y - cy) ** 2 <= r * r:
                    m.add((x, y))
                    (tip.add if i >= len(pts) - white else tip.discard)((x, y))
    for x, y in m:
        low = (x, y + 1) not in m
        lit = (x - 1, y) not in m or (x, y - 1) not in m
        q.px(x, y, ("S" if low else "W") if (x, y) in tip else "D" if low or (x + 1, y) not in m else "L" if lit else "M")
    return q


def hind_legs(p, f):
    """slender, white below the hock; the foot a pixel wider, on the outside. The near feet lift in turn."""
    for x0, foot, up in ((7, -1, 2 * f), (18, 1, 2 - 2 * f)):
        b, l, r = 28 - up, min(x0, x0 + foot), max(x0 + 2, x0 + 2 + foot)
        p.box(x0, 21, x0 + 2, b, "W")
        p.box(x0 + 2, 21, x0 + 2, b, "S")
        p.box(l, b - 1, r, b, "W")
        p.box(l + 1, b, r, b, "S")
        p.px(r, b - 1, "S")


def body(p, by):
    """the dark of the back, and the feathered breeches either side; light from the upper left"""
    p.rows(4, 14 + by, """
        .MMDDKKKKKKKKKKDDMD.
        .MMDDKKKKKKKKKKDDMD.
        .MMMDKKKKKKKKKKDMMD.
        .MLLMDKKKKKKKKDMMMD.
        .MLLMDKKKKKKKKDMLMD.
        .LLLMDDKKKKKKDDMLMD.
        .LLMMMDKKKKKKDMMLMD.
        .MLMMMDDKKKKDDMMMDD.
        .MMMMDDDDDDDDDDMMDD.
        .MMMDDD......DDMMDD.
        ..DDDD........DDDD..""")


def ears(p, cy):
    for s in (-1, 1):
        for d, dy, k in ((2, -4, "D"), (3, -4, "D"), (4, -4, "D"), (5, -4, "K"),
                         (3, -5, "M"), (4, -5, "D"), (5, -5, "K"),
                         (3, -6, "D"), (4, -6, "D"), (5, -6, "K"),
                         (4, -7, "k"), (5, -7, "k"), (6, -6, "k")):
            p.px(int(13.5 + s * (d + 0.5)), cy + dy, k)


def head(p, cy):
    """The front head turned round: the same ears, skull and cheeks, no muzzle; the nape runs down into the ruff."""
    ears(p, cy)
    p.rows(8, cy - 4, """
        ...DDDDDD...
        .DDDDDDDDDD.
        .MLLLMMMMMD.
        .MLLLLMMMDD.
        MMLLLMMMMDDD
        .MMMMMMMMDD.
        .DMMMMMMDDD.
        ..DDMMMMDD..
        ...DDMDDD...
        ....D.D.D...""")


RUFF = """
        .WWWWWWWWWWWWWWWWWW.
        WWWWWWWWWWWWWWWWWWSS
        WWWSWWWWWWWWWWWSWWSS
        SWWWSWWWWWWWWWSWWWS.
        .SSWWWSWWWWWWSWWSS..
        ...SSSSWSWWSWSSSS...
        ........SSSS........"""


def option_a(f):
    """Faithful: the front walk turned round, the plume hanging quietly down the middle."""
    p = Paint()
    hind_legs(p, f)
    body(p, f)
    p.rows(4, 11 + f, RUFF)
    head(p, 8 + f)
    q = Paint()
    q.rows(10, 17 + f, """
        ........
        ...MD...
        ..LMMD..
        ..LMMD..
        .LLMMMD.
        .LMMMMD.
        .LWMWMD.
        .WWWWWS.
        ..WWWS..
        ...SS...""")
    return over(p.done(), q, (13.5, 19 + f))


def option_b(f):
    """At his ease: the head carried lower, sunk in the ruff, the plume swept aside so the whole dark back shows."""
    p = Paint()
    hind_legs(p, f)
    body(p, f)
    head(p, 10 + f)
    p.rows(4, 11 + f, """
        .WWWW..........WWWW.
        WWWWWWW......WWWWWSS
        SWWSWWWWWWWWWWWSWWSS
        .SSWWWSWWWWWWSWWSS..
        ...SSSSWSWWSWSSS....
        ........S..S........""")
    pts = [(13.5, 18.4, 1.3), (12.7, 19.7, 1.7), (10.8, 20.8, 2), (8.5, 21.4, 2.1), (6.3, 21.2, 2.1), (4.4, 20, 1.9),
           (3.3, 18.4, 1.5)]
    return over(p.done(), plume([(x, y + f, r) for x, y, r in pts], 2), (14.5, 19 + f))
