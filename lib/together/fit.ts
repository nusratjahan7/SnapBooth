import { framesForLayout } from "../strip/frames.ts";
import type { SoloLayoutId, StripFrame } from "../strip/types.ts";
import type { TogetherComposition } from "./protocol.ts";

/** Minimum sub-cell aspect that still reads as a portrait crop. */
export const MIN_CELL_ASPECT = 0.3;
/** Below this, a split cell becomes too skinny to read comfortably. */
export const NARROW_CELL_ASPECT = 0.5;

function participantGrid(count: number): { columns: number; rows: number } {
  if (count <= 1) return { columns: 1, rows: 1 };
  if (count === 2) return { columns: 2, rows: 1 };
  return { columns: 2, rows: Math.ceil(count / 2) };
}

export function slotAspect(frame: StripFrame, shot = 0): number {
  const window = frame.windows[shot];
  if (!window) return 0;
  return (window.w / window.h) * frame.aspect;
}

export function cellAspect(
  frame: StripFrame,
  participantCount: number,
  composition: TogetherComposition,
  shot = 0,
): number {
  const aspect = slotAspect(frame, shot);
  if (composition === "rotate") return aspect;
  const grid = participantGrid(participantCount);
  return (aspect * grid.rows) / grid.columns;
}

export function minCellAspect(
  frame: StripFrame,
  participantCount: number,
  composition: TogetherComposition,
  shots: number,
): number {
  const used = Math.max(0, Math.min(shots, frame.windows.length));
  if (used === 0) return 0;

  let min = Number.POSITIVE_INFINITY;
  for (let shot = 0; shot < used; shot += 1) {
    min = Math.min(
      min,
      cellAspect(frame, participantCount, composition, shot),
    );
  }
  return min;
}

export function frameFits(
  frame: StripFrame,
  participantCount: number,
  composition: TogetherComposition,
  shots: number,
): boolean {
  return (
    minCellAspect(frame, participantCount, composition, shots) >=
    MIN_CELL_ASPECT
  );
}

/** Hide layouts whose slot shape makes every frame unreadable for this group. */
export function layoutFits(
  layoutId: SoloLayoutId,
  participantCount: number,
  composition: TogetherComposition,
): boolean {
  return framesForLayout(layoutId).some((frame) =>
    frameFits(frame, participantCount, composition, frame.shots),
  );
}

export function frameIsNarrow(
  frame: StripFrame,
  participantCount: number,
  composition: TogetherComposition,
  shots: number,
): boolean {
  return (
    minCellAspect(frame, participantCount, composition, shots) <
    NARROW_CELL_ASPECT
  );
}

/** Rotate shows everyone only when there are at least as many shots as people. */
export function rotateCoversParticipants(
  shotsCount: number,
  participantCount: number,
): boolean {
  return shotsCount >= participantCount;
}
