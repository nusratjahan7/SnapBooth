import type { CapturedShot } from "../camera/types.ts";
import {
  canvasToBlob,
  createCanvas2D,
  renderStrip,
  type Canvas2D,
  type StripRenderConfig,
} from "../strip/render.ts";
import { downloadBlob, ensureExtension } from "./download.ts";

/**
 * A 4×6in print at 300 DPI: 1200 × 1800 portrait, holding two identical strips
 * side by side (a 1:3 strip) or one centered strip for wider frames, with a
 * safe margin around everything.
 */
export const PRINT_SHEET = {
  width: 1200,
  height: 1800,
  dpi: 300,
  /** 0.25in safe margin on every edge. */
  margin: 75,
  /** Space between two 1:3 strips. */
  gutter: 48,
  background: "#ffffff",
} as const;

function isClassicStrip(width: number, height: number): boolean {
  return Math.abs(width / height - 1 / 3) < 0.02;
}

function composePrintSheet(strip: Canvas2D): Canvas2D {
  const { width, height, margin, gutter, background } = PRINT_SHEET;
  const sheet = createCanvas2D(width, height);
  const ctx = sheet.getContext("2d");
  if (!ctx) throw new Error("Could not get a 2D context for the print sheet.");

  ctx.fillStyle = background;
  ctx.fillRect(0, 0, width, height);
  if (!strip.width || !strip.height) return sheet;

  const innerWidth = width - margin * 2;
  const innerHeight = height - margin * 2;

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";

  if (isClassicStrip(strip.width, strip.height)) {
    // Two copies side by side, both fitted inside their own column.
    const columnWidth = (innerWidth - gutter) / 2;
    const scale = Math.min(
      columnWidth / strip.width,
      innerHeight / strip.height,
    );
    const drawWidth = strip.width * scale;
    const drawHeight = strip.height * scale;
    const y = (height - drawHeight) / 2;
    const leftX = margin + (columnWidth - drawWidth) / 2;
    const rightX =
      margin + columnWidth + gutter + (columnWidth - drawWidth) / 2;

    ctx.drawImage(strip, leftX, y, drawWidth, drawHeight);
    ctx.drawImage(strip, rightX, y, drawWidth, drawHeight);
  } else {
    // Wider frames sit as a single centered print.
    const scale = Math.min(
      innerWidth / strip.width,
      innerHeight / strip.height,
    );
    const drawWidth = strip.width * scale;
    const drawHeight = strip.height * scale;
    const x = (width - drawWidth) / 2;
    const y = (height - drawHeight) / 2;
    ctx.drawImage(strip, x, y, drawWidth, drawHeight);
  }

  return sheet;
}

/** Render the selected frame once, then lay it out on the 4×6 sheet. */
export async function makePrintSheet(
  config: StripRenderConfig,
  shots: readonly CapturedShot[],
  scale = 2,
): Promise<Canvas2D> {
  const strip = await renderStrip(config, shots, scale);
  return composePrintSheet(strip);
}

export async function downloadPrintSheet(
  config: StripRenderConfig,
  shots: readonly CapturedShot[],
  filename: string,
): Promise<void> {
  const sheet = await makePrintSheet(config, shots);
  const blob = await canvasToBlob(sheet, "image/png");
  downloadBlob(blob, ensureExtension(filename, "png"));
}
