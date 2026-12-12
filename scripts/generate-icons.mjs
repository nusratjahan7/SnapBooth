import { mkdirSync, writeFileSync } from "node:fs";
import { createCanvas } from "@napi-rs/canvas";

const OUT = "public/icons";
mkdirSync(OUT, { recursive: true });

const INK = "#2a2724";
const PAPER = "#f6f1ea";
const BRAND = "#9c5a3c";

function icon(size, { maskable = false } = {}) {
  const canvas = createCanvas(size, size);
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = INK;
  ctx.fillRect(0, 0, size, size);

  // Keep the mark inside the maskable safe zone (80% of the canvas).
  const scale = maskable ? 0.66 : 0.82;
  const mark = size * scale;
  const x = (size - mark) / 2;
  const y = (size - mark) / 2;

  const bodyX = x + mark * 0.1;
  const bodyY = y + mark * 0.24;
  const bodyW = mark * 0.8;
  const bodyH = mark * 0.52;
  const radius = mark * 0.1;

  ctx.fillStyle = PAPER;
  ctx.beginPath();
  ctx.roundRect(bodyX, bodyY, bodyW, bodyH, radius);
  ctx.fill();

  // Lens.
  const cx = x + mark * 0.5;
  const cy = bodyY + bodyH / 2;
  const lens = mark * 0.17;
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.arc(cx, cy, lens, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = BRAND;
  ctx.beginPath();
  ctx.arc(cx, cy, lens * 0.62, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PAPER;
  ctx.beginPath();
  ctx.arc(cx - lens * 0.18, cy - lens * 0.18, lens * 0.18, 0, Math.PI * 2);
  ctx.fill();

  // Flash.
  ctx.fillStyle = BRAND;
  ctx.beginPath();
  ctx.roundRect(
    bodyX + bodyW * 0.72,
    bodyY + bodyH * 0.16,
    mark * 0.11,
    mark * 0.07,
    mark * 0.02,
  );
  ctx.fill();

  return canvas.encodeSync("png");
}

writeFileSync(`${OUT}/icon-192.png`, icon(192));
writeFileSync(`${OUT}/icon-512.png`, icon(512));
writeFileSync(`${OUT}/icon-maskable-512.png`, icon(512, { maskable: true }));
writeFileSync(`${OUT}/apple-touch-icon.png`, icon(180));
console.log("Wrote PWA icons to public/icons");
