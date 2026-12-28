"""Fluff, Hana and Mochi seen from behind, walking away: the drawings only (art_friends.py and art_cat.py put them on the sheets).
Two were drawn of each, A and B; which one is used is in PICK (__init__.py)."""
from PIL import Image
OUT = "#2b1d2a"


def rgba(h):
    return (int(h[1:3], 16), int(h[3:5], 16), int(h[5:7], 16), 255)


def G(text, pal, w):
    rows = [r.strip() for r in text.strip().split("\n")]
    im = Image.new("RGBA", (w, len(rows)), (0, 0, 0, 0))
    for y, r in enumerate(rows):
        assert len(r) == w, "row %d is %d wide, not %d: %s" % (y, len(r), w, r)
        for x, ch in enumerate(r):
            if ch != ".":
                im.putpixel((x, y), rgba(pal[ch]))
    return im


def half(text):
    return "\n".join(r.strip() + r.strip()[::-1] for r in text.strip().split("\n"))


def outline(im):
    out = im.copy()
    for y in range(im.height):
        for x in range(im.width):
            if im.getpixel((x, y))[3] == 0 and any(
                    0 <= x + a < im.width and 0 <= y + b < im.height and im.getpixel((x + a, y + b))[3]
                    for a, b in ((1, 0), (-1, 0), (0, 1), (0, -1))):
                out.putpixel((x, y), rgba(OUT))
    return out


def stack(w, h, *layers):
    """Each layer is a list of (part, x, y), outlined as one shape and laid over the layers before it."""
    out = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    for parts in layers:
        l = Image.new("RGBA", (w, h), (0, 0, 0, 0))
        for im, x, y in parts:
            l.alpha_composite(im, (x, y))
        out.alpha_composite(outline(l))
    return out


# ------------------------------------------------------------------ Fluff
FLUFF = {"W": "#fffbf2", "C": "#f1e3c8", "c": "#d6c2a2", "s": "#ad9880",
         "E": "#f5e1bd", "F": "#e3c492", "G": "#c09a6a", "o": OUT}
F_HEAD = G(half("""
    ......WWWWWW
    ....WWWWWWWW
    ...EWWWWWWWW
    ...EECWWWWWW
    ...EFCWWWWWW
    ...EFCCWWWWW
    ...FGCCWWWWW
    ...FGoCCCCCC
    ....GoCCCCCC
"""), FLUFF, 24)
F_BODY = G("""
    .....CWWWWWWWWWWWCc.....
    ....CWWWWWWWWWWWWWCc....
    ....CWWWWWWWWWWWWCCc....
    ....cCWWCWWWWWWCWCcs....
    .....cCWWCccccCWCcs.....
""", FLUFF, 24)
F_LEGS = (G("""
    ......WWWWCo.oCCc.......
    ......WWWWC...sss.......
""", FLUFF, 24), G("""
    .......CCco.oWWWWC......
    .......sss...WWWWC......
""", FLUFF, 24))
# Fluff A: the plume fanned open over the back like a shell, narrow at its root on the rump
F_FAN = G("""
    ....WWWW....
    ..WWWWWWWW..
    .WWWWWWWWWW.
    WWcWWcWWWcWC
    WWcWWcWWcWWC
    cWWcWcWWcWcC
    .CWcWWcWWcC.
    ..CWcWcWcC..
    ...CWccWC...
""", FLUFF, 12)
# Fluff B: the plume laid over to the left (the side it shows on in the front walk), its long fringe falling over the hip
F_LAID = G("""
    ..WWWW....
    .WWWWWWW..
    WWWcWWWWW.
    WWWWcWWWWC
    WcWWWcWcWC
    WWcWWWcWcC
    .WWcWWcWCc
    ..CWccWCc.
    ....CCcc..
""", FLUFF, 10)
# ... the head from further above: more crown, a soft shade at the nape, both ears clear
F_FAR = G(half("""
    ......WWWWWW
    ....WWWWWWWW
    ...EWWWWWWWW
    ...EECWWWWWW
    ...EFCWWWWWW
    ...EFCWWWWWW
    ...FGCCWWWWW
    ...FGoCCCCCC
    ....G.......
"""), FLUFF, 24)
F_BACK = G("""
    ....CWWWWWWWWWWWWWCc....
    ....CWWWWWWWWWWWWWCc....
""", FLUFF, 24)


