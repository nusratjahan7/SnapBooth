"use client";

import { useEffect, useRef } from "react";
import { coverCropRect } from "@/lib/camera/crop";
import {
  drawOrientedVideoFrame,
  type CameraOrientation,
} from "@/lib/camera/orientation";
import { cn } from "@/lib/utils";

const PREVIEW_WIDTH = 640;
const PREVIEW_HEIGHT = 480;
const PREVIEW_FPS = 30;

type CameraStageProps = {
  videoRef: React.RefObject<HTMLVideoElement | null>;
  /** Shared stream orientation decision used by preview and capture. */
  orientation: CameraOrientation;
  /** Big number shown during the countdown, or null between shots. */
  countdown: number | null;
  /** White flash right after the shutter. */
  flaring?: boolean;
  /** Short label, e.g. "Shot 3 of 4". */
  caption?: string;
  children?: React.ReactNode;
};

/**
 * Paint the live frames onto a canvas using the same crop + orientation helper
 * as `captureFrame`. This keeps the preview and final photo identical, and
 * means no transform is ever applied to the <video> or its ancestors.
 */
function usePreviewCanvas(
  videoRef: React.RefObject<HTMLVideoElement | null>,
  canvasRef: React.RefObject<HTMLCanvasElement | null>,
  orientation: CameraOrientation,
) {
  useEffect(() => {
    let frame = 0;
    let last = 0;

    const draw = (time: number) => {
      frame = requestAnimationFrame(draw);
      if (time - last < 1000 / PREVIEW_FPS) return;
      last = time;

      const video = videoRef.current;
      const canvas = canvasRef.current;
      if (
        !video ||
        !canvas ||
        video.readyState < 2 ||
        !video.videoWidth ||
        !video.videoHeight
      ) {
        return;
      }

      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      const crop = coverCropRect(
        video.videoWidth,
        video.videoHeight,
        PREVIEW_WIDTH / PREVIEW_HEIGHT,
      );

      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      drawOrientedVideoFrame(
        ctx,
        video,
        crop,
        { x: 0, y: 0, width: PREVIEW_WIDTH, height: PREVIEW_HEIGHT },
        orientation.flip,
      );
    };

    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, [videoRef, canvasRef, orientation.flip]);
}

export function CameraStage({
  videoRef,
  orientation,
  countdown,
  flaring = false,
  caption,
  children,
}: CameraStageProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  usePreviewCanvas(videoRef, canvasRef, orientation);

  return (
    <div className="relative overflow-hidden border border-line-strong bg-ink">
      <div className="relative aspect-[4/3] w-full">
        {/* The stream source stays invisible; the canvas is what the user sees. */}
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted
          aria-hidden="true"
          tabIndex={-1}
          className="pointer-events-none absolute size-px opacity-0"
        />

        <canvas
          ref={canvasRef}
          width={PREVIEW_WIDTH}
          height={PREVIEW_HEIGHT}
          role="img"
          aria-label="Live camera preview"
          data-facing-mode={orientation.facingMode ?? ""}
          data-device-id={orientation.deviceId ?? ""}
          data-stream-flip={orientation.flip ? "true" : "false"}
          className="size-full"
        />

        {/* Soft vignette so the countdown reads over any scene. */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_45%,rgba(42,39,36,0.35)_100%)]"
        />

        {countdown !== null ? (
          <div
            role="status"
            aria-live="assertive"
            aria-atomic="true"
            className="pointer-events-none absolute inset-0 grid place-items-center"
          >
            <span
              key={countdown}
              className="animate-[countdown-pop_0.7s_cubic-bezier(0.22,1,0.36,1)] font-display text-[clamp(5rem,18vw,9rem)] leading-none font-semibold text-paper drop-shadow-[0_10px_40px_rgba(42,39,36,0.55)]"
            >
              {countdown}
            </span>
          </div>
        ) : null}

        <div
          aria-hidden="true"
          className={cn(
            "pointer-events-none absolute inset-0 bg-paper opacity-0",
            flaring && "animate-[shutter-flash_0.42s_ease-out]",
          )}
        />

        {children}

        {caption ? (
          <p className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-ink/75 to-transparent px-4 pt-8 pb-3 text-[0.56rem] font-semibold tracking-[0.26em] text-paper uppercase">
            {caption}
          </p>
        ) : null}
      </div>
    </div>
  );
}

/** Ask the browser's video element to keep playing if it ever stalls. */
export function useResumeVideo(
  videoRef: React.RefObject<HTMLVideoElement | null>,
  active: boolean,
) {
  useEffect(() => {
    if (!active) return;
    const video = videoRef.current;
    if (!video) return;

    const resume = () => {
      if (video.paused && video.srcObject) {
        void video.play().catch(() => {});
      }
    };

    video.addEventListener("pause", resume);
    document.addEventListener("visibilitychange", resume);
    return () => {
      video.removeEventListener("pause", resume);
      document.removeEventListener("visibilitychange", resume);
    };
  }, [videoRef, active]);
}
