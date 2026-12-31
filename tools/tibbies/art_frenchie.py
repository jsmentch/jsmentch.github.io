#!/usr/bin/env python3
"""Build assets/tibbies/img/frenchie.png + frenchie.json: a French bulldog in every pose a tibbie has.

The sheet has exactly the layout of the tibbie sheet, so the game can hand it over in place of a
recoloured tibbie sheet (data.js TB.coatImage, markings.breed "frenchie") and nothing else has to know.
Run art_tibbie.py first if that sheet has changed. Bodies are the tibbie's; the heads are drawn here, the
plume is gone (a frenchie has a button of a tail), and the inside of the ear is a colour of its own (i, k)
that no coat repaints. Pups are left empty: there is no frenchie pup.

    python3 tools/tibbies/art_frenchie.py
"""
import json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from PIL import Image
import px
import shades
import art_tibbie as T
import tibbie_poses as POSES
import tibbie_action as ACT

PAL = dict(px.TIB, i="#e2a196", k="#c17f78")
real_frame = T.frame


def P(text):
    return px.grid(text, PAL)


# front: ears stand above the skull, so this grid starts UP rows higher than the tibbie's head did
UP = 4
HEAD_F = P("""
..oo........oo..
.oHio......oiHo.
.oHiio....oiiHo.
.oHikooooookiHo.
.oHHkHHHHHHkHHo.
.oHHHHHWWHHHHHo.
oHHHHHHWWHHHHHHo
oHHheHHWWHHheHHo
oHHeeHMWWMHeeHHo
oIHeeIMnnMIeeHIo
.oIIMMNnnNMMIIo.
.oIIMNMooMNMIIo.
..oooMMMMMMooo..
.....oooooo.....
""")
# ears folded back, for when there is no room above or he is unsure
HEAD_LOW = P("""
......oooooo......
.ooooHHHHHHHHoooo.
oHHiiHHHWWHHHiiHHo
.ooHHHHHWWHHHHHoo.
..oHheHHWWHHheHo..
..oHeeHMWWMHeeHo..
..oIeeIMnnMIeeIo..
..oIIMMNnnNMMIIo..
..oIIMNMooMNMIIo..
...oooMMMMMMooo...
......oooooo......
""")
HEAD_SCARED = P("""
......oooooo......
.ooooHHHHHHHHoooo.
oHHiiHHHWWHHHiiHHo
.ooHHHHHWWHHHHHoo.
..oHhhHHWWHHhhHo..
..oHheHMWWMHehHo..
..oIheIMnnMIehIo..
..oIIMMNnnNMMIIo..
..oIIMNMooMNMIIo..
...oooMMMMMMooo...
......oooooo......
""")
HEAD_TILT = P("""
.oo.............
oHio........ooo.
oHiio.....ooiHHo
oHikooooooikiHo.
oHHkHHHHHHkkHHo.
oHHHHHHWWHHHHHo.
oHHHHHHWWHHHHHHo
oHHheHHHWWHHHHHo
oHHeeHMHWWHheHHo
oIHeeIMMnnHeeHIo
.oIIMMNnnnIeeIIo
.oIIMNMoNNMMIIo.
..ooMMMMooNMMIo.
...ooooMMMMMoo..
.......ooooo....
""")
HEAD_U = P("""
..oo........oo..
.oHHo......oHHo.
.oHHHo....oHHHo.
.oHHHooooooHHIo.
.oHHHHHHHHHHHIo.
.oHHHHHHHHHHHIo.
oHHHHHHHHHHHHHIo
oHHHHHHHHHHHHHIo
oIHHHHHHHHHHHIIo
oIIHHHHHHHHHIIIo
.oIIIIIIIIIIIIo.
.oIIIIIIIIIIIIo.
..oooIIIIIIooo..
.....oooooo.....
""")
HEAD_S = P("""
..ooo.......
.oHHio......
.oHiiio.....
.oHiikoooo..
.oHHikHHHHo.
.oHHHHHHHHHo
oHHHHHHHheHo
oHHHHHHHeeMo
oHHHHHHIeeMn
oIHHHHIMMMNo
oIIHHIIMMNMo
.oIIIIMMNMMo
..oIIIMMMMo.
...oooooooo.
""")
BARK_S = P("""
..ooo.......
.oHHio......
.oHiiio.....
.oHiikoooo..
.oHHikHHHHo.
.oHHHHHHHHHo
oHHHHHHHheHo
oHHHHHHHeeMn
oHHHHHHIeeMo
oIHHHHIMMNo.
oIIHHIIMott.
.oIIIIMMttto
..oIIIMMMMo.
...ooooooo..
""")
HEAD_RUN = P("""
.............
.oooo........
oHHiiooooo...
.oHHiikHHHoo.
..oHHHHHHHHHo
.oHHHHHHHheHo
.oHHHHHHHeeMn
.oIHHHHHIeeMo
.oIIHHHIMMNMo
..oIIIIMMNMo.
...oooooooo..
""")
SLEEP_HEAD = P("""
..oo........oo..
.oHio......oiHo.
.oHiiooooooiiHo.
.oHHkHHHHHHkHHo.
.oHHHHHWWHHHHHo.
oHHHHHHWWHHHHHHo
oIHHHHHWWHHHHHIo
oIeeeIMnnMIeeeIo
oIIIMMNnnNMMIIIo
.oIIMNMooMNMIIo.
.oooSSooooSSooo.
..oooooooooooo..
""")
BUTTON = P("""
.oo.
oBBo
oDBo
.oo.
""")
BUTTON_UP = P("""
.....
.....
.....
.....
.oo..
oBBo.
oBBo.
""")  # rump in the air, digging
SPLOOT_BODY = P("""
........................
.......oooooooooo.......
.....ooAAAAAAAAAAoo.....
....oAAAAAAAAAAAAAAo....
...oAAAAAAAAAAAAAAAAo...
.ooAAAAAAAAAAAAAAAAAAoo.
oBBoAAAAAAAAAAAAAAAAoBBo
oBBBoAAAAAAAAAAAAAAoBBBo
oDBBBoBBBBBBBBBBBBoBBBDo
.oDDBoBBBBBBBBBBBBoBDDo.
..oooBBBBBBBBBBBBBBooo..
....oDDDDDDDDDDDDDDo....
....oDDDDDDDDDDDDDDo....
.....oooooooooooooo.....
""")
# seen from behind there is no plume in the way: the rump, and the button in the middle of it
BODY_BACK = P("""
......BB......
.....oDDo.....
......oo......
""")


