"""The moods of the `sunny` close-up face (ears out to the sides, big bright eyes, a small pale muzzle).

Every mood is the approved face (facekit.base("sunny")) with a handful of pixels changed; `happy` is the
approved facekit.base("sunny_happy") as it is.
Landmarks: eyes x7-11 and x20-24, rows 9-13 (glint top left in both, brown fleck bottom right);
nose rows 11-13, x13-18; philtrum rows 14-16; lip line row 17 (x13-18) with the corners turned down on
row 18 (x12, x19); chin rows 18-20.

    python3 tools/tibbies/facekit.py show sunny
"""
from facekit import base, patch, dots, shift_rows

N = base("sunny")
EYES = (7, 20)          # left edge of each eye (they are the same drawing, not mirrored)


def both(g, pts):
    """dots(), mirrored about the face's centre line (between x15 and x16)."""
    return dots(g, pts + [(31 - x, y, c) for x, y, c in pts])


# happy: the approved happy face on the same head (mouth open, tongue out).
happy = base("sunny_happy")

# blep: mouth shut, only the tip of the tongue under the middle of the lip.
blep = patch(N, 15, 18, """
tt
tt
""")


# tilt: the head leans to its left (our right): the near ear drops, the far ear lifts, the top slides over.
def _tilt():
    g = [list(r) for r in N]
    out = [list(r) for r in N]
    for x in range(0, 13):                     # far side (ear, eye, brow): up one row; row 16 stays, so it stretches
        for y in range(0, 16):
            out[y][x] = g[y + 1][x]
    for x in range(23, 32):                    # near ear: down one row
        for y in range(18 if x >= 26 else {25: 14, 24: 8, 23: 6}[x], 0, -1):
            out[y][x] = g[y - 1][x]
    g = shift_rows(["".join(r) for r in out], lambda y: 2 if y <= 6 else 1, 0, 18)
    g = [r[:31] + "o" if r[31] not in ".o" else r for r in g]      # the near ear meets the edge of the picture
    return dots(g, [(6, 18, "o")])


tilt = _tilt()

# sleepy: eyes closed, a soft downward lash line low in each eye; the corners of the mouth let go.
sleepy = both(N, [(12, 18, "u")])
for ex, lids in zip(EYES, ("KHHHH", "HHHHK")):       # the deep fur (K) is on the ear side of each eye
    sleepy = patch(sleepy, ex, 9, """
 HHH
%s
%s
nHHHn
 nnn
""" % (lids, lids))

# worried: brows lifted in the middle, the mouth small.
worried = both(N, [(11, 8, "K"), (12, 7, "K"), (13, 7, "K"), (13, 17, "u"), (12, 18, "u")])


def lidded(g):
    """The upper lids come down a row: the eye keeps its round top, one row lower, and one glint."""
    for ex, row in zip(EYES, ("KnnnH", "HnnnK")):
        g = patch(g, ex, 9, """
 HHH
%s
""" % row)
    return g


# proud: lids lowered and content, the mouth level, the whole head carried a pixel higher (chin up).
proud = lidded(both(N, [(12, 18, "u")]))
proud = proud[1:22] + [proud[22]] + proud[22:]

# bark: mid-woof: the jaw drops, dark inside with the tongue lying in it; the eyes narrow a little.
bark = lidded(patch(N, 11, 18, """
unTTTTTTnu
unTTttTTnu
uunttttnuu
puunnnnuup
  uuuuuu
"""))

# elder: frost through the muzzle, pale hairs at the brows and cheeks, a smaller glint and more brown in the eye.
elder = both(N, [(13, 14, "f"), (13, 15, "f"), (13, 16, "f"), (14, 14, "M"), (14, 15, "M"), (14, 16, "M"),
                 (9, 8, "p"), (10, 8, "p"), (8, 15, "P"), (9, 16, "P")])
for ex in EYES:
    elder = dots(elder, [(ex + 2, 10, "n"), (ex + 2, 12, "b")])

MOODS = {"neutral": N, "happy": happy, "blep": blep, "tilt": tilt, "sleepy": sleepy, "worried": worried,
         "proud": proud, "bark": bark, "elder": elder}
