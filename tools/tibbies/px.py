"""Tiny pixel-art toolkit for the Tibbie game (Little Lions).

Art lives in code: each tools/tibbies/art_<sheet>.py draws sprites from text
grids (or procedurally with PIL) and writes

    assets/tibbies/img/<sheet>.png    packed atlas, transparent background
    assets/tibbies/img/<sheet>.json   {"meta": {...}, "frames": {name: {x,y,w,h,ax,ay}}}

plus a scaled preview PNG (for the artist's eyes only) outside the repo.

Usage in an art script:

    import os, sys
    sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
    from px import *

    sh = Sheet("nature")
    sh.add("bush_0", '''
    ................
    .....oooooo.....
    ''', {"o": C["outline"], "g": C["g2"]})
    sh.save()                       # atlas + json + preview
    print(sh.preview_path)          # look at this file, then iterate

Needs python3 with PIL only.
"""
import json
import os
import random

from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.dirname(os.path.dirname(HERE))
OUT_DIR = os.path.join(REPO, "assets", "tibbies", "img")
PREVIEW_DIR = os.environ.get(
    "TIBBIE_PREVIEW_DIR", os.path.join(os.path.dirname(os.path.abspath(__file__)), "_preview")
)

TILE = 16

# ---------------------------------------------------------------------------
# Master palette. Prefer these; add a colour locally only when a ramp is missing.
# Ramps run dark -> light.
# ---------------------------------------------------------------------------
C = {
    # outlines: never pure black
    "outline": "#2b1d2a",
    "outline_soft": "#4a3038",
    "shadow": "#1c1420",
    # meadow grass
    "g0": "#2f6b3a", "g1": "#3f8f45", "g2": "#5fb04a", "g3": "#8cc956", "g4": "#b8e06b",
    # pine / deep forest
    "p0": "#173a33", "p1": "#1f5142", "p2": "#2b6f4c", "p3": "#3f8f57",
    # dirt path
    "d0": "#6e452f", "d1": "#8f5f3d", "d2": "#b6824f", "d3": "#d3a368", "d4": "#e8c48d",
    # stone
    "s0": "#4a4756", "s1": "#6b6876", "s2": "#908c96", "s3": "#b6b2b8", "s4": "#d9d5d6", "s5": "#f0ecea",
    # sand
    "sa0": "#c9a868", "sa1": "#e0c486", "sa2": "#f0dca6", "sa3": "#faedc8",
    # snow / ice
    "sn0": "#8fa9cc", "sn1": "#b9cee6", "sn2": "#dde9f5", "sn3": "#ffffff",
    # water
    "w0": "#254f8f", "w1": "#3273b8", "w2": "#4b9bd8", "w3": "#7cc4ea", "w4": "#c4ecf7",
    # wood
    "wd0": "#4a2f26", "wd1": "#6b4430", "wd2": "#8f5e3a", "wd3": "#b5804c", "wd4": "#d9aa72",
    # monastery maroon / reds
    "r0": "#4f1a26", "r1": "#7a2530", "r2": "#a83238", "r3": "#d24f40", "r4": "#f08060",
    # gold / brass
    "y0": "#8f5a18", "y1": "#c48422", "y2": "#eab234", "y3": "#f8d860", "y4": "#fdf0a8",
    # plaster / whitewash
    "pl0": "#a8997f", "pl1": "#cfc2a6", "pl2": "#e8decb", "pl3": "#f8f2e4",
    # blues / purples (flags, cloth, dusk)
    "b0": "#27306b", "b1": "#3a55b0", "b2": "#5a86e0", "b3": "#9cc0f5",
    "v0": "#3d2a5c", "v1": "#6a4496", "v2": "#a070c8", "v3": "#d0a8e8",
    # pinks / blossoms
    "k0": "#a83a62", "k1": "#d85f88", "k2": "#f29ab0", "k3": "#fbd0d8",
    # oranges
    "o0": "#a8481c", "o1": "#d96c24", "o2": "#f29a3c", "o3": "#fac878",
    # skin
    "sk0": "#8a5238", "sk1": "#b87850", "sk2": "#dba074", "sk3": "#f0c8a0",
    # neutrals
    "black": "#1a1216", "white": "#ffffff", "cream": "#fff4dc",
    "grey0": "#3a3540", "grey1": "#5e5964", "grey2": "#8a8690", "grey3": "#b8b4ba",
}

