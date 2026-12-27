"""Little Lions: the `delve2` sheet (the Dream Caves, last stretch: "The Waiting Room").

A dream of the vet's office. Clinic tiles and props, the vet Jitters (cone of
shame, nail clippers, thermometer, capsule, the cold scale), the boss "The
Cone", the treat jar and the BRAVE sticker, plus three extra 16x16 item icons
for the main game (turkey, vet_cone, sticker).
Also here, because this is the sheet the caves load second: "Festival night",
the fireworks of cave floors 11 to 14 (sparkler, rocket, fountain, the
fountain's thrown spark and the soft fw_burst of coloured lights).
Run:  python3 tools/tibbies/art_delve2.py
"""
import math
import os
import random
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from px import *  # noqa: E402,F401
from PIL import Image, ImageDraw  # noqa: E402

sh = Sheet("delve2")
PV = os.path.join(PREVIEW_DIR, "delve2")
os.makedirs(PV, exist_ok=True)

O = C["outline"]


# ---------------------------------------------------------------------------
# helpers
# ---------------------------------------------------------------------------
def gimg(text, pal, w, h, name="?"):
    """Strict text grid: every row must be exactly w wide and there must be h rows."""
    rows = [r.strip() for r in text.strip("\n").split("\n")]
    rows = [r for r in rows if r != ""]
    if len(rows) != h:
        raise ValueError("%s: %d rows, expected %d" % (name, len(rows), h))
    for i, r in enumerate(rows):
        if len(r) != w:
            raise ValueError("%s: row %d is %d wide, expected %d: %r" % (name, i, len(r), w, r))
    return grid(text, pal, w, h)


def G(name, text, pal, w, h, anchor=None):
    return sh.add_img(name, gimg(text, pal, w, h, name), anchor)


def paste(dst, src, x=0, y=0):
    sx, sy = max(-x, 0), max(-y, 0)
    if sx < src.width and sy < src.height:
        dst.alpha_composite(src, (max(x, 0), max(y, 0)), (sx, sy))
    return dst


def wput(img, x, y, color):
    put(img, x % img.width, y % img.height, color)


def rows_shift(img, y0, y1, dx):
    """Shift rows y0..y1 (inclusive) horizontally by dx."""
    out = img.copy()
    for y in range(y0, y1 + 1):
        for x in range(img.width):
            out.putpixel((x, y), (0, 0, 0, 0))
    for y in range(y0, y1 + 1):
        for x in range(img.width):
            p = img.getpixel((x, y))
            if p[3] and 0 <= x + dx < img.width:
                out.putpixel((x + dx, y), p)
    return out


def opaque(img, x, y):
    return 0 <= x < img.width and 0 <= y < img.height and img.getpixel((x, y))[3] != 0


# ---------------------------------------------------------------------------
# palette of the Waiting Room
# ---------------------------------------------------------------------------
# clinic checker floor: pale mint and cream, cool and quiet so warm gold pops
MINT = {"d": "#8cc0b4", "m": "#9bcbbe", "l": "#a8d5c8"}
CRM = {"d": "#b6cfbe", "m": "#c6dcc8", "l": "#d3e5d2"}
GROUT = "#82b5aa"
# clinic wall: pale teal paint over a darker wainscot
WALL = {"hi": "#a5dcd6", "p": "#84c7c4", "ps": "#74b8b8", "rail": "#d6efe4", "rs": "#4f9aa0",
        "w": "#3d8790", "wl": "#4f9aa0", "wd": "#2c6c7a", "base": "#234f62"}
CEIL = {"a": "#1f3443", "b": "#253d4d", "c": "#2c4858", "d": "#182a38"}
# cone-of-shame plastic: cold translucent white
PLA = {"W": C["white"], "L": C["sn2"], "B": C["sn1"], "D": C["sn0"], "I": "#647ba8", "i": "#4c5f8c"}
TEALS = {"T": "#3fc4b4", "t": "#2a9d9a", "d": "#1d6f78", "h": "#b6f5e6"}


