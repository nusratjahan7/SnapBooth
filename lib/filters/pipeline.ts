import type { FilterId, Look } from "@/lib/filters/types";

/**
 * Per-pixel colour grading.
 *
 * Everything here works on a raw RGBA buffer instead of CSS filters or
 * `ctx.filter`. Safari's support for both is patchy (and `ctx.filter` is a
 * silent no-op in older versions), so the only way to get the same strip on
 * every device is to do the maths ourselves.
 */

type Pixel = { r: number; g: number; b: number };

const clamp255 = (v: number) => (v < 0 ? 0 : v > 255 ? 255 : v);

/** Rec. 709 luma, used by the monochrome and noise passes. */
function luma(r: number, g: number, b: number): number {
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function colorGrade(id: FilterId, r: number, g: number, b: number): Pixel {
  switch (id) {
    case "bw": {
      const y = luma(r, g, b);
      // A touch of contrast so black-and-white still has presence.
      const v = clamp255((y - 128) * 1.14 + 128);
      return { r: v, g: v, b: v };
    }
    case "sepia": {
      return {
        r: clamp255(0.393 * r + 0.769 * g + 0.189 * b),
        g: clamp255(0.349 * r + 0.686 * g + 0.168 * b),
        b: clamp255(0.272 * r + 0.534 * g + 0.131 * b),
      };
    }
    case "vintage": {
      // Faded sepia with lifted shadows and a cool cast in the highlights.
      const y = luma(r, g, b);
      const base = {
        r: 0.62 * r + 0.36 * g + 0.08 * b,
        g: 0.5 * r + 0.42 * g + 0.06 * b,
        b: 0.38 * r + 0.32 * g + 0.16 * b,
      };
      const lift = 18;
      return {
        r: clamp255(base.r * 0.92 + lift + (y > 180 ? 6 : 0)),
        g: clamp255(base.g * 0.92 + lift),
        b: clamp255(base.b * 0.92 + lift + (y < 40 ? 10 : 0)),
      };
    }
    case "warm":
      return {
        r: clamp255(r * 1.09 + 8),
        g: clamp255(g * 1.02 + 3),
        b: clamp255(b * 0.9),
      };
    case "cool":
      return {
        r: clamp255(r * 0.92),
        g: clamp255(g * 1.01 + 2),
        b: clamp255(b * 1.1 + 8),
      };
    case "pop": {
      // Push saturation hard around the luma.
      const y = luma(r, g, b);
      const s = 1.55;
      return {
        r: clamp255(y + (r - y) * s),
        g: clamp255(y + (g - y) * s),
        b: clamp255(y + (b - y) * s),
      };
    }
    case "grain": {
      // Mild desaturation + contrast; the noise is added later, per pixel.
      const y = luma(r, g, b);
      const mix = 0.82;
      const cr = clamp255((y + (r - y) * mix - 128) * 1.08 + 128);
      const cg = clamp255((y + (g - y) * mix - 128) * 1.08 + 128);
      const cb = clamp255((y + (b - y) * mix - 128) * 1.08 + 128);
      return { r: cr, g: cg, b: cb };
    }
    default:
      return { r, g, b };
  }
}

/** Stable pseudo-random value in [-1, 1] for a pixel, so grain never shimmers. */
function noiseAt(x: number, y: number, seed: number): number {
  let h = (x * 374761393 + y * 668265263 + seed * 2147483647) | 0;
  h = (h ^ (h >>> 13)) * 1274126177;
  h ^= h >>> 16;
  return ((h & 0xffff) / 0xffff) * 2 - 1;
}

function applyBrightnessContrast(
  buffer: Uint8ClampedArray,
  brightness: number,
  contrast: number,
) {
  if (brightness === 0 && contrast === 0) return;

  const add = (brightness / 100) * 96;
  // Classic contrast curve: factor 1 at 0, ~2.2 at 100, ~0.45 at -100.
  const c = contrast / 100;
  const factor = c >= 0 ? 1 + c * 1.2 : 1 + c * 0.55;

  for (let i = 0; i < buffer.length; i += 4) {
    buffer[i] = clamp255((buffer[i]! - 128) * factor + 128 + add);
    buffer[i + 1] = clamp255((buffer[i + 1]! - 128) * factor + 128 + add);
    buffer[i + 2] = clamp255((buffer[i + 2]! - 128) * factor + 128 + add);
  }
}

/** Separable box blur over a copy; alpha is preserved from the source. */
function boxBlur(
  src: Uint8ClampedArray,
  width: number,
  height: number,
  radius: number,
): Uint8ClampedArray {
  const out = new Uint8ClampedArray(src.length);
  const tmp = new Uint8ClampedArray(src.length);

  // Horizontal
  for (let y = 0; y < height; y += 1) {
    const row = y * width;
    for (let x = 0; x < width; x += 1) {
      let sr = 0;
      let sg = 0;
      let sb = 0;
      let n = 0;
      for (let k = -radius; k <= radius; k += 1) {
        const xx = x + k;
        if (xx < 0 || xx >= width) continue;
        const i = (row + xx) * 4;
        sr += src[i]!;
        sg += src[i + 1]!;
        sb += src[i + 2]!;
        n += 1;
      }
      const o = (row + x) * 4;
      tmp[o] = sr / n;
      tmp[o + 1] = sg / n;
      tmp[o + 2] = sb / n;
      tmp[o + 3] = src[o + 3]!;
    }
  }

  // Vertical
  for (let x = 0; x < width; x += 1) {
    for (let y = 0; y < height; y += 1) {
      let sr = 0;
      let sg = 0;
      let sb = 0;
      let n = 0;
      for (let k = -radius; k <= radius; k += 1) {
        const yy = y + k;
        if (yy < 0 || yy >= height) continue;
        const i = (yy * width + x) * 4;
        sr += tmp[i]!;
        sg += tmp[i + 1]!;
        sb += tmp[i + 2]!;
        n += 1;
      }
      const o = (y * width + x) * 4;
      out[o] = sr / n;
      out[o + 1] = sg / n;
      out[o + 2] = sb / n;
      out[o + 3] = tmp[o + 3]!;
    }
  }

  return out;
}

function blend(
  buffer: Uint8ClampedArray,
  other: Uint8ClampedArray,
  amount: number,
) {
  for (let i = 0; i < buffer.length; i += 4) {
    buffer[i] = buffer[i]! + (other[i]! - buffer[i]!) * amount;
    buffer[i + 1] = buffer[i + 1]! + (other[i + 1]! - buffer[i + 1]!) * amount;
    buffer[i + 2] = buffer[i + 2]! + (other[i + 2]! - buffer[i + 2]!) * amount;
  }
}

function applyVignette(
  buffer: Uint8ClampedArray,
  width: number,
  height: number,
) {
  const cx = width / 2;
  const cy = height / 2;
  // Normalise by the corner distance so the falloff hugs the edges evenly.
  const maxDist = Math.hypot(cx, cy);

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const dist = Math.hypot(x - cx, y - cy) / maxDist;
      // Flat until 55% out, then ramp to a 45% darkening at the corners.
      const t = Math.max(0, (dist - 0.55) / 0.45);
      if (t === 0) continue;
      const mul = 1 - t * 0.45;
      const i = (y * width + x) * 4;
      buffer[i] = buffer[i]! * mul;
      buffer[i + 1] = buffer[i + 1]! * mul;
      buffer[i + 2] = buffer[i + 2]! * mul;
    }
  }
}