def same(a, b):
    return a.size == b.size and a.tobytes() == b.tobytes()


def swap(parts):
    """The tibbie's parts with the frenchie's in their places."""
    out = []
    for img, x, y in parts:
        if same(img, T_HEAD_F):
            out.append((HEAD_F, x, y - UP))
        elif same(img, T_HEAD_S):
            out.append((HEAD_S, x, y - UP))
        elif same(img, T_HEAD_U):
            out.append((HEAD_U, x, y - UP))
        elif same(img, T_SLEEP):
            out.append((SLEEP_HEAD, x, y - 2))
        elif img.size == (18, 12):                      # the tilted head
            out.append((HEAD_TILT, x + 1, y - UP + 1))
        elif img.size == (22, 9):                       # the hop, ears flying
            out.append((HEAD_LOW, x + 2, y - 1))
        elif img.size in ((13, 9), (14, 9)):            # running, ears back
            out.append((HEAD_RUN, x + 1, y - 1))
        elif img.size == (24, 14):
            out.append((SPLOOT_BODY, x, y))
        elif any(same(img, t) for t in TAILS_GONE):
            continue
        elif same(img, T_TAIL_S) or same(img, T_TAIL_S_FAR):
            out.insert(0, (BUTTON, 1, y + 4 if same(img, T_TAIL_S) else y + 4))
        elif same(img, T_TAIL_U):
            out.append((BODY_BACK, 5, y + 4))
        elif same(img, ACT.TAIL_RUN):
            out.insert(0, (BUTTON, 2, y + 3))
        elif same(img, ACT.TAIL_U_STIFF):
            out.append((BODY_BACK, 5, y + 7))
        else:
            out.append((img, x, y))
    return out


T_HEAD_F, T_HEAD_S, T_HEAD_U, T_SLEEP = T.HEAD_F, T.HEAD_S, T.HEAD_U, T.SLEEP_HEAD
T_TAIL_S, T_TAIL_S_FAR, T_TAIL_U = T.TAIL_S, T.TAIL_S_FAR, T.TAIL_U
TAILS_GONE = [T.TAIL_F, px.flip_h(T.TAIL_F), T.SLEEP_TAIL]
LOCAL_TAILS = ((7, 6), (7, 8), (9, 9), (11, 6))         # the tails drawn inside tibbie_poses


def frame(parts, fixes=(), w=24, h=24):
    if w != 24:                                          # a part being patched, not a picture
        return real_frame(parts, fixes, w, h)
    here = [p for p in parts if not (p[0].size in LOCAL_TAILS and POSING)]
    return real_frame(swap(here), fixes, w, h)


T.frame = frame
POSING = False


