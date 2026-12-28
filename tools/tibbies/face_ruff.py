"""The moods of the `ruff` close-up face (flyaway ears, wide dark mask, little eyebrows, an enormous pale ruff).

Every mood is the approved face (facekit.base("ruff")) with a handful of pixels changed. The eyes stay 4 wide at
x8-11 and x20-23, the nose and the muzzle keep their size, and nothing from the collar row (23) down is touched.

    python3 tools/tibbies/facekit.py show ruff
"""
from facekit import base, patch, dots

N = base("ruff")


def both(g, x, y, art):
    """Lay `art` on the left eye side at x,y and its mirror image on the right (the face is symmetric about x=15.5)."""
    g = patch(g, x, y, art)
    lines = art.strip("\n").split("\n")
    w = max(len(l) for l in lines)
    flipped = "\n".join(l.ljust(w)[::-1] for l in lines)
    return patch(g, 32 - x - w, y, flipped)


def lean(g, cols, dy, y0, y1):
    """Slide the columns `cols` up (dy=-1) or down (dy=1) one pixel between rows y0 and y1."""
    g = [list(r) for r in g]
    ys = range(y0, y1) if dy < 0 else range(y1, y0, -1)
    for x in cols:
        for y in ys:
            g[y][x] = g[y - dy][x]
        if dy > 0:
            g[y0][x] = "."
    return ["".join(r) for r in g]


# neutral: the approved face, untouched.
neutral = list(N)

# happy: the lips part just under the lip line and the tongue shows, pink against the dark mask. Eyes as at rest.
happy = patch(N, 13, 19, """
jTttTj
 MttM
""")

# blep: mouth closed, only the tip of the tongue.
blep = patch(N, 15, 19, """
tt
""")

# sleepy: eyes closed, a soft dark lash line resting where the lower half of each eye was. Nothing else moves.
sleepy = both(N, 8, 9, """
pppp
pppp
nppn
pnnp
pppp
""")

# worried: brows lifted, highest at the middle; the eyes open one pixel taller and look up (glint rides up with the
# lid). The mouth stays as small and shut as it is at rest.
worried = both(N, 9, 4, """
  j
 jj
jjp
ppp
""")
worried = both(worried, 8, 8, """
pnnp
nhhn
nhnn
nnnn
""")

# proud: chin up. Brows, eyes, nose and muzzle all ride one pixel higher inside the same head (so their spacing is
# the approved one), and the upper lids come down a pixel. Mouth closed.
proud = lean(N, range(8, 24), -1, 5, 22)
proud = patch(proud, 8, 22, "WWWWWWWWWWWWWWWW")     # chest fur where the chin was
proud = both(proud, 8, 8, """
pppp
nnnn
nhnn
""")

# bark: mid-woof. The lower lip drops: dark inside the mouth with the tongue in the middle; the upper lids come
# down a pixel so the eyes narrow.
bark = patch(N, 13, 19, """
TTTTTT
TTttTT
 MttM
""")
bark = both(bark, 8, 9, """
pppp
njjn
""")

# tilt: the head leans to its left (our right): that side drops a pixel, the other lifts one. Ears follow whole;
# over the face only the rows above the muzzle move, so the nose and mouth stay where they are.
tilt = lean(N, range(0, 8), -1, 2, 22)
tilt = lean(tilt, range(8, 12), -1, 2, 14)
tilt = lean(tilt, range(24, 32), 1, 2, 22)
tilt = lean(tilt, range(20, 24), 1, 2, 14)
tilt = dots(tilt, [(19, 2, "."), (19, 3, "o")])     # close the crown where the two halves part

# elder: the mask has gone grey in soft patches (the pads of the muzzle and the chin), a few pale hairs over the
# brows and on the cheeks, and the glint in each eye is one pixel smaller.
elder = both(N, 10, 16, """
ff
ff
ff
""")
elder = patch(elder, 13, 20, """
ffffff
 ffff
""")
elder = both(elder, 9, 5, """
 PP
P
""")
elder = both(elder, 8, 14, """
 PP
""")
elder = both(elder, 9, 11, "b")

MOODS = {"neutral": neutral, "happy": happy, "blep": blep, "tilt": tilt, "sleepy": sleepy, "worried": worried,
         "proud": proud, "bark": bark, "elder": elder}