def fluff(o, f):
    body = [(F_BODY, 1, 10), (F_LEGS[f], 1, 15)]
    if o == "A":
        out = stack(26, 18, body + [(F_HEAD, 1, 3 + f)], [(F_FAN, 7, 1 + f)])
        for x, k in ((11, "C"), (12, "c"), (13, "c"), (14, "c")):       # the root: the plume grows out of the rump
            out.putpixel((x, 10 + f), rgba(FLUFF[k]))
        return out
    return stack(26, 18, body + [(F_BACK, 1, 8)], [(F_FAR, 1, 1 + f)], [(F_LAID, 6 + f, 6)])


# ------------------------------------------------------------------ Hana
HANA = {"W": "#fbf7f0", "S": "#dfd7da", "s": "#b9afb8", "B": "#3d3345", "K": "#251d29", "b": "#6a5c73",
        "P": "#fbf7f0", "p": "#dcd3d7", "o": OUT}
H_HEAD = G(half("""
    .........BBW
    .......BBBBW
    .....BBBBBBW
    ....BBKBBBBW
    ....BKKBBBBB
    ....BKKBBBBB
    ....BKKoBBBB
    ....KKKoKKKK
    .....KKoWWWW
"""), HANA, 24)
# Hana B: a shallower head carried further off: the cap ends in a round nape, the ears hang below it on each side of her white back
H_FAR = G(half("""
    .........BBW
    ......BBBBBW
    ....BBBBBBBW
    ....BKKBBBBB
    ...BBKKBBBBB
    ...BKKKoKBBB
    ...BKKKo.KKK
    ...KKKK.....
    ....KK......
"""), HANA, 24)
H_BACK = G("""
    .......WWWWWWWWWW.......
    ......WWWWWWWWWWWS......
    ......WWWWWWWWWWWS......
    ......BBBWWWWWWWSS......
    ......BBBBWWWWWWSS......
    ......WKKWSSSSWWSS......
""", HANA, 24)
H_BODY = G("""
    .......WWWWWWWWWW.......
    ......WWWWWWWWWWWS......
    ......BBBWWWWWWWWS......
    ......BBBBWWWWWWSS......
    ......WKKWSSSSWWSS......
""", HANA, 24)
H_LEGS = (G("""
    ......WWWSossoWWS.......
    ......WWWo.....SS.......
    ......WWW...............
""", HANA, 24), G("""
    .......WWSossoWWWS......
    .......SS.....oWWS......
    ...............WWS......
""", HANA, 24))
H_PLUME = G("""
    ...PPPP...
    .PPPPPPPP.
    PPPPPPPPPP
    PPpPPPPpPP
    pPpPPpPpPp
    .PPpPpPPp.
    ..PpPpPp..
    ...Pppp...
""", HANA, 10)
H_SWEEP = G("""
    ...PPP.
    ..PPPPP
    .PPPpPP
    PPPpPPP
    PPpPPp.
    pPPpp..
    .pp....
""", HANA, 7)


def hana(o, f):
    body = [(H_BODY, 0, 9), (H_LEGS[f], 0, 14)]
    if o == "A":
        out = stack(24, 18, body, [(H_HEAD, 0, 1 + f)], [(H_PLUME, 7, 4 + f)])
        for x in range(10, 14):                                          # the root: the plume grows out of her back
            out.putpixel((x, 12 + f), rgba(HANA["p"]))
        return out
    return stack(24, 18, [(H_BACK, 0, 8), (H_LEGS[f], 0, 14)], [(H_FAR, 0, 1 + f)], [(H_SWEEP, 15 + f, 7)])


# ------------------------------------------------------------------ Mochi
MOCHI = {"W": "#fdfeff", "S": "#d3dbec", "s": "#a9b3cd", "d": "#7c86a6",
         "Q": "#ff00ff", "q": "#ff00fe", "r": "#ff00fd", "o": OUT}
CURL = {"Q": "WS", "q": "Ss", "r": "sd"}
TUFT = ("WWWS", "WWSS")


