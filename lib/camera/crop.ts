import {
  drawOrientedVideoFrame,
  NO_ORIENTATION,
  type CameraOrientation,
} from "./orientation.ts";
import type { CapturedShot } from "./types.ts";

/** Capture target aspect. Every shot is a 4:3 landscape frame. */
export const CAPTURE_ASPECT = 4 / 3;

const TARGET_WIDTH = 1280;
const TARGET_HEIGHT = 960;

export type CropRect = { sx: number; sy: number; sw: number; sh: number };

/**
 * The largest centered 4:3 rectangle inside a source of the given size.
 *
 * This is a "cover" crop: it keeps the middle of the frame and trims the
 * longer edge, so a 16:9 webcam is cropped at the sides rather than letterboxed.
 */
export function coverCropRect(
  sourceWidth: number,
  sourceHeight: number,
  aspect: number = CAPTURE_ASPECT,
): CropRect {
  const sourceAspect = sourceWidth / sourceHeight;

  if (sourceAspect > aspect) {
    // Wider than 4:3 — trim the sides.
    const sw = Math.round(sourceHeight * aspect);
    return { sx: Math.round((sourceWidth - sw) / 2), sy: 0, sw, sh: sourceHeight };
  }

  // Taller than 4:3 — trim top and bottom.
  const sh = Math.round(sourceWidth / aspect);
  return { sx: 0, sy: Math.round((sourceHeight - sh) / 2), sw: sourceWidth, sh };
}

/**
 * Grab the current video frame as a 4:3 canvas, then snapshot it.
 *
 * The only possible correction is the shared orientation decision: the preview
 * uses the exact same helper, so the photo always matches what was on screen.
 */
export function captureFrame(
  video: HTMLVideoElement,
  orientation: CameraOrientation = NO_ORIENTATION,
): CapturedShot {
  const width = video.videoWidth;
  const height = video.videoHeight;
  if (!width || !height) {
    throw new Error("The camera frame isn’t ready yet.");
  }

  const crop = coverCropRect(width, height);

  const canvas = document.createElement("canvas");
  canvas.width = TARGET_WIDTH;
  canvas.height = TARGET_HEIGHT;

  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Could not get a drawing context.");

  ctx.imageSmoothingQuality = "high";
  drawOrientedVideoFrame(
    ctx,
    video,
    crop,
    { x: 0, y: 0, width: TARGET_WIDTH, height: TARGET_HEIGHT },
    orientation.flip,
  );

  return { canvas, url: canvas.toDataURL("image/jpeg", 0.92) };
}
