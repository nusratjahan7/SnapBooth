import { coverCropRect } from "../camera/crop.ts";
import { applyLook } from "../filters/pipeline.ts";
import { DEFAULT_LOOK, type Look } from "../filters/types.ts";
import { canvasToBlob, createCanvas2D } from "../strip/render.ts";

/** Frames travel over WebRTC data channels, so keep them small and uniform. */
export const FRAME_WIDTH = 640;
export const FRAME_HEIGHT = 480;
export const FRAME_QUALITY = 0.9;
export const FRAME_MIME = "image/jpeg";

export type CapturedFrame = {
  bytes: Uint8Array;
  width: number;
  height: number;
};

/**
 * Grab the current video frame at 640×480, apply this device's own filter, and
 * encode it as JPEG 0.9. Every device composes from these exact bytes (including
 * its own frame), so the combined strip is built from identical inputs.
 */
export async function captureVideoFrame(
  video: HTMLVideoElement,
  look: Look = DEFAULT_LOOK,
  zoom = 1,
): Promise<CapturedFrame | null> {
  if (!video.videoWidth || !video.videoHeight || video.readyState < 2) {
    return null;
  }

  const base = coverCropRect(
    video.videoWidth,
    video.videoHeight,
    FRAME_WIDTH / FRAME_HEIGHT,
  );
  const safeZoom = Math.max(0.5, Math.min(2, zoom));
  let { sx, sy, sw, sh } = base;
  if (safeZoom !== 1) {
    const nextWidth = sw / safeZoom;
    const nextHeight = sh / safeZoom;
    sx += (sw - nextWidth) / 2;
    sy += (sh - nextHeight) / 2;
    sw = nextWidth;
    sh = nextHeight;
  }

  const canvas = createCanvas2D(FRAME_WIDTH, FRAME_HEIGHT);
  const context = canvas.getContext("2d");
  if (!context) return null;

  context.imageSmoothingEnabled = true;
  context.imageSmoothingQuality = "high";
  context.drawImage(
    video,
    sx,
    sy,
    sw,
    sh,
    0,
    0,
    FRAME_WIDTH,
    FRAME_HEIGHT,
  );

  const identity =
    look.filter === "original" &&
    look.brightness === 0 &&
    look.contrast === 0 &&
    !look.softSkin &&
    !look.vignette;

  if (!identity) {
    const image = context.getImageData(0, 0, FRAME_WIDTH, FRAME_HEIGHT);
    const graded = applyLook(image.data, FRAME_WIDTH, FRAME_HEIGHT, look);
    context.putImageData(
      new ImageData(graded, FRAME_WIDTH, FRAME_HEIGHT),
      0,
      0,
    );
  }

  const blob = await canvasToBlob(canvas, FRAME_MIME, FRAME_QUALITY);
  const bytes = new Uint8Array(await blob.arrayBuffer());
  return { bytes, width: FRAME_WIDTH, height: FRAME_HEIGHT };
}
