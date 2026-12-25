#!/usr/bin/env python3
"""Per-page link-preview cards (Open Graph, 1200x630) for jeffmentch.com.

Usage:
    python3 tools/share-cards.py [--repo /path/to/jsmentch.github.io] [--only slug[,slug]]
                    [--sheet /path/to/contact-sheet.jpg] [--report /path/to/report.json]
                    [--no-read-publications]

Writes assets/img/share/<slug>.jpg in the repo, one per page in PAGES, in the
same visual family as assets/img/share.jpg: dark ground, mint mono kicker, large
title, gray subtitle, artwork on the right, "Jeff Mentch . jeffmentch.com"
bottom left.

The right-hand artwork is the reaction-diffusion pattern cut from the right side
of assets/img/share.jpg, hue-rotated per page (the slot is derived from a hash
of the slug). Two pages use one of their own figures instead (no people).

Every card is checked before it is written: text must stay inside the 660px
column, the background behind each text line must give the stated contrast
ratio, and the file must be under 160 KB. The script exits non-zero otherwise.

Needs only python3 with PIL and numpy. No network.
"""
import argparse
import hashlib
import io
import json
import os
import re
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFont

W, H = 1200, 630
MARGIN_X = 72
COL_W = 660                      # text column: x 72..732
DARK_LEFT = 720                  # the left 60% must stay dark
FOOTER_Y = 553                   # vertical centre of the footer line
BLOCK_TOP, BLOCK_BOTTOM = 62, 504  # the kicker/title/subtitle block lives here

BG = (7, 7, 6)                   # --bg
TEXT = (244, 240, 232)           # --text
SUB = (190, 187, 178)            # subtitle gray, as on share.jpg
MINT = (110, 231, 183)           # --accent
FOOT = (150, 152, 143)           # footer gray, a little above --text-faint

ART_X0 = 720                     # share.jpg is free of text right of this column
FADE_X0, FADE_X1 = 520, 940      # the dark-to-clear gradient between text and art
ART_FLOOR = 0.08                 # how much of the artwork shows under the text
MAX_BYTES = 160 * 1024

FONT_SANS = "assets/fonts/inter-latin.woff2"       # the site's own Inter (variable)
FONT_SANS_FALLBACK = "/System/Library/Fonts/HelveticaNeue.ttc"
FONT_MONO = "/System/Library/Fonts/SFNSMono.ttf"   # first family in --font-mono
FONT_MONO_FALLBACK = "/System/Library/Fonts/Menlo.ttc"

# slug, source file (relative to the repo), and anything the front matter does
# not supply. "kicker" here is only used when the front matter has none.
# "visual": None means the hue-rotated artwork; otherwise a figure from the page.
ROOT_PAGES = [
    {"slug": "about", "src": "about.md", "kicker": "Profile"},
    {"slug": "projects", "src": "projects.md", "kicker": "Portfolio"},
    {"slug": "play", "src": "play.md", "kicker": "Game"},
    {"slug": "resume", "src": "resume.md", "kicker": "Experience · Education · Skills"},
    # publications.md is read like the others. "static" is used only if the file
    # is missing or has no title/description, or with --no-read-publications.
    {"slug": "publications", "src": "publications.md", "kicker": "Research",
     "static": {"title": "Publications",
                "description": "Papers and a reviewed preprint."}},
]

# Figures used instead of the artwork. Neither shows a person. "credit" is drawn
# small at the bottom right for a figure that is not the site owner's own; its
# wording follows the credit the page itself gives.
VISUALS = {
    # Daisies in near-infrared, a sample photo on the infrared page.
    "infrared-camera-conversion": {"path": "assets/ir2/3.jpg", "zoom": 1.0,
                                   "focus": (0.42, 0.45), "gain": 0.86},
    # Lophelia II seafloor mosaic used by the dive demo on the deep-sea page.
    "deep-sea-marine-biology": {"path": "assets/dive/h1.jpg", "zoom": 1.8,
                                "focus": (0.50, 0.52), "gain": 1.0,
                                "credit": "Mosaic courtesy of the Fisher Lab at Penn State"},
}

