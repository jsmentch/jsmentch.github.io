#!/usr/bin/env python3
"""Favicon, link-preview image and the footer easter-egg strip for Little Lions.

Run after art_tibbie.py: python3 tools/tibbies/build_meta.py
"""
import os, sys
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from px import *  # noqa
from PIL import Image
import art_tibbie as T

OUT = os.path.join(os.path.dirname(os.path.dirname(HERE)), "assets", "tibbies")
tib = load_sheet("tibbie"); ui = load_sheet("ui"); chars = load_sheet("chars"); st = load_sheet("structures")

# François's green collar. The same rule as paintWorn() in assets/tibbies/js/data.js: the collar
# is the body fur that sits just under the outline of the head.
OUTL = rgba(TIB["o"])
HEAD = {rgba(TIB[k]) for k in "HIJEFMNneht"}
BODY = {rgba(TIB[k]) for k in "ABDWX"}
SHADE = {rgba(TIB[k]) for k in "BDX"}
COLLAR = (rgba("#4db257"), rgba("#2f7d3d"))
TAGC = rgba("#f8d860")


def francois(name):
    src = tib[name]
    w, h = src.size
    big = w >= 32
    g = lambda x, y: src.getpixel((x, y)) if 0 <= x < w and 0 <= y < h else (0, 0, 0, 0)
    hits, best = [], None
    for y in range(2, h):
        run = None
        for x in range(w + 1):
            up2 = g(x, y - 2)
            on = g(x, y) in BODY and g(x, y - 1) == OUTL and (up2 in HEAD or (up2 == OUTL and g(x, y - 3) in HEAD))
            if on:
                hits.append((x, y))
                run = [x, y, run[2] + 1] if run else [x, y, 1]
                if run[2] == 1:
                    start = x
                run[0] = start
            elif run:
                if not best or run[2] > best[2]:
                    best = run
                run = None
    out = recolor(src, T.FOX)
    if big and best:
        a, b, y = best[0], best[0] + best[2] - 1, best[1]
        while g(a - 1, y) in BODY:
            a -= 1
        while g(b + 1, y) in BODY:
            b += 1
        for x in range(a, b + 1):
            out.putpixel((x, y), COLLAR[0])
            if g(x, y + 1) in BODY:
                out.putpixel((x, y + 1), COLLAR[1])
    else:
        for x, y in hits:
            out.putpixel((x, y), COLLAR[1 if g(x, y) in SHADE else 0])
    if best and best[2] >= 6:
        tx, ty = best[0] + best[2] // 2 - 1, best[1] + (2 if big else 1)
        for x in (tx, tx + 1):
            for y in range(ty, ty + (2 if big else 1)):
                if g(x, y) in BODY:
                    out.putpixel((x, y), TAGC)
    return out


# favicon: the portrait on a warm tile
fav = blank(32, 32, "#f2c040")
import facekit  # the close-up faces have a sheet of their own now
_g = facekit.load("francois")["neutral"]
fav.alpha_composite(facekit.collar(facekit.render(_g, facekit.face_mapping(facekit.coats()["fox"], {"mask": 1, "bib": 1})), _g, "francois"), (0, 0))
fav.resize((64, 64), Image.NEAREST).save(os.path.join(OUT, "favicon.png"))

# easter-egg strip: sit, then four trot frames (24x24 each)
names = ["sit_down", "side_walk_0", "side_walk_1", "side_walk_2", "side_walk_3"]
strip = blank(24 * len(names), 24)
for i, n in enumerate(names):
    strip.alpha_composite(francois(n), (i * 24, 0))
strip.save(os.path.join(OUT, "egg.png"))

# link preview, 1200x630 (300x158 at 4x, cropped)
W, H = 300, 158
im = blank(W, H, "#6cb6e8")
bands = ["#6cb6e8", "#84c4ee", "#a0d2f2", "#bfe0f5", "#dcecf4", "#f6ecd8"]
horizon = 104
bh = horizon // len(bands) + 1
for i, c in enumerate(bands):
    rect(im, 0, i * bh, W, bh + 1, c)
im.alpha_composite(chars["sun"], (W - 44, 12))
for x in range(-20, W, 160):
    im.alpha_composite(chars["mountain_far"], (x, horizon - 64 + 12))
im.alpha_composite(chars["cloud_0"], (18, 14)); im.alpha_composite(chars["cloud_1"], (214, 40))
for x in range(-90, W, 160):
    im.alpha_composite(chars["mountain_near"], (x, horizon - 48 + 8))
rect(im, 0, horizon, W, H - horizon, "#5fb04a")
wy = horizon + 6
for x in range(0, W, 16):
    im.alpha_composite(st["wall_top"], (x, wy))
    im.alpha_composite(st["wall_face_top"], (x, wy + 16))
    for y in range(wy + 32, H, 16):
        im.alpha_composite(st["wall_face"], (x, y))
    im.alpha_composite(st["wall_crenel"], (x, wy + 12))
dogs = [T.FOX, T.BT, T.WH, None, T.WH, T.BT, None]   # François in the middle
for i, m in enumerate(dogs):
    off = 0 if i == 0 else ((i + 1) // 2) * 30 * (-1 if i % 2 else 1)
    d = tib["sit_down"] if m is None else francois("sit_down") if m is T.FOX else recolor(tib["sit_down"], m)
    im.alpha_composite(d, (W // 2 + off - 12, wy + 12 - 23))
logo = ui["logo"]
im.alpha_composite(logo, (W // 2 - logo.width // 2, 6))
if "logo_sub" in ui:
    im.alpha_composite(ui["logo_sub"], (W // 2 - ui["logo_sub"].width // 2, 6 + logo.height + 2))
big = im.resize((W * 4, H * 4), Image.NEAREST).crop((0, 0, 1200, 630))
big.convert("RGB").save(os.path.join(OUT, "share.png"))
print("wrote favicon.png, egg.png, share.png in", OUT)
