import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { createCanvas, loadImage } from "@napi-rs/canvas";

/**
 * The experience cards only need the frame artwork at ~132 CSS px. Build tiny
 * PNG thumbnails so the full multi-megabyte SVGs stay on the frame step.
 */
const THUMBS = [
  { id: "big-grid-big1", src: "frames-opt/BigGrid/big1.svg", aspect: 0.5625 },
  { id: "grid-grid1", src: "frames-opt/Grid/grid1.svg", aspect: 0.8 },
  { id: "classic-frame1", src: "frames-opt/ClassicStrip/frame1.svg", aspect: 0.33333 },
];

const HEIGHT = 264; // 2× the 132px display height
const OUT = "public/frames-thumb";
mkdirSync(OUT, { recursive: true });

for (const thumb of THUMBS) {
  const image = await loadImage(join("public", thumb.src));
  const width = Math.round(HEIGHT * thumb.aspect);
  const canvas = createCanvas(width, HEIGHT);
  const ctx = canvas.getContext("2d");
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(image, 0, 0, width, HEIGHT);
  writeFileSync(join(OUT, `${thumb.id}.png`), canvas.encodeSync("png"));
  console.log(`${thumb.id}.png ${width}×${HEIGHT}`);
}
