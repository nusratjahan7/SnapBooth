"""
Empty the photo windows in each frame export.

The exports use two different ways to paint the placeholder scenery into a
window, and a single file can use both:

  A. a clip group:  <g clip-path="url(#WINDOW)"> ... <image> ... </g>
  B. a mask:        <mask id="..."> ... <image> ... </mask> used by a sibling

For (A) we replace the group's contents with nothing; for (B) we empty the
mask body. Both leave the surrounding artwork untouched and make the window
transparent so a captured photo shows through.

Output: public/frames-opt/<Layout>/<name>.svg
"""

import json
import os
import re

ROOT = "public/frames"
OUT_DIR = "public/frames-opt"
WINDOWS = "lib/strip/frame-windows.json"

RECT_TAG = re.compile(
    r'<rect x="([\d.\-]+)"\s+width="([\d.]+)"\s+y="([\d.\-]+)"\s+height="([\d.]+)"'
)
RECT_PATH = re.compile(
    r'<path d="M\s*([\d.]+)[ ,]+([\d.]+)\s*'
    r"L\s*([\d.]+)[ ,]+([\d.]+)\s*"
    r"L\s*([\d.]+)[ ,]+([\d.]+)\s*"
    r"L\s*([\d.]+)[ ,]+([\d.]+)\s*Z"
)


def clip_rects(svg):
    out = {}
    for m in re.finditer(r'<clipPath id="([^"]*)"[^>]*>(.*?)</clipPath>', svg, re.S):
        body = m.group(2)
        rm = RECT_TAG.search(body)
        if rm:
            x, w, y, h = (float(g) for g in rm.groups())
            out[m.group(1)] = (x, y, w, h)
            continue
        pm = RECT_PATH.search(body)
        if pm:
            v = [float(g) for g in pm.groups()]
            xs, ys = [v[0], v[2], v[4], v[6]], [v[1], v[3], v[5], v[7]]
            out[m.group(1)] = (min(xs), min(ys), max(xs) - min(xs), max(ys) - min(ys))
    return out


def blank_clip_groups(svg, rects, sizes):
    def is_window(r):
        return any(abs(r[2] - w) <= 3 and abs(r[3] - h) <= 3 for w, h in sizes)

    parts, i, removed = [], 0, 0
    pattern = re.compile(r'<g[^>]*clip-path="url\(#([^"]+)\)"[^>]*>')
    while True:
        m = pattern.search(svg, i)
        if not m:
            parts.append(svg[i:])
            break
        r = rects.get(m.group(1))
        if r and is_window(r) and "<image" in svg[m.end() : m.end() + 40000]:
            depth, j = 1, m.end()
            while j < len(svg) and depth > 0:
                no, nc = svg.find("<g", j), svg.find("</g>", j)
                if nc == -1:
                    j = len(svg)
                    break
                if no != -1 and no < nc:
                    depth += 1
                    j = no + 2
                else:
                    depth -= 1
                    j = nc + 4
            parts.append(svg[i : m.start()])
            parts.append(f'<g clip-path="url(#{m.group(1)})"></g>')
            i = j
            removed += 1
        else:
            parts.append(svg[i : m.end()])
            i = m.end()
    return "".join(parts), removed


def blank_masks(svg):
    """Empty <mask> bodies that hold placeholder scenery images."""

    def repl(m):
        body = m.group(2)
        if "<image" in body:
            return f'<mask{m.group(1)}></mask>'
        return m.group(0)

    return re.sub(r"<mask([^>]*)>(.*?)</mask>", repl, svg, flags=re.S)


def main():
    manifest = json.load(open(WINDOWS, encoding="utf-8"))
    os.makedirs(OUT_DIR, exist_ok=True)
    total_before = total_after = 0

    for name, info in sorted(manifest.items()):
        src = os.path.join(ROOT, name)
        svg = open(src, encoding="utf-8", errors="replace").read()
        sizes = [(w["w"], w["h"]) for w in info["windows"]]

        cleaned, groups = blank_clip_groups(svg, clip_rects(svg), sizes)
        before_masks = cleaned.count("<image")
        cleaned = blank_masks(cleaned)
        masks_emptied = before_masks - cleaned.count("<image")

        out_path = os.path.join(OUT_DIR, name)
        os.makedirs(os.path.dirname(out_path), exist_ok=True)
        with open(out_path, "w", encoding="utf-8") as fh:
            fh.write(cleaned)

        b, a = os.path.getsize(src), os.path.getsize(out_path)
        total_before += b
        total_after += a
        print(
            f"{name}: {groups} clip groups, {masks_emptied} mask images emptied | "
            f"{b/1024/1024:.1f} MB -> {a/1024:.0f} KB"
        )

    print(f"\nTotal: {total_before/1024/1024:.0f} MB -> {total_after/1024/1024:.1f} MB")


if __name__ == "__main__":
    main()
