"""Little Lions: the `delve` sheet (the Dream Caves action mode).

Cave tiles, props, the Jitters (enemies), bosses, effects and pickups.
Run:  python3 tools/tibbies/art_delve.py
"""
import math
import os
import random
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from px import *  # noqa: E402,F401
from PIL import Image, ImageDraw  # noqa: E402

sh = Sheet("delve")
PV = os.path.join(PREVIEW_DIR, "delve")
os.makedirs(PV, exist_ok=True)

O = C["outline"]

# Cave rock ramp: cool grey-purple, deliberately dark and close in value so
# that gold dogs and bright Jitters pop against it.
K = {
    "k0": "#1d182a",  # cracks, deep shadow
    "k1": "#2b2540",
    "k2": "#342d4b",  # floor base
    "k3": "#3d3556",
    "k4": "#4a4166",  # pebble light
    "k5": "#5d5380",  # wall face light
    "k6": "#776c9c",  # wall lip highlight
    "k7": "#958bb8",
}
# glowing teal crystal ramp
TEAL = {"t0": "#12404f", "t1": "#1b7480", "t2": "#2eb3a8", "t3": "#6fe6cf", "t4": "#d8fff4"}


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


def paste(dst, src, x=0, y=0):
    sx, sy = max(-x, 0), max(-y, 0)
    dst.alpha_composite(src, (max(x, 0), max(y, 0)), (sx, sy))
    return dst


def wput(img, x, y, color):
    put(img, x % img.width, y % img.height, color)


def draw(img):
    return ImageDraw.Draw(img)


def hexc(h):
    return rgba(h)


