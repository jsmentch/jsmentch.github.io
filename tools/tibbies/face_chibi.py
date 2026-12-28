"""The moods of the chibi face (the puppies): a big round head with very large eyes over a tiny body.

Landmarks in the approved face: eyes are 7 wide, rows 14-21 (left x5-11, right x20-26), glint 2x2 at rows 16-17;
brows are the J pixels at rows 11-12; nose rows 16-18 x14-17; lip line row 22 x15-19; chin (u) rows 23-24.
The body starts at row 26 and is never touched.
"""
from facekit import base, patch, dots, shift_rows

N = base("chibi")
LX, RX = 5, 20          # left edge of each eye


def shift_cols(g, dy_of_col):
    """Slide whole columns of the head (rows 0-25) up or down: dy_of_col(x) -> pixels down. For the tilt."""
    out = [list(r) for r in g]
    for x in range(32):
        d = dy_of_col(x)
        for y in range(26):
            out[y][x] = g[y - d][x] if 0 <= y - d < 26 else "."
    return ["".join(r) for r in out]


def closed_eyes(g):
    """Both eyes shut: the socket filled with the pale fur around it, the lashes a crescent where the eye's lower rim was."""
    for x in (LX, RX):
        g = patch(g, x, 14, """
  ppp
 ppppp
ppppppp
npppppn
nnpppnn
pnnnnnp
ppppppp
 ppppp
""")
    return dots(g, [(11, 20, "u"), (11, 21, "u"), (20, 20, "M"), (20, 21, "M")])   # the muzzle's edge, put back


def smiling_eyes(g):
    """The lower lids pushed up by the cheeks: the bottom of each eye becomes a soft arch. The top and the glint stay."""
    for x in (LX, RX):
        g = patch(g, x, 19, """
pnbbnnp
ppppppp
ppppppp
""")
    return dots(g, [(11, 20, "u"), (11, 21, "u"), (20, 20, "M"), (20, 21, "M")])


def chin_up(g):
    """Nose, muzzle and mouth ride up a pixel between the eyes (which stay put): the head tipped back a little."""
    g = [list(r) for r in g]
    for y in range(16, 25):
        g[y - 1][12:22] = N[y][12:22]
    g[24][13:21] = "IIIIIIII"            # under the lifted chin: throat, not more white
    return ["".join(r) for r in g]


MOODS = {"neutral": N}

# happy: the corners of the lip line lift, the mouth opens a little and the tongue shows. Eyes untouched.
g = patch(N, 15, 23, """
TttT
 tt
""")
MOODS["happy"] = dots(g, [(14, 21, "j"), (20, 21, "j")])

# blep: mouth closed, only the tip of the tongue under the lip line.
MOODS["blep"] = dots(N, [(16, 23, "t"), (17, 23, "t")])

# tilt: the left side of the head rides up a pixel and the right side drops one, so the eyes and ears sit on a
# slope; then the whole head leans a pixel over the little body, toward the low ear.
g = shift_cols(N, lambda x: -1 if x < 12 else 1 if x > 19 else 0)
g = dots(g, [(20, 1, "o"),                                               # top of the head meets the dropped ear
             (8, 25, "o"), (9, 25, "I"), (10, 25, "I"), (11, 25, "I"),   # the neck is a pixel longer on the raised side
             (24, 25, "o"), (25, 25, "o"), (26, 25, "o")])               # and the cheek closes on the dropped side
g = patch(g, 13, 23, """
       uyp
IIyuuuuyIH
""")                                                                     # the chin, mended where the columns parted
g = shift_rows(g, lambda y: 1, 0, 24)
g = [r[:31] + "o" if y <= 24 and r[31] not in ".o" else r for y, r in enumerate(g)]   # the far ear tucks in at the edge
MOODS["tilt"] = dots(g, [(27, 25, "o")])

# sleepy: eyes shut.
MOODS["sleepy"] = closed_eyes(N)

# worried: brows steeper (inner ends up), the glints slide up as the eyes look up, the lip line shorter.
g = dots(N, [(10, 10, "J"), (11, 10, "J"), (9, 11, "J"), (10, 11, "p"), (8, 12, "J"),
             (20, 10, "J"), (21, 10, "J"), (22, 11, "J"), (21, 11, "p"), (23, 12, "J")])
g = patch(g, LX + 2, 15, "uu\nuu\nnn")
g = patch(g, RX + 2, 15, "uu\nuu\nnn")
g = dots(g, [(18, 22, "N"), (19, 22, "N")])
MOODS["worried"] = g

# proud: chin up, the eyes narrowed from below and content, mouth closed.
MOODS["proud"] = smiling_eyes(chin_up(N))

# bark: head tipped back, mouth open and dark inside with the tongue at the bottom.
g = patch(chin_up(N), 15, 22, """
TTTT
TttT
yuuy
""")
MOODS["bark"] = g


# The line from the nose down to the lips was drawn in nose black, which a dark mask hides. On a coat with no
# mask it stood out like a figure 1, so below the nose it is muzzle shade (N) and the lip is the soft lip line (j).
def _soft(g):
    g = [list(r) for r in g]
    for y in range(19, 24):
        for x in range(12, 21):
            if g[y][x] == "n":
                g[y][x] = "N" if y < 22 else "j"
    # and the nose is solid: its sheen was muzzle grey, which left a hollow box on a coat with a pale muzzle
    for y in range(14, 22):
        for x in range(13, 19):
            if g[y][x] == "M" and g[y - 1][x] == "n" and (g[y][x - 1] == "n" or g[y][x + 1] == "n"):
                g[y][x] = "j"
    return ["".join(r) for r in g]


MOODS = {m: _soft(g) for m, g in MOODS.items()}
