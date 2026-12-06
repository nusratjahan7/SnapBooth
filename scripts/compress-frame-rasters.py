"""
Re-encode the embedded rasters inside the optimized frame SVGs.

The decorative texture behind each frame is itself a big JPEG/PNG baked into
the SVG. We resize it down to the size it is actually drawn at, re-encode as
WebP, and swap the data URI. This keeps the artwork intact while cutting the
files from tens of megabytes to a sane size.
"""

import base64
import io
import json
import os
import re

from PIL import Image

SRC_DIR = "public/frames-opt"
WINDOWS = "lib/strip/frame-windows.json"
MAX_EDGE = 1400          # pixels on the long edge
WEBP_QUALITY = 82

IMAGE_RE = re.compile(r'(<image\b[^>]*?xlink:href=")data:image/(\w+);base64,([A-Za-z0-9+/=]+)(")')


def shrink_payload(kind: str, data: str) -> tuple[str, str]:
    """Return (new_mime, new_base64)."""
    raw = base64.b64decode(data)
    try:
        im = Image.open(io.BytesIO(raw))
    except Exception:
        return kind, data  # unreadable, leave alone

    im = im.convert("RGBA")
    w, h = im.size
    if max(w, h) > MAX_EDGE:
        scale = MAX_EDGE / max(w, h)
        im = im.resize((max(1, int(w * scale)), max(1, int(h * scale))), Image.LANCZOS)

    buf = io.BytesIO()
    im.save(buf, format="WEBP", quality=WEBP_QUALITY, method=6)
    out = buf.getvalue()
    # Only keep it if we actually shrank the payload.
    if len(out) >= len(raw):
        return kind, data
    return "webp", base64.b64encode(out).decode("ascii")


def main():
    total_before = total_after = 0
    for name in sorted(json.load(open(WINDOWS, encoding="utf-8"))):
        path = os.path.join(SRC_DIR, name)
        svg = open(path, encoding="utf-8", errors="replace").read()
        before = len(svg)

        def repl(m):
            mime, b64 = shrink_payload(m.group(2), m.group(3))
            return f"{m.group(1)}data:image/{mime};base64,{b64}{m.group(4)}"

        svg = IMAGE_RE.sub(repl, svg)
        with open(path, "w", encoding="utf-8") as fh:
            fh.write(svg)

        after = len(svg)
        total_before += before
        total_after += after
        print(f"{name}: {before/1024/1024:.1f} MB -> {after/1024:.0f} KB")

    print(f"\nTotal: {total_before/1024/1024:.0f} MB -> {total_after/1024/1024:.1f} MB")


if __name__ == "__main__":
    main()
