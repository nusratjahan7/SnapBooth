"use client";

import { useEffect, useState } from "react";
import { getRenderer } from "@/lib/filters/renderer";
import { useDebouncedLook } from "@/lib/filters/use-debounced-look";
import type { Look } from "@/lib/filters/types";

/**
 * Resolve a filtered URL for every canvas, keeping the previous ones while the
 * new grade renders. Used where a consumer only accepts plain image URLs.
 */
export function useFilteredUrls(
  canvases: HTMLCanvasElement[],
  look: Look,
): (string | null)[] {
  const [urls, setUrls] = useState<(string | null)[]>([]);
  const settledLook = useDebouncedLook(look);

  useEffect(() => {
    let cancelled = false;
    const renderer = getRenderer();

    Promise.all(
      canvases.map((canvas) =>
        renderer.render(canvas, settledLook).catch(() => null),
      ),
    ).then((next) => {
      if (cancelled) return;
      // Keep the previous array when nothing changed: callers often pass a
      // freshly mapped canvas list, and a new identity would re-render forever.
      setUrls((prev) =>
        prev.length === next.length &&
        prev.every((url, index) => url === next[index])
          ? prev
          : next,
      );
    });

    return () => {
      cancelled = true;
    };
  }, [canvases, settledLook]);

  return urls;
}
