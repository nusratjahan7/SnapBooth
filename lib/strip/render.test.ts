import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import {
  createCanvas,
  ImageData as NodeImageData,
  loadImage,
} from "@napi-rs/canvas";
import type { CapturedShot } from "../camera/types.ts";
import { DEFAULT_LOOK } from "../filters/types.ts";
import {
  clearFrameImageCache,
  FrameLoadError,
  seedFrameImage,
} from "./frame-image.ts";
import { FRAMES } from "./frames.ts";
import {
  clampCaption,
  countGraphemes,
  fitCaption,
  formatStripDate,
  renderStrip,
  stripMetrics,
  type Canvas2D,
  type Context2D,
} from "./render.ts";
import {
  STICKERS,
  stickerLayout,
  type Sticker,
} from "./stickers.ts";
import type { StripLayoutId } from "./types.ts";

(globalThis as unknown as { ImageData: unknown }).ImageData = NodeImageData;
(globalThis as unknown as { getComputedStyle: unknown }).getComputedStyle = () => ({
  getPropertyValue: () => "",
});
(globalThis as unknown as { document: unknown }).document = {
  documentElement: {},
  createElement: (tag: string) =>
    tag === "img" ? brokenImage() : createCanvas(1, 1),
};

const SCRATCH =
  process.env.COMMANDCODE_SCRATCHPAD ?? "/tmp/snapbooth-render-tests";
mkdirSync(SCRATCH, { recursive: true });

function brokenImage() {
  return {
    decoding: "async",
    src: "",
    decode: async () => {
      throw new Error("frame decode failed");
    },
  };
}