def build():
    global POSING
    f = {}
    f["down_idle"] = T.front()
    f["down_walk_0"] = T.front(legs=T.LEGS_F_L)
    f["down_walk_1"] = T.front(dy=-1)
    f["down_walk_2"] = T.front(legs=T.LEGS_F_R)
    f["down_walk_3"] = T.front(dy=-1)
    f["side_idle"] = T.side()
    f["side_walk_0"] = T.side(legs="a")
    f["side_walk_1"] = T.side(dy=-1, legs="pass1")
    f["side_walk_2"] = T.side(legs="b")
    f["side_walk_3"] = T.side(dy=-1, legs="pass2")
    f["up_idle"] = T.back()
    f["up_walk_0"] = T.back(legs=T.LEGS_U_L)
    f["up_walk_1"] = T.back(dy=-1)
    f["up_walk_2"] = T.back(legs=T.LEGS_U_R)
    f["up_walk_3"] = T.back(dy=-1)
    f["sit_down"] = T.sit()
    f["sleep_0"] = T.sleep()
    POSING = True
    f.update(POSES.frames(T))
    POSING = False
    lean, ACT.lean = ACT.lean, lambda img, n, dx: BUTTON_UP
    f.update(ACT.frames(T))
    ACT.lean = lean
    # a frenchie wags all over: with no plume to swing, the whole of him goes from side to side
    for k, dx in ((0, -1), (1, 1)):
        f["sit_down_wag_%d" % k] = real_frame([(T.SIT_BODY, 4, 12), (HEAD_F, 4 + dx, 0)])
    tongue = [(11, 13, "t"), (12, 13, "t")]
    f["sit_down_blep"] = real_frame([(T.SIT_BODY, 4, 12), (HEAD_F, 4, 0)], tongue)
    f["scared"] = real_frame([(px.grid("""
......XWWWWX.......
oAoooSSXWWXSSoooAo.
oBBoSSSXXXXSSSoBBo.
oBDoSSSooooSSSoDBo.
.oooooo....oooooo..
""", px.TIB), 3, 17), (HEAD_SCARED, 3, 8)])
    f["happy_0"] = real_frame([(T.LEGS_F_STAND, 5, 17), (T.BODY_F, 5, 14), (HEAD_F, 4, 1)], [(11, 14, "t"), (12, 14, "t")])
    f["bark_down"] = real_frame([(T.LEGS_F_STAND, 5, 17), (T.BODY_F, 5, 13), (HEAD_F, 4, 0)],
                                [(11, 11, "o"), (12, 11, "o"), (10, 12, "o"), (11, 12, "t"), (12, 12, "t"), (13, 12, "o")])
    f["bark_side"] = real_frame([(BUTTON, 1, 11), (T.BODY_S, 3, 11)] + [(T.LEG[k], x, 19) for k, x in (("fh", 8), ("ff", 12), ("nh", 3), ("nf", 14))] + [(BARK_S, 11, 0)])
    f["bark_up"] = real_frame([(T.LEGS_U_STAND, 5, 17), (T.BODY_U, 5, 13), (HEAD_U, 4, 0), (BODY_BACK, 5, 15)])
    for k in range(4):
        dx = (-1, 0, 1, 0)[k]
        low = (ACT.DANCE_LOW_R, ACT.DANCE_LOW, ACT.DANCE_LOW_L, ACT.DANCE_LOW)[k]
        f["dance_%d" % k] = real_frame([(low, 5, 16), (ACT.DANCE_UP_HIGH if k == 1 else ACT.DANCE_UP, 5 + dx, 10), (HEAD_LOW, 3 + dx, 1)],
                                       [(11 + dx, 10, "t"), (12 + dx, 10, "t")])
    return f


def save(f):
    lay = json.load(open(os.path.join(px.OUT_DIR, "tibbie.json")))
    want = [n for n in lay["frames"] if not n.startswith("pup_")]
    assert sorted(want) == sorted(f), set(want) ^ set(f)
    atlas = Image.new("RGBA", tuple(lay["meta"]["size"]))
    ok = {px.rgba(c) for c in PAL.values()}
    for n in want:
        r = lay["frames"][n]
        assert f[n].size == (r["w"], r["h"]), n
        assert all(c in ok for _, c in f[n].getcolors() if c[3]), n + ": a colour that is not a role"
        atlas.paste(f[n], (r["x"], r["y"]))
    atlas.save(os.path.join(px.OUT_DIR, "frenchie.png"))
    json.dump({"meta": {"sheet": "frenchie", "size": lay["meta"]["size"], "eyes": shades.small(f)}, "frames": {n: lay["frames"][n] for n in want}},
              open(os.path.join(px.OUT_DIR, "frenchie.json"), "w"), separators=(",", ":"), sort_keys=True)


if __name__ == "__main__":
    pics = build()
    save(pics)
    print("frenchie:", len(pics), "pictures")
