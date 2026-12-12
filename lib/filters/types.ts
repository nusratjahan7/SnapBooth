export type FilterId =
  | "original"
  | "bw"
  | "sepia"
  | "vintage"
  | "warm"
  | "cool"
  | "pop"
  | "grain";

/**
 * Everything the review step can change about a strip.
 *
 * This is the non-destructive edit: the original captures are never touched,
 * only this record of settings, which is re-applied wherever the strip is shown.
 */
export type Look = {
  filter: FilterId;
  /** -100 (darker) … 100 (brighter). */
  brightness: number;
  /** -100 (flat) … 100 (punchy). */
  contrast: number;
  /** Gentle blur blended in, for softer skin. */
  softSkin: boolean;
  /** Darkened corners. */
  vignette: boolean;
};

export const DEFAULT_LOOK: Look = {
  filter: "original",
  brightness: 0,
  contrast: 0,
  softSkin: false,
  vignette: false,
};

export type FilterMeta = {
  id: FilterId;
  name: string;
};

export const FILTERS: readonly FilterMeta[] = [
  { id: "original", name: "Original" },
  { id: "bw", name: "B&W" },
  { id: "sepia", name: "Sepia" },
  { id: "vintage", name: "Vintage" },
  { id: "warm", name: "Warm" },
  { id: "cool", name: "Cool" },
  { id: "pop", name: "Pop" },
  { id: "grain", name: "Film grain" },
];
