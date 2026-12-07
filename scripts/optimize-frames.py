"""
Remove the placeholder photo scenery from each frame export.

Every photo window in these exports is filled with the same placeholder
artwork (pale-blue sky over green hills). We blank exactly those images —
matched by content hash — so a captured photo can show through, and leave
every other image (paper textures, borders, ribbons, masks) untouched.

Earlier revisions emptied any <mask> that contained an <image>, which wiped
out the decorative artwork in frames whose decoration lives in masks (for
example the striped border in ClassicStrip/frame4 and the polka-circle in
frame5). Blanking by the shared scenery hash keeps all decoration intact.

Output: public/frames-opt/<Layout>/<name>.svg
"""

import base64
import hashlib
import json
import os
import re
import sys
from collections import Counter

ROOT = "public/frames"
OUT_DIR = "public/frames-opt"
WINDOWS = "lib/strip/frame-windows.json"

# 1x1 transparent PNG, swapped in for the placeholder scenery.
TRANSPARENT = (
    "data:image/png;base64,"
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII="
)

IMAGE_TAG = re.compile(r"<image\b[^>]*>")
HREF = re.compile(r'(xlink:href=")data:image/\w+;base64,([A-Za-z0-9+/=]+)(")')


def image_hash(match):
    return hashlib.md5(base64.b64decode(match.group(2))).hexdigest()


def scenery_hash():
    """The placeholder is the one raster shared across many frames, repeated
    once per window. Find the hash that appears in the most files."""
    counts = Counter()
    for dirpath, _, files in os.walk(ROOT):
        for name in files:
            if not name.endswith(".svg"):
                continue
            svg = open(os.path.join(dirpath, name), encoding="utf-8", errors="replace").read()
            for h in {image_hash(m) for m in HREF.finditer(svg)}:
                counts[h] += 1
    return counts.most_common(1)[0][0]


def blank_scenery(svg, target):
    removed = 0

    def repl(match):
        nonlocal removed
        tag = match.group(0)
        href = HREF.search(tag)
        if not href or image_hash(href) != target:
            return tag
        removed += 1
        return HREF.sub(lambda m: m.group(1) + TRANSPARENT + m.group(3), tag, count=1)

    return IMAGE_TAG.sub(repl, svg), removed


def main():
    only = set(sys.argv[1:])
    manifest = json.load(open(WINDOWS, encoding="utf-8"))
    target = scenery_hash()
    print(f"placeholder scenery hash: {target}")

    for name in sorted(manifest):
        if only and name not in only:
            continue
        src = os.path.join(ROOT, name)
        svg = open(src, encoding="utf-8", errors="replace").read()
        cleaned, removed = blank_scenery(svg, target)

        out_path = os.path.join(OUT_DIR, name)
        os.makedirs(os.path.dirname(out_path), exist_ok=True)
        with open(out_path, "w", encoding="utf-8") as fh:
            fh.write(cleaned)

        print(
            f"{name}: {removed} windows blanked | "
            f"{os.path.getsize(src) / 1024 / 1024:.1f} MB -> {os.path.getsize(out_path) / 1024:.0f} KB"
        )


if __name__ == "__main__":
    main()
