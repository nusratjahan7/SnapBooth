/// <reference lib="webworker" />

import { applyLook } from "@/lib/filters/pipeline";
import type { Look } from "@/lib/filters/types";

/**
 * Grades one frame, off the main thread.
 *
 * The pixel buffer is transferred in and never copied: we grade it in place,
 * then either paint it onto an OffscreenCanvas and hand back a Blob, or send
 * the graded pixels back when OffscreenCanvas is unavailable (older Safari).
 */

type RenderRequest = {
  id: number;
  width: number;
  height: number;
  buffer: ArrayBuffer;
  look: Look;
};

type RenderResponse =
  | { id: number; kind: "blob"; blob: Blob }
  | { id: number; kind: "buffer"; buffer: ArrayBuffer }
  | { id: number; kind: "error"; error: string };

const scope = self as unknown as DedicatedWorkerGlobalScope;

scope.addEventListener("message", (event: MessageEvent<RenderRequest>) => {
  const { id, width, height, buffer, look } = event.data;

  try {
    const pixels = new Uint8ClampedArray(buffer);
    const graded = applyLook(pixels, width, height, look);

    if (typeof OffscreenCanvas !== "undefined") {
      const canvas = new OffscreenCanvas(width, height);
      const context = canvas.getContext("2d");
      if (!context) throw new Error("No 2D context on OffscreenCanvas.");

      context.putImageData(new ImageData(graded, width, height), 0, 0);
      canvas
        .convertToBlob({ type: "image/jpeg", quality: 0.9 })
        .then((blob) =>
          scope.postMessage({ id, kind: "blob", blob } satisfies RenderResponse),
        )
        .catch((err: unknown) =>
          scope.postMessage({
            id,
            kind: "error",
            error: err instanceof Error ? err.message : "convertToBlob failed",
          } satisfies RenderResponse),
        );
      return;
    }

    scope.postMessage({ id, kind: "buffer", buffer: graded.buffer } satisfies RenderResponse, [
      graded.buffer,
    ]);
  } catch (err) {
    scope.postMessage({
      id,
      kind: "error",
      error: err instanceof Error ? err.message : "render failed",
    } satisfies RenderResponse);
  }
});
