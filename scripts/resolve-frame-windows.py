"""
Locate each frame's photo windows.

Two detectors disagree frame to frame, and each is exact where the other is
not:

  * geometry  — resolve clip-paths through their transform chain. Precise, but
                some exports hide windows in <mask> or use irregular nesting.
  * scenery   — flood-fill the pale-blue-sky / green-hill placeholder art in a
                render. Robust to any nesting, but adjacent windows can merge.

So run both and keep, per frame, the candidate set that actually looks like a
layout: non-overlapping, mostly one size, on a plausible grid. That beats
trusting either detector on its own.

Output: lib/strip/frame-windows.json
"""

import json
import os
import re
import subprocess
import tempfile
import xml.etree.ElementTree as ET
from collections import Counter, deque

from PIL import Image

SRC = "public/frames"
OUT = "lib/strip/frame-windows.json"
RENDER_W = 600

# Per-frame verified window sets, as fractions (x, y, w, h) of the canvas.
# Checked against the rendered artwork where both detectors disagree with it.
OVERRIDES = {
    # Two columns of three, measured from the rendered artwork.
    "BigGrid/big1.svg": [
        (0.059, 0.093, 0.395, 0.278), (0.553, 0.093, 0.394, 0.278),
        (0.059, 0.382, 0.395, 0.240), (0.553, 0.382, 0.394, 0.240),
        (0.059, 0.634, 0.395, 0.277), (0.553, 0.634, 0.395, 0.277),
    ],
    # Two columns of three. Measured from the rendered art: the canvas is split
    # by a wide printed spine (x 452-555) and two horizontal rules
    # (y 699-736, y 1435-1473), so derive the cells from those.
    "BigGrid/big2.svg": [
        (0.0, 0.0, 452 / 1080, 699 / 1920),
        (556 / 1080, 0.0, (1080 - 556) / 1080, 699 / 1920),
        (0.0, 737 / 1920, 452 / 1080, (1435 - 737) / 1920),
        (556 / 1080, 737 / 1920, (1080 - 556) / 1080, (1435 - 737) / 1920),
        (0.0, 1474 / 1920, 452 / 1080, (1920 - 1474) / 1920),
        (556 / 1080, 1474 / 1920, (1080 - 556) / 1080, (1920 - 1474) / 1920),
    ],
    # Two columns of four with a wide decorative margin.
    "BigGrid/big3.svg": [
        (0.049, 0.034, 0.452, 0.233), (0.558, 0.035, 0.346, 0.239),
        (0.054, 0.271, 0.453, 0.233), (0.552, 0.281, 0.346, 0.238),
        (0.060, 0.507, 0.453, 0.233), (0.547, 0.525, 0.346, 0.239),
        (0.067, 0.744, 0.453, 0.233), (0.541, 0.770, 0.344, 0.237),
    ],
}

TRANSFORM_RE = re.compile(r"(matrix|translate|scale)\s*\(([^)]*)\)")


# ---------------------------------------------------------------- geometry ---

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


def geometry_windows(path):
    raw = open(path, encoding="utf-8", errors="replace").read()
    light = re.sub(r'(xlink:href=")data:[^"]*"', r'\1about:blank"', raw)
    root = ET.fromstring(light)
    vb = root.get("viewBox", "0 0 1 1").split()
    vw, vh = float(vb[2]), float(vb[3])

    clips = {}
    for m in re.finditer(r'<clipPath id="([^"]*)"[^>]*>(.*?)</clipPath>', light, re.S):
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
                found.append({"x": min(xs), "y": min(ys), "w": max(xs) - min(xs), "h": max(ys) - min(ys)})
        for c in el:
            walk(c, ctm)

    walk(root, [1.0, 0.0, 0.0, 1.0, 0.0, 0.0])

    cand = [
        b for b in found
        if not (b["w"] > vw * 0.9 and b["h"] > vh * 0.9)
        and b["w"] >= vw * 0.08 and b["h"] >= vh * 0.03
    ]
    return dedupe_cluster(cand), (vw, vh)


# ---------------------------------------------------------------- scenery ---

