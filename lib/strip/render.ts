import type { CapturedShot } from "../camera/types.ts";
import { applyLook } from "../filters/pipeline.ts";
import { DEFAULT_LOOK, type Look } from "../filters/types.ts";
import { loadFrameImage, type DecodedFrame } from "./frame-image.ts";
import { getFrame } from "./frames.ts";
import {
  getSticker,
  stickerLayout,
  type Sticker,
} from "./stickers.ts";
import type { StripFrame } from "./types.ts";

/**
 * The only strip compositor.
 *
 * Preview, downloads, sharing, clipboard and the print sheet all go through
 * `renderStrip`. The frame is selected by `config.frameId`, looked up in the
 * generated frame catalogue, and its overlay artwork defines both the output
 * size and the normalized photo slots. Filters are applied to the photos before
 * they are drawn, never to the frame artwork.
 */

export const MAX_CAPTION_CHARS = 40;

const CAPTION_WEIGHT = 600;
const CAPTION_SIZE = 34;

export type Canvas2D = HTMLCanvasElement | OffscreenCanvas;
export type Context2D =
  | CanvasRenderingContext2D
  | OffscreenCanvasRenderingContext2D;

export type StripRenderConfig = {
  /** Looked up in lib/strip/frames.ts — never a frame object or id baked in. */
  frameId: string;
  look?: Look;
  caption?: string;
  showDate?: boolean;
  date?: Date;
  /** Normalized sticker layer, drawn on top of the finished strip. */
  stickers?: readonly Sticker[];
};

export type StripSlot = {
  index: number;
  x: number;
  y: number;
  width: number;
  height: number;
};

export type StripMetrics = {
  width: number;
  height: number;
  frameWidth: number;
  frameHeight: number;
  slots: StripSlot[];
};

export function createCanvas2D(width: number, height: number): Canvas2D {
  // In the browser an HTML canvas is more useful: it can be shown directly and
  // exported with toBlob. OffscreenCanvas is the worker/server-side fallback.
  if (typeof document !== "undefined") {
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    return canvas;
  }

  if (typeof OffscreenCanvas !== "undefined") {
    return new OffscreenCanvas(width, height);
  }

  throw new Error("No 2D canvas implementation is available.");
}

function coverCrop(
  sourceWidth: number,
  sourceHeight: number,
  targetWidth: number,
  targetHeight: number,
) {
  const targetAspect = targetWidth / targetHeight;
  const sourceAspect = sourceWidth / sourceHeight;

  if (sourceAspect > targetAspect) {
    const sw = Math.round(sourceHeight * targetAspect);
    return {
      sx: Math.round((sourceWidth - sw) / 2),
      sy: 0,
      sw,
      sh: sourceHeight,
    };
  }

  const sh = Math.round(sourceWidth / targetAspect);
  return {
    sx: 0,
    sy: Math.round((sourceHeight - sh) / 2),
    sw: sourceWidth,
    sh,
  };
}

function isIdentityLook(look: Look): boolean {
  return (
    look.filter === "original" &&
    look.brightness === 0 &&
    look.contrast === 0 &&
    !look.softSkin &&
    !look.vignette
  );
}

function drawShot(
  ctx: Context2D,
  shot: CapturedShot,
  slot: StripSlot,
  look: Look,
) {
  const source = shot.canvas;
  if (!source.width || !source.height) return;

  const pixelWidth = Math.max(1, Math.round(slot.width));
  const pixelHeight = Math.max(1, Math.round(slot.height));
  const crop = coverCrop(source.width, source.height, pixelWidth, pixelHeight);

  if (isIdentityLook(look)) {
    ctx.drawImage(
      source,
      crop.sx,
      crop.sy,
      crop.sw,
      crop.sh,
      slot.x,
      slot.y,
      slot.width,
      slot.height,
    );
    return;
  }

  // Grade a private copy at the slot's output size, then composite it. The
  // frame artwork is never part of this pixel buffer.
  const scratch = createCanvas2D(pixelWidth, pixelHeight);
  const scratchContext = scratch.getContext("2d");
  if (!scratchContext) return;

  scratchContext.imageSmoothingEnabled = true;
  scratchContext.imageSmoothingQuality = "high";
  scratchContext.drawImage(
    source,
    crop.sx,
    crop.sy,
    crop.sw,
    crop.sh,
    0,
    0,
    pixelWidth,
    pixelHeight,
  );

  const image = scratchContext.getImageData(0, 0, pixelWidth, pixelHeight);
  const graded = applyLook(image.data, pixelWidth, pixelHeight, look);
  scratchContext.putImageData(
    new ImageData(graded, pixelWidth, pixelHeight),
    0,
    0,
  );

  ctx.drawImage(scratch, slot.x, slot.y, slot.width, slot.height);
}

