"""The friends from behind, for walking away up the screen: frame(who, f) is an image, f 0 or 1.
And the cats from in front, for walking down it: toward(who, f)."""
from . import cats, front, mastiffs, sam, small

PICK = {"braxton": "B", "gonpo": "B", "sam": "B", "fluff": "B", "hana": "A", "mochi": "B",
        "calpurnia": "B", "kiko": "A", "leo": "A", "sprinkles": "B"}        # chosen by the owner

TOWARD = {"calpurnia": "B", "kiko": "B", "leo": "B", "sprinkles": "B"}      # chosen by the owner


def toward(who, f):
    return front.front(who, TOWARD[who], f)


def frame(who, f):
    o = PICK[who]
    if who in cats.CATS:
        return cats.rear(who, o, f)
    if who in mastiffs.DOGS:
        return mastiffs.DOGS[who]["AB".index(o)](f)
    if who == "sam":
        return (sam.option_a if o == "A" else sam.option_b)(f)
    return getattr(small, who)(o, f)
