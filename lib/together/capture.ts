import { coverCropRect } from "../camera/crop.ts";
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
 * Grab the current video frame at 640×480 and encode it as JPEG 0.9.
 *
 * Every device composes from these exact bytes (including its own frame), so
 * the combined strip is built from identical inputs everywhere.
 */
export async function captureVideoFrame(
  video: HTMLVideoElement,
): Promise<CapturedFrame | null> {
  if (!video.videoWidth || !video.videoHeight || video.readyState < 2) {
    return null;
  }

  const crop = coverCropRect(
    video.videoWidth,
    video.videoHeight,
    FRAME_WIDTH / FRAME_HEIGHT,
  );

  const canvas = createCanvas2D(FRAME_WIDTH, FRAME_HEIGHT);
  const context = canvas.getContext("2d");
  if (!context) return null;

  context.imageSmoothingEnabled = true;
  context.imageSmoothingQuality = "high";
  context.drawImage(
    video,
    crop.sx,
    crop.sy,
    crop.sw,
    crop.sh,
    0,
    0,
    FRAME_WIDTH,
    FRAME_HEIGHT,
  );

  const blob = await canvasToBlob(canvas, FRAME_MIME, FRAME_QUALITY);
  const bytes = new Uint8Array(await blob.arrayBuffer());
  return { bytes, width: FRAME_WIDTH, height: FRAME_HEIGHT };
}
