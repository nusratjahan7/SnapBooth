"""
Extract photo-window rectangles from the frame exports.

The exports nest clip paths differently frame to frame and reference each
window twice (positioned, and again in local space). Resolving every clip
through its accumulated transform maps both references to the same canvas
rect, which then dedupes cleanly. Merging near-duplicates by overlap leaves one
rect per real window.

Frames whose geometry the parser still gets wrong can be pinned in
OVERRIDES below; that keeps a hand-checked value authoritative instead of
letting it drift.

Output: lib/strip/frame-windows.json
"""

import json
import os
import re
import xml.etree.ElementTree as ET

SRC = "public/frames"
OUT = "lib/strip/frame-windows.json"

# Hand-verified rects, as fractions of the frame canvas (x, y, w, h).
# Used when automatic detection disagrees with the artwork.
OVERRIDES = {}

TRANSFORM_RE = re.compile(r"(matrix|translate|scale)\s*\(([^)]*)\)")


def parse_transform(value):
    m = [1.0, 0.0, 0.0, 1.0, 0.0, 0.0]
    for kind, args in TRANSFORM_RE.findall(value or ""):
        nums = [float(n) for n in re.split(r"[,\s]+", args.strip()) if n]
        if kind == "matrix" and len(nums) == 6:
            t = nums
        elif kind == "translate" and nums:
            t = [1.0, 0.0, 0.0, 1.0, nums[0], nums[1] if len(nums) > 1 else 0.0]
        elif kind == "scale" and nums:
            sy = nums[1] if len(nums) > 1 else nums[0]
            t = [nums[0], 0.0, 0.0, sy, 0.0, 0.0]
        else:
            continue
        m = multiply(m, t)
    return m


def multiply(m, t):
    a1, b1, c1, d1, e1, f1 = m
    a2, b2, c2, d2, e2, f2 = t
    return [
        a1 * a2 + c1 * b2, b1 * a2 + d1 * b2,
        a1 * c2 + c1 * d2, b1 * c2 + d1 * d2,
        a1 * e2 + c1 * f2 + e1, b1 * e2 + d1 * f2 + f1,
    ]


def apply(m, x, y):
    a, b, c, d, e, f = m
    return (a * x + c * y + e, b * x + d * y + f)


def tag(el):
    return el.tag.split("}")[-1]


def rect_of_body(body):
    rm = re.search(
        r'<rect x="([\d.\-]+)"\s+width="([\d.]+)"\s+y="([\d.\-]+)"\s+height="([\d.]+)"', body
    )
    if rm:
        x, w, y, h = (float(g) for g in rm.groups())
        return (x, y, w, h)
    pm = re.search(
        r'<path d="M\s*([\d.]+)[ ,]+([\d.]+)\s*L\s*([\d.]+)[ ,]+([\d.]+)\s*'
        r"L\s*([\d.]+)[ ,]+([\d.]+)\s*L\s*([\d.]+)[ ,]+([\d.]+)\s*Z",
        body,
    )
    if pm:
        v = [float(g) for g in pm.groups()]
        xs, ys = [v[0], v[2], v[4], v[6]], [v[1], v[3], v[5], v[7]]
        return (min(xs), min(ys), max(xs) - min(xs), max(ys) - min(ys))
    return None


