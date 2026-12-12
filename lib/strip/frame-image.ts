/**
 * Decoded frame artwork, cached by URL.
 *
 * SVGs cannot be drawn until the browser has decoded them, so every frame is
 * awaited once and the resulting bitmap/image is reused by all subsequent
 * previews and exports.
 */

export type DecodedFrame = {
  image: CanvasImageSource;
  width: number;
  height: number;
};

export class FrameLoadError extends Error {
  constructor(message = "Could not load the selected frame.") {
    super(message);
    this.name = "FrameLoadError";
  }
}

const cache = new Map<string, Promise<DecodedFrame>>();

async function decodeFrame(src: string): Promise<DecodedFrame> {
  if (typeof document === "undefined") {
    throw new FrameLoadError("Frame images can only be decoded in the browser.");
  }

  const image = document.createElement("img");
  image.decoding = "async";
  image.src = src;

  if (typeof image.decode === "function") {
    await image.decode();
  } else {
    await new Promise<void>((resolve, reject) => {
      image.addEventListener("load", () => resolve(), { once: true });
      image.addEventListener(
        "error",
        () => reject(new FrameLoadError()),
        { once: true },
      );
    });
  }

  const width = image.naturalWidth || image.width;
  const height = image.naturalHeight || image.height;
  if (!width || !height) throw new FrameLoadError();

  return { image, width, height };
}

/** Load (once) and return a decoded frame image. */
export function loadFrameImage(src: string): Promise<DecodedFrame> {
  const cached = cache.get(src);
  if (cached) return cached;

  const pending = decodeFrame(src).catch((error: unknown) => {
    // Let a later attempt retry after a transient failure.
    cache.delete(src);
    if (error instanceof FrameLoadError) throw error;
    throw new FrameLoadError();
  });

  cache.set(src, pending);
  return pending;
}

/** Seed the cache with an already-decoded image, e.g. from tests. */
export function seedFrameImage(
  src: string,
  image: CanvasImageSource,
  width: number,
  height: number,
): void {
  cache.set(src, Promise.resolve({ image, width, height }));
}

export function clearFrameImageCache(): void {
  cache.clear();
}
