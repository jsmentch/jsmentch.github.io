#!/usr/bin/env python3
"""Build assets/tibbies/img/faces.png + faces.json: the close-up faces of the tibbies.

Seven kinds of face (facekit.STYLES), each in every mood, 32x32, drawn in the role colours of
facekit.FR. The approved resting faces are in faces_base.py; each face_<style>.py turns its
one into the other moods. The game recolours the sheet per coat (data.js D.faceMapping) and
reads the role colours and where a collar goes from the sheet's meta.

    python3 tools/tibbies/art_faces.py
"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import px
import facekit as K
import shades


def build():
    sh = px.Sheet("faces")
    for style in K.STYLES:
        moods = K.load(style)
        K.check(style, moods)
        for mood in K.MOODS:
            if mood in moods:
                sh.add_img("%s_%s" % (style, mood), K.render(moods[mood]), anchor=(16, 31))
    sh.meta["roles"] = K.FR
    sh.meta["collar"] = {s: list(v) for s, v in K.COLLAR.items()}
    sh.meta["styles"] = K.STYLES
    sh.meta["eyes"] = shades.faces(sh.names())   # where sunglasses go
    sh.save(preview=False)
    for style in K.STYLES:
        K.show(style)
    return sh


if __name__ == "__main__":
    sh = build()
    print("faces:", len(sh.names()), "pictures")
