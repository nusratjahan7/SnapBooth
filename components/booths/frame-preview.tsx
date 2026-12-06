import Image from "next/image";
import { cn } from "@/lib/utils";
import type { StripFrame } from "@/lib/strip/types";

type FramePreviewProps = {
  frame: StripFrame;
  /** Photo URLs, one per window. Missing entries render as placeholders. */
  photos?: (string | null)[];
  className?: string;
  /** Sizing hint for next/image. */
  sizes?: string;
  priority?: boolean;
};

/**
 * Paints a frame with photos dropped into its windows.
 *
 * The artwork is drawn first, then each photo is positioned over its window.
 * Photos sit on top so they cover the frame's placeholder scenery exactly, and
 * the window rectangles come from the extracted manifest — so this works
 * regardless of how a given export happens to nest its clip paths.
 */
export function FramePreview({
  frame,
  photos = [],
  className,
  sizes = "200px",
  priority = false,
}: FramePreviewProps) {
  return (
    <div
      className={cn("relative w-full overflow-hidden", className)}
      style={{ aspectRatio: String(frame.aspect) }}
    >
      <Image
        src={frame.src}
        alt=""
        fill
        sizes={sizes}
        priority={priority}
        unoptimized
        className="absolute inset-0 object-fill"
      />

      {frame.windows.map((win, index) => {
        const photo = photos[index] ?? null;
        return (
          <div
            key={index}
            className="absolute overflow-hidden"
            style={{
              left: `${win.x}%`,
              top: `${win.y}%`,
              width: `${win.w}%`,
              height: `${win.h}%`,
            }}
          >
            {photo ? (
              <Image
                src={photo}
                alt=""
                fill
                sizes={sizes}
                priority={priority && index === 0}
                className="object-cover"
              />
            ) : (
              <span
                aria-hidden="true"
                className="grid size-full place-items-center bg-tone-pink/70 text-[0.5rem] tracking-[0.2em] text-ink-soft/70 uppercase"
              >
                {String(index + 1).padStart(2, "0")}
              </span>
            )}
          </div>
        );
      })}
    </div>
  );
}
