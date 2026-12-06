export type StripLayoutId = "classic" | "grid" | "big-grid";

export type StripLayout = {
  id: StripLayoutId;
  name: string;
  tagline: string;
  description: string;
  /** Total photos the layout holds. */
  shots: number;
  /** Grid columns used by previews and capture. */
  columns: number;
  /** Grid rows used by previews and capture. */
  rows: number;
};

export type BoothModeId = "duo" | "squad";

export type BoothMode = {
  id: BoothModeId;
  name: string;
  description: string;
  capacity: string;
};

/** A photo window on a frame, expressed as percentages of the frame canvas. */
export type FrameWindow = {
  x: number;
  y: number;
  w: number;
  h: number;
};

export type StripFrame = {
  id: string;
  name: string;
  layout: StripLayoutId;
  /** Optimized SVG with the photo windows cut out. */
  src: string;
  /** Canvas width / height, so previews keep the frame's real proportions. */
  aspect: number;
  /** Number of photos this frame expects. */
  shots: number;
  windows: FrameWindow[];
};
