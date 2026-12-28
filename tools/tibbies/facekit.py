#!/usr/bin/env python3
"""Tools for the close-up faces (32x32 portraits) of the tibbies.

A face is 32 strings of 32 role letters ('.' = nothing). The game recolours the
roles for each coat (data.js D.faceMapping, mirrored here by face_mapping), so a
face must use role letters only.

    python3 tools/tibbies/facekit.py show <style>     contact sheet of one style's moods
    python3 tools/tibbies/facekit.py dump <style> [mood]
"""
import importlib, json, os, re, sys
from PIL import Image, ImageDraw, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.dirname(os.path.dirname(HERE))
sys.path.insert(0, HERE)
from faces_base import G as _G

# role -> colour on the sheet. The ones the small sprites also have match px.TIB.
FR = {
    "o": "#2b1d2a",                                                    # outline
    "A": "#f2b868", "B": "#dc8f43", "D": "#b0622a",                    # body fur: light, mid, dark
    "l": "#f7cc8e", "L": "#fbdfb4",                                    # body fur: pale, palest
    "H": "#f0b666", "I": "#da8d42", "J": "#ae6029",                    # head fur: light, mid, dark
    "p": "#f5ca8c", "P": "#f9ddb2", "K": "#8a4a22",                    # head fur: pale, palest, deepest
    "R": "#eeb464", "r": "#d88b40", "E": "#a8542b", "F": "#78371f",    # ear fur: light, mid, dark, deepest
    "Q": "#f3c88a", "q": "#f7dbb0",                                    # ear fur: pale, palest
    "M": "#75605a", "N": "#3e3032", "f": "#b9aaa2",                    # muzzle: light, dark, frost (grey hairs)
    "u": "#fff5dd", "y": "#e7d1a9",                                    # chin and lips: light, shade
    "W": "#fff4dc", "X": "#e6d0a8",                                    # chest: light, shade
    "n": "#1a1216", "e": "#1f1418", "h": "#fffdf8", "b": "#6b3a22",    # nose/black, eye, eye glint, brown of the eye
    "j": "#3a2b2f",                                                    # lip line, nostril shade (soft black)
    "i": "#e2a196", "k": "#c17f78",                                    # inside of a frenchie's ear, and its shade (no coat repaints them)
    "t": "#f08a9a", "T": "#c85a70",                                    # tongue, tongue shade / inside of the mouth
}
assert len(set(FR.values())) == len(FR)
HEAD, EARS, BODY = "HIJpPK", "RrEFQq", "ABDlLWX"
STYLES = ["francois", "silky", "grand", "fluffy", "ruff", "sunny", "chibi", "frenchie"]
MOODS = ["neutral", "happy", "blep", "tilt", "sleepy", "worried", "proud", "bark", "elder"]
NO_ELDER = ("francois", "chibi", "frenchie")
# where a collar goes: row, first x, last x, rows deep. The body from this row down is the same in every mood.
# A fifth number: the band then climbs that many steps at each end (two pixels along, one up), following the
# jaw round the neck, and the last step is in shade only, so it sinks into the ruff instead of stopping dead.
COLLAR = {"francois": (23, 12, 19, 2, 3), "silky": (24, 8, 23, 2), "grand": (24, 6, 25, 2), "fluffy": (24, 8, 23, 2),
          "ruff": (23, 10, 21, 2), "sunny": (24, 10, 21, 2), "chibi": (26, 9, 22, 1), "frenchie": (26, 9, 22, 1)}


def rows(text):
    r = [x for x in text.strip("\n").split("\n")]
    assert len(r) == 32 and all(len(x) == 32 for x in r), [len(x) for x in r]
    return r


def base(name):
    """An approved face: francois_neutral (tongue tip), francois_calm (mouth closed), francois_flat (calm, both ears
    level), silky, silky_happy, grand, fluffy, ruff, sunny, sunny_happy, chibi."""
    return rows(_G[name])


def patch(g, x, y, art):
    """Lay `art` (lines of role letters; a space leaves the pixel alone, '.' clears it) on a copy of g at x,y."""
    g = [list(r) for r in g]
    for j, line in enumerate(art.strip("\n").split("\n")):
        for i, ch in enumerate(line):
            if ch != " " and 0 <= x + i < 32 and 0 <= y + j < 32:
                g[y + j][x + i] = ch
    return ["".join(r) for r in g]


def dots(g, pts):
    """pts: [(x, y, letter)]."""
    g = [list(r) for r in g]
    for x, y, c in pts:
        g[y][x] = c
    return ["".join(r) for r in g]


def shift_rows(g, dx_of_row, y0=0, y1=31):
    """Slide whole rows sideways: dx_of_row(y) -> pixels right (left if negative). For a head tilt. Check the outline after."""
    out = []
    for y, r in enumerate(g):
        d = dx_of_row(y) if y0 <= y <= y1 else 0
        out.append(("." * d + r)[:32] if d >= 0 else (r[-d:] + "." * (-d)))
    return out


