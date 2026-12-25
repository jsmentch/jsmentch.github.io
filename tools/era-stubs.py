#!/usr/bin/env python3
"""Write the small pages that give every project a 1.0 and a 2.0 version.

Each project in _projects/ is written once. Its 1.0 and 2.0 versions are stub
pages that name the project; the web1-project and web2-project layouts pull in
the project's own text. Run this after adding or renaming a project:

    python3 tools/era-stubs.py

It rewrites 1.0/projects/*.html and 2.0/projects/*.html and removes stubs whose
project no longer exists. Redirect pages are skipped.
"""
import glob
import os
import re

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

STUB = """---
layout: web{n}-project
project_slug: {slug}
permalink: /{n}.0/projects/{slug}/
era1: /1.0/projects/{slug}/
era2: /2.0/projects/{slug}/
era3: /projects/{slug}/
---
"""


def main():
    slugs = []
    for path in sorted(glob.glob(os.path.join(ROOT, "_projects", "*.md"))):
        with open(path, encoding="utf-8") as f:
            text = f.read()
        front = text.split("---", 2)[1]
        if re.search(r"^layout:\s*redirect\s*$", front, re.M):
            continue
        slugs.append(os.path.splitext(os.path.basename(path))[0])
    for n in (1, 2):
        folder = os.path.join(ROOT, "%d.0" % n, "projects")
        os.makedirs(folder, exist_ok=True)
        keep = set()
        for slug in slugs:
            name = slug + ".html"
            keep.add(name)
            with open(os.path.join(folder, name), "w", encoding="utf-8") as f:
                f.write(STUB.format(n=n, slug=slug))
        for name in os.listdir(folder):
            if name.endswith(".html") and name not in keep:
                os.remove(os.path.join(folder, name))
    print("%d projects, %d stubs" % (len(slugs), 2 * len(slugs)))


if __name__ == "__main__":
    main()