def MG(text, w, ox=0, oy=0):
    im = G(text, MOCHI, w)
    key = {rgba(MOCHI[k]): v for k, v in CURL.items()}
    for y in range(im.height):
        for x in range(w):
            v = key.get(im.getpixel((x, y)))
            if v:
                yy = y + oy
                u = (x + ox + (2 if (yy // 2) % 2 else 0)) % 4
                im.putpixel((x, y), rgba(MOCHI[v[TUFT[yy % 2][u] == "S"]]))
    return im


def plug(im):
    for y in range(1, im.height - 1):
        for x in range(1, im.width - 1):
            if im.getpixel((x, y))[3] == 0 and all(im.getpixel((x + a, y + b))[3] for a, b in ((1, 0), (-1, 0), (0, 1), (0, -1))):
                im.putpixel((x, y), rgba(OUT))
    return im


M_HEAD = MG("""
    ........QQQQQ.......
    ......QQQQQQQQQ.....
    ....QQQQQQQQQQQq....
    ....QQQQQQQQQQqq....
    .QQ.QQQQQQQQQQqq.QQ.
    QQQQsQQQQQQQQQqsQQQq
    QQQQsQQQQQQQQQqsQQqq
    .QQQsQQQQQQQQqqsQQq.
    QQQqsqQQQQQQqqqsQQqr
    QQqq.sqqqqqqqqs.Qqqr
    .Qq.q..ssssss..q.qr.
""", 20)
M_BODY = MG("""
    .....QQQQQQQQQq.....
    .....QQQQQQQQQq.....
    .....QQQQQQQQqq.....
    .....QQQQQQQqqq.....
    .....WWSqqqqWSs.....
""", 20, 1, 1)
M_LEGS = (MG("""
    .....WWSsddsWSs.....
    .....WWSo..oWSs.....
    .....WWS....WSs.....
    .....WWS....sss.....
    ....WWWS............
""", 20), MG("""
    .....WWSsddsWWs.....
    .....WWSo..oWWS.....
    .....WWS....WWS.....
    .....sss....WWS.....
    ............WWWS....
""", 20))
M_POM = G("""
    .WWW.
    WWWWS
    WWWSS
    WWSSs
    .Sss.
""", MOCHI, 5)
# Mochi B: the head a little shallower and further off, so that the tail has clear air under the ear
M_FAR = MG("""
    ........QQQQQ.......
    ......QQQQQQQQQ.....
    ....QQQQQQQQQQQq....
    .QQ.QQQQQQQQQQqq.QQ.
    QQQQsQQQQQQQQQqsQQQq
    QQQQsQQQQQQQQQqsQQqq
    QQQqsqQQQQQQqqqsQQqr
    QQqq.sqqqqqqqqs.Qqqr
    .Qq.q..ssssss..q.qr.
""", 20)
M_BACK = MG("""
    .....QQQQQQQQQq.....
    .....QQQQQQQQQq.....
""", 20, 1, 1)


def paint(im, pts):
    for x, y, k in pts:
        im.putpixel((x, y), rgba(MOCHI[k]))
    return im


def mochi(o, f):
    body = [(M_BODY, 2, 11), (M_LEGS[f], 2, 16)]
    if o == "A":
        # the pom stands straight up over the nape and hides its own stem; it stays still while the head bobs behind it
        out = plug(stack(24, 22, body, [(M_HEAD, 2, 1 + f)], [(M_POM, 9, 8)]))
        return paint(out, [(10, 14, "s"), (11, 14, "d"), (12, 14, "d")])       # its soft shadow on the rump
    out = plug(stack(24, 22, body + [(M_BACK, 2, 9)], [(M_FAR, 2, 1 + f)], [(M_POM, 4 + f, 11)]))
    paint(out, [(9 + f, 14, "W"), (10 + f, 14, "W"), (9 + f, 15, "d"), (10 + f, 15, "d"), (11 + f, 15, "W"), (11 + f, 16, "d")])
    if f == 0:
        paint(out, [(8, 10, "o")])         # close the little gap between pom and nape
    return out


ANIMALS = (("fluff", fluff), ("hana", hana), ("mochi", mochi))
