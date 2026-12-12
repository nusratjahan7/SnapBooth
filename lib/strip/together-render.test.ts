import assert from "node:assert/strict";
import { test } from "node:test";
import { createCanvas, loadImage } from "@napi-rs/canvas";
import { seedFrameImage } from "./frame-image.ts";
import {
  bytesToDataUrl,
  participantGrid,
  renderTogetherStrip,
  shotCells,
  togetherMetrics,
  type TogetherFrame,
} from "./together-render.ts";

/** `createCanvas2D` falls back to an HTML canvas only when `document` exists. */
(globalThis as unknown as { document: unknown }).document = {
  createElement: () => createCanvas(1, 1),
};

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

test("together layouts expose deterministic metrics", () => {
  const duo = togetherMetrics("duo-strip", 2, 4, 1);
  assert.deepEqual([duo.width, duo.height], [1080, 1920]);
  assert.equal(duo.participantColumns, 2);
  assert.equal(duo.participantRows, 1);

  const squad = togetherMetrics("squad-grid", 4, 4, 2);
  assert.deepEqual([squad.width, squad.height], [2160, 2700]);
  assert.equal(squad.participantColumns, 2);
  assert.equal(squad.participantRows, 2);

  assert.equal(shotCells(duo).length, 4);
  assert.equal(shotCells(squad).length, 4);
  assert.deepEqual(participantGrid(2), { columns: 2, rows: 1 });
  assert.deepEqual(participantGrid(3), { columns: 2, rows: 2 });
  assert.deepEqual(participantGrid(4), { columns: 2, rows: 2 });
});

test("the same frames compose byte-identically every time", async () => {
  const frames: TogetherFrame[] = [];
  for (let shot = 0; shot < 4; shot += 1) {
    frames.push(await makeFrame("peer-a", shot, "#c86a4a"));
    frames.push(await makeFrame("peer-b", shot, "#4a6a8f"));
  }
  const config = {
    layoutId: "duo-strip" as const,
    participants: PARTICIPANTS,
    shots: 4,
    frames,
  };

  const first = await renderTogetherStrip(config, 1);
  const second = await renderTogetherStrip(config, 1);
  const resized = await renderTogetherStrip(config, 2);

  assert.equal(first.width, 1080);
  assert.equal(first.height, 1920);
  assert.equal(resized.width, 2160);
  assert.equal(resized.height, 3840);
  assert.deepEqual(
    encodePng(first as unknown as { encodeSync: (type: "png") => Buffer }),
    encodePng(second as unknown as { encodeSync: (type: "png") => Buffer }),
  );
});

test("missing frames fall back to a deterministic avatar placeholder", async () => {
  const frames: TogetherFrame[] = [];
  for (let shot = 0; shot < 4; shot += 1) {
    frames.push(await makeFrame("peer-a", shot, "#c86a4a"));
  }

  const withHole = await renderTogetherStrip(
    {
      layoutId: "squad-grid",
      participants: SQUAD,
      shots: 4,
      frames,
    },
    1,
  );
  const again = await renderTogetherStrip(
    {
      layoutId: "squad-grid",
      participants: SQUAD,
      shots: 4,
      frames,
    },
    1,
  );
  const allPlaceholders = await renderTogetherStrip(
    {
      layoutId: "squad-grid",
      participants: SQUAD,
      shots: 4,
      frames: [],
    },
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

test("duo-strip keeps two camera panes in every shot", async () => {
  const frames: TogetherFrame[] = [];
  for (let shot = 0; shot < 4; shot += 1) {
    frames.push(await makeFrame("peer-a", shot, "#ff0000"));
    frames.push(await makeFrame("peer-b", shot, "#0000ff"));
  }

  const canvas = await renderTogetherStrip(
    {
      layoutId: "duo-strip",
      participants: PARTICIPANTS,
      shots: 4,
      frames,
    },
    1,
  );
  const context = (
    canvas as unknown as {
      getContext: (kind: "2d") => {
        getImageData: (
          x: number,
          y: number,
          w: number,
          h: number,
        ) => { data: Uint8Array };
      };
    }
  ).getContext("2d");

  const metrics = togetherMetrics("duo-strip", 2, 4, 1);
  const cell = shotCells(metrics)[0]!;
  const inner = 8;
  const paneWidth = (cell.width - inner * 2 - 8) / 2;
  const y = Math.round(cell.y + cell.height / 2);
  const left = context.getImageData(
    Math.round(cell.x + inner + paneWidth / 2),
    y,
    1,
    1,
  ).data;
  const right = context.getImageData(
    Math.round(cell.x + inner + paneWidth + 8 + paneWidth / 2),
    y,
    1,
    1,
  ).data;

  assert.ok(left[0]! > 180 && left[2]! < 90, "left pane is red");
  assert.ok(right[2]! > 180 && right[0]! < 90, "right pane is blue");
});
