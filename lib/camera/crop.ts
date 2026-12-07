import type { CapturedShot } from "@/lib/camera/types";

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
 * The frame is drawn as-is (never flipped), so photos are un-mirrored even
 * though the live preview is mirrored for a natural selfie feel on the video.
 */
export function captureFrame(video: HTMLVideoElement): CapturedShot {
  const width = video.videoWidth;
  const height = video.videoHeight;
  if (!width || !height) {
    throw new Error("The camera frame isn’t ready yet.");
  }

  const { sx, sy, sw, sh } = coverCropRect(width, height);

  const canvas = document.createElement("canvas");
  canvas.width = TARGET_WIDTH;
  canvas.height = TARGET_HEIGHT;

  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Could not get a drawing context.");

  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(video, sx, sy, sw, sh, 0, 0, TARGET_WIDTH, TARGET_HEIGHT);

  return { canvas, url: canvas.toDataURL("image/jpeg", 0.92) };
}
