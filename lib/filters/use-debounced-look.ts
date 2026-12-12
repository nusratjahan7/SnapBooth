"use client";

import { useEffect, useRef, useState } from "react";
import type { Look } from "@/lib/filters/types";

/** Longest a preview waits for a burst of look changes to settle. */
export const LOOK_DEBOUNCE_MS = 60;

function lookKey(look: Look): string {
  return [
    look.filter,
    look.brightness,
    look.contrast,
    look.softSkin ? 1 : 0,
    look.vignette ? 1 : 0,
  ].join(":");
}

/**
 * Coalesce a slider drag into at most one preview update every 60ms.
 *
 * This is a trailing throttle rather than a pure debounce: a continuous drag
 * still repaints about 16 times a second with the newest values, instead of
 * going blank until the user lets go.
 */
export function useDebouncedLook(
  look: Look,
  delay: number = LOOK_DEBOUNCE_MS,
): Look {
  const [settled, setSettled] = useState(look);
  const latestRef = useRef(look);
  const timerRef = useRef<number | null>(null);
  const key = lookKey(look);

  useEffect(() => {
    latestRef.current = look;
  }, [look]);

  useEffect(() => {
    if (timerRef.current !== null) return;

    timerRef.current = window.setTimeout(() => {
      timerRef.current = null;
      setSettled(latestRef.current);
    }, delay);
  }, [key, delay]);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    };
  }, []);

  return settled;
}
