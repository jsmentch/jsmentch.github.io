"""Little Lions: the hero tibbie's dialogue portraits (round 2 faces).

    frames(T) -> {name: 32x32 RGBA image}

T is the art_tibbie module. Every portrait starts from T.portrait() (the
neutral face) and changes only what the expression needs, so the head
outline, ears, ruff and bib are pixel-identical between faces and the
dialogue box does not pop when the mood changes.

Faces that only change the eyes or the mouth (happy, blep, sleepy, bark,
worried) are the neutral portrait with small patches stamped on it. Faces
that move the head (proud lifts it a row, tilt turns it) need the neutral
taken apart first (see _layers):
  body   the ruff, shoulders and bib, completed where the head hides them
  head   skull + face + ears, cut out of the neutral
and head over body rebuilds the neutral exactly (asserted).

Patches are small text grids: role characters from px.TIB, "." clears a
pixel and "_" leaves the pixel underneath alone.

    python3 tools/tibbies/tibbie_faces.py     # check + previews only
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from px import *  # noqa: E402,F401

SIZE = 32
NAMES = ["portrait_happy", "portrait_blep", "portrait_tilt", "portrait_sleepy",
         "portrait_worried", "portrait_proud", "portrait_bark"]


# ---------------------------------------------------------------------------
# Character-grid helpers
# ---------------------------------------------------------------------------
def _to_rows(im):
    inv = {rgba(v): k for k, v in TIB.items()}
    out = []
    for y in range(im.height):
        row = []
        for x in range(im.width):
            p = im.getpixel((x, y))
            row.append(inv[p] if p[3] else ".")
        out.append(row)
    return out


def _to_img(rows):
    return grid("\n".join("".join(r) for r in rows), TIB, len(rows[0]), len(rows))


def _empty(w=SIZE, h=SIZE):
    return [["."] * w for _ in range(h)]


def _copy(rows):
    return [list(r) for r in rows]


def _patch(rows, x, y, text):
    """Stamp a text grid at (x, y). "_" keeps what is there, "." clears."""
    lines = [l.strip() for l in text.strip("\n").split("\n") if l.strip()]
    for j, line in enumerate(lines):
        for i, ch in enumerate(line):
            if ch == "_":
                continue
            if 0 <= y + j < len(rows) and 0 <= x + i < len(rows[0]):
                rows[y + j][x + i] = ch
    return rows


def _sym(rows, x, y, text):
    """Stamp a patch on the left and its mirror image on the right."""
    lines = [l.strip() for l in text.strip("\n").split("\n") if l.strip()]
    wid = max(len(l) for l in lines)
    _patch(rows, x, y, text)
    _patch(rows, SIZE - x - wid, y, "\n".join(l.ljust(wid, "_")[::-1] for l in lines))
    return rows


def _over(dst, src, dx=0, dy=0):
    """Composite src over dst ("." in src is transparent)."""
    for y, row in enumerate(src):
        for x, ch in enumerate(row):
            if ch != "." and 0 <= y + dy < len(dst) and 0 <= x + dx < len(dst[0]):
                dst[y + dy][x + dx] = ch
    return dst


# ---------------------------------------------------------------------------
# Layers cut out of the neutral portrait
# ---------------------------------------------------------------------------
# the ruff and bib where the neutral head covers them (rows 17..23): the neck
# is filled in so the head can lift or tilt without opening a hole
BODY_TOP = """
.........oAAAAAAAAAAAAo.........
........oAAAAAAAAAAAAAAo........
........oAAAAAWWWWAAAAAo........
........oAAAAWWWWWWAAAAo........
.......oAAAAWWWWWWWWAAAAo.......
......oAAAAWWWWWWWWWWAAAAo......
.....oAAABAAWWWWWWWWAABAAAo.....
"""

# head pixels (not body) on the rows where the two overlap: column ranges
HEAD_SPAN = {19: [(1, 8), (10, 21), (23, 30)], 20: [(1, 8), (11, 20), (23, 30)],
             21: [(2, 7), (24, 29)], 22: [(2, 7), (24, 29)], 23: [(3, 6), (25, 28)]}

# worried: the left ear set three rows lower and a column narrower (pinned
# back), with the side of the skull showing above it. Columns 0..8, rows 4..24.
EAR_WORRIED = """
.....oo__
....oII__
...oIII__
...oIII__
..oEEEI__
.oEEEEI__
.oEEEEI__
.oEEEEI__
.oEFEEI__
.oEFEEI__
.oFEEFI__
.oFEEFEI_
.oFEEFEEE
.oFEFFEEE
.oFEFFFEE
.oFFFFFEE
.oFFFFFEo
.oFFFFFEo
..oFFFFoA
..oFoFFoA
...ooooAB
"""

# tilt: the whole head turned about 15 degrees clockwise. The left eye sits
# one row higher than neutral and the right eye three rows lower; the left
# ear follows the head, the right ear hangs straight down (the neutral ear,
# three rows lower). Rows 0..26, drawn over the body layer.
HEAD_TILT = """
................................
...........ooooo................
......oo.ooHHHHIoooo............
.....oEEoHHHHHHHHHIIoo..........
...ooEEEIHHHHHHHHHHHIIo.........
..oEEEEEIHHHHHHHHHHHHIIo........
..oEEEEEIHHHHHHHHHHHHHIIo.......
.oEEEEEEIIHHHHHHHHHHHHIIIooo....
.oEEFEEIIHHHHHHHHHHHHHIIIoEEo...
oEEFEEIIeeeIHHHHHHHHHHIIIEEEEo..
oEFEEFIehheeIHHHHHHHHHIIIEEEEEo.
oEFEEFIeheeeIHHHHHHHHHIIIEEEEEo.
oEFEEFIeeeeeIHHHHHHHHHIIIIEEEEEo
oFFEEFEIeeeIHIMMIHHHIeeeIIEEFEEo
oFFEFFEEIIIIMMnnnMIIehheeIEEFEEo
oFFEFFEEEIINNnnnnNNIeheeeIFEEFEo
.oFEFFFEEIINNNnnNNNIeeeeeIFEEFEo
.oFFFFFEEIIMMMooMMMIIeeeIEFEEFEo
.oFFFFFEEIIoMMooMMMIIIIEEEFEEFFo
..oFFFFEoIIMooMoMMoIIIEEEEFFEFFo
..oFoFFoAoIIMMMMooMIIoEEEFFFEFFo
...o.oo...oooooMMMMIo.oEEFFFEFo.
...............ooooo...oEFFFFFo.
.......................oEFFFFFo.
........................oFFFFo..
........................oFFoFo..
.........................oo.o...
"""


def _layers(T):
    base = _to_rows(T.portrait())
    body = _empty()
    for y in range(24, SIZE):
        body[y] = list(base[y])
    _patch(body, 0, 17, BODY_TOP)

    head = _empty()
    for y in range(0, 19):
        head[y] = list(base[y])
    for y, spans in HEAD_SPAN.items():
        for a, b in spans:
            for x in range(a, b + 1):
                head[y][x] = base[y][x]

    assert _over(_copy(body), head) == base, "head over body must rebuild the neutral"
    return base, body, head


# ---------------------------------------------------------------------------
# Expression patches (coordinates are those of the neutral portrait)
# ---------------------------------------------------------------------------
# eyes: the neutral eye is a 5x5 round at x 7..11 / 20..24, y 10..14
EYE_HAPPY = """
_eee_
ehhee
eheee
eeeee
IIIII
"""

EYE_SLEEPY = """
IHHHI
IIIII
eIIIe
_eee_
IIIII
"""

# proud: a soft lid (dark fur, not outline) lowered over the top half of the
# eye. Stamped on both eyes unmirrored so the glint stays on the same side.
EYE_PROUD = """
IHHHI
IHHHI
JJJJJ
eheee
_eee_
"""

# proud: the muzzle seen a little from below, one more row of chin
# (x 9..22, rows 18..21 of the neutral head)
CHIN_PROUD = """
oIIMooMMooMIIo
_oIIMMMMMMIIo_
__oIMMMMMMIo__
___oooooooo___
"""

# muzzle from the philtrum down (x 9..22, rows 16..)
MOUTH_HAPPY = """
IIIMMMooMMMIII
IIoMMMooMMMoII
oIIooooooooIIo
AoIMottttoMIoA
AAoMMttttMMoAA
AAAoMMttMMoAAA
AAWWooooooWWAA
"""

MOUTH_BLEP = """
IIIMMMooMMMIII
IIIoMMooMMoIII
oIIMoottooMIIo
AoIIMMttMMIIoA
AAooMMMMMMooAA
AAAAooooooAAAA
"""

MOUTH_WORRIED = """
IIIMMMooMMMIII
IIIMMMooMMMIII
oIIMMoMMoMMIIo
AoIIMMMMMMIIoA
"""

# worried: inner ends of the brows lifted (left brow at x 7, y 7; mirrored),
# and the outer lower corner of each eye pulled down and out with the white
# showing in it, closed in by the eye's own dark rim so it also reads on a
# white coat. The glint stays on the left of both eyes, so the right eye
# (x 20, y 10) is its own grid and not a mirror of the left (x 6, y 10).
BROW_WORRIED = """
___JJ
_JJ__
"""
EYE_WORRIED_L = """
__eee_
_ehhee
_eeeee
eheeee
_ehee_
__ee__
"""
EYE_WORRIED_R = """
_eee__
ehhee_
eeeee_
eeeehe
_eehe_
__ee__
"""

MOUTH_BARK = """
IIIMMMooMMMIII
IIMMooooooMMII
oIMooooooooMIo
AoMooooooooMoA
AAoMottttoMoAA
AAAoMttttMoAAA
AAWoMMttMMoWAA
___WoMMMMoW___
___WWooooWW___
"""


def _happy(base):
    r = _copy(base)
    _patch(r, 7, 10, EYE_HAPPY)
    _patch(r, 20, 10, EYE_HAPPY)
    _patch(r, 9, 16, MOUTH_HAPPY)
    return r


def _blep(base):
    r = _copy(base)
    _patch(r, 9, 16, MOUTH_BLEP)
    return r


def _sleepy(base):
    r = _copy(base)
    _patch(r, 7, 10, EYE_SLEEPY)
    _patch(r, 20, 10, EYE_SLEEPY)
    return r


def _tilt(body):
    r = _copy(body)
    _over(r, [list(l) for l in HEAD_TILT.strip().split("\n")])
    return r


def _worried(base):
    r = _copy(base)
    _sym(r, 0, 4, EAR_WORRIED)
    _sym(r, 7, 7, BROW_WORRIED)
    _patch(r, 6, 10, EYE_WORRIED_L)
    _patch(r, 20, 10, EYE_WORRIED_R)
    _patch(r, 9, 16, MOUTH_WORRIED)
    return r


def _proud(body, head):
    h = _copy(head)
    _patch(h, 7, 10, EYE_PROUD)
    _patch(h, 20, 10, EYE_PROUD)
    _patch(h, 9, 18, CHIN_PROUD)
    r = _copy(body)
    _over(r, h, 0, -1)
    # the lifted ear tips no longer hide the edge of the neck: tidy it
    r[20][8] = r[20][23] = "A"
    return r


def _bark(base):
    r = _copy(base)
    _patch(r, 9, 16, MOUTH_BARK)
    return r


def frames(T):
    base, body, head = _layers(T)
    out = {
        "portrait_happy": _happy(base),
        "portrait_blep": _blep(base),
        "portrait_tilt": _tilt(body),
        "portrait_sleepy": _sleepy(base),
        "portrait_worried": _worried(base),
        "portrait_proud": _proud(body, head),
        "portrait_bark": _bark(base),
    }
    return {n: _to_img(out[n]) for n in NAMES}


# ---------------------------------------------------------------------------
# Checks and previews (artist's eyes only)
# ---------------------------------------------------------------------------
def check(fr):
    allowed = {rgba(v) for k, v in TIB.items() if k != "c"}
    ok = True
    for n in NAMES:
        if n not in fr:
            print("MISSING", n)
            ok = False
    for n, im in fr.items():
        want = (32, 32) if n.startswith("portrait") else (24, 24)
        if im.size != want or im.mode != "RGBA":
            print("SIZE", n, im.size, im.mode)
            ok = False
        ys = []
        for y in range(im.height):
            for x in range(im.width):
                p = im.getpixel((x, y))
                if p[3] == 0:
                    continue
                if p[3] != 255 or p not in allowed:
                    print("BAD COLOUR", n, x, y, p)
                    ok = False
                ys.append(y)
        if want == (24, 24) and max(ys) != 21:
            print("FEET", n, "lowest row", max(ys), "(want 21)")
            ok = False
        if want == (32, 32) and max(ys) != 31:
            print("BASE", n, "lowest row", max(ys), "(portraits sit on row 31)")
            ok = False
    print("checks ok: %d frames" % len(fr) if ok else "CHECKS FAILED")
    return ok


def _strip(ims, path, scale, bg="#5fb04a", gap=2, mapping=None):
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


def dump(fr, name):
    rows = _to_rows(fr[name])
    print(name)
    print("    " + "".join(str(x % 10) for x in range(len(rows[0]))))
    for y, r in enumerate(rows):
        print("%2d  %s" % (y, "".join(r)))


if __name__ == "__main__":
    import art_tibbie as T

    fr = frames(T)
    ok = check(fr)
    neutral = T.portrait()
    P = lambda n: os.path.join(PREVIEW_DIR, "tibbie_faces_" + n + ".png")
    ims = [neutral] + [fr[n] for n in NAMES]
    # big: neutral first, then each face (two rows of four at 8x)
    a = Image.open(_strip(ims[:4], P("big"), 8, bg="#e8decb"))
    b = Image.open(_strip(ims[4:], P("big"), 8, bg="#e8decb"))
    both = Image.new("RGB", (a.width, a.height * 2))
    both.paste(a, (0, 0))
    both.paste(b, (0, a.height))
    both.save(P("big"))
    # one at a time, very big, next to the neutral
    for n in NAMES:
        _strip([neutral, fr[n]], P("zoom_" + n.split("_")[1]), 14, bg="#e8decb")
    # true size on grass and on parchment
    _strip(ims, P("3x"), 3)
    _strip(ims, P("3x_parchment"), 3, bg="#e8decb")
    # recolours prove the roles
    _strip(ims, P("bt"), 4, mapping=T.BT)
    _strip(ims, P("white"), 4, mapping=T.WH)
    # flip book: does the head hold still between moods?
    seq = []
    for n in NAMES:
        for im in (neutral, fr[n]):
            c = blank(36, 36, "#e8decb")
            c.alpha_composite(im, (2, 2))
            seq.append(c.resize((36 * 6, 36 * 6), Image.NEAREST).convert("P", palette=Image.ADAPTIVE))
    seq[0].save(os.path.join(PREVIEW_DIR, "tibbie_faces_flip.gif"), save_all=True,
                append_images=seq[1:], duration=600, loop=0)
    for n in sys.argv[1:]:
        dump(fr, n if n in fr else "portrait_" + n)
    sys.exit(0 if ok else 1)
