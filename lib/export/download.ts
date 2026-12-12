import type { CapturedShot } from "../camera/types.ts";
import {
  canvasToBlob,
  renderStrip,
  type Canvas2D,
  type StripRenderConfig,
} from "../strip/render.ts";

/**
 * Browsers need the object URL to survive the download starting. Keeping it
 * briefly avoids breaking Safari/iOS, then it is revoked so the blob can be
 * collected.
 */
const URL_LIFETIME_MS = 30_000;

export function ensureExtension(filename: string, extension: string): string {
  const suffix = `.${extension.toLowerCase()}`;
  return filename.toLowerCase().endsWith(suffix)
    ? filename
    : `${filename}${suffix}`;
}

/** Save a Blob under a filename, revoking its temporary URL afterwards. */
export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.rel = "noopener";
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), URL_LIFETIME_MS);
}

async function downloadCanvasPng(
  canvas: Canvas2D,
  filename: string,
): Promise<void> {
  const blob = await canvasToBlob(canvas, "image/png");
  downloadBlob(blob, ensureExtension(filename, "png"));
}

export async function downloadPng(
  config: StripRenderConfig,
  shots: readonly CapturedShot[],
  filename: string,
): Promise<void> {
  const canvas = await renderStrip(config, shots, 2);
  await downloadCanvasPng(canvas, filename);
}

export async function downloadJpg(
  config: StripRenderConfig,
  shots: readonly CapturedShot[],
  filename: string,
  quality = 0.92,
): Promise<void> {
  const canvas = await renderStrip(config, shots, 2);
  const blob = await canvasToBlob(canvas, "image/jpeg", quality);
  downloadBlob(blob, ensureExtension(filename, "jpg"));
}
