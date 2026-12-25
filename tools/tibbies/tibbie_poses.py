"""Little Lions: hero tibbie, round 2 poses (sit variants, sleep_1, sploot,
scared, happy hop).

    frames(T) -> {name: 24x24 RGBA image}

`T` is the art_tibbie module. Every frame is composed from its part grids
(T.HEAD_F, T.HEAD_U, T.HEAD_S, T.SIT_BODY, T.BODY_F, T.TAIL_F ...) plus the
few new parts below, so the poses are the same dog as the base frames.
Only px.TIB role keys are used.

    python3 tools/tibbies/tibbie_poses.py      # checks + previews (no sheet written)
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

AIRBORNE = ("happy_1",)


def frames(T):
    P, frame = T.P, T.frame
    out = {}

    def patched(img, fixes):
        """Copy of a part with a few pixels changed: [(x, y, role or '.')]."""
        return frame([(img, 0, 0)], fixes, w=img.width, h=img.height)

    # ------------------------------------------------------------------
    # sit_down_wag_0 / _1: sit_down with two other tail positions. Body and
    # head are the untouched T.SIT_BODY / T.HEAD_F at sit_down's offsets.
    # ------------------------------------------------------------------
    # plume swung out to the dog's left (viewer's right): wider and lower
    tail_out = P("""
    ..ooo..
    .oTTToo
    .oTTTTo
    ..oUTTo
    ..oUUTo
    ...ooo.
    """)
    # plume swung in behind the head: narrow and tall
    tail_in = P("""
    ...oo..
    ..oTo..
    ..oTTo.
    .oTTTo.
    .oTTTo.
    .oUTTo.
    ..oUo..
    ...o...
    """)

    def sit(tail=T.TAIL_F, tx=16, ty=11, head=T.HEAD_F, hx=4, hy=4, fixes=()):
        return frame([(tail, tx, ty), (T.SIT_BODY, 4, 12), (head, hx, hy)], fixes)

    out["sit_down_wag_0"] = sit(tail_out, 16, 13)
    out["sit_down_wag_1"] = sit(tail_in, 17, 11)

    # ------------------------------------------------------------------
    # sit_down_blep: the tongue tip peeks out under the nose
    # ------------------------------------------------------------------
    out["sit_down_blep"] = sit(fixes=[(11, 12, "t"), (12, 12, "t")])

    # ------------------------------------------------------------------
    # sit_tilt: head tipped to the viewer's right, ears following
    # ------------------------------------------------------------------
    head_tilt = P("""
    ......oooooo......
    ....ooHHHHHHoo....
    ...oHHHHHHHHHHo...
    ..oEHheHHHHHHHHo..
    .oEEIeeHHHHHHHHo..
    .oEEIeeHHHHheHEo..
    .oFEEIIIMMIeeIEEo.
    .oFFEoIMnnMeeIEEo.
    .oFFFooNNNNIIEEFo.
    ..ooo..ooooIoEFFo.
    ...........ooFFFo.
    .............ooo..
    """)
    out["sit_tilt"] = sit(head=head_tilt, hx=3, hy=3)

    # ------------------------------------------------------------------
    # sit_side: sitting in profile, facing right
    # ------------------------------------------------------------------
    sit_side_body = P("""
    ........................
    ........................
    ........................
    ........................
    ........................
    ........................
    ........................
    ........................
    ........................
    ........................
    ........................
    ........................
    .........oAo.....Woo....
    .......ooAAAooooWWo.....
    ......oAAAAAAAAWWWo.....
    .....oAAAAAAAAAWWWo.....
    .....oBAAAAAAABAWWo.....
    ....oBBAAAAABBBAXXo.....
    ....oBAAAAABBDBoSSo.....
    ...oDBBAAABBDBBoSSo.....
    ...oDDBBBDDoBBBoSSSo....
    ....oooooooooooooooo....
    """)
    # the plume stands up behind the back (drawn first, the body hides its root)
    sit_side_tail = P("""
    ...oooo..
    ..oTTTTo.
    .oTTTTTTo
    oTTUTTTTo
    oTUTTTTo.
    oUTTUTo..
    .oUUTo...
    ..oUUo...
    ...oo....
    """)
    out["sit_side"] = frame([
        (sit_side_tail, 1, 9),
        (sit_side_body, 0, 0),
        (T.HEAD_S, 10, 4),
    ])

    # ------------------------------------------------------------------
    # sit_up: the lookout, seen from behind
    # ------------------------------------------------------------------
    # same silhouette as T.SIT_BODY, in back-of-the-dog colours
    sit_up_body = P("""
    ....oAAAAAAo....
    ...oAAAABBBBo...
    ..oAAAAAAAAAAo..
    ..oAAAAAAAAABo..
    .oAAAAAAAAABBBo.
    .oBAAAAAAAABBBo.
    oABAAAAAAAABBBDo
    oBBBAAAAAABBoDDo
    oBBDBBBBBBBoBDDo
    .oooooooooooooo.
    """)
    # the plume sweeps out from under the dog's left hip (the side it shows
    # on in sit_down) and rests on the wall beside him
    sit_up_tail = P("""
    ..oooo.....
    .oTTTToo...
    oTTTTTTTo..
    oTTUTTTTTo.
    .oUUTUTTTTo
    ..ooooooooo
    """)
    out["sit_up"] = frame([
        (sit_up_body, 4, 12),
        (sit_up_tail, 1, 16),
        (T.HEAD_U, 4, 4),
    ])

    # ------------------------------------------------------------------
    # sleep_1: sleep_0 with the back risen one pixel (breathing in)
    # ------------------------------------------------------------------
    sb = T.SLEEP_BODY
    sleep_body_up = frame([
        (sb.crop((0, 0, sb.width, 4)), 0, 0),            # top of the back, one row higher
        (sb.crop((0, 3, sb.width, sb.height)), 0, 4),    # the widest back row repeated, then the rest
    ], w=sb.width, h=sb.height + 1)
    out["sleep_1"] = frame([(sleep_body_up, 1, 9), (T.SLEEP_TAIL, 1, 16), (T.SLEEP_HEAD, 7, 12)])

    # ------------------------------------------------------------------
    # sploot: flat on the belly, facing the camera, frog legs out behind
    # ------------------------------------------------------------------
    # low wide back behind the head, plume flopped to the dog's left (as in
    # down_idle), hind feet turned out at the sides a little behind the chin
    sploot_body = P("""
    ..............oooo......
    .......oooooooTTTTo.....
    .....ooAAAAAoTTTTTTo....
    ....oAAAAAAAoUTTUTTo....
    ...oAAAAAAAAAoUUUUoAo...
    .ooAAAAAAAAAAAooooAAAoo.
    oBBoAAAAAAAAAAAAAAAAoBBo
    oBBBoAAAAAAAAAAAAAAoBBBo
    oDBBBoBBBBBBBBBBBBoBBBDo
    .oDDBoBBBBBBBBBBBBoBDDo.
    ..oooBBBBBBBBBBBBBBooo..
    ....oDDDDDDDDDDDDDDo....
    ....oDDDDDDDDDDDDDDo....
    .....oooooooooooooo.....
    """)
    # white front paws stretched forward under the cheeks
    sploot_paws = P("""
    .ooo......ooo.
    oSSSo....oSSSo
    ooooo....ooooo
    """)
    out["sploot"] = frame([(sploot_body, 0, 8), (T.HEAD_F, 4, 12), (sploot_paws, 5, 19)],
                          [(11, 20, "t"), (12, 20, "t")])

    # ------------------------------------------------------------------
    # scared: crouched low, ears pinned back and down, whale eyes, tail tucked
    # ------------------------------------------------------------------
    head_scared = P("""
    .....oooooo.....
    ...ooHHHHHHoo...
    ..oHHHHHHHHHHo..
    .oIHhhHHHHhhHIo.
    .oIIheHHHHehIIo.
    oEEIheIMMIehIEEo
    oEEEIIMnnMIIEEEo
    oFEEoINNNNIoEEFo
    oFFEooooooooEFFo
    oFFFo......oFFFo
    .ooo........ooo.
    """)
    # chest down between braced front paws; the plume is clamped low against
    # the dog's left haunch instead of flying over the back
    scared_body = P("""
    ......XWWWWX.......
    oAoooSSXWWXSSoooBoo
    oBBoSSSXXXXSSSoBoTTo
    oBDoSSSooooSSSoDoUTo
    .oooooo....ooooooooo
    """)
    out["scared"] = frame([(scared_body, 3, 17), (head_scared, 4, 8)])

    # ------------------------------------------------------------------
    # happy_0 / happy_1: a joyful hop facing the camera
    # ------------------------------------------------------------------
    head_happy = patched(T.HEAD_F, [(7, 8, "t"), (8, 8, "t")])
    out["happy_0"] = frame([
        (T.TAIL_F, 17, 8),
        (T.LEGS_F_STAND, 5, 17),
        (T.BODY_F, 5, 14),
        (head_happy, 4, 5),
    ], [(11, 14, "t"), (12, 14, "t")])

    head_fly = P("""
    ........oooooo........
    ......ooHHHHHHoo......
    .ooo.oHHHHHHHHHHo.ooo.
    oFEEoEHheHHHHheHEoEEFo
    oFFEEEIeeHHHHeeIEEEFFo
    .ooFEEIeeIMMIeeIEEFoo.
    ...ooEEIIMnnMIIEEoo...
    ....oFEoINNNNIoEFo....
    .....ooooottooooo.....
    """)
    legs_air = P("""
    oBDoSSXXSSoDDo
    oBDoSSXXSSoDDo
    oDoSSSooSSSoDo
    .ooSSo..oSSoo.
    ..ooo....ooo..
    """)
    out["happy_1"] = frame([
        (T.TAIL_F, 16, 6),
        (legs_air, 5, 15),
        (T.BODY_F, 5, 12),
        (head_fly, 1, 3),
    ], [(11, 12, "t"), (12, 12, "t")])

    return out


# ---------------------------------------------------------------------------
# Self-test and previews (never writes the sheet)
# ---------------------------------------------------------------------------
ORDER = ["sit_down_wag_0", "sit_down_wag_1", "sit_down_blep", "sit_tilt", "sit_side", "sit_up",
         "sleep_1", "sploot", "scared", "happy_0", "happy_1"]

# each new frame next to the base frame it derives from
PAIRS = [
    ("sit_down", ["sit_down_wag_0", "sit_down_wag_1", "sit_down_blep", "sit_tilt"]),
    ("side_idle", ["sit_side"]),
    ("up_idle", ["sit_up"]),
    ("sleep_0", ["sleep_1", "sploot"]),
    ("down_idle", ["scared", "happy_0", "happy_1"]),
]


def check(T, fr):
    from px import TIB, rgba
    allowed = {rgba(v) for k, v in TIB.items() if k != "c"}
    ok = True
    for n in ORDER:
        if n not in fr:
            print("MISSING", n)
            ok = False
    for n, im in fr.items():
        if im.size != (24, 24) or im.mode != "RGBA":
            print("SIZE/MODE", n, im.size, im.mode)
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
        info = "%-16s x %2d..%2d (centre %4.1f)  y %2d..%2d" % (
            n, min(xs), max(xs), (min(xs) + max(xs) + 1) / 2.0, min(ys), max(ys))
        if n in AIRBORNE:
            info += "   (airborne)"
            if max(ys) >= 21:
                info += "  <-- should be off the ground"
                ok = False
        elif max(ys) != 21:
            info += "   <-- feet not on row 21"
            ok = False
        print(info)

    # the wag / blep frames must not touch sit_down's body
    base = T.sh.get("sit_down")
    body = T.frame([(T.SIT_BODY, 4, 12), (T.HEAD_F, 4, 4)])
    for n in ("sit_down_wag_0", "sit_down_wag_1"):
        for y in range(24):
            for x in range(24):
                if body.getpixel((x, y))[3] and fr[n].getpixel((x, y)) != base.getpixel((x, y)):
                    print("BODY DIFFERS", n, x, y)
                    ok = False
    diff = [(x, y) for y in range(24) for x in range(24)
            if fr["sit_down_blep"].getpixel((x, y)) != base.getpixel((x, y))]
    print("sit_down_blep differs from sit_down at", diff)
    d = [(x, y) for y in range(24) for x in range(24)
         if fr["sleep_1"].getpixel((x, y)) != T.sh.get("sleep_0").getpixel((x, y))]
    print("sleep_1 differs from sleep_0 at %d px, rows %d..%d" % (len(d), min(p[1] for p in d), max(p[1] for p in d)))
    print("checks ok" if ok else "CHECKS FAILED")
    return ok


def dump(fr, name):
    from px import TIB, rgba
    inv = {rgba(v): k for k, v in TIB.items()}
    im = fr[name]
    print(name)
    print("    " + "".join(str(x % 10) for x in range(im.width)))
    for y in range(im.height):
        print("%2d  " % y + "".join(
            inv.get(im.getpixel((x, y)), "?") if im.getpixel((x, y))[3] else "." for x in range(im.width)))


def _strip(ims, path, scale, bg="#5fb04a", gap=2, mapping=None, cols=None):
    from px import blank, recolor
    from PIL import Image
    if mapping:
        ims = [recolor(i, mapping) for i in ims]
    cols = cols or len(ims)
    rows = (len(ims) + cols - 1) // cols
    cw, ch = 24 + gap, 24 + gap
    out = blank(cols * cw + gap, rows * ch + gap, bg)
    for k, im in enumerate(ims):
        out.alpha_composite(im, (gap + (k % cols) * cw, gap + (k // cols) * ch))
    out = out.resize((out.width * scale, out.height * scale), Image.NEAREST)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    out.convert("RGB").save(path)
    return path


def _gif(ims, path, durations, scale=6, bg="#5fb04a"):
    from px import blank
    from PIL import Image
    fr = []
    for im in ims:
        c = blank(28, 28, bg)
        c.alpha_composite(im, (2, 2))
        fr.append(c.resize((28 * scale, 28 * scale), Image.NEAREST).convert("P", palette=Image.ADAPTIVE))
    fr[0].save(path, save_all=True, append_images=fr[1:], duration=durations, loop=0, disposal=2)
    return path


def previews(T, fr):
    from px import PREVIEW_DIR
    base = T.sh.get
    pv = lambda n: os.path.join(PREVIEW_DIR, "tibbie_poses_" + n)

    # big 8x: every new frame beside the base frame it derives from
    for i, (b, names) in enumerate(PAIRS):
        _strip([base(b)] + [fr[n] for n in names], pv("big_%d_%s.png" % (i, b)), 8)
    _strip([fr[n] for n in ORDER], pv("all_8x.png"), 8, cols=6)

    # true size on grass, and recoloured
    row = [base("sit_down")] + [fr[n] for n in ORDER]
    _strip(row, pv("3x.png"), 3)
    _strip(row, pv("3x_bt.png"), 3, mapping=T.BT)
    _strip(row, pv("3x_white.png"), 3, mapping=T.WH)
    _strip([fr[n] for n in ORDER], pv("bt_8x.png"), 8, mapping=T.BT, cols=6)
    _strip([fr[n] for n in ORDER], pv("white_8x.png"), 8, mapping=T.WH, cols=6, bg="#3f8f45")

    # animations: side-by-side strips + GIFs
    anims = {
        "wag": (["sit_down_wag_0", "sit_down_wag_1"], [140, 140]),
        "wag3": (["sit_down_wag_0", "sit_down", "sit_down_wag_1", "sit_down"], [110] * 4),
        "sleep": (["sleep_0", "sleep_1"], [900, 900]),
        "happy": (["happy_0", "happy_1"], [160, 160]),
        "tilt": (["sit_down", "sit_tilt"], [700, 900]),
        "blep": (["sit_down", "sit_down_blep"], [700, 900]),
    }
    for k, (names, dur) in anims.items():
        ims = [fr[n] if n in fr else base(n) for n in names]
        _strip(ims, pv("anim_%s.png" % k), 8)
        _gif(ims, pv("anim_%s.gif" % k), dur)


if __name__ == "__main__":
    import art_tibbie as T
    fr = frames(T)
    ok = check(T, fr)
    previews(T, fr)
    for n in sys.argv[1:]:
        dump(fr, n)
    sys.exit(0 if ok else 1)