/** Load the real SVGs node-side and prime the decoded-frame cache. */
async function seedAllFrames() {
  clearFrameImageCache();
  for (const frame of FRAMES) {
    const image = await loadImage(
      join(process.cwd(), "public", frame.overlay.src.replace(/^\//, "")),
    );
    seedFrameImage(
      frame.overlay.src,
      image as unknown as CanvasImageSource,
      image.width,
      image.height,
    );
  }

  for (const sticker of STICKERS) {
    const image = await loadImage(
      join(process.cwd(), "public", sticker.src.replace(/^\//, "")),
    );
    seedFrameImage(
      sticker.src,
      image as unknown as CanvasImageSource,
      image.width,
      image.height,
    );
  }
}

await seedAllFrames();

const COLORS = [
  "#c86a4a",
  "#6b8f71",
  "#4a6a8f",
  "#b5794f",
  "#7a5c8a",
  "#8f7a4a",
  "#4a8f8a",
  "#8a4a6a",
];

function makeShots(count: number): CapturedShot[] {
  return Array.from({ length: count }, (_, index) => {
    const canvas = createCanvas(480, 360);
    const context = canvas.getContext("2d");
    context.fillStyle = COLORS[index % COLORS.length] ?? "#2a2724";
    context.fillRect(0, 0, 480, 360);
    return {
      canvas: canvas as unknown as HTMLCanvasElement,
      url: "",
    };
  });
}

function encodePng(canvas: Canvas2D): Buffer {
  return (
    canvas as unknown as { encodeSync: (type: "png") => Buffer }
  ).encodeSync("png");
}

function pngSize(png: Buffer) {
  return { width: png.readUInt32BE(16), height: png.readUInt32BE(20) };
}

function contextOf(canvas: Canvas2D): Context2D {
  return (
    canvas as unknown as {
      getContext: (kind: "2d") => Context2D;
    }
  ).getContext("2d");
}

function colorAt(canvas: Canvas2D, x: number, y: number): number[] {
  const data = contextOf(canvas).getImageData(
    Math.max(0, Math.min(canvas.width - 1, Math.round(x))),
    Math.max(0, Math.min(canvas.height - 1, Math.round(y))),
    1,
    1,
  ).data;
  return Array.from(data);
}

function downscale(source: Canvas2D, width: number, height: number): Canvas2D {
  const target = createCanvas(width, height);
  const context = target.getContext("2d");
  context.imageSmoothingEnabled = true;
  context.imageSmoothingQuality = "high";
  context.drawImage(
    source as unknown as Parameters<typeof context.drawImage>[0],
    0,
    0,
    width,
    height,
  );
  return target as unknown as Canvas2D;
}

function meanChannelDiff(a: Canvas2D, b: Canvas2D): number {
  const width = a.width;
  const height = a.height;
  const dataA = contextOf(a).getImageData(0, 0, width, height).data;
  const dataB = contextOf(b).getImageData(0, 0, width, height).data;
  const pixels = width * height;
  const stride = Math.max(1, Math.floor(pixels / 40_000));
  let total = 0;
  let samples = 0;

  for (let pixel = 0; pixel < pixels; pixel += stride) {
    const i = pixel * 4;
    total += Math.abs(dataA[i]! - dataB[i]!);
    total += Math.abs(dataA[i + 1]! - dataB[i + 1]!);
    total += Math.abs(dataA[i + 2]! - dataB[i + 2]!);
    samples += 3;
  }

  return samples === 0 ? 0 : total / samples;
}

const LAYOUTS: StripLayoutId[] = ["classic", "grid", "big-grid"];

for (const layout of LAYOUTS) {
  test(`${layout}: frame overlay drives preview and 2× export`, async () => {
    const frames = FRAMES.filter((frame) => frame.layout === layout);
    assert.ok(frames.length > 0, `no frames for ${layout}`);

    for (const frame of frames) {
      const shots = makeShots(frame.shots);
      const config = {
        frameId: frame.id,
        look: DEFAULT_LOOK,
        caption: "Good times",
        showDate: true,
        date: new Date(2026, 11, 12),
      };

      const one = await renderStrip(config, shots, 1);
      const metrics = stripMetrics(frame, 1);

      assert.equal(one.width, frame.overlay.width);
      assert.equal(one.height, frame.overlay.height);
      assert.deepEqual([one.width, one.height], [
        metrics.width,
        metrics.height,
      ]);
      assert.equal(one.width / one.height, frame.overlay.width / frame.overlay.height);

      // Artwork windows can run a fraction of a percent past the edge; the
      // canvas clips them, but every slot must still start inside the frame.
      for (const slot of metrics.slots) {
        assert.ok(slot.x >= 0 && slot.y >= 0, `${frame.id}: slot start`);
        assert.ok(
          slot.x < metrics.width && slot.y < metrics.height,
          `${frame.id}: slot outside frame`,
        );
        assert.ok(slot.width > 0 && slot.height > 0, `${frame.id}: empty slot`);
      }

      const png1 = encodePng(one);
      assert.deepEqual(pngSize(png1), {
        width: frame.overlay.width,
        height: frame.overlay.height,
      });
      writeFileSync(join(SCRATCH, `${frame.id}@1x.png`), png1);

      const two = await renderStrip(config, shots, 2);
      assert.equal(two.width, frame.overlay.width * 2);
      assert.equal(two.height, frame.overlay.height * 2);
      assert.deepEqual([two.width, two.height], [
        stripMetrics(frame, 2).width,
        stripMetrics(frame, 2).height,
      ]);

      const png2 = encodePng(two);
      assert.deepEqual(pngSize(png2), {
        width: two.width,
        height: two.height,
      });
      writeFileSync(join(SCRATCH, `${frame.id}@2x.png`), png2);

      // Photo positions: the same slot centres carry the same shot colour.
      for (const slot of metrics.slots) {
        const centerX = slot.x + slot.width / 2;
        const centerY = slot.y + slot.height / 2;
        assert.deepEqual(
          colorAt(one, centerX, centerY),
          colorAt(two, centerX * 2, centerY * 2),
          `${frame.id}: slot ${slot.index} moved between scales`,
        );
      }

      // The artwork itself: downsampling the 2× render should land close to 1×.
      const diff = meanChannelDiff(one, downscale(two, one.width, one.height));
      assert.ok(
        diff < 20,
        `${frame.id}: 1× and downsampled 2× differ (${diff.toFixed(1)})`,
      );
    }
  });
}

test("output sizes match the frame overlay at 2×", () => {
  const classic = FRAMES.find(
    (frame) => frame.layout === "classic" && frame.shots === 4,
  );
  const grid = FRAMES.find((frame) => frame.layout === "grid");
  const big = FRAMES.find(
    (frame) => frame.layout === "big-grid" && frame.shots === 6,
  );

  assert.ok(classic && grid && big);

  assert.deepEqual(
    [stripMetrics(classic, 2).width, stripMetrics(classic, 2).height],
    [384, 1152],
  );
  assert.deepEqual(
    [stripMetrics(grid, 2).width, stripMetrics(grid, 2).height],
    [2160, 2700],
  );
  assert.deepEqual(
    [stripMetrics(big, 2).width, stripMetrics(big, 2).height],
    [2160, 3840],
  );
});

test("filters affect the photo, not the frame", async () => {
  const frame = FRAMES.find(
    (entry) => entry.layout === "classic" && entry.shots === 4,
  );
  assert.ok(frame);

  const plain = await renderStrip(
    { frameId: frame.id, look: DEFAULT_LOOK, caption: "", showDate: false },
    makeShots(4),
    1,
  );
  const graded = await renderStrip(
    {
      frameId: frame.id,
      look: { ...DEFAULT_LOOK, filter: "bw" },
      caption: "",
      showDate: false,
    },
    makeShots(4),
    1,
  );
  const metrics = stripMetrics(frame, 1);
  const slot = metrics.slots[0];
  assert.ok(slot);

  const centerX = slot.x + slot.width / 2;
  const centerY = slot.y + slot.height / 2;
  const photo = colorAt(graded, centerX, centerY);
  assert.equal(photo[0], photo[1]);
  assert.equal(photo[1], photo[2]);

  // A corner of the frame artwork is untouched by the photo grade.
  assert.deepEqual(colorAt(graded, 1, 1), colorAt(plain, 1, 1));
});

test("captions survive 40 emoji and wide glyphs without overflowing", async () => {
  const context = createCanvas(10, 10).getContext("2d") as unknown as Context2D;
  const family = "sans-serif";
  const emoji = "👨‍👩‍👧‍👦".repeat(50);
  const clamped = clampCaption(emoji);

  assert.equal(countGraphemes(clamped), 40);
  assert.equal(countGraphemes(clampCaption("a".repeat(80))), 40);

  const fittedEmoji = fitCaption(context, emoji, 600, 1, family);
  assert.ok(fittedEmoji.width <= 600.5);
  assert.ok(fittedEmoji.text.length > 0);

  const fittedWide = fitCaption(context, "W".repeat(40), 900, 2, family);
  assert.ok(fittedWide.width <= 900.5);

  const frame = FRAMES.find((entry) => entry.layout === "classic");
  assert.ok(frame);
  const canvas = await renderStrip(
    {
      frameId: frame.id,
      caption: emoji,
      showDate: true,
      date: new Date(2026, 11, 12),
    },
    makeShots(frame.shots),
    1,
  );
  assert.ok(canvas.width > 0 && canvas.height > 0);
});

test("frame failure rejects instead of falling back", async () => {
  clearFrameImageCache();
  const frame = FRAMES[0];
  assert.ok(frame);

  await assert.rejects(
    () =>
      renderStrip(
        { frameId: frame.id, caption: "", showDate: false },
        makeShots(frame.shots),
        1,
      ),
    (error: unknown) =>
      error instanceof FrameLoadError ||
      (error instanceof Error && error.name === "FrameLoadError"),
  );

  await seedAllFrames();
});

test("stickers keep their normalized position at 1× and 2×", async () => {
  const frame = FRAMES.find(
    (entry) => entry.layout === "classic" && entry.shots === 4,
  );
  assert.ok(frame);

  const sticker: Sticker = {
    id: "test-sticker",
    stickerId: "smiley",
    x: 0.25,
    y: 0.7,
    size: 0.2,
    rotation: 35,
  };
  const shots = makeShots(frame.shots);

  const one = await renderStrip(
    { frameId: frame.id, stickers: [sticker] },
    shots,
    1,
  );
  const two = await renderStrip(
    { frameId: frame.id, stickers: [sticker] },
    shots,
    2,
  );
  const plain = await renderStrip({ frameId: frame.id }, shots, 1);

  const layout1 = stickerLayout(sticker, one.width, one.height);
  const layout2 = stickerLayout(sticker, two.width, two.height);

  assert.equal(layout2.cx, layout1.cx * 2);
  assert.equal(layout2.cy, layout1.cy * 2);
  assert.equal(layout2.width, layout1.width * 2);
  assert.equal(layout2.height, layout1.height * 2);

  const stickerColor = colorAt(one, layout1.cx, layout1.cy);
  assert.deepEqual(colorAt(two, layout2.cx, layout2.cy), stickerColor);
  assert.notDeepEqual(colorAt(plain, layout1.cx, layout1.cy), stickerColor);
  assert.ok(stickerColor[0]! > 200 && stickerColor[1]! > 150);

  writeFileSync(join(SCRATCH, "sticker@1x.png"), encodePng(one));
  writeFileSync(join(SCRATCH, "sticker@2x.png"), encodePng(two));
});

test("unknown frame ids are rejected", async () => {
  await assert.rejects(
    () =>
      renderStrip(
        { frameId: "classic-does-not-exist" },
        makeShots(4),
        1,
      ),
    /no longer available/,
  );
});

test("dates are formatted consistently", () => {
  assert.equal(formatStripDate(new Date(2026, 11, 12)), "12 DEC 2026");
});

test("dimension manifest follows the overlay", () => {
  const manifest = FRAMES.map((frame) => {
    const one = stripMetrics(frame, 1);
    const two = stripMetrics(frame, 2);
    return {
      id: frame.id,
      layout: frame.layout,
      overlay: [frame.overlay.width, frame.overlay.height] as [number, number],
      scale1: [one.width, one.height] as [number, number],
      scale2: [two.width, two.height] as [number, number],
    };
  });

  writeFileSync(
    join(SCRATCH, "dimensions.json"),
    `${JSON.stringify(manifest, null, 2)}\n`,
  );

  assert.equal(manifest.length, FRAMES.length);
  for (const entry of manifest) {
    assert.deepEqual(entry.scale1, entry.overlay);
    assert.equal(entry.scale2[0], entry.overlay[0] * 2);
    assert.equal(entry.scale2[1], entry.overlay[1] * 2);
  }
});
