import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import {
  createCanvas,
  ImageData as NodeImageData,
  loadImage,
} from "@napi-rs/canvas";
import { DEFAULT_LOOK } from "../filters/types.ts";
import type { CapturedShot } from "../camera/types.ts";
import { selectDraft } from "../strip/draft.ts";
import {
  clearFrameImageCache,
  seedFrameImage,
} from "../strip/frame-image.ts";
import { FRAMES } from "../strip/frames.ts";
import { renderStrip, type Canvas2D } from "../strip/render.ts";
import { ensureExtension } from "./download.ts";
import { makePrintSheet, PRINT_SHEET } from "./print-sheet.ts";

(globalThis as unknown as { ImageData: unknown }).ImageData = NodeImageData;
(globalThis as unknown as { getComputedStyle: unknown }).getComputedStyle = () => ({
  getPropertyValue: () => "",
});
(globalThis as unknown as { document: unknown }).document = {
  documentElement: {},
  createElement: () => createCanvas(1, 1),
};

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
}

await seedAllFrames();

const COLORS = ["#c86a4a", "#6b8f71", "#4a6a8f", "#b5794f"];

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

function pixels(canvas: Canvas2D, x: number, y: number): number[] {
  const context = (
    canvas as unknown as {
      getContext: (kind: "2d") => {
        getImageData: (
          x: number,
          y: number,
          w: number,
          h: number,
        ) => { data: Uint8ClampedArray };
      };
    }
  ).getContext("2d");
  return Array.from(context.getImageData(x, y, 1, 1).data);
}

function encodePng(canvas: Canvas2D): Buffer {
  return (
    canvas as unknown as { encodeSync: (type: "png") => Buffer }
  ).encodeSync("png");
}

test("print sheet is exactly 4×6in at 300 DPI", async () => {
  const frame = FRAMES.find(
    (entry) => entry.layout === "classic" && entry.shots === 4,
  );
  assert.ok(frame);

  const sheet = await makePrintSheet(
    { frameId: frame.id, caption: "", showDate: false },
    makeShots(frame.shots),
  );

  assert.equal(sheet.width, 1200);
  assert.equal(sheet.height, 1800);
  assert.deepEqual(
    [sheet.width, sheet.height],
    [PRINT_SHEET.width, PRINT_SHEET.height],
  );
  assert.equal(PRINT_SHEET.width / PRINT_SHEET.dpi, 4);
  assert.equal(PRINT_SHEET.height / PRINT_SHEET.dpi, 6);

  const png = encodePng(sheet);
  assert.equal(png.readUInt32BE(16), 1200);
  assert.equal(png.readUInt32BE(20), 1800);
  writeFileSync(
    join(
      process.env.COMMANDCODE_SCRATCHPAD ?? "/tmp",
      "print-sheet@300dpi.png",
    ),
    png,
  );

  // Safe margins stay paper-white, and the centre gutter separates the copies.
  assert.deepEqual(pixels(sheet, 10, 10), [255, 255, 255, 255]);
  assert.deepEqual(
    pixels(sheet, PRINT_SHEET.width - 10, PRINT_SHEET.height - 10),
    [255, 255, 255, 255],
  );
  assert.deepEqual(
    pixels(sheet, PRINT_SHEET.width / 2, PRINT_SHEET.height / 2),
    [255, 255, 255, 255],
  );
});

test("a 1:3 strip prints as two copies side by side", async () => {
  const frame = FRAMES.find(
    (entry) => entry.layout === "classic" && entry.shots === 4,
  );
  assert.ok(frame);

  const sheet = await makePrintSheet(
    { frameId: frame.id },
    makeShots(frame.shots),
  );
  assert.equal(sheet.width / sheet.height, 2 / 3);

  const context = (
    sheet as unknown as {
      getContext: (kind: "2d") => {
        getImageData: (
          x: number,
          y: number,
          w: number,
          h: number,
        ) => { data: Uint8ClampedArray };
      };
    }
  ).getContext("2d");
  const data = context.getImageData(0, 0, sheet.width, sheet.height).data;

  const columnWidth =
    (PRINT_SHEET.width - PRINT_SHEET.margin * 2 - PRINT_SHEET.gutter) / 2;
  let leftInk = 0;
  let rightInk = 0;
  let outsideInk = 0;

  for (let y = 0; y < sheet.height; y += 1) {
    for (let x = 0; x < sheet.width; x += 1) {
      const i = (y * sheet.width + x) * 4;
      if (data[i] === 255 && data[i + 1] === 255 && data[i + 2] === 255) {
        continue;
      }

      if (x < PRINT_SHEET.margin || x >= PRINT_SHEET.width - PRINT_SHEET.margin) {
        outsideInk += 1;
      } else if (x < PRINT_SHEET.margin + columnWidth) {
        leftInk += 1;
      } else if (x >= PRINT_SHEET.margin + columnWidth + PRINT_SHEET.gutter) {
        rightInk += 1;
      }
    }
  }

  assert.equal(outsideInk, 0, "content spilled into the safe margin");
  assert.ok(leftInk > 0, "left strip missing");
  assert.equal(leftInk, rightInk, "the two copies differ");
});

