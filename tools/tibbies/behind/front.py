"""The four cats walking toward you: the drawings only (art_cat.py puts them on the sheet). Two were drawn of each,
A (a round head, the tail held up) and B (a smaller head carried low, the tail swinging); TOWARD in __init__.py says which."""
from PIL import Image
from .cats import W, H, LINE, over, rgb

# W coat, w shade, g stripe, G dark stripe, E ear, i inside it, e eye, k pupil, p nose, m muzzle, u mouth corner,
# c chest, L foreleg, t toes; N, n, O, R, T, S are dabs
CAL = dict(W="#f8f5ee", w="#dcd5cc", g="#a3a8b2", G="#737986", E="#737986", i="#a3a8b2", e="#e0a233", k="#1f1418",
           p="#e9a0aa", m="#f8f5ee", u="#dcd5cc", c="#f8f5ee", L="#f8f5ee", t="#f8f5ee")
KIK = dict(W="#443840", w="#33282f", g="#443840", G="#443840", E="#443840", i="#7a5a60", e="#c9dc8e", k="#1f1418",
           p="#1a1216", m="#443840", u="#33282f", c="#f5e4be", L="#443840", t="#443840",
           O="#e0872f", R="#a85a22", T="#e8b877", S="#5e4f59")
LEO = dict(W="#8e7c68", w="#6e5e4e", g="#554538", G="#342926", E="#8e7c68", i="#dba79c", e="#b2d25c", k="#1f1418",
           p="#e08f8a", m="#f8f5ee", u="#d3c9bc", c="#a89783", L="#8e7c68", t="#f8f5ee", N="#c4854a")
SPR = dict(LEO, W="#b59870", w="#917754", g="#74593d", G="#49352a", E="#b59870", c="#d3bd95", L="#b59870", N="#e09f58")
CATS = dict(calpurnia=CAL, kiko=KIK, leo=LEO, sprinkles=SPR)

# (left column, top row, rows)
EARS = {
    ("A", "up"): (6, 3, ".E.........E.|EiE.WWWWW.EiE|EiiWGWGWGWiiE|WWWWgWgWgWWWW"),
    ("A", "fold"): (6, 4, ".Gg.WWWWW.gG.|gggWGWGWGWggg|WgWWgWgWgWWgW"),
    ("B", "up"): (7, 5, ".E.......E.|EiE.WWW.EiE|EiiGWGWGiiE|WWWgWgWgWWW"),
    ("B", "fold"): (7, 6, ".Gg.WWW.gG.|gggGWGWGggg|WgWgWgWgWgW"),
}
FACE = {"A": (6, 7, "WWekWWWWWkeWW|WWekWWWWWkeWW|WWWWWmpmWWWWW|.WWWWumuWWWW.|..wWWmmmWWw.."),
        "B": (7, 9, "WekWWWWWkeW|WekWWWWWkeW|WWWWmpmWWWW|.WWWumuWWW.|..wWmmmWw..")}
BODY = {"A": (8, 11, "WWWcccWWW|gWWcccWWg|WWWcccWWW|gWWcccWWg|wWWwcwWWw"),
        "B": (8, 12, "WWWcccWWW|gWWcccWWg|WWWcccWWW|wWWwcwWWw")}
LEGS = [(8, 16, ".LLw.wLL.|.LL...tt.|.tt......"), (8, 16, ".LLw.wLL.|.tt...LL.|......tt.")]
TAIL = {"A": [(17, 2, "...GG|...GG|...gg|...WW|...WW|...gg|...WW|...WW|..ggg|.WWW.|WWW..|WW...")] * 2,
        "B": [(16, 9, "....GG|.....G|....GG|...ggG|WWWgg.|WWW..."), (16, 12, "WWW...|WWWgg.|..ggWG|....GG|.....G")]}
# dabs, by option: (x, y, colour) on the head, and on the body
KIKO = {"A": ([(12, 4, "O"), (12, 5, "O"), (11, 6, "O"), (12, 6, "T"), (11, 7, "O"), (11, 8, "O"), (10, 9, "R"), (9, 4, "S"), (10, 4, "S"),
               (16, 6, "O"), (6, 9, "O"), (7, 10, "T"), (17, 9, "O"), (17, 8, "R")],
              [(9, 14, "O"), (8, 15, "R"), (15, 13, "O"), (16, 14, "T"), (15, 16, "R")],
              [(20, 5, "O"), (21, 5, "O"), (20, 9, "R")]),
        "B": ([(12, 6, "O"), (12, 7, "O"), (11, 8, "O"), (12, 8, "T"), (11, 9, "O"), (11, 10, "O"), (10, 11, "R"), (11, 6, "S"),
               (16, 8, "O"), (7, 11, "O"), (8, 12, "T"), (17, 11, "O")],
              [(8, 14, "O"), (9, 15, "R"), (16, 14, "O"), (15, 15, "T"), (15, 16, "R")],
              [(20, 12, "O"), (20, 13, "O"), (19, 13, "R"), (18, 13, "O")])}
TABBY = {"A": ([(6, 8, "G"), (18, 8, "G"), (7, 9, "g"), (17, 9, "g"), (12, 7, "N"), (12, 8, "N"), (10, 10, "N"), (14, 10, "N")],
               [(9, 16, "g"), (15, 16, "g")], []),
         "B": ([(7, 11, "G"), (17, 11, "G"), (12, 9, "N"), (12, 10, "N"), (10, 12, "N"), (14, 12, "N")],
               [(9, 16, "g"), (15, 16, "g")], [])}


def put(pal, dabs, *layers):
    im = Image.new("RGBA", (W, H))
    for x0, y0, text in layers:
        for y, row in enumerate(text.split("|")):
            for x, c in enumerate(row):
                if c != ".":
                    im.putpixel((x0 + x, y0 + y), rgb(pal[c]))
    for x, y, c in dabs:
        if im.getpixel((x, y))[3]:
            im.putpixel((x, y), rgb(pal[c]))
    return im


def front(cat, opt, f):
    pal = CATS[cat]
    head, body, tail = KIKO[opt] if cat == "kiko" else TABBY[opt] if cat in ("leo", "sprinkles") else ([], [], [])
    im = Image.new("RGBA", (W, H))
    over(im, put(pal, tail, TAIL[opt][f]))
    over(im, put(pal, body, BODY[opt], LEGS[f]))
    under = im.copy()
    over(im, put(pal, head, EARS[opt, "fold" if cat == "calpurnia" else "up"], FACE[opt]))
    # under the chin a soft shade, not a dark line: that would read as a collar
    y = 12 if opt == "A" else 14
    for x in range(9, 16):
        if under.getpixel((x, y))[3] and im.getpixel((x, y)) == rgb(LINE):
            im.putpixel((x, y), rgb(pal["w"]))
    return im
