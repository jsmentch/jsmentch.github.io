"""The moods of the `fluffy` close-up face (short fluffy ears on top, chin up, a darker forehead blaze).

Every mood is the approved face (facekit.base("fluffy")) with a handful of pixels changed.
Landmarks: eyes x8-11 and x20-23, rows 11-15 (glint top left); nose rows 13-16, x13-18;
philtrum row 17 (x15,16); lip line row 18 (x13,14 and x17,18) with corners turned down on row 19 (x12, x19).

    python3 tools/tibbies/facekit.py show fluffy
"""
from facekit import base, patch, dots, shift_rows

N = base("fluffy")


def both(g, pts):
    """dots(), mirrored about the face's centre line (between x15 and x16)."""
    return dots(g, pts + [(31 - x, y, c) for x, y, c in pts])


# happy: the corners of the mouth stop drooping, the mouth opens a crack and the tongue shows.
happy = both(N, [(12, 19, "N")])
happy = patch(happy, 14, 18, """
njjn
TttT
NttN
""")

# blep: mouth shut, only the tip of the tongue under the middle of the lip.
blep = patch(N, 15, 19, """
tt
""")

# tilt: the head leans over to our right. The crown (rows 4-10) slides one pixel that way, the ear on the far
# side rides up a pixel and the ear on the near side drops one; eyes, nose and mouth stay put. Drawn out in
# full because every row of the head moves.
tilt = patch(N, 0, 1, """
.......oo.......................
......oQRo......................
.....oQRQo..............oo......
....oQQRQo...oooooooo..oRQo.....
....oQRQQo.ooHHHHHHHHoooQRQo....
...oQQRQroopppIIIIIIpppoQRQQo...
..oQRRRQroppppIIIIIIppppoQQRQo..
.oQQRRRQrHppppIIJJIIppppIQRQQo..
.oQQRRQQFHHHHHIJJJJIHHHHHQRRRQo.
.oRRQQQFHHHHHHIJJJJIHHHHHQRRRQQo
.oRRrQrFHnnHHHHKKHHHHnnHFQQRRQQo
.oQRrQEFnhhnHHHHHHHHnhhnFQQQRRo.
..oQrQFHnhnnHHjjjjHHnhnnFrQrRRo.
..orQQFHnnbnHjfMjjjHnnbnIEQrRQo.
..orQrFHpnnpHnjjjjnHpnnpIFQrQo..
...oQoopppppHMnnnnMHpppppFQQro..
...oQo.oppppffNnnNffppppoFrQro..
...oo..opppMNnnNNnnNMpppo.oQo...
....o..oHppNnNNNNNNnNppIo.oQo...
........oHNNNNNNNNNNNNIo...oo...
......ooooHHMNfNNfNMHIoooo.o....
""")

# sleepy: eyes closed, a soft downward lash line where the bottom of each eye was.
sleepy = N
for ex in (8, 20):
    sleepy = patch(sleepy, ex, 11, """
HHHH
HHHH
HHHH
nHHn
pnnp
""")

# worried: a short brow over each eye, lifted towards the middle; the mouth a little smaller.
worried = both(N, [(10, 9, "I"), (11, 9, "J"), (12, 8, "J"), (12, 19, "N")])

# proud: chin up: the nose and mouth sit a pixel higher and more chin shows; the eyes close to contented half-moons (one glint left),
# and the corners of the mouth stop drooping.
proud = patch(N, 11, 12, """
 HHjjjjHH
 HjfMjjjH
 HnjjjjnH
 HMnnnnMH
 ffNnnNff
MNnnNNnnNM
NNNNNNNNNN
NNNNNNNNNN
""")
for ex in (8, 20):
    proud = patch(proud, ex, 11, """
HHHH
HHHH
HnnH
nhnn
pppp
""")

# bark: mid-woof: a small round open mouth under the lip, dark inside, the tongue lying at the bottom.
bark = both(N, [(12, 19, "N"), (13, 19, "n"), (14, 19, "T"), (15, 19, "T"), (15, 18, "T"),
                (14, 20, "n"), (15, 20, "t"), (15, 21, "n")])

# elder: frost through the muzzle, pale hairs at the brows and cheeks, a smaller glint in the eye.
elder = both(N, [(14, 17, "f"), (12, 18, "f"), (11, 19, "f"), (13, 19, "f"), (10, 20, "f"), (12, 20, "f"), (14, 20, "f"),
                 (13, 21, "f"), (15, 21, "f"), (11, 18, "f"),
                 (9, 10, "P"), (11, 10, "P"), (8, 16, "P"), (10, 17, "P"),
                 ])
elder = dots(elder, [(10, 12, "n"), (22, 12, "n")])

MOODS = {"neutral": N, "happy": happy, "blep": blep, "tilt": tilt, "sleepy": sleepy, "worried": worried,
         "proud": proud, "bark": bark, "elder": elder}