/** Exact output size for the selected frame at a given scale. */
export function stripMetrics(frame: StripFrame, scale = 1): StripMetrics {
  const safeScale = scale > 0 ? scale : 1;
  const width = Math.round(frame.overlay.width * safeScale);
  const height = Math.round(frame.overlay.height * safeScale);

  return {
    width,
    height,
    frameWidth: frame.overlay.width,
    frameHeight: frame.overlay.height,
    slots: frame.windows.map((window, index) => ({
      index,
      x: (window.x / 100) * width,
      y: (window.y / 100) * height,
      width: (window.w / 100) * width,
      height: (window.h / 100) * height,
    })),
  };
}

function cssFamily(variable: string, fallback: string): string {
  if (
    typeof document !== "undefined" &&
    typeof getComputedStyle === "function"
  ) {
    const value = getComputedStyle(document.documentElement)
      .getPropertyValue(variable)
      .trim();
    if (value) return `${value}, ${fallback}`;
  }
  return fallback;
}

function captionFontFamily(): string {
  return cssFamily(
    "--font-caption-face",
    '"Caveat", "Segoe Script", "Comic Sans MS", cursive',
  );
}

function bodyFontFamily(): string {
  return cssFamily(
    "--font-body",
    'system-ui, -apple-system, "Segoe UI", sans-serif',
  );
}

function graphemes(text: string): string[] {
  if (typeof Intl !== "undefined" && typeof Intl.Segmenter === "function") {
    const segmenter = new Intl.Segmenter(undefined, {
      granularity: "grapheme",
    });
    return Array.from(segmenter.segment(text), (entry) => entry.segment);
  }
  return Array.from(text);
}

/** Count user-perceived characters, so an emoji is one, not seven. */
export function countGraphemes(text: string): number {
  return graphemes(text).length;
}

/** Shorten to the 40-character budget without splitting an emoji. */
export function clampCaption(
  text: string,
  max: number = MAX_CAPTION_CHARS,
): string {
  const parts = graphemes(text);
  return parts.length <= max ? text : parts.slice(0, max).join("");
}

/**
 * Fit a caption into the frame's footer band.
 *
 * Shrinks the type down to the minimum first, then trims whole graphemes with
 * an ellipsis as a last resort — so even 40 emoji or a wall of wide glyphs
 * cannot spill past the strip's edge.
 */
export function fitCaption(
  ctx: Context2D,
  caption: string,
  maxWidth: number,
  scale: number,
  family: string = captionFontFamily(),
  maxSize: number = CAPTION_SIZE * scale,
): { text: string; fontSize: number; width: number } {
  const text = clampCaption(caption).trim();
  if (!text) return { text: "", fontSize: maxSize, width: 0 };

  const minSize = Math.max(8 * scale, maxSize * 0.6);
  let fontSize = maxSize;

  while (fontSize > minSize) {
    ctx.font = `${CAPTION_WEIGHT} ${fontSize}px ${family}`;
    const width = ctx.measureText(text).width;
    if (width <= maxWidth) return { text, fontSize, width };
    fontSize = Math.max(minSize, fontSize - Math.max(1, scale));
  }

  ctx.font = `${CAPTION_WEIGHT} ${minSize}px ${family}`;
  const parts = graphemes(text);
  while (parts.length > 1) {
    parts.pop();
    const candidate = `${parts.join("")}…`;
    const width = ctx.measureText(candidate).width;
    if (width <= maxWidth) {
      return { text: candidate, fontSize: minSize, width };
    }
  }

  return {
    text: "…",
    fontSize: minSize,
    width: ctx.measureText("…").width,
  };
}