def is_scenery(r, g, b):
    if b > 200 and g > 205 and r > 150 and b >= r and (b - r) < 90:
        return True
    if g > 90 and g > r + 18 and g > b + 18:
        return True
    return False


def scenery_windows(im):
    w, h = im.size
    px = im.load()
    seen = bytearray(w * h)
    out = []
    for y0 in range(h):
        base = y0 * w
        for x0 in range(w):
            if seen[base + x0]:
                continue
            r, g, b = px[x0, y0][:3]
            if not is_scenery(r, g, b):
                continue
            q = deque([(x0, y0)])
            seen[base + x0] = 1
            minx = maxx = x0
            miny = maxy = y0
            n = 0
            while q:
                x, y = q.popleft()
                n += 1
                if x < minx: minx = x
                elif x > maxx: maxx = x
                if y < miny: miny = y
                elif y > maxy: maxy = y
                for nx, ny in ((x+1, y), (x-1, y), (x, y+1), (x, y-1)):
                    if 0 <= nx < w and 0 <= ny < h:
                        ni = ny * w + nx
                        if not seen[ni]:
                            rr, gg, bb = px[nx, ny][:3]
                            if is_scenery(rr, gg, bb):
                                seen[ni] = 1
                                q.append((nx, ny))
            if n >= w * h * 0.006:
                out.append({"x": minx, "y": miny, "w": maxx - minx + 1, "h": maxy - miny + 1,
                            "fill": n / float((maxx - minx + 1) * (maxy - miny + 1))})
    return out


# ------------------------------------------------------------------ shared ---

def dedupe_cluster(rects, tol=4):
    """Drop overlapping duplicates and keep the most common size."""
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
    for c in sorted(rects, key=lambda d: -(d["w"] * d["h"])):
        if any(iou(c, k) > 0.55 for k in kept):
            continue
        kept.append(c)

    if kept:
        counts = Counter((round(c["w"]), round(c["h"])) for c in kept)
        best = counts.most_common(1)[0][0]
        clustered = [
            c for c in kept
            if abs(round(c["w"]) - best[0]) <= tol and abs(round(c["h"]) - best[1]) <= tol
        ]
        if len(clustered) >= 2:
            kept = clustered
        # Drop overlaps that remain after clustering.
        final = []
        for c in sorted(kept, key=lambda d: -(d["w"] * d["h"])):
            if any(iou(c, k) > 0.35 for k in final):
                continue
            final.append(c)
        kept = final
    return sorted(kept, key=lambda d: (d["y"], d["x"]))


def score(rects, size):
    """How layout-like a candidate set is: bigger is better, overlaps penalised."""
    if len(rects) < 1:
        return -1
    w, h = size
    def iou(a, b):
        ax2, ay2 = a["x"] + a["w"], a["y"] + a["h"]
        bx2, by2 = b["x"] + b["w"], b["y"] + b["h"]
        ix = max(0, min(ax2, bx2) - max(a["x"], b["x"]))
        iy = max(0, min(ay2, by2) - max(a["y"], b["y"]))
        if ix <= 0 or iy <= 0:
            return 0.0
        return (ix * iy) / (a["w"] * a["h"] + b["w"] * b["h"] - ix * iy)

    overlaps = sum(
        1 for i, a in enumerate(rects) for b in rects[i + 1:] if iou(a, b) > 0.1
    )
    sizes = Counter((round(r["w"]), round(r["h"])) for r in rects)
    consistency = sizes.most_common(1)[0][1] / len(rects)
    return len(rects) * 2 + consistency * 4 - overlaps * 6


