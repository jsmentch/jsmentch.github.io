#!/usr/bin/env python3
"""The moods of the `grand` close-up face (dark-tipped hanging ears, half-closed eyes, very composed).

Everything is a small edit of the approved face. Landmarks (x, y):
  brows   J at (10,8)(11,8)(9,9) and (20,8)(21,8)(22,9)
  eyes    lid o at y=11, eye at y=12-13; left x=8..11, right x=20..23 (same drawing, 12 px apart)
  nose    y=13..16, x=13..18        philtrum (15,17)(16,17)
  mouth   lip line n: (13,18)(14,18) (17,18)(18,18), corners (11,19)(12,19) (19,19)(20,19)
  chin    y=19..22 inside the lip line
"""
from facekit import base, patch, dots, shift_rows

N = base("grand")


def eyes(g, art, dy=0):
    """Lay the same art on both eyes (art is drawn for the left eye, top-left at x=8, y=10+dy)."""
    return patch(patch(g, 8, 10 + dy, art), 20, 10 + dy, art)


# happy: the lids lift a little at the outer corners, the corners of the mouth come up level, the mouth opens
# a crack and the tongue shows.
happy = eyes(N, """
    
HooH
""")
happy = patch(happy, 11, 18, """
 n      n 
MM TttT MM
    tt    
""")

# blep: mouth closed, only the tip of the tongue under the philtrum.
blep = patch(N, 15, 18, """
tt
tt
""")

# tilt: the head leans to his left (our right): crown 2 px over, brow and eyes 1 px, muzzle and jaw stay.
tilt = shift_rows(N, lambda y: 2 if y <= 7 else 1, 3, 13)
tilt = patch(tilt, 13, 13, "HjjjjH")                                    # the nose stays in one piece
# the hanging ears stay put: his right ear keeps its outer edge, his left gets its outline back
tilt = dots(tilt, [(3, y, N[y][3]) for y in range(8, 14)] + [(29, y, "o") for y in range(8, 14)] + [(3, 8, "o"), (4, 8, "o")])
# the near eye and brow ride a pixel higher, the far ones a pixel lower
tilt = patch(tilt, 9, 7, """
  JJ
 JHH
 H  
oooo
nhnn
HbnH
 HH 
""")
tilt = patch(tilt, 21, 8, """
HHp
JJH
HHJ
HHHH
oooo
nhnn
Hbn
""")

# sleepy: eyes fully closed, a soft downward lid line where the eye was.
sleepy = eyes(N, """
    
HHHH
oHHo
HooH
""")

# worried: inner ends of the brows lifted, the lids lifted at the inner corners, the mouth corners pulled in.
worried = dots(N, [(12, 7, "J"), (19, 7, "J"), (11, 19, "M"), (20, 19, "M")])
worried = patch(worried, 8, 10, """
   o
Hooo
""")
worried = patch(worried, 20, 10, """
o   
oooH
""")

# proud: chin up. The features ride one pixel higher on the same head, so there is more chin under the mouth.
def lift(g):
    out = [list(r) for r in g]
    for y in range(7, 18):
        out[y][8:24] = g[y + 1][8:24]
    for y in range(18, 21):
        out[y][11:21] = g[y + 1][11:21]
    return ["".join(r) for r in out]

proud = lift(N)

# bark: mid-woof. The mouth drops open under the lip line: dark inside, tongue on the floor of it.
bark = patch(N, 13, 19, """
jTTTTj
jTttTj
 jjjj 
""")

# elder: frost through the muzzle and chin, pale hairs at the brows and cheeks, the eye a shade softer.
elder = patch(N, 11, 15, """
 f      f 
ffN    Nff
ffff  ffff
ff      ff
  ffNNff  
ffffffffff
 ffffffff 
""")
elder = dots(elder, [(10, 8, "p"), (21, 8, "p"), (9, 9, "p"), (22, 9, "p"), (8, 16, "p"), (23, 16, "p"),
                     (10, 13, "b"), (22, 13, "b")])

MOODS = {"neutral": N, "happy": happy, "blep": blep, "tilt": tilt, "sleepy": sleepy, "worried": worried,
         "proud": proud, "bark": bark, "elder": elder}
