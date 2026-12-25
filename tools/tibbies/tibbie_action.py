"""Little Lions: hero tibbie, action frames (round 2 part module).

    frames(T) -> {name: 24x24 RGBA image}

T is the art_tibbie module. Everything here is composed from its part grids
(HEAD_F, HEAD_S, HEAD_U, BODY_F, BODY_S, BODY_U, TAIL_*, LEG) plus a few new
grids for the parts that really change (open mouths, flying ears, a streaming
tail, galloping legs, the dig bow and the upright "tibbie dance" torso).
Only px.TIB role colours are used.

Frames: bark_down, bark_side, bark_up, dig_0, dig_1, run_side_0..3,
jump_side, dance_0..3.

    python3 tools/tibbies/tibbie_action.py      (checks + previews only)
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from px import *  # noqa: E402,F401

AIRBORNE = ("run_side_1", "run_side_3", "jump_side")


def P(text):
    return grid(text, TIB)


def patch(img, fixes):
    """Copy of img with [(x, y, role or '.')] applied."""
    out = img.copy()
    for x, y, r in fixes:
        out.putpixel((x, y), (0, 0, 0, 0) if r == "." else rgba(TIB[r]))
    return out


def rows(img, y0, y1):
    """Rows y0..y1-1 of a part."""
    return img.crop((0, y0, img.width, y1))


# ===========================================================================
# BARK
# ===========================================================================
# side: the upper jaw lifts with the head, the lower jaw stays: a dark gap
# open at the front, a bit of tongue inside
MOUTH_S = [
    (9, 6, "o"), (10, 6, "o"), (11, 6, "."),
    (6, 7, "I"), (9, 7, "t"), (10, 7, "M"), (11, 7, "o"),
    (7, 8, "o"), (10, 8, "o"),
]

# back view: a stiff tail, straight up like a little flag
TAIL_U_STIFF = P("""
..oooo...
.oTTTTo..
oTTTTTTo.
oTTUTTTo.
oUTTTTTo.
.oUTUTTo.
.oUUTTTo.
..oUUTTo.
...oUTo..
....oo...
""")


def bark_down(T):
    # the jaw drops a row (the head grows by one): a round "wuf" mouth,
    # dark inside with the tongue at the bottom
    h = T.HEAD_F
    lip = patch(rows(h, 7, 8), [(7, 0, "o"), (8, 0, "o")])
    jaw = patch(rows(h, 7, 8), [(7, 0, "t"), (8, 0, "t")])
    head = compose(16, 11, [(rows(h, 0, 7), 0, 0), (lip, 0, 7), (jaw, 0, 8), (rows(h, 8, 10), 0, 9)])
    # body up a pixel like the walk bob, skull one more, tail up
    return T.frame([
        (T.TAIL_F, 16, 7),
        (T.LEGS_F_STAND, 5, 17),
        (T.BODY_F, 5, 13),
        (head, 4, 3),
    ])


def bark_side(T):
    # everything but the planted legs pushes forward a pixel, head up one
    head = patch(T.HEAD_S, MOUTH_S)
    L = [("fh", 8), ("ff", 12), ("nh", 3), ("nf", 14)]
    parts = [(T.BODY_S, 3, 11)] + [(T.LEG[k], x, 19) for k, x in L] + [
        (T.TAIL_S, 3, 6),
        (head, 11, 4),
    ]
    return T.frame(parts)


def bark_up(T):
    # head thrown up: the neck row is repeated so the skull rises a pixel
    h = T.HEAD_U
    head = compose(16, 11, [(rows(h, 0, 8), 0, 0), (rows(h, 7, 10), 0, 8)])
    return T.frame([
        (T.LEGS_U_STAND, 5, 17),
        (T.BODY_U, 5, 13),
        (head, 4, 3),
        (TAIL_U_STIFF, 8, 8),
    ])


# ===========================================================================
# DIG (side view, play-bow: rump up, chest down)
# ===========================================================================
DIG_BODY = P("""
....oooooo..............
..ooAAAAAAoo............
.oBAAAAAAAAAo...........
.oBBAAAAAAAAAoo.........
.oBBBAAABBAAAAAo........
.oDBBBBBBBBBAAAAoo......
.oDDBBBBBBBBBBAAAAo.....
.oDDDBBDDDBBBBBAAAWo....
..oBBBooDDDDBBBBAWWo....
..oBBBo.oDooDDBBBWWo....
..oBBBo.oDo.ooDBBXXo....
..oBBBBooDDo..ooooo.....
..oooooooooo............
""")  # at y=9

PAW_N_FWD = P("""
oSSSSo
oooooo
""")
PAW_N_BACK = P("""
oSSo
oSSo
oooo
""")
PAW_F_FWD = P("""
osso
oooo
""")


def lean(img, n, dx):
    """Top n rows of a part pushed sideways by dx (1 px of slack each side)."""
    out = blank(img.width + 2, img.height)
    out.alpha_composite(rows(img, 0, n), (1 + dx, 0))
    out.alpha_composite(rows(img, n, img.height), (1, n))
    return out


def dig(T, k):
    if k == 0:
        parts = [
            (DIG_BODY, 0, 9),
            (lean(T.TAIL_S, 4, -1), 0, 3),
            (T.HEAD_S, 11, 11),
            (PAW_N_FWD, 17, 20),
        ]
    else:
        parts = [
            (DIG_BODY, 0, 9),
            (lean(T.TAIL_S, 4, 1), 0, 3),
            (T.HEAD_S, 11, 12),
            (PAW_F_FWD, 19, 20),
            (PAW_N_BACK, 14, 19),
        ]
    # the idle tail leans on the head; here its front edge is in the open
    return T.frame(parts, fixes=[(9, 8, "o")])


# ===========================================================================
# RUN / JUMP (side view)
# ===========================================================================
HEAD_RUN = P("""
.....oooooo...
...ooHHHHHHo..
.ooEEEHHHHHHo.
oFEEEEEHHheHo.
oFFEEEEEHeeMMn
.oFFEEEEIeeMNo
..ooFEEIIIINNo
....oooIIIMMo.
........oooo..
""")

# the same head a beat later: the ear has dropped a pixel
HEAD_RUN_LOW = P("""
.....oooooo...
...ooHHHHHHo..
..oEEEHHHHHHo.
.oEEEEEHHheHo.
oFEEEEEEHeeMMn
oFFFEEEEIeeMNo
.oooFEEIIIINNo
....oooIIIMMo.
........oooo..
""")

TAIL_RUN = P("""
..oooo....
.oTTTTooo.
oTTTTTTTTo
oUUTTTTUTT
.ooUUUTTT.
...oooo...
""")

# legs under the body, full-width grids (x=3, first row = body bottom outline)
LEGS_RUN = {
    # hind feet planted well forward, front paws folded back and off the ground
    0: """