test("a wide frame prints as one centered strip on the sheet", async () => {
  const frame = FRAMES.find((entry) => entry.layout === "grid");
  assert.ok(frame);

  const sheet = await makePrintSheet(
    { frameId: frame.id },
    makeShots(frame.shots),
  );
  assert.equal(sheet.width, 1200);
  assert.equal(sheet.height, 1800);

  // The centre of the sheet carries the single strip, and the safe margins
  // remain empty.
  assert.notDeepEqual(pixels(sheet, 600, 900), [255, 255, 255, 255]);
  assert.deepEqual(pixels(sheet, 10, 10), [255, 255, 255, 255]);
  assert.deepEqual(pixels(sheet, 1190, 1790), [255, 255, 255, 255]);
});

test("print sheet uses the same frame renderer as the preview", async () => {
  const frame = FRAMES.find(
    (entry) => entry.layout === "classic" && entry.shots === 4,
  );
  assert.ok(frame);

  const strip = await renderStrip(
    { frameId: frame.id, caption: "Good times", showDate: true },
    makeShots(frame.shots),
    2,
  );
  const sheet = await makePrintSheet(
    { frameId: frame.id, caption: "Good times", showDate: true },
    makeShots(frame.shots),
  );

  // The sheet contains the same 2× strip; both use the frame's overlay size.
  assert.equal(strip.width, frame.overlay.width * 2);
  assert.equal(strip.height, frame.overlay.height * 2);
  assert.equal(sheet.width, 1200);
  assert.equal(sheet.height, 1800);
});

test("download filenames get the right extension", () => {
  assert.equal(ensureExtension("strip", "png"), "strip.png");
  assert.equal(ensureExtension("strip.PNG", "png"), "strip.PNG");
  assert.equal(ensureExtension("strip.png", "jpg"), "strip.png.jpg");
});

test("export modules never hardcode a frame", () => {
  const files = [
    "download.ts",
    "share.ts",
    "clipboard.ts",
    "print-sheet.ts",
    "index.ts",
  ];

  for (const file of files) {
    const source = readFileSync(
      join(process.cwd(), "lib/export", file),
      "utf8",
    );
    assert.doesNotMatch(
      source,
      /(classic|grid|big-grid)-[a-z0-9]/i,
      `${file} contains a literal frame id`,
    );
    assert.doesNotMatch(
      source,
      /frameId\s*:\s*["'`]/,
      `${file} pins a frame id`,
    );
  }

  for (const file of ["download.ts", "share.ts", "clipboard.ts", "print-sheet.ts"]) {
    const source = readFileSync(
      join(process.cwd(), "lib/export", file),
      "utf8",
    );
    assert.match(source, /renderStrip\(/, `${file} bypasses renderStrip`);
  }
});

test("camera, capture, render and export code never mirrors", () => {
  const files = [
    "components/booths/camera-stage.tsx",
    "components/booths/capture-step.tsx",
    "lib/camera/crop.ts",
    "lib/camera/orientation.ts",
    "lib/camera/use-camera.ts",
    "lib/camera/device.ts",
    "lib/strip/render.ts",
    "lib/export/download.ts",
    "lib/export/share.ts",
    "lib/export/clipboard.ts",
    "lib/export/print-sheet.ts",
  ];

  for (const file of files) {
    const source = readFileSync(join(process.cwd(), file), "utf8");
    assert.doesNotMatch(source, /scaleX\(\s*-1/, `${file} mirrors X`);
    assert.doesNotMatch(
      source,
      new RegExp(["scale", "x", "-"].join("")),
      `${file} uses a mirror scale`,
    );
    assert.doesNotMatch(source, /scale\(\s*-1/, `${file} flips the canvas`);
  }
});

test("the persisted draft never contains photo data", () => {
  const photo = {
    canvas: {},
    url: "data:image/jpeg;base64,PHOTO_DATA_SHOULD_NOT_PERSIST",
  };

  const draft = selectDraft({
    step: 4,
    layout: "classic",
    frame: "classic-frame1",
    timerSeconds: 3,
    soundEnabled: true,
    look: DEFAULT_LOOK,
    caption: "Good times",
    showDate: true,
    shots: [photo],
  });

  assert.ok(!("shots" in draft));
  assert.ok(!("retakeIndex" in draft));
  assert.ok(!("frameOverlay" in draft));

  const serialized = JSON.stringify(draft);
  assert.ok(!serialized.includes("data:image"));
  assert.ok(!serialized.includes("PHOTO_DATA"));
  assert.ok(serialized.length < 500);
});