# ---------------------------------------------------------------------------
# Tibbie role palette. The tibbie sheet MUST be drawn only with these keys
# (plus "." for transparent): the game recolours coats at runtime by swapping
# each role's exact RGB. Defaults are Francois: golden-red coat, darker red
# feathered ears, dark grey muzzle, white bib and paws, pale plumed tail.
# Every role has its own unique RGB on purpose. Do not change these values.
# ---------------------------------------------------------------------------
TIB = {
    "o": "#2b1d2a",  # outline
    "A": "#f2b868",  # body coat light
    "B": "#dc8f43",  # body coat mid
    "D": "#b0622a",  # body coat dark (shade)
    "V": "#dd8f43",  # belly light: one step off B, so a coat can paint the underside white
    "v": "#b1622a",  # belly shade: one step off D
    "H": "#f0b666",  # head coat light
    "I": "#da8d42",  # head coat mid
    "J": "#ae6029",  # head coat dark
    "E": "#a8542b",  # ear feathering mid
    "F": "#78371f",  # ear feathering dark
    "M": "#75605a",  # muzzle / mask light
    "N": "#3e3032",  # muzzle / mask dark
    "W": "#fff4dc",  # chest bib light
    "X": "#e6d0a8",  # chest bib shade
    "S": "#fff3db",  # socks (paws) light
    "s": "#e5cfa7",  # socks shade
    "T": "#f8dca4",  # tail plume light
    "U": "#e2b676",  # tail plume shade
    "e": "#1f1418",  # eye
    "h": "#fffdf8",  # eye highlight
    "n": "#1a1216",  # nose
    "t": "#f08a9a",  # tongue
    "c": "#3a2a3a",  # contact shadow under the dog (drawn semi-opaque in game)
}


def rgba(hexstr, a=255):
    h = hexstr.lstrip("#")
    if len(h) == 8:
        return (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16), int(h[6:8], 16))
    return (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16), a)


def grid(text, pal, w=None, h=None):
    """Text grid -> RGBA image. '.' and ' ' are transparent. Rows may be ragged
    (short rows are padded). `pal` maps one character to a hex string."""
    rows = [r.strip() for r in text.strip("\n").split("\n")]
    rows = [r for r in rows if r != ""]
    gw = max(len(r) for r in rows)
    gh = len(rows)
    w = w or gw
    h = h or gh
    if gw > w or gh > h:
        raise ValueError("grid is %dx%d but sprite is %dx%d" % (gw, gh, w, h))
    img = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    for y, row in enumerate(rows):
        for x, ch in enumerate(row):
            if ch in ". ":
                continue
            if ch not in pal:
                raise KeyError("char %r at (%d,%d) not in palette" % (ch, x, y))
            img.putpixel((x, y), rgba(pal[ch]))
    return img


def blank(w, h, color=None):
    return Image.new("RGBA", (w, h), rgba(color) if color else (0, 0, 0, 0))


def flip_h(img):
    return img.transpose(Image.FLIP_LEFT_RIGHT)


def shift(img, dx, dy):
    out = blank(*img.size)
    out.alpha_composite(img, (max(dx, 0), max(dy, 0)), (max(-dx, 0), max(-dy, 0)))
    return out


def compose(w, h, parts):
    """parts: list of (image, x, y) pasted in order with alpha."""
    out = blank(w, h)
    for im, x, y in parts:
        sx, sy = max(-x, 0), max(-y, 0)
        if sx >= im.width or sy >= im.height:
            continue
        out.alpha_composite(im, (max(x, 0), max(y, 0)), (sx, sy))
    return out


def put(img, x, y, color):
    if 0 <= x < img.width and 0 <= y < img.height:
        img.putpixel((x, y), rgba(color))


def rect(img, x0, y0, x1, y1, color):
    for y in range(y0, y1 + 1):
        for x in range(x0, x1 + 1):
            put(img, x, y, color)


def recolor(img, mapping):
    """Swap exact colours: {from_hex: to_hex}."""
    m = {rgba(k): rgba(v) for k, v in mapping.items()}
    out = img.copy()
    px = out.load()
    for y in range(out.height):
        for x in range(out.width):
            p = px[x, y]
            if p in m:
                px[x, y] = m[p]
    return out


def outline(img, color=None):
    """Add a 1px outline around opaque pixels (4-neighbour), inside the canvas."""
    color = rgba(color or C["outline"])
    src = img.load()
    out = img.copy()
    dst = out.load()
    for y in range(img.height):
        for x in range(img.width):
            if src[x, y][3] != 0:
                continue
            for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                nx, ny = x + dx, y + dy
                if 0 <= nx < img.width and 0 <= ny < img.height and src[nx, ny][3] != 0:
                    dst[x, y] = color
                    break
    return out


