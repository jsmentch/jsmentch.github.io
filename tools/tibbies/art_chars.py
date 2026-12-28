"""Little Lions: the `chars` sheet (people and sky things).

People (22x34, 2-frame idle), the seated old monk (24x24, 2-frame nod),
hot-air balloons (48x72), clouds, sun, moon, stars, the two mountain
backdrops, and the firework burst.

Run:  python3 tools/tibbies/art_chars.py
"""
import math
import os
import random
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from px import *  # noqa: E402,F401

PV = os.path.join(PREVIEW_DIR, "chars_%s.png")
sh = Sheet("chars")

# ---------------------------------------------------------------------------
# People
# ---------------------------------------------------------------------------
BASE = {
    "o": C["outline"],
    "S": C["sk3"], "s": C["sk2"], "k": C["sk1"],
    "e": "#33202c",          # eyes
    "b": "#eaa08a",          # cheek blush
    "m": "#a04a3c",          # mouth
}


# Every standing person is drawn on the same 22x34 canvas, feet on the bottom
# row and centred, so the game can anchor them all bottom-centre. Adults stand
# 32-33 tall (a sitting tibbie is about 18), granny 29, the kid 24.
PERSON_W, PERSON_H = 22, 34


def person(text, pal):
    p = dict(BASE)
    p.update(pal)
    rows = [r.strip() for r in text.strip("\n").split("\n")]
    assert len(rows) == PERSON_H, "person has %d rows" % len(rows)
    for i, r in enumerate(rows):
        assert len(r) == PERSON_W, "row %d is %d wide: %r" % (i, len(r), r)
    return grid(text, p, PERSON_W, PERSON_H)


def bob(img, cut):
    """Idle 'breath': everything above row `cut` sinks 1px, row `cut` is
    squeezed out. Feet stay planted."""
    out = img.copy()
    top = img.crop((0, 0, img.width, cut))
    rect_clear(out, 0, 0, img.width - 1, cut)
    out.alpha_composite(top, (0, 1))
    return out


def rect_clear(img, x0, y0, x1, y1):
    for y in range(y0, y1 + 1):
        for x in range(x0, x1 + 1):
            img.putpixel((x, y), (0, 0, 0, 0))


def edit(img, text_rows, pal):
    """Patch pixels: text_rows is {y: full-width row}; '~' keeps what is there."""
    p = dict(BASE)
    p.update(pal)
    out = img.copy()
    for y, row in text_rows.items():
        assert len(row) == img.width, (y, row)
        for x, ch in enumerate(row):
            if ch == "~":
                continue
            out.putpixel((x, y), (0, 0, 0, 0) if ch == "." else rgba(p[ch]))
    return out


# --- monk: maroon robe over a saffron shirt, shaved head, smiling eyes ------
MONK_PAL = {
    "R": C["r2"], "r": C["r1"], "q": C["r0"], "T": C["r3"],
    "Y": C["y2"], "y": C["y1"], "Z": C["y3"],
    "d": C["wd2"],
}
monk = person("""
......................
......................
.......oooooooo.......
......osSSSSSSso......
.....osSSSSSSSSso.....
.....oSSSSSSSSSSo.....
.....oSSSSSSSSSSo.....
....osSSSSSSSSSSso....
....osSeeSSSSeeSso....
.....oSbSSSSSSbSo.....
.....oSSSSmmSSSSo.....
......osSSSSSSso......
.....oZYYYsRRRRRo.....
....oZYYYRRRRRRRro....
....oYYYRTRRRRRRro....
....oYYRRTRRRRRRro....
....oYyRRTRRRRRRro....
....oYyRRTRRRRRRRo....
....oSyRTRRRRRRRSo....
....osRRTRRRRRRrso....
.....oRRTRRRRRRro.....
.....oRRTRRRRRrRo.....
.....oRTRRRRRRrRo.....
.....oRTRRRRRRrRo.....
.....oRTRRRRRRrRo.....
.....oRTRRRRRRrRo.....
....oRRTRRRRRRrRro....
....oRRTRRRRRRrRro....
....oRTRRRRRRRRrro....
....oRTRRRRRRRRrro....
....orRRRRRRRRrrqo....
....oqqqqqqqqqqqqo....
......osSSoosSSo......
......oooooooooo......
""", MONK_PAL)
sh.add_img("monk_0", monk)
sh.add_img("monk_1", bob(monk, 24))

# --- old monk: the same robe, seated on a low cushion with a bowl of butter
# tea, legs out in front and two bare feet at the bottom centre. The game lays
# a sleeping tibbie over those feet (see OLDMONK_DOG below). 24x24, anchor
# bottom-centre (12, 23): the same head, robe colours and outline as `monk`.
OLDMONK_PAL = dict(MONK_PAL)
OLDMONK_PAL.update({
    "W": C["s5"],                                  # white eyebrows
    "w": C["pl3"], "t": C["sa1"], "D": C["wd3"], "x": C["wd2"],   # bowl rim, tea, wood
    "B": C["b2"], "H": C["b3"], "c": C["b1"], "n": C["b0"], "G": C["y3"],   # cushion
})
OLDMONK_W, OLDMONK_H = 24, 24
# Where the game should draw tibbie/sleep_N relative to the monk's anchor
# (anchor to anchor, both bottom-centre) so the dog lies over his feet: the
# dog's back then starts on the hem row, both feet are hidden in both sleep
# frames, and five rows of lap still show going under the dog.
OLDMONK_DOG = (0, 9)


def figure(text, pal, w, h):
    """Strict grid for a person who is not on the 22x34 canvas."""
    p = dict(BASE)
    p.update(pal)
    rows = [r.strip() for r in text.strip("\n").split("\n")]
    assert len(rows) == h, "figure has %d rows, wanted %d" % (len(rows), h)
    for i, r in enumerate(rows):
        assert len(r) == w, "row %d is %d wide: %r" % (i, len(r), r)
    return grid(text, p, w, h)


def nod(img, rows):
    """A slow nod: the top `rows` rows (the head) sink 1px into the shoulders.
    Everything below stays exactly where it is."""
    out = img.copy()
    head = img.crop((0, 0, img.width, rows))
    rect_clear(out, 0, 0, img.width - 1, rows - 1)
    out.alpha_composite(head, (0, 1))
    return out


