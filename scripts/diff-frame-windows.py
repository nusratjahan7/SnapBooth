"""
Locate the photo windows by diffing each frame before and after the
placeholder scenery was stripped.

The exports bury their windows in nested clip paths, so geometric parsing
produced overlapping, inconsistent rects. Alpha analysis fails too, because
each window is painted with paper-colour fill rather than being a hole.
But we do have two renders that differ in exactly one way: the windows hold
placeholder scenery in `public/frames`, and are bare in `public/frames-opt`.
Whatever pixels changed between the two is the window set — no guessing.

Output: lib/strip/frame-windows.json
"""

import json
import os
import subprocess
import tempfile
from collections import deque

from PIL import Image, ImageChops, ImageFilter

SRC = "public/frames"
OPT = "public/frames-opt"
OUT = "lib/strip/frame-windows.json"

VIEW_W = 700            # width we render at before diffing
DIFF_THRESHOLD = 26     # per-channel change that counts as "was scenery"
MIN_AREA_FRAC = 0.004
MIN_RECT_FILL = 0.82
MIN_SIDE_FRAC = 0.06


RENDER_JS = r"""
const { chromium } = require(process.argv[2]);
const http = require('http'); const fs = require('fs'); const path = require('path');
const [,, MODULE, SRC_DIR, MANIFEST, OUT_DIR, WIDTH] = process.argv;
const files = JSON.parse(fs.readFileSync(MANIFEST, 'utf8'));

const srv = http.createServer((req, res) => {
  const rel = decodeURIComponent(req.url.split('?')[0].slice(1));
  if (rel.startsWith('raw/')) {
    const p = path.join(SRC_DIR, rel.slice(4));
    if (!fs.existsSync(p)) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { 'Content-Type': 'image/svg+xml' });
    return fs.createReadStream(p).pipe(res);
  }
  res.writeHead(200, { 'Content-Type': 'text/html' });
  res.end(`<!doctype html><html><head><style>
    html,body{margin:0;padding:0;background:transparent}
    img{display:block}
  </style></head><body><img src="/raw/${rel}"></body></html>`);
});

(async () => {
  await new Promise((r) => srv.listen(4521, r));
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  for (const rel of files) {
    const p = await b.newPage({ viewport: { width: Number(WIDTH), height: 1600 }, deviceScaleFactor: 1 });
    await p.goto('http://localhost:4521/' + rel, { waitUntil: 'networkidle', timeout: 180000 });
    await p.waitForTimeout(2500);
    const box = await p.evaluate(() => {
      const img = document.querySelector('img');
      return { w: Math.ceil(img.naturalWidth), h: Math.ceil(img.naturalHeight) };
    });
    const scale = Number(WIDTH) / box.w;
    await p.setViewportSize({ width: Number(WIDTH), height: Math.ceil(box.h * scale) });
    await p.waitForTimeout(400);
    const name = rel.replace(/\//g, '__').replace(/\.svg$/, '.png');
    await p.screenshot({ path: path.join(OUT_DIR, name), omitBackground: true });
    await p.close();
  }
  await b.close(); srv.close();
})();
"""


def render(src_dir, label, names, out_root):
    out_dir = os.path.join(out_root, label)
    os.makedirs(out_dir, exist_ok=True)
    mf = os.path.join(out_dir, "_files.json")
    js = os.path.join(out_dir, "_render.js")
    json.dump(names, open(mf, "w"))
    open(js, "w").write(RENDER_JS)
    subprocess.run(
        [
            "node", js,
            "/home/nusrat/.npm/_npx/e41f203b7505f1fb/node_modules/playwright/index.js",
            os.path.abspath(src_dir), mf, out_dir, str(VIEW_W),
        ],
        check=True, timeout=1800,
    )
    return out_dir


def components(mask, w, h):
    seen = bytearray(w * h)
    px = mask.load()
    out = []
    for y0 in range(h):
        base = y0 * w
        for x0 in range(w):
            if seen[base + x0] or px[x0, y0] == 0:
                continue
            q = deque([(x0, y0)])
            seen[base + x0] = 1
            minx = maxx = x0
            miny = maxy = y0
            area = 0
            while q:
                x, y = q.popleft()
                area += 1
                if x < minx: minx = x
                elif x > maxx: maxx = x
                if y < miny: miny = y
                elif y > maxy: maxy = y
                for nx, ny in ((x+1, y), (x-1, y), (x, y+1), (x, y-1)):
                    if 0 <= nx < w and 0 <= ny < h:
                        ni = ny * w + nx
                        if not seen[ni] and px[nx, ny]:
                            seen[ni] = 1
                            q.append((nx, ny))
            out.append({"x": minx, "y": miny, "w": maxx - minx + 1, "h": maxy - miny + 1, "area": area})
    return out


def main():
    names = []
    for layout in ("ClassicStrip", "Grid", "BigGrid"):
        d = os.path.join(OPT, layout)
        if os.path.isdir(d):
            names += [f"{layout}/{n}" for n in sorted(os.listdir(d)) if n.endswith(".svg")]

    tmp = tempfile.mkdtemp(prefix="snapbooth-diff-")
    a_dir = render(SRC, "before", names, tmp)
    b_dir = render(OPT, "after", names, tmp)

    manifest = {}
    for rel in names:
        fn = rel.replace("/", "__").replace(".svg", ".png")
        before = Image.open(os.path.join(a_dir, fn)).convert("RGB")
        after = Image.open(os.path.join(b_dir, fn)).convert("RGB")
        if before.size != after.size:
            after = after.resize(before.size, Image.LANCZOS)

        diff = ImageChops.difference(before, after).convert("L")
        # Fine texture (paper grain, noise) fragments the mask into thousands of
        # islands. Blurring consolidates each window into one blob.
        diff = diff.filter(ImageFilter.GaussianBlur(3))
        mask = diff.point(lambda v: 255 if v > DIFF_THRESHOLD else 0)
        w, h = before.size

        regions = components(mask, w, h)
        windows = []
        for r in regions:
            if r["w"] < w * MIN_SIDE_FRAC or r["h"] < h * MIN_SIDE_FRAC:
                continue
            if r["area"] < w * h * MIN_AREA_FRAC:
                continue
            if r["area"] / float(r["w"] * r["h"]) < MIN_RECT_FILL:
                continue
            windows.append(r)
        windows.sort(key=lambda r: (r["y"], r["x"]))

        manifest[rel] = {
            "viewBox": {"w": w, "h": h},
            "windows": [
                {
                    "x": r["x"], "y": r["y"], "w": r["w"], "h": r["h"],
                    "pct": {
                        "left": round(r["x"] / w * 100, 3),
                        "top": round(r["y"] / h * 100, 3),
                        "width": round(r["w"] / w * 100, 3),
                        "height": round(r["h"] / h * 100, 3),
                    },
                }
                for r in windows
            ],
        }
        print(f"{rel}: {len(windows)} windows ({len(regions)} regions)")

    json.dump(manifest, open(OUT, "w", encoding="utf-8"), indent=1)
    print(f"\nwrote {OUT}")


if __name__ == "__main__":
    main()
