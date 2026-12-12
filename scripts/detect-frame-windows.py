"""
Detect each frame's photo windows from its rendered artwork.

Every window in these exports is filled with the same placeholder scenery —
pale-blue sky over green hills — which is unlike any frame decoration. So mark
pixels that are scenery, then project that mask onto the axes: contiguous row
bands cross contiguous column bands, and each intersection is a window.

Projection beats flood-fill here because adjacent windows are separated by only
a hairline rule. Flood-fill leaks across those gaps and merges a whole column
into one blob, while projection finds the bands directly.

Output: lib/strip/frame-windows.json
"""

import json
import os
import shutil
import subprocess
import tempfile

from PIL import Image

SRC = "public/frames"
OUT = "lib/strip/frame-windows.json"
RENDER_W = 700
PLAYWRIGHT = os.environ.get(
    "PLAYWRIGHT_MODULE",
    os.path.join(os.getcwd(), "node_modules", "playwright", "index.js"),
)
CHROME = os.environ.get("CHROME_PATH") or shutil.which("google-chrome") or shutil.which("chromium") or "/usr/bin/google-chrome"

MIN_BAND_FRAC = 0.03      # ignore hairline noise bands
MIN_WIN_AREA_FRAC = 0.004
MIN_ROW_FILL = 0.55       # share of a band's span that must be scenery

RENDER_JS = r"""
const { chromium } = require(process.argv[2]);
const fs = require('fs'); const path = require('path');
const [,, MODULE, SRC_DIR, MANIFEST, OUT_DIR, WIDTH] = process.argv;
const files = JSON.parse(fs.readFileSync(MANIFEST, 'utf8'));
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME_PATH || '/usr/bin/google-chrome', args: ['--no-sandbox'] });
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


def is_scenery(r, g, b):
    if b > 200 and g > 205 and r > 150 and b >= r and (b - r) < 90:
        return True
    if g > 90 and g > r + 18 and g > b + 18:
        return True
    return False


def bands(flags, min_len):
    """Contiguous runs of truthy flags at least min_len long."""
    out = []
    start = None
    for i, f in enumerate(flags):
        if f and start is None:
            start = i
        elif not f and start is not None:
            if i - start >= min_len:
                out.append((start, i - 1))
            start = None
    if start is not None and len(flags) - start >= min_len:
        out.append((start, len(flags) - 1))
    return out


def detect(im):
    w, h = im.size
    px = im.load()

    # Mark scenery pixels once; both projections reuse the mask.
    mask = [[False] * w for _ in range(h)]
    for y in range(h):
        row = mask[y]
        for x in range(w):
            r, g, b = px[x, y][:3]
            if is_scenery(r, g, b):
                row[x] = True

    row_flag = [any(row) for row in mask]
    row_bands = bands(row_flag, int(h * 0.02))

    windows = []
    for y0, y1 in row_bands:
        if (y1 - y0 + 1) < h * MIN_BAND_FRAC:
            continue
        col_flag = [any(mask[y][x] for y in range(y0, y1 + 1)) for x in range(w)]
        col_bands = bands(col_flag, int(w * 0.04))
        for x0, x1 in col_bands:
            bw, bh = x1 - x0 + 1, y1 - y0 + 1
            if bw < w * 0.08 or bh < h * 0.02:
                continue
            # Count actual scenery inside the box; a real window is almost all
            # scenery, a coincidental overlap is not.
            inside = sum(
                1 for y in range(y0, y1 + 1) for x in range(x0, x1 + 1) if mask[y][x]
            )
            if inside / float(bw * bh) < MIN_ROW_FILL:
                continue
            if bw * bh < w * h * MIN_WIN_AREA_FRAC:
                continue
            windows.append({"x": x0, "y": y0, "w": bw, "h": bh})

    windows.sort(key=lambda r: (r["y"], r["x"]))
    return windows


def main():
    names = []
    for layout in ("ClassicStrip", "Grid", "BigGrid"):
        d = os.path.join(SRC, layout)
        if os.path.isdir(d):
            names += [f"{layout}/{n}" for n in sorted(os.listdir(d)) if n.endswith(".svg")]

    shots = tempfile.mkdtemp(prefix="snapbooth-detect-")
    mf = os.path.join(shots, "_files.json")
    js = os.path.join(shots, "_render.js")
    json.dump(names, open(mf, "w"))
    open(js, "w").write(RENDER_JS)
    subprocess.run(
        ["node", js, PLAYWRIGHT, os.path.abspath(SRC), mf, shots, str(RENDER_W)],
        check=True,
        timeout=2400,
        env={**os.environ, "CHROME_PATH": CHROME},
    )

    manifest = {}
    for rel in names:
        im = Image.open(os.path.join(shots, rel.replace("/", "__").replace(".svg", ".png"))).convert("RGB")
        w, h = im.size
        wins = detect(im)
        manifest[rel] = {
            "viewBox": {"w": w, "h": h},
            "windows": [
                {
                    **r,
                    "pct": {
                        "left": round(r["x"] / w * 100, 3),
                        "top": round(r["y"] / h * 100, 3),
                        "width": round(r["w"] / w * 100, 3),
                        "height": round(r["h"] / h * 100, 3),
                    },
                }
                for r in wins
            ],
        }
        print(f"{rel}: {len(wins)} windows")

    json.dump(manifest, open(OUT, "w", encoding="utf-8"), indent=1)
    print(f"\nwrote {OUT}")


if __name__ == "__main__":
    main()