oldmonk = figure("""
.........oooooo.........
........osSSSSso........
.......osSSSSSSso.......
.......oSSSSSSSSo.......
......osWWSSSSWWso......
......osSeeSSeeSso......
.......oSbSSSSbSo.......
.......oSSSmmSSSo.......
........osSSSSso........
.......oZYYsRRRRo.......
......oZYYRRRRRRro......
.....oZYYRTRRRRRRro.....
.....oYYyRqqqqRRrRo.....
.....oyYYSwttwSRRro.....
.....oyysSDDDxSsrRo.....
.ooooRTTRRqqqqRRTTroooo.
oHHBoRRRRRRRRRRRRrroBBco
oHBBoRTTRRRrrRRTTRroBBco
oGccnoRTRRRrrRRTRronccGo
.oooooRRRRRrrRRRrqooooo.
.....oqSSSSqqSSSSqo.....
......oSSSsooSSSso......
.......osSsoosSso.......
........oooooooo........
""", OLDMONK_PAL, OLDMONK_W, OLDMONK_H)
sh.add_img("oldmonk_0", oldmonk)
sh.add_img("oldmonk_1", nod(oldmonk, 9))

# --- cook: white toque, apron over a blue shirt, ladle ----------------------
COOK_PAL = {
    "W": C["pl3"], "w": C["pl2"], "x": C["pl1"],
    "h": C["wd0"],
    "B": C["b2"], "c": C["b1"],
    "N": C["grey0"], "D": C["wd1"],
    "L": C["wd3"], "l": C["wd4"],
}
cook = person("""
......................
......oooooooooo......
.....oWWWWWWWWWWo.....
....oWWWWWWWWWWWwo....
....oWWWWWWWWWWwwo....
.....oWWWWWWWWwwo.....
......oWWWWWWWwo......
......oxxxxxxxxo......
.....ohSSSSSSSSho.....
....oshSSSSSSSShso....
....osSSeSSSSeSSso....
....osSSeSSSSeSSso.oo.
.....oSbSSmmSSbSo.oLlo
......osSSSSSSso..oLLo
.....oBBWWWWWWBBo..oLo
....oBBBWWWWWWBBBo.oLo
....oBBBWWWWWWBBBBcoLo
....oBBWWWWWWWWBBBcSSo
....oSBWWWWWWWWBBcoooo
....ooxWWWWWWWWxoo....
.....oWWWWWWWWWwo.....
.....oWWWWWWWWWwo.....
.....oWWxxxxxxWwo.....
.....oWWWWWWWWWwo.....
.....oWWWWWWWWwwo.....
.....oWWWWWWWWwwo.....
.....oWWWWWWWWwwo.....
.....oWWWWWWWwwwo.....
.....oxwwwwwwwwxo.....
......oNNNooNNNo......
......oNNNooNNNo......
......oNNNooNNNo......
......oDDDooDDDo......
......oooooooooo......
""", COOK_PAL)
sh.add_img("cook_0", cook)
sh.add_img("cook_1", bob(cook, 25))

# --- trader: fur hat, moustache, orange coat, enormous pack -----------------
TRADER_PAL = {
    "S": C["sk2"], "s": C["sk1"], "b": "#cf8862",
    "M": C["r2"], "m": C["r1"], "Y": C["y2"],
    "F": C["wd2"], "f": C["pl2"],
    "P": C["p3"], "p": C["p2"], "L": C["wd0"],
    "C": C["o2"], "c": C["o1"],
    "B": C["b1"],
    "N": C["wd1"],
    "U": C["wd1"], "w": "#a04a3c",
    "Z": C["y3"], "K": C["s2"],
}
trader = person("""
......................
.....oooooooooooo.....
....oMYMMMMMMMMYMo....
....omYmmmmmmmmYmo....
..oooooooooooooooooo..
..oPPPPPPPPPPPPPPPpo..
..oPLPPPPPPPPPPPPLpo..
..oPLPPooooooooPPLpo..
..oPLPoFFFFFFFFoPLpo..
..oPPoFFFFFFFFFFoPpo..
..oPPoFFFFFFFFFFoPpo..
..oPoffffffffffffopo..
..oPPofSeSSSSeSfoPpo..
..oPPofSeSSSSeSfoPpo..
..oPPoSbSSSSSSbSoPpo..
..oPPoSSUUUUUUSSoPpo..
..oPPooSSSSSSSSooPpo..
..oPoCCLCCCCCCLCCopo..
..ooCCCLCCCCCCLCCcoo..
.oYoCCCLCCCCCCLCCcoKo.
.oYoCCCSCCCCCCSCCcoKo.
.oZoCCCCCCCCCCCCCcoKo.
..o.oBBBBBBBBBBBBo.o..
....oCCCCCCCCCCCco....
....oCCCCCCCCCCCco....
....oCCCCCCCCCCcco....
....oCCCCCCCCCCcco....
....oCCCCCCCCCCcco....
....occcccccccccco....
......oNNNooNNNo......
......oNNNooNNNo......
......oNNNooNNNo......
......oNNNooNNNo......
......oooooooooo......
""", TRADER_PAL)
sh.add_img("trader_0", trader)
sh.add_img("trader_1", bob(trader, 25))

# --- gardener: straw hat, green dungarees ------------------------------------
GARDENER_PAL = {
    "Z": C["y3"], "Y": C["y2"], "y": C["y1"], "r": C["r2"],
    "W": C["pl3"], "w": C["pl1"],
    "G": C["g1"], "g": C["g0"], "H": C["g2"],
    "N": C["wd1"],
}
gardener = person("""
......................
.......oooooooo.......
......oZZZZZZZYo......
......oZZZZZZZYo......
......orrrrrrrro......
...ooZZZZZZZZZZZYoo...
..oZZZZZZZZZZZZZYYyo..
..ooyyssssssssssyyoo..
.....oSSSSSSSSSSo.....
.....oSSeSSSSeSSo.....
.....oSSeSSSSeSSo.....
.....oSbSSmmSSbSo.....
......osSSSSSSso......
.....oWWGWWWWGWWo.....
....oWWWGGGGGGWWWo....
....oWWWGHGGGGWWWo....
....oWWWGHGGGGWWwo....
....oSsGGGGGGGGwSo....
....ooGGHGGGGGGgoo....
.....oGGHGGGGGGgo.....
.....oGGHGGGGGGgo.....
.....oGGGGGGGGGgo.....
.....oGGGGGGGGGgo.....
.....oGGGGGGGGggo.....
.....oGGGGGGGGggo.....
.....oGGGGooGGGgo.....
.....oGGGGooGGGgo.....
......oGGGooGGgo......
......oGGGooGGgo......
......oGGGooGGgo......
......oGGGooGGgo......
......oNNNooNNNo......
......oNNNooNNNo......
......oooooooooo......
""", GARDENER_PAL)
sh.add_img("gardener_0", gardener)
sh.add_img("gardener_1", bob(gardener, 23))