HUE_SLOTS = 18                   # 20 degree steps; slot 0 (no shift) is the home card


# ----------------------------------------------------------------------------
# Front matter (a small reader: top-level scalars and >- folded blocks only)
# ----------------------------------------------------------------------------
def read_front_matter(path):
    with open(path, encoding="utf-8") as fh:
        text = fh.read()
    if not text.startswith("---"):
        return {}
    parts = text.split("\n")
    out, i = {}, 1
    while i < len(parts):
        line = parts[i]
        if line.strip() == "---":
            break
        m = re.match(r"^([A-Za-z_][A-Za-z0-9_]*):\s*(.*)$", line)
        if m:
            key, val = m.group(1), m.group(2).strip()
            if val in (">-", ">", "|", "|-"):
                buf, i = [], i + 1
                while i < len(parts) and (parts[i].startswith(" ") or parts[i].strip() == ""):
                    if parts[i].strip() == "---":
                        break
                    buf.append(parts[i].strip())
                    i += 1
                out[key] = " ".join(b for b in buf if b)
                continue
            if len(val) >= 2 and val[0] == val[-1] and val[0] in "\"'":
                val = val[1:-1]
            if val != "":
                out[key] = val
        i += 1
    return out


def collect_pages(repo, read_publications=True):
    pages = []
    pdir = os.path.join(repo, "_projects")
    for name in sorted(os.listdir(pdir)):
        if not name.endswith(".md"):
            continue
        fm = read_front_matter(os.path.join(pdir, name))
        if fm.get("layout") == "redirect":
            continue
        slug = name[:-3]
        pages.append({"slug": slug, "src": "_projects/" + name,
                      "title": fm["title"], "kicker": fm.get("kicker", "Project"),
                      "description": fm.get("description", "")})
    for rp in ROOT_PAGES:
        static = rp.get("static")
        path = os.path.join(repo, rp["src"])
        if static and not (read_publications and os.path.exists(path)):
            fm = dict(static)
        else:
            fm = read_front_matter(path)
            for key, val in (static or {}).items():
                fm.setdefault(key, val)
        pages.append({"slug": rp["slug"], "src": rp["src"], "title": fm["title"],
                      "kicker": fm.get("kicker", rp["kicker"]),
                      "description": fm.get("description", "")})
    return pages


# ----------------------------------------------------------------------------
# Copy fitting
# ----------------------------------------------------------------------------
SOFT_LIMIT, HARD_LIMIT = 110, 122
MIN_CLAUSE = 60
DANGLERS = {"a", "an", "and", "the", "to", "of", "for", "with", "in", "on", "or",
            "by", "from", "at", "as", "that", "i", "its", "their", "into", "under",
            "using", "via", "between", "during", "across", "plus"}

# Where the automatic cut lands on a dangling adjective or number, name the last
# words to keep instead. Each value must occur verbatim in that page's
# description; the result is still a word-for-word prefix of it, plus an ellipsis.
SUBTITLE_END = {
    "gaba-binocular-rivalry-j-neurosci": "increased perceptual suppression",
    "naturalistic-encoding": "naturalistic movie features",
    "resume": "Speech and Hearing Bioscience and Technology",
}


