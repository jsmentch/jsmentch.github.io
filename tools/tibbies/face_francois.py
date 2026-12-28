"""The close-up face of Francois in every mood. Built from his approved faces by small edits.

    python3 tools/tibbies/facekit.py show francois

Map of the face (x across, y down): eyes rows 11-14 (left x9-12, right x19-22, glints at x10 and x20),
nose rows 12-14 x14-17, muzzle x12-19, lip line row 18, tongue rows 19-20 x15-16, chin row 20, collar row 23.
His right ear (viewer's right) is the raised one.
"""
from facekit import base, patch, dots

NEUTRAL = base("francois_neutral")   # content, the tip of the tongue showing
CALM = base("francois_calm")         # the same with the mouth closed
FLAT = base("francois_flat")         # calm, both ears level

MOODS = {}

# neutral: the approved face, untouched.
MOODS["neutral"] = NEUTRAL

# happy: the mouth a touch more open (one row of dark behind the tongue), the tongue one pixel longer.
MOODS["happy"] = patch(NEUTRAL, 12, 19, """
PjTttTjP
PujttjuP
""")

# blep: neutral, the tongue hanging one pixel longer.
MOODS["blep"] = patch(NEUTRAL, 12, 21, """
PPPttPH
""")

# tilt: the top of the head leans to the viewer's left; ears follow, body still.
# Made by sliding rows 1-7 two pixels left and rows 8-14 one (shift_rows), then dropping his left ear a pixel,
# lifting the raised right ear a pixel, and redrawing the outline where it tore. Eyes, nose and mouth are as approved.
MOODS["tilt"] = patch(CALM, 0, 1, """
..........oooooooo....oo........
........ooPPPpppppooooqqoo......
.......opPpppHHpppppHEQQqqoo....
.....oooppppHHHHppppErRQQQqo....
...ooqQEppppHHHHppppEErRQQQQo...
..oqqQQEQppHHIIHHpppFErrRQQQQo..
.oqqQQEFpppHIIIIHppppFEFrrRQQQo.
oqqQQQREFpppHIIIIHpppFEFrrRRQQo.
oqQQQRREFpPpHIJJIHpppFEFErrRRo..
oQQQRRrEFpppHIJJIHpppFFErrRRo...
oQQRRrEFpnnppIJJIppnnHFEErRo....
oQQRRrEFnhnnpjfMjpnhnnKrEro.....
oQQRRrEFnnjnpnnnnpnnjnKEEro.....
ooQRRrEFpbnpfjnnjfpbnpFrEro.....
..ooRrEErpppPfMjjMfPppHHrrEo....
....orEEpppPufMNNMfuPpHHrrEo....
""")

# sleepy: eyes closed (a soft downward curve where each eye was), right ear relaxed level, mouth closed.
MOODS["sleepy"] = patch(patch(FLAT, 9, 11, """
 pp
pppp
nppn
pnnp
"""), 19, 11, """
 pp
pppp
nppn
pnnp
""")

# worried: uneasy, not sad. Two brow pixels a side, rising toward the middle; the smile taken out of the lip
# corners so the mouth is a small level line; the raised ear comes down level.
MOODS["worried"] = dots(FLAT, [(11, 9, "K"), (12, 8, "K"), (20, 9, "K"), (19, 8, "K"),
                               (12, 17, "p"), (19, 17, "p")])

# proud: composed and content. His features stay exactly where they are (moving them up a pixel put the eyes
# level with the nose, one dark band); only the lower lids come up over the bottom row of each eye. Mouth closed.
MOODS["proud"] = dots(CALM, [(10, 14, "p"), (11, 14, "p"), (20, 14, "p"), (21, 14, "p")])

# bark: mid-woof. Mouth open and dark inside, the tongue lying in it.
MOODS["bark"] = patch(NEUTRAL, 12, 19, """
PjTTTTjP
PjTttTjP
PPyjjyPH
""")
