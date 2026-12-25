"""Little Lions: tibbie PUPPY frames and the elder portrait (part module).

    frames(T) -> {name: image}     T is the art_tibbie module.

The puppy is the same dog as the hero sprite, drawn by the same rules: the
adult's eyes (2x3 with the top-left glint), mask and nose at the adult's
spacing, under the same skull dome, but on a 14px head with short two-pixel
ear flaps that stop at the jaw, over a body about half the adult's. It stands
13px tall against the adult's 17. Feet rest on row 21 and the dog is centred
on x = 12, like every other body frame. Only px.TIB roles are used.

Walks are two frames: walk_0 is the stride with the body down, walk_1 is the
other step with the body bobbed up a pixel (a bouncy toddle). pup_bark lifts
the head two pixels and the front paws one; the hind feet stay on row 21.
portrait_elder is art_tibbie.portrait() with the mask greyed (N -> M), a pale
rim and chin in the sock roles S/s, and two pale eyebrow spots.

    python3 tools/tibbies/tibbie_pup.py      (checks + previews, writes no art)
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from px import *  # noqa: E402,F401


def P(text):
    """Part grid -> image, TIB roles only (same as art_tibbie.P)."""
    return grid(text, TIB)


AIRBORNE = ("pup_bark",)  # front paws leave the ground (hind feet stay on row 21)

# ===========================================================================
# FRONT (facing the camera). Head 14x9: the adult HEAD_F dome, eyes, mask and
# nose, with the ears cut down from three feathered columns that hang below
# the chin to a two-pixel flap that stops at the jaw.
# ===========================================================================
PUP_HEAD_F = P("""
....oooooo....
..ooHHHHHHoo..
.oEHHHHHHHHEo.
oEEheHHHHheEEo
oEEeeHHHHeeEEo
oFEeeIMMIeeEFo
.oFIIMnnMIIFo.
..ooINNNNIoo..
....oooooo....
""")

# shoulders + chest; the first row hides behind the chin
PUP_BODY_F = P("""
.oAAWWAAo.
oAAWWWWABo
""")

# legs: the first row hides behind the body so it can bob up without a gap
PUP_LEGS_F_STAND = P("""
oAAWWWWABo
oBoSXXSoDo
ooSSooSSoo
.oooooooo.
""")
# viewer-left paw planted forward, viewer-right paw lifted
PUP_LEGS_F_L = P("""
oAAWWWWABo
oBoSXXSoDo
ooSSoooooo
.oooo.....
""")
# the other step (drawn out, not flipped, so the shading stays on the right)
PUP_LEGS_F_R = P("""
oAAWWWWABo
oBoSXXSoDo
ooooooSSoo
.....oooo.
""")

# a stubby plume peeking out beside the rump
PUP_TAIL_F = P("""
.oo.
oTo.
oTTo
oUo.
.o..
""")


def pup_front(T, dy=0, legs=PUP_LEGS_F_STAND, tail_dx=0, tail_dy=0, head=PUP_HEAD_F, fixes=()):
    parts = [
        (PUP_TAIL_F, 16 + tail_dx, 15 + dy + tail_dy),
        (legs, 7, 18),
        (PUP_BODY_F, 7, 17 + dy),
        (head, 5, 9 + dy),
    ]
    return T.frame(parts, fixes)


# ===========================================================================
# SIDE (facing right)
# ===========================================================================
PUP_HEAD_S = P("""
..oooooo...
.oHHHHHHo..
oEEHHHHHHo.
oEEEHHheHo.
oEEEEHeeMMn
oFEEEIeeMNo
.oFEIIIINNo
..ooIIIMMo.
....ooooo..
""")

PUP_BODY_S = P("""
..ooooooo..
.oAAAAAAAo.
oBAAAAAAAWo
oBBAAAAAWWo
oDBBBBBAXWo
.ooooooooo.
""")

PUP_TAIL_S = P("""
.ooo.
oTTTo
oTUTo
.oUTT
""")

PLEG = {}


def _pup_legs():
    # near legs: 3 wide with a toe; far legs: 3 wide, shaded. "_t" adds a coat
    # row on top for frames where the body bobs up a pixel.
    for key, a, top in (("nf", "S", "B"), ("nh", "B", "B")):
        for tall in (0, 1):
            pre = ("oYo.\n" if tall else "")
            t = "_t" if tall else ""
            mk = lambda txt: P((pre + txt).replace("X", a).replace("Y", top))
            PLEG[key + t] = mk("oXo.\noXXo\noooo")
            PLEG[key + "_fwd" + t] = mk("oXo..\n.oXXo\n.oooo")
            PLEG[key + "_back" + t] = mk(".oXo\noXXo\noooo")
            PLEG[key + "_up" + t] = mk("oXXo\noooo")
    for key, a, top in (("ff", "s", "D"), ("fh", "D", "D")):
        for tall in (0, 1):
            pre = ("oYo\n" if tall else "")
            t = "_t" if tall else ""
            mk = lambda txt: P((pre + txt).replace("X", a).replace("Y", top))
            PLEG[key + t] = mk("oXo\noXo\nooo")
            PLEG[key + "_fwd" + t] = mk("oXo.\n.oXo\n.ooo")
            PLEG[key + "_back" + t] = mk(".oXo\noXo.\nooo.")
            PLEG[key + "_up" + t] = mk("oXo\nooo")


_pup_legs()


def pup_side(T, dy=0, legs="stand", tail_dy=0, fixes=()):
    L = {
        "stand": [("ff", 9), ("nh", 4), ("nf", 11)],
        # stride: the far hind leg stays hidden, four legs jam at this size
        "a": [("ff_back", 8), ("nh_back", 3), ("nf_fwd", 11)],
        "pass": [("ff", 9), ("nh", 4), ("nf_up", 11)],
    }[legs]
    t = "_t" if dy < 0 else ""
    L = [(PLEG[k + t], x, 19 + dy) for k, x in L]
    parts = [(PUP_BODY_S, 4, 14 + dy)] + L + [
        (PUP_TAIL_S, 4, 12 + dy + tail_dy),
        (PUP_HEAD_S, 9, 9 + dy),
    ]
    return T.frame(parts, fixes)


# ===========================================================================
# BACK (back to the camera)
# ===========================================================================
PUP_HEAD_U = P("""
....oooooo....
..ooHHHHHHoo..
.oEHHHHHHHHEo.
oEEHHHHHHHHEEo
oEEIHHHHHHIEEo
oFEIIHHHHIIEFo
.oFIIIIIIIIFo.
..oooIIIIooo..
....oooooo....
""")

PUP_BODY_U = P("""
.oAAAAAAo.
oAAAAAABBo
""")

PUP_LEGS_U_STAND = P("""
oAAAAAABBo
oBBAAABBDo
oBBBooBBDo
.ooo..ooo.
""")
PUP_LEGS_U_L = P("""
oAAAAAABBo
oBBAAABBDo
oBBBoooooo
.ooo......
""")
PUP_LEGS_U_R = P("""
oAAAAAABBo
oBBAAABBDo
ooooooBBDo
......ooo.
""")

PUP_TAIL_U = P("""
.ooo..
oTTTo.
oTTTTo
oUTTTo
.oUUo.
..oo..
""")


def pup_back(T, dy=0, legs=PUP_LEGS_U_STAND, tail_dx=0, fixes=()):
    parts = [
        (legs, 7, 18),
        (PUP_BODY_U, 7, 17 + dy),
        (PUP_HEAD_U, 5, 9 + dy),
        (PUP_TAIL_U, 9 + tail_dx, 14 + dy),
    ]
    return T.frame(parts, fixes)


# ===========================================================================
# SIT, SLEEP, BARK
# ===========================================================================
PUP_SIT_BODY = P("""
...oAWWAo...
..oAWWWWAo..
.oAAWWWWABo.
.oABXWWXBBo.
oABoSSoSSoBo
.oooooooooo.
""")


def pup_sit(T):
    return T.frame([
        (PUP_TAIL_F, 17, 16),
        (PUP_SIT_BODY, 6, 16),
        (PUP_HEAD_F, 5, 8),
    ])


PUP_SLEEP_BODY = P("""
...ooooooo.......
.ooAAAAAAAoo.....
oAAAAAAAAAAAAo...
oBAAAAAAAAAAAAo..
oBBAAAAAAAAAAABBo
oBBBAAAAAAAAABBBo
oDBBBBBBBBBBBBBDo
oDDBBBBBBBBBBBDDo
oDDDDDDDDDDDDDDDo
.ooooooooooooooo.
""")
PUP_SLEEP_TAIL = P("""
.ooo..
oTTTo.
oUTTTo
.ooooo
""")
PUP_SLEEP_HEAD = P("""
...oooooooo...
.ooHHHHHHHHoo.
oEEHHHHHHHHEEo
oEEeeIMMIeeEEo
oFEIIMnnMIIEFo
.oFIINNNNIIFo.
..oooooooooo..
""")


def pup_sleep(T):
    return T.frame([
        (PUP_SLEEP_BODY, 3, 12),
        (PUP_SLEEP_TAIL, 3, 18),
        (PUP_SLEEP_HEAD, 7, 15),
    ])


PUP_HEAD_BARK = P("""
....oooooo....
..ooHHHHHHoo..
.oEHHHHHHHHEo.
oEEheHHHHheEEo
oEEeeHHHHeeEEo
oFEeeIMMIeeEFo
.oFIIMnnMIIFo.
..ooINttNIoo..
....oNNNNo....
.....oooo.....
""")
PUP_LEGS_F_BARK = P("""
oAAWWWWABo
oBoSXXSoDo
oBBooooDDo
.oo....oo.
""")


def pup_bark(T):
    return T.frame([
        (PUP_TAIL_F, 16, 14),
        (PUP_LEGS_F_BARK, 7, 18),
        (PUP_BODY_F, 7, 16),
        (PUP_HEAD_BARK, 5, 7),
    ])


# ===========================================================================
# PORTRAITS 32x32
# ===========================================================================
PUP_PORTRAIT_HALF = """
................
................
................
............oooo
.........oooHHHH
.......ooHHHHHHH
.....ooHHHHHHHHH
...oooIHHHHHHHHH
..oEEEIHHHHHHHHH
.oEEEEIIHHHHHHHH
.oEEEEEIHHHHHHHH
oEEEEEEIHHHHHHHH
oEEFEEEIeeeIHHHH
oEEFEEIeeeeeIHHH
oEFEEEIeeeeeIHHH
oEFEFEIeeeeeIHIM
oFFEFEIeeeeeIMnn
oFFEFEEIeeeINNnn
.oFFFEEIIIIINNNn
.oFFFFEoIIIIMMMo
..ooFFoIIIIIMooM
....oooIIIIIIMMM
.......oIIIIoooo
......oAooooWWWW
.....oAAAAWWWWWW
.....oAABAAWWWWW
....oAABBAWWWWWW
....oABBBAAXWWWW
...oABBDBBXWWWWW
...oBBDDBBBXWXWW
...oBDDBBDBXXWXW
....oooooooooooo
"""


def portrait_pup(T):
    img = grid(T.mirror_rows(PUP_PORTRAIT_HALF), TIB)
    for x, y in ((8, 13), (9, 13), (8, 14), (21, 13), (22, 13), (21, 14)):
        put(img, x, y, TIB["h"])
    Hc, Ic = rgba(TIB["H"]), rgba(TIB["I"])
    for y in range(4, 12):
        xs = [x for x in range(16, 32) if img.getpixel((x, y)) == Hc]
        for x in xs[-2:]:
            img.putpixel((x, y), Ic)
    put(img, 14, 16, TIB["M"])  # nose glint
    return img


# greying, left half as (x, y, role); mirrored onto the right half
ELDER_GREY = [
    # the near-black mask fades to grey...
    (13, 14, "M"), (13, 15, "M"), (14, 15, "M"),
    # ...with a pale rim of white hairs and a white chin
    (12, 14, "s"), (12, 15, "s"), (12, 16, "s"), (13, 17, "s"), (12, 18, "s"),
    (13, 19, "s"), (14, 19, "S"), (15, 19, "S"),
    # pale eyebrow spots
    (9, 8, "s"), (10, 8, "S"),
]


def portrait_elder(T):
    img = T.portrait().copy()
    for x, y, r in ELDER_GREY:
        put(img, x, y, TIB[r])
        put(img, 31 - x, y, TIB[r])
    return img


# ===========================================================================
def frames(T):
    out = {}
    out["pup_down_idle"] = pup_front(T)
    out["pup_down_walk_0"] = pup_front(T, legs=PUP_LEGS_F_L)
    out["pup_down_walk_1"] = pup_front(T, dy=-1, legs=PUP_LEGS_F_R, tail_dy=1)
    out["pup_side_idle"] = pup_side(T)
    out["pup_side_walk_0"] = pup_side(T, legs="a")
    out["pup_side_walk_1"] = pup_side(T, dy=-1, legs="pass", tail_dy=1)
    out["pup_up_idle"] = pup_back(T)
    out["pup_up_walk_0"] = pup_back(T, legs=PUP_LEGS_U_L)
    out["pup_up_walk_1"] = pup_back(T, dy=-1, legs=PUP_LEGS_U_R, tail_dx=1)
    out["pup_sit"] = pup_sit(T)
    out["pup_sleep"] = pup_sleep(T)
    out["pup_bark"] = pup_bark(T)
    out["portrait_pup"] = portrait_pup(T)
    out["portrait_elder"] = portrait_elder(T)
    return out


# ===========================================================================
# Self-test and previews (never writes art, only previews)
# ===========================================================================
def _check(fr):
    allowed = {rgba(v) for k, v in TIB.items() if k != "c"}
    ok = True
    for n, im in fr.items():
        want = (32, 32) if n.startswith("portrait") else (24, 24)
        if im.size != want or im.mode != "RGBA":
            print("SIZE", n, im.size, im.mode)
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
        info = "%-18s x %2d..%2d (centre %.1f)  y %2d..%2d" % (
            n, min(xs), max(xs), (min(xs) + max(xs) + 1) / 2.0, min(ys), max(ys))
        if want == (24, 24):
            if max(ys) != 21 and n not in AIRBORNE:
                info += "   <-- feet not on row 21"
                ok = False
            if max(ys) > 21:
                info += "   <-- below row 21"
                ok = False
        print(info)
    print("checks ok" if ok else "CHECKS FAILED")
    return ok


def _dump(fr, name):
    inv = {rgba(v): k for k, v in TIB.items()}
    im = fr[name]
    print(name)
    print("    " + "".join(str(x % 10) for x in range(im.width)))
    for y in range(im.height):
        print("%2d  " % y + "".join(
            inv.get(im.getpixel((x, y)), "?") if im.getpixel((x, y))[3] else "." for x in range(im.width)))


def _sheet(rows, path, scale=8, mapping=None, bg="#5fb04a", gap=2):
    """rows: list of lists of images (bottom-aligned in equal cells)."""
    cw = max(im.width for r in rows for im in r) + gap
    ch = max(im.height for r in rows for im in r) + gap
    cols = max(len(r) for r in rows)
    out = blank(cols * cw + gap, len(rows) * ch + gap, bg)
    for j, r in enumerate(rows):
        for i, im in enumerate(r):
            if mapping:
                im = recolor(im, mapping)
            out.alpha_composite(im, (gap + i * cw, gap + j * ch + (ch - gap - im.height)))
    out = out.resize((out.width * scale, out.height * scale), Image.NEAREST)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    out.convert("RGB").save(path)
    return path


def _gif(ims, path, scale=6, ms=200, bg="#5fb04a"):
    fr = []
    for im in ims:
        b = blank(im.width + 4, im.height + 4, bg)
        b.alpha_composite(im, (2, 2))
        fr.append(b.resize((b.width * scale, b.height * scale), Image.NEAREST)
                  .convert("P", palette=Image.ADAPTIVE))
    fr[0].save(path, save_all=True, append_images=fr[1:], duration=ms, loop=0)


if __name__ == "__main__":
    import art_tibbie as T

    F = frames(T)
    ok = _check(F)
    for n in sys.argv[1:]:
        _dump(F, n)
    base = T.sh.get
    pv = lambda n: os.path.join(PREVIEW_DIR, "tibbie_pup_" + n)
    body = [n for n in F if not n.startswith("portrait")]

    # 1. big 8x: each pup frame next to the adult frame it derives from
    _sheet([
        [base("down_idle"), F["pup_down_idle"], F["pup_down_walk_0"], F["pup_down_walk_1"],
         base("sit_down"), F["pup_sit"], F["pup_bark"]],
        [base("side_idle"), F["pup_side_idle"], F["pup_side_walk_0"], F["pup_side_walk_1"],
         base("sleep_0"), F["pup_sleep"]],
        [base("up_idle"), F["pup_up_idle"], F["pup_up_walk_0"], F["pup_up_walk_1"]],
    ], pv("big.png"), scale=8)
    _sheet([[base("down_idle"), F["pup_down_idle"], F["pup_sit"], F["pup_bark"]]], pv("zoom_front.png"), scale=14)
    _sheet([[base("side_idle"), F["pup_side_idle"], F["pup_side_walk_0"], F["pup_side_walk_1"]]],
           pv("zoom_side.png"), scale=14)
    _sheet([[base("up_idle"), F["pup_up_idle"], F["pup_up_walk_0"], F["pup_up_walk_1"]]], pv("zoom_back.png"), scale=14)
    _sheet([[base("sit_down"), F["pup_sit"], base("sleep_0"), F["pup_sleep"]]], pv("zoom_rest.png"), scale=14)
    # 2. true size 3x on grass, adults mixed in for scale
    row3 = [base("down_idle")] + [F[n] for n in body[:6]] + [base("side_idle")]
    row3b = [base("up_idle")] + [F[n] for n in body[6:]] + [base("sit_down"), base("sleep_0")]
    _sheet([row3, row3b], pv("3x.png"), scale=3)
    # 3. recolours
    allrow = [[F[n] for n in body[:6]], [F[n] for n in body[6:]]]
    _sheet(allrow, pv("recolor_bt.png"), scale=6, mapping=T.BT)
    _sheet(allrow, pv("recolor_white.png"), scale=6, mapping=T.WH)
    # 4. portraits
    ports = [[base("portrait_neutral"), F["portrait_pup"], F["portrait_elder"]]]
    _sheet(ports, pv("portraits.png"), scale=12, bg="#e8decb")
    _sheet(ports, pv("portraits_3x.png"), scale=3, bg="#e8decb")
    _sheet([ports[0][1:]], pv("portraits_zoom.png"), scale=16, bg="#e8decb")
    _sheet(ports, pv("portraits_bt.png"), scale=8, bg="#e8decb", mapping=T.BT)
    _sheet(ports, pv("portraits_white.png"), scale=8, bg="#8a8690", mapping=T.WH)
    # 5. animations: gif + side-by-side strip
    for v in ("down", "side", "up"):
        seq = [F["pup_%s_walk_%d" % (v, i)] for i in (0, 1)]
        _gif(seq, pv("walk_%s.gif" % v))
    _gif([F["pup_down_idle"], F["pup_bark"]], pv("bark.gif"), ms=160)
    _sheet([[F["pup_%s_idle" % v], F["pup_%s_walk_0" % v], F["pup_%s_walk_1" % v]]
            for v in ("down", "side", "up")], pv("walks.png"), scale=10)
    print("previews in", PREVIEW_DIR)
    sys.exit(0 if ok else 1)