def trim_description(text, end_at=None):
    """About 110 characters, never cut inside a word, never reworded.

    1. The whole description, if it is at most HARD_LIMIT characters.
    2. Else its leading sentence(s), if they end by HARD_LIMIT (no ellipsis).
    3. Else a prefix ending at `end_at` (see SUBTITLE_END), plus an ellipsis.
    4. Else a prefix ending at the last comma, colon, semicolon, or dash
       between MIN_CLAUSE and HARD_LIMIT, plus an ellipsis.
    5. Else a prefix cut at a word boundary by SOFT_LIMIT, minus trailing
       function words, plus an ellipsis.
    """
    text = re.sub(r"<[^>]+>", "", text)
    text = re.sub(r"\s+", " ", text).strip()
    pre_cut = text.endswith("…") or text.endswith("...")
    text = re.sub(r"(…|\.\.\.)$", "", text).rstrip()
    if len(text) <= HARD_LIMIT:
        if not pre_cut:
            return text
        words = text.split(" ")                 # already cut in the front matter
        while len(words) > 1 and words[-1].strip(",;:—-").lower() in DANGLERS:
            words.pop()
        return " ".join(words).rstrip(",;:—–- ") + "…"
    best = -1
    for m in re.finditer(r"[.!?](?=\s+[A-Z0-9])", text):
        if 40 <= m.end() <= HARD_LIMIT:
            best = m.end()
    if best > 0:
        return text[:best]
    if end_at:
        i = text.find(end_at)
        if i >= 0 and i + len(end_at) <= HARD_LIMIT:
            return text[:i + len(end_at)].rstrip(",;:—–- ") + "…"
        print("note: SUBTITLE_END %r not usable; falling back to the automatic cut" % end_at)
    best = -1
    for m in re.finditer(r"[,;:](?=\s)|\s?[—–]\s?", text):
        if MIN_CLAUSE <= m.start() <= HARD_LIMIT:
            best = m.start()
    if best > 0:
        return text[:best].rstrip() + "…"
    if len(text) > SOFT_LIMIT:
        cut = text.rfind(" ", 0, SOFT_LIMIT + 1)
        if cut < 0:                             # one unbroken word: never cut inside it
            cut = text.find(" ")
        if cut < 0:
            return text
        text = text[:cut]
    words = text.split(" ")
    while len(words) > 1 and words[-1].strip(",;:—-").lower() in DANGLERS:
        words.pop()
    return " ".join(words).rstrip(",;:—–- ") + "…"


def load_font(repo, kind, size):
    """kind: 'bold', 'regular' (sans) or 'mono'."""
    if kind == "mono":
        try:
            f = ImageFont.truetype(FONT_MONO, size)
            f.set_variation_by_name("Medium")
            return f
        except Exception:
            return ImageFont.truetype(FONT_MONO_FALLBACK, size, index=0)
    try:
        f = ImageFont.truetype(os.path.join(repo, FONT_SANS), size)
        f.set_variation_by_name("Bold" if kind == "bold" else "Regular")
        return f
    except Exception:
        return ImageFont.truetype(FONT_SANS_FALLBACK, size, index=1 if kind == "bold" else 0)


def tracked_width(font, text, tracking):
    return sum(font.getlength(ch) for ch in text) + tracking * max(0, len(text) - 1)


def draw_tracked(draw, xy, text, font, fill, tracking):
    x, y = xy
    for ch in text:
        draw.text((x, y), ch, font=font, fill=fill, anchor="ls")
        x += font.getlength(ch) + tracking
    return x - tracking


KICK_SIZES = (19, 18, 17)           # kicker steps down before it drops an item


def fit_kicker(repo, kicker):
    """Uppercase. Try smaller sizes, then drop trailing ' · ' items, until it fits."""
    items = [s.strip() for s in kicker.split("·") if s.strip()]
    while True:
        line = " · ".join(items).upper()
        for size in KICK_SIZES:
            font = load_font(repo, "mono", size)
            track = round(size * 0.115, 2)
            if tracked_width(font, line, track) <= COL_W:
                return line, font, track
        if len(items) == 1:
            raise SystemExit("kicker does not fit: %s" % line)
        items.pop()


def breaks(words, n):
    """Every way to split words into n consecutive non-empty lines."""
    if n == 1:
        yield [" ".join(words)]
        return
    for i in range(1, len(words) - n + 2):
        for rest in breaks(words[i:], n - 1):
            yield [" ".join(words[:i])] + rest


def wrap_balanced(font, text, max_w, max_lines, paragraph=False):
    """Fewest lines that fit the column, then the best-looking split.

    Headline mode: the shortest longest line, then the most even lines.
    Paragraph mode: lines before the last as even as possible, and a last line
    that is neither a stub nor the longest.
    """
    words = text.split(" ")
    for n in range(1, max_lines + 1):
        best, best_cost = None, None
        for cand in breaks(words, n):
            ws = [font.getlength(l) for l in cand]
            top = max(ws)
            if top > max_w:
                continue
            if paragraph:
                body = max(ws[:-1]) if n > 1 else top
                cost = sum((body - w) ** 2 for w in ws[:-1])
                cost += 4 * max(0.0, 0.45 * body - ws[-1]) ** 2
                cost += 4 * max(0.0, ws[-1] - body) ** 2
                cost = (0, cost)
            else:
                cost = (round(top), sum((top - w) ** 2 for w in ws))
            if best is None or cost < best_cost:
                best, best_cost = cand, cost
        if best:
            return best
    return None


