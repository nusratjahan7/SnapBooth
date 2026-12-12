export type SoloLayoutId = "classic" | "grid" | "big-grid";

export type TogetherLayoutId = "duo-strip" | "squad-grid";

export type StripLayoutId = SoloLayoutId | TogetherLayoutId;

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
  /** Solo frames carry one photo per slot; together layouts merge cameras. */
  mode?: "solo" | "together";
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

export type FrameOverlayMode = "under" | "top";

/**
 * The artwork that turns a frame into an output.
 *
 * `under` draws the frame first and the photos over its slots; `top` draws the
 * photos first and the frame over them. The canvas size always comes from the
 * overlay's intrinsic dimensions, so the frame's aspect ratio is preserved.
 */
export type FrameOverlay = {
  src: string;
  width: number;
  height: number;
  mode: FrameOverlayMode;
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
  /** Intrinsic artwork used by the final compositor. */
  overlay: FrameOverlay;
};