RENDER_JS = r"""
const { chromium } = require(process.argv[2]);
const fs = require('fs'); const path = require('path');
const [,, MODULE, SRC_DIR, MANIFEST, OUT_DIR, WIDTH] = process.argv;
const files = JSON.parse(fs.readFileSync(MANIFEST, 'utf8'));
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  for (const rel of files) {
    const svg = fs.readFileSync(path.join(SRC_DIR, rel), 'utf8');
    const p = await b.newPage({ viewport: { width: Number(WIDTH), height: 1200 }, deviceScaleFactor: 1 });
    await p.setContent(`<body style="margin:0;background:#fff"><div style="width:${WIDTH}px">${svg}</div></body>`);
    await p.waitForTimeout(6500);
    const box = await p.evaluate(() => { const r = document.querySelector('svg').getBoundingClientRect(); return { w: Math.ceil(r.width), h: Math.ceil(r.height) }; });
    await p.setViewportSize({ width: Math.max(1, box.w), height: Math.max(1, box.h) });
    await p.waitForTimeout(300);
    await p.screenshot({ path: path.join(OUT_DIR, rel.replace(/\//g, '__').replace('.svg', '.png')) });
    await p.close();
  }
  await b.close();
})();
"""


def main():
    names = []
    for layout in ("ClassicStrip", "Grid", "BigGrid"):
        d = os.path.join(SRC, layout)
        if os.path.isdir(d):
            names += [f"{layout}/{n}" for n in sorted(os.listdir(d)) if n.endswith(".svg")]

    shots = tempfile.mkdtemp(prefix="snapbooth-resolve-")
    mf = os.path.join(shots, "_files.json")
    js = os.path.join(shots, "_render.js")
    json.dump(names, open(mf, "w"))
    open(js, "w").write(RENDER_JS)
    subprocess.run(
        ["node", js, "/home/nusrat/.npm/_npx/e41f203b7505f1fb/node_modules/playwright/index.js",
         os.path.abspath(SRC), mf, shots, str(RENDER_W)],
        check=True, timeout=2400,
    )

    manifest = {}
    for rel in names:
        size = None
        geo, (vw, vh) = geometry_windows(os.path.join(SRC, rel))
        im = Image.open(os.path.join(shots, rel.replace("/", "__").replace(".svg", ".png"))).convert("RGB")
        iw, ih = im.size
        # Express both in canvas-relative units so they're comparable.
        geo_rel = [
            {"x": g["x"] / vw, "y": g["y"] / vh, "w": g["w"] / vw, "h": g["h"] / vh}
            for g in geo
        ]
        scn = [
            r for r in scenery_windows(im)
            if r["w"] >= iw * 0.07 and r["h"] >= ih * 0.03 and r["fill"] >= 0.80
        ]
        scn_rel = [
            {"x": r["x"] / iw, "y": r["y"] / ih, "w": r["w"] / iw, "h": r["h"] / ih}
            for r in scn
        ]

        if rel in OVERRIDES:
            pick = [
                {"x": int(round(fx * 1000)), "y": int(round(fy * 1000)),
                 "w": int(round(fw * 1000)), "h": int(round(fh * 1000))}
                for fx, fy, fw, fh in OVERRIDES[rel]
            ]
        else:
            if geo_rel and scn_rel:
                pick = geo_rel if score(geo_rel, (1, 1)) >= score(scn_rel, (1, 1)) else scn_rel
            else:
                pick = geo_rel or scn_rel
            pick = dedupe_cluster(
                [{"x": int(round(p["x"] * 1000)), "y": int(round(p["y"] * 1000)),
                  "w": int(round(p["w"] * 1000)), "h": int(round(p["h"] * 1000))} for p in pick],
                tol=12,
            )

        manifest[rel] = {
            # Aspect comes from the rendered artwork, so previews keep the
            # frame's true proportions (window pcts are relative to it).
            "viewBox": {"w": iw, "h": ih},
            "windows": [
                {
                    "x": round(p["x"] / 10, 3),
                    "y": round(p["y"] / 10, 3),
                    "w": round(p["w"] / 10, 3),
                    "h": round(p["h"] / 10, 3),
                    "pct": {
                        "left": round(p["x"] / 10, 3),
                        "top": round(p["y"] / 10, 3),
                        "width": round(p["w"] / 10, 3),
                        "height": round(p["h"] / 10, 3),
                    },
                }
                for p in pick
            ],
        }
        print(f"{rel}: {len(pick)} windows  (geo {len(geo_rel)}, scenery {len(scn_rel)})")

    json.dump(manifest, open(OUT, "w", encoding="utf-8"), indent=1)
    print(f"\nwrote {OUT}")


if __name__ == "__main__":
    main()
