"use client";

import { applyLook } from "@/lib/filters/pipeline";
import type { Look } from "@/lib/filters/types";

/**
 * Turns a captured canvas into a filtered preview URL.
 *
 * Filtering happens in a Web Worker with an OffscreenCanvas when the browser
 * supports both (so the UI never stalls on big pixel loops), and falls back to
 * the main thread otherwise. Results are cached by shot + look fingerprint, so
 * dragging a slider only re-renders when the numbers actually change.
 *
 * Nothing here ever writes back into the source canvas — the original capture
 * has to stay pristine so the look remains fully reversible.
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

type Pending = {
  resolve: (url: string) => void;
  reject: (err: Error) => void;
  width: number;
  height: number;
};

export type Renderer = {
  render: (canvas: HTMLCanvasElement, look: Look) => Promise<string>;
  /** True when this browser has no worker path and we grade on the main thread. */
  readonly mainThread: boolean;
};

const WORKER_COUNT = 3;
const MAX_CACHE = 240;

function lookKey(look: Look): string {
  return [
    look.filter,
    look.brightness,
    look.contrast,
    look.softSkin ? 1 : 0,
    look.vignette ? 1 : 0,
  ].join(":");
}

/** Cheap identity for a canvas we have already rendered. */
const shotIds = new WeakMap<HTMLCanvasElement, string>();
let shotCounter = 0;

function shotId(canvas: HTMLCanvasElement): string {
  let id = shotIds.get(canvas);
  if (!id) {
    shotCounter += 1;
    id = `shot-${shotCounter}`;
    shotIds.set(canvas, id);
  }
  return id;
}

class WorkerPool {
  private readonly workers: Worker[] = [];
  private readonly pending = new Map<number, Pending>();
  private nextId = 1;
  private cursor = 0;

  constructor() {
    for (let i = 0; i < WORKER_COUNT; i += 1) {
      // `new URL(..., import.meta.url)` is the form Next/Turbopack can bundle.
      const worker = new Worker(new URL("./worker.ts", import.meta.url), {
        type: "module",
        name: `snapbooth-filter-${i}`,
      });
      worker.addEventListener("message", (event: MessageEvent<RenderResponse>) =>
        this.onMessage(event.data),
      );
      worker.addEventListener("error", () => {
        for (const [id, job] of this.pending) {
          job.reject(new Error("Filter worker failed"));
          this.pending.delete(id);
        }
      });
      this.workers.push(worker);
    }
  }

  private onMessage(message: RenderResponse) {
    const job = this.pending.get(message.id);
    if (!job) return;
    this.pending.delete(message.id);

    if (message.kind === "error") {
      job.reject(new Error(message.error));
      return;
    }

    if (message.kind === "blob") {
      job.resolve(URL.createObjectURL(message.blob));
      return;
    }

    // OffscreenCanvas-less worker: paint the graded pixels here instead.
    const pixels = new Uint8ClampedArray(message.buffer);
    job.resolve(pixelsToUrl(pixels, job.width, job.height));
  }

  /** True once every worker in the pool has died; the caller then falls back. */
  get alive(): boolean {
    return this.workers.length > 0;
  }

  render(canvas: HTMLCanvasElement, look: Look): Promise<string> {
    const width = canvas.width;
    const height = canvas.height;
    const context = canvas.getContext("2d", { willReadFrequently: true });
    if (!context) return Promise.reject(new Error("No 2D context on canvas."));

    const source = context.getImageData(0, 0, width, height);
    // Copy into a transferable buffer so the canvas keeps its own pixels.
    const buffer = new Uint8ClampedArray(source.data).buffer;

    const id = this.nextId;
    this.nextId += 1;

    return new Promise<string>((resolve, reject) => {
      this.pending.set(id, { resolve, reject, width, height });
      const worker = this.workers[this.cursor % this.workers.length];
      this.cursor += 1;
      if (!worker) {
        this.pending.delete(id);
        reject(new Error("Filter worker unavailable"));
        return;
      }
      const request: RenderRequest = { id, width, height, buffer, look };
      worker.postMessage(request, [buffer]);
    });
  }

  dispose() {
    for (const worker of this.workers) worker.terminate();
    this.workers.length = 0;
    for (const job of this.pending.values()) {
      job.reject(new Error("Renderer disposed"));
    }
    this.pending.clear();
  }
}

function pixelsToUrl(
  pixels: Uint8ClampedArray,
  width: number,
  height: number,
): string {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("No 2D context on canvas.");
  context.putImageData(new ImageData(pixels, width, height), 0, 0);
  return canvas.toDataURL("image/jpeg", 0.9);
}

/**
 * Grade on the calling thread. Draws into a scratch canvas so the source
 * capture is never modified.
 */
function renderOnMainThread(canvas: HTMLCanvasElement, look: Look): string {
  const width = canvas.width;
  const height = canvas.height;

  const scratch = document.createElement("canvas");
  scratch.width = width;
  scratch.height = height;
  const context = scratch.getContext("2d", { willReadFrequently: true });
  if (!context) throw new Error("No 2D context on canvas.");

  context.drawImage(canvas, 0, 0);
  const image = context.getImageData(0, 0, width, height);
  const graded = applyLook(image.data, width, height, look);
  context.putImageData(new ImageData(graded, width, height), 0, 0);

  return scratch.toDataURL("image/jpeg", 0.9);
}

function canvasesSupported(): boolean {
  return (
    typeof Worker !== "undefined" &&
    typeof OffscreenCanvas !== "undefined" &&
    typeof ImageData !== "undefined"
  );
}

const cache = new Map<string, string>();
let pool: WorkerPool | null = null;

/** Lazily start the worker pool once, and reuse it for the life of the page. */
export function getRenderer(): Renderer {
  if (!canvasesSupported()) {
    return {
      mainThread: true,
      render: (canvas, look) => Promise.resolve(renderOnMainThread(canvas, look)),
    };
  }

  if (!pool) pool = new WorkerPool();
  const active = pool;

  return {
    mainThread: false,
    async render(canvas, look) {
      const key = `${shotId(canvas)}|${lookKey(look)}`;
      const hit = cache.get(key);
      if (hit) return hit;

      let url: string;
      try {
        url = await active.render(canvas, look);
      } catch {
        // The worker pool died (e.g. a crashed worker) — degrade gracefully.
        url = renderOnMainThread(canvas, look);
      }

      // Bound the cache so long slider sessions do not leak object URLs.
      if (cache.size >= MAX_CACHE) {
        const oldest = cache.keys().next().value;
        if (oldest) {
          const stale = cache.get(oldest);
          if (stale?.startsWith("blob:")) URL.revokeObjectURL(stale);
          cache.delete(oldest);
        }
      }
      cache.set(key, url);
      return url;
    },
  };
}

/** Release every worker and cached blob URL — called when review unmounts. */
export function disposeRenderer() {
  for (const url of cache.values()) {
    if (url.startsWith("blob:")) URL.revokeObjectURL(url);
  }
  cache.clear();
  pool?.dispose();
  pool = null;
}