TITLE_CAP = {1: 100, 2: 84, 3: 72}   # largest title size by number of lines
TITLE_MIN = 44
SUB_SIZE, SUB_LH = 28, 41
FOOT_SIZE, FOOT_TRACK = 18, 1.6
GAP_KICKER_TITLE = 46               # kicker baseline to title cap top
GAP_TITLE_SUB = 62                  # last title baseline to first subtitle baseline


def cap_height(font):
    box = font.getbbox("H", anchor="ls")
    return -box[1]


def layout(repo, page):
    sfont = load_font(repo, "regular", SUB_SIZE)
    kicker, kfont, ktrack = fit_kicker(repo, page["kicker"])
    sub_lines = wrap_balanced(sfont, page["subtitle"], COL_W, 4, paragraph=True) if page["subtitle"] else []
    if sub_lines is None:
        raise SystemExit("could not fit the subtitle for %s" % page["slug"])
    kcap = cap_height(kfont)
    for size in range(max(TITLE_CAP.values()), TITLE_MIN - 1, -2):
        tfont = load_font(repo, "bold", size)
        lines = wrap_balanced(tfont, page["title"], COL_W, 3)
        if not lines or size > TITLE_CAP[len(lines)]:
            continue
        tcap = cap_height(tfont)
        lh = round(size * 1.08)
        height = kcap + GAP_KICKER_TITLE + tcap + (len(lines) - 1) * lh
        if sub_lines:
            height += GAP_TITLE_SUB + (len(sub_lines) - 1) * SUB_LH + 8  # 8: descenders
        if height <= BLOCK_BOTTOM - BLOCK_TOP:
            return {"kicker": kicker, "kfont": kfont, "ktrack": ktrack, "kcap": kcap, "sfont": sfont,
                    "sub_lines": sub_lines, "tfont": tfont, "tsize": size, "tcap": tcap,
                    "tlh": lh, "title_lines": lines, "height": height}
    raise SystemExit("could not fit the title for %s" % page["slug"])


# ----------------------------------------------------------------------------
# Right-hand visual
# ----------------------------------------------------------------------------
def slug_hash(slug):
    return hashlib.sha1(slug.encode("utf-8")).digest()


def assign_hues(slugs):
    """Slot 1..HUE_SLOTS-1 from the slug hash; a taken slot moves to the next free one."""
    taken, out = set(), {}
    for slug in sorted(slugs):
        slot = 1 + slug_hash(slug)[0] % (HUE_SLOTS - 1)
        for _ in range(HUE_SLOTS):
            if slot not in taken:
                break
            slot = 1 + (slot % (HUE_SLOTS - 1))
        taken.add(slot)
        out[slug] = slot * 360.0 / HUE_SLOTS
    return out


def rotate_hue(rgb, degrees):
    """Rotate chroma in YIQ, which leaves luma (and so text contrast) alone."""
    to_yiq = np.array([[0.299, 0.587, 0.114],
                       [0.596, -0.274, -0.322],
                       [0.211, -0.523, 0.312]])
    c, s = np.cos(np.radians(degrees)), np.sin(np.radians(degrees))
    rot = np.array([[1, 0, 0], [0, c, -s], [0, s, c]])
    m = np.linalg.inv(to_yiq) @ rot @ to_yiq
    return np.clip(rgb @ m.T, 0, 255)


