import { coverCropRect } from "../camera/crop.ts";
import { loadFrameImage, type DecodedFrame } from "./frame-image.ts";
import {
  createCanvas2D,
  type Canvas2D,
  type Context2D,
} from "./render.ts";
import type { TogetherLayoutId } from "./types.ts";

/**
 * Compositor for the multi-camera layouts.
 *
 * Every shot cell holds the same set of participants in the same order, each
 * photo cover-cropped into its own sub-cell. Missing frames become a geometric
 * avatar placeholder (no text or fonts), which keeps the output deterministic.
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
  layoutId: TogetherLayoutId;
  participants: readonly TogetherParticipant[];
  shots: number;
  frames: readonly TogetherFrame[];
};

type LayoutSize = {
  width: number;
  height: number;
  shotColumns: number;
  shotRows: number;
};

const LAYOUT_SIZE: Record<TogetherLayoutId, LayoutSize> = {
  "duo-strip": { width: 1080, height: 1920, shotColumns: 1, shotRows: 4 },
  "squad-grid": { width: 1080, height: 1350, shotColumns: 2, shotRows: 2 },
};

export type TogetherLayoutMetrics = {
  width: number;
  height: number;
  scale: number;
  shotColumns: number;
  shotRows: number;
  participantColumns: number;
  participantRows: number;
  cellWidth: number;
  cellHeight: number;
};

export type TogetherRect = {
  x: number;
  y: number;
  width: number;
  height: number;
};

const OUTER = 40;
const SHOT_GAP = 20;
const PARTICIPANT_GAP = 8;
const INNER = 8;

export function participantGrid(count: number): {
  columns: number;
  rows: number;
} {
  if (count <= 1) return { columns: 1, rows: 1 };
  if (count === 2) return { columns: 2, rows: 1 };
  return { columns: 2, rows: Math.ceil(count / 2) };
}

export function togetherMetrics(
  layoutId: TogetherLayoutId,
  participantCount: number,
  shots: number,
  scale = 1,
): TogetherLayoutMetrics {
  const size = LAYOUT_SIZE[layoutId];
  if (!size) throw new Error("Unknown together layout.");

  const safeScale = scale > 0 ? scale : 1;
  const width = Math.round(size.width * safeScale);
  const height = Math.round(size.height * safeScale);
  const shotRows = Math.max(1, Math.ceil(shots / size.shotColumns));
  const grid = participantGrid(participantCount);
  const outer = OUTER * safeScale;
  const gap = SHOT_GAP * safeScale;

  return {
    width,
    height,
    scale: safeScale,
    shotColumns: size.shotColumns,
    shotRows,
    participantColumns: grid.columns,
    participantRows: grid.rows,
    cellWidth:
      (width - outer * 2 - (size.shotColumns - 1) * gap) / size.shotColumns,
    cellHeight:
      (height - outer * 2 - (shotRows - 1) * gap) / shotRows,
  };
}

export function shotCells(
  metrics: TogetherLayoutMetrics,
): TogetherRect[] {
  const outer = OUTER * metrics.scale;
  const gap = SHOT_GAP * metrics.scale;
  const cells: TogetherRect[] = [];

  for (let row = 0; row < metrics.shotRows; row += 1) {
    for (let column = 0; column < metrics.shotColumns; column += 1) {
      cells.push({
        x: outer + column * (metrics.cellWidth + gap),
        y: outer + row * (metrics.cellHeight + gap),
        width: metrics.cellWidth,
        height: metrics.cellHeight,
      });
    }
  }

  return cells;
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
  rect: TogetherRect,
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
  rect: TogetherRect,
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

function participantRects(
  cell: TogetherRect,
  columns: number,
  rows: number,
  scale: number,
): TogetherRect[] {
  const inner = INNER * scale;
  const gap = PARTICIPANT_GAP * scale;
  const width =
    (cell.width - inner * 2 - (columns - 1) * gap) / columns;
  const height = (cell.height - inner * 2 - (rows - 1) * gap) / rows;
  const rects: TogetherRect[] = [];

  for (let row = 0; row < rows; row += 1) {
    for (let column = 0; column < columns; column += 1) {
      rects.push({
        x: cell.x + inner + column * (width + gap),
        y: cell.y + inner + row * (height + gap),
        width,
        height,
      });
    }
  }

  return rects;
}

/**
 * Compose the combined strip. Used by every device with the same participant
 * order and the same JPEG bytes, so the output is identical at any scale.
 */
export async function renderTogetherStrip(
  config: TogetherStripConfig,
  scale = 1,
): Promise<Canvas2D> {
  const metrics = togetherMetrics(
    config.layoutId,
    config.participants.length,
    config.shots,
    scale,
  );
  const cells = shotCells(metrics);

  const decodedFrames = new Map<string, DecodedFrame>();
  await Promise.all(
    config.frames.map(async (frame) => {
      if (frame.shot < 0 || frame.shot >= config.shots) return;
      try {
        const decoded = await loadFrameImage(bytesToDataUrl(frame.bytes));
        decodedFrames.set(`${frame.shot}:${frame.participantId}`, decoded);
      } catch {
        // Undecodable frame: the avatar placeholder takes its place.
      }
    }),
  );

  const canvas = createCanvas2D(metrics.width, metrics.height);
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Could not get a 2D context for the strip.");

  context.imageSmoothingEnabled = true;
  context.imageSmoothingQuality = "high";
  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, metrics.width, metrics.height);

  const totalShots = Math.min(config.shots, cells.length);
  for (let shot = 0; shot < totalShots; shot += 1) {
    const cell = cells[shot];
    if (!cell) continue;

    context.fillStyle = "#2a2724";
    context.fillRect(cell.x, cell.y, cell.width, cell.height);

    const rects = participantRects(
      cell,
      metrics.participantColumns,
      metrics.participantRows,
      metrics.scale,
    );

    for (let index = 0; index < rects.length; index += 1) {
      const rect = rects[index];
      const participant = config.participants[index];
      if (!rect) continue;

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

  return canvas;
}