def reoutline(g):
    """Make every pixel on the silhouette's edge an outline pixel is NOT done here: this only reports gaps.
    Returns [(x, y)] of fur pixels that touch nothing/edge sideways or above (the bottom row may be open)."""
    bad = []
    for y in range(32):
        for x in range(32):
            c = g[y][x]
            if c in ".o":
                continue
            for a, b in ((1, 0), (-1, 0), (0, -1)):
                u, v = x + a, y + b
                if not (0 <= u < 32 and 0 <= v < 32) or g[v][u] == ".":
                    bad.append((x, y))
                    break
    return bad


def check(style, moods):
    """Raises AssertionError with what is wrong. moods: {mood: [32 strings]}."""
    want = [m for m in MOODS if not (m == "elder" and style in NO_ELDER)]
    assert sorted(moods) == sorted(want), "moods must be exactly %s" % want
    b = moods["neutral"] if style == "frenchie" else base("francois_neutral" if style == "francois" else style)
    assert moods["neutral"] in (b, finish(b)), "neutral must be the approved face, unchanged"
    cy = COLLAR[style][0]
    for m, g in moods.items():
        assert len(g) == 32 and all(len(r) == 32 for r in g), m + ": not 32x32"
        odd = set("".join(g)) - set(FR) - {"."}
        assert not odd, "%s: letters that are not roles: %s" % (m, odd)
        gaps = reoutline(g)
        assert not gaps, "%s: fur with no outline beside it at %s" % (m, gaps[:8])
        assert g[cy:] in (b[cy:], finish(b)[cy:]), "%s: the body from row %d down must stay as in the approved face" % (m, cy)
        assert any(c in HEAD for c in "".join(g[:8])), m + ": no head fur near the top (hats need it)"
    return True


# ------------------------------------------------------------------ colours
def _hx(h):
    return tuple(int(h[i:i + 2], 16) for i in (1, 3, 5))


def mix(a, b, t):
    a, b = _hx(a), _hx(b)
    return "#%02x%02x%02x" % tuple(int(a[i] + (b[i] - a[i]) * t + 0.5) for i in range(3))


def coats():
    js = open(os.path.join(REPO, "assets/tibbies/js/data.js"), encoding="utf-8").read()
    out = {}
    for m in re.finditer(r'^\s+(\w+):\s+\{ name: "([^"]+)",(.*)\},?$', js[js.index("D.coats = {"):js.index("D.coatIds")], re.M):
        d = {"name": m.group(2)}
        for k, v in re.findall(r'(\w+): (\[[^\]]+\]|"#\w+"|[\d.]+)', m.group(3)):
            d[k] = json.loads(v)
        out[m.group(1)] = d
    return out


def face_mapping(coat, mk=None):
    """role letter -> colour for a coat (a dict from coats()) and markings. The same sums as D.faceMapping in data.js."""
    c, mk = coat, mk or {}
    head = c.get("fhead") or c.get("head", c["body"])
    pt = c.get("paleT", [0.32, 0.58])
    pale = lambda col: [mix(col, "#ffffff", pt[0]), mix(col, "#ffffff", pt[1])]
    hp = c.get("pale") or pale(head[0])
    bp = (None if "head" in c else c.get("pale")) or pale(c["body"][0])
    K = c.get("deep") or mix(head[2], "#1a1216", 0.22)
    et = c.get("earTint", 0.45)
    e0, e1 = c["ears"]
    m = dict(FR)
    m.update(A=c["body"][0], B=c["body"][1], D=c["body"][2], l=bp[0], L=bp[1],
             H=head[0], I=head[1], J=head[2], p=hp[0], P=hp[1], K=K,
             q=mix(hp[1], e0, et * 0.6), Q=mix(hp[0], e0, et * 0.6), R=mix(head[0], e0, et), r=mix(head[1], e0, et),
             E=mix(head[2], e1, et), F=mix(K, e1, et))
    mz = (c.get("fmask") or c["mask"]) if mk.get("mask") else c["plain"]
    m["M"], m["N"] = mz
    m["f"] = (c.get("frost") if mk.get("mask") else None) or mix(mz[0], "#ffffff", 0.45)
    m["u"], m["y"] = c["white"] if mk.get("bib") else [m["f"], mz[0]] if mk.get("mask") else [hp[1], hp[0]]
    m["W"], m["X"] = c["white"] if mk.get("bib") else c["body"][:2]
    if "nose" in c:
        m["n"] = c["nose"]
    return m


def render(g, pal=None):
    pal = pal or FR
    im = Image.new("RGBA", (32, 32))
    for y, r in enumerate(g):
        for x, ch in enumerate(r):
            if ch != ".":
                im.putpixel((x, y), _hx(pal[ch]) + (255,))
    return im


