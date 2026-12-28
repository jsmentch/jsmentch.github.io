"""The French bulldog's face (Kevin): a broad square head, tall round bat ears with pink insides, big dark eyes
set wide and low, a short flat muzzle with soft jowls, and a white blaze. Drawn as a left half and mirrored.

The body from row 26 down is the same in every mood. The ears are rows 0-9.
"""
from facekit import patch, dots, shift_rows

HALF = """
................
....ooo.........
...oHHHo........
..oHHiiHo.......
..oHiiiiHo......
..oHiiiiiHo.....
..oHiiiiiHHooooo
..oHkiiiiHHHHHHH
..oHkkiiiHpppHHW
..oIHkkiHpppHHHW
...oIHkHHppHHHWW
...oHHHHHHHHHHWW
..oHHHHHHHHHJHWW
..oHHHHJJJHHHHWW
.oHHHnnnnnHHHHWW
.oHHnnuunnnHHHWW
.oHHnnuunnnHHfWW
.oHHnnnnnnnHffMn
.oIHnbnnnunHMMnn
.oIHHnbbnnHMMMnn
.oIIHHnnnHMMMMNn
.oIIIHHHMMMMMMNN
..oIIIIMMMMMMMNj
..oIIIMMjMMMMMjj
...oIIMMNjjjjjMM
....ooIMMMMMMMuu
.....oooNNNMMuuu
.....oBAAooooooo
....oBAAAAWWWWWW
....oBAAAWWWWWWW
...oBBAAAWWWWWWW
...oBBAAAWWWWWWW
"""


def mirror(t):
    rows = [r.strip() for r in t.strip("\n").split("\n")]
    assert len(rows) == 32 and all(len(r) == 16 for r in rows), [(i, len(r)) for i, r in enumerate(rows)]
    return [r + r[::-1] for r in rows]


N = mirror(HALF)
# the light comes from the upper left on both sides: the glints sit on the left of each eye, the right cheek is a tone down
N = patch(N, 21, 14, "nnnnn\nnnuunnn\nnnuunnn\nnnnnnnn\nnunnnbn\n nnbbn")
N = dots(N, [(28, 12, "I"), (29, 14, "I"), (29, 15, "I"), (29, 16, "I"), (29, 17, "I"), (28, 18, "I"), (28, 19, "I")])
LX, RX = 4, 21


def shut(g):
    for x in (LX, RX):
        g = patch(g, x, 14, """
HHHHHHH
HHHHHHH
HHHHHHH
nHHHHHn
nnHHHnn
HnnnnnH
 HHHHH
""")
    return g


def smiling(g):
    for x in (LX, RX):
        g = patch(g, x, 18, "nnbbbnn\nHHHHHHH\n HHHHH")
    return g


MOODS = {"neutral": N}
MOODS["happy"] = patch(N, 13, 24, "TttttT\n tttt")
MOODS["blep"] = patch(N, 14, 24, "tttt\nttTt")
MOODS["sleepy"] = shut(N)
MOODS["proud"] = smiling(N)
MOODS["bark"] = patch(N, 12, 23, "jTTTTTTj\nTTttttTT\nMTttttTM")
# worried: inner brows up, the glints ride high, the ears drop outward a little
g = dots(N, [(12, 12, "H"), (19, 12, "H"), (12, 11, "J"), (11, 11, "J"), (10, 12, "J"), (19, 11, "J"), (20, 11, "J"), (21, 12, "J"),
             (7, 13, "H"), (8, 13, "H"), (9, 13, "H"), (22, 13, "H"), (23, 13, "H"), (24, 13, "H")])
MOODS["worried"] = g


def lean(g):
    """The head tipped over: columns on the left ride up one, on the right drop one; the top leans a pixel."""
    out = [list(r) for r in g]
    for x in range(32):
        d = -1 if x < 12 else 1 if x > 19 else 0
        for y in range(26):
            out[y][x] = g[y - d][x] if 0 <= y - d < 27 else "."
    out = ["".join(r) for r in out]
    return shift_rows(out, lambda y: 1, 0, 25)


MOODS["tilt"] = lean(N)
