"""The friends from behind, for walking away up the screen: frame(who, f) is an image, f 0 or 1."""
from . import cats, mastiffs, sam, small

PICK = {"braxton": "B", "gonpo": "B", "sam": "B", "fluff": "B", "hana": "A", "mochi": "B",
        "calpurnia": "B", "kiko": "A", "leo": "A", "sprinkles": "B"}        # chosen by the owner


def frame(who, f):
    o = PICK[who]
    if who in cats.CATS:
        return cats.rear(who, o, f)
    if who in mastiffs.DOGS:
        return mastiffs.DOGS[who]["AB".index(o)](f)
    if who == "sam":
        return (sam.option_a if o == "A" else sam.option_b)(f)
    return getattr(small, who)(o, f)