function applyGrain(
  buffer: Uint8ClampedArray,
  width: number,
  height: number,
) {
  const amount = 17;
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const n = noiseAt(x, y, 7) * amount;
      const i = (y * width + x) * 4;
      buffer[i] = clamp255(buffer[i]! + n);
      buffer[i + 1] = clamp255(buffer[i + 1]! + n);
      buffer[i + 2] = clamp255(buffer[i + 2]! + n);
    }
  }
}

/**
 * Grade a whole frame and return the graded pixels.
 *
 * The source buffer is never touched: the passes run on a private copy, in a
 * fixed order so results are reproducible — colour grade, then tone, then
 * soften, then vignette, then grain on top.
 */
export function applyLook(
  source: Uint8ClampedArray,
  width: number,
  height: number,
  look: Look,
): Uint8ClampedArray<ArrayBuffer> {
  const buffer = new Uint8ClampedArray(source);
  const { filter } = look;

  if (filter !== "original") {
    for (let i = 0; i < buffer.length; i += 4) {
      const px = colorGrade(filter, buffer[i]!, buffer[i + 1]!, buffer[i + 2]!);
      buffer[i] = px.r;
      buffer[i + 1] = px.g;
      buffer[i + 2] = px.b;
    }
  }

  applyBrightnessContrast(buffer, look.brightness, look.contrast);

  if (look.softSkin) {
    const radius = Math.max(2, Math.round(Math.min(width, height) / 220));
    const blurred = boxBlur(buffer, width, height, radius);
    // A light blend keeps eyes and edges readable while softening skin.
    blend(buffer, blurred, 0.42);
  }

  if (look.vignette) applyVignette(buffer, width, height);
  if (filter === "grain") applyGrain(buffer, width, height);

  return buffer;
}