# ---------------------------------------------------------------------------
# floor and wall tiles (seamless)
# ---------------------------------------------------------------------------
def vet_floor(variant):
    img = blank(16, 16)
    for y in range(16):
        for x in range(16):
            ramp = MINT if ((x // 8) + (y // 8)) % 2 == 0 else CRM
            lx, ly = x % 8, y % 8
            c = ramp["m"]
            if lx == 7 or ly == 7:
                c = GROUT if (lx == 7 and ly == 7) else ramp["d"]
            elif (lx, ly) == (0, 0):
                c = ramp["l"]                      # a soft shine in each corner
            put(img, x, y, c)
    if variant == 1:
        # terrazzo flecks
        for (x, y, k) in ((3, 4, "d"), (5, 2, "l"), (12, 5, "d"), (10, 3, "l"),
                          (2, 12, "d"), (5, 10, "l"), (11, 13, "d"), (13, 10, "l")):
            ramp = MINT if ((x // 8) + (y // 8)) % 2 == 0 else CRM
            put(img, x, y, ramp[k])
    if variant == 2:
        # a faint dream paw print pressed into the cream tile, and a scuff
        for (x, y) in ((10, 2), (12, 2), (9, 3), (13, 3), (11, 4), (10, 5), (11, 5), (12, 5)):
            put(img, x, y, CRM["d"])
        for (x, y) in ((2, 11), (3, 12), (4, 13)):
            put(img, x, y, CRM["d"])
        for (x, y) in ((3, 3), (4, 3), (5, 4)):
            put(img, x, y, MINT["d"])
    return img


for i in range(3):
    sh.add_img("vet_floor_%d" % i, vet_floor(i))


def vet_wall_face():
    img = blank(16, 16, WALL["p"])
    rect(img, 0, 0, 15, 0, WALL["ps"])          # shadow under the wall top
    rect(img, 0, 1, 15, 1, WALL["hi"])          # cornice light
    # faint wallpaper stripe so the paint is not flat
    for x in (3, 11):
        rect(img, x, 2, x, 8, WALL["ps"])
    for x in (7, 15):
        rect(img, x, 2, x, 8, WALL["hi"])
    rect(img, 0, 9, 15, 9, WALL["rail"])        # chair rail
    rect(img, 0, 10, 15, 10, WALL["rs"])
    rect(img, 0, 11, 15, 14, WALL["w"])         # wainscot
    for x0 in (0, 8):
        rect(img, x0, 11, x0, 14, WALL["wd"])               # panel joint
        rect(img, x0 + 2, 12, x0 + 6, 12, WALL["wl"])       # panel bevel
        rect(img, x0 + 2, 13, x0 + 2, 13, WALL["wl"])
        rect(img, x0 + 6, 13, x0 + 6, 13, WALL["wd"])
    rect(img, 0, 15, 15, 15, WALL["base"])      # skirting board
    return img


def vet_wall_top():
    img = blank(16, 16, CEIL["a"])
    # dim acoustic ceiling tiles fading into the dream
    for y in range(16):
        for x in range(16):
            if x % 8 == 7 or y % 8 == 7:
                put(img, x, y, CEIL["d"])
            elif x % 8 == 0 or y % 8 == 0:
                put(img, x, y, CEIL["b"])
    for (x, y) in ((3, 3), (5, 2), (11, 4), (12, 12), (2, 11), (4, 13), (10, 10)):
        put(img, x, y, CEIL["d"])
    rect(img, 0, 15, 15, 15, CEIL["c"])         # lip where the wall face begins
    return img


sh.add_img("vet_wall_face", vet_wall_face())
sh.add_img("vet_wall_top", vet_wall_top())


# ---------------------------------------------------------------------------
# props
# ---------------------------------------------------------------------------
def vet_bench():
    """Three moulded waiting-room seats on a steel frame."""
    img = blank(32, 16)
    hi, mid, lo, dk = C["o3"], C["o2"], C["o1"], C["o0"]
    for i in range(3):
        x0 = 2 + i * 10
        x1 = x0 + 8
        rect(img, x0, 1, x1, 6, mid)                 # backrest
        rect(img, x0 + 1, 1, x1 - 1, 1, hi)
        rect(img, x0, 2, x0, 5, hi)
        rect(img, x1, 2, x1, 6, lo)
        rect(img, x0, 6, x1, 6, lo)
        img.putpixel((x0, 1), (0, 0, 0, 0))
        img.putpixel((x1, 1), (0, 0, 0, 0))
        rect(img, x0 + 3, 3, x0 + 5, 3, dk)          # hand slot
        rect(img, x0, 8, x1, 9, hi)                  # seat top
        rect(img, x0 + 1, 9, x1, 9, mid)
        rect(img, x0, 10, x1, 11, lo)                # seat front lip
        rect(img, x0, 11, x1, 11, dk)
    rect(img, 4, 12, 27, 12, C["s2"])                # frame bar
    for x0 in (4, 26):
        rect(img, x0, 12, x0 + 1, 14, C["s3"])
        rect(img, x0 + 1, 12, x0 + 1, 14, C["s1"])
    return outline(img)


def blade(img, xb, yb, xt, yt, w, bend=0.0, bands=(), flip=False):
    """One snake-plant blade from base (xb,yb) up to the tip (xt,yt)."""
    tmp = blank(img.width, img.height)
    n = yb - yt
    for i in range(n + 1):
        t = i / float(n)
        y = yb - i
        cx = xb + (xt - xb) * t + bend * math.sin(t * math.pi)
        ww = max(1, int(round(w * (1 - t ** 1.6) + 0.4)))
        x0 = int(round(cx - ww / 2.0))
        for k in range(ww):
            x = x0 + k
            c = C["g1"]
            if ww >= 3 and k == (ww - 1 if flip else 0):
                c = C["g3"]
            elif ww >= 2 and k == (0 if flip else ww - 1):
                c = C["g0"]
            if i in bands and c == C["g1"]:
                c = C["p1"]
            put(tmp, x, y, c)
        if ww == 1:
            put(tmp, x0, y, C["g2"])
    tmp = outline(tmp, C["p0"])
    img.alpha_composite(tmp)


POT = {"o": O, "T": C["o2"], "t": C["o1"], "d": C["o0"], "h": C["o3"], "s": C["wd0"]}


def vet_plant():
    img = blank(16, 24)
    blade(img, 4, 17, 2, 4, 3, bend=-0.6, bands=(3, 7, 10))
    blade(img, 11, 17, 13, 3, 3, bend=0.6, bands=(4, 8, 11), flip=True)
    blade(img, 6, 17, 5, 2, 3, bend=0.3, bands=(2, 6, 9, 12))
    blade(img, 9, 17, 10, 6, 3, bend=-0.3, bands=(3, 7), flip=True)
    blade(img, 7, 17, 8, 0, 4, bend=0.0, bands=(4, 8, 12, 15))
    pot = gimg("""
    ..oooooooooooo..
    .ohhTTTTTTTTtdo.
    .oTTTTTTTTTTtdo.
    ..ooooooooooo...
    ..ohTTTTTTtdo...
    ..ohTTTTTTtdo...
    ...oTTTTTttdo...
    ...oTTTTTtdo....
    ....ooooooo.....
    """.replace("ooooooooooo...\n", "oooooooooooo..\n"), POT, 16, 9, "pot")
    paste(img, pot, 0, 15)
    return img


def paw(img, x, y, size, color):
    """Paw print with its top-left at (x,y). size 5, 3 or 1."""
    if size == 5:
        pts = [(1, 0), (3, 0), (0, 1), (4, 1), (2, 2), (1, 3), (2, 3), (3, 3), (1, 4), (2, 4), (3, 4)]
    elif size == 3:
        pts = [(0, 0), (2, 0), (1, 1), (0, 2), (1, 2), (2, 2)]
    else:
        pts = [(0, 0)]
    for dx, dy in pts:
        put(img, x + dx, y + dy, color)


def vet_poster():
    img = blank(16, 16)
    rect(img, 2, 1, 13, 14, C["white"])
    rect(img, 13, 2, 13, 14, C["pl2"])
    rect(img, 2, 14, 13, 14, C["pl2"])
    ink = "#3a3550"
    paw(img, 5, 2, 5, ink)                      # the big "E"
    paw(img, 3, 8, 3, ink)
    paw(img, 9, 8, 3, ink)
    rect(img, 3, 11, 12, 11, C["r3"])           # the red line
    for x in (3, 5, 7, 9, 11):
        put(img, x, 12, ink)
    rect(img, 3, 13, 12, 13, C["g2"])           # the green line
    img = outline(img, C["wd1"])
    put(img, 7, 0, C["s2"]); put(img, 8, 0, C["s2"])  # the pin
    return img


STEEL = {"o": O, "5": C["s5"], "4": C["s4"], "3": C["s3"], "2": C["s2"], "1": C["s1"], "0": C["s0"]}


def scale_body(eyes=None, look=0):
    """The flat vet scale: a steel platform with a paw-print rubber mat, seen
    from above, and a display on its front edge. eyes: None (the prop, a calm
    green readout) or a frame number for the Jitter (glaring red LED eyes)."""
    MAT, MAT_D, PAWC = "#46527a", "#36406a", "#9fb4d8"
    img = blank(24, 16)
    rect(img, 2, 2, 21, 9, C["s3"])              # platform top
    rect(img, 2, 2, 21, 2, C["s5"])
    rect(img, 2, 3, 2, 9, C["s4"])
    rect(img, 21, 3, 21, 9, C["s2"])
    rect(img, 3, 9, 21, 9, C["s2"])
    rect(img, 4, 4, 19, 8, MAT)                  # rubber mat
    rect(img, 4, 8, 19, 8, MAT_D)
    rect(img, 19, 4, 19, 8, MAT_D)
    paw(img, 7, 5, 3, PAWC)
    paw(img, 14, 5, 3, PAWC)
    put(img, 3, 3, C["white"]); put(img, 4, 3, C["white"]); put(img, 3, 4, C["white"])   # cold glints
    put(img, 17, 3, C["white"]); put(img, 18, 3, C["white"])
    # front face
    rect(img, 2, 10, 21, 13, C["s2"])
    rect(img, 2, 10, 21, 10, C["s4"])
    rect(img, 2, 13, 21, 13, C["s1"])
    rect(img, 21, 11, 21, 13, C["s1"])
    rect(img, 5, 11, 18, 13, C["black"])         # display window
    # feet
    rect(img, 3, 14, 5, 14, C["s0"])
    rect(img, 18, 14, 20, 14, C["s0"])
    if eyes is None:
        g = C["g3"]                              # "0.0"
        for x0 in (8, 13):
            rect(img, x0, 11, x0 + 2, 13, g)
            put(img, x0 + 1, 12, C["black"])
        put(img, 11, 13, g)
        put(img, 17, 12, C["g1"])
    else:
        R, Y = C["r3"], C["y3"]
        lx = 6 + look
        rx = 14 + look
        for (dx, dy) in ((0, 0), (1, 0), (0, 1), (1, 1), (2, 1), (0, 2), (1, 2), (2, 2), (3, 2)):
            put(img, lx + dx, 11 + dy, R)
            put(img, rx + 3 - dx, 11 + dy, R)
        put(img, lx + 1, 12, Y); put(img, rx + 2, 12, Y)
        if eyes == 1:
            put(img, lx + 2, 13, Y); put(img, rx + 1, 13, Y)
    return outline(img)


def scale_jitter(frame):
    base = scale_body(eyes=frame, look=0 if frame == 0 else 1)
    if frame == 0:
        return base
    # the hop: body up a pixel, feet stretched
    img = blank(24, 16)
    paste(img, base.crop((0, 0, 24, 15)), 0, -1)
    for x0 in (3, 18):
        rect(img, x0, 13, x0 + 2, 14, C["s0"])
    for x0 in (2, 17):
        rect(img, x0, 15, x0 + 4, 15, O)
        put(img, x0, 14, O); put(img, x0 + 4, 14, O)
    return img


sh.add_img("vet_bench", vet_bench())
sh.add_img("vet_plant", vet_plant())
sh.add_img("vet_poster", vet_poster())
sh.add_img("vet_scale_prop", scale_body())

# ---------------------------------------------------------------------------
# The Jitters of the Waiting Room
# ---------------------------------------------------------------------------
# --- cone: a cone of shame with little legs ---------------------------------
CONE = dict(PLA, o=O, T=TEALS["T"], t=TEALS["t"], R=C["r3"], r=C["r2"], Y=C["y3"], e=C["black"], h=C["white"])
G("cone_0", """
................
...oooooooooo...
.ooDIIIiiIIIDoo.
oTTDDIiiiiIDDTTo
oWTTTTTTTTTTTTto
.oWWLLLLLLLLBBo.
.oWoLLLLLLLLoBo.
..oWooLLLLooBo..
..oWLeeLLeeLBo..
..oWLeeLLeeLBo..
...oWLLooLLBo...
...oRRRYYRRro...
....oooooooo....
....oo....oo....
....oo....oo....
...ooo....ooo...
""", CONE, 16, 16)
G("cone_1", """
...oooooooooo...
.ooDIIIiiIIIDoo.
oTTDDIiiiiIDDTTo
oWTTTTTTTTTTTTto
.oWoLLLLLLLLoBo.
.oWWooLLLLooBBo.
..oWLeeLLeeLBo..
..oWLeeLLeeLBo..
..oWLLLLLLLLBo..
...oWLoooLLBo...
...oRRRYYRRro...
....oooooooo....
....oo....oo....
...oo......oo...
...oo......oo...
..ooo......ooo..
""", CONE, 16, 16)

# --- clipper: plier-style nail clippers, handles for legs -------------------
CLIP = {"o": O, "S": C["s4"], "s": C["s2"], "H": C["white"], "d": C["s1"], "O": C["o2"], "P": C["o1"],
        "h": C["o3"], "W": C["white"], "e": C["black"], "Y": C["y3"]}
G("clipper_0", """
..oo........oo..
.oHSo......oSso.
.oSSSo....oSSso.
.oSSo......oSso.
..oSSSo..oSSso..
...oSSSooSSso...
...oSWeSSeWso...
...oSWeSSeWso...
....oSSddSso....
....oOhooOPo....
...oOhOo.oOPo...
..oOhOo...oOPo..
..oOOo....oOPo..
.oOOPo....oOPPo.
.oOPo......oPPo.
.ooo........ooo.
""", CLIP, 16, 16)
G("clipper_1", """
..Y...oooo...Y..
...Y.oHSsdo.Y...
.....oHSsdo.....
.....oSSsdo.....
....oSSSSsdo....
...oSSSSSSSso...
...oSWeSSeWso...
...oSWeSSeWso...
....oSSddSso....
.....oOhOPo.....
.....oOhOPo.....
....oOhooOPo....
....oOOooOPo....
....oOPooOPo....
....oOPooPPo....
....ooo..ooo....
""", CLIP, 16, 16)

# --- thermo: a thermometer with a determined face ---------------------------
THM = {"o": O, "W": C["white"], "L": C["sn2"], "B": C["sn1"], "R": C["r3"], "r": C["r2"], "h": C["r4"],
       "H": C["k3"], "e": C["black"], "t": C["s2"]}
thermo_0 = G("thermo_0", """
....oooo....
...oWLLBo...
...oWLLto...
...oWLLBo...
...oWRRto...
...oWRRBo...
...oWRRto...
...oWRRBo...
..ooWRRBoo..
.oRHRRRRRro.
oRoooRRoooro
oRWeRRRReWro
oRWeRRRReWro
oRRRRooRRrro
.oRRRRRRrro.
..oooooooo..
""", THM, 12, 16)
thermo_1 = thermo_0.copy()
for _y in (2, 3):
    put(thermo_1, 5, _y, THM["R"]); put(thermo_1, 6, _y, THM["R"])
thermo_1 = rows_shift(thermo_1, 0, 5, 1)
put(thermo_1, 4, 9, THM["R"]); put(thermo_1, 3, 9, THM["H"])
sh.add_img("thermo_1", thermo_1)

# --- pill: a two-colour capsule with a smirk --------------------------------
PILL = {"o": O, "R": C["v2"], "r": C["v1"], "H": C["v3"], "C": C["y3"], "c": C["y2"], "W": C["y4"],
        "k": C["y1"], "e": C["black"]}
G("pill_0", """
............
............
............
............
..oooooooo..
.oRHHRCCWCo.
oRHeRRCeCCCo
oRReRRCeCCco
oRRRRRCCoCco
orRRRooocCco
.orrrrcckko.
..oooooooo..
""", PILL, 12, 12)
G("pill_1", """
............
............
......oooo..
....ooCWCCo.
...oRRCCCCCo
..oRHRCeCCco
.oRHeRRCoCco
oRHReRooCco.
oRRRRRRccko.
orRRRrroko..
.orrroooo...
..ooo.......
""", PILL, 12, 12)

PILL["I"] = C["v0"]
G("pill_half_0", """
........
........
........
.oooooo.
oRHHRrIo
oReRerIo
orrrrrIo
.oooooo.
""", PILL, 8, 8)
G("pill_half_1", """
........
........
.oooooo.
oIIIIIIo
oRHRRRro
oReRRero
.orrrro.
..oooo..
""", PILL, 8, 8)

sh.add_img("scale_0", scale_jitter(0))
sh.add_img("scale_1", scale_jitter(1))


# ---------------------------------------------------------------------------
# boss: The Cone
# ---------------------------------------------------------------------------
def boss_cone(frame):
    W = H = 64
    bob = 0 if frame == 0 else -1
    cx = 32.0
    ey = 9 + bob             # centre of the opening
    RX, RY = 29.0, 7.0
    ny = 51 + bob            # centre of the neck end
    NRX, NRY = 11.0, 3.0
    img = blank(W, H)

    def hw(y):
        t = (y - ey) / float(ny - ey)
        return RX + (NRX - RX) * t

    def in_outer(x, y):
        return ((x + 0.5 - cx) / RX) ** 2 + ((y + 0.5 - ey) / RY) ** 2 <= 1.0

    def in_inner(x, y):
        return ((x + 0.5 - cx) / (RX - 2.6)) ** 2 + ((y + 0.5 - (ey - 0.8)) / (RY - 2.0)) ** 2 <= 1.0

    def in_body(x, y):
        yy = y + 0.5
        if ey <= yy <= ny:
            return abs(x + 0.5 - cx) <= hw(yy)
        if yy > ny:
            return ((x + 0.5 - cx) / NRX) ** 2 + ((yy - ny) / NRY) ** 2 <= 1.0
        return False

    for y in range(H):
        for x in range(W):
            if in_inner(x, y):
                # the inside of the back wall
                dx = (x + 0.5 - cx) / (RX - 2.6)
                dy = (y + 0.5 - (ey - 0.8)) / (RY - 2.0)
                c = PLA["D"]
                if dy > 0.45 - 0.2 * dx:
                    c = PLA["I"]                 # shade pooled behind the front rim
                put(img, x, y, c)
            elif in_outer(x, y):
                # the soft binding around the rim
                dx = (x + 0.5 - cx) / RX
                front = (y + 0.5) > ey
                c = TEALS["T"] if front else TEALS["t"]
                if front and dx > 0.55:
                    c = TEALS["t"]
                if front and dx < -0.5:
                    c = TEALS["h"] if (y + 0.5) < ey + 3 else TEALS["T"]
                put(img, x, y, c)
            elif in_body(x, y):
                yy = y + 0.5
                h = hw(min(max(yy, ey), ny))
                u = (x + 0.5 - (cx - h)) / (2 * h)
                c = PLA["L"]
                if 0.07 < u < 0.30:
                    c = PLA["W"]
                elif u >= 0.90:
                    c = PLA["D"]
                elif u >= 0.70:
                    c = PLA["B"]
                put(img, x, y, c)
    # the neck hole seen at the bottom of the funnel
    for k, (a, b) in enumerate(((27, 36), (25, 38), (25, 38), (27, 36))):
        rect(img, a, ey + k, b, ey + k, PLA["i"])
    # darker line under the front rim so the rim sits on top
    for y in range(1, H):
        for x in range(W):
            if in_body(x, y) and not in_outer(x, y) and in_outer(x, y - 1):
                put(img, x, y, TEALS["d"])
    # collar threaded through the neck end
    for y in range(int(ny) - 4, int(ny) + 4):
        for x in range(W):
            if in_body(x, y):
                dx = (x + 0.5 - cx) / NRX
                sag = int(round(2.0 * (1 - dx * dx)))      # the band curves round the neck
                yy = y - sag
                if int(ny) - 5 <= yy <= int(ny) - 1:
                    c = C["r3"]
                    if yy == int(ny) - 5:
                        c = C["r4"]
                    if yy == int(ny) - 1 or dx > 0.55:
                        c = C["r2"]
                    put(img, x, y, c)
                elif yy > int(ny) - 1:
                    put(img, x, y, PLA["D"] if dx < 0.5 else "#7088b4")
    d = ImageDraw.Draw(img)
    # the plastic loops the collar threads through
    for lx0 in (20, 25, 37, 42):
        dxl = (lx0 + 1 - cx) / NRX
        sagl = int(round(2.0 * (1 - min(1.0, dxl * dxl))))
        for yy in range(int(ny) - 6 + sagl, int(ny) + 1 + sagl):
            if in_body(lx0, yy) and in_body(lx0 + 1, yy):
                put(img, lx0, yy, PLA["W"]); put(img, lx0 + 1, yy, PLA["B"])
    # buckle and tag
    by = int(ny) - 2
    d.rectangle([29, by, 34, by + 4], fill=rgba(C["y1"]))
    d.rectangle([30, by + 1, 33, by + 3], fill=rgba(C["y3"]))
    d.rectangle([31, by + 2, 32, by + 2], fill=rgba(C["y0"]))
    put(img, 30, by + 1, C["y4"])

    # ---- face --------------------------------------------------------------
    fy = ey + 22                       # eye centre row
    look = -1 if frame == 0 else 1
    for sx in (-1, 1):
        ex = 23 if sx < 0 else 40
        d.ellipse([ex - 4, fy - 5, ex + 4, fy + 4], fill=rgba(C["white"]), outline=rgba(O))
        px0 = ex - 1 + look
        d.rectangle([px0 - 1, fy - 2, px0 + 2, fy + 2], fill=rgba(C["black"]))
        put(img, px0 - 1, fy - 2, C["white"]); put(img, px0, fy - 2, C["white"])
        put(img, px0 - 1, fy - 1, C["white"])
        # blush
        bx = ex + sx * 4
        rect(img, min(bx, bx + sx * 2), fy + 6, max(bx, bx + sx * 2), fy + 7, C["k2"])

    # theatrical eyebrows, pixelled column by column from the inner end
    # outward: fat at the nose, arching up, with a curled tip. One is cocked
    # higher than the other and they swap every frame.
    TOP = (-7, -8, -9, -9, -10, -10, -11, -11, -11, -11, -11, -10, -10, -11, -12)
    THK = (4, 4, 4, 4, 4, 3, 3, 3, 3, 3, 3, 3, 2, 2, 2)
    TOP_UP = (-8, -10, -11, -12, -12, -13, -13, -14, -14, -14, -14, -13, -13, -14, -15)

    def brow(sx, up):
        tops = TOP_UP if up else TOP
        for i in range(15):
            x = (int(cx) - 3 - i) if sx < 0 else (int(cx) + 2 + i)
            for k in range(THK[i]):
                put(img, x, fy + tops[i] + k, O)
        # glossy lick along the top edge
        for i in (4, 5, 6, 7, 8):
            x = (int(cx) - 3 - i) if sx < 0 else (int(cx) + 2 + i)
            put(img, x, fy + tops[i] + 1, C["v1"])
    brow(-1, frame == 1)
    brow(1, frame == 0)

    my = fy + 9
    if frame == 0:
        # a grand sulky frown
        for x in range(27, 37):
            put(img, x, my, O); put(img, x, my + 1, O)
        for (x, y) in ((26, my + 1), (25, my + 2), (26, my + 2), (25, my + 3)):
            put(img, x, y, O); put(img, 63 - x, y, O)
        for x in range(29, 35):
            put(img, x, my + 3, PLA["B"])                                   # pouty lip
    else:
        # "ooh!"
        d.ellipse([28, my - 1, 35, my + 5], fill=rgba(C["r0"]), outline=rgba(O))
        rect(img, 30, my + 3, 33, my + 4, C["k1"])
        put(img, 30, my + 3, C["k2"]); put(img, 31, my + 3, C["k2"])

    # ---- stethoscope draped over the rim ------------------------------------
    TUBE, TUBE_HI, TUBE_D = "#2c3566", "#5d74c8", "#1c2148"
    sw = 0 if frame == 0 else 1
    # round the back, inside the opening
    d.arc([int(cx) - 20, ey - 6, int(cx) + 20, ey + 6], 180, 360, fill=rgba(TUBE), width=2)
    # left side: over the rim and down to the chest piece, which dangles free
    lx = int(cx) - 20
    rect(img, lx, ey, lx + 1, ey + 21, TUBE)
    for y in range(ey + 1, ey + 21):
        if y % 4 != 0:
            put(img, lx, y, TUBE_HI if y < ey + 14 else TUBE)
    pts = [(lx - (1 if k > 3 else 0) + (sw * k) // 3, ey + 22 + k) for k in range(8)]
    for (x, y) in pts:
        rect(img, x, y, x + 1, y, TUBE)
    cpx, cpy = pts[-1][0], ey + 33
    rect(img, cpx, cpy - 4, cpx + 1, cpy - 3, C["s1"])                      # stem
    d.ellipse([cpx - 3, cpy - 3, cpx + 4, cpy + 4], fill=rgba(C["s2"]), outline=rgba(C["s0"]))
    d.ellipse([cpx - 1, cpy - 1, cpx + 2, cpy + 2], fill=rgba(C["s4"]))
    put(img, cpx - 1, cpy - 1, C["white"]); put(img, cpx, cpy - 1, C["white"]); put(img, cpx - 1, cpy, C["white"])
    put(img, cpx + 2, cpy + 2, C["s3"])
    # right side: over the rim, then the two metal ear tubes hang down
    rx_ = int(cx) + 19
    rect(img, rx_, ey, rx_ + 1, ey + 13, TUBE)
    for y in range(ey + 1, ey + 12):
        if y % 4 != 0:
            put(img, rx_, y, TUBE_HI)
    rect(img, rx_ - 1, ey + 13, rx_ + 2, ey + 14, C["s1"])                  # the yoke
    put(img, rx_ - 1, ey + 13, C["s3"])
    for side in (-1, 1):
        for k in range(11):
            off = min(3, 1 + k // 2)
            xx = (rx_ - off - 1) if side < 0 else (rx_ + off + 1)
            if k > 6:
                xx -= sw
            y = ey + 15 + k
            put(img, xx, y, C["s3"])
            put(img, xx + 1, y, C["s1"])
        tx = ((rx_ - 4) if side < 0 else (rx_ + 4)) - sw
        rect(img, tx, ey + 26, tx + 2, ey + 29, TUBE_D)                     # ear tip
        put(img, tx, ey + 26, TUBE_HI)

    # ---- little legs ---------------------------------------------------------
    top = int(ny + NRY)
    for sx in (-1, 1):
        x0 = int(cx) + sx * 6 - 2
        d.rectangle([x0, top, x0 + 3, 62], fill=rgba(C["grey0"]))
        d.rectangle([x0 + (0 if sx > 0 else -3), 60, x0 + (6 if sx > 0 else 3), 62], fill=rgba(C["grey0"]))
        d.line([x0, top, x0, 59], fill=rgba(C["grey1"]))
        put(img, x0 + (1 if sx > 0 else -2), 60, C["grey2"])
    return outline(img)


sh.add_img("boss_cone_0", boss_cone(0))
sh.add_img("boss_cone_1", boss_cone(1))

# ---------------------------------------------------------------------------
# rewards: the treat jar and the BRAVE sticker
# ---------------------------------------------------------------------------
JAR = {"o": O, "R": C["r3"], "r": C["r2"], "h": C["r4"], "g": C["w4"], "G": "#e9f8fb", "b": C["w3"],
       "W": C["white"], "T": C["d3"], "t": C["d2"], "d": C["d1"], "y": C["y3"], "Y": C["y4"], "k": C["w2"]}
JAR["H"] = C["d4"]
JAR_SHELL = """
.oGWGGGGGGGGGbo.
.oGWGGGGGGGGGbo.
.oGWGGGGGGGGGbo.
.oGWGGGGGGGGGbo.
.oGWGGGGGGGGGbo.
.oGWGGGGGGGGGbo.
.oGWGGGGGGGGGbo.
.oGWGGGGGGGGGbo.
.oGWGGGGGGGGGbo.
.oGWGGGGGGGGGbo.
.oGWGGGGGGGGGbo.
.oGWGGGGGGGGGbo.
.oGWGGGGGGGGGbo.
.obbbbbbbbbbbko.
..oooooooooooo..
"""
# The inside of the jar, columns 4..12, rows 9..20. Closed: one big bone
# biscuit leaning in the glass over a heap of small treats. Open: the heap,
# with the bone poking out of the top.
JAR_FILL = ("GGGGGGGGG",
            "GGGGGGHHG",
            "GGGGGHHHG",
            "GGGGHHHHH",
            "GGGHHHGHH",
            "GGGHHHGGG",
            "HHGHHHGGG",
            "HHHHHGGGG",
            "GHHHGGTTG",
            "tHHtTTttt",
            "TTttttdTT",
            "tttdTTttt",
            "tdttttttd")
JAR_FILL_OPEN = ("GGHTGGGGG",
                 "GHHTGGGGG",
                 "GHTGGGTTG",
                 "THTTTtttt",
                 "ttttttdTT",
                 "tdTTttttt",
                 "ttttdTTtt",
                 "TTtttttdt",
                 "ttdTTtttt",
                 "tttttdTTt",
                 "TTdtttttt",
                 "tttTTtdtt",
                 "tdtttttdt")


def treat_jar(top_text, fill, dark_bone=False):
    img = gimg(top_text + JAR_SHELL, JAR, 16, 24, "jar")
    for j, row in enumerate(fill):
        for i, ch in enumerate(row):
            put(img, 4 + i, 9 + j, JAR[ch])
    # shade the underside of the light biscuit
    H = rgba(JAR["H"])
    if dark_bone:
        # the biscuit behind glass: a shade deeper so it stands off the pale jar
        bone = [(x, y) for y in range(9, 22) for x in range(4, 13) if img.getpixel((x, y)) == H]
        for (x, y) in bone:
            under = (x, y + 1) not in bone
            right = (x + 1, y) not in bone
            put(img, x, y, JAR["t"] if (under and right) else JAR["T"])
        for (x, y) in bone:
            if (x - 1, y) not in bone and (x, y - 1) not in bone:
                put(img, x, y, JAR["H"])
    return img


sh.add_img("treat_jar", treat_jar("""
................
.y...........y..
yYy.........yYy.
.y...........y..
....oooooooo....
...oRhhRRRRro...
...oRRRRRRrro...
...oooooooooo...
..oGWGGGGGGGbo..
""", JAR_FILL, dark_bone=True))
sh.add_img("treat_jar_open", treat_jar("""
.....y...oo.oo..
....yYy.oHHoHHo.
.....y...oHHHTo.
.........oHHTo..
........oHHTo...
.......oHHTo.y..
...ooooHHTooyYy.
..obbboHTobbo.y.
..oGWGGHTGGGbo..
""", JAR_FILL_OPEN))


FONT35 = {
    "B": ("XX.", "X.X", "XX.", "X.X", "XX."),
    "R": ("XX.", "X.X", "XX.", "X.X", "X.X"),
    "A": (".X.", "X.X", "XXX", "X.X", "X.X"),
    "V": ("X.X", "X.X", "X.X", "X.X", ".X."),
    "E": ("XX", "X.", "XX", "X.", "XX"),
}


def sticker(peel=False):
    img = blank(16, 16)
    spans = [(5, 10), (3, 12), (2, 13), (1, 14), (1, 14), (0, 15), (0, 15), (0, 15),
             (0, 15), (0, 15), (0, 15), (1, 14), (1, 14), (2, 13), (3, 12), (5, 10)]
    for y, (a, b) in enumerate(spans):
        rect(img, a, y, b, y, C["white"])
    # coloured top and bottom fields, white band for the word
    for y, (a, b) in enumerate(spans):
        if y <= 4:
            rect(img, a, y, b, y, C["b2"])
        if y >= 13:
            rect(img, a, y, b, y, C["b2"])
    # rim
    out = blank(16, 16)
    for y, (a, b) in enumerate(spans):
        for x in range(a, b + 1):
            edge = False
            for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                nx, ny = x + dx, y + dy
                if not (0 <= ny < 16) or not (spans[ny][0] <= nx <= spans[ny][1]):
                    edge = True
            out.putpixel((x, y), rgba(O) if edge else img.getpixel((x, y)))
    img = out
    # star
    star = ["..YY..", "YYYYYY", ".YYYY.", ".Y..Y."]
    for j, row in enumerate(star):
        for i, ch in enumerate(row):
            if ch == "Y":
                put(img, 5 + i, 1 + j, C["y3"])
    put(img, 7, 1, C["y4"]); put(img, 6, 2, C["y4"]); put(img, 5, 2, C["y4"])
    # BRAVE, letters alternate colour so they read without gaps
    x = 1
    cols = (C["b0"], C["r3"])
    for k, ch in enumerate("BRAVE"):
        g = FONT35[ch]
        for j, row in enumerate(g):
            for i, c in enumerate(row):
                if c == "X":
                    put(img, x + i, 6 + (k % 2) + j, cols[k % 2])
        x += len(g[0])
    # little paw under the word
    for (x, y) in ((4, 13), (5, 13), (6, 14), (7, 14)):
        put(img, x, y, C["b3"])                 # a glossy lick on the lower field
    for (x, y) in ((11, 13), (10, 14), (9, 14)):
        put(img, x, y, C["b1"])
    if peel:
        put(img, 13, 12, C["pl1"]); put(img, 12, 13, C["pl1"]); put(img, 13, 13, O)
    return img


sh.add_img("sticker_brave", sticker())

# ---------------------------------------------------------------------------
# extra item icons for the main game (16x16, full outline, `items` style)
# ---------------------------------------------------------------------------
TURK = {"o": O, "H": "#f6c878", "L": "#e59a44", "B": "#c8742a", "D": "#9a501e", "W": C["white"], "w": C["pl1"],
        "P": C["s5"], "p": C["s3"], "g": C["g3"], "G": C["g2"]}
G("turkey", """
................
...........oo...
..........oWWo..
..........oWwo..
.....ooooooBo...
...ooHHLLLoBBo..
..oHHLLLLLLoBBo.
.oHLLLLLLLBBoBo.
.oLLLLLLLBBBBDo.
ogoLLLLBBBBBDDo.
oGgoBBBBDDDDDoo.
oooooooooooooooo
oPPPPPPPPPPPPPpo
.oppppppppppppo.
..oooooooooooo..
................
""", TURK, 16, 16)

ICONE = dict(CONE, s=C["s1"])
G("vet_cone", """
................
....oooooooo....
..ooDDDDDDDDoo..
.oTDDIIiiIIDDTo.
oTTDIiiiiiiIDTTo
oTTTDDIiiIDDTTto
oWTTTTTTTTTTTtto
.oWWLLLLLLsLBBo.
.oWWLLLLLLBLBDo.
..oWWLLLLLsBBo..
..oRRRRRRRRrro..
..oRRRYYYRRrro..
...oooYhYoooo...
.....oYYYo......
......ooo.......
................
""", ICONE, 16, 16)

sh.add_img("sticker", sticker(peel=True))


# ---------------------------------------------------------------------------
# Festival night: the fireworks (cave floors 11 to 14). Somebody else's party.
# ---------------------------------------------------------------------------
# --- sparkler: a lit sparkler on its wire, with a crown of sparks ------------
SPL = {"o": O, "q": C["y0"], "L": "#fff6c8", "Y": C["y3"], "h": C["white"], "a": C["o2"], "k": C["k2"],
       "S": C["s4"], "s": C["s2"], "d": C["s1"], "e": C["black"]}
spl_rod = """
....oSso....
....oSdo....
.....oo.....
.....oo.....
.....oo.....
"""
G("sparkler_0", """
..h..qq.....
....qYYq..k.
.qq.qYYq.qq.
.qYqqLLqqYq.
..qYLLLLYq..
qYYLeLLeLYYq
qYYLeLLeLYYq
..qYLLLLYq..
.qYqqLLqqYq.
.qq.oSso.qq.
a...oSso...h
""" + spl_rod + """
....oooo....
...oo..oo...
""", SPL, 12, 18)
G("sparkler_1", """
.....h......
qq...qq...qq
qYq.qYYq.qYq
.qYqqLLqqYq.
..qYLLLLYq..
.qYLeLLeLYq.
.qYLeLLeLYq.
..qYLLLLYq..
.qYqqLLqqYq.
qYq.oSso.qYq
qq..oSso..qq
""" + spl_rod + """
....oooo....
..oo....oo..
""", SPL, 12, 18)

# --- rocket: red nose, white and blue stripes, fins for feet, a lit fuse ------
RKT = {"o": O, "R": C["r3"], "r": C["r2"], "H": C["r4"], "W": C["white"], "C": C["sn1"], "B": C["b2"], "b": C["b1"],
       "Y": C["y3"], "y": C["y1"], "e": C["black"], "f": C["grey2"], "s": C["o2"], "h": C["white"], "g": C["y3"]}
rkt_top = """
.......oo.......
......oRRo......
.....oRHRRo.....
.....oRHRRo.....
....oRHRRRro....
...oRHRRRRrro...
...oooooooooo...
....oWWWWWCo....
....oBBBBBbo....
"""
G("rocket_0", rkt_top + """
....oWeWWeCo....
....oWeWWeCo..s.
....oBBBBBbo.shs
....oWWooWCo..s.
....oBBBBBbo.f..
....oWWWWWCof...
...ooYYYYYyoo...
..oRRoooooorRo..
..oRro....orro..
..ooo......ooo..
""", RKT, 16, 19)
G("rocket_1", rkt_top + """
....oWeWWeCo.s.s
....oWeWWeCo..h.
....oBBBBBbo.s.s
....oWWooWCo..f.
....oBBBBBbo.f..
....oWWWWWCof...
...ooYYYYYyoo...
..oRRoooooorRo..
.oRro.....orro..
.ooo.......ooo..
""", RKT, 16, 19)


def rocket_fly(ang, frame):
    """The rocket in flight, nose toward `ang` (radians, screen coordinates: y grows downward). Painted
    from its shape, so every heading keeps the light on the top-left."""
    N = 24
    ca, sa = math.cos(ang), math.sin(ang)
    img = blank(N, N)
    # which long side of the body is in shade: the one whose normal points away from the top-left light
    shade_sign = 1 if (-sa * 0.7 + ca * 0.7) > 0 else -1     # normal of the +v side is (-sa, ca); light comes from (-1,-1)

    def uv(x, y):
        dx, dy = x + 0.5 - N / 2.0, y + 0.5 - N / 2.0
        return dx * ca + dy * sa, -dx * sa + dy * ca

    for y in range(N):
        for x in range(N):
            u, v = uv(x, y)
            av = abs(v)
            c = None
            lit = v * shade_sign < 0
            if -4.5 <= u < 3.0 and av <= 3.0:                  # the tube: white and blue bands
                band = int(math.floor((u + 4.5) / 1.5)) % 2
                if band == 0:
                    c = C["white"] if (v * shade_sign < 1.6) else C["sn1"]
                else:
                    c = C["b2"] if (v * shade_sign < 1.6) else C["b1"]
            elif -5.6 <= u < -4.5 and av <= 3.0:               # gold collar
                c = C["y3"] if lit else C["y1"]
            elif 3.0 <= u <= 8.2 and av <= 3.9 * (1 - (u - 3.0) / 5.4):   # nose cone
                c = C["r3"]
                if v * shade_sign > 1.2:
                    c = C["r2"]
                elif v * shade_sign < -0.6 and u < 6.2:
                    c = C["r4"]
            elif -8.0 <= u < -4.5 and 3.0 < av <= 3.0 + (-4.5 - u) * 0.75:   # fins
                c = C["r3"] if lit else C["r2"]
            if c:
                put(img, x, y, c)
    img = outline(img)
    # the exhaust: not outlined, it glows
    ln = 6.4 if frame == 0 else 4.6
    for y in range(N):
        for x in range(N):
            if img.getpixel((x, y))[3]:
                continue
            u, v = uv(x, y)
            t = (-5.6 - u) / ln
            if 0 <= t <= 1:
                w = 2.6 * (1 - t) + (0.5 if frame == 1 and t < 0.5 else 0)
                if abs(v) <= w:
                    put(img, x, y, C["y4"] if abs(v) <= w * 0.45 and t < 0.6 else C["y3"] if abs(v) <= w * 0.8 else C["o2"])
    # one determined eye, on the lit side
    ex, ey = N / 2.0 + 1.3 * ca - (-1.1 * shade_sign) * sa, N / 2.0 + 1.3 * sa + (-1.1 * shade_sign) * ca
    put(img, int(ex), int(ey), C["black"])
    return img


for _d in range(8):
    for _f in range(2):
        sh.add_img("rocket_fly%d_%d" % (_d, _f), rocket_fly(_d * math.pi / 4, _f), anchor=(12, 12))

# --- fountain: a paper cone that throws sparks out of its top ------------------
FTN = {"o": O, "V": C["v2"], "v": C["v1"], "H": C["v3"], "Y": C["y3"], "y": C["y1"], "R": C["k1"], "r": C["k0"],
       "W": C["white"], "e": C["black"], "h": C["white"], "g": C["y3"], "a": C["o2"], "k": C["k2"], "t": "#3fc4b4"}
ftn_body = """
......oooo......
.....oYYYyo.....
.....oHVVvo.....
....oVHVVVvo....
....oHVVYVvo....
...oVHVVVVVvo...
...oHWeVVeWvo...
..oVHWeVVeWVvo..
..oHVVVVVVVVvo..
.oVHVYVooVVVVvo.
.oYYYYYYYYYYYyo.
.oRRRRRRRRRRRro.
..oooooooooooo..
"""
G("fountain_0", """
.....g..h.......
...a..g..g..k...
..t...hgh....t..
......gYh.......
.......hg.......
""" + ftn_body + """
...oo......oo...
..ooo......ooo..
""", FTN, 16, 20)
G("fountain_1", """
....k.h..g......
..g...g.h..a....
.t....ghg.....t.
.......Yg.......
.......gh.......
""" + ftn_body + """
..oo........oo..
.ooo........ooo.
""", FTN, 16, 20)

# --- the fountain's thrown spark: a hot pink ember, so nobody takes it for a gold courage mote ---
FSP = {"h": C["white"], "K": C["k2"], "k": C["k1"], "a": C["o2"]}
G("fw_spark_0", """
a.......
..kKKk..
.kKhhKk.
.KhhhhK.
.KhhhhK.
.kKhhKk.
..kKKk..
.......a
""", FSP, 8, 8, anchor=(4, 4))
G("fw_spark_1", """
.......a
..kkkk..
.kKKKKk.
.kKhhKk.
.kKhhKk.
.kKKKKk.
..kkkk..
a.......
""", FSP, 8, 8, anchor=(4, 4))


# --- fw_burst: a soft, silent burst of coloured lights ------------------------
def fw_burst(frame, cols):
    """cols: list of (bright, dim) pairs, dealt round the ring."""
    N = 24
    img = blank(N, N)
    c0 = N / 2.0
    n = 8

    def at(r, i, off=0.0, droop=0.0):
        a = (i + off) * math.tau / n - math.pi / 2
        return int(math.floor(c0 + math.cos(a) * r)), int(math.floor(c0 + math.sin(a) * r * 0.92 + droop))

    W = C["white"]
    if frame == 0:
        for (x, y) in ((11, 10), (12, 10), (10, 11), (11, 11), (12, 11), (13, 11), (10, 12), (11, 12), (12, 12), (13, 12), (11, 13), (12, 13)):
            put(img, x, y, W)
        for (x, y) in ((11, 9), (12, 9), (9, 11), (9, 12), (14, 11), (14, 12), (11, 14), (12, 14), (10, 10), (13, 10), (10, 13), (13, 13)):
            put(img, x, y, cols[0][0])
    elif frame == 1:
        for (x, y) in ((11, 11), (12, 11), (11, 12), (12, 12)):
            put(img, x, y, W)
        for i in range(n):
            b, d = cols[i % len(cols)]
            x, y = at(5.0, i)
            for (dx, dy) in ((0, 0), (1, 0), (0, 1), (1, 1)):
                put(img, x + dx - (1 if x >= c0 else 0) + (1 if x >= c0 else 0) - 0, y + dy, b)
            x2, y2 = at(2.6, i, 0.5)
            put(img, x2, y2, d)
    elif frame == 2:
        for i in range(n):
            b, d = cols[i % len(cols)]
            x, y = at(8.4, i)
            put(img, x, y, W)
            for (dx, dy) in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                put(img, x + dx, y + dy, b)
            x2, y2 = at(5.2, i)
            put(img, x2, y2, d)
            x3, y3 = at(6.6, i, 0.5)
            put(img, x3, y3, cols[(i + 1) % len(cols)][1])
    else:
        for i in range(n):
            b, d = cols[i % len(cols)]
            x, y = at(10.2, i, 0, 1.2)
            put(img, x, y, b)
            x2, y2 = at(8.2, i, 0.12, 1.6)
            put(img, x2, y2, d)
            if i % 2 == 0:
                x3, y3 = at(9.0, i, 0.5, 1.4)
                put(img, x3, y3, cols[(i + 1) % len(cols)][1])
    return img


BURSTS = {
    "fw_burst": [(C["y3"], C["y1"]), (C["k2"], C["k0"]), ("#7fe6d2", "#2a9d9a")],          # gold, pink and teal together
    "fw_burst_b": [(C["k2"], C["k0"]), (C["v3"], C["v1"]), (C["y4"], C["y2"])],             # pink and violet
    "fw_burst_c": [("#7fe6d2", "#2a9d9a"), (C["b3"], C["b1"]), (C["y4"], C["y2"])],         # teal and blue
}
for _name, _cols in BURSTS.items():
    for _f in range(4):
        sh.add_img("%s_%d" % (_name, _f), fw_burst(_f, _cols), anchor=(12, 12))


# ---------------------------------------------------------------------------
# checks, previews
# ---------------------------------------------------------------------------
def _req():
    r = {}
    for n in ("vet_floor_0", "vet_floor_1", "vet_floor_2", "vet_wall_face", "vet_wall_top", "vet_poster",
              "sticker_brave", "turkey", "vet_cone", "sticker"):
        r[n] = (16, 16)
    r.update({"vet_bench": (32, 16), "vet_plant": (16, 24), "vet_scale_prop": (24, 16),
              "treat_jar": (16, 24), "treat_jar_open": (16, 24)})
    for base, size in (("cone", (16, 16)), ("clipper", (16, 16)), ("thermo", (12, 16)), ("pill", (12, 12)),
                       ("pill_half", (8, 8)), ("scale", (24, 16)), ("boss_cone", (64, 64))):
        r[base + "_0"] = size
        r[base + "_1"] = size
    # Festival night. A kind's two walking frames are <kind>_0 and <kind>_1 (delve.js resolveArt);
    # the rocket also has eight headings in flight, rocket_fly<0..7>_<0|1>, 0 = east, clockwise by 45 degrees.
    for base, size in (("sparkler", (12, 18)), ("rocket", (16, 19)), ("fountain", (16, 20)), ("fw_spark", (8, 8))):
        r[base + "_0"] = size
        r[base + "_1"] = size
    for d in range(8):
        for f in range(2):
            r["rocket_fly%d_%d" % (d, f)] = (24, 24)
    for base in ("fw_burst", "fw_burst_b", "fw_burst_c"):
        for f in range(4):
            r["%s_%d" % (base, f)] = (24, 24)
    return r


REQUIRED = _req()
TILES = ("vet_floor_0", "vet_floor_1", "vet_floor_2", "vet_wall_face", "vet_wall_top")


def check():
    have = {n: im for n, im, _ in sh.sprites}
    for n, size in REQUIRED.items():
        assert n in have, "missing sprite %s" % n
        assert have[n].size == size, "%s is %s, expected %s" % (n, have[n].size, size)
    for n, im in have.items():
        alphas = set(a for (_, a) in im.getchannel("A").getcolors())
        assert alphas <= {0, 255}, "%s has semi-transparent pixels" % n
        assert im.getbbox() is not None, "%s is empty" % n
    for n in TILES:
        assert set(a for (_, a) in have[n].getchannel("A").getcolors()) == {255}, "%s has holes" % n
    extras = sorted(set(have) - set(REQUIRED))
    print("delve2: %d required sprites ok, extras: %s" % (len(REQUIRED), ", ".join(extras) or "none"))


def floor_at(x, y):
    return sh.get(("vet_floor_0", "vet_floor_0", "vet_floor_1", "vet_floor_0", "vet_floor_2")[(x * 7 + y * 3 + x * y) % 5])


def previews():
    bg = MINT["m"]
    sh.preview(scale=6, bg=bg, names=[n for n in sh.names() if not n.startswith("boss")])
    en = [n for n in sh.names() if n.rsplit("_", 1)[0] in ("cone", "clipper", "thermo", "pill", "pill_half", "scale")]
    sh.preview(names=en, path=os.path.join(PV, "enemies.png"), scale=8, bg=bg, cols=6)
    sh.preview(names=["vet_bench", "vet_plant", "vet_poster", "vet_scale_prop", "treat_jar", "treat_jar_open",
                      "sticker_brave"], path=os.path.join(PV, "props.png"), scale=8, bg=bg, cols=4)
    sh.preview(names=["boss_cone_0", "boss_cone_1"], path=os.path.join(PV, "boss.png"), scale=8, bg=bg)
    sh.preview(names=["turkey", "vet_cone", "sticker", "sticker_brave"], path=os.path.join(PV, "icons.png"),
               scale=12, cols=4)
    # icons next to the real item sheet
    items = load_sheet("items")
    if items:
        row = blank(16 * 8 + 18, 20, "#5fb04a")
        names = ["cheese", "biscuit", "green_bean", "momo"]
        ims = [items[n] for n in names if n in items] + [sh.get("turkey"), sh.get("vet_cone"), sh.get("sticker")]
        for i, im in enumerate(ims):
            row.alpha_composite(im, (2 + i * 18, 2))
        row.resize((row.width * 8, row.height * 8), Image.NEAREST).convert("RGB").save(os.path.join(PV, "icons_ctx.png"))
    for t in TILES:
        tiled_preview(sh.get(t), os.path.join(PV, "tile_%s.png" % t), n=4, scale=5)
    scene()
    fireworks_previews()


def scene():
    rnd = random.Random(5)
    WT, HT = 20, 12
    def ground(x, y):
        if y == 0:
            return sh.get("vet_wall_top")
        if y == 1:
            return sh.get("vet_wall_face")
        return floor_at(x, y)
    parts = []
    def at(name, x, y):
        parts.append((sh.get(name), x, y))
    at("vet_poster", 3 * 16 + 8, 31); at("vet_poster", 14 * 16 + 8, 31)
    at("vet_bench", 7 * 16, 44); at("vet_bench", 11 * 16, 44)
    at("vet_plant", 24, 46); at("vet_plant", 18 * 16 + 8, 46)
    at("vet_scale_prop", 16 * 16, 60)
    at("boss_cone_0", 232, 150)
    at("treat_jar", 40, 100); at("treat_jar_open", 64, 100); at("sticker_brave", 90, 100)
    kinds = ["cone_0", "cone_1", "clipper_0", "clipper_1", "thermo_0", "thermo_1", "pill_0", "pill_1",
             "pill_half_0", "pill_half_1", "scale_0", "scale_1"]
    for i in range(30):
        at(kinds[i % len(kinds)], rnd.randrange(16, 190), rnd.randrange(110, HT * 16 - 4))
    dog = load_sheet("tibbie")
    if dog:
        parts.append((dog["side_idle"], 150, 100))
        parts.append((dog["down_idle"], 120, 140))
        parts.append((dog["sit_down"], 280, 100))
    d1 = load_sheet("delve")
    if d1:
        parts.append((d1["bark_ring_1"], 120, 150))
        parts.append((d1["courage_0"], 170, 120)); parts.append((d1["hit_1"], 100, 125))
    scene_preview(os.path.join(PV, "scene.png"), WT, HT, ground, parts, scale=3)


FW_WALK = ["sparkler_0", "sparkler_1", "rocket_0", "rocket_1", "fountain_0", "fountain_1", "fw_spark_0", "fw_spark_1"]
FW_FLY = ["rocket_fly%d_%d" % (d, f) for f in range(2) for d in range(8)]
FW_BURST = ["%s_%d" % (b, f) for b in ("fw_burst", "fw_burst_b", "fw_burst_c") for f in range(4)]
CAVE_BG = "#342d4b"     # the cave floor's base colour: the fireworks only ever stand on it


def fireworks_previews():
    """The fireworks at 8x (to draw by) and at 2x (how they read in the game), and a cave room with a tibbie."""
    for names, tag, cols in ((FW_WALK, "walk", 8), (FW_FLY, "fly", 8), (FW_BURST, "burst", 4)):
        for scale in (8, 2):
            sh.preview(names=names, path=os.path.join(PV, "fireworks_%s_%dx.png" % (tag, scale)), scale=scale,
                       bg=CAVE_BG, cols=cols)
    d1 = load_sheet("delve")
    dog = load_sheet("tibbie")
    if not d1:
        return
    rnd = random.Random(11)
    WT, HT = 20, 12

    def ground(x, y):
        if y == 0:
            return d1["wall_top"]
        if y == 1:
            return d1["wall_face"]
        return d1[("floor_0", "floor_0", "floor_1", "floor_0", "floor_2")[(x * 7 + y * 3 + x * y) % 5]]

    parts = []

    def at(im, x, y):
        parts.append((im, x, y))

    def mid(name, x, y):       # a centre-anchored sprite, placed by its middle
        im = sh.get(name)
        parts.append((im, x, y + im.height // 2))

    at(d1["torch_0"], 4 * 16 + 8, 31); at(d1["torch_1"], 15 * 16 + 8, 31)
    for i in range(5):         # a string of sparklers
        at(sh.get("sparkler_%d" % (i & 1)), 30 + i * 15, 78 + (4 if i & 1 else 0))
    at(sh.get("rocket_0"), 60, 130); at(sh.get("rocket_1"), 250, 80); at(sh.get("rocket_0"), 285, 160)
    at(sh.get("fountain_0"), 200, 70); at(sh.get("fountain_1"), 120, 170)
    for i, a in enumerate((-0.9, -0.45, 0.0, 0.45, 0.9)):   # a fountain's fan, on its way out
        mid("fw_spark_%d" % (i & 1), int(200 + math.sin(a) * 34), int(70 + math.cos(a) * 34 * 0.9))
    mid("rocket_fly0_0", 150, 150); mid("rocket_fly1_1", 215, 125); mid("rocket_fly6_0", 95, 110); mid("rocket_fly3_1", 270, 120)
    mid("fw_burst_1", 40, 150); mid("fw_burst_b_2", 170, 100); mid("fw_burst_c_3", 300, 60); mid("fw_burst_0", 240, 170)
    for n in ("cracker_0", "spark_0", "cloud_0", "mailbag_0", "hairdryer_0", "umbrella_0"):
        at(d1[n], rnd.randrange(20, 300), rnd.randrange(60, HT * 16 - 6))
    if dog:
        at(dog["down_idle"], 160, 120)
        at(dog["side_idle"], 135, 128)
    for scale in (3, 1):
        scene_preview(os.path.join(PV, "fireworks_scene_%dx.png" % scale), WT, HT, ground, parts, scale=scale)


sh.save(preview=False)
check()
previews()
print("ok", len(sh.names()))
