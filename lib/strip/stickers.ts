/**
 * Original sticker artwork and the normalized geometry shared by the preview
 * overlay and the canvas renderer.
 */

export type StickerDefinition = {
  id: string;
  name: string;
  src: string;
  /** Intrinsic SVG size; width / height is the aspect ratio. */
  width: number;
  height: number;
};

export type Sticker = {
  /** Unique instance id. */
  id: string;
  /** Which catalogue entry this is. */
  stickerId: string;
  /** Centre, as a fraction of the strip width / height. */
  x: number;
  y: number;
  /** Width as a fraction of the strip width. */
  size: number;
  /** Clockwise rotation in degrees. */
  rotation: number;
};

export const STICKERS: readonly StickerDefinition[] = [
  { id: "heart", name: "Heart", src: "/stickers/heart.svg", width: 100, height: 100 },
  { id: "star", name: "Star", src: "/stickers/star.svg", width: 100, height: 100 },
  { id: "smiley", name: "Smiley", src: "/stickers/smiley.svg", width: 100, height: 100 },
  { id: "flower", name: "Flower", src: "/stickers/flower.svg", width: 100, height: 100 },
  { id: "rainbow", name: "Rainbow", src: "/stickers/rainbow.svg", width: 100, height: 70 },
  { id: "sparkle", name: "Sparkle", src: "/stickers/sparkle.svg", width: 100, height: 100 },
  { id: "camera", name: "Camera", src: "/stickers/camera.svg", width: 100, height: 100 },
  { id: "bolt", name: "Bolt", src: "/stickers/bolt.svg", width: 100, height: 100 },
  { id: "sun", name: "Sun", src: "/stickers/sun.svg", width: 100, height: 100 },
  { id: "cloud", name: "Cloud", src: "/stickers/cloud.svg", width: 100, height: 70 },
  { id: "planet", name: "Planet", src: "/stickers/planet.svg", width: 100, height: 100 },
  { id: "bow", name: "Bow", src: "/stickers/bow.svg", width: 100, height: 80 },
];

export const DEFAULT_STICKER_SIZE = 0.16;
export const MIN_STICKER_SIZE = 0.04;
export const MAX_STICKER_SIZE = 0.6;

export function getSticker(id: string): StickerDefinition | null {
  return STICKERS.find((sticker) => sticker.id === id) ?? null;
}

function stickerUid(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `sticker-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function createSticker(stickerId: string): Sticker {
  return {
    id: stickerUid(),
    stickerId,
    x: 0.5,
    y: 0.5,
    size: DEFAULT_STICKER_SIZE,
    rotation: 0,
  };
}

export function clampStickerSize(size: number): number {
  return Math.min(MAX_STICKER_SIZE, Math.max(MIN_STICKER_SIZE, size));
}

export type StickerLayout = {
  /** Centre in output pixels. */
  cx: number;
  cy: number;
  width: number;
  height: number;
  rotation: number;
};

/**
 * Convert a normalized sticker into output pixels.
 *
 * Width is a fraction of the canvas width, height follows the artwork aspect.
 * The preview uses the same fractions in CSS, so scale 1 and 2 always agree.
 */
export function stickerLayout(
  sticker: Sticker,
  canvasWidth: number,
  canvasHeight: number,
  definition: StickerDefinition | null = getSticker(sticker.stickerId),
): StickerLayout {
  const aspect = definition ? definition.width / definition.height : 1;
  const width = sticker.size * canvasWidth;
  return {
    cx: sticker.x * canvasWidth,
    cy: sticker.y * canvasHeight,
    width,
    height: width / aspect,
    rotation: sticker.rotation,
  };
}
