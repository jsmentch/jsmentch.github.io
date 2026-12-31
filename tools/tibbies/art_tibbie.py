"""Little Lions: hero tibbie sheet, candidate B (part-based).

Every view is built from a few small part grids (head, body, tail, legs)
composed with per-frame offsets, so all frames of a view share one polished
head and the walk cycles cannot jitter. Only px.TIB role keys are used.

    python3 tools/tibbies/art_tibbie_b.py
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from px import *  # noqa: E402,F401

PREV = PREVIEW_DIR
W = H = 24


def P(text):
    """Part grid -> image, TIB roles only."""
    return grid(text, TIB)


def frame(parts, fixes=(), w=W, h=H):
    """parts: [(img, x, y)] back to front. fixes: [(x, y, role or '.')]."""
    img = compose(w, h, parts)
    for x, y, r in fixes:
        if r == ".":
            img.putpixel((x, y), (0, 0, 0, 0))
        else:
            put(img, x, y, TIB[r])
    return img


def mirror_rows(text):
    """Left-half grid -> full symmetric grid text."""
    rows = [r.strip() for r in text.strip("\n").split("\n") if r.strip()]
    wid = max(len(r) for r in rows)
    out = []
    for r in rows:
        assert len(r) == wid, (r, len(r), wid)
        out.append(r + r[::-1])
    return "\n".join(out)


# ===========================================================================
# FRONT VIEW (facing the camera)
# ===========================================================================
HEAD_F = P("""
.....oooooo.....
...ooHHHHHHoo...
..oHHHHHHHHHHo..
.oEHheHHHHheHEo.
oEEIeeHHHHeeIEEo
oEEIeeIMMIeeIEEo
oFEEIIMnnMIIEEFo
oFFEoINNNNIoEFFo
oFFFooooooooFFFo
.ooo........ooo.
""")

# chest + ruff + shoulders, no legs (14 wide)
BODY_F = P("""
..oAAWWWWAAo..
.oAAWWWWWWAAo.
oAABWWWWWWBABo
oABBXWWWWXBBBo
""")

# front legs + hind slivers (14 wide). The first row hides behind the body
# so the body can bob up a pixel without opening a gap.
LEGS_F_STAND = P("""
oBDoSSXXSSoDDo
oBDoSSXXSSoDDo
oDDoSSooSSoDDo
.ooSSSooSSSoo.
..oooo..oooo..
""")
# viewer-left paw planted forward, viewer-right paw lifted
LEGS_F_L = P("""
oBDoSSXXSSoDDo
oBDoSSXXSSoDDo
oDDoSSooSsoDDo
.ooSSSo.ooooo.
..oooo........
""")
LEGS_F_R = flip_h(LEGS_F_L)

TAIL_F = P("""
..oo...
.oTTo..
.oTTTo.
oTTTTTo
oUTTTTo
oUUTTTo
.oUUTo.
..ooo..
""")


def front(dy=0, legs=LEGS_F_STAND, tail_dx=0, tail_dy=0, fixes=(), tail_left=False):
    # the plume shows beside the rump; tail_left puts it on the viewer's left (the wag)
    tail = (flip_h(TAIL_F), 1 - tail_dx, 9 + dy + tail_dy) if tail_left else (TAIL_F, 16 + tail_dx, 9 + dy + tail_dy)
    parts = [
        tail,
        (legs, 5, 17),
        (BODY_F, 5, 14 + dy),
        (HEAD_F, 4, 5 + dy),
    ]
    return frame(parts, fixes)


# ===========================================================================
# SIDE VIEW (facing right)
# ===========================================================================
HEAD_S = P("""
...oooooo...
.ooHHHHHHo..
oEEEHHHHHHo.
oEEEEHHheHo.
oEEEEEHeeMMn
oFEEEEIeeMNo
oFFEEEIIINNo
oFFFEEoIMMo.
.oFFFEo.oo..
..oooo......
""")

BODY_S = P("""
....ooooooooo....
..ooAAAAAAAAAo...
.oBAAAAAAAAAAAWWo
oBBAAAAABBAAAWWWo
oBBBAABBBBBAAWWWo
oDBBBBBBBBBBAAWWo
oDDBBBBVVVVVVAXXo
oDDDVVvvvvvVVVVo.
.ooooooooooooooo.
""")

TAIL_S = P("""
..oooo...
.oTTTToo.
oTTTTTTTo
oTUUTTTTo
oUTTUTTTo
.oTTTUTTT
..oUUUTT.
""")

# legs: 2 fill rows + outline (y 19..21), all drawn over the body's bottom
# outline. Near legs are 4 wide with a little toe pointing forward; far legs
# are 3 wide and shaded. The "_t" (tall) versions add a coat-coloured row on
# top for the frames where the body bobs up a pixel.
LEG = {}


def _legs():
    # X = upper leg, Z = paw. Hind legs are coat-coloured with a sock-coloured paw.
    for key, a, paw, top in (("nf", "S", "S", "B"), ("nh", "B", "S", "B")):
        for tall in (0, 1):
            pre = ("oYYo.\n" if tall else "")
            t = "_t" if tall else ""
            mk = lambda txt: P((pre + txt).replace("X", a).replace("Z", paw).replace("Y", top))
            LEG[key + t] = mk("oXXo.\noZZZo\nooooo")
            LEG[key + "_fwd" + t] = mk("oXXo...\n..oZZZo\n..ooooo")
            LEG[key + "_back" + t] = mk("..oXXo\noZZZo.\nooooo.")
            LEG[key + "_up" + t] = mk("oZZZo\nooooo")
    for key, a, paw, top in (("ff", "s", "s", "D"), ("fh", "D", "s", "D")):
        for tall in (0, 1):
            pre = ("oYo\n" if tall else "")
            t = "_t" if tall else ""
            mk = lambda txt: P((pre + txt).replace("X", a).replace("Z", paw).replace("Y", top))
            LEG[key + t] = mk("oXo\noZo\nooo")
            LEG[key + "_fwd" + t] = mk("oXo.\n.oZo\n.ooo")
            LEG[key + "_back" + t] = mk(".oXo\noZo.\nooo.")
            LEG[key + "_up" + t] = mk("oZo\nooo")


_legs()


# the plume flopped over to the far side of the back: only its top shows above the spine
TAIL_S_FAR = P("""
..oooo...
.oUTTUoo.
oUTUUTUUo
oUUUUUUUo
oUUUUUUUo
""")


def side(dy=0, legs="stand", tail_dy=0, fixes=(), tail_far=False):
    L = {
        "stand": [("fh", 8), ("ff", 12), ("nh", 3), ("nf", 14)],
        "a": [("fh_fwd", 8), ("ff_back", 11), ("nh_back", 1), ("nf_fwd", 14)],
        "pass1": [("fh", 8), ("ff", 12), ("nh", 3), ("nf_up", 14)],
        "b": [("fh_back", 7), ("ff_fwd", 12), ("nh_fwd", 3), ("nf_back", 12)],
        "pass2": [("fh", 8), ("ff_up", 12), ("nh", 3), ("nf", 14)],
    }[legs]
    t = "_t" if dy < 0 else ""
    L = [(LEG[k + t], x, 19 + dy) for k, x in L]
    if tail_far:
        parts = [(TAIL_S_FAR, 3, 7 + dy + tail_dy), (BODY_S, 2, 11 + dy)] + L + [(HEAD_S, 10, 5 + dy)]
    else:
        parts = [(BODY_S, 2, 11 + dy)] + L + [
            (TAIL_S, 2, 7 + dy + tail_dy),
            (HEAD_S, 10, 5 + dy),
        ]
    return frame(parts, fixes)


# ===========================================================================
# BACK VIEW (back to the camera)
# ===========================================================================
HEAD_U = P("""
.....oooooo.....
...ooHHHHHHoo...
..oHHHHHHHHHHo..
.oEHHHHHHHHHHEo.
oEEIHHHHHHHHIEEo
oEEIIHHHHHHIIEEo
oFEEIIIIIIIIEEFo
oFFEoJIIIIJoEFFo
oFFFooooooooFFFo
.ooo........ooo.
""")

BODY_U = P("""
..oAAAAAAAAo..
.oAAAAAAAAAAo.
oAAAAAAAAAABBo
oBAAAAAAAABBBo
""")

LEGS_U_STAND = P("""
oBBAAAAAABBBDo
oBBAAAAAABBBDo
oDBBBoDDoBBDDo
.oSSSo..oSSso.
..ooo....ooo..
""")
LEGS_U_L = P("""
oBBAAAAAABBBDo
oBBAAAAAABBBDo
oDBBBoDDoBBDDo
.oSSSo..ooooo.
..ooo.........
""")
LEGS_U_R = P("""
oBBAAAAAABBBDo
oBBAAAAAABBBDo
oDBBBoDDoBBDDo
.ooooo..oSSso.
.........ooo..
""")

TAIL_U = P("""
..oooo...
.oTTTTo..
oTTTTTTo.
oTTUTTTTo
oUTTTTTTo
oUUTUTTTo
.oUUTTTTo
..ooUTTo.
....ooo..
""")


def back(dy=0, legs=LEGS_U_STAND, tail_dx=0, fixes=(), tail_right=False):
    # the plume lies over the back to the left; tail_right mirrors it about its root (the wag)
    tail = (flip_h(TAIL_U), 8 + tail_dx, 11 + dy) if tail_right else (TAIL_U, 6 + tail_dx, 11 + dy)
    parts = [
        (legs, 5, 17),
        (BODY_U, 5, 14 + dy),
        (HEAD_U, 4, 5 + dy),
        tail,
    ]
    return frame(parts, fixes)


# ===========================================================================
# SIT (lookout pose) and SLEEP
# ===========================================================================
SIT_BODY = P("""
....oAWWWWAo....
...oAAWWWWAAo...
..oAAWWWWWWAAo..
..oABWWWWWWBBo..
.oABBXWWWWXBBBo.
.oBBBBXWWXBBBDo.
oABBBoSSoSSoBBDo
oBBBDoSSoSSoDBDo
oBBDooSSoSSooDDo
.oooooooooooooo.
""")


def sit():
    parts = [
        (TAIL_F, 16, 11),
        (SIT_BODY, 4, 12),
        (HEAD_F, 4, 4),
    ]
    return frame(parts)


SLEEP_BODY = P("""
......ooooooooo.......
....ooAAAAAAAAAooo....
..ooAAAAAAAAAAAAAAoo..
.oAAAAAAAAAAAAAAAAABo.
.oBAAAAAAAAAAAAAAABBBo
oBBAAAABBBBAAAAAABBBDo
oBBAABBBBBBBBBBBBBBDDo
oBBBBBBBBDDDDDDDDDDDDo
oDBBBBBDDDDDDDDDDDDDDo
oDDBBDDDDDDDDDDDDDDDDo
oDDDDDDDDDDDDDDDDDDDDo
.oooooooooooooooooooo.
""")
SLEEP_TAIL = P("""
..ooo....
.oTTTo...
oTTTTToo.
oTUTTTTTo
oUUTTUTTo
.oooooooo
""")
SLEEP_HEAD = P("""
.....oooooo.....
...ooHHHHHHoo...
..oHHHHHHHHHHo..
.oEHHHHHHHHHHEo.
.oEIHHHHHHHHIEo.
oEEIeeIMMIeeIEEo
oFEEIIMnnMIIEEFo
oFFEoINNNNIoEFFo
oFFooSSooSSooFFo
.oooooooooooooo.
""")


def sleep():
    return frame([(SLEEP_BODY, 1, 10), (SLEEP_TAIL, 1, 16), (SLEEP_HEAD, 7, 12)])


# ===========================================================================
# PORTRAIT 32x32
# ===========================================================================
PORTRAIT_HALF = """
................
............oooo
.........oooHHHH
.......ooHHHHHHH
....oooHHHHHHHHH
...oEEoIHHHHHHHH
..oEEEEIHHHHHHHH
.oEEEEEIHHHHHHHH
.oEEEEEIIHHHHHHH
oEEEEEIIHHHHHHHH
oEEFEEIIeeeIHHHH
oEEFEEIeeeeeIHHH
oEFEEFIeeeeeIHIM
oEFEEFIeeeeeIMnn
oEFEEFEIeeeINNnn
oFFEEFEEIIIINNNn
oFFEFFEEEIIIMMMo
oFFEFFFEEIIIoMMo
.oFEFFFEEoIIMooM
.oFFFFFEoAoIIMMM
.oFFFFFEoAAooooo
..oFFFFoAAAAWWWW
..oFoFFoAAAWWWWW
...o.ooAABAAWWWW
....oAAABAWWWWWW
...oAAABBAAWWWWW
..oAABBBAWWWWWWW
..oABBBBAAXWWWWW
.oABBDBBBXWWWWWW
.oBBDDBBBBXWWXWW
.oBDDBBDBBXXWWXW
..oooooooooooooo
"""


def portrait():
    img = grid(mirror_rows(PORTRAIT_HALF), TIB)
    # eye highlights (top-left of each eye, same side on both eyes)
    for x, y in ((8, 11), (9, 11), (8, 12), (21, 11), (22, 11), (21, 12)):
        put(img, x, y, TIB["h"])
    # light comes from the top-left: shade the right side of the skull
    Hc, Ic = rgba(TIB["H"]), rgba(TIB["I"])
    for y in range(2, 10):
        xs = [x for x in range(16, 32) if img.getpixel((x, y)) == Hc]
        for x in xs[-2:]:
            img.putpixel((x, y), Ic)
    put(img, 14, 13, TIB["M"])  # nose glint
    return img


# ===========================================================================
# Build
# ===========================================================================
sh = Sheet("tibbie")
sh.meta["roles"] = TIB

sh.add_img("down_idle", front())
# walking wags the tail from side to side: two frames on each side, tucked in on the way across
sh.add_img("down_walk_0", front(legs=LEGS_F_L))
sh.add_img("down_walk_1", front(dy=-1, tail_dy=1, tail_dx=-2))
sh.add_img("down_walk_2", front(legs=LEGS_F_R, tail_left=True))
sh.add_img("down_walk_3", front(dy=-1, tail_dy=1, tail_dx=-2, tail_left=True))

sh.add_img("side_idle", side())
sh.add_img("side_walk_0", side(legs="a"))
sh.add_img("side_walk_1", side(dy=-1, legs="pass1", tail_dy=1))
sh.add_img("side_walk_2", side(legs="b", tail_far=True))
sh.add_img("side_walk_3", side(dy=-1, legs="pass2", tail_dy=1, tail_far=True))

sh.add_img("up_idle", back())
sh.add_img("up_walk_0", back(legs=LEGS_U_L, tail_dx=-1))
sh.add_img("up_walk_1", back(dy=-1, tail_dx=1))
sh.add_img("up_walk_2", back(legs=LEGS_U_R, tail_dx=1, tail_right=True))
sh.add_img("up_walk_3", back(dy=-1, tail_dx=-1, tail_right=True))

sh.add_img("sit_down", sit())
sh.add_img("sleep_0", sleep())
sh.add_img("portrait_neutral", portrait())


# ---------------------------------------------------------------------------
# Checks
# ---------------------------------------------------------------------------
def check():
    allowed = {rgba(v) for k, v in TIB.items() if k != "c"}
    ok = True
    for n, im, _ in sh.sprites:
        want = (32, 32) if n.startswith("portrait") else (24, 24)
        if im.size != want:
            print("SIZE", n, im.size)
            ok = False
        px_ = im.load()
        xs, ys = [], []
        for y in range(im.height):
            for x in range(im.width):
                p = px_[x, y]
                if p[3] == 0:
                    continue
                if p[3] != 255 or p not in allowed:
                    print("BAD COLOUR", n, x, y, p)
                    ok = False
                xs.append(x)
                ys.append(y)
        info = "%-18s x %2d..%2d (centre %.1f)  y %2d..%2d" % (
            n, min(xs), max(xs), (min(xs) + max(xs) + 1) / 2.0, min(ys), max(ys))
        if want == (24, 24) and max(ys) != 21 and n not in AIRBORNE:
            info += "   <-- feet not on row 21"
            ok = False
        print(info)
    print("checks ok" if ok else "CHECKS FAILED")


# ---------------------------------------------------------------------------
# Previews
# ---------------------------------------------------------------------------
BT = {  # black and tan
    TIB["A"]: "#5b5566", TIB["B"]: "#403b4a", TIB["D"]: "#2f2a38",
    TIB["V"]: "#403b4a", TIB["v"]: "#2f2a38",
    TIB["H"]: "#5a5465", TIB["I"]: "#3f3a49", TIB["J"]: "#2e2937",
    TIB["E"]: "#3a3544", TIB["F"]: "#28232f",
    TIB["M"]: "#c98a4e", TIB["N"]: "#8f5a30",
    TIB["W"]: "#e0a45c", TIB["X"]: "#b87c40",
    TIB["S"]: "#dfa35b", TIB["s"]: "#b77b3f",
    TIB["T"]: "#57515f", TIB["U"]: "#c58648",
    TIB["o"]: "#17121c",
}
WH = {  # white / cream
    TIB["A"]: "#ffffff", TIB["B"]: "#f1ece6", TIB["D"]: "#d2cbd0",
    TIB["V"]: "#f1ece6", TIB["v"]: "#d2cbd0",
    TIB["H"]: "#fffffe", TIB["I"]: "#f0ebe5", TIB["J"]: "#d1cacf",
    TIB["E"]: "#f3dfc0", TIB["F"]: "#dcc09a",
    TIB["M"]: "#e9e0dc", TIB["N"]: "#b9a8a8",
    TIB["W"]: "#fefefe", TIB["X"]: "#e4dfe4",
    TIB["S"]: "#fdfdfd", TIB["s"]: "#e3dee3",
    TIB["T"]: "#fffdf4", TIB["U"]: "#e6dccc",
}


FOX = {  # François: fox red, white chest, belly and feet. Keep in step with D.coats.fox in data.js.
    TIB["A"]: "#f0a253", TIB["B"]: "#d67b33", TIB["D"]: "#a3521f",
    TIB["H"]: "#f0a253", TIB["I"]: "#d67b33", TIB["J"]: "#a3521f",
    TIB["E"]: "#bf682b", TIB["F"]: "#8b431e",
    TIB["M"]: "#7d6d69", TIB["N"]: "#40332f",
    TIB["W"]: "#fffaf2", TIB["X"]: "#e8dccb",
    TIB["S"]: "#fffaf2", TIB["s"]: "#e8dccb",
    TIB["V"]: "#fffaf2", TIB["v"]: "#e8dccb",
    TIB["T"]: "#f4bd7e", TIB["U"]: "#d9823c",
}


def strip(names, path, scale=8, mapping=None, bg="#5fb04a", gap=2):
    ims = [sh.get(n) for n in names]
    if mapping:
        ims = [recolor(i, mapping) for i in ims]
    w = sum(i.width + gap for i in ims) + gap
    h = max(i.height for i in ims) + 2 * gap
    out = blank(w, h, bg)
    x = gap
    for i in ims:
        out.alpha_composite(i, (x, h - gap - i.height))
        x += i.width + gap
    out = out.resize((w * scale, h * scale), Image.NEAREST)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    out.convert("RGB").save(path)
    return path


def rows_preview(rows, path, scale=8, mapping=None, bg="#5fb04a", gap=2):
    """rows: list of lists of frame names."""
    cw, ch = 24 + gap, 24 + gap
    for r in rows:
        for n in r:
            cw = max(cw, sh.get(n).width + gap)
            ch = max(ch, sh.get(n).height + gap)
    cols = max(len(r) for r in rows)
    out = blank(cols * cw + gap, len(rows) * ch + gap, bg)
    for j, r in enumerate(rows):
        for i, n in enumerate(r):
            im = sh.get(n)
            if mapping:
                im = recolor(im, mapping)
            out.alpha_composite(im, (gap + i * cw, gap + j * ch + (ch - gap - im.height)))
    out = out.resize((out.width * scale, out.height * scale), Image.NEAREST)
    out.convert("RGB").save(path)
    return path


def previews():
    walks = [["%s_walk_%d" % (v, i) for i in range(4)] for v in ("down", "side", "up")]
    rows_preview(walks, os.path.join(PREV, "tibbie_walks.png"), scale=8)
    rows_preview([["down_idle", "side_idle", "up_idle", "sit_down", "sleep_0"]],
                 os.path.join(PREV, "tibbie_poses.png"), scale=8)
    rows_preview([["sit_down", "sleep_0", "up_idle"]],
                 os.path.join(PREV, "tibbie_zoom.png"), scale=14)
    rows_preview([["down_idle", "side_idle", "side_walk_0"]],
                 os.path.join(PREV, "tibbie_zoom2.png"), scale=14)
    strip(["portrait_neutral"], os.path.join(PREV, "tibbie_portrait.png"), scale=12, bg="#e8decb")
    poses = [["down_idle", "side_idle", "up_idle", "sit_down", "sleep_0", "portrait_neutral"]]
    rows_preview(poses, os.path.join(PREV, "tibbie_recolor_bt.png"), scale=8, mapping=BT)
    rows_preview(poses, os.path.join(PREV, "tibbie_recolor_white.png"), scale=8, mapping=WH)

    # animated walk cycles (for humans; 6 fps like the game)
    for v in ("down", "side", "up"):
        fr = []
        for i in range(4):
            im = blank(28, 28, "#5fb04a")
            im.alpha_composite(sh.get("%s_walk_%d" % (v, i)), (2, 2))
            fr.append(im.resize((28 * 6, 28 * 6), Image.NEAREST).convert("P", palette=Image.ADAPTIVE))
        fr[0].save(os.path.join(PREV, "tibbie_walk_%s.gif" % v), save_all=True,
                   append_images=fr[1:], duration=160, loop=0)

    # true-size check: 3x and 4x on grass
    rows_preview(walks + [["sit_down", "sleep_0"]], os.path.join(PREV, "tibbie_3x.png"), scale=3)

    # scene: dog standing + sitting on grass next to a 16px placeholder crate
    g = noise_tile([C["g2"], C["g1"], C["g3"]], [20, 2, 2], seed=3, clumps=2)
    crate = grid("""
    oooooooooooooooo
    obbbbbbbbbbbbbbo
    obccccccccccccbo
    obcaccccccccacbo
    obccaccccccaccbo
    obcccaccccacccbo
    obccccaccaccccbo
    obcccccaacccccbo
    obcccccaacccccbo
    obccccaccaccccbo
    obcccaccccacccbo
    obccaccccccaccbo
    obcaccccccccacbo
    obccccccccccccbo
    obbbbbbbbbbbbbbo
    oooooooooooooooo
    """, {"o": C["outline"], "a": C["wd1"], "b": C["wd2"], "c": C["wd3"]})
    sh_im = blank(14, 3)
    for x in range(14):
        for y in range(3):
            if (y == 1) or (1 <= x <= 12):
                sh_im.putpixel((x, y), rgba("#3f8f45"))
    parts = []
    for name, x in (("down_idle", 28), ("sit_down", 76), ("side_idle", 106), ("up_idle", 136), ("sleep_0", 166)):
        im = sh.get(name)
        parts.append((sh_im, x, 40 - 2 + 1))
        parts.append((im, x, 40 + 2))  # frame bottom is 2 rows under the feet
    parts.append((crate, 52, 40))
    scene_preview(os.path.join(PREV, "tibbie_scene.png"), 12, 4, lambda x, y: g, parts, scale=5)


# ---------------------------------------------------------------------------
# Round 2 frames live in part modules. Each defines frames(T) -> {name: image},
# where T is this module (use T.front, T.side, T.HEAD_F, T.P, T.frame, ...).
# ---------------------------------------------------------------------------
PARTS = ["tibbie_poses", "tibbie_action", "tibbie_faces", "tibbie_pup"]
AIRBORNE = ("jump_side", "happy_1", "run_side_1", "run_side_3")  # may leave the ground


def load_parts():
    import importlib
    me = sys.modules[__name__]
    for p in PARTS:
        if not os.path.exists(os.path.join(os.path.dirname(os.path.abspath(__file__)), p + ".py")):
            continue
        mod = importlib.import_module(p)
        for n, im in mod.frames(me).items():
            sh.add_img(n, im)


if __name__ == "__main__":
    load_parts()
    check()
    # The close-up faces now live on their own sheet (art_faces.py). The old ones are still drawn here for
    # the previews and the checks, but they are not put on the game's sheet.
    every = sh.sprites
    sh.sprites = [s for s in every if not s[0].startswith("portrait")]
    import shades
    sh.meta["eyes"] = shades.small({n: im for n, im, _ in sh.sprites})   # where sunglasses go
    sh.save(scale=6)
    sh.sprites = every
    previews()
    print(sh.preview_path)


def dump(name):
    """Print a frame as role characters (debug aid)."""
    inv = {rgba(v): k for k, v in TIB.items()}
    im = sh.get(name)
    print(name)
    print("    " + "".join(str(x % 10) for x in range(im.width)))
    for y in range(im.height):
        print("%2d  " % y + "".join(inv.get(im.getpixel((x, y)), ".") if im.getpixel((x, y))[3] else "." for x in range(im.width)))


if __name__ == "__main__" and len(sys.argv) > 1:
    for n in sys.argv[1:]:
        dump(n)
