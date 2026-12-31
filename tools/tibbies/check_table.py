#!/usr/bin/env python3
"""Who fits behind the ping pong bat. Reads the sheets, changes nothing.

The bat is 26 pixels wide on a phone (pingpong.js), 13 each side of whoever holds it. This lists every kind
seen from behind: how far it reaches to each side of its middle, and how tall it is (TALL in pingpong.js).
Run after drawing a new kind: python3 tools/tibbies/check_table.py
"""
import json, os, re
from PIL import Image
HERE = os.path.dirname(os.path.abspath(__file__))
A = os.path.join(os.path.dirname(os.path.dirname(HERE)), "assets", "tibbies")
SIDE = 13
tall = dict((k, int(v)) for k, v in re.findall(r"(\w+): (\d+)", re.search(r"var TALL = \{(.*?)\}", open(os.path.join(A, "js", "pingpong.js")).read()).group(1)))
kinds = {}
for sheet in ("tibbie", "frenchie", "friends", "cat"):
    frames = json.load(open(os.path.join(A, "img", sheet + ".json")))["frames"]
    im = Image.open(os.path.join(A, "img", sheet + ".png")).convert("RGBA")
    for key, f in frames.items():
        name = key.split("/")[-1]
        m = re.match(r"(up)_(?:idle|walk_\d)$", name) if sheet in ("tibbie", "frenchie") else re.match(r"(\w+?)_(?:walkup|table)_\d$", name)
        if not m:
            continue
        who = sheet if m.group(1) == "up" else m.group(1)
        if "walkup" in name and key.replace("walkup", "table") in frames:
            continue            # (they have a picture of their own for the table)
        x0, y0, x1, _ = im.crop((f["x"], f["y"], f["x"] + f["w"], f["y"] + f["h"])).getchannel("A").getbbox()
        k = kinds.setdefault(who, [0, 0, 0])
        k[0] = max(k[0], f["ax"] - x0); k[1] = max(k[1], x1 - f["ax"]); k[2] = max(k[2], f["ay"] - y0)
for who, (l, r, up) in sorted(kinds.items()):
    notes = []
    if max(l, r) > SIDE:
        notes.append("WIDER THAN THE BAT by %d" % (max(l, r) - SIDE))
    if abs(tall.get(who, 19) - up) > 1:
        notes.append("TALL says %d" % tall.get(who, 19))
    print("%-10s left %2d  right %2d  tall %2d  %s" % (who, l, r, up, ", ".join(notes)))