const DATE_FORMAT = new Intl.DateTimeFormat("en-GB", {
  day: "2-digit",
  month: "short",
  year: "numeric",
});

export function formatStripDate(date: Date): string {
  return DATE_FORMAT.format(date).toUpperCase();
}

/** Footer text colour: read the artwork under the caption so it stays legible. */
function captionInk(ctx: Context2D, metrics: StripMetrics, band: number): string {
  const y = Math.max(
    0,
    Math.min(metrics.height - 1, Math.round(metrics.height - band * 0.5)),
  );
  try {
    const row = ctx.getImageData(0, y, metrics.width, 1).data;
    let luminance = 0;
    let weight = 0;
    const stride = Math.max(1, Math.floor(metrics.width / 200));
    for (let x = 0; x < metrics.width; x += stride) {
      const i = x * 4;
      const alpha = (row[i + 3] ?? 0) / 255;
      if (alpha < 0.1) continue;
      luminance +=
        (0.2126 * (row[i] ?? 0) +
          0.7152 * (row[i + 1] ?? 0) +
          0.0722 * (row[i + 2] ?? 0)) *
        alpha;
      weight += alpha;
    }
    if (weight === 0) return "#2a2724";
    return luminance / weight > 148 ? "#2a2724" : "#ffffff";
  } catch {
    return "#2a2724";
  }
}

function drawCaption(
  ctx: Context2D,
  config: StripRenderConfig,
  frame: StripFrame,
  metrics: StripMetrics,
  scale: number,
) {
  const caption = config.caption?.trim() ?? "";
  const showDate = config.showDate ?? false;
  if (!caption && !showDate) return;

  const lowestWindow = frame.windows.reduce(
    (bottom, window) => Math.max(bottom, window.y + window.h),
    0,
  );
  const available = metrics.height * (1 - Math.min(lowestWindow, 100) / 100);
  const band = Math.max(
    18 * scale,
    Math.min(metrics.height * 0.18, available),
  );
  const top = metrics.height - band;
  const maxWidth = metrics.width - metrics.width * 0.12;
  const family = captionFontFamily();
  const ink = captionInk(ctx, metrics, band);

  if (caption) {
    const maxSize = Math.max(
      11 * scale,
      Math.min(34 * scale, band * (showDate ? 0.48 : 0.6)),
    );
    const fitted = fitCaption(ctx, caption, maxWidth, scale, family, maxSize);
    ctx.save();
    ctx.fillStyle = ink;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = `${CAPTION_WEIGHT} ${fitted.fontSize}px ${family}`;
    ctx.fillText(
      fitted.text,
      metrics.width / 2,
      top + band * (showDate ? 0.42 : 0.55),
    );
    ctx.restore();
  }

  if (showDate) {
    const dateSize = Math.max(6 * scale, Math.min(11 * scale, band * 0.2));
    ctx.save();
    ctx.globalAlpha = 0.62;
    ctx.fillStyle = ink;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = `500 ${dateSize}px ${bodyFontFamily()}`;
    ctx.fillText(
      formatStripDate(config.date ?? new Date()),
      metrics.width / 2,
      top + band * (caption ? 0.82 : 0.55),
    );
    ctx.restore();
  }
}

async function waitForCaptionFonts(config: StripRenderConfig): Promise<void> {
  if (!config.caption?.trim() && !config.showDate) return;
  if (typeof document === "undefined" || !document.fonts) return;
  try {
    await document.fonts.ready;
  } catch {
    // A font failure must not stop the strip; the fallback family still draws.
  }
}

