import type { CapturedShot } from "../camera/types.ts";
import { coverCropRect } from "../camera/crop.ts";
import type { TogetherComposition } from "../together/protocol.ts";
import { loadFrameImage, type DecodedFrame } from "./frame-image.ts";
import { getFrame } from "./frames.ts";
import {
  createCanvas2D,
  renderStrip,
  stripMetrics,
  type Canvas2D,
  type Context2D,
} from "./render.ts";

/**
 * Together compositor.
 *
 * Each shot slot on the chosen solo frame is first filled with a composed cell:
 * either every participant (split) or one participant per shot (rotate). The
 * cell canvases then go through the same `renderStrip` the solo booth uses, so
 * frames, slots, print sheet and exports behave identically.
 */

export type TogetherParticipant = { id: string; name: string };

export type TogetherFrame = {
  participantId: string;
  shot: number;
  capturedAt: number;
  /** The exact JPEG bytes that were captured and shared with peers. */
  bytes: Uint8Array;
};

export type TogetherStripConfig = {
  frameId: string;
  composition: TogetherComposition;
  shotsCount: number;
  participants: readonly TogetherParticipant[];
  frames: readonly TogetherFrame[];
};

export type Rect = { x: number; y: number; width: number; height: number };

export function participantGrid(count: number): {
  columns: number;
  rows: number;
} {
  if (count <= 1) return { columns: 1, rows: 1 };
  if (count === 2) return { columns: 2, rows: 1 };
  return { columns: 2, rows: Math.ceil(count / 2) };
}

export function bytesToDataUrl(
  bytes: Uint8Array,
  mime = "image/jpeg",
): string {
  let binary = "";
  const chunk = 0x8000;
  for (let index = 0; index < bytes.length; index += chunk) {
    binary += String.fromCharCode(...bytes.subarray(index, index + chunk));
  }
  return `data:${mime};base64,${btoa(binary)}`;
}

function hashHue(id: string): number {
  let hash = 0;
  for (let index = 0; index < id.length; index += 1) {
    hash = (hash * 31 + id.charCodeAt(index)) >>> 0;
  }
  return hash % 360;
}

function drawAvatar(
  context: Context2D,
  rect: Rect,
  participantId: string,
): void {
  const hue = hashHue(participantId);
  context.save();
  context.beginPath();
  context.rect(rect.x, rect.y, rect.width, rect.height);
  context.clip();

  context.fillStyle = `hsl(${hue} 38% 30%)`;
  context.fillRect(rect.x, rect.y, rect.width, rect.height);

  context.fillStyle = `hsl(${hue} 44% 68%)`;
  const centerX = rect.x + rect.width / 2;
  const headRadius = Math.min(rect.width, rect.height) * 0.16;
  context.beginPath();
  context.arc(
    centerX,
    rect.y + rect.height * 0.4,
    headRadius,
    0,
    Math.PI * 2,
  );
  context.fill();

  context.beginPath();
  context.ellipse(
    centerX,
    rect.y + rect.height * 1.02,
    rect.width * 0.32,
    rect.height * 0.34,
    0,
    0,
    Math.PI * 2,
  );
  context.fill();
  context.restore();
}

function drawParticipant(
  context: Context2D,
  rect: Rect,
  decoded: DecodedFrame | undefined,
  participantId: string,
): void {
  if (!decoded) {
    drawAvatar(context, rect, participantId);
    return;
  }

  const crop = coverCropRect(
    decoded.width,
    decoded.height,
    rect.width / rect.height,
  );
  context.drawImage(
    decoded.image,
    crop.sx,
    crop.sy,
    crop.sw,
    crop.sh,
    rect.x,
    rect.y,
    rect.width,
    rect.height,
  );
}

/**
 * Build one shot cell from the participant frames (or avatars for missing
 * faces). Exported so tests can assert the composition itself.
 */
export function composeCell(
  context: Context2D,
  width: number,
  height: number,
  shot: number,
  participants: readonly TogetherParticipant[],
  composition: TogetherComposition,
  decodedFrames: ReadonlyMap<string, DecodedFrame>,
): void {
  context.imageSmoothingEnabled = true;
  context.imageSmoothingQuality = "high";
  context.fillStyle = "#2a2724";
  context.fillRect(0, 0, width, height);

  if (participants.length === 0) return;

  if (composition === "rotate") {
    const participant = participants[shot % participants.length]!;
    drawParticipant(
      context,
      { x: 0, y: 0, width, height },
      decodedFrames.get(`${shot}:${participant.id}`),
      participant.id,
    );
    return;
  }

  const grid = participantGrid(participants.length);
  const gap = Math.max(2, Math.round(Math.min(width, height) * 0.012));
  const inner = gap;
  const cellWidth =
    (width - inner * 2 - (grid.columns - 1) * gap) / grid.columns;
  const cellHeight =
    (height - inner * 2 - (grid.rows - 1) * gap) / grid.rows;

  for (let row = 0; row < grid.rows; row += 1) {
    for (let column = 0; column < grid.columns; column += 1) {
      const index = row * grid.columns + column;
      const rect: Rect = {
        x: inner + column * (cellWidth + gap),
        y: inner + row * (cellHeight + gap),
        width: cellWidth,
        height: cellHeight,
      };
      const participant = participants[index];

      if (!participant) {
        context.fillStyle = "#1f1d1a";
        context.fillRect(rect.x, rect.y, rect.width, rect.height);
        continue;
      }

      drawParticipant(
        context,
        rect,
        decodedFrames.get(`${shot}:${participant.id}`),
        participant.id,
      );
    }
  }
}

/** Build the per-shot cell canvases at the frame slot's resolution. */
export async function buildTogetherCells(
  config: TogetherStripConfig,
  scale = 1,
): Promise<CapturedShot[]> {
  const frame = getFrame(config.frameId);
  if (!frame) throw new Error("The selected frame is no longer available.");

  const safeScale = scale > 0 ? scale : 1;
  const metrics = stripMetrics(frame, safeScale);
  const shots = Math.max(
    1,
    Math.min(config.shotsCount, metrics.slots.length),
  );

  const decodedFrames = new Map<string, DecodedFrame>();
  await Promise.all(
    config.frames.map(async (entry) => {
      if (entry.shot < 0 || entry.shot >= shots) return;
      try {
        decodedFrames.set(
          `${entry.shot}:${entry.participantId}`,
          await loadFrameImage(bytesToDataUrl(entry.bytes)),
        );
      } catch {
        // Undecodable frame: the avatar placeholder takes its place.
      }
    }),
  );

  const cells: CapturedShot[] = [];
  for (let shot = 0; shot < shots; shot += 1) {
    const slot = metrics.slots[shot];
    if (!slot) break;
    const width = Math.max(1, Math.round(slot.width));
    const height = Math.max(1, Math.round(slot.height));
    const canvas = createCanvas2D(width, height);
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Could not get a 2D context for the cell.");
    composeCell(
      context,
      width,
      height,
      shot,
      config.participants,
      config.composition,
      decodedFrames,
    );
    cells.push({
      canvas: canvas as unknown as HTMLCanvasElement,
      url: "",
    });
  }

  return cells;
}

/**
 * Compose the full strip: build each cell, then hand the cells to the solo
 * renderer with the chosen frame. Every device has the same JPEG bytes and the
 * same settings, so the output is identical at any scale.
 */
export async function renderTogetherStrip(
  config: TogetherStripConfig,
  scale = 1,
): Promise<Canvas2D> {
  const cells = await buildTogetherCells(config, scale);
  return renderStrip({ frameId: config.frameId }, cells, scale);
}
