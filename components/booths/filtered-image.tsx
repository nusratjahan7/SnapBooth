"use client";

import { useEffect, useState } from "react";
import { useDebouncedLook } from "@/lib/filters/use-debounced-look";
import type { Look } from "@/lib/filters/types";
import { cn } from "@/lib/utils";

type FilteredImageProps = {
  /** The untouched capture. Never mutated. */
  source: HTMLCanvasElement;
  look: Look;
  alt: string;
  className?: string;
  /** Shown until the first grade lands; usually the unfiltered capture. */
  fallbackUrl?: string;
};

/**
 * Draws one capture through the current look.
 *
 * The pixels are graded off-thread and returned as a URL; the original capture
 * canvas is only ever read. While a new grade is in flight we keep showing the
 * previous one (or the unfiltered original on first paint), so dragging a
 * slider never flickers back to a blank frame.
 */
export function FilteredImage({
  source,
  look,
  alt,
  className,
  fallbackUrl,
}: FilteredImageProps) {
  const [url, setUrl] = useState<string | null>(fallbackUrl ?? null);
  // Slider drags settle here first, so the worker never sees every keystroke.
  const settledLook = useDebouncedLook(look);

  useEffect(() => {
    let cancelled = false;

    void (async () => {
      try {
        // The worker pool is only needed once a grade is requested; keep it in
        // its own chunk until the review step asks for it.
        const { getRenderer } = await import("@/lib/filters/renderer");
        if (cancelled) return;
        const next = await getRenderer().render(source, settledLook);
        if (!cancelled) setUrl(next);
      } catch {
        // Keep whatever we were already showing (e.g. the raw capture).
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [source, settledLook]);

  return (
    <span className="relative block overflow-hidden">
      {url ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={url}
          alt={alt}
          className={cn("block size-full object-cover", className)}
          draggable={false}
        />
      ) : (
        <span
          aria-hidden="true"
          className="block size-full animate-pulse bg-line"
        />
      )}
    </span>
  );
}
