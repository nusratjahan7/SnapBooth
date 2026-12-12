import type { CapturedShot } from "@/lib/camera/types";

/**
 * Drop a capture's pixel backing store.
 *
 * Canvas bitmaps live outside the JS heap, so dropping the reference alone can
 * leave the full-resolution buffer allocated until the GC gets round to it.
 * Zeroing the dimensions asks the browser to free it immediately.
 */
export function releaseShot(shot: CapturedShot) {
  shot.canvas.width = 0;
  shot.canvas.height = 0;
}

/** Release every capture in a list, e.g. before discarding a whole strip. */
export function releaseShots(shots: readonly CapturedShot[]) {
  for (const shot of shots) releaseShot(shot);
}