def extract(path):
    raw = open(path, encoding="utf-8", errors="replace").read()
    raw_light = re.sub(r'(xlink:href=")data:[^"]*"', r'\1about:blank"', raw)
    root = ET.fromstring(raw_light)

    vb = root.get("viewBox", "0 0 1 1").split()
    vw, vh = float(vb[2]), float(vb[3])

    clips = {}
    for m in re.finditer(r'<clipPath id="([^"]*)"[^>]*>(.*?)</clipPath>', raw_light, re.S):
        r = rect_of_body(m.group(2))
        if r:
            clips[m.group(1)] = r

    found = []

    def walk(el, ctm):
        if el.get("transform"):
            ctm = multiply(ctm, parse_transform(el.get("transform")))
        cp = el.get("clip-path")
        if cp and "url(#" in cp and any(tag(c) == "image" for c in el.iter()):
            cid = cp.split("#", 1)[1].rstrip(")")
            r = clips.get(cid)
            if r:
                x, y, w, h = r
                pts = [apply(ctm, x, y), apply(ctm, x + w, y), apply(ctm, x, y + h), apply(ctm, x + w, y + h)]
                xs, ys = [p[0] for p in pts], [p[1] for p in pts]
                found.append(
                    {
                        "x": min(xs), "y": min(ys),
                        "w": max(xs) - min(xs), "h": max(ys) - min(ys),
                    }
                )
        for c in el:
            walk(c, ctm)

    walk(root, [1.0, 0.0, 0.0, 1.0, 0.0, 0.0])

    cand = []
    for b in found:
        if b["w"] > vw * 0.9 and b["h"] > vh * 0.9:
            continue
        if b["w"] < vw * 0.08 or b["h"] < vh * 0.03:
            continue
        cand.append(b)

    def iou(a, b):
        ax2, ay2 = a["x"] + a["w"], a["y"] + a["h"]
        bx2, by2 = b["x"] + b["w"], b["y"] + b["h"]
        ix = max(0, min(ax2, bx2) - max(a["x"], b["x"]))
        iy = max(0, min(ay2, by2) - max(a["y"], b["y"]))
        inter = ix * iy
        if inter == 0:
            return 0.0
        return inter / (a["w"] * a["h"] + b["w"] * b["h"] - inter)

    kept = []
    for c in sorted(cand, key=lambda d: -(d["w"] * d["h"])):
        if any(iou(c, k) > 0.55 for k in kept):
            continue
        kept.append(c)

    # Real windows repeat at one size; decorations and stray cut-outs do not.
    # Keep the largest size cluster rather than trying to classify each rect.
    from collections import Counter

    def size_key(d):
        return (round(d["w"]), round(d["h"]))

    counts = Counter(size_key(c) for c in kept)
    if counts:
        best = counts.most_common(1)[0][0]
        clustered = [
            c for c in kept
            if abs(round(c["w"]) - best[0]) <= 4 and abs(round(c["h"]) - best[1]) <= 4
        ]
        # Merge clusters that are close enough to be the same window type.
        if len(clustered) >= 2:
            kept = clustered

    kept.sort(key=lambda d: (d["y"], d["x"]))

    return {"viewBox": {"w": vw, "h": vh}, "windows": kept}


def main():
    manifest = {}
    for layout in ("ClassicStrip", "Grid", "BigGrid"):
        d = os.path.join(SRC, layout)
        for name in sorted(os.listdir(d)):
            if not name.endswith(".svg"):
                continue
            key = f"{layout}/{name}"
            info = extract(os.path.join(d, name))
            vw, vh = info["viewBox"]["w"], info["viewBox"]["h"]

            if key in OVERRIDES:
                wins = [
                    {"x": round(fx * vw, 2), "y": round(fy * vh, 2),
                     "w": round(fw * vw, 2), "h": round(fh * vh, 2)}
                    for fx, fy, fw, fh in OVERRIDES[key]
                ]
                info["windows"] = wins
                print(f"{key}: {len(wins)} windows (override)")
            else:
                print(f"{key}: {len(info['windows'])} windows")

            info["windows"] = [
                {
                    **w,
                    "pct": {
                        "left": round(w["x"] / vw * 100, 3),
                        "top": round(w["y"] / vh * 100, 3),
                        "width": round(w["w"] / vw * 100, 3),
                        "height": round(w["h"] / vh * 100, 3),
                    },
                }
                for w in info["windows"]
            ]
            manifest[key] = info

    with open(OUT, "w", encoding="utf-8") as fh:
        json.dump(manifest, fh, indent=1)
    print(f"\nwrote {OUT}")


if __name__ == "__main__":
    main()