function stickerSources(stickers: readonly Sticker[] | undefined): string[] {
  if (!stickers?.length) return [];
  const sources = new Set<string>();
  for (const sticker of stickers) {
    const definition = getSticker(sticker.stickerId);
    if (definition) sources.add(definition.src);
  }
  return [...sources];
}

function drawStickers(
  ctx: Context2D,
  stickers: readonly Sticker[],
  images: Map<string, DecodedFrame>,
  metrics: StripMetrics,
) {
  for (const sticker of stickers) {
    const definition = getSticker(sticker.stickerId);
    if (!definition) continue;

    const decoded = images.get(definition.src);
    if (!decoded) continue;

    const layout = stickerLayout(
      sticker,
      metrics.width,
      metrics.height,
      definition,
    );

    ctx.save();
    ctx.translate(layout.cx, layout.cy);
    ctx.rotate((layout.rotation * Math.PI) / 180);
    ctx.drawImage(
      decoded.image,
      -layout.width / 2,
      -layout.height / 2,
      layout.width,
      layout.height,
    );
    ctx.restore();
  }
}

/**
 * Compose the selected frame with the shots.
 *
 * `scale` multiplies the frame's intrinsic size, so `scale: 1` is the preview
 * and `scale: 2` is the export. Returns a browser canvas (HTML when available,
 * OffscreenCanvas otherwise).
 */
export async function renderStrip(
  config: StripRenderConfig,
  shots: readonly CapturedShot[],
  scale = 1,
): Promise<Canvas2D> {
  const frame = getFrame(config.frameId);
  if (!frame) {
    throw new Error("The selected frame is no longer available.");
  }

  const safeScale = scale > 0 ? scale : 1;
  const metrics = stripMetrics(frame, safeScale);
  const [decoded] = await Promise.all([
    loadFrameImage(frame.overlay.src),
    waitForCaptionFonts(config),
  ]);

  const stickerImages = new Map<string, DecodedFrame>();
  await Promise.all(
    stickerSources(config.stickers).map(async (src) => {
      try {
        stickerImages.set(src, await loadFrameImage(src));
      } catch {
        // A missing sticker asset just hides that sticker; the strip still exports.
      }
    }),
  );

  const canvas = createCanvas2D(metrics.width, metrics.height);
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Could not get a 2D context for the strip.");

  const look = config.look ?? DEFAULT_LOOK;

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";

  const drawPhotos = () => {
    for (const slot of metrics.slots) {
      const shot = shots[slot.index];
      if (shot) drawShot(ctx, shot, slot, look);
    }
  };

  const drawFrame = () => {
    ctx.drawImage(decoded.image, 0, 0, metrics.width, metrics.height);
  };

  if (frame.overlay.mode === "top") {
    drawPhotos();
    drawFrame();
  } else {
    drawFrame();
    drawPhotos();
  }

  drawCaption(ctx, config, frame, metrics, safeScale);
  drawStickers(ctx, config.stickers ?? [], stickerImages, metrics);

  return canvas;
}

/** Export helper: turns either canvas kind into an image blob. */
export async function canvasToBlob(
  canvas: Canvas2D,
  type = "image/png",
  quality?: number,
): Promise<Blob> {
  if (
    typeof HTMLCanvasElement !== "undefined" &&
    canvas instanceof HTMLCanvasElement
  ) {
    return new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (blob) => {
          if (blob) resolve(blob);
          else reject(new Error("Could not encode the strip."));
        },
        type,
        quality,
      );
    });
  }

  return (canvas as OffscreenCanvas).convertToBlob({ type, quality });
}

/** Export helper: a URL an <img> can show. Blob URLs must be revoked. */
export async function canvasToUrl(
  canvas: Canvas2D,
  type = "image/png",
): Promise<string> {
  if (
    typeof HTMLCanvasElement !== "undefined" &&
    canvas instanceof HTMLCanvasElement
  ) {
    return canvas.toDataURL(type);
  }

  const blob = await (canvas as OffscreenCanvas).convertToBlob({ type });
  return URL.createObjectURL(blob);
}
