#!/usr/bin/env python3
"""Little Lions: the owner's tools for the score board, guest book and Far Meadow.

    python3 tools/tibbies/board_admin.py list
    python3 tools/tibbies/board_admin.py remove <id>          take their rows off (they may post again)
    python3 tools/tibbies/board_admin.py unsign <id>          take out only their line in the guest book
    python3 tools/tibbies/board_admin.py rename <id> <name>   put another name on their rows
    python3 tools/tibbies/board_admin.py bar <id>             take their rows off, and never let them back
    python3 tools/tibbies/board_admin.py unbar <id>
    python3 tools/tibbies/board_admin.py cause <number> <biscuits>   set the total of a cause (0, 1 or 2)

<id> is the eight letters "list" shows beside a name. The secret is asked for each time and is never
stored or shown; it is the value of the secret called ADMIN in the Worker's settings on Cloudflare.
(Set LIONS_ADMIN in the environment to skip the question.)
"""
import getpass, json, os, sys, urllib.request, urllib.error

URL = "https://little-lions.jsmentch.workers.dev/admin"


def main(argv):
    if len(argv) < 2 or argv[1] not in ("list", "remove", "unsign", "rename", "bar", "unbar", "cause") or (argv[1] != "list" and len(argv) < 3) or (argv[1] in ("rename", "cause") and len(argv) < 4):
        print(__doc__)
        return 2
    secret = os.environ.get("LIONS_ADMIN") or getpass.getpass("Admin secret: ")
    # a paste may arrive wrapped in the terminal's own paste marks, or with a space or line end on it
    secret = secret.replace("\x1b[200~", "").replace("\x1b[201~", "").strip()
    print("(read %d characters)" % len(secret))
    body = {"secret": secret, "do": argv[1]}
    if argv[1] == "cause":
        body["cause"], body["n"] = int(argv[2]), int(argv[3])
    elif len(argv) > 2:
        body["id"] = argv[2]
    if argv[1] == "rename":
        body["name"] = " ".join(argv[3:])
    req = urllib.request.Request(URL, data=json.dumps(body).encode(), headers={"Content-Type": "application/json", "User-Agent": "board-admin"}, method="POST")
    try:
        with urllib.request.urlopen(req, timeout=20) as r:
            out = json.loads(r.read())
    except urllib.error.HTTPError as e:
        print("Refused (%d). %s" % (e.code, "Wrong secret, or no ADMIN secret is set on the Worker." if e.code == 404 else e.read().decode()[:200]))
        return 1
    if argv[1] != "list":
        print("Done: %d player(s) changed." % out.get("changed", 0))
        return 0
    for title, key in (("Score board", "scores"), ("Guest book", "book"), ("In the meadow now", "meadow"), ("Napping in the meadow", "naps")):
        print("\n%s (%d)" % (title, len(out.get(key, []))))
        for e in out.get(key, []):
            extra = "".join("  %s %s" % (k, e[k]) for k in ("floor", "pong", "given", "note") if e.get(k) is not None)
            print("  %s  %s%s" % (e["id"], e["name"], extra))
    print("\nBiscuits for causes: %s" % ", ".join("%d: %s" % e for e in enumerate(out.get("causes", []))))
    print("\nBarred: %s" % (", ".join(out.get("barred", [])) or "nobody"))
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