.oBBBooooosSSSo
..oBBBo..oSSSo.
...oSSSSo.oooo.
...oooooo......
""",
    # front paws planted, hind legs tucked up and coming forward
    2: """
.oBBBBoooooSSSo
..oBBBBo..oSSo.
...ooooo..oSSSo
..........ooooo
""",
}
# extended
NH_OUT = P("""
...oBBBo
.ooBBBo.
oSSSoo..
oooo....
""")
NF_OUT = P("""
oSSoo...
.oSSSSSo
..oooooo
""")
FF_OUT = P("""
ossso.
.oosso
...ooo
""")
NH_PUSH = P("""
...oBBo
..oBBo.
.oSSSo.
.oooo..
""")


def run(T, k):
    if k in (0, 2):
        return T.frame([
            (T.BODY_S, 3, 10),
            (P(LEGS_RUN[k]), 3, 18),
            (TAIL_RUN, 0, 7 + k // 2),
            (HEAD_RUN_LOW, 9, 4),
        ])
    if k == 1:
        return T.frame([
            (T.BODY_S, 3, 9),
            (FF_OUT, 17, 15),
            (NH_OUT, 0, 17), (NF_OUT, 15, 17),
            (TAIL_RUN, 0, 7),
            (HEAD_RUN, 9, 3),
        ])
    return T.frame([
        (T.BODY_S, 3, 9),
        (FF_OUT, 17, 15),
        (NH_PUSH, 1, 17), (NF_OUT, 15, 17),
        (TAIL_RUN, 0, 6),
        (HEAD_RUN, 9, 3),
    ])


def jump(T):
    b = T.BODY_S
    rear, fore = b.crop((0, 0, 9, b.height)), b.crop((9, 0, b.width, b.height))
    return T.frame([
        (rear, 3, 8), (fore, 12, 7),
        (P("oBBBo\nooooo"), 3, 16), (P("oSSSSo\n.ooooo"), 15, 15),
        (TAIL_RUN, 0, 6),
        (HEAD_RUN, 9, 1),
    ], fixes=[(12, 8, "o")])


# ===========================================================================
# THE TIBBIE DANCE (front view, upright on the hind legs)
# ===========================================================================
# chest and arms: forelegs folded against the chest, white paws dangling in
# front of the bib (each paw sits in a dark U so it reads on the white)
DANCE_UP = P("""
..oAAWWWWAAo..
.oAAWWWWWWAAo.
.oABoWWWWoABo.
.oBSSoWWoSSBo.
.ooSSoWWoSSoo.
..oooXWWXooo..
""")
DANCE_UP_HIGH = P("""
..oAAWWWWAAo..
.oABoWWWWoABo.
.oBSSoWWoSSBo.
.ooSSoWWoSSoo.
..oooXWWXooo..
..oBXWWWWXDo..
""")
# belly, haunches, hind feet
DANCE_LOW = P("""
..oBXWWWWXDo..
..oBBXWWXBDo..
.oBBBBXXBBDDo.
.oDBBBooBBDDo.
.oBBBo..oBBDo.
.ooooo..ooooo.
""")
DANCE_LOW_L = P("""
..oBXWWWWXDo..
..oBBXWWXBDo..
.oBBBBXXBBDDo.
.oBBBBooBBDDo.
.ooooo..oBBDo.
........ooooo.
""")  # viewer-left foot lifted
DANCE_LOW_R = P("""
..oBXWWWWXDo..
..oBBXWWXBDo..
.oBBBBXXBBDDo.
.oDBBBooBBBDo.
.oBBBo..ooooo.
.ooooo........
""")  # viewer-right foot lifted


def dance(T, k):
    dx = (-1, 0, 1, 0)[k]
    up = DANCE_UP_HIGH if k == 1 else DANCE_UP
    low = (DANCE_LOW_R, DANCE_LOW, DANCE_LOW_L, DANCE_LOW)[k]
    head = patch(T.HEAD_F, [(7, 7, "t"), (8, 7, "t")])
    return T.frame([
        (T.TAIL_F, 16 - dx, 12),
        (low, 5, 16),
        (up, 5 + dx, 10),
        (head, 4 + dx, 1),
    ])


# ===========================================================================
def frames(T):
    out = {
        "bark_down": bark_down(T),
        "bark_side": bark_side(T),
        "bark_up": bark_up(T),
        "dig_0": dig(T, 0),
        "dig_1": dig(T, 1),
        "jump_side": jump(T),
    }
    for k in range(4):
        out["run_side_%d" % k] = run(T, k)
    for k in range(4):
        out["dance_%d" % k] = dance(T, k)
    return out


# ===========================================================================
# Checks and previews (artist only)
# ===========================================================================
def check(fr):
    allowed = {rgba(v) for k, v in TIB.items() if k != "c"}
    ok = True
    for n, im in fr.items():
        want = (32, 32) if n.startswith("portrait") else (24, 24)
        if im.size != want or im.mode != "RGBA":
            print("SIZE/MODE", n, im.size, im.mode)
            ok = False
        px_ = im.load()
        xs, ys = [], []
        for y in range(im.height):
            for x in range(im.width):
                p = px_[x, y]
                if p[3] == 0:
                    continue
                if p not in allowed:
                    print("BAD COLOUR", n, x, y, p)
                    ok = False
                xs.append(x)
                ys.append(y)
        info = "%-12s x %2d..%2d (centre %4.1f)  y %2d..%2d" % (
            n, min(xs), max(xs), (min(xs) + max(xs) + 1) / 2.0, min(ys), max(ys))
        if want == (24, 24):
            if n in AIRBORNE:
                if max(ys) > 21:
                    info += "   <-- below the ground"
                    ok = False
                info += "   (airborne, %d px up)" % (21 - max(ys))
            elif max(ys) != 21:
                info += "   <-- feet not on row 21"
                ok = False
        print(info)
    print("checks ok" if ok else "CHECKS FAILED")
    return ok


def sheet_png(rows_, path, scale=8, mapping=None, bg="#5fb04a", gap=2):
    """rows_: list of lists of images -> contact sheet."""
    cw = max(i.width for r in rows_ for i in r) + gap
    ch = max(i.height for r in rows_ for i in r) + gap
    cols = max(len(r) for r in rows_)
    out = blank(cols * cw + gap, len(rows_) * ch + gap, bg)
    for j, r in enumerate(rows_):
        for i, im in enumerate(r):
            if mapping:
                im = recolor(im, mapping)
            out.alpha_composite(im, (gap + i * cw, gap + j * ch + (ch - gap - im.height)))
    out = out.resize((out.width * scale, out.height * scale), Image.NEAREST)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    out.convert("RGB").save(path)
    return path


def gif(ims, path, ms=140, scale=6, bg="#5fb04a"):
    fr = []
    for im in ims:
        c = blank(28, 28, bg)
        c.alpha_composite(im, (2, 2))
        fr.append(c.resize((28 * scale, 28 * scale), Image.NEAREST).convert("P", palette=Image.ADAPTIVE))
    fr[0].save(path, save_all=True, append_images=fr[1:], duration=ms, loop=0, disposal=2)


def dump(fr, name):
    inv = {rgba(v): k for k, v in TIB.items()}
    im = fr[name]
    print(name)
    print("    " + "".join(str(x % 10) for x in range(im.width)))
    for y in range(im.height):
        print("%2d  " % y + "".join(
            inv.get(im.getpixel((x, y)), "?") if im.getpixel((x, y))[3] else "." for x in range(im.width)))


if __name__ == "__main__":
    import art_tibbie as T

    fr = frames(T)
    ok = check(fr)
    allf = {n: T.sh.get(n) for n in T.sh.names()}
    allf.update(fr)
    pj = lambda n: os.path.join(PREVIEW_DIR, "tibbie_action_" + n)
    pick = lambda names: [allf[n] for n in names]
    RUN = ["run_side_%d" % k for k in range(4)]
    DANCE = ["dance_%d" % k for k in range(4)]

    # 8x: my frames next to the frames they derive from
    sheet_png([pick(["down_idle", "bark_down", "side_idle", "bark_side", "up_idle", "bark_up"])],
              pj("bark_8x.png"))
    sheet_png([pick(["side_idle", "dig_0", "dig_1"])], pj("dig_8x.png"))
    sheet_png([pick(["side_walk_0"] + RUN + ["jump_side"])], pj("run_8x.png"))
    sheet_png([pick(["down_idle", "sit_down"] + DANCE)], pj("dance_8x.png"))

    # true size on grass, and the same strip in two other coats
    mine = [pick(["bark_down", "bark_side", "bark_up", "dig_0", "dig_1", "jump_side"]),
            pick(RUN), pick(DANCE)]
    sheet_png(mine, pj("3x.png"), scale=3)
    sheet_png(mine, pj("3x_bt.png"), scale=3, mapping=T.BT)
    sheet_png(mine, pj("3x_white.png"), scale=3, mapping=T.WH)
    sheet_png(mine, pj("6x_bt.png"), scale=6, mapping=T.BT)
    sheet_png(mine, pj("6x_white.png"), scale=6, mapping=T.WH)

    # animations: gif + side-by-side strip
    anims = {
        "bark_down": (["down_idle", "bark_down", "down_idle", "down_idle"], 150),
        "bark_side": (["side_idle", "bark_side", "side_idle", "side_idle"], 150),
        "bark_up": (["up_idle", "bark_up", "up_idle", "up_idle"], 150),
        "dig": (["dig_0", "dig_1"], 140),
        "run": (RUN, 100),
        "jump": (["side_idle", "run_side_0", "jump_side", "jump_side", "run_side_2"], 120),
        "dance": (DANCE, 220),
    }
    for n, (names, ms) in anims.items():
        gif(pick(names), pj(n + ".gif"), ms=ms)
        sheet_png([pick(names)], pj(n + "_strip.png"), scale=6)

    for n in sys.argv[1:]:
        dump(allf, n)
    if not ok:
        sys.exit(1)
