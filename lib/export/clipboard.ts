import type { CapturedShot } from "../camera/types.ts";
import {
  canvasToBlob,
  renderStrip,
  type StripRenderConfig,
} from "../strip/render.ts";

/** A user-facing message the result step can turn into a toast. */
export class ExportError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ExportError";
  }
}

export async function copyToClipboard(
  config: StripRenderConfig,
  shots: readonly CapturedShot[],
): Promise<void> {
  const canvas = await renderStrip(config, shots, 2);
  const blob = await canvasToBlob(canvas, "image/png");
  return copyBlobToClipboard(blob);
}

/**
 * Put a rendered strip on the clipboard.
 *
 * `ClipboardItem` only exists in secure contexts on recent browsers, and even
 * there the write can be denied. Both cases throw a message the UI can show.
 */
export async function copyBlobToClipboard(blob: Blob): Promise<void> {
  if (
    typeof ClipboardItem === "undefined" ||
    typeof navigator.clipboard?.write !== "function"
  ) {
    throw new ExportError(
      "Copying images isn't supported in this browser. Download or share the strip instead.",
    );
  }

  try {
    await navigator.clipboard.write([
      new ClipboardItem({ [blob.type || "image/png"]: blob }),
    ]);
  } catch {
    throw new ExportError(
      "The clipboard blocked the image. Allow clipboard access, or download the strip instead.",
    );
  }
}
