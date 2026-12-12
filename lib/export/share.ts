import type { CapturedShot } from "../camera/types.ts";
import {
  canvasToBlob,
  renderStrip,
  type StripRenderConfig,
} from "../strip/render.ts";
import { downloadBlob, ensureExtension } from "./download.ts";

export type ShareResult = "shared" | "downloaded" | "cancelled";

export type ShareOptions = {
  filename: string;
  title?: string;
  text?: string;
};

function isAbort(error: unknown): boolean {
  return error instanceof Error && error.name === "AbortError";
}

function shareData(file: File, options: ShareOptions): ShareData | null {
  if (typeof navigator === "undefined" || typeof navigator.share !== "function") {
    return null;
  }

  const data: ShareData = {
    files: [file],
    title: options.title,
    text: options.text,
  };

  try {
    if (
      typeof navigator.canShare !== "function" ||
      !navigator.canShare(data)
    ) {
      return null;
    }
  } catch {
    return null;
  }

  return data;
}

/**
 * Share the rendered strip with the platform sheet (Web Share API Level 2).
 *
 * Falls back to a normal download wherever files can't be shared — desktop
 * browsers, older iOS, or a denied share. A user cancelling the sheet is not an
 * error and doesn't trigger the fallback.
 */
export async function shareFile(
  config: StripRenderConfig,
  shots: readonly CapturedShot[],
  options: ShareOptions,
): Promise<ShareResult> {
  const canvas = await renderStrip(config, shots, 2);
  const blob = await canvasToBlob(canvas, "image/png");
  return shareBlob(blob, options);
}

export async function shareBlob(
  blob: Blob,
  options: ShareOptions,
): Promise<ShareResult> {
  const filename = ensureExtension(options.filename, "png");

  if (typeof File !== "undefined") {
    const file = new File([blob], filename, { type: blob.type });
    const data = shareData(file, options);
    if (data) {
      try {
        await navigator.share(data);
        return "shared";
      } catch (error) {
        if (isAbort(error)) return "cancelled";
        // A denied/failed share should still leave the visitor with the file.
      }
    }
  }

  downloadBlob(blob, filename);
  return "downloaded";
}