# --- kid: small, bright jacket, big grin ---------------------------------------
KID_PAL = {
    "h": C["wd0"], "H": C["wd1"],
    "Y": C["y2"], "y": C["y1"], "Z": C["y3"], "W": C["pl3"],
    "B": C["b1"], "c": C["b0"],
    "R": C["r2"],
}
kid = person("""
......................
......................
......................
......................
......................
......................
......................
......................
......................
......................
.......oooooooo.......
......ohHHHHHHho......
.....ohHHHHHHHHho.....
.....ohHHHHHHHHho.....
.....ohhSSSSSShho.....
....oshSeSSSSeShso....
....osSSeSSSSeSSso....
.....oSbSSSSSSbSo.....
.....oSSSmmmmSSSo.....
......osSSmmSSso......
......oZYYYYYYyo......
.....oZYYYWWYYYyo.....
.....oYYYYWWYYYyo.....
....oSYYYYWWYYYySo....
....ooYYYYWWYYYyoo....
......oYYYYYYYyo......
......oBBBBBBBco......
......oBBBooBBco......
......oSSSooSSSo......
......oSSsoosSSo......
......oSSsoosSSo......
......oRRRooRRRo......
......oRRRooRRRo......
......oooooooooo......
""", KID_PAL)
sh.add_img("kid_0", kid)
# second frame: the breath, plus a wave (the arm on the right goes up by the cheek)
kid1 = edit(bob(kid, 25), {
    17: "~~~~~~~~~~~~~~~~~~~o~~",
    18: "~~~~~~~~~~~~~~~~~~oSo~",
    19: "~~~~~~~~~~~~~~~~~~oSo~",
    20: "~~~~~~~~~~~~~~~~ooyo~~",
    21: "~~~~~~~~~~~~~~~yyyo~~~",
    22: "~~~~~~~~~~~~~~~~~o~~~~",
    24: "~~~~~~~~~~~~~~~~o.~~~~",
    25: "~~~~~~~~~~~~~~~~~.~~~~",
}, KID_PAL)
sh.add_img("kid_1", kid1)

# --- granny: grey bun, purple shawl, striped pangden apron -------------------
GRANNY_PAL = {
    "H": C["grey3"], "h": C["grey2"],
    "V": C["v2"], "v": C["v1"], "u": C["v0"],
    "D": C["b0"],
    "R": C["r1"], "Y": C["y1"], "G": C["p3"], "B": C["b1"],
    "N": C["wd1"],
}
granny = person("""
......................
......................
......................
......................
......................
.........oooo.........
........oHHHho........
......ooooHhoooo......
.....oHHHHHHHHHho.....
.....oHHSSSSSSHho.....
....oshSSSSSSSShso....
....osSeSSSSSSeSso....
.....oSbSSSSSSbSo.....
.....oSSSSmmSSSSo.....
....oovsSSSSSSsvoo....
...oVVVVvssssvVVVVo...
...oVVVVVvDDvVVVVvo...
...oVVvVVvDDvVVvVvo...
...oVVvVVsSSsVVvVvo...
...oVvVVVVvvVVVVvvo...
...ovovvovvvvovvovo...
....oDDRRRRRRRRDDo....
....oDDYYYYYYYYDDo....
....oDDGGGGGGGGDDo....
....oDDBBBBBBBBDDo....
....oDDRRRRRRRRDDo....
....oDDYYYYYYYYDDo....
....oDDGGGGGGGGDDo....
....oDDBBBBBBBBDDo....
....oDDRRRRRRRRDDo....
....oDDDDDDDDDDDDo....
......oNNNooNNNo......
......oNNNooNNNo......
......oooooooooo......
""", GRANNY_PAL)
sh.add_img("granny_0", granny)
sh.add_img("granny_1", bob(granny, 26))

PEOPLE = ["monk", "cook", "trader", "gardener", "kid", "granny"]


# ---------------------------------------------------------------------------
# Hot-air balloons
# ---------------------------------------------------------------------------
RAMP = {
    "red": [C["r0"], C["r1"], C["r2"], C["r3"], C["r4"]],
    "cream": [C["pl0"], C["pl1"], C["pl2"], C["pl3"], C["white"]],
    "blue": [C["b0"], "#2f4290", C["b1"], C["b2"], C["b3"]],
    "gold": [C["y0"], C["y1"], C["y2"], C["y3"], C["y4"]],
    "orange": [C["o0"], C["o1"], C["o2"], C["o3"], "#fde0a8"],
    "green": [C["g0"], C["g1"], C["g2"], C["g3"], C["g4"]],
    "purple": [C["v0"], C["v1"], C["v2"], C["v3"], "#ead0f5"],
}

BW, BH = 48, 72
BCX = 23.5
B_TOP = 1          # first envelope row
B_EQ = 19          # widest row
B_MOUTH = 49       # last envelope row
B_R = 22.5         # max half width
N_GORES = 8


def b_half(y):
    if y <= B_EQ:
        t = (B_EQ - y) / float(B_EQ - B_TOP + 0.5)
        return min(B_R, 23.1 * math.sqrt(max(0.0, 1 - t * t)))
    t = (y - B_EQ) / float(B_MOUTH - B_EQ)
    return min(B_R, 4.0 + (23.1 - 4.0) * math.cos(t * math.pi / 2) ** 0.9)


