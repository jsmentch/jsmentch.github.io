#!/usr/bin/env python3
"""Where the eyes are in each picture, so that the game can put sunglasses on them (data.js: SPECS, paintShades).

The art tools write it into a sheet's meta as "eyes": picture -> the top left corner of each eye.
    [x, y]              seen from the side (always looking right)
    [x, y, x, y]        seen from in front
    [x, y, x, y, 7]     the same, for eyes much wider than the others' (a frenchie's close-up)
A picture that is not in it gets no glasses: from behind, asleep, and the pups.

    python3 tools/tibbies/shades.py     writes only this into tibbie.json, frenchie.json and faces.json, and
                                        checks every picture. The pictures themselves are not touched.
"""
import json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from PIL import Image
import px

EYE = {px.rgba("#1f1418"), px.rgba("#fffdf8")}   # an eye of a small sprite: 2 wide, 3 tall, in these two colours and no others
OFF = ("pup_", "sleep_")

# The close-ups. kind of face -> the corners of the eyes when it looks straight ahead
FACES = {"silky": (8, 10, 20, 10), "sunny": (7, 9, 20, 9), "fluffy": (8, 11, 20, 11), "grand": (8, 10, 20, 10),
         "ruff": (8, 9, 20, 9), "francois": (9, 10, 19, 10), "frenchie": (4, 14, 21, 14, 7)}
# and how far each eye is from there in the moods that move the head: (left x, y, right x, y)
MOVED = {
    "silky": {"tilt": (1, 0, 1, 1), "proud": (0, -1, 0, -1)},
    "sunny": {"tilt": (1, -1, 1, 0)},
    "grand": {"tilt": (1, -1, 1, 1), "proud": (0, -1, 0, -1)},
    "ruff": {"tilt": (0, -1, 0, 1), "worried": (0, -1, 0, -1)},
    "francois": {"tilt": (-1, 0, -1, 0)},
    "frenchie": {"tilt": (1, -1, 1, 1)},
}


def small(pics):
    """pics: {name: image} of a sheet laid out as the tibbies' is."""
    out = {}
    for name, im in sorted(pics.items()):
        if name.startswith(OFF):
            continue
        p, found = im.load(), []
        for y in range(im.height - 2):
            for x in range(im.width - 1):
                if all(p[x + i, y + j] in EYE for i in range(2) for j in range(3)):
                    found.append((x, y))
        assert len(found) <= 2, (name, found)
        back = "up" in name.split("_")
        assert bool(found) != back, (name, found)
        assert len(found) == (0 if back else 1 if "side" in name or name.startswith("dig") else 2), (name, found)
        if found:
            out[name] = [v for e in sorted(found) for v in e]
    return out


def faces(names):
    out = {}
    for n in sorted(names):
        style, mood = n.split("_")
        if style in FACES:
            at, by = FACES[style], MOVED.get(style, {}).get(mood, (0, 0, 0, 0))
            out[n] = [a + b for a, b in zip(at, by)] + list(at[4:])
    return out


def main():
    for sheet in ("tibbie", "frenchie", "faces"):
        path = os.path.join(px.OUT_DIR, sheet + ".json")
        d = json.load(open(path))
        im = Image.open(os.path.join(px.OUT_DIR, sheet + ".png")).convert("RGBA")
        pics = {n: im.crop((f["x"], f["y"], f["x"] + f["w"], f["y"] + f["h"])) for n, f in d["frames"].items()}
        d["meta"]["eyes"] = faces(pics) if sheet == "faces" else small(pics)
        with open(path, "w") as f:
            json.dump(d, f, separators=(",", ":"), sort_keys=True)
        print("%s: eyes in %d of %d pictures" % (sheet, len(d["meta"]["eyes"]), len(pics)))


if __name__ == "__main__":
    main()
