"use client";

import { useEffect } from "react";
import { cn } from "@/lib/utils";

type CameraStageProps = {
  videoRef: React.RefObject<HTMLVideoElement | null>;
  /** Mirrored so the preview reads like a mirror; captures are not mirrored. */
  mirrored?: boolean;
  /** Big number shown during the countdown, or null between shots. */
  countdown: number | null;
  /** White flash right after the shutter. */
  flaring?: boolean;
  /** Short label, e.g. "Shot 3 of 4". */
  caption?: string;
  children?: React.ReactNode;
};

export function CameraStage({
  videoRef,
  mirrored = true,
  countdown,
  flaring = false,
  caption,
  children,
}: CameraStageProps) {
  return (
    <div className="relative overflow-hidden border border-line-strong bg-ink">
      <div className="relative aspect-[4/3] w-full">
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted
          aria-label="Live camera preview"
          className={cn(
            "size-full object-cover",
            mirrored && "-scale-x-100",
          )}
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