def noise_tile(colors, weights, seed=0, size=TILE, clumps=0):
    """A seamless speckled 16x16 ground tile. colors/weights: parallel lists,
    first colour is the base. `clumps` adds that many small 2-3px tufts of the
    last colour. Good starting point for grass, dirt, sand, snow; then touch up
    by hand with put()."""
    rnd = random.Random(seed)
    img = blank(size, size, colors[0])
    total = float(sum(weights))
    for y in range(size):
        for x in range(size):
            r = rnd.random() * total
            acc = 0.0
            for c, wgt in zip(colors, weights):
                acc += wgt
                if r <= acc:
                    put(img, x, y, c)
                    break
    for _ in range(clumps):
        x, y = rnd.randrange(size), rnd.randrange(size)
        for dx, dy in ((0, 0), (1, 0), (0, -1)):
            put(img, (x + dx) % size, (y + dy) % size, colors[-1])
    return img


def fringe_set(base, depth=4, edge=None, seed=0, prefix="grassf"):
    """Edge overlays that let terrain `base` creep over a neighbouring tile.

    Returns {name: image} for n, e, s, w (the neighbour in that direction is
    `base`, so its pixels come in from that side) and ne, nw, se, sw (only the
    diagonal neighbour is `base`: a small rounded corner blob). Wobbly inner
    edge, optional darker `edge` colour along the lip.
    """
    rnd = random.Random(seed)
    size = base.width
    out = {}

    def profile():
        # wobble that tiles: same value at both ends
        vals = []
        v = depth
        for i in range(size):
            if i % 2 == 0:
                v = max(2, min(depth + 1, v + rnd.choice((-1, 0, 0, 1))))
            vals.append(v)
        vals[0] = vals[-1] = depth
        vals[1] = vals[-2] = depth
        return vals

    def make_n():
        img = blank(size, size)
        prof = profile()
        for x in range(size):
            for y in range(prof[x]):
                img.putpixel((x, y), base.getpixel((x, y)))
            if edge:
                put(img, x, prof[x] - 1, edge)
        return img

    n = make_n()
    out["n"] = n
    out["s"] = make_n().transpose(Image.FLIP_TOP_BOTTOM)
    out["w"] = make_n().transpose(Image.ROTATE_90).transpose(Image.FLIP_TOP_BOTTOM)
    out["e"] = make_n().transpose(Image.ROTATE_270).transpose(Image.FLIP_TOP_BOTTOM)

    def corner():
        img = blank(size, size)
        r = depth
        for y in range(r + 1):
            for x in range(r + 1):
                d2 = x * x + y * y
                if d2 <= r * r:
                    img.putpixel((x, y), base.getpixel((x, y)))
                    if edge and d2 >= (r - 1) * (r - 1):
                        put(img, x, y, edge)
        return img

    nw = corner()
    out["nw"] = nw
    out["ne"] = nw.transpose(Image.FLIP_LEFT_RIGHT)
    out["sw"] = nw.transpose(Image.FLIP_TOP_BOTTOM)
    out["se"] = nw.transpose(Image.FLIP_LEFT_RIGHT).transpose(Image.FLIP_TOP_BOTTOM)
    return {"%s_%s" % (prefix, k): v for k, v in out.items()}


