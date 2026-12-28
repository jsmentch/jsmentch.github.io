"""The moods of the `silky` close-up face (long silky ears swept out, frosted muzzle).

Every mood is the approved `silky` face with a handful of pixels changed. Landmarks on the base:
eyes rows 10-14 (x 8-11 and 20-23), brows row 8, nose rows 12-15 (x 13-18), lip line row 17,
muzzle x 11-20 down to the chin at row 20. The body from row 24 down is never touched.
"""
from facekit import base, patch, dots, shift_rows

N = base("silky")
MOODS = {"neutral": N}

# happy: the mouth of the approved silky_happy, laid onto this head: the lips part under the nose,
# the corners lift one pixel, and the tongue rests on the chin.
MOODS["happy"] = patch(N, 11, 15, """
 fNnnnnNf
nfNNnnNNfn
MnnnNNnnnM
MNNttttNNM
MffttttffM
 MMNttNMM
""")

# blep: mouth closed as in neutral; only the tip of the tongue shows under the lip.
MOODS["blep"] = patch(N, 15, 18, """
tt
tt
""")

# sleepy: both eyes closed into a soft downward curve, the brows relaxed away; a paler rim under each lid
# so the closed eyes still read on a dark coat.
_shut = """
HHHH
HHHH
nHHn
HnnH
pPPp
"""
g = patch(N, 8, 10, _shut)
g = patch(g, 20, 10, _shut)
g = dots(g, [(10, 8, "H"), (11, 8, "H"), (20, 8, "H"), (21, 8, "H")])
MOODS["sleepy"] = g

# worried: the brows lift in the middle, the top of each eye leans inward (the outer lid lowers), the mouth is small.
g = dots(N, [(12, 7, "J"), (19, 7, "J"),
             (9, 10, "H"), (11, 10, "n"), (22, 10, "H"), (20, 10, "n")])
g = dots(g, [(13, 17, "f"), (18, 17, "f")])
MOODS["worried"] = g

# proud: the whole head lifts one pixel (a strip of chest shows under the chin) and the lower lids rise: content.
g = N[:2] + N[3:23] + [N[23], N[23][:12] + "WWWWWWWW" + N[23][20:]] + N[24:]
_content = """
 nn
nhhn
nhnn
nnbn
pppH
"""
g = patch(g, 8, 9, _content)
g = patch(g, 20, 9, _content.replace("pppH", "Hppp"))
MOODS["proud"] = g

# bark: mid-woof: the lip line parts in the middle, the mouth dark inside, the tongue low in it. Chin as it was.
g = patch(N, 11, 17, """
MnnTTTTnnM
MNNTTTTNNM
MfNttttNfM
""")
MOODS["bark"] = g

# tilt: the head leans to the viewer's right: the top rows slide over, the ears follow, the body stays;
# the eye and brow on the low side drop a pixel so the eyes are no longer level.
g = shift_rows(N, lambda y: 2 if y <= 6 else 1, 3, 14)
g = patch(g, 21, 8, """
HH
JJ
HHHH
HnnH
nhhn
nhnn
nnbn
pnnp
""")
MOODS["tilt"] = g

# elder: the muzzle gone grey, pale hairs at the brows and cheeks, the eyes a little softer.
g = patch(N, 11, 15, """
 ffnnnnff
 fMNnnNMf
ffnnNNnnff
ffMNNNNMff
fMfNNNNfMf
 ffffffff
""")
g = dots(g, [(9, 8, "p"), (22, 8, "p"), (12, 14, "p"), (19, 14, "p"),
             (10, 11, "b"), (22, 11, "b")])
MOODS["elder"] = g
