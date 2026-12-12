import type {
  BoothMode,
  StripLayout,
  StripLayoutId,
  TogetherLayoutId,
} from "@/lib/strip/types";

export const LAYOUTS: readonly StripLayout[] = [
  {
    id: "classic",
    name: "Classic Strip",
    tagline: "Vertical film cut",
    description:
      "The booth keepsake: a tall strip of frames, trimmed thin like the classic machine.",
    shots: 4,
    columns: 1,
    rows: 4,
  },
  {
    id: "grid",
    name: "Grid",
    tagline: "Two by two, square",
    description:
      "Four shots arranged in a square block — good for wallpapers and quick posts.",
    shots: 4,
    columns: 2,
    rows: 2,
  },
  {
    id: "big-grid",
    name: "Big Grid",
    tagline: "Room for more",
    description:
      "Taller pages with space for six or eight shots when one pose is never enough.",
    shots: 6,
    columns: 2,
    rows: 3,
  },
];

/**
 * Multi-camera layouts. Each shot cell is itself split between every guest, so
 * the same layout works for a 2-person Duo and a 4-person Squad.
 */
export const TOGETHER_LAYOUTS: readonly StripLayout[] = [
  {
    id: "duo-strip",
    name: "Duo Strip",
    tagline: "Two of you, one strip",
    description:
      "Four stacked shots, each split screen between the two cameras.",
    shots: 4,
    columns: 1,
    rows: 4,
    mode: "together",
  },
  {
    id: "squad-grid",
    name: "Squad Grid",
    tagline: "Everyone in frame",
    description:
      "Four square shots, each a grid of every camera in the room.",
    shots: 4,
    columns: 2,
    rows: 2,
    mode: "together",
  },
];

export const BOOTH_MODES: readonly BoothMode[] = [
  {
    id: "duo",
    name: "Duo Booth",
    description:
      "Two cameras, one countdown. Snap the same strip from two cities at once.",
    capacity: "2 people",
  },
  {
    id: "squad",
    name: "Squad Booth",
    description:
      "One room code for the whole group chat, with every camera firing in sync.",
    capacity: "Up to 4 people",
  },
];

export function getLayout(id: StripLayoutId | null): StripLayout | null {
  if (!id) return null;
  return (
    LAYOUTS.find((layout) => layout.id === id) ??
    TOGETHER_LAYOUTS.find((layout) => layout.id === id) ??
    null
  );
}

export function getTogetherLayout(
  id: TogetherLayoutId | null,
): StripLayout | null {
  if (!id) return null;
  return TOGETHER_LAYOUTS.find((layout) => layout.id === id) ?? null;
}

/** Duo rooms get the split strip; Squad rooms get the camera grid. */
export function togetherLayoutForCapacity(capacity: number): StripLayout {
  return capacity <= 2 ? TOGETHER_LAYOUTS[0]! : TOGETHER_LAYOUTS[1]!;
}