# ---------------------------------------------------------------------------
# cave ground tiles (seamless)
# ---------------------------------------------------------------------------
def walk_blob(img, rnd, n, color, lo=3, hi=6):
    """Chunky patches: a short random walk that stamps 2x1 / 2x2 bricks."""
    for _ in range(n):
        x, y = rnd.randrange(16), rnd.randrange(16)
        for _ in range(rnd.randint(lo, hi) // 2 + 1):
            wput(img, x, y, color); wput(img, x + 1, y, color)
            if rnd.random() < 0.6:
                wput(img, x, y + 1, color); wput(img, x + 1, y + 1, color)
            dx, dy = rnd.choice(((2, 0), (-2, 0), (1, 1), (-1, 1), (2, 1)))
            x += dx
            y += dy


def pebble(img, x, y, kind=0):
    if kind == 0:  # 2x2 pebble
        wput(img, x, y, K["k4"]); wput(img, x + 1, y, K["k4"])
        wput(img, x, y + 1, K["k3"]); wput(img, x + 1, y + 1, K["k3"])
        wput(img, x, y + 2, K["k1"]); wput(img, x + 1, y + 2, K["k1"]); wput(img, x + 2, y + 1, K["k1"])
    elif kind == 1:  # 3x2 pebble
        wput(img, x, y, K["k4"]); wput(img, x + 1, y, K["k4"]); wput(img, x + 2, y, K["k3"])
        wput(img, x, y + 1, K["k4"]); wput(img, x + 1, y + 1, K["k3"]); wput(img, x + 2, y + 1, K["k3"])
        for i in range(3):
            wput(img, x + i + 1, y + 2, K["k1"])
        wput(img, x + 3, y + 1, K["k1"])
    else:  # speck
        wput(img, x, y, K["k4"]); wput(img, x, y + 1, K["k1"])


def crack(img, x, y, steps, rnd):
    for _ in range(steps):
        wput(img, x, y, K["k1"])
        x += 1
        y += rnd.choice((0, 0, 1, -1))


def cave_floor(seed, pebbles, cracks=0):
    rnd = random.Random(seed)
    img = blank(16, 16, K["k2"])
    walk_blob(img, rnd, 4, K["k3"], 4, 8)
    walk_blob(img, rnd, 3, K["k1"], 2, 4)
    for (x, y, kind) in pebbles:
        pebble(img, x, y, kind)
    for (x, y, n) in ([] if not cracks else cracks):
        crack(img, x, y, n, rnd)
    return img


floor_0 = cave_floor(3, [(3, 4, 2), (11, 10, 0)])
floor_1 = cave_floor(8, [(9, 3, 1), (3, 11, 2), (13, 13, 2)])
floor_2 = cave_floor(21, [(5, 8, 0), (12, 2, 2)], cracks=[(8, 12, 5)])
sh.add_img("floor_0", floor_0)
sh.add_img("floor_1", floor_1)
sh.add_img("floor_2", floor_2)

# moss: floor with soft cushions of dim teal-green moss
MOSS = ["#22443d", "#2c5c47", "#3a774f", "#4c9159"]
floor_moss = cave_floor(5, [(12, 13, 2)])
for (cx, cy, rx, ry) in ((5.0, 5.0, 4.2, 2.8), (8.5, 7.5, 3.4, 2.4), (12.5, 13.0, 2.0, 1.4)):
    pts = set()
    for y in range(-4, 20):
        for x in range(-4, 20):
            if ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1.0:
                pts.add((x % 16, y % 16))
    for (x, y) in pts:
        c = MOSS[1]
        if ((x, (y - 1) % 16) not in pts) or (((x - 1) % 16, y) not in pts and ((x, (y - 2) % 16) not in pts)):
            c = MOSS[2]
        if ((x, (y + 1) % 16) not in pts):
            c = MOSS[0]
        put(floor_moss, x, y, c)
for (x, y) in ((3, 4), (6, 5), (10, 7), (12, 12)):
    put(floor_moss, x, y, MOSS[3])
sh.add_img("floor_moss", floor_moss)

# crystal floor: a few small glowing teal shards growing out of the floor
floor_crystal = cave_floor(13, [(12, 3, 2)])
_cr = gimg("""
................
................
....W...........
...WTt..........
...WTt..........
...TTtd.W.......
..kTttdkTt......
...kkkkTTt......
.......ktdk.....
...........W....
..........WTt...
..W.......TTt...
.WTt.....kTtdk..
.TTt......kkk...
.ktdk...........
................
""", {"W": TEAL["t4"], "T": TEAL["t3"], "t": TEAL["t2"], "d": TEAL["t1"], "k": K["k0"]}, 16, 16, "floor_crystal")
paste(floor_crystal, _cr)
sh.add_img("floor_crystal", floor_crystal)


wall_face = gimg("""
6666666666666666
5555455555545555
4443254444432544
4443254454443254
4444325444443254
4544325444432544
4443254444432544
4432544444325444
4432544344325444
4443254444432544
4444325444443254
4444325444443254
4443254444432544
3332233333322333
2222222222222222
1111111111111111
""", {"1": "#25233f", "2": "#343357", "3": "#41416c", "4": "#4f4f80", "5": "#626297", "6": "#8585b8"}, 16, 16, "wall_face")
sh.add_img("wall_face", wall_face)


def make_wall_top():
    rnd = random.Random(9)
    img = blank(16, 16, K["k0"])
    walk_blob(img, rnd, 5, K["k1"], 3, 7)
    for (x, y) in ((2, 3), (10, 6), (6, 12), (13, 13)):
        wput(img, x, y, K["k2"]); wput(img, x + 1, y, K["k2"]); wput(img, x, y + 1, K["k1"])
    return img


sh.add_img("wall_top", make_wall_top())


def make_pit():
    rnd = random.Random(2)
    img = blank(16, 16, "#0f0b17")
    walk_blob(img, rnd, 3, "#151020", 3, 6)
    return img


sh.add_img("pit", make_pit())

# extra: the north lip of a pit (floor edge dropping into the dark)
pit_top = make_pit()
for x in range(16):
    put(pit_top, x, 0, K["k4"])
    put(pit_top, x, 1, K["k3"])
    put(pit_top, x, 2, K["k2"] if x % 5 else K["k1"])
    put(pit_top, x, 3, K["k1"])
    put(pit_top, x, 4, K["k1"] if x % 3 else K["k0"])
    put(pit_top, x, 5, K["k0"])
    if x % 4 == 1:
        put(pit_top, x, 6, K["k0"])
sh.add_img("pit_top", pit_top)

# ---------------------------------------------------------------------------
# props
# ---------------------------------------------------------------------------
G("stairs_down", """
oooooooooooooooo
o66666666666666o
o60000000000006o
o60000000000005o
o61111111111115o
o61111111111115o
o62222222222225o
o63333333333335o
o62222222222225o
o64444444444445o
o65555555555555o
o64444444444445o
o66666666666665o
o67777777777775o
o66666666666665o
oooooooooooooooo
""", {"o": K["k0"], "0": "#0f0b17", "1": K["k0"], "2": K["k1"], "3": K["k2"], "4": K["k3"],
      "5": K["k4"], "6": K["k5"], "7": K["k6"]}, 16, 16)

CHEST = {"o": O, "L": C["wd3"], "M": C["wd2"], "D": C["wd1"], "Y": C["y2"], "y": C["y1"],
         "h": C["y4"], "3": C["y3"], "W": C["white"], "k": C["wd0"]}
G("chest", """
................
................
................
..oooooooooooo..
.oLLYLLLLLLYLLo.
oLLLYLLLLLLYLLLo
oMMMYMMMMMMYMMMo
oMMMyMMMMMMyMMDo
oooooooYYooooooo
oYYYYYYhyYYYYYyo
oMMMYMMooMMYMMDo
oMMMYMMMMMMYMMDo
oMMMYMMMMMMYMMDo
oDDDyDDDDDDyDDDo
oDDDyDDDDDDyDDDo
oooooooooooooooo
""", CHEST, 16, 16)
G("chest_open", """
................
..oooooooooooo..
.oDDyDDDDDDyDDo.
.okkykkkkkkykko.
.okkykkkkkkykko.
.oDDyDDDDDDyDDo.
.oooooooooooooo.
oo3h33W33h33W3oo
oYh3Y3h3YY3hY3yo
oooooooYYooooooo
oYYYYYYhyYYYYYyo
oMMMYMMooMMYMMDo
oMMMYMMMMMMYMMDo
oMMMYMMMMMMYMMDo
oDDDyDDDDDDyDDDo
oooooooooooooooo
""", CHEST, 16, 16)

CRY = {"o": TEAL["t0"], "W": TEAL["t4"], "T": TEAL["t3"], "t": TEAL["t2"], "d": TEAL["t1"],
       "k": K["k0"], "S": K["k5"], "s": K["k4"], "r": K["k3"]}
crystal_txt = """
................
.......oo.......
......oWto......
......oWtto.....
.....oWTttdo....
.....oWTttdo....
.....oWTttdo....
.....oWTttdo.o..
.....oWTttdooto.
..o..oWTttdoTtdo
.oWo.oWTttdoTtdo
.oWto.oTttdoTtdo
oWTtdooTttdoTtdo
oWTtdooTttdoTtdo
oWTtdooTttdoTtdo
oWTtdooTttdoTtdo
oTTtdooTttdoTtdo
oTttdooTttdotddo
kotddooTttdoddok
kSSsskksSSskSssk
kSSsssSSsssssssk
ksssrrsssssrrrrk
.krrrrrrrrrrrrk.
..kkkkkkkkkkkk..
"""
cr0 = G("crystal_0", crystal_txt, CRY, 16, 24)
cr1 = recolor(cr0, {TEAL["t2"]: TEAL["t3"], TEAL["t1"]: TEAL["t2"], TEAL["t3"]: TEAL["t4"]})
for (x, y) in ((3, 6), (13, 4)):   # sparkles
    put(cr1, x, y, C["white"])
    for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
        put(cr1, x + dx, y + dy, TEAL["t3"])
sh.add_img("crystal_1", cr1)

G("stalagmite", """
................
................
........oo......
.......oHMo.....
.......oLMo.....
.......oLMDo....
......oHMMDo....
......oLMMDo....
......oLLMDo....
.....oHLMMDDo...
.....oLMMMDDo...
......oLMMDo....
.....oHLMMDDo...
....oLLMMMDDo...
....oLMMMMDDDo..
..o.oLLMMMDDDo..
.oHooLMMMMMDDo..
.oLMoLLMMMDDDDo.
oHLMDoLMMMMDDDo.
oLMMDoLMMMMDDDDo
oLMMDDoMMMMDDDDo
oLMMMDDMMMDDDDDo
oMMDDDDDDDDDDDDo
.oooooooooooooo.
""", {"o": K["k0"], "H": K["k7"], "L": K["k6"], "M": K["k5"], "D": K["k4"]}, 16, 24)

TORCH = {"O": C["o1"], "y": C["o2"], "Y": C["y3"], "W": C["y4"], "o": O, "I": C["grey2"],
         "i": C["grey1"], "L": C["wd3"], "D": C["wd1"], "r": C["r3"]}
G("torch_0", """
................
.......O........
......OyO.......
......OyyO......
.....OyYyO......
.....OyYYyO.....
....OyYWYyO.....
....OyYWWYyO....
....OyYWWYyO....
...ooOyYYyOoo...
...oIIIIIIiio...
....oIIIIiio....
.....oooooo.....
......oLDo......
......oLDo......
......oLDo......
......oLDo......
......oLDo......
......oLDo......
......oLDo......
......oLDo......
......oLDo......
.....ooLDoo.....
.....oooooo.....
""", TORCH, 16, 24)
G("torch_1", """
.........O......
........OyO.....
.......OyyO.....
......OyYyO.....
......OyYYyO....
.....OyYWYyO....
....OyYWWYyO....
....OyYWWYyO....
....OyYYWYyO....
...ooOyYYyOoo...
...oIIIIIIiio...
....oIIIIiio....
.....oooooo.....
......oLDo......
......oLDo......
......oLDo......
......oLDo......
......oLDo......
......oLDo......
......oLDo......
......oLDo......
......oLDo......
.....ooLDoo.....
.....oooooo.....
""", TORCH, 16, 24)

# ---------------------------------------------------------------------------
# The Jitters
# ---------------------------------------------------------------------------
EYE = {"o": O, "W": C["white"], "e": C["black"]}

# --- mini balloon: red, cream belt, frowny face ---------------------------
BAL = dict(EYE, L=C["r4"], R=C["r3"], d=C["r2"], h=C["k3"], Y=C["y3"], C=C["cream"], c=C["pl1"],
           b=C["wd3"], B=C["wd2"], k=C["wd1"])
bal_env = gimg("""
.....oooooo.....
...ooCLLRRCoo...
..oLCLLRRRRCRo..
.oLCLhRRRRRRCRo.
.oLCLRRRRRRRCdo.
oLCLRRRRRRRRRCdo
oLCooRRRRRRooCdo
oLCRRooRRooRRCdo
oRCWWeRRRReWWCdo
oRCWWeRRRReWWCdo
oRCRRRRRRRRRRCdo
.oRCRRooooRRCdo.
.oRCRoRRRRoRCdo.
..oCCCCCCCCCco..
..oCCCCCCCCcco..
...oRRRRRRRdo...
....oRRRRRdo....
.....oooooo.....
""", BAL, 16, 18, "bal_env")
bal_basket = gimg("""
....oooooooo....
....obBbBbBo....
....oBbBbBko....
.....oooooo.....
""", BAL, 16, 4, "bal_basket")


def mini_balloon(frame):
    img = blank(16, 24)
    ey = 1 if frame == 0 else 0
    for y in range(ey + 17, 20):
        put(img, 5, y, C["wd1"]); put(img, 10, y, C["wd1"])
    paste(img, bal_env, 0, ey)
    paste(img, bal_basket, 0, 20)
    return img


sh.add_img("mini_balloon_0", mini_balloon(0))
sh.add_img("mini_balloon_1", mini_balloon(1))

# --- cracker: pink firecracker with legs and a lit fuse ---------------------
CRK = dict(EYE, K=C["k2"], P=C["k1"], p=C["k0"], Y=C["y3"], y=C["y1"], f=C["grey2"], s=C["o2"],
           h=C["white"])
crk_body = """
.....oooooo.....
....oYYYYYYo....
....oyYYYYyo....
....oKPPPPpo....
....oooPPooo....
....oWePPeWo....
....oWePPeWo....
....oKPPPPpo....
....oKPooPpo....
....oyYYYYyo....
.....oooooo.....
"""
G("cracker_0", """
..........s.....
.........shs....
........f.s.....
""" + crk_body + """
....oo....oo....
...ooo....ooo...
""", CRK, 16, 16)
G("cracker_1", """
.........s.s....
........f.h.....
........fs.s....
""" + crk_body + """
...ooo....oo....
..........ooo...
""", CRK, 16, 16)

# --- spark: lime firework spark ------------------------------------------------
SPK = {"o": C["p1"], "G": C["g3"], "L": "#f4ffc8", "e": C["black"]}
G("spark_0", """
.....oo.....
....oGGo....
.oo.oGGo.oo.
.oGooLLooGo.
..oGLLLLGo..
oGGLeLLeLGGo
oGGLeLLeLGGo
..oGLLLLGo..
.oGooLLooGo.
.oo.oGGo.oo.
....oGGo....
.....oo.....
""", SPK, 12, 12)
G("spark_1", """
............
oo...oo...oo
oGo.oGGo.oGo
.oGooLLooGo.
..oGLLLLGo..
.oGLeLLeLGo.
.oGLeLLeLGo.
..oGLLLLGo..
.oGooLLooGo.
oGo.oGGo.oGo
oo...oo...oo
............
""", SPK, 12, 12)

# --- vacuum: upright vacuum with glaring headlight eyes -------------------------
VAC = {"o": O, "S": C["s4"], "s": C["s2"], "T": "#4fd1c0", "t": "#2a9d9a", "d": "#1d6f78",
       "h": "#c9fff2", "Y": C["y3"], "y": C["y2"], "H": C["white"], "C": C["cream"], "c": C["pl1"], "e": C["black"]}
vac0 = G("vacuum_0", """
..............oooo......
............ooeeeeo.....
...........oSsoooo......
..........oSso..........
..........oSso..........
........oooooooo........
.......oTTTTtttdo.......
...ooooTThTTttttdo......
..osssoTThTTttttdo......
..osoooTTTTTttttdo......
..oso.oCCCCCCCCcco......
..oso.oTTTTttttddo......
..oso.oTTTTttttddo......
..oso..otttttdddo.......
..osoooooooooooooooo....
...oSSSSSSSSSSSSSSSSo...
..oSYYooSSSSSSSSooYYSo..
..oSYYYYooSSSSooYYYYSo..
..oSYHHYYosSSsoYYHHYSo..
..osyYYYYossssoYYYYyso..
..osooooooooooooooooso..
..osoCoCoCoCoCoCoCoCso..
..oooooooooooooooooooo..
...oo..............oo...
""", VAC, 24, 24)
vac1 = rows_shift(vac0, 0, 13, 1)
for x in range(5, 20):   # teeth chatter
    c = vac1.getpixel((x, 21))
    put(vac1, x, 21, C["cream"] if c[:3] == rgba(O)[:3] else O)
sh.add_img("vacuum_1", vac1)

# --- cloud: grumpy thundercloud --------------------------------------------------
CLD = {"o": "#2a2c4a", "H": "#d5dcf0", "L": "#a9b3d4", "M": "#7f89b0", "D": "#5a6390",
       "Y": C["y3"], "y": C["y2"], "W": C["white"]}
cloud_txt = """
........oooo............
......ooHHHHoo..oooo....
....ooHHHLLLLLooHLLLo...
...oHHLLLLLLLLLLLLLLLo..
..oHHLLLLLLLLLLLLLLLLMo.
oHLLLooLLLLLLLLLLooLMMMo
oLLLLLLooLLLLLLooLLMMMMo
oLLLLLYYoLLLLLLoYYLMMMDo
oLMMMMYYMMMMMMMMYYMMMDDo
.oMMMMMMMoooooMMMMMMDDo.
.oMDDMMMoMMMMMoMMDDDDDo.
..ooDDDDDDDDDDDDDDDDoo..
....oooooooooooooooo....
"""
cloud_body = gimg(cloud_txt, CLD, 24, 13, "cloud_body")


def cloud(frame):
    img = blank(24, 16)
    if frame == 0:
        paste(img, cloud_body, 0, 0)
        for (x, y) in ((12, 12), (13, 12), (11, 13), (12, 13), (11, 14), (12, 14), (13, 14), (12, 15)):
            put(img, x, y, C["y3"])
    else:
        paste(img, cloud_body, 0, 1)
        for (x, y) in ((6, 14), (6, 15), (17, 14), (17, 15)):
            put(img, x, y, C["w3"])
    return img


sh.add_img("cloud_0", cloud(0))
sh.add_img("cloud_1", cloud(1))

# --- squirrel: cheeky shadow-squirrel ---------------------------------------------
SQ = {"o": O, "V": "#8a5cc0", "v": "#b88ae0", "D": "#5d3d94", "Y": C["y3"], "e": C["black"],
      "n": C["k2"], "L": "#cdb0ee"}
G("squirrel_0", """
..oooo..........
.oVVVVo...o..o..
oVVvvVVo.oVooVo.
oVvvVVVo.oVVVVVo
oVvVoVVooVVVYeVo
oVVVooVVoVVVYeVo
.oVVVoVVoVVVVVVn
.oVVVooVVVVVVVo.
..oVVVoVVVVLLo..
..oVVVoVVVLLo...
...oVVoVVVLLVo..
...oVVoVVVLLoo..
....oooVVVVLo...
.....oVVVVVVo...
.....oVVoVVVVo..
.....oooooooo...
""", SQ, 16, 16)
G("squirrel_1", """
................
..oooo....o..o..
.oVVVVo..oVooVo.
oVVvvVVo.oVVVVVo
oVvvVVVooVVVYeVo
oVvVoVVVoVVVYeVo
oVVVooVVoVVVVVVn
.oVVVooVVVVVVVo.
..oVVVoVVVVLLo..
..oVVVoVVVLLoo..
...oVVoVVVLLVo..
...oVVoVVVLLo...
....oooVVVVLo...
....oVVVVVVVo...
...oVVVooVVVVo..
...ooooooooooo..
""", SQ, 16, 16)

# --- bathdrop -----------------------------------------------------------------------
DRP = {"o": C["w0"], "L": C["w4"], "B": C["w3"], "D": C["w2"], "h": C["white"], "W": C["white"],
       "e": C["black"]}
G("bathdrop_0", """
.....oo.....
....oLLo....
....oLBo....
...oLLBBo...
...oLBBBo...
..oLLBBBBo..
..oLBBBBBo..
.oLLBBBBBBo.
.oLhBBBBBDo.
oLhooBBooBDo
oLBWeBBeWBDo
oLBWeBBeWBDo
oBBBBBBBBDDo
oBBBBooBBDDo
.oBBBBBBDDo.
..oooooooo..
""", DRP, 12, 16)
G("bathdrop_1", """
............
............
.....oo.....
....oLLo....
...oLLBBo...
...oLBBBo...
..oLLBBBBo..
.oLLBBBBBBo.
.oLhBBBBBDo.
oLhooBBooBDo
oLBWeBBeWBDo
oLBWeBBeWBDo
oBBBBBBBBDDo
oBBBBooBBDDo
oBBBBBBBBDDo
.oooooooooo.
""", DRP, 12, 16)

# --- doorbell -----------------------------------------------------------------------
BEL = dict(EYE, H=C["y4"], Y=C["y3"], y=C["y1"], R=C["r3"], r=C["r2"], w=C["cream"])
bell0 = G("doorbell_0", """
.......oo.......
......oYYo......
.....oooooo.....
....oHHYYYYo....
...oHHYYYYYyo...
...oHYYYYYYyo...
..oHooYYYYooyo..
..oHYWeYYeWYyo..
..oHYWeYYeWYyo..
..oHYYYYYYYYyo..
.oHYYYYooYYYYyo.
oHHYYYYYYYYYYyyo
oooooooooooooooo
....oo.RR.oo....
....oo.Rr.oo....
...ooo....ooo...
""", BEL, 16, 16)
G("doorbell_1", """
w.......oo.....w
.w.....oYYo...w.
.w....oooooo..w.
w....oHHYYYYo..w
...oHHYYYYYyo...
...oHYYYYYYyo...
..oHooYYYYooyo..
..oHYWeYYeWYyo..
..oHYWeYYeWYyo..
..oHYYYYYYYYyo..
.oHYYYYooYYYYyo.
oHHYYYYYYYYYYyyo
oooooooooooooooo
....ooRR..oo....
...ooorR..oo....
..........ooo...
""", BEL, 16, 16)

# --- mailbag ------------------------------------------------------------------------
MB = dict(EYE, S=C["wd3"], H=C["b3"], L=C["b2"], b=C["b1"], D=C["b1"], d=C["b0"],
          Y=C["y3"], r=C["r3"], w=C["pl1"], g=C["grey2"])
mb_top = """
................
........oooooo..
........owwrro..
..oooooooowrro..
..ogWWWWgowwwo..
..oWgWWgWowwwo..
..oWWggWWowwwo..
..oWWWWWWowwwo..
"""
mb_body = """
.oooooooooooooo.
oHHHHHHHHHHHHHLo
oHLLLLLLLLLLLLbo
oHLooLLLLLLooLbo
oLLLWeLLLLeWLLbo
oLLLWeLLLLeWLLbo
oLLLLLLLLLLLLbbo
oDobLLLLLLLbboDo
oDDooooYYooooDDo
oDDDDDoYYoDDDDdo
oDDDDDDooDDDDddo
oDDDDDDDDDDDdddo
.oooooooooooooo.
"""
G("mailbag_0", mb_top + mb_body + """
...oo......oo...
...oo......oo...
..ooo.....ooo...
""", MB, 16, 24)
mb1 = gimg(mb_top + mb_body + """
...oo......oo...
..ooo......oo...
..........ooo...
""", MB, 16, 24, "mailbag_1")
_top = mb1.crop((0, 1, 16, 8))          # the letters hop up a pixel as it stomps
for y in range(0, 8):
    for x in range(16):
        mb1.putpixel((x, y), (0, 0, 0, 0))
mb1.paste(_top, (0, 0))
for x in range(2, 14):                  # keep them attached to the bag
    if _top.getpixel((x, 6))[3]:
        mb1.putpixel((x, 7), _top.getpixel((x, 6)))
sh.add_img("mailbag_1", mb1)

# --- more Jitters: the fly, the skateboard, the umbrella, the hair dryer ------------
# a bottle fly: circles just out of reach, then darts in
FLY = dict(EYE, G="#3f9a78", g="#8fe0b4", R=C["r3"], w="#8fa6bd", X="#e8f4fa")
G("fly_0", """
.ww......ww.
wXXw....wXXw
wXXXw..wXXXw
.wXXXwwXXXw.
..woooooow..
..oGGGGGGo..
.oGRRGGRRGo.
.oGReGGReGo.
.oGGGGGGGGo.
..oGgGGgGo..
...oooooo...
............
""", FLY, 12, 12)
G("fly_1", """
............
............
.www....www.
wXXXw..wXXXw
wXXXwoowXXXw
.wwoGGGGoww.
.oGRRGGRRGo.
.oGReGGReGo.
.oGGGGGGGGo.
..oGgGGgGo..
...oooooo...
............
""", FLY, 12, 12)

# a skateboard: never walks, only rolls, in long straight runs
SK = dict(EYE, R="#2fa7a0", H="#7fe0d2", D="#1c6f72", K="#f2c040", k="#fff0b0", Y=C["y3"])
G("skate_0", """
................
................
................
oo............oo
oRo..........oRo
.oHHHHHHHHHHHHo.
.oRWeRYYYYReWRo.
.oRWeRRRRRReWRo.
.oDDDDDDDDDDDDo.
..oooooooooooo..
..oKo......oKo..
.oKkKo....oKkKo.
.oKKKo....oKKKo.
..ooo......ooo..
""", SK, 16, 14)
G("skate_1", """
................
................
................
oo............oo
oRo..........oRo
.oHHHHHHHHHHHHo.
.oRWeRYYYYReWRo.
.oRWeRRRRRReWRo.
.oDDDDDDDDDDDDo.
..oooooooooooo..
..oKo......oKo..
.oKKKo....oKKKo.
.oKkKo....oKkKo.
..ooo......ooo..
""", SK, 16, 14)

# an umbrella: furled it walks; near the pack it snaps open and is hard to shoo
UM = dict(EYE, P=C["r3"], p=C["r2"], L=C["r4"], Y=C["y3"])
um_shut = G("umbrella_0", """
.....oo.....
....oPPo....
....oLPo....
...oLPPpo...
...oLPPpo...
..oPWePWeo..
..oPWePWeo..
..oLPPPPpo..
..oPPooPpo..
...oPPPpo...
....oYYo....
.....oo.....
.....oo.....
.....oo.oo..
.....ooooo..
......ooo...
""", UM, 12, 16)
sh.add_img("umbrella_1", rows_shift(um_shut, 0, 9, 1))
um_open = G("umbrella_open_0", """
.......oo.......
....oooPPooo....
..ooLLPPPPPPoo..
.oLLPpPPPPpPPPo.
oLPPWePPPPWePPpo
oLPPWePPPPWePPpo
oPPPPPPooPPPPPpo
oPPpPPPPPPPPpPpo
ooPoooPPPPoooPoo
.o.o..oYYo..o.o.
.......oo.......
.......oo.......
.......oo.......
.......oo.oo....
.......ooooo....
........ooo.....
""", UM, 16, 16)
um_open1 = um_open.copy()
for (x, y) in ((1, 9), (3, 9), (12, 9), (14, 9)):
    um_open1.putpixel((x, y), (0, 0, 0, 0))
sh.add_img("umbrella_open_1", um_open1)

# a hair dryer: keeps its distance and blows the pack about
HD = dict(EYE, T="#e07aa8", t="#f6b4d0", D="#a8487a", K="#2b2540", w=C["white"])
HD_ROWS = """
....................
..oooooo............
.otTTTTTo...........
otTTTTTTToooooo.....
oTWeTWeTTTTTTKKo%s
oTWeTWeTTTTTTKKo%s
oTTTooTTToooooo.%s
.oTTTTTTo...........
..oTTTToo...........
...oTTTo............
...oTtTo............
...oTtTo............
...oDDDo............
....ooo.............
"""
G("hairdryer_0", HD_ROWS % ("....", "....", "...."), HD, 20, 14)
G("hairdryer_1", HD_ROWS % (".ww.", "...w", ".ww."), HD, 20, 14)


# ---------------------------------------------------------------------------
# bosses
# ---------------------------------------------------------------------------
RAMP = {
    "red": [C["r4"], C["r3"], C["r2"], C["r1"]],
    "cream": [C["white"], C["cream"], "#ecdcb8", "#cdb893"],
    "gold": [C["y4"], C["y3"], C["y2"], C["y1"]],
    "blue": [C["b3"], C["b2"], C["b1"], C["b0"]],
    "green": [C["g4"], C["g3"], C["g1"], C["g0"]],
}


def mirror_pts(pts, w):
    return [(w - 1 - x, y) for (x, y) in pts]


def boss_balloon(frame):
    W, H = 64, 80
    img = blank(W, H)
    cx = 31.5
    top = 2 - frame
    eq = top + 26
    neck = top + 55

    def hw(y):
        if y < top or y > neck:
            return -1.0
        if y <= eq:
            t = (eq - y) / 26.5
            return 30.5 * math.sqrt(max(0.0, 1 - t * t))
        t = (y - eq) / float(neck - eq)
        return 5 + 25.5 * math.cos(t * math.pi / 2) ** 0.9

    patches = [  # (x0, y0, x1, y1, ramp) relative to top
        (43, 7, 51, 14, "blue"),
        (11, 40, 18, 46, "green"),
        (37, 43, 42, 48, "gold"),
    ]
    keymap = {}
    for y in range(top, neck + 1):
        w = hw(y)
        if w <= 0:
            continue
        for x in range(W):
            u = (x - cx) / w
            if abs(u) > 1:
                continue
            v = (y - top) - 4 * math.sqrt(1 - u * u)
            stripe = int((math.asin(u) / math.pi + 0.5) * 7 * 0.9999)
            if 12 <= v < 35:
                key = "red"
            elif 10 <= v < 12 or 35 <= v < 37:
                key = "gold"
            elif y >= neck - 3:
                key = "gold"
            else:
                key = "cream" if stripe % 2 else "red"
            for (x0, y0, x1, y1, pk) in patches:
                if x0 <= x <= x1 and y0 <= y - top <= y1:
                    key = pk
            nx = u * (w / 30.5)
            ny = (y - eq) / 29.0
            z = math.sqrt(max(0.0, 1 - min(1.0, nx * nx + ny * ny)))
            l = -0.50 * nx - 0.55 * ny + 0.67 * z
            idx = 0 if l > 0.93 else 1 if l > 0.52 else 2 if l > 0.2 else 3
            if key == "red" and idx == 0:
                idx = 0
            put(img, x, y, RAMP[key][idx])
            keymap[(x, y)] = key
    # stitches around patches
    for (x0, y0, x1, y1, pk) in patches:
        for x in range(x0 - 1, x1 + 2):
            for y in (y0 - 1, y1 + 1):
                if (x, y + top) in keymap and (x + y) % 2 == 0:
                    put(img, x, y + top, O)
        for y in range(y0 - 1, y1 + 2):
            for x in (x0 - 1, x1 + 1):
                if (x, y + top) in keymap and (x + y) % 2 == 0:
                    put(img, x, y + top, O)
    d = draw(img)
    # --- face on the red band
    t = top
    for flip in (False, True):
        def P(pts):
            return mirror_pts(pts, W) if flip else pts
        # eye white
        box = P([(16, t + 20), (26, t + 29)])
        xs = sorted(p[0] for p in box)
        d.ellipse([xs[0], t + 20, xs[1], t + 29], fill=hexc(C["white"]), outline=hexc(O))
        # shade under the lid
        pup = P([(21, t + 23), (24, t + 27)])
        xs = sorted(p[0] for p in pup)
        d.rectangle([xs[0], t + 23, xs[1], t + 27], fill=hexc(C["black"]))
        hl = P([(22, t + 24)])[0]
        put(img, hl[0], hl[1], C["white"])
        # furious eyebrow: a fat slanted bar, outer end high, inner end low
        d.polygon(P([(11, t + 13), (14, t + 12), (29, t + 19), (29, t + 23), (26, t + 23), (11, t + 17)]),
                  fill=hexc(O))
        d.line(P([(13, t + 14), (27, t + 20)]), fill=hexc(C["v0"]))
    # gritted-teeth frown
    d.polygon([(24, t + 31), (39, t + 31), (42, t + 37), (21, t + 37)], fill=hexc(C["cream"]), outline=hexc(O))
    for x in (27, 31, 32, 36):
        d.line([(x, t + 32), (x, t + 36)], fill=hexc(O))
    d.line([(23, t + 34), (40, t + 34)], fill=hexc(O))
    for x in range(22, 42):
        if img.getpixel((x, t + 36))[:3] == rgba(C["cream"])[:3]:
            put(img, x, t + 36, C["pl1"])
    put(img, 20, t + 38, O); put(img, 43, t + 38, O)
    # --- basket
    by = 67
    bimg = blank(W, H)
    bd = draw(bimg)
    bd.rectangle([23, by + 1, 40, 78], fill=hexc(C["wd3"]))
    for y in range(by + 3, 79):
        for x in range(23, 41):
            c = C["wd3"] if ((x // 2) + (y // 2)) % 2 == 0 else C["wd2"]
            if x >= 37:
                c = C["wd2"] if ((x // 2) + (y // 2)) % 2 == 0 else C["wd1"]
            put(bimg, x, y, c)
    bd.rectangle([22, by, 41, by + 2], fill=hexc(C["wd4"]))
    bd.line([(22, by + 2), (41, by + 2)], fill=hexc(C["wd2"]))
    # sandbags
    for sx in (19, 42):
        bd.rectangle([sx, by + 4, sx + 2, by + 8], fill=hexc(C["pl1"]))
        bd.line([(sx, by + 8), (sx + 2, by + 8)], fill=hexc(C["pl0"]))
        put(bimg, sx + 1, by + 3, C["wd1"])
    # burner + flame
    bd.rectangle([29, by - 4, 34, by - 2], fill=hexc(C["grey2"]))
    bd.line([(29, by - 2), (34, by - 2)], fill=hexc(C["grey1"]))
    fl = [(31, by - 5), (32, by - 5), (31, by - 6), (32, by - 6), (31, by - 7), (32, by - 7), (30, by - 5), (33, by - 5)]
    if frame == 1:
        fl += [(31, by - 8), (32, by - 8), (32, by - 9), (30, by - 6), (33, by - 6)]
    else:
        fl += [(31, by - 8)]
    for (x, y) in fl:
        put(bimg, x, y, C["o2"])
    for (x, y) in ((31, by - 5), (32, by - 5), (31, by - 6), (32, by - 6)) + (((32, by - 7),) if frame else ()):
        put(bimg, x, y, C["y4"])
    img.alpha_composite(bimg)
    img = outline(img)
    d = draw(img)
    # ropes (after the outline so they stay thin)
    for (x0, x1) in ((27, 24), (36, 39)):
        d.line([(x0, neck + 2), (x1, by - 1)], fill=hexc(C["wd1"]))
    for x0 in (29, 34):
        d.line([(x0, neck + 2), (x0, by - 5)], fill=hexc(C["wd1"]))
    return img


sh.add_img("boss_balloon_0", boss_balloon(0))
sh.add_img("boss_balloon_1", boss_balloon(1))

STORM = ["#c9d0ea", "#959fc6", "#6d77a4", "#4d5484", "#363a64"]
STORM_O = "#1c1d3a"


def boss_storm(frame):
    W, H = 64, 40
    img = blank(W, H)
    oy = frame
    circles = [(8, 22, 7), (56, 22, 7), (19, 18, 11), (46, 17, 12), (32, 13, 12), (23, 10, 8), (41, 9, 8),
               (14, 14, 6), (52, 12, 6)]
    base_y = 29
    for y in range(H):
        for x in range(W):
            yy = y - oy
            hit = None
            for (cx, cy, r) in circles:
                if (x - cx) ** 2 + (yy - cy) ** 2 <= r * r + 1:
                    hit = (cx, cy, r)
            if hit is None and not (8 <= x <= 56 and 18 <= yy <= base_y):
                continue
            if yy > base_y:
                continue
            if hit:
                cx, cy, r = hit
                l = (-(x - cx) * 0.55 - (yy - cy) * 0.8) / float(r)
                idx = 0 if l > 0.72 else 1 if l > 0.25 else 2 if l > -0.35 else 3
            else:
                idx = 3
            if yy >= 20:
                idx = max(idx, 2)
            if yy >= 24:
                idx = max(idx, 3)
            if yy >= 28:
                idx = 4
            put(img, x, y, STORM[idx])
    # scalloped underside
    for x in range(8, 57):
        if (x // 4) % 2 == 0 and img.getpixel((x, base_y + oy))[3]:
            put(img, x, base_y + oy, STORM[3])
    img = outline(img, STORM_O)
    d = draw(img)
    for flip in (False, True):
        def P(pts):
            pts = [(x, y + oy) for (x, y) in pts]
            return mirror_pts(pts, W) if flip else pts
        # glowing wedge eye
        d.polygon(P([(15, 14), (27, 19), (27, 23), (17, 23), (15, 20)]), fill=hexc(C["y3"]), outline=hexc(STORM_O))
        d.polygon(P([(18, 18), (24, 20), (24, 21), (19, 21)]), fill=hexc(C["y4"]))
        d.rectangle([min(p[0] for p in P([(23, 0), (24, 0)])), 19 + oy, max(p[0] for p in P([(23, 0), (24, 0)])), 22 + oy],
                    fill=hexc(STORM_O))
        # brow
        d.polygon(P([(12, 10), (29, 16), (29, 19), (12, 13)]), fill=hexc(STORM_O))
    # zigzag lightning mouth (a jagged frown)
    pts = [(23, 28), (26, 25), (29, 27), (32, 24), (35, 27), (38, 25), (41, 28)]
    pts = [(x, y + oy) for (x, y) in pts]
    d.line([(x, y + 1) for (x, y) in pts], fill=hexc(STORM_O), width=1)
    d.line([(x, y - 1) for (x, y) in pts], fill=hexc(STORM_O), width=1)
    d.line(pts, fill=hexc(C["y3"]), width=1)
    # bolts underneath
    bolts = [[(19, 31), (15, 35), (18, 35), (14, 39)], [(46, 31), (43, 34), (46, 34), (44, 38)]] if frame == 0 else \
            [[(31, 32), (28, 35), (31, 35), (27, 39)], [(53, 31), (51, 34), (53, 34), (52, 37)], [(10, 31), (9, 34)]]
    for b in bolts:
        d.line(b, fill=hexc(C["y3"]), width=2)
        d.line(b, fill=hexc(C["y4"]), width=1)
    return img


sh.add_img("boss_storm_0", boss_storm(0))
sh.add_img("boss_storm_1", boss_storm(1))

VT = ["#c9fff2", "#4fd1c0", "#2a9d9a", "#1d6f78", "#164f5e"]


def boss_vacuum(frame):
    W, H = 48, 48
    img = blank(W, H)
    d = draw(img)
    f = frame

    def MX(pts):
        return [(49 - x, y) for (x, y) in pts]

    # --- power cord tail with a plug (left)
    cord = [(7, 41), (3, 41), (2, 39), (2, 35 + f), (4, 33 + f), (3, 30 + f)]
    d.line(cord, fill=hexc(C["s3"]))
    d.rectangle([1, 26 + f, 4, 29 + f], fill=hexc(C["s1"]))
    d.line([(1, 26 + f), (4, 26 + f)], fill=hexc(C["s2"]))
    for x in (1, 4):
        put(img, x, 24 + f, C["y3"]); put(img, x, 25 + f, C["y3"])
    # --- ribbed hose (right): an arc from the bag shoulder down into the head
    hcx, hcy, hr = 35.0, 21.0, 9.0 + 0.6 * f
    for y in range(H):
        for x in range(W):
            dd = math.hypot(x - hcx, y - hcy)
            if abs(dd - hr) > 1.6:
                continue
            a = math.degrees(math.atan2(y - hcy, x - hcx))
            if not (-88 <= a <= 88):
                continue
            band = int((a + 90) / 13.0) % 2
            put(img, x, y, C["s4"] if band else C["s2"])
    # --- bag (pear-shaped cloth bag)
    by0 = 10 - f
    by1 = 29

    def bag_hw(y):
        t = (y - by0) / float(by1 - by0)
        w = 10.0 * (0.62 + 0.38 * math.sin(math.pi / 2 * min(1.0, t * 1.3))) + 0.6 * f
        if y == by0:
            w -= 2
        elif y == by0 + 1:
            w -= 1
        return w

    for y in range(by0, by1 + 1):
        w = bag_hw(y)
        for x in range(W):
            dx = x - 24.5
            if abs(dx) > w:
                continue
            u = (dx + w) / (2 * w)
            v = (y - by0) / float(by1 - by0)
            l = u * 0.8 + v * 0.4
            c = VT[1]
            if l > 0.9:
                c = VT[3]
            elif l > 0.6:
                c = VT[2]
            elif 0.14 < u < 0.24 and 0.14 < v < 0.4:
                c = VT[0]
            put(img, x, y, c)
    # zipper
    for y in range(by0 + 2, by1 - 1, 2):
        put(img, 25, y, VT[3])
    # royal belt + medallion
    for y in (20, 21, 22):
        w = bag_hw(y)
        for x in range(W):
            if abs(x - 24.5) <= w:
                put(img, x, y, C["cream"] if y < 22 else C["pl1"])
    d.ellipse([21, 18, 28, 24], fill=hexc(C["y3"]), outline=hexc(C["y0"]))
    d.rectangle([24, 20, 25, 22], fill=hexc(C["r3"]))
    put(img, 23, 20, C["y4"]); put(img, 23, 21, C["y4"])
    # --- crown
    cy = 2 - f
    crown = [(17, cy + 9), (16, cy + 2), (20, cy + 5), (24, cy), (25, cy), (29, cy + 5), (33, cy + 2), (32, cy + 9)]
    d.polygon(crown, fill=hexc(C["y3"]))
    d.rectangle([17, cy + 7, 32, cy + 9], fill=hexc(C["y2"]))
    d.line([(17, cy + 9), (32, cy + 9)], fill=hexc(C["y1"]))
    for x in range(28, 34):
        for y in range(cy, cy + 7):
            if img.getpixel((x, y))[:3] == rgba(C["y3"])[:3]:
                put(img, x, y, C["y2"])
    for (x, y) in ((17, cy + 4), (18, cy + 5), (22, cy + 3), (23, cy + 2), (18, cy + 7), (19, cy + 7), (20, cy + 7)):
        put(img, x, y, C["y4"])
    for (x, c) in ((20, C["r3"]), (24, C["b2"]), (25, C["b2"]), (29, C["r3"])):
        put(img, x, cy + 8, c)
    for (x, y) in ((16, cy + 1), (33, cy + 1), (24, cy - 1), (25, cy - 1)):
        put(img, x, y, C["r3"])
    # --- wheels
    for wx in (8, 36):
        d.ellipse([wx, 42, wx + 5, 47], fill=hexc(C["grey0"]))
        put(img, wx + 2, 45, C["grey2"]); put(img, wx + 3, 45, C["grey2"])
    # --- head
    d.rounded_rectangle([6, 28, 43, 45], radius=4, fill=hexc(C["s3"]))
    d.rounded_rectangle([7, 28, 42, 29], radius=1, fill=hexc(C["s5"]))
    d.rectangle([7, 43, 42, 45], fill=hexc(C["s1"]))
    d.line([(8, 45), (41, 45)], fill=hexc(C["s0"]))
    d.line([(42, 31), (42, 42)], fill=hexc(C["s2"])); d.line([(43, 32), (43, 41)], fill=hexc(C["s2"]))
    for flip in (False, True):
        def P(pts):
            return MX(pts) if flip else pts
        d.polygon(P([(9, 31), (21, 35), (21, 38), (10, 38), (9, 36)]), fill=hexc(C["y3"]), outline=hexc(O))
        d.polygon(P([(11, 34), (17, 36), (17, 37), (11, 37)] if f == 0 else [(11, 33), (18, 36), (18, 37), (11, 37)]),
                  fill=hexc(C["y4"]))
        xs = sorted(q[0] for q in P([(18, 0), (19, 0)]))
        d.rectangle([xs[0], 35, xs[1], 37], fill=hexc(O))
        d.polygon(P([(7, 29), (23, 34), (23, 36), (7, 31)]), fill=hexc(O))
    # mouth: a dark slot with bristle teeth
    d.rounded_rectangle([11, 39, 38, 43], radius=1, fill=hexc(O))
    for x in range(12, 38):
        k = (x - 12 + f * 2) % 4
        if k != 3:
            put(img, x, 40, C["cream"])
        if k == 1:
            put(img, x, 41, C["cream"])
    return outline(img)


sh.add_img("boss_vacuum_0", boss_vacuum(0))
sh.add_img("boss_vacuum_1", boss_vacuum(1))

# ---------------------------------------------------------------------------
# effects
# ---------------------------------------------------------------------------
def ring(size, r, th, colors, gaps=0, gap_w=0.0, rot=0.0):
    img = blank(size, size)
    c = (size - 1) / 2.0
    for y in range(size):
        for x in range(size):
            dd = math.hypot(x - c, y - c)
            if abs(dd - r) > th / 2.0:
                continue
            if gaps:
                a = (math.atan2(y - c, x - c) + rot) / (2 * math.pi) * gaps
                if (a % 1.0) < gap_w:
                    continue
            k = (dd - (r - th / 2.0)) / th
            col = colors[min(len(colors) - 1, int(k * len(colors)))]
            put(img, x, y, col)
    return img


sh.add_img("bark_ring_0", ring(32, 5.0, 3.2, [C["white"], C["y4"], C["y3"]]))
sh.add_img("bark_ring_1", ring(32, 10.0, 2.6, [C["white"], C["y4"], C["y3"]], gaps=4, gap_w=0.12, rot=0.5))
sh.add_img("bark_ring_2", ring(32, 14.5, 1.8, [C["y4"], C["y3"]], gaps=8, gap_w=0.3, rot=0.2))


def bark_cone():
    img = blank(24, 16)
    cx, cy = 0.0, 7.5
    for (r, th, span, cols) in ((6.0, 2.2, 0.80, [C["white"], C["y4"]]), (13.5, 2.2, 0.56, [C["white"], C["y3"]]),
                                (21.0, 2.2, 0.38, [C["y4"], C["y2"]])):
        for y in range(16):
            for x in range(24):
                dd = math.hypot(x - cx, y - cy)
                a = math.atan2(y - cy, x - cx)
                if abs(dd - r) <= th / 2.0 and abs(a) <= span:
                    put(img, x, y, cols[0] if dd < r else cols[1])
    return img


sh.add_img("bark_cone", bark_cone())

BONE = {"o": C["outline_soft"], "W": C["cream"], "x": C["pl1"], "h": C["white"]}
b0 = G("bone_spin_0", """
............
............
.oo......oo.
oWWo....oWWo
ohWWooooWWWo
.ohWWWWWWWo.
.oWWWWWWxxo.
oWWxooooWxxo
oxxo....oxxo
.oo......oo.
............
............
""", BONE, 12, 12)
b1 = G("bone_spin_1", """
............
.......oo...
......oWWoo.
......oWWWWo
.....oWWWxxo
....oWWWoxo.
...oWWWo.o..
.ooWWWo.....
oWWWWxo.....
oWxxxo......
.ooxxo......
...oo.......
""", BONE, 12, 12)
sh.add_img("bone_spin_2", b0.transpose(Image.ROTATE_90))
sh.add_img("bone_spin_3", flip_h(b1))


def pawstrike():
    img = blank(16, 16)
    for k, x0 in enumerate((8, 12, 16)):
        for i in range(13):
            t = i / 12.0
            x = int(round(x0 - 1 - t * 8 - 1.2 * math.sin(t * math.pi)))
            y = 1 + i + (k % 2)
            wdt = 3 if 4 <= i <= 8 else 2 if 2 <= i <= 10 else 1
            put(img, x + wdt, y, C["y2"])
            for j in range(wdt):
                put(img, x + j, y, C["white"] if j < wdt - 1 or wdt == 1 else C["y4"])
    return img


sh.add_img("pawstrike", pawstrike())


def zoom_trail():
    img = blank(16, 8)
    rows = {1: 7, 3: 0, 4: 2, 6: 9}
    for y, x0 in rows.items():
        for x in range(x0, 16):
            t = (x - x0) / float(16 - x0)
            col = C["y2"] if t < 0.3 else C["y4"] if t < 0.65 else C["white"]
            if t < 0.3 and (x % 2):
                continue
            put(img, x, y, col)
    return img


sh.add_img("zoom_trail", zoom_trail())

NOTE = {"b": C["b3"], "W": C["white"], "o": C["b0"]}
G("howl_note_0", """
..WWWWWW
..Wbbbbb
..W....b
..W....b
.WW...bb
WWb..bbb
bb...bb.
........
""", NOTE, 8, 8)
G("howl_note_1", """
...WW...
...WbW..
...W.bW.
...W..b.
...W....
.WWW....
WWbb....
.bb.....
""", NOTE, 8, 8)


def snow_puff(frame):
    img = blank(16, 16)
    d = draw(img)
    if frame == 0:
        blobs = [(8, 9, 4), (4, 10, 3), (12, 10, 3), (7, 6, 3)]
    else:
        blobs = [(3, 9, 2), (12, 8, 2), (8, 4, 2), (8, 12, 2), (13, 13, 1), (3, 4, 1)]
    for (x, y, r) in blobs:
        d.ellipse([x - r, y - r, x + r - 1, y + r - 1], fill=hexc(C["sn1"]))
    for (x, y, r) in blobs:
        if r >= 2:
            d.ellipse([x - r, y - r, x + r - 2, y + r - 2], fill=hexc(C["sn3"]))
        else:
            put(img, x - 1, y - 1, C["sn3"])
    extra = ((1, 3), (14, 4), (10, 1)) if frame == 0 else ((0, 13), (15, 3), (6, 8), (10, 15), (1, 1))
    for (x, y) in extra:
        put(img, x, y, C["sn3"])
    return img


sh.add_img("snow_puff_0", snow_puff(0))
sh.add_img("snow_puff_1", snow_puff(1))


def sun_beam():
    img = blank(8, 32)
    for y in range(32):
        hw = 3.6 * math.sin(math.pi * (y + 0.5) / 32.0) ** 0.6
        for x in range(8):
            dx = abs(x - 3.5)
            if dx > hw + 0.3:
                continue
            col = C["white"] if dx < 1 and hw > 2 else C["y4"] if dx < 1.6 else C["y3"] if dx < 2.6 else C["y2"]
            put(img, x, y, col)
    return img


sh.add_img("sun_beam", sun_beam())


def shield(frame):
    img = ring(28, 12.5, 2.0, [C["b3"], C["b2"]])
    c = 13.5
    a0 = -2.6 + frame * 1.2
    for y in range(28):
        for x in range(28):
            if not img.getpixel((x, y))[3]:
                continue
            a = math.atan2(y - c, x - c)
            dlt = (a - a0 + math.pi) % (2 * math.pi) - math.pi
            if abs(dlt) < 0.55:
                put(img, x, y, C["white"])
            dlt2 = (a - (a0 + math.pi) + math.pi) % (2 * math.pi) - math.pi
            if abs(dlt2) < 0.3:
                put(img, x, y, C["sn2"])
    # glint inside the bubble
    g = [(7, 8), (8, 7), (9, 6)] if frame == 0 else [(18, 6), (19, 7), (20, 8)]
    for (x, y) in g:
        put(img, x, y, C["white"])
    return img


sh.add_img("shield_0", shield(0))
sh.add_img("shield_1", shield(1))


# ---- the second look of each shared move
def shield_rose(frame):
    """Jampa's bubble: bigger, rose, with a soft double rim."""
    img = ring(34, 15.5, 2.0, [C["k2"], C["k1"]])
    c = 16.5
    a0 = -2.2 + frame * 1.2
    for y in range(34):
        for x in range(34):
            if not img.getpixel((x, y))[3]:
                continue
            a = math.atan2(y - c, x - c)
            if abs((a - a0 + math.pi) % (2 * math.pi) - math.pi) < 0.45:
                put(img, x, y, C["white"])
            if abs((a - a0) % (2 * math.pi) - math.pi) < 0.3:
                put(img, x, y, C["k3"])
    # a small heart of light inside the rim
    hx, hy = (8, 8) if frame == 0 else (22, 7)
    for (x, y) in ((0, 0), (2, 0), (0, 1), (1, 1), (2, 1), (1, 2)):
        put(img, hx + x, hy + y, C["k3"])
    return img


sh.add_img("shield_rose_0", shield_rose(0))
sh.add_img("shield_rose_1", shield_rose(1))

PCONE = {"o": C["wd0"], "d": C["wd1"], "m": C["wd2"], "l": C["wd3"], "h": C["wd4"]}
pc0 = G("pinecone_spin_0", """
.....oo.....
....ohlo....
...ohlldo...
..olhdlldo..
..odlldhlo..
.ohldllddlo.
.oldhlldldo.
.odlldhlddo.
..oddllddo..
...oddddo...
....oooo....
............
""", PCONE, 12, 12)
pc1 = G("pinecone_spin_1", """
............
.......ooo..
.....oohhlo.
....ohldllo.
...ohlldlho.
..ohdllhdlo.
.olldhldldo.
.odlldldlo..
.oddldhdo...
..oddddo....
...oooo.....
............
""", PCONE, 12, 12)
sh.add_img("pinecone_spin_2", pc0.transpose(Image.ROTATE_270))
sh.add_img("pinecone_spin_3", pc1.transpose(Image.ROTATE_270))

G("plume", """
................
.........ooo....
.....ooooWWWoo..
..oooWWWWWWWWWo.
.oWWWWhWWWWWWxo.
oWWWWWWWWhWWxo..
.oxWWWWWWWxxo...
..ooxxxxxxoo....
....oooooo......
................
""", {"o": C["pl0"], "W": C["pl3"], "h": C["white"], "x": C["pl1"]}, 16, 10)

PETAL = {"a": C["k1"], "b": C["k2"], "c": C["k3"]}
G("petal_0", """
......
..bb..
.bccb.
.abba.
..aa..
......
""", PETAL, 6, 6)
G("petal_1", """
......
.bb...
.bccb.
..bba.
...a..
......
""", PETAL, 6, 6)


def glare_beam():
    """Metok's: a narrow, hard line of pink."""
    img = blank(8, 32)
    for y in range(32):
        for x in range(8):
            dx = abs(x - 3.5)
            if dx > 2.6:
                continue
            put(img, x, y, C["white"] if dx < 1 else C["k3"] if dx < 1.6 else C["k1"])
    return img


sh.add_img("glare_beam", glare_beam())

HIT = {"W": C["white"], "Y": C["y3"], "y": C["y2"], "P": C["k2"]}
G("hit_0", """
................
................
................
.......YY.......
.......WW.......
.....YWWWWY.....
....YWWWWWWY....
..YWWWWWWWWWWY..
..YWWWWWWWWWWY..
....YWWWWWWY....
.....YWWWWY.....
.......WW.......
.......YY.......
................
................
................
""", HIT, 16, 16)
G("hit_1", """
.......WW.......
.......WW.......
..W....YY....W..
...WY......YW...
....Y......Y....
................
................
WWY..........YWW
WWY..........YWW
................
................
....Y......Y....
...WY......YW...
..W....YY....W..
.......WW.......
.......WW.......
""", HIT, 16, 16)
G("hit_2", """
..Y..........Y..
.YWY........YWY.
..Y..........Y..
................
................
.......y........
................
y..............y
................
................
................
................
............Y...
..Y........YWY..
.YWY........Y...
..Y.............
""", HIT, 16, 16)


def lightning():
    img = blank(8, 32)
    d = draw(img)
    pts = [(5, 0), (2, 9), (5, 10), (1, 20), (4, 21), (2, 31)]
    d.line(pts, fill=hexc(C["y3"]), width=3)
    d.line(pts, fill=hexc(C["white"]), width=1)
    return img


sh.add_img("lightning", lightning())

G("enemy_shot", """
..vv..
.vVVv.
vVWWVv
vVWWVv
.vVVv.
..vv..
""", {"v": C["v2"], "V": C["v3"], "W": C["white"]}, 6, 6)


def shadow(w, h):
    img = blank(w, h)
    draw(img).ellipse([0, 0, w - 1, h - 1], fill=hexc(C["shadow"]))
    return img


sh.add_img("shadow_s", shadow(12, 4))
sh.add_img("shadow_m", shadow(20, 6))

# ---------------------------------------------------------------------------
# pickups
# ---------------------------------------------------------------------------
STAR = {"o": C["y0"], "H": C["y4"], "Y": C["y3"], "y": C["y2"], "W": C["white"]}
G("courage_0", """
...yy...
...YY...
..YWWY..
yYWWWWYy
yYWWWWYy
..YWWY..
...YY...
...yy...
""", STAR, 8, 8)
G("courage_1", """
........
.y....y.
..Y..Y..
...WW...
...WW...
..Y..Y..
.y....y.
........
""", STAR, 8, 8)
G("courage_big", """
.....oo.....
....oHYo....
....oHYo....
oooooYYooooo
oHHYYYYYYYyo
.oHYYYYYYyo.
..oYYYYYYo..
..oYYYYYyo..
.oYYYooYYyo.
.oYYo..oYyo.
oYyo....oyyo
ooo......ooo
""", STAR, 12, 12)
G("pick_biscuit", """
..........
.oo....oo.
oLLooooLLo
oLLLLLLLBo
oLBBbBbBBo
oBBBBBBBbo
oBBbbbbbbo
obboooobbo
.oo....oo.
..........
""", {"o": C["wd0"], "L": C["d4"], "B": C["d3"], "b": C["d2"]}, 10, 10)
G("pick_heart", """
..........
.ooo..ooo.
oHRRooRRRo
oHRRRRRRro
oRRRRRRRro
oRRRRRRrro
.oRRRRrro.
..oRRrro..
...oRro...
....oo....
""", {"o": C["r0"], "H": C["k3"], "R": C["r3"], "r": C["r2"]}, 10, 10)
G("pick_magnet", """
............
.ooo....ooo.
oSSSo..oSSSo
oSSso..oSSso
oRRRo..oRRRo
oHRRo..oRRro
oHRRo..oRRro
oHRRo..oRRro
oHRRRooRRRro
.oRRRRRRRro.
..oRRRRrro..
...oooooo...
""", {"o": O, "S": C["s4"], "s": C["s2"], "R": C["r3"], "r": C["r2"], "H": C["r4"]}, 12, 12)
G("pick_bell", """
.....oo.....
....oYYo....
...oHYYYo...
..oHHYYYyo..
..oHYYYYyo..
..oHYYYYyo..
.oHHYYYYYyo.
.oHYYYYYYyo.
oHYYYYYYYYyo
oooooooooooo
....oRRo....
.....oo.....
""", {"o": C["y0"], "H": C["y4"], "Y": C["y3"], "y": C["y1"], "R": C["r3"]}, 12, 12)

# ---------------------------------------------------------------------------
# save + previews
# ---------------------------------------------------------------------------
def _req():
    r = {}
    for n in ("floor_0", "floor_1", "floor_2", "floor_moss", "floor_crystal", "wall_face", "wall_top", "pit",
              "stairs_down", "chest", "chest_open"):
        r[n] = (16, 16)
    for n in ("crystal_0", "crystal_1", "stalagmite", "torch_0", "torch_1"):
        r[n] = (16, 24)
    for base, size in (("mini_balloon", (16, 24)), ("cracker", (16, 16)), ("spark", (12, 12)),
                       ("vacuum", (24, 24)), ("cloud", (24, 16)), ("squirrel", (16, 16)),
                       ("bathdrop", (12, 16)), ("doorbell", (16, 16)), ("mailbag", (16, 24)),
                       ("fly", (12, 12)), ("skate", (16, 14)), ("umbrella", (12, 16)), ("umbrella_open", (16, 16)),
                       ("hairdryer", (20, 14)),
                       ("boss_balloon", (64, 80)), ("boss_vacuum", (48, 48)), ("boss_storm", (64, 40)),
                       ("howl_note", (8, 8)), ("snow_puff", (16, 16)), ("shield", (28, 28)),
                       ("courage", (8, 8))):
        r[base + "_0"] = size
        r[base + "_1"] = size
    for i in range(3):
        r["bark_ring_%d" % i] = (32, 32)
        r["hit_%d" % i] = (16, 16)
    for i in range(4):
        r["bone_spin_%d" % i] = (12, 12)
    r.update({"bark_cone": (24, 16), "pawstrike": (16, 16), "zoom_trail": (16, 8), "sun_beam": (8, 32),
              "lightning": (8, 32), "enemy_shot": (6, 6), "shadow_s": (12, 4), "shadow_m": (20, 6),
              "courage_big": (12, 12), "pick_biscuit": (10, 10), "pick_heart": (10, 10),
              "pick_magnet": (12, 12), "pick_bell": (12, 12)})
    return r


REQUIRED = _req()


def check():
    have = {n: im for n, im, _ in sh.sprites}
    for n, size in REQUIRED.items():
        assert n in have, "missing sprite %s" % n
        assert have[n].size == size, "%s is %s, expected %s" % (n, have[n].size, size)
    for n, im in have.items():
        alphas = set(a for (_, a) in im.getchannel("A").getcolors())
        assert alphas <= {0, 255}, "%s has semi-transparent pixels" % n
        assert im.getbbox() is not None, "%s is empty" % n
    for n in ("floor_0", "floor_1", "floor_2", "floor_moss", "floor_crystal", "wall_face", "wall_top", "pit"):
        assert set(a for (_, a) in have[n].getchannel("A").getcolors()) == {255}, "%s has holes" % n
    extras = sorted(set(have) - set(REQUIRED))
    print("delve: %d required sprites ok, extras: %s" % (len(REQUIRED), ", ".join(extras) or "none"))


def previews():
    cave_bg = K["k2"]
    sh.preview(scale=4, bg=cave_bg)
    en = [n for n in sh.names() if n.split("_")[0] in
          ("mini", "cracker", "spark", "vacuum", "cloud", "squirrel", "bathdrop", "doorbell", "mailbag",
           "fly", "skate", "umbrella", "hairdryer")]
    sh.preview(names=en, path=os.path.join(PV, "enemies.png"), scale=8, bg=cave_bg, cols=6)
    props = ["stairs_down", "chest", "chest_open", "crystal_0", "crystal_1", "stalagmite", "torch_0", "torch_1"]
    sh.preview(names=props, path=os.path.join(PV, "props.png"), scale=8, bg=cave_bg)
    sh.preview(names=["boss_balloon_0", "boss_balloon_1"], path=os.path.join(PV, "boss_balloon.png"), scale=6, bg=cave_bg)
    sh.preview(names=["boss_vacuum_0", "boss_vacuum_1", "boss_storm_0", "boss_storm_1"],
               path=os.path.join(PV, "boss_other.png"), scale=6, bg=cave_bg, cols=2)
    fx = [n for n in sh.names() if n.split("_")[0] in
          ("bark", "bone", "pawstrike", "zoom", "howl", "snow", "sun", "shield", "hit", "lightning", "enemy",
           "shadow", "courage", "pick")]
    sh.preview(names=fx, path=os.path.join(PV, "fx.png"), scale=6, bg=cave_bg, cols=9)
    for t in ("floor_0", "floor_1", "floor_2", "floor_moss", "floor_crystal", "wall_face", "wall_top", "pit"):
        tiled_preview(sh.get(t), os.path.join(PV, "tile_%s.png" % t), n=4, scale=5)
    names = ["floor_0", "floor_1", "floor_2", "floor_moss", "floor_crystal", "wall_face", "wall_top", "pit"]
    big = blank(4 * 64 + 12, 2 * 64 + 4, "#5a5a5a")
    for i, t in enumerate(names):
        for a in range(4):
            for b in range(4):
                big.paste(sh.get(t), ((i % 4) * 68 + a * 16, (i // 4) * 68 + b * 16))
    big.resize((big.width * 5, big.height * 5), Image.NEAREST).convert("RGB").save(os.path.join(PV, "tiles_all.png"))
    scene()


def scene():
    """A slice of a delve room with a crowd of Jitters and a gold dog."""
    rnd = random.Random(7)
    WT, HT = 22, 14
    floors = ["floor_0"] * 6 + ["floor_1"] * 3 + ["floor_2"] * 2
    cells = {}
    for ty in range(HT):
        for tx in range(WT):
            if ty == 0:
                cells[(tx, ty)] = "wall_top"
            elif ty == 1:
                cells[(tx, ty)] = "wall_face"
            else:
                cells[(tx, ty)] = rnd.choice(floors)
    for (tx, ty) in ((3, 4), (4, 4), (3, 5), (15, 9), (16, 9)):
        cells[(tx, ty)] = "floor_moss"
    for (tx, ty) in ((18, 3), (7, 11)):
        cells[(tx, ty)] = "floor_crystal"
    for tx in (10, 11, 12):
        cells[(tx, 6)] = "pit_top"
        cells[(tx, 7)] = "pit"
    parts = []
    def at(name, x, y):
        parts.append((sh.get(name), x, y))
    at("stairs_down", 19 * 16 + 8, 12 * 16 + 15)
    at("chest", 40, 150); at("chest_open", 64, 150)
    at("crystal_0", 300, 80); at("stalagmite", 120, 60); at("torch_0", 80, 31); at("torch_1", 250, 31)
    kinds = ["mini_balloon_0", "cracker_0", "spark_0", "vacuum_0", "cloud_0", "squirrel_0", "bathdrop_0",
             "doorbell_0", "mailbag_0", "cracker_1", "spark_1", "squirrel_1", "bathdrop_1", "doorbell_1"]
    for i in range(60):
        n = kinds[i % len(kinds)]
        at(n, rnd.randrange(16, WT * 16 - 16), rnd.randrange(48, HT * 16 - 4))
    dog = None
    for cand in ("tibbie", "tibbie_b", "tibbie_c", "tibbie_a"):
        t = load_sheet(cand)
        if "side_idle" in t:
            dog = t
            break
    if dog:
        parts.append((dog["side_idle"], 176, 150))
        parts.append((dog.get("down_idle", dog["side_idle"]), 150, 100))
    at("bark_ring_1", 176, 160)
    for (x, y) in ((200, 140), (210, 150), (140, 160)):
        at("courage_0", x, y)
    at("pick_biscuit", 230, 170); at("pick_heart", 120, 180); at("hit_1", 215, 120)
    scene_preview(os.path.join(PV, "scene.png"), WT, HT, lambda x, y: sh.get(cells[(x, y)]), parts, scale=3)
    # bosses in context
    bp = [(sh.get("boss_balloon_0"), 50, 120), (sh.get("boss_vacuum_0"), 130, 120), (sh.get("boss_storm_1"), 215, 110),
          (sh.get("mini_balloon_0"), 20, 150), (sh.get("vacuum_0"), 100, 150), (sh.get("cloud_0"), 180, 150),
          (sh.get("lightning"), 240, 150), (sh.get("sun_beam"), 262, 150), (sh.get("shield_0"), 150, 162),
          (sh.get("bark_cone"), 172, 150), (sh.get("pawstrike"), 200, 150), (sh.get("zoom_trail"), 122, 142),
          (sh.get("snow_puff_0"), 60, 150), (sh.get("bone_spin_1"), 80, 140), (sh.get("enemy_shot"), 225, 130),
          (sh.get("howl_note_0"), 140, 132), (sh.get("courage_big"), 30, 135), (sh.get("pick_magnet"), 250, 125),
          (sh.get("pick_bell"), 270, 125), (sh.get("shadow_m"), 215, 122), (sh.get("shadow_s"), 20, 152)]
    if dog:
        bp.append((dog["side_idle"], 150, 150))
    scene_preview(os.path.join(PV, "scene_boss.png"), 18, 10,
                  lambda x, y: sh.get("wall_top" if y == 0 else "wall_face" if y == 1 else ["floor_0", "floor_1", "floor_0", "floor_2"][(x * 7 + y * 3) % 4]),
                  bp, scale=4)


sh.save(preview=False)
check()
previews()
print("ok", len(sh.names()))