def art_field(share, flip_v):
    """A full 1200x630 field of the artwork with no text in it.

    The right part is the artwork where it sits on share.jpg. The left part,
    which ends up at a tenth of its brightness under the text, is filled with
    turned copies of the same strip, cross-faded so there is no seam.
    """
    strip = share[:, ART_X0:, :].copy()                # 480 wide, text-free
    sw = strip.shape[1]
    # share.jpg has its own fade, still running for the first 70 columns of the
    # strip (bright ridges measure about 139 there against 195 further right).
    # Undo it so the strip is evenly lit before this card's fade is applied.
    t = np.clip(np.arange(sw) / 70.0, 0, 1)
    gain = 1 + 0.40 * (1 - t * t * (3 - 2 * t))
    strip = np.clip(strip * gain[None, :, None], 0, 255)
    field = np.zeros((H, W, 3), dtype=np.float64)
    field[:, ART_X0:, :] = strip
    blend = 70
    tiles = [strip[::-1, ::-1, :], strip[::-1, :, :], strip[:, ::-1, :]]
    right_edge = ART_X0 + blend
    for tile in tiles:
        x0 = right_edge - sw
        xs0, xs1 = max(0, x0), right_edge
        piece = tile[:, xs0 - x0:, :]
        alpha = np.ones(xs1 - xs0)
        ramp = np.linspace(1.0, 0.0, blend)
        alpha[-blend:] = ramp
        a = alpha[None, :, None]
        field[:, xs0:xs1, :] = piece * a + field[:, xs0:xs1, :] * (1 - a)
        right_edge = xs0 + blend
        if xs0 == 0:
            break
    if flip_v:
        field = field[::-1, :, :]
    return field


def photo_field(repo, spec):
    """Cover-fit a figure into the right-hand box; everything else is ground."""
    box_x0 = FADE_X0
    bw, bh = W - box_x0, H
    im = Image.open(os.path.join(repo, spec["path"])).convert("RGB")
    scale = max(bw / im.width, bh / im.height) * spec.get("zoom", 1.0)
    nw, nh = int(round(im.width * scale)), int(round(im.height * scale))
    im = im.resize((nw, nh), Image.LANCZOS)
    fx, fy = spec.get("focus", (0.5, 0.5))
    left = int(round(min(max(fx * nw - bw / 2, 0), nw - bw)))
    top = int(round(min(max(fy * nh - bh / 2, 0), nh - bh)))
    crop = np.asarray(im.crop((left, top, left + bw, top + bh)), dtype=np.float64)
    field = np.empty((H, W, 3), dtype=np.float64)
    field[:, :, :] = BG
    field[:, box_x0:, :] = crop * spec.get("gain", 1.0)
    return field


CREDIT_SIZE = 17
CREDIT_SCRIM_Y0, CREDIT_SCRIM = 478, 0.80   # the photo darkens toward the bottom edge


def credit_scrim(bg):
    """Darken the bottom of the right-hand photo so a small credit reads on it."""
    y = np.arange(H, dtype=np.float64)
    t = np.clip((y - CREDIT_SCRIM_Y0) / (FOOTER_Y - 14 - CREDIT_SCRIM_Y0), 0, 1)
    keep = 1 - CREDIT_SCRIM * (t * t * (3 - 2 * t))
    ground = np.array(BG, dtype=np.float64)[None, None, :]
    return ground + (bg - ground) * keep[:, None, None]


def fade_mask(floor):
    """0 (ground) on the left to 1 (visual) on the right; eased so text stays clear."""
    x = np.arange(W, dtype=np.float64)
    t = np.clip((x - FADE_X0) / (FADE_X1 - FADE_X0), 0, 1)
    return floor + (1 - floor) * t ** 2.2


def compose_background(field, floor):
    m = fade_mask(floor)[None, :, None]
    bg = np.array(BG, dtype=np.float64)[None, None, :]
    out = bg * (1 - m) + field * m
    return np.clip(out, 0, 255)


# ----------------------------------------------------------------------------
# Contrast
# ----------------------------------------------------------------------------
def rel_lum(rgb):
    c = np.asarray(rgb, dtype=np.float64) / 255.0
    lin = np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)
    return lin[..., 0] * 0.2126 + lin[..., 1] * 0.7152 + lin[..., 2] * 0.0722


def contrast(fg, bg_lum):
    a, b = float(rel_lum(fg)), float(bg_lum)
    hi, lo = max(a, b), min(a, b)
    return (hi + 0.05) / (lo + 0.05)


