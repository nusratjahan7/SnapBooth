import assert from "node:assert/strict";
import { join } from "node:path";
import { test } from "node:test";
import { createCanvas, loadImage } from "@napi-rs/canvas";
import { seedFrameImage } from "./frame-image.ts";
import { getFrame } from "./frames.ts";
import { stripMetrics } from "./render.ts";
import {
  buildTogetherCells,
  bytesToDataUrl,
  composeCell,
  participantGrid,
  renderTogetherStrip,
  type TogetherFrame,
} from "./together-render.ts";
import type { DecodedFrame } from "./frame-image.ts";

/** `createCanvas2D` falls back to an HTML canvas only when `document` exists. */
(globalThis as unknown as { document: unknown }).document = {
  createElement: () => createCanvas(1, 1),
};

const FRAME_ID = "classic-frame1";
const FRAME = getFrame(FRAME_ID);
assert.ok(FRAME);
const FRAME_IMAGE = await loadImage(
  join(process.cwd(), "public", FRAME.overlay.src.replace(/^\//, "")),
);
seedFrameImage(
  FRAME.overlay.src,
  FRAME_IMAGE as unknown as CanvasImageSource,
  FRAME_IMAGE.width,
  FRAME_IMAGE.height,
);

const WIDTH = 640;
const HEIGHT = 480;

async function makeFrame(
  participantId: string,
  shot: number,
  color: string,
): Promise<TogetherFrame> {
  const canvas = createCanvas(WIDTH, HEIGHT);
  const context = canvas.getContext("2d");
  context.fillStyle = color;
  context.fillRect(0, 0, WIDTH, HEIGHT);

  const buffer = (
    canvas as unknown as { toBuffer: (mime: string) => Buffer }
  ).toBuffer("image/jpeg");
  const bytes = new Uint8Array(buffer);
  const dataUrl = bytesToDataUrl(bytes);
  const image = await loadImage(buffer);

  seedFrameImage(
    dataUrl,
    image as unknown as CanvasImageSource,
    image.width,
    image.height,
  );

  return { participantId, shot, capturedAt: 1_000 + shot, bytes };
}

function encodePng(canvas: {
  encodeSync: (type: "png") => Buffer;
}): Buffer {
  return canvas.encodeSync("png");
}

const PARTICIPANTS = [
  { id: "peer-a", name: "Guest 1" },
  { id: "peer-b", name: "Guest 2" },
];

const SQUAD = [
  ...PARTICIPANTS,
  { id: "peer-c", name: "Guest 3" },
  { id: "peer-d", name: "Guest 4" },
];

async function framesFor(
  participants: { id: string }[],
  colors: string[],
): Promise<TogetherFrame[]> {
  const frames: TogetherFrame[] = [];
  for (let shot = 0; shot < 4; shot += 1) {
    for (const [index, participant] of participants.entries()) {
      frames.push(
        await makeFrame(participant.id, shot, colors[index % colors.length]!),
      );
    }
  }
  return frames;
}

function config(
  frames: TogetherFrame[],
  overrides: Partial<{
    participants: typeof PARTICIPANTS;
    composition: "split" | "rotate";
    shotsCount: number;
  }> = {},
) {
  return {
    frameId: FRAME_ID,
    composition: overrides.composition ?? ("split" as const),
    shotsCount: overrides.shotsCount ?? 4,
    participants: overrides.participants ?? PARTICIPANTS,
    frames,
  };
}

test("participant grid matches the split-screen rules", () => {
  assert.deepEqual(participantGrid(1), { columns: 1, rows: 1 });
  assert.deepEqual(participantGrid(2), { columns: 2, rows: 1 });
  assert.deepEqual(participantGrid(3), { columns: 2, rows: 2 });
  assert.deepEqual(participantGrid(4), { columns: 2, rows: 2 });
});

test("composeCell draws split participants and rotates one per shot", async () => {
  const frames = await framesFor(PARTICIPANTS, ["#ff0000", "#0000ff"]);
  const decoded = new Map<string, DecodedFrame>();
  for (const frame of frames) {
    decoded.set(
      `${frame.shot}:${frame.participantId}`,
      {
        image: (await loadImage(Buffer.from(frame.bytes))) as unknown as CanvasImageSource,
        width: WIDTH,
        height: HEIGHT,
      },
    );
  }

  const split = createCanvas(200, 100);
  const splitContext = split.getContext("2d");
  composeCell(splitContext as never, 200, 100, 0, PARTICIPANTS, "split", decoded);
  const splitData = splitContext.getImageData(0, 0, 200, 100).data;
  const left = (50 * 200 + 30) * 4;
  const right = (50 * 200 + 170) * 4;
  assert.ok(splitData[left]! > 150 && splitData[left + 2]! < 100);
  assert.ok(splitData[right + 2]! > 150 && splitData[right]! < 100);

  const rotate = createCanvas(200, 100);
  const rotateContext = rotate.getContext("2d");
  composeCell(
    rotateContext as never,
    200,
    100,
    1,
    PARTICIPANTS,
    "rotate",
    decoded,
  );
  const rotateData = rotateContext.getImageData(0, 0, 200, 100).data;
  const center = (50 * 200 + 100) * 4;
  assert.ok(rotateData[center + 2]! > 150 && rotateData[center]! < 100);
});

test("strip size follows the solo frame and scales exactly", async () => {
  const frames = await framesFor(PARTICIPANTS, ["#c86a4a", "#4a6a8f"]);
  const one = await renderTogetherStrip(config(frames), 1);
  const two = await renderTogetherStrip(config(frames), 2);
  const metrics = stripMetrics(FRAME, 1);

  assert.deepEqual([one.width, one.height], [metrics.width, metrics.height]);
  assert.deepEqual([two.width, two.height], [
    metrics.width * 2,
    metrics.height * 2,
  ]);

  const cells = await buildTogetherCells(config(frames), 1);
  assert.equal(cells.length, 4);
  assert.equal(cells[0]!.canvas.width, Math.round(metrics.slots[0]!.width));
});

test("the same settings and frames compose byte-identically", async () => {
  const frames = await framesFor(SQUAD, [
    "#c86a4a",
    "#4a6a8f",
    "#6b8f71",
    "#b5794f",
  ]);

  const first = await renderTogetherStrip(
    config(frames, { participants: SQUAD }),
    1,
  );
  const second = await renderTogetherStrip(
    config(frames, { participants: SQUAD }),
    1,
  );
  const rotated = await renderTogetherStrip(
    config(frames, { participants: SQUAD, composition: "rotate" }),
    1,
  );

  const firstPng = encodePng(
    first as unknown as { encodeSync: (type: "png") => Buffer },
  );
  const secondPng = encodePng(
    second as unknown as { encodeSync: (type: "png") => Buffer },
  );
  const rotatedPng = encodePng(
    rotated as unknown as { encodeSync: (type: "png") => Buffer },
  );

  assert.deepEqual(firstPng, secondPng);
  assert.notDeepEqual(firstPng, rotatedPng);
});

test("missing frames become deterministic placeholder avatars", async () => {
  const frames = await framesFor(PARTICIPANTS, ["#c86a4a", "#4a6a8f"]);

  const withHole = await renderTogetherStrip(
    config(frames, { participants: SQUAD }),
    1,
  );
  const again = await renderTogetherStrip(
    config(frames, { participants: SQUAD }),
    1,
  );
  const allPlaceholders = await renderTogetherStrip(
    config([], { participants: SQUAD }),
    1,
  );

  const holes = encodePng(
    withHole as unknown as { encodeSync: (type: "png") => Buffer },
  );
  const holesAgain = encodePng(
    again as unknown as { encodeSync: (type: "png") => Buffer },
  );
  const placeholders = encodePng(
    allPlaceholders as unknown as { encodeSync: (type: "png") => Buffer },
  );

  assert.deepEqual(holes, holesAgain);
  assert.notDeepEqual(holes, placeholders);
});
