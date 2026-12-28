"""Little Lions: the `ui` sheet (panels, buttons, icons, touch controls, logo).

Run:  python3 tools/tibbies/art_ui.py
Writes assets/tibbies/img/ui.png + ui.json and previews under the scratchpad.
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from px import *  # noqa: E402,F401

sh = Sheet("ui")
PV = PREVIEW_DIR

# local colours that have no ramp in px.C: a deep plum for overlay panels
PLUM0 = "#24161f"
PLUM1 = "#3a2438"
PLUM2 = "#5c3a58"
PLUM3 = "#8a5c82"
PARCH = C["sa3"]       # parchment
PARCH_SH = C["sa2"]    # parchment in shade
INK = C["outline"]


# ---------------------------------------------------------------------------
# small helpers
# ---------------------------------------------------------------------------
CUTS = {0: [], 1: [1], 2: [2, 1], 3: [3, 1, 1], 4: [4, 2, 1, 1], 5: [5, 3, 2, 1, 1]}


def rr(im, x0, y0, x1, y1, color, r=1):
    """Filled rectangle with pixel-rounded corners."""
    cuts = CUTS[r]
    for y in range(y0, y1 + 1):
        i = min(y - y0, y1 - y)
        c = cuts[i] if i < len(cuts) else 0
        for x in range(x0 + c, x1 - c + 1):
            put(im, x, y, color)


def clear(im, x0, y0, x1, y1):
    for y in range(y0, y1 + 1):
        for x in range(x0, x1 + 1):
            if 0 <= x < im.width and 0 <= y < im.height:
                im.putpixel((x, y), (0, 0, 0, 0))


def nine(im, w, h, c, cy=None):
    """Stretch a 9-slice: corners fixed, edges and centre tiled."""
    cy = c if cy is None else cy
    W, H = im.size
    out = blank(w, h)

    def src(i, n, N, k):
        if i < k:
            return i
        if i >= n - k:
            return N - (n - i)
        span = N - 2 * k
        return k + (i - k) % span if span > 0 else k

    for y in range(h):
        sy = src(y, h, H, cy)
        for x in range(w):
            out.putpixel((x, y), im.getpixel((src(x, w, W, c), sy)))
    return out


def R(x0, y0, x1, y1):
    return {(x, y) for x in range(x0, x1 + 1) for y in range(y0, y1 + 1)}


def mv(S, dx, dy):
    return {(x + dx, y + dy) for x, y in S}


def dil4(S):
    return S | mv(S, 1, 0) | mv(S, -1, 0) | mv(S, 0, 1) | mv(S, 0, -1)


def ero4(S):
    return {(x, y) for x, y in S
            if (x + 1, y) in S and (x - 1, y) in S and (x, y + 1) in S and (x, y - 1) in S}


def from_grid(text, ch="x"):
    rows = [r.strip() for r in text.strip("\n").split("\n") if r.strip()]
    return {(x, y) for y, row in enumerate(rows) for x, c in enumerate(row) if c in ch}


def bbox(S):
    xs = [p[0] for p in S]
    ys = [p[1] for p in S]
    return min(xs), min(ys), max(xs), max(ys)


def paint(im, S, color):
    for x, y in S:
        put(im, x, y, color)


def round_corners(S, r=2):
    """Cut the convex corners of a blocky mask (only where both edges run
    straight, so diagonals are left alone)."""
    cut = {1: [(0, 0)], 2: [(0, 0), (1, 0), (0, 1)],
           3: [(0, 0), (1, 0), (2, 0), (0, 1), (0, 2)],
           4: [(0, 0), (1, 0), (2, 0), (3, 0), (0, 1), (1, 1), (0, 2), (0, 3)]}[r]
    L = r + 1
    kill = set()
    for (x, y) in S:
        for sx in (1, -1):
            for sy in (1, -1):
                if (x - sx, y) in S or (x, y - sy) in S:
                    continue
                ok = True
                for k in range(1, L + 1):
                    if (x + sx * k, y) not in S or (x + sx * k, y - sy) in S:
                        ok = False
                    if (x, y + sy * k) not in S or (x - sx, y + sy * k) in S:
                        ok = False
                if ok:
                    for cx, cy in cut:
                        kill.add((x + sx * cx, y + sy * cy))
    return S - kill


def fill_concave(S):
    """Soften inner corners by one pixel."""
    add = set()
    x0, y0, x1, y1 = bbox(S)
    for y in range(y0, y1 + 1):
        for x in range(x0, x1 + 1):
            if (x, y) in S:
                continue
            for sx in (1, -1):
                for sy in (1, -1):
                    if (x + sx, y) in S and (x, y + sy) in S and (x + sx, y + sy) in S \
                            and (x - sx, y) not in S and (x, y - sy) not in S:
                        add.add((x, y))
    return S | add


# ---------------------------------------------------------------------------
# 9-slice frames
# ---------------------------------------------------------------------------
def make_panel():
    im = blank(24, 24)
    rr(im, 0, 0, 23, 23, INK, 2)
    rr(im, 1, 1, 22, 22, C["wd2"], 1)
    rect(im, 2, 1, 21, 1, C["wd3"])            # lit top edge
    rect(im, 1, 2, 1, 21, C["wd3"])            # lit left edge
    rect(im, 2, 22, 21, 22, C["wd1"])          # shaded bottom
    rect(im, 22, 2, 22, 21, C["wd1"])          # shaded right
    rect(im, 3, 3, 20, 20, C["wd1"])           # inner groove of the frame
    rect(im, 4, 4, 19, 19, C["wd0"])           # dark line where frame meets paper
    rect(im, 5, 5, 18, 18, PARCH)
    rect(im, 5, 5, 18, 5, PARCH_SH)            # frame's shadow on the paper
    rect(im, 5, 5, 5, 18, PARCH_SH)
    rect(im, 6, 18, 18, 18, C["cream"])        # light catching the lower edge
    rect(im, 18, 6, 18, 18, C["cream"])
    for x, y in ((5, 5), (18, 5), (5, 18), (18, 18)):
        put(im, x, y, C["wd0"])
    # brass corner studs
    for cx, cy in ((2, 2), (20, 2), (2, 20), (20, 20)):
        put(im, cx, cy, C["y3"])
        put(im, cx + 1, cy, C["y2"])
        put(im, cx, cy + 1, C["y2"])
        put(im, cx + 1, cy + 1, C["y0"])
    return im


def make_panel_dark():
    im = blank(24, 24)
    rr(im, 0, 0, 23, 23, C["shadow"], 2)
    rr(im, 1, 1, 22, 22, PLUM2, 1)
    rect(im, 2, 1, 21, 1, PLUM3)
    rect(im, 1, 2, 1, 21, PLUM3)
    rect(im, 3, 3, 20, 20, C["shadow"])
    rect(im, 4, 4, 19, 19, PLUM1)
    rect(im, 4, 4, 19, 4, PLUM0)
    rect(im, 4, 4, 4, 19, PLUM0)
    for x, y in ((4, 4), (19, 4), (4, 19), (19, 19)):
        put(im, x, y, C["shadow"])
    # small gold corner pips
    for cx, cy in ((2, 2), (21, 2), (2, 21), (21, 21)):
        put(im, cx, cy, C["y2"])
    return im


def make_panel_light():
    im = blank(24, 24)
    rr(im, 0, 0, 23, 23, C["d1"], 3)
    rr(im, 1, 1, 22, 22, C["pl1"], 2)          # paper edge seen from below
    rr(im, 1, 1, 22, 20, C["cream"], 2)
    rect(im, 3, 1, 20, 1, C["white"])
    return im


def make_button(down=False):
    im = blank(24, 24)
    if not down:
        rr(im, 0, 0, 23, 23, C["wd0"], 3)
        rr(im, 1, 1, 22, 22, C["d1"], 2)          # lip
        rr(im, 1, 1, 22, 18, C["d4"], 2)          # face
        rect(im, 3, 1, 20, 1, C["sa3"])           # top highlight
        rect(im, 1, 3, 1, 16, C["sa2"])
        put(im, 2, 2, C["sa3"])
        rect(im, 3, 18, 20, 18, C["d3"])          # face bottom edge
        rect(im, 1, 19, 22, 20, C["d2"])
    else:
        rr(im, 0, 3, 23, 23, C["wd0"], 3)
        rr(im, 1, 4, 22, 22, C["d3"], 2)
        rect(im, 3, 4, 20, 4, C["d1"])            # pressed-in shadow at the top
        rect(im, 2, 5, 21, 5, C["d2"])
        rect(im, 1, 6, 1, 20, C["d2"])
        rect(im, 3, 22, 20, 22, C["d4"])
    return im


def make_selector():
    """Gold highlight frame: a 2px bar with chunkier corner brackets."""
    im = blank(24, 24)
    G = R(1, 1, 22, 22) - R(3, 3, 20, 20)
    for sx in (0, 1):
        for sy in (0, 1):
            hx = R(1, 1, 6, 3) | R(1, 1, 3, 6)
            if sx:
                hx = {(23 - x, y) for x, y in hx}
            if sy:
                hx = {(x, 23 - y) for x, y in hx}
            G |= hx
    G -= {(1, 1), (22, 1), (1, 22), (22, 22)}
    ink = set()
    for (x, y) in G:
        for dx in (-1, 0, 1):
            for dy in (-1, 0, 1):
                p = (x + dx, y + dy)
                if p not in G and 0 <= p[0] < 24 and 0 <= p[1] < 24:
                    ink.add(p)
    ink -= {(0, 0), (23, 0), (0, 23), (23, 23)}
    paint(im, ink, INK)
    for (x, y) in G:
        up_lf = (x, y - 1) not in G or (x - 1, y) not in G
        dn_rt = (x, y + 1) not in G or (x + 1, y) not in G
        if up_lf and not dn_rt:
            c = C["y4"]
        elif dn_rt and not up_lf:
            c = C["y2"]
        elif up_lf and dn_rt:
            c = C["y3"]
        else:
            c = C["y3"]
        put(im, x, y, c)
    return im


def make_slot(sel=False):
    im = blank(20, 20)
    if not sel:
        rr(im, 0, 0, 19, 19, C["d1"], 1)
        rect(im, 1, 1, 18, 18, C["sa1"])
        rect(im, 1, 1, 18, 1, C["sa0"])       # inset shadow, top and left
        rect(im, 1, 1, 1, 18, C["sa0"])
        rect(im, 2, 18, 18, 18, C["sa2"])     # light on the lower lip
        rect(im, 18, 2, 18, 18, C["sa2"])
    else:
        rr(im, 0, 0, 19, 19, INK, 1)
        rect(im, 1, 1, 18, 18, C["y2"])
        rect(im, 1, 1, 18, 1, C["y4"])
        rect(im, 1, 1, 1, 18, C["y4"])
        rect(im, 2, 18, 18, 18, C["y1"])
        rect(im, 18, 2, 18, 18, C["y1"])
        rect(im, 2, 2, 17, 17, C["y0"])
        rect(im, 3, 3, 16, 16, C["sa3"])
        rect(im, 3, 3, 16, 3, C["sa2"])
        rect(im, 3, 3, 3, 16, C["sa2"])
    return im


sh.add_img("panel", make_panel())
sh.add_img("panel_dark", make_panel_dark())
sh.add_img("panel_light", make_panel_light())
sh.add_img("button", make_button(False))
sh.add_img("button_down", make_button(True))
sh.add_img("selector", make_selector())
sh.add_img("slot", make_slot(False))
sh.add_img("slot_sel", make_slot(True))

# ---------------------------------------------------------------------------
# 8x8 icons
# ---------------------------------------------------------------------------
IP = {
    "o": INK, "w": C["cream"], "W": C["white"],
    "r": C["r3"], "R": C["r4"], "d": C["r2"], "q": C["outline_soft"], "Q": "#6e4a56",
    "y": C["y2"], "Y": C["y3"], "L": C["y4"], "g": C["y1"], "G": C["y0"], "a": C["o1"],
    "b": C["d3"], "B": C["d4"], "n": C["d2"], "N": C["wd1"],
    "s": C["s3"], "S": C["s4"], "t": C["s1"],
    "e": C["g2"], "E": C["g3"], "f": C["g0"],
    "m": C["sn2"], "M": C["sn3"], "u": C["b1"], "U": C["b0"],
    "k": C["wd0"],
}

sh.add("i_biscuit", """
........
.kk..kk.
kLBkkLBk
kBBBBBBk
kBBnBBbk
kbbkkbbk
.kk..kk.
........
""", dict(IP, B=C["o3"], L=C["sa3"], b=C["d3"], n=C["d2"]), 8, 8)

sh.add("i_heart", """
.oo..oo.
oRRooRro
oRWrrrro
orrrrrdo
.orrrdo.
..ordo..
...oo...
........
""", IP, 8, 8)

sh.add("i_heart_empty", """
.oo..oo.
oQQooQQo
oQQQQQqo
oQQQQqqo
.oQQqqo.
..oqqo..
...oo...
........
""", IP, 8, 8)

sh.add("i_sun", """
...aa...
.a....a.
..gYYg..
a.YLLY.a
a.YLYY.a
..gYYg..
.a....a.
...aa...
""", IP, 8, 8)

sh.add("i_moon", """
..UUU...
.UMmU...
UMmU....
UMmU....
UMmmU.U.
UMMmmUmU
.UMMMmU.
..UUUU..
""", IP, 8, 8)

MONO = {}   # single-ink icons also get a cream "_light" twin for dark panels
MONO["i_paw"] = """
.kk..kk.
.kk..kk.
k......k
k.kkkk.k
..kkkk..
.kkkkkk.
.kkkkkk.
..kkkk..
"""

sh.add("i_star", """
...GG...
..GLYG..
GGGLYGGG
GLYYYYyG
.GYYYyG.
.GYYyyG.
GYyGGyyG
GGG..GGG
""", IP, 8, 8)

# a small blue ribbon: the brave sticker, at the size of the other marks (a rosette and its two tails)
sh.add("i_ribbon", """
..oooo..
.oBBBBo.
oBBWBbBo
oBBBBbBo
.obbbbo.
.oBoobo.
.oBo.obo
..o...o.
""", dict(IP, o=INK, B="#4f8fe0", b="#2f5fb0", W="#cfe4ff"), 8, 8)

sh.add("i_lock", """
..tttt..
.tSttst.
.ts..st.
GGGGGGGG
GLYYYYyG
GYYkkyyG
GYyykyyG
GGGGGGGG
""", IP, 8, 8)

sh.add("i_check", """
......ff
.....fEf
ff..fEef
fEffEef.
feEEef..
.feef...
..ff....
........
""", IP, 8, 8)

arrow_d = grid("""
oooooooo
oLYYYYyo
.oYYYyo.
.oYYyyo.
..oYyo..
..oyyo..
...oo...
........
""", IP, 8, 8)
arrow_r = arrow_d.transpose(Image.TRANSPOSE)
sh.add_img("i_arrow_r", arrow_r)
sh.add_img("i_arrow_l", flip_h(arrow_r))
sh.add_img("i_arrow_d", arrow_d)
sh.add_img("i_arrow_u", grid("""
........
...oo...
..oLyo..
..oYyo..
.oYYyyo.
.oYYYyo.
oYYYYyyo
oooooooo
""", IP, 8, 8))

MONO["i_sound_on"] = """
...k....
..kk..k.
kkkk.k.k
kkkk.k.k
kkkk.k.k
kkkk.k.k
..kk..k.
...k....
"""

MONO["i_sound_off"] = """
...k....
..kk....
kkkk.r.r
kkkk..r.
kkkk..r.
kkkk.r.r
..kk....
...k....
"""

MONO["i_note"] = """
...kkkkk
...kkkkk
...k...k
...k...k
...k...k
.kkk.kkk
kkkkkkkk
.kk..kk.
"""

for _n, _g in MONO.items():
    sh.add(_n, _g, IP, 8, 8)
for _n in ("i_paw", "i_sound_on", "i_sound_off", "i_note"):
    sh.add(_n + "_light", MONO[_n], dict(IP, k=C["cream"], r=C["r4"]), 8, 8)

# ---------------------------------------------------------------------------
# cursor + "more" arrow
# ---------------------------------------------------------------------------
# a paw print turned on its side so the toes point right, at the thing selected
# (menu-hand style). Anchor = the tip of the toes.
sh.add_img("cursor", outline(grid("""
............
......WW....
.....WWW....
..WWW.W..WW.
.WWWWW..WWW.
.WWppW..WW..
.WWqpW..WW..
.WWWWW..WWW.
..WWW.W..WW.
.....WWW....
......WW....
............
""", {"W": C["cream"], "p": C["k2"], "q": C["k1"]}, 12, 12)), anchor=(11, 5))

more = grid("""
oooooooo
oLYYYYyo
.oYYYyo.
.oYYyyo.
..oYyo..
..oyyo..
...oo...
........
""", IP, 8, 8)
sh.add_img("more_0", more)
sh.add_img("more_1", shift(more, 0, 1))

# ---------------------------------------------------------------------------
# bars
# ---------------------------------------------------------------------------
bar = blank(32, 6)
rect(bar, 1, 0, 30, 5, INK)
rect(bar, 0, 1, 31, 4, INK)
rect(bar, 1, 1, 30, 4, "#4a3038")
rect(bar, 1, 1, 30, 1, C["shadow"])
sh.add_img("bar_frame", bar)


def fill_col(cols):
    im = blank(1, 4)
    for i, c in enumerate(cols):
        put(im, 0, i, c)
    return im


sh.add_img("bar_fill", fill_col([C["y4"], C["y3"], C["y2"], C["y1"]]))
sh.add_img("bar_fill_red", fill_col([C["r4"], C["r3"], C["r3"], C["r2"]]))
sh.add_img("bar_fill_blue", fill_col([C["w4"], C["w3"], C["w2"], C["w1"]]))
sh.add_img("bar_fill_green", fill_col([C["g4"], C["g3"], C["g2"], C["g1"]]))

# ---------------------------------------------------------------------------
# touch buttons (28x28, round, chunky)
# ---------------------------------------------------------------------------
def ellipse(w, h, ox=0, oy=0):
    S = set()
    for y in range(int(h) + 1):
        for x in range(int(w) + 1):
            if ((x + 0.5 - w / 2.0) / (w / 2.0)) ** 2 + ((y + 0.5 - h / 2.0) / (h / 2.0)) ** 2 <= 1.0:
                S.add((x + ox, y + oy))
    return S


BTN_COL = {
    # face, face light, face shade, lip, lip dark
    "gold": (C["y2"], C["y3"], C["y1"], C["y1"], C["y0"]),
    "red": (C["r3"], C["r4"], C["r2"], C["r2"], C["r1"]),
    "blue": (C["b2"], C["b3"], C["b1"], C["b1"], C["b0"]),
    "green": (C["g2"], C["g3"], C["g1"], C["g1"], C["g0"]),
    "purple": (C["v2"], C["v3"], C["v1"], C["v1"], C["v0"]),
    "tan": (C["d4"], C["sa3"], C["d3"], C["d2"], C["d1"]),
}


def disc_button(col, icon, down=False):
    face, light, shade, lip, lipd = BTN_COL[col]
    im = blank(28, 28)
    E = ellipse(28, 25)
    if not down:
        top = E
        body = E | mv(E, 0, 1) | mv(E, 0, 2) | mv(E, 0, 3)
        oy = 0
    else:
        top = mv(E, 0, 2)
        body = top | mv(E, 0, 3)
        oy = 2
    inner = ero4(body)
    paint(im, body, INK)
    paint(im, inner, lip)
    F = ero4(top)
    for (x, y) in inner - F:                      # lip: darker along the very bottom
        if (x, y + 1) not in inner:
            put(im, x, y, lipd)
    F2 = ero4(F)
    F3 = ero4(F2)
    if down:
        paint(im, F, shade)
        for (x, y) in F - F2:                     # pressed in: shadow under the upper rim
            if x + y < 30 + oy:
                put(im, x, y, lip if col != "tan" else C["d2"])
    else:
        paint(im, F, face)
        for (x, y) in F - F2:                     # rim light upper-left, shade lower-right
            if x + y < 24:
                put(im, x, y, light)
            elif x + y > 31:
                put(im, x, y, shade)
        for (x, y) in F2 - F3:                    # a short second arc: glossy candy shine
            if x + y < 13 and x > 3 and y > 2:
                put(im, x, y, light)
    if icon is not None:
        ix = (28 - icon.width) // 2
        iy = (25 - icon.height) // 2 + oy
        im.alpha_composite(icon, (ix, iy))
    return im


KP = {"x": C["cream"], "s": C["pl1"], "o": INK, "k": INK, "w": C["white"], "p": C["k2"],
      "r": C["k1"], "n": "#3e3032", "g": C["s2"], "E": C["d2"], "F": C["d1"], "a": C["cream"]}


def icon(text, w, h, extra=None):
    """Cream icon with an ink outline. `extra` chars are drawn after outlining
    (so they are not outlined themselves)."""
    rows = [r.strip() for r in text.strip("\n").split("\n") if r.strip()]
    base = "\n".join("".join("." if (extra and c in extra) else c for c in r) for r in rows)
    im = outline(grid(base, KP, w, h))
    if extra:
        over = "\n".join("".join(c if c in extra else "." for c in r) for r in rows)
        ov = grid(over, KP, w, h)
        im.alpha_composite(ov)
    return im


icon_paw = icon("""
................
.....xx..xx.....
....xxx..xxx....
....xss..xss....
.xx..s....s..xx.
.xxx........xxx.
.xss..xxxx..xss.
..s..xxxxxx..s..
....xxxxxxxx....
...xxxxxxxxxx...
...xxxxxxxxxx...
...xsss..sssx...
....ss....ss....
................
""", 16, 14)

icon_menu = icon("""
................
.xxxxxxxxxxxxxx.
.ssssssssssssss.
................
................
................
.xxxxxxxxxxxxxx.
.ssssssssssssss.
................
................
................
.xxxxxxxxxxxxxx.
.ssssssssssssss.
................
""", 16, 14)

icon_nose = icon("""
................
....xxxxxxxx....
..xxxnnnnnnxxx..
.xxxnngnnnnnxxx.
.xxxnnnnnnnnxxx.
.xxxxnnnnnnxxxx.
.xxxxxxnnxxxxxx.
.xxxxxxkkxxxxxx.
.xskxxxkkxxxksx.
..sskkksskkkss..
...ssssssssss...
................
""", 16, 12)

icon_bark = icon("""
..................
...xxxxxx.........
..xxxxxxxx.....a..
.EExxxxxxxx...a...
.EEExxkxxxxn.a....
.EEExxxxxxxx......
.EEExxxxxx....aaa.
.EFExxxxrr........
.FFxxxxxxxx..a....
..F.sssssss...a...
...............a..
..................
""", 18, 12, extra="a")

icon_sit = icon("""
..................
.....xxxxx........
...xxxxxxxEE......
..xxxxxxxEEEE..xx.
..xxkxxxxEEEE.xxxx
nnxxkxxxxEEEE.xxxx
.xxxxxxxxEEEE..xxx
..xxxxxxxxEFE..xxx
...xxxxxxxxFxxxxx.
..xxxxxxxxxxxxxxx.
...xxxxxxxxxxxxxx.
..xxxxxxxxxxxxxxx.
...xxxx.xxxxxxxx..
...xxxx.xxxxxxxs..
..xssss.ssssssss..
..................
""", 18, 16)

for name, col, ic in (("btn_a", "gold", icon_paw), ("btn_bark", "red", icon_bark),
                      ("btn_sniff", "blue", icon_nose), ("btn_sit", "purple", icon_sit),
                      ("btn_menu", "tan", icon_menu)):
    sh.add_img(name, disc_button(col, ic, False))
    sh.add_img(name + "_down", disc_button(col, ic, True))

# ---------------------------------------------------------------------------
# d-pad 48x48
# ---------------------------------------------------------------------------
def make_dpad():
    im = blank(48, 48)
    plus = R(16, 0, 31, 43) | R(0, 14, 47, 29)
    plus = fill_concave(fill_concave(round_corners(plus, 3)))
    body = plus | mv(plus, 0, 1) | mv(plus, 0, 2) | mv(plus, 0, 3) | mv(plus, 0, 4)
    inner = ero4(body)
    F = ero4(plus)
    paint(im, body, INK)
    paint(im, inner, C["d2"])
    for (x, y) in inner - F:
        if (x, y + 1) not in inner:
            put(im, x, y, C["d1"])
    paint(im, F, C["d4"])
    F2 = ero4(F)
    for (x, y) in F - F2:
        if (x, y - 1) not in F or (x - 1, y) not in F:
            put(im, x, y, C["sa3"])
        else:
            put(im, x, y, C["d3"])
    # centre dimple
    for (x, y) in mv(ellipse(8, 8), 20, 18):
        put(im, x, y, C["d3"])
    for (x, y) in mv(ellipse(8, 8), 20, 18):
        if (x - 20 + y - 18) < 5:
            put(im, x, y, C["d2"])
    for (x, y) in mv(ellipse(6, 6), 21, 19):
        put(im, x, y, C["d3"])
    # arrows
    tri_u = from_grid("""
    ...xx...
    ..xxxx..
    .xxxxxx.
    xxxxxxxx
    """)
    def arrow(S, ox, oy):
        for (x, y) in S:
            put(im, ox + x, oy + y, C["wd1"])
        for (x, y) in S:
            if (x, y + 1) not in S:
                put(im, ox + x, oy + y + 1, C["sa3"])
    arrow(tri_u, 20, 5)
    arrow({(x, 3 - y) for x, y in tri_u}, 20, 34)
    arrow({(y, x) for x, y in tri_u}, 5, 18)
    arrow({(3 - y, x) for x, y in tri_u}, 39, 18)
    return im


sh.add_img("dpad", make_dpad())

# ---------------------------------------------------------------------------
# vignette 64x64 (top-left corner; the game mirrors it into the other corners)
# ---------------------------------------------------------------------------
def make_vignette():
    bayer = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]]
    im = blank(64, 64)
    for y in range(64):
        for x in range(64):
            r = math.hypot(x + 0.5, y + 0.5) / 64.0      # 0 at the corner, 1 at the far edges
            d = max(0.0, 1.0 - r) ** 1.4 * 0.98
            if d > (bayer[y % 4][x % 4] + 0.5) / 16.0:
                put(im, x, y, C["shadow"])
    return im


sh.add_img("vignette", make_vignette(), anchor=(0, 0))

# ---------------------------------------------------------------------------
# extras (not in the brief, handy for the game)
# ---------------------------------------------------------------------------
# blank touch button, for actions that get their own icon or letter later
sh.add_img("btn_blank", disc_button("tan", None, False))
sh.add_img("btn_blank_down", disc_button("tan", None, True))


def make_ribbon():
    """Maroon title ribbon with gold trim and swallow-tail ends.
    3-slice: 12px ends, the middle 24px tile sideways."""
    w, h = 48, 16
    B = set()
    for y in range(1, h - 1):
        d = min(y - 1, h - 2 - y)
        a = min(d, 5)
        B |= R(a, y, w - 1 - a, y)
    im = blank(w, h)
    edge = B - ero4(B)
    for (x, y) in B:
        if y == 1:
            c = C["y3"]
        elif y == h - 2:
            c = C["y1"]
        elif y == 2:
            c = C["r3"]
        elif y == h - 3:
            c = C["r1"]
        else:
            c = C["r2"]
        put(im, x, y, c)
    for (x, y) in edge:                      # gold piping runs down the cut ends too
        if 1 < y < h - 2 and (x < 12 or x > w - 13):
            put(im, x, y, C["y2"])
    out = blank(w, h)
    paint(out, {p for p in dil4(B) if p not in B and 0 <= p[0] < w and 0 <= p[1] < h}, INK)
    out.alpha_composite(im)
    return out


sh.add_img("ribbon", make_ribbon())

# tail for a panel_light speech bubble: draw it with its top row 3px above the
# bubble's bottom edge (its first rows open the bubble's border). Anchor = top centre.
sh.add("bubble_tail", """
.ccccccc.
.ccccccc.
dccccccpd
.dccccpd.
..dccpd..
...dpd...
....d....
""", {"c": C["cream"], "p": C["pl1"], "d": C["d1"]}, 9, 7, anchor=(4, 0))

# ---------------------------------------------------------------------------
# logo: LITTLE LIONS
# ---------------------------------------------------------------------------
def ccut(rad, i):
    """How many pixels a rounded corner of radius `rad` removes on row i."""
    if rad <= 0 or i >= rad:
        return 0
    dy = rad - i - 0.5
    return max(0, int(math.ceil(rad - math.sqrt(max(0.0, rad * rad - dy * dy)) - 0.25)))


def rrs(x0, y0, x1, y1, tl=0, tr=0, br=0, bl=0):
    """Rounded-rectangle mask with a radius per corner."""
    S = set()
    for y in range(y0, y1 + 1):
        a = max(ccut(tl, y - y0), ccut(bl, y1 - y))
        b = max(ccut(tr, y - y0), ccut(br, y1 - y))
        for x in range(x0 + a, x1 - b + 1):
            S.add((x, y))
    return S


def let_L(w, h, tv, th):
    return fill_concave(round_corners(R(0, 0, tv - 1, h - 1) | R(0, h - th, w - 1, h - 1), LR))


def let_I(w, h, tv, th):
    return round_corners(R(0, 0, w - 1, h - 1), LR)


def let_T(w, h, tv, th):
    a = (w - tv) // 2
    return fill_concave(round_corners(R(0, 0, w - 1, th - 1) | R(a, 0, a + tv - 1, h - 1), LR))


def let_E(w, h, tv, th):
    m = (h - th) // 2
    S = (R(0, 0, tv - 1, h - 1) | R(0, 0, w - 1, th - 1) | R(0, m, w - 3, m + th - 1)
         | R(0, h - th, w - 1, h - 1))
    return fill_concave(round_corners(S, LR))


def let_N(w, h, tv, th):
    S = R(0, 0, tv - 1, h - 1) | R(w - tv, 0, w - 1, h - 1)
    dt = tv + 2
    for y in range(h):
        x0 = int(round((w - dt) * y / float(h - 1)))
        S |= R(x0, y, x0 + dt - 1, y)
    return round_corners(S, LR)


def let_S(w, h, tv, th):
    t = 5
    m0 = (h - t) // 2
    m1 = m0 + t - 1
    big = 7
    S = rrs(0, 0, w - 1, t - 1, big, 2, 2, 0)            # top bar
    S |= rrs(0, 0, tv - 1, m1, big, 0, 0, big)           # upper-left bowl
    S |= rrs(0, m0, w - 1, m1, 0, big, 0, big)           # middle bar
    S |= rrs(w - tv, m0, w - 1, h - 1, 0, big, big, 0)   # lower-right bowl
    S |= rrs(0, h - t, w - 1, h - 1, 2, 0, big, 2)       # bottom bar
    return fill_concave(fill_concave(S))


PAW_BIG = from_grid("""
....xx...xx....
...xxxx.xxxx...
...xxxx.xxxx...
.xx.xx...xx.xx.
xxxx.......xxxx
xxxx..xxx..xxxx
.xx..xxxxx..xx.
....xxxxxxx....
...xxxxxxxxx...
...xxxxxxxxx...
...xxxxxxxxx...
....xxx.xxx....
""")


def let_O(w, h, tv, th):
    S = rrs(0, 0, w - 1, h - 1, 11, 11, 11, 11)
    px0 = (w - 15) // 2
    py0 = (h - 12) // 2
    return S - mv(PAW_BIG, px0, py0)


LETTERS = {"L": let_L, "I": let_I, "T": let_T, "E": let_E, "N": let_N, "S": let_S, "O": let_O}
LR = 2   # corner radius for the blocky letters; make_logo sets it per row

# the little gold lookout: a sitting tibbie in profile, facing the title.
# x gold, k engraved line, e eye/nose (ink), w glint
DOG_GRID = """
..........................
......xxxxx...............
....xxxxxxxxx.............
...xxxxxxxkkkx.....xxxx...
...xxxxxxkdddxx...xxxxxxx.
.xxxxexxxkddddx..xxxxxxxxx
xxxxxexxkdddddx..xxxxxxxxx
xxxxxxxxkdddddxx.xxxx.xxxx
xttkxxxxkdddddxx.xxx..xxxx
.xxxxxxxkddddddx..x...xxxx
...xxxxxkddddddxx....xxxxx
..xxxxxxxkdkdkdxxx..kxxxxx
.xxxxxxxxxkxkxkxxxxxkxxxx.
..xxxxxxxxxxxxxxxxxxxkxxx.
.xxxxxxxxxxxxxxxxxxxxkxx..
..xxxxxxxxxxxxxxxxxxxxk...
.xxxxxxxxxxxxxkxxxxxxx....
..xxxxxxxxxxxkxxxxxxxxxx..
...xxxxxxxxxkxxxxxxxxxxx..
....xxxxxxxxkxxxxxxxxxxx..
....xxxxxx.xkxxxxxxxxxxx..
....xxxxxx.xkxxxxxxxxxxx..
....xxxxxx.xxkkkkkkxxxxx..
....xxxxxx.xxxxxxxxxxxx...
...xxxxxxx.xxxxxxxxxxxx...
..xxxxxxxxxxxxxxxxxxxx....
"""
DOG = from_grid(DOG_GRID, "xkewdt")
DOG_MARKS = {"t": from_grid(DOG_GRID, "t"), "d": from_grid(DOG_GRID, "d"), "k": from_grid(DOG_GRID, "k"), "e": from_grid(DOG_GRID, "e"), "w": from_grid(DOG_GRID, "w")}


def word(text, widths, h, tv, th, gap, offs=None):
    """Build a word mask. Returns (set, [x of each letter])."""
    S = set()
    xs = []
    x = 0
    for i, ch in enumerate(text):
        w = widths[ch]
        m = LETTERS[ch](w, h, tv, th)
        oy = offs[i] if offs else 0
        S |= mv(m, x, oy)
        xs.append(x)
        x += w + gap
    return S, xs


def holes_of(F):
    """Pixels fully enclosed by mask F."""
    x0, y0, x1, y1 = bbox(F)
    x0 -= 1; y0 -= 1; x1 += 1; y1 += 1
    seen = {(x0, y0)}
    stack = [(x0, y0)]
    while stack:
        x, y = stack.pop()
        for nx, ny in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
            if x0 <= nx <= x1 and y0 <= ny <= y1 and (nx, ny) not in F and (nx, ny) not in seen:
                seen.add((nx, ny))
                stack.append((nx, ny))
    return {(x, y) for x in range(x0, x1 + 1) for y in range(y0, y1 + 1)
            if (x, y) not in F and (x, y) not in seen}


def gold_block(im, F, ext, split_y, hi=C["y4"], top=C["y3"], bot=C["y2"], lo=C["y1"],
               side=C["r1"], side_dk=C["r0"], line=INK):
    """Paint mask F as a chunky gold block with a maroon extrusion to the lower right."""
    ex, ey = ext
    E = set()
    steps = max(ex, ey)
    for i in range(1, steps + 1):
        dx = int(round(ex * i / float(steps)))
        dy = int(round(ey * i / float(steps)))
        E |= mv(F, dx, dy)
        E |= mv(F, max(dx - 1, 0), dy)
    E -= F
    holes = holes_of(F)
    E -= holes
    allp = F | E | holes
    paint(im, dil4(allp) - allp, line)
    paint(im, E, side)
    for (x, y) in E:
        if (x, y + 1) not in allp:
            put(im, x, y, side_dk)
    for (x, y) in holes:
        shaded = (x, y - 1) in F or (x - 1, y) in F or (x - 1, y - 1) in F
        put(im, x, y, side_dk if shaded else side)
    for (x, y) in F:
        up = (x, y - 1) in F
        lf = (x - 1, y) in F
        dn = (x, y + 1) in F
        rt = (x + 1, y) in F
        if not dn or not rt:
            c = lo
        elif not up or not lf:
            c = hi
        else:
            c = top if y < split_y else bot
        put(im, x, y, c)


def glint(im, x, y, n=3):
    """A short white shine streak with a dot under it."""
    for i in range(n):
        put(im, x, y + i, C["white"])
    put(im, x, y + n + 1, C["white"])


def sparkle(im, cx, cy, r):
    """Four-point twinkle with an ink edge so it survives on a pale sky."""
    S = {(cx, cy)}
    for i in range(1, r + 1):
        S |= {(cx + i, cy), (cx - i, cy), (cx, cy + i), (cx, cy - i)}
    if r >= 3:
        S |= {(cx + 1, cy + 1), (cx - 1, cy - 1), (cx + 1, cy - 1), (cx - 1, cy + 1)}
    paint(im, dil4(S) - S, INK)
    paint(im, S, C["y4"])
    put(im, cx, cy, C["white"])
    if r >= 3:
        for p in ((cx + 1, cy), (cx - 1, cy), (cx, cy + 1), (cx, cy - 1)):
            put(im, p[0], p[1], C["white"])


def make_logo():
    global LR
    im = blank(176, 64)
    # row 1: LITTLE
    LR = 2
    w1 = {"L": 15, "I": 7, "T": 17, "E": 15}
    S1, xs1 = word("LITTLE", w1, 20, 6, 5, 4)
    x1, y1 = 12, 4
    S1 = mv(S1, x1, y1)
    # row 2: LIONS
    LR = 3
    w2 = {"L": 27, "I": 12, "O": 33, "N": 33, "S": 29}
    S2, xs2 = word("LIONS", w2, 29, 10, 7, 4)
    x2, y2 = 12, 31
    S2 = mv(S2, x2, y2)
    gold_block(im, S1, (2, 2), y1 + 10)
    # the dog sits on the S of LIONS
    dx, dy = 137, 4
    gold_block(im, mv(DOG, dx, dy), (2, 2), dy + 13)
    for (x, y) in mv(DOG_MARKS["d"], dx, dy):       # the ear sits a shade darker
        if im.getpixel((x, y)) == rgba(C["y3"]):
            put(im, x, y, C["y2"])
    paint(im, mv(DOG_MARKS["k"], dx, dy), C["y0"])
    paint(im, mv(DOG_MARKS["e"], dx, dy), INK)
    paint(im, mv(DOG_MARKS["w"], dx, dy), C["white"])
    paint(im, mv(DOG_MARKS["t"], dx, dy), C["k2"])          # the blep
    gold_block(im, S2, (2, 3), y2 + 15)
    for lx in xs2:
        glint(im, x2 + lx + 3, y2 + 4, 4)
    for lx in xs1:
        glint(im, x1 + lx + 2, y1 + 3, 2)
    sparkle(im, 127, 9, 3)
    sparkle(im, 170, 13, 2)
    return im


sh.add_img("logo", make_logo())

# ---------------------------------------------------------------------------
# logo_sub: "a Tibetan spaniel game"
# ---------------------------------------------------------------------------
MINI = {
    "a": ["....", "....", ".xx.", "...x", ".xxx", "x..x", ".xxx"],
    "T": ["xxxxx", "..x..", "..x..", "..x..", "..x..", "..x..", "..x.."],
    "i": ["x", ".", "x", "x", "x", "x", "x"],
    "b": ["x...", "x...", "xxx.", "x..x", "x..x", "x..x", "xxx."],
    "e": ["....", "....", ".xx.", "x..x", "xxxx", "x...", ".xxx"],
    "t": [".x.", ".x.", "xxx", ".x.", ".x.", ".x.", "..x"],
    "n": ["....", "....", "xxx.", "x..x", "x..x", "x..x", "x..x"],
    "s": ["....", "....", ".xxx", "x...", ".xx.", "...x", "xxx."],
    "p": ["....", "....", "xxx.", "x..x", "x..x", "x..x", "xxx.", "x...", "x..."],
    "l": ["x", "x", "x", "x", "x", "x", "x"],
    "g": ["....", "....", ".xxx", "x..x", "x..x", "x..x", ".xxx", "...x", ".xx."],
    "m": [".....", ".....", "xxxx.", "x.x.x", "x.x.x", "x.x.x", "x.x.x"],
    " ": ["...", "...", "...", "...", "...", "...", "..."],
}


def mini_text(s):
    S = set()
    x = 0
    for ch in s:
        g = MINI[ch]
        for y, row in enumerate(g):
            for i, c in enumerate(row):
                if c == "x":
                    S.add((x + i, y))
        x += len(g[0]) + 1
    return S, x - 1


def make_logo_sub():
    im = blank(120, 12)
    S, tw = mini_text("a Tibetan spaniel game")
    ox = (120 - tw) // 2
    S = mv(S, ox, 1)
    sh_ = mv(S, 0, 1) | mv(S, 1, 1) | mv(S, 1, 0)
    paint(im, dil4(S | sh_) - S, C["r0"])
    paint(im, sh_ - S, C["r0"])
    paint(im, S, C["cream"])
    return im


sh.add_img("logo_sub", make_logo_sub())


# ---------------------------------------------------------------------------
# save + previews
# ---------------------------------------------------------------------------
def on_bg(parts, w, h, bg, scale=4, path=None):
    out = blank(w, h, bg)
    for im, x, y in parts:
        out.alpha_composite(im, (x, y))
    out = out.resize((w * scale, h * scale), Image.NEAREST)
    os.makedirs(PV, exist_ok=True)
    out.convert("RGB").save(path)
    return path


def fake_text(w, lines, color, lh=9):
    """Stand-in for body text: rows of little word-blocks."""
    rnd = random.Random(7)
    im = blank(w, lines * lh)
    for i in range(lines):
        x = 0
        while x < w - 12 - (30 if i == lines - 1 else 0):
            n = rnd.randint(2, 7)
            for j in range(n):
                hgt = rnd.choice((4, 4, 4, 6))
                rect(im, x, i * lh + 7 - hgt, x + rnd.choice((1, 2, 2)), i * lh + 6, color)
                x += 4
            x += 3
    return im


def previews():
    g = sh.get
    # 1. nine-slices stretched
    parts = []
    y = 4
    for nm in ("panel", "panel_dark", "panel_light"):
        parts.append((nine(g(nm), 120, 40, 8), 4, y))
        parts.append((nine(g(nm), 200, 60, 8), 130, y))
        parts.append((g(nm), 336, y))
        parts.append((nine(g(nm), 33, 51, 8), 366, y))
        y += 66
    x = 4
    for nm in ("button", "button_down"):
        parts.append((nine(g(nm), 120, 40, 8), x, y))
        parts.append((nine(g(nm), 64, 24, 8), x + 124, y))
        parts.append((nine(g(nm), 40, 24, 8), x + 124, y + 28))
        x += 200
    y += 60
    parts.append((nine(g("selector"), 120, 40, 8), 4, y))
    parts.append((nine(g("selector"), 200, 60, 8), 130, y))
    parts.append((g("selector"), 336, y))
    y += 64
    for i in range(6):
        parts.append((g("slot_sel") if i == 2 else g("slot"), 4 + i * 20, y))
    parts.append((nine(g("slot"), 40, 40, 4), 150, y))
    parts.append((nine(g("slot_sel"), 40, 40, 4), 196, y))
    parts.append((nine(g("slot"), 64, 20, 4), 250, y))
    parts.append((nine(g("bar_frame"), 80, 6, 2, 0), 4, y + 46))
    parts.append((nine(g("bar_frame"), 32, 6, 2, 0), 100, y + 46))
    for i in range(50):
        parts.append((g("bar_fill"), 5 + i, y + 47))
    for i in range(20):
        parts.append((g("bar_fill_red"), 101 + i, y + 47))
    on_bg(parts, 410, y + 60, "#7cc4ea", 3, os.path.join(PV, "ui_nine.png"))

    # 1b. corners close up
    parts = []
    for i, nm in enumerate(("panel", "panel_dark", "panel_light", "button", "button_down", "selector")):
        parts.append((nine(g(nm), 40, 32, 8), 3 + i * 44, 3))
    parts.append((g("slot"), 3, 40))
    parts.append((g("slot_sel"), 26, 40))
    parts.append((g("slot"), 52, 40))
    parts.append((g("slot"), 72, 40))
    parts.append((nine(g("selector"), 24, 24, 8), 70, 38))
    parts.append((nine(g("bar_frame"), 60, 6, 2, 0), 100, 42))
    for i in range(36):
        parts.append((g("bar_fill_green"), 101 + i, 43))
    parts.append((nine(g("bar_frame"), 60, 6, 2, 0), 100, 52))
    for i in range(58):
        parts.append((g("bar_fill_blue"), 101 + i, 53))
    parts.append((g("cursor"), 170, 40))
    parts.append((g("more_0"), 190, 40))
    parts.append((g("more_1"), 202, 40))
    on_bg(parts, 268, 64, "#5fb04a", 8, os.path.join(PV, "ui_corners.png"))

    # 2. icons on three backgrounds
    icons = [n for n in sh.names() if n.startswith("i_")] + ["more_0", "more_1", "cursor"]
    W = len(icons) * 12 + 8
    out = blank(W, 3 * 16 + 4)
    for bi, bg in enumerate((PARCH, PLUM1, "#5fb04a")):
        rect(out, 0, bi * 16 + 2, W - 1, bi * 16 + 17, bg)
        for i, nm in enumerate(icons):
            im = g(nm)
            out.alpha_composite(im, (4 + i * 12, bi * 16 + 4))
    out = out.resize((out.width * 6, out.height * 6), Image.NEAREST)
    out.convert("RGB").save(os.path.join(PV, "ui_icons.png"))

    # 3. touch controls over grass
    parts = [(g("dpad"), 6, 8)]
    for i, nm in enumerate(("btn_a", "btn_bark", "btn_sniff", "btn_sit", "btn_menu")):
        parts.append((g(nm), 62 + i * 32, 4))
        parts.append((g(nm + "_down"), 62 + i * 32, 34))
    on_bg(parts, 226, 66, "#5fb04a", 6, os.path.join(PV, "ui_touch.png"))

    # 4. logo
    parts = [(g("logo"), 8, 6), (g("logo_sub"), 36, 74)]
    on_bg(parts, 192, 92, "#7cc4ea", 6, os.path.join(PV, "ui_logo.png"))
    on_bg(parts, 192, 92, "#27306b", 3, os.path.join(PV, "ui_logo_dark.png"))

    # 5. everything together on a mock 240x160 screen
    W_, H_ = 240, 160
    parts = []
    v = g("vignette")
    parts += [(v, 0, 0), (flip_h(v), W_ - 64, 0), (v.transpose(Image.FLIP_TOP_BOTTOM), 0, H_ - 64),
              (flip_h(v).transpose(Image.FLIP_TOP_BOTTOM), W_ - 64, H_ - 64)]
    # hud
    parts.append((nine(g("panel_dark"), 74, 24, 8), 3, 3))
    for i in range(3):
        parts.append((g("i_heart"), 8 + i * 9, 7))
    parts.append((g("i_heart_empty"), 35, 7))
    parts.append((nine(g("bar_frame"), 40, 6, 2, 0), 8, 17))
    for i in range(24):
        parts.append((g("bar_fill"), 9 + i, 18))
    parts.append((g("i_biscuit"), 50, 8))
    parts.append((fake_text(18, 1, C["cream"]), 60, 8))
    parts.append((g("i_sun"), 64, 15))
    # inventory strip
    parts.append((nine(g("panel"), 20 * 6 + 12, 32, 8), 96, 2))
    for i in range(6):
        parts.append((g("slot_sel") if i == 1 else g("slot"), 102 + i * 20, 8))
    for i, nm in enumerate(("i_star", "i_lock", "i_paw", "i_note", "i_check", "i_moon")):
        parts.append((g(nm), 108 + i * 20, 14))
    # dialogue
    parts.append((nine(g("panel"), 232, 50, 8), 4, 106))
    parts.append((nine(g("panel_light"), 38, 38, 8), 10, 112))
    parts.append((fake_text(170, 3, C["wd0"]), 54, 114))
    parts.append((g("more_0"), 222, 144))
    # a little menu with buttons
    parts.append((nine(g("panel"), 70, 62, 8), 166, 38))
    parts.append((nine(g("button"), 56, 20, 8), 173, 44))
    parts.append((fake_text(30, 1, C["wd0"]), 186, 48))
    parts.append((nine(g("button_down"), 56, 20, 8), 173, 66))
    parts.append((fake_text(30, 1, C["wd0"]), 186, 72))
    parts.append((g("cursor"), 160, 48))
    parts.append((g("i_sound_on"), 176, 88))
    parts.append((g("i_sound_off"), 188, 88))
    parts.append((g("i_arrow_l"), 204, 88))
    parts.append((g("i_arrow_r"), 216, 88))
    # touch controls
    parts.append((g("dpad"), 6, 50))
    parts.append((g("btn_a"), 122, 70))
    parts.append((g("btn_bark_down"), 94, 76))
    parts.append((g("btn_sniff"), 66, 44))
    parts.append((g("btn_sit"), 96, 40))
    parts.append((g("btn_menu"), 128, 38))
    parts.append((nine(g("selector"), 30, 30, 8), 121, 69))
    on_bg(parts, W_, H_, "#5fb04a", 4, os.path.join(PV, "ui_mock.png"))
    # dark overlay menu
    parts = [(nine(g("panel_dark"), 150, 84, 8), 5, 5)]
    parts.append((fake_text(120, 2, C["cream"]), 16, 14))
    for i, nm in enumerate(("i_paw_light", "i_sound_on_light", "i_sound_off_light", "i_note_light",
                            "i_star", "i_heart", "i_heart_empty", "i_biscuit", "i_moon", "i_sun",
                            "i_lock", "i_check")):
        parts.append((g(nm), 16 + i * 11, 38))
    parts.append((nine(g("button"), 60, 20, 8), 16, 56))
    parts.append((nine(g("selector"), 64, 24, 8), 14, 54))
    parts.append((nine(g("panel_light"), 54, 24, 8), 90, 54))
    on_bg(parts, 160, 94, "#27306b", 5, os.path.join(PV, "ui_mock_dark.png"))
    # extras
    parts = [(nine(g("ribbon"), 90, 16, 12, 0), 4, 4), (g("ribbon"), 100, 4),
             (nine(g("panel_light"), 70, 30, 8), 4, 26), (g("bubble_tail"), 30, 26 + 30 - 3),
             (g("btn_blank"), 110, 26), (g("btn_blank_down"), 140, 26)]
    on_bg(parts, 172, 66, "#5fb04a", 6, os.path.join(PV, "ui_extras.png"))


REQUIRED = {
    "panel": (24, 24), "panel_dark": (24, 24), "panel_light": (24, 24), "button": (24, 24),
    "button_down": (24, 24), "selector": (24, 24), "slot": (20, 20), "slot_sel": (20, 20),
    "cursor": (12, 12), "more_0": (8, 8), "more_1": (8, 8),
    "bar_frame": (32, 6), "bar_fill": (1, 4), "bar_fill_red": (1, 4), "bar_fill_blue": (1, 4),
    "bar_fill_green": (1, 4),
    "logo": (176, 64), "logo_sub": (120, 12), "dpad": (48, 48), "vignette": (64, 64),
}
for _n in ("biscuit", "heart", "heart_empty", "sun", "moon", "paw", "star", "lock", "check",
           "arrow_r", "arrow_l", "arrow_u", "arrow_d", "sound_on", "sound_off", "note"):
    REQUIRED["i_" + _n] = (8, 8)
for _n in ("a", "bark", "sniff", "sit", "menu"):
    REQUIRED["btn_" + _n] = (28, 28)
    REQUIRED["btn_" + _n + "_down"] = (28, 28)


def check():
    have = {n: im for n, im, _ in sh.sprites}
    # 9-slices: every edge strip must be uniform along its length or it will not tile
    for n, c in (("panel", 8), ("panel_dark", 8), ("panel_light", 8), ("button", 8),
                 ("button_down", 8), ("selector", 8), ("slot", 4), ("slot_sel", 4)):
        im = have[n]
        W_, H_ = im.size
        for y in list(range(0, c)) + list(range(H_ - c, H_)):
            assert len({im.getpixel((x, y)) for x in range(c, W_ - c)}) == 1, "%s row %d does not tile" % (n, y)
        for x in list(range(0, c)) + list(range(W_ - c, W_)):
            assert len({im.getpixel((x, y)) for y in range(c, H_ - c)}) == 1, "%s col %d does not tile" % (n, x)
        if n != "selector":
            assert len({im.getpixel((x, y)) for x in range(c, W_ - c) for y in range(c, H_ - c)}) == 1, n + " centre"
    for n, c in (("bar_frame", 2), ("ribbon", 12)):
        im = have[n]
        for y in range(im.height):
            assert len({im.getpixel((x, y)) for x in range(c, im.width - c)}) == 1, "%s row %d does not tile" % (n, y)
    for n, size in REQUIRED.items():
        assert n in have, "missing sprite: " + n
        assert have[n].size == size, "%s is %s, wanted %s" % (n, have[n].size, size)
    for n, im in have.items():
        px_ = im.load()
        for y in range(im.height):
            for x in range(im.width):
                p = px_[x, y]
                assert p[3] in (0, 255), "semi-transparent pixel in %s" % n
                assert p[3] == 0 or p[:3] != (0, 0, 0), "pure black pixel in %s" % n
    extras = sorted(set(have) - set(REQUIRED))
    print("ok: %d sprites, all %d required present with the right sizes" % (len(have), len(REQUIRED)))
    print("extras:", ", ".join(extras))


if __name__ == "__main__":
    check()
    sh.save(preview=False)
    # contact sheet: the packed atlas itself, 4x, on sky blue (the stock one-column
    # preview is useless here because the logo sets the cell width)
    atlas = Image.open(os.path.join(OUT_DIR, "ui.png")).convert("RGBA")
    cs = blank(atlas.width + 8, atlas.height + 8, "#7cc4ea")
    cs.alpha_composite(atlas, (4, 4))
    os.makedirs(PV, exist_ok=True)
    cs.resize((cs.width * 4, cs.height * 4), Image.NEAREST).convert("RGB").save(sh.preview_path)
    previews()
    print(sh.preview_path)