# ---------------------------------------------------------------------------
# Sheet: collect, pack, save, preview
# ---------------------------------------------------------------------------
class Sheet:
    def __init__(self, name, pad=1, max_width=512):
        self.name = name
        self.pad = pad
        self.max_width = max_width
        self.sprites = []  # (name, image, anchor)
        self.meta = {}
        self.preview_path = os.path.join(PREVIEW_DIR, name + ".png")

    def add(self, name, text, pal, w=None, h=None, anchor=None):
        return self.add_img(name, grid(text, pal, w, h), anchor)

    def add_img(self, name, img, anchor=None):
        for i, (n, _, _) in enumerate(self.sprites):
            if n == name:
                self.sprites[i] = (name, img.convert("RGBA"), anchor)
                return img
        self.sprites.append((name, img.convert("RGBA"), anchor))
        return img

    def add_set(self, images, anchor=None):
        for n, im in images.items():
            self.add_img(n, im, anchor)

    def get(self, name):
        for n, im, _ in self.sprites:
            if n == name:
                return im
        raise KeyError(name)

    def names(self):
        return [n for n, _, _ in self.sprites]

    def _pack(self):
        x = y = 0
        row_h = 0
        width = 0
        places = []
        for name, im, anchor in self.sprites:
            if x + im.width > self.max_width and x > 0:
                x = 0
                y += row_h + self.pad
                row_h = 0
            places.append((name, im, anchor, x, y))
            x += im.width + self.pad
            width = max(width, x)
            row_h = max(row_h, im.height)
        return places, max(1, width), max(1, y + row_h)

    def save(self, preview=True, scale=6, bg=None, cols=None):
        os.makedirs(OUT_DIR, exist_ok=True)
        places, w, h = self._pack()
        atlas = blank(w, h)
        frames = {}
        for name, im, anchor, x, y in places:
            atlas.paste(im, (x, y))
            ax, ay = anchor if anchor else (im.width // 2, im.height - 1)
            frames[name] = {"x": x, "y": y, "w": im.width, "h": im.height, "ax": ax, "ay": ay}
        atlas.save(os.path.join(OUT_DIR, self.name + ".png"))
        meta = {"sheet": self.name, "size": [w, h]}
        meta.update(self.meta)
        with open(os.path.join(OUT_DIR, self.name + ".json"), "w") as f:
            json.dump({"meta": meta, "frames": frames}, f, separators=(",", ":"), sort_keys=True)
        if preview:
            self.preview(scale=scale, bg=bg, cols=cols)
        return frames

    def preview(self, scale=6, bg=None, cols=None, names=None, path=None):
        """Contact sheet at `scale`x on a grass-green (or `bg`) ground so sprites
        are judged against something like the game. Returns the file path."""
        os.makedirs(PREVIEW_DIR, exist_ok=True)
        sprites = [(n, im) for n, im, _ in self.sprites if names is None or n in names]
        if not sprites:
            return None
        cell_w = max(im.width for _, im in sprites) + 4
        cell_h = max(im.height for _, im in sprites) + 4
        cols = cols or max(1, min(len(sprites), 1100 // (cell_w * scale)))
        rows = (len(sprites) + cols - 1) // cols
        sheet = blank(cols * cell_w, rows * cell_h, bg or "#5fb04a")
        # alternate cell shade so edges are visible
        alt = rgba(bg or "#58a646")
        for i in range(len(sprites)):
            cx, cy = (i % cols) * cell_w, (i // cols) * cell_h
            if (i % cols + i // cols) % 2 and bg is None:
                rect(sheet, cx, cy, cx + cell_w - 1, cy + cell_h - 1, "#58a646")
        for i, (n, im) in enumerate(sprites):
            cx, cy = (i % cols) * cell_w, (i // cols) * cell_h
            sheet.alpha_composite(im, (cx + (cell_w - im.width) // 2, cy + cell_h - 2 - im.height))
        sheet = sheet.resize((sheet.width * scale, sheet.height * scale), Image.NEAREST)
        path = path or self.preview_path
        sheet.convert("RGB").save(path)
        return path


def tiled_preview(tile, path, n=5, scale=6):
    """Repeat one tile n x n to check for seams and visible grid patterns."""
    out = blank(tile.width * n, tile.height * n)
    for j in range(n):
        for i in range(n):
            out.paste(tile, (i * tile.width, j * tile.height))
    out = out.resize((out.width * scale, out.height * scale), Image.NEAREST)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    out.convert("RGB").save(path)
    return path


def scene_preview(path, w_tiles, h_tiles, ground, parts, scale=4):
    """Mock a little scene. ground(x, y) -> tile image; parts: list of
    (image, px, py) where px,py is the sprite's bottom-centre in pixels.
    Sorted by py so nearer things overlap farther ones."""
    out = blank(w_tiles * TILE, h_tiles * TILE)
    for ty in range(h_tiles):
        for tx in range(w_tiles):
            out.paste(ground(tx, ty), (tx * TILE, ty * TILE))
    for im, px_, py_ in sorted(parts, key=lambda p: p[2]):
        x, y = int(px_ - im.width // 2), int(py_ - im.height + 1)
        sx, sy = max(-x, 0), max(-y, 0)
        if sx < im.width and sy < im.height:
            out.alpha_composite(im, (max(x, 0), max(y, 0)), (sx, sy))
    out = out.resize((out.width * scale, out.height * scale), Image.NEAREST)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    out.convert("RGB").save(path)
    return path


def load_sheet(name):
    """Read back a saved atlas: {frame_name: image}. Lets one art script borrow
    another sheet's sprites for a scene preview. Returns {} if it is not there."""
    png = os.path.join(OUT_DIR, name + ".png")
    js = os.path.join(OUT_DIR, name + ".json")
    if not (os.path.exists(png) and os.path.exists(js)):
        return {}
    atlas = Image.open(png).convert("RGBA")
    with open(js) as f:
        frames = json.load(f)["frames"]
    return {n: atlas.crop((r["x"], r["y"], r["x"] + r["w"], r["y"] + r["h"])) for n, r in frames.items()}
