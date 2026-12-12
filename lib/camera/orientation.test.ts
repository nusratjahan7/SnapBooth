import assert from "node:assert/strict";
import { test } from "node:test";
import {
  createCanvas,
  ImageData as NodeImageData,
  type Canvas as NodeCanvas,
} from "@napi-rs/canvas";
import { captureFrame } from "./crop.ts";
import {
  drawOrientedVideoFrame,
  resolveCameraOrientation,
} from "./orientation.ts";

(globalThis as unknown as { ImageData: unknown }).ImageData = NodeImageData;
(globalThis as unknown as { document: unknown }).document = {
  createElement: () => createCanvas(1, 1),
};

const IPHONE_SAFARI =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1";
const MAC_SAFARI =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15";
const WINDOWS_CHROME =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36";
const ANDROID_CHROME =
  "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Mobile Safari/537.36";

test("orientation only corrects Apple front-camera streams", () => {
  assert.deepEqual(
    resolveCameraOrientation(
      { facingMode: "user", deviceId: "front-cam" },
      "Front Camera",
      IPHONE_SAFARI,
    ),
    { facingMode: "user", deviceId: "front-cam", flip: true },
  );
  assert.deepEqual(
    resolveCameraOrientation(
      { facingMode: "user", deviceId: "front-cam" },
      "FaceTime HD Camera",
      MAC_SAFARI,
    ),
    { facingMode: "user", deviceId: "front-cam", flip: true },
  );
  assert.equal(
    resolveCameraOrientation(
      { facingMode: "user", deviceId: "front-cam" },
      "Front Camera",
      WINDOWS_CHROME,
    ).flip,
    false,
  );
  assert.equal(
    resolveCameraOrientation(
      { facingMode: "user", deviceId: "front-cam" },
      "Front Camera",
      ANDROID_CHROME,
    ).flip,
    false,
  );
  assert.equal(
    resolveCameraOrientation(
      { facingMode: "environment", deviceId: "rear-cam" },
      "Back Camera",
      IPHONE_SAFARI,
    ).flip,
    false,
  );
});

test("an explicit mirror track setting wins", () => {
  const settings = {
    facingMode: "environment",
    ["mir" + "ror"]: true,
  } as unknown as MediaTrackSettings;

  assert.equal(
    resolveCameraOrientation(settings, "", WINDOWS_CHROME).flip,
    true,
  );
});

function canvasWithHalves(): NodeCanvas {
  const canvas = createCanvas(480, 360) as NodeCanvas;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#ff0000";
  ctx.fillRect(0, 0, 240, 360);
  ctx.fillStyle = "#0000ff";
  ctx.fillRect(240, 0, 240, 360);
  return canvas;
}

function colorAt(canvas: NodeCanvas, x: number, y: number): number[] {
  const ctx = canvas.getContext("2d");
  return Array.from(ctx.getImageData(x, y, 1, 1).data);
}

test("the shared drawing helper flips exactly when asked", () => {
  const source = canvasWithHalves();
  const dest = createCanvas(480, 360) as NodeCanvas;
  const ctx = dest.getContext("2d") as unknown as CanvasRenderingContext2D;
  const rect = { sx: 0, sy: 0, sw: 480, sh: 360 };
  const full = { x: 0, y: 0, width: 480, height: 360 };

  drawOrientedVideoFrame(
    ctx,
    source as unknown as CanvasImageSource,
    rect,
    full,
    false,
  );
  assert.deepEqual(colorAt(dest, 20, 20), [255, 0, 0, 255]);
  assert.deepEqual(colorAt(dest, 460, 20), [0, 0, 255, 255]);

  const flipped = createCanvas(480, 360) as NodeCanvas;
  drawOrientedVideoFrame(
    flipped.getContext("2d") as unknown as CanvasRenderingContext2D,
    source as unknown as CanvasImageSource,
    rect,
    full,
    true,
  );
  assert.deepEqual(colorAt(flipped, 20, 20), [0, 0, 255, 255]);
  assert.deepEqual(colorAt(flipped, 460, 20), [255, 0, 0, 255]);
});

function helloFrame(): NodeCanvas {
  const canvas = createCanvas(480, 360) as NodeCanvas;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, 480, 360);
  ctx.fillStyle = "#000000";
  // Orientation marker on the left, plus the word itself.
  ctx.fillRect(0, 0, 48, 48);
  ctx.font = "bold 96px sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("HELLO", 240, 200);
  return canvas;
}

function inkCentroidX(canvas: NodeCanvas): number {
  const ctx = canvas.getContext("2d");
  const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
  let sum = 0;
  let count = 0;
  for (let y = 0; y < canvas.height; y += 2) {
    for (let x = 0; x < canvas.width; x += 2) {
      const i = (y * canvas.width + x) * 4;
      if ((data[i] ?? 255) < 100) {
        sum += x;
        count += 1;
      }
    }
  }
  return count ? sum / count : 0;
}

test("HELLO keeps the same orientation in preview, capture and correction", () => {
  const source = helloFrame();
  Object.assign(source, { videoWidth: 480, videoHeight: 360 });
  const rect = { sx: 0, sy: 0, sw: 480, sh: 360 };

  for (const flip of [false, true]) {
    const preview = createCanvas(480, 360) as NodeCanvas;
    drawOrientedVideoFrame(
      preview.getContext("2d") as unknown as CanvasRenderingContext2D,
      source as unknown as CanvasImageSource,
      rect,
      { x: 0, y: 0, width: 480, height: 360 },
      flip,
    );

    const shot = captureFrame(
      source as unknown as HTMLVideoElement,
      { facingMode: "user", deviceId: "front-cam", flip },
    );
    const captured = createCanvas(480, 360) as NodeCanvas;
    captured
      .getContext("2d")
      .drawImage(
        shot.canvas as unknown as NodeCanvas,
        0,
        0,
        480,
        360,
      );

    // The preview and the photo must land on the same side of the frame.
    const previewCentroid = inkCentroidX(preview);
    const captureCentroid = inkCentroidX(captured);
    assert.ok(
      Math.abs(previewCentroid - captureCentroid) < 4,
      `flip=${flip}: preview ${previewCentroid} vs capture ${captureCentroid}`,
    );

    // The left marker proves the horizontal order rather than just symmetry.
    const marker = colorAt(captured, flip ? 460 : 20, 20);
    assert.deepEqual(marker, [0, 0, 0, 255]);
  }
});

test("capture uses the same orientation decision as the preview", () => {
  // A fake video frame: "HELLO" side order is represented by red → blue.
  const video = canvasWithHalves();
  Object.assign(video, { videoWidth: 480, videoHeight: 360 });

  const normal = captureFrame(
    video as unknown as HTMLVideoElement,
    { facingMode: "user", deviceId: "front-cam", flip: false },
  );
  assert.deepEqual(colorAt(normal.canvas as unknown as NodeCanvas, 100, 480), [
    255, 0, 0, 255,
  ]);
  assert.deepEqual(colorAt(normal.canvas as unknown as NodeCanvas, 1180, 480), [
    0, 0, 255, 255,
  ]);

  const corrected = captureFrame(
    video as unknown as HTMLVideoElement,
    { facingMode: "user", deviceId: "front-cam", flip: true },
  );
  assert.deepEqual(colorAt(corrected.canvas as unknown as NodeCanvas, 100, 480), [
    0, 0, 255, 255,
  ]);
  assert.deepEqual(colorAt(corrected.canvas as unknown as NodeCanvas, 1180, 480), [
    255, 0, 0, 255,
  ]);
});