COLLARS = {"green": ["#4db257", "#2f7d3d"], "red": ["#d24f40", "#9a3028"], "blue": ["#4a8fd0", "#2f5f9a"]}


def collar(im, g, style, colour="green"):
    """Paint a collar and its tag the way the game does."""
    y, x0, x1, deep = COLLAR[style][:4]
    rise = COLLAR[style][4] if len(COLLAR[style]) > 4 else 0
    col = COLLARS[colour]
    for x in range(x0, x1 + 1):
        for k in range(deep):
            if g[y + k][x] in BODY:
                im.putpixel((x, y + k), _hx(col[min(k, 1)] if deep > 1 else col[0]) + (255,))
    for s in range(1, rise + 1):
        for i in (0, 1):
            for x in (x0 - 2 * s + i, x1 + 2 * s - i):
                for k in range(deep):
                    last = s == rise
                    if g[y - s + k][x] not in ".o" and not (last and k == 0):
                        im.putpixel((x, y - s + k), _hx(col[1] if last or k else col[0]) + (255,))
    tx = (x0 + x1) // 2
    for x in (tx, tx + 1):
        for yy in (y + deep, y + deep + 1):
            if g[yy][x] in BODY:
                im.putpixel((x, yy), _hx("#f8d860") + (255,))
    return im


def eyefix(g):
    """A light pixel inside an eye is a glint (h, always white), whatever it was drawn with: chin white and
    frost change with the coat, and a glint must not."""
    out = [list(r) for r in g]
    for y in range(1, 31):
        for x in range(1, 31):
            if g[y][x] in "ufy":
                near = [g[y + b][x + a] for a, b in ((1, 0), (-1, 0), (0, 1), (0, -1))]
                if all(c in "nebhufy" for c in near) and sum(c in "neb" for c in near) >= 2:
                    out[y][x] = "h"
    return ["".join(r) for r in out]


def fill_holes(g):
    """A gap that the fur closes in (between an ear and the shoulder) is deep shadow, not a hole to the background."""
    seen, todo = set(), [(x, y) for x in range(32) for y in (0, 31)] + [(x, y) for y in range(32) for x in (0, 31)]
    while todo:
        x, y = todo.pop()
        if (x, y) in seen or not (0 <= x < 32 and 0 <= y < 32) or g[y][x] != ".":
            continue
        seen.add((x, y))
        todo += [(x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)]
    return ["".join("F" if c == "." and (x, y) not in seen else c for x, c in enumerate(r)) for y, r in enumerate(g)]


def finish(g):
    return fill_holes(eyefix(g))


def load(style):
    mod = importlib.import_module("face_" + style)
    importlib.reload(mod)
    return {m: finish(g) for m, g in mod.MOODS.items()}


SHOW = [("fox", dict(mask=1, bib=1, socks=1, belly=1)), ("cream", dict(bib=1)), ("black", dict(bib=1)), ("sable", dict(mask=1)), ("parti", {})]


def show(style, moods=None, path=None, scale=5):
    """Contact sheet: every mood of a style (columns) in five coats (rows). Returns the path."""
    moods = moods or load(style)
    C = coats()
    names = [m for m in MOODS if m in moods]
    cell = 32 * scale + 12
    im = Image.new("RGB", (len(names) * cell + 70, len(SHOW) * cell + 24), "#8ccc6c")
    d = ImageDraw.Draw(im)
    try:
        font = ImageFont.truetype("/System/Library/Fonts/Helvetica.ttc", 13)
    except Exception:
        font = None
    for i, n in enumerate(names):
        d.text((70 + i * cell + 4, 4), n, fill="#2b1d2a", font=font)
    for j, (cid, mk) in enumerate(SHOW):
        d.text((4, 24 + j * cell + 60), cid, fill="#2b1d2a", font=font)
        pal = face_mapping(C[cid], mk)
        for i, n in enumerate(names):
            f = render(moods[n], pal)
            if j == 0:
                collar(f, moods[n], style)
            f = f.resize((32 * scale, 32 * scale), Image.NEAREST)
            im.paste(f, (70 + i * cell + 6, 24 + j * cell + 6), f)
    path = path or os.path.join(HERE, "_preview", "face_%s.png" % style)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    im.save(path)
    return path


def dump(g):
    print("   " + "".join(str(x % 10) for x in range(32)))
    for y, r in enumerate(g):
        print("%2d %s" % (y, r))


if __name__ == "__main__":
    cmd, style = sys.argv[1], sys.argv[2]
    if cmd == "show":
        m = load(style)
        check(style, m)
        print("check ok;", show(style, m))
    elif cmd == "dump":
        m = load(style)
        for k in ([sys.argv[3]] if len(sys.argv) > 3 else m):
            print(k)
            dump(m[k])