# ----------------------------------------------------------------------------
# One card
# ----------------------------------------------------------------------------
def render(repo, page, share, hue):
    slug = page["slug"]
    spec = VISUALS.get(slug)
    if spec:
        field = photo_field(repo, spec)
        bg = compose_background(field, 0.0)
        if spec.get("credit"):
            bg = credit_scrim(bg)
        visual = spec["path"]
    else:
        flip_v = bool(slug_hash(slug)[1] & 1)
        field = rotate_hue(art_field(share, flip_v), hue)
        bg = compose_background(field, ART_FLOOR)
        visual = "artwork, hue +%d, %s" % (round(hue), "flipped" if flip_v else "upright")

    lum = rel_lum(bg)
    img = Image.fromarray(bg.round().astype(np.uint8), "RGB")
    draw = ImageDraw.Draw(img)
    L = layout(repo, page)
    checks, collisions = [], []

    def record(name, colour, x0, y0, x1, y1, floor_ratio, limit=MARGIN_X + COL_W):
        x0i, y0i = max(0, int(x0) - 2), max(0, int(y0) - 2)
        x1i, y1i = min(W, int(x1) + 3), min(H, int(y1) + 3)
        worst = float(lum[y0i:y1i, x0i:x1i].max())
        checks.append({"item": name, "right_edge": round(x1, 1), "limit": limit,
                       "contrast": round(contrast(colour, worst), 2),
                       "needs": floor_ratio})

    y = BLOCK_TOP + (BLOCK_BOTTOM - BLOCK_TOP - L["height"]) / 2.0
    # kicker
    base = y + L["kcap"]
    end = draw_tracked(draw, (MARGIN_X, base), L["kicker"], L["kfont"], MINT, L["ktrack"])
    record("kicker", MINT, MARGIN_X, base - L["kcap"], end, base, 7.0)
    # title
    base = base + GAP_KICKER_TITLE + L["tcap"]
    for i, line in enumerate(L["title_lines"]):
        by = base + i * L["tlh"]
        # Pull the line left by its side bearing so the stems line up with the kicker.
        draw.text((MARGIN_X - round(L["tsize"] * 0.04), by), line, font=L["tfont"],
                  fill=TEXT, anchor="ls")
        w = L["tfont"].getlength(line)
        record("title %d" % (i + 1), TEXT, MARGIN_X, by - L["tcap"], MARGIN_X + w,
               by + L["tsize"] * 0.22, 7.0)
    last = base + (len(L["title_lines"]) - 1) * L["tlh"]
    # subtitle
    for i, line in enumerate(L["sub_lines"]):
        by = last + GAP_TITLE_SUB + i * SUB_LH
        draw.text((MARGIN_X, by), line, font=L["sfont"], fill=SUB, anchor="ls")
        w = L["sfont"].getlength(line)
        record("subtitle %d" % (i + 1), SUB, MARGIN_X, by - 22, MARGIN_X + w, by + 7, 4.5)
    # footer
    ffont = load_font(repo, "mono", FOOT_SIZE)
    fcap = cap_height(ffont)
    fbase = FOOTER_Y + fcap / 2.0
    end = draw_tracked(draw, (MARGIN_X, fbase), "Jeff Mentch · jeffmentch.com", ffont,
                       FOOT, FOOT_TRACK)
    record("footer", FOOT, MARGIN_X, fbase - fcap, end, fbase + 4, 4.5)
    # credit for a figure that is not the owner's own, right-aligned on the footer line
    if spec and spec.get("credit"):
        cfont = load_font(repo, "regular", CREDIT_SIZE)
        cw = cfont.getlength(spec["credit"])
        cx = W - MARGIN_X - cw
        draw.text((cx, fbase), spec["credit"], font=cfont, fill=SUB, anchor="ls")
        record("credit", SUB, cx, fbase - 14, cx + cw, fbase + 5, 4.5, limit=W - MARGIN_X)
        if cx < end + 40:
            collisions.append("credit starts at x=%d, too close to the footer" % cx)

    left_worst = float(lum[:, :DARK_LEFT].max())
    report = {
        "slug": slug, "src": page["src"], "visual": visual,
        "kicker": L["kicker"], "title_lines": L["title_lines"], "title_px": L["tsize"],
        "subtitle_lines": L["sub_lines"], "subtitle_chars": len(page["subtitle"]),
        "left60_white_contrast": round(contrast(TEXT, left_worst), 2),
        "checks": checks,
    }
    problems = list(collisions)
    if report["left60_white_contrast"] < 7.0:
        problems.append("left 60%% contrast %.2f < 7" % report["left60_white_contrast"])
    for c in checks:
        if c["right_edge"] > c["limit"] + 0.5:
            problems.append("%s runs past the column (%s)" % (c["item"], c["right_edge"]))
        if c["contrast"] < c["needs"]:
            problems.append("%s contrast %.2f < %.1f" % (c["item"], c["contrast"], c["needs"]))
    return img, report, problems


