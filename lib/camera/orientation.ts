/**
 * Camera orientation — the one place a stream-level mirror correction may live.
 *
 * Most browsers hand back unmirrored front-camera frames. Apple's camera
 * pipeline (iOS and Safari) can hand back a horizontally mirrored stream; when
 * that happens we correct it here so the canvas preview and the captured photo
 * stay identical. No CSS transform is ever applied to the <video>.
 */

export type CameraOrientation = {
  facingMode: string | null;
  deviceId: string | null;
  /** True when incoming frames are mirrored and must be flipped while drawing. */
  flip: boolean;
};

export const NO_ORIENTATION: CameraOrientation = {
  facingMode: null,
  deviceId: null,
  flip: false,
};

/** Safari/macOS Safari or any browser on an Apple mobile device. */
export function isAppleCameraPlatform(ua: string): boolean {
  if (!ua) return false;
  if (/iPhone|iPad|iPod/.test(ua)) return true;

  const safari = /Safari\//.test(ua);
  const otherEngine = /(Chrome|Chromium|CriOS|FxiOS|Edg|OPR|Android)/.test(ua);
  return safari && !otherEngine;
}

function isFrontFacing(settings: MediaTrackSettings, label: string): boolean {
  if (settings.facingMode === "user") return true;
  if (settings.facingMode === "environment") return false;
  return /front|user|facetime|内建/i.test(label);
}

/**
 * Decide whether this specific stream needs the single orientation correction.
 *
 * A non-standard `mirror` track setting wins when a driver exposes it.
 * Otherwise the known Apple + front-camera combination is corrected; every
 * other browser is left untouched so unmirrored streams stay unmirrored.
 */
export function resolveCameraOrientation(
  settings: MediaTrackSettings,
  label = "",
  userAgent = typeof navigator !== "undefined" ? navigator.userAgent : "",
): CameraOrientation {
  const nativeMirror = (
    settings as MediaTrackSettings & { mirror?: unknown }
  ).mirror;

  const flip =
    typeof nativeMirror === "boolean"
      ? nativeMirror
      : isFrontFacing(settings, label) && isAppleCameraPlatform(userAgent);

  return {
    facingMode: settings.facingMode ?? null,
    deviceId: settings.deviceId ?? null,
    flip,
  };
}

type SourceRect = { sx: number; sy: number; sw: number; sh: number };
type DestRect = { x: number; y: number; width: number; height: number };

/**
 * Draw a video frame with the orientation decision applied.
 *
 * Both the live preview and `captureFrame` call this, so they can never
 * disagree. When `flip` is false this is a plain drawImage.
 */
export function drawOrientedVideoFrame(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  video: CanvasImageSource,
  source: SourceRect,
  dest: DestRect,
  flip: boolean,
): void {
  if (!flip) {
    ctx.drawImage(
      video,
      source.sx,
      source.sy,
      source.sw,
      source.sh,
      dest.x,
      dest.y,
      dest.width,
      dest.height,
    );
    return;
  }

  ctx.save();
  // Horizontal mirror about the destination rect. setTransform is used rather
  // than a scale/translate pair so the correction is explicit and atomic.
  ctx.setTransform(
    -1,
    0,
    0,
    1,
    dest.x * 2 + dest.width,
    dest.y,
  );
  ctx.drawImage(
    video,
    source.sx,
    source.sy,
    source.sw,
    source.sh,
    dest.x,
    dest.y,
    dest.width,
    dest.height,
  );
  ctx.restore();
}