def balloon(pattern, skirt, name):
    """pattern(gore, frac_in_gore, v, y, theta) -> ramp name."""
    env = blank(BW, BH)
    for y in range(B_TOP, B_MOUTH + 1):
        hw = b_half(y)
        for x in range(BW):
            dx = x - BCX
            if abs(dx) > hw:
                continue
            u = max(-0.999, min(0.999, dx / max(hw, 0.5)))
            theta = math.asin(u)
            g_f = (theta / math.pi + 0.5) * N_GORES
            gore = min(N_GORES - 1, int(g_f))
            frac = g_f - gore
            # pseudo normal
            if y <= B_EQ:
                ny = -(B_EQ - y) / float(B_EQ - B_TOP + 0.5)
            else:
                ny = 0.55 * (y - B_EQ) / float(B_MOUTH - B_EQ)
            nx = u * math.sqrt(max(0.0, 1 - ny * ny))
            nz = math.sqrt(max(0.0, 1 - nx * nx - ny * ny))
            L = -0.52 * nx - 0.62 * ny + 0.58 * nz
            if L > 0.93:
                lvl = 4
            elif L > 0.62:
                lvl = 3
            elif L > 0.22:
                lvl = 2
            elif L > -0.12:
                lvl = 1
            else:
                lvl = 0
            ramp = RAMP[pattern(gore, frac, u, y, theta)]
            # each gore bulges a little: its right edge (the seam) is darker
            px_w = hw * (math.sin((gore + 1) / N_GORES * math.pi - math.pi / 2)
                         - math.sin(gore / float(N_GORES) * math.pi - math.pi / 2))
            if px_w >= 3 and frac > 1 - 1.0 / px_w and gore < N_GORES - 1:
                lvl = max(0, lvl - 1)
            put(env, x, y, ramp[lvl])
    # skirt (scoop) under the mouth
    sk = RAMP[skirt]
    for i, y in enumerate(range(B_MOUTH + 1, B_MOUTH + 4)):
        hw = 4.0 - i * 0.5
        for x in range(BW):
            dx = x - BCX
            if abs(dx) <= hw:
                put(env, x, y, sk[0] if dx > 0.5 else sk[1])
    env = outline(env)

    # basket
    bx0, bx1, by0, by1 = 18, 29, 62, 70
    bsk = blank(BW, BH)
    for y in range(by0, by1 + 1):
        for x in range(bx0, bx1 + 1):
            c = C["wd3"]
            if (x + (y // 2) * 2) % 4 == 0 and y % 2 == 0:
                c = C["wd2"]
            if (x + (y // 2) * 2) % 4 == 2 and y % 2 == 1:
                c = C["wd2"]
            if x >= bx1 - 2:
                c = C["wd2"] if c == C["wd3"] else C["wd1"]
            if y == by0:
                c = C["wd4"] if x < bx1 - 2 else C["wd3"]
            if y == by1:
                c = C["wd1"]
            put(bsk, x, y, c)
    bsk = outline(bsk)
    # two tiny passengers peeking over the rim (they make the balloon feel huge)
    for (x, y, c) in [(20, 59, C["wd0"]), (21, 59, C["wd0"]), (20, 60, C["sk3"]), (21, 60, C["sk2"]),
                      (26, 59, C["r2"]), (27, 59, C["r1"]), (26, 60, C["sk3"]), (27, 60, C["sk2"])]:
        put(bsk, x, y, c)

    out = blank(BW, BH)
    # ropes (behind everything)
    rope = C["wd0"]
    for (xa, xb) in [(20, 18), (27, 29)]:
        ya, yb = B_MOUTH + 4, by0 - 2
        for y in range(ya, yb + 1):
            t = (y - ya) / float(max(1, yb - ya))
            put(out, int(round(xa + (xb - xa) * t)), y, rope)
    # burner and flame licking up into the mouth
    for (x, y, c) in [(23, 54, C["y4"]), (24, 54, C["y3"]), (23, 55, C["y3"]), (24, 55, C["o2"]),
                      (23, 56, C["o2"]), (24, 56, C["o1"]),
                      (23, 58, C["grey2"]), (24, 58, C["grey1"]), (23, 59, C["grey1"]), (24, 59, C["grey0"]),
                      (23, 60, C["grey1"]), (24, 60, C["grey0"])]:
        put(out, x, y, c)
    out.alpha_composite(env)
    for (x, y, c) in [(23, 52, C["o2"]), (24, 52, C["o1"]), (23, 53, C["y3"]), (24, 53, C["o2"])]:
        put(out, x, y, c)
    out.alpha_composite(bsk)
    sh.add_img(name, out)
    return out


def pat_red(gore, frac, u, y, theta):
    if y <= 5:
        return "red"
    return "red" if gore % 2 == 0 else "cream"


def pat_blue(gore, frac, u, y, theta):
    bow = 3.0 * math.sqrt(max(0.0, 1 - u * u))
    yy = y - bow
    # zigzag band around the widest part
    tri = abs(frac - 0.5) * 2          # 1 at the seams, 0 mid-gore
    if 15 + tri * 5 <= yy <= 21 + tri * 5:
        return "gold"
    if 35 <= yy <= 37:
        return "gold"
    # two gold diamonds above the band: a balloon decoration that, if you are
    # a small dog looking up, is unmistakably a pair of eyes over a toothy grin
    for ex in (-10.0, 10.0):
        if abs(u * b_half(y) - ex) / 3.0 + abs(yy - 9.5) / 3.6 <= 1.0:
            return "gold"
    return "blue"


RAINBOW = ["red", "orange", "gold", "green", "blue", "purple"]


def pat_stripe(gore, frac, u, y, theta):
    k = (theta / math.pi + 0.5) * N_GORES + (y - B_TOP) / 7.5
    return RAINBOW[int(k) % len(RAINBOW)]


balloon(pat_red, "red", "balloon_red")
balloon(pat_blue, "blue", "balloon_blue")
balloon(pat_stripe, "purple", "balloon_stripe")

# shadow: plain dark oval
shd = blank(32, 12)
for y in range(12):
    for x in range(32):
        if ((x - 15.5) / 16.0) ** 2 + ((y - 5.5) / 6.0) ** 2 <= 1.0:
            put(shd, x, y, C["shadow"])
sh.add_img("balloon_shadow", shd)


# ---------------------------------------------------------------------------
# Clouds
# ---------------------------------------------------------------------------
def cloud(name, puffs, w=48, h=24, base=21):
    """puffs: (cx, cy, r) drawn back to front; flat-ish bottom at row `base`."""
    img = blank(w, h)
    WHT, MID, LOW = C["sn3"], C["sn2"], C["sn1"]
    for (cx, cy, r) in puffs:
        for y in range(h):
            for x in range(w):
                if y > base:
                    continue
                d = (x - cx) ** 2 + (y - cy) ** 2
                if d <= r * r:
                    # crescent of shade on the lower right of every puff
                    d2 = (x - (cx - 0.30 * r)) ** 2 + (y - (cy - 0.38 * r)) ** 2
                    put(img, x, y, MID if d2 > (r * 1.02) ** 2 else WHT)
    # underside: a clean two-step belly
    px_ = img.load()
    for x in range(w):
        col = [y for y in range(h) if px_[x, y][3]]
        if not col:
            continue
        bot = max(col)
        for k, c in ((0, LOW), (1, LOW), (2, MID), (3, MID)):
            if bot - k >= 0 and px_[x, bot - k][3] and len(col) > k + 3:
                put(img, x, bot - k, c)
    # round the two bottom corners
    xs = [x for x in range(w) if px_[x, base][3]]
    for x in (min(xs), max(xs)):
        img.putpixel((x, base), (0, 0, 0, 0))
    # selective outline: lighter on top, deeper below
    src = img.copy()
    s_ = src.load()
    for y in range(h):
        for x in range(w):
            if s_[x, y][3]:
                continue
            for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                nx_, ny_ = x + dx, y + dy
                if 0 <= nx_ < w and 0 <= ny_ < h and s_[nx_, ny_][3]:
                    put(img, x, y, C["sn0"] if y >= base - 4 else C["sn1"])
                    break
    sh.add_img(name, img)
    return img


cloud("cloud_0", [(9, 17, 5), (39, 17, 5), (16, 13, 7), (32, 14, 6.5), (24, 10, 8), (24, 17, 6)])
cloud("cloud_1", [(6, 18, 4), (14, 13, 7.5), (26, 15, 6.5), (35, 17, 5), (42, 19, 3), (20, 18, 4)])


# ---------------------------------------------------------------------------
# Sun, moon, stars
# ---------------------------------------------------------------------------
def sun():
    img = blank(24, 24)
    cx = cy = 11.5
    for y in range(24):
        for x in range(24):
            d = math.hypot(x - cx, y - cy)
            if d <= 6.6:
                c = C["y3"]
                if math.hypot(x - cx + 2.0, y - cy + 2.2) <= 3.3:
                    c = C["y4"]
                elif math.hypot(x - cx + 1.5, y - cy + 1.5) > 6.4:
                    c = C["y2"]
                put(img, x, y, c)
    img = outline(img, C["o1"])
    # rays: clean orange dashes, one cardinal + one diagonal, rotated by quarter turns
    card = [(11, 0, "o1"), (12, 0, "o1"), (11, 1, "o2"), (12, 1, "o2"), (11, 2, "o2"), (12, 2, "o2")]
    diag = [(18, 4, "o2"), (19, 4, "o2"), (19, 3, "o2"), (20, 3, "o2"), (20, 2, "o1"), (21, 2, "o1")]
    for (x, y, c) in card + diag:
        for _ in range(4):
            put(img, x, y, C[c])
            x, y = 23 - y, x
    return img


sh.add_img("sun", sun())


def moon():
    img = blank(24, 24)
    cx = cy = 11.5
    for y in range(24):
        for x in range(24):
            d = math.hypot(x - cx, y - cy)
            cut = math.hypot(x - (cx + 4.6), y - (cy - 3.2))
            if d <= 10.2 and cut > 8.6:
                c = C["cream"]
                if math.hypot(x - cx + 1.2, y - cy + 0.8) > 9.0:
                    c = C["y4"]
                if d > 9.3 and (x - cx) + (y - cy) > 4:
                    c = C["pl1"]
                put(img, x, y, c)
    for (x, y) in [(5, 9), (6, 9), (5, 10), (7, 16), (8, 16), (11, 19)]:
        if img.getpixel((x, y))[3]:
            put(img, x, y, C["y4"] if img.getpixel((x, y)) == rgba(C["cream"]) else C["pl1"])
    return outline(img, C["b0"])


sh.add_img("moon", moon())

STAR_PAL = {"y": C["y3"], "W": C["white"], "c": C["y4"]}
sh.add("star_0", """
..y..
..c..
ycWcy
..c..
..y..
""", STAR_PAL)
sh.add("star_1", """
.....
..y..
.yWy.
..y..
.....
""", STAR_PAL)


# ---------------------------------------------------------------------------
# Mountains (both tile seamlessly left-right)
# ---------------------------------------------------------------------------
def walk(rnd, n, lim=2, hold=3):
    """Slow random walk of integer offsets, for craggy edges."""
    v, out = 0, []
    for i in range(n):
        if i % hold == 0:
            v = max(-lim, min(lim, v + rnd.choice((-1, 0, 0, 1))))
        out.append(v)
    return out


def mountain_far():
    W, H = 160, 64
    img = blank(W, H)
    rnd = random.Random(7)
    LIT_B, SHD_B = C["sn0"], "#7089b4"       # back peaks: rock
    LIT_F, SHD_F = "#7f99c2", "#647ba8"       # front foothills: a step deeper
    SNOW, SNOW_S = C["sn3"], C["sn1"]
    # (peak x, peak y, left run/rise, right run/rise, snow depth, front?)
    peaks = [
        (22, 14, 1.25, 1.05, 20, False),
        (62, 4, 1.05, 1.20, 28, False),
        (104, 18, 1.30, 1.10, 18, False),
        (136, 8, 1.10, 1.25, 24, False),
        (42, 36, 1.7, 1.5, 0, True),
        (86, 40, 1.8, 1.6, 0, True),
        (120, 38, 1.6, 1.9, 0, True),
        (152, 42, 1.9, 1.7, 0, True),
        (4, 44, 1.8, 1.8, 0, True),
    ]
    for (px_, py_, sl, sr, snow, front) in peaks:
        n = H - py_
        jl, jr = walk(rnd, n, 3, 2), walk(rnd, n, 3, 2)
        jm = walk(rnd, n, 2, 2)
        # chunky snow line: tongues of snow 2-4px wide reaching down the gullies
        zig, v = [], 2
        while len(zig) < W * 2:
            v = max(0, min(6, v + rnd.choice((-2, -1, 1, 2))))
            zig += [v] * rnd.choice((2, 3, 3, 4))
        lean = rnd.uniform(0.15, 0.4)
        lit, shd = (LIT_F, SHD_F) if front else (LIT_B, SHD_B)
        for y in range(py_, H):
            i = y - py_
            xl = px_ - int(round(i * sl)) + (jl[i] if i > 2 else 0)
            xr = px_ + int(round(i * sr)) + (jr[i] if i > 2 else 0)
            ridge = px_ + int(round(i * lean)) + (jm[i] if i > 1 else 0)
            for x in range(xl, xr + 1):
                is_lit = x < ridge
                line = py_ + snow + zig[(x - px_) % len(zig)] - (0 if is_lit else snow // 3)
                line -= abs(x - px_) // 3
                if snow and y < line:
                    c = SNOW if is_lit else SNOW_S
                else:
                    c = lit if is_lit else shd
                put(img, x % W, y, c)
    # soft skyline rim so the snow caps hold their shape against a pale sky
    for x in range(W):
        for y in range(H):
            if img.getpixel((x, y))[3]:
                if img.getpixel((x, y)) == rgba(SNOW):
                    put(img, x, y, C["sn1"])
                elif img.getpixel((x, y)) == rgba(SNOW_S):
                    put(img, x, y, C["sn0"])
                break
    return img


sh.add_img("mountain_far", mountain_far())


def mountain_near():
    W, H = 160, 48
    img = blank(W, H)
    rnd = random.Random(11)

    def ridge(base, amp, phase, cols, seed_teeth, strip):
        body, lit, shd = cols
        top = []
        for x in range(W):
            a = 2 * math.pi * x / W
            hgt = amp[0] * math.sin(a * 2 + phase) + amp[1] * math.sin(a * 5 + phase * 3) + amp[2] * math.sin(a * 9 + 1.0)
            top.append(int(round(base - hgt)))
        r2 = random.Random(seed_teeth)
        tooth = [0] * W
        x = 0
        while x < W:
            hgt = r2.choice((2, 3, 3, 4))
            wid = r2.choice((3, 3, 4))
            for i in range(wid):
                if x + i < W:
                    tooth[x + i] = int(round(hgt * (1 - abs(i - (wid - 1) / 2.0) / (wid / 2.0))))
            x += wid
        for x in range(W):
            y0 = top[x] - tooth[x]
            slope = top[(x + 2) % W] - top[(x - 2) % W]     # <0: rising to the right = lit
            for y in range(max(0, y0), H):
                d = y - y0
                c = body
                if slope < 0 and d < strip:
                    c = lit
                elif slope > 0 and d < strip + 1:
                    c = shd
                put(img, x, y, c)

    ridge(14, (6, 3.5, 1.5), 0.6, ("#2d5670", "#3d7086", "#22405a"), 11, 5)
    ridge(33, (5, 3, 1.5), 2.4, ("#22405a", "#2d5670", "#1a3048"), 12, 4)
    return img


sh.add_img("mountain_near", mountain_near())


# ---------------------------------------------------------------------------
# Fireworks (white/grey: the game tints them)
# ---------------------------------------------------------------------------
FW, FG, FD = C["white"], "#d9d5d6", "#a9a5ae"


def firework(frame):
    img = blank(32, 32)
    cx = cy = 15.5
    rnd = random.Random(5)
    rays = 16
    spec = []
    for k in range(rays):
        a = 2 * math.pi * k / rays + rnd.uniform(-0.09, 0.09)
        ln = rnd.uniform(0.88, 1.0) if k % 2 == 0 else rnd.uniform(0.55, 0.72)
        spec.append((a, ln, k % 2 == 0))

    def at(r, a, droop):
        x = cx + math.cos(a) * r
        y = cy + math.sin(a) * r + droop * (r / 14.0) ** 2
        return int(round(x)), int(round(y))

    def plus(x, y, c):
        for (dx, dy) in ((0, 0), (1, 0), (-1, 0), (0, 1), (0, -1)):
            put(img, x + dx, y + dy, c)

    for (a, ln, long_) in spec:
        if frame == 0:
            if long_:
                for r in (2.5, 3.5):
                    put(img, *at(r, a, 0), color=FW)
            else:
                put(img, *at(2.5, a, 0), color=FG)
        elif frame == 1:
            R = 10.5 * ln
            r = 2.0
            while r <= R:
                put(img, *at(r, a, 0.6), color=FW)
                r += 0.5
            if long_:
                x, y = at(R + 1.5, a, 0.6)
                put(img, x, y, FG)
        elif frame == 2:
            R = 13.0 * ln
            r = 5.0
            while r <= R - 2.5:
                x, y = at(r, a, 1.5)
                if int(r) % 2 == 0:
                    put(img, x, y, FD if r < R * 0.6 else FG)
                r += 0.5
            x, y = at(R, a, 1.5)
            if long_:
                plus(x, y, FW)
            else:
                put(img, x, y, FW)
                xx, yy = at(R - 1, a, 1.5)
                put(img, xx, yy, FW)
        else:
            R = 13.6 * ln
            x, y = at(R, a, 3.5)
            put(img, x, y, FG if long_ else FD)
            put(img, x, y - 1, FD)
            if long_:
                put(img, x, y - 3, FD)
                xx, yy = at(R * 0.55, a + 0.25, 4.0)
                put(img, xx, yy, FD)
    if frame == 0:
        rect(img, 14, 14, 17, 17, FW)
        for (x, y) in ((13, 15), (13, 16), (18, 15), (18, 16), (15, 13), (16, 13), (15, 18), (16, 18)):
            put(img, x, y, FW)
    elif frame == 1:
        rect(img, 14, 14, 17, 17, FW)
        for (x, y) in ((13, 15), (13, 16), (18, 15), (18, 16), (15, 13), (16, 13), (15, 18), (16, 18)):
            put(img, x, y, FW)
    elif frame == 2:
        rect(img, 15, 15, 16, 16, FG)
    return img


for i in range(4):
    sh.add_img("firework_%d" % i, firework(i))

sh.add("rocket", """
.rR.
rRRT
.WW.
.Ww.
.Ww.
.yY.
.Oy.
..O.
""", {"r": C["r1"], "R": C["r2"], "T": C["r3"], "W": C["pl3"], "w": C["pl1"],
      "y": C["y3"], "Y": C["y4"], "O": C["o2"]})


# ---------------------------------------------------------------------------
# Save, previews, checks
# ---------------------------------------------------------------------------
REQUIRED = {}
for p_ in PEOPLE:
    REQUIRED[p_ + "_0"] = (PERSON_W, PERSON_H)
    REQUIRED[p_ + "_1"] = (PERSON_W, PERSON_H)
REQUIRED["oldmonk_0"] = (OLDMONK_W, OLDMONK_H)
REQUIRED["oldmonk_1"] = (OLDMONK_W, OLDMONK_H)
for n_ in ("balloon_red", "balloon_blue", "balloon_stripe"):
    REQUIRED[n_] = (48, 72)
REQUIRED.update({
    "balloon_shadow": (32, 12), "cloud_0": (48, 24), "cloud_1": (48, 24),
    "sun": (24, 24), "moon": (24, 24), "star_0": (5, 5), "star_1": (5, 5),
    "mountain_far": (160, 64), "mountain_near": (160, 48), "rocket": (4, 8),
})
for i in range(4):
    REQUIRED["firework_%d" % i] = (32, 32)


def check():
    names = sh.names()
    for n, size in REQUIRED.items():
        assert n in names, "missing sprite %s" % n
        assert sh.get(n).size == size, "%s is %s, wanted %s" % (n, sh.get(n).size, size)
    for n in names:
        im = sh.get(n)
        for (_, (r, g, b, a)) in im.getcolors(1 << 16):
            assert a in (0, 255), "%s has a semi-transparent pixel" % n
            assert not (a == 255 and (r, g, b) == (0, 0, 0)), "%s uses pure black" % n
    for n in [k for k, v in REQUIRED.items() if v == (PERSON_W, PERSON_H)] + ["balloon_red", "balloon_blue", "balloon_stripe",
                                                                 "oldmonk_0", "oldmonk_1"]:
        im = sh.get(n)
        assert any(im.getpixel((x, im.height - 1))[3] for x in range(im.width)), "%s floats above its base" % n
    check_oldmonk()
    print("check ok: %d sprites (%d required)" % (len(names), len(REQUIRED)))


def check_oldmonk():
    """The spec's limits for the seated monk, and the foot-warmer contract."""
    skin = (rgba(C["sk3"]), rgba(C["sk2"]))
    a, b = sh.get("oldmonk_0"), sh.get("oldmonk_1")
    assert a.width <= 24 and a.height <= 26, "oldmonk is %s, the limit is 24x26" % (a.size,)
    for n, im in (("oldmonk_0", a), ("oldmonk_1", b)):
        # every coloured pixel is closed in by the drawn outline
        for y in range(im.height):
            for x in range(im.width):
                p = im.getpixel((x, y))
                if not p[3] or p == rgba(C["outline"]):
                    continue
                for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                    nx_, ny_ = x + dx, y + dy
                    inside = 0 <= nx_ < im.width and 0 <= ny_ < im.height
                    assert inside and im.getpixel((nx_, ny_))[3], "%s has no outline at %d,%d" % (n, x, y)
        # the talk box draws chars/<key>_0 with its anchor at (16, 29) of a 32x32 box
        x0, y0 = 16 - im.width // 2, 29 - (im.height - 1)
        assert x0 >= 2 and y0 >= 2 and x0 + im.width <= 30, "%s does not sit inside the portrait box" % n
    # only the head moves between the two frames
    top = OLDMONK_H - 14
    assert a.crop((0, top, a.width, a.height)).tobytes() == b.crop((0, top, b.width, b.height)).tobytes()
    # two bare feet, side by side, on the last three rows either side of the centre line
    feet = [(x, y) for y in range(a.height - 4, a.height) for x in range(a.width) if a.getpixel((x, y)) in skin]
    left = [p for p in feet if p[0] < a.width // 2]
    right = [p for p in feet if p[0] >= a.width // 2]
    assert len(left) >= 8 and len(left) == len(right), "oldmonk's feet are lopsided"
    # a sleeping tibbie drawn at OLDMONK_DOG hides both feet in both sleep frames
    tib = load_sheet("tibbie")
    for dn in ("sleep_0", "sleep_1"):
        if dn not in tib:
            continue
        d = tib[dn]
        for (x, y) in feet:
            dx = x - a.width // 2 - OLDMONK_DOG[0] + d.width // 2
            dy = y - (a.height - 1) - OLDMONK_DOG[1] + (d.height - 1)
            assert 0 <= dx < d.width and 0 <= dy < d.height and d.getpixel((dx, dy))[3], \
                "tibbie/%s at %s leaves a toe showing at %d,%d" % (dn, OLDMONK_DOG, x, y)


def strip(names, path, scale, bg="#5fb04a", gap=3, tile=None):
    ims = [sh.get(n) for n in names]
    w = sum(i.width for i in ims) + gap * (len(ims) + 1)
    h = max(i.height for i in ims) + gap * 2
    out = blank(w, h, bg)
    if tile is not None:
        for ty in range(0, h, tile.height):
            for tx in range(0, w, tile.width):
                out.paste(tile, (tx, ty))
    x = gap
    for im in ims:
        out.alpha_composite(im, (x, h - gap - im.height))
        x += im.width + gap
    out = out.resize((w * scale, h * scale), Image.NEAREST)
    os.makedirs(PREVIEW_DIR, exist_ok=True)
    out.convert("RGB").save(path)
    return path


def oldmonk_preview(grass):
    """chars_oldmonk.png (8x) and chars_oldmonk_2x.png: the standing monk for
    scale, both frames with cold feet, both frames with a tibbie asleep on his
    feet at OLDMONK_DOG, and the two talk-box portraits."""
    tib = load_sheet("tibbie")
    W, H = 232, 52
    out = blank(W, H, "#5fb04a")
    if grass is not None:
        for ty in range(0, H, 16):
            for tx in range(0, W, 16):
                out.paste(grass, (tx, ty))

    def at(im, x, y):                      # bottom-centre anchor, as the game draws
        out.alpha_composite(im, (x - im.width // 2, y - (im.height - 1)))

    base = 34
    at(sh.get("monk_0"), 12, base)
    at(sh.get("oldmonk_0"), 40, base)
    at(sh.get("oldmonk_1"), 70, base)
    for i, x in enumerate((102, 134)):
        at(sh.get("oldmonk_%d" % i), x, base)
        if "sleep_%d" % i in tib:
            at(tib["sleep_%d" % i], x + OLDMONK_DOG[0], base + OLDMONK_DOG[1])
    for i, key in enumerate(("monk_0", "oldmonk_0")):
        bx, by = 158 + i * 36, 8
        rect(out, bx - 1, by - 1, bx + 32, by + 32, C["outline"])
        rect(out, bx, by, bx + 31, by + 31, C["pl2"])
        at(sh.get(key), bx + 16, by + 29)
    os.makedirs(PREVIEW_DIR, exist_ok=True)
    out.resize((W * 8, H * 8), Image.NEAREST).convert("RGB").save(PV % "oldmonk")
    out.resize((W * 2, H * 2), Image.NEAREST).convert("RGB").save(PV % "oldmonk_2x")


def previews():
    grass = None
    terr = load_sheet("terrain")
    if "grass_0" in terr:
        grass = terr["grass_0"]
    ppl = [p_ + "_0" for p_ in PEOPLE] + [p_ + "_1" for p_ in PEOPLE]
    strip(ppl[:6], PV % "people", 10, tile=grass)
    both = []
    for p_ in PEOPLE:
        both += [p_ + "_0", p_ + "_1"]
    strip(both, PV % "people_frames", 5, tile=grass)
    strip(ppl[6:], PV % "people_1", 10, tile=grass)
    strip(ppl, PV % "people_3x", 3, tile=grass)
    strip(["balloon_red", "balloon_blue", "balloon_stripe", "balloon_shadow"], PV % "balloons", 5, bg="#7cc4ea")
    strip(["cloud_0", "cloud_1", "sun", "moon", "star_0", "star_1", "rocket"], PV % "sky", 6, bg="#7cc4ea")
    strip(["firework_0", "firework_1", "firework_2", "firework_3", "rocket", "star_0", "star_1", "moon"],
          PV % "night", 6, bg="#27306b")
    far2 = blank(240, 118, "#7cc4ea")
    for x in (0, 160):
        far2.alpha_composite(sh.get("mountain_far"), (x, 2))
        far2.alpha_composite(sh.get("mountain_near"), (x, 68))
    far2.resize((960, 472), Image.NEAREST).convert("RGB").save(PV % "mtn")

    oldmonk_preview(grass)

    z = blank(32, 28, "#7cc4ea")
    z.alpha_composite(sh.get("balloon_red").crop((8, 44, 40, 72)))
    z.resize((32 * 12, 28 * 12), Image.NEAREST).convert("RGB").save(PV % "zoom")

    # title-sky mock: sky, far range, near ridge, clouds, sun, a balloon
    def sky_scene(path, sky, night=False):
        W, H = 320, 150
        out = blank(W, H, sky)
        far, near = sh.get("mountain_far"), sh.get("mountain_near")
        for x in range(0, W, 160):
            out.alpha_composite(far, (x, H - 48 - 36))
        for x in range(0, W, 160):
            out.alpha_composite(near, (x, H - 48))
        if night:
            out.alpha_composite(sh.get("moon"), (250, 10))
            rnd = random.Random(3)
            for i in range(26):
                out.alpha_composite(sh.get("star_%d" % (i % 2)), (rnd.randrange(W - 5), rnd.randrange(60)))
            out.alpha_composite(sh.get("firework_1"), (40, 8))
            out.alpha_composite(sh.get("firework_2"), (120, 20))
        else:
            out.alpha_composite(sh.get("sun"), (250, 10))
            out.alpha_composite(sh.get("cloud_0"), (30, 14))
            out.alpha_composite(sh.get("cloud_1"), (170, 34))
            out.alpha_composite(sh.get("balloon_red"), (110, 6))
            out.alpha_composite(sh.get("balloon_stripe"), (215, 50))
        out = out.resize((W * 3, H * 3), Image.NEAREST)
        out.convert("RGB").save(path)

    sky_scene(PV % "scene_day", "#7cc4ea")
    sky_scene(PV % "scene_pale", "#c4ecf7")
    sky_scene(PV % "scene_night", "#1d2450", night=True)

    # in-world mock: people on grass with a tibbie for scale, balloon overhead
    tib = {}
    for cand in ("tibbie", "tibbie_b", "tibbie_a", "tibbie_c"):
        tib = load_sheet(cand)
        if tib:
            break
    W, H = 208, 128
    out = blank(W, H, "#5fb04a")
    if grass is not None:
        for ty in range(0, H, 16):
            for tx in range(0, W, 16):
                out.paste(grass, (tx, ty))
    out.alpha_composite(sh.get("balloon_shadow"), (166, 76))
    for i, p_ in enumerate(PEOPLE):
        out.alpha_composite(sh.get(p_ + "_0"), (4 + i * 24, 124 - PERSON_H))
    if "side_idle" in tib:
        out.alpha_composite(tib["side_idle"], (150, 100))
    if "down_idle" in tib:
        out.alpha_composite(tib["down_idle"], (178, 100))
    out.alpha_composite(sh.get("balloon_blue"), (120, 2))
    out.alpha_composite(sh.get("balloon_red"), (64, -20))
    out = out.resize((W * 4, H * 4), Image.NEAREST)
    out.convert("RGB").save(PV % "scene_world")


if __name__ == "__main__":
    sh.save(preview=False)
    previews()
    check()