def save_jpeg(img, path):
    for q in (84, 82, 80, 78, 76, 74, 72, 70):
        buf = io.BytesIO()
        img.save(buf, "JPEG", quality=q, progressive=True, optimize=True, subsampling="4:2:0")
        if buf.tell() <= MAX_BYTES:
            break
    with open(path, "wb") as fh:
        fh.write(buf.getvalue())
    return q, buf.tell()


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--repo", default=os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
    ap.add_argument("--only", default="")
    ap.add_argument("--sheet", default="")
    ap.add_argument("--report", default="")
    ap.add_argument("--read-publications", action="store_true",
                    help="no longer needed: publications.md is read by default")
    ap.add_argument("--no-read-publications", action="store_true",
                    help="use the built-in placeholder text for the publications card")
    args = ap.parse_args()
    repo = args.repo

    share = np.asarray(Image.open(os.path.join(repo, "assets/img/share.jpg")).convert("RGB"),
                       dtype=np.float64)
    assert share.shape == (H, W, 3), share.shape
    pages = collect_pages(repo, not args.no_read_publications)
    for p in pages:
        p["subtitle"] = trim_description(p["description"], SUBTITLE_END.get(p["slug"]))
    hues = assign_hues([p["slug"] for p in pages if p["slug"] not in VISUALS])
    only = set(s for s in args.only.split(",") if s)

    out_dir = os.path.join(repo, "assets/img/share")
    os.makedirs(out_dir, exist_ok=True)
    mapping, reports, failed, thumbs = {}, [], [], []
    for p in pages:
        if only and p["slug"] not in only:
            continue
        img, report, problems = render(repo, p, share, hues.get(p["slug"], 0.0))
        out = os.path.join(out_dir, p["slug"] + ".jpg")
        q, size = save_jpeg(img, out)
        report["quality"], report["bytes"] = q, size
        if size > MAX_BYTES:
            problems.append("file is %d bytes" % size)
        report["problems"] = problems
        reports.append(report)
        mapping[p["src"]] = "/assets/img/share/%s.jpg" % p["slug"]
        if problems:
            failed.append(p["slug"])
        thumbs.append(img)
        worst = min(c["contrast"] for c in report["checks"])
        print("%-42s %3dpx x%d  sub %3dch  %6.1f KB q%d  min contrast %5.2f  left60 %5.2f  %s%s" % (
            p["slug"], report["title_px"], len(report["title_lines"]), report["subtitle_chars"],
            size / 1024.0, q, worst, report["left60_white_contrast"], report["visual"],
            ("  PROBLEMS: " + "; ".join(problems)) if problems else ""))

    if args.sheet and thumbs:
        cols = 3
        tw, th = 600, 315
        rows = (len(thumbs) + cols - 1) // cols
        sheet = Image.new("RGB", (cols * tw, rows * th), (40, 40, 40))
        for i, im in enumerate(thumbs):
            sheet.paste(im.resize((tw, th), Image.LANCZOS), ((i % cols) * tw, (i // cols) * th))
        sheet.save(args.sheet, quality=85)
    if args.report:
        with open(args.report, "w", encoding="utf-8") as fh:
            json.dump(reports, fh, ensure_ascii=False, indent=1)
    print(json.dumps(mapping, indent=2))
    if failed:
        print("FAILED: " + ", ".join(failed))
        sys.exit(1)


if __name__ == "__main__":
    main()
